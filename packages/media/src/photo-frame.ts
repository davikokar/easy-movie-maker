import type { MediaReader } from '@moviemaker/platform';

import { FRAME_SOURCE_TUNING } from './frame-tuning';
import type { FrameSourceTuning } from './frame-tuning';
import { readPhotoHeader } from './photo-header';
import { fromPlatformFailure, mediaFailed, mediaOk } from './result';
import type { MediaFailure, MediaFailureCode, MediaResult } from './result';

/** No read of the whole file is longer than this. */
export const PHOTO_READ_CHUNK_BYTES = 8 * 1_048_576;

export type PhotoDecodeFailureCode =
  | MediaFailureCode
  /** Above `photoMaxBytes` or `photoMaxPixels`; nothing beyond the header was read. */
  | 'photo-too-large'
  /** The decoded size is not the header's size once oriented. */
  | 'photo-orientation-mismatch';

export interface PhotoDecodeFailure extends Omit<MediaFailure, 'code'> {
  readonly code: PhotoDecodeFailureCode;
}

/** The bitmap is upright and the caller closes it. */
export type PhotoDecodeResult =
  | { readonly ok: true; readonly value: ImageBitmap }
  | { readonly ok: false; readonly failure: PhotoDecodeFailure };

/** `createImageBitmap` over a blob; a seam so that Node tests need no browser. */
export type DecodeImage = (blob: Blob, options: ImageBitmapOptions) => Promise<ImageBitmap>;

export interface PhotoDecodeOptions {
  /** The longer side of the result never exceeds it. */
  readonly maxSize: number;
  readonly signal?: AbortSignal;
  readonly tuning?: Pick<FrameSourceTuning, 'photoMaxBytes' | 'photoMaxPixels'>;
  /** Defaults to the global `createImageBitmap`; without one the photo is `unsupported-media`. */
  readonly decodeImage?: DecodeImage;
  /** Tests only; defaults to `PHOTO_READ_CHUNK_BYTES`. */
  readonly chunkBytes?: number;
}

export interface PhotoSize {
  readonly width: number;
  readonly height: number;
}

export interface FittedPhotoSize extends PhotoSize {
  /** Whether the oriented size had to shrink to fit `maxSize`. */
  readonly resized: boolean;
}

/** The oriented size, shrunk like the engine's clamp (longer side exactly `maxSize`, never enlarged). */
export function fitPhotoSize(
  width: number,
  height: number,
  orientation: number,
  maxSize: number,
): FittedPhotoSize {
  const swapped = orientation >= 5 && orientation <= 8;
  const orientedWidth = swapped ? height : width;
  const orientedHeight = swapped ? width : height;
  const longer = Math.max(orientedWidth, orientedHeight);
  if (longer <= maxSize) return { width: orientedWidth, height: orientedHeight, resized: false };

  const scaled = (side: number) => Math.max(1, Math.round((side * maxSize) / longer));
  return orientedWidth >= orientedHeight
    ? { width: maxSize, height: scaled(orientedHeight), resized: true }
    : { width: scaled(orientedWidth), height: maxSize, resized: true };
}

function failed(code: PhotoDecodeFailureCode, message: string): PhotoDecodeResult {
  return { ok: false, failure: { code, message } };
}

function aborted(message: string): PhotoDecodeResult {
  return failed('aborted', message);
}

function globalDecodeImage(): DecodeImage | undefined {
  if (typeof createImageBitmap !== 'function') return undefined;
  return (blob, options) => createImageBitmap(blob, options);
}

async function readWholeFile(
  reader: MediaReader,
  chunkBytes: number,
  signal: AbortSignal | undefined,
): Promise<MediaResult<Uint8Array<ArrayBuffer>>> {
  const bytes = new Uint8Array(reader.size);
  for (let start = 0; start < reader.size; start += chunkBytes) {
    if (signal?.aborted) return mediaFailed('aborted', 'Aborted while reading the photo');
    const end = Math.min(reader.size, start + chunkBytes);
    const read = await reader.read(start, end, { signal });
    if (!read.ok) return fromPlatformFailure(read.failure);
    bytes.set(read.value, start);
  }
  return mediaOk(bytes);
}

function closeQuietly(bitmap: ImageBitmap): void {
  try {
    bitmap.close();
  } catch {
    // Closing an already closed bitmap is harmless.
  }
}

/**
 * Reads a JPEG or PNG whole (within the caps) and decodes it upright, no larger than `maxSize`.
 * Closes `reader` once the file is read, before decoding. Expected outcomes are results, not throws.
 */
export async function decodePhoto(
  reader: MediaReader,
  options: PhotoDecodeOptions,
): Promise<PhotoDecodeResult> {
  const { maxSize, signal } = options;
  const { photoMaxBytes, photoMaxPixels } = options.tuning ?? FRAME_SOURCE_TUNING;

  const header = await readPhotoHeader(reader, { signal });
  if (!header.ok) return { ok: false, failure: header.failure };
  const { width, height, orientation, mimeType } = header.value;

  if (reader.size > photoMaxBytes) {
    return failed(
      'photo-too-large',
      `The file is ${reader.size} bytes, above the cap of ${photoMaxBytes}`,
    );
  }
  if (width * height > photoMaxPixels) {
    return failed(
      'photo-too-large',
      `The picture is ${width} by ${height} pixels, above the cap of ${photoMaxPixels}`,
    );
  }

  const decodeImage = options.decodeImage ?? globalDecodeImage();
  if (!decodeImage) return failed('unsupported-media', 'No createImageBitmap to decode with');

  const whole = await readWholeFile(reader, options.chunkBytes ?? PHOTO_READ_CHUNK_BYTES, signal);
  reader.close();
  if (!whole.ok) return { ok: false, failure: whole.failure };
  if (signal?.aborted) return aborted('Aborted before decoding the photo');

  const target = fitPhotoSize(width, height, orientation, maxSize);
  const imageOptions: ImageBitmapOptions = {
    imageOrientation: 'from-image',
    premultiplyAlpha: 'none',
    ...(target.resized
      ? { resizeWidth: target.width, resizeHeight: target.height, resizeQuality: 'high' as const }
      : {}),
  };

  let bitmap: ImageBitmap;
  try {
    bitmap = await decodeImage(new Blob([whole.value], { type: mimeType }), imageOptions);
  } catch (error) {
    if (signal?.aborted) return aborted('Aborted while decoding the photo');
    const reason = error instanceof Error ? error.message : String(error);
    return failed('invalid-media', `The photo could not be decoded: ${reason}`);
  }

  if (signal?.aborted) {
    closeQuietly(bitmap);
    return aborted('Aborted while decoding the photo');
  }
  if (bitmap.width !== target.width || bitmap.height !== target.height) {
    const got = `${bitmap.width} by ${bitmap.height}`;
    closeQuietly(bitmap);
    return failed(
      'photo-orientation-mismatch',
      `The decoded photo is ${got}, not ${target.width} by ${target.height}`,
    );
  }
  return { ok: true, value: bitmap };
}
