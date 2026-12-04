import type { AppPaths, AppStore, MediaAccess, StoredFile } from '../index';
import {
  check,
  failedWith,
  isPlainData,
  patternBytes,
  pause,
  readAll,
  sameBytes,
  sameValue,
  succeeded,
  throwsUsageError,
} from './contract';
import type { ContractSuite } from './contract';
import { writerCases } from './writer-contract';

export interface AppPathsSubject {
  readonly paths: AppPaths;
  /** Reads the locations the stores give. */
  readonly access: MediaAccess;
  /** The store refuses the next write once (no space, an I/O error); where it can. */
  refuseNextWrite?(): void;
}

const validNames = ['fp1-0123456789abcdef', 'movie.mp4', 'a/b/c.bin', 'a/b/c/d/e/f/g/h', '_0'];

const invalidNames: readonly (readonly [string, string])[] = [
  ['the empty name', ''],
  ['a dot segment', '.'],
  ['a dot-dot segment', '..'],
  ['a leading dot-dot', '../x'],
  ['a nested dot-dot', 'a/../x'],
  ['a leading dot', '.hidden'],
  ['upper case', 'Movie.mp4'],
  ['a backslash', 'a\\b'],
  ['an encoded dot-dot', '%2e%2e/x'],
  ['an empty segment', 'a//b'],
  ['a leading slash', '/a'],
  ['a trailing slash', 'a/'],
  ['NUL', 'a\0b'],
  ['a space', 'a b'],
  ['9 segments', 'a/b/c/d/e/f/g/h/i'],
  ['a 129-character segment', 'a'.repeat(129)],
];

async function writeFile(store: AppStore, name: string, bytes: Uint8Array): Promise<StoredFile> {
  const writer = succeeded(await store.create(name), `create ${name}`);
  succeeded(await writer.write(0, bytes), `write ${name}`);
  return succeeded(await writer.close(), `close ${name}`);
}

async function names(store: AppStore): Promise<string[]> {
  return succeeded(await store.list(), 'list')
    .map((file) => file.name)
    .sort();
}

