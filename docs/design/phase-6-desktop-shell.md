# Phase 6 — Desktop Shell

**Status:** Not started · Completes the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Create `apps/desktop`: the Electron main process, preload, and React renderer, with the desktop
adapter implementations and the minimum desktop UI for the skeleton. When this phase is complete,
the walking skeleton (architecture §16) is done.

**In scope:** Electron security (architecture §13.2), the desktop adapters the skeleton uses, the
skeleton UI drawn from the [wireframes](../mockups/index.html), export smoke tests in Electron, and
the walking-skeleton acceptance run.

**Out of scope:** the FFmpeg sidecar, installers and signing (Phases 8 and 10), and UI for features
not in the skeleton.

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 6.1 | Electron app and security baseline | Not started |
| 6.2 | Desktop adapters | Not started |
| 6.3 | Skeleton UI | Not started |
| 6.4 | Export smoke tests and skeleton acceptance | Not started |

## 3. Stages

### 6.1 Electron app and security baseline

- **Outcome:** main, preload, and renderer processes with `contextIsolation` and `sandbox` on,
  `nodeIntegration` off, a strict Content Security Policy, and no remote content. The renderer is
  cross-origin isolated so the audio ring buffer can use `SharedArrayBuffer`. The engine, mixer, and
  job workers run as in the playground.
- **Owner:** Coder.
- **Exit criteria:**
  - A test asserts the `webPreferences` and CSP; navigation to any remote URL is blocked.
  - The renderer has no access to Node APIs.
  - The playground's fixture project plays in the Electron renderer.
  - `apps/desktop` is registered in `vitest.config.ts`, the root `tsconfig.json`, and the `apps`
    list in `eslint.config.js` with the third-party specifiers each of its file groups may import
    (test instructions), and its React files and `*.test.tsx` tests
    typecheck. Phase 0 set no `jsx` option.
  - *Added 2026-12-01 (Phase 2 Q2.16, G10):* the desktop app's engine worker file starts the
    engine without `allowFrameCapture` and `allowContextLossSimulation`, the playground's
    development switches, and a test fails if either is passed. If the worker file is first
    written in another stage, the test moves with it.
  - *Added 2026-12-06 ([Phase 3](phase-3-media-and-platform.md) stage 3.1 G9, Q3.14):* the
    desktop app's source does not import `@moviemaker/platform/testing`. Lint lets apps import
    every entry point, so the review of each change to `apps/desktop` checks it.
  - *Noted 2026-12-16 ([Phase 4](phase-4-audio.md) stage 4.3, Implemented):* the renderer's
    protocol handler sends COOP `same-origin` and COEP `require-corp` on every response, the
    workers' and the worklet module's included, as the playground's `vite.config.ts` does, so
    the preview host chooses its shared transport; without them it falls back to the port
    transport, which works but posts a message per block on the audio thread. The worklet
    module is bundled, so it satisfies the strict CSP (unbundled, `core`'s root would load its
    project-file module and Zod in the worklet; Phase 4 stage 4.3 *N*). The app creates the
    host as Phase 5 stage 5.1 says.
  - *Added 2026-12-24 ([Phase 5](phase-5-playback-and-export.md) stage 5.2, *I* and *J*):* the
    app runs one window (Q5.22 (a): two would share one recovery copy, and I34); this stage
    says what Electron's background throttling does to the preview host's feed poll in a hidden
    window (I31, harmless in Chrome), and what the user sees when the engine cannot start
    (`webgl2-unavailable`), since playback then plays the sound with no picture and does not
    pause (I18).
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3,
    *J*):* the one window also answers its KL1: two exports at once, where the later
    file replaces an earlier one of the same name.

### 6.2 Desktop adapters

- **Outcome:** the Electron implementations of `ProjectFiles` (native dialogs, `fs`), `AssetPicker`,
  `MediaAccess` (a `media://` protocol with range support), `ExportSink` (a write stream in main via
  IPC), `KeepAwake` (`powerSaveBlocker`), and `AppPaths` (`app.getPath`). The preload exposes a typed
  `contextBridge` API (architecture §13.1, §13.2).
