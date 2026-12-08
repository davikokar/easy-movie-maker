import { describe, expect, it } from 'vitest';

import type { Rotation } from '@moviemaker/core';
import type { MediaAccess } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import { FrameRequestError } from '../frame-request-error';
import { FrameSourceError } from '../frame-source-error';
import type { MediaFrame, MediaFrameRequest } from '../frame-source';
import { openThumbnailCache, thumbnailEntryName } from './cache';
import type { CacheOptions, ThumbnailCache, ThumbnailKey, ThumbnailSide } from './cache';
import { JobFailure, createJobScheduler } from './scheduler';
import type { SchedulerOutcome } from './scheduler';
import { createThumbnailJob, submitThumbnailJob, thumbnailJobKey } from './thumbnail-job';
import type { ThumbnailJobDeps, ThumbnailJobInput, ThumbnailJobOutput } from './thumbnail-job';
import { frameSize, thumbnailSize } from './thumbnail-imaging';
import type { ThumbnailImaging } from './thumbnail-imaging';

const AREA_PREFIX = 'memory:app/cache/';

function fp(n: number): string {
  return `fp1-${1000 + n}-${n.toString(16).padStart(64, '0')}`;
}

function be16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

/** A JPEG (SOI, SOF0, EOI) that the header reader and the cache accept. */
function jpeg(width: number, height: number): Uint8Array<ArrayBuffer> {
  const sof = [0xff, 0xc0, ...be16(11), 8, ...be16(height), ...be16(width), 1, 1, 0x11, 0];
  return new Uint8Array([0xff, 0xd8, ...sof, 0, 0, 0, 0, 0xff, 0xd9]);
}

class FakeFrame {
  closeCount = 0;
  constructor(
    readonly displayWidth: number,
    readonly displayHeight: number,
  ) {}
  close(): void {
    this.closeCount += 1;
  }
}

class FakePhoto {
  closeCount = 0;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}
  close(): void {
    this.closeCount += 1;
  }
}

interface FramesOptions {
  /** The frame source's own size, whatever `maxSize` says. */
  readonly width?: number;
  readonly height?: number;
  readonly answer?: 'frame' | 'none' | Error;
  /** Runs while the request is pending. */
  readonly during?: () => void;
}

function createFrames(options: FramesOptions = {}) {
  const requests: MediaFrameRequest[] = [];
  const created: (FakeFrame | FakePhoto)[] = [];
  return {
    requests,
    created,
    closed: () => created.filter((frame) => frame.closeCount === 1).length,
    doubleClosed: () => created.filter((frame) => frame.closeCount > 1).length,
    async frame(request: MediaFrameRequest): Promise<MediaFrame | undefined> {
      requests.push(request);
      await Promise.resolve();
      options.during?.();
      if (options.answer instanceof Error) throw options.answer;
      if (options.answer === 'none') return undefined;
      const width = options.width ?? 192;
      const height = options.height ?? 108;
      const made =
        request.kind === 'photo' ? new FakePhoto(width, height) : new FakeFrame(width, height);
      created.push(made);
      return made as unknown as MediaFrame;
    },
  };
}

interface Drawn {
  readonly width: number;
  readonly height: number;
  readonly rotation: Rotation;
  readonly frameClosedWhenDrawn: number;
}

function createImaging(options: { during?: () => void; fails?: boolean } = {}) {
  const drawn: Drawn[] = [];
  const imaging: ThumbnailImaging = {
    draw(frame, width, height, rotation) {
      drawn.push({
        width,
        height,
        rotation,
        frameClosedWhenDrawn: (frame as unknown as FakeFrame).closeCount,
      });
      options.during?.();
      if (options.fails) throw new Error('the canvas broke');
      return {
        width,
        height,
        async encodeJpeg() {
          await Promise.resolve();
          options.during?.();
          return jpeg(width, height);
        },
      };
    },
  };
  return { imaging, drawn };
}

