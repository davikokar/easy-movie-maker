import {
  createBrowserAssetPicker,
  createBrowserExportSink,
  createBrowserKeepAwake,
  createBrowserMediaAccess,
  createBrowserProjectFiles,
} from '@moviemaker/platform/browser';
import type { PageVisibility, WakeLockLike } from '@moviemaker/platform/browser';
import {
  assetPickerContract,
  check,
  exportSinkContract,
  failedWith,
  keepAwakeContract,
  patternBytes,
  projectFilesContract,
  sameBytes,
  succeeded,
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
import { refusableRoot } from './platform-check/interception';
import { prefixed, runSuite } from './platform-check/run';
import { createSandbox, disposeSandbox, writeRawFile } from './platform-check/sandbox';
import type { Sandbox } from './platform-check/sandbox';
import { runStorageChecks } from './platform-check/storage-checks';
import { createStagedHook } from './platform-check/staged-hook';
import { stagedAcrossContextsSuite } from './platform-check/staged-suite';
import type { StagedAcrossContextsSubject } from './platform-check/staged-suite';
import type {
  CheckReply,
  CheckRequest,
  CheckResult,
  HoldReply,
  WorkerRequest,
} from './platform-check/types';

// Emitted by the plugin in vite.config.ts.
const RANGE_FIXTURE_PATH = '/range-fixture.bin';

async function exportSinkSubject(sandbox: Sandbox): Promise<ExportSinkSubject> {
  const root = await sandbox.newRoot();
  const refusable = refusableRoot(root);
  return {
    sink: createBrowserExportSink({ root: refusable.root }),
    access: createBrowserMediaAccess({ root: async () => root }),
    refuseNextWrite: refusable.refuseNextWrite,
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
          const writer = succeeded(await subject.sink.open(request), 'open');
          succeeded(await writer.write(0, patternBytes(64, seed)), 'write');
          locations.push(succeeded(await writer.close(), 'close').location);
        }
        check(locations[0] !== locations[1], 'the second export took the first one’s location');
        check((await subject.exportedLocations()).length === 2, 'the destination is not 2 files');
        const reader = succeeded(await subject.access.open(locations[0] ?? ''), 'open the first');
        sameBytes(
          succeeded(await reader.read(0, reader.size), 'read the first'),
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
  /** Locks neither released by the implementation nor ended by the browser. */
  readonly activeLocks: () => number;
  /** Ends every lock the way a hidden page makes the browser end it. */
  readonly endLocks: () => Promise<void>;
}

// The real `navigator.wakeLock`, remembering each sentinel and each release the implementation made.
function trackedWakeLock(): TrackedWakeLock {
  const sentinels: WakeLockSentinel[] = [];
  const releasedByImplementation = new Set<WakeLockSentinel>();
  return {
    sentinels,
    activeLocks: () =>
      sentinels.filter((sentinel) => !sentinel.released && !releasedByImplementation.has(sentinel))
        .length,
    async endLocks() {
      for (const sentinel of sentinels) if (!sentinel.released) await sentinel.release();
    },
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
              releasedByImplementation.add(sentinel);
              return sentinel.release();
            },
          };
        },
      };
    },
  };
}

// The page's visibility, which the subject changes where a test cannot hide the page.
function controllableVisibility(): PageVisibility & { show(shown: boolean): void } {
  let visible = true;
  const listeners = new Set<() => void>();
  return {
    isVisible: () => visible,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    show(shown) {
      visible = shown;
      for (const listener of [...listeners]) listener();
    },
  };
}

