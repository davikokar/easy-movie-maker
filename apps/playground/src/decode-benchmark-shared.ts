import type { AssetId, Fingerprint } from '@moviemaker/core';
import { createMediaFrameSource } from '@moviemaker/media';
import type { MediaFrameRequest, MediaFrameSource } from '@moviemaker/media';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { instrumentDecoding } from './decode-instrument';
import { BenchStallError, settleWithin, summarizeLatencies } from './decode-benchmark-stats';
import type { LatencySummary } from './decode-benchmark-stats';

/** A stored video; the interleaved scenario asks for it under two asset ids, as the two clips of a transition would. */
export interface BenchAsset {
  readonly location: string;
  readonly size: number;
  readonly frames: number;
  readonly frameMicros: number;
}

export interface BenchJob {
  readonly asset: BenchAsset;
  readonly maxDecoders: number;
  readonly framesBehind: number;
  readonly framesAhead: number;
  readonly cacheBytes: number;
  readonly repeats: number;
}

export interface BenchScenario extends LatencySummary {
  /** Decoders opened per repetition, on average: every seek that left the cache opens one. */
  readonly decodersOpened: number;
  /** Requests that rejected or settled with nothing. */
  readonly failures: number;
  /** Of the failures, the requests the source answered with `decode-timeout`. */
  readonly timeouts: number;
  /** A repetition stopped after `FAILURES_BEFORE_GIVING_UP` failures, so the setting cannot serve this scenario. */
  readonly gaveUp: boolean;
}

export interface BenchResult {
  readonly sequential: BenchScenario & { readonly framesPerSecond: number };
  readonly random: BenchScenario;
  readonly scrub: BenchScenario;
  readonly interleaved: BenchScenario;
  readonly peakDecoders: number;
  readonly peakCachedFrames: number;
  readonly peakCachedBytes: number;
  /** Most frames held at once: decoder outputs, cache clones, and scaled frames not yet closed. */
  readonly peakHeldFrames: number;
}

export type BenchReply = { readonly result: BenchResult } | { readonly error: string };

const SEQUENTIAL_FRAMES = 300;
const RANDOM_SEEKS = 50;
const SCRUB_REQUESTS = 300;
const INTERLEAVED_PAIRS = 150;
const WARM_UP_FRAMES = 60;
const MAX_SIZE = 16_384;
const SEED = 20261207;
// Longer than the source's own timeout (10 s): a request still pending then is a defect in the source.
const STALL_GUARD_MS = 30_000;
// A decoder that is starved of output frames (Chrome stops decoding while too many frames are held) fails
// every request after its 10 s timeout; going on would take 10 s a request.
const FAILURES_BEFORE_GIVING_UP = 3;

// A mulberry32, so every run asks for the same frames.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

interface Ask {
  readonly which: 'a' | 'b';
  readonly frame: number;
}

const clampFrame = (asset: BenchAsset, frame: number): number =>
  Math.min(asset.frames - 1, Math.max(0, frame));

function sequentialAsks(asset: BenchAsset, count: number): Ask[] {
  return Array.from({ length: Math.min(count, asset.frames) }, (_, frame) => ({
    which: 'a',
    frame,
  }));
}

function randomAsks(asset: BenchAsset): Ask[] {
  const random = seeded(SEED);
  return Array.from({ length: RANDOM_SEEKS }, () => ({
    which: 'a',
    frame: Math.floor(random() * asset.frames),
  }));
}

// A point moving half a frame per request, with each request 1 to 5 frames off it on either side.
function scrubAsks(asset: BenchAsset): Ask[] {
  const random = seeded(SEED + 1);
  return Array.from({ length: SCRUB_REQUESTS }, (_, index) => {
    const jitter = (1 + Math.floor(random() * 5)) * (random() < 0.5 ? -1 : 1);
    return { which: 'a', frame: clampFrame(asset, Math.round(index / 2) + jitter) };
  });
}

function interleavedAsks(asset: BenchAsset): Ask[] {
  return Array.from({ length: INTERLEAVED_PAIRS * 2 }, (_, index) => ({
    which: index % 2 === 0 ? 'a' : 'b',
    frame: clampFrame(asset, Math.floor(index / 2)),
  }));
}

// Only the size of a fingerprint is checked; the two ids differ so that the source keeps two readers.
const fingerprintOf = (asset: BenchAsset, which: 'a' | 'b'): Fingerprint =>
  `fp1-${asset.size}-${(which === 'a' ? '0' : '1').repeat(64)}` as Fingerprint;

function requestOf(asset: BenchAsset, ask: Ask): MediaFrameRequest {
  return {
    kind: 'video',
    assetId: `bench-${ask.which}` as AssetId,
    fingerprint: fingerprintOf(asset, ask.which),
    media: { variant: 'original', source: asset.location },
    sourceTime: ask.frame * asset.frameMicros,
    maxSize: MAX_SIZE,
  };
}

interface Peaks {
  decoders: number;
  cachedFrames: number;
  cachedBytes: number;
  heldFrames: number;
}

