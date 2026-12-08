import { asAssetId } from '@moviemaker/core';
import { PlatformUsageError } from '@moviemaker/platform';
import type {
  MediaAccess,
  MediaReader,
  PlatformFailure,
  PlatformResult,
} from '@moviemaker/platform';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ContainerReadError } from './container';
import { createFrameSourceWith } from './frame-source';
import type { FrameSourceDeps } from './frame-source';
import { FrameSourceError } from './frame-source-error';
import { createMediaFrameSource } from './index';
import type {
  FrameSourceDiagnostic,
  FrameSourceTuning,
  MediaFrameRequest,
  MediaFrameSourceOptions,
} from './index';
import type { DecodeImage } from './photo-frame';
import type { FrameCursor, VideoFrames } from './video-frames';

function be16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

/** A JPEG header (SOI, SOF0) followed by padding; enough for the header reader. */
function jpeg(width: number, height: number, padding: number): Uint8Array<ArrayBuffer> {
  const sof = [0xff, 0xc0, ...be16(11), 8, ...be16(height), ...be16(width), 1, 1, 0x11, 0];
  const head = [0xff, 0xd8, ...sof];
  const bytes = new Uint8Array(head.length + padding);
  bytes.set(head);
  return bytes;
}

function opaqueBytes(length: number): Uint8Array<ArrayBuffer> {
  return new Uint8Array(length).fill(7);
}

class FakeVideoFrame {
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly timestamp: number;
  readonly isClone: boolean;
  closeCount = 0;
  private readonly log: FakeVideoFrame[];

  constructor(
    width: number,
    height: number,
    timestamp: number,
    isClone: boolean,
    log: FakeVideoFrame[],
  ) {
    this.displayWidth = width;
    this.displayHeight = height;
    this.timestamp = timestamp;
    this.isClone = isClone;
    this.log = log;
    log.push(this);
  }

  clone(): FakeVideoFrame {
    return new FakeVideoFrame(
      this.displayWidth,
      this.displayHeight,
      this.timestamp,
      true,
      this.log,
    );
  }

  close(): void {
    this.closeCount += 1;
  }
}

class FakeBitmap {
  readonly width: number;
  readonly height: number;
  closeCount = 0;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  close(): void {
    this.closeCount += 1;
  }
}

interface Deferred {
  readonly promise: Promise<void>;
  release(): void;
}

