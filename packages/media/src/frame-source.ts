import type { AssetId, Fingerprint, Micros, ResolvedMedia } from '@moviemaker/core';
import type { MediaAccess, MediaReader } from '@moviemaker/platform';

import { mapContainerError } from './container';
import { createDecoderPool } from './decoder-pool';
import type { PoolSlot } from './decoder-pool';
import { FrameRequestError } from './frame-request-error';
import { createFrameSelector } from './frame-select';
import type { FrameSelector } from './frame-select';
import {
  FrameSourceError,
  errorFromMediaFailure,
  errorFromPlatformFailure,
  resolvesWithoutFrame,
} from './frame-source-error';
import type { FrameSourceDiagnosticCode } from './frame-source-error';
import { DEFAULT_MAX_DECODERS, FRAME_SOURCE_TUNING, slotCacheBytes } from './frame-tuning';
import type { FrameSourceTuning } from './frame-tuning';
import { openVideoFrames } from './mediabunny-input';
import { decodePhoto, fitPhotoSize } from './photo-frame';
import type { DecodeImage } from './photo-frame';
import type { VideoFrames } from './video-frames';

export type { FrameSourceDiagnosticCode } from './frame-source-error';

/** The engine's `FrameRequest`, restated: `media` does not import `engine`. */
export type MediaFrameRequest =
  | {
      readonly kind: 'photo';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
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

/** A photo upright; a video frame as coded, with no rotation or flip of its own. The caller owns it. */
export type MediaFrame = VideoFrame | ImageBitmap;

export interface FrameSourceDiagnostic {
  readonly code: FrameSourceDiagnosticCode;
  readonly assetId: AssetId;
  readonly fingerprint: Fingerprint;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export interface MediaFrameSourceOptions {
  readonly maxDecoders?: number;
  /** A further limit on a photo's longer side, such as export size × the largest Pan & Zoom factor. */
  readonly photoMaxSize?: number;
  /** Called once per asset location and code for the source's life. */
  readonly onDiagnostic?: (diagnostic: FrameSourceDiagnostic) => void;
  /** Tests and the benchmark; the preview passes none. The export worker passes `requestTimeoutMs` alone. */
  readonly tuning?: Partial<FrameSourceTuning>;
}

export interface FrameSourceStats {
  /** Open sample iterators, each one WebCodecs decoder. */
  readonly decoders: number;
  readonly openReaders: number;
  readonly cachedFrames: number;
  /** Estimate: display area × 1.5 per frame. */
  readonly cachedBytes: number;
  /** Requests not yet settled. */
  readonly pending: number;
  /** Frames given to callers since creation. */
  readonly handedOut: number;
}

export interface MediaFrameSource {
  /** A frame the caller owns and closes; `undefined` when there is none; a rejection is a `FrameSourceError`. */
  frame(request: MediaFrameRequest): Promise<MediaFrame | undefined>;
  stats(): FrameSourceStats;
  /** Idempotent: settles every pending request, closes every frame, decoder, and reader it holds. */
  dispose(): void;
}

/** What the browser supplies; Node tests pass fakes. */
export interface FrameSourceDeps {
  readonly openVideoFrames: (reader: MediaReader, signal: AbortSignal | undefined) => VideoFrames;
  readonly videoDecoderAvailable: () => boolean;
  /** A new frame of `width` × `height` from `frame`, which the caller still owns. */
  readonly scaleFrame: (frame: VideoFrame, width: number, height: number) => VideoFrame;
  /** Defaults to the global `createImageBitmap`. */
  readonly decodeImage?: DecodeImage;
}

type PhotoRequest = Extract<MediaFrameRequest, { kind: 'photo' }>;
type VideoRequest = Extract<MediaFrameRequest, { kind: 'video' }>;

interface VideoSlot extends PoolSlot {
  readonly selector: FrameSelector;
  /** The source time of the slot's last request, for choosing the nearest slot of an asset. */
  lastTime: Micros;
}

const MAX_DECODE_FAILURES_IN_A_ROW = 3;

function scaleVideoFrame(frame: VideoFrame, width: number, height: number): VideoFrame {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('The canvas has no 2D context');
  context.drawImage(frame, 0, 0, width, height);
  return new VideoFrame(canvas, { timestamp: frame.timestamp });
}

const browserDeps: FrameSourceDeps = {
  openVideoFrames,
  videoDecoderAvailable: () => typeof VideoDecoder === 'function',
  scaleFrame: scaleVideoFrame,
};

/** The size a file's fingerprint (`fp1-<size>-…`) records, or `undefined` for any other text. */
function fingerprintSize(fingerprint: Fingerprint): number | undefined {
  const size = /^fp1-(\d+)-/.exec(fingerprint)?.[1];
  return size === undefined ? undefined : Number(size);
}

function keyOf(request: MediaFrameRequest): string {
  return JSON.stringify([request.fingerprint, request.media.variant, request.media.source]);
}

function failureOf(
  error: unknown,
  signal: AbortSignal | undefined,
  invalidCode: 'invalid-media' | 'decode-failed',
): unknown {
  if (error instanceof FrameRequestError || error instanceof FrameSourceError) return error;
  const mapped = mapContainerError(error, signal);
  return mapped.ok ? error : errorFromMediaFailure(mapped.failure, invalidCode);
}

/** `createMediaFrameSource` over supplied browser parts; the root exports the browser's. */
export function createFrameSourceWith(
  deps: FrameSourceDeps,
  access: MediaAccess,
  options: MediaFrameSourceOptions = {},
): MediaFrameSource {
  const tuning: FrameSourceTuning = { ...FRAME_SOURCE_TUNING, ...options.tuning };
  const maxDecoders = options.maxDecoders ?? DEFAULT_MAX_DECODERS;
  const photoMaxSize = options.photoMaxSize ?? Number.POSITIVE_INFINITY;
  const cacheLimits = {
    framesBehind: tuning.framesBehind,
    framesAhead: tuning.framesAhead,
    byteLimit: slotCacheBytes(tuning.cacheBytes, maxDecoders),
  };

  const pool = createDecoderPool<VideoSlot>({
    maxDecoders,
    requestTimeoutMs: tuning.requestTimeoutMs,
  });
  const lifetime = new AbortController();
  const liveReaders = new Set<MediaReader>();
  const slots = new Set<VideoSlot>();
  const pending = new Set<object>();
  // A key that cannot succeed again fails at once until `dispose`.
  const blocked = new Map<string, FrameSourceError>();
  const decodeFailures = new Map<string, number>();
  const reported = new Set<string>();
  let handedOut = 0;
  let disposed = false;

  function trackReader(reader: MediaReader): MediaReader {
    let closed = false;
    const tracked: MediaReader = {
      size: reader.size,
      read: (start, end, readOptions) => reader.read(start, end, readOptions),
      close() {
        if (closed) return;
        closed = true;
        liveReaders.delete(tracked);
        reader.close();
      },
    };
    liveReaders.add(tracked);
    return tracked;
  }

  async function openReader(request: MediaFrameRequest, signal: AbortSignal): Promise<MediaReader> {
    const opened = await access.open(request.media.source, { signal });
    if (!opened.ok) throw errorFromPlatformFailure(opened.failure);
    const reader = trackReader(opened.value);
    if (signal.aborted) {
      reader.close();
      throw new FrameRequestError('aborted', 'The request ended while opening the file.');
    }
    const expected = fingerprintSize(request.fingerprint);
    if (expected !== undefined && reader.size !== expected) {
      reader.close();
      throw new FrameSourceError(
        'source-changed',
        `The file is ${reader.size} bytes, not the ${expected} its fingerprint records`,
      );
    }
    return reader;
  }

  async function decodeUpright(request: PhotoRequest, signal: AbortSignal): Promise<ImageBitmap> {
    const reader = await openReader(request, signal);
    try {
      const result = await decodePhoto(reader, {
        maxSize: Math.min(request.maxSize, photoMaxSize),
        signal,
        tuning,
        decodeImage: deps.decodeImage,
      });
      if (!result.ok) throw errorFromMediaFailure(result.failure, 'invalid-media');
      return result.value;
    } finally {
      reader.close();
    }
  }

  function servePhoto(request: PhotoRequest): Promise<ImageBitmap> {
    return new Promise<ImageBitmap>((resolve, reject) => {
      const controller = new AbortController();
      let done = false;

      function finish(settle: () => void, abort: boolean): void {
        if (done) return;
        done = true;
        clearTimeout(timer);
        lifetime.signal.removeEventListener('abort', onDispose);
        if (abort) controller.abort();
        settle();
      }
      function onDispose(): void {
        finish(
          () => reject(new FrameRequestError('aborted', 'The frame source was disposed.')),
          true,
        );
      }
      const timer = setTimeout(() => {
        const message = `The request did not settle within ${tuning.requestTimeoutMs} ms.`;
        finish(() => reject(new FrameRequestError('timeout', message)), true);
      }, tuning.requestTimeoutMs);
      lifetime.signal.addEventListener('abort', onDispose, { once: true });

      decodeUpright(request, controller.signal).then(
        (bitmap) => {
          if (done) bitmap.close();
          else finish(() => resolve(bitmap), false);
        },
        (error: unknown) => finish(() => reject(error), false),
      );
    });
  }

  async function connect(
    request: VideoRequest,
    signal: AbortSignal,
  ): Promise<{ readonly reader: MediaReader; readonly selector: FrameSelector }> {
    const reader = await openReader(request, signal);
    let selector: FrameSelector | undefined;
    try {
      let decodable: boolean;
      try {
        const videos = deps.openVideoFrames(reader, signal);
        selector = createFrameSelector(videos, cacheLimits);
        decodable = await videos.canDecode();
      } catch (error) {
        throw failureOf(error, signal, 'invalid-media');
      }
      if (!decodable) {
        throw new FrameSourceError(
          'video-codec-unsupported',
          'No decoder here can decode the video',
        );
      }
      if (signal.aborted) {
        throw new FrameRequestError('aborted', 'The request ended while opening the video.');
      }
      return { reader, selector };
    } catch (error) {
      selector?.dispose();
      reader.close();
      throw error;
    }
  }

  async function openSlot(request: VideoRequest, signal: AbortSignal): Promise<VideoSlot> {
    // The slot outlives the request that opened it, so only the opening is tied to the request.
    const slotAbort = new AbortController();
    const abortSlot = (): void => slotAbort.abort();
    signal.addEventListener('abort', abortSlot, { once: true });
    let connected: Awaited<ReturnType<typeof connect>>;
    try {
      connected = await connect(request, slotAbort.signal);
    } catch (error) {
      slotAbort.abort();
      throw error;
    } finally {
      signal.removeEventListener('abort', abortSlot);
    }

    const { reader, selector } = connected;
    const slot: VideoSlot = {
      selector,
      lastTime: request.sourceTime,
      dispose() {
        if (!slots.delete(slot)) return;
        selector.dispose();
        slotAbort.abort();
        reader.close();
      },
    };
    slots.add(slot);
    return slot;
  }

  function fitToMaxSize(frame: VideoFrame, maxSize: number): VideoFrame {
    const fitted = fitPhotoSize(frame.displayWidth, frame.displayHeight, 1, maxSize);
    if (!fitted.resized) return frame;
    try {
      return deps.scaleFrame(frame, fitted.width, fitted.height);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new FrameSourceError('decode-failed', `The frame could not be scaled: ${reason}`);
    } finally {
      frame.close();
    }
  }

  async function readVideoFrame(
    request: VideoRequest,
    slot: VideoSlot,
    signal: AbortSignal,
  ): Promise<VideoFrame> {
    slot.lastTime = request.sourceTime;
    let frame: VideoFrame | undefined;
    try {
      frame = await slot.selector.frameAt(request.sourceTime, signal);
    } catch (error) {
      throw failureOf(error, signal, 'decode-failed');
    }
    if (!frame) throw new FrameSourceError('invalid-media', 'The video has no frames');
    return fitToMaxSize(frame, request.maxSize);
  }

  function serveVideo(request: VideoRequest, key: string): Promise<VideoFrame> {
    if (!deps.videoDecoderAvailable()) {
      return Promise.reject(
        new FrameSourceError('video-codec-unsupported', 'This environment has no VideoDecoder'),
      );
    }
    return pool.run<VideoFrame>({
      key,
      open: (signal) => openSlot(request, signal),
      work: (slot, signal) => readVideoFrame(request, slot, signal),
      prefer: (slot) => -Math.abs(request.sourceTime - slot.lastTime),
      discard: (late) => late.close(),
    });
  }

  function report(request: MediaFrameRequest, key: string, error: FrameSourceError): void {
    const marker = `${key}\u0000${error.code}`;
    if (reported.has(marker)) return;
    reported.add(marker);
    try {
      options.onDiagnostic?.({
        code: error.code,
        assetId: request.assetId,
        fingerprint: request.fingerprint,
        message: error.message,
      });
    } catch {
      // A diagnostic callback never changes the outcome.
    }
  }

  function latchFailure(request: MediaFrameRequest, key: string, error: FrameSourceError): void {
    if (blocked.has(key)) return;
    if (error.code === 'video-codec-unsupported') blocked.set(key, error);
    if (error.code !== 'decode-failed' || request.kind !== 'video') return;
    const failures = (decodeFailures.get(key) ?? 0) + 1;
    decodeFailures.set(key, failures);
    if (failures >= MAX_DECODE_FAILURES_IN_A_ROW) blocked.set(key, error);
  }

  function conclude(request: MediaFrameRequest, key: string, error: unknown): undefined {
    let failure = error;
    if (failure instanceof FrameRequestError) {
      if (failure.code === 'aborted') return undefined;
      failure = new FrameSourceError('decode-timeout', failure.message);
    }
    if (!(failure instanceof FrameSourceError)) throw failure;
    report(request, key, failure);
    latchFailure(request, key, failure);
    if (resolvesWithoutFrame(failure.code)) return undefined;
    throw failure;
  }

  async function serve(request: MediaFrameRequest): Promise<MediaFrame | undefined> {
    const key = keyOf(request);
    try {
      const latched = blocked.get(key);
      if (latched) throw latched;
      const frame =
        request.kind === 'photo' ? await servePhoto(request) : await serveVideo(request, key);
      decodeFailures.delete(key);
      handedOut += 1;
      return frame;
    } catch (error) {
      return conclude(request, key, error);
    }
  }

  return {
    async frame(request) {
      if (disposed) return undefined;
      const token = {};
      pending.add(token);
      try {
        return await serve(request);
      } finally {
        pending.delete(token);
      }
    },
    stats() {
      let decoders = 0;
      let cachedFrames = 0;
      let cachedBytes = 0;
      for (const slot of slots) {
        const slotStats = slot.selector.stats();
        decoders += slotStats.cursors;
        cachedFrames += slotStats.cachedFrames;
        cachedBytes += slotStats.cachedBytes;
      }
      return {
        decoders,
        openReaders: liveReaders.size,
        cachedFrames,
        cachedBytes,
        pending: pending.size,
        handedOut,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      lifetime.abort();
      pool.dispose();
      pending.clear();
      for (const reader of [...liveReaders]) reader.close();
    },
  };
}

export function createMediaFrameSource(
  access: MediaAccess,
  options?: MediaFrameSourceOptions,
): MediaFrameSource {
  return createFrameSourceWith(browserDeps, access, options);
}
