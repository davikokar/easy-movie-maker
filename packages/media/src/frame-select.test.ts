import { describe, expect, it } from 'vitest';

import { FrameRequestError } from './frame-request-error';
import { createFrameSelector } from './frame-select';
import type { FrameSelector } from './frame-select';
import {
  CACHE_BYTES_PER_PIXEL,
  DEFAULT_MAX_DECODERS,
  FRAME_SOURCE_TUNING,
  slotCacheBytes,
} from './frame-tuning';
import type { FrameCursor, VideoFrames } from './video-frames';

class FakeFrame {
  readonly displayWidth: number;
  readonly displayHeight: number;
  readonly timestamp: number;
  readonly isClone: boolean;
  closeCount = 0;
  private readonly log: FakeFrame[];

  constructor(timestamp: number, isClone: boolean, log: FakeFrame[], width = 16, height = 9) {
    this.displayWidth = width;
    this.displayHeight = height;
    this.timestamp = timestamp;
    this.isClone = isClone;
    this.log = log;
    log.push(this);
  }

  clone(): FakeFrame {
    if (this.closeCount > 0) throw new Error('InvalidStateError: the frame is closed');
    return new FakeFrame(this.timestamp, true, this.log, this.displayWidth, this.displayHeight);
  }

  close(): void {
    this.closeCount += 1;
  }
}

const FRAME_BYTES = 16 * 9 * 1.5;

interface FakeVideoOptions {
  readonly keyEvery?: number;
  readonly startEarly?: boolean;
  readonly deliverAfterClose?: boolean;
  readonly width?: number;
  readonly height?: number;
}

