import { asAssetId } from '@moviemaker/core';
import type { Fingerprint, Micros, Rotation } from '@moviemaker/core';
import type { MediaAccess } from '@moviemaker/platform';

import { FrameRequestError } from '../frame-request-error';
import { FrameSourceError } from '../frame-source-error';
import type { MediaFrame, MediaFrameRequest, MediaFrameSource } from '../frame-source';
import { readPhotoHeader } from '../photo-header';
import { THUMBNAIL_SIDES, THUMBNAIL_TIME_BUCKET_MICROS, thumbnailEntryName } from './cache';
import type { ThumbnailCache, ThumbnailKey, ThumbnailSide } from './cache';
import { jobAborted, jobFailure, stopIfAborted } from './job-failure';
import { frameSize, thumbnailSize } from './thumbnail-imaging';
import type { Size, ThumbnailImaging } from './thumbnail-imaging';
import type { JobPriority, JobScheduler, SchedulerJob, SubmitOptions } from './scheduler';

/** Provisional, with the probe's; Phase 9 stage 9.5 measures them on devices. */
export const THUMBNAIL_JOB_TIMEOUT_MS = 15_000;

const ROTATIONS: readonly number[] = [0, 90, 180, 270];

export interface ThumbnailJobInput {
  /** Where the original is readable through `MediaAccess`. */
  readonly location: string;
  readonly fingerprint: Fingerprint;
  readonly media: 'photo' | 'video';
  /** The video's, from its probe; a photo is upright already and ignores it. */
  readonly rotation: Rotation;
  /** Video only. */
  readonly time?: Micros;
  /** The longer side; never upscaled. */
  readonly side: ThumbnailSide;
}

export interface ThumbnailJobOutput {
  /** Readable through `MediaAccess`. */
  readonly location: string;
  readonly width: number;
  readonly height: number;
  readonly cached: boolean;
}

export interface ThumbnailJobDeps {
  readonly frames: Pick<MediaFrameSource, 'frame'>;
  readonly cache: Pick<ThumbnailCache, 'get' | 'put'>;
  readonly access: MediaAccess;
  readonly imaging: ThumbnailImaging;
}

export type ThumbnailJob = Pick<SubmitOptions<ThumbnailJobOutput>, 'run' | 'key' | 'timeoutMs'>;

function invalid(message: string): Error {
  return jobFailure('invalid-input', message);
}

function cacheKeyOf(input: ThumbnailJobInput): ThumbnailKey {
  if (input.media !== 'photo' && input.media !== 'video')
    throw invalid('The media is not photo or video');
  if (typeof input.location !== 'string' || input.location === '') {
    throw invalid('The location is not a non-empty string');
  }
  if (input.media === 'video' && !ROTATIONS.includes(input.rotation)) {
    throw invalid('The rotation is not 0, 90, 180, or 270');
  }
  if (!THUMBNAIL_SIDES.includes(input.side)) throw invalid('The side is not 96, 192, or 384');
  if (input.media === 'video' && input.time === undefined) throw invalid('A video needs a time');

  const key: ThumbnailKey =
    input.media === 'video' && input.time !== undefined
      ? { fingerprint: input.fingerprint, side: input.side, time: input.time }
      : { fingerprint: input.fingerprint, side: input.side };
  const named = thumbnailEntryName(key);
  if (!named.ok) throw invalid(named.failure.message);
  return key;
}

/** One key for one picture, whatever the location or project asking. */
export function thumbnailJobKey(input: ThumbnailJobInput): string {
  const bucket =
    input.media === 'video' && typeof input.time === 'number'
      ? Math.floor(input.time / THUMBNAIL_TIME_BUCKET_MICROS)
      : null;
  return JSON.stringify(['thumbnail', input.fingerprint, input.side, bucket]);
}

function requestOf(input: ThumbnailJobInput, key: ThumbnailKey): MediaFrameRequest {
  const common = {
    assetId: asAssetId(input.fingerprint),
    fingerprint: input.fingerprint,
    media: { variant: 'original', source: input.location },
    maxSize: input.side,
  } as const;
  if (input.media === 'photo') return { kind: 'photo', ...common };
  const bucket = Math.floor((key.time ?? 0) / THUMBNAIL_TIME_BUCKET_MICROS);
  return { kind: 'video', ...common, sourceTime: bucket * THUMBNAIL_TIME_BUCKET_MICROS };
}

