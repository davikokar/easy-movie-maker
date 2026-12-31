# Phase 5 — Playback and Export

**Status:** In progress. §2 has the status of each stage and §7 the live state and what comes next · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 5.1 | Store and document lifecycle | **Complete (2026-12-22)**; [*Result*](phase-5-stage-5.1.md) |
| 5.2 | Playback controller | **Complete (2026-12-24)**; [*Result*](phase-5-stage-5.2.md) |
| 5.3 | Export controller | **Complete (2026-12-29)**; [*Result*](phase-5-stage-5.3.md) |
| 5.4 | Export presets and smoke tests | **In progress (2026-12-30)**; [sub-stages](phase-5-stage-5.4.md) |

## 3. Stages

Stages 5.1 to 5.3 have two files each beside this one: `phase-5-stage-5.N.md` (outcome, exit criteria, *Result*) and
`phase-5-stage-5.N-plan.md` (its *Plan*, parts *A* to *K*). Stage 5.4 is divided into sub-stages, each with a small plan file of
its own ([rules](../../.github/instructions/architecture-docs.instructions.md), *Sub-stages*).

### 5.1 Store and document lifecycle

**Complete (2026-12-22).** The store, the document controller, autosave and the recovery copy, and the session.
[Outcome, exit criteria, and *Result*](phase-5-stage-5.1.md) · [Plan](phase-5-stage-5.1-plan.md)

### 5.2 Playback controller

**Complete (2026-12-24).** Play, pause, seek, and scrub over the engine, the preview host, and the preview clock.
[Outcome, exit criteria, and *Result*](phase-5-stage-5.2.md) · [Plan](phase-5-stage-5.2-plan.md)

### 5.3 Export controller

**Complete (2026-12-29).** Export to MP4 through the shared `renderFrame` and mixer, in a worker.
[Outcome, exit criteria, and *Result*](phase-5-stage-5.3.md) · [Plan](phase-5-stage-5.3-plan.md)

### 5.4 Export presets and smoke tests

**In progress (2026-12-30).** [Sub-stages and their status](phase-5-stage-5.4.md) ·
[Plan and result of 5.4.1](phase-5-stage-5.4.1-plan.md) (Complete) ·
[Plan of 5.4.2](phase-5-stage-5.4.2-plan.md) (accepted 2026-12-31, ready to start at C1) · 5.4.3 (accepted, no plan) ·
[Answered questions](phase-5-stage-5.4-questions.md)

- **Outcome:** export presets as data (resolution, frame rate, container, codecs, bitrates), filtered
  by the capability profile, and an export smoke test in the playground that exports fixture
  projects and probes the output (architecture §14.2).