interface Rig {
  readonly platform: FakePlatform;
  readonly cache: ThumbnailCache;
  readonly frames: ReturnType<typeof createFrames>;
  readonly drawing: ReturnType<typeof createImaging>;
  readonly deps: ThumbnailJobDeps;
}

async function rig(
  options: {
    frames?: FramesOptions;
    imaging?: Parameters<typeof createImaging>[0];
    wrapCache?: (cache: ThumbnailCache) => ThumbnailJobDeps['cache'];
    wrapAccess?: (access: MediaAccess) => MediaAccess;
  } = {},
): Promise<Rig> {
  const platform = createFakePlatform();
  const opened = await openThumbnailCache({
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
  });
  if (!opened.ok) throw new Error(opened.failure.message);
  const frames = createFrames(options.frames);
  const drawing = createImaging(options.imaging);
  const cache = options.wrapCache?.(opened.value) ?? opened.value;
  const access = options.wrapAccess?.(platform.mediaAccess) ?? platform.mediaAccess;
  return {
    platform,
    cache: opened.value,
    frames,
    drawing,
    deps: { frames, cache, access, imaging: drawing.imaging },
  };
}

function video(overrides: Partial<ThumbnailJobInput> = {}): ThumbnailJobInput {
  return {
    location: 'memory:media/clip.mp4',
    fingerprint: fp(1),
    media: 'video',
    rotation: 0,
    time: 1_250_000,
    side: 192,
    ...overrides,
  };
}

function photo(overrides: Partial<ThumbnailJobInput> = {}): ThumbnailJobInput {
  return {
    location: 'memory:media/pic.jpg',
    fingerprint: fp(2),
    media: 'photo',
    rotation: 0,
    side: 192,
    ...overrides,
  };
}

/** Runs the job under a real scheduler, as the worker does. */
async function outcomeOf(
  deps: ThumbnailJobDeps,
  input: ThumbnailJobInput,
): Promise<SchedulerOutcome<ThumbnailJobOutput>> {
  const scheduler = createJobScheduler();
  try {
    return await submitThumbnailJob(scheduler, deps, input).outcome;
  } finally {
    scheduler.dispose();
  }
}

function doneOf(outcome: SchedulerOutcome<ThumbnailJobOutput>): ThumbnailJobOutput {
  if (outcome.status !== 'done') throw new Error(`expected done, got ${outcome.status}`);
  return outcome.output;
}

function failedCode(outcome: SchedulerOutcome<unknown>): string {
  if (outcome.status !== 'failed') throw new Error(`expected failed, got ${outcome.status}`);
  return outcome.code;
}

function cacheEntries(platform: FakePlatform): string[] {
  return [...platform.memory.files.keys()].filter((name) => name.startsWith(AREA_PREFIX));
}

function entryLocation(key: ThumbnailKey): string {
  const named = thumbnailEntryName(key);
  if (!named.ok) throw new Error(named.failure.message);
  return AREA_PREFIX + named.value;
}