function gate(): Deferred {
  let release = (): void => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

const FRAME_STEP = 33_333;
const FRAME_COUNT = 30;
const TIMEOUT_MS = 1000;
const PHOTO_SIZE = { width: 4000, height: 3000 };

interface Behaviour {
  /** What every fake video answers to `canDecode`. */
  canDecode: boolean;
  canDecodeError: Error | undefined;
  /** `openVideoFrames` throws this synchronously. */
  openError: Error | undefined;
  /** Every cursor pull throws this. */
  pullError: Error | undefined;
  /** Every cursor pull waits for it. */
  pullGate: Deferred | undefined;
  /** Each cursor answers this many pulls, then never settles another. */
  hangAfterPulls: number | undefined;
  imageGate: Deferred | undefined;
  /** The size a decoded photo has when no resize is asked for. */
  natural: { width: number; height: number };
  videoDecoderAvailable: boolean;
  frameSize: { width: number; height: number };
  openFailures: Map<string, PlatformFailure>;
  openGate: Deferred | undefined;
}

interface FakeVideo {
  readonly videos: VideoFrames;
  disposed: number;
  cursorsOpen: number;
}

function setup(
  options: MediaFrameSourceOptions = {},
  files: Record<string, Uint8Array<ArrayBuffer>> = {},
) {
  const allFiles: Record<string, Uint8Array<ArrayBuffer>> = {
    'photo-a': jpeg(PHOTO_SIZE.width, PHOTO_SIZE.height, 500),
    'photo-b': jpeg(PHOTO_SIZE.width, PHOTO_SIZE.height, 501),
    'video-a': opaqueBytes(1000),
    'video-b': opaqueBytes(1001),
    'video-c': opaqueBytes(1002),
    ...files,
  };
  const behaviour: Behaviour = {
    canDecode: true,
    canDecodeError: undefined,
    openError: undefined,
    pullError: undefined,
    pullGate: undefined,
    hangAfterPulls: undefined,
    imageGate: undefined,
    natural: PHOTO_SIZE,
    videoDecoderAvailable: true,
    frameSize: { width: 320, height: 180 },
    openFailures: new Map(),
    openGate: undefined,
  };
  const frames: FakeVideoFrame[] = [];
  const held = { peak: 0 };
  const bitmaps: FakeBitmap[] = [];
  const scaled: { width: number; height: number; source: FakeVideoFrame }[] = [];
  const decodeCalls: ImageBitmapOptions[] = [];
  const videosOpened: FakeVideo[] = [];
  const readers: { closeCount: number; location: string; options: AbortSignal | undefined }[] = [];
  const diagnostics: FrameSourceDiagnostic[] = [];

  const access: MediaAccess = {
    async open(location, openOptions): Promise<PlatformResult<MediaReader>> {
      await behaviour.openGate?.promise;
      const failure = behaviour.openFailures.get(location);
      if (failure) return { ok: false, failure };
      if (openOptions?.signal?.aborted) {
        return { ok: false, failure: { code: 'aborted', message: 'aborted' } };
      }
      const bytes = allFiles[location];
      if (!bytes) return { ok: false, failure: { code: 'not-found', message: location } };
      const record = { closeCount: 0, location, options: openOptions?.signal };
      readers.push(record);
      const reader: MediaReader = {
        size: bytes.length,
        read(start, end, readOptions) {
          if (readOptions?.signal?.aborted) {
            return Promise.resolve({ ok: false, failure: { code: 'aborted', message: 'aborted' } });
          }
          return Promise.resolve({ ok: true, value: bytes.slice(start, end) });
        },
        close() {
          record.closeCount += 1;
        },
      };
      return { ok: true, value: reader };
    },
  };

  function fakeVideoFrames(): FakeVideo {
    const video: FakeVideo = {
      disposed: 0,
      cursorsOpen: 0,
      videos: {
        canDecode() {
          return behaviour.canDecodeError
            ? Promise.reject(behaviour.canDecodeError)
            : Promise.resolve(behaviour.canDecode);
        },
        keyTimeAtOrBefore: () => Promise.resolve(0),
        cursor(time): FrameCursor {
          video.cursorsOpen += 1;
          let index = Math.min(FRAME_COUNT - 1, Math.floor(time / FRAME_STEP));
          let closed = false;
          let pulls = 0;
          return {
            async next() {
              await behaviour.pullGate?.promise;
              pulls += 1;
              if (pulls > (behaviour.hangAfterPulls ?? Infinity)) {
                await new Promise<never>(() => undefined);
              }
              if (behaviour.pullError) throw behaviour.pullError;
              if (closed || index >= FRAME_COUNT) return undefined;
              const timestamp = index * FRAME_STEP;
              index += 1;
              const { width, height } = behaviour.frameSize;
              const frame = new FakeVideoFrame(width, height, timestamp, false, frames);
              const open = frames.filter((each) => !each.isClone && each.closeCount === 0).length;
              held.peak = Math.max(held.peak, open);
              return { frame: frame as unknown as VideoFrame, timestamp };
            },
            close() {
              if (closed) return;
              closed = true;
              video.cursorsOpen -= 1;
            },
          };
        },
        dispose() {
          video.disposed += 1;
        },
      },
    };
    return video;
  }

  const decodeImage: DecodeImage = async (blob, imageOptions) => {
    decodeCalls.push(imageOptions);
    await behaviour.imageGate?.promise;
    const bitmap = new FakeBitmap(
      imageOptions.resizeWidth ?? behaviour.natural.width,
      imageOptions.resizeHeight ?? behaviour.natural.height,
    );
    bitmaps.push(bitmap);
    return bitmap as unknown as ImageBitmap;
  };

  const deps: FrameSourceDeps = {
    openVideoFrames() {
      if (behaviour.openError) throw behaviour.openError;
      const video = fakeVideoFrames();
      videosOpened.push(video);
      return video.videos;
    },
    videoDecoderAvailable: () => behaviour.videoDecoderAvailable,
    scaleFrame(frame, width, height) {
      const source = frame as unknown as FakeVideoFrame;
      scaled.push({ width, height, source });
      return new FakeVideoFrame(
        width,
        height,
        source.timestamp,
        true,
        frames,
      ) as unknown as VideoFrame;
    },
    decodeImage,
  };

  const tuning: Partial<FrameSourceTuning> = { requestTimeoutMs: TIMEOUT_MS, ...options.tuning };
  const source = createFrameSourceWith(deps, access, {
    ...options,
    tuning,
    onDiagnostic: (diagnostic) => {
      diagnostics.push(diagnostic);
      options.onDiagnostic?.(diagnostic);
    },
  });

  function fingerprintOf(name: string): string {
    return `fp1-${allFiles[name]?.length ?? 0}-${'0'.repeat(64)}`;
  }

  function photo(name: string, maxSize = 8192): MediaFrameRequest {
    return {
      kind: 'photo',
      assetId: asAssetId(`asset-${name}`),
      fingerprint: fingerprintOf(name),
      media: { variant: 'original', source: name },
      maxSize,
    };
  }

  function video(name: string, sourceTime = 0, maxSize = 8192): MediaFrameRequest {
    return {
      kind: 'video',
      assetId: asAssetId(`asset-${name}`),
      fingerprint: fingerprintOf(name),
      media: { variant: 'original', source: name },
      sourceTime,
      maxSize,
    };
  }

  return {
    source,
    behaviour,
    frames,
    held,
    bitmaps,
    scaled,
    decodeCalls,
    videosOpened,
    readers,
    diagnostics,
    photo,
    video,
  };
}

type Setup = ReturnType<typeof setup>;

/** `frame`, `none` (resolved undefined), a rejection's code, or `other` for any other rejection. */
async function outcomeOf(promise: Promise<unknown>): Promise<string> {
  try {
    return (await promise) === undefined ? 'none' : 'frame';
  } catch (error) {
    return error instanceof FrameSourceError ? error.code : 'other';
  }
}

async function flush(): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
}

