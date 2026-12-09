import { describe, expect, it } from 'vitest';

import { checkStoreName } from '@moviemaker/platform';
import type {
  AppPaths,
  PlatformFailure,
  PlatformFailureCode,
  StoreWriter,
} from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import {
  CACHE_INDEX_NAME,
  CACHE_INDEX_WRITE_INTERVAL_MS,
  THUMBNAIL_CACHE_BUDGET_BYTES,
  openThumbnailCache,
  thumbnailEntryName,
} from './cache';
import type { ThumbnailCache, ThumbnailCacheOptions, ThumbnailKey } from './cache';

const AREA_PREFIX = 'memory:app/cache/';

function fp(n: number): string {
  return `fp1-${1000 + n}-${n.toString(16).padStart(64, '0')}`;
}

function key(n: number, side: 96 | 192 | 384 = 96, time?: number): ThumbnailKey {
  return time === undefined ? { fingerprint: fp(n), side } : { fingerprint: fp(n), side, time };
}

function nameOf(value: ThumbnailKey): string {
  const named = thumbnailEntryName(value);
  if (!named.ok) throw new Error(named.failure.message);
  return named.value;
}

/** A JPEG-looking file of `size` bytes (at least 8) whose body is `fill`, from SOI to EOI. */
function jpeg(size: number, fill = 7): Uint8Array {
  const bytes = new Uint8Array(size).fill(fill);
  bytes.set([0xff, 0xd8, 0xff]);
  bytes.set([0xff, 0xd9], size - 2);
  return bytes;
}

function areaNames(platform: FakePlatform): string[] {
  return [...platform.memory.files.keys()]
    .filter((location) => location.startsWith(AREA_PREFIX))
    .map((location) => location.slice(AREA_PREFIX.length))
    .sort();
}

function entryNames(platform: FakePlatform): string[] {
  return areaNames(platform).filter((name) => name !== CACHE_INDEX_NAME);
}

function failureOf(code: PlatformFailureCode): PlatformFailure {
  return { code, message: `injected ${code}` };
}

interface Hooks {
  create?(name: string): PlatformFailure | undefined;
  list?(): PlatformFailure | undefined;
  remove?(name: string): PlatformFailure | undefined;
  writer?(name: string, writer: StoreWriter): StoreWriter;
}

/** The fake store with failures injected and the writers observed. */
function withHooks(appPaths: AppPaths, hooks: Hooks): AppPaths {
  return {
    store(area) {
      const store = appPaths.store(area);
      return {
        location: (name) => store.location(name),
        async create(name) {
          const refused = hooks.create?.(name);
          if (refused) return { ok: false, failure: refused };
          const created = await store.create(name);
          if (!created.ok || !hooks.writer) return created;
          return { ok: true, value: hooks.writer(name, created.value) };
        },
        async list() {
          const refused = hooks.list?.();
          if (refused) return { ok: false, failure: refused };
          return store.list();
        },
        async delete(name) {
          const refused = hooks.remove?.(name);
          if (refused) return { ok: false, failure: refused };
          return store.delete(name);
        },
      };
    },
  };
}

interface Setup {
  readonly platform: FakePlatform;
  readonly clock: { t: number };
  open(options?: Partial<ThumbnailCacheOptions>): Promise<ThumbnailCache>;
}

function setup(): Setup {
  const clock = { t: 1_000_000 };
  const platform = createFakePlatform({ now: () => clock.t });
  return {
    platform,
    clock,
    async open(options) {
      const opened = await openThumbnailCache({
        appPaths: platform.appPaths,
        access: platform.mediaAccess,
        now: () => clock.t,
        ...options,
      });
      if (!opened.ok) throw new Error(opened.failure.message);
      return opened.value;
    },
  };
}

function seed(platform: FakePlatform, name: string, bytes: Uint8Array, modified: number): void {
  platform.memory.files.set(AREA_PREFIX + name, {
    bytes: bytes.slice() as Uint8Array<ArrayBuffer>,
    modified,
  });
}

async function bytesAt(platform: FakePlatform, location: string): Promise<Uint8Array> {
  const opened = await platform.mediaAccess.open(location);
  if (!opened.ok) throw new Error(opened.failure.message);
  const read = await opened.value.read(0, opened.value.size);
  opened.value.close();
  if (!read.ok) throw new Error(read.failure.message);
  return read.value;
}

function putOk(cache: ThumbnailCache, value: ThumbnailKey, bytes: Uint8Array) {
  return cache.put(value, bytes).then((result) => {
    if (!result.ok) throw new Error(`put failed: ${result.failure.code}`);
    return result.value;
  });
}

