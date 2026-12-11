import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment, GainRamp } from '@moviemaker/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAudioMixer, createMixFeed } from './index';
import type { PreparedAudioSource } from './index';
import {
  MIX_RING_MAX_FINGERPRINT_LENGTH,
  MIX_RING_MAX_FRAMES,
  createMixRingBuffer,
  createMixRingReader,
  createMixRingWriter,
  laneDataOffset,
  laneHeaderOffset,
  mixRingLayout,
} from './mix-ring';
import type { MixRingBlock, MixRingOptions, MixRingReader, MixRingWriter } from './mix-ring';

// The interleavings below are simulated: `audio`'s tests may import no `node:*` specifier, so no
// worker_threads. A seeded scheduler runs the writer's operations at every `Atomics.load` of a
// pull, the only points where the real threads' orders are observable, over the same functions.

// ---------------------------------------------------------------------------------------------
// Builders and independent arithmetic
// ---------------------------------------------------------------------------------------------

const SMALL: MixRingOptions = { readAhead: 4, lanes: 3 };
const WALK: MixRingOptions = { readAhead: 6, lanes: 3 };
const SENTINEL = 9;

// Offsets restated from the layout: 16 control bytes, then per lane 128 header bytes and its data.
function rawStride(options: MixRingOptions): number {
  return 128 + 2 * options.readAhead * 2 * 4;
}
function rawHeader(options: MixRingOptions, lane: number): number {
  return 16 + lane * rawStride(options);
}
function rawData(options: MixRingOptions, lane: number): number {
  return rawHeader(options, lane) + 128;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// The sample of source frame `frame`, channel `channel`, of `fingerprint`: a hash in [-0.5, 0.5).
function value(fingerprint: string, frame: number, channel: number): number {
  let hash = 2_166_136_261;
  for (let i = 0; i < fingerprint.length; i++) {
    hash = Math.imul(hash ^ fingerprint.charCodeAt(i), 16_777_619);
  }
  hash = Math.imul(hash ^ frame, 2_246_822_519);
  hash ^= hash >>> 13;
  hash = Math.imul(hash ^ (channel + 1), 3_266_489_917);
  hash ^= hash >>> 16;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

function run(fingerprint: string, first: number, count: number): Float32Array {
  const samples = new Float32Array(count * 2);
  for (let n = 0; n < count; n++) {
    samples[n * 2] = value(fingerprint, first + n, 0);
    samples[n * 2 + 1] = value(fingerprint, first + n, 1);
  }
  return samples;
}

function constantRun(level: number, count: number): Float32Array {
  return new Float32Array(count * 2).fill(level);
}

interface Pulled {
  readonly count: number;
  /** Frames whose samples differ from `value`, or whose slot past the count was touched. */
  readonly wrong: number[];
}

function pullChecked(
  reader: MixRingReader,
  fingerprint: string,
  start: number,
  frames: number,
): Pulled {
  const into = new Float32Array(frames * 2).fill(SENTINEL);
  const count = reader.pull(fingerprint, start, frames, into);
  const wrong: number[] = [];
  for (let n = 0; n < frames; n++) {
    const left = into[n * 2]!;
    const right = into[n * 2 + 1]!;
    if (n < count) {
      if (
        !Object.is(left, value(fingerprint, start + n, 0)) ||
        !Object.is(right, value(fingerprint, start + n, 1))
      ) {
        wrong.push(start + n);
      }
    } else if (left !== SENTINEL || right !== SENTINEL) {
      wrong.push(-1 - n);
    }
  }
  return { count, wrong };
}

interface Rig {
  readonly options: MixRingOptions;
  readonly buffer: ArrayBuffer | SharedArrayBuffer;
  readonly writer: MixRingWriter;
  readonly reader: MixRingReader;
}

// Epoch 1 begun on both sides at output frame 0.
function setup(options: MixRingOptions = SMALL, shared = true): Rig {
  const buffer = createMixRingBuffer(options, shared);
  const writer = createMixRingWriter(options, buffer);
  const reader = createMixRingReader(options, buffer);
  reader.seek(1, 0);
  writer.beginEpoch(1, 0);
  return { options, buffer, writer, reader };
}

// Appends `count` frames of the lane's run, computed from its next source frame.
function append(writer: MixRingWriter, lane: number, count: number): MixRingBlock {
  const info = writer.laneInfo(lane);
  return writer.write(lane, run(info.fingerprint, info.first + info.written, count), count);
}

function openLane(rig: Rig, fingerprint: string, first: number, shift: number, count: number) {
  const lane = rig.writer.assign(fingerprint, first, shift);
  if (count > 0) append(rig.writer, lane, count);
  return lane;
}

afterEach(() => {
  vi.restoreAllMocks();
});

// ---------------------------------------------------------------------------------------------
// Layout and buffers
// ---------------------------------------------------------------------------------------------

describe('RB1: the layout', () => {
  it('sizes the defaults: 8 lanes of 96 000 frames, 768 128 bytes a lane, 6 145 040 in all', () => {
    const layout = mixRingLayout({ readAhead: 48_000, lanes: 8 });

    expect(layout).toEqual({
      lanes: 8,
      laneFrames: 96_000,
      laneStride: 768_128,
      byteLength: 6_145_040,
    });
  });

  it('puts the control words first, then each lane as a 128-byte header and its data', () => {
    const layout = mixRingLayout(SMALL);

    expect(layout).toEqual({ lanes: 3, laneFrames: 8, laneStride: 192, byteLength: 592 });
    expect([0, 1, 2].map((lane) => laneHeaderOffset(layout, lane))).toEqual([16, 208, 400]);
    expect([0, 1, 2].map((lane) => laneDataOffset(layout, lane))).toEqual([144, 336, 528]);
  });

  it.each([
    ['readAhead 0', { readAhead: 0, lanes: 1 }],
    ['readAhead 1.5', { readAhead: 1.5, lanes: 1 }],
    ['readAhead NaN', { readAhead: Number.NaN, lanes: 1 }],
    ['readAhead 480 001', { readAhead: 480_001, lanes: 1 }],
    ['lanes 0', { readAhead: 4, lanes: 0 }],
    ['lanes 2.5', { readAhead: 4, lanes: 2.5 }],
    ['lanes 33', { readAhead: 4, lanes: 33 }],
  ])('refuses %s', (_label, options) => {
    expect(() => mixRingLayout(options)).toThrow(RangeError);
  });

  it('accepts the largest options', () => {
    expect(mixRingLayout({ readAhead: 480_000, lanes: 32 }).laneFrames).toBe(960_000);
    expect(mixRingLayout({ readAhead: 1, lanes: 1 }).byteLength).toBe(16 + 128 + 16);
  });

  it('makes a SharedArrayBuffer or a private ArrayBuffer of the layout size', () => {
    const shared = createMixRingBuffer(SMALL, true);
    const owned = createMixRingBuffer(SMALL, false);

    expect(shared).toBeInstanceOf(SharedArrayBuffer);
    expect(owned).toBeInstanceOf(ArrayBuffer);
    expect([shared.byteLength, owned.byteLength]).toEqual([592, 592]);
  });

  it('opens only a buffer of exactly the layout size', () => {
    const wrongSize = new ArrayBuffer(591);

    expect(() => createMixRingWriter(SMALL, wrongSize)).toThrow(RangeError);
    expect(() => createMixRingReader(SMALL, wrongSize)).toThrow(RangeError);
    expect(() => createMixRingReader(SMALL, new ArrayBuffer(593))).toThrow(RangeError);
  });

  it('keeps one layout in the bytes whoever reads them: control words, lane header, and samples at the stated offsets', () => {
    const { buffer, writer, reader } = setup();
    const ints = new Int32Array(buffer);
    const floats = new Float64Array(buffer);
    const samples = new Float32Array(buffer);
    const bytes = new Uint8Array(buffer);
    writer.assign('fp-x', 0, 0);
    const lane = writer.assign('fp1-abc', 40, -7);
    append(writer, lane, 3);
    const header = rawHeader(SMALL, lane);

    expect(lane).toBe(1);
    expect(ints[header / 4 + 1]).toBe(3);
    expect(ints[header / 4 + 2]).toBe(1);
    expect(ints[header / 4 + 3]).toBe(7);
    expect(floats[(header + 16) / 8]).toBe(40);
    expect(floats[(header + 24) / 8]).toBe(-7);
    expect(Array.from(bytes.subarray(header + 32, header + 39))).toEqual(
      Array.from('fp1-abc', (character) => character.charCodeAt(0)),
    );
    const dataStart = rawData(SMALL, lane) / 4;
    const stored = Array.from(samples.subarray(dataStart, dataStart + 6));
    expect(stored).toEqual(Array.from(run('fp1-abc', 40, 3)));
    expect(reader.epoch).toBe(1);
  });

  it('RB5: keeps the epoch, position, primed epoch, and missing count in the first four words', () => {
    const { buffer, writer, reader } = setup();
    const ints = new Int32Array(buffer);

    reader.seek(5, 100);
    reader.publishPosition(130);
    reader.addMissing(4);
    writer.beginEpoch(5, 100);
    writer.markPrimed(5);

    expect(Array.from(ints.subarray(0, 4))).toEqual([5, 30, 5, 4]);

    reader.seek(6, 200);

    expect(Array.from(ints.subarray(0, 4))).toEqual([6, 0, 5, 0]);
  });
});

// ---------------------------------------------------------------------------------------------
// Writes and pulls
// ---------------------------------------------------------------------------------------------

describe('RB3: a pull answers contiguously from its start', () => {
  it('returns the frames published, from the requested frame, and no more', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 100, 0, 5);

    const results = [
      pullChecked(rig.reader, 'fp-a', 100, 8),
      pullChecked(rig.reader, 'fp-a', 102, 8),
      pullChecked(rig.reader, 'fp-a', 104, 8),
      pullChecked(rig.reader, 'fp-a', 100, 3),
    ];

    expect(results.map((result) => result.count)).toEqual([5, 3, 1, 3]);
    expect(results.flatMap((result) => result.wrong)).toEqual([]);
  });

  it('answers 0 for a frame before the run, at its head, or past it: it never answers across a gap', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 100, 0, 5);

    const counts = [99, 105, 106, 1_000].map((start) =>
      rig.reader.pull('fp-a', start, 4, new Float32Array(8)),
    );
    const beforeAndAcross = rig.reader.pull('fp-a', 98, 8, new Float32Array(16));

    expect(counts).toEqual([0, 0, 0, 0]);
    expect(beforeAndAcross).toBe(0);
  });

  it('answers a reader that is ahead of the writer with 0 until the frames are published', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 3);

    const early = rig.reader.pull('fp-a', 3, 4, new Float32Array(8));
    append(rig.writer, lane, 2);
    const late = pullChecked(rig.reader, 'fp-a', 3, 4);

    expect(early).toBe(0);
    expect(late.count).toBe(2);
    expect(late.wrong).toEqual([]);
  });

  it('answers 0 for frames <= 0, a fraction of a start, a negative start, and an unknown fingerprint', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 5);
    const into = new Float32Array(8);

    expect([
      rig.reader.pull('fp-a', 0, 0, into),
      rig.reader.pull('fp-a', 0, Number.NaN, into),
      rig.reader.pull('fp-a', 0.5, 2, into),
      rig.reader.pull('fp-a', -1, 2, into),
      rig.reader.pull('fp-b', 0, 2, into),
      rig.reader.pull('x'.repeat(200), 0, 2, into),
    ]).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('floors a fractional frame count and never writes past the scratch it is given', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 8);
    const into = new Float32Array(6).fill(SENTINEL);

    const longAsk = rig.reader.pull('fp-a', 0, 8, into);
    const fraction = rig.reader.pull('fp-a', 0, 2.9, new Float32Array(8));

    expect(longAsk).toBe(3);
    expect(Array.from(into)).toEqual(Array.from(run('fp-a', 0, 3)));
    expect(fraction).toBe(2);
  });

  it('wraps inside the circular block: a run of 13 frames in 8 slots reads contiguously across the end', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 8);
    rig.reader.publishPosition(5);

    expect(rig.writer.room(lane)).toBe(5);
    const block = append(rig.writer, lane, 5);
    const wrapped = pullChecked(rig.reader, 'fp-a', 5, 8);
    const tail = pullChecked(rig.reader, 'fp-a', 8, 8);

    expect(block).toMatchObject({ at: 8, frames: 5 });
    expect([wrapped.count, tail.count]).toEqual([8, 5]);
    expect([...wrapped.wrong, ...tail.wrong]).toEqual([]);
  });

  it('wraps one block that itself crosses the end of the circular block', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 6);
    rig.reader.publishPosition(6);

    append(rig.writer, lane, 6);
    const result = pullChecked(rig.reader, 'fp-a', 6, 6);

    expect(result.count).toBe(6);
    expect(result.wrong).toEqual([]);
  });

  it('keeps the lane across several laps of the circular block', () => {
    const rig = setup();
    const lane = rig.writer.assign('fp-a', 7, 0);
    const problems: string[] = [];

    for (let position = 0; position < 100; position += 3) {
      rig.reader.publishPosition(position);
      append(rig.writer, lane, rig.writer.room(lane));
      const info = rig.writer.laneInfo(lane);
      const start = Math.max(position, 7);
      const result = pullChecked(rig.reader, 'fp-a', start, 8);
      const head = info.first + info.written;
      const expected = Math.max(0, Math.min(8, head - start));
      if (result.count !== expected || result.wrong.length > 0) {
        problems.push(`position ${position}: ${result.count} of ${expected}`);
      }
    }

    expect(problems).toEqual([]);
    expect(rig.writer.laneInfo(lane).written).toBeGreaterThanOrEqual(100);
  });

  it('answers 0 for a frame the play position has passed (released) even while its bytes remain', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 6);
    rig.reader.publishPosition(4);

    expect([
      rig.reader.pull('fp-a', 3, 2, new Float32Array(4)),
      rig.reader.pull('fp-a', 4, 2, new Float32Array(4)),
    ]).toEqual([0, 2]);
  });

  it('answers 0 for a frame the writer has lapped, and keeps the newest laps', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 8);
    rig.reader.publishPosition(8);
    append(rig.writer, lane, 8);
    const info = rig.writer.laneInfo(lane);

    const lapped = rig.reader.pull('fp-a', 7, 2, new Float32Array(4));
    const kept = pullChecked(rig.reader, 'fp-a', 8, 8);

    expect(info.written).toBe(16);
    expect(lapped).toBe(0);
    expect(kept.count).toBe(8);
    expect(kept.wrong).toEqual([]);
  });
});