function closeHandedOut(result: unknown): void {
  (result as { close(): void } | undefined)?.close();
}

function expectEverythingClosed(run: Setup): void {
  expect(run.frames.filter((frame) => frame.closeCount !== 1)).toEqual([]);
  expect(run.bitmaps.filter((bitmap) => bitmap.closeCount !== 1)).toEqual([]);
  expect(run.readers.filter((reader) => reader.closeCount === 0)).toEqual([]);
  expect(
    run.videosOpened.filter((video) => video.cursorsOpen !== 0 || video.disposed === 0),
  ).toEqual([]);
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('media frame source: dispatch', () => {
  it('serves a photo request through the image decoder, not the video seam', async () => {
    const run = setup();

    const result = await run.source.frame(run.photo('photo-a'));

    expect(result).toBe(run.bitmaps[0]);
    expect(run.videosOpened).toHaveLength(0);
    expect(run.decodeCalls).toHaveLength(1);
    expect(run.source.stats()).toMatchObject({ handedOut: 1, openReaders: 0, decoders: 0 });
  });

  it('serves a video request through the pool and hands out a clone', async () => {
    const run = setup();

    const result = (await run.source.frame(
      run.video('video-a', 40_000),
    )) as unknown as FakeVideoFrame;

    expect(run.decodeCalls).toHaveLength(0);
    expect(run.videosOpened).toHaveLength(1);
    expect([result.isClone, result.timestamp]).toEqual([true, FRAME_STEP]);
    expect(run.source.stats()).toMatchObject({ handedOut: 1, openReaders: 1, decoders: 1 });
    run.source.dispose();
    result.close();
    await flush();
    expectEverythingClosed(run);
  });

  it('reuses a video slot for the next time of the same asset', async () => {
    const run = setup();

    for (const time of [0, FRAME_STEP, 2 * FRAME_STEP]) {
      closeHandedOut(await run.source.frame(run.video('video-a', time)));
    }

    expect(run.videosOpened).toHaveLength(1);
    expect(run.readers).toHaveLength(1);
  });

  it('is the browser implementation that the root exports', () => {
    expect(typeof createMediaFrameSource).toBe('function');
  });
});

describe('media frame source: maxSize', () => {
  it.each([
    ['maxSize alone', { maxSize: 2000, photoMaxSize: undefined }, { width: 2000, height: 1500 }],
    [
      'photoMaxSize below maxSize',
      { maxSize: 2000, photoMaxSize: 1000 },
      { width: 1000, height: 750 },
    ],
    [
      'maxSize below photoMaxSize',
      { maxSize: 500, photoMaxSize: 1000 },
      { width: 500, height: 375 },
    ],
  ])('limits a photo by the smaller of the two: %s', async (_label, limits, expected) => {
    const run = setup({ photoMaxSize: limits.photoMaxSize });

    await run.source.frame(run.photo('photo-a', limits.maxSize));

    expect(run.decodeCalls[0]).toMatchObject({
      resizeWidth: expected.width,
      resizeHeight: expected.height,
    });
  });

  it('does not resize a photo that already fits', async () => {
    const run = setup();

    await run.source.frame(run.photo('photo-a', 4000));

    expect(run.decodeCalls[0]?.resizeWidth).toBeUndefined();
  });

  it('draws a video frame larger than maxSize at the clamped size and closes its own copy', async () => {
    const run = setup();
    run.behaviour.frameSize = { width: 1920, height: 1080 };

    const result = (await run.source.frame(
      run.video('video-a', 0, 960),
    )) as unknown as FakeVideoFrame;

    expect(run.scaled.map(({ width, height }) => [width, height])).toEqual([[960, 540]]);
    expect([result.displayWidth, result.displayHeight]).toEqual([960, 540]);
    expect(run.scaled[0]?.source.closeCount).toBe(1);
  });

  it('hands out a video frame that fits as it is', async () => {
    const run = setup();

    await run.source.frame(run.video('video-a', 0, 320));

    expect(run.scaled).toHaveLength(0);
  });
});

describe('media frame source: resolving a request', () => {
  const failures = [
    {
      label: 'not-found',
      failure: { code: 'not-found', message: 'gone' },
      outcome: 'none',
      code: 'source-missing',
    },
    {
      label: 'permission-denied',
      failure: { code: 'permission-denied', message: 'no' },
      outcome: 'none',
      code: 'source-missing',
    },
    {
      label: 'changed',
      failure: { code: 'changed', message: 'moved' },
      outcome: 'none',
      code: 'source-changed',
    },
    {
      label: 'io-error',
      failure: { code: 'io-error', message: 'disk' },
      outcome: 'source-unreadable',
      code: 'source-unreadable',
    },
  ] satisfies { label: string; failure: PlatformFailure; outcome: string; code: string }[];

  describe.each(['photo', 'video'] as const)('a %s request', (kind) => {
    const name = kind === 'photo' ? 'photo-a' : 'video-a';
    const request = (run: Setup) => (kind === 'photo' ? run.photo(name) : run.video(name));

    it.each(failures)(
      'settles $label as $outcome and reports $code',
      async ({ failure, outcome, code }) => {
        const run = setup();
        run.behaviour.openFailures.set(name, failure);

        const settled = await outcomeOf(run.source.frame(request(run)));

        expect(settled).toBe(outcome);
        expect(run.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([code]);
        expect(run.source.stats()).toMatchObject({ openReaders: 0, decoders: 0, pending: 0 });
      },
    );

    it('settles a location nothing serves as source-missing', async () => {
      const run = setup();
      const missing = {
        ...request(run),
        media: { variant: 'original' as const, source: 'nowhere' },
      };

      const outcome = await outcomeOf(run.source.frame(missing));

      expect([outcome, run.diagnostics[0]?.code]).toEqual(['none', 'source-missing']);
    });

    it('never decodes a file whose size differs from its fingerprint', async () => {
      const run = setup();
      const stale = { ...request(run), fingerprint: `fp1-1-${'0'.repeat(64)}` };

      const outcome = await outcomeOf(run.source.frame(stale));

      expect([outcome, run.diagnostics[0]?.code]).toEqual(['none', 'source-changed']);
      expect(run.decodeCalls).toHaveLength(0);
      expect(run.videosOpened).toHaveLength(0);
      expect(run.readers.map((reader) => reader.closeCount)).toEqual([1]);
    });
  });

  it('decodes a file whose fingerprint records its size', async () => {
    const run = setup();

    const outcome = await outcomeOf(run.source.frame(run.photo('photo-a')));

    expect(outcome).toBe('frame');
  });
});

describe('media frame source: failures', () => {
  it('settles a photo that is not a JPEG or PNG as unsupported-media', async () => {
    const run = setup({}, { 'photo-text': opaqueBytes(2000) });

    const outcome = await outcomeOf(run.source.frame(run.photo('photo-text')));

    expect([outcome, run.diagnostics[0]?.code]).toEqual(['none', 'unsupported-media']);
    expect(run.decodeCalls).toHaveLength(0);
  });

  it('settles a photo above the byte cap as photo-too-large, reading nothing more', async () => {
    const run = setup({ tuning: { photoMaxBytes: 100 } });

    const outcome = await outcomeOf(run.source.frame(run.photo('photo-a')));

    expect([outcome, run.diagnostics[0]?.code]).toEqual(['none', 'photo-too-large']);
    expect(run.decodeCalls).toHaveLength(0);
  });

  it('closes a bitmap whose size disagrees with the header, and settles none', async () => {
    const run = setup();
    run.behaviour.natural = { width: 3000, height: 4000 };

    const outcome = await outcomeOf(run.source.frame(run.photo('photo-a')));

    expect([outcome, run.diagnostics[0]?.code]).toEqual(['none', 'photo-orientation-mismatch']);
    expect(run.bitmaps.map((bitmap) => bitmap.closeCount)).toEqual([1]);
  });

  it('settles a video no decoder can decode as video-codec-unsupported, and remembers it', async () => {
    const run = setup();
    run.behaviour.canDecode = false;

    const first = await outcomeOf(run.source.frame(run.video('video-a')));
    run.behaviour.canDecode = true;
    const second = await outcomeOf(run.source.frame(run.video('video-a')));

    expect([first, second]).toEqual(['none', 'none']);
    expect(run.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-codec-unsupported',
    ]);
    expect(run.videosOpened).toHaveLength(1);
    expect(run.source.stats()).toMatchObject({ openReaders: 0, decoders: 0 });
    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1]);
  });

  it('settles a video as video-codec-unsupported without reading when there is no VideoDecoder', async () => {
    const run = setup();
    run.behaviour.videoDecoderAvailable = false;

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect([outcome, run.readers.length]).toEqual(['none', 0]);
  });

  it('rejects an unreadable container as invalid-media', async () => {
    const run = setup();
    run.behaviour.canDecodeError = new Error('moov box is broken');

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('invalid-media');
    expect(run.source.stats()).toMatchObject({ openReaders: 0, decoders: 0 });
  });

  it('closes the reader and rejects as invalid-media when opening the video throws', async () => {
    const run = setup();
    run.behaviour.openError = new Error('the container cannot be opened');

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('invalid-media');
    expect(run.readers.map((reader) => reader.closeCount)).toEqual([1]);
    expect(run.source.stats()).toMatchObject({ openReaders: 0, decoders: 0 });
  });

  it('rejects a failed read during decoding as source-unreadable', async () => {
    const run = setup();
    run.behaviour.pullError = new ContainerReadError({ code: 'io-error', message: 'disk' });

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('source-unreadable');
  });

  it('rejects a decoder error as decode-failed and tears the slot down', async () => {
    const run = setup();
    run.behaviour.pullError = new Error('EncodingError');

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('decode-failed');
    expect(run.source.stats()).toMatchObject({ openReaders: 0, decoders: 0 });
    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1]);
  });

  it('rejects at once after three decode failures in a row for one asset', async () => {
    const run = setup();
    run.behaviour.pullError = new Error('EncodingError');

    const outcomes = [];
    for (let index = 0; index < 4; index += 1) {
      outcomes.push(await outcomeOf(run.source.frame(run.video('video-a'))));
    }

    expect(outcomes).toEqual(Array<string>(4).fill('decode-failed'));
    expect(run.videosOpened).toHaveLength(3);
  });

  it('counts only decode failures in a row: a good frame starts over', async () => {
    const run = setup();

    run.behaviour.pullError = new Error('EncodingError');
    await outcomeOf(run.source.frame(run.video('video-a')));
    await outcomeOf(run.source.frame(run.video('video-a')));
    run.behaviour.pullError = undefined;
    closeHandedOut(await run.source.frame(run.video('video-a')));
    run.behaviour.pullError = new Error('EncodingError');
    await outcomeOf(run.source.frame(run.video('video-a')));
    await outcomeOf(run.source.frame(run.video('video-a')));
    run.behaviour.pullError = undefined;
    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('frame');
  });

  it('rethrows what is not its own, such as a usage error', async () => {
    const run = setup();
    run.behaviour.canDecodeError = new PlatformUsageError('closed', 'the reader is closed');

    const outcome = await outcomeOf(run.source.frame(run.video('video-a')));

    expect(outcome).toBe('other');
  });

  it('reports each code once per asset, and a throwing callback does not change the outcome', async () => {
    const seen: string[] = [];
    const run = setup({
      onDiagnostic: (diagnostic) => {
        seen.push(diagnostic.code);
        throw new Error('callback failed');
      },
    });
    run.behaviour.openFailures.set('photo-a', { code: 'not-found', message: 'gone' });
    run.behaviour.openFailures.set('photo-b', { code: 'not-found', message: 'gone' });

    const outcomes = [
      await outcomeOf(run.source.frame(run.photo('photo-a'))),
      await outcomeOf(run.source.frame(run.photo('photo-a'))),
      await outcomeOf(run.source.frame(run.photo('photo-b'))),
    ];

    expect(outcomes).toEqual(['none', 'none', 'none']);
    expect(seen).toEqual(['source-missing', 'source-missing']);
    expect(run.diagnostics.map((diagnostic) => diagnostic.assetId)).toEqual([
      'asset-photo-a',
      'asset-photo-b',
    ]);
  });
});

