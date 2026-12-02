import type { PanZoomLayer, Rect } from '@moviemaker/core';
import { isKnownPreset } from '../catalog/index';
import { PRESET_PROGRAMS } from '../presets/index';
import type { TopDownRect } from './fit';
import { progress } from './shader';

export type PanZoomOutcome =
  | { readonly status: 'none' }
  | { readonly status: 'applied'; readonly region: TopDownRect }
  | { readonly status: 'unavailable'; readonly reason: 'unknown' | 'invalid' };

// The check of the `setPanZoom` command, restated: a rectangle inside the picture's unit square.
const isInsideUnitSquare = (rect: Rect): boolean =>
  [rect.x, rect.y, rect.width, rect.height].every(Number.isFinite) &&
  rect.x >= 0 &&
  rect.y >= 0 &&
  rect.width > 0 &&
  rect.height > 0 &&
  rect.x + rect.width <= 1 &&
  rect.y + rect.height <= 1;

const mix = (from: number, to: number, amount: number): number => from + (to - from) * amount;

/**
 * The part of the oriented picture (`picture` pixels) that Pan & Zoom shows at `t`, for the fit step to draw in
 * place of the whole picture. A preset the engine does not know, or an invalid rectangle, shows the whole picture.
 */
export function panZoomRegion(
  layer: { readonly panZoom?: PanZoomLayer; readonly start: number; readonly end: number },
  t: number,
  picture: { readonly width: number; readonly height: number },
): PanZoomOutcome {
  const { panZoom } = layer;
  if (panZoom === undefined) return { status: 'none' };
  const program = Object.hasOwn(PRESET_PROGRAMS, panZoom.presetId)
    ? PRESET_PROGRAMS[panZoom.presetId]
    : undefined;
  if (!isKnownPreset(panZoom.presetId, 'pan-zoom') || program?.kind !== 'transform') {
    return { status: 'unavailable', reason: 'unknown' };
  }
  if (!isInsideUnitSquare(panZoom.from) || !isInsideUnitSquare(panZoom.to)) {
    return { status: 'unavailable', reason: 'invalid' };
  }

  // The only easing is linear.
  const amount = progress(t, layer.start, layer.end);
  const { from, to } = panZoom;
  const { width, height } = picture;
  const left = Math.min(width, mix(from.x, to.x, amount) * width);
  const top = Math.min(height, mix(from.y, to.y, amount) * height);
  return {
    status: 'applied',
    region: {
      left,
      top,
      width: Math.min(mix(from.width, to.width, amount) * width, width - left),
      height: Math.min(mix(from.height, to.height, amount) * height, height - top),
    },
  };
}
