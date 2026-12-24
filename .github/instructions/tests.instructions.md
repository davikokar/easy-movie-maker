---
description: Testing conventions for MovieMaker unit, golden-frame, audio, export smoke, and device tests.
applyTo: "packages/**/*.test.ts, packages/**/*.test.tsx, apps/**/*.test.ts, apps/**/*.test.tsx, apps/**/*.spec.ts, packages/**/tests/**, apps/**/tests/**, tools/**/*.test.ts"
---

# Test conventions

> **Maintenance — owner: Planner. Mode: routed.**
> If a convention here is wrong or missing, say so in your report and name the section; do not
> edit it yourself.

These rules apply to test files and complement [AGENTS.md](../../AGENTS.md).

> **The real unit tests are those of `packages/core/src/`**: the timing tests in `timing/` (Phase 1
> stage 1.1), the project file tests in `project-file/` (stage 1.2), and the command and history
> tests in `commands/` and `history/` (stage 1.3), and the edit plan tests in `edit-plan/`
> (stage 1.4); the engine tests of `packages/engine/src/` in `protocol/`, `render/`, and `worker/`
> (Phase 2 stage 2.1), in `passes/` and `source/` (stage 2.2), and in `backend/`, `catalog/`, and
> `presets/` (stage 2.3), extended in stage 2.4 by `catalog/index.test.ts` and the compositing
> cases and in stage 2.5 by the video source-time limits; and the playground's fixture
> tests, `src/fixtures.test.ts` (stage 2.1) and `src/fixture-patterns.test.ts` (stage 2.2); and
> the platform tests of `packages/platform/src/` (Phase 3 stage 3.1): the root's checks, the
> contract suites run against the fakes in `testing/contracts.test.ts`, and the Node tests of the
> browser implementation in `browser/`; and the media tests of `packages/media/src/` (Phase 3
> stage 3.2): the result model, the fingerprint, the photo header reader, the container mapping,
> the frame rate, `probeAsset` over every fixture, and the fixture registry in `fixtures/`, with
> the playground's EXIF writer test, `src/media-fixtures/exif.test.ts`; and the frame source's
> tests (stage 3.3): frame selection, the frame cache, the decoder pool, photo decoding, the
> window clamp, and `createMediaFrameSource` over fakes, with the playground's tests of its frame
> source router, of FS1's type-level match, of the media plan, and of Play; and the capability
> profile's tests (stage 3.4): `media`'s `capabilities.test.ts`, `platform`'s
> `browser/support.test.ts`, and the playground's `src/capability-profile.test.ts` and
> `src/media-source-open.test.ts`; and the audio-level tests of `packages/audio/src/` (Phase 4
> stage 4.2): the frame arithmetic, the mixer, the mix feed, and the mix of compiled plans,
> and (stage 4.3) the mix ring, the processor, the feeder, and the preview host; and the
> `app-state` tests of `packages/app-state/src/` (Phase 5 stage 5.1): the store, the document
> controller, autosave, the recovery copy, the session's media jobs and feed path, and the
> session, with the playground's tests of its session start-up and asset platform key.
> Besides them there are only
> the placeholder tests of each other package's entry point (`src/index.test.ts`) and of the
> playground (`src/app-info.test.ts`), and the lint-rule tests in `tools/lint/`. *Layout and
> commands*, *Unit test style*, *Stored project files*, *Command tests*, *Edit plan tests*,
> *Engine tests*, *Browser checks*, *Golden frames*, *Platform tests*, *Media tests*, *Audio
> tests*, *app-state tests*, and *app-state playback tests* below are
> what these established. The six
> browser specs in `apps/playground/tests/golden/` are `engine-worker.spec.ts` (stage 2.1), a
> check of the engine worker; `sources.spec.ts` (stage 2.2), `presets.spec.ts` (stage 2.3), and
> `transitions.spec.ts` (stage 2.4), which check rendered pixels against values their own
> formulas compute; and `golden.spec.ts` and `golden-harness.spec.ts` (stage 2.5), the golden
> frames compared with reference images and the checks of that comparison. The one spec in
> `apps/playground/tests/platform/`, `platform.spec.ts` (Phase 3 stage 3.1), runs the platform
> check (*Platform tests*). In `apps/playground/tests/media/`, `media.spec.ts` (Phase 3 stage
> 3.2) runs the media check, `decode.spec.ts` and `playback.spec.ts` (stage 3.3) the decode and
> playback checks, `capabilities.spec.ts` (stage 3.4) the capability profile's check,
> `jobs.spec.ts` (stage 3.5) the job checks, `prepared-audio.spec.ts` (Phase 4 stage 4.1) the
> prepared-audio checks, `mix-preview.spec.ts` (Phase 4 stage 4.3) the preview host's checks,
> `preview-clock.spec.ts` (Phase 4 stage 4.4) the preview clock's checks,
> `playback-controller.spec.ts` (Phase 5 stage 5.2) the playback controller's checks,
> `generate.spec.ts` is the fixture generator, run only by
> `pnpm fixtures:media`, and `decode-benchmark.spec.ts` the decode benchmark, run only by
> `pnpm benchmark:media` (*Media tests*). Conventions for export smoke tests are added by the
> change that writes the first test of that level, not invented ahead of it; those for audio
> tests are in *Audio tests* (Phase 4 stage 4.2).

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
  `@playwright/test` alone under `tests/platform/` (Phase 3 Q3.11), and `@playwright/test`,
  `node:fs`, and `node:path` under `tests/media/` (Phase 3 Q3.17); `react`,
  `react-dom/client`, and `mediabunny` are allowed in its source, so its unit tests and specs
  cannot import them.
  Any other file of the playground, a spec outside those folders included, counts as source to
  the allowlist, and Playwright runs only those three folders (one project each), so a browser spec
  elsewhere needs a project and a file group of its own, added by the change that brings it. A
  spec may not import the playground's `src/` by a relative path; lint cannot stop it (an app's
  path limit is its root; Phase 3 stage 3.1 G8), so review does. Any
  other specifier fails `pnpm lint`, including any other Node built-in (in package tests, every
  Node built-in, such as `node:path`) and a subpath such as `vitest/config`, until it is
  added to that file group's list. A third-party package is a new dependency and needs approval
  first (AGENTS.md *What to ask before doing*).
- **One Vitest project per package and app**, declared in the root `vitest.config.ts`, plus the
  `lint-rules` project for `tools/lint/`.
- **Registering a new package takes four places:** `packages` in `vitest.config.ts`, its tsconfigs
  in the root `tsconfig.json`, and in `eslint.config.js` both `entryPoints` (its `exports`) and
  `allowedImports` (what it may import). **A new app takes three:** `apps` in `vitest.config.ts`,
  its tsconfigs in the root `tsconfig.json`, and `apps` in `eslint.config.js` with the third-party
  specifiers of each of its file groups. Without its `eslint.config.js` entry a package or app gets
  no dependency-rule check. A package with a second entry point also needs a row in
  `entryIsolation` in `eslint.config.js`, or nothing keeps its entry points apart inside it.
  `tools/lint/workspace-configuration.test.ts` (below) fails when a folder under `packages/` or
  `apps/` is missing from `entryPoints`, `allowedImports`, or `apps`, or when a package with
  several entry points has no `entryIsolation` row. Nothing fails when one of the other places is
  missed: a package or app missing from `vitest.config.ts` or the root `tsconfig.json`, or a new
  package missing from the hand-written table and from `packageNames` in
  `tools/lint/package-boundary.test.ts` (without which its edges and its `src/` path limit are not
  tested).
- **Lint-rule regression tests** live in `tools/lint/`, as the Vitest project `lint-rules`,
  typechecked through `tsconfig.tools.json`:
  - `package-boundary.test.ts` runs the real ESLint with the repository's `eslint.config.js` over
    code at real package and app paths, and asserts which imports are rejected, by which rule
    (`moviemaker/package-boundary`, `moviemaker/entry-isolation`, or
    `@typescript-eslint/triple-slash-reference`), and which are accepted. It holds one group per
    bypass found so far; a table, written out by hand rather than read from the configuration,
    of which package may import which entry point of another, checked in a source and a test
    file; and, for each `entryIsolation` row, every import form of every specifier that reaches
    the other entry point, in a source file, a test, a `.js` file, and a nested file, plus the
    allowed directions. For Phase 0 Q0.13 it holds, in every package, every import form of a path
    out of `src/` (from a source file, a test, and a nested file) and of a path into `src/` from
    files outside it; the same in each file extension, in `engine`; the allowed paths; and one
    test that lints every existing package and app file and expects no error from either rule.
  - `eslint-config-files.test.ts` fails if any `eslint.config.*` other than the root one exists,
    matching the name in any letter case (ESLint loads a differently cased name on Windows; on
    Linux the test is stricter than ESLint). It walks the repository and skips exactly the folders
    that `globalIgnores` in `eslint.config.js` ignores, `docs/` aside: the root `dist`,
    `packages/*/dist`, `apps/*/dist`, `apps/*/playwright-report`, `apps/*/test-results`, and the
    root `prototypes/`; plus `node_modules` at any depth and the root `.git`. It still searches
    `docs/`, so a configuration there is reported although ESLint would not use it. A test asks
    the real ESLint about 35 generated-folder paths and fails if it and the skip list disagree, so
    a change to `globalIgnores` that covers one of them fails until the skip list follows. The file
    also tests its own search on temporary folder trees.
  - `workspace-configuration.test.ts` (Phase 0 Q0.15) imports the tables that `eslint.config.js`
    exports by name and compares them with the files that decide what an import resolves to: each
    package's `exports` against its `entryPoints` row (the root to `./src/index.ts`, a subpath
    `x` to `./src/x/index.ts`, plain strings only), every folder under `packages/` and `apps/`
    against the tables, an `entryIsolation` row for every package with several entry points, the
    dependencies each `package.json` declares against its allowlist in both directions, and no
    `compilerOptions.paths` or `baseUrl` in any `tsconfig*.json` or `jsconfig*.json` at the root
    or under `packages/`, `apps/`, or `tools/`. Its checks also run on temporary folder trees. What
    it does not compare is listed in architecture §4 (*Configuration matches the tables*).
  - A change to the dependency rules or to `entryIsolation` updates or adds cases there, and a
    bypass that is found gets a rejecting case in the same change as its fix.