describe('RB4: the writer never overwrites an unreleased frame', () => {
  it('takes no frame into a full lane until the play position passes some', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 8);
    const before = pullChecked(rig.reader, 'fp-a', 0, 8);

    const refused = rig.writer.write(lane, run('fp-a', 8, 4), 4);
    rig.reader.publishPosition(3);
    const accepted = rig.writer.write(lane, run('fp-a', 8, 4), 4);
    const after = pullChecked(rig.reader, 'fp-a', 3, 8);

    expect(before.count).toBe(8);
    expect(refused).toMatchObject({ at: 8, frames: 0 });
    expect(accepted).toMatchObject({ at: 8, frames: 3 });
    expect([after.count, after.wrong]).toEqual([8, []]);
  });

  it('writes the first part of a partial write and returns what it wrote, so the caller continues from there', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 6);

    const first = rig.writer.write(lane, run('fp-a', 6, 5), 5);
    const second = rig.writer.write(lane, run('fp-a', 8, 5), 5);

    expect(first).toMatchObject({ at: 6, frames: 2 });
    expect(second).toMatchObject({ at: 8, frames: 0 });
    expect(rig.writer.laneInfo(lane).written).toBe(8);
    expect(pullChecked(rig.reader, 'fp-a', 0, 8)).toEqual({ count: 8, wrong: [] });
  });

  it('releases source frames below the position plus the lane shift, not the position alone', () => {
    const shifted = setup();
    const plain = setup();
    const shiftedLane = openLane(shifted, 'fp-a', 100, -3, 8);
    const plainLane = openLane(plain, 'fp-a', 100, 0, 8);

    shifted.reader.publishPosition(105);
    plain.reader.publishPosition(105);

    // Output frame 105 reads source frame 102 at shift -3, so frames 100 and 101 are free.
    expect(shifted.writer.room(shiftedLane)).toBe(2);
    // At shift 0 it reads source frame 105, so frames 100 to 104 are free.
    expect(plain.writer.room(plainLane)).toBe(5);
  });

  it('releases the whole lane once the position is past its head', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 10, 0, 8);

    rig.reader.publishPosition(1_000);

    expect(rig.writer.room(lane)).toBe(8);
  });

  it('counts an epoch start frame in the position the writer compares with', () => {
    const rig = setup();
    rig.reader.seek(2, 500);
    rig.writer.beginEpoch(2, 500);
    const lane = openLane(rig, 'fp-a', 600, 100, 8);

    rig.reader.publishPosition(503);

    // Position 503 is 3 frames into the epoch; it reads source frame 603.
    expect(rig.writer.room(lane)).toBe(3);
  });

  it('keeps the frames of an unassigned lane out of reach: room 0', () => {
    const rig = setup();

    expect([0, 1, 2].map((lane) => rig.writer.room(lane))).toEqual([0, 0, 0]);
    expect(() => rig.writer.room(3)).toThrow(RangeError);
  });

  it('answers 0 for frames a lapping writer overwrote even if the reader has not released them (a position told too far ahead)', () => {
    const buffer = createMixRingBuffer(SMALL, false);
    const feeder = createMixRingWriter(SMALL);
    const applier = createMixRingWriter(SMALL, buffer);
    const processor = createMixRingReader(SMALL, buffer);
    processor.seek(1, 0);
    feeder.beginEpoch(1, 0);
    const lane = feeder.assign('fp-a', 0, 0);
    const send = (count: number) => {
      const samples = run('fp-a', feeder.laneInfo(lane).written, count);
      applier.apply(feeder.write(lane, samples, count), samples);
    };

    send(8);
    feeder.setPlayed(8);
    send(8);

    // The processor is still at 0, but frames 0 to 7 are gone.
    expect(processor.pull('fp-a', 0, 8, new Float32Array(16))).toBe(0);
    expect(processor.pull('fp-a', 7, 2, new Float32Array(4))).toBe(0);
    expect(pullChecked(processor, 'fp-a', 8, 8)).toEqual({ count: 8, wrong: [] });
  });

  it('treats a position of an earlier epoch as 0, so nothing is released by it', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 8);
    rig.reader.publishPosition(6);
    rig.reader.seek(2, 0);
    rig.reader.publishPosition(0);

    // The writer is still in epoch 1, and the reader's position word is relative to epoch 2.
    expect(rig.writer.room(lane)).toBe(0);
    rig.writer.beginEpoch(2, 0);
    expect(rig.writer.room(rig.writer.assign('fp-a', 0, 0))).toBe(8);
  });

  it('reads the position word when the epochs match', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 8);

    rig.reader.publishPosition(5);

    expect(rig.writer.room(lane)).toBe(5);
  });
});

