import { asAssetId, asClipId, gainAt } from '@moviemaker/core';
import type { AudioSegment, GainRamp } from '@moviemaker/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { MAX_MIX_FRAME_END } from './mix-frames';
import { createAudioMixer } from './index';
import type { AudioMixer, MixPlan, MixSource } from './index';
import { createAudioMixerWith } from './mixer';
import type { MixerAllocator } from './mixer';

// ---------------------------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------------------------

interface SegmentSpec {
  readonly fingerprint?: string;
  readonly start: number;
  readonly end: number;
  readonly sourceIn?: number;
  readonly sourceOut?: number;
  readonly speed?: number;
  readonly pitch?: AudioSegment['pitch'];
  readonly level?: number;
  readonly ramps?: readonly GainRamp[];
}

function segment(spec: SegmentSpec): AudioSegment {
  const sourceIn = spec.sourceIn ?? 0;
  return {
    kind: 'music',
    clipId: asClipId('clip'),
    assetId: asAssetId('asset'),
    fingerprint: spec.fingerprint ?? 'fp-a',
    start: spec.start,
    end: spec.end,
    mapping: {
      in: sourceIn,
      out: spec.sourceOut ?? sourceIn + (spec.end - spec.start),
      speed: spec.speed ?? 1,
    },
    pitch: spec.pitch ?? 'preserve',
    gain: { level: spec.level ?? 1, ramps: spec.ramps ?? [] },
  };
}

function plan(...segments: AudioSegment[]): MixPlan {
  return { audio: segments };
}

