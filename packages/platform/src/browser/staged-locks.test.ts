import { describe, expect, it } from 'vitest';

import { codeOf, makeFakeLocks, makeFakeOpfs, pattern, value } from './fake-opfs';
import type { FakeLocks, FakeOpfs } from './fake-opfs';
import {
  createBrowserAppPaths,
  createBrowserAssetPicker,
  createBrowserExportSink,
  createBrowserProjectFiles,
} from './index';
import type { LockManagerLike } from './index';
import { TEMPORARY_FOLDER } from './opfs';

const LOCK_PREFIX = 'moviemaker-staged-';

const stagedNames = (fake: FakeOpfs): string[] =>
  fake
    .paths()
    .filter((path) => path.startsWith(`${TEMPORARY_FOLDER}/`))
    .map((path) => path.slice(TEMPORARY_FOLDER.length + 1));

const lockNames = (fake: FakeOpfs): string[] =>
  stagedNames(fake).map((name) => `${LOCK_PREFIX}${name}`);

/** The locks held once a released lock has had time to be handed on. */
async function settledHeld(locks: FakeLocks): Promise<string[]> {
  for (let tick = 0; tick < 10; tick += 1) await Promise.resolve();
  return locks.held();
}

function setup() {
  const fake = makeFakeOpfs();
  const locks = makeFakeLocks();
  const options = { root: fake.root, locks: () => locks };
  return { fake, locks, options, store: createBrowserAppPaths(options).store('data') };
}

/** The root of `fake`, calling `hook` with the name of every directory asked for. */
function rootWatching(fake: FakeOpfs, hook: (directory: string) => void) {
  return async (): Promise<FileSystemDirectoryHandle> => {
    const root = await fake.root();
    return new Proxy(root, {
      get(target, key) {
        if (key === 'getDirectoryHandle') {
          return (name: string, options?: FileSystemGetDirectoryOptions) => {
            hook(name);
            return target.getDirectoryHandle(name, options);
          };
        }
        const member: unknown = Reflect.get(target, key);
        return typeof member === 'function' ? member.bind(target) : member;
      },
    });
  };
}

