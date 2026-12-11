import type { Micros } from '@moviemaker/core';

// Output frame k is at k × 125 / 6 µs (1 / 48 000 s); the arithmetic is exact, no product passing 2^53.

/** The first output frame whose exact time is after `Number.MAX_SAFE_INTEGER` µs: frames are below it. */
export const MAX_MIX_FRAME_END: number = firstFrameAtOrAfter(Number.MAX_SAFE_INTEGER);

/** Output frame `frame`'s time rounded half up to whole µs, the time `gainAt` takes. `frame` is a non-negative safe integer below `MAX_MIX_FRAME_END`. */
export function frameGainTime(frame: number): Micros {
  const remainder = frame % 6;
  return 125 * ((frame - remainder) / 6) + Math.floor((125 * remainder + 3) / 6);
}

/** The first output frame whose exact time is at or after `time`: `ceil(6 × time / 125)`. `time` is a non-negative safe integer. */
export function firstFrameAtOrAfter(time: Micros): number {
  const remainder = time % 125;
  return 6 * ((time - remainder) / 125) + Math.floor((6 * remainder + 124) / 125);
}

/** `6 × duration / 125` rounded to the nearest whole frame, for a signed safe integer of µs. */
export function nearestFrame(duration: Micros): number {
  // 6 × duration / 125 never ends in .5, so rounding the magnitude and applying the sign is rounding half up.
  const magnitude = Math.abs(duration);
  const remainder = magnitude % 125;
  const frames = 6 * ((magnitude - remainder) / 125) + Math.floor((12 * remainder + 125) / 250);
  return duration < 0 ? 0 - frames : frames;
}

export interface SegmentFrames {
  /** The output frames [first, end) whose exact time lies in the segment. */
  readonly first: number;
  readonly end: number;
  /** Added to a covered output frame, gives the source frame it reads. */
  readonly sourceShift: number;
  /** Source frames outside [sourceFirst, sourceEnd) play silence. */
  readonly sourceFirst: number;
  readonly sourceEnd: number;
}

/** The output frames [first, last) a speed-1 segment reads within [rangeStart, rangeEnd): its covered frames cut by its source window. */
export function audibleFrames(
  frames: SegmentFrames,
  rangeStart = 0,
  rangeEnd = Number.POSITIVE_INFINITY,
): { readonly first: number; readonly last: number } {
  // The first covered frame never reads before the source window, so only its end bounds the range.
  return {
    first: Math.max(rangeStart, frames.first),
    last: Math.min(rangeEnd, frames.end, frames.sourceEnd - frames.sourceShift),
  };
}

function assertMicros(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer, got ${value}`);
  }
}

/** The frames of an audio segment at speed 1: timeline `[start, end)` over source `[sourceIn, sourceOut)`. */
export function segmentFrames(
  start: Micros,
  end: Micros,
  sourceIn: Micros,
  sourceOut: Micros,
): SegmentFrames {
  assertMicros(start, 'start');
  assertMicros(end, 'end');
  assertMicros(sourceIn, 'sourceIn');
  assertMicros(sourceOut, 'sourceOut');
  if (end < start) throw new RangeError(`end (${end}) is before start (${start})`);
  if (sourceOut < sourceIn) {
    throw new RangeError(`sourceOut (${sourceOut}) is before sourceIn (${sourceIn})`);
  }

  return {
    first: firstFrameAtOrAfter(start),
    end: firstFrameAtOrAfter(end),
    sourceShift: nearestFrame(sourceIn - start),
    sourceFirst: nearestFrame(sourceIn),
    sourceEnd: nearestFrame(sourceOut),
  };
}