describe('RB5 and SK2: flush on seek and epochs', () => {
  it('stops answering from the lanes of an earlier epoch at the seek', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 6);
    const before = rig.reader.pull('fp-a', 0, 4, new Float32Array(8));

    rig.reader.seek(2, 0);
    const after = rig.reader.pull('fp-a', 0, 4, new Float32Array(8));

    expect([before, after]).toEqual([4, 0]);
  });

  it('answers from a lane of the new epoch even where an old lane holds the same frames', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 6);
    openLane(rig, 'fp-a', 0, 0, 6);
    rig.reader.seek(2, 0);
    rig.writer.beginEpoch(2, 0);

    const fresh = openLane(rig, 'fp-a', 2, 0, 3);

    // Lane 1 still holds frames 0 to 5 of epoch 1, which would answer 4 frames from frame 2.
    expect(fresh).toBe(0);
    expect(pullChecked(rig.reader, 'fp-a', 2, 8)).toEqual({ count: 3, wrong: [] });
    expect(rig.reader.pull('fp-a', 0, 2, new Float32Array(4))).toBe(0);
  });

  it('ignores a lane of an epoch the reader has not reached', () => {
    const rig = setup();
    rig.writer.beginEpoch(2, 0);
    openLane(rig, 'fp-a', 0, 0, 4);

    expect(rig.reader.pull('fp-a', 0, 4, new Float32Array(8))).toBe(0);
    rig.reader.seek(2, 0);
    expect(pullChecked(rig.reader, 'fp-a', 0, 4)).toEqual({ count: 4, wrong: [] });
  });

  it('frees every lane at the start of an epoch and keeps the old lane readable only by the old epoch', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 3);
    openLane(rig, 'fp-b', 0, 0, 3);

    rig.writer.beginEpoch(2, 10);

    expect([0, 1, 2].map((lane) => rig.writer.laneInfo(lane).used)).toEqual([false, false, false]);
    expect(rig.writer.assign('fp-c', 0, 0)).toBe(0);
  });

  it('refuses epoch 0, a fractional epoch, and one past the 32-bit words', () => {
    const rig = setup();

    expect(() => rig.reader.seek(0, 0)).toThrow(RangeError);
    expect(() => rig.reader.seek(1.5, 0)).toThrow(RangeError);
    expect(() => rig.reader.seek(MIX_RING_MAX_FRAMES + 1, 0)).toThrow(RangeError);
    expect(() => rig.writer.beginEpoch(0, 0)).toThrow(RangeError);
    expect(() => rig.writer.beginEpoch(1, -1)).toThrow(RangeError);
    expect(() => rig.reader.seek(1, 0.5)).toThrow(RangeError);
  });

  it('answers nothing before the first seek', () => {
    const buffer = createMixRingBuffer(SMALL, true);
    const writer = createMixRingWriter(SMALL, buffer);
    const reader = createMixRingReader(SMALL, buffer);
    writer.beginEpoch(1, 0);
    append(writer, writer.assign('fp-a', 0, 0), 4);

    expect(reader.epoch).toBe(0);
    expect(reader.pull('fp-a', 0, 4, new Float32Array(8))).toBe(0);
    expect(reader.isPrimed()).toBe(false);
  });

  it('SK2: stores the position and the missing count before the epoch, so a writer that sees the epoch sees them', () => {
    const rig = setup();
    const ints = new Int32Array(rig.buffer);
    rig.reader.publishPosition(7);
    rig.reader.addMissing(3);
    const seen: string[] = [];
    const real = Atomics.store.bind(Atomics);
    vi.spyOn(Atomics, 'store').mockImplementation(((
      array: Int32Array,
      index: number,
      stored: number,
    ) => {
      if (index === 0) seen.push(`epoch=${stored} position=${ints[1]} missing=${ints[3]}`);
      return real(array, index, stored);
    }) as typeof Atomics.store);

    rig.reader.seek(2, 40);

    expect(seen).toEqual(['epoch=2 position=0 missing=0']);
  });
});

