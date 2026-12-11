import { gainAt } from '@moviemaker/core';
import type { AudioSegment, EditPlan, Fingerprint } from '@moviemaker/core';

import { MAX_MIX_FRAME_END, audibleFrames, frameGainTime, segmentFrames } from './mix-frames';

/** What the mixer and the feed read: an edit plan, or its audio segments alone. */
export type MixPlan = Pick<EditPlan, 'audio'>;

/** A synchronous source of prepared frames; it never waits. */
export interface MixSource {
  /** Copies interleaved stereo frames [start, start + frames) of `fingerprint`'s prepared audio
   *  into `into` from index 0 and returns how many it holds, contiguously from `start`, a whole
   *  number in [0, frames] (the mixer clamps any other); the mixer plays the rest as silence and
   *  counts them missing. Writes nothing past 2 × frames. */
  pull(fingerprint: Fingerprint, start: number, frames: number, into: Float32Array): number;
}

export interface AudioMixer {
  /** Overwrites into[0, 2 × frames) with the bus of output frames [start, start + frames),
   *  frame k being timeline time k / 48 000 s. Returns the number of source frames `source`
   *  did not hold (0 when fed in time). */
  mix(plan: MixPlan, start: number, frames: number, into: Float32Array, source: MixSource): number;
}

/** Where the mixer's buffers come from: its scratch at creation, a plan's schedule at that plan's first `mix`. */
export interface MixerAllocator {
  float32(length: number): Float32Array;
  float64(length: number): Float64Array;
}

const BLOCK_FRAMES = 4096;
const CHANNELS = 2;
// Per segment: the output frames [first, last) it reads and the shift to its source frame; all 0 at a speed other than 1.
const SCHEDULE_STRIDE = 3;

const defaultAllocator: MixerAllocator = {
  float32: (length) => new Float32Array(length),
  float64: (length) => new Float64Array(length),
};

export function createAudioMixer(): AudioMixer {
  return createAudioMixerWith(defaultAllocator);
}

export function createAudioMixerWith(allocator: MixerAllocator): AudioMixer {
  const pulled = allocator.float32(BLOCK_FRAMES * CHANNELS);
  const accumulator = allocator.float64(BLOCK_FRAMES * CHANNELS);
  const schedules = new WeakMap<readonly AudioSegment[], Float64Array>();

  return {
    mix(plan, start, frames, into, source) {
      assertRange(start, frames, into);
      if (frames === 0) return 0;

      const segments = plan.audio;
      let schedule = schedules.get(segments);
      if (schedule === undefined) {
        schedule = buildSchedule(segments, allocator);
        schedules.set(segments, schedule);
      }

      const end = start + frames;
      let missing = 0;
      for (let blockStart = start; blockStart < end; blockStart += BLOCK_FRAMES) {
        const blockEnd = Math.min(blockStart + BLOCK_FRAMES, end);
        accumulator.fill(0, 0, (blockEnd - blockStart) * CHANNELS);
        for (let i = 0; i < segments.length; i++) {
          missing += addSegment(
            segments[i]!,
            schedule,
            i * SCHEDULE_STRIDE,
            blockStart,
            blockEnd,
            source,
            pulled,
            accumulator,
          );
        }
        storeBlock(
          accumulator,
          into,
          (blockStart - start) * CHANNELS,
          (blockEnd - blockStart) * CHANNELS,
        );
      }
      return missing;
    },
  };
}

function assertRange(start: number, frames: number, into: Float32Array): void {
  if (!Number.isSafeInteger(start) || start < 0) {
    throw new RangeError(`start must be a non-negative safe integer, got ${start}`);
  }
  if (!Number.isSafeInteger(frames) || frames < 0) {
    throw new RangeError(`frames must be a non-negative safe integer, got ${frames}`);
  }
  if (start + frames > MAX_MIX_FRAME_END) {
    throw new RangeError(`frames [${start}, ${start + frames}) end after the last mixable frame`);
  }
  if (into.length < frames * CHANNELS) {
    throw new RangeError(`into holds ${into.length} samples, ${frames * CHANNELS} are needed`);
  }
}

function buildSchedule(segments: readonly AudioSegment[], allocator: MixerAllocator): Float64Array {
  const schedule = allocator.float64(segments.length * SCHEDULE_STRIDE);
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i]!;
    if (segment.mapping.speed !== 1) continue;
    const frames = segmentFrames(
      segment.start,
      segment.end,
      segment.mapping.in,
      segment.mapping.out,
    );
    const audible = audibleFrames(frames);
    const base = i * SCHEDULE_STRIDE;
    schedule[base] = audible.first;
    schedule[base + 1] = audible.last;
    schedule[base + 2] = frames.sourceShift;
  }
  return schedule;
}

/** Adds one segment's frames within [blockStart, blockEnd) to the accumulator; returns the frames the source lacked. */
function addSegment(
  segment: AudioSegment,
  schedule: Float64Array,
  base: number,
  blockStart: number,
  blockEnd: number,
  source: MixSource,
  pulled: Float32Array,
  accumulator: Float64Array,
): number {
  const shift = schedule[base + 2]!;
  const first = Math.max(blockStart, schedule[base]!);
  const last = Math.min(blockEnd, schedule[base + 1]!);
  if (first >= last) return 0;

  const wanted = last - first;
  const reported = source.pull(segment.fingerprint, first + shift, wanted, pulled);
  // NaN and negative counts fail the comparison and read as 0.
  const held = reported >= 0 ? Math.min(Math.floor(reported), wanted) : 0;
  const envelope = segment.gain;
  for (let n = 0; n < held; n++) {
    const gain = gainAt(envelope, frameGainTime(first + n));
    const left = pulled[n * CHANNELS]!;
    const right = pulled[n * CHANNELS + 1]!;
    const at = (first + n - blockStart) * CHANNELS;
    if (Number.isFinite(left)) accumulator[at] = accumulator[at]! + gain * left;
    if (Number.isFinite(right)) accumulator[at + 1] = accumulator[at + 1]! + gain * right;
  }
  return wanted - held;
}

function storeBlock(
  accumulator: Float64Array,
  into: Float32Array,
  offset: number,
  count: number,
): void {
  for (let n = 0; n < count; n++) {
    const value = accumulator[n]!;
    into[offset + n] = value > 1 ? 1 : value < -1 ? -1 : value;
  }
}
