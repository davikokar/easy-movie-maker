import type { Micros } from '@moviemaker/core';

import { CACHE_BYTES_PER_PIXEL } from './frame-tuning';
import type { DecodedFrame } from './video-frames';

export interface CacheEntry {
  readonly frame: VideoFrame;
  readonly timestamp: Micros;
  readonly bytes: number;
  /** The next frame's timestamp once known; `Infinity` for the video's last frame. */
  end: number | undefined;
}

export interface FrameCacheLimits {
  readonly framesBehind: number;
  readonly framesAhead: number;
  /** A soft cap: the current frame and the one after it stay whatever they weigh. */
  readonly byteLimit: number;
}

/** Consecutive decoded frames of one cursor's run, oldest first; the cache owns and closes them. */
export interface FrameCache {
  readonly count: number;
  readonly bytes: number;
  tail(): CacheEntry | undefined;
  /** The entry presented at `time`, or `undefined` when the cache cannot tell. */
  find(time: Micros): CacheEntry | undefined;
  /** How many entries follow `entry`; `Infinity` when `entry` is not cached. */
  aheadOf(entry: CacheEntry): number;
  /** Takes the frame; the previous tail's end becomes its timestamp. */
  push(decoded: DecodedFrame): CacheEntry;
  /** The tail is the video's last frame. */
  markEnd(): void;
  /** The first entry is the video's first frame, so earlier times answer it. */
  markStart(): void;
  /** Closes the oldest entries that lie wholly before `time` beyond `framesBehind`. */
  trimPassed(time: Micros): void;
  /**
   * Applies the windows around `current` and the byte limit, which is a soft cap: it evicts the
   * frames behind first, oldest first, then those ahead beyond the first, farthest first, and never
   * `current` or the frame after it. True when a frame ahead was evicted, which breaks the run.
   */
  trim(current: CacheEntry): boolean;
  /** Whether one more frame of the tail's size fits the byte limit once the frames behind `current` are evicted. */
  hasRoomAhead(current: CacheEntry): boolean;
  clear(): void;
}

export function frameBytes(frame: VideoFrame): number {
  return Math.ceil(frame.displayWidth * frame.displayHeight * CACHE_BYTES_PER_PIXEL);
}

export function createFrameCache(limits: FrameCacheLimits): FrameCache {
  const entries: CacheEntry[] = [];
  let bytes = 0;
  let startKnown = false;

  function evictAt(index: number): void {
    const [entry] = entries.splice(index, 1);
    if (!entry) return;
    bytes -= entry.bytes;
    if (index === 0) startKnown = false;
    entry.frame.close();
  }

  return {
    get count() {
      return entries.length;
    },
    get bytes() {
      return bytes;
    },
    tail: () => entries[entries.length - 1],
    find(time) {
      for (const entry of entries) {
        if (entry.timestamp <= time && entry.end !== undefined && time < entry.end) return entry;
      }
      const first = entries[0];
      return startKnown && first && time < first.timestamp ? first : undefined;
    },
    aheadOf(entry) {
      const index = entries.indexOf(entry);
      return index < 0 ? Number.POSITIVE_INFINITY : entries.length - 1 - index;
    },
    push(decoded) {
      const previous = entries[entries.length - 1];
      if (previous && previous.end === undefined) previous.end = decoded.timestamp;
      const entry: CacheEntry = {
        frame: decoded.frame,
        timestamp: decoded.timestamp,
        bytes: frameBytes(decoded.frame),
        end: undefined,
      };
      entries.push(entry);
      bytes += entry.bytes;
      return entry;
    },
    markEnd() {
      const last = entries[entries.length - 1];
      if (last && last.end === undefined) last.end = Number.POSITIVE_INFINITY;
    },
    markStart() {
      startKnown = entries.length > 0;
    },
    trimPassed(time) {
      let passed = 0;
      while (passed < entries.length && (entries[passed]?.end ?? Infinity) <= time) passed += 1;
      for (; passed > limits.framesBehind; passed -= 1) evictAt(0);
    },
    trim(current) {
      let index = entries.indexOf(current);
      if (index < 0) return false;
      for (; index > limits.framesBehind; index -= 1) evictAt(0);
      while (bytes > limits.byteLimit && index > 0) {
        evictAt(0);
        index -= 1;
      }
      let tailEvicted = false;
      while (bytes > limits.byteLimit && entries.length > index + 2) {
        evictAt(entries.length - 1);
        tailEvicted = true;
      }
      return tailEvicted;
    },
    hasRoomAhead(current) {
      const index = entries.indexOf(current);
      const tail = entries[entries.length - 1];
      if (index < 0 || !tail) return false;
      if (index === entries.length - 1) return true;
      let held = 0;
      for (let each = index; each < entries.length; each += 1) held += entries[each]?.bytes ?? 0;
      return held + tail.bytes <= limits.byteLimit;
    },
    clear() {
      while (entries.length > 0) evictAt(entries.length - 1);
      startKnown = false;
    },
  };
}
