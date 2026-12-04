import {
  createBrowserAssetPicker,
  createBrowserExportSink,
  createBrowserKeepAwake,
  createBrowserMediaAccess,
  createBrowserProjectFiles,
} from '@moviemaker/platform/browser';
import type { WakeLockLike } from '@moviemaker/platform/browser';
import {
  assetPickerContract,
  exportSinkContract,
  keepAwakeContract,
  projectFilesContract,
  runContractSuite,
} from '@moviemaker/platform/testing';
import type {
  AssetPickerSubject,
  ContractSuite,
  ExportSinkSubject,
  KeepAwakeSubject,
  ProjectFilesSubject,
} from '@moviemaker/platform/testing';

import { createBrowserPlatform } from './platform';
import type { BrowserPlatform } from './platform';
import {
  assert,
  createSandbox,
  expectFailure,
  expectOk,
  patternBytes,
  prefixed,
  runStorageChecks,
  sameBytes,
  writeRawFile,
} from './platform-check-shared';
import type { CheckReply, CheckRequest, CheckResult, Sandbox } from './platform-check-shared';

// Emitted by the plugin in vite.config.ts.
const RANGE_FIXTURE_PATH = '/range-fixture.bin';

async function exportSinkSubject(sandbox: Sandbox): Promise<ExportSinkSubject> {
  const root = await sandbox.newRoot();
  const options = { root: async () => root };
  return {
    sink: createBrowserExportSink(options),
    access: createBrowserMediaAccess(options),
    // The staged files count: an export that is not finished is a partial file.
    async exportedLocations() {
      const found: string[] = [];
      for (const folder of ['exports', '.tmp']) {
        try {
          const directory = await root.getDirectoryHandle(folder);
          for await (const name of directory.keys()) {
            found.push(folder === 'exports' ? `opfs:exports/${name}` : `staged:${name}`);
          }
        } catch (error) {
          if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
        }
      }
      return found;
    },
  };
}

const exportSinkBrowserSuite: ContractSuite<ExportSinkSubject> = {
  name: 'ExportSink in the browser',
  cases: [
    {
      name: 'two exports with the same suggested name are two files',
      async run(subject) {
        const request = { suggestedName: 'Holiday.mp4', mimeType: 'video/mp4' } as const;
        const locations: string[] = [];
        for (const seed of [1, 2]) {
          const writer = expectOk(await subject.sink.open(request), 'open');
          expectOk(await writer.write(0, patternBytes(64, seed)), 'write');
          locations.push(expectOk(await writer.close(), 'close').location);
        }
        assert(locations[0] !== locations[1], 'the second export took the first one’s location');
        assert((await subject.exportedLocations()).length === 2, 'the destination is not 2 files');
        const reader = expectOk(await subject.access.open(locations[0] ?? ''), 'open the first');
        sameBytes(
          expectOk(await reader.read(0, reader.size), 'read the first'),
          patternBytes(64, 1),
          'the first export',
        );
      },
    },
  ],
};

async function projectFilesSubject(sandbox: Sandbox): Promise<ProjectFilesSubject> {
  const root = await sandbox.newRoot();
  let interrupted = false;
  const files = createBrowserProjectFiles({
    root: async () => {
      if (interrupted) {
        interrupted = false;
        throw new DOMException('The write was interrupted', 'InvalidStateError');
      }
      return root;
    },
  });
  await writeRawFile(root, 'data', 'outside.mmproj', patternBytes(10));
  return {
    files,
    async seed(bytes) {
      const name = `${crypto.randomUUID()}.mmproj`;
      await writeRawFile(root, 'projects', name, bytes);
      return `opfs:projects/${name}`;
    },
    outsideLocation: 'opfs:data/outside.mmproj',
    interruptNextWrite() {
      interrupted = true;
    },
  };
}

// The seam for the file dialog, which cannot open headless: the test answers it with files or none.
async function assetPickerSubject(sandbox: Sandbox): Promise<AssetPickerSubject> {
  const root = await sandbox.newRoot();
  const options = { root: async () => root };
  let answer: readonly File[] = [];
  return {
    picker: createBrowserAssetPicker({
      ...options,
      chooseFiles: async () => {
        const chosen = answer;
        answer = [];
        return chosen;
      },
    }),
    access: createBrowserMediaAccess(options),
    choose(chosen) {
      answer = chosen.map(
        (file) => new File([new Uint8Array(file.bytes)], file.name, { type: file.mimeType }),
      );
    },
    dismiss() {
      answer = [];
    },
  };
}

interface TrackedWakeLock {
  readonly wakeLock: () => WakeLockLike | undefined;
  readonly sentinels: WakeLockSentinel[];
  readonly releaseCalls: () => number;
}

