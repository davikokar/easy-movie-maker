import type { MediaReader } from '@moviemaker/platform';
import { createFakeMediaAccess, createMemoryFiles } from '@moviemaker/platform/testing';
import { describe, expect, it } from 'vitest';

import {
  PHOTO_MAX_SEGMENTS,
  PHOTO_READ_BLOCK_BYTES,
  PHOTO_SCAN_BYTES,
  photoFormatOf,
  readPhotoHeader,
} from './photo-header';
import type { PhotoHeader } from './photo-header';
import type { MediaFailure, MediaResult } from './result';

type Range = readonly [number, number];

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
const EXIF_PREFIX = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const ALL_ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const FRAME_MARKERS = [
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
];

function be16(value: number): number[] {
  return [(value >> 8) & 0xff, value & 0xff];
}

function be32(value: number): number[] {
  return [
    Math.floor(value / 2 ** 24) & 0xff,
    (value >> 16) & 0xff,
    (value >> 8) & 0xff,
    value & 0xff,
  ];
}

function endian16(value: number, little: boolean): number[] {
  return little ? be16(value).reverse() : be16(value);
}

function endian32(value: number, little: boolean): number[] {
  return little ? be32(value).reverse() : be32(value);
}

function segment(marker: number, body: readonly number[]): number[] {
  return [0xff, marker, ...be16(body.length + 2), ...body];
}

/** A frame header segment of one component, the fields as the JPEG standard orders them. */
function frame(marker: number, width: number, height: number): number[] {
  return segment(marker, [8, ...be16(height), ...be16(width), 1, 1, 0x11, 0]);
}

interface TiffEntry {
  readonly tag: number;
  readonly type: number;
  readonly count: number;
  readonly value: readonly number[];
}

interface TiffOptions {
  readonly little: boolean;
  readonly entries: readonly TiffEntry[];
  readonly byteOrderMark?: readonly number[];
  readonly magic?: number;
  readonly ifdOffset?: number;
  readonly claimedCount?: number;
}

function orientationEntry(value: number, little: boolean, type = 3, count = 1): TiffEntry {
  return { tag: 0x0112, type, count, value: [...endian16(value, little), 0, 0] };
}

function tiff(options: TiffOptions): number[] {
  const { little, entries } = options;
  const mark = options.byteOrderMark ?? (little ? [0x49, 0x49] : [0x4d, 0x4d]);
  const body = entries.flatMap((entry) => [
    ...endian16(entry.tag, little),
    ...endian16(entry.type, little),
    ...endian32(entry.count, little),
    ...entry.value,
  ]);
  return [
    ...mark,
    ...endian16(options.magic ?? 42, little),
    ...endian32(options.ifdOffset ?? 8, little),
    ...endian16(options.claimedCount ?? entries.length, little),
    ...body,
    ...endian32(0, little),
  ];
}

function exifSegment(tiffBytes: readonly number[], marker = 0xe1): number[] {
  return segment(marker, [...EXIF_PREFIX, ...tiffBytes]);
}

function orientedExif(value: number, little: boolean): number[] {
  return exifSegment(tiff({ little, entries: [orientationEntry(value, little)] }));
}

const JFIF = segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const XMP = segment(0xe1, [
  ...Array.from('http://ns.adobe.com/xap/1.0/\0', (c) => c.charCodeAt(0)),
  1,
  2,
  3,
]);
const ICC = segment(0xe2, [...Array.from('ICC_PROFILE\0', (c) => c.charCodeAt(0)), 1, 1, 9, 9]);
const COMMENT = segment(0xfe, [0x68, 0x69]);
const SCAN = segment(0xda, [1, 1, 0, 0, 0x3f, 0]);

function jpeg(...parts: readonly (readonly number[])[]): number[] {
  return [...SOI, ...parts.flat()];
}

function png(width: number, height: number): number[] {
  const crc = [0, 0, 0, 0];
  const ihdr = [
    ...be32(13),
    0x49,
    0x48,
    0x44,
    0x52,
    ...be32(width),
    ...be32(height),
    8,
    2,
    0,
    0,
    0,
    ...crc,
  ];
  const iend = [...be32(0), 0x49, 0x45, 0x4e, 0x44, ...crc];
  return [...PNG_SIGNATURE, ...ihdr, ...iend];
}

