---
description: "Testing conventions for the app-state package: store, document, session, playback controller, and export controller in Node."
applyTo: "packages/app-state/**/*.test.ts, apps/playground/src/app-session.test.ts, apps/playground/src/playback-*.test.ts, apps/playground/src/export-*.test.ts, apps/playground/src/sync-play.test.ts"
---

# Test conventions: app-state

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## app-state tests

Established by the tests of `packages/app-state/src/` in `store/`, `document/`, and `session/`
(Phase 5 stage 5.1). They run in Node with Vitest, in `pnpm test`. Architecture §6 and §14.1
describe what they check.

- **No DOM global.** `app-state` runs on the page and in Node alike; a session test replaces
  `window`, `document`, `Worker`, `navigator`, and `performance` with getters that record reads
  and asserts none happened.
- **The platform is `platform`'s fakes.** `ProjectFiles`, `AppPaths`, and `MediaAccess` come from
  `createFakePlatform` in `@moviemaker/platform/testing`, the only test-only entry point the
  package may import (*Layout and commands*). A test that needs a failure wraps the fake: the
  recovery tests' `spyOnAppPaths` records every writer and injects one fault at a time (a
  failed `create`, `list`, `delete`, or `close`, a throw on write, a `close` held until the
  test releases it, or a failure or hang for one store name), each taken once, and lists the
  writers left neither closed nor aborted.
- **The job worker is plain data.** A local fake `JobWorker` records the messages posted to it
  and emits `message`, `error`, and `messageerror` events the test writes, so the real
  `createMediaJobClient` inside the session's media jobs is driven message by message, restarts
  included; no worker thread runs.
- **Time is injected.** Autosave and the session take their clock and timers through
  `SessionTimers`; a local fake advances them by hand (`advance(ms)`), with
  `AUTOSAVE_INTERVAL_MS` and `AUTOSAVE_AFTER_ENTRY_MS` imported, never restated. Vitest's fake
  timers are used only for the session's default timers (`Date.now`, `setTimeout`, and
  `clearTimeout` when none are given).
- **The store is checked against `core`'s history alone.** Seeded walks of commands, undo,
  redo, and gestures run on the store and on `core`'s functions side by side, and after each step
  the store's history must be the same, by identity; the selectors are checked against `core`'s
  own functions the same way.
- **Imports.** `app-state` has one `index`, its root, which `index.test.ts` checks name by name;
  every other test imports from the module that defines the name (`../store/state`,
  `./autosave`, `./media-jobs`), as *Unit test style* allows for names no folder `index`
  re-exports. `prepared-audio-compat.test.ts` checks by types only (*Media tests*, *The
  prepared-audio tests*).
- **Rule tags** of the plan (`ST2`, `AS7`, `RO1`) name the rule in a test's title or its
  `describe`, as *Unit test style* says; they are not written in source comments.

## app-state playback tests

Established by the tests of `packages/app-state/src/playback/` (Phase 5 stage 5.2). They run in
Node with Vitest, in `pnpm test`, and follow *app-state tests*; architecture §8.2, §10.3, and
§14.1 describe what they check. The playback controller in Chrome is
`playback-controller.spec.ts` (*Playback tests in Chrome*).

