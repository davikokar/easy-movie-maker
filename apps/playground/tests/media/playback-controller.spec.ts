import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Transport = 'shared' | 'port';
type ClockState = 'paused' | 'holding' | 'running' | 'ended';
type ClockMode = 'audio' | 'system';

interface Reading {
  t: number;
  state: ClockState;
  mode: ClockMode;
}

interface PlaybackArmed {
  duration: number;
  fingerprints: string[];
  flashes: number;
}

type PlaybackStarted =
  | {
      ok: true;
      from: number;
      duration: number;
      mode: ClockMode;
      transport: Transport | null;
      contextState: string | null;
      sampleRate: number | null;
      sound: { on: boolean; mode?: string };
    }
  | { ok: false; failure: { code: string; message: string } };

interface Anchor {
  position: number;
  contextFrame: number;
  epoch: number;
  reason: 'start' | 'jump';
}

interface Counters {
  posted: number;
  answered: number;
  skipped: number;
  replaced: number;
}

interface HookStats {
  state: { status: string; t: number; duration: number };
  counters: Counters;
  clock: { mode: ClockMode; fallbacks: number; lastFallback: string | null } | null;
  host: {
    anchors: Anchor[];
    stats: {
      transport: Transport;
      playing: boolean;
      framesMissing: number;
      issues: { code: string; fingerprint: string }[];
      failure: { code: string } | null;
    };
  } | null;
}

interface StateChange {
  status: 'paused' | 'starting' | 'playing' | 'ended';
  scrubbing: boolean;
  t: number;
  duration: number;
  reading: Reading;
  at: number;
}

interface Diagnostic {
  key: string;
  kind: string;
  code: string;
  message: string;
}

// A message posted to a worker, or an answer from it: `worker` numbers the workers the page posted to.
interface EngineEvent {
  at: number;
  worker: number;
  dir: 'post' | 'answer';
  type: string;
  requestId?: number;
  t?: number;
}

interface EngineWatch {
  events: EngineEvent[];
  // The worker that was sent a `render`.
  engine: number | null;
  restore(): void;
}

interface AudioWatch {
  native: typeof AudioContext;
  last: AudioContext | undefined;
  // Whether each context was made, and each `resume()` was called, inside a click's dispatch.
  created: { inClick: boolean; sampleRate: number }[];
  resumes: boolean[];
  restore(): void;
}

interface FeedChange {
  at: number;
  // Every diagnostic of the store as `key|code`, and the host's issues as `code:fingerprint`.
  diagnostics: string[];
  issues: string[];
}

interface FeedWatch {
  changes: FeedChange[];
  stop(): void;
}

interface PlaygroundScope {
  moviemakerPlayground?: {
    playback?: {
      read: () => Reading;
      stats: () => Promise<HookStats>;
      diagnostics: () => Diagnostic[];
      failFeeder: () => void;
      beginScrub: () => unknown;
      scrubTo: (t: number) => void;
      endScrub: () => unknown;
    };
    capture?: (t: number) => Promise<{ width: number; height: number }>;
  };
  engineWatch?: EngineWatch;
  audioWatch?: AudioWatch;
  feedWatch?: FeedWatch;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const TONE = 'audio-aac-stereo-20s';
// A 1 s tone nobody prepares before the case: the app session's job does it.
const UNPREPARED = 'audio-aac';
const MIX_RATE = 48_000;
const SECOND = 1_000_000;
const ISOLATION_HEADERS = ['cross-origin-opener-policy', 'cross-origin-embedder-policy'];
// The controller reads the host's stats this often (FE1).
const FEED_POLL_MS = 100;
const RENDER_DELAY_MS = 100;
const BURST_STEPS = 200;
const LONG_TEST_MS = 90_000;
// The preview clock's default hold limit: a clock that is not heard by then falls to the system clock.
const HOLD_LIMIT_MS = 2_000;

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

const CASES = ['cold', 'gesture', 'edit', 'scrub', 'recovery', 'feed', 'close'] as const;
const ONCE_CASES = ['burst', 'end', 'document', 'hidden'] as const;

// Counted in the worker process that runs the case: a failed case restarts the worker, and the last test then fails too.
const executed: Record<Transport | 'once', Record<string, number>> = {
  shared: {},
  port: {},
  once: {},
};

function ran(group: Transport | 'once', name: string): void {
  executed[group][name] = (executed[group][name] ?? 0) + 1;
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

const pause = (ms: number) => new Promise((resolveWait) => setTimeout(resolveWait, ms));

// The page's every response without the two headers that isolate it, so it is not cross-origin isolated.
async function withoutIsolationHeaders(route: Route): Promise<void> {
  const response = await route.fetch();
  const headers = { ...response.headers() };
  for (const name of Object.keys(headers)) {
    if (ISOLATION_HEADERS.includes(name.toLowerCase())) delete headers[name];
  }
  await route.fulfill({ response, headers });
}

// Every message the page posts to a worker, and every frame answer back, in order; the engine worker is the one sent a `render`.
async function watchEngine(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scope = globalThis as unknown as PlaygroundScope;
    scope.engineWatch?.restore();
    const original = Worker.prototype.postMessage;
    const ids = new WeakMap<Worker, number>();
    let workers = 0;
    const watch: EngineWatch = {
      events: [],
      engine: null,
      restore() {
        Worker.prototype.postMessage = original;
      },
    };
    scope.engineWatch = watch;
    interface Message {
      type?: unknown;
      requestId?: number;
      t?: number;
    }
    Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
      const message = args[0] as Message | null;
      if (typeof message?.type === 'string') {
        let id = ids.get(this);
        if (id === undefined) {
          const worker = workers;
          workers += 1;
          id = worker;
          ids.set(this, worker);
          this.addEventListener('message', (event: MessageEvent<Message>) => {
            const { type, requestId, t } = event.data;
            if (type !== 'frame-ready' && type !== 'frame-skipped' && type !== 'frame-captured') {
              return;
            }
            // The controller's own listener ran first and may have posted inside this event; `timeStamp` orders the answer before that post.
            watch.events.push({
              at: event.timeStamp,
              worker,
              dir: 'answer',
              type,
              ...(requestId === undefined ? {} : { requestId }),
              ...(t === undefined ? {} : { t }),
            });
          });
        }
        if (message.type === 'render') watch.engine = id;
        watch.events.push({
          at: performance.now(),
          worker: id,
          dir: 'post',
          type: message.type,
          ...(message.requestId === undefined ? {} : { requestId: message.requestId }),
          ...(message.t === undefined ? {} : { t: message.t }),
        });
      }
      return (original as (...rest: unknown[]) => void).apply(this, args);
    } as typeof original;
  });
}

