import type { MediaReader, PlatformFailure } from '@moviemaker/platform';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PHOTO_READ_BLOCK_BYTES } from './photo-header';
import { PHOTO_READ_CHUNK_BYTES, decodePhoto, fitPhotoSize } from './photo-frame';
import type { DecodeImage, PhotoDecodeOptions, PhotoDecodeResult } from './photo-frame';

const PATTERN_LAST_BYTE = 0xab;

function be16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function be32(value: number): number[] {
  return [(value >>> 24) & 0xff, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function exifOrientation(orientation: number): number[] {
  const tiff = [
    0x4d,
    0x4d,
    0,
    42,
    ...be32(8),
    ...be16(1),
    ...be16(0x0112),
    ...be16(3),
    ...be32(1),
    ...be16(orientation),
    0,
    0,
    ...be32(0),
  ];
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  return [0xff, 0xe1, ...be16(body.length + 2), ...body];
}

/** A JPEG header (SOI, optional EXIF, SOF0) followed by `padding` bytes ending in a known byte. */
function jpeg(
  width: number,
  height: number,
  orientation?: number,
  padding = 0,
): Uint8Array<ArrayBuffer> {
  const exif = orientation === undefined ? [] : exifOrientation(orientation);
  const sof = [0xff, 0xc0, ...be16(11), 8, ...be16(height), ...be16(width), 1, 1, 0x11, 0];
  const head = [0xff, 0xd8, ...exif, ...sof];
  const bytes = new Uint8Array(head.length + padding);
  bytes.set(head);
  for (let index = head.length; index < bytes.length; index += 1) bytes[index] = (index * 31) % 251;
  if (padding > 0) bytes[bytes.length - 1] = PATTERN_LAST_BYTE;
  return bytes;
}

function png(width: number, height: number, padding = 0): Uint8Array<ArrayBuffer> {
  const head = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...be32(13),
    0x49,
    0x48,
    0x44,
    0x52,
    ...be32(width),
    ...be32(height),
    8,
    6,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  ];
  const bytes = new Uint8Array(head.length + padding);
  bytes.set(head);
  if (padding > 0) bytes[bytes.length - 1] = PATTERN_LAST_BYTE;
  return bytes;
}

interface ReaderHooks {
  /** Called with the 1-based read number before the read answers. */
  readonly onRead?: (number: number) => void;
  /** Answered by read number `failOn`. */
  readonly failure?: PlatformFailure;
  readonly failOn?: number;
}

function fakeReader(bytes: Uint8Array<ArrayBuffer>, hooks: ReaderHooks = {}) {
  const reads: (readonly [number, number])[] = [];
  const state = { closed: 0 };
  const reader: MediaReader = {
    size: bytes.length,
    read(start, end, options) {
      reads.push([start, end]);
      hooks.onRead?.(reads.length);
      if (hooks.failure && reads.length === hooks.failOn) {
        return Promise.resolve({ ok: false, failure: hooks.failure });
      }
      if (options?.signal?.aborted) {
        return Promise.resolve({ ok: false, failure: { code: 'aborted', message: 'aborted' } });
      }
      return Promise.resolve({ ok: true, value: bytes.slice(start, end) });
    },
    close() {
      state.closed += 1;
    },
  };
  return {
    reader,
    reads,
    state,
    bytesRead: () => reads.reduce((sum, [start, end]) => sum + (end - start), 0),
  };
}

class FakeBitmap {
  readonly width: number;
  readonly height: number;
  closeCount = 0;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  close(): void {
    this.closeCount += 1;
  }
}

interface SeamCall {
  readonly type: string;
  readonly bytes: Uint8Array;
  readonly options: ImageBitmapOptions;
}

/** A `decodeImage` that returns a bitmap of the resize if one is asked for, else `natural`. */
function fakeDecoder(natural: { width: number; height: number }, beforeAnswer?: () => void) {
  const calls: SeamCall[] = [];
  const bitmaps: FakeBitmap[] = [];
  const state = { readerClosedAtCall: [] as number[] };
  const decodeImage: DecodeImage = async (blob, options) => {
    calls.push({ type: blob.type, bytes: new Uint8Array(await blob.arrayBuffer()), options });
    beforeAnswer?.();
    const bitmap = new FakeBitmap(
      options.resizeWidth ?? natural.width,
      options.resizeHeight ?? natural.height,
    );
    bitmaps.push(bitmap);
    return bitmap as unknown as ImageBitmap;
  };
  return { decodeImage, calls, bitmaps, state };
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let index = 0; index < a.length; index += 1) if (a[index] !== b[index]) return false;
  return true;
}

