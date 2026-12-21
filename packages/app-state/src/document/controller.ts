import { parseProjectFile, serializeProject } from '@moviemaker/core';
import type { Project, ProjectFileError, ReadOnlyReason } from '@moviemaker/core';
import type {
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
  ProjectFiles,
} from '@moviemaker/platform';

import { selectGestureActive } from '../store/selectors';
import type { InternalAppStateStore } from '../store/store';

export type DocumentFailure =
  | { readonly code: 'unsaved-changes' }
  | { readonly code: 'read-only'; readonly reason: ReadOnlyReason }
  | { readonly code: 'no-document' }
  | { readonly code: 'no-recovery' }
  | { readonly code: 'busy' }
  | { readonly code: 'invalid-file'; readonly error: ProjectFileError }
  | { readonly code: 'platform'; readonly failure: PlatformFailure };

export type DocumentResult<T = undefined> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: DocumentFailure };

export interface DiscardOption {
  /** True when the app has asked the user and they chose to lose the unsaved changes. */
  readonly discard?: boolean;
}

/** What start-up found in AppPaths.store('recovery'). */
export interface RecoveryOffer {
  /** The saved file the copy belongs to; undefined for a document never saved. */
  readonly file: ProjectEntry | undefined;
  /** When the copy was written: milliseconds since 1970-01-01 UTC (StoredFile.modified). */
  readonly modified: number;
  /** False when core's parser refuses the copy; it is then offered only for discarding. */
  readonly restorable: boolean;
  /** Set when core parses the copy as read-only (a newer schema); undefined for an editable or unrestorable copy. */
  readonly readOnly?: ReadOnlyReason;
}

export interface DocumentController {
  /** Opens `project` (the app's empty project) as a clean document with no file. */
  newDocument(project: Project, options?: DiscardOption): Promise<DocumentResult>;
  /** ProjectFiles.read, then core's parseProjectFile; a newer file opens read-only. */
  open(location: string, options?: DiscardOption): Promise<DocumentResult<ProjectEntry>>;
  /** Writes history.present to the document's file; Save As when it has none. */
  save(): Promise<DocumentResult<ProjectEntry>>;
  /** ProjectFiles.chooseToSave(suggestedName ?? project name), then write; the file becomes the document's. */
  saveAs(suggestedName?: string): Promise<DocumentResult<ProjectEntry>>;
  close(options?: DiscardOption): Promise<DocumentResult>;
  /** Set from start-up until restore or discardRecovery settles; undefined otherwise. */
  recovery(): RecoveryOffer | undefined;
  /** Opens the copy as an unsaved document whose file is the offer's. */
  restore(options?: DiscardOption): Promise<DocumentResult>;
  discardRecovery(): Promise<DocumentResult>;
}

/** What `createDocumentController` implements until the recovery offer, restore, and discard exist. */
export type DocumentOperations = Omit<
  DocumentController,
  'recovery' | 'restore' | 'discardRecovery'
>;

/** The recovery copy as the controller sees it: deleting it (and its record) is all it asks. */
export interface RecoveryCopyPort {
  /** Idempotent; answers the failure when the copy could not be deleted. */
  delete(): Promise<PlatformFailure | undefined>;
}

export const NO_RECOVERY_COPY: RecoveryCopyPort = {
  delete: () => Promise.resolve(undefined),
};

export interface DocumentControllerPorts<P> {
  readonly store: InternalAppStateStore<P>;
  readonly projectFiles: ProjectFiles;
  readonly recoveryCopy?: RecoveryCopyPort;
}

function refused<T = undefined>(failure: DocumentFailure): DocumentResult<T> {
  return { ok: false, failure };
}

function succeeded<T>(value: T): DocumentResult<T> {
  return { ok: true, value };
}

function thrownFailure(error: unknown): PlatformFailure {
  return { code: 'io-error', message: error instanceof Error ? error.message : String(error) };
}

// An adapter breaking its contract by rejecting is answered like any other I/O failure.
async function attempt<T>(call: () => Promise<PlatformResult<T>>): Promise<PlatformResult<T>> {
  try {
    return await call();
  } catch (error) {
    return { ok: false, failure: thrownFailure(error) };
  }
}