function ramp(
  direction: GainRamp['direction'],
  shape: GainRamp['shape'],
  start: number,
  length: number,
): GainRamp {
  return { start, length, direction, shape };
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

// ---------------------------------------------------------------------------------------------
// The fake source: computed samples, a chosen prepared length, and frames it may not hold
// ---------------------------------------------------------------------------------------------

interface TrackSpec {
  /** Frames the prepared file holds; frames at or past it read as zeros, as the reader gives them. */
  readonly preparedFrames?: number;
  /** Frames the source holds from index 0; a pull stops short of the rest. */
  readonly holds?: number;
  /** Every sample of the track, instead of the seeded values. */
  readonly constant?: number;
  /** Chosen samples, keyed `frame:channel`. */
  readonly overrides?: Readonly<Record<string, number>>;
}

interface PullCall {
  readonly fingerprint: string;
  readonly start: number;
  readonly frames: number;
  readonly into: Float32Array;
}

interface FakeSource {
  readonly source: MixSource;
  readonly calls: PullCall[];
  sampleAt(fingerprint: string, frame: number, channel: number): number;
  holdsFrame(fingerprint: string, frame: number): boolean;
}

function seededSample(fingerprint: string, frame: number, channel: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < fingerprint.length; i += 1) {
    hash = Math.imul(hash ^ fingerprint.charCodeAt(i), 0x01000193);
  }
  hash = Math.imul(hash ^ (frame >>> 0), 0x9e3779b1);
  hash = Math.imul(hash ^ Math.floor(frame / 4_294_967_296), 0x85ebca6b);
  hash = Math.imul(hash ^ (channel + 1), 0xc2b2ae35);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 13;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

// Frames a pull does not fill hold a loud finite value, so a mixer reading them is seen.
const POISON = 9;

function createFakeSource(tracks: Readonly<Record<string, TrackSpec>>): FakeSource {
  const calls: PullCall[] = [];

  function track(fingerprint: string): TrackSpec {
    const spec = tracks[fingerprint];
    if (spec === undefined) throw new Error(`no track for ${fingerprint}`);
    return spec;
  }

  function sampleAt(fingerprint: string, frame: number, channel: number): number {
    const spec = track(fingerprint);
    if (frame >= (spec.preparedFrames ?? Infinity)) return 0;
    const chosen = spec.overrides?.[`${frame}:${channel}`];
    if (chosen !== undefined) return chosen;
    if (spec.constant !== undefined) return Math.fround(spec.constant);
    return seededSample(fingerprint, frame, channel);
  }

  function holdsFrame(fingerprint: string, frame: number): boolean {
    return frame < (track(fingerprint).holds ?? Infinity);
  }

  const source: MixSource = {
    pull(fingerprint, start, frames, into) {
      calls.push({ fingerprint, start, frames, into });
      const held = Math.max(0, Math.min(frames, (track(fingerprint).holds ?? Infinity) - start));
      for (let n = 0; n < held; n += 1) {
        into[2 * n] = sampleAt(fingerprint, start + n, 0);
        into[2 * n + 1] = sampleAt(fingerprint, start + n, 1);
      }
      into.fill(POISON, 2 * held, 2 * frames);
      return held;
    },
  };

  return { source, calls, sampleAt, holdsFrame };
}

// ---------------------------------------------------------------------------------------------
// The oracle: the rules restated per frame in BigInt, summing in plan order
// ---------------------------------------------------------------------------------------------

function floorDiv(a: bigint, b: bigint): bigint {
  const quotient = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? quotient - 1n : quotient;
}

/** The time of output frame `frame` (125 / 6 µs each) rounded half up to whole µs. */
function gainTimeOf(frame: number): number {
  return Number(floorDiv(2n * 125n * BigInt(frame) + 6n, 12n));
}

/** 6 × micros / 125 rounded half up. */
function framesOf(micros: number): bigint {
  return floorDiv(12n * BigInt(micros) + 125n, 250n);
}

function clipBus(value: number): number {
  return value > 1 ? 1 : value < -1 ? -1 : value;
}

function finiteOrZero(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

interface Oracle {
  readonly bus: Float32Array;
  readonly missing: number;
}

function oracleMix(mixPlan: MixPlan, start: number, frames: number, fake: FakeSource): Oracle {
  const bus = new Float32Array(2 * frames);
  const facts = mixPlan.audio.map((audio) => ({
    audio,
    startTimes6: 6n * BigInt(audio.start),
    endTimes6: 6n * BigInt(audio.end),
    shift: framesOf(audio.mapping.in - audio.start),
    sourceFirst: framesOf(audio.mapping.in),
    sourceEnd: framesOf(audio.mapping.out),
  }));
  let missing = 0;

  for (let j = 0; j < frames; j += 1) {
    const k = start + j;
    const exactTimes6 = 125n * BigInt(k);
    const time = gainTimeOf(k);
    let left = 0;
    let right = 0;
    for (const fact of facts) {
      if (fact.audio.mapping.speed !== 1) continue;
      if (exactTimes6 < fact.startTimes6 || exactTimes6 >= fact.endTimes6) continue;
      const sourceFrame = BigInt(k) + fact.shift;
      if (sourceFrame < fact.sourceFirst || sourceFrame >= fact.sourceEnd) continue;
      const n = Number(sourceFrame);
      const fingerprint = fact.audio.fingerprint;
      if (!fake.holdsFrame(fingerprint, n)) {
        missing += 1;
        continue;
      }
      const gain = gainAt(fact.audio.gain, time);
      left += gain * finiteOrZero(fake.sampleAt(fingerprint, n, 0));
      right += gain * finiteOrZero(fake.sampleAt(fingerprint, n, 1));
    }
    bus[2 * j] = clipBus(left);
    bus[2 * j + 1] = clipBus(right);
  }
  return { bus, missing };
}

// ---------------------------------------------------------------------------------------------
// Running and comparing
// ---------------------------------------------------------------------------------------------

function mixRange(
  mixPlan: MixPlan,
  start: number,
  frames: number,
  fake: FakeSource,
  mixer: AudioMixer = createAudioMixer(),
): Oracle {
  const bus = new Float32Array(2 * frames).fill(5);
  const missing = mixer.mix(mixPlan, start, frames, bus, fake.source);
  return { bus, missing };
}

/** Each differing sample as `index: actual vs expected`, at most 8, compared bit for bit. */
function differences(actual: Float32Array, expected: Float32Array): string[] {
  const found: string[] = [];
  if (actual.length !== expected.length) return [`length ${actual.length} vs ${expected.length}`];
  for (let i = 0; i < actual.length && found.length < 8; i += 1) {
    if (!Object.is(actual[i], expected[i])) found.push(`${i}: ${actual[i]} vs ${expected[i]}`);
  }
  return found;
}

function expectOracle(mixPlan: MixPlan, start: number, frames: number, fake: FakeSource): void {
  const mixed = mixRange(mixPlan, start, frames, fake);
  const expected = oracleMix(mixPlan, start, frames, fake);

  expect(differences(mixed.bus, expected.bus)).toEqual([]);
  expect(mixed.missing).toBe(expected.missing);
}

function channel(bus: Float32Array, which: 0 | 1, from: number, to: number): number[] {
  const values: number[] = [];
  for (let k = from; k < to; k += 1) values.push(bus[2 * k + which]!);
  return values;
}

/** Each frame whose sample on `which` differs from `expected`, at most 8, compared bit for bit. */
function channelDifferences(bus: Float32Array, which: 0 | 1, expected: number[]): string[] {
  const found: string[] = [];
  for (let k = 0; k < expected.length && found.length < 8; k += 1) {
    if (!Object.is(bus[2 * k + which], expected[k])) {
      found.push(`${k}: ${bus[2 * k + which]} vs ${expected[k]}`);
    }
  }
  return found;
}

function deepFreeze<T extends object>(value: T): T {
  for (const inner of Object.values(value)) {
    if (typeof inner === 'object' && inner !== null) deepFreeze(inner);
  }
  return Object.freeze(value);
}

// 125 µs is 6 frames: the µs values below are whole numbers of frames (10 000 µs is 480 frames).

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('createAudioMixer: the bus of a frame range (MX1, MX2)', () => {
  it('writes +0 on both channels for an empty plan, overwriting what the buffer held (MX1)', () => {
    const fake = createFakeSource({});
    const mixed = mixRange(plan(), 0, 300, fake);

    expect(differences(mixed.bus, new Float32Array(600))).toEqual([]);
    expect(mixed.missing).toBe(0);
    expect(fake.calls).toEqual([]);
  });

  it('writes +0 where no segment covers: frames 0 to 2 399 before a segment at 50 000 µs and 4 800 on (MX1)', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.25 } });
    const mixed = mixRange(plan(segment({ start: 50_000, end: 100_000 })), 0, 6000, fake);

    expect(channel(mixed.bus, 0, 0, 2400).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 1, 0, 2400).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 0, 2400, 4800).every((v) => v === 0.25)).toBe(true);
    expect(channel(mixed.bus, 1, 4800, 6000).every((v) => Object.is(v, 0))).toBe(true);
  });

  it('overwrites into[0, 2 × frames) and nothing after it (MX1)', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.5 } });
    const into = new Float32Array(20).fill(7);

    createAudioMixer().mix(plan(segment({ start: 0, end: 100_000 })), 0, 6, into, fake.source);

    expect(Array.from(into)).toEqual([
      0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 7, 7, 7, 7, 7, 7, 7, 7,
    ]);
  });

  it('puts the left source sample on the left and the right on the right, with one gain (MX2)', () => {
    const fake = createFakeSource({
      'fp-a': { overrides: { '10:0': 0.25, '10:1': -0.5 }, constant: 0 },
    });
    const mixed = mixRange(plan(segment({ start: 0, end: 100_000, level: 2 })), 0, 20, fake);

    expect([mixed.bus[20], mixed.bus[21]]).toEqual([0.5, -1]);
  });

  it('equals the oracle for a hashed stereo source at the start frame of the plan and at another', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const music = plan(segment({ start: 0, end: 250_000, level: 0.75 }));

    expectOracle(music, 0, 12_000, fake);
    expectOracle(music, 7_777, 3_001, fake);
  });

  it.each([
    ['volume 0', 0, 0.25, 0],
    ['volume 1', 1, 0.25, 0.25],
    ['volume 2', 2, 0.25, 0.5],
    ['volume 4: a music clip at 2 on a track at 2', 4, 0.25, 1],
    ['volume 4 clipped at +1', 4, 0.5, 1],
    ['volume 4 clipped at -1', 4, -0.5, -1],
  ])(
    'applies %s to a constant source on every covered frame',
    (_label, level, constant, expected) => {
      const fake = createFakeSource({ 'fp-a': { constant } });
      const mixed = mixRange(plan(segment({ start: 0, end: 100_000, level })), 0, 4800, fake);

      const wrong = [...channel(mixed.bus, 0, 0, 4800), ...channel(mixed.bus, 1, 0, 4800)].filter(
        (value) => !Object.is(value, expected),
      );
      expect(wrong).toEqual([]);
    },
  );

  it('gives +0, never -0, for volume 0 over a source with negative samples (MX2)', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(plan(segment({ start: 0, end: 100_000, level: 0 })), 0, 4800, fake);

    expect(differences(mixed.bus, new Float32Array(2 * 4800))).toEqual([]);
  });
});

