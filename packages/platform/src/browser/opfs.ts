import type { PlatformFailure, PlatformResult, StoredFile } from '../index';
import { isStoreName } from './locations';
import type { OpfsFolder } from './locations';

/** The hidden folder of the origin private file system where writers stage files; never a served folder. */
export const TEMPORARY_FOLDER = '.tmp';
const MAX_SEGMENTS = 8;

export type OpfsRootProvider = () => Promise<FileSystemDirectoryHandle>;

/** What of `navigator.locks` is used. */
export interface LockManagerLike {
  request(
    name: string,
    options: { mode?: 'exclusive'; ifAvailable?: boolean },
    callback: (lock: unknown) => unknown,
  ): Promise<unknown>;
}

/** The lock manager, or `undefined` where there is none. */
export type LockManagerProvider = () => LockManagerLike | undefined;

export interface BrowserStorageOptions {
  /** The root of the origin private file system; `navigator.storage.getDirectory()` when absent. */
  readonly root?: OpfsRootProvider;
  /** The lock manager that staged files are guarded with; `navigator.locks` when absent. */
  readonly locks?: LockManagerProvider;
}

export const defaultLocks: LockManagerProvider = () =>
  typeof navigator !== 'undefined' && typeof navigator.locks?.request === 'function'
    ? navigator.locks
    : undefined;

export function resolveLocks(options: BrowserStorageOptions): LockManagerLike | undefined {
  return (options.locks ?? defaultLocks)();
}

/** The name of the Web Lock that guards the staged file `temporaryName`. */
export function stagedLockName(temporaryName: string): string {
  return `moviemaker-staged-${temporaryName}`;
}

export interface LockHold {
  release(): void;
}

/** Holds the exclusive lock `name` until `release`; `undefined` where there is no lock manager or the request fails. */
export function holdLock(
  locks: LockManagerLike | undefined,
  name: string,
): Promise<LockHold | undefined> {
  if (!locks) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    let release = (): void => undefined;
    const released = new Promise<void>((done) => {
      release = done;
    });
    try {
      locks
        .request(name, { mode: 'exclusive' }, () => {
          resolve({ release });
          return released;
        })
        .catch(() => resolve(undefined));
    } catch {
      resolve(undefined);
    }
  });
}

export const defaultOpfsRoot: OpfsRootProvider = async () => {
  if (typeof navigator === 'undefined' || typeof navigator.storage?.getDirectory !== 'function') {
    throw new DOMException('The origin private file system is not available', 'NotSupportedError');
  }
  return navigator.storage.getDirectory();
};

/** Turns what the file system API throws into a failure; anything that is not a DOMException is a bug and is rethrown. */
export function failureOf(error: unknown): PlatformFailure {
  if (!(error instanceof DOMException)) throw error;
  const detail = `${error.name}: ${error.message}`;
  switch (error.name) {
    case 'NotFoundError':
      return { code: 'not-found', message: detail };
    case 'QuotaExceededError':
      return { code: 'no-space', message: detail };
    case 'NotSupportedError':
      return { code: 'unsupported', message: detail };
    default:
      return { code: 'io-error', message: detail };
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotFoundError';
}

/** Runs `work`, answering a DOMException it throws as a failure. */
export async function attempt<T>(work: () => Promise<T>): Promise<PlatformResult<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    return { ok: false, failure: failureOf(error) };
  }
}

export function aborted<T>(message: string): PlatformResult<T> {
  return { ok: false, failure: { code: 'aborted', message } };
}

export const ABORTED = Symbol('aborted');

/** `work`'s outcome, or `ABORTED` as soon as `signal` aborts; an abandoned `work` is left to finish and its outcome dropped. */
export function raceAbort<T>(
  work: Promise<T>,
  signal: AbortSignal | undefined,
): Promise<T | typeof ABORTED> {
  if (!signal) return work;
  if (signal.aborted) {
    work.catch(() => undefined);
    return Promise.resolve(ABORTED);
  }
  return new Promise((resolve, reject) => {
    const onAbort = (): void => resolve(ABORTED);
    signal.addEventListener('abort', onAbort, { once: true });
    work.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener('abort', onAbort);
        reject(error);
      },
    );
  });
}

export function splitName(name: string): { directories: string[]; leaf: string } {
  const directories = name.split('/');
  return { leaf: directories.pop() as string, directories };
}

/** The nested directory at `segments`, created when `create` is set; a missing one is a NotFoundError. */
export async function directoryAt(
  root: FileSystemDirectoryHandle,
  segments: readonly string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle> {
  let directory = root;
  for (const segment of segments) {
    directory = await directory.getDirectoryHandle(segment, { create });
  }
  return directory;
}

/** The file a stored name is at; a missing one is a NotFoundError. */
export async function storedFileHandle(
  root: FileSystemDirectoryHandle,
  folder: OpfsFolder,
  name: string,
): Promise<FileSystemFileHandle> {
  const { directories, leaf } = splitName(name);
  const directory = await directoryAt(root, [folder, ...directories], false);
  return directory.getFileHandle(leaf);
}

/** A missing file is not an error. */
export async function removeStoredFile(
  root: FileSystemDirectoryHandle,
  folder: OpfsFolder,
  name: string,
): Promise<void> {
  const { directories, leaf } = splitName(name);
  try {
    const directory = await directoryAt(root, [folder, ...directories], false);
    await directory.removeEntry(leaf);
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
}

async function collectFiles(
  directory: FileSystemDirectoryHandle,
  prefix: readonly string[],
  files: StoredFile[],
): Promise<void> {
  for await (const [entryName, handle] of directory.entries()) {
    const segments = [...prefix, entryName];
    if (handle.kind === 'directory') {
      if (segments.length < MAX_SEGMENTS) await collectFiles(handle, segments, files);
      continue;
    }
    const name = segments.join('/');
    if (!isStoreName(name)) continue;
    try {
      const file = await handle.getFile();
      files.push({ name, size: file.size, modified: file.lastModified });
    } catch (error) {
      if (!isNotFound(error)) throw error;
    }
  }
}

/** Every file under `folder` whose name a store could have given; none for a folder not created yet. */
export async function listStoredFiles(
  root: FileSystemDirectoryHandle,
  folder: OpfsFolder,
): Promise<StoredFile[]> {
  const files: StoredFile[] = [];
  try {
    await collectFiles(await root.getDirectoryHandle(folder), [], files);
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  return files;
}

interface MovableHandle {
  move(destination: FileSystemDirectoryHandle, name: string): Promise<void>;
}

/** Moves `handle` to `directory` as `name`, replacing a file there. */
export async function moveFile(
  handle: FileSystemFileHandle,
  directory: FileSystemDirectoryHandle,
  name: string,
): Promise<void> {
  const movable = handle as FileSystemFileHandle & Partial<MovableHandle>;
  if (typeof movable.move !== 'function') {
    throw new DOMException('FileSystemHandle.move() is not available', 'NotSupportedError');
  }
  await movable.move(directory, name);
}