describe('media frame source: timeouts', () => {
  it('rejects a photo that never decodes as decode-timeout, and closes the bitmap that comes late', async () => {
    const run = setup();
    const hang = gate();
    run.behaviour.imageGate = hang;

    const pending = outcomeOf(run.source.frame(run.photo('photo-a')));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    const outcome = await pending;
    hang.release();
    await flush();

    expect(outcome).toBe('decode-timeout');
    expect(run.source.stats()).toMatchObject({ pending: 0, openReaders: 0, handedOut: 0 });
    expect(run.bitmaps.map((bitmap) => bitmap.closeCount)).toEqual([1]);
  });

  it('rejects a video that never decodes as decode-timeout and tears its slot down', async () => {
    const run = setup();
    run.behaviour.pullGate = gate();

    const pending = outcomeOf(run.source.frame(run.video('video-a')));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    const outcome = await pending;

    expect(outcome).toBe('decode-timeout');
    expect(run.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(['decode-timeout']);
    expect(run.source.stats()).toMatchObject({ pending: 0, openReaders: 0, decoders: 0 });
    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1]);
  });

  it('times out a miss that waits for a prefetch pull that never settles, and recovers on a new slot', async () => {
    const run = setup();
    run.behaviour.hangAfterPulls = 2;

    expect(await outcomeOf(run.source.frame(run.video('video-a')))).toBe('frame');
    await flush();
    expect(run.source.stats()).toMatchObject({ decoders: 1, pending: 0 });

    const miss = outcomeOf(run.source.frame(run.video('video-a', 20 * FRAME_STEP)));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS);
    expect(await miss).toBe('decode-timeout');
    expect(run.source.stats()).toMatchObject({ pending: 0, openReaders: 0, decoders: 0 });
    expect(run.videosOpened.map((video) => video.cursorsOpen)).toEqual([0]);

    run.behaviour.hangAfterPulls = undefined;
    expect(await outcomeOf(run.source.frame(run.video('video-a', 20 * FRAME_STEP)))).toBe('frame');
  });

  it('counts queue time: a request waiting for a busy decoder times out too', async () => {
    const run = setup({ maxDecoders: 1 });
    const hang = gate();
    run.behaviour.pullGate = hang;

    const first = outcomeOf(run.source.frame(run.video('video-a')));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS / 2);
    const second = outcomeOf(run.source.frame(run.video('video-b')));
    await vi.advanceTimersByTimeAsync(TIMEOUT_MS / 2);
    const firstOutcome = await first;
    hang.release();
    const secondOutcome = await second;

    expect(firstOutcome).toBe('decode-timeout');
    expect(secondOutcome).toBe('frame');
  });
});

