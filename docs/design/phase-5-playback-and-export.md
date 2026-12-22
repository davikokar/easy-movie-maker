# Phase 5 — Playback and Export

**Status:** In progress (stage 5.1: Complete 2026-12-22, on the user's report that CI's run of the pushed head `6f2873a` was green; next, stage 5.2's plan) · Part of the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Build `packages/app-state`: the store, the document lifecycle (save, open, autosave), the playback
controller, and the export controller. At the end, the playground plays the skeleton project in
sync and exports it to MP4.

**In scope:** everything the UIs will call. Export to MP4 with H.264 and AAC through WebCodecs, with
backpressure and streaming output (architecture §11, §16).

**Out of scope:** UI layout (Phase 6), FFmpeg and MediaCodec fallbacks, WebM fallback, and the full
export preset list (Phase 8).

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 5.1 | Store and document lifecycle | **Complete (2026-12-22)**, on the user's report that CI's run of the pushed head `6f2873a` (which includes remediation 1 `d1bc95e`) was green (no run id); H1 passed the same day. *(History: Implemented 2026-12-22 after C1 to C11, R, remediation 1 `d1bc95e`, H1, and P, awaiting the push and CI; plan accepted 2026-12-19; C1 to C10 done and pushed 2026-12-21, `origin/main` `a649f56`.)* |
| 5.2 | Playback controller | Not started |
| 5.3 | Export controller | Not started |
| 5.4 | Export presets and smoke tests | Not started |

## 3. Stages

### 5.1 Store and document lifecycle

- **Outcome:** a framework-agnostic store holding the current revision, history, transient
  gesture revisions, selection, notices, diagnostics, and the capability profile, exposing
  `getState` and `subscribe`, over which each app writes its own React hooks (Q5.6 (d)). A
  document controller for new, open, save, save as, autosave to a recovery copy, and restore on
  startup, using `ProjectFiles`, `AppPaths`, and `MediaAccess` (architecture §6, §14.1). A
  session that runs the app's start-up in order: the staged-file sweep, the media job worker,
  the capability profile, and the recovery check. *(Reworded 2026-12-19 on Q5.6 (d), Q5.14 (a),
  Q5.15 (a), and Q5.18 (b), as the Plan's *H* proposed; it read until then: "a
  framework-agnostic store holding the current revision, history, transient gesture revisions,
  selection, notices, and diagnostics, with React hooks for the apps. A document controller for
  new, open, save, save as, autosave to a recovery copy, and restore on startup, using
  `ProjectFiles` and `AppPaths` (architecture §6, §14.1).")*
- **Owner:** Coder.
- **Depends on:** Phase 1 stage 1.3, Phase 3 stage 3.1.
- **Exit criteria:**
  - Undo and redo through the store match `core` history.
  - Autosave runs at an interval and after significant commands, and never blocks a gesture.
  - After a simulated crash, the next start offers the recovery copy when it is newer than the
    saved file.
  - *Added 2026-11-27 (Phase 6 Q6.6, approved with the Phase 1 freeze review):* a project opened
    read-only keeps its read-only flag and reason with the document; the store creates no history
    for it and refuses every command, Save, Save As, and autosave, with tests; play, seek, and
    export stay available.
  - *Added 2026-12-03 ([Phase 3](phase-3-media-and-platform.md) stage 3.1):* schema version 1's
    `AssetPlatform` has no key for the browser, so a playground project cannot store the location
    a browser `AssetPicker` gives (`opfs:media/…`). This stage's plan decides where it goes; the
    schema is frozen, so a new key is a version 2 change with a migration (ADR-0010).
  - *Added 2026-12-06 ([Phase 3](phase-3-media-and-platform.md) stage 3.1 G1, Q3.14):* the
    document controller's start-up runs Phase 3 stage 3.5's sweep of the browser writers' staged
    files, so a crash during a write leaves no quota used for good. *(2026-12-08, as built in
    stage 3.5: `sweepStagedFiles(options?)` from `@moviemaker/platform/browser`, answering
    `{ removed, kept, failed }`, or `unsupported` where there are no Web Locks; nothing calls it
    yet but the playground's platform check (SW4). Its proposed gaps G49 to G51 (`.crswap` files,
    an unfinished writer, a writer without its lock) are for this stage's plan if the user
    confirms them.)* *(2026-12-09, confirmed by the user: this stage's plan decides whether the
    sweep also removes a `.crswap` file whose staged file is gone (G49), makes every writer it
    owns close or abort (G50, also stage 5.3), and decides whether a writer whose lock request
    fails refuses to write rather than writing unlocked (G51).)*
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G40 and G41,
    confirmed by the user):* this stage, which moves the composed capability profile into
    `app-state` (Phase 3 CP4), decides how the app exposes it (the playground's writable
    `globalThis.__moviemakerCapabilityProfile` is not a model, G40), and the app's engine worker
    start-up orders the media frame source's creation and disposal, so a `dispose` that arrives
    before the capability probe resolves still disposes the source created after it (G41).
  - *Noted 2026-12-08 ([Phase 3](phase-3-media-and-platform.md) stage 3.5, approved with Q3.28):*
    the app owns the job worker file, which calls `startMediaJobWorker` from `media`'s root with
    the platform's `MediaAccess` and `AppPaths` made in that worker, and the page talks to it
    through `createMediaJobClient`, as the playground's `media-jobs.worker.ts` does. This stage's
    plan says who starts and ends it; stage 3.5's proposed gaps G55, G56, G58, and G62 (one
    location and the probed rotation per fingerprint, only computed fingerprints, a restart on
    the worker's `error`, disposing the cache) are for it if the user confirms them.
    *(2026-12-09, confirmed by the user; exit criteria of this stage: the app submits one
    location and the probed rotation per fingerprint (G55); it passes only fingerprints it
    computed itself (G56); the job worker's start-up terminates and restarts the worker on its
    `error` event (G58); and the worker gets a way to dispose its cache, so the recency index
    is written, when the app closes (G62).)*
  - *Added 2026-12-09 ([Phase 4](phase-4-audio.md) stage 4.1, Implemented):* the desktop and
    mobile apps start the job worker with the `prepared-audio` job kind it already has (its
    option `preparedAudioBudgetBytes`, default 2 GiB, provisional), and `app-state` or the app's
    worker start-up connects `media`'s `createPreparedAudioSource({ access, appPaths })` to the
    mixer as `audio`'s `PreparedAudioSource`, without `audio` importing `media` (Phase 0 Q0.8);
    the reader runs where the mixer is fed (Phase 4 stage 4.3's feeding worker, the export
    worker). The reader answers `not-prepared` for a malformed fingerprint, without taking a
    lock (Phase 4 stage 4.1 D3): the app passes only fingerprints it computed (G56), so that
    answer never leads it to submit a job that would fail `invalid-input`. The user ratified
    Phase 4 Q4.14 (a) on 2026-12-09 (a prepared-audio reader whose Web Lock request fails for a
    reason other than an abort reads unlocked); this stage's plan revisits that rule with G51,
    so readers and writers follow one rule.
  - *Added 2026-12-10 ([Phase 4](phase-4-audio.md) stage 4.2, Implemented):* where the mixer is
    fed, the worker start-up creates `audio`'s mix feed over that reader,
    `createMixFeed(createPreparedAudioSource({ access, appPaths }))`, one per feeding worker (Phase
    4 stage 4.3) and one per export (stage 5.3), and closes it when that worker or export ends.
    A fill's `issues` (a reader that failed `not-prepared`, `invalid`, or `io-error`; its sound
    plays as silence) reach the app, which shows them as diagnostics and calls
    `reopen(fingerprint)` once the `prepared-audio` job it submitted for that asset is done;
    until then the feed does not open that fingerprint again (Phase 4 stage 4.2 FD4).
  - *Added 2026-12-16 ([Phase 4](phase-4-audio.md) stage 4.3); moved to stage 5.2 on
    2026-12-19 (Q5.16 (b)):* the preview host's creation, its resume, and its recovery from a
    `failure` are stage 5.2's (its exit criteria hold the text this criterion had here). In this
    stage the session reports a feed's issues as diagnostics and calls `reopen(fingerprint)` on
    each reopen target the app registered once that asset's `prepared-audio` job is done (FI1
    to FI5); the playground registers its feeding worker's host.
  - **Checked on disk 2026-12-22** (the Planner, at `d1bc95e`, reading the code and the tests;
    no build run; the gate's counts are the *Result*'s). Each criterion above, in order, and
    *H*'s:
    - *Undo and redo match `core`:* met. `packages/app-state/src/store/store.test.ts`, "the
      store against core's history alone (ST2)", "execute (ST1, ST2)", "undo and redo (ST1,
      ST3)", "gestures (ST4)".
    - *Autosave at an interval and after significant commands, never blocking a gesture:* met.
      `document/autosave.test.ts`, "at the interval, and after a failure (AS1, AS8)", "after a
      new history entry (AS2, AS7)", "during a gesture (AS4, AS5, AS7)", "waits are timer
      delays (AS9, AS10)". Chrome's throttling of a hidden tab is not checked (*K* item 14).
    - *After a simulated crash, the recovery copy is offered:* met. `session/session.test.ts`,
      "the crash test: an edit autosaved, then the session lost without close", and its
      companions; `document/recovery.test.ts` (RC1 to RC10, remediation 1's two `describe`
      blocks); by hand: H1 (2026-12-22, passed).
    - *Read-only (2026-11-27):* met in `app-state`. `store.test.ts`, "a read-only document (RO1,
      RO2, RO5, RO6)"; `controller.test.ts`, "save (DC4, DC5, DC7, RO3)", "saveAs (DC6, RO3)",
      "open (DC2, RO1, RO5)"; `autosave.test.ts`, "when autosave writes nothing (AS3, RO4,
      RC6)". Play, seek, and export staying available is RO6's `selectRevision` here; the
      controllers that play and export it are stages 5.2's and 5.3's.
    - *The browser's `AssetPlatform` key (2026-12-03):* met by Q5.7 (a), no schema change: the
      playground stores `opfs:media/…` under the running system's key (`RUNNING_ASSET_PLATFORM`);
      `apps/playground/src/media-plan.test.ts`, "assetPlatformOf" and "the media plan";
      `app-session.test.ts`, "reads asset locations under the key media-plan writes: the
      running system's" and "follows the system the navigator names, not a fixed key".
    - *The sweep at start-up (2026-12-06, G1; G49 to G51):* met, run by the session rather than
      the controller (*Conflicts*). `session.test.ts`, "start-up order (SU1, SU4)" ("runs the
      sweep before anything touches AppPaths, …"), "the sweep's answer (SU2)";
      `app-session.test.ts`, "sweeps the staged files, then starts one job worker". G49:
      decided (b), `.crswap` files left alone. G50: WL1 (`autosave.test.ts`,
      `recovery.test.ts`, `controller.test.ts`), the export's writers stage 5.3's. G51: (b),
      `packages/platform/src/browser/staged-locks.test.ts` (C7, 3 cases).
    - *G40 and G41 (2026-12-09):* met. G40: a search of `apps` and `packages` for
      `__moviemakerCapabilityProfile` or `publishCapabilityProfile` prints nothing;
      `app-session.test.ts`, "hands the composed capability profile to the store, and only when
      it is composed"; `session.test.ts`, "the capability slice (SU3)";
      `tests/media/capabilities.spec.ts` (in the gate). G41:
      `apps/playground/src/media-source-open.test.ts` (C8, 8 cases).
    - *The job worker (noted 2026-12-08; G55, G56, G58, G62):* met, G62 best effort.
      `session/media-jobs.test.ts`, "thumbnail and prepareAudio fill the job from the record
      (G55)", "only fingerprints the session computed (JW4)" (G56), "the worker dying (JW2)"
      (G58: restart on `error`, at most 3), "dispose at close (JW6)";
      `packages/media/src/jobs/protocol.test.ts` (C6) and `tests/media/jobs.spec.ts`, "disposing
      the job worker writes the recency index of both caches, …" (G62). **Partly:** the
      playground never calls `session.close()`, so at page close the index write is best
      effort, not guaranteed (*K* item 3, a known limit).
    - *The prepared-audio job kind and reader (2026-12-09):* met for the playground; the
      session submits `prepared-audio` jobs (FI2) and the playground's feeding worker reads
      through `createPreparedAudioSource`; `app-state`'s types are checked against `media`'s and
      `audio`'s by `src/prepared-audio-compat.test.ts`. **Deferred:** the desktop and mobile
      apps do not exist yet (Phase 6, Phase 9); the export's reader is stage 5.3's. Q4.14 (a)
      revisited with G51: readers unchanged (WL3, the reader's tests unchanged).
    - *The mix feed and its issues (2026-12-10):* met for the playground's feeding worker:
      `session/feed-issues.test.ts` (FI1 to FI5), `session.test.ts`, "the feed path (FI1 to
      FI5)", and `tests/media/mix-preview.spec.ts`'s two C10 cases (a tone not yet prepared,
      its job, and `reopen`). **Deferred:** one feed per export is stage 5.3's.
    - *The preview host (2026-12-16; moved 2026-12-19):* the host's creation, resume, and
      recovery are **stage 5.2's** (Q5.16 (b)); what stays here, issues as diagnostics and
      `reopen` on registered targets, is met as in the previous item (the playground registers
      its *Play audio* host in `mix-preview-check.ts`; the *Play in sync* host is not wired,
      stage 5.2 replacing it).
    - *H*'s criteria: rules pinned (*D*'s mapping; R's 36 mutations and remediation 1's 12,
      every survivor explained); the root's exports (`src/index.test.ts`); DH1 (`pnpm lint`)
      and DH2 (`session.test.ts`, "the default timers (DH3) and the dependencies (DH2)"); LR1
      and LR2 (C9's three files); RC4 and RC5 with the crash test; WL2 to WL4; G62; G41; G40;
      the running system's key; the tone not yet prepared; C11's listing of 292 (confirmed);
      C11's gate (headless and headed, at `875c5c0`; not re-run at `d1bc95e`, *Result*); H1
      (passed). All met.

#### Plan (2026-12-18; finalised 2026-12-19): *B* accepted by the user as written on 2026-12-19; *A* and *C* to *K* finalised on the recorded answers to §5 (Q5.1 to Q5.25, every one answered as recommended); one new question, Q5.26 (a read-only indication on the recovery offer), open and blocking session C3 only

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

##### A. Summary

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

##### B. Public interface (accepted 2026-12-19)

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

##### C. Rules (finalised 2026-12-19 on the recorded answers)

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

##### D. Tests (finalised 2026-12-19 on the recorded answers)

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

##### E. Lint and registration (LR) (finalised 2026-12-19 on the recorded answers)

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

##### F. Sessions (finalised 2026-12-19 on the recorded answers)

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

##### G. Shared files (hotspots) (finalised 2026-12-19 on the recorded answers)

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

##### H. Exit criteria added by the plan (finalised 2026-12-19 on the recorded answers)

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
  [stage 5.2](#52-playback-controller)'s exit criteria under a lead naming the move (Q5.16
  (b)); stage 5.1 keeps a replacement line dated 2026-12-19 that says what of it stays here (a
  feed's issues as diagnostics and `reopen` on each registered target, FI1 to FI5). The
  2026-12-10 criterion stays in 5.1 unchanged.

##### I. Edge cases and known limits (finalised 2026-12-19 on the recorded answers)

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

##### J. Not in this stage (finalised 2026-12-19 on the recorded answers)

- **The playback controller** (play, pause, seek, scrub, latest-request-wins), the **playhead
  and playing state** (Q5.18 (b)), compiling the edit plan per revision, bounded frame requests
  (Phase 3 G46), `setPlan`, and the preview clock's use: [stage 5.2](#52-playback-controller).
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

##### K. Not checked, and conflicts between documents and code (finalised 2026-12-19 on the recorded answers)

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

#### Result (2026-12-22; Complete)

*(Headed "Implemented, awaiting the push and the user's report of CI's green run; not Complete" until the stage closed on 2026-12-22.)*

*(Headed "Result so far" until 2026-12-22; the C1 to C10 paragraphs below are kept as written, and C11, R, remediation 1, H1, and P follow them.)*

Ten sessions done, C1 to C10, so the `app-state` chain and the playground chain are complete
and only C11 (the gate), R, H1, and P remain; each was committed by its Coder with its own
`pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test` (the Planner read each
commit, not only its report); all were pushed on 2026-12-21 with their record up to C9's
(`origin/main` `a649f56`, C10 itself; C9's record `f12e8d9` included). **C6** (`9253194`, `host.ts`, `protocol.test.ts`, 2 tests):
`startMediaJobWorker` registers its own message listener that, on `dispose`, disposes both
caches (`Promise.allSettled`), each writing its recency index (G62), with no change to
`runJobHost`'s exported `JobHostDeps`; a job that has not opened a cache after a `dispose`
answers a `disposed` failure; the worker's own frame source is not disposed on this path;
best effort (*K* item 3). **C7** (`49cd648`, `opfs-writer.ts`, `staged-locks.test.ts`, 3 new
tests and one existing test's expectation changed, "refuses the writer where the request
fails, and creates no staged file"): WL2 as built (`io-error`, `aborted` for an abort, no lock
manager unchanged); the `platform` project's spec passed alone as a smoke run (22). **C8**
(`214b4fe`, `media-source-open.ts`, its test, `engine.worker.ts`; 4 new tests, 8 in the file):
`openDisposableMediaSource` creates the frame source only after the probe and disposes it at
once when a `dispose` came first (G41); `engine-worker.spec.ts` passed alone as a smoke run
(3). **C1** (`59d83a9`; *B1* as accepted): `store/state.ts`, `store.ts`, `selectors.ts`,
`store.test.ts` (101), `selectors.test.ts` (11), `index.ts`, `index.test.ts` (4), 115 new
tests (*D* estimated about 60); `pnpm test` 9 402 tests in 117 files (9 278 in 115 at
`561aafa`); 18 mutations, all killed. C1's choices, within *B1*: an open gesture is read as
`history.gesture !== undefined`, in `selectGestureActive` only (`core` has no function for
it); the internal, unexported store is `createAppStateStore`, an
`InternalAppStateStore<P>` adding `setDocument(init: DocumentInit | undefined)`,
`markSaved(file, revision)`, and `setCapabilities(profile)`, with `DocumentInit = { project,
readOnly?, file, clean }`, so C2 adds no document setter (*G*); selectable IDs are visual,
music, and narration clip IDs, not captions; changes are delivered from a queue, a throwing
listener's error rethrown by a 0 ms timeout; `reportDiagnostic` is always one change; and a
result that leaves the history unchanged adds no notice (ST3 taken over ST8).

**C2** (`fb0c29b`; *B2* as accepted): `document/controller.ts` (237 lines),
`controller.test.ts` (67 tests), `index.ts` (*B2*'s five names, as types only:
`DiscardOption`, `DocumentController`, `DocumentFailure`, `DocumentResult`, `RecoveryOffer`
with its optional `readOnly`), `index.test.ts` (one type-level test); `pnpm test` 9 470 tests
in 118 files; 16 mutations, all killed; no manifest, tsconfig, lint, or lockfile change, and
`store.ts` unchanged (C1's `setDocument`, `markSaved`, and `DocumentInit` sufficed). Internal
and unexported: `createDocumentController`, which answers `DocumentOperations` (*B2*'s
`DocumentController` without `recovery`, `restore`, and `discardRecovery`, C3's), over
`DocumentControllerPorts` (the store, `ProjectFiles`, and an optional `RecoveryCopyPort` whose
`delete()` is all it asks; the default `NO_RECOVERY_COPY` does nothing, and C3 replaces it);
`controller.ts` imports only `ProjectFiles` from `platform` (C3 adds `AppPaths` and
`MediaAccess`). C2's readings, within *B2* and *C*: a discarding Open deletes the copy only
after the open succeeds, so a failed Open changes nothing and keeps it; Open checks dirtiness
before the read and again after it (edits are not blocked during the read, DC9), answering
`unsaved-changes`; `{ discard: true }` always calls the deletion port, even on a clean
document (so C3 can decline a pending offer through it, Q5.23 (c)); a `ProjectFiles` call that
rejects (a contract breach) is answered `platform` `io-error` with the error's message (DC1); a
copy deletion that fails or rejects is a `document` diagnostic `recovery-copy-delete-failed`
and the operation still succeeds (RC5); New with a project `core` refuses (a wrong
`schemaVersion`) throws `ProjectModelError`, an app's programming error outside DC1's
failures, and releases the one-at-a-time lock (DC9); Save and Save As delete the copy after a
successful write (DC4, RC5); Close cancels an open gesture first (DC11). WL1 on Save's path:
Save opens no writer (`ProjectFiles.write` is one call), so R's "writer left open" mutation has
nothing to mutate there; a test asserts the storage holds only the project file after a failed
and a successful Save, and the mutation "lock left held after a throw" covers the failure path
(*D*). Next: C3.

**C3** (`e461520`; *B2*'s `recovery()`, `restore`, and `discardRecovery`, unchanged): new
`document/autosave.ts` (201 lines), `autosave.test.ts` (41 tests), `recovery.ts` (188),
`recovery.test.ts` (81); `controller.ts` (342 lines), `controller.test.ts` (80, was 67),
`index.test.ts` (6, was 5); `index.ts` unchanged, the root exporting exactly *B1*, *B2*, and
`PACKAGE_NAME`, and a test asserting the internal names absent; 136 new tests (*D* estimated
about 45); `pnpm test` 9 606 tests in 120 files (9 470 in 118 at `fb0c29b`); 29 mutations, 27
killed and 2 equivalent survivors (autosave of a transient revision: a write starts only when
no gesture is open, and then `document.revision` is `history.present`; the interval's re-arm
after a write, which the store listener repeats); no manifest, tsconfig, lint, or lockfile
change. Internal and unexported: `createAutosave` with `AUTOSAVE_INTERVAL_MS` (60 000) and
`AUTOSAVE_AFTER_ENTRY_MS` (5 000), and `SessionTimers` (`now()`, `setTimeout`,
`clearTimeout`), all in `autosave.ts` (C4 may re-export `SessionTimers` through *B3*);
`createRecoveryCopy({ appPaths, access })` with `RECOVERY_COPY_NAME` (`recovery-copy.mmproj`)
and `RECOVERY_RECORD_NAME` (`recovery-record.json`, a version-1 JSON record of the `file` or
`null`) in `AppPaths.store('recovery')`, the copy read back through
`MediaAccess.open(store.location(name))` within `MAX_PROJECT_FILE_BYTES`, so `recovery.ts`,
not `controller.ts`, imports `AppPaths` and `MediaAccess`; `RecoveryCopyPort` widened to
`write`, `delete`, `find`, and `read` (`NO_RECOVERY_COPY` answers no copy); and
`InternalDocumentController`, *B2*'s `DocumentController` plus `checkRecovery()` (sets
`recovery()`; a failed look is a `recovery-check-failed` `document` diagnostic) and
`stopAutosave()` (clears the timers, cancels the write in flight between its steps, and
answers once it settles; idempotent), which replaces C2's `DocumentOperations`. The
controller's ports gain an optional `timers`; autosave runs only when both `timers` and
`recoveryCopy` are given. C3's readings, within *B2* and *C*: RC2's "offer only a copy newer
than the saved file" is kept by deletion, not by comparing times: the copy goes on Save and
Save As, on a discarding New, Open, or Close, on a declined offer, and on an undo or a redo
back to the saved state (RC9, only when a write has started since the last deletion); a
record without a copy offers nothing (mutation-tested), and a copy without a readable record
is offered with `file` undefined (RC3); the offer's `modified` is the stored copy's, so
`SessionTimers.now()` is not called by C3's code; RC8's vanished file is found through
`ProjectFiles.read` and the parse (Q5.24 (b)'s mechanism), not `list()`, and a restore keeps
the record's `file` only when that file still opens editable and the copy is not read-only;
the copy stays after a restore (RC4); with an offer pending, New and Open answer
`unsaved-changes` unless `{ discard: true }`, which declines and deletes it (Q5.23 (c));
writes and deletions of the copy run one after the other, the copy before its record (a
deletion removes the copy first) *(2026-12-22: since remediation 1, `d1bc95e`, a write removes
a record that may name another file before the copy, then writes the copy and its record,
RC10)*; an `autosave-failed` diagnostic is dismissed by the next
successful write; `RecoveryCopyPort.write` is assumed never to reject (true of
`createRecoveryCopy`, which answers failures; no defence added). Noted for R, not tested: a
crash between the copy's write and its record's, after an earlier deletion of the record
failed (a diagnostic), would offer the new copy with the previous document's `file`; the
restore checks only that the file opens editable. Next: C4.

**C4** (`ce7e86a`; *B3* without the job seam): new `session/session.ts` (268 lines) and
`session.test.ts` (37 tests: 31 cases and two `it.each` tables of 3), `index.ts` (the value
`startAppSession` and the types `StagedSweepResult`, `JobWorker`, `SessionTimers`, re-exported
from `document/autosave.ts`, `AppSessionOptions`, `MediaJobAnswer`, `MediaJob`,
`MediaJobOptions`, `MediaJobs`, and `AppSession`), `index.test.ts` (7, was 6); 38 new tests
(*D* estimated about 15); `pnpm test` 9 644 tests in 121 files (9 606 in 120 at `e461520`);
21 mutations, all killed; no manifest, tsconfig, lint, or lockfile change. `startAppSession` is
exported from the root; the store, the controller, autosave, and the recovery copy stay
internal. Start-up as built (read in the code): the capability promise's handlers attach first,
not awaited, so a rejection during a long sweep is never unhandled and the slice is set whenever
it resolves (SU3); then the app's `sweep`, awaited before the controller exists (SU1); then the
controller over `createRecoveryCopy`; then the job seam; then `checkRecovery()` last (SU4); the
promise resolves with no document open. The function's doc comment lists the order as "the
sweep of staged files, the capability profile, and the recovery check", which reads as the
profile being awaited second; the code does not await it. Sweep answers (SU2): a failure other
than `unsupported` is a `platform` diagnostic `staged-sweep-failed`, `failed > 0` one
`staged-files-not-removed`, and a sweep that rejects is taken as an `io-error` failure (C3's
`attempt`); start-up goes on in every case. A rejected profile is a `platform` diagnostic
`capability-profile-failed`. `session.store` is a facade of the store's 13 public methods
(no `setCapabilities`, `setDocument`, or `markSaved`); `session.documents` wraps the 8
`DocumentController` methods. The default timers are `Date.now`, `setTimeout`, and
`clearTimeout` (DH3; *K* item 1). The job seam is a private placeholder, `startJobSeam()`:
`media` inert (every job settles `refused` `closed`, `location()` answers undefined),
`reportFeedIssues` a no-op, `addReopenTarget` a no-op remover, `dispose` resolved at once, and
`startJobWorker` accepted but never called; C5 replaces it. SU5 as pinned (*C*): after `close`
the store keeps working; every `documents` operation but `recovery()` answers `platform`
`aborted` ("The session is closed") and touches nothing; `recovery()` keeps its offer; a
profile resolving after `close` is ignored; `close` is memoised, stops autosave, cancels an
open gesture, awaits the write in flight, disposes the seam, and does not call
`documents.close`, so the document and the last copy stay. The crash test (*D*) and its five
companions are in `session.test.ts`, with two more cases in the same `describe` (a restore
when the saved file is now newer than this app reads; a read-only project writes no copy).
DH2's test replaces `window`, `document`, `Worker`, `navigator`, and `performance` on
`globalThis` with recording getters across two sessions (start-up, restore, an edit, an
autosave, close); a later Vitest that reads `performance` itself during a test could make it
fail. Next: C5.

**C5** (`52940b0`; *B3*'s job seam and feed path, unchanged): new `session/media-jobs.ts`
(286 lines), `media-jobs.test.ts` (49 tests), `feed-issues.ts` (88), `feed-issues.test.ts`
(27); `session.ts` (245 lines, was 268; C4's `startJobSeam`, `refusedJob`, and `JobSeam`
gone), `session.test.ts` (58 tests, was 37); `index.ts` and `index.test.ts` unchanged, *B3*'s
names coming through `session.ts`'s re-exports of `media-jobs.ts`; 97 new tests (*D*
estimated about 42); `pnpm test` 9 741 tests in 123 files (9 644 in 121 at `ce7e86a`); 35
mutations, all killed (one, a refused Open with an unrecorded asset in the open document,
survived until a test was added); no manifest, tsconfig, lint, or lockfile change. Internal
and unexported: `createMediaJobs` (`InternalMediaJobs`: `MediaJobs` plus `checkAssets` and
`dispose`), `MAX_JOB_WORKER_RESTARTS` (3), and `createFeedIssues`. Start-up as built: the
sweep, then the job worker (`createMediaJobs` calls `startJobWorker` at once), then the
controller, then the recovery check (*B3*'s order; the start-up event test and the crash test
expect `job-worker:start` before `store:recovery`). C5's choices, read in the code: **JW6**,
`close` sends `dispose` through the client and does not terminate the worker (a mutation
pins it); **JW5's trigger**, which the plan left open, is the session's `documents` wrapper:
after a successful `newDocument`, `open`, or `restore` it probes each asset's
`locations[assetPlatform]` at `background` priority, and a refused operation probes nothing;
the fake `JobWorker` is plain data (recorded posted messages, scripted `message` and `error`
events) under the real `createMediaJobClient` (*D*). Beyond the plan, as results: an asset
with no location under `assetPlatform` is a `job` diagnostic `asset-location-missing`, a
probe that fails one `asset-probe-failed`, and a probe answering another fingerprint one
`asset-fingerprint-mismatch`; the probed fingerprint is then recorded with that location (a
probe the session ran itself, JW3) while the project's fingerprint stays unrecorded (JW4); a
thumbnail of an audio asset is refused `no-picture` (a third refusal reason in
`MediaJobAnswer`, beside `unknown-fingerprint` and `closed`); a factory that throws at start
or at a restart stops the worker with the `job-worker-stopped` diagnostic; the worker
restarts at most 3 times, the error listener attached before the client's so a job failed by
the death is resubmitted to the new worker; FI2's "live or done" forgets a failed job, so a
later report retries it, and a failed `prepared-audio` job adds a `job` diagnostic
`prepared-audio-failed` beside the `feed` one; a no-audio video's `not-prepared` submits one
job, which answers `none` (FI5, *I*). The feed's diagnostics are keyed
`feed:<code>:<fingerprint>`. Defects found and fixed before the commit: a synthetic `done`
`{ audio: 'none' }` answered without a job (FI2 and *I* say one job is submitted); the job
worker started after the controller (now straight after the sweep). Next: C9.

**C9** (`d468345`; *B* unchanged; the Planner read the commit): the only standing-rule-file
changes are Q5.9 (a)'s three (the playground's `package.json` gains `@moviemaker/app-state`
`workspace:*`, its `tsconfig.json` a reference to `packages/app-state`, and `pnpm-lock.yaml`
three lines, one `link:../../packages/app-state` under the playground's importer, no package
added: LR2), with no `eslint.config.js` change (the apps' allowlist already admits every
workspace entry point). New `app-session.ts` (65 lines): `startPlaygroundSession(ports)` over
`startAppSession` with `ASSET_PLATFORM` `'windows'` (exported; the key `media-plan.ts` writes
under until C10) and the default timers; `startBrowserSession()`, memoised, passes
`createBrowserPlatform()`'s `projectFiles`, `appPaths`, and `mediaAccess` (`platform.ts`
unchanged), `sweepStagedFiles()` as the sweep, a `startJobWorker` that creates a second
instance of `media-jobs.worker.ts` beside the hook's own client, and the profile promise of
`capabilityProfileSource`, made once by `createCapabilityProfileSource({ platform:
browserSupport })`; `installAppSessionHook()` sets `moviemakerPlayground.appSession` with
`capabilities()`, reading `current?.store.getState().capabilities`. `capability-profile.ts`:
`publishCapabilityProfile` and `globalThis.__moviemakerCapabilityProfile` replaced by
`createCapabilityProfileSource` (the first renderer and media parts count; composes once,
logs once, resolves its promise); a search of `apps` and `packages` at `d468345` for
`__moviemakerCapabilityProfile` or `publishCapabilityProfile` prints nothing (G40). `app.tsx`
hands the parts to the source, starts the session, reads the profile from the store, and shows
the new `recovery-panel.tsx` (102 lines) once the session has started; `main.tsx` installs the
hook. `tests/media/capabilities.spec.ts` waits for and reads the profile through
`moviemakerPlayground.appSession.capabilities()`, its assertions unchanged. Tests:
`app-session.test.ts` (3: the profile reaches the store only when composed; the sweep, then
one job worker; no document and no offer over an empty store), `capability-profile.test.ts`
(15; `publishCapabilityProfile`'s one test replaced by two of the source's); `pnpm test` 9 745
tests in 124 files (9 741 in 123 at `52940b0`); `capabilities.spec.ts` alone (`--project
media`) as a smoke run, 18 passed. The playground's typecheck compiles the factory, so a
`Worker` fits `JobWorker` with no *B* change (*K* item 1). **The recovery panel** is a test
surface (*J*): a section named "Document" holding, when an offer is pending, a section named
"Restore dialog" with Restore (disabled when the copy is not restorable) and Discard, and the
buttons New document (disabled while an offer is pending; opens the `missing-photos` fixture
through `documents.newDocument`) and Edit document (lengthens the first photo clip by 1 s
through `store.execute('set-clip-duration', …)`), with lines for the open document and the
last answer. A finisher found and fixed a defect before the commit: the fixture's assets have
no locations, so the recovery copy parsed invalid and the offer was not restorable;
`demoProject()` now gives each asset an `opfs:media/<fileName>` location under
`ASSET_PLATFORM`; an H1-like smoke on the dev server (edit, kill, reopen, the offer, Restore)
passed after the fix, by a throwaway script, not committed. Read in the code: the playground
never calls `session.close()`, so its job worker gets no `dispose` at page close (*K* item 3's
known limit). **For R and H1, a vocabulary note:** "Restore dialog" is a name of the UI
vocabulary; "Document", "New document", and "Edit document" are not (the vocabulary's nearest
is the **New project button**); the panel's comment marks it a playground test surface, and a
rename is the Designer's (*K*, *Conflicts*). Next: C10.

**C10** (`e8ede8a`, `a649f56`; *B* unchanged; the Planner read both commits): seven files in
`apps/playground` (`media-plan.ts`, `media-plan.test.ts`, `app-session.ts`,
`app-session.test.ts`, `mix-preview-check.ts`, `tests/media/jobs.spec.ts`,
`tests/media/mix-preview.spec.ts`), then `a649f56` adds one test to `app-session.test.ts`; no
manifest, tsconfig, lint table, Playwright configuration, or lockfile touched. **The system
key** (*K* item 7, Q5.7 (a)): `assetPlatformOf` and `RUNNING_ASSET_PLATFORM` (*K*);
`buildMediaPlan(stored, assetPlatform = RUNNING_ASSET_PLATFORM)` writes each asset's location
under that key, and its compiler's `resolveAsset` reads `asset.locations[assetPlatform]` (no
longer a map by file name); `app-session.ts`'s `ASSET_PLATFORM` is `RUNNING_ASSET_PLATFORM`,
so `recovery-panel.tsx` (unchanged) follows it; `mix-preview-check.ts` writes its tone,
backdrop, and solid assets under the same key, while its own compile still resolves by file
name from the stored locations; `decode-benchmark-play.ts` keeps `windows` (the benchmark's).
**The reopen target and feed path** (Q5.16 (b)), in `mix-preview-check.ts`: `arm` with a
`tone` builds the tone plan over that fixture (`tonePlan` gains a `toneName` parameter, and a
tone shorter than four fade lengths gets fades of a quarter of it) and probes it through the
app session's `media.probe` (`probeInSession`, what an import does); opening the preview so
armed calls `wireSession(host, log)`, which registers an `addReopenTarget` whose `reopen` calls
`host.reopen`, polls `host.stats()` every 100 ms and passes each new issue once to
`reportFeedIssues` (a reply asked for before a `reopen` is dropped), and records the store's
`feed` diagnostics; `closeMixPreview` unwires; the hook gains `feedLog()`. The sync preview
(`armMixPreview`) is not wired. **Tests**: `media-plan.test.ts` 19 new (24 in the file),
`app-session.test.ts` 2 new (5); `pnpm test` 9 766 tests in 124 files (9 745 at `d468345`);
`mix-preview.spec.ts` (one new case per transport, *H*; its "every case ran" check counts
them) 11 passed alone (9 before) and `jobs.spec.ts` (G62's case, *H*: before `dispose` a
`pcm1-` file and neither `index-lru1.json` nor `index-pcm1.json`; after, both, the thumbnail
index naming the thumbnail's file) 52 passed alone (51 before), smoke runs at `e8ede8a`, not
the gate. Mutations, all killed, none surviving: the key hard-coded to `windows` in
`app-session.ts` and in `media-plan.ts`, the location read and written under `windows`,
`reopenAll` not called when the job is done, `reportFeedIssues` skipped, and the playground's
`jobs.dispose` not sending `dispose` (G62). The spec-side key can be exercised only on the
machine's own system (Windows here); `media-plan.test.ts` covers the other keys. Next: C11.

**C11, the gate** (the Coder, at `875c5c0`, C10's record on `a649f56`; 2026-12-21): `pnpm
typecheck`, `tsc -b --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 9 766
tests in 124 files; `playwright test --list` 292 (90 + 22 + 180), as *H* computed; headless
`pnpm test:golden` 290 passed and 2 skipped (4.2 min); the headed run (`--headed --workers=2
--project chromium --project platform --project media`) 290 passed and 2 skipped (5.1 min). The
keep-awake cases ran and passed in the headed run; whether a wake lock was actually granted was
not checked. Standing-rule audit: since `5abf084` the only guarded files changed are the
playground's `package.json` (+1 line), its `tsconfig.json` (+1), `pnpm-lock.yaml` (+3; Q5.9
(a), LR2) and the test instructions' sentence (WL2).

**R, part A** (the Reviewer, a fresh clone of `875c5c0`): the gate passed (`pnpm test` 9 766
tests in 124 files; `--list` 292; headless `pnpm test:golden` 290 passed and 2 skipped, 3.7
min); scope audit clean. Notes: a few source comments cite question IDs, as earlier stages'
code does; `store.ts` line 144 rethrows a listener's error through the global `setTimeout(0)`,
as documented (ST6).

**R, part B** (attacks and mutations): **one blocking finding.** A recovery record naming
document A's file could be paired with document B's newer copy after a failed deletion of the
record, when the app crashed between the copy's write and the record's, or when `session.close()`
aborted the record's write; Restore then kept A's `file`, and Save overwrote A with B's content.
36 mutations: 35 killed, 1 equivalent (the autosave text taken from `document.revision`; a write
starts only with no gesture open, when it is `history.present`). Attacks (a) to (i) passed. Four
notes: (1) FI5's failed-job diagnostic is keyed `prepared-audio-failed:<fingerprint>` and carries
the job's own failure code, where *B3*'s note says a `job` diagnostic `prepared-audio-failed`
(*B3* annotated 2026-12-22); (2) a newer-schema copy restored read-only (Q5.25 (b)) is replaced,
with no prompt, by New and an edit 5 s later: within Q5.25 (b)'s letter, against Q5.23 (c)'s aim
(losing the copy is the user's choice), so it is for the user (*K* item 17); (3) a note on the
root's exports (no change asked); (4) an unreachable guard in `controller.ts` (left).

**Remediation 1** (the Coder, `d1bc95e`, local, unpushed; `recovery.ts` +19/-2,
`recovery.test.ts` +264/-2): the recovery copy's port remembers which file the record in the
store names, as it wrote it (nothing is remembered at start-up: the record then is the previous
session's). Before committing a copy, `write()` removes the record unless it is known to name
the same file (same `location`, `name`, and `modified`); if the removal fails, nothing is written
and the failure is answered (an `autosave-failed` diagnostic, AS8). The order is: remove the
record when needed, write the copy, write the record. A crash, an abort, or a failed record write
after the removal leaves a copy with no record, which `find()` offers with `file` undefined (its
Save becomes Save As). `find()`, `autosave.ts`, and `controller.ts` are unchanged. 17 new tests
in two `describe` blocks of `recovery.test.ts` ("a copy is never offered with a file it was not
made from (RC1, RC3, RC7)", 15 cases with an `it.each`; "a restored copy never overwrites the
file of an earlier record (RC4)", 2 cases: a crash between a new document's copy and its record
after a failed record deletion, and the session closed during that write); 12 mutations, all
killed; no existing expectation changed; `pnpm test` 9 783 tests in 124 files. Costs accepted:
a different document's failed write after the record was removed keeps the earlier copy but
drops its link; a record deletion that keeps failing makes every autosave of a document with
another file fail `autosave-failed` until it succeeds; two tabs sharing the store remain RC1's
limit. The rule is *C*'s RC10 (added 2026-12-22).

**R, re-review of `d1bc95e`**: the blocking finding is resolved; both routes (crash, and
`close()` during the record's write) pass, and 12 further orderings pass; the clone gate passed
(`pnpm test` 9 783 tests in 124 files). Notes: **T10**, the first write after start-up removes
the record even when it names the same file, so a crash before the new copy is written leaves
the old copy without its file link (safe: the link is lost, never wrong); the line `recorded =
undefined` after a successful removal is untested (removing it passes every test; a throwaway
test fails without it); and RC7's text, *I*'s lines on a crash during an autosave and on a full
store, C3's line on the copy before its record, the "Added after C4 for R" item, and AS8 no
longer described the behaviour (each annotated 2026-12-22).

**H1** (the user, 2026-12-22, Windows, Google Chrome, the dev server): **passed.** An edit,
the tab killed, the tab reopened: the Restore dialog offered the copy, and Restore gave the
edit back. The user's note: on first opening the tab, the Edit document button is disabled
until New document is clicked. That is the playground as built (the session starts with no
document open, and Edit document needs one), not a defect in `app-state`; the start state is
for stage 5.2's and Phase 6's UIs (*K* item 18).

**The gate of record.** Unit: 9 783 tests in 124 files at `d1bc95e` (the Coder's and R's
re-review clone). Browser: 292 listed, 290 passed and 2 skipped (the phone cases), headless and
headed, at `875c5c0`. Remediation 1 changed only `app-state`'s recovery code and its tests, no
browser code and nothing the playground's specs load differently, so `pnpm test:golden` was
**not re-run at `d1bc95e`**; CI's run of the pushed head is the browser check of `d1bc95e`.

**P** (the Planner, 2026-12-22, documents only): every exit criterion checked on disk (*Exit
criteria*, "Checked on disk 2026-12-22"); the plan texts the re-review named annotated; RC10
added (72 rules); specification §1 text drafted under Q5.19's options for the user, not applied;
§2, §6, §7, `AGENTS.md`, and the roadmap updated. The architecture, the glossary, and the test
instructions' `app-state` section are updated by a second Planner run in parallel.

**Closed (2026-12-22).** The user pushed `d1bc95e` and P's record (`origin/main` `6f2873a`) and
reported CI's run of `6f2873a` green (no run id given); that run is the browser check of
`d1bc95e`. With H1 passed and every exit criterion checked on disk, **stage 5.1 is Complete
(2026-12-22)**. Carried, for the user (§7 *Do next*): the specification §1 draft under Q5.19,
*K* item 17, and the two small items of R's re-review (the untested `recorded = undefined` and
T10).

### 5.2 Playback controller

- **Outcome:** play, pause, seek, and scrub with latest-request-wins. It recompiles the edit plan on
  every revision (transient ones included) and drives the engine and mixer from the preview clock.
- **Owner:** Coder.
- **Depends on:** 5.1, Phase 4 stage 4.4 (Complete 2026-12-18).
- **Exit criteria:**
  - Rapid scrubbing renders only the latest requested time, with no backlog.
  - Editing while playing updates the picture and sound without stopping playback.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G46, confirmed by the
    user):* the controller bounds the frame requests in flight, so a burst against a video the
    device refuses cannot open a reader per request before the frame source blocks it (as Phase 3
    G28).
  - *Added 2026-12-10 ([Phase 4](phase-4-audio.md) stage 4.2, Implemented):* the controller
    hands the mixer's side the compiled plan object as the compiler returns it, one per
    revision, never a copy or a new `audio` array per chunk: the mixer builds a schedule per
    `audio` array at its first `mix` and allocates nothing after it (Phase 4 stage 4.2 MX7, G3).
  - *Added 2026-12-16 ([Phase 4](phase-4-audio.md) stage 4.3, Implemented):* the controller
    calls the preview host's `setPlan` once per revision with that plan object (the processor
    keeps one plan per message, PR4). The host's `seek` flushes the ring and is silent until the
    feeder has primed the whole read-ahead from the new frame (1 s by default, two fills; SK3),
    so this stage's plan decides when a scrub seeks the audio (at its end, or on each step); an
    edit during playback that changes a segment's source frames may be heard as a gap of up to
    one fill (PL2), and one that keeps them (a volume or a fade) loses nothing.
  - *Added 2026-12-18 ([Phase 4](phase-4-audio.md) stage 4.4, Implemented, not Complete):* the
    preview clock is `audio`'s `createPreviewClock` (its root, with `mixFrameAt`; Phase 4
    Q4.26 (a)), given `{ audio: { context, host } }` when there is audio and nothing for a plan without
    audio (`'system'` mode). The controller replaces the playground's *Play in sync* driver
    (`apps/playground/src/sync-play.ts` and `sync-check.ts`), keeping its rules (Phase 4 stage
    4.4 *Plan* DR and LF): one render in flight, at the clock's time for the picture's display
    instant, never a time not later than the last one posted (the C4 fix `ae37a46`), a frame
    late past 45 ms dropped; on play and seek, `host.seek(mixFrameAt(from))` (and `play` when
    paused), then `clock.start(from, duration)`; the clock stopped with the host, which it
    cannot see paused (G9). Exit criteria of this stage: **(G16, placed by the user on
    2026-12-18)** the host's `play()` answers `{ ok: false }`, code `'unsupported'`, when the
    context is not running 1 s (`MIX_HOST_RESUME_TIMEOUT_MS`) after `resume()`, and Chrome 158
    took 0.86 to 1.8 s to resume a context suspended about 14 s: the controller handles "not
    running after resume" by retrying the play rather than ending playback, with a test; **(G14)**
    the controller's own "playing" signal is the clock running, not `play()`'s resolution;
    **(R's DR4 note)** the playground creates the context in the click (`startMixPreview`) but
    calls `host.seek` and `host.play()` in `begin()` after awaits, relying on Chrome's sticky
    user activation (Chrome 158 on Windows allows it: the user heard the beeps in U2); this
    stage checks that in Electron's renderer and Android's WebView, or resumes the context in
    the gesture itself. *Placed by the user on 2026-12-18 (as the Planner proposed;
    [Phase 4](phase-4-audio.md) §7, *Placed*), exit criteria of this stage:* **(a hidden tab)**
    this stage checks by hand whether the context and the feeding worker keep running in a
    hidden tab or window, since its controller decides what playback does when the app is
    hidden; **(the crossfade)** the crossfade between two videos is heard by hand in its
    playback (Phase 4 stage 4.3's step 7, a known limit there, not heard in Phase 4).
    *(2026-12-18, Phase 4's closing: stage 4.4 and Phase 4 Complete on the user's report of
    CI's green run of the pushed head; the three criteria above stand as placed. The same
    day the user placed the two proposals here, and the Phase 4 document was archived.)*
  - *Added 2026-12-16 ([Phase 4](phase-4-audio.md) stage 4.3, Implemented); moved here from
    stage 5.1 on 2026-12-19 (Q5.16 (b)), its text unchanged:* the app creates
    the preview host as the playground does: its own worklet module, which registers
    `defineMixProcessor(AudioWorkletProcessor, globalThis)` as `MIX_PROCESSOR_NAME` and is
    bundled (the playground loads it through Vite's `?worker&url`); its own feeding worker,
    which makes the platform's `MediaAccess` and `AppPaths` there and runs
    `startMixFeeder(self, { source: createPreparedAudioSource({ access, appPaths }) })`, so the
    feed is the feeder's own; an `AudioContext` at `{ sampleRate: 48 000 }`, resumed from a user
    gesture; and `createMixPreviewHost({ context, workletUrl, feeder })`, which chooses the
    transport at runtime. The context and the worker are the app's: the host's `close` leaves
    both. The host's `stats()` carries the feed's issues once each; the app shows them and calls
    the host's `reopen(fingerprint)` once that asset's `prepared-audio` job is done; a
    `failure` (`processor-failed`, `feeder-failed`) is the app's to report and recover from with
    a new host. Phase 4 stage 4.3 *Plan* *B* is the host's public surface.

### 5.3 Export controller

- **Outcome:** export compiles a plan with originals, runs pending jobs first, renders each frame
  through `renderFrame` into `VideoEncoder`, mixes audio in a worker in chunks of about 10 seconds
  into `AudioEncoder`, and muxes with Mediabunny into a streaming `ExportSink` (architecture §11).
  Rendering pauses while `encodeQueueSize` is above a threshold. Progress and time left come from
  the frame index. Cancel deletes the partial file. `KeepAwake` is held throughout.
- **Owner:** Coder.
- **Depends on:** 5.1, Phase 2 stage 2.4, Phase 4 stage 4.2, Phase 7 stage 7.1.
- **Exit criteria:**
  - Memory stays flat during a long export (measured on a project of several minutes).
  - Cancel at any point leaves no output file.
  - The export uses the same `renderFrame` and mixer as preview; no export-only render path exists.
  - *Added 2026-12-06 ([Phase 3](phase-3-media-and-platform.md) stage 3.1 G2 and G12, Q3.14):*
    the controller runs one export at a time (two browser exports with one suggested name would get
    one file name, and the later `close` would replace the earlier file), with a test; and
    `KeepAwake` is checked against a granted lock on each platform this stage ships, by a headed
    or on-device run, since headless Chromium refuses the wake lock.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.5 G50, confirmed by the
    user):* every writer the controller opens is closed or aborted on every path, cancel and
    failure included, since an unfinished writer keeps its lock and staged file until its page
    or worker ends.
  - *Added 2026-12-10 ([Phase 4](phase-4-audio.md) stage 4.2, Implemented):* the export worker
    mixes each chunk with `audio`'s mix feed and mixer in step: `fill(plan, start, frames,
    { signal })` for the chunk (at most the feed's `maxFrames`, 480 000 frames or 10 s by
    default), then `mix(plan, start, frames, into, feed)` over the same range, with one plan
    object for the whole export; cancel aborts the fill's signal and closes the feed. `mix`
    returns the source frames the feed did not hold, which after a completed fill should be 0;
    this stage's plan decides what a non-zero count or a fill's issue does to an export
    (silence in the file or a failed export; a behaviour question for the user).

### 5.4 Export presets and smoke tests

- **Outcome:** export presets as data (resolution, frame rate, container, codecs, bitrates), filtered
  by the capability profile, and an export smoke test in the playground that exports fixture
  projects and probes the output (architecture §14.2).
- **Owner:** Coder; Planner adds the export smoke conventions to the test instructions.
- **Depends on:** 5.3.
- **Exit criteria:**
  - The output's duration and frame count match the plan, and audio starts in sync with the picture
    within one frame.
  - The file plays in a common player on the development machine.
  - A preset the capability profile does not support is not offered, and the reason is available.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G37 and G43, confirmed
    by the user):* the profile composed at start-up may hold `unknown` answers from checks that
    timed out; preset filtering asks `probeMediaCapabilities` again, which asks only what is
    still unknown (G43). Its memory is keyed by the identity of the checks and ignores the
    timeout, so if this stage asks with checks or a timeout of its own, its plan revisits that
    (G37).
  - *Added 2026-12-09 ([Phase 4](phase-4-audio.md) stage 4.1, Implemented):* export waits until
    the prepared audio of every asset its plan hears is ready (a `prepared-audio` job done, or
    answered `none` for an asset without audio), so the mixer never reads `not-prepared` during
    an export; the app submits the `prepared-audio` job only for assets whose probe found an
    audio track. A preparation can take up to its 10-minute timeout (provisional; longer for a
    long file above 64 kHz, Phase 4 stage 4.1 G5), so the smoke test's fixture projects use the
    short AAC fixtures. *(2026-12-10, [Phase 4](phase-4-audio.md) stage 4.2: the mix feed turns
    a `not-prepared` reader into silence and an issue, not a failure, so an export that did not
    wait would write silence for that sound; stage 5.3's criterion decides what an issue does.)*

## 4. Decisions already taken

- Preview and export share the plan, the renderer, and the mixer (ADR-0002, ADR-0008).
- Default output is MP4 with H.264 and AAC (architecture §11).
- The store library is Zustand or similar with Immer or similar (architecture §2), subject to Q5.1.
- `app-state` imports `core`, `engine`, `audio`, `media`, and the `platform` interfaces. It, or an
  app's worker start-up, connects `media` to the inputs `engine` and `audio` declare
  (architecture §3, §4; Phase 0 Q0.8 and Q0.11, 2026-11-26).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q5.1 | Approve Zustand and Immer (both MIT)? *(2026-12-18: options (a) to (d) below.)* | **Resolved 2026-12-19, answered as recommended:** (c) a hand-written store in Zustand's style (`getState`, `setState`, `subscribe`), no dependency; no Zustand, no Immer; architecture §2's "Immer-like" to be dropped. | 5.1: the store's interface; Q5.9 |
| Q5.2 | Which export presets does the skeleton offer? | **Resolved 2026-12-19, answered as recommended:** one preset, 1080p at 30 fps, MP4, H.264 and AAC; 720p added only if the capability profile rejects 1080p on a target. | 5.4 |
| Q5.3 | Autosave interval? *(2026-12-18: sub-choices (i) to (vi) below.)* | **Resolved 2026-12-19, answered as recommended:** (i) (a) every 60 s while there are changes not yet autosaved; (ii) (a) also after each new history entry, at most one start per 5 s; (iii) (a) never during a gesture, no transient revision written; (iv) only when changed since the last autosave; (v) never when read-only; (vi) one at a time, a tick during a write coalesced into one more. | 5.1: autosave rules; Q5.11 |
| Q5.4 | Where does the export smoke test run before Electron exists? | **Resolved 2026-12-19, answered as recommended:** in the playground with Playwright; Phase 6 moves it to Electron, the target named in architecture §14.2. | 5.4 |
| Q5.5 | Which packages may `app-state` import? | Resolved 2026-11-26 ([Phase 0 Q0.11](phase-0-workspace-scaffold.md#5-open-questions)): `core`, `engine` (root and catalog), `audio`, `media`, and the `platform` root; never `@moviemaker/platform/browser` or `fonts`. | 5.1 |
| Q5.6 | Does `app-state` depend on React for the hooks architecture §14.1 promises the apps? | **Resolved 2026-12-19, answered as recommended:** (d) no React in `app-state`: the store exposes `getState` and `subscribe`, and each app writes its hooks over `useSyncExternalStore`; revisited at Phase 6, when a second React app exists. | 5.1: the store's interface, the package's manifest and lint rows (Q5.9) |
| Q5.7 | Where does a browser asset location (`opfs:media/…`) go, schema version 1 being frozen with no browser key in `AssetPlatform`, and every asset needing at least one location? | **Resolved 2026-12-19, answered as recommended:** (a) under the key of the operating system the browser runs on (`core` treats locations as opaque); schema version 1 unchanged; another app on that system finds the asset missing and relinks it by fingerprint. | 5.1: the document controller's open and save, the playground's media import |
| Q5.8 | Does stage 5.1 need a platform adapter interface change, an Electron IPC channel, or an Android permission? | **Resolved 2026-12-19, answered as recommended:** (a) confirmed: no adapter interface change, no IPC channel, no Android permission; the document controller takes `ProjectFiles`, `AppPaths`, and `MediaAccess`. | the plan's interface (document controller over `ProjectFiles` and `AppPaths`) |
| Q5.9 | Approve the manifest, tsconfig, lockfile, and lint changes stage 5.1 makes? | **Resolved 2026-12-19, answered as recommended:** (a) approved for the answers taken (Q5.1 (c), Q5.6 (d)): only the playground declaring `@moviemaker/app-state` (its `package.json`, its `tsconfig.json` reference, the lockfile's workspace link); no lint row. | 5.1's first session |
| Q5.10 | Is the store and document-controller shape a new architectural pattern, or in conflict with an active ADR? | **Resolved 2026-12-19, answered as recommended:** (a) no new pattern, no conflict with an active ADR; no ADR. | the plan's interface |
| Q5.11 | The recovery copy: location, format, naming, how "newer than the saved file" is decided, when it is discarded, what restore offers. | **Resolved 2026-12-19, answered as recommended:** the (a)s, newer by (a): one copy per app in `AppPaths.store('recovery')`, in the `.mmproj` format, with a small record of the saved file it belongs to; it exists only while there are unsaved changes, so its existence is "newer"; discarded after Save or Save As, on a discarding Close, New, or Open, and on a declined restore; restore (as an unsaved document) or discard offered. | 5.1: autosave and restore rules |
| Q5.12 | The document lifecycle: unsaved changes on New, Open, or Close; the dirty flag; the document's identity; undo history after Save; Save on a read-only or invalid file. | **Resolved 2026-12-19, answered as recommended:** the (a)s: New, Open, and Close answer `unsaved-changes` unless the app passes `{ discard: true }` (the prompt is the UI's); dirty means the current revision is not the last saved one; history is kept after Save; a read-only project refuses Save and Save As, following ADR-0010 (a read-only project is never written, Save As included), the specification §1 sentence "Save As writes a separate editable project" to be corrected in a draft by the Planner for the user's approval; an invalid file does not open (ADR-0010, not a choice). | 5.1: the document controller's interface |
| Q5.13 | Writers and locks: G49 (`.crswap`), G50 (every writer closed or aborted), G51 with Phase 4 Q4.14 (a) (one lock rule or two), and how the start-up sweep reaches `app-state`. | **Resolved 2026-12-19, answered as recommended:** G49 (b) leave `.crswap` files alone; G50 (a) every writer `app-state` opens is closed or aborted on every path; G51 (b) two rules: a writer whose lock request fails refuses, a reader still reads unlocked, and where Web Locks do not exist writers proceed as today; sweep (b) the controller takes a sweep function from the app and runs it before any writer opens. | 5.1: the controller's start-up; the browser writer (`platform/browser`) |
| Q5.14 | How does the app expose the composed capability profile (G40), and how does the engine worker order the frame source against the probe (G41)? | **Resolved 2026-12-19, answered as recommended:** G40 (a) a read-only store slice set by `app-state`'s start-up; G41 (a) the worker creates the source after the probe and disposes it at once if a `dispose` came first. | 5.1: the capability slice; the playground's `engine.worker.ts` |
| Q5.15 | The media job worker: who starts and ends it, restart on `error` (G58), G55, G56, and disposing the cache at close (G62). | **Resolved 2026-12-19, answered as recommended:** (a) `app-state` starts it from a worker factory the app passes, restarts it at most 3 times per session, then reports a diagnostic; it alone submits jobs, from its own fingerprint map; at close the worker's `dispose`, which must also dispose its caches (a `media` change), best effort. | 5.1: the job seam; `media`'s job host |
| Q5.16 | The audio side: who creates the preview host and its feeding worker, where feed issues go, `reopen` after preparation, and recovery from a host `failure`. | **Resolved 2026-12-19, answered as recommended:** (b) 5.1 builds only the job-side half (feed issues as diagnostics, `reopen` once the job is done); the host's creation and its recovery by a new host go to stage 5.2 with the playback controller, and the stage 5.1 criteria of 2026-12-16 move with them. | 5.1's scope; 5.2's plan |
| Q5.17 | Notices, diagnostics, and selection: what 5.1 decides. | **Resolved 2026-12-19, answered as recommended:** (a) 5.1 fixes only the slices' shapes (a bounded notice list, a bounded and de-duplicated diagnostic list with a kind, a set of clip IDs); durations, wording, and which notices exist are Phase 6's. | 5.1: the store's slices |
| Q5.18 | Does the store own the playhead and playback state, or does stage 5.2's controller? | **Resolved 2026-12-19, answered as recommended:** (b) stage 5.2's controller owns the playhead and playback state, outside the store; the store holds document state only. | 5.1: the store's slices; 5.2's plan |
| Q5.19 | The specification says nothing about autosave, the recovery copy, or the unsaved-changes prompt (architecture §6 does). Add it? | **Resolved 2026-12-19, answered as recommended:** (a) yes: the Planner drafts specification §1 text on autosave, restore, and the unsaved-changes prompt from the answers to Q5.3, Q5.11, and Q5.12, for the user's approval. | 5.1's Complete, not its start |
| Q5.20 | An opened, restored, or new project's assets carry fingerprints another run computed, and G56 lets the app pass only fingerprints it computed. Who probes them? *(2026-12-18, from the Plan's *B3*.)* | **Resolved 2026-12-19, answered as recommended:** (a) the session probes each asset's location under `assetPlatform` at `background` priority when a document is opened, restored, or created, and records only the fingerprints that match; a mismatch or a failure is a `job` diagnostic; the relink is Phase 8's. | 5.1: the session's fingerprint records (*B3*); 5.2's prepared audio on an opened project |
| Q5.21 | `core` has no function that makes an empty project. Where does New's project come from? *(2026-12-18, from the Plan's *B5*.)* | **Resolved 2026-12-19, answered as recommended:** (a) in 5.1 the app passes New's project to `newDocument` (the playground builds it, as its `fixtures.ts` `emptyProject` does); a shared default goes to `core` or `app-state` in Phase 6, once the specification names the defaults. | 5.1: `DocumentController.newDocument` (*B2*) |
| Q5.22 | Same-origin tabs or windows share OPFS and so the one recovery copy (RC1): each tab's autosave replaces the other's copy, and one tab's Save or discarding Close deletes the copy holding the other's changes. What does 5.1 do? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (a) left as a known limit of 5.1, written in *I*; revisited in Phase 6, Electron running one window. | 5.1: RC1 (C3) |
| Q5.23 | An unanswered recovery offer is lost when the user creates or opens another document and edits it: RC1's one copy is replaced by that document's first autosave. What protects it? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (c) New and Open answer `unsaved-changes` while an offer is pending, as for a dirty document; with `{ discard: true }` they delete the copy, as a declined offer does. | 5.1: DC8's pending-offer case and RC5 (C3, where the offer is built) |
| Q5.24 | A restore onto a saved file that has since become newer-schema (written by a newer app): the restored document's Save would overwrite the newer file, against ADR-0010. What does restore do? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (b) restore reads the record's file; if it opens read-only (or cannot be read), the restored document gets `file` undefined, so its Save is Save As. | 5.1: RC4 and RC8 (C3) |
| Q5.25 | A recovery copy written by a newer app version (the user then installed an older one) parses as read-only, which *B2* does not cover. What does the offer allow? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (b) restore opens it read-only (play and export only), with `file` undefined, and keeps the copy. Whether `RecoveryOffer` gains `readOnly?: ReadOnlyReason` ("may" in the option; not in *B2* as accepted) is put to the user as Q5.26. | 5.1: RC3, RC4 (C3) |
| Q5.26 | Q5.25 (b) restores a newer-schema recovery copy read-only, but *B2*'s `RecoveryOffer`, accepted as written, cannot say so before the restore. Does the offer carry a read-only indication? *(2026-12-19, from the Plan's finalisation, RC3 and *K*.)* | **Resolved 2026-12-21, answered as recommended:** (b) add `readOnly?: ReadOnlyReason` to `RecoveryOffer`, set from `core`'s parse of the copy at start-up (RC3), undefined for an editable or unrestorable copy; the one field beyond *B* as accepted, added to *B2* with a dated note. Session C3 now needs only C2. | 5.1: session C3 only (RC3, RC4, *B2*'s `RecoveryOffer`) |

### Options

Each question's options with their consequences. The "Waits for Qx" marks were removed on
2026-12-19, when the questions were answered, except Q5.26's. What this run did not check
against the code is said beside the question.
Every question was answered on 2026-12-19, as recommended; each paragraph keeps its options, led
by the answer. Q5.2 and Q5.4 have no paragraph here: their answers are in the table.

**Q5.1 (Zustand and Immer).** *Answered 2026-12-19: (c), a hand-written store, no Immer.*
Verified (2026-12-18, `npm view`, recorded by the Planner):
Zustand 5.1.0 is MIT, has no dependencies, declares `react`, `immer`, and
`use-sync-external-store` as optional peers, ships ESM through `exports`, and has a React-free
entry point, `zustand/vanilla`; Immer 11.2.15 is MIT, has no dependencies, is marked
side-effect-free, and is 1.1 MB unpacked; neither has an install script, so `allowBuilds`
stays empty. `core`'s commands already return new immutable revisions and its history keeps
them, so the store's own state is a few references (revision, history, selection, notices,
diagnostics) that object spreads update without a draft library. **(a) Zustand
(`zustand/vanilla`) and Immer:** the architecture's §2 wording as written; Immer adds a
dependency whose job `core` already does. **(b) Zustand's `zustand/vanilla` without Immer:** one
dependency, React-free, with middleware (devtools, persist) available later; architecture §2
amended to drop "Immer-like". **(c) A hand-written store** (`getState`, `setState`,
`subscribe`, in Zustand's style; a few dozen lines, tested in Node): no dependency, no lockfile or
lint change for `app-state`; architecture §2's "Zustand-like" still holds, "Immer-like" dropped.
**(d) Zustand with its React binding (`zustand`):** needs React in `app-state` (Q5.6 (a) or
(b)). **Recommended: (c)**, or (b) if the user prefers a maintained library; either way no
Immer. The original recommendation "Yes" is withdrawn in favour of this choice.

**Q5.3 (when autosave runs).** *Answered 2026-12-19: (i) (a), (ii) (a), (iii) (a), (iv) yes,
(v) yes, (vi) yes.*
Sub-choices, each needed by the plan:
(i) *Interval:* **(a)** 60 s while the document has changes not yet autosaved; (b) 30 s;
(c) 120 s. (ii) *"Significant commands"* (architecture §6): **(a)** every new history entry
(one per gesture or compound operation, as `core`'s history counts them), debounced so that at
most one autosave starts per 5 s; (b) a named list of commands (add, remove, reorder clips; add
media); (c) none, the interval alone. (iii) *A gesture in progress:* **(a)** the autosave waits
until the gesture ends and never writes a transient revision; (b) it writes the last committed
revision while the gesture continues (serialisation on the main thread may cost the gesture a
frame). (iv) *Only when changed since the last autosave* (by revision identity): **yes**.
(v) *Never when read-only:* already an exit criterion; confirm. (vi) *One autosave at a time:*
a tick while one is writing is coalesced into one more after it. **Recommended: (i) (a),
(ii) (a), (iii) (a), (iv) yes, (vi) yes.** Verified at `e320c50`
(`packages/core/src/history/history.ts`): `History` is immutable, with `past`, `present`,
`future`, `limit`, and an optional `gesture` (`base`, `transient`); `currentRevision` gives the
revision to draw. So "a new history entry" is a new `present` object, "a gesture in progress" is
`gesture` being set, and the dirty flag of Q5.12 (a) compares `present` with the last saved
project by identity; the store needs no history of its own beyond `core`'s.

**Q5.6 (React).** *Answered 2026-12-19: (d), no React in `app-state`.*
The notes record that `tools/lint/package-boundary.test.ts` asserts every
package, `app-state` included, rejects `react`, and that `allowedImports['app-state']` holds no
third-party import; the playground already depends on `react`, `react-dom`, and `@types/react`.
**(a) React and `@types/react` in `app-state`, hooks in its root:** `packages/app-state/package.json`,
`allowedImports['app-state']` in `eslint.config.js`, that test's block, and the lockfile change;
the store's Node tests then need React (and a renderer for hook tests: a further dependency
question). **(b) A separate entry point `@moviemaker/app-state/react`:** as (a), plus an
`exports` entry, an `entryIsolation` row, and their lint tests; the root stays React-free.
**(c) A new package for the hooks** (or `ui-kit`): a new package row in architecture §4 and every
table in `eslint.config.js`; not checked whether `ui-kit` may import `app-state`. **(d) No React
in `app-state`:** the store exposes `getState` and `subscribe`; each app writes its few hooks
over React's `useSyncExternalStore`; no lint or manifest change; architecture §14.1 ("both apps
use them through React hooks") still holds, the hooks being the apps'. Two apps would each carry
the same few lines until Phase 6 or 9 moves them. **Recommended: (d).**

**Q5.7 (browser asset location).** *Answered 2026-12-19: (a), the running operating system's
key.*
Verified at `e320c50`: `AssetPlatform` is
`'windows' | 'macos' | 'linux' | 'android'` and `AssetLocations` a partial record over it,
"opaque strings to `core`" (`packages/core/src/model/asset.ts`); the version-1 schema accepts any
non-empty string under those four keys, rejects any other key (`unrecognized-key`), and rejects an
asset with no location at all (`too-few`; `packages/core/src/project-file/schema.ts`). So an asset
cannot be saved with its location kept only outside the file. **(a) Under the running operating
system's key:** the playground writes `opfs:media/…` under `windows`, `macos`, or `linux` as the
browser reports it (how it learns the system is the plan's; not checked); no schema change; the
file reopens in the same browser profile; a desktop app on that system (Phase 6, not built) finds
no file at that string, treats the asset as missing, and relinks it by fingerprint (ADR-0005),
replacing the string. The cost is a key whose meaning is stretched from "a path on this system" to
"a location some app on this system gave". **(b) Schema version 2 with a `browser` key:** a
migration from version 1, a stored version-1 fixture, an older app unable to open the new files
(ADR-0010), and an origin-private path in a file meant to travel; a schema change, so the user's
(*What to ask before doing*). **(c) Outside the file plus a placeholder** under an OS key to pass
`too-few`: worse than (a), with an index to keep. **(d) The playground saves no imported asset in
5.1** (fixture media only, whose locations the plan names): defers the question to the first
product that runs in a browser. **Recommended: (a)**, or (d) if the user wants no stretched key
at all.

**Q5.8 (adapter interfaces, IPC, permissions).** *Answered 2026-12-19: (a), none.*
The six interfaces are frozen (Phase 3 Q3.2).
Stage 5.1 runs in the playground, so it adds no Electron IPC channel and no Android permission.
Verified at `e320c50` (`packages/platform/src/project-files.ts`, `app-paths.ts`, `writer.ts`):
`ProjectFiles` has `list`, `chooseToOpen` (browser: `unsupported`, the UI picks from `list`),
`chooseToSave` (browser: a new unused location, no UI), `read`, and `write(location, text)`,
which replaces the file atomically; each `ProjectEntry` carries `modified`. `AppPaths` has the
area `'recovery'`, whose `AppStore` offers `location`, `create` (a `ByteWriter` with `close` and
`abort`; the name is listed only once `close` resolves), `list` (with `modified`), and `delete`,
but no read: a recovery copy is read through `MediaAccess.open(store.location(name))`, so the
document controller takes `MediaAccess` as well as `ProjectFiles` and `AppPaths`. No operation
stage 5.1 needs is missing; `ProjectFiles` has no delete, which nothing here needs. **(a) Confirm
none.** (b) An addition the user wants anyway (a `ProjectFiles.read` of the recovery area, say):
not needed. **Recommended: (a).**

**Q5.9 (manifests, tsconfig, lockfile, lint).** *Answered 2026-12-19: (a), the playground's
three rows only.*
Under the recommendations (Q5.1 (c), Q5.6 (d)):
`apps/playground/package.json` (`"@moviemaker/app-state": "workspace:*"`),
`apps/playground/tsconfig.json` (a reference to `packages/app-state`), and `pnpm-lock.yaml`
(the importer's link). The notes record that apps may import every entry point, so
`eslint.config.js` needs no row for the playground; Vitest already has `app-state` as a Node
project. Q5.1 (c), answered 2026-12-19: no third-party dependency in `app-state`, so no
manifest or `allowedImports['app-state']` row (Q5.1 (a) or (b) would have added `zustand`, and
`immer` for (a), to both). Q5.6 (d), answered 2026-12-19: no React row; the Q5.6 paragraph
keeps the other options' deltas. **(a) Approve the rows for the answers taken.** (b) Approve
none; the playground does not use `app-state` in 5.1 (its tests in Node only), which leaves the
start-up criteria (sweep, job worker, capability profile) unchecked in a browser.
**Recommended: (a).**

**Q5.10 (pattern, ADRs).** *Answered 2026-12-19: (a), no conflict, no ADR.*
Checked against the ADR titles and the conventions in `AGENTS.md`:
ADR-0002 (preview and export consume only the plan): the store's transient revisions are compiled
like any other, no conflict; ADR-0005 (fingerprints): Q5.7 (a) keeps references by fingerprint;
ADR-0008 (shared mixer): the feed stays in workers; ADR-0010 (versioning): the read-only rule is
the stage's criterion. Ports injected into a controller are architecture §13.1's adapter pattern;
a worker factory passed by the app keeps the worker files the app's (Phase 3 Q3.28). **(a) No
conflict, no ADR.** (b) An ADR for the store's shape, if the user wants the transient-revision
rule recorded beyond architecture §6. **Recommended: (a).** ADR-0010's *Decision* was read in this run (Q5.12); the other ADR bodies
were not, beyond their titles and the conventions quoted in `AGENTS.md`.

**Q5.11 (recovery copy).** *Answered 2026-12-19: the (a)s (format, count, restore offers),
newer by (a).*
*Location:* `AppPaths.store('recovery')` (architecture §13.1, from the
notes). *Format:* **(a)** the `.mmproj` format through `core`'s serialiser, validated by its
parser on restore (an invalid copy is offered only for discarding); (b) a format with the undo
history, which no current function writes. *Count:* **(a)** one per app (one document is open at
a time); (b) one per document, keyed by an identity the document would need. *Newer than the saved
file:* **(a)** the copy exists only while there are unsaved changes (deleted after every
successful Save and on a discarding Close), so its existence is the answer, with a record of the
saved file's location and name for the prompt; (b) compare the copy's `modified` (`StoredFile`)
with the saved file's (`ProjectEntry`, from `ProjectFiles.list` or `read`), both offered
(Q5.8), which fails when another editor or a clock change intervenes; (c) both: the copy offered
only if it exists and is not older than the saved file, so a file saved later elsewhere wins. *Discarded:* after a successful Save or Save As; on Close, New, or Open that discards
changes; on a declined restore. *Restore offers:* **(a)** restore (opens it as an unsaved
document whose Save writes to the recorded location through `ProjectFiles.write`, or is Save As
if there is none) or discard; (b) also "later", keeping the copy. *Writing it:* `AppStore.create`
under one fixed name; whether a `close` over an existing name replaces it is the browser
writer's documented behaviour (Phase 3 Q3.15), not re-checked here for the other platforms.
**Recommended: the (a)s, newer by (a).** Q5.3 answered 2026-12-19.

**Q5.12 (lifecycle).** *Answered 2026-12-19: the (a)s; Save and Save As refused on a read-only
project, following ADR-0010; the specification §1 wording is for the Planner to draft a
correction to, for the user's approval.*
*Unsaved changes:* **(a)** New, Open, and Close answer `unsaved-changes`
unless called with `{ discard: true }`; the prompt is the UI's (Phase 6); (b) the controller takes
an injected `confirmDiscard()` callback. *Dirty:* **(a)** the current revision is not the last
saved one (undoing back to it is clean); (b) any command since Save. *Identity:* the saved file's
location from `ProjectFiles`, or none for a new document, whose Save is Save As. *History after
Save:* **(a)** kept; (b) cleared. *Read-only* (specification §1: "it cannot be edited or saved"; Phase 6 Q6.6; ADR-0010:
"`serializeProject` refuses any project whose `schemaVersion` is not the app's own"): Save and
Save As refused, play and export allowed, as the criterion says; Save As cannot make an editable
copy, since the specification's "Save As writes a separate editable project" (§1) is read with the
next line's "cannot be … saved". *An invalid file:* not a choice: ADR-0010 rejects an editable
file that fails validation "with a typed error naming the JSON path of each problem", and a newer
file whose known fields fail "does not open"; the controller answers that error and the UI shows
it. **Recommended: the (a)s.** Checked at `e320c50`: specification §1 and ADR-0010's *Decision*.

**Q5.13 (writers and locks).** *Answered 2026-12-19: G49 (b), G50 (a), G51 (b), sweep (b).*
*G49:* (a) the sweep also removes a `.crswap` file whose staged
file is gone, under the same Web Lock test; **(b)** leave them alone, as architecture §13.1 says
of `.crswap` files, until a measurement shows one left behind. Not checked: how Chrome names and
reclaims them. *G50:* **(a)** every writer `app-state` opens is closed or aborted on every path, with
tests; stage 5.3 does the same for export. Verified at `e320c50`: Save and Save As go through
`ProjectFiles.write(location, text)`, one call with no writer object, so in 5.1 the writers are
the recovery copy's `AppStore.create` (and any other `AppStore` file the plan adds). *G51 with Phase 4
Q4.14 (a):* (a) one rule, both refuse: a reader whose lock request fails answers an error, so a
sound plays as silence with an issue (Q4.14 (a) reversed); **(b)** two rules: a writer refuses
(another tab's start-up sweep could otherwise delete its live staged file and lose a Save), a
reader reads unlocked (an evicted file is detected as an error, nothing is lost); (c) one rule,
both proceed unlocked (as now). Where Web Locks do not exist at all (the sweep answers
`unsupported`) writers proceed as today; confirm. *The sweep's seam:* (a) the app runs
`sweepStagedFiles` before creating the controller and passes the result for a diagnostic;
**(b)** the controller takes a sweep function (typed by `app-state` itself, so it imports nothing
from `@moviemaker/platform/browser`) and runs it before any writer opens, the job worker's
included (Q5.15); (c) the app runs it and `app-state` never knows. **Recommended: G49 (b),
G50 (a), G51 (b), sweep (b).**

**Q5.14 (capability profile).** *Answered 2026-12-19: G40 (a), G41 (a).*
*G40:* **(a)** a read-only store slice that `app-state`'s
start-up fills from the parts the app hands in (architecture §9, Phase 3 Q3.27), refreshed by a
later re-probe (stage 5.4, G43); (b) a function on the controller; (c) a value the app passes in
and keeps. The playground's `globalThis.__moviemakerCapabilityProfile` goes; its specs that read
it (`capabilities.spec.ts`) then read the store through a test hook the plan names (not checked
in this run). *G41:* **(a)** the engine worker creates the frame source only after the probe, and
a `dispose` that arrives first marks the worker so the source is disposed as soon as it exists;
(b) the source is created at once and its decoder count set later (a change to `media`'s
interface). **Recommended: (a), (a).**

**Q5.15 (job worker).** *Answered 2026-12-19: (a).*
**(a)** `app-state` starts the worker from a factory the app passes (the
worker file stays the app's), after the sweep; on its `error` it terminates and restarts it, at
most 3 times per session, resubmitting each job in flight once, then reports a diagnostic and
answers further jobs as failed; it keeps one location and the probed rotation per fingerprint
(G55) and submits only fingerprints it computed (G56); at close it sends a `dispose` so the cache
writes its recency index (G62), best effort since a closing page may not wait. (b) The app starts
the worker and hands `app-state` a client; restart and dispose are the app's, written once per
app. **Recommended: (a).** Verified at `e320c50` (`packages/media/src/jobs/client.ts`, `host.ts`):
`MediaJobClient.dispose()` posts `{ type: 'dispose' }`, and the worker's host then cancels its live
jobs and refuses new ones, but does not call the thumbnail or prepared-audio cache's own
`dispose()` (which writes the recency index) and sends no answer. G62 therefore needs a `media`
change: the host's `dispose` also disposes both caches, and, if the app is to wait, a worker
message saying so (a protocol addition; not an adapter interface). Whether a closing page waits
for it is not checked; the plan treats it as best effort.

**Q5.16 (audio side).** *Answered 2026-12-19: (b), the job-side half only.*
(a) Stage 5.1 also creates the preview host and its feeding worker
through factories from the app, recovers from a `failure` with a new host (once, then silence
and a notice), and forwards the host's issues. **(b)** 5.1 builds only the job-side half: feed
issues become diagnostics, and `reopen(fingerprint)` is called once that asset's
`prepared-audio` job is done; the host's creation, recovery, and the user gesture that resumes
the context go to stage 5.2, whose controller drives the host. **Recommended: (b)**; the
stage 5.1 criteria of 2026-12-16 then move to stage 5.2 when the user agrees.

**Q5.17 (notices, diagnostics, selection).** *Answered 2026-12-19: (a), shapes only.*
**(a)** 5.1 fixes only the shapes: notices a list
bounded at a number the plan names, oldest dropped, each with an optional undo that calls the
store's own undo; diagnostics a bounded list, de-duplicated by key, with a kind (`document`,
`platform`, `job`, `feed`, `engine`); selection a set of clip IDs. Expiry, wording, which
notices exist, and where they show are Phase 6's. (b) Decide durations and the notice catalogue
now. **Recommended: (a).**

**Q5.18 (playhead).** *Answered 2026-12-19: (b), the controller owns it.*
(a) The store holds the playhead and the playing state, and stage 5.2's
controller writes them, which re-renders subscribers up to the display rate. **(b)** The
controller owns playback state outside the store and publishes the playhead through its own
subscription; the store holds document state (revisions, history, selection, notices,
diagnostics, capabilities). **Recommended: (b).** 5.2's plan revisits this if its interface needs
otherwise.

**Q5.19 (specification).** *Answered 2026-12-19: (a).*
**(a)** The Planner drafts specification §1 text on autosave,
restore, and the unsaved-changes prompt from the answers, for the user's approval; (b) leave
them to architecture §6. **Recommended: (a).**

*Draft of specification §1 text (2026-12-22, step P), **a draft for the user's approval, not
applied; the specification is the user's.*** Written from Q5.3, Q5.11, Q5.12, Q5.23 to Q5.26,
and stage 5.1 as built (`d1bc95e`). Two changes to §1's bullets:

1. Replace the bullet "**Save** updates the current project. **Save As** writes a separate
   editable project under a different name or location." with:

   > - **Save** updates the current project; a project never saved asks for a name and place,
   >   as Save As does. **Save As** writes the current edit as a separate editable project
   >   under a different name or location, which becomes the current project. A project that
   >   opened read-only cannot be saved, with Save As or otherwise (see below).

2. Add after the read-only bullet:

   > - **Autosave and recovery.** While a project has unsaved changes, MovieMaker keeps a
   >   recovery copy of its latest edit: a few seconds after each edit, undo, or redo, and at
   >   least once a minute. The copy never replaces the saved project, and it is removed when
   >   the project is saved, when its changes are discarded, or when undo or redo returns it to
   >   its saved state. If MovieMaker closes without saving, the next start offers to restore
   >   that work; restoring opens it with unsaved changes, and discarding removes the copy. A
   >   restored project saves to its original file unless that file is gone, or now opens
   >   read-only, or cannot be known for sure, in which case Save asks for a new name and place.
   >   A recovery copy from a newer version of MovieMaker restores read-only, and the offer says
   >   so. Changes made in the last few seconds before a crash may be lost.
   > - **Unsaved changes.** New Project, Open Project, closing the project, and restoring a
   >   recovery copy ask before discarding unsaved changes; while a recovery offer is waiting,
   >   New Project and Open Project ask before discarding it.

Notes for the user: the first replacement corrects the conflict recorded in *K*, *Conflicts*
(ADR-0010: a read-only project is never written, Save As included; Q5.12 (a)). The timings
("a few seconds", "once a minute") are Q5.3's 5 s and 60 s, kept unnumbered as product text;
the provisional numbers stay in architecture §6. Two tabs or windows sharing one copy (Q5.22
(a)) is a known limit and is left out.

**Q5.20 (an opened project's fingerprints).** *Answered 2026-12-19: (a), the session probes.*
Stage 5.1's G56 (Phase 3 stage 3.5) says the app
passes to a job only fingerprints it computed, and Phase 4 stage 4.1 D3 relies on it: the
prepared-audio reader answers `not-prepared` for a malformed fingerprint, so a job submitted for
one would fail `invalid-input`. An opened file's `Asset.fingerprint` was computed by another run,
perhaps on another device, and its file may have changed since. **(a)** The session probes each
asset's location under `assetPlatform` (Q5.7) through its own `media.probe` at `background`
priority when a document is opened, restored, or created, and records a fingerprint only when the
probe answers the same one; a different fingerprint, a missing location, or a failed probe is a
`job` diagnostic, and that asset's thumbnail and prepared-audio jobs are refused
`unknown-fingerprint` until the user relinks it (Phase 8). Cost: one probe per asset per open,
which reads the file to fingerprint it (`fp1`), at background priority. (b) The app probes them
itself through `media.probe`; `app-state` adds nothing, and each app writes the same loop. (c)
The session trusts a fingerprint read from a valid project file (G56 narrowed to "computed or
read from a file `core` validated"); no probe, but a moved or changed file is found only when a
job fails. **Recommended: (a)**, so that stage 5.2's prepared audio works on any opened project
without each app writing the loop. Not checked: the time `fp1` takes on a large video.

**Q5.21 (the empty project).** *Answered 2026-12-19: (a), the app passes it.*
Checked at `e320c50`: `core`'s root re-exports `model/index.ts`,
whose only functions are `asAssetId` and `asClipId` (types otherwise), and its commands
(`commands/index.ts`) all take an existing project; no function makes a new one. The playground
builds its fixture projects with its own `emptyProject(id, aspect, background, fit?)`
(`apps/playground/src/fixtures.ts`). Specification §1 says only that "**New Project** creates an
empty editable project" and that Fit "is the initial default" Media Fit; it names no default
aspect ratio, background colour, or music track. **(a)** In 5.1 `newDocument(project)` takes the
project from the app (the playground builds it); a shared default goes to `core` or `app-state`
in Phase 6, once the specification names the defaults. (b) `app-state` exports
`createEmptyProject(id)` now, with defaults the user approves here (Fit, an aspect, a background,
the tracks schema version 1 requires). (c) `core` exports it (pure, beside the model), with the
same approval; a new `core` function, no schema change. **Recommended: (a)**: the defaults are
product behaviour (specification §1), and nothing in 5.1 needs them shared.

**Q5.22 (two tabs or windows).** *Answered 2026-12-19: (a), a known limit of 5.1.*
Same-origin tabs share OPFS, so the browser `AppPaths` gives
them the one recovery copy (RC1: one per app, not per document or session). Each tab's start-up
sweeps (another tab's live staged files are kept, their locks being held) and may offer the same
copy; each tab's autosave replaces the other's copy (last write wins); one tab's Save or
discarding Close deletes the copy holding the other tab's changes, rewritten only at that tab's
next change (AS3). Two tabs on one saved file both write it, the last Save winning with no
conflict check (`ProjectFiles` has none). **(a)** Leave it: a known limit of 5.1, written in *I*;
no code. Cost: in a browser, a user with two tabs can lose the changes of one after a crash.
(b) One session per app, held by a Web Lock the app takes and passes in (`app-state` reads no
`navigator`, DH2); a second tab opens read-only or is refused. Cost: a new session option in
*B3* (a *B* change), the playground's lock code, and a Chrome spec over two tabs; whether the
lock is a port or a platform adapter interface change is itself for the user (AGENTS.md *What to
ask before doing*). (c) One recovery copy per session, named by a session ID, and start-up offers
every copy whose session holds no lock. Cost: `recovery()` becomes a list (a *B2* change), RC1
and RC3 rewritten, a lock per session as in (b). **Recommended: (a)** in 5.1, revisited in
Phase 6, where Electron is to run one window and the question is whether the browser build needs
more. Blocks: under (a) nothing beyond RC1 as written; under (b) or (c), C3, C4, and C9.

**Q5.23 (an unanswered recovery offer).** *Answered 2026-12-19: (c).*
The offer stays until `restore` or `discardRecovery`
(RC5), but RC1's one copy is replaced by the first autosave of any other document the user
creates or opens and edits, so ignoring the offer loses it without a prompt. (a) As written: the
next autosave replaces it. Cost: a silent loss of the recovered changes. (b) No autosave while an
offer is pending. Cost: the new document is unprotected until the offer is answered, which the
UI may never force. **(c)** New and Open answer `unsaved-changes` while an offer is pending, as
for a dirty document; called with `{ discard: true }` they delete the copy and its record, as a
declined offer does (RC5). Cost: one more case in DC8 and its tests; the UI's existing
unsaved-changes prompt covers it, no *B* change. **Recommended: (c)**, so that losing the copy is
always the user's choice through the UI's prompt (DC8). Blocks: DC8's pending-offer case and
RC5, landed in C3 with the offer.

**Q5.24 (a restore onto a file now newer).** *Answered 2026-12-19: (b).*
Opening a read-only project writes no copy (RO4,
RC6), so a pending copy stays (RC1). If the copy's record names a saved file that a newer app has
since rewritten, a restore opens the version-1 copy as an editable document with that `file`, and
its Save would replace the newer file: ADR-0010's newer file is "never written back" by an older
app. (a) As written. Cost: a Save loses the newer file's content without a word. **(b)** Restore
reads the record's file through `ProjectFiles.read` and `parseProjectFile`; if it opens read-only
(or fails to read, RC8), the restored document gets `file` undefined, so its Save is Save As.
Cost: one read and parse per restore; no *B* change (`RecoveryOffer.file` stays the record's).
(c) The offer is then not restorable (discard only). Cost: the user's unsaved changes are lost.
**Recommended: (b)**, which keeps both the newer file and the changes. Blocks: RC4 and RC8 (C3).

**Q5.25 (a newer-schema recovery copy).** *Answered 2026-12-19: (b); the optional
`RecoveryOffer.readOnly` field is put to the user as Q5.26.*
A copy `core` refuses is offered with
`restorable: false`, for discarding only (RC3). A copy written by a newer app (the user then
installed an older one) parses with `readOnly`, which *B2* does not cover. (a) `restorable:
false`: discard only; if ignored it stays until the next autosave replaces it (Q5.23). Cost: the
changes cannot even be seen in this app. **(b)** Restore opens it read-only (play and export
only, RO1, RO6), with `file` undefined, and keeps the copy (no autosave for it, RO4, so it is
never replaced from this document); `RecoveryOffer` may gain `readOnly?: ReadOnlyReason` so the
UI can say so before restoring (a *B2* change, shown with *B*'s acceptance). Cost: one field and
one case in RC3 and RC4. **Recommended: (b)**, which loses nothing. Blocks: RC3, RC4, *B2*'s
`RecoveryOffer` (C3).

**Q5.26 (a read-only indication on the recovery offer).** *Answered 2026-12-21: (b).* Q5.25 (b)
restores a copy written by a newer app as a read-only document (RO1, RO6) and keeps it, and its
option said `RecoveryOffer` "may gain" `readOnly?: ReadOnlyReason`. *B2*, which the user
accepted as written on 2026-12-19, has no such field: `RecoveryOffer` is `file`, `modified`, and
`restorable`. Adding it is an interface change beyond *B*, so it is asked here rather than
made. (a) No field: the offer is built as in *B2*, and the UI learns that the restored document
is read-only only after `restore`, from `OpenDocument.readOnly`. Cost: the restore prompt cannot
warn the user that the restored project will open for play and export only; nothing to change.
**(b)** Add `readOnly?: ReadOnlyReason` to `RecoveryOffer`, set at start-up from `core`'s parse
of the copy (RC3), undefined for an editable or unrestorable copy. Cost: one optional field;
cases in RC3's and RC4's tests (`recovery.test.ts`, `session.test.ts`); no other change (the
parse already runs at start-up for `restorable`). **Recommended: (b)**, so that the UI can say
so before the user restores. Blocks: session C3 only (RC3, RC4); the sessions after C3 in
*F*'s order wait for C3 itself, not for this answer, and C1, C2, and C6 to C8 not at all.

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-26 | Q5.5 resolved through Phase 0 Q0.11. |
| 2026-11-27 | Stage 5.1 gains an exit criterion on read-only projects (Phase 6 Q6.6). |
| 2026-12-03 | Stage 5.1 notes, from Phase 3 stage 3.1, that schema version 1 has no `AssetPlatform` key for the browser. |
| 2026-12-06 | From Phase 3 Q3.14 (stage 3.1's gaps): stage 5.1 runs the staged-file sweep at start-up (G1); stage 5.3 runs one export at a time (G2) and checks `KeepAwake` against a granted lock (G12). |
| 2026-12-08 | Phase 3 stage 3.5 implemented: stage 5.1's sweep criterion notes the function as built, and a note records the job worker's start-up and the gaps proposed for this stage. |
| 2026-12-09 | Phase 3 Complete; the user confirmed the placements of its gaps: stage 5.1 gains G40, G41, G49 to G51, G55, G56, G58, and G62; stage 5.2 G46; stage 5.3 G50; stage 5.4 G37 and G43. |
| 2026-12-09 | Phase 4 stage 4.1 Implemented: stage 5.1 gains the prepared-audio job and reader's connection to the mixer, Phase 4 D3 (a malformed fingerprint answered `not-prepared`), and Phase 4 Q4.14's revisit with G51 if ratified; stage 5.4 gains export waiting for prepared audio and the job submitted only for assets with audio. |
| 2026-12-09 | Phase 4 Q4.14 answered (a) by the user: the wider lock rule ratified; stage 5.1's criterion records it, and its plan revisits the rule with G51. |
| 2026-12-10 | Phase 4 stage 4.2 Implemented (`audio`'s mixer and mix feed): stage 5.1 gains the feed's creation over `media`'s reader, its issues, and `reopen` after preparation; stage 5.2 one plan object per revision for the mixer; stage 5.3 the export worker's `fill` then `mix` per chunk and the question of what a fill's issue does to an export; stage 5.4 a note on silence for a sound not prepared. (Phase 4 stage 4.2's plan named stage 5.4 for export's chunks; the export controller is stage 5.3.) |
| 2026-12-16 | Phase 4 stage 4.3 Implemented (`audio`'s preview host): stage 5.1 gains how the app creates the host, its worklet module, and its feeding worker, and the host's issues, `reopen`, and failures; stage 5.2 `setPlan` once per revision, a seek's silence for one priming, and an edit's gap during playback. Stages 5.3 and 5.4 unchanged: export mixes in its own worker, without the host. |
| 2026-12-18 | Phase 4 stage 4.4 Implemented, not Complete (`audio`'s preview clock): stage 5.2 gains `createPreviewClock` as its clock, the controller replacing the playground's *Play in sync* driver with its rules, and three exit criteria: a play retried when the context is not running after a resume (Phase 4 G16, placed by the user), the controller's own playing signal (G14), and the play after the click's awaits checked in Electron and the WebView (R's DR4 note). A hidden-tab check and the crossfade heard by hand are proposed for the user, not decided. Stage 5.1 unchanged: the host's creation is as stage 4.3 left it, with `anchors()` added. |
| 2026-12-18 | Phase 4 Complete (stage 4.4 Complete on the user's report of CI's green run of the pushed head): every Phase 4 input of stages 5.1 to 5.4 stands as placed; stage 5.2's hidden-tab check and crossfade heard by hand stay proposals for the user (Phase 4 §7, *Not placed*). Phase 5 may start: next, the Planner's plan of stage 5.1 (§7). |
| 2026-12-18 | The user placed Phase 4's five hand checks as proposed: stage 5.2 gains two exit criteria (a hidden tab checked by hand; the crossfade between two videos heard by hand), the others going to [Phase 6](phase-6-desktop-shell.md) stage 6.4 and [Phase 9](phase-9-android-app.md) stage 9.5. The Phase 4 document is archived, and §7 here becomes the live handoff: what Phases 2 to 4 give this phase, the decisions already made, the carried criteria, the traps learned in Phases 3 and 4, the gate, and the one starting prompt for the Orchestrator (the one in Phase 4 §7 replaced). No stage started. |
| 2026-12-18 | The Planner's questions for stage 5.1 written (§5): Q5.1 and Q5.3 kept open with their options; Q5.6 to Q5.19 added, each with options and a recommendation. Plan parts B onwards follow the answers. Stage 5.1 not started. |
| 2026-12-18 | Stage 5.1's *Plan* drafted, parts *A* (summary) and *B* (`app-state`'s public interface) only, under §5's recommended answers, each dependent part marked "waits for Qx" with its alternative; *B* proposes two further points (Q5.20, an opened project's fingerprints; Q5.21, the empty project), not yet in §5. Nothing answered or accepted; stage 5.1 not started. |
| 2026-12-18 | Q5.20 (an opened project's fingerprints) and Q5.21 (the empty project) added to §5 from the Plan's *B*, each with options and a recommendation; the next free number is Q5.22. Nothing answered. |
| 2026-12-18 | Stage 5.1's *Plan* gains *C* (rules ST, RO, DC, AS, RC, SU, JW, FI, WL, DH) and *D* (tests: files, the crash and read-only tests, every exit criterion and rule mapped, the browser checks the gate's step 4 needs, one proposed hand check H1), under §5's recommended answers. Nothing answered or accepted; stage 5.1 not started. |
| 2026-12-18 | Stage 5.1's *Plan* gains *E* (lint and registration: under the recommended answers only the playground's manifest, tsconfig reference, and lockfile link; the deltas under Zustand and React), *F* (sessions C1 to C11, R, H1, P; none free of a question; C6 to C8 need one answer each), *G* (shared files), and *H* (exit criteria added, and the Outcome's and the 2026-12-16 criterion's wording proposed for Q5.6 (d) and Q5.16 (b), not applied). *B2*'s semantics and DC8 corrected: a discarding restore keeps the recovery copy (RC4, RC5). Nothing answered or accepted; stage 5.1 not started. |
| 2026-12-18 | Stage 5.1's *Plan* finished: *I* (edge cases and known limits, with four points for the user not yet in §5: two tabs on one app, an unanswered recovery offer, a restore onto a file now newer, a newer-schema recovery copy; and proposed rule additions for C2, C3, C5), *J* (not in this stage), and *K* (one list of what was not checked, with how each is settled, and nine conflicts quoted, none resolved). *D*'s import-code row names `media-plan.test.ts`. §2 and the status line: stage 5.1 planned, awaiting the user; §7's State, Do next, and starting prompt rewritten for resuming. Nothing answered or accepted; stage 5.1 not started. |
| 2026-12-18 | Part *I*'s four points added to §5 as Q5.22 (two tabs or windows sharing the one recovery copy), Q5.23 (an unanswered recovery offer overwritten by another document's autosave), Q5.24 (a restore onto a saved file now newer-schema), and Q5.25 (a newer-schema recovery copy), each with options and a recommendation; *I*'s five rule additions made rules of *C* (DC11, AS10, RC8, RC9, FI5; 71 rules) and mapped in *D*; RC1, RC3, RC4, and DC8 marked as waiting for the new questions; *D*'s G41 row names `media-source-open.test.ts`; §2, §7, and the starting prompt read Q5.1 to Q5.25, the next free number Q5.26. Nothing answered or accepted; stage 5.1 not started. |
| 2026-12-19 | The user accepted the *Plan*'s part *B* (the public interface, as written) and answered every open question as recommended (§5, each marked Resolved): store and React, Q5.1 (c) a hand-written store, no Immer, Q5.6 (d) no React in `app-state`, Q5.9 (a) the playground's three rows only, Q5.10 (a) no ADR; autosave and recovery, Q5.3 (i) (a) 60 s, (ii) (a) each new history entry at most once per 5 s, (iii) (a) never during a gesture, (iv) to (vi) yes, Q5.11 the (a)s and newer by (a), Q5.22 (a) two tabs a known limit, Q5.23 (c) New and Open refuse while an offer is pending, Q5.24 (b) Save As after a restore onto a newer file, Q5.25 (b) a newer-schema copy restored read-only and kept; lifecycle, Q5.12 the (a)s, a read-only project refusing Save and Save As (ADR-0010; specification §1's "Save As writes a separate editable project" for the Planner to draft a correction to), Q5.19 (a) the Planner drafts specification §1 text, Q5.21 (a) the app passes New's project; platform and locks, Q5.7 (a) the running operating system's key, Q5.8 (a) no interface, IPC, or permission, Q5.13 G49 (b), G50 (a), G51 (b), sweep (b); start-up and jobs, Q5.14 G40 (a), G41 (a), Q5.15 (a), Q5.20 (a) the session probes; scope, Q5.16 (b) the preview host to stage 5.2, Q5.17 (a) slice shapes only, Q5.18 (b) the playhead outside the store; stage 5.4, Q5.2 one 1080p30 MP4 preset, Q5.4 the smoke test in the playground. The *Plan* itself is not yet revised to the answers; stage 5.1 not started. |
| 2026-12-19 | Stage 5.1's *Plan* finalised on the answers: the header and each part's heading say accepted (*B*) or finalised (*A*, *C* to *K*); every "waits for Qx" mark and moot alternative "Under Qx (b)" removed, the 71 rule tags unchanged; *B*'s code unchanged, its prose naming the answers; RC3 and RC4 state Q5.23 to Q5.25's rules; *F* gains the concrete order (C6, C7, C8 free now; C1 first; C3 needs Q5.26), the approved changes to standing-rule files (Q5.9 (a) C9, Q5.15 (a) C6, Q5.13 C7, Q5.14 G41 (a) C8), and who runs the gate; *H*'s wording applied: stage 5.1's Outcome reworded (old text kept in a dated note) and the 2026-12-16 criterion moved to stage 5.2 with a replacement line left in 5.1. New open question **Q5.26** (a read-only indication on `RecoveryOffer`; recommended (b); blocks C3 only); the next free number is Q5.27. **Stage 5.1 In progress** (plan accepted; sessions not started). |
| 2026-12-21 | The user answered **Q5.26** as recommended: (b), `RecoveryOffer` gains `readOnly?: ReadOnlyReason`, set from `core`'s parse of the copy at start-up (§5 marked Resolved). *B2*'s `RecoveryOffer` gains the field with a dated note (the only change to *B* since its acceptance on 2026-12-19); RC3, RC4, *D*'s `recovery.test.ts` row, and *F*'s *Order* and C3 row no longer wait on it, so C3 needs only C2; §7's State, Do next, and starting prompt (item 2) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. No open question; the next free number stays Q5.27. |
| 2026-12-21 | Stage 5.1's sessions **C6** (`9253194`, G62), **C7** (`49cd648`, G51 (b), WL2's code `io-error`), **C8** (`214b4fe`, G41, `openDisposableMediaSource`), and **C1** (`59d83a9`, the store, *B1* as accepted; 115 new tests, `pnpm test` 9 402 in 117 files) done, each committed locally, not pushed, checked by the Planner against its commit. Recorded: stage 5.1's *Result so far* (C1's choices within *B1*, C6's frame source left undisposed), *F*'s Done marks, *D*'s G41 row, WL2's note, and *K*'s settled items (item 5; items 1 and 2 stay C3's and C5's); §2, §7's State, Do next, and starting prompt (item 2) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C2. Stage 5.1 In progress. |
| 2026-12-21 | Session **C2** (`fb0c29b`, the document controller, *B2* as accepted; 67 new tests, `pnpm test` 9 470 in 118 files; 16 mutations killed) done, checked by the Planner against its commit; the 11 commits from `f489d80` to `8ac1f64` (C1, C2, C6 to C8, and their record) pushed, `origin/main` `8ac1f64`. Recorded: *Result so far* (C2's internal names and readings: a discarding Open deletes the copy only after success, dirtiness checked before and after the read, `{ discard: true }` always calls the deletion port, a rejecting `ProjectFiles` call is `platform` `io-error`, a failed deletion a `recovery-copy-delete-failed` diagnostic, New with a project `core` refuses throws `ProjectModelError` and frees the lock), *F*'s C2 Done mark, *D*'s `controller.test.ts` and WL1 mapping rows (Save opens no writer), *K* item 12 (read in the browser code: recreated; not tested); §2, §7's State, Do next, and starting prompt (item 2) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C3. Stage 5.1 In progress. |
| 2026-12-21 | Session **C3** (`e461520`, autosave and the recovery copy, *B2*'s `recovery()`, `restore`, and `discardRecovery`; 136 new tests against about 45 estimated, `pnpm test` 9 606 in 120 files; 29 mutations, 27 killed, 2 equivalent) done, checked by the Planner against its commit; the first C3 Coder run ended without a report before its checks, and a finisher ran them (no defect found) and added one test (autosave resuming from a gesture) for a surviving mutant. `7a7ac7d` (C2's record) and `e461520` pushed: `origin/main` `e461520`. Recorded: *Result so far* (C3's internal names; RC2 kept by deletion, not times; a record without a copy offers nothing; RC8 through `ProjectFiles.read` and the parse; `RecoveryCopyPort.write` assumed never to reject; a stale-record window noted for R), *F*'s C3 Done mark, *D*'s as-built counts (autosave 41, recovery 81, controller 80, index 6) and C3's mapping notes, *K* (item 16 settled; item 1's timers half moved to C4); §2, §7's State, Do next, and starting prompt (item 2) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C4. Stage 5.1 In progress. |
| 2026-12-21 | Session **C4** (`ce7e86a`, the session's start-up and close, *B3* without the job seam; `startAppSession` exported from the root; 38 new tests against about 15 estimated, `pnpm test` 9 644 in 121 files; 21 mutations, all killed) done, checked by the Planner against its commit; C4 and C3's record (`9385bc8`) not pushed, `origin/main` `e461520`. Recorded: *Result so far* (the start-up order as built, the sweep's answers, the store facade, the inert job seam C5 replaces, the doc comment's order wording), *C*'s SU5 pinned by annotation (the store keeps working; `documents` answers `platform` `aborted` but `recovery()`; no `documents.close`), *F*'s C4 Done mark and R's added stale-record test, *D*'s as-built counts (session 37, index 7), *K* (item 1's timers half and the sweep order settled; the stale-record window added for R, not tested); §2, §7's State, Do next, and starting prompt (item 2) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C5. Stage 5.1 In progress. |
| 2026-12-21 | Session **C5** (`52940b0`, the job worker seam and the feed path, *B3* unchanged; 97 new tests against about 42 estimated, `pnpm test` 9 741 in 123 files; 35 mutations, all killed, one after a test was added) done, checked by the Planner against its commit; the first C5 Coder run ended without a report and a finisher completed it, fixing two defects (a synthetic `none` answer without a job; the job worker started after the controller) and removing gap tags from comments. C1 to C5 and the record up to C4's pushed: `origin/main` `52940b0`. Recorded: *Result so far* (JW6 without terminating, JW5's trigger in the session's `documents` wrapper, the plain-data fake `JobWorker`, the results beyond the plan), *B3*'s and *I*'s no-audio notes (FI5 as built), JW5's note, *F*'s C5 Done mark, *D*'s as-built counts (media-jobs 49, feed-issues 27, session 58), *K* (item 2 settled; item 1's worker half moved to C9; item 13 to stage 5.2); §2, §7's State, Do next, and starting prompt (items 2 and 3) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. The `app-state` chain is complete. Next: C9. Stage 5.1 In progress. |
| 2026-12-21 | Session **C9** (`d468345`, the playground's start-up through `app-state`, *B* unchanged; 4 new tests net, `pnpm test` 9 745 in 124 files; `capabilities.spec.ts` alone 18 passed) done, checked by the Planner against its commit; two Coder runs ended mid-work and finishers completed C9, one fixing a defect (the `missing-photos` demo's assets had no locations, so the recovery copy was not restorable; `demoProject()` gives each an `opfs:media/<fileName>` location). C9 and C5's record (`1c02b7f`) pushed: `origin/main` `d468345`. Recorded: *Result so far* (the session's ports, the second job worker, the capability profile source, the hook, the recovery panel as a test surface, the vocabulary note), *F*'s C9 Done mark, *D*'s rows (`capability-profile.test.ts` as built; `app-session.test.ts` added, 3), *H*'s LR2 and G40 bullets marked met, *K* (items 1, 6, and 8 settled; item 7 stays C10's; a conflict added: the playground's "Document", "New document", and "Edit document" are not vocabulary names, the Designer's); §2, §7's State, Do next, and starting prompt (items 2 and 3) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C10. Stage 5.1 In progress. |
| 2026-12-21 | Session **C10** (`e8ede8a`, `a649f56`: the playground's asset locations under the running system's key, `RUNNING_ASSET_PLATFORM`; the feeding worker's host a reopen target of the app session; two new Chrome cases, G62's in `jobs.spec.ts` and the not-prepared tone in `mix-preview.spec.ts`; *B* unchanged; 21 new unit tests, `pnpm test` 9 766 in 124 files; `jobs.spec.ts` 52 and `mix-preview.spec.ts` 11 passed alone; mutations all killed) done, checked by the Planner against its commits; the first Coder run ended with nothing done and finishers completed it. C10 and C9's record (`f12e8d9`) pushed: `origin/main` `a649f56`. Recorded: *Result so far*, *F*'s C10 Done mark, *D*'s rows (`media-plan.test.ts` as built; `app-session.test.ts`'s C10 row), *H*'s asset-location, not-prepared-tone, and G62 bullets marked met (smoke runs; the gate is C11's) and C11's expected browser listing (292, 290 passed, 2 skipped; to be confirmed), *K* (item 7 settled; the import-code conflict settled); §2, §7's State, gate, Do next, and starting prompt (items 2 and 3) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. Next: C11, the gate. Stage 5.1 In progress. |
| 2026-12-22 | Stage 5.1's **C11** (the gate at `875c5c0`: 9 766 unit tests in 124 files; 292 listed; headless and headed `pnpm test:golden` 290 passed, 2 skipped), **R** (part A, a fresh clone: passed; part B: one blocking finding, a stale recovery record pairing another document's copy with a file, so Restore then Save overwrote that file; 36 mutations, 1 equivalent), **remediation 1** (`d1bc95e`, `recovery.ts`: the record removed before a copy for a file it is not known to name; 17 tests, 12 mutations killed; 9 783 tests in 124 files; local, unpushed), R's re-review (resolved; notes T10 and an untested line), **H1** (the user, Windows, Chrome: passed; the note that Edit document is disabled until New document) and **P** (the Planner) recorded. Stage 5.1 **Implemented**, awaiting the push and the user's report of CI's green run; `pnpm test:golden` not re-run at `d1bc95e` (no browser code changed). Recorded: *Result* (renamed from *Result so far*), the exit criteria checked on disk, *C*'s RC10 (72 rules) and dated notes on RC7, AS8, *B3*'s FI5 note, *I*'s two lines, C3's line, and the "Added after C4 for R" item; *D*'s `recovery.test.ts` row; *K* items 17 (a newer-schema copy replaced without a prompt, for the user) and 18 (the playground's start state, the Designer's and Phase 6's); a draft of specification §1 under Q5.19 for the user; §2, §7 (State, gate, Do next, what stage 5.2 needs, starting prompt), and `C:/tmp/phase5-start-prompt.md` overwritten. Next: the user pushes and reports CI; then stage 5.2's plan. |
| 2026-12-22 | **Stage 5.1 Complete**, on the user's report that CI's run of the pushed head `6f2873a` (`origin/main`, with remediation 1 `d1bc95e` and P's record) was green (no run id); H1 had passed the same day. Recorded: the status line, §2, the *Result*'s heading and closing paragraph, §7 (State, Do next, the lessons of the stage 5.1 run, the starting prompt for a new chat), `AGENTS.md`, the roadmap's Phase 5 row, and the architecture-docs instructions' exists-as-code note; `C:/tmp/phase5-start-prompt.md` overwritten. Next: stage 5.2's file-level plan, questions from Q5.27. |

## 7. Handoff

*(Rewritten 2026-12-18, when the Phase 4 document was archived: this section is now the live
handoff, written so that a new chat with no memory can start from it. The Phase 2, 3, and 4
handoffs, all archived, keep their history.)*

- **State (2026-12-22, rewritten when stage 5.1 closed).** Phases 0 to 4 Complete. **Stage
  5.1 is Complete (2026-12-22)**, on the user's report that CI's run of the pushed head
  `6f2873a` was green (no run id); H1 passed. **`origin/main` is `6f2873a`** (remediation 1
  `d1bc95e` and P's record included); nothing was unpushed when this was written, and this
  closing record (this document, `AGENTS.md`, the roadmap, the architecture-docs
  instructions) is uncommitted in the working copy. **Check `git --no-pager log --oneline
  -5`, `git --no-pager status --short`, and `origin/main` first.** `pnpm test` 9 783 tests in
  124 files at `d1bc95e`; the browser gate 292 listed, 290 passed, 2 skipped at `875c5c0`.
  **Stage 5.2 (playback controller) is not started**: no plan, no code. No question is open
  in §5; **the next free number is Q5.27**. Open for the user from stage 5.1 (*Do next*): the
  specification §1 draft under Q5.19, *K* item 17, and R's re-review's two small items.
  *History, kept as written (2026-12-18 to 2026-12-22):* Phases 0 to 4
  Complete (Phase 4 closed on CI's green run of the pushed head `5abf084`). Local commits
  `f489d80` and `e320c50` (Phase 4's closing and archive) were not pushed when this was
  written, and this document's stage 5.1 plan is uncommitted in the working copy. **Check
  `git --no-pager log --oneline -5`, `git --no-pager status --short`, and `origin/main`
  first.** Stage 5.1's file-level *Plan* (§3, parts *A* to *K*) is written in full, under
  §5's recommended answers; **nothing is started**, no code written, and `app-state` holds
  only `PACKAGE_NAME`. *(2026-12-19: the user accepted *B* and answered Q5.1 to Q5.25 as
  recommended, recorded in §5; next, the Planner's revision of the *Plan* to the answers.)*
  *2026-12-19, later:* **the Plan is finalised on the answers and stage 5.1 is In progress;
  no session has started and no code is written.** HEAD was `eb33a95` (the plan), three local
  commits ahead of `origin/main` (`5abf084`), with this document's revision uncommitted.
  **Sessions free to start now:** C6 (Q5.15 (a), G62), C7 (Q5.13 G51 (b)), and C8 (Q5.14
  G41 (a)), each sharing no file with another; **C1 first** of the `app-state` chain (C1, C2,
  C3, C4, C5), then the playground chain (C9 after C5; C10 after C9 and C6), C11 the gate, R,
  H1, P (*F*, *Order*). Q5.26 (a read-only indication on the recovery offer; §5) was then
  open and blocked C3 only. The edits to standing-rule files the answers approve are listed in
  *F* (*Approved changes*); nothing else is.
  *2026-12-21:* **the user answered Q5.26 (b)** (`RecoveryOffer.readOnly`, *B2*'s dated
  note), so no question blocks a session and **C3 needs only C2**. HEAD was `1e10e95` (the
  finalised plan), four local commits ahead of `origin/main`, with no session commit yet:
  C1, C6, C7, and C8 are started or free to start.
  *2026-12-21, later:* **sessions C6 (`9253194`), C7 (`49cd648`), C8 (`214b4fe`), and C1
  (`59d83a9`) are done**, each committed locally in that order on top of `4e1f554` and not
  pushed (stage 5.1's *Result so far*); `pnpm test` 9 402 tests in 117 files at `59d83a9`.
  **C2 (the document controller) is next**, and was under way in a parallel Coder run when
  this was written; C1's internal store already has the document setter C2 needs (*G*).
  Then C3, C4, C5, the playground chain (C9, C10), C11, R, H1, P.
  *2026-12-21, later still:* **session C2 (`fb0c29b`, the document controller) is done**,
  and the 11 commits `f489d80` to `8ac1f64` (Phase 4's closing and archive, the plan, C6, C7,
  C8, C1, C2, and their record) were pushed: **`origin/main` is `8ac1f64`**. `pnpm test`
  9 470 tests in 118 files at `fb0c29b`. **C3 (autosave and recovery) is next**, and was
  under way in a parallel Coder run when this was written; the Orchestrator records its
  landing. Then C4, C5, the playground chain (C9, C10), C11, R, H1, P.
  *2026-12-21, later again:* **session C3 (`e461520`, autosave and the recovery copy) is
  done**, and it and C2's record (`7a7ac7d`) were pushed: **`origin/main` is `e461520`**.
  `pnpm test` 9 606 tests in 120 files at `e461520`. C1 to C3 and C6 to C8 are done and
  pushed. **C4 next** (the session's start-up and close, the crash test), under way in a
  parallel Coder run when this was written; the Orchestrator records its landing. Then C5,
  the playground chain (C9, C10), C11, R, H1, P.
  *2026-12-21, later on:* **session C4 (`ce7e86a`, the session's start-up and close, the
  crash test) is done**, committed locally; it and C3's record (`9385bc8`) are **not
  pushed**: `origin/main` is still `e461520`. `pnpm test` 9 644 tests in 121 files at
  `ce7e86a`. C1 to C4 and C6 to C8 are done. **C5 next** (the job worker, media jobs, and
  feed issues, replacing C4's inert job seam), under way in a parallel Coder run when this
  was written; the Orchestrator records its landing. Then the playground chain (C9, C10),
  C11, R, H1, P.
  *2026-12-21, later yet:* **session C5 (`52940b0`, the job worker seam and the feed path)
  is done**, and C4, C5, and the record up to C4's were pushed: **`origin/main` is
  `52940b0`**. `pnpm test` 9 741 tests in 123 files at `52940b0`. C1 to C5 and C6 to C8
  are done and pushed; the `app-state` chain is complete. **C9 next** (the playground's
  start-up through `app-state`), under way in a parallel Coder run when this was written;
  the Orchestrator records its landing. Then C10, C11 (the gate), R, H1, P.
  *2026-12-21, last:* **session C9 (`d468345`, the playground's start-up through
  `app-state`) is done**, and it and C5's record (`1c02b7f`) were pushed: **`origin/main` is
  `d468345`**. `pnpm test` 9 745 tests in 124 files at `d468345`. C1 to C9 are done and
  pushed. **C10 next** (the playground's asset locations under the running system's key, the
  feeding worker's host as a reopen target, the two new spec cases), under way in a parallel
  Coder run when this was written; the Orchestrator records its landing. Then C11 (the gate),
  R, H1, P. The playground's recovery panel uses "Document", "New document", and "Edit
  document", which are not UI vocabulary names (*K*, *Conflicts*).
  *2026-12-21, latest:* **session C10 (`e8ede8a`, `a649f56`: asset locations under the
  running system's key, the reopen target and feed path, two Chrome cases) is done**, and it
  and C9's record (`f12e8d9`) were pushed: **`origin/main` is `a649f56`**. `pnpm test` 9 766
  tests in 124 files at `a649f56`. C1 to C10 are done and pushed; both chains are complete.
  **C11, the gate, is next** (*The gate* and *Do next* below), then R, H1, P.
  *2026-12-22:* **stage 5.1 is Implemented, awaiting the push and the user's report of CI's
  green run** (the user closes stages on CI's green run of the pushed head, as for Phase 4).
  C11's gate passed at `875c5c0` (C10's record, pushed: **`origin/main` is `875c5c0`**); R
  found one blocking defect (a stale recovery record), fixed by remediation 1, **`d1bc95e`,
  committed locally and not pushed**, and found resolved by R's re-review; H1 passed; P
  recorded it all (stage 5.1's *Result*), uncommitted when this was written. `pnpm test`
  9 783 tests in 124 files at `d1bc95e`; the browser gate (292 listed, 290 passed, 2
  skipped) ran at `875c5c0` and was not re-run at `d1bc95e`, which changed no browser code.
  **Next: the user pushes `d1bc95e` and P's record and reports CI's run; then the Planner
  writes stage 5.2's file-level plan** (*Do next*). Open for the user: *K* item 17 (a
  newer-schema copy replaced without a prompt), the specification draft under Q5.19, and the
  architecture, glossary, and test-instruction updates of P's second run.
  *Superseded 2026-12-19 by the lines above; kept for its history:* Which session waits for which (*F*): C1 on
  *B1*, Q5.1, Q5.6, Q5.17, Q5.18; C2 on C1, *B2*, Q5.8, Q5.12, Q5.21; C3 on C2, Q5.3,
  Q5.11, Q5.13 (G50), Q5.22 to Q5.25; C4 on C3, *B3*, Q5.13 (sweep), Q5.14 (G40); C5 on
  C4, Q5.15, Q5.16, Q5.20, Q5.17; C9 on C5, Q5.9, Q5.14; C10 on C9, C6, Q5.7, Q5.16; P on Q5.10 and Q5.19.
  **C6, C7, and C8 each wait on one answer only** (Q5.15 (a) G62; Q5.13 G51 (b), no session
  under (a) or (c); Q5.14 G41 (a)) and may run before, between, or beside C1 to C5. Part *I*'s
  four points for the user (two tabs on one app, an unanswered recovery offer, a restore onto
  a file now newer, a newer-schema recovery copy) are §5's Q5.22 to Q5.25, and its five rule
  additions are *C*'s DC11, AS10, RC8, RC9, and FI5 (71 rules in all; 72 since 2026-12-22,
  RC10 added by remediation 1). Phase 7
  stage 7.1 passed on Windows (2026-11-26), as stage 5.3 needs.
- **Read first:** [AGENTS.md](../../AGENTS.md); this section and stage 5.2's text (§3;
  *2026-12-22:* was stage 5.1's), with stage 5.1's *Result* and *Plan* part *B* for what
  stage 5.2 builds on;
  architecture §5.3 and §6 (project files, commands, history), §8 (the engine, §8.2's drawing
  rule), §10 (prepared audio, the mixer, the preview clock, the preview host), §11 (export),
  §12 (jobs and caches), §13 (platform adapters, Electron security, Android), and §14 (the UI
  and the tests), as the stage needs them;
  [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md),
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md), and
  [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md). For the style of a
  stage plan, read [Phase 4](phase-4-audio.md) stage 4.3's or 4.4's *Plan* (archived).
  *2026-12-22:* stage 5.1's *Plan* (parts *A* to *K*) is now the model for the plan style;
  the Phase 4 document only for comparison.
- **What Phases 1 to 4 give this phase** (public names as exported at `5abf084`; each package
  has one root entry point unless named):
  - `@moviemaker/core`: timing; the model types; `parseProjectFile`, `serializeProject`,
    `validateProject`, `CURRENT_SCHEMA_VERSION`, `ProjectModelError` (schema version 1, frozen
    2026-11-27); the eleven commands (`addAssets`, `addClips`, `removeClips`, `reorderClips`,
    `trimClip`, `setClipDuration`, `setTransition`, `setPanZoom`, `addMusicClip`,
    `moveMusicClip`, `trimMusicClip`; `DEFAULT_PHOTO_DURATION`,
    `DEFAULT_TRANSITION_DURATION`, `maxTransitionDuration`); the history (`createHistory`,
    `execute`, `undo`, `redo`, `canUndo`, `canRedo`, `undoName`, `redoName`, `beginGesture`,
    `updateGesture`, `commitGesture`, `cancelGesture`, `currentRevision`); the edit plan
    compiler `createCompiler` and `gainAt`.
  - `@moviemaker/engine`: `startEngineWorker` (`EngineWorkerOptions`), the frame source
    interface (`FrameSource`, `FrameRequest`, `SourceFrame`), and the message protocol
    (`HostMessage`, `WorkerMessage`, `EnginePort`, `EngineDiagnostic`, `FrameSkipReason`);
    `@moviemaker/engine/catalog`: `PRESET_CATALOG`, `getPreset`, `isKnownPreset`,
    `presetsFor`, `resolvePanZoom`. The engine answers every render once, in order; dropping
    stale requests is the controller's job (architecture §8.2).
  - `@moviemaker/platform`: the six adapter interfaces (`MediaAccess`, `AppPaths`,
    `ProjectFiles`, `ExportSink`, `KeepAwake`, `AssetPicker`; frozen signatures, Phase 3
    Q3.2), `PlatformResult` and its failures, `PlatformUsageError`, `MAX_PROJECT_FILE_BYTES`;
    `@moviemaker/platform/browser` (apps only; `app-state` may not import it, Q5.5):
    `createBrowserAppPaths`, `createBrowserProjectFiles`, `createBrowserMediaAccess`,
    `createBrowserAssetPicker`, `createBrowserExportSink`, `createBrowserKeepAwake`,
    `browserSupport`, `sweepStagedFiles` (nothing calls the sweep at start-up yet: stage
    5.1; *2026-12-22:* the session runs the sweep the app passes, and the playground's
    session runs it at start-up); `@moviemaker/platform/testing` (test-only fakes and contract suites).
  - `@moviemaker/media`: `probeAsset` and the `fp1` fingerprint; `createMediaFrameSource`
    (`DEFAULT_MAX_DECODERS`, `FRAME_SOURCE_TUNING`); `probeMediaCapabilities`,
    `checkVideoDecode`, `CAPABILITY_CHECKS`; the job worker `startMediaJobWorker` and
    `createMediaJobClient` (`MEDIA_JOB_DEFAULTS`; job kinds `probe`, `thumbnail`,
    `prepared-audio`); `createPreparedAudioSource({ access, appPaths })`, `media`'s reader of
    prepared audio (`pcm1-` files in `AppPaths.store('cache')`, 2 GiB provisional budget).
  - `@moviemaker/audio`: `MIX_SAMPLE_RATE`, `MIX_CHANNELS`, `PreparedAudioSource` (the reader
    interface `media` implements); the mixer `createAudioMixer` (`MixPlan`, `MixSource`; the
    bus clipped to [−1, 1]; nothing allocated per call once a plan's schedule is built) and
    the mix feed `createMixFeed` (`fill`, `reopen`, `close`; `MixFeedIssue`); the preview
    host `createMixPreviewHost` (`setPlan`, `seek`, `play`, `pause`, `stats()`, `anchors()`,
    `reopen`, `close`), `chooseMixTransport` (`'shared'` when cross-origin isolated, else
    `'port'`), `defineMixProcessor` and `MIX_PROCESSOR_NAME` (for the app's worklet module),
    `startMixFeeder` (for the app's feeding worker); the processor's clock anchors
    (`MixPreviewAnchor`, `reason` `'start'` at the first quantum mixed after a seek or a play,
    `'jump'` when the context ran quanta without the processor); the preview clock
    `createPreviewClock` (`{ audio: { context, host } }` for `'audio'`
    mode, nothing for `'system'`; holds until the anchor is heard, falls to the system clock
    after 2 s) and `mixFrameAt`. Exact signatures: Phase 4 stages 4.2 to 4.4 *Plan* *B*.
  - The playground (`apps/playground/src/`), the working example to lift from:
    `platform.ts`, `capability-profile.ts`, `engine.worker.ts` and `engine-view.tsx`,
    `media-jobs.worker.ts`, `mix.worklet.ts` and `mix-feed.worker.ts`, `mix-preview-check.ts`,
    `sync-play.ts` and `sync-check.ts` (the *Play in sync* driver stage 5.2 replaces), and
    `play.ts` (the 33 333 µs stepper, Phase 3 Q3.21, also replaced by stage 5.2). The
    playground does not declare `@moviemaker/app-state` today: declaring it is a manifest,
    tsconfig, lockfile, and `eslint.config.js` change, so stage 5.1's plan asks for it.
    *(2026-12-21: declared in C9, `d468345`, with no `eslint.config.js` change, the apps'
    allowlist already admitting every workspace entry point; `app-session.ts` and
    `recovery-panel.tsx` are now part of the example.)*
- **Decisions already made by the user** (do not re-ask; each is in the document named):
  - `app-state` imports `core`, `engine` (root and catalog), `audio`, `media`, and the
    `platform` root, never `@moviemaker/platform/browser` or `fonts` (Q5.5, Phase 0 Q0.11).
  - A read-only project plays, seeks, and exports; every command, Save, Save As, and
    autosave refused (Phase 6 Q6.6; stage 5.1's criterion). New photo clip 5 s, new
    transition 1 s (Phase 6 Q6.7, `core` constants). Schema version 1 is frozen; a new key
    (such as a browser asset location) is version 2 with a migration (ADR-0010).
  - Stage 5.1's carried criteria were placed by the user on 2026-12-09 and 2026-12-16 (§3):
    the staged-file sweep at start-up (Phase 3 G1) and G49 to G51; the capability profile's
    exposure and the frame source's start-up order (G40, G41); the job worker's start and end,
    one location and rotation per fingerprint, only computed fingerprints, a restart on
    `error`, disposing the cache (G55, G56, G58, G62); the prepared-audio reader and feed
    connected without `audio` importing `media`; Phase 4 Q4.14 (a)'s unlocked read revisited
    with G51; the preview host created as the playground does.
  - Stage 5.2's carried criteria (§3): bounded frame requests in flight (Phase 3 G46); one
    plan object per revision to the mixer and `setPlan` (Phase 4 MX7, PR4); the clock and the
    driver's rules (Phase 4 Q4.26 (a), DR, LF: one render in flight, never a time not later
    than the last posted, late past 45 ms); a play retried when the context is not running
    after a resume (Phase 4 G16); the clock running as the playing signal (G14); the play
    after the click's awaits checked in Electron and the WebView (R's DR4 note); placed
    2026-12-18: a hidden tab checked by hand, and the crossfade between two videos heard by
    hand. Resume is a seek in the playground (Q4.33 (a)); the app's own behaviour is this
    stage's to propose.
  - Open here, with recommendations: Q5.1 (Zustand and Immer; blocks 5.1), Q5.3 (the
    autosave interval; blocks 5.1), Q5.2 and Q5.4 (block 5.4). The next free number was Q5.6.
    *(2026-12-18: Q5.6 to Q5.19 added for stage 5.1, with options under §5; the next free
    number was then Q5.20.)* *(2026-12-18, later: Q5.20 and Q5.21 added from the Plan's *B*;
    the next free number was then Q5.22.)* *(2026-12-18, later: Q5.22 to Q5.25 added from the
    Plan's *I*.)* *(2026-12-19: Q5.1 to Q5.25 answered as recommended; Q5.26 added at the
    Plan's finalisation, open, blocking session C3 only.)* *(2026-12-21: Q5.26 answered (b)
    as recommended; no question open.)*
    **The next free number is Q5.27.**
- **Traps learned in Phases 3 and 4:**
  - Playwright launches Chrome with `--mute-audio`: nothing a spec plays is audible, and
    `outputLatency` reads 0 for about the first 0.5 s. Anything that must be heard is a hand
    session on the dev server (`pnpm --filter @moviemaker/playground dev`), recorded from the
    user's words alone.
  - Counters at module level in a Playwright spec are per worker process: a check such as
    "the group ran every case" holds only when no case failed (a failure restarts the
    worker); Phase 4 stage 4.4 C5's diagnosis.
  - The preview host's `play()` waits 1 s for `resume()` (`MIX_HOST_RESUME_TIMEOUT_MS`,
    internal to `audio`, stage 4.3 HO3) and then answers `{ ok: false }`, `'unsupported'`;
    Chrome 158 took 0.86 to 1.8 s to resume a context suspended about 14 s (G16). A seek is
    silent for one priming of the whole read-ahead (1 s, two fills).
  - The playground is cross-origin isolated (COOP and COEP on `vite` and `vite preview`): a
    new page that loads anything cross-origin is blocked; specs strip the headers with
    `page.route` to test the `'port'` transport.
  - Google Chrome launched under load sometimes aborts its first navigation; the specs open
    pages through a retrying helper (`gotoWithRetry`, copied in three places). A leftover
    `vite preview` on port 4173 fails the run (`--strictPort`). A headed run needs
    `--workers=2`.
  - Under the full suite's load a few unit cases exceed Vitest's 5 s default: re-run, report
    both runs, never loosen (AGENTS.md, *Definition of done*). `tsc -b` can report up to date
    after a type-level mutation: use `pnpm exec tsc -b --force`.
  - Files written by the edit tools can get CRLF: code files then fail `pnpm format:check`
    (`pnpm format` fixes them). In Git Bash, bare `node` is winpty: use `node.exe` or `pnpm
    exec node`. Parallel agents share a shell: run long jobs as background scripts with
    absolute paths that write output files and a `.done` marker.
  - Long Coder, Reviewer, and Planner runs often end without a report, their work on disk:
    check `git status`, `git log`, the step's files, and the notes in `C:/tmp`, then run a
    finisher; count commits with `git rev-list --count`, never by hand.
- **Lessons of the stage 5.1 run (2026-12-19 to 2026-12-22):**
  - Planner runs that read everything before writing ended empty. Split Planner work into
    parts, write each part early, keep notes in `C:/tmp`, and run a finisher after an empty
    end. The same for Coder sessions: one session per run, commit-pending protocol (notes
    say what is done and what is not yet committed), a finisher after an empty end.
  - Run sessions one after another. Parallel agents share a terminal and `node_modules`; a
    Planner's command once interrupted a Playwright smoke run. Only docs-only Planner work
    may run beside a Coder that runs no browser.
  - Long gates run as background scripts writing to `C:/tmp` with a `.done` marker; read
    the files, waiting with `sleep 45` at most between reads.
  - An agent run can end mid-work with files on disk: always have the Scout check the tree
    (`git status`, `git log`, the step's files, `C:/tmp`) before the next step.
  - The Reviewer's attack on the recovery write ordering found a real defect after a green
    gate (remediation 1). Keep R's fault-injection step (orderings, crashes, a `close()`
    mid-write) for stage 5.2's and 5.3's state-machine code.
  - The user pushes on request only; each push is an explicit step the Coder is asked for.
- **The gate** (AGENTS.md *Definition of done*; from the repository root after `pnpm
  install`): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (9 278 tests in
  115 files at `561aafa`; 9 402 in 117 at stage 5.1's C1, `59d83a9`; 9 470 in 118 at C2, `fb0c29b`; 9 606 in 120 at C3, `e461520`; 9 644 in 121 at C4, `ce7e86a`; 9 741 in 123 at C5, `52940b0`; 9 745 in 124 at C9, `d468345`; 9 766 in 124 at C10, `a649f56`; 9 783 in 124 at stage 5.1's remediation 1, `d1bc95e`), and, when a browser implementation, `media`, the renderer, the
  mixer, or export changes, `pnpm test:golden` (Playwright's Chromium and Google Chrome both
  needed; 292 tests listed, 90 + 22 + 180, 290 passed and 2 skipped phone cases, at stage
  5.1's C11, `875c5c0`, headless 4.2 min and headed 5.1 min; 289 listed, 90 + 22 + 177, at
  Phase 4's `561aafa`) plus a headed run (`pnpm --filter @moviemaker/playground exec playwright
  test --headed --workers=2 --project chromium --project platform --project media`). Export
  smoke tests have no command yet; stage 5.4 adds it.
- **Do next (2026-12-22, stage 5.1 Complete):** (1) **The Planner** writes stage 5.2's
  file-level plan (playback controller) in the style of stage 5.1's *Plan* (parts *A* to
  *K*), in small parts written one at a time (questions first, then the public interface,
  rules, tests, lint and registration, sessions, shared files, exit criteria added, edge
  cases, not in this stage, not checked and conflicts), built on *What stage 5.2 needs from
  stage 5.1* below and stage 5.2's carried criteria (§3). Every *What to ask before doing*
  item and every behaviour choice is a question in §5 numbered from **Q5.27**, with options
  and a recommendation; the Planner decides none. Then **stop for the user**; no code
  before the plan is accepted. (2) **The user** decides, when convenient, three items left
  by stage 5.1: the specification §1 draft under Q5.19 (approve, amend, or reject; not
  applied); *K* item 17 (a newer-schema recovery copy restored read-only replaced by New and
  an edit 5 s later without a prompt: a known limit of 5.1, a proposal, or a change); and
  whether R's re-review's two small items (the untested `recorded = undefined` in
  `recovery.ts`; T10, the first write after start-up removing the record even for the same
  file) are recorded as known limits. (3) Phase 7 continues alongside (its handoff): the 7.5
  offset on Android, 7.10, 7.2 and 7.4 on other phones, 7.1 on macOS and Linux; 7.9 and
  7.11 with their Phase 8 tracks.
  *Superseded 2026-12-22 when stage 5.1 closed; kept for its history:* (1) **the user** pushes `d1bc95e` and P's
  record and reports CI's run of the pushed head; green closes stage 5.1 (the Planner marks it
  Complete and adds the stage-log line), red stops for the user. The user may also answer *K*
  item 17, approve or amend the specification draft under Q5.19, and review the second P run's
  architecture, glossary, and test-instruction changes. (2) **The Planner** writes stage 5.2's
  file-level plan (playback controller) in the style of stage 5.1's *Plan* (parts *A* to *K*,
  sessions, shared files, exit criteria added), with any question for the user numbered from
  **Q5.27**, and stops for the user's answers; no code before the plan is accepted. Phase 7
  continues alongside (its handoff): the 7.5 offset on Android, 7.10, 7.2 and 7.4 on other
  phones, 7.1 on macOS and Linux; 7.9 and 7.11 with their Phase 8 tracks.
- **What stage 5.2 needs from stage 5.1** (as built at `d1bc95e`; read the code, not only
  this):
  - The store's state shape: `AppState`, `OpenDocument`, `AppStateStore` (`getState`,
    `subscribe` with the new and previous state, one notification per change, ST6), and the
    selectors (`selectRevision` answers the transient revision during a gesture, so stage
    5.2 recompiles on `updateGesture`; revisions kept by identity, ST11). **No playhead or
    playing state in the store** (Q5.18 (b), ST10): the controller holds them outside it.
  - `startAppSession(options)`'s API (*B3*; `packages/app-state/src/session/session.ts`):
    `session.store`, `session.documents`, `session.media` (`MediaJobs`), `reportFeedIssues`,
    `addReopenTarget` (the controller registers its preview host there, FI4), and `close()`.
    A session starts with no document open (*K* item 18).
  - The preview host's creation, its resume, and its recovery from a `failure` are stage
    5.2's (Q5.16 (b); the criterion moved, §3 stage 5.2); stage 5.1 wires only the
    playground's *Play audio* host as a reopen target (`mix-preview-check.ts`), not the *Play
    in sync* one.
  - Still to replace in the playground: `sync-play.ts` and `sync-check.ts` (the *Play in
    sync* driver) and `play.ts` (the 33 333 µs stepper, Phase 3 Q3.21), with the
    controller's rules; stage 5.2's carried criteria are under *Decisions already made* above
    and in §3 stage 5.2.
  - Open from 5.1 that touches 5.2: *K* items 13 (a no-audio video's audio item) and 14
    (Chrome's timers in a hidden tab, with 5.2's hidden-tab hand check); the playground's
    recovery panel names (*K*, *Conflicts*; the Designer's).
- **Starting prompt** for the Orchestrator in a new chat (*written 2026-12-18 at Phase 4's
  archive, rewritten the same day when stage 5.1's plan was finished, and its numbering
  updated when Q5.22 to Q5.25 were added; the only one; items 2 and 3 rewritten 2026-12-19
  when the Plan was finalised, and `C:/tmp/phase5-start-prompt.md` overwritten with the same
  text; item 2 rewritten 2026-12-21 when Q5.26 was answered, the file overwritten again;
  item 2 rewritten again 2026-12-21 when C1, C6, C7, and C8 were recorded, the file
  overwritten; items 2 and 3 updated 2026-12-21 when C2 and the push were recorded, the file
  overwritten; items 2 and 3 updated again 2026-12-21 when C3 and its push were recorded,
  the file overwritten; items 2 and 3 updated 2026-12-21 when C4 was recorded, the file
  overwritten; items 2 and 3 updated 2026-12-21 when C5 and its push were recorded, the file
  overwritten; items 2 and 3 updated 2026-12-21 when C9 and its push were recorded, the file
  overwritten; items 2 and 3 updated 2026-12-21 when C10 and its push were recorded, the file
  overwritten; items 1 to 3 rewritten 2026-12-22 when stage 5.1 was Implemented, for stage
  5.2's plan, the file overwritten; items 1 to 4 rewritten 2026-12-22 when stage 5.1 closed,
  item 3b added, the file overwritten*):

```text
You are the Orchestrator for MovieMaker. Repository C:\git\easy-movie-maker (Git Bash:
cd /c/git/easy-movie-maker; always git --no-pager). This chat has no memory of earlier ones;
the documents are the record.

1. Read, in this order: AGENTS.md (all of it, above all Current phase, Conventions, What to
   ask before doing, Definition of done, and Environment); then
   docs/design/phase-5-playback-and-export.md section 7 (Handoff: State, Do next, the
   lessons of the stage 5.1 run, the traps, the gate, What stage 5.2 needs from stage 5.1,
   what Phases 1 to 4 give Phase 5, the decisions already made), stage 5.2's text in
   section 3 (outcome and every exit criterion, carried ones included), and section 5 (the
   questions); then docs/moviemaker-architecture.md sections 8.2 (the drawing rule), 10
   (audio: the mixer, the preview clock, the preview host), and 6 (commands, history, the
   store), and others as stage 5.2 needs them. For the plan style, stage 5.1's Plan (parts
   A to K) in the Phase 5 document is the model; read the archived
   docs/design/phase-4-audio.md only for comparison.

2. State (2026-12-22): Phases 0 to 4 are Complete. Phase 5 is in progress: stage 5.1
   (store and document lifecycle) is Complete (2026-12-22), on my report that CI's run of
   the pushed head 6f2873a was green; my hand check H1 passed. origin/main was 6f2873a
   when this was written, with nothing unpushed; stage 5.1's closing record (the Phase 5
   document, AGENTS.md, the roadmap, the architecture-docs instructions) may be
   uncommitted. Stage 5.2 (playback controller) is not started: no plan, no code. No
   question is open; the next free number is Q5.27. Check git log, git status, and
   origin/main first, and tell me what you find; assume nothing.

3. First task: ask the Planner for stage 5.2's file-level plan, in the style of stage
   5.1's Plan (parts A to K: summary, public interface, rules with tags, tests mapped to
   rules, lint and registration, sessions with their files and order, shared files, exit
   criteria added, edge cases and known limits, not in this stage, not checked and
   conflicts), built on section 7's "What stage 5.2 needs from stage 5.1" and stage 5.2's
   carried criteria. Run the Planner in small parts, one run per part, each written into
   the document before the next is read: questions first, then the interface, rules,
   tests, lint and registration, sessions, shared files, exit criteria, edge cases, not in
   this stage, could not check; notes in C:/tmp; a finisher after an empty end. Every
   AGENTS.md "What to ask before doing" item and every behaviour choice is an open
   question in section 5, numbered from Q5.27, with options and a recommendation; the
   Planner decides none. Then STOP and report to me: the plan's summary, its questions,
   and what blocks which session. No session starts before I accept the plan.

3b. In that first report, also put to me three decisions still open from stage 5.1:
   (i) the specification section 1 draft under Q5.19: approve, amend, or reject (it is
   not applied; the specification is mine);
   (ii) Plan part K item 17: a newer-schema recovery copy restored read-only is replaced
   by New plus an edit 5 s later without a prompt: keep it as a known limit of 5.1,
   propose a change for later, or change it now;
   (iii) whether stage 5.1's two small carried items are recorded as known limits: the
   untested line `recorded = undefined` in app-state's recovery.ts, and T10 (the first
   write after start-up removes the record even when it names the same file).

4. Standing rules for the whole run:
   - Never push. I push on request only, by an explicit instruction; each push is then
     the Coder's explicit step. Commit locally only when I or an accepted plan say so.
   - No code before I accept a plan.
   - Stop and report to me before going on if anything changes beyond an accepted plan's
     public interface; if anyone edits eslint.config.js, tools/, a package.json, a
     tsconfig, pnpm-lock.yaml, a Playwright configuration, CI (.github/workflows), or a
     vite.config.ts beyond what I approved; if any assertion is loosened or any threshold
     or tolerance changed; or if I report a red CI run.
   - A failure under machine load is re-run, and both runs are reported; nothing is
     loosened to make it pass.
   - Long agent runs sometimes end without a report, their work on disk. Then have the
     Scout check the state (git status, git log, the step's files, the notes in C:/tmp)
     and run a finisher for what is missing; never assume nothing happened.
   - Small steps, each committed locally by its session; one session per run; notes in
     C:/tmp as they go. Run sessions one after another: only docs-only Planner work may
     run beside a Coder that runs no browser.
   - Use the Scout for facts about the repository. You, the Orchestrator, never edit code
     or documents; each document goes to its owner.
   - Run long gates (the full gate, pnpm test:golden) as background scripts that write
     their output to files in C:/tmp and a .done marker; read those files, waiting at most
     sleep 45 between reads.
   - Report a gate only with the commands that ran and what they printed.

5. Alongside Phase 5, Phase 7 continues as its handoff says: the 7.5 A/V offset on Android
   (an external recording or a native audio probe), 7.10, 7.2 and 7.4 on other phones when
   available, and 7.1 on macOS and Linux when a machine or CI runner exists; 7.9 and 7.11
   wait for their Phase 8 tracks. None of them blocks stage 5.2; stage 5.3 needs 7.1 passed
   on Windows, which it has.
```
