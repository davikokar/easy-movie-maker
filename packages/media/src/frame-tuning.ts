export interface FrameSourceTuning {
  readonly framesBehind: number;
  readonly framesAhead: number;
  /** A soft cap split per decoder slot: large frames can push the total past it (see `slotCacheBytes`). */
  readonly cacheBytes: number;
  readonly requestTimeoutMs: number;
  readonly photoMaxBytes: number;
  readonly photoMaxPixels: number;
}

export const FRAME_SOURCE_TUNING: FrameSourceTuning = {
  framesBehind: 2,
  framesAhead: 2,
  cacheBytes: 64 * 1_048_576,
  requestTimeoutMs: 10_000,
  photoMaxBytes: 64 * 1_048_576,
  photoMaxPixels: 100_000_000,
};

export const DEFAULT_MAX_DECODERS = 2;

/** A decoder never holds more frames than this, counting at least one ahead of the current one. */
export const MAX_CACHED_FRAMES_PER_DECODER = 5;

export interface FrameWindow {
  readonly framesBehind: number;
  readonly framesAhead: number;
}

function wholeCount(value: number): number {
  return Number.isNaN(value) ? 0 : Math.max(0, Math.floor(value));
}

/** Whole non-negative sides with `framesBehind + max(framesAhead, 1) + 1 <= maxCached`, cutting the larger side first and `framesAhead` on a tie. */
export function clampWindow(
  framesBehind: number,
  framesAhead: number,
  maxCached: number = MAX_CACHED_FRAMES_PER_DECODER,
): FrameWindow {
  const cap = Math.max(1, wholeCount(maxCached));
  let behind = Math.min(wholeCount(framesBehind), cap - 1);
  let ahead = Math.min(wholeCount(framesAhead), cap - 1);
  while (behind + Math.max(ahead, 1) + 1 > cap) {
    if (ahead > 0 && ahead >= behind) ahead -= 1;
    else if (behind > 0) behind -= 1;
    else break;
  }
  return { framesBehind: behind, framesAhead: ahead };
}

/** A decoded frame's estimated size is its display area times this. */
export const CACHE_BYTES_PER_PIXEL = 1.5;

/** One slot's share of a soft cap: the current frame and the next are never evicted for it (about three frames per slot), so 4K totals ~71 MiB and 8K ~285 MiB with two slots. */
export function slotCacheBytes(cacheBytes: number, maxDecoders: number): number {
  return Math.floor(cacheBytes / maxDecoders);
}
