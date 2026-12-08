import { describe, expect, it } from 'vitest';

import { MAX_PROJECT_FILE_BYTES } from '../index';
import type {
  AppStore,
  ByteWriter,
  ExportSink,
  MediaAccess,
  MediaReader,
  PlatformResult,
  ProjectFiles,
  StoredFile,
} from '../index';
import {
  appPathsContract,
  assetPickerContract,
  createFakePlatform,
  exportSinkContract,
  keepAwakeContract,
  mediaAccessContract,
  projectFilesContract,
  runContractSuite,
  skip,
} from './index';
import * as testing from './index';
import type {
  AppPathsSubject,
  AssetPickerSubject,
  ContractSuite,
  ExportSinkSubject,
  KeepAwakeSubject,
  MediaAccessSubject,
  MemoryFiles,
  ProjectFilesSubject,
} from './index';

// ----- Subjects over the fakes -----

function seeder(memory: MemoryFiles, prefix: string): (bytes: Uint8Array) => Promise<string> {
  let count = 0;
  return async (bytes) => {
    count += 1;
    const location = `${prefix}${count}.bin`;
    memory.files.set(location, { bytes: bytes.slice(), modified: memory.now() });
    return location;
  };
}

type WithMemory<S> = S & { readonly memory: MemoryFiles };

function mediaAccessSubject(): WithMemory<MediaAccessSubject> {
  const { memory, mediaAccess } = createFakePlatform();
  return {
    memory,
    access: mediaAccess,
    seed: seeder(memory, 'memory:test/'),
    missingLocation: 'memory:test/missing.bin',
    outsideLocation: 'https://elsewhere.invalid/secret.bin',
    async change(location, bytes) {
      memory.files.set(location, { bytes: bytes.slice(), modified: memory.now() });
    },
    bytesTaken: () => mediaAccess.bytesTaken(),
  };
}

function appPathsSubject(): WithMemory<AppPathsSubject> {
  const { memory, appPaths, mediaAccess } = createFakePlatform();
  return {
    memory,
    paths: appPaths,
    access: mediaAccess,
    refuseNextWrite: () => {
      memory.refuseNextWrite = 'io-error';
    },
  };
}

function exportSinkSubject(): ExportSinkSubject {
  const { memory, exportSink, mediaAccess } = createFakePlatform();
  return {
    sink: exportSink,
    access: mediaAccess,
    exportedLocations: async () => exportSink.exportedLocations(),
    dialog: exportSink,
    refuseNextWrite: () => {
      memory.refuseNextWrite = 'io-error';
    },
  };
}

function keepAwakeSubject(): KeepAwakeSubject {
  const { keepAwake } = createFakePlatform();
  return {
    keepAwake,
    wakeLockSupported: true,
    activeHolds: () => keepAwake.activeHolds(),
    async hideAndShowPage() {
      keepAwake.hidePage();
      keepAwake.showPage();
    },
  };
}

function projectFilesSubject(): WithMemory<ProjectFilesSubject> {
  const { memory, projectFiles } = createFakePlatform();
  return {
    memory,
    files: projectFiles,
    seed: seeder(memory, 'memory:projects/seeded-'),
    outsideLocation: 'https://elsewhere.invalid/secret.mmproj',
    interruptNextWrite: () => projectFiles.interruptNextWrite(),
  };
}

function assetPickerSubject(): AssetPickerSubject {
  const { assetPicker, mediaAccess } = createFakePlatform();
  return {
    picker: assetPicker,
    access: mediaAccess,
    choose: (files) => assetPicker.choose(files),
    dismiss: () => assetPicker.dismissNext(),
  };
}

// ----- Every suite against its fake -----

function runAgainst<S>(suite: ContractSuite<S>, create: () => S): void {
  describe(`${suite.name} suite against its fake`, () => {
    for (const contractCase of suite.cases) {
      it(contractCase.name, async () => {
        await contractCase.run(create());
      });
    }
  });
}