describe('a thumbnail job that misses the cache', () => {
  it('draws the frame from the frame source at the side and the time bucket, then stores it', async () => {
    const { deps, frames, drawing, platform } = await rig();
    const progress: number[] = [];
    const job = createThumbnailJob(deps, video({ time: 1_299_999 }));
    const output = await job.run(new AbortController().signal, (fraction) =>
      progress.push(fraction),
    );

    expect(frames.requests).toEqual([
      {
        kind: 'video',
        assetId: fp(1),
        fingerprint: fp(1),
        media: { variant: 'original', source: 'memory:media/clip.mp4' },
        maxSize: 192,
        sourceTime: 1_200_000,
      },
    ]);
    expect(output).toEqual({
      location: entryLocation({ fingerprint: fp(1), side: 192, time: 1_299_999 }),
      width: 192,
      height: 108,
      cached: false,
    });
    expect(drawing.drawn).toHaveLength(1);
    expect(platform.memory.files.get(output.location)?.bytes).toEqual(jpeg(192, 108));
    expect(progress.at(-1)).toBe(1);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
  });

  it('asks a photo for its picture without a time and ignores the rotation', async () => {
    const { deps, frames, drawing } = await rig({ frames: { width: 160, height: 90 } });
    const output = doneOf(await outcomeOf(deps, photo({ rotation: 90 })));

    expect(frames.requests[0]).toMatchObject({ kind: 'photo', maxSize: 192 });
    expect(frames.requests[0]).not.toHaveProperty('sourceTime');
    expect(drawing.drawn[0]?.rotation).toBe(0);
    expect(output).toMatchObject({ width: 160, height: 90, cached: false });
  });

  it('scales the picture to the side, never above its own size', async () => {
    const big = await rig({ frames: { width: 640, height: 360 } });
    expect(doneOf(await outcomeOf(big.deps, video()))).toMatchObject({ width: 192, height: 108 });

    const small = await rig({ frames: { width: 100, height: 50 } });
    expect(doneOf(await outcomeOf(small.deps, video({ side: 384 })))).toMatchObject({
      width: 100,
      height: 50,
    });
  });

  it.each([
    [0, 192, 144],
    [90, 144, 192],
    [180, 192, 144],
    [270, 144, 192],
  ] as const)(
    'turns a landscape video by %i degrees clockwise to %i x %i',
    async (rotation, w, h) => {
      const { deps, drawing } = await rig({ frames: { width: 400, height: 300 } });
      const output = doneOf(await outcomeOf(deps, video({ rotation })));

      expect(drawing.drawn[0]).toMatchObject({ rotation, width: w, height: h });
      expect(output).toMatchObject({ width: w, height: h });
    },
  );

  it('draws before it closes the frame, and closes it once', async () => {
    const { deps, frames, drawing } = await rig();
    doneOf(await outcomeOf(deps, video()));

    expect(drawing.drawn[0]?.frameClosedWhenDrawn).toBe(0);
    expect(frames.created).toHaveLength(1);
    expect(frames.closed()).toBe(1);
  });
});

describe('a thumbnail job that hits the cache', () => {
  it('answers from the entry without opening the frame source', async () => {
    const { deps, frames, drawing } = await rig();
    const first = doneOf(await outcomeOf(deps, video()));
    const second = doneOf(await outcomeOf(deps, video()));

    expect(second).toEqual({ ...first, cached: true });
    expect(frames.requests).toHaveLength(1);
    expect(drawing.drawn).toHaveLength(1);
  });

  it('serves another location of the same file, and the same tenth of a second', async () => {
    const { deps, frames } = await rig();
    const first = doneOf(await outcomeOf(deps, video({ time: 1_200_000 })));
    const second = doneOf(
      await outcomeOf(deps, video({ location: 'memory:other/copy.mp4', time: 1_299_999 })),
    );

    expect(second.cached).toBe(true);
    expect(second.location).toBe(first.location);
    expect(frames.requests).toHaveLength(1);
  });

  it('misses for another side, another time bucket, and another file', async () => {
    const { deps, frames } = await rig();
    doneOf(await outcomeOf(deps, video()));
    doneOf(await outcomeOf(deps, video({ side: 96 })));
    doneOf(await outcomeOf(deps, video({ time: 1_350_000 })));
    doneOf(await outcomeOf(deps, video({ fingerprint: fp(9) })));

    expect(frames.requests).toHaveLength(4);
  });

  it('recomputes an entry whose header cannot be read', async () => {
    const { deps, frames, platform } = await rig();
    const first = doneOf(await outcomeOf(deps, photo()));
    const stored = platform.memory.files.get(first.location);
    if (!stored) throw new Error('no entry');
    stored.bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0xff, 0xd9]);

    expect(doneOf(await outcomeOf(deps, photo())).cached).toBe(false);
    expect(frames.requests).toHaveLength(2);
  });
});

