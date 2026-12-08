import { describe, expect, it } from 'vitest';

import {
  clampWindow,
  FRAME_SOURCE_TUNING,
  MAX_CACHED_FRAMES_PER_DECODER,
  slotCacheBytes,
} from './frame-tuning';

describe('frame tuning: the accepted values', () => {
  it('keeps a (2, 2) window, within the cap, and 64 MiB over the decoders', () => {
    expect(FRAME_SOURCE_TUNING).toMatchObject({
      framesBehind: 2,
      framesAhead: 2,
      cacheBytes: 64 * 1_048_576,
    });
    expect(MAX_CACHED_FRAMES_PER_DECODER).toBe(5);
    expect(clampWindow(FRAME_SOURCE_TUNING.framesBehind, FRAME_SOURCE_TUNING.framesAhead)).toEqual({
      framesBehind: 2,
      framesAhead: 2,
    });
    expect(slotCacheBytes(FRAME_SOURCE_TUNING.cacheBytes, 2)).toBe(32 * 1_048_576);
  });
});

describe('frame tuning: clampWindow', () => {
  it.each([
    [0, 0, 0, 0],
    [0, 1, 0, 1],
    [1, 1, 1, 1],
    [2, 2, 2, 2],
    [0, 4, 0, 4],
    [2, 0, 2, 0],
    [3, 0, 3, 0],
    [4, 0, 3, 0],
    [1, 3, 1, 3],
    [3, 1, 3, 1],
    [3, 3, 2, 2],
    [4, 4, 2, 2],
    [10, 10, 2, 2],
    [0, 9, 0, 4],
    [9, 0, 3, 0],
    [5, 1, 3, 1],
    [1, 5, 1, 3],
    [4, 3, 2, 2],
    [3, 4, 2, 2],
    [2, 3, 2, 2],
    [3, 2, 2, 2],
    [Number.POSITIVE_INFINITY, 0, 3, 0],
    [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, 2, 2],
  ])('turns (%i, %i) into (%i, %i)', (behind, ahead, expectedBehind, expectedAhead) => {
    expect(clampWindow(behind, ahead)).toEqual({
      framesBehind: expectedBehind,
      framesAhead: expectedAhead,
    });
  });

  it('cuts the larger side first, and framesAhead first on a tie', () => {
    expect(clampWindow(3, 3, 6)).toEqual({ framesBehind: 3, framesAhead: 2 });
    expect(clampWindow(3, 3, 4)).toEqual({ framesBehind: 2, framesAhead: 1 });
    expect(clampWindow(2, 2, 4)).toEqual({ framesBehind: 2, framesAhead: 1 });
  });

  it('holds the cap for every window, grows no side, and leaves a window within the cap as it is', () => {
    for (let behind = 0; behind <= 12; behind += 1) {
      for (let ahead = 0; ahead <= 12; ahead += 1) {
        const clamped = clampWindow(behind, ahead);
        expect(clamped.framesBehind + Math.max(clamped.framesAhead, 1) + 1).toBeLessThanOrEqual(5);
        expect(clamped.framesBehind).toBeLessThanOrEqual(behind);
        expect(clamped.framesAhead).toBeLessThanOrEqual(ahead);
        if (behind + Math.max(ahead, 1) + 1 <= 5)
          expect(clamped).toEqual({ framesBehind: behind, framesAhead: ahead });
      }
    }
  });

  it('treats a negative, NaN, or fractional side as a whole number of at least 0', () => {
    expect(clampWindow(-1, -3)).toEqual({ framesBehind: 0, framesAhead: 0 });
    expect(clampWindow(Number.NaN, 2)).toEqual({ framesBehind: 0, framesAhead: 2 });
    expect(clampWindow(1, Number.NEGATIVE_INFINITY)).toEqual({ framesBehind: 1, framesAhead: 0 });
    expect(clampWindow(1.9, 2.5)).toEqual({ framesBehind: 1, framesAhead: 2 });
  });

  it('takes another cap, at least one frame', () => {
    expect(clampWindow(2, 2, 9)).toEqual({ framesBehind: 2, framesAhead: 2 });
    expect(clampWindow(9, 9, 9)).toEqual({ framesBehind: 4, framesAhead: 4 });
    expect(clampWindow(2, 2, 1)).toEqual({ framesBehind: 0, framesAhead: 0 });
    expect(clampWindow(2, 2, 0)).toEqual({ framesBehind: 0, framesAhead: 0 });
    expect(clampWindow(2, 2, Number.NaN)).toEqual({ framesBehind: 0, framesAhead: 0 });
  });
});
