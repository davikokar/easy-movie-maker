import { PlatformUsageError } from '@moviemaker/platform';
import type {
  AppStore,
  MediaAccess,
  MediaReader,
  PlatformFailureCode,
  PlatformResult,
  PlatformUsageErrorCode,
} from '@moviemaker/platform';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';
import type { FetchFunction } from '@moviemaker/platform/browser';
import {
  appPathsContract,
  mediaAccessContract,
  runContractSuite,
} from '@moviemaker/platform/testing';
import type {
  AppPathsSubject,
  ContractCase,
  ContractCaseResult,
  ContractSuite,
  MediaAccessSubject,
} from '@moviemaker/platform/testing';

export type CheckResult = ContractCaseResult;

/** What the page tells the check worker; plain data. */
export interface CheckRequest {
  /** Files `vite preview` serves without compression, read over HTTP range requests. */
  readonly httpPaths: readonly string[];
  /** A file the server may compress, which a byte range cannot address. */
  readonly compressiblePath: string;
}

export type CheckReply = { readonly results: readonly CheckResult[] } | { readonly error: string };

export function fail(message: string): never {
  throw new Error(message);
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) fail(message);
}

export function expectOk<T>(result: PlatformResult<T>, what: string): T {
  if (!result.ok) fail(`${what}: failed with ${result.failure.code} (${result.failure.message})`);
  return result.value;
}

export function expectFailure(
  result: PlatformResult<unknown>,
  codes: PlatformFailureCode | readonly PlatformFailureCode[],
  what: string,
): void {
  const allowed = typeof codes === 'string' ? [codes] : codes;
  if (result.ok) fail(`${what}: expected ${allowed.join(' or ')}, got a success`);
  assert(
    allowed.includes(result.failure.code),
    `${what}: expected ${allowed.join(' or ')}, got ${result.failure.code} (${result.failure.message})`,
  );
}

export async function expectUsageError(
  code: PlatformUsageErrorCode,
  work: () => unknown,
  what: string,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    assert(
      error instanceof PlatformUsageError && error.code === code,
      `${what}: expected the usage error ${code}, got ${String(error)}`,
    );
    return;
  }
  fail(`${what}: expected the usage error ${code}, nothing was thrown`);
}