describe('thumbnail job failures', () => {
  it('maps a frame source that gives no picture to source-unavailable', async () => {
    const { deps, platform } = await rig({ frames: { answer: 'none' } });
    const outcome = await outcomeOf(deps, video());

    expect(failedCode(outcome)).toBe('source-unavailable');
    expect(cacheEntries(platform)).toEqual([]);
  });

  it('maps a frame source error to source-unavailable with its code in the message', async () => {
    const error = new FrameSourceError('decode-failed', 'the decoder broke');
    const { deps } = await rig({ frames: { answer: error } });
    const outcome = await outcomeOf(deps, video());

    expect(failedCode(outcome)).toBe('source-unavailable');
    expect(outcome).toMatchObject({ message: expect.stringContaining('decode-failed') as string });
  });

  it('maps a frame source timeout to source-unavailable', async () => {
    const error = new FrameRequestError('timeout', 'too slow');
    const { deps } = await rig({ frames: { answer: error } });

    expect(failedCode(await outcomeOf(deps, video()))).toBe('source-unavailable');
  });

  it('maps any other throw of the frame source to failed', async () => {
    const { deps } = await rig({ frames: { answer: new TypeError('odd') } });

    expect(failedCode(await outcomeOf(deps, video()))).toBe('failed');
  });

  it('maps a canvas that throws to failed, and still closes the frame once', async () => {
    const { deps, frames, platform } = await rig({ imaging: { fails: true } });
    const outcome = await outcomeOf(deps, video());

    expect(failedCode(outcome)).toBe('failed');
    expect(frames.created).toHaveLength(1);
    expect(frames.closed()).toBe(1);
    expect(cacheEntries(platform)).toEqual([]);
  });

  it('maps a cache that cannot store to failed, naming the cache failure', async () => {
    const { deps, frames } = await rig({
      wrapCache: (cache) => ({
        get: (key, options) => cache.get(key, options),
        put: () =>
          Promise.resolve({
            ok: false,
            failure: { code: 'no-space', message: 'the disk is full' },
          }),
      }),
    });
    const outcome = await outcomeOf(deps, video());

    expect(failedCode(outcome)).toBe('failed');
    expect(outcome).toMatchObject({ message: expect.stringContaining('no-space') as string });
    expect(frames.closed()).toBe(1);
  });

  it.each([
    ['a side that is not one of the three', { side: 100 as ThumbnailSide }],
    ['a video without a time', { time: undefined as unknown as number }],
    ['a negative time', { time: -1 }],
    ['a fingerprint of no format', { fingerprint: 'fp1-nothing' }],
    ['a rotation of 45', { rotation: 45 as Rotation }],
    ['an empty location', { location: '' }],
    ['audio', { media: 'audio' as 'photo' }],
  ])('fails %s as invalid-input before any read', async (_name, overrides) => {
    const { deps, frames } = await rig();
    const input = { ...video(), ...overrides } as ThumbnailJobInput;

    expect(failedCode(await outcomeOf(deps, input))).toBe('invalid-input');
    expect(frames.requests).toEqual([]);
  });

  it('does not throw when built from a bad input', () => {
    const input = { ...video(), side: 100 } as unknown as ThumbnailJobInput;

    expect(() => createThumbnailJob({} as ThumbnailJobDeps, input)).not.toThrow();
  });
});