- **Owner:** Coder.
- **Depends on:** 6.1, Phase 3 stage 3.1.
- **Exit criteria:**
  - Every IPC channel is approved by the user (AGENTS.md) and validates its arguments. Tests send
    malformed arguments and expect rejection.
  - `media://` serves only allowlisted paths. Tests for path traversal, unlisted files, and
    encoded separators expect refusal.
  - Range requests on `media://` return correct partial content.
  - *Added 2026-11-27 from Phase 1 stage 1.2:* asset locations read from a project file are
    untrusted input (architecture §6.1). They reach `media://` only through the same allowlist and
    path checks as any other path, and the tests include a project file whose locations hold a
    traversal and encoded separators. How far an opened project's locations are trusted (architecture
    §13.2 lets the files open projects reference into the allowlist) is decided in this stage's
    plan.
  - *Added 2026-12-03 ([Phase 3](phase-3-media-and-platform.md) stage 3.1, approved signatures):*
    `AppPaths` gives stores of named files, not paths, so Q6.3's "app paths" channels are the store
    operations (create, write, close, abort, list, delete), and the `media://` allowlist includes
    the app's own data, cache, and recovery areas, whose locations `MediaAccess` must read. A
    worker has no preload bridge, so this stage gives the workers' `MediaAccess` (`fetch` of
    `media://`) and `AppPaths` (a `MessagePort` to the UI thread or the main process) a route of
    their own.
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3,
    *J*):* the `KeepAwake` lock is checked as really granted in Electron during an export
    (Q5.114), and an export runs on in a hidden and in a minimised window (KL6). An open save
    dialog holds up the export controller's `cancel()` and `dispose()` until the user answers it
    (KL11): this stage says whether it can be closed. The `ExportSink` handles characters Windows
    forbids in file names (KL16), and its dialog asks before replacing a file (Q5.101 (a)). This
    stage's plan says whether the sink can tell beforehand that the disk looks too small (KL9); a
    change to `ExportSink` is a question for the user.

### 6.3 Skeleton UI

- **Outcome:** the subset of the desktop wireframes the skeleton needs, using the names in the
  [UI vocabulary](../../.github/instructions/ui-vocabulary.instructions.md): the **Media library**,
  the **Storyboard view** with **Storyboard cards**, **Transition badges**, the **Insertion bar**, and
  the **Add media card**, the **Preview** and **Transport bar**, the **Properties panel** sections
  the skeleton uses (**Clip**, **Transition in**, **Pan & Zoom**), the **Toolbar** (Import, Undo,
  Redo, Export), the **Export dialog**, **Export progress dialog**, **Restore dialog**, and
  **Notice**. Where music and trims are edited depends on Q6.1.
- **Owner:** Designer for the selection of wireframe parts and the UI vocabulary; Coder for the
  implementation. Shared components go to `ui-kit`.