describe('thumbnailEntryName', () => {
  it('names a photo and a video thumbnail as flat store files', () => {
    expect(nameOf(key(1, 192))).toBe(`thumb1-${fp(1)}-s192.jpg`);
    expect(nameOf(key(1, 384, 2_345_678))).toBe(`thumb1-${fp(1)}-s384-t23.jpg`);
  });

  it('gives names that pass the store naming rule, also at the largest size', () => {
    const largest = `fp1-${Number.MAX_SAFE_INTEGER}-${'f'.repeat(64)}`;
    const names = [
      nameOf(key(3, 96)),
      nameOf(key(3, 384, 0)),
      nameOf({ fingerprint: largest, side: 384, time: Number.MAX_SAFE_INTEGER }),
    ];
    for (const name of names) {
      expect(() => checkStoreName(name)).not.toThrow();
      expect(name.includes('/')).toBe(false);
    }
  });

  it('gives one name per fingerprint, side, and tenth of a second, and no two alike', () => {
    const inputs: ThumbnailKey[] = [];
    for (const n of [1, 2]) {
      for (const side of [96, 192, 384] as const) {
        for (const time of [undefined, 0, 99_999, 100_000, 100_001, 1_000_000]) {
          inputs.push(key(n, side, time));
        }
      }
    }
    const names = inputs.map(nameOf);
    // 99 999 shares 0's tenth; 100 001 shares 100 000's.
    expect(new Set(names).size).toBe(inputs.length - 2 * 3 * 2);
    expect(nameOf(key(1, 96, 0))).toBe(nameOf(key(1, 96, 99_999)));
    expect(nameOf(key(1, 96, 100_000))).toBe(nameOf(key(1, 96, 100_001)));
    expect(nameOf(key(1, 96))).not.toBe(nameOf(key(1, 96, 0)));
    expect(nameOf(key(1, 96, 0))).not.toBe(nameOf(key(1, 192, 0)));
    expect(nameOf(key(1, 96, 0))).not.toBe(nameOf(key(2, 96, 0)));
  });

  it.each([
    ['a path', '../../etc/passwd'],
    ['a nested path', `fp1-1-${'a'.repeat(64)}/../x`],
    ['empty', ''],
    ['uppercase hex', `fp1-1-${'A'.repeat(64)}`],
    ['short hex', `fp1-1-${'a'.repeat(63)}`],
    ['long hex', `fp1-1-${'a'.repeat(65)}`],
    ['a leading zero in the size', `fp1-01-${'a'.repeat(64)}`],
    ['a size beyond a safe integer', `fp1-9007199254740993-${'a'.repeat(64)}`],
    ['a huge size', `fp1-${'9'.repeat(200)}-${'a'.repeat(64)}`],
    ['another version', `fp2-1-${'a'.repeat(64)}`],
    ['a trailing newline', `fp1-1-${'a'.repeat(64)}\n`],
    ['a trailing suffix', `fp1-1-${'a'.repeat(64)}.jpg`],
  ])('rejects a fingerprint that is %s', (_label, fingerprint) => {
    const result = thumbnailEntryName({ fingerprint, side: 96 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.failure.code).toBe('invalid-key');
  });

  it.each([0, 95, 97, 100, 1.5, -96, Number.NaN, Number.POSITIVE_INFINITY, 1000])(
    'rejects the side %s',
    (side) => {
      const result = thumbnailEntryName({ fingerprint: fp(1), side: side as 96 });
      expect(result).toMatchObject({ ok: false, failure: { code: 'invalid-key' } });
    },
  );

  it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'rejects the time %s',
    (time) => {
      const result = thumbnailEntryName({ fingerprint: fp(1), side: 96, time });
      expect(result).toMatchObject({ ok: false, failure: { code: 'invalid-key' } });
    },
  );
});

describe('a thumbnail cache: get and put', () => {
  it('misses on an empty area', async () => {
    const { open } = setup();
    const cache = await open();
    expect(await cache.get(key(1))).toEqual({ ok: true, value: undefined });
  });

  it('stores an entry and gives its location and size back', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const bytes = jpeg(40, 9);
    const stored = await cache.put(key(1, 192, 500_000), bytes);
    const name = nameOf(key(1, 192, 500_000));
    const location = platform.appPaths.store('cache').location(name);
    expect(stored).toEqual({
      ok: true,
      value: { location, size: 40, evicted: 0, evictionFailures: 0, overBudget: false },
    });
    const hit = await cache.get(key(1, 192, 500_000));
    expect(hit).toEqual({ ok: true, value: { location, size: 40 } });
    expect(await bytesAt(platform, location)).toEqual(bytes);
    expect(entryNames(platform)).toEqual([name]);
  });

  it('keeps each side, time, and fingerprint apart', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, key(1, 96), jpeg(10, 1));
    await putOk(cache, key(1, 192), jpeg(11, 2));
    await putOk(cache, key(1, 96, 0), jpeg(12, 3));
    await putOk(cache, key(2, 96), jpeg(13, 4));
    for (const [value, size] of [
      [key(1, 96), 10],
      [key(1, 192), 11],
      [key(1, 96, 0), 12],
      [key(2, 96), 13],
    ] as const) {
      const hit = await cache.get(value);
      expect(hit).toMatchObject({ ok: true, value: { size } });
    }
    expect(entryNames(platform)).toHaveLength(4);
  });

  it('replaces an entry that is put again', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, key(1), jpeg(10, 1));
    const second = await putOk(cache, key(1), jpeg(20, 2));
    expect(second.size).toBe(20);
    expect(await bytesAt(platform, second.location)).toEqual(jpeg(20, 2));
    expect(entryNames(platform)).toHaveLength(1);
  });

  it('rejects a hostile key without touching the store', async () => {
    const { platform, open } = setup();
    const cache = await open();
    const hostile = { fingerprint: '../x', side: 96 } as const;
    expect(await cache.get(hostile)).toMatchObject({ ok: false, failure: { code: 'invalid-key' } });
    expect(await cache.put(hostile, jpeg(10))).toMatchObject({
      ok: false,
      failure: { code: 'invalid-key' },
    });
    expect(areaNames(platform)).toEqual([]);
  });

  it.each([
    ['empty bytes', new Uint8Array(0)],
    ['two bytes', new Uint8Array([0xff, 0xd8])],
    ['bytes that are no JPEG', new Uint8Array(20).fill(1)],
  ])('refuses to store %s', async (_label, bytes) => {
    const { platform, open } = setup();
    const cache = await open();
    expect(await cache.put(key(1), bytes)).toMatchObject({
      ok: false,
      failure: { code: 'invalid-entry' },
    });
    expect(areaNames(platform)).toEqual([]);
  });

  it('survives the area being wiped under it', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, key(1), jpeg(10));
    platform.memory.files.clear();
    expect(await cache.get(key(1))).toEqual({ ok: true, value: undefined });
    await putOk(cache, key(1), jpeg(10));
    expect(await cache.get(key(1))).toMatchObject({ ok: true, value: { size: 10 } });
  });
});