describe('media frame source: dispose', () => {
  it('settles pending photo and video requests as none and closes everything', async () => {
    const run = setup();
    const imageHang = gate();
    const pullHang = gate();
    run.behaviour.imageGate = imageHang;
    run.behaviour.pullGate = pullHang;

    const photoOutcome = outcomeOf(run.source.frame(run.photo('photo-a')));
    const videoOutcome = outcomeOf(run.source.frame(run.video('video-a')));
    await flush();
    expect(run.source.stats().pending).toBe(2);
    run.source.dispose();
    const outcomes = await Promise.all([photoOutcome, videoOutcome]);
    imageHang.release();
    pullHang.release();
    await flush();

    expect(outcomes).toEqual(['none', 'none']);
    expect(run.source.stats()).toEqual({
      decoders: 0,
      openReaders: 0,
      cachedFrames: 0,
      cachedBytes: 0,
      pending: 0,
      handedOut: 0,
    });
    expectEverythingClosed(run);
  });

  it('settles a request still waiting to open its file', async () => {
    const run = setup();
    const hang = gate();
    run.behaviour.openGate = hang;

    const outcome = outcomeOf(run.source.frame(run.video('video-a')));
    await flush();
    run.source.dispose();
    hang.release();
    await flush();

    expect(await outcome).toBe('none');
    expectEverythingClosed(run);
  });

  it('closes the decoders, cached frames and readers of idle slots', async () => {
    const run = setup();
    closeHandedOut(await run.source.frame(run.video('video-a', 0)));
    closeHandedOut(await run.source.frame(run.video('video-b', 0)));
    await flush();
    expect(run.source.stats().decoders).toBe(2);

    run.source.dispose();
    await flush();

    expect(run.source.stats()).toMatchObject({ decoders: 0, openReaders: 0, cachedFrames: 0 });
    expectEverythingClosed(run);
  });

  it('answers none at once afterwards, reading nothing, and may be called twice', async () => {
    const run = setup();
    run.source.dispose();
    run.source.dispose();

    const outcomes = [
      await outcomeOf(run.source.frame(run.photo('photo-a'))),
      await outcomeOf(run.source.frame(run.video('video-a'))),
    ];

    expect(outcomes).toEqual(['none', 'none']);
    expect(run.readers).toHaveLength(0);
    expect(run.videosOpened).toHaveLength(0);
  });
});

