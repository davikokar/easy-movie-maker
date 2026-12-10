import type { AudioSegment, Fingerprint } from '@moviemaker/core';

import { MAX_MIX_FRAME_END, segmentFrames } from './mix-frames';
import type { MixPlan, MixSource } from './mixer';
import type {
  PreparedAudio,
  PreparedAudioFailure,
  PreparedAudioFailureCode,
  PreparedAudioSource,
} from './prepared-audio';

export type MixFeedIssueCode = Exclude<PreparedAudioFailureCode, 'aborted'>;
export interface MixFeedIssue {
  readonly code: MixFeedIssueCode;
  readonly fingerprint: Fingerprint;
  readonly message: string; // for logs, never UI text
}
export interface MixFillResult {
  readonly aborted: boolean;
  /** Fingerprints whose reader failed during this fill, each reported once until `reopen`. */
  readonly issues: readonly MixFeedIssue[];
}
export interface MixFeed extends MixSource {
  /** Reads what the plan's audible segments need for [start, start + frames), replacing what was held. */
  fill(
    plan: MixPlan,
    start: number,
    frames: number,
    options?: { readonly signal?: AbortSignal },
  ): Promise<MixFillResult>;
  /** Forgets a failure, so the next fill opens the fingerprint again (after its preparation). */
  reopen(fingerprint: Fingerprint): void;
  /** Closes every reader; idempotent; a fill after it rejects. */
  close(): void;
}
export interface MixFeedOptions {
  /** The most frames one fill covers: a positive safe integer; default 480 000 (10 s). */
  readonly maxFrames?: number;
}

const DEFAULT_MAX_FRAMES = 480_000;
const CHANNELS = 2;
const NO_SAMPLES = new Float32Array(0);

/** Source frames [start, start + frames) of one fingerprint, as read (or as silence) by a fill. */
interface HeldRange {
  readonly fingerprint: Fingerprint;
  readonly start: number;
  readonly frames: number;
  readonly samples: Float32Array;
  silent: boolean;
}

interface Need {
  readonly fingerprint: Fingerprint;
  readonly start: number;
  readonly frames: number;
  /** The first output frame the need serves; it serves `frames` from there. */
  readonly outputFirst: number;
}

export function createMixFeed(source: PreparedAudioSource, options?: MixFeedOptions): MixFeed {
  const maxFrames = options?.maxFrames ?? DEFAULT_MAX_FRAMES;
  if (!Number.isSafeInteger(maxFrames) || maxFrames < 1) {
    throw new RangeError(`maxFrames must be a positive safe integer, got ${maxFrames}`);
  }

  const readers = new Map<Fingerprint, PreparedAudio>();
  const failed = new Set<Fingerprint>();
  const buffers: Float32Array[] = [];
  let held: HeldRange[] = [];
  let running = false;
  let closed = false;

  function bufferAt(index: number): Float32Array {
    let buffer = buffers[index];
    if (buffer === undefined) {
      buffer = new Float32Array(maxFrames * CHANNELS);
      buffers[index] = buffer;
    }
    return buffer;
  }

  function closeReader(fingerprint: Fingerprint): void {
    const reader = readers.get(fingerprint);
    if (reader === undefined) return;
    readers.delete(fingerprint);
    reader.close();
  }

  function markFailed(
    fingerprint: Fingerprint,
    failure: PreparedAudioFailure,
    issues: MixFeedIssue[],
  ): void {
    failed.add(fingerprint);
    closeReader(fingerprint);
    // The caller has ruled out 'aborted'.
    issues.push({
      code: failure.code as MixFeedIssueCode,
      fingerprint,
      message: failure.message,
    });
  }

  async function run(
    plan: MixPlan,
    start: number,
    frames: number,
    signal: AbortSignal | undefined,
  ): Promise<MixFillResult> {
    const issues: MixFeedIssue[] = [];
    const aborted = (): MixFillResult => ({ aborted: true, issues });
    const stopped = (): boolean => closed || signal?.aborted === true;

    const { needs, stillNeeded } = planNeeds(plan.audio, start, frames);
    const slots = assignBuffers(needs);
    const next: HeldRange[] = [];

    for (const [index, need] of needs.entries()) {
      if (stopped()) return aborted();

      if (failed.has(need.fingerprint)) {
        next.push(silentRange(need));
        continue;
      }

      let reader = readers.get(need.fingerprint);
      if (reader === undefined) {
        const opened = await source.open(need.fingerprint, { signal });
        if (opened.ok && closed) {
          opened.value.close();
          return aborted();
        }
        if (!opened.ok) {
          if (stopped() || opened.failure.code === 'aborted') return aborted();
          markFailed(need.fingerprint, opened.failure, issues);
          next.push(silentRange(need));
          continue;
        }
        reader = opened.value;
        readers.set(need.fingerprint, reader);
        if (stopped()) return aborted();
      }

      const offset = (need.outputFirst - start) * CHANNELS;
      const samples = bufferAt(slots[index]!).subarray(offset, offset + need.frames * CHANNELS);
      let result;
      try {
        result = await reader.read(need.start, samples, { signal });
      } catch (error) {
        // A reader closed under a read in flight may throw.
        if (closed) return aborted();
        throw error;
      }
      if (closed) return aborted();
      if (!result.ok) {
        if (signal?.aborted === true || result.failure.code === 'aborted') return aborted();
        markFailed(need.fingerprint, result.failure, issues);
        next.push(silentRange(need));
        continue;
      }
      next.push(heldRange(need, samples, false));
    }
    if (stopped()) return aborted();

    for (const range of next) {
      if (failed.has(range.fingerprint)) range.silent = true;
    }
    for (const fingerprint of [...readers.keys()]) {
      if (!stillNeeded.has(fingerprint)) closeReader(fingerprint);
    }
    held = next;
    return { aborted: false, issues };
  }

  return {
    async fill(plan, start, frames, fillOptions) {
      if (closed) throw new Error('The mix feed is closed');
      if (running) throw new Error('A fill is already running');
      assertRange(start, frames, maxFrames);

      running = true;
      held = [];
      try {
        return await run(plan, start, frames, fillOptions?.signal);
      } finally {
        running = false;
      }
    },

    pull(fingerprint, start, frames, into) {
      let best: HeldRange | undefined;
      let bestCount = 0;
      for (let i = 0; i < held.length; i++) {
        const range = held[i]!;
        if (range.fingerprint !== fingerprint || start < range.start) continue;
        const count = Math.min(frames, range.start + range.frames - start);
        if (count > bestCount) {
          best = range;
          bestCount = count;
        }
      }
      if (best === undefined) return 0;

      if (best.silent) {
        into.fill(0, 0, bestCount * CHANNELS);
      } else {
        const from = (start - best.start) * CHANNELS;
        into.set(best.samples.subarray(from, from + bestCount * CHANNELS));
      }
      return bestCount;
    },

    reopen(fingerprint) {
      failed.delete(fingerprint);
    },

    close() {
      if (closed) return;
      closed = true;
      held = [];
      buffers.length = 0;
      for (const fingerprint of [...readers.keys()]) closeReader(fingerprint);
    },
  };
}