describe('a thumbnail cache: eviction', () => {
  it('evicts the least recently used entry first, counting reads as use', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 100 });
    for (const n of [1, 2, 3]) {
      clock.t += 1000;
      await putOk(cache, key(n), jpeg(30));
    }
    clock.t += 1000;
    await cache.get(key(1));
    clock.t += 1000;
    const stored = await putOk(cache, key(4), jpeg(30));
    expect(stored.evicted).toBe(1);
    expect(entryNames(platform)).toEqual([nameOf(key(1)), nameOf(key(3)), nameOf(key(4))].sort());
  });

  it('keeps entries whose total is exactly the budget', async () => {
    const { platform, open } = setup();
    const cache = await open({ budgetBytes: 90 });
    for (const n of [1, 2, 3]) {
      const stored = await putOk(cache, key(n), jpeg(30));
      expect(stored).toMatchObject({ evicted: 0, overBudget: false });
    }
    expect(entryNames(platform)).toHaveLength(3);
  });

  it('evicts when the total is one byte over the budget', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 90 });
    for (const [n, size] of [
      [1, 30],
      [2, 30],
    ] as const) {
      clock.t += 1000;
      await putOk(cache, key(n), jpeg(size));
    }
    clock.t += 1000;
    const stored = await putOk(cache, key(3), jpeg(31));
    expect(stored).toMatchObject({ evicted: 1, overBudget: false });
    expect(entryNames(platform)).toEqual([nameOf(key(2)), nameOf(key(3))].sort());
  });

  it('evicts down to 90 % of the budget, not just under it', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 100 });
    for (const n of [1, 2, 3, 4]) {
      clock.t += 1000;
      await putOk(cache, key(n), jpeg(25));
    }
    expect(entryNames(platform)).toHaveLength(4);
    clock.t += 1000;
    const stored = await putOk(cache, key(5), jpeg(25));
    expect(stored.evicted).toBe(2);
    expect(entryNames(platform)).toEqual([nameOf(key(3)), nameOf(key(4)), nameOf(key(5))].sort());
  });

  it('keeps an entry larger than the budget and says so', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 50 });
    await putOk(cache, key(1), jpeg(20));
    clock.t += 1000;
    const stored = await putOk(cache, key(2), jpeg(60));
    expect(stored).toMatchObject({ evicted: 1, overBudget: true });
    expect(entryNames(platform)).toEqual([nameOf(key(2))]);
  });

  it('never evicts the entry just returned', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 50 });
    await putOk(cache, key(1), jpeg(30));
    clock.t += 1000;
    await cache.get(key(1));
    clock.t += 1000;
    const stored = await putOk(cache, key(2), jpeg(40));
    expect(stored).toMatchObject({ evicted: 0, overBudget: true });
    expect(entryNames(platform)).toHaveLength(2);
  });

  it('counts files it did not write, and not its own index', async () => {
    const { platform, clock, open } = setup();
    const other = `thumb0-${fp(9)}-s96.jpg`;
    seed(platform, other, jpeg(500), 10);
    seed(platform, nameOf(key(8)), jpeg(60), 20);
    seed(platform, CACHE_INDEX_NAME, new TextEncoder().encode('{}'), 10);
    const cache = await open({ budgetBytes: 100 });
    clock.t += 1000;
    const stored = await putOk(cache, key(1), jpeg(50));
    // Counted, the older thumb0- file would be evicted first and the pass would go on to the thumb1- file.
    expect(stored).toMatchObject({ evicted: 1, overBudget: false });
    expect(areaNames(platform)).toEqual([CACHE_INDEX_NAME, other, nameOf(key(1))].sort());
    expect(platform.memory.files.get(AREA_PREFIX + other)!.bytes).toEqual(jpeg(500));
  });

  it('counts and evicts only thumb1- files: a pcm1- file and a file of no known prefix stay', async () => {
    const { platform, clock, open } = setup();
    const strangers = [`pcm1-${fp(9)}.pcm`, 'index-pcm1.json', 'notes.bin', `thumb10-${fp(9)}.jpg`];
    for (const name of strangers) seed(platform, name, new Uint8Array(400).fill(5), 1);
    const cache = await open({ budgetBytes: 100 });
    for (const n of [1, 2]) {
      clock.t += 1000;
      expect(await putOk(cache, key(n), jpeg(40))).toMatchObject({ evicted: 0, overBudget: false });
    }
    clock.t += 1000;
    expect(await putOk(cache, key(3), jpeg(40))).toMatchObject({ evicted: 1, overBudget: false });
    expect(entryNames(platform)).toEqual([...strangers, nameOf(key(2)), nameOf(key(3))].sort());
    for (const name of strangers) {
      expect(platform.memory.files.get(AREA_PREFIX + name)!.bytes).toEqual(
        new Uint8Array(400).fill(5),
      );
    }
  });

  it('keeps the put when a delete fails, and skips to the next entry', async () => {
    const { platform, clock, open } = setup();
    const stuck = nameOf(key(1));
    const cache = await open({
      budgetBytes: 100,
      appPaths: withHooks(platform.appPaths, {
        remove: (name) => (name === stuck ? failureOf('io-error') : undefined),
      }),
    });
    for (const n of [1, 2, 3, 4]) {
      clock.t += 1000;
      await putOk(cache, key(n), jpeg(25));
    }
    clock.t += 1000;
    const stored = await putOk(cache, key(5), jpeg(25));
    expect(stored).toMatchObject({ evicted: 2, evictionFailures: 1, overBudget: false });
    expect(entryNames(platform)).toEqual([stuck, nameOf(key(4)), nameOf(key(5))].sort());
  });

  it('reports a failed delete as over budget when nothing else can go', async () => {
    const { platform, open } = setup();
    const cache = await open({
      budgetBytes: 50,
      appPaths: withHooks(platform.appPaths, { remove: () => failureOf('io-error') }),
    });
    await putOk(cache, key(1), jpeg(30));
    const stored = await putOk(cache, key(2), jpeg(30));
    expect(stored).toMatchObject({ evicted: 0, evictionFailures: 1, overBudget: true });
  });

  it('keeps the put when the listing fails', async () => {
    const { platform, open } = setup();
    let failing = false;
    const cache = await open({
      budgetBytes: 50,
      appPaths: withHooks(platform.appPaths, {
        list: () => (failing ? failureOf('io-error') : undefined),
      }),
    });
    failing = true;
    const stored = await putOk(cache, key(1), jpeg(30));
    expect(stored).toMatchObject({ evicted: 0, evictionFailures: 1 });
    expect(entryNames(platform)).toHaveLength(1);
  });

  it('has a budget of 512 MiB by default', () => {
    expect(THUMBNAIL_CACHE_BUDGET_BYTES).toBe(536_870_912);
  });

  it('refuses a budget that is not a positive safe integer', async () => {
    const { platform } = setup();
    for (const budgetBytes of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(
        openThumbnailCache({
          appPaths: platform.appPaths,
          access: platform.mediaAccess,
          budgetBytes,
        }),
      ).rejects.toThrow(RangeError);
    }
  });
});

