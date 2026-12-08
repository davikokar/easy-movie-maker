# MovieMaker — Implementation Roadmap

**Status:** In progress · 24 November 2026

This is the overall implementation plan. It orders the work into phases, links the detailed design
document for each phase, and records where the whole effort stands. It sets an order of work, not
release priorities (specification §9). The [architecture](../moviemaker-architecture.md) describes
the intended structure. This document and the phase documents describe the work and its progress.

## 1. How to use these documents

- **This roadmap** is the entry point. Its progress table (§3) shows the status of each phase and
  links to its design document.
- **Each phase document** holds the stages, exit criteria, decisions, open questions, a stage log,
  and a **handoff** block that says what the next session reads first and does next.
- **The Planner keeps them true** in the same change as the work they describe
  ([architecture-docs instructions](../../.github/instructions/architecture-docs.instructions.md)).
  A stage is marked Complete only when every exit criterion has been checked against the
  repository.

### Starting or resuming work

Each request names a stage. Do not just say "start implementation". Examples:

- *"Orchestrator: start Phase 0 stage 0.1 from docs/design/phase-0-workspace-scaffold.md."*
- *"Orchestrator: continue the walking skeleton from the handoff in the current phase document."*
- *"Planner: refine the stages of docs/design/phase-3-media-and-platform.md before we start it."*

The Orchestrator asks the Planner for a file-level plan of that stage, then runs Coder, Designer,
verification, documentation, and review (see the [Orchestrator](../../.github/agents/orchestrator.agent.md)).
Work small enough for one package or one file can be done directly, without orchestration.

Before a stage starts, its open questions marked **Blocks** must be answered, and any approval that
AGENTS.md *What to ask before doing* requires must be given.

## 2. Phase overview

```mermaid
flowchart LR
    P0[0. Workspace scaffold] --> P1[1. Core model and edit plan]
    P1 --> P2[2. Engine]
    P1 --> P3[3. Media and platform]
    P1 --> P4[4. Audio]
    P3 --> P4
    P2 --> P5[5. Playback and export]
    P3 --> P5
    P4 --> P5
    P5 --> P6[6. Desktop shell]
    P7[7. Platform prototypes]
    P6 --> P8[8. Feature widening]
    P7 --> P9[9. Android app]
    P8 --> P9
    P8 --> P10[10. Release hardening]
    P9 --> P10
```

- **Phases 0–6 are the walking skeleton** (architecture §16). Its scope is fixed there. Phases 2–5
  run in the playground, and Phase 6 brings the result into Electron.
- **Phase 7 has no prerequisite.** Its prototypes are standalone projects under `prototypes/`, outside
  the workspace, so they do not need Phase 0. It runs first because it tests the riskiest
  assumptions: stage 7.1 must pass before Phase 5 relies on WebCodecs H.264 and AAC encoding in
  Electron, and the Android results decide the Android decision gate (architecture §15).
- **Phase 8 widens the feature set** on desktop, one track at a time.
- **Phase 9 starts only after the Android gate is settled.**

## 3. Progress

| Phase | Document | Status | Milestone |
|---|---|---|---|
| 0 | [Workspace scaffold](phase-0-workspace-scaffold.md) | Complete (2026-11-27) | Walking skeleton |
| 1 | [Core model and edit plan](phase-1-core-model.md) | Complete (2026-11-30) | Walking skeleton |
| 2 | [Engine](phase-2-engine.md) | Complete (2026-12-03) | Walking skeleton |
| 3 | [Media and platform](phase-3-media-and-platform.md) | In progress (since 2026-12-03; stage 3.1 Complete 2026-12-06; stage 3.2 Complete 2026-12-07; stage 3.3 Complete 2026-12-08; stage 3.4 planned, waiting for Phase 3 Q3.27; stage 3.5 In progress since 2026-12-08) | Walking skeleton |
| 4 | [Audio](phase-4-audio.md) | Not started | Walking skeleton |
| 5 | [Playback and export](phase-5-playback-and-export.md) | Not started | Walking skeleton |
| 6 | [Desktop shell](phase-6-desktop-shell.md) | Not started | Walking skeleton |
| 7 | [Platform prototypes](phase-7-platform-prototypes.md) | In progress | Android decision gate (passed 2026-11-26) |
| 8 | [Feature widening](phase-8-feature-widening.md) | Not started | Desktop feature set |
| 9 | [Android app](phase-9-android-app.md) | Not started | Android app |
| 10 | [Release hardening](phase-10-release-hardening.md) | Not started | First release |

Statuses: Not started, In progress, Complete, Paused.

## 4. Milestones

| Milestone | Reached when |
|---|---|
| **Walking skeleton** | Phase 6 exit criteria hold: on desktop, a project with photo and video clips, a crossfade, one Pan & Zoom preset, and one music track previews in sync, saves, reopens, undoes, and exports to MP4 (H.264 and AAC) that matches the preview in content and timing. |
| **Android decision gate** | Every Android prototype in Phase 7 has a recorded result and the gate outcome is recorded in an ADR when the native engine fallback is chosen. **Reached 2026-11-26:** passed, no fallback. |
| **Desktop feature set** | The Phase 8 tracks chosen for the first release are complete. |
| **Android app** | Phase 9 exit criteria hold on the device matrix. |
| **First release** | Phase 10 exit criteria hold. |

## 5. Rules for every phase

These come from AGENTS.md *Conventions*. They are repeated here because every phase plan is checked
against them.

- `core` stays pure: no DOM, no platform API, no other package.
- Every edit is one command, and one gesture or compound operation is one undo step.
- Preview and export consume only the edit plan and share `renderFrame` and the mixer
  ([ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md),
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md)).
- Time is integer microseconds; ranges are `[in, out)`; frame rates are rationals
  ([ADR-0003](../adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md)).
- Presets are versioned data with no JavaScript
  ([ADR-0007](../adrs/0007-webgl2-renderer-with-data-only-presets.md)).
- A project model change bumps `schemaVersion` and adds a migration tested from a stored fixture;
  schema version 1 was frozen on 2026-11-27, and no stored fixture is edited
  ([ADR-0010](../adrs/0010-project-file-versioning-and-validation.md)).