/** A JPEG whose frame header marker starts at byte `frameStart`, padded with segments and fill bytes. */
function jpegWithFrameAt(frameStart: number, width: number, height: number): Uint8Array {
  const parts: Uint8Array[] = [Uint8Array.from(SOI)];
  let length = SOI.length;
  while (frameStart - length >= 65_537) {
    const padding = new Uint8Array(65_537);
    padding.set([0xff, 0xef, ...be16(65_535)]);
    parts.push(padding);
    length += padding.length;
  }
  parts.push(new Uint8Array(frameStart - length).fill(0xff));
  parts.push(Uint8Array.from(frame(0xc0, width, height)));
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    bytes.set(part, at);
    at += part.length;
  }
  return bytes;
}

async function openRecorded(bytes: ArrayLike<number>) {
  const memory = createMemoryFiles();
  memory.files.set('memory:photo', { bytes: Uint8Array.from(bytes), modified: 0 });
  const opened = await createFakeMediaAccess(memory).open('memory:photo');
  if (!opened.ok) throw new Error(`open failed: ${opened.failure.code}`);
  const reader = opened.value;
  const reads: Range[] = [];
  const recording: MediaReader = {
    size: reader.size,
    read(start, end, options) {
      reads.push([start, end]);
      return reader.read(start, end, options);
    },
    close: () => reader.close(),
  };
  return { reader: recording, reads };
}

/** The first way the reads break the block size, the scan cap, or each other's ranges. */
function boundsViolation(reads: readonly Range[]): string | undefined {
  let previousEnd = 0;
  for (const [start, end] of [...reads].sort((a, b) => a[0] - b[0])) {
    if (end - start > PHOTO_READ_BLOCK_BYTES) return `read of ${end - start} bytes`;
    if (end > PHOTO_SCAN_BYTES) return `read up to byte ${end}`;
    if (start < previousEnd) return `read from ${start} overlaps one that ended at ${previousEnd}`;
    previousEnd = end;
  }
  return undefined;
}

async function read(bytes: ArrayLike<number>) {
  const { reader, reads } = await openRecorded(bytes);
  const result = await readPhotoHeader(reader);
  expect(boundsViolation(reads)).toBeUndefined();
  return { result, reads };
}

function headerOf(result: MediaResult<PhotoHeader>): PhotoHeader {
  if (!result.ok)
    throw new Error(`expected a header, got ${result.failure.code}: ${result.failure.message}`);
  return result.value;
}

function failureOf(result: MediaResult<PhotoHeader>): MediaFailure {
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}

async function headerRead(bytes: ArrayLike<number>): Promise<PhotoHeader> {
  return headerOf((await read(bytes)).result);
}

async function failureRead(bytes: ArrayLike<number>): Promise<MediaFailure> {
  return failureOf((await read(bytes)).result);
}

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

describe('photoFormatOf', () => {
  it.each([
    ['a JPEG', [0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0], 'jpeg'],
    ['a JPEG of three bytes', [0xff, 0xd8, 0xff], 'jpeg'],
    ['a PNG', PNG_SIGNATURE, 'png'],
    ['an SOI without the third FF', [0xff, 0xd8, 0xe0], undefined],
    ['a PNG signature cut short', PNG_SIGNATURE.slice(0, 7), undefined],
    ['a GIF', Array.from('GIF89a', (c) => c.charCodeAt(0)), undefined],
    ['nothing', [], undefined],
  ])('answers %s', (_name, head, format) => {
    expect(photoFormatOf(Uint8Array.from(head))).toBe(format);
  });
});