- **Depends on:** 6.2, Phase 5.
- **Exit criteria:**
  - Every skeleton command from Phase 1 stage 1.3 is reachable from the UI.
  - Drag to reorder and drag to trim are each one undo step.
  - Components carry their canonical names; the UI vocabulary records their symbols.
  - No wireframe open question is implemented past (UI vocabulary *Interaction language*).
  - *Added 2026-11-27 (Q6.6):* a project opened read-only can be played, sought, and exported; it
    shows a **Notice** naming the file's and the app's versions, saying that updating the app makes
    it editable and that the movie may differ from the newer app's; every command, Save, Save As,
    and autosave are disabled (specification §1).
  - *Added 2026-11-28 (Q6.7):* a photo clip added from the UI lasts 5 s and a transition applied
    from the UI lasts 1 s, or as long as the clip allows, both from `core`'s
    `DEFAULT_PHOTO_DURATION` and `DEFAULT_TRANSITION_DURATION` (Phase 1 stage 1.3, rules K2 and
    K7), not from constants of the app.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.5 G54, confirmed by the
    user):* `media`'s job scheduler has no aging, so a steady stream of `user` jobs starves
    `background` ones; this stage's plan, whose **Media library** and **Storyboard cards**
    submit many thumbnails, says which priorities they use and whether aging is needed, a change
    to `media` being a question for the user.
  - *Added 2026-12-24 ([Phase 5](phase-5-playback-and-export.md) stage 5.2, Q5.75 (a), *K*
    K56):* the UI's subscription hooks (over `useSyncExternalStore`) keep the listener contract:
    a listener of the playback controller or of the session store never calls a controller
    command synchronously from a notification; it defers (a microtask or the next frame). Once
    the hooks exist, the contract and its known limits (E1, E1b, E2, E2b, E3, E10, E11, E12,
    and the notes N3, N5, N6, N7, N9, and E5) are revisited, and the result is recorded here: the
    contract kept as it is, or a change to `app-state` put to the user.
  - *Added 2026-12-24 (Phase 5 stage 5.2, *I* and *J*):* the app makes one playback controller
    per session (I34), and this stage's plan says whether anything in its UI can call `play()`
    while the window is hidden (I4: it stays `starting`, its sound possibly playing). The
    **Preview** hides or empties its
    canvas when no document is open, as the engine keeps the last picture after Close (Q5.53
    (a)). The plan also says what the user sees of a refused `play()`, a silent run, the
    `playback` and `engine` diagnostics, and the plan's own diagnostics such as missing media
    (Q5.45 (a)), including a time that always fails to render while the sound plays on (I18) and
    an `engine:context-lost` still listed after `engine:context-restored` (I19).
  - *Added 2026-12-24 ([Phase 5](phase-5-playback-and-export.md) stage 5.1, *K* item 17, a known
    limit accepted by the user on 2026-12-22):* a recovery copy of a newer schema, restored
    read-only (Q5.25 (b)), is replaced with no prompt by New and an edit 5 s later, although
    losing the copy is meant to be the user's choice (Q5.23 (c)). This is revisited with the
    **Restore dialog**, and the result is recorded here: the limit kept, or a change put to the
    user.
  - *Noted 2026-12-24 (Phase 5 stage 5.2 I32):* preview holds no `KeepAwake`, so the screen may
    sleep during a long one; holding it is done only if the user wants it (Q5.28 (b)).
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3,
    *J*), how the app uses the export controller:* one per session, disposed before the
    playback controller and the session (XG6). Its listeners may call commands, unlike
    playback's. The app pauses playback when an export starts (Q5.104 (a)). Closing the window
    during an export asks first (KL8), then ends the three parts in XG6's order and waits for
    them (Q5.127).
  - *Added 2026-12-29 (Phase 5 stage 5.3, *J* and *Result*), what the user sees:* this stage's
    plan gives the wording of refusals, problems, failures, `export:*` diagnostics, and a cancel
    that came too late (Q5.103). It says how a picture that cannot be decoded is told before the
    export reaches it (KL3), what is shown when there are more than the 50 diagnostics the store
    keeps (KL19), and the disk warning (KL9, with stage 6.2). Text or a changed speed, if offered
    before it can be drawn or heard, says so (Q5.123). Two findings of the stage's review belong
    here: some gap diagnostics carry the asset, preset, or clip ID only in their key or message
    (J2; a new field is a question for the user), and after a third end of the graphics process
    the next export fails as `renderer-unavailable` (J13), so that message says what the user can
    do.
  - *Added 2026-12-29 (Phase 5 stage 5.3 NS6, NS7, K36, and K37), decided here with the Designer
    and the user:* whether the **Export dialog** shows the work still to do before Export is pressed and
    holds the place to save, whether the **Export progress dialog** shows a small picture of the
    current frame (it needs a new worker message), and whether the finished file or its folder
    can be opened.
  - *Added 2026-12-30 ([Phase 5](phase-5-stage-5.4.1-plan.md) stage 5.4.1), the presets in the **Export dialog**:* it
    lists every preset with `app-state`'s `exportPresetChoices`, disables an `unavailable` one, and words the
    reason from `track`. Each time it opens, and only if a preset needs an `unknown` answer, the app asks once more and
    hands the merged profile to `updateCapabilities` (Q5.139 (a)). Once the FFmpeg sidecar exists (ADR-0009, stage 8.12), a
    preset the browser cannot encode may still be exported, so the filter must then know of it.

### 6.4 Export smoke tests and skeleton acceptance

- **Outcome:** export smoke tests running in Electron with Playwright (architecture §14.2), and the
  acceptance run of the walking-skeleton milestone (see the [roadmap](roadmap.md) §4).