export function patternBytes(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

export function sameBytes(actual: Uint8Array, expected: Uint8Array, what: string): void {
  assert(
    actual.length === expected.length,
    `${what}: expected ${expected.length} bytes, got ${actual.length}`,
  );
  const at = actual.findIndex((byte, index) => byte !== expected[index]);
  assert(at === -1, `${what}: the bytes differ at ${at}`);
}

function bound(target: object, property: string | symbol): unknown {
  const value: unknown = Reflect.get(target, property, target);
  return typeof value === 'function' ? (value.bind(target) as unknown) : value;
}

export interface Sandbox {
  /** An empty directory of the real origin private file system, used as the root of one subject. */
  newRoot(): Promise<FileSystemDirectoryHandle>;
  dispose(): Promise<void>;
}

export async function createSandbox(): Promise<Sandbox> {
  const opfs = await navigator.storage.getDirectory();
  const name = `platform-check-${crypto.randomUUID()}`;
  const base = await opfs.getDirectoryHandle(name, { create: true });
  return {
    newRoot: () => base.getDirectoryHandle(crypto.randomUUID(), { create: true }),
    dispose: () => opfs.removeEntry(name, { recursive: true }),
  };
}

/** The files the implementation staged and has not moved or removed. */
export async function stagedFileNames(root: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  try {
    const directory = await root.getDirectoryHandle('.tmp');
    for await (const name of directory.keys()) names.push(name);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
  }
  return names;
}

export async function writeRawFile(
  root: FileSystemDirectoryHandle,
  folder: string,
  name: string,
  bytes: Uint8Array,
): Promise<void> {
  const directory = await root.getDirectoryHandle(folder, { create: true });
  const handle = await directory.getFileHandle(name, { create: true });
  const stream = await handle.createWritable();
  await stream.write(new Uint8Array(bytes));
  await stream.close();
}

async function put(store: AppStore, name: string, bytes: Uint8Array): Promise<void> {
  const writer = expectOk(await store.create(name), `create ${name}`);
  expectOk(await writer.write(0, bytes), `write ${name}`);
  expectOk(await writer.close(), `close ${name}`);
}

// A subject's root is a directory of the real file system, so every call reaches the real API.
async function mediaAccessSubject(sandbox: Sandbox): Promise<MediaAccessSubject> {
  const root = await sandbox.newRoot();
  const store = createBrowserAppPaths({ root: async () => root }).store('data');
  let taken = 0;
  const countedRoot = interceptDirectory(root, {
    wrapFile: (file) =>
      countingFile(file, (bytes) => {
        taken += bytes;
      }),
  });

  return {
    access: createBrowserMediaAccess({ root: async () => countedRoot }),
    async seed(bytes) {
      const name = `seed-${crypto.randomUUID()}.bin`;
      await put(store, name, bytes);
      return store.location(name);
    },
    missingLocation: store.location('missing.bin'),
    outsideLocation: 'https://example.com/movie.mp4',
    async change(location, bytes) {
      await put(store, location.slice('opfs:data/'.length), bytes);
    },
    bytesTaken: () => taken,
  };
}

async function appPathsSubject(sandbox: Sandbox): Promise<AppPathsSubject> {
  const root = await sandbox.newRoot();
  const refusable = refusableRoot(root);
  return {
    paths: createBrowserAppPaths({ root: refusable.root }),
    access: createBrowserMediaAccess({ root: async () => root }),
    refuseNextWrite: refusable.refuseNextWrite,
  };
}

interface SentRequest {
  readonly path: string;
  readonly range: string | null;
}

interface HttpSubject {
  readonly access: MediaAccess;
  readonly paths: readonly string[];
  readonly compressiblePath: string;
  /** Each file whole, fetched here and not by the implementation. */
  readonly whole: ReadonlyMap<string, Uint8Array>;
  readonly requests: readonly SentRequest[];
}

async function httpSubject(request: CheckRequest): Promise<HttpSubject> {
  const { httpPaths: paths, compressiblePath } = request;
  const whole = new Map<string, Uint8Array>();
  for (const path of paths) {
    const response = await fetch(path, { cache: 'no-store' });
    assert(response.ok, `the whole-file fetch of ${path} answered ${response.status}`);
    whole.set(path, new Uint8Array(await response.arrayBuffer()));
  }
  const requests: SentRequest[] = [];
  const countingFetch: FetchFunction = (input, init) => {
    requests.push({ path: input, range: new Headers(init.headers).get('Range') });
    return globalThis.fetch(input, init);
  };
  return {
    access: createBrowserMediaAccess({ fetch: countingFetch }),
    paths,
    compressiblePath,
    whole,
    requests,
  };
}

async function eachFile(
  subject: HttpSubject,
  work: (path: string, reader: MediaReader, whole: Uint8Array) => Promise<void>,
): Promise<void> {
  assert(subject.paths.length > 0, 'no file to read over HTTP');
  for (const path of subject.paths) {
    const whole = subject.whole.get(path) ?? fail(`${path} was not fetched whole`);
    const reader = expectOk(await subject.access.open(path), `open ${path}`);
    try {
      await work(path, reader, whole);
    } finally {
      reader.close();
    }
  }
}

const refusedLocations = [
  'https://example.com/index.html',
  `${location.origin}/index.html`,
  '//example.com/index.html',
  '/assets/../index.html',
  '/%2e%2e/index.html',
  '/assets/%2E%2E/index.html',
  '/a\\b',
  '/index.html?x=1',
  '/index.html#x',
  '/\u0000x',
  'file:///etc/passwd',
  'opfs:.tmp/x',
  'opfs:data/../x',
  'opfs:data/Upper.bin',
  'index.html',
  '',
];

const httpCases: readonly ContractCase<HttpSubject>[] = [
  {
    name: 'open resolves the size a whole-file fetch gives, from a probe of the first bytes',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        assert(reader.size === whole.length, `${path}: size ${reader.size}, whole ${whole.length}`);
        const probe = subject.requests.filter((sent) => sent.path === path).at(-1);
        assert(probe?.range === 'bytes=0-1', `${path}: the probe asked for ${probe?.range}`);
      });
    },
  },
  {
    name: 'a read resolves the bytes of its range, asked for as exactly that range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const middle = Math.floor(whole.length / 2);
        const ranges = [
          [0, 1],
          [0, 2],
          [0, whole.length],
          [whole.length - 1, whole.length],
          [1, whole.length - 1],
          [middle, Math.min(middle + 37, whole.length)],
        ] as const;
        for (const [start, end] of ranges) {
          const value = expectOk(await reader.read(start, end), `${path} [${start}, ${end})`);
          sameBytes(value, whole.subarray(start, end), `${path} [${start}, ${end})`);
          const sent = subject.requests.at(-1);
          assert(
            sent?.range === `bytes=${start}-${end - 1}`,
            `${path} [${start}, ${end}): the request asked for ${sent?.range}`,
          );
        }
      });
    },
  },
  {
    name: 'every read is a fresh buffer of exactly its range',
    async run(subject) {
      await eachFile(subject, async (path, reader) => {
        const first = expectOk(await reader.read(0, 16), `${path} first read`);
        const second = expectOk(await reader.read(0, 16), `${path} second read`);
        assert(first.buffer !== second.buffer, `${path}: two reads share a buffer`);
        assert(
          first.byteOffset === 0 && first.buffer.byteLength === 16,
          `${path}: the buffer is not exactly the range`,
        );
      });
    },
  },
  {
    name: 'overlapping reads each resolve their own range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const size = whole.length;
        const ranges = [
          [0, 100],
          [50, 150],
          [size - 100, size],
          [0, size],
          [100, 101],
          [Math.floor(size / 3), Math.floor(size / 2)],
        ] as const;
        const results = await Promise.all(ranges.map(([start, end]) => reader.read(start, end)));
        results.forEach((result, index) => {
          const [start, end] = ranges[index] ?? fail('no range');
          sameBytes(
            expectOk(result, `${path} overlapping [${start}, ${end})`),
            whole.subarray(start, end),
            `${path} overlapping [${start}, ${end})`,
          );
        });
      });
    },
  },
  {
    name: 'a file the server does not have is not-found, or an HTML page that is no file',
    async run(subject) {
      const missing = `/no-such-file-${crypto.randomUUID()}.bin`;
      // `vite preview` answers a client that accepts HTML with index.html; a media client does not.
      const mediaFetch: FetchFunction = (input, init) =>
        globalThis.fetch(input, {
          ...init,
          headers: { ...Object.fromEntries(new Headers(init.headers)), Accept: 'video/*' },
        });
      expectFailure(
        await createBrowserMediaAccess({ fetch: mediaFetch }).open(missing),
        'not-found',
        'open of a missing file',
      );
      expectFailure(
        await subject.access.open(missing),
        ['not-found', 'unsupported'],
        'open of a missing file as a page would ask',
      );
    },
  },
  {
    name: 'a compressed answer is unsupported, never misread as bytes',
    async run(subject) {
      const response = await fetch(subject.compressiblePath, { cache: 'no-store' });
      const encoding = response.headers.get('Content-Encoding') ?? 'identity';
      await response.body?.cancel();
      const result = await subject.access.open(subject.compressiblePath);
      if (encoding === 'identity') expectOk(result, 'open of an uncompressed file');
      else expectFailure(result, 'unsupported', `open of a ${encoding} file`);
    },
  },
  {
    name: 'another origin, a traversal, and a malformed location are refused without a request',
    async run(subject) {
      for (const refused of refusedLocations) {
        expectFailure(
          await subject.access.open(refused),
          'permission-denied',
          `open ${JSON.stringify(refused)}`,
        );
      }
      assert(subject.requests.length === 0, `${subject.requests.length} requests were sent`);
    },
  },
  {
    name: 'a signal already aborted gives aborted without a request',
    async run(subject) {
      const path = subject.paths[0] ?? fail('no file');
      expectFailure(
        await subject.access.open(path, { signal: AbortSignal.abort() }),
        'aborted',
        'open',
      );
      assert(subject.requests.length === 0, `${subject.requests.length} requests were sent`);
    },
  },
  {
    name: 'an abort during a read gives aborted, and the reader still works after it',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const controller = new AbortController();
        const pending = reader.read(0, whole.length, { signal: controller.signal });
        controller.abort();
        expectFailure(await pending, 'aborted', `${path} read aborted in flight`);
        sameBytes(
          expectOk(await reader.read(0, 8), `${path} read after an abort`),
          whole.subarray(0, 8),
          `${path} read after an abort`,
        );
      });
    },
  },
  {
    name: 'close resolves a read in flight as aborted, and a later read throws closed',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const pending = reader.read(0, whole.length);
        reader.close();
        expectFailure(await pending, 'aborted', `${path} read in flight at close`);
        reader.close();
        await expectUsageError('closed', () => reader.read(0, 1), `${path} read after close`);
      });
    },
  },
  {
    name: 'a range outside the file throws invalid-range',
    async run(subject) {
      await eachFile(subject, async (path, reader, whole) => {
        const size = whole.length;
        const invalid = [
          [-1, 5],
          [5, 4],
          [0, size + 1],
          [0.5, 5],
          [0, Number.NaN],
        ] as const;
        for (const [start, end] of invalid) {
          await expectUsageError(
            'invalid-range',
            () => reader.read(start, end),
            `${path} [${start}, ${end})`,
          );
        }
      });
    },
  },
];

