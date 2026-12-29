# Phase 5 stage 5.2 — Playback controller

**Complete (2026-12-24).** Outcome, exit criteria, and *Result*. The plan is in
[phase-5-stage-5.2-plan.md](phase-5-stage-5.2-plan.md); parts named by a letter (*A* to *K*) are its parts. Sections
cited as §1 to §7 are those of [Phase 5](phase-5-playback-and-export.md).

## Outcome and exit criteria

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

## Result (2026-12-24; Complete)

*(**Complete on 2026-12-24**, on the user's words, verbatim: "ok I run the H2 and H* tests. They
are good. Ci is green." "H\*" is read as H3. CI's run has no id here; `origin/main` was
`8d4f76a`, whose two commits after `816f684` (`14b8559`, `8d4f76a`, both the user's) change
documents and agent files only, so the code CI ran is `816f684`'s. Written by P, step P1, on
2026-12-23, and closed on 2026-12-24: documents only, no build. Each session's own record stays
in its *F* row, *F*'s *Remediation*, and *K* K46 to K56; this part sums them up and replaces
none of them.)*

**Commits.** Seventeen, one local commit per session: C1 `47893da`, C2 `bfe8036`, C3
`622ccdf`, C4 `24a59ef`, C5 `bd307fb`, C6 `a8ed06e`, C7 `98fcbd5`, C8 `bb3cc5a`, C9 `38938cb`,
C10 `696da35`, C11 `654f71e`, C12 `9b6ec09`, C13 `21c3f8a`, remediation 1 `c7cd6e2`,
remediation 2 `24dc182`, remediation 3 `03f0c2c`, remediation 4 `816f684` (read with `git
--no-pager log --oneline 23b7c91..HEAD`; `git rev-list --count 23b7c91..816f684` prints 17).
The user had them pushed on 2026-12-23 with stage 5.1's closing record `23b7c91`: 18 commits,
`6f2873a..816f684`. The stage's records in this document were committed after it, by the user,
in `14b8559`. `git --no-pager diff --stat 23b7c91..816f684`: 39 files,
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
**read** as *H*'s proposals, accepted with the plan on 2026-12-22; **met by the user's words**,
the hand checks H2 and H3 (2026-12-24). Test names below are `describe` titles in the playback test files
or spec cases (T numbers from *D*).

| Criterion (§3, stage 5.2) | Verdict | Evidence |
|---|---|---|
| *Outcome:* play, pause, seek, scrub, latest-request-wins | met | `controller.test.ts` "transport: play (TR1)" to "seek while running (TR6)", "scrubbing: begin (SB1)" to "a scrub ended for it (SB5)"; Chrome T90, T92, T97 |
| *Outcome:* recompiles on every revision, transient ones included | read (*H* item 6, Q5.38 (b)): the latest revision, at most once per frame; met | `plan-feed.test.ts` RV1 to RV4 |
| *Outcome:* drives the engine and the mixer from the preview clock | met | `audio-preview.test.ts` "the clock follows the audio with a host (CL1)"; `controller.test.ts` CL2, CL3, CL5; T90 |
| Rapid scrubbing renders only the latest time, no backlog | met | `controller.test.ts` "scrubbing: a burst (RQ1, RQ2, RQ3, SB2)"; `render-driver.test.ts` "latest wins while paused or scrubbing (RQ2, RQ3)"; Chrome T96 ("200 scrub steps under a 100 ms render delay post at most two renders, never two in flight") |
| Editing while playing updates the picture and sound without stopping | met; the sound by the user's words (H3, 2026-12-24) | `controller.test.ts` "edits while playing (ED1, ED4)", ED2, ED3; Chrome T91; H3 step (5) |
| *(2026-12-09, Phase 3 G46)* frame requests in flight bounded | narrowed (*H* item 4): the bound met; its effect on Phase 3 G28 follows from it, watched by no test | `render-driver.test.ts` "the render driver (DR1, DR2; RQ1, RQ4, RQ6)", "one render in flight under a seeded walk"; T96 |
| *(2026-12-10, MX7)* one plan object per revision to the mixer's side | met | `plan-feed.test.ts` "one plan object, once (RV3)"; T91 (one `plan` per edit) |
| *(2026-12-16, PR4)* `setPlan` once per revision | read (*H* item 6); met | RV3 as above |
| *(2026-12-16)* when a scrub seeks the audio | read (*H* item 9, Q5.36 (a)): at the scrub's end only; met | "scrubbing: steps are picture only (SB2)", "end (SB4)"; T92 (30 steps add no anchor, the end one `'start'` anchor) |
| *(2026-12-16, PL2)* an edit's gap of up to one fill; a volume or a fade loses nothing | met as a known limit (*I* I8); H3 good by the user's words (2026-12-24), whether a gap was heard not stated | ED2's `describe`; T91; H3 step (5) |
| *(2026-12-18)* the clock is `createPreviewClock`, given audio or not | read (*H* item 5, Q5.46 (a)): `'audio'` once a context exists, `'system'` only without a host; met | CL1, CL4 in `audio-preview.test.ts`; `preview-clock.spec.ts`'s system-mode case over a controller without `audio` ports |
| *(2026-12-18)* the controller replaces *Play in sync* (`sync-play.ts`, `sync-check.ts`) | narrowed (*H* item 7): the driver and `sync-check.ts` gone, `sync-play.ts` keeps the flash log and the render delay, the stepper renamed; met | P's search (H-10); `frame-stepper.ts`; T87, T88 |
| *(2026-12-18, DR and LF)* one render in flight at the display instant, never a time not later than the last, late past 45 ms dropped | read (*H* item 12): "dropped" as counted late and not shown again; met | `render-driver.test.ts` (27 copied, assertions unchanged); `preview-clock.spec.ts` over the controller (17) |
| *(2026-12-18)* `host.seek(mixFrameAt(from))`, `play` when paused, `clock.start`; the clock stopped with the host (G9) | met | "transport: a run's order (TR3)", "pause (TR4)"; `audio-preview.test.ts` "stopping a run pauses the host and stops the clock together" |
| *(2026-12-18, G16)* "not running after resume" retried, with a test | narrowed to Node (*H* item 3, Q5.33 (a)); met in Node only | `audio-preview.test.ts` "play answers unsupported, the preview retries (AU5)" and its two companions; no Chrome case (a slow resume cannot be provoked) |
| *(2026-12-18, G14)* the "playing" signal is the clock running | met | "the clock: playing is the clock running (CL2)", "the reading of a state change (CL2)"; T90's `stateLog()` check |
| *(2026-12-18, R's DR4 note)* the play after the click's awaits checked in Electron's renderer and Android's WebView | **moved** (*H* item 1, Q5.32 (a)) to [Phase 6](phase-6-desktop-shell.md) stage 6.4 and [Phase 9](phase-9-android-app.md) stage 9.5; the gesture kept here by AU1, met in Chrome | "the gesture (AU1)"; T90's click |
| *(2026-12-18, placed)* a hidden tab checked by hand | narrowed (*H* item 2, Q5.42 (a)): Chrome on Windows only; met: the wiring by tests, the hand check by the user's words (H2, 2026-12-24) | "visibility (VS1, VS2)"; T99 ("a hidden document pauses the movie and its host (the wiring only …)"); H2 |
| *(2026-12-18, placed)* the crossfade between two videos heard | met by the user's words (H3, 2026-12-24; the material added, *H* item 10: C9's fixture, C11's `crossfade` project; sound-only difference, Q5.64 (a)) | H3 |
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
| H-18 the hand checks | met by the user's words (2026-12-24), without the per-step answers, the pasted `stats()`, Chrome's version, or the output device its procedures ask for | "ok I run the H2 and H* tests. They are good." |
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

**H2 and H3: both good (2026-12-24), from the user's words alone:** "ok I run the H2 and H*
tests. They are good." "H\*" is read as H3. The user gave no answer per step, no `stats()`
output, no Chrome version, and no output device, so none is recorded: what a hidden tab does to
the context and the feeding worker (H2, for Phase 9 stage 9.5, Q5.42 (a)) and whether a gap was
heard at the transition edit (H3, step (6)) stay unknown. The procedures are *F*'s H2 and H3
rows.

**CI: green (2026-12-24), the user's report**, "Ci is green", no run id.

**P's other documents** (checked 2026-12-24 by search, at `8d4f76a`). Done on 2026-12-23 by
other Planner runs: the architecture (the listener contract in §14.1), the glossary (*Playback
controller*), and the test instructions. Done on 2026-12-24 by a run beside this one:
`AGENTS.md`, the roadmap, and specification §1, which stated neither Q5.40's end nor Q5.42's
hidden pause and now restates the two accepted answers, on the user's "I 'd go with your
recommendation". Added later on 2026-12-24: [Phase 6](phase-6-desktop-shell.md) stages 6.1, 6.3
(the listener contract's revisit), and 6.4 (the gesture check in Electron's renderer), and
[Phase 9](phase-9-android-app.md) stages 9.4 and 9.5 (the gesture check in the WebView, and the
hidden behaviour that H2 left unrecorded). Nothing of P is left.
