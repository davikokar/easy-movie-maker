import type { AppPaths, MediaAccess } from '@moviemaker/platform';

import {
  PCM1_BYTES_PER_FRAME,
  PCM1_HEADER_BYTES,
  parsePcm1Header,
} from '../prepared-audio/pcm-format';
import { checkFingerprint, openCacheArea, passThrough, readFailure } from './cache-area';
import type { CacheHit, CacheOptions, CacheResult, EntryState, EntryWriter } from './cache-area';
import { defaultLockManager, holdSharedLock, runIfUnlocked } from './locks';
import type { LockManagerLike, LockManagerProvider } from './locks';

/** Provisional (2 GiB); Phase 9 stage 9.5 measures it on devices. */
export const PREPARED_AUDIO_CACHE_BUDGET_BYTES = 2_147_483_648;

/** Flat, outside every entry prefix. */
export const PREPARED_AUDIO_INDEX_NAME = 'index-pcm1.json';

const ENTRY_PREFIX = 'pcm1-';
const ENTRY_SUFFIX = '.pcm';
const LOCK_PREFIX = 'moviemaker-pcm1-';

export interface PreparedAudioHit extends CacheHit {
  /** Stereo frames at 48 kHz, from the file's size. */
  readonly frames: number;
}

export interface PreparedAudioCacheOptions {
  readonly appPaths: AppPaths;
  readonly access: MediaAccess;
  /** A safe integer of at least 1. */
  readonly budgetBytes?: number;
  readonly now?: () => number;
  /** Where a held entry is told from a free one; `navigator.locks` when absent. Without one, nothing is evicted or deleted. */
  readonly locks?: LockManagerProvider;
}

export interface PreparedAudioCache {
  /** `undefined` is a miss: absent, vanished, or invalid (an invalid entry is deleted unless a reader holds it). */
  get(
    fingerprint: string,
    options?: CacheOptions,
  ): Promise<CacheResult<PreparedAudioHit | undefined>>;
  /** The writer's `close` moves the file under its name whole, then evicts least recently used entries over the budget. */
  begin(fingerprint: string, options?: CacheOptions): Promise<CacheResult<EntryWriter>>;
  /** Writes the recency index if it changed; later calls fail `disposed`. Idempotent. */
  dispose(): Promise<void>;
}

export interface PreparedAudioReadLock {
  /** Idempotent. */
  release(): void;
}

/** The flat store name of a track's prepared file: one per fingerprint, whatever the location. */
export function preparedAudioEntryName(fingerprint: string): CacheResult<string> {
  const unfit = checkFingerprint(fingerprint);
  if (unfit) return { ok: false, failure: unfit };
  return { ok: true, value: `${ENTRY_PREFIX}${fingerprint}${ENTRY_SUFFIX}` };
}

/** The Web Lock a reader holds shared, and eviction takes exclusively; `fingerprint` is one that named an entry. */
export function preparedAudioLockName(fingerprint: string): string {
  return `${LOCK_PREFIX}${fingerprint}`;
}

/** Holds the shared lock of `fingerprint`'s entry; where there is no lock manager, or the request fails or is aborted, it holds nothing. */
export async function acquirePreparedAudioReadLock(
  locks: LockManagerLike | undefined,
  fingerprint: string,
  signal?: AbortSignal,
): Promise<PreparedAudioReadLock> {
  const hold = await holdSharedLock(locks, preparedAudioLockName(fingerprint), signal);
  return { release: () => hold?.release() };
}

function lockNameOfEntry(entryName: string): string {
  const stem = entryName.endsWith(ENTRY_SUFFIX)
    ? entryName.slice(0, -ENTRY_SUFFIX.length)
    : entryName;
  return preparedAudioLockName(stem.slice(ENTRY_PREFIX.length));
}

/** Reads the header of a stored entry and checks it against the file's size. */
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
    if (size < PCM1_HEADER_BYTES) return { ok: true, value: { kind: 'corrupt' } };
    const head = await reader.read(0, PCM1_HEADER_BYTES, { signal });
    if (!head.ok) return readFailure(head);
    if (!parsePcm1Header(head.value, size).ok) return { ok: true, value: { kind: 'corrupt' } };
    return { ok: true, value: { kind: 'whole', size } };
  } finally {
    reader.close();
  }
}

/** Counts and evicts only `pcm1-` files, and never one a reader holds. */
export async function openPreparedAudioCache(
  options: PreparedAudioCacheOptions,
): Promise<CacheResult<PreparedAudioCache>> {
  const { access } = options;
  const locks = options.locks ?? defaultLockManager;
  const opened = await openCacheArea({
    appPaths: options.appPaths,
    access,
    budgetBytes: options.budgetBytes ?? PREPARED_AUDIO_CACHE_BUDGET_BYTES,
    now: options.now ?? (() => Date.now()),
    prefix: ENTRY_PREFIX,
    indexName: PREPARED_AUDIO_INDEX_NAME,
    inspect: (location, signal) => inspectEntry(access, location, signal),
    guardDelete: (name, remove) => runIfUnlocked(locks(), lockNameOfEntry(name), remove),
  });
  if (!opened.ok) return passThrough(opened);
  const area = opened.value;

  return {
    ok: true,
    value: {
      async get(fingerprint, getOptions) {
        const named = preparedAudioEntryName(fingerprint);
        if (!named.ok) return passThrough(named);
        const found = await area.lookup(named.value, getOptions);
        if (!found.ok) return passThrough(found);
        if (found.value === undefined) return { ok: true, value: undefined };
        const { location, size } = found.value;
        return {
          ok: true,
          value: { location, size, frames: (size - PCM1_HEADER_BYTES) / PCM1_BYTES_PER_FRAME },
        };
      },

      async begin(fingerprint, beginOptions) {
        const named = preparedAudioEntryName(fingerprint);
        if (!named.ok) return passThrough(named);
        return area.begin(named.value, beginOptions);
      },

      dispose: () => area.dispose(),
    },
  };
}
