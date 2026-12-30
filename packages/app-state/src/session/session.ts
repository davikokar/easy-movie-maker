import type { AssetPlatform } from '@moviemaker/core';
import type { MixFeed, MixFeedIssue } from '@moviemaker/audio';
import type { AppPaths, MediaAccess, PlatformResult, ProjectFiles } from '@moviemaker/platform';

import { createDocumentController } from '../document/controller';
import type { DocumentController, DocumentResult } from '../document/controller';
import { createRecoveryCopy, attempt } from '../document/recovery';
import type { SessionTimers } from '../document/autosave';
import { selectGestureActive } from '../store/selectors';
import type { AppStateStore } from '../store/state';
import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';
import { createFeedIssues } from './feed-issues';
import { createMediaJobs } from './media-jobs';
import type { InternalMediaJobs, JobWorker, MediaJobs } from './media-jobs';

export type { SessionTimers };
export type { JobWorker, MediaJob, MediaJobAnswer, MediaJobOptions, MediaJobs } from './media-jobs';

/** What the app's sweep answers; `sweepStagedFiles` from `@moviemaker/platform/browser` fits. */
export type StagedSweepResult = PlatformResult<{
  readonly removed: number;
  readonly kept: number;
  readonly failed: number;
}>;

export interface AppSessionOptions<P> {
  readonly projectFiles: ProjectFiles;
  readonly appPaths: AppPaths;
  readonly access: MediaAccess;
  /** The key this app reads and writes asset locations under (Q5.7 (a)). */
  readonly assetPlatform: AssetPlatform;
  /** Runs first, before any writer opens: `() => sweepStagedFiles()` in a browser. */
  readonly sweep: () => Promise<StagedSweepResult>;
  /** Called at start-up and once per restart; the worker file is the app's. */
  readonly startJobWorker: () => JobWorker;
  /** The profile the app composes (B4); the store's slice is set when it resolves. */
  readonly capabilities: Promise<P>;
  readonly timers?: SessionTimers;
}

export interface AppSession<P> {
  readonly store: AppStateStore<P>;
  readonly documents: DocumentController;
  readonly media: MediaJobs;
  /** A fill's or a preview host's issues: diagnostics, and a prepared-audio job when not prepared. */
  reportFeedIssues(issues: readonly MixFeedIssue[]): void;
  /** Each target's `reopen` is called once an asset's prepared-audio job is done; answers the removal. */
  addReopenTarget(target: Pick<MixFeed, 'reopen'>): () => void;
  /** Replaces the store's profile with a refreshed one; does nothing after `close`. A start-up profile that arrives later does not overwrite it. */
  updateCapabilities(profile: P): void;
  /** Stops autosave, settles the recovery writer, disposes the job worker; idempotent. */
  close(): Promise<void>;
}

