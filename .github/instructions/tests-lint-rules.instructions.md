---
description: "How to register a new package or app, and the regression tests of the dependency lint rules."
applyTo: "tools/lint/**, eslint.config.js, vitest.config.ts"
---

# Test conventions: lint rules and registration

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## Registering a package or app, and lint-rule tests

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
