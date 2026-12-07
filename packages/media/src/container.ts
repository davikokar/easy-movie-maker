import type { AudioStreamMetadata, Rotation, VideoMetadata } from '@moviemaker/core';
import { PlatformUsageError } from '@moviemaker/platform';
import type { AbortOptions, MediaReader, PlatformFailure } from '@moviemaker/platform';

import { frameRateOf } from './frame-rate';
import { fromPlatformFailure, mediaFailed, mediaOk } from './result';
import type { MediaResult, ProbeDiagnostic, ProbedMedia } from './result';

/** `read` failed with this `MediaAccess` failure; it travels through the container library unchanged. */
export class ContainerReadError extends Error {
  readonly failure: PlatformFailure;

  constructor(failure: PlatformFailure) {
    super(failure.message);
    this.name = 'ContainerReadError';
    this.failure = failure;
  }
}

/** The largest single read the container library may ask of a `MediaReader`. */
export const CONTAINER_READ_MAX_BYTES = 64 * 1_048_576;

/** The container cannot be used as asked; it travels through the container library unchanged. */
export class ContainerUnsupportedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContainerUnsupportedError';
  }
}

/** The metadata calls of one video track; none decodes. */
export interface ContainerVideoTrack {
  getCodedWidth(): Promise<number>;
  getCodedHeight(): Promise<number>;
  /** Clockwise degrees. */
  getRotation(): Promise<number>;
  getFlip(): Promise<boolean>;
  getPixelAspectRatio(): Promise<{ readonly num: number; readonly den: number }>;
  getCodecParameterString(): Promise<string | null>;
  /** Seconds. */
  computeDuration(): Promise<number>;
  computeFrameRateMetrics(): Promise<{ readonly underlyingFrameRate: number | null }>;
}

export interface ContainerAudioTrack {
  getCodecParameterString(): Promise<string | null>;
  getSampleRate(): Promise<number>;
  getNumberOfChannels(): Promise<number>;
  /** Seconds. */
  computeDuration(): Promise<number>;
}

/** An opened container file; `dispose` cancels its reads and may run twice after an abort, so it must be idempotent. */
export interface OpenContainer {
  canRead(): Promise<boolean>;
  getMimeType(): Promise<string>;
  getPrimaryVideoTrack(): Promise<ContainerVideoTrack | null>;
  getPrimaryAudioTrack(): Promise<ContainerAudioTrack | null>;
  dispose(): void;
}

export type ContainerOpener = (
  reader: MediaReader,
  signal: AbortSignal | undefined,
) => OpenContainer;

export interface ProbedContainer {
  readonly media: ProbedMedia;
  readonly diagnostics: readonly ProbeDiagnostic[];
}

const ROTATIONS: readonly number[] = [0, 90, 180, 270];

function isPositiveSafeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value > 0;
}

function invalid(field: string, value: unknown): MediaResult<never> {
  return mediaFailed('invalid-media', `The ${field} is not valid: ${String(value)}`);
}

/** Whole microseconds, positive and safe; undefined for NaN, infinite, zero, or negative durations. */
function microsOf(seconds: number): number | undefined {
  const micros = Math.round(seconds * 1_000_000);
  return Number.isSafeInteger(micros) && micros > 0 ? micros : undefined;
}

/** The type and subtype before any parameters, lower-case; undefined when that is not `type/subtype`. */
function mimeEssence(raw: string): string | undefined {
  const essence = (raw.split(';')[0] ?? '').trim().toLowerCase();
  return /^[^\s/]+\/[^\s/]+$/.test(essence) ? essence : undefined;
}

/** Nothing here is the audio stream: `undefined` is a track whose codec has no name. */
async function describeAudioStream(
  track: ContainerAudioTrack,
): Promise<MediaResult<AudioStreamMetadata | undefined>> {
  const codec = await track.getCodecParameterString();
  if (codec === null) return mediaOk(undefined);
  if (codec === '') return invalid('audio codec', codec);
  const sampleRate = await track.getSampleRate();
  if (!isPositiveSafeInteger(sampleRate)) return invalid('audio sample rate', sampleRate);
  const channels = await track.getNumberOfChannels();
  if (!isPositiveSafeInteger(channels)) return invalid('audio channel count', channels);
  return mediaOk({ codec, sampleRate, channels });
}