- **Owner:** Coder; Planner adds the export smoke conventions to the test instructions.
- **Depends on:** 5.3.
- **Exit criteria:**
  - The output's duration and frame count match the plan, and audio starts in sync with the picture
    within one frame.
  - The file plays in a common player on the development machine.
  - A preset the capability profile does not support is not offered, and the reason is available. ***Met by 5.4.1
    (2026-12-30):*** *it is shown but cannot be chosen, with the reason (Q5.137 (a)).*
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G37 and G43, confirmed
    by the user):* the profile composed at start-up may hold `unknown` answers from checks that
    timed out; preset filtering asks `probeMediaCapabilities` again, which asks only what is
    still unknown (G43). Its memory is keyed by the identity of the checks and ignores the
    timeout, so if this stage asks with checks or a timeout of its own, its plan revisits that
    (G37). ***Met by 5.4.1 (2026-12-30):*** *asked again once, with the default checks and timeout, so G37 is untouched.*
  - *Added 2026-12-09 ([Phase 4](phase-4-audio.md) stage 4.1, Implemented):* export waits until
    the prepared audio of every asset its plan hears is ready (a `prepared-audio` job done, or
    answered `none` for an asset without audio), so the mixer never reads `not-prepared` during
    an export; the app submits the `prepared-audio` job only for assets whose probe found an
    audio track. A preparation can take up to its 10-minute timeout (provisional; longer for a
    long file above 64 kHz, Phase 4 stage 4.1 G5), so the smoke test's fixture projects use the
    short AAC fixtures. *(2026-12-10, [Phase 4](phase-4-audio.md) stage 4.2: the mix feed turns
    a `not-prepared` reader into silence and an issue, not a failure, so an export that did not
    wait would write silence for that sound; stage 5.3's criterion decides what an issue does.)*
- **From stage 5.3 (2026-12-29):** waiting for prepared sound is built there (PS1 to PS7) and only checked here. Start from
  `export-projects.ts`, `read-movie.ts`, and `export-hook.ts`. Look again at the bitrate, the key frames, and the 60 s watchdog
  (NS3, KL7), and measure the end of picture and sound (KL14).

## 4. Decisions already taken

- Preview and export share the plan, the renderer, and the mixer (ADR-0002, ADR-0008).
- Default output is MP4 with H.264 and AAC (architecture §11).
- The store library is Zustand or similar with Immer or similar (architecture §2), subject to Q5.1.
- `app-state` imports `core`, `engine`, `audio`, `media`, and the `platform` interfaces. It, or an
  app's worker start-up, connects `media` to the inputs `engine` and `audio` declare
  (architecture §3, §4; Phase 0 Q0.8 and Q0.11, 2026-11-26).

## 5. Open questions

None is open. Q5.1 to Q5.134 are answered in [phase-5-questions.md](phase-5-questions.md), and Q5.135 to Q5.147 in
[phase-5-stage-5.4-questions.md](phase-5-stage-5.4-questions.md). New questions start at Q5.148 and go here, each with a row
and its options.

| # | Question | Recommendation | Blocks |
|---|---|---|---|

## 6. Stage log

Entries to 2026-12-28 are in [phase-5-log.md](phase-5-log.md).

| Date | Change |
|---|---|
| 2026-12-29 | **The user decided on R5's findings and on KL8**, as recommended ("let's continue with the recommendations"), recorded by the Recorder. **Q5.132 (a):** a **third remediation round**, for R5's two hard findings only (`preparation.ts`: a throwing probe `cancel()` stops the other probes from being cancelled; `encode-movie.ts`: with accepted and unaccepted sounds in one fill the message calls them all not accepted); after it the gate, whole and once, a review of that commit, the 30-minute memory run, then H1, H2, and P. J2, J3, J10 to J14, R5's judgement calls, and R3's survivors are not in the round. The round is not run. **Q5.133 (a):** the `.crswap` file left in the app's storage after all of Chrome ends during an export (R4: it stays for good, up to nearly a movie) stays a **known limit** (KL8); no code change; Q5.13 unchanged; KL8's wording "may stay for good" is for the Planner in P to make "stays". Recorded: §5's Q5.132 and Q5.133 rows, their *Options* paragraphs, and the index row; *F*'s "R's result" (the KL8 sentence and a new bullet); *I*'s KL8 and NS27; the *Plan*'s *Questions* and *Next* in §3; §7 (State, Do next, the starting prompt). The next free number is Q5.134. Nothing was run; no commit. |
| 2026-12-29 | **The third remediation (Q5.132 (a)), its review, the gate, and the memory run recorded** (the Recorder, from the brief; the commits checked with `git --no-pager log` and `show --stat`; the memory numbers read from `C:/tmp/r53-mem/run.md`, `run.log`, and `run.done`; full numbers in §3, *F*, "R's result"). `d9db0b2` is the documents; **`6d46bfa`** "remediation 3" (four files, `preparation.ts` and `encode-movie.ts` with their tests): every probe is cancelled although one throws; the mixed sound-missing message says which sounds were accepted; both tests seen failing first; Node checks passed before the commit; `pnpm test` 10 906 in 140. **Review of `6d46bfa`:** no hard violation; three judgement calls (only the first of several thrown cancel errors is raised; a local `parts` shadows an outer name in `encode-movie.ts`; the two failure branches of `soundEnding` repeat text). **The gate, whole, at `6d46bfa`, passed and is the gate of record:** typecheck, `tsc -b --force`, lint, `format:check` exit 0; `pnpm test` 10 906 in 140 files; 355 listed; headless 353 passed, 2 skipped; headed 353 passed, 2 skipped, wake lock granted; no flake. **The memory run at `6d46bfa` passed and is the run of record:** Google Chrome 159.0.8154.113, exit 0, `done`, encoding 22.12 minutes, highest 1 862.0 MB, sixth-minute mean 1 627.8 MB, last-minute mean 1 691.6 MB, **growth +63.8 MB** (limit 100), file 1 309.6 MB, 54 000 packets, one finished file; "Memory stays flat" stays met under Q5.131 (b). **Still needing the user:** H1 and H2 not done; P not started; nothing pushed (HEAD `6d46bfa`, 12 commits ahead of `origin/main` `beb3e08`); stage 5.3 is not Complete. Recorded: *Exit criteria* (a new note), *Plan* *Next*, *F*'s "R's result", §7. No question is open; the next free number is Q5.134. |
| 2026-12-29 | **The user's hand checks H1 and H2 recorded, and P1 done** (the Planner, documents only, no build). H1 and H2 are in *F* in the user's words, Google Chrome 159.0.8154.113; several of D10's questions are not answered by them. Stage 5.3's *Result* written, every exit criterion checked at `6d46bfa`: the stage's own are met, memory only by the rule as written; not or not fully met are EC1, EC12 (R's clone), EC13, EC14, and EC15. **Found: the memory run of record passes only through its last reading** (+63.8 MB with it, about +100.3 without, limit 100; J11): new question **Q5.134, open**. KL8 now says "stays"; J12 and J13 are recorded as limits. **Stage 5.3 is not Complete.** Next: P2 to P4, Q5.134, the push decision, CI. The next free number is Q5.135. |
| 2026-12-29 | **A fresh clone of `129563f` (code `6d46bfa`), a T107 mutation, and the memory run's numbers re-worked, recorded** (the Recorder, from `C:/tmp/r53-R6.md`, not permanent; the clone's own commands, no code changed, no commit). **The clone:** `pnpm install`, `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 10 906 in 140 files; `pnpm test:golden` headless 351 passed, 2 failed, 2 skipped: `playback-controller.spec.ts`:614 (T91's edit window, a known load flake) and its cascade :1065; that file alone in the clone 19 passed. EC12's fresh-clone criterion is met under the known-flake rule. **The T107 mutation** in `decide()` ("the last decision wins") **survives** `controller.test.ts` (456 passed); it looks equivalent, since the callers check `run.decided` first, but not every caller was traced; acceptance is the user's. **The memory run of record, re-read from its single values:** +63.8 MB as the spec computes it (confirmed); without the last reading +100.2 MB in the same window, +100.0 (99.97) with the 60 s window moved back; last three readings 1 724.5, 1 713.5, 1 291.0 MB; "about +100.3" corrected to +100.2; without the last reading R4's run −7.5 / −12.0 and C27's −46.8 / −40.7. Recorded: stage 5.3's *Result* (the memory paragraph, a new paragraph *The fresh clone and T107*, EC1's and EC12's rows), §5's Q5.134 row and paragraph, this row, §7. Stage 5.3 is not Complete; Q5.134 stays open. |
| 2026-12-29 | **P2, P3, and P4 done** (the Planner, documents only, no build). P2: architecture and glossary (`518255a`). P3: test instructions and `AGENTS.md` (`3658c06`), then the roadmap and *J*'s entries in the Phase 6, 8, and 9 documents, with the review's J2 and J13 placed in Phase 6 stage 6.3 and J11 and J12 noted in Phase 9 stage 9.5 (the Planner's placements, for the user to confirm). P4: the two specification drafts (Q5.87, Q5.101) handed to the user, not edited in. Stage 5.3 is not Complete: open are the drafts, Q5.134, EC1, EC13, D10's unanswered questions, the push, and CI. |
| 2026-12-29 | **The user's final answers on stage 5.3 recorded, and the approved text added to specification §1** (the Planner, documents only, no build). **Q5.134 (a):** "Memory stays flat" is met by the rule as written; that the run of record passes only because of its last reading is a known limit (J11). **The review's leftovers** (J2, J3, J10 to J14, the judgement calls of R5 and of `6d46bfa`'s review, and the surviving mutations T107, N2a, and T135) are accepted as known limits: EC13 and EC1 met. **H1 and H2 pass** (*F*, the user's words; VLC; the laptop stayed awake): EC14 met. **Specification §1** gains *Movie size* (Q5.87) and *Movie file name* (Q5.101), as approved. **The push is approved.** Open for the Designer: note 7 of the dialogs wireframe. **Stage 5.3 is not Complete:** EC15 waits for the push and the user's report of CI green on the pushed head. No question is open; the next free number is Q5.135. |
| 2026-12-29 | **Stage 5.3 Complete** (the Planner, documents only, no build). The user: "c68083f is green", CI on the pushed head; the log was not read (no GitHub CLI here), so no counts or skips are known. EC15, the last open criterion, is met. Checked: `origin/main` = HEAD = `c68083f`, a clean tree, and only documents changed since `6d46bfa`, the gate of record. §7 rewritten for what comes next: stage 5.4 has no plan yet; Phase 6 stage 6.1 no longer waits for this stage (*K*, K34). |
| 2026-12-30 | **Stage 5.4 In progress:** the user accepted the [plan of sub-stage 5.4.1](phase-5-stage-5.4.1-plan.md) and answered Q5.135 to Q5.142 as recommended ([answers](phase-5-stage-5.4-questions.md)). No code yet. |
| 2026-12-30 | **Sub-stage 5.4.1 Complete**, gate of record on `168b1a3` ([result](phase-5-stage-5.4.1-plan.md) §9); Q5.143 and Q5.144 recorded; the division into 5.4.2 and 5.4.3 accepted, neither planned. Not pushed. Stage 5.4 stays In progress. |
| 2026-12-31 | **The [plan of sub-stage 5.4.2](phase-5-stage-5.4.2-plan.md) accepted** by the user, with Q5.145 (a), Q5.146 (b), and Q5.147 (a), as recommended ([answers](phase-5-stage-5.4-questions.md)). P0 done; C1 is next; no code yet. Documents only, not committed; HEAD `168b1a3`, not pushed. |

## 7. Handoff

*(The live handoff, brought up to date 2026-12-31 when the plan of 5.4.2 was accepted, so that a new chat with no memory can start from it. It
holds one State, one Do next, and one starting prompt; the history is in §6 and in each stage's *Result*.)*

- **State (2026-12-31).** Phases 0 to 4 Complete. **Stages 5.1 (2026-12-22), 5.2 (2026-12-24), and 5.3 (2026-12-29)
  Complete. Stage 5.4 is in progress:** [5.4.1](phase-5-stage-5.4.1-plan.md) (export presets) is Complete. **The
  [plan of 5.4.2](phase-5-stage-5.4.2-plan.md) (export smoke test) is accepted (2026-12-31): P0 is done, C1 is next, and no code
  of 5.4.2 exists.** 5.4.3 is accepted as a sub-stage and has no plan. The store, the
  document lifecycle, the session, the playback controller, and the export controller are in `packages/app-state`, and the
  playground runs on them. The gate of record is on `168b1a3` (2026-12-30): typecheck, `tsc -b --force`, lint,
  and `format:check` passed; unit 10 984 tests in 142 files; browser 359 listed (90 + 22 + 247), 357 passed and 2 skipped,
  headless (with `preview-clock.spec.ts` :673 and its cascade re-run, the file alone, 17 of 17) and headed (the wake lock
  granted). Only documents changed since. **Nothing after `a4586eb` is pushed,** so CI has not run on 5.4.1's code; the last CI
  known green is on `c68083f` (the user's report; the log not read).
  **Git, as checked on 2026-12-31 on the first machine:** branch `main`, HEAD `168b1a3`, 9 commits ahead of `origin/main`
  (`a4586eb`), no stash. Uncommitted, documents only, 11 changed files and 1 new: `AGENTS.md`;
  `tests-app-state.instructions.md` and `tests-media.instructions.md` in `.github/instructions/`; `moviemaker-architecture.md`
  and `moviemaker-glossary.md` in `docs/`; in `docs/design/` this file, `phase-5-stage-5.4.md`,
  `phase-5-stage-5.4-questions.md`, `phase-5-stage-5.4.1-plan.md`, `phase-6-desktop-shell.md`, `phase-8-feature-widening.md`,
  and the new `phase-5-stage-5.4.2-plan.md`. They are the documents of 5.4.1's completion and of 5.4.2's plan. What exists
  for export: `createFrameRenderer` in `engine`'s root, `createMovieWriter` in `media`'s root,
  and in `app-state`'s root the export controller (`createExportController`), `startExportWorker`,
  `EXPORT_SETTINGS_1080P`, `EXPORT_PRESETS`, and `exportPresetChoices`, with their types; the code is in `packages/app-state/src/export/`. The playground exports with
  them: the select *Export preset*, the buttons *Export movie*, *Cancel export*, and *Save exported file*, its worker `export.worker.ts`, and the test hook
  `export-hook.ts` with `export-faults.worker.ts`. `export.spec.ts` has 46 cases in Google Chrome. The memory run is
  `pnpm measure:export`, outside the gate; its run of record is on `6d46bfa`. Stage 5.3's known limits, and what the user
  accepted, are in its *Result*. **No question is open; the next free number is Q5.148.** **Whether CI's Chrome has an H.264
  encoder is not known** (export cases skip when the encoder check says no). CI is one `ubuntu-latest`
  job running `pnpm test` and `pnpm test:golden`. Check
  `git --no-pager log --oneline -5`, `git --no-pager status --short`, and `origin/main` first.
- **Read first:** [AGENTS.md](../../AGENTS.md); this section; the [sub-stages of 5.4](phase-5-stage-5.4.md); the
  [plan of 5.4.2](phase-5-stage-5.4.2-plan.md), whole; the
  [result of 5.4.1](phase-5-stage-5.4.1-plan.md) §9. For the plan
  of 5.4.3 also: stage 5.4's text in §3; stage 5.3's
  [*Result*](phase-5-stage-5.3.md), and in its [*Plan*](phase-5-stage-5.3-plan.md) the list *Left to stage 5.4* after EC15, KL7 and KL14 (*I*), NS1 to NS3, and K39 (*K*). For
  background: architecture §11, §12, and §14.2;
  [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md) and
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md); stage 5.2's [*Result*](phase-5-stage-5.2.md).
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
  - The playground (`apps/playground/src/`), the working example: `platform.ts` (the adapters,
    `exportSink` and `keepAwake` among them), `app-session.ts`, `playback-controller.ts`,
    `engine.worker.ts` and `engine-view.tsx`, `media-jobs.worker.ts`, `mix.worklet.ts` and
    `mix-feed.worker.ts`, `playback-hook.ts` and `playback-projects.ts` (the Chrome specs' hook
    and projects), and `media-fixtures/generate.ts` and `bench-video.ts` (the only code that
    muxes: Mediabunny's `Output` with `Mp4OutputFormat`).
- **Decisions already made by the user** (do not re-ask; each is in the document named):
  - `app-state` imports `core`, `engine` (root and catalog), `audio`, `media`, and the
    `platform` root, never `@moviemaker/platform/browser` or `fonts` (Q5.5, Phase 0 Q0.11).
  - A read-only project plays, seeks, and exports; every command, Save, Save As, and
    autosave refused (Phase 6 Q6.6; stage 5.1's criterion). New photo clip 5 s, new
    transition 1 s (Phase 6 Q6.7, `core` constants). Schema version 1 is frozen; a new key
    (such as a browser asset location) is version 2 with a migration (ADR-0010).
  - Questions Q5.1 to Q5.147 are all answered ([to Q5.134](phase-5-questions.md),
    [from Q5.135](phase-5-stage-5.4-questions.md)). The next free number is Q5.148.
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
    mid-write) for stage 5.3's state-machine code.
  - The user pushes on request only; each push is an explicit step the Coder is asked for.
- **Lessons of the stage 5.2 run (2026-12-22 to 2026-12-24):**
  - The plan was written by about 13 small Planner runs, one part each; that worked. Planner
    and Coder runs still often end with no report: a Scout check of the tree, then a finisher
    working from the notes in `C:/tmp`.
  - A long browser run in the foreground kills a session: run it as a background script with a
    `.done` marker. A docs run beside a Coder that uses a browser must run no command at all
    (one shared terminal).
  - Chrome specs, to design for from the start: a fresh page's cold start can exceed the preview
    clock's 2 s hold limit; the clock reads running before the controller's status changes;
    module-level counters are per worker process, so one failure cascades into the "every case
    ran" check; Chrome posts jump anchors at random moments; the sync pattern's clock rate
    flakes under load.
  - The test hook must expose what the plan's Chrome cases assert: list its methods in the plan
    (C13 stopped for two missing ones, Q5.67).
  - Decide the notification and re-entrancy model and the listener contract in the plan,
    **before** any state-machine code: three review rounds found one layer of it each
    (Q5.72, Q5.73, Q5.75).
  - Keep R's fault-injection and mutation step.
- **Lessons of the stage 5.3 run (2026-12-24 to 2026-12-29):**
  - A run is cut off after about 10 minutes, and then ends without a report. Briefs that gave a limited budget and asked for
    a finished part to be committed early got their reports (C12 to C15).
  - The first real export in Chrome (C18) failed on what no Node test could see: the fakes did not detach a transferred buffer.
    A fake of a browser part must do what the real one does to the caller's data. Run the real chain early.
  - A check that times out is not a "no": ask again before calling something missing (C24).
  - On this machine Chrome is managed and shows a profile picker for a fresh profile; start it as T151 does (C23).
  - Five of the eight session runs (C2, C3, C4, C7, C8) ended without a report, their work on disk; a Scout check and a
    finisher completed each. Keep each run small, and say in the brief that it ends with a report.
  - Hand mutations found missing tests in C3, C7, and C8. A finisher first checks that no mutation is left in the code.
  - In a document, never send two edit calls on one file at the same time: the second lands in the wrong place. Keep a copy
    in `C:/tmp` and compare after each batch.
  - A run that passes is still read value by value: the memory run of record passed only because its last reading fell (P1,
    2026-12-29). Ask hand checks as single questions; a general "it works" leaves them unanswered.
- **The gate** (AGENTS.md *Definition of done*; from the repository root after `pnpm
  install`): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and, when a
  browser implementation, `media`, the renderer, the mixer, or export changes, `pnpm
  test:golden` (Playwright's Chromium and Google Chrome both needed) plus a headed run (`pnpm
  --filter @moviemaker/playground exec playwright test --headed --workers=2 --project chromium
  --project platform --project media`). The counts to compare with are the State's, at
  `168b1a3`; 2 phone cases are skipped on every ordinary run. Known load flakes, re-run (the
  file alone) with both runs reported and nothing loosened: Phase 3 G65 (Chrome's aborted first
  navigation), `preview-clock.spec.ts` :673 (Q5.74 (a)), T91's edit window (*K* K50). Seen once in
  5.4.1 and not on that list: `playback-controller.spec.ts` :561 (its result, §9). Outside the gate there is
  `pnpm measure:export`, the memory run. Export
  smoke tests have no command yet; 5.4.2 adds it.
- **Do next:**
  1. **Before work moves to another machine,** the State's uncommitted files must be committed and `main` pushed, both only on
     the user's word: a clone or pull there gets nothing after `a4586eb` until then. The push also runs CI on 5.4.1's code for
     the first time; a red run stops for the user. Notes in `C:/tmp` and the agents' repository memory do not travel with Git.
  2. **On the other machine,** check that `git --no-pager log` contains `168b1a3` and that the plan of 5.4.2 is there; then
     `pnpm install`, and Playwright's Chromium and Google Chrome (AGENTS.md, *Environment*), which C2 and V need.
  3. **The Coder does C1** of the [plan of 5.4.2](phase-5-stage-5.4.2-plan.md) §4: the project `'sync'` and the reading, with
     Node tests, only the files of its row, one local commit. Then C2, R, V, and P, one after another.

  After 5.4.2 the Planner plans 5.4.3, which settles the numbers of NS3. When stage 5.4 is Complete, Phase 5 is.
  Beside it, Phase 6 stage 6.1 may start (*K*, K34): its own handoff says what it needs first
  ([Phase 6](phase-6-desktop-shell.md) §7). Both stages may change `eslint.config.js`, `tools/lint/`, and the root
  `package.json`: one stage at a time there. For the Designer, not blocking: note 7 of the dialogs wireframe (stage 5.3's
  *Result*). Phase 7 continues alongside, as its handoff says.
- **Starting prompt** for the Orchestrator in a new chat, to go on with stage 5.4 (*the only one; brought up to date
  2026-12-31 when the plan of 5.4.2 was accepted*):

```text
You are the Orchestrator for MovieMaker. Repository C:\git\easy-movie-maker (Git Bash:
cd /c/git/easy-movie-maker; always git --no-pager). This chat has no memory of earlier ones;
the documents are the record.

