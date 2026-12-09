import { afterEach, describe, expect, it, vi } from 'vitest';

import { checkStoreName } from '@moviemaker/platform';
import type { PlatformFailureCode } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import { encodePcm1Header, encodePcm1Samples } from '../prepared-audio/pcm-format';
import { defaultLockManager } from './locks';
import type { LockManagerLike } from './locks';
import {
  PREPARED_AUDIO_CACHE_BUDGET_BYTES,
  PREPARED_AUDIO_INDEX_NAME,
  acquirePreparedAudioReadLock,
  openPreparedAudioCache,
  preparedAudioEntryName,
  preparedAudioLockName,
} from './prepared-audio-cache';
import type { PreparedAudioCache, PreparedAudioCacheOptions } from './prepared-audio-cache';
import type { CachePut, CacheResult } from './cache-area';

const AREA_PREFIX = 'memory:app/cache/';
const FRAMES = 25;
/** A file of FRAMES frames: 32 header bytes and 8 bytes a frame. */
const FILE_BYTES = 32 + FRAMES * 8;

function fp(n: number): string {
  return `fp1-${1000 + n}-${n.toString(16).padStart(64, '0')}`;
}

function entryOf(n: number): string {
  const named = preparedAudioEntryName(fp(n));
  if (!named.ok) throw new Error(named.failure.message);
  return named.value;
}

/** A whole prepared file of `frames` frames whose left samples count up from `fill`. */
function pcmFile(frames: number, fill = 0): Uint8Array {
  const left = Float32Array.from({ length: frames }, (_, i) => (fill + i) / 1000);
  const right = left.map((value) => -value);
  const file = new Uint8Array(32 + frames * 8);
  file.set(encodePcm1Header(frames));
  file.set(encodePcm1Samples(left, right), 32);
  return file;
}

function areaNames(platform: FakePlatform): string[] {
  return [...platform.memory.files.keys()]
    .filter((location) => location.startsWith(AREA_PREFIX))
    .map((location) => location.slice(AREA_PREFIX.length))
    .sort();
}

function entryNames(platform: FakePlatform): string[] {
  return areaNames(platform).filter((name) => name.startsWith('pcm1-'));
}

function seed(platform: FakePlatform, name: string, bytes: Uint8Array, modified: number): void {
  platform.memory.files.set(AREA_PREFIX + name, {
    bytes: bytes.slice() as Uint8Array<ArrayBuffer>,
    modified,
  });
}

function bytesOf(platform: FakePlatform, name: string): Uint8Array | undefined {
  return platform.memory.files.get(AREA_PREFIX + name)?.bytes;
}

interface LockRequestRecord {
  readonly name: string;
  readonly mode: 'shared' | 'exclusive';
  readonly ifAvailable: boolean;
}

/** A fake `navigator.locks` with shared and exclusive modes, `ifAvailable`, queued waiters, and `signal`. */
function createFakeLocks() {
  const states = new Map<string, { exclusive: boolean; shared: number }>();
  const queues = new Map<string, Array<() => boolean>>();
  const requests: LockRequestRecord[] = [];
  const control = { failRequest: false };
  const stateOf = (name: string) => {
    let state = states.get(name);
    if (!state) {
      state = { exclusive: false, shared: 0 };
      states.set(name, state);
    }
    return state;
  };
  const free = (name: string, mode: 'shared' | 'exclusive'): boolean => {
    const state = stateOf(name);
    return mode === 'exclusive' ? !state.exclusive && state.shared === 0 : !state.exclusive;
  };
  const pump = (name: string): void => {
    const queue = queues.get(name) ?? [];
    while (queue.length > 0 && queue[0]!()) queue.shift();
  };

  const manager: LockManagerLike = {
    request(name, options, callback) {
      const mode = options.mode ?? 'exclusive';
      requests.push({ name, mode, ifAvailable: options.ifAvailable === true });
      if (control.failRequest) return Promise.reject(new Error('refused'));
      if (options.signal?.aborted) {
        return Promise.reject(new DOMException('aborted', 'AbortError'));
      }
      return new Promise((resolve, reject) => {
        const grant = (): boolean => {
          const state = stateOf(name);
          if (mode === 'exclusive') state.exclusive = true;
          else state.shared += 1;
          void Promise.resolve()
            .then(() => callback({ name, mode }))
            .then(resolve, reject)
            .finally(() => {
              if (mode === 'exclusive') state.exclusive = false;
              else state.shared -= 1;
              pump(name);
            });
          return true;
        };
        if (free(name, mode)) {
          grant();
        } else if (options.ifAvailable) {
          void Promise.resolve()
            .then(() => callback(null))
            .then(resolve, reject);
        } else {
          const queue = queues.get(name) ?? [];
          queues.set(name, queue);
          const waiter = (): boolean => (free(name, mode) ? grant() : false);
          queue.push(waiter);
          options.signal?.addEventListener(
            'abort',
            () => {
              const at = queue.indexOf(waiter);
              if (at >= 0) queue.splice(at, 1);
              reject(new DOMException('aborted', 'AbortError'));
            },
            { once: true },
          );
        }
      });
    },
  };

  return {
    manager,
    requests,
    control,
    held: (name: string) => ({ ...stateOf(name) }),
  };
}