describe('JPEG size', () => {
  it.each(FRAME_MARKERS)('reads the frame header marker %#', async (marker) => {
    const header = await headerRead(jpeg(frame(marker, 1000, 513), SCAN, EOI));
    expect(header).toEqual({
      mimeType: 'image/jpeg',
      width: 1000,
      height: 513,
      orientation: 1,
      diagnostics: [],
    });
  });

  it.each([
    ['DHT', 0xc4],
    ['JPG', 0xc8],
    ['DAC', 0xcc],
  ])('does not take %s for a frame header', async (_name, marker) => {
    const bytes = jpeg(segment(marker, [8, ...be16(7), ...be16(9), 1, 1, 0x11, 0]), EOI);
    expect((await failureRead(bytes)).code).toBe('invalid-media');
    const withFrame = jpeg(segment(marker, [1, 2, 3, 4, 5, 6, 7, 8, 9]), frame(0xc0, 640, 480));
    expect(await headerRead(withFrame)).toMatchObject({ width: 640, height: 480 });
  });

  it('reads the largest sizes', async () => {
    expect(await headerRead(jpeg(frame(0xc0, 65_535, 65_534)))).toMatchObject({
      width: 65_535,
      height: 65_534,
    });
  });

  it('walks past other segments, fill bytes, and standalone markers', async () => {
    const bytes = jpeg(
      JFIF,
      [0xff, 0xff, 0xff],
      COMMENT,
      [0xff, 0xd0, 0xff, 0xd7, 0xff, 0x01],
      ICC,
      [0xff, 0xff, 0xff, 0xff],
      frame(0xc2, 321, 123),
    );
    expect(await headerRead(bytes)).toMatchObject({ width: 321, height: 123, orientation: 1 });
  });

  it('accepts a very long run of fill bytes', async () => {
    const bytes = jpeg(new Array<number>(5000).fill(0xff), frame(0xc0, 20, 10));
    expect(await headerRead(bytes)).toMatchObject({ width: 20, height: 10 });
  });

  it('stops at the first frame header', async () => {
    const bytes = jpeg(frame(0xc0, 30, 20), frame(0xc0, 99, 88));
    expect(await headerRead(bytes)).toMatchObject({ width: 30, height: 20 });
  });
});

describe('JPEG EXIF orientation', () => {
  it.each(ALL_ORIENTATIONS.flatMap((value) => [[value, true] as const, [value, false] as const]))(
    'reads orientation %i, little endian %s',
    async (value, little) => {
      const header = await headerRead(jpeg(orientedExif(value, little), frame(0xc0, 64, 48)));
      expect(header.orientation).toBe(value);
      expect(header.diagnostics).toEqual([]);
      expect(header).toMatchObject({ width: 64, height: 48 });
    },
  );

  it.each([true, false])(
    'finds the EXIF after other segments, little endian %s',
    async (little) => {
      const bytes = jpeg(JFIF, XMP, ICC, COMMENT, orientedExif(6, little), frame(0xc0, 64, 48));
      expect((await headerRead(bytes)).orientation).toBe(6);
    },
  );

  it('finds the orientation after other tags of IFD0', async () => {
    const other: TiffEntry = { tag: 0x011a, type: 5, count: 1, value: [0, 0, 0, 0] };
    const bytes = jpeg(
      exifSegment(tiff({ little: false, entries: [other, other, orientationEntry(8, false)] })),
      frame(0xc0, 64, 48),
    );
    expect((await headerRead(bytes)).orientation).toBe(8);
  });

  it('uses the first EXIF block only', async () => {
    const bytes = jpeg(orientedExif(6, true), orientedExif(3, true), frame(0xc0, 64, 48));
    expect((await headerRead(bytes)).orientation).toBe(6);
  });

  it('does not read an EXIF block from another marker', async () => {
    for (const marker of [0xe0, 0xe2, 0xed, 0xfe]) {
      const bytes = jpeg(
        exifSegment(tiff({ little: true, entries: [orientationEntry(6, true)] }), marker),
        frame(0xc0, 64, 48),
      );
      expect(await headerRead(bytes)).toMatchObject({ orientation: 1, diagnostics: [] });
    }
  });

  it('does not read an EXIF block after the frame header', async () => {
    const bytes = jpeg(frame(0xc0, 64, 48), orientedExif(6, true));
    expect((await headerRead(bytes)).orientation).toBe(1);
  });

  it('skips an APP1 that is not EXIF', async () => {
    const short = segment(0xe1, [0x45, 0x78]);
    const bytes = jpeg(short, XMP, orientedExif(5, false), frame(0xc0, 64, 48));
    expect((await headerRead(bytes)).orientation).toBe(5);
  });

  it('gives 1 without a diagnostic when the tag is absent', async () => {
    const other: TiffEntry = { tag: 0x0100, type: 3, count: 1, value: [64, 0, 0, 0] };
    for (const entries of [[], [other]]) {
      const bytes = jpeg(exifSegment(tiff({ little: true, entries })), frame(0xc0, 64, 48));
      expect(await headerRead(bytes)).toMatchObject({ orientation: 1, diagnostics: [] });
    }
  });

  it('gives 1 without a diagnostic when there is no EXIF', async () => {
    expect(await headerRead(jpeg(JFIF, frame(0xc0, 48, 64)))).toMatchObject({
      orientation: 1,
      diagnostics: [],
    });
  });

  const unreadable: readonly [string, number[]][] = [
    ['a value of 0', tiff({ little: true, entries: [orientationEntry(0, true)] })],
    ['a value of 9', tiff({ little: true, entries: [orientationEntry(9, true)] })],
    ['a value of 65535', tiff({ little: false, entries: [orientationEntry(65_535, false)] })],
    ['the type LONG', tiff({ little: true, entries: [orientationEntry(6, true, 4)] })],
    ['the type BYTE', tiff({ little: false, entries: [orientationEntry(6, false, 1)] })],
    ['a count of 2', tiff({ little: true, entries: [orientationEntry(6, true, 3, 2)] })],
    ['a count of 0', tiff({ little: true, entries: [orientationEntry(6, true, 3, 0)] })],
    [
      'another byte order mark',
      tiff({ little: true, entries: [orientationEntry(6, true)], byteOrderMark: [0x58, 0x58] }),
    ],
    [
      'mixed byte order marks',
      tiff({ little: true, entries: [orientationEntry(6, true)], byteOrderMark: [0x49, 0x4d] }),
    ],
    [
      'the wrong magic number',
      tiff({ little: true, entries: [orientationEntry(6, true)], magic: 43 }),
    ],
    [
      'an IFD offset outside the segment',
      tiff({ little: true, entries: [orientationEntry(6, true)], ifdOffset: 5000 }),
    ],
    [
      'an IFD offset inside the header',
      tiff({ little: true, entries: [orientationEntry(6, true)], ifdOffset: 4 }),
    ],
    [
      'more entries than the segment holds',
      tiff({ little: false, entries: [orientationEntry(6, false)], claimedCount: 100 }),
    ],
    ['no room for the IFD', [0x49, 0x49, 42, 0, 8, 0, 0, 0]],
    ['a TIFF header cut short', [0x49, 0x49, 42, 0, 8]],
    ['nothing after Exif', []],
  ];

  it.each(unreadable)('gives 1 with a diagnostic for %s', async (_name, tiffBytes) => {
    const bytes = jpeg(exifSegment(tiffBytes), frame(0xc0, 64, 48));
    const header = await headerRead(bytes);
    expect(header.orientation).toBe(1);
    expect(header.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'photo-orientation-unreadable',
    ]);
    expect(header).toMatchObject({ width: 64, height: 48 });
  });

  it('keeps the first EXIF block even when it is unreadable', async () => {
    const broken = exifSegment(tiff({ little: true, entries: [orientationEntry(0, true)] }));
    const bytes = jpeg(broken, orientedExif(6, true), frame(0xc0, 64, 48));
    const header = await headerRead(bytes);
    expect(header.orientation).toBe(1);
    expect(header.diagnostics).toHaveLength(1);
  });
});