runAgainst(mediaAccessContract, mediaAccessSubject);
runAgainst(appPathsContract, appPathsSubject);
runAgainst(exportSinkContract, exportSinkSubject);
runAgainst(keepAwakeContract, keepAwakeSubject);
runAgainst(projectFilesContract, projectFilesSubject);
runAgainst(assetPickerContract, assetPickerSubject);

// ----- The suites fail against broken implementations -----

interface Flaw<S> {
  readonly flaw: string;
  readonly apply: (subject: S) => S;
  /** A case the suite must report as failed. */
  readonly caught: string;
}

function rejectsFlaws<S>(
  suite: ContractSuite<S>,
  create: () => S,
  flaws: readonly Flaw<S>[],
): void {
  describe(`${suite.name} suite rejects`, () => {
    it.each(flaws)('$flaw', async ({ apply, caught }) => {
      const results = await runContractSuite(suite, () => apply(create()));
      const failed = results.cases
        .filter((result) => result.status === 'failed')
        .map((result) => result.name);
      expect(failed).toContain(`${suite.name}: ${caught}`);
    });
  });
}

function readerOf(reader: MediaReader, patch: Partial<MediaReader>): MediaReader {
  return {
    size: reader.size,
    read: (start, end, options) => reader.read(start, end, options),
    close: () => reader.close(),
    ...patch,
  };
}

function withReader(
  subject: MediaAccessSubject,
  patch: (reader: MediaReader) => Partial<MediaReader>,
): MediaAccessSubject {
  const access: MediaAccess = {
    async open(location, options) {
      const result = await subject.access.open(location, options);
      return result.ok ? { ok: true, value: readerOf(result.value, patch(result.value)) } : result;
    },
  };
  return { ...subject, access };
}

rejectsFlaws<MediaAccessSubject>(mediaAccessContract, mediaAccessSubject, [
  {
    flaw: 'a read one byte short',
    caught: 'a read resolves exactly the bytes asked for',
    apply: (subject) =>
      withReader(subject, (reader) => ({
        async read(start, end, options) {
          const result = await reader.read(start, end, options);
          return result.ok && result.value.length > 0
            ? { ok: true, value: result.value.slice(0, -1) }
            : result;
        },
      })),
  },
  {
    flaw: 'an end treated as inclusive',
    caught: 'a read resolves exactly the bytes asked for',
    apply: (subject) =>
      withReader(subject, (reader) => ({
        read: (start, end, options) => reader.read(start, Math.min(end + 1, reader.size), options),
      })),
  },
  {
    flaw: 'a shared buffer returned',
    caught: 'every read is a fresh buffer the caller owns',
    apply: (subject) =>
      withReader(subject, (reader) => {
        const cache = new Map<string, PlatformResult<Uint8Array<ArrayBuffer>>>();
        return {
          async read(start, end, options) {
            const key = `${start}:${end}`;
            const cached = cache.get(key);
            if (cached) return cached;
            const result = await reader.read(start, end, options);
            cache.set(key, result);
            return result;
          },
        };
      }),
  },
  {
    flaw: 'an aborted signal ignored',
    caught: 'an already aborted signal gives aborted',
    apply: (subject) =>
      withReader(subject, (reader) => ({ read: (start, end) => reader.read(start, end) })),
  },
  {
    flaw: 'close that does not invalidate the reader',
    caught: 'close is idempotent and a later read throws closed',
    apply: (subject) => withReader(subject, () => ({ close() {} })),
  },
  {
    flaw: 'a location outside the store read',
    caught: 'a location the implementation does not serve is refused, not read',
    apply: (subject) => ({
      ...subject,
      access: {
        async open(location, options) {
          const target =
            location === subject.outsideLocation ? await subject.seed(new Uint8Array(3)) : location;
          return subject.access.open(target, options);
        },
      },
    }),
  },
  {
    flaw: 'a range clamped instead of refused',
    caught: 'a range outside the file is invalid-range',
    apply: (subject) =>
      withReader(subject, (reader) => {
        const clamp = (value: number): number =>
          Number.isFinite(value) ? Math.min(Math.max(Math.trunc(value), 0), reader.size) : 0;
        return {
          read: (start, end, options) => {
            const from = clamp(start);
            return reader.read(from, Math.max(from, clamp(end)), options);
          },
        };
      }),
  },
  {
    flaw: 'a changed size not noticed',
    caught: 'a read of a file whose size changed is changed',
    apply: (subject) =>
      withReader(subject, (reader) => ({
        async read(start, end, options) {
          const result = await reader.read(start, end, options);
          return !result.ok && result.failure.code === 'changed'
            ? { ok: true, value: new Uint8Array(end - start) }
            : result;
        },
      })),
  },
  {
    flaw: 'a read that takes the whole file from its source',
    caught:
      'a read takes from the source its range plus at most one transfer unit, never the whole file',
    apply: (subject) =>
      withReader(subject, (reader) => ({
        async read(start, end, options) {
          await reader.read(0, reader.size, options);
          return reader.read(start, end, options);
        },
      })),
  },
]);

