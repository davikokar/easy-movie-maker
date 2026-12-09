import { describe, expect, it } from 'vitest';

import {
  decodePcm1Samples,
  encodePcm1Header,
  encodePcm1Samples,
  parsePcm1Header,
  pcm1FileSize,
} from './pcm-format';

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
}

function withField(frames: number, write: (view: DataView) => void): Uint8Array {
  const bytes = encodePcm1Header(frames);
  write(new DataView(bytes.buffer));
  return bytes;
}

describe('the pcm1 header (PF1)', () => {
  it('writes the 32 bytes of the format, little endian: 1 frame', () => {
    expect(hex(encodePcm1Header(1))).toBe(
      '4d 4d 50 43 4d 46 33 32 ' + // MMPCMF32
        '01 00 00 00 ' + // format version 1
        '20 00 00 00 ' + // header length 32
        '80 bb 00 00 ' + // 48 000
        '02 00 00 00 ' + // 2 channels
        '01 00 00 00 00 00 00 00', // 1 frame
    );
  });

  it('writes a frame count beyond 32 bits: 2^40 + 5', () => {
    expect(hex(encodePcm1Header(2 ** 40 + 5).subarray(24))).toBe('05 00 00 00 00 01 00 00');
  });

  it.each([1, 2, 48_000, 2 ** 32 - 1, 2 ** 32, 2 ** 40 + 5])(
    'reads %s frames back when the file is exactly 32 + frames × 8 bytes',
    (frames) => {
      expect(parsePcm1Header(encodePcm1Header(frames), pcm1FileSize(frames))).toEqual({
        ok: true,
        frames,
      });
    },
  );

  it('reads a header that has the samples after it, and one inside a longer buffer', () => {
    const header = encodePcm1Header(3);
    const buffer = new Uint8Array(100);
    buffer.set(header, 40);
    expect(parsePcm1Header(buffer.subarray(40, 100), 56)).toEqual({ ok: true, frames: 3 });
  });

  it('computes the file size: 32 + frames × 8', () => {
    expect(pcm1FileSize(1)).toBe(40);
    expect(pcm1FileSize(48_000)).toBe(384_032);
    expect(() => pcm1FileSize(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
  });

  it.each([0, -1, 1.5, Number.NaN, 2 ** 53, Number.POSITIVE_INFINITY])(
    'refuses to write %s frames',
    (frames) => {
      expect(() => encodePcm1Header(frames)).toThrow(RangeError);
    },
  );
});

describe('rejecting a header (PF2)', () => {
  const frames = 1_000;
  const size = pcm1FileSize(frames);

  it.each([
    ['magic', 0, 'magic'],
    ['magic, last byte', 7, 'magic'],
    ['version', 8, 'version'],
    ['header length', 12, 'header-length'],
    ['sample rate', 16, 'sample-rate'],
    ['channels', 20, 'channels'],
  ] as const)('a wrong %s (byte %s) is %s', (_label, offset, problem) => {
    const bytes = encodePcm1Header(frames);
    bytes[offset] = bytes[offset]! ^ 0x01;
    expect(parsePcm1Header(bytes, size)).toEqual({ ok: false, problem });
  });

  it.each([
    ['version 2', 8, 2, 'version'],
    ['header length 40', 12, 40, 'header-length'],
    ['44 100 Hz', 16, 44_100, 'sample-rate'],
    ['1 channel', 20, 1, 'channels'],
    ['3 channels', 20, 3, 'channels'],
  ] as const)('%s is %s', (_label, offset, value, problem) => {
    const bytes = withField(frames, (view) => view.setUint32(offset, value, true));
    expect(parsePcm1Header(bytes, size)).toEqual({ ok: false, problem });
  });

  it('a big-endian field is not read as little endian', () => {
    const bytes = withField(frames, (view) => view.setUint32(16, 48_000, false));
    expect(parsePcm1Header(bytes, size)).toEqual({ ok: false, problem: 'sample-rate' });
  });

  it.each([
    ['0 frames', 0n],
    ['2^53', 2n ** 53n],
    ['2^63', 2n ** 63n],
    ['2^64 - 1', 2n ** 64n - 1n],
  ])('%s is a frames problem', (_label, value) => {
    const bytes = withField(frames, (view) => view.setBigUint64(24, value, true));
    expect(parsePcm1Header(bytes, size)).toEqual({ ok: false, problem: 'frames' });
    expect(parsePcm1Header(bytes, 40)).toEqual({ ok: false, problem: 'frames' });
  });

  it.each([-8, -1, 1, 8])('a file %s bytes off 32 + frames × 8 is a size problem', (delta) => {
    expect(parsePcm1Header(encodePcm1Header(frames), size + delta)).toEqual({
      ok: false,
      problem: 'size',
    });
  });

  it.each([0, 32, -1, 1.5, Number.NaN, 2 ** 53])(
    'a file size of %s is a size problem',
    (fileSize) => {
      expect(parsePcm1Header(encodePcm1Header(frames), fileSize)).toEqual({
        ok: false,
        problem: 'size',
      });
    },
  );

  it('a header of 2^53 - 1 frames in a file of any other size is a size problem', () => {
    const header = encodePcm1Header(Number.MAX_SAFE_INTEGER);
    expect(parsePcm1Header(header, Number.MAX_SAFE_INTEGER)).toEqual({
      ok: false,
      problem: 'size',
    });
  });

  it.each([0, 1, 31])('%s bytes are too short', (length) => {
    expect(parsePcm1Header(encodePcm1Header(frames).subarray(0, length), size)).toEqual({
      ok: false,
      problem: 'too-short',
    });
  });

  it('rejects 2 000 seeded mutations of the 32 header bytes, each unless it equals the original', () => {
    const random = mulberry32(32);
    const original = encodePcm1Header(frames);
    const accepted: string[] = [];
    for (let run = 0; run < 2_000; run++) {
      const mutated = original.slice();
      const changes = 1 + Math.floor(random() * 4);
      for (let c = 0; c < changes; c++) {
        mutated[Math.floor(random() * 32)] = Math.floor(random() * 256);
      }
      if (hex(mutated) === hex(original)) continue;
      if (parsePcm1Header(mutated, size).ok) accepted.push(hex(mutated));
    }
    expect(accepted).toEqual([]);
  });
});

describe('the samples (PF1)', () => {
  it('writes interleaved little-endian floats: left 1, right -2 is 00 00 80 3f 00 00 00 c0', () => {
    expect(hex(encodePcm1Samples(Float32Array.of(1), Float32Array.of(-2)))).toBe(
      '00 00 80 3f 00 00 00 c0',
    );
  });

  it('round-trips left, right, left, … bit for bit, special values included', () => {
    const left = Float32Array.of(0.25, -0, Number.NaN, Infinity, 1e-40, 3.4e38);
    const right = Float32Array.of(-0.5, 0, -Infinity, 7, -1e-40, -3.4e38);
    const bytes = encodePcm1Samples(left, right);
    const decoded = new Float32Array(12);
    decodePcm1Samples(bytes, decoded);
    const expected = new Float32Array(12);
    for (let i = 0; i < 6; i++) {
      expected[2 * i] = left[i]!;
      expected[2 * i + 1] = right[i]!;
    }
    expect(Array.from(new Uint32Array(decoded.buffer))).toEqual(
      Array.from(new Uint32Array(expected.buffer)),
    );
  });

  it('reads a view into a longer buffer', () => {
    const bytes = encodePcm1Samples(Float32Array.of(1, 2), Float32Array.of(3, 4));
    const buffer = new Uint8Array(40);
    buffer.set(bytes, 7);
    const into = new Float32Array(4);
    decodePcm1Samples(buffer.subarray(7, 7 + 16), into);
    expect(Array.from(into)).toEqual([1, 3, 2, 4]);
  });

  it('refuses channels of different lengths and bytes that do not fill the samples', () => {
    expect(() => encodePcm1Samples(new Float32Array(2), new Float32Array(3))).toThrow(RangeError);
    expect(() => decodePcm1Samples(new Uint8Array(7), new Float32Array(2))).toThrow(RangeError);
  });
});