describe('JPEG that is not a usable photo', () => {
  it('rejects an end of image before a frame header', async () => {
    expect((await failureRead(jpeg(JFIF, EOI))).code).toBe('invalid-media');
  });

  it('rejects the start of a scan before a frame header', async () => {
    expect((await failureRead(jpeg(JFIF, SCAN, frame(0xc0, 64, 48)))).code).toBe('invalid-media');
  });

  it('rejects another start of image', async () => {
    expect((await failureRead(jpeg(SOI, frame(0xc0, 64, 48)))).code).toBe('invalid-media');
  });

  it('rejects a byte that is not a marker', async () => {
    expect((await failureRead(jpeg(JFIF, [0x12, 0x34], frame(0xc0, 64, 48)))).code).toBe(
      'invalid-media',
    );
  });

  it('rejects the marker 00', async () => {
    expect((await failureRead(jpeg([0xff, 0x00], frame(0xc0, 64, 48)))).code).toBe('invalid-media');
  });

  it.each([0, 1])('rejects a segment length of %i', async (length) => {
    const bytes = jpeg([0xff, 0xe0, ...be16(length), 0, 0, 0, 0], frame(0xc0, 64, 48));
    expect((await failureRead(bytes)).code).toBe('invalid-media');
  });

  it('rejects a segment that ends past the file', async () => {
    const bytes = jpeg([0xff, 0xe0, ...be16(500), 1, 2, 3]);
    expect((await failureRead(bytes)).code).toBe('invalid-media');
  });

  it('rejects a frame header whose segment ends past the file by one byte', async () => {
    const whole = jpeg(frame(0xc0, 64, 48));
    expect((await failureRead(whole.slice(0, -1))).code).toBe('invalid-media');
    expect(await headerRead(whole)).toMatchObject({ width: 64, height: 48 });
  });

  it('rejects a frame header that is too short', async () => {
    const bytes = jpeg(segment(0xc0, [8, 0, 1, 0]), EOI);
    expect((await failureRead(bytes)).code).toBe('invalid-media');
  });

  it('rejects a width of 0 as invalid and a height of 0 as unsupported', async () => {
    expect((await failureRead(jpeg(frame(0xc0, 0, 48)))).code).toBe('invalid-media');
    expect((await failureRead(jpeg(frame(0xc0, 64, 0)))).code).toBe('unsupported-media');
  });

  it('rejects a file that ends before any frame header', async () => {
    expect((await failureRead(jpeg(JFIF))).code).toBe('invalid-media');
    expect((await failureRead([0xff, 0xd8, 0xff])).code).toBe('invalid-media');
  });
});