export function createDocumentController<P>(ports: DocumentControllerPorts<P>): DocumentOperations {
  const { store, projectFiles } = ports;
  const recoveryCopy = ports.recoveryCopy ?? NO_RECOVERY_COPY;
  let running = false;

  async function exclusive<T>(
    operation: () => Promise<DocumentResult<T>>,
  ): Promise<DocumentResult<T>> {
    if (running) return refused({ code: 'busy' });
    running = true;
    try {
      return await operation();
    } finally {
      running = false;
    }
  }

  function loseUnsavedChanges(options: DiscardOption | undefined): boolean {
    return store.getState().document?.dirty === true && options?.discard !== true;
  }

  async function deleteRecoveryCopy(): Promise<void> {
    let failure: PlatformFailure | undefined;
    try {
      failure = await recoveryCopy.delete();
    } catch (error) {
      failure = thrownFailure(error);
    }
    if (failure === undefined) return;
    store.reportDiagnostic({
      key: 'recovery-copy-delete-failed',
      kind: 'document',
      code: 'recovery-copy-delete-failed',
      message: `The recovery copy could not be deleted (${failure.code}): ${failure.message}`,
    });
  }

  // The committed revision to write, taken once at the start of the operation.
  function revisionToWrite():
    { readonly present: Project; readonly file: ProjectEntry | undefined } | DocumentFailure {
    const document = store.getState().document;
    if (document === undefined) return { code: 'no-document' };
    if (document.readOnly !== undefined) return { code: 'read-only', reason: document.readOnly };
    // Unreachable: a document has a history exactly when it is not read-only.
    if (document.history === undefined) return { code: 'no-document' };
    return { present: document.history.present, file: document.file };
  }

  async function writeAt(
    present: Project,
    location: string,
  ): Promise<DocumentResult<ProjectEntry>> {
    const text = serializeProject(present);
    const written = await attempt(() => projectFiles.write(location, text));
    if (!written.ok) return refused({ code: 'platform', failure: written.failure });

    store.markSaved(written.value, present);
    await deleteRecoveryCopy();
    return succeeded(written.value);
  }

  async function writeAtChosenLocation(
    present: Project,
    suggestedName: string | undefined,
  ): Promise<DocumentResult<ProjectEntry>> {
    const chosen = await attempt(() => projectFiles.chooseToSave(suggestedName ?? present.name));
    if (!chosen.ok) return refused({ code: 'platform', failure: chosen.failure });
    return writeAt(present, chosen.value.location);
  }

  return {
    newDocument(project, options) {
      return exclusive(async () => {
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        store.setDocument({ project, file: undefined, clean: true });
        if (options?.discard === true) await deleteRecoveryCopy();
        return succeeded(undefined);
      });
    },

    open(location, options) {
      return exclusive(async () => {
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        const read = await attempt(() => projectFiles.read(location));
        if (!read.ok) return refused({ code: 'platform', failure: read.failure });
        const parsed = parseProjectFile(read.value.text);
        if (!parsed.ok) return refused({ code: 'invalid-file', error: parsed.error });
        // Edits are not blocked while the file is read, so the document may have changed since.
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        store.setDocument({
          project: parsed.project,
          readOnly: parsed.readOnly,
          file: read.value.entry,
          clean: true,
        });
        if (options?.discard === true) await deleteRecoveryCopy();
        return succeeded(read.value.entry);
      });
    },

    save() {
      return exclusive(async () => {
        const target = revisionToWrite();
        if ('code' in target) return refused(target);

        if (target.file === undefined) return writeAtChosenLocation(target.present, undefined);
        return writeAt(target.present, target.file.location);
      });
    },

    saveAs(suggestedName) {
      return exclusive(async () => {
        const target = revisionToWrite();
        if ('code' in target) return refused(target);

        return writeAtChosenLocation(target.present, suggestedName);
      });
    },

    close(options) {
      return exclusive(async () => {
        if (store.getState().document === undefined) return refused({ code: 'no-document' });
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        if (selectGestureActive(store.getState())) store.cancelGesture();
        store.setDocument(undefined);
        if (options?.discard === true) await deleteRecoveryCopy();
        return succeeded(undefined);
      });
    },
  };
}