- **Every project runs in Vitest's Node environment.** For `core` this is a rule (below).
- **Browser specs live in `apps/playground/tests/golden/`, `apps/playground/tests/platform/`, and
  `apps/playground/tests/media/`**, as `*.spec.ts` files. `apps/playground/playwright.config.ts`
  has three projects: `chromium` (`testDir` `./tests/golden`) and `platform`
  (`./tests/platform`, Phase 3 Q3.11) on Playwright's bundled Chromium, and `media`
  (`./tests/media`, `testIgnore` `generate.spec.ts` and `decode-benchmark.spec.ts`) on Google
  Chrome (`channel: 'chrome'`,
  Phase 3 Q3.8 and Q3.18), which decodes H.264 and AAC. The fixture generator's project,
  `media-generate`, is the only project of `apps/playground/playwright.fixtures.config.ts`, and
  the decode benchmark's, `media-benchmark`, the only project of
  `apps/playground/playwright.benchmark.config.ts`
  (*Media tests*). Its `webServer` builds the playground and serves it with
  `vite preview` on
  `127.0.0.1:4173` with `--strictPort`, so a spec checks what ships and fails if the port is taken.
  Playwright's Chromium and Google Chrome must be installed first, once per machine:
  `pnpm --filter @moviemaker/playground exec playwright install chromium chrome` (CI adds
  `--with-deps`). Headless runs use SwiftShader (software GL); `--headed` uses the hardware GPU
  and needs `--workers=2`, since with the default number of workers the pages contend for the GPU
  and hit the 30 s page-load timeout (Phase 3 stage 3.1); a headed run names the three projects,
  `--project chromium --project platform --project media`, as `test:golden` does.
  A spec drives the playground through accessible names (roles and labels) and waits by polling
  under a bounded timeout, never by sleeping. A spec reads rendered pixels through the capture hook
  (*Browser checks*), not from a screenshot. Golden frames follow *Golden frames* below, the
  platform check *Platform tests*, and the media check *Media tests*.
- **A spec opens the playground with a retried first navigation** (Phase 3 stage 3.5, `7f5c3c8`):
  `gotoWithRetry(page, url?)`, or `openPlayground(browser, prepare?)`, which also closes the page
  if opening fails, never a bare `page.goto`. Google Chrome launched under load aborts its first
  navigation with `net::ERR_ABORTED` whatever the URL (reproduced 28 times in 80 launches with 20
  in parallel; never with the bundled Chromium), so the helper tries twice more on
  `net::ERR_ABORTED` or `net::ERR_CONNECTION_*` only, after the preview server answers again; any
  other error fails at once. Pages are closed with `closePage(page)`, which accepts a page never
  opened and never throws, and page hooks are null-safe, so a failed `beforeAll` reports its own
  error. The helpers are written three times, identical, because each spec folder has its own
  lint group: `tests/golden/browser.ts` (`gotoWithRetry`), `tests/media/playground.ts`, and
  `tests/platform/playground.ts` (Phase 3 G61); a change to one changes all three. Under heavier
  load pages may still time out; that is recorded as Phase 3 G65 and Q3.32, and is not answered
  by loosening an assertion. Q3.32 was answered on 2026-12-09: no `workers` or timeout change in
  `playwright.config.ts`; a recurring failure is reported with its run, and the question asked
  again.
- **Commands** run from the repository root: `pnpm test` runs every Vitest project,
  `pnpm test:golden` runs the three Playwright projects (AGENTS.md *Definition of done*),
  `pnpm test:golden:update` writes missing reference images (*Golden frames*),
  `pnpm fixtures:media` regenerates the fixture media, and `pnpm benchmark:media` runs the decode
  benchmark (*Media tests*); neither of the last two is part of the gate.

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
  spec folders' navigation helpers (*Layout and commands*).
- **A loop over many values collects the failing values in an array and asserts it equals
  `[]`**, so a failure names every value that broke the rule, not only the first.
- **`-0` is checked with `Object.is(value, 0)`.**

## Stored project files

Established by the project file tests in `packages/core/src/project-file/` (Phase 1 stage 1.2,
rule F8). A stored fixture is what a real project file of its schema version looks like.

- **A fixture is a TypeScript module under `src/`**, in `packages/core/src/project-file/fixtures/`,
  named `v<version>-<content>.ts`. It exports the exact file text as one `String.raw` template
  literal, so JSON escapes such as `\n` and `\\` stay as written. The text contains no backtick
  and no `${`. Why a module: `core`'s tests may not import `node:fs`, and no tsconfig sets
  `resolveJsonModule`.
- **Every fixture is registered** in `fixtures/index.ts` with its name and the `schemaVersion` its
  text declares. A test checks that every version up to the current one has at least one fixture
  and that each text declares the version it is registered under.
- **Only tests import fixtures.** No `index` of the package exports them.
- **A fixture is never edited once its schema version is frozen**; a later version adds its own
  fixtures beside it. Schema version 1 was frozen on 2026-11-27, so its fixtures are never edited
  ([ADR-0010](../../docs/adrs/0010-project-file-versioning-and-validation.md)).

## Command tests

Established by the command and history tests in `packages/core/src/commands/` and
`packages/core/src/history/` (Phase 1 stage 1.3). The helpers named here are local to each test
file, as *Unit test style* requires.

- **Start projects are the stored fixtures**, loaded through `parseProjectFile` from the internal
  registry `../project-file/fixtures/index`, or are built by local helpers. A fixture is never
  edited for a test; a test that needs another start project builds it with commands or helpers.
- **Inputs are deeply frozen** where a test checks that nothing is mutated: a local `deepFreeze`
  freezes the project recursively before the call, so a write throws in strict mode.
- **IDs come from a deterministic generator** passed in the context, such as a counter returning
  `id-1`, `id-2`, and so on, which also counts its calls.
- **Every applied result is checked**: `validateProject` returns no issue for its project, and,
  for a command that changes the sequence, no clip breaks the minimum clip duration.
- **Every command has an undo test through the history**: it runs through `execute`, and one
  `undo` returns the original revision by identity (`toBe`).
- **Random walks use a seeded generator written in the test** (a few lines, such as mulberry32),
  never `Math.random`, so a failing walk can be replayed from its seed; the walk checks its
  invariants after every step.

## Edit plan tests

Established by the compiler tests in `packages/core/src/edit-plan/` (Phase 1 stage 1.4). The
helpers named here are local to each test file.

- **The compile context is a local fake**, such as `makeContext(options)`: its resolver returns
  `asset:<id>` as the source unless options mark the asset missing or proxied, its preset lookup
  knows every preset unless told otherwise, and it records its calls. Choices that vary per ID
  come from a deterministic hash of the ID, never from chance, so the same arguments get the same
  answer. The context is injected, so its calls are observable results: tests assert that each
  asset is resolved once per compile and that a cached plan calls nothing.
- **Memoization is asserted by identity**: the same revision and mode return the same plan
  (`toBe`), the other mode and another compiler return other objects, an equal but distinct
  revision compiles again to an equal plan (`toStrictEqual`), and a compile that threw caches
  nothing.
- **Plain data is checked three ways**: `structuredClone(plan)` and a JSON round trip both
  `toStrictEqual` the plan, and a local walker (`notPlainData`) lists every `undefined`, function,
  non-plain object, non-finite number, and `-0`. The walker has its own test that feeds it each
  of those and expects each to be found.
- **Structural invariants are one checker** (`planProblems(project, plan)`) that returns one
  string per violation, such as segments that do not tile `[0, duration)` or an envelope outside
  its level. It runs over every stored fixture, in both modes, under several contexts (every asset
  found, every asset missing, every preset unknown), and its result is asserted to equal `[]`.
- **Every stored fixture compiles deeply frozen**, in both modes, without throwing.
- **A random walk of commands is compiled after every applied command**, from each stored
  fixture through the history, with a seeded generator and a context that mixes missing assets,
  proxies, and unknown presets: each plan, in both modes, passes the invariant and plain-data
  checkers and is memoized, and undoing everything returns the first plan by identity.
- **A provisional value is pinned by a test that names its open question**, such as "pins the
  provisional lengths: Fast 0.5 s, Medium 1 s, Slow 2 s, none 0" under `(G4, Q1.13)`, so the
  decision changes one test, deliberately.

## Engine tests

Established by the engine tests in `packages/engine/src/` and the playground's fixture test
(Phase 2 stages 2.1 to 2.5). The helpers named here are local to each test file. They run in Node,
like every Vitest project; what needs a browser is the browser specs'.

- **The GPU is a local fake `RenderBackend`** (`makeBackend`, `makeFakeGpu`) that returns plain
  `{ width, height }` targets and records each call, such as `clear:1,1,1,1`, so tests assert on
  the calls the frame made. The fake of the worker tests also loses and restores its context the
  way a browser does: with or without the loss event, and with the event dispatched later; its
  `loseDuringNext` (`'clear'` or `'create-program'`) loses the context during the next such call,
  so a test can make a render or a compile throw while the context is lost. The program cache's
  fake backend has its own `lost` switch for `isContextLost`.
