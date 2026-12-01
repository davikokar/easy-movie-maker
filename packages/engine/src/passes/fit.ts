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

/** F1 to F3: `fit` shows the whole picture, `fill` covers the output and crops around the centre. */
export function fitPlacement(
  fit: MediaFit,
  width: number,
  height: number,
  outputWidth: number,
  outputHeight: number,
): FitPlacement {
  const scale =
    fit === 'fit'
      ? Math.min(outputWidth / width, outputHeight / height)
      : Math.max(outputWidth / width, outputHeight / height);

  if (fit === 'fill') {
    const visibleWidth = Math.min(width, outputWidth / scale);
    const visibleHeight = Math.min(height, outputHeight / scale);
    return {
      destination: { left: 0, top: 0, width: outputWidth, height: outputHeight },
      source: {
        left: (width - visibleWidth) / 2,
        top: (height - visibleHeight) / 2,
        width: visibleWidth,
        height: visibleHeight,
      },
    };
  }

  const drawnWidth = Math.min(outputWidth, Math.max(1, Math.round(width * scale)));
  const drawnHeight = Math.min(outputHeight, Math.max(1, Math.round(height * scale)));
  return {
    destination: {
      left: Math.floor((outputWidth - drawnWidth) / 2),
      top: Math.floor((outputHeight - drawnHeight) / 2),
      width: drawnWidth,
      height: drawnHeight,
    },
    source: { left: 0, top: 0, width, height },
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
): { readonly destination: TargetRect; readonly matrix: ImageMatrix } {
  const { destination, source } = fitPlacement(fit, width, height, outputWidth, outputHeight);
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