describe('a thumbnail cache: corrupt entries', () => {
  it.each([
    ['empty', new Uint8Array(0)],
    ['two bytes', new Uint8Array([0xff, 0xd8])],
    ['not a JPEG', new Uint8Array(100).fill(3)],
    ['a PNG', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4])],
    ['a JPEG cut after its start-of-frame header', jpeg(100).subarray(0, 20)],
    ['a JPEG cut in the middle of its scan', jpeg(100).subarray(0, 61)],
    [
      'a JPEG with a start and an end but fewer than 8 bytes',
      new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
    ],
  ])('treats a stored file that is %s as a miss and deletes it', async (_label, bytes) => {
    const { platform, open } = setup();
    const cache = await open();
    const name = nameOf(key(1));
    seed(platform, name, bytes, 5);
    expect(await cache.get(key(1))).toEqual({ ok: true, value: undefined });
    expect(entryNames(platform)).toEqual([]);
    await putOk(cache, key(1), jpeg(10));
    expect(await cache.get(key(1))).toMatchObject({ ok: true, value: { size: 10 } });
  });

  it('keeps a whole JPEG and reads only its head and its last two bytes', async () => {
    const { platform, open } = setup();
    const cache = await open();
    seed(platform, nameOf(key(1)), jpeg(100), 5);
    expect(await cache.get(key(1))).toMatchObject({ ok: true, value: { size: 100 } });
    expect(entryNames(platform)).toEqual([nameOf(key(1))]);
  });

  it('refuses to put bytes that do not end with the end marker or are too short', async () => {
    const { platform, open } = setup();
    const cache = await open();
    for (const bytes of [jpeg(100).subarray(0, 50), jpeg(7)]) {
      expect(await cache.put(key(1), bytes)).toMatchObject({
        ok: false,
        failure: { code: 'invalid-entry' },
      });
    }
    expect(entryNames(platform)).toEqual([]);
  });

  it('deletes cut and short entries when it opens, and keeps whole ones and files it did not write', async () => {
    const { platform, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(100).subarray(0, 20), 5);
    seed(platform, nameOf(key(2)), jpeg(100), 5);
    seed(platform, nameOf(key(3)), jpeg(100).subarray(0, 61), 5);
    seed(platform, `thumb0-${fp(9)}-s96.jpg`, new Uint8Array(30).fill(3), 5);
    await open();
    expect(entryNames(platform)).toEqual([`thumb0-${fp(9)}-s96.jpg`, nameOf(key(2))].sort());
  });

  it('deletes a file with a start and an end but fewer than 8 bytes when it opens', async () => {
    const { platform, open } = setup();
    seed(platform, nameOf(key(1)), new Uint8Array([0xff, 0xd8, 0xff, 0xd9]), 5);
    seed(platform, nameOf(key(2)), jpeg(8), 5);
    await open();
    expect(entryNames(platform)).toEqual([nameOf(key(2))]);
  });

  it('does not count a cut entry in the recency or the budget after it opens', async () => {
    const { platform, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(100).subarray(0, 60), 5);
    const cache = await open({ budgetBytes: 100 });
    const stored = await putOk(cache, key(2), jpeg(90));
    expect(stored).toMatchObject({ evicted: 0, overBudget: false });
  });

  it('deletes empty files when it opens', async () => {
    const { platform, open } = setup();
    seed(platform, nameOf(key(1)), new Uint8Array(0), 5);
    seed(platform, nameOf(key(2)), jpeg(10), 5);
    await open();
    expect(entryNames(platform)).toEqual([nameOf(key(2))]);
  });

  it('deletes an empty thumb1- file when it opens and leaves an empty file of any other prefix', async () => {
    const { platform, open } = setup();
    const strangers = [
      `pcm1-${fp(9)}.pcm`,
      `thumb0-${fp(9)}-s96.jpg`,
      'notes.bin',
      'index-pcm1.json',
    ];
    for (const name of strangers) seed(platform, name, new Uint8Array(0), 5);
    seed(platform, nameOf(key(1)), new Uint8Array(0), 5);
    await open();
    expect(entryNames(platform)).toEqual([...strangers].sort());
  });

  it('treats an entry that vanishes between the listing and the read as a miss', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, key(1), jpeg(10));
    platform.memory.files.delete(AREA_PREFIX + nameOf(key(1)));
    expect(await cache.get(key(1))).toEqual({ ok: true, value: undefined });
  });
});

