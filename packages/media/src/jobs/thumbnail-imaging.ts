import type { Rotation } from '@moviemaker/core';

import type { MediaFrame } from '../frame-source';

export const THUMBNAIL_JPEG_QUALITY = 0.8;

export interface ThumbnailSurface {
  readonly width: number;
  readonly height: number;
  encodeJpeg(): Promise<Uint8Array>;
}

/** The browser's canvas, replaced by a fake in Node tests. */
export interface ThumbnailImaging {
  /** Draws `frame` turned clockwise by `rotation` into `width` × `height`; the caller still owns `frame`. */
  draw(frame: MediaFrame, width: number, height: number, rotation: Rotation): ThumbnailSurface;
}

export interface Size {
  readonly width: number;
  readonly height: number;
}

export function frameSize(frame: MediaFrame): Size {
  if ('displayWidth' in frame) return { width: frame.displayWidth, height: frame.displayHeight };
  return { width: frame.width, height: frame.height };
}

/** The upright size whose longer side is `side`, or the frame's own if smaller. */
export function thumbnailSize(frame: Size, rotation: Rotation, side: number): Size {
  const turned = rotation === 90 || rotation === 270;
  const upright = turned ? { width: frame.height, height: frame.width } : frame;
  const scale = Math.min(1, side / Math.max(upright.width, upright.height));
  return {
    width: Math.max(1, Math.round(upright.width * scale)),
    height: Math.max(1, Math.round(upright.height * scale)),
  };
}

export const browserThumbnailImaging: ThumbnailImaging = {
  draw(frame, width, height, rotation) {
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The canvas has no 2D context');
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    const turned = rotation === 90 || rotation === 270;
    const drawWidth = turned ? height : width;
    const drawHeight = turned ? width : height;
    context.translate(width / 2, height / 2);
    // A positive canvas angle turns clockwise.
    context.rotate((rotation * Math.PI) / 180);
    context.drawImage(frame, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);
    return {
      width,
      height,
      async encodeJpeg() {
        const blob = await canvas.convertToBlob({
          type: 'image/jpeg',
          quality: THUMBNAIL_JPEG_QUALITY,
        });
        return new Uint8Array(await blob.arrayBuffer());
      },
    };
  },
};
