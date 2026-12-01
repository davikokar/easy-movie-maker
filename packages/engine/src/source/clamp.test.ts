import { describe, expect, it } from 'vitest';

import { clampSize } from './index';

const LIMIT = 4096;

describe('clampSize (S6)', () => {
  it.each([
    ['at the limit', 4096, 100, 4096, 100],
    ['a small frame', 120, 80, 120, 80],
    ['one over on the width', 4097, 100, 4096, 100],
    ['one over on the height', 100, 4097, 100, 4096],
    ['both sides over, landscape', 8000, 6000, 4096, 3072],
    ['both sides over, portrait', 6000, 8000, 3072, 4096],
    ['both sides equal and over', 5000, 5000, 4096, 4096],
    ['a height of 1 and a width over', 4097, 1, 4096, 1],
    ['a width of 1 and a height over', 1, 4097, 1, 4096],
    ['a 100 000:1 aspect', 100_000, 1, 4096, 1],
    ['a 1:100 000 aspect', 1, 100_000, 1, 4096],
  ])('%s: %ix%i becomes %ix%i', (_label, width, height, expectedWidth, expectedHeight) => {
    expect(clampSize(width, height, LIMIT)).toEqual({
      width: expectedWidth,
      height: expectedHeight,
    });
  });

  it('rounds the other side half up with Math.round', () => {
    // 10 000 x 3 on a limit of 4096: 3 x 0.4096 = 1.2288, so 1.
    expect(clampSize(10_000, 3, LIMIT)).toEqual({ width: 4096, height: 1 });
    // 10 000 x 1 220: 1 220 x 0.4096 = 499.7, so 500.
    expect(clampSize(10_000, 1_220, LIMIT)).toEqual({ width: 4096, height: 500 });
  });

  it('keeps the proportions within half a pixel', () => {
    const { width, height } = clampSize(9001, 7003, LIMIT);

    expect(Math.abs(height - (7003 * LIMIT) / 9001)).toBeLessThanOrEqual(0.5);
    expect(width).toBe(LIMIT);
  });
});
