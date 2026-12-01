import type { AssetId, Fingerprint, Micros, ResolvedMedia } from '@moviemaker/core';

export type FrameRequest =
  | {
      readonly kind: 'photo';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      /** The plan's own object, as received. */
      readonly media: ResolvedMedia;
      readonly maxSize: number;
    }
  | {
      readonly kind: 'video';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      readonly media: ResolvedMedia;
      readonly sourceTime: Micros;
      readonly maxSize: number;
    };

/** A photo frame is upright (EXIF applied); a video frame keeps its coded orientation (S2). */
export type SourceFrame = VideoFrame | ImageBitmap;

/** The engine's own input, implemented by `media` (Phase 3) and wired in the worker (S1, S4). */
export interface FrameSource {
  /** Resolves to a frame the engine then owns and closes, or `undefined` when there is none (S3). */
  frame(request: FrameRequest): Promise<SourceFrame | undefined>;
}

export interface FrameSize {
  readonly width: number;
  readonly height: number;
}

/** Told apart by property, never by `instanceof`: Node has neither class (S2). */
export function frameSize(frame: SourceFrame): FrameSize {
  return 'displayWidth' in frame
    ? { width: frame.displayWidth, height: frame.displayHeight }
    : { width: frame.width, height: frame.height };
}
