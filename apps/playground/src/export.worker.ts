import { startExportWorker } from '@moviemaker/app-state';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

// The worker creates its own platform parts: adapters never cross a message.
startExportWorker(self, {
  access: createBrowserMediaAccess(),
  appPaths: createBrowserAppPaths(),
});