// The events of the engine worker alone.
async function engineEvents(page: Page): Promise<EngineEvent[]> {
  const watch = await page.evaluate(() => {
    const found = (globalThis as unknown as PlaygroundScope).engineWatch;
    if (found === undefined) throw new Error('the engine worker is not watched');
    return { events: found.events, engine: found.engine };
  });
  return watch.events
    .filter((event) => event.worker === watch.engine)
    .map((event, index) => ({ event, index }))
    .sort(
      (a, b) =>
        a.event.at - b.event.at ||
        Number(b.event.dir === 'answer') - Number(a.event.dir === 'answer') ||
        a.index - b.index,
    )
    .map(({ event }) => event);
}

const posted = (events: EngineEvent[], type: string): EngineEvent[] =>
  events.filter((event) => event.dir === 'post' && event.type === type);

// The most renders unanswered at once, by their request IDs.
function maxRendersInFlight(events: EngineEvent[]): number {
  const open = new Set<number>();
  let most = 0;
  for (const event of events) {
    if (event.requestId === undefined) continue;
    if (event.dir === 'post' && event.type === 'render') {
      open.add(event.requestId);
      most = Math.max(most, open.size);
    } else if (event.dir === 'answer') open.delete(event.requestId);
  }
  return most;
}

// The audio contexts the page makes, whether each was made and resumed inside a click, and the last one.
async function watchAudio(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scope = globalThis as unknown as PlaygroundScope;
    scope.audioWatch?.restore();
    const Native = globalThis.AudioContext;
    let inClick = false;
    const enter = () => {
      inClick = true;
    };
    const leave = () => {
      inClick = false;
    };
    window.addEventListener('click', enter, true);
    window.addEventListener('click', leave, false);
    const watch: AudioWatch = {
      native: Native,
      last: undefined,
      created: [],
      resumes: [],
      restore() {
        globalThis.AudioContext = Native;
        window.removeEventListener('click', enter, true);
        window.removeEventListener('click', leave, false);
      },
    };
    globalThis.AudioContext = class extends Native {
      constructor(options?: AudioContextOptions) {
        super(options);
        watch.created.push({ inClick, sampleRate: this.sampleRate });
        watch.last = this;
      }

      override resume(): Promise<void> {
        watch.resumes.push(inClick);
        return super.resume();
      }
    };
    scope.audioWatch = watch;
  });
}

async function audioState(page: Page) {
  return page.evaluate(() => {
    const watch = (globalThis as unknown as PlaygroundScope).audioWatch;
    if (watch === undefined) throw new Error('the audio contexts are not watched');
    return {
      created: watch.created,
      resumes: watch.resumes,
      lastState: watch.last?.state ?? null,
    };
  });
}

