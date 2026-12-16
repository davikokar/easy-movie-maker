# AGENTS.md

Entry point for every agent working in this repository. Read it before anything else.

> **Maintenance — owner: Planner. Mode: routed.**
> Update it when a project-wide fact, convention, or the definition of done changes. Other agents
> report drift here by section name rather than editing it.

## Project

**MovieMaker** (repository `easy-movie-maker`) is an offline photo-and-video montage editor for
desktop (Windows, macOS, Linux) and Android, in the spirit of the classic Windows Movie Maker. One
TypeScript engine is shared by a desktop UI (React + Electron) and a separate mobile UI (React +
Capacitor). It is a personal learning project that may become open source.

- What the product does: [functional specification](docs/moviemaker-functional-specification.md)
- How it is built: [architecture](docs/moviemaker-architecture.md)
- What words mean: [glossary](docs/moviemaker-glossary.md)
- What it looks like: [wireframes](docs/mockups/index.html)
- Why it is built this way: [ADRs](docs/adrs/README.md)

## Current phase

**Phase 3 (media and platform) complete (2026-12-09): `platform`'s six adapter interfaces, its
browser implementation, and its test fakes and contract suites, and `media`'s probe and `fp1`
fingerprint, frame source and decoder pool, capability checks, and job scheduler with the
thumbnail cache and the probe and thumbnail jobs, are in `packages/platform` and
`packages/media`, with the playground's engine and job workers and its composed capability
profile. Stage 3.5 closed on 2026-12-09 when the user answered Q3.30 to Q3.32 as recommended (the
flat cache names and the additions beyond its planned public shape ratified; no Playwright
configuration change now) and confirmed the placements of gaps G37 to G44, G46, G47, and G49 to
G66, each written into its closing stage; the Phase 3 document is archived (2026-12-09). The 26
commits `6ca3ea5` to `6f88f6e` were pushed on 2026-12-09; CI's run of `6f88f6e` failed two
`jobs.spec.ts` tests on Linux Chrome's software H.264 decode, fixed in `86c8980` (HEAD, pushed
with `7093e6b` on 2026-12-09), whose CI run the user reported green on 2026-12-09, closing
Phase 3 G47 and G66 in Phase 4 stage 4.1. Phase 2 (engine) complete (2026-12-03, archived): the engine
worker, the frame source interface, the WebGL2 renderer with the preset catalog, Pan & Zoom, and
transition compositing are in `packages/engine`, and the golden-frame harness, calibrated on an
Intel and an NVIDIA GPU to 2 per channel and 0.05 %, is in `apps/playground`. Phase 1 complete
(2026-11-30): timing, the project model and schema, project files, commands, history, and the
edit plan compiler are in `packages/core`; schema version 1 was approved and frozen by the user
on 2026-11-27 (Phase 1 Q1.9). **Phase 4 (audio) is in progress (since 2026-12-09):** Q4.1 to
Q4.3 and Q4.6 to Q4.24 answered as recommended; stage 4.1 (audio preparation) is **Complete
(2026-12-09)**: sessions C1 to C8 (`82241af` to `bd1d9f8`) and the documents pushed (`5860d30`,
`da78591`), and CI's run of `da78591` green, as the user reported; stage 4.2 (the shared mixer)
is **Complete (2026-12-10)**: sessions C1 to C6 (`861ba66` to `371ade5`) pushed with the
documents as `69b7b07`, CI's run of that head green, as the user reported, and the placements of
its gaps G3 to G8 confirmed by the user; stage 4.3 (the preview host) is **Implemented (2026-12-16), not
Complete**: session U done (the user listened by hand on the dev server, the shared transport:
heard as expected) and step P done (every exit criterion checked on disk at `322b47a`, the
listening one as far as this stage can; CI's run of the pushed head pending); G1's closing rule
(closed on CI's green run of the pushed head) and G3's placement (stage 4.4's plan) confirmed
by the user on 2026-12-16; next the user's commit of the documents, the push of the fourteen
commits, and CI's run of that head, as the user reports; then the Planner closes it. *(History:)*
In progress (2026-12-14, resumed after an interruption): Q4.20 to Q4.24 answered as recommended, its
plan accepted as written; sessions C1 to C8 committed locally on 2026-12-11, eleven commits
`642c4aa` to `588a3e0` not pushed (`origin/main` `69b7b07`), `d4a5ca6` and `d0afabc` among
them approved by the user; review R done on 2026-12-15 (no hard violation; two surviving
mutants); **G1** (the shared transport missed frames under machine load), a known limit by
the user's choice of 2026-12-15, **reopened** the same day when it recurred in R's fresh
clone, the user approving session **C9** (the feeder's priming raised from 9 600 frames to
the whole read-ahead; tests for the survivors; the thresholds unchanged); C9 committed as
`a23906a` (twelve local commits, not pushed), its gate passed; R2 done on 2026-12-15 (no
regression; G1's symptom absent in seven full runs, one under CPU burners, G1 watched in CI;
**G2**, a load-sensitive quanta comparison in `mix-preview.spec.ts`, and three surviving
mutants found); sessions **C10**, **C11**, and **C12** (tests only: the mutants killed or
judged equivalent, the comparison bracketed over increments, the tap's windows placed at a
whole-quanta gap) committed as `790cbee`, `c7e1b91`, and `322b47a` (HEAD; fourteen local
commits, not pushed), C12's gate passed; G2 resolved; **G3** (Chrome's context clock jumping
4 or 8 quanta at a context's start, so the processor's anchor lags the context time) allowed
for by the test, its anchor finding proposed for stage 4.4's plan; then session U, step P,
and the push were next.
Then stage 4.4; Phase 5 (playback and export) after
Phases 3 and 4; and the remaining Phase 7 items.**

The implementation plan is in the [roadmap](docs/design/roadmap.md), with one design document per
phase under `docs/design/`. The work is the **walking skeleton** (roadmap Phases 0–6, architecture
§16) and, alongside it, the **platform prototypes** that led to the Android decision gate (roadmap
Phase 7, architecture §15).

- **Phase 0** (workspace scaffold) is complete (2026-11-27): the pnpm workspace, the packages from
  architecture §4 and `apps/playground` with placeholder entry points, the enforced dependency
  rules, and the gate commands below. The user settled the dependency rules and approved
  `@types/node` and `@eslint/js` on 2026-11-26 (Phase 0 Q0.7 to Q0.13). The Reviewer ran
  `pnpm install` and every gate command, all passing, in a real clone of commit `29483d4`. On
  2026-11-27 the user resolved Phase 0 Q0.14 and Q0.16 and approved the agent-file correction in
  its Appendix A, which is applied. Q0.15's test landed in `tools/lint/` (`04c92c8`) the same
  day, and the Phase 0 document is archived.
- **Phase 1** (core model and edit plan) ran from 2026-11-27 to 2026-11-30 and is complete. Stage 1.1 is Complete
  (2026-11-27): the timing functions of architecture §5.1 and §7 are in
  `packages/core/src/timing/` and exported from `@moviemaker/core`. The user answered Q1.1 to Q1.6
  on 2026-11-27 as recommended: Zod is approved, schema version 1 holds the full model, and the CI
  workflow was added as a separate change (`86af847`). Stage 1.2's version policy
  is [ADR-0010](docs/adrs/0010-project-file-versioning-and-validation.md) (Q1.7, Q1.8): one
  integer `schemaVersion`, strict validation of editable files, newer files read-only and never
  written back. Its code is in `packages/core/src/model/` and `packages/core/src/project-file/`
  (`3f8ee52`, `682dc6b`), reviewed by attack, with its documents. The user approved the freeze
  review as written on 2026-11-27 (Phase 1 Q1.9): **schema version 1 and its fixtures are frozen
  as of 2026-11-27**, preset IDs are capped at 64 characters (`25ed1b5`), and a read-only project
  can be played and exported but not edited or saved (specification §1, Phase 6 Q6.6). Stage 1.2
  is Complete (2026-11-27): a Reviewer's independent check in a fresh clone of `2bdfa42` passed
  (install and all six gate commands, attacks, mutations), which also closed stage 1.1's caveat.
  An older app cannot open a file that uses a value a later version relaxed (Phase 1 U1, accepted
  by the user on 2026-11-28). On 2026-11-28 the user answered Phase 1 Q1.10, recorded in
  [ADR-0011](docs/adrs/0011-earlier-caption-or-narration-clip-gives-way.md) (the earlier caption
  or narration clip gives way), Q1.11 (transitions also shortened after adding, removing, or
  reordering clips), and Phase 6 Q6.7 (a new photo clip 5 s, a new transition 1 s). Stage 1.3 is
  Complete (2026-11-29): the eleven commands and the history with gestures are in
  `packages/core/src/commands/` and `packages/core/src/history/` (`4d38892`, review fixes
  `00b0ae3`), checked by the Reviewer in a fresh clone of `4d38892` and on disk by the Planner.
  Stage 1.4 is Complete (2026-11-30): the edit plan compiler (`createCompiler`, the plan types,
  `gainAt`) is in `packages/core/src/edit-plan/` (`3299cd7`, review fixes `394ae03`), checked by
  the Reviewer in a fresh clone of `3299cd7` with an independent oracle and mutations, and on
  disk by the Planner. On 2026-11-30 the user answered Phase 1 Q1.12 to Q1.15 as recommended:
  equal-power transition crossfade and linear fades (also Phase 4 Q4.4), provisional audio fade
  lengths Fast 0.5 s, Medium 1 s, Slow 2 s, embedded audio at any speed in the plan, and a
  fade-out past the end of the movie left where the clip ends. Phase 1 U3 and U4 wait for
  Phase 6, so the Phase 1 document is not archived yet.
- **Phase 2** (engine) ran from 2026-12-01 to 2026-12-03 and is complete: the user answered Q2.1 to Q2.5 and Q2.8 as
  recommended (React in the playground with four MIT packages; the skeleton's two presets; the
  golden-frame metric and references). Stage 2.1 (engine worker and render target) is Complete
  (2026-12-01): the worker, its message protocol, the WebGL2 backend, the target pool, and
  `renderFrame` drawing the project background are in `packages/engine/src/`, and the React
  playground renders through the worker. Its exit criteria were checked on disk by the Planner and
  its gate re-run by the Reviewer in a scratch export of the uncommitted tree. On 2026-12-01 the
  user answered Q2.11 (the second calibration GPU, named in stage 2.5) and Q2.12 (stage 2.1's gaps:
  G1 to G3 in stage 2.2, G4 in 2.5, G5 a known limit). The same day the user answered Q2.13 to
  Q2.15 as recommended: decoding applies a photo's EXIF orientation and a `Rotation` turns
  clockwise; `fit`'s bars are the project background colour (specification §1); stage 2.2 checks
  against computed pixels and 2.5 adds reference PNGs. Stage 2.2 (sources, orientation, and fit)
  is Complete (2026-12-01): the engine's frame source interface, the orientation and fit passes
  with pass-throughs for the later pipeline steps, the texture clamp, and capture are in
  `packages/engine/src/` (`81f250e`, review fix `5e50212`), and the playground draws its fixture pictures in code and
  checks them in `tests/golden/sources.spec.ts`. The Reviewer re-ran the gate in a fresh clone of
  `81f250e` and the Planner checked the exit criteria on disk. The user answered Q2.16 on
  2026-12-01 as recommended (G6 and G9 in stage 2.3, G7 and G12 in 2.5, G10 in Phase 6 stage 6.1
  and Phase 9 stage 9.4, G8 and G11 known limits). The user answered Q2.17 to Q2.19 on
  2026-12-02 as recommended: the catalog entry point exports metadata, `isKnownPreset`, and
  `resolvePanZoom`, with programs on the renderer side; the crossfade is a linear sRGB mix and
  Zoom In — Center a linear 1.25× zoom about the centre; Pan & Zoom is drawn in the fit step's
  one draw (architecture §4, §8.3, §8.4). Stage 2.3 (preset catalog and generic passes) is
  Complete (2026-12-02): the catalog entry point `@moviemaker/engine/catalog`, the crossfade and
  Zoom In — Center programs, the shader pass and program cache, Pan & Zoom in the fit draw, the
  first clip's crossfade, and the `preset-unavailable` and `preset-program-failed` diagnostics
  are in `packages/engine/src/` (`e9b70f6` to `53d6095`, review fixes `6c3ce69`), checked in
  `tests/golden/presets.spec.ts`. The Reviewer re-ran the gate in a fresh clone of `53d6095` and
  the Planner checked the exit criteria on disk. On 2026-12-02 the user answered Q2.20 (the catalog
  entry point re-exports `core`'s `PresetSlot`, `Rect`, and `MediaFit` as types) and Q2.21 (G13
  and G14 in stage 2.4, G15 a known limit, G16 in stage 2.5) as recommended. Stage 2.4
  (transition compositing) is Complete (2026-12-02): a transition between two clips draws the
  outgoing and incoming layers, each at its own timing, into targets of their own and crossfades
  them; the catalog entry point re-exports `core`'s `PresetSlot`, `Rect`, and `MediaFit` as types;
  and a loss during a compile or a render is answered as a loss (`36f6bbb` to `11de81e`), checked
  in `tests/golden/transitions.spec.ts`. The Reviewer re-ran the gate in a fresh clone of
  `11de81e` and the Planner checked the exit criteria on disk. `cb23cc1` changed the engine's
  `source/`, which the plan kept unchanged; the user ratified it on 2026-12-02 (Phase 2 Q2.22) and
  accepted Q2.23 and Q2.24 as recommended: a video layer that starts after `t` will draw its first
  frame, and stage 2.4's other gaps go into stage 2.5 or are known limits. Stage 2.5 (golden-frame
  harness) is In progress since 2026-12-02 with its file-level plan; its first sub-step is
  committed (`93e9233`). On 2026-12-02 the user answered Q2.25 to Q2.27 as recommended: the
  harness compares captured frames with its own per-channel comparator and an in-house PNG codec,
  and the playground's golden-frame tests are to be allowed `node:fs`, `node:path`, and
  `node:zlib` (no new dependency); the 76 reference PNGs are committed in plain Git, at most
  100 KB each and 3 MB in all, marked binary, without Git LFS; the user runs the second-GPU check
  as soon as the gate's commit exists, or else stage 2.5 closes with its numbers marked
  provisional and Phase 9 stage 9.5 recalibrates them. Stage 2.5's code landed on 2026-12-02
  (`93e9233` to `79f0c37`, and `a5e2ca2`, which keeps the `oversize` fixture's strip the same on
  every GPU): video layers limited to `[in, out)`, the golden-frame harness with its own comparator
  and PNG codec, `pnpm test:golden:update`, and 76 committed references. The Coder's gate and the
  Reviewer's in a fresh clone of `a5e2ca2` passed (4 759 tests; 82 browser tests, headless and
  headed on the Intel GPU, where no pixel differed from the references by more than 2); the
  review's remediation `3a2d909` brings the browser tests to 90. Known gaps
  G23 to G31 and Q2.28 to Q2.30 are recorded in its *Result*. On 2026-12-03 the user ran the
  second-GPU check (Q2.29) on an NVIDIA GeForce RTX 2060: 90 passed, and no pixel of the 76 cases
  differed from the references by more than 2, as on the Intel GPU. The plan's rule (CAL2) then
  gives the final tolerance, 2 per channel and 0.05 %; sub-step C7 set it in `golden.ts`
  (`f652672`), and the Reviewer's gate in a fresh clone of `54c8312` passed (4 759 tests; 90
  browser tests headless). Stage 2.5 and Phase 2 are Complete (2026-12-03); the Phase 2 handoff
  lists what Phases 3 to 5 rely on. On 2026-12-03 the user answered Q2.28 and Q2.30 as
  recommended: the golden-frame tests' lint group is `apps/playground/tests/golden/**` alone
  (`51c32a0`), and each remaining gap is recorded in the stage that closes it (Phase 2 handoff,
  *Carried*). The Phase 2 document is archived (2026-12-03).
