import { describe, expect, it } from 'vitest';

import { PACKAGE_NAME, startEngineWorker } from './index';

describe('engine entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/engine');
  });

  it('exposes startEngineWorker, which an app calls from its worker file (W1)', () => {
    expect(typeof startEngineWorker).toBe('function');
  });
});
