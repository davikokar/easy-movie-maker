import type { AppPaths, MediaAccess } from '@moviemaker/platform';

import {
  CACHE_EVICTION_TARGET_SHARE,
  CACHE_INDEX_WRITE_INTERVAL_MS,
  checkFingerprint,
  failure,
  openCacheArea,
  passThrough,
  readFailure,
} from './cache-area';
import type { CacheHit, CacheOptions, CachePut, CacheResult, EntryState } from './cache-area';

export { CACHE_EVICTION_TARGET_SHARE, CACHE_INDEX_WRITE_INTERVAL_MS };
export type {
  CacheFailure,
  CacheFailureCode,
  CacheHit,
  CacheOptions,
  CachePut,
  CacheResult,
} from './cache-area';

/** Provisional; Phase 9 stage 9.5 measures it on devices. */
export const THUMBNAIL_CACHE_BUDGET_BYTES = 512 * 1024 * 1024;

/** Flat, so every file of the area passes `checkStoreName` as one segment. */
export const CACHE_INDEX_NAME = 'index-lru1.json';

export const THUMBNAIL_SIDES = [96, 192, 384] as const;
export type ThumbnailSide = (typeof THUMBNAIL_SIDES)[number];

/** A tenth of a second. */
export const THUMBNAIL_TIME_BUCKET_MICROS = 100_000;

const ENTRY_PREFIX = 'thumb1-';
const JPEG_START = [0xff, 0xd8, 0xff] as const;
const JPEG_END = [0xff, 0xd9] as const;
/** The smallest well-formed JPEG: SOI, one segment with its length, and EOI. */
export const CACHE_ENTRY_MIN_BYTES = 8;

export interface ThumbnailKey {
  /** `fp1-<size>-<64 hex digits>`. */
  readonly fingerprint: string;
  readonly side: ThumbnailSide;
  /** Video only, in microseconds from the start of the file; the entry is for its tenth of a second. */
  readonly time?: number;
}

export interface ThumbnailCacheOptions {
  readonly appPaths: AppPaths;
  readonly access: MediaAccess;
  /** A safe integer of at least 1. */
  readonly budgetBytes?: number;
  readonly now?: () => number;
}

export interface ThumbnailCache {
  /** `undefined` is a miss: absent, vanished, or corrupt (a corrupt entry is deleted). */
  get(key: ThumbnailKey, options?: CacheOptions): Promise<CacheResult<CacheHit | undefined>>;
  /** Writes the JPEG whole or not at all, then evicts least recently used entries over the budget. */
  put(key: ThumbnailKey, bytes: Uint8Array, options?: CacheOptions): Promise<CacheResult<CachePut>>;
  /** Writes the recency index if it changed; later calls fail `disposed`. Idempotent. */
  dispose(): Promise<void>;
}

/** The flat store name of a thumbnail: one file per fingerprint, side, and tenth of a second. */
export function thumbnailEntryName(key: ThumbnailKey): CacheResult<string> {
  const { fingerprint, side, time } = key;
  const unfit = checkFingerprint(fingerprint);
  if (unfit) return { ok: false, failure: unfit };
  if (!THUMBNAIL_SIDES.includes(side)) {
    return failure('invalid-key', `The side ${String(side)} is not one of the sides`);
  }
  if (time === undefined) {
    return { ok: true, value: `${ENTRY_PREFIX}${fingerprint}-s${side}.jpg` };
  }
  if (!Number.isSafeInteger(time) || time < 0) {
    return failure('invalid-key', 'The time is not a non-negative safe integer');
  }
  const bucket = Math.floor(time / THUMBNAIL_TIME_BUCKET_MICROS);
  return { ok: true, value: `${ENTRY_PREFIX}${fingerprint}-s${side}-t${bucket}.jpg` };
}

function startsLikeJpeg(bytes: Uint8Array): boolean {
  return JPEG_START.every((value, index) => bytes[index] === value);
}

function endsLikeJpeg(bytes: Uint8Array): boolean {
  return JPEG_END.every((value, index) => bytes[bytes.length - JPEG_END.length + index] === value);
}

/** Reads the head and the tail of a stored entry: a cut file does not end with the JPEG end marker. */
async function inspectEntry(
  access: MediaAccess,
  location: string,
  signal?: AbortSignal,
): Promise<CacheResult<EntryState>> {
  const opened = await access.open(location, { signal });
  if (!opened.ok) {
    if (opened.failure.code === 'not-found') return { ok: true, value: { kind: 'missing' } };
    return passThrough(opened);
  }
  const reader = opened.value;
  try {
    const { size } = reader;
    if (size < CACHE_ENTRY_MIN_BYTES) return { ok: true, value: { kind: 'corrupt' } };
    const head = await reader.read(0, JPEG_START.length, { signal });
    if (!head.ok) return readFailure(head);
    const tail = await reader.read(size - JPEG_END.length, size, { signal });
    if (!tail.ok) return readFailure(tail);
    if (!startsLikeJpeg(head.value) || !endsLikeJpeg(tail.value)) {
      return { ok: true, value: { kind: 'corrupt' } };
    }
    return { ok: true, value: { kind: 'whole', size } };
  } finally {
    reader.close();
  }
}

/** Counts and evicts only `thumb1-` files; any other file of the `cache` store is left alone. */
export async function openThumbnailCache(
  options: ThumbnailCacheOptions,
): Promise<CacheResult<ThumbnailCache>> {
  const { access } = options;
  const opened = await openCacheArea({
    appPaths: options.appPaths,
    access,
    budgetBytes: options.budgetBytes ?? THUMBNAIL_CACHE_BUDGET_BYTES,
    now: options.now ?? (() => Date.now()),
    prefix: ENTRY_PREFIX,
    indexName: CACHE_INDEX_NAME,
    inspect: (location, signal) => inspectEntry(access, location, signal),
  });
  if (!opened.ok) return passThrough(opened);
  const area = opened.value;

  return {
    ok: true,
    value: {
      async get(key, getOptions) {
        const named = thumbnailEntryName(key);
        if (!named.ok) return passThrough(named);
        return area.lookup(named.value, getOptions);
      },

      async put(key, bytes, putOptions) {
        const named = thumbnailEntryName(key);
        if (!named.ok) return passThrough(named);
        if (
          bytes.length < CACHE_ENTRY_MIN_BYTES ||
          !startsLikeJpeg(bytes) ||
          !endsLikeJpeg(bytes)
        ) {
          return failure('invalid-entry', 'The bytes are not a whole JPEG');
        }
        const began = await area.begin(named.value, putOptions);
        if (!began.ok) return passThrough(began);
        const written = await began.value.write(0, bytes);
        if (!written.ok) return passThrough(written);
        return began.value.close();
      },

      dispose: () => area.dispose(),
    },
  };
}
