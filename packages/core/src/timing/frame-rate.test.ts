import { describe, expect, it } from 'vitest';

import { frameTime, type TimingErrorCode } from './index';

const NTSC_30 = { num: 30000, den: 1001 };

function rejectedWith(code: TimingErrorCode): unknown {
  return expect.objectContaining({ name: 'TimingError', code });
}

describe('frameTime', () => {
  it('places the first frames of 30000/1001 at 0, 33 367, 66 733 and 100 100', () => {
    const times = [0, 1, 2, 3].map((frame) => frameTime(frame, NTSC_30));

    expect(times).toEqual([0, 33_367, 66_733, 100_100]);
  });

  it('places frame 29 999 of 30000/1001 at 1 000 966 633 and frame 30 000 at 1 001 000 000', () => {
    const times = [29_999, 30_000].map((frame) => frameTime(frame, NTSC_30));

    expect(times).toEqual([1_000_966_633, 1_001_000_000]);
  });

  it('rounds frame 1 of 24000/1001 to 41 708 and of 60000/1001 to 16 683', () => {
    const times = [
      frameTime(1, { num: 24000, den: 1001 }),
      frameTime(1, { num: 60000, den: 1001 }),
    ];

    expect(times).toEqual([41_708, 16_683]);
  });

  it('is exact at an integer frame rate: frame 7 of 25/1 is 280 000', () => {
    const time = frameTime(7, { num: 25, den: 1 });

    expect(time).toBe(280_000);
  });

  it('rounds a tie up (R1): frame 1 of 128/1 is 7 813, not the half-even 7 812', () => {
    const time = frameTime(1, { num: 128, den: 1 });

    expect(time).toBe(7_813);
  });

  it('computes frame 9 000 000 001 of 30000/1001 although its intermediate product exceeds 2^53', () => {
    const frame = 9_000_000_001;
    const product = frame * 1_000_000 * NTSC_30.den;

    const time = frameTime(frame, NTSC_30);

    expect(product).toBeGreaterThan(Number.MAX_SAFE_INTEGER);
    expect(time).toBe(300_300_000_033_367);
  });

  it('is exact where the double formula is off by one (R1): frame 40 883 594 174 of 30000/1001', () => {
    // frame × 1e6 × den / num is 1 364 149 258 939 133.5 in doubles, which Math.round takes to ...134.
    const time = frameTime(40_883_594_174, NTSC_30);

    expect(time).toBe(1_364_149_258_939_133);
  });

  it('returns 0 and not -0 for frame -0', () => {
    const time = frameTime(-0, NTSC_30);

    expect(Object.is(time, 0)).toBe(true);
  });

  it('increases strictly for frames 0 to 10 000 of 30000/1001', () => {
    const notIncreasing: string[] = [];
    let previous = -1;

    for (let frame = 0; frame <= 10_000; frame += 1) {
      const time = frameTime(frame, NTSC_30);
      if (time <= previous) {
        notIncreasing.push(`frame ${frame}: ${time} after ${previous}`);
      }
      previous = time;
    }

    expect(notIncreasing).toEqual([]);
  });

  it('accepts the last frame of 1/1 whose time is a safe integer', () => {
    const time = frameTime(9_007_199_254, { num: 1, den: 1 });

    expect(time).toBe(9_007_199_254_000_000);
  });

  it('rejects a result above Number.MAX_SAFE_INTEGER as unsafe-integer', () => {
    const run = (): unknown => frameTime(9_007_199_255, { num: 1, den: 1 });

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it('accepts a frame time of exactly Number.MAX_SAFE_INTEGER', () => {
    const time = frameTime(Number.MAX_SAFE_INTEGER, { num: 1_000_000, den: 1 });

    expect(time).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects a frame time of exactly Number.MAX_SAFE_INTEGER + 1 as unsafe-integer', () => {
    const run = (): unknown => frameTime(2 ** 52, { num: 1_000_000, den: 2 });

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it.each([
    ['negative', -1, 'negative'],
    ['fractional', 1.5, 'not-integer'],
    ['NaN', Number.NaN, 'not-integer'],
    ['above Number.MAX_SAFE_INTEGER', 2 ** 53, 'unsafe-integer'],
  ] as const)('rejects a %s frame with %s', (_label, frame, code) => {
    const run = (): unknown => frameTime(frame, NTSC_30);

    expect(run).toThrow(rejectedWith(code));
  });

  it.each([
    ['zero num', { num: 0, den: 1001 }],
    ['negative num', { num: -30000, den: 1001 }],
    ['fractional num', { num: 29.97, den: 1 }],
    ['zero den', { num: 30000, den: 0 }],
    ['negative den', { num: 30000, den: -1 }],
    ['fractional den', { num: 30000, den: 1001.5 }],
    ['infinite num', { num: Number.POSITIVE_INFINITY, den: 1 }],
  ])('rejects a frame rate with %s as invalid-frame-rate', (_label, rate) => {
    const run = (): unknown => frameTime(1, rate);

    expect(run).toThrow(rejectedWith('invalid-frame-rate'));
  });
});