describe('createAudioMixer: gain at every frame', () => {
  const ones = { 'fp-a': { constant: 1 }, 'fp-b': { constant: 1 } };

  it('equals gainAt of the envelope at the rounded-half-up time of each frame, over 12 000 frames of a fade-in, a fade-out and a level (MX2)', () => {
    const envelope = segment({
      start: 0,
      end: 250_000,
      level: 0.8,
      ramps: [ramp('in', 'linear', 10_000, 90_000), ramp('out', 'equal-power', 150_000, 100_000)],
    });
    const fake = createFakeSource(ones);
    const mixed = mixRange(plan(envelope), 0, 12_000, fake);

    const expected = new Float32Array(24_000);
    for (let k = 0; k < 12_000; k += 1) {
      expected[2 * k] = clipBus(gainAt(envelope.gain, gainTimeOf(k)));
      expected[2 * k + 1] = expected[2 * k]!;
    }
    expect(differences(mixed.bus, expected)).toEqual([]);
  });

  it('follows a linear fade-in: +0 at its first frame, (t − start) / length inside it, 1 from its end (MX2)', () => {
    const fake = createFakeSource(ones);
    const mixed = mixRange(
      plan(segment({ start: 0, end: 250_000, ramps: [ramp('in', 'linear', 0, 100_000)] })),
      0,
      12_000,
      fake,
    );

    const expected: number[] = [];
    for (let k = 0; k < 12_000; k += 1)
      expected.push(Math.fround(Math.min(1, gainTimeOf(k) / 100_000)));
    expect(channelDifferences(mixed.bus, 0, expected)).toEqual([]);
    expect(Object.is(mixed.bus[0], 0)).toBe(true);
    expect(mixed.bus[2 * 4799]).toBe(Math.fround(99_979 / 100_000));
    expect(mixed.bus[2 * 4800]).toBe(1);
  });

  it('follows a linear fade-out: 1 before it, 1 − (t − start) / length inside it, +0 from its end (MX2)', () => {
    const fake = createFakeSource(ones);
    const mixed = mixRange(
      plan(segment({ start: 0, end: 250_000, ramps: [ramp('out', 'linear', 150_000, 50_000)] })),
      0,
      12_000,
      fake,
    );

    const expected: number[] = [];
    for (let k = 0; k < 12_000; k += 1) {
      const t = gainTimeOf(k);
      expected.push(t <= 150_000 ? 1 : t >= 200_000 ? 0 : Math.fround(1 - (t - 150_000) / 50_000));
    }
    expect(channelDifferences(mixed.bus, 0, expected)).toEqual([]);
    expect(mixed.bus[2 * 9599]).toBe(Math.fround(1 - 49_979 / 50_000));
    expect(Object.is(mixed.bus[2 * 9600], 0)).toBe(true);
  });

  it('leaves the last frame of a fade-out that ends with its segment at 1 − 99 979 / 100 000, not 0 (MF3)', () => {
    const fake = createFakeSource(ones);
    const mixed = mixRange(
      plan(segment({ start: 0, end: 250_000, ramps: [ramp('out', 'linear', 150_000, 100_000)] })),
      0,
      12_000,
      fake,
    );

    expect(mixed.bus[2 * 11_999]).toBe(Math.fround(1 - 99_979 / 100_000));
  });

  it('multiplies the level by every ramp: a level 0.5 with a fade-in and a fade-out overlapping (MX2)', () => {
    const fake = createFakeSource(ones);
    const mixed = mixRange(
      plan(
        segment({
          start: 0,
          end: 100_000,
          level: 0.5,
          ramps: [ramp('in', 'linear', 0, 80_000), ramp('out', 'linear', 40_000, 60_000)],
        }),
      ),
      0,
      4800,
      fake,
    );

    const expected: number[] = [];
    for (let k = 0; k < 4800; k += 1) {
      const t = gainTimeOf(k);
      const fadeIn = Math.min(1, t / 80_000);
      const fadeOut = t <= 40_000 ? 1 : t >= 100_000 ? 0 : 1 - (t - 40_000) / 60_000;
      expected.push(Math.fround(0.5 * fadeIn * fadeOut));
    }
    expect(channelDifferences(mixed.bus, 0, expected)).toEqual([]);
  });

  it('crossfades two segments with equal power: cos of the progress out, sin in, summed in plan order (MX2)', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.5 }, 'fp-b': { constant: 0.5 } });
    const mixed = mixRange(
      plan(
        segment({
          fingerprint: 'fp-a',
          start: 0,
          end: 250_000,
          ramps: [ramp('out', 'equal-power', 150_000, 100_000)],
        }),
        segment({
          fingerprint: 'fp-b',
          start: 150_000,
          end: 400_000,
          ramps: [ramp('in', 'equal-power', 150_000, 100_000)],
        }),
      ),
      0,
      19_200,
      fake,
    );

    const expected: number[] = [];
    for (let k = 0; k < 19_200; k += 1) {
      const t = gainTimeOf(k);
      const progress = Math.min(1, Math.max(0, (t - 150_000) / 100_000));
      let sum = 0;
      if (k < 12_000) sum += (progress === 0 ? 1 : Math.cos((progress * Math.PI) / 2)) * 0.5;
      if (k >= 7200) sum += Math.sin((progress * Math.PI) / 2) * 0.5;
      expected.push(Math.fround(sum));
    }
    expect(channelDifferences(mixed.bus, 0, expected)).toEqual([]);
    expect(channelDifferences(mixed.bus, 1, expected)).toEqual([]);
    expect(mixed.bus[2 * 9600]).toBeCloseTo(0.5 * (Math.SQRT1_2 + Math.SQRT1_2), 6);
  });

  it('crossfades a one-sided transition: only the outgoing segment, cos of the progress (MX2)', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.5 } });
    const mixed = mixRange(
      plan(
        segment({
          start: 0,
          end: 250_000,
          ramps: [ramp('out', 'equal-power', 150_000, 100_000)],
        }),
      ),
      0,
      12_000,
      fake,
    );

    const expected: number[] = [];
    for (let k = 0; k < 12_000; k += 1) {
      const progress = Math.min(1, Math.max(0, (gainTimeOf(k) - 150_000) / 100_000));
      expected.push(Math.fround((progress === 0 ? 1 : Math.cos((progress * Math.PI) / 2)) * 0.5));
    }
    expect(channelDifferences(mixed.bus, 0, expected)).toEqual([]);
  });

  it('sums overlapping segments in plan order: equal to the oracle and not to the reversed order (MX2)', () => {
    const fake = createFakeSource({ 'fp-a': {}, 'fp-b': {}, 'fp-c': {} });
    const music = plan(
      segment({ fingerprint: 'fp-a', start: 0, end: 200_000, level: 0.7 }),
      segment({ fingerprint: 'fp-b', start: 30_000, end: 250_000, level: 0.3, sourceIn: 5_000 }),
      segment({ fingerprint: 'fp-c', start: 60_000, end: 150_000, level: 0.9, sourceIn: 123_457 }),
    );
    const reversed = plan(...[...music.audio].reverse());

    expectOracle(music, 0, 12_000, fake);
    const forward = oracleMix(music, 0, 12_000, fake);
    const backward = oracleMix(reversed, 0, 12_000, fake);
    expect(differences(forward.bus, backward.bus)).not.toEqual([]);
  });
});

