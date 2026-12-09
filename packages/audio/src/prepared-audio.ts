import type { Fingerprint } from '@moviemaker/core';

/** The mix's rate and channels; prepared audio is already in them (architecture §10.4). */
export const MIX_SAMPLE_RATE = 48_000;
export const MIX_CHANNELS = 2;

export type PreparedAudioFailureCode = 'not-prepared' | 'invalid' | 'aborted' | 'io-error';
export interface PreparedAudioFailure {
  readonly code: PreparedAudioFailureCode;
  readonly message: string; // for logs, never UI text
}
export type PreparedAudioResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: PreparedAudioFailure };

/** One asset's whole audio track at speed 1, 48 kHz stereo; frame n is source time n / 48 000 s. */
export interface PreparedAudio {
  readonly sampleRate: typeof MIX_SAMPLE_RATE;
  readonly channels: typeof MIX_CHANNELS;
  readonly frames: number;
  /** Fills `into` (left, right, left, …) from frame `start`; frames at or past `frames` are 0.
   *  Resolves how many frames came from the file. `into.length` is even. */
  read(
    start: number,
    into: Float32Array,
    options?: { readonly signal?: AbortSignal },
  ): Promise<PreparedAudioResult<number>>;
  /** Idempotent; a read after it throws. */
  close(): void;
}
/** Declared here, implemented by `media`, connected by the app (architecture §3). */
export interface PreparedAudioSource {
  /** `not-prepared` when no prepared file exists: the app submits the preparation job. */
  open(
    fingerprint: Fingerprint,
    options?: { readonly signal?: AbortSignal },
  ): Promise<PreparedAudioResult<PreparedAudio>>;
}