describe('RB3 and FW3: lanes', () => {
  it('assigns the lowest free lane and answers -1 when every lane is in use', () => {
    const rig = setup();

    const lanes = [
      rig.writer.assign('fp-a', 0, 0),
      rig.writer.assign('fp-b', 0, 0),
      rig.writer.assign('fp-c', 0, 0),
      rig.writer.assign('fp-d', 0, 0),
    ];

    expect(lanes).toEqual([0, 1, 2, -1]);
  });

  it('reuses a freed lane, the lowest first, and a lane freed twice is free once', () => {
    const rig = setup();
    for (const name of ['fp-a', 'fp-b', 'fp-c']) rig.writer.assign(name, 0, 0);

    rig.writer.freeLane(2);
    rig.writer.freeLane(1);
    rig.writer.freeLane(1);
    const lanes = [
      rig.writer.assign('fp-d', 0, 0),
      rig.writer.assign('fp-e', 0, 0),
      rig.writer.assign('fp-f', 0, 0),
    ];

    expect(lanes).toEqual([1, 2, -1]);
  });

  it('describes a lane by its run and keeps the number of frames written', () => {
    const rig = setup();
    const lane = rig.writer.assign('fp-a', 12, -5);
    append(rig.writer, lane, 3);

    expect(rig.writer.laneInfo(lane)).toEqual({
      used: true,
      fingerprint: 'fp-a',
      first: 12,
      shift: -5,
      written: 3,
    });
    expect(rig.writer.laneInfo(1).used).toBe(false);
  });

  it('keeps a freed lane readable until its next run publishes its first block', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 4);
    rig.writer.freeLane(lane);

    const freed = pullChecked(rig.reader, 'fp-a', 0, 4);
    const reassigned = rig.writer.assign('fp-b', 50, 0);
    const stillOld = pullChecked(rig.reader, 'fp-a', 0, 4);
    append(rig.writer, reassigned, 2);
    const replaced = rig.reader.pull('fp-a', 0, 4, new Float32Array(8));

    expect(reassigned).toBe(lane);
    expect([freed.count, stillOld.count, replaced]).toEqual([4, 4, 0]);
    expect(pullChecked(rig.reader, 'fp-b', 50, 4)).toEqual({ count: 2, wrong: [] });
  });

  it('answers from the lane of the same fingerprint holding the most frames from the start, the lowest on a tie', () => {
    const rig = setup();
    const low = rig.writer.assign('fp-a', 100, 0);
    const high = rig.writer.assign('fp-a', 102, 0);
    rig.writer.write(low, constantRun(0.25, 4), 4);
    rig.writer.write(high, constantRun(0.75, 8), 8);
    const into = new Float32Array(20);

    const onlyLow = rig.reader.pull('fp-a', 100, 10, into);
    const lowFirst = into[0];
    const moreInHigh = rig.reader.pull('fp-a', 102, 10, into);
    const highFirst = into[0];
    const tie = rig.reader.pull('fp-a', 102, 2, into);
    const tieFirst = into[0];

    expect([onlyLow, lowFirst]).toEqual([4, 0.25]);
    expect([moreInHigh, highFirst]).toEqual([8, 0.75]);
    expect([tie, tieFirst]).toEqual([2, 0.25]);
  });

  it('never mixes the samples of two fingerprints', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 6);
    openLane(rig, 'fp-b', 0, 0, 6);
    openLane(rig, 'fp-c', 0, 0, 6);

    const results = ['fp-a', 'fp-b', 'fp-c'].map((name) => pullChecked(rig.reader, name, 0, 6));

    expect(results.map((result) => result.count)).toEqual([6, 6, 6]);
    expect(results.flatMap((result) => result.wrong)).toEqual([]);
  });

  it('serves two runs of one fingerprint at different shifts from their own lanes', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 8);
    openLane(rig, 'fp-a', 0, 20, 8);
    rig.reader.publishPosition(5);

    // Position 5 releases source frames below 5 in the first lane and below 25 in the second.
    expect(pullChecked(rig.reader, 'fp-a', 5, 3)).toEqual({ count: 3, wrong: [] });
    expect(rig.reader.pull('fp-a', 25, 3, new Float32Array(6))).toBe(0);
  });

  it('refuses a lane that does not exist and a write to a lane that is not assigned', () => {
    const rig = setup();

    expect(() => rig.writer.freeLane(3)).toThrow(RangeError);
    expect(() => rig.writer.freeLane(-1)).toThrow(RangeError);
    expect(() => rig.writer.laneInfo(1.5)).toThrow(RangeError);
    expect(() => rig.writer.write(0, new Float32Array(2), 1)).toThrow(Error);
    expect(() => rig.writer.write(5, new Float32Array(2), 1)).toThrow(RangeError);
  });

  it('refuses a first frame or a shift that is not an integer, and an assign before an epoch', () => {
    const rig = setup();
    const fresh = createMixRingWriter(SMALL, createMixRingBuffer(SMALL, true));

    expect(() => rig.writer.assign('fp-a', -1, 0)).toThrow(RangeError);
    expect(() => rig.writer.assign('fp-a', 1.5, 0)).toThrow(RangeError);
    expect(() => rig.writer.assign('fp-a', 0, 0.5)).toThrow(RangeError);
    expect(() => rig.writer.assign('fp-a', 0, Number.NaN)).toThrow(RangeError);
    expect(() => fresh.assign('fp-a', 0, 0)).toThrow(Error);
    expect(() => rig.writer.write(0, new Float32Array(2), -1)).toThrow(RangeError);
  });
});

describe('RB1: fingerprints', () => {
  it.each([85, 96])('holds a fingerprint of %s characters, apart from its prefix', (length) => {
    const rig = setup();
    const long = `fp1-${'a'.repeat(length - 4)}`;
    const prefix = long.slice(0, -1);
    openLane(rig, long, 0, 0, 4);
    openLane(rig, prefix, 0, 0, 4);

    const results = [long, prefix].map((name) => pullChecked(rig.reader, name, 0, 4));

    expect(long).toHaveLength(length);
    expect(results.map((result) => result.count)).toEqual([4, 4]);
    expect(results.flatMap((result) => result.wrong)).toEqual([]);
  });

  it('tells fingerprints that differ in the last character, or only in length, apart', () => {
    const rig = setup();
    openLane(rig, 'fp1-ab', 0, 0, 4);
    openLane(rig, 'fp1-abc', 0, 0, 2);
    openLane(rig, 'fp1-abd', 0, 0, 3);

    expect(
      ['fp1-ab', 'fp1-abc', 'fp1-abd', 'fp1-a', 'fp1-abe'].map((name) =>
        rig.reader.pull(name, 0, 8, new Float32Array(16)),
      ),
    ).toEqual([4, 2, 3, 0, 0]);
  });

  it('refuses a fingerprint of 97 characters with a RangeError, whoever writes it', () => {
    const rig = setup();
    const tooLong = 'f'.repeat(MIX_RING_MAX_FINGERPRINT_LENGTH + 1);
    const block: MixRingBlock = {
      lane: 0,
      epoch: 1,
      fingerprint: tooLong,
      first: 0,
      shift: 0,
      at: 0,
      frames: 1,
    };

    expect(() => rig.writer.assign(tooLong, 0, 0)).toThrow(RangeError);
    expect(() => rig.writer.apply(block, new Float32Array(2))).toThrow(RangeError);
    expect(MIX_RING_MAX_FINGERPRINT_LENGTH).toBe(96);
  });

  it('refuses a fingerprint that is not ASCII', () => {
    const rig = setup();

    expect(() => rig.writer.assign('fp-\u00e9', 0, 0)).toThrow(RangeError);
  });
});

// ---------------------------------------------------------------------------------------------
// Publication order (RB2)
// ---------------------------------------------------------------------------------------------