interface StorageSubject {
  readonly root: FileSystemDirectoryHandle;
}

interface Interception {
  /** Runs after `getFile()` took its snapshot and before the caller gets it. */
  readonly afterSnapshot?: () => Promise<void>;
  /** Replaces the snapshot the caller gets. */
  readonly wrapFile?: (file: File) => File;
  readonly wrapStream?: (stream: FileSystemWritableFileStream) => FileSystemWritableFileStream;
}

type MovableFileHandle = FileSystemFileHandle & {
  move(destination: FileSystemDirectoryHandle, name: string): Promise<void>;
};

const realDirectories = new WeakMap<object, FileSystemDirectoryHandle>();

// Hands the implementation real handles that misbehave where a test needs it.
function interceptDirectory(
  directory: FileSystemDirectoryHandle,
  hooks: Interception,
): FileSystemDirectoryHandle {
  const wrapped = new Proxy(directory, {
    get(target, property) {
      if (property === 'getDirectoryHandle') {
        return async (name: string, options?: FileSystemGetDirectoryOptions) =>
          interceptDirectory(await target.getDirectoryHandle(name, options), hooks);
      }
      if (property === 'getFileHandle') {
        return async (name: string, options?: FileSystemGetFileOptions) =>
          interceptFile(await target.getFileHandle(name, options), hooks);
      }
      return bound(target, property);
    },
  });
  realDirectories.set(wrapped, directory);
  return wrapped;
}