- **Phase 3** (media and platform) ran from 2026-12-03 to 2026-12-09 and is complete; its
  document is archived (2026-12-09). The user answered Q3.3, Q3.4,
  and Q3.7 to Q3.9 as recommended that day: in-house fixture media in plain Git (at most 1 MB each
  and 5 MB in all), an in-house JPEG and PNG header reader for photos, Google Chrome through
  Playwright's `chrome` channel for the media specs only (installed locally and in CI), and a
  mirrored video imported without its flip. Stage 3.1 (adapter interfaces and browser
  implementation) is in progress since 2026-12-03: the user approved, as recommended, the six
  adapter interface signatures in its plan as written (Q3.2; frozen for the stage, so a later
  change to them is a new question), a test-only `@moviemaker/platform/testing` entry point
  (Q3.10), and a second Playwright project `platform` in `apps/playground/tests/platform/`, run
  by `pnpm test:golden` (Q3.11). Stage 3.1's code landed on 2026-12-03 (`34a16b3` to
  `268fd1a`): the six interfaces in `platform`'s root, the fakes and contract suites in
  `@moviemaker/platform/testing`, the browser implementation over OPFS and HTTP range requests,
  and the playground's platform check in the Playwright project `platform`. The Coder's gate and
  the Reviewer's in a fresh clone of `268fd1a` passed (5 988 tests; 107 browser tests). The
  review's remediation landed in two rounds on 2026-12-04 (`ac23b5e`, `5073a1d`): the Coder's
  gate and the Reviewer's in a fresh clone of `5073a1d` passed (6 027 tests; 108 browser tests,
  90 golden-frame and 18 platform). On 2026-12-06 the user answered Q3.12 to Q3.15 as
  recommended: the contract suites run against the real implementation in Chromium and the Node
  tests of the browser code cover the same rules by hand (Q3.12); `PlatformUsageErrorCode` is
  approved (Q3.13); the known gaps G1 to G12 close where its *Result* proposes (Q3.14); and an
  `abort` may lose to a `close` that has already begun replacing the name, the wording amended
  (Q3.15; the `writer.ts` comment in `7560be6`). **Stage 3.1 is Complete (2026-12-06).** Stage
  3.2 (probe and fingerprint) is in progress since 2026-12-06 with its file-level plan (sessions
  C1 to C6); C1 is committed (`7caea6e`) and C2 is under way. On 2026-12-06 the user answered
  Q3.16 to Q3.18 as recommended: Mediabunny's two type-only dependencies, `@types/dom-webcodecs`
  and `@types/dom-mediacapture-transform`, may be installed with it (the install stops if either
  is not MIT or has an install script); the playground may declare `mediabunny`, and
  `apps/playground/tests/media/` gets a lint group allowing `@playwright/test`, `node:fs`, and
  `node:path`, with no new entry point; and a Playwright project `media` on Google Chrome is part
  of stage 3.2 and runs with `pnpm test:golden`, so every machine that runs the gate needs
  Chrome. Stage 3.2's code landed on 2026-12-07 (`7caea6e` to `031f658`, review remediation
  `6b6e628`): `media`'s `probeAsset` (Mediabunny 1.66.5 for containers, an in-house JPEG and PNG
  header reader for photos) and the `fp1` fingerprint, fifteen fixture media made in house and
  committed as modules (sixteen since Phase 4 stage 4.3's C7), and the Playwright project `media` on Google Chrome. Phase 2 G8 is
  confirmed in Chrome: Mediabunny's rotation is clockwise, as `core`'s. The Coder's gate at
  `6b6e628` and the Reviewer's fresh-clone re-checks of `031f658` and `6b6e628` passed (7 115
  unit tests; 132 browser tests, 1 skipped: the phone case). On 2026-12-07 the user ran the
  phone check U on a portrait H.264 video from a Samsung Galaxy S21 FE 5G (Android 16) in Chrome
  158: it passed (rotation 90 probed; Chrome's frame matched the clockwise turn, difference 0),
  confirming G8 on a real recording. **Stage 3.2 is Complete (2026-12-07).** Its known gaps G13
  to G23 were placed by the user on 2026-12-07 (Q3.19), each in the stage that closes it. Stage
  3.3 (the frame source and the decoder pool) is in progress since 2026-12-07 with its plan;
  the user answered Q3.20 to Q3.22 on 2026-12-07 as recommended: a photo may be read whole for
  decoding, up to 64 MiB and 100 million pixels (architecture §9 amended); Play steps 33 333 µs
  per frame with no clock and no dropping; the decoder and cache numbers are fixed from a headed
  benchmark on Windows once the Planner has recorded it. *(2026-12-07: C1 to C8 committed,
  `e5b542c` to `a18140b`: the Mediabunny seam with G13's read cap, the frame selection, cache,
  and decoder pool, photo decoding, `createMediaFrameSource` in `media`'s root, the Chrome decode
  and playback specs, and the playground's Play button; the benchmark runs in its own
  configuration, `pnpm benchmark:media`, not in the gate. Its table is recorded in the Phase 3
document (BM4); C8's gate is pending. 2026-12-08: Q3.23 and Q3.24 answered as recommended: 2
decoders, window (2, 2), and 64 MiB are final for Windows on Intel, and C9, under way, clamps
the window to 5 cached frames per decoder; the NVIDIA and phone-video runs go to Phase 9 stage
9.5; C8's changes for the benchmark's configuration ratified.) 2026-12-08, later: C9 committed
(`add73e0`, `374e6d8`: the window clamp, at most 5 cached frames per decoder); the Reviewer's
fresh clone of `374e6d8` found 4K playback re-seeking every second frame under the 64 MiB
budget, fixed in `349ec81` (the budget a soft cap with a floor of three frames a slot); the
Coder's gate at `349ec81` (7 409 unit tests; 173 browser tests, 2 skipped) and the Reviewer's
fresh clone of it passed. Stage 3.3 was Implemented, awaiting Q3.25 (the soft cap) and a
headed run at `349ec81` or later; known gaps G27 to G36 and Q3.26 recorded.)* *(2026-12-08,
later: Q3.25 and Q3.26 answered as recommended, the soft cap kept and device memory measured in
Phase 9 stage 9.5, the photo cap a known limit carried as Phase 8 Q8.4; a headed run at
`349ec81` passed, 171 passed and 2 skipped. **Stage 3.3 is Complete (2026-12-08).** Stages 3.4
and 3.5 are next.)* *(2026-12-08, later: the user confirmed G27 to G36's placements; 20 commits
pushed, `d433620..5f07b41`, and every CI run green, closing G23 and Phase 2 G31. Stages 3.4 and
3.5 planned: 3.4 waits for Q3.27 (where the capability profile's parts and composite live) and
Q3.29 (its Complete); 3.5 is In progress, its platform half (G4, G1 with a Web Lock per staged
file, G11) free and its media half (scheduler, cache, probe and thumbnail jobs, G15) waiting
for Q3.28.)* *(2026-12-08, later: Q3.27 to Q3.29 answered as recommended: each package gathers
its own part of the capability profile and the playground composes them, with no shared type
below the app and no ADR; stage 3.5's media half approved as planned (architecture §12); the
decoder count goes to the frame source and the engine keeps its own texture limit. Stage 3.4 is
In progress, its C1 under way; stage 3.5's C4 to C8 are unblocked.)* *(2026-12-08, later:
stage 3.4's code landed, `aaa696f` (`media`'s `probeMediaCapabilities`, 14 WebCodecs checks,
`checkVideoDecode`), `b27cdb5` (`browserSupport` in `@moviemaker/platform/browser`), `7329c0e`
(the playground composes the profile, logs it once, passes its decoder count to the frame
source, and reports a refused video codec before decoding), `12f5ea9` (only definitive answers
cached), and `f6a130d` (`capabilities.spec.ts`, 18 tests); the gate and the Reviewer's fresh
clone passed (7 482 unit tests; 191 browser tests, 2 skipped). **Stage 3.4 is Complete
(2026-12-08).** Known gaps G37 to G48 recorded; no question open.)* *(2026-12-08, later: the
Coder's test-only follow-up `4d0c77d` pins `browserSupport`'s method checks and tests, through
`openMediaSource`, that the probe's decoder count reaches the frame source (G45 and G48
closed); `pnpm test` 7 544 tests in 90 files, the browser tests unchanged at 191.)*
*(2026-12-08, later: stage 3.5's code landed, `61276d9` to `d5b0aa1` (C1 to C8: the platform
test helpers exported once; a Web Lock per browser writer's staged file and
`sweepStagedFiles`; their checks in Chromium across two tabs and a worker; `media`'s job
scheduler, thumbnail cache, probe and thumbnail jobs, and job worker protocol; the playground's
job worker and `jobs.spec.ts`, 50 tests), with the review's remediation `1ed72ff` to `7f5c3c8`
(the cache's JPEG check, the client settling on worker death, a live-job limit, one outcome per
id, and a retried first navigation after Chrome launched under load aborted it). The Coder's
gate at `7f5c3c8` (98 files, 7 896 unit tests; 245 browser tests, 2 skipped; five headless runs
and one headed) and the Reviewer's fresh clone of it passed. **Stage 3.5 is Implemented,
awaiting Q3.30 and Q3.31**, both recommended ratify; Q3.32 recommended not now.)*
  *(2026-12-09: the user answered Q3.30 to Q3.32 as recommended and confirmed the placements of
  G37 to G44, G46, G47, and G49 to G66. Every exit criterion re-checked on disk at `6f88f6e`.
  **Stage 3.5 and Phase 3 are Complete (2026-12-09)**, and the Phase 3 document is archived; the
  26 commits `6ca3ea5` to `6f88f6e` were pushed the same day, and CI's run of `6f88f6e` (G47,
  G66) failed on Linux Chrome's software decode, fixed in `86c8980`; Phase 4 bullet.)*
