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

> Phase status only, at most 25 lines. Stage progress, commits, test counts, and answered questions
> go in the phase document, never here: every agent carries this file in its context.

**Phase 5 (playback and export) is in progress.** Its live state, what blocks it, and the
Orchestrator's starting prompt are in [Phase 5](docs/design/phase-5-playback-and-export.md) §7.
Phases 0 to 4 are complete. Phase 7 is in progress alongside; its Android decision gate passed, and
[its handoff](docs/design/phase-7-platform-prototypes.md) lists the remaining items.

The implementation plan is in the [roadmap](docs/design/roadmap.md), with one design document per
phase under `docs/design/`. The work is the **walking skeleton** (roadmap Phases 0–6, architecture
§16) and, alongside it, the **platform prototypes** that led to the Android decision gate (roadmap
Phase 7, architecture §15).

Start or resume work by naming a stage of a phase document; its *Handoff* section says what to
read first and do next. When a phase starts or finishes, the Planner updates this section.

The architecture describes the **intended** system. Not built yet: the desktop and mobile apps (only
`apps/playground` exists), `ui-kit` and `fonts` (placeholders), every `platform` implementation except
the browser one, and the stabilization, visual effects, clip fade, and caption steps of `renderFrame`.
This list is not exhaustive: a package's entry points (`src/index.ts` and the others in its `exports`)
show what it provides, so check them before stating that something exists.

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
| [Roadmap](docs/design/roadmap.md) and phase documents in `docs/design/`, except those marked `Archived` or `Closed record` beneath their title | Planner; Recorder for session results in the current phase document | routed | A stage or gate changes status, or a plan decision is taken |
| [Wireframes](docs/mockups/) | Designer | in-change | A UI structure or interaction is decided or changed |
| [UI vocabulary](.github/instructions/ui-vocabulary.instructions.md) | Designer | in-change | A named view, panel, sheet, dialog, or control is added; renames are the Designer's alone |
| [Architecture-docs instructions](.github/instructions/architecture-docs.instructions.md) | Planner | routed | The documentation process itself changes |
| [Test instructions](.github/instructions/tests.instructions.md) and the `tests-*.instructions.md` files its table lists | Planner | routed | A test convention is established or changed |
| [Agents](.github/agents/) | **User** (Planner drafts) | user-approved | An agent's role or the workflow changes; project facts inside them drift |
| [Documentation audit](.github/prompts/docs-audit.prompt.md) | Planner | routed | The audit's checks no longer match the documents |

### Reading long documents

