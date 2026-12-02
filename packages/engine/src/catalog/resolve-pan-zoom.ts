import type { MediaFit, Rect } from '@moviemaker/core';

import { getPreset } from './catalog';
import type { Framing } from './types';

/** The largest centred rectangle of the canvas's proportions, in the picture's unit square. */
function fillFrame(picture: { width: number; height: number }, canvas: { w: number; h: number }) {
  const a = picture.width / picture.height / (canvas.w / canvas.h);
  if (a > 1) return { x: (1 - 1 / a) / 2, y: 0, width: 1 / a, height: 1 };
  return { x: 0, y: (1 - a) / 2, width: 1, height: a };
}

function frame(base: Rect, framing: Framing): Rect {
  const width = base.width * framing.scale;
  const height = base.height * framing.scale;
  const x = base.x + (base.width - width) * framing.anchorX;
  const y = base.y + (base.height - height) * framing.anchorY;
  return { x, y, width, height };
}

/** `picture` is the size drawn before fit: upright, then turned by the clip's rotation. */
export function resolvePanZoom(
  presetId: string,
  picture: { readonly width: number; readonly height: number },
  canvasAspect: { readonly w: number; readonly h: number },
  fit: MediaFit,
): { start: Rect; end: Rect } | undefined {
  const preset = getPreset(presetId);
  if (preset?.slot !== 'pan-zoom' || preset.framing === undefined) return undefined;
  const base =
    fit === 'fit' ? { x: 0, y: 0, width: 1, height: 1 } : fillFrame(picture, canvasAspect);
  return { start: frame(base, preset.framing.start), end: frame(base, preset.framing.end) };
}
