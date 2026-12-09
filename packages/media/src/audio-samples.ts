import type { Micros } from '@moviemaker/core';

/** One decoded run of audio frames; the planes are copies, so nothing here needs closing. */
export interface DecodedAudioChunk {
  /** Presentation time of the first frame, truncated to whole microseconds; negative for a declared priming. */
  readonly timestamp: Micros;
  readonly sampleRate: number;
  /** The channels the decoder gave; `planes` holds the first two of them. */
  readonly channels: number;
  readonly frames: number;
  /** One plane of `frames` 32-bit floats per channel, at most two. */
  readonly planes: readonly Float32Array[];
}

/**
 * The decoding calls of one file's primary audio track, one decoder and one run of chunks in
 * presentation order; calls other than `close` do not overlap. Failures throw; `mapContainerError` types them.
 */
export interface AudioSamples {
  /** Whether the file has an audio track. */
  hasAudio(): Promise<boolean>;
  /** The track's codec, for messages. */
  codec(): Promise<string>;
  /** Whether an `AudioDecoder` can decode the track. */
  canDecode(): Promise<boolean>;
  /** The end of the track's last sample. */
  duration(): Promise<Micros>;
  /** The next chunk, or `undefined` at the end of the track or after `close`; the decoder starts at the first call. */
  next(): Promise<DecodedAudioChunk | undefined>;
  /** Frees the decoder, disposes the input, and cancels its reads; idempotent. A chunk still being decoded is dropped. */
  close(): void;
}
