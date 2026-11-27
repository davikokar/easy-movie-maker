import { describe, expect, it } from 'vitest';

import {
  MINIMUM_CLIP_MARGIN,
  minimumClipDuration,
  minimumDurationViolations,
  sequenceTiming,
  type ClipTiming,
  type TimingErrorCode,
} from './index';

const SECOND = 1_000_000;

function rejectedWith(code: TimingErrorCode): unknown {
  return expect.objectContaining({ name: 'TimingError', code });
}

function clip(effectiveDuration: number, transitionInDuration = 0): ClipTiming {
  return { effectiveDuration, transitionInDuration };
}

describe('sequenceTiming', () => {
  it('has no clip starts and a movie duration of 0 for an empty sequence', () => {
    const timing = sequenceTiming([]);

    expect(timing).toEqual({ clipStarts: [], movieDuration: 0 });
  });

  it('starts hard cuts of 3 s, 2 s and 4 s at 0, 3 s and 5 s', () => {
    const timing = sequenceTiming([clip(3 * SECOND), clip(2 * SECOND), clip(4 * SECOND)]);

    expect(timing.clipStarts).toEqual([0, 3 * SECOND, 5 * SECOND]);
  });

  it('lasts 9 s for hard cuts of 3 s, 2 s and 4 s', () => {
    const timing = sequenceTiming([clip(3 * SECOND), clip(2 * SECOND), clip(4 * SECOND)]);

    expect(timing.movieDuration).toBe(9 * SECOND);
  });

  it('is not shifted by the first clip’s transition', () => {
    const withTransition = sequenceTiming([clip(3 * SECOND, SECOND), clip(2 * SECOND)]);
    const without = sequenceTiming([clip(3 * SECOND), clip(2 * SECOND)]);

    expect(withTransition).toEqual(without);
  });

  it('overlaps a transition with the outgoing clip: 3 s then 2 s with 0.5 s start at 0 and 2.5 s', () => {
    const timing = sequenceTiming([clip(3 * SECOND), clip(2 * SECOND, 500_000)]);

    expect(timing.clipStarts).toEqual([0, 2_500_000]);
  });

  it('lasts 4.5 s for 3 s then 2 s with a 0.5 s transition', () => {
    const timing = sequenceTiming([clip(3 * SECOND), clip(2 * SECOND, 500_000)]);

    expect(timing.movieDuration).toBe(4_500_000);
  });

  it('lasts 12 s for four 3 s photos and one 4 s video with 1 s transitions at all four edit points', () => {
    const clips = [
      clip(3 * SECOND),
      clip(3 * SECOND, SECOND),
      clip(3 * SECOND, SECOND),
      clip(3 * SECOND, SECOND),
      clip(4 * SECOND, SECOND),
    ];

    const timing = sequenceTiming(clips);

    expect(timing.movieDuration).toBe(12 * SECOND);
  });

  it('accepts a transition as long as the preceding clip', () => {
    const timing = sequenceTiming([clip(SECOND), clip(2 * SECOND, SECOND)]);

    expect(timing.clipStarts).toEqual([0, 0]);
  });

  it('accepts a transition as long as its own clip', () => {
    const timing = sequenceTiming([clip(2 * SECOND), clip(SECOND, SECOND)]);

    expect(timing.clipStarts).toEqual([0, SECOND]);
  });

  it('rejects a transition one microsecond longer than the preceding clip as transition-exceeds-clip', () => {
    const run = (): unknown => sequenceTiming([clip(2 * SECOND), clip(3 * SECOND, 2 * SECOND + 1)]);

    expect(run).toThrow(rejectedWith('transition-exceeds-clip'));
  });

  it('rejects a transition longer than its own clip as transition-exceeds-clip', () => {
    const run = (): unknown => sequenceTiming([clip(5 * SECOND), clip(SECOND, SECOND + 1)]);

    expect(run).toThrow(rejectedWith('transition-exceeds-clip'));
  });

  it('rejects a first clip shorter than its own transition as transition-exceeds-clip', () => {
    const run = (): unknown => sequenceTiming([clip(SECOND, SECOND + 1)]);

    expect(run).toThrow(rejectedWith('transition-exceeds-clip'));
  });

  it('accepts durations that sum to Number.MAX_SAFE_INTEGER', () => {
    const timing = sequenceTiming([clip(Number.MAX_SAFE_INTEGER - 1), clip(1)]);

    expect(timing.movieDuration).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects durations that sum to one more as unsafe-integer', () => {
    const run = (): unknown => sequenceTiming([clip(Number.MAX_SAFE_INTEGER), clip(1)]);

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it.each([
    ['a negative duration', [clip(-1)], 'negative'],
    ['a fractional duration', [clip(1.5)], 'not-integer'],
    ['a NaN duration', [clip(Number.NaN)], 'not-integer'],
    ['an unsafe duration', [clip(2 ** 53)], 'unsafe-integer'],
    ['a negative transition', [clip(SECOND, -1)], 'negative'],
    ['a fractional transition', [clip(SECOND, 0.5)], 'not-integer'],
  ] as const)('rejects %s with %s', (_label, clips, code) => {
    const run = (): unknown => sequenceTiming(clips);

    expect(run).toThrow(rejectedWith(code));
  });

  it('returns clip starts and a movie duration of 0, not -0, for durations and transitions of -0', () => {
    const timing = sequenceTiming([clip(-0, -0), clip(-0, -0)]);

    expect(timing.clipStarts.map((start) => Object.is(start, 0))).toEqual([true, true]);
    expect(Object.is(timing.movieDuration, 0)).toBe(true);
  });
});

describe('minimumClipDuration', () => {
  it('is 2 600 000 for transitions of 1 500 000 and 1 000 000', () => {
    const minimum = minimumClipDuration(1_500_000, 1_000_000);

    expect(minimum).toBe(2_600_000);
  });

  it('is MINIMUM_CLIP_MARGIN, 100 000, without transitions', () => {
    const minimum = minimumClipDuration(0, 0);

    expect(minimum).toBe(MINIMUM_CLIP_MARGIN);
    expect(MINIMUM_CLIP_MARGIN).toBe(100_000);
  });

  it('rejects a result above Number.MAX_SAFE_INTEGER as unsafe-integer', () => {
    const run = (): unknown => minimumClipDuration(Number.MAX_SAFE_INTEGER, 0);

    expect(run).toThrow(rejectedWith('unsafe-integer'));
  });

  it.each([
    ['a negative transition', -1, 0, 'negative'],
    ['a fractional next transition', 0, 0.5, 'not-integer'],
  ] as const)('rejects %s with %s', (_label, own, next, code) => {
    const run = (): unknown => minimumClipDuration(own, next);

    expect(run).toThrow(rejectedWith(code));
  });
});

describe('minimumDurationViolations', () => {
  it('does not report a clip exactly at its minimum', () => {
    const violations = minimumDurationViolations([clip(MINIMUM_CLIP_MARGIN)]);

    expect(violations).toEqual([]);
  });

  it('reports a clip one microsecond below its minimum, with index, effective duration and minimum', () => {
    const violations = minimumDurationViolations([clip(5 * SECOND), clip(MINIMUM_CLIP_MARGIN - 1)]);

    expect(violations).toEqual([{ index: 1, effectiveDuration: 99_999, minimum: 100_000 }]);
  });

  it('counts the first clip’s own transition as incoming', () => {
    const violations = minimumDurationViolations([clip(1_099_999, SECOND)]);

    expect(violations).toEqual([{ index: 0, effectiveDuration: 1_099_999, minimum: 1_100_000 }]);
  });

  it('adds the next clip’s transition to a clip’s minimum', () => {
    const violations = minimumDurationViolations([clip(1_099_999), clip(5 * SECOND, SECOND)]);

    expect(violations).toEqual([{ index: 0, effectiveDuration: 1_099_999, minimum: 1_100_000 }]);
  });

  it('does not report a clip at its minimum with a transition on both sides', () => {
    const violations = minimumDurationViolations([
      clip(5 * SECOND),
      clip(2_600_000, 1_500_000),
      clip(5 * SECOND, SECOND),
    ]);

    expect(violations).toEqual([]);
  });

  it('adds no following transition to the last clip', () => {
    const violations = minimumDurationViolations([clip(5 * SECOND), clip(1_100_000, SECOND)]);

    expect(violations).toEqual([]);
  });

  it('reports every violating clip in index order', () => {
    const violations = minimumDurationViolations([clip(1), clip(5 * SECOND), clip(2)]);

    expect(violations.map((violation) => violation.index)).toEqual([0, 2]);
  });

  it('reports a zero-length clip', () => {
    const violations = minimumDurationViolations([clip(0)]);

    expect(violations).toEqual([{ index: 0, effectiveDuration: 0, minimum: MINIMUM_CLIP_MARGIN }]);
  });

  it('reports nothing for an empty sequence', () => {
    const violations = minimumDurationViolations([]);

    expect(violations).toEqual([]);
  });

  it('reports a transition longer than its clip as a violation', () => {
    const violations = minimumDurationViolations([clip(SECOND, 2 * SECOND)]);

    expect(violations).toEqual([{ index: 0, effectiveDuration: SECOND, minimum: 2_100_000 }]);
  });

  it('throws for the same transition longer than its clip in sequenceTiming', () => {
    const run = (): unknown => sequenceTiming([clip(SECOND, 2 * SECOND)]);

    expect(run).toThrow(rejectedWith('transition-exceeds-clip'));
  });

  it('reports the effective duration of a -0 clip as 0, not -0', () => {
    const violations = minimumDurationViolations([clip(-0, -0)]);

    expect(violations.map((violation) => Object.is(violation.effectiveDuration, 0))).toEqual([
      true,
    ]);
  });

  it('rejects an invalid duration with its code', () => {
    const run = (): unknown => minimumDurationViolations([clip(-1)]);

    expect(run).toThrow(rejectedWith('negative'));
  });
});
