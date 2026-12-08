import { afterEach, describe, expect, it, vi } from 'vitest';

import { codeOf, makeFakeLocks, makeFakeOpfs, pattern, value } from './fake-opfs';
import type { FakeOpfs } from './fake-opfs';
import { createBrowserAppPaths, sweepStagedFiles } from './index';
import type { LockManagerLike } from './index';

afterEach(() => {
  vi.unstubAllGlobals();
});

const dead = (fake: FakeOpfs, id = crypto.randomUUID()): string => {
  fake.put(`.tmp/${id}`, pattern(8));
  return id;
};

function setup() {
  const fake = makeFakeOpfs();
  const locks = makeFakeLocks();
  const options = { root: fake.root, locks: () => locks };
  return { fake, locks, options, store: createBrowserAppPaths(options).store('data') };
}

/** A lock manager that runs `before` ahead of each request. */
function lockManagerWith(
  locks: LockManagerLike,
  before: (name: string) => void,
): { locks: () => LockManagerLike; requests: Array<{ name: string; ifAvailable?: boolean }> } {
  const requests: Array<{ name: string; ifAvailable?: boolean }> = [];
  const manager: LockManagerLike = {
    request: (name, options, callback) => {
      requests.push({ name, ...(options.ifAvailable ? { ifAvailable: true } : {}) });
      before(name);
      return locks.request(name, options, callback);
    },
  };
  return { locks: () => manager, requests };
}