function writerOf<Closed>(
  writer: ByteWriter<Closed>,
  patch: Partial<ByteWriter<Closed>>,
): ByteWriter<Closed> {
  return {
    write: (position, data) => writer.write(position, data),
    close: () => writer.close(),
    abort: () => writer.abort(),
    ...patch,
  };
}

async function withWriter<Closed>(
  result: Promise<PlatformResult<ByteWriter<Closed>>>,
  patch: (writer: ByteWriter<Closed>) => Partial<ByteWriter<Closed>>,
): Promise<PlatformResult<ByteWriter<Closed>>> {
  const opened = await result;
  return opened.ok ? { ok: true, value: writerOf(opened.value, patch(opened.value)) } : opened;
}

function withStore<S extends AppPathsSubject>(
  subject: S,
  patch: (store: AppStore) => Partial<AppStore>,
): S {
  return {
    ...subject,
    paths: {
      store(area) {
        const store = subject.paths.store(area);
        return {
          location: (name) => store.location(name),
          create: (name) => store.create(name),
          list: () => store.list(),
          delete: (name) => store.delete(name),
          ...patch(store),
        };
      },
    },
  };
}

function withStoreWriter<S extends AppPathsSubject>(
  subject: S,
  patch: (writer: ByteWriter<StoredFile>) => Partial<ByteWriter<StoredFile>>,
): S {
  return withStore(subject, (store) => ({
    create: (name) => withWriter(store.create(name), patch),
  }));
}

function serialisedWrites<Closed>(writer: ByteWriter<Closed>): Partial<ByteWriter<Closed>> {
  let tail: Promise<unknown> = Promise.resolve();
  return {
    write(position, data) {
      const run = tail.then(() => writer.write(position, data));
      tail = run.catch(() => undefined);
      return run;
    },
  };
}

function keptBuffers<Closed>(writer: ByteWriter<Closed>): Partial<ByteWriter<Closed>> {
  const pending: [number, Uint8Array][] = [];
  return {
    async write(position, data) {
      pending.push([position, data]);
      return { ok: true, value: undefined };
    },
    async close() {
      for (const [position, data] of pending) await writer.write(position, data);
      return writer.close();
    },
  };
}

function ignoredPositions<Closed>(writer: ByteWriter<Closed>): Partial<ByteWriter<Closed>> {
  let end = 0;
  return {
    write(_position, data) {
      const at = end;
      end += data.length;
      return writer.write(at, data);
    },
  };
}

function abortIgnoredWhileClosing<Closed>(writer: ByteWriter<Closed>): Partial<ByteWriter<Closed>> {
  let closing = false;
  return {
    close() {
      closing = true;
      return writer.close();
    },
    abort: () => (closing ? Promise.resolve() : writer.abort()),
  };
}

function forgetsItsFailure<Closed>(writer: ByteWriter<Closed>): Partial<ByteWriter<Closed>> {
  let failed = false;
  return {
    async write(position, data) {
      if (failed) return { ok: true, value: undefined };
      const result = await writer.write(position, data);
      failed = !result.ok;
      return result;
    },
  };
}

