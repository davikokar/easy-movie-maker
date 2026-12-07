/** Every number here is provisional until the decode benchmark's values are accepted. */
export interface FrameSourceTuning {
  readonly framesBehind: number;
  readonly framesAhead: number;
  /** All decoder slots together. */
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

/** A decoded frame's estimated size is its display area times this. */
export const CACHE_BYTES_PER_PIXEL = 1.5;

/** One slot's share, so that the slots together stay within `cacheBytes`. */
export function slotCacheBytes(cacheBytes: number, maxDecoders: number): number {
  return Math.floor(cacheBytes / maxDecoders);
}