// The store's diagnostics and the host's issues, read in a loop in the page; each change of either is kept.
async function watchStore(page: Page): Promise<void> {
  await page.evaluate(() => {
    const scope = globalThis as unknown as PlaygroundScope;
    scope.feedWatch?.stop();
    const playback = scope.moviemakerPlayground?.playback;
    if (playback === undefined) throw new Error('the playground has no playback hook');
    const changes: FeedChange[] = [];
    let stopped = false;
    let last = '';
    scope.feedWatch = {
      changes,
      stop() {
        stopped = true;
      },
    };
    const loop = async (): Promise<void> => {
      while (!stopped) {
        const diagnostics = playback
          .diagnostics()
          .map((diagnostic) => `${diagnostic.key}|${diagnostic.code}`);
        const stats = await playback.stats();
        const issues = (stats.host?.stats.issues ?? []).map(
          (issue) => `${issue.code}:${issue.fingerprint}`,
        );
        const now = JSON.stringify([diagnostics, issues]);
        if (now !== last) {
          last = now;
          changes.push({ at: performance.now(), diagnostics, issues });
        }
        await new Promise((resolveLoop) => setTimeout(resolveLoop, 2));
      }
    };
    // The loop's failure is the spec's: a store that never changes.
    loop().catch(() => {
      stopped = true;
    });
  });
}

async function unwatch(page: Page): Promise<void> {
  await page
    .evaluate(() => {
      const scope = globalThis as unknown as PlaygroundScope;
      scope.engineWatch?.restore();
      scope.audioWatch?.restore();
      scope.feedWatch?.stop();
      scope.engineWatch = undefined;
      scope.audioWatch = undefined;
      scope.feedWatch = undefined;
    })
    .catch(() => undefined);
}

