import { parseProjectFile } from '@moviemaker/core';
import { MAX_PROJECT_FILE_BYTES } from '@moviemaker/platform';
import type {
  AppPaths,
  MediaAccess,
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
  StoreWriter,
} from '@moviemaker/platform';

import type { RecoveryCopyPort, RecoveryOffer } from './controller';

export const RECOVERY_COPY_NAME = 'recovery-copy.mmproj';
export const RECOVERY_RECORD_NAME = 'recovery-record.json';

const RECORD_VERSION = 1;

export function thrownFailure(error: unknown): PlatformFailure {
  return { code: 'io-error', message: error instanceof Error ? error.message : String(error) };
}

// An adapter breaking its contract by rejecting is answered like any other I/O failure.
export async function attempt<T>(
  call: () => Promise<PlatformResult<T>>,
): Promise<PlatformResult<T>> {
  try {
    return await call();
  } catch (error) {
    return { ok: false, failure: thrownFailure(error) };
  }
}

function recordText(file: ProjectEntry | undefined): string {
  return JSON.stringify({
    version: RECORD_VERSION,
    file:
      file === undefined
        ? null
        : { location: file.location, name: file.name, modified: file.modified },
  });
}

/** The saved file a record names; undefined for anything that is not a well-formed record. */
function fileOfRecord(text: string): ProjectEntry | undefined {
  let record: unknown;
  try {
    record = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof record !== 'object' || record === null) return undefined;
  const { version, file } = record as { version?: unknown; file?: unknown };
  if (version !== RECORD_VERSION || typeof file !== 'object' || file === null) return undefined;
  const { location, name, modified } = file as Record<string, unknown>;
  if (typeof location !== 'string' || typeof name !== 'string') return undefined;
  if (typeof modified !== 'number' || !Number.isFinite(modified)) return undefined;
  return { location, name, modified };
}

function sameFile(a: ProjectEntry | undefined, b: ProjectEntry | undefined): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.location === b.location && a.name === b.name && a.modified === b.modified;
}

export interface RecoveryCopyPorts {
  readonly appPaths: AppPaths;
  /** Reads the copy back through `store('recovery').location(name)`: `AppStore` has no read. */
  readonly access: MediaAccess;
}

/** The one recovery copy of the app and its record, in `AppPaths.store('recovery')`. */
export function createRecoveryCopy(ports: RecoveryCopyPorts): RecoveryCopyPort {
  const store = ports.appPaths.store('recovery');
  // Writes and deletions run one after the other, so a deletion never overtakes a write in flight.
  let tail: Promise<unknown> = Promise.resolve();
  // The file the record in the store is known to name, as this port wrote it; undefined when it is
  // not known (at start-up the record belongs to the previous session) or the record was removed.
  let recorded: { readonly file: ProjectEntry | undefined } | undefined;

  function enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const run = tail.then(operation, operation);
    tail = run.catch(() => undefined);
    return run;
  }

  async function abortQuietly(writer: StoreWriter): Promise<void> {
    try {
      await writer.abort();
    } catch {
      // The copy's failure is what the caller needs; an abort that throws adds nothing.
    }
  }

  // Every path ends with the writer closed, or aborted when nothing was committed.
  async function writeFile(
    name: string,
    text: string,
    cancelled: () => boolean,
  ): Promise<PlatformFailure | undefined> {
    const created = await attempt(() => store.create(name));
    if (!created.ok) return created.failure;
    const writer = created.value;
    let committed = false;
    try {
      if (cancelled()) return { code: 'aborted', message: 'The write was cancelled' };
      const written = await writer.write(0, new TextEncoder().encode(text));
      if (!written.ok) return written.failure;
      if (cancelled()) return { code: 'aborted', message: 'The write was cancelled' };
      const closed = await writer.close();
      if (!closed.ok) return closed.failure;
      committed = true;
      return undefined;
    } catch (error) {
      return thrownFailure(error);
    } finally {
      if (!committed) await abortQuietly(writer);
    }
  }

  async function readText(name: string): Promise<PlatformResult<string>> {
    const opened = await attempt(() => ports.access.open(store.location(name)));
    if (!opened.ok) return opened;
    const reader = opened.value;
    try {
      if (reader.size > MAX_PROJECT_FILE_BYTES) {
        return {
          ok: false,
          failure: {
            code: 'too-large',
            message: `${reader.size} bytes is over the project file limit`,
          },
        };
      }
      const bytes = await attempt(() => reader.read(0, reader.size));
      if (!bytes.ok) return bytes;
      try {
        const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.value);
        return { ok: true, value: text };
      } catch {
        return { ok: false, failure: { code: 'io-error', message: 'The copy is not UTF-8' } };
      }
    } finally {
      reader.close();
    }
  }

  async function readRecord(): Promise<ProjectEntry | undefined> {
    const text = await readText(RECOVERY_RECORD_NAME);
    return text.ok ? fileOfRecord(text.value) : undefined;
  }

  return {
    write(text, file, cancelled = () => false) {
      return enqueue(async () => {
        // A record that may name another file goes before the copy, and if it stays nothing is
        // written: a crash or a failure after that leaves a copy with no record (so no file),
        // never one with another file's record.
        if (recorded === undefined || !sameFile(recorded.file, file)) {
          const removed = await attempt(() => store.delete(RECOVERY_RECORD_NAME));
          if (!removed.ok) return removed.failure;
          recorded = undefined;
        }
        const copy = await writeFile(RECOVERY_COPY_NAME, text, cancelled);
        if (copy !== undefined) return copy;
        const record = await writeFile(RECOVERY_RECORD_NAME, recordText(file), cancelled);
        if (record === undefined) recorded = { file };
        return record;
      });
    },

    delete() {
      return enqueue(async () => {
        // The copy first: a record left alone offers nothing.
        const copy = await attempt(() => store.delete(RECOVERY_COPY_NAME));
        const record = await attempt(() => store.delete(RECOVERY_RECORD_NAME));
        if (!copy.ok) return copy.failure;
        return record.ok ? undefined : record.failure;
      });
    },

    async find() {
      const listed = await attempt(() => store.list());
      if (!listed.ok) return listed;
      const copy = listed.value.find((stored) => stored.name === RECOVERY_COPY_NAME);
      if (copy === undefined) return { ok: true, value: undefined };

      const hasRecord = listed.value.some((stored) => stored.name === RECOVERY_RECORD_NAME);
      const file = hasRecord ? await readRecord() : undefined;
      const text = await readText(RECOVERY_COPY_NAME);
      const parsed = text.ok ? parseProjectFile(text.value) : undefined;
      const offer: RecoveryOffer = {
        file,
        modified: copy.modified,
        restorable: parsed?.ok === true,
        ...(parsed?.ok === true && parsed.readOnly !== undefined
          ? { readOnly: parsed.readOnly }
          : {}),
      };
      return { ok: true, value: offer };
    },

    read: () => readText(RECOVERY_COPY_NAME),
  };
}