describe('RB2: publication', () => {
  it('stores the count after the samples and the header, and starts a run unpublished', () => {
    const rig = setup();
    const lane = rig.writer.assign('fp-a', 40, -7);
    const header = rawHeader(SMALL, lane);
    const ints = new Int32Array(rig.buffer);
    const floats = new Float64Array(rig.buffer);
    const samples = new Float32Array(rig.buffer);
    const bytes = new Uint8Array(rig.buffer);
    const events: string[] = [];
    const problems: string[] = [];
    const real = Atomics.store.bind(Atomics);
    vi.spyOn(Atomics, 'store').mockImplementation(((
      array: Int32Array,
      index: number,
      stored: number,
    ) => {
      const word = index - header / 4;
      if (word === 0) events.push(`version=${stored}`);
      if (word === 1) {
        events.push(`written=${stored}`);
        if (stored > 0) {
          const published = ints[header / 4 + 1]!;
          const dataStart = rawData(SMALL, lane) / 4;
          for (let n = published; n < stored; n++) {
            const slot = n % 8;
            if (
              samples[dataStart + slot * 2] !== value('fp-a', 40 + n, 0) ||
              samples[dataStart + slot * 2 + 1] !== value('fp-a', 40 + n, 1)
            ) {
              problems.push(`frame ${n} not in its slot when ${stored} was published`);
            }
          }
          if (
            ints[header / 4 + 2] !== 1 ||
            floats[(header + 16) / 8] !== 40 ||
            floats[(header + 24) / 8] !== -7 ||
            ints[header / 4 + 3] !== 4 ||
            bytes[header + 32] !== 'f'.charCodeAt(0)
          ) {
            problems.push(`header not written when ${stored} was published`);
          }
        }
      }
      return real(array, index, stored);
    }) as typeof Atomics.store);

    append(rig.writer, lane, 3);
    append(rig.writer, lane, 5);

    expect(problems).toEqual([]);
    expect(events).toEqual(['version=1', 'written=0', 'version=2', 'written=3', 'written=8']);
  });

  it('publishes nothing for a block of no frames', () => {
    const rig = setup();
    const lane = rig.writer.assign('fp-a', 0, 0);
    const spy = vi.spyOn(Atomics, 'store');

    const block = rig.writer.write(lane, new Float32Array(0), 0);

    expect(block.frames).toBe(0);
    expect(spy).not.toHaveBeenCalled();
  });

  it('reads the samples after loading the count: frames published during the pull, before its load, are read whole', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 3);
    const writtenWord = rawHeader(SMALL, lane) / 4 + 1;
    const real = Atomics.load.bind(Atomics);
    let busy = false;
    vi.spyOn(Atomics, 'load').mockImplementation(((array: Int32Array, index: number) => {
      if (index === writtenWord && !busy) {
        busy = true;
        append(rig.writer, lane, 4);
        busy = false;
      }
      return real(array, index);
    }) as typeof Atomics.load);

    const result = pullChecked(rig.reader, 'fp-a', 0, 8);

    expect(result.count).toBe(7);
    expect(result.wrong).toEqual([]);
  });

  it('skips a lane whose header is being rewritten (an odd version) and takes nothing from it', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 4);
    const ints = new Int32Array(rig.buffer);

    ints[rawHeader(SMALL, lane) / 4] = 1;

    expect(rig.reader.pull('fp-a', 0, 4, new Float32Array(8))).toBe(0);
  });

  it('answers 0 when the lane is reassigned between choosing it and finishing the copy', () => {
    const rig = setup();
    const lane = openLane(rig, 'fp-a', 0, 0, 6);
    rig.writer.freeLane(lane);
    const versionWord = rawHeader(SMALL, lane) / 4;
    const real = Atomics.load.bind(Atomics);
    let versionLoads = 0;
    let busy = false;
    vi.spyOn(Atomics, 'load').mockImplementation(((array: Int32Array, index: number) => {
      if (index === versionWord && !busy) {
        versionLoads++;
        if (versionLoads === 2) {
          busy = true;
          append(rig.writer, rig.writer.assign('fp-b', 0, 0), 3);
          busy = false;
        }
      }
      return real(array, index);
    }) as typeof Atomics.load);

    const into = new Float32Array(12);
    const count = rig.reader.pull('fp-a', 0, 6, into);

    expect(versionLoads).toBe(2);
    expect(count).toBe(0);
    expect(rig.reader.pull('fp-b', 0, 3, new Float32Array(6))).toBe(3);
  });
});

// ---------------------------------------------------------------------------------------------
// Control words, the port variant's pieces
// ---------------------------------------------------------------------------------------------

describe('RB5: the reader and writer control words', () => {
  it('counts missing frames, saturates at the 32-bit limit, and restarts at a seek', () => {
    const rig = setup();

    rig.reader.addMissing(5);
    rig.reader.addMissing(0);
    rig.reader.addMissing(2);
    const counted = rig.reader.missing();
    rig.reader.addMissing(MIX_RING_MAX_FRAMES);
    const saturated = rig.reader.missing();
    rig.reader.seek(2, 0);

    expect([counted, saturated, rig.reader.missing()]).toEqual([7, MIX_RING_MAX_FRAMES, 0]);
    expect(() => rig.reader.addMissing(-1)).toThrow(RangeError);
    expect(() => rig.reader.addMissing(1.5)).toThrow(RangeError);
  });

  it('never moves the published position back within an epoch, nor before a seek, nor past the 32-bit words', () => {
    const rig = setup();
    const fresh = createMixRingReader(SMALL, createMixRingBuffer(SMALL, true));
    rig.reader.seek(2, 100);
    rig.reader.publishPosition(150);

    expect(() => rig.reader.publishPosition(149)).toThrow(RangeError);
    expect(() => rig.reader.publishPosition(99)).toThrow(RangeError);
    expect(() => rig.reader.publishPosition(100 + MIX_RING_MAX_FRAMES + 1)).toThrow(RangeError);
    expect(() => rig.reader.publishPosition(1.5)).toThrow(RangeError);
    expect(() => fresh.publishPosition(0)).toThrow(RangeError);
    rig.reader.publishPosition(150);
    rig.reader.publishPosition(100 + MIX_RING_MAX_FRAMES);
    expect(new Int32Array(rig.buffer)[1]).toBe(MIX_RING_MAX_FRAMES);
  });

  it.each([
    ['not primed', 0, 2, false],
    ['primed for this epoch', 2, 2, true],
    ['primed for an earlier epoch', 1, 2, false],
    ['primed for a later epoch', 3, 2, false],
  ])('reports %s', (_label, primedEpoch, readerEpoch, expected) => {
    const rig = setup();
    rig.reader.seek(readerEpoch, 0);
    if (primedEpoch > 0) rig.writer.markPrimed(primedEpoch);

    expect(rig.reader.isPrimed()).toBe(expected);
  });

  it('is not primed before the first seek even though the primed word reads 0', () => {
    const buffer = createMixRingBuffer(SMALL, true);

    expect(createMixRingReader(SMALL, buffer).isPrimed()).toBe(false);
    expect(() => createMixRingWriter(SMALL, buffer).markPrimed(0)).toThrow(RangeError);
  });
});