describe('media frame source: the decoder pool', () => {
  it('shares two decoders between assets and evicts the least recently used for a third', async () => {
    const run = setup();

    for (const name of ['video-a', 'video-b', 'video-c']) {
      closeHandedOut(await run.source.frame(run.video(name)));
    }
    await flush();

    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1, 0, 0]);
    expect(run.source.stats()).toMatchObject({ decoders: 2, openReaders: 2 });

    closeHandedOut(await run.source.frame(run.video('video-a')));
    await flush();

    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1, 1, 0, 0]);
    expect(run.source.stats().decoders).toBe(2);
  });

  it('keeps one decoder when maxDecoders is 1', async () => {
    const run = setup({ maxDecoders: 1 });

    closeHandedOut(await run.source.frame(run.video('video-a')));
    closeHandedOut(await run.source.frame(run.video('video-b')));

    expect(run.source.stats().decoders).toBe(1);
    expect(run.videosOpened.map((video) => video.disposed)).toEqual([1, 0]);
  });

  it('aggregates cached frames and bytes over the slots', async () => {
    const run = setup();

    closeHandedOut(await run.source.frame(run.video('video-a')));
    closeHandedOut(await run.source.frame(run.video('video-b')));
    await flush();
    const stats = run.source.stats();

    expect(stats.cachedFrames).toBeGreaterThan(2);
    expect(stats.cachedBytes).toBe(stats.cachedFrames * 320 * 180 * 1.5);
  });

  it('holds at most five frames per decoder whatever window tuning asks for', async () => {
    const run = setup({
      tuning: { framesBehind: 9, framesAhead: 9, cacheBytes: Number.MAX_SAFE_INTEGER },
    });
    let peak = 0;

    for (const name of ['video-a', 'video-b']) {
      for (let index = 10; index < 22; index += 1) {
        closeHandedOut(await run.source.frame(run.video(name, index * FRAME_STEP)));
        peak = Math.max(peak, run.source.stats().cachedFrames);
        await flush();
        peak = Math.max(peak, run.source.stats().cachedFrames);
      }
    }

    expect(peak).toBeGreaterThan(5);
    expect(peak).toBeLessThanOrEqual(2 * 5);
    expect(run.source.stats().cachedFrames).toBe(2 * 5);
  });

  it('keeps a window within the cap as asked', async () => {
    const run = setup({ tuning: { framesBehind: 1, framesAhead: 3 } });

    for (let index = 10; index < 20; index += 1) {
      closeHandedOut(await run.source.frame(run.video('video-a', index * FRAME_STEP)));
    }
    await flush();

    expect(run.source.stats().cachedFrames).toBe(5);
  });

  it('never holds more than five decoded frames for any tuned window from (0, 0) to (9, 9)', async () => {
    const indexes = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 26, 29, 5, 6, 7, 6, 5];
    for (let framesBehind = 0; framesBehind <= 9; framesBehind += 1) {
      for (let framesAhead = 0; framesAhead <= 9; framesAhead += 1) {
        const run = setup({
          tuning: { framesBehind, framesAhead, cacheBytes: Number.MAX_SAFE_INTEGER },
        });
        let peak = 0;
        for (const index of indexes) {
          closeHandedOut(await run.source.frame(run.video('video-a', index * FRAME_STEP)));
          peak = Math.max(peak, run.source.stats().cachedFrames);
          await flush();
          peak = Math.max(peak, run.source.stats().cachedFrames);
        }
        const window = `(${framesBehind}, ${framesAhead})`;
        expect([window, Math.max(peak, run.held.peak) <= 5]).toEqual([window, true]);
        run.source.dispose();
      }
    }
  });
});

