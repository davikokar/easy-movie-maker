import { describe, expect, it } from 'vitest';

import {
  CURRENT_SCHEMA_VERSION,
  PACKAGE_NAME,
  asAssetId,
  asClipId,
  effectiveDuration,
  frameTime,
  minimumClipDuration,
  minimumDurationViolations,
  parseProjectFile,
  sequenceTiming,
  serializeProject,
  toSourceTime,
  validateProject,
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

  it('exposes the project file functions, the ID casts, and schema version 1', () => {
    const functions = [parseProjectFile, serializeProject, validateProject, asAssetId, asClipId];

    expect(functions.map((fn) => typeof fn)).toEqual(Array<string>(5).fill('function'));
    expect(CURRENT_SCHEMA_VERSION).toBe(1);
  });
});