describe('files that are neither JPEG nor PNG', () => {
  it.each([
    ['an empty file', []],
    ['one byte', [0xff]],
    ['an SOI alone', SOI],
    ['an SOI not followed by FF', [0xff, 0xd8, 0xe0, 0x00, 0x10]],
    ['a GIF', Array.from('GIF89a\x01\x00\x01\x00', (c) => c.charCodeAt(0))],
    ['a WebP', Array.from('RIFF\x00\x00\x00\x00WEBPVP8 ', (c) => c.charCodeAt(0))],
    ['text', Array.from('hello, this is not a picture', (c) => c.charCodeAt(0))],
    ['a PNG signature cut short', PNG_SIGNATURE.slice(0, 7)],
  ])('answers unsupported-media for %s', async (_name, bytes) => {
    expect((await failureRead(bytes)).code).toBe('unsupported-media');
  });

  it('reads nothing of an empty file', async () => {
    expect((await read([])).reads).toEqual([]);
  });
});

describe('PNG', () => {
  it('reads the size from the IHDR and gives orientation 1', async () => {
    expect(await headerRead(png(1920, 1080))).toEqual({
      mimeType: 'image/png',
      width: 1920,
      height: 1080,
      orientation: 1,
      diagnostics: [],
    });
    expect(await headerRead(png(70_000, 3))).toMatchObject({ width: 70_000, height: 3 });
    expect(await headerRead(png(1, 2 ** 31 - 1))).toMatchObject({ width: 1, height: 2 ** 31 - 1 });
  });

  it('does not read an eXIf chunk', async () => {
    const exif = [...be32(2), 0x65, 0x58, 0x49, 0x66, 0x00, 0x06, 0, 0, 0, 0];
    const bytes = [...png(40, 30).slice(0, 33), ...exif, ...png(40, 30).slice(33)];
    expect(await headerRead(bytes)).toMatchObject({ width: 40, height: 30, orientation: 1 });
  });

  it.each([
    ['a width of 0', png(0, 30)],
    ['a height of 0', png(40, 0)],
    ['a width of 2^31', png(2 ** 31, 30)],
    ['a height of 2^32 - 1', png(40, 2 ** 32 - 1)],
  ])('rejects %s as invalid-media', async (_name, bytes) => {
    expect((await failureRead(bytes)).code).toBe('invalid-media');
  });

  it('rejects an IHDR of another length or another type', async () => {
    const wrongLength = png(40, 30);
    wrongLength[11] = 12;
    expect((await failureRead(wrongLength)).code).toBe('invalid-media');
    const wrongType = png(40, 30);
    wrongType[12] = 0x69;
    expect((await failureRead(wrongType)).code).toBe('invalid-media');
  });

  it('rejects a PNG whose IHDR is cut short', async () => {
    expect((await failureRead(png(40, 30).slice(0, 32))).code).toBe('invalid-media');
    expect((await failureRead(PNG_SIGNATURE)).code).toBe('invalid-media');
  });
});