- **Phase 4** (audio) is in progress since 2026-12-09. The user answered Q4.1 to Q4.3 and Q4.6
  to Q4.9 as recommended: an in-house windowed-sinc resampler and the audio preparation job in
  `media`, a third built-in job kind; prepared PCM (`pcm1`: a small header and interleaved
  32-bit floats) per whole track at speed 1 in `AppPaths.store('cache')` under `pcm1-`, with a
  budget of its own; the playground cross-origin isolated for stage 4.3. Stage 4.1 (audio
  preparation): on 2026-12-09 the user reported CI's run of `86c8980` green (G47, G66 closed)
  and accepted the plan's public additions (Q4.10). Session C1 measured AAC decoding in Chrome
  (`82241af`); the user then answered Q4.11 (A), only decoded frames before timestamp 0 are
  dropped and a delay the file does not declare stays, and Q4.12 (i), the resampler's kernel at
  most 64 taps up to 64 kHz and `ceil(rate / 1 000)` above, both as recommended. Sessions C2 to
  C7 landed the same day (`8752072`, `f95b78f`, `a2d634a`, `38537ca`, `b990426`, `e4694ca`),
  local and not pushed; the Coder's gate and the Reviewer's fresh clone of `e4694ca` passed
  (105 files, 8 356 unit tests; 261 browser tests, 259 passed and 2 skipped, headless and
  headed; 34 mutations, all killed but one equivalent). **Stage 4.1 is Implemented, not
  Complete (2026-12-09)**: every exit criterion holds on disk but CI's run of a pushed head;
  it awaits Q4.13 (whether the job honours every decoded chunk's timestamp; recommended yes, a
  session C8) and Q4.14 (a reader whose lock request fails reads unlocked; recommended ratify),
  the user's confirmation of gaps G1 to G10 and deviations D1 to D7, the push, and CI. The
  Phase 4 handoff has the Orchestrator's starting prompt, and stage 4.2's plan may be written
  meanwhile. *(2026-12-09, later: the user pushed C1 to C7 with the documents as `5860d30`,
  whose CI run is not yet reported, and answered Q4.13 (A), every decoded chunk placed at its
  timestamp within one frame, gaps filled with zeros and overlaps dropped, with G7, in a
  session C8; and Q4.14 (a), the wider lock rule ratified, PC3 amended, revisited with Phase 3
  G51 in Phase 5 stage 5.1. `5860d30` also tracks a stray
  `apps/playground/src/media-fixtures/audio-measure.ts.new`, which C8 removes. Next: C8 (its
  gate headless and headed), the Reviewer's R2, the Planner's P2; stage 4.1 stays Implemented
  until CI's run of the head carrying C8 is green. The placements of G1 to G10 and D1 to D7
  still await the user.)* *(2026-12-09, step P2: session C8 committed locally, `ce1c3d3` (every
  decoded chunk placed at its timestamp within one frame, gaps zero-filled and overlaps
  dropped; G7, an unusable duration or chunk timestamp failing `source-unavailable`; the stray
  `.new` file removed) and `bd1d9f8` (three test cases from the review, a truthful message);
  the Coder's gate at `bd1d9f8` passed (105 files, 8 387 unit tests; 261 browser tests, 259
  passed and 2 skipped, headless and headed) and the Reviewer's R2 in a fresh clone of
  `ce1c3d3` found no hard violation (18 mutations: two survivors killed by `bd1d9f8`, one
  equivalent); the one-frame tolerance kept on Mediabunny 1.66.5's source. G1 and G7 closed by
  C8, G2 by Q4.14 (a). Stage 4.1 stays Implemented, awaiting the user's confirmation of G3 to
  G6, G8 to G10, and D1 to D7, the push of `ce1c3d3` and `bd1d9f8`, and CI's green run of that
  head. Next: stage 4.2's plan, which the Phase 4 handoff's starting prompt asks for.)*
  *(2026-12-09, later: the user confirmed every placement and deviation as proposed: G3, G4,
  and G6 known limits; G5 in Phase 9 stage 9.5; G8 in stage 4.2's criteria; G9 and G10 a
  clean-up in the next change touching their files; D1 to D7 accepted. Stage 4.1 stays
  Implemented, awaiting only the push of `ce1c3d3` and `bd1d9f8` and CI's green run of that
  head.)* *(2026-12-09, later still: the user pushed C8 with the documents as `da78591` and
  reported CI's run of it green; every exit criterion checked on disk. **Stage 4.1 is Complete
  (2026-12-09).** Stage 4.2 (the shared mixer) is **Planned**: a synchronous mixer that
  allocates nothing per call, over a `MixSource`, and an asynchronous feed over
  `PreparedAudioSource` (sessions C1 to C5, R, P); G8 decided (the mixer reads a non-finite
  sample as 0). Q4.15 to Q4.19 open (its public additions; the line between 4.2 and 4.3; what
  bounds a segment's source; clipping; how no allocation is proven), each with a
  recommendation; C1 needs no answer.)* *(2026-12-10: the user answered Q4.15 to Q4.19, all as
  recommended: the plan and its public additions accepted as written; the mixer and the feed in
  4.2, the worklet's side in 4.3; a segment's source bounded by the end of the prepared audio,
  no `core` change; the bus hard-clipped in the mixer; an injected allocator tested not to be
  called after a plan's first `mix`, and `gainAt`'s `for…of` made an indexed loop in `core`,
  behaviour unchanged (session C2). **Stage 4.2 is In progress (2026-12-10)**, no session
  started; C5 owns the gate.)* *(2026-12-10, step P: sessions C1 to C6 committed locally,
  `861ba66` to `371ade5`, not pushed: `audio`'s frame arithmetic, the synchronous mixer
  `createAudioMixer` over a `MixSource`, the mix feed `createMixFeed` over
  `PreparedAudioSource`, their root exports and tests, and `gainAt`'s indexed loop in `core`;
  C6 bounded the feed's buffers by the segments audible at once (G1) and fixed the tests'
  imports (G2). The Coder's gate on `2823fc8` (109 files, 8 667 unit tests; 259 browser tests
  passed and 2 skipped, on the third attempt after two runs under machine load) and on
  `371ade5`; the Reviewer's R in a fresh clone of `2823fc8` (56 mutations, one equivalent
  survivor) and R2 in one of `371ade5` (8 673 unit tests, two failing only by a 5 s timeout
  in `core`'s compile random walks; no finding). **Stage 4.2 is Implemented, not Complete**:
  it awaits the user's confirmation of G3 to G8 (G3 and G4 in stage 4.3's criteria; G5 and G7
  a clean-up; G6 a known limit; G8 the unit-test timeouts under load), the push, and CI.)*
  *(2026-12-10, closing: the user confirmed G3 to G8's placements as proposed, pushed the six
  sessions with the documents as `69b7b07`, and reported CI's run of it green; every exit
  criterion checked on disk at `69b7b07`. **Stage 4.2 is Complete (2026-12-10).** Stage 4.3
  (the preview host) is **Planned**: the mixer in an `AudioWorklet` over a ring buffer the
  feeding worker fills through a mix feed, a `SharedArrayBuffer` when cross-origin isolated and
  a `MessagePort` otherwise, the fallback tested by stripping the isolation headers in the
  spec; sessions C1 to C8, R, U (the user listens), P. Q4.20 (the plan and its public
  additions), Q4.21 (the COOP and COEP headers in the playground's Vite configuration), Q4.22
  (the playground declaring `audio`, and the worklet module bundled through Vite's
  `?worker&url`), Q4.23 (the 20 s tone fixture, made alone by the generator), and Q4.24 (how
  "without dropouts" is shown) open; C1 needs none.)* *(2026-12-11: the user answered Q4.20
  to Q4.24, all as recommended: the plan and its public additions accepted as written (Q4.20
  (a)); COOP `same-origin` and COEP `require-corp` on every response of `vite` and `vite
  preview`, the fallback tested by stripping them with `page.route`, no Playwright
  configuration change (Q4.21 (a)); the playground declaring `@moviemaker/audio` and loading
  the worklet through `?worker&url` (Q4.22 (a)); `audio-aac-stereo-20s` made alone, every
  committed fixture unchanged (Q4.23 (A)); automated checks on both transports plus session U
  (Q4.24 (a)). **Stage 4.3 is In progress (2026-12-11)**, no session started; C8 owns the
  gate.)* *(2026-12-14, resumed after an interruption: sessions C1 to C8 committed locally on
  2026-12-11, not pushed: C1 `642c4aa` (MX9, G5, G7), C2 `3982125` (the mix ring), C3
  `1a5f93a` (the processor and its protocol), C4 `c2a5049` (the feeder), C5 `af4e96e` (the
  host and the root's exports), C6 `3b84cfd` (the playground's worklet, feeding worker, check
  hook, and the approved configuration: the COOP and COEP headers, the `audio` declaration);
  `d4a5ca6` (`capabilities.spec.ts` expects the isolated playground) and `d0afabc` (stage 4.2
  G8's explicit timeouts), both approved by the user; C7 `18ffa49` and `5a4f228` (the 20 s
  tone fixture, the sixteenth); C8 `588a3e0` (the test tap and `mix-preview.spec.ts`). The
  Coder's gate on `588a3e0` failed the shared transport's 15 s tone once under load (33 216
  frames missing), passing on a re-run; three full headless runs on 2026-12-14 passed (113
  files, 9 084 unit tests; 272 browser tests, 270 passed and 2 skipped). **G1** open, awaiting
  the user (recommended: a Coder session measuring the feeder under a CPU burner before any
  fix, no threshold change); R, U, and P not done; deviations D1 to D6 for R and P to judge.)*
  *(2026-12-15: the user chose (c) for G1: a known limit of a loaded machine, the test's
  thresholds kept, no code change, after an investigation outside the repository in which 115
  valid runs under CPU load missed no frame and the worst feeder stall, 125 ms, stayed far
  inside the ring's level of at least 700 ms; it reopens on a recurrence on a quiet machine or
  a recorded feeder stall longer than the ring's margin (Phase 4 stage 4.3 *Result*). Next: R
  in a fresh clone, at least 20 mutations, still judging G1; U; P. Pushing is the user's.)*
  *(2026-12-15, later: R done in a fresh clone of `588a3e0`: no hard violation; 51 mutations,
  49 killed, P3 and F6 surviving; three test files importing root exports from their
  modules; G1 recurred in its full headless run (16 384 frames missing on the shared
  transport, the nine tests passing on a re-run). R corrected the margin: the smallest is the
  priming, 9 600 frames (200 ms), not the 700 ms above, so the worst measured stall is about
  0.6 of it. The user reopened G1 and approved session C9: the priming raised to the whole
  read-ahead (48 000 frames, 1 s), the refill's wake unchanged (stage 4.3 *Plan* FW2, SK3,
  SK4 amended), tests killing P3 and F6, the test imports fixed, `mix-preview.spec.ts`'s
  thresholds unchanged; C9 owns the gate (three full headless runs). Next: C9, R2 (a fresh
  clone, at least 10 mutations, R's attacks, a CPU-burner stress if feasible), U, P.)*
  *(2026-12-15, latest: C9 committed locally as `a23906a` (the feeder primes the whole
  read-ahead); the Coder's gate on it passed (113 files, 9 094 unit tests; three full headless
  runs and one headed, each 270 passed and 2 skipped). R2 in a fresh clone of it: the same
  gate, two full headless runs passing; under 12 CPU burners the shared tone passed (G1's
  symptom absent; G1 stays open, watched in CI) but the port tone failed the quanta
  comparison, 30 quanta against a tolerance of 2 with no frame missing: **G2**, two
  audio-thread replies racing under load; 26 mutations, 19 killed, 2 timed out, 5 survived
  (two equivalent; N5, N11, N18 test gaps); F6 equivalent; 15 attacks passed. The user
  approved session C10, tests only (`mix-feeder.test.ts` killing N5, N11, N18;
  `mix-preview-check.ts` and `mix-preview.spec.ts` bracketing the quanta comparison, the
  tolerance kept at 2), since committed. Next then: C10's gate (three headless runs and the
  headed run), U, P.)* *(2026-12-15, C12: C10 `790cbee` (tests for N5 and N11; N18 judged
  equivalent; the comparison bracketed), C11 `c7e1b91` (bracketed increments), and C12
  `322b47a` (a line of work the user approved: **G3**, Chrome's context clock jumping 4 or 8
  quanta right after a context's first quantum, so the processor's `position` lags the
  context time by whole quanta from the anchor on; the tap's windows placed at one
  whole-quanta gap, bit-exact) committed locally, tests only; HEAD `322b47a`, fourteen
  commits not pushed. C12's gate (the Coder's): 113 files, 9 096 unit tests; three full
  headless runs and one headed, each 270 passed and 2 skipped. G2 resolved; G1's symptom
  absent since C9, its closing rule (closed on CI's green run of the pushed head) awaiting
  the user; G3's anchor finding proposed for stage 4.4's plan, PR6 unchanged. Next: session
  U (stage 4.3 *Plan* *K*, *Session U's procedure*), step P, the push.)* *(2026-12-16, step P:
  session U done, the user's report: Google Chrome 158.0.8127.109 on the laptop's speakers,
  the dev server, the shared transport; the 20 s tone continuous and faded in and out, no
  click, gap, or crackle reported; dragging *Time* did not affect the sound; seeks to 12 s and
  0 resumed cleanly after a short silence; the port transport and the crossfade not tried by
  hand; the worklet loaded on the dev server. The user confirmed G1's closing rule (closed on
  CI's green run of the pushed head, provided no full run has missed a frame; fix in place)
  and G3's placement (stage 4.4's plan re-takes the anchor and amends PR6). Step P checked
  every exit criterion on disk at `322b47a` (stage 4.3 *Result*, *Step P*): all hold, the
  listening one shown by U and the automated checks on both transports, but CI's run of the
  pushed head; the cost of `mix` recorded (8.8 to 18.5 µs mean per 128-frame call against
  667 µs); N18 judged equivalent. **Stage 4.3 is Implemented (2026-12-16), not Complete**:
  next the user commits the documents and pushes the fourteen commits, then reports CI; R's
  and R2's code-quality notes await the user's confirmation of their placements, none
  blocking.)*
- **Phase 7** is in progress; the Android decision gate passed on 2026-11-26. Its handoff lists
  the remaining items.

Start or resume work by naming a stage of a phase document; its *Handoff* section says what to
read first and do next. When a phase starts or finishes, the Planner updates this section.

The architecture still describes the **intended** system. Only the workspace, the package layout,
the dependency rules (architecture §2, §4), and `core`'s timing functions, model types, project
file functions, commands, history, and edit plan compiler (§5.1 to §5.3, the command and history
bullets of §6, §6.1, §7, and the gain envelopes that §10.1 assigns to the compiler), and `engine`'s
worker start-up, message protocol, frame source interface, render backend with its fragment
programs, target pool, program cache, preset catalog entry point (`@moviemaker/engine/catalog`,
with the crossfade and Zoom In — Center and their renderer-side programs), and `renderFrame`,
which so far draws one photo or video layer through the orientation, Pan & Zoom, and fit steps
over the project background and, in a transition segment, draws the outgoing and incoming layers
each at its own timing and crossfades them (the first clip from the background), the other
pipeline steps passing the picture on unchanged (§8.1 to §8.4), the playground's golden-frame
harness (§14.2), and `platform`'s six adapter interfaces with their result model, its test-only
fakes and contract suites (`@moviemaker/platform/testing`), and its browser implementation
(`@moviemaker/platform/browser`, over OPFS and same-origin HTTP range requests), which the
playground creates at startup (§4, §13.1), and `media`'s probe (`probeAsset`, through Mediabunny
for containers and an in-house JPEG and PNG header reader for photos) and `fp1` fingerprint, with
its committed fixture media and the playground's media check (§9's *Probe* and *Fingerprint*
rows, §14.2), and `media`'s frame source (`createMediaFrameSource`: photo decoding within its
caps, and video decoding through a pool of two decoders, each with a frame cache clamped to 5
frames and a soft byte budget), which the playground's engine worker uses to draw and play a
plan of the fixture media (§9's *Video decode* and *Image decode* rows, §14.2), and the
capability profile: `media`'s capability checks (`probeMediaCapabilities` and
`checkVideoDecode`), `browserSupport` in `@moviemaker/platform/browser`, and the playground's
composition of them with the engine's `ready` limits and device facts (§9's *Capabilities*
row), and `media`'s job scheduler, thumbnail cache (in `AppPaths.store('cache')`), and probe
and thumbnail jobs, run by the playground's job worker through `startMediaJobWorker` and
`createMediaJobClient` (§12, §9's *Thumbnails* row), and the browser writers' staged-file
locks with `sweepStagedFiles` in `@moviemaker/platform/browser` (§13.1; nothing calls the sweep
at start-up yet, Phase 5 stage 5.1), and `media`'s prepared-audio job (the third built-in job
kind, `prepared-audio`: decoding through Mediabunny's `AudioSampleSink`, the in-house
windowed-sinc resampler to 48 kHz stereo, the `pcm1` format) with its prepared-audio cache
(`pcm1-` files in `AppPaths.store('cache')`, partitioned from the thumbnail cache's `thumb1-`
files, a provisional 2 GiB budget, and a Web Lock per file being read) and its reader
`createPreparedAudioSource`, which implements the reader interface in `audio`'s root
(`PreparedAudioSource`, `MIX_SAMPLE_RATE`, `MIX_CHANNELS`), checked against it by types in
`app-state` (§4, §10.2, §12), and `audio`'s shared mixer (`createAudioMixer`: synchronous,
over a `MixSource`, clipping the bus, allocating nothing per call once running) and mix feed
(`createMixFeed`, over `PreparedAudioSource`), exported from its root and tested in Node, and
`audio`'s preview host (stage 4.3 Implemented, committed locally, not pushed): the internal mix ring over a
`SharedArrayBuffer` or a `MessagePort`, the processor (`defineMixProcessor`), the feeder
(`startMixFeeder`), and the host (`createMixPreviewHost`, `chooseMixTransport`), run by the
playground's worklet module (`mix.worklet.ts`) and feeding worker (`mix-feed.worker.ts`), the
playground being cross-origin isolated by its COOP and COEP headers, with the 20 s tone
fixture `audio-aac-stereo-20s` (§4, §10.4), exist as code.
Do not read the rest
as a description of code that exists.