- **Frame tests build plans by hand where the compiler cannot make the case.**
  `render-frame.test.ts` builds a transition segment whose own interval, the transition's, and
  each layer's all differ (`handPlan`), an outgoing layer that ended before `t`, an incoming or
  outgoing video layer that starts after `t`, and the same layer on both sides; a rig option holds the frame source's answers, so a test shows both requests made
  before either resolves. Two frames are compared by their calls with every target, texture, and
  program numbered by its order of first use (`normalised`), and the frame's own reads are pinned
  by identity (`toBe` on the pass's `u_from` and `u_to`).
- **The worker runs through a fake port**: `runEngineWorker(port, options, createBackend)` with a
  port that collects what the worker posts and delivers what the test sends. Replies are summarised
  as strings, such as `frame-ready:1` or `invalid-message:<type>`, and compared as an ordered
  list. A test waits for the worker by yielding to zero-delay timers, never by a fixed wait.
- **The WebGL2 backend is tested against a fake GL context** (`backend/webgl2.test.ts`, stage
  2.3): `makeFakeGl(options)` is a local recording fake of the WebGL2 calls the backend makes,
  returned by a fake canvas's `getContext`, so `createWebGL2Backend` runs in Node. It records each
  call as a string, such as `deleteTexture:3` or `uniform1f:u_progress:0.5`, and options make a
  call throw, a GL error or an incomplete framebuffer appear, a shader fail to compile or a program
  to link, or a program declare given uniforms; the canvas's listeners let a test dispatch the
  loss and restoration events. `OffscreenCanvas`, for the downscale's scratch canvas, is stubbed
  with `vi.stubGlobal` and restored with `vi.unstubAllGlobals()` after each test. What the fake
  cannot show, a real driver's compile and pixels, is the browser specs'. `startEngineWorker` with
  a fake canvas whose `getContext` returns `null` still checks the context attributes and
  `webgl2-unavailable`.
- **Released presets are locked** (`presets/programs.test.ts`): a table maps each preset ID to
  the SHA-256 (`crypto.subtle`, no `node:` import) of its program and framing, so changing or
  removing a released preset fails. The fix for a failure is a new preset version, never an edit
  of the table; a new preset adds its row once its look is approved.
- **Data that must be plain is walked**: catalog entries and programs are checked value by value
  (strings, finite numbers, booleans, plain objects and arrays only), deeply frozen, and equal
  after `structuredClone` and a JSON round trip.
- **The plan crosses a real channel**: the test that a plan arrives unchanged posts a plan from
  `createCompiler` through Node's global `MessageChannel`, with no `node:` import.
- **Plain data is checked with `structuredClone`**: every worker message, and every host message
  but `init`, whose canvas is transferred, survives it `toStrictEqual`.
- **Playground fixtures are typed `Project` literals** in `apps/playground/src/fixtures.ts`, not
  stored project files. `fixtures.test.ts` checks that each passes `validateProject` and compiles
  to the expected aspect, background, duration, and diagnostic codes. A fixture that needs a plan
  the compiler cannot make, such as `engine-unknown-presets` or `engine-video-limits`, compiles a
  project and then edits a copy of the plan by name in `compileFixture`, replacing a layer object
  in every segment that holds it; its test checks that only the intended fields differ and that the
  plan survives `structuredClone`. A fixture picture's size never depends on the GPU (`oversize`'s
  height follows its width, which follows the texture limit), so its references hold everywhere.
  The next change that touches `engine-unknown-presets` also runs once, in the browser, a
  10 000-character transition ID between two clips and reports that the diagnostic carries it cut
  to 64 characters (Phase 2 G22's browser half, never confirmed; accepted 2026-12-03).
- **Frames are local fakes** (`bitmap(width, height)`, `videoFrame(width, height, extra)`): plain
  objects shaped like an `ImageBitmap` (`width`, `height`) or a `VideoFrame` (`displayWidth`,
  `displayHeight`, `rotation`, `flip`) whose `close()` counts its calls. Tests assert that every
  frame is closed exactly once on each path, success and failure alike. Code under test tells the
  two kinds apart by property, never by `instanceof`, since Node has neither class.
- **The frame source is a local fake** (`makeSource(answer)`) that answers each request from a
  function, returning a frame, nothing, or throwing as the case needs, and records the requests,
  so tests assert on what was asked, such as the plan's own `media` object (`toBe`) and the source
  time at a segment's boundaries. The source time of a video layer at and beyond its ends is one
  table (`source-textures.test.ts`): long before and one microsecond before the start and at the
  start ask for `in`, inside follows the mapping, and the last microsecond, the end, and long after
  ask for `out − 1`.
- **Pure geometry is tested as tables and laws**: orientations as group elements with where each
  corner lands and the composition laws, fit and fill rectangles over sizes, rotations, odd and
  extreme outputs with invariants checked on every row (`passes/`), and the clamp at and beyond
  its limit (`source/clamp.test.ts`).
- **Fixture pictures are drawn in code** (`apps/playground/src/fixture-patterns.ts`): a coloured
  ring around four coloured quadrants, whose eight orientations all differ, with a ring colour that
  numbers a video frame. The golden frames' pictures and videos are never checked in as files;
  `fixture-patterns.test.ts` pins the pattern for even and odd sizes. The one place encoded
  pictures and videos are committed is `media`'s fixture media, as modules of bytes (*Media
  tests*).

## Browser checks

Established by `apps/playground/tests/golden/sources.spec.ts` (Phase 2 stage 2.2, Q2.15) and
extended by `presets.spec.ts` (stage 2.3), which checks Pan & Zoom, the first clip's crossfade,
unknown presets, and a context loss during a crossfade, and by `transitions.spec.ts` (stage 2.4),
which checks crossfades between two moving clips and, since stage 2.5, video layers before their
start and after their end (`engine-video-limits`). These are checks of rendered pixels against
expected values the specs compute; they stay beside the golden frames (*Golden frames*) as an
oracle that shares no code with the renderer.

- **Two shared helpers, no shared code under test.** `tests/golden/oracle.ts` restates the
  fixtures and the rules as formulas (the fixture picture, rotation, fit and fill, bars, the time
  mapping, Pan & Zoom's rectangles and progress, the crossfade's mix), with deliberate flaws a
  self-test can switch on. `tests/golden/browser.ts` opens a fixture, captures a frame, and
  compares it with the oracle's view (grid samples, edge probes, crossing probes, the tolerance
  and minimum counts). A spec imports these two and `@playwright/test`, never playground or
  engine code.
- **Pixels come from the capture hook.** While the engine view is mounted, the playground exposes
  `globalThis.moviemakerPlayground.capture(t)`, which renders `t` through the worker's `capture`
  message and resolves to `{ width, height, pixels }`, RGBA with rows top to bottom, read from the
  final target before presenting. The spec calls it through `page.evaluate` and returns the bytes as
  base64. No screenshot, page layout, or compositing lies in between, so alpha is checked too.
- **The oracle is the specs' own.** It restates the fixture picture and the rules (rotation, fit
  and fill, bars, the time mapping of architecture §7, Pan & Zoom, the crossfade) as formulas and
  imports no playground or engine code, so it does not share a bug with the code it checks.
