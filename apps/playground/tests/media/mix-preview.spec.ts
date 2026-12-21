import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Transport = 'shared' | 'port';

interface Anchor {
  position: number;
  contextFrame: number;
}

interface MixAnchor extends Anchor {
  epoch: number;
  reason: 'start' | 'jump';
}

interface Stats {
  transport: Transport;
  playing: boolean;
  primed: boolean;
  position: number;
  anchor: Anchor | null;
  quantaMixed: number;
  framesMissing: number;
  anchorJumps: number;
  issues: unknown[];
  lanesExhausted: number;
  failure: unknown;
}

interface Counters {
  stats: Stats;
  quantaMixedAfter: number;
  anchors: MixAnchor[];
  contextQuanta: number;
  contextFrame: number;
}

interface Comparison {
  output: number;
  frames: number;
  contextFrame: number;
  gapQuanta: number;
  held: boolean;
  samples: number;
  mismatches: number;
  firstMismatch: number | null;
  peak: number;
  referenceMissing: number;
}

interface FeedLog {
  reported: string[];
  diagnostics: string[];
  held: string[];
  reopened: string[];
}

interface ScrubReport {
  captures: number;
  skipped: number;
  milliseconds: number;
}

interface MixCost {
  calls: number;
  quantumFrames: number;
  meanMicros: number;
  worstBatchMeanMicros: number;
}

type Started =
  | {
      ok: true;
      transport: Transport;
      sampleRate: number;
      stateOnCreation: string;
      stateAfterPlay: string;
      baseLatency: number;
      outputLatency: number;
    }
  | { ok: false; failure: { code: string; message: string } };

interface MixHook {
  seek(frame: number): void;
  stats(): Promise<Stats>;
}

