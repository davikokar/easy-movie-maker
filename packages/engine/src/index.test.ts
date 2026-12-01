import { describe, expect, it } from 'vitest';

import { PACKAGE_NAME, startEngineWorker } from './index';
import type { EnginePort, FrameSource } from './index';

describe('engine entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/engine');
  });

  it('exposes startEngineWorker, which an app calls from its worker file (W1)', () => {
    expect(typeof startEngineWorker).toBe('function');
  });

  it('accepts a frameSource option of the root-exported type (S4)', () => {
    const frameSource: FrameSource = { frame: () => Promise.resolve(undefined) };
    const port: EnginePort = { postMessage: () => undefined, addEventListener: () => undefined };

    expect(() => startEngineWorker(port, { frameSource })).not.toThrow();
  });
});