- No GPL; LGPL only as a separate process or replaceable module
  ([ADR-0006](../adrs/0006-licensing-policy-for-dependencies.md)).
- A change that hits an architecture trigger updates the architecture in the same change.

## 6. Approvals needed, by phase

Each item needs the user's approval before the phase that introduces it (AGENTS.md *What to ask
before doing*). Licence checks follow ADR-0006. Once approved, a third-party package that package or
app code imports is also added to that file group's import allowlist in `eslint.config.js`
(architecture §4); until then `pnpm lint` fails.

| Phase | Approval |
|---|---|
| 0 | Tooling dependencies: pnpm, TypeScript, Vite, Vitest, Playwright, a lint tool (ESLint with typescript-eslint, and Prettier), `@types/node`, and `@eslint/js`. All approved; `@types/node` and `@eslint/js` on 2026-11-26 (Phase 0 Q0.7). |
| 1 | Zod: approved 2026-11-27 (Phase 1 Q1.4). The first project file schema (`schemaVersion` 1): its scope approved 2026-11-27 (Q1.1, the full model; Q1.2, the `Asset` fields); its version policy approved 2026-11-27 (Q1.7, [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md)); its details approved as written in the user's freeze review on 2026-11-27 (Phase 1 Q1.9, the checklist in Phase 1 stage 1.2 *Freeze review*), with preset IDs capped at 64 characters. **Schema version 1 approved and frozen on 2026-11-27.** Freeze date: 2026-11-27 |
| 2 | React for the playground UI: React, minimally (Phase 2 Q2.4), with `react`, `react-dom`, `@types/react`, and `@types/react-dom`, all MIT, and no `@vitejs/plugin-react` (Phase 2 Q2.8); both approved 2026-12-01, the licences confirmed from the installed metadata on 2026-12-01 (Phase 2 stage 2.1 *Licences*: the four and the two they bring, `scheduler` and `csstype`, all MIT, no install script). Downloading Playwright's Chromium for the browser check, also in CI (Phase 2 Q2.9), approved 2026-12-01. No new dependency for the golden-frame harness: `node:fs`, `node:path`, and `node:zlib` in the playground's golden-frame tests (Phase 2 Q2.25) and 76 reference PNGs committed in plain Git, without Git LFS (Q2.26), approved 2026-12-02 |
| 3 | TypeScript signatures of the platform adapter interfaces (Phase 3 Q3.2): **approved as written on 2026-12-03** (Phase 3 stage 3.1 *Plan*, *B*, with its five points) and frozen for stage 3.1; a later change to them is a new question. One exported type the implementation added beyond them, `PlatformUsageErrorCode`, approved on 2026-12-06 (Q3.13). A test-only `@moviemaker/platform/testing` entry point (Q3.10) and a second Playwright project `platform` in `apps/playground/tests/platform/`, run by `pnpm test:golden` (Q3.11), approved 2026-12-03. Mediabunny approved on 2026-11-26 (Phase 3 Q3.1); its install records its licence and stops on another licence, a dependency it brings, or an install script. Its npm metadata declares two type-only dependencies, `@types/dom-webcodecs` and `@types/dom-mediacapture-transform`: approved 2026-12-06 (Q3.16; the install stops if either is not MIT or has an install script). Mediabunny also declared by the playground for the fixture generator, with a `tests/media/` lint group allowing `@playwright/test`, `node:fs`, and `node:path` and no new entry point: approved 2026-12-06 (Q3.17). A third Playwright project `media` on Chrome in stage 3.2, run by `pnpm test:golden`, so every machine that runs the gate needs Chrome: approved 2026-12-06 (Q3.18). Installed in stage 3.2 (`b9d10ad`): `mediabunny` 1.66.5 (MPL-2.0), `@types/dom-webcodecs` 0.1.13 and `@types/dom-mediacapture-transform` 0.1.12 (MIT), none with an install script. Approved 2026-12-03: committed fixture media made by an in-house generator, at most 1 MB each and 5 MB in all, in plain Git (Q3.4); Google Chrome through Playwright's `chrome` channel for the media specs, downloaded and installed locally and in CI (Q3.8); no photo-metadata library, an in-house JPEG and PNG header reader instead (Q3.7). |
| 4 | A resampler (library or in-house) |
| 5 | Zustand and Immer |
| 6 | Electron, electron-builder; every Electron IPC channel |
| 7 | Capacitor for the Android prototype app; prototype pass criteria (confirmed before running) |
| 8 | Signalsmith Stretch, OpenCV.js, libheif, the FFmpeg build; each new preset family; each schema change |
| 9 | Capacitor plugins; every Android permission |
| 10 | Signing and distribution choices |

## 7. Open product decisions, by phase

These are specification §9 decisions. The user decides them; the phase that needs one lists it as a
blocking open question.

| Decision (specification §9) | First needed in |
|---|---|
| Opening background colour choice | Phase 1 uses the model's `canvas.background`; the UI choice is Phase 8 |
| Automatic Pan & Zoom behaviour | Phase 8, Pan & Zoom track |
| Fit to Music margin, text clips, impossible fit | Phase 8, Fit to Music track |
| Slow, Medium, Fast audio fade lengths | Phase 1 stage 1.4 compiles them with provisional lengths, 0.5, 1, and 2 s (Phase 1 Q1.13, accepted by the user 2026-11-30); final values in Phase 8, video editing track |
| Default ducking amount and ramps | Phase 8, audio track |
| Caption styling, text presets, second Cinematic Burst | Phase 8, text track |
| Custom aspect ratio input | Phase 8, project settings |
| Release scope | Phase 10 |

