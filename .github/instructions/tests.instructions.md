---
description: "Testing conventions for MovieMaker unit, golden-frame, audio, export smoke, and device tests."
applyTo: "packages/**/*.test.ts, packages/**/*.test.tsx, apps/**/*.test.ts, apps/**/*.test.tsx, apps/**/*.spec.ts, packages/**/tests/**, apps/**/tests/**, tools/**/*.test.ts"
---

# Test conventions

> **Maintenance — owner: Planner. Mode: routed.**
> If a convention here is wrong or missing, say so in your report and name the section; do not
> edit it yourself.

These rules apply to test files and complement [AGENTS.md](../../AGENTS.md).

Conventions for one area live beside this file, and VS Code attaches each one to the test files it covers.
Open only the ones your tests need. A citation such as "test instructions, *Golden frames*" names a
section in this table.

| File | Sections | Covers |
|---|---|---|
| this file | *Layout and commands*, *Unit test style*, *Test levels*, *Rules the architecture already fixes* | every test |
| [tests-core.instructions.md](tests-core.instructions.md) | *Stored project files*, *Command tests*, *Edit plan tests* | `core` |
| [tests-engine.instructions.md](tests-engine.instructions.md) | *Engine tests* | `engine` in Node, the playground's fixtures |
| [tests-golden.instructions.md](tests-golden.instructions.md) | *Browser checks*, *Golden frames* | `apps/playground/tests/golden/` |
| [tests-platform.instructions.md](tests-platform.instructions.md) | *Platform tests* | `platform` and the playground's platform check |
| [tests-media.instructions.md](tests-media.instructions.md) | *Media tests*, *Export tests in Chrome* | `media` and its Chrome specs, the export and its memory run in Chrome |
| [tests-playback.instructions.md](tests-playback.instructions.md) | *Playback tests in Chrome* (part of *Media tests* until 2026-12-28) | the preview host, preview clock, and playback controller in Chrome |
| [tests-audio.instructions.md](tests-audio.instructions.md) | *Audio tests* | `audio` |
| [tests-app-state.instructions.md](tests-app-state.instructions.md) | *app-state tests*, *app-state playback tests*, *app-state export tests* | `app-state` in Node |
| [tests-browser.instructions.md](tests-browser.instructions.md) | *Browser specs* (part of *Layout and commands* until 2026-12-28) | every Playwright spec |
| [tests-lint-rules.instructions.md](tests-lint-rules.instructions.md) | *Registering a package or app, and lint-rule tests* (part of *Layout and commands* until 2026-12-28) | `tools/lint/`, a new package or app |

Conventions for export smoke tests are added by the change that writes the first one, not invented ahead
of it.

## Layout and commands

- **Unit and audio tests are colocated** with the code: `src/**/*.test.ts` or `src/**/*.test.tsx`
  in the package or app. Vitest collects only those patterns in package and app projects. Each
  package's `tsconfig.json` excludes test files, and its `tsconfig.test.json` typechecks them. A
  file under a package's `tests/` folder would be linted but neither run nor typechecked; the
  change that adds the first one adds both.
- **Import Vitest explicitly**: `import { describe, expect, it } from 'vitest'`. No globals.
- **Test imports are allowlisted** in `eslint.config.js` (architecture §4), and the comparison is
  exact. Colocated package tests may import `vitest`, the `@moviemaker` entry points their
  package may import, the test-only entry points `packageTestEntryPoints` gives their package
  (`@moviemaker/platform/testing` for `engine`, `audio`, `media`, and `app-state`; Phase 3
  Q3.10), the third-party packages approved for their package (for `core`, `zod`; for `media`,
  `mediabunny`), and,
  by relative path, only files inside their package's `src/`. A file of
  a package outside `src/` (under `tests/` or at the package root) may import other such files by
  relative path, and its own package only by name, never by a path into `src/` (Phase 0 Q0.14,
  confirmed 2026-11-27). Inside `platform`, no file under `src/` outside `src/testing/`, tests
  included, may import `src/testing/` (the `entryIsolation` row of Q3.10). The playground allows
  `vitest` in unit tests, and one group per spec folder `tests/<key>/` (the `specs` table in
  `eslint.config.js`): `@playwright/test`, `node:fs`, `node:path`, and `node:zlib` in its
  golden-frame tests, every file under `tests/golden/` (Phase 2 Q2.25 and Q2.28), and
  `@playwright/test` alone under `tests/platform/` (Phase 3 Q3.11), `@playwright/test`,
  `node:fs`, and `node:path` under `tests/media/` (Phase 3 Q3.17), and those three with
  `node:child_process` under `tests/export-memory/` (Phase 5 stage 5.3); `react`,
  `react-dom/client`, and `mediabunny` are allowed in its source, so its unit tests and specs
  cannot import them.
  Any other file of the playground, a spec outside those folders included, counts as source to
  the allowlist, and Playwright runs only those four folders (*Browser specs*), so a browser spec
  elsewhere needs a project and a file group of its own, added by the change that brings it. A
  spec may not import the playground's `src/` by a relative path; lint cannot stop it (an app's
  path limit is its root; Phase 3 stage 3.1 G8), so review does. Any
  other specifier fails `pnpm lint`, including any other Node built-in (in package tests, every
  Node built-in, such as `node:path`) and a subpath such as `vitest/config`, until it is
  added to that file group's list. A third-party package is a new dependency and needs approval
  first (AGENTS.md *What to ask before doing*).
- **One Vitest project per package and app**, declared in the root `vitest.config.ts`, plus the
  `lint-rules` project for `tools/lint/`.