The architecture, the roadmap, and the phase documents are too long to read whole; one phase document
can exceed a model's context. Search for headings (`^#{1,4} `) or for the term you need, then read that
range. Read a document whole only when the task is about all of it. A brief names the sections its
agent needs. The test instructions are split by area: open only the files your tests need.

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
   `baseUrl`). Audio-level tests run here too (test instructions, *Audio tests*). 10 984 tests in
   142 files at `168b1a3`, the last gate of record (2026-12-30). Under the full suite's load a few cases that are fast alone can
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
   `jobs.spec.ts`, `prepared-audio.spec.ts`, `mix-preview.spec.ts`,
   `preview-clock.spec.ts`, `playback-controller.spec.ts`, and `export.spec.ts` in
   `apps/playground/tests/media/`
   (Phase 3 Q3.18, stages 3.3 to 3.5; Phase 4 stages 4.1, 4.3, and 4.4; Phase 5 stage 5.2,
   which also moved `preview-clock.spec.ts` onto the playback controller's test hook, and stage
   5.3), so
   every machine that runs the gate needs Chrome
   (*Environment*). Since Phase 4 stage
   4.3 (Q4.21 (a)) the playground is cross-origin isolated: its `vite.config.ts` sends COOP
   `same-origin` and COEP `require-corp` on every response of `vite` and `vite preview`, so
   every spec runs isolated, and `mix-preview.spec.ts` and `preview-clock.spec.ts` strip the
   two headers with `page.route` for their `MessagePort` cases. Playwright launches Chrome with
   `--mute-audio`, so no run is audible: the preview host and the playback controller's sound
   are heard only by hand, on the dev server (test instructions, *Playback tests in Chrome*).
   359 tests listed at `168b1a3`, the last gate of record (2026-12-30): 90 `chromium`, 22
   `platform`, 247 `media`; 357 passed, headed in one run and headless with `preview-clock.spec.ts`
   re-run alone (the known flake below). 2 are skipped on every ordinary run: the phone cases of
   `media.spec.ts` and
   `decode.spec.ts`, which run only when `MOVIEMAKER_PHONE_VIDEO` names a local video (test
   instructions, *Media tests*). Known load flakes, accepted with their assertions unchanged:
   Google Chrome's aborted first navigation (Phase 3 G65), `preview-clock.spec.ts`:673 (the
   sync pattern's clock rate, Phase 5 Q5.74 (a); it failed in the headless run of stage 5.2's
   gate and passed on its re-run), the edit window of `playback-controller.spec.ts`'s T91,
   and the cold start of a fresh page beyond the preview clock's hold limit, which has its own
   case per transport (Phase 5 Q5.71 (a)). A run that fails on one of them is re-run, the file
   alone, and both runs are reported (Phase 5 Q5.70 (a)); never loosen an assertion. A headed run
   (`pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project
   chromium --project platform --project media`, *Environment*) also runs the keep-awake cases
   that need a granted wake lock, which headless Chromium refuses (Phase 3 G12), and decodes on
   the hardware GPU. Three runs are not part of the gate, each with its own configuration: the
   fixture generator, only through `pnpm fixtures:media`
   (`apps/playground/playwright.fixtures.config.ts`), the decode benchmark, only through
   `pnpm benchmark:media` (`apps/playground/playwright.benchmark.config.ts`; test instructions,
   *Media tests*), and the export's memory run, only through `pnpm measure:export`
   (`apps/playground/playwright.export-memory.config.ts`; *Environment*).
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
   tests are part of `pnpm test`, except the preview host's, the preview clock's, and the
   playback controller's in Chrome, `mix-preview.spec.ts`, `preview-clock.spec.ts`, and
   `playback-controller.spec.ts`.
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
  that retries it (test instructions, *Browser specs*). If runs still fail under load, report
  the run; do not loosen an assertion or change the worker count (Phase 3 G65, Q3.32). `pnpm fixtures:media` regenerates the committed fixture media in Google Chrome, through
  `apps/playground/playwright.fixtures.config.ts` alone; it needs Chrome's H.264 and AAC encoders,
  so it runs on Windows or macOS, never in CI, and a bare `playwright test` never runs it (test
  instructions, *Media tests*). `pnpm benchmark:media` runs the decode benchmark, about 25
  minutes, through `apps/playground/playwright.benchmark.config.ts` alone (project
  `media-benchmark`, Google Chrome, headed, one worker; the `media` project ignores its spec), and
  writes `apps/playground/test-results/decode-benchmark.md` and `.json`; it is not part of the
  gate (Phase 3 stage 3.3, BM). `pnpm measure:export` exports a long 1080p movie in headed Google
  Chrome and reads the memory of all its processes, through
  `apps/playground/playwright.export-memory.config.ts` alone; Windows only, 30 minutes of movie
  unless `MOVIEMAKER_EXPORT_MINUTES` says otherwise, and not part of the gate. It passes when the last
  minute's mean is at most 100 MB above the sixth minute's (Phase 5 Q5.131 (b)). It writes
  `apps/playground/test-results/export-memory.md`, which the next Playwright run deletes. Reference images come only from headless
  SwiftShader, made on Windows; CI's Linux SwiftShader has compared them on every run since the
  push of 2026-12-07, all green (Phase 2 G31, closed 2026-12-08 on the user's report), and a
  failure there stops for the user rather than widening the tolerance.
  `pnpm test:golden:update` writes the missing ones and refuses on any other renderer; overwriting
  existing ones is a hand-typed `--update-snapshots=changed` or `=all` run (test instructions,
  *Golden frames*). A failing case leaves its actual, expected, and diff PNGs, and every run its
  `golden-stats/` statistics, under the gitignored `apps/playground/test-results/`.
- Repository memory lives under `/memories/repo/`. Read the notes relevant to your task before
  starting, and append a short note when you learn something that would have saved time.
