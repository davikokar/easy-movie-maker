import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Transport = 'shared' | 'port';

interface ProbeReport {
  requestedMs: number;
  elapsedMs: number;
  reads: number;
  environment: { sampleRate: number };
  states: string[];
  playbackStats: { present: boolean; before: unknown; after: unknown };
  host: { before: { transport: Transport } | null; after: { failure: unknown } | null };
}

interface Started {
  ok: boolean;
  transport?: Transport;
}

type ClockState = 'paused' | 'holding' | 'running' | 'ended';
type ClockMode = 'audio' | 'system';

interface Reading {
  t: number;
  state: ClockState;
  mode: ClockMode;
}

// A reading with the page's `performance.now()` just before and just after it.
interface Sample extends Reading {
  before: number;
  after: number;
}

// A render the driver posted: its time, the clock's time when it was posted, and how it was answered.
interface Post {
  t: number;
  clockT: number;
  answerSeq: number | null;
  // The clock's time at the answer minus the frame's time, in microseconds.
  lateness: number | null;
  skipped: boolean;
}

interface Watch {
  samples: Sample[];
  posts: Post[];
  clickAt: number | null;
  // The renders watched when the click came: the pictures drawn for the open document, before the run.
  postsAtClick: number;
  inFlight: number;
  maxInFlight: number;
  answers: number;
  restore(): void;
}

interface WatchScope {
  moviemakerPlayground?: {
    playback?: {
      read: () => Reading;
      setRenderDelay: (ms: number) => void;
      seek: (t: number) => unknown;
      pause: () => number;
      suspendContext: () => Promise<void>;
      state: () => { status: string };
    };
  };
  clockWatch?: Watch;
  frameGate?: FrameGate;
  contextRecord?: ContextRecord;
}

// The page's animation frames held back, so the controller's frame cannot read the clock until the gate opens.
interface FrameGate {
  open(): void;
  restore(): void;
}

// The audio context the page made last, for a resume the hook has no method for.
interface ContextRecord {
  native: typeof AudioContext;
  last: AudioContext | undefined;
}

interface WatchReport {
  samples: Sample[];
  posts: Post[];
  maxInFlight: number;
  clickAt: number | null;
  postsAtClick: number;
}

interface PlaybackArmed {
  duration: number;
  fingerprints: string[];
  flashes: number;
}

type PlaybackStarted =
  | { ok: true; mode: ClockMode; transport: Transport | null }
  | { ok: false; failure: { code: string; message: string } };

interface PlaybackCounters {
  posted: number;
  answered: number;
  skipped: number;
  late: number;
  maxLatenessUs: number;
  lastLatenessUs: number | null;
  waits: number;
  replaced: number;
  holds: number;
  behindClock: number;
  leadMs: number | null;
}

interface PlaybackStats {
  counters: PlaybackCounters;
  clock: {
    mode: ClockMode;
    fallbacks: number;
    lastFallback: string | null;
    anchorsUsed: number;
    baseLatency: number | null;
    outputLatency: number | null;
  } | null;
  leadMs: number | null;
  host: {
    anchors: unknown[];
    stats: { anchorJumps: number; framesMissing: number; failure: unknown };
  } | null;
}

interface Flash {
  k: number;
  heardAt: number | null;
  answeredAt: number | null;
  offsetMs: number | null;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const TONE = 'audio-aac-stereo-20s';
const MIX_RATE = 48_000;
// The first probe runs from the click, so it shows how the output timestamp starts; the second, once the tone plays steadily.
const EARLY_PROBE_MS = 2_000;
const STEADY_PROBE_MS = 10_000;
const ISOLATION_HEADERS = ['cross-origin-opener-policy', 'cross-origin-embedder-policy'];

// Restated from the plan: the sync pattern is 20 flashes over 20 s, and the clock's tolerances and limits.
const PATTERN_SECONDS = 20;
const DURATION_US = PATTERN_SECONDS * 1_000_000;
// The rate window spans 10 s and starts 2 s after the clock first reads 'running'; 0.2 % is 20 ms per 10 s.
const RATE_SETTLE_MS = 2_000;
const RATE_WINDOW_MS = 10_000;
const RATE_TOLERANCE = 0.002;
const OFFSET_LIMIT_MS = 45;
// A frame answered more than this after its time is late.
const LATE_US = 45_000;
// The clock's default hold limit, and the render delay.
const HOLD_LIMIT_MS = 2_000;
const RENDER_DELAY_MS = 100;
const DELAYED_PLAY_MS = 3_000;
const RECOVERED_RENDERS = 8;
const SEEK_TO_US = 12_000_000;
const SAMPLE_INTERVAL_MS = 10;
const LONG_TEST_MS = 90_000;
const RESUME_WAIT_MS = 10_000;
const RESUME_ATTEMPT_MS = 1_000;

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

const CASES = [
  'probe',
  'refusal',
  'pattern',
  'silentAudio',
  'silentSystem',
  'late',
  'seek',
  'fallback',
] as const;
type Case = (typeof CASES)[number];

const executed: Record<Transport, Record<Case, number>> = {
  shared: Object.fromEntries(CASES.map((name) => [name, 0])) as Record<Case, number>,
  port: Object.fromEntries(CASES.map((name) => [name, 0])) as Record<Case, number>,
};

function annotate(type: string, value: unknown): void {
  test.info().annotations.push({ type, description: JSON.stringify(value) });
}

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

async function call<Result>(page: Page, path: string, ...args: unknown[]): Promise<Result> {
  return page.evaluate(
    async ([name, params]) => {
      const parts = name.split('.');
      const method = parts.pop() as string;
      let owner: unknown = (globalThis as { moviemakerPlayground?: unknown }).moviemakerPlayground;
      for (const part of parts) owner = (owner as Record<string, unknown> | undefined)?.[part];
      const fn = (owner as Record<string, unknown> | undefined)?.[method];
      if (typeof fn !== 'function') throw new Error(`the playground has no ${name}`);
      return fn.apply(owner, params);
    },
    [path, args] as const,
  ) as Promise<Result>;
}

async function waitFor(
  condition: () => Promise<boolean>,
  what: string,
  timeoutMs = 15_000,
): Promise<void> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    if (await condition()) return;
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));
  }
  throw new Error(`timed out waiting for ${what}`);
}