describe('createAudioMixer: speed and the source window (MX3, MX4)', () => {
  it.each([
    ['0.5', 0.5],
    ['2', 2],
    ['1.5', 1.5],
    ['just above 1', 1.000_000_1],
    ['just below 1', 0.999_999_9],
  ])('plays silence for speed %s and never pulls it (MX3)', (_label, speed) => {
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(plan(segment({ start: 0, end: 100_000, speed })), 0, 4800, fake);

    expect(differences(mixed.bus, new Float32Array(2 * 4800))).toEqual([]);
    expect(mixed.missing).toBe(0);
    expect(fake.calls).toEqual([]);
  });

  it('mixes the speed-1 segment beside a silent one and pulls only the speed-1 fingerprint (MX3)', () => {
    const fake = createFakeSource({ 'fp-a': {}, 'fp-b': {} });
    const mixedPlan = plan(
      segment({ fingerprint: 'fp-b', start: 0, end: 100_000, speed: 2 }),
      segment({ fingerprint: 'fp-a', start: 0, end: 100_000 }),
    );

    expectOracle(mixedPlan, 0, 4800, fake);
    expect(new Set(fake.calls.map((call) => call.fingerprint))).toEqual(new Set(['fp-a']));
  });

  it('does not read pitch: shift at speed 1 mixes as preserve (MX3)', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const preserved = mixRange(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake);
    const shifted = mixRange(
      plan(segment({ start: 0, end: 100_000, pitch: 'shift' })),
      0,
      4800,
      fake,
    );

    expect(differences(shifted.bus, preserved.bus)).toEqual([]);
  });

  it('reads source frame k + 960 for a clip whose source starts 20 000 µs in, and stops at the window end 3 840 (MF3, MX4)', () => {
    // Timeline [0, 100 000) is 4 800 frames over source [20 000, 80 000): window frames [960, 3 840).
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(
      plan(segment({ start: 0, end: 100_000, sourceIn: 20_000, sourceOut: 80_000 })),
      0,
      4800,
      fake,
    );

    const wrong: number[] = [];
    for (let k = 0; k < 4800; k += 1) {
      const wanted =
        k < 2880 ? [fake.sampleAt('fp-a', k + 960, 0), fake.sampleAt('fp-a', k + 960, 1)] : [0, 0];
      if (!Object.is(mixed.bus[2 * k], wanted[0]) || !Object.is(mixed.bus[2 * k + 1], wanted[1]))
        wrong.push(k);
    }
    expect(wrong).toEqual([]);
    const pulled = fake.calls.reduce((sum, call) => sum + call.frames, 0);
    expect(pulled).toBe(2880);
    expect(fake.calls.every((call) => call.start >= 960 && call.start + call.frames <= 3840)).toBe(
      true,
    );
  });

  it('never reads the frame at the window end: Fout is exclusive, so source frame 3 840 stays unread (MX4)', () => {
    const fake = createFakeSource({ 'fp-a': { overrides: { '3840:0': 0.75, '3840:1': 0.75 } } });
    const mixed = mixRange(
      plan(segment({ start: 0, end: 100_000, sourceIn: 20_000, sourceOut: 80_000 })),
      0,
      4800,
      fake,
    );

    expect(Object.is(mixed.bus[2 * 2880], 0)).toBe(true);
    expect(fake.calls.every((call) => call.start + call.frames <= 3840)).toBe(true);
  });

  it('reads source frame k - 2 400 for a segment starting at 50 000 µs over source from 0 (MF3)', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(
      plan(segment({ start: 50_000, end: 150_000, sourceIn: 0 })),
      0,
      8000,
      fake,
    );

    const wrong: number[] = [];
    for (let k = 2400; k < 7200; k += 1) {
      const left = fake.sampleAt('fp-a', k - 2400, 0);
      if (!Object.is(mixed.bus[2 * k], left)) wrong.push(k);
    }
    expect(wrong).toEqual([]);
    expect(Math.min(...fake.calls.map((call) => call.start))).toBe(0);
  });

  it('leaves the last covered frame silent when it maps to source frame Fout, and pulls nothing outside the window (MF3)', () => {
    // 62 µs and 187 441 µs are off the frame grid: the last covered frame, 8 997, maps to Fout, 8 994.
    const odd = segment({ start: 62, end: 187_441, sourceIn: 0, sourceOut: 187_379 });
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(plan(odd), 0, 9_000, fake);

    expect(Object.is(mixed.bus[2 * 8997], 0)).toBe(true);
    expect(mixed.bus[2 * 8996]).toBe(fake.sampleAt('fp-a', 8993, 0));
    expect(differences(mixed.bus, oracleMix(plan(odd), 0, 9_000, fake).bus)).toEqual([]);
    expect(fake.calls.every((call) => call.start + call.frames <= 8994)).toBe(true);
  });

  it('stops at the segment end when the source goes on, as for a clip cut at the end of the movie (MF2, MX4)', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const mixed = mixRange(
      plan(segment({ start: 0, end: 100_000, sourceIn: 0, sourceOut: 500_000 })),
      0,
      9000,
      fake,
    );

    expect(channel(mixed.bus, 0, 0, 4800).every((v) => v !== 0)).toBe(true);
    expect(channel(mixed.bus, 0, 4800, 9000).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 1, 4800, 9000).every((v) => Object.is(v, 0))).toBe(true);
    expect(fake.calls.reduce((sum, call) => sum + call.frames, 0)).toBe(4800);
  });

  it('matches the oracle over 300 seeded segments with off-grid starts, source offsets, and ends (MF3, MX4)', () => {
    const random = seededRandom(4242);
    const fake = createFakeSource({ 'fp-a': {} });
    const failing: string[] = [];
    for (let trial = 0; trial < 300; trial += 1) {
      const start = Math.floor(random() * 5_000);
      const length = 1 + Math.floor(random() * 40_000);
      const sourceIn = Math.floor(random() * 60_000);
      const sourceOut =
        sourceIn +
        Math.max(0, length + (Math.floor(random() * 5) - 2) * 100 + (random() < 0.3 ? 20_000 : 0));
      const candidate = plan(segment({ start, end: start + length, sourceIn, sourceOut }));
      const mixed = mixRange(candidate, 0, 2_600, fake, createAudioMixer());
      const expected = oracleMix(candidate, 0, 2_600, fake);
      if (differences(mixed.bus, expected.bus).length > 0)
        failing.push(`${start} ${length} ${sourceIn}`);
    }

    expect(failing).toEqual([]);
  });

  it('never reads before the source window: the first pulled frame is at least Fin for 300 seeded segments (MX4)', () => {
    const random = seededRandom(99);
    const failing: string[] = [];
    for (let trial = 0; trial < 300; trial += 1) {
      const start = Math.floor(random() * 90_000);
      const sourceIn = Math.floor(random() * 90_000);
      const length = 1 + Math.floor(random() * 5_000);
      const fake = createFakeSource({ 'fp-a': {} });
      mixRange(plan(segment({ start, end: start + length, sourceIn })), 0, 10_000, fake);
      const fin = Number(framesOf(sourceIn));
      if (fake.calls.some((call) => call.start < fin))
        failing.push(`${start} ${sourceIn} ${length}`);
    }

    expect(failing).toEqual([]);
  });

  it('plays silence past the prepared end, where the reader gives zeros: frames from 3 000 are +0 and none is missing (MX4)', () => {
    const fake = createFakeSource({ 'fp-a': { preparedFrames: 3000 } });
    const mixed = mixRange(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake);

    expect(mixed.missing).toBe(0);
    expect(channel(mixed.bus, 0, 0, 3000).filter((v) => v === 0).length).toBeLessThan(10);
    expect(channel(mixed.bus, 0, 3000, 4800).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 1, 3000, 4800).every((v) => Object.is(v, 0))).toBe(true);
    expectOracle(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake);
  });
});

