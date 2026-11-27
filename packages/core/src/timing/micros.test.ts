import { describe, expect, it } from 'vitest';

import { TimingError } from './errors';
import {
  assertNonNegativeSafeInteger,
  assertWithinSafeRange,
  isMicros,
  roundHalfUp,
} from './micros';

describe('isMicros', () => {
  it.each([
    ['0', 0],
    ['1', 1],
    ['−0', -0],
    ['Number.MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER],
  ])('accepts %s', (_label, value) => {
    const accepted = isMicros(value);

    expect(accepted).toBe(true);
  });

  it.each([
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['−Infinity', Number.NEGATIVE_INFINITY],
    ['2^53', 2 ** 53],
    ['−1', -1],
    ['−2^53', -(2 ** 53)],
    ['the string "1"', '1'],
    ['true', true],
    ['null', null],
    ['undefined', undefined],
    ['the bigint 1n', 1n],
    ['an object', {}],
  ])('rejects %s', (_label, value) => {
    const accepted = isMicros(value);

    expect(accepted).toBe(false);
  });

  it('agrees with assertNonNegativeSafeInteger on every number (R6 in one place)', () => {
    const values = [
      0,
      -0,
      1,
      1.5,
      -1,
      -1.5,
      2 ** 53,
      -(2 ** 53),
      Number.MAX_SAFE_INTEGER,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ];
    const disagreeing = values.filter((value) => {
      let throws = false;
      try {
        assertNonNegativeSafeInteger(value, 'value');
      } catch {
        throws = true;
      }
      return throws === isMicros(value);
    });

    expect(disagreeing).toEqual([]);
  });
});

describe('assertNonNegativeSafeInteger', () => {
  it('accepts 0, Number.MAX_SAFE_INTEGER and -0', () => {
    const run = (): void => {
      assertNonNegativeSafeInteger(0, 'value');
      assertNonNegativeSafeInteger(Number.MAX_SAFE_INTEGER, 'value');
      assertNonNegativeSafeInteger(-0, 'value');
    };

    expect(run).not.toThrow();
  });

  it.each([
    ['a fraction', 1.5, 'not-integer'],
    ['NaN', Number.NaN, 'not-integer'],
    ['Infinity', Number.POSITIVE_INFINITY, 'not-integer'],
    ['2^53', 2 ** 53, 'unsafe-integer'],
    ['−1', -1, 'negative'],
  ] as const)('rejects %s with %s', (_label, value, code) => {
    const run = (): void => assertNonNegativeSafeInteger(value, 'value');

    expect(run).toThrow(expect.objectContaining({ code }));
  });

  it.each([
    ['−2^53', -(2 ** 53), 'unsafe-integer'],
    ['−Infinity', Number.NEGATIVE_INFINITY, 'not-integer'],
    ['−1.5', -1.5, 'not-integer'],
  ] as const)('checks integer, then safe range, then sign: %s is %s', (_label, value, code) => {
    const run = (): void => assertNonNegativeSafeInteger(value, 'value');

    expect(run).toThrow(expect.objectContaining({ code }));
  });

  it('throws a TimingError, a RangeError, that names the value', () => {
    let caught: unknown;

    try {
      assertNonNegativeSafeInteger(-5, 'clipStart');
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(TimingError);
    expect(caught).toBeInstanceOf(RangeError);
    expect(caught).toHaveProperty('name', 'TimingError');
    expect(caught).toHaveProperty('message', 'clipStart must not be negative, got -5');
  });
});

describe('assertWithinSafeRange', () => {
  it('accepts Number.MAX_SAFE_INTEGER', () => {
    const run = (): void => assertWithinSafeRange(Number.MAX_SAFE_INTEGER, 'value');

    expect(run).not.toThrow();
  });

  it.each([2 ** 53, Number.POSITIVE_INFINITY])('rejects %s as unsafe-integer', (value) => {
    const run = (): void => assertWithinSafeRange(value, 'value');

    expect(run).toThrow(expect.objectContaining({ code: 'unsafe-integer' }));
  });
});

describe('roundHalfUp', () => {
  it.each([
    [0.5, 1],
    [1.5, 2],
    [2.5, 3],
    [2.4999999999999996, 2],
    [0.49999999999999994, 0],
    [2 ** 51 + 0.5, 2 ** 51 + 1],
  ])('rounds %s to %s', (value, expected) => {
    const rounded = roundHalfUp(value);

    expect(rounded).toBe(expected);
  });

  it('returns 0 and not -0 for -0', () => {
    const rounded = roundHalfUp(-0);

    expect(Object.is(rounded, 0)).toBe(true);
  });

  it('leaves an integer unchanged', () => {
    const rounded = roundHalfUp(Number.MAX_SAFE_INTEGER);

    expect(rounded).toBe(Number.MAX_SAFE_INTEGER);
  });
});
