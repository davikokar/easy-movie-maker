import { PlatformUsageError } from '../index';
import type { ByteWriter, PlatformFailure, PlatformResult, StoredFile } from '../index';
import type { OpfsFolder } from './locations';
import {
  aborted,
  attempt,
  directoryAt,
  holdLock,
  moveFile,
  splitName,
  stagedLockName,
  TEMPORARY_FOLDER,
} from './opfs';
import type { LockManagerLike } from './opfs';

export interface OpfsWriterOptions<Closed> {
  readonly root: FileSystemDirectoryHandle;
  readonly folder: OpfsFolder;
  /** A name that passed `checkStoreName`. */
  readonly name: string;
  /** Turns the file that `close` put under `name` into what the writer's `close` resolves. */
  readonly finish: (file: StoredFile) => Closed;
  /** Guards the staged file so a sweep can tell a live writer's from a dead one's; none where there are no Web Locks. */
  readonly locks?: LockManagerLike | undefined;
}

/** Stages writes in a temporary file and moves it under `name` on close, so the name never holds a partial file. */
export async function createOpfsWriter<Closed>(
  options: OpfsWriterOptions<Closed>,
): Promise<PlatformResult<ByteWriter<Closed>>> {
  const { root, folder, name, finish, locks } = options;

  // The lock is taken before the file exists and let go only once the file is moved or removed.
  const temporaryName = crypto.randomUUID();
  // `holdLock` answers `undefined` for a failed request as for no lock manager, so the request is watched.
  const request: { failed: boolean; error?: unknown } = { failed: false };
  const watched: LockManagerLike | undefined = locks && {
    async request(lockName, lockOptions, callback) {
      try {
        return await locks.request(lockName, lockOptions, callback);
      } catch (error) {
        request.failed = true;
        request.error = error;
        throw error;
      }
    },
  };
  const hold = await holdLock(watched, stagedLockName(temporaryName));
  // A staged file that a sweep could take for a dead writer's is never created.
  if (!hold && request.failed) {
    const { error } = request;
    const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    if (error instanceof Error && error.name === 'AbortError') {
      return aborted(`The lock of the staged file was aborted (${detail})`);
    }
    return {
      ok: false,
      failure: { code: 'io-error', message: `The lock of the staged file was refused (${detail})` },
    };
  }
  const unlock = (): void => hold?.release();

  const staged = await attempt(async () => {
    const directory = await directoryAt(root, [TEMPORARY_FOLDER], true);
    const handle = await directory.getFileHandle(temporaryName, { create: true });
    try {
      return { directory, handle, stream: await handle.createWritable() };
    } catch (error) {
      await directory.removeEntry(temporaryName).catch(() => undefined);
      throw error;
    }
  }).catch((error: unknown) => {
    unlock();
    throw error;
  });
  if (!staged.ok) {
    unlock();
    return staged;
  }
  const { directory, handle, stream } = staged.value;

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

  // An abort that arrives before the move starts wins and leaves any earlier file alone; once the move has
  // replaced the earlier file, close wins and the abort waits for it, so the name never goes missing.
  const commit = async (): Promise<PlatformResult<Closed>> => {
    const { directories, leaf } = splitName(name);
    let moveStarted = false;
    try {
      const closed = await attempt(async () => {
        await stream.close();
        if (abortRequested) return undefined;
        const target = await directoryAt(root, [folder, ...directories], true);
        if (abortRequested) return undefined;
        moveStarted = true;
        await moveFile(handle, target, leaf);
        const file = await (await target.getFileHandle(leaf)).getFile();
        return finish({ name, size: file.size, modified: file.lastModified });
      });
      state = 'done';
      if (abortRequested && !moveStarted) {
        await discard();
        return aborted('The writer was aborted while it closed');
      }
      if (!closed.ok) {
        await discard();
        return closed;
      }
      return closed as PlatformResult<Closed>;
    } finally {
      unlock();
    }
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
        try {
          await writing;
          await discard();
        } finally {
          unlock();
        }
      })();
      return aborting;
    },
  };
  return { ok: true, value: writer };
}
