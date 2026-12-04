import { describe, expect, it, vi } from 'vitest';

import { PlatformUsageError } from '../index';
import type { AppStore, PlatformResult, PlatformUsageErrorCode, StoredFile } from '../index';
import { createBrowserAppPaths, createBrowserMediaAccess } from './index';
import { ABORTED, failureOf, raceAbort, TEMPORARY_FOLDER } from './opfs';

// ----- A fake origin private file system: a tree of directories and files that behaves as the spec describes -----

interface FakeFile {
  kind: 'file';
  bytes: Uint8Array<ArrayBuffer>;
  modified: number;
}
interface FakeDirectory {
  kind: 'directory';
  children: Map<string, FakeFile | FakeDirectory>;
}

function domError(name: string): DOMException {
  return new DOMException(`${name} from the fake file system`, name);
}

function makeFakeOpfs() {
  const control = {
    clock: 1_700_000_000_000,
    rootCalls: 0,
    getFileCalls: 0,
    quotaBytes: Number.POSITIVE_INFINITY,
    failNextWrite: undefined as string | undefined,
    failNextMove: undefined as string | undefined,
    moveAvailable: true,
  };
  const top: FakeDirectory = { kind: 'directory', children: new Map() };
  const tick = (): Promise<void> => Promise.resolve();

  class WritableStream {
    private buffer = new Uint8Array(0);

    constructor(private readonly target: FakeFile) {}

    async write(chunk: { type: string; position: number; data: Uint8Array }): Promise<void> {
      const copy = chunk.data.slice();
      await tick();
      if (control.failNextWrite) {
        const name = control.failNextWrite;
        control.failNextWrite = undefined;
        throw domError(name);
      }
      const end = chunk.position + copy.length;
      if (end > control.quotaBytes) throw domError('QuotaExceededError');
      if (end > this.buffer.length) {
        const grown = new Uint8Array(end);
        grown.set(this.buffer);
        this.buffer = grown;
      }
      this.buffer.set(copy, chunk.position);
    }

    async close(): Promise<void> {
      await tick();
      this.target.bytes = this.buffer;
      control.clock += 1;
      this.target.modified = control.clock;
    }

    async abort(): Promise<void> {
      await tick();
      this.buffer = new Uint8Array(0);
    }
  }

  class FileHandle {
    readonly kind = 'file';

    constructor(
      private parent: FakeDirectory,
      public name: string,
    ) {
      if (!control.moveAvailable) Object.defineProperty(this, 'move', { value: undefined });
    }

    private lookup(): FakeFile {
      const node = this.parent.children.get(this.name);
      if (node?.kind !== 'file') throw domError('NotFoundError');
      return node;
    }

    async getFile(): Promise<File> {
      await tick();
      control.getFileCalls += 1;
      const file = this.lookup();
      return new File([file.bytes], this.name, { lastModified: file.modified });
    }

    async createWritable(): Promise<WritableStream> {
      await tick();
      return new WritableStream(this.lookup());
    }

    async move(destination: DirectoryHandle, name: string): Promise<void> {
      await tick();
      if (control.failNextMove) {
        const failure = control.failNextMove;
        control.failNextMove = undefined;
        throw domError(failure);
      }
      const file = this.lookup();
      destination.node.children.set(name, file);
      if (destination.node !== this.parent || name !== this.name) {
        this.parent.children.delete(this.name);
      }
      this.parent = destination.node;
      this.name = name;
    }
  }

  class DirectoryHandle {
    readonly kind = 'directory';

    constructor(
      readonly node: FakeDirectory,
      readonly name: string,
    ) {}

    async getDirectoryHandle(name: string, options: { create?: boolean } = {}) {
      await tick();
      let child = this.node.children.get(name);
      if (!child) {
        if (!options.create) throw domError('NotFoundError');
        child = { kind: 'directory', children: new Map() };
        this.node.children.set(name, child);
      }
      if (child.kind !== 'directory') throw domError('TypeMismatchError');
      return new DirectoryHandle(child, name);
    }

    async getFileHandle(name: string, options: { create?: boolean } = {}) {
      await tick();
      let child = this.node.children.get(name);
      if (!child) {
        if (!options.create) throw domError('NotFoundError');
        control.clock += 1;
        child = { kind: 'file', bytes: new Uint8Array(0), modified: control.clock };
        this.node.children.set(name, child);
      }
      if (child.kind !== 'file') throw domError('TypeMismatchError');
      return new FileHandle(this.node, name);
    }

    async removeEntry(name: string, options: { recursive?: boolean } = {}): Promise<void> {
      await tick();
      const child = this.node.children.get(name);
      if (!child) throw domError('NotFoundError');
      if (child.kind === 'directory' && child.children.size > 0 && !options.recursive) {
        throw domError('InvalidModificationError');
      }
      this.node.children.delete(name);
    }

    async *entries() {
      await tick();
      for (const [name, child] of [...this.node.children]) {
        yield [
          name,
          child.kind === 'directory'
            ? new DirectoryHandle(child, name)
            : new FileHandle(this.node, name),
        ] as const;
      }
    }
  }

  const directoryAt = (path: string, create: boolean): FakeDirectory | undefined => {
    let node = top;
    for (const segment of path.split('/').filter((part) => part !== '')) {
      let child = node.children.get(segment);
      if (!child && create) {
        child = { kind: 'directory', children: new Map() };
        node.children.set(segment, child);
      }
      if (child?.kind !== 'directory') return undefined;
      node = child;
    }
    return node;
  };

  const split = (path: string) => {
    const segments = path.split('/');
    return {
      directory: segments.slice(0, -1).join('/'),
      leaf: segments[segments.length - 1] as string,
    };
  };

  const paths = (): string[] => {
    const found: string[] = [];
    const walk = (directory: FakeDirectory, prefix: string): void => {
      for (const [name, child] of directory.children) {
        if (child.kind === 'directory') walk(child, `${prefix}${name}/`);
        else found.push(`${prefix}${name}`);
      }
    };
    walk(top, '');
    return found.sort();
  };

  return {
    control,
    paths,
    /** Puts a file in place as another page or an earlier session would have. */
    put(path: string, bytes: Uint8Array, options: { keepModified?: boolean } = {}): void {
      const { directory, leaf } = split(path);
      const target = directoryAt(directory, true);
      const existing = target?.children.get(leaf);
      control.clock += 1;
      target?.children.set(leaf, {
        kind: 'file',
        bytes: bytes.slice(),
        modified:
          options.keepModified && existing?.kind === 'file' ? existing.modified : control.clock,
      });
    },
    read(path: string): Uint8Array | undefined {
      const { directory, leaf } = split(path);
      const node = directoryAt(directory, false)?.children.get(leaf);
      return node?.kind === 'file' ? node.bytes : undefined;
    },
    root: async (): Promise<FileSystemDirectoryHandle> => {
      control.rootCalls += 1;
      return new DirectoryHandle(top, '') as unknown as FileSystemDirectoryHandle;
    },
  };
}