type FakeLocks = ReturnType<typeof createFakeLocks>;

interface Setup {
  readonly platform: FakePlatform;
  readonly clock: { t: number };
  readonly locks: FakeLocks;
  open(options?: Partial<PreparedAudioCacheOptions>): Promise<PreparedAudioCache>;
}

function setup(): Setup {
  const clock = { t: 1_000_000 };
  const platform = createFakePlatform({ now: () => clock.t });
  const locks = createFakeLocks();
  return {
    platform,
    clock,
    locks,
    async open(options) {
      const opened = await openPreparedAudioCache({
        appPaths: platform.appPaths,
        access: platform.mediaAccess,
        now: () => clock.t,
        locks: () => locks.manager,
        ...options,
      });
      if (!opened.ok) throw new Error(opened.failure.message);
      return opened.value;
    },
  };
}

/** One whole put: a begin, the header and the samples in positioned writes, a close. */
async function putEntry(
  cache: PreparedAudioCache,
  n: number,
  frames = FRAMES,
  fill = 0,
  signal?: AbortSignal,
): Promise<CacheResult<CachePut>> {
  const began = await cache.begin(fp(n), signal ? { signal } : undefined);
  if (!began.ok) return { ok: false, failure: began.failure };
  const writer = began.value;
  const file = pcmFile(frames, fill);
  for (const [position, end] of [
    [0, 32],
    [32, file.length],
  ] as const) {
    const written = await writer.write(position, file.subarray(position, end));
    if (!written.ok) return { ok: false, failure: written.failure };
  }
  return writer.close();
}

async function putOk(cache: PreparedAudioCache, n: number, frames = FRAMES, fill = 0) {
  const result = await putEntry(cache, n, frames, fill);
  if (!result.ok) throw new Error(`put failed: ${result.failure.code}`);
  return result.value;
}