## 8. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Roadmap and phase documents created. No phase started. |
| 2026-11-26 | Phase 7 In progress. Stage 7.1 passes on Windows; the Android gate (7.12) passed and the shared engine stays in the WebView. |
| 2026-11-26 | Phase 0 In progress: the workspace scaffold and its gate are in place; stage 0.1 waits only for approval of `@types/node` (Phase 0 Q0.7). |
| 2026-11-26 | Phase 0 remediation round 1: stage 0.3 reopened until its dependency-rule checks are reproduced independently; Q0.7 also covers `@eslint/js`; Q0.10 and Q0.11 opened. |
| 2026-11-26 | Phase 0 remediation round 2: the dependency rule is now an exact import allowlist, third-party imports included, with a regression suite in `pnpm test`; stage 0.3 stays In progress until the suite passes in a gate run and someone other than the Coder reproduces the violating imports. |
| 2026-11-26 | Phase 0 stage 0.3 Complete: the Reviewer ran `pnpm typecheck`, `pnpm lint`, and `pnpm test` and reproduced the violating imports by hand, all blocked. Known enforcement limits recorded in architecture §4; Phase 0 Q0.12 opened on two of them. Phase 0 stays In progress for stage 0.1 (Q0.7). |
| 2026-11-26 | Phase 0 Q0.7 to Q0.12 answered with the recommendations: `@types/node` and `@eslint/js` approved, the dependency rules settled (architecture §3 and §4), and the two enforcement gaps of Q0.12 closed by the Coder (reported gate passing, not yet confirmed independently). Phase 0 stays In progress: stage 0.1 waits for the first commit and a check from a real clone. Phase 0 Q0.13 opened on an indirect route around the new entry-point check. |
| 2026-11-26 | Phase 0 round 3 review: the Reviewer ran all six gate commands independently (all pass) and kept stage 0.3 Complete; the nested-configuration test was fixed for letter case (Coder's gate after the fix passes, not yet confirmed independently); Phase 0 Q0.13 reproduced on two routes and still open. Roadmap §6: Mediabunny marked approved (Phase 3 Q3.1). Phase 0 stays In progress for the commit and the clean-clone check. |
| 2026-11-27 | Phase 0 Q0.13 resolved (accepted 2026-11-26) and implemented by the Coder, uncommitted: package source imports by path only inside its `src/`, closing the indirect routes around the entry-point check before Phase 2 stage 2.3 and Phase 3 stage 3.1 (Coder's gate passing, not yet confirmed independently). Phase 0 Q0.14 opened on the part of that change that goes beyond the recommendation; it blocks nothing. The scaffold is committed (`cf8b8e8`); Phase 0 stays In progress until the commit with the Q0.13 change passes the clean-clone check. |
| 2026-11-27 | **Phase 0 Complete.** The Q0.13 change is committed (`dc5170a`), and the Reviewer's check from a real clone of `29483d4` passed: `pnpm install` and all six gate commands exit 0, which closes stage 0.1 and confirms the gate and Q0.13 independently. Phase 0 Q0.15 opened (configuration can redirect an entry point; recommended test before Phase 2 stage 2.3 and Phase 3 stage 3.1) and Q0.16 (dates in the records). Phase 0 Q0.14 to Q0.16 and its Appendix A await the user and do not block Phase 1. Phase 1 is next. |
| 2026-11-27 | Phase 0 open items answered by the user, each as recommended: Q0.14 and Q0.16 resolved, Appendix A approved and applied to the agent files, Q0.15 accepted with its test being implemented (not yet landed). Phase 0 stays Complete; its document is archived once Q0.15's test has landed and been checked. |
| 2026-11-27 | **Phase 1 In progress:** stage 1.1 (time and sequence timing) started with a file-level plan; Phase 1 Q1.1 to Q1.5 block stages 1.2 to 1.4, not 1.1, and await the user. Phase 1 Q1.6 opened on when CI is added. |
| 2026-11-27 | Phase 0 Q0.15's test landed (`04c92c8`): package `exports`, package and app registration, and declared dependencies are checked against the tables in `eslint.config.js`, and no tsconfig may set `paths` or `baseUrl`. Phase 2 Q2.7 and Phase 3 Q3.6 need no extra exit criterion. **The Phase 0 document is archived**; Phase 0 stays Complete. |
| 2026-11-27 | **Phase 1 stage 1.1 Complete:** the timing functions are in `packages/core/src/timing/`, every exit criterion checked on disk; the gate after the review fixes is the Coder's report. Stage 1.2 is next and waits for Phase 1 Q1.1, Q1.2, and Q1.4. |
| 2026-11-27 | Phase 1 Q1.1 to Q1.6 answered by the user as recommended: Zod approved, schema version 1 holds the full model, CI added now as a separate change. **Phase 1 stage 1.2 In progress** with a file-level plan; Phase 1 Q1.7 (version policy) and Q1.8 (freeze of version 1) opened, and the stage's decisions await the user's review. Phase 4 and Phase 8 record the answers that concern them; Phase 6 Q6.5 opened on Zod under the strict CSP. |
| 2026-11-27 | Phase 1 Q1.7 and Q1.8 answered by the user as recommended and recorded in [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md) (Active): one integer `schemaVersion`, strict validation of editable files, newer files read-only and never written back, and version 1 frozen after the user's review of the stage 1.2 decisions, at the latest before Phase 6 saves the first real project file. Architecture §5.3 and §6.1 link it, and §5 and §6 of this roadmap record it. Phase 1 stage 1.2 sub-steps C1 and C2 are committed (`3f8ee52`) and C3 is unblocked; the stage 1.2 decisions stay open to the user's review until the freeze. Phase 8 notes what the policy means for its schema changes. |
| 2026-11-27 | Phase 1 stage 1.2's code, review, and documents are done: the project file functions are in `packages/core/src/project-file/`, reviewed by attack and fixed by the Coder (gate after the fixes passing, Coder's report), and every exit criterion but the freeze checked on disk. Architecture §2, §4, §5.2, §5.3, §6.1, and §17 and the test instructions describe what landed. **Stage 1.2 awaits only the user's freeze review** (Phase 1 Q1.9); stage 1.3 may start before it. Phase 6 Q6.6 opened (what a read-only project allows). |
| 2026-11-27 | **Schema version 1 approved and frozen** by the user (Phase 1 Q1.9, approved as written): the first project file schema, with preset IDs capped at 64 characters (applied in place in `25ed1b5`, the last in-place change). From now on every model change bumps `schemaVersion` and adds a migration tested from a stored fixture. Phase 1 stage 1.2 has every exit criterion on disk and closes after an independent check of its final code and gate; Phase 1 stage 1.3 In progress with a file-level plan, Phase 1 Q1.10 open. Specification §1 states what a read-only project allows; Phase 6 Q6.6 resolved and Q6.7 opened (default durations); Phase 5 stage 5.1 gains the read-only criterion. No milestone reached. |
| 2026-11-27 | **Phase 1 stage 1.2 Complete:** the Reviewer's closing check in a fresh clone of `2bdfa42` passed (install and all six gate commands exit 0, 2 682 tests, 485 in `core`; attacks and 19 mutations, no hard violation), which also closes stage 1.1's caveat. The freeze record corrected: relaxing a rule later is not free for older apps, which cannot open a file that uses a relaxed value (Phase 1 U1, for the user); issue codes are code, not frozen. Phase 1 U2 to U4 recorded, U3 and U4 noted in Phase 6; Phase 1 Q1.11 opened (stage 1.3's transition shortening beyond specification §5.1). Architecture §5.3 states the two limits. Phase 1 stays In progress with stage 1.3. |
| 2026-11-28 | Phase 1 U1, Q1.10, and Q1.11 and Phase 6 Q6.7 answered by the user as recommended: older apps do not open files that use a relaxed value (accepted, no change); when a clip command pushes captions or narration clips onto each other, the earlier one gives way and is removed only when it would become empty ([ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md), superseding ADR-0004's overlap clauses); transitions are also shortened after adding, removing, or reordering clips; a new photo clip lasts 5 s and a new transition 1 s. Specification §3, §5.1, and §8 and architecture §5.2 updated. **Phase 1 stage 1.3's plan is ready for the Coder**, with no decision open. No milestone reached. |
| 2026-11-29 | **Phase 1 stage 1.3 Complete:** the commands and history are in `packages/core/src/commands/` and `history/` (`4d38892`, review fixes `00b0ae3`); the Reviewer's check in a fresh clone of `4d38892` passed, and every exit criterion was checked on disk. Architecture §5.2 and §6 describe the commands and history; the test instructions gain *Command tests*; a partly superseded ADR now gets a header line (architecture-docs instructions), and ADR-0004 has one naming ADR-0011; specification §5.1 states the cap of a new transition, approved by the user. **Phase 1 stage 1.4 (edit plan compiler) In progress**, its plan ready for the Coder; Phase 1 Q1.12 to Q1.15 block its Complete, not its start. Phase 4 Q4.4 moved to Phase 1 Q1.12; §7 notes the provisional audio fade lengths. No milestone reached. |
| 2026-11-30 | Phase 1 Q1.12 to Q1.15 answered by the user as recommended (equal-power crossfade and linear fades, which also resolves Phase 4 Q4.4; provisional fade lengths of 0.5, 1, and 2 s; embedded audio at any speed in the plan; a fade-out past the end of the movie left where the clip ends). **Phase 1 stage 1.4 Complete:** the edit plan compiler is in `packages/core/src/edit-plan/` (`3299cd7`, review fixes `394ae03`); the Reviewer's fresh-clone gate, oracle, and mutations passed on `3299cd7`, `394ae03`'s gate is the Coder's report, and every exit criterion was checked on disk. **Phase 1 Complete (2026-11-30);** its document is not archived while Phase 1 U3 and U4 wait for Phase 6. Architecture §7 and §10.1, the glossary, and the test instructions describe the compiler; Phase 2's handoff and Phase 4's stage 4.2 record what they consume. No milestone reached. |
| 2026-12-01 | Phase 2 Q2.4 answered by the user as recommended: the playground uses React, minimally. Phase 2 Q2.8 opened on the packages it adds and their licence check; stage 2.1 waits only for it. Phase 2 not started. |
| 2026-12-01 | Phase 2 Q2.1, Q2.2, Q2.3, Q2.5, and Q2.8 answered by the user as recommended: Zoom In — Center and the IDs `transition.blend.crossfade@1` and `panzoom.zoom-in.center@1`, a golden-frame tolerance calibrated on two GPUs, references from software GL, and React's four packages (MIT; the change stops on any other licence or an install script). **Phase 2 In progress:** stage 2.1 (engine worker and render target) In progress with a file-level plan. Phase 2 Q2.9 (Playwright's Chromium download) and Q2.10 (JSX pragma) opened. No milestone reached. |
| 2026-12-01 | Phase 2 Q2.9 and Q2.10 answered by the user as recommended: Playwright's Chromium is downloaded and installed in CI, and lint rejects `@jsxImportSource`. Stage 2.1 has no open question and stays In progress; the Coder is implementing it. No milestone reached. |
| 2026-12-01 | **Phase 2 stage 2.1 Complete:** the engine worker, its message protocol, the WebGL2 backend, the target pool, and `renderFrame` drawing the project background are in `packages/engine/src/`, and the playground (React) renders through the worker; `pnpm test:golden` now runs three browser specs and needs Playwright's Chromium. Every exit criterion checked on disk; the Reviewer's independent gate ran on a scratch export of the uncommitted tree. Five known gaps recorded for the user (Phase 2 Q2.12) and Q2.11 opened (the second GPU for calibration, before stage 2.5). Architecture §4 and §8.2, the glossary, the test instructions, and AGENTS.md updated. Phase 2 stays In progress. No milestone reached. |
| 2026-12-01 | Phase 2 stage 2.1 committed. Phase 2 Q2.11 and Q2.12 answered by the user as recommended: the second calibration GPU is an NVIDIA or AMD desktop GPU, else Chrome on the Phase 7 phone, named in stage 2.5; stage 2.1's gaps G1 to G3 go into stage 2.2, G4 into 2.5, G5 is a known limit. **Phase 2 stage 2.2 planned** (frame source, orientation, fit, clamp), waiting for Phase 2 Q2.13 (orientation contract) before its engine sub-step; Q2.14 (bar colour on a white background) and Q2.15 (what 2.2 verifies before 2.5's harness) block its Complete. No milestone reached. |
| 2026-12-01 | Phase 2 Q2.13 to Q2.15 answered by the user as recommended: decoding applies a photo's EXIF orientation and a `Rotation` turns clockwise; `fit`'s bars are the project background colour, a specification change (specification §1 and §5.2, the glossary's *Media fit*, architecture §5.2, §7, §8.3, and §9 updated); stage 2.2 checks its rotations and fits against computed pixels and stage 2.5 adds the reference PNGs. **Phase 2 stage 2.2 In progress**, its plan ready for the Coder. No milestone reached. |
| 2026-12-01 | **Phase 2 stage 2.2 Complete:** the engine's frame source interface, the orientation and fit passes, the texture clamp, and frame capture are in `packages/engine/src/` (`81f250e`, review fix `5e50212`), and the playground checks every rotation and fit, landscape and portrait, on 16:9 and 4:3 against computed pixels; `pnpm test:golden` now runs 13 browser specs. The Reviewer's gate in a fresh clone of `81f250e` passed, and every exit criterion was checked on disk. Seven known gaps recorded and Phase 2 Q2.16 opened for the user; it does not block stage 2.3. Architecture §8.1 to §8.3 and §9, the glossary (*Frame source*), the test instructions, Phase 3's handoff, and AGENTS.md updated. Phase 2 stays In progress. No milestone reached. |
| 2026-12-01 | Phase 2 Q2.16 answered by the user as recommended: stage 2.2's gaps G6 and G9 are fixed in stage 2.3, G7 and G12 are stage 2.5 exit criteria, G10 is an exit criterion of Phase 6 stage 6.1 and Phase 9 stage 9.4, G8 and G11 are known limits. **Phase 2 stage 2.3 (preset catalog and generic passes) In progress** with a file-level plan in seven Coder sessions; its first two may start, the rest wait for Phase 2 Q2.17 (the catalog's public shape), Q2.18 (the look of the crossfade and of Zoom In — Center), and Q2.19 (Pan & Zoom drawn in the fit step's one draw). No milestone reached. |
| 2026-12-02 | Phase 2 stage 2.3's first sub-step committed (`e9b70f6`). Phase 2 Q2.17 to Q2.19 answered by the user as recommended: the catalog entry point exports metadata, `isKnownPreset`, and `resolvePanZoom`, with programs on the renderer side keyed by the same IDs; the crossfade is a linear mix of sRGB values and Zoom In — Center a linear 1.25× zoom about the centre; Pan & Zoom is drawn in the fit step's one draw. Architecture §4, §8.3, and §8.4 updated; ADR-0007 holds. The rest of stage 2.3 is unblocked. No milestone reached. |
| 2026-12-02 | **Phase 2 stage 2.3 Complete:** the preset catalog (`@moviemaker/engine/catalog`) with the crossfade and Zoom In — Center, program support in the backend, the shader pass and program cache, Pan & Zoom in the fit step's draw, the first clip's crossfade from the project background, and the preset diagnostics are in `packages/engine/src/` (`e9b70f6` to `53d6095`); `pnpm test:golden` now runs 19 browser specs, `presets.spec.ts` among them. The Reviewer's gate in a fresh clone of `53d6095` passed, and every exit criterion was checked on disk. One standards violation (plan tags in new comments) is fixed in `6c3ce69`, with the review's two test fixes. Known gaps G13 to G16 recorded; Phase 2 Q2.20 (`core` types through the catalog entry point, for `ui-kit`) and Q2.21 (the gaps) opened for the user. Architecture §8.1 to §8.4, the glossary (*Diagnostic*), the test instructions, and AGENTS.md updated. Phase 2 stays In progress; stage 2.4 next. No milestone reached. |
| 2026-12-02 | Phase 2 Q2.20 and Q2.21 answered by the user as recommended: the catalog entry point re-exports `core`'s `PresetSlot`, `Rect`, and `MediaFit` as types; stage 2.3's gaps G13 and G14 go into stage 2.4, G15 is a known limit until Phase 8 stage 8.6, and G16 is covered by stage 2.5's second-GPU run (Phase 9 stage 9.5 for the phone). **Phase 2 stage 2.4 (transition compositing) In progress** with a file-level plan in six Coder sessions; no open question. |
| 2026-12-02 | **Phase 2 stage 2.4 Complete:** a transition between two clips draws the outgoing and incoming layers, each at its own timing, and crossfades them; the catalog entry point re-exports `core`'s `PresetSlot`, `Rect`, and `MediaFit` as types; a loss during a compile or a render is answered as a loss (`36f6bbb` to `11de81e`). `pnpm test:golden` now runs 25 browser specs in four files, `transitions.spec.ts` among them. The Reviewer's gate in a fresh clone of `11de81e` passed, and every exit criterion was checked on disk; no remediation needed. One process violation: `cb23cc1` changed the engine's `source/`, which the plan kept unchanged, reported but not approved by the user (Phase 2 Q2.22). Known gaps G17 to G22 recorded; Phase 2 Q2.22 to Q2.24 opened for the user. Architecture §4 and §8.1 to §8.3, the test instructions, and AGENTS.md updated. Phase 2 stays In progress; stage 2.5 next, after the second-GPU run of Q2.11 for its numbers. No milestone reached. |
| 2026-12-02 | Phase 2 Q2.22 to Q2.24 answered by the user as recommended: stage 2.4's change to the engine's `source/` is ratified; a video layer that starts after `t` draws its first frame; stage 2.4's remaining gaps go into stage 2.5 or are known limits. **Phase 2 stage 2.5 (golden-frame harness) In progress** with a file-level plan in seven Coder sessions and one run by the user on a second GPU; its first three sessions may start, the harness waits for Phase 2 Q2.25 (our own comparator and PNG codec, with three Node built-ins allowed in the playground's golden specs), the references for Q2.26 (76 PNGs committed in plain Git), and its Complete for the second-GPU run or Q2.27. No milestone reached. |
| 2026-12-02 | Phase 2 stage 2.5's first sub-step committed (`93e9233`). Phase 2 Q2.25 to Q2.27 answered by the user as recommended: the harness uses its own per-channel comparator and an in-house PNG codec, with `node:fs`, `node:path`, and `node:zlib` to be allowed in the playground's golden-frame tests and no new dependency; the 76 reference PNGs are committed in plain Git within a size budget, marked binary, without Git LFS; the user runs the second-GPU check as soon as the gate's commit exists, or else stage 2.5 closes with provisional numbers and Phase 9 stage 9.5 recalibrates (exit criterion added there). Stage 2.5's harness and references are unblocked; no open question. No milestone reached. |
| 2026-12-02 | Phase 2 stage 2.5 implemented and reviewed (`93e9233` to `a5e2ca2`): video layers limited to `[in, out)`, the golden-frame harness with its own comparator and PNG codec, `pnpm test:golden:update`, and 76 reference PNGs (285 KB in all); `pnpm test:golden` runs 82 browser tests in six spec files without `--pass-with-no-tests`. The Reviewer's gate in a fresh clone of `a5e2ca2` passed; on the Intel GPU no pixel differed from the SwiftShader references by more than 2. **Stage 2.5 stays In progress** until the remediation `3a2d909` (2026-12-03; its `pnpm test:golden` 90 passed, as reported) has its typecheck, lint, and format checks reported, G22's attack is confirmed, and the user runs the second-GPU check or says none is available (Phase 2 Q2.29). Known gaps G23 to G31 and Phase 2 Q2.28 to Q2.30 opened for the user. Architecture §4, §8.2, and §14.2, the test instructions (*Golden frames*), and AGENTS.md updated. No milestone reached. |
| 2026-12-03 | Phase 2 Q2.29 answered by the user, as recommended: the second-GPU check ran headed on an NVIDIA GeForce RTX 2060 (Direct3D11), 90 passed, and no pixel of the 76 golden-frame cases differed from the SwiftShader references by more than 2, as on the Intel GPU. Stage 2.5's calibration rule gives the final tolerance, 2 per channel and a share of 0.05 % (not the provisional 0.1 %), so **stage 2.5 stays In progress** until sub-step C7 sets it in code; the remediation's checks and G22's attack are reported. Phase 2 Q2.28 and Q2.30 stay open and block nothing. Phase 9 stage 9.5's recalibration clause no longer applies; its phone run of the preset and transition specs stays. Architecture §14.2, the test instructions, and AGENTS.md updated. No milestone reached. |
| 2026-12-03 | Phase 2 stage 2.5's sub-step C7 committed (`f652672`): the golden-frame tolerance in code is 2 per channel and 0.05 %, and no reference changed. The Reviewer's gate in a fresh clone of `54c8312` passed (4 759 tests; 90 browser tests on SwiftShader; the calibration rule recomputed and matching), and every exit criterion was checked on disk. **Phase 2 stage 2.5 Complete; Phase 2 Complete (2026-12-03).** Its document is not archived while Phase 2 Q2.28 and Q2.30 stay open with the user; neither blocks a phase, and the Phase 2 handoff lists what Phases 3 to 5 rely on and where each carried gap closes. The test instructions and AGENTS.md updated. No milestone reached (the walking skeleton is Phase 6's). |
| 2026-12-03 | Phase 2 Q2.28 and Q2.30 answered by the user, as recommended: the golden-frame tests' lint group is `apps/playground/tests/golden/**` alone (`51c32a0`), and each carried gap is recorded in the stage that closes it (Phase 1 handoff, Phase 3 handoff, Phase 9 stage 9.5, the test instructions). **The Phase 2 document is archived.** Phase 3 start review: no stage started; Phase 3 Q3.7 (probing photos), Q3.8 (the browser for decoding checks), and Q3.9 (mirrored video) opened, and Q3.2 and Q3.4 detailed; §6 lists Phase 3's approvals. Architecture §4 and the test instructions describe the narrowed group. No milestone reached. |
| 2026-12-03 | Phase 3 Q3.3, Q3.4, Q3.7, Q3.8, and Q3.9 answered by the user as recommended (two decoders and a few cached frames to start, measured; in-house fixture media in plain Git within 1 MB each and 5 MB in all; an in-house photo header reader; Google Chrome for the media specs; a mirrored video imported without its flip, with a diagnostic), and Q3.2's process accepted. Architecture §9's *Probe* row records Q3.7. **Phase 3 In progress:** stage 3.1 (adapter interfaces and browser implementation) planned, waiting for the user's approval of the draft signatures in its *Plan* (Q3.2) and for Q3.10 and Q3.11, which that plan opened. No milestone reached. |
| 2026-12-03 | Phase 3 Q3.2, Q3.10, and Q3.11 answered by the user as recommended: the six adapter interface signatures of stage 3.1 *Plan*, *B*, approved as written and frozen for the stage (a later change is a new question); the test-only `@moviemaker/platform/testing` entry point; a second Playwright project `platform` run by `pnpm test:golden`. **Phase 3 stage 3.1 In progress:** session C1 under way, uncommitted. §6 updated. No milestone reached. |
| 2026-12-03 | **Phase 3 stage 3.1 implemented** (`34a16b3` to `268fd1a`): the six platform adapter interfaces, the test-only `@moviemaker/platform/testing` entry point with fakes and contract suites, the browser implementation over OPFS and HTTP range requests, and the playground's platform check, run by a second Playwright project; `pnpm test:golden` now runs 107 browser tests (90 golden-frame, 17 platform). The Coder's gate and the Reviewer's fresh-clone gate on `268fd1a` passed. Not Complete: the contract suites run against the browser implementation in Chromium only, not in Node as the plan's criterion said (Phase 3 Q3.12), and the root exports one type beyond the approved signatures (Q3.13); the review's remediation is being committed. Known gaps G1 to G9 and Phase 3 Q3.14 recorded; Phases 5, 6, and 9 gained notes from the stage's plan. Architecture §4, §13.1, §13.5, and §14.2, the test instructions, the architecture-docs instructions, and AGENTS.md updated. No milestone reached. |
| 2026-12-04 | Phase 3 stage 3.1's review remediation landed in two rounds (`ac23b5e`, `5073a1d`): skipped contract cases reported apart from passed ones, shared cases for WR3, WR5, MA2, and KA3, the picker's rollback, and, after the Reviewer's check of `ac23b5e`, an abort during the move no longer deleting the earlier file, a missing keep-awake hook failing in every environment, and a direct wake lock probe. `pnpm test:golden` now runs 108 browser tests (90 golden-frame, 18 platform); the Coder's gate (headless, and headed with `--workers=2`) and the Reviewer's fresh-clone re-check of `5073a1d` passed. One finding remains for the user: an abort that arrives once the close has begun the move loses to it, which the frozen contract wording does not say (Phase 3 Q3.15, recommended: amend the wording). Known gaps G10 to G12 added to Phase 3 Q3.14. The test instructions and AGENTS.md updated. No milestone reached. |
| 2026-12-06 | Phase 3 Q3.12 to Q3.15 answered by the user as recommended: stage 3.1's criterion on the contract suites restated (the real implementation runs them in Chromium, its Node tests cover the same rules by hand); `PlatformUsageErrorCode` approved; stage 3.1's known gaps placed, each in the stage that closes it (Phase 3 stages 3.3 and 3.5, Phase 5 stages 5.1 and 5.3, Phase 6 stage 6.1, Phase 9 stage 9.1); the writer's `abort` wording amended to allow a `close` already replacing the name to win. **Phase 3 stage 3.1 Complete**, every exit criterion checked on disk. **Phase 3 stage 3.2 (probe and fingerprint) In progress** with a file-level plan in six Coder sessions; its first two may start, the rest wait for Phase 3 Q3.16 (Mediabunny's two `@types` dependencies), Q3.17 (Mediabunny and the fixture bytes in the playground), and Q3.18 (the Chrome media specs run by `pnpm test:golden`). Architecture §13.1 and the test instructions updated. No milestone reached. |
| 2026-12-06 | Phase 3 stage 3.2 session C1 committed (`7caea6e`); C2 under way. Phase 3 Q3.16 to Q3.18 answered by the user as recommended: Mediabunny's two `@types` dependencies approved; the playground may declare `mediabunny`, with a `tests/media/` lint group; the Chrome project `media` belongs to stage 3.2 and runs with `pnpm test:golden`, so every gate machine needs Chrome. Stage 3.2's sessions C3 to C6 unblocked; §6 updated. No milestone reached. |
| 2026-12-07 | **Phase 3 stage 3.2 implemented** (`7caea6e` to `031f658`, review remediation `6b6e628`): `media`'s `probeAsset` (Mediabunny for containers, an in-house JPEG and PNG header reader for photos) and the `fp1` fingerprint; Mediabunny 1.66.5 and its two `@types` packages installed; fifteen fixture media made in house and committed as modules; a third Playwright project `media` on Google Chrome, so `pnpm test:golden` runs 132 browser tests (90 golden-frame, 18 platform, 24 media, the phone case skipped). Mediabunny's rotation confirmed clockwise in Chrome (Phase 2 G8). The Coder's gate and the Reviewer's fresh-clone re-checks of `031f658` and `6b6e628` passed. Not Complete: the user's check on a real phone video (Phase 3 U) is open, or its waiver; Phase 3 Q3.19 (where its known gaps G13 to G23 close) blocks nothing. Architecture §4, §9, and §14.2, the glossary, the test instructions, the architecture-docs instructions, and AGENTS.md updated. No milestone reached. |
| 2026-12-07 | The user ran Phase 3's phone check U on a portrait H.264 video from a Samsung Galaxy S21 FE 5G (Android 16) in Google Chrome 158: passed (rotation 90 probed, Chrome's frame matching the clockwise turn with a difference of 0), so Phase 2 G8 is confirmed on a real recording. **Phase 3 stage 3.2 Complete**, every exit criterion checked on disk. Phase 3 Q3.19 stays open and blocks nothing. Stage 3.3 (the frame source and the decoder pool) is next, stage 3.5 beside it. AGENTS.md updated. No milestone reached. |
| 2026-12-07 | Phase 3 Q3.19 answered by the user as recommended: stage 3.2's known gaps are written into the stages that close them (Phase 3 stages 3.3 and 3.5, Phase 4 stage 4.1, the Phase 3 handoff). The commits were pushed (`b756195` to `d433620`): CI's run of `d433620` is the first of the `media` project on Linux Chrome (Phase 3 G23) and of the golden frames on Linux SwiftShader (Phase 2 G31); its result awaits the user's report. **Phase 3 stage 3.3 (video and image decoding) In progress** with a file-level plan in eight Coder sessions; C1 to C3 may start, C4 on waits for Phase 3 Q3.20 (a photo read whole, bounded, against architecture §9's *I/O* row), and Q3.21 (what "plays" means) and Q3.22 (the decoder and cache numbers, from a benchmark) block only its Complete. No milestone reached. |
| 2026-12-07 | Phase 3 Q3.20 to Q3.22 answered by the user as recommended: a photo may be read whole for decoding, up to 64 MiB and 100 million pixels, else `photo-too-large`; "plays" is a **Play** button stepping 33 333 µs per frame, each render posted after the previous one answered, with no clock and no frame dropping; the decoder and cache numbers are fixed from a benchmark run headed on Windows, after the Planner records its results. Architecture §9's *I/O*, *Image decode*, and *Probe* rows amended (video and audio never loaded whole; a photo read whole within the cap). Stage 3.3's sessions C4 to C8 unblocked (C2 under way); its Complete also needs the benchmark's table and the user's choice of values. No milestone reached. |
| 2026-12-07 | Phase 3 stage 3.3's sessions C1 to C8 committed (`e5b542c` to `a18140b`): the Mediabunny seam with a 64 MiB cap on one container read, video frame selection, cache, and decoder pool, photo decoding, `createMediaFrameSource` in `media`'s root, the Chrome decode and playback specs, and the playground's **Play** button; a decode benchmark in its own configuration (`pnpm benchmark:media`), not part of the gate. Its result is recorded (Phase 3 stage 3.3 *Result*): on Chrome 158 and an Intel GPU, healthy up to 2 frames cached behind and 2 ahead with 1 or 2 decoders, decoders starving (`decode-timeout`) from 3 and 3. Phase 3 Q3.23 (keep the provisional values and clamp the window, in a session C9) and Q3.24 (repeat on NVIDIA and the phone video in Phase 9 stage 9.5) opened. **C8's gate pending.** Stage 3.3 stays In progress. No milestone reached. |
| 2026-12-08 | Phase 3 Q3.23 and Q3.24 answered by the user as recommended: the decoder and cache values are final for Windows on Intel (2 decoders, 2 frames cached behind and 2 ahead, 64 MiB; the request timeout and the photo and container read caps as they are), and the frame source clamps the window so that one decoder never caches more than 5 frames, in session C9 (under way); the benchmark repeats on the NVIDIA desktop and with the phone video in Phase 9 stage 9.5 (written into its criteria). C8's changes to files its plan kept unchanged, which give the benchmark its own Playwright configuration, ratified. C8's gate still pending; Phase 3 stage 3.3 stays In progress. No milestone reached. |
| 2026-12-08 | **Phase 3 stage 3.3 implemented:** session C9 (`add73e0`, `374e6d8`) clamps the frame cache to 5 frames per decoder; the Reviewer's fresh clone of `374e6d8` found that the 64 MiB byte budget made 4K playback re-seek every second frame, fixed in `349ec81` by making the budget a soft cap with a floor (about 71 MiB in all at 4K, 285 MiB at 8K). The Coder's gate at `349ec81` (7 409 unit tests; 173 browser tests, 2 skipped phone cases) and the Reviewer's fresh clone of it passed. Known gaps G27 to G36 recorded; Phase 3 Q3.25 (accept the soft cap; blocks the Complete) and Q3.26 (the 100-megapixel photo cap as a product limit) opened. Stage 3.3's Complete also needs a headed run at `349ec81` or later. Architecture §4, §9, and §14.2, the glossary, the test instructions, and AGENTS.md updated. No milestone reached. |
| 2026-12-08 | Phase 3 Q3.25 and Q3.26 answered by the user as recommended: the frame cache's byte budget is a soft cap with a floor of three frames a decoder slot (about 71 MiB in all at 4K and 285 MiB at 8K) instead of a hard 64 MiB, its memory measured on devices in Phase 9 stage 9.5; the 100-megapixel photo cap is a known limit, its fate carried as Phase 8 Q8.4. Phase 9 stage 9.5's criteria gain device memory and the photo orientation cases in the WebView. A headed run of the three Playwright projects at `349ec81` passed (171 passed, 2 skipped, Intel GPU). **Phase 3 stage 3.3 Complete**, every exit criterion checked on disk; no CI result was relied on (CI's run of `d433620` still unreported). Stages 3.4 and 3.5 are next, side by side. No milestone reached. |
| 2026-12-08 | The user confirmed the placements of Phase 3's gaps G27 to G36. **Pushed:** 20 commits, `d433620..5f07b41`; the user reports every CI run green (the repository's *Actions* page, no run id recorded), among them the first of the `media` project on Linux Chrome and of the golden frames on Linux SwiftShader (the run of `d433620`): **Phase 3 G23 and Phase 2 G31 closed**, no tolerance changed. AGENTS.md *Environment* updated. **Phase 3 stages 3.4 and 3.5 planned:** stage 3.4 (the capability profile) waits for Phase 3 Q3.27 (where its parts and composite live), its Complete also for Q3.29; stage 3.5 (scheduler, caches, thumbnails) is In progress, its platform half (G4, G1, G11) free to start and its media half waiting for Q3.28. No milestone reached. |