describe('the Web Lock of a staged file', () => {
  it('is taken before the staged file exists and held while it does', async () => {
    const { fake, locks } = setup();
    const filesAtRequest: number[] = [];
    const watching: LockManagerLike = {
      request: (name, options, callback) => {
        filesAtRequest.push(stagedNames(fake).length);
        return locks.request(name, options, callback);
      },
    };
    const store = createBrowserAppPaths({ root: fake.root, locks: () => watching }).store('data');
    const writer = value(await store.create('a.bin'));

    expect(filesAtRequest).toEqual([0]);
    expect(stagedNames(fake)).toHaveLength(1);
    expect(locks.held()).toEqual(lockNames(fake));
    value(await writer.write(0, pattern(10)));
    expect(locks.held()).toEqual(lockNames(fake));
    await writer.abort();
  });

  it('is exclusive and named for the staged file alone', async () => {
    const { fake, locks, store } = setup();

    const first = value(await store.create('a.bin'));
    const second = value(await store.create('b.bin'));

    expect(stagedNames(fake)).toHaveLength(2);
    expect(locks.held()).toEqual(lockNames(fake).sort());
    expect(new Set(locks.control.requested).size).toBe(2);
    await first.abort();
    expect(await settledHeld(locks)).toEqual(lockNames(fake));
    await second.abort();
    expect(await settledHeld(locks)).toEqual([]);
  });

  it('is held through the move and released once close has settled', async () => {
    const { fake, locks, store } = setup();
    const writer = value(await store.create('a.bin'));
    value(await writer.write(0, pattern(10)));
    let moving = false;
    let finishMove: () => void = () => undefined;
    fake.control.onMove = () => {
      moving = true;
    };
    fake.control.moveGate = new Promise<void>((resolve) => {
      finishMove = resolve;
    });

    const closing = writer.close();
    while (!moving) await Promise.resolve();
    const heldDuringMove = await settledHeld(locks);
    const stagedDuringMove = lockNames(fake);
    finishMove();
    value(await closing);

    expect(stagedDuringMove).toHaveLength(1);
    expect(heldDuringMove).toEqual(stagedDuringMove);
    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });

  it('is released after an abort before close', async () => {
    const { fake, locks, store } = setup();
    const writer = value(await store.create('a.bin'));
    value(await writer.write(0, pattern(10)));

    await writer.abort();

    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });

  it('is released after an abort with a write in flight', async () => {
    const { locks, store } = setup();
    const writer = value(await store.create('a.bin'));
    const pending = writer.write(0, pattern(10));

    await writer.abort();
    await pending;

    expect(await settledHeld(locks)).toEqual([]);
  });

  it('is released after an abort that overtakes close, and not before the close settles', async () => {
    const { fake, locks, store } = setup();
    const writer = value(await store.create('a.bin'));
    value(await writer.write(0, pattern(10)));

    const closing = writer.close();
    const aborting = writer.abort();
    expect(locks.held()).toHaveLength(1);
    await aborting;

    expect(codeOf(await closing)).toBe('aborted');
    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });

  it('is released after a failed write, a failed close, and a failed move', async () => {
    const { fake, locks, store } = setup();
    const failed = value(await store.create('a.bin'));
    fake.control.failNextWrite = 'QuotaExceededError';
    expect(codeOf(await failed.write(0, pattern(10)))).toBe('no-space');
    expect(codeOf(await failed.close())).toBe('no-space');
    expect(locks.held()).toHaveLength(1);
    await failed.abort();
    expect(await settledHeld(locks)).toEqual([]);

    const moving = value(await store.create('b.bin'));
    value(await moving.write(0, pattern(10)));
    fake.control.failNextMove = 'InvalidModificationError';
    expect(codeOf(await moving.close())).toBe('io-error');

    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });

  it('is released when the staged file cannot be created', async () => {
    const fake = makeFakeOpfs();
    const locks = makeFakeLocks();
    const root = async () =>
      ({
        getDirectoryHandle: () => Promise.reject(new DOMException('full', 'QuotaExceededError')),
      }) as unknown as FileSystemDirectoryHandle;
    const store = createBrowserAppPaths({ root, locks: () => locks }).store('data');

    expect(codeOf(await store.create('a.bin'))).toBe('no-space');

    expect(locks.control.requested).toHaveLength(1);
    expect(await settledHeld(locks)).toEqual([]);
    expect(fake.paths()).toEqual([]);
  });

  it('is released even when the staged file cannot be removed, which leaves it for a sweep', async () => {
    const { fake, locks, store } = setup();
    const writer = value(await store.create('a.bin'));
    fake.control.failRemoveIn = {
      directory: TEMPORARY_FOLDER,
      error: 'NoModificationAllowedError',
    };

    await writer.abort();

    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toHaveLength(1);
  });

  it('is skipped where there is no lock manager, and the writer works', async () => {
    const fake = makeFakeOpfs();
    const store = createBrowserAppPaths({ root: fake.root, locks: () => undefined }).store('data');

    const writer = value(await store.create('a.bin'));
    value(await writer.write(0, pattern(10)));
    value(await writer.close());

    expect(fake.paths()).toEqual(['data/a.bin']);
  });

  it('refuses the writer where the request fails, and creates no staged file', async () => {
    const { fake, locks, store } = setup();
    locks.control.failRequest = 'SecurityError';

    expect(codeOf(await store.create('a.bin'))).toBe('io-error');

    expect(locks.control.requested).toHaveLength(1);
    expect(await settledHeld(locks)).toEqual([]);
    expect(fake.paths()).toEqual([]);
  });

  it('refuses the writer of an export, a project file, and a copied asset alike, and leaves nothing', async () => {
    const { fake, locks, options } = setup();
    locks.control.failRequest = 'SecurityError';
    const picker = createBrowserAssetPicker({
      ...options,
      chooseFiles: () => Promise.resolve([new File([pattern(8)], 'a.png')]),
    });

    expect(
      codeOf(
        await createBrowserExportSink(options).open({ suggestedName: 'x', mimeType: 'video/mp4' }),
      ),
    ).toBe('io-error');
    expect(
      codeOf(await createBrowserProjectFiles(options).write('opfs:projects/p.mmproj', '{}')),
    ).toBe('io-error');
    expect(codeOf(await picker.pick('visual'))).toBe('io-error');

    expect(locks.control.requested).toHaveLength(3);
    expect(await settledHeld(locks)).toEqual([]);
    expect(fake.paths()).toEqual([]);
  });

  it('refuses the writer where the request throws before it answers', async () => {
    const fake = makeFakeOpfs();
    const throwing: LockManagerLike = {
      request: () => {
        throw new TypeError('not callable here');
      },
    };
    const store = createBrowserAppPaths({ root: fake.root, locks: () => throwing }).store('data');

    expect(codeOf(await store.create('a.bin'))).toBe('io-error');

    expect(fake.paths()).toEqual([]);
  });

  it('answers aborted, creating no staged file, where the request is aborted', async () => {
    const { fake, locks, store } = setup();
    locks.control.failRequest = 'AbortError';

    expect(codeOf(await store.create('a.bin'))).toBe('aborted');

    expect(await settledHeld(locks)).toEqual([]);
    expect(fake.paths()).toEqual([]);
  });

  it('guards the staged file of an export, a project file, and a copied asset alike', async () => {
    const { fake, locks, options } = setup();
    const heldAtMove: string[][] = [];
    fake.control.onMove = () => {
      heldAtMove.push(locks.held());
    };

    const exporting = value(
      await createBrowserExportSink(options).open({ suggestedName: 'x', mimeType: 'video/mp4' }),
    );
    expect(locks.held()).toHaveLength(1);
    value(await exporting.write(0, pattern(10)));
    value(await exporting.close());
    value(await createBrowserProjectFiles(options).write('opfs:projects/p.mmproj', '{}'));
    const picker = createBrowserAssetPicker({
      ...options,
      chooseFiles: () => Promise.resolve([new File([pattern(8)], 'a.png')]),
    });
    value(await picker.pick('visual'));

    expect(heldAtMove.map((held) => held.length)).toEqual([1, 1, 1]);
    expect(locks.control.requested).toHaveLength(3);
    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });

  it('is released by a copy that fails and is aborted', async () => {
    const { fake, locks, options } = setup();
    fake.control.failNextWrite = 'QuotaExceededError';
    const picker = createBrowserAssetPicker({
      ...options,
      chooseFiles: () => Promise.resolve([new File([pattern(8)], 'a.png')]),
    });

    expect(codeOf(await picker.pick('visual'))).toBe('no-space');

    expect(await settledHeld(locks)).toEqual([]);
    expect(stagedNames(fake)).toEqual([]);
  });
});