function keepAwakeSubject(wakeLockSupported: boolean): KeepAwakeSubject {
  const tracked = trackedWakeLock();
  const visibility = controllableVisibility();
  return {
    keepAwake: createBrowserKeepAwake({ wakeLock: tracked.wakeLock, visibility }),
    wakeLockSupported,
    activeHolds: tracked.activeLocks,
    async hideAndShowPage() {
      visibility.show(false);
      await tracked.endLocks();
      visibility.show(true);
    },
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
          failedWith(result, 'unsupported', 'acquire without a wake lock');
          return;
        }
        if (!result.ok) {
          failedWith(result, 'permission-denied', 'acquire where the browser refuses');
          return;
        }
        const [sentinel] = tracked.sentinels;
        check(sentinel !== undefined && !sentinel.released, 'the browser lock is not held');
        result.value.release();
        check(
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

function startCheckWorker(): Worker {
  return new Worker(new URL('./platform-check.worker.ts', import.meta.url), { type: 'module' });
}

function runInWorker(request: CheckRequest): Promise<readonly CheckResult[]> {
  return new Promise((resolve, reject) => {
    const worker = startCheckWorker();
    worker.addEventListener('message', (event: MessageEvent<CheckReply>) => {
      worker.terminate();
      if ('error' in event.data) reject(new Error(`the check worker failed: ${event.data.error}`));
      else resolve(event.data.results);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the check worker failed to run: ${event.message}`));
    });
    const message: WorkerRequest = { kind: 'run-checks', request };
    worker.postMessage(message);
  });
}

function holdInWorker(
  root: FileSystemDirectoryHandle,
  size: number,
): ReturnType<StagedAcrossContextsSubject['holdInWorker']> {
  return new Promise((resolve, reject) => {
    const worker = startCheckWorker();
    worker.addEventListener('message', (event: MessageEvent<HoldReply>) => {
      if ('error' in event.data) {
        worker.terminate();
        reject(new Error(`the worker could not hold a writer: ${event.data.error}`));
      } else resolve({ terminate: () => worker.terminate() });
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the check worker failed to run: ${event.message}`));
    });
    const message: WorkerRequest = { kind: 'hold-writer', root, size };
    worker.postMessage(message);
  });
}

async function describeEnvironment(wakeLockOutcome: string): Promise<CheckResult> {
  const root = await navigator.storage.getDirectory();
  const probeName = `platform-check-${crypto.randomUUID()}`;
  const handle = await root.getFileHandle(probeName, { create: true });
  await root.removeEntry(probeName);
  const wakeLock = `navigator.wakeLock ${typeof navigator.wakeLock === 'undefined' ? 'absent' : 'present'}, acquire ${wakeLockOutcome}`;
  const picker = `showOpenFilePicker ${'showOpenFilePicker' in globalThis ? 'present' : 'absent'} (not exercised: it needs a dialog)`;
  const move = `FileSystemHandle.move ${'move' in handle ? 'present' : 'absent'}`;
  return {
    name: '[page] info: environment',
    status: 'passed',
    message: [wakeLock, picker, move].join('; '),
  };
}

/** What `navigator.wakeLock` itself answers here, independent of the code under test: `granted`, `permission-denied`, or `unsupported`. */
async function probeWakeLock(): Promise<string> {
  if (typeof navigator.wakeLock === 'undefined') return 'unsupported';
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    await sentinel.release();
    return 'granted';
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') {
      return 'permission-denied';
    }
    throw error;
  }
}

/** Runs every contract suite against the browser implementation: the page's, and a worker's MediaAccess and AppPaths. */
export async function runPlatformChecks(): Promise<CheckResult[]> {
  const request: CheckRequest = {
    httpPaths: ['/index.html', RANGE_FIXTURE_PATH],
    compressiblePath: moduleScriptPath(),
  };
  const results: CheckResult[] = [...(await runStorageChecks('page', request))];
  const wakeLockOutcome = await probeWakeLock();
  const sandbox = await createSandbox();
  try {
    results.push(
      ...prefixed('page', [
        ...(await runSuite(exportSinkContract, () => exportSinkSubject(sandbox))),
        ...(await runSuite(exportSinkBrowserSuite, () => exportSinkSubject(sandbox))),
        ...(await runSuite(projectFilesContract, () => projectFilesSubject(sandbox))),
        ...(await runSuite(assetPickerContract, () => assetPickerSubject(sandbox))),
        ...(await runSuite(keepAwakeContract, () =>
          keepAwakeSubject(wakeLockOutcome === 'granted'),
        )),
        ...(await runSuite(keepAwakeBrowserSuite, trackedWakeLock)),
        ...(await runSuite(stagedAcrossContextsSuite, async () => ({
          root: await sandbox.newRoot(),
          holdInWorker,
        }))),
      ]),
    );
  } finally {
    results.push(...prefixed('page', await disposeSandbox(sandbox)));
  }
  results.push(...(await runInWorker(request)));
  results.push(await describeEnvironment(wakeLockOutcome));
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
    stagedFiles: createStagedHook(),
  };
  return platform;
}
