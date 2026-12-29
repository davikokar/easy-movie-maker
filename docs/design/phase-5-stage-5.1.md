# Phase 5 stage 5.1 — Store and document lifecycle

**Complete (2026-12-22).** Outcome, exit criteria, and *Result*. The plan is in
[phase-5-stage-5.1-plan.md](phase-5-stage-5.1-plan.md); parts named by a letter (*A* to *K*) are its parts. Sections
cited as §1 to §7 are those of [Phase 5](phase-5-playback-and-export.md).

## Outcome and exit criteria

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

## Result (2026-12-22; Complete)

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

**Decisions on the carried items (2026-12-22, the user, as recommended).** The specification §1
draft under Q5.19 (§5) is **approved as written**, and applied to the specification by the
Planner in the same change. **Known limits of stage 5.1:**

- *K* item 17: a newer-schema recovery copy restored read-only (Q5.25 (b)) is replaced, with no
  prompt, by New and an edit 5 s later; revisited with the Restore dialog in
  [Phase 6](phase-6-desktop-shell.md) stage 6.3.
- The line `recorded = undefined;` after a successful record removal in
  `packages/app-state/src/document/recovery.ts` (line 162 at `d1bc95e`) is untested: removing it
  passes every test.
- T10: the first write after start-up removes the recovery record even when it names the same
  file, so a crash before the new copy is written leaves the old copy without its file link
  (safe: the link is lost, never wrong; its Save becomes Save As).