## Documentation map

Every maintained document, who owns it, and how it is kept true. The
[documentation audit](.github/prompts/docs-audit.prompt.md) uses this table as its scope.

**Modes**

- **routed** — only the owner edits it. Anyone else names the file and section that drifted in
  their report, and the Orchestrator routes the edit.
- **in-change** — whoever makes the change updates it in the same change.
- **append-only** — records are never rewritten; they are superseded.
- **user-approved** — an agent may draft, but the user decides.

| Document | Owner | Mode | Update when |
|---|---|---|---|
| [AGENTS.md](AGENTS.md) | Planner | routed | A project-wide fact, convention, or the definition of done changes |
| [Functional specification](docs/moviemaker-functional-specification.md) | **User** (Planner drafts) | user-approved | Product behaviour is decided or changed; a §9 open decision is resolved |
| [Glossary](docs/moviemaker-glossary.md) | Planner | routed | A domain term is introduced, renamed, or redefined |
| [Architecture](docs/moviemaker-architecture.md) | Planner | routed | A trigger in [architecture-docs instructions](.github/instructions/architecture-docs.instructions.md) *Triggers* fires |
| [ADRs](docs/adrs/) and [index](docs/adrs/README.md) | Planner | append-only | A significant decision is adopted, disabled, or superseded |
| [Roadmap](docs/design/roadmap.md) and phase documents in `docs/design/`, except those marked `Archived` beneath their title | Planner | routed | A stage or gate changes status, or a plan decision is taken |
| [Wireframes](docs/mockups/) | Designer | in-change | A UI structure or interaction is decided or changed |
| [UI vocabulary](.github/instructions/ui-vocabulary.instructions.md) | Designer | in-change | A named view, panel, sheet, dialog, or control is added; renames are the Designer's alone |
| [Architecture-docs instructions](.github/instructions/architecture-docs.instructions.md) | Planner | routed | The documentation process itself changes |
| [Test instructions](.github/instructions/tests.instructions.md) | Planner | routed | A test convention is established or changed |
| [Agents](.github/agents/) | **User** (Planner drafts) | user-approved | An agent's role or the workflow changes; project facts inside them drift |
| [Documentation audit](.github/prompts/docs-audit.prompt.md) | Planner | routed | The audit's checks no longer match the documents |

