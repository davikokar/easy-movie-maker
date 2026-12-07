import type { Micros } from '@moviemaker/core';

/** A decoded frame with its presentation time, rounded to whole microseconds; the caller closes `frame`. */
export interface DecodedFrame {
  readonly frame: VideoFrame;
  readonly timestamp: Micros;
}

/** One decoder's run of frames in presentation order; calls other than `close` do not overlap. */
export interface FrameCursor {
  /** The next frame, or `undefined` at the end of the video or after `close`. */
  next(): Promise<DecodedFrame | undefined>;
  /** Releases the decoder; idempotent. A frame still being decoded is closed, not handed out. */
  close(): void;
}

/** The decoding calls of one video file's primary video track. Failures throw; `mapContainerError` types them. */
export interface VideoFrames {
  /** Whether a `VideoDecoder` can decode the track. */
  canDecode(): Promise<boolean>;
  /** The presentation time of the key frame at or before `time`, or `undefined` when none is. */
  keyTimeAtOrBefore(time: Micros): Promise<Micros | undefined>;
  /** Frames from the one containing `time`, decoded from its key frame; one cursor is one decoder. */
  cursor(time: Micros): FrameCursor;
  /** Cancels reads, so every cursor's next call then fails; idempotent. */
  dispose(): void;
}