export const appPathsContract: ContractSuite<AppPathsSubject> = {
  name: 'AppPaths',
  cases: [
    {
      name: 'store does no I/O and gives a store for each area',
      async run({ paths }) {
        for (const area of ['data', 'cache', 'recovery'] as const) {
          const store = paths.store(area);
          check(
            typeof store.create === 'function' && !(store instanceof Promise),
            `store(${area}) is not a store`,
          );
        }
      },
    },
    {
      name: 'a valid name has a location, and the areas have different ones',
      async run({ paths }) {
        for (const name of validNames) {
          const location = paths.store('data').location(name);
          check(typeof location === 'string' && location !== '', `no location for ${name}`);
          check(
            location !== paths.store('cache').location(name),
            `the areas share a location for ${name}`,
          );
        }
        const locations = new Set(validNames.map((name) => paths.store('data').location(name)));
        sameValue(locations.size, validNames.length, 'distinct locations');
      },
    },
    {
      name: 'an invalid name is invalid-name for every operation',
      async run({ paths }) {
        const store = paths.store('data');
        for (const [label, name] of invalidNames) {
          await throwsUsageError(
            'invalid-name',
            () => store.location(name),
            `location of ${label}`,
          );
          await throwsUsageError('invalid-name', () => store.create(name), `create of ${label}`);
          await throwsUsageError('invalid-name', () => store.delete(name), `delete of ${label}`);
        }
      },
    },
    {
      name: 'a file is listed and readable only once close resolves',
      async run({ paths, access }) {
        const store = paths.store('cache');
        const bytes = patternBytes(300);
        const writer = succeeded(await store.create('thumbs/a.bin'), 'create');
        succeeded(await writer.write(0, bytes), 'write');
        sameValue(await names(store), [], 'names before close');
        failedWith(
          await access.open(store.location('thumbs/a.bin')),
          'not-found',
          'open before close',
        );
        const closed = succeeded(await writer.close(), 'close');
        sameValue(closed.name, 'thumbs/a.bin', 'the closed file name');
        sameValue(closed.size, 300, 'the closed file size');
        sameValue(await names(store), ['thumbs/a.bin'], 'names after close');
        sameBytes(
          await readAll(access, store.location('thumbs/a.bin'), 'read after close'),
          bytes,
          'the file',
        );
      },
    },
    {
      name: 'list gives the size and modification time of every closed file',
      async run({ paths }) {
        const store = paths.store('data');
        await writeFile(store, 'a', patternBytes(10));
        await writeFile(store, 'b/c', patternBytes(20));
        await writeFile(store, 'd', new Uint8Array(0));
        const listed = succeeded(await store.list(), 'list');
        isPlainData(listed, 'the list');
        const byName = new Map(listed.map((file) => [file.name, file]));
        sameValue(listed.length, 3, 'files listed');
        sameValue(byName.get('a')?.size, 10, 'size of a');
        sameValue(byName.get('b/c')?.size, 20, 'size of b/c');
        sameValue(byName.get('d')?.size, 0, 'size of d');
        for (const file of listed) {
          check(
            Number.isSafeInteger(file.modified) && file.modified > 0,
            `modified of ${file.name} is not a time`,
          );
        }
      },
    },
    {
      name: 'a closed file replaces an earlier one only when close resolves',
      async run({ paths, access }) {
        const store = paths.store('data');
        const location = store.location('movie.bin');
        const first = patternBytes(100, 1);
        const second = patternBytes(40, 2);
        await writeFile(store, 'movie.bin', first);
        const writer = succeeded(await store.create('movie.bin'), 'create again');
        succeeded(await writer.write(0, second), 'write the replacement');
        sameBytes(
          await readAll(access, location, 'read during'),
          first,
          'the file while the replacement is written',
        );
        succeeded(await writer.close(), 'close the replacement');
        sameBytes(
          await readAll(access, location, 'read after'),
          second,
          'the file after the replacement closed',
        );
        sameValue(succeeded(await store.list(), 'list').length, 1, 'files listed');
      },
    },
    {
      name: 'abort leaves nothing under the name',
      async run({ paths, access }) {
        const store = paths.store('cache');
        const writer = succeeded(await store.create('partial.bin'), 'create');
        succeeded(await writer.write(0, patternBytes(500)), 'write');
        await writer.abort();
        sameValue(await names(store), [], 'names after abort');
        failedWith(
          await access.open(store.location('partial.bin')),
          'not-found',
          'open after abort',
        );
      },
    },
    {
      name: 'abort leaves the earlier file untouched',
      async run({ paths, access }) {
        const store = paths.store('cache');
        const earlier = patternBytes(100, 1);
        await writeFile(store, 'entry.bin', earlier);
        const writer = succeeded(await store.create('entry.bin'), 'create again');
        succeeded(await writer.write(0, patternBytes(500, 2)), 'write');
        await writer.abort();
        sameBytes(
          await readAll(access, store.location('entry.bin'), 'read'),
          earlier,
          'the earlier file',
        );
        sameValue(await names(store), ['entry.bin'], 'names');
      },
    },
    {
      name: 'abort during close leaves the earlier file untouched',
      async run({ paths, access }) {
        const store = paths.store('cache');
        const earlier = patternBytes(100, 1);
        await writeFile(store, 'entry.bin', earlier);
        const writer = succeeded(await store.create('entry.bin'), 'create again');
        succeeded(await writer.write(0, patternBytes(500, 2)), 'write');
        const closing = writer.close();
        await writer.abort();
        failedWith(await closing, 'aborted', 'close that was aborted');
        sameBytes(
          await readAll(access, store.location('entry.bin'), 'read'),
          earlier,
          'the earlier file',
        );
        sameValue(await names(store), ['entry.bin'], 'names');
      },
    },
    {
      name: 'an abort at any point of a close leaves the earlier file or the whole replacement, never a missing or partial file',
      async run({ paths, access }) {
        const store = paths.store('cache');
        const earlier = patternBytes(100, 1);
        const replacement = patternBytes(500, 2);
        // Microtask turns reach the early steps of a close, timers the later ones.
        const abortAfter: readonly (readonly [turns: number, milliseconds: number])[] = [
          ...[0, 1, 2, 4, 8, 16].map((turns) => [turns, 0] as const),
          ...[0, 2, 8].map((milliseconds) => [16, milliseconds] as const),
        ];
        for (const [turns, milliseconds] of abortAfter) {
          const when = `an abort after ${turns} turns and ${milliseconds} ms`;
          await writeFile(store, 'entry.bin', earlier);
          const writer = succeeded(await store.create('entry.bin'), `create again, ${when}`);
          succeeded(await writer.write(0, replacement), `write, ${when}`);
          const closing = writer.close();
          for (let turn = 0; turn < turns; turn += 1) await Promise.resolve();
          if (milliseconds > 0) await pause(milliseconds);
          await writer.abort();
          const closed = await closing;
          if (!closed.ok) failedWith(closed, 'aborted', `close, ${when}`);
          sameBytes(
            await readAll(access, store.location('entry.bin'), `read, ${when}`),
            closed.ok ? replacement : earlier,
            `the file under the name, ${when}`,
          );
          sameValue(await names(store), ['entry.bin'], `names, ${when}`);
        }
      },
    },
    {
      name: 'the areas are separate',
      async run({ paths, access }) {
        await writeFile(paths.store('data'), 'x', patternBytes(5));
        sameValue(await names(paths.store('cache')), [], 'cache names');
        sameValue(await names(paths.store('recovery')), [], 'recovery names');
        failedWith(
          await access.open(paths.store('cache').location('x')),
          'not-found',
          'open in the other area',
        );
      },
    },
    {
      name: 'delete removes a file, and a missing name is not a failure',
      async run({ paths, access }) {
        const store = paths.store('data');
        succeeded(await store.delete('never-existed'), 'delete of a missing name');
        await writeFile(store, 'gone.bin', patternBytes(5));
        succeeded(await store.delete('gone.bin'), 'delete');
        sameValue(await names(store), [], 'names after delete');
        failedWith(await access.open(store.location('gone.bin')), 'not-found', 'open after delete');
        succeeded(await store.delete('gone.bin'), 'delete again');
      },
    },
    ...writerCases<AppPathsSubject, StoredFile>(({ paths, access, refuseNextWrite }) => {
      const store = paths.store('data');
      return {
        start: async () => succeeded(await store.create('out.bin'), 'create'),
        finished: (closed) =>
          readAll(access, store.location(closed.name), 'read the finished file'),
        visibleFiles: async () => succeeded(await store.list(), 'list').length,
        refuseNextWrite,
      };
    }),
  ],
};
