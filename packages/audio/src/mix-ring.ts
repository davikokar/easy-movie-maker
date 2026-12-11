import type { Fingerprint } from '@moviemaker/core';

import type { MixSource } from './mixer';

// One writer (the feeder) and one reader (the processor) share one buffer of this layout, whether
// its bytes are a SharedArrayBuffer or the processor's private ArrayBuffer (the port transport).
//
// Bytes: a control area of four 32-bit words, then `lanes` lanes of (header, data).
// Control words: the reader's epoch, its play position relative to the epoch's start, the epoch
// the writer has primed, and the source frames missing since the epoch began.
// Lane header (128 bytes): words version, written, epoch, fingerprint length; then the run's first
// source frame and its shift (64-bit floats); then the fingerprint's ASCII bytes.
// Lane data: `laneFrames` stereo frames of 32-bit floats, circular; frame k of a run is at slot
// k % laneFrames.

export interface MixRingOptions {
  /** Frames the writer keeps written ahead of the play position; a lane holds twice as many. An integer in [1, 480 000]. */
  readonly readAhead: number;
  /** Runs of source frames held at once: an integer in [1, 32]. */
  readonly lanes: number;
}

export interface MixRingLayout {
  readonly lanes: number;
  /** Frames one lane's circular block holds: 2 × readAhead. */
  readonly laneFrames: number;
  /** Bytes from one lane's header to the next. */
  readonly laneStride: number;
  readonly byteLength: number;
}

/** What `pull` and the writer see of one run of contiguous source frames. */
export interface MixRingBlock {
  readonly lane: number;
  readonly epoch: number;
  readonly fingerprint: Fingerprint;
  /** The run's first source frame, and the shift from an output frame to the source frame it reads. */
  readonly first: number;
  readonly shift: number;
  /** Frames of the run written before this block; the block holds source frames from `first + at`. */
  readonly at: number;
  readonly frames: number;
}

export interface MixRingLaneInfo {
  readonly used: boolean;
  readonly fingerprint: Fingerprint;
  readonly first: number;
  readonly shift: number;
  /** Frames of the run written so far. */
  readonly written: number;
}

export interface MixRingWriter {
  readonly lanes: number;
  /** Frames of one lane's circular block. */
  readonly laneFrames: number;
  /** Starts an epoch (a positive integer) whose play position starts at output frame `startFrame`; every lane is free. */
  beginEpoch(epoch: number, startFrame: number): void;
  /** Records the reader's play position, in frames from the epoch's start; shared writers read it themselves. */
  setPlayed(played: number): void;
  /** Gives the lowest free lane to a run of `fingerprint` whose first source frame is `first`; -1 when none is free. */
  assign(fingerprint: Fingerprint, first: number, shift: number): number;
  /** Frees a lane for `assign`; its published frames stay readable until it is assigned again. */
  freeLane(lane: number): void;
  laneInfo(lane: number): MixRingLaneInfo;
  /** Frames the lane can take now without overwriting a frame the reader has not released. */
  room(lane: number): number;
  /** Appends the first `min(frames, room)` frames of `samples` (interleaved) to the lane's run and returns the block it wrote. */
  write(lane: number, samples: Float32Array, frames: number): MixRingBlock;
  /** Copies a block a writer produced elsewhere into this ring's bytes and publishes it. */
  apply(block: MixRingBlock, samples: Float32Array): void;
  /** Marks `epoch` primed in the control words. */
  markPrimed(epoch: number): void;
}

export interface MixRingReader extends MixSource {
  /** The epoch the reader reads, 0 before the first `seek`. */
  readonly epoch: number;
  /** Flushes: lanes of earlier epochs stop answering, and the play position and missing count restart. */
  seek(epoch: number, startFrame: number): void;
  /** Publishes the output frame the reader will mix next; it never goes back within an epoch. */
  publishPosition(position: number): void;
  addMissing(frames: number): void;
  missing(): number;
  isPrimed(): boolean;
}