### Precedence

- An **active ADR** beats the architecture, which beats a design document, which beats prose in
  this file.
- The **functional specification** is the authority on product behaviour, the **glossary** on
  terms, and the **wireframes** on screen structure (they are low fidelity; they say nothing about
  visual design).
- When the specification and the architecture or an ADR disagree, do not choose. Report the
  conflict, quoting both, and let the user decide.

## Tech stack and repository layout

Do not restate these here; they drift. The sources are:

- Technology choices: architecture §2.
- Package layout and dependency rules: architecture §4.
- Minimum platform versions: architecture §13.5.

The root `package.json`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` are the source of truth for
versions, and the architecture links to them rather than repeating them.

## Conventions

These hold everywhere and need no judgement. Each one cites where it comes from.

- **Terms.** Use the glossary's terms in code, tests, docs, and reports. A new domain term goes
  into the glossary in the same change, through the Planner.
- **Time.** Store time as integer microseconds; ranges are `[in, out)`; frame rates are rationals
  ([ADR-0003](docs/adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md)).
- **`core` is pure.** No DOM, no platform API, no dependency on another package (architecture §4).
- **Every edit is one command.** A command takes a revision and returns a new immutable revision;
  one gesture or compound operation is one undo step (architecture §6).
- **Preview and export consume only the edit plan** and share `renderFrame` and the mixer
  ([ADR-0002](docs/adrs/0002-edit-plan-shared-by-preview-and-export.md),
  [ADR-0008](docs/adrs/0008-shared-audio-mixer-with-prepared-pcm.md)).
- **Presets are data.** Versioned IDs, GLSL ES 3.00, no JavaScript
  ([ADR-0007](docs/adrs/0007-webgl2-renderer-with-data-only-presets.md)). A preset whose look
  changes gets a new version; old versions stay.
- **Schema changes migrate.** Any change to the project model bumps `schemaVersion` and adds a
  migration tested from a stored fixture of the previous version (architecture §5.3,
  [ADR-0010](docs/adrs/0010-project-file-versioning-and-validation.md)). A wrong migration
  corrupts user projects instead of failing a build. Schema version 1 was frozen on 2026-11-27;
  a stored fixture is never edited.
- **Anchors.** Captions and narration are soft-anchored; music keeps absolute times
  ([ADR-0004](docs/adrs/0004-soft-anchors-for-captions-and-narration.md)). When a clip command
  pushes two of them onto each other, the earlier one gives way
  ([ADR-0011](docs/adrs/0011-earlier-caption-or-narration-clip-gives-way.md)).
- **Electron security.** The rules in architecture §13.2 are not optional: context isolation,
  sandbox, no Node integration, strict CSP, validated IPC, allowlisted `media://` paths, FFmpeg
  spawned without a shell.