- **Owner:** Coder; verification phase owns the gate.
- **Depends on:** 6.3.
- **Exit criteria:**
  - On Windows: import photos, a video, and a song; reorder, trim, change a duration; add a
    crossfade and Zoom In — Center; play in sync; save, close, reopen; undo; export to MP4 with H.264
    and AAC; and the export matches the preview in content and timing.
  - The export smoke tests pass in Electron.
  - The architecture, AGENTS.md *Current phase*, and the roadmap reflect what landed.
  - *Noted 2026-12-18 ([Phase 4](phase-4-audio.md) stage 4.4, Implemented, not Complete):*
    "play in sync" was shown in Google Chrome 158 on the development laptop's speakers: the
    user saw the flash and heard the beep of the sync test pattern together, the page's own
    account put the flash 7.8 to 11.0 ms after the beep on average, and **the user waived the
    camera measurement** (architecture §15.1). Electron's renderer has its own audio output
    and autoplay rules, so this acceptance run records, in Electron on Windows, the click to
    the clock running (a page's first start held 1.23 to 1.25 s in Chrome, against the clock's
    2 s hold limit; Phase 4 G12) and whether the clock fell to `'system'`. *Placed by the user
    on 2026-12-18 (as the Planner proposed; [Phase 4](phase-4-audio.md) §7, *Placed*):* **the
    camera-measurement waiver also covers Electron on the Windows development machine** (the
    same Chromium audio path), so this run need not film the pattern (Phase 4 stage 4.4 MS4's
    method); it also
    checks, in Electron, an output device change with **wired and Bluetooth headphones** and
    **a minimised window** during playback (whether sound and picture continue and come back
    together), none of which Phase 4's U2 reported.
  - *Added 2026-12-24 ([Phase 5](phase-5-playback-and-export.md) stage 5.2, Q5.32 (a), moved
    here by its *H* item 1):* the play gesture is checked in Electron's renderer: the first click
    on play after start-up creates and resumes the `AudioContext` inside the click (AU1) and
    sound is heard; a first start past the clock's 2 s hold limit may fall to `'system'` by
    design (Q5.71 (a)) and is recorded. Stage 5.2 checked the gesture in Chrome only.
  - *Added 2026-12-24 (Phase 5 stage 5.2 I26 and I28):* the sync pattern runs again in
    Electron, watched and heard, not filmed (the waiver above). The run records whether an output
    device change or a slow priming leaves playback on the `'system'` clock.
  - *Noted 2026-12-24 (Phase 5 Q5.42 (a), specification §1):* playback now pauses when the app
    is hidden and does not resume by itself, so the minimised-window check above expects a pause,
    and sound and picture together at the next play. The hidden pause was checked by hand in
    Chrome on Windows only.
  - *Added 2026-12-29 ([Phase 5](phase-5-playback-and-export.md) stage 5.3,
    *J*):* exports with sound are tested on the Windows development machine only, since
    CI has no AAC encoder (KL18); this stage's plan says where the smoke tests with sound run.
    Stage 5.3 compared an exported file's colours loosely, within 16 (EC7), so "matches the
    preview in content" gets a measure of its own here.

## 4. Decisions already taken

- Electron, with the security rules in architecture §13.2 (ADR-0001).
- Desktop and mobile UIs are separate apps; shared components live in `ui-kit` (architecture §14.1).
- The skeleton is accepted on Windows, the development machine. macOS and Linux follow in Phase 10.
- **A read-only project** (a file saved by a newer app version, ADR-0010) can be played, sought,
  and exported; a **Notice** names the file's and the app's versions; every command, Save, Save
  As, and autosave are disabled. Approved by the user on 2026-11-27 with the Phase 1 freeze review
  (Phase 1 Q1.9, row 17), and stated in specification §1. `app-state` keeps the read-only flag
  with the document (Phase 5 stage 5.1), and `core`'s commands refuse such a project too (Phase 1
  stage 1.3, rule C2).
- **A new photo clip lasts 5 s and a new transition 1 s** (Q6.7, decided by the user on
  2026-11-28; specification §3 and §5.1). These are the user's values; they were not checked
  against classic Windows Movie Maker. `core` exports them as constants and its commands apply them
  when the UI gives no duration (Phase 1 stage 1.3, K2 and K7).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q6.1 | Where are video trims and the music clip edited in the skeleton? The wireframes put exact timing and all audio edits in the **Timeline view**. | Include a minimal Timeline view with the **Ruler**, **Pictures lane**, **Video audio lane**, and one **Music track lane**. The Designer confirms the subset. | 6.3 |