function failureCode(result: PhotoDecodeResult): string {
  return result.ok ? 'ok' : result.failure.code;
}

const roomy = { maxSize: 100_000 } satisfies Partial<PhotoDecodeOptions>;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('decodePhoto caps (PD1)', () => {
  it('reads the whole file when its size is exactly photoMaxBytes, and refuses one byte more', async () => {
    const bytes = jpeg(40, 30, undefined, 500);
    const at = fakeDecoder({ width: 40, height: 30 });
    const over = fakeDecoder({ width: 40, height: 30 });
    const tuning = { photoMaxBytes: bytes.length, photoMaxPixels: 1_000_000 };

    const passed = await decodePhoto(fakeReader(bytes).reader, {
      ...roomy,
      tuning,
      decodeImage: at.decodeImage,
    });
    const refused = await decodePhoto(fakeReader(bytes).reader, {
      ...roomy,
      tuning: { ...tuning, photoMaxBytes: bytes.length - 1 },
      decodeImage: over.decodeImage,
    });

    expect([failureCode(passed), failureCode(refused)]).toEqual(['ok', 'photo-too-large']);
    expect([at.calls.length, over.calls.length]).toEqual([1, 0]);
  });

  it('reads no more than the header before refusing a file above photoMaxBytes', async () => {
    const bytes = jpeg(40, 30, 6, 300_000);
    const source = fakeReader(bytes);
    const seam = fakeDecoder({ width: 30, height: 40 });

    const result = await decodePhoto(source.reader, {
      ...roomy,
      tuning: { photoMaxBytes: 200_000, photoMaxPixels: 1_000_000 },
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('photo-too-large');
    expect(source.bytesRead()).toBeLessThanOrEqual(PHOTO_READ_BLOCK_BYTES);
    expect(seam.calls).toEqual([]);
  });

  it.each([
    ['a JPEG at the cap', jpeg(10, 10, undefined, 20_000), 10, 10, 'ok'],
    ['a JPEG one pixel over', jpeg(11, 10, undefined, 20_000), 11, 10, 'photo-too-large'],
    ['a PNG at the cap', png(20, 5, 20_000), 20, 5, 'ok'],
    ['a PNG one pixel over', png(101, 1, 20_000), 101, 1, 'photo-too-large'],
    ['a rotated JPEG, coded pixels counted', jpeg(11, 10, 6, 20_000), 10, 11, 'photo-too-large'],
  ])('%s, with a cap of 100 pixels', async (_label, bytes, width, height, expected) => {
    const source = fakeReader(bytes);
    const seam = fakeDecoder({ width, height });

    const result = await decodePhoto(source.reader, {
      ...roomy,
      tuning: { photoMaxBytes: 1_000_000, photoMaxPixels: 100 },
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe(expected);
    if (expected !== 'ok') expect(source.bytesRead()).toBeLessThanOrEqual(PHOTO_READ_BLOCK_BYTES);
  });

  it('refuses 10 001 by 10 000 pixels and accepts 10 000 by 10 000 with the default tuning', async () => {
    const seam = fakeDecoder({ width: 10_000, height: 10_000 });

    const at = await decodePhoto(fakeReader(jpeg(10_000, 10_000, undefined, 50)).reader, {
      ...roomy,
      decodeImage: seam.decodeImage,
    });
    const over = await decodePhoto(fakeReader(jpeg(10_001, 10_000, undefined, 50)).reader, {
      ...roomy,
      decodeImage: seam.decodeImage,
    });

    expect([failureCode(at), failureCode(over)]).toEqual(['ok', 'photo-too-large']);
  });
});

describe('decodePhoto reading (PD2)', () => {
  it('assembles the whole file from chunks, byte for byte, closing the reader before decoding', async () => {
    const bytes = jpeg(40, 30, 3, 2_503);
    const source = fakeReader(bytes);
    const seam = fakeDecoder({ width: 40, height: 30 }, () =>
      seam.state.readerClosedAtCall.push(source.state.closed),
    );

    const result = await decodePhoto(source.reader, {
      ...roomy,
      chunkBytes: 1_000,
      decodeImage: seam.decodeImage,
    });

    const wholeReads = source.reads.slice(-Math.ceil(bytes.length / 1_000));
    expect(failureCode(result)).toBe('ok');
    expect(wholeReads[0]).toEqual([0, 1_000]);
    expect(wholeReads.at(-1)).toEqual([
      Math.floor((bytes.length - 1) / 1_000) * 1_000,
      bytes.length,
    ]);
    expect(sameBytes(seam.calls[0]!.bytes, bytes)).toBe(true);
    expect(seam.state.readerClosedAtCall).toEqual([1]);
  });

  it('reads in chunks of 8 MiB at most, the last one the remainder', async () => {
    const bytes = jpeg(40, 30, undefined, PHOTO_READ_CHUNK_BYTES + 5);
    const source = fakeReader(bytes);
    const seam = fakeDecoder({ width: 40, height: 30 });

    const result = await decodePhoto(source.reader, { ...roomy, decodeImage: seam.decodeImage });

    const lengths = source.reads.map(([start, end]) => end - start);
    expect(failureCode(result)).toBe('ok');
    expect(PHOTO_READ_CHUNK_BYTES).toBe(8_388_608);
    expect(lengths.filter((length) => length > PHOTO_READ_CHUNK_BYTES)).toEqual([]);
    expect(source.reads.slice(-2)).toEqual([
      [0, PHOTO_READ_CHUNK_BYTES],
      [PHOTO_READ_CHUNK_BYTES, bytes.length],
    ]);
    expect(sameBytes(seam.calls[0]!.bytes, bytes)).toBe(true);
  });

  it('keeps a failed read as read-failed with the platform failure', async () => {
    const bytes = jpeg(40, 30, undefined, 2_500);
    const failure: PlatformFailure = { code: 'io-error', message: 'disk' };
    const seam = fakeDecoder({ width: 40, height: 30 });

    const whole = await decodePhoto(fakeReader(bytes, { failure, failOn: 3 }).reader, {
      ...roomy,
      chunkBytes: 1_000,
      decodeImage: seam.decodeImage,
    });

    expect(whole).toEqual({
      ok: false,
      failure: { code: 'read-failed', message: 'disk', readFailure: failure },
    });
    expect(seam.calls).toEqual([]);
  });
});

describe('decodePhoto aborting (ST)', () => {
  it('is aborted at once, reading nothing, when the signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const source = fakeReader(jpeg(40, 30, undefined, 100));
    const seam = fakeDecoder({ width: 40, height: 30 });

    const result = await decodePhoto(source.reader, {
      ...roomy,
      signal: controller.signal,
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('aborted');
    expect([source.reads.length, seam.calls.length]).toEqual([0, 0]);
  });

  it.each([
    ['the read answers aborted', false],
    ['the read still answers with data', true],
  ])('is aborted at every read, with no bitmap made, when %s', async (_label, answersWithData) => {
    const bytes = jpeg(40, 30, 6, 2_503);
    const clean = fakeReader(bytes);
    await decodePhoto(clean.reader, {
      ...roomy,
      chunkBytes: 1_000,
      decodeImage: fakeDecoder({ width: 30, height: 40 }).decodeImage,
    });
    const readCount = clean.reads.length;
    const wrong: string[] = [];

    for (let abortAt = 1; abortAt <= readCount; abortAt += 1) {
      const controller = new AbortController();
      const seam = fakeDecoder({ width: 30, height: 40 });
      const source = fakeReader(bytes, {
        onRead: (number) => {
          if (number === abortAt) controller.abort();
        },
      });
      const reader: MediaReader = answersWithData
        ? { ...source.reader, read: (start, end) => source.reader.read(start, end) }
        : source.reader;

      const result = await decodePhoto(reader, {
        ...roomy,
        signal: controller.signal,
        chunkBytes: 1_000,
        decodeImage: seam.decodeImage,
      });

      if (failureCode(result) !== 'aborted' || seam.bitmaps.length > 0) {
        wrong.push(`${abortAt}: ${failureCode(result)}, ${seam.bitmaps.length} bitmaps`);
      }
    }

    expect(readCount).toBeGreaterThanOrEqual(4);
    expect(wrong).toEqual([]);
  });

  it('is aborted when decoding rejects after the signal fired', async () => {
    const controller = new AbortController();
    const decodeImage: DecodeImage = () => {
      controller.abort();
      return Promise.reject(new Error('InvalidStateError'));
    };

    const result = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, {
      ...roomy,
      signal: controller.signal,
      decodeImage,
    });

    expect(failureCode(result)).toBe('aborted');
  });

  it('closes the bitmap exactly once when the abort wins after it is made', async () => {
    const controller = new AbortController();
    const seam = fakeDecoder({ width: 40, height: 30 }, () => controller.abort());

    const result = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, {
      ...roomy,
      signal: controller.signal,
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('aborted');
    expect(seam.bitmaps.map((bitmap) => bitmap.closeCount)).toEqual([1]);
  });

  it('does not close the bitmap it hands out', async () => {
    const seam = fakeDecoder({ width: 40, height: 30 });

    const result = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, {
      ...roomy,
      signal: new AbortController().signal,
      decodeImage: seam.decodeImage,
    });

    expect(result.ok && (result.value as unknown as FakeBitmap)).toBe(seam.bitmaps[0]);
    expect(seam.bitmaps.map((bitmap) => bitmap.closeCount)).toEqual([0]);
  });
});

describe('fitPhotoSize (PD3)', () => {
  it.each([
    ['at the limit', 4096, 100, 4096, 100, false],
    ['a small picture is never enlarged', 120, 80, 120, 80, false],
    ['one over on the width', 4097, 100, 4096, 100, true],
    ['one over on the height', 100, 4097, 100, 4096, true],
    ['both sides over, landscape', 8000, 6000, 4096, 3072, true],
    ['both sides over, portrait', 6000, 8000, 3072, 4096, true],
    ['equal sides over', 5000, 5000, 4096, 4096, true],
    ['a height of 1', 4097, 1, 4096, 1, true],
    ['a 100 000:1 aspect', 100_000, 1, 4096, 1, true],
    ['the other side 1.2288 rounds down', 10_000, 3, 4096, 1, true],
    ['the other side 499.7 rounds up', 10_000, 1_220, 4096, 500, true],
  ])('%s: %ix%i becomes %ix%i', (_label, width, height, expectedWidth, expectedHeight, resized) => {
    expect(fitPhotoSize(width, height, 1, 4096)).toEqual({
      width: expectedWidth,
      height: expectedHeight,
      resized,
    });
  });

  it.each([
    [1, 4000, 3000],
    [2, 4000, 3000],
    [3, 4000, 3000],
    [4, 4000, 3000],
    [5, 3000, 4000],
    [6, 3000, 4000],
    [7, 3000, 4000],
    [8, 3000, 4000],
  ])('orientation %i turns a coded 4000x3000 into %ix%i', (orientation, width, height) => {
    expect(fitPhotoSize(4000, 3000, orientation, 100_000)).toEqual({
      width,
      height,
      resized: false,
    });
  });
});

describe('decodePhoto sizing and the seam (PD3, PD4, PD5)', () => {
  it.each([
    ['maxSize larger than the picture', 1, 5_000, undefined],
    ['maxSize equal to the longer side', 1, 4_000, undefined],
    ['maxSize smaller, landscape', 1, 2_000, { resizeWidth: 2_000, resizeHeight: 1_500 }],
    ['orientation 2 keeps the order', 2, 2_000, { resizeWidth: 2_000, resizeHeight: 1_500 }],
    [
      'orientation 6 swaps: oriented 3000x4000',
      6,
      2_000,
      { resizeWidth: 1_500, resizeHeight: 2_000 },
    ],
    ['orientation 8 swaps', 8, 2_000, { resizeWidth: 1_500, resizeHeight: 2_000 }],
    ['orientation 5 swaps', 5, 2_000, { resizeWidth: 1_500, resizeHeight: 2_000 }],
    ['orientation 7 swaps', 7, 2_000, { resizeWidth: 1_500, resizeHeight: 2_000 }],
    ['orientation 6, maxSize equal to the oriented longer side', 6, 4_000, undefined],
  ])('%s', async (_label, orientation, maxSize, resize) => {
    const seam = fakeDecoder({
      width: orientation >= 5 ? 3_000 : 4_000,
      height: orientation >= 5 ? 4_000 : 3_000,
    });

    const result = await decodePhoto(fakeReader(jpeg(4_000, 3_000, orientation, 100)).reader, {
      maxSize,
      decodeImage: seam.decodeImage,
    });

    const { options, type } = seam.calls[0]!;
    expect(failureCode(result)).toBe('ok');
    expect(type).toBe('image/jpeg');
    expect(options).toEqual({
      imageOrientation: 'from-image',
      premultiplyAlpha: 'none',
      ...(resize ? { ...resize, resizeQuality: 'high' } : {}),
    });
  });

  it('passes a PNG with its own type and resizes it', async () => {
    const seam = fakeDecoder({ width: 640, height: 480 });

    const result = await decodePhoto(fakeReader(png(640, 480, 10)).reader, {
      maxSize: 320,
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('ok');
    expect(seam.calls[0]!.type).toBe('image/png');
    expect(seam.calls[0]!.options).toMatchObject({ resizeWidth: 320, resizeHeight: 240 });
  });

  it('closes the bitmap and answers photo-orientation-mismatch when its size is not the oriented size', async () => {
    const bitmaps: FakeBitmap[] = [];
    const decodeImage: DecodeImage = () => {
      const bitmap = new FakeBitmap(4_000, 3_000);
      bitmaps.push(bitmap);
      return Promise.resolve(bitmap as unknown as ImageBitmap);
    };

    const result = await decodePhoto(fakeReader(jpeg(4_000, 3_000, 6, 100)).reader, {
      ...roomy,
      decodeImage,
    });

    expect(failureCode(result)).toBe('photo-orientation-mismatch');
    expect(bitmaps.map((bitmap) => bitmap.closeCount)).toEqual([1]);
  });

  it('answers invalid-media when decoding rejects', async () => {
    const decodeImage: DecodeImage = () =>
      Promise.reject(new Error('The source image cannot be decoded'));

    const result = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, {
      ...roomy,
      decodeImage,
    });

    expect(failureCode(result)).toBe('invalid-media');
  });

  it('answers unsupported-media for bytes that are not a JPEG or a PNG, decoding nothing', async () => {
    const seam = fakeDecoder({ width: 1, height: 1 });
    const text = new TextEncoder().encode(
      'GIF89a and some more text bytes',
    ) as Uint8Array<ArrayBuffer>;

    const result = await decodePhoto(fakeReader(text).reader, {
      ...roomy,
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('unsupported-media');
    expect(seam.calls).toEqual([]);
  });

  it('answers invalid-media for a JPEG whose header is cut short', async () => {
    const bytes = jpeg(40, 30, undefined, 0).slice(0, 8);
    const seam = fakeDecoder({ width: 40, height: 30 });

    const result = await decodePhoto(fakeReader(bytes).reader, {
      ...roomy,
      decodeImage: seam.decodeImage,
    });

    expect(failureCode(result)).toBe('invalid-media');
    expect(seam.calls).toEqual([]);
  });

  it('uses the global createImageBitmap when none is given, and unsupported-media without one', async () => {
    const calls: unknown[][] = [];
    vi.stubGlobal('createImageBitmap', (...args: unknown[]) => {
      calls.push(args);
      return Promise.resolve(new FakeBitmap(40, 30));
    });
    const used = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, roomy);
    vi.stubGlobal('createImageBitmap', undefined);
    const unused = await decodePhoto(fakeReader(jpeg(40, 30, undefined, 100)).reader, roomy);

    expect([failureCode(used), failureCode(unused)]).toEqual(['ok', 'unsupported-media']);
    expect(calls).toHaveLength(1);
    expect(calls[0]![0]).toBeInstanceOf(Blob);
  });
});