const DEFAULT_TIMERS: SessionTimers = {
  now: () => Date.now(),
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

// The apps get the store's public interface only: the document setter and the capability slice's
// setter stay with the session.
function publicStoreOf<P>(store: InternalAppStateStore<P>): AppStateStore<P> {
  return {
    getState: () => store.getState(),
    subscribe: (listener) => store.subscribe(listener),
    execute: (name, command) => store.execute(name, command),
    undo: () => store.undo(),
    redo: () => store.redo(),
    beginGesture: () => store.beginGesture(),
    updateGesture: (command) => store.updateGesture(command),
    commitGesture: (name) => store.commitGesture(name),
    cancelGesture: () => store.cancelGesture(),
    select: (clipIds) => {
      store.select(clipIds);
    },
    dismissNotice: (id) => {
      store.dismissNotice(id);
    },
    reportDiagnostic: (diagnostic) => {
      store.reportDiagnostic(diagnostic);
    },
    dismissDiagnostic: (key) => {
      store.dismissDiagnostic(key);
    },
  };
}

// The apps get the media jobs' public interface only: the asset check and `dispose` stay with the session.
function publicMediaOf(jobs: InternalMediaJobs): MediaJobs {
  return {
    probe: (location, options) => jobs.probe(location, options),
    thumbnail: (fingerprint, request, options) => jobs.thumbnail(fingerprint, request, options),
    prepareAudio: (fingerprint, options) => jobs.prepareAudio(fingerprint, options),
    location: (fingerprint) => jobs.location(fingerprint),
  };
}

function closedAnswer<T>(): Promise<DocumentResult<T>> {
  return Promise.resolve({
    ok: false,
    failure: {
      code: 'platform',
      failure: { code: 'aborted', message: 'The session is closed' },
    },
  });
}

// After `close` every operation answers `platform` `aborted` and touches nothing; `recovery()`
// keeps answering the offer it had. A New, Open, or restore that succeeds calls `onOpened`.
function documentsOf(
  controller: DocumentController,
  isClosed: () => boolean,
  onOpened: () => void,
): DocumentController {
  async function opened<T>(running: Promise<DocumentResult<T>>): Promise<DocumentResult<T>> {
    const result = await running;
    if (result.ok) onOpened();
    return result;
  }
  return {
    newDocument: (project, options) =>
      isClosed() ? closedAnswer() : opened(controller.newDocument(project, options)),
    open: (location, options) =>
      isClosed() ? closedAnswer() : opened(controller.open(location, options)),
    save: () => (isClosed() ? closedAnswer() : controller.save()),
    saveAs: (suggestedName) => (isClosed() ? closedAnswer() : controller.saveAs(suggestedName)),
    close: (options) => (isClosed() ? closedAnswer() : controller.close(options)),
    recovery: () => controller.recovery(),
    restore: (options) => (isClosed() ? closedAnswer() : opened(controller.restore(options))),
    discardRecovery: () => (isClosed() ? closedAnswer() : controller.discardRecovery()),
  };
}

function reportSweep<P>(store: InternalAppStateStore<P>, swept: StagedSweepResult): void {
  if (!swept.ok) {
    if (swept.failure.code === 'unsupported') return;
    store.reportDiagnostic({
      key: 'staged-sweep-failed',
      kind: 'platform',
      code: 'staged-sweep-failed',
      message: `The sweep of staged files failed (${swept.failure.code}): ${swept.failure.message}`,
    });
    return;
  }
  if (swept.value.failed === 0) return;
  store.reportDiagnostic({
    key: 'staged-files-not-removed',
    kind: 'platform',
    code: 'staged-files-not-removed',
    message: `The sweep could not remove ${swept.value.failed} staged files (${swept.value.removed} removed, ${swept.value.kept} kept)`,
  });
}

/**
 * Starts the app's session: the sweep of staged files, the job worker, the capability profile,
 * and the recovery check. Resolves with no document open.
 */
export async function startAppSession<P>(options: AppSessionOptions<P>): Promise<AppSession<P>> {
  const timers = options.timers ?? DEFAULT_TIMERS;
  const store = createAppStateStore<P>();
  let closed = false;
  let updated = false;

  // Not awaited and attached first: the slice is set whenever the profile resolves, and a
  // rejection is handled however long the sweep takes.
  void options.capabilities.then(
    (profile) => {
      if (!closed && !updated) store.setCapabilities(profile);
    },
    (error: unknown) => {
      if (closed) return;
      store.reportDiagnostic({
        key: 'capability-profile-failed',
        kind: 'platform',
        code: 'capability-profile-failed',
        message: `The capability profile could not be composed: ${error instanceof Error ? error.message : String(error)}`,
      });
    },
  );

  // The sweep runs before the controller exists, so before any writer can open.
  reportSweep(store, await attempt(() => options.sweep()));

  // The job worker starts as soon as the sweep has settled: it writes cache files.
  const jobs = createMediaJobs({
    startJobWorker: options.startJobWorker,
    assetPlatform: options.assetPlatform,
    reportDiagnostic: (diagnostic) => {
      store.reportDiagnostic(diagnostic);
    },
  });
  const feed = createFeedIssues({
    media: jobs,
    diagnostics: {
      has: (key) => store.getState().diagnostics.some((diagnostic) => diagnostic.key === key),
      report: (diagnostic) => {
        store.reportDiagnostic(diagnostic);
      },
      dismiss: (key) => {
        store.dismissDiagnostic(key);
      },
    },
  });

  const controller = createDocumentController({
    store,
    projectFiles: options.projectFiles,
    recoveryCopy: createRecoveryCopy({ appPaths: options.appPaths, access: options.access }),
    timers,
  });

  // Last, so that the offer reflects the storage after the sweep.
  await controller.checkRecovery();

  let closing: Promise<void> | undefined;

  async function shutDown(): Promise<void> {
    closed = true;
    const autosaveStopped = controller.stopAutosave();
    if (selectGestureActive(store.getState())) store.cancelGesture();
    await autosaveStopped;
    jobs.dispose();
  }

  // The file's fingerprints come from another run: probe them again, in the background.
  function checkOpenedAssets(): void {
    const revision = store.getState().document?.revision;
    if (revision !== undefined) jobs.checkAssets(revision);
  }

  return {
    store: publicStoreOf(store),
    documents: documentsOf(controller, () => closed, checkOpenedAssets),
    media: publicMediaOf(jobs),
    reportFeedIssues: (issues) => {
      feed.report(issues);
    },
    addReopenTarget: (target) => feed.addReopenTarget(target),
    updateCapabilities(profile) {
      if (closed) return;
      updated = true;
      store.setCapabilities(profile);
    },
    close() {
      closing ??= shutDown();
      return closing;
    },
  };
}
