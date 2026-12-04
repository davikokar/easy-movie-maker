export interface MemoryFile {
  bytes: Uint8Array<ArrayBuffer>;
  modified: number;
}

/** The files behind the fakes that share it, keyed by location; tests read and seed `files` directly. */
export interface MemoryFiles {
  readonly files: Map<string, MemoryFile>;
  readonly now: () => number;
  /** A write that would grow a file past this fails with 'no-space'. */
  readonly maxFileBytes: number;
}

export interface MemoryFilesOptions {
  readonly now?: () => number;
  readonly maxFileBytes?: number;
}

const DEFAULT_MAX_FILE_BYTES = 256 * 1024 * 1024;

export function createMemoryFiles(options: MemoryFilesOptions = {}): MemoryFiles {
  return {
    files: new Map(),
    now: options.now ?? Date.now,
    maxFileBytes: options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES,
  };
}

/** A new file under `location`, replacing any earlier one. */
export function putMemoryFile(
  memory: MemoryFiles,
  location: string,
  bytes: Uint8Array,
): MemoryFile {
  const file = { bytes: bytes.slice(), modified: memory.now() };
  memory.files.set(location, file);
  return file;
}

export function filesUnder(
  memory: MemoryFiles,
  prefix: string,
): readonly { name: string; file: MemoryFile }[] {
  return [...memory.files]
    .filter(([location]) => location.startsWith(prefix))
    .map(([location, file]) => ({ name: location.slice(prefix.length), file }));
}

export async function tick(): Promise<void> {
  await Promise.resolve();
}