describe('RB6: the private ring of the port transport has the shared ring layout', () => {
  it('copies a block the feeder made into the processor ring byte for byte as the shared writer does', () => {
    const shared = setup(SMALL, true);
    const buffer = createMixRingBuffer(SMALL, false);
    const feeder = createMixRingWriter(SMALL);
    const applier = createMixRingWriter(SMALL, buffer);
    const processor = createMixRingReader(SMALL, buffer);
    processor.seek(1, 0);
    feeder.beginEpoch(1, 0);
    const lane = feeder.assign('fp-a', 30, 0);
    shared.writer.assign('fp-a', 30, 0);

    for (const count of [3, 5]) {
      const samples = run('fp-a', 30 + feeder.laneInfo(lane).written, count);
      applier.apply(feeder.write(lane, samples, count), samples);
      shared.writer.write(lane, samples, count);
    }

    expect(Array.from(new Uint8Array(buffer))).toEqual(Array.from(new Uint8Array(shared.buffer)));
    expect(pullChecked(processor, 'fp-a', 30, 8)).toEqual({ count: 8, wrong: [] });
  });

  it('keeps bookkeeping with no bytes: it refuses to apply, to prime, and takes the position by message', () => {
    const feeder = createMixRingWriter(SMALL);
    feeder.beginEpoch(1, 0);
    const lane = feeder.assign('fp-a', 0, 0);
    feeder.write(lane, new Float32Array(16), 8);

    expect(feeder.room(lane)).toBe(0);
    feeder.setPlayed(5);
    expect(feeder.room(lane)).toBe(5);
    expect(() =>
      feeder.apply({ ...blockOf(feeder, lane), frames: 0 }, new Float32Array(0)),
    ).toThrow(Error);
    expect(() => feeder.markPrimed(1)).toThrow(Error);
    expect(() => feeder.setPlayed(-1)).toThrow(RangeError);
  });

  it('refuses a block that does not continue the lane it names', () => {
    const buffer = createMixRingBuffer(SMALL, false);
    const applier = createMixRingWriter(SMALL, buffer);
    const first: MixRingBlock = {
      lane: 0,
      epoch: 1,
      fingerprint: 'fp-a',
      first: 10,
      shift: 2,
      at: 0,
      frames: 3,
    };
    applier.apply(first, run('fp-a', 10, 3));
    const next = { ...first, at: 3, frames: 2 };

    expect(() => applier.apply({ ...next, at: 4 }, run('fp-a', 14, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, epoch: 2 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, first: 11 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, shift: 3 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, fingerprint: 'fp-b' }, run('fp-a', 13, 2))).toThrow(
      RangeError,
    );
    expect(() => applier.apply({ ...next, lane: 1 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next }, run('fp-a', 13, 1))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, lane: 3 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, epoch: 0 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() => applier.apply({ ...next, shift: 0.5 }, run('fp-a', 13, 2))).toThrow(RangeError);
    expect(() =>
      applier.apply({ ...next, at: MIX_RING_MAX_FRAMES - 1, frames: 2 }, run('fp-a', 13, 2)),
    ).toThrow(RangeError);
    applier.apply(next, run('fp-a', 13, 2));
    expect(new Int32Array(buffer)[rawHeader(SMALL, 0) / 4 + 1]).toBe(5);
  });

  it('takes a block that ends exactly at the 32-bit count and refuses one frame more', () => {
    const buffer = createMixRingBuffer(SMALL, false);
    const applier = createMixRingWriter(SMALL, buffer);
    const ints = new Int32Array(buffer);
    const floats = new Float64Array(buffer);
    const header = rawHeader(SMALL, 0);
    const near = MIX_RING_MAX_FRAMES - 2;
    // A run that is 2 frames from the limit, set in the bytes directly.
    ints[header / 4 + 1] = near;
    ints[header / 4 + 2] = 1;
    ints[header / 4 + 3] = 4;
    floats[(header + 16) / 8] = 0;
    floats[(header + 24) / 8] = 0;
    new Uint8Array(buffer).set([102, 112, 45, 97], header + 32);
    const block: MixRingBlock = {
      lane: 0,
      epoch: 1,
      fingerprint: 'fp-a',
      first: 0,
      shift: 0,
      at: near,
      frames: 2,
    };

    expect(() => applier.apply({ ...block, frames: 3 }, new Float32Array(6))).toThrow(RangeError);
    applier.apply(block, new Float32Array(4));
    expect(ints[header / 4 + 1]).toBe(MIX_RING_MAX_FRAMES);
  });

  it('caps a run at the 32-bit count: the bookkeeping takes at most 2^31 - 1 frames', () => {
    const options: MixRingOptions = { readAhead: 480_000, lanes: 1 };
    const feeder = createMixRingWriter(options);
    feeder.beginEpoch(1, 0);
    const lane = feeder.assign('fp-a', 0, 0);
    const none = new Float32Array(0);
    let written = 0;

    for (let guard = 0; guard < 5_000; guard++) {
      feeder.setPlayed(written);
      const block = feeder.write(lane, none, 960_000);
      if (block.frames === 0) break;
      written += block.frames;
    }

    expect(feeder.laneInfo(lane).written).toBe(MIX_RING_MAX_FRAMES);
    expect(feeder.room(lane)).toBe(0);
  });
});

function blockOf(writer: MixRingWriter, lane: number): MixRingBlock {
  const info = writer.laneInfo(lane);
  return {
    lane,
    epoch: 1,
    fingerprint: info.fingerprint,
    first: info.first,
    shift: info.shift,
    at: info.written,
    frames: 1,
  };
}

// ---------------------------------------------------------------------------------------------
// No allocation in pull
// ---------------------------------------------------------------------------------------------