export const MIX_RING_MAX_FINGERPRINT_LENGTH = 96;
/** The most frames a play position or a run can reach in one epoch (32-bit control words). */
export const MIX_RING_MAX_FRAMES = 2_147_483_647;

const CHANNELS = 2;
const CONTROL_BYTES = 16;
const LANE_HEADER_BYTES = 128;
const HEADER_FIRST_BYTE = 16;
const HEADER_SHIFT_BYTE = 24;
const HEADER_FINGERPRINT_BYTE = 32;
const MAX_READ_AHEAD = 480_000;
const MAX_LANES = 32;

const CONTROL_EPOCH = 0;
const CONTROL_PLAYED = 1;
const CONTROL_PRIMED = 2;
const CONTROL_MISSING = 3;

const HEADER_VERSION = 0;
const HEADER_WRITTEN = 1;
const HEADER_EPOCH = 2;
const HEADER_FINGERPRINT_LENGTH = 3;

export function mixRingLayout(options: MixRingOptions): MixRingLayout {
  const { readAhead, lanes } = options;
  if (!Number.isInteger(readAhead) || readAhead < 1 || readAhead > MAX_READ_AHEAD) {
    throw new RangeError(
      `readAhead must be an integer in [1, ${MAX_READ_AHEAD}], got ${readAhead}`,
    );
  }
  if (!Number.isInteger(lanes) || lanes < 1 || lanes > MAX_LANES) {
    throw new RangeError(`lanes must be an integer in [1, ${MAX_LANES}], got ${lanes}`);
  }
  const laneFrames = 2 * readAhead;
  const laneStride = LANE_HEADER_BYTES + laneFrames * CHANNELS * Float32Array.BYTES_PER_ELEMENT;
  return { lanes, laneFrames, laneStride, byteLength: CONTROL_BYTES + lanes * laneStride };
}

export function laneHeaderOffset(layout: MixRingLayout, lane: number): number {
  return CONTROL_BYTES + lane * layout.laneStride;
}

export function laneDataOffset(layout: MixRingLayout, lane: number): number {
  return laneHeaderOffset(layout, lane) + LANE_HEADER_BYTES;
}

export function createMixRingBuffer(
  options: MixRingOptions,
  shared: boolean,
): ArrayBuffer | SharedArrayBuffer {
  const { byteLength } = mixRingLayout(options);
  return shared ? new SharedArrayBuffer(byteLength) : new ArrayBuffer(byteLength);
}

interface RingViews {
  readonly layout: MixRingLayout;
  readonly ints: Int32Array;
  readonly floats: Float64Array;
  readonly samples: Float32Array;
  readonly bytes: Uint8Array;
}

function openViews(options: MixRingOptions, buffer: ArrayBuffer | SharedArrayBuffer): RingViews {
  const layout = mixRingLayout(options);
  if (buffer.byteLength !== layout.byteLength) {
    throw new RangeError(`the ring needs ${layout.byteLength} bytes, got ${buffer.byteLength}`);
  }
  return {
    layout,
    ints: new Int32Array(buffer),
    floats: new Float64Array(buffer),
    samples: new Float32Array(buffer),
    bytes: new Uint8Array(buffer),
  };
}