| Q6.2 | Approve Electron and electron-builder (both MIT)? Which Electron version? | Yes, the current stable release at the start of the phase. Check its OS minimums against architecture §13.5. | 6.1 |
| Q6.3 | Approve the IPC channel list? | Review it as one short change before 6.2: project file read and write, dialogs, export sink open, write, close, and abort, keep awake, and app paths. | 6.2 |
| Q6.4 | Are menus in the skeleton? | Only File (New, Open, Save, Save As, Export) and Edit (Undo, Redo), with their shortcuts. | 6.3 |
| Q6.5 | Zod, which `core` uses to validate project files (Phase 1 stage 1.2), probes `new Function` once at run time. Under the strict Content Security Policy of 6.1 the probe is caught, but the renderer reports it as a CSP violation. How is that handled? | Decide when 6.1's CSP test exists: either accept the one report, or switch Zod's code generation off at start-up (`jitless`), which needs a small `core` export or `zod` in the desktop app's allowlist. Never allow `unsafe-eval`. | 6.1 |
| Q6.6 | What can the user do with a project opened read-only? A file saved by a newer app version opens read-only ([ADR-0010](../adrs/0010-project-file-versioning-and-validation.md)): `core` returns the reason, and `serializeProject` refuses only a project whose `schemaVersion` is not the app's, so `app-state` must keep the project read-only itself. The project lacks the fields this app ignored, so its preview and export can differ from the newer app's. Part of the Phase 1 freeze review (Phase 1 Q1.9, row 17). | Play, seek, and export allowed; every command, Save, Save As, and autosave disabled; a **Notice** names the file's and the app's versions, says that updating the app makes it editable, and that the movie may differ from the newer app's. `app-state` keeps the read-only flag with the document and refuses commands and saves for it, with tests. If approved, specification §1 can say "It can still be played and exported." | Resolved 2026-11-27: approved as recommended with the Phase 1 freeze review (§4) |
| Q6.7 | What duration does a new photo clip get, and a new transition? The specification does not say; `core`'s commands take both from their caller (Phase 1 stage 1.3, rules K2 and K7). | A photo clip 5 s, a transition 1 s (the length specification §1.1's examples use). 5 s is believed to be classic Windows Movie Maker's default picture duration; not verified. Once decided, specification §3 states them (the user's document). | Resolved 2026-11-28: accepted (§4); the user's values, not verified against Windows Movie Maker; specification §3 and §5.1 state them, and `core` holds them as constants (Phase 1 stage 1.3) |

**Notes from Phase 1** (open there, in its §5; to settle before this phase shows load errors):