- **The files.** `render-driver.test.ts` (one render in flight, the lead, late frames, latest
  wins), `plan-feed.test.ts` (one subscription, one compile per animation frame, transient
  revisions), `audio-preview.test.ts` (the host's creation, retries, recoveries, the silence
  reasons, and the gesture), and `controller.test.ts` (the controller whole, through
  `createPlaybackControllerWith`, over a real store and, for the feed path, a real session over
  `platform`'s fakes). In the playground, `src/playback-controller.test.ts` checks the wiring and
  `src/playback-projects.test.ts` the hook's projects and edits.
- **Fakes are local to each test file.** The engine port, the scheduler (its clock, animation
  frames, and timeouts, advanced by hand), the audio context, the feeding worker, and the preview
  host are faked in the file that uses them (`audio`'s real preview clock runs over them where a
  file needs it); no test helper is shared between
  files, and a test file imports nothing from another.
- **The seam is not in the root.** `createPlaybackControllerWith` (from `./controller`) takes
  the parts a test replaces; the root exports only `createPlaybackController` and its types and
  constants, and `index.test.ts` checks that neither the seam nor the factories of the three
  modules (`createRenderDriver`, `createRenderSender`, `createPlanFeed`, `createAudioPreview`)
  are exported.
- **Titles.** A `describe` carries the plan's rule tags (`TR2`, `AU5`, `DP2`); a test title says
  what holds, without the tags again and without the plan's T numbers. Rule tags are never
  written in source comments (stage 5.2's review, S1).
- **State-machine code is tested by attack, not only by cases** (stage 5.1's and 5.2's review
  lessons). Three checks are required of a change to the controller or a part of it:
  - **Fault injection.** A `dispose` inside every await of the controller and the audio
    preview (it must close what the await answers and start nothing after), and ports that
    throw (the engine port, the audio factories, the feeding worker), each answered as a
    refusal or a diagnostic, never an escaped throw.
  - **A seeded random walk.** Commands, audio events, edits, and disposes in a seeded order
    (a mulberry32 in the test, so a failing seed reproduces), with every invariant checked after
    every step, not only at the end: at most one render in flight, no request ID posted twice,
    only `plan` and `render` posted, `playing` only while the clock runs, the playhead within
    `[0, duration]`, at most one live host, no fake closed twice, the history changed by store
    commands alone, and nothing called or pending after `dispose`. The walk also asserts that it
    reached what it checks (renders, hosts, playing and ended steps, skipped frames).
  - **Hand mutations.** Each rule of the plan is broken by hand in the source, once, and a test
    must fail; the review lists the mutations and any that survived, which are fixed by a new
    test, not by loosening one.

## app-state export tests

Established by the tests of `packages/app-state/src/export/` (Phase 5 stage 5.3). They run in Node
with Vitest, in `pnpm test`, and follow *app-state tests* and the attack checks of *app-state playback
tests*. The export in Chrome is `export.spec.ts` (*Export tests in Chrome*).

- **The files.** `export-settings.test.ts` (size, frame and sample counts), `progress.test.ts` (the
  count, the throttle, the time left), `preparation.test.ts` (the asset check and the sounds),
  `encode-movie.test.ts` (the encode loop, with `audio`'s real feed and mixer where a case needs
  them), `export-worker.test.ts` (the worker's side of the protocol), `controller.test.ts` (the
  controller whole), and `export-presets.test.ts` (the list and which presets the device can make). In
  the playground, `src/export-controller.test.ts` checks the wiring and the order in which the page's
  parts end, `src/export-projects.test.ts` the hook's projects, and `src/export-presets.test.ts` the
  question asked again, the selection, and the wording of a missing encoder.
- **Presets are checked against `media`'s own list** (Phase 5 stage 5.4.1). Each preset must have exactly
  one matching video and one matching sound check in `CAPABILITY_CHECKS`, so a changed bitrate or codec
  changes both or fails. A case that needs several presets makes them up; the list is not extended for a
  test.
- **The seams are not in the root.** Tests use `createExportControllerWith` (`./controller`) and
  `startExportWorkerWith` (`./export-worker`). Fakes are local to each file: the file writer, the
  worker, the jobs, the encoders, and the timers, each answered by the test.
- **Every ending leaves nothing.** A case that ends a run checks its outcome and then
  `expectNothingLeft()` (`controller.test.ts`): each worker ended once, each probe answered or
  cancelled, each file closed or aborted, no sound or lock let go twice, and no timer pending.
- **Ports are attacked from inside.** A port may throw, reject, never answer, or call `cancel` or
  `dispose` before it returns, and a listener may call any command. Each has a case.
- **The random walk** (T81) is 40 seeds of 300 inputs, with the invariants checked after each input. It
  also asserts that it reached every status, failure code, and refusal it lists, so a new one is added
  to those lists.
- **Both sides joined.** `controller.test.ts` also runs the real worker side against the real
  controller over fake ports, so a change to the protocol is checked from both ends.
