import type { Fingerprint } from '@moviemaker/core';
import type { MediaAccess, MediaReader } from '@moviemaker/platform';

import type { AudioSamples, DecodedAudioChunk } from '../audio-samples';
import { mapContainerError } from '../container';
import { openAudioSamples } from '../mediabunny-input';
import { createTrackFormatGuard, toStereo } from '../prepared-audio/channels';
import type { TrackFormatProblem } from '../prepared-audio/channels';
import {
  PCM1_BYTES_PER_FRAME,
  PCM1_HEADER_BYTES,
  encodePcm1Header,
  encodePcm1Samples,
} from '../prepared-audio/pcm-format';
import {
  MAX_SAMPLE_RATE,
  MIN_SAMPLE_RATE,
  OUTPUT_SAMPLE_RATE,
  createResampler,
  resampledLength,
} from '../prepared-audio/resampler';
import { checkFingerprint } from './cache-area';
import type { CacheFailure, EntryWriter } from './cache-area';
import { jobAborted, jobFailure, stopIfAborted } from './job-failure';
import type { PreparedAudioCache } from './prepared-audio-cache';
import { JobFailure } from './scheduler';
import type { SubmitOptions } from './scheduler';

/** Provisional; Phase 9 stage 9.5 measures it on devices. */
export const PREPARED_AUDIO_JOB_TIMEOUT_MS = 600_000;

/** A decode that ends this many input frames short of the track's duration is padded with silence; one packet of AAC, MP3, Opus, or FLAC. */
export const MAX_AUDIO_SHORTFALL_FRAMES = 4_096;

/** A chunk starting this many input frames or fewer from where the frames placed so far end is taken as contiguous. */
export const CHUNK_TIMESTAMP_TOLERANCE_FRAMES = 1;

/** One second of output: the largest positioned write, 384 000 bytes. */
const BLOCK_FRAMES = OUTPUT_SAMPLE_RATE;

export interface PreparedAudioJobInput {
  /** Where the original is readable through `MediaAccess`. */
  readonly location: string;
  readonly fingerprint: Fingerprint;
}

export type PreparedAudioJobOutput =
  | {
      readonly audio: 'prepared';
      /** Readable through `MediaAccess`. */
      readonly location: string;
      readonly frames: number;
      readonly cached: boolean;
    }
  /** The file has no audio track; nothing is stored. */
  | { readonly audio: 'none' };

export interface PreparedAudioJobDeps {
  readonly access: MediaAccess;
  readonly cache: Pick<PreparedAudioCache, 'get' | 'begin'>;
}

/** The deps with the decoding seam, which tests replace. */
export interface PreparedAudioJobParts extends PreparedAudioJobDeps {
  readonly openAudioSamples: (reader: MediaReader, signal: AbortSignal | undefined) => AudioSamples;
}

export type PreparedAudioJob = Pick<
  SubmitOptions<PreparedAudioJobOutput>,
  'run' | 'key' | 'timeoutMs'
>;

function invalid(message: string): Error {
  return jobFailure('invalid-input', message);
}

function checkInput(input: PreparedAudioJobInput): void {
  if (typeof input.location !== 'string' || input.location === '') {
    throw invalid('The location is not a non-empty string');
  }
  const unfit = checkFingerprint(input.fingerprint);
  if (unfit) throw invalid(unfit.message);
}

/** One key per track, whatever the location or project asking. */
export function preparedAudioJobKey(input: PreparedAudioJobInput): string {
  return JSON.stringify(['prepared-audio', input.fingerprint]);
}

function cacheFailure(what: string, failure: CacheFailure): Error {
  return jobFailure('failed', `${what}: ${failure.code}: ${failure.message}`);
}

/** A thrown seam error is the file's failure, unless the job itself was stopped. */
function seamFailure(error: unknown, signal: AbortSignal): Error {
  if (signal.aborted) return jobAborted();
  if (error instanceof JobFailure) return error;
  const mapped = mapContainerError(error, signal);
  if (!mapped.ok) {
    return jobFailure('source-unavailable', `${mapped.failure.code}: ${mapped.failure.message}`);
  }
  return error instanceof Error ? error : new Error(String(error));
}