- **Licences.** No GPL; LGPL only as a separate process or replaceable module
  ([ADR-0006](docs/adrs/0006-licensing-policy-for-dependencies.md)).

## What to ask before doing

Raise these with the user as open questions. Never put them silently into a plan or a diff.

- Adding or upgrading a **third-party dependency**, including its licence check under ADR-0006.
- Resolving any **open behaviour decision** in specification §9, or any open question marked in the
  wireframes.
- Changing the **project file schema** (`.mmproj`) or the package format (`.mmpack`).
- Adding a **platform adapter interface** (architecture §13.1), an Android permission, or an
  Electron IPC channel.
- Adding a **preset family** or changing the look of an existing preset version.
- Introducing a new **architectural pattern**, or anything that contradicts an active ADR.

## Definition of done

A change is done when all five steps hold. The steps depend on what the change touches.

### Documentation-only changes

1. Every relative link in a changed document resolves.
2. Every domain term used is in the glossary, with the same meaning.
3. The specification, architecture, ADRs, and wireframes do not contradict each other under
   *Precedence*; any conflict found is reported, not silently resolved.
4. Section numbers cited elsewhere (`spec §5.1`, `architecture §13.3`) still point at the right
   section; renumbering updates every citation.
5. Documents this change made stale are updated, or named in the report for their owner.

