import { describe, expect, it } from 'vitest';

import {
  PACKAGE_NAME,
  effectiveDuration,
  frameTime,
  minimumClipDuration,
  minimumDurationViolations,
  sequenceTiming,
  toSourceTime,
} from './index';

describe('core entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/core');
  });

  it('runs without a DOM', () => {
    const hasDocument = typeof (globalThis as { document?: unknown }).document;

    expect(hasDocument).toBe('undefined');
  });

  it('exposes the timing functions', () => {
    const functions = [
      frameTime,
      effectiveDuration,
      toSourceTime,
      sequenceTiming,
      minimumClipDuration,
      minimumDurationViolations,
    ];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(6).fill('function'));
  });
});