function gate(): { promise: Promise<void>; open(): void } {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

/** Lets the fake lock manager's promise chains run. */
async function settle(): Promise<void> {
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

function sameBytes(a: Uint8Array | undefined, b: Uint8Array | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

describe('preparedAudioEntryName and preparedAudioLockName', () => {
  it('names the file by the fingerprint alone, as one flat store name', () => {
    expect(entryOf(1)).toBe(`pcm1-${fp(1)}.pcm`);
    expect(preparedAudioLockName(fp(1))).toBe(`moviemaker-pcm1-${fp(1)}`);
    expect(entryOf(1)).not.toBe(entryOf(2));
  });

  it('gives names that pass the store naming rule, also at the largest size', () => {
    const largest = `fp1-${Number.MAX_SAFE_INTEGER}-${'f'.repeat(64)}`;
    for (const fingerprint of [fp(3), largest]) {
      const named = preparedAudioEntryName(fingerprint);
      if (!named.ok) throw new Error(named.failure.message);
      expect(() => checkStoreName(named.value)).not.toThrow();
      expect(named.value.includes('/')).toBe(false);
    }
  });

  it.each([
    ['a path', '../../etc/passwd'],
    ['a nested path', `fp1-1-${'a'.repeat(64)}/../x`],
    ['empty', ''],
    ['uppercase hex', `fp1-1-${'A'.repeat(64)}`],
    ['short hex', `fp1-1-${'a'.repeat(63)}`],
    ['a leading zero in the size', `fp1-01-${'a'.repeat(64)}`],
    ['a size beyond a safe integer', `fp1-9007199254740993-${'a'.repeat(64)}`],
    ['a trailing newline', `fp1-1-${'a'.repeat(64)}\n`],
  ])('rejects a fingerprint that is %s', (_label, fingerprint) => {
    expect(preparedAudioEntryName(fingerprint)).toMatchObject({
      ok: false,
      failure: { code: 'invalid-key' },
    });
  });

  it('has a budget of 2 GiB by default', () => {
    expect(PREPARED_AUDIO_CACHE_BUDGET_BYTES).toBe(2_147_483_648);
  });
});

describe('a prepared-audio cache: get and put', () => {
  it('misses on an empty area', async () => {
    const { open } = setup();
    const cache = await open();
    expect(await cache.get(fp(1))).toEqual({ ok: true, value: undefined });
  });

  it('stores an entry whole and gives its location, size, and frames back', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const stored = await putOk(cache, 1, FRAMES, 3);
    const location = platform.appPaths.store('cache').location(entryOf(1));
    expect(stored).toEqual({
      location,
      size: FILE_BYTES,
      evicted: 0,
      evictionFailures: 0,
      overBudget: false,
    });
    expect(await cache.get(fp(1))).toEqual({
      ok: true,
      value: { location, size: FILE_BYTES, frames: FRAMES },
    });
    expect(bytesOf(platform, entryOf(1))).toEqual(pcmFile(FRAMES, 3));
    expect(entryNames(platform)).toEqual([entryOf(1)]);
  });

  it('shows the file under its name only after the close', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const began = await cache.begin(fp(1));
    if (!began.ok) throw new Error('begin failed');
    const file = pcmFile(FRAMES);
    await began.value.write(0, file.subarray(0, 32));
    await began.value.write(32, file.subarray(32));
    expect(entryNames(platform)).toEqual([]);
    expect(await cache.get(fp(1))).toEqual({ ok: true, value: undefined });
    await began.value.close();
    expect(entryNames(platform)).toEqual([entryOf(1)]);
    await began.value.abort();
    expect(entryNames(platform)).toEqual([entryOf(1)]);
  });

  it('replaces an entry that is put again, whole', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, 1, FRAMES, 1);
    await putOk(cache, 1, FRAMES + 5, 2);
    expect(bytesOf(platform, entryOf(1))).toEqual(pcmFile(FRAMES + 5, 2));
    expect(entryNames(platform)).toEqual([entryOf(1)]);
  });

  it('rejects a hostile fingerprint without touching the store', async () => {
    const { platform, open } = setup();
    const cache = await open();
    expect(await cache.get('../x')).toMatchObject({ ok: false, failure: { code: 'invalid-key' } });
    expect(await cache.begin('../x')).toMatchObject({
      ok: false,
      failure: { code: 'invalid-key' },
    });
    expect(areaNames(platform)).toEqual([]);
  });

  it('survives the area being wiped under it', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, 1);
    platform.memory.files.clear();
    expect(await cache.get(fp(1))).toEqual({ ok: true, value: undefined });
    await putOk(cache, 1);
    expect(await cache.get(fp(1))).toMatchObject({ ok: true, value: { frames: FRAMES } });
  });

  it('fails every call after dispose', async () => {
    const { open } = setup();
    const cache = await open();
    await cache.dispose();
    expect(await cache.get(fp(1))).toMatchObject({ ok: false, failure: { code: 'disposed' } });
    expect(await cache.begin(fp(1))).toMatchObject({ ok: false, failure: { code: 'disposed' } });
  });

  it('refuses a budget that is not a positive safe integer', async () => {
    const { platform } = setup();
    for (const budgetBytes of [0, -1, 1.5, Number.NaN]) {
      await expect(
        openPreparedAudioCache({
          appPaths: platform.appPaths,
          access: platform.mediaAccess,
          budgetBytes,
        }),
      ).rejects.toThrow(RangeError);
    }
  });
});

