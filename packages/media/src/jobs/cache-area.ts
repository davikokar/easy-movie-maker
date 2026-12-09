import type {
  AppPaths,
  AppStore,
  MediaAccess,
  PlatformFailureCode,
  PlatformResult,
  StoredFile,
  StoreWriter,
} from '@moviemaker/platform';

/** An eviction pass deletes until the total is at most this share of the budget. */
export const CACHE_EVICTION_TARGET_SHARE = 0.9;

/** The recency index is written at most this often while the cache is in use, and on `dispose`. */
export const CACHE_INDEX_WRITE_INTERVAL_MS = 30_000;

const INDEX_MAX_BYTES = 8 * 1024 * 1024;
const FINGERPRINT_PATTERN = /^fp1-(0|[1-9][0-9]*)-[0-9a-f]{64}$/;
const FINGERPRINT_SIZE_PATTERN = /^fp1-([0-9]+)-/;

export type CacheFailureCode = PlatformFailureCode | 'invalid-key' | 'invalid-entry' | 'disposed';

export interface CacheFailure {
  readonly code: CacheFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export type CacheResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: CacheFailure };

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
  /** The area is still above the budget after the pass (the entry alone, failed or refused deletes). */
  readonly overBudget: boolean;
}

export interface CacheOptions {
  readonly signal?: AbortSignal;
}

export type EntryState =
  { kind: 'whole'; size: number } | { kind: 'missing' } | { kind: 'corrupt' };

/** Runs `remove` unless something holds the entry; `undefined` means it was left in place. */
export type DeletionGuard = (
  name: string,
  remove: () => Promise<PlatformResult<undefined>>,
) => Promise<PlatformResult<undefined> | undefined>;

export function failure<T>(code: CacheFailureCode, message: string): CacheResult<T> {
  return { ok: false, failure: { code, message } };
}

export function passThrough<T>(result: { readonly failure: CacheFailure }): CacheResult<T> {
  return { ok: false, failure: result.failure };
}

/** A read that found the entry gone is a miss; any other failure is the caller's to see. */
export function readFailure(read: { readonly failure: CacheFailure }): CacheResult<EntryState> {
  const gone = read.failure.code === 'not-found' || read.failure.code === 'changed';
  return gone ? { ok: true, value: { kind: 'missing' } } : passThrough(read);
}

/** `fp1-<size>-<64 hex digits>`, the only form a store name may carry. */
export function checkFingerprint(fingerprint: unknown): CacheFailure | undefined {
  if (typeof fingerprint !== 'string' || !FINGERPRINT_PATTERN.test(fingerprint)) {
    return { code: 'invalid-key', message: 'The fingerprint is not fp1-<size>-<64 hex digits>' };
  }
  const size = Number(FINGERPRINT_SIZE_PATTERN.exec(fingerprint)?.[1]);
  if (!Number.isSafeInteger(size)) {
    return { code: 'invalid-key', message: 'The fingerprint names a size beyond a safe integer' };
  }
  return undefined;
}

export interface CacheAreaOptions {
  readonly appPaths: AppPaths;
  readonly access: MediaAccess;
  /** A safe integer of at least 1. */
  readonly budgetBytes: number;
  readonly now: () => number;
  /** The cache counts, checks, and evicts only the files of the `cache` store whose name starts so. */
  readonly prefix: string;
  /** Flat, outside every prefix. */
  readonly indexName: string;
  /** Judges a stored entry; a failure leaves it for a later lookup to judge. */
  readonly inspect: (location: string, signal?: AbortSignal) => Promise<CacheResult<EntryState>>;
  /** Wraps every delete; absent, a delete always runs. */
  readonly guardDelete?: DeletionGuard;
}

/** One entry being written: whole at `close`, absent after `abort` or any failure. */
export interface EntryWriter {
  /** A failure has aborted the writer already. */
  write(position: number, data: Uint8Array): Promise<CacheResult<undefined>>;
  /** Moves the entry under its name, then evicts least recently used entries over the budget. */
  close(): Promise<CacheResult<CachePut>>;
  /** Idempotent, and a no-op once `close` succeeded. */
  abort(): Promise<void>;
}