describe('createAudioMixer: frames the source does not hold (MX4)', () => {
  it('plays silence for the frames a short pull lacks and returns how many were missing', () => {
    const fake = createFakeSource({ 'fp-a': { holds: 1000 } });
    const mixed = mixRange(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake);

    expect(mixed.missing).toBe(3800);
    expect(channel(mixed.bus, 0, 1000, 4800).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 1, 1000, 4800).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(mixed.bus, 0, 0, 1000).every((v) => v !== 0)).toBe(true);
    expectOracle(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake);
  });

  it('returns 0 when the source holds everything', () => {
    const fake = createFakeSource({ 'fp-a': {} });

    expect(mixRange(plan(segment({ start: 0, end: 100_000 })), 0, 4800, fake).missing).toBe(0);
  });

  it('counts across 4 096-frame blocks: 12 000 frames of a segment, 5 000 held, 7 000 missing', () => {
    const fake = createFakeSource({ 'fp-a': { holds: 5000 } });
    const mixedPlan = plan(segment({ start: 0, end: 250_000 }));
    const mixed = mixRange(mixedPlan, 0, 12_000, fake);

    expect(mixed.missing).toBe(7000);
    expectOracle(mixedPlan, 0, 12_000, fake);
  });

  it('counts a frame once per segment that lacks it', () => {
    const fake = createFakeSource({ 'fp-a': { holds: 100 }, 'fp-b': { holds: 200 } });
    const mixedPlan = plan(
      segment({ fingerprint: 'fp-a', start: 0, end: 10_000 }),
      segment({ fingerprint: 'fp-b', start: 0, end: 10_000 }),
    );
    const mixed = mixRange(mixedPlan, 0, 480, fake);

    expect(mixed.missing).toBe(380 + 280);
    expectOracle(mixedPlan, 0, 480, fake);
  });

  it('never reads the part of the scratch a short pull did not fill (MX4)', () => {
    const fake = createFakeSource({ 'fp-a': { holds: 2300 } });
    const mixer = createAudioMixer();
    const mixedPlan = plan(segment({ start: 0, end: 100_000 }));
    mixRange(mixedPlan, 0, 2000, fake, mixer);
    const second = mixRange(mixedPlan, 2000, 2800, fake, mixer);

    expect(second.missing).toBe(2500);
    expect(channel(second.bus, 0, 300, 2800).every((v) => Object.is(v, 0))).toBe(true);
  });
});

describe('createAudioMixer: a count pull returns that is not a whole number in [0, frames] (MX9)', () => {
  /** Fills as the fake does, then reports `count(frames)` as the held frames. */
  function lyingSource(fake: FakeSource, count: (frames: number) => number): MixSource {
    return {
      pull(fingerprint, start, frames, into) {
        fake.source.pull(fingerprint, start, frames, into);
        return count(frames);
      },
    };
  }

  it.each([
    ['-1', () => -1],
    ['NaN', () => Number.NaN],
    ['-0.5', () => -0.5],
    ['-Infinity', () => Number.NEGATIVE_INFINITY],
  ])('reads %s as 0: the frames are silent and all counted missing', (_label, count) => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.25 } });
    const bus = new Float32Array(200).fill(5);
    const mixer = createAudioMixer();

    const missing = mixer.mix(
      plan(segment({ start: 0, end: 100_000 })),
      0,
      100,
      bus,
      lyingSource(fake, count),
    );

    expect(missing).toBe(100);
    expect(channel(bus, 0, 0, 100).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(bus, 1, 0, 100).every((v) => Object.is(v, 0))).toBe(true);
  });

  it('reads 1.5 as 1: the first frame plays, the other 99 are silent and counted missing', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 0.25 } });
    const bus = new Float32Array(200).fill(5);
    const mixer = createAudioMixer();

    const missing = mixer.mix(
      plan(segment({ start: 0, end: 100_000 })),
      0,
      100,
      bus,
      lyingSource(fake, () => 1.5),
    );

    expect(missing).toBe(99);
    expect(channel(bus, 0, 0, 1)).toEqual([0.25]);
    expect(channel(bus, 1, 0, 1)).toEqual([0.25]);
    expect(channel(bus, 0, 1, 100).every((v) => Object.is(v, 0))).toBe(true);
    expect(channel(bus, 1, 1, 100).every((v) => Object.is(v, 0))).toBe(true);
  });

  it.each([
    ['frames + 1', 100, (frames: number) => frames + 1],
    ['frames + 1 for a whole 4 096-frame block', 4096, (frames: number) => frames + 1],
  ])(
    'reads %s as the frames asked: none counted missing, the bus as for a true count',
    (_label, frames, count) => {
      const fake = createFakeSource({ 'fp-a': {} });
      const mixedPlan = plan(segment({ start: 0, end: 100_000 }));
      const bus = new Float32Array(2 * frames).fill(5);
      const mixer = createAudioMixer();

      const missing = mixer.mix(mixedPlan, 0, frames, bus, lyingSource(fake, count));
      const expected = oracleMix(mixedPlan, 0, frames, fake);

      expect(missing).toBe(0);
      expect(differences(bus, expected.bus)).toEqual([]);
    },
  );
});