describe('RB3: pull allocates nothing', () => {
  it('constructs no typed array over 10 000 pulls, the views being made when the ring is opened', () => {
    const rig = setup();
    openLane(rig, 'fp-a', 0, 0, 8);
    openLane(rig, 'fp-b', 3, 0, 8);
    const into = new Float32Array(16);
    const names = ['Int32Array', 'Float64Array', 'Float32Array', 'Uint8Array'] as const;
    const originals = names.map((name) => Reflect.get(globalThis, name) as unknown);
    let constructed = 0;
    for (const name of names) {
      const Original = Reflect.get(globalThis, name) as new (...args: unknown[]) => object;
      Reflect.set(
        globalThis,
        name,
        class extends Original {
          constructor(...args: unknown[]) {
            super(...args);
            constructed++;
          }
        },
      );
    }

    let held = 0;
    try {
      for (let call = 0; call < 10_000; call++) {
        held += rig.reader.pull(call % 2 === 0 ? 'fp-a' : 'fp-b', 3 + (call % 4), 5, into);
      }
    } finally {
      names.forEach((name, index) => Reflect.set(globalThis, name, originals[index]));
    }

    expect(held).toBeGreaterThan(0);
    expect(constructed).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------
// The model: a plain-array oracle, and the harness that drives the ring against it
// ---------------------------------------------------------------------------------------------

interface Published {
  epoch: number;
  fingerprint: string;
  first: number;
  shift: number;
  written: number;
}
interface Booked {
  used: boolean;
  fingerprint: string;
  first: number;
  shift: number;
  written: number;
}

// Restates the rules frame by frame: a frame is held when it is in the run, not overwritten by a
// lap, and not released by the reader's position.
class RingModel {
  readonly published: (Published | null)[];
  readonly booked: Booked[];
  readerEpoch = 0;
  readerStart = 0;
  readerPlayed = 0;
  writerEpoch = 0;
  writerStart = 0;
  missing = 0;
  primed = 0;
  reassigned = 0;

  constructor(
    readonly laneFrames: number,
    lanes: number,
  ) {
    this.published = Array.from({ length: lanes }, () => null);
    this.booked = Array.from({ length: lanes }, () => ({
      used: false,
      fingerprint: '',
      first: 0,
      shift: 0,
      written: 0,
    }));
  }

  seek(epoch: number, start: number): void {
    this.readerEpoch = epoch;
    this.readerStart = start;
    this.readerPlayed = 0;
    this.missing = 0;
  }

  beginEpoch(epoch: number, start: number): void {
    this.writerEpoch = epoch;
    this.writerStart = start;
    for (const lane of this.booked) {
      lane.used = false;
      lane.written = 0;
    }
  }

  assign(fingerprint: string, first: number, shift: number): number {
    const lane = this.booked.findIndex((entry) => !entry.used);
    if (lane >= 0) this.booked[lane] = { used: true, fingerprint, first, shift, written: 0 };
    return lane;
  }

  free(lane: number): void {
    this.booked[lane]!.used = false;
  }

  room(lane: number): number {
    const entry = this.booked[lane]!;
    if (!entry.used) return 0;
    const played = this.writerEpoch === this.readerEpoch ? this.readerPlayed : 0;
    let unreleased = 0;
    for (let n = 0; n < entry.written; n++) {
      if (entry.first + n >= this.writerStart + played + entry.shift) unreleased++;
    }
    return Math.max(0, Math.min(this.laneFrames - unreleased, MIX_RING_MAX_FRAMES - entry.written));
  }

  write(lane: number, frames: number): void {
    if (frames === 0) return;
    const entry = this.booked[lane]!;
    const published = this.published[lane];
    if (entry.written === 0 || published === null || published === undefined) {
      this.published[lane] = {
        epoch: this.writerEpoch,
        fingerprint: entry.fingerprint,
        first: entry.first,
        shift: entry.shift,
        written: frames,
      };
      this.reassigned++;
    } else {
      published.written += frames;
    }
    entry.written += frames;
  }

  private isHeld(lane: Published, frame: number): boolean {
    const head = lane.first + lane.written;
    return (
      frame >= lane.first &&
      frame < head &&
      frame >= head - this.laneFrames &&
      frame >= this.readerStart + this.readerPlayed + lane.shift
    );
  }

  /** Frames the pull must return: the longest run held from `start`, over the lanes of the epoch. */
  pull(fingerprint: string, start: number, wanted: number): number {
    let best = 0;
    for (const lane of this.published) {
      if (lane === null) continue;
      if (lane.epoch !== this.readerEpoch || lane.fingerprint !== fingerprint) continue;
      let held = 0;
      while (held < wanted && this.isHeld(lane, start + held)) held++;
      best = Math.max(best, held);
    }
    return best;
  }
}

class Harness {
  readonly model: RingModel;
  readonly problems: string[] = [];
  readonly buffer: ArrayBuffer | SharedArrayBuffer;
  private readonly reader: MixRingReader;
  private readonly feeder: MixRingWriter;
  private readonly applier: MixRingWriter | null;
  private readonly fingerprints = ['fp-a', 'fp-b', 'fp-ab'];

  constructor(
    private readonly options: MixRingOptions,
    private readonly shared: boolean,
  ) {
    this.buffer = createMixRingBuffer(options, shared);
    this.reader = createMixRingReader(options, this.buffer);
    this.feeder = createMixRingWriter(options, shared ? this.buffer : undefined);
    this.applier = shared ? null : createMixRingWriter(options, this.buffer);
    this.model = new RingModel(2 * options.readAhead, options.lanes);
    this.seek(1, 0, true);
  }

  private fail(message: string): void {
    this.problems.push(message);
  }

  // A port feeder is told the position; a shared one reads it.
  private tell(): void {
    if (this.shared) return;
    const m = this.model;
    this.feeder.setPlayed(m.writerEpoch === m.readerEpoch ? m.readerPlayed : 0);
  }

  seek(epoch: number, start: number, withWriter: boolean): void {
    this.reader.seek(epoch, start);
    this.model.seek(epoch, start);
    if (withWriter) this.flushWriter();
    else this.tell();
  }

  flushWriter(): void {
    this.feeder.beginEpoch(this.model.readerEpoch, this.model.readerStart);
    this.model.beginEpoch(this.model.readerEpoch, this.model.readerStart);
    this.tell();
  }

  position(advance: number): void {
    const m = this.model;
    this.reader.publishPosition(m.readerStart + m.readerPlayed + advance);
    m.readerPlayed += advance;
    this.tell();
  }

  assign(fingerprint: string, first: number, shift: number): void {
    const lane = this.feeder.assign(fingerprint, first, shift);
    const expected = this.model.assign(fingerprint, first, shift);
    if (lane !== expected) this.fail(`assign gave lane ${lane}, expected ${expected}`);
  }

  free(lane: number): void {
    this.feeder.freeLane(lane);
    this.model.free(lane);
  }

  write(lane: number, count: number): void {
    const entry = this.model.booked[lane]!;
    if (!entry.used) return;
    const expectedRoom = this.model.room(lane);
    const room = this.feeder.room(lane);
    if (room !== expectedRoom)
      this.fail(`room of lane ${lane} is ${room}, expected ${expectedRoom}`);
    const at = entry.written;
    const samples = run(entry.fingerprint, entry.first + at, count);
    const block = this.feeder.write(lane, samples, count);
    const expectedFrames = Math.min(count, expectedRoom);
    if (block.frames !== expectedFrames || block.at !== at) {
      this.fail(`write gave ${block.at}+${block.frames}, expected ${at}+${expectedFrames}`);
    }
    if (this.applier !== null) this.applier.apply(block, samples);
    this.model.write(lane, expectedFrames);
  }

  missing(frames: number): void {
    this.reader.addMissing(frames);
    this.model.missing += frames;
    if (this.reader.missing() !== this.model.missing) this.fail('missing count differs');
  }

  prime(): void {
    const epoch = this.model.writerEpoch;
    if (this.applier === null) this.feeder.markPrimed(epoch);
    else this.applier.markPrimed(epoch);
    this.model.primed = epoch;
    const expected = this.model.readerEpoch !== 0 && this.model.primed === this.model.readerEpoch;
    if (this.reader.isPrimed() !== expected) this.fail('primed flag differs');
  }

  /** The exact answer. */
  pull(fingerprint: string, start: number, frames: number): void {
    const expected = this.model.pull(fingerprint, start, frames);
    const result = pullChecked(this.reader, fingerprint, start, frames);
    if (result.count !== expected) {
      this.fail(
        `pull ${fingerprint} ${start} +${frames} gave ${result.count}, expected ${expected}`,
      );
    }
    if (result.wrong.length > 0) this.fail(`pull ${fingerprint} ${start}: wrong ${result.wrong}`);
  }

  /** A pull the scheduler may interrupt: at least what was held when it began, and right frames. */
  pullInterleaved(fingerprint: string, start: number, frames: number, rng: () => number): void {
    const guaranteed = this.model.pull(fingerprint, start, frames);
    const reassignedBefore = this.model.reassigned;
    const real = Atomics.load.bind(Atomics);
    let busy = false;
    const spy = vi.spyOn(Atomics, 'load').mockImplementation(((
      array: Int32Array,
      index: number,
    ) => {
      if (!busy && rng() < 0.4) {
        busy = true;
        try {
          this.randomWriterOp(rng);
        } finally {
          busy = false;
        }
      }
      return real(array, index);
    }) as typeof Atomics.load);
    let result: Pulled;
    try {
      result = pullChecked(this.reader, fingerprint, start, frames);
    } finally {
      spy.mockRestore();
    }
    const intact = this.model.reassigned === reassignedBefore;
    // A copy discarded because its lane was reassigned may have touched the scratch.
    const wrong = result.wrong.filter((frame) => frame >= 0);
    if (wrong.length > 0) this.fail(`interleaved pull ${start}: wrong ${wrong}`);
    if (result.count > frames) this.fail(`interleaved pull gave ${result.count} of ${frames}`);
    if (intact && result.count < guaranteed) {
      this.fail(`interleaved pull ${fingerprint} ${start} gave ${result.count} < ${guaranteed}`);
    }
  }

  private pick(rng: () => number, count: number): number {
    return Math.floor(rng() * count);
  }

  randomWriterOp(rng: () => number): void {
    const roll = rng();
    const lane = this.pick(rng, this.options.lanes);
    if (roll < 0.6) {
      this.write(lane, this.pick(rng, 14));
    } else if (roll < 0.8) {
      this.free(lane);
    } else {
      const fingerprint = this.fingerprints[this.pick(rng, this.fingerprints.length)]!;
      this.assign(fingerprint, this.pick(rng, 40), this.pick(rng, 61) - 30);
    }
  }

  randomStep(rng: () => number): void {
    const roll = rng();
    const fingerprint = this.fingerprints[this.pick(rng, this.fingerprints.length)]!;
    if (roll < 0.45) {
      this.randomWriterOp(rng);
    } else if (roll < 0.6) {
      this.position(this.pick(rng, 9));
    } else if (roll < 0.9) {
      this.pull(fingerprint, this.pick(rng, 70), 1 + this.pick(rng, 20));
    } else if (roll < 0.94) {
      const epoch = this.model.readerEpoch + 1;
      this.seek(epoch, this.pick(rng, 30), rng() < 0.7);
    } else if (roll < 0.96) {
      if (this.model.writerEpoch !== this.model.readerEpoch) this.flushWriter();
    } else if (roll < 0.98) {
      this.missing(this.pick(rng, 6));
    } else {
      this.prime();
    }
  }
}

describe('RB1 to RB6: the ring against a plain-array model, over seeded walks', () => {
  const seeds = Array.from({ length: 24 }, (_unused, index) => index + 1);

  it.each(['shared', 'port'])(
    'answers every pull as the model does, and agrees on room and blocks (%s transport)',
    (transport) => {
      const problems: string[] = [];

      for (const seed of seeds) {
        const rng = seededRandom(seed);
        const harness = new Harness(WALK, transport === 'shared');
        for (let step = 0; step < 1_500; step++) harness.randomStep(rng);
        problems.push(...harness.problems.slice(0, 3).map((problem) => `seed ${seed}: ${problem}`));
      }

      expect(problems).toEqual([]);
    },
  );

  it('TR4: for one schedule the private ring holds the bytes the shared ring holds', () => {
    const different: number[] = [];

    for (const seed of seeds) {
      const shared = new Harness(WALK, true);
      const port = new Harness(WALK, false);
      const sharedRng = seededRandom(seed);
      const portRng = seededRandom(seed);
      for (let step = 0; step < 1_500; step++) {
        shared.randomStep(sharedRng);
        port.randomStep(portRng);
      }
      const left = new Uint8Array(shared.buffer);
      const right = new Uint8Array(port.buffer);
      if (left.length !== right.length || left.some((byte, index) => byte !== right[index])) {
        different.push(seed);
      }
    }

    expect(different).toEqual([]);
  });

  it("keeps every frame right and every held frame whole when the writer runs between the reader's atomic reads", () => {
    const problems: string[] = [];

    for (const seed of seeds) {
      const rng = seededRandom(1_000 + seed);
      const harness = new Harness(WALK, true);
      for (let step = 0; step < 600; step++) {
        const roll = rng();
        if (roll < 0.3) harness.randomWriterOp(rng);
        else if (roll < 0.4) harness.position(Math.floor(rng() * 7));
        else {
          const fingerprint = ['fp-a', 'fp-b', 'fp-ab'][Math.floor(rng() * 3)]!;
          harness.pullInterleaved(
            fingerprint,
            Math.floor(rng() * 70),
            1 + Math.floor(rng() * 20),
            rng,
          );
        }
      }
      problems.push(...harness.problems.slice(0, 3).map((problem) => `seed ${seed}: ${problem}`));
    }

    expect(problems).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// The mixer over the ring is the mixer over the feed (G3, MX5)
// ---------------------------------------------------------------------------------------------

function fakeSource(): PreparedAudioSource {
  return {
    open: async (fingerprint) => ({
      ok: true,
      value: {
        sampleRate: 48_000,
        channels: 2,
        frames: 10_000_000,
        read: async (start, into) => {
          for (let n = 0; n < into.length / 2; n++) {
            into[n * 2] = value(fingerprint, start + n, 0);
            into[n * 2 + 1] = value(fingerprint, start + n, 1);
          }
          return { ok: true, value: into.length / 2 };
        },
        close: () => undefined,
      },
    }),
  };
}

interface FrameSegment {
  readonly fingerprint: string;
  readonly start: number;
  readonly end: number;
  readonly sourceFirst: number;
  readonly level: number;
  readonly ramps?: readonly GainRamp[];
}

// Every frame count is a multiple of 6, so every time is a whole number of microseconds (125 µs = 6 frames).
function toSegment(spec: FrameSegment): AudioSegment {
  const micros = (frames: number) => (frames / 6) * 125;
  return {
    kind: 'music',
    clipId: asClipId('clip'),
    assetId: asAssetId('asset'),
    fingerprint: spec.fingerprint,
    start: micros(spec.start),
    end: micros(spec.end),
    mapping: {
      in: micros(spec.sourceFirst),
      out: micros(spec.sourceFirst + spec.end - spec.start),
      speed: 1,
    },
    pitch: 'preserve',
    gain: { level: spec.level, ramps: spec.ramps ?? [] },
  };
}

describe('G3 and RB3: the mixer over the ring in any quantum sizes is bit-identical to the mixer over the feed', () => {
  const specs: FrameSegment[] = [
    { fingerprint: 'fp-a', start: 0, end: 9_000, sourceFirst: 600, level: 1 },
    {
      fingerprint: 'fp-b',
      start: 6_000,
      end: 15_000,
      sourceFirst: 0,
      level: 0.5,
      ramps: [{ start: 125_000, length: 40_000, direction: 'in', shape: 'linear' }],
    },
    { fingerprint: 'fp-a', start: 8_400, end: 13_200, sourceFirst: 30_000, level: 0.7 },
  ];
  const totalFrames = 15_000;

  it.each([
    ['one frame', () => 1],
    ['127', () => 127],
    ['128', () => 128],
    ['129', () => 129],
    ['4 097', () => 4_097],
    [
      'seeded sizes of 1, 127, 128, 129, and 4 097',
      (() => {
        const rng = seededRandom(7);
        return () => [1, 127, 128, 129, 4_097][Math.floor(rng() * 5)]!;
      })(),
    ],
  ])('plays 15 000 frames in quanta of %s', async (_label, nextSize) => {
    const plan = { audio: specs.map(toSegment) };
    const feed = createMixFeed(fakeSource(), { maxFrames: 20_000 });
    await feed.fill(plan, 0, totalFrames);
    const options: MixRingOptions = { readAhead: 4_200, lanes: 3 };
    const rig = setup(options);
    const lanes = specs.map((spec) =>
      rig.writer.assign(spec.fingerprint, spec.sourceFirst, spec.sourceFirst - spec.start),
    );
    const runEnds = specs.map((spec) => spec.sourceFirst + spec.end - spec.start);
    const topUp = () => {
      specs.forEach((spec, index) => {
        const info = rig.writer.laneInfo(lanes[index]!);
        const wanted = Math.min(
          rig.writer.room(lanes[index]!),
          runEnds[index]! - spec.sourceFirst - info.written,
        );
        if (wanted > 0) append(rig.writer, lanes[index]!, wanted);
      });
    };
    topUp();
    const mixer = createAudioMixer();
    const reference = createAudioMixer();
    const differing: string[] = [];
    let missing = 0;

    for (let position = 0; position < totalFrames;) {
      const frames = Math.min(nextSize(), totalFrames - position);
      const viaRing = new Float32Array(frames * 2);
      const viaFeed = new Float32Array(frames * 2);
      missing += mixer.mix(plan, position, frames, viaRing, rig.reader);
      reference.mix(plan, position, frames, viaFeed, feed);
      for (let n = 0; n < viaRing.length; n++) {
        if (!Object.is(viaRing[n], viaFeed[n])) differing.push(`${position}:${n}`);
      }
      position += frames;
      rig.reader.publishPosition(position);
      topUp();
    }

    expect(differing.slice(0, 5)).toEqual([]);
    expect(missing).toBe(0);
    feed.close();
  });
});
