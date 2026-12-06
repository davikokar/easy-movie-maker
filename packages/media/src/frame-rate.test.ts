import { describe, expect, it } from 'vitest';

import { frameRateOf } from './frame-rate';

describe('frameRateOf', () => {
  it.each([
    [24, { num: 24, den: 1 }],
    [25, { num: 25, den: 1 }],
    [30, { num: 30, den: 1 }],
    [50, { num: 50, den: 1 }],
    [60, { num: 60, den: 1 }],
    [24000 / 1001, { num: 24000, den: 1001 }],
    [30000 / 1001, { num: 30000, den: 1001 }],
    [60000 / 1001, { num: 60000, den: 1001 }],
    [7000 / 1001, { num: 1000, den: 143 }],
    [30.0000001, { num: 30, den: 1 }],
    [1, { num: 1, den: 1 }],
  ])('maps %s to %j', (measured, expected) => {
    expect(frameRateOf(measured)).toEqual(expected);
  });

  it.each([
    ['unknown', null],
    ['not a number', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['zero', 0],
    ['negative', -30],
    ['half a frame per second', 0.5],
    ['12.5', 12.5],
    ['29.9 (neither integer nor NTSC)', 29.9],
    ['30.001 (outside the tolerance)', 30.001],
  ])('gives no rate for %s', (_label, measured) => {
    expect(frameRateOf(measured)).toBeUndefined();
  });

  it('keeps a numerator over a denominator, never the reverse', () => {
    const rate = frameRateOf(30000 / 1001);

    expect(rate!.num).toBeGreaterThan(rate!.den);
  });
});
