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
import { createAutosave } from './autosave';
import type { Autosave, SessionTimers } from './autosave';
import { attempt, thrownFailure } from './recovery';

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

/** The controller as the session sees it: the public interface and start-up and shut-down. */
export interface InternalDocumentController extends DocumentController {
  /** Looks for a recovery copy and sets `recovery()`; a failed look is a diagnostic. */
  checkRecovery(): Promise<void>;
  /** Stops autosave and answers once the write in flight has settled; idempotent. */
  stopAutosave(): Promise<void>;
}

/** The recovery copy and its record as the controller sees them. */
export interface RecoveryCopyPort {
  /** Replaces the copy by `text` and the record by `file`; answers the failure, if any. */
  write(
    text: string,
    file: ProjectEntry | undefined,
    cancelled?: () => boolean,
  ): Promise<PlatformFailure | undefined>;
  /** Idempotent; answers the failure when the copy or its record could not be deleted. */
  delete(): Promise<PlatformFailure | undefined>;
  /** The offer for the copy there is; undefined without one. */
  find(): Promise<PlatformResult<RecoveryOffer | undefined>>;
  /** The copy's text. */
  read(): Promise<PlatformResult<string>>;
}

export const NO_RECOVERY_COPY: RecoveryCopyPort = {
  write: () => Promise.resolve(undefined),
  delete: () => Promise.resolve(undefined),
  find: () => Promise.resolve({ ok: true, value: undefined }),
  read: () =>
    Promise.resolve({ ok: false, failure: { code: 'not-found', message: 'There is no copy' } }),
};

export interface DocumentControllerPorts<P> {
  readonly store: InternalAppStateStore<P>;
  readonly projectFiles: ProjectFiles;
  readonly recoveryCopy?: RecoveryCopyPort;
  /** Autosave runs only when the copy and the timers are both given. */
  readonly timers?: SessionTimers;
}

function refused<T = undefined>(failure: DocumentFailure): DocumentResult<T> {
  return { ok: false, failure };
}

function succeeded<T>(value: T): DocumentResult<T> {
  return { ok: true, value };
}

export function createDocumentController<P>(
  ports: DocumentControllerPorts<P>,
): InternalDocumentController {
  const { store, projectFiles } = ports;
  const recoveryCopy = ports.recoveryCopy ?? NO_RECOVERY_COPY;
  let running = false;
  let offer: RecoveryOffer | undefined;
  let autosave: Autosave | undefined;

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

  // New and Open also lose the changes of a pending offer, which a discard declines.
  function loseUnsavedWork(options: DiscardOption | undefined): boolean {
    return (
      options?.discard !== true &&
      (store.getState().document?.dirty === true || offer !== undefined)
    );
  }

  async function deleteRecoveryCopy(): Promise<PlatformFailure | undefined> {
    autosave?.copyRemoved();
    let failure: PlatformFailure | undefined;
    try {
      failure = await recoveryCopy.delete();
    } catch (error) {
      failure = thrownFailure(error);
    }
    if (failure === undefined) return undefined;
    store.reportDiagnostic({
      key: 'recovery-copy-delete-failed',
      kind: 'document',
      code: 'recovery-copy-delete-failed',
      message: `The recovery copy could not be deleted (${failure.code}): ${failure.message}`,
    });
    return failure;
  }

  // Discarding work for a New, an Open, or a Close declines any pending offer: the copy goes.
  async function declineOffer(): Promise<void> {
    offer = undefined;
    await deleteRecoveryCopy();
  }

  // Whether the file a restored copy belonged to may still be the document's file: it must exist
  // and open as an editable project, so that a Save never replaces a file newer than this app.
  async function fileStillEditable(file: ProjectEntry | undefined): Promise<boolean> {
    if (file === undefined) return false;
    const read = await attempt(() => projectFiles.read(file.location));
    if (!read.ok) return false;
    const parsed = parseProjectFile(read.value.text);
    return parsed.ok && parsed.readOnly === undefined;
  }

  if (ports.timers !== undefined && ports.recoveryCopy !== undefined) {
    autosave = createAutosave({
      store,
      copy: recoveryCopy,
      timers: ports.timers,
      deleteCopy: deleteRecoveryCopy,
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
        if (loseUnsavedWork(options)) return refused({ code: 'unsaved-changes' });

        store.setDocument({ project, file: undefined, clean: true });
        if (options?.discard === true) await declineOffer();
        return succeeded(undefined);
      });
    },

    open(location, options) {
      return exclusive(async () => {
        if (loseUnsavedWork(options)) return refused({ code: 'unsaved-changes' });

        const read = await attempt(() => projectFiles.read(location));
        if (!read.ok) return refused({ code: 'platform', failure: read.failure });
        const parsed = parseProjectFile(read.value.text);
        if (!parsed.ok) return refused({ code: 'invalid-file', error: parsed.error });
        // Edits are not blocked while the file is read, so the document may have changed since.
        if (loseUnsavedWork(options)) return refused({ code: 'unsaved-changes' });

        store.setDocument({
          project: parsed.project,
          readOnly: parsed.readOnly,
          file: read.value.entry,
          clean: true,
        });
        if (options?.discard === true) await declineOffer();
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
        if (options?.discard === true) await declineOffer();
        return succeeded(undefined);
      });
    },

    recovery: () => offer,

    restore(options) {
      return exclusive(async () => {
        const pending = offer;
        if (pending === undefined) return refused({ code: 'no-recovery' });
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        const text = await attempt(() => recoveryCopy.read());
        if (!text.ok) return refused({ code: 'platform', failure: text.failure });
        const parsed = parseProjectFile(text.value);
        if (!parsed.ok) return refused({ code: 'invalid-file', error: parsed.error });
        // A copy of a newer schema never has a file: its Save is refused anyway, and the copy is kept.
        const file =
          parsed.readOnly === undefined && (await fileStillEditable(pending.file))
            ? pending.file
            : undefined;
        if (loseUnsavedChanges(options)) return refused({ code: 'unsaved-changes' });

        // The copy stays: it is the only copy of these changes until a Save or a discard.
        store.setDocument({
          project: parsed.project,
          readOnly: parsed.readOnly,
          file,
          clean: false,
        });
        offer = undefined;
        return succeeded(undefined);
      });
    },

    discardRecovery() {
      return exclusive(async () => {
        if (offer === undefined) return refused({ code: 'no-recovery' });

        const failure = await deleteRecoveryCopy();
        if (failure !== undefined) return refused({ code: 'platform', failure });
        offer = undefined;
        return succeeded(undefined);
      });
    },

    async checkRecovery() {
      const found = await attempt(() => recoveryCopy.find());
      if (!found.ok) {
        store.reportDiagnostic({
          key: 'recovery-check-failed',
          kind: 'document',
          code: 'recovery-check-failed',
          message: `The recovery copy could not be looked for (${found.failure.code}): ${found.failure.message}`,
        });
        return;
      }
      offer = found.value;
    },

    stopAutosave: () => autosave?.stop() ?? Promise.resolve(),
  };
}