describe('an aborted close leaves no staged file', () => {
  type Point =
    | 'before close'
    | 'while the stream closes'
    | 'while the target opens'
    | 'during the move'
    | 'after close';
  const points: readonly Point[] = [
    'before close',
    'while the stream closes',
    'while the target opens',
    'during the move',
    'after close',
  ];

  it.each(points.flatMap((point) => [[point, true] as const, [point, false] as const]))(
    'at %s, with an earlier file: %s',
    async (point, withEarlier) => {
      const fake = makeFakeOpfs();
      const locks = makeFakeLocks();
      let abortNow: () => Promise<void> = () => Promise.resolve();
      let aborting: Promise<void> = Promise.resolve();
      const trigger = (): void => {
        aborting = abortNow();
      };
      const root = rootWatching(fake, (directory) => {
        if (directory === 'data' && point === 'while the target opens') trigger();
      });
      const store = createBrowserAppPaths({ root, locks: () => locks }).store('data');
      if (withEarlier) fake.put('data/a.bin', pattern(30, 1));
      const writer = value(await store.create('a.bin'));
      abortNow = () => writer.abort();
      value(await writer.write(0, pattern(100, 2)));
      if (point === 'during the move') fake.control.onMove = trigger;

      if (point === 'before close') await writer.abort();
      const closing = point === 'before close' ? undefined : writer.close();
      if (point === 'while the stream closes') trigger();
      const closed = closing && (await closing);
      if (point === 'after close') trigger();
      await aborting;

      expect(stagedNames(fake)).toEqual([]);
      expect(await settledHeld(locks)).toEqual([]);
      const kept = fake.read('data/a.bin');
      const moved = point === 'during the move' || point === 'after close';
      if (moved) expect(kept).toEqual(pattern(100, 2));
      else expect(kept).toEqual(withEarlier ? pattern(30, 1) : undefined);
      if (closed) expect(codeOf(closed)).toBe(moved ? 'ok' : 'aborted');
    },
  );
});
