# Phase 5 — Playback and Export

**Status:** Not started · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 5.1 | Store and document lifecycle | Not started |
| 5.2 | Playback controller | Not started |
| 5.3 | Export controller | Not started |
| 5.4 | Export presets and smoke tests | Not started |

## 3. Stages

### 5.1 Store and document lifecycle

- **Outcome:** a framework-agnostic store holding the current revision, history, transient gesture
  revisions, selection, notices, and diagnostics, with React hooks for the apps. A document
  controller for new, open, save, save as, autosave to a recovery copy, and restore on startup,
  using `ProjectFiles` and `AppPaths` (architecture §6, §14.1).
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
  - *Added 2026-12-16 ([Phase 4](phase-4-audio.md) stage 4.3, Implemented):* the app creates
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
| Q5.1 | Approve Zustand and Immer (both MIT)? | Yes. | 5.1 |
| Q5.2 | Which export presets does the skeleton offer? | One: 1080p at 30 fps, MP4, H.264 and AAC. Add 720p if the capability profile rejects 1080p on a target. | 5.4 |
| Q5.3 | Autosave interval? | Every 60 seconds while there are unsaved changes, plus after compound commands. | 5.1 |
| Q5.4 | Where does the export smoke test run before Electron exists? | In the playground with Playwright. Phase 6 moves it to Electron, which is the target named in architecture §14.2. | 5.4 |
| Q5.5 | Which packages may `app-state` import? | Resolved 2026-11-26 ([Phase 0 Q0.11](phase-0-workspace-scaffold.md#5-open-questions)): `core`, `engine` (root and catalog), `audio`, `media`, and the `platform` root; never `@moviemaker/platform/browser` or `fonts`. | 5.1 |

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

## 7. Handoff

*(Rewritten 2026-12-18, when the Phase 4 document was archived: this section is now the live
handoff, written so that a new chat with no memory can start from it. The Phase 2, 3, and 4
handoffs, all archived, keep their history.)*

- **State (2026-12-18).** Phases 0 to 4 Complete; Phase 4 closed on 2026-12-18 on the user's
  report that CI's run of the pushed head `5abf084` was green (no run id given). After it,
  `f489d80` (the closing's documents) was committed locally, and the documents of Phase 4's
  archive (this rewrite among them) are to be committed by the user; neither was pushed when
  this was written. **Check `git --no-pager log --oneline -5`, `git --no-pager status
  --short`, and `origin/main` first.** No stage of this phase has started; `app-state` holds
  only `PACKAGE_NAME`. Phase 7 stage 7.1 passed on Windows (2026-11-26), as stage 5.3 needs.
- **Read first:** [AGENTS.md](../../AGENTS.md); this section and stage 5.1's text (§3);
  architecture §5.3 and §6 (project files, commands, history), §8 (the engine, §8.2's drawing
  rule), §10 (prepared audio, the mixer, the preview clock, the preview host), §11 (export),
  §12 (jobs and caches), §13 (platform adapters, Electron security, Android), and §14 (the UI
  and the tests), as the stage needs them;
  [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md),
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md), and
  [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md). For the style of a
  stage plan, read [Phase 4](phase-4-audio.md) stage 4.3's or 4.4's *Plan* (archived).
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
    5.1); `@moviemaker/platform/testing` (test-only fakes and contract suites).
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
    autosave interval; blocks 5.1), Q5.2 and Q5.4 (block 5.4). The next free number is Q5.6.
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
- **The gate** (AGENTS.md *Definition of done*; from the repository root after `pnpm
  install`): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (9 278 tests in
  115 files at `561aafa`), and, when a browser implementation, `media`, the renderer, the
  mixer, or export changes, `pnpm test:golden` (Playwright's Chromium and Google Chrome both
  needed; 289 tests listed, 90 + 22 + 177, 287 passed and 2 skipped phone cases; about 4 to 5
  minutes headless) plus a headed run (`pnpm --filter @moviemaker/playground exec playwright
  test --headed --workers=2 --project chromium --project platform --project media`). Export
  smoke tests have no command yet; stage 5.4 adds it.
- **Do next (2026-12-18):** the Planner writes stage 5.1's file-level plan, raising every
  question to the user with a recommendation; no code before the answers. Answer Q5.2 and
  Q5.4 before 5.4. Phase 7 continues alongside (its handoff): the 7.5 offset on Android, 7.10,
  7.2 and 7.4 on other phones, 7.1 on macOS and Linux; 7.9 and 7.11 with their Phase 8
  tracks.