async function seamCall<T>(signal: AbortSignal, call: () => Promise<T>): Promise<T> {
  let value: T;
  try {
    value = await call();
  } catch (error) {
    throw seamFailure(error, signal);
  }
  stopIfAborted(signal);
  return value;
}

/** `round(micros × rate / 10^6)`, half up, for a non-negative `micros`, saturating at the largest safe integer. */
function framesOf(micros: number, rate: number): number {
  const frames = (2n * BigInt(micros) * BigInt(rate) + 1_000_000n) / 2_000_000n;
  return frames < BigInt(Number.MAX_SAFE_INTEGER) ? Number(frames) : Number.MAX_SAFE_INTEGER;
}

/** The input frame a timestamp falls on: the magnitude rounded half up, negative before time 0. */
function frameAt(micros: number, rate: number): number {
  return micros < 0 ? -framesOf(-micros, rate) : framesOf(micros, rate);
}

function checkTimestamp(chunk: DecodedAudioChunk): void {
  if (!Number.isSafeInteger(chunk.timestamp)) {
    throw jobFailure(
      'source-unavailable',
      `A chunk's timestamp, ${chunk.timestamp}, is not a whole number of microseconds`,
    );
  }
}

type Lengths =
  | { readonly ok: true; readonly inputFrames: number; readonly outputFrames: number }
  | { readonly ok: false; readonly message: string };

/** The input frames the track's duration gives and the 48 kHz frames they make. */
function lengthsOf(durationMicros: number, rate: number): Lengths {
  const inputFrames = framesOf(durationMicros, rate);
  if (inputFrames === Number.MAX_SAFE_INTEGER) {
    return { ok: false, message: 'The audio track is too long to prepare' };
  }
  const outputFrames = resampledLength(inputFrames, rate);
  if (outputFrames < 1) return { ok: false, message: 'The audio track has no frames' };
  if (!Number.isSafeInteger(PCM1_HEADER_BYTES + outputFrames * PCM1_BYTES_PER_FRAME)) {
    return { ok: false, message: 'The audio track is too long to prepare' };
  }
  return { ok: true, inputFrames, outputFrames };
}

function formatMessage(problem: TrackFormatProblem, chunk: DecodedAudioChunk): string {
  if (problem === 'no-channels') return 'The audio track has no channels';
  if (problem === 'rate-unsupported') {
    return `The sample rate ${chunk.sampleRate} is not an integer from ${MIN_SAMPLE_RATE} to ${MAX_SAMPLE_RATE} Hz`;
  }
  return 'The sample rate or channel count changed within the audio track';
}

interface PcmSink {
  writeHeader(): Promise<void>;
  /** Planar stereo; writes a block each time one second is gathered. */
  append(planes: readonly Float32Array[]): Promise<void>;
  /** Writes the block being gathered. */
  flush(): Promise<void>;
  /** Frames written so far. */
  written(): number;
}

/** Writes the samples after the header in positioned writes of at most one second. */
function createPcmSink(
  writer: EntryWriter,
  totalFrames: number,
  signal: AbortSignal,
  report: (fraction: number) => void,
): PcmSink {
  const left = new Float32Array(BLOCK_FRAMES);
  const right = new Float32Array(BLOCK_FRAMES);
  let filled = 0;
  let position = PCM1_HEADER_BYTES;
  let written = 0;

  async function put(at: number, bytes: Uint8Array): Promise<void> {
    const result = await writer.write(at, bytes);
    if (!result.ok) {
      stopIfAborted(signal);
      throw cacheFailure('The prepared audio could not be cached', result.failure);
    }
    stopIfAborted(signal);
  }

  async function flush(): Promise<void> {
    if (filled === 0) return;
    const bytes = encodePcm1Samples(left.subarray(0, filled), right.subarray(0, filled));
    const frames = filled;
    filled = 0;
    await put(position, bytes);
    position += bytes.length;
    written += frames;
    report(written / totalFrames);
  }

  return {
    writeHeader: () => put(0, encodePcm1Header(totalFrames)),
    async append(planes) {
      const [from, fromRight] = planes;
      if (from === undefined || fromRight === undefined)
        throw new Error('A block needs two planes');
      let offset = 0;
      while (offset < from.length) {
        const count = Math.min(BLOCK_FRAMES - filled, from.length - offset);
        left.set(from.subarray(offset, offset + count), filled);
        right.set(fromRight.subarray(offset, offset + count), filled);
        filled += count;
        offset += count;
        if (filled === BLOCK_FRAMES) await flush();
      }
    },
    flush,
    written: () => written,
  };
}

