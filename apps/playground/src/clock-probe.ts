import type { MixPreviewHost, MixPreviewStats } from '@moviemaker/audio';

/** What the probe reads: the page's context and, once created, the preview host. */
export interface ClockProbeTarget {
  readonly context: AudioContext;
  readonly host: MixPreviewHost | undefined;
}

export interface Summary {
  readonly count: number;
  readonly min: number;
  readonly median: number;
  readonly max: number;
}

export interface ClockProbeRow {
  /** `performance.now()` just before the reads. */
  readonly at: number;
  readonly state: AudioContextState;
  readonly currentTime: number;
  readonly contextTime: number | null;
  readonly performanceTime: number | null;
  readonly baseLatency: number;
  readonly outputLatency: number;
}

export interface ClockProbeReport {
  readonly requestedMs: number;
  readonly elapsedMs: number;
  readonly reads: number;
  readonly environment: {
    readonly userAgent: string;
    readonly crossOriginIsolated: boolean;
    readonly sampleRate: number;
    readonly sinkId: string | null;
  };
  /** The distinct states read, in the order first seen. */
  readonly states: readonly AudioContextState[];
  /** Animation-frame intervals, and the refresh rate they give. */
  readonly display: { readonly frameIntervalMs: Summary | null; readonly refreshHz: number | null };
  /** In seconds, as the context reports them; they may change while it runs. */
  readonly latency: {
    readonly baseLatencySeconds: Summary;
    readonly outputLatencySeconds: Summary;
    readonly sumMs: Summary;
  };
  readonly outputTimestamp: {
    /** Reads after `currentTime` first exceeded 0 whose `contextTime` was 0 or absent. */
    readonly zeroReadsAfterFirstQuantum: number;
    readonly zeroAfterFirstQuantum: boolean;
    /** Milliseconds from the probe's start to the first read with a `contextTime` above 0. */
    readonly firstNonZeroAtMs: number | null;
    /** Reads with a `contextTime` above 0, and how many of their pairs differed from the read before. */
    readonly nonZeroReads: number;
    readonly distinctPairs: number;
    /** True when nonzero reads never changed pair. */
    readonly frozen: boolean;
    /** Between one distinct pair's `performanceTime` and the next. */
    readonly refreshIntervalMs: Summary | null;
    /** Between one distinct pair's `contextTime` and the next. */
    readonly contextStepMs: Summary | null;
    /** `now − performanceTime` over the nonzero reads. */
    readonly ageMs: Summary | null;
  };
  /** `(currentTime − contextTime)` over running reads with a nonzero `contextTime`. */
  readonly currentMinusContextMs: Summary | null;
  /** The context clock against `performance.now()`, as parts per million, over running reads. */
  readonly rate: {
    readonly currentTimePpm: number | null;
    readonly outputTimestampPpm: number | null;
    readonly runningReads: number;
  };
  readonly playbackStats: {
    readonly present: boolean;
    readonly before: Readonly<Record<string, number>> | null;
    readonly after: Readonly<Record<string, number>> | null;
  };
  /** The host's stats before and after; null when there is no host or it did not answer. */
  readonly host: {
    readonly before: MixPreviewStats | null;
    readonly after: MixPreviewStats | null;
  };
  /** At most 30 reads, evenly spaced. */
  readonly rows: readonly ClockProbeRow[];
}

export interface ClockProbeHook {
  /** Reads the context at every animation frame for `ms` milliseconds; the tab must be visible. */
  sample(ms: number): Promise<ClockProbeReport>;
}

const MAX_ROWS = 30;
const FRAME_WAIT_MS = 2_000;
const PLAYBACK_STAT_NAMES = [
  'totalDuration',
  'averageLatency',
  'minimumLatency',
  'maximumLatency',
  'underrunDuration',
  'underrunEvents',
] as const;

function summarize(values: readonly number[]): Summary | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const median =
    sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
  return { count: sorted.length, min: sorted[0]!, median, max: sorted[sorted.length - 1]! };
}

// The least-squares slope of y against x, as parts per million away from 1.
function slopePpm(xs: readonly number[], ys: readonly number[]): number | null {
  if (xs.length < 3) return null;
  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length;
  const meanY = ys.reduce((sum, y) => sum + y, 0) / ys.length;
  let covariance = 0;
  let variance = 0;
  for (const [index, x] of xs.entries()) {
    covariance += (x - meanX) * (ys[index]! - meanY);
    variance += (x - meanX) ** 2;
  }
  return variance === 0 ? null : (covariance / variance - 1) * 1e6;
}

const finiteOrNull = (value: number | undefined): number | null =>
  value !== undefined && Number.isFinite(value) ? value : null;

function readContext(context: AudioContext): ClockProbeRow {
  const at = performance.now();
  const stamp = context.getOutputTimestamp();
  return {
    at,
    state: context.state,
    currentTime: context.currentTime,
    contextTime: finiteOrNull(stamp.contextTime),
    performanceTime: finiteOrNull(stamp.performanceTime),
    baseLatency: context.baseLatency,
    outputLatency: context.outputLatency,
  };
}

