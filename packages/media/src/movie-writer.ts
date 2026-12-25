import type { FrameRate } from '@moviemaker/core';
import {
  AudioSample,
  AudioSampleSource,
  Mp4OutputFormat,
  Output,
  Quality,
  StreamTarget,
  VideoSample,
  VideoSampleSource,
} from 'mediabunny';

import { probeMediaCapabilities } from './capabilities';
import type { CodecApis, CodecCheck } from './capabilities';
import { PCM1_SAMPLE_RATE } from './prepared-audio/pcm-format';

export interface MovieWriterSettings {
  readonly container: 'mp4';
  readonly video: {
    readonly codec: 'h264';
    /** The WebCodecs string, such as `avc1.640028`. */
    readonly codecString: string;
    /** Even positive safe integers: the size of every frame added. */
    readonly width: number;
    readonly height: number;
    readonly frameRate: FrameRate;
    /** Bits per second. */
    readonly bitrate: number;
  };
  /** Left out: the file gets no sound track. 48 kHz stereo, as prepared audio is. */
  readonly audio?: {
    readonly codec: 'aac';
    readonly codecString: string;
    readonly bitrate: number;
  };
}

/** Takes one block of the file. Called one at a time: the next call waits for this promise. `data`
 *  covers its whole buffer and is the callee's, which may transfer it. A later block may overwrite
 *  an earlier one. A rejection ends the movie as `write-failed`. */
export type MovieBlockSink = (position: number, data: Uint8Array<ArrayBuffer>) => Promise<void>;

export type MovieWriterFailureCode =
  /** The browser has no encoder for these settings. */
  | 'unsupported'
  /** An encoder or the muxer failed. */
  | 'encode-failed'
  /** The block sink rejected. */
  | 'write-failed'
  /** `cancel` was called. */
  | 'cancelled';

export interface MovieWriterFailure {
  readonly code: MovieWriterFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export type MovieWriterResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MovieWriterFailure };

export interface MovieWriter {
  /** Takes the frame and closes it on every path. Resolves when the library has taken it: the encoder's
   *  queue has room. While the block sink does not answer, it soon takes no more: awaiting it is the
   *  backpressure. */
  addFrame(frame: VideoFrame): Promise<MovieWriterResult<undefined>>;
  /** Interleaved stereo samples from output frame `start` (48 kHz); the array is the caller's again
   *  once it resolves. Each call continues where the last one ended, the first at 0. */
  addAudio(start: number, samples: Float32Array): Promise<MovieWriterResult<undefined>>;
  /** Empties the encoders and writes the index; resolves after the last block is written. */
  finish(): Promise<MovieWriterResult<{ readonly bytes: number }>>;
  /** Drops everything and frees the encoders; the block sink is not called after it. Idempotent;
   *  never rejects. */
  cancel(): Promise<void>;
}

/** One piece of a file as the library hands it to its target. */
export interface MovieOutputChunk {
  readonly type: 'write';
  readonly data: Uint8Array<ArrayBuffer>;
  readonly position: number;
}

/** A sound the library was given a copy of; closed by the writer on every path. */
export interface MovieOutputSound {
  add(): Promise<void>;
  close(): void;
}

/** What the writer needs of the library's output: a seam, so Node tests run over a fake. */
export interface MovieOutput {
  start(): Promise<void>;
  /** The writer closes `frame`. */
  addFrame(frame: VideoFrame): Promise<void>;
  /** Copies `samples`, which start at output frame `start`. */
  createSound(start: number, samples: Float32Array): MovieOutputSound;
  finalize(): Promise<void>;
  cancel(): Promise<void>;
}

export interface MovieWriterInternals {
  /** Default: the global WebCodecs classes. */
  readonly codecs?: CodecApis;
  /** Default: Mediabunny's MP4 output into `stream`. */
  readonly createOutput?: (
    settings: MovieWriterSettings,
    stream: WritableStream<MovieOutputChunk>,
  ) => MovieOutput;
}

const BLOCK_BYTES = 1_048_576;
const KEY_FRAME_INTERVAL_SECONDS = 2;
const CHANNELS = 2;

function isEvenPositive(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0 && value % 2 === 0;
}

function isPositiveInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function checkSettings(settings: MovieWriterSettings): void {
  const { video, audio } = settings;
  if (!isEvenPositive(video.width) || !isEvenPositive(video.height)) {
    throw new RangeError(
      `The frame size must be even positive integers, got ${video.width} x ${video.height}`,
    );
  }
  if (!isPositiveInteger(video.frameRate.num) || !isPositiveInteger(video.frameRate.den)) {
    throw new RangeError(
      `The frame rate must have positive integer parts, got ${video.frameRate.num}/${video.frameRate.den}`,
    );
  }
  if (!isPositiveInteger(video.bitrate)) {
    throw new RangeError(`The video bitrate must be a positive integer, got ${video.bitrate}`);
  }
  if (video.codecString === '') throw new RangeError('The video codec string is empty');
  if (audio === undefined) return;
  if (!isPositiveInteger(audio.bitrate)) {
    throw new RangeError(`The audio bitrate must be a positive integer, got ${audio.bitrate}`);
  }
  if (audio.codecString === '') throw new RangeError('The audio codec string is empty');
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function ignore(): void {
  // A promise nobody waits for any more must not reject unhandled.
}

function encoderChecks(settings: MovieWriterSettings): readonly CodecCheck[] {
  const { video, audio } = settings;
  const checks: CodecCheck[] = [
    {
      id: 'export-video',
      kind: 'video-encode',
      codec: video.codecString,
      width: video.width,
      height: video.height,
      framerate: video.frameRate.num / video.frameRate.den,
      bitrate: video.bitrate,
    },
  ];
  if (audio !== undefined) {
    checks.push({
      id: 'export-audio',
      kind: 'audio-encode',
      codec: audio.codecString,
      sampleRate: PCM1_SAMPLE_RATE,
      channels: CHANNELS,
      bitrate: audio.bitrate,
    });
  }
  return checks;
}

/** Mediabunny's MP4 output into `stream`, the index at the end. */
function createLibraryOutput(
  settings: MovieWriterSettings,
  stream: WritableStream<MovieOutputChunk>,
): MovieOutput {
  const { video, audio } = settings;
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(stream),
  });
  const videoSource = new VideoSampleSource({
    codec: 'avc',
    fullCodecString: video.codecString,
    quality: new Quality({ bitrate: video.bitrate, bitrateMode: 'variable' }),
    keyFrameInterval: KEY_FRAME_INTERVAL_SECONDS,
    latencyMode: 'quality',
    hardwareAcceleration: 'no-preference',
    sizeChangeBehavior: 'deny',
  });
  output.addVideoTrack(videoSource, { frameRate: video.frameRate.num / video.frameRate.den });
  const audioSource =
    audio === undefined
      ? undefined
      : new AudioSampleSource({
          codec: 'aac',
          fullCodecString: audio.codecString,
          quality: new Quality({ bitrate: audio.bitrate }),
        });
  if (audioSource !== undefined) output.addAudioTrack(audioSource);

  return {
    start: () => output.start(),
    async addFrame(frame) {
      // The sample owns the frame and closes it; the writer's own close then does nothing.
      const sample = new VideoSample(frame);
      try {
        await videoSource.add(sample);
      } finally {
        sample.close();
      }
    },
    createSound(start, samples) {
      if (audioSource === undefined) throw new Error('The movie has no sound track');
      const sample = new AudioSample({
        data: samples,
        format: 'f32',
        numberOfChannels: CHANNELS,
        sampleRate: PCM1_SAMPLE_RATE,
        timestamp: start / PCM1_SAMPLE_RATE,
      });
      return { add: () => audioSource.add(sample), close: () => sample.close() };
    },
    finalize: () => output.finalize(),
    cancel: () => output.cancel(),
  };
}

