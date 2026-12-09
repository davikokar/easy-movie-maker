import type { Fingerprint } from '@moviemaker/core';
import type { AppPaths, MediaAccess, MediaReader, PlatformFailure } from '@moviemaker/platform';

import { defaultLockManager } from '../jobs/locks';
import type { LockManagerProvider } from '../jobs/locks';
import { acquirePreparedAudioReadLock, preparedAudioEntryName } from '../jobs/prepared-audio-cache';
import {
  PCM1_BYTES_PER_FRAME,
  PCM1_CHANNELS,
  PCM1_HEADER_BYTES,
  PCM1_SAMPLE_RATE,
  decodePcm1Samples,
  parsePcm1Header,
} from './pcm-format';

export type MediaPreparedAudioFailureCode = 'not-prepared' | 'invalid' | 'aborted' | 'io-error';

export interface MediaPreparedAudioFailure {
  readonly code: MediaPreparedAudioFailureCode;
  /** For logs, never UI text. */
  readonly message: string;
}

export type MediaPreparedAudioResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MediaPreparedAudioFailure };

/** One asset's whole audio track at speed 1, 48 kHz stereo; frame n is source time n / 48 000 s. */
export interface MediaPreparedAudio {
  readonly sampleRate: typeof PCM1_SAMPLE_RATE;
  readonly channels: typeof PCM1_CHANNELS;
  readonly frames: number;
  /** Fills `into` (left, right, left, …) from frame `start`; frames at or past `frames` are 0.
   *  Resolves how many frames came from the file. `into.length` is even. */
  read(
    start: number,
    into: Float32Array,
    options?: { readonly signal?: AbortSignal },
  ): Promise<MediaPreparedAudioResult<number>>;
  /** Idempotent; a read after it throws. */
  close(): void;
}

export interface MediaPreparedAudioSource {
  /** `not-prepared` when no prepared file exists: the app submits the preparation job. */
  open(
    fingerprint: Fingerprint,
    options?: { readonly signal?: AbortSignal },
  ): Promise<MediaPreparedAudioResult<MediaPreparedAudio>>;
}

export interface PreparedAudioSourceOptions {
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
}

/** The options with the lock manager, which tests replace; the browser's is the default. */
export interface PreparedAudioSourceParts extends PreparedAudioSourceOptions {
  readonly locks: LockManagerProvider;
}

function failed<T>(
  code: MediaPreparedAudioFailureCode,
  message: string,
): MediaPreparedAudioResult<T> {
  return { ok: false, failure: { code, message } };
}

function fromPlatform<T>(failure: PlatformFailure): MediaPreparedAudioResult<T> {
  return failed(failure.code === 'aborted' ? 'aborted' : 'io-error', failure.message);
}

function createPreparedAudio(
  reader: MediaReader,
  frames: number,
  release: () => void,
): MediaPreparedAudio {
  let closed = false;
  return {
    sampleRate: PCM1_SAMPLE_RATE,
    channels: PCM1_CHANNELS,
    frames,

    async read(start, into, options) {
      if (closed) throw new Error('The prepared audio is closed');
      if (into.length % 2 !== 0) {
        throw new RangeError(`into holds ${into.length} samples, not a whole number of frames`);
      }
      if (!Number.isSafeInteger(start) || start < 0) {
        throw new RangeError(`start ${start} is not a non-negative safe integer`);
      }
      if (options?.signal?.aborted) return failed('aborted', 'Aborted before reading');

      const count = Math.min(into.length / 2, Math.max(0, frames - start));
      if (count > 0) {
        const from = PCM1_HEADER_BYTES + start * PCM1_BYTES_PER_FRAME;
        const read = await reader.read(from, from + count * PCM1_BYTES_PER_FRAME, options);
        if (!read.ok) return fromPlatform(read.failure);
        decodePcm1Samples(read.value, into.subarray(0, count * 2));
      }
      into.fill(0, count * 2);
      return { ok: true, value: count };
    },

    close() {
      if (closed) return;
      closed = true;
      reader.close();
      release();
    },
  };
}

async function openPrepared(
  parts: PreparedAudioSourceParts,
  fingerprint: Fingerprint,
  signal: AbortSignal | undefined,
): Promise<MediaPreparedAudioResult<MediaPreparedAudio>> {
  const named = preparedAudioEntryName(fingerprint);
  if (!named.ok) return failed('not-prepared', named.failure.message);
  if (signal?.aborted) return failed('aborted', 'Aborted before opening');

  const lock = await acquirePreparedAudioReadLock(parts.locks(), fingerprint, signal);
  let reader: MediaReader | undefined;
  let handedOn = false;
  try {
    if (signal?.aborted) return failed('aborted', 'Aborted before opening');
    const location = parts.appPaths.store('cache').location(named.value);
    const opened = await parts.access.open(location, { signal });
    if (!opened.ok) {
      return opened.failure.code === 'not-found'
        ? failed('not-prepared', opened.failure.message)
        : fromPlatform(opened.failure);
    }
    reader = opened.value;

    const { size } = reader;
    if (size < PCM1_HEADER_BYTES) {
      return failed('invalid', `The prepared file is ${size} bytes, shorter than its header`);
    }
    const head = await reader.read(0, PCM1_HEADER_BYTES, { signal });
    if (!head.ok) return fromPlatform(head.failure);
    const header = parsePcm1Header(head.value, size);
    if (!header.ok) return failed('invalid', `The prepared file's ${header.problem} is wrong`);

    handedOn = true;
    return { ok: true, value: createPreparedAudio(reader, header.frames, lock.release) };
  } finally {
    if (!handedOn) {
      reader?.close();
      lock.release();
    }
  }
}

/** `createPreparedAudioSource` over a supplied lock manager. */
export function createPreparedAudioSourceWith(
  parts: PreparedAudioSourceParts,
): MediaPreparedAudioSource {
  return { open: (fingerprint, options) => openPrepared(parts, fingerprint, options?.signal) };
}

/** Reads the whole-track files the preparation job stores; works on the page and in a worker. */
export function createPreparedAudioSource(
  options: PreparedAudioSourceOptions,
): MediaPreparedAudioSource {
  return createPreparedAudioSourceWith({ ...options, locks: defaultLockManager });
}