- **Samples avoid edges; probes test them.** Grid samples count only where the formulas give one
  colour at the sample and at points a margin away on every side; the margin is at least
  `max(3, ceil(scale / 2) + 1)` output pixels, since linear magnification blends half a source
  pixel each way. A frame must yield more than a minimum number of samples. With `fit`, the
  picture's edges are then checked by exact probes on the pixel either side, each on the line
  nearest the middle where the picture is one colour for the margin beyond the edge (a zoomed
  region's edge can cut through the picture, and the colour beyond it blends in); an edge with no
  such line gets no probe, so the check also counts the edges it probed and the specs assert at
  least `MIN_FIT_EDGES` (2) wherever a probeable edge must exist. With `fill`, each
  colour boundary the crop leaves visible is checked by its **crossing**: the pure colours at the
  margin on each side, and the first pixel nearer the far colour than the near one within one
  pixel of the formula's boundary, with at least a minimum number of boundaries per frame. The
  one-pixel allowance is the rule; a failure is reported, not widened.
- **A mixed frame is checked on the grid only.** Where a transition shows two pictures at once,
  the expected colour is the oracle's mix of what each clip alone would show at `t` (its own
  Pan & Zoom progress and video frame), and a sample counts only where each picture is pure within
  its own margin, so a sharp picture is still sampled near its edges beside a magnified one; the
  grid keeps the larger margin from the frame's border. It has no single picture edge, so no edge
  or crossing probe runs on it (`checkView`'s `mixed` mode). Each transition `[s, e)` of length
  `D` is checked at `s` and `e`, one clip alone with its usual probes, and at `s + D/4`,
  `s + D/2`, `s + 3D/4`, and `e − 1` mixed. The `fit` edge count is asserted on a frame where a
  `fit` clip without Pan & Zoom shows alone, and the `fill` crossing count wherever a `fill` clip
  shows alone (`transitions.spec.ts`).
- **Tolerance 2 per channel, alpha 255.** Wider is not allowed to make a check pass; a source
  format that breaks it stops the work and is reported.
- **The check proves it can fail.** Each spec runs the oracle on a real capture with deliberate
  flaws and expects each to be rejected: a turn the other way, a mirror, the other fit, the other
  bar colour, and a one-pixel shift (`sources.spec.ts`); a `fill` crop moved by 2 pixels (both);
  Pan & Zoom reversed, ignored, or eased, `fill` drawn with bars, and the crossfade reversed or
  eased (`presets.spec.ts`); the outgoing clip frozen at the transition's start, jumped to its
  end, or zoomed over the transition's interval instead of its own, the progress reversed, the
  sides swapped, the outgoing side ignored, the incoming Pan & Zoom ignored, and a `fit` picture
  moved by 2 pixels (`transitions.spec.ts`, on `transition-panzoom`, `transition-video`, and
  `transition-crossfade`). Each
  flaw is checked at a time where it changes the pixels, and a flaw a fixture cannot show (a zoom
  flaw on a clip without Pan & Zoom) is skipped for that fixture, not counted as rejected.
- **Compare whole frames when two routes must agree.** Where two fixtures must draw the same
  thing, such as an unknown preset found by the compiler and by the engine, or a frame before and
  after a context loss, the spec compares the captured bytes for equality. Determinism is checked
  the same way: one time captured twice in a row, and again after another time in between.
- **A screenshot checks RGB only, and a drawn frame must be told from an undrawn one.** A
  screenshot is opaque whatever the canvas holds, so alpha is checked on captures; and since a
  screenshot of black cannot tell a drawn canvas from an undrawn one, the worker spec's background
  tests read a capture, and its context-loss test uses `fit-16x9`, whose frame is mostly picture
  (more than 10 % of pixels far from both black and white).

## Golden frames

Established by `apps/playground/tests/golden/golden.spec.ts` and `golden-harness.spec.ts`
(Phase 2 stage 2.5, Q2.25 to Q2.27). Architecture §14.2 describes the level.

- **Files**, all in `apps/playground/tests/golden/`: `golden-cases.ts` lists the cases as data
  (`GOLDEN_CASES`, a fixture and its times); `golden.spec.ts` has one test per fixture, which
  opens it once, captures its times in order, and reports every failing case of the fixture
  before failing; `golden.ts` holds the comparator (`compareFrames`), the tolerance, the decision
  for one case in each update mode (`decideCase`, pure), and `checkFixture`, which drives a
  fixture; `png.ts` is the PNG writer and reader on `node:zlib`; `golden-harness.spec.ts` checks
  the comparator, the codec, the update modes, the references folder, and real captures.
- **A frame is a capture** (*Browser checks*): RGBA, rows top to bottom, from the final target.
  Never a screenshot.
- **One reference per case**, `references/<fixture>-t<micros>.png`, `<micros>` the integer time
  in microseconds without separators (`caseName`, `referencePath`): `fit-16x9-t500000.png`.
  Nothing else lives in `references/`; the harness spec fails on a file no case names and on a
  case without its file.
- **Size budget:** at most 100 KB a reference and 3 MB for the folder, checked by the harness
  spec. References are committed in plain Git, marked binary in `.gitattributes`, without Git LFS.
  Fixture pictures are flat colours drawn in code (*Engine tests*), so references stay a few
  kilobytes.
- **Fixtures** are the playground's (`src/fixtures.ts`). Every pipeline step that draws and every
  preset has cases; the pass-through steps are in every frame unchanged. A new preset adds a
  fixture, its cases in `golden-cases.ts`, and their references in the same change.
- **Tolerance:** a pixel differs when any of its four channels, alpha included, differs by more
  than the channel threshold; a case passes when the differing pixels are at most the maximum
  share of its pixels, rounded down to whole pixels. The calibration on two hardware GPUs, an
  Intel and an NVIDIA one, against the SwiftShader references (Phase 2 stage 2.5, CAL2,
  2026-12-03) fixed a threshold of 2 and a share of 0.05 % (115 pixels at 640 × 360, 153 at
  640 × 480). `golden.ts` holds them as `GOLDEN_TOLERANCE` (stage 2.5's sub-step C7, `f652672`),
  and `golden-harness.spec.ts` pins the pixel limits. A case that fails is reported,
  not passed by widening the tolerance; there is no per-case tolerance.
- **Malformed input fails.** `compareFrames` rejects frames of different sizes, a pixel array
  that is not width × height × 4 bytes on either side, and frames with no pixels; `decodePng`
  refuses a header above 1 048 576 pixels before inflating. Each channel of the comparator has its
  own test.
- **Commands.** `pnpm test:golden` compares and never writes under `references/`; a missing
  reference fails with the update command in its message. `pnpm test:golden:update` runs
  `golden.spec.ts` with `--update-snapshots=missing` and writes only absent references.
  Overwriting is typed by hand, `pnpm --filter @moviemaker/playground exec playwright test
  golden.spec.ts --update-snapshots=changed` (failing references) or `=all` (every reference that
  differs at all); a reference whose pixels equal the capture is never rewritten, and the
  change's report lists every file rewritten.
- **Only SwiftShader writes.** In a writing mode a case on any renderer whose string does not
  contain `SwiftShader` fails and writes nothing (`mayWriteReferences`), so references come from
  headless runs only. Comparing runs on any renderer, headed on a hardware GPU included.
- **Failure output.** A failing case writes `<case>-actual.png`, `<case>-expected.png`, and, when
  the sizes match, `<case>-diff.png` (differing pixels red, the rest the expected picture's
  luminance at a quarter) to its output folder under `apps/playground/test-results/`, attaches
  them, and its message names the case, the renderer, the largest difference, the differing count
  and share, and the limit.
- **Statistics.** Every run writes, before asserting, `test-results/golden-stats/<fixture>.json`:
  the renderer, the tolerance, and per case its size, largest channel difference, differing count
  and share, and the histogram of each pixel's largest difference. A calibration run sends these
  back.
- **The harness proves it can fail and pass.** On real captures of six cases, compared with their
  references: a one-pixel shift each way and +3 on red fail, each shift by at least twice the
  share limit; noise of 1 or 2 per RGB channel passes; and with the most pixels the share allows
  moved by 40 the case passes, with one more it fails. The noise is added to the reference, so the
  counts are exact on any GPU. `oversize` checks only vertical shifts: a sideways shift of its one
  strip moves too few pixels (Phase 2 G23). The next change to the playground's fixtures, and at
  the latest Phase 9 stage 9.5, gives the strip vertical edges (stripes across it), makes its new
  reference with the update command, and switches its sideways shifts on (accepted 2026-12-03).
- **When a reference changes.** A preset's references never change: a new preset version gets
  fixtures and references of its own, and the old ones stay. A reference of a step without a
  preset (background, missing layer, orientation, rotation, fit, downscale) changes only in a
  change that alters that step or its fixture on purpose, with the reason in its report. A
  Playwright or Chromium upgrade that moves SwiftShader's output is a dependency change, asked for
  first, and its rewritten references are listed in its report.

## Platform tests

Established by `packages/platform/src/testing/`, `packages/platform/src/browser/*.test.ts`, and
`apps/playground/tests/platform/platform.spec.ts` (Phase 3 stage 3.1, Q3.10 and Q3.11).
Architecture §13.1 describes the interfaces; this is how an implementation of them is checked.

- **One contract suite per interface**, in `@moviemaker/platform/testing`: `mediaAccessContract`,
  `appPathsContract`, `exportSinkContract`, `keepAwakeContract`, `projectFilesContract`, and
  `assetPickerContract`, with the writer rules (WR) shared by `AppPaths` and `ExportSink`. A
  suite is plain data, `{ name, cases: { name, run(subject) }[] }`, and imports no test framework,
  so it runs in Vitest and in a browser page or worker alike. A case pins one rule of the plan and
  names it, such as `WR5` or `MA2`.
- **`runContractSuite(suite, createSubject)` runs it**: every case gets a fresh subject from
  `createSubject`; a case that throws is a failed result, never a rejection. Each result is
  `passed`, `failed`, or `skipped`, with a message, and the suite's result counts each.
- **A skip is never a pass.** A case that cannot check its rule on a subject (an optional hook the
  subject lacks, such as a way to make the device sleep) calls `skip(reason)` and is reported as
  `skipped`. Whoever runs a suite asserts the exact set of cases it expects skipped, as (name,
  reason) pairs, not only that none failed. A case checks its hooks before its environment, so a
  missing hook is never hidden by another reason to skip: the keep-awake reasons start with
  `missing hook: ` or `no wake lock: `, and no runner expects a `missing hook: ` skip. (Added by
  stage 3.1's review remediation, `ac23b5e` and `5073a1d`; before it, such cases passed
  vacuously.)
- **One fake per interface**, `createFake…` in `@moviemaker/platform/testing`, all over one
  in-memory file store (`createMemoryFiles`), so a location one fake gives is readable through the
  fake `MediaAccess`; `createFakePlatform` builds the six together. `media`, `audio`, `engine`,
  and `app-state` use these in their tests and write no fakes of their own for these interfaces.
- **The checking helpers are shared too** (Phase 3 stage 3.5, G4): `check`, `failedWith`,
  `isPlainData`, `patternBytes`, `pause`, `readAll`, `sameBytes`, `sameValue`, `succeeded`, and
  `throwsUsageError`, exported by `@moviemaker/platform/testing` and pinned by
  `contracts.test.ts`. The playground's checks import them; only `fail` is its own.
  `src/browser/fake-opfs.ts` keeps copies of three, because no file under `src/browser/` may
  import `src/testing/`.
- **Every fake passes its suite, and every suite rejects a broken fake.**
  `src/testing/contracts.test.ts` runs each suite against its fake in Node, and against broken
  fakes, each breaking one rule, which at least one case must fail. A new rule adds a case.
- **The browser implementation is checked twice.** In Node, `src/browser/*.test.ts` are
  hand-written tests of the same rules, over `src/browser/fake-opfs.ts` (a fake origin private
  file system shared by those test files, the recorded exception to *Helpers are local to the test
  file*; Phase 3 G5) and a fake `fetch` server local to `http.test.ts` that counts the bytes taken
  from each body. They cannot run the suites: no file under `src/browser/` may import
  `src/testing/` (*Layout and commands*; Phase 3 Q3.12). In Chromium, the playground's platform
  check runs the suites against the real implementation.
- **The browser support report** (`browserSupport`, Phase 3 stage 3.4) is tested in Node by
  `src/browser/support.test.ts` over hand-built global scopes passed as its `scope` argument:
  each feature removed in turn, each method check given a non-function, a missing holder, and a
  throwing getter (pinned in `4d0c77d` after three mutations survived the review), the worker
  case without `wakeLock`, nothing called, and plain data. Chrome's answer on the real page is
  checked by `capabilities.spec.ts` (*Media tests*).
- **Abort against close** (`5073a1d`; the contract wording since Phase 3 Q3.15, 2026-12-06: WR5
  and AP3). `abort` removes everything written and leaves any earlier file untouched, except that
  it may lose the race against a `close` that has already begun replacing the name: then `close`
  resolves ok with the whole new file and `abort` resolves after it. The browser writer lets an
  `abort` that arrives before the move under the name starts win (the staged file discarded,
  `close` resolving `aborted`, the earlier file untouched); once the move has started, the
  `close` wins. The
  `AppPaths` case *an abort at any point of a close* accepts either outcome and checks that the
  name never holds a partial file or none; the race against the move itself is pinned only by the
  fake-OPFS `onMove` tests in `opfs.test.ts`, since the memory fake has no move step (Phase 3
  G11).
- **Staged-file locks and the sweep** (Phase 3 stage 3.5, SW and AB; architecture §13.1). In
  Node, `src/browser/staged-locks.test.ts` pins each writer's lock order over the fake OPFS and a
  fake `LockManager` (the `locks` option of `BrowserStorageOptions`): the lock before the file,
  released only after the move or removal, on `close`, `abort`, and each failure; a lock
  request that rejects or throws refuses the writer, `io-error` and no staged file, and an
  aborted one answers `aborted` (Phase 5 stage 5.1, WL2); and
  `src/browser/staged-sweep.test.ts` the sweep: held kept, free removed, a file vanishing
  mid-sweep, a name that is no UUID left, a per-file failure counted `failed`, an abort, and
  `unsupported` without a lock manager. No case has a directory named like a UUID in `.tmp/`
  (Phase 3 G53). In Chromium: the *Browser storage* suite's abort case (before, during, and after
  a close: no staged file left, the name holding the earlier file or the whole replacement) and
  its sweep case, on the page and in the worker; the *Staged files across contexts* suite (a
  writer held in a dedicated worker kept through a sweep from the page and swept once the worker
  ends); and three `platform.spec.ts` tests over two tabs of one context (a live writer kept, a
  tab closed mid-write swept, an aborted writer leaving nothing). Chromium lists a
  `<uuid>.crswap` swap file beside an open writable's file: the checks count staged files without
  it (`stagedFileNames` in `sandbox.ts`; `tmpEntryNames` lists everything) (Phase 3 G49). A
  closed tab's or terminated worker's locks are released only when its process ends, so those
  cases poll the sweep under a bounded timeout (5 s for the worker; 60 s within a 90 s test
  timeout for the closed tab), never sleep.
- **The platform check.** The playground creates the browser platform at startup and exposes
  `globalThis.moviemakerPlayground.platformCheck()`, which runs the suites, and suites of the
  playground's own for what only a browser shows (HTTP range answers, browser storage, the
  wake lock), on the page and, for `MediaAccess` and `AppPaths`, in a dedicated worker, and
  resolves to plain results. `platform.spec.ts` calls it once in `beforeAll` and asserts, per
  suite and place, the exact number of cases, that none failed, and the exact (name, reason) pairs
  of the skipped ones. A changed case count fails until the spec's count follows, so a case
  cannot disappear silently. The counts at `7f5c3c8` (Phase 3 stage 3.5), page and worker:
  *MediaAccess* 17 and 17, *MediaAccess over HTTP* 11 and 11, *AppPaths* 27 and 27, *Browser
  storage* 10 and 10 (8 and 8 before stage 3.5); page only: *Staged files across contexts* 1,
  *ExportSink* 20, *ExportSink in the browser* 1, *ProjectFiles* 13, *AssetPicker* 5,
  *KeepAwake* 5, *KeepAwake in the browser* 1; 177 results with the environment line (172 at
  `5073a1d`).
