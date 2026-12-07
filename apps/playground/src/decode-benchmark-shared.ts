import type { AssetId, Fingerprint } from '@moviemaker/core';
import { createMediaFrameSource } from '@moviemaker/media';
import type { MediaFrameRequest, MediaFrameSource } from '@moviemaker/media';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { instrumentDecoding } from './decode-instrument';
import { summarizeLatencies } from './decode-benchmark-stats';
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
  /** Requests that rejected, settled with nothing, or took longer than the guard. */
  readonly failures: number;
}

export interface BenchResult {
  readonly sequential: BenchScenario & { readonly framesPerSecond: number };
  readonly random: BenchScenario;
  readonly scrub: BenchScenario;
  readonly interleaved: BenchScenario;
  readonly peakDecoders: number;
  readonly peakCachedFrames: number;
  readonly peakCachedBytes: number;
}

export type BenchReply = { readonly result: BenchResult } | { readonly error: string };

const SEQUENTIAL_FRAMES = 300;
const RANDOM_SEEKS = 50;
const SCRUB_REQUESTS = 300;
const INTERLEAVED_PAIRS = 150;
const WARM_UP_FRAMES = 60;
const MAX_SIZE = 16_384;
const SEED = 20261207;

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
}

interface RepetitionOutcome {
  readonly latencies: number[];
  readonly decodersOpened: number;
  readonly failures: number;
  readonly seconds: number;
}

/** Runs one scenario on a source of its own, answering each request before asking the next. */
async function runOnce(
  job: BenchJob,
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
  const begin = performance.now();
  try {
    for (const ask of asks) {
      const started = performance.now();
      try {
        const frame = await source.frame(requestOf(job.asset, ask));
        latencies.push(performance.now() - started);
        if (frame === undefined) failures += 1;
        else frame.close();
      } catch {
        latencies.push(performance.now() - started);
        failures += 1;
      }
      const stats = source.stats();
      peaks.decoders = Math.max(peaks.decoders, stats.decoders);
      peaks.cachedFrames = Math.max(peaks.cachedFrames, stats.cachedFrames);
      peaks.cachedBytes = Math.max(peaks.cachedBytes, stats.cachedBytes);
    }
    const seconds = (performance.now() - begin) / 1000;
    return { latencies, decodersOpened: instrument.decoders().created, failures, seconds };
  } finally {
    source.dispose();
    instrument.restore();
  }
}

async function scenario(
  job: BenchJob,
  asks: readonly Ask[],
  peaks: Peaks,
): Promise<BenchScenario & { readonly framesPerSecond: number }> {
  const repetitions: RepetitionOutcome[] = [];
  for (let repeat = 0; repeat < job.repeats; repeat += 1) {
    repetitions.push(await runOnce(job, asks, peaks));
  }
  const totalSeconds = repetitions.reduce((sum, outcome) => sum + outcome.seconds, 0);
  return {
    ...summarizeLatencies(repetitions.map((outcome) => outcome.latencies)),
    decodersOpened:
      repetitions.reduce((sum, outcome) => sum + outcome.decodersOpened, 0) / job.repeats,
    failures: repetitions.reduce((sum, outcome) => sum + outcome.failures, 0),
    framesPerSecond: (asks.length * job.repeats) / totalSeconds,
  };
}

/** One decoder and cache setting through every scenario, in this thread, after one discarded warm-up. */
export async function runBenchJob(job: BenchJob): Promise<BenchResult> {
  const peaks: Peaks = { decoders: 0, cachedFrames: 0, cachedBytes: 0 };
  await runOnce(job, sequentialAsks(job.asset, WARM_UP_FRAMES), { ...peaks });
  const sequential = await scenario(job, sequentialAsks(job.asset, SEQUENTIAL_FRAMES), peaks);
  const random = await scenario(job, randomAsks(job.asset), peaks);
  const scrub = await scenario(job, scrubAsks(job.asset), peaks);
  const interleaved = await scenario(job, interleavedAsks(job.asset), peaks);
  return {
    sequential,
    random,
    scrub,
    interleaved,
    peakDecoders: peaks.decoders,
    peakCachedFrames: peaks.cachedFrames,
    peakCachedBytes: peaks.cachedBytes,
  };
}
