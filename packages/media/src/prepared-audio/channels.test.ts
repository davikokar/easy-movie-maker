import { describe, expect, it } from 'vitest';

import { createTrackFormatGuard, toStereo } from './channels';

function samples(values: readonly number[]): Float32Array {
  return Float32Array.from(values);
}

function bits(plane: Float32Array): number[] {
  return Array.from(new Uint32Array(plane.buffer, plane.byteOffset, plane.length));
}

describe('toStereo (CH1)', () => {
  it('copies one channel to both at full level: left and right are bit-identical', () => {
    const mono = samples([0.25, -0.5, -0, 1, Number.NaN, 1e-40, 3.4e38]);
    const result = toStereo([mono]);
    if (!result.ok) throw new Error('expected stereo');
    expect(bits(result.left)).toEqual(bits(mono));
    expect(bits(result.right)).toEqual(bits(mono));
  });

  it('keeps two channels as they are', () => {
    const left = samples([0.1, 0.2, 0.3]);
    const right = samples([-0.1, -0.2, -0.3]);
    const result = toStereo([left, right]);
    if (!result.ok) throw new Error('expected stereo');
    expect(bits(result.left)).toEqual(bits(left));
    expect(bits(result.right)).toEqual(bits(right));
  });

  it.each([3, 6, 8])('keeps the first two of %s channels', (count) => {
    const planes = Array.from({ length: count }, (_, i) => samples([i + 1, i + 1.5]));
    const result = toStereo(planes);
    if (!result.ok) throw new Error('expected stereo');
    expect(Array.from(result.left)).toEqual([1, 1.5]);
    expect(Array.from(result.right)).toEqual([2, 2.5]);
  });

  it('applies no gain, normalisation, or clipping: 4 and -3 stay as decoded', () => {
    const result = toStereo([samples([4, 0]), samples([-3, 0.5])]);
    if (!result.ok) throw new Error('expected stereo');
    expect(Array.from(result.left)).toEqual([4, 0]);
    expect(Array.from(result.right)).toEqual([-3, 0.5]);
  });

  it('answers no channels with a code', () => {
    expect(toStereo([])).toEqual({ ok: false, code: 'no-channels' });
  });

  it('refuses channels of different lengths with a RangeError', () => {
    expect(() => toStereo([samples([1, 2]), samples([1])])).toThrow(RangeError);
  });
});

describe('createTrackFormatGuard (CH2)', () => {
  it("accepts chunks that keep the first chunk's rate and channel count", () => {
    const guard = createTrackFormatGuard();
    expect([guard.check(44_100, 2), guard.check(44_100, 2), guard.check(44_100, 2)]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it.each([
    ['rate', 48_000, 2],
    ['channel count', 44_100, 1],
    ['both', 22_050, 6],
  ])('refuses a chunk whose %s differs from the first', (_label, rate, channels) => {
    const guard = createTrackFormatGuard();
    expect(guard.check(44_100, 2)).toBeUndefined();
    expect(guard.check(rate, channels)).toBe('format-changed');
    expect(guard.check(44_100, 2)).toBeUndefined();
  });

  it.each([
    [8_000, undefined],
    [384_000, undefined],
    [7_999, 'rate-unsupported'],
    [384_001, 'rate-unsupported'],
    [44_100.5, 'rate-unsupported'],
    [0, 'rate-unsupported'],
    [Number.NaN, 'rate-unsupported'],
  ])('rate %s gives %s', (rate, problem) => {
    expect(createTrackFormatGuard().check(rate, 2)).toBe(problem);
  });

  it.each([0, -1, 1.5, Number.NaN])('%s channels give no-channels', (channels) => {
    expect(createTrackFormatGuard().check(44_100, channels)).toBe('no-channels');
  });

  it('does not fix the format on a refused first chunk', () => {
    const guard = createTrackFormatGuard();
    expect(guard.check(7_999, 2)).toBe('rate-unsupported');
    expect(guard.check(0, 0)).toBe('no-channels');
    expect(guard.check(48_000, 1)).toBeUndefined();
    expect(guard.check(44_100, 1)).toBe('format-changed');
  });
});
