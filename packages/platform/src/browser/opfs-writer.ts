import { PlatformUsageError } from '../index';
import type { ByteWriter, PlatformFailure, PlatformResult, StoredFile } from '../index';
import type { OpfsFolder } from './locations';
import { aborted, attempt, directoryAt, moveFile, splitName, TEMPORARY_FOLDER } from './opfs';

export interface OpfsWriterOptions<Closed> {
  readonly root: FileSystemDirectoryHandle;
  readonly folder: OpfsFolder;
  /** A name that passed `checkStoreName`. */
  readonly name: string;
  /** Turns the file that `close` put under `name` into what the writer's `close` resolves. */
  readonly finish: (file: StoredFile) => Closed;
}

/** Stages writes in a temporary file and moves it under `name` on close, so the name never holds a partial file. */
export async function createOpfsWriter<Closed>(
  options: OpfsWriterOptions<Closed>,
): Promise<PlatformResult<ByteWriter<Closed>>> {
  const { root, folder, name, finish } = options;

  const staged = await attempt(async () => {
    const directory = await directoryAt(root, [TEMPORARY_FOLDER], true);
    const temporaryName = crypto.randomUUID();
    const handle = await directory.getFileHandle(temporaryName, { create: true });
    try {
      return { directory, temporaryName, handle, stream: await handle.createWritable() };
    } catch (error) {
      await directory.removeEntry(temporaryName).catch(() => undefined);
      throw error;
    }
  });
  if (!staged.ok) return staged;
  const { directory, temporaryName, handle, stream } = staged.value;

  let state: 'open' | 'closing' | 'done' = 'open';
  let busy = false;
  let writing: Promise<PlatformResult<undefined>> | undefined;
  let failure: PlatformFailure | undefined;
  let closing: Promise<PlatformResult<Closed>> | undefined;
  let abortRequested = false;
  let aborting: Promise<void> | undefined;

  const discard = async (): Promise<void> => {
    await stream.abort().catch(() => undefined);
    await directory.removeEntry(temporaryName).catch(() => undefined);
  };

  // An abort that arrives while `commit` runs wins: nothing stays under the name, and close answers 'aborted'.
  const commit = async (): Promise<PlatformResult<Closed>> => {
    const { directories, leaf } = splitName(name);
    let placedIn = undefined as FileSystemDirectoryHandle | undefined;
    const closed = await attempt(async () => {
      await stream.close();
      if (abortRequested) return undefined;
      const target = await directoryAt(root, [folder, ...directories], true);
      if (abortRequested) return undefined;
      await moveFile(handle, target, leaf);
      placedIn = target;
      const file = await (await target.getFileHandle(leaf)).getFile();
      return finish({ name, size: file.size, modified: file.lastModified });
    });
    state = 'done';
    if (abortRequested) {
      if (placedIn) await placedIn.removeEntry(leaf).catch(() => undefined);
      await discard();
      return aborted('The writer was aborted while it closed');
    }
    if (!closed.ok) {
      await discard();
      return closed;
    }
    return closed as PlatformResult<Closed>;
  };

  const writer: ByteWriter<Closed> = {
    async write(position, data) {
      if (state !== 'open') throw new PlatformUsageError('closed', 'The writer is closed');
      if (busy) throw new PlatformUsageError('busy', 'A write is already in flight');
      if (!Number.isSafeInteger(position) || position < 0) {
        throw new PlatformUsageError('invalid-range', `Invalid write position ${position}`);
      }
      if (failure) return { ok: false, failure };
      busy = true;
      try {
        const bytes =
          data.buffer instanceof ArrayBuffer ? (data as Uint8Array<ArrayBuffer>) : data.slice();
        writing = attempt(async () => {
          await stream.write({ type: 'write', position, data: bytes });
          return undefined;
        });
        const result = await writing;
        if (result.ok) return result;
        failure = result.failure;
        return result;
      } finally {
        busy = false;
      }
    },

    async close() {
      if (state !== 'open') throw new PlatformUsageError('closed', 'The writer is closed');
      if (busy) throw new PlatformUsageError('busy', 'A write is in flight');
      if (failure) return { ok: false, failure };
      state = 'closing';
      closing = commit();
      return closing;
    },

    abort() {
      if (aborting) return aborting;
      if (state === 'closing') {
        abortRequested = true;
        aborting = (closing as Promise<unknown>).then(
          () => undefined,
          () => undefined,
        );
        return aborting;
      }
      if (state === 'done') return Promise.resolve();
      state = 'done';
      aborting = (async () => {
        await writing;
        await discard();
      })();
      return aborting;
    },
  };
  return { ok: true, value: writer };
}