describe('sweepStagedFiles', () => {
  it('deletes the staged files of dead writers and counts them', async () => {
    const { fake, options } = setup();
    dead(fake);
    dead(fake);

    const swept = value(await sweepStagedFiles(options));

    expect(swept).toEqual({ removed: 2, kept: 0, failed: 0 });
    expect(fake.paths()).toEqual([]);
  });

  it('answers a missing .tmp folder as nothing to sweep, without asking for a lock', async () => {
    const { fake, locks, options } = setup();
    fake.put('data/a.bin', pattern(4));

    const swept = value(await sweepStagedFiles(options));

    expect(swept).toEqual({ removed: 0, kept: 0, failed: 0 });
    expect(locks.control.requested).toEqual([]);
  });

  it('asks for each lock without waiting, and deletes the file only while it holds it', async () => {
    const { fake, locks } = setup();
    const id = dead(fake);
    const heldWhenDeleted: string[][] = [];
    fake.control.onRemove = () => heldWhenDeleted.push(locks.held());
    const watching = lockManagerWith(locks, () => undefined);

    value(await sweepStagedFiles({ root: fake.root, locks: watching.locks }));

    expect(watching.requests).toEqual([{ name: `moviemaker-staged-${id}`, ifAvailable: true }]);
    expect(heldWhenDeleted).toEqual([[`moviemaker-staged-${id}`]]);
  });

  it('keeps the staged file of a live writer, and the writer then finishes whole', async () => {
    const { fake, options, store } = setup();
    const live = value(await store.create('a.bin'));
    value(await live.write(0, pattern(50, 4)));
    dead(fake);

    const swept = value(await sweepStagedFiles(options));

    expect(swept).toEqual({ removed: 1, kept: 1, failed: 0 });
    value(await live.write(50, pattern(10, 5)));
    value(await live.close());
    expect(fake.read('data/a.bin')?.length).toBe(60);
    expect(value(await sweepStagedFiles(options))).toEqual({ removed: 0, kept: 0, failed: 0 });
  });

  it('keeps a file whose lock another context holds, until that context ends', async () => {
    const { fake, locks, options } = setup();
    const id = dead(fake);
    void locks.request(`moviemaker-staged-${id}`, {}, () => new Promise(() => undefined));

    expect(value(await sweepStagedFiles(options))).toEqual({ removed: 0, kept: 1, failed: 0 });
    expect(fake.paths()).toEqual([`.tmp/${id}`]);

    locks.crash();

    expect(value(await sweepStagedFiles(options))).toEqual({ removed: 1, kept: 0, failed: 0 });
    expect(fake.paths()).toEqual([]);
  });

  it('removes the file of a writer that crashed once the browser has released its lock', async () => {
    const { fake, locks, options, store } = setup();
    value(await store.create('a.bin'));
    expect(value(await sweepStagedFiles(options))).toEqual({ removed: 0, kept: 1, failed: 0 });

    locks.crash();

    expect(value(await sweepStagedFiles(options))).toEqual({ removed: 1, kept: 0, failed: 0 });
    expect(fake.paths()).toEqual([]);
  });

  it('touches nothing outside .tmp/, nor anything in it that no writer names', async () => {
    const { fake, options } = setup();
    const id = crypto.randomUUID();
    const survivors = [
      `data/${id}`,
      `media/${id}`,
      `media/${id}.mp4`,
      `exports/${id}`,
      `cache/${id}`,
      id,
      `.tmp/sub/${id}`,
      '.tmp/notes.txt',
      `.tmp/${id.toUpperCase()}`,
      `.tmp/${id}.part`,
    ];
    for (const path of survivors) fake.put(path, pattern(4));
    const stale = dead(fake);

    const swept = value(await sweepStagedFiles(options));

    expect(swept).toEqual({ removed: 1, kept: 0, failed: 0 });
    expect(fake.paths()).toEqual(survivors.sort());
    expect(fake.paths()).not.toContain(`.tmp/${stale}`);
  });

  it('counts a lock that cannot be requested as failed and sweeps the others', async () => {
    const { fake, locks } = setup();
    const ids = [dead(fake), dead(fake), dead(fake)];
    const broken = `moviemaker-staged-${ids[1] as string}`;
    const failing: LockManagerLike = {
      request: (name, options, callback) =>
        name === broken
          ? Promise.reject(new DOMException('no', 'SecurityError'))
          : locks.request(name, options, callback),
    };

    const swept = value(await sweepStagedFiles({ root: fake.root, locks: () => failing }));

    expect(swept).toEqual({ removed: 2, kept: 0, failed: 1 });
    expect(fake.paths()).toEqual([`.tmp/${ids[1] as string}`]);
  });

  it('counts a file that cannot be deleted as failed, without throwing', async () => {
    const { fake, locks, options } = setup();
    dead(fake);
    dead(fake);
    fake.control.failRemoveIn = { directory: '.tmp', error: 'NoModificationAllowedError' };

    const swept = value(await sweepStagedFiles(options));

    expect(swept).toEqual({ removed: 0, kept: 0, failed: 2 });
    expect(fake.paths()).toHaveLength(2);
    expect(locks.held()).toEqual([]);
  });

  it('does not count a file that vanished while it was swept, and goes on', async () => {
    const { fake, locks } = setup();
    const first = dead(fake);
    dead(fake);
    const watching = lockManagerWith(locks, (name) => {
      if (name === `moviemaker-staged-${first}`) fake.remove(`.tmp/${first}`);
    });

    const swept = value(await sweepStagedFiles({ root: fake.root, locks: watching.locks }));

    expect(swept).toEqual({ removed: 1, kept: 0, failed: 0 });
    expect(fake.paths()).toEqual([]);
  });

  it('answers aborted without touching anything for a signal already aborted', async () => {
    const { fake, locks, options } = setup();
    dead(fake);

    const swept = await sweepStagedFiles({ ...options, signal: AbortSignal.abort() });

    expect(codeOf(swept)).toBe('aborted');
    expect(locks.control.requested).toEqual([]);
    expect(fake.paths()).toHaveLength(1);
    expect(fake.control.rootCalls).toBe(0);
  });

  it('stops at an abort during the sweep and leaves the files it had not reached', async () => {
    const { fake, locks } = setup();
    dead(fake);
    dead(fake);
    dead(fake);
    const controller = new AbortController();
    const watching = lockManagerWith(locks, () => controller.abort());

    const swept = await sweepStagedFiles({
      root: fake.root,
      locks: watching.locks,
      signal: controller.signal,
    });

    expect(codeOf(swept)).toBe('aborted');
    expect(watching.requests).toHaveLength(1);
    expect(fake.paths()).toHaveLength(2);
    expect(locks.held()).toEqual([]);
  });

  it('answers unsupported and deletes nothing where there is no lock manager', async () => {
    const { fake } = setup();
    dead(fake);

    const swept = await sweepStagedFiles({ root: fake.root, locks: () => undefined });

    expect(codeOf(swept)).toBe('unsupported');
    expect(fake.paths()).toHaveLength(1);
    expect(fake.control.rootCalls).toBe(0);
  });

  it('uses navigator.locks when no lock manager is given', async () => {
    const { fake, locks } = setup();
    dead(fake);
    vi.stubGlobal('navigator', { locks });

    expect(value(await sweepStagedFiles({ root: fake.root }))).toEqual({
      removed: 1,
      kept: 0,
      failed: 0,
    });

    dead(fake);
    vi.stubGlobal('navigator', {});
    expect(codeOf(await sweepStagedFiles({ root: fake.root }))).toBe('unsupported');
    expect(fake.paths()).toHaveLength(1);
  });

  it('answers a file system that cannot be opened as a failure', async () => {
    const { options } = setup();
    const swept = await sweepStagedFiles({
      ...options,
      root: () => Promise.reject(new DOMException('no', 'NotSupportedError')),
    });

    expect(codeOf(swept)).toBe('unsupported');
  });
});