describe('createAudioMixer: non-finite samples read as 0 (NF1)', () => {
  it.each([
    ['NaN', Number.NaN],
    ['+Infinity', Number.POSITIVE_INFINITY],
    ['-Infinity', Number.NEGATIVE_INFINITY],
  ])(
    'keeps the bus finite and equal to the oracle with %s read as 0, at gains 0, 1, and 2',
    (_label, bad) => {
      for (const level of [0, 1, 2]) {
        const fake = createFakeSource({
          'fp-a': {
            overrides: {
              '0:0': bad,
              '5:1': bad,
              '100:0': bad,
              '100:1': bad,
              '4095:0': bad,
              '4096:1': bad,
            },
          },
        });
        const mixedPlan = plan(segment({ start: 0, end: 100_000, level }));
        const mixed = mixRange(mixedPlan, 0, 4800, fake);

        expect(Array.from(mixed.bus).every(Number.isFinite)).toBe(true);
        expect(differences(mixed.bus, oracleMix(mixedPlan, 0, 4800, fake).bus)).toEqual([]);
        expect(Object.is(mixed.bus[0], 0)).toBe(true);
        expect(Object.is(mixed.bus[2 * 100], 0)).toBe(true);
        expect(Object.is(mixed.bus[2 * 100 + 1], 0)).toBe(true);
      }
    },
  );

  it('leaves the other channel and the other segments of the frame untouched', () => {
    const fake = createFakeSource({
      'fp-a': { constant: 0.25, overrides: { '10:0': Number.NaN } },
      'fp-b': { constant: 0.125 },
    });
    const mixed = mixRange(
      plan(
        segment({ fingerprint: 'fp-a', start: 0, end: 100_000, level: 2 }),
        segment({ fingerprint: 'fp-b', start: 0, end: 100_000, level: 2 }),
      ),
      0,
      20,
      fake,
    );

    expect(mixed.bus[20]).toBe(0.25);
    expect(mixed.bus[21]).toBe(0.75);
  });
});

describe('createAudioMixer: the bus is clipped to [-1, 1] (MX6)', () => {
  it.each([
    ['a sum of 1.8', [0.9, 0.9], 1],
    ['a sum of -1.8', [-0.9, -0.9], -1],
    ['exactly 1', [0.5, 0.5], 1],
    ['exactly -1', [-0.5, -0.5], -1],
    ['a float32 just above 1', [1.000_000_1], 1],
    ['a float32 just below -1', [-1.000_000_1], -1],
    [
      '0.999, within the range and unchanged',
      [0.6, 0.399],
      Math.fround(Math.fround(0.6) + Math.fround(0.399)),
    ],
    ['-0.999, unchanged', [-0.6, -0.399], Math.fround(Math.fround(-0.6) + Math.fround(-0.399))],
    ['a loud source of 3 against a quiet one of -2.5', [3, -2.5], 0.5],
  ])('clips %s', (_label, constants, expected) => {
    const tracks: Record<string, TrackSpec> = {};
    const segments = constants.map((constant, index) => {
      tracks[`fp-${index}`] = { constant };
      return segment({ fingerprint: `fp-${index}`, start: 0, end: 10_000 });
    });
    const fake = createFakeSource(tracks);
    const mixed = mixRange(plan(...segments), 0, 480, fake);

    const wrong = Array.from(mixed.bus).filter((value) => !Object.is(value, expected));
    expect(wrong).toEqual([]);
  });

  it('clips after the whole sum: +1.5 then -1 in plan order gives 0.5, not 0', () => {
    const fake = createFakeSource({ 'fp-a': { constant: 1.5 }, 'fp-b': { constant: -1 } });
    const mixed = mixRange(
      plan(
        segment({ fingerprint: 'fp-a', start: 0, end: 10_000 }),
        segment({ fingerprint: 'fp-b', start: 0, end: 10_000 }),
      ),
      0,
      480,
      fake,
    );

    expect(mixed.bus[0]).toBe(0.5);
  });
});

