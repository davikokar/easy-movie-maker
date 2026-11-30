import { describe, expect, it } from 'vitest';

import { CROSSFADE_SHAPE, FADE_SHAPE } from './gain';
import { gainAt } from './index';
import type { GainEnvelope, GainRamp, RampShape } from './index';

function ramp(
  direction: 'in' | 'out',
  shape: RampShape,
  start = 1_000_000,
  length = 2_000_000,
): GainRamp {
  return { start, length, direction, shape };
}

function envelope(level: number, ...ramps: readonly GainRamp[]): GainEnvelope {
  return { level, ramps };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

describe('curve constants (Q1.12)', () => {
  it('fades are linear and crossfades are equal-power', () => {
    expect([FADE_SHAPE, CROSSFADE_SHAPE]).toEqual(['linear', 'equal-power']);
  });
});

describe('an in ramp (G2)', () => {
  // The ramp runs from 1 000 000 to 3 000 000: the middle is 2 000 000.
  it.each([
    ['linear', 'before its start', 999_999, 0],
    ['linear', 'at its start', 1_000_000, 0],
    ['linear', 'a quarter in', 1_500_000, 0.25],
    ['linear', 'in the middle', 2_000_000, 0.5],
    ['linear', 'at its end', 3_000_000, 1],
    ['linear', 'after its end', 9_000_000, 1],
    ['equal-power', 'before its start', 0, 0],
    ['equal-power', 'at its start', 1_000_000, 0],
    ['equal-power', 'in the middle', 2_000_000, Math.SQRT1_2],
    ['equal-power', 'at its end', 3_000_000, 1],
    ['equal-power', 'after its end', 3_000_001, 1],
  ] as const)('%s: gives %s (t = %d)', (shape, _label, t, expected) => {
    expect(gainAt(envelope(1, ramp('in', shape)), t)).toBeCloseTo(expected, 12);
  });

  it('rises with `sin`, not `cos`: a quarter in is sin(π/8), about 0.3827', () => {
    expect(gainAt(envelope(1, ramp('in', 'equal-power')), 1_500_000)).toBeCloseTo(
      Math.sin(Math.PI / 8),
      12,
    );
  });
});

describe('an out ramp (G2)', () => {
  it.each([
    ['linear', 'before its start', 0, 1],
    ['linear', 'at its start', 1_000_000, 1],
    ['linear', 'a quarter in', 1_500_000, 0.75],
    ['linear', 'in the middle', 2_000_000, 0.5],
    ['linear', 'at its end', 3_000_000, 0],
    ['linear', 'after its end', 9_000_000, 0],
    ['equal-power', 'before its start', 999_999, 1],
    ['equal-power', 'at its start', 1_000_000, 1],
    ['equal-power', 'in the middle', 2_000_000, Math.SQRT1_2],
    ['equal-power', 'at its end', 3_000_000, 0],
    ['equal-power', 'after its end', 3_000_001, 0],
  ] as const)('%s: gives %s (t = %d)', (shape, _label, t, expected) => {
    expect(gainAt(envelope(1, ramp('out', shape)), t)).toBeCloseTo(expected, 12);
  });

  it('falls with `cos`, not `sin`: a quarter in is cos(π/8), about 0.9239', () => {
    expect(gainAt(envelope(1, ramp('out', 'equal-power')), 1_500_000)).toBeCloseTo(
      Math.cos(Math.PI / 8),
      12,
    );
  });
});

describe('the end of a ramp (G2)', () => {
  it('gives exactly 0 from the end of an equal-power out ramp, not the 6e-17 of cos(π/2)', () => {
    expect(gainAt(envelope(1, ramp('out', 'equal-power')), 3_000_000)).toBe(0);
  });

  it('gives exactly 1 from the end of an equal-power in ramp', () => {
    expect(gainAt(envelope(1, ramp('in', 'equal-power')), 3_000_000)).toBe(1);
  });
});

describe('levels and products (G2, G3)', () => {
  it.each([0, 1, 2, 4])('scales a ramp-free envelope by its level %d', (level) => {
    expect(gainAt(envelope(level), 5)).toBe(level);
  });

  it('scales a ramp by the level: level 2 in the middle of a linear in ramp is 1', () => {
    expect(gainAt(envelope(2, ramp('in', 'linear')), 2_000_000)).toBe(1);
  });

  it('is 0 with level 0 whatever the ramps', () => {
    expect(gainAt(envelope(0, ramp('in', 'linear')), 3_000_000)).toBe(0);
  });

  it('multiplies two ramps over the same interval: a fade and a crossfade at the middle give 0.5 × √½', () => {
    const both = envelope(1, ramp('in', 'linear'), ramp('in', 'equal-power'));

    expect(gainAt(both, 2_000_000)).toBeCloseTo(0.5 * Math.SQRT1_2, 12);
  });

  it('multiplies an in ramp and an out ramp that overlap', () => {
    const both = envelope(
      1,
      ramp('in', 'linear', 0, 4_000_000),
      ramp('out', 'linear', 2_000_000, 2_000_000),
    );

    // 0.75 × 0.5 at 3 000 000.
    expect(gainAt(both, 3_000_000)).toBeCloseTo(0.375, 12);
  });

  it('keeps the combined power of an equal-power crossfade at 1 within 1e-12', () => {
    const incoming = envelope(1, ramp('in', 'equal-power'));
    const outgoing = envelope(1, ramp('out', 'equal-power'));
    const off: number[] = [];

    for (let t = 900_000; t <= 3_100_000; t += 12_345) {
      const sum = gainAt(incoming, t) ** 2 + gainAt(outgoing, t) ** 2;
      if (Math.abs(sum - 1) > 1e-12) off.push(t);
    }

    expect(off).toEqual([]);
  });

  it('keeps linear in and out summing to 1 amplitude, which is not constant power', () => {
    const incoming = envelope(1, ramp('in', 'linear'));
    const outgoing = envelope(1, ramp('out', 'linear'));

    expect(gainAt(incoming, 2_000_000) + gainAt(outgoing, 2_000_000)).toBe(1);
    expect(gainAt(incoming, 2_000_000) ** 2 + gainAt(outgoing, 2_000_000) ** 2).toBe(0.5);
  });
});

describe('ramps beyond the safe range (G6)', () => {
  it('evaluates a ramp whose end lies beyond Number.MAX_SAFE_INTEGER by its start and length', () => {
    const long = envelope(1, ramp('out', 'linear', 10, Number.MAX_SAFE_INTEGER));

    expect(gainAt(long, 10)).toBe(1);
    expect(gainAt(long, Number.MAX_SAFE_INTEGER)).toBeCloseTo(0, 6);
    expect(gainAt(long, 5_000_000)).toBeCloseTo(1, 6);
  });

  it('does not change a deeply frozen envelope', () => {
    const frozen = deepFreeze(envelope(1.5, ramp('in', 'linear'), ramp('out', 'equal-power')));

    expect(gainAt(frozen, 2_000_000)).toBeCloseTo(1.5 * 0.5 * Math.SQRT1_2, 12);
  });
});
