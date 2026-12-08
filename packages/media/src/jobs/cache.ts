import type {
  AppPaths,
  AppStore,
  MediaAccess,
  PlatformFailureCode,
  StoredFile,
} from '@moviemaker/platform';

/** Provisional; Phase 9 stage 9.5 measures it on devices. */
export const THUMBNAIL_CACHE_BUDGET_BYTES = 512 * 1024 * 1024;

/** An eviction pass deletes until the total is at most this share of the budget. */
export const CACHE_EVICTION_TARGET_SHARE = 0.9;

/** The recency index is written at most this often while the cache is in use, and on `dispose`. */
export const CACHE_INDEX_WRITE_INTERVAL_MS = 30_000;

/** Flat, so every file of the area passes `checkStoreName` as one segment. */
export const CACHE_INDEX_NAME = 'index-lru1.json';

export const THUMBNAIL_SIDES = [96, 192, 384] as const;
export type ThumbnailSide = (typeof THUMBNAIL_SIDES)[number];

/** A tenth of a second. */
export const THUMBNAIL_TIME_BUCKET_MICROS = 100_000;

const ENTRY_PREFIX = 'thumb1-';
const FINGERPRINT_PATTERN = /^fp1-(0|[1-9][0-9]*)-[0-9a-f]{64}$/;
const FINGERPRINT_SIZE_PATTERN = /^fp1-([0-9]+)-/;
const JPEG_START = [0xff, 0xd8, 0xff] as const;
const JPEG_END = [0xff, 0xd9] as const;
/** The smallest well-formed JPEG: SOI, one segment with its length, and EOI. */
export const CACHE_ENTRY_MIN_BYTES = 8;
const INDEX_MAX_BYTES = 8 * 1024 * 1024;

export type CacheFailureCode = PlatformFailureCode | 'invalid-key' | 'invalid-entry' | 'disposed';

export interface CacheFailure {
  readonly code: CacheFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export type CacheResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: CacheFailure };

export interface ThumbnailKey {
  /** `fp1-<size>-<64 hex digits>`. */
  readonly fingerprint: string;
  readonly side: ThumbnailSide;
  /** Video only, in microseconds from the start of the file; the entry is for its tenth of a second. */
  readonly time?: number;
}

export interface CacheHit {
  /** Readable through `MediaAccess`. */
  readonly location: string;
  readonly size: number;
}

export interface CachePut {
  readonly location: string;
  readonly size: number;
  readonly evicted: number;
  /** A delete or the listing failed; the entry is stored all the same. */
  readonly evictionFailures: number;
  /** The area is still above the budget after the pass (the entry alone, or failed deletes). */
  readonly overBudget: boolean;
}