describe('createAudioMixer: independence from how a range is divided (MX5)', () => {
  const tracks: Record<string, TrackSpec> = {
    'fp-a': { preparedFrames: 15_000 },
    'fp-b': { holds: 55_000 },
    'fp-c': {
      overrides: {
        '3000:0': Number.NaN,
        '3001:1': Number.POSITIVE_INFINITY,
        '4096:0': Number.NEGATIVE_INFINITY,
      },
    },
    'fp-d': {},
    'fp-e': {},
  };
  const composite = plan(
    segment({
      fingerprint: 'fp-a',
      start: 0,
      end: 400_000,
      level: 0.8,
      ramps: [ramp('in', 'linear', 0, 100_000), ramp('out', 'linear', 300_000, 100_000)],
    }),
    segment({
      fingerprint: 'fp-b',
      start: 150_000,
      end: 500_000,
      sourceIn: 1_000_000,
      ramps: [ramp('in', 'equal-power', 150_000, 100_000)],
    }),
    segment({
      fingerprint: 'fp-c',
      start: 50_000,
      end: 300_000,
      level: 1.5,
      ramps: [ramp('out', 'equal-power', 200_000, 100_000)],
    }),
    segment({ fingerprint: 'fp-d', start: 20_000, end: 480_000, speed: 2 }),
    segment({ fingerprint: 'fp-e', start: 12_345, end: 200_001, sourceIn: 777, level: 1.3 }),
  );
  const START = 1234;
  const FRAMES = 22_000;

  function specialFrames(): number[] {
    const cuts = new Set<number>();
    for (const audio of composite.audio) {
      cuts.add(Number(floorDiv(6n * BigInt(audio.start) + 124n, 125n)));
      cuts.add(Number(floorDiv(6n * BigInt(audio.end) + 124n, 125n)));
      for (const rampOf of audio.gain.ramps) {
        cuts.add(Number(floorDiv(6n * BigInt(rampOf.start) + 124n, 125n)));
        cuts.add(Number(floorDiv(6n * BigInt(rampOf.start + rampOf.length) + 124n, 125n)));
      }
    }
    for (let k = START + 4096; k < START + FRAMES; k += 4096) cuts.add(k);
    const all = new Set<number>();
    for (const cut of cuts) for (const near of [cut - 1, cut, cut + 1]) all.add(near);
    return [...all].filter((cut) => cut > START && cut < START + FRAMES).sort((a, b) => a - b);
  }

  function mixInChunks(boundaries: readonly number[], mixer: AudioMixer, fake: FakeSource): Oracle {
    const bus = new Float32Array(2 * FRAMES).fill(5);
    let missing = 0;
    let from = 0;
    for (const boundary of [...boundaries, FRAMES]) {
      const into = bus.subarray(2 * from, 2 * boundary);
      missing += mixer.mix(composite, START + from, boundary - from, into, fake.source);
      from = boundary;
    }
    return { bus, missing };
  }

  it('gives the oracle’s bus for the whole range in one call, with the missing count', () => {
    const fake = createFakeSource(tracks);
    const whole = mixRange(composite, START, FRAMES, fake);
    const expected = oracleMix(composite, START, FRAMES, fake);

    expect(differences(whole.bus, expected.bus)).toEqual([]);
    expect(whole.missing).toBe(expected.missing);
    expect(whole.missing).toBeGreaterThan(0);
  });

  it(
    'gives identical samples and the same missing count over 200 seeded divisions, one mixer reused throughout',
    { timeout: 120_000 },
    () => {
      const fake = createFakeSource(tracks);
      const mixer = createAudioMixer();
      const whole = mixRange(composite, START, FRAMES, fake, mixer);
      const random = seededRandom(2026);
      const special = specialFrames();
      const failing: string[] = [];

      for (let trial = 0; trial < 200; trial += 1) {
        const boundaries: number[] = [];
        if (trial % 3 === 0) {
          for (const cut of special) if (random() < 0.5) boundaries.push(cut - START);
        } else if (trial % 5 === 1) {
          const first = 1 + Math.floor(random() * (FRAMES - 400));
          for (let at = first; at < first + 300; at += 1) boundaries.push(at);
        } else {
          let at = 0;
          for (;;) {
            const size = random() < 0.25 ? 1 : 1 + Math.floor(random() * 9000);
            at += size;
            if (at >= FRAMES) break;
            boundaries.push(at);
          }
        }
        const chunked = mixInChunks(boundaries, mixer, fake);
        if (differences(chunked.bus, whole.bus).length > 0 || chunked.missing !== whole.missing) {
          failing.push(`trial ${trial} (${boundaries.length} chunks)`);
        }
      }

      expect(failing).toEqual([]);
    },
  );

  it('gives identical samples in one-frame calls over a stretch around every special frame', () => {
    const fake = createFakeSource(tracks);
    const mixer = createAudioMixer();
    const failing: number[] = [];

    for (const cut of specialFrames()) {
      const from = cut - 3;
      const whole = mixRange(composite, from, 8, fake, mixer);
      const bus = new Float32Array(16).fill(5);
      let missing = 0;
      for (let j = 0; j < 8; j += 1) {
        missing += mixer.mix(composite, from + j, 1, bus.subarray(2 * j, 2 * j + 2), fake.source);
      }
      if (differences(bus, whole.bus).length > 0 || missing !== whole.missing) failing.push(cut);
    }

    expect(failing).toEqual([]);
  });

  it('is not affected by an earlier call over another plan on the same mixer', () => {
    const fake = createFakeSource(tracks);
    const mixer = createAudioMixer();
    const fresh = mixRange(composite, START, 6000, fake, createAudioMixer());
    mixRange(
      plan(segment({ fingerprint: 'fp-d', start: 0, end: 500_000, level: 9 })),
      0,
      9000,
      fake,
      mixer,
    );
    const reused = mixRange(composite, START, 6000, fake, mixer);

    expect(differences(reused.bus, fresh.bus)).toEqual([]);
    expect(reused.missing).toBe(fresh.missing);
  });
});

describe('createAudioMixer: range errors (MX8)', () => {
  const music = plan(segment({ start: 0, end: 100_000 }));
  const mixer = createAudioMixer();
  let fake = createFakeSource({ 'fp-a': { constant: 0.25 } });

  beforeEach(() => {
    fake = createFakeSource({ 'fp-a': { constant: 0.25 } });
  });

  it.each([
    ['a negative start', -1, 10],
    ['a fractional start', 1.5, 10],
    ['a NaN start', Number.NaN, 10],
    ['a start beyond the safe integers', 2 ** 53, 10],
    ['a negative frame count', 0, -1],
    ['a fractional frame count', 0, 0.5],
    ['an infinite frame count', 0, Number.POSITIVE_INFINITY],
    ['a range ending one frame past the last mixable frame', MAX_MIX_FRAME_END - 1, 2],
    ['a start at the end of the mixable frames and one frame', MAX_MIX_FRAME_END, 1],
    ['a start beyond the mixable frames and no frames', MAX_MIX_FRAME_END + 1, 0],
  ])('throws a RangeError for %s', (_label, start, frames) => {
    const run = () => mixer.mix(music, start, frames, new Float32Array(100), fake.source);

    expect(run).toThrow(RangeError);
  });

  it('throws a RangeError for an into shorter than 2 × frames, and writes nothing', () => {
    const into = new Float32Array(19).fill(7);
    const run = () => mixer.mix(music, 0, 10, into, fake.source);

    expect(run).toThrow(RangeError);
    expect(Array.from(into).every((value) => value === 7)).toBe(true);
    expect(fake.calls).toEqual([]);
  });

  it('accepts an into of exactly 2 × frames', () => {
    const into = new Float32Array(20).fill(7);

    expect(mixer.mix(music, 0, 10, into, fake.source)).toBe(0);
    expect(Array.from(into).every((value) => value === 0.25)).toBe(true);
  });

  it('does nothing for 0 frames, returns 0, and leaves into alone', () => {
    const into = new Float32Array(4).fill(7);

    expect(mixer.mix(music, 100, 0, into, fake.source)).toBe(0);
    expect(mixer.mix(music, 100, 0, new Float32Array(0), fake.source)).toBe(0);
    expect(Array.from(into)).toEqual([7, 7, 7, 7]);
    expect(fake.calls).toEqual([]);
  });

  it('mixes the very last mixable frames, at times near Number.MAX_SAFE_INTEGER µs', () => {
    const wide = plan(segment({ start: 0, end: Number.MAX_SAFE_INTEGER, sourceIn: 0, level: 0.5 }));
    const wideFake = createFakeSource({ 'fp-a': { constant: 0.5 } });
    const mixed = mixRange(wide, MAX_MIX_FRAME_END - 100, 100, wideFake);

    expect(Array.from(mixed.bus).every((value) => value === 0.25)).toBe(true);
    expect(
      differences(mixed.bus, oracleMix(wide, MAX_MIX_FRAME_END - 100, 100, wideFake).bus),
    ).toEqual([]);
  });

  it('does not mutate a deeply frozen plan', () => {
    const frozen = deepFreeze(
      plan(
        segment({ start: 0, end: 100_000, ramps: [ramp('in', 'linear', 0, 50_000)] }),
        segment({ fingerprint: 'fp-b', start: 0, end: 100_000, speed: 2 }),
      ),
    );
    const snapshot = JSON.stringify(frozen);
    const frozenFake = createFakeSource({ 'fp-a': {}, 'fp-b': {} });

    expectOracle(frozen, 0, 4800, frozenFake);
    expect(JSON.stringify(frozen)).toBe(snapshot);
  });
});