interface Feeder {
  feed(left: Float32Array, right: Float32Array): Promise<void>;
  feedSilence(frames: number): Promise<void>;
  /** The rest of the output, written. */
  finish(): Promise<void>;
}

/** Resamples what it is fed into `sink`, in slices that make at most about one second of output each. */
function createFeeder(rate: number, sink: PcmSink): Feeder {
  const resampler = createResampler(rate, 2);
  const slice = Math.min(rate, OUTPUT_SAMPLE_RATE);
  const silence = new Float32Array(slice);
  return {
    async feed(left, right) {
      for (let at = 0; at < left.length; at += slice) {
        await sink.append(
          resampler.push([left.subarray(at, at + slice), right.subarray(at, at + slice)]),
        );
      }
    },
    async feedSilence(frames) {
      for (let rest = frames; rest > 0; rest -= slice) {
        const part = silence.subarray(0, Math.min(rest, slice));
        await sink.append(resampler.push([part, part]));
      }
    },
    async finish() {
      await sink.append(resampler.finish());
      await sink.flush();
    },
  };
}

interface Attempt {
  writer: EntryWriter | undefined;
  committed: boolean;
}

async function prepare(
  parts: PreparedAudioJobParts,
  input: PreparedAudioJobInput,
  samples: AudioSamples,
  attempt: Attempt,
  signal: AbortSignal,
  report: (fraction: number) => void,
): Promise<PreparedAudioJobOutput> {
  if (!(await seamCall(signal, () => samples.hasAudio()))) {
    report(1);
    return { audio: 'none' };
  }
  if (!(await seamCall(signal, () => samples.canDecode()))) {
    const codec = await seamCall(signal, () => samples.codec());
    throw jobFailure('source-unavailable', `No decoder here can decode the audio codec ${codec}`);
  }
  const duration = await seamCall(signal, () => samples.duration());
  if (!Number.isSafeInteger(duration) || duration < 0) {
    throw jobFailure(
      'source-unavailable',
      `The audio track's duration, ${duration}, is not a safe integer of microseconds of at least 0`,
    );
  }

  // The decoder's own rate, which a codec such as HE-AAC makes twice the configured one, is known from the first chunk.
  let chunk = await seamCall(signal, () => samples.next());
  if (chunk === undefined)
    throw jobFailure('source-unavailable', 'The audio track decoded no samples');
  const guard = createTrackFormatGuard();
  const firstProblem = guard.check(chunk.sampleRate, chunk.channels);
  if (firstProblem) throw jobFailure('source-unavailable', formatMessage(firstProblem, chunk));
  checkTimestamp(chunk);
  const rate = chunk.sampleRate;
  const start = chunk.timestamp;
  const lengths = lengthsOf(duration, rate);
  if (!lengths.ok) throw jobFailure('source-unavailable', lengths.message);
  const { inputFrames, outputFrames } = lengths;

  const began = await parts.cache.begin(input.fingerprint, { signal });
  if (!began.ok) {
    stopIfAborted(signal);
    throw cacheFailure('The prepared audio could not be stored', began.failure);
  }
  const { value: writer } = began;
  attempt.writer = writer;
  stopIfAborted(signal);

  const sink = createPcmSink(writer, outputFrames, signal, report);
  const feeder = createFeeder(rate, sink);
  await sink.writeHeader();

  // Positions are input frames from source time 0; only [0, inputFrames) is written, in order and without a gap.
  // `end` is where the chunks seen so far end as placed, before 0 and past the duration included.
  let end = frameAt(start, rate);
  await feeder.feedSilence(Math.min(Math.max(end, 0), inputFrames));

  while (chunk !== undefined) {
    const problem = guard.check(chunk.sampleRate, chunk.channels);
    if (problem) throw jobFailure('source-unavailable', formatMessage(problem, chunk));
    checkTimestamp(chunk);
    const stereo = toStereo(chunk.planes);
    if (!stereo.ok) throw jobFailure('source-unavailable', formatMessage(stereo.code, chunk));
    const available = stereo.left.length;

    const at = frameAt(chunk.timestamp, rate);
    let skip = 0;
    if (at - end > CHUNK_TIMESTAMP_TOLERANCE_FRAMES) {
      await feeder.feedSilence(Math.max(0, Math.min(at, inputFrames) - Math.max(end, 0)));
      end = at;
    } else if (end - at > CHUNK_TIMESTAMP_TOLERANCE_FRAMES) {
      skip = end - at;
    }

    // Frame i of the chunk lies at position end + i - skip.
    const from = skip + Math.max(0, -end);
    const to = Math.min(available, skip + inputFrames - end);
    if (to > from) {
      await feeder.feed(stereo.left.subarray(from, to), stereo.right.subarray(from, to));
    }
    end += Math.max(0, available - skip);
    chunk = await seamCall(signal, () => samples.next());
  }

  const fed = Math.min(Math.max(end, 0), inputFrames);
  const shortfall = inputFrames - fed;
  if (shortfall > MAX_AUDIO_SHORTFALL_FRAMES) {
    throw jobFailure(
      'source-unavailable',
      `The audio track decoded ${fed} of the ${inputFrames} frames its duration gives`,
    );
  }
  await feeder.feedSilence(shortfall);
  await feeder.finish();
  if (sink.written() !== outputFrames) {
    throw new Error(
      `The resampler made ${sink.written()} frames, not the ${outputFrames} expected`,
    );
  }

  const closed = await writer.close();
  if (!closed.ok) {
    stopIfAborted(signal);
    throw cacheFailure('The prepared audio could not be stored', closed.failure);
  }
  attempt.committed = true;
  report(1);
  return {
    audio: 'prepared',
    location: closed.value.location,
    frames: outputFrames,
    cached: false,
  };
}