- **The wake lock decides the keep-awake skips.** The check probes `navigator.wakeLock` itself,
  never through the code under test, and reports `granted`, `permission-denied`, or
  `unsupported` in its environment line. Headless Chromium answers `permission-denied` (the spec
  asserts it), so the four keep-awake cases that need a lock skip with `no wake lock: `; a headed
  run (`--workers=2`) answers `granted` and runs them. CI runs headless, so `KeepAwake` against a
  granted lock is checked only by the fake in Node and by headed runs (Phase 3 G12), so a change
  to the browser `KeepAwake` reports a headed run (`--workers=2`) with its gate. *ExportSink*'s
  dismissed-dialog case skips on every run: the browser export shows no dialog.
- **HTTP cases read `range-fixture.bin`**, a 256 KiB generated file that a plugin in
  `apps/playground/vite.config.ts` emits into every build; the spec also checks that
  `vite preview` answers `bytes=0-1` with `206` and `Content-Range: bytes 0-1/262144`. It ships
  in the build until the playground is published (Phase 3 G7).
- **What runs where.** `pnpm test` runs the suites against the fakes and the browser
  implementation's Node tests; `pnpm test:golden` runs the `platform` project (22 tests since
  `7f5c3c8`: 15 per suite and place, the wake lock outcome, the exact skipped set and total, the
  `206` answer, the startup platform, and the three two-tab tests; 18 from `5073a1d`). A change to a browser implementation
  in `platform` runs both (AGENTS.md *Definition of done*, step 4). A headed run needs
  `--workers=2` (*Layout and commands*).

## Media tests

Established by the tests of `packages/media/src/` and `apps/playground/tests/media/` (Phase 3
stage 3.2, Q3.4, Q3.8, Q3.17, and Q3.18; the frame source in stage 3.3; the capability profile
in stage 3.4). Architecture §9 describes the probe, the fingerprint, decoding, and the
capability profile, and §14.2 the level.

- **Fixture media are modules of bytes**, in `packages/media/src/fixtures/<name>.fixture.ts`,
  kebab-case names, each exporting one `FixtureMedia`, `{ name, made, base64 }`, where `made`
  lists what the generator was asked to make (sizes, frames and rate, rotation, flip, sample rate,
  channels, orientation). `fixtures/index.ts` registers them (`FIXTURE_MEDIA`) and decodes them
  (`fixtureBytes`). Why modules: `media`'s tests may not import `node:fs` (architecture §4). Only
  tests import fixtures; no `index` of the package exports them.
- **Provenance and budget.** Each module starts with a comment naming the generator, the command,
  the date, Chrome's version, and the OS, and saying the content is generated test patterns and
  tones. Nothing third-party goes in: the generator strips the ICC profile Chrome's JPEG encoder
  embeds. At most 1 MB a module and 5 MB in all (Q3.4); `fixtures/fixtures.test.ts` checks each
  module is registered once, names are unique, every `base64` decodes, and the sizes stay within
  990 000 characters each and 4 950 000 together. The modules are marked binary in
  `.gitattributes`, in plain Git, without Git LFS. A file of 3 MiB or more, for the fingerprint,
  is built in memory by the test, never committed.
- **Expected values come from `made`**, never from the bytes, except codec strings (`avc1.42…`
  for the Baseline H.264 asked for, `mp4a.40.2` for AAC-LC). Audio durations are checked within
  100 ms, because AAC pads to whole frames (Phase 3 G18).
- **The generator** is `apps/playground/src/media-fixtures/generate.ts` with the EXIF writer
  `exif.ts`, run in Google Chrome by `apps/playground/tests/media/generate.spec.ts` through the
  hook `moviemakerPlayground.generateFixtureMedia()`. It runs only through `pnpm fixtures:media`,
  which is `playwright test -c playwright.fixtures.config.ts`: its project `media-generate` lives
  in that configuration alone, so no run of `playwright.config.ts`, `pnpm test:golden` or a bare
  `playwright test` included, can rewrite the committed fixtures. It needs Chrome's H.264 and AAC
  encoders, so it runs on Windows or macOS, never in CI. It encodes H.264 with
  `prefer-software` and no creation time, so a rerun on the same Chrome gives the same bytes; a
  regeneration is a deliberate change whose report lists every module rewritten, and then runs
  `pnpm format`.
- **Node tests run the real Mediabunny** over `platform`'s fakes (`createMemoryFiles`,
  `createFakeMediaAccess`): every fixture probes to its expected result, and each successful probe
  makes an `Asset` that `core`'s `validateProject` accepts. `container.ts` is tested over a fake of
  `media`'s own container interface, which feeds values no real file gives. The fingerprint
  tests use a virtual `MediaAccess` local to `fingerprint.test.ts` (the memory fakes cannot hold
  1 GiB), which passes `mediaAccessContract` in the same file: the one exception to *Platform
  tests*' "no fakes of their own", recorded here. Malformed input is fed as seeded mutations
  (a mulberry32 in the test), and each must resolve to a typed result with bounded reads, never a
  throw.
- **The media check.** The playground loads the hook `moviemakerPlayground.media` on demand
  (`src/media-check.ts`): `storeMedia` writes bytes to the `data` store through the browser
  `AppPaths`, `probeMedia` probes a location on the page or in a dedicated worker
  (`media-check.worker.ts`, sharing `media-check-shared.ts`) and returns the result with the
  reader's opens, closes, and bytes read, `checkVideoTurn` compares how Chrome draws a video with
  Mediabunny's first frame turned each way, and `canDecode` asks `VideoDecoder.isConfigSupported`.
  `media.spec.ts` reads each fixture module by path with `node:fs` and takes the text between
  `base64: '` and the next `'`, a string search.