## 9. Handoff

- **Read first:** this roadmap, then [Phase 3](phase-3-media-and-platform.md) and
  [Phase 7](phase-7-platform-prototypes.md). [Phase 0](phase-0-workspace-scaffold.md) and
  [Phase 2](phase-2-engine.md) are archived; [Phase 1](phase-1-core-model.md) is complete. The
  Phase 1 and Phase 2 handoffs list what later phases rely on.
- **Do next:** Phase 3 (media and platform) is in progress: stage 3.1 is Complete (2026-12-06),
  and stage 3.2 (probe and fingerprint) is Complete (2026-12-07), the user's check on a real
  phone video having passed; Phase 3 Q3.19 is answered. Stage 3.3 (the frame source and the
  decoder pool) is Complete (2026-12-08; `e5b542c` to `349ec81`), Phase 3 Q3.25 (the frame
  cache's byte budget a soft cap) and Q3.26 (the photo cap a known limit, Phase 8 Q8.4) answered;
  the optional phone run blocks nothing. CI ran green on the commits pushed up to `5f07b41`
  (2026-12-08; Phase 3 G23 and Phase 2 G31 closed). Stage 3.4 (the capability profile) is
  planned and waits for Phase 3 Q3.27; stage 3.5 (the scheduler, caches, and thumbnails) is In
  progress, its platform sessions C1 to C3 free to start and C4 to C8 waiting for Q3.28; the two
  may run side by side as their plans say (Phase 3 handoff). Stage 3.3 implements
  the frame source contract of architecture §8.2, including the size limit and that photos arrive
  upright. Phase 4 (audio) follows Phase 3's stages 3.2 and 3.5; Phase 5 needs Phases 2 to 4 and
  relies on `renderFrame`, `startEngineWorker`, the catalog entry point, and the golden-frame
  harness (Phase 2 handoff, *What Phase 2 gives Phases 3 to 5*). Phase 2 is Complete
  (2026-12-03) and its document archived; no question of it is open. Phases 0 and 1 are
  Complete and schema version 1 is frozen (2026-11-27). Phase 7 is under way: stage 7.1 passes on
  Windows, the Android gate has passed, and the open items are listed in the Phase 7 handoff.