rejectsFlaws<WithMemory<AppPathsSubject>>(appPathsContract, appPathsSubject, [
  {
    flaw: 'a name listed before close',
    caught: 'a file is listed and readable only once close resolves',
    apply: (subject) =>
      withStore(subject, (store) => ({
        async create(name) {
          const result = await store.create(name);
          subject.memory.files.set(store.location(name), {
            bytes: new Uint8Array(0),
            modified: subject.memory.now(),
          });
          return result;
        },
      })),
  },
  {
    flaw: 'abort that commits the file',
    caught: 'abort leaves nothing under the name',
    apply: (subject) =>
      withStoreWriter(subject, (writer) => ({
        abort: async () => void (await writer.close()),
      })),
  },
  {
    flaw: 'a store that accepts ..',
    caught: 'an invalid name is invalid-name for every operation',
    apply: (subject) =>
      withStore(subject, (store) => ({
        location: (name) =>
          name.includes('..') ? `memory:app/data/${name}` : store.location(name),
      })),
  },
  {
    flaw: 'a second write accepted',
    caught: 'writer: a second write before the first settles is busy',
    apply: (subject) => withStoreWriter(subject, serialisedWrites),
  },
  {
    flaw: "the caller's buffer kept",
    caught: 'writer: a write leaves the caller its buffer',
    apply: (subject) => withStoreWriter(subject, keptBuffers),
  },
  {
    flaw: 'positions ignored',
    caught: 'writer: a gap reads back as zero bytes',
    apply: (subject) => withStoreWriter(subject, ignoredPositions),
  },
  {
    flaw: 'an abort ignored while a close is in flight',
    caught: 'writer: abort during close leaves nothing under the name, and close answers aborted',
    apply: (subject) => withStoreWriter(subject, abortIgnoredWhileClosing),
  },
  {
    flaw: 'an abort during close that lets the replacement commit',
    caught: 'abort during close leaves the earlier file untouched',
    apply: (subject) => withStoreWriter(subject, abortIgnoredWhileClosing),
  },
  {
    flaw: 'an abort during close that removes the name',
    caught:
      'an abort at any point of a close leaves the earlier file or the whole replacement, never a missing or partial file',
    apply: (subject) =>
      withStore(subject, (store) => ({
        create: (name) =>
          withWriter(store.create(name), (writer) => {
            let closing = false;
            return {
              close() {
                closing = true;
                return writer.close();
              },
              async abort() {
                await writer.abort();
                if (closing) await store.delete(name);
              },
            };
          }),
      })),
  },
  {
    flaw: 'a writer that forgets its failure',
    caught: 'writer: a failed writer keeps failing, and abort still cleans up',
    apply: (subject) => withStoreWriter(subject, forgetsItsFailure),
  },
  {
    flaw: 'a failure on delete of a missing name',
    caught: 'delete removes a file, and a missing name is not a failure',
    apply: (subject) =>
      withStore(subject, (store) => ({
        async delete(name) {
          const listed = await store.list();
          const exists = listed.ok && listed.value.some((file) => file.name === name);
          return exists
            ? store.delete(name)
            : { ok: false, failure: { code: 'not-found', message: 'missing' } };
        },
      })),
  },
]);

function withSink(
  subject: ExportSinkSubject,
  patch: (sink: ExportSink) => Partial<ExportSink>,
): ExportSinkSubject {
  return {
    ...subject,
    sink: { open: (request) => subject.sink.open(request), ...patch(subject.sink) },
  };
}