// ----- Helpers -----

function setup() {
  const fake = makeFakeOpfs();
  return {
    fake,
    paths: createBrowserAppPaths({ root: fake.root }),
    access: createBrowserMediaAccess({ root: fake.root }),
  };
}

function pattern(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

function value<T>(result: PlatformResult<T>): T {
  if (!result.ok) throw new Error(`failed with ${result.failure.code}: ${result.failure.message}`);
  return result.value;
}

function codeOf(result: PlatformResult<unknown>): string {
  return result.ok ? 'ok' : result.failure.code;
}

const usageError = (code: PlatformUsageErrorCode) =>
  expect.objectContaining({ name: PlatformUsageError.name, code });

async function storeFile(store: AppStore, name: string, data: Uint8Array): Promise<StoredFile> {
  const writer = value(await store.create(name));
  value(await writer.write(0, data));
  return value(await writer.close());
}

const leftovers = (fake: ReturnType<typeof makeFakeOpfs>): string[] =>
  fake.paths().filter((path) => path.startsWith(`${TEMPORARY_FOLDER}/`));

// ----- The fake itself -----

describe('the fake file system', () => {
  it('keeps a written file hidden until its stream closes, then moves it over an existing one', async () => {
    const fake = makeFakeOpfs();
    const root = await fake.root();
    const directory = await root.getDirectoryHandle('d', { create: true });
    const staged = await root.getFileHandle('staged', { create: true });
    const stream = await staged.createWritable();
    await stream.write({ type: 'write', position: 0, data: pattern(5) });
    expect(fake.read('staged')?.length).toBe(0);
    await stream.close();
    fake.put('d/target', pattern(2, 2));

    await (staged as unknown as { move(d: unknown, n: string): Promise<void> }).move(
      directory,
      'target',
    );

    expect(fake.read('d/target')).toEqual(pattern(5));
    expect(fake.read('staged')).toBeUndefined();
  });
});

// ----- opfs helpers -----

describe('failureOf', () => {
  it.each([
    ['NotFoundError', 'not-found'],
    ['QuotaExceededError', 'no-space'],
    ['NotSupportedError', 'unsupported'],
    ['SecurityError', 'io-error'],
    ['InvalidStateError', 'io-error'],
  ])('answers a %s as %s', (name, code) => {
    expect(failureOf(new DOMException('detail', name)).code).toBe(code);
  });

  it('names the error in the message of an io-error', () => {
    expect(failureOf(new DOMException('detail', 'SecurityError')).message).toContain(
      'SecurityError',
    );
  });

  it('rethrows what is not a DOMException', () => {
    expect(() => failureOf(new TypeError('a bug'))).toThrow(TypeError);
  });
});

describe('raceAbort', () => {
  it('gives the outcome of work that finishes first', async () => {
    const controller = new AbortController();

    expect(await raceAbort(Promise.resolve(7), controller.signal)).toBe(7);
  });

  it('gives ABORTED when the signal aborts first, and drops a later rejection', async () => {
    const controller = new AbortController();
    let fail: (error: Error) => void = () => undefined;
    const work = new Promise<number>((_resolve, reject) => {
      fail = reject;
    });

    const raced = raceAbort(work, controller.signal);
    controller.abort();
    const outcome = await raced;
    fail(new Error('too late'));
    await Promise.resolve();

    expect(outcome).toBe(ABORTED);
  });

  it('gives ABORTED for a signal already aborted', async () => {
    expect(await raceAbort(Promise.resolve(1), AbortSignal.abort())).toBe(ABORTED);
  });

  it('rejects when the work fails first', async () => {
    await expect(
      raceAbort(Promise.reject(new Error('boom')), new AbortController().signal),
    ).rejects.toThrow('boom');
  });
});

// ----- AppPaths -----

const invalidNames: readonly (readonly [string, string])[] = [
  ['the empty name', ''],
  ['a dot segment', '.'],
  ['a dot-dot segment', '..'],
  ['a leading dot-dot', '../x'],
  ['a nested dot-dot', 'a/../x'],
  ['a leading dot', '.hidden'],
  ['the temporary folder', '.tmp/x'],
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

describe('AppPaths over a fake origin private file system', () => {
  it('does no I/O to give a store or a location', () => {
    const { fake, paths } = setup();

    const store = paths.store('data');
    store.location('movie.mp4');

    expect(fake.control.rootCalls).toBe(0);
  });

  it('gives opfs:<area>/<name>, a different location in each area', () => {
    const { paths } = setup();

    expect(paths.store('data').location('a/b.bin')).toBe('opfs:data/a/b.bin');
    expect(paths.store('cache').location('a/b.bin')).toBe('opfs:cache/a/b.bin');
    expect(paths.store('recovery').location('a/b.bin')).toBe('opfs:recovery/a/b.bin');
  });

  it.each(invalidNames)(
    'throws invalid-name for %s in location, create, and delete',
    async (_label, name) => {
      const store = setup().paths.store('data');

      expect(() => store.location(name)).toThrow(usageError('invalid-name'));
      await expect(store.create(name)).rejects.toEqual(usageError('invalid-name'));
      await expect(store.delete(name)).rejects.toEqual(usageError('invalid-name'));
    },
  );

  it('lists and reads a file only once close resolves', async () => {
    const { paths, access } = setup();
    const store = paths.store('cache');
    const data = pattern(300);
    const writer = value(await store.create('thumbs/a.bin'));
    value(await writer.write(0, data));

    expect(value(await store.list())).toEqual([]);
    expect(codeOf(await access.open(store.location('thumbs/a.bin')))).toBe('not-found');
    const closed = value(await writer.close());

    expect(closed.name).toBe('thumbs/a.bin');
    expect(closed.size).toBe(300);
    expect(value(await store.list())).toEqual([closed]);
    const reader = value(await access.open(store.location('thumbs/a.bin')));
    expect(value(await reader.read(0, 300))).toEqual(data);
  });

  it('lists the size and modification time of every closed file as plain data', async () => {
    const { paths } = setup();
    const store = paths.store('data');
    await storeFile(store, 'a', pattern(10));
    await storeFile(store, 'b/c', pattern(20));
    await storeFile(store, 'd', new Uint8Array(0));

    const listed = value(await store.list());

    expect(structuredClone(listed)).toEqual(listed);
    expect(listed.map((file) => [file.name, file.size]).sort()).toEqual([
      ['a', 10],
      ['b/c', 20],
      ['d', 0],
    ]);
    expect(listed.every((file) => Number.isSafeInteger(file.modified) && file.modified > 0)).toBe(
      true,
    );
  });

  it('keeps the earlier file readable while a replacement is written, then swaps on close', async () => {
    const { paths, access } = setup();
    const store = paths.store('data');
    const location = store.location('movie.bin');
    await storeFile(store, 'movie.bin', pattern(100, 1));
    const writer = value(await store.create('movie.bin'));
    value(await writer.write(0, pattern(40, 2)));

    const during = value(await access.open(location));
    expect(value(await during.read(0, 100))).toEqual(pattern(100, 1));
    value(await writer.close());

    const after = value(await access.open(location));
    expect(value(await after.read(0, 40))).toEqual(pattern(40, 2));
    expect(value(await store.list())).toHaveLength(1);
  });

  it('leaves nothing under the name, and no staged file, after abort', async () => {
    const { fake, paths, access } = setup();
    const store = paths.store('cache');
    const writer = value(await store.create('partial.bin'));
    value(await writer.write(0, pattern(500)));

    await writer.abort();

    expect(value(await store.list())).toEqual([]);
    expect(codeOf(await access.open(store.location('partial.bin')))).toBe('not-found');
    expect(leftovers(fake)).toEqual([]);
  });

  it('leaves the earlier file untouched after abort', async () => {
    const { fake, paths } = setup();
    const store = paths.store('cache');
    await storeFile(store, 'entry.bin', pattern(100, 1));
    const writer = value(await store.create('entry.bin'));
    value(await writer.write(0, pattern(500, 2)));

    await writer.abort();

    expect(fake.read('cache/entry.bin')).toEqual(pattern(100, 1));
    expect(leftovers(fake)).toEqual([]);
  });

  it('keeps the areas in separate folders', async () => {
    const { fake, paths, access } = setup();
    await storeFile(paths.store('data'), 'x', pattern(5));

    expect(value(await paths.store('cache').list())).toEqual([]);
    expect(value(await paths.store('recovery').list())).toEqual([]);
    expect(codeOf(await access.open(paths.store('cache').location('x')))).toBe('not-found');
    expect(fake.paths()).toEqual(['data/x']);
  });

  it('deletes a file, and a missing name or area is not a failure', async () => {
    const { paths, access } = setup();
    const store = paths.store('data');
    value(await store.delete('never-existed'));
    await storeFile(store, 'dir/gone.bin', pattern(5));

    value(await store.delete('dir/gone.bin'));
    value(await store.delete('dir/gone.bin'));

    expect(value(await store.list())).toEqual([]);
    expect(codeOf(await access.open(store.location('dir/gone.bin')))).toBe('not-found');
  });

  it('never lists a staged file left by a crash, nor a name no store could give', async () => {
    const { fake, paths } = setup();
    fake.put(`${TEMPORARY_FOLDER}/crashed`, pattern(9));
    fake.put('data/Upper.bin', pattern(9));
    fake.put('data/.hidden', pattern(9));
    fake.put('data/ok/inner.bin', pattern(9));

    const listed = value(await paths.store('data').list());

    expect(listed.map((file) => file.name)).toEqual(['ok/inner.bin']);
  });

  it('answers a missing file system root as a failure of every operation', async () => {
    const paths = createBrowserAppPaths({
      root: async () => {
        throw new DOMException('denied', 'SecurityError');
      },
    });
    const store = paths.store('data');

    expect(codeOf(await store.list())).toBe('io-error');
    expect(codeOf(await store.create('a'))).toBe('io-error');
    expect(codeOf(await store.delete('a'))).toBe('io-error');
  });

  it('answers unsupported where the page has no origin private file system', async () => {
    const store = createBrowserAppPaths().store('data');

    expect(codeOf(await store.list())).toBe('unsupported');
  });

  it('answers no-space when a write runs over the quota', async () => {
    const { fake, paths } = setup();
    const writer = value(await paths.store('data').create('big.bin'));
    fake.control.quotaBytes = 100;

    expect(codeOf(await writer.write(0, pattern(200)))).toBe('no-space');
  });

  describe('its writer', () => {
    async function open(name = 'out.bin') {
      const context = setup();
      const store = context.paths.store('data');
      const writer = value(await store.create(name));
      const finished = async (closed: StoredFile) => {
        const reader = value(await context.access.open(store.location(closed.name)));
        return value(await reader.read(0, reader.size));
      };
      return { ...context, store, writer, finished };
    }

    it('reads sequential writes back in order', async () => {
      const { writer, finished } = await open();
      value(await writer.write(0, pattern(100, 1)));
      value(await writer.write(100, pattern(50, 2)));

      const closed = value(await writer.close());

      const expected = new Uint8Array(150);
      expected.set(pattern(100, 1), 0);
      expected.set(pattern(50, 2), 100);
      expect(await finished(closed)).toEqual(expected);
    });

    it('reads a gap back as zero bytes', async () => {
      const { writer, finished } = await open();
      value(await writer.write(100, pattern(10, 3)));

      const closed = value(await writer.close());

      const expected = new Uint8Array(110);
      expected.set(pattern(10, 3), 100);
      expect(await finished(closed)).toEqual(expected);
    });

    it('lets a later write overwrite an earlier one', async () => {
      const { writer, finished } = await open();
      value(await writer.write(8, pattern(8, 1)));
      value(await writer.write(0, pattern(12, 2)));
      value(await writer.write(4, new Uint8Array([9, 9])));

      const closed = value(await writer.close());

      const expected = new Uint8Array(16);
      expected.set(pattern(8, 1), 8);
      expected.set(pattern(12, 2), 0);
      expected.set([9, 9], 4);
      expect(await finished(closed)).toEqual(expected);
    });

    it('leaves the caller its buffer, whole and unshared, once a write settles', async () => {
      const { writer, finished } = await open();
      const data = pattern(64, 4);
      const original = data.slice();
      value(await writer.write(0, data));

      expect(data.byteLength).toBe(64);
      data.fill(0xff);
      const closed = value(await writer.close());

      expect(await finished(closed)).toEqual(original);
    });

    it('writes only the view of a buffer that is a window into a larger one', async () => {
      const { writer, finished } = await open();
      const backing = pattern(32, 5);

      value(await writer.write(0, backing.subarray(8, 16)));
      const closed = value(await writer.close());

      expect(await finished(closed)).toEqual(backing.slice(8, 16));
    });

    it('rejects a second write before the first settles with busy', async () => {
      const { writer, finished } = await open();
      const first = writer.write(0, pattern(10, 1));

      const second = writer.write(10, pattern(10, 2));
      const closing = writer.close();

      await expect(second).rejects.toEqual(usageError('busy'));
      await expect(closing).rejects.toEqual(usageError('busy'));
      value(await first);
      value(await writer.write(10, pattern(10, 2)));
      const closed = value(await writer.close());

      expect((await finished(closed)).length).toBe(20);
    });

    it.each([
      ['a negative position', -1],
      ['a fractional position', 1.5],
      ['a NaN position', Number.NaN],
      ['an infinite position', Number.POSITIVE_INFINITY],
      ['an unsafe position', Number.MAX_SAFE_INTEGER + 2],
    ])('rejects %s with invalid-range', async (_label, position) => {
      const { writer } = await open();

      await expect(writer.write(position, pattern(4))).rejects.toEqual(usageError('invalid-range'));
    });

    it('closes with no writes to an empty file', async () => {
      const { writer, finished } = await open();

      const closed = value(await writer.close());

      expect(closed.size).toBe(0);
      expect((await finished(closed)).length).toBe(0);
    });

    it('stages nothing once closed, and a closed writer throws closed', async () => {
      const { fake, writer } = await open();
      value(await writer.write(0, pattern(8)));
      value(await writer.close());

      expect(leftovers(fake)).toEqual([]);
      await expect(writer.write(8, pattern(8))).rejects.toEqual(usageError('closed'));
      await expect(writer.close()).rejects.toEqual(usageError('closed'));
      await writer.abort();
      expect(fake.paths()).toEqual(['data/out.bin']);
    });

    it('removes everything on abort, idempotently, and then throws closed', async () => {
      const { fake, writer } = await open();
      value(await writer.write(0, pattern(1000)));
      value(await writer.write(1000, pattern(1000)));

      await writer.abort();
      await writer.abort();

      expect(fake.paths()).toEqual([]);
      await expect(writer.write(0, pattern(10))).rejects.toEqual(usageError('closed'));
      await expect(writer.close()).rejects.toEqual(usageError('closed'));
    });

    it('removes the staged file on an abort before any write', async () => {
      const { fake, writer } = await open();

      await writer.abort();

      expect(fake.paths()).toEqual([]);
    });

    it('settles a write in flight at abort and leaves nothing', async () => {
      const { fake, writer } = await open();
      const pending = writer.write(0, pattern(10));

      await writer.abort();
      await pending;

      expect(fake.paths()).toEqual([]);
    });

    it('fails every later write and close with the first failure, and abort still cleans up', async () => {
      const { fake, writer } = await open();
      fake.control.failNextWrite = 'QuotaExceededError';

      const first = await writer.write(0, pattern(10));
      const second = await writer.write(10, pattern(10));
      const closing = await writer.close();

      expect(codeOf(first)).toBe('no-space');
      expect(second).toEqual(first);
      expect(closing).toEqual(first);
      await writer.abort();
      expect(fake.paths()).toEqual([]);
    });

    it('answers a failed move at close as a failure and leaves no file', async () => {
      const { fake, writer } = await open();
      value(await writer.write(0, pattern(10)));
      fake.control.failNextMove = 'InvalidModificationError';

      const closing = await writer.close();

      expect(codeOf(closing)).toBe('io-error');
      expect(fake.paths()).toEqual([]);
    });

    it('answers unsupported at close where handles cannot move, and leaves no file', async () => {
      const context = setup();
      context.fake.control.moveAvailable = false;
      const writer = value(await context.paths.store('data').create('x.bin'));
      value(await writer.write(0, pattern(10)));

      const closing = await writer.close();

      expect(codeOf(closing)).toBe('unsupported');
      expect(context.fake.paths()).toEqual([]);
    });
  });
});

// ----- MediaAccess over stored files -----

const SIZE = 1000;

async function seeded(size = SIZE) {
  const context = setup();
  const data = pattern(size);
  context.fake.put('media/seed.bin', data);
  const location = 'opfs:media/seed.bin';
  const reader = value(await context.access.open(location));
  return { ...context, data, location, reader };
}

describe('MediaAccess over a fake origin private file system', () => {
  it('opens with one getFile and no read of the content', async () => {
    const { fake, reader } = await seeded();

    expect(reader.size).toBe(SIZE);
    expect(fake.control.getFileCalls).toBe(1);
  });

  it('gives an empty file size 0 and an empty read', async () => {
    const { reader } = await seeded(0);

    expect(reader.size).toBe(0);
    expect(value(await reader.read(0, 0)).length).toBe(0);
  });

  it.each([
    [0, 1],
    [0, SIZE],
    [SIZE - 1, SIZE],
    [10, 500],
    [499, 501],
    [999, 1000],
  ])('reads exactly the bytes of [%i, %i)', async (start, end) => {
    const { reader, data } = await seeded();

    expect(value(await reader.read(start, end))).toEqual(data.slice(start, end));
  });

  it('resolves an empty range with no I/O', async () => {
    const { fake, reader } = await seeded();
    const before = fake.control.getFileCalls;

    for (const at of [0, 500, SIZE]) expect(value(await reader.read(at, at)).length).toBe(0);

    expect(fake.control.getFileCalls).toBe(before);
  });

  it('gives every read a fresh buffer exactly its range', async () => {
    const { reader, data } = await seeded();
    const first = value(await reader.read(10, 20));
    const second = value(await reader.read(10, 20));

    expect(first.buffer).not.toBe(second.buffer);
    expect(first.byteOffset).toBe(0);
    expect(first.buffer.byteLength).toBe(10);
    first.fill(0);
    expect(second).toEqual(data.slice(10, 20));
    expect(value(await reader.read(10, 20))).toEqual(data.slice(10, 20));
  });

  it.each([
    ['a negative start', -1, 5],
    ['a negative end', 0, -1],
    ['an end before the start', 5, 4],
    ['an end past the size', 0, SIZE + 1],
    ['a start past the size', SIZE + 1, SIZE + 1],
    ['a fractional start', 0.5, 5],
    ['a fractional end', 0, 5.5],
    ['a NaN start', Number.NaN, 5],
    ['an infinite end', 0, Number.POSITIVE_INFINITY],
  ])('rejects %s with invalid-range and stays usable', async (_label, start, end) => {
    const { reader, data } = await seeded();

    await expect(reader.read(start, end)).rejects.toEqual(usageError('invalid-range'));

    expect(value(await reader.read(0, 4))).toEqual(data.slice(0, 4));
  });

  it('gives overlapping reads each their own range', async () => {
    const { reader, data } = await seeded();
    const ranges = [
      [0, 100],
      [50, 150],
      [900, 1000],
      [0, SIZE],
      [100, 101],
      [500, 800],
      [499, 500],
      [250, 750],
    ] as const;

    const results = await Promise.all(ranges.map(([start, end]) => reader.read(start, end)));

    const wrong = results.flatMap((result, index) => {
      const [start, end] = ranges[index] as readonly [number, number];
      const got = value(result);
      return got.length === end - start && got.every((byte, at) => byte === data[start + at])
        ? []
        : [`[${start}, ${end})`];
    });
    expect(wrong).toEqual([]);
  });

  it('answers a missing file, a missing folder, and a directory as failures', async () => {
    const { fake, access } = setup();
    fake.put('media/dir/inner.bin', pattern(3));

    expect(codeOf(await access.open('opfs:media/missing.bin'))).toBe('not-found');
    expect(codeOf(await access.open('opfs:cache/missing.bin'))).toBe('not-found');
    expect(codeOf(await access.open('opfs:media/dir'))).toBe('io-error');
  });

  it.each([
    ['another origin', 'https://elsewhere.invalid/secret.bin'],
    ['a protocol-relative URL', '//elsewhere.invalid/secret.bin'],
    ['the temporary folder', `opfs:${TEMPORARY_FOLDER}/0b1f`],
    ['a dot-dot name', 'opfs:data/../x'],
    ['an unknown folder', 'opfs:other/x'],
    ['an upper-case name', 'opfs:data/Movie.mp4'],
    ['a relative path', 'a/b.mp4'],
  ])('refuses %s with permission-denied, before any I/O', async (_label, location) => {
    const { fake, access } = setup();

    expect(codeOf(await access.open(location))).toBe('permission-denied');
    expect(fake.control.rootCalls).toBe(0);
  });

  it('answers a location on the origin as unsupported until HTTP reads exist', async () => {
    const { fake, access } = setup();

    expect(codeOf(await access.open('/assets/index.html'))).toBe('unsupported');
    expect(fake.control.rootCalls).toBe(0);
  });

  it('answers an already aborted signal as aborted with no I/O', async () => {
    const { fake, access, reader } = await seeded();
    const before = fake.control.getFileCalls;

    expect(codeOf(await access.open('opfs:media/seed.bin', { signal: AbortSignal.abort() }))).toBe(
      'aborted',
    );
    expect(codeOf(await reader.read(0, 10, { signal: AbortSignal.abort() }))).toBe('aborted');
    expect(fake.control.getFileCalls).toBe(before);
  });

  it('answers an abort during open as aborted', async () => {
    const { access } = await seeded();
    const controller = new AbortController();

    const pending = access.open('opfs:media/seed.bin', { signal: controller.signal });
    controller.abort();

    expect(codeOf(await pending)).toBe('aborted');
  });

  it('answers an abort during a read as aborted', async () => {
    const { reader } = await seeded();
    const controller = new AbortController();

    const pending = reader.read(0, SIZE, { signal: controller.signal });
    controller.abort();

    expect(codeOf(await pending)).toBe('aborted');
  });

  it('closes idempotently, throws closed on a later read, and aborts a read in flight', async () => {
    const { reader } = await seeded();
    const pending = reader.read(0, SIZE);

    reader.close();
    reader.close();

    expect(codeOf(await pending)).toBe('aborted');
    await expect(reader.read(0, 10)).rejects.toEqual(usageError('closed'));
  });

  it('answers changed when the file grew with the same modification time, or was replaced by one of the same size', async () => {
    const grown = await seeded();
    grown.fake.put('media/seed.bin', pattern(SIZE + 10, 5), { keepModified: true });
    const replaced = await seeded();
    replaced.fake.put('media/seed.bin', pattern(SIZE, 9));

    expect(codeOf(await grown.reader.read(0, 10))).toBe('changed');
    expect(codeOf(await replaced.reader.read(0, 10))).toBe('changed');
  });

  it('answers a snapshot the file system can no longer read as changed', async () => {
    const { reader } = await seeded();
    const slice = vi.spyOn(Blob.prototype, 'slice').mockReturnValue({
      arrayBuffer: () => Promise.reject(new DOMException('stale', 'NotReadableError')),
    } as unknown as Blob);
    try {
      expect(codeOf(await reader.read(0, 10))).toBe('changed');
    } finally {
      slice.mockRestore();
    }
  });

  it('answers a deleted file as not-found', async () => {
    const { paths, access } = setup();
    const store = paths.store('data');
    await storeFile(store, 'a.bin', pattern(20));
    const reader = value(await access.open(store.location('a.bin')));
    value(await store.delete('a.bin'));

    expect(codeOf(await reader.read(0, 10))).toBe('not-found');
  });

  it('gives results that survive structuredClone', async () => {
    const { reader, access } = await seeded();

    expect(structuredClone(value(await reader.read(0, 10)))).toEqual(
      value(await reader.read(0, 10)),
    );
    const failure = await access.open('opfs:media/missing.bin');
    expect(structuredClone(failure)).toEqual(failure);
  });
});