function interceptFile(handle: FileSystemFileHandle, hooks: Interception): FileSystemFileHandle {
  return new Proxy(handle, {
    get(target, property) {
      if (property === 'getFile') {
        return async () => {
          const file = await target.getFile();
          await hooks.afterSnapshot?.();
          return hooks.wrapFile ? hooks.wrapFile(file) : file;
        };
      }
      if (property === 'createWritable') {
        return async (options?: FileSystemCreateWritableOptions) => {
          const stream = await target.createWritable(options);
          return hooks.wrapStream ? hooks.wrapStream(stream) : stream;
        };
      }
      if (property === 'move') {
        return (destination: FileSystemDirectoryHandle, name: string) =>
          (target as MovableFileHandle).move(realDirectories.get(destination) ?? destination, name);
      }
      return bound(target, property);
    },
  });
}

function quotaExceededStream(stream: FileSystemWritableFileStream): FileSystemWritableFileStream {
  return new Proxy(stream, {
    get(target, property) {
      if (property === 'write') {
        return () =>
          Promise.reject(new DOMException('The quota is exceeded', 'QuotaExceededError'));
      }
      return bound(target, property);
    },
  });
}

/** A root whose next write fails once with a quota error, as a full disk does. */
export function refusableRoot(root: FileSystemDirectoryHandle): {
  readonly root: () => Promise<FileSystemDirectoryHandle>;
  readonly refuseNextWrite: () => void;
} {
  let refuse = false;
  const wrapped = interceptDirectory(root, {
    wrapStream: (stream) =>
      new Proxy(stream, {
        get(target, property) {
          if (property !== 'write') return bound(target, property);
          return (chunk: FileSystemWriteChunkType) => {
            if (!refuse) return target.write(chunk);
            refuse = false;
            return Promise.reject(new DOMException('The quota is exceeded', 'QuotaExceededError'));
          };
        },
      }),
  });
  return {
    root: async () => wrapped,
    refuseNextWrite() {
      refuse = true;
    },
  };
}

