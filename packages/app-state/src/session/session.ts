import type { AssetPlatform, Fingerprint, Micros } from '@moviemaker/core';
import type { MixFeed, MixFeedIssue } from '@moviemaker/audio';
import type { JobKind, JobOutcome, JobPort, JobPriority, ThumbnailSide } from '@moviemaker/media';
import type { AppPaths, MediaAccess, PlatformResult, ProjectFiles } from '@moviemaker/platform';

import { createDocumentController } from '../document/controller';
import type { DocumentController, DocumentResult } from '../document/controller';
import { createRecoveryCopy, attempt } from '../document/recovery';
import type { SessionTimers } from '../document/autosave';
import { selectGestureActive } from '../store/selectors';
import type { AppStateStore } from '../store/state';
import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';

export type { SessionTimers };

/** What the app's sweep answers; `sweepStagedFiles` from `@moviemaker/platform/browser` fits. */
export type StagedSweepResult = PlatformResult<{
  readonly removed: number;
  readonly kept: number;
  readonly failed: number;
}>;

/** A dedicated worker running the app's job worker file; a `Worker` fits. */
export interface JobWorker extends JobPort {
  terminate(): void;
}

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

export type MediaJobAnswer<K extends JobKind> =
  | JobOutcome<K>
  | {
      readonly status: 'refused';
      /** unknown-fingerprint: this session never probed it (G56); no-picture: an audio asset's
       *  thumbnail; closed: after AppSession.close. */
      readonly reason: 'unknown-fingerprint' | 'no-picture' | 'closed';
    };

export interface MediaJob<K extends JobKind> {
  /** Settles exactly once and never rejects. */
  readonly outcome: Promise<MediaJobAnswer<K>>;
  cancel(): void;
}

export interface MediaJobOptions {
  /** Default `normal`. */
  readonly priority?: JobPriority;
  readonly onProgress?: (fraction: number) => void;
}

/** The only way the app submits media jobs (Q5.15 (a)). */
export interface MediaJobs {
  /** A successful probe records its fingerprint with this location, kind, and rotation (G55). */
  probe(location: string, options?: MediaJobOptions): MediaJob<'probe'>;
  thumbnail(
    fingerprint: Fingerprint,
    request: { readonly side: ThumbnailSide; readonly time?: Micros },
    options?: MediaJobOptions,
  ): MediaJob<'thumbnail'>;
  prepareAudio(fingerprint: Fingerprint, options?: MediaJobOptions): MediaJob<'prepared-audio'>;
  /** The location recorded for a fingerprint this session probed. */
  location(fingerprint: Fingerprint): string | undefined;
}

export interface AppSession<P> {
  readonly store: AppStateStore<P>;
  readonly documents: DocumentController;
  readonly media: MediaJobs;
  /** A fill's or a preview host's issues: diagnostics, and a prepared-audio job when not prepared. */
  reportFeedIssues(issues: readonly MixFeedIssue[]): void;
  /** Each target's `reopen` is called once an asset's prepared-audio job is done; answers the removal. */
  addReopenTarget(target: Pick<MixFeed, 'reopen'>): () => void;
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

/** The job worker, the media jobs, and the feed path, as far as the session sees them. */
interface JobSeam {
  readonly media: MediaJobs;
  reportFeedIssues(issues: readonly MixFeedIssue[]): void;
  addReopenTarget(target: Pick<MixFeed, 'reopen'>): () => void;
  dispose(): Promise<void>;
}

function refusedJob<K extends JobKind>(): MediaJob<K> {
  return {
    outcome: Promise.resolve({ status: 'refused', reason: 'closed' }),
    cancel: () => undefined,
  };
}

// Inert until the job worker lands: it starts no worker and answers every job as refused.
function startJobSeam(): JobSeam {
  return {
    media: {
      probe: () => refusedJob<'probe'>(),
      thumbnail: () => refusedJob<'thumbnail'>(),
      prepareAudio: () => refusedJob<'prepared-audio'>(),
      location: () => undefined,
    },
    reportFeedIssues: () => undefined,
    addReopenTarget: () => () => undefined,
    dispose: () => Promise.resolve(),
  };
}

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
// keeps answering the offer it had.
function documentsOf(controller: DocumentController, isClosed: () => boolean): DocumentController {
  return {
    newDocument: (project, options) =>
      isClosed() ? closedAnswer() : controller.newDocument(project, options),
    open: (location, options) => (isClosed() ? closedAnswer() : controller.open(location, options)),
    save: () => (isClosed() ? closedAnswer() : controller.save()),
    saveAs: (suggestedName) => (isClosed() ? closedAnswer() : controller.saveAs(suggestedName)),
    close: (options) => (isClosed() ? closedAnswer() : controller.close(options)),
    recovery: () => controller.recovery(),
    restore: (options) => (isClosed() ? closedAnswer() : controller.restore(options)),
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
 * Starts the app's session: the sweep of staged files, the capability profile, and the recovery
 * check, in that order. Resolves with no document open.
 */
export async function startAppSession<P>(options: AppSessionOptions<P>): Promise<AppSession<P>> {
  const timers = options.timers ?? DEFAULT_TIMERS;
  const store = createAppStateStore<P>();
  let closed = false;

  // Not awaited and attached first: the slice is set whenever the profile resolves, and a
  // rejection is handled however long the sweep takes.
  void options.capabilities.then(
    (profile) => {
      if (!closed) store.setCapabilities(profile);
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

  const controller = createDocumentController({
    store,
    projectFiles: options.projectFiles,
    recoveryCopy: createRecoveryCopy({ appPaths: options.appPaths, access: options.access }),
    timers,
  });

  // The job worker starts here, after the sweep and before the recovery check.
  const jobs = startJobSeam();

  // Last, so that the offer reflects the storage after the sweep.
  await controller.checkRecovery();

  let closing: Promise<void> | undefined;

  async function shutDown(): Promise<void> {
    closed = true;
    const autosaveStopped = controller.stopAutosave();
    if (selectGestureActive(store.getState())) store.cancelGesture();
    await autosaveStopped;
    await jobs.dispose();
  }

  return {
    store: publicStoreOf(store),
    documents: documentsOf(controller, () => closed),
    media: jobs.media,
    reportFeedIssues: (issues) => {
      jobs.reportFeedIssues(issues);
    },
    addReopenTarget: (target) => jobs.addReopenTarget(target),
    close() {
      closing ??= shutDown();
      return closing;
    },
  };
}