// The page's every response without the two headers that isolate it, so it is not cross-origin isolated.
async function withoutIsolationHeaders(route: Route): Promise<void> {
  const response = await route.fetch();
  const headers = { ...response.headers() };
  for (const name of Object.keys(headers)) {
    if (ISOLATION_HEADERS.includes(name.toLowerCase())) delete headers[name];
  }
  await route.fulfill({ response, headers });
}

// The page samples the clock every few milliseconds, and sees each render the controller posts to the engine worker and each answer.
async function watchClock(page: Page): Promise<void> {
  await page.evaluate((intervalMs) => {
    const scope = globalThis as unknown as WatchScope;
    scope.clockWatch?.restore();
    if (scope.moviemakerPlayground?.playback === undefined) {
      throw new Error('the playground has no playback hook');
    }
    const read = (): Reading => scope.moviemakerPlayground?.playback?.read() as Reading;
    interface Message {
      type?: string;
      requestId?: number;
      t?: number;
    }
    const original = Worker.prototype.postMessage;
    const tapped = new WeakSet<Worker>();
    const byId = new Map<number, Post>();
    const onAnswer = (event: MessageEvent<Message>): void => {
      const { type, requestId } = event.data;
      if (type !== 'frame-ready' && type !== 'frame-skipped') return;
      const post = byId.get(requestId as number);
      if (post === undefined) return;
      byId.delete(requestId as number);
      watch.inFlight -= 1;
      watch.answers += 1;
      post.answerSeq = watch.answers;
      post.skipped = type === 'frame-skipped';
      post.lateness = read().t - post.t;
    };
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const watch: Watch = {
      samples: [],
      posts: [],
      clickAt: null,
      postsAtClick: 0,
      inFlight: 0,
      maxInFlight: 0,
      answers: 0,
      restore() {
        stopped = true;
        clearTimeout(timer);
        Worker.prototype.postMessage = original;
      },
    };
    scope.clockWatch = watch;
    // The patch is on the prototype, so it sees the engine worker the page already made; its answers are heard from the first render posted to each worker.
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      const message = args[0] as Message | null;
      if (message?.type === 'render') {
        if (!tapped.has(this)) {
          tapped.add(this);
          this.addEventListener('message', onAnswer as EventListener);
        }
        const post: Post = {
          t: message.t as number,
          clockT: read().t,
          answerSeq: null,
          lateness: null,
          skipped: false,
        };
        watch.posts.push(post);
        byId.set(message.requestId as number, post);
        watch.inFlight += 1;
        watch.maxInFlight = Math.max(watch.maxInFlight, watch.inFlight);
      }
      return (original as (...rest: unknown[]) => void).apply(this, args);
    } as typeof original;
    const loop = (): void => {
      if (stopped) return;
      const before = performance.now();
      const reading = read();
      watch.samples.push({ ...reading, before, after: performance.now() });
      timer = setTimeout(loop, intervalMs);
    };
    loop();
  }, SAMPLE_INTERVAL_MS);
}

async function unwatchClock(page: Page): Promise<void> {
  await page
    .evaluate(() => {
      const scope = globalThis as unknown as WatchScope;
      scope.clockWatch?.restore();
      scope.frameGate?.restore();
      scope.frameGate = undefined;
      if (scope.contextRecord !== undefined) globalThis.AudioContext = scope.contextRecord.native;
      scope.contextRecord = undefined;
    })
    .catch(() => undefined);
}

// Holds every animation frame the page asks for until `open()`: the page's callbacks run late, never lost.
async function holdFrames(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scope = globalThis as unknown as WatchScope;
    scope.frameGate?.restore();
    const nativeRequest = window.requestAnimationFrame.bind(window);
    const nativeCancel = window.cancelAnimationFrame.bind(window);
    const restoreRequest = window.requestAnimationFrame;
    const restoreCancel = window.cancelAnimationFrame;
    const held = new Map<number, FrameRequestCallback>();
    const released = new Map<number, number>();
    let open = false;
    let nextHandle = -1;
    window.requestAnimationFrame = (callback) => {
      if (open) return nativeRequest(callback);
      const handle = nextHandle;
      nextHandle -= 1;
      held.set(handle, callback);
      return handle;
    };
    window.cancelAnimationFrame = (handle) => {
      if (held.delete(handle)) return;
      nativeCancel(released.get(handle) ?? handle);
    };
    scope.frameGate = {
      open() {
        open = true;
        for (const [handle, callback] of held) released.set(handle, nativeRequest(callback));
        held.clear();
      },
      restore() {
        window.requestAnimationFrame = restoreRequest;
        window.cancelAnimationFrame = restoreCancel;
      },
    };
  });
}