describe('caps', () => {
  it('reads a frame header whose last byte is the last scanned byte', async () => {
    const header = await headerRead(jpegWithFrameAt(PHOTO_SCAN_BYTES - 9, 800, 600));
    expect(header).toMatchObject({ width: 800, height: 600 });
  });

  it('gives unsupported-media for a frame header one byte past the scan cap', async () => {
    const failure = await failureRead(jpegWithFrameAt(PHOTO_SCAN_BYTES - 8, 800, 600));
    expect(failure.code).toBe('unsupported-media');
    expect(failure.message).toContain('cap');
  });

  it('gives unsupported-media for a frame header far past the scan cap without reading it', async () => {
    const { result, reads } = await read(jpegWithFrameAt(PHOTO_SCAN_BYTES + 200_000, 800, 600));
    expect(failureOf(result).code).toBe('unsupported-media');
    expect(Math.max(...reads.map(([, end]) => end))).toBeLessThanOrEqual(PHOTO_SCAN_BYTES);
  });

  it('walks 1024 segments including the frame header and not 1025', async () => {
    const markers = (count: number) => new Array<number>(count).fill(0).flatMap(() => [0xff, 0xd0]);
    const within = jpeg(markers(PHOTO_MAX_SEGMENTS - 1), frame(0xc0, 64, 48));
    expect(await headerRead(within)).toMatchObject({ width: 64, height: 48 });
    const past = jpeg(markers(PHOTO_MAX_SEGMENTS), frame(0xc0, 64, 48));
    const failure = await failureRead(past);
    expect(failure.code).toBe('unsupported-media');
    expect(failure.message).toContain(String(PHOTO_MAX_SEGMENTS));
  });

  it('does not count fill bytes as segments', async () => {
    const bytes = jpeg(new Array<number>(PHOTO_MAX_SEGMENTS * 2).fill(0xff), frame(0xc0, 64, 48));
    expect(await headerRead(bytes)).toMatchObject({ width: 64, height: 48 });
  });

  it('skips a large segment instead of reading it', async () => {
    const big = segment(0xe2, new Array<number>(60_000).fill(7));
    const { result, reads } = await read(jpeg(JFIF, big, frame(0xc0, 64, 48)));
    expect(headerOf(result)).toMatchObject({ width: 64, height: 48 });
    expect(reads.reduce((sum, [start, end]) => sum + end - start, 0)).toBeLessThan(10_000);
  });

  it('reads at most a block at a time from a large file with an early frame header', async () => {
    const bytes = new Uint8Array(5 * 1024 * 1024);
    bytes.set(jpeg(JFIF, orientedExif(3, true), frame(0xc0, 64, 48)));
    const { result, reads } = await read(bytes);
    expect(headerOf(result)).toMatchObject({ width: 64, height: 48, orientation: 3 });
    expect(reads.length).toBeGreaterThan(0);
  });
});

describe('truncation', () => {
  const little = jpeg(JFIF, XMP, orientedExif(6, true), COMMENT);
  const big = jpeg(JFIF, orientedExif(3, false));
  const cases: readonly (readonly [string, number[], number, number, number, number])[] = [
    [
      'a little endian JPEG',
      [...little, ...frame(0xc0, 300, 200), ...SCAN, ...EOI],
      300,
      200,
      6,
      little.length + 13,
    ],
    [
      'a big endian JPEG',
      [...big, ...frame(0xc2, 17, 400), ...SCAN, ...EOI],
      17,
      400,
      3,
      big.length + 13,
    ],
    [
      'a JPEG without EXIF',
      [...jpeg(JFIF, frame(0xc0, 5, 6)), ...EOI],
      5,
      6,
      1,
      jpeg(JFIF).length + 13,
    ],
    ['a PNG', png(300, 200), 300, 200, 1, 33],
  ];

  it.each(cases)(
    'gives a typed result for every prefix of %s',
    async (_name, bytes, width, height, orientation, headerEnd) => {
      for (let length = 0; length <= bytes.length; length += 1) {
        const { result } = await read(bytes.slice(0, length));
        if (length >= headerEnd) {
          expect(headerOf(result)).toMatchObject({ width, height, orientation });
        } else {
          expect(['invalid-media', 'unsupported-media']).toContain(failureOf(result).code);
        }
      }
    },
  );
});