1. Read, in this order:
   - AGENTS.md, only if it is not in your context already.
   - docs/design/phase-5-playback-and-export.md: section 7 (the live handoff: State, the traps,
     the lessons, the gate, Do next); then in section 3, stage 5.4's text.
   - docs/design/phase-5-stage-5.4.md, the sub-stages and their status; then
     docs/design/phase-5-stage-5.4.2-plan.md, whole: the accepted plan to carry out; then
     section 9 of docs/design/phase-5-stage-5.4.1-plan.md, the result of the last one.
   - docs/design/phase-5-stage-5.3.md, the Result. The plans of finished stages, the answered
     questions, and the old log are in files of their own (section 3): open one only when
     something names it, by heading or by question number.

2. State (2026-12-31). Phases 0 to 4 are Complete. In Phase 5, stages 5.1, 5.2, and 5.3 are
   Complete; CI is green on c68083f (my report). Stage 5.4 (export presets and smoke tests) is
   in progress: 5.4.1 is Complete. I accepted the plan of 5.4.2 and answered Q5.145 (a),
   Q5.146 (b), and Q5.147 (a); P0 is done, C1 is next, and no code of 5.4.2 exists. 5.4.3 is
   accepted and has no plan. No question is open; the next free number is Q5.148.
   When this was written, HEAD was 168b1a3, 9 commits ahead of origin/main (a4586eb), with 12
   documents uncommitted (section 7 lists them). If 168b1a3 or the plan of 5.4.2 is missing
   here, the work did not reach this machine: stop and tell me.
   The gate of record is on 168b1a3: its counts are in section 7.
   Work may have gone on since. Assume nothing: have the Scout check git log, git status,
   origin/main, and section 6's last lines, and tell me what you find.