async function recordAudioContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scope = globalThis as unknown as WatchScope;
    if (scope.contextRecord !== undefined) return;
    const Native = globalThis.AudioContext;
    const record: ContextRecord = { native: Native, last: undefined };
    globalThis.AudioContext = class extends Native {
      constructor(options?: AudioContextOptions) {
        super(options);
        record.last = this;
      }
    };
    scope.contextRecord = record;
  });
}

async function readWatch(page: Page): Promise<WatchReport> {
  return page.evaluate(() => {
    const watch = (globalThis as unknown as WatchScope).clockWatch;
    if (watch === undefined) throw new Error('the clock is not watched');
    return {
      samples: watch.samples,
      posts: watch.posts,
      maxInFlight: watch.maxInFlight,
      clickAt: watch.clickAt,
      postsAtClick: watch.postsAtClick,
    };
  });
}

// The click on Play movie, a real gesture, with the page's instant of the click recorded.
async function clickPlayMovie(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.addEventListener(
      'click',
      () => {
        const watch = (globalThis as unknown as WatchScope).clockWatch;
        if (watch !== undefined) {
          watch.clickAt = performance.now();
          watch.postsAtClick = watch.posts.length;
        }
      },
      { capture: true, once: true },
    );
  });
  await page.getByRole('button', { name: 'Play movie' }).click();
}

async function waitInPage<Arg>(
  page: Page,
  what: string,
  timeoutMs: number,
  predicate: (arg: Arg) => boolean,
  arg: Arg,
): Promise<void> {
  try {
    await page.waitForFunction(predicate as (arg: unknown) => boolean, arg, {
      polling: 50,
      timeout: timeoutMs,
    });
  } catch (error) {
    throw new Error(`timed out waiting for ${what}`, { cause: error });
  }
}

// Polls `read().state` until it is 'running'; `started()` resolves long before.
const untilRunning = (page: Page, fromWall = 0) =>
  waitInPage(
    page,
    "the clock to read 'running'",
    20_000,
    (from) =>
      ((globalThis as unknown as WatchScope).clockWatch?.samples ?? []).some(
        (sample) => sample.before >= from && sample.state === 'running',
      ),
    fromWall,
  );

// Until the page's clock, `performance.now()`, has passed `wall` as the sampler saw it.
const untilWall = (page: Page, wall: number, timeoutMs = 40_000) =>
  waitInPage(
    page,
    `the page to reach ${wall.toFixed(0)} ms`,
    timeoutMs,
    (target) => {
      const samples = (globalThis as unknown as WatchScope).clockWatch?.samples ?? [];
      return samples.length > 0 && samples[samples.length - 1]!.before >= target;
    },
    wall,
  );

// Until a reading of the clock has reached `t`.
const untilTime = (page: Page, t: number, timeoutMs = 60_000) =>
  waitInPage(
    page,
    `the clock to reach ${t} µs`,
    timeoutMs,
    (target) => {
      const samples = (globalThis as unknown as WatchScope).clockWatch?.samples ?? [];
      return samples.length > 0 && samples[samples.length - 1]!.t >= target;
    },
    t,
  );

const mid = (sample: Sample): number => (sample.before + sample.after) / 2;

function firstRunning(samples: Sample[], from = 0): Sample {
  const found = samples.find((sample) => sample.before >= from && sample.state === 'running');
  if (found === undefined) throw new Error("the clock never read 'running'");
  return found;
}

// The first sample at or after `wall`.
function sampleAt(samples: Sample[], wall: number): Sample {
  const found = samples.find((sample) => sample.before >= wall);
  if (found === undefined) throw new Error(`no sample at or after ${wall.toFixed(0)} ms`);
  return found;
}

// The clock's advance against the page's time between two samples, each read at the midpoint of its bracket.
function rateBetween(first: Sample, last: Sample) {
  const wallMs = mid(last) - mid(first);
  const advanceMs = (last.t - first.t) / 1000;
  const ratio = advanceMs / wallMs;
  return { wallMs, advanceMs, ratio, ppm: (ratio - 1) * 1e6 };
}

// The rate check: from `startWall`, 10 s of the clock against the page's time, within 0.2 %.
function expectRateWithin(samples: Sample[], startWall: number, label: string) {
  const first = sampleAt(samples, startWall);
  const last = sampleAt(samples, first.before + RATE_WINDOW_MS);
  const rate = rateBetween(first, last);
  expect(
    Math.abs(rate.ratio - 1),
    `${label}: the clock advanced ${rate.advanceMs.toFixed(1)} ms in ${rate.wallMs.toFixed(1)} ms`,
  ).toBeLessThanOrEqual(RATE_TOLERANCE);
  return { ...rate, from: first.t, to: last.t };
}

function expectNone<Item>(items: Item[], label: string): void {
  expect(items, label).toEqual([]);
}

// One render in flight, and none posted for a time the clock had already passed.
function expectPostsOrderly(report: WatchReport): void {
  expect(report.posts.length, 'renders the driver posted').toBeGreaterThan(0);
  expect(report.maxInFlight, 'renders in flight at once').toBeLessThanOrEqual(1);
  const behind = report.posts
    .filter((post) => post.t < post.clockT)
    .map((post) => `${post.t} against the clock's ${post.clockT}`);
  expect(behind, 'renders posted for a time the clock had passed').toEqual([]);
}

const answeredPosts = (posts: Post[]): Post[] =>
  posts.filter((post) => post.answerSeq !== null && !post.skipped);

// The renders posted for the run: the pictures drawn for the open document before the click are not its frames.
const runPosts = (report: WatchReport): Post[] => report.posts.slice(report.postsAtClick);