function heldRange(need: Need, samples: Float32Array, silent: boolean): HeldRange {
  return {
    fingerprint: need.fingerprint,
    start: need.start,
    frames: need.frames,
    samples,
    silent,
  };
}

function silentRange(need: Need): HeldRange {
  return heldRange(need, NO_SAMPLES, true);
}

/** A buffer index per need: needs whose output frames never overlap share one, so the count is the most that overlap. */
function assignBuffers(needs: readonly Need[]): number[] {
  const byOutput = needs
    .map((_, index) => index)
    .sort((a, b) => needs[a]!.outputFirst - needs[b]!.outputFirst);
  const busyUntil: number[] = [];
  const slots: number[] = new Array<number>(needs.length);
  for (const index of byOutput) {
    const need = needs[index]!;
    let slot = busyUntil.findIndex((end) => end <= need.outputFirst);
    if (slot < 0) slot = busyUntil.length;
    busyUntil[slot] = need.outputFirst + need.frames;
    slots[index] = slot;
  }
  return slots;
}

function assertRange(start: number, frames: number, maxFrames: number): void {
  if (!Number.isSafeInteger(start) || start < 0) {
    throw new RangeError(`start must be a non-negative safe integer, got ${start}`);
  }
  if (!Number.isSafeInteger(frames) || frames < 0) {
    throw new RangeError(`frames must be a non-negative safe integer, got ${frames}`);
  }
  if (frames > maxFrames) {
    throw new RangeError(`frames ${frames} is above this feed's maxFrames ${maxFrames}`);
  }
  if (start + frames > MAX_MIX_FRAME_END) {
    throw new RangeError(`frames [${start}, ${start + frames}) end after the last mixable frame`);
  }
}

/** Each audible segment's source range for the output range, in plan order, and the fingerprints still needed after it. */
function planNeeds(
  segments: readonly AudioSegment[],
  start: number,
  frames: number,
): { readonly needs: Need[]; readonly stillNeeded: Set<Fingerprint> } {
  const needs: Need[] = [];
  const stillNeeded = new Set<Fingerprint>();
  const end = start + frames;

  for (const segment of segments) {
    if (segment.mapping.speed !== 1) continue;
    const covered = segmentFrames(
      segment.start,
      segment.end,
      segment.mapping.in,
      segment.mapping.out,
    );
    if (covered.end >= end) stillNeeded.add(segment.fingerprint);

    // The same frames the mixer reads: the segment's, cut by its source window and by this range.
    const first = Math.max(start, covered.first);
    const last = Math.min(end, covered.end, covered.sourceEnd - covered.sourceShift);
    if (first < last) {
      needs.push({
        fingerprint: segment.fingerprint,
        start: first + covered.sourceShift,
        frames: last - first,
        outputFirst: first,
      });
    }
  }
  return { needs, stillNeeded };
}
