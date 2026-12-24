# Phase 5 — Playback and Export

**Status:** In progress (stage 5.1: Complete 2026-12-22, on the user's report that CI's run of the pushed head `6f2873a` was green; stage 5.2: **Implemented (2026-12-23), not Complete**, awaiting the user's hand checks H2 and H3 and the user's report of CI's green run of the pushed head `816f684` (`origin/main`; stage 5.2's *Result*); its history: plan accepted 2026-12-22, C1 done `47893da`, C2 done `bfe8036`, C3 done `622ccdf`, C4 done `24a59ef`, C5 done `bd307fb`, C6 done `a8ed06e`, C7 done `98fcbd5`, C8 done `bb3cc5a`, C9 done `38938cb`, C10 done `696da35`, C11 done `654f71e`, C12 done `9b6ec09` (under the user's decision of 2026-12-22, *K* K47; its changed assertion input accepted 2026-12-23, *K* K48); C13 done `21c3f8a` (2026-12-23, after `9b6ec09`: `playback-controller.spec.ts`, 17 tests, and the hook's `diagnostics()` and `stateLog()`; under Q5.67 (a) and Q5.68 (a), *K* K49, K50); C14, the gate, **failed** at `21c3f8a` (2026-12-23, *K* K51, K52), remediation 1 done `c7cd6e2`, remediation 2 done `24dc182` (the spec, Q5.71 (a)), C14 re-run **passed** at `24dc182` (2026-12-23, the gate of record until re-run 2: unit 10 071 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed), R's first pass done (2026-12-23: no blocking finding, five should-fix, *K* K53), remediation 3 done `03f0c2c` (Q5.72 (a): ER6, TR12, TR13, 18 tests, S1; unit 10 089 in 130 files), C14 re-run 2 **passed** at `03f0c2c` (2026-12-23, the gate of record until re-run 3: unit 10 089 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure), R's re-check done (2026-12-23: five new findings, N1 to N12a, *K* K54; Q5.73 (a)), remediation 4 done `816f684` (ER7, RV7, T111 to T116 in 22 tests; unit 10 111 in 130 files), C14 re-run 3 **passed** at `816f684` (2026-12-23, the gate of record for the stage's code: unit 10 111 in 130 files; browser 313 listed; headed 311 passed, 2 skipped; headless 309 passed, 2 skipped, 2 failed, the known `preview-clock.spec.ts` :673 clock-rate load flake and its :1171 cascade, both passing on a re-run of the file alone, *K* K55), R re-check 2 closed with notes by the user's Q5.75 (a) (2026-12-23: session-store listener findings E1 to E12 known limits under the listener contract, *K* K56), the 17 commits pushed by the user on 2026-12-23 (`6f2873a..816f684`, with `23b7c91`), P's *Result* written 2026-12-23; next the user's H2 and H3 and CI's report, then stage 5.3's plan; Q5.64 to Q5.75 answered 2026-12-23; no question open, the next free number Q5.76) · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 5.2 | Playback controller | **Implemented (2026-12-23), not Complete**: awaiting the user's hand checks H2 and H3 and the user's report of CI's green run of the pushed head `816f684` (pushed by the user on 2026-12-23, `origin/main`); the *Result* written by P the same day; gate of record C14 re-run 3 at `816f684` (unit 10 111 in 130 files; browser 313 listed, headed 311 passed, headless 309 passed with the known :673 flake passing on its re-run, 2 skipped); review closed with notes (Q5.75 (a)). *(History: plan accepted 2026-12-22; C1 done `47893da`, C2 done `bfe8036`, C3 done `622ccdf`, C4 done `24a59ef`, C5 done `bd307fb`, C6 done `a8ed06e`, C7 done `98fcbd5`, C8 done `bb3cc5a`, C9 done `38938cb`, C10 done `696da35`, C11 done `654f71e`, C12 done `9b6ec09`, C13 done `21c3f8a` (the Chrome spec `playback-controller.spec.ts`, 17 tests; browser 311 listed), all local; C14, the gate, **failed** at `21c3f8a` (2026-12-23; browser 3 failed headless, 2 headed; *K* K51), remediation 1 done `c7cd6e2` (`PlaybackState.lastReading`; unit 10 071 in 130 files), remediation 2 done `24dc182` (the spec only, Q5.71 (a), *K* K52; 19 tests in the spec, browser 313 listed), C14 re-run **passed** at `24dc182` (2026-12-23, the gate of record until re-run 2: unit 10 071 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure, no re-run); R's first pass done (2026-12-23: no blocking finding, five should-fix, *K* K53; Q5.72 (a)); remediation 3 done `03f0c2c` (2026-12-23, Node only: ER6, TR12, TR13, T105 to T110 in 18 tests, S1; unit 10 089 in 130 files); C14 re-run 2 **passed** at `03f0c2c` (2026-12-23, the gate of record until re-run 3: unit 10 089 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure, no re-run); R's re-check done (2026-12-23: R1 to R5 and O4 fixed; five new findings from notifications sent outside a command, N1, N1b/N2, N2b, N11, N12, and a notified `t` above `duration`, N12a; *K* K54); Q5.73 (a): remediation 4 done `816f684` (2026-12-23, Node only: ER7, RV7, T111 to T116 in 22 tests; unit 10 111 in 130 files; 37 mutants, 35 killed, 2 equivalent); C14 re-run 3 **passed** at `816f684` (2026-12-23, the gate of record for the stage's code: unit 10 111 in 130 files; browser 313 listed; headed 311 passed, 2 skipped; headless 309 passed, 2 skipped, 2 failed, `preview-clock.spec.ts` :673 shared, the known clock-rate load flake, and its :1171 cascade, both passing on a re-run of the file alone, 17 passed; *K* K55; Q5.74 (a), a known load flake); R re-check 2 **closed with notes by the user's Q5.75 (a)** (2026-12-23: N1 to N12a fixed; new findings from session-store listeners on the controller's diagnostics, E1 to E12, E1 marked blocking in the Reviewer's draft, accepted by the user as known limits under the listener contract; *K* K56); P's record 2026-12-23; Q5.64 to Q5.75 answered 2026-12-23; no question open.)* |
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

### 5.2 Playback controller

- **Outcome:** play, pause, seek, and scrub with latest-request-wins. It recompiles the edit plan on
  every revision (transient ones included) and drives the engine and mixer from the preview clock.
  *(Read as *H* item 6, accepted 2026-12-22: the latest revision, at most once per animation
  frame, never a copy; see *Result*.)*
- **Owner:** Coder.
- **Depends on:** 5.1, Phase 4 stage 4.4 (Complete 2026-12-18).
- **Exit criteria:**
  - Rapid scrubbing renders only the latest requested time, with no backlog.
  - Editing while playing updates the picture and sound without stopping playback.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G46, confirmed by the
    user):* the controller bounds the frame requests in flight, so a burst against a video the
    device refuses cannot open a reader per request before the frame source blocks it (as Phase 3
    G28). *(Narrowed to the bound, *H* item 4, accepted 2026-12-22; see *Result*.)*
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
    one fill (PL2), and one that keeps them (a volume or a fade) loses nothing. *("Once per
    revision" read as *H* item 6, and the scrub's seek decided at its end, *H* item 9, accepted
    2026-12-22; see *Result*.)*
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
    *(Accepted 2026-12-22 with the plan, as *H*'s proposals; see *Result*: "nothing for a plan
    without audio" amended, item 5; the replacement of *Play in sync* narrowed, item 7; "a
    frame late past 45 ms dropped" read as counted late and not shown again, item 12; G16's
    "with a test" narrowed to Node, item 3; R's DR4 check in Electron and the WebView moved to
    Phase 6 stage 6.4 and Phase 9 stage 9.5, item 1; the hidden tab narrowed to Chrome on
    Windows, item 2; the crossfade heard over C9's fixture, item 10.)*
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
    a new host. Phase 4 stage 4.3 *Plan* *B* is the host's public surface. *(Read as "the
    controller creates it from the app's factories", *H* item 8, accepted 2026-12-22; see
    *Result*.)*

#### Plan (2026-12-22; accepted 2026-12-22; status 2026-12-23)

**Status (2026-12-23): the plan is accepted (2026-12-22); sessions C1 to C13, remediations 1
to 4, and the gate's C14 re-run 3 (`816f684`, the gate of record) are done; R's review is
closed with notes by the user's Q5.75 (a) (R re-check 2, *K* K56; Q5.74 (a) the same day); no
question is open. Next: the user's hand checks H2 and H3, then P.** The record follows.
*(2026-12-23, later: the user had the 17 commits pushed (`origin/main` `816f684`), and P's
step P1 wrote the *Result* (after *K*): **stage 5.2 is Implemented (2026-12-23), not
Complete**, awaiting H2, H3, and the user's report of CI's green run of `816f684`.)*

**Status (2026-12-22): the plan is accepted by the user.** Part *B*, the public interface, is
accepted as written, with its two changes to 5.1's accepted *B1* (*B8*: `DiagnosticKind` gains
`'playback'`, `OpenDocument` gains `opened`); Q5.27 to Q5.63 are answered as recommended (§5);
*H*'s standing proposals, *I*'s known limits, and *J*'s items are accepted with the plan. Parts
*A* to *K* stand as written under the recommended answers, which are now the answers. **Stage
5.2 is In progress; C1 (`47893da`), C2 (`bfe8036`), C3 (`622ccdf`), C4 (`24a59ef`), C5 (`bd307fb`), C6 (`a8ed06e`), and C7 (`98fcbd5`) are done, local, 2026-12-22, completing the `app-state` chain; C8 (`bb3cc5a`) and C9 (`38938cb`) are done, local, the same day, C10 (`696da35`, the playground's wiring) and C11 (`654f71e`, the hook) are done, local, the same day, and C12 (`9b6ec09`, *Play in sync* and `sync-check.ts` removed, `preview-clock.spec.ts` over the hook) is done, local, the same day, under the user's decision of 2026-12-22 on its conflict (option (a), *K* K47); the assertion input it changed was accepted by the user on 2026-12-23 (*K* K48, Q5.66 (a)). Q5.64 (C9's fixture differs in sound only, for H3), Q5.65 (the hook's volume edit without a command), and Q5.66 (C12's departure 2) were answered on 2026-12-23, (a) each; C13 stopped on 2026-12-23 before writing anything (HEAD `9b6ec09`) for Q5.67 (test-only methods on the playground's playback hook for T90, T93, and T94; *K* K49), answered by the user on 2026-12-23 as recommended, (a): C13 resumes, adding `diagnostics()` and `stateLog()` to `playback-hook.ts`, the assertions as planned. C13, resumed, is being finished (uncommitted; the spec green on 3 runs; gate and commit pending): T91's anchor check reworked for Chrome's jump-anchor pairs and five spec and hook adjustments, accepted by the user on 2026-12-23 (Q5.68 (a), *K* K50; D7's note).** **C13 is done (`21c3f8a`). C14, the gate, failed at `21c3f8a` on 2026-12-23** (unit and static steps green; browser 3 failed headless, 2 headed, then 1 more on a headed re-run; four shapes, *K* K51); the user answered Q5.69 (a) (`PlaybackState` carries the reading of its latest status change, *B3*'s note) and Q5.70 (a) (a known load flake, *I*) the same day; **remediation 1 is done** (`c7cd6e2`, local, after `21c3f8a`: `PlaybackState.lastReading` and T93's wait; `pnpm test` 10 071 in 130 files; *F*, *Remediation*), and its runs showed T90's shared-page `mode` `'system'` to be the cold start of a fresh page beyond the clock's hold limit at ordinary full-run load (*K* K52), so the user answered **Q5.71 (a)** the same day (T90 warmed up first, its assertion strict, and a new cold-start case per transport), superseding Q5.70 (a) for that shape; **remediation 2 is done**, `24dc182`, local, after `c7cd6e2` (the spec only: T90 warmed up, a cold-start case per transport; 313 browser tests listed, the spec 19; unit unchanged, 10 071 in 130 files; *F*, *Remediation*), and **C14's re-run passed at `24dc182` on 2026-12-23**, the gate of record until C14 re-run 2 (`C:/tmp/c52-gate2/report.md`: unit 10 071 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure, no re-run), then R, H2, H3, and P. **R's first pass is done** (2026-12-23, the Reviewer's review of `24dc182`: no blocking finding, five should-fix, *K* K53), and the user answered **Q5.72 (a)** the same day: **remediation 3** (a Coder, Node only) fixes R1 to R4 and O4 under the new rules ER6, TR12, and TR13 (*C*, 92 rules), adds T105 to T110 (*D*), and removes the rule tags from source comments (S1); RV6's literal reading is confirmed; then C14 re-run 2, R's re-check, H2, H3, and P (*F*, *Remediation*). **Remediation 3 is done** (`03f0c2c`, local, after `24dc182`: ER6, TR12, and TR13 as built, *C*'s notes; T105 to T110 in 18 tests; S1; `pnpm test` 10 089 in 130 files; *F*), and **C14 re-run 2 passed** at `03f0c2c` (2026-12-23: unit 10 089 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure), the gate of record for the stage's code; R's re-check of the fixes followed. **R's re-check is done** (2026-12-23, `C:/tmp/r52-C-report.md`, a draft with its mutation batch unfinished, and `C:/tmp/r52-C.md`; *K* K54): R1 to R5 and O4 fixed, D14 and F4 pinned, and five new failures, all from notifications sent outside a command (the audio's background events and the plan feed: N1, N1b/N2, N2b, N11, N12) or before the feed's clamp (N12a); the user answered **Q5.73 (a)** the same day: **remediation 4** (a Coder, Node only) under the new rules ER7 and RV7 (*C*, 94 rules), with T111 to T116 (*D*, 116 items), then **C14 re-run 3** (once) and **R re-check 2** on the new diff, then H2, H3, and P (*F*); a further failure returns to the Planner and the user. **Remediation 4 is done** (`816f684`, local, after `03f0c2c`, 2026-12-23: ER7 and RV7 as their as-built notes in *C* say; T111 to T116 in 22 tests; `pnpm test` 10 111 in 130 files; 37 mutants, 35 killed, 2 equivalent; *F*, *D*); **C14 re-run 3 passed** at `816f684` (2026-12-23: unit 10 111 in 130 files; browser 313 listed, headed 311 passed, 2 skipped; headless 309 passed with the known `preview-clock.spec.ts` :673 clock-rate load flake and its :1171 cascade, both passing on a re-run of the file alone; *K* K55, Q5.74 answered (a) the same day), the gate of record for the stage's code; then R re-check 2. **R re-check 2 is closed with notes by the user's Q5.75 (a)** (2026-12-23, *K* K56): N1 to N12a fixed; a session-store listener calling a controller command synchronously on a diagnostic the controller reports inside its work breaks ER6's and ER7's guarantees (E1, E1b, E2, E2b, E3, E10, E11, E12; E1 marked blocking in the Reviewer's draft, accepted by the user); **the listener contract** (listeners of the controller and of the session store defer any command they call from a notification; *B3*'s note, ER6's and ER7's notes) and the known limits in *I*, revisited in Phase 6 stage 6.3; no further remediation; Q5.74 answered (a) the same day. Next: H2 and H3 (the user's hand checks, procedures in *F*'s rows), then P. Sessions C1, C8, and C9 were free to start, C1
first: the chain C1 to C7, then C10 to C14, R, H2, H3, and P, with C8 and C9 at any point before
C10 (*F*). The paragraph below is the record of how the plan was written, kept as it stood
after run 11b.

Written by the Planner one part per run, in the layout of stage 5.1's *Plan* (*A* summary, *B*
public interface, *C* rules with tags, *D* tests mapped to rules, *E* lint and registration, *F*
sessions, *G* shared files, *H* exit criteria added, *I* edge cases and known limits, *J* not in
this stage, *K* not checked and conflicts), from stage 5.2's text above, §7, and the code at
`23b7c91`. So far its questions exist (§5, Q5.27 to Q5.63, each open, with its options and a
recommendation; Q5.50 and Q5.51 came from writing *B*, Q5.52 to Q5.54 from writing *C*, Q5.55
and Q5.56 from writing *D*, Q5.57 from writing *F*, Q5.58 from writing *G*, Q5.59 to Q5.62 from writing *I*, Q5.63 from writing *K*), part *B*, the public interface, part *C*,
the rules (89, in 17 groups), and part *D*, the tests (T1 to T104 with two hand sessions, H2 and
H3, and a mapping of every rule; about 9 995 unit tests in 129 files and at least 311 browser
tests listed, *D*'s 309 plus C9's cases, all estimates), part *E*, lint and registration (LR1 to LR7: no lint table,
manifest, tsconfig, lockfile, or configuration change; five typecheck risks, R1 to R5, R4 closed
by *B2*'s required scheduler; no new
question), part *F*, the sessions (C1 to C13, the gate C14, R, H2, H3, and P, with every
rule and test placed in one session), part *G*, the shared files (each file of *F* with the
sessions that touch it, the Orchestrator's hotspots, none touched by a session, and what the
stage must not touch), part *H*, the exit criteria added (H-1 to H-24, eleven proposed
moves, narrowings, or readings of §3's criteria for the user's acceptance (items 1 to 10 and 12;
item 11 withdrawn), and a table of every
§3 criterion to its rules, tests, and sessions), part *I*, the edge cases and known limits
(I1 to I34, each handled, a known limit, or a question, a few in part; ten known limits of
the stage for the user to confirm, each placed in the stage that picks it up; two amendments
proposed for *C* and *D*, RQ2's among them; four questions), and part *J*, what the stage does
not do (export, the product's UI, playback features left out, text and ducking, Electron and
Android, sessions and relinking, and stage 5.1's three items for the user, each with its owner;
thirteen items for the user's acceptance; no new question), and part *K*, what was not
checked and the conflicts (K1 to K45: fifteen defects of parts *B* to *H* and §5 that the
Planner's next run corrects before the plan is offered, sixteen items for the user under §5's
questions or *H*'s proposals, and the rest known and accepted; one new question, Q5.63), all
written on 2026-12-22 under the recommended answers
and **proposed, not accepted**; part *A* is not written yet, and each later
part is written under the recommended answers and marked with the questions it waits for. No
session starts before the user accepts the plan. *(Amended 2026-12-22, runs 11a and 11b: *K*'s
items marked "resolved by run 11" are applied in *B* to *H*, §5's Q5.45 row, and this
paragraph, each with a dated note; the questions are Q5.27 to Q5.63, all open, the next free
number Q5.64. Run 12, 2026-12-22: part *A* written, the heading and the status above
finalised; no other part changed.)* *(2026-12-22, run 13: part *A* is written (*A. Summary*,
below); this paragraph is superseded by the status paragraph above it.)*

##### A. Summary (accepted 2026-12-22)

*(Accepted 2026-12-22 with the plan: *A2*'s proposals are the answers, and *A5*'s items 1 to 5
are accepted; *A5*'s item 6 is decided in stage 5.1's *Result*.)*

Written last (run 12) from parts *B* to *K* as they stand after run 11b, every number checked
against them. Like them, it is **proposed under the recommended answers**; another answer
changes what each part says beside it.

**A1. What the stage builds.** One new folder, `packages/app-state/src/playback/`, holds the
**playback controller**, exported from `app-state`'s root (Q5.27 (a); no new package, entry
point, or dependency, Q5.28 (a), Q5.29 (a); no ADR, Q5.30 (a)). It has four modules (*B1*):

- `render-driver.ts`: the render path, ported from the playground's `createSyncDriver`: one
  render in flight, a later request replacing the single pending one (latest-request-wins), the
  lead, late frames counted and not shown again, the counters (*B7*; RQ rules).
- `plan-feed.ts`: the store's revisions to plans: one subscription, one compiler in
  `'preview'` mode, the latest revision (transient ones included) compiled at most once per
  animation frame and the same plan object sent once to the engine's `plan` and the host's
  `setPlan` (*B5*; RV rules).
- `audio-preview.ts`: the audio context, the feeding worker, the preview host, and the preview
  clock, created by the controller from the app's factories and owned by it, with G16's play
  retries and a failed host's replacement (*B6*; CL, AU, HR, FE rules).
- `controller.ts`: `createPlaybackController` and its commands (`play`, `pause`, `seek`,
  `beginScrub`, `scrubTo`, `endScrub`, `setHidden`, `attachEngine`, `readClock`, `counters`,
  `stats`, `dispose`), its state (`paused`, `starting`, `playing`, `ended`; the playhead
  outside the store, Q5.18 (b)), edits while playing, the end, document changes, visibility,
  diagnostics, and disposal (*B3*, *B4*, *B8*; TR, SB, ED, DO, VS, EP, DG, DP, ER, PD rules).

**The ports the app passes** (*B2*): the session's `store`, `reportFeedIssues`, and
`addReopenTarget`; `resolveAsset` for the compiler; a required `PlaybackScheduler` (`now`,
animation frames, `setTimeout`), so the controller reads no DOM global (K7); the audio's
factories, `PlaybackAudioPorts` (`createContext` at 48 kHz, the worklet module's URL,
`startFeeder`), optional; and the engine worker's page side, `PlaybackEnginePort`, given through
`attachEngine` and sharing the app's request counter. Nothing is added to `core`, `engine`,
`audio`, `platform`, or a source file of `media` (PD2). Two changes to 5.1's accepted *B1*
are part of *B* (*B8*): `DiagnosticKind` gains `'playback'` (Q5.45 (a)) and `OpenDocument` gains
`opened` (Q5.51 (a)); C1 applies them, and only once the user accepts them.

**What it replaces in the playground** (*B10*, Q5.48 (a)): the *Play in sync* driver
(`sync-check.ts` removed; `sync-play.ts` loses `createSyncDriver` and keeps the flash log and
the render delay), its hook `syncPlay` (replaced by `moviemakerPlayground.playback`), and
`mix-preview-check.ts`'s host creation for playback (its Phase 4 tone and crossfade checks keep
their own host). The playground makes one controller after its session and disposes it before
`session.close()`, gives it the `EngineView`'s worker, calls `setHidden` on `visibilitychange`,
and adds a **`Play movie`** control (a test surface, not a UI vocabulary name). The 33 333 µs
stepper behind `playback.spec.ts` and the benchmark stays, renamed `frame-stepper.ts` (C8).
`preview-clock.spec.ts` drives the controller with every assertion as written (D6), and a new
Chrome spec, `playback-controller.spec.ts` (17 tests), checks the controller over the real
engine worker and host. A second video fixture, `video-h264-aac-660hz`, is generated for the
crossfade heard by hand (C9, Q5.57 (a)).

**A2. The main design decisions, as proposed.** Each is §5's recommendation, which the plan is
written under; none is decided.

| Topic | Question | Proposed |
|---|---|---|
| Where it lives | Q5.27 (a) | `app-state`'s `src/playback/`, from its root, over ports the app passes |
| Dependencies, adapters, schema, presets | Q5.28 (a) | none |
| Manifests, tsconfigs, lockfile, lint, configuration | Q5.29 (a) | none |
| A new pattern or an ADR | Q5.30 (a) | no: architecture §8.2, §10.3, §14.1, under ADR-0002 and ADR-0008 |
| Who owns the context, worker, host, clock | Q5.31 (b) | the controller, from the app's factories; it closes them all at `dispose` |
| The user gesture | Q5.32 (a) | `play()` creates and resumes the context before any await; Electron and WebView checks move to Phase 6 stage 6.4 and Phase 9 stage 9.5 |
| A context not running 1 s after `resume()` (G16) | Q5.33 (a) | up to 3 more attempts while the clock holds, then silent on the system clock, one diagnostic |
| The states | Q5.34 (a) | `paused`, `starting`, `playing` (the clock running, G14), `ended`; a hold is `starting` |
| Requests in flight (G46) | Q5.35 (a) | one render in flight in every state; a later request replaces the single pending one |
| Scrub and audio | Q5.36 (a) | silent during a scrub; one `host.seek` at its end |
| Scrub or seek while playing | Q5.37 (a) | a scrub pauses the run for its length; a seek restarts it at once |
| Edits while playing | Q5.38 (b) | the latest revision compiled at most once per animation frame, each plan sent once, never copied |
| An edit that changes the duration | Q5.39 (d) | each run started with the largest safe time; the controller ends it at the current plan's `duration` |
| The end | Q5.40 (a) | stop at the end (`ended`); Play from there starts at 0; no loop |
| Resume | Q5.41 (a) | a seek to the paused time and a play, silent for one priming |
| Hidden | Q5.42 (a) | pause when the app says hidden; no resume when shown |
| Host failure, or no host | Q5.43 (a) | a new host on the same context, at most 3 per controller; then, and at once for `unsupported`, silent on the system clock |
| Feed issues and reopen | Q5.44 (a) | poll `host.stats()` every 100 ms; issues to `reportFeedIssues`; each host an `addReopenTarget` |
| Diagnostics | Q5.45 (a) | a new kind `'playback'` (three keys), engine diagnostics as `'engine'`, through the store's public `reportDiagnostic` (no session method) |
| Clock mode | Q5.46 (a) | `'audio'` once a context exists, silence mixed for a plan without audio; `'system'` only when no host can run |
| Document change | Q5.47 (a) | stop, playhead to 0, compile the new document; undo and redo are edits |
| The playground | Q5.48 (a) | the controller replaces *Play in sync*; the stepper stays, renamed |
| What is checked where | Q5.49 (a) | every rule in Node; Chrome over the real worker and host; by hand the hidden tab, the crossfade, the sync pattern |
| The engine worker shared | Q5.50 (a) | `attachEngine(port)`; the controller posts only `plan` and `render`, with the app's request IDs |
| Seeing a document change | Q5.51 (a) | `OpenDocument.opened`, a change to 5.1's *B1* |
| An empty movie | Q5.52 (a) | `play()` resumes the context and answers `refused: 'empty'`, a fifth `PlaybackRefusal` (a change to *B4*'s code, which lists four) |
| The picture after Close | Q5.53 (a) | the controller posts nothing; the app hides its canvas |
| Hidden during a scrub | Q5.54 (a) | the scrub's remembered run is dropped; paused when shown |
| An app port that throws | Q5.55 (a) | an audio port: silent `'unsupported'`, `play()` still resolves; an engine port: rethrown asynchronously, the slot freed |
| Chrome's system-mode case | Q5.56 (a) | the hook disposes the session's controller and makes one without `audio`, one at a time |
| The second video fixture | Q5.57 (a) | an optional tone frequency in the generator and one new module, `video-h264-aac-660hz`; 17 fixtures |
| Stage 5.3 beside 5.2 | Q5.58 (a) | 5.3's plan after this plan is accepted; its sessions after this stage's P |
| The picture at the end | Q5.59 (a) | a render at `duration` asks for `duration − 1` µs |
| Engine context lost while paused | Q5.60 (b) | the render asked again every 100 ms until drawn or a command |
| Silence after G16's retries | Q5.61 (b) | the next `play()` tries again with a new feeder and host, counted against the limit |
| Context suspended mid-run | Q5.62 (b) | pause as TR4 does; the next click resumes in the gesture |
| The clock read by the spec | Q5.63 (a) | `readClock()` on the controller; the hook's `read()` calls it |

**A3. The sessions** (*F*; one Coder session per run, one after another). *Rules* and *T items*
are *F*'s tables; *About* is the change in unit tests (C13's are browser tests). Every session
also needs *B* accepted and Q5.27 to Q5.30 answered.

| Session | Content | After | Rules | T items | About |
|---|---|---|---|---|---|
| C1 | 5.1's *B1* changes: `'playback'`, `opened` | — | 0 | 2 | +5 |
| C2 | the render driver | C1 (order) | 10 | 12 | +39 |
| C3 | the plan feed | C2 (order) | 7 | 9 | +17 |
| C4 | the audio's start, G16's retries | C1, C3 | 8 | 10 | +24 |
| C5 | the audio's failures, the poll, reopen | C4 | 10 | 10 | +25 |
| C6 | the controller's commands and state; the root's names | C1 to C5 | 32 | 32 | +84 |
| C7 | `attachEngine`, diagnostics, `dispose`, the seeded walk | C6 | 14 | 16 | +40 |
| C8 | the stepper renamed `frame-stepper.ts` | — | 1 | 1 | 0 |
| C9 | the second video fixture, generated on Windows in Chrome | — | 0 | 0 | ≥ 2 browser |
| C10 | the playground's wiring, *Play movie* | C7, C8 | 5 | 1 | +5 |
| C11 | the hook `moviemakerPlayground.playback` | C10, C9 | 0 | 0 | 0 |
| C12 | `preview-clock.spec.ts` over the controller; `sync-check.ts` removed | C11 | 1 | 1 | −27 |
| C13 | `playback-controller.spec.ts` | C12 | 0 | 10 | 17 browser |
| C14 | the gate, once, as background scripts | C1 to C13 | — | — | — |
| R | the Reviewer: fresh clone, mutations, fault injection; owns PD2's check | C14 | 1 | — | — |
| H2 | the user: the hidden tab, the sync pattern (Windows, Chrome, dev server) | C14, R | — | — | — |
| H3 | the user: the crossfade heard | C14, R, C9 | — | — | — |
| P | the Planner's record and the documents | R, H2, H3 | — | — | — |

Order: the `app-state` chain C1 → C2 → … → C7; C8 and C9 at any point before C10, one at a
time; then C10 → C11 → C12 → C13 → C14 → R → H2, H3 → P. Totals: 89 rules (each with one
owner), T1 to T104 (each written by one session), +212 unit tests.

**A4. What blocks which session.** From *F*'s *Needs*; a session waits for every question
named and for the session before it. Q5.27 to Q5.30 and *B* block every session.

| Question | Sessions blocked |
|---|---|
| Q5.31, Q5.33, Q5.46 | C4 |
| Q5.32, Q5.34, Q5.36, Q5.37, Q5.41, Q5.52, Q5.54, Q5.59, Q5.62 | C6 |
| Q5.35 | C2 |
| Q5.38 | C3 |
| Q5.39 | C2, C3, C4, C6 |
| Q5.40 | C2, C6, C13 |
| Q5.42, Q5.53 | C6, C10 |
| Q5.43, Q5.44, Q5.61 | C5 |
| Q5.45 | C1, C3, C4, C5, C7 |
| Q5.47 | C6, C13 |
| Q5.48 | C8, C10, C11, C12 |
| Q5.49 | C9, C11, C13 |
| Q5.50 | C2, C7, C10 |
| Q5.51 | C1, C6, C13 |
| Q5.55 | C4, C7 |
| Q5.56 | C11, C12 |
| Q5.57 | C9 (and through its fixture C11 and H3) |
| Q5.58 | no session; stage 5.3's plan |
| Q5.60 | C7 |
| Q5.63 | C6, C11 |

**Free to start once the plan is accepted:** C1, C8, and C9. Every other session waits for the
one before it in its chain.

**A5. What the user is asked.**

1. **Accept *B*** as written or amended. Flagged: *B8*'s **two changes to 5.1's accepted *B1***,
   `DiagnosticKind` gaining `'playback'` (Q5.45 (a)) and `OpenDocument` gaining
   `readonly opened: number` (Q5.51 (a)), applied by C1 and approved by nothing else. Also
   flagged: under Q5.52 (a) *B4*'s `PlaybackRefusal` gains a fifth value, `'empty'`, which
   *B4*'s code block does not yet show (*C*'s TR10 and the Q5.52 row do).
2. **Answer Q5.27 to Q5.63** (§5, each with its options). The recommended answer of each, one
   line, is *A2*'s table; under them the plan stands as written, and another answer changes the
   parts its row names.
3. **Accept *H*'s eleven standing proposals** (items 1 to 10 and 12; item 11 withdrawn): the
   Electron and WebView gesture check moved to Phase 6 stage 6.4 and Phase 9 stage 9.5; the
   hidden tab checked in Chrome on Windows only; G16's test in Node only; G46 proved as the
   bound only; the 2026-12-18 criterion's `'system'` mode amended (Q5.46 (a)); "once per
   revision" read as the latest at most once per frame; the *Play in sync* replacement narrowed
   (the stepper stays); "the app creates the host" read as "from the app's factories"; the
   scrub's audio decided at its end; the crossfade heard over the new fixture; "dropped" late
   frames read as "counted late and not shown again".
4. **Confirm *I*'s ten known limits** (I4, I8 with I10, I18, I19, I26 with I28, I27, I30, I31,
   I32, I34), each placed in the stage that picks it up.
5. **Accept *J*'s thirteen items**: playback during an export left to stage 5.3's plan; no speed
   control, looping, or preview range; no scrub sound; no preview volume or mute; no media keys
   or Media Session; no background audio; no `KeepAwake` in preview; no gapless edit; the
   Electron checks to Phase 6 stage 6.4; the Android checks to Phase 9 stages 9.4 and 9.5; the
   hidden tab in Chrome on Windows only; no schema, adapter, entry point, dependency,
   configuration, or ADR change; nothing changed outside `app-state` and the playground but
   C9's fixture.
6. **Decide stage 5.1's three open items** (§7, *Do next* (2); this plan neither decides nor
   needs them, and no session of it touches the code they concern): the specification §1 draft
   under Q5.19 (approve, amend, or reject); 5.1's *K* item 17 (a newer-schema recovery copy
   restored read-only and replaced by New and an edit without a prompt); and R's two small
   items from 5.1's re-review, the untested `recorded = undefined` in `app-state`'s
   `recovery.ts` and T10 (the first write after start-up removing the record for the same
   file).

**A6. Standing rules this stage keeps** (*F*, §7's *Lessons*): one Coder session per run, one
after another, never two at once; one local commit per session, with notes in
`C:/tmp/c52-cN-notes.md` and a finisher run after an empty end, never a restart; each session's
own checks only, a spec alone as a smoke run at most; **the gate once, in C14**, as background
scripts writing to `C:/tmp/c52-gate/`; R in a fresh clone with mutations and **fault injection**
of the state machine; no assertion loosened, a failure under load re-run and both runs reported;
**no push** but at the user's request; no change to `eslint.config.js`, `tools/`, a
`package.json`, a tsconfig, `pnpm-lock.yaml`, a Playwright configuration, CI, or a
`vite.config.ts` beyond what the user approved: **under the recommended answers, none**. The one
change outside `packages/app-state` and `apps/playground` is C9's generated fixture under
Q5.57 (a), test material of `media`, no source.

**A7. Totals (estimates, *D* and *F*).** 89 rules in 17 groups; test items T1 to T104, with two
hand sessions (H2, H3); unit tests +212, from 9 783 in 124 files to about **9 995 in 129 files**;
browser tests at least **311 listed** (*D*'s 309, 90 + 22 + 197, plus C9's fixture cases, at
least 2), of which 2 are skipped on an ordinary run (the phone cases); 18 sessions and steps
(C1 to C13, C14, R, H2, H3, P); questions Q5.27 to Q5.63, all open, the next free Q5.64.
*(2026-12-22, as built by C9, `38938cb`: C9 adds exactly 2 browser tests, `media.spec.ts` 25
to 26 and `jobs.spec.ts` 52 to 53, and no unit test; so 294 listed after C9 (90 + 22 + 182)
and **311** once C13's spec lands (90 + 22 + 199). Q5.64 open since C9; answered 2026-12-23,
(a).)*

**What could not be checked** is part *K* (K1 to K45): fifteen defects of the plan, all resolved
by runs 11a and 11b; sixteen items for the user, under §5's questions or *H*'s proposals; and the
rest known and accepted, among them Electron's renderer and Android's WebView (K36), an output
device change (K37), latency unmuted (K38), the new fixture's size (K40), and port 4173 (K41).

##### B. Public interface (accepted 2026-12-22)

A proposal for the user to accept or amend, written under the recommended answers of Q5.27 to
Q5.51; a note beside an item says what another answer would change. Every type below is
imported from the root of `@moviemaker/core`, `@moviemaker/audio`, or `@moviemaker/engine`, or
from `@moviemaker/engine/catalog`, as exported at `23b7c91`, or from `app-state`'s own root (5.1's
*B*). Nothing is added to `audio`, `engine`, `media`, `platform`, or `core`.

**B1. Where it lives, and the root's new exports.** *(Q5.27 (a), Q5.28 (a), Q5.29 (a).)* One
folder, `packages/app-state/src/playback/`, its public names re-exported by
`packages/app-state/src/index.ts` (the one entry point; no `exports` change, Q5.6 (d)), and
checked name by name in `index.test.ts`. The files: `controller.ts` (the factory and its
state), `render-driver.ts` (the render requests and their counters, from the playground's
`createSyncDriver`, B7), `audio-preview.ts` (the context, feeding worker, host, and clock, with
their recovery, B6), `plan-feed.ts` (the store's revisions to plans, B5). Added to the root:

- `createPlaybackController`: the factory (B4).
- `PlaybackController`: what it answers (B4).
- `PlaybackOptions`, `PlaybackSession`, `PlaybackScheduler`, `PlaybackAudioPorts`,
  `PlaybackFeeder`, `PlaybackEnginePort`: what the app passes (B2).
- `PlaybackState`, `PlaybackStatus`, `PlaybackSound`, `PlaybackSilence`: the controller's state
  (B3).
- `PlaybackAnswer`, `PlaybackRefusal`, `PlaybackStart`: the commands' answers (B4).
- `PlaybackCounters`, `PlaybackStats`: what the UI and the specs read of the render path and the
  audio (B7).
- `PLAYBACK_LATE_AFTER_US`, `PLAYBACK_MAX_PLAY_RETRIES`, `PLAYBACK_MAX_HOST_RECOVERIES`,
  `PLAYBACK_FEED_POLL_MS`: the constants the tests and the playground import, never restate.

*(Amended 2026-12-22, run 11b: these four are the root's only constants (T84). RQ11's 100 ms
retry after a `context-lost` skip is an internal constant of `controller.ts`, not exported, so
T84's list is unchanged (Q5.60 (b)). `readClock()` (B4, Q5.63 (a)) answers `audio`'s
`PreviewClockReading`, which the app imports from `@moviemaker/audio`'s root; the root adds no
name for it.)*

*(2026-12-22, C4 as built, `24a59ef`; *B*'s code unchanged: `PlaybackFeeder` and
`PlaybackAudioPorts` (*B2*), `PlaybackSilence` and `PlaybackSound` (*B3*), and
`PLAYBACK_MAX_PLAY_RETRIES` are defined in `audio-preview.ts`, not with the controller in
`controller.ts` as the file list above implies; C6 re-exports them to the root. The root's list
is unchanged.)*

*(2026-12-22, C6 as built, `a8ed06e`; *B*'s code unchanged: the root gains exactly the list
above, the values `createPlaybackController`, `PLAYBACK_FEED_POLL_MS`, `PLAYBACK_LATE_AFTER_US`,
`PLAYBACK_MAX_HOST_RECOVERIES`, `PLAYBACK_MAX_PLAY_RETRIES`, and the sixteen types, pinned by
T84 in `index.test.ts`; the seam `createPlaybackControllerWith` and the factories of the three
other modules are not exported, which T84 also asserts (*E*, LR4).)*

*Under Q5.27 (a); if (b), in each app, B1 to B9 move to `apps/playground/src/` and Phase 6 and
Phase 9 write them again; if (c), a package of its own, then a new workspace package, its
manifest, tsconfig, and lint rows, which Q5.29 (a) rules out and would put to the user. The
page-side engine port is the controller's own type (B2), so `engine`'s root is unchanged.*

**B2. What the app passes.** *(Q5.27 (a), Q5.31 (b), Q5.32 (a), Q5.42 (a), Q5.44 (a), Q5.50 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback controller's ports =====
import type { Asset, CompileMode, Micros, ResolvedMedia } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import type { AppSession } from '../session/session'; // 5.1's B3, in the root

/** The part of the session the controller uses: the store, and the feed path (5.1's FD rules). */
export type PlaybackSession<P> = Pick<AppSession<P>, 'store' | 'reportFeedIssues' | 'addReopenTarget'>;

/** Time and frames; required: the app passes the page's (`performance.now`,
 *  `requestAnimationFrame`, `setTimeout`), so the controller reads no DOM global (PD1, K7). */
export interface PlaybackScheduler {
  /** Milliseconds in `performance.now()`'s origin, the clock's and the frame callback's. */
  now(): number;
  /** One callback at the next animation frame, given its timestamp; answers the handle. */
  requestFrame(callback: (frameTime: number) => void): unknown;
  cancelFrame(handle: unknown): void;
  /** For the feed poll (Q5.44) and RQ11's paused retry (Q5.60 (b)), and nothing else. */
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** The feeding worker the app starts: a module worker running `startMixFeeder` over its own
 *  `MediaAccess` and `AppPaths` (stage 5.2's 2026-12-16 criterion); `Worker` fits. */
export type PlaybackFeeder = Pick<Worker, 'postMessage' | 'addEventListener' | 'removeEventListener' | 'terminate'>;

/** The audio's factories; the controller calls them and owns what they answer (Q5.31 (b)). */
export interface PlaybackAudioPorts {
  /** `new AudioContext({ sampleRate: MIX_SAMPLE_RATE })`; called inside `play()`'s gesture,
   *  before any await, the first time and after a context is closed (Q5.32 (a)). */
  createContext(): AudioContext;
  /** The app's bundled worklet module, which registers `defineMixProcessor` as `MIX_PROCESSOR_NAME`. */
  readonly workletUrl: string | URL;
  /** Called once per host the controller creates, recovery included (Q5.43 (a)). */
  startFeeder(): PlaybackFeeder;
}

/** The engine worker's page side, as the app's view holds it (Q5.50 (a)). */
export interface PlaybackEnginePort {
  /** The controller posts only `plan` and `render`. */
  postMessage(message: Extract<HostMessage, { type: 'plan' | 'render' }>): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  removeEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  /** The app's one counter of request IDs, shared with its own captures; the controller
   *  ignores answers to IDs it did not take. */
  nextRequestId(): number;
}

export interface PlaybackOptions<P> {
  readonly session: PlaybackSession<P>;
  /** The compiler's resolver (`CompileContext.resolveAsset`); `isKnownPreset` is the engine
   *  catalog's, wired by the controller (`core`'s comment on `CompileContext`). */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  /** Absent: no sound ever; the clock runs in 'system' mode (a Node test, an app without audio). */
  readonly audio?: PlaybackAudioPorts;
  /** Required (K7): no default from the page's globals. */
  readonly scheduler: PlaybackScheduler;
}
```

*Semantics.* The app creates the controller after `startAppSession` resolves and before its
first document opens, passing the session it got; the controller observes the store (B5) and
attaches to an engine worker only through `attachEngine` (B4), so the worker and its canvas stay
the view's, created and recreated with it (the playground's `EngineView`, React's StrictMode
included). With no engine attached, playback runs and the playhead moves; nothing is drawn.
`resolveAsset` is the app's because it knows the running system's `AssetPlatform` key, which
`AppSession` does not expose (the playground's is in `media-plan.ts`). The context's
`sampleRate` is checked: a context not at `MIX_SAMPLE_RATE` is closed and the controller plays
silently (B6). *Under Q5.31 (b); if (a), the app creates the host, then `PlaybackAudioPorts` is
replaced by a `host` and a `context` given at creation, and recovery (Q5.43) needs a callback
to the app for a new host. Under Q5.42 (a), the visibility is the app's to tell (`setHidden`,
B4), not a port the controller listens to.* *(Amended 2026-12-22, run 11b, K7: `scheduler` is
required, no longer optional with the page's defaults, so PD1's "read no DOM global" holds with
no exception and T82 checks it; the playground's wiring (C10) passes the page's functions and
the Node tests a local fake (B9). *E*'s R4 is closed by it.)* *(Note 2026-12-22, C4
`24a59ef`: the context is closed only for a wrong rate (AU2) and at `dispose`; `createContext`'s
"after a context is closed" names a case no rule covers (a context closed by the system or the
page), and C4 does not handle it: *K* K46, for C6; no rule edited.)*

**B3. The controller's state.** *(Q5.18 (b), Q5.34 (a), Q5.39 (d), Q5.40 (a), Q5.43 (a),
Q5.46 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback state =====
import type { EditPlan, Micros } from '@moviemaker/core';

/** G14: 'playing' is the clock running, never `play()`'s resolution. */
export type PlaybackStatus = 'paused' | 'starting' | 'playing' | 'ended';

/** Why there is no sound; for logs and a developer's view, never UI text. */
export type PlaybackSilence =
  | 'no-audio-ports'     // the app passed no `audio`
  | 'not-started'        // no play yet, so no context (the gesture creates it)
  | 'wrong-sample-rate'  // the context was not at 48 kHz
  | 'unsupported'        // `createMixPreviewHost` or `play()` answered 'unsupported' after the retries (Q5.33)
  | 'host-failed';       // a host failed past PLAYBACK_MAX_HOST_RECOVERIES (Q5.43)

export type PlaybackSound =
  | { readonly on: true; readonly mode: 'audio' }
  | { readonly on: false; readonly silence: PlaybackSilence };

export interface PlaybackState {
  readonly status: PlaybackStatus;
  /** A scrub is in progress (B4); `status` is 'paused' during it (Q5.37 (a)). */
  readonly scrubbing: boolean;
  /** The playhead: the time last posted for drawing while playing, else the time set by a seek,
   *  a scrub, a pause, or the end; always in [0, duration]. */
  readonly t: Micros;
  /** The current plan's `duration`; 0 without a document. */
  readonly duration: Micros;
  /** The plan last sent to the engine and the host (B5), as the compiler returned it; undefined
   *  without a document. */
  readonly plan: EditPlan | undefined;
  readonly sound: PlaybackSound;
}
```

*Semantics.* The state is the controller's alone (Q5.18 (b)); the store never holds it. One
`PlaybackState` object is replaced on each change and never mutated, as 5.1's `AppState` is,
so the apps' hooks use `useSyncExternalStore` over `getState` and `subscribe` (B4). While
playing, `t` changes at most once per animation frame, at each render posted (B7); a listener
that needs less (Phase 6's time readout) throttles itself. `starting` covers `play()` until the
clock reads `running`, and a hold within a run (a seek while playing, a suspended context,
Q5.34 (a)); `ended` is the playhead at `duration` after a run reached it (Q5.40 (a)); a seek
from `ended` is `paused`. `sound` reads `{ on: false, silence: 'not-started' }` until the first
`play()`. *(Amended 2026-12-22, run 11b, K3, K30: AU6 is the one statement of which silences
last.)* Under Q5.61 (b), `wrong-sample-rate` (AU2), `unsupported` from a refused creation (AU4)
or from an audio port that throws (ER5), and `host-failed` (HR3) last until the controller is
disposed; `unsupported` left by `play()`'s retries (AU5) lasts until the next `play()`, which
makes a new feeder and host on the same context, counted against HR3's limit (Q5.33 (a),
Q5.43 (a)). *If Q5.61 (a)*, every silence but `not-started` lasts until `dispose`. No selector is exported: the state's fields are read
directly. *Under Q5.34 (a); if (b), three states with a hold shown as `playing`, then
`PlaybackState` gains a `waiting: boolean` and `starting` is dropped. Under Q5.46 (a), `sound` is `on` for a plan
with no audio segment once a host runs; if (b), it would read a sixth silence,
`'no-audio-in-plan'`, and the clock would switch mode on an edit.* *(2026-12-22, C4
`24a59ef`: `PlaybackSilence` and `PlaybackSound` are defined in `audio-preview.ts`, as written
above, not with the controller (*B1*'s note). C4's reading: `sound` stays `not-started` after a
host arrives and turns `on` only when that host's first `play()` answers ok; with no audio ports
it reads `no-audio-ports` from the start.)* *(2026-12-23, Q5.69 (a), *K* K51 shape 2:
`PlaybackState` gains a field holding the clock reading the controller used for its latest
`status` change, in the shape of `readClock()`'s answer (`PreviewClockReading`), provisionally
`lastReading`; its exact name, and its value before any reading, are taken from remediation
1's Coder report. A change beyond *B* as accepted, approved by the user for this purpose only:
the hook's `stateLog()` entries carry that very reading, so T90's Chrome CL2 check stays
exactly as strict.)* *(2026-12-23, as built by remediation 1, `c7cd6e2`: the field is
`PlaybackState.lastReading: PreviewClockReading | null`, documented "the clock reading the
controller used for its latest change of `status`, `scrubbing`, or `duration`, as it read it
and never read again; `null` when that change used none". It is set when `status`,
`scrubbing`, or `duration` changes, from the reading the run's pause, end, or frame already
took, never a re-read. The hook's `stateLog()` entries take `state.lastReading ??
controller.readClock()`. A public addition beyond *B* as accepted, accepted by the user as
Q5.69 (a); pinned by four tests in `controller.test.ts` (a `describe` "the reading of a state
change") and by `index.test.ts`'s key list and type.)* *(2026-12-23, Q5.72 (a), *K* K53;
*B*'s types unchanged: `t` is never `-0` (TR13), and with a listener that calls a command
(ER6) each notification carries a state the controller then holds, never one a command
undoes after it.)* *(2026-12-23, Q5.75 (a), *K* K56: **the listener contract.** Listeners of
the controller (`subscribe`) and of the session store must not call controller commands
synchronously from within a notification; they defer (a microtask or the next frame). ER6
and ER7 stay as hardening for the cases they cover; a store listener's synchronous command
on a diagnostic the controller reports inside its work breaks the sentence above (E1, E1b,
E2, E2b, E3, E10, E11, E12): a known limit of stage 5.2 (*I*), revisited in Phase 6 stage
6.3. *B*'s code unchanged.)*

**B4. The factory and the commands.** *(Stage 5.2's outcome; Q5.32 (a), Q5.33 (a), Q5.36 (a),
Q5.37 (a), Q5.39 (d), Q5.40 (a), Q5.41 (a), Q5.42 (a), Q5.47 (a), Q5.50 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback controller =====
import type { Micros } from '@moviemaker/core';
import type { PreviewClockReading } from '@moviemaker/audio';

export type PlaybackRefusal =
  | 'no-document'   // play, seek, beginScrub without a document
  | 'scrubbing'     // play, seek, beginScrub during a scrub
  | 'no-scrub'      // endScrub without one
  | 'empty'         // play with a plan of `duration` 0 (TR10, Q5.52 (a); if (b): not a value,
                    // the run starts and ends at its first frame and play resolves 'stopped')
  | 'disposed';     // any command after `dispose`

export type PlaybackAnswer =
  | { readonly ok: true }
  | { readonly ok: false; readonly refused: PlaybackRefusal };

/** What `play()` resolves with, once the run's clock reads 'running' or the run stopped first. */
export type PlaybackStart =
  | { readonly ok: true; readonly from: Micros; readonly sound: PlaybackSound }
  /** 'stopped': a pause, a seek, a scrub, a document change, or `dispose` came first. */
  | { readonly ok: false; readonly refused: PlaybackRefusal | 'stopped' };

export interface PlaybackController {
  getState(): PlaybackState;
  /** Called once per change, after it; answers the unsubscribe (as 5.1's store). */
  subscribe(listener: (state: PlaybackState, previous: PlaybackState) => void): () => void;

  /** Starts a run at `t`, or at 0 from 'ended' (Q5.40 (a)). Synchronously, before any await, it
   *  creates the context the first time and calls `resume()` in the caller's gesture (Q5.32 (a));
   *  call it from the click. While already starting or playing it answers the run under way. */
  play(): Promise<PlaybackStart>;
  /** Stops the clock and pauses the host (G9); answers the time it stopped at (Q5.41 (a)). */
  pause(): Micros;
  /** Moves the playhead to `t`, clamped to [0, duration]; while playing, restarts the run there
   *  (Q5.37 (a)). Throws `RangeError` for a `t` that is not a safe integer ≥ 0. */
  seek(t: Micros): PlaybackAnswer;

  /** Pauses a run for the scrub's length; the audio is silent (Q5.36 (a)). */
  beginScrub(): PlaybackAnswer;
  /** The picture at `t`, clamped; latest-request-wins (B7). Ignored outside a scrub. Throws
   *  `RangeError` for a `t` that is not a safe integer ≥ 0, even outside a scrub (ER1). */
  scrubTo(t: Micros): void;
  /** Ends the scrub at its last time; restarts the run there if one was paused by it, with one
   *  `host.seek` (Q5.36 (a), Q5.37 (a)). */
  endScrub(): PlaybackAnswer;

  /** The app's page or window was hidden (true) or shown; hidden pauses, shown does nothing (Q5.42 (a)). */
  setHidden(hidden: boolean): void;

  /** Attaches the view's engine worker: posts the current plan, then a render at `t`; answers the
   *  detach. A second attach detaches the first (Q5.50 (a)). */
  attachEngine(port: PlaybackEnginePort): () => void;

  /** The current run's clock read now, without awaiting (`holding` and the mode included);
   *  `{ t: state.t, state: 'paused', mode: 'system' }` when no run has a clock (CL7, Q5.63 (a)). */
  readClock(): PreviewClockReading;

  /** The render path's counters since the controller was made (B7). */
  counters(): PlaybackCounters;
  /** The counters, the clock's stats, and the host's, for the specs and a developer's view (B7). */
  stats(): Promise<PlaybackStats>;

  /** Stops, unsubscribes from the store, detaches the engine, removes its reopen targets, closes
   *  the host, terminates the feeding worker, and closes the context; idempotent. */
  dispose(): Promise<void>;
}

export function createPlaybackController<P>(options: PlaybackOptions<P>): PlaybackController;
```

*Semantics.* A refusal is an answer, not a throw, as in 5.1's store; a time that is not a
non-negative safe integer is a programming error and throws (ADR-0003's `Micros`). Read-only
documents play (5.1's fourth exit criterion; the specification §1). `play()` while a run is
starting or playing answers the same pending start, so two clicks start one run; `pause()`
while paused answers `t`. A document change (New, Open, a restore, Close; Q5.47 (a), Q5.51 (a))
stops the run, sets `t` to 0, and settles a pending `play()` with `stopped`; undo and redo are
edits and keep playing (B5). `dispose` is not a session method: the app calls it before
`session.close()`, which is the order the playground's teardown follows (B10). *Under
Q5.36 (a) and Q5.37 (a); if a scrub seeked the audio on each step (Q5.36 (b)), `scrubTo` would
also `host.seek`, and the state would need a `scrubbing` sound. If the run continued during a
scrub (Q5.37 (b)), `beginScrub` would not pause it and each `scrubTo` would restart it. Under
Q5.40 (a); if (b), the end sets `t` to 0 and `ended` is reached only for an instant; a loop (c)
would add a `loop` option.* *(Amended 2026-12-22, run 11b, K4, K22: `scrubTo`'s comment names
ER1's `RangeError`; `readClock()` is added under **Q5.63 (a)** for the playground's hook, whose
`read()` calls it (CL7, D6, *F*'s C11). If Q5.63 (b), `readClock()` is not added and the hook
builds a reading from `getState()`; if (c), it is not added and D6's two whole-reading
assertions change, the user's alone.)* *(2026-12-22, run 13: under **Q5.52 (a)** `PlaybackRefusal`
has five values, `no-document`, `scrubbing`, `no-scrub`, `empty`, and `disposed`; `empty` is
`play()`'s alone, for a plan of `duration` 0, after the context is created and resumed in the
gesture, with no run started and the state unchanged (TR10). If Q5.52 (b), `empty` is not a
value: the run starts and ends at its first frame and `play()` resolves `stopped`.)*
*(2026-12-22, C6 as built, `a8ed06e`; *B*'s code unchanged. Internal to `controller.ts`, not in
the root: `createPlaybackControllerWith(options, internals)`, the seam the tests drive; a clock
wrapper that reports `'ended'` once the reading reaches `duration` (TR8's note); wrappers around
`createContext` and `createMixPreviewHost` that track the context's state (CL6) and the live host
(`stats().host`), since `audio-preview.ts` exposes neither. `attachEngine`, its detach, and
`dispose` exist in a basic form because C6's tests need an engine port; RQ11, ER5's engine half,
and DG3 stay C7's (*F*'s C7 row).)* *(2026-12-23, Q5.72 (a), *K* K53; *B*'s code unchanged:
`subscribe`'s "as 5.1's store" is read with ER6: a listener may call any command, and the
command it interrupted completes against the state the listener left, never throwing (R's R1
to R4); `seek` and `scrubTo` accept `-0` as `0` (TR13), their `RangeError` otherwise
unchanged; a seek while a `host.play()` is pending is TR12's.)* *(2026-12-23, as built in
remediation 3, `03f0c2c`: *B*'s code still unchanged; `index.ts` unchanged, no new export;
ER6, TR12, and TR13 as their as-built notes in *C* say.)* *(2026-12-23, Q5.75 (a), *K* K56:
`subscribe` is bound by the listener contract (*B3*'s note): a listener defers any command
it calls; ER6 and ER7 are hardening, not a licence.)*

**B5. The store's revisions to plans.** *(Stage 5.2's outcome and its 2026-12-10 and 2026-12-16
criteria; Q5.38 (b), Q5.39 (d), Q5.45 (a), Q5.47 (a), Q5.51 (a).)* No new public name; the rules
the interface fixes:

- The controller subscribes to `session.store` once, at creation, and reads
  `selectRevision(state)` (5.1's *B1*), which answers the transient revision during a gesture,
  so a drag is played as it moves. It keeps **one** compiler, `createCompiler({ resolveAsset,
  isKnownPreset })` with `isKnownPreset` from `@moviemaker/engine/catalog`, and compiles in
  `'preview'` mode; the compiler's memo per revision (`WeakMap`) gives the same plan object for
  the same revision.
- A store change only marks the revision; the controller compiles the latest marked revision at
  the next animation frame (Q5.38 (b)), and, if its plan is not the one last sent, sends that
  object, uncopied, to the engine's `plan` and the host's `setPlan` (2026-12-10 and 2026-12-16
  criteria, MX7, PR4) and sets `state.plan` and `state.duration`. A revision the store passed
  through between two frames is never compiled or sent. *If Q5.38 (a), every revision is
  compiled and sent at once, and nothing here waits for a frame.*
- While paused, a new plan is drawn at `t` (one render, B7), `t` clamped to the new duration;
  while playing, the run goes on (stage 5.2's second criterion) and ends when the clock's time
  reaches the current plan's `duration` (Q5.39 (d): each run is started with
  `Number.MAX_SAFE_INTEGER` as the clock's duration, so `audio`'s clock is unchanged).
- A document change (Q5.51 (a): `OpenDocument.opened` differs, or the document appears or goes)
  is handled as in B4 before the new plan is sent.
- The plan's own `diagnostics` are not reported (Q5.45 (a): Phase 6's); a compile that throws is
  a programming error, rethrown asynchronously, the last plan kept.

*(2026-12-22, C3 as built, `622ccdf`; *B* unchanged, no root name: `plan-feed.ts` defines
internal `PlanFeedScheduler` (`requestFrame`, `cancelFrame`; a structural subset of *B2*'s
`PlaybackScheduler`, which is C6's), `PlanFeedTarget` (hooks `playhead`, `documentChanged`,
`sendPlan`, `clearPlan`, `settle`, `draw`; C6's `sendPlan` posts the engine's `plan`, calls the
driver's `planPosted()`, then `host.setPlan`, in that order), and `PlanFeed` (`flush()`,
`plan()`, `dispose()`). The session's readings, for the user to see: `flush()` is public and
idempotent, and C6 calls it at the start of each run frame and before a run's first `host.seek`
(so RV5 holds); a flush cancels the feed's pending frame; a document change is noticed at the
frame, `documentChanged()` called before `sendPlan`; an identical plan object sends nothing but
draws at 0 (the Coder's words); a stop is delayed until the next frame, or until C6 calls
`flush()` in a command; the feed marks a frame at creation if the store already holds a
document. RV6, TR11, and ER2 carry their own notes.)*

**B6. The audio: context, host, clock, and their recovery.** *(Stage 5.2's 2026-12-16 and
2026-12-18 criteria, G9, G14, G16; Q5.31 (b), Q5.32 (a), Q5.33 (a), Q5.43 (a), Q5.44 (a),
Q5.46 (a).)* No new public name besides the constants:

```ts
export const PLAYBACK_MAX_PLAY_RETRIES = 3;     // Q5.33 (a): attempts after the first
export const PLAYBACK_MAX_HOST_RECOVERIES = 3;  // Q5.43 (a): new hosts per controller (one per session, PG1)
export const PLAYBACK_FEED_POLL_MS = 100;       // Q5.44 (a): the playground's ISSUE_POLL_MS
```

- **Creation.** The first `play()` calls `audio.createContext()` and `context.resume()`
  synchronously (Q5.32 (a)), then `audio.startFeeder()` and `createMixPreviewHost({ context,
  workletUrl, feeder })`, the transport left to the host; then `host.setPlan(plan)` with the
  plan last sent, and `createPreviewClock({ audio: { context, host }, now })`. Without `audio`,
  or with the context at the wrong rate, the clock is `createPreviewClock({ now })` in
  `'system'` mode. Once a host exists it plays every plan, with or without audio segments
  (Q5.46 (a)).
- **A run.** `host.seek(mixFrameAt(from))`, `host.play()` when paused, then `clock.start(from,
  Number.MAX_SAFE_INTEGER)` (DR rules); `status` is `starting` until `clock.read()` is
  `running` (G14), then `playing`. A pause, a scrub, a seek, or the end calls `host.pause()`
  and `clock.stop()` together (G9).
- **G16.** A `play()` answering `{ ok: false }`, code `'unsupported'`, is retried while the clock
  holds, up to `PLAYBACK_MAX_PLAY_RETRIES` more times; a success after the clock fell to
  `'system'` restarts the run at the time then read; after the last, `sound` becomes
  `{ on: false, silence: 'unsupported' }` and the run goes on in `'system'` mode with one
  diagnostic (B8). *(Amended 2026-12-22, run 11b, K5: after the last failure the host is
  closed, its feeder terminated, and its reopen target removed (AU5); the silence then lasts as
  AU6 says, under Q5.61 (b) until the next `play()`, which makes a new feeder and host counted
  against `PLAYBACK_MAX_HOST_RECOVERIES`.)*
- **Feed and failures.** While a host exists, its `stats()` is read every
  `PLAYBACK_FEED_POLL_MS` (through the scheduler's timeout); each new issue goes once to
  `session.reportFeedIssues`, and each host is registered with `session.addReopenTarget(host)`
  when created and removed when closed. A `failure` (`processor-failed`, `feeder-failed`,
  `module-failed`) closes the host and terminates its feeder, and a new host on the same
  context replaces it, at most `PLAYBACK_MAX_HOST_RECOVERIES` times; a run under way restarts
  at the time read. Past the limit, or at once for a creation answering `'unsupported'`,
  `sound` turns silent and playback goes on in `'system'` mode (Q5.43 (a)). Which silences
  last, and until when, is AU6's alone (amended 2026-12-22, run 11b, K3, K30).
- **Closing.** `dispose` closes the host, terminates the feeder, and closes the context, which
  the host's own `close` leaves (stage 5.2's 2026-12-16 criterion). The controller exposes no
  host, context, or clock; the specs reach them through `stats()` (B7) and the playground's
  hook (B10).

*Under Q5.31 (b); if (a), creation and recovery leave the controller and B6 keeps only the run
and the polling. Under Q5.33 (a) and Q5.43 (a), the two limits are the numbers above; another
answer changes only the constants.*

*(2026-12-22, C4 as built, `24a59ef`; *B*'s code unchanged: `audio-preview.ts` defines
`PLAYBACK_MAX_PLAY_RETRIES` (3), the public types of *B1*'s note, and internal
`createAudioPreview(options, internals)`, `AudioPreview` (`gesture`, `setPlan`, `clearPlan`,
`startRun`, `stopRun`, `readClock`, `clockStats`, `sound`, `dispose`), and `AudioPreviewTarget`
(`waitingRunStart`, `runStarted(clock, from)`, `soundChanged`); `addReopenTarget` and
`reportDiagnostic` are passed in as plain functions (the controller passes
`session.addReopenTarget` and `store.reportDiagnostic`). The session's readings are on *F*'s C4
row and in the notes beside AU5, HR1, T26, and T29.)* *(2026-12-22, C5 as built, `bd307fb`;
*B*'s code unchanged: `PLAYBACK_MAX_HOST_RECOVERIES` and `PLAYBACK_FEED_POLL_MS` defined in
`audio-preview.ts`; `AudioPreviewOptions` gains `reportFeedIssues`, `setTimeout`, and
`clearTimeout`; the readings are on *F*'s C5 row and beside AU6, HR1, HR3, FE1, FE4, DP2, ER4,
and ER5.)*

**B7. The render path.** *(Stage 5.2's first criterion, G46's criterion, the 2026-12-18
criterion's DR and LF rules; Q5.35 (a).)*

```ts
// ===== @moviemaker/app-state root: the render path's counters =====
import type { Micros } from '@moviemaker/core';
import type { MixPreviewStats, PreviewClockStats } from '@moviemaker/audio';

/** A frame answered later than this after its display instant is counted late and not drawn again. */
export const PLAYBACK_LATE_AFTER_US: Micros = 45_000;

/** The playground's `SyncCounters`, kept by name, plus the scrub's and the paused renders. */
export interface PlaybackCounters {
  readonly posted: number;
  readonly answered: number;
  /** Answers that were `frame-skipped`. */
  readonly skipped: number;
  readonly late: number;
  readonly maxLatenessUs: number;
  readonly lastLatenessUs: number | null;
  /** Frames not posted because one was in flight while playing: the frames dropped. */
  readonly waits: number;
  /** Requests replaced, unposted, by a later one while one was in flight (scrub, paused edits). */
  readonly replaced: number;
  readonly holds: number;
  readonly behindClock: number;
  /** The estimate of how long after a post its picture is seen (median of the last 8 round trips
   *  plus a frame interval); null before an answer. */
  readonly leadMs: number | null;
}

export interface PlaybackStats {
  readonly state: PlaybackState;
  readonly counters: PlaybackCounters;
  /** Null before a clock exists. */
  readonly clock: PreviewClockStats | null;
  /** Null without a host; the host's `stats()` as it answered. */
  readonly host: MixPreviewStats | null;
}
```

*Semantics.* At most **one** render is in flight, in every state (G46's bound, Q5.35 (a)). While
playing, each animation frame asks the clock for its time at the picture's display instant
(`now + lead`) and posts it only if no render is in flight and the time is later than the last
posted (the C4 fix `ae37a46`); a frame answered more than `PLAYBACK_LATE_AFTER_US` after its
instant is counted late. While paused or scrubbing, a request made while one is in flight
replaces the single pending one (`replaced`), which is posted when the answer comes unless it
asks for the time just answered; so a burst of scrub steps posts at most two renders, the
first and the latest (the first criterion). The request IDs come from the port's
`nextRequestId()` (Q5.50 (a)); an answer to another ID is ignored, and a `frame-skipped` frees
the slot as a `frame-ready` does. The UI gets the counters through `counters()` and `stats()`,
never as state changes (Q5.45 (a), Phase 4 Q4.30 (a)). An engine detached with a render in flight
frees the slot. *Under Q5.35 (a); if (b), two in flight, then G46's bound is 2 and `waits`
counts the third.* *(Added 2026-12-22, run 11b: while paused or ended, a render answered
`frame-skipped` `context-lost` is asked again every 100 ms through the scheduler's `setTimeout`
(RQ11, Q5.60 (b)); the 100 ms is an internal constant of `controller.ts`, not a root export. A
render for a playhead at `duration` asks for `duration − 1` µs (TR11, Q5.59 (a)).)*

*(2026-12-22, C2 as built, `bfe8036`; *B* unchanged: `render-driver.ts` defines
`PLAYBACK_LATE_AFTER_US` and `PlaybackCounters` as above, and internal `createRenderDriver`,
`createRenderSender`, and `playbackStartTime`, none exported from the root yet (C6 does). The
session's own internal choices, for the user to see: an internal `RenderObserver` (optional
`clockRead` and `frameAnswered` callbacks) lets a copied test keep its flash assertion while
the flash log stays in the playground; `restart(clock)` drops the unused `from` argument.)*

**B8. Diagnostics.** *(Q5.45 (a); a change to 5.1's *B1* as accepted.)* The controller reports
through `session.store.reportDiagnostic`, which 5.1's public store already has, so **no session
method is added** (*B3* unchanged; Q5.45's recommendation names one, which the store makes
unneeded: a dated note is beside Q5.45 in *Options*). Reported:

| Key | Kind | Code | When |
|---|---|---|---|
| `playback:host-failed` | `'playback'` | the failure's code | each host `failure` (B6), replaced by the next |
| `playback:host-unavailable` | `'playback'` | `'unsupported'` or `'wrong-sample-rate'` | no host can run; silent from then on |
| `playback:play-failed` | `'playback'` | `'unsupported'` | the G16 retries ran out |
| `engine:<code>[:<assetId or presetId>]` | `'engine'` | the `EngineDiagnostic`'s `code` | each `diagnostic` message from the attached worker |

The message is for logs, never UI text, as 5.1's. Two changes to 5.1's accepted *B1*, each for
the user to accept with *B*:

- *(2026-12-22, proposed, Q5.45 (a))* `DiagnosticKind` gains `'playback'`:
  `'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback'`.
- *(2026-12-22, proposed, Q5.51 (a))* `OpenDocument` gains `readonly opened: number`, increasing
  per session at each New, Open, or restore that succeeds and kept by every edit, so a document
  change is seen by a field (B5) rather than guessed from the history. *(2026-12-22, as built
  in C1, `47893da`: the counter starts at 1, as the store's notice IDs do; the plan did not
  say, so this is the session's decision. `document/controller.ts` unchanged: it calls
  `setDocument` only on success.)*

*If Q5.45 (b), the controller reports nothing, B4 gains a `lastFailure` the app reads, and *B1*
keeps its five kinds; if (c), the three playback keys use `'engine'` and *B1* keeps its five
kinds. If Q5.51 (b), `OpenDocument` is unchanged and the app calls a `documentChanged()` method
added to B4 after each New, Open, restore, or Close.*

**B9. Test-only pieces.** *(Test instructions, *Unit test style*, *app-state tests*; Q5.49 (a).)*
No test-only entry point and no shared helper file: each fake is local to its test file, as the
*app-state tests* convention says, and `platform`'s fakes come from
`@moviemaker/platform/testing` where a real session is built.

- **An internal seam**, `createPlaybackControllerWith(options, internals)` in `controller.ts`,
  not exported from the root (as `audio`'s `createMixPreviewHostWith`): `internals` may replace
  `createMixPreviewHost` and `createPreviewClock`, so the rules of B6 run over a recording fake
  host (seek, play answers scripted per call, `stats()` with issues and a `failure`) and a fake
  clock (scripted readings), and over the real clock with a fake `PreviewClockContext`.
- **A local fake scheduler** (`advance(ms)`, frames run by hand with their timestamps), a
  **local fake engine port** recording `plan` and `render` posts and answering them when the
  test says, and a **local fake `PlaybackAudioPorts`** whose context records `resume()` and
  whether it was called before the first await, and whose feeder records `terminate`.
- **The session** is either `startAppSession` over `createFakePlatform` and a fake job worker (as
  5.1's session tests) or a local `PlaybackSession` fake over 5.1's store; no DOM global is read
  (the getters of *app-state tests*).

**B10. The playground.** *(Q5.48 (a), Q5.49 (a), Q5.50 (a); stage 5.2's 2026-12-18 criterion.)*

- **Replaced:** `apps/playground/src/sync-check.ts`'s run (its module state, `begin`,
  `stopRun`, the frame loop) and `sync-play.ts`'s `createSyncDriver` and `syncStartTime`, whose
  rules move to `render-driver.ts` and the controller (B7, B4); `sync-play.ts` keeps the flash
  log and `withRenderDelay`, which are the playground's test material. `mix-preview-check.ts`'s
  context, feeding worker, and host creation give way to the controller's `PlaybackAudioPorts`,
  which the playground builds from its `mix.worklet.ts` URL and `mix-feed.worker.ts`; its tone and
  crossfade checks keep their host for the Phase 4 specs.
- **Kept, renamed:** `play.ts`'s 33 333 µs stepper (Phase 3 Q3.21) as the decode check behind
  `playback.spec.ts` and the benchmark, under a name that is not "play" (the name is part *F*'s).
- **Wiring:** the playground creates the controller after its session (`app-session.ts`), gives
  the `EngineView`'s worker to `attachEngine` through a port whose `nextRequestId` is the view's
  own counter, and detaches it while a fixture view posts its own `plan` (Q5.50 (a)); its
  `visibilitychange` calls `setHidden`.
- **The hook:** `moviemakerPlayground.playback`, replacing `SyncPlayHook`: `arm` builds the sync,
  silent, tone, or crossfade project and opens it with `session.documents.newDocument(project,
  { discard: true })` (so the controller plays a document, not a plan); `started()`, `pause()`,
  `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit(...)` (a store command while
  playing), `setHidden(hidden)`, `state()`, `stats()`, `flashes()`, `setRenderDelay(ms)`,
  `suspendContext()`, `failFeeder()` (terminates the feeding worker, for the recovery check), and
  `close()`. The spec still clicks *Play* for the gesture. The names are part *F*'s to fix.
  *(Amended 2026-12-22, run 11b: the hook also has `read()`, calling the controller's
  `readClock()` (CL7, Q5.63 (a)); the wiring passes the page's `PlaybackScheduler` (B2, K7); the
  control is *Play movie* (*F*'s C10).)* *(Note 2026-12-22, C11 `654f71e`: the hook also has
  `play()` (a resume from the page; the first run still needs the click) and `counters()`;
  `edit('volume')` has no command behind it (Q5.65, accepted 2026-12-23: (a), for the test hook
  only); the names as built are on *F*'s C11
  row.)* *(Note 2026-12-23, Q5.67 (a): the hook also has `diagnostics()` (the store's
  `diagnostics`) and `stateLog()` (the controller's state changes since the last `arm`, each
  with the clock reading), test-only, added by C13 for T90, T93, and T94.)*

**What 5.2 reads from 5.1 and from `audio`, `engine`, `media`, and `core`.**

| Name | Package | Used for |
|---|---|---|
| `AppSession` (`store`, `reportFeedIssues`, `addReopenTarget`) | `app-state` (5.1) | the controller's session input (B2), the feed path (B6) |
| `AppStateStore.subscribe`, `getState`, `reportDiagnostic`; `selectRevision` | `app-state` (5.1) | revisions to plans (B5), diagnostics (B8) |
| `OpenDocument` (`opened`, proposed) | `app-state` (5.1) | document changes (B5, Q5.51) |
| `DiagnosticKind` (`'playback'`, proposed), `Diagnostic` | `app-state` (5.1) | B8 |
| `createCompiler`, `EditPlan`, `Asset`, `CompileMode`, `ResolvedMedia`, `Micros` | `core` | one compiler per controller (B5) |
| `isKnownPreset` | `engine/catalog` | the compiler's preset check (B5) |
| `HostMessage`, `WorkerMessage`, `EngineDiagnostic` | `engine` | the engine port (B2), render answers (B7), engine diagnostics (B8) |
| `createMixPreviewHost`, `MixPreviewHost`, `MixPreviewStats`, `MixPreviewFailureCode`, `MIX_SAMPLE_RATE` | `audio` | the host's creation, run, polling, and recovery (B6) |
| `createPreviewClock`, `mixFrameAt`, `PreviewClock`, `PreviewClockStats` | `audio` | the clock and its runs (B6, B7) |
| `MixFeedIssue` | `audio` | passed on to `reportFeedIssues` (B6) |
| `createPreparedAudioSource` | `media` | not by the controller: the app's feeding worker (B2's `startFeeder`) |

##### C. Rules (accepted 2026-12-22, under the recommended answers)

Each rule is tagged for the tests (*D*) to cite, states one thing a test can observe, and names
where it comes from: a stage 5.2 criterion, a question of §5, an architecture section, or a
Phase 4 rule it keeps ([Phase 4](phase-4-audio.md) stage 4.4 *Plan* DR and LF, CK and FB;
stage 4.3 PR4, SK3, PL2; stage 4.2 MX7). Every rule is written under the **recommended** answer
of each question it names, marked `Q5.xx (a)`; where another option would change it, a short
*if (b)* says how. Nothing here decides a question; Q5.52 to Q5.54 are new, from writing this
part (§5). The tags are new to this document (those already in it are AS, CP, DC, DH, DR, FD,
FI, HO, JW, MP, MX, PL, PR, RC, RO, SK, ST, SU, SW, and WL): **RQ** render requests, **SB**
scrubbing, **TR** transport (play, pause, seek, resume, the end), **CL** the clock, **AU** the
audio's start (the gesture, creation, G16), **HR** host failure and recovery, **FE** feed issues
and reopen, **RV** revisions to plans, **ED** edits while playing, **DO** document changes,
**VS** visibility, **EP** the engine port, **DG** diagnostics, **DP** dispose, **ER** errors at
the boundaries, **PD** package and dependencies, **PG** the playground. 83 rules.
*(Amended 2026-12-22, run 11a: 89 rules. Six rules added from *K* and §5, each under its
question's recommended answer: RQ11 (Q5.60), TR11 (Q5.59), CL6 (Q5.62), CL7 (Q5.63), AU6
(Q5.61, the silences that last), ER5 (Q5.55); RQ2, AU2 to AU5, CL1, CL3, HR3, ER4, PD1, and
PD2 amended, each with a dated note. No tag renumbered.)*
*(Amended 2026-12-23, Q5.72 (a), after R's review of `24dc182` (*K* K53): 92 rules. Three
rules added, each appended to its group: TR12 (a superseded host `play()` that answers
`unsupported`, R's O4), TR13 (minus zero, R's R5), and ER6 (re-entrant listeners, R's R1 to
R4); RV6's reading confirmed by the user; CL4, EP3, EP4, and RV6 gain the tests R found
missing (*D*, T107 to T109). No tag renumbered.)*
*(Amended 2026-12-23, Q5.73 (a), after R's re-check of `03f0c2c` (*K* K54): 94 rules. Two
rules added, each appended to its group: ER7 (notifications sent outside a command, by the
audio's background events and by the plan feed, under ER6's deferral and epoch guards; R's
N1, N1b/N2, N2b, N11, N12) and RV7 (*B3*'s invariant as a rule: every notified state has
`t` in `[0, duration]`, `duration` 0 implying `t` 0; R's N12, N12a). No tag renumbered.)*
One reading of the code beside them: `audio`'s clock resets its mode to `'audio'` at each
`start` (`preview-clock.ts`, FB3), which AU5's and HR2's restarts rely on.

*Observed* names what a Node test reads, over the fakes of *B9*: the fake engine port's posts
and the answers the test gives, the fake host's and fake clock's call logs, `getState()` and the
listener's calls, `counters()` and `stats()`, the fake scheduler's pending frames and timeouts,
and the store's diagnostics. A rule observed only in Chrome or by hand says so. The rules of
the playground's driver are kept as the code at `23b7c91` has them (`sync-play.ts`'s
`createSyncDriver`, `sync-check.ts`'s run), not as first planned in Phase 4.

**Render requests (RQ).** Stage 5.2's first criterion, G46's criterion; B7; architecture
§8.2, §14.1.

- **RQ1 One in flight.** In every state (paused, scrubbing, starting, playing, ended), at most
  one `render` the controller posted is unanswered. *Observed:* across any script, the fake
  port's `render` posts minus the answers given never exceed 1. *(G46; Q5.35 (a); if (b), 2.)*
- **RQ2 Latest wins, paused or scrubbing.** A request made while a render is in flight replaces
  the single pending one, counted in `replaced`; when the answer comes the pending one is posted,
  unless it asks for the time just answered by a `frame-ready` and no plan has been posted since
  that render was posted. *Observed:* N `scrubTo` calls
  with no answer post one render; after its answer, exactly one more, at the last time;
  `replaced` is N − 2; a pending request at the time just answered, made after a new plan was
  posted, is posted. *(First criterion; Q5.35 (a).)* *(Amended 2026-12-22, run 11a, K1: the
  time just answered was drawn from the plan of its render; after a new plan (RV6, ED1, DO1,
  EP1) a request for the same time is a new picture and is never dropped. Tested by T9 and
  T19.)*
- **RQ3 No backlog.** Once a burst ends and each render posted is answered, nothing more is
  posted, and the last render posted is at the burst's last time. *Observed:* the port's log
  after the last answer. *(First criterion; architecture §14.1.)*
- **RQ4 One post per frame while playing.** At each animation frame of a run the controller
  reads the clock once at the display instant (`now + lead`) and posts at most one render, at
  that reading's `t`; with a render in flight it posts nothing and counts a `wait`. *Observed:*
  fake scheduler frames and a scripted fake clock. *(DR1; `createSyncDriver.tick`.)*
- **RQ5 The picture never goes back.** Within a run (from a run's start or restart), a render is
  posted only for a `t` later than every `t` posted since; a reading equal to the last posted,
  or earlier than the latest posted, counts a `hold`; a reading below the clock's time now
  (`clock.read(now).t`) counts `behindClock`; a `frame-skipped` answer lets the same `t` be asked
  again, never an earlier one; a restart clears the floor. *Observed:* a scripted shrinking lead
  and a skipped answer. *(DR1 and LF2 as amended at C4 and C5, the fix `ae37a46`; 2026-12-18
  criterion.)*
- **RQ6 The lead.** `leadMs` is the median of the last 8 round trips (post to `frame-ready` or
  `frame-skipped`) plus the median of the last 8 frame intervals; before 8 round trips it is
  2 × 16.7 ms. *Observed:* `counters().leadMs` after scripted answers. *(DR2.)*
- **RQ7 Late frames.** A `frame-ready` answered at instant `T` for time `t`, posted while the
  clock read `running`, is late when `clock.read(T).t − t > PLAYBACK_LATE_AFTER_US` (45 000);
  `late`, `maxLatenessUs` (never below 0), and `lastLatenessUs` are kept; a late frame is
  neither posted again nor reported as a diagnostic. An answer to a render posted before the
  run's last restart frees the slot and is not judged. *Observed:* counters with a scripted
  clock. *(LF1, LF3; 2026-12-18 criterion; Q5.45 (a).)* *(Note 2026-12-22, C2 `bfe8036`, for
  the user; the rule unchanged: the driver judges lateness for every frame a run posts,
  including while the clock holds, as `createSyncDriver` did, so "posted while the clock read
  `running`" is wider in the code than in this wording. A literal gap, not a change.)*
- **RQ8 Answers.** A `frame-ready` or `frame-skipped` carrying an ID the controller took frees
  the slot, a `frame-skipped` counted in `skipped`; an answer carrying another ID (the app's
  captures and its own renders) changes no counter and frees nothing. *Observed:* an answer with
  a foreign ID. *(Q5.50 (a).)*
- **RQ9 Dropping is not asking.** No render is posted for a time the clock has passed; the
  frames not drawn are the frames not posted (`waits`, `holds`, `behindClock`); the engine gets
  no new message and no new `FrameSkipReason`. *Observed:* RQ4 and RQ5's scripts; *PD2*.
  *(LF2; architecture §8.2.)*
- **RQ10 IDs.** Each render's `requestId` comes from one call of the port's `nextRequestId()`,
  and no ID is posted twice. *Observed:* the fake port's counter. *(Q5.50 (a).)*
- **RQ11 A paused render lost with the context is asked again.** *(Added 2026-12-22, run 11a,
  K27.)* While `paused` or `ended`, a render answered `frame-skipped` with reason
  `context-lost` is requested again, at the same time and under RQ2, after 100 ms through the
  scheduler's `setTimeout`, and again after each such answer, until a `frame-ready` answers it;
  any command (`play`, `seek`, `beginScrub`), a new plan, a detach (EP4), or `dispose` clears
  the pending timeout, and at most one is pending. While `starting` or `playing` nothing is
  scheduled for it (RQ5 asks at the next frame). *Observed:* the fake scheduler's timeouts and
  the fake port's posts after scripted `context-lost` answers. *(Q5.60 (b); if (a), no rule: the
  canvas stays as the loss left it until a command; if (c), an `engine` change against PD2.)*
  *(Note 2026-12-22, C2 `bfe8036`: the driver's `answered` carries no skip reason, so C7
  reads `context-lost` from the answer message in the controller.)* *(Note 2026-12-22, C7
  `98fcbd5`: built so, the timer in `controller.ts`, armed by the attach listener and cleared
  by `frame-ready`, the three commands, a plan sent or cleared, a document change, a detach,
  and `dispose`; the document change, beyond T101's six rows, has its own test.)*

**Scrubbing (SB).** B4; Q5.36 (a), Q5.37 (a).

- **SB1 Begin.** `beginScrub()` is refused `no-document`, `scrubbing`, or `disposed`; otherwise
  `scrubbing` becomes true and `status` `paused`; a run under way is stopped as by TR4 and
  remembered, and a pending `play()` settles `{ ok: false, refused: 'stopped' }`. *Observed:*
  state and the fake host's `pause` and the fake clock's `stop`. *(Q5.37 (a); if (b), the run
  goes on and nothing is stopped.)*
- **SB2 Steps are picture only.** `scrubTo(t)` during a scrub clamps `t` to [0, `duration`],
  sets `state.t`, and requests a render under RQ2; it calls no host method and starts no clock.
  *Observed:* the fake host's log is empty across the scrub. *(Q5.36 (a); if (b), each step
  also calls `host.seek(mixFrameAt(t))` with the host playing; 2026-12-16 criterion.)*
- **SB3 Outside a scrub.** `scrubTo` when no scrub is in progress posts nothing and changes no
  state. *(B4.)*
- **SB4 End.** `endScrub()` is refused `no-scrub` without a scrub; otherwise `scrubbing` becomes
  false and, if SB1 stopped a run, a run restarts at the scrub's last `t` with exactly one
  `host.seek(mixFrameAt(t))` and TR3's order; if none was stopped, no host method is called and
  the next `play()` seeks. *Observed:* one `seek` per scrub in the fake host's log. *(Q5.36 (a),
  Q5.37 (a); 2026-12-16 criterion: "when a scrub seeks the audio".)*
- **SB5 A scrub ended for it.** A document change (DO1), hiding (VS1), and `dispose` end or drop
  the scrub's remembered run, so no run restarts. *(Q5.47 (a), Q5.54 (a).)*

**Transport (TR).** B4, B6; the 2026-12-18 criterion's DR rules; Q5.39 (d), Q5.40 (a),
Q5.41 (a).

- **TR1 Play.** `play()` is refused `no-document`, `scrubbing`, or `disposed` (resolved, never
  rejected); otherwise `status` becomes `starting` before `play()` returns, the run starts at
  `t`, or at 0 when `status` is `ended` (`syncStartTime`), and the promise resolves
  `{ ok: true, from, sound }` once `status` is `playing` (CL2). *(B4; Q5.40 (a); if (b), the end
  already set `t` to 0.)* *(Note 2026-12-22, C6 `a8ed06e`: before the run has a clock (AU3's
  host still being made), a run's answer takes `state.t` as its `from`; a reading **to confirm
  at R**. No rule edited.)*
- **TR2 One run.** `play()` while `starting` or `playing` answers the same promise object and
  calls nothing on the host or the clock. *Observed:* two calls, one `host.play`. *(B4.)*
- **TR3 A run's order.** With a host: `host.seek(mixFrameAt(from))`, then `host.play()` when the
  host is paused, then `clock.start(from, Number.MAX_SAFE_INTEGER)`, in that order and in one
  synchronous step once the host exists; without one, `clock.start` alone. *Observed:* the fake
  host's and clock's merged call log. *(DR4; CK8; Q5.39 (d); if (a) to (c), the clock's duration
  is the plan's.)*
- **TR4 Pause.** `pause()` while `starting` or `playing` calls `host.pause()` and `clock.stop()`
  in the same synchronous call (the clock cannot see the host paused, G9), sets `t` to
  `clock.stop()`'s answer and `status` to `paused`, cancels the run's pending frame, settles a
  pending `play()` with `stopped`, and answers `t`; after it no render is posted until the next
  command. `pause()` while `paused` or `ended` answers `t` and calls nothing. *Observed:* the
  scheduler has no frame pending. *(G9; DR4; Q5.41 (a).)*
- **TR5 Seek while stopped.** `seek(t)` while `paused` or `ended` clamps `t` to [0,
  `duration`], sets `state.t` and `status` `paused`, and requests one render (RQ2); it calls no
  host method (the next run seeks, TR7). It throws `RangeError` for a `t` that is not a
  non-negative safe integer, and is refused `no-document`, `scrubbing`, or `disposed`.
  *(B4; Q5.36 (a).)*
- **TR6 Seek while running.** `seek(t)` while `starting` or `playing` restarts the run at the
  clamped `t`: `host.seek(mixFrameAt(t))` and `clock.start(t, Number.MAX_SAFE_INTEGER)`, no
  second `host.play()`, RQ5's floor cleared, `status` `starting`; a pending `play()` settles
  `stopped`. *(DR4; `seekSyncPlay`; B4; Q5.37 (a).)*
- **TR7 Resume is a seek and a play.** Every run from `paused` calls `host.seek(mixFrameAt(t))`
  before `host.play()`, even at the paused `t`, so sound and picture restart together after one
  priming (SK3). *(Q5.41 (a); Phase 4 Q4.33 (a).)*
- **TR8 The end.** At the first frame whose reading at now (`clock.read(now).t`) is at or past
  the current plan's `duration`, the controller pauses the host and stops the clock together
  (TR4's pair), sets `t` to `duration` and `status` to `ended`, and stops requesting frames; a
  frame whose reading at the display instant reaches `duration` while the reading at now does
  not posts nothing and counts a `hold`. No render is posted at or past `duration`.
  *(Q5.39 (d), Q5.40 (a); CK6 as the controller's own; `createSyncDriver.tick`'s `ended`.)*
  *(Note 2026-12-22, C6 `a8ed06e`: built with an internal clock wrapper that reports `'ended'`
  once the reading reaches `duration`, which gives the render driver this rule's hold at the
  display instant.)*
- **TR9 No loop.** After `ended` nothing is posted and no host or clock method is called until a
  command. *(Q5.40 (a); if (c), a `loop` option restarts the run at 0 instead.)*
- **TR10 An empty movie.** `play()` with a document whose plan's `duration` is 0 creates the
  context in the gesture as AU1 says, starts no run, leaves the state unchanged, and resolves
  `{ ok: false, refused: 'empty' }`. *(Q5.52 (a), a new `PlaybackRefusal` in B4; if (b), the run
  starts and ends at its first frame and `play()` resolves `stopped`.)*
- **TR11 The picture at the end.** *(Added 2026-12-22, run 11a, K26.)* A render the controller
  posts for a playhead at `duration`, when `duration` > 0 (RV6, EP1, TR5, SB2, RQ11), asks the
  engine for `duration − 1` µs, so the end shows the movie's last frame, not the background;
  `state.t` stays `duration`, and RQ2 compares the time asked. A render for any other `t` asks
  for `t`. *Observed:* the fake port's `render` times after a seek to `duration` and after an
  edit while `ended`. *(Q5.59 (a); `render-frame.ts` line 103 draws a segment for `start ≤ t <
  end`; if (b), no rule and the end may show the background; if (c), every clamp is to
  `duration − 1` and TR8 and *B3* change.)* *(Note 2026-12-22, C3 `622ccdf`: the plan feed's
  `draw(t)` hook passes the playhead `t`; C6's hook maps a playhead at `duration` to
  `duration − 1`.)*
- **TR12 A superseded host `play()` that fails.** *(Added 2026-12-23, Q5.72 (a), R's O4, *K*
  K53.)* When a run is restarted (a seek, TR6) while its `host.play()` is still pending, and
  that `host.play()` then answers `{ ok: false }` with `'unsupported'`, the host counts as
  paused: the next run on that host (the next seek while running, or the next `play()`) calls
  `host.play()` again in TR3's order, and AU5's retries apply to that call. TR6's "no second
  `host.play()`" holds only while the host is playing or its `host.play()` is pending. The
  Reviewer's first remedy; the other one, reporting the silence instead, is not taken.
  *Observed:* FH's `play()` held, then `play()`, a seek, the held answer `unsupported`, frames,
  and a second seek: the fake host's log has a second `play`. *(TR3, TR6; AU5, G16.)*
  *(2026-12-23, as built in remediation 3, `03f0c2c`: `audio-preview.ts` counts the host's
  `play()` calls (`playCalls`); after a seek while `host.play()` is pending, when that call
  answers `unsupported`, the next run on that host calls `host.play()` again. T106.)*
- **TR13 Minus zero is zero.** *(Added 2026-12-23, Q5.72 (a), R's R5, *K* K53.)* `seek` and
  `scrubTo` accept `-0` as `0`: neither throws, `state.t` is never `-0`
  (`Object.is(state.t, -0)` is false), and a render asks for `0`. Every other value keeps
  ER1's `RangeError` rule. *Observed:* `seek(-0)` from 3 s, and `scrubTo(-0)` during a scrub.
  *(ADR-0003; ER1.)* *(2026-12-23, as built in remediation 3, `03f0c2c`: `controller.ts`
  turns `-0` into `0` in `seek` and `scrubTo`. T110.)*

**The clock (CL).** B6; the 2026-12-18 criterion; Phase 4 Q4.26 (a); architecture §10.3.

- **CL1 Which clock.** With a running host the clock is `createPreviewClock({ audio: { context,
  host }, now })` (`'audio'`); with no `audio` ports, a context at the wrong rate, or the sound
  silent for `unsupported` or `host-failed`, it is `createPreviewClock({ now })` (`'system'`).
  With a host, a plan with no audio segment also runs on the `'audio'` clock. *Observed:*
  `stats().clock.mode`. *(Q5.46 (a); if (b), a plan with no audio segment runs on `'system'` and
  an edit adding the first sound restarts the run on `'audio'`.)* *(Amended 2026-12-22, run
  11a, K3: "silent" means any of AU6's silences while it lasts, `wrong-sample-rate` included.)*
- **CL2 Playing is the clock running.** `status` becomes `playing` only at a frame whose
  `clock.read(now)` state is `running`, and never because `host.play()` resolved. *Observed:*
  the fake host's `play` resolved `{ ok: true }` while the fake clock reads `holding` leaves
  `starting`; the clock reading `running` turns it `playing` at the next frame and resolves
  `play()`. *(G14.)*
- **CL3 A hold in a run.** A frame whose reading is `holding` after `playing` (a seek's priming,
  a suspended context) sets `status` back to `starting` until a reading is `running` again.
  *(Q5.34 (a); if (b), `status` stays `playing` and B3's `waiting` is set.)* *(Amended
  2026-12-22, run 11a, K28: under Q5.62 (b) a context that is not `running` after the run
  reached `playing` on the `'audio'` clock is CL6's, a pause; CL3 keeps the other holds, such as
  a seek's priming. If Q5.62 (a), CL3 covers the suspended context as written.)* *(Decision of
  the user, 2026-12-22, from C12, *K* K47, option (a): a context suspended **before** the run
  has reached `playing` on the `'audio'` clock since its last start is not CL6's: the clock's
  own hold (FB1) gives CL3's `starting`, and its fall at the hold limit (FB2, FB3) is CL4's.
  No rule names that case; it is read from CL3 and CL4 only, a known gap for R. No rule
  changed.)*
- **CL4 The clock's own fall.** The fall from `'audio'` to `'system'` within a run (FB2) and the
  absence of a switch back (FB3) are the clock's; the controller restarts a run on its own only
  for AU5's late success and HR2's new host. *Observed:* no `clock.start` when the fake clock's
  mode changes. *(FB2, FB3.)* *(Note 2026-12-23, R's P5, *K* K53: no test caught a mutant
  that restarts the run on the clock's fall after `playing`; T109 pins it, Q5.72 (a).)*
- **CL5 Frames only while running.** The controller requests animation frames only while
  `starting` or `playing`, and, paused, for one pending revision (RV2); while `paused` or
  `ended` with nothing marked, the scheduler has no frame pending. *(CK10's hidden-tab cost;
  B2's scheduler.)*
- **CL6 A context suspended during a run pauses.** *(Added 2026-12-22, run 11a, K28.)* At a
  frame of a run that has reached `playing` on the `'audio'` clock since its last start, when the
  context's `state` is neither `running` nor `closed`, the controller pauses as TR4 does (the
  host paused and the clock stopped together, `t` from `clock.stop()`, `status` `paused`, the
  frame cancelled), before CL3 reads the hold; `sound` is unchanged and no diagnostic is
  reported. The next `play()` resumes the context in its gesture (AU1). A run on the
  `'system'` clock (a silence of AU6, or the clock's own fall, CL4, while AU5 retries) is not
  paused by it. *Observed:* the fake context's `state` set to `suspended` (and to
  `interrupted`) during a fake run. *(Q5.62 (b); if (a), no rule: CL3's hold, then the clock's
  fall; if (c), one `context.resume()` outside a gesture, then a pause only if the clock falls.
  Android's audio focus is checked on a device in Phase 9 stage 9.5.)* *(Note 2026-12-22, C6
  `a8ed06e`: the context's state is read through an internal wrapper around `createContext`;
  a test checks that a `closed` context does not pause a run (*K* K46's note).)* *(Decision of
  the user, 2026-12-22, from C12, *K* K47: Q5.62 (b) and this rule stand. CL6 applies only to a
  run that has reached `playing` on the `'audio'` clock since its last start; the Phase 4
  fallback case of `preview-clock.spec.ts` therefore suspends the context before that (D6's
  note). A suspension during a run is checked by T103 in Node and on a device in Phase 9 stage
  9.5, not in Chrome.)*
- **CL7 A synchronous reading of the clock.** *(Added 2026-12-22, run 11a, K22.)*
  `readClock()` answers, without awaiting, the current run's clock read at the scheduler's now
  (`{ t, state, mode }`, `holding` and the mode included) while a run has a clock, and otherwise
  `{ t: state.t, state: 'paused', mode: 'system' }` (paused, ended, starting before AU3's host,
  no document, disposed); it calls no host or clock method other than `read` and posts nothing.
  *Observed:* the reading against the fake clock's scripted answer, and the fallback reading in
  each state. *(Q5.63 (a), a method of *B4*; the playground's hook's `read()` calls it (PG6,
  D6); if (b), no rule and the hook builds a reading from `getState()`; if (c), no rule and
  D6's two whole-reading assertions change, the user's alone.)*

**The audio's start (AU).** B2, B6; the 2026-12-16 and 2026-12-18 criteria; Q5.31 (b),
Q5.32 (a), Q5.33 (a).

- **AU1 The gesture.** The first `play()` with `audio` ports calls `audio.createContext()` and
  `context.resume()` before it returns, with no await before them; a later `play()` whose
  context is `suspended` calls `context.resume()` the same way. *Observed:* the fake context
  records `resume` before `play()` returns its promise. *(R's DR4 note; Q5.32 (a); if (b), the
  creation follows awaits and Electron and the WebView are checked in this stage.)*
- **AU2 The sample rate.** A context whose `sampleRate` is not `MIX_SAMPLE_RATE` is closed; no
  feeder or host is made; `sound` is `{ on: false, silence: 'wrong-sample-rate' }` until
  `dispose`, one `playback:host-unavailable` diagnostic is reported, and the run goes on on a
  `'system'` clock. *(B2, B6.)* *(Amended 2026-12-22, run 11a, K3: one of AU6's lasting
  silences.)*
- **AU3 Creation.** Once per host: `audio.startFeeder()` once, `createMixPreviewHost({ context,
  workletUrl, feeder })` once, the transport left to the host; when it answers a host,
  `host.setPlan` with the plan last sent, then the clock (CL1), then the run waiting for it
  (TR3); `status` is `starting` meanwhile. *Observed:* the order in the merged log over a
  deferred fake creation. *(2026-12-16 criterion; Q5.31 (b); if (a), the app passes the host and
  AU3 is the app's.)* *(Amended 2026-12-22, run 11a, K2: while the creation is awaited no host
  or clock exists, so a `pause()` (TR4, VS1, SB1) calls neither, sets `status` `paused`, and
  settles the pending `play()` `stopped`, and a `seek(t)` (TR6) moves `state.t` and settles the
  pending `play()` `stopped`, `status` staying `starting`. When the host arrives it is
  registered (FE3) and given the plan last sent in every case; the run waits for it only while
  `status` is still `starting`, and then starts at the `state.t` of that moment (TR3: one
  `host.seek(mixFrameAt(t))`, `host.play()`, `clock.start(t, …)`); if `status` is no longer
  `starting`, no run starts, no `host.seek`, `host.play`, or `clock.start` is called, and the
  next `play()` runs on that host. Tested by T25 and T47.)*
- **AU4 Creation refused.** A creation answering `unsupported` terminates its feeder, sets
  `sound` to `{ on: false, silence: 'unsupported' }` until `dispose`, reports one
  `playback:host-unavailable`, makes no further host, and runs on `'system'`; a creation
  answering `module-failed` is a failure under HR1. *(Q5.43 (a).)* *(Amended 2026-12-22, run
  11a, K3: one of AU6's lasting silences; ER5 treats an audio port that throws the same way.)*
- **AU5 G16: retry, never stop.** During a run, a `host.play()` answering `{ ok: false }` with
  code `'unsupported'` is followed by another `host.play()`, up to `PLAYBACK_MAX_PLAY_RETRIES`
  (3) more per run, while the run goes on and `status` never becomes `paused` for it; a success
  while the clock still holds changes nothing more; a success after the clock fell to
  `'system'` restarts the run at `clock.read().t` (`host.seek`, `clock.start`). After the last
  failure: one `playback:play-failed`, `sound` `{ on: false, silence: 'unsupported' }` until
  `dispose`, the host closed, its feeder terminated, its reopen target removed, and the run
  goes on on a `'system'` clock. A `pause`, a seek, or the end stops the retries. *Observed:* a
  fake host scripted to fail N times, for N from 1 to 4. *(G16, the criterion's test;
  Q5.33 (a).)* *(Amended 2026-12-22, run 11a, K30: under Q5.61 (b) the silence lasts until
  `dispose` or the next `play()`, which AU6 says; if Q5.61 (a), until `dispose` as written.)*
  *(Note 2026-12-22, C4 `24a59ef`, the session's readings: in C4 the silence lasts until
  `dispose`, AU6's next `play()` being C5's; a seek or a restart stops the retry chain (T29); a
  still-pending `play()` that later fails is ignored, that host never retried; a late ok still
  turns the sound on.)* *(Note 2026-12-22, C5 `bd307fb`: AU6's next `play()` built; the silence
  lasts until `dispose` or that `play()`, a run asked for without a new `play()`'s gesture
  making no host.)*
- **AU6 Which silences last.** *(Added 2026-12-22, run 11a, K3, K30; the one statement of it,
  which CL1, AU2, AU4, AU5, HR3, and ER5 follow.)* A silence of `wrong-sample-rate` (AU2), of
  `unsupported` from a refused creation (AU4) or an audio port that throws (ER5), and of
  `host-failed` (HR3) lasts until `dispose`: no later command makes a feeder or a host. A
  silence of `unsupported` that AU5's retries left lasts until the next `play()`, which clears
  it before returning and makes a new feeder and host on the same context as AU3 (its run
  waiting for it, AU1's `resume()` made in the gesture), each such host counted against HR3's
  limit; with the limit spent it makes none, and the silence becomes `host-failed` (HR3) until
  `dispose`. While any silence lasts, runs use the `'system'` clock (CL1). *Observed:* the fake
  creation's calls and `getState().sound` across a second `play()` after each silence.
  *(Q5.61 (b); if (a), every silence lasts until `dispose`, AU5's included, and no `play()`
  makes a host after one.)* *(Note 2026-12-22, C5 `bd307fb`: built with an internal
  `retriable` flag, set only for AU5's silence; T100.)*

**Host failure and recovery (HR).** B6; the 2026-12-16 criterion; Q5.43 (a).

- **HR1 Replace a failed host.** A `failure` (`processor-failed`, `feeder-failed`,
  `module-failed`) read in the host's `stats()` or answered by its `play()` closes the host,
  terminates its feeder, removes its reopen target, reports `playback:host-failed` with the
  code, and makes a new feeder and host on the same context as AU3. *Observed:* fake host logs
  and the store's diagnostics. *(Q5.43 (a).)* *(Note 2026-12-22, C4 `24a59ef`: until C5, a host
  failure other than `unsupported`, at creation or from `play()`, is handled provisionally as a
  lasting `host-failed`, one `playback:host-failed` diagnostic, and the run on the `'system'`
  clock; C5 replaces it with HR1 and HR3.)* *(Note 2026-12-22, C5 `bd307fb`: replaced; a
  creation answering a failure other than `unsupported` counts as a recovery and is retried on
  the same context up to HR3's limit; T30, T31.)*
- **HR2 The run follows.** A run under way at a failure restarts on the new host at
  `clock.read().t` with a new clock over it (TR3), `status` `starting` until CL2; a failure
  while paused replaces the host and starts nothing. *(Q5.43 (a).)*
- **HR3 A limit.** At most `PLAYBACK_MAX_HOST_RECOVERIES` (3) new hosts per controller; the
  next failure is reported, makes no host, sets `sound` to `{ on: false, silence:
  'host-failed' }` until `dispose`, and the run goes on on `'system'`. *(Q5.43 (a); its table row
  says "per session", B6 "per controller": one controller per session makes them the same.)*
  *(Amended 2026-12-22, run 11a, K30: the hosts AU6's `play()` makes after AU5's silence count
  against the same limit, under Q5.61 (b).)* *(Note 2026-12-22, C5 `bd307fb`: counted per
  preview, so per controller, **to confirm at R**; internal `PLAYBACK_MAX_HOST_RECOVERIES` in
  `audio-preview.ts`, C6 re-exporting it.)*
- **HR4 The context is not the host's.** No failure, retry, or recovery closes the context;
  only `dispose` and AU2 do. *Observed:* the fake context's `close` count. *(2026-12-16
  criterion: "the host's `close` leaves both".)*

**Feed issues and reopen (FE).** B6; the 2026-12-16 criterion; 5.1's FI rules; Q5.44 (a).

- **FE1 The poll.** While a host exists, its `stats()` is read through the scheduler's
  `setTimeout` every `PLAYBACK_FEED_POLL_MS` (100), the next read scheduled after the previous
  answers; no timeout is pending without a host or after `dispose`. *(Q5.44 (a).)* *(Note
  2026-12-22, C5 `bd307fb`: `PLAYBACK_FEED_POLL_MS` internal to `audio-preview.ts`; a
  `stats()` that rejects is ignored and polled again, **to confirm at R**; a reopen clears the
  already-reported issues of that fingerprint and drops a `stats()` reply asked for before it.)*
- **FE2 Each issue once.** Each issue a `stats()` carries is passed once to
  `session.reportFeedIssues`, in the order read. *Observed:* the fake session's calls.
  *(2026-12-16 criterion; FI1, FI2.)*
- **FE3 Reopen targets.** Each host is registered once with `session.addReopenTarget(host)` when
  made and its remover called when it closes (HR1, AU5, `dispose`), so 5.1's FI3 reaches only
  the live host. *(2026-12-16 criterion; FI3, FI4.)*
- **FE4 The poll sees failures.** A `failure` in a polled `stats()` starts HR1. *(Q5.44 (a).)*
  *(Note 2026-12-22, C5 `bd307fb`: FE3 and FE4 hold by structure (`registerTarget` and
  `discardHost`; the poll calls `hostFailed`) and are tested, T30, T37.)*

**Revisions to plans (RV).** B5; the outcome, the 2026-12-10 and 2026-12-16 criteria; MX7,
PR4; Q5.38 (b).

- **RV1 One subscription.** The controller subscribes to `session.store` once, at creation, and
  unsubscribes at `dispose`. *(B5.)*
- **RV2 Mark, then compile at a frame.** A store change compiles nothing and posts nothing
  before the next animation frame; at that frame the controller compiles `selectRevision`'s
  revision of the latest state, in `'preview'` mode, with its one compiler. *Observed:* N store
  changes between two frames give one plan post. *(Q5.38 (b); if (a), each change is compiled
  and sent at once.)*
- **RV3 One plan object, once.** A compiled plan not identical (`!==`) to the last sent is
  posted in one engine `plan` message and passed to one `host.setPlan`, and the three are the
  same object as `getState().plan`, never a copy or a rebuilt `audio` array; a plan identical to
  the last sent is not sent again. *Observed:* `===` across the fake port's message, the fake
  host's argument, and the state; one send per revision at most. *(2026-12-10 and 2026-12-16
  criteria; MX7, PR4; Q5.38 (b)'s reading of "once".)*
- **RV4 Transient revisions play.** A gesture's `updateGesture` revision is compiled and sent
  like any revision. *(The outcome; 5.1's ST6.)*
- **RV5 Plan before its use.** A plan is posted to the engine before any render of it, and given
  to the host before any `host.seek` of a run on it. *(B5; architecture §8.2.)*
- **RV6 Paused, a new plan is drawn.** While `paused` or `ended`, a new plan clamps `t` to its
  `duration` and requests one render at `t` (RQ2); `ended` stays `ended` only if `t` is still
  the new `duration`, else it becomes `paused`. *(B5.)* *(Note 2026-12-22, C3 `622ccdf`: the
  session's reading of RV6 and Q5.39 (d), **confirmed by the user 2026-12-23** (Q5.72, *K*
  K53, R's F4): "still the new `duration`" is
  read literally, comparing `t` before the clamp, so from `ended` a longer or a shorter plan
  gives `paused`, a shorter one also clamping `t`, and a plan of the same `duration` stays
  `ended`. The rule is unchanged.)* *(2026-12-23, as R's O13 shows from `ended` at 12 s: a
  plan of 9 s gives `paused` at 9 s, one of 16 s `paused` at 12 s, one of 12 s stays `ended`;
  pinned by T108.)*
- **RV7 A notified state lies within its plan.** *(Added 2026-12-23, Q5.73 (a), R's N12 and
  N12a, *K* K54; *B3*'s invariant made a rule of its own.)* Every state the controller
  notifies, from a command, a frame, or the plan feed, has `0 ≤ t ≤ duration`, and
  `duration` 0 implies `t` 0: the plan feed clamps `t` to a new plan (RV6, ED3) or sets it to
  0 with no plan (DO2) **before** it notifies, never after, so no listener sees a `t` past the
  `duration` it is given. *Observed:* every listener call of T115 and T116 checks it; R's
  N12a: paused at 2 s, the sequence emptied, the frame notifies no state with `t` 2 s and
  `duration` 0 (at `03f0c2c` the feed's `clearPlan` notified before the clamp). *(B3; RV6,
  ED3, DO2, TR10.)* *(2026-12-23, as built in remediation 4, `816f684`: the plan feed
  settles a stopped playhead before `sendPlan` (`t` clamped to the new `duration`, `ended`
  kept only at an equal `duration`, RV6's literal reading), and the controller's `sendPlan`
  clamps `t` against the new `duration` for a running playhead; the redraw follows. T115,
  T116, and the `it.each` from `ended` to a shorter and a longer plan.)*

**Edits while playing (ED).** Stage 5.2's second criterion; the 2026-12-16 criterion's PL2;
Q5.39 (d), Q5.47 (a).

- **ED1 No stop.** A new plan while `starting` or `playing` calls no `clock.start`,
  `clock.stop`, `host.seek`, `host.pause`, or `host.play`, and leaves `status`; the renders
  posted after it are drawn from it (RV5). *Observed:* a store command during a fake run.
  *(Second criterion; Chrome: *D*'s edit-while-playing check.)*
- **ED2 Sound by `setPlan` alone.** The sound follows an edit only through RV3's `setPlan`; a
  volume or fade edit is heard without a gap, and one that changes a segment's source frames may
  be heard with a gap of up to one fill (PL2), a known limit, not a defect. *Observed:* no
  `host.seek` (Node); the gap is not asserted. *(2026-12-16 criterion; PL2.)*
- **ED3 A length change.** An edit that changes `duration` while running updates
  `state.duration`; the run ends under TR8 when the clock reaches the new `duration`, at the
  next frame if `t` is already past it, and plays on past the old one when longer. *(Q5.39 (d);
  if (a) to (c), see the question.)*
- **ED4 Undo and redo are edits.** An undo or a redo while playing is handled by ED1, not DO1.
  *(Q5.47 (a).)*
- **ED5 Read-only plays and is never edited.** A read-only document plays, seeks, and scrubs as
  any other; the controller calls no store action that edits, so after any script the store's
  `history` is the one the test made. *(5.1's fourth exit criterion; specification §1.)*

**Document changes (DO).** B4, B5; Q5.47 (a), Q5.51 (a).

- **DO1 A new document stops playback.** When the store's `document` appears, goes, or has an
  `opened` different from the last seen (New, Open, a restore), the controller, before sending
  the new plan, stops a run as TR4 does, ends a scrub without a restart (SB5), settles a pending
  `play()` with `stopped`, and sets `t` to 0 and `status` to `paused`; then RV3 and one render at
  0. *Observed:* `newDocument` during a fake run. *(Q5.47 (a), Q5.51 (a); if Q5.51 (b), the app's
  `documentChanged()` call is the trigger.)*
- **DO2 Close.** With no document, `state.plan` is `undefined`, `duration` and `t` are 0, nothing
  is posted to the engine and `setPlan` is not called, and `play`, `seek`, and `beginScrub` are
  refused `no-document`. *(Q5.47 (a); Q5.53 (a): the engine has no message to clear its plan.)*

**Visibility (VS).** B4; Q5.42 (a); the hidden-tab criterion.

- **VS1 Hidden pauses.** `setHidden(true)` while `starting` or `playing` is `pause()` (TR4);
  during a scrub it drops the scrub's remembered run, so `endScrub` restarts nothing.
  *(Q5.42 (a); Q5.54 (a); if Q5.54 (b), the scrub's end resumes the run.)*
- **VS2 Shown does nothing.** `setHidden(false)` calls nothing and changes no state; a `play()`
  while hidden is allowed. *(Q5.42 (a).)* What the context and the feeding worker do in a hidden
  tab is the hand check's to record (*D*), not a rule.

**The engine port (EP).** B2, B4, B7; Q5.50 (a).

- **EP1 Attach.** `attachEngine(port)` posts the current plan, if any, then requests one render
  at `t` (RQ2), and answers the detach; before any attach nothing is posted, and a run moves `t`
  with nothing drawn. *(Q5.50 (a).)*
- **EP2 Only `plan` and `render`.** The controller never posts `init`, `resize`, `capture`, or
  `simulate-context-loss`. *(Q5.50 (a).)*
- **EP3 One port.** A second `attachEngine` detaches the first; a render in flight on the first
  frees the slot, and the first port's later answers are ignored. *(Q5.50 (a).)*
- **EP4 Detach.** The detach removes the controller's listener, frees the slot, posts nothing
  more to that port, and is idempotent. *(Q5.50 (a).)* *(Note 2026-12-23, R's D14, *K* K53:
  for EP3 and EP4 the freed slot also drops the request pending behind the render in flight,
  so a re-attach never posts it; the code holds it, and T107 pins it, Q5.72 (a).)*

**Diagnostics (DG).** B8; Q5.45 (a); LF3.

- **DG1 Through the store.** Every diagnostic goes through `session.store.reportDiagnostic`, with
  B8's keys, kinds, and codes; its message is for logs, never UI text. *(Q5.45 (a); if (b),
  nothing is reported and B4's `lastFailure` carries it; if (c), the kind is `'engine'`.)*
- **DG2 One per event.** One `playback:host-failed` per HR1 (the key replaced each time), one
  `playback:host-unavailable` when AU2 or AU4 silences the sound, one `playback:play-failed`
  when AU5 runs out; none for `no-audio-ports`. *(B8.)*
- **DG3 Engine diagnostics passed on.** Each `diagnostic` message from the attached port is one
  `'engine'` diagnostic keyed `engine:<code>[:<assetId or presetId>]`. *(B8.)* *(Note
  2026-12-22, C7 `98fcbd5`: reported from the attach listener; DG2 stays C5's.)*
- **DG4 Counters are not diagnostics.** Late, waiting, holding, and skipped frames are only
  counted (RQ4 to RQ8); the plan's own `diagnostics` are not reported (Phase 6's).
  *(LF3; Phase 4 Q4.30 (a); Q5.45 (a).)*

**Dispose (DP).** B4, B6; the 2026-12-16 criterion.

- **DP1 Everything closed.** `dispose()` stops a run (TR4's pair), cancels its frame and the
  poll's timeout, unsubscribes from the store (RV1), detaches the engine (EP4), settles a
  pending `play()` with `stopped`, removes each reopen target, closes the host, terminates the
  feeder, and closes the context, and resolves; a second call answers the same promise and
  closes nothing twice. *Observed:* each fake's close count is 1. *(B4; 2026-12-16 criterion.)*
- **DP2 During an await.** A `dispose` while a host's creation, a `play()`, or a `stats()` is
  awaited closes what that await answers when it answers (a host made after `dispose` is closed
  and its feeder terminated, never registered or played) and acts on nothing it answers.
  *Observed:* deferred fakes settled after `dispose`. *(B6; 5.1's WL1 and C8's pattern, G41.)*
  *(Note 2026-12-22, C5 `bd307fb`: the audio's half holds by `disposed` and `host !== openHost`
  checks after each await, tested by T40.)*
- **DP3 After dispose.** `play` resolves refused `disposed`, `seek`, `beginScrub`, and
  `endScrub` answer refused `disposed`, `pause` answers `t`, `scrubTo` and `setHidden` do
  nothing, `attachEngine` posts nothing and answers a detach that does nothing; `getState`,
  `counters`, and `stats` still answer. *(B4.)*
- **DP4 Before the session closes.** The app disposes the controller before `session.close()`;
  a controller whose session closed first still closes its own audio in `dispose`. *(B4, B10.)*

**Errors at the boundaries (ER).** B4, B5.

- **ER1 Refusals are answers.** A refused command answers, never throws; only a `t` that is not a
  non-negative safe integer throws `RangeError`, in `seek` and in `scrubTo`. *(B4; ADR-0003.)*
- **ER2 A throwing compile.** A compile that throws keeps the last plan sent and the run, and
  its error is rethrown asynchronously. *(B5.)* *(Note 2026-12-22, C3 `622ccdf`: rethrown
  through the global `setTimeout`, as `store.ts` does; the same revision is not compiled again
  unless the store changes again.)*
- **ER3 A throwing listener** does not stop the other listeners; its error is rethrown
  asynchronously. *(B3; 5.1's ST6.)*
- **ER4 The audio's rejections.** A `context.resume()` that rejects is ignored (the host's
  `play()` answers for it, AU5); a `context.close()` that rejects does not stop `dispose`; the
  host's own answers are results, not rejections, and are trusted as such. *(B6.)* *(Amended
  2026-12-22, run 11a, K13: a port that throws, rather than a promise that rejects, is ER5's.)*
  *(Note 2026-12-22, C5 `bd307fb`: a rejecting `play()` is not caught, the real host answering
  a result and never rejecting, **to confirm at R**.)*
- **ER5 A port that throws.** *(Added 2026-12-22, run 11a, K13.)* An audio port that throws
  (`createContext`, `startFeeder`) is a creation answering `unsupported` (AU4): a feeder already
  made is terminated, the context is not closed (HR4), `sound` is `{ on: false, silence:
  'unsupported' }` until `dispose` (AU6), one `playback:host-unavailable` is reported, `play()`
  still resolves (never rejects, TR1), and the run goes on on the `'system'` clock. An engine
  port that throws (`postMessage`, `nextRequestId`) has its error rethrown asynchronously, the
  render slot freed (RQ1 counts no render in flight for it), and the next frame, or the next
  request while paused, posts again; the command that caused it answers as usual. *(Note
  2026-12-22, C2 `bfe8036`: the render sender does not catch a throwing `postMessage` or
  `nextRequestId`; the engine half is C7's, which calls the driver's `abandon()` to free the
  slot.)* *(Note 2026-12-22, C7 `98fcbd5`: the engine half built, each sender call guarded,
  its throw raised on the next task by `rethrowLater` and the slot freed by `abandon()`; 5
  tests.)* *(Note 2026-12-22, C5 `bd307fb`: the audio half's remainder built, a port's throw
  raised on the next task by `rethrowLater` and `guard`, as in `plan-feed.ts`; the global
  `setTimeout` used only there, PD1's list not naming it, **to confirm at R**.)* *Observed:*
  fake ports scripted to throw; the error caught by the test's asynchronous rethrow hook.
  *(Q5.55 (a); if (b), the throw propagates: `play()` rejects and TR1 changes; if (c), no
  rule.)*
- **ER6 Re-entrant listeners.** *(Added 2026-12-23, Q5.72 (a), R's R1 to R4, *K* K53; the
  Planner's recommendation under that answer.)* A command called from inside a `subscribe`
  listener, while another command or a frame is changing the state, never throws and leaves a
  consistent state: the outer command completes against the state the listener left. So a
  `pause()` from a listener on `starting` leaves the controller `paused` with no frame pending,
  and the outer `play()` returns its promise, resolved `{ ok: false, refused: 'stopped' }`; a
  `beginScrub()`, `setHidden(true)`, or `dispose()` from such a listener likewise stops the
  run as SB1, VS1, or DP1 says, and the outer command neither restarts nor continues it; a
  `pause()` from a listener on `playing` → `starting` during a seek leaves it `paused`; and a
  `pause()` from a listener on `starting` → `playing` at a frame leaves no render posted after
  it (TR4). One way, not required: notify the listeners only once the command has finished,
  as 5.1's ST6 does for the store. *Observed:* R's R1 to R4 sequences
  (`C:/tmp/r52/findings.test.ts`, `C:/tmp/r52/zz-repro.test.ts`), T105. *(B3's `subscribe`,
  "as 5.1's store"; TR1, TR4, ER1, ER3.)* *(2026-12-23, as built in remediation 3,
  `03f0c2c`, `controller.ts`: (1) the commands `play`, `pause`, `seek`, `beginScrub`,
  `scrubTo`, `endScrub`, `setHidden`, and `dispose` run inside `withinCommand`; their state
  changes are queued and delivered in order when the outermost command ends, behind a
  `notifying` guard, so a listener's command queues behind them. (2) `onFrame` and a run's
  start (`runStarted`) are not commands and notify at once, a `runEpoch` check after each
  change (bumped by `stopRunning` and `runStarted`) ending a frame whose run a listener
  changed. (3) `dispose` sets its disposal before notifying. (4) The plan feed's `sendPlan`
  and `documentChanged` notify at once outside a command and wait inside one. (5) Observable
  in the playground, by reading only, for C14 re-run 2 to confirm: a command's own change
  (such as `starting` from `play()`) reaches the hook's `stateLog()` at the end of the
  command, in the same task, after the run's start and the frame's scheduling, so its
  reading and `at` are taken microseconds later; changes inside a frame are immediate. A
  first design deferring every notification broke CL2's two tests, which pin the reading at
  the notification inside `onFrame`; it was redesigned, the tests unchanged. T105.)*
  *(2026-12-23, R's re-check (*K* K54): the design covers commands and frames but not the
  notifications the audio's background events and the plan feed send outside both; ER7.)*
  *(2026-12-23, Q5.75 (a), *K* K56: **the listener contract** governs: listeners of the
  controller (`subscribe`) and of the session store must not call controller commands
  synchronously from within a notification; they defer (a microtask or the next frame). ER6
  stays as hardening for the cases it covers (commands and frames, for the controller's own
  listeners); a session-store listener is outside it, a known limit (*I*).)*
- **ER7 Notifications outside a command.** *(Added 2026-12-23, Q5.73 (a), R's N1, N1b/N2,
  N2b, N11, and N12, *K* K54; the Planner's statement under that answer.)* A notification no
  command sends, one caused by a **background audio event** (the host retired after AU5's
  retries, a host `failure` (HR1), the feed's poll (FE1, FE4), a recovery (HR2)) or by the
  **plan feed's** `clearPlan` or `documentChanged` (RV, DO1), behaves as ER6 says: a command
  a listener calls on it runs, and the work that sent the notification then finishes against
  the state the listener left, never undoing it. So after a listener's `pause()` no render is
  posted and no run restarts (TR4); after a listener's `dispose()` no `clock.start`,
  `audio.startFeeder()`, or `createHost` happens and no notification follows (DP1, DP2,
  DP3); and a listener's `seek()` or `endScrub()` on such a notification leaves no host or
  feeder unclosed after `dispose` (each fake's close count is 1, DP1). One way, not
  required: ER6's design extended (remediation 3's): the work of each such event queued as a
  command's notifications are, to the end of the outermost work, or a `runEpoch` check after
  each immediate notification, as a frame has. *Observed:* R's sequences, adapted from
  `C:/tmp/r52/zz-d.test.ts` (N1, N1b, N11, N12) and `C:/tmp/r52-C.md` (N2, N2b; no
  reproduction file), T111 to T115. *(B3's `subscribe`; ER6; TR4, DP1 to DP3, HR1, HR2, AU5,
  FE4, DO1.)* *(2026-12-23, as built in remediation 4, `816f684`: (1) `createAudioPreview`
  takes an optional `work`, and the controller passes `withinCommand`; every step after an
  await runs inside it: a host `play()` answer, a `stats()` poll answer, a creation answer,
  and a creation that throws. So the notifications of a retire, a host failure, a recovery,
  or the poll are queued and delivered in order when that work ends, behind the `notifying`
  guard; a listener's command runs after the work, which never goes on against the state it
  left. (2) `createPlanFeed` takes the same `work`; a flush runs inside it, so `clearPlan`,
  `documentChanged`, and `sendPlan` of a flush are held the same way. (3) `endScrub`
  restarts only when `duration > 0`. (4) `onFrame` and `runStarted` notify at once, as
  before. Observable in the playground, by reading only: the hook's `stateLog()` receives
  the changes of audio events and plan clears at the end of the work that made them, in
  order; changes inside `onFrame` are still immediate (CL2's checks unaffected); a
  `starting` from a late restart or a retire carries a `lastReading` taken microseconds
  later. Mutants: `pause` and `setHidden` outside `withinCommand` survive as equivalent
  (*D*'s mutation targets). T111 to T115, and 8 cases in `audio-preview.test.ts`.)*
  *(2026-12-23, R re-check 2 (*K* K56) and Q5.75 (a): ER7 holds for the controller's own
  listeners (R's N1 to N12a re-run, fixed); it does not cover a **session-store** listener
  that calls a command on a diagnostic the controller reports inside this work
  (`reportDiagnostic` notifies the store at once): E1, E1b, E2, E2b, E3, E10, E11, E12. **The
  listener contract** governs: listeners of the controller and of the session store must not
  call controller commands synchronously from within a notification; they defer (a microtask
  or the next frame). ER7 stays as hardening for the cases it covers (audio events and plan
  clears, for the controller's own listeners); the store-listener cases are known limits of
  stage 5.2 (*I*), revisited in Phase 6 stage 6.3.)*

**Package and dependencies (PD).** Q5.28 (a), Q5.29 (a); 5.1's DH rules.

- **PD1 Imports.** The controller's files import only `core`'s root, `engine`'s root and
  `@moviemaker/engine/catalog`, `audio`'s root, and `app-state`'s own files, and read no DOM
  global (`window`, `document`, `performance`, `requestAnimationFrame`, `AudioContext`,
  `Worker`): each comes through B2's options, so the Node tests run without them. *(DH1, DH2;
  imports enforced by `pnpm lint`, globals by T82.)* *(Amended 2026-12-22, run 11a, K7: lint
  has no globals rule (*E*, LR5), so only the imports are lint's; and *B2*'s default scheduler
  (`performance.now`, `requestAnimationFrame`) contradicts "read no DOM global" as written.
  This run chooses nothing between a required scheduler and an exception for the defaults:
  see *K*'s K7.)*
- **PD2 Nothing else changes.** No manifest, tsconfig, lockfile, lint configuration, `vite`
  or Playwright configuration, and no file of `audio`, `engine`, `media`, `platform`, or `core`
  changes in this stage. *(Q5.28 (a), Q5.29 (a); a change found needed stops for the user.)*
  *(Amended 2026-12-22, run 11a, K8: under Q5.57 (a) the one exception is C9's test material in
  `media`: the new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, the
  regenerated `packages/media/src/fixtures/index.ts`, and `packages/media/src/fixtures/fixtures.test.ts`'s
  list of names; no source file of `media` changes. If Q5.57 (b) or (c), no exception.)*

**The playground (PG).** B10; Q5.48 (a), Q5.49 (a), Q5.50 (a).

- **PG1 One controller.** The playground makes one controller after `startAppSession` resolves
  and disposes it before `session.close()`. *(B10.)*
- **PG2 Play in the click.** Its *Play* control calls `controller.play()` synchronously in the
  click handler. *Observed in Chrome:* the spec clicks *Play*. *(AU1.)*
- **PG3 Visibility.** Its `visibilitychange` handler calls `setHidden(document.hidden)`. *(VS1.)*
- **PG4 The view's worker.** The `EngineView`'s worker is attached through a port whose
  `nextRequestId` is the view's own counter, and detached while a fixture view posts its own
  `plan`. *(Q5.50 (a).)*
- **PG5 The stepper stays.** `play.ts`'s 33 333 µs stepper is kept, renamed, so that
  `playback.spec.ts`'s assertions and the benchmark are unchanged. *(Q5.48 (a); Phase 3 Q3.21.)*
- **PG6 The sync check over the controller.** `preview-clock.spec.ts` drives the controller
  through the new hook with the same assertions (the flash offsets, the late count, the
  fallback); the hook opens its projects with `newDocument(project, { discard: true })`.
  *Observed in Chrome.* *(Q5.48 (a); B10.)*
- **PG7 The Phase 4 checks keep their host.** The tone and crossfade checks of
  `mix-preview.spec.ts` keep their own host, outside the controller. *(B10.)*

**Rule tag → criterion or question it serves.**

| Rules | Serve |
|---|---|
| RQ1, RQ8 | G46's criterion; Q5.35 |
| RQ2, RQ3 | first criterion (scrubbing); Q5.35 |
| RQ4 to RQ7, RQ9 | 2026-12-18 criterion (DR1, DR2, LF1, LF2, LF3) |
| RQ10, EP1 to EP4, PG4 | Q5.50 |
| RQ11 | Q5.60 *(added 2026-12-22, run 11a)* |
| SB1 to SB5 | first criterion; 2026-12-16 criterion (when a scrub seeks); Q5.36, Q5.37 |
| TR1 to TR7 | the outcome (play, pause, seek); 2026-12-18 criterion (DR4, G9); Q5.37, Q5.41 |
| TR8, TR9 | Q5.39, Q5.40 |
| TR10 | Q5.52 |
| TR11 | Q5.59 *(added 2026-12-22, run 11a)* |
| TR12 | G16 (the sound not left silent); Q5.72 *(added 2026-12-23)* |
| TR13 | ADR-0003; Q5.72 *(added 2026-12-23)* |
| CL1 | 2026-12-18 criterion (`createPreviewClock`); Q5.46 |
| CL2, CL3 | G14; Q5.34 |
| CL4, CL5 | FB2, FB3, CK10 |
| CL6 | Q5.62 *(added 2026-12-22, run 11a)* |
| CL7 | Q5.63; 2026-12-18 criterion (the controller replaces *Play in sync*, D6) *(added 2026-12-22, run 11a)* |
| AU1 | R's DR4 note; Q5.32 |
| AU2 to AU4 | 2026-12-16 criterion (the host's creation); Q5.31, Q5.43 |
| AU5 | G16; Q5.33 |
| AU6 | Q5.61; G16; Q5.43 *(added 2026-12-22, run 11a)* |
| HR1 to HR4 | 2026-12-16 criterion (`failure` and a new host); Q5.43 |
| FE1 to FE4 | 2026-12-16 criterion (issues, `reopen`); Q5.44 |
| RV1 to RV6 | the outcome (recompile on every revision); 2026-12-10 and 2026-12-16 criteria; Q5.38 |
| RV7 | *B3*'s state (`t` within `duration`); Q5.73 *(added 2026-12-23)* |
| ED1 to ED4 | second criterion (editing while playing); PL2; Q5.39, Q5.47 |
| ED5 | 5.1's fourth exit criterion (read-only plays) |
| DO1, DO2 | Q5.47, Q5.51, Q5.53 |
| VS1, VS2 | hidden-tab criterion (behaviour only); Q5.42, Q5.54 |
| DG1 to DG4 | Q5.45; LF3 |
| DP1 to DP4 | 2026-12-16 criterion (closing the context and worker); B4 |
| ER1 to ER4 | B4, B5 |
| ER5 | Q5.55 *(added 2026-12-22, run 11a)* |
| ER6 | *B3*'s `subscribe` (as 5.1's ST6); Q5.72 *(added 2026-12-23)* |
| ER7 | *B3*'s `subscribe`; the 2026-12-16 criterion (closing the host and feeder, DP1); Q5.73 *(added 2026-12-23)* |
| PD1, PD2 | Q5.28, Q5.29 |
| PG1 to PG7 | 2026-12-18 criterion (the controller replaces *Play in sync*); Q5.48 |

**Stage 5.2's exit criteria and the rules that cover them.**

- *Rapid scrubbing renders only the latest requested time, with no backlog:* RQ1, RQ2, RQ3,
  SB2.
- *Editing while playing updates the picture and sound without stopping playback:* ED1, ED2,
  ED3, RV2 to RV5.
- *(G46) the controller bounds the frame requests in flight:* RQ1, RQ8. The bound's effect on
  Phase 3 G28 (no reader per request) follows from one request at a time; no rule watches the
  frame source.
- *(2026-12-10) one plan object per revision to the mixer's side:* RV3.
- *(2026-12-16) `setPlan` once per revision; when a scrub seeks the audio; PL2's gap:* RV3,
  SB2, SB4, ED2.
- *(2026-12-18) the clock is `createPreviewClock`, given audio or not:* CL1. *The controller
  replaces the driver, keeping DR and LF:* RQ4 to RQ7, RQ9, TR3, TR4, TR6, TR8, PG6, and CL7
  (the hook's reading, Q5.63 (a); added 2026-12-22, run 11a). *G16:* AU5, AU6 (the next
  `play()` after AU5's silence, Q5.61 (b); added 2026-12-22, run 11a).
  *G14:* CL2, CL3. *R's DR4 note:* AU1, PG2; the check in Electron's renderer and Android's
  WebView is **not covered by a rule**: under Q5.32 (a) the gesture is kept by AU1 and the
  check becomes a regression check in Phase 6 stage 6.4 and Phase 9 stage 9.5; under (b) it
  is this stage's, on those platforms, which do not exist yet. *The hidden tab:* VS1 and VS2
  fix the behaviour; the check itself is a hand run (*D*), **no rule**. *The crossfade heard:*
  **no rule**: a hand check on a second, distinct video fixture (Q5.49 (a)), part *D*'s and
  *F*'s.
- *(2026-12-16, moved from 5.1) the app creates the host as the playground does:* AU2, AU3,
  AU4, FE1 to FE4, HR1 to HR4, DP1, DP2, PG1. The criterion's "the app creates" reads, under
  Q5.31 (b), "the controller creates from the app's factories" (B2); the worklet module and the
  feeding worker's contents stay the app's and are checked in Chrome, not by a rule here.
- *(Added 2026-12-22, run 11a.)* Rules that serve no exit criterion but a question of §5 alone:
  RQ11 (Q5.60), TR11 (Q5.59), CL6 (Q5.62), ER5 (Q5.55); each falls if its question is answered
  otherwise than recommended, as its *if* says.
- *(Added 2026-12-23, Q5.72 (a).)* TR12 also serves *G16* (a run not left silent after a
  superseded `host.play()`); ER6 and TR13 serve Q5.72 alone (TR13 also ADR-0003).
- *(Added 2026-12-23, Q5.73 (a).)* ER7 also serves the 2026-12-16 criterion (the host and
  feeder closed, DP1); RV7 serves Q5.73 and *B3* alone.

##### D. Tests (accepted 2026-12-22)

Written under the recommended answers, as *B* and *C* are; a test that depends on an answer
says `Q5.xx (a)`, and *if (b)* where another answer changes it. Q5.55 and Q5.56 are new, from
writing this part (§5). Counts are **estimates** for sizing the sessions, not targets; each test
item (T1, T2 …) is one `it`, or one `it.each` table whose rows are counted as cases.
*(Amended 2026-12-22, run 11a: T100 to T104 added for *C*'s new rules AU6, RQ11, TR11, CL6,
and CL7, appended after T99 (no test renumbered); T9, T19, T25, T27, T39, T47, T71, T82, D6,
H2, the totals, the mutation targets, and the mapping amended, each with a dated note. *F*'s
session rows do not yet place T100 to T104: run 11b's.)*
*(Amended 2026-12-23, Q5.72 (a), after R's review (*K* K53): T105 to T110 appended after T104
in *D4* (no test renumbered) for *C*'s new rules ER6, TR12, and TR13 and the missing tests of
CL4, EP3, EP4, and RV6; the mutation targets, the mapping, and the totals amended; *F*'s
remediation 3 writes them.)* *(2026-12-23, as built, `03f0c2c`: 18 tests, all in
`controller.test.ts`; `pnpm test` 10 089 in 130 files.)*
*(Amended 2026-12-23, Q5.73 (a), after R's re-check (*K* K54): T111 to T116 appended after
T110 in *D4* (no test renumbered) for *C*'s new rules ER7 and RV7; the mutation targets, the
mapping, and the totals amended; *F*'s remediation 4 writes them.)* *(2026-12-23, as built,
`816f684`: 22 tests, 14 in `controller.test.ts` and 8 in `audio-preview.test.ts`; `pnpm test`
10 111 in 130 files.)*

**Where.** Unit tests in Node (Vitest, the `app-state` project, already in `vitest.config.ts`),
one file beside each module of *B1*'s layout (test instructions, *Unit test style*), importing
the root's names from `../index` and the internals (`createPlaybackControllerWith`,
`render-driver.ts`'s and `plan-feed.ts`'s and `audio-preview.ts`'s own factories, whatever *F*
names them) from their modules, and `app-state`'s store from `../store/store`
(`createAppStateStore`, internal) where no session is built. No DOM global is read (*app-state
tests*), so every test runs with no `window`, `document`, `performance`,
`requestAnimationFrame`, `AudioContext`, or `Worker`. Browser checks in Google Chrome through
Playwright, the `media` project, in `apps/playground/tests/media/` (test instructions, *Media
tests*), with `--mute-audio`, so **nothing a spec runs is heard**; hearing is the two hand
sessions below.

**The fakes** (each local to its test file; *Unit test style*: "Helpers are local to the test
file"; no shared helper file, no test-only entry point, *B9*):

- **FS, the fake scheduler** (`PlaybackScheduler`): `now()` reads a number the test sets;
  `requestFrame` queues a callback; `frame(ms)` advances `now` by `ms` and runs the frames
  queued before it, with the new `now` as the frame time; `advance(ms)` runs due timeouts in
  order; `pendingFrames()` and `pendingTimeouts()` count what is queued. No real timer runs
  (*Rules the architecture already fixes*: "No sleeps").
- **FP, the fake engine port** (`PlaybackEnginePort`): records every posted message in order,
  with its `requestId`; `answer(id, kind)` delivers a `frame-ready` or `frame-skipped` for that
  ID at the scheduler's `now`; `diagnostic(d)` delivers an engine `diagnostic`; `nextRequestId`
  is a counter the test may also take from (the app's captures, RQ8); `inFlight()` is posts
  minus answers for the controller's IDs; it can be scripted to throw from `postMessage` or
  `nextRequestId` once (Q5.55).
- **FA, the fake audio ports** (`PlaybackAudioPorts`): `createContext()` answers a fake context
  (`sampleRate` chosen, `state`, `resume()` and `close()` recorded with a flag saying whether
  they were called before the first `await` of the command that called them, each answer a
  deferred the test settles or rejects); `startFeeder()` answers a fake feeder recording
  `terminate`; each can be scripted to throw once (Q5.55).
- **FH, the fake host**, through `createPlaybackControllerWith`'s `internals.createMixPreviewHost`:
  creation answers a deferred (a host, `unsupported`, or `module-failed`); the host records
  `setPlan` (the argument kept by identity), `seek`, `play`, `pause`, and `close`, in one log
  merged with FC's; `play()` answers per call from a script (`{ ok: true }`, `{ ok: false,
  code }`, or held); `stats()` answers a scripted `MixPreviewStats` (issues, a `failure`) or is
  held; `anchors()` as the clock needs.
- **FC, the clock**, two ways: **the scripted clock**, through `internals.createPreviewClock`,
  whose `read(now)` answers what the test scripts (state, `t`, mode) and which records `start`
  and `stop`; and **the real clock** (`createPreviewClock` itself) over a fake
  `PreviewClockContext` as `audio`'s `preview-clock.test.ts` writes its `FakeContext`, used where
  a rule is about the controller and the real clock together (CL1, CL4, AU5's fall).
- **The session**, two ways: **a local `PlaybackSession`** over `createAppStateStore()` with
  `reportFeedIssues` and `addReopenTarget` recorded (the remover's calls counted); and **the
  real session**, `startAppSession` over `createFakePlatform` and a fake job worker, as 5.1's
  `session.test.ts` builds it, where a rule crosses into 5.1 (ED5, DO1 through `newDocument`,
  FE2 through the real feed path).
- **Projects** are built by local helpers with `core`'s commands from its root (a photo clip,
  two video clips with a transition, a tone on the music track; durations in µs), and plans
  come from the controller's own compiler over a local `resolveAsset`; no `core` fixture is
  imported (*Stored project files*).
- **A deferred** helper (a promise with its `resolve` and `reject`), local to each file, is how
  every await is held, so a `dispose` or a command can be put **inside** each await.

**D1. `packages/app-state/src/playback/render-driver.test.ts` (new; Node).** The render path
of *B7* alone, over FP and the scripted clock. The playground's driver tests in
`apps/playground/src/sync-play.test.ts` (`median`, *the sync driver*, *late frames*, *a post is
never earlier than the last post of the run*, *seek and resume*, *the end of the movie*: 25
items, 27 Vitest tests with `median`'s three rows, at `23b7c91`) **move here with their assertions unchanged**, their titles keeping their
values and their DR and LF tags with the new tag beside them; none is weakened.

- **T1** RQ1, RQ4: while playing, a render in flight makes each frame post nothing and count a
  `wait`; the next post follows the answer. *(Moved.)* 1
- **T2** RQ6: the lead before 8 answers is 2 × 16.7 ms (a post at 100 ms is for 133 400 µs);
  after, the median of the last 8 round trips plus the median of the last 8 intervals;
  `median`'s three rows and its refusal of no values. *(Moved, 6.)* 6
- **T3** RQ7: late only above 45 000 µs (45 000 is not, 45 001 is); an early answer has a
  negative lateness and `maxLatenessUs` stays 0; a late frame is not posted again and nothing
  is reported (the store's diagnostics unchanged). *(Moved, 2, plus 1.)* 3 *(2026-12-22, C2
  `bfe8036`: the second half, nothing reported to the store, cannot be tested at the driver,
  which has no store; it goes with T21 (DG4), in C7.)*
- **T4** RQ5, RQ9: every post of a 60-frame run is at or after the clock when posted, and
  rises; a time the clock passed is not posted (`behindClock`); a holding clock gives one post,
  then `holds`; six cases of *a post is never earlier* (a lead falling exactly as the clock
  advances, equal to the last post, a 50 ms decay over ten frames, a steady lead, the first post
  of a run, a seek back, a resume, or a restart, a restart with a render in flight). *(Moved,
  9.)* 9
- **T5** RQ5, RQ8: a `frame-skipped` frees the slot, counts `skipped`, is not judged late, and
  the same `t` may be asked again, never an earlier one. *(Moved, 3.)* 3
- **T6** RQ5, RQ7, TR1: across a restart a render in flight is waited for without being judged;
  the first frame of a restart posts even at the time drawn before; a resume starts from the
  paused time, and from 0 once ended (`syncStartTime`); the time between runs is not a frame
  interval. *(Moved, 4.)* 4 *(2026-12-22, C2 `bfe8036`: *does not take the time between two
  runs…* keeps its `flashes()[0].offsetMs` assertion through the internal `RenderObserver`
  and a one-flash recorder built in the test; the flash log stays in the playground.)*
- **T7** TR8 (the driver's half): a frame whose display instant is past the end while the clock
  is not posts nothing and counts a `hold`; the end once the clock reading at now is; a frame
  before any run is refused. *(Moved, 2.)* 2
- **T8** RQ2, RQ3: paused, N requests with one in flight post one, and after its answer exactly
  one more, at the last time; `replaced` = N − 2, for N in {2, 3, 10, 1 000} (`it.each`). 4
- **T9** RQ2: a pending request for the time just answered by a `frame-ready` is not posted; for
  the time of a `frame-skipped` it is; for the time just answered, when a new plan was posted
  after that render, it is. *(Amended 2026-12-22, run 11a, K1: the third case.)* 3
- **T10** RQ1 under a seeded walk: 2 000 steps of requests, answers (in order, ready or
  skipped), runs and restarts, over 20 seeds; after every step `inFlight() ≤ 1`, and within each
  run the posted times strictly rise (the failing steps collected and asserted `[]`).
  *(Q5.35 (a); if (b), the bound is 2.)* 1
- **T11** RQ8, RQ10: an answer carrying an ID the port gave to someone else (a capture) changes
  no counter and frees nothing; every posted ID came from one `nextRequestId()` call and none is
  posted twice. *(Q5.50 (a).)* 2
- **T12** RQ4: the clock is read once per frame, at `now + lead`; the post's `t` is that
  reading's. 1 *(2026-12-22, C2 `bfe8036`: the driver reads the clock twice per posted frame,
  the second read at `now` for RQ5's behind-the-clock check, which the copied tests rely on;
  T12 asserts one read at `now + lead` per frame and that the post uses it.)*

About 38 tests (27 moved, 11 new). *(Amended 2026-12-22, run 11a: about 39, T9's third case.)*
*(2026-12-22, C2 as built, `bfe8036`: 43 tests, 27 copied with assertions unchanged (checked
by a diff script, `C:/tmp/c52-c2-diff.mjs`) and 16 new.)*

**D2. `packages/app-state/src/playback/plan-feed.test.ts` (new; Node).** *B5* over a local
`PlaybackSession`, the real compiler, FS, FP, and FH.

- **T13** RV1: one `subscribe` at creation, its unsubscribe called once at `dispose`. 1
- **T14** RV2: N store changes between two frames compile nothing before the frame and post one
  `plan` at it, for N in {1, 2, 50} (`it.each`). *(Q5.38 (b); if (a), N posts at once.)* 3
- **T15** RV3: the plan in the engine's `plan` message, `host.setPlan`'s argument, and
  `getState().plan` are one object (`toBe`), its `audio` array the compiler's own (`toBe`). 1
- **T16** RV3: a store change that leaves the revision unchanged (a selection) sends nothing
  (the compiler's memo answers the same object); the same revision is compiled once, counted
  through a `resolveAsset` that records its calls. 2
- **T17** RV4: during a gesture each `updateGesture` revision played at a frame is sent; the
  gesture's end sends the committed one. 2
- **T18** RV5: a render of a plan is never posted before its `plan` message; a `host.seek` of
  a run is never before the host's `setPlan` of that plan (the merged log). 2
- **T19** RV6: paused, a shorter plan clamps `t` to the new `duration` and posts one render; a
  longer plan leaves `ended` as `paused`; a plan of the same `duration` leaves `ended`; paused
  after a `frame-ready` at `t`, a new plan that leaves `t` unchanged posts one render at `t`
  (RQ2 as amended). *(Amended 2026-12-22, run 11a, K1: the fourth case; and under Q5.59 (a) a
  render for a playhead at `duration` is asserted at `duration − 1` µs, TR11, T102.)* 4
- **T20** ER2: a compile that throws (a `resolveAsset` that throws) keeps the last plan and the
  run, and the error is rethrown asynchronously (caught by a test hook on the next task). 1
- **T21** DG4: a plan whose `diagnostics` are not empty reports none to the store. 1

About 16 tests. *(Amended 2026-12-22, run 11a: about 17, T19's fourth case.)*
*(2026-12-22, C3 as built, `622ccdf`: 24 tests, T13 to T21's 17 as listed and 7 more: a new
plan while `starting` or `playing` sent but not drawn (ED1), T19's render in flight from the old
plan, the first plan of an opened document, `flush()` cancelling the pending frame, DO1's order,
DO2's close.)*

**D3. `packages/app-state/src/playback/audio-preview.test.ts` (new; Node).** *B6* over FA, FH,
the scripted clock and the real clock over a fake context, FS, and a local `PlaybackSession`.

- **T22** CL1: with a host the clock is the audio clock (`stats().clock.mode` `'audio'`, the
  real clock); without `audio` ports, `'system'` and `sound` `no-audio-ports`; with a plan with
  no audio segment and a host, `'audio'`. *(Q5.46 (a); if (b), the third row reads
  `'system'`.)* 3
- **T23** CL4: the real clock's fall to `'system'` within a run (the fake context held past the
  hold limit) causes no `clock.start` by the controller, and a later `running` context does not
  switch it back. 2
- **T24** AU2: a context at 44 100 Hz is closed once, no feeder or host is made, `sound` is
  `wrong-sample-rate` until `dispose`, one `playback:host-unavailable` (code
  `'wrong-sample-rate'`), and the run goes on on `'system'`. 1
- **T25** AU3: the merged log over a deferred creation is `startFeeder`, creation, `setPlan`
  (the plan last sent, by identity), the clock, `seek`, `play`, `clock.start`; `status` is
  `starting` while the creation is held; one feeder and one host per creation; a `pause()` while
  the creation is held calls no host or clock method, sets `paused`, and settles the pending
  `play()` `stopped`, and the host, when it arrives, is registered and given the plan but no
  `seek`, `play`, or `clock.start` follows until the next `play()`, which runs on it with no
  second creation. *(Amended 2026-12-22, run 11a, K2: the third case, AU3 as amended.)* 3
- **T26** AU4: a creation answering `unsupported` terminates its feeder, silences with
  `'unsupported'` until `dispose`, reports one diagnostic, makes no second host across three
  later `play()` calls, and runs on `'system'`; one answering `module-failed` is HR1's. 2
  *(Note 2026-12-22, C4 `24a59ef`: the `module-failed` half is untested in C4, its behaviour
  being C5's, HR1.)* *(Note 2026-12-22, C5 `bd307fb`: the `module-failed` half tested in C5.)*
- **T27** AU5: a `host.play()` scripted to fail N times, N in {1, 2, 3, 4} (`it.each`): for N ≤ 3
  the run goes on and `status` never becomes `paused`, `sound` on at the success; for N = 4, one
  `playback:play-failed`, `sound` `'unsupported'`, the host closed, the feeder terminated, the
  reopen target removed, the run on `'system'`. *(Q5.33 (a); if another limit, the constant
  changes and the table's rows with it.)* *(Amended 2026-12-22, run 11a, K30: N = 4's silence
  lasts until the next `play()` under Q5.61 (b), which T100 tests; if Q5.61 (a), until
  `dispose`, and T100's first two cases read "no host".)* 4
- **T28** AU5: a success after the real clock fell to `'system'` restarts the run at
  `clock.read().t` (one `host.seek`, one `clock.start`); a success while it still holds calls
  nothing more. 2
- **T29** AU5: a `pause`, a `seek`, and the end each stop the retries (no `host.play` after them)
  (`it.each`). 3 *(Note 2026-12-22, C4 `24a59ef`: the end and a `pause` are the same call,
  `stopRun`, at this level.)*
- **T30** HR1, FE4, DG2: a `failure` in a polled `stats()`, for each of `processor-failed`,
  `feeder-failed`, `module-failed` (`it.each`): the host closed, its feeder terminated, its
  remover called, one `playback:host-failed` with that code, a new feeder and host on the same
  context. 3
- **T31** HR1: a `failure` answered by `host.play()` itself starts the same replacement. 1
- **T32** HR2: a failure during a run restarts it on the new host at `clock.read().t`, `status`
  `starting` until the new clock reads `running`; a failure while paused replaces the host and
  starts nothing (no `seek`, no `play`). 2
- **T33** HR3: the fourth failure reports, makes no host, `sound` `'host-failed'` until
  `dispose`, the run on `'system'`; the key `playback:host-failed` replaced each time (one in
  the store). *(Q5.43 (a).)* 2
- **T34** HR4: across T27 to T33's scripts the fake context's `close` count is 0 until
  `dispose`, then 1. 1
- **T35** FE1: the poll's next timeout is set only after the previous `stats()` answers (a held
  `stats()` leaves no timeout pending); none without a host, none after `dispose`; the period is
  `PLAYBACK_FEED_POLL_MS`, imported. 3
- **T36** FE2: issues across three polls reach `reportFeedIssues` once each, in order. 1
- **T37** FE3: each host is registered once when made, its remover called once when it closes
  (HR1, AU5, `dispose`); only the live host is registered. 2
- **T38** ER4: a rejected `context.resume()` is ignored (the run goes on; the host's `play()`
  answers); a rejected `context.close()` does not stop `dispose` from resolving. 2
- **T39** ER5, Q5.55 (a): `createContext` or `startFeeder` throwing once silences the sound as AU4
  (`'unsupported'`, one `playback:host-unavailable`), `play()` still resolves, the run on
  `'system'`; when `startFeeder` throws the context is not closed (HR4). *(If (b), `play()`
  rejects with the error.)* *(Amended 2026-12-22, run 11a, K13: tagged ER5; the context's close
  asserted.)* 2
- **T40** DP2 (the audio's awaits), a `dispose` inside each await (`it.each`): the creation held
  (the host it answers is closed and its feeder terminated, never registered, `setPlan`-ed, or
  played), `host.play()` held, `stats()` held (its issues not reported, no next timeout),
  `context.resume()` held. 4
- **T100** AU6, HR3: *(added 2026-12-22, run 11a, K3, K30.)* after AU5's last failure (T27's
  N = 4), the next `play()` clears the silence before it returns, resumes the context in the
  call (AU1), and makes one new feeder and host as AU3 (`sound` on at its `host.play()`'s
  success); with HR3's limit spent by earlier failures, that `play()` makes no feeder or host and
  `sound` becomes `'host-failed'`; after each lasting silence (`wrong-sample-rate`, AU4's
  `unsupported`, ER5's `unsupported`, `host-failed`; `it.each`), a second `play()` makes no
  feeder or host and the run is on `'system'`. *(Q5.61 (b); if (a), the first two cases assert
  no host after AU5's silence too.)* 6

About 42 tests. *(Amended 2026-12-22, run 11a: about 49, T25's third case and T100's six.)*
*(2026-12-22, C4 as built, `24a59ef`: 36 tests, T22 to T29, T38, and T39 in 25, and 11 more
(*F*'s C4 row), AU1's gesture covered by one of them; T30 to T37, T40, and T100 are C5's.)*
*(2026-12-22, C5 as built, `bd307fb`: 45 more, T30 to T37, T40, and T100 all pinned; the file
81 tests, C4's 36 and C5's 45; one C4 test renamed for AU6, assertions unchanged (*F*'s C5
row).)*

**D4. `packages/app-state/src/playback/controller.test.ts` (new; Node).** The commands and the
state of *B3* and *B4* over all the fakes, the scripted clock unless said; the last groups over
the real session.

*Transport.*

- **T41** TR1: `play()` refused `no-document`, `scrubbing`, `disposed`, each resolved, never
  rejected (`it.each`); otherwise `status` is `starting` when `play()` returns; from `ended`
  the run starts at 0. *(Q5.40 (a).)* 5
- **T42** TR2: two `play()` calls answer the same promise (`toBe`) and one `host.play`. 1
- **T43** TR3: the merged log with a host is `seek(mixFrameAt(from))`, `play`, `clock.start(from,
  Number.MAX_SAFE_INTEGER)`, in one synchronous step once the host exists (no microtask between
  them, checked by a `queueMicrotask` marker); without `audio`, `clock.start` alone. *(Q5.39 (d).)*
  2
- **T44** TR4: `pause()` while `starting` and while `playing` (`it.each`) calls `host.pause` and
  `clock.stop` in one call, sets `t` to `clock.stop()`'s answer, leaves no frame pending, settles
  a pending `play()` `stopped`, and answers `t`; after it, 20 frames post nothing. 2
- **T45** TR4: `pause()` while `paused` and while `ended` answers `t` and calls nothing. 2
- **T46** TR5, ER1: paused, `seek` past `duration` clamps to it, posts one render, and calls no
  host method; `seek(-1)`, `seek(1.5)`, `seek(NaN)`, `seek(2 ** 53)` throw `RangeError`
  (`it.each`); the refusals `no-document`, `scrubbing`, `disposed` answer (`it.each`). 8
- **T47** TR6: a seek while `playing` restarts: one `host.seek`, one `clock.start`, no second
  `host.play`, RQ5's floor cleared (the next post may be earlier than the last), `status`
  `starting`, a pending `play()` settled `stopped`; while the host's creation is held, a
  `seek(t)` moves `state.t`, settles the pending `play()` `stopped`, leaves `status` `starting`,
  calls no host or clock method, and the run starts at that `t` when the host arrives (one
  `host.seek(mixFrameAt(t))`). *(Amended 2026-12-22, run 11a, K2: the third case, AU3 as
  amended.)* 3
- **T48** TR7: a resume at the paused `t` calls `host.seek(mixFrameAt(t))` before `host.play`. 1
- **T49** TR8, TR9: at the frame whose reading at now reaches `duration`: `host.pause` and
  `clock.stop` together, `t` = `duration`, `status` `ended`, no render at or past `duration`;
  then 50 frames post nothing and call nothing. *(Q5.40 (a); if (c), a loop restarts at 0.)* 2
- **T50** TR10: an empty movie: `play()` creates the context and resumes it in the call (AU1),
  starts no run, leaves the state unchanged (`toBe`), resolves `{ ok: false, refused:
  'empty' }`. *(Q5.52 (a); if (b), resolves `stopped` after one frame.)* 1

*The clock's states.*

- **T51** CL2: `host.play()` resolved `{ ok: true }` while the clock reads `holding` leaves
  `starting`, `play()` unresolved; the first frame reading `running` sets `playing` and
  resolves `{ ok: true, from, sound }`. 2
- **T52** CL3: a `holding` reading after `playing` sets `starting` until `running` again; the
  listener sees `playing → starting → playing`. *(Q5.34 (a); if (b), `waiting`.)* 1
- **T53** CL5: paused or ended with nothing marked, `pendingFrames()` is 0 after any command;
  one store change while paused queues exactly one frame. 2

*The gesture.*

- **T54** AU1: `createContext` and `resume` are called before `play()` returns, with no await
  before them (FA's flag); a later `play()` with the context `suspended` resumes it the same
  way; with the context `running`, no `resume`. *(Q5.32 (a); if (b), this test is replaced by
  the Electron and WebView checks.)* 3

*Scrubbing.*

- **T55** SB1: `beginScrub()` refused `no-document`, `scrubbing`, `disposed` (`it.each`); during
  a run it pauses (TR4's pair), remembers the run, settles a pending `play()` `stopped`.
  *(Q5.37 (a).)* 4
- **T56** SB2: across 100 `scrubTo` calls the host's log is empty and no `clock.start` is
  called; `state.t` is the clamped last time. *(Q5.36 (a); if (b), one `host.seek` per step.)* 1
- **T57** SB3: `scrubTo` outside a scrub posts nothing and changes no state (`toBe`). 1
- **T58** SB4: `endScrub()` refused `no-scrub`; after a scrub that stopped a run, exactly one
  `host.seek(mixFrameAt(last t))` and TR3's order; after one that stopped none, no host method,
  and the next `play()` seeks. 3
- **T59** SB5: a document change, `setHidden(true)`, and `dispose` during a scrub that stopped a
  run: `endScrub` (where still allowed) restarts nothing (`it.each`). *(Q5.47 (a), Q5.54 (a).)* 3
- **T60** RQ1, RQ2, RQ3, SB2 (the first criterion): a burst of 1 000 `scrubTo` in one task with
  the port's answer held posts one render; after the answer, one more, at the burst's last time;
  then nothing; `replaced` 998. 1

*Edits while playing, documents, visibility.*

- **T61** ED1, ED4: during a run, a store command, an undo, and a redo (`it.each`) each send one
  new plan at the next frame and call no `clock.start`, `clock.stop`, `host.seek`,
  `host.pause`, or `host.play`; `status` unchanged; the next render posted after the plan. 3
- **T62** ED2: a volume edit during a run reaches the host only through `setPlan` (no `seek`). 1
- **T63** ED3: an edit shortening the movie below `t` ends the run at the next frame; one
  lengthening it lets the run pass the old `duration`; `state.duration` follows. *(Q5.39 (d).)* 2
- **T64** DO1: `newDocument`, `open`, and a restore during a run (`it.each`, over the real
  session): the run stopped (TR4's pair) before the new plan's `plan` message, a pending `play()`
  `stopped`, `t` 0, `status` `paused`, one render at 0. *(Q5.47 (a), Q5.51 (a); if Q5.51 (b),
  the trigger is `documentChanged()`.)* 3
- **T65** DO2: after Close: `plan` undefined, `t` and `duration` 0, no `plan` post, no
  `setPlan`; `play`, `seek`, `beginScrub` refused `no-document`. *(Q5.53 (a).)* 2
- **T66** VS1, VS2: `setHidden(true)` while `starting` and while `playing` is TR4's pause
  (`it.each`); `setHidden(false)` calls nothing and leaves the state (`toBe`); `play()` while
  hidden runs. *(Q5.42 (a).)* 4

*The engine port.*

- **T67** EP1: with no port a run moves `t` and posts nothing; `attachEngine` posts the current
  plan, then one render at `t`; before any document it posts nothing. 3
- **T68** EP2: across the seeded walk of T80 only `plan` and `render` are posted. *(Counted in
  T80.)* 0
- **T69** EP3: a second attach detaches the first; a render in flight on the first frees the
  slot (the second gets a render at once); the first port's later answers change no counter. 2
- **T70** EP4: the detach removes the listener, frees the slot, posts nothing more, and a second
  call does nothing. 2
- **T71** ER5, Q5.55 (a): a port whose `postMessage` throws once: the error is rethrown
  asynchronously, the slot is free, and the next frame posts. *(If (b), the command that posted
  throws.)* *(Amended 2026-12-22, run 11a, K13: tagged ER5.)* 1

*Diagnostics.*

- **T72** DG1, DG3: an engine `diagnostic` from the attached port is one `'engine'` diagnostic
  keyed `engine:<code>:<id>`; every playback diagnostic of D3's scripts has kind `'playback'`
  and a key of *B8*'s table. *(Q5.45 (a); if (c), kind `'engine'`.)* 2
- **T73** DG4: 10 late frames, 10 waits, 10 skipped answers report nothing. 1

*Dispose.*

- **T74** DP1: during a run with a host, an attached port, a pending `play()`, and the poll
  pending: `dispose()` leaves each fake closed once (host, feeder, context, port listener, store
  subscription, reopen target, frame, timeout) and the `play()` `stopped`; a second `dispose()`
  answers the same promise (`toBe`) and closes nothing more. 2
- **T75** DP2 (the controller's awaits): `dispose` inside the frame that compiles a pending
  revision, inside a held render answer, and between `play()`'s return and the host's creation
  (`it.each`); nothing is posted or called after it. 3
- **T76** DP3: after `dispose` each command answers as DP3 says (`it.each`, nine rows);
  `getState`, `counters`, `stats` answer. 9
- **T77** DP4: a controller whose session closed first still closes its context, host, and
  feeder in `dispose`. 1

*Boundaries and package.*

- **T78** ER1: no command throws for a refusal (every refused row of T41, T46, T55, T58, T76
  asserted as a value); `scrubTo(-1)` and `scrubTo(0.5)` throw `RangeError`. 2
- **T79** ER3: a listener that throws does not stop the next listener; the error is rethrown
  asynchronously. 1
- **T80** The seeded walk (*Command tests*: a generator written in the test), 3 000 steps over 30
  seeds of `play`, `pause`, `seek`, scrubs, store commands, undo, redo, `setHidden`, frames of
  16 ms, render answers (ready or skipped, in order), the host's `play()` answers (ok, a scripted
  `unsupported`), polled failures, attach and detach, and, once per seed at a random step,
  `dispose`. After every step: RQ1 (`inFlight() ≤ 1`); RQ5 (posts within a run rise); RQ10 (no
  ID posted twice); EP2; `0 ≤ t ≤ duration`; `status` is `playing` only when the last reading
  was `running` (CL2); at most one live host; `host.play` calls per run ≤ 1 +
  `PLAYBACK_MAX_PLAY_RETRIES` (AU5); after `dispose` nothing is posted or called and each fake
  closed at most once (DP1); the store's `history` unchanged by the controller (ED5). Failing
  steps collected and asserted `[]`. 1 *(Note 2026-12-22, C7 `98fcbd5`: 30 seeds × 100 steps,
  the coverage tuned so that `dispose` comes in about half the seeds; per-host play counts
  through a harness counter.)*
- **T81** ED5 (over the real session): a read-only document (version-2 text) plays, seeks,
  scrubs, and ends, and the store's `history` stays `undefined` and its state is changed by no
  controller call. 1
- **T82** PD1: with recording getters on `globalThis`'s `window`, `document`, `performance`,
  `requestAnimationFrame`, `AudioContext`, and `Worker` (as 5.1's `session.test.ts`), a
  controller made, played, scrubbed, and disposed reads none. *(Amended 2026-12-22, run 11a,
  K7: as written the controller is made with FS, so the test does not reach *B2*'s default
  scheduler, which reads `performance` and `requestAnimationFrame`; whether the scheduler
  becomes required or the defaults an exception is not settled here: see *K*'s K7.)* 1
- **T83** FE2 through the real session: a polled issue reaches the store as a `feed` diagnostic
  and a prepared-audio job is posted to the fake job worker (5.1's FD rules); the reopen target
  registered by the controller is the one the session reopens. 2

*Added 2026-12-22, run 11a (rules RQ11, TR11, CL6, CL7).*

- **T101** RQ11: *(K27.)* paused, a render answered `frame-skipped` `context-lost` is asked again
  at the same `t` after 100 ms of FS's `advance`, and again after each such answer, until a
  `frame-ready`; at most one timeout is pending; a skip for another reason schedules nothing;
  while `playing` a `context-lost` skip schedules nothing (the next frame asks); `play`, `seek`,
  `beginScrub`, a new plan, a detach, and `dispose` each clear the pending timeout (`it.each`,
  six rows). *(Q5.60 (b); if (a), the test is dropped.)* 9
- **T102** TR11: *(K26.)* a render for a playhead at `duration` asks for `duration − 1` µs
  while `state.t` is `duration`, after a seek to `duration`, a scrub step to it, an edit while
  `ended`, and an attach while `ended` (`it.each`); a render at `duration − 1` itself asks for
  it. *(Q5.59 (a); if (b), the test is dropped; if (c), see the question.)* 5
- **T103** CL6: *(K28.)* during a run that reached `playing` on the `'audio'` clock, the fake
  context's `state` set to `suspended` and to `interrupted` (`it.each`) pauses at the next frame
  as TR4 (`host.pause` and `clock.stop` together, `status` `paused`, no frame pending), `sound`
  unchanged, no diagnostic; the next `play()` calls `context.resume()` before it returns; a run
  on the `'system'` clock (a silence, or the clock's fall while AU5 retries) is not paused; a
  suspended context while `starting` is CL3's hold, not a pause. *(Q5.62 (b); if (a), the test is
  dropped and T52 covers the hold.)* 5
- **T104** CL7: *(K22.)* during a run `readClock()` answers the scripted clock's `read(now)`
  (`holding` and the mode included) and calls nothing else; with no clock it answers `{ t:
  state.t, state: 'paused', mode: 'system' }` while paused, ended, starting before the host, with
  no document, and after `dispose` (`it.each`). *(Q5.63 (a); if (b) or (c), the test is
  dropped.)* 6

*Added 2026-12-23, Q5.72 (a), after R's review of `24dc182` (*K* K53): rules ER6, TR12, and
TR13, and the tests R found missing for CL4, EP3, EP4, and RV6. Written by remediation 3
(*F*), in `controller.test.ts` unless the Coder places one in the module's own file
(`render-driver.test.ts` for T107, `audio-preview.test.ts` for T106's host half);
`describe` titles carry the rule tags. R's tests in `C:/tmp/r52/findings.test.ts`,
`zz-repro.test.ts`, and `zz-order.test.ts` are the sequences to port.*

- **T105** ER6: a listener re-entering a command (`it.each`): R1, a `pause()` on `starting`
  from `play()`: `play()` does not throw, resolves `{ ok: false, refused: 'stopped' }`,
  `status` `paused`, no frame pending; R2, a `beginScrub()` on `starting`: after two frames
  `scrubbing` is true, `status` `paused`, no run; R3, a `pause()` on `playing` → `starting`
  during a seek: after frames still `paused`, the clock stopped; R4, a `pause()` on `starting`
  → `playing` at a frame: no render posted after the pause; and a `setHidden(true)` and a
  `dispose()` on `starting`: nothing throws and the run is stopped. 6
- **T106** TR12: R's O4: FH's `play()` held; `play()`, a frame, a seek, the held answer
  `unsupported`, frames answered, then a second seek: the fake host's
  log has 2 `play` calls (it had 1 at `24dc182`). 1
- **T107** EP3, EP4: R's D14: during a scrub, a render at 1 s in flight and a request at 2 s
  pending; the port detached; a step to 3 s; re-attached: no render at 2 s is ever posted, and
  the last render is at 3 s. 1
- **T108** RV6: R's F4 and O13, from `ended` at the end (`it.each`): a shorter plan gives
  `paused` at the new `duration` (its render at `duration − 1`, TR11); a longer plan `paused`
  at the old `t`; a plan of the same `duration` stays `ended` (the user's confirmation of
  2026-12-23). 3
- **T109** CL4: R's P5: a run that reached `playing` on the `'audio'` clock, the scripted
  clock then falling to `'system'` (its mode changed at a frame): no `clock.start` and no
  `host.seek` follow, and the run stays `playing`. 1
- **T110** TR13: `seek(-0)` from 3 s and `scrubTo(-0)` during a scrub (`it.each`): no throw,
  `Object.is(getState().t, -0)` false, the render posted at `0`. 2

*Added 2026-12-23, Q5.73 (a), after R's re-check of `03f0c2c` (*K* K54): rules ER7 and RV7.
Written by remediation 4 (*F*), in `controller.test.ts` unless the Coder places one in the
module's own file (`audio-preview.test.ts`, `plan-feed.test.ts`); `describe` titles carry
the rule tags. The sequences: adapt from `C:/tmp/r52/zz-d.test.ts` (N1, N1b, N11, N12,
N12a; all five fail at `03f0c2c`); N2 and N2b have no reproduction file and are written
from `C:/tmp/r52-C.md`'s description. Each listener in T111 to T116 also records every
notified state and checks RV7 on it.*

- **T111** ER7, TR4: R's N1: `PLAYBACK_MAX_PLAY_RETRIES + 1` host `play()` answers
  `unsupported` (AU5's retries run out, the host retired); a listener calls `pause()` on the
  change to `sound` silenced `unsupported`; frames: `status` `paused`, no frame pending, no
  render posted after the pause. 1
- **T112** ER7, DP1 to DP3: a listener's `dispose()` (`it.each`): N1b, on N1's retire
  silence: no `clock.start` after it, `status` not `starting`, `readClock()` not `running`,
  no notification after `dispose`; N2, on the sound going off at a poll that carries a
  `failure` with a recovery to follow (FE4, HR1): also no `audio.startFeeder()` and no host
  created after `dispose`. 2
- **T113** ER7, TR4: R's N2b: N2's poll failure with a recovery, a listener's `pause()` on
  the sound going off: `paused` stays (no `starting` or `playing` after it), no render after
  the pause. (R's N2c, a `pause()` on `runStarted`'s change, already holds; not a case.) 1
- **T114** ER7, DP1, HR1: R's N11: during a run, a listener's `seek(1 s)` on the sound going
  off at a host `processor-failed` (through the poll); frames; `dispose()`: every host's close
  count is 1 and every feeder made is terminated (at `03f0c2c`: 3 hosts, closes `[1, 0, 1]`).
  1
- **T115** ER7, RV7, TR10: R's N12: a scrub begun from a run; the sequence emptied by a store
  command; a listener's `endScrub()` on the change to `duration` 0 at the frame: `paused`,
  `t` 0, `duration` 0, no run started, and no notified state with `t` above `duration` (at
  `03f0c2c`: `starting`, `t` 48 000, `duration` 0). 1
- **T116** RV7: R's N12a, no listener command: paused at 2 s with the render answered, the
  sequence emptied, a frame: no notified state with `t` above `duration`, and `t` 0 whenever
  `duration` is 0 (at `03f0c2c` the feed's `clearPlan` notified `t` 2 s with `duration` 0). 1

About 96 tests. *(Amended 2026-12-22, run 11a: about 122, T47's third case and T101 to T104's
25.)* *(2026-12-22, C6 as built, `a8ed06e`: C6's share, planned about 84 with T84, is 85 tests
in `controller.test.ts` (T41 to T66, T78, T79, T102 to T104, mapped by rule: the `describe`
titles carry rule IDs, not T numbers) and T84's three cases in `index.test.ts` (one existing
case amended, two new; net +2), so +87 unit tests; C7's T67 to T77, T80 to T83, and T101 are
still to come.)* *(2026-12-22, C7 as built, `98fcbd5`: C7's share, planned about 40, is 50
tests, the file 135; `describe` titles tagged with rule IDs, as C6's.)* *(2026-12-23,
Q5.72 (a): T105 to T110, about 14 more, remediation 3's.)* *(2026-12-23, as built,
`03f0c2c`: 18 tests, all in `controller.test.ts` (+283 lines, none deleted; the playback
tests 287 → 305), in `describe`s tagged ER6 (two), TR12, EP3/EP4, RV6, CL4, and TR13; R's
D14, F4, and P5 now pinned; the Coder's hand mutants M01 to M15 all killed, one dropped as
redundant.)* *(2026-12-23, Q5.73 (a): T111 to T116, about 7 more, remediation 4's.)*
*(2026-12-23, as built, `816f684`: 20 `it` blocks, 22 tests: 12 blocks, 14 tests, in
`controller.test.ts` (T111 to T116, with E13's, E16's, and E17's listener cases and the plan
feed's; two `it.each` of 2), 8 in
`audio-preview.test.ts` (one per await, and A6's order case); no assertion removed or
loosened.)*

**D5. Changed Node test files.**

- **T84** `packages/app-state/src/index.test.ts` (changed): the root exports exactly *B1*'s new
  names besides 5.1's (values: `createPlaybackController` and the four constants, with their
  values 45 000, 3, 3, 100); `createPlaybackControllerWith` and the driver's, plan feed's, and
  audio's factories are not in it. 2
- **T85** `packages/app-state/src/store/store.test.ts` (changed): `reportDiagnostic` keeps a
  `'playback'` diagnostic like the others. *(Q5.45 (a).)* 1 *(2026-12-22: written in C1,
  `47893da`, 1 test.)*
- **T86** `packages/app-state/src/document/controller.test.ts` (changed): `opened` rises at each
  New, Open, and restore that succeeds, is kept by every edit, undo, redo, and Save, and is
  unchanged by a refused or cancelled New or Open. *(Q5.51 (a); if (b), these tests are the
  playground's `documentChanged()` calls instead.)* 4 *(2026-12-22: written in C1, `47893da`,
  4 tests. The type change also forced two existing files, no assertion loosened:
  `src/index.test.ts`'s `DiagnosticKind` union assertion gained `'playback'`, and
  `store/selectors.test.ts`'s one `OpenDocument` literal gained `opened: 1`.)*
- **T87** `apps/playground/src/sync-play.test.ts` (changed): the 27 driver tests leave (D1); the
  flash log's case *is filled by a run of the driver* is rewritten over `createPlaybackController`
  from `@moviemaker/app-state`'s root with the file's own fake ports, its assertions unchanged
  (each flash heard at k s and answered by the first frame in its window); the flash log's
  other 8 and the render delay's 6 are unchanged. −27 *(Note 2026-12-22, from C2 `bfe8036`: a
  second of those 8, *does not take a frame drawn while the clock held…*, also reads
  `driver.flashes()`, so it cannot stay unchanged once `createSyncDriver` leaves; C12 rewrites
  it as it rewrites *is filled by a run of the driver*, no assertion weakened, leaving 7
  unchanged.)* *(2026-12-22, as built by C12, `9b6ec09`: the file keeps 21 tests, 9 flash-log
  (the two rewritten over `createPlaybackController` with a fake scheduler and port, assertions
  unchanged, and 7 unchanged) and 12 render-delay, not the 6 this item counted; −27 as
  planned.)*
- **T88** the stepper's test (`apps/playground/src/play.test.ts`, 5 tests): renamed with
  `play.ts` (PG5; the name is *F*'s), unchanged. 0 *(2026-12-22, as built by C8, `bb3cc5a`:
  `frame-stepper.test.ts`, 5 tests, only identifiers and two `describe` titles renamed, no
  assertion changed; `pnpm test` 10 073 in 128 files, unchanged.)*
- **T89** `apps/playground/src/` a Node test beside the module *F* names for the playground's
  wiring (B10): PG3 (a dispatched `visibilitychange` calls `setHidden(document.hidden)` over a
  stubbed `document`), PG4 (the engine port's `nextRequestId` is the view's counter: a capture
  and a controller render never share an ID; detach while a fixture view posts its `plan`), PG1
  (the teardown calls `dispose` before `session.close()`), and the audio ports' `createContext`
  asks for `MIX_SAMPLE_RATE`. 5 *(2026-12-22, as built by C10, `696da35`:
  `apps/playground/src/playback-controller.test.ts`, 8 tests: PG1 (and the page listener removed
  at close), PG3 over a stubbed page, PG4 (one counter for captures and controller renders; a
  detach while a fixture view posts its own `plan`), the audio ports' sample rate and worklet
  URL, and an eighth pinning the order of posts: the view is told of each post before the worker
  gets it. PG2 is the click handler in `app.tsx`, which Node cannot observe; D6 and T90 cover it
  in the browser. PG7 holds by construction: `mix-preview-check.ts`'s tone and crossfade checks
  keep their own host. 13 hand mutants, M1 to M13, all killed.)*

**Unit totals.** About 192 new tests in `app-state` (38 + 16 + 42 + 96) plus 7 in its changed
files, 5 new and 27 removed in the playground: about **+177**, so about **9 960 tests in 129
files** (from 9 783 in 124: four new files in `app-state`, one in the playground). Estimates.
*(Amended 2026-12-22, run 11a: about 227 new tests in `app-state` (39 + 17 + 49 + 122) plus
the same 7, 5, and −27: about **+212**, so about **9 995 tests in 129 files**; C9's
`fixtures.test.ts` change may add cases, which C9 reports (K10).)* *(2026-12-22, as built by
C8 `bb3cc5a` and C9 `38938cb`: neither adds a unit test (C9's `EXPECTED_NAMES` loop is inside
one `it`); `pnpm test` 10 073 in 128 files at both.)* *(2026-12-22, as built by C10
`696da35`: T89's 8 tests in one new file; `pnpm test` 10 081 in 129 files, +8.)* *(2026-12-22,
as built by C11 `654f71e` and C12 `9b6ec09`: 10 094 in 130 files at C11, +13; 10 067 in 130
at C12, −27.)*

**D6. `apps/playground/tests/media/preview-clock.spec.ts` (changed; Chrome).** PG6. The hook
`moviemakerPlayground.syncPlay` gives way to the controller's hook (*B10*; names *F*'s), and the
six cases per transport that drive *Play in sync* drive the controller instead; the two clock
probe cases and the last test are unchanged. 17 tests, as now. **Every assertion stays** as
written at `23b7c91`: the sync pattern's flashes all drawn, the clock's rate within 0.2 % of wall
time, the mean flash-to-beep offset within 45 ms, `framesMissing` 0, the clock `{ mode: 'audio',
fallbacks: 0 }` after the run, renders answered equal to posted, at most one in flight, no post
behind the clock (posts, not samples, *Media tests*), the two plans with no audio at the right
rate, some but not all frames late under a 100 ms delay and the recovery after it, the seek's
and the resume's holds within the lead window (the stage 4.4 option (A) the user chose,
unchanged), and the fallback's continuity bounds and its 10 s resume loop. What changes, none
of it a weakening:

- the click is on the controller's *Play* control, not *Play in sync* (PG2), still a real
  gesture; `started` is the hook's reading of `play()`'s answer and `stats()` (mode,
  transport);
- the driver's counters are `counters()`'s (`posted`, `answered`, `late`, `waits`, `holds`,
  `behindClock`, `leadMs`: *B7* keeps `SyncCounters`' names);
- the posts the page watches carry IDs from the view's one counter (PG4), so "renders posted,
  by the page and by the driver" is read from the worker's messages as now;
- the `'system'` case of *a plan with no audio* (CL1, `stats.host` null) needs a controller
  without `audio` ports, which one controller per session (PG1) does not give: **Q5.56 (a)**,
  the hook disposes the session's controller and makes one without `audio` for that case, then
  restores it; *if (b)*, that case leaves Chrome, a weakening for the user (*K*);
- the fallback case's resume is `play()`, whose own retries (AU5) run inside the spec's 10 s
  loop; the attempts of both are annotations. Whether Chrome's resume outlasts the host's 1 s
  (`MIX_HOST_RESUME_TIMEOUT_MS`) and so provokes a retry is not in the spec's control: AU5 is
  proved in Node (T27 to T29), **not asserted in Chrome**. *(Decision of the user, 2026-12-22,
  from C12, *K* K47, option (a): the fallback case ("with the context suspended the clock
  holds, falls to the system clock at the hold limit with t continuous, and stays there")
  suspended the context in a run that had already reached `playing`, which CL6 (Q5.62 (b))
  turns into a pause, with no hold and no fall. Its setup changes: the context is suspended
  **before** the run reaches `playing`, where the clock's own hold (FB1) and fall (FB2, FB3)
  apply (CL3, CL4); **every assertion stays unchanged**. A suspension mid-run is CL6's, checked
  by T103 in Node and by Phase 9 stage 9.5's device run.)* *(2026-12-22, as built by C12,
  `9b6ec09`: the fallback case's resume is **not** `play()`, which is a no-op while the run is
  playing: the spec calls `context.resume()`, raced against 1 s, on the page's last
  `AudioContext`, recorded by a spec-side subclass, inside the same 10 s loop; so AU5's retries
  are not exercised by this case either. The setup holds the page's animation frames so the
  controller has not read the clock `running` before the suspend (*F*'s C12 row, departure 1).
  The pattern and silent cases' `expectIncreasing` reads the posts since the click: *K* K48,
  accepted 2026-12-23, Q5.66 (a).)*
- *(Added 2026-12-22, run 11a, K22.)* the spec's `syncPlay.read()` (lines 236, 794, 849 at
  `23b7c91`), whose readings carry `holding` and `mode`, becomes the hook's `read()` calling
  the controller's `readClock()` (CL7, T104) under **Q5.63 (a)**, so the two whole-reading
  assertions and the sampler stand as written. D6 depends on Q5.63: *if (b)*, the hook builds
  the reading from `getState()` and the assertions hold in form but test less; *if (c)*, two
  assertions are rewritten; either is a weakening for the user, not this plan's.

**D7. `apps/playground/tests/media/playback-controller.spec.ts` (new; Chrome).** The controller
in the playground over the real engine worker, worklet, feeding worker, and host, in the `media`
project (Google Chrome, `--mute-audio`, headless in the gate). Each transport is a
`test.describe` on its own page, as `mix-preview.spec.ts` (the `'port'` page through
`page.route` without COOP and COEP), and the tone and the fixture video are prepared by the
session's jobs first. Each case watches the worker's messages and the hook's state log.

Per transport (two each):

- **T90** PG2, AU1, AU3, CL1, CL2: the click on *Play* resolves `play()` `{ ok: true }` with
  `sound` on, the clock `'audio'`, the context at 48 000 Hz, the host on the chosen transport;
  no `playing` in the state log before the first `running` reading. *(2026-12-23, C14's
  failure, *K* K51: under Q5.69 (a) each state-log entry carries the controller's own reading
  for that change (*B3*'s note), not a re-read by the hook, which could read `holding` after
  a `running` the controller had read; the check is unchanged. Under Q5.70 (a), `mode`
  `'system'` instead of `'audio'` on the shared page under heavy CPU starvation is a known load
  flake (*I*): the assertion stays; a failing run is re-run and both runs reported.)*
  *(2026-12-23, Q5.71 (a), superseding Q5.70 (a) for this shape, *K* K52; as built by
  remediation 2, `24dc182`: T90 first plays once on its page, unasserted, as a warm-up (arm,
  click, `started`, a wait for `playing` whose failure is swallowed, `close()`), and then
  asserts as above, every assertion unchanged and strict. A new case per transport, placed
  first in its `describe`, so on a fresh page, "the transport: a cold start resolves play()
  ok, with the audio clock, or with the system clock only through the hold limit's fall",
  asserts the cold start's true behaviour: `play()` answers `{ ok: true }`, the run reaches
  `playing`, and the clock's `mode` is either `'audio'` or `'system'` reached through the hold
  limit's fall, `lastFallback` `'output-stalled'` no earlier than the hold limit
  (`HOLD_LIMIT_MS`, 2 000 ms) after the click. In the validation runs (H1 to H3 headless, HD
  headed) the click to `play()` took 413 to 2 058 ms on the shared page and 167 to 574 ms on
  the port page; one cold shared start in four (H1, 2 058 ms) fell back, by design, and the
  case accepted it; T90 passed on the warm page in every run, on both transports.)*
- **T91** ED1, ED2, ED3, RV3: an edit during play (the tone's volume, then a shorter clip)
  leaves `status` `playing` throughout, adds no `'start'` or `'jump'` anchor in about 150 ms
  around each edit and, over the whole run, no `'start'` anchor beyond the run's, keeps
  `framesMissing` 0, posts one more `plan` to the worker per edit, and the run ends at the new
  `duration`. *(As built, C13 `21c3f8a`.)* *(Reworked 2026-12-23, accepted by the user,
  Q5.68 (a), *K* K50: the anchors are compared strictly, `'start'` and `'jump'`, in a window of
  about 150 ms around each edit; over the whole run only the `'start'` anchors and
  `framesMissing` are checked, since Chrome on Windows posts extra `'jump'` anchors in pairs at
  random times, even before any edit.)* *(2026-12-23, remediation 1's A/B run N2, *K* K50:
  :564 shared failed once, a jump-anchor pair falling inside the window around the shorten
  edit; a known limit for the user to confirm at P (*I*), the window and the assertion
  unchanged.)*
- **T92** SB1, SB2, SB4, TR7: a scrub during play pauses the host, 30 steps add no anchor, and
  the scrub's end adds exactly one `'start'` anchor at `mixFrameAt` of its last time; the clock
  runs again; `framesMissing` 0.
- **T93** HR1, HR2, FE4, DG2: the hook's `failFeeder()` (the feeding worker terminated, then an
  `ErrorEvent` dispatched on it, as a crash would, since `Worker.terminate()` fires no event the
  host hears; as built, C13 `21c3f8a`): within two polls the store, read through the hook's
  `diagnostics()`, holds `playback:host-failed` with `feeder-failed`, a new host runs on the
  same transport, the run is `playing` again on `'audio'`, and the context is the same and not
  closed (HR4). *(2026-12-23, remediation 1, *K* K51 shape 1: the spec waits for `status`
  `playing` together with the clock on `'audio'`, since the clock reads `running` about 16 ms
  before the status flips at the next animation frame and HR2's interim `'system'` clock runs
  after `failFeeder()`; the assertion unchanged.)*
- **T94** FE2, FE3: a tone stored but not prepared: the session's `feed` diagnostic once, its
  job prepares it, the reopen reaches the controller's host, and after a seek to 0 no issue is
  held or reported again. The samples are **not** compared: the tap of `mix-preview.spec.ts`
  sits behind the Phase 4 checks' host only (PG7).
- **T95** DP1, PG1: the hook's `close()`: the context reads `'closed'`, the feeding worker is
  gone from `page.workers()`, and nothing is posted to the engine worker for 1 s after.

Once, on the shared page:

- **T96** RQ1, RQ2, RQ3, RQ8, RQ10, PG4: with a 100 ms render delay, 200 `scrubTo` in one
  `evaluate` post at most two renders during the burst, never two in flight (answers sorted
  first on ties by `event.timeStamp`), the last at the burst's last time; a capture made
  mid-burst through the page's `capture(t)` (the view's `renderAt` rejects while attached)
  gets its own answer, `frame-captured`, and no ID is posted twice. *(As built, C13
  `21c3f8a`.)*
- **T97** TR1, TR8, TR9: the last 3 s of the silent project (`arm('silent')`, a seek to
  `duration` − 3 s, a click on *Play movie*) play to `ended`, `t` = `duration`, no render
  posted at or past `duration`, nothing posted for 1 s after (`pause(1_000)`); *Play* again
  starts at 0. Then fixture `white-4x3` is chosen and *Play movie* clicked: the worker gets
  resize, `plan`, `render` in that order and the render is answered, which closes C10's
  reading of the re-attach after a canvas resize. *(Q5.40 (a); as built, C13 `21c3f8a`.)*
- **T98** DO1: a click on the page's *New document* button during play: `status` `paused`,
  `t` 0, the host paused, the new `plan` posted before one render at 0; waited for as
  `paused` and the last render post's `requestId` answered, since the render driver's
  `abandon()` on the port's detach leaves posted unequal to answered. *(Q5.47 (a), Q5.51 (a);
  as built, C13 `21c3f8a`.)*
- **T99** PG3, VS1: `document.hidden` redefined on the page and `visibilitychange` dispatched:
  `status` `paused` and the host paused. This proves the **wiring only**: Playwright cannot
  hide a page (headless pages are never hidden, and a second tab in front does not throttle a
  headless one), so what a real hidden tab does to frames, timers, the context, and the feeding
  worker is H2's.

And the last test, as in the other two specs: every group ran every case, with no page error or
console warning (the new-document case's expected `source-missing` worker warning filtered).
**17 tests** (6 × 2 + 4 + 1). *(2026-12-23, as built by C13, `21c3f8a`: 17 tests, 6 per
transport, 4 once, 1 final; 17 passed headless, 55.3 s, on the final run, and on runs 8 and 9
before it.)* *(2026-12-23, Q5.71 (a), as built by remediation 2, `24dc182`: **19 tests**
(7 × 2 + 4 + 1; the final check counts 7 cases per transport, the new `'cold'` among them, and
4 once); the browser total 313 listed, `media` 201, 2 skipped, 311 passing.)*

*(2026-12-23, from C13's stopped run at `9b6ec09`, *K* K49:* T93 and T94 read the store's
`diagnostics`, and T90 reads a state log, but nothing on the page exposes either: the hook has
`state()` only, `appSession` only `capabilities()`, and the page lists only plan and engine
diagnostics; host stats or the DOM instead would loosen the assertions, and polling `state()`
against `read()` at about 10 ms is weaker than a log when `playing` lasts under one interval.
This waited for **Q5.67**, answered 2026-12-23: (a), so C13 adds `diagnostics()` and
`stateLog()` to the hook and T90, T93, and T94 are asserted as planned. Without a hook change, and with every assertion unchanged in
meaning, the session's design for the rest: **T98** (DO1) clicks the page's *New document*
button (`recovery-panel.tsx`, a 16:9 demo project; answer `Last answer: New document: done`)
during play, on the same controller, since `arm()` replaces the controller; **T96** makes its
mid-burst capture through the page's `capture(t)`, since the view's `renderAt` rejects while
attached (the same request counter, answered `frame-captured`); **T97** uses `arm('silent')`,
`seek(duration − 3 s)`, and a click on *Play movie*, since no 3 s silent project exists, for the
same TR1, TR8, and TR9 observation; and **C10's open reading** (the re-attach after a canvas
resize), since every hook project and the demo project are 16:9: choose fixture `white-4x3`,
then click *Play movie*, and assert the worker's message order resize, `plan`, `render`, the
render answered.)*

*(2026-12-23, from C13's finishing runs, accepted by the user with Q5.68 (a); spec and hook
mistakes, no controller defect, `controller.ts` untouched:* **T91** reworked as its note says
(*K* K50); **T95 and T97** wait with `pause(1_000)`, not `pause(SECOND)` (a unit mistake:
`SECOND` is in microseconds); **T96** sorts the burst's answer events first on ties by
`event.timeStamp` (the spec's answer listener runs after the controller's, so a post made in
the answer's handler was logged before the answer, showing two renders in flight); **T98**
waits for `paused` and the last render post's `requestId` answered, since the render driver's
`abandon()` on the port's detach (the re-attach after the resize to 16:9) leaves posted unequal
to answered for good; the last test's console check filters the new-document case's expected
worker warning `media frame source {code: source-missing ...}`; and the hook's `failFeeder()`
(T93) terminates the feeding worker and then dispatches an `ErrorEvent` on it, as a crash
would, since the audio host notices only an `error` event or a `failed` message
(`mix-preview-host.ts`); `Worker.terminate()` fires neither. Hook-only.)*

**D8. Unchanged specs, run again.** `mix-preview.spec.ts` (11; PG7: the tone and crossfade
checks keep their own host); `playback.spec.ts` (7; PG5: the stepper's button keeps the label
its selector `^(Play|Pause)$` finds, so the controller's *Play* control needs a label of its own,
*F*'s to name, and the spec is unchanged); `engine-worker.spec.ts` and the golden specs (the
view's port and counter, PG4, change `engine-view.tsx`, not the worker); `jobs.spec.ts`,
`capabilities.spec.ts`, and the rest as they are.

**Browser totals.** 292 + 17 = **309 listed** (90 + 22 + 197), 2 skipped as now, so 307 pass.
*(Amended 2026-12-22, run 11a, K10: **309 plus C9's cases (at least 2)** listed under Q5.57 (a),
so at least 311 (90 + 22 + at least 199) and at least 309 passing; `media.spec.ts` and
`jobs.spec.ts` loop over the fixtures, how many cases each adds per fixture is not checked; C9's
report gives the numbers and C14's gate records them. If Q5.57 (b) or (c), 309.)*
*(2026-12-22, as built by C9, `38938cb`: one case per fixture in each spec, `media.spec.ts` 25
to 26 and `jobs.spec.ts` 52 to 53, so +2: 294 listed after C9 (90 + 22 + 182, from 292 at
`875c5c0`), and **311** with C13's 17 (90 + 22 + 199), 2 skipped, 309 passing. C9 ran the two
specs alone under `--project=media`: 78 passed, 1 skipped (the phone case).)*
*(2026-12-23, as built by C13, `21c3f8a`: `playwright test --list` 311 tests in 16 files (294
before); the `media` project 199 in 9 files: `media.spec.ts` 26, `decode.spec.ts` 34,
`playback.spec.ts` 7, `capabilities.spec.ts` 18, `jobs.spec.ts` 53, `prepared-audio.spec.ts`
16, `mix-preview.spec.ts` 11, `preview-clock.spec.ts` 17, `playback-controller.spec.ts` 17;
`chromium` 90 and `platform` 22 unchanged. Not yet run whole: C14's.)*
The gate's step 4 applies because the playground's playback, its engine view, and its audio
wiring change (*AGENTS.md*, *Definition of done*), though no file of `media`, `platform`, the
renderer, a preset, or the mixer does (PD2): the whole `pnpm test:golden`, headless, plus one
headed run (*Environment*'s command).

**What Chrome under Playwright cannot show.** Under `--mute-audio` nothing is heard, so neither
the offset heard nor the crossfade heard is a spec's (the sync offset stays Phase 4's measured
one); a headless page is never hidden (T99); headless runs on SwiftShader, so render timing,
the late count, and the lead are the hardware GPU's only in the headed run; a context resume
that outlasts the host's 1 s cannot be forced (D6); Electron's renderer and Android's WebView
are not Chrome (Q5.32 (a): Phase 6 stage 6.4, Phase 9 stage 9.5).

**Hand sessions.** Each is run by the **user**, on Windows in Google Chrome, on the dev server
(`cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev`), after the gate's
commit, with the speakers turned down first; the record is **the user's words alone**, quoted
in the stage's *Result*, with Chrome's version from `chrome://version` and the output device
named by the user. The hook's names are *F*'s and are checked against the code before the
session, as Phase 4's *Session U1's procedure* was.

- **H2, the hidden tab** (stage 5.2's hidden-tab criterion; VS1, VS2; CK10). About five minutes.
  1. Open the printed URL, let the session start, and open the sync pattern project through the
     hook's `arm`; click *Play movie*. Watch and listen 3 s. Record: each flash seen with its
     beep, yes or no. *(Amended 2026-12-22, run 11a, K11: was "click *Play*. Listen 3 s: the
     beeps are heard"; Q5.49 (a) has the sync pattern heard once through the controller, and
     *F* names the button *Play movie*.)*
  2. Switch to another tab for 10 s, then back. Record: whether the sound stopped when the tab
     was left, and whether it was silent while away (expected: stopped at once, VS1).
  3. Read `copy(JSON.stringify(await pg.playback.stats()))` (the name *F*'s) and paste it:
     `status` `paused`, `t` near the time the tab was left.
  4. Click *Play*: record whether picture and sound start together from that time.
  5. Repeat 1 to 4 minimising the window instead of switching tab, and once more covering it
     with another window without minimising (a covered window is not hidden in Chrome; record
     what is heard).
- **H3, the crossfade heard** (stage 5.2's criterion; Q5.49 (a): a second, distinct video
  fixture with sound, so the two sides differ). About five minutes.
  1. Open the crossfade project through the hook's `arm`; seek to 1 s before the transition;
     click *Play*. Record: whether the first video's sound fades out while the second's fades
     in, over about the transition's length, with no click, gap, or jump in level.
  2. Play it twice more, once from 3 s before. Record the same.
  3. During play, through the hook's `edit`, lower the second clip's volume: record whether
     the change is heard without a stop; then lengthen the transition: a gap of up to one fill
     may be heard (ED2, PL2, a known limit); record whether one is.

  *(2026-12-22, from C9's report, `38938cb`: the second video is **not distinct in picture**.
  `video-h264-aac-660hz` draws the same picture as `video-h264-aac` (the same ring colour per
  frame, the same four quadrants); only its sound differs, tones of 660 and 1 320 Hz against
  440 and 880 Hz (not measured). So H3's crossfade between the two videos differs in sound
  only. Making the picture differ needs a generator change beyond the accepted plan (Q5.57 (a)
  asked only for the tone): **Q5.64**, open, for the user.)* *(2026-12-23: the user answered
  Q5.64 (a): the sound-only difference is **accepted**. H3 is a listening check; "distinct" here
  reads "with a different sound"; no generator change. The picture's crossfade stays checked
  against computed pixels by the golden-frame specs.)*

**Mutation targets for the reviewer.** Each should fail at least one test above; a survivor is
reported, not explained away.

- RQ1: allow a post while one is in flight (T1, T10, T80). RQ2: post every request, or keep the
  first pending one instead of the latest (T8, T60). RQ3: post the pending request after an
  answer for the time just drawn (T9). RQ5: compare `≥` instead of `>` with the last post, or
  keep the floor across a restart (T4, T6). RQ6: use the mean, or 7 round trips (T2). RQ7:
  `≥ 45 000` instead of `>` (T3). RQ8: free the slot on a foreign ID (T11). RQ10: reuse an ID
  after a `frame-skipped` (T11, T80).
- SB2: `host.seek` per step (T56). SB4: seek twice, or not at all, at the end (T58). SB5: keep
  the remembered run after a document change (T59).
- TR2: a new promise per `play()` (T42). TR3: `clock.start` before `host.play`, or an `await`
  between them (T43). TR4: `clock.stop` without `host.pause` (T44). TR6: a second `host.play`
  on a seek (T47). TR7: skip the seek on a resume (T48). TR8: end on the display instant's
  reading, or post at `duration` (T7, T49). TR10: start a run for an empty movie (T50).
- CL2: `playing` when `host.play()` resolves (T51). CL3: stay `playing` on a hold (T52). CL5: a
  frame loop while paused (T53).
- AU1: create the context after an `await` (T54). AU2: keep a 44 100 Hz context (T24). AU3:
  `setPlan` after the clock, or not at all (T25). AU5: 2 retries, or 4; pause the run on a
  failure; restart on a success while holding (T27, T28, T29).
- HR1: close the context on a failure; skip terminating the feeder (T30, T34). HR3: no limit, or
  the limit off by one (T33). FE1: poll on a fixed interval while a `stats()` is held (T35).
  FE2: report each issue at every poll (T36). FE3: register the new host twice, or never remove
  the old (T37).
- RV2: compile on the store change (T14). RV3: send a copy, or send the same plan again (T15,
  T16). RV5: render before `plan` (T18). RV6: leave `t` past the new `duration` (T19).
- ED1: `host.seek` on an edit, or restart the clock (T61). ED3: end at the old `duration`
  (T63). DO1: keep `t` on New (T64). VS1: ignore `setHidden(true)` while `starting` (T66).
- EP3: keep the first port's listener (T69). EP4: post after the detach (T70). DG2: report a
  late frame (T73). DP1: close the host twice on a second `dispose` (T74). DP2: register a host
  made after `dispose` (T40). ER2: drop the run on a compile error (T20).
- *(Added 2026-12-22, run 11a.)* RQ2: drop a request for the time just answered after a new
  plan (T9, T19). AU3: start the waiting run after a pause during the creation, or at the `t`
  of `play()` rather than of the host's arrival (T25, T47). AU6: lift a lasting silence on a
  later `play()`, or keep AU5's silence, or not count AU6's host against HR3 (T100). RQ11: retry
  while playing, or keep the timeout after a command (T101). TR11: render at `duration` (T102).
  CL6: pause on a `'system'` clock, or not at all (T103). CL7: answer `getState()`'s `t` while a
  clock runs (T104). ER5: let an audio port's throw reject `play()`, or close the context
  (T39).
- *(Added 2026-12-23, Q5.72 (a), *K* K53.)* ER6: notify the listeners in the middle of a
  command, or let the outer command go on after a re-entrant `pause` (T105). TR12: keep the
  host counted as playing after a superseded `unsupported` (T106). EP3, EP4: keep the pending
  request across a detach (T107, R's D14). RV6: keep `ended` for a shorter plan (T108, R's
  F4). CL4: restart the run when the clock falls after `playing` (T109, R's P5). TR13: let
  `-0` through to the state (T110).
- *(Added 2026-12-23, Q5.73 (a), *K* K54.)* ER7, the deferral points of the background
  events: let the AU5 retire's, a host failure's, the poll's, or a recovery's notification go
  out before its work ends, or drop the `runEpoch` (or disposal) check after it, so that the
  work goes on to `beginSystem`, `beginCreation`, `clock.start`, `startFeeder`, or
  `createHost` after a listener's `pause` or `dispose` (T111 to T114). ER7, the plan feed's:
  notify `clearPlan`'s or `documentChanged`'s change before the frame's own checks (T115).
  RV7: notify a cleared or shorter plan's state before the clamp (T115, T116). ER6, the
  command deferral points: `dispose`, `pause`, `beginScrub`, or `endScrub` run outside
  `withinCommand` (R's partial batch at `03f0c2c`: E13, E15, E16, E17 survived; `play`'s,
  E14, killed): remediation 4 kills each with a test or reports it equivalent with its
  reason, and R re-check 2 re-runs them.
- *(2026-12-23, as built in remediation 4, `816f684`: the Coder's batch, 37 mutants, 35
  killed, 2 survivors, both equivalent.)*

  | Mutant | Result | Test or reason |
  |---|---|---|
  | E13 `dispose` outside `withinCommand` | killed | "a listener that calls dispose on the change a dispose makes" |
  | E14 `play` outside `withinCommand` | killed | the existing and the new listener cases |
  | E15 `pause` outside `withinCommand` | **survived, equivalent** | `pause` flushes nothing and its only state change is the last statement of `pauseRun` (`stopRun` and `settleAnswer` notify nothing): notifying at once or at the command's end is the same moment; inside a listener, a `work`, or another command it is deferred anyway |
  | E16 `beginScrub` outside `withinCommand` | killed (test added) | "a listener that seeks on the plan a beginScrub flushes": its `feed.flush()` notifies the plan change, and outside `withinCommand` a listener's `seek` ran before the scrub began |
  | E17 `endScrub` outside `withinCommand` | killed | "a listener that pauses on the change an endScrub makes" |
  | `setHidden` outside `withinCommand` | **survived, equivalent** | `pauseRun` is reached only while running; `scrubResume` is true only while scrubbing, and a run never exists while scrubbing, so `scrubResume` is already false at `pauseRun` whatever a listener does |
  | A6 the retire begins the system run before the silence is told | killed (test added) | `audio-preview.test.ts`, "tells the silence before the run restarts on the system clock" (harness field `notifiedKinds` equals `['soundChanged', 'runStarted']`; at the controller level the order is not observable, `status` already `starting`) |
  | F4 the draw clamp removed; F8 the stopped-playhead redraw removed; the other F mutants (8 in all, re-run after the lint fix) | killed | T115, T116, and the plan-feed `it.each` cases |
  | E10, E11, and the batch's other mutants | killed | `C:/tmp/c52-rem4/mut-results.txt` (script `mut2.mjs`) |

  The earlier pinned findings T105 to T110 (24 cases) pass; R's `zz-d.test.ts` (5) and
  `findings.test.ts` (3), copied in and removed, passed 8 of 8; the 16 new tests fail
  against `03f0c2c`'s sources.

**Mapping.** Every rule of *C* to a test or a check.

| Rules | Tests or check |
|---|---|
| RQ1 | T1, T10, T60, T80, T96, D6 (at most one in flight) |
| RQ2, RQ3 | T8, T9, T19 (RQ2 after a new plan), T60, T96 |
| RQ4 | T1, T12 |
| RQ5 | T4, T5, T6, T80, D6 (no post behind the clock) |
| RQ6 | T2 |
| RQ7 | T3, T6, D6 (late frames) |
| RQ8 | T5, T11, T96 |
| RQ9 | T4 |
| RQ10 | T11, T80, T96 |
| RQ11 | T101 *(added 2026-12-22, run 11a)* |
| SB1 | T55, T92 |
| SB2 | T56, T60, T92 |
| SB3 | T57 |
| SB4 | T58, T92 |
| SB5 | T59 |
| TR1 | T6, T41, T97 |
| TR2 | T42 |
| TR3 | T25, T43 |
| TR4 | T44, T45, D6 (the pause) |
| TR5 | T46 |
| TR6 | T47, D6 (the seek) |
| TR7 | T48, T92, D6 (the resume) |
| TR8, TR9 | T7, T49, T97 |
| TR10 | T50 |
| TR11 | T102, T19 *(added 2026-12-22, run 11a)* |
| TR12 | T106 *(added 2026-12-23)* |
| TR13 | T110 *(added 2026-12-23)* |
| CL1 | T22, T90, D6 (no audio, both modes; Q5.56 (a)) |
| CL2 | T51, T80, T90 |
| CL3 | T52, D6 (the seek's hold) |
| CL4 | T23, T109, D6 (the fallback) |
| CL5 | T53 |
| CL6 | T103 *(added 2026-12-22, run 11a)* |
| CL7 | T104, D6 (the hook's `read()`, Q5.63 (a)) *(added 2026-12-22, run 11a)* |
| AU1 | T50, T54, T90 |
| AU2 | T24 |
| AU3 | T25, T47, T90 |
| AU4 | T26 |
| AU5 | T27, T28, T29, T80; in Chrome an annotation only (D6) |
| AU6 | T26, T100 *(added 2026-12-22, run 11a)* |
| HR1, HR2 | T30, T31, T32, T93 |
| HR3 | T33, T100 |
| HR4 | T34, T93 |
| FE1 | T35 |
| FE2, FE3 | T36, T37, T83, T94 |
| FE4 | T30, T93 |
| RV1 | T13 |
| RV2 | T14 |
| RV3 | T15, T16, T91 |
| RV4 | T17 |
| RV5 | T18 |
| RV6 | T19, T108 |
| RV7 | T115, T116; every listener of T111 to T114 *(added 2026-12-23)* |
| ED1 | T61, T91 |
| ED2 | T62, T91; the gap heard: H3 |
| ED3 | T63, T91 |
| ED4 | T61 |
| ED5 | T80, T81 |
| DO1 | T64, T98 |
| DO2 | T65 |
| VS1 | T66, T99; a real hidden tab: H2 |
| VS2 | T66 |
| EP1 | T67 |
| EP2 | T80 (T68) |
| EP3 | T69, T107 |
| EP4 | T70, T107 |
| DG1, DG3 | T72 |
| DG2 | T24, T26, T27, T30, T33, T93 |
| DG4 | T3, T21, T73 |
| DP1 | T74, T80, T95 |
| DP2 | T40, T75 |
| DP3 | T76 |
| DP4 | T77 |
| ER1 | T46, T78 |
| ER2 | T20 |
| ER3 | T79 |
| ER4 | T38 |
| ER5 | T39, T71 *(added 2026-12-22, run 11a)* |
| ER6 | T105 *(added 2026-12-23)* |
| ER7 | T111, T112, T113, T114, T115 *(added 2026-12-23)* |
| PD1 | T82 (the globals; see *K*'s K7); `pnpm lint`'s `moviemaker/package-boundary` row for `app-state`, unchanged (the imports) |
| PD2 | **no test**: a file left unchanged is not observable by a test; the reviewer checks `git --no-pager diff --stat` of the stage against *G*'s file list (under Q5.57 (a), C9's three `media` fixture files the one exception) |
| PG1 | T89, T95 |
| PG2 | T90; D6's click |
| PG3 | T89, T99 |
| PG4 | T89, T96 |
| PG5 | T88; `playback.spec.ts` unchanged and passing (D8) |
| PG6 | D6 |
| PG7 | `mix-preview.spec.ts` unchanged and passing (D8) |

Q5.55's tests are T39 and T71 (ER5 since run 11a). *(Added 2026-12-22, run 11a: 89 rules,
each mapped above; test items T1 to T104; about 9 995 unit tests in 129 files; 309 plus C9's
cases browser tests listed.)* *(Added 2026-12-23, Q5.72 (a), *K* K53: 92 rules, each mapped
above (TR12, TR13, and ER6 new); test items T1 to T110; unit tests about 10 071 + 14 = about
10 085 in 130 files after remediation 3, an estimate; browser unchanged, 313 listed.)*
*(2026-12-23, as built: 10 089 in 130 files at `03f0c2c`, +18.)* *(Added 2026-12-23,
Q5.73 (a), *K* K54: 94 rules, each mapped above (ER7 and RV7 new); test items T1 to T116;
unit tests about 10 089 + 7 = about 10 096 in 130 files after remediation 4, an estimate;
browser unchanged, 313 listed.)* *(2026-12-23, as built: 10 111 in 130 files at `816f684`,
+22.)* Stage 5.2's criteria not carried by a rule (*C*'s list): the
hidden tab is H2; the crossfade heard is H3; the Electron and WebView gesture check is not this
stage's under Q5.32 (a); G28's effect on the frame source is not watched (one request at a time,
RQ1, is what bounds it).

**Who runs the gate.** As in 5.1: each session's sole implementer runs `pnpm typecheck`,
`pnpm lint`, `pnpm format:check`, and `pnpm test` over its own change; one verification session
(*F*'s last) runs the whole gate once over the integrated change, `pnpm test:golden` included
(headless, plus one headed run), each reported with its command and output. No other session
runs `pnpm test:golden`. H2 and H3 follow the gate, run by the user.

##### E. Lint and registration (LR; accepted 2026-12-22)

Checked by reading the files at `23b7c91` (2026-12-22): `eslint.config.js` (`entryPoints`,
`allowedImports`, `entryIsolation`, `packageTestImports`, `packageTestEntryPoints`, `apps`, and
the blocks `dependencyRules` builds from them), `tools/lint/package-boundary.test.ts`,
`tools/lint/workspace-configuration.test.ts`, `tools/lint/eslint-config-files.test.ts`,
`vitest.config.ts`, the root `tsconfig.json` and `tsconfig.base.json`, `app-state`'s and the
playground's `package.json` and tsconfigs, and the three Playwright configurations. **Lint and
typecheck were not run** (a documentation-only run); each verdict below is read from the rules,
and the first session that adds a file runs `pnpm lint` and `pnpm typecheck` over it (*D*'s
*Who runs the gate*). Written under the recommended answers of Q5.27 to Q5.29 (all (a)), Q5.31
(b), Q5.50 (a), Q5.51 (a), Q5.55 (a), and Q5.56 (a); a row says what another answer changes.

**What the rules are, as read.** A package's file may import its own entry points, the
specifiers of its `allowedImports` row, and relative paths that stay inside `src/` (a file under
`src/`) or inside the package; its `*.test.*` files may also import `packageTestImports`
(`vitest`) and its `packageTestEntryPoints` row (`app-state`: `@moviemaker/platform/testing`);
no `node:*` specifier is allowed in a package, tests included. `app-state` has one entry point
and no `entryIsolation` row, so a relative import between its folders is not an entry-point
crossing. An app's file may import every entry point of every package (`everyEntryPoint`) plus
its group's third-party list: the playground's `source` group (every TypeScript file no later
group claims) `react`, `react-dom/client`, `mediabunny`; its `unitTest` group (any
`**/*.test.*`, which replaces `source`'s list, so a unit test may not import `react` or
`mediabunny`) `vitest`; its `specs.media` group (`tests/media/**`) `@playwright/test`,
`node:fs`, `node:path`. No rule restricts globals: `eslint.config.js` has no
`no-restricted-globals` or similar, and `app-state` compiles with `tsconfig.base.json`'s
`lib: ["ES2023", "DOM", "DOM.Iterable"]` (only `core` narrows it to `ES2023`), so neither
`pnpm lint` nor `pnpm typecheck` stops a DOM global in `app-state`'s source; T82 alone does (a
fact for *K*: *C*'s PD1 says "enforced by `pnpm lint`", true of its imports only).

**Each new or changed file of *B* and *D*, against those rules.**

| File | Imports *B*/*D* imply | Lint verdict (read, not run) |
|---|---|---|
| `packages/app-state/src/playback/controller.ts` (new) | `@moviemaker/core` (`createCompiler`, types), `@moviemaker/engine` (types `HostMessage`, `WorkerMessage`), `@moviemaker/engine/catalog` (`isKnownPreset`), `@moviemaker/audio` (`createMixPreviewHost`, `createPreviewClock`, `mixFrameAt`, `MIX_SAMPLE_RATE`, types), `../session/session`, `../store/…`, `./render-driver`, `./audio-preview`, `./plan-feed` | passes: every specifier is in `allowedImports['app-state']` or a path inside `src/`; `createPlaybackControllerWith` is an export of the module, not of the root, which no rule inspects (the `index.test.ts` export list, T84, is what keeps it out of the root) |
| `…/playback/render-driver.ts`, `audio-preview.ts`, `plan-feed.ts` (new) | subsets of the above (`audio-preview.ts`: `audio`'s root; `plan-feed.ts`: `core`'s root, `engine/catalog`) | passes, as above |
| `packages/app-state/src/index.ts` (changed) | `./playback/controller` and the other three, re-exports | passes |
| `packages/app-state/src/store/state.ts`, `store/store.ts`, `document/controller.ts` (changed: Q5.45 (a)'s `'playback'` kind, Q5.51 (a)'s `opened`) | no new specifier | passes |
| `…/playback/*.test.ts` (four new), `index.test.ts`, `store/store.test.ts`, `document/controller.test.ts` (changed) | `vitest`, `../index`, the modules beside them, `../store/store`, `../session/session`; `@moviemaker/platform/testing` (`createFakePlatform`) where a real session is built; `@moviemaker/core`, `@moviemaker/audio` types (`PreviewClockContext`, `MixPreviewStats`) | passes: `vitest` and `platform/testing` are the `app-state` test rows; **no `node:*`** may be imported (none is planned: the fakes need no file, timer, or path API) |
| `apps/playground/src/sync-play.ts`, `sync-check.ts`, `mix-preview-check.ts`, `app.tsx`, `engine-view.tsx`, `app-session.ts`, the renamed `play.ts` and `decode-benchmark-play.ts` (changed; the stepper's new name is *F*'s), the wiring module *F* names (new) | `@moviemaker/app-state` and the other entry points, `react`, relative paths, `./mix.worklet.ts?worker&url` (already in `mix-preview-check.ts`; typed by `worker-url.d.ts`) | passes: the `source` group; a removed module (`sync-check.ts`, if *F* removes it) is named by no lint table, Vitest project, or Playwright configuration |
| `apps/playground/src/sync-play.test.ts`, `play.test.ts` renamed, the wiring test (T89, new) | `vitest`, `@moviemaker/app-state`, `@moviemaker/audio` types, relative paths | passes: the `unitTest` group; it may **not** import `react` or `react-dom/client`, so the T89 module must be testable without importing them (a constraint on *F*'s module, not a lint change) |
| `apps/playground/tests/media/playback-controller.spec.ts` (new), `preview-clock.spec.ts` (changed) | `@playwright/test`, the folder's own helpers by relative path, at most `node:fs` and `node:path` | passes: the `specs.media` group; any other `node:*` (e.g. `node:url`) is refused and is a question, not an edit |

**Registration files, under the recommended answers.**

| File | Change | What | Approved by |
|---|---|---|---|
| `eslint.config.js` | none | `entryPoints['app-state']` stays `['@moviemaker/app-state']`; `allowedImports['app-state']` already lists `core`, `engine`, `engine/catalog`, `audio`, `media`, the `platform` root, every specifier *B* needs (`media` and `platform` unused by the controller, PD1); `packageTestEntryPoints['app-state']` stays `['@moviemaker/platform/testing']`; no `entryIsolation` row for `app-state` (one entry point; the seam is kept out of the root by T84, not by a row); `apps.playground` unchanged (`source`, `unitTest`, `specs.media`) | Q5.29 (a) |
| `tools/lint/package-boundary.test.ts` | none | its `allowed` table (`'app-state': ['core', 'engine', 'engine/catalog', 'audio', 'media', 'platform']`) and `testOnly` list still match; its `packages/app-state/src/x.ts` and `nested/x.ts` cases cover `src/playback/`; no case added or removed | Q5.29 (a) |
| `tools/lint/workspace-configuration.test.ts` | none | `app-state`'s `exports` stays `{ ".": "./src/index.ts" }`, equal to its `entryPoints` row; its declared dependencies stay the five its row allows; the playground already declares `@moviemaker/app-state` (5.1's LR2, done in C9); no tsconfig is added, so the test listing every tsconfig is unchanged | Q5.29 (a) |
| `tools/lint/eslint-config-files.test.ts` | none | no `eslint.config.*` and no generated folder added | — |
| `vitest.config.ts` | none | the `app-state` and `playground` Node projects include `src/**/*.test.{ts,tsx}`, which takes `src/playback/*.test.ts` and the wiring test | Q5.29 (a) |
| root `tsconfig.json`, `tsconfig.base.json` | none | both projects of `app-state` and the playground's three are referenced; the base `lib` has `DOM`, so `AudioContext`, `Worker`, `requestAnimationFrame`, and `performance` type-check in `app-state` | Q5.29 (a) |
| `packages/app-state/package.json` | none | `dependencies` already declare `audio`, `core`, `engine` (and `media`, `platform`); `exports` unchanged (B1, Q5.6 (d)) | Q5.28 (a), Q5.29 (a) |
| `packages/app-state/tsconfig.json`, `tsconfig.test.json` | none | references `../audio`, `../core`, `../engine` already; the test config's `types: ["node"]` with the base's DOM serves the Node tests (as 5.1's `session.test.ts`) | Q5.29 (a) |
| `apps/playground/package.json`, `tsconfig.json`, `tsconfig.test.json`, `tsconfig.node.json` | none | `@moviemaker/app-state` declared and referenced since 5.1's C9 (`d468345`); `tsconfig.test.json` includes `tests/**/*.ts`, so the new spec type-checks | Q5.29 (a) |
| `pnpm-lock.yaml`, `pnpm-workspace.yaml` | none | no dependency added; `allowBuilds` stays empty | Q5.28 (a) |
| `apps/playground/playwright.config.ts` | none | the `media` project (`testDir: './tests/media'`, `testIgnore` only `generate.spec.ts` and `decode-benchmark.spec.ts`) picks up `playback-controller.spec.ts`; the fixtures and benchmark configurations select by `testMatch`, so they do not | Q5.29 (a) |
| `apps/playground/playwright.fixtures.config.ts`, `playwright.benchmark.config.ts`, `vite.config.ts`, CI | none | the worklet and feeding worker are already bundled (`?worker&url`, `new URL(…, import.meta.url)`); COOP and COEP unchanged; the benchmark keeps the renamed stepper (Q5.48 (a)), an import path change inside `src/` only | Q5.48 (a), Q5.29 (a) |
| `packages/audio/**`, `engine/**`, `media/**`, `platform/**`, `core/**`, `ui-kit/**` | none | PD2. *(Amended 2026-12-22, run 11b, K8: under **Q5.57 (a)** the one exception is C9's three files in `packages/media/src/fixtures/`: the generated `video-h264-aac-660hz.fixture.ts` and `index.ts`, and `fixtures.test.ts`'s `EXPECTED_NAMES`; test material, no source file of `media` and no registration row; if Q5.57 (b) or (c), no exception.)* | Q5.28 (a), Q5.29 (a), Q5.57 (a) |

**Rules.**

- **LR1 No registration change.** Under Q5.28 (a) and Q5.29 (a) the stage changes no row of the
  table above. A session that finds it needs one (a refused specifier, a missing reference, a
  new `node:*` in a spec) stops and reports the file, the row, and the refusal; it does not
  edit a lint table, a manifest, a tsconfig, or the lockfile (AGENTS.md *What to ask before
  doing*; PD2).
- **LR2 Imports within the rows.** Each new file imports only what its row of the first table
  lists; in particular `@moviemaker/engine`'s root is imported **type-only** (`HostMessage`,
  `WorkerMessage`): its one value export, `startEngineWorker`, belongs to the worker, and the
  controller never needs it. The first session that adds a file runs `pnpm lint` and
  `pnpm typecheck` on it and reports both.
- **LR3 Test imports.** `app-state`'s tests import `vitest`, `@moviemaker/platform/testing`,
  workspace roots, and relative paths, never `node:*`; the playground's unit tests import
  `vitest` and workspace roots, never `react` or `react-dom/client`, so the module T89 tests
  imports neither (*F* places the React parts elsewhere).
- **LR4 The seam stays internal.** `createPlaybackControllerWith` and the three modules'
  factories are exported from their modules and not from `index.ts`; no lint rule sees this,
  T84 does. An `entryIsolation` row or a second entry point for them is not added (a lint and
  `exports` change, Q5.6 (d)).
- **LR5 DOM globals.** PD1's "no DOM global" is enforced by T82 and by review only (see *What
  the rules are*); no `no-restricted-globals` row is added (a lint change, LR1).
- **LR6 The lint tests' counts.** `tools/lint/`'s three files gain and lose no case; the
  `lint-rules` project's count is unchanged by this stage.
- **LR7 Counts in the documents.** The unit and browser counts (*D*: about 9 960 in 129 files;
  309 browser tests, 90 + 22 + 197) and the `media` project's spec list in AGENTS.md *Definition
  of done* step 4 (adding `playback-controller.spec.ts`) are documentation, updated by the
  Planner from the gate's report, not registration (*G*, *K*). *(Amended 2026-12-22, run 11b:
  *D* now estimates about 9 995 in 129 files, and 309 plus C9's cases (at least 2), so at
  least 311 browser tests, 90 + 22 + at least 199.)*

**Typecheck and lint risks** (for the sessions; none needs a row change):

- **R1** `app-state`'s source imports `audio`'s root and `engine/catalog` **as values** for the
  first time (5.1's source imports `audio`'s types only, and `engine` not at all). Both are
  declared and referenced, and both roots are already evaluated in Node by their own
  `index.test.ts`, so the Node tests can load them.
- **R2** *B2*'s `createContext(): AudioContext` and `PlaybackFeeder = Pick<Worker, …>` are DOM
  types in `app-state`'s public declarations: every consumer (the apps, `ui-kit`) has the DOM
  library; `core` does not import `app-state`. The Node fakes satisfy them with casts
  (`as unknown as AudioContext`) or narrowed objects; typescript-eslint's `recommended` set,
  the one configured, does not refuse a double cast.
- **R3** *B2*'s `PlaybackScheduler.setTimeout` answers `unknown`, so both the DOM's `number` and
  Node's `Timeout` fit under `tsconfig.test.json`'s `types: ["node"]`.
- **R4** *B2* gives the scheduler defaults from the page (`performance.now`,
  `requestAnimationFrame`), which read DOM globals inside `app-state`, against PD1 and T82's
  "reads none": type-check and lint accept either reading, so the conflict is *K*'s (the
  defaults in the app, or PD1 amended to "only when no scheduler is passed").
  *(Closed 2026-12-22, run 11b, K7: *B2*'s `scheduler` is required and has no default, so
  `app-state` reads no DOM global and PD1 holds with no exception; T82 checks it.)*
- **R5** A playground module that imports `./mix.worklet.ts?worker&url` is not known to load
  in Vitest's Node project (no playground unit test imports one today; not checked), so the T89
  module takes the worklet URL as a parameter rather than importing it (*F*).

**Under other answers.** *If Q5.27 (b)*: the files move to `apps/playground/src/`, the
`source` and `unitTest` groups take them, `app-state` gains no file, and still no row changes.
*If Q5.27 (c)*: a new package needs an `entryPoints`, `allowedImports`, and
`packageTestEntryPoints` row, the `packages` list of `vitest.config.ts`, two references in the
root `tsconfig.json`, its own `package.json`, `tsconfig.json`, and `tsconfig.test.json`, the
playground's dependency and reference, a lockfile importer, the `allowed` and `testOnly`
tables and package lists of `package-boundary.test.ts` (which fail until then, with
`workspace-configuration.test.ts`), and architecture §4: all the user's (Q5.29 (b)). *If
Q5.28 (b)* (a third-party package): its name in `allowedImports['app-state']`, the manifest,
the lockfile, the ADR-0006 licence check, and `allowBuilds` if it has a build script. *If
Q5.31 (a)* or *Q5.50 (b)*, *Q5.51 (b)*, *Q5.55 (b)*, *Q5.56 (b)*: no row changes. No new
question comes from this part.

##### F. Sessions (accepted 2026-12-22)

Written under the recommended answers, as *B* to *E* are, from their file lists and counts and
from stage 5.1's sessions and its lessons (§7: small steps, one session per Coder run, sessions
one after another, a finisher after an empty end). One question is new from writing this part,
**Q5.57** (the second video fixture that H3 needs; §5), open. **No session starts before the
user accepts the plan** (*B* as written or amended, and the answers to Q5.27 to Q5.63, as
amended 2026-12-22, run 11b; was Q5.57); each
row also names the questions whose answers it needs.

As in stage 5.1: one local commit per session (`Phase 5 stage 5.2 Cn: …`), never pushed by a
session (the user pushes on request only, as an explicit step); no rule tags in code comments;
every command from `/c/git/easy-movie-maker` in Git Bash, `git --no-pager` always. **Each
session's checks** are `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and the unit tests
of its own project (`pnpm exec vitest run --project app-state` or `--project playground`, or
`--project media` for C9), each reported with what it printed; `pnpm test` whole is run by the
session that changes a count another project asserts (none is planned) and by C14. A session
whose row names a spec may run that spec alone (`pnpm --filter @moviemaker/playground exec
playwright test --project media <spec>`) as a **smoke run, not the gate**; `pnpm test:golden`
runs only in **C14**. `tsc -b` can report up to date after a type-only change: a session that
changed only types runs `pnpm exec tsc -b --force` (§7, *Traps*). `pnpm format` before the
commit (CRLF from the edit tools).

**Commit-pending protocol.** Each session keeps its notes in `C:/tmp/c52-cN-notes.md` (Git Bash
`/c/tmp/c52-cN-notes.md`), written as it goes: the files changed so far, the tests added and
their count, the checks run with what they printed, and a last line `Committed: <hash>` or
`Not committed: <what is missing>`. A run that ends without a report is followed by the Scout's
check (`git status`, `git log`, the row's files, the notes) and a **finisher** run that completes
the row from the notes, never by starting it again. Commits are counted with `git rev-list
--count`, never by hand. A session that finds it needs a file outside its row, a registration
change (*E*, LR1), or a rule that cannot hold as written stops, commits what holds, and reports
the file and the reason.

**Order (proposed 2026-12-22).** Run one after another, never two Coder runs at once (§7:
parallel agents share a terminal and `node_modules`); only docs-only Planner work may run
beside a Coder run that starts no browser.

- **The `app-state` chain**, in this order: **C1 first** (the changes to 5.1's accepted *B1*,
  which every later session compiles against), then C2, C3, C4, C5, C6, C7. C2 and C3 need no
  file of C1's, but run after it so that each session starts from a tree whose checks pass.
- **The playground chain**: C8 (the stepper's rename) and C9 (the fixture) depend on no
  `app-state` session and may run at any point before C10, one at a time; then C10 (after C7),
  C11, C12, C13.
- **Then** C14 (the gate), R (the Reviewer), H2 and H3 (the user), and P (the Planner).
- **Free to start once the plan is accepted:** C1 (Q5.45, Q5.51), C8 (Q5.48), and C9 (Q5.49,
  Q5.57). Every other session waits for the session before it in its chain.

```mermaid
flowchart LR
  C1[C1 5.1 types] --> C2[C2 render driver] --> C3[C3 plan feed] --> C4[C4 audio start] --> C5[C5 audio recovery] --> C6[C6 controller commands] --> C7[C7 controller port, dispose, walk]
  C8[C8 stepper renamed] --> C10
  C9[C9 second video fixture] --> C11
  C7 --> C10[C10 playground wiring] --> C11[C11 playback hook] --> C12[C12 preview-clock spec, sync check removed] --> C13[C13 playback-controller spec]
  C13 --> C14[C14 gate] --> R[R review] --> H[H2, H3 by the user] --> P[P Planner's record]
```

The arrows inside the `app-state` chain are the run order; the real dependencies are fewer:
C4 needs C1's `'playback'` kind; C6 needs C1's `opened` and the modules of C2 to C5; C7 needs C6;
C10 needs C7's root exports and C8's renamed stepper (both in `app.tsx`); C11 needs C10's
controller and C9's fixture (the crossfade project); C12 needs C11's hook; C13 needs C11 and
C12 (`sync-check.ts` gone).

**The sessions.** *Rules* are the rules of *C* the session implements (each rule has exactly
one owner, below); *Tests* are *D*'s items it writes (each in exactly one session). The counts
are *D*'s estimates. *Needs* lists the earlier session and the questions whose answers the row
is written under; every row also needs *B* accepted and Q5.27 to Q5.30 answered. *(Amended
2026-12-22, run 11b: run 11a's six rules and T100 to T104 placed, C4 to C7 and C11 to C14
amended, and the tables below recounted from *C*'s 89 tags and *D*'s T1 to T104. The new
rules wait for their questions: ER5 for Q5.55 (a) (C4, C7), AU6 for Q5.61 (b) (C5), TR11 for
Q5.59 (a), CL6 for Q5.62 (b), CL7 for Q5.63 (a) (C6), RQ11 for Q5.60 (b) (C7); under another
answer the rule and its T item drop, as *C* and *D* say.)*

| Session | Goal | Files (create or change) | Rules; tests | Checks | Needs |
|---|---|---|---|---|---|
| C1 *(Done: `47893da`, 2026-12-22, local; 5 new tests, `pnpm test` 9 788 in 124 files; the counter starts at 1, *B8*'s note; `controller.ts` unchanged)* | **The changes to 5.1's accepted *B1*, first.** *(2026-12-22, proposed with *B8*; beyond 5.1's accepted *B*, applied only once the user accepts them with this *B*.)* `DiagnosticKind` gains `'playback'` (Q5.45 (a)); `OpenDocument` gains `readonly opened: number`, set by the store each time a document is set with a project (New, Open, a restore), counting up per store, so per session, and kept by every edit, gesture, undo, redo, and Save (Q5.51 (a)) | `packages/app-state/src/store/state.ts` (both types), `store/store.ts` (the counter in `setDocument`; every `OpenDocument` it builds carries it), `store/store.test.ts` (T85), `document/controller.test.ts` (T86); *(2026-12-22, as built: also `src/index.test.ts`, the `DiagnosticKind` union assertion, and `store/selectors.test.ts`, one `OpenDocument` literal, both forced by the type change, no assertion loosened)*; `document/controller.ts` only if a refused or cancelled New or Open would otherwise move the counter (read at `23b7c91`: the controller calls `store.setDocument` only on success, so it is expected unchanged; the session reports which) | none of *C*'s (the two changes are *B8*'s); T85, T86 (about 5 tests) | the four; `--project app-state`; `pnpm exec tsc -b --force` (a type change); `index.ts` and `index.test.ts` unchanged (no new name) *(as built: `index.ts` unchanged; `index.test.ts`'s union assertion gained `'playback'`)* | *B8* accepted; Q5.45 (a), Q5.51 (a) |
| C2 *(Done: `bfe8036`, 2026-12-22, local; `render-driver.ts` and `render-driver.test.ts` only, 43 tests (T1 to T12: 27 copied from `sync-play.test.ts`, assertions unchanged, checked by `C:/tmp/c52-c2-diff.mjs`; 16 new against the plan's 11); exports in the module `createRenderDriver` (`createSyncDriver`'s port, with `request(t)`, `planPosted()`, `abandon()`), `createRenderSender` (IDs from `nextRequestId()`, answers with other IDs ignored), `PLAYBACK_LATE_AFTER_US`, `PlaybackCounters` (with `replaced`), `playbackStartTime`, not from the root (C6); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 831 in 125 files (+43), no timeouts. The session's own choices, none changing *B*: (1) an internal `RenderObserver` (optional `clockRead`, `frameAnswered`) keeps T6's copied flash assertion, the flash log staying in the playground; (2) a second playground flash-log case reads `driver.flashes()`, for C12 (T87's note); (3) `restart(clock)` drops the unused `from`; (4) two clock reads per posted frame, T12 asserting the one at `now + lead` (T12's note); (5) lateness judged for every posted frame, holding included, wider than RQ7's wording (RQ7's note, for the user); (6) T3's "nothing reported" half goes with T21 (T3's note); (7) ER5's engine-port throw left to C7, which calls `abandon()` (ER5's note); (8) RQ11's retry reads the answer message in the controller (RQ11's note))* | The render path alone (*B7*): one render in flight, the single pending request replaced by a later one, the lead, late frames, the floor of a run, the counters; `PlaybackCounters` and `PLAYBACK_LATE_AFTER_US` defined here. Ported from the playground's `createSyncDriver` (`sync-play.ts` at `23b7c91`), its 27 tests copied with their assertions unchanged (the playground's copies leave in C12) | new `packages/app-state/src/playback/render-driver.ts`, `render-driver.test.ts` | RQ1 to RQ10; T1 to T12 (about 38 tests: 27 copied, 11 new; *about 39 since run 11b*, T9's third case) | the four; `--project app-state`; the copied tests' titles and assertions diffed against `sync-play.test.ts` and the diff reported (none weakened) | C1 (order only); Q5.35 (a), Q5.39 (d), Q5.40 (a), Q5.50 (a) |
| C3 *(Done: `622ccdf`, 2026-12-22, local; `plan-feed.ts` and `plan-feed.test.ts` only, 24 tests (T13 to T21 account for 17: T13 1, T14 3, T15 1, T16 2, T17 2, T18 2, T19 4, T20 1, T21 1; 7 more: a new plan while `starting` or `playing` sent but not drawn (ED1), T19's render in flight from the old plan, the first plan of an opened document, `flush()` cancelling the pending frame, DO1's order, DO2's close); 19 hand mutants, all killed; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 855 in 126 files (+24). Internal additions, not in the root, none changing *B*: `PlanFeedScheduler`, `PlanFeedTarget`, `PlanFeed` (*B5*'s note). The session's readings, for the user to see: `flush()` public and idempotent, called by C6 at each run frame and before a run's first `host.seek` (RV5); a document change noticed at the frame; RV6 read literally (RV6's note; **confirmed by the user 2026-12-23**, Q5.72, *K* K53); TR11's mapping left to C6's `draw` hook (TR11's note); ER2's rethrow (ER2's note))* | The store's revisions to plans (*B5*): one subscription, a store change marked and compiled at the next frame with one compiler (`createCompiler` with `isKnownPreset` from `@moviemaker/engine/catalog`, `'preview'` mode), a plan sent once, the paused redraw, a throwing compile | new `packages/app-state/src/playback/plan-feed.ts`, `plan-feed.test.ts` | RV1 to RV6, ER2; T13 to T21 (about 16; *about 17 since run 11b*, T19's fourth case) | the four; `--project app-state`; the first value import of `engine/catalog` in `app-state`'s source (*E*, R1) reported with lint's and typecheck's output | C2 (order only); Q5.38 (b), Q5.39 (d), Q5.45 (a) |
| C4 *(Done: `24a59ef`, 2026-12-22, local; `audio-preview.ts` and `audio-preview.test.ts` only, 36 tests (T22 to T29, T38, T39 in 25; 11 more: an AU3 seek, the host's creation options, the reopen target, no second creation, the sound off until success, AU5 no host after the retries are spent, two stop-pairing cases, a rejected host creation, three `dispose`-inside-an-await cases; AU1's gesture covered by one of them); 20 hand mutants, 18 killed, 2 survivors equivalent or testable only once C5 replaces hosts (`soundNow`'s `played` check, `playHost`'s `host !== openHost` guard); the Coder's checks exit 0, `pnpm test` 9 891 in 127 files (+36). `PlaybackFeeder`, `PlaybackAudioPorts`, `PlaybackSilence`, `PlaybackSound`, and `PLAYBACK_MAX_PLAY_RETRIES` defined in `audio-preview.ts`, C6 re-exporting them (*B1*'s and *B3*'s notes); internal `createAudioPreview`, `AudioPreview`, `AudioPreviewTarget` (*B6*'s note). The session's readings, for the user to see, provisional where C5 takes over: a host failure other than `unsupported` a lasting `host-failed` (HR1's note); AU5's silence until `dispose` (AU5's note); `sound` `on` only at the first ok `play()` (*B3*'s note); T26's `module-failed` half untested (T26's note); a context closed other than by AU2 or `dispose` has no rule (*K* K46, for C6))* | The audio's start (*B6*, first half): the context's sample rate, the feeder and host made through the internals seam, `setPlan`, the clock chosen (`'audio'` or `'system'`), a run's audio half (`seek`, `play`, `clock.start` with `Number.MAX_SAFE_INTEGER`), G16's retries; `PLAYBACK_MAX_PLAY_RETRIES` here | new `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | CL1, CL4, AU2 to AU5, ER4, ER5; T22 to T29, T38, T39 (about 23; *about 24 since run 11b*, T25's third case). *(Amended 2026-12-22, run 11b, K13: ER5 owned here, its audio half (a throwing `createContext` or `startFeeder` treated as AU4's refused creation) tested by T39; its engine half (a throwing engine port rethrown, the slot freed) is written by C7 with T71, which C7 already owns.)* | the four; `--project app-state`; the first value import of `audio`'s root in `app-state`'s source (*E*, R1) reported | C1 (the `'playback'` kind), C3 (order); Q5.31 (b), Q5.33 (a), Q5.39 (d), Q5.45 (a), Q5.46 (a), Q5.55 (a) |
| C5 *(Done: `bd307fb`, 2026-12-22, local; `audio-preview.ts` and `audio-preview.test.ts` only (a first Coder run wrote the source and 41 tests and ended without a report; a finisher added 4 tests, ran the checks, and committed); 45 new tests, the file 81 (C4's 36 + 45), T30 to T37, T40, and T100 all pinned, `describe` titles tagged with rule IDs as in `plan-feed.test.ts`; FE3, FE4, and DP2 hold by structure and are tested (`registerTarget` and `discardHost`; the poll calls `hostFailed`; `disposed` and `host !== openHost` checks after each await); 46 hand mutants, 42 killed, 4 survivors all equivalent (redundant guards in the poll callback and `hostFailed`; host-failed marked retriable, masked by the lift reapplying it); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 936 in 127 files (+45), no timeout. One C4 test changed, assertions unchanged: "makes no host after the retries are spent, whatever the later runs" renamed "makes no host for a run asked for without a new play()'s gesture after the retries are spent (the gesture is AU6's)", its `built.play(S)` now `built.preview.startRun(S)` (AU6: a `play()`'s gesture lifts that silence); the shared fake host now one per creation, its `resume` with a `'hold'` option. Internal to `audio-preview.ts`, not in *B*: `PLAYBACK_MAX_HOST_RECOVERIES` (3), `PLAYBACK_FEED_POLL_MS` (100), a `retriable` flag (AU6), a `hostsMade` counter; a creation answering a failure other than `unsupported` counts as a recovery and is retried on the same context up to the limit; `rethrowLater` and `guard` raise a port's throw on the next task, as `plan-feed.ts` does; a reopen clears the already-reported issues of that fingerprint, and a `stats()` reply asked for before the reopen is dropped; `AudioPreviewOptions` gains `reportFeedIssues`, `setTimeout`, `clearTimeout`. Readings **to confirm at R**: a rejecting `stats()` is ignored and polled again, a rejecting `play()` is not caught (the real host answers a result, ER4's note); the global `setTimeout` used only in `rethrowLater` (PD1's DOM list omits it); recovery counted per preview, so per controller (HR3's note))* | The audio's failures (*B6*, second half): a host `failure` read by the poll or answered by `play()`, its replacement on the same context, the limit, the poll's schedule, each issue once, the reopen targets, a `dispose` inside each audio await; `PLAYBACK_MAX_HOST_RECOVERIES` and `PLAYBACK_FEED_POLL_MS` here | `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | HR1 to HR4, FE1 to FE4, DP2, AU6; T30 to T37, T40, T100 (about 25: 19, and T100's 6; *as built, 45, the file 81*). *(Amended 2026-12-22, run 11b: AU6, the one statement of which silences last, and T100 here, beside HR3's limit, which AU6's hosts count against.)* | the four; `--project app-state` | C4; Q5.43 (a), Q5.44 (a), Q5.45 (a), Q5.61 (b) |
| C6 *(Done: `a8ed06e`, 2026-12-22, local; `controller.ts` (632 lines), `controller.test.ts` (85 tests, `describe` titles tagged with rule IDs, not T numbers: T41 to T66, T78, T79, T102 to T104 map to them by rule), `src/index.ts` (+27 export lines), `src/index.test.ts` (T84: three cases, one existing amended and two new, the root's exact exports and the seam `createPlaybackControllerWith` and the three modules' factories absent); a first run ended mid-draft, two finisher runs completed and committed it; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 023 in 128 files (+87 against 9 936 in 127 at `bd307fb`), no timeout. 76 hand mutants, M01 to M76: survivors M08, M37, M51, M58, M60 equivalent, M55 (EP1) and M57 (DP3) C7's, M76 survived once and was killed on a re-run. Internal, not in *B*: the seam; a clock wrapper reporting `'ended'` at `duration` (TR8's note); wrappers around `createContext` and `createMixPreviewHost` for the context's state (CL6) and the live host; basic `attachEngine`, detach, and `dispose` for the tests' engine port, RQ11, ER5's engine half, and DG3 left to C7 (*B4*'s note). Reading **to confirm at R**: a run's answer takes `state.t` as `from` before the run has a clock (TR1's note). K46 answered by reading, still no rule (*K* K46's note))* | The controller (*B3*, *B4*): `createPlaybackController` and the internal `createPlaybackControllerWith`, the state and its listeners, `play` (the context made and resumed before any await), `pause`, `seek`, the scrub, the end, an empty movie, the clock's states, edits while playing, document changes, `setHidden`; the root's new names (*B1*), the constants re-exported from C2's and C4's and C5's modules. May be committed in two commits (the transport and the clock first, the rest second) under the commit-pending protocol | new `packages/app-state/src/playback/controller.ts`, `controller.test.ts`; `src/index.ts`, `src/index.test.ts` (T84) | TR1 to TR11, CL2, CL3, CL5, CL6, CL7, AU1, SB1 to SB5, ED1 to ED4, DO1, DO2, VS1, VS2, ER1, ER3; T41 to T66, T78, T79, T84, T102 to T104 (about 67; *about 84 since run 11b*: T47's third case, T102's 5, T103's 5, T104's 6). *(Amended 2026-12-22, run 11b: TR11, CL6, CL7, and `readClock()` (*B4*) here.)* | the four; `--project app-state`; T84 shows the seam and the three modules' factories absent from the root (*E*, LR4) | C1 (`opened`), C2 to C5; Q5.32 (a), Q5.34 (a), Q5.36 (a), Q5.37 (a), Q5.39 (d), Q5.40 (a), Q5.41 (a), Q5.42 (a), Q5.47 (a), Q5.51 (a), Q5.52 (a), Q5.53 (a), Q5.54 (a), Q5.59 (a), Q5.62 (b), Q5.63 (a) |
| C7 *(Done: `98fcbd5`, 2026-12-22, local; `controller.ts` (+106/−) and `controller.test.ts` (+1 286) only, no C1 to C6 file changed, nothing beyond *B*; a first run ended mid-way, three finisher runs completed and committed it; `controller.test.ts` 135 tests (C6's 85 + 50): EP1 to EP4, ER5's engine half (5 tests), DG1, DG3, DG4, RQ11 (T101's clearers, six rows), DP1 to DP4, T80's walk (30 seeds × 100 steps), T81 (ED5), T82 (PD1), T83 (FE2, two tests), and three more (`dispose` settles only after the context has closed; `dispose` ends a scrub in progress; a pending RQ11 retry cleared when a document change resets the playhead); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files (+50 against 10 023 at `a8ed06e`), no timeout. Hand mutants (two runs): M83, M87, M89 to M95 but M91, M97, M116, M119, and C6's M55 killed with the rest; equivalent by reading: M91 (a document change already clears before `clearPlan`), M96 (`dispose`'s detach clears), M111 (removing a reopen target is idempotent), M120 (`feed.flush` a no-op once the feed is disposed), M121 and C6's M57 (`status` never `running` once disposed), M124 and M125 (not scrubbing and not running after `dispose`). Internal harness additions in the test file only (a reading log, close counts, failure queues, the real session's job-worker posts))* | The controller, second half: `attachEngine` and its detach, engine diagnostics passed on, `dispose` and the commands after it, a session closed first, an engine port that throws, the seeded walk, the real-session cases (a read-only document, the feed path), no DOM global read | `packages/app-state/src/playback/controller.ts`, `controller.test.ts` | EP1 to EP4, DG1 to DG4, DP1, DP3, DP4, ED5, PD1, RQ11; T67 to T77, T80 to T83, T101 (about 31; *about 40 since run 11b*, T101's 9). *(Amended 2026-12-22, run 11b: RQ11 here, its timeout cleared by a detach (EP4) and `dispose`; ER5's engine half, owned by C4, written here with T71.)* | the four; `--project app-state`; T82 written with the required scheduler passed (*B2*, K7: no page default exists, so PD1 holds with no exception), the reading reported | C6; Q5.45 (a), Q5.50 (a), Q5.55 (a), Q5.60 (b) |
| C8 *(Done: `bb3cc5a`, 2026-12-22, local, after `98fcbd5`; `play.ts` → `frame-stepper.ts` and `play.test.ts` → `frame-stepper.test.ts` by `git mv` (Git shows the 20-line source as an add and a delete, below its rename similarity), `app.tsx` and `decode-benchmark-play.ts` imports and names only; exports `FRAME_STEP_US`, `nextStepTime`, `startStepAt`; behaviour and the `Play` and `Pause` labels unchanged; PG5 and T88 covered, the 5 tests unchanged but for renamed identifiers and two `describe` titles; no reference to `play.ts`, `PLAY_STEP_US`, `nextPlayTime`, or `startPlayAt` remains (grep); `playback.spec.ts` finds the button by `^(Play\|Pause)$` and imports nothing from `play.ts`, so it is unedited; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files (unchanged); no browser run, the smoke run of `playback.spec.ts` not made (the spec unchanged); the benchmark only type-checked; no deviation)* | The stepper renamed so it is not taken for playback (Q5.48 (a), PG5): `play.ts` becomes `frame-stepper.ts` (`git mv`), its exports `FRAME_STEP_US`, `nextStepTime`, `startStepAt` (from `PLAY_STEP_US`, `nextPlayTime`, `startPlayAt`), its behaviour and its button unchanged: the button keeps the labels `Play` and `Pause` that `playback.spec.ts`'s selector `^(Play\|Pause)$` finds | `apps/playground/src/play.ts` → `frame-stepper.ts`, `play.test.ts` → `frame-stepper.test.ts` (T88, its 5 tests unchanged but for the names), `app.tsx`, `decode-benchmark-play.ts` (imports only) | PG5; T88 (0 net) | the four; `--project playground`; `playback.spec.ts` alone as a smoke run (7); the benchmark is not run (about 25 minutes, not the gate), only type-checked | none; Q5.48 (a) |
| C9 *(Done: `38938cb`, 2026-12-22, local, after `bb3cc5a`; new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, 79 381 bytes after Prettier, generated in Chrome 159 on Windows with `MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media` (1 passed); the 17 modules 590 241 bytes (from 510 860); `generate.ts`'s audio spec gains an optional tone frequency, default 440 Hz, so existing fixtures are unchanged by code and no existing module was regenerated (`git status` showed none changed); `index.ts` generated; `fixtures.test.ts` `EXPECTED_NAMES` 16 → 17 (unit count unchanged); `media.spec.ts` `EXPECTED_FIXTURE_COUNT` 17, cases 25 → 26; `jobs.spec.ts` 17, cases 52 → 53, and also `executed.probe` 16 → 17 in "the groups ran every case", not named in this row but forced by the probe loop over every fixture; browser +2, 294 listed, 311 with C13's spec (*D*'s note); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files, `media.spec.ts` and `jobs.spec.ts` alone under `--project=media` 78 passed, 1 skipped (the phone case), no navigation abort; tones not measured. **Deviation, for the user: the new fixture's picture is identical to `video-h264-aac`'s** (the same ring colour per frame, the same four quadrants); only the sound differs, so H3's crossfade differs in sound only, while Q5.49 (a) and *D*'s H3 speak of a distinct second video; a different picture needs a generator change beyond this row: **Q5.64**, accepted 2026-12-23 ((a): H3 is a listening check; no generator change))* | **The second video fixture** for H3 (Q5.49 (a), Q5.57 (a)): the generator's audio spec gains an optional tone frequency, its default the current 440 Hz × (channel + 1), so no existing module changes; a new video spec `video-h264-aac-660hz` (as `video-h264-aac`: 60 frames at 30000/1001, AAC 48 kHz stereo 1.9 s, with tones of 660 and 1 320 Hz); the module generated by the Coder on Windows in Google Chrome (Chrome's H.264 and AAC encoders; never in CI) with `MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media`, as Phase 4 stage 4.3's C7 made the tone; the specs that list every fixture count 17 | `apps/playground/src/media-fixtures/generate.ts`; new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts` (generated); `packages/media/src/fixtures/index.ts` (generated); `apps/playground/tests/media/media.spec.ts` (its `EXPECTED` entry and `EXPECTED_FIXTURE_COUNT` 17, the "16 expected modules" title), `jobs.spec.ts` (its `EXPECTED` entry and `EXPECTED_FIXTURE_COUNT` 17); `packages/media/src/fixtures/fixtures.test.ts` (its `EXPECTED_NAMES` gains the new name; *(2026-12-22, run 13: it lists every fixture, so C9 changes it, *K*'s K10 and its *Settled by reading*)*); `tests/media/generate.spec.ts` only if it lists names (read by the session, reported) | none of *C*'s (H3's material); no T (the per-fixture loops of `media.spec.ts` and `jobs.spec.ts` add at least 2 browser tests, counted with `playwright test --list`) | the four; `--project media` and `--project playground`; `git --no-pager diff --stat` lists only the row's files and every existing module unchanged; the module's size recorded (at most 1 MB; the 16 modules are 510 860 bytes, the budget 5 MB, Phase 3 Q3.3 and Q3.4); `media.spec.ts` and `jobs.spec.ts` alone as smoke runs | none; Q5.49 (a), Q5.57 (a); not while another session has uncommitted playground changes (the generator builds the playground) |
| C10 *(Done: `696da35`, 2026-12-22, local, after `38938cb`; new `apps/playground/src/playback-controller.ts` and `playback-controller.test.ts` (T89, 8 tests against about 5); changed `app-session.ts` (`startBrowserPlayback`, memoised, one per page; its `close()` disposes the controller, then closes the session), `app.tsx` (`Play movie` / `Pause movie`; a `Movie: ...` status line, not `role=status`; a `movieView` state; *Play in sync*'s click pauses the controller and sets `movieView` false, and `Play movie` is disabled while the sync driver runs, so the old driver and the controller never both attach to the engine), `engine-view.tsx` (props `controller`, `controlled`, `hidden`; the port in state; an attach effect; `renderAt` rejects while attached), `mix-preview-check.ts` (exports `MIX_WORKLET_URL` and `startMixFeedWorker`); `app-session.test.ts` unchanged (no teardown case needed it). PG1, PG3, PG4 and the audio ports' sample rate pinned by T89 (the eighth test: the view is told of a post before the worker gets it); PG2 is the click handler, observed only in the browser (D6, T90); PG7: the tone and crossfade checks keep their own host. Not in *B*, internal to the playground: `EngineWorkerLike`, `resolveAssetUnder`, `pageScheduler`, `followVisibility`, `createPlaygroundPlayback` (in `playback-controller.ts`), `startBrowserPlayback`, `EngineView`'s three props, `movieView`. 13 hand mutants, M1 to M13, all killed. A first run ended without a report; a finisher fixed a typecheck failure of the test's fake worker with the narrower `EngineWorkerLike` type and added the eighth test. The Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` clean, `pnpm test` 10 081 in 129 files (+8, one file, against 10 073 in 128 at `38938cb`); **no browser run**: the row's smoke runs (`engine-worker.spec.ts`, `golden.spec.ts`, `mix-preview.spec.ts`) not made. **To confirm in a browser** (C13 or C14, else R): *Play in sync*'s click sets `movieView` false and the effect's cleanup must clear the attachment before the driver's first `renderAt`, else `renderAt` rejects; `EngineView` re-attaches after a canvas resize and posts the plan and a render again)* | **The playground's wiring** (*B10*): one controller made after `startAppSession` and disposed before `session.close()`; the audio ports from the worklet URL and a feeding-worker factory that `mix-preview-check.ts` already builds, passed in; the engine port over the `EngineView`'s worker with the view's own request counter, the view posting no `plan` or `render` of its own while the controller is attached and a fixture view detaching it first; the canvas hidden without a document (Q5.53 (a)); `visibilitychange` calling `setHidden(document.hidden)`; a **`Play movie`** control (`Pause movie` while starting or playing) that calls `play()` synchronously in its click handler | new `apps/playground/src/playback-controller.ts` (no `react` import, the worklet URL and the `document` it listens to taken as parameters, *E*'s R5 and LR3), `playback-controller.test.ts` (T89); `app-session.ts` (the controller beside the session, the teardown order), `engine-view.tsx`, `app.tsx`, `mix-preview-check.ts` (the worklet URL and the feeder factory exported for the ports; its tone and crossfade checks keep their own host, PG7); `app-session.test.ts` only if its teardown cases need the controller's `dispose` (reported) | PG1 to PG4, PG7; T89 (about 5) | the four; `--project playground`; `engine-worker.spec.ts` and `golden.spec.ts` (`--project chromium`) and `mix-preview.spec.ts` (`--project media`) alone as smoke runs, one at a time | C7, C8; Q5.42 (a), Q5.48 (a), Q5.50 (a), Q5.53 (a) |
| C11 *(Done: `654f71e`, 2026-12-22, local, after `696da35`; new `apps/playground/src/playback-hook.ts`, `playback-projects.ts`, `playback-projects.test.ts` (13 tests: the four projects, the three edits and their refusals); changed `app.tsx`. The hook as built: `arm(name, { locations?, audio?: false, tone? })` answers `{ duration, fingerprints, flashes }`; `started()` and `play()` answer `{ ok: true, from, duration, mode, transport \| null, contextState \| null, sampleRate \| null, sound }` or `{ ok: false, failure }`; `pause()`, `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit('volume' \| 'shorten' \| 'transition')`, `setHidden(h)`, `state()`, `read()` (the controller's `readClock()`), `counters()`, `stats()` (`{ state, counters, leadMs, clock, host: { stats, anchors } \| null }`), `flashes()`, `setRenderDelay(ms)`, `suspendContext()`, `failFeeder()`, `close()`. Each `arm` disposes the previous controller, closes any open document, makes a new controller (without `audio` ports under `audio: false`), and opens the project with `newDocument(project, { discard: true })` (Q5.56 (a)). Projects: sync (20 white 100 ms and 20 black 900 ms photo clips, a 100 ms beep of the 20 s tone under each white; 20 flashes), silent, tone (a 20 s picture with the 20 s tone, 1 s fades), crossfade (`video-h264-aac` then `video-h264-aac-660hz`, 1 s crossfade). Not in *B*, internal to the playground: `play()` and `counters()` on the hook (*B10*'s note); `recordAudioParts` (the last context and feeding worker, for `suspendContext` and `failFeeder`); `noteMoviePlay` (hands *Play movie*'s `play()` promise to `started()`); `viewOf` and `hookedController` (`app.tsx` attaches and follows the hook's controller); a page-wide `AudioWorkletNode` subclass the hook installs, recording the processor's `'anchor'` messages (the controller keeps its host private), so `stats().host.anchors` lists every anchor since the last `arm`, with its epoch; a `requestAnimationFrame` recorder feeding the flash log. **Deviations for the user:** (1) no `core` command sets a volume, so `edit('volume')` toggles the first music clip's (else the first video clip's) volume between 1 and 0.5 through `store.execute` with a hand-built result named `'trim-music-clip'`: **Q5.65**, accepted 2026-12-23 ((a), for the test hook only; **to do**, assigned to C13 on 2026-12-23 (Q5.67 (a) puts `playback-hook.ts` in its files): a dated note in the hook's doc comment saying so); (2) the old `arm`'s `transport` option is dropped (the controller picks it; the specs pick it by the page's isolation), and `stats().driver` is now `counters` (no `ticks`); (3) the specs cannot wrap `EngineView.renderAt` any more (it rejects while attached): they read posts from `renderLog` or the worker's messages; (4) the tone project's picture is a `fixture:black` photo, so the session's background probe of `fixture:*` locations may add `asset-probe-failed` diagnostics. 7 hand mutants of the builders, all killed; the hook has no Node test (C12's and C13's Chrome specs exercise it). The Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` clean, `pnpm test` 10 094 in 130 files (+13, one file, against 10 081 in 129 at `696da35`); **no browser run**, the smoke run of `preview-clock.spec.ts` not made.)* | **The hook** `moviemakerPlayground.playback` (*B10*; the names fixed here): `arm(name, options?)` with `name` one of `'sync'`, `'silent'`, `'tone'`, `'crossfade'` builds the project with `core`'s commands over the stored fixture media (the crossfade between `video-h264-aac` and C9's `video-h264-aac-660hz`) and opens it with `session.documents.newDocument(project, { discard: true })`; `options.audio: false` disposes the controller and makes one without `audio` ports until the next `arm` (Q5.56 (a)); `started()` (the pending `play()`'s answer), `pause()`, `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit(kind)` with `kind` one of `'volume'`, `'shorten'`, `'transition'`, `setHidden(hidden)`, `state()`, `read()` (calls the controller's `readClock()`, CL7, Q5.63 (a); *added 2026-12-22, run 11b*), `stats()`, `flashes()`, `setRenderDelay(ms)`, `suspendContext()`, `failFeeder()`, `close()`. Beside the old `syncPlay` hook, which C12 removes | new `apps/playground/src/playback-hook.ts`, `playback-projects.ts` (the four projects, no `react` import); `app.tsx` (installs the hook) | none of *C*'s (the hook carries PG6, C12's); no T (a unit test of the projects, if added, is reported with its count) | the four; `--project playground`; `preview-clock.spec.ts` alone as a smoke run (17, still over the old hook) | C10, C9; Q5.48 (a), Q5.49 (a), Q5.56 (a), Q5.63 (a) |
| C12 *(Done: `9b6ec09`, 2026-12-22, local, after `654f71e`. 2026-12-22: stopped on a conflict, the Phase 4 fallback case against CL6; **the user chose option (a)**, *K* K47: Q5.62 (b) kept, the case's setup changed so that the context is suspended before the run reaches `playing`, every assertion unchanged (D6's note); resumed under it. As built: changed `app.tsx` (*Play in sync*, its state, and its `Sync:` line gone), `mix-preview-check.ts` (the sync plans, `armMixPreview`, `mixPreviewStarted`, the `play` and `session` arm fields gone; `closeMixPreview` no longer exported), `playback-hook.ts` (a local `median` copy, since `median` left with `sync-play.ts`'s driver), `sync-play.ts` (the flash log and the render delay only), `sync-play.test.ts` (21 tests: 9 flash-log, the two that read `driver.flashes()` rewritten over `createPlaybackController` with a fake scheduler and port, assertions unchanged, and 12 render-delay; the 27 driver tests live in `render-driver.test.ts` since C2; T87's note), `tests/media/preview-clock.spec.ts` (ported onto the hook, still 17 tests); removed `sync-check.ts`. **Departure 1** (the user's (a), K47): the fallback case arms `'tone'`, records the page's `AudioContext` (a spec-side subclass), holds the page's animation frames (`holdFrames`) so the controller has not read the clock `running` before the suspend (CL6 then does not apply; the clock's own hold and fall do, CL3, CL4), clicks *Play movie*, waits for `running`, and suspends at once; the frames are released when the fall is seen; the resume loop calls `context.resume()` on the recorded context raced against 1 s, since `play()` is a no-op while playing (D6's note); two guards added (`suspend.status` is `'starting'`; `started()` answers `ok: true` after the resume); every assertion byte-identical; passes on both transports. **Departure 2, accepted 2026-12-23** (*K* K48, Q5.66 (a)): in the pattern and silent cases `expectIncreasing` and `answeredPosts` read `runPosts(watched)`, the posts since the click, instead of `watched.posts`, because the controller draws two pictures at `t` = 0 for the open document before the click and counts them in `counters().posted`; the posted-equals-counters assertion still reads the whole watch. C10's two browser readings: *Play in sync* detaching the controller is **closed** (*Play in sync* no longer exists); the re-attach after a canvas resize **stays open** for C13 or C14, else R. The Coder's checks: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` clean; `pnpm test` 10 067 in 130 files (−27 against 10 094 at `654f71e`, as planned); Playwright `--project=media`, headless: `preview-clock.spec.ts` alone failed 5 before departure 2 (pattern and silent-audio on both transports, and the final counters test), then 17 passed (2.8 min); the three files `preview-clock.spec.ts`, `mix-preview.spec.ts`, `playback.spec.ts` 35 passed (2.9 min), one run; `--project playground` not run as such (`pnpm test` covers it). Search of `apps/`, `packages/`, `tools/`, and `eslint.config.js` for `syncPlay`, `sync-check`, `syncPlan`, `Play in sync`, `armMixPreview`, `mixPreviewStarted`: no match in source or tests, only the gitignored `apps/playground/dist/types`.)* | **The sync check moves to the controller** (Q5.48 (a), PG6): `preview-clock.spec.ts` drives the new hook and clicks `Play movie`, every assertion as written at `23b7c91` (*D*'s D6); `sync-check.ts` removed (`git rm`); `sync-play.ts` loses `createSyncDriver`, `syncStartTime`, `median`, and their types and keeps the flash log, `withRenderDelay`, and `RENDER_DELAY_MESSAGE`; `sync-play.test.ts` loses the 27 driver tests (now C2's) and its flash-log case *is filled by a run of the driver* is rewritten over `createPlaybackController` with local fake ports (T87); *(2026-12-22, from C2 `bfe8036`: so is the flash-log case *does not take a frame drawn while the clock held…*, which also reads `driver.flashes()`, its assertions unchanged; T87's note)* *Play in sync* and its status line leave `app.tsx`; what only `sync-check.ts` used in `mix-preview-check.ts` and `playback-hook.ts` goes | `apps/playground/tests/media/preview-clock.spec.ts`; `apps/playground/src/sync-check.ts` (removed), `sync-play.ts`, `sync-play.test.ts`, `app.tsx`, `mix-preview-check.ts` (if it held exports only `sync-check.ts` used; reported), `playback-hook.ts` (what it kept for the old hook only; *added 2026-12-22, run 11b, K9*) | PG6; T87 (−27, the rewritten case kept), D6 | the four; `--project playground`; `preview-clock.spec.ts` alone as a smoke run (17), and `mix-preview.spec.ts` (11) if `mix-preview-check.ts` changed; `git --no-pager grep -n -e syncPlay -e sync-check` in `apps/` answers nothing | C11; Q5.48 (a), Q5.56 (a) |
| C13 *(Done: `21c3f8a`, 2026-12-23, local, after `9b6ec09`: new `tests/media/playback-controller.spec.ts` (17 tests: T90 to T95 per transport, 12; T96 to T99 once, 4; the final check, 1) and changed `playback-hook.ts` (the test-only `diagnostics()` and `stateLog()`, `failFeeder()` terminating then dispatching an `ErrorEvent`, the dated comment on `edit('volume')`, Q5.65 (a)); `controller.ts` untouched; C10's re-attach after a canvas resize checked inside T97 (resize, `plan`, `render`, answered), closed. The Coder's checks: the spec alone 17 passed (55.3 s) on the final run, 17 on runs 8 and 9; `preview-clock.spec.ts` 17 passed (2.8 min); `--list` 311 in 16 files (before 294), `media` 199; `pnpm test` 10 067 in 130 files (no unit test added); `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0. History: 2026-12-23: **stopped before writing anything**, HEAD `9b6ec09`, no change on disk, no gate or browser run; T93 and T94 need the store's `diagnostics` and T90 a state log, which nothing on the page exposes, and `playback-hook.ts` was not in this row's files: **Q5.67** (*K* K49), **answered 2026-12-23: (a)**, the row's files widened to `playback-hook.ts`. The session's design for T96, T97, T98, and C10's resize reading, without a hook change and with assertions unchanged in meaning, is in D7's dated note: *New document* for T98, `capture(t)` for T96, `arm('silent')` and a seek to `duration` − 3 s for T97, fixture `white-4x3` then *Play movie* for the resize (order resize, `plan`, `render`). Module-level `executed` counters are per worker process; keep the comment. Resumes as a Coder session, alone, with a browser. *2026-12-23, later:* resumed and being finished, uncommitted: the spec green on 3 runs (17 passed), gate and commit pending; T91 reads the anchors strictly in about 150 ms around each edit and over the whole run only `'start'` anchors and `framesMissing` (Chrome's jump-anchor pairs, *K* K50); the other adjustments, spec and hook mistakes with no controller defect, are `pause(1_000)`, the burst's answers sorted first on ties by `event.timeStamp`, T98's wait on the last render post answered, the expected `source-missing` worker warning filtered, and `failFeeder()` terminating and then dispatching an `ErrorEvent` (hook-only); all accepted 2026-12-23, Q5.68 (a); D7's note)* | **The new Chrome spec** (*D*'s D7): `playback-controller.spec.ts` over the hook, each transport a `test.describe` on its own page (`'port'` through `page.route` without COOP and COEP, as `mix-preview.spec.ts`), the tone and `video-h264-aac` prepared by the session's jobs first, and the last test (every group ran every case, no page error or console warning) | new `apps/playground/tests/media/playback-controller.spec.ts`; `apps/playground/src/playback-hook.ts` (*added 2026-12-23, Q5.67 (a)*: the test-only `diagnostics()` and `stateLog()`, and the one-line dated comment on `edit('volume')`, Q5.65 (a)); `tests/media/playground.ts` only if a helper is shared (reported) | none of *C*'s; T90 to T99 (17 tests: 6 × 2 + 4 + 1) | the four (`tsconfig.test.json` type-checks the spec); the spec alone as a smoke run, headless (17) | C12; Q5.40 (a), Q5.47 (a), Q5.49 (a), Q5.51 (a) |
| C14 *(Done: **`24dc182`, PASSED 2026-12-23** (the re-run, below). History: **2026-12-23: FAILED at `21c3f8a`** (the Coder's report, `C:/tmp/c52-gate/report.md`): `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 10 067 tests in 130 files passed; `--list` 311 in 16 files (90 + 22 + 199); `pnpm test:golden` headless exit 1: 3 failed, 2 skipped, 306 passed (`playback-controller.spec.ts` :521 shared, `play()` `mode` `'system'` expected `'audio'`; :681 port, `status` `'starting'` expected `'playing'`; :1007, the counters' consequence), the file re-run alone 17 passed; headed exit 1: 2 failed, 2 skipped, 307 passed (`preview-clock.spec.ts` :673 shared, the sync pattern's "flashes with no white frame answered, or no beep heard" got `[15]`; :1171 consequence); headed `preview-clock.spec.ts` re-run: :673 passed, :1034 failed ("the reading before the hold": `holding`, expected `running`) with :1171; no golden-frame case failed; nothing loosened. Four shapes and their classes in *K* K51; Q5.69 (a) and Q5.70 (a). **Remediation 1 in progress** (a Coder); **the gate is then run once again, C14 re-run**, all steps, as this row says. *2026-12-23, later:* remediation 1 done, `c7cd6e2`; remediation 2 done, `24dc182` (Q5.71 (a), the spec only); **C14's re-run PASSED at `24dc182`** (a Coder, alone, background scripts to `C:/tmp/c52-gate2/`, report `C:/tmp/c52-gate2/report.md`): `pnpm typecheck` (`tsc -b`) exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 071 tests passed (50 s); `pnpm test:golden` headless "2 skipped, 311 passed (4.0m)"; headed (`--workers=2`, the three projects) "2 skipped, 311 passed (5.6m)"; `playwright test --list` 313 tests in 16 files: `chromium` 90 (engine-worker 3, golden 19, golden-harness 45, presets 6, sources 10, transitions 7), `platform` 22, `media` 201 (media 26, decode 34, playback 7, capabilities 18, jobs 53, prepared-audio 16, mix-preview 11, preview-clock 17, playback-controller 19); no failure, none of the known load flakes occurred (`golden.spec.ts` :7, `preview-clock.spec.ts` :673, T91, K50), no re-run needed; T90's warm case and the cold-start cases passed in both runs; the cold-start annotations (mode, ms, fell back) are not printed by the list reporter and were not collected. **The stage's gate of record** until C14 re-run 2 (its row below, `03f0c2c`): `24dc182` = C1 to C13, remediation 1 `c7cd6e2`, and remediation 2 `24dc182`; the failed run at `21c3f8a` above is kept as history; *Remediation* below))* | **The gate** over the integrated change: AGENTS.md *Definition of done* steps 1 to 5, step 4 triggered by the playground's playback, engine view, and audio wiring and by C9's fixture media | none, unless a failure needs a fix, which goes back to the session that owns the file (a finisher row, recorded) | — | from the repository root after `pnpm install`, as **background scripts** writing to `C:/tmp/c52-gate/` (Git Bash `/c/tmp/c52-gate/`), one step after another, each writing `<step>.out` and then `<step>.done` holding its exit code: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:golden` (headless), and the headed run (`pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project chromium --project platform --project media`); launched with `nohup` and absolute paths, read from the files, waiting `sleep 45` at most between reads (§7, *Lessons*); no `vite preview` left on port 4173 first. Expected, estimates: about 9 995 unit tests in 129 files (*D*, as amended 2026-12-22, run 11a; was about 9 960); at least 311 browser tests listed (90 + 22 + at least 199: *D*'s 309 plus C9's cases, at least 2), 2 skipped. *(2026-12-23, after C13 `21c3f8a`: expected 10 067 unit tests in 130 files; 311 browser tests listed, 90 + 22 + 199, 2 skipped, 309 passing.)* *(2026-12-23, after remediation 1 `c7cd6e2` and remediation 2 `24dc182`: expected 10 071 unit tests in 130 files; 313 browser tests listed, 90 + 22 + 201, 2 skipped, 311 passing; the browser numbers provisional until remediation 2 reports.)* A failure under load is re-run and both runs reported, never loosened | C1 to C13 |
| R *(Done, first pass: the review of `24dc182`, 2026-12-23 (`C:/tmp/r52-A-report.md`, `C:/tmp/r52-B-report.md`; clone `C:/git/_rev52`): fresh-clone gate headless passed (unit 10 071 in 130 files; 313 listed, 311 passed, 2 skipped), the headed run not repeated; 60 000 fault-injection steps; 110 mutants, 94 killed; **no blocking finding, five should-fix** (R1 to R4, O4, D14, F4, P5) and S1, *K* K53; the user chose **Q5.72 (a)**: remediation 3, below. **Re-check: done** (2026-12-23, in the clone `C:/git/_rev52` at `03f0c2c`, Node only; `C:/tmp/r52-C-report.md`, a draft whose mutation batch was unfinished, and `C:/tmp/r52-C.md`): R1 to R5 and O4 fixed, D14 and F4 pinned; **five new findings** from listeners on notifications sent outside a command (N1, N1b/N2, N11, N12) and a notified `t` above `duration` (N12a), reproduced in `C:/tmp/r52/zz-d.test.ts` (5 tests, all failing at `03f0c2c`), *K* K54; the user chose **Q5.73 (a)**: remediation 4, C14 re-run 3, and R re-check 2, below; **R re-check 2 closed with notes by the user's Q5.75 (a)**, 2026-12-23, *K* K56))* | **The Reviewer**: a fresh clone of C14's head | — | — | `pnpm install` and the gate headless, as C14's scripts; *C*'s 89 rules read against the code; *D*'s mutation targets, each killed or reported as a survivor, never explained away; **fault injection of the state machine** (§7, *Lessons*: R's attack on 5.1's write ordering found a defect after a green gate): a `dispose` inside each await (the host's creation, `host.play()`, `stats()`, `context.resume()`, the frame that compiles, a held render answer); a host creation answering after a document change, after a pause, and after a second `play()`; a feeder failure during G16's retries and during a seek's priming; a document change while `starting`; a seek while the host is being made; `attachEngine` twice in one task and a detach with a render in flight (React's StrictMode, PG4); `setHidden(true)` during a scrub and during a creation; an edit that empties the movie while playing; a throwing listener during `dispose`; each written as a test in the clone, run, and reported with its result; PD2: `git --no-pager diff --stat` of the stage against this part's file lists and *Approved changes* | C14 |
| Remediation 3 *(Done: `03f0c2c`, 2026-12-23, local, after `24dc182`; 4 files, +480/−138: `controller.ts` (ER6, TR13, S1), `audio-preview.ts` (TR12, S1), `plan-feed.ts` (comments only, S1), `controller.test.ts` (+283 lines, none deleted; 18 tests, the playback tests 287 → 305); `render-driver.ts` and the other test files unchanged; no rule tag left in the non-test sources; `index.ts` unchanged, no new export, no DOM global; M01 to M15 killed; the Coder's `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0, `pnpm test` 10 089 in 130 files (+18); no browser run; the design in *C*'s as-built notes on ER6, TR12, TR13. Added 2026-12-23, Q5.72 (a), *K* K53)* | **A Coder, Node only: R's should-fix findings and S1.** Fix R1 to R4 (ER6: a command from a listener never throws, and the outer command completes against the state the listener left) and O4 (TR12: after a superseded `host.play()` answers `unsupported`, the next run on that host calls `host.play()` again); normalise `-0` in `seek` and `scrubTo` (TR13); add the tests R found missing (D14, F4, P5); remove the rule tags from **source** comments (S1, the test instructions' *app-state tests*: "they are not written in source comments"; about 22 lines in `controller.ts`, 17 in `audio-preview.ts`, 5 in `plan-feed.ts`), the comments otherwise kept and the test titles keeping their tags. No change to *B*'s code; nothing loosened; a fix found to need a file outside this row, or a rule that cannot hold as written, stops and reports | `packages/app-state/src/playback/controller.ts`, `audio-preview.ts`, `render-driver.ts` only if needed (the Coder decides which file each fix needs and reports it), `plan-feed.ts` (comments only), and their test files `controller.test.ts`, `audio-preview.test.ts`, `render-driver.test.ts`, `plan-feed.test.ts` (only as the tests need) | ER6, TR12, TR13; T105 to T110 (about 14) | the four and `pnpm test` (Node only: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, `pnpm test`); no browser run; R's `findings.test.ts` R1 passing and D14, F4 kept; notes `C:/tmp/c52-rem3/` | R's first pass; Q5.72 (a) |
| C14 re-run 2 *(Done: **`03f0c2c`, PASSED 2026-12-23**, the gate of record until C14 re-run 3 (C1 to C13, remediation 1 `c7cd6e2`, remediation 2 `24dc182`, remediation 3 `03f0c2c`; the earlier runs kept as history); a Coder, alone, background scripts to `C:/tmp/c52-gate3/`, report `C:/tmp/c52-gate3/report.md`: `pnpm typecheck` (`tsc -b`) exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 089 tests passed (47 s); `pnpm test:golden` headless "2 skipped, 311 passed (3.9m)"; headed (`--workers=2`, the three projects) "2 skipped, 311 passed (6.6m)"; `playwright test --list` 313 tests in 16 files: `chromium` 90 (engine-worker 3, golden 19, golden-harness 45, presets 6, sources 10, transitions 7), `platform` 22, `media` 201 (capabilities 18, decode 34, jobs 53, media 26, mix-preview 11, playback 7, playback-controller 19, prepared-audio 16, preview-clock 17); no failure in either run, no re-run; the known load flakes (`golden.spec.ts`:7, `preview-clock.spec.ts`:673, T91's edit window) passed first try in both runs; every `playback-controller.spec.ts` case (T90's warm case, the cold start, T92 to T99, the `stateLog()` checks) passed in both runs: remediation 3 broke nothing in the Chrome specs)* | **The gate once more**, whole, over remediation 3's commit, as the C14 row says (headless and headed); then R's re-check | — | — | the gate | remediation 3 |
| Remediation 4 *(Done: `816f684`, 2026-12-23, local, after `03f0c2c`; five files in `packages/app-state/src/playback/`, +591/−36: `audio-preview.ts` (603 lines; an optional `work` option, every step after an await inside it: a host `play()` answer, a `stats()` poll answer, a creation answer, a creation that throws), `controller.ts` (passes `withinCommand` as `work`; `endScrub` restarts only when `duration > 0`), `plan-feed.ts` (the same `work` for a flush's `clearPlan`, `documentChanged`, and `sendPlan`; a stopped playhead settled before `sendPlan`, `t` clamped and `ended` kept only at an equal `duration`; one lint fix, an unused `plan` parameter of `redrawStopped` removed), `audio-preview.test.ts` (+8 `it`), `controller.test.ts` (+12 `it`): 20 `it` blocks, 22 tests, the 16 new tests failing against `03f0c2c`'s sources; R's `zz-d.test.ts` (5) and `findings.test.ts` (3) copied in, 8 passed, removed; T105 to T110 (24 cases) pass; no assertion removed or loosened; `index.ts` unchanged, no new export, no DOM global, no rule tag in source comments; 37 mutants, 35 killed, 2 survivors equivalent (`pause` and `setHidden` outside `withinCommand`; E16 and A6 killed by tests added in the session; *D*'s mutation targets); the Coder's `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0, `pnpm test` 130 files, 10 111 tests (+22); no browser run; by reading, the playground's `stateLog()` receives audio-event and plan-clear changes at the end of their work, in order, changes in `onFrame` still immediate (CL2 unaffected); notes and report `C:/tmp/c52-rem4/`; the design in *C*'s as-built notes on ER7 and RV7. Added 2026-12-23, Q5.73 (a), *K* K54)* | **A Coder, Node only: notifications of audio events and plan clears.** The notifications that come from **background audio events** (the host retired after AU5's retries, a host `failure`, the feed's poll, a recovery) and from the **plan feed's** `clearPlan` and `documentChanged` go through the same deferral and epoch guards as commands and frames (remediation 3's ER6 design: a command's notifications queued to the end of the outermost command; frames notify at once with a `runEpoch` check), so a listener that calls a command on them cannot have its effect undone or leave a resource open (ER7); the feed clamps before it notifies (RV7). Port R's five tests and write N2 and N2b (T111 to T116, adapted from `C:/tmp/r52/zz-d.test.ts` and `C:/tmp/r52-C.md`); kill ER6's surviving deferral mutants (E13, E15 to E17: `dispose`, `pause`, `beginScrub`, `endScrub` outside `withinCommand`) with a test or report each equivalent with its reason. No change to *B*'s code; no rule tag in source comments (S1); nothing loosened; every existing test unchanged; a fix found to need a file outside this row, or a rule that cannot hold as written, stops and reports. One local commit, message `Phase 5 stage 5.2 remediation 4: notifications of audio events and plan clears`. **The third round of fixes since C14's failure and the second since R's review: if C14 re-run 3 or R re-check 2 fails again, the work returns to the Planner and the user, not to a remediation 5** | `packages/app-state/src/playback/*`: the sources `controller.ts`, `audio-preview.ts`, `plan-feed.ts`, `render-driver.ts` (the Coder decides which each fix needs and reports it) and their tests `controller.test.ts`, `audio-preview.test.ts`, `plan-feed.test.ts`, `render-driver.test.ts` (only as the tests need) | ER7, RV7; T111 to T116 (about 7 tests) | Node only: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, `pnpm test`; no browser run; R's `zz-d.test.ts` passing when run against the fix (its five tests); notes `C:/tmp/c52-rem4/` | R's re-check; Q5.73 (a) |
| C14 re-run 3 *(Done: **`816f684`, PASSED 2026-12-23**, with one known load flake; the gate of record for the stage's code (C1 to C13 and remediations 1 to 4; the failed and earlier runs kept as history); a Coder, alone, background scripts to `C:/tmp/c52-gate4/`, report `C:/tmp/c52-gate4/report.md`: `pnpm typecheck` exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 111 tests passed (41.6 s); `pnpm test:golden` headless exit 1 (4.6 min): 313 listed, 309 passed, 2 skipped, 2 failed: `preview-clock.spec.ts` :673 shared ("the sync pattern: the clock advanced 9940.5 ms in 10010.5 ms", a rate deviation of 0.00699 over the 0.002 tolerance; the assertion at :509, reached from :701) and :1171 "the groups ran every case", its cascade (the counters pattern, probe, and refusal 0 instead of 1: a new worker after the first failure); `preview-clock.spec.ts --project=media` re-run alone: 17 passed (2.8 min), both cases passing; headed (`--workers=2`, the three projects) "2 skipped, 311 passed" (5.8 min), no failure; `playwright test --list` 313 in 16 files: `chromium` 90, `platform` 22, `media` 201 (capabilities 18, decode 34, jobs 53, media 26, mix-preview 11, playback 7, playback-controller 19, prepared-audio 16, preview-clock 17); all 19 `playback-controller.spec.ts` cases (T90's warm case, the cold start, T92 to T99, the CL2 and `stateLog()` checks) passed in both full runs; nothing loosened. The :673 shape's third sighting: *I*'s known load flakes, *K* K55, Q5.74 (answered (a), 2026-12-23). Added 2026-12-23, Q5.73 (a))* | **The gate once more**, whole, **once**, over remediation 4's commit, as the C14 row says (headless and headed; a Coder, alone, background scripts to `C:/tmp/c52-gate4/`); expected unit 10 111 in 130 files (the Coder's count at `816f684`), browser 313 listed (90 + 22 + 201), 311 passed, 2 skipped. A failure under load is re-run and both runs reported (Q5.70 (a)), nothing loosened | — | — | the gate | remediation 4 |
| R re-check 2 *(Done: **closed with notes by the user's Q5.75 (a)**, 2026-12-23 (a Reviewer, Node only, in the clone `C:/git/_rev52` at `816f684`; the findings log `C:/tmp/r52-D.md` and the draft report `C:/tmp/r52-D-report.md`, "DRAFT (mutation running)", its verdict pending when the user closed it; the reproductions `zz-e.test.ts` only in the clone, `C:/git/_rev52/packages/app-state/src/playback/zz-e.test.ts`, no copy in `C:/tmp/r52/`): N1 to N12a fixed (`zz-d.test.ts` and `findings.test.ts` 8 of 8), R1 to R5 still fixed, the Coder's two equivalent mutants confirmed equivalent; the mutation batch produced no result (`D-mut.log`); new findings from **session-store** listeners on the controller's diagnostics, E1, E1b, E2, E2b, E3, E10, E11, E12 (**E1 was marked blocking in the Reviewer's draft, accepted as a known limit by the user**); the random harness 160 000 steps, cfg7 store-listener chaos 29 failures in 56 firings; *K* K56; the listener contract and the known limits in *I*; no further remediation. Added 2026-12-23, Q5.73 (a))* | **The Reviewer, on the new diff** (remediation 4's, `03f0c2c..816f684`, in the clone `C:/git/_rev52` or a fresh one; Node only): `C:/tmp/r52/zz-d.test.ts` re-run (its five tests pass; the Coder's copy passed 5 of 5 at `816f684`), N2 and N2b re-run, the attack harness `C:/tmp/r52/zz-attack.test.ts`, and the mutation batch re-run on the new diff, ER6's and ER7's deferral points and RV7's clamp first, the two survivors the Coder reports equivalent (`pause` and `setHidden` outside `withinCommand`) confirmed or refuted; the fresh-clone gate not repeated unless the Reviewer asks; a blocking finding returns to the Planner and the user (Remediation 4's row) | — | ER7, RV7 read against the code | the attack harness, the mutation batch | C14 re-run 3 |
| H2 *(Done: —)* | **The user, by hand: the hidden tab** (*D*'s H2; stage 5.2's hidden-tab criterion; VS1, VS2), on Windows in Google Chrome, the dev server, after R; the hook is `moviemakerPlayground.playback` (`const pg = moviemakerPlayground`), the project `arm('sync')`, the control `Play movie`. Its step 1 also serves Q5.49 (a)'s "the sync pattern heard once through the controller" (*K*: *D*'s step 1 records only that the beeps are heard). The record, the user's words alone, quoted in the *Result*, with Chrome's version and the output device; what a hidden tab does to the context and the feeding worker goes to Phase 9 (Q5.42 (a)). *(Procedure, 2026-12-23, from *D*'s H2 with the names checked against `playback-hook.ts` and C11's report; the user runs it, about five minutes:* **(1)** In Windows, choose the output device and turn the speakers down. Start the dev server, `cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev` (or use one already running; reload the page), and open the URL it prints (by default `http://localhost:5173/`) in Google Chrome. **(2)** DevTools (F12), *Console* (type `allow pasting` if Chrome asks); once per page load, paste and run: `const pg = globalThis.moviemakerPlayground; const { FIXTURE_MEDIA } = await import('/@fs/C:/git/easy-movie-maker/packages/media/src/fixtures/index.ts'); const loc = {}; const jobs = await pg.jobs.start({}); for (const n of ['audio-aac-stereo-20s', 'video-h264-aac', 'video-h264-aac-660hz']) { loc[n] = await pg.media.storeMedia(n + '.bin', FIXTURE_MEDIA.find((f) => f.name === n).base64); console.log(n, (await pg.jobs.outcome(jobs, (await pg.jobs.prepareAudio(jobs, loc[n])).job)).status); }`: it logs `done` three times (an error is a finding: stop and report it). **(3)** Run `await pg.playback.arm('sync', { locations: loc })` (it answers `duration` 20000000 and `flashes` 20), click *Play movie*, and watch and listen 3 s: is each white flash seen with its beep? **(4)** About 3 s in, switch to another tab (Ctrl+T) for about 10 s, then back: did the sound stop at once when the tab was left, and was it silent while away (VS1)? **(5)** Run `copy(JSON.stringify(await pg.playback.stats()))` and paste the clipboard into the report: `state.status` should be `paused` and `state.t` near the time the tab was left. **(6)** Click *Play movie*: do picture and sound start together from that time? **(7)** Repeat (3) to (6) (re-arming with (3)'s line first) minimising the window instead of switching tab, and once more covering the window with another window without minimising (a covered window is not hidden in Chrome: record what is heard). **(8)** Recorded: the user's words alone for (3), (4), (6), and (7), the pasted JSON, Chrome's version from `chrome://version`, and the output device. *D*'s step 4 says *Play*: the controller's button is *Play movie* (*Play* is the decode stepper, Q5.48 (a)).)* | — | VS1, VS2 by hand | — | C14, R; since Q5.73 (a), R re-check 2 |
| H3 *(Done: —)* | **The user, by hand: the crossfade heard** (*D*'s H3; stage 5.2's crossfade criterion; ED2, PL2), the same set-up, `arm('crossfade')` over `video-h264-aac` and C9's `video-h264-aac-660hz`, the edits through `edit('volume')` and `edit('transition')`. *(Procedure, 2026-12-23, from *D*'s H3 with the names and the project checked against `playback-hook.ts`, `playback-projects.ts`, and C11's report; the user runs it, about five minutes. The two videos have the same picture and differ in sound only: `video-h264-aac` 440 Hz and 880 Hz, `video-h264-aac-660hz` 660 Hz and 1 320 Hz (Q5.64 (a)); the project is the first video, then the second with `transition.blend.crossfade@1` of 1 s, so the crossfade runs from about 1 s to 2 s of a movie of about 3 s:* **(1)** and **(2)** as H2's, in the same page if it is still open (the set-up block runs once per page load). **(3)** Run `await pg.playback.close(); await pg.playback.arm('crossfade', { locations: loc })` (it answers `flashes` 0 and the movie's `duration`), then click *Play movie* (the movie starts at 0, 1 s before the transition): does the first video's sound (440/880 Hz) fade out while the second's (660/1 320 Hz) fades in, over about 1 s, with no click, gap, or jump in level? Each video's audio track ends about 0.1 s before its picture and may stop with a click (Phase 4 stage 4.4, step 7): judge the rest. **(4)** Play it twice more: run `pg.playback.seek(0)`, then click *Play movie*; listen as in (3). *D*'s "once from 3 s before" cannot apply: the movie is about 3 s long and its transition starts at 1 s. **(5)** The volume edit during play: run `pg.playback.seek(0); await pg.playback.play(); setTimeout(() => pg.playback.edit('volume'), 1200)`: is the change of level heard without a stop? The hook toggles the **first** video's volume between 1 and 0.5 (*D* says the second clip's; the crossfade project has no music clip, so the hook's `edit('volume')` takes the first video clip); run the line again to toggle it back. **(6)** The transition edit during play: run `pg.playback.seek(0); await pg.playback.play(); setTimeout(() => pg.playback.edit('transition'), 500)` twice: the first toggles the crossfade from 1 s to 0.5 s, the second back to 1 s (*D*'s "lengthen"); is a gap heard (up to one fill may be, ED2, PL2, a known limit)? **(7)** Run `await pg.playback.close()`. **(8)** Recorded: the user's words alone for (3) to (6), Chrome's version from `chrome://version`, and the output device; optionally `copy(JSON.stringify(await pg.playback.stats()))` pasted after a run.)* | — | ED2 heard | — | C14, R, C9; since Q5.73 (a), R re-check 2 |
| — | **Not this stage**: the gesture check in Electron's renderer and Android's WebView (R's DR4 note). Under Q5.32 (a) the gesture is kept by AU1 and checked by T54 and T90; P writes it as a regression check into Phase 6 stage 6.4 and Phase 9 stage 9.5. Under Q5.48 (a) the user sees two play controls in the playground, *Play* (the decode stepper) and *Play movie* (the controller); no hand check is planned for the stepper, which `playback.spec.ts` keeps checking | — | — | — | — |
| P *(Done in part: step P1, this document's *Result*, §2, §6, §7, and the status line, 2026-12-23; H2's and H3's records pending the user's words; the other documents P's other steps)* | **The Planner's closing record**: every exit criterion of stage 5.2 and *H* checked on disk against the commits; then the documents below, docs-only, no build | `docs/design/phase-5-playback-and-export.md` (stage 5.2's *Result* with H2's and H3's records, §2's row, §6's lines, §7's handoff for stage 5.3, the status line); `AGENTS.md` (*Current phase*; the paragraph of what exists as code: the playback controller; *Definition of done* step 3's count and step 4's `media` spec list with `playback-controller.spec.ts` and its counts, and the fixture count under Q5.57 (a); *2026-12-23, from C13 `21c3f8a`, unless C14 measures otherwise:* browser 311 listed, `media` 199, unit 10 067 in 130 files); `docs/design/roadmap.md` (stage 5.2's status); `docs/moviemaker-architecture.md` §6 (the controller beside the store, its state outside it, Q5.18 (b); **the listener contract**, Q5.75 (a): listeners of the controller and of the session store defer any controller command they call from a notification), §8.2 (one render in flight and the replaced pending request, as built), §10.3 (the clock given audio or not, Q5.46 (a)), §10.4 (the host made by the controller from the app's factories, Q5.31 (b)), §14.1 (the playback controller's place and its Node tests; **the listener contract** for the UI's subscribers, Q5.75 (a)), and §4 only if its `app-state` row names its folders; `docs/moviemaker-glossary.md` (*Playback controller*, a term the stage introduces, and any other the *Result* uses that is missing); `.github/instructions/tests.instructions.md` (*Media tests*: the new spec, its count, its module-level `executed` counter per worker process (C13), the hook `moviemakerPlayground.playback`, `preview-clock.spec.ts` over the controller, the seventeenth fixture under Q5.57 (a); *app-state tests*: the playback fakes and the internal seam); `docs/design/phase-6-desktop-shell.md` stage 6.4 and `docs/design/phase-9-android-app.md` stage 9.5 (the gesture regression check, Q5.32 (a); H2's record for Phase 9, Q5.42 (a)). *(2026-12-23, as C14 re-run 2 measured at `03f0c2c`: browser 313 listed, 311 passed, 2 skipped, `media` 201, unit 10 089 in 130 files; these supersede the C13 counts above; C14 re-run 3's, after remediation 4, supersede them in turn; *2026-12-23, at remediation 4 `816f684`, the Coder's:* unit 10 111 in 130 files, browser expected unchanged, 313 listed, `media` 201.)* *(2026-12-23, as C14 re-run 3 measured at `816f684`, the counts P writes: unit 10 111 in 130 files; browser 313 listed (90 + 22 + 201), headed 311 passed, 2 skipped, headless 309 passed with the :673 flake and its cascade (*K* K55); and the user's answer to Q5.74 for *I*'s :673 limit.)* *(2026-12-23, Q5.74 (a) and Q5.75 (a): P also records the user's confirmation of *I*'s known limits, the :673 load flake under Q5.74 (a) and **the listener contract with its known limits** (E1, E1b, E2, E2b, E3, E10, E11, E12; the notes N3, N5, N6, N7, N9, E5; *K* K56); writes the contract into architecture §6 and §14.1 (above); and adds to `docs/design/phase-6-desktop-shell.md` stage 6.3 the revisit of the contract's known limits when the UI's subscription hooks over `useSyncExternalStore` exist.)* The specification is not edited: if §1 or §9 lacks Q5.40's end or Q5.42's hidden pause, P drafts the change for the user | — | — (no build) | R, H2, H3 |

**C14 owns the stage's definition-of-done gate**; R re-runs it headless in a fresh clone; H2 and
H3 are the user's; P runs no build. C1 to C7 are sequential (one package, and C6 and C7 share
`controller.ts`); C10 to C13 are sequential (playground files); C8 and C9 may run at any point
before C10, one at a time, never beside a session with a browser run.

**Remediation** *(added 2026-12-23, after C14's failure, *K* K51 and K52; finisher work, recorded
here rather than as rows of the table):*

- **Remediation 1** (a Coder; `c7cd6e2`, local, after `21c3f8a`; 5 files, +134/−15; notes and
  reports in `C:/tmp/c52-rem1/`): `packages/app-state/src/playback/controller.ts`
  (`PlaybackState.lastReading`, Q5.69 (a), *B3*'s note), `controller.test.ts` (+4 tests, a
  `describe` "the reading of a state change"), `index.test.ts` (the root's key list and
  type), `apps/playground/src/playback-hook.ts` (`stateLog()` reads `state.lastReading ??
  controller.readClock()`), and `apps/playground/tests/media/playback-controller.spec.ts`
  (T93's wait at :681 on `status` `playing` with the clock on `'audio'`, the assertion
  unchanged; K51 shape 1). Its checks: `pnpm format` changed nothing; `pnpm typecheck`,
  `pnpm exec tsc -b --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 10 071
  tests in 130 files (+4). Its validation with the change: full headless runs F1 and F2 each
  307 passed, 2 skipped, 2 failed (:521 shared, `mode` `'system'`, and :1015, the counters'
  consequence), F3 309 passed, the headed FH 309 passed; without it (an A/B with the
  controller and hook stashed, the spec fix kept): N1 309 passed, N2 failed :521 shared, :564
  shared (T91's window around the shorten edit caught a jump-anchor pair, K50) and :1015, N3
  failed :521 shared and :1015. So `lastReading` is innocent; :521 shared is K52. Headed
  `preview-clock.spec.ts` runs H1 to H3 and a headless P1 passed, 34 each (with a diagnostic
  copy): K51's shape 4 (:673, :1034) **not reproduced in 4 runs**, open for R and C14's
  re-run. The diagnostic specs were deleted before the commit; no assertion loosened.
- **Remediation 2** (a Coder, the spec only; `24dc182`, local, after `c7cd6e2`; 1 file,
  +52/−2; notes and reports in `C:/tmp/c52-rem2/`): Q5.71 (a) in
  `apps/playground/tests/media/playback-controller.spec.ts`: T90's case first runs an
  unasserted warm-up play (arm, click, `started`, a wait for `playing` whose failure is
  swallowed, `close()`) and then the asserted play, every assertion unchanged; a new case per
  transport, first in each `describe`, asserts the cold start's true behaviour (`ok: true`,
  `playing` reached, the clock `'audio'`, or `'system'` with `lastFallback` `'output-stalled'`
  no earlier than `HOLD_LIMIT_MS`, 2 000 ms; D7's T90 note); the counters gain `'cold'`, and
  the final check counts 7 cases per transport and 4 once. Counts: `--list` 313 (311 + 2),
  `media` 201, the spec 19; `pnpm test` unchanged, 10 071 in 130 files. Its checks after
  `pnpm format`: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`
  clean. Its validation: headless H1 311 passed, 2 skipped, 0 failed; headless H2 309 passed,
  2 failed (`preview-clock.spec.ts` :673 shared, "the clock advanced 9983.3 ms in 10004.9 ms",
  a rate error of 0.00215 over the 0.002 tolerance under load, and :1171, its consequence);
  headless H3 311 passed; headed HD 311 passed, 0 failed; `preview-clock.spec.ts` alone (R1)
  17 passed (2.8 min). T90 passed on the warm page in every run, on both transports. The cold
  case, from the click to `play()` resolving: H1 shared `'system'` 2 058 ms (fell back,
  `output-stalled`), port `'audio'` 574 ms; H2 shared `'audio'` 1 262, port 167; H3 shared
  1 073, port 283; HD shared 413, port 168: one cold shared start in four fell back, by design,
  and the case accepted it. Nothing loosened. Then **C14 is re-run once**, whole: **passed at
  `24dc182` on 2026-12-23** (the C14 row), with no failure and no re-run.
- **Remediation 3** *(added 2026-12-23, after R's review of `24dc182`, *K* K53; **Q5.72 (a)**,
  the user's choice; **done**, `03f0c2c`, 2026-12-23; its row is in the table above)*: a Coder, Node only, fixes
  R1 to R4 (ER6) and O4 (TR12), normalises `-0` (TR13), adds the tests R found missing (D14,
  F4, P5: T107 to T109; with T105, T106, and T110, the items T105 to T110), and removes the rule tags from
  the source comments of `controller.ts`, `audio-preview.ts`, and `plan-feed.ts` (S1). Its
  files: `packages/app-state/src/playback/controller.ts`, `audio-preview.ts`,
  `render-driver.ts` only if needed (the Coder decides which), `plan-feed.ts` (comments only),
  and their test files. Its own checks: `pnpm typecheck`, `pnpm exec tsc -b --force`,
  `pnpm lint`, `pnpm format:check`, `pnpm test`; notes in `C:/tmp/c52-rem3/`; one local
  commit. **Order:** the Planner's record (this note) → remediation 3 → **C14 re-run 2**
  (the gate, once, whole, headless and headed) → **R's re-check** of the fixes (the attack
  harness `C:/tmp/r52/zz-attack.test.ts` and the mutation batch re-run on the fixed code; the
  fresh-clone gate not repeated unless the Reviewer asks) → H2, H3 (the user's hand checks)
  → P. *Done 2026-12-23:* `03f0c2c`, local, after `24dc182` (its row; *C*'s as-built notes);
  `pnpm test` 10 089 in 130 files; notes and report in `C:/tmp/c52-rem3/`. C14 re-run 2
  passed at `03f0c2c` on 2026-12-23 (its row); R's re-check followed (done, *K* K54;
  remediation 4 below).
- **Remediation 4** *(added 2026-12-23, after R's re-check of `03f0c2c`, *K* K54; **Q5.73
  (a)**, the user's choice; **done**, `816f684`, 2026-12-23; its row is in the table above)*: a Coder, Node only, brings the notifications of
  the audio's background events (AU5's retire, a host failure, the poll, a recovery) and of
  the plan feed's `clearPlan` and `documentChanged` under ER6's deferral and epoch guards
  (ER7), clamps before notifying (RV7), and writes T111 to T116 (its row above). **Order:**
  the Planner's record (this note) → remediation 4 → **C14 re-run 3** (the gate, once, whole,
  headless and headed) → **R re-check 2** (`zz-d.test.ts`, the attack harness, and the
  mutation batch on the new diff) → H2, H3 (the user's hand checks) → P. It is the third
  round of fixes since C14's failure and the second since R's review: a further failure of
  C14 re-run 3 or R re-check 2 returns to the Planner and the user. *Done 2026-12-23:*
  `816f684`, local, after `03f0c2c` (its row; *C*'s as-built notes on ER7 and RV7; *D*'s
  mutation targets); `pnpm test` 10 111 in 130 files; notes and report in
  `C:/tmp/c52-rem4/`. C14 re-run 3 passed at `816f684` (its row; `C:/tmp/c52-gate4/report.md`;
  the :673 flake once, headless, passing on a re-run of the file alone; *K* K55, Q5.74);
  R re-check 2 is under way. *(2026-12-23, later: R re-check 2 **closed with notes by the
  user's Q5.75 (a)** (its row; *K* K56): the session-store listener findings E1 to E12 are
  known limits under the listener contract (*I*); no remediation 5. Q5.74 answered (a).
  Next: H2, H3, then P.)*

**Approved changes.** The Orchestrator's standing rules stop a run that edits
`eslint.config.js`, `tools/`, a `package.json`, a tsconfig, `pnpm-lock.yaml`, a Playwright
configuration, CI, or a `vite.config.ts` beyond what the user approved, or that changes a
package outside the plan. **Under the recommended answers none of those files changes** (*E*:
Q5.28 (a), Q5.29 (a)), so nothing of that list is approved. The one change outside
`packages/app-state` and `apps/playground` is C9's, and only under **Q5.57 (a)**: the generated
`packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts` and `index.ts` (and
`fixtures.test.ts` if it lists names), test material of `media` and no source of it; under
Q5.57 (a) PD2's "no file of `media` … changes" and *E*'s `packages/media/**` row read "no
source file" (*K*). C1's change to `store/state.ts`, `store/store.ts`, and their tests is inside
`app-state` but changes 5.1's accepted *B1*: it is approved by accepting *B8*, and by nothing
else. A session that finds it needs any other such file stops and reports (*E*, LR1).

**Rule tag → session.** Each of *C*'s 89 rules has one owner, the session that implements it;
tests of it may sit in other sessions (*D*'s mapping). *(Amended 2026-12-22, run 11b: was 83.)*

| Session | Rules | Count |
|---|---|---|
| C2 | RQ1 to RQ10 | 10 |
| C3 | RV1 to RV6, ER2 | 7 |
| C4 | CL1, CL4, AU2, AU3, AU4, AU5, ER4, ER5 | 8 |
| C5 | HR1 to HR4, FE1 to FE4, DP2, AU6 | 10 |
| C6 | TR1 to TR11, CL2, CL3, CL5, CL6, CL7, AU1, SB1 to SB5, ED1 to ED4, DO1, DO2, VS1, VS2, ER1, ER3 | 32 |
| C7 | EP1 to EP4, DG1 to DG4, DP1, DP3, DP4, ED5, PD1, RQ11 | 14 |
| C8 | PG5 | 1 |
| C10 | PG1, PG2, PG3, PG4, PG7 | 5 |
| C12 | PG6 | 1 |
| R | PD2 (no test; *D*'s mapping: the diff against the file lists) | 1 |
| Remediation 3 *(added 2026-12-23, Q5.72 (a))* | TR12, TR13, ER6 | 3 |
| Remediation 4 *(added 2026-12-23, Q5.73 (a))* | ER7, RV7 | 2 |
| C1, C9, C11, C13, C14, H2, H3, P | none | 0 |

**Test → session.** Each of *D*'s items T1 to T104 is written by one session. *(Amended
2026-12-22, run 11b: was T1 to T99.)*

| Session | Tests | Items | About |
|---|---|---|---|
| C1 | T85, T86 | 2 | 5 |
| C2 | T1 to T12 | 12 | 39 |
| C3 | T13 to T21 | 9 | 17 |
| C4 | T22 to T29, T38, T39 | 10 | 24 |
| C5 | T30 to T37, T40, T100 | 10 | 25 |
| C6 | T41 to T66, T78, T79, T84, T102 to T104 | 32 | 84 *(as built, `a8ed06e`: 85 + T84's net 2, so 87)* |
| C7 | T67 to T77, T80 to T83, T101 | 16 | 40 *(as built, `98fcbd5`: 50)* |
| C8 | T88 | 1 | 0 |
| C10 | T89 | 1 | 5 *(as built, `696da35`: 8)* |
| C12 | T87 (and *D*'s D6, no T number) | 1 | −27 |
| C13 | T90 to T99 | 10 | 17 (browser) |
| Remediation 3 *(added 2026-12-23, Q5.72 (a))* | T105 to T110 | 6 | 14 *(as built, `03f0c2c`: 18)* |
| Remediation 4 *(added 2026-12-23, Q5.73 (a))* | T111 to T116 | 6 | 7 *(as built, `816f684`: 22)* |
| C9, C11, C14, R, H2, H3, P | none (C9's fixture adds at least 2 browser tests by loops; H2 and H3 are *D*'s hand sessions) | 0 | — |

**Count check.** *(Recounted 2026-12-22, run 11b, from *C*'s tags and *D*'s items; the
2026-12-22 first count was 83 rules, 99 items, +177, 9 960, about 311.)* Rules: 10 + 7 + 8 +
10 + 32 + 14 + 1 + 5 + 1 + 1 = **89**, every tag of *C*'s 17 groups once (RQ 11, SB 5, TR 11,
CL 7, AU 6, HR 4, FE 4, RV 6, ED 5, DO 2, VS 2, EP 4, DG 4, DP 4, ER 5, PD 2, PG 7). Test items:
2 + 12 + 9 + 10 + 10 + 32 + 16 + 1 + 1 + 1 + 10 = **104**, T1 to T104 each once (T68 counted in
C7, its cases in T80's walk). Unit tests: 5 + 39 + 17 + 24 + 25 + 84 + 40 + 5 − 27 = **+212**,
*D*'s total (9 783 → about 9 995; files 124 → 129: four new in `app-state`, one in the
playground; C8's rename and C12's removal of `sync-check.ts`, which has no test file, leave the
count; C9's change to `fixtures.test.ts` may add cases, which C9 reports). Browser: 17 new
(C13) and at least 2 from C9's fixture, so at least 311 listed, *D*'s 309 plus C9's cases.
*(2026-12-22, as built: C8 and C9 add no unit test, 10 073 in 128 files at `38938cb`; C9 adds
exactly 2 browser tests, so 294 listed after C9 and 311 with C13's.)* *(2026-12-23, Q5.72 (a),
*K* K53: rules 89 + 3 = **92** (TR 13, ER 6), the three remediation 3's; test items 104 + 6 =
**110**, T105 to T110 remediation 3's; unit tests about +14 over 10 071; browser unchanged,
313 listed.)* *(2026-12-23, as built, `03f0c2c`: +18, 10 089 in 130 files.)*
*(2026-12-23, Q5.73 (a), *K* K54: rules 92 + 2 = **94** (RV 7, ER 7), the two remediation
4's; test items 110 + 6 = **116**, T111 to T116 remediation 4's; unit tests about +7 over
10 089, about 10 096 in 130 files; browser unchanged, 313 listed.)* *(2026-12-23, as built,
`816f684`: +22, 10 111 in 130 files.)*

##### G. Shared files (hotspots; accepted 2026-12-22)

Derived from *F*'s file lists, each file named there checked against every row. Sessions that
share a file run one after the other in the order given, never at once; so do sessions that run
a Playwright spec, because `vite preview` holds port 4173 with `--strictPort` (AGENTS.md
*Environment*). *F*'s rule stands above all of it: one Coder run at a time. One question is new
from writing this part, **Q5.58** (whether stage 5.3's plan and sessions may overlap this
stage's; §5), open; the *Others* column is written under its recommendation.

| File or area | Sessions | Others | Rule |
|---|---|---|---|
| `packages/app-state/src/store/state.ts`, `store/store.ts`, `store/store.test.ts` | C1 only | stage 5.1's accepted *B1*; stage 5.3's plan may need the store | changed only as *B8* says, once accepted (Q5.45 (a), Q5.51 (a)); C1 first in the chain |
| `packages/app-state/src/document/controller.test.ts` (and `controller.ts` only if C1 finds it needed, reported) | C1 only | stage 5.1's accepted module | as above |
| `packages/app-state/src/playback/render-driver.ts`, `render-driver.test.ts` | C2 (C6 imports it, no edit) | — | C2's alone |
| `packages/app-state/src/playback/plan-feed.ts`, `plan-feed.test.ts` | C3 (C6 imports it) | — | C3's alone |
| `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | C4, then C5 | — | sequential, C4 first. *(2026-12-22, run 11b: C4 adds ER5's audio half; C5 adds AU6 and T100.)* |
| `packages/app-state/src/playback/controller.ts`, `controller.test.ts` | C6, then C7 | — | sequential; C6 may be two commits (*F*). *(2026-12-22, run 11b: C6 adds TR11, CL6, and `readClock()` (CL7) and T102 to T104; C7 adds RQ11's internal 100 ms timeout, ER5's engine half, and T101; no new file.)* |
| `packages/app-state/src/index.ts`, `index.test.ts` | C6 only (C1 checks them unchanged) | stage 5.3's export controller (its root names, the exact list of T84) | an Orchestrator hotspot in practice (the exact export list); stage 5.3's sessions after this stage's P (Q5.58 (a)) |
| `apps/playground/src/app.tsx` | C8, C10, C11, C12, in that order | stages 5.3 and 5.4 (export in the playground) | sequential; C8 before C10 (*F*) |
| `apps/playground/src/play.ts` → `frame-stepper.ts`, `play.test.ts` → `frame-stepper.test.ts`, `decode-benchmark-play.ts` | C8 only | — | `git mv`, imports only in the benchmark |
| `apps/playground/src/media-fixtures/generate.ts`; `packages/media/src/fixtures/index.ts` (generated) and the new `video-h264-aac-660hz.fixture.ts`; `tests/media/media.spec.ts`, `tests/media/jobs.spec.ts`; `packages/media/src/fixtures/fixtures.test.ts` and `tests/media/generate.spec.ts` only if they list names | C9 only | stage 5.4's smoke fixtures, if it adds any; Phase 9's phone media | C9 alone, never beside uncommitted playground changes (the generator builds the playground); a later fixture after this stage's P; every existing module byte-identical (Q5.57 (a)) |
| `apps/playground/src/playback-controller.ts`, `playback-controller.test.ts` (new) | C10 only | — | C10's alone |
| `apps/playground/src/app-session.ts` (and `app-session.test.ts` only if its teardown cases need `dispose`, reported) | C10 only | stage 5.3 (an export beside the session) | after this stage's P (Q5.58 (a)) |
| `apps/playground/src/engine-view.tsx` | C10 only | the golden-frame and media specs depend on it | C10's smoke runs (*F*) before its commit |
| `apps/playground/src/mix-preview-check.ts` | C10, then C12 (only if it held exports only `sync-check.ts` used, reported) | — | sequential |
| `apps/playground/src/playback-hook.ts`, `playback-projects.ts` (new) | C11, then C12 (`playback-hook.ts` only; *amended 2026-12-22, run 11b, K9*: C12's file list now names it) | — | C11 first; C12 touches it only to remove what only the old hook used, and reports it |
| `apps/playground/src/sync-check.ts` (removed), `sync-play.ts`, `sync-play.test.ts` | C12 only (C2 reads `sync-play.ts` and its test to copy them, no edit) | — | the copy (C2) before the removal (C12) |
| `apps/playground/tests/media/preview-clock.spec.ts` | C12 (C11 runs it as a smoke run, no edit) | — | every assertion kept (*D*'s D6) |
| `apps/playground/tests/media/playback-controller.spec.ts` (new), `tests/media/playground.ts` (only if a helper is shared, reported) | C13 only | stages 5.3 and 5.4 may share the helper | after this stage's P |
| port 4173 (any spec run, the generator's run in C9 included) | C8, C9, C10, C11, C12, C13, C14, R: never two at once | Phase 7's runs, if any uses it (not checked) | no `vite preview` left on the port before a run |
| the dev server for H2 and H3 | H2, H3 (the user) | — | after R; no session running |
| `C:/tmp/c52-cN-notes.md`, `C:/tmp/c52-gate/` | each session its own notes; C14 the gate's folder | — | never shared |

**The Orchestrator's known hotspots** (its agent file, *Known shared-file hotspots*): under the
recommended answers **no session touches any of them**, and P, the Planner, edits only the
documents among them.

| Hotspot | In this stage |
|---|---|
| the glossary, the specification, the architecture | P only (*Playback controller* in the glossary; architecture §6, §8.2, §10.3, §10.4, §14.1, and §4 only if needed); the specification not edited, P drafts for the user (*F*'s P row) |
| `AGENTS.md`, `docs/design/roadmap.md`, this document | P only, after R, H2, and H3; Phase 7's remaining items also edit `AGENTS.md` and the roadmap: one Planner run at a time on them |
| `docs/adrs/README.md` | none (Q5.30 (a): no ADR) |
| `packages/core/src/` model, schema, migrations | none (Q5.28 (a); schema version 1 frozen) |
| the preset catalog (`packages/engine/src/catalog/`) | none: C3 imports `isKnownPreset` from `@moviemaker/engine/catalog`, a read |
| the `platform` adapter interfaces (`packages/platform/src/*.ts` outside `browser/` and `testing/`) | none (Q5.28 (a); Phase 3 Q3.2) |
| the Electron preload API | none (no Electron app; Phase 6) |
| root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | none (Q5.29 (a)) |
| `eslint.config.js`, `vitest.config.ts`, root `tsconfig.json`, `tools/lint/**` | none (*E*, LR1, LR6; Q5.29 (a)) |
| a package's `package.json` or `tsconfig.json` references | none (`app-state` already declares and references `audio`, `core`, `engine`, `media`, `platform`; the playground already declares `app-state`) |
| `tsconfig.base.json`, `tsconfig.tools.json` | none |

**Not touched by this stage** (PD2, *F*'s *Approved changes*; under Q5.28 (a) to Q5.30 (a) and
Q5.57 (a)): every file of `packages/core`, `packages/engine`, `packages/audio`, and
`packages/platform`; every source file of `packages/media` (C9's generated fixture module and
`index.ts`, test material, being the one exception, and `fixtures.test.ts` only if it lists
names); stage 5.1's accepted `app-state` modules (`session/`, `document/` other than C1's test
and its possible `controller.ts` line, `store/selectors.ts`) except C1's two flagged changes
(*B8*); the playground's `engine.worker.ts`, `mix.worklet.ts`, `mix-feed.worker.ts`,
`media-source-open.ts`, `capability-profile.ts`, `platform.ts`, and `media-plan.ts` (no row names
them; a session that needs one stops and reports); every Playwright configuration, `vite.config.ts`,
and CI workflow. R checks it with `git --no-pager diff --stat` of the stage against these lists
(PD2).

**Parallel stages and phases.** Stage 5.3 (export controller) depends on 5.1 and Phase 7 stage
7.1, not on 5.2, so the roadmap would let it run beside this stage; it would touch
`app-state`'s root and its exact export list (T84), the playground's `app.tsx` and
`app-session.ts`, `tests/media/`, the test instructions, and `AGENTS.md`'s counts, all of them
this stage's too. Under **Q5.58 (a)** its plan (docs only, the Planner) may be written once this
plan is accepted, never in the same run as another Planner edit of this document, and its
sessions start after this stage's P. Stage 5.4 depends on 5.3 and follows it. Phase 7's
remaining items work in `prototypes/` (outside the workspace) and their own document; they share
only `AGENTS.md` and the roadmap, edited by the Planner one run at a time. Not checked: whether a
Phase 7 run uses port 4173.

##### H. Exit criteria added by the plan (accepted 2026-12-22)

Written under the recommended answers, as *B* to *G* are. Stage 5.2's own criteria (§3 above)
are **not edited** by this part: the user accepts the plan first, and P edits them at the
stage's close, as stage 5.1's P did.

**Added to stage 5.2's own**, each checkable, with what proves it:

- **H-1** Every rule of *C* (89; 83 before run 11a's six, amended 2026-12-22, run 11b) is pinned
  by the test *D*'s mapping names, PD2 by R's diff;
  R's mutation targets are each killed or reported as a survivor, never explained away (R).
- **H-2** `@moviemaker/app-state`'s root exports exactly stage 5.1's names and *B1*'s new ones,
  the four constants at 45 000, 3, 3, and 100; `createPlaybackControllerWith` and the driver's,
  plan feed's, and audio's factories are not in it (T84; *E*'s LR4).
- **H-3** One compiler, one plan object per revision: the plan in the engine's `plan` message,
  `host.setPlan`'s argument, and the controller's current plan are the same object (`toBe`); a
  store change that leaves the revision sends nothing; at most one plan per frame; no render of
  a plan posted before its `plan` message (T14, T15, T16, T18; in Chrome T91's one `plan` per
  edit).
- **H-4** A `dispose` inside each await (the host's creation, `host.play()`, `stats()`,
  `context.resume()`, the frame that compiles, a held render answer) leaves no host, feeder,
  context, poll, listener, or store subscription open, and acts on nothing answered after it
  (T40, T74, T75; R's fault injection, each case a test in R's clone, reported).
- **H-5** After `dispose` every command answers as DP3 says; a controller whose session closed
  first still closes its audio; the playground disposes it before `session.close()` (T76, T77,
  T89, T95).
- **H-6** `play()` creates the context the first time and calls `resume()` before its first
  await, in the caller's task (T54; T90's click in Chrome).
- **H-7** No refusal throws; only a `t` that is not a non-negative safe integer throws
  `RangeError`, in `seek` and `scrubTo` (T78, T46).
- **H-8** The controller's files read no DOM global and import only PD1's list (T82 with the
  required scheduler passed, *B2* as amended 2026-12-22, run 11b, K7; `pnpm lint` for the
  imports).
- **H-9** No registration file changes, and no file of `core`, `engine`, `audio`, or `platform`,
  nor a source file of `media` (*G*, *Not touched*): `git --no-pager diff --stat` of the stage
  read by R and by P against *G*'s lists (PD2; *E*'s LR1).
- **H-10** The *Play in sync* driver no longer exists: `sync-check.ts` is gone, `sync-play.ts`
  has no `createSyncDriver`, and `git --no-pager grep -n -e syncPlay -e sync-check -- apps`
  prints nothing (C12's check; P searches again).
- **H-11** `preview-clock.spec.ts` runs over the controller, 17 tests, every assertion as
  written at `23b7c91` (*D*'s D6; R reads its diff, and a removed or loosened assertion fails
  this criterion).
- **H-12** The driver's 27 tests copied to `render-driver.test.ts` keep their titles and
  assertions (C2's diff against `sync-play.test.ts` at `23b7c91`, reported), and the flash-log
  case rewritten over the controller keeps its assertions (T87).
- **H-13** The stepper is renamed (`frame-stepper.ts`) with its behaviour unchanged:
  `playback.spec.ts` passes unchanged (7) and the benchmark type-checks (T88; PG5).
- **H-14** Stage 5.1's two type changes hold: a `'playback'` diagnostic is kept like the others,
  and `opened` rises only at a New, Open, or restore that succeeds (T85, T86).
- **H-15** *(Under Q5.57 (a).)* The seventeenth fixture `video-h264-aac-660hz` exists, at most
  1 MB, the fixtures within 5 MB in all, every existing module byte-identical, and `media.spec.ts`
  and `jobs.spec.ts` count 17 (C9's report: sizes, `git --no-pager diff --stat`, smoke runs).
- **H-16** `playback-controller.spec.ts` passes, 17 tests (T90 to T99 and the last test), in
  C14's headless and headed runs. *(2026-12-23, P: 19 tests as built, Q5.71 (a)'s two
  cold-start cases added by remediation 2; *K* K53 P1; *Result*.)*
- **H-17** C14's gate passes, each command reported with what it printed: `pnpm typecheck`,
  `pnpm lint`, `pnpm format:check`, `pnpm test` (about 9 995 tests in 129 files, an estimate),
  and `pnpm test:golden` headless once and headed once (at least 311 listed, *D*'s 309 plus
  C9's cases, 90 + 22 + at least 199, 2 skipped, the listing confirmed with `playwright test
  --list` before the run; amended 2026-12-22, run 11b, from about 9 960 and about 311); a
  failure under load re-run and both runs reported. R's fresh clone passes headless.
- **H-18** H2 and H3 are done by the user on Windows in Google Chrome on the dev server and
  recorded from the user's words alone, with Chrome's version and the output device.

*Added 2026-12-22, run 11b, for run 11a's rules, each only under the answer named (under
another answer the criterion drops with its rule):*

- **H-19** *(Q5.59 (a).)* The end shows the movie's last frame: a render for a playhead at
  `duration` asks the engine for `duration − 1` µs while `state.t` stays `duration` (TR11;
  T102, T19).
- **H-20** *(Q5.60 (b).)* A paused render answered `frame-skipped` `context-lost` is asked again
  every 100 ms until drawn, at most one timeout pending, cleared by any command, a new plan, a
  detach, and `dispose` (RQ11; T101).
- **H-21** *(Q5.62 (b).)* A context suspended during a run that reached `playing` on the
  `'audio'` clock pauses as `pause()` does, with no diagnostic, and the next `play()` resumes it
  in the gesture (CL6; T103).
- **H-22** *(Q5.63 (a).)* `readClock()` answers the run's clock reading synchronously, or the
  paused fallback, and the playground's hook's `read()` calls it, so `preview-clock.spec.ts`'s
  whole-reading assertions stand (CL7; T104, D6).
- **H-23** *(Q5.61 (b).)* The silences that last until `dispose` are exactly `wrong-sample-rate`,
  a refused creation's or a throwing port's `unsupported`, and `host-failed`; `unsupported` left
  by `play()`'s retries ends at the next `play()`, whose host counts against the recovery limit
  (AU6; T100, T26, T33).
- **H-24** *(Q5.55 (a).)* A throwing audio port is a refused creation (silent `unsupported`,
  `play()` resolves, the context not closed); a throwing engine port's error is rethrown
  asynchronously and the render slot freed (ER5; T39, T71).

**Moved, narrowed, or read differently: proposals for the user's acceptance, not settled.**
*(Accepted 2026-12-22 with the plan: items 1 to 10 and 12 stand as written; item 11 stays
withdrawn.)*
Each takes effect only if the user accepts the plan with the answer named; P then words it into
§3's criteria with a dated note, keeping the old text.

1. **R's DR4 note, the check in Electron's renderer and Android's WebView: moved** (Q5.32 (a)).
   This stage keeps the gesture by AU1 (T54, T90) and cannot run either platform (no app
   exists); P writes the check as a regression check into Phase 6 stage 6.4 and Phase 9 stage
   9.5. Under (b) the criterion stays open until those stages.
2. **The hidden tab: narrowed** (Q5.42 (a)). Checked by hand in Chrome on Windows only (H2);
   T99 proves the wiring only (Playwright cannot hide a page); what the context and the feeding
   worker do when hidden is recorded for Phase 9; Electron and Android are not checked here.
3. **G16's "with a test": narrowed to Node** (Q5.33 (a)). T27 to T29 pin the retries with a
   fake host; Chrome cannot provoke a resume slower than 1 s on demand (0.86 to 1.8 s measured),
   so no Chrome case asserts it; D6's fallback case covers the fall to `'system'` of a context
   suspended **before** the run reaches `playing` only (the clock's hold and fall, CL3 and CL4).
   *(Corrected 2026-12-22 on the user's decision, *K* K47: the item said the case covered "the
   suspended context's fall to `'system'`", which under Q5.62 (b) is wrong for a run that has
   reached `playing`: CL6 pauses it, T103 in Node, Phase 9 stage 9.5 on a device.)*
4. **G46: narrowed to the bound.** One render in flight is proved (T1, T10, T96); its effect on
   Phase 3 G28 (no reader per request against a refused video) follows from it, and no test
   watches the frame source.
5. **The 2026-12-18 criterion's "nothing for a plan without audio (`'system'` mode)": amended**
   (Q5.46 (a)): once a context exists the clock is `'audio'`, the processor mixing silence;
   `'system'` only when no host can run, as architecture §10.3 says. Chrome's system-mode case
   needs a controller without `audio` ports (Q5.56 (a)).
6. **"Once per revision" and the Outcome's "every revision (transient ones included)": read as
   "the latest revision, at most once per animation frame, never a copy"** (Q5.38 (b)); a
   transient revision superseded within one frame is never compiled.
7. **"The controller replaces … (`sync-play.ts` and `sync-check.ts`)": narrowed** (Q5.48 (a)):
   `sync-check.ts` and the driver go, `sync-play.ts` keeps the flash log and the render delay,
   and the stepper (`play.ts`) stays, renamed.
8. **The criterion moved from 5.1 on 2026-12-19, "the app creates the preview host": read as
   "the controller creates it from the app's factories"** (Q5.31 (b)); the worklet module and
   the feeding worker stay the app's. Its "the context and the worker are the app's: the host's
   `close` leaves both" holds for a host's replacement (HR4), but at `dispose` the controller
   closes the context and terminates the worker (DP1).
9. **"This stage's plan decides when a scrub seeks the audio":** decided under Q5.36 (a), at the
   scrub's end only (SB2, SB4); a reading, nothing moved.
10. **The crossfade heard: material added** (Q5.57 (a)): over C9's new fixture. Under (b) or (c)
    the criterion is heard on one side or as a level change only, a narrowing for the user.
11. **Q5.49 (a)'s "the sync pattern heard once through the controller"** is only H2's step 1
    ("beeps heard"), not the flash with its beep (*K*). *(Withdrawn 2026-12-22, run 11b, K11:
    *D*'s H2 step 1, as amended by run 11a, clicks *Play movie* and asks "each flash seen with
    its beep: yes or no", so Q5.49 (a) is met as worded and nothing is narrowed.)*
12. *(Added 2026-12-22, run 11b, K19.)* **The stage's text "a frame late past 45 ms dropped":
    read as "counted late and not shown again"**, as architecture §10.3 says ("counted late; no
    diagnostic reports it yet"), which beats this document: RQ7 counts a late frame and never
    posts it again, and a frame is dropped (never posted) only when a render is in flight at
    its animation frame (RQ4, `waits`), as the playground's driver does (RQ4: T1, T12; RQ7: T3,
    T6, D6). A reading, nothing moved.

Nothing else of §3's criteria is moved or left unmet; every one is in the table below.

**Stage 5.2 exit criterion → rules → tests → session.** Every criterion of §3, carried ones
included, then the added ones.

| Criterion (§3, stage 5.2) | Rules | Tests or check | Sessions |
|---|---|---|---|
| *Outcome:* play, pause, seek, scrub, latest-request-wins | TR1 to TR10, SB1 to SB5, RQ1 to RQ3 | T41 to T50, T55 to T59, T90, T92, T97 | C2, C6, C13 |
| *Outcome:* recompiles on every revision, transient ones included (proposal 6) | RV1 to RV6, ER2 | T13 to T20 | C3 |
| *Outcome:* drives the engine and mixer from the preview clock | CL1 to CL5, RQ4, RQ5 | T12, T22, T23, T51 to T53, T90 | C2, C4, C6, C13 |
| Rapid scrubbing renders only the latest time, no backlog | RQ1, RQ2, RQ3, SB2 | T8, T9, T60, T96 | C2, C6, C13 |
| Editing while playing updates picture and sound without stopping | ED1 to ED4, RV2 to RV5 | T61 to T63, T14 to T18, T91; H3 (heard) | C3, C6, C13, H3 |
| *(2026-12-09, Phase 3 G46)* bounded frame requests in flight (proposal 4) | RQ1, RQ8 | T1, T5, T10, T96 | C2, C13 |
| *(2026-12-10, MX7)* one plan object per revision to the mixer's side | RV3 | T15, T16, T91 | C3, C13 |
| *(2026-12-16, PR4)* `setPlan` once per revision (proposal 6) | RV3 | T15, T16 | C3 |
| *(2026-12-16)* when a scrub seeks the audio (proposal 9) | SB2, SB4 | T56, T58, T92 | C6, C13 |
| *(2026-12-16, PL2)* an edit's gap, a volume or fade losing nothing | ED2 | T62, T91; H3 | C6, C13, H3 |
| *(2026-12-18)* the clock is `createPreviewClock`, given audio or not (proposal 5) | CL1, CL4 | T22, T23; D6's system-mode case (Q5.56 (a)) | C4, C11, C12 |
| *(2026-12-18)* replaces *Play in sync* (proposal 7) | PG5, PG6 | T87, T88, D6; H-10's search | C8, C12 |
| *(2026-12-18, DR and LF)* one render in flight at the display instant, never a time not later than the last, late past 45 ms dropped | RQ1, RQ4 to RQ7, RQ9 | T1 to T7, T12; D6 | C2, C12 |
| *(2026-12-18)* on play and seek `host.seek(mixFrameAt(from))`, `play` when paused, `clock.start`; the clock stopped with the host (G9) | TR3, TR4, TR6, TR7 | T43, T44, T47, T48 | C6 |
| *(2026-12-18, G16)* not running after resume retried, with a test (proposal 3) | AU5 | T27, T28, T29 | C4 |
| *(2026-12-18, G14)* "playing" is the clock running | CL2, CL3 | T51, T52, T90 | C6, C13 |
| *(2026-12-18, R's DR4 note)* the gesture; Electron and WebView (proposal 1) | AU1, PG2 | T54, T90; the platform check moved to Phase 6 stage 6.4 and Phase 9 stage 9.5 | C6, C10, C13; P (the move) |
| *(2026-12-18, placed)* the hidden tab checked by hand (proposal 2) | VS1, VS2, PG3 | T66, T99; H2 | C6, C10, C13, H2 |
| *(2026-12-18, placed)* the crossfade between two videos heard (proposal 10) | ED2 (heard) | H3 over C9's fixture and C11's project | C9, C11, H3 |
| *(2026-12-16, moved from 5.1)* the host made from the app's worklet module, feeding worker, and 48 kHz context, resumed from a gesture (proposal 8) | AU1 to AU4, PG1 | T24 to T26, T54, T89, T90; `mix-preview.spec.ts` unchanged (11) | C4, C6, C10, C13 |
| *(same)* the host's issues shown once and `reopen` after the job | FE1 to FE4 | T35 to T37, T83, T94 | C5, C7, C13 |
| *(same)* a `failure` recovered with a new host; the context and worker | HR1 to HR4, DP1, DP2 | T30 to T34, T40, T74, T93, T95 | C5, C7, C13 |
| H-1 rules pinned, mutations | all of *C* | *D*'s mapping; R | C2 to C13, R |
| H-2 the root's exports | — (*B1*) | T84 | C6 |
| H-3 one plan object | RV2, RV3, RV5 | T14, T15, T16, T18, T91 | C3, C13 |
| H-4, H-5 dispose | DP1 to DP4 | T40, T74 to T77, T89, T95; R | C5, C7, C10, C13, R |
| H-6 the gesture's order | AU1 | T54, T90 | C6, C13 |
| H-7 refusals | ER1 | T46, T78 | C6 |
| H-8 no DOM global, imports | PD1 | T82; `pnpm lint` | C7, C14 |
| H-9 nothing else changes | PD2 | R's and P's diff | R, P |
| H-10 the driver gone | PG6 | the search | C12, P |
| H-11, H-12 assertions kept | PG6, RQ1 to RQ10 | D6; C2's diff; T87 | C2, C12, R |
| H-13 the stepper | PG5 | T88; `playback.spec.ts` | C8 |
| H-14 stage 5.1's types | — (*B8*) | T85, T86 | C1 |
| H-15 the fixture | — (Q5.57 (a)) | C9's report | C9 |
| H-16, H-17 the gate | — | `pnpm test:golden`, the four, `pnpm test` | C13, C14, R |
| H-18 the hand checks | VS1, VS2, ED2 | H2, H3 | H2, H3 |
| H-19 the end's picture *(added 2026-12-22, run 11b)* | TR11 | T102, T19 | C3, C6 |
| H-20 a paused render lost with the context | RQ11 | T101 | C7 |
| H-21 a context suspended during a run | CL6 | T103 | C6 |
| H-22 a synchronous clock reading | CL7 | T104, D6 | C6, C11, C12 |
| H-23 which silences last | AU6, HR3 | T100, T26, T33 | C4, C5 |
| H-24 a port that throws | ER5 | T39, T71 | C4, C7 |
| *(Added 2026-12-23, Q5.72 (a), *K* K53; through H-1, no new H item)* re-entrant listeners, a superseded host `play()` that fails, minus zero, and R's missing tests | ER6, TR12, TR13; CL4, EP3, EP4, RV6 | T105 to T110 | remediation 3 |

*(Amended 2026-12-22, run 11b: H-19 to H-24 added for run 11a's six rules; with them every one
of *C*'s 89 rules is reached through H-1 and *D*'s mapping, and the six new ones also by a row
of their own. The late-frame row above reads "dropped" as item 12 says.)*

##### I. Edge cases and known limits (accepted 2026-12-22)

The controller read as a state machine (`paused`, `starting`, `playing`, `ended`, with
`scrubbing` beside them, a host being created or not, an engine attached or not), and every
situation found checked against *C*'s rules and *D*'s tests, under the recommended answers.
Each item says what happens, what pins it, and one verdict: **handled** (rules and tests named);
**known limit** of stage 5.2, for the user to confirm, with the stage or phase that picks it up;
or a **question** of §5 (Q5.59 to Q5.62, new, open), never decided here. Where a rule as written
gives a wrong result, the item says so and proposes an amendment for *C*'s finalisation; *C* is
not edited in this run. Code read for this part at `23b7c91`: `engine`'s
`protocol/messages.ts` and `worker/engine-worker.ts`, `render/render-frame.ts`, `audio`'s
`preview-clock.ts` and `mix-preview-host.ts`, and `core`'s `edit-plan/audio-segments.ts`.

**Starting, the commands, and their races.**

- **I1 Play twice, or a click while starting.** TR2: the same promise, one `host.play`, one
  run (T42). **Handled.**
- **I2 Pause while starting, also while the host's creation is awaited.** TR4 stops the clock,
  pauses the host, cancels the frame, and settles the pending `play()` `stopped` (T44). While
  AU3's creation is awaited there is no host to pause; AU3 then gives the new host its plan and
  starts "the run waiting for it", and after a pause none waits, so nothing plays. **Handled**,
  by AU3 and TR4 read together; no test names this order. *Proposed for finalisation:* AU3 to
  say that a run waits only while `status` is `starting`, and starts at the `t` of that moment;
  T25 to gain a pause during the deferred creation.
- **I3 A seek or a scrub while starting.** TR6 restarts at the clamped `t` and settles the
  pending `play()` `stopped`, though a run follows (B4's list; the playground's `syncPlay`
  threw instead, run 3's note); SB1 stops the run and remembers it. During the host's
  creation TR6 has no host to seek; the run waiting for it starts at the seeked `t` (the
  reading I2 proposes for AU3). **Handled**; T47 covers `playing` only and is to gain a
  `starting` row, one during a deferred creation. Keeping the pending `play()` across a seek
  instead is part of accepting *B4*, not a new question.
- **I4 `play()` while hidden.** VS2 allows it. A hidden tab gets no animation frames, so CL2
  never reads `running` at a frame: `status` stays `starting` and `play()` unsettled while the
  sound may play, if the context runs hidden (H2's question). **Known limit**: the apps' UIs
  (Phase 6 stage 6.3, Phase 9 stage 9.4) decide whether anything can call `play()` while
  hidden, and Android's background is Phase 9 stage 9.5's.
- **I5 `dispose` during an await** (the host's creation, `play()`, `stats()`, a pending
  frame's compile). DP2 (T40, T75). **Handled.**

**Documents and edits.**

- **I6 A document closed, replaced, or restored while playing or mid-scrub.** DO1 (stop as
  TR4, end the scrub without a restart, SB5, settle `play()` `stopped`, `t` 0, then the new
  plan and one render) and DO2 (T59, T64, T65, T98). After Close the canvas keeps the last
  picture, the engine having no message to clear its plan: Q5.53 (a), the app hides it.
  **Handled.**
- **I7 A read-only project.** ED5: it plays, seeks, and scrubs; the controller calls no store
  action that edits, and the store refuses them anyway (5.1's RO2) (T81). **Handled.**
- **I8 Transient revisions during a gesture while playing.** RV2 coalesces them to one plan per
  frame, RV4 sends them, ED1 keeps the run; the picture follows at the next render. The sound
  follows through `setPlan` alone (ED2): a revision that changes a segment's source frames (a
  trim of the clip under the playhead, a drag that moves it) may be heard as a gap of up to one
  fill (PL2), and each such plan may make another, so a drag across the playhead can sound
  broken for its length (T17, T61, T62, T91). **Known limit**, as the 2026-12-16 criterion
  accepts it (PL2); a gapless path would be an `audio` change, planned nowhere, for the user
  to place if wanted.
- **I9 Undo or redo while playing.** ED4: edits, not document changes (T61); an undo during a
  gesture cancels it (5.1's store), one new plan. **Handled.**
- **I10 A speed change under a playing clip.** An edit: ED1, ED3 if the duration changes,
  ED2's gap (PL2) for its sound; the frame source seeks to the new source times, and the
  frames it is late for are counted (`holds`, `late`; RQ5, RQ7), never reported (DG4).
  **Known limit**, as I8.
- **I11 A render in flight when the plan changes.** The engine worker handles its messages in
  order, one at a time (`engine-worker.ts`'s queue), so the render in flight is drawn from the
  old plan and every render posted after the `plan` message from the new one (RV5). Playing,
  the old revision shows for one frame and the next corrects it: **handled**. Paused, RV6
  asks for one render at the same `t`, which waits as RQ2's pending request; when the old
  plan's `frame-ready` for that `t` comes, RQ2 drops the pending request as "the time just
  answered", so **the new plan is never drawn** until the next command. **A defect in RQ2 as
  written** (it compares times only). *Proposed for finalisation:* a request made after a
  `plan` post is never dropped as answered by a render posted before it; T9 and T19 gain that
  case (an edit while paused with a render in flight at `t`). Handled once amended.
- **I12 The plan becomes empty (the last clip removed).** Playing: ED3 and TR8 end the run at
  the next frame (`t` ≥ 0 = `duration`), `ended`, `t` 0; the next `play()` is refused
  `empty` (TR10, Q5.52 (a)). Paused: RV6 clamps `t` to 0 and draws the background (I14).
  **Handled.**
- **I13 A plan shorter than the playhead during playback** (Q5.39 (d)). ED3: the run ends at
  the next frame; a longer plan plays on past the old end (T63). **Handled.**

**The end and the duration.**

- **I14 The playhead exactly at the end.** `renderFrame` draws the visual segment with
  `start ≤ t < end` (`render-frame.ts` line 103), so at `t = duration` no layer covers the
  frame and the project background is drawn. TR8 posts nothing at `duration`, so a run that
  ends leaves its last frame on screen (Q5.40 (a)'s "the playhead staying there"); but every
  later render at the end draws the background: RV6 after an edit while `ended`, EP1 when the
  view re-attaches (a remount), TR5's seek to or past the end (clamped), and SB2's scrub to
  the end. The picture at the end so depends on how the playhead got there. **Question
  Q5.59** (§5).
- **I15 A huge duration, and the clock's duration argument.** TR3 starts every run with
  `Number.MAX_SAFE_INTEGER` (Q5.39 (d)); the clock uses the duration only to clamp and compare
  (`preview-clock.ts` lines 138, 144, 169), so its own `ended` is never reached, and
  `mixFrameAt` of any time a plan can hold stays a safe integer. The end is TR8's (T43 pins the
  argument, T49 the end). **Handled.**
- **I16 The end crossed between two frames, or reached at the display instant first.** TR8: the
  end is taken from the reading at now; a display-instant reading past the end while now is
  not counts a `hold` and posts nothing (T7, T49). **Handled.**

**Assets, the engine's answers, and prepared audio.**

- **I17 An asset missing, or refused by the decoder, during playback.** Not a skipped frame:
  the engine draws that layer as the project background, answers `frame-ready`, and posts
  `source-unavailable` (`reason` `none`, `error`, or `invalid-frame`) once per asset and reason
  until the next plan (`messages.ts`). DG3 reports it as `engine:source-unavailable:<assetId>`;
  each new plan (each edit) re-arms the engine's once, and the store replaces the diagnostic
  by its key (5.1's ST9), so a drag adds none. Its sound is the feed's issue (FE2) and 5.1's
  FI rules. RQ1 bounds the requests against a refused video to one (G46). **Handled**;
  relinking is Phase 8's (ADR-0005).
- **I18 Each `FrameSkipReason`.** `messages.ts` line 13 has four:
  - `not-initialised`: a render before the view's `init`, or after `webgl2-unavailable`; the
    worker also posts an `invalid-message` diagnostic for each. Playing, every frame posts at
    the same or a later `t` (RQ5) and is skipped, the diagnostic replaced by key, the sound
    going on with no picture. **Known limit**: no rule pauses when nothing can be drawn;
    what the user sees is Phase 6 stage 6.1's (`webgl2-unavailable`) and stage 6.3's. PG4
    attaches the view's worker after its `init` (C10 confirms the order).
  - `no-plan`: unreachable: EP1 and RV5 post the plan before any render, and without a
    document nothing is posted (DO2). **Handled.**
  - `context-lost`: I19.
  - `error`: a `render-failed` diagnostic and a skip; playing, RQ5 asks again at each frame,
    so a time that always fails freezes the picture while the sound plays on, the diagnostic
    replaced each frame. **Known limit**; Phase 6 stage 6.3 shows it.
- **I19 The engine's context lost during playback, or while paused.** The worker forgets its
  targets, posts one `context-lost` diagnostic, and skips every render until the browser
  restores the context; the restoration is silent, `context-restored` being posted only after
  the first render that succeeds (`engine-worker.ts` lines 69 to 78, 162 to 165). Playing, RQ5
  asks at every frame, so the first frame after the restoration redraws (T5): **handled**.
  Paused, one skip frees the slot and nothing asks again, so the canvas stays empty until the
  next command: **question Q5.60** (§5). The two diagnostics have different keys under DG3,
  so `engine:context-lost` stays listed after `engine:context-restored`: **known limit**,
  Phase 6 stage 6.3 decides what is shown.
- **I20 The engine worker restarted or the view remounted** (React's StrictMode, a view made
  again). EP3 and EP4 detach the old port and free its slot; EP1 posts the plan and one render
  to the new one (T67, T69, T70). **Handled.**
- **I21 An asset whose prepared audio is not ready.** FE2 passes the feed's `not-prepared` to
  the session, whose FI2 submits the job and FI3 calls the host's `reopen` when it is done;
  until then that segment is silent, the picture unaffected and the run not paused (T83,
  T94). The job's decoding competes with playback's for the processor; the frames that cost
  are counted (RQ7). **Handled.**
- **I22 A video with no audio track.** `core` gives it no audio segment (`audio-segments.ts`,
  `videoSegments`: none when the asset's `metadata.audio` is undefined, nor when its audio is
  disabled), so no feed reads it, no issue is raised, and no job runs; this settles 5.1's *K*
  item 13. **Handled.**

**The audio context.**

- **I23 A context not at 48 kHz.** AU2: closed, no host, silent `wrong-sample-rate`, one
  diagnostic, the `'system'` clock (T24); a `createContext` that throws for the option is
  Q5.55 (a) (T39). **Handled.**
- **I24 The autoplay policy.** AU1 creates and resumes the context inside the click (T54,
  T90). A `play()` called outside a gesture (a shortcut handled after an await, a test hook)
  leaves the context suspended, the host's `play()` answers `unsupported` after 1 s, AU5
  retries three times (G16), and then the sound is silent `unsupported` **until `dispose`**
  (B3), the host closed: a later real click cannot bring the sound back, and neither can a
  slow resume that ran past AU5's four tries. **Question Q5.61** (§5).
- **I25 The context suspended or interrupted during a run** (the operating system, another
  app taking the audio focus on Android, a call, a device switched, Chrome suspending it).
  **No rule covers it.** The clock holds while `context.state` is not `running`
  (`preview-clock.ts` line 173, fallback `context-not-running`), so `status` goes back to
  `starting` (CL3) and the picture stops; after the hold limit (2 s) the clock falls to
  `'system'` for the rest of the run (FB2, FB3; CL4 restarts nothing), so the picture moves
  again while the sound is silent, or plays unfollowed if the context comes back by itself.
  AU5 covers only `host.play()`'s answer at a run's start, HR a host's `failure`, and nothing
  calls `resume()` during a run; the next `play()` from a click resumes it (AU1) and runs on
  the audio clock again (the clock's `start` resets its mode). **Question Q5.62** (§5), a
  rule gap.
- **I26 The output device changed.** If the context follows the new default device (Chrome's
  behaviour is not checked here), its `outputLatency` changes; the clock subtracts the latency at each read and never reads
  earlier than before, so a longer latency is a short hold (CL3) and a shorter one a jump
  forward, the frames between not posted (RQ9). A stall past the hold limit falls to
  `'system'` for the run, as I25. **Known limit**; Phase 6 stage 6.4 (Electron) and Phase 9
  stage 9.5 (a device) run the sync pattern again.
- **I27 `outputLatency` reading 0 for about the first 0.5 s** (§7, *Traps*, seen under
  Playwright's `--mute-audio`; whether unmuted Chrome does so is not checked). The clock's
  heard time is then early by the device's latency, so the picture leads the sound by that
  latency (not measured here) for the first half-second after a context is made.
  **Known limit**; no rule; Phase 9 stage 9.5's sync check on a device.
- **I28 A slow priming.** A seek's or a resume's priming (SK3, 1 s of read-ahead) that takes
  longer than the hold limit (a slow disk, a prepared-audio job holding the processor) falls
  to `'system'` for the whole run (FB2, FB3), the sound then unfollowed; the next seek or
  `play()` restarts on the audio clock. **Known limit**; Phase 9 stage 9.5 measures it on a
  phone.
- **I29 Microphone and permissions.** None: playback records nothing and needs no permission,
  adapter, or IPC channel (Q5.28 (a)). **Handled.**
- **I30 Safari and Android's WebView.** Safari is not among the product's platforms (Electron
  on the desktop and Android, `AGENTS.md` *Project*). Android's WebView is not checked here:
  the gesture (AU1), the host's transport without cross-origin isolation
  (`chooseMixTransport` falls back to a `MessagePort`; whether the Capacitor WebView is
  isolated is not known), `visibilitychange` when the app goes to the background (VS1), and
  an `interrupted` context state on losing the audio focus (I25). **Known limit**; Phase 9
  stage 9.5 (H's proposal 1 moves the gesture's check there and to Phase 6 stage 6.4).

**Visibility, power, memory, and the session.**

- **I31 The page hidden and shown.** VS1 pauses, VS2 resumes nothing, PG3 wires it (T66, T99,
  H2). While a host exists, FE1's poll goes on through `setTimeout`, which Chrome throttles
  in a hidden tab (to 1 s and more; 5.1's *K* item 14): issues and failures are read late
  while nothing plays. **Handled**; the throttled poll a **known limit**, harmless; Electron's
  background throttling is Phase 6 stage 6.1's.
- **I32 Power.** No `KeepAwake` hold during preview (Q5.28 (a)), so a long preview may let the
  screen sleep (on Android the app is then hidden, and VS1 pauses). **Known limit**; Phase 6
  stage 6.3 or Phase 9 stage 9.5 if the user wants it (Q5.28 (b)).
- **I33 Memory during a long play.** One render in flight (RQ1); the frames are cached by
  `media`'s frame source, clamped to 5 per decoder over 2 decoders within a soft 64 MiB budget
  with a floor of three frames a slot (Phase 3 stage 3.3); the controller keeps one plan (B3)
  and the last 8 round trips and intervals (RQ6); `core`'s compiler keeps one plan per
  revision in a `WeakMap`, so the plans of revisions still in the history (up to 100) stay
  while they do. Nothing the controller holds grows per frame. **Handled**; device memory is
  Phase 9 stage 9.5's (Phase 3 Q3.25). Whether the host's anchor list (`anchors()`) is bounded
  over a long run is not checked (*K*).
- **I34 Two controllers on one session.** Nothing prevents it (*B4* has no registry). Two would
  each subscribe and compile, each make a context and a host, each register a reopen target,
  and report the same diagnostic keys over each other; HR3's limit is "per session" only with
  one. PG1 makes one, and Q5.56 (a) keeps one at a time. **Known limit**; the desktop and
  mobile apps make one (Phase 6 stage 6.3, Phase 9 stage 9.4).

**Known limits of stage 5.2** (for the user to confirm; each with the stage that picks it up):
*(Accepted 2026-12-22 with the plan, each placed as written.)*

- I4 `play()` while hidden stays `starting`, its sound possibly playing: Phase 6 stage 6.3,
  Phase 9 stages 9.4 and 9.5.
- I8 and I10 an edit that changes source frames during playback may be heard as a gap of up to
  one fill (PL2), repeated over a drag: as the 2026-12-16 criterion accepts; planned nowhere.
- I18 nothing drawable (`not-initialised`, a time that always fails `error`) plays sound with no
  picture and does not pause: Phase 6 stages 6.1 and 6.3.
- I19 `engine:context-lost` stays listed after `engine:context-restored`: Phase 6 stage 6.3.
- I26 an output device change, and I28 a slow priming, can leave a run on the `'system'` clock:
  Phase 6 stage 6.4, Phase 9 stage 9.5.
- I27 the picture leads by the output latency for the first 0.5 s of a context: Phase 9 stage
  9.5.
- I30 Android's WebView unchecked (gesture, transport, background, `interrupted`): Phase 9
  stage 9.5.
- I31 the feed poll throttled in a hidden tab: harmless; Electron's throttling Phase 6 stage
  6.1.
- I32 no `KeepAwake` during preview: Phase 6 stage 6.3 or Phase 9 stage 9.5, if wanted
  (Q5.28 (b)).
- I34 two controllers on one session are not prevented: Phase 6 stage 6.3, Phase 9 stage 9.4.
- *(Added 2026-12-23, Q5.70 (a), *K* K51 shape 3; for the user to confirm at P.)* T90's
  shared-page case (`playback-controller.spec.ts` :521) can answer `play()` with the clock's
  `mode` `'system'` under heavy CPU starvation: the clock's 2 s hold limit falls back to the
  system clock by design (reproduced 9 of 24 under 13 CPU burners and 2 workers, 0 of 15
  under 6, 0 of 120 loaded diagnostic starts). A known load flake like Phase 3 G65: the
  assertion stays; a failing run is re-run and both runs reported; planned nowhere.
  *(Superseded 2026-12-23 by Q5.71 (a) for this shape, *K* K52: it is the cold start of a
  fresh page at ordinary full-run load, not a heavy-load flake; T90 is warmed up first and the
  cold start gets its own case per transport. Q5.70 (a)'s rule, re-run and report both runs,
  still holds for shapes seen only under load, as the items below.)*
- *(Added 2026-12-23, *K* K50; for the user to confirm at P.)* T91's window of about 150 ms
  around an edit can catch one of Chrome's jump-anchor pairs on Windows (remediation 1's run
  N2: :564 shared, around the shorten edit): the window and the assertion unchanged; a failing
  run is re-run and both runs reported; whether the pairs occur on a device is Phase 9 stage
  9.5's (K50).
- *(Added 2026-12-23; for the user to confirm at P.)* Phase 3 G65: Google Chrome launched
  under load can still abort a first navigation or fail a run beyond the retrying helper:
  re-run, both runs reported, nothing loosened, the worker count unchanged; planned nowhere.
- *(Added 2026-12-23, from remediation 2's run H2; a candidate, for R and P to confirm.)*
  `preview-clock.spec.ts` :673 on the shared page, the sync pattern's clock-rate shape (a
  Phase 4 assertion ported unchanged by C12): seen in C14's headed run ("flashes with no white
  frame answered, or no beep heard", got `[15]`) and in remediation 2's headless H2 ("the
  clock advanced 9983.3 ms in 10004.9 ms", a rate error of 0.00215 over the 0.002 tolerance),
  each with :1171, its consequence; not reproduced in remediation 1's four `preview-clock`
  runs, nor in remediation 2's R1, H1, H3, and HD. A known load flake candidate like G65: the
  assertion and its tolerance unchanged; a failing run is re-run and both runs reported;
  planned nowhere unless R or P finds otherwise.
  *(2026-12-23, C14 re-run 3 at `816f684` (*K* K55): **recorded as a known load flake**, no
  longer a candidate, for the user to confirm at P under Q5.74 (open, recommended (a)).
  Three sightings since C12 in about ten full runs, never in a run of the file alone, each
  passing on a re-run: (1) C14's headed run at `21c3f8a`, the flashes shape (got `[15]`);
  (2) remediation 2's headless H2 at `24dc182`, a rate deviation of 0.00215; (3) C14 re-run
  3's headless run at `816f684`, "the clock advanced 9940.5 ms in 10010.5 ms", a rate
  deviation of 0.00699; each against the 0.002 tolerance, with :1171 as its cascade. The
  deviations vary from 0.2 % to 0.7 %, so it is not a fixed offset. The assertion is Phase
  4's, ported unchanged by C12 and never loosened; Phase 4's gate had it clean in three
  headless runs and one headed, with the old *Play in sync* driver. A failing run is re-run
  (the file alone) and both runs reported.)* *(2026-12-23: **Q5.74 answered (a)** by the
  user: accepted as a known load flake; the assertion and its tolerance unchanged; a failing
  run is re-run once, the file alone, and both runs reported; P records the user's
  confirmation.)*
- *(Added 2026-12-23, Q5.75 (a), R re-check 2, *K* K56; for P to confirm with the user and to
  write into architecture §6 and §14.1.)* **The listener contract and its known limits.**
  Listeners of the controller (`subscribe`) and of the session store must not call controller
  commands synchronously from within a notification; they defer (a microtask or the next
  frame). ER6 and ER7 stay as hardening for the cases they cover (commands, frames, audio
  events, and plan clears, for the controller's own listeners). Known limits of stage 5.2,
  each reproduced by R in Node (`zz-e.test.ts`, *K* K56), a session-store listener calling a
  command synchronously on a diagnostic the controller reports inside its work
  (`reportDiagnostic`):
  - E1: a `pause()` on `playback:play-failed` (AU5's retire): `starting` → `paused` →
    `starting`, renders posted after the pause (marked blocking in the Reviewer's draft,
    accepted by the user).
  - E1b: a `dispose()` on the same: `starting` after `dispose`, `clock.start` called, a
    notification `paused` → `starting` (DP1, DP3).
  - E2: a `pause()` on `playback:host-failed` (a poll failure with a recovery): the pause
    undone, the run goes on, renders after it.
  - E2b: a `dispose()` on the same: `startFeeder` and `createHost` after `dispose` (closed
    later), `starting`.
  - E3: a `seek()` on `playback:host-failed`, then `dispose`: 3 hosts, closes `[1, 0, 1]`, a
    host and a feeder never closed (DP1).
  - E10: a `dispose()` on the gesture refusal's diagnostic (a wrong sample rate) inside
    `play()`: `play()` never settles; `starting` after `dispose`.
  - E11: a `pause()` on `playback:host-unavailable` (`startFeeder` throwing inside `play()`):
    `play()` throws a `TypeError` (ER6's "never throws").
  - E12: a `beginScrub()` on the retire's diagnostic: `playing` with `scrubbing` true (*B3*,
    SB1).
  - Notes, unchanged: N3 (a listener removed during a delivery is still called, as 5.1's
    store), N5 (a listener toggling `play`/`pause` loops without bound), N6 (`getState()` in a
    listener answers the later state), N7 (a listener's `seek` on `documentChanged` posts one
    render against the old plan), N9 (O4's residual: a stale `unsupported` leaves the live
    run silent until the next run), and E5 (a `reportDiagnostic` that throws inside the work:
    one unhandled rejection, the retire half done; pre-existing).
  The trigger is latent: no store listener in the playground calls a playback command today
  (`app.tsx`:102, a React read; `mix-preview-check.ts`:456; the recovery panel). Revisited in
  [Phase 6](phase-6-desktop-shell.md) stage 6.3, when the UI's subscription hooks over
  `useSyncExternalStore` exist.

**Amendments proposed for *C* and *D* at finalisation** (not made here): RQ2 not to drop a
request made after a `plan` post (I11; T9, T19); AU3's waiting run started only while
`starting`, at the `t` of that moment (I2, I3; T25, T47). Each question below adds a rule
only once answered.

**Questions this part added** (§5, open): **Q5.59** the picture at the end (I14); **Q5.60**
the canvas after a context loss while paused (I19); **Q5.61** the sound after AU5's retries run
out (I24); **Q5.62** the context suspended during a run (I25).

##### J. Not in this stage (accepted 2026-12-22)

What stage 5.2 deliberately does not do, each with its reason and the stage, phase, or question
that owns it, so that no later reader takes it as covered. Written under the recommended
answers, as *B* to *I* are. An item marked **(proposed)** is a choice the user accepts with the
plan; the rest restate a placement already recorded (a §3 criterion, a roadmap stage, or an
answered question). Code read for this part at `23b7c91`: `core`'s `edit-plan/layers.ts` and
`audio-segments.ts`, `engine`'s `passes/index.ts` and `render/render-frame.ts`.

**Export (stages 5.3 and 5.4).**

- **The export controller**, its worker, `renderFrame` into `VideoEncoder`, the export
  worker's use of the mix feed and the mixer in step (`fill` then `mix` per chunk, one plan for
  the whole export), what a fill's issue or a non-zero `mix` count does to an export, one export
  at a time (Phase 3 G2), every writer closed or aborted (G50), and **`KeepAwake` held during
  export** (G12): [stage 5.3](#53-export-controller) (§3). This stage compiles only in
  `'preview'` mode and opens no writer.
- **Export presets**, the capability profile's re-probe for them (G37, G43), export waiting for
  prepared audio, and **the export smoke tests and their command**:
  [stage 5.4](#54-export-presets-and-smoke-tests); in Electron, Phase 6 stage 6.4.
- **What playback does while an export runs** (paused, refused, or left alone), and whether a
  read-only project's export (Phase 6 Q6.6, §7 *Decisions already made*) needs anything of the
  controller: stage 5.3's plan, written after this plan is accepted (Q5.58 (a)). **(proposed)**

**The product's UI (Phase 6, Phase 9, the Designer).**

- **The Preview, the Transport bar** (its **Play button**, previous and next, the time readout,
  the **scrub bar**), the **Storyboard view**, the timeline, the **Editor strip** that scrubs on
  Android, keyboard shortcuts (architecture §14.1), and every name, look, and
  wording of a playback control: [Phase 6](phase-6-desktop-shell.md) stage 6.3 (desktop),
  [Phase 9](phase-9-android-app.md) stage 9.4 (Android), and the Designer's
  [UI vocabulary](../../.github/instructions/ui-vocabulary.instructions.md); the apps' React
  hooks over the controller (Q5.6 (d): no React in `app-state`). This stage gives the commands
  and the state (*B3*, *B4*) only.
- **The playground's `Play movie` control** (`Pause movie` while starting or playing; *F*'s
  C10) and its hook `moviemakerPlayground.playback` (C11) are **test surfaces**, as 5.1's
  recovery panel is: they make the gesture for `play()` and drive the specs and H2, H3; their
  labels are not UI vocabulary names, and the stepper's *Play* beside it stays the decode check
  (Q5.48 (a)). The Designer is not asked to name them.
- **What the user sees of a refusal, a silence, or a diagnostic** (`playback:*`, `engine:*`; a
  Notice, a badge, nothing), and the plan's own diagnostics: Phase 6 stage 6.3 and Phase 9 stage
  9.4 (Q5.45 (a)); the canvas after Close (Q5.53 (a)) is the app's view, Phase 6 stage 6.3.
- **The Preview quality menu** (Auto, Full, Proxy) and proxies: no proxy is generated or chosen
  here (architecture §9, §12); Phase 8 stage 8.12 on the desktop and the Android phases.

**Playback features the stage leaves out.** None is in the specification; each, if wanted, is
a product decision for the user, placed nowhere until then.

- **A playback speed control** (preview faster or slower), **looping** (Q5.40 (a): stop at the
  end, no loop in the skeleton), and **in and out points for previewing a range**: not
  specified; planned nowhere. **(proposed)**
- **Audio while scrubbing** (a scrub sound): Q5.36 (a) keeps the audio silent during a scrub;
  planned nowhere. **(proposed)**
- **A master volume or mute for preview**: none; the **mute buttons** and **track volume** of
  the UI vocabulary's track headers belong to the timeline, Phase 8 stages 8.9 and 8.15.
  **(proposed)**
- **Hardware media keys, the Media Session API, and lock-screen or notification controls**:
  not specified; planned nowhere; on Android with Phase 9 stage 9.5 if the user wants them.
  **(proposed)**
- **Background audio**: under Q5.42 (a) playback pauses when the app is hidden and does not
  resume (VS1, VS2); playing on in the background or behind a locked screen is not planned;
  Android's background behaviour is Phase 9 stage 9.5's (architecture §13.3). **(proposed)**
- **`KeepAwake` during preview** (I32): not held (Q5.28 (a)); Phase 6 stage 6.3 or Phase 9
  stage 9.5 if wanted (Q5.28 (b)). **(proposed)**
- **A gapless sound across an edit that changes source frames** (I8, I10; PL2's gap of up to
  one fill): an `audio` change, planned nowhere. **(proposed)**

**What plays and what does not (the plan as `core` and `engine` give it at `23b7c91`).**

- **Plays:** photo and video clips with orientation, Pan & Zoom, and fit; the crossfade and Zoom
  In — Center; the music track; a video's embedded audio at its stored speed (I10); and
  **narration clips** already in a project, which `core` compiles into audio segments
  (`audio-segments.ts`) and the mixer mixes like music. No command of the eleven adds a
  narration clip, so only a project file or a test fixture has one.
- **Does not draw text:** `core` compiles captions into `CaptionLayer`s and text clips into
  `text` layers (`layers.ts`), but the engine's caption overlay passes the picture on unchanged
  (`passes/index.ts`) and a `text` layer is drawn as its background colour alone
  (`render-frame.ts`, `drawLayer`). Text layout, the `fonts` package, captions, and text
  presets: [Phase 8](phase-8-feature-widening.md) stage 8.7 (architecture §8.5). The controller
  needs no change for them: they arrive through the plan.
- **Not mixed:** ducking (`audio-segments.ts`: "Ducking is not compiled (G7)"): Phase 8
  stage 8.9. Keep pitch (`preserve`) and the speed controls: Phase 8 stage 8.8. Every other
  preset family: Phase 8 stages 8.3 to 8.6. No preset is added or changed here.

**Platforms.**

- **Electron:** its shell, adapters, IPC (none added, Q5.28 (a)), one-window rule, background
  throttling (I31), and the controller in its renderer: Phase 6 stages 6.1 to 6.3; **the gesture
  check in Electron's renderer** (R's DR4 note) and the sync pattern run again there (I26):
  Phase 6 stage 6.4, moved under Q5.32 (a) (*H*, proposal 1). **(proposed)**
- **Android:** the Capacitor app, its adapters, permissions (none, I29), the WebView's
  gesture, transport, background, and `interrupted` context (I30), the A/V offset on a device
  (I27), slow priming (I28), device memory, and seek latency: Phase 9 stages 9.4 and 9.5; the
  gesture check moved there under Q5.32 (a). Phase 7 continues alongside. **(proposed)**
- **The hidden tab outside Chrome on Windows** (Electron, Android): narrowed under Q5.42 (a)
  (*H*, proposal 2); H2 records what Chrome does, for Phase 9. **(proposed)**

**Sessions, documents, and assets.**

- **Two documents, two windows, or two controllers on one session** (I34; 5.1's Q5.22 (a)):
  one controller per session, made by the app; Electron's one-window rule is Phase 6 stage 6.1,
  the apps' single controller Phase 6 stage 6.3 and Phase 9 stage 9.4.
- **Relinking** a missing or changed asset (I17): [Phase 8](phase-8-feature-widening.md)
  (ADR-0005); here a missing asset draws as the project background and its sound is the feed's
  issue.
- **The playhead in the store** (Q5.18 (b)), a schema change, a new adapter interface, entry
  point, dependency, configuration change, or ADR: none (Q5.28 (a), Q5.29 (a), Q5.30 (a)).
  **(proposed)**
- **No change to `core`, `engine`, `audio`, `platform`, or a source file of `media`** (PD2,
  *G*): the end picture (Q5.59 (a)), the canvas after Close (Q5.53 (a)), and a lost context
  while paused (Q5.60 (b)) are handled in the controller; a gapless edit (above) and a message
  to clear the engine's plan are planned nowhere. **(proposed)**

**Documents and the user's open items.**

- **The architecture (§10.3, §14.1), the glossary, the test instructions, the roadmap, and
  `AGENTS.md`:** updated by P from what landed, after the gate, never by a session (*F*). The
  specification is not edited by this stage.
- **Stage 5.1's three items left for the user** (§7, *Do next* (2)): the specification §1 draft
  under Q5.19 (approve, amend, or reject; not applied), 5.1's *K* item 17 (a newer-schema
  recovery copy restored read-only and replaced by New and an edit without a prompt), and R's
  re-review's two small items (`recovery.ts`'s untested `recorded = undefined`; T10, the first
  write after start-up removing the record for the same file). This plan neither decides nor
  needs them; no session of stage 5.2 touches `app-state`'s document, autosave, or recovery
  code beyond *B8*'s two type changes. They are not recorded at the head of this plan.
  *(Decided 2026-12-22 by the user, as recommended: stage 5.1's *Result*, "Decisions on the
  carried items".)*
- **The decode benchmark and Phase 7's prototypes:** the benchmark is only type-checked after
  the stepper's rename (H-13), not run; the prototypes are untouched.

**Items the user accepts by accepting the plan** (each marked **(proposed)** above): *(accepted
2026-12-22 with the plan)* playback
during an export left to stage 5.3's plan; a speed control, looping, and preview ranges planned
nowhere; no scrub sound; no preview volume or mute; no media keys or Media Session; no
background audio; no `KeepAwake` in preview; no gapless edit; the Electron gesture and sync
checks moved to Phase 6 stage 6.4; the Android checks to Phase 9 stages 9.4 and 9.5; the hidden
tab checked in Chrome on Windows only; no schema, adapter, entry point, dependency,
configuration, or ADR change; no change outside `app-state` and the playground but C9's fixture.
No question is added by this part.

##### K. Not checked, and conflicts between documents and code (2026-12-22)

Gathered from the notes of every run that wrote parts *B* to *J*, and from the stage's text,
§5, and the code at `23b7c91`, in one list. Each item is either something the plan relies on
without having verified it (what was not checked, and who checks it and how), or a conflict
between two documents or between a document and the code (both sides quoted, which side the
plan follows under `AGENTS.md` *Precedence*, and who resolves it). Each is marked:
**resolved by run 11** (a defect inside this plan; the Planner's next run edits the part named
before the plan is offered for acceptance), **for the user** (a question in §5), or **known and
accepted** (stated here, accepted with the plan). No item sets the specification against the
architecture or an ADR: the specification says nothing of the transport's behaviour beyond what
stage 5.2's text already carries.

*(2026-12-23: items K46 to K56 were added after the plan's acceptance, from the sessions,
the gate, and the reviews, at the end of the list under *Not checked*, in number order; the
last, K56, records R re-check 2, closed with notes by the user's Q5.75 (a).)*

**Defects inside the plan.**

- **K1 RQ2 drops a paused request after a new plan.** *(I11.)* RQ2 posts the pending request
  "unless it asks for the time just answered"; after a new plan (ED rules) the time just
  answered was drawn from the old plan, so a paused redraw at the same time is dropped and the
  edit is not shown. **Resolved by run 11:** RQ2 gains "or the plan has changed since that
  answer"; *D*'s T9 and T19 gain the case.
- **K2 AU3 leaves a pause or a seek during the host's creation unstated.** *(I2, I3.)* AU3 says
  the run waits for the host; it does not say what a `pause()` or a `seek()` made while
  `createMixPreviewHost` is awaited does to the waiting run. **Resolved by run 11:** AU3 states
  it (a pause ends the waiting run, `status` `paused`, the pending `play()` settled `stopped`; a
  seek moves the waiting run's start, as TR6); *D*'s T25 and T47 gain the two cases.
- **K3 B3's lasting silence versus AU2.** *B3*: "once silent for `unsupported` or
  `host-failed` it stays so until the controller" is disposed; AU2 makes `wrong-sample-rate`
  last as well (T29's row: "`wrong-sample-rate` until `dispose`"). **Resolved by run 11:** *B3*
  names the three silences that last, and Q5.61's answer narrows them (K30).
- **K4 B4's `scrubTo` and `RangeError`.** *B4*'s comment says `seek` "Throws `RangeError` for a
  `t` that is not a safe integer ≥ 0"; ER1: "a non-negative safe integer throws `RangeError`, in
  `seek` and in `scrubTo`", tested by T46 (`scrubTo(-1)`, `scrubTo(0.5)`). **Resolved by run
  11:** *B4*'s `scrubTo` comment says it throws.
- **K5 B6 is silent on the host after G16's retries run out.** AU5 closes the host, terminates
  its feeder, and removes its reopen target; *B6* says nothing of it. **Resolved by run 11:**
  *B6* gains the sentence, under Q5.61's answer (K30).
- **K6 "Per session" or "per controller".** Q5.43's row: new hosts "at most 3 times per
  session"; *B6*: `PLAYBACK_MAX_HOST_RECOVERIES = 3; // Q5.43 (a): new hosts per controller`.
  One controller per session (PG1) makes them the same (HR3's note). **Resolved by run 11:**
  *B6*'s comment reads "per controller (one per session, PG1)"; the question's wording stays.
- **K7 PD1's "no DOM global" versus B2's default scheduler.** *(E's R4.)* PD1: the controller's
  files "read no DOM global (`window`, `document`, `performance`, `requestAnimationFrame`,
  `AudioContext`, `Worker`) … *enforced by `pnpm lint`*"; *B2*: "the defaults are the page's
  (`performance.now`, `requestAnimationFrame`)". And lint has no globals rule (*E*, LR5): only
  the imports are enforced; the globals are checked by T82 alone. **Resolved by run 11:** *B2*'s
  `scheduler` becomes required (the playground's wiring, C10, passes the page's), so PD1 holds
  with no exception; PD1's tag reads "imports enforced by `pnpm lint`, globals by T82"; *E*'s R4
  is closed. *(2026-12-22, run 11b: done in *B2* and *E*'s R4; the "see K7" notes run 11a left
  in PD1 and T82 now read as resolved by it.)*
- **K8 PD2 and E versus C9's fixture.** PD2: "no file of `audio`, `engine`, `media`,
  `platform`, or `core` changes in this stage"; *E* says the same of `packages/media/**`; C9
  adds `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, regenerates `index.ts`,
  and changes `fixtures.test.ts` (*G*'s C9 row); *J* already says "no change outside `app-state`
  and the playground but C9's fixture". **For the user** (Q5.57), then **resolved by run 11:**
  under Q5.57 (a), PD2 and *E* name C9's three files as the one exception, no source file of
  `media` changing.
- **K9 C12's file list lacks `playback-hook.ts`.** C12's goal: "what only `sync-check.ts` used in
  `mix-preview-check.ts` and `playback-hook.ts` goes"; its file list names `app.tsx` and
  `mix-preview-check.ts` but not `playback-hook.ts`. **Resolved by run 11:** *F*'s C12 row and
  *G*'s row for `playback-hook.ts` add C12.
- **K10 The browser total, 309 or about 311.** *D*: "292 + 17 = **309 listed** (90 + 22 +
  197)"; *F* and *H*: "about 311 listed, 90 + 22 + 199", C9's fixture adding at least one case to
  each of `media.spec.ts` and `jobs.spec.ts`, which loop over the fixtures. Not checked: how
  many cases each loop adds per fixture, and whether `fixtures.test.ts`'s per-name cases add
  unit tests (its `EXPECTED_NAMES`, lines 10 to 27, lists every name, so C9 changes it).
  **Resolved by run 11:** *D*'s browser totals read "309 plus C9's cases (at least 2)"; C9's
  report gives the numbers, and C14's gate records them.
- **K11 H2 versus Q5.49 (a).** Q5.49 (a) has the sync pattern heard once through the
  controller; *D*'s H2 step 1: "click *Play*. Listen 3 s: the beeps are heard", not the flash
  with its beep (*H*'s item 11 proposes that as a narrowing). H2 also says *Play*, where *F*
  names the playground's button *Play movie*. **Resolved by run 11:** H2's step 1 says *Play
  movie* and asks "each flash seen with its beep: yes or no"; *H*'s item 11 is then withdrawn.
- **K12 Q5.45's row names a session method that is not needed.** The row recommends "a session
  method to report it (a change to *B3*)"; the store's `reportDiagnostic` is already public
  through the session (`publicStoreOf` in `session.ts`; run 2's dated note in Q5.45's *Options*
  paragraph), and *B8* changes only `DiagnosticKind`. **Resolved by run 11:** the row gains a
  dated note, "no session method: `reportDiagnostic` is public; only `'playback'` is added".
- **K13 Q5.55 has no rule.** Q5.55 (a) (a port that throws: the audio's throw a silence
  `unsupported`, the engine's rethrown) is tested by *D* but has no rule beside ER4 ("The
  audio's rejections"). **Resolved by run 11:** *C* gains ER5 under Q5.55 (a), mapped in *D*
  and placed in *F*'s C5 and C7 rows.
- **K14 A seek while `starting` settles the pending `play()`.** TR6: "a pending `play()`
  settles `stopped`" while the run restarts; the playground's `seekSyncPlay` threw on a seek
  while starting (`sync-check.ts`, line 346: "the run has not started yet"), and
  `preview-clock.spec.ts` seeks only once the clock has passed 1 s (`untilTime`, line 786),
  so no assertion depends on either. **Known and accepted** (proposed): a caller learns of the run's
  start from `subscribe`, not from the first `play()`; the user may instead ask for the pending
  `play()` kept until the restarted run plays (a change to TR6 and *B4*).
- **K15 The plan's bookkeeping.** The heading paragraph's counts (83 rules in 17 groups, T1 to
  T99, H2 and H3, C1 to C14, Q5.27 to Q5.62) do not yet include K1, K2, K13, Q5.60's and
  Q5.62's rules (*I*), or Q5.63 (K22). **Resolved by run 11:** after its edits, the Planner
  recounts the rules, the tests and their unit and browser totals, and the questions, and
  updates the heading paragraph, *C*'s tag table, *D*'s mapping, and *F*'s placement table.

**Conflicts between documents, and between documents and the code.**

- **K16 "The app creates the preview host" versus Q5.31 (b).** The criterion moved from 5.1
  (2026-12-16): "the app creates the preview host as the playground does … and
  `createMixPreviewHost({ context, workletUrl, feeder })`"; Q5.16 (b) moved "the host's creation
  and its recovery by a new host" to this stage, and Q5.31 (b) has the controller call
  `createMixPreviewHost` from the app's factories. Both are design-document text; the plan
  follows Q5.31 (b), the later decision, and *H*'s item 8 offers the reading. **For the user**
  (Q5.31, *H* item 8).
- **K17 "The context and the worker are the app's" versus DP1.** The same criterion: "The
  context and the worker are the app's: the host's `close` leaves both"; architecture §10.4:
  "The context and the feeding worker are the app's."; DP1: `dispose()` "closes the host,
  terminates the feeder, and closes the context". The host's `close` still leaves both (HR4),
  but the controller, not the app, ends them. The architecture beats this document, so the plan
  departs from §10.4 only if the user accepts Q5.31 (b); then the Planner amends §10.4 at P
  ("the context and the feeding worker are their owner's: the app's, or the playback
  controller's from the app's factories"). **For the user** (Q5.31, *H* item 8).
- **K18 Architecture §10.3 versus the criterion on a plan without audio.** §10.3: "When there
  is no audio, the clock still runs from the `AudioContext` (the processor mixes silence); given
  no audio at all it runs in `'system'` mode"; the criterion: "given `{ audio: { context, host }
  }` when there is audio and nothing for a plan without audio (`'system'` mode)". The plan
  follows the architecture, which beats this document: Q5.46 (a) keeps `'audio'` mode once a
  context exists and reads the criterion's "a plan without audio" as "no host" (no `audio`
  ports, a refused creation). **For the user** (Q5.46, *H*'s amendment of the criterion).
- **K19 Architecture §10.3 versus the stage's text on late frames.** §10.3: "A frame answered
  more than 45 ms … after its time was heard is counted late; no diagnostic reports it yet";
  the stage's text: "a frame late past 45 ms dropped". RQ7 follows the architecture (counted,
  never posted again, no diagnostic); a frame is dropped only when no render can be posted for
  it (RQ4), which is what the playground's driver does. The stage's "dropped" is read as "not
  shown again". **Resolved by run 11:** *H* gains this reading as item 12, for the user's
  acceptance with the others.
- **K20 "Once per revision".** The criterion: the controller "calls the preview host's
  `setPlan` once per revision with that plan object", against coalescing transient revisions
  to the latest plan once per animation frame. **For the user** (Q5.38 (b), *H*'s proposal 6).
- **K21 The stepper "replaced" versus `playback.spec.ts` and the benchmark.** §7 says `play.ts`
  is "also replaced by stage 5.2"; `tests/media/playback.spec.ts` asserts its every-frame
  stepping (Phase 3 Q3.21) through the *Play* and *Pause* buttons, and the decode benchmark
  uses it. The plan keeps it, renamed `frame-stepper.ts` (C8, *H*'s item 7). **For the user**
  (Q5.48 (a)).
- **K22 `preview-clock.spec.ts` reads the clock through `syncPlay.read()`.** The spec reads a
  synchronous clock reading through the hook (`read()`, line 236; after the seek, line 794,
  `toEqual({ t: SEEK_TO_US, state: 'holding', mode: 'audio' })`; after the pause, line 849,
  `toMatchObject({ t: paused.t, state: 'paused' })`), and `sync-check.ts` gives it
  (`read: () => clock?.read() ?? { t: stoppedAt, state: 'paused', mode: 'system' }`, line 409).
  *B4*'s controller has no synchronous reading of its clock: `getState()` has `status` and `t`
  (no `holding`, no `mode`), and `stats()` is a promise whose `clock` is the clock's statistics,
  not a reading; the seam that holds the clock is internal (LR4). So D6's "every assertion as
  written" cannot hold under *B* as written. **For the user:** new **Q5.63**.
- **K23 The engine worker is the view's.** `engine-view.tsx` owns the worker and its request
  IDs (shared with `capture` and `renderAt`) and posts a `plan` on each prop change; the
  controller needs a page-side port and the IDs (*B7*). **For the user** (Q5.50 (a)).
- **K24 No document identity.** 5.1's `OpenDocument` has no field that tells a New, an Open, or
  a restore from an edit (Q5.47's document change). **For the user** (Q5.51 (a), a change to
  5.1's accepted *B1*, applied by C1).
- **K25 The system-mode Chrome case.** "A plan with no audio plays at the right speed in system
  mode" needs a controller without `audio` ports, which one controller per session (PG1) does
  not give; Q5.56 (b) would drop that browser assertion, a weakening that is the user's alone.
  **For the user** (Q5.56 (a)).
- **K26 The picture at the end.** `engine`'s `render-frame.ts` (line 103) draws a segment for
  `start ≤ t < end`, so a render at `t = duration` draws the background, not the last frame,
  where TR8 leaves the playhead. **For the user** (Q5.59 (a): render at `duration − 1` µs; no
  `engine` change).
- **K27 A context lost while paused.** `engine-worker.ts` restores a lost context silently and
  posts `context-restored` only after a render succeeds, so a paused render skipped
  `context-lost` is never asked again. No rule covers it. **For the user** (Q5.60 (b): asked
  again every 100 ms; *DG3*'s `engine:context-lost` and `engine:context-restored` stay separate
  keys, I19).
- **K28 A context suspended during a run.** No rule covers a context the system suspends after
  the run reached `playing`; `createPreviewClock` holds 2 s, then runs on `'system'`, silent.
  **For the user** (Q5.62 (b): pause as TR4; a rule in *C*'s CL group, a test in *D*).
- **K29 Stage 5.1's three items for the user.** §7, *Do next* (2), alone holds them: the
  specification §1 draft under Q5.19, 5.1's *K* item 17, and R's re-review's two small items.
  *J* says this plan neither decides nor needs them. **Known and accepted:** they stay §7's;
  the Planner carries them into §7's *State* when this plan is accepted.
- **K30 B3's lasting silence versus a later click.** *B3*: silent `unsupported` "until
  `dispose`"; AU5 closes the host after G16's three retries (and AU2 a `wrong-sample-rate`
  context, K3), so no later gesture brings the sound back. **For the user** (Q5.61 (b): the next
  `play()` makes a new feeder and host on the same context for a silence `play()`'s failures
  caused, counted in HR3; not for AU4's refused creation or a wrong sample rate). Run 11 then
  edits *B3*, *B6*, AU5, HR3, and T27 (K3, K5).
- **K31 Q5.49 (a)'s G16 case in Chrome.** Q5.49 (a) lists, in Chrome, "a suspended context
  (G16)"; *H*'s item 3 narrows G16's "with a test" to Node, Chrome taking 0.86 to 1.8 s to
  resume against the host's 1 s, so no case can provoke it on demand. **For the user** (*H*'s
  item 3, accepted with *H*; Q5.49 (a)'s wording stands as the question's).
- **K32 Text, captions, narration, and ducking.** `core` compiles caption and text layers and
  narration's audio segments; `engine`'s caption overlay passes the picture through
  (`passes/index.ts`), and a text layer is drawn as its background colour alone
  (`render-frame.ts`'s `drawLayer`); no command among the eleven adds narration; ducking is not
  compiled (`core`'s `audio-segments.ts`, line 121: "Ducking is not compiled (G7)"). So a project's text plays blank
  and narration plays only if a file holds it. **Known and accepted** (*J*; Phase 8 stage 8.7 for
  text, 8.9 for ducking).
- **K33 *Play movie* is not a UI vocabulary name.** The UI vocabulary's *Transport bar* has a
  *Play button*, a *scrub bar*, and a *Preview quality menu*; the playground's *Play movie* and
  *Pause movie* (*F*, C10) are a test surface, which the vocabulary's `applyTo` (the desktop and
  mobile apps, `ui-kit`) does not cover. **Known and accepted.**
- **K34 T94 compares no samples.** The controller's host has no tap (the tap of
  `mix-preview.spec.ts` sits behind the Phase 4 checks' host, PG7), so in Chrome the feed path is
  checked by its diagnostics and reopen, not by what is heard. **Known and accepted** (H3 hears
  it by hand).
- **K35 Status text left stale by the plan's runs.** The status line under the document's title,
  §2's row for stage 5.2, §7's *State* and its starting prompt, §6's stage log (no line for any
  of runs 1 to 10), `AGENTS.md` *Current phase*, and the roadmap's row for stage 5.2 still read
  as before the plan was begun. **Known and accepted:** updated by the Planner at the plan's
  acceptance, not now.

**Not checked.**

- **K36 Electron's renderer and Android's WebView.** Whether `play()`'s resume in the gesture
  (Q5.32 (a)) and the sync hold there (R's DR4 note): not run in this stage. **For the user**
  (*H*'s move to Phase 6 stage 6.4 and Phase 9 stage 9.5; Capacitor's WebView cross-origin
  isolation, which decides the `SharedArrayBuffer` transport, is 9.4's, `chooseMixTransport`
  falling back to a `MessagePort`).
- **K37 An output device changed during a run.** Chrome's behaviour (a suspension, a new
  latency, nothing) is not known; Q5.62 (b) covers a suspension only. **Known and accepted:**
  a known limit; on Android Phase 9 stage 9.5's device run, on desktop proposed for Phase 6
  stage 6.4's hand checks, placed by the Planner at P.
- **K38 `outputLatency` unmuted.** Playwright launches Chrome with `--mute-audio`, so no spec
  sees a real output path's latency. **Known and accepted:** H2 and H3, on the dev server,
  paste `stats()`, whose clock statistics record `outputLatency` and `baseLatency`; recorded,
  not asserted.
- **K39 `?worker&url` under Vitest in Node** (*E*'s R5). Checked: only `mix-preview-check.ts`
  imports one (line 43), and no Node test loads that file. Not checked: what Vitest does with
  it. **Known and accepted:** T89's wiring module takes the worklet module's URL as a
  parameter (*F*'s C10), so its Node test never imports it; C10's run is the check.
- **K40 The second fixture's size and picture.** Estimated from `video-h264-aac.fixture.ts`
  (79 292 bytes) against Phase 3 Q3.3's 1 MB each and 5 MB in all; the picture the generator
  draws for the new spec not read. **Known and accepted:** C9 reports both, and stops for the
  user if the budget fails.
- **K41 Port 4173.** Whether a Phase 7 prototype or `playwright.fixtures.config.ts` serves on
  4173 while the gate runs: not checked; the specs' `--strictPort` fails the run rather than
  testing another server. **Known and accepted:** C9's generator run and C14's gate run alone.
- **K42 `page.workers()` after a terminate** (T95). Whether Playwright drops a terminated
  module worker at once: not checked. **Known and accepted:** C13 reports; a wait added to T95
  is a test's wait, never a loosened assertion.
- **K43 The engine before `ready`.** `engine-worker.ts` answers a `render` before `init` with
  `frame-skipped` (`not-initialised`) and also `invalid-message`; whether the controller can
  post before the app's view has its `ready` (EP rules) is not settled by reading. **Known and
  accepted:** C7 pins it in T67 to T71, a second answer being ignored by its request ID.
- **K44 `app-session.test.ts`.** Whether C10's wiring changes any of its teardown cases: not
  read. **Known and accepted:** C10 reports; a change to it joins *G*'s C10 row.
- **K45 The test instructions' list of media specs.** Whether *Media tests* names the specs one
  by one, as `AGENTS.md` *Definition of done* step 4 does: not read. **Known and accepted:** P
  (the Planner) reads both and adds `playback-controller.spec.ts` and the counts after the gate.
- **K46 A context closed other than by AU2 or `dispose`.** *(Added 2026-12-22, from C4
  `24a59ef`.)* *B2*'s `createContext` comment says it is called "the first time and after a
  context is closed", but no rule says what the controller does with a context the system or
  the page closed (CL6 leaves `closed` out); C4 does not handle it. **Open, for C6:** C6 reports
  how its `play()` reads a `closed` context; a new rule is the user's. No rule edited.
  *(Note 2026-12-22, C6 `a8ed06e`, by reading: `play()`'s gesture resumes only a context whose
  state is neither `running` nor `closed`, so a `closed` context is ignored: no resume, no pause
  of the run, no new context. Tested only by CL6's case "does not pause a run on a closed
  context". **Still no rule**; for the user, and for R to read. No rule added.)*
- **K47 The Phase 4 fallback case against CL6.** *(Added 2026-12-22, from C12; decided by the
  user the same day.)* `preview-clock.spec.ts`'s case "with the context suspended the clock
  holds, falls to the system clock at the hold limit with t continuous, and stays there"
  suspends the context in a run that has already reached `playing`; under Q5.62 (b) and CL6 the
  controller then pauses, with no hold and no fall, so the case cannot keep its setup and
  assertions together. *H*'s item 3 and D6 said wrongly that D6's fallback case covers the
  suspended context's fall to `'system'`. Options: (a) keep Q5.62 (b) and change the case's
  setup only: the context is suspended **before** the run reaches `playing`, where the clock's
  own hold (FB1) and fall (FB2, FB3) apply (CL3, CL4), every assertion unchanged; (b) reverse
  Q5.62 to (a), dropping CL6 and T103; (c) move the check to the clock's level and drop the
  Chrome case. **Decision of the user, 2026-12-22: (a).** The departure: the case no longer
  checks a suspension mid-run in Chrome; that is CL6's, checked by T103 in Node and by Phase 9
  stage 9.5's device run. Applied as dated notes on Q5.62's paragraph (§5), CL3, CL6, D6, *H*'s
  item 3 (corrected), and *F*'s C12 row. **Known gap, for R:** the pre-`playing` suspended case
  is named by no rule, only inferred from CL3 and CL4 (T103 also checks, with fakes, that a
  suspension while `starting` is not a pause); no rule added.
- **K48 C12's departure 2: the posts before the click.** *(Added 2026-12-22, from C12,
  `9b6ec09`; accepted 2026-12-23, Q5.66 (a).)* The controller draws two pictures at `t` = 0 for the open
  document before *Play movie* is clicked (the document's own draws on attach and open) and
  counts them in `counters().posted`. The page's watch, installed before `arm`, sees them, so
  "renders posted, by the page and by the driver" equals `counters().posted` as written, but
  `expectIncreasing(watched.posts)` failed on `[0, 0, 39839, …]`. C12 changed the input, not
  the assertion: in the pattern and silent cases `expectIncreasing(watched.posts)` became
  `expectIncreasing(runPosts(watched))` and `answeredPosts(watched.posts)` became
  `answeredPosts(runPosts(watched))`, `runPosts` keeping the posts since the click (what the old
  driver-only watch saw). The Coder judged it no weakening; the standing rule is that any
  assertion change stops for the user, so it is **Q5.66** (§5): (a) accept, the watch's order
  is checked over the run's posts; (b) keep `watched.posts` and let `expectIncreasing` allow the
  open document's leading `t` = 0 draws; (c) clear the counters and the watch at the click
  through the hook. Recommended (a). Committed; one revert away. *(2026-12-23: **accepted**;
  the user answered Q5.66 (a): the watch counts the run's posts, `expectIncreasing(runPosts(
  watched))` and `answeredPosts(runPosts(watched))` stand, and posted-equals-counters over the
  whole watch is unchanged. Nothing to revert; R reads it as settled.)*
- **K49 C13's planned assertions with nothing on the page to read.** *(Added 2026-12-23, from
  C13's stopped run at `9b6ec09`; nothing written.)* T93 (the store holds `playback:host-failed`
  with `feeder-failed`) and T94 (the session's `feed` diagnostic once, nothing held or reported
  again after the reopen) read the app store's `diagnostics`, and T90 (no `playing` before the
  first `running` reading) reads a state log; the hook (`playback-hook.ts`, *B10*) has neither,
  `appSession` has only `capabilities()`, the page lists only plan and engine diagnostics, and
  the store is module-private in the built bundle. Host stats or the DOM instead would loosen
  T93 and T94; polling `state().status` against `read().state` at about 10 ms is weaker than a
  log when `playing` lasts under one interval. *F*'s C13 row does not list `playback-hook.ts`,
  so this is **Q5.67** (§5): (a) add `diagnostics()` and `stateLog()` to the hook,
  assertions as planned; (b) `diagnostics()` only, T90 polled; (c) nothing, T90, T93, and T94
  Node-only. Recommended (a). T96, T97, T98, and C10's resize reading need no hook change (D7's
  dated note). **Accepted 2026-12-23: the user answered Q5.67 (a)**; *F*'s C13 row lists
  `playback-hook.ts`, and T90, T93, and T94 are asserted as planned.
- **K50 Chrome's jump-anchor pairs on Windows.** *(Added 2026-12-23, from C13's finishing
  runs.)* In Chrome on Windows the processor posts extra `'jump'` anchors in **pairs** (+128
  frames, then offset 0: one quantum repeated, one skipped) at random times, about once per 8 s,
  even before any edit (`mix-processor.ts` line 323: `currentFrame !== mixedEndFrame` when
  `process` skipped quanta). T91's whole-run check that no anchor was added failed on both
  transports in some runs; the pairs are not caused by edits. A finding about Chrome's audio on
  Windows, not a controller defect. **Accepted 2026-12-23 (Q5.68 (a))**: T91 asserts anchors
  strictly in a window of about 150 ms around each edit and over the whole run only `'start'`
  anchors and `framesMissing` (D7's T91 note). Recorded for the device runs of
  [Phase 9](phase-9-android-app.md) stage 9.5 (whether the pairs occur there and are audible).
- **K51 C14's gate failed at `21c3f8a`.** *(Added 2026-12-23, from the gate's report
  `C:/tmp/c52-gate/report.md`, a diagnosis run `C:/tmp/c52-diag/notes.md`, and remediation
  1's two Coder runs `C:/tmp/c52-rem1/notes.md`.)* The unit and static steps passed (10 067
  tests in 130 files); the browser steps failed in timing-sensitive Chrome audio-clock
  readings, each case passing in another run; no golden-frame case failed; nothing loosened.
  Class A is the system under load, class B a spec or hook artifact. Four shapes:
  (1) `playback-controller.spec.ts` :681 (T93, "a feeding worker that ends …"), `status`
  `'starting'` instead of `'playing'`: **class B, a spec race**: the audio clock reads
  `running` about 16 ms before the controller's status flips to `playing` at the next
  animation frame, and HR2's interim `'system'` clock runs after `failFeeder()`. **Fixed in
  the spec** (uncommitted): it waits for `status` `playing` with the clock on `'audio'`, the
  assertion unchanged; validated in two full loaded runs (333 and 428 passed, with the
  diagnostic specs). (2) :521 on the `'port'` transport, T90's CL2 check ("changes to playing
  made while the clock did not read running"): **class B, a hook artifact**: `stateLog()` took
  its clock reading after the change, and the clock can flip `running` → `holding` in between
  (1 in 120 loaded starts); the hook cannot get the controller's own reading (the preview clock
  is made inside the controller; `PreviewClock.read` is live). **Q5.69 (a)**: the state carries
  that reading (*B3*'s note), a change beyond *B* approved for this purpose only. (3) :521
  shared, `play()` `mode` `'system'` instead of `'audio'`: **class A**: reproduced only under
  heavy CPU starvation (13 burner processes, 2 workers: 9 of 24), 0 of 15 under 6 burners, 0
  of 120 loaded diagnostic starts; the clock's 2 s hold limit falls back to the system clock by
  design. **Q5.70 (a)**: a known load flake like Phase 3 G65 (*I*), the assertion kept, a
  failing run re-run and both runs reported. (4) headed `preview-clock.spec.ts` :673 (the sync
  pattern, flash 15 with no white frame answered or no beep) and :1034 ("the reading before
  the hold" `holding`, expected `running`): **not reproduced** in the diagnosis; being
  investigated by remediation 1. :1007 and :1171 ("the groups ran every case") are
  consequences (per-worker counters, §7 *Traps*). Two temporary diagnostic specs
  (`tests/media/zz-diag.spec.ts`, `zz-clock.spec.ts`) are untracked and are deleted before
  remediation 1 commits. After remediation 1, **C14 is re-run once**, whole.
  *(2026-12-23, remediation 1, `c7cd6e2` (*F*, *Remediation*): shape 1's spec fix committed;
  shape 2 fixed by `PlaybackState.lastReading` (*B3*'s note); shape 3 found at ordinary load,
  not only under starvation, and its decision superseded (K52, Q5.71 (a)); shape 4 not
  reproduced in 4 runs (headed H1 to H3, headless P1, 34 passed each), open for R and C14's
  re-run; the diagnostic specs deleted. C14 is re-run once after remediation 2.)*
  *(2026-12-23, remediation 2, `24dc182`: shape 4's :673 seen once more, headless H2, as a
  clock-rate error of 0.00215 over the 0.002 tolerance; a known load flake candidate in *I*,
  for R and P to confirm.)*
- **K52 T90's shared page: the cold start beyond the hold limit.** *(Added 2026-12-23, from
  remediation 1's runs, `C:/tmp/c52-rem1/notes.md` and `report.md`.)* The case "the click on
  Play resolves `play()` with the sound on, the audio clock, …" (T90,
  `playback-controller.spec.ts` :521) is the **first** of its worker, on a fresh page: the cold
  start (the `AudioContext`, the worklet module, the feeding worker, and the 1 s priming,
  under 7 parallel workers) can exceed the preview clock's 2 s hold limit, and the clock then
  falls back to the system clock (`lastFallback` `'output-stalled'`), by design (Phase 4
  FB2); the controller is right. In 10 cold fresh-page starts under parallel load the
  `'shared'` transport fell back 4 times (`playing` arriving 2 030 to 2 065 ms after
  `starting`: the hold limit, 2 000 ms, plus one frame; the passing starts held 1.0 to
  1.95 s), the `'port'` transport 0 of 10 (176 to 1 565 ms); alone, repeated, 2 of 10 failed.
  It happens at ordinary full-run load, in 4 of remediation 1's 7 full runs (F1, F2, N2, N3 of
  F1 to F3, FH, and N1 to N3), so Q5.70 (a)'s reading (a
  load flake seen only under heavy starvation) was wrong for this shape. **Q5.71 (a)**
  (2026-12-23): T90 keeps its assertion strict after an unasserted warm-up play, and a new
  case per transport asserts the cold start's true behaviour (D7's T90 note); remediation 2.
  *(2026-12-23, as built by remediation 2, `24dc182` (*F*, *Remediation*): T90 passed on the
  warm page in all four validation runs (H1 to H3 headless, HD headed), on both transports;
  the cold case passed in each, one cold shared start in four falling back (H1, 2 058 ms,
  `output-stalled`), the others on `'audio'` (shared 413 to 1 262 ms, port 167 to 574 ms).
  C14 is re-run once.)*
- **K53 R's review of `24dc182`.** *(Added 2026-12-23, from the Reviewer's reports
  `C:/tmp/r52-A-report.md` and `C:/tmp/r52-B-report.md`, its tests in `C:/tmp/r52/`
  (`findings.test.ts`, `zz-repro.test.ts`, `zz-order.test.ts`, `zz-attack.test.ts`), and its
  clone `C:/git/_rev52`.)* Part A: the fresh-clone gate headless passed (install, typecheck,
  lint, `format:check`; `pnpm test` 10 071 in 130 files; `--list` 313, 90 + 22 + 201;
  `pnpm test:golden` headless 311 passed, 2 skipped, 4.2 min, no failure, no re-run); **the
  headed run was not repeated by the Reviewer** (C14's re-run's stands); assertion integrity
  passed; every exit criterion met in code and tests but the hand checks (H2, H3, H-18). Part
  B: 60 000 random fault-injection steps in three configurations (failures only with a
  re-entrant listener); 110 mutants, 94 killed, 16 survivors (11 equivalent, K4 and K39
  equivalent with a note, 3 missing tests). **No blocking finding; five should-fix.** The user
  chose **Q5.72 (a)** on 2026-12-23: remediation 3 (*F*), then C14 re-run 2 and R's re-check.

  | # | Finding | Severity | Rules | Under Q5.72 (a) |
  |---|---|---|---|---|
  | 1 (R1 to R4) | A listener that calls a command while another command changes the state: `play()` throws a `TypeError` (R1, a `pause` on `starting`); `playing` with `scrubbing` true (R2); a seek undoes a pause (R3); a render posted after the pause (R4) | should-fix | TR1, ER1, TR4, *B3*'s `subscribe`, ST6 | fixed by remediation 3; new rule ER6; T105 |
  | 2 (O4) | A seek while `host.play()` is pending, then `unsupported`: the host stays counted as playing, no later `host.play()`, the run silent with no diagnostic and no retry until the next pause or play | should-fix (a gap between TR6 and AU5, not a breach of one rule) | TR3, TR6, AU5, G16 | fixed by remediation 3; new rule TR12; T106 |
  | 3 (D14) | The render driver's `abandon()` keeping the pending request: the mutant survived (a stale render after a re-attach); the code is correct | should-fix (a missing test) | EP3, EP4 | T107 |
  | 4 (F4) | RV6 from `ended` with a shorter plan: the mutant keeping `ended` survived; two readings | should-fix (a missing test) | RV6 | the literal reading **confirmed by the user 2026-12-23** (shorter: `paused` at the new `duration`; longer: `paused` at the old `t`; same: `ended`, R's O13); T108 |
  | 5 (P5) | CL4: a mutant restarting the run when the clock falls after `playing` survived all four playback test files | should-fix (a missing test) | CL4 | T109 |
  | S1 | Rule tags in source comments (`controller.ts` about 22 lines, `audio-preview.ts` 17, `plan-feed.ts` 5), against the test instructions' *app-state tests* ("not written in source comments") | should-fix | the test instructions | removed by remediation 3; the test titles keep their tags |
  | R5 | `seek(-0)` and `scrubTo(-0)` accepted, `state.t` becoming `-0`; the render posts 0 | note (still integer 0, ADR-0003) | ER1 | normalised by remediation 3; new rule TR13; T110 |
  | O6 | RQ11's retry timer firing after `setDocument` but before the frame's flush posts one render at 9 s of the old document; the new plan and a render at 0 follow at the frame | note | RQ11, DO1 | a known limit; no change |
  | P6 | ER4: a `context.resume()` that rejects is caught only by Vitest's unhandled-rejection error, by no assertion | note (a weak catch) | ER4 | a known limit; no change |
  | S2 to S4 | `rethrowLater` written twice and inline once (the global `setTimeout` outside PD1's list, not a violation, R's answer to ER5's "to confirm at R"); five `describe` titles without a rule tag; DG2 and PG1 to PG7 in no test title | notes | \u2014 | none |
  | P1 | H-16 says 17 tests; 19 were built (Q5.71 (a)) | note | H-16 | **P** words H-16 as 19 tests |
  | P2 | The fallback case resumes through `context.resume()` (K47); AU5's retry not exercised in Chrome (Node T27 to T29 only) | note | AU5 | known (K47) |

  Not checked by R: a headed run, Chrome or a device for part B (Node only), the other Coder
  survivors (M51, M60, M91, M111, M121, M57, M125). K51's shape 4 (headed :1034) and *I*'s :673
  candidate were not seen (R ran headless once, without a failure).

  *(2026-12-23, remediation 3 done, `03f0c2c`: findings 1 and 2, S1, and R5 fixed under ER6,
  TR12, and TR13; findings 3 to 5 (D14, F4, P5) now pinned by T107 to T109; 18 tests;
  `pnpm test` 10 089 in 130 files. R's re-check follows C14 re-run 2.)*
- **K54 R's re-check of `03f0c2c`.** *(Added 2026-12-23, from the Reviewer's
  `C:/tmp/r52-C-report.md` (a draft marked "mutation pending", unchanged when this was
  written) and `C:/tmp/r52-C.md`, its reproductions `C:/tmp/r52/zz-d.test.ts` (5 tests, all
  failing at `03f0c2c` and at `24dc182`'s sources), and its clone `C:/git/_rev52`; Node
  only.)* Earlier findings: R1 to R5 and O4 fixed (TR12: host plays 2), D14 and F4 pinned
  (T107, T108); O6 unchanged (a note). The mutation batch was unfinished: of its partial
  results, ER6's command deferral of `dispose`, `pause`, `beginScrub`, and `endScrub` (E13,
  E15 to E17) survived, `play`'s (E14) and the epoch mutants (E10, E11) were killed; P5's
  verdict waits for it. **Five new findings**, all pre-existing (identical at `24dc182`). The
  cause: the audio's background events (AU5's retire, `hostFailed`) notify through
  `refreshSound` outside a command and then call `beginSystem` or `beginCreation` whatever
  the listener did; the feed's `clearPlan` notifies before its clamp. The user chose
  **Q5.73 (a)** on 2026-12-23: remediation 4 (*F*), then C14 re-run 3 and R re-check 2. This
  is the third round of fixes since C14's failure: a further failure returns to the Planner
  and the user.

  | # | Finding | Severity | Rules | Under Q5.73 (a) |
  |---|---|---|---|---|
  | N1 | A listener's `pause()` on AU5's retire silence: `starting` → `paused` → `starting`, then `playing`, renders posted after the pause with no command | blocking candidate (R) | TR4 (last sentence), ER6, *B3* | fixed by remediation 4; new rule ER7; T111 |
  | N1b/N2 | A listener's `dispose()` on the retire silence: after `dispose`, `clock.start` and `status` `starting`, a notification `paused` → `starting` (N1b); on a poll failure with recovery, also `startFeeder` and `createHost` after `dispose`, though closed after (N2; DP2's cleanup holds) | blocking candidate | DP1, DP2, DP3 | ER7; T112 |
  | N2b | N2's poll failure, a listener's `pause()`: `playing` → `paused` → `starting` → `playing`, the pause undone (N2c, a pause on `runStarted`'s change, holds) | blocking candidate | TR4, ER6 | ER7; T113 |
  | N11 | A listener's `seek()` on the host-failure silence: 3 hosts, closes `[1, 0, 1]` after `dispose`: one host and one feeder never closed | blocking candidate | DP1 ("each fake's close count is 1"), HR1 | ER7; T114 |
  | N12 | A listener's `endScrub()` on the emptied plan's change inside a frame: `{ starting, t 48 000, duration 0 }` | blocking candidate | *B3* (`t` in `[0, duration]`), ER6 at a frame, TR10 | ER7, new rule RV7; T115 |
  | N12a | No listener command: emptying the sequence while paused at 2 s notifies `t` 2 s with `duration` 0 (`clearPlan` notifies before the clamp) | blocking candidate | *B3* | RV7; T116 |
  | N3 | A listener removed by an earlier listener during the same delivery is still called | note (as 5.1's store) | *B3*'s `subscribe` | none |
  | N4 | A throwing listener: both notifications reach the other listener, rethrown once per call | OK | ER3 | none |
  | N5 | A listener toggling `play`/`pause` on every change loops without bound | note (listener-made; the store has the same property) | ER6 | none |
  | N6 | `getState()` inside a listener for a queued change answers the later state | note (the store's queue behaves the same) | ER6 | none |
  | N7 | A listener's `seek` on the feed frame's `documentChanged` posts a render at 5 s against the old plan, then the plan at 1 s; final `paused` at 1 s | note (like O6) | RQ11, DO1 | none |
  | N8, N10 | No `-0` in `t` or a render (R5 fixed); no stale render from a listener's `seek`, `play`, `dispose`, or `beginScrub` on `onFrame`'s `playing` | OK | TR13, ER6 | none |
  | N9 | O4's residual: the run live when a stale `unsupported` answers stays `playing`, silent (`not-started`), host plays 1, no diagnostic until the next run | note (TR12 as written accepts it) | TR12 | none |
  | H1 | The hook-style reading `lastReading ?? readClock()` of `play()`'s `starting` change now reads the started run's clock (on the `'system'` clock: `running`; before remediation 3: `paused`) | note, latent: the specification is not affected today (only the warm gesture case asserts readings before the first `playing`, after requiring mode `'audio'`, and the real audio clock reads `holding` until a `'start'` anchor) | ER6, CL7, *B3*'s `lastReading` | for the Chrome spec and the hook to keep in mind; no change |

  *(2026-12-23, remediation 4 done, `816f684`: N1, N1b/N2, N2b, N11, N12, and N12a fixed under
  ER7 and RV7 (T111 to T116 and the audio-preview and plan-feed cases, 22 tests); R's
  `zz-d.test.ts` passes 5 of 5 and `findings.test.ts` 3 of 3; ER6's deferral mutants: E13,
  E14, E16, E17 killed, `pause` (E15) and `setHidden` reported equivalent with their reasons
  (*D*'s mutation targets); `pnpm test` 10 111 in 130 files. N3, N5, N6, N7, and N9 remain
  notes, and H1 stays a latent note (remediation 4 stamps a `starting` from a late restart or
  a retire with a `lastReading` taken microseconds later). C14 re-run 3 and R re-check 2
  follow.)*
- **K55 C14 re-run 3 at `816f684`: passed, with the :673 clock-rate flake.** *(Added
  2026-12-23, from the Coder's `C:/tmp/c52-gate4/report.md`.)* The static steps and
  `pnpm test` (10 111 in 130 files) passed; the headed run passed (311, 2 skipped); the
  headless run failed 2 of 313: `preview-clock.spec.ts` :673 shared ("the clock advanced
  9940.5 ms in 10010.5 ms", a rate deviation of 0.00699 over the 0.002 tolerance; the
  assertion at :509, reached from :701) and :1171, its cascade (per-worker counters, §7
  *Traps*); the file re-run alone passed 17 of 17. Every `playback-controller.spec.ts` case
  passed in both full runs, so remediation 4 broke nothing in Chrome. It is the third
  sighting of the :673 shape since C12 in about ten full runs (C14's headed run, flashes
  `[15]`; remediation 2's H2, 0.00215; this run, 0.00699), never in a run of the file
  alone, always passing on a re-run; the deviations vary from 0.2 % to 0.7 %, so it is not
  a fixed offset. The assertion is a Phase 4 assertion ported unchanged in C12, never
  loosened; **for the user at P:** Phase 4's gate had it clean in three headless runs and
  one headed, with the old *Play in sync* driver, so whether the controller's frame loop or
  the hook's recorders add load that distorts the sampling of the sync pattern is not known.
  Recorded in *I* as a known load flake; **Q5.74** (open, recommended (a)) asks how it is
  treated. Not checked: the cause; whether it occurs on a device or another GPU.
  *(2026-12-23: the user answered Q5.74 (a); *I*'s item.)*
- **K56 R re-check 2 of `816f684`: closed with notes by the user's Q5.75 (a).** *(Added
  2026-12-23, from the Reviewer's findings log `C:/tmp/r52-D.md` and its draft report
  `C:/tmp/r52-D-report.md` ("DRAFT (mutation running)", unchanged since 16:19 when this was
  written, 19:23), in the clone `C:/git/_rev52` at `816f684`; Node only.)* The reproductions
  of the new findings are `zz-e.test.ts`, **only in the clone**, at
  `C:/git/_rev52/packages/app-state/src/playback/zz-e.test.ts` (untracked, beside
  `zz-attack.test.ts`, `zz-c.test.ts`, `zz-d.test.ts`, `zz-order.test.ts`, `zz-repro.test.ts`,
  and `findings.test.ts`); `C:/tmp/r52/` holds no copy of it, only its outputs (`D-new.txt`,
  `D-new2.txt`, `D-new3.txt`, their `-03f0c2c` twins, `D-zz-out.json`, `D-zz.log`). **The
  verdict was pending**: E1 was marked blocking in the Reviewer's draft; the user accepted it
  as a known limit (Q5.75 (a)), so no third round followed. **The mutation batch produced no
  result** (`D-mut.log`: five "stdout is not a tty" lines, then `ALLDONE`; bare `node` under
  Git Bash, §7 *Traps*), so remediation 4's mutation record (37 mutants, 35 killed) is the
  Coder's alone. What R checked:
  - Earlier findings: `zz-d.test.ts` (N1, N1b/N2, N11, N12, N12a) and `findings.test.ts`, 8 of
    8 pass (all failing at `03f0c2c`); R1 still fixed (`zz-repro`'s old-throw assertion now
    fails, as it should), R2 to R5 fixed; `zz-c`: N1, N1b, N2, N2b fixed (paused, no renders,
    no `clock.start` or `startFeeder` after `dispose`), N11 fixed (closes `[1, 1]`), N7
    changed (a plan at 1 s, a render at 0, then a render at 999 999 µs after the answer: E4,
    OK); N3, N5, N6, and N9 unchanged notes; `zz-order` O1 to O16 as at `03f0c2c` (O6 a note).
  - The Coder's two equivalent mutants confirmed equivalent: `pause` outside `withinCommand`
    (`setState` is `pauseRun`'s last effect, `t` computed before) and `setHidden` outside it
    (after `pauseRun` a listener's `beginScrub` sets `scrubResume` false; the trailing reset a
    no-op).
  - The hook and the spec, by reading: `stateLog()` filters sound-only changes; audio-event
    notifications arrive after `clock.start` in the same task; no new risk to CL2's checks or
    the edit and scrub cases.
  - **New findings, a session-store listener** calling a command synchronously on a diagnostic
    the controller reports inside its work (`reportDiagnostic` notifies the store at once, so
    the command runs nested at depth 2 and the work then goes on): E1, E1b, E2, E2b, E3, E10,
    E11, E12, as *I* lists them; E1, E3, and E10 identical at `03f0c2c`'s sources (pre-existing).
    E4, E6b, E7, E8, E9 OK. E5 a note (a throwing `reportDiagnostic` inside the work: depth
    restored, one unhandled rejection, the retire half done; pre-existing).
  - **The random harness** (`zz-attack.test.ts` with three new configurations: cfg5 audio
    chaos with re-entrant listeners, cfg6 audio chaos with chaos and throwing listeners, cfg7
    store-listener chaos): 8 configurations × 100 seeds × 200 steps = **160 000 steps**; cfg0
    to cfg4 (100 000 steps) and cfg6 no failure; cfg5 one, a harness artefact (RQ5, seed 208
    step 45: `newDocument`'s stopped redraw at 0, then a listener's `play()` without
    `clock.start`); **cfg7: 29 failures in 56 firings**: `play()` threw a `TypeError` 13 times
    (E11), `scrubbing` while `starting`, `playing`, or `ended` 10 (E12), `starting` after
    `dispose` 5 (E1b), a `play()` never settled 1 (E10); 4 unhandled "scripted stats"
    rejections are the harness's own `void controller.stats()`.
  - The trigger is latent: the playground's store listeners (`app.tsx`:102, a React read;
    `mix-preview-check.ts`:456; the recovery panel) call no playback command.

  The user chose **Q5.75 (a)** on 2026-12-23: **the listener contract** (*B3*'s note, ER6's
  and ER7's notes): listeners of the controller (`subscribe`) and of the session store must
  not call controller commands synchronously from within a notification; they defer (a
  microtask or the next frame). ER6 and ER7 stay as hardening for the cases they cover; E1,
  E1b, E2, E2b, E3, E10, E11, E12 and the notes N3, N5, N6, N7, N9, and E5 are known limits
  of stage 5.2 (*I*), revisited in Phase 6 stage 6.3; no further remediation. P writes the
  contract into architecture §6 and §14.1. Not checked: the mutation batch on
  `03f0c2c..816f684`; whether a fix through the deferral would uncover another layer (Q5.75
  (b)'s expectation).

**Settled by reading** (no item): architecture §8.2 ("dropping stale requests is the playback
controller's job"; one render at a time during play) and §14.1 ("scrub with latest-request-wins")
agree with RQ1 to RQ10; §10.3 and §10.4 differ only as K17 to K19 say; `MIX_HOST_MAX_ANCHORS` is
16, so `anchors()` is bounded (I33); `preview-clock.spec.ts` never asserts the clock `ended`, so
Q5.39 (d)'s `Number.MAX_SAFE_INTEGER` duration changes no assertion; `fixtures.test.ts`'s
`EXPECTED_NAMES` (lines 10 to 27) lists every fixture and `generate.spec.ts` lists none (it
rewrites `index.ts` from the modules on disk), so C9 changes the first only; `syncPlan` and
`tonePlan` are used only by `mix-preview-check.ts` and `sync-check.ts`; `selectors.ts` exists;
the playground's *Play* and *Pause* buttons are matched by `playback.spec.ts`'s
`^(Play|Pause)$`, so the controller's buttons are named *Play movie* and *Pause movie* (*F*).

#### Result (2026-12-23; Implemented)

*(Implemented, not Complete: awaiting the user's hand checks H2 and H3 and the user's report of
CI's green run of the pushed head `816f684`. Written by P, step P1, on 2026-12-23: documents
only, no build. Each session's own record stays in its *F* row, *F*'s *Remediation*, and *K*
K46 to K56; this part sums them up and replaces none of them.)*

**Commits.** Seventeen, one local commit per session: C1 `47893da`, C2 `bfe8036`, C3
`622ccdf`, C4 `24a59ef`, C5 `bd307fb`, C6 `a8ed06e`, C7 `98fcbd5`, C8 `bb3cc5a`, C9 `38938cb`,
C10 `696da35`, C11 `654f71e`, C12 `9b6ec09`, C13 `21c3f8a`, remediation 1 `c7cd6e2`,
remediation 2 `24dc182`, remediation 3 `03f0c2c`, remediation 4 `816f684` (read with `git
--no-pager log --oneline 23b7c91..HEAD`; `git rev-list --count 23b7c91..816f684` prints 17).
The user had them pushed on 2026-12-23 with stage 5.1's closing record `23b7c91`: 18 commits,
`6f2873a..816f684`; `origin/main` is `816f684`. The stage's records in this document since the
plan's acceptance are uncommitted. `git --no-pager diff --stat 23b7c91..816f684`: 39 files,
+12 478/−1 325.

**What landed in `packages/app-state`** (all in `src/playback/` but the store's two types):

- `render-driver.ts` (C2): the render path ported from the playground's `createSyncDriver`,
  its 27 tests copied with their assertions unchanged: one render in flight, the single
  pending request replaced by a later one, the lead, late frames counted and not posted again,
  the floor of a run, the counters; `PLAYBACK_LATE_AFTER_US` (45 000) and `PlaybackCounters`.
- `plan-feed.ts` (C3, remediation 4): the store's revisions to plans: one subscription, one
  `createCompiler` in `'preview'` mode with `isKnownPreset` from `@moviemaker/engine/catalog`,
  the latest revision compiled at most once per animation frame, one plan object sent to the
  engine and to `host.setPlan`, the paused redraw, and a stopped playhead settled before a plan
  is sent (RV7).
- `audio-preview.ts` (C4, C5, remediations 3 and 4): the context at 48 kHz made in the
  gesture, the feeder and the host made from the app's factories, the clock `'audio'` or
  `'system'`, G16's retries (`PLAYBACK_MAX_PLAY_RETRIES`, 3), a failed host replaced on the
  same context (`PLAYBACK_MAX_HOST_RECOVERIES`, 3), the feed poll (`PLAYBACK_FEED_POLL_MS`,
  100) and its issues reported once, the live host the session's reopen target; every step
  after an await runs inside the controller's `withinCommand` (ER7).
- `controller.ts` (C6, C7, remediations 1, 3, and 4): `createPlaybackController`: play, pause,
  seek, the scrub, the end, edits while playing, document changes, `setHidden`, the clock's
  states, `attachEngine` and its detach, engine diagnostics, `dispose`, `readClock()` (CL7);
  `PlaybackState.lastReading` (remediation 1, Q5.69 (a): the clock reading of the latest change
  of status, scrubbing, or duration); notifications delivered at the end of the outermost
  command or work (ER6, ER7); `-0` taken as `0` (TR13).
- **The root's names as built** (`src/index.ts`; C6, checked by T84 in `src/index.test.ts`),
  added to stage 5.1's: the value `createPlaybackController`; from `playback/controller` the
  types `PlaybackAnswer`, `PlaybackController`, `PlaybackEnginePort`, `PlaybackOptions`,
  `PlaybackRefusal`, `PlaybackScheduler`, `PlaybackSession`, `PlaybackStart`, `PlaybackState`,
  `PlaybackStats`, `PlaybackStatus`; from `playback/audio-preview` the constants
  `PLAYBACK_FEED_POLL_MS`, `PLAYBACK_MAX_HOST_RECOVERIES`, `PLAYBACK_MAX_PLAY_RETRIES` and the
  types `PlaybackAudioPorts`, `PlaybackFeeder`, `PlaybackSilence`, `PlaybackSound`; from
  `playback/render-driver` the constant `PLAYBACK_LATE_AFTER_US` and the type
  `PlaybackCounters`. Internal, not exported: the seam `createPlaybackControllerWith` and the
  driver's, plan feed's, and audio preview's factories.
- Stage 5.1's store (C1, *B8*, accepted with the plan): `OpenDocument.opened`, a per-store
  counter from 1 set each time a document is set with a project (New, Open, a restore), and
  the `DiagnosticKind` `'playback'` (`store/state.ts`, `store/store.ts`).

**What landed in the playground and `media`:**

- `apps/playground/src/playback-controller.ts` (C10): `createPlaygroundPlayback`, the engine
  port over the view's worker (`enginePortOver`), `pageScheduler`, `followVisibility`,
  `createPlaybackAudioPorts`, `resolveAssetUnder`; `app-session.ts`'s `startBrowserPlayback`
  makes one controller per page, and its `close()` disposes the controller before the session;
  `engine-view.tsx` attaches the view; `app.tsx` has *Play movie* / *Pause movie* and a
  `Movie: …` status line.
- `playback-hook.ts` (C11, C13, remediation 1): the test hook `moviemakerPlayground.playback`
  (`arm`, `started`, `play`, `pause`, `seek`, `beginScrub`, `scrubTo`, `endScrub`, `edit`,
  `setHidden`, `state`, `read`, `counters`, `stats`, `flashes`, `setRenderDelay`,
  `suspendContext`, `failFeeder`, `close`, and the test-only `diagnostics()` and `stateLog()`,
  Q5.67 (a)); `playback-projects.ts` (C11): the projects `sync`, `silent`, `tone`, and
  `crossfade`.
- `frame-stepper.ts` (C8): `play.ts` renamed, its exports `FRAME_STEP_US`, `nextStepTime`,
  `startStepAt`, its behaviour and its `Play` / `Pause` labels unchanged.
- *Play in sync* removed (C12): `sync-check.ts` deleted; `sync-play.ts` keeps only the flash
  log and the render delay; `tests/media/preview-clock.spec.ts` runs over the hook (17 tests).
- `tests/media/playback-controller.spec.ts` (C13, remediations 1 and 2): 19 tests.
- The seventeenth fixture `video-h264-aac-660hz` (C9; `packages/media/src/fixtures/`, 79 381
  bytes; tones of 660 and 1 320 Hz, its picture identical to `video-h264-aac`'s, Q5.64 (a)) and
  the generator's optional tone frequency; `media.spec.ts` and `jobs.spec.ts` count 17.
- No registration file changed: `git --no-pager diff --name-only 23b7c91..816f684` names no
  `package.json`, tsconfig, `eslint.config.js`, lockfile, Playwright configuration,
  `vite.config.ts`, `.github/`, or `tools/` file, and no file of `core`, `engine`, `audio`, or
  `platform` (H-9; read by P on 2026-12-23).

**Counts per commit** (from *F*'s Done cells; unit tests by `pnpm test`, the session's own
run; browser tests listed by `playwright test --list`, changed only where named). Before the
stage: 9 783 tests in 124 files at stage 5.1's `d1bc95e`, 292 listed at `875c5c0`.

| Commit | Session | `pnpm test` | Change | Browser listed |
|---|---|---|---|---|
| `47893da` | C1 | 9 788 in 124 | +5 | 292 |
| `bfe8036` | C2 | 9 831 in 125 | +43 | 292 |
| `622ccdf` | C3 | 9 855 in 126 | +24 | 292 |
| `24a59ef` | C4 | 9 891 in 127 | +36 | 292 |
| `bd307fb` | C5 | 9 936 in 127 | +45 | 292 |
| `a8ed06e` | C6 | 10 023 in 128 | +87 | 292 |
| `98fcbd5` | C7 | 10 073 in 128 | +50 | 292 |
| `bb3cc5a` | C8 | 10 073 in 128 | 0 | 292 |
| `38938cb` | C9 | 10 073 in 128 | 0 | 294 (+2) |
| `696da35` | C10 | 10 081 in 129 | +8 | 294 |
| `654f71e` | C11 | 10 094 in 130 | +13 | 294 |
| `9b6ec09` | C12 | 10 067 in 130 | −27 (the driver's copies left the playground) | 294 |
| `21c3f8a` | C13 | 10 067 in 130 | 0 | 311 (+17) |
| `c7cd6e2` | Remediation 1 | 10 071 in 130 | +4 | 311 |
| `24dc182` | Remediation 2 | 10 071 in 130 | 0 | 313 (+2) |
| `03f0c2c` | Remediation 3 | 10 089 in 130 | +18 | 313 |
| `816f684` | Remediation 4 | 10 111 in 130 | +22 | 313 |

**The gate of record: C14 re-run 3 at `816f684`** (2026-12-23, a Coder, alone,
`C:/tmp/c52-gate4/report.md`; *F*'s row, *K* K55): `pnpm typecheck`, `pnpm exec tsc -b
--force`, and `pnpm lint` exit 0; `pnpm format:check` "All matched files use Prettier code
style!"; `pnpm test` 10 111 tests in 130 files passed; `playwright test --list` 313 in 16 files,
90 + 22 + 201 (`media`: capabilities 18, decode 34, jobs 53, media 26, mix-preview 11, playback
7, playback-controller 19, prepared-audio 16, preview-clock 17); `pnpm test:golden` headless
309 passed, 2 skipped, 2 failed: `preview-clock.spec.ts` :673 shared, the known clock-rate
load flake (0.00699 over the 0.002 tolerance), and :1171, its cascade; the file re-run alone,
17 passed, so 311 passed in effect (Q5.74 (a)); the headed run (`--workers=2`, the three
projects) 311 passed, 2 skipped. All 19 `playback-controller.spec.ts` cases passed in both
full runs. The earlier runs are history: C14 failed at `21c3f8a` (*K* K51), its re-run passed
at `24dc182` and re-run 2 at `03f0c2c`, each 311 passed and 2 skipped, headless and headed.

**The review.** R, part A (the Reviewer, a fresh clone of `24dc182`): the gate headless passed
(unit 10 071 in 130 files; 313 listed, 311 passed, 2 skipped; the headed run not repeated),
the scope audit clean, assertion integrity passed. Part B: 60 000 fault-injection steps, 110
mutants (94 killed), no blocking finding and five should-fix (*K* K53), fixed by remediation 3
under Q5.72 (a). Part C, the re-check of `03f0c2c`: five new findings (*K* K54), fixed by
remediation 4 under Q5.73 (a). Re-check 2 of `816f684` (Node only): N1 to N12a fixed, R1 to R5
still fixed, the Coder's two equivalent mutants confirmed; new findings from session-store
listeners, E1 to E12 (E1 marked blocking in the Reviewer's draft); 160 000 random steps; its
mutation batch produced no result (*K* K56). **Closed with notes by the user's Q5.75 (a)**
(2026-12-23): the listener contract, E1 to E12 known limits, no further remediation. Not
confirmed by R (re-check 2 did not report on them): C5's three readings (*F*'s C5 row), C6's
reading of a run's `from` before its clock (TR1's note), *K* K46 (a closed context, no rule),
K47's known gap (the pre-`playing` suspension named by no rule), and K51's headed :1034 shape
(not seen since).

**Exit criteria, checked on disk 2026-12-23** (P, at `816f684`, reading the code, the
`describe` titles of `packages/app-state/src/playback/*.test.ts` and the case titles of
`apps/playground/tests/media/playback-controller.spec.ts`; no build run; the gate's counts are
the gate of record's). Verdicts: **met**; **met in Node only**; **narrowed**, **moved**, or
**read** as *H*'s proposals, accepted with the plan on 2026-12-22; **pending H2** or **pending
H3**, the user's hand checks. Test names below are `describe` titles in the playback test files
or spec cases (T numbers from *D*).

| Criterion (§3, stage 5.2) | Verdict | Evidence |
|---|---|---|
| *Outcome:* play, pause, seek, scrub, latest-request-wins | met | `controller.test.ts` "transport: play (TR1)" to "seek while running (TR6)", "scrubbing: begin (SB1)" to "a scrub ended for it (SB5)"; Chrome T90, T92, T97 |
| *Outcome:* recompiles on every revision, transient ones included | read (*H* item 6, Q5.38 (b)): the latest revision, at most once per frame; met | `plan-feed.test.ts` RV1 to RV4 |
| *Outcome:* drives the engine and the mixer from the preview clock | met | `audio-preview.test.ts` "the clock follows the audio with a host (CL1)"; `controller.test.ts` CL2, CL3, CL5; T90 |
| Rapid scrubbing renders only the latest time, no backlog | met | `controller.test.ts` "scrubbing: a burst (RQ1, RQ2, RQ3, SB2)"; `render-driver.test.ts` "latest wins while paused or scrubbing (RQ2, RQ3)"; Chrome T96 ("200 scrub steps under a 100 ms render delay post at most two renders, never two in flight") |
| Editing while playing updates the picture and sound without stopping | met for the picture and the run; the sound **pending H3** | `controller.test.ts` "edits while playing (ED1, ED4)", ED2, ED3; Chrome T91; H3 step (5) |
| *(2026-12-09, Phase 3 G46)* frame requests in flight bounded | narrowed (*H* item 4): the bound met; its effect on Phase 3 G28 follows from it, watched by no test | `render-driver.test.ts` "the render driver (DR1, DR2; RQ1, RQ4, RQ6)", "one render in flight under a seeded walk"; T96 |
| *(2026-12-10, MX7)* one plan object per revision to the mixer's side | met | `plan-feed.test.ts` "one plan object, once (RV3)"; T91 (one `plan` per edit) |
| *(2026-12-16, PR4)* `setPlan` once per revision | read (*H* item 6); met | RV3 as above |
| *(2026-12-16)* when a scrub seeks the audio | read (*H* item 9, Q5.36 (a)): at the scrub's end only; met | "scrubbing: steps are picture only (SB2)", "end (SB4)"; T92 (30 steps add no anchor, the end one `'start'` anchor) |
| *(2026-12-16, PL2)* an edit's gap of up to one fill; a volume or a fade loses nothing | met as a known limit (*I* I8); heard **pending H3** | ED2's `describe`; T91; H3 step (5) |
| *(2026-12-18)* the clock is `createPreviewClock`, given audio or not | read (*H* item 5, Q5.46 (a)): `'audio'` once a context exists, `'system'` only without a host; met | CL1, CL4 in `audio-preview.test.ts`; `preview-clock.spec.ts`'s system-mode case over a controller without `audio` ports |
| *(2026-12-18)* the controller replaces *Play in sync* (`sync-play.ts`, `sync-check.ts`) | narrowed (*H* item 7): the driver and `sync-check.ts` gone, `sync-play.ts` keeps the flash log and the render delay, the stepper renamed; met | P's search (H-10); `frame-stepper.ts`; T87, T88 |
| *(2026-12-18, DR and LF)* one render in flight at the display instant, never a time not later than the last, late past 45 ms dropped | read (*H* item 12): "dropped" as counted late and not shown again; met | `render-driver.test.ts` (27 copied, assertions unchanged); `preview-clock.spec.ts` over the controller (17) |
| *(2026-12-18)* `host.seek(mixFrameAt(from))`, `play` when paused, `clock.start`; the clock stopped with the host (G9) | met | "transport: a run's order (TR3)", "pause (TR4)"; `audio-preview.test.ts` "stopping a run pauses the host and stops the clock together" |
| *(2026-12-18, G16)* "not running after resume" retried, with a test | narrowed to Node (*H* item 3, Q5.33 (a)); met in Node only | `audio-preview.test.ts` "play answers unsupported, the preview retries (AU5)" and its two companions; no Chrome case (a slow resume cannot be provoked) |
| *(2026-12-18, G14)* the "playing" signal is the clock running | met | "the clock: playing is the clock running (CL2)", "the reading of a state change (CL2)"; T90's `stateLog()` check |
| *(2026-12-18, R's DR4 note)* the play after the click's awaits checked in Electron's renderer and Android's WebView | **moved** (*H* item 1, Q5.32 (a)) to [Phase 6](phase-6-desktop-shell.md) stage 6.4 and [Phase 9](phase-9-android-app.md) stage 9.5; the gesture kept here by AU1, met in Chrome | "the gesture (AU1)"; T90's click |
| *(2026-12-18, placed)* a hidden tab checked by hand | narrowed (*H* item 2, Q5.42 (a)): Chrome on Windows only; the wiring met; the hand check **pending H2** | "visibility (VS1, VS2)"; T99 ("a hidden document pauses the movie and its host (the wiring only …)"); H2 |
| *(2026-12-18, placed)* the crossfade between two videos heard | **pending H3** (the material added, *H* item 10: C9's fixture, C11's `crossfade` project; sound-only difference, Q5.64 (a)) | H3 |
| *(2026-12-16, moved from 5.1)* the host made from the app's worklet module, feeding worker, and 48 kHz context, resumed from a gesture | read (*H* item 8, Q5.31 (b)): the controller makes it from the app's factories; met | AU2, AU3 `describe`s; T89 (`playback-controller.test.ts`, 8); T90 (a 48 000 Hz context); `mix-preview.spec.ts` unchanged (11) |
| *(same)* the host's issues shown once, `reopen` after the job | met | FE1 to FE3 `describe`s; "the feed path through the real session (FE2)"; T94 |
| *(same)* a `failure` recovered with a new host; the context and the worker | met | HR1 to HR4 `describe`s; "dispose closes everything (DP1)"; T93, T95 |
| H-1 every rule pinned; mutations killed or reported | met, with a note: 94 rules mapped by *D*; each session's mutants and R's 110 reported; re-check 2's batch produced no result, so remediation 4's 37 (35 killed, 2 equivalent, confirmed by R) are the Coder's | *D*'s mapping; *F*'s rows; *K* K53, K56 |
| H-2 the root's exports | met | T84; the names above; the constants 45 000, 3, 3, 100 |
| H-3 one compiler, one plan object | met | RV2, RV3, RV5 `describe`s; T91 |
| H-4 a `dispose` inside each await | met for the controller's own awaits and listeners; known limits E1b, E2b, E3, E10 (a session-store listener, Q5.75 (a)) | "a dispose inside an await (DP2)" in both files; R's 60 000 and 160 000 random steps |
| H-5 after `dispose` | met, with the same known limits | "after dispose (DP3)", "a session closed first (DP4)"; T89; T95 |
| H-6 the gesture's order | met | "the gesture (AU1)"; T90 |
| H-7 no refusal throws | met; known limit E11 (a session-store listener's command makes `play()` throw, Q5.75 (a)) | "refusals are answers, and only a bad time throws (ER1)"; ER6's `describe`s |
| H-8 no DOM global; the imports | met | "no DOM global is read (PD1)"; `pnpm lint` in the gate |
| H-9 nothing else changes | met | P's diff (above) |
| H-10 the driver gone | met | `git --no-pager grep -n -e syncPlay -e sync-check -- apps` prints nothing (P, 2026-12-23, exit 1) |
| H-11 `preview-clock.spec.ts` over the controller, 17 tests, assertions as written | met, with two accepted departures (K47's setup, Q5.62 (b) with the user's (a); K48's run posts, Q5.66 (a)) | C12's diff; 17 passed in the gate |
| H-12 the driver's 27 tests and the flash-log case | met | C2's diff script; T87 |
| H-13 the stepper renamed | met | `frame-stepper.ts`; `playback.spec.ts` (7) unchanged in the gate; the benchmark type-checked |
| H-14 stage 5.1's two type changes | met | T85, T86 |
| H-15 the seventeenth fixture | met | C9's report (79 381 bytes; the 17 modules 590 241 bytes; no module regenerated); `media.spec.ts` 26, `jobs.spec.ts` 53 |
| H-16 `playback-controller.spec.ts` passes | met, **19 tests** (Q5.71 (a)'s two cold-start cases; *K* K53 P1) | C14 re-run 3, headless and headed |
| H-17 the gate | met, with the :673 flake re-run (Q5.74 (a)); R's fresh clone (of `24dc182`) passed headless | the gate of record above |
| H-18 the hand checks | **pending H2, H3** | — |
| H-19 the end's picture | met | "the end of the movie is drawn as its last frame (TR11)" |
| H-20 a paused render lost with the context | met | "a picture lost with the context is asked again while stopped (RQ11)" |
| H-21 a context suspended during a run pauses | met in Node only (K47: the Chrome case suspends before `playing`; a device run in Phase 9 stage 9.5) | "a context suspended during a run pauses (CL6)" |
| H-22 a synchronous clock reading | met | "a synchronous reading of the clock (CL7)"; the hook's `read()`; `preview-clock.spec.ts` |
| H-23 which silences last | met | "the silence the retries left ends at the next play() (AU6, HR3)", "a limit on new hosts (HR3)" |
| H-24 a port that throws | met | "a port that throws is a creation refused (ER5)"; "the engine port: a port that throws (ER5)" |
| *(Added 2026-12-23, Q5.72 (a))* re-entrant listeners, a superseded host `play()`, `-0`, R's missing tests (ER6, TR12, TR13; T105 to T110) | met; the listener contract's limits as H-4 | "a listener that calls a command (ER6)" and its four companions, "(TR12)", "minus zero is zero (TR13)", "a new plan while ended (RV6)", "a clock that falls … after playing (CL4)", "a render pending when the port is detached …" |
| *(Added 2026-12-23, Q5.73 (a))* notifications of audio events and plan clears (ER7, RV7; T111 to T116) | met | the seven ER7 and RV7 `describe`s of `controller.test.ts` and the two of `audio-preview.test.ts` |

**Departures the user accepted** (each beyond the plan as first written; nothing loosened):

- *The fallback case's setup* (C12; *K* K47, the user's (a), 2026-12-22): Phase 4's case in
  `preview-clock.spec.ts` suspends the context before the run reaches `playing`, so the clock's
  own hold and fall apply (CL3, CL4); a suspension mid-run is CL6's pause, checked by T103 in
  Node and by Phase 9 stage 9.5 on a device. Every assertion unchanged.
- *The run's posts* (C12; *K* K48, Q5.66 (a)): `expectIncreasing` and `answeredPosts` read
  `runPosts(watched)`, the posts since the click; posted-equals-counters over the whole watch
  unchanged.
- *T91's anchor window* (C13; *K* K50, Q5.68 (a)): anchors checked strictly in about 150 ms
  around each edit, and over the whole run only `'start'` anchors and `framesMissing`, for
  Chrome's jump-anchor pairs on Windows; with C13's other spec and hook adjustments.
- *The hook's volume edit* (C11; Q5.65 (a)): `edit('volume')` a hand-built result through
  `store.execute`, for the test hook only, noted in the hook's doc comment (C13).
- *The second fixture's sound-only difference* (C9; Q5.64 (a)): `video-h264-aac-660hz` has
  `video-h264-aac`'s picture; H3 is a listening check.
- *The cold start* (remediation 2; *K* K52, Q5.71 (a)): T90 plays once unasserted as a warm-up,
  its assertion strict; a cold-start case per transport accepts `'audio'`, or `'system'` with
  `lastFallback` `'output-stalled'` no earlier than the hold limit (2 000 ms).
- Also beyond *B*, approved for one purpose each: `PlaybackState.lastReading` (Q5.69 (a)) and
  the hook's test-only `diagnostics()` and `stateLog()` (Q5.67 (a)).

**Known limits of stage 5.2**, confirmed by the user (with the plan on 2026-12-22, and by
Q5.70 (a) to Q5.75 (a) on 2026-12-23), each with the stage that picks it up:

- *I*'s list as accepted with the plan: I4, I8 and I10, I18, I19, I26 and I28, I27, I30, I31,
  I32, I34 (*I*, *Known limits of stage 5.2*).
- **The listener contract and its limits** (Q5.75 (a), *K* K56): listeners of the controller
  (`subscribe`) and of the session store must not call controller commands synchronously from
  within a notification; they defer (a microtask or the next frame). ER6 and ER7 stay as
  hardening. E1, E1b, E2, E2b, E3, E10, E11, E12 (a session-store listener's command on a
  diagnostic the controller reports inside its work; E1 marked blocking in the Reviewer's
  draft) and the notes N3, N5, N6, N7, N9, and E5 are known limits; the trigger is latent (no
  playground listener calls a playback command); revisited in
  [Phase 6](phase-6-desktop-shell.md) stage 6.3.
- K53's notes O6 (RQ11's retry posting one render of the old document before the frame's
  flush) and P6 (a rejecting `context.resume()` caught by no assertion): known limits under
  Q5.72 (a), no change.
- **Load flakes**, each re-run once (the file alone) with both runs reported, nothing loosened:
  Phase 3 G65 (Chrome's aborted first navigation); `preview-clock.spec.ts` :673, the sync
  pattern's clock rate under load, three sightings in about ten full runs (Q5.74 (a), *K* K55);
  T91's window catching a jump-anchor pair (*K* K50; on a device, Phase 9 stage 9.5).
- **The cold start's fallback**: a fresh page's first play can exceed the clock's 2 s hold
  limit and fall to `'system'`, by design (Phase 4 FB2; *K* K52); asserted as such by the
  cold-start cases (Q5.71 (a)), which supersedes Q5.70 (a) for :521 shared; Q5.70 (a)'s rule
  stays for shapes seen only under load.
- Still without a rule, for the user to see: *K* K46 (a context closed by the system: ignored
  by reading, C6) and K47's pre-`playing` suspension (inferred from CL3 and CL4).

**Questions answered.** Q5.27 to Q5.63 as recommended with the plan (2026-12-22); Q5.64 to
Q5.75 on 2026-12-23, (a) each (§5). No question is open; the next free number is Q5.76.

**What stage 5.2 gives Phase 6 and later** (read the code at `816f684`, not only this):

- `createPlaybackController(options)` from `@moviemaker/app-state`'s root, over the app's
  ports (`PlaybackOptions`: the session, the asset resolver, the scheduler, and the optional
  audio ports, without which the clock runs `'system'`; *B2*): `getState()` and `subscribe` (`PlaybackState`: `status` `paused`, `starting`,
  `playing`, or `ended`, `t`, `duration`, `scrubbing`, `plan`, `sound`, `lastReading`), `play()` (call
  it in the click: it makes and resumes the context before its first await, AU1), `pause`,
  `seek`, `beginScrub`, `scrubTo`, `endScrub`, `setHidden`, `attachEngine` (one port; a
  detach frees the slot), `readClock()`, `counters()`, `stats()`, `dispose()` (before the
  session's `close()`). The playhead and the playing state live in the controller, not in the
  store (Q5.18 (b)); its diagnostics are the store's `'playback'` and `engine` kinds.
- **The listener contract** (Q5.75 (a)): a listener of the controller or of the session store
  defers any controller command it calls from a notification; Phase 6 stage 6.3's subscription
  hooks over `useSyncExternalStore` keep it and revisit E1 to E12.
- The playground as the working example: `playback-controller.ts` (the ports, visibility,
  the engine port), `app-session.ts`'s `startBrowserPlayback`, `engine-view.tsx`'s attach; the
  test hook `moviemakerPlayground.playback` (`playback-hook.ts`) and its projects
  (`playback-projects.ts`) for the Chrome specs; `frame-stepper.ts`, the decode stepper behind
  *Play*, kept for `playback.spec.ts` and the benchmark.
- The checks moved: the gesture in Electron's renderer and Android's WebView (Phase 6 stage
  6.4, Phase 9 stage 9.5); a suspension mid-run, the jump-anchor pairs, the output latency's
  first 0.5 s, and H2's hidden-tab behaviour on a device (Phase 9 stage 9.5, Q5.42 (a)).
- For stage 5.3: the controller and the export share the compiler and `renderFrame`; nothing
  of the controller is export's. *J* lists what this stage left out.

**H2 and H3: pending the user's words.** Neither has been run. The procedures are *F*'s H2
and H3 rows; each record is the user's words alone, with Chrome's version and the output
device, added here when given.

**Stale items for P's other steps** (P2 and P3, other Planner runs on 2026-12-23; not edited
here): `AGENTS.md` (*Current phase*, the paragraph of what exists as code, *Definition of
done* steps 3 and 4: unit 10 111 in 130 files, browser 313 listed, 90 + 22 + 201, the `media`
spec list with `playback-controller.spec.ts`, 17 fixtures); `docs/design/roadmap.md` (stage
5.2's status); `docs/moviemaker-architecture.md` §6 and §14.1 (the controller beside the
store; the listener contract), §8.2, §10.3, §10.4 (*F*'s P row); `docs/moviemaker-glossary.md`
(*Playback controller*); `.github/instructions/tests.instructions.md` (*Media tests*, *app-state
tests*); `docs/design/phase-6-desktop-shell.md` stages 6.3 (the contract's revisit) and 6.4
(the gesture check) and `docs/design/phase-9-android-app.md` stage 9.5 (the gesture check;
H2's record once given). If specification §1 or §9 lacks Q5.40's end or Q5.42's hidden pause,
P drafts the change for the user.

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
| Q5.27 | Where does the playback controller live, and over which seams does it reach the engine worker, the audio, and the animation frames? *(2026-12-22, stage 5.2's plan.)* | **Resolved 2026-12-22, answered as recommended:** (a) in `app-state`, `src/playback/`, exported from its root, created by the app with its session and over ports the app passes: a page-side engine port (`HostMessage` out, `WorkerMessage` in), the audio factories (Q5.31), an animation-frame scheduler, `now`, and `resolveAsset` for its compiler; the controller alone posts `plan` and `render` to the engine worker. | 5.2: *B* (the whole interface), every session |
| Q5.28 | Does stage 5.2 need a third-party dependency, a platform adapter interface or a change to one, an Electron IPC channel, an Android permission, a project file schema change, or a preset family? | **Resolved 2026-12-22, answered as recommended:** (a) none: the controller uses `core`, `engine`, and `audio` as exported, the browser's `AudioContext`, `Worker`, and `requestAnimationFrame` through the app's ports, and the six adapter interfaces unchanged. | 5.2: *B*, *E* |
| Q5.29 | Does stage 5.2 change a manifest, a tsconfig, the lockfile, `eslint.config.js`, `tools/`, a Playwright configuration, or a `vite.config.ts`? | **Resolved 2026-12-22, answered as recommended:** (a) none: `app-state` already declares and references `audio`, `core`, and `engine`, the base tsconfig has the DOM library, and the playground already declares `app-state`; any such change found later stops for the user. | 5.2: *E*, *F* |
| Q5.30 | Is the playback controller a new architectural pattern, or in conflict with an active ADR? | **Resolved 2026-12-22, answered as recommended:** (a) no: it is the controller architecture §8.2, §10.3, and §14.1 already describe, under ADR-0002 and ADR-0008; no ADR. | 5.2: *B*, the architecture update after the stage |
| Q5.31 | Who creates and owns the audio context, the worklet module, the feeding worker, the preview host, and the preview clock? | **Resolved 2026-12-22, answered as recommended:** (b) the app passes factories (a context at 48 kHz, its worklet module's URL, a feeding worker that runs `startMixFeeder`); the controller calls them, creates the host with `createMixPreviewHost` and the clock with `createPreviewClock`, owns all of them, and at `dispose` closes the host, terminates the worker, and closes the context. | 5.2: *B*, Q5.32, Q5.43 |
| Q5.32 | The user gesture (R's DR4 note): is the context resumed in the gesture itself, or after awaits relying on sticky activation? | **Resolved 2026-12-22, answered as recommended:** (a) the controller's `play()` creates the context (the first time) and calls `resume()` synchronously, before any await, so the gesture holds on every platform; the Electron and WebView checks become a regression check in Phase 6 stage 6.4 and Phase 9 stage 9.5. | 5.2: *B*'s `play`, the rules on starting |
| Q5.33 | Phase 4 G16: how does the controller retry a play whose context is not running 1 s after `resume()`, and how many times? | **Resolved 2026-12-22, answered as recommended:** (a) up to 3 more attempts while the clock holds; if one succeeds after the clock fell to `'system'`, the run restarts at the time then read, so the clock follows the audio again; after the last, it plays silently on the system clock and reports one diagnostic (Q5.45). | 5.2: the G16 rules and their test |
| Q5.34 | The controller's play state: what does it report from `play()` until the clock runs, and during a hold within a run (G14)? | **Resolved 2026-12-22, answered as recommended:** (a) four states, `paused`, `starting` (from `play()` or a seek while playing until the clock reads `running`), `playing` (the clock running, G14), and `ended`; a hold within a run (a seek while playing, a suspended context) is `starting` again. | 5.2: *B*'s state, the rules on the playing signal |
| Q5.35 | Latest-request-wins and the bound on frame requests in flight (Phase 3 G46): how many, and which request is posted next? | **Resolved 2026-12-22, answered as recommended:** (a) one render in flight in every state (paused, scrubbing, playing); while it is in flight a later request replaces a single pending one, posted when the answer comes unless it asks for the time just answered (and not skipped). | 5.2: the scrub and render rules, G46's test |
| Q5.36 | When does a scrub seek the audio: at its end, or on each step? | **Resolved 2026-12-22, answered as recommended:** (a) at its end only: the audio is silent during a scrub, and one `host.seek` follows the end of the scrub when playback continues (or the next play). | 5.2: the scrub rules, *B*'s scrub calls |
| Q5.37 | What does a scrub or a seek do while playing? | **Resolved 2026-12-22, answered as recommended:** (a) a scrub pauses the run for its length (picture only, Q5.35) and the run restarts at the scrub's last time when it ends; a seek while playing restarts the run at once at its time, as the *Play in sync* driver does. | 5.2: the seek and scrub rules |
| Q5.38 | An edit during playback: is every revision, transient ones included, sent to the engine and the host as soon as the store changes, or the latest one once per animation frame? | **Resolved 2026-12-22, answered as recommended:** (b) the controller compiles the revision `selectRevision` answers and sends the latest plan at most once per animation frame, each plan sent once, the same object to the engine's `plan` and the host's `setPlan`; "once per revision" in stage 5.2's criterion read as "never more than once, never a copy". | 5.2: the edit rules, *B*; the reading of the 2026-12-16 criterion |
| Q5.39 | An edit during playback that changes the movie's duration: the clock's run is started with a fixed duration. What happens? | **Resolved 2026-12-22, answered as recommended:** (d) the controller starts each run with the largest safe time as its duration and ends the run itself when the clock's time reaches the current plan's duration, so an edit never restarts the run; no change to `audio`. | 5.2: the end and edit rules |
| Q5.40 | The end of the movie: does playback stop, return to the start, or loop? | **Resolved 2026-12-22, answered as recommended:** (a) it stops at the end, the playhead staying there (`ended`); Play from there starts at 0, as the *Play in sync* driver does; no loop in the skeleton. | 5.2: the end rules |
| Q5.41 | Pause and resume in the app: is a resume a seek to the paused time, as in the playground (Phase 4 Q4.33 (a))? | **Resolved 2026-12-22, answered as recommended:** (a) yes: pause stops the clock and pauses the host; resume is a seek to the paused time and a play, silent for one priming. | 5.2: the play and pause rules |
| Q5.42 | What does playback do when the app is hidden (a hidden tab or window, the app sent to the background)? | **Resolved 2026-12-22, answered as recommended:** (a) the controller pauses when the app tells it the page is hidden, and does not resume when it is shown again; the hidden-tab hand check then records what the context and the feeding worker do when hidden, for Phase 9. | 5.2: the visibility rule, *B*'s port, the hand check |
| Q5.43 | A preview host `failure` (`processor-failed`, `feeder-failed`, `module-failed`) or a host that cannot be created (`unsupported`): what does the controller do? | **Resolved 2026-12-22, answered as recommended:** (a) for a failure, close the host, terminate its worker, and create a new host on the same context, at most 3 times per session, the run restarting at the time read; after that, and at once for `unsupported`, it plays on the system clock with no sound; each case one diagnostic (Q5.45). | 5.2: the recovery rules and their tests |
| Q5.44 | How does the controller learn of feed issues and host failures, and register its host for `reopen`? | **Resolved 2026-12-22, answered as recommended:** (a) while a host exists it polls `host.stats()` every 100 ms, as the playground does, passes each new issue once to the session's `reportFeedIssues`, reads `failure` there, and registers each host it creates with `addReopenTarget`, removing it when the host closes. | 5.2: *B*'s session input, the feed rules |
| Q5.45 | Which diagnostics does playback report, and through what? | **Resolved 2026-12-22, answered as recommended:** (a) a new kind `'playback'` in the store's diagnostics (a change to *B1*'s accepted `DiagnosticKind`) and a session method to report it (a change to *B3*), for a host failure, a host that cannot be created, and a play that kept failing; engine diagnostics as `'engine'`; frame skips and late frames only in the controller's counters (Phase 4 Q4.30 (a)); the plan's own diagnostics left to Phase 6. *(Note 2026-12-22, run 11b, K12: no session method is needed: the store's `reportDiagnostic` is already public through the session (`publicStoreOf` in `session.ts`), so *B3* is unchanged and only `'playback'` is added to `DiagnosticKind` (*B8*); the recommendation reads so.)* | 5.2: *B*, *B1*, *B3*, the diagnostic rules |
| Q5.46 | A plan with no audio segment (also a project with no audio at all): does the clock follow the audio context, or run in `'system'` mode? | **Resolved 2026-12-22, answered as recommended:** (a) once a context exists the controller always plays through the host in `'audio'` mode, the processor mixing silence, so an edit that adds the first sound needs no change of mode; `'system'` only when no host can run (Q5.33, Q5.43). Settles the conflict between architecture §10.3 and stage 5.2's criterion. | 5.2: the clock rules, *B* |
| Q5.47 | What happens to playback when the document changes (New, Open, a restore, Close)? | **Resolved 2026-12-22, answered as recommended:** (a) the controller stops, sets the playhead to 0, and compiles the new document's revision; undo and redo are edits (Q5.38) and keep playing. | 5.2: the document rules |
| Q5.48 | The playground's *Play* stepper (`play.ts`, Phase 3 Q3.21), its *Play in sync* driver (`sync-play.ts`, `sync-check.ts`), and the specs and benchmark that use them: replaced how? | **Resolved 2026-12-22, answered as recommended:** (a) the controller replaces *Play in sync* and its hook, `preview-clock.spec.ts` driving the controller with the same assertions; the stepper stays as the decode check behind `playback.spec.ts` and the benchmark, renamed so it is not taken for playback. | 5.2: *F*'s playground sessions, *D*'s browser checks |
| Q5.49 | What is checked in Chrome by Playwright (headless, muted), what by hand, by whom, and on what material? | **Resolved 2026-12-22, answered as recommended:** (a) every rule in Node with fakes; in Chrome, the controller over the real engine worker and host (latest-request-wins in the render log, an edit while playing, a suspended context, a killed feeder); by hand, the user on Windows in Chrome on the dev server: the hidden tab, the crossfade heard over a second, distinct video fixture, and the sync pattern once more. | 5.2: *D*, *F*'s hand sessions, the fixture media |
| Q5.50 | The engine worker is the app's view's, and the playground also posts `plan`, `capture`, `render` (`renderAt`), and context-loss messages to it, numbering its own requests. How does the controller share it? *(2026-12-22, from the Plan's *B2*.)* | **Resolved 2026-12-22, answered as recommended:** (a) the controller gets the worker through `attachEngine(port)` (answering the detach), posts only `plan` and `render`, takes its request IDs from the port's `nextRequestId()`, the app's one counter, and ignores answers to other IDs; while it is attached the app posts no `plan` or `render` of its own (its `init`, `resize`, `capture`, and context loss stay the app's). | 5.2: *B2*, *B4*, *B7*, *B10* |
| Q5.51 | 5.1's `OpenDocument` has no field that tells a new document (New, Open, a restore) from an edit of the old one. How does the controller see a document change (Q5.47)? *(2026-12-22, from the Plan's *B5*.)* | **Resolved 2026-12-22, answered as recommended:** (a) `OpenDocument` gains `readonly opened: number`, increasing per session at each New, Open, or restore that succeeds and kept by every edit (a change to 5.1's accepted *B1*, with a dated note). | 5.2: *B5*, *B8*'s *B1* changes, the document rules; `app-state`'s store and document controller |
| Q5.52 | Playing an empty movie (a plan of `duration` 0): the clock never reads `running`, so what does `play()` do? *(2026-12-22, from the Plan's *C*, TR10.)* | **Resolved 2026-12-22, answered as recommended:** (a) `play()` still creates and resumes the context in the gesture, starts no run, and resolves `{ ok: false, refused: 'empty' }`, a fifth `PlaybackRefusal` (a change to the proposed *B4*). | 5.2: *C*'s TR10, *B4* |
| Q5.53 | The engine has no message to clear its plan: what is drawn after Close? *(2026-12-22, from the Plan's *C*, DO2.)* | **Resolved 2026-12-22, answered as recommended:** (a) the controller posts nothing on Close; the app's view hides or empties its canvas when there is no document; no `engine` change. | 5.2: *C*'s DO2 |
| Q5.54 | The app hidden during a scrub that paused a run: does the scrub's end restart it? *(2026-12-22, from the Plan's *C*, VS1.)* | **Resolved 2026-12-22, answered as recommended:** (a) no: hiding drops the scrub's remembered run, so the app is paused when shown, as after any hide. | 5.2: *C*'s VS1, SB5 |
| Q5.55 | An app port that throws (`createContext`, `startFeeder`, the engine port's `postMessage` or `nextRequestId`): what does the controller do? *(2026-12-22, from the Plan's *D*, T39, T71.)* | **Resolved 2026-12-22, answered as recommended:** (a) an audio port that throws silences the sound as a refused creation does (`'unsupported'`, one `playback:host-unavailable`), `play()` still resolves, the run goes on on `'system'`; an engine port that throws has its error rethrown asynchronously, the render slot freed, and the next frame posts. | 5.2: *C* (a rule beside ER4), *D*'s T39, T71 |
| Q5.56 | The Chrome case *a plan with no audio plays at the right speed in system mode* needs a controller without `audio` ports, which one controller per session does not give: how is it reached? *(2026-12-22, from the Plan's *D*, D6.)* | **Resolved 2026-12-22, answered as recommended:** (a) the playground's hook disposes the session's controller, makes one without `audio` for that case, and restores the first after it, one controller at a time. | 5.2: *D*'s D6, PG1, PG6 |
| Q5.57 | H3's second, distinct video fixture (Q5.49 (a)): the generator gives every fixture the same tones (440 and 880 Hz), and a fixture module lives in `packages/media/src/fixtures/`, which PD2 and *E* say no session changes. What is made, and where? *(2026-12-22, from the Plan's *F*, C9.)* | **Resolved 2026-12-22, answered as recommended:** (a) the generator's audio spec gains an optional tone frequency (default unchanged, so no existing module changes) and one new module, `video-h264-aac-660hz` (as `video-h264-aac`, tones of 660 and 1 320 Hz), is generated by the Coder on Windows in Chrome with `pnpm fixtures:media` into `media`'s fixture folder; `media.spec.ts` and `jobs.spec.ts` count 17; PD2 and *E* then read "no source file of `media`". | 5.2: *F*'s C9, C11, H3; *D*'s browser totals |
| Q5.58 | Stage 5.3 depends on 5.1, not on 5.2, and would share `app-state`'s root and its exact export list, the playground's `app.tsx` and `app-session.ts`, `tests/media/`, the test instructions, and `AGENTS.md`'s counts with this stage: may its plan and its sessions overlap stage 5.2's? *(2026-12-22, from the Plan's *G*.)* | **Resolved 2026-12-22, answered as recommended:** (a) stage 5.3's plan (docs only, the Planner) may be written once stage 5.2's plan is accepted, never in the same run as another Planner edit of this document; its sessions start after stage 5.2's P. | 5.2: *G*; 5.3's start |
| Q5.59 | The picture at the end: `renderFrame` draws no layer at `t = duration`, so a render the controller posts at the end (after an edit while `ended`, a re-attach, a seek or scrub to the end) shows the background, while a run that ends leaves its last frame. What is drawn at the end? *(2026-12-22, from the Plan's *I*, I14.)* | **Resolved 2026-12-22, answered as recommended:** (a) a render for a playhead at `duration` (> 0) asks the engine for `duration − 1` µs, the movie's last instant, so the end always shows the last frame; `t` stays `duration`; no `engine` change. | 5.2: *C* (a rule beside TR8), *D*'s T19, T49 |
| Q5.60 | The engine's context lost while paused: one render is skipped `context-lost`, nothing asks again, and the engine says nothing when the context is restored. Does the controller redraw? *(2026-12-22, from the Plan's *I*, I19.)* | **Resolved 2026-12-22, answered as recommended:** (b) while `paused` or `ended`, a render skipped `context-lost` is asked again every 100 ms through the scheduler's `setTimeout` until a `frame-ready` or a command; no `engine` change. | 5.2: *C* (a rule beside RQ8), *D* |
| Q5.61 | After AU5's retries run out, the sound is silent `unsupported` until `dispose` (*B3*), so a later click cannot bring it back. Does a later `play()` try again? *(2026-12-22, from the Plan's *I*, I24.)* | **Resolved 2026-12-22, answered as recommended:** (b) the next `play()` clears a silence that `play()`'s failures caused (not AU4's refused creation), makes a new feeder and host on the same context, and runs AU5 again, the new hosts counted against HR3's limit. | 5.2: *B3*, *C*'s AU5 and HR3, *D*'s T27 |
| Q5.62 | The context suspended or interrupted during a run (the system, the audio focus, a device switch): no rule covers it; the picture stops 2 s, then runs on the `'system'` clock with no sound. What does the controller do? *(2026-12-22, from the Plan's *I*, I25.)* | **Resolved 2026-12-22, answered as recommended:** (b) at a frame whose context state is not `running` after the run reached `playing`, the controller pauses as TR4 does; the next `play()` from a click resumes the context in the gesture (AU1). | 5.2: *C* (a rule in CL), *D*; Phase 9 stage 9.5's device run |
| Q5.63 | `preview-clock.spec.ts` reads a synchronous clock reading through the hook's `syncPlay.read()` (`{ t, state, mode }`, with `holding` and `mode` asserted after a seek and a pause); the controller of *B4* has no such reading. How does the spec, under D6's "every assertion as written", read the clock? *(2026-12-22, from the Plan's *K*, K22.)* | **Resolved 2026-12-22, answered as recommended:** (a) *B4* gains `readClock(): PreviewClockReading`, synchronous, the run's clock read at now, or `{ t, state: 'paused', mode: 'system' }` when no clock exists (as `sync-check.ts` does), exported with the controller; the playground's hook's `read()` calls it. | 5.2: *B4*, *C* (a rule beside SB or CL), *D* (a Node test; D6), *F*'s C6 and C11 |
| Q5.64 | C9's `video-h264-aac-660hz` (`38938cb`) draws the same picture as `video-h264-aac` (the same ring colour per frame, the same four quadrants); only its sound differs (660 and 1 320 Hz against 440 and 880 Hz). Q5.49 (a), Q5.57, and *D*'s H3 speak of a distinct second video. Is a crossfade that differs in sound only accepted for H3? *(2026-12-22, from C9's report.)* | **Resolved 2026-12-23, answered as recommended: (a)** accept the sound-only difference; H3 is a listening check; no generator change. | 5.2: *D*'s H3, *F*'s C9 (and a further session under (b)) |
| Q5.65 | No `core` command sets a clip's volume, so C11's hook (`654f71e`) runs `edit('volume')` as a hand-built result through `store.execute`, named `'trim-music-clip'`: a test surface that bypasses "every edit is one command" (AGENTS.md, *Conventions*). Is it accepted? *(2026-12-22, from C11's report.)* | **Resolved 2026-12-23, answered as recommended: (a)** accepted for the test hook only, with a dated note in the hook's doc comment (a to-do for the next Coder session that touches `playback-hook.ts`, else P). | 5.2: *F*'s C11 (the hook), C13 (T91's volume edit), H3 |
| Q5.66 | C12 (`9b6ec09`) feeds `expectIncreasing` and `answeredPosts` the posts since the click instead of the whole watch in `preview-clock.spec.ts`'s pattern and silent cases, because the open document's two `t` = 0 draws precede the click. Is the changed input accepted? *(2026-12-22, from C12's report; *K* K48.)* | **Resolved 2026-12-23, answered as recommended: (a)** accepted: the watch counts the run's posts; posted-equals-counters unchanged. | 5.2: *F*'s C12 (a revert or a change under (b) or (c)), C14, R |
| Q5.67 | May C13 add test-only methods to the playground's playback hook (`apps/playground/src/playback-hook.ts`, which *F*'s C13 row does not list; *B10* lists the hook's methods) so T90, T93, and T94 are asserted as planned? *(2026-12-23, from C13's stopped run; *K* K49.)* | **Resolved 2026-12-23, answered as recommended: (a)** add `diagnostics()` and `stateLog()` to the hook (`playback-hook.ts`, now in *F*'s C13 row, with Q5.65 (a)'s comment); assertions as planned. | 5.2: *F*'s C13 (its files), D7 (T90, T93, T94), *B10*'s note, C14, R |
| Q5.68 | Chrome on Windows posts extra `'jump'` anchors in pairs at random times, about one per 8 s, even before any edit (*K* K50), so T91's whole-run check that an edit adds no anchor fails on both transports in some runs. Is T91 reworked: anchors strictly in about 150 ms around each edit, over the whole run only `'start'` anchors and `framesMissing`? *(2026-12-23, from C13's finishing runs.)* | **Resolved 2026-12-23, answered as recommended: (a)** accept the reworked T91, with C13's other spec and hook adjustments (D7's note). | 5.2: *F*'s C13, D7 (T91), C14, R; [Phase 9](phase-9-android-app.md) stage 9.5 (K50's device check) |
| Q5.69 | T90's Chrome CL2 check ("changes to playing made while the clock did not read running") failed once in C14 on the `'port'` transport because the hook's `stateLog()` re-reads the live clock after the change, which can flip `running` → `holding` in between; the hook cannot get the controller's own reading. How is the check kept? *(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 2.)* | **Resolved 2026-12-23, answered as recommended: (a)** the controller's state carries the clock reading it used for its latest status change (e.g. `PlaybackState.lastReading`, the shape of `readClock()`'s answer; the exact name from remediation 1's Coder report) *(as built by remediation 1, `c7cd6e2`: `PlaybackState.lastReading: PreviewClockReading \| null`, *B3*'s note)*, and `stateLog()` entries carry that reading; the CL2 check exactly as strict. A change beyond *B* as accepted, approved for this purpose only. | 5.2: *B3*'s note, D7 (T90), remediation 1, C14's re-run, R |
| Q5.70 | T90's shared-page case answered `play()` with clock `mode` `'system'` instead of `'audio'` in C14, reproduced only under heavy CPU starvation (the clock's 2 s hold limit falling back by design). How is it treated? *(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 3.)* | **Resolved 2026-12-23, answered as recommended: (a)** a known load flake like Phase 3 G65 (*I*, for the user to confirm at P): the assertion stays; a failing run is re-run and both runs reported. *(**Superseded 2026-12-23 by Q5.71 (a) for the :521 shared shape**, *K* K52: remediation 1 found it at ordinary load, the cold start of a fresh page; (a) still holds for shapes seen only under load, such as T91's window (K50) and G65.)* | 5.2: D7 (T90), *I*'s known limits, C14's re-run, P |
| Q5.71 | T90's shared-page case (`playback-controller.spec.ts` :521, the first case of its worker, on a fresh page) answers `play()` with the clock's `mode` `'system'` in 4 of 7 full runs at ordinary load: the cold start exceeds the preview clock's 2 s hold limit and the clock falls back by design (*K* K52), so Q5.70 (a)'s reading was wrong for this shape. How is T90 kept? *(2026-12-23, from remediation 1's runs.)* | **Resolved 2026-12-23, answered as recommended: (a)** ("I accept"): T90's assertion strict after an unasserted warm-up play; a new Chrome case per transport asserting the cold start's true behaviour (+2 browser tests, 311 → 313 listed). Supersedes Q5.70 (a) for this shape. | 5.2: D7 (T90), remediation 2, C14's re-run, R, P |
| Q5.72 | R's review of `24dc182` found no blocking finding and five should-fix ones: a re-entrant listener (R1 to R4), a seek during a pending `host.play()` that then answers `unsupported` (O4), and three missing tests (D14, F4, P5); also S1 (rule tags in source comments) and the note R5 (`-0`). What is done with them? *(2026-12-23, from R's reports; *K* K53.)* | **Resolved 2026-12-23: (a)**, the user's choice: a Coder's remediation 3 fixes R1 to R4 and O4, adds the D14, F4, and P5 tests, normalises `-0`, and removes the rule tags from source comments, under new rules ER6, TR12, and TR13 (*C*) and tests T105 to T110 (*D*); then C14 re-run 2 and R's re-check. The user also confirmed RV6's literal reading (F4). | 5.2: remediation 3, C14 re-run 2, R's re-check, H2, H3, P |
| Q5.73 | R's re-check of `03f0c2c` found five more failures, all from notifications sent outside a command: a listener's command on a notification from a background audio event (AU5's retire, a host failure, the poll, a recovery) is undone or leaves a host and a feeder open after `dispose` (N1, N1b/N2, N2b, N11), and the plan feed notifies an emptied plan's state before its clamp (N12, N12a: `t` above `duration` 0). What is done with them? *(2026-12-23, from `C:/tmp/r52-C-report.md` and `C:/tmp/r52-C.md`; *K* K54.)* | **Resolved 2026-12-23: (a)**, the user's choice: a Coder's remediation 4 brings those notifications under ER6's deferral and epoch guards (new rule ER7) and clamps before notifying (new rule RV7), with tests T111 to T116 (*D*); then C14 re-run 3 (once) and R re-check 2 on the new diff. | 5.2: remediation 4, C14 re-run 3, R re-check 2, H2, H3, P |
| Q5.74 | `preview-clock.spec.ts` :673 on the shared page (the sync pattern's clock rate, a Phase 4 assertion ported unchanged by C12, never loosened) has failed three times since C12 in about ten full runs, never in a run of the file alone, each time passing on a re-run: C14's headed run (flashes `[15]`), remediation 2's headless H2 (a rate deviation of 0.00215), and C14 re-run 3's headless run ("the clock advanced 9940.5 ms in 10010.5 ms", 0.00699, over the 0.002 tolerance), each with :1171, its cascade; the deviations vary from 0.2 % to 0.7 %, not a fixed offset. Phase 4's gate had it clean in three headless runs and one headed, with the old driver. How is it treated? (a) accept it as a known load flake with the re-run rule; (b) a Coder's diagnosis session in Node and Chrome; (c) loosen the tolerance. *(2026-12-23, from C14 re-run 3; *K* K55, *I*.)* | **Resolved 2026-12-23: (a)**, the user's choice, as recommended: a known load flake; the assertion and its tolerance unchanged; a failing run is re-run once (the file alone) and both runs reported. | 5.2: *I*'s known limits, P |
| Q5.75 | R re-check 2 of `816f684` found the same family one layer out: a listener of the **session store** that calls a controller command synchronously on a diagnostic the controller reports inside its own work (`reportDiagnostic`, the store notifying at once) is undone, restarts a run after `dispose`, leaves a host and a feeder unclosed, makes `play()` throw or never settle, or leaves `scrubbing` while playing (E1, E1b, E2, E2b, E3, E10, E11, E12; E1 marked blocking in the Reviewer's draft); 29 failures in 56 firings of a store-listener chaos configuration, in a random harness of 160 000 steps whose other configurations failed once, a harness artefact. ER6 and ER7 cover only the controller's own listeners. What is done? (a) a documented contract with a known limit; (b) a third remediation routing session-store reports through the deferral; (c) a Planner redesign of the notifications through one outbox. *(2026-12-23, from `C:/tmp/r52-D.md` and the draft `C:/tmp/r52-D-report.md`; *K* K56.)* | **Resolved 2026-12-23: (a)**, the user's choice: **the listener contract**: listeners of the controller (`subscribe`) and of the session store must not call controller commands synchronously from within a notification; they defer (a microtask or the next frame). ER6 and ER7 stay as hardening for what they cover; E1, E1b, E2, E2b, E3, E10, E11, E12 and the notes N3, N5, N6, N7, N9, E5 are known limits of stage 5.2 (*I*), revisited in Phase 6 stage 6.3; no further remediation; R closed with notes. | 5.2: *B3*, *C* (ER6, ER7), *I*, *K* K56, P (architecture §6, §14.1); [Phase 6](phase-6-desktop-shell.md) stage 6.3 |

### Options

Each question's options with their consequences. The "Waits for Qx" marks were removed on
2026-12-19, when the questions were answered, except Q5.26's. What this run did not check
against the code is said beside the question.
Every question was answered on 2026-12-19, as recommended; each paragraph keeps its options, led
by the answer. Q5.2 and Q5.4 have no paragraph here: their answers are in the table.
*(2026-12-22: Q5.27 to Q5.49, for stage 5.2's plan, are open; each paragraph after Q5.26's gives
the options, what each costs, and a recommendation, checked against the code at `23b7c91`. Later
the same day Q5.50 and Q5.51 were added from the Plan's *B*, open, in the same form, Q5.52
to Q5.54 from its *C*, and Q5.55 and Q5.56 from its *D*, and Q5.57 from its *F*, and Q5.58
from its *G*, and Q5.59 to Q5.62 from its *I*, and Q5.63 from its *K*.)*
*(2026-12-22, later: the user answered Q5.27 to Q5.63 as recommended, with the plan's
acceptance; each paragraph keeps its options, led by the answer. No question is open; the next
free number is Q5.64.)* *(2026-12-23: the user answered Q5.64, Q5.65, and Q5.66, raised by C9, C11,
and C12, as recommended, (a) each. No question is open; the next free number is Q5.67.)*
*(2026-12-23, later: Q5.67 added from C13's stopped run, open; the next free number is Q5.68.)*
*(2026-12-23, later still: the user answered Q5.67 as recommended, (a). No question is open;
the next free number is Q5.68.)*
*(2026-12-23, later: Q5.68 added from C13's finishing runs and answered by the user the same
day as recommended, (a). No question is open; the next free number is Q5.69.)*
*(2026-12-23, later: Q5.69 and Q5.70 added from C14's failed gate and remediation 1, and
answered by the user the same day as recommended, (a) each. No question is open; the next free
number is Q5.71.)*
*(2026-12-23, later: Q5.71 added from remediation 1's runs and answered by the user the same
day as recommended, (a); it supersedes Q5.70 (a) for T90's shared-page shape. No question is
open; the next free number is Q5.72.)*
*(2026-12-23, later: Q5.72 added from R's review of `24dc182` and answered by the user the same
day, (a). No question is open; the next free number is Q5.73.)*
*(2026-12-23, later: Q5.73 added from R's re-check of `03f0c2c` and answered by the user the
same day, (a). No question is open; the next free number is Q5.74.)*
*(2026-12-23, later: Q5.74 added from C14 re-run 3, **open**; the next free number is Q5.75.)*
*(2026-12-23, later: Q5.75 added from R re-check 2; the user answered Q5.74 and Q5.75 the same
day, (a) each ("a and a"). No question is open; the next free number is Q5.76.)*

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
applied; the specification is the user's.*** *(2026-12-22, later: **approved by the user as
written**, and applied to the specification by the Planner in the same change.)* Written from Q5.3, Q5.11, Q5.12, Q5.23 to Q5.26,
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

**Q5.27 (where the controller lives, and its seams).** *Answered 2026-12-22: (a).* Architecture §14.1 puts the
playback controller in `app-state`, and `app-state` may import `core`, `engine`, and `audio`
(Q5.5). Today the playground's React `EngineView` (`engine-view.tsx`) owns the engine worker and
its canvas and posts a `render` on every change of `t`, with no bound, and its *Play in sync*
driver keeps module-level state in `sync-check.ts`. `engine` exports `HostMessage` and
`WorkerMessage`, and its `EnginePort` is the worker's side only. `core`'s `createCompiler`
memoises one plan per revision and mode, and needs the app's `resolveAsset`. **(a)** In
`app-state`, `src/playback/`, exported from its root; the app creates it with its session over
ports: a page-side engine port (posts `HostMessage`, hears `WorkerMessage`; the app keeps the
worker file and the canvas transfer), the audio factories (Q5.31), an animation-frame scheduler
and `now` (so the rules run in Node with fakes, as the session's timers do), and `resolveAsset`;
the controller alone posts `plan` and `render`. Cost: the playground's `EngineView` stops posting
on its own (a playground change); a page-side port type of the controller's own, or one added to
`engine`'s root (a change to `engine`, asked in *B*). (b) In each app, `app-state` holding none
of it. Cost: against architecture §14.1, and the rules written twice (Phase 6, Phase 9). (c) A
new package. Cost: a new package, manifests, lint rows, and the dependency rules of §4 changed,
for no gain. **Recommended: (a).** Blocks: *B* as a whole and every session.

**Q5.28 (dependencies, platform, IPC, permissions, schema, presets).** *Answered 2026-12-22: (a).* The controller's
work is scheduling, and what it schedules exists: the compiler, the engine worker's protocol,
the preview host, and the clock. **(a)** None: no third-party dependency, no adapter interface
added or changed (the six stay as frozen, Phase 3 Q3.2), no IPC channel, no Android permission,
no schema change (version 1 frozen), no preset family. Cost: nothing; a need found later comes
back as a question. (b) A `KeepAwake` hold during playback, so a screen does not sleep during a
long preview. Cost: the adapter exists, but it is a behaviour the specification does not ask
for, and export already holds it (stage 5.3). **Recommended: (a)**; (b) belongs to Phase 6 or
Phase 9 if the user wants it. Blocks: *B* and *E*.

**Q5.29 (standing-rule files).** *Answered 2026-12-22: (a).* `app-state`'s `package.json` already declares
`@moviemaker/audio`, `core`, `engine`, `media`, and `platform`; its `tsconfig.json` references
them; `eslint.config.js`'s `app-state` allowlist admits them; `tsconfig.base.json`'s `lib` has
`DOM`, so `AudioContext`, `Worker`, and `requestAnimationFrame` types are there; the playground
declares `@moviemaker/app-state` since stage 5.1's C9. **(a)** No change to a manifest, a
tsconfig, the lockfile, `eslint.config.js`, `tools/`, a Playwright configuration, or a
`vite.config.ts`; the playground's spec files change (Q5.48, Q5.49), which are not on that list.
Cost: nothing; any such change found during a session stops for the user. (b) Approve now a
Playwright project or configuration for the controller's Chrome checks. Cost: a configuration
change for checks that fit the existing `media` project. **Recommended: (a).** Blocks: *E* and
*F*.

**Q5.30 (a new architectural pattern, an ADR).** *Answered 2026-12-22: (a).* ADR-0002 (preview and export share the
plan) and ADR-0008 (one mixer, the `AudioContext` clock as master) govern the controller;
architecture §8.2, §10.3, and §14.1 describe it, and the late-frame rules are Phase 4's.
**(a)** No new pattern, no conflict with an active ADR, no ADR; the architecture's §14.1 gains
the controller as built, after the stage (the Planner). Cost: nothing. (b) An ADR for the
controller's scheduling (one render in flight, latest-request-wins). Cost: an ADR for rules
already recorded in §10.3 and easily changed. **Recommended: (a).** Blocks: *B*; the
architecture update after implementation.

**Q5.31 (who creates and owns the audio parts).** *Answered 2026-12-22: (b).* Stage 5.2's 2026-12-16 criterion says
"the app creates the preview host as the playground does" (its worklet module, its feeding
worker, a 48 kHz context, `createMixPreviewHost`), and that the context and the worker are the
app's; Q5.16 (b) moved the host's creation and its recovery by a new host to this stage, "with
the playback controller". In the playground, `mix-preview-check.ts` creates the context and the
worker in the click and the host after it, and `closeMixPreview` closes the host, terminates the
worker, and closes the context. (a) The app creates the context, the worker, and the host, and
passes the host. Cost: recovery by a new host (Q5.43) needs the app again, through a callback;
the controller cannot create the context in the gesture (Q5.32). **(b)** The app passes
factories (a context at `MIX_SAMPLE_RATE`, its worklet module's URL, a feeding worker that runs
`startMixFeeder` over `createPreparedAudioSource`); the controller calls them, creates the host
with `createMixPreviewHost` and the clock with `createPreviewClock`, and owns them all: at
`dispose` it closes the host, terminates the worker, and closes the context. The app's code
still makes the context and the worker, as the criterion asks; the host is created by
`app-state` on the app's parts. Cost: three factories in *B*; the criterion's "the app creates
the preview host" read as "the app supplies its parts" (to be recorded). (c) The app creates
the context and the worker once and passes them; the controller creates the host. Cost: a new
worker for a recovery (Q5.43) needs a factory anyway. **Recommended: (b)**, one owner for
recovery and disposal. Blocks: *B*, Q5.32, Q5.43.

**Q5.32 (the user gesture, R's DR4 note).** *Answered 2026-12-22: (a).* The playground creates the context in the
click but calls `host.seek` and `host.play()` (which calls `resume()`) in `begin()` after
awaits, relying on Chrome's sticky user activation; Chrome 158 on Windows allowed it (U2).
Electron's renderer and Android's WebView are not checked, and no app exists for either in this
stage. **(a)** `play()` is synchronous up to the resume: it creates the context the first time
and calls `context.resume()` before any await, inside the caller's gesture; the host's `play()`
then finds it running. Cost: a rule on `play()` tested in Node with a fake context (resume
called before the first await); the Electron and WebView checks are then a regression check,
placed in Phase 6 stage 6.4 and Phase 9 stage 9.5 (the user places them). (b) As the playground
does, with the checks in Electron and the WebView. Cost: not checkable in 5.2 (no apps); the
criterion stays open until Phases 6 and 9. (c) Both (a) and a hand check in Chrome that the
first play after a page load is heard. Cost: one hand step. **Recommended: (a)**, adding (c)'s
step to Q5.49's hand session if the user wants it. Blocks: *B*'s `play`, the starting rules.

**Q5.33 (G16: a play whose context is not running after resume).** *Answered 2026-12-22: (a).* The host's `play()`
answers `{ ok: false }`, `'unsupported'`, when the context is not running 1 s after `resume()`
(`MIX_HOST_RESUME_TIMEOUT_MS`); Chrome 158 took 0.86 to 1.8 s after a 14 s suspension; the
playground stops the run instead (`sync-check.ts`). The clock holds while the context is not
running and falls to `'system'` after 2 s, with no switch back within a run. **(a)** Retry
`play()` up to 3 more times (about 4 s in all) while the run continues; if a retry succeeds
after the clock fell to `'system'`, restart the run at the time then read, so the clock follows
the audio again (silent for one priming); after the last, the run goes on silently on the system
clock, with one diagnostic (Q5.45). Cost: a small state machine, tested in Node with a fake
host. (b) Retry while playing, without a limit. Cost: a context that never runs is retried
forever, every second. (c) Retry once. Cost: Chrome's 1.8 s is near the edge; a second slow
resume ends in silence. **Recommended: (a).** Blocks: the G16 rules and their test.

**Q5.34 (the play state and the playing signal, G14).** *Answered 2026-12-22: (a).* G14 makes the clock running,
not `play()`'s resolution, the controller's "playing" signal. The clock holds from a run's start
until its `'start'` anchor is heard (about one priming plus the output latency), and again when
the context stops. **(a)** Four states: `paused`, `starting` (from `play()`, or a seek while
playing, until the clock reads `running`), `playing` (the clock running), and `ended`; a hold
within a run makes it `starting` again. Cost: a UI may flicker between `playing` and `starting`
on a short hold; Phase 6 decides what it shows. (b) Three states, a hold shown as `playing` with
a `waiting` flag. Cost: two signals for one fact. **Recommended: (a).** Blocks: *B*'s state, the
playing-signal rules.

**Q5.35 (latest-request-wins and the bound in flight, Phase 3 G46).** *Answered 2026-12-22: (a).* The engine answers
every `render` once, in order, and has no cancel (architecture §8.2); a burst against a refused
video may open a reader per request before the frame source blocks the key (G46). The *Play in
sync* driver keeps one render in flight while playing; the playground's `EngineView` has no
bound when paused. **(a)** One render in flight in every state; while it is in flight, a newer
request replaces a single pending one, which is posted when the answer comes, unless it asks for
the time just answered and that answer was not skipped. Cost: a scrub's picture lags by one round
trip at most; G46's bound is 1. (b) Two in flight while paused or scrubbing. Cost: a stale frame
can be drawn after a newer one is asked for, and G46's bound doubles. **Recommended: (a)**, the
rule of architecture §10.3 applied in every state. Blocks: the render and scrub rules, G46's
test.

**Q5.36 (when a scrub seeks the audio).** *Answered 2026-12-22: (a).* The host's `seek` flushes the ring and is
silent until the feeder has primed the whole read-ahead (1 s, two fills; SK3), so a seek per
step is heard as silence anyway and makes the feeder read 1 s for every step. **(a)** At the
end only: no audio during a scrub; one `host.seek` when the scrub ends and playback continues
(Q5.37), or at the next play. Cost: a scrub is silent (no audio scrubbing). (b) On each step.
Cost: continuous re-priming and silence; nothing audible gained. (c) At most every 250 ms during
a scrub. Cost: the same silence, fewer reads. **Recommended: (a).** Blocks: the scrub rules and
*B*'s scrub calls (a scrub needs a start and an end).

**Q5.37 (a scrub or a seek while playing).** *Answered 2026-12-22: (a).* The *Play in sync* driver restarts the run
on a seek while running (`host.seek`, `clock.start`, the driver's `restart`). **(a)** A scrub
pauses the run for its length, the picture following it under Q5.35, and the run restarts at the
scrub's last time when it ends; a seek while playing restarts the run at once. Cost: one restart
per scrub, silent for one priming. (b) The run continues during a scrub, each step restarting
it. Cost: the clock never leaves its hold, and the feeder re-primes per step. **Recommended:
(a).** Blocks: the seek and scrub rules.

**Q5.38 (an edit during playback).** *Answered 2026-12-22: (b).* The criteria ask that the controller recompile on
every revision, transient ones included (`selectRevision` answers the gesture's), and hand the
engine and the host the compiler's plan object, "once per revision", never a copy (MX7, PR4). A
drag during playback makes a revision per pointer event; each `setPlan` that changes a segment's
source frames may be heard as a gap of up to one fill (PL2), and each `plan` message is a
structured clone to the engine worker. (a) Every store change whose revision differs: compile,
post `plan`, call `setPlan`, at once. Cost: up to one plan per pointer event, each a possible
gap. **(b)** Compile and send only the latest revision, at most once per animation frame; each
plan sent once, the same object to both. Cost: an intermediate transient revision is never
drawn or heard, which no one can see; "once per revision" read as "at most once, never a copy"
(to be recorded against the criterion). While paused, a new plan asks for a render at the
playhead (Q5.35). **Recommended: (b).** Blocks: the edit rules, *B*; the criterion's reading.

**Q5.39 (an edit that changes the duration during a run).** *Answered 2026-12-22: (d).* `createPreviewClock`'s
`start(from, duration)` fixes the duration for the run, and the clock reads `ended` at it.
(a) Restart the run at the time read on every duration change. Cost: silence for one priming
on every trim during playback. (b) Keep the run's duration; at its end, start a new run if the
movie is longer. Cost: silence at the old end, and a shorter movie plays past its end. (c) Add a
way to change a run's duration to `audio`'s clock. Cost: a change to `audio`'s public interface
and its tests. **(d)** Start each run with the largest safe time as its duration and end it in
the controller when the clock's time reaches the current plan's duration (the clock's own
`ended` unused). Cost: the controller owns the end rule; the clock's contract allows it
(`0 ≤ from ≤ duration`). **Recommended: (d)**, no restart and no `audio` change. Blocks: the end
and edit rules.

**Q5.40 (the end of the movie).** *Answered 2026-12-22: (a).* The specification does not say; the *Play in sync*
driver stops at the end and starts the next run from 0 (`syncStartTime`). **(a)** Stop at the
end, the playhead staying there, state `ended`; Play from there starts at 0. Cost: nothing new.
(b) Stop and move the playhead to 0. Cost: the last frame is not left on screen. (c) A loop
setting. Cost: a behaviour the specification does not have; Phase 8 if wanted. **Recommended:
(a)**; the Planner can draft specification text for the user if wanted. Blocks: the end rules.

**Q5.41 (pause and resume).** *Answered 2026-12-22: (a).* In the playground a resume is a seek to the paused time
(Q4.33 (a)); §7 leaves the app's behaviour to this stage. **(a)** Pause stops the clock and
pauses the host; resume is a seek to the paused time and a play. Cost: silence for one priming
at each resume. (b) Resume plays from the processor's position without a seek. Cost: the
processor ran past the paused time (output latency, a quantum), so picture and sound restart
apart; untested. **Recommended: (a)**, as measured in Phase 4. Blocks: the play and pause
rules.

**Q5.42 (a hidden app).** *Answered 2026-12-22: (a).* In a hidden tab Chrome stops animation frames, so the picture
stops; whether the context and the feeding worker keep running is the hidden-tab hand check's
question (placed 2026-12-18). Android's WebView is not checked. **(a)** The controller pauses
when the app tells it the page became hidden (a visibility input in *B*; the browser's
`visibilitychange`, as `platform/browser`'s keep-awake already uses), and stays paused when it
is shown again. Cost: background listening is not possible. (b) Keep the audio playing; the
picture catches up at the clock's time when shown. Cost: depends on what the hand check finds;
on Android the app may be suspended. (c) Decide after the hand check, run first on the
playground's current driver. Cost: the rule waits; the plan's *C* holds a gap. **Recommended:
(a)**, with the hand check still run and recorded for Phase 9. Blocks: the visibility rule,
*B*'s input, the hand check.

**Q5.43 (a host failure, and a host that cannot be created).** *Answered 2026-12-22: (a).* A failure reaches the
page in `play()`'s or the creation's result and in `stats().failure`; the criterion makes
recovery "with a new host" the app's, which Q5.31 (b) gives to the controller. **(a)** For
`processor-failed`, `feeder-failed`, or `module-failed`: close the host, terminate its worker,
create a new host and worker on the same context, at most 3 times per session (as the job worker,
Q5.15), the run restarting at the time read; after that, and at once for `unsupported` (no
`AudioWorklet`, or a context not at 48 kHz), play on the system clock without sound; one
diagnostic for each (Q5.45). Cost: a recovery path tested in Node with a fake host and in Chrome
by terminating the feeding worker. (b) No recovery: stop, report, and the next Play makes a new
host. Cost: the user has to press Play again; a repeating failure is retried forever. (c) Recover
once. Cost: as (a) with a smaller limit. **Recommended: (a).** Blocks: the recovery rules and
their tests.

**Q5.44 (feed issues, failures, and the reopen target).** *Answered 2026-12-22: (a).* The host has no event for
issues or failures: `stats()` carries each issue once until `reopen` and the failure; the
playground polls it every 100 ms (`wireSession` in `mix-preview-check.ts`) and passes fresh
issues to the session's `reportFeedIssues`; the session calls `reopen` on registered targets
(FI4). **(a)** While a host exists the controller polls `stats()` every 100 ms (one request at a
time), passes each new issue once to `reportFeedIssues`, reads `failure` (Q5.43), registers each
host it creates with `addReopenTarget`, and removes it when the host closes. Cost: a timer while
paused too, since priming after a seek fills. (b) Poll only while playing. Cost: an issue found
while priming at a paused seek waits for Play. **Recommended: (a).** Blocks: *B*'s session
input, the feed rules.

**Q5.45 (playback diagnostics).** *Answered 2026-12-22: (a), with no session method (K12).* The store's `DiagnosticKind` is `'document'`,
`'platform'`, `'job'`, `'feed'`, or `'engine'` (*B1*, accepted); the session reports only feed
issues (`reportFeedIssues`). Late frames have no diagnostic (Q4.30 (a)). **(a)** A new kind
`'playback'` and a session method to report one (changes to *B1* and *B3* as accepted), for a
host failure, a host that cannot be created, and a play that kept failing (Q5.33); the engine's
`diagnostic` messages as `'engine'`; frame skips and late frames only in the controller's
counters; the plan's own diagnostics (missing media, presets) left to Phase 6's UI, which reads
them from the controller's current plan. Cost: two additions to the accepted interface. (b) No
diagnostics: the controller exposes its counters and last failure and the app reports. Cost:
each app writes the same mapping. (c) As (a) but through `'engine'` and `'feed'`, no new kind.
Cost: a host failure filed as a feed issue misleads. **Recommended: (a).** Blocks: *B*, *B1*,
*B3*, the diagnostic rules. *(2026-12-22, the Plan's *B8*: 5.1's public store already has
`reportDiagnostic` (`session.store`, checked in `packages/app-state/src/session/session.ts`), so
(a) needs no session method and *B3* stays as accepted; (a)'s one change is `'playback'` in
*B1*'s `DiagnosticKind`.)*

**Q5.46 (a plan without audio).** *Answered 2026-12-22: (a).* Architecture §10.3 says "When there is no audio, the
clock still runs from the `AudioContext` (the processor mixes silence); given no audio at all it
runs in `'system'` mode"; stage 5.2's criterion says the clock is given `{ audio: { context,
host } }` "when there is audio and nothing for a plan without audio (`'system'` mode)". A video
without an audio track gives no audio segment (`core`'s `audio-segments.ts`, the asset's
`metadata.audio` absent; stage 5.1 *K* item 13). **(a)** Once a context exists, always play
through the host in `'audio'` mode, the processor mixing silence for a plan with no segment, so
an edit that adds the first sound changes nothing; `'system'` only when no host can run (Q5.33,
Q5.43). Cost: a silent project also needs the gesture's context. (b) `'system'` mode for a plan
with no audio segment, `'audio'` from the next run after an edit adds one. Cost: an edit that
adds music during a run is not heard until a restart, or forces one. **Recommended: (a)**; the
criterion's wording is then amended to match §10.3 (the Planner, with the user's answer).
Blocks: the clock rules, *B*.

**Q5.47 (a document change).** *Answered 2026-12-22: (a).* The playhead lives in the controller (Q5.18 (b)); the
session's document can change under it. **(a)** On New, Open, a restore, or Close the controller
stops, sets the playhead to 0, and compiles the new document's revision (none after Close);
undo and redo are edits (Q5.38) and keep playing. Cost: nothing new. (b) Keep the playhead,
clamped to the new duration. Cost: a new project opens in the middle. **Recommended: (a).**
Blocks: the document rules.

**Q5.48 (the playground's drivers, specs, and benchmark).** *Answered 2026-12-22: (a).* §7 says stage 5.2 replaces
both `sync-play.ts` with `sync-check.ts` (*Play in sync*) and `play.ts` (the 33 333 µs stepper).
The stepper is what `tests/media/playback.spec.ts` asserts (the *Play* button stepping every
frame, "Last frame: t …") and what `decode-benchmark-play.ts` uses for `pnpm benchmark:media`;
`preview-clock.spec.ts` drives *Play in sync* through its hook. **(a)** The controller replaces
*Play in sync* and its hook; `preview-clock.spec.ts` drives the controller with the same
assertions; the stepper stays as the decode check behind `playback.spec.ts` and the benchmark,
renamed so it is not taken for playback. Cost: two play controls in the playground. (b) Replace
both, rewriting `playback.spec.ts` for a clock that drops frames. Cost: its every-frame
assertions change (asked of the user as a loosening) and the benchmark needs its own stepper.
(c) Keep all three beside the controller. Cost: three drivers of one engine view. **Recommended:
(a).** Blocks: *F*'s playground sessions, *D*'s browser checks.

**Q5.49 (what is checked where, and by whom).** *Answered 2026-12-22: (a).* Playwright runs Chrome with
`--mute-audio`, and headless with SwiftShader; anything heard is a hand session on the dev
server, recorded from the user's words. The crossfade criterion asks for a crossfade between two
videos heard; the playground's crossfade plan uses one fixture, `video-h264-aac`, twice
(`mix-preview-check.ts`), which may not let the ear tell the crossfade apart. **(a)** Every rule
in Node with fakes; in Chrome (the `media` project), the controller over the real engine worker
and host: latest-request-wins in the render log, an edit while playing with the clock still
running, a suspended context (G16), and a terminated feeding worker (Q5.43); by hand, the user
on Windows in Chrome on the dev server: the hidden tab, the crossfade heard over a second,
distinct video fixture (made in house by `pnpm fixtures:media`, within Phase 3 Q3.3's budget of
1 MB each and 5 MB in all, not yet checked), and the sync pattern heard once through the
controller. Cost: one fixture and one hand session. (b) As (a) with the existing crossfade plan.
Cost: the crossfade may be inaudible between two copies of one sound. (c) As (a) plus a headed
run on the NVIDIA machine. Cost: a second machine for a check the gate's headed run already
covers. **Recommended: (a).** Blocks: *D*, *F*'s hand sessions, the fixture media.

**Q5.50 (sharing the engine worker).** *Answered 2026-12-22: (a).* The playground's `EngineView` creates the engine
worker and its canvas in a React effect (recreated under StrictMode), posts `plan` on every plan
change and a `render` on every time change, and serves `capture`, `renderAt`, render delays, and
context loss for the golden-frame and media specs, numbering requests with its own counter;
`engine` exports only the worker side's `EnginePort`. **(a)** The controller is attached to the
view's worker by `attachEngine(port)`, which answers the detach; it posts only `plan` and
`render`, takes request IDs from the port's `nextRequestId()`, the app's one counter, and
ignores other answers; while attached, the app posts no `plan` or `render` of its own, and a
fixture view detaches it first. Cost: the app writes a small port over its worker. (b) The
controller creates and owns the engine worker, given a canvas, and exposes capture and context
loss for the specs. Cost: development-only messages enter the public interface, and the
canvas's lifetime moves out of the view. (c) The port given at creation, request IDs in a
range of the controller's own. Cost: the view's worker cannot be recreated, and two counters
must never meet. **Recommended: (a).** Blocks: *B2*, *B4*, *B7*, *B10*.

**Q5.51 (seeing a document change).** *Answered 2026-12-22: (a).* 5.1's `OpenDocument` (*B1*, accepted) has
`history`, `readOnly`, `revision`, `file`, `cleanRevision`, and `dirty`; every edit replaces it
and its history, Save As changes `file`, and opening the same file twice gives equal fields, so
none of them tells a new document from an edit. The session knows (its internal `onOpened`) but
does not say. **(a)** `OpenDocument` gains `readonly opened: number`, increasing per session at
each New, Open, or restore that succeeds and kept by every edit; the controller compares it.
Cost: one field added to the accepted *B1*, set by the document controller. (b) The app calls a
`documentChanged()` on the controller after each New, Open, restore, or Close. Cost: each app
must remember it, and a missed call keeps playing the old playhead on a new document. (c) Guess
from the history (a revision not reachable from the last one). Cost: wrong for an undo past a
gesture's base and costly to check. **Recommended: (a).** Blocks: *B5*, *B8*, the document
rules; touches `app-state`'s store and document controller.

**Q5.52 (playing an empty movie).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, TR10.)* A
document whose plan's `duration` is 0 (a new, empty project; Q5.21's empty project)
can be played: the clock's run would end at once and never read `running`, so `play()`'s
promise (B4) would wait on a state it never reaches. **(a)** `play()` still creates and resumes
the context in the gesture (AU1), starts no run, leaves the state, and resolves
`{ ok: false, refused: 'empty' }`, a fifth `PlaybackRefusal` (a change to the proposed *B4*).
Cost: one refusal more for the apps to ignore. (b) The run starts and ends at its first frame;
`status` goes to `ended` and `play()` resolves `stopped`. Cost: a host seek and play for
nothing, and `stopped` then means two things. **Recommended: (a).** Blocks: TR10, *B4*'s
refusals.

**Q5.53 (the picture after Close).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, DO2.)* The
engine's protocol has no message that clears its plan (`plan` takes an `EditPlan`); after Close
the last picture drawn stays on the canvas. **(a)** The controller posts nothing on Close; the
app's view hides or empties its canvas when there is no document (Phase 6 stage 6.1's view, the
playground's fixture views). Cost: each app does it. (b) A new `clear` message in `engine`'s
protocol. Cost: a change to `engine`, which Q5.28 (a) rules out, and its tests. (c) The
controller posts an empty plan of its own making. Cost: a plan not compiled from a revision,
against B5. **Recommended: (a).** Blocks: DO2.

**Q5.54 (hidden during a scrub).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, VS1.)* Under
Q5.37 (a) a scrub pauses a run and restarts it at the scrub's end; under Q5.42 (a) hiding the
app pauses. A page hidden during a scrub (a drag cut short by a window switch) leaves both.
**(a)** Hiding drops the scrub's remembered run: the scrub's end restarts nothing, so a shown
app is paused, as after any hide. Cost: none found. (b) Hiding changes nothing during a scrub;
its end restarts the run, possibly while hidden. Cost: playback starts in a hidden page, which
Q5.42 (a) means to avoid. **Recommended: (a).** Blocks: VS1, SB5.

**Q5.55 (a port that throws).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *D*, T39, T71.)* *B2*'s
ports are the app's code; *C*'s ER4 covers the audio's rejections, not a port's throw, and
TR1 says `play()` never rejects. **(a)** An audio port that throws (`createContext`,
`startFeeder`) is treated as a creation answering `unsupported` (AU4): the sound silent until
`dispose`, one `playback:host-unavailable`, `play()` resolved, the run on `'system'`; an engine
port that throws (`postMessage`, `nextRequestId`) has its error rethrown asynchronously, the
slot freed, and the next frame posts. Cost: a bug in the app's wiring is a silent movie and a
logged error, not a failed click. (b) Every throw propagates to the command that called the
port, so `play()` rejects and `seek` or a frame throws. Cost: TR1 and *B4*'s "resolved, never
rejected" change, and a throw inside a frame callback stops playback with no state to show it.
(c) A throw is a programming error and nothing is promised. Cost: no test can pin it, and
DP1's closing may be left half done. **Recommended: (a).** Blocks: *D*'s T39 and T71, and a
rule to add to *C* beside ER4 when the plan is finalised.

**Q5.56 (the system-mode case in Chrome).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *D*, D6.)*
`preview-clock.spec.ts` checks *a plan with no audio plays at the right speed in system mode*,
with no host (`stats.host` null). Under Q5.46 (a) a plan with no audio runs on the audio clock
once a host exists, and under PG1 the playground has one controller, made with `audio` ports.
**(a)** The hook disposes the session's controller, makes one without `audio` for that case,
and restores the first after it; one controller exists at a time, and the assertion is
unchanged. Cost: the hook gains a test-only path. (b) The case leaves Chrome and is proved in
Node only (T22). Cost: a browser assertion is dropped, a weakening that is the user's to
accept. (c) A test-only controller option forcing `'system'`. Cost: a public option for tests
in `app-state`'s root. **Recommended: (a).** Blocks: *D*'s D6.

**Q5.57 (H3's second video fixture).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *F*, C9.)* Q5.49 (a)
asks for the crossfade to be heard over a second, distinct video fixture. Read at `23b7c91`:
the generator (`apps/playground/src/media-fixtures/generate.ts`) writes every tone at 440 Hz ×
(channel + 1), so a second video made from its present specs sounds as `video-h264-aac` does;
its modules are written to `packages/media/src/fixtures/` with a generated `index.ts`, and
`media.spec.ts` and `jobs.spec.ts` each assert 16 fixtures and loop over them (at least one
test each per fixture). The 16 modules are 510 860 bytes (Phase 3 Q3.3 and Q3.4: 1 MB each,
5 MB in all). **(a)** The generator's audio spec gains an optional tone frequency, its default
the present one, so no existing module changes; one new spec, `video-h264-aac-660hz` (60
frames at 30000/1001, AAC 48 kHz stereo 1.9 s, tones of 660 and 1 320 Hz, about the 79 KB of
`video-h264-aac`, not measured), generated by the Coder on Windows in Google Chrome with
`MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media` (never in CI), as Phase 4
stage 4.3's C7 made the tone; `media.spec.ts` and `jobs.spec.ts` gain its expectations and
count 17 (at least 2 more browser tests); PD2 and *E*'s `packages/media/**` row read "no source
file of `media`", the fixture being test material. Cost: a seventeenth fixture, two spec
edits, and PD2 narrowed. (b) No new fixture: H3 crossfades `video-h264-aac` into
`video-h264` (no audio), so the ear hears one side fade out against silence. Cost: the
criterion's "crossfade between two videos" is heard on one side only. (c) No new fixture: H3
crossfades two clips of `video-h264-aac` at different volumes (0 dB and −12 dB), so the level
moves across the transition. Cost: the same tones on both sides; a gap or click is audible, the
crossfade itself less so. **Recommended: (a).** Blocks: *F*'s C9, C11's crossfade project,
H3.

**Q5.58 (stage 5.3 beside stage 5.2).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *G*.)* Stage
5.3 depends on 5.1 and Phase 7 stage 7.1, not on 5.2, so the stage list would let it run
beside this stage. Its export controller would add names to `app-state`'s root, whose exact
list T84 asserts, and would touch the playground's `app.tsx` and `app-session.ts`,
`tests/media/`, the test instructions, and `AGENTS.md`'s counts, all of which this stage's
sessions or P change; §7 records that parallel Coder runs share a terminal and
`node_modules`. **(a)** Stage 5.3's plan, docs only, may be written by the Planner once this
plan is accepted, never in the same run as another Planner edit of this document; its sessions
start after this stage's P. Cost: stage 5.3's code waits for 5.2's close. (b) Its sessions
interleave with this stage's, one Coder run at a time, each stage's sessions in their own order
and the shared files (`index.ts`, `app.tsx`) ordered by the Orchestrator. Cost: each stage's
expected counts (T84's list, the unit and browser totals) drift under the other, and a failure
in the gate has two stages to blame. (c) Stage 5.3's plan waits too, until this stage's P.
Cost: nothing in parallel at all. **Recommended: (a).** Blocks: *G*'s *Others* column and
stage 5.3's start; no session of this stage.

**Q5.59 (the picture at the end).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *I*, I14.)* Read at
`23b7c91`: `renderFrame` takes the visual segment with `start ≤ t < end`
(`packages/engine/src/render/render-frame.ts` line 103), so at `t = duration` no layer is drawn
and the frame is the project background. TR8 posts no render at `duration`, so a run that ends
keeps its last frame (Q5.40 (a)); RV6, EP1, TR5, and SB2 can each post one at `duration`.
**(a)** A render the controller posts for a playhead at `duration`, when `duration` > 0, asks
for `duration − 1` µs, the last instant of `[0, duration)`; `state.t` stays `duration`. Cost:
one rule and its test; the render log shows a time one microsecond short of the playhead.
(b) Nothing: the end shows the background except after a run. Cost: the picture at the end
depends on how the playhead got there (an edit while `ended` blanks it). (c) The playhead never
reaches `duration`: every clamp is to `duration − 1`. Cost: *B3*'s range, TR8's `t = duration`,
and T49 and T97 change, and a time readout shows one microsecond short of the length.
**Recommended: (a).** Blocks: a rule beside TR8, *D*'s T19 and T49.

**Q5.60 (the canvas after a context loss while paused).** *Answered 2026-12-22: (b).* *(2026-12-22, from the
Plan's *I*, I19.)* Read at `23b7c91` (`engine-worker.ts`): on a loss the worker forgets its
targets and posts one `context-lost` diagnostic; every render is skipped `context-lost` until
the browser restores the context, which the worker notes silently, posting `context-restored`
only after the next render that succeeds. Playing, RQ5 asks at every frame; paused, RQ2 posts
nothing more after the skip. (a) Nothing: the canvas stays as the loss left it until the next
command (a seek, a play, an edit). Cost: a paused picture can vanish after a GPU reset with no
way back but a command. **(b)** While `paused` or `ended`, a render answered `frame-skipped`
`context-lost` is asked again after 100 ms through the scheduler's `setTimeout`, until a
`frame-ready` or any command, the timeout cleared at `dispose`. Cost: one rule and its test; up
to ten skipped messages a second while the context stays lost. (c) The engine posts a message
when the context is restored. Cost: an `engine` protocol change, against PD2 and Q5.28 (a).
**Recommended: (b).** Blocks: a rule beside RQ8, a test in *D*.

**Q5.61 (the sound after AU5's retries run out).** *Answered 2026-12-22: (b).* *(2026-12-22, from the Plan's *I*,
I24.)* *B3* makes the silence `unsupported` last until `dispose`, and AU5 closes the host.
G16's measure (a context suspended about 14 s took 0.86 to 1.8 s to resume) and a `play()` made
outside a gesture (a shortcut handled after an await) both reach it, and then no later click
brings the sound back. (a) As *B3*: silent until `dispose`. Cost: one bad start silences the
session; reloading the app is the way back. **(b)** The next `play()` clears a silence caused
by `play()`'s failures (not AU4's, a creation refused for a platform's lack), creates a new
feeder and host on the same context as AU3, and runs AU5 again; each such host counts against
HR3's `PLAYBACK_MAX_HOST_RECOVERIES`. Cost: *B3*'s "until disposed" narrowed, AU5 and HR3
amended, a test; a context that never runs costs one attempt of about 4 s per click. (c) AU5
keeps the host open after the last failure and the next `play()` retries `host.play()`. Cost:
a host left open while silent, and AU5's closing changes. **Recommended: (b).** Blocks: *B3*,
AU5, HR3, *D*'s T27.

**Q5.62 (the context suspended during a run).** *Answered 2026-12-22: (b).* *(2026-12-22, from the Plan's *I*,
I25.)* No rule of *C* covers it. Read at `23b7c91`: the clock holds while `context.state` is not
`running` (`preview-clock.ts` line 173), falls to `'system'` after the hold limit (2 s by
default), and does not switch back within the run (FB3); nothing calls `resume()` during a
run. The causes: the system or another app taking the audio (a call on Android), a device
switched, a browser suspending a background context. (a) No rule: the picture stops for 2 s
(`starting`, CL3), then runs on the `'system'` clock, silent while the context stays
suspended, unfollowed if it comes back; a `pause` and `play()` restore both. Cost: a silent
movie the user must stop and start. **(b)** At a frame whose context state is neither
`running` nor `closed` after the run reached `playing`, the controller pauses as TR4 does,
`status` `paused`, `sound` unchanged; the next `play()` from a click resumes the context in the
gesture (AU1). Cost: a rule and its test; a suspension the system lifts by itself still leaves
playback paused. (c) At such a frame it calls `context.resume()` once, outside a gesture
(Chrome may allow it after the page's sticky activation; not checked), and pauses only if the
clock then falls to `'system'`. Cost: rests on an unverified policy that differs by platform.
**Recommended: (b)**, with Android's audio focus checked on a device in Phase 9 stage 9.5.
Blocks: a rule in *C*'s CL group, a test in *D*. *(Decision of the user, 2026-12-22, from C12,
the Plan's *K* K47: (b) is kept. The Phase 4 fallback case of `preview-clock.spec.ts`, which
suspended the context after the run reached `playing`, keeps every assertion and changes its
setup: the context is suspended before the run reaches `playing`, where the clock's hold and
fall apply (CL3, CL4); a suspension mid-run is CL6's, checked by T103 and Phase 9 stage 9.5.)*

**Q5.63 (the clock reading the sync spec needs).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *K*,
K22.)* `preview-clock.spec.ts` (at `23b7c91`) reads `syncPlay.read()` at lines 236, 794, and
849: its sampler records each reading's `state` and `t`, and two assertions compare a whole
reading, `toEqual({ t: SEEK_TO_US, state: 'holding', mode: 'audio' })` right after a seek and
`toMatchObject({ t: paused.t, state: 'paused' })` right after a pause. `sync-check.ts` answers
it synchronously from its clock (line 409). *B4*'s controller gives `getState()` (`status`, no
`holding`, no `mode`) and `stats()` (a promise, the clock's statistics, not a reading), and
the seam that holds the clock is internal (LR4). **(a)** *B4* gains `readClock():
PreviewClockReading`, synchronous: the current run's clock read at now, or `{ t, state:
'paused', mode: 'system' }` with the playhead's `t` when no clock exists; the hook's `read()`
calls it. Cost: one method on the public interface, a rule, and a Node test; no assertion
changes. (b) The hook builds a reading from `getState()`: `status` mapped to `state`
(`starting` to `holding`), `mode` from `sound`. Cost: `starting` also covers the wait for the
host and the retries, so the seek assertion may read `holding` for another reason, and a
`'system'` fall within a run is not seen; the assertions hold in form but test less, a
weakening that is the user's. (c) The two whole-reading assertions are rewritten over
`getState()` and the sampler over `stats()`. Cost: assertions changed, the user's alone, and the
sampler made asynchronous. **Recommended: (a).** Blocks: *B4*, a rule in *C*, *D*'s D6 and a
Node test, *F*'s C6 and C11.

**Q5.64 (H3's second video differs in sound only).** *Answered 2026-12-23: (a).* *(2026-12-22, from C9's report,
`38938cb`.)* Q5.57 (a) asked only for a new tone; C9 built exactly that, so
`video-h264-aac-660hz` paints every frame through `generate.ts`'s one pattern
(`patternRects` with `videoRingColor(frame)` from `fixture-patterns.ts`), the same picture as
`video-h264-aac`. **(a)** Accept it: H3 is a hearing check (stage 5.2's criterion, the
crossfade *heard*; ED2, PL2), and the two sides differ in what H3 listens to; the picture's
crossfade is checked against computed pixels by the golden-frame specs (Phase 2,
`transitions.spec.ts`). Cost: none in code; across the transition the picture shows no visible
change, and "distinct" in Q5.49 (a) and H3 reads "with a different sound". (b) A further Coder
session before H3 (after C10, never beside uncommitted playground changes): the generator
gains a picture option for the new spec (another ring colour sequence or quadrant order), the
module is regenerated in Chrome on Windows, and every spec or test that checks a fixture's
decoded pixels against `videoRingColor` is read and, where it covers the new fixture, given its
picture (`fixture-source.ts` and the decode specs use the pattern; whether any loops over every
fixture is not checked). Cost: a change to `generate.ts` and perhaps `fixture-patterns.ts`
beyond the accepted plan, a regenerated module, more smoke runs; not known to be cheap.
**Recommended: (a)**, since (b) is not shown to be cheap and H3 listens rather than looks.
Blocks: H3's wording only under (a); a session before H3 under (b); C10 to C14 and R in
either case not.

**Q5.65 (the hook's volume edit without a command).** *Answered 2026-12-23: (a).* *(2026-12-22, from C11's report,
`654f71e`.)* `core`'s eleven commands have none that sets a clip's volume, so the hook's
`edit('volume')` toggles the first music clip's (else the first video clip's) volume between 1
and 0.5 by building a command result by hand and running it through `store.execute` under the
name `'trim-music-clip'`. It reaches the controller as any revision does (ED2, T62's rule), but
it is not a command of `core`. **(a)** Accept it for the test hook only, with a dated note in
the hook's doc comment saying so; the app never does it. Cost: none in code; the convention is
bent in the playground's test surface only. (b) A later session adds a volume command to
`core` (a commands and perhaps a schema matter, a question of its own) and the hook uses it.
Cost: work beyond the accepted plan, in `core`. (c) Drop `edit('volume')` from the hook and
the volume case from T91 and H3, editing with `'transition'` and `'shorten'` only. Cost: the
criterion's "a volume or a fade loses nothing" (PL2) is then not exercised in Chrome or by
hand. **Recommended: (a).** Blocks: C13's T91 and H3 under (c); nothing under (a).

**Q5.66 (C12's departure 2: the posts before the click).** *Answered 2026-12-23: (a).* *(2026-12-22, from C12's
report, `9b6ec09`; *K* K48.)* The controller posts two renders at `t` = 0 for the open
document before *Play movie* is clicked, and counts them; the page's watch sees them, so
`expectIncreasing(watched.posts)` fails on the repeated 0. C12 feeds `expectIncreasing` and
`answeredPosts` `runPosts(watched)`, the posts since the click, in the pattern and silent cases;
every assertion's text, and posted-equals-counters over the whole watch, unchanged. **(a)**
Accept: the order is checked over the run's posts, which is what the old driver-only watch saw.
Cost: none; the two pre-click draws are checked only by the equality. (b) Keep
`watched.posts` and change `expectIncreasing` to allow the open document's leading `t` = 0
draws. Cost: a change to a shared helper, a spec session. (c) Clear the counters and the watch
at the click through the hook. Cost: a hook change and a spec session; the equality then no
longer covers the pre-click draws. **Recommended: (a).** Blocks: nothing before C14 under (a);
a session before C14 under (b) or (c).

**Q5.67 (test-only methods on the playback hook for C13).** *Answered 2026-12-23: (a).* *(2026-12-23, from C13's
stopped run at `9b6ec09`; *K* K49.)* T93 and T94 read the store's `diagnostics` and T90 a
state log; nothing on the page exposes either, and `playback-hook.ts` is not in *F*'s C13 row.
**(a)** Add `diagnostics()` (returns `session.store.getState().diagnostics`) and `stateLog()`
(an append-only log of the controller's state changes, with the clock reading at each change,
since the last `arm`) to the hook; the assertions stay as planned. The hook's methods are test
surface, not vocabulary, and no interface of part *B*'s package API changes. Cost: two hook
methods and C13's file list widened to `playback-hook.ts` (which then also takes Q5.65 (a)'s
dated note). (b) Add only `diagnostics()` and keep T90 as a polling check of `state().status`
against `read().state` at about 10 ms. Cost: T90 is weaker if `playing` lasted under one poll
interval, a recorded departure for the user. (c) Add nothing: T90, T93, and T94 become
Node-only (T35, T36, T37, T40 and the controller tests already pin the rules) and the Chrome
spec drops them. Cost: Chrome cases removed, a recorded departure; the browser total falls
below 311. **Recommended: (a).** Blocks: C13 in every case (its file list or its cases), then
C14.

**Q5.68 (T91's anchor check and Chrome's jump-anchor pairs).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C13's finishing runs; *K* K50.)* Chrome on Windows posts extra `'jump'`
anchors in pairs (+128 frames, then offset 0) at random times, about one per 8 s, even before
any edit; T91's whole-run check failed on both transports in some runs. **(a)** Accept the
reworked T91: anchors, `'start'` and `'jump'`, strictly in a window of about 150 ms around each
edit; over the whole run only `'start'` anchors and `framesMissing`; with C13's other spec and
hook adjustments (D7's note). Cost: an extra `'jump'` far from an edit goes unchecked in Chrome
(the Node tests pin the rules). (b) Keep the whole-run strict check. Cost: T91 fails at random
on Windows, on a cause outside the controller. (c) Drop the anchor check from the Chrome case.
Cost: T91 no longer shows an edit adds no anchor in Chrome. **Recommended: (a).** Blocks: C13,
then C14.

**Q5.69 (T90's CL2 check and the hook's re-read).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 2.)* The hook's `stateLog()`
took its clock reading after each change, and the live clock can flip `running` → `holding`
in between (1 in 120 loaded starts); the preview clock is made inside the controller and
`PreviewClock.read` is live, so the hook cannot get the controller's own reading. **(a)** The
controller's state carries the clock reading it used for its latest status change (e.g.
`PlaybackState.lastReading`, the shape of `readClock()`'s answer), so the hook's `stateLog()`
entries carry that very reading and the Chrome CL2 check stays exactly as strict. Cost: a
change beyond part *B*'s accepted interface, approved for this purpose only (*B3*'s note), in
`controller.ts`, its tests, and the hook. (b) Make T90's CL2 check Node-only. Cost: a Chrome
assertion dropped; the browser total falls below 311. (c) Allow the re-read in the spec. Cost:
a loosening. **Recommended: (a).** Blocks: remediation 1, then C14's re-run.

**Q5.70 (T90's shared-page `mode` `'system'` under load).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 3.)* Reproduced only under
heavy CPU starvation (13 burner processes, 2 workers: 9 of 24), 0 of 15 under 6 burners, 0 of
120 loaded diagnostic starts: the clock's 2 s hold limit falls back to the system clock by
design. **(a)** Record it as a known load flake like Phase 3 G65 (*I*): the assertion stays;
a failing run is re-run and both runs reported. Cost: a red run under heavy load needs a
re-run. (b) Change what the spec waits for. Cost: the audio clock cannot be forced under
starvation, so it is a loosening. **Recommended: (a).** Blocks: C14's re-run, P (the user
confirms the known limit). *(Superseded 2026-12-23 by Q5.71 (a) for the :521 shared shape,
*K* K52; kept for shapes seen only under load.)*

**Q5.71 (T90's cold start beyond the hold limit).** *Answered 2026-12-23: (a).*
*(2026-12-23, from remediation 1's runs; *K* K52.)* T90's shared case is the first of its
worker, on a fresh page; its cold start (the context, the worklet module, the feeding worker,
and 1 s of priming, under 7 parallel workers) can exceed the preview clock's 2 s hold limit,
and the clock falls to the system clock with `lastFallback` `'output-stalled'`, by design
(Phase 4 FB2): 4 of 10 cold shared starts under parallel load, 0 of 10 on `'port'`, 2 of 10
alone, repeated; 4 of remediation 1's 7 full runs. **(a)** Keep T90's assertion strict and change its
setup: one unasserted warm-up play first; and add a separate Chrome case per transport
asserting the cold start's true behaviour: `{ ok: true }`, `playing` reached, and the clock's
`mode` either `'audio'` or `'system'` through the hold limit's fall, with reason
`'output-stalled'` no earlier than the hold limit. Cost: 2 more Chrome cases (311 → 313
listed). (b) Give the clock a longer hold limit in the app (100 to 10 000 ms). Cost: a
behaviour change to Phase 4's default and an interface addition. (c) Accept the flake. Cost:
about half of full runs fail. **Recommended: (a).** Blocks: remediation 2, then C14's re-run.

**Q5.72 (R's should-fix findings at `24dc182`).** *Answered 2026-12-23: (a).*
*(2026-12-23, from R's reports `C:/tmp/r52-A-report.md` and `C:/tmp/r52-B-report.md`; *K*
K53.)* No finding blocks; five are should-fix: a listener that calls a command mid-command
makes `play()` throw or leaves an inconsistent state (R1 to R4); a seek during a pending
`host.play()` that then answers `unsupported` leaves the run silent with no retry (O4); and
three rules have no catching test (D14 for EP3 and EP4, F4 for RV6, P5 for CL4). S1, rule tags
in source comments, breaks the test instructions; R5, `-0` accepted as a playhead, is a note.
**(a)** A Coder's **remediation 3** (Node only) fixes all should-fix findings and S1, under new
rules ER6 (re-entrant listeners), TR12 (the next run calls `host.play()` again), and TR13
(`-0` is `0`), with tests T105 to T110; then the gate once more (C14 re-run 2) and R's
re-check of the fixes. Cost: one more Coder session, a gate, and a re-check before H2 and H3.
(b) Only the missing tests (D14, F4, P5); R1 to R4, O4, S1, and R5 recorded as known limits.
Cost: a `play()` that can throw from a UI subscriber and a silent run carried into Phase 6;
the test instructions broken. (c) Every finding a known limit. Cost: as (b), and three rules
without a catching test. **Chosen: (a).** With it the user confirmed RV6's literal reading
(F4): from `ended`, a shorter plan gives `paused` at the new `duration`, a longer one
`paused` at the old `t`, one of the same `duration` stays `ended`. Blocks: remediation 3, C14
re-run 2, R's re-check, then H2, H3, and P. *(2026-12-23: remediation 3 done, `03f0c2c`;
Q5.72 is closed; C14 re-run 2 and R's re-check remain.)*

**Q5.73 (notifications outside a command, R's re-check of `03f0c2c`).** *Answered
2026-12-23: (a).* *(2026-12-23, from `C:/tmp/r52-C-report.md` and `C:/tmp/r52-C.md`, the
reproductions `C:/tmp/r52/zz-d.test.ts`; *K* K54.)* Remediation 3's ER6 defers a command's
notifications and guards a frame's with `runEpoch`, but the notifications the audio's
background events send (AU5's retire, a host failure, the poll, a recovery) and the plan
feed's `clearPlan` and `documentChanged` go out at once, and the work after them goes on
whatever a listener did: a listener's `pause()` is undone and renders follow it (N1, N2b);
a listener's `dispose()` is followed by `clock.start`, `startFeeder`, and `createHost`
(N1b, N2); a listener's `seek()` on a host failure leaves a host and a feeder never closed
(N11); a listener's `endScrub()` on an emptied plan starts a run at `t` 48 000 with
`duration` 0 (N12); and with no listener command, emptying the sequence notifies `t` 2 s
with `duration` 0 (N12a). All five predate remediation 3. **(a)** A Coder's **remediation
4** (Node only) closes the family: those notifications go through ER6's deferral and epoch
guards (new rule ER7), the feed clamps before notifying (new rule RV7, *B3*'s invariant as a
rule), with tests T111 to T116 adapted from R's; then the gate once (C14 re-run 3) and R
re-check 2 on the new diff. Cost: one more Coder session, a gate, and a re-check before H2
and H3; the third round of fixes since C14's failure, so a further failure returns to the
Planner and the user. (b) Fix only N11 (a host and a feeder never closed after `dispose`:
DP1) and N12a (*B3*: emptying the document notifies `t` 2 s with `duration` 0, `clearPlan`
notifying before the clamp), and record the rest as known limits. Cost: a smaller change, but
a UI subscriber's `pause` or `dispose` on a sound change can be undone or followed by a
restart, carried into Phase 6. (c) Record the family as known limits. Cost: as (b), and a
leaked host and feeder after `dispose` and a notified `t` past `duration`. **Chosen: (a).**
Blocks: remediation 4, C14 re-run 3, R re-check 2, then H2, H3, and P.

**Q5.74 (`preview-clock.spec.ts` :673, the sync pattern's clock rate under full-run load).**
*Answered 2026-12-23: (a).* *(2026-12-23, from C14 re-run 3, `C:/tmp/c52-gate4/report.md`; *K* K55; *I*.)* The
shared-page case of the sync pattern, a Phase 4 assertion ported unchanged by C12 and never
loosened, failed three times since C12 in about ten full runs, never in a run of the file
alone, and passed each time on a re-run: C14's headed run (flashes, got `[15]`), remediation
2's headless H2 (a rate deviation of 0.00215), and C14 re-run 3's headless run ("the clock
advanced 9940.5 ms in 10010.5 ms", 0.00699), each against the 0.002 tolerance, with :1171
as its cascade. The deviations vary from 0.2 % to 0.7 %, so it is not a fixed offset.
Phase 4's gate had it clean in three headless runs and one headed, with the old *Play in
sync* driver. **(a)** Accept it as a known load flake like Phase 3 G65 (*I*): the assertion
and its tolerance unchanged; a failing run is re-run (the file alone) and both runs
reported (Q5.70 (a)'s rule). Cost: a red full run now and then (three in about ten); a
real regression of the clock's rate under load could hide behind the re-run until it also
fails alone. **(b)** A diagnosis session (a Coder, Node and Chrome): whether the
controller's frame loop or the hook's recorders add load that distorts the sampling of the
sync pattern, against Phase 4's clean runs; a fix only if one is found, through a new
question. Cost: one more Coder session with a browser before P, and the outcome may still
be (a). **(c)** Loosen the tolerance. Cost: weakens a Phase 4 assertion, against the
standing rule that nothing is loosened. **Not recommended.** **Recommended: (a).** Blocks:
nothing before P (R re-check 2, H2, and H3 go on); P records the answer in *I*. **Chosen:
(a)** (the user, 2026-12-23, "a and a"): the :673 shape is a known load flake in *I*; the
assertion and its tolerance stay unchanged; a failing run is re-run once, the file alone,
and both runs reported.

**Q5.75 (session-store listeners on the controller's diagnostics, R re-check 2 of
`816f684`).** *Answered 2026-12-23: (a).* *(2026-12-23, from the Reviewer's findings log
`C:/tmp/r52-D.md` and its draft report `C:/tmp/r52-D-report.md`, the verdict pending; the
reproductions `zz-e.test.ts` in the clone `C:/git/_rev52`; *K* K56.)* Remediation 4 fixed
N1 to N12a, but the same family appears one layer out: the controller reports diagnostics
through the session store (`reportDiagnostic`) inside its own deferred work, and the store
notifies its listeners at once, so a **store** listener that calls a controller command runs
it nested inside that work, which then goes on against the state the listener left: a
`pause()` undone and renders after it (E1, E2), a run restarted after `dispose()` (E1b, E2b),
a host and a feeder never closed (E3), a `play()` that never settles (E10) or throws a
`TypeError` (E11), `scrubbing` while playing (E12); E1, E3, and E10 are identical at
`03f0c2c`'s sources. The random harness: 160 000 steps, failures only in its store-listener
chaos configuration (29 in 56 firings). Today's store listeners in the playground
(`app.tsx`:102, a React read; `mix-preview-check.ts`:456; the recovery panel) call no
playback command, so the trigger is latent. **(a)** A documented contract with a known
limit: listeners of the controller (`subscribe`) **and** of the session store must not call
controller commands synchronously from within a notification; they defer (a microtask or the
next frame). ER6 and ER7 stay as hardening for the cases they cover (commands, frames, audio
events, and plan clears, for the controller's own listeners). E1, E1b, E2, E2b, E3, E10,
E11, E12 and the notes N3, N5, N6, N7, N9, and E5 become known limits of stage 5.2,
revisited in Phase 6 stage 6.3, when the UI's subscription hooks over `useSyncExternalStore`
exist; no further remediation round. Cost: a rule the code does not enforce, carried into
Phase 6; a UI subscriber that breaks it reproduces the findings. **(b)** A third
remediation, also routing the session-store reports raised inside the controller's work
through the deferral, with the E10 to E12 variants. Cost: one more Coder session, a gate,
and a re-check, expected to uncover another layer (the fourth round since C14's failure).
**(c)** A Planner redesign of the notifications: every outgoing effect (state, diagnostics,
posts) through one outbox flushed once at the end of the work. Cost: a larger refactor of
`controller.ts`, `audio-preview.ts`, and `plan-feed.ts`, probably an ADR, and the stage's
gate and review again. **Chosen: (a)** (the user, 2026-12-23, "a and a"). R re-check 2 is
**closed with notes by the user's Q5.75 (a)**: its verdict was pending in the draft, where
E1 was marked blocking; the user accepted E1 as a known limit. P writes the contract into
architecture §6 and §14.1. Blocks: nothing; next H2, H3, then P.
*The next free number is Q5.76.*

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
| 2026-12-22 | Stage 5.2's *Plan* (parts *A* to *K*) written by the Planner in small runs, under the recommended answers of the new questions **Q5.27 to Q5.63** (§5). |
| 2026-12-22 | **The user accepted stage 5.2's *Plan***: part *B* as written (with *B8*'s two changes to 5.1's *B1*, `DiagnosticKind` `'playback'` and `OpenDocument.opened`), and *H*'s standing proposals, *I*'s known limits, and *J*'s items with it. **Q5.27 to Q5.63 answered as recommended** (§5 marked Resolved; each *Options* paragraph led by its answer); no question open, the next free number Q5.64. **Stage 5.2 In progress**; no session started; C1, C8, and C9 free to start, C1 first. Headings of *A* to *J* marked accepted; §2, the status line, §7 (State, Do next, the starting prompt) updated, and `C:/tmp/phase5-start-prompt.md` overwritten. |
| 2026-12-22 | Stage 5.1's three carried items decided by the user, as recommended: the specification §1 draft under Q5.19 approved as written (applied to the specification by the Planner in the same change); *K* item 17 a known limit of 5.1, revisited with the Restore dialog in [Phase 6](phase-6-desktop-shell.md) stage 6.3; the untested `recorded = undefined;` in `recovery.ts` and R's T10 known limits of 5.1 (stage 5.1's *Result*, "Decisions on the carried items"). |
| 2026-12-22 | Stage 5.2's session **C1** (`47893da`, local, not pushed: *B8*'s two changes to 5.1's *B1*, `DiagnosticKind` `'playback'` and `OpenDocument.opened`, a per-store counter starting at 1 set in `setDocument`; T85 1 test, T86 4; `index.test.ts` and `selectors.test.ts` changed only for the type, no assertion loosened; `controller.ts` unchanged; the Coder's checks `pnpm typecheck`, `lint`, `format:check`, and `test`, 9 788 tests in 124 files, +5) done, checked by the Planner against its commit. Recorded: *F*'s C1 Done mark and files, *B8*'s and *D*'s T85 and T86 notes, the *Plan*'s status, §2, the status line, §7 (State, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C2. |
| 2026-12-22 | Stage 5.2's session **C2** (`bfe8036`, local, not pushed: the render path, `packages/app-state/src/playback/render-driver.ts` and `render-driver.test.ts` only, not exported from the root; 43 tests, 27 copied from `sync-play.test.ts` with assertions unchanged, checked by a diff script, and 16 new; the Coder's checks exit 0, `pnpm test` 9 831 in 125 files, +43) done, recorded from the Coder's report. Recorded: *F*'s C2 Done mark with the session's eight own choices, none changing *B*; dated notes on *B7*, RQ7 (a literal gap for the user: lateness judged while the clock holds), RQ11, ER5, T3, T6, T12, D1's count, T87, and C12's row (a second flash-log case for C12); the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C3, under way. |
| 2026-12-22 | Stage 5.2's session **C3** (`622ccdf`, local, not pushed: the plan feed, `plan-feed.ts` and `plan-feed.test.ts` only, not in the root; 24 tests, T13 to T21's 17 and 7 more; 19 hand mutants killed; the Coder's checks exit 0, `pnpm test` 9 855 in 126 files, +24) done, recorded from the Coder's report. Recorded: *F*'s C3 Done mark; dated notes on *B5* (internal `PlanFeedScheduler`, `PlanFeedTarget`, `PlanFeed`; `flush()` and the session's readings), RV6 (read literally, **to confirm at R**), TR11, ER2, and D2's count. |
| 2026-12-22 | Stage 5.2's session **C4** (`24a59ef`, local, not pushed: the audio's start, `audio-preview.ts` and `audio-preview.test.ts` only; 36 tests, T22 to T29, T38, T39 in 25 and 11 more; 20 hand mutants, 18 killed, 2 survivors equivalent or testable only after C5; the Coder's checks exit 0, `pnpm test` 9 891 in 127 files, +36) done, recorded from the Coder's report. Recorded: *F*'s C4 Done mark; dated notes on *B1* and *B3* (`PlaybackFeeder`, `PlaybackAudioPorts`, `PlaybackSilence`, `PlaybackSound` defined in `audio-preview.ts`, *B*'s code unchanged), *B2* (a closed context: new *K* K46, for C6), *B3* (`sound`'s reading), *B6* (internal names), AU5 and HR1 (provisional until C5), T26, T29, and D3's count; the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C5, under way. |
| 2026-12-22 | Stage 5.2's session **C5** (`bd307fb`, local, not pushed: the audio's failures, `audio-preview.ts` and `audio-preview.test.ts` only, HR1 to HR4, FE1 to FE4, DP2, AU6, ER5's remaining audio half; 45 tests, the file 81, T30 to T37, T40, T100 pinned; 46 hand mutants, 42 killed, 4 equivalent survivors; one C4 test renamed for AU6, assertions unchanged; the Coder's checks exit 0, `pnpm test` 9 936 in 127 files, +45; a first run ended without a report, a finisher completed it) done, recorded from the report. Recorded: *F*'s C5 Done mark and its count; dated notes on *B6*, AU5, AU6, HR1, HR3, FE1, FE4, DP2, ER4, ER5, T26, and D3's count (three readings **to confirm at R**: rejections of `stats()` and `play()`, the global `setTimeout`, recovery per controller); the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C6, under way. |
| 2026-12-22 | Stage 5.2's session **C6** (`a8ed06e`, local, not pushed: the controller's commands and state, `controller.ts` and `controller.test.ts` new, `index.ts` and `index.test.ts` changed; TR1 to TR11, CL2, CL3, CL5 to CL7, AU1, SB1 to SB5, ED1 to ED4, DO1, DO2, VS1, VS2, ER1, ER3; 85 controller tests and T84's three cases, net +87; 76 hand mutants, 5 equivalent survivors, 2 C7's, 1 killed on a re-run; the Coder's checks exit 0, `pnpm test` 10 023 in 128 files; a first run ended mid-draft, two finishers completed it) done, recorded from the report. Recorded: *F*'s C6 Done mark and the test table's count; dated notes on *B1* (the root's names), *B4* (the internal seam and wrappers, C7's remainder), TR1 (a run's `from` before its clock, **to confirm at R**), TR8, CL6, *K* K46 (a closed context ignored by reading; still no rule, for the user and R), and D4's count; the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C7, under way. |
| 2026-12-22 | Stage 5.2's session **C7** (`98fcbd5`, local, not pushed: the controller's second half, `controller.ts` and `controller.test.ts` only; EP1 to EP4, ER5's engine half, DG1, DG3, DG4, RQ11, DP1 to DP4, ED5, PD1, FE2; T67 to T77, T80 (30 seeds × 100 steps), T81 to T83, T101; the file 135 tests, +50; hand mutants killed, C6's M55 among them, and eight equivalent by reading, C6's M57 among them; the Coder's checks exit 0, `pnpm test` 10 073 in 128 files; a first run ended mid-way, three finishers completed it) done, recorded from the report. The `app-state` chain C1 to C7 is complete. Recorded: *F*'s C7 Done mark and the test table's count; dated notes on RQ11, DG3, ER5, T80, and D4's count; the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C8, under way. |
| 2026-12-22 | Stage 5.2's sessions **C8** (`bb3cc5a`, local: `play.ts` → `frame-stepper.ts` and its test by `git mv`, exports `FRAME_STEP_US`, `nextStepTime`, `startStepAt`, behaviour and labels unchanged, `app.tsx` and `decode-benchmark-play.ts` imports only; PG5, T88; `pnpm test` 10 073 in 128, unchanged) and **C9** (`38938cb`, local: `video-h264-aac-660hz`, 79 381 bytes, generated in Chrome 159 on Windows; the generator's optional tone frequency, no existing module regenerated; 17 fixtures; `media.spec.ts` 26 and `jobs.spec.ts` 53 cases, `jobs.spec.ts`'s `executed.probe` 17 also, forced by the loop; browser 294 listed, 311 with C13's; the two specs alone 78 passed, 1 skipped) done, recorded from the Coder's reports and the commits' stat. **Deviation:** the new fixture's picture is identical to `video-h264-aac`'s, only the sound differs; new open question **Q5.64** (accept a sound-only difference for H3, recommended (a), or a further generator session), the next free number Q5.65. Recorded: *F*'s C8 and C9 Done marks and the count check's note; *D*'s T88, unit and browser totals, and H3 notes; *A7*'s note; §5's Q5.64 row and *Options*; the *Plan*'s status, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C10, under way. |
| 2026-12-22 | Stage 5.2's session **C10** (`696da35`, local, after `38938cb`: the playground's wiring, new `playback-controller.ts` and `playback-controller.test.ts`, changed `app-session.ts` (`startBrowserPlayback`), `app.tsx` (`Play movie` / `Pause movie`, a `Movie: ...` status line, `movieView`; `Play movie` disabled while the sync driver runs), `engine-view.tsx`, `mix-preview-check.ts` (two exports); PG1, PG3, PG4 and the audio ports' sample rate in T89's 8 tests, PG2 browser-only, PG7 by construction; 13 hand mutants all killed; additions internal to the playground, none in *B*; a first run ended without a report, a finisher fixed the test's typecheck and added the eighth test; `pnpm test` 10 081 in 129 files, +8; no browser run) done, recorded from the Coder's report and the commit's stat. Two browser readings to confirm (C13 or C14, else R): *Play in sync* detaching the controller before the driver's first `renderAt`, and the re-attach after a canvas resize. Q5.64 still open. Recorded: *F*'s C10 Done mark and the count table; *D*'s T89 and unit-total notes; the *Plan*'s status, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C11, under way. |
| 2026-12-22 | Stage 5.2's session **C11** (`654f71e`, local, after `696da35`: the hook `moviemakerPlayground.playback`, new `playback-hook.ts`, `playback-projects.ts`, and `playback-projects.test.ts` (13 tests), changed `app.tsx`; the four projects sync, silent, tone, crossfade; 7 hand mutants of the builders killed; the hook itself has no Node test; `pnpm test` 10 094 in 130 files, +13; no browser run) done, recorded from the Coder's report and the commit's stat. Four deviations for the user on *F*'s C11 row; one of them, the volume edit without a `core` command, is new open question **Q5.65** (recommended (a), accept it for the test hook only); the next free number Q5.66. Recorded: *F*'s C11 Done mark; *B10*'s note (`play`, `counters`); §5's Q5.65 row and *Options*; the *Plan*'s status, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C12, under way. |
| 2026-12-22 | Stage 5.2's session **C12** stopped on a conflict: the Phase 4 fallback case of `preview-clock.spec.ts` suspends the context in a run that has reached `playing`, which CL6 (Q5.62 (b)) pauses, so its hold and fall cannot happen; *H*'s item 3 and D6 claimed wrongly that the case covers the suspended context's fall. **Decision of the user, 2026-12-22: option (a)**, Q5.62 (b) kept, the case's setup changed (the context suspended before the run reaches `playing`), every assertion unchanged; a suspension mid-run is checked by T103 and Phase 9 stage 9.5. Recorded: new *K* K47 (the conflict, the options, the choice, the departure, and the pre-`playing` case named by no rule, a known gap for R); dated notes on Q5.62's paragraph, CL3, CL6, D6, and *F*'s C12 row; *H*'s item 3 corrected; §7 and the starting prompt. No rule or assertion changed. C12 resumes under (a). |
| 2026-12-22 | Stage 5.2's session **C12** (`9b6ec09`, local, after `654f71e`: `preview-clock.spec.ts` ported onto the hook, 17 tests; *Play in sync* out of `app.tsx`; `sync-check.ts` removed; `sync-play.ts` keeps the flash log and render delay, `sync-play.test.ts` 21 tests, 9 flash-log and 12 delay; `mix-preview-check.ts` and `playback-hook.ts` trimmed, the hook with a local `median`; `pnpm test` 10 067 in 130 files, −27; the three specs `preview-clock`, `mix-preview`, `playback` 35 passed headless) done, recorded from the Coder's report, notes, and the commit's stat. Departure 1 as the user decided (K47; the frames held before the suspend, the resume through `context.resume()`). **Departure 2, awaiting the user:** `expectIncreasing` and `answeredPosts` read the posts since the click (the open document's two `t` = 0 draws precede it): new *K* K48 and open question **Q5.66** (recommended (a)); the next free number Q5.67. C10's first browser reading closed (*Play in sync* gone); the re-attach after a resize open for C13 or C14. Recorded: *F*'s C12 Done mark; dated notes on T87, D5's totals, D6; *K* K48; §5's Q5.66 row and *Options*; the *Plan*'s status, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C13. |
| 2026-12-23 | The user answered **Q5.64, Q5.65, and Q5.66 as recommended**, (a) each: C9's `video-h264-aac-660hz` differing from `video-h264-aac` in sound only is accepted for H3 (a listening check; no generator change); the hook's `edit('volume')`, a hand-built result through `store.execute` named `'trim-music-clip'`, is accepted for the test hook only, with a dated note in the hook's doc comment (a to-do for the next Coder session that touches `playback-hook.ts`, else P; no code edited here); C12's `expectIncreasing(runPosts(watched))` and `answeredPosts(runPosts(watched))` are accepted, the watch counting the run's posts, posted-equals-counters unchanged. Recorded: §5's three rows (Resolved) and *Options* paragraphs (Answered); *K* K48; *F*'s C9, C11, and C12 rows; *H3*'s note; the D6, *B10*, and *A7* notes; the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. No question open; the next free number Q5.67. C13 under way. |
| 2026-12-23 | Stage 5.2's session **C13** stopped before writing anything (HEAD `9b6ec09`, no change on disk, no gate or browser run): T93 and T94 read the store's `diagnostics` and T90 a state log, and nothing on the page exposes either (the hook has `state()` only, `appSession` only `capabilities()`, the page lists only plan and engine diagnostics); host stats or the DOM would loosen the assertions, and polling is weaker than a log. New *K* K49 and open question **Q5.67** (test-only `diagnostics()` and `stateLog()` on `playback-hook.ts`; recommended (a)); the next free number Q5.68. The session's design for T96 (`capture(t)`), T97 (`arm('silent')` and a seek to `duration` − 3 s), T98 (the page's *New document* button), and C10's resize reading (fixture `white-4x3`, then *Play movie*: resize, `plan`, `render`) recorded in D7's dated note and *F*'s C13 row, assertions unchanged in meaning. Recorded: *F*'s C13 row, D7, *K* K49, §5's Q5.67 row and *Options*, the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: the user's answer to Q5.67, then a Coder session for C13. |
| 2026-12-23 | The user answered **Q5.67 as recommended, (a)** ("ok, I accept Q5.67"): C13 may add the test-only `diagnostics()` and `stateLog()` to the playground's hook (`apps/playground/src/playback-hook.ts`), so T90, T93, and T94 are asserted as planned; *K* K49 accepted. *F*'s C13 row now lists `playback-hook.ts` (the two methods and Q5.65 (a)'s one-line comment on `edit('volume')`); the C11 row's to-do for that comment is assigned to C13. Recorded: §5's Q5.67 row (Resolved) and *Options* paragraph (Answered); *K* K49; *F*'s C11 and C13 rows; D7's note; *B10*'s note; the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. No question open; the next free number Q5.68. Next: C13, resumed as a Coder session, alone, with a browser. |
| 2026-12-23 | Stage 5.2's session **C13** resumed and being finished by a Coder, uncommitted: `playback-controller.spec.ts` and the hook's `diagnostics()` and `stateLog()`; the spec green on 3 runs (17 passed); gate and commit pending. New *K* **K50** (Chrome on Windows posts extra `'jump'` anchors in pairs, about one per 8 s, even before any edit; not an edit effect) and question **Q5.68**, answered by the user the same day as recommended, (a) ("yes, accepted"): T91 checks anchors strictly in about 150 ms around each edit and over the whole run only `'start'` anchors and `framesMissing`; C13's other adjustments accepted with it (`pause(1_000)`, the burst's answers sorted first on ties, T98's wait on the last render answered, the expected `source-missing` warning filtered, `failFeeder()` dispatching an `ErrorEvent`); `controller.ts` untouched. [Phase 9](phase-9-android-app.md) stage 9.5 gains K50's device check. Recorded: D7 (T91 and its note), *F*'s C13 row, *K* K50, §5's Q5.68 row and *Options*, the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. The next free number Q5.69. Next: C13's gate and commit, then C14. |
| 2026-12-23 | Stage 5.2's session **C13** done (`21c3f8a`, local, after `9b6ec09`: new `playback-controller.spec.ts`, 17 tests, T90 to T95 per transport, T96 to T99 once, and the final check; changed `playback-hook.ts`: `diagnostics()`, `stateLog()`, `failFeeder()` terminating then dispatching an `ErrorEvent`, the `edit('volume')` comment; `controller.ts` untouched), recorded from the Coder's report and the commit's stat. C10's re-attach after a canvas resize checked inside T97, closed. The Coder's checks: the spec 17 passed (55.3 s) on the final run, 17 on runs 8 and 9; `preview-clock.spec.ts` 17 passed; `--list` 311 in 16 files, `media` 199; `pnpm test` 10 067 in 130 files; typecheck, `tsc -b --force`, lint, `format:check` exit 0. Recorded: *F*'s C13 Done mark, C14's expected counts, and P's file list (AGENTS.md's counts and step 4's spec list; the test instructions' per-worker `executed` counter); D7's T91, T93, T96, T97, T98 to the as-built cases, its count note, and the browser totals; the *Plan*'s head, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C14, the gate, under way. |
| 2026-12-23 | Stage 5.2's **C14, the gate, failed** at `21c3f8a`, recorded from the Coder's report (`C:/tmp/c52-gate/report.md`): typecheck, `tsc -b --force`, lint, `format:check` exit 0; `pnpm test` 10 067 in 130 files passed; `--list` 311 in 16 files (90 + 22 + 199); `pnpm test:golden` headless 3 failed, 2 skipped, 306 passed (`playback-controller.spec.ts` :521 shared, :681 port, :1007 consequence; the file alone then 17 passed); headed 2 failed, 2 skipped, 307 passed (`preview-clock.spec.ts` :673 shared, :1171 consequence); headed `preview-clock.spec.ts` re-run :673 passed, :1034 failed (:1171 consequence); no golden-frame case failed. A diagnosis run and remediation 1's two Coder runs (`C:/tmp/c52-diag/`, `C:/tmp/c52-rem1/`) sorted four shapes (*K* **K51**): :681 a spec race, fixed in the spec (uncommitted, the assertion unchanged, two full runs green); :521 port a hook re-read artifact; :521 shared `mode` `'system'` under heavy CPU starvation only; headed :673 and :1034 not reproduced, under investigation. Recorded: *F*'s C14 row, *K* K51, D7's T90 and T93 notes, the *Plan*'s head, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. |
| 2026-12-23 | The user accepted the decisions ("yes decisions accepted"): **Q5.69 (a)** (`PlaybackState` carries the clock reading of its latest status change, provisionally `lastReading`, the exact name from remediation 1's Coder report; `stateLog()` carries that reading; a change beyond *B* approved for this purpose only; *B3*'s note) and **Q5.70 (a)** (:521 shared `mode` `'system'` under heavy load a known load flake like Phase 3 G65, added to *I*'s known limits for the user to confirm at P). Recorded: §5's two rows (Resolved) and *Options* paragraphs (Answered), *B3*, D7, *I*, *K* K51. No question open; the next free number Q5.71. Next: remediation 1 (a Coder) finishes, then C14 re-run once, R, H2, H3, P. |
| 2026-12-23 | Stage 5.2's **remediation 1** done (`c7cd6e2`, local, after `21c3f8a`), recorded from the Coder's reports (`C:/tmp/c52-rem1/`): `PlaybackState.lastReading: PreviewClockReading \| null` (Q5.69 (a); *B3*'s as-built note), `controller.test.ts` +4, `index.test.ts`, the hook's `stateLog()` over it, T93's wait (K51 shape 1); `pnpm test` 10 071 in 130 files; static steps exit 0. Its runs: with the change F1 and F2 307 passed, 2 failed (:521 shared, :1015), F3 and the headed FH 309 passed; without it N1 309 passed, N2 and N3 failed :521 shared (N2 also :564, K50); so `lastReading` is innocent; headed :673 and :1034 not reproduced in 4 runs, open for R and C14. :521 shared found to be the cold start of a fresh page beyond the 2 s hold limit at ordinary load (*K* **K52**). Recorded: *B3*, §5's Q5.69 row, *F*'s C14 row and *Remediation* note, D7 (T90, T91, the count), *I*, *K* K51 and K52. |
| 2026-12-23 | The user answered **Q5.71** as recommended, (a) ("I accept"): T90's assertion strict after an unasserted warm-up play, and a new cold-start case per transport asserting its true behaviour (+2 browser tests, 313 listed, provisional); it supersedes Q5.70 (a) (decision B) for the :521 shared shape, Q5.70 (a) kept for shapes seen only under load. *I* gains T91's window flake (K50) and G65 for P. Recorded: §5's Q5.70 and Q5.71 rows and *Options*, D7, *I*, *K* K52, the *Plan*'s head, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. No question open; the next free number Q5.72. Next: remediation 2 (a Coder, the spec only), in progress; then C14 re-run once, R, H2, H3, P. |
| 2026-12-23 | Stage 5.2's **remediation 2** done (`24dc182`, local, after `c7cd6e2`; `playback-controller.spec.ts` only, +52/−2), recorded from the Coder's reports (`C:/tmp/c52-rem2/`): T90 warmed up by an unasserted play, its assertions unchanged; a cold-start case per transport, first in each `describe` (`ok: true`, `playing`, the clock `'audio'`, or `'system'` with `output-stalled` no earlier than `HOLD_LIMIT_MS`, 2 000 ms); `--list` 313, `media` 201, the spec 19; unit unchanged, 10 071 in 130 files. Runs: H1 311 passed; H2 309 passed, 2 failed (`preview-clock.spec.ts` :673 shared, clock rate 0.00215 over 0.002, and :1171); H3 311; HD headed 311; `preview-clock.spec.ts` alone 17 passed. Cold starts: one shared in four fell back (H1, 2 058 ms), accepted by the case. Corrected: remediation 1's :521 shared failed in 4 of 7 full runs, not about 3. *I* gains the :673 clock-rate shape as a known load flake candidate, for R and P to confirm. Recorded: *F*'s *Remediation* and C14 row, D7's T90 note and counts, *K* K51 and K52, Q5.71, *I*, the *Plan*'s head, the status line, §2, §7 and `C:/tmp/phase5-start-prompt.md`. Next: C14's re-run, under way (a Coder, `C:/tmp/c52-gate2/`); then R, H2, H3, P. |
| 2026-12-23 | Stage 5.2's **C14 re-run passed** at `24dc182` (C1 to C13, remediation 1 `c7cd6e2`, remediation 2 `24dc182`), the stage's gate of record, recorded from the Coder's report (`C:/tmp/c52-gate2/report.md`): `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint` exit 0; `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 10 071 tests in 130 files passed (50 s); `pnpm test:golden` headless 2 skipped, 311 passed (4.0 min); headed `--workers=2` 2 skipped, 311 passed (5.6 min); `--list` 313 in 16 files (90 + 22 + 201; the spec 19); no failure, no known load flake, no re-run; T90's warm case and the cold-start cases passed in both runs. The failed run at `21c3f8a` kept as history. Recorded: *F*'s C14 row and *Remediation*, the *Plan*'s head, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: R (the Reviewer, under way: part A the fresh-clone gate and the standards and scope review; part B the attack and fault injection with *D*'s mutation targets), then H2, H3, P. |
| 2026-12-23 | Stage 5.2's **R (first pass) done**: the Reviewer's review of `24dc182` (`C:/tmp/r52-A-report.md`, `C:/tmp/r52-B-report.md`, tests in `C:/tmp/r52/`): fresh-clone gate headless passed (unit 10 071 in 130 files; 313 listed, 311 passed, 2 skipped; the headed run not repeated); 60 000 fault-injection steps; 110 mutants, 94 killed; **no blocking finding, five should-fix** (R1 to R4, a re-entrant listener; O4, a superseded `host.play()` answering `unsupported`; the missing tests D14, F4, P5), S1 (rule tags in source comments), and notes (R5 `-0`, O6, P6, P1, P2, S2 to S4); *K* **K53**. New question **Q5.72**, answered by the user the same day, **(a)**: remediation 3 (a Coder, Node only) fixes them under new rules **ER6**, **TR12**, and **TR13** (*C*, 92 rules) with tests **T105 to T110** (*D*), then C14 re-run 2 and R's re-check; the user also **confirmed RV6's literal reading** (the "to confirm at R" marks on RV6 removed). Recorded: *B3* and *B4*'s notes; *C* (the three rules, notes on CL4, EP4, RV6, the two tables); *D* (T105 to T110, the mutation targets, the mapping, the totals); *F* (the R row, the rows remediation 3 and C14 re-run 2, *Remediation*, the session tables and count check); *H*'s criterion table; *K* K53; §5's Q5.72 row and *Options*; the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. The next free number Q5.73. Next: remediation 3. |
| 2026-12-23 | Stage 5.2's **remediation 3** done (`03f0c2c`, local, after `24dc182`; `controller.ts`, `audio-preview.ts`, `plan-feed.ts` (comments only), `controller.test.ts`; +480/−138), recorded from the Coder's report (`C:/tmp/c52-rem3/report.md`, `notes.md`): ER6 (a command's notifications queued and delivered in order at the end of the outermost command behind a `notifying` guard; `onFrame` and `runStarted` notify at once with a `runEpoch` check; `dispose` sets its disposal first; the feed's notifications immediate outside a command), TR12 (`playCalls`: after a superseded `host.play()` answers `unsupported`, the next run calls it again), TR13 (`-0` is `0` in `seek` and `scrubTo`); 18 new tests in `controller.test.ts`, no line deleted (playback 287 → 305; T105 to T110; R's D14, F4, P5 now pinned); S1 done, no rule tag left in the non-test sources; M01 to M15 killed; a first design deferring every notification broke CL2's two tests, redesigned, nothing loosened; `index.ts` unchanged, no new export, no DOM global. Its checks: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 10 089 tests in 130 files (+18). Read, not run: a command's own change reaches the hook's `stateLog()` at the command's end, for C14 re-run 2 to confirm. Q5.72 closed. Recorded: *B4*'s note; *C*'s as-built notes on ER6, TR12, TR13; *D*'s counts; *F* (the Remediation 3, C14 re-run 2, and P rows, *Remediation*, the session table and count check); *K* K53; §5's Q5.72; the *Plan*'s head, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: C14 re-run 2, under way at `03f0c2c` (a Coder, alone, `C:/tmp/c52-gate3/`; expected unit 10 089 in 130 files, 313 listed, 90 + 22 + 201, 311 passed, 2 skipped); then R's re-check, H2, H3, P. |
| 2026-12-23 | Stage 5.2's **C14 re-run 2 passed** at `03f0c2c` (C1 to C13, remediation 1 `c7cd6e2`, remediation 2 `24dc182`, remediation 3 `03f0c2c`), the gate of record for the stage's code, recorded from the Coder's report (`C:/tmp/c52-gate3/report.md`; a Coder, alone, background scripts): `pnpm typecheck` (`tsc -b`), `pnpm exec tsc -b --force`, `pnpm lint` exit 0; `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 10 089 tests in 130 files passed (47 s); `pnpm test:golden` headless 2 skipped, 311 passed (3.9 min); headed `--workers=2`, three projects, 2 skipped, 311 passed (6.6 min); `--list` 313 in 16 files (90 + 22 + 201; `playback-controller.spec.ts` 19); no failure, no re-run; the known load flakes (`golden.spec.ts`:7, `preview-clock.spec.ts`:673, T91's edit window) passed first try in both runs; every `playback-controller.spec.ts` case (T90's warm case, the cold start, T92 to T99, the `stateLog()` checks) passed in both runs: remediation 3 broke nothing in the Chrome specs. The runs at `21c3f8a` and `24dc182` kept as history. Recorded: *F*'s C14 re-run 2, R, and P rows and *Remediation*, the *Plan*'s head, the status line, §2, §7 (State, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: R's re-check (the Reviewer, under way in a scratch clone: the reproductions re-run, ER6's design attacked, the mutation batch), then H2, H3, P. |
| 2026-12-23 | Stage 5.2's **R re-check** of `03f0c2c` recorded from the Reviewer's `C:/tmp/r52-C-report.md` (a draft, its mutation batch unfinished: E13 and E15 to E17, ER6's deferral of `dispose`, `pause`, `beginScrub`, `endScrub`, survived so far) and `C:/tmp/r52-C.md`, with the reproductions `C:/tmp/r52/zz-d.test.ts` (5 tests, all failing at `03f0c2c`): R1 to R5 and O4 fixed, D14 and F4 pinned; five new findings, all pre-existing: a listener's command on a notification from the audio's background events (AU5's retire, a host failure, the poll, a recovery) undone or followed by a restart, or leaving a host and a feeder open after `dispose` (N1, N1b/N2, N2b, N11), and the plan feed notifying an emptied plan before its clamp (N12, N12a); notes N3, N5 to N7, N9, and H1. New question **Q5.73**, answered by the user the same day, **(a)**: remediation 4 (a Coder, Node only; commit `Phase 5 stage 5.2 remediation 4: notifications of audio events and plan clears`), then C14 re-run 3 (once) and R re-check 2, then H2, H3, P. New rules **ER7** (notifications outside a command under ER6's guards) and **RV7** (every notified `t` in `[0, duration]`, `duration` 0 implying `t` 0): 94 rules; tests **T111 to T116**: 116 items; unit about 10 096 in 130 files expected. Recorded: *C* (ER6's note, ER7, RV7, the tables), *D* (T111 to T116, the mutation targets, the mapping, the totals), *F* (the R, Remediation 4, C14 re-run 3, R re-check 2, H2, and H3 rows, *Remediation*, the session tables, the count check), *K* K54, §5's Q5.73, the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. The next free number is Q5.74. Next: remediation 4. |
| 2026-12-23 | Stage 5.2's **remediation 4** done (`816f684`, local, after `03f0c2c`; five files in `packages/app-state/src/playback/`, +591/−36), recorded from the Coder's `C:/tmp/c52-rem4/report.md` and `notes.md`: `audio-preview.ts` takes an optional `work` (the controller's `withinCommand`) around every step after an await (a host `play()` answer, a `stats()` poll answer, a creation answer, a creation that throws); `plan-feed.ts` runs a flush's `clearPlan`, `documentChanged`, and `sendPlan` in the same `work` and settles a stopped playhead before `sendPlan`; the controller's `sendPlan` clamps a running playhead (RV7); `endScrub` restarts only when `duration > 0`; one lint fix (`redrawStopped`'s unused `plan`). Tests: 20 `it` blocks, 22 tests (`controller.test.ts` +12 `it`, `audio-preview.test.ts` +8), the 16 new tests failing against `03f0c2c`'s sources; R's `zz-d.test.ts` and `findings.test.ts` 8 of 8 when copied in; T105 to T110 pass; nothing removed or loosened. 37 mutants, 35 killed, 2 survivors equivalent (`pause` and `setHidden` outside `withinCommand`), E16 and A6 killed by tests added in the session. The Coder's `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 10 111 in 130 files (+22); Node only. By reading, the playground's `stateLog()` gets audio-event and plan-clear changes at the end of their work, `onFrame`'s still at once (CL2 unaffected). Recorded: *C*'s as-built notes on ER7 and RV7, *D* (the mutation targets, the totals), *F* (the Remediation 4, C14 re-run 3, R re-check 2, and P rows, *Remediation*, the count check), *K* K54, the *Plan*'s head, the status line, §2, §7 and `C:/tmp/phase5-start-prompt.md`. Next: C14 re-run 3 (under way at `816f684`), then R re-check 2, H2, H3, P. |
| 2026-12-23 | Stage 5.2's **C14 re-run 3 passed** at `816f684` (C1 to C13 and remediations 1 to 4), the gate of record for the stage's code, with one known load flake, recorded from the Coder's report (`C:/tmp/c52-gate4/report.md`; a Coder, alone, background scripts): `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint` exit 0; `pnpm format:check` clean; `pnpm test` 10 111 tests in 130 files passed (41.6 s); `pnpm test:golden` headless 313 listed, 309 passed, 2 skipped, 2 failed (`preview-clock.spec.ts` :673 shared, "the clock advanced 9940.5 ms in 10010.5 ms", a rate deviation of 0.00699 over the 0.002 tolerance, and :1171, its cascade), the file re-run alone 17 passed (2.8 min); headed `--workers=2` 2 skipped, 311 passed (5.8 min); `--list` 313 (90 + 22 + 201); all 19 `playback-controller.spec.ts` cases passed in both full runs. The failed and earlier runs kept as history. The :673 shape's third sighting since C12 (deviations 0.2 % to 0.7 %, never alone, always passing on a re-run) recorded in *I* as a known load flake, *K* **K55**; new question **Q5.74** (accept it with the re-run rule, recommended (a); a Coder's diagnosis; loosening, not recommended), **open**, blocking nothing before P; the next free number Q5.75. Recorded: *F* (the C14 re-run 2, C14 re-run 3, R re-check 2, and P rows, *Remediation*), *I*, *K* K55, §5's Q5.74 row and *Options*, the *Plan*'s head, the status line, §2, §7 (State, the questions, the gate, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: R re-check 2 (under way: a Reviewer, Node only, in a scratch clone), then H2, H3 (the user's hand checks), then P. |
| 2026-12-23 | Stage 5.2's **R re-check 2** of `816f684` recorded from the Reviewer's findings log `C:/tmp/r52-D.md` and draft report `C:/tmp/r52-D-report.md` ("DRAFT (mutation running)", its verdict pending; the mutation batch produced no result), in the clone `C:/git/_rev52`; the reproductions `zz-e.test.ts` only in the clone (`packages/app-state/src/playback/`), no copy in `C:/tmp/r52/`: N1 to N12a fixed (8 of 8), R1 to R5 still fixed, the Coder's two equivalent mutants confirmed; new findings E1, E1b, E2, E2b, E3, E10, E11, E12, a **session-store** listener calling a controller command synchronously on a diagnostic the controller reports inside its work (E1 marked blocking in the draft; E1, E3, E10 pre-existing at `03f0c2c`); the random harness 160 000 steps, cfg7 store-listener chaos 29 failures in 56 firings, the rest clean but one harness artefact; *K* **K56**. New question **Q5.75**; the user answered **Q5.74 (a)** and **Q5.75 (a)** the same day ("a and a"): the :673 shape a known load flake, the assertion unchanged, a failing run re-run once alone and both runs reported; **the listener contract** (listeners of the controller and of the session store must not call controller commands synchronously from within a notification; they defer), ER6 and ER7 kept as hardening, E1 to E12 and the notes N3, N5, N6, N7, N9, E5 known limits of stage 5.2 revisited in Phase 6 stage 6.3; no further remediation; **R closed with notes by the user's Q5.75 (a)** (E1, marked blocking in the Reviewer's draft, accepted as a known limit by the user). Recorded: *B3*'s and *B4*'s notes, ER6's and ER7's notes, *I* (the :673 item answered; the contract and its known limits), *K* K55's note and K56, *F* (the R re-check 2 row; the H2 and H3 rows with numbered procedures for the user; P's file list with the listener contract in architecture §6 and §14.1 and Phase 6 stage 6.3; *Remediation*), §5's Q5.74 and Q5.75 rows and *Options*, the *Plan*'s head, the status line, §2, §7 (State, the questions, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. No question open; the next free number Q5.76. Next: H2 and H3 (the user), then P. |
| 2026-12-23 | The user had stage 5.2's 17 commits pushed with stage 5.1's closing record `23b7c91` (18 commits, `6f2873a..816f684`; `origin/main` `816f684`). **P, step P1** (the Planner, documents only, no build): stage 5.2's *Result* written after *K* (the commits and what landed, the root's names as built, the counts per commit, the gate of record C14 re-run 3 at `816f684`, the review closed with notes, every exit criterion of §3 and *H* H-1 to H-24 and the two added rows checked on disk at `816f684` with its verdict, the departures the user accepted, the known limits confirmed by Q5.70 (a) to Q5.75 (a), what Phase 6 and later rely on, the stale items for P's other steps); §3's criteria marked where the plan moved, narrowed, or read them (accepted 2026-12-22), the text unchanged; H-16 noted as 19 tests. **Stage 5.2 Implemented (2026-12-23), not Complete**: awaiting the user's hand checks H2 and H3 (pending the user's words) and the user's report of CI's green run of `816f684`. Recorded: the status line, §2, the *Plan*'s head, *F*'s P row, §7 (State, Do next, the starting prompt) and `C:/tmp/phase5-start-prompt.md`. Next: H2, H3, and CI's report; then stage 5.3's plan (questions from Q5.76). |

## 7. Handoff

*(Rewritten 2026-12-18, when the Phase 4 document was archived: this section is now the live
handoff, written so that a new chat with no memory can start from it. The Phase 2, 3, and 4
handoffs, all archived, keep their history.)*

- **State (2026-12-23, after P's step P1).** Phases 0 to 4 Complete. **Stage 5.1 Complete**
  (2026-12-22). **Stage 5.2 (playback controller) is Implemented (2026-12-23), not
  Complete**: its code is C1 to C13 and remediations 1 to 4, `47893da` to `816f684`, pushed by
  the user on 2026-12-23 (`origin/main` `816f684`; 18 commits `6f2873a..816f684`, with stage
  5.1's record `23b7c91`); the gate of record is C14 re-run 3 at `816f684` (unit 10 111 in 130
  files; browser 313 listed, 90 + 22 + 201, headed 311 passed, headless 309 passed with the
  known :673 flake passing on its re-run, 2 skipped); the review is closed with notes by the
  user's Q5.75 (a) (the listener contract). **It awaits** the user's hand checks **H2** (the
  hidden tab) and **H3** (the crossfade heard), whose records are pending the user's words, and
  the user's report of **CI's green run of `816f684`**; the user closes it then, as for stages
  4.x and 5.1. Stage 5.2's *Result* (§3, after *K*) is the summary: what landed, the exit
  criteria checked on disk, the known limits, and what Phase 6 and later rely on. P's other
  steps (`AGENTS.md`, the roadmap, the architecture, the glossary, the test instructions, the
  Phase 6 and Phase 9 documents) are other Planner runs of the same day. Stage 5.3 (export
  controller) is Not started; its plan is next. No question is open; **the next free number is
  Q5.76**. The documents since the plan's acceptance may be uncommitted: check `git --no-pager
  log --oneline -5`, `git --no-pager status --short`, and `origin/main` first.
- **State history** *(the State as it stood before P1, kept)* **(2026-12-23, rewritten after C14's failed gate at `21c3f8a`; updated when C14's
  re-run passed at `24dc182`, when R's first pass was recorded, when remediation 3 was
  recorded, and when C14 re-run 2 passed at `03f0c2c`, and when R's re-check was recorded
  and Q5.73 answered, and when remediation 4 was recorded at `816f684`, and when C14 re-run 3
  passed there, and when R re-check 2 was closed with notes and Q5.74 and Q5.75 answered).** Phases 0 to 4
  Complete. **Stage 5.1 is Complete (2026-12-22)**, on the user's report that CI's run of the
  pushed head `6f2873a` was green; its three carried items are decided (stage 5.1's *Result*,
  "Decisions on the carried items": the specification §1 draft approved and applied; *K* item
  17, the untested `recorded = undefined;`, and T10 known limits of 5.1). **Stage 5.2
  (playback controller) is In progress**: its *Plan* (§3, parts *A* to *K*) is accepted, *B*
  as written with *B8*'s two changes to 5.1's *B1*, Q5.27 to Q5.63 answered as recommended,
  and *H*'s proposals, *I*'s known limits, and *J*'s items accepted with it. **Sessions C1 to
  C7 are done** (local, not pushed; the `app-state` chain complete): C1 `47893da` (`DiagnosticKind` gains `'playback'`,
  `OpenDocument` gains `opened`; 5 tests), C2 `bfe8036` (the render driver,
  `playback/render-driver.ts`; 43 tests; RQ7's note is for the user), C3 `622ccdf` (the plan
  feed, `playback/plan-feed.ts`; 24 tests; RV6 read literally, **confirmed by the user
  2026-12-23**, RV6's
  note), C4 `24a59ef` (the audio's start, `playback/audio-preview.ts`; 36 tests; the public
  audio types defined there, *B1*'s note; a closed context without a rule, *K* K46, for C6),
  C5 `bd307fb` (the audio's failures in the same file, replacing C4's provisional
  handling; 45 tests, the file 81; three readings **to confirm at R**, *F*'s C5 row), and C6
  `a8ed06e` (the controller, `playback/controller.ts`, and the root's new names; 85 tests and
  T84's three cases, net +87; a run's `from` before its clock **to confirm at R**, TR1's note;
  K46 answered by reading, a closed context ignored, still no rule, for the user, *K* K46's
  note; RQ11, ER5's engine half, and DG3 left to C7), and C7 `98fcbd5` (the controller's
  second half: the engine port, diagnostics, `dispose`, the seeded walk, the real-session
  cases; 50 tests, the file 135; C6's M55 killed, M57 equivalent by reading). **C8**
  `bb3cc5a` (the stepper renamed `frame-stepper.ts`, behaviour unchanged) and **C9**
  `38938cb` (the seventeenth fixture `video-h264-aac-660hz`, 79 381 bytes; browser +2) are
  done, local; **C9's fixture has the same picture as `video-h264-aac`, only its sound
  differs: accepted by the user on 2026-12-23 (Q5.64 (a))**; H3 is a listening check. Each session's
  own choices are on *F*'s row and in dated notes; none changes *B*'s code. **C10** `696da35`
  (the playground's wiring: `playback-controller.ts` and its test, T89's 8 tests;
  `startBrowserPlayback` in `app-session.ts`; `Play movie` / `Pause movie` and a `Movie: ...`
  status line in `app.tsx`; `EngineView` attached to the controller) is done, local; both its
  readings to confirm in a browser are closed: *Play in sync* detaching the controller (C12
  removed *Play in sync*) and the re-attach after a canvas resize (checked inside C13's T97). **C11** `654f71e` (the hook `moviemakerPlayground.playback`, `playback-hook.ts`,
  `playback-projects.ts` and its 13 tests; no browser run) is done, local; its four deviations
  are on *F*'s C11 row, and one, **the volume edit without a `core` command, was accepted on
  2026-12-23 for the test hook only (Q5.65 (a))**; the dated note in the hook's doc comment is
  assigned to C13. **C12** `9b6ec09` is done, local: `preview-clock.spec.ts` over the hook (17
  tests), *Play in sync* and `sync-check.ts` removed, `sync-play.ts` and its test down to the
  flash log and the render delay (21 tests); the fallback case's setup changed as the user
  chose (option (a), *K* K47); the three specs `preview-clock`, `mix-preview`, `playback`
  passed headless (35). **Its departure 2 was accepted on 2026-12-23**: `expectIncreasing` and
  `answeredPosts` read the posts since the click, the open document's two `t` = 0 draws
  preceding it (*K* K48, Q5.66 (a)). **C13** (`playback-controller.spec.ts`) **stopped on
  2026-12-23 before writing anything** (HEAD `9b6ec09`, no change on disk): T93 and T94 need
  the store's `diagnostics` and T90 a state log, which nothing on the page exposes, and
  `playback-hook.ts` was not in its row: **Q5.67, answered 2026-12-23 as recommended, (a)**
  (*K* K49): C13 adds the test-only `diagnostics()` and `stateLog()` to the hook, with Q5.65
  (a)'s comment, and asserts T90, T93, and T94 as planned. Its design for T96, T97, T98, and
  C10's resize reading, without a hook change, is in D7's dated note. **C13 is done**,
  `21c3f8a`, local, after `9b6ec09`: `playback-controller.spec.ts` (17 tests: T90 to T95 per
  transport, T96 to T99 once, the final check; 17 passed, 55.3 s, on the final run) and the
  hook's `diagnostics()`, `stateLog()`, `failFeeder()` dispatching an `ErrorEvent`, and the
  `edit('volume')` comment; `controller.ts` untouched. T91 was reworked for Chrome's
  jump-anchor pairs on Windows (*K* K50) and five spec and hook adjustments made (D7, as
  built): **accepted by the user on 2026-12-23, Q5.68 (a)**. **C14, the gate, failed at
  `21c3f8a` on 2026-12-23** (*F*'s C14 row, *K* K51): the unit and static steps passed;
  `pnpm test:golden` headless 3 failed (`playback-controller.spec.ts` :521 shared, :681 port,
  :1007 consequence), headed 2 failed (`preview-clock.spec.ts` :673 shared, :1171), a headed
  re-run of that file :1034 (and :1171); no golden-frame case failed. Four shapes: :681 a spec
  race, fixed in the spec (uncommitted, assertion unchanged); :521 port a hook re-read
  artifact, **Q5.69 (a)**: `PlaybackState` carries the reading of its latest status change
  (*B3*'s note, a change beyond *B* approved for this purpose only); :521 shared `mode`
  `'system'` under heavy CPU starvation, **Q5.70 (a)**: a known load flake like G65 (*I*, to
  confirm at P); headed :673 and :1034 not reproduced, under investigation. **Remediation 1
  is done**, `c7cd6e2`, local, after `21c3f8a` (*F*, *Remediation*): `PlaybackState.lastReading`
  (*B3*'s note), the hook's `stateLog()` over it, and T93's wait; `pnpm test` 10 071 in 130
  files. Its runs showed `lastReading` innocent, the headed :673 and :1034 shapes not
  reproduced in 4 runs (open for R and C14), and :521 shared to be the cold start of a fresh
  page beyond the clock's 2 s hold limit at ordinary full-run load (*K* K52): **Q5.71 (a)**,
  answered 2026-12-23, supersedes Q5.70 (a) for that shape: T90 warmed up first, its
  assertion strict, and a new cold-start case per transport. **Remediation 2 is done**,
  `24dc182`, local, after `c7cd6e2` (*F*, *Remediation*; the spec only, +52/−2): T90 warmed
  up by an unasserted play, and the cold-start case first in each transport's `describe`;
  313 listed, `media` 201, the spec 19; in its four validation runs T90 passed on both
  transports, one cold shared start in four fell back by design (accepted by the case), and
  headless H2 failed `preview-clock.spec.ts` :673 shared (clock rate 0.00215 over the 0.002
  tolerance) with :1171, not seen in the other runs: a known load flake candidate in *I*, for
  R and P to confirm. **C14's re-run passed at `24dc182` on 2026-12-23** (*F*'s C14 row; a
  Coder, alone, `C:/tmp/c52-gate2/report.md`): typecheck, `tsc -b --force`, lint, and
  `format:check` clean; `pnpm test` 10 071 in 130 files; `pnpm test:golden` headless and the
  headed run each 311 passed, 2 skipped, of 313 listed; no failure, no known load flake, no
  re-run. It was the stage's gate of record until C14 re-run 2 (`24dc182` = C1 to C13 and the two
  remediations). **R's first pass is done** (2026-12-23, the Reviewer, a fresh clone of
  `24dc182`; `C:/tmp/r52-A-report.md`, `C:/tmp/r52-B-report.md`, tests in `C:/tmp/r52/`;
  *K* K53): the gate headless passed (the headed run not repeated); 60 000 fault-injection
  steps; 110 mutants, 94 killed; **no blocking finding, five should-fix**: a re-entrant
  listener makes `play()` throw or leaves an inconsistent state (R1 to R4); a seek during a
  pending `host.play()` that answers `unsupported` leaves the run silent (O4); three missing
  tests (D14, F4, P5); and S1, rule tags in source comments. The user answered **Q5.72 (a)**
  the same day: **remediation 3** (a Coder, Node only) fixes them under the new rules ER6,
  TR12, and TR13 (*C*, 92 rules), with T105 to T110 (*D*), normalises `-0`, and removes the
  source comments' rule tags; then **C14 re-run 2** and **R's re-check**. The user also
  confirmed RV6's literal reading. **Remediation 3 is done**, `03f0c2c`, local, after
  `24dc182` (*F*, *Remediation*; *C*'s as-built notes on ER6, TR12, TR13): commands notify
  at their end, in order; a superseded `host.play()` that answers `unsupported` is called
  again on the next run; `-0` is `0`; 18 tests (T105 to T110, R's D14, F4, P5 pinned); S1
  done; `pnpm test` 10 089 in 130 files; no browser run. **C14 re-run 2 passed** at
  `03f0c2c` on 2026-12-23 (*F*'s row; a Coder, alone, `C:/tmp/c52-gate3/report.md`):
  typecheck, `tsc -b --force`, lint, and `format:check` clean; `pnpm test` 10 089 in 130
  files; `pnpm test:golden` headless (3.9 min) and the headed run (6.6 min) each 311
  passed, 2 skipped, of 313 listed (`media` 201); no failure, no re-run; the known load
  flakes (`golden.spec.ts`:7, `preview-clock.spec.ts`:673, T91's window) passed first try
  in both runs, and every `playback-controller.spec.ts` case, its `stateLog()` checks
  included, passed in both. It was the gate of record for the stage's code until C14 re-run 3 (`03f0c2c` =
  C1 to C13 and the three remediations; the runs at `21c3f8a` and `24dc182` kept as
  history). **R's re-check is done** (2026-12-23, the Reviewer, Node only, in the clone
  `C:/git/_rev52` at `03f0c2c`; `C:/tmp/r52-C-report.md`, a draft whose mutation batch was
  unfinished, `C:/tmp/r52-C.md`, and the reproductions `C:/tmp/r52/zz-d.test.ts`; *K* K54):
  R1 to R5 and O4 fixed, D14 and F4 pinned; **five new findings**, all pre-existing: a
  command a listener calls on a notification sent by the audio's background events (AU5's
  retire, a host failure, the poll, a recovery) is undone or followed by a restart, or leaves
  a host and a feeder open after `dispose` (N1, N1b/N2, N2b, N11), and the plan feed
  notifies an emptied plan's state before its clamp (N12, N12a: `t` above `duration` 0). The
  user answered **Q5.73 (a)** the same day: **remediation 4** (a Coder, Node only) brings
  those notifications under ER6's deferral and epoch guards (new rule ER7) and clamps before
  notifying (new rule RV7), *C* 94 rules, with T111 to T116 (*D*, 116 items); then **C14
  re-run 3** (once) and **R re-check 2** on the new diff. It is the third round of fixes since
  C14's failure: a further failure returns to the Planner and the user. **Remediation 4 is
  done**, `816f684`, local, after `03f0c2c` (*F*, *Remediation*; *C*'s as-built notes on ER7
  and RV7; *K* K54): the audio preview runs every step after an await, and the plan feed
  every flush, inside the controller's `withinCommand`, so those notifications reach
  listeners at the end of their work, in order; the feed settles a stopped playhead before
  it sends a plan and the controller clamps a running one; `endScrub` restarts only when
  `duration > 0`; 22 tests (T111 to T116 and the audio-preview cases); 37 mutants, 35
  killed, 2 equivalent (`pause`, `setHidden`); `pnpm test` 10 111 in 130 files; no browser
  run. **C14 re-run 3 passed** at `816f684` on 2026-12-23 (*F*'s row; a Coder, alone,
  `C:/tmp/c52-gate4/report.md`; *K* K55): typecheck, `tsc -b --force`, lint, and
  `format:check` clean; `pnpm test` 10 111 in 130 files; `pnpm test:golden` headless 309
  passed, 2 skipped, 2 failed of 313 listed: `preview-clock.spec.ts` :673 shared (the clock
  advanced 9940.5 ms in 10010.5 ms, 0.00699 over the 0.002 tolerance) and :1171, its
  cascade, both passing when the file was re-run alone (17 passed); the headed run 311
  passed, 2 skipped; all 19 `playback-controller.spec.ts` cases passed in both full runs.
  **It is the gate of record for the stage's code** (`816f684` = C1 to C13 and the four
  remediations; the failed and earlier runs kept as history). The :673 clock-rate shape has
  now failed three times since C12 in about ten full runs (C14's headed run, remediation 2's
  H2, this run), never alone, always passing on a re-run, the deviations varying from 0.2 %
  to 0.7 % (not a fixed offset): recorded in *I* as a known load flake; **Q5.74** (open,
  recommended (a)) asks the user how it is treated. **R re-check 2** is under way (a
  Reviewer, Node only, in a scratch clone). **The user answered Q5.74 (a)** on 2026-12-23:
  accepted as a known load flake, the assertion and its tolerance unchanged, a failing run
  re-run once (the file alone) and both runs reported. **R re-check 2 is closed with notes
  by the user's Q5.75 (a)** (2026-12-23; the Reviewer, Node only, in the clone
  `C:/git/_rev52` at `816f684`; `C:/tmp/r52-D.md` and the draft `C:/tmp/r52-D-report.md`,
  its verdict pending and its mutation batch without a result; the reproductions
  `zz-e.test.ts` only in the clone, `packages/app-state/src/playback/`; *K* K56): N1 to
  N12a fixed, R1 to R5 still fixed, the Coder's two equivalent mutants confirmed; new
  findings from a **session-store** listener calling a controller command synchronously on
  a diagnostic the controller reports inside its work (E1, E1b, E2, E2b, E3, E10, E11, E12;
  **E1 was marked blocking in the Reviewer's draft, accepted as a known limit by the
  user**); the random harness 160 000 steps, cfg7 store-listener chaos 29 failures in 56
  firings. The user chose **(a), the listener contract**: listeners of the controller
  (`subscribe`) and of the session store must not call controller commands synchronously
  from within a notification; they defer (a microtask or the next frame); ER6 and ER7 stay
  as hardening; E1 to E12 and the notes N3, N5, N6, N7, N9, E5 are known limits of stage
  5.2 (*I*), revisited in Phase 6 stage 6.3; no further remediation. The trigger is latent:
  no store listener in the playground calls a playback command.
  When this was written, HEAD was `816f684` and `origin/main` `6f2873a`, with
  stage 5.2's records since its acceptance uncommitted; the
  Orchestrator may have committed or
  pushed since: **check `git --no-pager log --oneline -5`, `git --no-pager status --short`,
  and `origin/main` first.** `pnpm test` 10 111 tests in 130 files at `816f684` (remediation
  4, the Coder's, and C14 re-run 3's); 10 089 at `03f0c2c` (remediation
  3, the Coder's, and C14 re-run 2's); 10 071 at `c7cd6e2` and
  `24dc182` (the Coder's, and C14's re-run at `24dc182`; 10 067 at `21c3f8a`); the browser gate 292 listed, 290 passed, 2
  skipped at `875c5c0`; 311 listed in 16 files at `21c3f8a` (90 + 22 + 199); C14's runs at
  `21c3f8a` failed (*K* K51); 313 listed at `24dc182` (90 + 22 + 201), where C14's re-run
  passed 311 and skipped 2, headless and headed; 313 listed at `03f0c2c` (90 + 22 + 201),
  where C14 re-run 2 passed 311 and skipped 2, headless and headed; 313 listed at `816f684`,
  where C14 re-run 3 passed: headed 311 passed, 2 skipped; headless 309 passed, 2 skipped, 2
  failed (the :673 flake and its cascade), the file alone then 17 passed.
  **No question is open** in §5 (Q5.74 and Q5.75 answered (a) on 2026-12-23);
  Q5.64 to Q5.75 answered 2026-12-23; **the next free number is Q5.76**. Phase 7 stage 7.1 passed on
  Windows (2026-11-26), as stage 5.3 needs.
- **Read first:** *(For stage 5.3's plan, 2026-12-23: [AGENTS.md](../../AGENTS.md); this
  section; stage 5.3's text in §3; stage 5.2's *Result*; stages 5.1's and 5.2's *Plan* parts
  *A* to *K* as the model; architecture §11 and §12; then as below.)*
  [AGENTS.md](../../AGENTS.md); this section and stage 5.2's text and *Plan*
  (§3, parts *A* to *K*), with stage 5.1's *Result* and *Plan* part *B* for what stage 5.2
  builds on;
  architecture §5.3 and §6 (project files, commands, history), §8 (the engine, §8.2's drawing
  rule), §10 (prepared audio, the mixer, the preview clock, the preview host), §11 (export),
  §12 (jobs and caches), §13 (platform adapters, Electron security, Android), and §14 (the UI
  and the tests), as the stage needs them;
  [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md),
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md), and
  [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md).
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
    hand. Resume is a seek in the playground (Q4.33 (a)); the app's own behaviour is decided
    by stage 5.2's accepted *Plan* (Q5.41 (a)).
  - Questions: Q5.1 to Q5.75 are all answered (§5; Q5.27 to Q5.63, stage 5.2's, as
    recommended on 2026-12-22; Q5.64 to Q5.75 on 2026-12-23, (a) each: C9's
    sound-only difference accepted for H3; the hook's `edit('volume')` accepted for the test
    hook only, its doc-comment note assigned to C13; C12's run-posts reading accepted, *K*
    K48; C13 adds test-only `diagnostics()` and `stateLog()` to `playback-hook.ts`, *K* K49;
    T91's reworked anchor check and C13's spec and hook adjustments, *K* K50; `PlaybackState`
    carrying the reading of its latest status change for T90's CL2 check, and T90's shared
    `mode` `'system'` under heavy load a known load flake, *K* K51; T90 warmed up first and a
    cold-start case per transport, superseding Q5.70 (a) for that shape, *K* K52; R's
    should-fix findings fixed by remediation 3 under ER6, TR12, and TR13, and RV6's literal
    reading confirmed, *K* K53; notifications outside a command brought under ER6's guards by
    remediation 4, ER7 and RV7, *K* K54; the :673 clock-rate shape a known load flake with
    the re-run rule, *K* K55; the listener contract, R re-check 2's session-store findings
    known limits revisited in Phase 6 stage 6.3, R closed with notes, *K* K56).
    Q5.62 (b) stands with the user's decision of 2026-12-22 on C12's conflict (*K* K47, option
    (a)). No question is open; **the next free number is Q5.76.**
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
  115 files at `561aafa`; 9 402 in 117 at stage 5.1's C1, `59d83a9`; 9 470 in 118 at C2, `fb0c29b`; 9 606 in 120 at C3, `e461520`; 9 644 in 121 at C4, `ce7e86a`; 9 741 in 123 at C5, `52940b0`; 9 745 in 124 at C9, `d468345`; 9 766 in 124 at C10, `a649f56`; 9 783 in 124 at stage 5.1's remediation 1, `d1bc95e`; 9 788 in 124 at stage 5.2's C1, `47893da`; 9 831 in 125 at C2, `bfe8036`; 9 855 in 126 at C3, `622ccdf`; 9 891 in 127 at C4, `24a59ef`; 9 936 in 127 at C5, `bd307fb`; 10 023 in 128 at C6, `a8ed06e`; 10 073 in 128 at C7, `98fcbd5`; 10 073 in 128 at C8, `bb3cc5a`, and at C9, `38938cb`; 10 081 in 129 at C10, `696da35`; 10 094 in 130 at C11, `654f71e`; 10 067 in 130 at C12, `9b6ec09`, and at C13, `21c3f8a`; 10 071 in 130 at remediation 1, `c7cd6e2`, and at remediation 2, `24dc182`, where C14's re-run passed them all; 10 089 in 130 at remediation 3, `03f0c2c`, the Coder's, where C14 re-run 2 passed them all; 10 111 in 130 at remediation 4, `816f684`, the Coder's, where C14 re-run 3 passed them all), and, when a browser implementation, `media`, the renderer, the
  mixer, or export changes, `pnpm test:golden` (Playwright's Chromium and Google Chrome both
  needed; 292 tests listed, 90 + 22 + 180, 290 passed and 2 skipped phone cases, at stage
  5.1's C11, `875c5c0`, headless 4.2 min and headed 5.1 min; 294 listed after stage 5.2's C9,
  `38938cb`, 90 + 22 + 182, by C9's case counts, not yet run whole; 311 listed in 16 files
  after C13, `21c3f8a`, 90 + 22 + 199, the `media` project 199, run whole by C14 and failed,
  *K* K51; 313 listed in 16 files at remediation 2, `24dc182`, 90 + 22 + 201, the spec 19, its
  validation runs 311 passed headless (H1, H3) and headed (HD), H2 2 failed (*I*'s :673
  candidate), and C14's re-run there 311 passed, 2 skipped, headless (4.0 min) and headed
  (5.6 min), `media` 201 (`playback-controller.spec.ts` 19), the gate of record until
  re-run 2; and C14 re-run 2 at remediation 3, `03f0c2c`, 313 listed in 16 files, 90 + 22 +
  201, 311 passed, 2 skipped, headless (3.9 min) and headed (6.6 min), the gate of record
  until C14 re-run 3 at remediation 4, `816f684`, 313 listed, 90 + 22 + 201, headed 311
  passed, 2 skipped (5.8 min), headless 309 passed, 2 skipped, 2 failed (4.6 min:
  `preview-clock.spec.ts` :673 shared and its :1171 cascade, both passing when the file was
  re-run alone, 17 passed, 2.8 min), the gate of record for the stage's code (*K* K55,
  Q5.74);
  289 listed, 90 + 22 + 177, at
  Phase 4's `561aafa`) plus a headed run (`pnpm --filter @moviemaker/playground exec playwright
  test --headed --workers=2 --project chromium --project platform --project media`). Export
  smoke tests have no command yet; stage 5.4 adds it.
- **Do next (2026-12-23, after P's step P1; no question open):**
  (1) **The user's open items for stage 5.2**: **H2** and **H3**, one after the other, on
  Windows in Google Chrome on the dev server (`cd /c/git/easy-movie-maker && pnpm --filter
  @moviemaker/playground dev`, by default `http://localhost:5173/`), each by the numbered
  procedure in its *F* row; the record is the user's words alone, with Chrome's version and the
  output device, which the Planner adds to stage 5.2's *Result* (and H2's to Phase 9 stage 9.5,
  Q5.42 (a)); no agent runs a browser beside them. And **CI's run of `816f684`**: the user
  reports it. A failed hand check or a red CI run stops for the user and the Planner. Once all
  three hold, the Planner marks stage 5.2 **Complete** (the status line, §2, the *Result*'s
  heading, §6, §7, `AGENTS.md`, the roadmap).
  (2) **Stage 5.3's plan** (the export controller), which needs nothing of (1) to be written:
  a Planner run, or several, writing a file-level plan in the style of stages 5.1's and 5.2's
  (*A* summary, *B* public interface, *C* rules with tags, *D* tests mapped to rules, *E* lint
  and registration, *F* sessions, *G* shared files, *H* exit criteria added, *I* edge cases and
  known limits, *J* not in this stage, *K* not checked and conflicts), **in small parts, each
  written early** (§7's lessons), from stage 5.3's text in §3 (its outcome and carried criteria:
  one export at a time, `KeepAwake` against a granted lock, every writer closed or aborted (G50),
  the export worker's `fill` then `mix` per chunk and what a fill's issue does to an export),
  architecture §11, stage 5.2's *Result*, and the code at `816f684`; **questions from Q5.76**,
  each with options and a recommendation, for the user. No session starts before the user
  accepts the plan.
  (3) **No push** without the user's explicit instruction.
  (4) Phase 7 continues alongside (its handoff): the 7.5 offset on Android, 7.10, 7.2 and 7.4
  on other phones, 7.1 on macOS and Linux; 7.9 and 7.11 with their Phase 8 tracks. Stage 5.3
  needs Phase 7 stage 7.1 passed on Windows, which it has.
- **Do next as it stood before P1** *(kept)* **(2026-12-23, R re-check 2 closed with notes by the user's Q5.75 (a); Q5.74 (a);
  no question open):**
  (1) **H2 and H3**, the user's hand checks, one after the other, on Windows in Google
  Chrome on the dev server (`cd /c/git/easy-movie-maker && pnpm --filter
  @moviemaker/playground dev`, by default `http://localhost:5173/`), each by the numbered
  procedure in its *F* row (the set-up block, `pg.playback.arm('sync', …)` for H2,
  `pg.playback.arm('crossfade', …)` for H3); the record is the user's words alone, with
  Chrome's version and the output device; then the Planner records them. No agent runs a
  browser beside them.
  (2) Then **P** (*F*, *Order*; P's file list includes the documents C13 and the
  remediations made stale: AGENTS.md's counts as C14's re-run 3 measured them at `816f684`
  (browser 313 listed, 90 + 22 + 201, `media` 201, headed 311 passed and 2 skipped, headless
  309 passed with the :673 flake and its cascade, *K* K55; unit 10 111 in 130 files) and step 4's spec list with
  `playback-controller.spec.ts`; the test instructions' *Media tests*, the spec's
  module-level `executed` counter per worker process; H-16 worded as 19 tests (*K* K53, P1);
  **the listener contract** written into architecture §6 and §14.1 (Q5.75 (a)) and its
  revisit added to Phase 6 stage 6.3; and the user's confirmation of *I*'s
  known limits: T91's window flake (K50), G65, the `preview-clock.spec.ts` :673
  clock-rate flake under Q5.74 (a) (*K* K55), Q5.70 (a)'s limit superseded
  for :521 shared by Q5.71 (a), K53's O6 and P6, and the listener contract's known limits
  (E1, E1b, E2, E2b, E3, E10, E11, E12; N3, N5, N6, N7, N9, E5; *K* K56)). R re-check 2
  did not report on C5's three readings, C6's `from` reading (TR1's note), K46, K47's known
  gap, the pre-`playing` suspension, or K51's headed :1034 shape: P lists them as not
  confirmed by R. No question is open; the next free number is Q5.76.
  One session per run, one after another, never
  two Coder runs at once; each session runs its own checks only and commits locally (*F*,
  *Commit-pending protocol*). (3) **No push** without the user's explicit instruction.
  (4) Phase 7 continues alongside (its handoff): the 7.5 offset on Android, 7.10, 7.2 and 7.4
  on other phones, 7.1 on macOS and Linux; 7.9 and 7.11 with their Phase 8 tracks.
- **What stage 5.3 needs from stage 5.2** *(2026-12-23)*: stage 5.2's *Result*, above all
  "What stage 5.2 gives Phase 6 and later": one compiler and `renderFrame` shared with preview
  (ADR-0002), the controller's interface and the listener contract (an export controller beside
  it follows the same: listeners defer commands), and the playground's wiring and test hook as
  the example for an export check. Nothing of the playback controller is export's.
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
    and in §3 stage 5.2. *(2026-12-22: all three replaced: `play.ts` renamed
    `frame-stepper.ts` by C8, `bb3cc5a`; the driver and `sync-check.ts` removed by C12,
    `9b6ec09`, `sync-play.ts` keeping the flash log and the render delay.)*
  - Open from 5.1 that touches 5.2: *K* items 13 (a no-audio video's audio item) and 14
    (Chrome's timers in a hidden tab, with 5.2's hidden-tab hand check); the playground's
    recovery panel names (*K*, *Conflicts*; the Designer's).
- **Starting prompt** for the Orchestrator in a new chat (*the only one; rewritten 2026-12-23
  by P's step P1 for the user's open items on stage 5.2 (H2, H3, CI) and stage 5.3's plan, and
  `C:/tmp/phase5-start-prompt.md` overwritten with the same text*):

```text
You are the Orchestrator for MovieMaker. Repository C:\git\easy-movie-maker (Git Bash:
cd /c/git/easy-movie-maker; always git --no-pager). This chat has no memory of earlier ones;
the documents are the record.

1. Read, in this order: AGENTS.md (all of it, above all Current phase, Conventions, What to
   ask before doing, Definition of done, and Environment); then
   docs/design/phase-5-playback-and-export.md section 7 (Handoff: State, Do next, the
   lessons of the stage 5.1 run, the traps, the gate, what stage 5.3 needs from stage 5.2,
   what Phases 1 to 4 give Phase 5, the decisions already made); in section 3, stage 5.3's
   text (outcome and every exit criterion, carried ones included) and stage 5.2's Result
   (after its Plan's part K); stages 5.1's and 5.2's Plans, parts A to K (A summary, B
   public interface, C rules, D tests, E lint and registration, F sessions, G shared files,
   H exit criteria added, I edge cases and known limits, J not in this stage, K not checked
   and conflicts), as the model of a file-level plan; and section 5 (the questions; Q5.1 to
   Q5.75 all answered). Then docs/moviemaker-architecture.md sections 11, 12, 8, and 10,
   and others as the plan needs them.

2. State (2026-12-23): Phases 0 to 4 are Complete. Phase 5 is in progress. Stage 5.1
   (store and document lifecycle) is Complete (CI green on the pushed head 6f2873a).
   Stage 5.2 (playback controller) is Implemented, not Complete: its code, sessions C1 to
   C13 and remediations 1 to 4 (47893da to 816f684), was pushed on 2026-12-23
   (origin/main 816f684); its gate of record is C14 re-run 3 at 816f684 (pnpm test
   10 111 tests in 130 files; pnpm test:golden 313 listed, 90 + 22 + 201, headed 311
   passed and 2 skipped, headless 309 passed and 2 skipped with the known
   preview-clock.spec.ts :673 clock-rate load flake and its cascade, both passing on a
   re-run of the file alone, my Q5.74 (a)); its review is closed with notes by my
   Q5.75 (a), the listener contract: listeners of the playback controller and of the
   session store defer any controller command they call from a notification, and the
   Reviewer's findings E1 to E12 are known limits, revisited in Phase 6 stage 6.3. The
   Planner's closing record wrote stage 5.2's Result on 2026-12-23 (what landed, the
   exit criteria checked on disk, the departures I accepted, the known limits, what
   Phase 6 and later rely on). Stage 5.2 waits for three things of mine: my hand check
   H2 (the hidden tab), my hand check H3 (the crossfade heard), and my report of CI's
   green run of the pushed head 816f684. Stage 5.3 (export controller) is Not started.
   No question is open; the next free number is Q5.76.
   When this was written, HEAD and origin/main were 816f684, with the Planner's records
   since stage 5.2's acceptance uncommitted; they may have been committed since.
   Check git log, git status, and origin/main first, and tell me what you find; assume
   nothing.

3. First task, after checking git: my open items on stage 5.2. (a) My hand checks H2
   (the hidden tab) and H3 (the crossfade heard), on Windows in Google Chrome on the dev
   server, by the numbered procedures in part F's H2 and H3 rows of stage 5.2's Plan:
   give me each procedure; the Planner records my words alone, with Chrome's version and
   the output device. (b) CI's run of the pushed head 816f684: I report it. When H2, H3,
   and CI hold, the Planner marks stage 5.2 Complete; a failed hand check or a red CI run
   stops for me and the Planner. Then, or meanwhile (it needs nothing of my items), stage
   5.3's plan (the export controller): a Planner run, or several, writing a file-level
   plan in the style of stages 5.1's and 5.2's (parts A to K), in small parts, each
   written early to the document, with notes in C:/tmp, from stage 5.3's text,
   architecture section 11, stage 5.2's Result, and the code at 816f684; its questions
   numbered from Q5.76, each with options and a recommendation, for me. No session
   starts before I accept the plan. One run at a time; report to me after each run with
   what it wrote.

4. Standing rules for the whole run:
   - Never push. I push on request only, by an explicit instruction; each push is then
     the Coder's explicit step. Each session commits locally, as the accepted plan says.
   - Stop and report to me before going on if anything changes beyond the accepted plan's
     public interface (part B); if anyone edits eslint.config.js, tools/, a package.json,
     a tsconfig, pnpm-lock.yaml, a Playwright configuration, CI (.github/workflows), or a
     vite.config.ts beyond what the accepted plan approves; if any assertion is loosened
     or any threshold or tolerance changed; or if I report a red CI run.
   - A failure under machine load is re-run, and both runs are reported; nothing is
     loosened to make it pass.
   - Long agent runs sometimes end without a report, their work on disk. Then have the
     Scout check the state (git status, git log, the step's files, the notes in C:/tmp)
     and run a finisher for what is missing; never assume nothing happened.
   - Small steps, each committed locally by its session; one session per run; notes in
     C:/tmp as they go. Run sessions one after another: only docs-only Planner work may
     run beside a Coder that runs no browser. Each session runs its own checks only (a
     spec alone as a smoke run at most); the gate runs once per change, in the plan's gate
     session (stage 5.2's last: C14 re-run 3, passed at 816f684 with the known :673
     flake; no further gate run planned for stage 5.2's code).
   - Use the Scout for facts about the repository. You, the Orchestrator, never edit code
     or documents; each document goes to its owner.
   - Run long gates (the full gate, pnpm test:golden) as background scripts that write
     their output to files in C:/tmp and a .done marker; read those files, waiting at most
     sleep 45 between reads.
   - Report a gate only with the commands that ran and what they printed.

5. Alongside Phase 5, Phase 7 continues as its handoff says: the 7.5 A/V offset on Android
   (an external recording or a native audio probe), 7.10, 7.2 and 7.4 on other phones when
   available, and 7.1 on macOS and Linux when a machine or CI runner exists; 7.9 and 7.11
   wait for their Phase 8 tracks. None of them blocks stage 5.3's plan; stage 5.3 needs 7.1
   passed on Windows, which it has.
```