/** `createMovieWriter` over `internals`, which replace the browser's encoder check and the library's output. */
export function createMovieWriterWith(
  settings: MovieWriterSettings,
  write: MovieBlockSink,
  internals: MovieWriterInternals = {},
): MovieWriter {
  checkSettings(settings);

  let failure: MovieWriterFailure | undefined;
  // One entry per call that waits for the library; a failure answers them all in the same task.
  const waiters = new Set<(failure: MovieWriterFailure) => void>();
  let output: MovieOutput | undefined;
  let ready = false;
  let released: Promise<void> | undefined;
  let busy = false;
  let finished = false;
  let complete = false;
  let framesAdded = 0;
  let nextSoundFrame = 0;
  let furthestEnd = 0;

  function fail(code: MovieWriterFailureCode, message: string): MovieWriterFailure {
    if (failure === undefined) {
      failure = { code, message };
      for (const answer of [...waiters]) answer(failure);
    }
    return failure;
  }

  function release(): Promise<void> {
    if (output === undefined) return Promise.resolve();
    const open = output;
    released ??= Promise.resolve()
      .then(() => open.cancel())
      .catch(ignore);
    return released;
  }

  /** The library's answer, or the failure that comes first. */
  function race<T>(start: () => Promise<T>): Promise<MovieWriterResult<T>> {
    return new Promise((resolve) => {
      const answerFailure = (known: MovieWriterFailure): void => {
        waiters.delete(answerFailure);
        resolve({ ok: false, failure: known });
      };
      waiters.add(answerFailure);
      let work: Promise<T>;
      try {
        work = start();
      } catch (error) {
        work = Promise.reject(error);
      }
      work.then(
        (value) => {
          if (!waiters.delete(answerFailure)) return;
          resolve({ ok: true, value });
        },
        (error: unknown) => {
          if (!waiters.delete(answerFailure)) return;
          resolve({ ok: false, failure: fail('encode-failed', describe(error)) });
        },
      );
    });
  }

  const stream = new WritableStream<MovieOutputChunk>(
    {
      async write(chunk) {
        for (let offset = 0; offset < chunk.data.byteLength; offset += BLOCK_BYTES) {
          if (failure !== undefined) return;
          // A copy: the library may hand over two parts of one buffer.
          const block = chunk.data.slice(offset, offset + BLOCK_BYTES);
          const position = chunk.position + offset;
          // Read before the sink, which may transfer the block and leave its length 0.
          const end = position + block.byteLength;
          try {
            await write(position, block);
          } catch (error) {
            fail('write-failed', describe(error));
            return;
          }
          furthestEnd = Math.max(furthestEnd, end);
        }
      },
    },
    { highWaterMark: 1 },
  );

  function throwIfStopped(): void {
    if (failure !== undefined) throw new Error(failure.message);
  }

  /** Opens the library's output on the first call. A stop it meets is a failure already, answered to every waiter, so the throw only ends the work. */
  async function open(): Promise<MovieOutput> {
    if (ready && output !== undefined) return output;
    const capabilities = await probeMediaCapabilities({
      checks: encoderChecks(settings),
      ...(internals.codecs === undefined ? {} : { codecs: internals.codecs }),
    });
    throwIfStopped();
    const missingClass =
      !capabilities.webCodecs.videoEncoder ||
      (settings.audio !== undefined && !capabilities.webCodecs.audioEncoder);
    const refused = capabilities.checks.find(({ support }) => support === 'unsupported');
    if (missingClass || refused !== undefined) {
      const message =
        refused === undefined
          ? 'The browser has no encoder class for these settings'
          : `The browser has no encoder for ${refused.check.id} (${refused.check.codec})`;
      fail('unsupported', message);
      throw new Error(message);
    }
    const created = (internals.createOutput ?? createLibraryOutput)(settings, stream);
    output = created;
    if (failure !== undefined) void release();
    throwIfStopped();
    await created.start();
    ready = true;
    return created;
  }

  function misuse(what: string): Error {
    return new Error(`MovieWriter misuse: ${what}`);
  }

  return {
    async addFrame(frame) {
      try {
        if (failure !== undefined) return { ok: false, failure };
        if (finished) throw misuse('addFrame after finish');
        if (busy) throw misuse('a call while another one is open');
        if (
          frame.codedWidth !== settings.video.width ||
          frame.codedHeight !== settings.video.height
        ) {
          throw misuse(
            `a ${frame.codedWidth} x ${frame.codedHeight} frame in a ${settings.video.width} x ${settings.video.height} movie`,
          );
        }
        busy = true;
        try {
          const opened = await race(open);
          if (!opened.ok) return opened;
          const library = opened.value;
          const added = await race(() => library.addFrame(frame));
          if (!added.ok) return added;
          framesAdded += 1;
          return { ok: true, value: undefined };
        } finally {
          busy = false;
        }
      } finally {
        frame.close();
      }
    },

    async addAudio(start, samples) {
      if (failure !== undefined) return { ok: false, failure };
      if (finished) throw misuse('addAudio after finish');
      if (busy) throw misuse('a call while another one is open');
      if (settings.audio === undefined) throw misuse('sound in a movie without a sound track');
      if (samples.length % CHANNELS !== 0) throw misuse('half a stereo frame');
      if (start !== nextSoundFrame) {
        throw misuse(`sound from frame ${start}, the next one is ${nextSoundFrame}`);
      }
      if (samples.length === 0) return { ok: true, value: undefined };
      busy = true;
      let sound: MovieOutputSound | undefined;
      try {
        const opened = await race(open);
        if (!opened.ok) return opened;
        const library = opened.value;
        try {
          sound = library.createSound(start, samples);
        } catch (error) {
          return { ok: false, failure: fail('encode-failed', describe(error)) };
        }
        const made = sound;
        const added = await race(() => made.add());
        if (!added.ok) return added;
        nextSoundFrame = start + samples.length / CHANNELS;
        return { ok: true, value: undefined };
      } finally {
        sound?.close();
        busy = false;
      }
    },

    async finish() {
      if (failure !== undefined) return { ok: false, failure };
      if (finished) throw misuse('finish after finish');
      if (busy) throw misuse('a call while another one is open');
      if (framesAdded === 0 || output === undefined) {
        return { ok: false, failure: fail('encode-failed', 'No frame was added') };
      }
      const library = output;
      finished = true;
      busy = true;
      try {
        const finalized = await race(() => library.finalize());
        if (!finalized.ok) return finalized;
        complete = true;
        released = Promise.resolve();
        return { ok: true, value: { bytes: furthestEnd } };
      } finally {
        busy = false;
      }
    },

    cancel() {
      if (!complete) fail('cancelled', 'The movie was cancelled');
      return release();
    },
  };
}

/** Opens nothing until the first frame or sound. Throws `RangeError` for impossible settings. */
export function createMovieWriter(
  settings: MovieWriterSettings,
  write: MovieBlockSink,
): MovieWriter {
  return createMovieWriterWith(settings, write);
}
