import { describe, expect, it } from 'vitest';

import {
  effectiveDuration,
  toSourceTime,
  type SourceTimeMapping,
  type TimingErrorCode,
} from './index';

function rejectedWith(code: TimingErrorCode): unknown {
  return expect.objectContaining({ name: 'TimingError', code });
}

function clip(inPoint: number, outPoint: number, speed: number): SourceTimeMapping {
  return { in: inPoint, out: outPoint, speed };
}

describe('effectiveDuration', () => {
  it('is out − in at speed 1', () => {
    const duration = effectiveDuration(clip(1_000, 4_500_000, 1));

    expect(duration).toBe(4_499_000);
  });

  it('halves the source range at speed 2', () => {
    const duration = effectiveDuration(clip(0, 6_000_000, 2));

    expect(duration).toBe(3_000_000);
  });

  it('rounds a tie up (R2): 5 at speed 2 is 3, not the half-even 2', () => {
    const duration = effectiveDuration(clip(0, 5, 2));

    expect(duration).toBe(3);
  });

  it('rounds 1 000 000 at speed 1.5 to 666 667', () => {
    const duration = effectiveDuration(clip(0, 1_000_000, 1.5));

    expect(duration).toBe(666_667);
  });

  it('doubles 3 at speed 0.5 to 6', () => {
    const duration = effectiveDuration(clip(0, 3, 0.5));

    expect(duration).toBe(6);
  });

  it('is 0 for a zero-length range', () => {
    const duration = effectiveDuration(clip(7, 7, 1));

    expect(duration).toBe(0);
  });

  it('is 0, and not -0, when out is -0: (-0 − 0) / 1 is -0 before rounding', () => {
    const duration = effectiveDuration(clip(0, -0, 1));

    expect(Object.is(duration, 0)).toBe(true);
  });

  it('rounds 1 000 000 at speed 2^20 to 1', () => {
    const duration = effectiveDuration(clip(0, 1_000_000, 2 ** 20));

    expect(duration).toBe(1);
  });

  it('rounds 1 000 000 at speed Number.MAX_VALUE to 0', () => {
    const duration = effectiveDuration(clip(0, 1_000_000, Number.MAX_VALUE));

    expect(duration).toBe(0);
  });

  it('stretches 1 000 000 at speed 2^−20 to 1 048 576 000 000', () => {
    const duration = effectiveDuration(clip(0, 1_000_000, 2 ** -20));

    expect(duration).toBe(1_048_576_000_000);
  });

  it('rejects 1 at speed Number.MIN_VALUE, whose quotient is infinite, as unsafe-integer', () => {
    const run = (): unknown => effectiveDuration(clip(0, 1, Number.MIN_VALUE));

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it('accepts the whole safe range at speed 1', () => {
    const duration = effectiveDuration(clip(0, Number.MAX_SAFE_INTEGER, 1));

    expect(duration).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects the whole safe range at speed 0.5 as unsafe-integer', () => {
    const run = (): unknown => effectiveDuration(clip(0, Number.MAX_SAFE_INTEGER, 0.5));

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it('rejects out before in as invalid-range', () => {
    const run = (): unknown => effectiveDuration(clip(10, 9, 1));

    expect(run).toThrow(rejectedWith('invalid-range'));
  });

  it.each([
    ['a negative in', clip(-1, 10, 1), 'negative'],
    ['a fractional in', clip(0.5, 10, 1), 'not-integer'],
    ['a fractional out', clip(0, 10.5, 1), 'not-integer'],
    ['a NaN out', clip(0, Number.NaN, 1), 'not-integer'],
    ['an unsafe out', clip(0, 2 ** 53, 1), 'unsafe-integer'],
  ] as const)('rejects %s with %s', (_label, mapping, code) => {
    const run = (): unknown => effectiveDuration(mapping);

    expect(run).toThrow(rejectedWith(code));
  });

  it.each([
    ['0', 0],
    ['−1', -1],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
  ])('rejects speed %s as invalid-speed', (_label, speed) => {
    const run = (): unknown => effectiveDuration(clip(0, 10, speed));

    expect(run).toThrow(rejectedWith('invalid-speed'));
  });
});

describe('toSourceTime', () => {
  it('is in + (t − clipStart) at speed 1 for every t of a short clip', () => {
    const mapping = clip(1_000, 1_010, 1);
    const clipStart = 7;
    const wrong: string[] = [];

    for (let t = clipStart; t < clipStart + 10; t += 1) {
      const source = toSourceTime(mapping, clipStart, t);
      if (source !== 1_000 + (t - clipStart)) {
        wrong.push(`t ${t} mapped to ${source}`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('doubles the offset at speed 2', () => {
    const source = toSourceTime(clip(1_000, 2_000, 2), 500, 503);

    expect(source).toBe(1_006);
  });

  it('rounds a tie up (R3): speed 0.5, in 100, offset 5 is 103, not the half-even 102', () => {
    const source = toSourceTime(clip(100, 110, 0.5), 0, 5);

    expect(source).toBe(103);
  });

  it('limits the result to out − 1 (R3): in 0, out 1, speed 0.5, offset 1 is 0', () => {
    const source = toSourceTime(clip(0, 1, 0.5), 0, 1);

    expect(source).toBe(0);
  });

  it.each([0.25, 0.5, 1 / 3, 1.5, 2, 3])(
    'maps every microsecond of a clip at speed %s inside [in, out), the last one included',
    (speed) => {
      const mapping = clip(1_000, 2_000, speed);
      const duration = effectiveDuration(mapping);
      const outside: string[] = [];

      for (let t = 0; t < duration; t += 1) {
        const source = toSourceTime(mapping, 0, t);
        if (source < 1_000 || source >= 2_000) {
          outside.push(`t ${t} mapped to ${source}`);
        }
      }

      expect(outside).toEqual([]);
    },
  );

  it('maps -0 as in and as timelineTime to 0 and not -0', () => {
    const source = toSourceTime(clip(-0, 10, 1), 0, -0);

    expect(Object.is(source, 0)).toBe(true);
  });

  it('maps the first microsecond of a clip to in', () => {
    const source = toSourceTime(clip(1_000, 2_000, 1.5), 40, 40);

    expect(source).toBe(1_000);
  });

  it('rejects the microsecond before the clip as outside-clip', () => {
    const run = (): unknown => toSourceTime(clip(0, 100, 1), 10, 9);

    expect(run).toThrow(rejectedWith('outside-clip'));
  });

  it('rejects the end of the clip as outside-clip', () => {
    const run = (): unknown => toSourceTime(clip(0, 100, 1), 10, 110);

    expect(run).toThrow(rejectedWith('outside-clip'));
  });

  it('rejects any time on a zero-length clip as outside-clip', () => {
    const run = (): unknown => toSourceTime(clip(50, 50, 1), 10, 10);

    expect(run).toThrow(rejectedWith('outside-clip'));
  });

  it('rejects an invalid mapping with its code', () => {
    const run = (): unknown => toSourceTime(clip(0, 100, 0), 0, 0);

    expect(run).toThrow(rejectedWith('invalid-speed'));
  });

  it.each([
    ['clipStart', 0.5, 1, 'not-integer'],
    ['timelineTime', 0, -1, 'negative'],
  ] as const)('rejects an invalid %s with %s', (_label, clipStart, timelineTime, code) => {
    const run = (): unknown => toSourceTime(clip(0, 100, 1), clipStart, timelineTime);

    expect(run).toThrow(rejectedWith(code));
  });
});