describe('a thumbnail cache: recency across opens', () => {
  it('rebuilds recency from the file times when there is no index', async () => {
    const { platform, clock, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(30), 300);
    seed(platform, nameOf(key(2)), jpeg(30), 100);
    seed(platform, nameOf(key(3)), jpeg(30), 200);
    const cache = await open({ budgetBytes: 100 });
    clock.t += 1000;
    const stored = await putOk(cache, key(4), jpeg(30));
    expect(stored.evicted).toBe(1);
    expect(entryNames(platform)).toEqual([nameOf(key(1)), nameOf(key(3)), nameOf(key(4))].sort());
  });

  it('writes the index on dispose and reads it back on the next open', async () => {
    const { platform, clock, open } = setup();
    const first = await open({ budgetBytes: 100 });
    for (const n of [1, 2, 3]) {
      clock.t += 1000;
      await putOk(first, key(n), jpeg(30));
    }
    clock.t += 1000;
    await first.get(key(1));
    await first.dispose();
    expect(areaNames(platform)).toContain(CACHE_INDEX_NAME);

    // The files' own times say key 1 is the oldest; the index knows better.
    for (const n of [1, 2, 3])
      platform.memory.files.get(AREA_PREFIX + nameOf(key(n)))!.modified = n;
    platform.memory.files.get(AREA_PREFIX + nameOf(key(1)))!.modified = 0;
    const second = await open({ budgetBytes: 100 });
    clock.t += 1000;
    const stored = await putOk(second, key(4), jpeg(30));
    expect(stored.evicted).toBe(1);
    expect(entryNames(platform)).toEqual([nameOf(key(1)), nameOf(key(3)), nameOf(key(4))].sort());
  });

  it.each([
    ['not JSON', 'nonsense'],
    ['another version', JSON.stringify({ version: 2, used: {} })],
    ['no used table', JSON.stringify({ version: 1 })],
    ['a list', JSON.stringify([1, 2])],
    ['empty', ''],
  ])('rebuilds from the listing when the index is %s', async (_label, text) => {
    const { platform, clock, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(30), 300);
    seed(platform, nameOf(key(2)), jpeg(30), 100);
    seed(platform, nameOf(key(3)), jpeg(30), 200);
    seed(platform, CACHE_INDEX_NAME, new TextEncoder().encode(text), 1);
    const cache = await open({ budgetBytes: 100 });
    clock.t += 1000;
    await putOk(cache, key(4), jpeg(30));
    expect(entryNames(platform)).not.toContain(nameOf(key(2)));
    expect(entryNames(platform)).toHaveLength(3);
  });

  it('ignores index entries for files that are gone and skips bad values', async () => {
    const { platform, clock, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(30), 100);
    seed(platform, nameOf(key(2)), jpeg(30), 200);
    const index = {
      version: 1,
      used: { [nameOf(key(9))]: 5, [nameOf(key(1))]: 'late', [nameOf(key(2))]: -4 },
    };
    seed(platform, CACHE_INDEX_NAME, new TextEncoder().encode(JSON.stringify(index)), 1);
    const cache = await open({ budgetBytes: 40 });
    clock.t += 1000;
    const stored = await putOk(cache, key(3), jpeg(30));
    expect(stored.evicted).toBe(2);
    expect(entryNames(platform)).toEqual([nameOf(key(3))]);
  });

  it('does not let a time in the future pin an entry', async () => {
    const { platform, clock, open } = setup();
    seed(platform, nameOf(key(1)), jpeg(30), 100);
    const index = { version: 1, used: { [nameOf(key(1))]: 9e15 } };
    seed(platform, CACHE_INDEX_NAME, new TextEncoder().encode(JSON.stringify(index)), 1);
    const cache = await open({ budgetBytes: 100 });
    clock.t += 1000;
    await putOk(cache, key(2), jpeg(30));
    clock.t += 1000;
    await putOk(cache, key(3), jpeg(30));
    clock.t += 1000;
    const stored = await putOk(cache, key(4), jpeg(30));
    expect(stored.evicted).toBe(1);
    expect(entryNames(platform)).not.toContain(nameOf(key(1)));
  });

  it('writes the index at most once every interval while it is used', async () => {
    const { platform, clock, open } = setup();
    let indexWrites = 0;
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        create(name) {
          if (name === CACHE_INDEX_NAME) indexWrites += 1;
          return undefined;
        },
      }),
    });
    await putOk(cache, key(1), jpeg(10));
    for (let i = 0; i < 5; i += 1) {
      clock.t += 1000;
      await cache.get(key(1));
    }
    expect(indexWrites).toBe(0);
    clock.t += CACHE_INDEX_WRITE_INTERVAL_MS;
    await cache.get(key(1));
    await cache.dispose();
    expect(indexWrites).toBe(1);
    clock.t += 1000;
    await cache.dispose();
    expect(indexWrites).toBe(1);
  });

  it('does not write an index that nothing changed', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await cache.dispose();
    expect(areaNames(platform)).toEqual([]);
  });

  it('keeps working when the index cannot be written', async () => {
    const { platform, open } = setup();
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        create: (name) => (name === CACHE_INDEX_NAME ? failureOf('no-space') : undefined),
      }),
    });
    await putOk(cache, key(1), jpeg(10));
    await expect(cache.dispose()).resolves.toBeUndefined();
    expect(areaNames(platform)).toEqual([nameOf(key(1))]);
  });

  it('fails every call after dispose', async () => {
    const { open } = setup();
    const cache = await open();
    await cache.dispose();
    expect(await cache.get(key(1))).toMatchObject({ ok: false, failure: { code: 'disposed' } });
    expect(await cache.put(key(1), jpeg(10))).toMatchObject({
      ok: false,
      failure: { code: 'disposed' },
    });
  });
});

