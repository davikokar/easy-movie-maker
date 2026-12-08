import type { ByteWriter, StoredFile } from '@moviemaker/platform';
import {
  createBrowserAppPaths,
  createBrowserMediaAccess,
  sweepStagedFiles,
} from '@moviemaker/platform/browser';
import type { StagedSweep } from '@moviemaker/platform/browser';
import { patternBytes, succeeded } from '@moviemaker/platform/testing';

import { put, stagedFileNames } from './sandbox';

export type SweepAnswer =
  | { readonly ok: true; readonly value: StagedSweep }
  | { readonly ok: false; readonly code: string };

/** What the spec drives from several pages: writers and sweeps over a named folder of the origin private file system. */
export interface StagedHook {
  /** Writes `size` bytes of `patternBytes(size, seed)` under `name` and closes. */
  put(directory: string, name: string, size: number, seed: number): Promise<void>;
  /** Opens a writer for `name`, writes the bytes, and leaves it open; the id names it for `close` and `abort`. */
  hold(directory: string, name: string, size: number, seed: number): Promise<number>;
  close(id: number): Promise<boolean>;
  abort(id: number): Promise<void>;
  staged(directory: string): Promise<string[]>;
  sweep(directory: string): Promise<SweepAnswer>;
  /** The bytes under `name`, or `undefined` where there is no such file. */
  read(directory: string, name: string): Promise<number[] | undefined>;
}

async function rootOf(directory: string): Promise<FileSystemDirectoryHandle> {
  const opfs = await navigator.storage.getDirectory();
  return opfs.getDirectoryHandle(`platform-check-staged-${directory}`, { create: true });
}

export function createStagedHook(): StagedHook {
  const writers = new Map<number, ByteWriter<StoredFile>>();
  let lastId = 0;
  const storeOf = async (directory: string) => {
    const root = await rootOf(directory);
    return createBrowserAppPaths({ root: async () => root }).store('data');
  };
  return {
    async put(directory, name, size, seed) {
      await put(await storeOf(directory), name, patternBytes(size, seed));
    },
    async hold(directory, name, size, seed) {
      const writer = succeeded(await (await storeOf(directory)).create(name), 'create');
      succeeded(await writer.write(0, patternBytes(size, seed)), 'write');
      lastId += 1;
      writers.set(lastId, writer);
      return lastId;
    },
    async close(id) {
      const writer = writers.get(id);
      if (!writer) throw new Error(`no writer ${id}`);
      writers.delete(id);
      return (await writer.close()).ok;
    },
    async abort(id) {
      const writer = writers.get(id);
      if (!writer) throw new Error(`no writer ${id}`);
      writers.delete(id);
      await writer.abort();
    },
    async staged(directory) {
      return stagedFileNames(await rootOf(directory));
    },
    async sweep(directory) {
      const root = await rootOf(directory);
      const swept = await sweepStagedFiles({ root: async () => root });
      return swept.ok ? { ok: true, value: swept.value } : { ok: false, code: swept.failure.code };
    },
    async read(directory, name) {
      const root = await rootOf(directory);
      const store = createBrowserAppPaths({ root: async () => root }).store('data');
      const opened = await createBrowserMediaAccess({ root: async () => root }).open(
        store.location(name),
      );
      if (!opened.ok) return undefined;
      const reader = opened.value;
      try {
        return Array.from(succeeded(await reader.read(0, reader.size), 'read'));
      } finally {
        reader.close();
      }
    },
  };
}
