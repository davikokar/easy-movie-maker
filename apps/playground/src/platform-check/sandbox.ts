import type { AppStore } from '@moviemaker/platform';
import { succeeded } from '@moviemaker/platform/testing';

import type { CheckResult } from './types';

export interface Sandbox {
  /** An empty directory of the real origin private file system, used as the root of one subject. */
  newRoot(): Promise<FileSystemDirectoryHandle>;
  dispose(): Promise<void>;
}

export async function createSandbox(): Promise<Sandbox> {
  const opfs = await navigator.storage.getDirectory();
  const name = `platform-check-${crypto.randomUUID()}`;
  const base = await opfs.getDirectoryHandle(name, { create: true });
  return {
    newRoot: () => base.getDirectoryHandle(crypto.randomUUID(), { create: true }),
    dispose: () => opfs.removeEntry(name, { recursive: true }),
  };
}

/** Disposes the sandbox; a failure is a result of its own, so that it cannot hide the cases that ran. */
export async function disposeSandbox(sandbox: Sandbox): Promise<CheckResult[]> {
  try {
    await sandbox.dispose();
    return [];
  } catch (error) {
    return [{ name: 'sandbox cleanup', status: 'failed', message: String(error) }];
  }
}

/** Everything in `.tmp/`, including the swap file Chromium lists beside the file of an open writable. */
export async function tmpEntryNames(root: FileSystemDirectoryHandle): Promise<string[]> {
  const names: string[] = [];
  try {
    const directory = await root.getDirectoryHandle('.tmp');
    for await (const name of directory.keys()) names.push(name);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
  }
  return names;
}

/** The files the implementation staged and has not moved or removed. */
export async function stagedFileNames(root: FileSystemDirectoryHandle): Promise<string[]> {
  return (await tmpEntryNames(root)).filter((name) => !name.endsWith('.crswap'));
}

export async function writeRawFile(
  root: FileSystemDirectoryHandle,
  folder: string,
  name: string,
  bytes: Uint8Array,
): Promise<void> {
  const directory = await root.getDirectoryHandle(folder, { create: true });
  const handle = await directory.getFileHandle(name, { create: true });
  const stream = await handle.createWritable();
  await stream.write(new Uint8Array(bytes));
  await stream.close();
}

export async function put(store: AppStore, name: string, bytes: Uint8Array): Promise<void> {
  const writer = succeeded(await store.create(name), `create ${name}`);
  succeeded(await writer.write(0, bytes), `write ${name}`);
  succeeded(await writer.close(), `close ${name}`);
}