- **Starting prompt** for the Orchestrator in a new chat (*written 2026-12-18 at Phase 4's
  archive; the only one; also in `C:/tmp/phase5-start-prompt.md`*):

```text
You are the Orchestrator for MovieMaker. Repository C:\git\easy-movie-maker (Git Bash:
cd /c/git/easy-movie-maker; always git --no-pager). This chat has no memory of earlier ones;
the documents are the record.

1. Read, in this order: AGENTS.md (all of it, above all Current phase, Conventions, What to
   ask before doing, Definition of done, and Environment); then
   docs/design/phase-5-playback-and-export.md section 7 (Handoff: what Phases 1 to 4 give
   Phase 5, the decisions already made, the carried criteria, the traps, the gate) and the
   text of its stage 5.1 (outcome and every exit criterion); then, as stage 5.1 needs them,
   docs/moviemaker-architecture.md sections 5.3 and 6 (project files, commands, history),
   8 (the engine), 10 (audio), 12 (jobs and caches), 13 (platform), and 14 (UI and tests).

2. State as of Phase 4's closing (2026-12-18): Phases 0 to 4 are Complete. Stage 4.4, and
   Phase 4 with it, closed on 2026-12-18 on my report that CI's run of the pushed head
   5abf084 was green (no run id). After that, f489d80 (the closing's documents) and the
   commit of Phase 4's archive were made locally; they stay unpushed until I push them.
   Check git log, git status, and origin/main first, and tell me what you find; assume
   nothing. No stage of Phase 5 has started.

3. First task: ask the Planner for the file-level plan of Phase 5 stage 5.1 (store and
   document lifecycle), written into the Phase 5 document in the style of the Phase 4 stage
   plans (docs/design/phase-4-audio.md, stage 4.3 or 4.4, Plan): a summary; the public
   interface with exact TypeScript signatures, for my acceptance; rules with tags; tests;
   lint and registration; sessions (C1 and on, R, P), each with its files, its checks, and
   what it needs; shared files; the exit criteria the plan adds; edge cases and known
   limits; what is not in the stage. It is grounded in the code at HEAD and in documentation
   checked now, and says what could not be checked. Every item of AGENTS.md "What to ask
   before doing" that the plan touches (a third-party dependency, such as Zustand and Immer
   or React in app-state; a project file schema change, such as where a browser asset
   location goes; a platform adapter interface; an Electron IPC channel; a lint table,
   manifest, tsconfig, or lockfile change, such as the playground declaring app-state; a new
   architectural pattern; anything against an active ADR), and every behaviour choice (the
   autosave interval; the stage's carried G-items), goes to me as an open question in
   Phase 5 section 5, numbered from the next free number (Q5.6 when this was written; check
   the table), each with options and a recommendation. The Planner decides none of them.
   Then STOP and report to me with the plan's summary and the questions. No session starts
   before I accept the plan and answer.

4. Standing rules for the whole run:
   - Never push. Commit locally only when I or an accepted plan say so.
   - No code before I accept a plan.
   - Stop and report to me before going on if anything changes beyond an accepted plan's
     public interface; if anyone edits eslint.config.js, tools/, a package.json, a tsconfig,
     pnpm-lock.yaml, a Playwright configuration, CI (.github/workflows), or a vite.config.ts
     beyond what I approved; if any assertion is loosened or any threshold or tolerance
     changed; or if I report a red CI run.
   - A failure under machine load is re-run, and both runs are reported; nothing is
     loosened to make it pass.
   - Long agent runs sometimes end without a report. Then check the repository state (git
     status, git log, the files the step names, the notes and logs in C:/tmp) and re-run a
     finisher for what is missing, instead of assuming nothing happened.
   - Keep Coder and Reviewer work in small steps, each committed separately, and have them
     write notes to C:/tmp as they go, so a lost report can be recovered.
   - Use the Scout for facts about the repository. You, the Orchestrator, never implement:
     you do not edit code or documents; each document goes to its owner.
   - Run long gates (the full gate, pnpm test:golden) as background scripts that write their
     output to files in C:/tmp and a .done marker when they finish; read those files rather
     than polling with sleep.
   - Report a gate only with the commands that ran and what they printed.

5. Alongside Phase 5, Phase 7 continues as its handoff says: the 7.5 A/V offset on Android
   (an external recording or a native audio probe), 7.10, 7.2 and 7.4 on other phones when
   available, and 7.1 on macOS and Linux when a machine or CI runner exists; 7.9 and 7.11
   wait for their Phase 8 tracks. None of them blocks stage 5.1; stage 5.3 needs 7.1 passed
   on Windows, which it has.
```
