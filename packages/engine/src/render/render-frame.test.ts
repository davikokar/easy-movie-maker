import type { EditPlan } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import type { BackendTarget, RenderBackend, Rgba } from '../backend/index';
import { createRenderTarget, renderFrame } from './index';

type Call =
  | { call: 'create'; target: BackendTarget }
  | { call: 'delete'; target: BackendTarget }
  | { call: 'clear'; target: BackendTarget; color: Rgba }
  | { call: 'present'; target: BackendTarget }
  | { call: 'canvas-size'; width: number; height: number };

// A backend that records every call and can be told to throw from one of them.
const makeBackend = (failOn?: 'clear' | 'present' | 'second-create') => {
  const calls: Call[] = [];
  const backend: RenderBackend = {
    limits: { maxTextureSize: 4096, maxViewportWidth: 4096, maxViewportHeight: 4096 },
    renderer: 'fake',
    createTarget(width, height) {
      if (failOn === 'second-create' && calls.some((entry) => entry.call === 'create')) {
        throw new Error('out of memory');
      }
      const target = { width, height };
      calls.push({ call: 'create', target });
      return target;
    },
    deleteTarget: (target) => void calls.push({ call: 'delete', target }),
    clear(target, color) {
      if (failOn === 'clear') throw new Error('clear failed');
      calls.push({ call: 'clear', target, color });
    },
    present(target) {
      if (failOn === 'present') throw new Error('present failed');
      calls.push({ call: 'present', target });
    },
    setCanvasSize: (width, height) => void calls.push({ call: 'canvas-size', width, height }),
    isContextLost: () => false,
    onContextLost: () => undefined,
    onContextRestored: () => undefined,
    loseContext: () => false,
    restoreContext: () => undefined,
  };
  return { backend, calls };
};

const planWith = (background: 'black' | 'white'): EditPlan => ({
  mode: 'preview',
  duration: 0,
  canvas: { aspect: { w: 16, h: 9 }, background },
  visual: [],
  audio: [],
  diagnostics: [],
});

describe('renderFrame (B4)', () => {
  it.each([
    ['black', { red: 0, green: 0, blue: 0, alpha: 1 }],
    ['white', { red: 1, green: 1, blue: 1, alpha: 1 }],
  ] as const)(
    'clears a pooled target to the %s background and then presents it',
    async (background, color) => {
      const { backend, calls } = makeBackend();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(planWith(background), 0, target);

      const created = calls.flatMap((entry) => (entry.call === 'create' ? [entry.target] : []));
      const cleared = calls.flatMap((entry) => (entry.call === 'clear' ? [entry] : []));
      const presented = calls.flatMap((entry) => (entry.call === 'present' ? [entry] : []));
      expect(cleared).toHaveLength(1);
      expect(cleared[0]?.color).toEqual(color);
      expect(created).toContain(cleared[0]?.target);
      expect(presented.map((entry) => entry.target)).toEqual([cleared[0]?.target]);
      expect(calls.indexOf(cleared[0]!)).toBeLessThan(calls.indexOf(presented[0]!));
    },
  );

  it('releases the targets it acquired and keeps them for the next frame', async () => {
    const { backend, calls } = makeBackend();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planWith('black'), 0, target);
    await renderFrame(planWith('black'), 1_000_000, target);

    expect(target.pool.handedOut).toBe(0);
    expect(target.pool.count).toBe(2);
    expect(calls.filter((entry) => entry.call === 'create')).toHaveLength(2);
  });

  it.each(['clear', 'present', 'second-create'] as const)(
    'releases every target and rejects with the error when the backend throws in %s',
    async (failOn) => {
      const { backend } = makeBackend(failOn);
      const target = createRenderTarget(backend, 640, 360);

      await expect(renderFrame(planWith('black'), 0, target)).rejects.toThrow(/failed|memory/);

      expect(target.pool.handedOut).toBe(0);
    },
  );

  it.each([
    ['negative', -1],
    ['fractional', 0.5],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['unsafe', 2 ** 53],
  ])('rejects a %s time without a backend call', async (_label, t) => {
    const { backend, calls } = makeBackend();
    const target = createRenderTarget(backend, 640, 360);
    calls.length = 0;

    await expect(renderFrame(planWith('black'), t, target)).rejects.toThrow(RangeError);

    expect(calls).toEqual([]);
  });

  it('draws the background for any valid time, also beyond the duration', async () => {
    const { backend, calls } = makeBackend();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planWith('white'), 9_000_000, target);

    expect(calls.filter((entry) => entry.call === 'present')).toHaveLength(1);
  });
});

describe('the render target (B5)', () => {
  it('sets the canvas to its size when it is created', () => {
    const { backend, calls } = makeBackend();

    const target = createRenderTarget(backend, 640, 360);

    expect([target.width, target.height]).toEqual([640, 360]);
    expect(calls).toEqual([{ call: 'canvas-size', width: 640, height: 360 }]);
  });

  it('changes size only through resize, which resizes the canvas and drops the pooled targets of the old size', async () => {
    const { backend, calls } = makeBackend();
    const target = createRenderTarget(backend, 640, 360);
    await renderFrame(planWith('black'), 0, target);

    target.resize(320, 180);
    await renderFrame(planWith('black'), 0, target);

    expect([target.width, target.height]).toEqual([320, 180]);
    expect(calls.filter((entry) => entry.call === 'delete')).toHaveLength(2);
    expect(calls).toContainEqual({ call: 'canvas-size', width: 320, height: 180 });
    expect(calls.flatMap((entry) => (entry.call === 'create' ? [entry.target] : []))).toEqual([
      { width: 640, height: 360 },
      { width: 640, height: 360 },
      { width: 320, height: 180 },
      { width: 320, height: 180 },
    ]);
  });
});