- **Counts.** `media.spec.ts` has 26 tests: the seventeen modules registered and probed, the
  environment line (Chrome's version and whether it decodes the H.264 fixture), one per fixture
  on the page and in the worker, the eight EXIF orientations, an 8 MiB photo fingerprinted from
  three mebibytes, truncated files, a missing location, an abort before and during a probe, the
  rotated fixture drawn clockwise in Chrome, and the phone case. A new fixture adds a test and
  changes the module count the first test asserts. `decode.spec.ts` has 34: the environment line;
  every frame of `video-h264-aac` and `video-h264` at its boundaries, in order, on the page and in
  the worker (4); for each of the two videos, seeded random order, before the first and past the
  last frame, backward then forward, and sequential decoding with one decoder per key frame
  interval at most (8); the rotated and mirrored videos as coded; the eight orientations;
  `photo-no-exif` and `photo-png`; a smaller `maxSize` for a photo and for a video frame (2); the
  wrong kinds, a missing file, and a wrong size; truncated files; a 1 ms timeout; `dispose` with
  requests pending; the decoder count bounded; 2 000 seeded scrub requests; the page and the
  worker giving the same pixels; the PNG with an `eXIf` orientation (its outcome annotated,
  `png eXIf`); and the phone case. `playback.spec.ts` has 7: the plan's length and Play through
  every 33 333 µs step, nothing held after Play, the captured pictures, Pause and resume, Pause
  and Play while a render is in flight, a drawn fixture through the router, and the environment
  line. `capabilities.spec.ts` has 18 (*The capability tests*), `jobs.spec.ts` 53 (*The job
  tests*), `prepared-audio.spec.ts` 16 (*The prepared-audio tests*), `mix-preview.spec.ts`
  11 (*The preview host's tests*), `preview-clock.spec.ts` 17 (*The preview clock's tests*),
  and `playback-controller.spec.ts` 19 (*The playback controller's tests*). So the `media`
  project has 201 tests, 26 + 34 + 7 + 18 + 53 + 16 + 11 + 17 + 19, and `pnpm test:golden`
  313, 90 + 22 + 201, as `playwright test --list` counts them at Phase 5 stage 5.2's
  `816f684` (180 and 292 at stage 5.1's `a649f56`; 177 and 289 at Phase 4 stage
  4.4, `220e0ec` to `561aafa`; 160 from stage 4.3's `322b47a`, 149 from stage 4.1's `e4694ca`,
  133 from Phase 3 stage 3.5's `7f5c3c8`, 83 from stage 3.4's `f6a130d`, 65 from stage 3.3's
  `349ec81`); 2 are skipped (`pnpm test:golden` 272 at
  `322b47a`, 261 at `e4694ca`, 245 at `7f5c3c8`). The sixteenth fixture, `audio-aac-stereo-20s`
  (stage 4.3), added one test to `media.spec.ts` and one to `jobs.spec.ts`, and so did the
  seventeenth, `video-h264-aac-660hz` (Phase 5 stage 5.2, Q5.57 (a)).
- **The seventeenth fixture's role.** `video-h264-aac-660hz` draws the same picture as
  `video-h264-aac` and differs only in its tone, 660 Hz instead of 440 Hz (the generator's
  optional tone frequency, default 440 Hz, so every older module is byte-identical). The
  playback hook's `crossfade` project puts the two videos one after the other with a 1 s
  crossfade, so the crossfade of their embedded audio is told apart by ear in the user's hand
  check (Phase 5 stage 5.2, H3); no spec can hear it (*Listening is by hand*).
- **The frame source's Node tests** run over fakes: `frame-select.test.ts`, `frame-cache.test.ts`,
  and `decoder-pool.test.ts` over a fake `VideoFrames` whose frames count `close` and `clone`;
  `photo-frame.test.ts` over a fake `createImageBitmap`; `frame-tuning.test.ts`, the window clamp
  at its boundary; and `frame-source.test.ts` over `createFrameSourceWith` (the injected
  dependencies, not in the root) with Vitest's fake timers. Every fake frame must be closed
  exactly once. Cases with frames of which three exceed a slot's byte share pin the soft cap's
  floor: sequential requests open one cursor (architecture §9, Phase 3 stage 3.3 PC4).
- **The decode check.** The playground loads the hook `moviemakerPlayground` decode check on
  demand (`src/decode-check.ts`, with `decode-check.worker.ts` and `decode-check-shared.ts`) and
  drives `createMediaFrameSource` directly, in a dedicated worker or on the page; each frame is
  drawn to an `OffscreenCanvas`, read back, and closed by the check. `decode-instrument.ts` wraps
  `VideoDecoder`, `VideoFrame`, `createImageBitmap`, and, since Phase 4 stage 4.1, `AudioDecoder`
  before `media` loads, to count live decoders and open and held frames; the job worker reports
  its `AudioDecoder` counts (made, open, most open at once) in its stats message. A video frame is identified by the ring the generator drew
  (the step from the ring interior's mean, each channel within 3 of the step's colour); photo
  regions compare within a mean absolute difference of 8, playback captures within 12 per
  channel. Decoded colours depend on the decoder, so there are no golden references for media
  (Phase 3 stage 3.3, T8): a failure beyond these bounds is reported, never widened.
- **Software decode.** CI's Linux Chrome decodes H.264 in software, whose YUV to RGB conversion
  moves a saturated primary by 10 to 16 in one channel over a whole quadrant; hardware decode on
  Windows stays within about 4.1 (CI's run of `6f88f6e`, 16.1 against 16). So `jobs.spec.ts`
  compares a video thumbnail's quadrants within 24 (`VIDEO_QUADRANT_TOLERANCE`) and a photo's
  within 16 (`PHOTO_QUADRANT_TOLERANCE`, photos within 12.8; `86c8980`); its ring and same-picture
  tolerances and the golden-frame tolerance are unchanged. `decode.spec.ts`'s video quadrant
  tolerance 20 (software about 15 before JPEG) and `playback.spec.ts`'s 22 are unchanged and at
  risk: a failure there is reported, as this one was. Reproduce software decode on Windows by
  launching Chrome with `--disable-gpu --disable-accelerated-video-decode`. A new video colour
  bound is set from the software path, and a mutation (a wrong turn or mirror, off by 255) must
  still fail on it.
- **The playback check.** `playback.spec.ts` stores the fixture media, loads the plan
  `media-plan` (`loadMediaPlan`), and captures through the engine worker, whose frame source is
  the router `src/frame-source-router.ts`: `fixture:` sources to the drawn fixtures (the golden
  frames unchanged), any other to `media`.
- **The capability tests** (Phase 3 stage 3.4). In Node, `capabilities.test.ts` runs
  `probeMediaCapabilities` and `checkVideoDecode` over fake WebCodecs classes passed as `codecs`
  (missing classes, throws, answers that never come, with Vitest's fake timers), including what
  is kept in memory: only definitive answers, so an `unknown` is asked again. In the playground,
  `src/capability-profile.test.ts` covers composing, summarizing, publishing, and the refused-codec
  diagnostics, and `src/media-source-open.test.ts` proves that the probe's `maxDecoders` reaches
  `createMediaFrameSource` (`openMediaSource`, `4d0c77d`). In Chrome, `capabilities.spec.ts`
  reads the profile the page publishes and the hooks `probeCapabilities`,
  `probeEngineWorkerCapabilities`, and `checkVideoDecode` of `moviemakerPlayground.media`: each
  part against the browser, the renderer part equal to the engine worker's `ready`, the page and
  the worker agreeing on definitive answers, a second probe asking nothing, and a video whose
  H.264 profile is patched to one Chrome refuses, asserted refused first so the case cannot pass
  vacuously, reported once before decoding with every reader closed. Codec answers that differ
  by machine (an absurd codec or size, AAC encoding on Linux) are asserted only as "not
  `supported`" or as present, and an `unknown` from a timeout is tolerated (Phase 3 G43, G44,
  G47).
- **The job tests** (Phase 3 stage 3.5). In Node, under `packages/media/src/jobs/`:
  `scheduler.test.ts` drives the scheduler with fake timers (the `timers` option): JS1 to JS7 as
  cases, and eight seeded walks of 2 000 jobs (concurrency 1 to 5, timeouts, dispose) checking
  after each step that no more than the limit run and at the end one outcome per caller, no
  event after it, and nothing left; `cache.test.ts` over `createFakeAppPaths` and the fake
  `MediaAccess` (names through `checkStoreName`, eviction order and its 90 %, the index lost or
  corrupt, the area wiped mid-run, a cancel at each await of a put, cut or empty JPEGs, a failed
  read that keeps the entry); `probe-job.test.ts` and `thumbnail-job.test.ts` over a counting
  `MediaAccess`, a fake frame source, and a fake imaging (zero reads without `crypto.subtle`;
  the rotation table; no upscaling; every frame closed once; a hit opening no frame source);
  `thumbnail-imaging.test.ts`; and `protocol.test.ts`, host and client over a fake port pair
  (validation, `invalid-message`, ids, `dispose`, `busy`, a dying worker, one outcome per id).
  In Chrome, `jobs.spec.ts` drives the playground's job worker (`src/media-jobs.worker.ts`,
  which wraps its `MediaAccess` to count opens and readers and answers a stats message) through
  the hook `moviemakerPlayground.jobs` (`src/media-jobs-check.ts`, loaded on demand): probe jobs
  of the seventeen fixtures equal to the page's probe; thumbnails upright and whole at 96, 192, and
  384, a video's at its tenth of a second identified by the generator's ring, the rotated video
  turned clockwise; the cache's hits, reuse of one entry for the same bytes under two locations,
  corrupt entries, a reload, the area deleted with `data` and `recovery` byte-identical, and a
  small budget's eviction; priorities, the concurrency limit, cancels (20 seeded delays) leaving
  no partial entry and no staged file, and dispose; disposing the job worker writing the recency
  index of both caches, thumbnail and prepared audio, which were not on disk before (Phase 5
  stage 5.1, G62: the test lists the `cache` store before and after `jobs.dispose` and polls for
  both index files); and a last test that every group ran and no
  page logged an error or a warning. Thumbnail colours are compared with computed values within
  stated bounds, never with references (stage 3.5, T9). Two fixed waits (150 ms and 400 ms) break
  *No sleeps* (Phase 3 G64); a new case polls instead.
- **The prepared-audio tests** (Phase 4 stage 4.1). In Node: `media`'s
  `src/prepared-audio/resampler.test.ts`, `channels.test.ts`, and `pcm-format.test.ts` check the
  pure modules against computed signals (tones and constants against their exact values away
  from the edges, any division into chunks bit-identical, 48 kHz passed through, the header's
  fields and sizes); `src/prepared-audio/source.test.ts` checks the reader (500 seeded ranges
  equal to a whole read) over `platform`'s fakes and a fake lock manager;
  `src/jobs/prepared-audio-cache.test.ts` and `cache.test.ts` the cache partition (each cache
  counts and evicts only its own prefix, a held entry never evicted);
  `src/jobs/prepared-audio-job.test.ts` the job over a fake of `media`'s audio seam
  (`openAudioSamples`), whose chunks a test builds; and `app-state`'s
  `src/prepared-audio-compat.test.ts` that `media`'s reader is assignable to `audio`'s, by types
  only (it fails `pnpm typecheck`, not `pnpm test`). In Chrome, `prepared-audio.spec.ts` (16
  tests) drives the job worker through the hook `moviemakerPlayground.jobs` (`prepareAudio`)
  and measures decoding through `moviemakerPlayground.media.measureAudio`
  (`src/media-fixtures/audio-measure.ts`): per AAC fixture, the measurement of what
  `AudioSampleSink` gives (the first timestamp 0 and an onset of at most 1 024 input frames
  asserted; the lead, the tone's end, and its phase recorded as annotations, not asserted), the
  prepared file's length (`audio-aac` 49 041 frames, `video-h264-aac` 92 160), level and
  frequency, and 200 seeded range reads; no job for `video-h264`; hits, one entry for two
  locations, the area deleted and remade bit for bit, a corrupt entry; 20 jobs, all but the
  first cancelled, leaving no staged file and no open `AudioDecoder`; each cache's budget
  evicting only its prefix; an entry open in a page reader surviving an eviction; and the last
  test that every group ran with no page error or warning. The tones' level is asserted within
  0.0005 and their frequency within 1 Hz, bounds measured on Windows, and a failure beyond them is
  reported, not widened. A reader in a worker is tested only in Node (stage 4.1 D7).
- **The preview host's tests** (Phase 4 stage 4.3). In Chrome, `mix-preview.spec.ts` (11 tests:
  five per transport and a last test that every group ran with no page error or warning)
  drives the hook `moviemakerPlayground.mixPreview` (`src/mix-preview-check.ts`), after the
  tone and `video-h264-aac` are prepared by the job worker. Each transport is a
  `test.describe` on a page of its own: on the `'port'` page every response goes through
  `page.route` and is fulfilled without the COOP and COEP headers, so the host, given no
  `transport`, chooses `'port'` at runtime; the first test asserts the served headers, the
  page's and each worker's `crossOriginIsolated`, and the transport. *Play audio* is clicked, a
  real gesture. The rules:
  - **The tap.** A second processor in the playground's worklet module, `moviemaker-mix-tap`,
    after the mix node, keeps the last 2^20 context frames it heard; `compareTap` maps an output
    window to context frames through the processor's anchor and compares it bit for bit
    (`Object.is` per sample) with the mixer's own output for the same frames, computed on the
    page by `createAudioMixer` over `createMixFeed` and a page reader. A window also needs a peak
    above 0.05, so silence cannot pass.
  - **Bracketing.** The processor's and the tap's counters are answered by different nodes'
    handlers on the audio thread, never at one instant: `counters()` reads the processor's
    stats before and after the tap's state, and the spec compares the *increases* between two
    such readings, the tap's within the processor's ± `QUANTA_TOLERANCE` (2), so the tap's start
    offset cancels (G2, C10, C11).
  - **The start-up gap.** Chrome's context clock may jump 4 or 8 quanta right after a context's
    first quantum, after which the processor's position lags the context time by that many
    quanta (G3). `compareTap` places a window at a whole-quanta gap of at least 0 within the
    tolerance of a reading, and the spec requires the same gap for every window of a test and
    records `gapQuanta`; a shift of one frame or a wrong gap fails.
  - **Restated numbers:** 48 000 frames a second and 128-frame quanta (the position advances by
    `quantaMixed × 128`, true in Chrome today; `audio` itself reads each call's length, PR2), the
    cost limit a quarter of a quantum (667 µs), the tone played for 15 s of context time, the
    seek to 576 000. The annotations record the context's state, rate, and latencies, the gap,
    the scrub's captures, and the cost of `mix`.
  - **Listening is by hand.** Playwright launches Chrome with `--mute-audio` (a default argument
    of `playwright-core`), so no spec run is audible; hearing the preview is a manual check on the
    dev server, as Phase 4 stage 4.3's *Session U's procedure* does.
  - **Under load.** A missed frame (`framesMissing` above 0) or a quanta comparison outside its
    bracket in a full parallel run is re-run and both runs reported; the thresholds are never
    loosened (stage 4.3 G1, G2). Since stage 4.4 (CT7) the spec also checks `gapQuanta`
    against the processor's `'jump'` anchors.
  - **A tone not yet prepared** (Phase 5 stage 5.1, C10), one case per transport: the host is
    armed, through the hook's `arm`, with a fixture stored but never prepared, and so a reopen
    target of the playground's session. Since Chrome is muted, the case asserts what it can
    read: the hook's feed log (the issue the host reported, once; the session's `feed`
    diagnostic; none held once the job is done; the host reopened for that fingerprint), then,
    after a seek to 0, the tap's samples equal to the mixer's (*The tap*), and no issue held or
    reported again.
- **The preview clock's tests** (Phase 4 stage 4.4). In Chrome, `preview-clock.spec.ts` (17
  tests: eight per transport, each transport a `test.describe` on its own page as in
  `mix-preview.spec.ts`, and a last test) drives the hooks `moviemakerPlayground.clockProbe`
  (`src/clock-probe.ts`) and, since Phase 5 stage 5.2, `moviemakerPlayground.playback`, the
  playback controller's hook (*The playback hook*), through the *Play movie* button, after the
  tone is prepared; the old *Play in sync* driver and its hook `syncPlay` (`src/sync-check.ts`)
  are removed, and `src/sync-play.ts` keeps only the sync pattern's flash log and the render
  delay. Per transport: the probe's refusals; the probe of the context's clock from the
  click and while the tone plays (every value an annotation, nothing asserted about it); the
  20 s sync pattern (every flash drawn, the clock's rate within 0.2 % of wall time over 10 s
  from 2 s after its first `'running'` reading, the mean flash-to-beep offset within 45 ms,
  `framesMissing` 0); a plan with no audio in `'audio'` mode and in `'system'` mode, each at
  the right rate; late frames under a 100 ms render delay (some counted late, not all, never
  two in flight, recovery after the delay); a seek and a resume; and the fallback with the
  context suspended through the hook's `suspendContext()`. The rules:
  - **Posts, not samples, are checked for order.** The driver's (since Phase 5 stage 5.2, the
    playback controller's render driver's) posted times must increase and
    never be earlier than the clock at the instant posted, with at most one render in flight;
    the page's own sampler reads the clock at instants of its own, which the clock's floor does
    not bind, so its readings are not checked for monotony (stage 4.4 C5).
  - **A hold is judged within the lead.** A reading before the clock first runs after a seek or
    a resume is judged against the window from the start time to the start time plus the
    driver's lead and one sampler interval, not against the start time exactly: the driver's
    reading for the display instant ahead of now can raise the floor a later reading at now
    gets. This weakens the two assertions at the user's choice (stage 4.4 option (A) and D5);
    the clock is unchanged. A hold outside the window fails and is reported.
  - **The resume is retried.** The host's `play()` waits 1 s for the context to run
    (`MIX_HOST_RESUME_TIMEOUT_MS`) and Chrome has taken 0.86 to 1.8 s to resume a suspended
    context, so the fallback case retries the resume for up to 10 s (`RESUME_WAIT_MS`) and
    records the time and the attempts (stage 4.4 G16).
  - **Values are recorded, few are asserted.** The latencies, the output timestamps, the
    `'jump'` anchors, `playbackStats`' underruns, the click-to-`'running'` time, the lead, and
    the offsets are annotations; a fall to `'system'` on a first start (stage 4.4 G12), a hold
    outside its window, or a posted time not later than the one before fails and stops for the
    user, never loosened.
  - **The last test counts per worker.** "The groups ran every case" reads counters kept in
    the worker that runs it: they hold only when no case failed, since Playwright starts a new
    worker after a failure, so after a failure that test's own failure says nothing more.
  - **Muted, so measured by hand too.** Under `--mute-audio` Chrome still gives output
    timestamps (its `outputLatency` 0 for about the first 0.5 s, then 0.032 to 0.04 s), so the
    spec runs; the offset heard and seen is the user's hand run on the dev server (stage 4.4
    *Session U1's procedure* and *Session U2's procedure*).
