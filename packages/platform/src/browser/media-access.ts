import { checkRange, PlatformUsageError } from '../index';
import type { MediaAccess, MediaReader, PlatformResult } from '../index';
import { openHttpFile } from './http';
import type { FetchFunction } from './http';
import { parseLocation } from './locations';
import type { ParsedLocation } from './locations';
import {
  ABORTED,
  aborted,
  attempt,
  defaultOpfsRoot,
  failureOf,
  raceAbort,
  storedFileHandle,
} from './opfs';
import type { BrowserStorageOptions } from './opfs';

type StoredLocation = Extract<ParsedLocation, { kind: 'opfs' }>;

export interface BrowserMediaAccessOptions extends BrowserStorageOptions {
  /** Reads the page's own origin; the global `fetch` when absent. */
  readonly fetch?: FetchFunction;
}

const globalFetch: FetchFunction = (input, init) => globalThis.fetch(input, init);

async function readRange(
  handle: FileSystemFileHandle,
  start: number,
  end: number,
  size: number,
  modified: number,
): Promise<PlatformResult<Uint8Array<ArrayBuffer>>> {
  try {
    const file = await handle.getFile();
    if (file.size !== size || file.lastModified !== modified) {
      return { ok: false, failure: { code: 'changed', message: 'The file changed since open' } };
    }
    return { ok: true, value: new Uint8Array(await file.slice(start, end).arrayBuffer()) };
  } catch (error) {
    // A file replaced between getFile() and the read makes the snapshot unreadable.
    if (error instanceof DOMException && error.name === 'NotReadableError') {
      return { ok: false, failure: { code: 'changed', message: 'The file changed during a read' } };
    }
    return { ok: false, failure: failureOf(error) };
  }
}

function createStoredFileReader(
  handle: FileSystemFileHandle,
  size: number,
  modified: number,
): MediaReader {
  const closing = new AbortController();
  return {
    size,

    async read(start, end, options) {
      if (closing.signal.aborted) throw new PlatformUsageError('closed', 'The reader is closed');
      checkRange(start, end, size);
      const signal = options?.signal;
      if (signal?.aborted) return aborted('Aborted before reading');
      if (start === end) return { ok: true, value: new Uint8Array(0) };
      const stop = signal ? AbortSignal.any([closing.signal, signal]) : closing.signal;
      const result = await raceAbort(readRange(handle, start, end, size, modified), stop);
      return result === ABORTED ? aborted('Aborted during the read') : result;
    },

    close() {
      closing.abort();
    },
  };
}

async function openStoredFile(
  getRoot: () => Promise<FileSystemDirectoryHandle>,
  location: StoredLocation,
): Promise<PlatformResult<MediaReader>> {
  return attempt(async () => {
    const handle = await storedFileHandle(await getRoot(), location.folder, location.name);
    const file = await handle.getFile();
    return createStoredFileReader(handle, file.size, file.lastModified);
  });
}

/** Range reads of stored files and of files the origin serves; works on any thread, a dedicated worker included. */
export function createBrowserMediaAccess(options: BrowserMediaAccessOptions = {}): MediaAccess {
  const getRoot = options.root ?? defaultOpfsRoot;
  const fetchFn = options.fetch ?? globalFetch;

  return {
    async open(location, openOptions) {
      const signal = openOptions?.signal;
      if (signal?.aborted) return aborted('Aborted before opening');
      const parsed = parseLocation(location);
      if (parsed.kind === 'refused') return { ok: false, failure: parsed.failure };
      if (parsed.kind === 'http') return openHttpFile(fetchFn, parsed.path, openOptions);
      const opened = await raceAbort(openStoredFile(getRoot, parsed), signal);
      return opened === ABORTED ? aborted('Aborted while opening') : opened;
    },
  };
}