export interface CacheArea {
  /** `undefined` is a miss: absent, vanished, or judged corrupt (and then deleted unless held). */
  lookup(name: string, options?: CacheOptions): Promise<CacheResult<CacheHit | undefined>>;
  /** Waits for an earlier writer of the name; nothing is created when the signal is already aborted. */
  begin(name: string, options?: CacheOptions): Promise<CacheResult<EntryWriter>>;
  /** Writes the recency index if it changed; later calls fail `disposed`. Idempotent. */
  dispose(): Promise<void>;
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
  indexName: string,
  now: number,
): Promise<Map<string, number>> {
  const opened = await access.open(store.location(indexName));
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

function guardedDelete(
  store: AppStore,
  guard: DeletionGuard | undefined,
  name: string,
): Promise<PlatformResult<undefined> | undefined> {
  const remove = (): Promise<PlatformResult<undefined>> => store.delete(name);
  return guard ? guard(name, remove) : remove();
}

/** Lists the area and rebuilds recency from the index; the listing, not the index, says what exists. */
export async function openCacheArea(options: CacheAreaOptions): Promise<CacheResult<CacheArea>> {
  const { budgetBytes: budget, now, prefix, indexName, inspect, guardDelete } = options;
  if (!Number.isSafeInteger(budget) || budget < 1) {
    throw new RangeError(`The cache budget must be a positive safe integer, not ${budget}`);
  }
  const store = options.appPaths.store('cache');

  const listed = await store.list();
  let files: readonly StoredFile[] = [];
  if (listed.ok) files = listed.value;
  else if (listed.failure.code !== 'not-found') return passThrough(listed);

  const own = files.filter((file) => file.name.startsWith(prefix));
  const hasIndex = files.some((file) => file.name === indexName);
  const indexed = hasIndex ? await readIndex(store, options.access, indexName, now()) : new Map();
  const lastUsed = new Map<string, number>();
  for (const file of own) {
    if (file.size === 0) {
      await guardedDelete(store, guardDelete, file.name);
      continue;
    }
    const found = await inspect(store.location(file.name));
    // An entry that cannot be checked now is left for `lookup` to judge.
    if (found.ok && found.value.kind === 'missing') continue;
    if (found.ok && found.value.kind === 'corrupt') {
      await guardedDelete(store, guardDelete, file.name);
      continue;
    }
    const at = indexed.get(file.name);
    if (at !== undefined) lastUsed.set(file.name, at);
  }

  return { ok: true, value: createCacheArea(options, store, lastUsed) };
}

function createCacheArea(
  options: CacheAreaOptions,
  store: AppStore,
  lastUsed: Map<string, number>,
): CacheArea {
  const { budgetBytes: budget, now, prefix, indexName, inspect, guardDelete } = options;
  const tails = new Map<string, Promise<unknown>>();
  const writing = new Map<string, number>();
  let lastReturned: string | undefined;
  let evictions: Promise<unknown> = Promise.resolve();
  let indexWrites: Promise<unknown> = Promise.resolve();
  let indexDirty = false;
  let lastIndexWriteAt = now();
  let disposing: Promise<void> | undefined;

  // Work on one name runs one after another, so two writers never share a name.
  async function acquire(name: string): Promise<() => void> {
    const previous = tails.get(name) ?? Promise.resolve();
    let release: () => void = () => undefined;
    const mine = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => mine);
    tails.set(name, tail);
    void tail.then(() => {
      if (tails.get(name) === tail) tails.delete(name);
    });
    await previous;
    return release;
  }

  async function serialise<T>(name: string, task: () => Promise<T>): Promise<T> {
    const release = await acquire(name);
    try {
      return await task();
    } finally {
      release();
    }
  }

  function deleteEntry(name: string): Promise<PlatformResult<undefined> | undefined> {
    return serialise(name, () => guardedDelete(store, guardDelete, name));
  }

  function writeIndex(): void {
    indexDirty = false;
    lastIndexWriteAt = now();
    const used: Record<string, number> = Object.create(null) as Record<string, number>;
    for (const [name, at] of lastUsed) used[name] = at;
    const bytes = new TextEncoder().encode(JSON.stringify({ version: 1, used }));
    indexWrites = indexWrites.then(async () => {
      // The index is a hint: a failed write is retried at the next interval.
      if (!(await storeWhole(indexName, bytes))) indexDirty = true;
    });
  }

  function noteUse(name: string): void {
    lastUsed.set(name, now());
    indexDirty = true;
    if (now() - lastIndexWriteAt >= CACHE_INDEX_WRITE_INTERVAL_MS) writeIndex();
  }

  async function storeWhole(name: string, bytes: Uint8Array): Promise<boolean> {
    const created = await store.create(name);
    if (!created.ok) return false;
    const writer = created.value;
    const written = await writer.write(0, bytes);
    if (written.ok && (await writer.close()).ok) return true;
    await writer.abort();
    return false;
  }

  function protectedNames(): Set<string> {
    const names = new Set(writing.keys());
    if (lastReturned !== undefined) names.add(lastReturned);
    return names;
  }

  async function evictToBudget(): Promise<{ evicted: number; failures: number; over: boolean }> {
    const listed = await store.list();
    if (!listed.ok) return { evicted: 0, failures: 1, over: false };
    const entries = listed.value.filter((file) => file.name.startsWith(prefix));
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
      const deleted = await deleteEntry(entry.name);
      if (deleted === undefined) continue;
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

  function endWriting(name: string): void {
    const left = (writing.get(name) ?? 1) - 1;
    if (left > 0) writing.set(name, left);
    else writing.delete(name);
  }

  function createEntryWriter(
    name: string,
    writer: StoreWriter,
    release: () => void,
    signal: AbortSignal | undefined,
  ): EntryWriter {
    let done = false;
    const abortWriter = (): void => {
      void writer.abort();
    };
    signal?.addEventListener('abort', abortWriter, { once: true });

    const detach = (): void => {
      done = true;
      signal?.removeEventListener('abort', abortWriter);
      release();
    };
    const discard = async (): Promise<void> => {
      await writer.abort();
      detach();
      endWriting(name);
    };
    const aborted = <T>(): CacheResult<T> => failure('aborted', 'Aborted while storing');
    const finished = (): never => {
      throw new Error('The entry writer is finished');
    };

    return {
      async write(position, data) {
        if (done) return finished();
        if (signal?.aborted) {
          await discard();
          return aborted();
        }
        try {
          const written = await writer.write(position, data);
          if (!written.ok) {
            await discard();
            return passThrough(written);
          }
        } catch (error) {
          await discard();
          if (signal?.aborted) return aborted();
          throw error;
        }
        if (signal?.aborted) {
          await discard();
          return aborted();
        }
        return { ok: true, value: undefined };
      },

      async close() {
        if (done) return finished();
        if (signal?.aborted) {
          await discard();
          return aborted();
        }
        let closed: PlatformResult<StoredFile>;
        try {
          closed = await writer.close();
        } catch (error) {
          await discard();
          if (signal?.aborted) return aborted();
          throw error;
        }
        if (!closed.ok) {
          await discard();
          return passThrough(closed);
        }
        detach();
        noteUse(name);
        try {
          const pass = await evict();
          return {
            ok: true,
            value: {
              location: store.location(name),
              size: closed.value.size,
              evicted: pass.evicted,
              evictionFailures: pass.failures,
              overBudget: pass.over,
            },
          };
        } finally {
          endWriting(name);
        }
      },

      async abort() {
        if (done) return;
        await discard();
      },
    };
  }

  return {
    async lookup(name, lookupOptions) {
      if (disposing) return failure('disposed', 'The cache is disposed');
      const { signal } = lookupOptions ?? {};
      if (signal?.aborted) return failure('aborted', 'Aborted before the lookup');
      const location = store.location(name);
      const found = await inspect(location, signal);
      if (!found.ok) return passThrough(found);
      if (found.value.kind === 'missing') {
        lastUsed.delete(name);
        return { ok: true, value: undefined };
      }
      if (found.value.kind === 'corrupt') {
        lastUsed.delete(name);
        await deleteEntry(name);
        return { ok: true, value: undefined };
      }
      lastReturned = name;
      noteUse(name);
      return { ok: true, value: { location, size: found.value.size } };
    },

    async begin(name, beginOptions) {
      if (disposing) return failure('disposed', 'The cache is disposed');
      const { signal } = beginOptions ?? {};
      writing.set(name, (writing.get(name) ?? 0) + 1);
      const release = await acquire(name);
      if (signal?.aborted) {
        release();
        endWriting(name);
        return failure('aborted', 'Aborted while storing');
      }
      const created = await store.create(name);
      if (!created.ok) {
        release();
        endWriting(name);
        return passThrough(created);
      }
      return { ok: true, value: createEntryWriter(name, created.value, release, signal) };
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
