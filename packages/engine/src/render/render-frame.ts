import type { EditPlan, Micros } from '@moviemaker/core';
import type { RenderBackend, Rgba } from '../backend/index';
import { createTargetPool } from './target-pool';
import type { TargetPool } from './target-pool';

/** The output the engine draws into: its backend, its size, and the pool of intermediate targets (B5). */
export interface RenderTarget {
  readonly backend: RenderBackend;
  readonly pool: TargetPool;
  readonly width: number;
  readonly height: number;
  resize(width: number, height: number): void;
}

export function createRenderTarget(
  backend: RenderBackend,
  width: number,
  height: number,
): RenderTarget {
  const pool = createTargetPool(backend);
  let size = { width, height };
  const apply = () => {
    backend.setCanvasSize(size.width, size.height);
    pool.keepOnly(size.width, size.height);
  };
  apply();
  return {
    backend,
    pool,
    get width() {
      return size.width;
    },
    get height() {
      return size.height;
    },
    resize(newWidth, newHeight) {
      size = { width: newWidth, height: newHeight };
      apply();
    },
  };
}

const BACKGROUND_COLORS: Readonly<Record<EditPlan['canvas']['background'], Rgba>> = {
  black: { red: 0, green: 0, blue: 0, alpha: 1 },
  white: { red: 1, green: 1, blue: 1, alpha: 1 },
};

/**
 * Draws the frame at `t` into the output (architecture 8.1). So far a frame is the project background: no clip layer
 * is drawn yet, and what a time outside `[0, duration)` shows is decided with the first layer pass.
 */
export async function renderFrame(plan: EditPlan, t: Micros, target: RenderTarget): Promise<void> {
  if (!Number.isSafeInteger(t) || t < 0) {
    throw new RangeError(`t must be a non-negative safe integer, got ${t}`);
  }
  const { backend, pool, width, height } = target;
  const pair = pool.acquirePair(width, height);
  try {
    backend.clear(pair.write, BACKGROUND_COLORS[plan.canvas.background]);
    backend.present(pair.write);
  } finally {
    pool.releasePair(pair);
  }
}