describe('media frame source: every request settles', () => {
  it('settles 400 seeded requests over five files and closes every object after dispose', async () => {
    const random = mulberry32(20_261_207);
    const run = setup();
    const names = ['photo-a', 'photo-b', 'video-a', 'video-b', 'video-c', 'missing'];
    const results: unknown[] = [];
    let settledCount = 0;

    for (let batch = 0; batch < 80; batch += 1) {
      const calls: Promise<unknown>[] = [];
      for (let count = 0; count < 5; count += 1) {
        const name = names[Math.floor(random() * names.length)] ?? 'missing';
        const time = Math.floor(random() * FRAME_COUNT) * FRAME_STEP + Math.floor(random() * 3);
        const request = name.startsWith('photo')
          ? run.photo(name, 2000)
          : run.video(name, time, 200);
        calls.push(
          run.source.frame(request).then(
            (result) => {
              settledCount += 1;
              results.push(result);
            },
            () => {
              settledCount += 1;
            },
          ),
        );
      }
      if (batch === 79) run.source.dispose();
      await Promise.all(calls);
      expect(run.source.stats().decoders).toBeLessThanOrEqual(2);
    }
    await flush();
    for (const result of results) closeHandedOut(result);

    expect(settledCount).toBe(400);
    expect(run.source.stats()).toMatchObject({ decoders: 0, openReaders: 0, pending: 0 });
    expectEverythingClosed(run);
  });
});
