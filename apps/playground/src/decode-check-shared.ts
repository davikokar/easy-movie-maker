import type { AssetId, ResolvedMedia } from '@moviemaker/core';
import { createMediaFrameSource } from '@moviemaker/media';
import type {
  FrameSourceStats,
  MediaFrame,
  MediaFrameRequest,
  MediaFrameSource,
  MediaFrameSourceOptions,
} from '@moviemaker/media';
import type { MediaAccess } from '@moviemaker/platform';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { instrumentDecoding } from './decode-instrument';
import type { DecoderCounts } from './decode-instrument';

/** A stored file the check may ask the frame source for; `fingerprint` is whatever the request should carry. */
export interface DecodeAsset {
  readonly kind: 'photo' | 'video';
  readonly location: string;
  readonly fingerprint: string;
}

/** A rectangle of the frame's pixels whose mean colour the report returns. */
export interface DecodeRegion {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface DecodeRequest {
  /** A key of the job's `assets`. */
  readonly asset: string;
  /** Source time in microseconds; a video's only. */
  readonly time?: number;
  /** Defaults to 16 384. */
  readonly maxSize?: number;
  readonly regions?: readonly DecodeRegion[];
  /** Also return every pixel, as base64 of the RGBA bytes. */
  readonly pixels?: boolean;
}

export type DecodeStep =
  | { readonly type: 'frame'; readonly request: DecodeRequest }
  /** Starts every request at once; `disposeAfterMs` disposes the source that long after. */
  | {
      readonly type: 'burst';
      readonly requests: readonly DecodeRequest[];
      readonly disposeAfterMs?: number;
    }
  | { readonly type: 'dispose' };

export interface DecodeJob {
  readonly assets: Readonly<Record<string, DecodeAsset>>;
  readonly options?: Omit<MediaFrameSourceOptions, 'onDiagnostic'>;
  /** A request that has not settled this long after it began is reported as `hang`. */
  readonly guardMs: number;
  readonly steps: readonly DecodeStep[];
}

export interface DecodedFrameReport {
  readonly type: 'VideoFrame' | 'ImageBitmap';
  readonly width: number;
  readonly height: number;
  /** The `VideoFrame` pixel format, or `bitmap`. */
  readonly format: string;
  readonly timestamp: number | null;
  readonly rotation: number | null;
  readonly flip: boolean | null;
  /** The mean red, green, and blue of each requested region, in order. */
  readonly regions: readonly (readonly [number, number, number])[];
  readonly pixels?: string;
}

export interface DecodeEntry {
  /** `none` is a request that resolved `undefined`; `rejected` carries the error's `code` or name. */
  readonly outcome: 'frame' | 'none' | 'rejected' | 'hang';
  readonly code?: string;
  readonly message?: string;
  readonly frame?: DecodedFrameReport;
  /** The source's statistics when this request settled. */
  readonly stats: FrameSourceStats;
}

export interface DecodeReport {
  /** One per request, in the order the job lists them. */
  readonly entries: readonly DecodeEntry[];
  readonly diagnostics: readonly { readonly code: string; readonly asset: string }[];
  readonly afterDispose: FrameSourceStats;
  /** Frames and bitmaps the source handed to the check, and how many of them the check closed. */
  readonly received: number;
  readonly closedByCheck: number;
  /** Frames and bitmaps created on this thread and still open once the source was disposed. */
  readonly openFrames: number;
  readonly openBitmaps: number;
  readonly decoders: DecoderCounts;
  readonly readersOpened: number;
  readonly readersClosed: number;
  readonly unhandledRejections: number;
}

export type DecodeReply = { readonly report: DecodeReport } | { readonly error: string };

const DEFAULT_MAX_SIZE = 16_384;
const SETTLE_POLL_MS = 20;
const SETTLE_LIMIT_MS = 2_000;

function toBase64(bytes: Uint8ClampedArray): string {
  const chunk = 0x8000;
  let text = '';
  for (let start = 0; start < bytes.length; start += chunk) {
    text += String.fromCharCode(...bytes.subarray(start, start + chunk));
  }
  return btoa(text);
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function toFrameRequest(job: DecodeJob, request: DecodeRequest): MediaFrameRequest {
  const asset = job.assets[request.asset];
  if (!asset) throw new Error(`the job has no asset ${request.asset}`);
  const common = {
    assetId: request.asset as AssetId,
    fingerprint: asset.fingerprint,
    media: { variant: 'original', source: asset.location } satisfies ResolvedMedia,
    maxSize: request.maxSize ?? DEFAULT_MAX_SIZE,
  };
  return asset.kind === 'photo'
    ? { kind: 'photo', ...common }
    : { kind: 'video', ...common, sourceTime: request.time ?? 0 };
}

function describe(frame: MediaFrame, request: DecodeRequest): DecodedFrameReport {
  const isVideo = 'displayWidth' in frame;
  const width = isVideo ? frame.displayWidth : frame.width;
  const height = isVideo ? frame.displayHeight : frame.height;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('no 2D context to read a frame with');
  context.drawImage(frame, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);

  const regions = (request.regions ?? []).map((region) => {
    const sums = [0, 0, 0];
    for (let y = region.y; y < region.y + region.height; y += 1) {
      for (let x = region.x; x < region.x + region.width; x += 1) {
        const at = (y * width + x) * 4;
        for (let channel = 0; channel < 3; channel += 1) sums[channel]! += data[at + channel]!;
      }
    }
    const count = region.width * region.height;
    return [sums[0]! / count, sums[1]! / count, sums[2]! / count] as const;
  });

  const extras = isVideo ? (frame as { rotation?: number; flip?: boolean }) : {};
  return {
    type: isVideo ? 'VideoFrame' : 'ImageBitmap',
    width,
    height,
    format: isVideo ? String(frame.format) : 'bitmap',
    timestamp: isVideo ? frame.timestamp : null,
    rotation: extras.rotation ?? null,
    flip: extras.flip ?? null,
    regions,
    ...(request.pixels ? { pixels: toBase64(data) } : {}),
  };
}

type Outcome =
  | { readonly kind: 'value'; readonly value: MediaFrame | undefined }
  | { readonly kind: 'error'; readonly error: unknown }
  | { readonly kind: 'hang' };

/** Runs the job's requests through a frame source over the browser's `MediaAccess`, on this thread. */
export async function runDecodeJob(job: DecodeJob): Promise<DecodeReport> {
  const instrument = instrumentDecoding();
  const counts = { received: 0, closed: 0, opened: 0, readersClosed: 0, unhandled: 0 };
  const diagnostics: { code: string; asset: string }[] = [];
  const entries: DecodeEntry[] = [];
  const onUnhandled = () => {
    counts.unhandled += 1;
  };
  globalThis.addEventListener('unhandledrejection', onUnhandled);

  const browserAccess = createBrowserMediaAccess();
  const access: MediaAccess = {
    async open(location, options) {
      const opened = await browserAccess.open(location, options);
      if (!opened.ok) return opened;
      counts.opened += 1;
      const reader = opened.value;
      let closed = false;
      return {
        ok: true,
        value: {
          size: reader.size,
          read: (start, end, readOptions) => reader.read(start, end, readOptions),
          close() {
            if (!closed) counts.readersClosed += 1;
            closed = true;
            reader.close();
          },
        },
      };
    },
  };

  const source: MediaFrameSource = createMediaFrameSource(access, {
    ...job.options,
    onDiagnostic: (diagnostic) =>
      diagnostics.push({ code: diagnostic.code, asset: diagnostic.assetId }),
  });
  let disposed = false;
  const dispose = () => {
    disposed = true;
    source.dispose();
  };

  function start(request: DecodeRequest): Promise<Outcome> {
    const frame = source.frame(toFrameRequest(job, request)).then<Outcome, Outcome>(
      (value) => ({ kind: 'value', value }),
      (error: unknown) => ({ kind: 'error', error }),
    );
    let timer: ReturnType<typeof setTimeout> | undefined;
    const guard = new Promise<Outcome>((resolve) => {
      timer = setTimeout(() => resolve({ kind: 'hang' }), job.guardMs);
    });
    return Promise.race([frame, guard]).finally(() => clearTimeout(timer));
  }

  // Reads the frame, then closes it: the check owns what the source hands out.
  function conclude(request: DecodeRequest, outcome: Outcome): DecodeEntry {
    const stats = source.stats();
    if (outcome.kind === 'hang') return { outcome: 'hang', stats };
    if (outcome.kind === 'error') {
      const error = outcome.error;
      const code = error instanceof Error && 'code' in error ? String(error.code) : undefined;
      const message = error instanceof Error ? error.message : String(error);
      return { outcome: 'rejected', code: code ?? String(error), message, stats };
    }
    const frame = outcome.value;
    if (!frame) return { outcome: 'none', stats };
    counts.received += 1;
    if ('displayWidth' in frame) instrument.track(frame);
    try {
      return { outcome: 'frame', frame: describe(frame, request), stats };
    } finally {
      frame.close();
      counts.closed += 1;
    }
  }

  try {
    for (const step of job.steps) {
      if (step.type === 'dispose') {
        dispose();
      } else if (step.type === 'frame') {
        entries.push(conclude(step.request, await start(step.request)));
      } else {
        const running = step.requests.map(start);
        if (step.disposeAfterMs !== undefined) setTimeout(dispose, step.disposeAfterMs);
        for (const [index, request] of step.requests.entries()) {
          entries.push(conclude(request, await running[index]!));
        }
      }
    }
    if (!disposed) dispose();
    const afterDispose = source.stats();
    // Closing a decoder finishes a little after `dispose` returns; late rejections surface in the same wait.
    for (let waited = 0; waited < SETTLE_LIMIT_MS; waited += SETTLE_POLL_MS) {
      await delay(SETTLE_POLL_MS);
      if (instrument.decoders().live === 0 && instrument.openFrames() === 0) break;
    }
    return {
      entries,
      diagnostics,
      afterDispose,
      received: counts.received,
      closedByCheck: counts.closed,
      openFrames: instrument.openFrames(),
      openBitmaps: instrument.openBitmaps(),
      decoders: instrument.decoders(),
      readersOpened: counts.opened,
      readersClosed: counts.readersClosed,
      unhandledRejections: counts.unhandled,
    };
  } finally {
    dispose();
    globalThis.removeEventListener('unhandledrejection', onUnhandled);
    instrument.restore();
  }
}
