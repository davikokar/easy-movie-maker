import { startMixFeeder } from '@moviemaker/audio';
import { createPreparedAudioSource } from '@moviemaker/media';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { ISOLATION_REPLY, ISOLATION_REQUEST } from './mix-preview-shared';

// The worker creates its own platform parts: adapters never cross a message.
const source = createPreparedAudioSource({
  access: createBrowserMediaAccess(),
  appPaths: createBrowserAppPaths(),
});

self.addEventListener('message', (event: MessageEvent<unknown>) => {
  const data = event.data as { type?: unknown } | null;
  if (typeof data !== 'object' || data === null || data.type !== ISOLATION_REQUEST) return;
  self.postMessage({ type: ISOLATION_REPLY, crossOriginIsolated: self.crossOriginIsolated });
});

startMixFeeder(self, { source });