function assertFingerprint(fingerprint: Fingerprint): void {
  if (fingerprint.length > MIX_RING_MAX_FINGERPRINT_LENGTH) {
    throw new RangeError(
      `a fingerprint has at most ${MIX_RING_MAX_FINGERPRINT_LENGTH} characters, got ${fingerprint.length}`,
    );
  }
  for (let i = 0; i < fingerprint.length; i++) {
    if (fingerprint.charCodeAt(i) > 127) {
      throw new RangeError(`a fingerprint is ASCII, character ${i} is not`);
    }
  }
}

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer, got ${value}`);
  }
}

function assertEpoch(epoch: number): void {
  if (!Number.isInteger(epoch) || epoch < 1 || epoch > MIX_RING_MAX_FRAMES) {
    throw new RangeError(`epoch must be an integer in [1, ${MIX_RING_MAX_FRAMES}], got ${epoch}`);
  }
}

function assertLane(layout: MixRingLayout, lane: number): void {
  if (!Number.isInteger(lane) || lane < 0 || lane >= layout.lanes) {
    throw new RangeError(`lane must be an integer in [0, ${layout.lanes}), got ${lane}`);
  }
}

function fingerprintMatches(
  bytes: Uint8Array,
  offset: number,
  length: number,
  fingerprint: Fingerprint,
): boolean {
  if (fingerprint.length !== length) return false;
  for (let i = 0; i < length; i++) {
    if (bytes[offset + i] !== fingerprint.charCodeAt(i)) return false;
  }
  return true;
}

export function createMixRingWriter(
  options: MixRingOptions,
  buffer?: ArrayBuffer | SharedArrayBuffer,
): MixRingWriter {
  const layout = mixRingLayout(options);
  const views = buffer === undefined ? null : openViews(options, buffer);
  const lanes: {
    used: boolean;
    fingerprint: Fingerprint;
    first: number;
    shift: number;
    written: number;
  }[] = [];
  for (let lane = 0; lane < layout.lanes; lane++) {
    lanes.push({ used: false, fingerprint: '', first: 0, shift: 0, written: 0 });
  }
  let epoch = 0;
  let epochStart = 0;
  let played = 0;

  function laneState(lane: number) {
    assertLane(layout, lane);
    return lanes[lane]!;
  }

  function refreshPlayed(): void {
    if (views === null) return;
    played =
      Atomics.load(views.ints, CONTROL_EPOCH) === epoch
        ? Atomics.load(views.ints, CONTROL_PLAYED)
        : 0;
  }

  function roomOf(lane: number): number {
    const state = laneState(lane);
    if (!state.used) return 0;
    refreshPlayed();
    const head = state.first + state.written;
    const released = Math.min(Math.max(epochStart + played + state.shift, state.first), head);
    const free = layout.laneFrames - (head - released);
    return Math.max(0, Math.min(free, MIX_RING_MAX_FRAMES - state.written));
  }

  function startRun(rings: RingViews, block: MixRingBlock): void {
    const header = laneHeaderOffset(layout, block.lane);
    const word = header / 4;
    const version = Atomics.load(rings.ints, word + HEADER_VERSION);
    Atomics.store(rings.ints, word + HEADER_VERSION, (version + 1) | 0);
    Atomics.store(rings.ints, word + HEADER_WRITTEN, 0);
    rings.ints[word + HEADER_EPOCH] = block.epoch;
    rings.ints[word + HEADER_FINGERPRINT_LENGTH] = block.fingerprint.length;
    rings.floats[(header + HEADER_FIRST_BYTE) / 8] = block.first;
    rings.floats[(header + HEADER_SHIFT_BYTE) / 8] = block.shift;
    for (let i = 0; i < block.fingerprint.length; i++) {
      rings.bytes[header + HEADER_FINGERPRINT_BYTE + i] = block.fingerprint.charCodeAt(i);
    }
    Atomics.store(rings.ints, word + HEADER_VERSION, (version + 2) | 0);
  }

  function continuesRun(rings: RingViews, block: MixRingBlock): boolean {
    const header = laneHeaderOffset(layout, block.lane);
    const word = header / 4;
    return (
      Atomics.load(rings.ints, word + HEADER_WRITTEN) === block.at &&
      rings.ints[word + HEADER_EPOCH] === block.epoch &&
      rings.floats[(header + HEADER_FIRST_BYTE) / 8] === block.first &&
      rings.floats[(header + HEADER_SHIFT_BYTE) / 8] === block.shift &&
      fingerprintMatches(
        rings.bytes,
        header + HEADER_FINGERPRINT_BYTE,
        rings.ints[word + HEADER_FINGERPRINT_LENGTH]!,
        block.fingerprint,
      )
    );
  }

  function applyTo(rings: RingViews, block: MixRingBlock, samples: Float32Array): void {
    assertLane(layout, block.lane);
    assertEpoch(block.epoch);
    assertFingerprint(block.fingerprint);
    assertNonNegativeInteger(block.first, 'first');
    assertNonNegativeInteger(block.at, 'at');
    assertNonNegativeInteger(block.frames, 'frames');
    if (!Number.isSafeInteger(block.shift)) {
      throw new RangeError(`shift must be a safe integer, got ${block.shift}`);
    }
    if (block.at + block.frames > MIX_RING_MAX_FRAMES) {
      throw new RangeError(`a run holds at most ${MIX_RING_MAX_FRAMES} frames`);
    }
    if (samples.length < block.frames * CHANNELS) {
      throw new RangeError(
        `samples holds ${samples.length}, ${block.frames * CHANNELS} are needed`,
      );
    }
    if (block.frames === 0) return;

    if (block.at === 0) {
      startRun(rings, block);
    } else if (!continuesRun(rings, block)) {
      throw new RangeError(`the block does not continue lane ${block.lane}'s run at ${block.at}`);
    }
    const dataStart = laneDataOffset(layout, block.lane) / Float32Array.BYTES_PER_ELEMENT;
    let slot = block.at % layout.laneFrames;
    for (let n = 0; n < block.frames; n++) {
      const index = dataStart + slot * CHANNELS;
      rings.samples[index] = samples[n * CHANNELS]!;
      rings.samples[index + 1] = samples[n * CHANNELS + 1]!;
      slot = slot + 1 === layout.laneFrames ? 0 : slot + 1;
    }
    Atomics.store(
      rings.ints,
      laneHeaderOffset(layout, block.lane) / 4 + HEADER_WRITTEN,
      block.at + block.frames,
    );
  }

  return {
    lanes: layout.lanes,
    laneFrames: layout.laneFrames,
    beginEpoch(next, startFrame) {
      assertEpoch(next);
      assertNonNegativeInteger(startFrame, 'startFrame');
      epoch = next;
      epochStart = startFrame;
      played = 0;
      for (const state of lanes) {
        state.used = false;
        state.written = 0;
      }
    },
    setPlayed(value) {
      assertNonNegativeInteger(value, 'played');
      played = value;
    },
    assign(fingerprint, first, shift) {
      if (epoch === 0) throw new Error('beginEpoch comes before assign');
      assertFingerprint(fingerprint);
      assertNonNegativeInteger(first, 'first');
      if (!Number.isSafeInteger(shift)) {
        throw new RangeError(`shift must be a safe integer, got ${shift}`);
      }
      const lane = lanes.findIndex((state) => !state.used);
      if (lane < 0) return -1;
      const state = lanes[lane]!;
      state.used = true;
      state.fingerprint = fingerprint;
      state.first = first;
      state.shift = shift;
      state.written = 0;
      return lane;
    },
    freeLane(lane) {
      laneState(lane).used = false;
    },
    laneInfo(lane) {
      return laneState(lane);
    },
    room: roomOf,
    write(lane, samples, frames) {
      assertNonNegativeInteger(frames, 'frames');
      const state = laneState(lane);
      if (!state.used) throw new Error(`lane ${lane} is not assigned`);
      const count = Math.min(frames, roomOf(lane));
      const block: MixRingBlock = {
        lane,
        epoch,
        fingerprint: state.fingerprint,
        first: state.first,
        shift: state.shift,
        at: state.written,
        frames: count,
      };
      if (views !== null) applyTo(views, block, samples);
      state.written += count;
      return block;
    },
    apply(block, samples) {
      if (views === null) throw new Error('this writer has no ring bytes');
      applyTo(views, block, samples);
    },
    markPrimed(value) {
      if (views === null) throw new Error('this writer has no ring bytes');
      assertEpoch(value);
      Atomics.store(views.ints, CONTROL_PRIMED, value);
    },
  };
}

