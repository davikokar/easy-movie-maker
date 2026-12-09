import { describe, expect, it } from 'vitest';

import {
  createPositionStepper,
  createResampler,
  isSupportedSampleRate,
  kernelTaps,
  passbandLimitHz,
  resampledLength,
} from './resampler';

const OUT = 48_000;
const RATES = [8_000, 11_025, 16_000, 22_050, 32_000, 44_100, 48_000, 88_200, 96_000, 192_000];
const RATES_NOT_48K = RATES.filter((rate) => rate !== OUT);
const DOWNSAMPLING_RATES = RATES.filter((rate) => rate > OUT);

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function concat(parts: readonly Float32Array[]): Float32Array {
  const joined = new Float32Array(parts.reduce((total, part) => total + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }
  return joined;
}

/** Pushes the planes in the given chunk sizes (the last may be shorter), then finishes. */
function resampleChunked(
  rate: number,
  planes: readonly Float32Array[],
  chunkSizes: Iterable<number>,
): Float32Array[] {
  const resampler = createResampler(rate, planes.length);
  const parts: Float32Array[][] = planes.map(() => []);
  const frames = planes[0]!.length;
  let at = 0;
  for (const size of chunkSizes) {
    if (at >= frames) break;
    const end = Math.min(frames, at + size);
    const out = resampler.push(planes.map((plane) => plane.subarray(at, end)));
    out.forEach((plane, channel) => parts[channel]!.push(plane));
    at = end;
  }
  if (at < frames) throw new Error('the chunk sizes did not cover the input');
  resampler.finish().forEach((plane, channel) => parts[channel]!.push(plane));
  return parts.map(concat);
}

function resampleWhole(rate: number, planes: readonly Float32Array[]): Float32Array[] {
  return resampleChunked(rate, planes, [planes[0]!.length]);
}

function randomChunkSizes(random: () => number, maxSize: number): Iterable<number> {
  return {
    *[Symbol.iterator]() {
      for (;;) yield 1 + Math.floor(random() * maxSize);
    },
  };
}

function noise(random: () => number, frames: number): Float32Array {
  return Float32Array.from({ length: frames }, () => random() * 2 - 1);
}

function bitsOf(samples: Float32Array): Uint32Array {
  return new Uint32Array(samples.buffer, samples.byteOffset, samples.length);
}

function sineInput(frequency: number, rate: number, frames: number, phase: number): Float32Array {
  return Float32Array.from({ length: frames }, (_, i) =>
    Math.sin((2 * Math.PI * frequency * i) / rate + phase),
  );
}

function sineExpected(frequency: number, frames: number, phase: number): Float64Array {
  return Float64Array.from({ length: frames }, (_, n) =>
    Math.sin((2 * Math.PI * frequency * n) / OUT + phase),
  );
}

/** Output frames within half a kernel of either end, which RS7 leaves out. */
function edgeFrames(rate: number): number {
  return Math.ceil(((kernelTaps(rate) / 2) * OUT) / rate) + 2;
}

function goertzelMagnitude(
  samples: ArrayLike<number>,
  frequency: number,
  from: number,
  to: number,
): number {
  const w = (2 * Math.PI * frequency) / OUT;
  let re = 0;
  let im = 0;
  for (let n = from; n < to; n++) {
    re += samples[n]! * Math.cos(w * n);
    im -= samples[n]! * Math.sin(w * n);
  }
  return Math.hypot(re, im);
}

function decibels(ratio: number): number {
  return 20 * Math.log10(Math.max(ratio, 1e-30));
}

interface ToneMeasure {
  readonly levelDb: number;
  readonly residualDb: number;
}

/** A unit sine at `frequency` through the resampler, against the analytic sine at the output instants. */
function measurePassbandTone(rate: number, frequency: number, seconds = 0.2): ToneMeasure {
  const phase = 0.3;
  const output = resampleWhole(rate, [
    sineInput(frequency, rate, Math.round(rate * seconds), phase),
  ])[0]!;
  const expected = sineExpected(frequency, output.length, phase);
  const from = edgeFrames(rate);
  const to = output.length - from;
  let signal = 0;
  let residual = 0;
  for (let n = from; n < to; n++) {
    signal += expected[n]! ** 2;
    residual += (output[n]! - expected[n]!) ** 2;
  }
  return {
    levelDb: decibels(
      goertzelMagnitude(output, frequency, from, to) /
        goertzelMagnitude(expected, frequency, from, to),
    ),
    residualDb: decibels(Math.sqrt(residual / signal)),
  };
}

/** The output's RMS against the input tone's, for a tone the output rate cannot carry. */
function measureStopbandTone(rate: number, frequency: number): number {
  const output = resampleWhole(rate, [sineInput(frequency, rate, Math.round(rate * 0.2), 0.7)])[0]!;
  const from = edgeFrames(rate);
  let energy = 0;
  for (let n = from; n < output.length - from; n++) energy += output[n]! ** 2;
  return decibels(Math.sqrt(energy / (output.length - 2 * from)) / Math.SQRT1_2);
}

function passbandTones(rate: number): number[] {
  const limit = passbandLimitHz(rate);
  return [100, 1_000, limit / 4, limit / 2, (3 * limit) / 4, 0.9 * limit, limit].filter(
    (tone) => tone <= limit,
  );
}

describe('resampler: rates and the kernel', () => {
  it.each([
    [8_000, true],
    [44_100, true],
    [384_000, true],
    [7_999, false],
    [384_001, false],
    [44_100.5, false],
    [0, false],
    [-48_000, false],
    [Number.NaN, false],
    [Number.POSITIVE_INFINITY, false],
  ])('isSupportedSampleRate(%s) is %s (RS6, CH2)', (rate, supported) => {
    expect(isSupportedSampleRate(rate)).toBe(supported);
  });

  it('refuses an unsupported rate or channel count with a RangeError', () => {
    expect(() => createResampler(7_999, 2)).toThrow(RangeError);
    expect(() => createResampler(44_100.5, 2)).toThrow(RangeError);
    expect(() => createResampler(44_100, 0)).toThrow(RangeError);
    expect(() => resampledLength(10, 384_001)).toThrow(RangeError);
    expect(() => resampledLength(-1, 44_100)).toThrow(RangeError);
    expect(() => resampledLength(1.5, 44_100)).toThrow(RangeError);
  });

  it.each([
    [8_000, 64],
    [11_025, 64],
    [16_000, 64],
    [22_050, 64],
    [32_000, 64],
    [44_100, 64],
    [48_000, 64],
    [64_000, 64],
    [64_001, 64],
    [65_000, 64],
    [66_000, 66],
    [88_200, 88],
    [96_000, 96],
    [192_000, 192],
    [384_000, 384],
  ])('%s Hz uses %s taps (RS5 bound)', (rate, taps) => {
    expect(kernelTaps(rate)).toBe(taps);
  });

  it('never uses more than 64 taps up to 64 000 Hz or ceil(rate / 1 000) above, and an even number (RS5)', () => {
    const broken: number[] = [];
    for (let rate = 8_000; rate <= 384_000; rate++) {
      const bound = rate <= 64_000 ? 64 : Math.ceil(rate / 1_000);
      const taps = kernelTaps(rate);
      if (taps > bound || taps % 2 !== 0 || taps < 64) broken.push(rate);
    }
    expect(broken).toEqual([]);
  });

  it.each([
    [8_000, 3_264],
    [22_050, 8_996.4],
    [44_100, 17_992.8],
    [44_118, 18_000],
    [48_000, 18_000],
    [192_000, 18_000],
  ])('the passband limit at %s Hz is %s Hz (RS5)', (rate, limit) => {
    expect(passbandLimitHz(rate)).toBeCloseTo(limit, 6);
  });
});

describe('resampler: the output length (RS1)', () => {
  it.each([
    [8_000, 0, 0],
    [8_000, 1, 6],
    [8_000, 8_000, 48_000],
    [11_025, 11_025, 48_000],
    [44_100, 0, 0],
    [44_100, 1, 1],
    [44_100, 44_100, 48_000],
    [44_100, 44_101, 48_001],
    [44_100, 45_056, 49_041],
    [48_000, 12_345, 12_345],
    [88_200, 1, 1],
    [88_200, 2, 1],
    [88_200, 88_200, 48_000],
    [96_000, 1, 1],
    [96_000, 2, 1],
    [96_000, 3, 2],
    [96_000, 5, 3],
    [192_000, 1, 0],
    [192_000, 2, 1],
    [192_000, 6, 2],
    [192_000, 7, 2],
    [192_000, 192_000, 48_000],
    [192_000, 192_000 * 36_000, 48_000 * 36_000],
  ])('%s Hz: %s frames in give %s out', (rate, frames, expected) => {
    expect(resampledLength(frames, rate)).toBe(expected);
  });

  it('is exact where doubles are not: 2^40 frames at 11 025 Hz, 2^53 - 1 at 96 000 Hz (a tie up)', () => {
    expect(resampledLength(2 ** 40, 11_025)).toBe(4_786_989_399_841);
    expect(resampledLength(Number.MAX_SAFE_INTEGER, 96_000)).toBe(2 ** 52);
  });

  it.each(RATES_NOT_48K)(
    'streams exactly resampledLength frames at %s Hz, however it is chunked',
    (rate) => {
      const random = mulberry32(rate);
      const totals: number[] = [];
      for (const frames of [0, 1, 2, 3, 7, 100, 1_001, 5_000]) {
        const planes = [noise(random, frames)];
        for (const chunks of [[Math.max(1, frames)], randomChunkSizes(random, 300)]) {
          const out = resampleChunked(rate, planes, chunks)[0]!;
          if (out.length !== resampledLength(frames, rate)) totals.push(frames);
        }
      }
      expect(totals).toEqual([]);
    },
  );
});

describe('resampler: exact positions (RS2)', () => {
  it.each([
    [8_000, 10_000_000],
    [44_100, 172_800_000],
    [96_000, 10_000_000],
    [192_000, 10_000_000],
  ])(
    'steps %s Hz to the exact input position after %s output frames',
    (rate, steps) => {
      const stepper = createPositionStepper(rate);
      const unit = OUT / stepper.denominator;
      const checkpoints = new Set([1, 2, 3, 1_000, 48_000, 1_000_003, 10_000_000, steps]);
      const broken: number[] = [];
      for (let n = 1; n <= steps; n++) {
        stepper.advance();
        if (checkpoints.has(n)) {
          // position × 48 000 = n × rate, in integers
          const exact =
            BigInt(stepper.whole) * 48_000n + BigInt(stepper.rem) * BigInt(unit) ===
            BigInt(n) * BigInt(rate);
          if (!exact || stepper.rem < 0 || stepper.rem >= stepper.denominator) broken.push(n);
        }
      }
      expect(broken).toEqual([]);
    },
    60_000,
  );

  it.each([
    [8_000, 6],
    [11_025, 640],
    [16_000, 3],
    [22_050, 320],
    [32_000, 3],
    [44_100, 160],
    [88_200, 80],
    [96_000, 1],
    [192_000, 1],
  ])('the position at %s Hz has %s steps to the whole frame', (rate, denominator) => {
    expect(createPositionStepper(rate).denominator).toBe(denominator);
  });
});

describe('resampler: 48 kHz (RS3)', () => {
  it('gives the input back bit for bit, in any chunking, every special value included', () => {
    const special = [
      0,
      -0,
      1,
      -1,
      Number.MIN_VALUE,
      1e-40,
      3.4028234663852886e38,
      Number.NaN,
      Infinity,
      -Infinity,
    ];
    const random = mulberry32(3);
    const left = Float32Array.from({ length: 5_000 }, (_, i) =>
      i < special.length ? special[i]! : random() * 2 - 1,
    );
    const right = noise(random, 5_000);
    for (const chunks of [[5_000], randomChunkSizes(random, 400), [1, 1, 1, 4_997]]) {
      const out = resampleChunked(OUT, [left, right], chunks);
      expect(Array.from(bitsOf(out[0]!))).toEqual(Array.from(bitsOf(left)));
      expect(Array.from(bitsOf(out[1]!))).toEqual(Array.from(bitsOf(right)));
    }
  });

  it('copies: changing the input afterwards does not change the output', () => {
    const resampler = createResampler(OUT, 1);
    const input = new Float32Array([1, 2, 3]);
    const out = resampler.push([input])[0]!;
    input.fill(9);
    expect(Array.from(out)).toEqual([1, 2, 3]);
  });
});

describe('resampler: chunking (RS4)', () => {
  it.each(RATES_NOT_48K)('%s Hz: the output is bit-identical for 40 seeded chunkings', (rate) => {
    const random = mulberry32(rate + 1);
    const frames = 3_000;
    const planes = [noise(random, frames), noise(random, frames)];
    const whole = resampleWhole(rate, planes);
    const broken: string[] = [];
    for (let run = 0; run < 40; run++) {
      const maxSize = run < 10 ? 3 : run < 20 ? 50 : 1_500;
      const out = resampleChunked(rate, planes, randomChunkSizes(random, maxSize));
      for (let channel = 0; channel < 2; channel++) {
        if (out[channel]!.length !== whole[channel]!.length) broken.push(`run ${run}: length`);
        else if (bitsOf(out[channel]!).some((bits, i) => bits !== bitsOf(whole[channel]!)[i])) {
          broken.push(`run ${run}: channel ${channel}`);
        }
      }
    }
    expect(broken).toEqual([]);
  });

  it.each(RATES_NOT_48K)('%s Hz: one frame at a time equals the whole', (rate) => {
    const random = mulberry32(rate + 2);
    const planes = [noise(random, 400)];
    const whole = resampleWhole(rate, planes)[0]!;
    const single = resampleChunked(rate, planes, [1, ...Array<number>(399).fill(1)])[0]!;
    expect(Array.from(bitsOf(single))).toEqual(Array.from(bitsOf(whole)));
  });

  it('keeps empty chunks harmless', () => {
    const random = mulberry32(5);
    const planes = [noise(random, 500)];
    const whole = resampleWhole(44_100, planes)[0]!;
    const resampler = createResampler(44_100, 1);
    const parts = [
      resampler.push([new Float32Array(0)])[0]!,
      resampler.push([planes[0]!.subarray(0, 250)])[0]!,
      resampler.push([new Float32Array(0)])[0]!,
      resampler.push([planes[0]!.subarray(250)])[0]!,
      resampler.finish()[0]!,
    ];
    expect(Array.from(bitsOf(concat(parts)))).toEqual(Array.from(bitsOf(whole)));
  });
});

describe('resampler: quality (RS5, RS7)', () => {
  it.each(RATES_NOT_48K)(
    '%s Hz: passband tones up to the limit keep their level within 0.1 dB and the residual is at most -80 dB',
    (rate) => {
      const broken: string[] = [];
      for (const tone of passbandTones(rate)) {
        const { levelDb, residualDb } = measurePassbandTone(rate, tone);
        if (Math.abs(levelDb) > 0.1) broken.push(`${tone} Hz level ${levelDb.toFixed(4)} dB`);
        if (residualDb > -80) broken.push(`${tone} Hz residual ${residualDb.toFixed(1)} dB`);
      }
      expect(broken).toEqual([]);
    },
  );

  it.each(DOWNSAMPLING_RATES)(
    '%s Hz: tones from 24 kHz to the input Nyquist are at least 80 dB down',
    (rate) => {
      const nyquist = rate / 2;
      const tones = [
        24_000,
        24_100,
        24_500,
        25_000,
        26_000,
        28_000,
        32_000,
        40_000,
        0.999 * nyquist,
      ].filter((tone) => tone < nyquist);
      const broken: string[] = [];
      for (const tone of tones) {
        const levelDb = measureStopbandTone(rate, tone);
        if (levelDb > -80) broken.push(`${tone} Hz ${levelDb.toFixed(1)} dB`);
      }
      expect(broken).toEqual([]);
    },
  );

  it.each(RATES_NOT_48K)('%s Hz: a constant stays within 1e-4', (rate) => {
    const constant = new Float32Array(Math.round(rate * 0.1)).fill(-0.6);
    const out = resampleWhole(rate, [constant])[0]!;
    const from = edgeFrames(rate);
    let worst = 0;
    for (let n = from; n < out.length - from; n++) worst = Math.max(worst, Math.abs(out[n]! + 0.6));
    expect(worst).toBeLessThanOrEqual(1e-4);
  });

  it.each([44_101, 96_001, 384_000])(
    '%s Hz, a rate with no short cycle: the passband tones hold (RS6)',
    (rate) => {
      const broken: string[] = [];
      for (const tone of [440, 5_000, passbandLimitHz(rate)]) {
        const { levelDb, residualDb } = measurePassbandTone(rate, tone, 0.05);
        if (Math.abs(levelDb) > 0.1 || residualDb > -80) broken.push(`${tone} Hz`);
      }
      expect(broken).toEqual([]);
    },
  );

  it('leaves the channels apart: a silent channel stays exactly silent beside a tone', () => {
    const rate = 44_100;
    const tone = sineInput(440, rate, 8_820, 0);
    const silence = new Float32Array(8_820);
    const [outLeft, outRight] = resampleWhole(rate, [tone, silence]) as [
      Float32Array,
      Float32Array,
    ];
    const [swappedLeft, swappedRight] = resampleWhole(rate, [silence, tone]) as [
      Float32Array,
      Float32Array,
    ];
    expect(outLeft.some((sample) => sample !== 0)).toBe(true);
    expect(outRight.every((sample) => sample === 0)).toBe(true);
    expect(swappedLeft.every((sample) => sample === 0)).toBe(true);
    expect(Array.from(bitsOf(swappedRight))).toEqual(Array.from(bitsOf(outLeft)));
  });
});

describe('resampler: short inputs and misuse', () => {
  it.each(RATES_NOT_48K)('%s Hz: no input gives no output', (rate) => {
    const resampler = createResampler(rate, 2);
    expect(resampler.finish().map((plane) => plane.length)).toEqual([0, 0]);
  });

  it.each(RATES_NOT_48K)('%s Hz: one frame gives resampledLength(1) finite frames', (rate) => {
    const out = resampleWhole(rate, [new Float32Array([0.5])])[0]!;
    expect(out.length).toBe(resampledLength(1, rate));
    expect(Array.from(out).every(Number.isFinite)).toBe(true);
  });

  it('puts a single frame at the first output instant unchanged at 44 100 Hz', () => {
    const out = resampleWhole(44_100, [new Float32Array([0.5])])[0]!;
    expect(out.length).toBe(1);
    expect(out[0]).toBeCloseTo(0.5, 6);
  });

  it('refuses the wrong number of channels, unequal channels, and a push after finish', () => {
    const resampler = createResampler(44_100, 2);
    expect(() => resampler.push([new Float32Array(3)])).toThrow(RangeError);
    expect(() => resampler.push([new Float32Array(3), new Float32Array(4)])).toThrow(RangeError);
    resampler.finish();
    expect(() => resampler.push([new Float32Array(3), new Float32Array(3)])).toThrow(Error);
    expect(() => resampler.finish()).toThrow(Error);
  });
});