const isDecodeTimeout = (error: unknown): boolean =>
  error instanceof Error && (error as { code?: unknown }).code === 'decode-timeout';

interface RepetitionOutcome {
  readonly latencies: number[];
  readonly decodersOpened: number;
  readonly failures: number;
  readonly timeouts: number;
  readonly gaveUp: boolean;
  readonly seconds: number;
}

/** Runs one scenario on a source of its own, answering each request before asking the next. */
async function runOnce(
  job: BenchJob,
  name: string,
  asks: readonly Ask[],
  peaks: Peaks,
): Promise<RepetitionOutcome> {
  const instrument = instrumentDecoding();
  const source: MediaFrameSource = createMediaFrameSource(createBrowserMediaAccess(), {
    maxDecoders: job.maxDecoders,
    tuning: {
      framesBehind: job.framesBehind,
      framesAhead: job.framesAhead,
      cacheBytes: job.cacheBytes,
    },
  });
  const latencies: number[] = [];
  let failures = 0;
  let timeouts = 0;
  const begin = performance.now();
  try {
    for (const [index, ask] of asks.entries()) {
      if (failures >= FAILURES_BEFORE_GIVING_UP) break;
      const started = performance.now();
      const describeStall = (): string =>
        `the media source left request ${index} of ${name} (${JSON.stringify(ask)}) pending for ${STALL_GUARD_MS} ms with ${job.maxDecoders} decoders, window (${job.framesBehind}, ${job.framesAhead}), cache ${job.cacheBytes} bytes; stats ${JSON.stringify(source.stats())}`;
      try {
        const frame = await settleWithin(
          source.frame(requestOf(job.asset, ask)),
          STALL_GUARD_MS,
          describeStall,
        );
        latencies.push(performance.now() - started);
        if (frame === undefined) failures += 1;
        else frame.close();
      } catch (error) {
        if (error instanceof BenchStallError) throw error;
        latencies.push(performance.now() - started);
        failures += 1;
        if (isDecodeTimeout(error)) timeouts += 1;
      }
      const stats = source.stats();
      peaks.decoders = Math.max(peaks.decoders, stats.decoders);
      peaks.cachedFrames = Math.max(peaks.cachedFrames, stats.cachedFrames);
      peaks.cachedBytes = Math.max(peaks.cachedBytes, stats.cachedBytes);
    }
    const seconds = (performance.now() - begin) / 1000;
    return {
      latencies,
      decodersOpened: instrument.decoders().created,
      failures,
      timeouts,
      gaveUp: failures >= FAILURES_BEFORE_GIVING_UP,
      seconds,
    };
  } finally {
    peaks.heldFrames = Math.max(peaks.heldFrames, instrument.heldFrames().peak);
    source.dispose();
    instrument.restore();
  }
}

async function scenario(
  job: BenchJob,
  name: string,
  asks: readonly Ask[],
  peaks: Peaks,
): Promise<BenchScenario & { readonly framesPerSecond: number }> {
  const repetitions: RepetitionOutcome[] = [];
  for (let repeat = 0; repeat < job.repeats; repeat += 1) {
    const outcome = await runOnce(job, name, asks, peaks);
    repetitions.push(outcome);
    if (outcome.gaveUp) break;
  }
  const totalSeconds = repetitions.reduce((sum, outcome) => sum + outcome.seconds, 0);
  return {
    ...summarizeLatencies(repetitions.map((outcome) => outcome.latencies)),
    decodersOpened:
      repetitions.reduce((sum, outcome) => sum + outcome.decodersOpened, 0) / repetitions.length,
    failures: repetitions.reduce((sum, outcome) => sum + outcome.failures, 0),
    timeouts: repetitions.reduce((sum, outcome) => sum + outcome.timeouts, 0),
    gaveUp: repetitions.some((outcome) => outcome.gaveUp),
    framesPerSecond:
      repetitions.reduce((sum, outcome) => sum + outcome.latencies.length, 0) / totalSeconds,
  };
}

/** One decoder and cache setting through every scenario, in this thread, after one discarded warm-up. */
export async function runBenchJob(job: BenchJob): Promise<BenchResult> {
  const peaks: Peaks = { decoders: 0, cachedFrames: 0, cachedBytes: 0, heldFrames: 0 };
  await runOnce(job, 'the warm-up', sequentialAsks(job.asset, WARM_UP_FRAMES), { ...peaks });
  const sequential = await scenario(
    job,
    'sequential',
    sequentialAsks(job.asset, SEQUENTIAL_FRAMES),
    peaks,
  );
  const random = await scenario(job, 'random', randomAsks(job.asset), peaks);
  const scrub = await scenario(job, 'scrub', scrubAsks(job.asset), peaks);
  const interleaved = await scenario(job, 'interleaved', interleavedAsks(job.asset), peaks);
  return {
    sequential,
    random,
    scrub,
    interleaved,
    peakDecoders: peaks.decoders,
    peakCachedFrames: peaks.cachedFrames,
    peakCachedBytes: peaks.cachedBytes,
    peakHeldFrames: peaks.heldFrames,
  };
}