- Phase 1 U3: a missing field has no issue code of its own (`invalid-type`, or `invalid-value`); decide whether `core` adds one before the UI maps issue codes to text.
- Phase 1 U4: an `invalid-json` message holds the JavaScript engine's text, and messages and issue lists are unbounded; the UI shows its own text per code, shortens any message it shows, and caps the issues listed.

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-27 | Q6.5 opened from the Phase 1 stage 1.2 plan (Zod under the strict CSP). |
| 2026-11-27 | Q6.6 opened from Phase 1 stage 1.2 (what a read-only project allows; part of the Phase 1 freeze review), and stage 6.2 gains an exit criterion: locations read from a project file are untrusted. |
| 2026-11-27 | Q6.6 resolved as recommended with the Phase 1 freeze review (Phase 1 Q1.9); stage 6.3 gains its exit criterion and specification §1 states the behaviour. Q6.7 opened from the Phase 1 stage 1.3 plan (default durations). |
| 2026-11-27 | Notes on Phase 1 U3 and U4 (issue codes and messages of load errors) added under §5, from Phase 1 stage 1.2's closing check. |
| 2026-11-28 | Q6.7 resolved by the user as recommended (a new photo clip 5 s, a new transition 1 s; §4); stage 6.3 gains its exit criterion, specification §3 and §5.1 state the values, and Phase 1 stage 1.3 makes them `core` constants. Phase 1 U1 accepted (no change to the lenient read); U3 and U4 stay noted under §5. |
| 2026-12-01 | Stage 6.1 gains an exit criterion from [Phase 2](phase-2-engine.md) Q2.16 (G10): the app's engine worker leaves out the playground's development switches. Phase 2 had named 6.3 provisionally; 6.1 is where the engine worker first runs. |
| 2026-12-03 | Stage 6.2 notes, from Phase 3 stage 3.1's approved signatures, that Q6.3's "app paths" channels are `AppPaths`' store operations, that `media://` must serve the app's own areas, and that workers need their own route to `MediaAccess` and `AppPaths`. |
| 2026-12-06 | Stage 6.1 gains an exit criterion from Phase 3 Q3.14 (G9): the desktop app's source does not import the platform test fakes, checked by review. |
| 2026-12-09 | Stage 6.3 gains an exit criterion from Phase 3 stage 3.5's G54, confirmed by the user: the scheduler's lack of aging is revisited where the UI submits many thumbnails. |
| 2026-12-16 | Stage 6.1 notes, from Phase 4 stage 4.3 (Implemented), the isolation headers the renderer's protocol handler sends so the preview host uses its shared transport, and the bundled worklet module under the CSP. |
| 2026-12-18 | Stage 6.4 notes, from Phase 4 stage 4.4 (Implemented, not Complete), what "play in sync" showed in Chrome on the development machine (the camera measurement waived by the user) and what the Electron acceptance run records; whether the waiver covers Electron, and the headphone and minimised-window checks, are proposed for the user, not decided. |
| 2026-12-18 | Phase 4's placements decided by the user, as proposed: the camera-measurement waiver also covers Electron on the Windows development machine, and stage 6.4's acceptance run checks wired and Bluetooth headphones and a minimised window during playback (stage 6.4's note reworded from "proposed" to decided). |
| 2026-12-24 | Phase 5 stage 5.2 Complete; what it moved or left here is added: stage 6.1 (one window, background throttling, `webgl2-unavailable`), stage 6.3 (the listener contract's revisit, Q5.75 (a); one controller, the canvas after Close, what the user sees of refusals and diagnostics), and stage 6.4 (the play gesture, Q5.32 (a), and the sync pattern in Electron; a minimised window now expected to pause, Q5.42 (a)). |
| 2026-12-24 | Stage 6.3 gains an exit criterion from Phase 5 stage 5.1's *K* item 17, a known limit accepted by the user on 2026-12-22: a newer-schema recovery copy restored read-only and then replaced with no prompt is revisited with the **Restore dialog**. |
| 2026-12-29 | Phase 5 stage 5.3 (built, not yet Complete): what it leaves here is added to stage 6.1 (one window, KL1), 6.2 (the granted lock, hidden windows, the save dialog, file names, the disk), 6.3 (how the app uses the export controller, what the user sees, NS6 and NS7, and its review's J2 and J13), and 6.4 (exports with sound, a measure for colours). |
| 2026-12-29 | Phase 5 stage 5.3 Complete: stage 6.1 no longer waits for it (§7). |
| 2026-12-30 | Phase 5 stage 5.4.1 Complete: stage 6.3 gains how the **Export dialog** uses the export presets. |

## 7. Handoff

- **Read first:** architecture §13.1–§13.2, §14, ADR-0001, the UI vocabulary, the desktop
  wireframes.
- **How this phase is planned:** each stage is divided into sub-stages (6.1.1, 6.1.2, and so on), each with a small
  plan file of its own, at most 40 KB, and only the next one is planned in detail
  ([rules](../../.github/instructions/architecture-docs.instructions.md), *Sub-stages* and *Size limit*). This
  document holds no plan.
- **Do next:** stage 6.1 may start: Phase 5 stage 5.3, which it waited for, is Complete
  (2026-12-29). First the user answers Q6.2 (Electron) and accepts 6.1's list of sub-stages and the plan of 6.1.1; Q6.3 is answered
  before 6.2, Q6.1 and Q6.4 before 6.3 (Q6.5 is decided during 6.1; Q6.6 and Q6.7 are resolved).
  Beside Phase 5 stage 5.4, changes to the root `package.json`, `eslint.config.js`, and
  `tools/lint/` are made one stage at a time. The Designer decides how the read-only Notice fits the UI
  vocabulary's **Notice**, which today describes a transient message with Undo, before 6.3. Phase
  1 U3 and U4 (notes under §5) are settled before the UI shows load errors. Phase 1 U1 was
  accepted on 2026-11-28, so the lenient read stays as it is.