describe('a thumbnail cache: opening', () => {
  it('opens an empty cache when the area is missing', async () => {
    const { platform, open } = setup();
    const cache = await open({
      appPaths: withHooks(platform.appPaths, { list: () => failureOf('not-found') }),
    });
    expect(await cache.get(key(1))).toEqual({ ok: true, value: undefined });
  });

  it('fails with the store failure when the listing fails', async () => {
    const { platform } = setup();
    const opened = await openThumbnailCache({
      appPaths: withHooks(platform.appPaths, { list: () => failureOf('permission-denied') }),
      access: platform.mediaAccess,
    });
    expect(opened).toMatchObject({ ok: false, failure: { code: 'permission-denied' } });
  });
});

describe('a thumbnail cache: store failures', () => {
  it('passes a refused create through and stores nothing', async () => {
    const { platform, open } = setup();
    const cache = await open({
      appPaths: withHooks(platform.appPaths, { create: () => failureOf('permission-denied') }),
    });
    expect(await cache.put(key(1), jpeg(10))).toMatchObject({
      ok: false,
      failure: { code: 'permission-denied' },
    });
    expect(areaNames(platform)).toEqual([]);
  });

  it.each(['no-space', 'io-error'] as const)(
    'passes a refused write (%s) through, aborts the writer, and keeps the earlier entry',
    async (code) => {
      const { platform, open } = setup();
      const events: string[] = [];
      const cache = await open({
        appPaths: withHooks(platform.appPaths, { writer: (_name, writer) => spy(writer, events) }),
      });
      const earlier = await putOk(cache, key(1), jpeg(10, 1));
      events.length = 0;
      platform.memory.refuseNextWrite = code;
      expect(await cache.put(key(1), jpeg(20, 2))).toMatchObject({
        ok: false,
        failure: { code },
      });
      expect(events).toEqual(['write', 'abort']);
      expect(await bytesAt(platform, earlier.location)).toEqual(jpeg(10, 1));
    },
  );

  it('passes a file larger than the store allows through as no-space', async () => {
    const platform = createFakePlatform({ maxFileBytes: 16 });
    const opened = await openThumbnailCache({
      appPaths: platform.appPaths,
      access: platform.mediaAccess,
    });
    if (!opened.ok) throw new Error('open failed');
    expect(await opened.value.put(key(1), jpeg(17))).toMatchObject({
      ok: false,
      failure: { code: 'no-space' },
    });
    expect(entryNames(platform)).toEqual([]);
  });

  it('aborts the writer when the close fails', async () => {
    const { platform, open } = setup();
    const events: string[] = [];
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        writer: (_name, writer) => ({
          ...spy(writer, events),
          async close() {
            events.push('close');
            return { ok: false, failure: failureOf('io-error') };
          },
        }),
      }),
    });
    expect(await cache.put(key(1), jpeg(10))).toMatchObject({
      ok: false,
      failure: { code: 'io-error' },
    });
    expect(events).toEqual(['write', 'close', 'abort']);
    expect(entryNames(platform)).toEqual([]);
  });

  it('writes an entry as one create, one write, and one close, and shows it only after the close', async () => {
    const { platform, open } = setup();
    const events: string[] = [];
    const visible: boolean[] = [];
    const name = nameOf(key(1));
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        create: (created) => {
          events.push(`create ${created}`);
          return undefined;
        },
        writer: (_name, writer) => {
          const observed = spy(writer, events);
          return {
            ...observed,
            async write(position, data) {
              const written = await observed.write(position, data);
              visible.push(platform.memory.files.has(AREA_PREFIX + name));
              return written;
            },
          };
        },
      }),
    });
    await putOk(cache, key(1), jpeg(10));
    expect(events).toEqual([`create ${name}`, 'write', 'close']);
    expect(visible).toEqual([false]);
    expect(entryNames(platform)).toEqual([name]);
  });

  it('gives a failure of the read of an entry back and does not delete it', async () => {
    const { platform, open } = setup();
    const cache = await open();
    await putOk(cache, key(1), jpeg(10));
    const denied: typeof platform.mediaAccess = {
      ...platform.mediaAccess,
      open: async () => ({ ok: false, failure: failureOf('permission-denied') }),
    };
    const other = await openThumbnailCache({ appPaths: platform.appPaths, access: denied });
    if (!other.ok) throw new Error('open failed');
    expect(await other.value.get(key(1))).toMatchObject({
      ok: false,
      failure: { code: 'permission-denied' },
    });
    expect(entryNames(platform)).toHaveLength(1);
  });

  describe.each(['head', 'tail'] as const)('a failed read of the %s of an entry', (part) => {
    const failing = (
      platform: FakePlatform,
      code: PlatformFailureCode,
    ): typeof platform.mediaAccess => ({
      ...platform.mediaAccess,
      async open(location, options) {
        const opened = await platform.mediaAccess.open(location, options);
        if (!opened.ok) return opened;
        const reader = opened.value;
        let reads = 0;
        return {
          ok: true,
          value: {
            size: reader.size,
            close: () => reader.close(),
            read: async (start, end, readOptions) => {
              reads += 1;
              if (reads === (part === 'head' ? 1 : 2)) {
                return { ok: false, failure: failureOf(code) };
              }
              return reader.read(start, end, readOptions);
            },
          },
        };
      },
    });

    it.each(['io-error', 'aborted', 'permission-denied'] as const)(
      'gives the %s failure back from get and keeps the entry',
      async (code) => {
        const { platform, open } = setup();
        const cache = await open();
        await putOk(cache, key(1), jpeg(10));
        const other = await open({ access: failing(platform, code) });
        expect(await other.get(key(1))).toMatchObject({ ok: false, failure: { code } });
        expect(entryNames(platform)).toEqual([nameOf(key(1))]);
      },
    );

    it.each(['io-error', 'aborted', 'permission-denied'] as const)(
      'does not make the cache delete the entry when it opens (%s)',
      async (code) => {
        const { platform, open } = setup();
        const cache = await open();
        await putOk(cache, key(1), jpeg(10));
        await open({ access: failing(platform, code) });
        expect(entryNames(platform)).toEqual([nameOf(key(1))]);
      },
    );
  });
});

