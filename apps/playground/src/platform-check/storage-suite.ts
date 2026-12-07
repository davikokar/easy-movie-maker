import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';
import type { ContractCase, ContractSuite } from '@moviemaker/platform/testing';

import { assert, expectFailure, expectOk, patternBytes, sameBytes } from './assertions';
import { interceptDirectory, quotaExceededStream } from './interception';
import { put, stagedFileNames } from './sandbox';

export interface StorageSubject {
  readonly root: FileSystemDirectoryHandle;
}

const storageCases: readonly ContractCase<StorageSubject>[] = [
  {
    name: 'a writer replaces an existing file with move() and leaves no staged file',
    async run({ root }) {
      const options = { root: async () => root };
      const store = createBrowserAppPaths(options).store('data');
      const access = createBrowserMediaAccess(options);
      await put(store, 'x.bin', patternBytes(100, 1));
      const replacement = patternBytes(300, 2);
      await put(store, 'x.bin', replacement);

      const reader = expectOk(await access.open(store.location('x.bin')), 'open');
      sameBytes(expectOk(await reader.read(0, reader.size), 'read'), replacement, 'the file');
      const listed = expectOk(await store.list(), 'list');
      assert(
        listed.length === 1 && listed[0]?.size === 300,
        'list does not show one 300-byte file',
      );
      const staged = await stagedFileNames(root);
      assert(staged.length === 0, `${staged.length} staged files remain`);
    },
  },
  {
    name: 'abort keeps the earlier file and removes the staged one',
    async run({ root }) {
      const options = { root: async () => root };
      const store = createBrowserAppPaths(options).store('data');
      const access = createBrowserMediaAccess(options);
      const original = patternBytes(100, 1);
      await put(store, 'x.bin', original);

      const writer = expectOk(await store.create('x.bin'), 'create');
      expectOk(await writer.write(0, patternBytes(500, 2)), 'write');
      await writer.abort();

      const reader = expectOk(await access.open(store.location('x.bin')), 'open');
      sameBytes(expectOk(await reader.read(0, reader.size), 'read'), original, 'the file');
      const staged = await stagedFileNames(root);
      assert(staged.length === 0, `${staged.length} staged files remain`);
    },
  },
  {
    name: 'a file written in several positioned chunks reads back by range',
    async run({ root }) {
      const options = { root: async () => root };
      const store = createBrowserAppPaths(options).store('data');
      const access = createBrowserMediaAccess(options);
      const chunk = 1024 * 1024;
      const expected = new Uint8Array(8 * chunk);
      const writer = expectOk(await store.create('big.bin'), 'create');
      for (let index = 0; index < 8; index += 1) {
        const bytes = patternBytes(chunk, index + 1);
        expected.set(bytes, index * chunk);
        expectOk(await writer.write(index * chunk, bytes), `write chunk ${index}`);
      }
      const patch = patternBytes(4096, 99);
      expected.set(patch, 3 * chunk - 100);
      expectOk(await writer.write(3 * chunk - 100, patch), 'overwrite across a chunk border');
      expectOk(await writer.close(), 'close');

      const reader = expectOk(await access.open(store.location('big.bin')), 'open');
      assert(reader.size === expected.length, `size ${reader.size}`);
      for (const [start, end] of [
        [0, expected.length],
        [3 * chunk - 200, 3 * chunk + 200],
        [expected.length - 1, expected.length],
      ] as const) {
        sameBytes(
          expectOk(await reader.read(start, end), `read [${start}, ${end})`),
          expected.subarray(start, end),
          `read [${start}, ${end})`,
        );
      }
    },
  },
  {
    name: 'a snapshot made stale during a read is changed, not io-error',
    async run({ root }) {
      const store = createBrowserAppPaths({ root: async () => root }).store('data');
      await put(store, 'x.bin', patternBytes(5000, 1));

      let snapshots = 0;
      const access = createBrowserMediaAccess({
        root: async () =>
          interceptDirectory(root, {
            async afterSnapshot() {
              snapshots += 1;
              // The second snapshot is the read's: replace the file under it, with the same size.
              if (snapshots === 2) await put(store, 'x.bin', patternBytes(5000, 2));
            },
          }),
      });
      const reader = expectOk(await access.open(store.location('x.bin')), 'open');
      expectFailure(await reader.read(0, 100), 'changed', 'read of a stale snapshot');
      assert(snapshots === 2, `${snapshots} snapshots were taken`);
    },
  },
  {
    name: 'a read of a file replaced between reads is changed when its size or time moved',
    async run({ root }) {
      const store = createBrowserAppPaths({ root: async () => root }).store('data');
      await put(store, 'x.bin', patternBytes(5000, 1));
      const access = createBrowserMediaAccess({ root: async () => root });
      const reader = expectOk(await access.open(store.location('x.bin')), 'open');
      await put(store, 'x.bin', patternBytes(5001, 2));
      expectFailure(await reader.read(0, 100), 'changed', 'read after the file grew');
    },
  },
  {
    name: 'a quota error is no-space, fails the writer, and leaves nothing staged',
    async run({ root }) {
      const store = createBrowserAppPaths({
        root: async () => interceptDirectory(root, { wrapStream: quotaExceededStream }),
      }).store('data');
      const writer = expectOk(await store.create('x.bin'), 'create');
      expectFailure(await writer.write(0, patternBytes(10)), 'no-space', 'write');
      expectFailure(await writer.close(), 'no-space', 'close of a failed writer');
      await writer.abort();
      const staged = await stagedFileNames(root);
      assert(staged.length === 0, `${staged.length} staged files remain`);
      assert(expectOk(await store.list(), 'list').length === 0, 'the file was listed');
    },
  },
  {
    name: 'a missing file system is unsupported for every operation',
    async run() {
      const unavailable = async (): Promise<FileSystemDirectoryHandle> => {
        throw new DOMException('The file system is not available', 'NotSupportedError');
      };
      const options = { root: unavailable };
      const store = createBrowserAppPaths(options).store('data');
      expectFailure(await store.create('x.bin'), 'unsupported', 'create');
      expectFailure(await store.list(), 'unsupported', 'list');
      expectFailure(await store.delete('x.bin'), 'unsupported', 'delete');
      expectFailure(
        await createBrowserMediaAccess(options).open('opfs:data/x.bin'),
        'unsupported',
        'open',
      );
    },
  },
  {
    name: 'the default root is the real origin private file system',
    async run() {
      const store = createBrowserAppPaths().store('cache');
      const name = `platform-check-${crypto.randomUUID()}.bin`;
      const bytes = patternBytes(2048, 4);
      try {
        await put(store, name, bytes);
        const listed = expectOk(await store.list(), 'list').filter((file) => file.name === name);
        assert(listed.length === 1 && listed[0]?.size === 2048, 'the file is not listed once');
        const reader = expectOk(
          await createBrowserMediaAccess().open(store.location(name)),
          'open',
        );
        sameBytes(expectOk(await reader.read(0, reader.size), 'read'), bytes, 'the file');
        reader.close();
      } finally {
        expectOk(await store.delete(name), 'delete');
      }
      const after = expectOk(await store.list(), 'list after delete');
      assert(!after.some((file) => file.name === name), 'the file is still listed after delete');
    },
  },
];

export const storageSuite: ContractSuite<StorageSubject> = {
  name: 'Browser storage',
  cases: storageCases,
};
