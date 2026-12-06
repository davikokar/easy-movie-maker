import type { PhotoMetadata } from '@moviemaker/core';
import type { AbortOptions, MediaReader } from '@moviemaker/platform';

import { fromPlatformFailure, mediaFailed, mediaOk } from './result';
import type { MediaResult, ProbeDiagnostic } from './result';

/** No read is longer than this. */
export const PHOTO_READ_BLOCK_BYTES = 65_536;
/** No byte at or past this offset is read. */
export const PHOTO_SCAN_BYTES = 1_048_576;
/** Markers walked before the frame header; the frame header's own marker counts. */
export const PHOTO_MAX_SEGMENTS = 1_024;

const READ_AHEAD_BYTES = 4_096;
const MAX_PNG_SIDE = 2 ** 31 - 1;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const EXIF_PREFIX = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];
const IHDR = [0x49, 0x48, 0x44, 0x52];
const ORIENTATION_TAG = 0x0112;
const TIFF_TYPE_SHORT = 3;
const TIFF_ENTRY_BYTES = 12;

export type PhotoFormat = 'jpeg' | 'png';

export interface PhotoHeader {
  readonly mimeType: 'image/jpeg' | 'image/png';
  /** Coded size, before the orientation. */
  readonly width: number;
  readonly height: number;
  /** EXIF orientation; 1 when absent or unreadable. */
  readonly orientation: PhotoMetadata['orientation'];
  readonly diagnostics: readonly ProbeDiagnostic[];
}

type Stop = MediaResult<never>;

function startsWith(bytes: Uint8Array, prefix: readonly number[], at = 0): boolean {
  return prefix.every((value, index) => bytes[at + index] === value);
}

function u16(bytes: Uint8Array, at: number, littleEndian: boolean): number {
  const first = bytes[at]!;
  const second = bytes[at + 1]!;
  return littleEndian ? first | (second << 8) : (first << 8) | second;
}

function u32(bytes: Uint8Array, at: number, littleEndian: boolean): number {
  const low = u16(bytes, littleEndian ? at : at + 2, littleEndian);
  const high = u16(bytes, littleEndian ? at + 2 : at, littleEndian);
  return high * 65_536 + low;
}

/** `head` is the first `min(size, 8)` bytes of a file. */
export function photoFormatOf(head: Uint8Array): PhotoFormat | undefined {
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return 'jpeg';
  if (head.length >= 8 && startsWith(head, PNG_SIGNATURE)) return 'png';
  return undefined;
}

/** Bytes by offset through bounded reads that never overlap; offsets only move forward. */
function createWindow(reader: MediaReader, options: AbortOptions | undefined) {
  let windowStart = 0;
  let held = new Uint8Array(0);

  async function take(start: number, length: number): Promise<Uint8Array | Stop> {
    const end = start + length;
    if (end > reader.size) {
      return mediaFailed(
        'invalid-media',
        `The file ends at byte ${reader.size}, inside a header that reaches byte ${end}`,
      );
    }
    if (end > PHOTO_SCAN_BYTES) {
      return mediaFailed(
        'unsupported-media',
        `The header reaches byte ${end}, past the cap of ${PHOTO_SCAN_BYTES} scanned bytes`,
      );
    }

    const windowEnd = windowStart + held.length;
    if (start >= windowStart && end <= windowEnd) {
      return held.subarray(start - windowStart, end - windowStart);
    }

    const kept =
      start >= windowStart && start <= windowEnd ? held.subarray(start - windowStart) : undefined;
    const readStart = start + (kept?.length ?? 0);
    const readEnd = Math.min(
      reader.size,
      PHOTO_SCAN_BYTES,
      readStart + Math.min(PHOTO_READ_BLOCK_BYTES, Math.max(end - readStart, READ_AHEAD_BYTES)),
    );
    if (options?.signal?.aborted) return mediaFailed('aborted', 'Aborted while reading the header');
    const read = await reader.read(readStart, readEnd, options);
    if (!read.ok) return fromPlatformFailure(read.failure);

    const next = new Uint8Array((kept?.length ?? 0) + read.value.length);
    if (kept) next.set(kept);
    next.set(read.value, kept?.length ?? 0);
    windowStart = start;
    held = next;
    return held.subarray(0, length);
  }

  return { take };
}

type ByteWindow = ReturnType<typeof createWindow>;

function stopped(value: Uint8Array | Stop): value is Stop {
  return !ArrayBuffer.isView(value);
}

/** The IFD0 orientation of an APP1 body that starts with `Exif\0\0`. */
function exifOrientation(body: Uint8Array): PhotoMetadata['orientation'] | 'unreadable' {
  const tiff = body.subarray(EXIF_PREFIX.length);
  if (tiff.length < 8) return 'unreadable';
  const littleEndian = tiff[0] === 0x49 && tiff[1] === 0x49;
  const bigEndian = tiff[0] === 0x4d && tiff[1] === 0x4d;
  if (!littleEndian && !bigEndian) return 'unreadable';
  if (u16(tiff, 2, littleEndian) !== 42) return 'unreadable';

  const ifd = u32(tiff, 4, littleEndian);
  if (ifd < 8 || ifd + 2 > tiff.length) return 'unreadable';
  const count = u16(tiff, ifd, littleEndian);
  if (ifd + 2 + count * TIFF_ENTRY_BYTES > tiff.length) return 'unreadable';

  for (let index = 0; index < count; index += 1) {
    const entry = ifd + 2 + index * TIFF_ENTRY_BYTES;
    if (u16(tiff, entry, littleEndian) !== ORIENTATION_TAG) continue;
    if (u16(tiff, entry + 2, littleEndian) !== TIFF_TYPE_SHORT) return 'unreadable';
    if (u32(tiff, entry + 4, littleEndian) !== 1) return 'unreadable';
    const value = u16(tiff, entry + 8, littleEndian);
    return value >= 1 && value <= 8 ? (value as PhotoMetadata['orientation']) : 'unreadable';
  }
  return 1;
}