describe('a prepared-audio cache: the writer', () => {
  it.each(['no-space', 'io-error'] as const)(
    'passes a refused write (%s) through and keeps the earlier entry whole',
    async (code) => {
      const { platform, open } = setup();
      const cache = await open();
      await putOk(cache, 1, FRAMES, 1);
      platform.memory.refuseNextWrite = code;
      expect(await putEntry(cache, 1, FRAMES + 5, 2)).toMatchObject({
        ok: false,
        failure: { code },
      });
      expect(bytesOf(platform, entryOf(1))).toEqual(pcmFile(FRAMES, 1));
      await putOk(cache, 1, FRAMES + 5, 2);
      expect(bytesOf(platform, entryOf(1))).toEqual(pcmFile(FRAMES + 5, 2));
    },
  );

  it('stores nothing after an abort and keeps an earlier entry', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const began = await cache.begin(fp(1));
    if (!began.ok) throw new Error('begin failed');
    await began.value.write(0, pcmFile(FRAMES).subarray(0, 32));
    await began.value.abort();
    await began.value.abort();
    expect(entryNames(platform)).toEqual([]);
    await putOk(cache, 2);
    const second = await cache.begin(fp(2));
    if (!second.ok) throw new Error('begin failed');
    await second.value.abort();
    expect(entryNames(platform)).toEqual([entryOf(2)]);
    await putOk(cache, 3);
    expect(entryNames(platform)).toEqual([entryOf(2), entryOf(3)]);
  });

  it('waits for an earlier writer of the same name', async () => {
    const { open } = setup();
    const cache = await open();
    const first = await cache.begin(fp(1));
    if (!first.ok) throw new Error('begin failed');
    let secondBegan = false;
    const second = cache.begin(fp(1)).then((began) => {
      secondBegan = true;
      return began;
    });
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(secondBegan).toBe(false);
    await first.value.write(0, pcmFile(FRAMES));
    await first.value.close();
    const began = await second;
    expect(secondBegan).toBe(true);
    if (began.ok) await began.value.abort();
  });

  it('fails at once with an aborted signal and creates nothing', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const controller = new AbortController();
    controller.abort();
    expect(await cache.begin(fp(1), { signal: controller.signal })).toMatchObject({
      ok: false,
      failure: { code: 'aborted' },
    });
    expect(await cache.get(fp(1), { signal: controller.signal })).toMatchObject({
      ok: false,
      failure: { code: 'aborted' },
    });
    expect(areaNames(platform)).toEqual([]);
  });

  it('leaves the entry whole or absent whenever the signal fires, at every step of a put', async () => {
    const problems: string[] = [];
    for (const earlier of [false, true]) {
      for (let ticks = 0; ticks < 40; ticks += 1) {
        const { platform, open } = setup();
        const cache = await open();
        if (earlier) await putOk(cache, 1, FRAMES, 1);
        const controller = new AbortController();
        const pending = putEntry(cache, 1, FRAMES + 5, 2, controller.signal);
        for (let i = 0; i < ticks; i += 1) await Promise.resolve();
        controller.abort();
        const result = await pending;
        const stored = bytesOf(platform, entryOf(1));
        const label = `earlier ${earlier}, tick ${ticks}`;
        const expected = result.ok
          ? pcmFile(FRAMES + 5, 2)
          : earlier
            ? pcmFile(FRAMES, 1)
            : undefined;
        if (!sameBytes(stored, expected)) {
          problems.push(
            `${label}: ${result.ok ? 'ok' : result.failure.code} left ${stored?.length}`,
          );
        }
        // The name is free again: a later put goes through.
        const again = await putEntry(cache, 1, FRAMES, 4);
        if (!again.ok) problems.push(`${label}: the next put failed ${again.failure.code}`);
        if (!result.ok && result.failure.code !== 'aborted') {
          problems.push(`${label}: failed ${result.failure.code}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('a prepared-audio cache: eviction', () => {
  it('evicts the least recently used entry first, counting reads as use', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    for (const n of [1, 2]) {
      clock.t += 1000;
      await putOk(cache, n);
    }
    clock.t += 1000;
    await cache.get(fp(1));
    clock.t += 1000;
    const stored = await putOk(cache, 3);
    expect(stored).toMatchObject({ evicted: 1, overBudget: false });
    expect(entryNames(platform)).toEqual([entryOf(1), entryOf(3)].sort());
  });

  it('keeps entries whose total is exactly the budget, and evicts when a put goes over it', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 2 });
    for (const n of [1, 2]) {
      clock.t += 1000;
      expect(await putOk(cache, n)).toMatchObject({ evicted: 0 });
    }
    clock.t += 1000;
    expect(await putOk(cache, 3, FRAMES + 1)).toMatchObject({ evicted: 2 });
    expect(entryNames(platform)).toEqual([entryOf(3)]);
  });

  it('evicts down to 90 % of the budget, not just under it', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 4 });
    for (const n of [1, 2, 3, 4]) {
      clock.t += 1000;
      await putOk(cache, n);
    }
    clock.t += 1000;
    const stored = await putOk(cache, 5);
    expect(stored.evicted).toBe(2);
    expect(entryNames(platform)).toEqual([entryOf(3), entryOf(4), entryOf(5)].sort());
  });

  it('keeps an entry larger than the budget alone and says so', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES });
    await putOk(cache, 1);
    clock.t += 1000;
    const stored = await putOk(cache, 2, FRAMES * 3);
    expect(stored).toMatchObject({ evicted: 1, overBudget: true });
    expect(entryNames(platform)).toEqual([entryOf(2)]);
  });

  it('never evicts the entry just returned', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES + 10 });
    await putOk(cache, 1);
    clock.t += 1000;
    await cache.get(fp(1));
    clock.t += 1000;
    const stored = await putOk(cache, 2);
    expect(stored).toMatchObject({ evicted: 0, overBudget: true });
    expect(entryNames(platform)).toHaveLength(2);
  });

  it('counts and evicts only pcm1- files: a thumb1- file and a file of no known prefix stay', async () => {
    const { platform, clock, open } = setup();
    const strangers = [
      `thumb1-${fp(9)}-s96.jpg`,
      'index-lru1.json',
      'notes.bin',
      `pcm10-${fp(9)}.pcm`,
    ];
    for (const name of strangers) seed(platform, name, new Uint8Array(4000).fill(5), 1);
    const cache = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    for (const n of [1, 2]) {
      clock.t += 1000;
      await putOk(cache, n);
    }
    clock.t += 1000;
    expect(await putOk(cache, 3)).toMatchObject({ evicted: 1, overBudget: false });
    expect(areaNames(platform)).toEqual([...strangers, entryOf(2), entryOf(3)].sort());
    for (const name of strangers) {
      expect(bytesOf(platform, name)).toEqual(new Uint8Array(4000).fill(5));
    }
  });

  it('keeps the put when the listing fails', async () => {
    const { platform, clock, open } = setup();
    const listing: { failure?: PlatformFailureCode } = {};
    const appPaths = {
      store: (area: 'data' | 'cache' | 'recovery') => {
        const store = platform.appPaths.store(area);
        return {
          ...store,
          location: (name: string) => store.location(name),
          list: async () =>
            listing.failure
              ? { ok: false as const, failure: { code: listing.failure, message: 'x' } }
              : store.list(),
        };
      },
    };
    const cache = await open({ appPaths, budgetBytes: FILE_BYTES * 2 });
    await putOk(cache, 1);
    clock.t += 1000;
    listing.failure = 'io-error';
    expect(await putOk(cache, 2)).toMatchObject({ evicted: 0, evictionFailures: 1 });
    expect(entryNames(platform)).toHaveLength(2);
  });
});

describe('a prepared-audio cache: entries a reader holds', () => {
  it('asks for the exclusive lock of each entry it would evict, without waiting', async () => {
    const { locks, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 2 - 1 });
    await putOk(cache, 1);
    clock.t += 1000;
    await putOk(cache, 2);
    expect(locks.requests).toEqual([
      { name: preparedAudioLockName(fp(1)), mode: 'exclusive', ifAvailable: true },
    ]);
  });

  it('skips a held entry, evicts the next one, and evicts the held one after its release', async () => {
    const { platform, locks, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    for (const n of [1, 2, 3]) {
      clock.t += 1000;
      await putOk(cache, n);
    }
    // Put 3 went over the budget and evicted entry 1 already; hold 2 now and go over again.
    expect(entryNames(platform)).toEqual([entryOf(2), entryOf(3)].sort());
    const reader = await acquirePreparedAudioReadLock(locks.manager, fp(2));
    clock.t += 1000;
    await putOk(cache, 4);
    clock.t += 1000;
    const stored = await putOk(cache, 5);
    expect(stored.overBudget).toBe(false);
    expect(entryNames(platform)).toContain(entryOf(2));
    expect(entryNames(platform)).not.toContain(entryOf(3));
    reader.release();
    await settle();
    clock.t += 1000;
    await putOk(cache, 6);
    expect(entryNames(platform)).not.toContain(entryOf(2));
  });

  it('keeps every entry and reports over budget when all the evictable ones are held', async () => {
    const { platform, locks, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES * 2 });
    const readers = [];
    for (const n of [1, 2]) {
      clock.t += 1000;
      await putOk(cache, n);
      readers.push(await acquirePreparedAudioReadLock(locks.manager, fp(n)));
    }
    clock.t += 1000;
    const stored = await putOk(cache, 3);
    expect(stored).toMatchObject({ evicted: 0, evictionFailures: 0, overBudget: true });
    expect(entryNames(platform)).toHaveLength(3);
    for (const reader of readers) reader.release();
  });

  it('evicts nothing and reports over budget without a lock manager', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES, locks: () => undefined });
    await putOk(cache, 1);
    clock.t += 1000;
    const stored = await putOk(cache, 2);
    expect(stored).toMatchObject({ evicted: 0, evictionFailures: 0, overBudget: true });
    expect(entryNames(platform)).toHaveLength(2);
  });

  it('evicts nothing when the lock request fails', async () => {
    const { platform, locks, clock, open } = setup();
    const cache = await open({ budgetBytes: FILE_BYTES });
    await putOk(cache, 1);
    locks.control.failRequest = true;
    clock.t += 1000;
    expect(await putOk(cache, 2)).toMatchObject({ evicted: 0, overBudget: true });
    expect(entryNames(platform)).toHaveLength(2);
  });

  it('holds the entry against a delete for a reader in another context', async () => {
    const { platform, locks, open } = setup();
    seed(platform, entryOf(1), pcmFile(FRAMES), 5);
    const bad = pcmFile(FRAMES).slice(0, 100);
    seed(platform, entryOf(2), bad, 5);
    const reader = await acquirePreparedAudioReadLock(locks.manager, fp(2));
    const cache = await open();
    expect(entryNames(platform)).toEqual([entryOf(1), entryOf(2)]);
    expect(await cache.get(fp(2))).toEqual({ ok: true, value: undefined });
    expect(entryNames(platform)).toContain(entryOf(2));
    reader.release();
    await settle();
    expect(await cache.get(fp(2))).toEqual({ ok: true, value: undefined });
    expect(entryNames(platform)).toEqual([entryOf(1)]);
  });
});

describe('a prepared-audio cache: invalid entries', () => {
  const whole = pcmFile(FRAMES);
  const withByte = (offset: number, value: number): Uint8Array => {
    const copy = whole.slice();
    copy[offset] = value;
    return copy;
  };
  const invalid: Array<[string, Uint8Array]> = [
    ['empty', new Uint8Array(0)],
    ['shorter than the header', whole.slice(0, 31)],
    ['the header alone', whole.slice(0, 32)],
    ['a byte short', whole.slice(0, whole.length - 1)],
    ['a byte long', new Uint8Array([...whole, 0])],
    ['a whole frame short', whole.slice(0, whole.length - 8)],
    ['the wrong magic', withByte(0, 0x58)],
    ['another format version', withByte(8, 2)],
    ['another header length', withByte(12, 36)],
    ['another sample rate', withByte(16, 0x44)],
    ['mono', withByte(20, 1)],
    [
      'zero frames',
      (() => {
        const copy = whole.slice();
        copy.fill(0, 24, 32);
        return copy;
      })(),
    ],
    ['not a prepared file at all', new Uint8Array(FILE_BYTES).fill(3)],
  ];

  it.each(invalid)(
    'deletes a stored file that is %s when it opens, and keeps a whole one',
    async (_label, bytes) => {
      const { platform, open } = setup();
      seed(platform, entryOf(1), bytes, 5);
      seed(platform, entryOf(2), whole, 5);
      await open();
      expect(entryNames(platform)).toEqual([entryOf(2)]);
    },
  );

  it.each(invalid)(
    'treats a stored file that is %s as a miss and deletes it on a lookup',
    async (_label, bytes) => {
      const { platform, open } = setup();
      const cache = await open();
      seed(platform, entryOf(1), bytes, 5);
      expect(await cache.get(fp(1))).toEqual({ ok: true, value: undefined });
      expect(entryNames(platform)).toEqual([]);
      await putOk(cache, 1);
      expect(await cache.get(fp(1))).toMatchObject({ ok: true, value: { frames: FRAMES } });
    },
  );

  it('leaves an invalid file that is no pcm1- file alone when it opens', async () => {
    const { platform, open } = setup();
    const strangers = [`thumb1-${fp(9)}-s96.jpg`, `thumb0-${fp(9)}.pcm`, 'notes.bin'];
    for (const name of strangers) {
      seed(platform, name, new Uint8Array(0), 5);
      seed(platform, `x-${name}`, new Uint8Array(10).fill(3), 5);
    }
    await open();
    expect(areaNames(platform)).toEqual(
      [...strangers, ...strangers.map((name) => `x-${name}`)].sort(),
    );
  });

  it('deletes an empty pcm1- file when it opens', async () => {
    const { platform, open } = setup();
    seed(platform, entryOf(1), new Uint8Array(0), 5);
    await open();
    expect(entryNames(platform)).toEqual([]);
  });

  it('does not delete an invalid file when there is no lock manager, and still misses', async () => {
    const { platform, open } = setup();
    seed(platform, entryOf(1), whole.slice(0, 100), 5);
    const cache = await open({ locks: () => undefined });
    expect(entryNames(platform)).toEqual([entryOf(1)]);
    expect(await cache.get(fp(1))).toEqual({ ok: true, value: undefined });
    expect(entryNames(platform)).toEqual([entryOf(1)]);
    await putOk(cache, 1);
    expect(await cache.get(fp(1))).toMatchObject({ ok: true, value: { frames: FRAMES } });
  });

  it('gives a failure of the read of an entry back and does not delete it', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, 1);
    const denied: typeof platform.mediaAccess = {
      ...platform.mediaAccess,
      open: async () => ({ ok: false, failure: { code: 'permission-denied', message: 'x' } }),
    };
    const other = await open({ access: denied });
    expect(await other.get(fp(1))).toMatchObject({
      ok: false,
      failure: { code: 'permission-denied' },
    });
    expect(entryNames(platform)).toEqual([entryOf(1)]);
  });
});

describe('a prepared-audio cache: the index and two workers', () => {
  it('writes its own index on dispose and reads it back on the next open', async () => {
    const { platform, clock, open } = setup();
    const first = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    for (const n of [1, 2]) {
      clock.t += 1000;
      await putOk(first, n);
    }
    clock.t += 1000;
    await first.get(fp(1));
    await first.dispose();
    expect(areaNames(platform)).toEqual([entryOf(1), entryOf(2), PREPARED_AUDIO_INDEX_NAME].sort());

    // The files' own times say entry 1 is the oldest; the index knows better.
    platform.memory.files.get(AREA_PREFIX + entryOf(1))!.modified = 0;
    platform.memory.files.get(AREA_PREFIX + entryOf(2))!.modified = 1;
    const second = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    clock.t += 1000;
    await putOk(second, 3);
    expect(entryNames(platform)).toEqual([entryOf(1), entryOf(3)].sort());
  });

  it('ignores the index of the thumbnail cache', async () => {
    const { platform, clock, open } = setup();
    const thumbnailIndex = { version: 1, used: { [entryOf(1)]: 5_000_000, [entryOf(2)]: 1 } };
    seed(platform, 'index-lru1.json', new TextEncoder().encode(JSON.stringify(thumbnailIndex)), 1);
    seed(platform, entryOf(1), pcmFile(FRAMES), 100);
    seed(platform, entryOf(2), pcmFile(FRAMES), 200);
    const cache = await open({ budgetBytes: FILE_BYTES * 3 - 1 });
    clock.t += 1000;
    await putOk(cache, 3);
    expect(entryNames(platform)).toEqual([entryOf(2), entryOf(3)].sort());
    await cache.dispose();
    expect(areaNames(platform)).toContain('index-lru1.json');
    expect(new TextDecoder().decode(bytesOf(platform, 'index-lru1.json'))).toBe(
      JSON.stringify(thumbnailIndex),
    );
  });

  it('lets two caches prepare one entry at once, the second close replacing the first whole', async () => {
    const { platform, open } = setup();
    const tabA = await open();
    const tabB = await open();
    const [a, b] = await Promise.all([tabA.begin(fp(1)), tabB.begin(fp(1))]);
    if (!a.ok || !b.ok) throw new Error('begin failed');
    const fileA = pcmFile(FRAMES, 1);
    const fileB = pcmFile(FRAMES + 7, 2);
    await Promise.all([a.value.write(0, fileA), b.value.write(0, fileB)]);
    expect(entryNames(platform)).toEqual([]);
    expect((await a.value.close()).ok).toBe(true);
    expect(bytesOf(platform, entryOf(1))).toEqual(fileA);
    expect((await b.value.close()).ok).toBe(true);
    expect(bytesOf(platform, entryOf(1))).toEqual(fileB);
    expect(entryNames(platform)).toEqual([entryOf(1)]);
    expect(await tabA.get(fp(1))).toMatchObject({ ok: true, value: { frames: FRAMES + 7 } });
  });

  it('keeps writing when the index cannot be written', async () => {
    const { platform, open } = setup();
    const cache = await open({
      appPaths: {
        store: (area) => ({
          ...platform.appPaths.store(area),
          location: (name) => platform.appPaths.store(area).location(name),
          create: async (name) =>
            name === PREPARED_AUDIO_INDEX_NAME
              ? { ok: false, failure: { code: 'no-space', message: 'x' } }
              : platform.appPaths.store(area).create(name),
        }),
      },
    });
    await putOk(cache, 1);
    await expect(cache.dispose()).resolves.toBeUndefined();
    expect(areaNames(platform)).toEqual([entryOf(1)]);
  });
});

describe('acquirePreparedAudioReadLock', () => {
  it('holds the shared lock of the fingerprint until release, and release is idempotent', async () => {
    const { locks } = setup();
    const name = preparedAudioLockName(fp(1));
    const first = await acquirePreparedAudioReadLock(locks.manager, fp(1));
    const second = await acquirePreparedAudioReadLock(locks.manager, fp(1));
    expect(locks.held(name)).toEqual({ exclusive: false, shared: 2 });
    expect(locks.requests.map(({ mode }) => mode)).toEqual(['shared', 'shared']);
    first.release();
    first.release();
    await settle();
    expect(locks.held(name).shared).toBe(1);
    second.release();
    await settle();
    expect(locks.held(name)).toEqual({ exclusive: false, shared: 0 });
  });

  it('holds nothing, without failing, where there is no lock manager', async () => {
    const hold = await acquirePreparedAudioReadLock(undefined, fp(1));
    expect(() => hold.release()).not.toThrow();
  });

  it('holds nothing when the request fails', async () => {
    const { locks } = setup();
    locks.control.failRequest = true;
    const hold = await acquirePreparedAudioReadLock(locks.manager, fp(1));
    expect(() => hold.release()).not.toThrow();
    expect(locks.held(preparedAudioLockName(fp(1)))).toEqual({ exclusive: false, shared: 0 });
  });

  it('holds nothing when the signal is already aborted or fires while it waits', async () => {
    const { locks } = setup();
    const name = preparedAudioLockName(fp(1));
    const controller = new AbortController();
    controller.abort();
    const early = await acquirePreparedAudioReadLock(locks.manager, fp(1), controller.signal);
    expect(() => early.release()).not.toThrow();

    const blocker = gate();
    void locks.manager.request(name, { mode: 'exclusive' }, () => blocker.promise);
    const waiting = new AbortController();
    const pending = acquirePreparedAudioReadLock(locks.manager, fp(1), waiting.signal);
    await Promise.resolve();
    waiting.abort();
    const late = await pending;
    expect(() => late.release()).not.toThrow();
    blocker.open();
  });

  it('is refused an exclusive lock while held, and lets the exclusive request in after the release', async () => {
    const { locks } = setup();
    const name = preparedAudioLockName(fp(1));
    const hold = await acquirePreparedAudioReadLock(locks.manager, fp(1));
    const granted: unknown[] = [];
    await locks.manager.request(name, { mode: 'exclusive', ifAvailable: true }, (lock) => {
      granted.push(lock);
    });
    hold.release();
    await settle();
    await locks.manager.request(name, { mode: 'exclusive', ifAvailable: true }, (lock) => {
      granted.push(lock);
    });
    expect(granted).toEqual([null, { name, mode: 'exclusive' }]);
  });
});

describe('defaultLockManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is navigator.locks where it has a request function', () => {
    const request = vi.fn();
    const locks = { request };
    vi.stubGlobal('navigator', { locks });
    expect(defaultLockManager()).toBe(locks);
  });

  it.each([
    ['no navigator', undefined],
    ['no locks', {}],
    ['locks without a request function', { locks: {} }],
  ])('is undefined with %s', (_label, value) => {
    vi.stubGlobal('navigator', value);
    expect(defaultLockManager()).toBeUndefined();
  });
});