rejectsFlaws<ExportSinkSubject>(exportSinkContract, exportSinkSubject, [
  {
    flaw: 'an abort that leaves the partial file',
    caught: 'abort deletes the partial file',
    apply: (subject) =>
      withSink(subject, (sink) => ({
        open: (request) => withWriter(sink.open(request), () => ({ abort: async () => {} })),
      })),
  },
  {
    flaw: 'a dismissed dialog ignored',
    caught: 'a dismissed dialog is cancelled and leaves nothing',
    apply: (subject) => ({ ...subject, dialog: { dismissNext() {} } }),
  },
  {
    flaw: 'a location that cannot be read',
    caught: 'close resolves a readable location and a name to show',
    apply: (subject) =>
      withSink(subject, (sink) => ({
        async open(request) {
          const opened = await sink.open(request);
          if (!opened.ok) return opened;
          const writer = opened.value;
          return {
            ok: true,
            value: writerOf(writer, {
              async close() {
                const closed = await writer.close();
                return closed.ok
                  ? { ok: true, value: { ...closed.value, location: `${closed.value.location}.x` } }
                  : closed;
              },
            }),
          };
        },
      })),
  },
  {
    flaw: 'a second write accepted',
    caught: 'writer: a second write before the first settles is busy',
    apply: (subject) =>
      withSink(subject, (sink) => ({
        open: (request) => withWriter(sink.open(request), serialisedWrites),
      })),
  },
  {
    flaw: 'an abort ignored while a close is in flight',
    caught: 'writer: abort during close leaves nothing under the name, and close answers aborted',
    apply: (subject) =>
      withSink(subject, (sink) => ({
        open: (request) => withWriter(sink.open(request), abortIgnoredWhileClosing),
      })),
  },
  {
    flaw: 'a writer that forgets its failure',
    caught: 'writer: a failed writer keeps failing, and abort still cleans up',
    apply: (subject) =>
      withSink(subject, (sink) => ({
        open: (request) => withWriter(sink.open(request), forgetsItsFailure),
      })),
  },
]);

rejectsFlaws<KeepAwakeSubject>(keepAwakeContract, keepAwakeSubject, [
  {
    flaw: 'a release that is not idempotent',
    caught: 'release is idempotent and does not release another hold',
    apply: () => {
      let holds = 0;
      return {
        wakeLockSupported: true,
        activeHolds: () => holds,
        keepAwake: {
          acquire: async () => {
            holds += 1;
            return { ok: true, value: { release: () => void (holds -= 1) } };
          },
        },
      };
    },
  },
  {
    flaw: 'a hold whose lock a hidden page drops and nothing asks for again',
    caught: 'a hold gets its lock back when the page is shown again after it was hidden',
    apply: () => {
      let locks = 0;
      return {
        wakeLockSupported: true,
        activeHolds: () => locks,
        keepAwake: {
          acquire: async () => {
            locks += 1;
            let released = false;
            return {
              ok: true,
              value: {
                release() {
                  if (!released) locks -= 1;
                  released = true;
                },
              },
            };
          },
        },
        hideAndShowPage: async () => {
          locks = 0;
        },
      };
    },
  },
  {
    flaw: 'a wake lock granted where the environment has none',
    caught:
      'acquire gives a hold where the environment has a wake lock, and unsupported or permission-denied where it has none',
    apply: (subject) => ({ ...subject, wakeLockSupported: false }),
  },
  {
    flaw: 'unsupported answered where the environment has a wake lock',
    caught:
      'acquire gives a hold where the environment has a wake lock, and unsupported or permission-denied where it has none',
    apply: (subject) => ({
      ...subject,
      keepAwake: {
        acquire: async () => ({
          ok: false,
          failure: { code: 'unsupported', message: 'no wake lock' },
        }),
      },
    }),
  },
  {
    flaw: 'a release that does nothing',
    caught: 'a hold lasts until released',
    apply: (subject) => ({
      ...subject,
      keepAwake: {
        async acquire() {
          const result = await subject.keepAwake.acquire();
          return result.ok ? { ok: true, value: { release() {} } } : result;
        },
      },
    }),
  },
]);

function withProjectFiles(
  subject: WithMemory<ProjectFilesSubject>,
  patch: (files: ProjectFiles) => Partial<ProjectFiles>,
): WithMemory<ProjectFilesSubject> {
  const inner = subject.files;
  return {
    ...subject,
    files: {
      list: () => inner.list(),
      chooseToOpen: () => inner.chooseToOpen(),
      chooseToSave: (name) => inner.chooseToSave(name),
      read: (location) => inner.read(location),
      write: (location, text) => inner.write(location, text),
      ...patch(inner),
    },
  };
}

