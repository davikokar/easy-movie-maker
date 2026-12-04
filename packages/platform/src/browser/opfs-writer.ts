import { PlatformUsageError } from '../index';
import type { ByteWriter, PlatformFailure, PlatformResult, StoredFile } from '../index';
import type { OpfsFolder } from './locations';
import { attempt, directoryAt, moveFile, splitName, TEMPORARY_FOLDER } from './opfs';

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

  let open = true;
  let busy = false;
  let writing: Promise<PlatformResult<undefined>> | undefined;
  let failure: PlatformFailure | undefined;

  const discard = async (): Promise<void> => {
    await stream.abort().catch(() => undefined);
    await directory.removeEntry(temporaryName).catch(() => undefined);
  };

  const writer: ByteWriter<Closed> = {
    async write(position, data) {
      if (!open) throw new PlatformUsageError('closed', 'The writer is closed');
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
      if (!open) throw new PlatformUsageError('closed', 'The writer is closed');
      if (busy) throw new PlatformUsageError('busy', 'A write is in flight');
      if (failure) return { ok: false, failure };
      open = false;
      const closed = await attempt(async () => {
        await stream.close();
        const { directories, leaf } = splitName(name);
        const target = await directoryAt(root, [folder, ...directories], true);
        await moveFile(handle, target, leaf);
        const file = await (await target.getFileHandle(leaf)).getFile();
        return finish({ name, size: file.size, modified: file.lastModified });
      });
      if (!closed.ok) await discard();
      return closed;
    },

    async abort() {
      if (!open) return;
      open = false;
      await writing;
      await discard();
    },
  };
  return { ok: true, value: writer };
}