### Code changes

Run each command from the repository root, after `pnpm install`.

1. **Typecheck passes:** `pnpm typecheck` (`tsc -b` over every project reference). It proves strict
   types in every package and app; that `core` compiles with no DOM library, and its source with
   no ambient types (its tests get Node's); and that a package can import by name only the
   workspace packages it declares and references. It does not stop an import of a third-party file
   that declares DOM or Node types; lint does.
2. **Lint and format pass:** `pnpm lint` and `pnpm format:check`. Lint is ESLint with
   typescript-eslint and two rules of this repository in `eslint.config.js`, which enforce the
   parts of architecture §4 that TypeScript cannot: `moviemaker/package-boundary`, an exact import
   allowlist per package, app, and file group (a new third-party or Node import fails until it is
   added there) that also keeps relative paths inside the package or app, and inside `src/` for
   files under a package's `src/`; and `moviemaker/entry-isolation`, which keeps a package's entry
   points apart inside the package and makes its files outside `src/` import it by name. Both
   hold only within the limits listed in architecture §4. Prettier also
   rejects CRLF line endings.
3. **Unit tests pass:** `pnpm test` (Vitest; every package and app is a project, run in Node, plus
   the `lint-rules` project in `tools/lint/`, which runs ESLint with the repository's configuration
   against violating and allowed imports; fails if any `eslint.config.*` other than the root one
   exists, in any letter case, outside the folders listed in architecture §4; and fails if a
   package's `exports`, the package and app folders, the `entryIsolation` rows, the test-only entry
   points (`packageTestEntryPoints`), or the declared
   dependencies disagree with the tables in `eslint.config.js`, or if any tsconfig sets `paths` or
   `baseUrl`). Audio-level tests run here too (test instructions, *Audio tests*). 9 096 tests in
   113 files at Phase 4 stage 4.3's C12, `322b47a` (the Coder's gate, 2026-12-15; 9 094 at C9's
   `a23906a`; 9 084 at
   `588a3e0`; 8 673 in 109 at stage 4.2's `371ade5`). Under the full suite's load a few cases that are fast alone can
   exceed Vitest's 5 s default (Phase 4 stage 4.2 G8; four of them have had an explicit 60 s
   timeout since `d0afabc`): re-run, and report both runs; never loosen an assertion.
