# Phase 5 stage 5.1 — Store and document lifecycle: plan

**Closed record: the stage is Complete (2026-12-22).** Read a part only when something names it; the outcome, exit criteria,
and *Result* are in [phase-5-stage-5.1.md](phase-5-stage-5.1.md). Sections cited as §1 to §7 are those of
[Phase 5](phase-5-playback-and-export.md), and questions are in [phase-5-questions.md](phase-5-questions.md).

## Plan (2026-12-18; finalised 2026-12-19): *B* accepted by the user as written on 2026-12-19; *A* and *C* to *K* finalised on the recorded answers to §5 (Q5.1 to Q5.25, every one answered as recommended); one new question, Q5.26 (a read-only indication on the recovery offer), open and blocking session C3 only

Drafted by the Planner on 2026-12-18 from stage 5.1's exit criteria above, §5's questions and
their *Options*, and the code at `e320c50`: `core`'s history (`src/history/history.ts`), command
exports and types (`src/commands/index.ts`, `types.ts`), project file functions
(`src/project-file/index.ts`, `parse.ts`, `serialize.ts`), and model (`src/model/project.ts`);
the other packages' signatures as *B* cites them. Every part of *B* was written as if each
question in §5 were answered as recommended. *C* (rules) and *D* (tests) were added later the
same day on the same assumptions, and *E* (lint and registration), *F* (sessions), *G* (shared
files), and *H* (exit criteria added) after them, checked against the files at `e320c50`, and
*I* (edge cases and known limits), *J* (not in this stage), and *K* (not checked, and
conflicts) last (committed `eb33a95`). *(2026-12-19: the user accepted *B* as written and
answered Q5.1 to Q5.25 as recommended (§5). The Planner then finalised every part on those
answers: the "waits for Qx" marks and the alternatives "Under Qx (b): …" that the answers made
moot are removed, the rules stand as written under the chosen answers, and the 71 rule tags and
their numbering are unchanged. One point the answers left open, a read-only indication on the
recovery offer, is the new question Q5.26 (RC rules, *K*); *B* is not changed for it.)*

### A. Summary

`packages/app-state` gains three parts, none of them importing React (Q5.6 (d)) or a third-party
library (Q5.1 (c)), each tested in Node with `@moviemaker/platform/testing`'s fakes:

- **The store** (`AppStateStore`, reached as `session.store`), hand-written in Zustand's style:
  `getState`, `subscribe`, and actions. It holds document state only (Q5.18 (b)): the document (its `core` `History`,
  or, for a read-only project, the project alone with its `ReadOnlyReason` and no history), the
  dirty flag, the saved file's location, the selection (a set of clip IDs), notices (bounded),
  diagnostics (bounded and de-duplicated), and the capability profile (Q5.14 (a), G40). Every
  edit goes through `core`'s `execute`, `undo`, `redo`, `beginGesture`, `updateGesture`,
  `commitGesture`, and `cancelGesture` and nothing else, so undo and redo through the store are
  `core`'s history by construction (first exit criterion). A read-only document refuses every
  edit with `read-only`.
- **The document controller** (`DocumentController`, reached as `session.documents`): new,
  open, save, save as, close, autosave to one recovery copy in `AppPaths.store('recovery')`, and the restore offer at
  start-up, over the injected `ProjectFiles`, `AppPaths`, `MediaAccess` (to read the copy back,
  `AppStore` having no read; Q5.8), a clock and a timer (so tests run without real time), and
  the app's sweep function (Q5.13). Autosave (Q5.3, Q5.11) runs every 60 s while there are
  changes not yet autosaved and at most once per 5 s after a new history entry, never during a
  gesture, never for a read-only document, one at a time, and writes only committed revisions;
  the copy exists only while the document has unsaved changes. New, Open, and Close refuse with
  `unsaved-changes` unless the app passes `{ discard: true }` (Q5.12 (a)); the prompt is the
  UI's.
- **The session** (`startAppSession`): the app's start-up in one call, in a fixed order: the
  staged-file sweep (G1), the media job worker from a factory the app passes (Q5.15 (a):
  restart on `error`, G58; one location and the probed rotation per fingerprint, G55; only
  fingerprints it computed, G56; a `dispose` at close, G62), the capability profile into the
  store when the app's promise of it resolves (G40), and the controller's recovery check. It also carries the prepared-audio path as far as
  Q5.16 (b) takes it: a mix feed's issues become diagnostics, and once the `prepared-audio` job
  for that asset is done the session calls `reopen(fingerprint)` on every reopen target the app
  registered (the playground's feeding worker now; stage 5.2's preview host later). The feeds
  themselves stay in the app's workers, as built in Phase 4.

The playground declares `@moviemaker/app-state` (Q5.9 (a)) and uses it for its start-up: its
`globalThis.__moviemakerCapabilityProfile` goes (G40), its engine worker creates the frame
source only after the probe and disposes one created after a `dispose` (G41), and an imported
asset's `opfs:media/…` location is stored under the running system's `AssetPlatform` key
(Q5.7 (a); schema version 1 unchanged). Outside `app-state`, two package changes are in this
stage: `media`'s job host disposes its two caches on `dispose` (G62, Q5.15), and
`@moviemaker/platform/browser`'s writer refuses to write when its Web Lock request fails for a
reason other than an abort (G51 (b), Q5.13); the prepared-audio reader keeps Phase 4 Q4.14 (a).
No dependency, schema, adapter interface, entry point, lint table, Electron IPC channel, or
Android permission changes, and no ADR (Q5.10 (a)).

**Left to later stages.** Stage 5.2: the playhead and playing state (outside the store,
Q5.18 (b)), the playback controller, compiling the plan per revision, and the preview host's
creation, resume, and recovery from a `failure` (Q5.16 (b); the exit criterion of 2026-12-16
above moved there, *H*). Stage 5.3: the export controller and its writers (G50 for
export), one export at a time. Stage 5.4: the export presets, the smoke tests, and a re-probe of
the capability profile (G43). Phase 6: the prompts (unsaved changes, restore), notice wording and
durations, and where notices and diagnostics show (Q5.17 (a)); Electron's adapters. The
specification §1 text on autosave, restore, and the unsaved-changes prompt is the Planner's to
draft from the answers for the user's approval, by step P (Q5.19 (a)).

### B. Public interface (accepted 2026-12-19)

One entry point, the package root `@moviemaker/app-state` (no `exports` change; Q5.6 (d)).
The apps use one factory, `startAppSession` (B3); the store (B1) and the document controller
(B2) are reached through the session it answers, so the store's document setter and the
controller's autosave timers stay inside the package. The internal factories are tested in Node
by relative import. Every type below is imported from the root of `@moviemaker/core`,
`@moviemaker/platform`, `@moviemaker/media`, or `@moviemaker/audio`, as exported at `e320c50`;
`app-state` imports nothing from `@moviemaker/platform/browser` (Q5.5), so the sweep and the
capability profile are typed in `app-state` itself or by the app (B3, B4).

**B1. The store.**

```ts
// ===== @moviemaker/app-state root: the store =====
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

export type DiagnosticKind = 'document' | 'platform' | 'job' | 'feed' | 'engine';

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
  | { readonly ok: true }
  | { readonly ok: false; readonly refused: EditRefusal };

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

// Selectors: pure functions of the state, for the apps' hooks.
export function selectRevision<P>(state: AppState<P>): Project | undefined;
export function selectCanUndo<P>(state: AppState<P>): boolean; // core's canUndo, false without history
export function selectCanRedo<P>(state: AppState<P>): boolean;
export function selectUndoName<P>(state: AppState<P>): CommandName | undefined; // core's undoName
export function selectRedoName<P>(state: AppState<P>): CommandName | undefined;
export function selectGestureActive<P>(state: AppState<P>): boolean;
```

*Semantics.* The store keeps one `AppState` object and replaces it on every change; nothing in it
is mutated, and `core`'s revisions and history are kept as `core` returns them (no copy, so
stage 5.2 can compare plans and revisions by identity). Every edit calls the `core` history
function of the same name and nothing else: undo and redo through the store are `core`'s by
construction (first exit criterion), and the tests compare the store's history after a script of
commands, gestures, undos, and redos with `core`'s run alone. A refusal is an answer, not a
throw: `no-document`, `read-only` (every edit, gestures included, on a read-only document: the
fourth exit criterion), `gesture-active` (`execute` or `beginGesture` while one is in progress,
which `core` would throw), and `no-gesture`. A command's own `ProjectModelError` (an unknown ID,
an invalid argument) is a programming error and is thrown on, the state unchanged. An applied
result adds its notices, one `AppNotice` each, the oldest dropped beyond `NOTICE_LIMIT`, and drops
from the selection any clip ID the new revision lacks; a gesture's notices are added at
`commitGesture` from the last `updateGesture` that applied. A listener is called after the state
is replaced, never during an action, and one that throws does not stop the others; its error is
rethrown asynchronously. Selecting is not an edit, so it works on a read-only document.
The diagnostic list keeps the newest `DIAGNOSTIC_LIMIT`. *As answered (2026-12-19):* the two
limits, the five kinds, and that a notice's Undo is the store's `undo`, which Phase 6 offers only
while the notice's command is `selectUndoName` (Q5.17 (a)); no playhead or playing state
(Q5.18 (b)); the store hand-written, with no Zustand and no Immer (Q5.1 (c)); no React hook in
`app-state`, the apps writing theirs over `useSyncExternalStore` (Q5.6 (d)).

**B2. The document controller.**

```ts
// ===== @moviemaker/app-state root: the document controller =====
import type { Project, ProjectFileError, ReadOnlyReason } from '@moviemaker/core';
import type { PlatformFailure, ProjectEntry } from '@moviemaker/platform';

export type DocumentFailure =
  | { readonly code: 'unsaved-changes' }               // New, Open, Close, restore without { discard: true }
  | { readonly code: 'read-only'; readonly reason: ReadOnlyReason } // Save, Save As
  | { readonly code: 'no-document' }                   // Save, Save As, Close without one
  | { readonly code: 'no-recovery' }                   // restore, discardRecovery with no offer
  | { readonly code: 'busy' }                          // another New, Open, Save, Save As, Close, or restore is running
  | { readonly code: 'invalid-file'; readonly error: ProjectFileError } // core's parse refused it (ADR-0010)
  | { readonly code: 'platform'; readonly failure: PlatformFailure };   // e.g. 'cancelled' from a save dialog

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
  readonly readOnly?: ReadOnlyReason; // added 2026-12-21 by the user's Q5.26 (b); not in B as accepted on 2026-12-19
}

export interface DocumentController {
  /** Opens `project` (the app's empty project, B5) as a clean document with no file. */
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
```

The controller is made by the session (B3) over the session's store and these ports, which
the app passes in `AppSessionOptions` (B3): `ProjectFiles` (read, write, `chooseToSave`),
`AppPaths` (`store('recovery')`: `create`, `list`, `delete`), and `MediaAccess` (to read the copy
back through `store('recovery').location(name)`, `AppStore` having no read; Q5.8), with the
session's timers (`SessionTimers`, B3) for autosave.

*Semantics.* **Open** reads the text, parses it with `parseProjectFile`, and on success replaces
the document: an editable project gets `createHistory(project)`, and a project with `readOnly`
gets no history and keeps the reason (fourth exit criterion); a failure is `invalid-file` with
`core`'s error, the current document unchanged. **New** takes the project from the app.
**Save** serialises `history.present` (never a transient revision, so Save during a gesture
writes the last committed revision) with `serializeProject` and calls `ProjectFiles.write`;
on success `cleanRevision` becomes that `present`, `file` the answered entry, the recovery copy is
deleted, and the history is kept (Q5.12 (a)). **Save As** does the same at a location from
`chooseToSave`. A read-only document refuses both with `read-only`, so `serializeProject`'s throw
for another version is never reached. **Close**, **New**, **Open**, and **restore** answer
`unsaved-changes` while the document is dirty unless called with `{ discard: true }`. A
discarding Close, New, or Open deletes the recovery copy; a discarding restore keeps it, the copy
being then the only copy of the restored changes (RC4, RC5; corrected 2026-12-18, the draft
having said every discarding one deletes it). Only one of these operations runs at a time (`busy`);
edits through the store are never blocked by them.

**Autosave** (Q5.3 (i) to (vi), Q5.11, answered 2026-12-19): it writes `serializeProject(history.present)` to the
recovery copy every 60 s while `present` differs from the last autosaved one, and at most once per
5 s after a new history entry (a new `present` object); it waits while a gesture is in progress
and starts when it ends; it never runs for a read-only document, a clean one, or without a
document; one write at a time, a tick during a write coalesced into one more after it; its
`StoreWriter` is closed or aborted on every path (G50). Serialising runs on the thread that holds
the store, between gestures, so a gesture is never blocked by it (second exit criterion; the
tests drive the timers and assert no write starts while a gesture is in progress). A failed write
is an `autosave-failed` diagnostic of kind `document` and is retried at the next tick.

**Restore** (Q5.11, answered 2026-12-19): the copy is one `.mmproj` file under a fixed name in
`AppPaths.store('recovery')`, beside a small record of the document's file (its `ProjectEntry`,
or none); both names are internal. It exists only while the document has unsaved changes, so at
start-up its presence is the offer (third exit criterion: a test writes a copy, drops the
session as a crash would, and starts a new one over the same fake `AppPaths`, which then offers
it). Restore parses the copy; the document is unsaved (`cleanRevision` is undefined, so `dirty` is
true) and its Save writes to the recorded file, or is Save As without one.
The copy stays after a restore until a successful Save or Save As, or a discarding New, Open,
or Close, deletes it (RC4, RC5). A declined offer deletes the copy and the record. New and Open
refuse while an offer is pending (Q5.23 (c)); a restore onto a file now newer than the copy
leaves `file` undefined, so the next Save is Save As (Q5.24 (b)); a copy of a newer schema is
restored read-only and kept (Q5.25 (b)). The offer says before the restore that the copy will
open read-only, through `readOnly` (Q5.26 (b), answered 2026-12-21: the one field added to *B2*
after its acceptance on 2026-12-19).