- **The playback controller's tests** (Phase 5 stage 5.2). In Chrome,
  `playback-controller.spec.ts` (19 tests) drives the playback controller through the hook
  `moviemakerPlayground.playback` and the *Play movie* button, after the 20 s tone is prepared
  by the job worker; `audio-aac` is stored but left unprepared for the feed case. Each
  transport is a `test.describe` on a page of its own, as in `mix-preview.spec.ts`, with seven
  cases: the cold start, kept first in its `describe` so that it gets the page's first play;
  the click on *Play movie* (T90: the sound on, the audio clock, a 48 000 Hz context, the
  transport, no `playing` before the clock runs); an edit during
  play (T91); a scrub during play (T92); a feeding worker that ends (T93, through `failFeeder`);
  a tone not yet prepared (T94); and `close()` (T95). Four cases run once, on the `'shared'`
  page: 200 scrub steps under a 100 ms render delay with a capture in the burst (T96), a silent
  movie played to its end and again from 0, with a 4:3 fixture view left by the controller
  (T97), a new document during play (T98), and a hidden document (T99, the wiring only: a real
  hidden tab is the user's check). The last test is "the groups ran every case". The spec
  watches the page from outside the hook (every message posted to a worker and every frame
  answer, the audio contexts made and resumed inside a click, the store's diagnostics and the
  host's issues) and reads the hook's `stateLog()`. Test titles start with the transport or
  `once:` and do not carry the plan's T numbers. The rules:
  - **The playback hook** (`src/playback-hook.ts`) is the specs' test surface and the user's
    console's: `arm(name, options)` builds one of the projects of `src/playback-projects.ts`
    (`sync`, `silent`, `tone`, `crossfade`), opens it as the document, and makes a new
    controller, so each arm starts with clean counters and a fresh context (`audio: false`
    makes one without audio ports); `started()` resolves once *Play movie*'s `play()` has
    started a run or stopped first; `play()` is the controller's, for a resume (the first run
    needs the click, a gesture); `pause`, `seek`, `beginScrub`, `scrubTo`, `endScrub`, and
    `setHidden` are the controller's commands; `edit('volume' | 'shorten' | 'transition')` is
    one store command during play (the volume edit is a command result built by hand for the
    hook alone, since `core` has no volume command: Phase 5 Q5.65 (a)); `state()`, `read()`
    (the controller's `readClock()`), `counters()`, and `stats()` (the state, counters, lead,
    clock, and the host's stats and anchors since the last `arm`) read it; `flashes()` is the
    sync pattern's flash log, `stateLog()` every change of status, scrubbing, or duration with
    the clock's reading, and `diagnostics()` the store's; `setRenderDelay(ms)` holds each
    render in the engine worker, `suspendContext()` suspends the audio context,
    `failFeeder()` ends the feeding worker as a crash does (terminated, then an `error`
    event), and `close()` disposes the controller.
  - **The last test counts per worker.** `executed` is a module-level counter, kept in the
    Playwright worker process that runs the cases. A failing case restarts the worker, so
    "the groups ran every case" then fails too, as a consequence: report the first failure,
    not that one.
  - **The cold start** of a fresh page can take longer than the preview clock's 2 s hold
    limit, and the clock then falls to `'system'` by design (Phase 5 Q5.71 (a)): the cold
    start's case accepts `'audio'`, or `'system'` only through the hold limit's fall, and the
    warm T90 asserts the audio clock. This supersedes, for that case alone, the preview
    clock's rule that a fall to `'system'` on a first start fails.
  - **Known load flakes.** Google Chrome launched under load aborting a first navigation, or
    failing a run beyond the retrying helper (Phase 3 G65), `preview-clock.spec.ts`:673 (the
    sync pattern's clock rate, Phase 5 Q5.74 (a)), and T91's window of about 150 ms around an
    edit catching one of Chrome's jump-anchor pairs on Windows (Phase 5 stage 5.2 K50) can
    fail under a full run's load. Such a run is re-run once, the failing file alone
    (`pnpm --filter @moviemaker/playground exec playwright test tests/media/<file>
    --project=media`), and both runs are reported (Phase 5 Q5.70 (a)); an assertion is never
    loosened and the worker count is not changed.
  - **Muted.** Chrome keeps `--mute-audio` (*Listening is by hand*): the specs assert what
    the page reads, and the crossfade heard and the picture's sync seen are the user's hand
    checks on the dev server (Phase 5 stage 5.2, H2 and H3).
- **A type-level mutation needs `tsc -b --force`.** After a mutation that only types can catch,
  such as one in `prepared-audio-compat.test.ts`, a plain `tsc -b` (and so `pnpm typecheck`) can
  report the project up to date from its build info and pass; run `pnpm exec tsc -b --force` to
  see the error (Phase 4 stage 4.1, the review's mutations).
- **The phone cases** (*Phase 2 G8 on a phone video* in `media.spec.ts`, *a phone video decodes
  as coded, in order, with no rotation or flip of its own* in `decode.spec.ts`) are skipped with
  their reason unless `MOVIEMAKER_PHONE_VIDEO` names a local portrait video recorded on a phone,
  by an absolute path (the command runs in `apps/playground`): `MOVIEMAKER_PHONE_VIDEO=<path> pnpm
  --filter @moviemaker/playground exec playwright test --project media -g phone` runs both. The
  video is never committed. So `pnpm test:golden` reports 2 skipped on every ordinary run.
- **The decode benchmark** is `decode-benchmark.spec.ts`, with `src/decode-benchmark*.ts` and
  its worker, over a 1920 × 1080 H.264 video encoded in memory by
  `src/media-fixtures/bench-video.ts` (never committed). It runs only through
  `pnpm benchmark:media`, which is `playwright test -c playwright.benchmark.config.ts`: project
  `media-benchmark`, Google Chrome, headed, one worker, about 25 minutes; the `media` project
  ignores the spec, so no gate runs it. With `MOVIEMAKER_PHONE_VIDEO` set it also measures the
  phone video. It writes `test-results/decode-benchmark.md` and `.json` and an annotation; its
  numbers change a constant only once the user has chosen them (Phase 3 Q3.22, Q3.23).
- **What runs where.** `pnpm test` runs `media`'s Node tests and the EXIF writer's test;
  `pnpm test:golden` runs the `media` project with the other two, on Google Chrome, so every
  machine that runs the gate needs Chrome (AGENTS.md *Definition of done*, step 4). A headed run
  names the three projects and uses `--workers=2` (*Layout and commands*).

## Audio tests

Established by the mixer and mix feed tests in `packages/audio/src/` (Phase 4 stage 4.2), the
preview host's (stage 4.3), and the preview clock's (stage 4.4). They run in Node with Vitest,
in `pnpm test`, like every unit test; the preview host and the preview clock in Chrome are
`mix-preview.spec.ts` and `preview-clock.spec.ts` (*Media tests*). The helpers named here are
local to each test file.

- **The files.** `mix-frames.test.ts` (the frame arithmetic: tables, and BigInt over seeded
  values up to `Number.MAX_SAFE_INTEGER` µs, ties included), `mixer.test.ts` (the mixer over
  plans built by hand), `mix-feed.test.ts` (the feed over a fake reader: opens, closes,
  failures, aborts, misuse, and its buffers), `mix-plan.test.ts` (plans compiled by `core`'s
  `createCompiler` from projects built in the test, fed by the feed and mixed end to end),
  `mix-ring.test.ts` (the ring's layout, writer, and reader), `mix-processor.test.ts` (with the
  `'start'` and `'jump'` anchors, jumps of 4 and 8 quanta after a start among them),
  `mix-feeder.test.ts`, `mix-preview-host.test.ts` (with `anchors()`), `preview-clock.test.ts`
  (the clock over a fake context and a fake host's anchor list, with an injected `now`:
  anchors, jumps and their gaps, stale and zero output timestamps, holds, the fall to
  `'system'`, the end, and start's refusals), and `index.test.ts` (the root's exports). The
  playground's sync driver, tested in `apps/playground/src/sync-play.test.ts` until Phase 5
  stage 5.2, was replaced by the playback controller's render driver (*app-state playback
  tests*); that file now tests the flash log and the render delay.
- **The preview host's parts run over fakes driven by hand** (stage 4.3): a fake base class
  with a port for the processor, ports whose messages the test delivers in order, a fake
  scope and timer for the feeder (through `startMixFeederWith`'s `every`), a fake audio
  context, node constructor, worker, and `MessageChannel` for the host (through
  `createMixPreviewHostWith`), and the real ring. The end-to-end cases put the real feeder and
  processor behind the host and compare the processor's samples with the mixer's over computed
  sources. The feeder's cases that depend on the transport run on both, and the private ring
  after `'port'` is compared byte for byte with the shared ring after `'shared'` (TR4).
- **Interleavings are simulated, not threaded.** `audio`'s tests may import no `node:*`
  specifier, so no `worker_threads`: in `mix-ring.test.ts` a seeded scheduler runs the writer's
  operations at every `Atomics.load` of a pull, the only points where the real threads' order
  is observable. The mixer over the ring in quanta of 1, 127, 128, 129, and 4 097 frames is
  bit-identical to the mixer over the feed.
- **Sources are computed, never recorded.** A local fake `PreparedAudioSource` gives frame `n`,
  channel `c` of each fingerprint a value in [−0.5, 0.5) hashed from the three, has a chosen
  length with zeros past it, fails or waits on demand, and counts its opens, reads, and closes;
  a local `MixSource` answers from arrays, and leaves a loud finite value in the part of the
  scratch a short pull does not fill, so a mixer reading it is seen. No reference audio is
  committed: every expectation is computed.
- **The oracle restates the rules in the test.** It recomputes each frame's time, segment
  coverage, and source frame (in BigInt in `mix-frames.test.ts` and `mixer.test.ts`) and each
  frame's bus value with `gainAt`, in plan order,
  then clips and rounds to 32-bit (`Math.fround`; the pulled samples are `Float32Array`
  values). Outputs are compared bit for bit (`Object.is` per sample), the failing frames
  collected in an array asserted to equal `[]` (*Unit test style*).
- **Chunking is tested by seeded divisions:** the same range in one call, in one-frame calls,
  and in seeded divisions whose boundaries fall on segment and ramp edges and the mixer's
  4 096-frame block, all bit-identical.
- **No allocation is tested through an injected allocator.** The mixer's buffers come from an
  allocator passed to the internal `createAudioMixerWith` (from `./mixer`, not the root); a test
  counts its calls and asserts none after a plan's first `mix` over 10 000 calls, and that every
  `pull` gets the same scratch; the processor's case counts one schedule per `plan` message over
  10 000 calls, and the feeder's `allocate` hook counts the port transport's buffers. A heap measurement is not used: `audio`'s tests may import no
  `node:*` specifier (architecture §4), so garbage collection cannot be forced. A behaviour
  visible only to the garbage collector, such as `close` dropping the feed's buffers, is checked
  by reading, not by a test.
- **Imports follow *Unit test style*:** the root's exports, types included, come from `./index`;
  internal names (`createAudioMixerWith`, `MixerAllocator`, `MAX_MIX_FRAME_END` and the other
  `mix-frames` helpers, the ring's functions, `defineMixProcessorWith`, `startMixFeederWith`,
  `createMixPreviewHostWith`) from their modules.
- **Timeouts.** A case that is fast alone but slow under the full suite's load (Phase 4 stage
  4.2 G8, `core`'s compile random walks and one `media` job case) may fail by Vitest's 5 s
  default; that run is re-run and both are reported, and no assertion is loosened. Four such
  cases have an explicit 60 s timeout since `d0afabc` (approved by the user; stage 4.3 D5).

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
`playback-controller.spec.ts` (*Media tests*, *The playback controller's tests*).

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

## Test levels

The levels and their tools are defined in architecture §14.2. Pick the lowest level that can prove
the behaviour.

| Level | Proves | Tool |
|---|---|---|
| Unit | Commands, Fit to Music, timing, soft anchors, edit plan compiler, migrations, envelopes; `app-state`'s store, document controller, autosave, recovery copy, and session | Vitest |
| Golden frame | `renderFrame` output for every preset and pipeline step, within a tolerance | Playwright in the playground |
| Platform | Every adapter implementation and fake obeys its interface's contract suite | Vitest (fakes, Node tests); Playwright in the playground (browser implementation) |
| Media | Probe and fingerprint results on the fixture media, in Node and in a browser page and worker; how the browser draws a rotated video; the frame source's decoding and the playground playing a plan of the fixture media; the capability profile; the jobs, the caches, and prepared audio through the playground's job worker; the preview host and the preview clock on both transports | Vitest; Playwright in the playground on Google Chrome |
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