describe('thumbnail job abort', () => {
  type Point = 'cache-get' | 'frame' | 'draw' | 'encode' | 'cache-put' | 'frame-rejects';

  async function abortAt(point: Point) {
    const controller = new AbortController();
    const abort = (): void => controller.abort();
    const made = await rig({
      frames: {
        during: point === 'frame' || point === 'frame-rejects' ? abort : undefined,
        answer: point === 'frame-rejects' ? new FrameRequestError('aborted', 'gone') : undefined,
      },
      imaging: { during: point === 'draw' || point === 'encode' ? abort : undefined },
      wrapCache: (cache) => ({
        async get(key: ThumbnailKey, options?: CacheOptions) {
          if (point === 'cache-get') abort();
          return cache.get(key, options);
        },
        async put(key: ThumbnailKey, bytes: Uint8Array, options?: CacheOptions) {
          if (point === 'cache-put') abort();
          return cache.put(key, bytes, options);
        },
      }),
    });
    const job = createThumbnailJob(made.deps, video());
    const rejection = await job
      .run(controller.signal, () => undefined)
      .then(
        () => undefined,
        (error: unknown) => error,
      );
    return { ...made, rejection };
  }

  it.each(['cache-get', 'frame', 'draw', 'encode', 'cache-put', 'frame-rejects'] as const)(
    'aborting during the %s step stops the job, closes every frame once, and stores nothing',
    async (point) => {
      const { rejection, frames, platform } = await abortAt(point);

      expect(rejection).toBeInstanceOf(JobFailure);
      expect((rejection as JobFailure).code).toBe('aborted');
      expect(frames.closed()).toBe(frames.created.length);
      expect(frames.doubleClosed()).toBe(0);
      expect(cacheEntries(platform)).toEqual([]);
    },
  );

  it('aborting while it reads a stored entry stops before the frame source', async () => {
    const controller = new AbortController();
    const { deps, cache, frames } = await rig({
      wrapAccess: (access) => ({
        open: (location, options) => {
          controller.abort();
          return access.open(location, options);
        },
      }),
    });
    const seeded = await cache.put(
      { fingerprint: fp(1), side: 192, time: 1_250_000 },
      jpeg(192, 108),
    );
    expect(seeded.ok).toBe(true);

    const job = createThumbnailJob(deps, video());
    await expect(job.run(controller.signal, () => undefined)).rejects.toMatchObject({
      code: 'aborted',
    });
    expect(frames.requests).toEqual([]);
  });

  it('a cancelled job under the scheduler ends cancelled with its frame closed', async () => {
    const scheduler = createJobScheduler();
    let cancel = (): void => undefined;
    const { deps, frames } = await rig({ frames: { during: () => cancel() } });
    const job = submitThumbnailJob(scheduler, deps, video());
    cancel = () => job.cancel();

    expect(await job.outcome).toEqual({ status: 'cancelled' });
    expect(frames.closed()).toBe(frames.created.length);
    scheduler.dispose();
  });
});