describe('createAudioMixerWith: no allocation per call (MX7)', () => {
  interface Allocation {
    readonly kind: 'float32' | 'float64';
    readonly length: number;
    readonly array: Float32Array | Float64Array;
  }

  function countingAllocator(): {
    readonly allocator: MixerAllocator;
    readonly made: Allocation[];
  } {
    const made: Allocation[] = [];
    const allocator: MixerAllocator = {
      float32(length) {
        const array = new Float32Array(length);
        made.push({ kind: 'float32', length, array });
        return array;
      },
      float64(length) {
        const array = new Float64Array(length);
        made.push({ kind: 'float64', length, array });
        return array;
      },
    };
    return { allocator, made };
  }

  it('allocates its scratch once at creation: a pull block of 4 096 stereo frames and a double accumulator', () => {
    const { allocator, made } = countingAllocator();

    createAudioMixerWith(allocator);

    expect(made.map(({ kind, length }) => [kind, length])).toEqual([
      ['float32', 8192],
      ['float64', 8192],
    ]);
  });

  it('allocates a plan’s schedule once, at its first mix, and nothing in 10 000 further calls with it', () => {
    const { allocator, made } = countingAllocator();
    const mixer = createAudioMixerWith(allocator);
    const fake = createFakeSource({ 'fp-a': {}, 'fp-b': {} });
    const music = plan(
      segment({
        fingerprint: 'fp-a',
        start: 0,
        end: 250_000,
        ramps: [ramp('in', 'equal-power', 0, 50_000)],
      }),
      segment({ fingerprint: 'fp-b', start: 0, end: 250_000, speed: 2 }),
    );
    const into = new Float32Array(2 * 64);

    mixer.mix(music, 0, 64, into, fake.source);
    const afterFirst = made.length;
    for (let call = 0; call < 10_000; call += 1)
      mixer.mix(music, (call * 7) % 5000, 64, into, fake.source);

    expect(afterFirst).toBe(3);
    expect(made.length).toBe(afterFirst);
  });

  it('passes the one scratch buffer it allocated to every pull, never a bigger request than 4 096 frames, over a range of 20 000 frames', () => {
    const { allocator, made } = countingAllocator();
    const mixer = createAudioMixerWith(allocator);
    const fake = createFakeSource({ 'fp-a': {} });
    const into = new Float32Array(2 * 20_000);

    mixer.mix(plan(segment({ start: 0, end: 500_000 })), 0, 20_000, into, fake.source);
    mixer.mix(plan(segment({ start: 0, end: 500_000 })), 0, 20_000, into, fake.source);

    const scratch = made[0]?.array;
    expect(fake.calls.length).toBeGreaterThan(8);
    expect(fake.calls.every((call) => call.into === scratch)).toBe(true);
    expect(Math.max(...fake.calls.map((call) => call.frames))).toBe(4096);
  });

  it('builds a second plan’s schedule once, and keeps the first plan’s', () => {
    const { allocator, made } = countingAllocator();
    const mixer = createAudioMixerWith(allocator);
    const fake = createFakeSource({ 'fp-a': {} });
    const first = plan(segment({ start: 0, end: 100_000 }));
    const second = plan(segment({ start: 0, end: 100_000 }), segment({ start: 0, end: 50_000 }));
    const into = new Float32Array(2 * 64);

    mixer.mix(first, 0, 64, into, fake.source);
    mixer.mix(second, 0, 64, into, fake.source);
    const afterBoth = made.length;
    for (let call = 0; call < 1000; call += 1) {
      mixer.mix(first, call, 64, into, fake.source);
      mixer.mix(second, call, 64, into, fake.source);
    }

    expect(afterBoth).toBe(4);
    expect(made.length).toBe(afterBoth);
    expect(made[3]?.length).toBe(6);
  });

  it('shares the schedule between plan objects over the same segments array', () => {
    const { allocator, made } = countingAllocator();
    const mixer = createAudioMixerWith(allocator);
    const fake = createFakeSource({ 'fp-a': {} });
    const original = plan(segment({ start: 0, end: 100_000 }));
    const into = new Float32Array(2 * 64);

    mixer.mix(original, 0, 64, into, fake.source);
    const afterFirst = made.length;
    mixer.mix({ audio: original.audio }, 0, 64, into, fake.source);

    expect(made.length).toBe(afterFirst);
  });

  it('builds no schedule for a call of 0 frames', () => {
    const { allocator, made } = countingAllocator();
    const mixer = createAudioMixerWith(allocator);
    const fake = createFakeSource({ 'fp-a': {} });

    mixer.mix(plan(segment({ start: 0, end: 100_000 })), 0, 0, new Float32Array(0), fake.source);

    expect(made.length).toBe(2);
  });

  it('gives each mixer its own scratch', () => {
    const a = countingAllocator();
    const b = countingAllocator();

    createAudioMixerWith(a.allocator);
    createAudioMixerWith(b.allocator);

    expect(a.made[0]?.array).not.toBe(b.made[0]?.array);
  });

  it('mixes the same samples whatever allocator it is given', () => {
    const fake = createFakeSource({ 'fp-a': {} });
    const music = plan(segment({ start: 0, end: 250_000, level: 0.6 }));
    const defaultBus = mixRange(music, 0, 9000, fake);
    const counted = mixRange(
      music,
      0,
      9000,
      fake,
      createAudioMixerWith(countingAllocator().allocator),
    );

    expect(differences(counted.bus, defaultBus.bus)).toEqual([]);
  });
});
