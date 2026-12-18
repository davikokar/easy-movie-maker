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
    Q4.26 (a)), given `{ context, host }` when there is audio and nothing for a plan without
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
    the gesture itself. *Proposed by the Planner, not decided (the user's to place; Phase 4
    stage 4.4 *Plan* *L* and *M*):* this stage checks by hand whether the context and the
    feeding worker keep running in a hidden tab or window, since its controller decides what
    playback does when the app is hidden, and the crossfade between two videos is heard by
    hand in its playback (stage 4.3's step 7, not reported from U2). *(2026-12-18, Phase 4's
    closing: stage 4.4 and Phase 4 Complete on the user's report of CI's green run of the
    pushed head; the three criteria above stand as placed; the two proposals still await the
    user, [Phase 4](phase-4-audio.md) §7, *Not placed*.)*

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

## 7. Handoff

- **Read first:** architecture §6, §10.3, §11, §14.1, ADR-0002, ADR-0008, and
  [Phase 4](phase-4-audio.md) §7 (what Phase 4 gives, what it carries, and the starting prompt
  for this phase's first plan).
- **Do next (2026-12-18):** Phases 2 to 4 are Complete, so this phase may start. The Planner
  writes the file-level plan of stage 5.1, putting Q5.1 and Q5.3 and every other question it
  needs to the user with a recommendation (Q5.5 is resolved); no code before the answers.
  Answer Q5.2 and Q5.4 before 5.4. Confirm Phase 7 stage 7.1 has passed before 5.3.