/** Records the calls on a writer and passes them on. */
function spy(writer: StoreWriter, events: string[]): StoreWriter {
  return {
    async write(position, data) {
      events.push('write');
      return writer.write(position, data);
    },
    async close() {
      events.push('close');
      return writer.close();
    },
    async abort() {
      events.push('abort');
      return writer.abort();
    },
  };
}

function gate(): { promise: Promise<void>; open(): void } {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe('a thumbnail cache: abort', () => {
  it('fails at once with an aborted signal and opens no writer', async () => {
    const { platform, open } = setup();
    const events: string[] = [];
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        create: (name) => {
          events.push(`create ${name}`);
          return undefined;
        },
      }),
    });
    const controller = new AbortController();
    controller.abort();
    expect(await cache.put(key(1), jpeg(10), { signal: controller.signal })).toMatchObject({
      ok: false,
      failure: { code: 'aborted' },
    });
    expect(await cache.get(key(1), { signal: controller.signal })).toMatchObject({
      ok: false,
      failure: { code: 'aborted' },
    });
    expect(events).toEqual([]);
  });

  it('aborts the writer when the signal fires during the write', async () => {
    const { platform, open } = setup();
    const events: string[] = [];
    const writeGate = gate();
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        writer: (_name, writer) => {
          const observed = spy(writer, events);
          return {
            ...observed,
            async write(position, data) {
              await writeGate.promise;
              return observed.write(position, data);
            },
          };
        },
      }),
    });
    const controller = new AbortController();
    const pending = cache.put(key(1), jpeg(10), { signal: controller.signal });
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();
    writeGate.open();
    expect(await pending).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(events).toContain('abort');
    expect(events).not.toContain('close');
    expect(entryNames(platform)).toEqual([]);
  });

  it('leaves the earlier entry whole when the signal fires during the close', async () => {
    const { platform, open } = setup();
    const controller = new AbortController();
    let armed = false;
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        writer: (_name, writer) => ({
          ...writer,
          close() {
            if (!armed) return writer.close();
            const closing = writer.close();
            controller.abort();
            return closing;
          },
        }),
      }),
    });
    const earlier = await putOk(cache, key(1), jpeg(10, 1));
    armed = true;
    const result = await cache.put(key(1), jpeg(20, 2), { signal: controller.signal });
    expect(result).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(await bytesAt(platform, earlier.location)).toEqual(jpeg(10, 1));
  });

  it('stores nothing when it is aborted while waiting behind another put', async () => {
    const { platform, open } = setup();
    const firstGate = gate();
    let created = 0;
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        writer: (_name, writer) => {
          created += 1;
          if (created > 1) return writer;
          return {
            ...writer,
            async write(position, data) {
              await firstGate.promise;
              return writer.write(position, data);
            },
          };
        },
      }),
    });
    const controller = new AbortController();
    const first = cache.put(key(1), jpeg(10, 1));
    const second = cache.put(key(1), jpeg(20, 2), { signal: controller.signal });
    await Promise.resolve();
    controller.abort();
    firstGate.open();
    expect((await first).ok).toBe(true);
    expect(await second).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(created).toBe(1);
    expect(
      await bytesAt(platform, platform.appPaths.store('cache').location(nameOf(key(1)))),
    ).toEqual(jpeg(10, 1));
  });
});

