import type {
  ClipLayer,
  EditPlan,
  Micros,
  PhotoLayer,
  PresetSlot,
  VisualSegment,
} from '@moviemaker/core';
import type { BackendTarget, ProgramError, RenderBackend, Rgba } from '../backend/index';
import { isKnownPreset } from '../catalog/index';
import {
  afterTransition,
  beforeFit,
  beforeTransition,
  composeOrientation,
  fitDraw,
  orientedSize,
  panZoomRegion,
  progress,
  rotationOrientation,
  runShaderPass,
  uploadToTargetMatrix,
} from '../passes/index';
import type { Orientation, TopDownRect } from '../passes/index';
import { PRESET_PROGRAMS } from '../presets/index';
import type { SourceLayer, SourceSet, SourceTextures } from '../source/index';
import { createProgramCache } from './programs';
import type { ProgramCache } from './programs';
import { createTargetPool } from './target-pool';
import type { TargetPool } from './target-pool';

/** The output the engine draws into: its backend, its size, the pool of intermediate targets, and the preset programs. */
export interface RenderTarget {
  readonly backend: RenderBackend;
  readonly pool: TargetPool;
  readonly programs: ProgramCache;
  readonly width: number;
  readonly height: number;
  resize(width: number, height: number): void;
}

/** `onProgramFailed` is called once per preset whose program fails to compile or link, until the programs are forgotten. */
export function createRenderTarget(
  backend: RenderBackend,
  width: number,
  height: number,
  onProgramFailed: (presetId: string, error: ProgramError) => void = () => undefined,
): RenderTarget {
  const pool = createTargetPool(backend);
  const programs = createProgramCache(backend, onProgramFailed);
  let size = { width, height };
  const apply = () => {
    backend.setCanvasSize(size.width, size.height);
    pool.keepOnly(size.width, size.height);
  };
  apply();
  return {
    backend,
    pool,
    programs,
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

/** The segment shown at `t`. */
const segmentAt = (plan: EditPlan, t: Micros): VisualSegment | undefined =>
  plan.visual.find((segment) => segment.start <= t && t < segment.end);

export type RenderResult =
  { readonly status: 'drawn'; readonly pixels?: Uint8Array } | { readonly status: 'context-lost' };

/** A preset the frame drew without: unknown to the engine in that slot, or with an invalid rectangle. */
export interface PresetUnavailable {
  readonly presetId: string;
  readonly slot: Extract<PresetSlot, 'transition' | 'pan-zoom'>;
  readonly reason: 'unknown' | 'invalid';
}

export interface RenderOptions {
  /** X1: reads the final target back, RGBA rows top to bottom, before presenting it. */
  readonly capture?: boolean;
  /** Called for every such preset in every frame that draws it; the caller decides how often to tell anyone. */
  readonly onPresetUnavailable?: (preset: PresetUnavailable) => void;
}

// A plan can come from another catalog, so the engine's own catalog and programs decide.
const isShaderTransition = (presetId: string): boolean =>
  isKnownPreset(presetId, 'transition') &&
  Object.hasOwn(PRESET_PROGRAMS, presetId) &&
  PRESET_PROGRAMS[presetId]?.kind === 'shader';

interface LayerContext {
  readonly backend: RenderBackend;
  readonly loaded: SourceSet;
  readonly bars: Rgba;
  acquire(width: number, height: number): BackendTarget;
  report(preset: PresetUnavailable): void;
}

// The part of the picture Pan & Zoom shows at `t`; none without one or when it cannot apply.
function photoRegion(
  layer: PhotoLayer,
  t: Micros,
  picture: BackendTarget,
  report: (preset: PresetUnavailable) => void,
): TopDownRect | undefined {
  const { panZoom } = layer;
  if (panZoom === undefined) return undefined;
  const outcome = panZoomRegion(layer, t, picture);
  if (outcome.status === 'unavailable') {
    report({ presetId: panZoom.presetId, slot: 'pan-zoom', reason: outcome.reason });
  }
  return outcome.status === 'applied' ? outcome.region : undefined;
}

// Draws one clip layer into `into`: orientation, Pan & Zoom, and fit over the bars; a missing layer is the bars.
function drawLayer(
  context: LayerContext,
  layer: ClipLayer | undefined,
  t: Micros,
  into: BackendTarget,
): void {
  const { backend, loaded, bars } = context;
  const texture = isSourceLayer(layer) ? loaded.textureOf(layer) : undefined;
  if (!isSourceLayer(layer) || texture === undefined) {
    backend.clear(into, layer?.kind === 'text' ? parseColor(layer.background) : bars);
    return;
  }
  const orientation = layerOrientation(layer);
  const size = orientedSize(orientation, texture.width, texture.height);
  const oriented = context.acquire(size.width, size.height);
  backend.draw(oriented, {
    image: texture,
    destination: { x: 0, y: 0, width: size.width, height: size.height },
    matrix: uploadToTargetMatrix(orientation),
    filter: 'nearest',
    blend: false,
  });
  const ready = beforeFit(oriented);
  const region = layer.kind === 'photo' ? photoRegion(layer, t, ready, context.report) : undefined;
  backend.clear(into, bars);
  backend.draw(into, {
    image: ready,
    ...fitDraw(layer.fit, ready.width, ready.height, into.width, into.height, region),
    filter: 'linear',
    blend: true,
  });
}

type Transition = NonNullable<VisualSegment['transition']>;

// The layer a transition fades out of; none for the project background.
const outgoingLayerOf = (transition: Transition): ClipLayer | undefined =>
  transition.outgoing.kind === 'background' ? undefined : transition.outgoing;

/**
 * Draws the frame at `t` into the output (architecture 8.1); in a transition segment both layers are drawn at `t` from
 * their own timing and composited, and a transition the engine cannot draw is a cut to the incoming layer.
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
  const segment = segmentAt(plan, t);
  const layer = segment?.layer;
  const transition = segment?.transition;
  const transitionPresetId = transition?.preset.id;
  const isKnownTransition =
    transitionPresetId !== undefined && isShaderTransition(transitionPresetId);
  const outgoing =
    transition !== undefined && isKnownTransition ? outgoingLayerOf(transition) : undefined;
  // A layer on both sides is requested once.
  const wanted = [...new Set([layer, outgoing])].filter(isSourceLayer);
  const loaded = await sources.load(wanted, t);
  if (loaded === undefined) return { status: 'context-lost' };

  const acquired: BackendTarget[] = [];
  const acquire = (acquireWidth: number, acquireHeight: number) => {
    const acquiredTarget = pool.acquire(acquireWidth, acquireHeight);
    acquired.push(acquiredTarget);
    return acquiredTarget;
  };
  const report = (preset: PresetUnavailable) => options.onPresetUnavailable?.(preset);
  try {
    if (transitionPresetId !== undefined && !isKnownTransition) {
      report({ presetId: transitionPresetId, slot: 'transition', reason: 'unknown' });
    }
    const program =
      transitionPresetId !== undefined && isKnownTransition
        ? target.programs.get(transitionPresetId)
        : undefined;
    const output = acquire(width, height);
    const context: LayerContext = { backend, loaded, bars: backgroundColor(plan), acquire, report };
    let final: BackendTarget;
    if (transition !== undefined && program !== undefined) {
      const incomingPicture = acquire(width, height);
      const outgoingPicture = acquire(width, height);
      drawLayer(context, layer, t, incomingPicture);
      drawLayer(context, outgoing, t, outgoingPicture);
      runShaderPass(backend, {
        program,
        from: beforeTransition(outgoingPicture),
        to: beforeTransition(incomingPicture),
        output,
        progress: progress(t, transition.start, transition.end),
      });
      final = afterTransition(output);
    } else {
      drawLayer(context, layer, t, output);
      final = afterTransition(beforeTransition(output));
    }
    const pixels = options.capture ? backend.readPixels(final) : undefined;
    backend.present(final);
    return pixels === undefined ? { status: 'drawn' } : { status: 'drawn', pixels };
  } finally {
    for (const acquiredTarget of acquired) pool.release(acquiredTarget);
    loaded.release();
    pool.endFrame();
  }
}
