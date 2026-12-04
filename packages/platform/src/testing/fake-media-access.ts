import { checkRange, PlatformUsageError } from '../index';
import type { AbortOptions, MediaAccess, MediaReader, PlatformResult } from '../index';
import { tick } from './memory-files';
import type { MemoryFiles } from './memory-files';

/** Locations of the fakes start with this; anything else is outside what they serve. */
export const MEMORY_LOCATION_PREFIX = 'memory:';

function failure<T>(
  code: 'aborted' | 'not-found' | 'permission-denied' | 'changed',
  message: string,
): PlatformResult<T> {
  return { ok: false, failure: { code, message } };
}

export interface FakeMediaAccess extends MediaAccess {
  /** The bytes read from the files so far. */
  bytesTaken(): number;
}

export function createFakeMediaAccess(memory: MemoryFiles): FakeMediaAccess {
  const taken = { bytes: 0 };
  return {
    bytesTaken: () => taken.bytes,

    async open(location, options?: AbortOptions) {
      if (options?.signal?.aborted) return failure('aborted', 'Aborted before opening');
      await tick();
      if (options?.signal?.aborted) return failure('aborted', 'Aborted while opening');
      if (!location.startsWith(MEMORY_LOCATION_PREFIX)) {
        return failure(
          'permission-denied',
          `Not a location this implementation serves: ${location}`,
        );
      }
      const file = memory.files.get(location);
      if (!file) return failure('not-found', `Nothing at ${location}`);
      return { ok: true, value: createReader(memory, taken, location, file.bytes.length) };
    },
  };
}

function createReader(
  memory: MemoryFiles,
  taken: { bytes: number },
  location: string,
  size: number,
): MediaReader {
  let closed = false;
  return {
    size,
    async read(start, end, options?: AbortOptions) {
      if (closed) throw new PlatformUsageError('closed', 'The reader is closed');
      checkRange(start, end, size);
      if (options?.signal?.aborted) return failure('aborted', 'Aborted before reading');
      if (start === end) return { ok: true, value: new Uint8Array(0) };
      await tick();
      if (closed) return failure('aborted', 'The reader was closed during the read');
      if (options?.signal?.aborted) return failure('aborted', 'Aborted while reading');
      const file = memory.files.get(location);
      if (!file) return failure('not-found', `Nothing at ${location} any more`);
      if (file.bytes.length !== size)
        return failure('changed', `The file is no longer ${size} bytes`);
      taken.bytes += end - start;
      return { ok: true, value: file.bytes.slice(start, end) };
    },
    close() {
      closed = true;
    },
  };
}