**B3. The session: start-up, the job worker, and the prepared-audio path.**

```ts
// ===== @moviemaker/app-state root: the session =====
import type { AssetPlatform, Fingerprint, Micros } from '@moviemaker/core';
import type { AppPaths, MediaAccess, PlatformResult, ProjectFiles } from '@moviemaker/platform';
import type { JobKind, JobOutcome, JobPort, JobPriority, ThumbnailSide } from '@moviemaker/media';
import type { MixFeed, MixFeedIssue } from '@moviemaker/audio';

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

/** The global clock and timers by default; fakes in tests. */
export interface SessionTimers {
  /** Milliseconds since 1970-01-01 UTC. */
  now(): number;
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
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

export function startAppSession<P>(options: AppSessionOptions<P>): Promise<AppSession<P>>;
```

*Start-up, in this order* (the promise resolves after step 4): (1) the sweep (G1); a failure
other than `unsupported`, or `failed > 0`, is a `platform` diagnostic, and start-up goes on;
(2) the job worker, through `startJobWorker` and `media`'s `createMediaJobClient` (the worker
writes cache files, so it starts after the sweep: Q5.13's sweep (b)); (3) the
capability profile: the store's slice is set when `capabilities` resolves, whenever that is,
and a rejection is a `platform` diagnostic (G40, Q5.14 (a)); (4) the recovery check over
`AppPaths.store('recovery')`, which sets `documents.recovery()` (B2). No document is open
afterwards; the app shows the offer, or calls `newDocument` or `open`.

*The job worker* (Q5.15 (a)): on the worker's `error` event the session terminates it,
starts another, and resubmits each job in flight once; a job already resubmitted answers
`failed` `worker-failed` (G58). After 3 restarts in a session no worker is started again: every
live and later job answers `failed` `worker-failed`, with one `job` diagnostic,
`job-worker-stopped`. The session keeps one record per fingerprint, made only from its own
successful probes: the first location that probed to it, the probed kind, and a video's rotation
(G55; for a photo the thumbnail job's `rotation` is 0, as the playground passes it today, not
re-checked in this run). `thumbnail` and `prepareAudio` fill the job's `location`,
`fingerprint`, `media`, and `rotation` from that record and refuse an unknown fingerprint
(G56), so the `prepared-audio` reader's `not-prepared` for a malformed fingerprint (Phase 4 D3)
can never lead to an `invalid-input` job. A fingerprint read from a project file is not trusted:
the assets of a document opened, restored, or created are probed through the same seam at
`background` priority, and one whose location answers another fingerprint, or fails, is a `job`
diagnostic (Q5.20 (a), below). At `close` the session calls the client's `dispose`;
`media`'s host then also disposes its thumbnail and prepared-audio caches, so each writes its
recency index (G62, a `media` change); the session does not terminate the worker, so the writes
may finish, and the worker ends with the page (best effort).

*The prepared-audio path* (Q5.16 (b)): each issue is a `feed` diagnostic keyed by its
fingerprint, with the issue's code (`not-prepared`, `invalid`, `io-error`). For `not-prepared`
on a recorded fingerprint, the session submits one `prepared-audio` job unless one is live or
done for it in this session; when it is done with `audio: 'prepared'`, the session dismisses
that diagnostic and calls `reopen(fingerprint)` on every target (Phase 4 FD4: until then the
feed does not open it again); `audio: 'none'` and a failed job leave a diagnostic and call
nothing. *(2026-12-21, as built in C5, `52940b0`, under *C*'s FI5: `audio: 'none'` dismisses
the `not-prepared` diagnostic and calls no target; a failed job keeps it, adds a `job`
diagnostic `prepared-audio-failed`, calls nothing, and is forgotten, so a later report
submits again.)* *(2026-12-22, R's note: that `job` diagnostic is keyed
`prepared-audio-failed:<fingerprint>` and carries the failed job's own code, not the code
`prepared-audio-failed`.)* An unrecorded fingerprint gets a diagnostic and no job (G56). In 5.1 the target is
whatever the playground registers (its preview host of *Play audio* and *Play in sync*);
stage 5.2's controller registers its host. The feeds and the reader stay in the app's workers
(B5). `assetPlatform` is the running operating system's key of schema version 1's
`AssetPlatform` (Q5.7 (a)).

