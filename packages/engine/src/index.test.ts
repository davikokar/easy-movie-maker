import { describe, expect, it } from 'vitest';

import { PACKAGE_NAME, createFrameRenderer, startEngineWorker } from './index';
import type {
  EnginePort,
  FrameProblem,
  FrameRenderer,
  FrameRendererOptions,
  FrameRendererResult,
  FrameSource,
  RenderedFrame,
} from './index';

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

  it('exposes createFrameRenderer and the types of its options, answers, and problems (B1)', () => {
    const frameSource: FrameSource = { frame: () => Promise.resolve(undefined) };
    const options: FrameRendererOptions = { width: 0, height: 36, frameSource };
    const answer = (result: FrameRendererResult): FrameRenderer | undefined =>
      result.ok ? result.renderer : undefined;
    const kinds = (frame: RenderedFrame, problem: FrameProblem): string[] => [
      frame.status,
      problem.code,
    ];

    expect(typeof createFrameRenderer).toBe('function');
    expect(() => answer(createFrameRenderer(options))).toThrow(RangeError);
    expect(
      kinds(
        { status: 'context-lost' },
        { code: 'source-unavailable', severity: 'warning', assetId: 'a', reason: 'none' },
      ),
    ).toEqual(['context-lost', 'source-unavailable']);
  });
});