3. First task: if the documents are still uncommitted or the commits not pushed, ask me about
   both. Then the Coder does C1 of the plan of 5.4.2, and after it C2, R, V, and P, one after
   another, each with exactly the files of its row.
   Phase 6 stage 6.1 may also start; ask me before running it beside 5.4.

4. Standing rules for the whole run:
   - Never push without my explicit instruction; each push is then the Coder's explicit step.
   - Commit only when I say so or the accepted plan does: one local commit per session.
   - Stop and ask me on: any interface change beyond the accepted plan; any edit to
     eslint.config.js, tools/, a package.json, a tsconfig, pnpm-lock.yaml, a Playwright
     configuration, CI, or a vite.config.ts that the accepted plan does not approve; any loosened
     assertion or changed threshold or tolerance; a red CI run.
   - A failure under load is re-run, the file alone, and both runs are reported. Known load
     flakes: Chrome's aborted first navigation (Phase 3 G65), preview-clock.spec.ts :673 (the
     clock rate) with its cascade, and the edit window of playback-controller.spec.ts's T91.
   - Small steps: one session at a time, one local commit each.
     A docs-only run beside a Coder that uses a browser runs no command.
   - Runs are cut off after about 10 minutes, and then end without a report. Give each a limited
     budget in its brief, and have it commit a finished part early. After a run without a report
     the Scout checks git status, git log, the step's
     files, and the notes in C:/tmp, and a finisher does what is missing.
   - Use the Scout for facts about the repository. You edit nothing yourself; each document
     goes to its owner.
   - Long gates run as background scripts that write to C:/tmp (create it if it is missing) with
     a .done marker; wait sleep 45 at most between reads.
   - Report a gate only with the commands that ran and what they printed.
   - At most two remediation rounds on one change; then ask me.

5. Phase 7 continues alongside, as its own handoff says (docs/design/phase-7-platform-prototypes.md).
   Nothing in it blocks stage 5.4.
```