interface Host {
  moviemakerPlayground?: { mixPreview?: MixHook; renderLog?: { event: string }[] };
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const TONE = 'audio-aac-stereo-20s';
const EMBEDDED = 'video-h264-aac';
// A 1 s tone nobody prepares before the case: the app session's job does it.
const UNPREPARED = 'audio-aac';
// The unprepared tone's body at full gain: its 1 s has a quarter-second fade at each end.
const UNPREPARED_WINDOW = 20_000;
// The media plan the picture is scrubbed over (src/media-plan.ts).
const PLAN_MEDIA = ['photo-orientation-6', EMBEDDED, 'video-rotated-90', 'photo-png'] as const;
const STORED = [TONE, ...PLAN_MEDIA];

// Restated from the plan: the mix's rate and render quantum, and what a quarter of a quantum costs.
const MIX_RATE = 48_000;
const QUANTUM_FRAMES = 128;
const QUANTUM_MICROS = (QUANTUM_FRAMES * 1_000_000) / MIX_RATE;
const COST_LIMIT_MICROS = QUANTUM_MICROS / 4;
// Q4.24: the tone plays at least this long, in context time, while the picture is scrubbed.
const PLAY_SECONDS = 15;
// The tap's increase of quanta may lie this far outside the processor's increases around it.
const QUANTA_TOLERANCE = 2;
const WINDOW_FRAMES = 4096;
// A window of silence or of a failed mix has a peak near 0; the tone is 0.25 and its fade-in is at half at 0.5 s.
const MIN_PEAK = 0.05;
// Pictures a scrub must take while the tone plays, one a second at least; a scrub that never ran proves nothing.
const MIN_SCRUB_CAPTURES = PLAY_SECONDS;
const SCRUB_SEED = 20_261_211;
const SEEK_FRAME = 12 * MIX_RATE;
// The tone plan's windows: in the fade-in, in the body, near 13.5 s; the crossfade plan's: the first clip alone, mixed, the second alone.
const TONE_WINDOWS = [24_000, 360_000, 650_000];
const CROSSFADE_WINDOWS = [12_000, 70_000, 120_000];
const CROSSFADE_PLAYED_SECONDS = 2.8;
// The host keeps at most this many anchors per epoch: the first and the 15 latest.
const ANCHOR_CAP = 16;
const ISOLATION_HEADERS = ['cross-origin-opener-policy', 'cross-origin-embedder-policy'];

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

const executed: Record<
  Transport,
  { isolation: number; tone: number; seek: number; crossfade: number; unprepared: number }
> = {
  shared: { isolation: 0, tone: 0, seek: 0, crossfade: 0, unprepared: 0 },
  port: { isolation: 0, tone: 0, seek: 0, crossfade: 0, unprepared: 0 },
};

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

const contextSeconds = ({ stats, contextFrame }: Counters): number =>
  stats.anchor === null ? 0 : (contextFrame - stats.anchor.contextFrame) / MIX_RATE;

// Both counters only grow, so each tap reading is bracketed by the processor's readings around it;
// the tap's start offset from the processor is constant and cancels in the increase between two readings.
function expectQuantaIncreaseBracketed(first: Counters, last: Counters): void {
  const tapIncrease = last.contextQuanta - first.contextQuanta;
  const least = last.stats.quantaMixed - first.quantaMixedAfter;
  const most = last.quantaMixedAfter - first.stats.quantaMixed;
  const what = `${tapIncrease} quanta more rendered by the context, ${least} to ${most} more mixed`;
  expect(tapIncrease, what).toBeGreaterThanOrEqual(least - QUANTA_TOLERANCE);
  expect(tapIncrease, what).toBeLessThanOrEqual(most + QUANTA_TOLERANCE);
}

// Chrome's clock may jump at the start of a context, after which the processor lags it by whole quanta: the same for every window of a run.
function expectOneGap(windows: Comparison[]): number {
  const gaps = windows.map((window) => window.gapQuanta);
  expect(
    new Set(gaps).size,
    `quanta between the anchor's mapping and each window: ${gaps.join(', ')}`,
  ).toBe(1);
  return gaps[0] as number;
}

// Each window's gap is the quanta of the last 'jump' anchor at or before its output, from the 'start' anchor: (jump.contextFrame - start.contextFrame - (jump.position - start.position)) / 128; 0 before any jump.
function expectGapsAreJumps(windows: Comparison[], anchors: MixAnchor[]): void {
  const start = anchors[0];
  expect(start?.reason, 'the first anchor the host kept').toBe('start');
  expect(anchors.length, `anchors the host kept, its cap being ${ANCHOR_CAP}`).toBeLessThan(
    ANCHOR_CAP,
  );
  const first = start as MixAnchor;
  const expected = windows.map((window) => {
    const jump = anchors.filter((a) => a.reason === 'jump' && a.position <= window.output).pop();
    return jump === undefined
      ? 0
      : (jump.contextFrame - first.contextFrame - (jump.position - first.position)) /
          QUANTUM_FRAMES;
  });
  expect(
    windows.map((window) => window.gapQuanta),
    `quanta between the anchor's mapping and each window, against the 'jump' anchors ${JSON.stringify(anchors)}`,
  ).toEqual(expected);
}

function windowProblems(window: Comparison): string[] {
  const label = `output frames from ${window.output}`;
  const problems: string[] = [];
  if (!window.held) problems.push(`${label}: the tap no longer held the window`);
  if (window.samples !== window.frames * 2) {
    problems.push(`${label}: ${window.samples} samples compared, ${window.frames * 2} expected`);
  }
  if (window.mismatches !== 0) {
    problems.push(
      `${label}: ${window.mismatches} of ${window.samples} samples differ, the first at ${window.firstMismatch}`,
    );
  }
  if (window.peak <= MIN_PEAK) problems.push(`${label}: peak ${window.peak}`);
  if (window.referenceMissing !== 0) {
    problems.push(`${label}: the page's own mix missed ${window.referenceMissing} frames`);
  }
  return problems;
}

for (const transport of ['shared', 'port'] as const) {
  const isolated = transport === 'shared';

  test.describe(`the preview host on the ${transport} transport`, () => {
    let page: Page;
    let planDuration = 0;
    const locations: Record<string, string> = {};

    const mix = <Result>(method: string, ...args: unknown[]) =>
      call<Result>(page, `mixPreview.${method}`, ...args);

    // Probes the plan's media, arms the button, clicks it (a real gesture), and resolves once the context plays.
    async function start(plan: 'tone' | 'crossfade'): Promise<Extract<Started, { ok: true }>> {
      await mix('arm', { plan, locations });
      await page.getByRole('button', { name: 'Play audio' }).click();
      const started = await mix<Started>('started');
      expect(started, 'the preview started').toMatchObject({ ok: true });
      return started as Extract<Started, { ok: true }>;
    }

    const counters = () => mix<Counters>('counters');

    // The ring is primed and the processor has mixed its first quantum.
    const mixing = () =>
      waitFor(async () => {
        const { stats } = await counters();
        return stats.primed && stats.anchor !== null;
      }, 'the processor to mix its first quantum');

    // The reading that first shows `seconds` of context time since the anchor.
    async function playUntil(seconds: number): Promise<Counters> {
      const seen: { counters?: Counters } = {};
      await waitFor(
        async () => {
          seen.counters = await counters();
          return contextSeconds(seen.counters) >= seconds;
        },
        `${seconds} s of context time`,
        seconds * 1000 * 3 + 10_000,
      );
      return seen.counters as Counters;
    }

    async function startScrub(): Promise<void> {
      await mix('startScrub', planDuration, SCRUB_SEED);
    }

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(180_000);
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
          hooks.capture !== undefined &&
          hooks.renderLog !== undefined
        );
      });
      for (const name of STORED) {
        locations[name] = await call<string>(
          page,
          'media.storeMedia',
          `${name}.bin`,
          fixtureBytes(name).toString('base64'),
        );
      }