export function createMixRingReader(
  options: MixRingOptions,
  buffer: ArrayBuffer | SharedArrayBuffer,
): MixRingReader {
  const { layout, ints, floats, samples, bytes } = openViews(options, buffer);
  const laneFrames = layout.laneFrames;
  let epoch = 0;
  let epochStart = 0;
  let played = 0;

  return {
    get epoch() {
      return epoch;
    },
    seek(next, startFrame) {
      assertEpoch(next);
      assertNonNegativeInteger(startFrame, 'startFrame');
      epoch = next;
      epochStart = startFrame;
      played = 0;
      // The epoch goes last: a writer that sees it also sees the restarted position.
      Atomics.store(ints, CONTROL_PLAYED, 0);
      Atomics.store(ints, CONTROL_MISSING, 0);
      Atomics.store(ints, CONTROL_EPOCH, next);
    },
    publishPosition(position) {
      assertNonNegativeInteger(position, 'position');
      const relative = position - epochStart;
      if (epoch === 0 || relative < played || relative > MIX_RING_MAX_FRAMES) {
        throw new RangeError(`position ${position} is outside epoch ${epoch}'s play`);
      }
      played = relative;
      Atomics.store(ints, CONTROL_PLAYED, relative);
    },
    addMissing(frames) {
      assertNonNegativeInteger(frames, 'frames');
      const total = Atomics.load(ints, CONTROL_MISSING) + frames;
      Atomics.store(ints, CONTROL_MISSING, Math.min(total, MIX_RING_MAX_FRAMES));
    },
    missing() {
      return Atomics.load(ints, CONTROL_MISSING);
    },
    isPrimed() {
      return epoch !== 0 && Atomics.load(ints, CONTROL_PRIMED) === epoch;
    },
    pull(fingerprint, start, frames, into) {
      if (!Number.isSafeInteger(start)) return 0;
      const wanted = Math.min(Math.floor(frames), Math.floor(into.length / CHANNELS));

      let bestLane = -1;
      let bestHeld = 0;
      let bestVersion = 0;
      let bestFirst = 0;
      for (let lane = 0; lane < layout.lanes; lane++) {
        const header = laneHeaderOffset(layout, lane);
        const word = header / 4;
        const version = Atomics.load(ints, word + HEADER_VERSION);
        if ((version & 1) !== 0) continue;
        const written = Atomics.load(ints, word + HEADER_WRITTEN);
        if (written <= 0) continue;
        if (ints[word + HEADER_EPOCH] !== epoch) continue;
        const stored = ints[word + HEADER_FINGERPRINT_LENGTH]!;
        if (!fingerprintMatches(bytes, header + HEADER_FINGERPRINT_BYTE, stored, fingerprint)) {
          continue;
        }
        const first = floats[(header + HEADER_FIRST_BYTE) / 8]!;
        const shift = floats[(header + HEADER_SHIFT_BYTE) / 8]!;
        const head = first + written;
        // Overwritten frames are below head - laneFrames; released ones, below the play position's source frame.
        const low = Math.max(first, head - laneFrames, epochStart + played + shift);
        // A start at or past the head holds no frame (held <= 0) and is never chosen.
        if (start < low) continue;
        const held = Math.min(wanted, head - start);
        if (held > bestHeld) {
          bestLane = lane;
          bestHeld = held;
          bestVersion = version;
          bestFirst = first;
        }
      }
      if (bestLane < 0) return 0;

      const dataStart = laneDataOffset(layout, bestLane) / Float32Array.BYTES_PER_ELEMENT;
      let slot = (start - bestFirst) % laneFrames;
      for (let n = 0; n < bestHeld; n++) {
        const index = dataStart + slot * CHANNELS;
        into[n * CHANNELS] = samples[index]!;
        into[n * CHANNELS + 1] = samples[index + 1]!;
        slot = slot + 1 === laneFrames ? 0 : slot + 1;
      }
      // A lane reassigned during the copy gives nothing.
      const versionAfter = Atomics.load(
        ints,
        laneHeaderOffset(layout, bestLane) / 4 + HEADER_VERSION,
      );
      return versionAfter === bestVersion ? bestHeld : 0;
    },
  };
}
