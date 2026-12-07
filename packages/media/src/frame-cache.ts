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
  /** Applies the windows around `current` and the byte limit; true when the tail was evicted. */
  trim(current: CacheEntry): boolean;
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
      let tailEvicted = false;
      while (bytes > limits.byteLimit) {
        if (index < entries.length - 1) {
          evictAt(entries.length - 1);
          tailEvicted = true;
        } else if (index > 0) {
          evictAt(0);
          index -= 1;
        } else {
          break;
        }
      }
      return tailEvicted;
    },
    clear() {
      while (entries.length > 0) evictAt(entries.length - 1);
      startKnown = false;
    },
  };
}