describe('a thumbnail cache: concurrent puts', () => {
  it('lets one writer at a time hold a name and keeps the last put whole', async () => {
    const { platform, open } = setup();
    const held: Record<string, number> = {};
    let peak = 0;
    const cache = await open({
      appPaths: withHooks(platform.appPaths, {
        writer(name, writer) {
          held[name] = (held[name] ?? 0) + 1;
          peak = Math.max(peak, held[name]);
          const release = (): void => {
            held[name] = (held[name] ?? 1) - 1;
          };
          return {
            ...writer,
            async close() {
              const closed = await writer.close();
              release();
              return closed;
            },
            async abort() {
              await writer.abort();
              release();
            },
          };
        },
      }),
    });
    const results = await Promise.all([
      cache.put(key(1), jpeg(10, 1)),
      cache.put(key(1), jpeg(11, 2)),
      cache.put(key(1), jpeg(12, 3)),
    ]);
    expect(results.every((result) => result.ok)).toBe(true);
    expect(peak).toBe(1);
    const hit = await cache.get(key(1));
    expect(hit).toMatchObject({ ok: true, value: { size: 12 } });
    if (hit.ok && hit.value)
      expect(await bytesAt(platform, hit.value.location)).toEqual(jpeg(12, 3));
    expect(entryNames(platform)).toHaveLength(1);
  });

  it('keeps the total within the budget after puts of several keys at once', async () => {
    const { platform, clock, open } = setup();
    const cache = await open({ budgetBytes: 100 });
    clock.t += 1000;
    const results = await Promise.all(
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => cache.put(key(n), jpeg(30))),
    );
    expect(results.every((result) => result.ok)).toBe(true);
    const total = [...platform.memory.files.values()].reduce(
      (sum, file) => sum + file.bytes.length,
      0,
    );
    expect(total).toBeLessThanOrEqual(100);
    for (const name of entryNames(platform)) {
      expect(platform.memory.files.get(AREA_PREFIX + name)!.bytes).toEqual(jpeg(30));
    }
  });
});