export interface CacheOptions {
  readonly signal?: AbortSignal;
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

function failure<T>(code: CacheFailureCode, message: string): CacheResult<T> {
  return { ok: false, failure: { code, message } };
}

function passThrough<T>(result: { readonly failure: CacheFailure }): CacheResult<T> {
  return { ok: false, failure: result.failure };
}

/** The flat store name of a thumbnail: one file per fingerprint, side, and tenth of a second. */
export function thumbnailEntryName(key: ThumbnailKey): CacheResult<string> {
  const { fingerprint, side, time } = key;
  if (typeof fingerprint !== 'string' || !FINGERPRINT_PATTERN.test(fingerprint)) {
    return failure('invalid-key', 'The fingerprint is not fp1-<size>-<64 hex digits>');
  }
  const size = Number(FINGERPRINT_SIZE_PATTERN.exec(fingerprint)?.[1]);
  if (!Number.isSafeInteger(size)) {
    return failure('invalid-key', 'The fingerprint names a size beyond a safe integer');
  }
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

type EntryState = { kind: 'whole'; size: number } | { kind: 'missing' } | { kind: 'corrupt' };

function readFailure(read: { readonly failure: CacheFailure }): CacheResult<EntryState> {
  const gone = read.failure.code === 'not-found' || read.failure.code === 'changed';
  return gone ? { ok: true, value: { kind: 'missing' } } : passThrough(read);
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

function parseIndex(text: string, now: number): Map<string, number> {
  const used = new Map<string, number>();
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return used;
    const { version, used: entries } = parsed as { version?: unknown; used?: unknown };
    if (version !== 1 || typeof entries !== 'object' || entries === null) return used;
    for (const [name, at] of Object.entries(entries)) {
      // A time after now comes from a skewed clock and would pin the entry.
      if (typeof at === 'number' && Number.isFinite(at) && at >= 0)
        used.set(name, Math.min(at, now));
    }
  } catch {
    return new Map();
  }
  return used;
}

async function readIndex(
  store: AppStore,
  access: MediaAccess,
  now: number,
): Promise<Map<string, number>> {
  const opened = await access.open(store.location(CACHE_INDEX_NAME));
  if (!opened.ok) return new Map();
  const reader = opened.value;
  try {
    if (reader.size === 0 || reader.size > INDEX_MAX_BYTES) return new Map();
    const read = await reader.read(0, reader.size);
    if (!read.ok) return new Map();
    return parseIndex(new TextDecoder().decode(read.value), now);
  } finally {
    reader.close();
  }
}

/** Lists the area and rebuilds recency from the index; the listing, not the index, says what exists. */
export async function openThumbnailCache(
  options: ThumbnailCacheOptions,
): Promise<CacheResult<ThumbnailCache>> {
  const budget = options.budgetBytes ?? THUMBNAIL_CACHE_BUDGET_BYTES;
  if (!Number.isSafeInteger(budget) || budget < 1) {
    throw new RangeError(`The cache budget must be a positive safe integer, not ${budget}`);
  }
  const now = options.now ?? (() => Date.now());
  const store = options.appPaths.store('cache');

  const listed = await store.list();
  let files: readonly StoredFile[] = [];
  if (listed.ok) files = listed.value;
  else if (listed.failure.code !== 'not-found') return passThrough(listed);

  const hasIndex = files.some((file) => file.name === CACHE_INDEX_NAME);
  const indexed = hasIndex ? await readIndex(store, options.access, now()) : new Map();
  const lastUsed = new Map<string, number>();
  for (const file of files) {
    if (file.name === CACHE_INDEX_NAME) continue;
    if (file.size === 0) {
      await store.delete(file.name);
      continue;
    }
    if (file.name.startsWith(ENTRY_PREFIX)) {
      const found = await inspectEntry(options.access, store.location(file.name));
      // An entry that cannot be checked now is left for `get` to judge.
      if (found.ok && found.value.kind === 'missing') continue;
      if (found.ok && found.value.kind === 'corrupt') {
        await store.delete(file.name);
        continue;
      }
    }
    const at = indexed.get(file.name);
    if (at !== undefined) lastUsed.set(file.name, at);
  }

  return {
    ok: true,
    value: createCache({ store, access: options.access, budget, now, lastUsed }),
  };
}

interface CacheState {
  readonly store: AppStore;
  readonly access: MediaAccess;
  readonly budget: number;
  readonly now: () => number;
  readonly lastUsed: Map<string, number>;
}

function createCache(state: CacheState): ThumbnailCache {
  const { store, access, budget, now, lastUsed } = state;
  const tails = new Map<string, Promise<unknown>>();
  const writing = new Map<string, number>();
  let lastReturned: string | undefined;
  let evictions: Promise<unknown> = Promise.resolve();
  let indexWrites: Promise<unknown> = Promise.resolve();
  let indexDirty = false;
  let lastIndexWriteAt = now();
  let disposing: Promise<void> | undefined;

  // Work on one name runs one after another, so two writers never share a name.
  function serialise<T>(name: string, task: () => Promise<T>): Promise<T> {
    const result = (tails.get(name) ?? Promise.resolve()).then(task);
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    tails.set(name, tail);
    void tail.then(() => {
      if (tails.get(name) === tail) tails.delete(name);
    });
    return result;
  }

  function writeIndex(): void {
    indexDirty = false;
    lastIndexWriteAt = now();
    const used: Record<string, number> = Object.create(null) as Record<string, number>;
    for (const [name, at] of lastUsed) used[name] = at;
    const bytes = new TextEncoder().encode(JSON.stringify({ version: 1, used }));
    indexWrites = indexWrites.then(async () => {
      const stored = await storeWhole(CACHE_INDEX_NAME, bytes);
      // The index is a hint: a failed write is retried at the next interval.
      if (!stored.ok) indexDirty = true;
    });
  }

  function noteUse(name: string): void {
    lastUsed.set(name, now());
    indexDirty = true;
    if (now() - lastIndexWriteAt >= CACHE_INDEX_WRITE_INTERVAL_MS) writeIndex();
  }

  async function storeWhole(
    name: string,
    bytes: Uint8Array,
    signal?: AbortSignal,
  ): Promise<CacheResult<StoredFile>> {
    const aborted = (): CacheResult<StoredFile> => failure('aborted', 'Aborted while storing');
    if (signal?.aborted) return aborted();
    const created = await store.create(name);
    if (!created.ok) return passThrough(created);
    const writer = created.value;
    const abortWriter = (): void => {
      void writer.abort();
    };
    signal?.addEventListener('abort', abortWriter, { once: true });
    try {
      if (signal?.aborted) {
        await writer.abort();
        return aborted();
      }
      const written = await writer.write(0, bytes);
      if (!written.ok) {
        await writer.abort();
        return passThrough(written);
      }
      if (signal?.aborted) {
        await writer.abort();
        return aborted();
      }
      const closed = await writer.close();
      if (!closed.ok) {
        await writer.abort();
        return passThrough(closed);
      }
      return { ok: true, value: closed.value };
    } catch (error) {
      if (signal?.aborted) return aborted();
      throw error;
    } finally {
      signal?.removeEventListener('abort', abortWriter);
    }
  }

  function protectedNames(): Set<string> {
    const names = new Set(writing.keys());
    if (lastReturned !== undefined) names.add(lastReturned);
    return names;
  }

  async function evictToBudget(): Promise<{ evicted: number; failures: number; over: boolean }> {
    const listed = await store.list();
    if (!listed.ok) return { evicted: 0, failures: 1, over: false };
    const entries = listed.value.filter((file) => file.name !== CACHE_INDEX_NAME);
    const listedNames = new Set(entries.map((entry) => entry.name));
    for (const name of [...lastUsed.keys()]) {
      if (!listedNames.has(name)) lastUsed.delete(name);
    }
    let total = entries.reduce((sum, entry) => sum + entry.size, 0);
    if (total <= budget) return { evicted: 0, failures: 0, over: false };

    const target = Math.floor(budget * CACHE_EVICTION_TARGET_SHARE);
    const keep = protectedNames();
    const usedAt = (entry: StoredFile): number => lastUsed.get(entry.name) ?? entry.modified;
    const candidates = entries
      .filter((entry) => !keep.has(entry.name))
      .sort((a, b) => usedAt(a) - usedAt(b) || (a.name < b.name ? -1 : 1));
    let evicted = 0;
    let failures = 0;
    for (const entry of candidates) {
      if (total <= target) break;
      const deleted = await serialise(entry.name, () => store.delete(entry.name));
      if (!deleted.ok) {
        failures += 1;
        continue;
      }
      lastUsed.delete(entry.name);
      total -= entry.size;
      evicted += 1;
    }
    return { evicted, failures, over: total > budget };
  }

  function evict(): Promise<{ evicted: number; failures: number; over: boolean }> {
    const pass = evictions.then(evictToBudget);
    evictions = pass.catch(() => undefined);
    return pass;
  }

  return {
    async get(key, options) {
      if (disposing) return failure('disposed', 'The cache is disposed');
      const named = thumbnailEntryName(key);
      if (!named.ok) return passThrough(named);
      if (options?.signal?.aborted) return failure('aborted', 'Aborted before the lookup');
      const name = named.value;
      const location = store.location(name);
      const found = await inspectEntry(access, location, options?.signal);
      if (!found.ok) return passThrough(found);
      if (found.value.kind === 'missing') {
        lastUsed.delete(name);
        return { ok: true, value: undefined };
      }
      if (found.value.kind === 'corrupt') {
        lastUsed.delete(name);
        await serialise(name, () => store.delete(name));
        return { ok: true, value: undefined };
      }
      lastReturned = name;
      noteUse(name);
      return { ok: true, value: { location, size: found.value.size } };
    },

    async put(key, bytes, options) {
      if (disposing) return failure('disposed', 'The cache is disposed');
      const named = thumbnailEntryName(key);
      if (!named.ok) return passThrough(named);
      if (bytes.length < CACHE_ENTRY_MIN_BYTES || !startsLikeJpeg(bytes) || !endsLikeJpeg(bytes)) {
        return failure('invalid-entry', 'The bytes are not a whole JPEG');
      }
      const name = named.value;
      const { signal } = options ?? {};
      writing.set(name, (writing.get(name) ?? 0) + 1);
      try {
        const stored = await serialise(name, () => storeWhole(name, bytes, signal));
        if (!stored.ok) return passThrough(stored);
        noteUse(name);
        const pass = await evict();
        return {
          ok: true,
          value: {
            location: store.location(name),
            size: stored.value.size,
            evicted: pass.evicted,
            evictionFailures: pass.failures,
            overBudget: pass.over,
          },
        };
      } finally {
        const left = (writing.get(name) ?? 1) - 1;
        if (left > 0) writing.set(name, left);
        else writing.delete(name);
      }
    },

    dispose() {
      disposing ??= (async () => {
        await Promise.all(tails.values());
        await evictions;
        if (indexDirty) writeIndex();
        await indexWrites;
      })();
      return disposing;
    },
  };
}
