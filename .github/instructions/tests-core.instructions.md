---
description: "Testing conventions for the core package: stored project files, commands and history, and the edit plan compiler."
applyTo: "packages/core/**/*.test.ts, packages/core/src/project-file/fixtures/**"
---

# Test conventions: core

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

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
