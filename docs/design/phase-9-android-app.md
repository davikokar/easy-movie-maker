# Phase 9 — Android App

**Status:** Not started · Leads to the Android app · [Roadmap](roadmap.md)

## 1. Goal and scope

Create `apps/mobile`: the Capacitor project, the Kotlin plugins that implement the platform
adapters, and the mobile React UI from the [mobile wireframes](../mockups/mobile.html).

**In scope:** the Android path chosen by the decision gate (Phase 7 stage 7.12), which passed on
2026-11-26: the shared TypeScript engine runs in the WebView. This document's stages 9.2–9.4 stand as
written. If testing on a mid-range phone later shows the gate was too optimistic, they are replanned
around a Kotlin engine (architecture §13.3) through a new ADR.

**Out of scope:** iOS (architecture §13.4), and native background export.

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 9.1 | Capacitor shell and capability check | Not started |
| 9.2 | Media storage and serving | Not started |
| 9.3 | Export, capture, and remaining adapters | Not started |
| 9.4 | Mobile UI | Not started |
| 9.5 | Lifecycle and device testing | Not started |

## 3. Stages

### 9.1 Capacitor shell and capability check

- **Outcome:** a Capacitor app hosting the mobile React app. At startup it checks WebCodecs decode
  and encode, `OffscreenCanvas` WebGL2, and H.264 encoding, and asks the user to update the WebView
  when they fail (architecture §13.3, §13.5). Minimum Android 10 (API 29).
- **Owner:** Coder.
- **Depends on:** Phase 7 stage 7.12.
- **Exit criteria:** the check passes on the device matrix and fails clearly on a WebView without
  WebCodecs.
- *Added 2026-12-06 ([Phase 3](phase-3-media-and-platform.md) stage 3.1 G9, Q3.14):* the mobile
  app's source does not import `@moviemaker/platform/testing`. Lint lets apps import every entry
  point, so the review of each change to `apps/mobile` checks it.
- *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G43, confirmed by the
  user):* the profile composed at start-up may hold `unknown` answers from checks that timed out;
  the WebView check asks `probeMediaCapabilities` again for what is still unknown before it
  tells the user to update the WebView.

### 9.2 Media storage and serving

- **Outcome:** Kotlin plugins for asset picking (Photo Picker and the Storage Access Framework),
  import into the app media folder named by fingerprint, range-capable media serving, storage
  usage, and clean-up of unreferenced media
  ([ADR-0005](../adrs/0005-fingerprint-asset-references-and-android-media-folder.md)).
- **Owner:** Coder.
- **Depends on:** 9.1.
- **Exit criteria:** a project keeps working after its source files are deleted from the gallery;
  the same media imported by two projects is stored once.
- *Added 2026-12-03 ([Phase 3](phase-3-media-and-platform.md) stage 3.1):* `AssetPicker` copies a
  file into the app media folder before its fingerprint is known, so the copy is renamed to its
  fingerprint once `media` has computed it (ADR-0005); this stage's plan says how a crash between
  the copy and the rename is cleaned up.

### 9.3 Export, capture, and remaining adapters

- **Outcome:** the export sink to MediaStore over the binary channel proven by prototype 7.3
  (`addWebMessageListener` ArrayBuffer messages of about 1 MiB with an acknowledgement window, native
  writes on a background thread; not Capacitor plugin calls, which reached only 11 MB/s), MediaCodec
  AAC fallback, keep-awake, HEIC through `ImageDecoder`, camera and narration capture, project files
  in app storage, and `.mmpack` import and export through the Storage Access Framework
  (architecture §13.1).
- **Owner:** Coder.
- **Depends on:** 9.2.
- **Exit criteria:** every Android permission is approved (AGENTS.md); a 10-minute export completes
  with flat memory on the mid-range device.
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3, built, not yet
    Complete, *J*):* the `KeepAwake` lock is checked as really granted on a device during an
    export (Q5.114). The export's page writes one block of about 1 MiB at a time and waits for
    the answer; this stage's plan sets that beside the channel's own acknowledgement window.

