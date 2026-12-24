import type {
  ClipId,
  CommandName,
  CommandResult,
  Fingerprint,
  History,
  Notice,
  Project,
  ReadOnlyReason,
} from '@moviemaker/core';
import type { ProjectEntry } from '@moviemaker/platform';

/** The open document. Exactly one of `history` and `readOnly` is set. */
export interface OpenDocument {
  /** Increasing per store from 1, set at each New, Open, or restore; every edit, undo, redo, and
   *  Save keeps it, so a change of it is a different document. */
  readonly opened: number;
  /** `core`'s history; undefined for a read-only project, for which none is created. */
  readonly history: History | undefined;
  /** Present for a project newer than this app (`ProjectFileResult.readOnly`). */
  readonly readOnly: ReadOnlyReason | undefined;
  /** The project to draw: `currentRevision(history)`, or the read-only project. */
  readonly revision: Project;
  /** The file Save writes; undefined for a new or restored document never saved. */
  readonly file: ProjectEntry | undefined;
  /** The `history.present` with nothing to lose: the one last saved or opened, or the new
   *  project; undefined for a restored document until it is saved. */
  readonly cleanRevision: Project | undefined;
  /** `history.present !== cleanRevision`, by identity; always false when read-only. */
  readonly dirty: boolean;
}

/** A command's notice, kept until dismissed or pushed out (NOTICE_LIMIT). */
export interface AppNotice {
  /** Increasing per session, from 1. */
  readonly id: number;
  readonly command: CommandName;
  readonly notice: Notice;
}

export type DiagnosticKind =
  'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback' | 'export';

/** A problem for logs and a developer's view; never UI text. */
export interface Diagnostic {
  /** A second report with the same key replaces the first and moves it to the end. */
  readonly key: string;
  readonly kind: DiagnosticKind;
  readonly code: string;
  readonly message: string;
  readonly fingerprint?: Fingerprint;
}

/** `P` is the capability profile the app composes (B4); `app-state` never looks inside it. */
export interface AppState<P> {
  /** Undefined before the first New, Open, or restore, and after Close. */
  readonly document: OpenDocument | undefined;
  /** Distinct IDs, each present in `document.revision`; empty without a document. */
  readonly selection: readonly ClipId[];
  /** Oldest first, at most NOTICE_LIMIT. */
  readonly notices: readonly AppNotice[];
  /** Oldest first, at most DIAGNOSTIC_LIMIT. */
  readonly diagnostics: readonly Diagnostic[];
  /** Undefined until the profile the app handed to the session resolves (B4). */
  readonly capabilities: P | undefined;
}

export const NOTICE_LIMIT = 20;
export const DIAGNOSTIC_LIMIT = 50;

export type EditRefusal = 'no-document' | 'read-only' | 'gesture-active' | 'no-gesture';

export type EditAnswer =
  { readonly ok: true } | { readonly ok: false; readonly refused: EditRefusal };

/** `result` is `core`'s, applied or rejected; a rejection leaves the store unchanged. */
export type CommandAnswer =
  | { readonly ok: true; readonly result: CommandResult }
  | { readonly ok: false; readonly refused: EditRefusal };

/** Named so as not to clash with `@moviemaker/platform`'s `AppStore` (a storage area). */
export interface AppStateStore<P> {
  getState(): AppState<P>;
  /** Called once per change, after it, with the new and the previous state; answers the unsubscribe. */
  subscribe(listener: (state: AppState<P>, previous: AppState<P>) => void): () => void;

  /** `core`'s `execute` on the present revision; refused during a gesture. */
  execute(name: CommandName, command: (project: Project) => CommandResult): CommandAnswer;
  /** `core`'s `undo`; during a gesture it cancels the gesture and undoes nothing else. */
  undo(): EditAnswer;
  /** `core`'s `redo`; during a gesture nothing changes. */
  redo(): EditAnswer;

  beginGesture(): EditAnswer;
  /** `core`'s `updateGesture`: the command runs on the gesture's base. */
  updateGesture(command: (base: Project) => CommandResult): CommandAnswer;
  /** One history entry from the base to the last transient revision, or none if they are equal. */
  commitGesture(name: CommandName): EditAnswer;
  cancelGesture(): EditAnswer;

  /** Replaces the selection; IDs not in the current revision are dropped. */
  select(clipIds: readonly ClipId[]): void;
  dismissNotice(id: number): void;
  reportDiagnostic(diagnostic: Diagnostic): void;
  dismissDiagnostic(key: string): void;
}