async function runPreparedAudio(
  parts: PreparedAudioJobParts,
  input: PreparedAudioJobInput,
  signal: AbortSignal,
  report: (fraction: number) => void,
): Promise<PreparedAudioJobOutput> {
  checkInput(input);
  stopIfAborted(signal);

  const found = await parts.cache.get(input.fingerprint, { signal });
  stopIfAborted(signal);
  if (found.ok && found.value !== undefined) {
    report(1);
    return {
      audio: 'prepared',
      location: found.value.location,
      frames: found.value.frames,
      cached: true,
    };
  }

  const opened = await parts.access.open(input.location, { signal });
  if (!opened.ok) {
    stopIfAborted(signal);
    throw jobFailure('source-unavailable', `${opened.failure.code}: ${opened.failure.message}`);
  }
  const reader = opened.value;
  const attempt: Attempt = { writer: undefined, committed: false };
  let samples: AudioSamples | undefined;
  try {
    stopIfAborted(signal);
    samples = parts.openAudioSamples(reader, signal);
    return await prepare(parts, input, samples, attempt, signal, report);
  } finally {
    samples?.close();
    reader.close();
    if (attempt.writer && !attempt.committed) await attempt.writer.abort().catch(() => undefined);
  }
}

/** `createPreparedAudioJob` over a supplied decoding seam; the browser's is the default. */
export function createPreparedAudioJobWith(
  parts: PreparedAudioJobParts,
  input: PreparedAudioJobInput,
): PreparedAudioJob {
  return {
    key: preparedAudioJobKey(input),
    timeoutMs: PREPARED_AUDIO_JOB_TIMEOUT_MS,
    run: (signal, report) => runPreparedAudio(parts, input, signal, report),
  };
}

/** A job for `JobScheduler.submit`; a bad input fails the run as `invalid-input`, never the builder. */
export function createPreparedAudioJob(
  deps: PreparedAudioJobDeps,
  input: PreparedAudioJobInput,
): PreparedAudioJob {
  return createPreparedAudioJobWith({ ...deps, openAudioSamples }, input);
}