describe('failing readers', () => {
  const file = jpeg(JFIF, orientedExif(6, true), frame(0xc0, 64, 48));

  it('answers aborted without reading when the signal has fired', async () => {
    const { reader, reads } = await openRecorded(file);
    const controller = new AbortController();
    controller.abort();
    const result = await readPhotoHeader(reader, { signal: controller.signal });
    expect(failureOf(result).code).toBe('aborted');
    expect(reads).toEqual([]);
  });

  it('answers aborted when the signal fires during a read', async () => {
    const { reader } = await openRecorded(file);
    const controller = new AbortController();
    const aborting: MediaReader = {
      size: reader.size,
      read(start, end, options) {
        controller.abort();
        return reader.read(start, end, options);
      },
      close: () => reader.close(),
    };
    const result = await readPhotoHeader(aborting, { signal: controller.signal });
    expect(failureOf(result).code).toBe('aborted');
  });

  it('carries a read failure whole', async () => {
    const failing: MediaReader = {
      size: file.length,
      read: () =>
        Promise.resolve({ ok: false, failure: { code: 'io-error', message: 'disk gone' } }),
      close: () => undefined,
    };
    const failure = failureOf(await readPhotoHeader(failing));
    expect(failure.code).toBe('read-failed');
    expect(failure.readFailure).toEqual({ code: 'io-error', message: 'disk gone' });
  });

  it('carries a read failure that comes after the first block', async () => {
    const { reader } = await openRecorded(jpegWithFrameAt(70_000, 64, 48));
    let calls = 0;
    const failing: MediaReader = {
      size: reader.size,
      read(start, end, options) {
        calls += 1;
        if (calls === 1) return reader.read(start, end, options);
        return Promise.resolve({ ok: false, failure: { code: 'changed', message: 'moved' } });
      },
      close: () => reader.close(),
    };
    const failure = failureOf(await readPhotoHeader(failing));
    expect(failure.code).toBe('read-failed');
    expect(failure.readFailure?.code).toBe('changed');
    expect(calls).toBe(2);
  });
});

describe('malformed input', () => {
  const bases: readonly number[][] = [
    jpeg(JFIF, XMP, orientedExif(6, true), COMMENT, frame(0xc0, 300, 200), SCAN, EOI),
    jpeg(ICC, orientedExif(3, false), [0xff, 0xff, 0xd3], frame(0xc2, 17, 400), SCAN, EOI),
    png(300, 200),
  ];

  function mutate(base: readonly number[], next: () => number): number[] {
    const bytes = [...base];
    const byte = () => Math.floor(next() * 256);
    const at = Math.floor(next() * (bytes.length + 1));
    switch (Math.floor(next() * 5)) {
      case 0:
        for (let flips = 1 + Math.floor(next() * 4); flips > 0 && bytes.length > 0; flips -= 1) {
          bytes[Math.floor(next() * bytes.length)] = byte();
        }
        return bytes;
      case 1:
        bytes.splice(at, 0, ...Array.from({ length: 1 + Math.floor(next() * 8) }, byte));
        return bytes;
      case 2:
        bytes.splice(at, 1 + Math.floor(next() * 12));
        return bytes;
      case 3:
        return bytes.slice(0, at);
      default:
        if (bytes.length > 0) bytes[Math.min(at, bytes.length - 1)] = next() < 0.5 ? 0xff : 0x00;
        return bytes;
    }
  }

  async function expectTyped(bytes: readonly number[]): Promise<void> {
    const { result } = await read(bytes);
    if (result.ok) {
      const { width, height, orientation, mimeType } = result.value;
      expect(Number.isInteger(width) && width >= 1).toBe(true);
      expect(Number.isInteger(height) && height >= 1).toBe(true);
      expect(ALL_ORIENTATIONS).toContain(orientation);
      expect(['image/jpeg', 'image/png']).toContain(mimeType);
    } else {
      expect(['invalid-media', 'unsupported-media']).toContain(result.failure.code);
    }
  }

  it('gives only typed results and bounded reads for 5000 seeded mutations of valid files', async () => {
    const next = mulberry32(20_261_206);
    for (let iteration = 0; iteration < 5000; iteration += 1) {
      const base = bases[Math.floor(next() * bases.length)]!;
      await expectTyped(mutate(base, next));
    }
  });

  it('gives only typed results and bounded reads for 2000 seeded random files', async () => {
    const next = mulberry32(7);
    for (let iteration = 0; iteration < 2000; iteration += 1) {
      const length = Math.floor(next() * 300);
      const random = Array.from({ length }, () => Math.floor(next() * 256));
      const prefix =
        iteration % 3 === 0 ? [0xff, 0xd8, 0xff] : iteration % 3 === 1 ? PNG_SIGNATURE : [];
      await expectTyped([...prefix, ...random]);
    }
  });
});