// The page's `document.hidden` redefined, as Playwright cannot hide a page.
async function setDocumentHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    if (value) Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
    else delete (document as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

for (const transport of ['shared', 'port'] as const) {
  const isolated = transport === 'shared';

  test.describe(`the playback controller on the ${transport} transport`, () => {
    let page: Page;
    const locations: Record<string, string> = {};

    const hook = <Result>(method: string, ...args: unknown[]) =>
      call<Result>(page, `playback.${method}`, ...args);

    const clickPlayMovie = () => page.getByRole('button', { name: 'Play movie' }).click();

    const untilRunning = (what = "the clock to read 'running'") =>
      waitFor(async () => (await hook<Reading>('read')).state === 'running', what, 20_000);

    // Watches the page, arms the project, clicks Play movie, and returns once the clock reads 'running'.
    async function begin(
      project: 'sync' | 'silent' | 'tone',
      options: { locations?: Record<string, string>; tone?: string } = {},
    ) {
      await watchEngine(page);
      const armed = await hook<PlaybackArmed>('arm', project, {
        locations: options.locations ?? locations,
        ...(options.tone === undefined ? {} : { tone: options.tone }),
      });
      await clickPlayMovie();
      const started = await hook<PlaybackStarted>('started');
      expect(started, 'Play movie started').toMatchObject({ ok: true });
      await untilRunning();
      return { armed, started: started as Extract<PlaybackStarted, { ok: true }> };
    }

    const diagnostics = () => hook<Diagnostic[]>('diagnostics');

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(120_000);
      page = await openPlayground(browser, async (opened) => {
        opened.on('console', (message) => {
          if (message.location().url.endsWith('/favicon.ico')) return;
          // The new document of the `document` case holds photos nobody stored: the worker's frame source warns that one is missing.
          if (message.text().startsWith('media frame source {code: source-missing,')) return;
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
          hooks?.media !== undefined && hooks.jobs !== undefined && hooks.playback !== undefined
        );
      });
      for (const name of [TONE, UNPREPARED]) {
        locations[name] = await call<string>(
          page,
          'media.storeMedia',
          `${name}.bin`,
          fixtureBytes(name).toString('base64'),
        );
      }
      // The tone is prepared by the job worker, as in the app; the unprepared one is left to T94.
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
      await unwatch(page);
      await setDocumentHidden(page, false).catch(() => undefined);
      await call(page, 'playback.close').catch(() => undefined);
    });

    test.afterAll(async () => {
      await closePage(page as Page | undefined);
    });

    // Keep this case first in its describe: it needs the page's first play, with the context, the worklet module and the feeding worker cold.
    test(`${transport}: a cold start resolves play() ok, with the audio clock, or with the system clock only through the hold limit's fall`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchEngine(page);
      await hook<PlaybackArmed>('arm', 'sync', { locations });
      await clickPlayMovie();
      const started = await hook<PlaybackStarted>('started');
      expect(started, 'Play movie started').toMatchObject({ ok: true });
      const stats = await hook<HookStats>('stats');
      const log = await hook<StateChange[]>('stateLog');
      const starting = log.find((change) => change.status === 'starting');
      const playing = log.find((change) => change.status === 'playing');
      expect(starting, `a change to starting in ${JSON.stringify(log)}`).toBeDefined();
      expect(playing, `a change to playing in ${JSON.stringify(log)}`).toBeDefined();
      const toPlayingMs = (playing as StateChange).at - (starting as StateChange).at;
      const { mode } = started as Extract<PlaybackStarted, { ok: true }>;
      test.info().annotations.push({
        type: `cold start ${transport}`,
        description: JSON.stringify({ mode, toPlayingMs, clock: stats.clock }),
      });
      if (mode === 'audio') {
        expect(
          stats.clock,
          'the clock after a cold start that played on the audio clock',
        ).toMatchObject({ mode: 'audio', fallbacks: 0, lastFallback: null });
      } else {
        expect(
          stats.clock,
          'the clock after a cold start that fell to the system clock',
        ).toMatchObject({ mode: 'system', fallbacks: 1, lastFallback: 'output-stalled' });
        expect(
          toPlayingMs,
          'milliseconds from the click to the first change to playing, which is the fall',
        ).toBeGreaterThanOrEqual(HOLD_LIMIT_MS);
      }
      ran(transport, 'cold');
    });

    test(`${transport}: the click on Play resolves play() with the sound on, the audio clock, a 48 000 Hz context and the ${transport} transport; no playing before the clock runs`, async () => {
      test.setTimeout(LONG_TEST_MS);
      // A warm-up play, unasserted: a cold start may legitimately fall back to the system clock after the hold limit (K52), so the asserted play is on a warm page.
      await hook<PlaybackArmed>('arm', 'sync', { locations });
      await clickPlayMovie();
      await hook<PlaybackStarted>('started');
      await waitFor(
        async () => (await hook<HookStats>('stats')).state.status === 'playing',
        'the warm-up play to run',
        20_000,
      ).catch(() => undefined);
      await hook('close');
      await watchAudio(page);
      const { started } = await begin('sync');
      expect(started).toMatchObject({
        ok: true,
        mode: 'audio',
        transport,
        sampleRate: MIX_RATE,
        contextState: 'running',
        sound: { on: true, mode: 'audio' },
      });

      // AU1: the context is made and resumed inside the click.
      const audio = await audioState(page);
      expect(audio.created, 'audio contexts made').toEqual([
        { inClick: true, sampleRate: MIX_RATE },
      ]);
      expect(audio.resumes[0], 'the first resume() was called inside the click').toBe(true);

      const stats = await hook<HookStats>('stats');
      expect(stats.state.status).toBe('playing');
      expect(stats.clock?.mode, "the clock's mode").toBe('audio');
      expect(stats.host?.stats.transport, "the host's transport").toBe(transport);

      // CL2: every change to playing was made with the clock reading running.
      const log = await hook<StateChange[]>('stateLog');
      const firstPlaying = log.findIndex((change) => change.status === 'playing');
      expect(firstPlaying, `a change to playing in ${JSON.stringify(log)}`).toBeGreaterThan(0);
      expect(log[firstPlaying - 1]?.status, 'the change before it').toBe('starting');
      expect(
        log
          .filter((change) => change.status === 'playing')
          .filter((change) => change.reading.state !== 'running'),
        'changes to playing made while the clock did not read running',
      ).toEqual([]);
      expect(
        log.slice(0, firstPlaying).filter((change) => change.reading.state === 'running'),
        'changes before the first playing that read a running clock',
      ).toEqual([]);
      ran(transport, 'gesture');
    });

    test(`${transport}: an edit during play changes neither the run nor the anchors, posts one plan each, and the run ends at the new duration`, async () => {
      test.setTimeout(LONG_TEST_MS);
      const { armed } = await begin('tone');
      await waitFor(
        async () => (await hook<Reading>('read')).t >= SECOND,
        'the clock to reach 1 s',
      );
      const before = await hook<HookStats>('stats');
      const plans = async () => posted(await engineEvents(page), 'plan').length;
      let planCount = await plans();

      // Chrome's audio thread repeats and then skips a render quantum now and then, at any time of a run, and the processor posts a pair of 'jump' anchors for it: an edit's own anchors are looked for in the short window after it.
      const anchorsNow = async () => (await hook<HookStats>('stats')).host?.anchors;
      for (const kind of ['volume', 'shorten']) {
        const anchorsBefore = await anchorsNow();
        await hook('edit', kind);
        await waitFor(async () => (await plans()) > planCount, `the plan of the ${kind} edit`);
        await pause(100);
        expect(await anchorsNow(), `anchors added by the ${kind} edit`).toEqual(anchorsBefore);
        // One plan for the edit, and no other after it.
        await pause(200);
        expect(await plans(), `plans posted after the ${kind} edit`).toBe(planCount + 1);
        planCount += 1;
        expect((await hook<HookStats['state']>('state')).status, 'the run after the edit').toBe(
          'playing',
        );
      }

      await waitFor(
        async () => (await hook<HookStats['state']>('state')).status === 'ended',
        'the run to end',
        30_000,
      );
      const state = await hook<HookStats['state']>('state');
      const after = await hook<HookStats>('stats');
      expect(state.duration, 'the duration after shortening the last clip').toBe(
        armed.duration / 2,
      );
      expect(state.t, 'the run ended at the new duration').toBe(state.duration);

      const log = await hook<StateChange[]>('stateLog');
      const firstPlaying = log.findIndex((change) => change.status === 'playing');
      expect(
        log.slice(firstPlaying, -1).map((change) => change.status),
        'the status between the first playing and the end',
      ).toEqual(Array.from({ length: log.length - 1 - firstPlaying }, () => 'playing'));
      expect(log[log.length - 1]?.status).toBe('ended');
      expect(
        log.some((change) => change.status === 'playing' && change.duration === state.duration),
        'a change of the duration while playing',
      ).toBe(true);
      expect(
        after.host?.anchors.filter((anchor) => anchor.reason === 'start'),
        "'start' anchors the processor posted since the run began",
      ).toEqual(before.host?.anchors.filter((anchor) => anchor.reason === 'start'));
      expect(after.host?.stats.framesMissing, 'source frames the ring did not hold').toBe(0);
      ran(transport, 'edit');
    });

    test(`${transport}: a scrub during play pauses the host, its 30 steps add no anchor, and its end adds one start anchor at its last time`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await begin('sync');
      await waitFor(
        async () => (await hook<Reading>('read')).t >= SECOND,
        'the clock to reach 1 s',
      );
      const before = await hook<HookStats>('stats');
      expect(before.host?.stats.playing, 'the host plays before the scrub').toBe(true);
      const lastT = 8 * SECOND;
      const steps = Array.from({ length: 30 }, (_, step) =>
        step === 29 ? lastT : 3 * SECOND + step * 100_000,
      );

      await page.evaluate(async (times) => {
        const playback = (globalThis as unknown as PlaygroundScope).moviemakerPlayground?.playback;
        if (playback === undefined) throw new Error('the playground has no playback hook');
        playback.beginScrub();
        for (const t of times) {
          playback.scrubTo(t);
          await new Promise((resolveStep) => setTimeout(resolveStep, 20));
        }
      }, steps);
      const during = await hook<HookStats>('stats');
      expect(during.state, 'the controller during the scrub').toMatchObject({
        status: 'paused',
        t: lastT,
      });
      expect(during.host?.stats.playing, 'the host plays during the scrub').toBe(false);
      expect(during.host?.anchors, 'anchors added by 30 steps of the scrub').toEqual(
        before.host?.anchors,
      );

      expect(await hook('endScrub')).toEqual({ ok: true });
      await waitFor(
        async () =>
          ((await hook<HookStats>('stats')).host?.anchors.length ?? 0) >
          before.host!.anchors.length,
        'the anchor of the scrub end',
      );
      await untilRunning("the clock to run again after the scrub's end");
      await pause(500);
      const after = await hook<HookStats>('stats');
      const added = (after.host?.anchors ?? []).slice(before.host!.anchors.length);
      const starts = added.filter((anchor) => anchor.reason === 'start');
      expect(starts.length, `start anchors added in ${JSON.stringify(added)}`).toBe(1);
      expect(starts[0]?.position, 'the start anchor, in frames').toBe((lastT / SECOND) * MIX_RATE);
      expect(await hook<Reading>('read'), 'the clock after the scrub').toMatchObject({
        state: 'running',
        mode: 'audio',
      });
      expect((await hook<HookStats['state']>('state')).status, 'the run after the scrub').toBe(
        'playing',
      );
      expect(after.host?.stats.framesMissing, 'source frames the ring did not hold').toBe(0);
      ran(transport, 'scrub');
    });

    test(`${transport}: a feeding worker that ends is reported, a new host runs on the same transport, and the context is the same and open`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchAudio(page);
      await begin('sync');
      await watchStore(page);
      const failedAt = await page.evaluate(() => {
        const playback = (globalThis as unknown as PlaygroundScope).moviemakerPlayground?.playback;
        playback?.failFeeder();
        return performance.now();
      });
      const failedKey = 'playback:host-failed|feeder-failed';
      const changes = () =>
        page.evaluate(() => (globalThis as unknown as PlaygroundScope).feedWatch?.changes ?? []);
      await waitFor(
        async () => (await changes()).some((change) => change.diagnostics.includes(failedKey)),
        'the store to hold playback:host-failed with feeder-failed',
        5_000,
      );
      const shown = (await changes()).find((change) => change.diagnostics.includes(failedKey));
      expect(
        (shown?.at ?? Infinity) - failedAt,
        'milliseconds from the end of the feeding worker to the diagnostic, in two polls',
      ).toBeLessThanOrEqual(2 * FEED_POLL_MS);
      expect(
        (await diagnostics()).filter((diagnostic) => diagnostic.key === 'playback:host-failed'),
        'the diagnostics of the failure',
      ).toMatchObject([{ kind: 'playback', code: 'feeder-failed' }]);
      // The clock reads 'running' on the interim system clock (HR2) and, on the new host's, one frame before `status` is `playing`: the controller's own state is waited for.
      await waitFor(
        async () => {
          const read = await hook<HookStats>('stats');
          return read.state.status === 'playing' && read.clock?.mode === 'audio';
        },
        'the run to play on the audio clock again after the new host',
        20_000,
      );
      const stats = await hook<HookStats>('stats');
      expect(stats.state.status).toBe('playing');
      expect(stats.clock?.mode, 'the clock after the recovery').toBe('audio');
      expect(stats.host?.stats.transport, "the new host's transport").toBe(transport);
      expect(stats.host?.stats.failure, "the new host's failure").toBeNull();
      const audio = await audioState(page);
      expect(audio.created, 'audio contexts made: the host failed, not the context').toHaveLength(
        1,
      );
      expect(audio.lastState, "the context's state").toBe('running');
      ran(transport, 'recovery');
    });

    test(`${transport}: a tone not yet prepared shows one feed diagnostic, its job prepares it, the reopen reaches the controller's host, and nothing is held or reported again`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchEngine(page);
      const armed = await hook<PlaybackArmed>('arm', 'tone', { locations, tone: UNPREPARED });
      expect(armed.fingerprints, 'the tone is the only audio of the plan').toHaveLength(1);
      const fingerprint = armed.fingerprints[0] as string;
      await watchStore(page);
      await clickPlayMovie();
      expect(await hook<PlaybackStarted>('started'), 'Play movie started').toMatchObject({
        ok: true,
      });

      const changes = () =>
        page.evaluate(() => (globalThis as unknown as PlaygroundScope).feedWatch?.changes ?? []);
      const feedOf = (change: FeedChange) =>
        change.diagnostics.filter((entry) => entry.startsWith('feed:'));
      const key = `feed:not-prepared:${fingerprint}|not-prepared`;
      await waitFor(
        async () => {
          const seen = await changes();
          const shown = seen.findIndex((change) => feedOf(change).includes(key));
          return shown !== -1 && seen.slice(shown).some((change) => feedOf(change).length === 0);
        },
        'the feed diagnostic to be shown and then dismissed by the job',
        30_000,
      );
      await waitFor(
        async () => (await changes()).at(-1)?.issues.length === 0,
        'the host to hold no issue after the reopen',
        10_000,
      );
      const seen = await changes();
      expect([...new Set(seen.flatMap(feedOf))], 'the feed diagnostics the store showed').toEqual([
        key,
      ]);
      expect(
        seen.filter(
          (change, index) =>
            feedOf(change).includes(key) &&
            !(index > 0 && feedOf(seen[index - 1] as FeedChange).includes(key)),
        ),
        'the times the diagnostic appeared',
      ).toHaveLength(1);
      expect(
        seen.some((change) => change.issues.includes(`not-prepared:${fingerprint}`)),
        'the controller host held the issue before the reopen',
      ).toBe(true);

      // After a seek to 0, with the polls going on, nothing is held and nothing is reported again.
      const settled = (await changes()).length;
      expect(await hook('seek', 0)).toEqual({ ok: true });
      await pause(10 * FEED_POLL_MS);
      expect(
        (await changes()).length,
        'changes of the diagnostics or the issues after the seek',
      ).toBe(settled);
      expect((await diagnostics()).filter((diagnostic) => diagnostic.kind === 'feed')).toEqual([]);
      const stats = await hook<HookStats>('stats');
      expect(stats.host?.stats.issues, 'the host holds no issue').toEqual([]);
      expect(stats.host?.stats.failure).toBeNull();
      ran(transport, 'feed');
    });

    test(`${transport}: close() closes the context, ends the feeding worker, and posts nothing to the engine worker for 1 s`, async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchAudio(page);
      await begin('sync');
      const feeders = () =>
        page.workers().filter((worker) => worker.url().includes('mix-feed.worker'));
      expect(feeders(), 'feeding workers while the movie plays').toHaveLength(1);
      expect((await audioState(page)).lastState).toBe('running');

      await hook('close');
      expect((await audioState(page)).lastState, "the context's state after close()").toBe(
        'closed',
      );
      await waitFor(async () => feeders().length === 0, 'the feeding worker to end', 5_000);

      const afterClose = (await engineEvents(page)).filter((event) => event.dir === 'post').length;
      await pause(1_000);
      expect(
        (await engineEvents(page)).filter((event) => event.dir === 'post').length,
        'messages posted to the engine worker in the second after close()',
      ).toBe(afterClose);
      ran(transport, 'close');
    });

    if (!isolated) return;

    test('once: 200 scrub steps under a 100 ms render delay post at most two renders, never two in flight, the last at the last time; a capture made in the burst gets its own answer, and no ID is posted twice', async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchEngine(page);
      const armed = await hook<PlaybackArmed>('arm', 'silent', { locations });
      await expect(page.getByRole('button', { name: 'Play movie' })).toBeEnabled();
      const idle = async () => {
        const { counters } = await hook<HookStats>('stats');
        return counters.posted > 0 && counters.posted === counters.answered;
      };
      await waitFor(idle, 'the pictures drawn for the open document to be answered');
      await hook('setRenderDelay', RENDER_DELAY_MS);

      const times = Array.from({ length: BURST_STEPS }, (_, step) => 100_000 + step * 91_000);
      const lastT = times[BURST_STEPS - 1] as number;
      expect(lastT, 'the last time of the burst is within the movie').toBeLessThan(armed.duration);
      const burstStart = (await engineEvents(page)).length;
      const capture = await page.evaluate(
        async ({ steps, middle }) => {
          const scope = globalThis as unknown as PlaygroundScope;
          const playback = scope.moviemakerPlayground?.playback;
          const capture = scope.moviemakerPlayground?.capture;
          if (playback === undefined || capture === undefined) throw new Error('no hooks');
          playback.beginScrub();
          let capturing: ReturnType<typeof capture> | undefined;
          for (const [index, t] of steps.entries()) {
            playback.scrubTo(t);
            if (index === middle) capturing = capture(t + 1);
          }
          const frame = await capturing;
          return { width: frame?.width ?? 0, height: frame?.height ?? 0 };
        },
        { steps: times, middle: BURST_STEPS / 2 },
      );
      expect(capture.width, 'the capture made in the burst').toBeGreaterThan(0);
      await waitFor(idle, 'the burst renders to be answered');
      await pause(500);

      const events = await engineEvents(page);
      const burst = events.slice(burstStart);
      const renders = posted(burst, 'render');
      expect(renders.length, 'renders posted by the burst').toBeGreaterThanOrEqual(1);
      expect(renders.length, 'renders posted by the burst').toBeLessThanOrEqual(2);
      expect(renders[renders.length - 1]?.t, 'the time of the last render').toBe(lastT);
      expect(maxRendersInFlight(events), 'renders in flight at once').toBeLessThanOrEqual(1);

      const captures = posted(burst, 'capture');
      expect(captures, 'captures posted').toHaveLength(1);
      const captureId = captures[0]?.requestId;
      expect(
        burst.filter((event) => event.dir === 'answer' && event.requestId === captureId),
        'the answers to the capture',
      ).toMatchObject([{ type: 'frame-captured' }]);
      const ids = events
        .filter((event) => event.dir === 'post' && event.requestId !== undefined)
        .map((event) => event.requestId);
      expect(ids.length, 'IDs posted').toBeGreaterThan(2);
      expect(new Set(ids).size, `IDs posted, ${JSON.stringify(ids)}`).toBe(ids.length);

      // RQ3: with every render answered, nothing more is posted.
      const rendersBefore = posted(events, 'render').length;
      expect(await hook('endScrub')).toEqual({ ok: true });
      await pause(500);
      expect(
        posted(await engineEvents(page), 'render').length,
        'renders posted after the burst',
      ).toBe(rendersBefore);
      ran('once', 'burst');
    });

    test('once: a silent movie of 3 s plays to the end, with no render at or past its duration and nothing posted after; Play starts it again at 0; a chosen 4:3 fixture is left by a resize, a plan, and a render', async () => {
      test.setTimeout(LONG_TEST_MS);
      await watchEngine(page);
      const armed = await hook<PlaybackArmed>('arm', 'silent', { locations });
      await expect(page.getByRole('button', { name: 'Play movie' })).toBeEnabled();
      const idle = async () => {
        const { counters } = await hook<HookStats>('stats');
        return counters.posted > 0 && counters.posted === counters.answered;
      };
      await waitFor(idle, 'the pictures drawn for the open document to be answered');

      // A fixture view resizes the canvas and draws its own picture; Play movie gives the picture back to the controller.
      await page.getByLabel('Fixture').selectOption('white-4x3');
      await waitFor(
        async () => (await engineEvents(page)).some((event) => event.type === 'resize'),
        'the 4:3 resize',
      );
      await pause(300);
      const from = armed.duration - 3 * SECOND;
      expect(await hook('seek', from)).toEqual({ ok: true });
      const beforeClick = (await engineEvents(page)).length;
      await clickPlayMovie();
      expect(await hook<PlaybackStarted>('started')).toMatchObject({ ok: true, from });
      const reattached = (await engineEvents(page)).slice(beforeClick);
      const order = reattached
        .filter(
          (event) => event.dir === 'post' && ['resize', 'plan', 'render'].includes(event.type),
        )
        .map((event) => event.type);
      expect(order.slice(0, 3), 'the first messages posted after Play movie').toEqual([
        'resize',
        'plan',
        'render',
      ]);

      await waitFor(
        async () => (await hook<HookStats['state']>('state')).status === 'ended',
        'the movie to end',
        30_000,
      );
      await waitFor(idle, 'the last render to be answered');
      const state = await hook<HookStats['state']>('state');
      expect(state, 'the movie at its end').toMatchObject({ status: 'ended', t: armed.duration });
      const events = await engineEvents(page);
      expect(
        posted(events, 'render').filter((event) => (event.t as number) >= armed.duration),
        'renders posted at or past the duration',
      ).toEqual([]);
      const count = events.filter((event) => event.dir === 'post').length;
      await pause(1_000);
      expect(
        (await engineEvents(page)).filter((event) => event.dir === 'post').length,
        'messages posted to the engine worker in the second after the end',
      ).toBe(count);

      await clickPlayMovie();
      expect(await hook<PlaybackStarted>('started'), 'Play after the end').toMatchObject({
        ok: true,
        from: 0,
      });
      ran('once', 'end');
    });

    test('once: a new document during play stops it at 0, with the new plan posted before one render at 0', async () => {
      test.setTimeout(LONG_TEST_MS);
      await begin('sync');
      await waitFor(
        async () => (await hook<Reading>('read')).t >= SECOND,
        'the clock to reach 1 s',
      );
      const beforeClick = (await engineEvents(page)).length;
      await page.getByRole('button', { name: 'New document' }).click();
      await expect(page.getByText('Last answer: New document: done')).toBeVisible();
      // The counters cannot say: a render in flight when the view re-attaches (a resize) is abandoned and never counted as answered.
      await waitFor(async () => {
        const { state } = await hook<HookStats>('stats');
        const renders = posted((await engineEvents(page)).slice(beforeClick), 'render');
        const last = renders.at(-1);
        if (state.status !== 'paused' || last === undefined) return false;
        return (await engineEvents(page)).some(
          (event) => event.dir === 'answer' && event.requestId === last.requestId,
        );
      }, 'the movie to stop and its last render to be answered');
      await pause(300);

      const stats = await hook<HookStats>('stats');
      expect(stats.state, 'the controller after the new document').toMatchObject({
        status: 'paused',
        t: 0,
      });
      expect(stats.host?.stats.playing, 'the host plays after the new document').toBe(false);
      const after = (await engineEvents(page))
        .slice(beforeClick)
        .filter((event) => event.dir === 'post');
      const plans = after.flatMap((event, index) => (event.type === 'plan' ? [index] : []));
      const atZero = after.flatMap((event, index) =>
        event.type === 'render' && event.t === 0 ? [index] : [],
      );
      expect(plans, 'plans posted after the click').toHaveLength(1);
      expect(atZero, 'renders at 0 posted after the click').toHaveLength(1);
      expect(plans[0], 'the plan comes before the render at 0').toBeLessThan(atZero[0] as number);
      ran('once', 'document');
    });

    test("once: a hidden document pauses the movie and its host (the wiring only: a real hidden tab is the user's check)", async () => {
      test.setTimeout(LONG_TEST_MS);
      await begin('sync');
      await waitFor(
        async () => (await hook<Reading>('read')).t >= SECOND,
        'the clock to reach 1 s',
      );
      await setDocumentHidden(page, true);
      await waitFor(
        async () => (await hook<HookStats>('stats')).state.status === 'paused',
        'the movie to pause',
        5_000,
      );
      const stats = await hook<HookStats>('stats');
      expect(stats.host?.stats.playing, 'the host plays while the page is hidden').toBe(false);
      expect(await hook<Reading>('read'), 'the clock while the page is hidden').toMatchObject({
        state: 'paused',
      });
      ran('once', 'hidden');
    });
  });
}

test('the groups ran every case, and no page raised an error or a console warning', () => {
  const ran = (names: readonly string[]) => Object.fromEntries(names.map((name) => [name, 1]));
  expect(
    executed,
    'the per-worker counters of the cases run: they hold only when no case failed, since Playwright starts a new worker after a failure',
  ).toEqual({ shared: ran(CASES), port: ran(CASES), once: ran(ONCE_CASES) });
  expect(pageProblems).toEqual([]);
});