4. **When the renderer, a preset, the mixer, export, a browser implementation in `platform`, or
   `media` or its fixture media changed:** golden-frame, platform, media, audio, and export smoke
   tests (architecture §14.2) pass.
   Golden frames and the platform and media checks run with `pnpm test:golden` (Playwright in
   `apps/playground`), which builds the playground, serves it with `vite preview` on
   `127.0.0.1:4173`, and runs three Playwright projects: on the bundled Chromium, `chromium`, the
   specs in `apps/playground/tests/golden/`, and `platform`, the spec in
   `apps/playground/tests/platform/` (Phase 3 Q3.11); on Google Chrome, `media`, the specs
   `media.spec.ts`, `decode.spec.ts`, `playback.spec.ts`, `capabilities.spec.ts`,
   `jobs.spec.ts`, `prepared-audio.spec.ts`, and `mix-preview.spec.ts` in
   `apps/playground/tests/media/` (Phase 3 Q3.18, stages 3.3 to 3.5; Phase 4 stages 4.1 and
   4.3), so every machine that runs the gate needs Chrome (*Environment*). Since Phase 4 stage
   4.3 (Q4.21 (a)) the playground is cross-origin isolated: its `vite.config.ts` sends COOP
   `same-origin` and COEP `require-corp` on every response of `vite` and `vite preview`, so
   every spec runs isolated, and `mix-preview.spec.ts` strips the two headers with
   `page.route` for its `MessagePort` cases. Playwright launches Chrome with `--mute-audio`, so
   no run is audible: the preview host is heard only by hand, on the dev server (test
   instructions, *Media tests*).
   272 tests at Phase 4 stage 4.3's `588a3e0`, at C9's `a23906a`, and at C12's `322b47a` (the Coder's three headless runs, 2026-12-14 and 2026-12-15;
   90 + 22 + 160, the 160 being 25 + 34 + 7 + 18 + 51 + 16 + 9 for `media.spec.ts`,
   `decode.spec.ts`, `playback.spec.ts`, `capabilities.spec.ts`, `jobs.spec.ts`,
   `prepared-audio.spec.ts`, and `mix-preview.spec.ts`, by `playwright test --list`; 261 at
   stage 4.1's `e4694ca` and stage 4.2's `371ade5`; 245 at Phase 3 stage 3.5's `7f5c3c8`), of
   which 2 are skipped on every ordinary run: the phone cases of `media.spec.ts` and
   `decode.spec.ts`, which run only when `MOVIEMAKER_PHONE_VIDEO` names a local video (test
   instructions, *Media tests*). A headed run
   (`pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project
   chromium --project platform --project media`, *Environment*) also runs the keep-awake cases
   that need a granted wake lock, which headless Chromium refuses (Phase 3 G12), and decodes on
   the hardware GPU. Two runs are not part of the gate, each with its own configuration: the
   fixture generator, only through `pnpm fixtures:media`
   (`apps/playground/playwright.fixtures.config.ts`), and the decode benchmark, only through
   `pnpm benchmark:media` (`apps/playground/playwright.benchmark.config.ts`; test instructions,
   *Media tests*).
   Six golden spec
   files: `golden.spec.ts` compares 76 cases with the reference PNGs in
   `apps/playground/tests/golden/references/` within the tolerance (test instructions, *Golden
   frames*: `GOLDEN_TOLERANCE` in `golden.ts`, 2 per channel and 0.05 %, calibrated on
   2026-12-03 on an Intel and an NVIDIA GPU),
   and `golden-harness.spec.ts` checks that comparison; `engine-worker.spec.ts`, `sources.spec.ts`,
   `presets.spec.ts`, and `transitions.spec.ts` check the engine worker and rendered pixels against
   values computed by the shared oracle (`oracle.ts`, `browser.ts`). `platform.spec.ts` runs the
   playground's platform check: the contract suites of `@moviemaker/platform/testing` and the
   playground's own against the browser implementation, on the page and in a dedicated worker,
   with each suite's case count and its exact skipped cases, each with its reason, asserted, and
   checks the staged-file locks and sweep over two tabs (test
   instructions, *Platform tests*). The script no longer has
   `--pass-with-no-tests`, so the gate fails when no spec runs. A run never writes references;
   `pnpm test:golden:update` writes missing ones, on SwiftShader only (test instructions, *Golden
   frames*). Audio
   tests are part of `pnpm test`, except the preview host's in Chrome, `mix-preview.spec.ts`.
   Export smoke tests have no command yet; the change that adds the
   first one records it here.
5. Documentation steps 1–5 above hold for the docs the change touched or made stale.

A gate is reported as passed only with the command that ran and what it printed.

The gate runs **once per change**. Who runs it is set by the Orchestrator or by the brief; see the
agents' *Who runs the gate* sections.

## Environment

- Windows. The VS Code terminal is **Git Bash**: use POSIX paths and prefix commands with
  `cd /c/git/easy-movie-maker &&`. PowerShell syntax and `c:\` paths fail.
- `git --no-pager` avoids a pager stalling an agent.
- `pnpm format` rewrites files with Prettier and normalises line endings to LF (`.editorconfig`).
  Files created on Windows can get CRLF, which `pnpm format:check` rejects. Prettier skips `docs/`,
  `.github/`, `prototypes/`, and `AGENTS.md`.
- `.gitattributes` (`* text=auto eol=lf`) makes Git store text files with LF when they are added
  and check them out with LF whatever `core.autocrlf` says. It does not convert a file Git already
  stored with CRLF; `git add --renormalize .` does, and every tracked text file has been stored
  with LF since that was run after commit `29483d4` (`git ls-files --eol` shows it). A fresh clone
  with `core.autocrlf=true` is untested: the clean-clone check ran with `false`.
- pnpm 12 runs no dependency build script unless the package is listed under `allowBuilds` in
  `pnpm-workspace.yaml`. The list is empty because nothing needs one; a dependency that does is
  added there as part of its approval.
- `prototypes/` is outside the workspace. Each prototype has its own lockfile and is installed on
  its own.
- `pnpm test:golden` needs Playwright's Chromium, downloaded once into the user's Playwright cache
  (outside the repository) with `pnpm --filter @moviemaker/playground exec playwright install
  chromium`, and, since Phase 3 stage 3.2, Google Chrome for the `media` project, installed
  system-wide where it is missing with `pnpm --filter @moviemaker/playground exec playwright
  install chrome`; CI adds `--with-deps` to both. Only the playground declares `@playwright/test`, so
  `pnpm exec playwright` from the root does not find it. The specs' web server uses port 4173 with
  `--strictPort`: a leftover `vite preview` on that port makes the run fail until it is stopped.
  Headless runs use SwiftShader (software GL); `--headed` uses the hardware GPU
  (`pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project
  chromium --project platform --project media`; Phase 2 stage 2.5's calibration runs on the
  Intel and NVIDIA GPUs used `--headed`). Since Phase 3 stage 3.1 a headed run needs
  `--workers=2`: with the default number of workers the pages contend for the GPU and hit
  Playwright's 30 s page-load timeout. A headed run names the three projects, as `test:golden`
  does. Google Chrome launched under load sometimes aborts its first navigation
  (`net::ERR_ABORTED`, whatever the URL); since `7f5c3c8` the specs open pages through a helper
  that retries it (test instructions, *Layout and commands*). If runs still fail under load, report
  the run; do not loosen an assertion or change the worker count (Phase 3 G65, Q3.32). `pnpm fixtures:media` regenerates the committed fixture media in Google Chrome, through
  `apps/playground/playwright.fixtures.config.ts` alone; it needs Chrome's H.264 and AAC encoders,
  so it runs on Windows or macOS, never in CI, and a bare `playwright test` never runs it (test
  instructions, *Media tests*). `pnpm benchmark:media` runs the decode benchmark, about 25
  minutes, through `apps/playground/playwright.benchmark.config.ts` alone (project
  `media-benchmark`, Google Chrome, headed, one worker; the `media` project ignores its spec), and
  writes `apps/playground/test-results/decode-benchmark.md` and `.json`; it is not part of the
  gate (Phase 3 stage 3.3, BM). Reference images come only from headless
  SwiftShader, made on Windows; CI's Linux SwiftShader has compared them on every run since the
  push of 2026-12-07, all green (Phase 2 G31, closed 2026-12-08 on the user's report), and a
  failure there stops for the user rather than widening the tolerance.
  `pnpm test:golden:update` writes the missing ones and refuses on any other renderer; overwriting
  existing ones is a hand-typed `--update-snapshots=changed` or `=all` run (test instructions,
  *Golden frames*). A failing case leaves its actual, expected, and diff PNGs, and every run its
  `golden-stats/` statistics, under the gitignored `apps/playground/test-results/`.
- Repository memory lives under `/memories/repo/`. Read the notes relevant to your task before
  starting, and append a short note when you learn something that would have saved time.
