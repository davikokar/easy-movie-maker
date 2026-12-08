import type { Micros } from '@moviemaker/core';

import { createFrameCache } from './frame-cache';
import type { CacheEntry, FrameCacheLimits } from './frame-cache';
import { FrameRequestError, throwIfAborted } from './frame-request-error';
import { clampWindow } from './frame-tuning';
import type { DecodedFrame, FrameCursor, VideoFrames } from './video-frames';

export interface FrameSelectorStats {
  readonly cursors: number;
  readonly cachedFrames: number;
  readonly cachedBytes: number;
}

/** One video's frames at requested times, over one decoder at a time; requests do not overlap. */
export interface FrameSelector {
  /**
   * A clone, owned by the caller, of the frame presented at `time` (the last frame at or before it;
   * the first before the first; the last after the last), or `undefined` for a video without frames.
   */
  frameAt(time: Micros, signal?: AbortSignal): Promise<VideoFrame | undefined>;
  stats(): FrameSelectorStats;
  /** Closes the cursor and every cached frame and disposes the input; idempotent. */
  dispose(): void;
}

type Pulled = CacheEntry | 'end' | 'stale';

export function createFrameSelector(
  videos: VideoFrames,
  requested: FrameCacheLimits,
): FrameSelector {
  const limits: FrameCacheLimits = {
    ...requested,
    ...clampWindow(requested.framesBehind, requested.framesAhead),
  };
  const cache = createFrameCache(limits);
  let cursor: FrameCursor | undefined;
  // Counts cursors dropped, so a frame that lands from one is closed, not cached.
  let generation = 0;
  let disposed = false;
  let current: CacheEntry | undefined;
  let prefetch: Promise<void> | undefined;
  let interrupted = false;

  function dropCursor(): void {
    if (!cursor) return;
    const dropped = cursor;
    cursor = undefined;
    generation += 1;
    dropped.close();
  }

  function ensureLive(signal: AbortSignal | undefined): void {
    if (disposed) throw new FrameRequestError('aborted', 'The frame selector was disposed.');
    throwIfAborted(signal);
  }

  async function pullNext(active: FrameCursor): Promise<Pulled> {
    const pulledGeneration = generation;
    let decoded: DecodedFrame | undefined;
    try {
      decoded = await active.next();
    } catch (error) {
      if (pulledGeneration === generation) dropCursor();
      throw error;
    }
    if (disposed || pulledGeneration !== generation) {
      decoded?.frame.close();
      return 'stale';
    }
    if (!decoded) {
      cache.markEnd();
      dropCursor();
      return 'end';
    }
    return cache.push(decoded);
  }

  async function pullPast(
    time: Micros,
    seeking: boolean,
    signal: AbortSignal | undefined,
  ): Promise<void> {
    const startsHere = seeking && cache.count === 0;
    let first = true;
    while (cursor) {
      const pulled = await pullNext(cursor);
      if (pulled === 'stale') {
        throw new FrameRequestError('aborted', 'The frame selector was disposed.');
      }
      if (pulled === 'end') return;
      if (startsHere && first && pulled.timestamp > time) cache.markStart();
      first = false;
      cache.trimPassed(time);
      throwIfAborted(signal);
      if (pulled.timestamp > time) return;
    }
  }

  async function locate(
    time: Micros,
    signal: AbortSignal | undefined,
  ): Promise<CacheEntry | undefined> {
    const tail = cache.tail();
    if (cursor && tail && tail.end === undefined && tail.timestamp <= time) {
      const keyTime = await videos.keyTimeAtOrBefore(time);
      ensureLive(signal);
      if (cursor && keyTime !== undefined && keyTime <= tail.timestamp) {
        // Frames passed before `time` leave before the next one lands, so the cache never overshoots.
        cache.trimPassed(time);
        await pullPast(time, false, signal);
        return cache.find(time);
      }
    }
    dropCursor();
    cache.clear();
    current = undefined;
    cursor = videos.cursor(time);
    await pullPast(time, true, signal);
    return cache.find(time);
  }

  async function runPrefetch(): Promise<void> {
    while (cursor && current && !interrupted && !disposed) {
      if (cache.aheadOf(current) >= limits.framesAhead) return;
      // A frame that would only be evicted again would break the run at the next request.
      if (!cache.hasRoomAhead(current)) return;
      const pulled = await pullNext(cursor);
      if (pulled === 'stale' || pulled === 'end') return;
      if (current && cache.trim(current)) dropCursor();
    }
  }

  function startPrefetch(): void {
    if (!cursor || prefetch) return;
    interrupted = false;
    // A failed pull drops the cursor; the next request re-seeks and meets the failure itself.
    const run = runPrefetch()
      .catch(() => undefined)
      .then(() => {
        if (prefetch === run) prefetch = undefined;
      });
    prefetch = run;
  }

  function answer(entry: CacheEntry): VideoFrame {
    if (cache.trim(entry)) dropCursor();
    current = entry;
    const clone = entry.frame.clone();
    startPrefetch();
    return clone;
  }

  return {
    async frameAt(time, signal) {
      ensureLive(signal);
      let entry = cache.find(time);
      if (!entry) {
        interrupted = true;
        await prefetch;
        ensureLive(signal);
        entry = cache.find(time) ?? (await locate(time, signal));
      }
      ensureLive(signal);
      return entry ? answer(entry) : undefined;
    },
    stats: () => ({
      cursors: cursor ? 1 : 0,
      cachedFrames: cache.count,
      cachedBytes: cache.bytes,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      dropCursor();
      cache.clear();
      current = undefined;
      videos.dispose();
    },
  };
}
