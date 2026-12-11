import { toSourceTime } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import {
  MAX_MIX_FRAME_END,
  audibleFrames,
  firstFrameAtOrAfter,
  frameGainTime,
  nearestFrame,
  segmentFrames,
} from './mix-frames';

const MAX_MICROS = BigInt(Number.MAX_SAFE_INTEGER);

function floorDiv(a: bigint, b: bigint): bigint {
  const quotient = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? quotient - 1n : quotient;
}

// The oracle restates MF in BigInt, written from the rule's words rather than the module's split.
function exactGainTime(frame: number): bigint {
  // round half up of 125 × frame / 6
  return floorDiv(2n * 125n * BigInt(frame) + 6n, 12n);
}

function exactFirstFrame(time: number): bigint {
  // ceil of 6 × time / 125
  return -floorDiv(-6n * BigInt(time), 125n);
}

function exactNearestFrame(duration: number): bigint {
  // round half up of 6 × duration / 125
  return floorDiv(2n * 6n * BigInt(duration) + 125n, 2n * 125n);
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

/** Integers in [0, limit) of every bit length, so each magnitude is met. */
function seededValues(seed: number, count: number, limit: bigint): number[] {
  const random = seededRandom(seed);
  const values: number[] = [];
  for (let n = 0; n < count; n += 1) {
    const bits = BigInt(1 + Math.floor(random() * 53));
    const wide =
      (BigInt(Math.floor(random() * 2 ** 32)) << 32n) | BigInt(Math.floor(random() * 2 ** 32));
    values.push(Number((wide & ((1n << bits) - 1n)) % limit));
  }
  return values;
}

const LAST_FRAME = MAX_MIX_FRAME_END - 1;
const BIG_FRAMES = [
  ...seededValues(11, 3000, BigInt(MAX_MIX_FRAME_END)),
  LAST_FRAME,
  LAST_FRAME - 1,
  LAST_FRAME - 5,
  72_057_594_037_926, // just under 2^53 / 125
  72_057_594_037_927,
  72_057_594_037_928,
  2 ** 32,
  2 ** 32 - 1,
];
const BIG_TIMES = [
  ...seededValues(12, 3000, MAX_MICROS + 1n),
  Number.MAX_SAFE_INTEGER,
  Number.MAX_SAFE_INTEGER - 1,
  2 ** 52,
  2 ** 52 + 1,
  2 ** 32,
];

describe('MAX_MIX_FRAME_END', () => {
  it('is the first frame after Number.MAX_SAFE_INTEGER µs: 432 345 564 227 568', () => {
    expect(MAX_MIX_FRAME_END).toBe(432_345_564_227_568);
    expect(BigInt(LAST_FRAME) * 125n <= MAX_MICROS * 6n).toBe(true);
    expect(BigInt(MAX_MIX_FRAME_END) * 125n > MAX_MICROS * 6n).toBe(true);
  });
});

describe('frameGainTime', () => {
  // Frames 3 and 9 are exact ties (62.5 and 187.5 µs) and round up (MF1).
  it.each([
    [0, 0],
    [1, 21],
    [2, 42],
    [3, 63],
    [4, 83],
    [5, 104],
    [6, 125],
    [7, 146],
    [8, 167],
    [9, 188],
    [10, 208],
    [11, 229],
    [12, 250],
    [48_000, 1_000_000],
    [48_003, 1_000_063],
  ])('frame %s is at %s µs (MF1)', (frame, micros) => {
    const time = frameGainTime(frame);

    expect(time).toBe(micros);
  });

  it('gives +0 for frame 0 (MF1)', () => {
    expect(Object.is(frameGainTime(0), 0)).toBe(true);
  });

  it('rounds a tie up: 62.5 µs is 63, not the half-down 62 (MF1)', () => {
    const tiesRoundedUp: number[] = [];
    for (let frame = 3; frame < 6000; frame += 6) {
      if (12 * frameGainTime(frame) - 250 * frame !== 6) tiesRoundedUp.push(frame);
    }

    expect(tiesRoundedUp).toEqual([]);
  });

  it('equals the BigInt oracle at 3 000 seeded frames up to the last frame, ties included (MF1, MF4)', () => {
    const wrong = BIG_FRAMES.filter(
      (frame) =>
        !Number.isSafeInteger(frameGainTime(frame)) ||
        BigInt(frameGainTime(frame)) !== exactGainTime(frame),
    );

    expect(wrong).toEqual([]);
  });

  it('equals the BigInt oracle at every frame of the first 100 000 (MF1)', () => {
    const wrong: number[] = [];
    for (let frame = 0; frame < 100_000; frame += 1) {
      if (BigInt(frameGainTime(frame)) !== exactGainTime(frame)) wrong.push(frame);
    }

    expect(wrong).toEqual([]);
  });

  it('is within half a microsecond of the exact time and advances 20 or 21 µs a frame (MF1)', () => {
    const wrong = BIG_FRAMES.filter((frame) => {
      // 12 × (rounded − exact) µs, which is at most 6
      const error = 12n * BigInt(frameGainTime(frame)) - 250n * BigInt(frame);
      const step =
        frame + 1 < MAX_MIX_FRAME_END ? frameGainTime(frame + 1) - frameGainTime(frame) : 20;
      return error > 6n || error < -6n || (step !== 20 && step !== 21);
    });

    expect(wrong).toEqual([]);
  });

  it('repeats every 6 frames as 125 µs (MF1)', () => {
    const wrong = BIG_FRAMES.filter(
      (frame) =>
        frame + 6 < MAX_MIX_FRAME_END && frameGainTime(frame + 6) - frameGainTime(frame) !== 125,
    );

    expect(wrong).toEqual([]);
  });

  it('is the same whatever the chunks a range is read in: 1, 7, 4 096, or one (MF4)', () => {
    const first = 4_000_000_000_007;
    const count = 10_000;
    const inChunks = (chunk: number): number[] => {
      const times: number[] = [];
      for (let chunkStart = 0; chunkStart < count; chunkStart += chunk) {
        const chunkEnd = Math.min(chunkStart + chunk, count);
        for (let frame = first + chunkStart; frame < first + chunkEnd; frame += 1) {
          times.push(frameGainTime(frame));
        }
      }
      return times;
    };
    const whole = inChunks(count);

    expect(inChunks(1)).toEqual(whole);
    expect(inChunks(7)).toEqual(whole);
    expect(inChunks(4096)).toEqual(whole);
    expect(whole.map(BigInt)).toEqual(
      Array.from({ length: count }, (_, n) => exactGainTime(first + n)),
    );
  });
});

describe('firstFrameAtOrAfter', () => {
  it.each([
    ['0 µs', 0, 0],
    ['1 µs, just after frame 0', 1, 1],
    ['20 µs, before frame 1 at 20.83', 20, 1],
    ['21 µs, after frame 1', 21, 2],
    ['125 µs, exactly frame 6', 125, 6],
    ['126 µs', 126, 7],
    ['1 s, exactly frame 48 000', 1_000_000, 48_000],
    ['1 000 001 µs', 1_000_001, 48_001],
  ])('%s: frame %s is %s (MF2)', (_label, time, frame) => {
    expect(firstFrameAtOrAfter(time)).toBe(frame);
  });

  it('is the first frame at or after the time, found by search, for every time up to 3 000 µs (MF2)', () => {
    const wrong: number[] = [];
    let frame = 0;
    for (let time = 0; time <= 3000; time += 1) {
      while (125 * frame < 6 * time) frame += 1;
      if (firstFrameAtOrAfter(time) !== frame) wrong.push(time);
    }

    expect(wrong).toEqual([]);
  });

  it('equals the BigInt oracle at 3 000 seeded times up to Number.MAX_SAFE_INTEGER µs (MF2, MF4)', () => {
    const wrong = BIG_TIMES.filter(
      (time) =>
        !Number.isSafeInteger(firstFrameAtOrAfter(time)) ||
        BigInt(firstFrameAtOrAfter(time)) !== exactFirstFrame(time),
    );

    expect(wrong).toEqual([]);
  });

  it('gives the largest time the first frame after it: Number.MAX_SAFE_INTEGER µs is frame 432 345 564 227 568', () => {
    expect(firstFrameAtOrAfter(Number.MAX_SAFE_INTEGER)).toBe(432_345_564_227_568);
  });
});

describe('nearestFrame', () => {
  // 6 × duration / 125 is never a tie, so half up and half down agree and only the nearest matters.
  it.each([
    ['0', 0, 0],
    ['10 µs, 0.48 frames', 10, 0],
    ['11 µs, 0.53 frames', 11, 1],
    ['62 µs, 2.98 frames', 62, 3],
    ['125 µs, 6 frames', 125, 6],
    ['1 s', 1_000_000, 48_000],
    ['−10 µs, −0.48 frames', -10, 0],
    ['−11 µs, −0.53 frames', -11, -1],
    ['−125 µs', -125, -6],
    ['−1 s', -1_000_000, -48_000],
  ])('%s is %s frames', (_label, duration, frames) => {
    const result = nearestFrame(duration);

    expect(Object.is(result, frames)).toBe(true);
  });

  it('is the BigInt oracle, signed, at 3 000 seeded durations up to ±Number.MAX_SAFE_INTEGER µs (MF3, MF4)', () => {
    const signed = BIG_TIMES.flatMap((time) => [time, -time]);
    const wrong = signed.filter(
      (duration) =>
        !Number.isSafeInteger(nearestFrame(duration)) ||
        BigInt(nearestFrame(duration)) !== exactNearestFrame(duration),
    );

    expect(wrong).toEqual([]);
  });

  it('is within half a frame of the exact position, and nearer than the frame either side (MF3)', () => {
    const farther = [...BIG_TIMES, ...BIG_TIMES.map((time) => -time)].filter((duration) => {
      const frames = nearestFrame(duration);
      // distance in 1/125 frame: |125 × frames − 6 × duration|
      const miss = (frame: number) => {
        const delta = 125n * BigInt(frame) - 6n * BigInt(duration);
        return delta < 0n ? -delta : delta;
      };
      return (
        miss(frames) > 62n || miss(frames) > miss(frames - 1) || miss(frames) > miss(frames + 1)
      );
    });

    expect(farther).toEqual([]);
  });
});

function bruteForceCovered(start: number, end: number): [number, number] {
  let first = 0;
  while (125 * first < 6 * start) first += 1;
  let after = first;
  while (125 * after < 6 * end) after += 1;
  return [first, after];
}

describe('segmentFrames', () => {
  it('covers the frames whose exact time is in [start, end), found by search, over 2 000 seeded segments (MF2)', () => {
    const random = seededRandom(21);
    const wrong: string[] = [];
    for (let n = 0; n < 2000; n += 1) {
      const start = Math.floor(random() * 5000);
      const end = start + Math.floor(random() * 3000);
      const frames = segmentFrames(start, end, 0, end - start);
      const [first, after] = bruteForceCovered(start, end);
      if (frames.first !== first || frames.end !== after) {
        wrong.push(`[${start}, ${end}): ${frames.first}..${frames.end} not ${first}..${after}`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('puts the gain time of every covered frame inside [start, end] (MF2)', () => {
    const random = seededRandom(22);
    const wrong: string[] = [];
    for (let n = 0; n < 2000; n += 1) {
      const start = Math.floor(random() * 100_000);
      const end = start + Math.floor(random() * 2000);
      const frames = segmentFrames(start, end, 0, end - start);
      for (let frame = frames.first; frame < frames.end; frame += 1) {
        const time = frameGainTime(frame);
        if (time < start || time > end)
          wrong.push(`frame ${frame} at ${time} not in [${start}, ${end}]`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('covers no frame for an empty segment and none for 1 µs between two frames (MF2)', () => {
    const empty = segmentFrames(125, 125, 0, 0);
    const between = segmentFrames(1, 2, 0, 1);

    expect([empty.first, empty.end]).toEqual([6, 6]);
    expect([between.first, between.end]).toEqual([1, 1]);
  });

  it('starts a segment at 1 s on frame 48 000 and ends one of 1 s at frame 96 000 (MF2)', () => {
    const frames = segmentFrames(1_000_000, 2_000_000, 0, 1_000_000);

    expect([frames.first, frames.end]).toEqual([48_000, 96_000]);
  });

  it('equals the BigInt oracle over seeded segments up to Number.MAX_SAFE_INTEGER µs (MF2, MF3, MF4)', () => {
    const times = BIG_TIMES.slice(0, 3000);
    const wrong: string[] = [];
    for (let n = 0; n + 3 < times.length; n += 4) {
      const [start, end] = [times[n]!, times[n + 1]!].sort((a, b) => a - b) as [number, number];
      const [sourceIn, sourceOut] = [times[n + 2]!, times[n + 3]!].sort((a, b) => a - b) as [
        number,
        number,
      ];
      const frames = segmentFrames(start, end, sourceIn, sourceOut);
      const expected = [
        exactFirstFrame(start),
        exactFirstFrame(end),
        exactNearestFrame(sourceIn - start),
        exactNearestFrame(sourceIn),
        exactNearestFrame(sourceOut),
      ];
      const actual = [
        frames.first,
        frames.end,
        frames.sourceShift,
        frames.sourceFirst,
        frames.sourceEnd,
      ];
      if (actual.some((value, i) => BigInt(value) !== expected[i])) {
        wrong.push(`[${start}, ${end}) over [${sourceIn}, ${sourceOut}): ${actual.join(' ')}`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('reads the source frame k + shift: shift 0 when the source starts with the segment, 6 for 125 µs later (MF3)', () => {
    const together = segmentFrames(500_000, 600_000, 500_000, 600_000);
    const later = segmentFrames(0, 1000, 125, 1125);
    const earlier = segmentFrames(1_000_000, 1_001_000, 0, 1000);

    expect(Object.is(together.sourceShift, 0)).toBe(true);
    expect(later.sourceShift).toBe(6);
    expect(earlier.sourceShift).toBe(-48_000);
  });

  it('rounds the shift to the nearest frame, toward zero never: 11 µs is 1 frame, −11 µs is −1 (MF3)', () => {
    const forward = segmentFrames(0, 100, 11, 111);
    const backward = segmentFrames(11, 111, 0, 100);
    const smallForward = segmentFrames(0, 100, 10, 110);
    const smallBackward = segmentFrames(10, 110, 0, 100);

    expect(forward.sourceShift).toBe(1);
    expect(backward.sourceShift).toBe(-1);
    expect(Object.is(smallForward.sourceShift, 0)).toBe(true);
    expect(Object.is(smallBackward.sourceShift, 0)).toBe(true);
  });

  it('reads a source frame within half a frame of the exact source position at the frame, 4 000 seeded cases (MF3)', () => {
    const times = BIG_TIMES.slice(0, 2000);
    const wrong: string[] = [];
    for (let n = 0; n + 1 < times.length; n += 2) {
      const start = times[n]!;
      const sourceIn = times[n + 1]!;
      const shift = segmentFrames(start, start, sourceIn, sourceIn).sourceShift;
      // |shift − 6 × (in − start) / 125| in 1/125 frame
      const miss = 125n * BigInt(shift) - 6n * (BigInt(sourceIn) - BigInt(start));
      if ((miss < 0n ? -miss : miss) > 62n)
        wrong.push(`start ${start}, in ${sourceIn}: shift ${shift}`);
    }

    expect(wrong).toEqual([]);
  });

  it('reads a source frame within half a frame and half a microsecond of the position toSourceTime gives (MF3)', () => {
    const random = seededRandom(31);
    const wrong: string[] = [];
    for (let n = 0; n < 300; n += 1) {
      const start = Math.floor(random() * 10_000_000);
      const length = 1 + Math.floor(random() * 50_000);
      const sourceIn = Math.floor(random() * 10_000_000);
      const mapping = { in: sourceIn, out: sourceIn + length + 1000, speed: 1 };
      const frames = segmentFrames(start, start + length, mapping.in, mapping.out);
      for (let frame = frames.first; frame < frames.end; frame += 1) {
        const time = frameGainTime(frame);
        const position = toSourceTime(mapping, start, time);
        // 12 × distance in µs between the frame's source time (k + shift) × 125 / 6 and `position`
        const distance = Math.abs(250 * (frame + frames.sourceShift) - 12 * position);
        if (distance > 125 + 6) wrong.push(`start ${start}, in ${sourceIn}, frame ${frame}`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('bounds the source window by the stored range: [round(6 × in / 125), round(6 × out / 125)) (MF3)', () => {
    const window = segmentFrames(1_000_000, 2_000_000, 3_000_000, 4_000_000);
    const unitSecond = segmentFrames(0, 1000, 125, 250);
    const empty = segmentFrames(0, 0, 500, 500);

    expect([window.sourceFirst, window.sourceEnd]).toEqual([144_000, 192_000]);
    expect([unitSecond.sourceFirst, unitSecond.sourceEnd]).toEqual([6, 12]);
    expect(empty.sourceEnd - empty.sourceFirst).toBe(0);
  });

  it('keeps the window and the covered frames within one frame of each other in length at speed 1 (MF3)', () => {
    const random = seededRandom(41);
    const wrong: string[] = [];
    for (let n = 0; n < 2000; n += 1) {
      const start = Math.floor(random() * 1_000_000_000);
      const length = Math.floor(random() * 5_000_000);
      const sourceIn = Math.floor(random() * 1_000_000_000);
      const frames = segmentFrames(start, start + length, sourceIn, sourceIn + length);
      const difference = frames.sourceEnd - frames.sourceFirst - (frames.end - frames.first);
      if (Math.abs(difference) > 1) wrong.push(`start ${start}, in ${sourceIn}, length ${length}`);
    }

    expect(wrong).toEqual([]);
  });

  it('handles the largest times: a segment ending at Number.MAX_SAFE_INTEGER µs over a source from 0 (MF4)', () => {
    const max = Number.MAX_SAFE_INTEGER;
    const frames = segmentFrames(max - 1000, max, 0, 1000);

    expect(frames.end).toBe(MAX_MIX_FRAME_END);
    expect(BigInt(frames.first)).toBe(exactFirstFrame(max - 1000));
    expect(BigInt(frames.sourceShift)).toBe(exactNearestFrame(-(max - 1000)));
    expect(frames.sourceShift).toBeLessThan(-432_000_000_000_000);
  });

  it.each([
    ['a negative start', -1, 10, 0, 10],
    ['a fractional start', 1.5, 10, 0, 10],
    ['a NaN end', 0, Number.NaN, 0, 10],
    ['an end past the safe range', 0, 2 ** 53, 0, 10],
    ['a negative source in', 0, 10, -1, 10],
    ['an infinite source out', 0, 10, 0, Number.POSITIVE_INFINITY],
    ['an end before the start', 10, 9, 0, 10],
    ['a source out before the source in', 0, 10, 5, 4],
  ])('rejects %s with a RangeError', (_label, start, end, sourceIn, sourceOut) => {
    const run = () => segmentFrames(start, end, sourceIn, sourceOut);

    expect(run).toThrow(RangeError);
  });
});

// The two cuts audibleFrames replaced, restated as they were written in the mixer and in the feed.
function formerMixerCut(frames: ReturnType<typeof segmentFrames>): [number, number] {
  return [frames.first, Math.min(frames.end, frames.sourceEnd - frames.sourceShift)];
}

function formerFeedCut(
  frames: ReturnType<typeof segmentFrames>,
  start: number,
  end: number,
): [number, number] {
  return [
    Math.max(start, frames.first),
    Math.min(end, frames.end, frames.sourceEnd - frames.sourceShift),
  ];
}

describe('audibleFrames', () => {
  // 100 000 µs is 4 800 frames; 20 000 µs is 960.
  it.each([
    ['a source as long as the segment', 0, 100_000, 0, 100_000, 0, 4800],
    ['a source window ending first: 2 400 frames', 0, 100_000, 0, 50_000, 0, 2400],
    [
      'a source from 20 000 µs to 70 000 µs: the window ends at 3 360, shift 960',
      0,
      100_000,
      20_000,
      70_000,
      0,
      2400,
    ],
    ['a source window ending after the segment', 0, 100_000, 0, 150_000, 0, 4800],
    ['a segment from 50 000 µs: frames 2 400 to 7 200', 50_000, 150_000, 0, 100_000, 2400, 7200],
  ])('cuts %s', (_label, start, end, sourceIn, sourceOut, first, last) => {
    const cut = audibleFrames(segmentFrames(start, end, sourceIn, sourceOut));

    expect([cut.first, cut.last]).toEqual([first, last]);
  });

  it('cuts to the range at both ends: [100, 200) of 4 800 frames is [100, 200)', () => {
    const frames = segmentFrames(0, 100_000, 0, 100_000);
    const cut = audibleFrames(frames, 100, 200);

    expect([cut.first, cut.last]).toEqual([100, 200]);
  });

  it('leaves a range that holds none of the frames empty: first not before last', () => {
    const frames = segmentFrames(0, 100_000, 0, 100_000);
    const after = audibleFrames(frames, 5000, 6000);
    const before = audibleFrames(segmentFrames(50_000, 100_000, 0, 50_000), 0, 100);

    expect(after.first).toBeGreaterThanOrEqual(after.last);
    expect(before.first).toBeGreaterThanOrEqual(before.last);
  });

  it('equals the mixer’s former cut without a range over 2 000 seeded segments', () => {
    const random = seededRandom(51);
    const wrong: string[] = [];
    for (let n = 0; n < 2000; n += 1) {
      const start = Math.floor(random() * 2_000_000);
      const length = Math.floor(random() * 500_000);
      const sourceIn = Math.floor(random() * 2_000_000);
      const sourceLength = Math.floor(random() * 500_000);
      const frames = segmentFrames(start, start + length, sourceIn, sourceIn + sourceLength);
      const cut = audibleFrames(frames);
      const [first, last] = formerMixerCut(frames);
      if (cut.first !== first || cut.last !== last) {
        wrong.push(`${n}: ${cut.first}..${cut.last} not ${first}..${last}`);
      }
    }

    expect(wrong).toEqual([]);
  });

  it('equals the feed’s former cut for a range over 2 000 seeded segments and ranges', () => {
    const random = seededRandom(52);
    const wrong: string[] = [];
    for (let n = 0; n < 2000; n += 1) {
      const start = Math.floor(random() * 2_000_000);
      const length = Math.floor(random() * 500_000);
      const sourceIn = Math.floor(random() * 2_000_000);
      const sourceLength = Math.floor(random() * 500_000);
      const frames = segmentFrames(start, start + length, sourceIn, sourceIn + sourceLength);
      const rangeStart = Math.floor(random() * 120_000);
      const rangeEnd = rangeStart + Math.floor(random() * 60_000);
      const cut = audibleFrames(frames, rangeStart, rangeEnd);
      const [first, last] = formerFeedCut(frames, rangeStart, rangeEnd);
      if (cut.first !== first || cut.last !== last) {
        wrong.push(`${n}: ${cut.first}..${cut.last} not ${first}..${last}`);
      }
    }

    expect(wrong).toEqual([]);
  });
});
