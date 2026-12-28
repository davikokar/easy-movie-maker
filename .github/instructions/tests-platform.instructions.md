---
description: "Testing conventions for platform adapters: contract suites, fakes, and the browser implementation."
applyTo: "packages/platform/**/*.test.ts, packages/platform/src/testing/**, apps/playground/tests/platform/**"
---

# Test conventions: platform

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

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
  `--workers=2` (*Browser specs*).