function withReadSizeLimit(
  subject: WithMemory<ProjectFilesSubject>,
  isTooLarge: (size: number) => boolean,
): WithMemory<ProjectFilesSubject> {
  return withProjectFiles(subject, () => ({
    async read(location) {
      const file = subject.memory.files.get(location);
      if (!file) return { ok: false, failure: { code: 'not-found', message: 'missing' } };
      if (isTooLarge(file.bytes.length)) {
        return { ok: false, failure: { code: 'too-large', message: 'over the limit' } };
      }
      const entry = { location, name: 'x', modified: file.modified };
      return { ok: true, value: { entry, text: new TextDecoder().decode(file.bytes) } };
    },
  }));
}

rejectsFlaws<WithMemory<ProjectFilesSubject>>(projectFilesContract, projectFilesSubject, [
  {
    flaw: 'a cap off by one, low',
    caught: 'a file of the limit is read, and one byte over is too-large',
    apply: (subject) => withReadSizeLimit(subject, (size) => size >= MAX_PROJECT_FILE_BYTES),
  },
  {
    flaw: 'a cap off by one, high',
    caught: 'a file of the limit is read, and one byte over is too-large',
    apply: (subject) => withReadSizeLimit(subject, (size) => size > MAX_PROJECT_FILE_BYTES + 1),
  },
  {
    flaw: 'a write that is not atomic',
    caught: 'an interrupted write leaves the old text, never a mix',
    apply: (subject) => {
      let interrupted = false;
      return {
        ...withProjectFiles(subject, (files) => ({
          async write(location, text) {
            if (!interrupted) return files.write(location, text);
            interrupted = false;
            await files.write(location, text.slice(0, 1));
            return { ok: false, failure: { code: 'io-error', message: 'interrupted' } };
          },
        })),
        interruptNextWrite: () => {
          interrupted = true;
        },
      };
    },
  },
  {
    flaw: 'a replacement character for bad UTF-8',
    caught: 'bytes that are not UTF-8 are io-error',
    apply: (subject) =>
      withProjectFiles(subject, (files) => ({
        async read(location) {
          const result = await files.read(location);
          const file = subject.memory.files.get(location);
          if (result.ok || !file || result.failure.code !== 'io-error') return result;
          const entry = { location, name: 'x', modified: file.modified };
          return { ok: true, value: { entry, text: new TextDecoder().decode(file.bytes) } };
        },
      })),
  },
  {
    flaw: 'a file created by chooseToSave',
    caught: 'chooseToSave gives a new location and creates no file',
    apply: (subject) =>
      withProjectFiles(subject, (files) => ({
        async chooseToSave(name) {
          const result = await files.chooseToSave(name);
          if (result.ok) await files.write(result.value.location, '');
          return result;
        },
      })),
  },
  {
    flaw: 'a list oldest first',
    caught: 'list gives every project, newest first',
    apply: (subject) =>
      withProjectFiles(subject, (files) => ({
        async list() {
          const result = await files.list();
          return result.ok ? { ok: true, value: [...result.value].reverse() } : result;
        },
      })),
  },
  {
    flaw: 'a location outside app storage read',
    caught: 'a location outside app storage is refused for read and write',
    apply: (subject) =>
      withProjectFiles(subject, (files) => ({
        async read(location) {
          if (location !== subject.outsideLocation) return files.read(location);
          return { ok: true, value: { entry: { location, name: 'x', modified: 1 }, text: '' } };
        },
      })),
  },
]);

rejectsFlaws<AssetPickerSubject>(assetPickerContract, assetPickerSubject, [
  {
    flaw: 'a dismissed dialog answered with no files',
    caught: 'a dismissed dialog is cancelled',
    apply: (subject) => ({
      ...subject,
      picker: {
        async pick(choice) {
          const result = await subject.picker.pick(choice);
          return !result.ok && result.failure.code === 'cancelled'
            ? { ok: true, value: [] }
            : result;
        },
      },
    }),
  },
  {
    flaw: 'a location that cannot be read',
    caught: 'one file is picked with its name, size, and type, and is readable',
    apply: (subject) => ({
      ...subject,
      picker: {
        async pick(choice) {
          const result = await subject.picker.pick(choice);
          return result.ok
            ? {
                ok: true,
                value: result.value.map((asset) => ({ ...asset, location: `${asset.location}.x` })),
              }
            : result;
        },
      },
    }),
  },
  {
    flaw: 'a file name changed',
    caught: 'one file is picked with its name, size, and type, and is readable',
    apply: (subject) => ({
      ...subject,
      picker: {
        async pick(choice) {
          const result = await subject.picker.pick(choice);
          return result.ok
            ? {
                ok: true,
                value: result.value.map((asset) => ({ ...asset, name: asset.name.toLowerCase() })),
              }
            : result;
        },
      },
    }),
  },
]);