async function describeVideo(
  video: ContainerVideoTrack,
  audio: ContainerAudioTrack | null,
  mimeType: string,
): Promise<MediaResult<ProbedContainer>> {
  const videoCodec = await video.getCodecParameterString();
  if (videoCodec === null) {
    return mediaFailed('unsupported-media', 'The video track has no codec the app can name');
  }
  if (videoCodec === '') return invalid('video codec', videoCodec);

  const width = await video.getCodedWidth();
  if (!isPositiveSafeInteger(width)) return invalid('video width', width);
  const height = await video.getCodedHeight();
  if (!isPositiveSafeInteger(height)) return invalid('video height', height);

  const rotation = await video.getRotation();
  if (!ROTATIONS.includes(rotation)) return invalid('video rotation', rotation);

  const duration = microsOf(await video.computeDuration());
  if (duration === undefined) return invalid('video duration', 'not a positive length');

  const diagnostics: ProbeDiagnostic[] = [];
  if (await video.getFlip()) {
    diagnostics.push({
      code: 'video-flip-dropped',
      message:
        'The video is mirrored; it is imported with its rotation only, so it may look mirrored',
    });
  }
  const pixelAspect = await video.getPixelAspectRatio();
  if (pixelAspect.num !== pixelAspect.den) {
    diagnostics.push({
      code: 'video-non-square-pixels',
      message: `The pixel aspect ratio is ${pixelAspect.num}:${pixelAspect.den}; the size is in coded pixels`,
    });
  }

  let audioStream: AudioStreamMetadata | undefined;
  if (audio) {
    const described = await describeAudioStream(audio);
    if (!described.ok) return described;
    audioStream = described.value;
    if (!audioStream) {
      diagnostics.push({
        code: 'video-audio-track-ignored',
        message: 'The audio track has no codec the app can name and is left out',
      });
    }
  }

  const frameRate = frameRateOf((await video.computeFrameRateMetrics()).underlyingFrameRate);
  const metadata: VideoMetadata = {
    mimeType,
    duration,
    width,
    height,
    rotation: rotation as Rotation,
    ...(frameRate && { frameRate }),
    videoCodec,
    ...(audioStream && { audio: audioStream }),
  };
  return mediaOk({ media: { kind: 'video', metadata }, diagnostics });
}

async function describeAudio(
  audio: ContainerAudioTrack,
  mimeType: string,
): Promise<MediaResult<ProbedContainer>> {
  const stream = await describeAudioStream(audio);
  if (!stream.ok) return stream;
  if (!stream.value) {
    return mediaFailed('unsupported-media', 'The audio track has no codec the app can name');
  }
  const duration = microsOf(await audio.computeDuration());
  if (duration === undefined) return invalid('audio duration', 'not a positive length');

  const audioMimeType = mimeType.startsWith('video/') ? `audio/${mimeType.slice(6)}` : mimeType;
  return mediaOk({
    media: { kind: 'audio', metadata: { mimeType: audioMimeType, duration, ...stream.value } },
    diagnostics: [],
  });
}

async function describeContainer(container: OpenContainer): Promise<MediaResult<ProbedContainer>> {
  if (!(await container.canRead())) {
    return mediaFailed('unsupported-media', 'No reader here knows this file format');
  }
  const mimeType = mimeEssence(await container.getMimeType());
  if (mimeType === undefined) return invalid('MIME type', 'not type/subtype');

  const video = await container.getPrimaryVideoTrack();
  const audio = await container.getPrimaryAudioTrack();
  if (video) return describeVideo(video, audio, mimeType);
  if (audio) return describeAudio(audio, mimeType);
  return mediaFailed('unsupported-media', 'The file has no video or audio track');
}

function carriedErrorIn(
  error: unknown,
): ContainerReadError | ContainerUnsupportedError | undefined {
  for (let current = error, depth = 0; depth < 8; depth += 1) {
    if (current instanceof ContainerReadError || current instanceof ContainerUnsupportedError) {
      return current;
    }
    if (!(current instanceof Error) || current.cause === undefined) return undefined;
    current = current.cause;
  }
  return undefined;
}

/** The failure a container call's thrown error stands for; a `PlatformUsageError` is rethrown. */
export function mapContainerError(
  error: unknown,
  signal: AbortSignal | undefined,
): MediaResult<never> {
  if (error instanceof PlatformUsageError) throw error;
  if (signal?.aborted) return mediaFailed('aborted', 'Aborted while reading the container');
  const carried = carriedErrorIn(error);
  if (carried instanceof ContainerReadError) return fromPlatformFailure(carried.failure);
  if (carried) return mediaFailed('unsupported-media', carried.message);
  if (error instanceof Error)
    return mediaFailed('invalid-media', `${error.name}: ${error.message}`);
  return mediaFailed('invalid-media', `A non-Error was thrown: ${String(error)}`);
}

/** Reads a video or audio file's metadata through `open`; every expected failure is a result. */
export async function probeContainer(
  open: ContainerOpener,
  reader: MediaReader,
  options?: AbortOptions,
): Promise<MediaResult<ProbedContainer>> {
  const container = open(reader, options?.signal);
  try {
    return await describeContainer(container);
  } catch (error) {
    return mapContainerError(error, options?.signal);
  } finally {
    container.dispose();
  }
}
