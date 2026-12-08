import { createBrowserAppPaths } from '@moviemaker/platform/browser';
import { patternBytes, succeeded } from '@moviemaker/platform/testing';

import { runStorageChecks } from './platform-check/storage-checks';
import type { CheckReply, HoldReply, WorkerRequest } from './platform-check/types';

// A writer left open on purpose: its lock lasts until the worker ends.
async function holdWriter(root: FileSystemDirectoryHandle, size: number): Promise<void> {
  const store = createBrowserAppPaths({ root: async () => root }).store('data');
  const writer = succeeded(await store.create('held.bin'), 'create');
  succeeded(await writer.write(0, patternBytes(size, 2)), 'write');
}

// The worker creates its own MediaAccess and AppPaths: adapters never cross a message.
self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const { data } = event;
  if (data.kind === 'hold-writer') {
    const reply = (message: HoldReply) => self.postMessage(message);
    holdWriter(data.root, data.size).then(
      () => reply({ held: true }),
      (error: unknown) => reply({ error: String(error) }),
    );
    return;
  }
  const reply = (message: CheckReply) => self.postMessage(message);
  runStorageChecks('worker', data.request).then(
    (results) => reply({ results }),
    (error: unknown) => reply({ error: String(error) }),
  );
});