### 9.4 Mobile UI

- **Outcome:** the **Projects screen**, **Editor screen**, **Trim screen**, **Audio screen**, and
  sheets, using `app-state` and `ui-kit` (UI vocabulary, Android section).
- **Owner:** Designer and Coder.
- **Depends on:** 9.1; the feature tracks of Phase 8 the release includes.
- **Exit criteria:** every Phase 8 capability in release scope is reachable on the phone; touch
  gestures are one undo step each.
  - *Added 2026-12-01 ([Phase 2](phase-2-engine.md) Q2.16, G10):* the mobile app's engine worker
    file starts the engine without `allowFrameCapture` and `allowContextLossSimulation`, the
    playground's development switches, and a test fails if either is passed. If an earlier stage
    (such as 9.1) writes the worker file first, the test moves to that stage.
  - *Added 2026-12-24 ([Phase 5](phase-5-playback-and-export.md) stage 5.2, *I* and *J*):* the
    app makes one playback controller per session (I34). This stage's plan says whether anything
    in its UI can call `play()` while the app is hidden (I4), and what the user sees of a refused
    `play()`, a silent run, the `playback` and `engine` diagnostics, and the plan's own
    diagnostics (Q5.45 (a)).
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3, built, not yet
    Complete, *J*):* the export entries of [Phase 6](phase-6-desktop-shell.md) stage 6.3 hold for
    the phone's screens too: one export controller per session and its order of disposal,
    playback paused at the start, and what the user sees of problems, failures, diagnostics, and
    a cancel that came too late.

### 9.5 Lifecycle and device testing

- **Outcome:** export pauses when the app is backgrounded and resumes without corrupting output; a
  partial file left by a killed export is deleted on next start with an offer to restart; device
  tests across vendors and WebView versions (architecture §13.3, §14.2).