// ----- The runner and the fakes' own controls -----

describe('runContractSuite', () => {
  it('reports a case that throws as a failed result, a skipped case as skipped, and runs each case on a subject of its own', async () => {
    let subjects = 0;
    const suite: ContractSuite<number> = {
      name: 'Demo',
      cases: [
        { name: 'passes', run: async () => {} },
        {
          name: 'fails',
          run: async () => {
            throw new Error('broken');
          },
        },
        {
          name: 'throws a string',
          run: async () => {
            throw 'plain' as unknown as Error;
          },
        },
        { name: 'cannot run', run: async () => skip('no hook') },
      ],
    };

    const results = await runContractSuite(suite, () => (subjects += 1));

    expect(results).toEqual({
      cases: [
        { name: 'Demo: passes', status: 'passed', message: '' },
        { name: 'Demo: fails', status: 'failed', message: 'broken' },
        { name: 'Demo: throws a string', status: 'failed', message: 'plain' },
        { name: 'Demo: cannot run', status: 'skipped', message: 'no hook' },
      ],
      passed: 1,
      failed: 2,
      skipped: 1,
    });
    expect(subjects).toBe(4);
  });

  it.each([
    [
      'MediaAccess without a byte counter',
      mediaAccessContract,
      () => ({ ...mediaAccessSubject(), bytesTaken: undefined }),
      'MediaAccess: a read takes from the source its range plus at most one transfer unit, never the whole file',
    ],
    [
      'MediaAccess without a way to change a file',
      mediaAccessContract,
      () => ({ ...mediaAccessSubject(), change: undefined }),
      'MediaAccess: a read of a file whose size changed is changed',
    ],
    [
      'AppPaths without a way to refuse a write',
      appPathsContract,
      () => ({ ...appPathsSubject(), refuseNextWrite: undefined }),
      'AppPaths: writer: a failed writer keeps failing, and abort still cleans up',
    ],
    [
      'ExportSink without a dialog',
      exportSinkContract,
      () => ({ ...exportSinkSubject(), dialog: undefined }),
      'ExportSink: a dismissed dialog is cancelled and leaves nothing',
    ],
    [
      'KeepAwake that cannot hide its page',
      keepAwakeContract,
      () => ({ ...keepAwakeSubject(), hideAndShowPage: undefined }),
      'KeepAwake: a hold gets its lock back when the page is shown again after it was hidden',
    ],
    [
      'KeepAwake that cannot show its holds',
      keepAwakeContract,
      () => ({ ...keepAwakeSubject(), activeHolds: undefined }),
      'KeepAwake: a hold lasts until released',
    ],
  ] as const)(
    'reports a subject with no hook as skipped with a reason, never passed: %s',
    async (_label, suite, create, skippedCase) => {
      const results = await runContractSuite(suite as ContractSuite<unknown>, () => create());

      const skipped = results.cases.find((result) => result.name === skippedCase);
      expect(skipped?.status).toBe('skipped');
      expect(skipped?.message).not.toBe('');
      expect(results.failed).toBe(0);
      expect(results.passed + results.skipped).toBe(suite.cases.length);
      expect(results.skipped).toBeGreaterThanOrEqual(1);
    },
  );

  it('skips the cases that need a wake lock where the environment has none, and still checks unsupported', async () => {
    const results = await runContractSuite(keepAwakeContract, () => {
      const { keepAwake } = createFakePlatform();
      keepAwake.failNext('unsupported');
      return {
        keepAwake,
        wakeLockSupported: false,
        activeHolds: () => keepAwake.activeHolds(),
        hideAndShowPage: async () => {},
      };
    });

    expect(results.failed).toBe(0);
    expect(results.passed).toBe(1);
    expect(results.skipped).toBe(keepAwakeContract.cases.length - 1);
    for (const skipped of results.cases.filter((result) => result.status === 'skipped')) {
      expect(skipped.message, skipped.name).toMatch(/^no wake lock: /);
    }
  });

  it.each([
    ['no active holds', { activeHolds: undefined }],
    ['no way to hide the page', { hideAndShowPage: undefined }],
  ] as const)(
    'checks the hooks before the wake lock: a subject with %s and no wake lock still reports the missing hook',
    async (_label, lost) => {
      const results = await runContractSuite(keepAwakeContract, () => {
        const { keepAwake } = createFakePlatform();
        keepAwake.failNext('permission-denied');
        return { ...keepAwakeSubject(), keepAwake, wakeLockSupported: false, ...lost };
      });

      const missing = results.cases.filter((result) => result.message.startsWith('missing hook: '));
      const lostHolds = 'activeHolds' in lost;
      expect(missing.length).toBe(lostHolds ? 4 : 1);
      expect(results.failed).toBe(0);
    },
  );
});