function gate() {
  let release = (): void => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

/** A video whose frames sit at `timestamps`, every `keyEvery`-th a key frame; it counts what it is asked. */
function fakeVideo(timestamps: readonly number[], options: FakeVideoOptions = {}) {
  const { keyEvery = 30, startEarly = false, deliverAfterClose = false } = options;
  const { width = 16, height = 9 } = options;
  const log: FakeFrame[] = [];
  const counts = {
    cursors: 0,
    open: 0,
    maxOpen: 0,
    pulls: 0,
    keyQueries: 0,
    disposed: 0,
    maxHeld: 0,
  };
  const hooks = {
    beforeNext: undefined as (() => void) | undefined,
    gateNext: undefined as (() => Promise<void>) | undefined,
    gateKey: undefined as (() => Promise<void>) | undefined,
    failNext: false,
  };
  const keyTimes = timestamps.filter((_, index) => index % keyEvery === 0);
  const containing = (time: number): number => {
    let found = 0;
    timestamps.forEach((timestamp, index) => {
      if (timestamp <= time) found = index;
    });
    return found;
  };

  const videos: VideoFrames = {
    canDecode: () => Promise.resolve(true),
    async keyTimeAtOrBefore(time) {
      counts.keyQueries += 1;
      await hooks.gateKey?.();
      return keyTimes.filter((keyTime) => keyTime <= time).at(-1);
    },
    cursor(time): FrameCursor {
      counts.cursors += 1;
      counts.open += 1;
      counts.maxOpen = Math.max(counts.maxOpen, counts.open);
      let index = Math.max(0, containing(time) - (startEarly ? 1 : 0));
      let closed = false;
      return {
        async next() {
          counts.pulls += 1;
          hooks.beforeNext?.();
          await hooks.gateNext?.();
          if (hooks.failNext) {
            hooks.failNext = false;
            throw new Error('decode failed');
          }
          const timestamp = timestamps[index];
          if ((closed && !deliverAfterClose) || timestamp === undefined) return undefined;
          index += 1;
          const frame = new FakeFrame(timestamp, false, log, width, height);
          const held = log.filter((each) => !each.isClone && each.closeCount === 0).length;
          counts.maxHeld = Math.max(counts.maxHeld, held);
          return { frame: frame as unknown as VideoFrame, timestamp };
        },
        close() {
          if (closed) return;
          closed = true;
          counts.open -= 1;
        },
      };
    },
    dispose() {
      counts.disposed += 1;
    },
  };
  return { videos, log, counts, hooks };
}

function selectorFor(
  video: ReturnType<typeof fakeVideo>,
  limits: { framesBehind?: number; framesAhead?: number; byteLimit?: number } = {},
): FrameSelector {
  return createFrameSelector(video.videos, {
    framesBehind: 2,
    framesAhead: 2,
    byteLimit: Number.MAX_SAFE_INTEGER,
    ...limits,
  });
}

async function flush(): Promise<void> {
  for (let turn = 0; turn < 60; turn += 1) await Promise.resolve();
}

/** The timestamp of the frame answered at `time`, the caller's clone closed. */
async function answerAt(
  selector: FrameSelector,
  time: number,
  signal?: AbortSignal,
): Promise<number | undefined> {
  const frame = (await selector.frameAt(time, signal)) as unknown as FakeFrame | undefined;
  if (!frame) return undefined;
  expect(frame.isClone).toBe(true);
  frame.close();
  return frame.timestamp;
}

/** Frames still being decoded when a selector is disposed land and are closed a few turns later. */
async function expectNoLeaks(log: readonly FakeFrame[], counts: { open: number }): Promise<void> {
  await flush();
  expect(counts.open).toBe(0);
  expect(log.filter((frame) => frame.closeCount !== 1)).toEqual([]);
}

const ntsc = (count: number): number[] =>
  Array.from({ length: count }, (_, k) => Math.round((k * 1_001_000) / 30));

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function expectedAt(timestamps: readonly number[], time: number): number | undefined {
  return timestamps.filter((timestamp) => timestamp <= time).at(-1) ?? timestamps[0];
}

describe('frame selection: which frame is presented', () => {
  const timestamps = ntsc(20);

  function boundaryRequests(): { time: number; expected: number }[] {
    const requests: { time: number; expected: number }[] = [];
    timestamps.forEach((timestamp, k) => {
      const next = timestamps[k + 1];
      requests.push({ time: timestamp, expected: timestamp });
      if (k > 0) requests.push({ time: timestamp - 1, expected: timestamps[k - 1] as number });
      if (next === undefined) {
        requests.push({ time: timestamp + 1, expected: timestamp });
        requests.push({ time: timestamp + 5_000_000, expected: timestamp });
      } else {
        requests.push({ time: timestamp + 1, expected: timestamp });
        requests.push({ time: Math.floor((timestamp + next) / 2), expected: timestamp });
        requests.push({ time: next - 1, expected: timestamp });
      }
    });
    return requests;
  }

  it('picks the last frame at or before the time, 1 µs either side of every 29.97 timestamp, in order', async () => {
    const video = fakeVideo(timestamps, { keyEvery: 5 });
    const selector = selectorFor(video);
    for (const { time, expected } of boundaryRequests()) {
      expect(await answerAt(selector, time)).toBe(expected);
    }
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('picks the same frames in seeded random order', async () => {
    const video = fakeVideo(timestamps, { keyEvery: 5 });
    const selector = selectorFor(video);
    const random = mulberry32(7);
    const requests = boundaryRequests()
      .map((request) => ({ request, order: random() }))
      .sort((a, b) => a.order - b.order);
    for (const { request } of requests) {
      expect(await answerAt(selector, request.time)).toBe(request.expected);
    }
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('uses the next frame only for its start, not a frame duration, so gaps and uneven intervals hold', async () => {
    const uneven = [0, 7, 8, 1000, 1_000_000];
    const video = fakeVideo(uneven, { keyEvery: 2 });
    const selector = selectorFor(video);
    const asked = [0, 6, 7, 7, 8, 999, 1000, 999_999, 1_000_000, 9_000_000, 8, 6, 0];
    for (const time of asked) expect(await answerAt(selector, time)).toBe(expectedAt(uneven, time));
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('answers the first frame for a time before it, again from the cache', async () => {
    const video = fakeVideo([5000, 38_333, 71_666, 105_000, 138_333], { keyEvery: 2 });
    const selector = selectorFor(video);
    expect(await answerAt(selector, 0)).toBe(5000);
    expect(await answerAt(selector, 4999)).toBe(5000);
    expect(await answerAt(selector, 5000)).toBe(5000);
    expect(await answerAt(selector, 40_000)).toBe(38_333);
    expect(await answerAt(selector, 0)).toBe(5000);
    expect(video.counts.cursors).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('holds the last frame from its timestamp on and frees the decoder', async () => {
    const video = fakeVideo(ntsc(6), { keyEvery: 3 });
    const selector = selectorFor(video);
    const last = ntsc(6)[5] as number;
    expect(await answerAt(selector, last)).toBe(last);
    await flush();
    expect(await answerAt(selector, last + 10_000_000)).toBe(last);
    expect(video.counts.open).toBe(0);
    expect(selector.stats().cursors).toBe(0);
    expect(await answerAt(selector, last + 1)).toBe(last);
    expect(video.counts.cursors).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('answers undefined for a video with no frames, and frees the decoder', async () => {
    const video = fakeVideo([]);
    const selector = selectorFor(video);
    expect(await answerAt(selector, 0)).toBeUndefined();
    expect(video.counts.open).toBe(0);
    selector.dispose();
  });

  it('corrects a cursor that starts one frame early', async () => {
    const video = fakeVideo(ntsc(40), { keyEvery: 10, startEarly: true });
    const selector = selectorFor(video);
    const all = ntsc(40);
    for (const index of [20, 3, 21, 35, 0, 39]) {
      const timestamp = all[index] as number;
      expect(await answerAt(selector, timestamp)).toBe(timestamp);
      expect(await answerAt(selector, timestamp + 1)).toBe(timestamp);
    }
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });
});

describe('frame selection: seeking and reuse', () => {
  const all = ntsc(120);

  it('plays a sequence on one cursor, decoding each frame once', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video);
    for (let index = 0; index < 100; index += 1) {
      expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
    }
    expect(video.counts.cursors).toBe(1);
    expect(video.log.filter((frame) => !frame.isClone).length).toBeLessThanOrEqual(103);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('plays a sequence at half the frame rate on one cursor, closing the frames it passes', async () => {
    const video = fakeVideo(all, { keyEvery: 40 });
    const selector = selectorFor(video);
    for (let index = 0; index < 110; index += 3) {
      expect(await answerAt(selector, (all[index] as number) + 5)).toBe(all[index]);
    }
    expect(video.counts.cursors).toBe(1);
    expect(selector.stats().cachedFrames).toBeLessThanOrEqual(6);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('advances within a group of pictures, re-seeks across a key frame and for a far backward jump', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video);
    expect(await answerAt(selector, all[0] as number)).toBe(all[0]);
    await flush();
    expect(await answerAt(selector, all[10] as number)).toBe(all[10]);
    expect(video.counts.cursors).toBe(1);
    expect(await answerAt(selector, all[70] as number)).toBe(all[70]);
    expect(video.counts.cursors).toBe(2);
    expect(await answerAt(selector, all[5] as number)).toBe(all[5]);
    expect(video.counts.cursors).toBe(3);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('answers a small backward step from the cache without a cursor call', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video);
    for (const index of [10, 11, 12])
      expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
    await flush();
    const pulls = video.counts.pulls;
    expect(await answerAt(selector, all[11] as number)).toBe(all[11]);
    expect(await answerAt(selector, all[10] as number)).toBe(all[10]);
    expect(video.counts.cursors).toBe(1);
    expect(video.counts.pulls).toBe(pulls);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('keeps framesBehind and framesAhead frames around the last request', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video, { framesBehind: 2, framesAhead: 2 });
    for (const index of [4, 5, 6, 7]) await answerAt(selector, all[index] as number);
    await flush();
    expect(selector.stats().cachedFrames).toBe(5);
    expect(video.log.filter((frame) => !frame.isClone && frame.closeCount === 0)).toHaveLength(5);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('never holds more than five frames of a decoder, for every requested window from (0, 0) to (9, 9)', async () => {
    const indexes = [
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 26, 29, 30, 32, 35, 5, 6, 7, 6, 5, 50, 51,
      52, 53, 90,
    ];
    for (let framesBehind = 0; framesBehind <= 9; framesBehind += 1) {
      for (let framesAhead = 0; framesAhead <= 9; framesAhead += 1) {
        const video = fakeVideo(all, { keyEvery: 30 });
        const selector = selectorFor(video, { framesBehind, framesAhead });
        let peak = 0;
        for (const index of indexes) {
          await answerAt(selector, all[index] as number);
          peak = Math.max(peak, selector.stats().cachedFrames);
          await flush();
          peak = Math.max(peak, selector.stats().cachedFrames);
        }
        const window = `(${framesBehind}, ${framesAhead})`;
        expect([window, Math.max(peak, video.counts.maxHeld) <= 5]).toEqual([window, true]);
        selector.dispose();
        await expectNoLeaks(video.log, video.counts);
      }
    }
  });

  it('fills the clamped window when a larger one is asked for', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video, { framesBehind: 4, framesAhead: 4 });
    for (const index of [4, 5, 6, 7]) await answerAt(selector, all[index] as number);
    await flush();
    expect(selector.stats().cachedFrames).toBe(5);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('does not decode ahead of what the windows ask when framesAhead is 0', async () => {
    const video = fakeVideo(all, { keyEvery: 30 });
    const selector = selectorFor(video, { framesBehind: 0, framesAhead: 0 });
    for (const index of [4, 5, 6, 7])
      expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
    await flush();
    expect(selector.stats().cachedFrames).toBeLessThanOrEqual(2);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('hands out a clone and keeps the cached frame open for the next hit', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    const first = (await selector.frameAt(all[3] as number)) as unknown as FakeFrame;
    const originals = video.log.filter((frame) => !frame.isClone);
    expect(originals).not.toContain(first);
    first.close();
    expect(originals.find((frame) => frame.timestamp === all[3])?.closeCount).toBe(0);
    const pulls = video.counts.pulls;
    const second = (await selector.frameAt(all[3] as number)) as unknown as FakeFrame;
    expect(second).not.toBe(first);
    expect(second.timestamp).toBe(all[3]);
    expect(video.counts.pulls).toBe(pulls);
    second.close();
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });
});

describe('frame selection: byte budget', () => {
  it('keeps the cache within the limit, the current frame always, and still answers right', async () => {
    const all = ntsc(80);
    const video = fakeVideo(all, { keyEvery: 20 });
    const selector = selectorFor(video, { byteLimit: 2 * FRAME_BYTES });
    const random = mulberry32(3);
    let index = 0;
    for (let step = 0; step < 150; step += 1) {
      index = Math.min(79, Math.max(0, index + Math.floor(random() * 5) - 1));
      expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
      await flush();
      expect(selector.stats().cachedBytes).toBeLessThanOrEqual(2 * FRAME_BYTES);
      expect(selector.stats().cachedFrames).toBeGreaterThan(0);
    }
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('keeps the current frame and the one after it when even one is over the limit', async () => {
    const all = ntsc(20);
    const video = fakeVideo(all);
    const selector = selectorFor(video, { byteLimit: 1 });
    for (const index of [0, 1, 2, 3])
      expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
    await flush();
    expect(selector.stats().cachedFrames).toBe(2);
    expect(video.counts.cursors).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });
});

describe('frame selection: frames larger than the slot share', () => {
  const slotBytes = slotCacheBytes(FRAME_SOURCE_TUNING.cacheBytes, DEFAULT_MAX_DECODERS);
  const sizes = [
    { name: '1080p', width: 1920, height: 1080 },
    { name: '4K', width: 3840, height: 2160 },
    { name: '8K', width: 7680, height: 4320 },
  ];
  const all = ntsc(150);

  function bytesOf(size: { width: number; height: number }): number {
    return Math.ceil(size.width * size.height * CACHE_BYTES_PER_PIXEL);
  }

  it.each(sizes)(
    'plays 60 sequential frames of $name on one cursor, decoding each once',
    async (size) => {
      for (const window of [
        { framesBehind: 2, framesAhead: 2 },
        { framesBehind: 0, framesAhead: 4 },
        { framesBehind: 4, framesAhead: 0 },
      ]) {
        const video = fakeVideo(all, { keyEvery: 30, width: size.width, height: size.height });
        const selector = selectorFor(video, { ...window, byteLimit: slotBytes });
        for (let index = 0; index < 60; index += 1) {
          expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
          await flush();
          expect(selector.stats().cachedFrames).toBeGreaterThanOrEqual(2);
        }
        expect([size.name, video.counts.cursors]).toEqual([size.name, 1]);
        expect(video.log.filter((frame) => !frame.isClone).length).toBeLessThanOrEqual(65);
        selector.dispose();
        await expectNoLeaks(video.log, video.counts);
      }
    },
  );

  it.each(sizes)('plays at half the frame rate of $name on one cursor', async (size) => {
    const video = fakeVideo(all, { keyEvery: 200, width: size.width, height: size.height });
    const selector = selectorFor(video, { byteLimit: slotBytes });
    for (let index = 0; index < 120; index += 2) {
      expect(await answerAt(selector, (all[index] as number) + 5)).toBe(all[index]);
      await flush();
    }
    expect(video.counts.cursors).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it.each(sizes)(
    'stays within the budget of $name frames as far as the two-frame floor allows',
    async (size) => {
      const video = fakeVideo(all, { keyEvery: 20, width: size.width, height: size.height });
      const selector = selectorFor(video, { byteLimit: slotBytes });
      const random = mulberry32(11);
      const bound = Math.max(slotBytes, 2 * bytesOf(size));
      for (let step = 0; step < 120; step += 1) {
        const index = random() < 0.5 ? step % 140 : Math.floor(random() * 140);
        expect(await answerAt(selector, all[index] as number)).toBe(all[index]);
        await flush();
        expect(selector.stats().cachedBytes).toBeLessThanOrEqual(bound);
        expect(selector.stats().cachedFrames).toBeGreaterThanOrEqual(1);
      }
      selector.dispose();
      await expectNoLeaks(video.log, video.counts);
    },
  );

  it('never holds more than five frames of 4K for any window from (0, 0) to (9, 9)', async () => {
    const indexes = [
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 25, 26, 29, 30, 32, 35, 5, 6, 7, 6, 5, 50, 51,
      52, 53, 90,
    ];
    for (let framesBehind = 0; framesBehind <= 9; framesBehind += 1) {
      for (let framesAhead = 0; framesAhead <= 9; framesAhead += 1) {
        const video = fakeVideo(all, { keyEvery: 30, width: 3840, height: 2160 });
        const selector = selectorFor(video, { framesBehind, framesAhead, byteLimit: slotBytes });
        let peak = 0;
        for (const index of indexes) {
          await answerAt(selector, all[index] as number);
          peak = Math.max(peak, selector.stats().cachedFrames);
          await flush();
          peak = Math.max(peak, selector.stats().cachedFrames);
        }
        const window = `(${framesBehind}, ${framesAhead})`;
        expect([window, Math.max(peak, video.counts.maxHeld) <= 5]).toEqual([window, true]);
        selector.dispose();
        await expectNoLeaks(video.log, video.counts);
      }
    }
  });
});

describe('frame selection: abort, dispose, and failure', () => {
  const all = ntsc(100);

  it('rejects at once for a signal already aborted, opening nothing', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    const controller = new AbortController();
    controller.abort();
    await expect(selector.frameAt(0, controller.signal)).rejects.toMatchObject({ code: 'aborted' });
    expect(video.counts.cursors).toBe(0);
    selector.dispose();
  });

  it('rejects when aborted while a frame is being decoded, then serves the next request', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    const held = gate();
    video.hooks.gateNext = () => held.promise;
    const controller = new AbortController();
    const outcome = selector.frameAt(all[4] as number, controller.signal).then(
      () => 'resolved',
      (error: unknown) => error,
    );
    await flush();
    controller.abort();
    held.release();
    expect(await outcome).toBeInstanceOf(FrameRequestError);
    video.hooks.gateNext = undefined;
    expect(await answerAt(selector, all[4] as number)).toBe(all[4]);
    expect(video.counts.maxOpen).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('rejects when aborted while a key frame is looked up', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    await answerAt(selector, all[0] as number);
    await flush();
    const held = gate();
    video.hooks.gateKey = () => held.promise;
    const controller = new AbortController();
    const outcome = selector.frameAt(all[20] as number, controller.signal).then(
      () => 'resolved',
      (error: unknown) => error,
    );
    await flush();
    controller.abort();
    held.release();
    expect(await outcome).toBeInstanceOf(FrameRequestError);
    video.hooks.gateKey = undefined;
    expect(await answerAt(selector, all[20] as number)).toBe(all[20]);
    expect(video.counts.cursors).toBe(1);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('rejects when aborted between two frames of an advance, keeping every frame accounted for', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    await answerAt(selector, all[0] as number);
    await flush();
    const controller = new AbortController();
    let pulls = 0;
    video.hooks.beforeNext = () => {
      pulls += 1;
      if (pulls === 3) controller.abort();
    };
    await expect(selector.frameAt(all[25] as number, controller.signal)).rejects.toMatchObject({
      code: 'aborted',
    });
    video.hooks.beforeNext = undefined;
    expect(await answerAt(selector, all[25] as number)).toBe(all[25]);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('rejects a pending request on dispose, closing a frame that lands afterwards', async () => {
    const video = fakeVideo(all, { deliverAfterClose: true });
    const selector = selectorFor(video);
    const held = gate();
    video.hooks.gateNext = () => held.promise;
    const outcome = selector.frameAt(all[4] as number).then(
      () => 'resolved',
      (error: unknown) => error,
    );
    await flush();
    selector.dispose();
    held.release();
    expect(await outcome).toBeInstanceOf(FrameRequestError);
    await flush();
    await expectNoLeaks(video.log, video.counts);
    expect(video.log.length).toBeGreaterThan(0);
    expect(video.counts.disposed).toBe(1);
  });

  it('rejects every request after dispose, and disposes the input once', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    await answerAt(selector, all[0] as number);
    selector.dispose();
    selector.dispose();
    await expect(selector.frameAt(all[0] as number)).rejects.toMatchObject({ code: 'aborted' });
    expect(video.counts.disposed).toBe(1);
    await expectNoLeaks(video.log, video.counts);
  });

  it('drops the cursor on a decode failure, rethrows it, and re-seeks for the next request', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video);
    await answerAt(selector, all[0] as number);
    await flush();
    video.hooks.failNext = true;
    await expect(selector.frameAt(all[20] as number)).rejects.toThrow('decode failed');
    expect(video.counts.open).toBe(0);
    expect(await answerAt(selector, all[20] as number)).toBe(all[20]);
    expect(video.counts.cursors).toBe(2);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });

  it('drops the cursor when a prefetch fails, without surfacing it, and re-seeks later', async () => {
    const video = fakeVideo(all);
    const selector = selectorFor(video, { framesBehind: 0, framesAhead: 4 });
    await answerAt(selector, all[0] as number);
    video.hooks.failNext = true;
    await flush();
    expect(video.counts.open).toBe(0);
    expect(await answerAt(selector, all[1] as number)).toBe(all[1]);
    expect(await answerAt(selector, all[40] as number)).toBe(all[40]);
    expect(video.counts.cursors).toBe(2);
    selector.dispose();
    await expectNoLeaks(video.log, video.counts);
  });
});

describe('frame selection: seeded random requests', () => {
  it.each([1, 2, 3, 4, 5, 6])(
    'answers like the oracle and leaks nothing with seed %i',
    async (seed) => {
      const random = mulberry32(seed);
      const count = 150;
      const all: number[] = [];
      let time = Math.floor(random() * 3) * 4000;
      for (let k = 0; k < count; k += 1) {
        all.push(time);
        time += random() < 0.1 ? 90_000 : 20_000 + Math.floor(random() * 20_000);
      }
      const video = fakeVideo(all, { keyEvery: 12, startEarly: seed % 2 === 0 });
      const limits = {
        framesBehind: Math.floor(random() * 4),
        framesAhead: Math.floor(random() * 4),
        byteLimit:
          random() < 0.4 ? Math.ceil(FRAME_BYTES * (1 + random() * 4)) : Number.MAX_SAFE_INTEGER,
      };
      const selector = selectorFor(video, limits);
      let index = 0;
      let answered = 0;
      for (let step = 0; step < 400; step += 1) {
        const mode = random();
        if (mode < 0.4) index += 1;
        else if (mode < 0.65) index += Math.floor(random() * 7) - 3;
        else if (mode < 0.9) index = Math.floor(random() * count);
        else if (mode < 0.95) index = count + 5;
        else index = -5;
        index = Math.min(count + 5, Math.max(-5, index));
        const asked =
          (all[Math.min(count - 1, Math.max(0, index))] as number) +
          (index < 0 ? -1000 : index >= count ? 500_000 : Math.floor(random() * 20_000));
        const controller = new AbortController();
        let pullsUntilAbort = random() < 0.2 ? Math.floor(random() * 4) : -1;
        video.hooks.beforeNext = () => {
          if (pullsUntilAbort === 0) controller.abort();
          pullsUntilAbort -= 1;
        };
        if (random() < 0.05) controller.abort();
        try {
          expect(await answerAt(selector, asked, controller.signal)).toBe(expectedAt(all, asked));
          answered += 1;
        } catch (error) {
          expect(error).toBeInstanceOf(FrameRequestError);
        }
        if (random() < 0.3) await flush();
        expect(video.counts.open).toBeLessThanOrEqual(1);
        expect(video.counts.maxOpen).toBeLessThanOrEqual(1);
      }
      expect(answered).toBeGreaterThan(200);
      selector.dispose();
      await flush();
      await expectNoLeaks(video.log, video.counts);
    },
  );
});
