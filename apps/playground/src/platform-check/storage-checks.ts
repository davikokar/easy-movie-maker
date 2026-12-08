import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';
import { appPathsContract, mediaAccessContract } from '@moviemaker/platform/testing';
import type { AppPathsSubject, MediaAccessSubject } from '@moviemaker/platform/testing';

import { httpSubject, httpSuite } from './http-suite';
import { countingFile, interceptDirectory, refusableRoot } from './interception';
import { prefixed, runSuite } from './run';
import { createSandbox, disposeSandbox, put } from './sandbox';
import type { Sandbox } from './sandbox';
import { storageSuite } from './storage-suite';
import type { CheckRequest, CheckResult } from './types';

// A subject's root is a directory of the real file system, so every call reaches the real API.
async function mediaAccessSubject(sandbox: Sandbox): Promise<MediaAccessSubject> {
  const root = await sandbox.newRoot();
  const store = createBrowserAppPaths({ root: async () => root }).store('data');
  let taken = 0;
  const countedRoot = interceptDirectory(root, {
    wrapFile: (file) =>
      countingFile(file, (bytes) => {
        taken += bytes;
      }),
  });

  return {
    access: createBrowserMediaAccess({ root: async () => countedRoot }),
    async seed(bytes) {
      const name = `seed-${crypto.randomUUID()}.bin`;
      await put(store, name, bytes);
      return store.location(name);
    },
    missingLocation: store.location('missing.bin'),
    outsideLocation: 'https://example.com/movie.mp4',
    async change(location, bytes) {
      await put(store, location.slice('opfs:data/'.length), bytes);
    },
    bytesTaken: () => taken,
  };
}

async function appPathsSubject(sandbox: Sandbox): Promise<AppPathsSubject> {
  const root = await sandbox.newRoot();
  const refusable = refusableRoot(root);
  return {
    paths: createBrowserAppPaths({ root: refusable.root }),
    access: createBrowserMediaAccess({ root: async () => root }),
    refuseNextWrite: refusable.refuseNextWrite,
  };
}

/** MediaAccess and AppPaths: the code that must work in a dedicated worker as well as on the page. */
export async function runStorageChecks(
  where: 'page' | 'worker',
  request: CheckRequest,
): Promise<CheckResult[]> {
  const sandbox = await createSandbox();
  const results: CheckResult[] = [];
  try {
    results.push(
      ...(await runSuite(mediaAccessContract, () => mediaAccessSubject(sandbox))),
      ...(await runSuite(appPathsContract, () => appPathsSubject(sandbox))),
      ...(await runSuite(httpSuite, () => httpSubject(request))),
      ...(await runSuite(storageSuite, async () => ({ root: await sandbox.newRoot() }))),
    );
  } finally {
    results.push(...(await disposeSandbox(sandbox)));
  }
  return prefixed(where, results);
}