describe('the fakes', () => {
  it('share one file store, so a location from one is readable through MediaAccess', async () => {
    const platform = createFakePlatform();
    const writer = await platform.exportSink.open({ suggestedName: 'a', mimeType: 'video/webm' });
    expect(writer.ok).toBe(true);
    if (!writer.ok) return;
    await writer.value.write(0, new Uint8Array([1, 2, 3]));
    const closed = await writer.value.close();
    if (!closed.ok) throw new Error('close failed');

    const reader = await platform.mediaAccess.open(closed.value.location);

    expect(closed.value.displayName).toBe('a.webm');
    expect(reader.ok && reader.value.size).toBe(3);
    expect(platform.memory.files.get(closed.value.location)?.bytes).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it('fail every write of a file past the size limit with no-space, and keep the writer failed', async () => {
    const platform = createFakePlatform({ maxFileBytes: 10 });
    const created = await platform.appPaths.store('cache').create('big.bin');
    if (!created.ok) throw new Error('create failed');
    const writer = created.value;

    const tooBig = await writer.write(0, new Uint8Array(11));
    const afterwards = await writer.write(0, new Uint8Array(1));
    const closed = await writer.close();
    await writer.abort();

    expect(tooBig).toEqual({
      ok: false,
      failure: { code: 'no-space', message: expect.any(String) },
    });
    expect(afterwards).toEqual(tooBig);
    expect(closed).toEqual(tooBig);
    expect(platform.memory.files.size).toBe(0);
  });

  it('answer a picker with no queued answer as cancelled and record what was asked', async () => {
    const { assetPicker } = createFakePlatform();

    const result = await assetPicker.pick('audio');

    expect(result.ok).toBe(false);
    expect(assetPicker.requests).toEqual(['audio']);
  });

  it('refuse the next keep-awake acquire with the scripted code, then work again', async () => {
    const { keepAwake } = createFakePlatform();
    keepAwake.failNext('unsupported');

    const refused = await keepAwake.acquire();
    const granted = await keepAwake.acquire();

    expect(refused.ok).toBe(false);
    expect(granted.ok).toBe(true);
    expect(keepAwake.activeHolds()).toBe(1);
  });
});

describe('the testing entry point', () => {
  it('exports the contract suites, the fakes, and the shared helpers, and nothing else at run time', () => {
    expect(Object.keys(testing).sort()).toEqual([
      'appPathsContract',
      'assetPickerContract',
      'check',
      'createFakeAppPaths',
      'createFakeAssetPicker',
      'createFakeExportSink',
      'createFakeKeepAwake',
      'createFakeMediaAccess',
      'createFakePlatform',
      'createFakeProjectFiles',
      'createMemoryFiles',
      'exportSinkContract',
      'failedWith',
      'isPlainData',
      'keepAwakeContract',
      'mediaAccessContract',
      'patternBytes',
      'pause',
      'projectFilesContract',
      'readAll',
      'runContractSuite',
      'sameBytes',
      'sameValue',
      'skip',
      'succeeded',
      'throwsUsageError',
    ]);
  });
});
