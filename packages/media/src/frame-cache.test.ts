import { describe, expect, it } from 'vitest';

import { createFrameCache, frameBytes } from './frame-cache';
import type { CacheEntry, FrameCacheLimits } from './frame-cache';

class FakeFrame {
  readonly displayWidth: number;
  readonly displayHeight: number;
  closeCount = 0;

  constructor(width: number, height: number) {
    this.displayWidth = width;
    this.displayHeight = height;
  }

  close(): void {
    this.closeCount += 1;
  }
}

function setup(limits: Partial<FrameCacheLimits> = {}) {
  const frames: FakeFrame[] = [];
  const cache = createFrameCache({
    framesBehind: 2,
    framesAhead: 2,
    byteLimit: Number.MAX_SAFE_INTEGER,
    ...limits,
  });
  const push = (timestamp: number, width = 8, height = 8): CacheEntry => {
    const frame = new FakeFrame(width, height);
    frames.push(frame);
    return cache.push({ frame: frame as unknown as VideoFrame, timestamp });
  };
  const timestamps = (): number[] => {
    const found: number[] = [];
    for (let t = 0; t < 1000; t += 1) {
      const entry = cache.find(t);
      if (entry && !found.includes(entry.timestamp)) found.push(entry.timestamp);
    }
    return found;
  };
  return { cache, frames, push, timestamps };
}

function pushRun(push: (timestamp: number) => CacheEntry, count: number): CacheEntry[] {
  const entries: CacheEntry[] = [];
  for (let index = 0; index < count; index += 1) entries.push(push(index * 10));
  return entries;
}

describe('frame cache: finding', () => {
  it('answers a time inside [timestamp, next timestamp) and nothing outside or before the next frame is known', () => {
    const { cache, push } = setup();
    const [first] = pushRun(push, 3);
    expect(cache.find(0)).toBe(first);
    expect(cache.find(9)).toBe(first);
    expect(cache.find(10)?.timestamp).toBe(10);
    expect(cache.find(19)?.timestamp).toBe(10);
    expect(cache.find(20)).toBeUndefined();
    expect(cache.find(1000)).toBeUndefined();
  });

  it('holds the last frame from its timestamp on once the end is marked', () => {
    const { cache, push } = setup();
    pushRun(push, 2);
    cache.markEnd();
    expect(cache.find(9)?.timestamp).toBe(0);
    expect(cache.find(10)?.timestamp).toBe(10);
    expect(cache.find(10_000_000)?.timestamp).toBe(10);
  });

  it('answers a time before the first frame with it only when the first frame is the video start', () => {
    const { cache, push } = setup();
    push(500);
    push(600);
    expect(cache.find(0)).toBeUndefined();
    cache.markStart();
    expect(cache.find(0)?.timestamp).toBe(500);
    expect(cache.find(499)?.timestamp).toBe(500);
    expect(cache.find(600)).toBeUndefined();
  });

  it('forgets the start once its frame is evicted', () => {
    const { cache, push } = setup({ framesBehind: 0 });
    const [, second] = pushRun(push, 3);
    cache.markStart();
    expect(cache.trim(second as CacheEntry)).toBe(false);
    expect(cache.find(0)).toBeUndefined();
  });

  it('knows the entries after one', () => {
    const { cache, push } = setup();
    const entries = pushRun(push, 4);
    expect(cache.aheadOf(entries[0] as CacheEntry)).toBe(3);
    expect(cache.aheadOf(entries[3] as CacheEntry)).toBe(0);
    cache.clear();
    expect(cache.aheadOf(entries[0] as CacheEntry)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('frame cache: windows and budget', () => {
  it('estimates a frame from its display size', () => {
    expect(frameBytes(new FakeFrame(1920, 1080) as unknown as VideoFrame)).toBe(3_110_400);
  });

  it('keeps framesBehind frames before the current one, closing the oldest', () => {
    const { cache, frames, push, timestamps } = setup({ framesBehind: 2 });
    const entries = pushRun(push, 6);
    cache.trim(entries[4] as CacheEntry);
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 1, 0, 0, 0, 0]);
    expect(cache.count).toBe(4);
    expect(timestamps()).toEqual([20, 30, 40]);
  });

  it('does not evict ahead of the current frame by the windows alone', () => {
    const { cache, frames, push } = setup({ framesBehind: 1, framesAhead: 1 });
    const entries = pushRun(push, 6);
    expect(cache.trim(entries[0] as CacheEntry)).toBe(false);
    expect(frames.every((frame) => frame.closeCount === 0)).toBe(true);
  });

  it('closes the passed entries beyond framesBehind while advancing', () => {
    const { cache, frames, push } = setup({ framesBehind: 2 });
    pushRun(push, 8);
    cache.trimPassed(65);
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 1, 1, 1, 0, 0, 0, 0]);
    expect(cache.count).toBe(4);
  });

  it('evicts the farthest ahead first, then the oldest behind, and never the current frame', () => {
    const { cache, frames, push } = setup({ framesBehind: 4, byteLimit: 2 * 96 });
    const entries = pushRun(push, 6);
    expect(cache.trim(entries[2] as CacheEntry)).toBe(true);
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 0, 0, 1, 1, 1]);
    expect(cache.bytes).toBe(2 * 96);
    expect(cache.count).toBe(2);
  });

  it('keeps the current frame even when it alone is over the limit', () => {
    const { cache, frames, push } = setup({ byteLimit: 1 });
    const entries = pushRun(push, 3);
    cache.trim(entries[1] as CacheEntry);
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 0, 1]);
    expect(cache.count).toBe(1);
  });

  it('stays within the byte limit when the frames fit', () => {
    const { cache, push } = setup({ byteLimit: 5 * 96 });
    const entries = pushRun(push, 9);
    cache.trim(entries[4] as CacheEntry);
    expect(cache.bytes).toBeLessThanOrEqual(5 * 96);
  });

  it('reports that the tail was not evicted when only older entries went', () => {
    const { cache, push } = setup({ framesBehind: 0, byteLimit: 2 * 96 });
    const entries = pushRun(push, 2);
    expect(cache.trim(entries[1] as CacheEntry)).toBe(false);
    expect(cache.count).toBe(1);
  });
});

describe('frame cache: ownership', () => {
  it('closes every frame exactly once, whatever evicted it', () => {
    const { cache, frames, push } = setup({ framesBehind: 1, byteLimit: 4 * 96 });
    const entries = pushRun(push, 7);
    cache.trimPassed(35);
    cache.trim(entries[4] as CacheEntry);
    cache.clear();
    cache.clear();
    expect(frames).toHaveLength(7);
    expect(frames.every((frame) => frame.closeCount === 1)).toBe(true);
    expect(cache.count).toBe(0);
    expect(cache.bytes).toBe(0);
  });

  it('closes an entry only once across repeated trims', () => {
    const { cache, frames, push } = setup({ framesBehind: 0 });
    const entries = pushRun(push, 3);
    cache.trim(entries[2] as CacheEntry);
    cache.trim(entries[2] as CacheEntry);
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 1, 0]);
  });

  it('ignores a trim around an entry that is no longer cached', () => {
    const { cache, push } = setup({ framesBehind: 0 });
    const entries = pushRun(push, 2);
    cache.clear();
    push(50);
    expect(cache.trim(entries[0] as CacheEntry)).toBe(false);
    expect(cache.count).toBe(1);
  });
});