function nextFrame(): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`no animation frame in ${FRAME_WAIT_MS} ms: the tab must be visible`)),
      FRAME_WAIT_MS,
    );
    requestAnimationFrame(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function playbackStatsOf(context: AudioContext): Record<string, number> | null {
  const stats = (context as { playbackStats?: Record<string, unknown> | null }).playbackStats;
  if (stats === undefined || stats === null) return null;
  const read: Record<string, number> = {};
  for (const name of PLAYBACK_STAT_NAMES) {
    const value = stats[name];
    if (typeof value === 'number') read[name] = value;
  }
  return read;
}

function sinkIdOf(context: AudioContext): string | null {
  const { sinkId } = context as { sinkId?: unknown };
  if (sinkId === undefined || sinkId === null) return null;
  return typeof sinkId === 'string' ? sinkId : JSON.stringify(sinkId);
}

async function statsOf(host: MixPreviewHost | undefined): Promise<MixPreviewStats | null> {
  if (host === undefined) return null;
  return host.stats().catch(() => null);
}

function rowsOf(reads: readonly ClockProbeRow[]): ClockProbeRow[] {
  const step = Math.max(1, Math.ceil(reads.length / MAX_ROWS));
  return reads.filter((_, index) => index % step === 0);
}

function summarizeStamps(reads: readonly ClockProbeRow[], began: number) {
  const first = reads.findIndex((row) => row.currentTime > 0);
  const afterFirst = first < 0 ? [] : reads.slice(first);
  const zero = afterFirst.filter((row) => row.contextTime === null || row.contextTime === 0);
  const nonZero = reads.filter(
    (row) => row.contextTime !== null && row.contextTime > 0 && row.performanceTime !== null,
  );
  const distinct = nonZero.filter(
    (row, index) =>
      index === 0 ||
      row.contextTime !== nonZero[index - 1]!.contextTime ||
      row.performanceTime !== nonZero[index - 1]!.performanceTime,
  );
  const refresh: number[] = [];
  const step: number[] = [];
  for (const [index, row] of distinct.entries()) {
    if (index === 0) continue;
    const before = distinct[index - 1]!;
    refresh.push(row.performanceTime! - before.performanceTime!);
    step.push((row.contextTime! - before.contextTime!) * 1000);
  }
  return {
    zeroReadsAfterFirstQuantum: zero.length,
    zeroAfterFirstQuantum: zero.length > 0,
    firstNonZeroAtMs: nonZero[0] === undefined ? null : nonZero[0].at - began,
    nonZeroReads: nonZero.length,
    distinctPairs: distinct.length,
    frozen: nonZero.length > 1 && distinct.length <= 1,
    refreshIntervalMs: summarize(refresh),
    contextStepMs: summarize(step),
    ageMs: summarize(nonZero.map((row) => row.at - row.performanceTime!)),
    distinct,
  };
}

function summarizeRate(reads: readonly ClockProbeRow[], distinct: readonly ClockProbeRow[]) {
  const running = reads.filter((row) => row.state === 'running');
  const stamps = distinct.filter((row) => row.state === 'running');
  return {
    currentTimePpm: slopePpm(
      running.map((row) => row.at),
      running.map((row) => row.currentTime * 1000),
    ),
    outputTimestampPpm: slopePpm(
      stamps.map((row) => row.performanceTime!),
      stamps.map((row) => row.contextTime! * 1000),
    ),
    runningReads: running.length,
  };
}

async function sample(target: ClockProbeTarget | undefined, ms: number): Promise<ClockProbeReport> {
  if (!Number.isFinite(ms) || ms <= 0) throw new RangeError(`sample(ms): ${ms} is not positive`);
  if (target === undefined) throw new Error('the mix preview has not started');
  const { context, host } = target;
  const hostBefore = await statsOf(host);
  const playbackBefore = playbackStatsOf(context);
  const began = performance.now();
  const reads: ClockProbeRow[] = [readContext(context)];
  while (performance.now() - began < ms) {
    await nextFrame();
    reads.push(readContext(context));
  }
  const elapsedMs = performance.now() - began;
  const playbackAfter = playbackStatsOf(context);
  const hostAfter = await statsOf(host);

  const stamps = summarizeStamps(reads, began);
  const running = reads.filter((row) => row.state === 'running');
  const intervals = reads.slice(1).map((row, index) => row.at - reads[index]!.at);
  const frameInterval = summarize(intervals);
  const baseLatencies = summarize(reads.map((row) => row.baseLatency))!;
  const outputLatencies = summarize(reads.map((row) => row.outputLatency))!;
  const sums = summarize(reads.map((row) => (row.baseLatency + row.outputLatency) * 1000))!;
  const { distinct, ...outputTimestamp } = stamps;
  return {
    requestedMs: ms,
    elapsedMs,
    reads: reads.length,
    environment: {
      userAgent: navigator.userAgent,
      crossOriginIsolated,
      sampleRate: context.sampleRate,
      sinkId: sinkIdOf(context),
    },
    states: [...new Set(reads.map((row) => row.state))],
    display: {
      frameIntervalMs: frameInterval,
      refreshHz: frameInterval === null ? null : 1000 / frameInterval.median,
    },
    latency: {
      baseLatencySeconds: baseLatencies,
      outputLatencySeconds: outputLatencies,
      sumMs: sums,
    },
    outputTimestamp,
    currentMinusContextMs: summarize(
      running
        .filter((row) => row.contextTime !== null && row.contextTime > 0)
        .map((row) => (row.currentTime - row.contextTime!) * 1000),
    ),
    rate: summarizeRate(reads, distinct),
    playbackStats: {
      present: 'playbackStats' in context,
      before: playbackBefore,
      after: playbackAfter,
    },
    host: { before: hostBefore, after: hostAfter },
    rows: rowsOf(reads),
  };
}

/** Installs `moviemakerPlayground.clockProbe`: what U1 runs from the console while the preview plays. */
export function installClockProbeHook(source: () => ClockProbeTarget | undefined): void {
  const hook: ClockProbeHook = { sample: (ms) => sample(source(), ms) };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, clockProbe: hook };
}