- **Every project runs in Vitest's Node environment.** For `core` this is a rule (below).
- **Commands** run from the repository root: `pnpm test` runs every Vitest project,
  `pnpm test:golden` runs the three Playwright projects (AGENTS.md *Definition of done*),
  `pnpm test:golden:update` writes missing reference images (*Golden frames*),
  `pnpm fixtures:media` regenerates the fixture media, `pnpm benchmark:media` runs the decode
  benchmark (*Media tests*), and `pnpm measure:export` runs the export's memory run (*Export tests in
  Chrome*); none of the last three is part of the gate.

## Unit test style

Established by the timing tests in `packages/core/src/timing/` (Phase 1 stage 1.1).

- **One test file per module**, next to it, with the module's kebab-case name: `frame-rate.ts`
  and `frame-rate.test.ts`.
- **A test imports public exports, types included, from the `index` that exports them**: its own
  folder's `./index`, or for another folder of the package that folder's `index` (`../model/index`).
  An internal helper, which no `index` re-exports, is imported from its module (`./schema`,
  `./micros`). So a test exercises what the package's callers get.
- **Test titles state the behaviour and the values**, such as "rounds a tie up (R1): frame 1 of
  128/1 is 7 813, not the half-even 7 812". A test that pins a rule of a plan names the rule.
- **Cases that differ only in input and expected result are an `it.each` table**, with a label
  column used in the title through `%s`.
- **An expected error is asserted by its code**, not its message:
  `expect(run).toThrow(rejectedWith('negative'))`, where `run` is a closure over the call and
  `rejectedWith(code)` returns `expect.objectContaining({ name: 'TimingError', code })`.
- **Helpers are local to the test file**: `rejectedWith`, and builders such as
  `clip(effectiveDuration, transitionInDuration)`. There is no shared test helper file, except
  `platform`'s fakes and contract helpers, `src/browser/fake-opfs.ts` (*Platform tests*), and the
  spec folders' navigation helpers (*Browser specs*).
- **A loop over many values collects the failing values in an array and asserts it equals
  `[]`**, so a failure names every value that broke the rule, not only the first.
- **`-0` is checked with `Object.is(value, 0)`.**

## Test levels

The levels and their tools are defined in architecture §14.2. Pick the lowest level that can prove
the behaviour.

| Level | Proves | Tool |
|---|---|---|
| Unit | Commands, Fit to Music, timing, soft anchors, edit plan compiler, migrations, envelopes; `app-state`'s store, document controller, autosave, recovery copy, session, playback controller, and export controller | Vitest |
| Golden frame | `renderFrame` output for every preset and pipeline step, within a tolerance | Playwright in the playground |
| Platform | Every adapter implementation and fake obeys its interface's contract suite | Vitest (fakes, Node tests); Playwright in the playground (browser implementation) |
| Media | Probe and fingerprint results on the fixture media, in Node and in a browser page and worker; how the browser draws a rotated video; the frame source's decoding and the playground playing a plan of the fixture media; the capability profile; the jobs, the caches, and prepared audio through the playground's job worker; the preview host and the preview clock on both transports; the export controller's files, cancels, and failures | Vitest; Playwright in the playground on Google Chrome |
| Audio | Mixer output at sample level: envelopes, speed mapping, levels and clipping, non-finite samples, independence from chunking, and the mix feed over a fake reader (ducking once decided); the mix ring, processor, feeder, and host over fakes; the preview clock over a fake context and host; the resampler, channel conversion, and `pcm1` format in `media` against computed signals | Vitest |
| Export smoke | Exported files have the right duration, frame count, and A/V sync | Playwright, Electron |
| Device | Behaviour on real Android devices and WebView versions | Manual and scripted |

## Rules the architecture already fixes

- **One behaviour per test**, Arrange / Act / Assert separated by blank lines. Assert on observable
  results — the returned revision, the edit plan, the rendered pixels, the mixed samples — not on
  which functions were called.
- **`core` tests run without a DOM.** `core` has no DOM or platform dependency (architecture §4), so
  its tests use Vitest's Node environment. A `core` test that needs `jsdom` means `core` broke its
  rule.
- **Time is integer microseconds** in fixtures and assertions. Do not compare durations as
  floating-point seconds; compare the integers the model stores.
- **Every command gets an undo test**: applying it and undoing it returns the original revision.
  Compound commands (Fit to Music, apply-to-all) are one undo step.
- **Every soft-anchor rule in architecture §5.2 is pinned by a unit test** — re-anchoring, clamping,
  caption shortening and removal, narration re-anchoring — because a reorder breaks them silently.
- **Every migration is tested** from a stored fixture of the previous `schemaVersion`. Fixtures are
  never edited once their schema version is frozen; they are what old project files look like.
  Schema version 1 was frozen on 2026-11-27
  ([ADR-0010](../../docs/adrs/0010-project-file-versioning-and-validation.md)).
- **Unknown presets** are tested: an unrecognised ID survives load and save, and compiles to the
  neutral fallback with a diagnostic (architecture §5.2).
- **Golden frames compare within a tolerance**, never exactly, because GPUs differ (architecture
  §8.1). A preset's reference images never change: a new preset version gets references of its
  own, and the old version's stay. A reference of a step without a preset changes only when that
  step or its fixture changes on purpose (*Golden frames*).
- **No sleeps.** Use fake timers for code you drive; poll a real clock under a bounded timeout only
  for work you cannot drive (workers, encoders, a device).
- **Device results are reported as observed only when a device test actually ran.** Emulators lack
  hardware codecs (architecture §14.2), so an emulator run does not count as device verification for
  decode, encode, or A/V sync.