// The real `navigator.wakeLock`, remembering each sentinel and each release the implementation made.
function trackedWakeLock(): TrackedWakeLock {
  const sentinels: WakeLockSentinel[] = [];
  let releases = 0;
  return {
    sentinels,
    releaseCalls: () => releases,
    wakeLock() {
      const lock = typeof navigator.wakeLock === 'undefined' ? undefined : navigator.wakeLock;
      if (!lock) return undefined;
      return {
        async request(type) {
          const sentinel = await lock.request(type);
          sentinels.push(sentinel);
          return {
            get released() {
              return sentinel.released;
            },
            release() {
              releases += 1;
              return sentinel.release();
            },
          };
        },
      };
    },
  };
}

function keepAwakeSubject(): KeepAwakeSubject {
  const tracked = trackedWakeLock();
  return {
    keepAwake: createBrowserKeepAwake({ wakeLock: tracked.wakeLock }),
    activeHolds: () => tracked.sentinels.length - tracked.releaseCalls(),
  };
}

async function eventually(condition: () => boolean, milliseconds: number): Promise<boolean> {
  const deadline = performance.now() + milliseconds;
  while (performance.now() < deadline) {
    if (condition()) return true;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return condition();
}

const keepAwakeBrowserSuite: ContractSuite<TrackedWakeLock> = {
  name: 'KeepAwake in the browser',
  cases: [
    {
      name: 'availability is reported honestly and a release reaches the browser',
      async run(tracked) {
        const result = await createBrowserKeepAwake({ wakeLock: tracked.wakeLock }).acquire();
        if (typeof navigator.wakeLock === 'undefined') {
          expectFailure(result, 'unsupported', 'acquire without a wake lock');
          return;
        }
        if (!result.ok) {
          expectFailure(result, 'permission-denied', 'acquire where the browser refuses');
          return;
        }
        const [sentinel] = tracked.sentinels;
        assert(sentinel !== undefined && !sentinel.released, 'the browser lock is not held');
        result.value.release();
        assert(
          await eventually(() => sentinel.released, 2000),
          'the browser lock was not released after release()',
        );
      },
    },
  ],
};

function moduleScriptPath(): string {
  const source = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  if (!source?.startsWith('/')) throw new Error('the page has no module script under its origin');
  return source;
}

function runInWorker(request: CheckRequest): Promise<readonly CheckResult[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./platform-check.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<CheckReply>) => {
      worker.terminate();
      if ('error' in event.data) reject(new Error(`the check worker failed: ${event.data.error}`));
      else resolve(event.data.results);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the check worker failed to run: ${event.message}`));
    });
    worker.postMessage(request);
  });
}

async function describeEnvironment(): Promise<CheckResult> {
  const tracked = trackedWakeLock();
  const result = await createBrowserKeepAwake({ wakeLock: tracked.wakeLock }).acquire();
  if (result.ok) result.value.release();
  const root = await navigator.storage.getDirectory();
  const probeName = `platform-check-${crypto.randomUUID()}`;
  const handle = await root.getFileHandle(probeName, { create: true });
  await root.removeEntry(probeName);
  const wakeLock = `navigator.wakeLock ${typeof navigator.wakeLock === 'undefined' ? 'absent' : 'present'}, acquire ${result.ok ? 'granted' : result.failure.code}`;
  const picker = `showOpenFilePicker ${'showOpenFilePicker' in globalThis ? 'present' : 'absent'} (not exercised: it needs a dialog)`;
  const move = `FileSystemHandle.move ${'move' in handle ? 'present' : 'absent'}`;
  return {
    name: '[page] info: environment',
    ok: true,
    message: [wakeLock, picker, move].join('; '),
  };
}

/** Runs every contract suite against the browser implementation: the page's, and a worker's MediaAccess and AppPaths. */
export async function runPlatformChecks(): Promise<CheckResult[]> {
  const request: CheckRequest = {
    httpPaths: ['/index.html', RANGE_FIXTURE_PATH],
    compressiblePath: moduleScriptPath(),
  };
  const results: CheckResult[] = [...(await runStorageChecks('page', request))];
  const sandbox = await createSandbox();
  try {
    results.push(
      ...prefixed('page', [
        ...(await runContractSuite(exportSinkContract, () => exportSinkSubject(sandbox))),
        ...(await runContractSuite(exportSinkBrowserSuite, () => exportSinkSubject(sandbox))),
        ...(await runContractSuite(projectFilesContract, () => projectFilesSubject(sandbox))),
        ...(await runContractSuite(assetPickerContract, () => assetPickerSubject(sandbox))),
        ...(await runContractSuite(keepAwakeContract, keepAwakeSubject)),
        ...(await runContractSuite(keepAwakeBrowserSuite, trackedWakeLock)),
      ]),
    );
  } finally {
    await sandbox.dispose();
  }
  results.push(...(await runInWorker(request)));
  results.push(await describeEnvironment());
  return results;
}

interface PlaygroundHost {
  moviemakerPlayground?: object;
}

/** The page's platform and the check that runs the contract suites against the real browser. */
export function installPlatformHook(): BrowserPlatform {
  const platform = createBrowserPlatform();
  const host = globalThis as PlaygroundHost;
  host.moviemakerPlayground = {
    ...host.moviemakerPlayground,
    platform,
    platformCheck: runPlatformChecks,
  };
  return platform;
}