**B4. The capability profile (G40) and the engine worker's start-up (G41).** `app-state` adds no
type for the profile: the store is generic over the profile `P` the app composes (in the
playground, `CapabilityProfile` in `apps/playground/src/capability-profile.ts`, whose `platform`
part is `BrowserSupport` from `@moviemaker/platform/browser`, which `app-state` may not import).
This keeps architecture §9's rule of Phase 3 Q3.27 (no shared profile type below the app) while
the profile is exposed through `app-state` (Q5.14 (a)): the app hands the session a
promise of it, the session sets `capabilities` once, and nothing else writes it (stage 5.4's
re-probe, G43, will need a second write, planned there). The playground's
`publishCapabilityProfile` and its writable `globalThis.__moviemakerCapabilityProfile` go; its
specs read the profile through the playground's page hook over the store (the hook's name is
for the playground's part of the plan). G41 is the app's alone: the playground's
`engine.worker.ts` creates the media frame source only once the probe has answered (its decoder
count is the source's option), and a `dispose` that arrives first marks the worker so the source
is disposed as soon as it exists (G41 (a)); `app-state` owns no part of it.

**B5. Not in the interface.**

- The app's worker and worklet files: the job worker (`startMediaJobWorker` with the platform's
  `MediaAccess` and `AppPaths` made there, its `prepared-audio` kind and
  `preparedAudioBudgetBytes`), the feeding worker (`startMixFeeder` over
  `createPreparedAudioSource`, so each feed is that worker's own and is closed with it), the
  worklet module, and the engine worker. `app-state` creates no worker; it calls the factory it
  is given.
- The preview host and its `AudioContext` (stage 5.2, Q5.16 (b)), the playhead and playing
  state (Q5.18 (b)), and plan compiling (stage 5.2); export and its writers (stage 5.3).
- React hooks: each app writes its own over `subscribe` and `getState`, e.g.
  `useSyncExternalStore(store.subscribe, () => selector(store.getState()))` with a stable
  selector (Q5.6 (d)).
- Composing the capability profile (the app's, B4); building a new asset from a probe, with its
  location under `assetPlatform` (the app's import code, Q5.7 (a)); the empty project New takes
  (Q5.21 (a), below).
- The writers' lock rule (G51 (b), Q5.13): a change inside
  `@moviemaker/platform/browser`'s writer, not visible in any interface; the prepared-audio
  reader keeps Phase 4 Q4.14 (a). G49 (b): nothing.
- Prompts, notice wording, durations, and where notices and diagnostics show (Phase 6).

**File layout of `packages/app-state/src/`.** `index.ts` (the root: re-exports only, keeping
`PACKAGE_NAME`); `store/state.ts` (the state types and the two limits), `store/store.ts` (the
internal `createAppStateStore`, with the document setter only the controller calls),
`store/selectors.ts`; `document/controller.ts` (the internal `createDocumentController` and the
`DocumentController` types), `document/autosave.ts` (the autosave schedule over
`SessionTimers`), `document/recovery.ts` (the copy and its record: write, list, read, delete);
`session/session.ts` (`startAppSession` and its types), `session/media-jobs.ts` (`MediaJobs`:
the client, restarts, and the fingerprint records), `session/feed-issues.ts`
(`reportFeedIssues` and the reopen targets). Each test sits beside its file; the existing
`index.test.ts` and `prepared-audio-compat.test.ts` stay.

**Points this plan found that §5 did not ask** (added to §5 on 2026-12-18 as Q5.20 and Q5.21;
both answered (a) on 2026-12-19, as recommended):

- **Q5.20 (an opened project's fingerprints).** G56 says the app passes only
  fingerprints it computed, but an opened file's assets carry fingerprints another run computed.
  (a) The session probes each asset's location under `assetPlatform` at `background` priority
  when a document is opened, restored, or created, and records only matching fingerprints; a
  mismatch or failure is a `job` diagnostic (the relink itself is Phase 8's). (b) The app probes
  them itself through `media.probe`. **Recommended: (a)**, so that stage 5.2's prepared audio
  works on any opened project without each app writing the loop.
- **Q5.21 (the empty project).** `core` has no function that makes a new, empty project
  (checked at `e320c50`: `packages/core/src/model/` exports only the ID helpers as functions), and
  its defaults (canvas aspect, background, the one music track, ducking) are product behaviour
  the specification does not list here. (a) In 5.1 `newDocument` takes the project from the app
  (the playground builds one from its fixtures); a shared default goes to `core` or `app-state`
  with Phase 6, once the specification names the defaults. (b) `app-state` exports
  `createEmptyProject(newId)` now, with defaults the user approves. **Recommended: (a).**

**Not checked in this run:** that a `Worker` is assignable to `JobWorker` and the global timers to
`SessionTimers` under the repository's TypeScript settings (the first session's typecheck is the
check); the thumbnail job's rotation for a photo; whether `media`'s client already settles a
live job as `worker-failed` on the worker's `error` (stage 3.5's remediation says it does on
worker death; the session's restart is written so that either holds); whether a closing page
lets the job worker finish writing its recency index (G62, best effort).

### C. Rules (finalised 2026-12-19 on the recorded answers)

Each rule is numbered and tagged for the tests (*D*) to cite, says whom it protects, and names
the answer in §5 it rests on. The tags are new to this document (the
tags already in it are CP, DR, FD, HO, MP, MX, PL, PR, SK, and SW): **ST** the store, **RO**
read-only, **DC** the document controller, **AS** autosave, **RC** recovery, **SU** start-up,
**JW** the job worker, **FI** feed issues, **WL** writers and locks, **DH** dependency hygiene.
71 rules: the 66 first written and five added on 2026-12-18 from *I* (DC11, AS10, RC8, RC9,
FI5). *(2026-12-22: 72 rules, RC10 added from R's blocking finding and remediation 1,
`d1bc95e`.)*
Checked at `e320c50` against `core`'s `src/history/history.ts`: `execute`, `updateGesture` throw
`gesture-active` or `no-gesture`; `undo` and `redo` with nothing to do, and `execute` or
`updateGesture` whose result is rejected or returns the same project, return the history object
they were given; `undo` during a gesture cancels it (H5); the history keeps 100 steps by
default (H3).

**The store (ST).**

- **ST1 Only `core` edits.** Each of `execute`, `undo`, `redo`, `beginGesture`,
  `updateGesture`, `commitGesture`, and `cancelGesture` calls the `core` history function of the
  same name exactly once and stores the `History` it returns as returned; no other code path
  changes `document.history`. Protects the user's undo (first exit criterion).
- **ST2 Same history as `core`.** After any script of commands, gestures, undos, and redos, the
  store's `document.history` equals the one `core`'s functions give run alone over the same
  start: the same `present`, `past`, and `future` revisions by identity, the same step names.
  Protects the first exit criterion.
- **ST3 Nothing to do is no change.** When `core` returns the history it was given (an undo or
  redo with nothing to do, a rejected or no-op command), the store answers as *B1* says and
  keeps the same `AppState` object; no listener is called. Protects subscribers from spurious
  renders.
- **ST4 Transient revisions are not history.** A gesture's `updateGesture` replaces only the
  transient revision (`document.revision`); `past`, `future`, `present`, `canUndo`, `undoName`,
  and `dirty` do not change until `commitGesture`, which adds at most one step; `cancelGesture`
  and an undo during a gesture leave `present` as before the gesture. Protects the user's undo
  (one gesture, one step; architecture §6).
- **ST5 Refusals are answers.** `no-document`, `read-only`, `gesture-active`, and `no-gesture`
  are answered before `core` is called, so `core`'s `ProjectModelError` for them is never
  thrown; any other `ProjectModelError` from a command is thrown on with the state unchanged.
  Protects the app from an unexpected throw in a UI handler.
- **ST6 One notification per change.** A listener is called once per state change, after the
  state is replaced, with the new and the previous state; never during an action, never for an
  unchanged state. An `updateGesture` that changes the transient revision is one change (stage
  5.2 recompiles on it); one that is rejected or returns the same project is none. A throwing
  listener does not stop the others, and its error is rethrown asynchronously. Protects
  subscribers and stage 5.2's controller.
- **ST7 Selection.** `select` keeps distinct IDs present in `document.revision`, in the order
  given; an applied edit (a step, an undo, a redo, a transient revision) drops IDs the new
  revision lacks; no document, no selection. Selecting is not an edit: no history, allowed on a
  read-only document. Protects the UI from a selection naming a removed clip.
- **ST8 Notices.** Each notice of an applied `execute` is one `AppNotice` with the next `id`
  (from 1, per session); a gesture's notices are those of its last applied `updateGesture`,
  added at `commitGesture` only; at most `NOTICE_LIMIT`, the oldest dropped; `dismissNotice`
  of an unknown `id` changes nothing (Q5.17 (a): the limit). Protects the user from
  lost or repeated notices.
- **ST9 Diagnostics.** A report with a known `key` replaces the old one and moves it to the end;
  at most `DIAGNOSTIC_LIMIT`, the oldest dropped; `dismissDiagnostic` of an unknown key changes
  nothing (Q5.17 (a): the limit and the five kinds). Protects logs from floods.
- **ST10 Document state only.** No playhead or playing state in `AppState` (Q5.18 (b)).
  Protects subscribers from display-rate notifications.
- **ST11 Immutability.** No action mutates an `AppState`, an `OpenDocument`, or anything `core`
  returned; revisions are kept by identity. Protects stage 5.2's identity comparisons.

**Read-only (RO).** The fourth exit criterion (Phase 6 Q6.6, specification §1).

- **RO1 No history.** A file `core` parses with `readOnly` opens with `history` undefined, its
  `ReadOnlyReason` in `readOnly`, `dirty` false; `createHistory` is never called for it (it
  would throw, H6).
- **RO2 Every edit refused.** `execute`, `undo`, `redo`, and the four gesture actions answer
  `read-only` and change nothing; no listener is called. Protects the newer file from an older
  app.
- **RO3 Save and Save As refused** with `{ code: 'read-only', reason }`, before any dialog or
  write; `serializeProject` is never called for it. Protects the user's newer file.
- **RO4 No autosave and no recovery copy** while the document is read-only (AS3).
- **RO5 The flag and reason travel with the document**: in `OpenDocument` as long as it is open,
  through every refused action, Close excepted; Close and New and Open are not refused for it
  (it is never dirty).
- **RO6 Play, seek, and export stay available:** `selectRevision` answers the read-only project,
  and nothing in the store or the session refuses a reader of it (stage 5.2's and 5.3's
  controllers take the revision from the store). Protects the specification's "can still be
  played and exported".

**The document controller (DC).**

- **DC1 Typed failures.** Every operation answers a `DocumentResult`; none rejects or throws for
  a platform failure, a parse error, or a refusal (*B2*'s `DocumentFailure`). Protects the app's
  handlers.
- **DC2 Open.** `ProjectFiles.read`, then `parseProjectFile`: an editable project opens with
  `createHistory(project)`, `file` the opened entry, `cleanRevision` its `present`; a parse
  error is `invalid-file` with `core`'s error and the current document unchanged; a platform
  failure is `platform`. Protects the open document from a failed open.
- **DC3 New** opens the app's project (Q5.21 (a)) as clean, with no `file`.
- **DC4 Save** serialises `history.present`, never a transient revision (a Save during a gesture
  writes the last committed revision), and calls `ProjectFiles.write` once; on success
  `cleanRevision` becomes the written `present`, `file` the answered entry, the history is kept
  (Q5.12 (a)), and the recovery copy is deleted (RC5). Without a `file` it is Save
  As. Protects the saved file and the user's undo.
- **DC5 A failed write changes nothing**: `dirty`, `cleanRevision`, `file`, and the recovery
  copy stay as before; the old file is as it was (the `ProjectFiles` contract's atomic write,
  Phase 3 stage 3.1). Protects the user's last good file.
- **DC6 Save As** asks `chooseToSave` (a `cancelled` answer is `platform`, nothing written), then
  writes as DC4; the document's `file` becomes the new entry only on success.
- **DC7 Dirty** is `history.present !== cleanRevision` (identity): an edit then its undo is clean
  again; a gesture in progress is not dirty until committed; a restored document is dirty until
  saved (Q5.12 (a)).
- **DC8 Unsaved changes.** New, Open, Close, and restore on a dirty document answer
  `unsaved-changes` without side effects unless `{ discard: true }`; a discarding New, Open, or
  Close deletes the recovery copy, and a discarding restore keeps it (RC4, RC5; corrected
  2026-12-18; Q5.12 (a)). New and Open also answer `unsaved-changes` while a recovery offer is
  pending, and called with `{ discard: true }` they delete the copy and its record as a declined
  offer does (Q5.23 (c), RC5). Protects the user's unsaved work.
- **DC9 One at a time.** While New, Open, Save, Save As, Close, restore, or discardRecovery
  runs, another answers `busy`; store edits are never refused because of them, and Save writes
  the `present` taken when it started.
- **DC10 Close** with no document is `no-document`; otherwise it removes the document, the
  selection, and pending autosave work; notices and diagnostics stay.
- **DC11 A gesture ends before Close.** Close (once DC8 lets it proceed), and the session's
  `close` (SU5), call `cancelGesture` first when a gesture is open, so the store never holds a
  gesture without a document; the transient revision is lost without a prompt (ST4, DC7), and
  the session's `close` leaves the last recovery copy as it was (RC2). The controller's half is
  C2's; the session's half C4's. Added 2026-12-18 from *I*. Protects the store's invariants.

**Autosave (AS).** Q5.3 (i) to (vi) and Q5.11, answered (a) on 2026-12-19. The second exit criterion.

- **AS1 Interval.** With a dirty, editable document whose `present` differs from the last one
  autosaved, a write starts 60 000 ms after the last write or the first such change.
- **AS2 After significant commands.** A new `present` (a new step, an undo, a redo) schedules a
  write 5 000 ms later, a later change in that window not moving it further (at most one per
  5 s).
- **AS3 Never when not needed**: no document, a read-only one, a clean one, or a `present`
  already autosaved: no write.
- **AS4 Never during a gesture.** A due write waits while a gesture is active and starts when it
  is committed or cancelled; it never starts between `beginGesture` and its end. Protects the
  gesture's responsiveness ("never blocks a gesture").
- **AS5 Never blocks a gesture.** No store action awaits an autosave; serialising happens in the
  timer callback, outside any action; a gesture may begin while a write is in flight.
- **AS6 One write at a time.** A tick during a write is coalesced into one write after it.
- **AS7 Committed revisions only.** The copy's text is `serializeProject(history.present)`.
- **AS8 Failure** is an `autosave-failed` `document` diagnostic, retried at the next tick; the
  saved file is never touched by autosave. Protects the user's saved file. *(2026-12-22, as
  built by remediation 1, `d1bc95e`: a new cause, a refused removal of a recovery record that
  may name another file (RC10) is answered as a failure and writes nothing, so it too is
  `autosave-failed`; while the removal keeps failing, every autosave of a document with another
  file fails so.)*
- **AS9 Timers injected.** Every wait goes through `SessionTimers`; `close` clears them all.
- **AS10 Waits are delays.** Every autosave wait (AS1, AS2) is a `SessionTimers` delay, never
  a difference of `now()` readings; `now()` only stamps the copy. A test moves the injected
  clock backwards and forwards between ticks, and AS1 and AS2 still fire at their delays.
  Added 2026-12-18 from *I*. Protects autosave from a system clock change.

**Recovery (RC).** Q5.11 (a) and Q5.22 to Q5.25, answered 2026-12-19; Q5.26 (b), answered
2026-12-21 (RC3, RC4).
The third exit criterion.

- **RC1 One copy.** One `.mmproj` copy and one record of its document's `file` (or none), under
  internal names in `AppPaths.store('recovery')`. Two tabs or windows of one app share it, a
  known limit of this stage (Q5.22 (a), *I*).
- **RC2 Existence is "newer".** The copy exists only while the document has unsaved changes, so
  its presence at start-up means it is newer than the saved file.
- **RC3 Offer at start-up.** The session's start-up lists the store; a copy sets
  `documents.recovery()` with its record's `file`, the copy's `modified`, and `restorable` from
  `core`'s parse; no copy, no offer; a copy without a readable record is offered with `file`
  undefined. A copy `core` parses as read-only (a newer schema) is restorable (Q5.25 (b)); the
  offer is built as in *B2*, with `readOnly` set from the parse's `ReadOnlyReason`, undefined
  for an editable or unrestorable copy (Q5.26 (b), answered 2026-12-21).
- **RC4 Restore** opens the copy as a dirty document whose `file` is the record's; unrestorable
  answers `invalid-file`; the offer clears. With a dirty document open, DC8 applies. The copy
  stays after a restore (it is still the only copy of those changes) until RC5 removes it.
  Restore reads the record's file through `ProjectFiles.read` and `parseProjectFile`: if it
  opens read-only, or cannot be read (RC8), the restored document gets `file` undefined, so its
  Save is Save As (Q5.24 (b)). A newer-schema copy opens read-only (RO1, RO6) with `file`
  undefined and is kept, no autosave ever replacing it from that document (RO4; Q5.25 (b)). The
  offer says so before the restore through its `readOnly` (RC3; Q5.26 (b)).
- **RC5 Discard.** The copy and record are deleted after a successful Save or Save As, a
  discarding New, Open, or Close, and a declined offer (`discardRecovery`); a failed
  delete is a `document` diagnostic.
- **RC6 No copy for a read-only document**, nor for a clean one.
- **RC7 A newer copy replaces the old** through the atomic `AppStore.create` writer, so a crash
  during an autosave leaves the previous copy (G50, WL1). *(2026-12-22, as built by remediation
  1, `d1bc95e`: the copy is atomic, the pair of copy and record is not. When the record may name
  another file, it is removed before the new copy is written (RC10), so a crash during that
  autosave leaves the previous copy with no record, offered with `file` undefined; when the
  record is known to name the same file, the previous copy keeps its link. R's re-review T10:
  the first write after start-up always removes the record, so a crash then loses the link.)*
- **RC8 A vanished file.** A restore whose record names a file that `ProjectFiles.list()` no
  longer answers opens the copy with `file` undefined, so its Save is Save As. Added 2026-12-18
  from *I*; with Q5.24 (b), also a file that now opens read-only (RC4). Protects the user from
  a Save that cannot reach its file.
- **RC9 Clean again deletes the copy.** When an undo or a redo makes the document clean again
  (DC7: `history.present` is `cleanRevision` once more), the recovery copy and its record are
  deleted as in RC5, and any pending autosave is dropped (AS3); a failed delete is a `document`
  diagnostic (Q5.11 (a): the copy's existence as "newer", RC2; Q5.12 (a): dirty by
  identity, DC7). Added 2026-12-18 from *I*. Protects RC2: without it, a copy of an undone
  state would outlive the change and be offered at the next start-up.
- **RC10 A copy is never linked to a file it was not made from.** The recovery copy's port
  knows which file the record names only from its own writes in this session; before a copy is
  committed for a file not known to be the record's (another file, no file, or any write after
  start-up), the record is removed, and if the removal fails nothing is written and the write
  fails (AS8). The order is: remove the record when needed, write the copy, write the record,
  so a crash, an abort, or a failed record write leaves a copy with no record, offered with
  `file` undefined (RC3), whose Save is Save As. On any doubt the link is dropped, never
  guessed. Added 2026-12-22 from R's blocking finding (remediation 1, `d1bc95e`;
  `recovery.test.ts`, "a copy is never offered with a file it was not made from" and "a
  restored copy never overwrites the file of an earlier record"). Protects the user's saved
  file from another document's content.

**Start-up (SU).** The session's order (*B3*).

- **SU1 Sweep first.** The app's `sweep` runs and settles before the job worker starts and before
  any writer opens (G1; Q5.13 sweep (b)). Protects a live staged file.
- **SU2 Sweep failures** (any failure but `unsupported`, or `failed > 0`) are a `platform`
  diagnostic; start-up goes on.
- **SU3 Capability slice.** `capabilities` is set once, when the app's promise resolves, in its
  own change; a rejection is a `platform` diagnostic; nothing else writes it (G40; Q5.14 (a)).
- **SU4 Recovery check last**; the start promise resolves after it, with no document open.
- **SU5 `close`** is idempotent: it stops autosave, settles the recovery writer (WL1), and
  disposes the job client (JW6); media jobs after it answer `refused` `closed` (*B3*). What the
  store and the controller answer after `close` is not fixed in *B*; proposed: the store keeps
  working and the controller writes nothing more (for the first session to pin). *(2026-12-21,
  pinned by C4, `ce7e86a`: the store keeps working (edits apply, listeners are called, nothing
  more is written to the copy); every `documents` operation but `recovery()` answers
  `{ ok: false, failure: { code: 'platform', failure: { code: 'aborted', message: 'The session
  is closed' } } }` and touches nothing, no `DocumentFailure` code being added (*B2* as
  accepted); `recovery()` keeps answering its offer; a profile resolving after `close` is
  ignored; `close` is memoised, stops autosave, cancels an open gesture, awaits the write in
  flight, and does not call `documents.close`, so the document and the last recovery copy
  stay.)*

**The job worker (JW).** Q5.15 (a) and, for JW5, Q5.20 (a).

- **JW1 Started by the session** through `startJobWorker`, after SU1.
- **JW2 Restart on `error`** (G58): terminate, start another, resubmit each job in flight once;
  a job resubmitted once answers `failed` `worker-failed` on the next death; after 3 restarts no
  more, every live and later job answers `failed` `worker-failed`, and one `job-worker-stopped`
  diagnostic.
- **JW3 One record per fingerprint** (G55): from the session's own successful probes only, the
  first location, the kind, and a video's rotation; `thumbnail` and `prepareAudio` take the
  location and rotation from it.
- **JW4 Only computed fingerprints** (G56): an unrecorded fingerprint is refused
  `unknown-fingerprint` with no job submitted. Protects Phase 4 D3 (no `invalid-input` job).
- **JW5 An opened file's fingerprints** are recorded only after a background probe answers the
  same one; otherwise a `job` diagnostic (Q5.20 (a)). *(2026-12-21, as built in C5,
  `52940b0`: the trigger is the session's `documents` wrapper, which probes the document's
  assets after a successful `newDocument`, `open`, or `restore`, at `background` priority; a
  refused one probes nothing.)*
- **JW6 Dispose at close** (G62): the client's `dispose`, and `media`'s host disposes both caches
  so each writes its recency index (a `media` change); the worker is not terminated.
- **JW7 Every outcome settles once** and never rejects, `closed` after `close`.

**Feed issues (FI).** Q5.16 (b): the job-side half only.

- **FI1** Each issue is a `feed` diagnostic keyed by fingerprint and code.
- **FI2** `not-prepared` on a recorded fingerprint submits one `prepared-audio` job unless one is
  live or done for it this session; an unrecorded fingerprint gets the diagnostic and no job.
- **FI3** A job done with `audio: 'prepared'` dismisses the diagnostic and calls `reopen` once on
  each registered target; `audio: 'none'` or a failure calls nothing.
- **FI4** A removed target is not called; a throwing target does not stop the others.
- **FI5** A job done with `audio: 'none'` dismisses that asset's `not-prepared` diagnostic and
  calls no target; FI2's "done this session" stops a second job for it. Added 2026-12-18 from
  *I*. Protects the user from a diagnostic about a sound that does not exist.

**Writers and locks (WL).** Q5.13: G49 (b), G50 (a), G51 (b).

- **WL1 Every writer closed or aborted** (G50): each `StoreWriter` the controller opens is closed
  on success and aborted on every failure, on `close` of the session, and on a superseded write.
  Protects quota and the staged-file sweep.
- **WL2 A writer without its lock refuses** (G51 (b)): `@moviemaker/platform/browser`'s writer,
  whose Web Lock request fails for a reason other than an abort, answers a failure with an
  existing `PlatformFailureCode` (no interface change, Phase 3 Q3.2) and creates no staged file;
  where Web Locks do not exist it writes as today. *(2026-12-21, as built in C7, `49cd648`:
  the code is `io-error`, for a request that rejects or throws; an aborted request still
  answers `aborted`; `holdLock` in `opfs.ts` is unchanged, the writer wrapping the lock
  manager to see the rejection.)*
- **WL3 Readers keep Phase 4 Q4.14 (a)**: the prepared-audio reader whose lock request fails
  reads unlocked.
- **WL4 `.crswap` files are left alone** (G49 (b)).

**Dependency hygiene (DH).**

- **DH1** `app-state`'s `src/` imports only `core`, `engine` (root, catalog), `audio`, `media`,
  and the `platform` root (Q5.5), and no third-party package (Q5.1 (c), Q5.6 (d)); its
  tests add `@moviemaker/platform/testing` and `vitest`. Enforced by `pnpm lint`.
- **DH2** No DOM global is needed to run it in Node: no `window`, `document`, `Worker`,
  `navigator`, or `performance` is read; the worker comes from the factory, the clock and
  timers from `SessionTimers`.
- **DH3** The default `SessionTimers` is built from `Date.now`, `setTimeout`, and
  `clearTimeout`, which exist in Node, workers, and pages.

### D. Tests (finalised 2026-12-19 on the recorded answers)

**Where.** Unit tests in Node (Vitest, the `app-state` project, which `vitest.config.ts`
already lists), one file beside each module of *B*'s layout (test instructions, *Unit test
style*: "One test file per module, next to it"), importing the root's names from `./index` or
`../index` and the internal factories from their modules (same section: "An internal helper,
which no `index` re-exports, is imported from its module"). The platform is
`@moviemaker/platform/testing`'s `createFakePlatform({ now })`, which builds the six fakes over
one `createMemoryFiles` store (test instructions, *Platform tests*: "`media`, `audio`, `engine`,
and `app-state` use these in their tests and write no fakes of their own for these
interfaces"). Checked at `e320c50`: the fakes are `createFakeProjectFiles` (with
`interruptNextWrite()`, an `io-error` before the file changes; its `chooseToSave` never cancels
and `chooseToOpen` answers `unsupported`), `createFakeAppPaths`, `createFakeMediaAccess`,
`createFakeAssetPicker`, `createFakeExportSink`, `createFakeKeepAwake`, and `createMemoryFiles`
(its `refuseNextWrite` makes the next write of any writer fail `no-space` or `io-error`, once;
its `now` stamps `modified`); and the helpers `check`, `failedWith`, `succeeded`, `pause`, and
the rest of *Platform tests*' list. Two seams are local to the test files (*Unit test style*:
"Helpers are local to the test file"), being no platform interface: **fake timers**, a
`SessionTimers` whose `advance(ms)` runs due callbacks in order and moves the same clock the
memory files stamp with (*Rules the architecture already fixes*: "No sleeps. Use fake timers
for code you drive"); and **a fake `JobWorker`**, a `JobPort` with `terminate` that records each
posted message, answers it from a script, and can fire `error`. `media`'s client already settles
every live job `failed` `worker-failed` on the port's `error` (checked at `e320c50`,
`packages/media/src/jobs/client.ts`), which settles the matching *B* "not checked" item. The
host's message shapes are not exported from `media`'s root (only `JobPort`, `JobInputs`,
`JobKind`, `JobOutcome`, `JobOutputs`); the fake writes them as plain data, or the first
session runs `startMediaJobWorker` in process over a paired fake port instead; it chooses, and
says which. Projects are built by local helpers and `core`'s commands and serialised with
`serializeProject`: `core`'s stored fixtures are not importable from another package (*Stored
project files*: "Only tests import fixtures. No `index` of the package exports them"). A
read-only file is a valid version-1 text whose `schemaVersion` is rewritten to 2 (ADR-0010: a
newer file whose known fields validate opens read-only). Every expected answer is asserted by
its `code` (*Unit test style*). Counts are **estimates** for sizing the sessions, not targets.

| File (new unless marked) | Rules | About |
|---|---|---|
| `packages/app-state/src/store/store.test.ts` | ST1 to ST11, RO1, RO2, RO5 (store side), RO6 | 50 |
| `packages/app-state/src/store/selectors.test.ts` | the six selectors against `core`'s `canUndo`, `undoName`, … over the same histories; no document; read-only | 10 |
| `packages/app-state/src/document/controller.test.ts` | DC1 to DC11, RO1, RO3, RO5, WL1 (Save's path) *(2026-12-21, as built in C2, `fb0c29b`: Save opens no writer, `ProjectFiles.write` being one call, so WL1 on Save's path is a test that the storage holds only the project file after a failed and a successful Save; the copy's writer is C3's)* *(C3, `e461520`, added the controller's `checkRecovery`, restore and discard over a stub port, and the timers port)* | 45 *(67 at `fb0c29b`; 80 at `e461520`)* |
| `packages/app-state/src/document/autosave.test.ts` | AS1 to AS10, RO4, RC6, WL1 (the copy's writer) *(2026-12-21, as built in C3, `e461520`: over a stub `AutosaveCopy`; RC9's deletion through autosave's `deleteCopy`; WL1 for the copy's writer is in `recovery.test.ts`, which drives the real `createRecoveryCopy` over the memory fake)* | 30 *(41 at `e461520`)* |
| `packages/app-state/src/document/recovery.test.ts` | RC1 to RC5, RC7 to RC9; the cases of Q5.23 (c) (New and Open refused while an offer is pending), Q5.24 (b) (a record's file that now opens read-only: `file` undefined), and Q5.25 (b) (a newer-schema copy restored read-only and kept); RC3's `readOnly` (Q5.26 (b)) *(2026-12-21, as built in C3, `e461520`: also WL1 for the copy's writer and the controller-level restore, discard, pending offer, and RC9 over `createRecoveryCopy`; RC8's vanished file through `ProjectFiles.read` and the parse, not `list()`)* *(2026-12-22: RC10, remediation 1 `d1bc95e`, 17 cases in two `describe` blocks)* | 15 *(81 at `e461520`; +17 at `d1bc95e`)* |
| `packages/app-state/src/session/session.test.ts` | SU1 to SU5, DC11 (the session's `close`), the crash test (below), DH2, DH3 *(2026-12-21, as built in C4, `ce7e86a`: the crash test, its five companions, and two more (a restore when the saved file is now newer than this app reads; a read-only project writes no copy) in one `describe`; DH2 by recording getters on `globalThis`'s `window`, `document`, `Worker`, `navigator`, and `performance`, which a later Vitest reading `performance` itself could trip)* *(C5, `52940b0`: the job worker's start-up order, JW5's background probes, and `close`'s `dispose`)* | 15 *(37 at `ce7e86a`; 58 at `52940b0`)* |
| `packages/app-state/src/session/media-jobs.test.ts` | JW1 to JW7 *(2026-12-21, as built in C5, `52940b0`: the fake `JobWorker` is plain data, recording each posted message and firing scripted `message` and `error` events, under the real `createMediaJobClient`)* | 30 *(49 at `52940b0`)* |
| `packages/app-state/src/session/feed-issues.test.ts` | FI1 to FI5 | 12 *(27 at `52940b0`)* |
| `packages/app-state/src/index.test.ts` (changed) | the root exports exactly *B*'s names and `PACKAGE_NAME` *(C3, `e461520`: also that no autosave, recovery-copy, or timer value is in the root)* *(C4, `ce7e86a`: `startAppSession` the one new value, and *B3*'s types)* | 1 *(6 at `e461520`; 7 at `ce7e86a`)* |
| `packages/platform/src/browser/staged-locks.test.ts` (changed) | WL2 over `fake-opfs.ts` and a fake lock manager: a refused lock request creates no staged file and answers the failure; an aborted request as today; no Web Locks, as today | 3 |
| `packages/media/src/jobs/protocol.test.ts` (changed; it already drives `startMediaJobWorker`) | JW6's `media` half: `dispose` disposes both caches, each writing its recency index | 2 |
| `apps/playground/src/capability-profile.test.ts` (changed) | G40: no global written; the profile reaches the store *(2026-12-21, as built in C9, `d468345`: `createCapabilityProfileSource` composes once in either order and logs once, writes no global, and ignores a later part; that the profile reaches the store is `app-session.test.ts`'s)* | 2 *(2 new, one removed; 15 in the file at `d468345`)* |
| *(added 2026-12-21, C9)* `apps/playground/src/app-session.test.ts` (new) | the playground's session over the fake platform: the composed profile reaches the store only once composed (G40, SU3); the sweep, then one job worker (SU1); no document and no offer over an empty store | 3 |
| a Node test of the playground's engine-worker start-up (G41), `apps/playground/src/media-source-open.test.ts` (exists at `e320c50`; *F* C8), the order pulled into `media-source-open.ts` *(2026-12-21, as built in C8, `214b4fe`: the order lives in `openDisposableMediaSource`, which the engine worker uses for frame requests, stats, and `dispose`)* | a `dispose` before the probe disposes the source made after it; none made after `dispose` is left | 4 *(4 new; 8 in the file at `214b4fe`)* |
| `apps/playground/src/media-plan.test.ts` (changed; Q5.7; the playground has no import code, and its fixture plan `media-plan.ts` writes the locations, *F* C10) | an imported asset's `opfs:media/…` location is under the running system's `AssetPlatform` key *(2026-12-21, as built in C10, `e8ede8a`: `buildMediaPlan` stores and reads each location under the key it is given, for each of the four keys (`it.each`); the running key from a stubbed `navigator`, and `'linux'` with none; `assetPlatformOf` over 13 cases of hints)* | 2 *(19 new; 24 in the file at `a649f56`)* |
| *(added 2026-12-21, C10)* `apps/playground/src/app-session.test.ts` (changed) | the session reads asset locations under the key `media-plan.ts` writes (`asset-location-missing` under another key, none under its own); the session's key follows a stubbed `navigator` (`a649f56`) | 2 *(5 in the file at `a649f56`)* |

About 220 unit tests in all, about 210 of them in `app-state` (from 6 today). `pnpm test`'s
count in `AGENTS.md` changes with them.

**The crash test** (`session.test.ts`; third exit criterion; RC2 to RC4, AS2, RC7):

1. Arrange: `const platform = createFakePlatform({ now: timers.now })` and fake timers starting
   at a fixed instant; a project built by a local helper, serialised, and written with
   `platform.projectFiles.write` to a location from `chooseToSave('trip')`.
2. Start session A over `platform`, a sweep answering `{ removed: 0, kept: 0, failed: 0 }`, a
   fake job worker, and resolved capabilities; `documents.open(location)`.
3. Run one command through `session.store.execute` (a `core` command from its root); assert
   `dirty`.
4. `timers.advance(5_000)` and let the write settle; assert one copy in
   `platform.appPaths.store('recovery').list()` and its text `serializeProject(present)`.
5. The crash: drop session A without calling `close` and abandon its timers (nothing it would
   do later runs). The memory files are kept.
6. Start session B over the same `platform` with new fake timers.
7. Assert `documents.recovery()` is `{ file: <the saved entry>, modified: <the clock at step
   4>, restorable: true }` and no document is open.
8. `documents.restore()`; assert the revision serialises to step 4's text, `dirty` true,
   `file` the saved entry, and `recovery()` undefined; the saved file's text is unchanged.

Companion cases in the same file, one behaviour each: **saved after the edit** (step 3 then
`save()` in A, then steps 5 to 7: no offer, the copy having been deleted, RC5); **clean
document** (no edit: no copy, no offer, AS3); **a crash during the second autosave**
(`platform.memory.refuseNextWrite = 'io-error'` before a second edit's write, then 5 to 7: the
first copy is offered, RC7); **an unreadable copy** (a copy whose text `core` refuses:
`restorable: false`, restore answers `invalid-file`, `discardRecovery` removes it); **declined**
(`discardRecovery()`: copy and record gone, a third session offers nothing).

**The read-only tests** (fourth exit criterion), each one behaviour: open the version-2 text:
`history` undefined, `readOnly` the reason, `dirty` false (RO1); each of the seven edit actions
answers `read-only`, the state object unchanged, no listener called (RO2, an `it.each` table);
`save()` and `saveAs()` answer `read-only` with the reason and `chooseToSave` and `write` are
never reached (the memory files unchanged; RO3); 120 s of fake time after `select`: no copy in
`store('recovery')` (RO4); `select` works and the reason is still there after each refusal
(RO5); `selectRevision` answers the project (RO6); Close, then New, succeed without
`discard` (RO5).

**Mapping.** Every exit criterion of stage 5.1, and every rule of *C*, to a test or a check.

| Exit criterion | Rules | Test or check |
|---|---|---|
| Undo and redo match `core` history | ST1 to ST4 | `store.test.ts`: a seeded random walk (*Command tests*: "Random walks use a seeded generator written in the test") of commands, gestures, undos, and redos, run through the store and through `core` alone, compared by identity after every step (ST2) |
| Autosave at an interval and after significant commands, never blocking a gesture | AS1 to AS10 | `autosave.test.ts`: the 60 s and 5 s timings exactly at the boundary (`advance(59_999)` none, `advance(1)` one); a gesture open across a due tick: no write until it ends (AS4); `beginGesture` and `updateGesture` while a write is in flight answer at once (AS5) |
| After a simulated crash, the recovery copy offered when newer | RC1 to RC9 | `session.test.ts`: the crash test and its companions (above); `recovery.test.ts`: RC8 (a record naming a file `list()` no longer answers) and RC9 (an edit, its autosave, then an undo back to the saved revision: no copy, no offer) |
| *2026-11-27:* read-only | RO1 to RO6 | the read-only tests (above), in `store.test.ts` and `controller.test.ts`; play, seek, and export: RO6 here, and stage 5.2's and 5.3's own tests over the read-only revision |
| *2026-12-03:* the browser `AssetPlatform` location | JW5; Q5.7 | the playground's import test (table above); `media-jobs.test.ts`: the session probes `locations[assetPlatform]` (JW5). Q5.7 (a): the running operating system's key, schema version 1 unchanged. |
| *2026-12-06 (with 2026-12-08, 2026-12-09):* the sweep at start-up; G49, G50, G51 | SU1, SU2, WL1 to WL4 | `session.test.ts`: a sweep that resolves only when the test says: no job worker started and no writer opened before (SU1); failures as diagnostics (SU2); `controller.test.ts` and `autosave.test.ts`: every writer closed or aborted, counted through the memory files' staged entries (WL1) *(2026-12-21, C2: Save's path opens no writer, so `controller.test.ts` asserts the storage holds only the project file after a failed and a successful Save; the writers WL1 counts are the copy's, in `autosave.test.ts`, C3)*; `staged-locks.test.ts` (WL2); WL3 and WL4: no change, `media`'s existing prepared-audio reader tests and `staged-sweep.test.ts` unchanged and passing |
| *2026-12-09:* G40 and G41 | SU3; *B4* | `session.test.ts` (SU3); `capability-profile.test.ts`; the G41 Node test; in Chrome `capabilities.spec.ts` amended to read the profile through the playground's hook over the store |
| *2026-12-08/09:* the job worker, G55, G56, G58, G62 | JW1 to JW7 | `media-jobs.test.ts` (G55: the posted `thumbnail` input carries the recorded location and rotation; G56: an unrecorded fingerprint posts nothing; G58: `error` → terminate, restart, resubmit once, 3 restarts then `job-worker-stopped`); G62: `protocol.test.ts`'s `media` half, and in Chrome one new `jobs.spec.ts` case (the index written after `dispose`); at page close: known limit, best effort (no check) |
| *2026-12-09:* the `prepared-audio` job kind, the reader where the mixer is fed, D3, Q4.14's revisit | JW3, JW4, FI2, WL3 | `media-jobs.test.ts` (`prepareAudio` posts kind `prepared-audio` with the recorded location; a malformed or unrecorded fingerprint posts nothing, D3); the reader in the app's feeding worker is Phase 4's, unchanged (`mix-preview.spec.ts`); `prepared-audio-compat.test.ts` (types, unchanged); Q4.14: WL3 |
| *2026-12-10:* the mix feed, its issues, `reopen` after preparation | FI1 to FI5 | `feed-issues.test.ts`; the feed's creation and closing per feeding worker are Phase 4's, unchanged; export's feed is stage 5.3's |
| *2026-12-16:* the preview host's creation by the app | FI3 (reopen target) | Moved to stage 5.2 (Q5.16 (b), *H*); in 5.1 one new `mix-preview.spec.ts` case: a tone not prepared plays as silence with its issue, and is heard in the stats after the session's job and `reopen` |

Every rule tag appears in the table above (ST1 to ST11 via `store.test.ts` and its random walk;
DC1 to DC11, which carry no exit criterion of their own, all in `controller.test.ts`, DC11's
session half in `session.test.ts`; AS10 in `autosave.test.ts`; DH1 is
`pnpm lint`'s `moviemaker/package-boundary` row, unchanged, and DH2 runs every `app-state` test
in Vitest's Node environment with no DOM library). None is left implicit.

**Browser checks.** The gate's step 4 (`AGENTS.md`, *Definition of done*) applies when "a
browser implementation in `platform`, or `media`" changed. WL2 (G51 (b)) changes
`@moviemaker/platform/browser`'s writer, and JW6 (Q5.15, G62) changes `media`'s job host, so
**both trigger it** (Q5.13 G51 (b) and Q5.15 (a), answered 2026-12-19); the playground's
changes (G40, G41, the session at start-up) run through it as well. The run is the whole `pnpm test:golden` (it always runs the three
projects): `platform` (`platform.spec.ts`: the contract suites over the browser writer, which
WL2 touches; no new case, a refused lock request not being provokable in Chrome; WL2 is proved
in Node), `media` (`jobs.spec.ts` +1, `capabilities.spec.ts` amended, `mix-preview.spec.ts` +1,
the others unchanged and passing through the playground's new start-up), and `chromium`
(`engine-worker.spec.ts` and the golden specs, through G41's change to `engine.worker.ts`).
About 291 browser tests (289 + 2; estimate). Headless as the gate, and one headed run
(*Environment*'s command), as every stage since Phase 3 stage 3.1. The playground's
`moviemakerPlayground.jobs` hook tests `media`'s client with fingerprints it makes up
(`jobs.spec.ts` submits `fp1-nonsense` and expects `invalid-input`), which the session's
`MediaJobs` refuses (JW4) by design: **the hook keeps its own client**, and the session's job
worker is a second one; whether both run in one page, and so share the caches' files, is not
checked in this run (the caches hold a Web Lock per file read; the first session checks).

**No new browser spec for recovery.** The Node crash test proves the rules over the platform's
contracts, and the browser implementation of those contracts is already proved in Chromium by
`platform.spec.ts`. **One hand check, H1** (proposed; the user, Windows, Chrome, on the dev
server `pnpm --filter @moviemaker/playground dev`): open the playground, edit, wait past 5 s,
close the tab from the task manager (a real crash, not an unload), reopen: the recovery offer
appears; restore gives the edit. Recorded from the user's words (§7, *Traps*). It needs the
playground to show the offer, which its part of the plan (with the sessions) names.

**Who runs the gate.** Each session's sole implementer runs `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm test` over its own change; the verification session C11 runs
the whole gate once over the integrated change, `pnpm test:golden` included (headless, plus one
headed run), each reported with its command and output (`AGENTS.md`, *Definition of done*;
*F*). No other session runs `pnpm test:golden`.

### E. Lint and registration (LR) (finalised 2026-12-19 on the recorded answers)

Checked against the files at `e320c50` (2026-12-18); nothing is changed by this plan, each row
says what a session changes and the answer that approves it.

**Under the recorded answers** (Q5.1 (c), Q5.6 (d), Q5.9 (a), Q5.13 G51 (b), Q5.15 (a),
all answered 2026-12-19):

| File | Change | What | Approved by |
|---|---|---|---|
| `eslint.config.js` | none | `entryPoints['app-state']` stays `['@moviemaker/app-state']`; `allowedImports['app-state']` already lists exactly *C*'s DH1 set (`core`, `engine`, `engine/catalog`, `audio`, `media`, the `platform` root) and no third-party name; `packageTestEntryPoints['app-state']` already allows `@moviemaker/platform/testing` in its tests; `entryIsolation` has no `app-state` row and needs none (one entry point); the playground's groups (`source`, `unitTest`, `specs.golden`, `specs.platform`, `specs.media`, `configs`) are unchanged, an app being allowed every entry point (`everyEntryPoint`), `@moviemaker/app-state` included | — |
| `tools/lint/package-boundary.test.ts` | none | its hand-written `allowed` table (`'app-state': ['core', 'engine', 'engine/catalog', 'audio', 'media', 'platform']`) and `testOnly` list already match; the cases asserting every package, `app-state` included, rejects `react` in `src/x.ts`, `x.tsx`, `x.test.ts`, and `nested/x.ts` stay and pass | — |
| `tools/lint/workspace-configuration.test.ts` | none | its live checks hold: an app may declare any workspace package and is not required to (`everyWorkspaceNameAllowed`), so the playground declaring `@moviemaker/app-state` passes; `app-state`'s manifest already declares the five workspace packages its row allows | — |
| `tools/lint/eslint-config-files.test.ts` | none | no new `eslint.config.*`, no new generated folder | — |
| `packages/app-state/package.json` | none | its `dependencies` already declare `audio`, `core`, `engine`, `media`, and `platform`; `exports` stays `{ ".": "./src/index.ts" }` | — |
| `packages/app-state/tsconfig.json`, `tsconfig.test.json` | none | the references (`audio`, `core`, `engine`, `media`, `platform`) already cover DH1; the test config's `types: ["node"]` serves Node tests; no `jsx` needed (no `.tsx`) | — |
| `apps/playground/package.json` | **change** | `dependencies` gain `"@moviemaker/app-state": "workspace:*"` | **Q5.9 (a)** |
| `apps/playground/tsconfig.json` | **change** | `references` gain `{ "path": "../../packages/app-state" }` (`tsc -b` resolves a workspace import only through a reference, AGENTS.md *Definition of done* step 1); `tsconfig.test.json` and `tsconfig.node.json` none (the first references `./tsconfig.json`, the second covers only the configuration files) | **Q5.9 (a)** |
| `pnpm-lock.yaml` | **change** | the `apps/playground` importer gains `'@moviemaker/app-state'` as `link:../../packages/app-state`, written by `pnpm install`, nothing else | **Q5.9 (a)** |
| `packages/platform/package.json`, `packages/media/package.json` | none | G51 (b) changes a file inside `src/browser/` and G62 one inside `src/jobs/`; no new dependency or entry point | Q5.13, Q5.15 (no manifest change) |
| `packages/ui-kit/**` | none | not touched | — |
| root `tsconfig.json` | none | already references `packages/app-state` and its `tsconfig.test.json` | — |
| `vitest.config.ts` | none | `app-state` is already a Node project (`packages` list) | — |
| `pnpm-workspace.yaml` | none | `packages/*` covers it; `allowBuilds` stays empty | — |
| `apps/playground/vite.config.ts`, the Playwright configurations, CI | none | the new spec cases (*D*) sit in existing folders, which the projects pick up | — |

- **LR1** Under the recorded answers the stage changes three registration files, all for
  the playground (Q5.9 (a)), and no lint table or lint test. A session that finds it needs any
  other change in this table stops and reports (AGENTS.md *What to ask before doing*).
- **LR2** The first session that imports `@moviemaker/app-state` from the playground makes the
  three changes in one commit with `pnpm install`, and reports `git --no-pager diff --stat` of
  `pnpm-lock.yaml` (one importer's link, no package added).

The deltas this part listed under Q5.1 (a) or (b) and Q5.6 (a) to (c) are moot (both answered
otherwise on 2026-12-19) and are removed; the limit they found stays: `allowedImports` in
`eslint.config.js` is per package, not per entry point, so "React only under `src/react/`"
cannot be expressed today (found on 2026-12-18 while writing this part; the Phase 6 revisit of
Q5.6 needs it, §5).

### F. Sessions (finalised 2026-12-19 on the recorded answers)

As in Phase 4: one local commit per session (`Phase 5 stage 5.1 Cn: …`), never pushed by a
session; no rule tags in code comments; a long session commits what holds and reports; every
command from `/c/git/easy-movie-maker` in Git Bash. **Each session's checks** are `pnpm
typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test`, run by its sole implementer and
reported with what they printed; a session whose row names one spec may also run that spec alone
(`pnpm --filter @moviemaker/playground exec playwright test --project <p> <spec>`), which is a
smoke run and not the gate. `pnpm test:golden` runs only in **C11**, the verification owner, once
(headless) plus one headed run (*D*, *Browser checks*). Each session keeps its notes in
`C:/tmp/c51-cN-notes.md` (Git Bash `/c/tmp/c51-cN-notes.md`) and reports from them.

**Order (2026-12-19; amended 2026-12-21).** *B* is accepted and Q5.1 to Q5.26 are answered
(Q5.26 on 2026-12-21), so every session may start once the session before it in its chain is
committed:

- **Free to start now**, each sharing no file with any other session: **C6** (`media`'s job
  host disposes its caches; Q5.15 (a), G62), **C7** (the browser writer refuses without its
  lock; Q5.13 G51 (b)), and **C8** (the playground's engine worker orders the frame source;
  Q5.14 G41 (a)). They may run before, between, or beside C1 to C5, one Playwright smoke run
  at a time (port 4173).
- **The `app-state` chain**, one after the other: **C1 first**, then C2, C3, C4, and C5.
- **The playground chain**: C9 after C5; C10 after C9 and C6.
- **Then** C11 (the gate), R (the Reviewer), H1 (the user), and P (the Planner).

**Approved changes to the standing-rule files.** The Orchestrator's standing rules stop a run
that edits `eslint.config.js`, `tools/`, a `package.json`, a tsconfig, `pnpm-lock.yaml`, a
Playwright configuration, CI, or a `vite.config.ts` beyond what the user approved, or that
changes a package outside the plan. The user's answers of 2026-12-19 approve exactly these:

- the playground's `package.json` (`@moviemaker/app-state` as `workspace:*`), its
  `tsconfig.json` reference to `packages/app-state`, and the one `link:` entry `pnpm install`
  writes into `pnpm-lock.yaml` for the playground's importer: **Q5.9 (a)**, session **C9**
  (*E*, LR2);
- a change to `media`'s job host for G62 (`packages/media/src/jobs/host.ts` and its
  `protocol.test.ts`, no manifest change): **Q5.15 (a)**, session **C6**;
- a change to `@moviemaker/platform/browser`'s writer for G51 (b)
  (`packages/platform/src/browser/opfs-writer.ts` and `staged-locks.test.ts`, no interface
  change): **Q5.13**, session **C7**;
- the playground's engine worker start-up for G41 (`apps/playground/src/engine.worker.ts`,
  `media-source-open.ts`, and its test): **Q5.14 G41 (a)**, session **C8**.

Nothing else in `eslint.config.js`, `tools/`, a `package.json` other than the playground's, a
tsconfig other than the playground's `tsconfig.json`, the lockfile beyond that one link, a
Playwright configuration, CI, or a `vite.config.ts` is approved: a session that finds it needs
one stops and reports (LR1).

**Who runs what.** Each session's sole implementer runs `pnpm typecheck`, `pnpm lint`, `pnpm
format:check`, and `pnpm test` and reports them with what they printed; **C11** owns `pnpm
test:golden`, once headless plus one headed run. Every session commits separately and locally
(`Phase 5 stage 5.1 Cn: …`), never pushes, and writes its notes to `C:/tmp/c51-cN-notes.md`.

| Session | Goal | Files (create or change) | Checks | Needs | Parallel |
|---|---|---|---|---|---|
| C1 *(Done: `59d83a9`)* | The store: state, actions over `core`'s history, read-only refusals, selectors (*B1*; ST1 to ST11, RO1, RO2, RO5, RO6) | new `packages/app-state/src/store/state.ts`, `store.ts`, `selectors.ts`, `store.test.ts`, `selectors.test.ts`; `src/index.ts`, `src/index.test.ts` (*B1*'s names) | the four; about 60 new tests in `--project app-state` | *B1* (accepted); Q5.1 (c), Q5.6 (d), Q5.17 (a), Q5.18 (b) | beside C6, C7, C8 |
| C2 *(Done: `fb0c29b`; 67 new tests; `store.ts` unchanged, C1's setter sufficing; the port is `RecoveryCopyPort`, default `NO_RECOVERY_COPY`; WL1 on Save's path pinned by a storage test, Save opening no writer)* | The document controller: New, Open, Save, Save As, Close, dirty, one at a time, read-only refusals (*B2*; DC1 to DC11, RO3, RO5, WL1 for Save's path). The recovery copy's deletion (DC4, DC8) goes through an internal port that C3 fills; its tests are C3's | new `packages/app-state/src/document/controller.ts`, `controller.test.ts`; `src/store/store.ts` (the document setter only the controller calls, if C1 did not add it; *not needed: C1 added it*); `src/index.ts`, `src/index.test.ts` | the four; about 45 new tests | C1; *B2* (accepted); Q5.8 (a), Q5.12 (a), Q5.21 (a) (DC8's pending-offer case, Q5.23 (c), is C3's, with the offer) | beside C6, C7, C8 |
| C3 *(Done: `e461520`; 136 new tests; `index.ts` unchanged, the internal names staying out of the root; `SessionTimers` defined in `document/autosave.ts`)* | Autosave and recovery: the schedule over `SessionTimers`, the copy and its record, `recovery()`, `restore`, `discardRecovery` (AS1 to AS10, RC1 to RC9, RO4, WL1 for the copy's writer) | new `packages/app-state/src/document/autosave.ts`, `autosave.test.ts`, `recovery.ts`, `recovery.test.ts`; `src/document/controller.ts`, `controller.test.ts` (restore, discard, the deletion port); `src/index.ts`, `src/index.test.ts` | the four; about 45 new tests; fake timers local to the tests (*D*) | C2; Q5.3, Q5.11, Q5.13 (G50 (a)), Q5.22 to Q5.26 (answered) | beside C6, C7, C8 |
| C4 *(Done: `ce7e86a`; 38 new tests; `SessionTimers` re-exported from `document/autosave.ts`; the job seam an inert placeholder C5 replaces)* | The session's start-up and close: the sweep first, the capability slice, the recovery check last, idempotent `close`; the crash test and its companions (*B3* without the job seam; SU1 to SU5, DC11's session half, DH2, DH3) | new `packages/app-state/src/session/session.ts`, `session.test.ts`; `src/index.ts`, `src/index.test.ts` | the four; about 15 new tests; the first session to pin SU5's open point (what the store and controller answer after `close`) and say so | C3; *B3* (accepted); Q5.13 (sweep (b)), Q5.14 (G40 (a)) | beside C6, C7, C8 |
| C5 *(Done: `52940b0`; 97 new tests; `index.ts` unchanged, *B3*'s names coming through `session.ts`'s re-exports; the fake `JobWorker` plain data)* | The job worker seam and the feed path: `MediaJobs` (start through the factory, restarts, fingerprint records, refusals, `dispose` at close) and `reportFeedIssues` with reopen targets (JW1 to JW7, FI1 to FI5); the fake `JobWorker` chosen (plain data or the real host in process) and named in the report | new `packages/app-state/src/session/media-jobs.ts`, `media-jobs.test.ts`, `feed-issues.ts`, `feed-issues.test.ts`; `src/session/session.ts`, `session.test.ts` (wiring, SU1's "before the job worker"); `src/index.ts`, `src/index.test.ts` | the four; about 42 new tests | C4; Q5.15 (a), Q5.16 (b), Q5.20 (a) (JW5), Q5.17 (a) (the `job` and `feed` kinds) | beside C6, C7, C8 |
| C6 *(Done: `9253194`)* | `media`'s job host disposes its two caches on `dispose`, each writing its recency index (G62; JW6's `media` half) | `packages/media/src/jobs/host.ts`, `protocol.test.ts` (checked at `e320c50`: both caches already have an idempotent `dispose()` that writes the recency index, `cache.ts` and `prepared-audio-cache.ts`; `runJobHost`'s `dispose` branch only cancels live jobs, and `startMediaJobWorker` opens the caches on demand, so the change is in `host.ts` alone: dispose whichever cache was opened; the worker's own frame source is not part of G62 and the session reports whether it disposes it) | the four; `--project media`; 2 new tests | Q5.15 (a) (G62); free now | with any session but C10 (C10's `jobs.spec.ts` case relies on it) |
| C7 *(Done: `49cd648`; the code is `io-error`)* | `@moviemaker/platform/browser`'s writer refuses to write when its Web Lock request fails for a reason other than an abort, with an existing `PlatformFailureCode` named in the report (G51 (b); WL2); the prepared-audio reader unchanged (WL3) | `packages/platform/src/browser/opfs-writer.ts`, `staged-locks.test.ts` | the four; `--project platform`; 3 new tests | Q5.13 (G51 (b)); free now | with any session |
| C8 *(Done: `214b4fe`)* | The playground's engine worker orders the media frame source against the probe: created only after it, disposed at once when a `dispose` came first (G41) | `apps/playground/src/media-source-open.ts`, `media-source-open.test.ts` (the G41 Node test of *D*), `engine.worker.ts` | the four; `--project playground`; 4 new tests; `engine-worker.spec.ts` alone as a smoke run | Q5.14 (G41 (a)); free now | with any session (no shared file); its smoke run never at once with another spec run (port 4173, *G*) |
| C9 *(Done: `d468345`; 4 new tests net, `pnpm test` 9 745 in 124 files; new `recovery-panel.tsx` and a changed `main.tsx` beyond the files listed, `platform.ts` unchanged; LR2's lockfile diff one link)* | The playground uses `app-state` for its start-up: declares it, creates the session over the browser platform with `sweepStagedFiles`, a job worker factory (`media-jobs.worker.ts`, a second instance beside the hook's own client, *D*), and its composed profile; `globalThis.__moviemakerCapabilityProfile` goes (G40); shows the recovery offer with Restore and Discard, enough for H1 | `apps/playground/package.json`, `tsconfig.json`, `pnpm-lock.yaml` (*E*, LR2); new `apps/playground/src/app-session.ts`; `capability-profile.ts`, `capability-profile.test.ts`; `app.tsx`; `platform.ts` if the session's ports come from it; `tests/media/capabilities.spec.ts` (reads the profile through the playground's hook over the store) | the four; `--project playground`; `capabilities.spec.ts` alone as a smoke run; `git --no-pager diff --stat` of the lockfile (LR2) | C5; Q5.9 (a), Q5.14 (G40 (a)) | beside C8 (no shared file), the smoke runs one at a time (port 4173) |
| C10 *(Done: `e8ede8a`, `a649f56`; 21 new unit tests, `pnpm test` 9 766 in 124 files; `jobs.spec.ts` 52 and `mix-preview.spec.ts` 11 passed alone; no file outside `apps/playground`)* | The playground's asset locations under the running system's `AssetPlatform` key (found in this run: `media-plan.ts` writes `locations: { windows: location }`; `decode-benchmark-play.ts` does too and, being the benchmark's, stays); the feeding worker's host registered as a reopen target; the two new spec cases (G62 in `jobs.spec.ts`; the not-prepared tone in `mix-preview.spec.ts`) | `apps/playground/src/media-plan.ts`, `media-plan.test.ts`, `app-session.ts`, `mix-preview-check.ts`; `tests/media/jobs.spec.ts`, `tests/media/mix-preview.spec.ts` | the four; `--project playground`; the two specs alone as smoke runs | C9, C6; Q5.7 (a), Q5.16 (b) | none (playground files shared with C9) |
| C11 | **The gate** over the integrated change: AGENTS.md *Definition of done* steps 1 to 5 (step 4 triggered by C6 and C7, *D*) | none, unless a failure needs a fix, which goes back to the session that owns the file | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:golden` headless once and the headed run (*Environment*'s command), each with what it printed and its counts (about 220 new unit tests, about 291 browser tests, 2 skipped; estimates); a failure under load is re-run and both runs reported, never loosened | C1 to C10 | none |
| R | The Reviewer: a fresh clone of C11's head | — | `pnpm install` and the gate headless; *C*'s rules by reading against the code; mutations, each killed or explained, at least: undo through the store not `core`'s; a transient revision saved or autosaved; autosave during a gesture; the copy deleted on restore (RC4); the copy kept after Save; a read-only document autosaved; the sweep after the job worker; a fourth restart; an unrecorded fingerprint submitted; `reopen` on a failed job; a writer left open on a failure; the writer writing unlocked after a refused lock; *(added 2026-12-21, from C3's record; not tested by any session)* a test of the stale-record window: an earlier deletion of the recovery record failed (a diagnostic), then a crash between writing the new copy and its record, so the copy is offered with the previous document's `file`, and a restore onto it followed by Save would overwrite that file (*K*, after C4) | C11 | none |
| H1 | The user, by hand (*D*): Windows, Chrome, the dev server; edit, wait past 5 s, kill the tab from Chrome's task manager, reopen: the offer appears and Restore gives the edit *(2026-12-21, after C9: in the playground's "Document" section, New document, then Edit document (the first photo clip 1 s longer); after the reopen, Restore in the "Restore dialog" section; "Document", "New document", and "Edit document" are not vocabulary names, *K*)* | — | — | C11, R | none |
| P | The Planner: every exit criterion checked on disk; *Result*, §2, §6; the documents the stage made stale (architecture §2, §3, §4, §6, §9, §12, §13.1, §14.1; the glossary; the test instructions' `app-state` section; specification §1 drafted for the user, Q5.19; AGENTS.md *Current phase* and *Definition of done* counts; the roadmap) | this document; the files named | — (no build) | R, H1 | none |

**C11 owns the stage's definition-of-done gate**; R re-runs it in a fresh clone; H1 is the
user's; P runs no build. The sessions C1 to C5 are sequential (each builds on the last and all
change `packages/app-state/src/index.ts` and `index.test.ts`); C9 and C10 are sequential
(playground files); C6, C7, and C8 may run beside any of them.

### G. Shared files (hotspots) (finalised 2026-12-19 on the recorded answers)

Sessions that share a file run one after the other, never at once; so do sessions that run a
Playwright spec, because `vite preview` holds port 4173 with `--strictPort` (AGENTS.md
*Environment*).

| File or area | Sessions |
|---|---|
| `packages/app-state/src/index.ts`, `index.test.ts` | C1, C2, C3, C4, C5, in that order |
| `packages/app-state/src/store/store.ts` | C1, then C2 (the document setter, if C1 did not add it) |
| `packages/app-state/src/document/controller.ts`, `controller.test.ts` | C2, then C3 |
| `packages/app-state/src/session/session.ts`, `session.test.ts` | C4, then C5 |
| `eslint.config.js`, `tools/lint/**` | none (*E*; Q5.1 (c), Q5.6 (d)) |
| `packages/app-state/package.json` | none |
| `apps/playground/package.json`, `apps/playground/tsconfig.json`, `pnpm-lock.yaml` | C9 only (Q5.9 (a)) |
| the `platform` adapter interface files (`packages/platform/src/*.ts` outside `browser/` and `testing/`) | none (Q5.8 (a)) |
| `packages/platform/src/browser/opfs-writer.ts`, `staged-locks.test.ts` | C7 only |
| `packages/media/src/jobs/host.ts`, `protocol.test.ts` | C6 only |
| `apps/playground/src/engine.worker.ts`, `media-source-open.ts`, `media-source-open.test.ts` | C8 only |
| `apps/playground/src/app-session.ts` | C9, then C10 |
| `apps/playground/src/app.tsx`, `capability-profile.ts`, `capability-profile.test.ts`, `platform.ts`, `tests/media/capabilities.spec.ts` | C9 only |
| `apps/playground/src/media-plan.ts`, `media-plan.test.ts`, `mix-preview-check.ts`, `tests/media/jobs.spec.ts`, `tests/media/mix-preview.spec.ts` | C10 only |
| port 4173 (any spec run) | C8, C9, C10, C11, R: never two at once |
| the architecture, the glossary, the specification, the test instructions, AGENTS.md, the roadmap, this document | P only (the Planner); no session edits them |

### H. Exit criteria added by the plan (finalised 2026-12-19 on the recorded answers)

Added to stage 5.1's own, each testable, with its test or check from *D*:

- Every rule of *C* is pinned by the test named in *D*'s mapping, and R's mutations (*F*) are
  killed or each explained.
- `@moviemaker/app-state`'s root exports exactly *B*'s names and `PACKAGE_NAME`
  (`index.test.ts`).
- `app-state` imports no third-party package (DH1: `pnpm lint`, the existing row) and reads no
  DOM global (DH2: every `app-state` test in Vitest's Node environment).
- The registration changes are exactly *E*'s rows for the answers taken (LR1); the lockfile's
  diff is one importer's link (LR2, C9's report). *(2026-12-21: met by C9, `d468345`, read in
  its commit: the playground's `package.json`, `tsconfig.json`, and three lockfile lines, one
  `link:`; no other registration file.)*
- A discarding restore keeps the recovery copy and a successful Save deletes it (RC4, RC5:
  `controller.test.ts`, `recovery.test.ts`); the crash test and its five companions pass
  (`session.test.ts`).
- A browser writer whose Web Lock request is refused writes nothing and answers a failure
  (WL2: `staged-locks.test.ts`, 3 cases; G51 (b)); the prepared-audio reader's tests and
  `staged-sweep.test.ts` pass unchanged (WL3, WL4).
- `media`'s job worker writes both caches' recency indexes on `dispose` (G62:
  `protocol.test.ts`, 2 cases; one `jobs.spec.ts` case in Chrome). *(2026-12-21: the Chrome
  case added by C10, `e8ede8a`, "disposing the job worker writes the recency index of both
  caches, thumbnail and prepared audio, which were not on disk before"; its smoke run passed;
  the gate is C11's.)*
- The playground's engine worker leaves no media frame source alive after a `dispose` that came
  before the probe (G41: `media-source-open.test.ts`, 4 cases).
- `globalThis.__moviemakerCapabilityProfile` appears nowhere in `apps/playground` (checked at
  step P by search) and the profile reaches the store (G40: `capability-profile.test.ts`,
  `capabilities.spec.ts`). *(2026-12-21: met by C9, `d468345`: the search prints nothing at
  that commit; the store half in `app-session.test.ts` and `capabilities.spec.ts`, its smoke
  run 18 passed; step P searches again.)*
- An asset the playground stores has its `opfs:media/…` location under the running system's
  `AssetPlatform` key (Q5.7 (a): `media-plan.test.ts`). *(2026-12-21: met by C10, `e8ede8a`
  and `a649f56`: `media-plan.test.ts` and `app-session.test.ts`; the key is
  `RUNNING_ASSET_PLATFORM`, *K* item 7.)*
- A tone not yet prepared plays as silence with its issue and is heard after the session's
  `prepared-audio` job and `reopen` (Q5.16 (b); `mix-preview.spec.ts`, 1 case). *(2026-12-21:
  met by C10, `e8ede8a`, in a smoke run, one case per transport (2): "a tone not yet prepared
  is reported by the host, shown by the session as a feed diagnostic, prepared by its job, and
  the reopened host delivers the tone"; Chrome is muted, so "heard" is the tap's samples
  matching the mixer's; the gate is C11's.)*
- C11's expected browser listing, computed from the specs as built at `a649f56`: 292 (90 + 22
  + 180), 290 passed and 2 skipped, an expectation for `playwright test --list` to confirm.
  *(Added 2026-12-21.)*
- C11's gate passes: `pnpm test:golden` headless once and headed once, about 291 listed and 2
  skipped (estimate), with the counts reported; R's fresh clone passes headless.
- H1 is done by the user on Windows in Chrome and recorded from the user's words.

**Wording changes (proposed here on 2026-12-18; applied 2026-12-19 on the answers).**

- *Stage 5.1's Outcome* is reworded on Q5.6 (d), with Q5.14 (a), Q5.15 (a), and Q5.18 (b):
  no React hook in `app-state`, each app writing its own over `getState` and `subscribe`; the
  capability profile in the store; `MediaAccess` among the ports; the session's start-up order.
  The old text is kept in a dated note after the new one (§3, stage 5.1).
- *The 2026-12-16 criterion (the preview host's creation)* moved, its text unchanged, to
  [stage 5.2](phase-5-playback-and-export.md#52-playback-controller)'s exit criteria under a lead naming the move (Q5.16
  (b)); stage 5.1 keeps a replacement line dated 2026-12-19 that says what of it stays here (a
  feed's issues as diagnostics and `reopen` on each registered target, FI1 to FI5). The
  2026-12-10 criterion stays in 5.1 unchanged.

### I. Edge cases and known limits (finalised 2026-12-19 on the recorded answers)

Each item names the rule or question that covers it. The five rule additions this part first
proposed are now rules of *C* (DC11, AS10, RC8, RC9, FI5), and its four behaviour choices for
the user are §5's Q5.22 to Q5.25 (both 2026-12-18).

- **A crash during Save.** The browser `ProjectFiles.write` writes a staged file under `.tmp/`
  and moves it over the old one; a crash before the move leaves the old file whole (DC5) and a
  staged file whose Web Lock died with the page, which the next start-up's sweep removes before
  any writer opens (SU1, G1; Q5.13 sweep (b)). The unsaved changes survive in the recovery copy
  as of its last autosave (AS1, AS2). Electron's leftover temporary files are Phase 6's adapter.
- **A crash during an autosave.** The copy's `AppStore.create` writer is atomic in the same way:
  the previous copy stays (RC7) and the staged file is swept (SU1). Staged files live in `.tmp/`,
  not in the area `list()` reads (checked at `e320c50`, `platform/src/browser/app-paths.ts`), so
  the recovery check (SU4) never sees one. Changes since the last autosave are lost: at most
  60 s, or 5 s after a command (Q5.3). *(2026-12-22, as built by remediation 1, `d1bc95e`:
  when the record may name another file it is removed first (RC10), so a crash during that
  autosave leaves the previous copy without a record, offered with `file` undefined; see RC7's
  note.)*
- **A recovery copy whose saved file was moved or deleted.** The offer carries the record's
  `file` as written (RC3); 5.1 does not check that it still exists. A restore opens the copy
  with that `file` (RC4); a Save that fails leaves everything as it was, the copy included (DC5,
  RC5), and Save As is the way out. Whether the browser's `write` to a vanished `projects/` name
  recreates it or fails is not checked (*K*). **RC8 (C3):** a restore whose record names no
  file `ProjectFiles.list()` answers opens with `file` undefined, so Save becomes Save As.
- **Two tabs or windows.** Same-origin tabs share OPFS and so the one recovery copy (RC1: one per
  app, not per document or session). Each tab's start-up sweeps (another tab's live staged files
  are kept: their locks are held) and may offer the same copy; each tab's autosave replaces the
  other's copy (last write wins), and one tab's Save or discarding Close deletes the copy holding
  the other tab's changes, which is rewritten only at that tab's next change (AS3). Two tabs on
  one saved file both write it; the last Save wins, with no conflict check (`ProjectFiles` has
  none). The caches are shared as Phases 3 and 4 left them (a Web Lock per file being read or
  written). **Known limit of 5.1**, as Electron (Phase 6) is to run one window (Q5.22 (a),
  answered 2026-12-19; revisited in Phase 6).
- **A recovery offer left unanswered.** The copy stays until restore or `discardRecovery`
  (RC5), but RC1's single copy is replaced by the next autosave of any other document the user
  creates or opens and edits. **Q5.23 (c)** (answered 2026-12-19): New and Open answer
  `unsaved-changes` while an offer is pending, so that losing the copy is always the user's
  choice through the UI's prompt (DC8).
- **A gesture open at Close or at the session's close.** A gesture's transient revision is not
  history (ST4), not dirty (DC7), and never saved or autosaved (DC4, AS7): Close loses it
  without a prompt. **DC11 (C2, the session's half C4):** Close and the session's `close` call
  `cancelGesture` first, so the store never holds a gesture without a document; the session's
  `close` leaves the last copy as it was (RC2).
- **Undo after Save.** Undo makes the document dirty (DC7, by identity) and schedules a copy
  (AS2); Redo back to the saved revision makes it clean again, but RC5 deletes the copy only on
  Save, Save As, or a discard, so a copy of the undone state would outlive the change (RC2's
  "existence is newer" no longer holds). **RC9 (C3; Q5.11 (a)):** becoming clean by undo
  or redo deletes the copy, as RC5; a pending autosave is dropped (AS3).
- **A read-only project with an existing recovery copy.** Opening a read-only project writes no
  copy (RO4, RC6), so a pending copy stays (RC1). If the copy's record names the file that is now
  newer, a restore opens the version-1 copy as an editable document with that `file`, and a Save
  would replace the newer file, which ADR-0010 means never to happen. **Q5.24 (b)** (answered
  2026-12-19): a restore drops `file` when the record's file now opens read-only, so the
  user must Save As (RC4, RC8).
- **An unreadable or newer-schema recovery copy.** A copy `core` refuses is offered with
  `restorable: false`, for discarding only (RC3, *B2*'s `RecoveryOffer`). A copy written by a
  newer app (the user then installed an older one) parses as read-only, which *B* does not
  cover. **Q5.25 (b)** (answered 2026-12-19): restore opens it read-only and keeps the copy,
  which loses nothing (RC4). Whether the offer says so before the restore is **Q5.26** (§5),
  open; recommended (b), an optional `readOnly` on `RecoveryOffer` (RC3).
- **A write refused for space** (`no-space`). Save and Save As change nothing (DC5) and answer
  `platform`; an autosave is one `autosave-failed` diagnostic, replaced at each retry rather
  than added (ST9), the previous copy kept (RC7) and the staged file aborted (WL1), so a full
  store holds no extra quota. Tested with `createMemoryFiles`' `refuseNextWrite` (*D*).
  *(2026-12-22, as built by remediation 1, `d1bc95e`: when the record was removed before the
  copy (RC10) and the copy's write is then refused, the previous copy stays without its record
  (offered with `file` undefined); when the record's write is refused, the new copy stays
  without one, and the next successful write links its own file.)*
- **The job worker dying during a burst of jobs.** Every live job is resubmitted once (JW2),
  however many; a file that crashes the worker each time costs one restart per death, so two such
  files can use the three restarts and stop the worker for the session (one `job-worker-stopped`
  diagnostic; reloading the app starts afresh). Known limit; no blocklist in 5.1.
- **Assets with no audio.** A photo has no sound in the plan, so no feed asks for it. A video
  with no audio track is probed `audio: 'none'`; if a feed still reports `not-prepared` for it,
  FI2 submits one job, which answers `audio: 'none'`, and FI2's "done this session" stops a
  second. **FI5 (C5):** a job done with `audio: 'none'` dismisses that diagnostic too (FI3
  dismisses on `'prepared'`). *(As built in C5, `52940b0`: one job is submitted for such a
  video and answers `none`, the diagnostic is dismissed, no target is called, and a second
  report submits nothing; `media-jobs.test.ts` and `feed-issues.test.ts`.)* Whether the
  compiler gives such a video an audio item is not checked (*K*).
- **A clock that moves backwards or jumps.** The offer compares no times (RC2: existence is
  "newer"), so a system clock change cannot hide or invent an offer. **AS10 (C3):** every
  autosave wait is a `SessionTimers` delay, never a difference of `now()` readings; `now()` only
  stamps; a test moves the injected clock backwards and checks AS1 and AS2 still fire.
- **The fake timers' limits.** `advance(ms)` runs due callbacks in order, synchronously; the
  platform fakes answer through promises, so a test awaits pending microtasks after each advance
  (*D*'s `pause`). The fakes model neither Chrome's throttling of timers in a hidden tab (the 5 s
  wait may become a minute or more; a frozen or discarded tab writes nothing) nor a page closing
  mid-write. Those are hand checks (H1 covers a killed tab) or known limits.
- **Plan-marked limits.** G62's `dispose` is best effort: a closing page may end the worker
  before the recency index is written (JW6, Q5.15). No playhead or playing state in the store
  (ST10, Q5.18 (b)): stage 5.2. No React hooks in `app-state` (Q5.6 (d)): each app writes its
  own over `subscribe` and `getState`. G49 (b): `.crswap` files left alone (WL4). WL3: the
  prepared-audio reader still reads unlocked when its lock request fails (Phase 4 Q4.14 (a)).
  Where Web Locks are missing the sweep answers `unsupported` and writers write as today (WL2).
  Q5.7 (a): a browser location under a system's key is found missing by a desktop app and
  relinked by fingerprint (ADR-0005). Q5.20 (a): one background probe, reading the whole file
  for `fp1`, per asset per open. SU5: what the store and controller answer after `close` is
  pinned by C4 (*C*, SU5's note: `ce7e86a`).

### J. Not in this stage (finalised 2026-12-19 on the recorded answers)

- **The playback controller** (play, pause, seek, scrub, latest-request-wins), the **playhead
  and playing state** (Q5.18 (b)), compiling the edit plan per revision, bounded frame requests
  (Phase 3 G46), `setPlan`, and the preview clock's use: [stage 5.2](phase-5-playback-and-export.md#52-playback-controller).
- **The preview host's creation**, its `AudioContext`, resume, and recovery from a `failure`:
  stage 5.2 (Q5.16 (b); the 2026-12-16 criterion moved there on 2026-12-19, *H*).
- **Export:** the export controller, its worker and writers (G50 for export), one export at a
  time (Phase 3 G2), `KeepAwake` (G12), and a fill's issue during export: stage 5.3. The export
  presets, the smoke tests and their command, export waiting for prepared audio, and a re-probe
  of the capability profile (G37, G43): stage 5.4.
- **Presets:** no preset is added or changed (*A*).
- **UI:** the unsaved-changes and restore prompts, notice wording and durations, where notices
  and diagnostics show (Q5.17 (a)), and the apps' React hooks over the store (Q5.6 (d)):
  [Phase 6](phase-6-desktop-shell.md) and [Phase 9](phase-9-android-app.md). The playground's
  recovery offer (C9) is a test surface, not the product's UI.
- **Electron:** its adapters, IPC channels, shell, its one-window rule, and its own staged-file
  clean-up: Phase 6. No IPC channel is added here.
- **Android:** the Capacitor adapters, storage, and any permission: Phase 9; Phase 7 continues
  alongside.
- **The specification's text on autosave and restore:** the Planner drafts it from the
  answers, for the user's approval, by step P (Q5.19 (a)); nothing in this stage's sessions
  edits the specification.
- **The new-project defaults** (canvas aspect, background, music track, ducking) and a shared
  `createEmptyProject`: Phase 6 once the specification names them (Q5.21 (a)); in 5.1 the app
  passes the project.
- **Relinking** a missing or changed asset by fingerprint (ADR-0005), and the photo decode cap:
  [Phase 8](phase-8-feature-widening.md). Device memory and `fp1` timing on phones:
  Phase 9 stage 9.5.
- **Schema version 2** or any `.mmproj` or `.mmpack` change (Q5.7 (a)); a new adapter interface
  or entry point (Q5.8 (a), Q5.6 (d)); an ADR (Q5.10 (a)).
- **The decode benchmark's locations** (`decode-benchmark-play.ts` keeps its `windows` key, *F*
  C10) and Phase 7's prototypes.

### K. Not checked, and conflicts between documents and code (finalised 2026-12-19 on the recorded answers)

**Not checked** (gathered from *B*, *D*, *E*, *I*, and §5's *Options*; one list), each with how
it is settled:

1. A `Worker` assignable to `JobWorker`, and the global timers to `SessionTimers` (*B*): the
   first typecheck of C3 (timers) and C5 (worker); a mismatch is a *B* change, for the user.
2. The thumbnail job's rotation for a photo (*B*): C5 reads `media`'s thumbnail job and pins it
   in `media-jobs.test.ts`.
3. Whether a closing page lets the job worker write its recency index (G62; *B*, Q5.15): not
   checkable in Node or by Playwright's page close; a known limit (best effort, *I*), unless
   the user wants a hand check.
4. pnpm 12 and Zustand's optional peers (*E*): moot (Q5.1 (c), no Zustand).
5. The `PlatformFailureCode` WL2 answers (*E*): C7 names it in its report; no interface change.
   *(Settled 2026-12-21 by C7, `49cd648`: `io-error`.)*
6. Whether `app.tsx` shows the recovery offer without a new component file, and whether
   `platform.ts` supplies the session's ports (*E*): C9; a new file joins *G*'s C9 row.
7. How the playground learns the running system for Q5.7 (a) (§5 *Options*): C10 names it in
   its report.
8. The test hook through which `capabilities.spec.ts` reads the store (§5, Q5.14): C9 names it.
9. Whether `ui-kit` may import `app-state` (§5, Q5.6 (c)): moot (Q5.6 (d)).
10. How Chrome names and reclaims `.crswap` files (§5, Q5.13 G49): moot (G49 (b), left alone).
11. How long `fp1` takes on a large video (§5, Q5.20): Phase 9 stage 9.5's device run, or a
    headed measurement if the user asks before.
12. Whether the browser `ProjectFiles.write` to a `projects/` name whose file was deleted
    recreates or fails (*I*): C2, from the browser implementation and the contract suite.
13. Whether the compiler gives a video with no audio track an audio item a feed would ask for
    (*I*): C5 (or stage 5.2) from `core`'s compiler tests.
14. Chrome's timer throttling in a hidden tab against the 5 s autosave wait (*I*): a hand check
    for the user, or a known limit (H1 covers a killed tab, not a hidden one).
15. Every test count (*D*, *F*, *H*): estimates; C11 reports the real ones.
16. Whether the recovery offer says, before a restore, that a newer-schema copy will open
    read-only (2026-12-19, from Q5.25 (b)'s "may gain"): *B2*'s `RecoveryOffer`, accepted as
    written, has no such field, and adding one is an interface change beyond *B*. Put to the
    user as **Q5.26** (§5; options (a) no field, (b) `readOnly?: ReadOnlyReason`; recommended
    (b)); it blocks session C3 only. *B* is unchanged until it is answered.
17. *(Added 2026-12-22, R's part B note.)* A newer-schema copy restored read-only (Q5.25 (b))
    is kept, but New followed by an edit replaces it 5 s later with no prompt (Q5.23 (c)'s
    refusal holds only while the offer is pending, and a restore clears it). Within Q5.25
    (b)'s letter, against Q5.23 (c)'s aim that losing the copy is the user's choice: **for the
    user**, to answer before stage 5.2's plan or to carry as a known limit (proposed: a known
    limit of 5.1, revisited with Phase 6's Restore dialog).
    *(Decided 2026-12-22 by the user, as proposed: a **known limit of 5.1**, revisited with
    the Restore dialog in [Phase 6](phase-6-desktop-shell.md) stage 6.3, the skeleton UI.)*
18. *(Added 2026-12-22, the user's note at H1.)* In the playground, the Edit document button is
    disabled on first opening the tab until New document is clicked: the session starts with
    no document open (SU4's promise resolves with none) and Edit needs one. As built, not a
    defect; what the app shows at start-up (an empty project, the last one, a start screen) is
    for the Designer and for stage 5.2's and Phase 6's UIs to decide.

Settled in this plan, no longer open: `media`'s client settles live jobs `worker-failed` on the
port's `error` (*D*); the import code's test is `apps/playground/src/media-plan.test.ts`
(exists at `e320c50`; *D*, *F* C10); the G41 test is `media-source-open.test.ts` (exists;
*F* C8); staged files are not in an area's `list()` (*I*).

Settled by the sessions of 2026-12-21 (C6, C7, C8, C1), checked in their commits: item 5,
`io-error` (C7, `49cd648`); whether C6 disposes the job worker's own frame source (*F*'s C6
row): it does not (`startMediaJobWorker`'s one-decoder source, made for the first thumbnail,
is left to the worker's end; `9253194`); item 3 stays a known limit, C6's disposal being best
effort, so a page closing first can still lose the index write. Still open: item 1 (a
`Worker` fitting `JobWorker` is C5's, the timers C3's; C1 needed neither) and item 2 (the
thumbnail job's rotation, C5's).

Item 12 after C2 (`fb0c29b`): C2's tests run over the memory fake and did not check it. The
Planner's reading of `packages/platform/src/browser/project-files.ts` at `8ac1f64`: `write`
checks no existence and writes through `createOpfsWriter`, which stages a file and moves it
under the name, so a deleted `projects/` name is recreated. Read, not tested; R may pin it.

After C3 (`e461520`): item 16 is settled, `RecoveryOffer.readOnly` being set from the copy's
parse by `createRecoveryCopy`'s `find()` (Q5.26 (b)). Item 1's timers half is **not**
settled: C3 defines `SessionTimers` (`now()`, `setTimeout`, `clearTimeout` with an `unknown`
handle) but no code assigns the global timers to it, so the first typecheck that does is C4's
(the session's default timers); the worker half stays C5's. Item 14 stays open.

After C4 (`ce7e86a`): item 1's timers half is settled: `startAppSession`'s default timers
assign `() => Date.now()`, the global `setTimeout`, and `clearTimeout` (its `unknown` handle
cast to `ReturnType<typeof setTimeout>`) to `SessionTimers`, and C4's typecheck passed, with no
*B* change; the worker half (a `Worker` fitting `JobWorker`) stays C5's, `startJobWorker`
being accepted and never called in C4. *C*'s sweep order is settled as built (SU1, SU4): the
profile's handlers attach first, then the sweep runs before the controller exists (creating
the controller's recovery copy is what first uses `appPaths.store('recovery')`), then the
controller, the job seam, and the recovery check last. SU5's open point is pinned (*C*, SU5's
note). Still open after C4: item 1's worker half and item 2 (C5's), items 3, 11, and 14 (known
limits or hand checks), item 13 (C5 or stage 5.2), and item 15 (C11).

After C5 (`52940b0`): item 2 is settled: the session gives a photo's thumbnail job rotation
0 and no time, even when a time is asked for, pinned in `media-jobs.test.ts`; a video's
rotation comes from the first probe recorded for its fingerprint. Item 1's worker half is
**not** settled by a typecheck: `app-state` declares `JobWorker` as a `JobPort` with
`terminate()` (`index.test.ts` checks that much) but no code assigns a `Worker` to it, so the
first typecheck that does is C9's (the playground's job worker factory). Item 13 stays open:
C5 did not read `core`'s compiler; its no-audio handling is FI5's (*I*) whatever the compiler
asks. Still open after C5: item 1's worker half (C9), items 3, 11, and 14 (known limits or
hand checks), item 13 (stage 5.2), and item 15 (C11).

After C9 (`d468345`): item 1's worker half is settled: the playground's `startJobWorker`
returns `new Worker(new URL('./media-jobs.worker.ts', import.meta.url), { type: 'module' })`
as a `JobWorker`, and the playground's typecheck compiled it, with no *B* change; item 1 is
closed. Item 6 is settled: `app.tsx` needed a new component, `recovery-panel.tsx` (a file
*G*'s C9 row did not name, with `main.tsx`, which installs the hook), and `platform.ts`
supplied the ports unchanged (`createBrowserPlatform()`'s `projectFiles`, `appPaths`, and
`mediaAccess`). Item 8 is settled: the hook is
`globalThis.moviemakerPlayground.appSession.capabilities()`, reading the store's capability
slice. Item 7 stays C10's: C9 hard-codes `ASSET_PLATFORM = 'windows'`, the key
`media-plan.ts` writes under. Still open after C9: items 3, 11, and 14 (known limits or hand
checks), item 7 (C10), item 13 (stage 5.2), and item 15 (C11).

After C10 (`e8ede8a`, `a649f56`): item 7 is settled, as built: `media-plan.ts`'s
`assetPlatformOf(hints)` takes the first non-empty of `userAgentData.platform`, `platform`, and
`userAgent`, lower-cased; `android` before Linux (an Android user agent names Linux), `mac` or
`darwin` to `macos` before `win` (`darwin` holds `win`), `win` to `windows`, and anything else,
or no hint, `linux`. `RUNNING_ASSET_PLATFORM` applies it to `navigator` when there is one, else
to `{}` (so `linux`), once, when the module loads; `app-session.ts`'s `ASSET_PLATFORM` is it.
Q5.7 (a) holds as built (no schema change). Still open after C10: items 3, 11, and 14 (known
limits or hand checks), item 13 (stage 5.2), and item 15 (C11).

After C11, R, and H1 (2026-12-22): item 15 is settled by C11's real counts (*Result*); item 12
stays read, not tested (R did not pin it). Still open at the stage's end: items 3, 11, and 14
(known limits or hand checks; 14 is stage 5.2's hidden-tab check), item 13 (stage 5.2), item
17 (the user's), and item 18 (the Designer's and Phase 6's).

**Added after C4 for R, not tested** (from C3's record): if an earlier deletion of the
recovery record failed (a `recovery-copy-delete-failed` diagnostic) and the app then crashes
between writing a new copy and its record, the stale record names the previous document's
file, so the new copy is offered with that `file`; a restore keeps it when it opens editable,
and a Save then overwrites that file with the other document's content. No session tests this;
*F*'s R row asks R to test it and, if it holds, to report it as a defect for the user.
*(2026-12-22: resolved and tested. R's part B confirmed it, a blocking finding (also through
`session.close()` aborting the record's write); remediation 1, `d1bc95e`, removes such a record
before the copy (RC10), with 17 tests in `recovery.test.ts`, two of them this scenario's two
routes through restore and Save; R's re-review found it resolved.)*

**Conflicts** (each quoted; none resolved here; the user decides, or the owner fixes the
document once the answer is known):

- *Specification §1 versus ADR-0010 on Save As of a read-only project.* Specification §1:
  "**Save As** writes a separate editable project under a different name or location", and "It
  can still be played and exported, but it cannot be edited or saved." ADR-0010: "The app
  disables editing and saving and explains why … `serializeProject` refuses any project whose
  `schemaVersion` is not the app's own, so a lenient read is never written back." The plan
  follows the ADR and the stage's criterion (RO3: Save As refused). *(2026-12-19: Q5.12 (a)
  answered so; the specification's sentence is for the Planner to draft a correction to, for
  the user, at step P.)*
- *Architecture §9 versus G40.* §9, *Capabilities*: "no profile type exists below the app: the
  playground composes it itself, and the desktop and mobile apps through `app-state`". Stage
  5.1's 2026-12-09 criterion: "this stage, which moves the composed capability profile into
  `app-state`". *B* keeps the profile's type generic in `app-state` (Q5.14 (a), answered
  2026-12-19; architecture §9 is the Planner's to amend at step P).
- *The UI vocabulary versus the playground's recovery panel* (added 2026-12-21, C9,
  `d468345`). The vocabulary names the **Restore dialog** ("offers to restore unsaved work at
  startup when the recovery copy is newer") and the **New project button**; the playground's
  `recovery-panel.tsx` labels a section "Restore dialog" (a vocabulary name) and also a
  section "Document" and the buttons "New document" and "Edit document", which are not
  vocabulary names. Its comment marks it a test surface, "not the product's Restore dialog"
  (*J*). R and the user at H1 meet these names; a rename or a vocabulary entry is the
  Designer's to decide, not a session's.
- *Architecture §2 versus Q5.1 (c).* §2: "Framework-agnostic store (for example Zustand) with
  immutable updates (for example Immer)". Q5.1's recommendation: "A hand-written store in
  Zustand's style … no Immer." *(2026-12-19: Q5.1 (c) answered; architecture §2 is the
  Planner's to amend at step P.)*
- *Stage 5.1's Outcome and architecture §14.1 versus Q5.6 (d).* Outcome: "with React hooks for
  the apps"; §14.1: "Both apps use them through React hooks." Q5.6 (d): "No React in
  `app-state`: the store exposes `getState` and `subscribe`; each app writes its few hooks".
  *(2026-12-19: Q5.6 (d) answered; the Outcome reworded, *H*; architecture §14.1 is the
  Planner's to amend at step P.)*
- *Stage 5.1's sweep criterion and architecture §13.1 versus B.* The criterion: "the document
  controller's start-up runs Phase 3 stage 3.5's sweep"; §13.1: "The app's start-up runs it."
  *B*: the session (`startAppSession`) runs the sweep the app passes (Q5.13 sweep (b)), not the
  controller.
- *"The playground's import code" versus the code.* *B* and §5 Q5.7 speak of the app's import
  code; the playground has none: its fixture plan, `apps/playground/src/media-plan.ts`, writes
  `locations: { windows: location }` (line 74 at `e320c50`), and *F*'s C10 changes that file.
  *(Settled 2026-12-21 by C10, `e8ede8a`: it writes and reads under `RUNNING_ASSET_PLATFORM`;
  only `decode-benchmark-play.ts`, the benchmark's, keeps `windows`.)*
- *The name `AppStore`.* `@moviemaker/platform`'s root exports `AppStore` (an `AppPaths`
  storage area, `platform/src/app-paths.ts`); stage 5.1's Outcome calls `app-state`'s part "a
  framework-agnostic store". *B* names it `AppStateStore` to avoid the clash.
- *§7 of this document versus E.* §7, *What Phases 1 to 4 give*: "declaring it is a manifest,
  tsconfig, lockfile, and `eslint.config.js` change". *E* (checked at `e320c50`): under the
  recommended answers `eslint.config.js` needs no change, an app being allowed every entry
  point (`everyEntryPoint`), `@moviemaker/app-state` included (*E*, LR1). The bullet is history
  of 2026-12-18 and left as written; *E* is the plan.
- *The 2026-12-16 criterion versus Q5.16 (b).* The criterion: "the app creates the preview
  host as the playground does"; Q5.16 (b) moves the host's creation to stage 5.2. *(Settled
  2026-12-19: Q5.16 (b) answered and the criterion moved, *H*.)*