describe('thumbnail jobs under the scheduler', () => {
  it('runs a user job before earlier background jobs', async () => {
    const scheduler = createJobScheduler({ concurrency: 1 });
    const { deps, frames } = await rig();
    let release: () => void = () => undefined;
    const blocker = scheduler.submit({
      run: () => new Promise<void>((resolve) => (release = resolve)),
    });

    const background = [fp(11), fp(12)].map((fingerprint) =>
      submitThumbnailJob(scheduler, deps, video({ fingerprint }), { priority: 'background' }),
    );
    const user = submitThumbnailJob(scheduler, deps, video({ fingerprint: fp(13) }), {
      priority: 'user',
    });
    release();
    await Promise.all([blocker.outcome, user.outcome, ...background.map((job) => job.outcome)]);

    expect(frames.requests.map((request) => request.fingerprint)).toEqual([fp(13), fp(11), fp(12)]);
    scheduler.dispose();
  });

  it('can raise a queued job to user priority', async () => {
    const scheduler = createJobScheduler({ concurrency: 1 });
    const { deps, frames } = await rig();
    let release: () => void = () => undefined;
    const blocker = scheduler.submit({
      run: () => new Promise<void>((resolve) => (release = resolve)),
    });
    const first = submitThumbnailJob(scheduler, deps, video({ fingerprint: fp(21) }), {
      priority: 'normal',
    });
    const second = submitThumbnailJob(scheduler, deps, video({ fingerprint: fp(22) }), {
      priority: 'background',
    });
    second.setPriority('user');
    release();
    await Promise.all([blocker.outcome, first.outcome, second.outcome]);

    expect(frames.requests.map((request) => request.fingerprint)).toEqual([fp(22), fp(21)]);
    scheduler.dispose();
  });

  it('shares one run between two submissions of one picture', async () => {
    const scheduler = createJobScheduler();
    const { deps, frames } = await rig();
    const a = submitThumbnailJob(scheduler, deps, video({ location: 'memory:a.mp4' }));
    const b = submitThumbnailJob(
      scheduler,
      deps,
      video({ location: 'memory:b.mp4', time: 1_299_000 }),
    );

    expect(doneOf(await a.outcome)).toEqual(doneOf(await b.outcome));
    expect(frames.requests).toHaveLength(1);
    scheduler.dispose();
  });

  it('reports progress through the scheduler', async () => {
    const scheduler = createJobScheduler();
    const { deps } = await rig();
    const progress: number[] = [];
    const job = submitThumbnailJob(scheduler, deps, video(), {
      onProgress: (f) => progress.push(f),
    });
    await job.outcome;

    expect(progress.length).toBeGreaterThan(0);
    expect(progress.every((fraction) => fraction >= 0 && fraction <= 1)).toBe(true);
    scheduler.dispose();
  });

  it('times out as job-timeout', async () => {
    const scheduler = createJobScheduler();
    const { deps } = await rig();
    const stuck: ThumbnailJobDeps = {
      ...deps,
      frames: { frame: () => new Promise(() => undefined) },
    };
    const job = createThumbnailJob(stuck, video());
    const submitted = scheduler.submit({ ...job, timeoutMs: 5 });

    expect(failedCode(await submitted.outcome)).toBe('job-timeout');
    scheduler.dispose();
  });
});

describe('thumbnailJobKey', () => {
  it('is one key for a fingerprint, side, and tenth of a second, whatever the location', () => {
    expect(thumbnailJobKey(video({ time: 1_200_000 }))).toBe(
      thumbnailJobKey(video({ time: 1_299_999, location: 'memory:elsewhere.mp4' })),
    );
    expect(thumbnailJobKey(video({ time: 1_300_000 }))).not.toBe(thumbnailJobKey(video()));
    expect(thumbnailJobKey(video({ side: 96 }))).not.toBe(thumbnailJobKey(video()));
    expect(thumbnailJobKey(video({ fingerprint: fp(5) }))).not.toBe(thumbnailJobKey(video()));
    expect(thumbnailJobKey(photo())).not.toBe(thumbnailJobKey(video()));
  });
});

describe('thumbnailSize', () => {
  it('keeps the aspect ratio and never goes below one pixel', () => {
    expect(thumbnailSize({ width: 4000, height: 3000 }, 0, 96)).toEqual({ width: 96, height: 72 });
    expect(thumbnailSize({ width: 10_000, height: 3 }, 0, 96)).toEqual({ width: 96, height: 1 });
    expect(thumbnailSize({ width: 40, height: 30 }, 0, 96)).toEqual({ width: 40, height: 30 });
  });

  it('swaps the sides for a quarter turn', () => {
    expect(thumbnailSize({ width: 400, height: 300 }, 90, 192)).toEqual({
      width: 144,
      height: 192,
    });
    expect(thumbnailSize({ width: 400, height: 300 }, 180, 192)).toEqual({
      width: 192,
      height: 144,
    });
  });

  it('reads the size of a video frame and of a bitmap', () => {
    expect(frameSize(new FakeFrame(7, 5) as unknown as MediaFrame)).toEqual({
      width: 7,
      height: 5,
    });
    expect(frameSize(new FakePhoto(3, 2) as unknown as MediaFrame)).toEqual({
      width: 3,
      height: 2,
    });
  });
});