/** Counts the bytes a reader takes from a file: a slice's bytes when read, the whole file for a whole read. */
function countingFile(file: File, count: (bytes: number) => void): File {
  const wholeReads = new Set<string | symbol>(['arrayBuffer', 'bytes', 'text', 'stream']);
  return new Proxy(file, {
    get(target, property) {
      if (property === 'slice') {
        return (start?: number, end?: number, type?: string): Blob => {
          const piece = target.slice(start, end, type);
          return new Proxy(piece, {
            get(blob, name) {
              if (name !== 'arrayBuffer') return bound(blob, name);
              return async () => {
                const buffer = await blob.arrayBuffer();
                count(buffer.byteLength);
                return buffer;
              };
            },
          });
        };
      }
      if (wholeReads.has(property)) count(target.size);
      return bound(target, property);
    },
  });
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

const httpSuite: ContractSuite<HttpSubject> = { name: 'MediaAccess over HTTP', cases: httpCases };

const storageSuite: ContractSuite<StorageSubject> = {
  name: 'Browser storage',
  cases: storageCases,
};

export function prefixed(where: string, results: readonly CheckResult[]): CheckResult[] {
  return results.map((result) => ({ ...result, name: `[${where}] ${result.name}` }));
}

/** The cases of one suite run, each on a subject of its own. */
export async function runSuite<Subject>(
  suite: ContractSuite<Subject>,
  createSubject: () => Subject | Promise<Subject>,
): Promise<readonly CheckResult[]> {
  return (await runContractSuite(suite, createSubject)).cases;
}

/** MediaAccess and AppPaths: the code that must work in a dedicated worker as well as on the page. */
export async function runStorageChecks(
  where: 'page' | 'worker',
  request: CheckRequest,
): Promise<CheckResult[]> {
  const sandbox = await createSandbox();
  try {
    return prefixed(where, [
      ...(await runSuite(mediaAccessContract, () => mediaAccessSubject(sandbox))),
      ...(await runSuite(appPathsContract, () => appPathsSubject(sandbox))),
      ...(await runSuite(httpSuite, () => httpSubject(request))),
      ...(await runSuite(storageSuite, async () => ({ root: await sandbox.newRoot() }))),
    ]);
  } finally {
    await sandbox.dispose();
  }
}