      // The tone and the video's audio are prepared by the job worker, as in the app.
      const session = await call<number>(page, 'jobs.start', {});
      for (const name of [TONE, EMBEDDED]) {
        const preparation = await call<{ hasAudio: boolean; job?: number }>(
          page,
          'jobs.prepareAudio',
          session,
          locations[name],
        );
        expect(preparation.hasAudio, `${name} has audio`).toBe(true);
        const outcome = await call<{ status: string }>(
          page,
          'jobs.outcome',
          session,
          preparation.job,
        );
        expect(outcome.status, `the preparation of ${name}`).toBe('done');
      }

      // The picture the scrub draws: the plan of the fixture media.
      const before = await page.evaluate(
        () => (globalThis as Host).moviemakerPlayground?.renderLog?.length ?? 0,
      );
      const summary = await call<{ duration: number }>(page, 'media.loadMediaPlan', locations);
      planDuration = summary.duration;
      await page.getByLabel('Fixture').selectOption('media-plan');
      await page.waitForFunction((count) => {
        const log = (globalThis as Host).moviemakerPlayground?.renderLog;
        return log !== undefined && log.length > count && log[log.length - 1]?.event === 'answer';
      }, before);
    });

    test.afterEach(async () => {
      await mix('close').catch(() => undefined);
    });

    test.afterAll(async () => {
      await closePage(page as Page | undefined);
    });

    test(`${transport}: the page is ${isolated ? '' : 'not '}cross-origin isolated, as are the workers, and the host chooses ${transport} at runtime`, async () => {
      // The server sends the headers either way; this page's responses are stripped of them by the spec.
      const served = await page.request.get('/');
      expect(served.headers()['cross-origin-opener-policy']).toBe('same-origin');
      expect(served.headers()['cross-origin-embedder-policy']).toBe('require-corp');
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(isolated);

      const started = await start('tone');
      expect(started.transport).toBe(transport);
      expect(await mix<{ page: boolean; feeder: boolean }>('isolation')).toEqual({
        page: isolated,
        feeder: isolated,
      });
      const workers = new Map<string, boolean>();
      for (const worker of page.workers()) {
        workers.set(worker.url(), await worker.evaluate(() => self.crossOriginIsolated));
      }
      for (const name of ['engine.worker', 'media-jobs.worker', 'mix-feed.worker']) {
        const found = [...workers].filter(([url]) => url.includes(name));
        expect(found.length, `a worker of ${name} among ${[...workers.keys()].join(', ')}`).toBe(1);
        expect(found[0]?.[1], `${name} isolated`).toBe(isolated);
      }

      // What the context does on this machine: the autoplay policy, the rate, and the latencies.
      test.info().annotations.push({
        type: `AudioContext ${transport}`,
        description: JSON.stringify({
          stateOnCreation: started.stateOnCreation,
          stateAfterPlay: started.stateAfterPlay,
          sampleRate: started.sampleRate,
          baseLatency: started.baseLatency,
          outputLatency: started.outputLatency,
          workers: Object.fromEntries(workers),
        }),
      });
      expect(started.sampleRate).toBe(MIX_RATE);
      expect(started.stateAfterPlay).toBe('running');
      executed[transport].isolation += 1;
    });

    test(`${transport}: the tone plays ${PLAY_SECONDS} s while the picture is scrubbed, with no missing frame, the quanta of the context, and the mixer's own samples`, async () => {
      test.setTimeout(120_000);
      await start('tone');
      await mixing();
      const first = await counters();
      await startScrub();
      let scrub: ScrubReport | undefined;
      let reading: Counters | undefined;
      try {
        reading = await playUntil(PLAY_SECONDS);
      } finally {
        scrub = await mix<ScrubReport>('stopScrub');
      }
      const last = reading;
      const { stats } = last;
      const anchor = stats.anchor as Anchor;

      expect(stats.failure).toBeNull();
      expect(stats.issues).toEqual([]);
      expect(stats.lanesExhausted).toBe(0);
      expect(stats.transport).toBe(transport);
      expect(stats.playing).toBe(true);
      expect(stats.primed).toBe(true);
      expect(stats.framesMissing, 'source frames the ring did not hold').toBe(0);
      expectQuantaIncreaseBracketed(first, last);
      // The processor advanced by whole quanta from its anchor, none skipped.
      expect(stats.position - anchor.position).toBe(stats.quantaMixed * QUANTUM_FRAMES);
      expect(scrub.captures, 'pictures captured while the tone played').toBeGreaterThanOrEqual(
        MIN_SCRUB_CAPTURES,
      );

      const problems: string[] = [];
      const windows: Comparison[] = [];
      for (const output of TONE_WINDOWS) {
        const window = await mix<Comparison>('compareTap', {
          output,
          frames: WINDOW_FRAMES,
          quantaTolerance: QUANTA_TOLERANCE,
        });
        windows.push(window);
        problems.push(...windowProblems(window));
      }
      expect(problems).toEqual([]);
      const gapQuanta = expectOneGap(windows);
      const settled = await counters();
      expectGapsAreJumps(windows, settled.anchors);

      test.info().annotations.push({
        type: `tone ${transport}`,
        description: JSON.stringify({
          contextSeconds: contextSeconds(last),
          quantaMixed: stats.quantaMixed,
          contextQuanta: last.contextQuanta,
          gapQuanta,
          anchorJumps: settled.stats.anchorJumps,
          anchors: settled.anchors,
          framesMissing: stats.framesMissing,
          scrub,
          windows: windows.map(({ output, mismatches, peak }) => ({ output, mismatches, peak })),
        }),
      });
      executed[transport].tone += 1;
    });

    test(`${transport}: a seek to 12 s during play flushes the ring and resumes at exactly 576 000`, async () => {
      test.setTimeout(60_000);
      await start('tone');
      await mixing();
      await startScrub();
      try {
        await playUntil(1);
        const before = await counters();
        expect(before.stats.position).toBeLessThan(SEEK_FRAME);

        // The seek and the request for the stats go out in one task, so the processor handles them in order.
        const flushed = await page.evaluate((frame) => {
          const hook = (globalThis as Host).moviemakerPlayground?.mixPreview as MixHook;
          hook.seek(frame);
          return hook.stats();
        }, SEEK_FRAME);
        expect(flushed.primed, 'primed right after the seek').toBe(false);
        expect(flushed.quantaMixed).toBe(0);
        expect(flushed.anchor, 'no anchor until the first quantum after the seek').toBeNull();

        await mixing();
        const resumed = await counters();
        const anchor = resumed.stats.anchor as Anchor;
        expect(anchor.position).toBe(SEEK_FRAME);
        expect(anchor.contextFrame).toBeGreaterThan(before.stats.anchor!.contextFrame);

        const window = await mix<Comparison>('compareTap', {
          output: SEEK_FRAME,
          frames: WINDOW_FRAMES,
          quantaTolerance: QUANTA_TOLERANCE,
        });
        expect(windowProblems(window)).toEqual([]);

        const after = await counters();
        expectGapsAreJumps([window], after.anchors);
        expect(after.stats.primed).toBe(true);
        expect(after.stats.framesMissing).toBe(0);
        expect(after.stats.failure).toBeNull();
        expect(after.stats.position - SEEK_FRAME).toBe(after.stats.quantaMixed * QUANTUM_FRAMES);
        expectQuantaIncreaseBracketed(resumed, after);
        test.info().annotations.push({
          type: `seek ${transport}`,
          description: JSON.stringify({
            positionBefore: before.stats.position,
            anchor,
            quantaMixedAfter: after.stats.quantaMixed,
            gapQuanta: window.gapQuanta,
            anchorJumps: after.stats.anchorJumps,
            anchors: after.anchors,
            peak: window.peak,
          }),
        });
      } finally {
        await mix('stopScrub').catch(() => undefined);
      }
      executed[transport].seek += 1;
    });

    test(`${transport}: a tone not yet prepared is reported by the host, shown by the session as a feed diagnostic, prepared by its job, and the reopened host delivers the tone`, async () => {
      test.setTimeout(90_000);
      const unprepared = await call<string>(
        page,
        'media.storeMedia',
        `${UNPREPARED}.bin`,
        fixtureBytes(UNPREPARED).toString('base64'),
      );
      const armed = await mix<{ fingerprints: string[] }>('arm', {
        plan: 'tone',
        locations: { ...locations, [UNPREPARED]: unprepared },
        tone: UNPREPARED,
      });
      expect(armed.fingerprints, 'the tone is the only audio of the plan').toHaveLength(1);
      const fingerprint = armed.fingerprints[0] as string;
      await page.getByRole('button', { name: 'Play audio' }).click();
      expect(await mix<Started>('started'), 'the preview started').toMatchObject({ ok: true });

      const feedLog = () => mix<FeedLog>('feedLog');
      await waitFor(
        async () => (await feedLog()).reopened.includes(fingerprint),
        'the session to reopen the host after its job',
        30_000,
      );
      const log = await feedLog();
      expect(log.reported, 'the issues the host reported, once').toEqual([
        `not-prepared:${fingerprint}`,
      ]);
      expect(log.diagnostics, 'the feed diagnostics the session showed').toEqual([
        `feed:not-prepared:${fingerprint}`,
      ]);
      expect(log.held, 'dismissed once the job is done').toEqual([]);
      expect(log.reopened).toEqual([fingerprint]);

      // The ring is flushed and refilled from the start, so the tone is heard whatever the preparation took.
      await page.evaluate(() => {
        (globalThis as Host).moviemakerPlayground?.mixPreview?.seek(0);
      });
      await mixing();
      const window = await mix<Comparison>('compareTap', {
        output: UNPREPARED_WINDOW,
        frames: WINDOW_FRAMES,
        quantaTolerance: QUANTA_TOLERANCE,
      });
      expect(windowProblems(window)).toEqual([]);

      const { stats } = await counters();
      expect(stats.issues, 'the host holds no issue after the reopen').toEqual([]);
      expect(stats.failure).toBeNull();
      expect((await feedLog()).reported, 'nothing reported again').toEqual(log.reported);
      executed[transport].unprepared += 1;
    });

    test(`${transport}: the crossfade of embedded audio plays with no missing frame and the mixer's own samples, within a quarter of a quantum a call`, async () => {
      test.setTimeout(60_000);
      await start('crossfade');
      await mixing();
      const first = await counters();
      await startScrub();
      let scrub: ScrubReport;
      let reading: Counters | undefined;
      try {
        reading = await playUntil(CROSSFADE_PLAYED_SECONDS);
      } finally {
        scrub = await mix<ScrubReport>('stopScrub');
      }
      const last = reading;
      const { stats } = last;
      expect(stats.failure).toBeNull();
      expect(stats.issues).toEqual([]);
      expect(stats.lanesExhausted).toBe(0);
      expect(stats.framesMissing, 'source frames the ring did not hold').toBe(0);
      expectQuantaIncreaseBracketed(first, last);
      expect(scrub.captures).toBeGreaterThan(0);

      const problems: string[] = [];
      const windows: Comparison[] = [];
      for (const output of CROSSFADE_WINDOWS) {
        const window = await mix<Comparison>('compareTap', {
          output,
          frames: WINDOW_FRAMES,
          quantaTolerance: QUANTA_TOLERANCE,
        });
        windows.push(window);
        problems.push(...windowProblems(window));
      }
      expect(problems).toEqual([]);
      const gapQuanta = expectOneGap(windows);
      const settled = await counters();
      expectGapsAreJumps(windows, settled.anchors);

      const cost = await mix<MixCost>('measureMixCost');
      test.info().annotations.push({
        type: `crossfade ${transport}`,
        description: JSON.stringify({
          quantaMixed: stats.quantaMixed,
          contextQuanta: last.contextQuanta,
          gapQuanta,
          anchorJumps: settled.stats.anchorJumps,
          anchors: settled.anchors,
          framesMissing: stats.framesMissing,
          scrub,
          windows: windows.map(({ output, mismatches, peak }) => ({ output, mismatches, peak })),
          cost,
          limitMicros: COST_LIMIT_MICROS,
        }),
      });
      expect(cost.calls).toBe(10_000);
      expect(cost.meanMicros, 'microseconds per 128-frame mix on the page').toBeLessThan(
        COST_LIMIT_MICROS,
      );
      executed[transport].crossfade += 1;
    });
  });
}

test('the groups ran every case, and no page raised an error or a console warning', () => {
  const ran = { isolation: 1, tone: 1, seek: 1, crossfade: 1, unprepared: 1 };
  expect(executed).toEqual({ shared: ran, port: ran });
  expect(pageProblems).toEqual([]);
});