function isStandalone(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

// SOF0 to SOF15 without DHT (C4), JPG (C8), and DAC (CC).
function isFrameHeader(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
}

async function readJpegHeader(source: ByteWindow, size: number): Promise<MediaResult<PhotoHeader>> {
  const diagnostics: ProbeDiagnostic[] = [];
  let orientation: PhotoMetadata['orientation'] = 1;
  let exifSeen = false;
  let position = 2;

  for (let segments = 0; segments < PHOTO_MAX_SEGMENTS; segments += 1) {
    let lead = await source.take(position, 2);
    if (stopped(lead)) return lead;
    if (lead[0] !== 0xff) {
      return mediaFailed('invalid-media', `Expected a marker at byte ${position}`);
    }
    while (lead[1] === 0xff) {
      position += 1;
      lead = await source.take(position, 2);
      if (stopped(lead)) return lead;
    }

    const marker = lead[1]!;
    const markerEnd = position + 2;
    if (isStandalone(marker)) {
      position = markerEnd;
      continue;
    }
    if (marker === 0x00 || marker === 0xd8 || marker === 0xd9 || marker === 0xda) {
      return mediaFailed(
        'invalid-media',
        `Marker ${marker.toString(16)} at byte ${position} comes before any frame header`,
      );
    }

    const lengthBytes = await source.take(markerEnd, 2);
    if (stopped(lengthBytes)) return lengthBytes;
    const length = u16(lengthBytes, 0, false);
    if (length < 2)
      return mediaFailed('invalid-media', `Segment at byte ${position} has length ${length}`);
    const segmentEnd = markerEnd + length;
    if (segmentEnd > size) {
      return mediaFailed('invalid-media', `Segment at byte ${position} ends past the file`);
    }

    if (isFrameHeader(marker)) {
      if (length < 8)
        return mediaFailed('invalid-media', `Frame header at byte ${position} is too short`);
      const body = await source.take(markerEnd + 2, 5);
      if (stopped(body)) return body;
      const height = u16(body, 1, false);
      const width = u16(body, 3, false);
      if (height === 0) {
        return mediaFailed('unsupported-media', 'The frame header gives a height of 0');
      }
      if (width === 0) return mediaFailed('invalid-media', 'The frame header gives a width of 0');
      return mediaOk({ mimeType: 'image/jpeg', width, height, orientation, diagnostics });
    }

    if (marker === 0xe1 && !exifSeen && length - 2 >= EXIF_PREFIX.length) {
      const prefix = await source.take(markerEnd + 2, EXIF_PREFIX.length);
      if (stopped(prefix)) return prefix;
      if (startsWith(prefix, EXIF_PREFIX)) {
        exifSeen = true;
        const body = await source.take(markerEnd + 2, length - 2);
        if (stopped(body)) return body;
        const found = exifOrientation(body);
        if (found === 'unreadable') {
          diagnostics.push({
            code: 'photo-orientation-unreadable',
            message: 'The EXIF block has no readable orientation from 1 to 8',
          });
        } else {
          orientation = found;
        }
      }
    }
    position = segmentEnd;
  }

  return mediaFailed(
    'unsupported-media',
    `No frame header within the first ${PHOTO_MAX_SEGMENTS} segments`,
  );
}

async function readPngHeader(source: ByteWindow): Promise<MediaResult<PhotoHeader>> {
  const bytes = await source.take(0, 33);
  if (stopped(bytes)) return bytes;
  if (u32(bytes, 8, false) !== 13 || !startsWith(bytes, IHDR, 12)) {
    return mediaFailed('invalid-media', 'The first chunk is not a 13-byte IHDR');
  }
  const width = u32(bytes, 16, false);
  const height = u32(bytes, 20, false);
  if (width < 1 || width > MAX_PNG_SIDE || height < 1 || height > MAX_PNG_SIDE) {
    return mediaFailed('invalid-media', `The IHDR gives a size of ${width} by ${height}`);
  }
  return mediaOk({ mimeType: 'image/png', width, height, orientation: 1, diagnostics: [] });
}

/** Reads a JPEG's or PNG's size and EXIF orientation by bounded range reads; never throws for bad input. */
export async function readPhotoHeader(
  reader: MediaReader,
  options?: AbortOptions,
): Promise<MediaResult<PhotoHeader>> {
  if (options?.signal?.aborted) return mediaFailed('aborted', 'Aborted before reading the header');
  if (reader.size === 0) return mediaFailed('unsupported-media', 'The file is empty');

  const source = createWindow(reader, options);
  const head = await source.take(0, Math.min(reader.size, 8));
  if (stopped(head)) return head;

  const format = photoFormatOf(head);
  if (format === 'jpeg') return readJpegHeader(source, reader.size);
  if (format === 'png') return readPngHeader(source);
  return mediaFailed('unsupported-media', 'Neither a JPEG nor a PNG signature');
}
