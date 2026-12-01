import type { ClipLayer, EditPlan, Micros } from '@moviemaker/core';
import type { BackendTarget, RenderBackend, Rgba } from '../backend/index';
import {
  afterFit,
  beforeFit,
  composeOrientation,
  fitDraw,
  orientedSize,
  rotationOrientation,
  uploadToTargetMatrix,
} from '../passes/index';
import type { Orientation } from '../passes/index';
import type { SourceLayer, SourceTextures } from '../source/index';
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

/** F4: the colour of the empty frame, of a missing layer, and of the bars of `fit`. */
const backgroundColor = (plan: EditPlan): Rgba => BACKGROUND_COLORS[plan.canvas.background];

// `#rrggbb` (model M5); a malformed value is drawn black.
function parseColor(color: string): Rgba {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/.exec(color);
  if (match === null) return { red: 0, green: 0, blue: 0, alpha: 1 };
  const channel = (hex: string | undefined) => parseInt(hex ?? '0', 16) / 255;
  return { red: channel(match[1]), green: channel(match[2]), blue: channel(match[3]), alpha: 1 };
}

// O2: the source's correction first, then the clip's rotation; a photo arrives upright (S2).
function layerOrientation(layer: SourceLayer): Orientation {
  const rotation = rotationOrientation(layer.rotation);
  return layer.kind === 'photo'
    ? rotation
    : composeOrientation(rotationOrientation(layer.sourceRotation), rotation);
}

const isSourceLayer = (layer: ClipLayer | undefined): layer is SourceLayer =>
  layer !== undefined && (layer.kind === 'photo' || layer.kind === 'video');

/** R1: the layer shown at `t`; in a transition segment the incoming one, until 2.4. */
function layerAt(plan: EditPlan, t: Micros): ClipLayer | undefined {
  return plan.visual.find((segment) => segment.start <= t && t < segment.end)?.layer;
}

export type RenderResult =
  { readonly status: 'drawn'; readonly pixels?: Uint8Array } | { readonly status: 'context-lost' };

export interface RenderOptions {
  /** X1: reads the final target back, RGBA rows top to bottom, before presenting it. */
  readonly capture?: boolean;
}

/**
 * Draws the frame at `t` into the output (architecture 8.1): one clip layer through the orientation and fit passes
 * (8.3). Sources are requested before any target is taken, so nothing awaits while the frame holds GPU objects.
 */
export async function renderFrame(
  plan: EditPlan,
  t: Micros,
  target: RenderTarget,
  sources: SourceTextures,
  options: RenderOptions = {},
): Promise<RenderResult> {
  if (!Number.isSafeInteger(t) || t < 0) {
    throw new RangeError(`t must be a non-negative safe integer, got ${t}`);
  }
  const { backend, pool, width, height } = target;
  const layer = layerAt(plan, t);
  const loaded = await sources.load(isSourceLayer(layer) ? [layer] : [], t);
  if (loaded === undefined) return { status: 'context-lost' };

  const acquired: BackendTarget[] = [];
  const acquire = (acquireWidth: number, acquireHeight: number) => {
    const acquiredTarget = pool.acquire(acquireWidth, acquireHeight);
    acquired.push(acquiredTarget);
    return acquiredTarget;
  };
  try {
    const output = acquire(width, height);
    const bars = backgroundColor(plan);
    const texture = isSourceLayer(layer) ? loaded.textureOf(layer) : undefined;
    if (isSourceLayer(layer) && texture !== undefined) {
      const orientation = layerOrientation(layer);
      const size = orientedSize(orientation, texture.width, texture.height);
      const oriented = acquire(size.width, size.height);
      backend.draw(oriented, {
        image: texture,
        destination: { x: 0, y: 0, width: size.width, height: size.height },
        matrix: uploadToTargetMatrix(orientation),
        filter: 'nearest',
        blend: false,
      });
      const ready = beforeFit(oriented);
      backend.clear(output, bars);
      backend.draw(output, {
        image: ready,
        ...fitDraw(layer.fit, ready.width, ready.height, width, height),
        filter: 'linear',
        blend: true,
      });
    } else {
      backend.clear(output, layer?.kind === 'text' ? parseColor(layer.background) : bars);
    }
    const final = afterFit(output);
    const pixels = options.capture ? backend.readPixels(final) : undefined;
    backend.present(final);
    return pixels === undefined ? { status: 'drawn' } : { status: 'drawn', pixels };
  } finally {
    for (const acquiredTarget of acquired) pool.release(acquiredTarget);
    loaded.release();
    pool.endFrame();
  }
}
