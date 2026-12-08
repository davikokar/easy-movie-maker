import {
  createBrowserAppPaths,
  createBrowserMediaAccess,
  sweepStagedFiles,
} from '@moviemaker/platform/browser';
import {
  check,
  patternBytes,
  readAll,
  sameBytes,
  sameValue,
  succeeded,
} from '@moviemaker/platform/testing';
import type { ContractSuite } from '@moviemaker/platform/testing';

import { put, stagedFileNames, tmpEntryNames } from './sandbox';

/** A dedicated worker that holds a writer open over a root, until it is terminated. */
export interface WriterHolder {
  terminate(): void;
}

export interface StagedAcrossContextsSubject {
  readonly root: FileSystemDirectoryHandle;
  /** Resolves once the worker's writer has written its bytes and is still open. */
  holdInWorker(root: FileSystemDirectoryHandle, size: number): Promise<WriterHolder>;
}

export const stagedAcrossContextsSuite: ContractSuite<StagedAcrossContextsSubject> = {
  name: 'Staged files across contexts',
  cases: [
    {
      name: 'a writer in a dedicated worker keeps its staged file through a sweep from the page, and loses it when the worker ends',
      async run({ root, holdInWorker }) {
        const options = { root: async () => root };
        const store = createBrowserAppPaths(options).store('data');
        const access = createBrowserMediaAccess(options);
        const earlier = patternBytes(100, 1);
        await put(store, 'held.bin', earlier);

        const holder = await holdInWorker(root, 4096);
        try {
          check((await stagedFileNames(root)).length === 1, 'the worker did not stage one file');
          sameValue(
            succeeded(await sweepStagedFiles(options), 'sweep with the worker alive'),
            { removed: 0, kept: 1, failed: 0 },
            'a sweep while the worker holds its writer',
          );
          check((await stagedFileNames(root)).length === 1, 'the sweep removed the worker’s file');
        } finally {
          holder.terminate();
        }

        // The browser lets go of a worker's locks and open files when it ends, not at the moment of terminate().
        let removed = 0;
        const until = performance.now() + 5000;
        while ((await tmpEntryNames(root)).length > 0 && performance.now() < until) {
          removed += succeeded(
            await sweepStagedFiles(options),
            'sweep after the worker ended',
          ).removed;
          await new Promise((resolve) => setTimeout(resolve, 25));
        }
        check(removed === 1, `${removed} files were removed after the worker ended`);
        check((await tmpEntryNames(root)).length === 0, 'a file remains in .tmp');
        sameBytes(
          await readAll(access, store.location('held.bin'), 'read'),
          earlier,
          'the earlier file',
        );
      },
    },
  ],
};