- **Owner:** Coder; verification phase owns the device gate.
- **Depends on:** 9.3, 9.4.
- **Exit criteria:** A/V sync within the criterion confirmed in prototype 7.5 on every matrix device;
  every result names the device run that produced it. *(Added 2026-12-02, Phase 2 Q2.21, its gap
  G16:)* if Phase 2 stage 2.5's second GPU was not the Phase 7 phone, the playground's
  `presets.spec.ts` and `transitions.spec.ts` run on the phone's WebView and the result is
  recorded with its renderer string. *(Added 2026-12-02, Phase 2 Q2.27; does not apply since
  2026-12-03, when stage 2.5 calibrated on an NVIDIA desktop GPU, Q2.29:)* if Phase 2 stage 2.5
  closed with its golden-frame tolerance marked provisional (no second GPU), the same run on the
  phone also covers `golden.spec.ts`, its statistics recalibrate the threshold and the maximum
  share by stage 2.5's rule (CAL2, with the Intel GPU's statistics), and the numbers are recorded
  as final with the phone's renderer string; if they change, the golden-frame constants change in
  the same change and the references do not. The G16 run needs a way to run the playground's
  specs on the phone, which Playwright's desktop runner does not give; this stage's plan provides
  it. *(Added 2026-12-03, Phase 2 Q2.30, its gap G23:)* unless an earlier change to the
  playground's fixtures has done it, the `oversize` fixture's strip gains vertical edges (stripes
  across it) so that a sideways one-pixel shift fails, with its new reference made on
  SwiftShader by the update command and the harness spec's sideways shifts switched on for it.
  *(Added 2026-12-08, Phase 3 Q3.24, its gap G24:)* Phase 3 stage 3.3's decode benchmark
  (`pnpm benchmark:media`, headed) runs again on the NVIDIA desktop GPU and with the phone video
  (`MOVIEMAKER_PHONE_VIDEO` set), and each result is recorded with its renderer string beside the
  Intel table (Phase 3 stage 3.3 *Result*, BM4). The decoder and cache values and the window clamp
  (at most 5 cached frames per decoder) were fixed for Windows on Intel on 2026-12-08 (Phase 3
  Q3.23); a run whose healthy edge differs from the Intel one changes the constants or the clamp
  only as a new question for the user.
  *(Added 2026-12-08, Phase 3 Q3.25 and Q3.26, its gaps G27, G29, G32, and G36:)* memory is
  measured on the matrix devices, each result naming its device run: the frame cache, whose
  64 MiB byte budget is a soft cap with a floor of three frames a decoder slot (about 71 MiB in
  all at 4K and 285 MiB at 8K, estimated; G36), playing 1080p and 4K video; and photo decoding,
  which takes no slot and may hold the encoded file and a full-size decode, up to about 400 MB
  for a 100-megapixel photo, twice in a transition between two photos (G27), where one photo
  decode at a time is considered. Phase 3 stage 3.3's decode spec's orientation cases (photos
  with EXIF orientations 1 to 8, and the PNG with `eXIf`) run in the Android WebView (G32). A
  request that hangs on a device until the pool's 10 s timeout reopens G29 (a prefetch has no
  timeout of its own). A different budget, photo cap, or decode policy is a new question for the
  user.
  *(Added 2026-12-08, Phase 3 Q3.28, stage 3.5's provisional numbers:)* on the matrix devices,
  the job worker's own decoder beside the preview's two (three at once) is measured while the
  preview plays, and whether the job worker gets no decoder then; the thumbnail cache's 512 MiB
  budget, its sides 96, 192, and 384, the scheduler's concurrency 2, and the probe and thumbnail
  timeouts (30 s, 15 s) are checked, with the time the cache takes to open when full (stage 3.5
  G57, confirmed by the user on 2026-12-09). A different number is a new question for the user.
  *(Added 2026-12-09, [Phase 4](phase-4-audio.md) Q4.7 and stage 4.1's plan:)* on the matrix
  devices, the prepared-audio cache's 2 GiB budget (about 90 minutes of prepared audio), the
  audio preparation timeout (10 minutes), and the resampler's speed (stage 4.1 measures it in
  Node on the development machine, target at least 20 times real time) are measured, each result
  naming its device run. A different number is a new question for the user.
  *(Added 2026-12-09, [Phase 4](phase-4-audio.md) stage 4.1, Implemented:)* the 2 GiB budget and
  the 10-minute timeout are provisional (`MEDIA_JOB_DEFAULTS`); on the development machine
  (Node, stage 4.1 RS8) the resampler ran stereo 44.1 to 48 kHz at 42 to 61 times real time and
  stereo 192 to 48 kHz at 17 to 22 times, about 2.5 times 44.1 kHz's cost (its kernel has
  `ceil(rate / 1 000)` taps above 64 kHz, Phase 4 Q4.12), so the devices measure a 192 kHz file
  too, and a long file above 64 kHz against the timeout (stage 4.1 G5, its placement here
  confirmed by the user on 2026-12-09). Phone recordings, with
  a declared delay (an edit list) and without, are prepared and their onset measured, as
  stage 4.1's AT0 did for the fixtures: an undeclared delay longer than a video frame (33 ms)
  reopens Phase 4 Q4.11, answered (A) (only frames before timestamp 0 dropped), with its
  option (B).
  *(Added 2026-12-15, [Phase 4](phase-4-audio.md) stage 4.3 G1, a known limit by the user's
  choice (c):)* on the matrix devices, while a preview plays, the preview host's feeder is
  measured on the `MessagePort` transport (the WebView has no `SharedArrayBuffer`): its worst
  timer gap, read, and fill against the ring's lowest level after priming (on the development
  machine, under CPU load, at most 125 ms against at least 700 ms), and the frames missing,
  each result naming its device run. Missing frames, or a stall longer than the ring's margin,
  reopen Phase 4's G1; a different read-ahead or priming is a new question for the user.
  *(Corrected 2026-12-16, Phase 4 stage 4.3's step P: G1 was reopened on 2026-12-15 and fixed
  by session C9, so the margin to measure against is the priming, the whole read-ahead (48 000
  frames, 1 s, at the default) written before the processor starts; the 700 ms above was the
  level after the first refill, and before C9 the smallest margin was 200 ms. G1 closes on CI's
  green run of the pushed head; the device runs here can reopen it.)* *(2026-12-16, Phase 4
  stage 4.3's closing: G1 closed on CI's green run of the pushed head `779f143`; the device
  runs here can reopen it.)* *(Added 2026-12-16, the
  same step:)* the silence of a seek, one priming of the whole read-ahead (on the development
  machine two fills of 24 000 frames, inferred at a few milliseconds each and up to about
  120 ms under load), is measured on the devices with the port transport, from `seek` to the
  first mixed quantum, each result naming its device run; a silence the user finds too long is
  a new question (a smaller read-ahead or priming).
  *(Added 2026-12-18, [Phase 4](phase-4-audio.md) stage 4.4, Implemented, not Complete:)* the
  preview clock (`audio`'s `createPreviewClock`, architecture §10.3) runs on the matrix
  devices, each result naming its device run: the sync test pattern's offset **measured by
  camera** (Phase 4 stage 4.4 MS4's method, as Phase 7 Q7.6 suggested), since the user's
  waiver of that measurement (2026-12-18) covers only the Windows development machine; the
  output latency the WebView reports and whether its `contextTime` includes it, as Chrome's
  does on Windows (Phase 4 CK3; if not, Phase 4 Q4.28 returns to the user); the click to the
  clock running, against its 2 s hold limit (a page's first start held 1.23 to 1.25 s in
  Chrome on Windows; a fall to `'system'` on a first start is a finding for the user, Phase 4
  G12, placed here by the user on 2026-12-17); and an output device change during playback.
  *Placed by the user on 2026-12-18 (as the Planner proposed; [Phase 4](phase-4-audio.md) §7,
  *Placed*):* **wired and Bluetooth headphones** are checked here (prototype 7.5's criterion
  names speakers and wired headphones), and **the port transport is heard by hand** here,
  since the WebView has only it and Phase 4 did not hear it on Windows (a known limit there;
  Phase 4 stage 4.3's step 6).
  *(Added 2026-12-23, [Phase 5](phase-5-playback-and-export.md) stage 5.2 K50:)* check on the devices whether the processor's jump-anchor pairs (about one per 8 s in Chrome on Windows, Phase 5 stage 5.2 K50) also occur there and whether they are audible.
  *(Added 2026-12-24, [Phase 5](phase-5-playback-and-export.md) stage 5.2, Complete:)* on the
  matrix devices, each result naming its device run: **the play gesture** in the WebView (Q5.32
  (a), moved here by stage 5.2's *H* item 1): the first tap on play creates and resumes the
  `AudioContext` inside the tap (AU1) and sound is heard (a first start that falls to
  `'system'` is the G12 finding above); **the
  app in the background** during playback (Q5.42 (a), I30): whether `visibilitychange` reaches
  the controller so that it pauses, that it does not resume by itself on return, and what the
  context and the feeding worker do meanwhile (the hidden pause was checked by hand in Chrome
  on Windows only, and what the context and the worker did there was not recorded); **a context
  suspended or `interrupted` during a run**, such as by a call or another app taking the audio
  focus: the controller pauses and the next tap on play resumes the sound (CL6, Q5.62 (b); so
  far checked in Node only); the picture leading the sound by the output latency for about the
  first 0.5 s of a new context (I27); and whether an output device change or a slow priming
  leaves the run on the `'system'` clock (I26, I28). A `KeepAwake` hold during preview (I32,
  Q5.28 (b)) and media keys or lock-screen controls (stage 5.2 *J*) are added here only if the
  user wants them.
  *(Added 2026-12-29, [Phase 5](phase-5-playback-and-export.md) stage 5.3, built, not yet
  Complete, *J*:)* **on the devices and on a desktop computer** (NS24), each result naming its
  run: an export of about an hour and one above 4 GiB, with very large photos, its memory measured
  on the graphics card too (KL13; stage 5.3's rule can miss a leak of up to about 8 MB a minute,
  J12, and its last reading can fall after memory is freed, J11, a known limit, Q5.134 (a)); five video decoders
  at once with the preview, on a computer other than the development machine (KL15); a sound that
  needs more than the 10 minutes of preparation, and opening it afterwards, which has no limit
  (KL12); the 60 s watchdog on slow machines and after a sleep (KL7), with the bitrate and key
  frames on phones (NS3); and a lost graphics context, an encoder that broke, or a sound encoder
  taken back, each of which ends the export today (KL2), where waiting for the context and going
  on (Q5.99 (b)) is decided. **On the devices:** the lock lost or refused while the app is hidden
  (KL6). A different number is a new question for the user.

## 4. Decisions already taken

- Capacitor with the system WebView, Kotlin plugins for native features (ADR-0001).
- Imported media is copied into the app media folder (ADR-0005).
- Export runs in the foreground (architecture §13.3).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q9.1 | The outcome of the Android decision gate. | Resolved 2026-11-26: passed; the shared engine runs in the WebView (Phase 7 stage 7.12). | 9.1 |
| Q9.2 | Which Capacitor plugins come from the community, and which are written in-house? | In-house for media serving, import, and export sink, which are core to the app; community plugins only after a licence check. | 9.2 |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-12-01 | Stage 9.4 gains an exit criterion from Phase 2 Q2.16 (G10): the app's engine worker leaves out the playground's development switches. |
| 2026-12-02 | Stage 9.5 gains an exit criterion from Phase 2 Q2.21 (G16): the preset and transition browser specs run on the phone if Phase 2 stage 2.5's second GPU was not the phone. |
| 2026-12-02 | Stage 9.5's G16 criterion extended from Phase 2 Q2.27: if stage 2.5 closed with provisional golden-frame numbers, the phone run also recalibrates them. Both runs need an on-phone way to run the specs, which this stage plans. |
| 2026-12-03 | Stage 9.5's Q2.27 clause marked as not applying: Phase 2 stage 2.5 calibrated on an NVIDIA desktop GPU (Phase 2 Q2.29), so its numbers are not provisional. The G16 run of the preset and transition specs on the phone stays, since the second GPU was not the phone. |
| 2026-12-03 | Stage 9.5 gains an exit criterion from Phase 2 Q2.30 (G23): `oversize`'s strip gets stripes and a new reference so that a sideways shift fails, unless an earlier change to the playground's fixtures did it. |
| 2026-12-03 | Stage 9.2 notes, from Phase 3 stage 3.1, that a picked file is copied before its fingerprint is known and renamed afterwards. |
| 2026-12-06 | Stage 9.1 gains an exit criterion from Phase 3 Q3.14 (G9): the mobile app's source does not import the platform test fakes, checked by review. |
| 2026-12-08 | Stage 9.5 gains an exit criterion from Phase 3 Q3.24 (G24): the decode benchmark runs on the NVIDIA desktop and with the phone video, its numbers having been fixed for Windows on Intel. |
| 2026-12-08 | Stage 9.5 gains an exit criterion from Phase 3 Q3.25 and Q3.26 (G27, G29, G32, G36): frame cache and photo decode memory measured on the devices, the photo orientation cases run in the WebView, and a hang reopens G29. |
| 2026-12-08 | Stage 9.5 gains an exit criterion from Phase 3 Q3.28 (stage 3.5's provisional numbers): three decoders at once with the job worker's, the thumbnail cache's budget and sides, the scheduler's concurrency, and the job timeouts measured on the devices. |
| 2026-12-09 | Phase 3 Complete; the user confirmed its gaps' placements: stage 9.1 gains G43 (the WebView check asks again what is unknown), and stage 9.5's G57 (the cache's opening time when full) is confirmed. |
| 2026-12-09 | Stage 9.5 gains an exit criterion from Phase 4 Q4.7 and stage 4.1's plan: the prepared-audio cache's budget, the preparation timeout, and the resampler's speed measured on the devices. |
| 2026-12-09 | Phase 4 stage 4.1 Implemented: stage 9.5 gains RS8's development-machine figures (192 kHz about 2.5 times 44.1 kHz's cost), a 192 kHz file and a long file above 64 kHz against the 10-minute timeout (Phase 4 G5), and phone recordings with a declared or undeclared delay as Phase 4 Q4.11's revisit. |
| 2026-12-09 | The user confirmed Phase 4 stage 4.1 G5's placement in stage 9.5 (a long file above 64 kHz against the timeout); the criterion already carries it. |
| 2026-12-15 | Stage 9.5 gains an exit criterion from Phase 4 stage 4.3's G1 (a known limit by the user's choice (c)): the preview host's feeder margin and missing frames measured on the devices over the `MessagePort` transport. |
| 2026-12-16 | Phase 4 stage 4.3 Implemented: stage 9.5's G1 criterion corrected (G1 reopened and fixed by C9; the margin is the priming of the whole read-ahead, 1 s, not the 700 ms level) and extended: a seek's silence (one priming) measured on the devices over the port transport. |
| 2026-12-16 | Phase 4 stage 4.3 Complete: stage 9.5's G1 note records G1 closed on CI's green run of `779f143`; the device runs can reopen it. |
| 2026-12-18 | Phase 4 stage 4.4 Implemented: stage 9.5 gains the preview clock's device runs (the sync pattern's offset by camera, the user's waiver covering only the Windows development machine; the WebView's latency inside `contextTime`; the click to the clock running, Phase 4 G12; an output device change). Wired and Bluetooth headphones and the port transport heard by hand are proposed here for the user, not decided. |
| 2026-12-18 | Phase 4's placements decided by the user, as proposed: wired and Bluetooth headphones checked and the port transport heard by hand in stage 9.5 (its note reworded from "proposed" to decided); the user's camera waiver covers the Windows development machine (Chrome and Electron) only, so the devices are still measured by camera. |
| 2026-12-24 | Phase 5 stage 5.2 Complete; what it moved or left here is added: stage 9.4 (one controller, `play()` while hidden, what the user sees of refusals and diagnostics) and stage 9.5 (the play gesture in the WebView, Q5.32 (a); the app in the background, Q5.42 (a); a context suspended during a run, Q5.62 (b); the first 0.5 s of a context; a fall to the `'system'` clock). |
| 2026-12-29 | Phase 5 stage 5.3 (built, not yet Complete): what it leaves here is added to stage 9.3 (the granted lock, one block at a time), 9.4 (as stage 6.3, for the phone), and 9.5 (KL2, KL6, KL7, KL12, KL13, KL15, and NS3; the long exports on the devices **and on a desktop computer**, NS24). |

## 7. Handoff

- **Read first:** architecture §13.1, §13.3, §13.5, ADR-0001, ADR-0005, the Phase 7 results, the
  mobile wireframes.
- **Do next:** Phase 9 can start once the walking skeleton is done and the feature tracks in release
  scope are chosen. Plan stage 9.1 first. Settle the Gradle and JDK toolchain (the probe app needed
  Gradle 9.4.1 on JDK 25), and decide how to handle the A/V latency gap found in prototype 7.5.