function expectIncreasing(posts: Post[]): void {
  const times = posts.map((post) => post.t);
  expect(
    times.filter((t, index) => index > 0 && t <= times[index - 1]!),
    'posted times that did not increase',
  ).toEqual([]);
}

for (const transport of ['shared', 'port'] as const) {
  const isolated = transport === 'shared';

  test.describe(`the clock probe on the ${transport} transport`, () => {
    let page: Page;
    const locations: Record<string, string> = {};

    const probe = (ms: number) => call<ProbeReport>(page, 'clockProbe.sample', ms);

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(120_000);
      page = await openPlayground(browser, async (opened) => {
        opened.on('console', (message) => {
          if (message.location().url.endsWith('/favicon.ico')) return;
          if (message.type() === 'error' || message.type() === 'warning') {
            pageProblems.push(`console ${message.type()}: ${message.text()}`);
          }
        });
        opened.on('pageerror', (error) => pageProblems.push(`pageerror: ${error.message}`));
        if (!isolated) await opened.route('**/*', withoutIsolationHeaders);
      });
      await page.waitForFunction(() => {
        const hooks = (globalThis as { moviemakerPlayground?: Record<string, unknown> })
          .moviemakerPlayground;
        return (
          hooks?.media !== undefined &&
          hooks.jobs !== undefined &&
          hooks.mixPreview !== undefined &&
          hooks.clockProbe !== undefined &&
          hooks.playback !== undefined
        );
      });
      locations[TONE] = await call<string>(
        page,
        'media.storeMedia',
        `${TONE}.bin`,
        fixtureBytes(TONE).toString('base64'),
      );
      // The tone is prepared by the job worker, as in the app.
      const session = await call<number>(page, 'jobs.start', {});
      const preparation = await call<{ hasAudio: boolean; job?: number }>(
        page,
        'jobs.prepareAudio',
        session,
        locations[TONE],
      );
      expect(preparation.hasAudio, `${TONE} has audio`).toBe(true);
      const outcome = await call<{ status: string }>(
        page,
        'jobs.outcome',
        session,
        preparation.job,
      );
      expect(outcome.status, `the preparation of ${TONE}`).toBe('done');
    });

    test.afterEach(async () => {
      await unwatchClock(page);
      // Closes the run and the preview, so the next case arms afresh.
      await call(page, 'playback.close').catch(() => undefined);
      await call(page, 'mixPreview.close').catch(() => undefined);
    });

    test.afterAll(async () => {
      await closePage(page as Page | undefined);
    });

    test(`${transport}: the probe refuses before Play audio and a duration that is not positive`, async () => {
      await expect(probe(1_000)).rejects.toThrow('the mix preview has not started');
      await expect(probe(0)).rejects.toThrow('is not positive');
      await expect(probe(Number.NaN)).rejects.toThrow('is not positive');
      executed[transport].refusal += 1;
    });

    test(`${transport}: the probe records the context's clock from the click and while the tone plays; nothing is asserted about the values`, async () => {
      test.setTimeout(90_000);
      await call(page, 'mixPreview.arm', { plan: 'tone', locations });
      await page.getByRole('button', { name: 'Play audio' }).click();
      const started = await call<Started>(page, 'mixPreview.started');
      expect(started, 'the preview started').toMatchObject({ ok: true, transport });

      const early = await probe(EARLY_PROBE_MS);
      const steady = await probe(STEADY_PROBE_MS);

      for (const [label, report, requested] of [
        ['early', early, EARLY_PROBE_MS],
        ['steady', steady, STEADY_PROBE_MS],
      ] as const) {
        expect(report.requestedMs).toBe(requested);
        expect(report.elapsedMs, `${label}: elapsed`).toBeGreaterThanOrEqual(requested);
        expect(report.reads, `${label}: reads`).toBeGreaterThan(1);
        expect(report.environment.sampleRate).toBe(MIX_RATE);
        expect(report.host.before?.transport, `${label}: the host's transport`).toBe(transport);
        expect(report.host.after?.failure, `${label}: the host's failure`).toBeNull();
        test.info().annotations.push({
          type: `clock probe ${transport} ${label}`,
          description: JSON.stringify(report),
        });
      }
      expect(steady.states, 'the context ran while the tone played').toContain('running');
      executed[transport].probe += 1;
    });

    const hook = <Result>(method: string, ...args: unknown[]) =>
      call<Result>(page, `playback.${method}`, ...args);

    // Watches the page, then arms the project: the watch sees every render the controller posts, the pictures it draws before the click too.
    async function armWatched(plan: 'sync' | 'silent' | 'tone', audio?: 'none') {
      await watchClock(page);
      return hook<PlaybackArmed>('arm', plan, {
        locations,
        ...(audio === undefined ? {} : { audio: false }),
      });
    }

    // Arms the project, watches the page, clicks Play movie, and returns once the clock reads 'running'.
    async function begin(plan: 'sync' | 'silent' | 'tone', audio?: 'none') {
      const armed = await armWatched(plan, audio);
      await clickPlayMovie(page);
      const started = await hook<PlaybackStarted>('started');
      expect(started, 'Play movie started').toMatchObject({ ok: true });
      await untilRunning(page);
      const watched = await readWatch(page);
      const running = firstRunning(watched.samples);
      return {
        armed,
        started: started as Extract<PlaybackStarted, { ok: true }>,
        running,
        clickToRunningMs: watched.clickAt === null ? null : running.before - watched.clickAt,
      };
    }

    test(`${transport}: the sync pattern plays ${PATTERN_SECONDS} s on the audio clock, every flash drawn, the picture following the clock`, async () => {
      test.setTimeout(LONG_TEST_MS);
      const { armed, started, running, clickToRunningMs } = await begin('sync');
      expect(armed).toMatchObject({ duration: DURATION_US, flashes: PATTERN_SECONDS });
      expect(started).toMatchObject({ mode: 'audio', transport });
      expect(running.mode, 'the first reading of a running clock').toBe('audio');

      await untilTime(page, DURATION_US);
      let stats = await hook<PlaybackStats>('stats');
      await waitFor(
        async () => {
          stats = await hook<PlaybackStats>('stats');
          return stats.counters.answered === stats.counters.posted;
        },
        'the last render to be answered',
        5_000,
      );
      const watched = await readWatch(page);
      const flashes = await hook<Flash[]>('flashes');
      const { counters } = stats;
      const { samples } = watched;

      expectNone(
        samples.filter((sample) => sample.state !== 'paused' && sample.mode !== 'audio'),
        'readings on the system clock',
      );
      expect(stats.clock, 'the clock after the run').toMatchObject({ mode: 'audio', fallbacks: 0 });
      expectIncreasing(runPosts(watched));
      const rate = expectRateWithin(samples, running.before + RATE_SETTLE_MS, 'the sync pattern');
      const first = rateBetween(running, sampleAt(samples, running.before + RATE_SETTLE_MS));
      expectPostsOrderly(watched);
      expect(watched.posts.length, 'renders posted, by the page and by the driver').toBe(
        counters.posted,
      );
      expect(counters.answered, 'renders answered').toBe(counters.posted);
      expect(stats.host?.stats.failure, "the host's failure").toBeNull();
      expect(stats.host?.stats.framesMissing, 'source frames the ring did not hold').toBe(0);

      expect(flashes.map((flash) => flash.k)).toEqual(
        Array.from({ length: PATTERN_SECONDS }, (_, k) => k),
      );
      expect(
        flashes
          .filter((flash) => flash.answeredAt === null || flash.heardAt === null)
          .map((flash) => flash.k),
        'flashes with no white frame answered, or no beep heard',
      ).toEqual([]);
      const offsets = flashes.map((flash) => flash.offsetMs as number);
      const meanOffset = offsets.reduce((sum, offset) => sum + offset, 0) / offsets.length;
      expect(
        Math.abs(meanOffset),
        `the mean internal offset of ${offsets.join(', ')}`,
      ).toBeLessThanOrEqual(OFFSET_LIMIT_MS);

      annotate(`sync pattern ${transport}`, {
        clickToRunningMs,
        rate,
        firstTwoSeconds: first,
        holdsAfterRunning: samples.filter(
          (sample) => sample.before > running.before && sample.state === 'holding',
        ).length,
        samples: samples.length,
        offsetsMs: offsets,
        offsetMeanMs: meanOffset,
        offsetMinMs: Math.min(...offsets),
        offsetMaxMs: Math.max(...offsets),
        counters,
        leadMs: stats.leadMs,
        clock: stats.clock,
        anchorJumps: stats.host?.stats.anchorJumps,
        anchors: stats.host?.anchors.length,
        framesMissing: stats.host?.stats.framesMissing,
      });
      // Recorded only: the context's own count of underruns since it started.
      const probed = await call<ProbeReport>(page, 'clockProbe.sample', 500).catch(
        (error: unknown) => ({ error: String(error) }),
      );
      annotate(
        `playbackStats ${transport}`,
        'playbackStats' in probed ? probed.playbackStats : probed,
      );
      executed[transport].pattern += 1;
    });

    // A plan with no audio, with the context running and the processor mixing silence, or with no context at all.
    async function playSilent(clock: 'audio' | 'system'): Promise<void> {
      test.setTimeout(LONG_TEST_MS);
      const { armed, started, running, clickToRunningMs } = await begin(
        'silent',
        clock === 'system' ? 'none' : undefined,
      );
      expect(armed.fingerprints, 'the audio the plan reads').toEqual([]);
      expect(started).toMatchObject(
        clock === 'audio' ? { mode: 'audio', transport } : { mode: 'system', transport: null },
      );
      expect(running.mode).toBe(clock);

      await untilWall(page, running.before + RATE_SETTLE_MS + RATE_WINDOW_MS + 500);
      const stats = await hook<PlaybackStats>('stats');
      const watched = await readWatch(page);
      const { counters } = stats;

      expectIncreasing(runPosts(watched));
      const rate = expectRateWithin(
        watched.samples,
        running.before + RATE_SETTLE_MS,
        `the ${clock} clock of a plan with no audio`,
      );
      expectPostsOrderly(watched);
      const answered = answeredPosts(runPosts(watched));
      expect(answered.length, 'frames answered').toBeGreaterThan(1);
      expectIncreasing(answered);
      // The last frame answered was posted for about the lead after the clock's time then.
      const last = answered[answered.length - 1]!;
      const leadUs = (stats.leadMs as number) * 1000;
      expect(
        Math.abs(last.t - last.clockT - leadUs),
        `the last answered frame, ${last.t} against the clock's ${last.clockT} plus the lead ${leadUs}`,
      ).toBeLessThanOrEqual(LATE_US);
      expect(stats.clock?.mode).toBe(clock);
      if (clock === 'audio') expect(stats.clock?.fallbacks).toBe(0);
      else expect(stats.host, 'no host without audio').toBeNull();

      annotate(`silent ${clock} ${transport}`, {
        clickToRunningMs,
        rate,
        counters,
        leadMs: stats.leadMs,
        lastFrame: { t: last.t, clockT: last.clockT, lateness: last.lateness },
        anchorJumps: stats.host?.stats.anchorJumps,
      });
      executed[transport][clock === 'audio' ? 'silentAudio' : 'silentSystem'] += 1;
    }

    test(`${transport}: a plan with no audio plays at the right speed in audio mode`, async () => {
      await playSilent('audio');
    });

    test(`${transport}: a plan with no audio plays at the right speed in system mode`, async () => {
      await playSilent('system');
    });

    test(`${transport}: slow renders are counted late, never two are in flight, and the picture recovers when they speed up`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await begin('sync');
      const delayedAt = await page.evaluate((ms) => {
        (globalThis as unknown as WatchScope).moviemakerPlayground?.playback?.setRenderDelay(ms);
        return performance.now();
      }, RENDER_DELAY_MS);
      await untilWall(page, delayedAt + DELAYED_PLAY_MS);
      const slow = (await hook<PlaybackStats>('stats')).counters;
      // The lead grows with the round trips, so only the first frames are late: some, not all.
      expect(slow.late, 'frames counted late while renders took 100 ms').toBeGreaterThan(0);
      expect(slow.late, 'frames counted late, of those answered').toBeLessThan(slow.answered);

      const reset = await page.evaluate(() => {
        const scope = globalThis as unknown as WatchScope;
        scope.moviemakerPlayground?.playback?.setRenderDelay(0);
        const watch = scope.clockWatch as Watch;
        return { posted: watch.posts.length, answers: watch.answers };
      });
      await waitInPage(
        page,
        `${RECOVERED_RENDERS} renders posted after the reset to be answered`,
        20_000,
        ({ posted, count }) =>
          ((globalThis as unknown as WatchScope).clockWatch?.posts ?? [])
            .slice(posted)
            .filter((post) => post.answerSeq !== null).length >= count,
        { posted: reset.posted, count: RECOVERED_RENDERS },
      );
      const recovered = (await hook<PlaybackStats>('stats')).counters;
      const watched = await readWatch(page);

      expectPostsOrderly(watched);
      const afterReset = watched.posts.filter(
        (post) => post.answerSeq !== null && post.answerSeq > reset.answers,
      );
      const next = afterReset[0];
      expect(next?.skipped, 'the next frame answered after the delay was set back to 0').toBe(
        false,
      );
      expect(
        next?.lateness as number,
        'the next frame answered, in microseconds late',
      ).toBeLessThanOrEqual(LATE_US);
      expectNone(
        afterReset.filter((post) => (post.lateness ?? 0) > LATE_US),
        'frames answered late after the delay was set back to 0',
      );
      const eighth = watched.posts.slice(reset.posted).filter((post) => post.answerSeq !== null)[
        RECOVERED_RENDERS - 1
      ];
      expect(
        Math.abs(eighth?.lateness as number),
        'the eighth frame posted after the reset',
      ).toBeLessThanOrEqual(LATE_US);
      expect(
        Math.abs(recovered.lastLatenessUs as number),
        "the driver's last lateness once eight renders posted after the reset were answered",
      ).toBeLessThanOrEqual(LATE_US);

      annotate(`late frames ${transport}`, {
        slow,
        recovered,
        lateByThePage: watched.posts.filter((post) => (post.lateness ?? 0) > LATE_US).length,
        maxInFlight: watched.maxInFlight,
        postsAfterReset: watched.posts.length - reset.posted,
        nextLatenessUs: next?.lateness,
        eighthLatenessUs: eighth?.lateness,
      });
      executed[transport].late += 1;
    });

    test(`${transport}: a seek to 12 s during play holds at 12 s until its anchor, then runs; a pause and a resume read the same time, then advance`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await begin('sync');
      await untilTime(page, 1_000_000);
      const seek = await page.evaluate((to) => {
        const scope = globalThis as unknown as WatchScope;
        const playback = scope.moviemakerPlayground?.playback as NonNullable<
          NonNullable<WatchScope['moviemakerPlayground']>['playback']
        >;
        const posted = (scope.clockWatch as Watch).posts.length;
        playback.seek(to);
        return { at: performance.now(), posted, reading: playback.read() };
      }, SEEK_TO_US);
      expect(seek.reading, 'the clock right after the seek').toEqual({
        t: SEEK_TO_US,
        state: 'holding',
        mode: 'audio',
      });
      await untilRunning(page, seek.at);
      const resumedRunning = firstRunning((await readWatch(page)).samples, seek.at);
      await untilWall(page, resumedRunning.before + 500);
      const afterSeek = await readWatch(page);
      const seekStats = await hook<PlaybackStats>('stats');
      const sinceSeek = afterSeek.samples.filter((sample) => sample.before >= seek.at);
      // A hold reads the floor, which the driver's read ahead of now may have raised by up to the lead.
      const leadUs = (seekStats.leadMs as number) * 1000;
      const holdCeiling = SEEK_TO_US + leadUs + SAMPLE_INTERVAL_MS * 1000;
      const holdDetail = JSON.stringify({
        leadMs: seekStats.leadMs,
        anchors: seekStats.host?.anchors,
        anchorJumps: seekStats.host?.stats.anchorJumps,
        reads: sinceSeek
          .filter((sample) => sample.before < resumedRunning.before)
          .map((sample) => ({ at: sample.before - seek.at, t: sample.t, state: sample.state })),
      });
      expectNone(
        sinceSeek.filter(
          (sample) =>
            sample.before < resumedRunning.before &&
            (sample.state !== 'holding' || sample.t < SEEK_TO_US || sample.t > holdCeiling),
        ),
        `readings before the clock ran again that were not holding between 12 s and ${holdCeiling} µs (12 s, the lead, one sampler interval); ${holdDetail}`,
      );
      expectNone(
        sinceSeek.filter((sample) => sample.t < SEEK_TO_US),
        'readings below 12 s after the seek',
      );
      expect(resumedRunning.t, 'the first running reading after the seek').toBeGreaterThanOrEqual(
        SEEK_TO_US,
      );
      expect(sinceSeek[sinceSeek.length - 1]!.t, 'the clock 500 ms later').toBeGreaterThan(
        resumedRunning.t,
      );
      expectNone(
        sinceSeek.filter((sample) => sample.mode !== 'audio'),
        'readings after the seek on the system clock',
      );
      expectNone(
        afterSeek.posts.slice(seek.posted).filter((post) => post.t < SEEK_TO_US),
        'renders posted for a time before 12 s after the seek',
      );

      const paused = await page.evaluate(() => {
        const playback = (globalThis as unknown as WatchScope).moviemakerPlayground
          ?.playback as NonNullable<NonNullable<WatchScope['moviemakerPlayground']>['playback']>;
        const t = playback.pause();
        return { t, at: performance.now(), reading: playback.read() };
      });
      expect(paused.reading, 'the clock right after the pause').toMatchObject({
        t: paused.t,
        state: 'paused',
      });
      await untilWall(page, paused.at + 300);
      const whilePaused = (await readWatch(page)).samples.filter(
        (sample) => sample.before >= paused.at,
      );
      expectNone(
        whilePaused.filter((sample) => sample.state !== 'paused' || sample.t !== paused.t),
        'readings 300 ms after the pause that were not the time it stopped at',
      );

      const resumeAt = await page.evaluate(() => performance.now());
      expect(await hook<PlaybackStarted>('play'), 'the resume').toMatchObject({ ok: true });
      await untilRunning(page, resumeAt);
      const resumed = firstRunning((await readWatch(page)).samples, resumeAt);
      await untilWall(page, resumed.before + 500);
      const sinceResume = (await readWatch(page)).samples.filter(
        (sample) => sample.before >= resumeAt,
      );
      const resumeStats = await hook<PlaybackStats>('stats');
      const resumeCeiling =
        paused.t + (resumeStats.leadMs as number) * 1000 + SAMPLE_INTERVAL_MS * 1000;
      const resumeHolds = sinceResume.filter((sample) => sample.before < resumed.before);
      // The resume starts the clock some awaits after the call, so a read in between is still paused; a paused read after a holding one is not allowed.
      const firstHeld = resumeHolds.findIndex((sample) => sample.state === 'holding');
      expectNone(
        resumeHolds.filter(
          (sample, index) =>
            (sample.state !== 'holding' && sample.state !== 'paused') ||
            (sample.state === 'paused' && firstHeld !== -1 && index > firstHeld) ||
            sample.t < paused.t ||
            sample.t > resumeCeiling,
        ),
        `readings before the clock ran again that were not paused, then holding, between the paused time ${paused.t} and ${resumeCeiling} µs (the paused time, the lead, one sampler interval); ${JSON.stringify(
          {
            leadMs: resumeStats.leadMs,
            anchors: resumeStats.host?.anchors,
            reads: resumeHolds.map((sample) => ({
              at: sample.before - resumeAt,
              t: sample.t,
              state: sample.state,
            })),
          },
        )}`,
      );
      expectNone(
        sinceResume.filter((sample) => sample.t < paused.t),
        'readings below the paused time after the resume',
      );
      expect(resumed.t, 'the first running reading after the resume').toBeGreaterThanOrEqual(
        paused.t,
      );
      expect(sinceResume[sinceResume.length - 1]!.t, 'the clock 500 ms later').toBeGreaterThan(
        resumed.t,
      );

      const holds = sinceSeek.filter((sample) => sample.before < resumedRunning.before);
      annotate(`seek and resume ${transport}`, {
        leadMs: seekStats.leadMs,
        holdCeilingUs: holdCeiling,
        holdReadsBeforeRunning: holds.length,
        holdMaxAboveSeekUs: Math.max(...holds.map((sample) => sample.t - SEEK_TO_US)),
        anchors: seekStats.host?.anchors,
        anchorJumps: seekStats.host?.stats.anchorJumps,
        holdAfterSeekMs: resumedRunning.before - seek.at,
        firstRunningAfterSeekUs: resumedRunning.t,
        pausedAtUs: paused.t,
        resumeLeadMs: resumeStats.leadMs,
        resumeHoldCeilingUs: resumeCeiling,
        resumeHoldMaxAbovePausedUs: Math.max(...resumeHolds.map((sample) => sample.t - paused.t)),
        resumePausedReads: resumeHolds.filter((sample) => sample.state === 'paused').length,
        holdAfterResumeMs: resumed.before - resumeAt,
        firstRunningAfterResumeUs: resumed.t,
      });
      executed[transport].seek += 1;
    });

    test(`${transport}: with the context suspended the clock holds, falls to the system clock at the hold limit with t continuous, and stays there`, async () => {
      test.setTimeout(LONG_TEST_MS);
      // The page's frames are held until the fall, so the controller has not yet seen the clock run (Q5.62 (b), CL6): the context is suspended in a run that is still 'starting'.
      await armWatched('tone');
      await recordAudioContext(page);
      await holdFrames(page);
      await clickPlayMovie(page);
      await untilRunning(page);
      const suspend = await page.evaluate(async () => {
        const playback = (globalThis as unknown as WatchScope).moviemakerPlayground
          ?.playback as NonNullable<NonNullable<WatchScope['moviemakerPlayground']>['playback']>;
        const calledAt = performance.now();
        await playback.suspendContext();
        return { calledAt, resolvedAt: performance.now(), status: playback.state().status };
      });
      expect(suspend.status, 'the run when the context was suspended').toBe('starting');
      await waitInPage(
        page,
        "the clock to fall to 'system'",
        HOLD_LIMIT_MS + 10_000,
        (since) =>
          ((globalThis as unknown as WatchScope).clockWatch?.samples ?? []).some(
            (sample) =>
              sample.before >= since && sample.mode === 'system' && sample.state !== 'paused',
          ),
        suspend.calledAt,
      );
      const fell = (await readWatch(page)).samples.find(
        (sample) =>
          sample.before >= suspend.calledAt &&
          sample.mode === 'system' &&
          sample.state !== 'paused',
      ) as Sample;
      await untilWall(page, fell.before + RATE_WINDOW_MS + 500);

      // The frames run again: the controller finds the clock running on the system clock, and its `play()` settles.
      await page.evaluate(() => (globalThis as unknown as WatchScope).frameGate?.open());
      // Resuming the context lets the host answer `stats`; the clock stays on the system clock.
      const resumedAt = await page.evaluate(() => performance.now());
      // Chrome takes about 1 s to resume a context suspended this long, so one attempt may wait out its second and the next finds it running.
      let resumeAttempts = 0;
      await waitFor(
        async () => {
          resumeAttempts += 1;
          return page.evaluate(async (waitMs) => {
            const context = (globalThis as unknown as WatchScope).contextRecord?.last;
            if (context === undefined) throw new Error('no audio context has been made');
            await Promise.race([
              context.resume(),
              new Promise((resolveWait) => setTimeout(resolveWait, waitMs)),
            ]);
            return context.state === 'running';
          }, RESUME_ATTEMPT_MS);
        },
        'the context to resume',
        RESUME_WAIT_MS,
      );
      const resumeMs = (await page.evaluate(() => performance.now())) - resumedAt;
      expect(await hook<PlaybackStarted>('started'), 'Play movie started').toMatchObject({
        ok: true,
      });
      await untilWall(page, resumedAt + 1_000);
      const stats = await hook<PlaybackStats>('stats');
      const { samples } = await readWatch(page);

      const heldAt = samples.findIndex(
        (sample) =>
          sample.before >= suspend.calledAt &&
          sample.state === 'holding' &&
          sample.mode === 'audio',
      );
      const fellAt = samples.findIndex(
        (sample, index) => index > heldAt && sample.mode === 'system' && sample.state !== 'paused',
      );
      expect(heldAt, 'a reading that held on the audio clock after the suspend').toBeGreaterThan(0);
      expect(fellAt, 'the first reading on the system clock').toBeGreaterThan(heldAt);
      const lastGood = samples[heldAt - 1] as Sample;
      const held = samples[heldAt] as Sample;
      const lastHeld = samples[fellAt - 1] as Sample;
      const falling = samples[fellAt] as Sample;
      expect(lastGood.state, 'the reading before the hold').toBe('running');
      expectNone(
        samples
          .slice(heldAt, fellAt)
          .filter(
            (sample) =>
              sample.state !== 'holding' || sample.mode !== 'audio' || sample.t !== held.t,
          ),
        'readings during the hold that were not the held time on the audio clock',
      );
      expect(held.t, 'the held time against the last time heard').toBeGreaterThanOrEqual(
        lastGood.t,
      );
      // The hold began after the last good read and no later than the first held reading.
      expect(
        falling.after - lastGood.before,
        'milliseconds from the last good reading to the first on the system clock',
      ).toBeGreaterThanOrEqual(HOLD_LIMIT_MS);
      expect(
        lastHeld.before - held.after,
        'milliseconds the clock was still reading hold after its first held reading',
      ).toBeLessThan(HOLD_LIMIT_MS);
      // No step beyond one read interval, to the rate check's tolerance.
      const step = falling.t - lastHeld.t;
      expect(step, 'the step across the fall').toBeGreaterThanOrEqual(0);
      expect(step, 'the step across the fall, in microseconds').toBeLessThanOrEqual(
        (falling.after - lastHeld.before) * 1000 * (1 + RATE_TOLERANCE),
      );
      expectNone(
        samples
          .slice(fellAt)
          .filter((sample) => sample.mode !== 'system' || sample.state !== 'running'),
        'readings after the fall that were not running on the system clock',
      );
      const rate = expectRateWithin(samples, falling.before, 'the system clock after the fall');
      expect(stats.clock, 'the clock after the fall').toMatchObject({
        mode: 'system',
        fallbacks: 1,
        lastFallback: 'context-not-running',
      });

      annotate(`fallback ${transport}`, {
        suspendResolvedAfterMs: suspend.resolvedAt - suspend.calledAt,
        firstHeldAfterSuspendMs: held.before - suspend.calledAt,
        holdMs: falling.before - held.before,
        stepAcrossFallUs: step,
        resumeMs,
        resumeAttempts,
        heldUs: held.t,
        rate,
        clock: stats.clock,
      });
      executed[transport].fallback += 1;
    });
  });
}

test('the groups ran every case, and no page raised an error or a console warning', () => {
  const ran = Object.fromEntries(CASES.map((name) => [name, 1]));
  expect(
    executed,
    'the per-worker counters of the cases run: they hold only when no case failed, since Playwright starts a new worker after a failure',
  ).toEqual({ shared: ran, port: ran });
  expect(pageProblems).toEqual([]);
});
