import type { MediaFit } from '@moviemaker/core';
import type { ImageMatrix, TargetRect } from '../backend/index';

/** A rectangle with the origin at the top left, y downward. */
export interface TopDownRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface FitPlacement {
  /** Whole output pixels. */
  readonly destination: TopDownRect;
  /** The visible part of the oriented picture, in its pixels, in floating point. */
  readonly source: TopDownRect;
}

// A region of the picture's proportions, up to the rounding of the Pan & Zoom rectangles that made it.
const hasPictureProportions = (region: TopDownRect, width: number, height: number): boolean =>
  Math.abs(region.width * height - region.height * width) <= 1e-9 * width * height;

/**
 * `fit` shows the whole picture, `fill` covers the output and crops around the centre. With a `region`, the region
 * of the picture takes the picture's place; `fit` keeps the picture's destination when the region has its
 * proportions, so the bars do not move.
 */
export function fitPlacement(
  fit: MediaFit,
  width: number,
  height: number,
  outputWidth: number,
  outputHeight: number,
  region?: TopDownRect,
): FitPlacement {
  const area = region ?? { left: 0, top: 0, width, height };

  if (fit === 'fill') {
    const scale = Math.max(outputWidth / area.width, outputHeight / area.height);
    const visibleWidth = Math.min(area.width, outputWidth / scale);
    const visibleHeight = Math.min(area.height, outputHeight / scale);
    return {
      destination: { left: 0, top: 0, width: outputWidth, height: outputHeight },
      source: {
        left: area.left + (area.width - visibleWidth) / 2,
        top: area.top + (area.height - visibleHeight) / 2,
        width: visibleWidth,
        height: visibleHeight,
      },
    };
  }

  const measured =
    region === undefined || hasPictureProportions(region, width, height)
      ? { width, height }
      : region;
  const scale = Math.min(outputWidth / measured.width, outputHeight / measured.height);
  const drawnWidth = Math.min(outputWidth, Math.max(1, Math.round(measured.width * scale)));
  const drawnHeight = Math.min(outputHeight, Math.max(1, Math.round(measured.height * scale)));
  return {
    destination: {
      left: Math.floor((outputWidth - drawnWidth) / 2),
      top: Math.floor((outputHeight - drawnHeight) / 2),
      width: drawnWidth,
      height: drawnHeight,
    },
    source: area,
  };
}

/**
 * The placement as one backend draw of a target of this size onto an output (rows bottom up in both), so a draw
 * with this matrix copies the visible part of the picture to the destination.
 */
export function fitDraw(
  fit: MediaFit,
  width: number,
  height: number,
  outputWidth: number,
  outputHeight: number,
  region?: TopDownRect,
): { readonly destination: TargetRect; readonly matrix: ImageMatrix } {
  const { destination, source } = fitPlacement(
    fit,
    width,
    height,
    outputWidth,
    outputHeight,
    region,
  );
  return {
    destination: {
      x: destination.left,
      y: outputHeight - destination.top - destination.height,
      width: destination.width,
      height: destination.height,
    },
    matrix: [
      source.width / width,
      0,
      0,
      source.height / height,
      source.left / width,
      1 - (source.top + source.height) / height,
    ],
  };
}