/** The size a stored thumbnail records in its own header; `undefined` when it cannot be read. */
async function storedSize(
  access: MediaAccess,
  location: string,
  signal: AbortSignal,
): Promise<Size | undefined> {
  const opened = await access.open(location, { signal });
  if (!opened.ok) return undefined;
  try {
    const header = await readPhotoHeader(opened.value, { signal });
    return header.ok ? { width: header.value.width, height: header.value.height } : undefined;
  } finally {
    opened.value.close();
  }
}

/** A rejected request is no picture, unless the job itself was stopped. */
function frameFailure(error: unknown, signal: AbortSignal): Error {
  if (signal.aborted) return jobAborted();
  if (error instanceof FrameSourceError || error instanceof FrameRequestError) {
    return jobFailure('source-unavailable', `${error.code}: ${error.message}`);
  }
  return error instanceof Error ? error : new Error(String(error));
}

async function requestFrame(
  frames: ThumbnailJobDeps['frames'],
  request: MediaFrameRequest,
  signal: AbortSignal,
): Promise<MediaFrame> {
  let frame: MediaFrame | undefined;
  try {
    frame = await frames.frame(request);
  } catch (error) {
    throw frameFailure(error, signal);
  }
  if (frame === undefined) {
    stopIfAborted(signal);
    throw jobFailure('source-unavailable', 'The frame source gave no picture');
  }
  if (signal.aborted) {
    frame.close();
    throw jobAborted();
  }
  return frame;
}

async function runThumbnail(
  deps: ThumbnailJobDeps,
  input: ThumbnailJobInput,
  signal: AbortSignal,
  report: (fraction: number) => void,
): Promise<ThumbnailJobOutput> {
  const key = cacheKeyOf(input);
  stopIfAborted(signal);

  const found = await deps.cache.get(key, { signal });
  stopIfAborted(signal);
  if (!found.ok && found.failure.code === 'invalid-key') throw invalid(found.failure.message);
  if (found.ok && found.value !== undefined) {
    const size = await storedSize(deps.access, found.value.location, signal);
    stopIfAborted(signal);
    // An entry whose header cannot be read is recomputed and overwritten.
    if (size !== undefined) {
      report(1);
      return { location: found.value.location, ...size, cached: true };
    }
  }
  report(0.2);

  const frame = await requestFrame(deps.frames, requestOf(input, key), signal);
  let surface: ReturnType<ThumbnailImaging['draw']>;
  try {
    const rotation = input.media === 'video' ? input.rotation : 0;
    const { width, height } = thumbnailSize(frameSize(frame), rotation, input.side);
    surface = deps.imaging.draw(frame, width, height, rotation);
  } finally {
    frame.close();
  }
  report(0.5);
  stopIfAborted(signal);

  const bytes = await surface.encodeJpeg();
  stopIfAborted(signal);
  report(0.8);

  const stored = await deps.cache.put(key, bytes, { signal });
  if (!stored.ok) {
    stopIfAborted(signal);
    throw jobFailure(
      'failed',
      `The thumbnail could not be cached: ${stored.failure.code}: ${stored.failure.message}`,
    );
  }
  report(1);
  return {
    location: stored.value.location,
    width: surface.width,
    height: surface.height,
    cached: false,
  };
}

/** A job for `JobScheduler.submit`; a bad input fails the run as `invalid-input`, never the builder. */
export function createThumbnailJob(deps: ThumbnailJobDeps, input: ThumbnailJobInput): ThumbnailJob {
  return {
    key: thumbnailJobKey(input),
    timeoutMs: THUMBNAIL_JOB_TIMEOUT_MS,
    run: (signal, report) => runThumbnail(deps, input, signal, report),
  };
}

export interface SubmitThumbnailOptions {
  /** Default `normal`. */
  readonly priority?: JobPriority;
  readonly onProgress?: (fraction: number) => void;
}

export function submitThumbnailJob(
  scheduler: JobScheduler,
  deps: ThumbnailJobDeps,
  input: ThumbnailJobInput,
  options: SubmitThumbnailOptions = {},
): SchedulerJob<ThumbnailJobOutput> {
  const { priority, onProgress } = options;
  return scheduler.submit({
    ...createThumbnailJob(deps, input),
    ...(priority === undefined ? {} : { priority }),
    ...(onProgress === undefined ? {} : { onProgress }),
  });
}
