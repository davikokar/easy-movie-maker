# MovieMaker — Architecture

**Status:** Draft · 23 November 2026

This document describes the technical architecture of the intended MovieMaker product on desktop and Android. It implements the capabilities in the [functional specification](moviemaker-functional-specification.md) and uses the terms defined in the [glossary](moviemaker-glossary.md). Release priorities are out of scope. Section 15 lists the risks that early prototypes must validate, and section 16 defines the first end-to-end build. Decisions with lasting impact are recorded as [architecture decision records](adrs/README.md), and each section governed by one links to it.

## 1. Goals and constraints

| Goal | Consequence for the architecture |
|---|---|
| Desktop (Windows, macOS, Linux) and Android. iOS possible later. | One TypeScript codebase for the engine, hosted by Electron on desktop and Capacitor on Android. Capacitor keeps iOS open. Android keeps a native engine as a fallback (section 13.3). |
| Offline only | All decoding, rendering, encoding, and analysis run on the device. No server components. |
| Preview matches export | Preview and export call the same renderer and the same audio mixer with the same edit plan. Preview uses proxies, so the match is in content and timing, not pixel for pixel. |
| Projects move between devices | The project model is resolution-independent, references assets by content fingerprint, and uses bundled fonts and stable preset IDs. |
| Separate desktop and mobile UIs | UIs are separate React apps. The project model, state store, engine, and media layers are shared. |
| Personal and learning project that may become open source | Prefer permissively licensed dependencies. Avoid GPL components. LGPL components run as separate processes or replaceable modules ([ADR-0006](adrs/0006-licensing-policy-for-dependencies.md)). |

## 2. Technology choices

| Concern | Choice | Notes |
|---|---|---|
| Language | TypeScript (strict) | Kotlin for Android plugins only. The TypeScript version is held to the range typescript-eslint supports. |
| UI | React | One React app per platform. |
| State | A hand-written, framework-agnostic store in `app-state`, in Zustand's style (`getState`, `subscribe`), updated immutably over `core`'s immutable revisions | Shared by both UIs. No Zustand, no Immer, and no React in `app-state`: each app writes its own React hooks over the store (section 14.1; [Phase 5](design/phase-5-playback-and-export.md) Q5.1, Q5.6). |
| Project file validation | Zod, inside `core` only | MIT, approved by the user in [Phase 1](design/phase-1-core-model.md) Q1.4; its version is in [packages/core/package.json](../packages/core/package.json). No other package or app imports it, and no Zod type leaves `core` (sections 4, 5.3). At run time it probes `new Function` once, which a strict Content Security Policy reports (section 13.2, [Phase 6](design/phase-6-desktop-shell.md) Q6.5). |
| Desktop shell | Electron | Ships its own Chromium, so WebCodecs, WebGL2, and OffscreenCanvas behave consistently on every desktop OS. |
| Android shell | Capacitor | Uses the system Android WebView (Chromium). Native features are Kotlin plugins. |
| Rendering | WebGL2 behind a backend interface | A WebGPU backend can be added later without changing the engine API. Presets are GLSL ES 3.00 and data, so a native OpenGL ES renderer can reuse them (section 8.4). |
| Video and audio codecs | WebCodecs (`VideoDecoder`, `VideoEncoder`, `AudioDecoder`, `AudioEncoder`) | Hardware-accelerated where the platform provides it. On desktop, an FFmpeg sidecar covers missing decoders and encoders (section 11). |
| Demux and mux | Mediabunny | MP4 and WebM read and write, including streaming output. MPL-2.0, a file-level copyleft that fits the licensing goal. Approved in [Phase 3](design/phase-3-media-and-platform.md) Q3.1; its version is in [packages/media/package.json](../packages/media/package.json), and only `media` and the playground declare it (section 4). |
| Audio | One mixer in TypeScript (WASM if needed), run in an `AudioWorklet` for preview and in a worker for export | Web Audio provides only the output and the preview clock (section 10). |
| Time-stretch (pitch preservation) | Signalsmith Stretch (WASM) | MIT licence. |
| Motion analysis (stabilization) | OpenCV.js (WASM) in a worker | Used only by the stabilization analysis job. |
| HEIC decoding | libheif compiled to WASM on desktop, `ImageDecoder` on Android | libheif and libde265 are LGPL and ship as a replaceable module. |
| Build | pnpm workspaces and Vite | |
| Tests | Vitest and Playwright | |
| Lint and format | ESLint with typescript-eslint, and Prettier | ESLint enforces the dependency rules that TypeScript cannot (section 4). |

Versions are recorded in the root [package.json](../package.json), the `package.json` of the package that declares a dependency, [pnpm-workspace.yaml](../pnpm-workspace.yaml), and [pnpm-lock.yaml](../pnpm-lock.yaml), not here.

**Decisions.** Hosting one TypeScript engine in Electron and Capacitor, rather than Tauri, a native Rust or C++ core, Flutter, a native Android engine, or a web app only, is recorded in [ADR-0001](adrs/0001-shared-typescript-engine-electron-capacitor.md). The native Android engine remains the fallback (section 13.3), and the playground can still be published as a Chromium-only web version (section 13.1).

## 3. System overview

```mermaid
flowchart TB
    subgraph Apps["Platform apps (not shared)"]
        DUI[Desktop UI<br/>React + Electron]
        MUI[Mobile UI<br/>React + Capacitor]
    end
    subgraph Shared["Shared packages"]
        UIK[ui-kit<br/>shared React components]
        ST[app-state<br/>store, document controller, session, playback controller]
        CORE[core<br/>project model, commands, edit plan compiler]
        ENG[engine<br/>WebGL2 renderer, presets, text]
        AUD[audio<br/>mixer, envelopes, preview host, preview clock, time-stretch]
        MED[media<br/>probe, decode, audio preparation, encode, mux, proxies, caches]
        PLAT[platform<br/>adapter interfaces]
        FONTS[fonts<br/>bundled font files, font catalog]
    end
    subgraph Native["Platform adapter implementations, injected by the apps at startup"]
        BR[Browser implementation<br/>platform/browser, for the playground]
        EL[Electron main process]
        AN[Android Kotlin plugins]
    end
    DUI --> UIK
    MUI --> UIK
    DUI --> ST
    MUI --> ST
    UIK --> ST
    UIK -->|catalog only| ENG
    UIK --> FONTS
    ST --> CORE
    ST --> ENG
    ST --> AUD
    ST --> MED
    ST --> PLAT
    ENG --> CORE
    ENG --> PLAT
    ENG --> FONTS
    AUD --> CORE
    AUD --> PLAT
    MED --> CORE
    MED --> PLAT
    ENG -.frame source implemented by.-> MED
    AUD -.PCM reader implemented by.-> MED
    PLAT -.implemented by.-> BR
    PLAT -.implemented by.-> EL
    PLAT -.implemented by.-> AN
```

Solid arrows are imports and follow the dependency rules in section 4. Dotted arrows mean "implemented by" without an import. `engine` and `audio` declare the inputs they need as their own interfaces, such as the engine's frame source and the mixer's prepared-PCM reader. `media` implements them without importing `engine` or `audio`, and `app-state` or an app's worker start-up connects the two. The apps import every package and inject the platform implementations at startup. `core`, `platform`, and `fonts` import no other workspace package.

### Data flow

```mermaid
flowchart LR
    P[Project revision] -->|compile| EP[Edit plan]
    EP --> PV[Preview<br/>proxies, realtime]
    EP --> EX[Export<br/>originals, frame by frame]
    PV --> R[renderFrame]
    EX --> R
    PV --> A[Audio mix]
    EX --> A
```

The project is the editable document. Every change produces a new **project revision**. A pure compiler turns each revision into an **edit plan**. Preview and export consume only edit plans. They never interpret the project directly ([ADR-0002](adrs/0002-edit-plan-shared-by-preview-and-export.md)).

## 4. Repository structure

```
easy-movie-maker/
├─ docs/
├─ packages/
│  ├─ core/         # model, schema, migrations, commands, timing, Fit to Music, edit plan
│  ├─ app-state/    # store, selectors, document controller, autosave and recovery copy, session, playback and export controllers
│  ├─ ui-kit/       # React components shared by both apps (thumbnails, waveforms, preset grids, property controls)
│  ├─ engine/       # renderer, generic render passes, preset catalog, text layout
│  ├─ audio/        # shared mixer, AudioWorklet host, preview clock, envelopes, prepared-audio reader interface, time-stretch
│  ├─ media/        # probing, capability checks, decode and encode pools, muxing, proxies, intermediates, thumbnails, waveforms, audio preparation and resampling
│  ├─ platform/     # adapter interfaces and a browser implementation for the playground
│  └─ fonts/        # bundled open-licensed font files and font catalog
├─ apps/
│  ├─ playground/   # browser app for engine development and golden-frame tests, optionally published as a web version
│  ├─ desktop/      # Electron main, preload, and React renderer
│  └─ mobile/       # Capacitor project, React app, Kotlin plugins
```

**Dependency rules**

- `core` has no runtime dependencies on other workspace packages, the DOM, or platform APIs. Its only third-party dependency is Zod (section 2).
- `platform` and `fonts` import no other package. The adapter interfaces therefore use their own types, not `core` types (section 13.1).
- `engine` depends on `core`, on `platform` interfaces, and on `fonts`, which it loads into its worker (section 8.5).
- `audio` and `media` depend on `core` and on `platform` interfaces. `media`'s only third-party dependency is Mediabunny (section 2).
- `engine`, `audio`, and `media` never depend on a platform implementation, and `engine` and `audio` do not import `media`. Only their tests, and those of `app-state`, may import `platform`'s test-only fakes (`@moviemaker/platform/testing`, below; [Phase 3](design/phase-3-media-and-platform.md) Q3.10). They declare the inputs they need as their own interfaces, `media` implements them without importing `engine` or `audio`, and `app-state` or an app's worker start-up connects them (section 3).
- `app-state` depends on `core`, `engine` (its root and its preset catalog), `audio`, `media`, and `platform` interfaces. It never depends on a platform implementation or on `fonts`.
- `ui-kit` depends on `app-state`, on preset catalog metadata from `engine` (never the renderer), and on `fonts` for font pickers. It holds no app layout.
- No other package imports `fonts`.
- Apps may import every package and inject platform implementations at startup.
- Presets have a single catalog in `engine`. Its metadata, such as ID, slot, kind, display name, family, parameter schema, and thumbnail, is for the UIs and `app-state`; each preset's program is on the renderer side of `engine`, keyed by the same ID (section 8.4).

**Entry points and enforcement**

- Packages are consumed as TypeScript source: each package's `exports` points at its `src/`, and there is no build per package.
- `media` has one entry point, its root: the probe and fingerprint, the frame source, the capability checks (section 9), the job worker's start function, client, and defaults, `startMediaJobWorker`, `createMediaJobClient`, and `MEDIA_JOB_DEFAULTS` (section 12), and the prepared-audio reader `createPreparedAudioSource` (section 10.2). Its scheduler, caches, locks, resampler, and job implementations are internal to it.
- `audio` has one entry point, its root. It declares the prepared-audio reader interface the mixer reads through, `PreparedAudioSource`, with the mix's rate and channels, `MIX_SAMPLE_RATE` and `MIX_CHANNELS` (section 10.2); `media`'s `createPreparedAudioSource` has the same shape under `media`'s own type names, which a type-only test in `app-state` checks against `audio`'s ([Phase 4](design/phase-4-audio.md) stage 4.1). It also exports the shared mixer, `createAudioMixer`, with its input `MixSource` and `MixPlan`, and the mix feed, `createMixFeed`, with its result and issue types (section 10.4, Phase 4 stage 4.2), and the preview host's three parts (section 10.4, Phase 4 stage 4.3): the processor definer `defineMixProcessor` with `MIX_PROCESSOR_NAME` and its scope and base types, the feeder `startMixFeeder`, and the host `createMixPreviewHost` with `chooseMixTransport`, `MixTransport`, and its option, statistics, result, and failure types; and the preview clock (section 10.3, Phase 4 stage 4.4), `createPreviewClock` with `mixFrameAt` and its context, option, reading, state, mode, fallback, and statistics types, and the processor's clock anchor type `MixPreviewAnchor`, which the host's `anchors()` returns. The root evaluates no worklet or worker global, so it loads on the page, in workers, in the worklet, and in Node; the app's own worklet module registers the processor and its own feeding worker starts the feeder (in the playground `src/mix.worklet.ts`, loaded through Vite's `?worker&url`, and `src/mix-feed.worker.ts`). Its frame arithmetic, the mixer's allocator hook, the mix ring, the preview host's message protocol, and the parts' injectable factories are internal to it.
- `app-state` has one entry point, its root: the session's start function `startAppSession` with its option and session types (`AppSessionOptions`, `AppSession`, `SessionTimers`, `StagedSweepResult`, and the media job types `JobWorker`, `MediaJob`, `MediaJobAnswer`, `MediaJobOptions`, and `MediaJobs`), the store's types (`AppStateStore`, `AppState`, `OpenDocument`, `AppNotice`, `Diagnostic`, and the answers of its edits), its selectors, the limits `NOTICE_LIMIT` and `DIAGNOSTIC_LIMIT`, and the document controller's types (`DocumentController`, `RecoveryOffer`, and its result and failure types) (sections 6 and 14.1, [Phase 5](design/phase-5-playback-and-export.md) stage 5.1); and the playback controller's factory `createPlaybackController` with its state, command, port, and statistics types (`PlaybackController`, `PlaybackState`, `PlaybackStatus`, `PlaybackOptions`, `PlaybackSession`, `PlaybackScheduler`, `PlaybackEnginePort`, `PlaybackAudioPorts`, `PlaybackFeeder`, `PlaybackSound`, `PlaybackSilence`, `PlaybackAnswer`, `PlaybackStart`, `PlaybackRefusal`, `PlaybackStats`, `PlaybackCounters`) and its constants (`PLAYBACK_LATE_AFTER_US`, `PLAYBACK_MAX_PLAY_RETRIES`, `PLAYBACK_MAX_HOST_RECOVERIES`, `PLAYBACK_FEED_POLL_MS`) (sections 8.2, 10.3, and 14.1, Phase 5 stage 5.2). An app reaches the store and the document controller only through a session; their factories, autosave, the recovery copy, the session's media jobs and feed path, and the playback controller's parts (its render driver, plan feed, and audio preview, and the factory with test seams behind `createPlaybackController`) are internal to it. It imports no React and no platform implementation: the app passes in what only an implementation provides, such as the sweep of staged files (section 13.1). The playground declares it, creates its session at start-up (`src/app-session.ts`), and creates its playback controller once the session has started (`startBrowserPlayback` in `src/app-session.ts`, over `src/playback-controller.ts`).
- Three subpath entry points make the rules above checkable: `@moviemaker/platform/browser` is the browser implementation of the platform interfaces, with `browserSupport()`, which reports which browser APIs that implementation needs and finds, for the app's capability profile (section 9, *Capabilities*), and `sweepStagedFiles()`, which removes the staged files of writers that died (section 13.1); `@moviemaker/platform/testing` holds in-memory fakes of the six interfaces, the contract suites that every implementation must pass, and the small checking helpers the suites use (`check`, `sameBytes`, `succeeded`, and others), which the playground's own browser checks reuse, for tests only (packages import it in their tests, never in their source; apps may import it, as they may every entry point); and `@moviemaker/engine/catalog` is the preset catalog's metadata with the functions over it, among them `isKnownPreset`, typed as `core`'s compile context expects (section 7), and `resolvePanZoom`, which turns a Pan & Zoom preset into its rectangles (section 5.2). It also re-exports, as types only, the `core` types its public shape uses (`PresetSlot`, `Rect`, and `MediaFit`), so `ui-kit` can name them without importing `core` and no `core` value reaches the UI bundle. It exports no program, and it is the only part of `engine` that `ui-kit` imports.
- **TypeScript** enforces two things. Through project references and each package's declared workspace dependencies, a package can import by name only the workspace packages it declares and references; TypeScript does not distinguish the entry points of a referenced package, and does not stop a relative path into another package. And `core` is compiled with a library list that has no DOM, for its source and its tests, and its source with no ambient types (its tests get Node's types). That configuration alone does not stop `core` from importing a third-party file that declares DOM or Node types, such as `typescript/lib/lib.dom` or `node`; lint does.
- **ESLint alone** enforces the rest, in [eslint.config.js](../eslint.config.js), with the rules `moviemaker/package-boundary` and `moviemaker/entry-isolation` and `@typescript-eslint/triple-slash-reference`:
  - **Allowlist.** Every specifier that is not a relative or absolute path must appear exactly in the allowlist of the file's group. Package source may import its own entry points, the `@moviemaker` entry points its rules above allow, and the third-party packages approved for it, and no Node specifier; for `core` that is `zod`, in its source and its tests. That only `core`'s `src/project-file/schema.ts` imports `zod`, so that Zod stays replaceable and none of its types reaches `core`'s exports, is a review convention: lint does not enforce it. For `media` it is `mediabunny`, in its source and its tests; that only `media`'s `src/mediabunny-input.ts` imports it, so that the rest of `media` sees the demuxer through an interface of its own, is a review convention too ([Phase 3](design/phase-3-media-and-platform.md) stage 3.2, MB1). Package tests (`*.test.*` files and `tests/`) may also import `vitest`, and the test-only entry points listed for their package in `packageTestEntryPoints`: `@moviemaker/platform/testing` for `engine`, `audio`, `media`, and `app-state`. Apps may import every package entry point, and each app lists the third-party specifiers of each of its file groups; for the playground, `react`, `react-dom/client`, and `mediabunny` in its source (every TypeScript file that no other group claims; only the fixture generator, the rotation check, the decode benchmark's material, and the audio measurement (`audio-measure.ts`, [Phase 4](design/phase-4-audio.md) stage 4.1) under `src/media-fixtures/` import `mediabunny`, a review convention, Phase 3 Q3.17), `vitest` in unit tests, one group per Playwright spec folder `tests/<key>/` (the `specs` table), each with its own list: `@playwright/test`, `node:fs`, `node:path`, and `node:zlib` in golden-frame tests (every file under `tests/golden/`), the Node modules for the harness's reference files and PNG codec ([Phase 2](design/phase-2-engine.md) Q2.25 and Q2.28), and `@playwright/test` alone in the platform check (every file under `tests/platform/`; [Phase 3](design/phase-3-media-and-platform.md) Q3.11), and `@playwright/test`, `node:fs`, and `node:path` in the media check (every file under `tests/media/`), which reads `media`'s fixture modules by path (Phase 3 Q3.17); `@playwright/test` in the three Playwright configurations (`playwright.config`, the fixture generator's `playwright.fixtures.config`, and the decode benchmark's `playwright.benchmark.config`) and `vite` in the Vite configuration; so its unit tests and specs cannot import React. Any other playground file, such as a spec outside those folders, is source to the allowlist. A spec cannot be stopped by lint from importing the playground's `src/` by a relative path, since an app's path limit is the app root (Phase 3 stage 3.1, G8); review keeps it out. Its worker file, `src/engine.worker.ts`, is source too: lint allows it React and does not keep DOM-only APIs out of it, which typecheck there because the app has the DOM library. The comparison is exact: a subpath (`vite/client`), another letter case, a trailing slash, or a `..` segment is a different specifier and fails until it is listed. So `engine`, `audio`, and `media` cannot import `@moviemaker/platform/browser`, `ui-kit` cannot import the `engine` root, and a new third-party or Node import needs an allowlist edit; for a third-party package that edit accompanies the approval [AGENTS.md](../AGENTS.md) requires.
  - **Paths.** A relative or absolute specifier fails if it contains a `node_modules` segment, or if it resolves outside the folder the file may reach, before or after symbolic links are resolved. For a file under a package's `src/`, tests included, that folder is the package's own `src/`; for any other file, it is its package or app root. A backslash is read as a separator on every host. A Windows drive path such as `C:/…` starts with neither `.` nor `/`, so it is not read as a path: the allowlist rejects it as a specifier.
  - **Entry isolation.** Inside a package, the entry point that more packages may import must not reach the other one. The `entryIsolation` table lists rows, each saying that the files of its `from` part (a folder of the package, or a folder minus one subfolder) may not import its `to` part by path or its entry point by name; a package may have several rows, each with its own `from`, and `moviemaker/entry-isolation` enforces them. A package's rows share one ESLint block, because ESLint keeps only the last options of a rule for a file and a file can fall under two rows. The rows: files under `platform`'s `src/` outside `src/browser/` may not import `src/browser/` or `@moviemaker/platform/browser`; files under `platform`'s `src/` outside `src/testing/`, the browser implementation and its tests included, may not import `src/testing/` or `@moviemaker/platform/testing` (Phase 3 Q3.10), so the contract suites run against the browser implementation only from the playground (Phase 3 Q3.12); and files under `engine`'s `src/catalog/` may not import the rest of `engine`'s `src/` or `@moviemaker/engine`. The other direction stays allowed: the browser implementation and the fakes import the interfaces, and the renderer reads the catalog. The rule checks the same import forms as the allowlist, resolves a path before and after symbolic links, and covers TypeScript and JavaScript files under the protected folder, tests included. It checks each import on its own and does not follow a chain of imports. Chains are still covered: a file under `src/` can reach by path only its own `src/` (*Paths* above), where the rows cover every protected file, and the dependency rules above have no cycle, so no package that a protected file may import by name leads back into its package. Files of a package outside `src/`, such as under its `tests/` folder or at its root, may not import their own package's `src/` by a relative or absolute path, so they import their package by name, which the allowlist allows for every one of its entry points. The rows do not apply to those files, because nothing under `src/` can import them.
  - **Directives.** `lib`, `path`, and `types` triple-slash directives are forbidden in package and app files, so none can add the DOM library, ambient types, or another package's files.
  - **Coverage.** The allowlist and path checks cover TypeScript files anywhere in a package or app, and JavaScript files (`.js`, `.jsx`, `.mjs`, `.cjs`) under its `src/` and `tests/` and in the app configuration files it lists. In a package, the check against paths into its own `src/` covers TypeScript and JavaScript files everywhere outside `src/`. Inline configuration comments are ignored in those files, so an `eslint-disable` comment cannot switch the rules off. Only `dist` at the root and at each package and app root, and `playwright-report` and `test-results` at each app root, are ignored. JavaScript files elsewhere in a package or app are not checked by the allowlist: such a file can import anything. Package source cannot import one, because its paths stay in `src/`; app source can, by a relative path such as `../leak.js`, which stays inside the app.
- Both rules check static imports and exports, `import()`, `import type` and `typeof import()`, `import x = require()`, and `require()`, when the specifier is a string literal or a template literal without expressions. Any other specifier is skipped, including a computed one and a string behind a type assertion (`'…' as string`). They do not check other ways of naming a module or path: `declare module` with a specifier, `import.meta.resolve`, `import.meta.glob`, `new URL(…, import.meta.url)`, `vi.mock`, `vi.importActual`, `require.resolve`, and `createRequire`. An `@jsxImportSource` pragma, which would make compiled JSX import `<x>/jsx-runtime` now that the playground's tsconfigs set `jsx` to `react-jsx`, is rejected separately: ESLint's `no-warning-comments` fails any comment that contains it, in any package or app file ([Phase 2](design/phase-2-engine.md) Q2.10). The two rules check imports, not globals: test files get Node's types, so Node globals such as `process` type-check there. They do not examine the imports inside third-party packages. A query or hash suffix on a specifier is not a way around them: TypeScript and Vite resolve the specifier to the same file.
- **One configuration.** ESLint uses the nearest `eslint.config.*` above each linted file, so a configuration file inside a package, an app, or one of their folders would replace the root configuration there and switch these rules off without an error. A unit test in `tools/lint/` fails when any `eslint.config.*` other than the root one exists in the repository. It matches the file name in any letter case, because ESLint loads a configuration whose name differs only in case on Windows; on a case-sensitive file system, as on Linux, the test is therefore stricter than ESLint. It skips exactly the folders that ESLint ignores, except `docs/`: `node_modules` at any depth, `.git`, the root `prototypes/` and `dist`, `dist` at each package and app root, and `playwright-report` and `test-results` at each app root. It still searches `docs/`, which ESLint ignores, so it reports a configuration there that ESLint would never use. A second test asks ESLint whether each of a set of generated folder names, at the root, at package and app roots, and deeper, is ignored, and fails if the answer differs from the skip list. It fails `pnpm test`, not `pnpm lint`: until such a file is removed, lint and the editor still use it.
- A package or app that is not listed in `eslint.config.js` would not be checked at all, so every folder under `packages/` and `apps/` must be listed there, or the test below fails. A listed package gets the `src/` path limit and the check of its files outside `src/` from its entry, with no further edit; a package with a second entry point also needs a row in `entryIsolation`, which the same test requires. The other places where a package or app is registered are not checked; the [test instructions](../.github/instructions/tests-lint-rules.instructions.md) list them all.
- **Configuration matches the tables.** The tables in `eslint.config.js` are written by hand, and the files that decide what an import resolves to could otherwise redirect an entry point unchecked: pointing `@moviemaker/platform` at `./src/browser/index.ts` in its `exports`, or a tsconfig `paths` alias to the browser implementation, passes lint and typecheck. A unit test in `tools/lint/` compares them. It fails when a package's `exports` differ from its `entryPoints` row, key for key, where the root maps to `./src/index.ts` and `@moviemaker/<package>/<x>` to `./src/<x>/index.ts`, each as a plain string (a conditional target fails too); when a folder under `packages/` or `apps/` is missing from the tables, or a table lists a folder that does not exist; when a package with more than one entry point has no `entryIsolation` row; when a `packageTestEntryPoints` row names a package missing from the allowlists, a specifier that is no entry point, or an entry point of a package that the row's package may not import; when a package declares a workspace dependency its allowlist does not name, omits one it names, declares a third-party package that neither its allowlist nor the list of imports its tests may use names, or lacks one they name that the root does not declare either; when an app declares a package its allowlist does not allow, or a third-party package it does not allow, or lacks one it allows that the root does not declare either; in packages and apps alike, a declared `@types/<p>` (`@types/<s>__<n>` for `@<s>/<n>`) counts as allowed exactly when `<p>` is, and is never required; and when any `tsconfig*.json` or `jsconfig*.json`, in any letter case, at the root or under `packages/`, `apps/`, or `tools/`, sets `compilerOptions.paths` or `baseUrl`. It does not compare the `packages` and `apps` lists in `vitest.config.ts`, the references in the root `tsconfig.json`, or the hand-written table and `packageNames` in `tools/lint/package-boundary.test.ts` with anything. Of the `package.json` fields that can redirect an import it reads only `exports`, not `main`, `module`, `types`, `typesVersions`, `imports`, or `browser`, and of the tsconfig options only `paths` and `baseUrl`, not `rootDirs`, `moduleSuffixes`, or `customConditions`. It reads each tsconfig as written, without following `extends`, and skips `node_modules`, `dist`, `test-results`, `playwright-report`, and folders whose name starts with a dot. It compares dependency names, not their version strings (such as `workspace:*`) or the lockfile.
- Regression tests in `tools/lint/` run ESLint with this configuration against violating and allowed imports at real package and app paths, as part of the unit tests, and lint every existing package and app file expecting no error from either rule. They prove that the cases they list are rejected or accepted under the current configuration, so a configuration change that reopens one of those cases fails the tests. A form without a case is not covered.

## 5. Project model

### 5.1 Time and space

Time representation and derived sequence timing are recorded in [ADR-0003](adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md).

- **Time** is stored as integer microseconds, which matches WebCodecs timestamps and avoids floating-point drift. Ranges follow the glossary convention `[in, out)`.
- **Frame rates** are rationals (`{ num: 30000, den: 1001 }`). Export frame *n* is at `round(n × 1 000 000 × den / num)` µs.
- **Effective duration** of a video clip is `round((out − in) / speed)`. One function in `core` computes it and the source-time mapping, so every package rounds the same way.
- **Canvas positions** (text boxes, caption placement) are normalized to the output canvas (0–1). Font sizes are relative to canvas height.
- **Pan & Zoom rectangles** are normalized to the rotated source image.
- The project stores the **aspect ratio** (16:9, 4:3, or custom), not a pixel resolution. Resolution belongs to the export preset.

### 5.2 Entities

The listing shows the shapes. In `core` every property and every array is `readonly`, because revisions are immutable (section 6); the listing leaves `readonly` out.

```ts
type Micros = number; // integer microseconds
type AssetId = string & { readonly __brand: 'AssetId' };  // branded, so an AssetId and a ClipId
type ClipId = string & { readonly __brand: 'ClipId' };    // cannot be passed for each other

interface Project {
  schemaVersion: number;
  id: string;
  name: string;
  canvas: Canvas;
  defaultFit: MediaFit;     // initially 'fit'
  assets: Record<AssetId, Asset>;  // each key equals its asset's id
  sequence: VisualClip[];   // the main visual edit, adjacent clips
  captions: Caption[];      // single caption track, no overlaps, soft-anchored to clips
  music: MusicTrack[];          // one or more music tracks
  narration: NarrationTrack;    // single narration track, soft-anchored to clips
  ducking: Ducking;
}

interface Canvas { aspect: { w: number; h: number }; background: 'black' | 'white' }  // w, h positive integers, not necessarily reduced
interface Ducking { enabled: boolean; amount: number }  // music level while narration plays, 0–1

type Asset = PhotoAsset | VideoAsset | AudioAsset;

interface AssetBase {
  id: AssetId;
  fingerprint: Fingerprint;
  fileName: string;             // original file name
  locations: AssetLocations;    // last known location per operating system, at least one
}

interface PhotoAsset extends AssetBase { kind: 'photo'; metadata: PhotoMetadata }
interface VideoAsset extends AssetBase { kind: 'video'; metadata: VideoMetadata }
interface AudioAsset extends AssetBase { kind: 'audio'; metadata: AudioMetadata }

type Fingerprint = string;      // 'fp1-<size>-<hash>'
type AssetLocations = Partial<Record<'windows' | 'macos' | 'linux' | 'android', string>>;

interface PhotoMetadata {
  mimeType: string; width: number; height: number;
  orientation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;   // EXIF orientation
}

interface VideoMetadata {
  mimeType: string; duration: Micros;
  width: number; height: number;   // coded pixels, before rotation
  rotation: Rotation;
  frameRate?: FrameRate;           // absent: variable or unknown
  videoCodec: string;              // WebCodecs codec string
  audio?: AudioStreamMetadata;     // absent: no audio track
}

interface AudioMetadata extends AudioStreamMetadata { mimeType: string; duration: Micros }
interface AudioStreamMetadata { codec: string; sampleRate: number; channels: number }  // codec: WebCodecs codec string

type VisualClip = PhotoClip | VideoClip | TextClip;

interface VisualClipBase {
  id: ClipId;
  transitionIn?: PresetRef & { duration: Micros };  // overlaps the end of the preceding clip
  effects: PresetRef[];                              // stacked visual effects, applied in order
  entryFade?: PresetRef;                             // picture fade presets
  exitFade?: PresetRef;
}

interface PhotoClip extends VisualClipBase {
  kind: 'photo'; assetId: AssetId; duration: Micros;
  rotation: Rotation;
  fit?: MediaFit;                                           // absent: project default
  panZoom?: { presetId: string; start: Rect; end: Rect };  // resolved rectangles
}

interface VideoClip extends VisualClipBase {
  kind: 'video'; assetId: AssetId;
  in: Micros; out: Micros;             // source range
  speed: number;                       // effective duration = round((out - in) / speed)
  pitch: 'preserve' | 'shift';
  audioEnabled: boolean;
  volume: number;                      // embedded audio, 0–2, 1 = unchanged
  audioFadeIn: AudioFade; audioFadeOut: AudioFade;  // embedded audio only
  rotation: Rotation;
  fit?: MediaFit;
  stabilization?: { enabled: boolean; strength: number };
}

interface TextClip extends VisualClipBase {
  kind: 'text'; duration: Micros; background: Color; text: TextBlock;
}

interface Caption {
  id: string;
  anchorClipId: ClipId;   // timeline start = start(anchor) + offset
  offset: Micros;         // 0 ≤ offset < duration(anchor)
  duration: Micros;       // may extend past the anchor clip
  text: TextBlock;
}

interface TextBlock {
  content: string; fontId: string; size: number; color: Color;
  bold: boolean; italic: boolean; align: 'left' | 'center' | 'right';
  box: Rect; entry?: PresetRef; exit?: PresetRef;
}

interface MusicTrack { id: string; volume: number; clips: MusicClip[] }  // clips on one track never overlap
interface NarrationTrack { volume: number; clips: NarrationClip[] }      // clips never overlap

interface AudioClipBase {
  id: ClipId; assetId: AssetId;
  in: Micros; out: Micros;      // source range
  fadeIn: Micros; fadeOut: Micros;
  volume: number;               // 0–2, 1 = unchanged
}

interface MusicClip extends AudioClipBase { start: Micros }  // timeline time

interface NarrationClip extends AudioClipBase {
  anchorClipId: ClipId;         // timeline start = start(anchor) + offset
  offset: Micros;               // 0 ≤ offset < duration(anchor)
}

type Rotation = 0 | 90 | 180 | 270;                    // degrees clockwise
type Color = string;                                   // '#rrggbb', lowercase sRGB, no alpha
interface Rect { x: number; y: number; width: number; height: number }  // 0–1, origin top left, y downward
interface FrameRate { num: number; den: number }       // section 5.1
type MediaFit = 'fit' | 'fill';                        // fit: bars in the project background, fill: crop to fill
type AudioFade = 'none' | 'slow' | 'medium' | 'fast';
interface PresetRef { id: string; params?: Record<string, number | string | boolean> }  // id is versioned
```

**Design notes**

- **Sequence timing is derived, not stored.** `start(0) = 0` and `start(i) = start(i−1) + duration(i−1) − transition(i)`, where `duration` is the effective duration and `transition(i)` is the duration of clip *i*'s incoming transition, or zero. The movie ends at `start(last) + duration(last)`. Reordering cannot create gaps.
- **Transitions belong to the incoming clip and overlap the outgoing clip**, whatever its type (specification §5.1). The incoming clip starts `transition(i)` earlier, and the outgoing clip keeps playing underneath: video continues, and Pan & Zoom, effects, and text presets keep moving. The first clip's transition runs from the project background over the clip's opening portion and does not change timing.
- **Every clip keeps a part without transitions.** A clip's effective duration must be at least `transition(i) + transition(i+1) + margin`, with a provisional margin of 0.1 s. Two transitions therefore never run at the same time. The UI limits transition and clip durations. When a command that changes the sequence — a trim, a speed or duration change, or adding, removing, or reordering clips — breaks the rule for any clip, the same command scales that clip's two transitions down proportionally, rounding down, and the UI reports it; a transition scaled to nothing is removed with a warning. Every command that changes the sequence checks every clip, so a project opened with a clip that breaks the rule is corrected by the next such command. A clip already shorter than the margin keeps no transition. The compiler clamps the same way as a safety net and reports a diagnostic.
- **Media fit resolves per clip.** A clip uses its own `fit`, or the project's `defaultFit` when `fit` is absent.
- **Soft anchors.** Captions and narration clips store an anchor clip and an offset, not an absolute time ([ADR-0004](adrs/0004-soft-anchors-for-captions-and-narration.md)). Their timeline start is `start(anchor) + offset`, so inserting, removing, reordering, or resizing clips moves them with their anchor, and their duration does not change. After every command, an item whose start no longer falls inside its anchor clip re-anchors to the clip that contains that time (inside a transition, the incoming clip), or to the last clip with the offset clamped, so `0 ≤ offset < duration(anchor)` always holds. Each re-anchoring is reported as a notice that says whether the item's timeline start moved; an item that only moves with its anchor is not reported. Moving an item re-anchors it to the clip at its new start. Splitting the anchor clip keeps the anchor on the first part, and the same rule moves items that start in the second part.
- **Removing a caption's anchor clip** removes the caption in the same command, so one undo restores both.
- **Captions never overlap.** There is a single caption track. Caption commands reject edits that would overlap another caption. When a clip command (resize, reorder, insert, remove) pushes captions onto each other, the same command shortens the earlier caption to end where the next one starts, even when the next one lies entirely inside it, and the UI reports it. A caption is removed with a warning only when it would become empty because it starts together with the next one ([ADR-0011](adrs/0011-earlier-caption-or-narration-clip-gives-way.md)). Undo restores both cases.
- **New captions** start at the clip where they are added (`offset` 0) and last as long as that clip. Their `content` is empty. The UI shows the placeholder "[Enter text here]" as a hint, and an empty caption renders nothing. The default text box is 70% of the canvas width, centered horizontally and vertically.
- **Narration clips** keep their source range when they move. Removing the anchor clip keeps the narration clip and re-anchors it to the clip that takes the removed clip's place: the first remaining clip that followed it, or the last remaining clip before it when none follows. It keeps its offset, clamped to the new anchor, and the re-anchoring is reported with whether its timeline start moved. Narration commands reject edits that would overlap another narration clip. When a clip command pushes narration clips onto each other, the same command moves the earlier clip's out point so it ends where the next one starts, even when the next one lies entirely inside it, and the UI reports it. A narration clip is removed with a warning only when it would become empty because it starts together with the next one (ADR-0011). Undo restores both cases. Narration needs at least one visual clip, so removing the last visual clip also removes the narration, and undo restores it.
- **Music clips** keep absolute timeline times. Only music commands and Fit to Music move them.
- **Volume and ducking.** Video clips (embedded audio), audio clips, and tracks have a linear `volume` from 0 to 2, where 1 leaves the level unchanged. When `ducking.enabled` is set, the compiler lowers all music to `ducking.amount` of its level while any narration clip plays, with short ramps.
- **Presets are referenced by stable, versioned ID** (for example `transition.wipe.bow-tie-horizontal@1`, [ADR-0007](adrs/0007-webgl2-renderer-with-data-only-presets.md)). A preset whose look changes gets a new version, and the app keeps the old versions, so existing projects render unchanged. If the app does not recognise an ID, it keeps the reference in the project file and renders a neutral fallback (hard cut or no effect) with a warning. This keeps projects readable across app versions and devices.
- **Automatic Pan & Zoom resolves when applied.** The resolved rectangles are stored with the preset ID, so playback never depends on a random or device-specific choice.
- **Visual effects stack.** The list is applied in order, and the UI can reorder it.
- **Picture fades and audio fades are separate.** `entryFade` and `exitFade` are picture presets (specification §6). `audioFadeIn` and `audioFadeOut` affect only the embedded audio of a video clip (specification §7).
- **Analysis results are not stored in the project.** Stabilization data, proxies, intermediates, waveforms, and prepared audio are caches that can be recomputed (section 12).
- **IDs.** Every ID, the keys of `assets` included, is 1 to 64 characters from `A–Z`, `a–z`, `0–9`, `_`, and `-`, starting with a letter or a digit, which admits UUIDs and excludes `__proto__`. The IDs of assets, visual clips, captions, music tracks, music clips, and narration clips are unique across all of them together. `AssetId` and `ClipId` are branded so that the compiler keeps them apart; the other IDs are plain strings. A preset ID is one or more dot-separated segments of lowercase kebab-case, then `@` and a positive version without leading zeros, at most 64 characters in all, the `@version` suffix included, such as `transition.wipe.bow-tie-horizontal@1`. A font ID is lowercase kebab-case of 1 to 64 characters. A well-formed preset or font ID is accepted whether the app knows it or not.
- **Assets.** An asset is a photo, a video, or an audio file, with the probed metadata of its kind (section 9). A video records one video track and at most one audio track, the ones the app plays; it has no `frameRate` when its frame rate is variable or unknown. A photo stores its EXIF orientation, which includes the mirrored orientations a rotation cannot express. `locations` holds the last known location for each operating system (section 6.1); `core` treats every path as an opaque string. A clip refers to an asset of its own kind: a photo clip to a photo, a video clip to a video, and an audio clip to an audio file.
- **Fingerprints** are strings of the form `fp1-<size>-<hash>`: the file's byte length in decimal without leading zeros, and 64 lowercase hexadecimal digits of the SHA-256 of the sampled bytes (section 9). `fp1` names the algorithm, so a later one can coexist, and the string is a valid file name on every platform. No two assets of a project share a fingerprint.
- **Colours and rectangles.** A `Color` is `#rrggbb` in lowercase sRGB without alpha (section 8.6). A `Rect` has `x` and `y` of at least 0 and a positive width and height, and lies inside the unit square: `x + width ≤ 1` and `y + height ≤ 1`. It is relative to the output canvas or to the rotated source image (section 5.1).

### 5.3 Validation and migrations

[ADR-0010](adrs/0010-project-file-versioning-and-validation.md) records how project files are versioned and validated: `schemaVersion` is one integer with no minor part, and an app edits files up to its own version, validated strictly, so a field it does not know is an error naming its path rather than being dropped on the next save. A file with a greater version opens read-only, its unknown fields ignored and the reason shown, and is never written back.

- **One value at a time.** A runtime schema in `core`, written with Zod, checks each value on its own: its type, range, format, fixed set of values, and counts. It has a strict form for files the app may edit, in which an unknown key is an issue at its path, and a lenient form for newer files, which drops unknown keys at every level.
- **Relations between values.** `validateProject` checks every rule that relates two or more values: unique IDs and fingerprints, each asset's key, references to an asset of the right kind, non-empty source ranges with fades that fit inside them, rectangles inside the unit square, defined sequence timing (every visual clip at least 1 µs, no transition longer than its own clip or the preceding one, every clip start and the movie duration safe integers), anchors that name a visual clip with an offset inside it, and no overlap among captions, among narration clips, or among the music clips of one track. It returns every issue and never throws for a project that passed the schema. Command tests check the revisions commands return with the same function.
- **Not load errors,** because something else handles them: the minimum clip duration's margin (the compiler clamps, section 5.2), a source range beyond the asset's probed duration (a compiler diagnostic), unknown preset and font IDs (kept), captions and music extending past the end of the movie, and assets that no clip uses.
- **Issues.** Each problem carries a code of `core`'s own, the JSON path from the file's root, such as `['sequence', 3, 'transitionIn', 'duration']`, and a message for developers that names the path. No Zod code, message, or type leaves `core`; the apps turn codes into UI text.
- **Loading.** `parseProjectFile(text)` returns a result and never throws. It drops one leading byte-order mark, parses the JSON, requires an object with a positive integer `schemaVersion`, rejects an own `__proto__` key anywhere, then migrates, checks the schema, and runs `validateProject`. The result is a project, editable, migrated (with the version it came from), or read-only (with the file's version and the app's), or an error with a code (invalid JSON, not a project, invalid `schemaVersion`, migration failed, invalid project, unreadable newer version) and its issues.
- **Saving.** `serializeProject(project)` returns JSON text with `schemaVersion` as the first key and every object's keys sorted, two-space indentation, LF line ends, and a final newline, so equal projects give equal text. It does not validate, so a command bug never blocks a save, and it throws for any `schemaVersion` but the app's own. Encoding to UTF-8 and writing belong to `platform` (`ProjectFiles`, section 13.1).
- **Migrations.** An ordered chain of migration functions upgrades older files to the app's version. Each one works on the raw JSON object and raises `schemaVersion` by exactly one; the types of old versions are not kept, and only the current schema checks the result. Each migration is tested from a stored fixture of the version before it.
- **Limits.** `JSON.parse` keeps the last of a key repeated in one object, so a repeated key, `schemaVersion` included, goes undetected. Validation keeps clip starts and the movie duration safe integers, not every derived end: a caption or audio clip may end beyond `Number.MAX_SAFE_INTEGER`, so the compiler computes such ends without rounding them to doubles. A newer file that adds a value to a fixed set, such as a new clip kind, or that has an asset located only on an operating system this app does not know, fails the lenient read and does not open at all. So does a newer file that uses any value a later version allows and this app's schema does not, such as a longer ID, a colour with alpha, or a wider range, because the lenient read ignores only unknown keys and checks every field it knows against this app's ranges and formats ([ADR-0010](adrs/0010-project-file-versioning-and-validation.md)). Number text that `JSON.parse` turns into an integer, such as `2000000.0000000001` or `1e-400`, loads as that integer, which a save then writes. `serializeProject` checks only `schemaVersion`, so keeping a read-only project from being edited or saved is `app-state`'s job (section 6). Schema version 1 has no location key for a browser: an app that runs in one stores its locations under the key of the operating system it runs on (section 6.1), with no schema change ([Phase 5](design/phase-5-playback-and-export.md) Q5.7).

## 6. Commands, history, and persistence

- **Every edit is a command.** A command is a pure function in `core`: it takes a project revision, its arguments, and a context, and returns a result; it mutates nothing, and the same input gives the same result. The context holds an injected ID generator, because `core` uses no platform API: the apps pass `crypto.randomUUID`, tests a deterministic generator, and a generated ID that is malformed or already used is a programming error. A command copies only the objects on the path to what it changes, so the new revision shares everything else with the old one; a command that changes nothing returns its input revision.
- **The commands** are `addAssets`, `addClips`, `removeClips`, `reorderClips`, `trimClip`, `setClipDuration`, `setTransition`, `setPanZoom`, `addMusicClip`, `moveMusicClip`, and `trimMusicClip`. `Split`, `SetSpeed`, `SetVolume`, `ApplyToAll`, `FitToMusic`, `Paste`, and the caption and narration commands use the same types and rules.
- **Three outcomes.** Input that the types and the UI should have prevented is a programming error, thrown as a `ProjectModelError` with a code: an unknown ID, an item of the wrong kind, a value that could not be stored, an invalid generated ID. A rule that depends on the rest of the project is a typed **rejection**: the result says `ok: false`, carries the limit, and nothing changes. The rejections are a clip shorter than the margin (`clip-too-short`, with the `minimum`), a transition longer than its clips allow (`transition-too-long`, with the `maximum`), a source range beyond the asset's probed duration (`beyond-source`), a music clip moved before timeline 0 by a trim (`before-timeline-start`, with the smallest allowed in point), a music clip moved by a trim beyond the largest safe time (`after-timeline-limit`, with the `maximum`), overlapping music clips on one track (`music-overlap`), and a movie or clip that would end beyond the largest safe time (`sequence-too-long`, with the `maximum`). Otherwise the result is the new revision with a **notice** for every automatic adjustment (glossary) and the IDs the command created. Rejections and notices are codes and numbers; `core` formats no UI text, and the UI bounds its inputs with the same limits, so a rejection is the expected outcome of a drag computed against stale limits.
- **Current schema version only.** Every command and the history refuse a project whose `schemaVersion` is not the app's own, with the code `not-current-version`. A project read from a newer file is read-only (section 5.3, [ADR-0010](adrs/0010-project-file-versioning-and-validation.md)), and `core` refuses to edit it even if `app-state` slips.
- **Defaults.** `core` exports `DEFAULT_PHOTO_DURATION` (5 s), the duration of a new photo clip added without one, and `DEFAULT_TRANSITION_DURATION` (1 s). A transition set without a duration keeps the clip's current transition duration, or takes the default, capped at what the clips allow (specification §3, §5.1); a duration the caller gives is never capped, and one that is too long is rejected.
- **Settling after a sequence change.** Every command that changes the sequence then, in the same command and in this order, restores the minimum clip duration for every clip (section 5.2), removes captions whose anchor was removed and re-anchors narration clips whose anchor was removed, re-anchors items that no longer start inside their anchor, and resolves overlaps among captions and among narration clips, the earlier item giving way ([ADR-0011](adrs/0011-earlier-caption-or-narration-clip-gives-way.md)). Notices follow the same order. `addAssets` and the music commands change neither the sequence nor captions and narration.
- **Undo and redo** keep a history of revisions, not inverse operations: undo makes the previous revision current again, the same object, and structural sharing keeps memory low. Each recorded step carries the command's name, for "Undo *command*". A command that is rejected or changes nothing records no step; a new step clears redo. The history keeps 100 steps by default and drops the oldest beyond its limit.
- **Interactive edits.** During a drag such as a trim, reorder, or resize, the UI runs a gesture: it begins with the current revision as its base, and each update runs the command on that base, not on the previous update, giving a transient revision. Preview compiles the transient revision, but history does not record it. Committing records one step from the base to the last transient revision, so one undo reverts the whole gesture; cancelling drops it. Undo during a gesture cancels it, and redo does nothing. Beginning a gesture or running a command during one is an error (`gesture-active`), as is updating, committing, or cancelling without one (`no-gesture`).
- **Compound operations** such as Fit to Music and "apply transition to all clips" are single commands, so one undo reverts them.
- **Fit to Music** is a pure function in `core` that implements specification §1.1. It uses the span from the earliest song start to the latest song end across all music tracks, so overlaps count once and gaps count. If the music does not start at timeline zero, the same command shifts all music clips so it does. Narration clips and captions follow their anchor clips. It accounts for every transition overlap and for the minimum clip durations (section 5.2). It returns either the new durations or a typed reason the fit is impossible, which the UI displays.
- **The document.** `app-state`'s document controller holds one open **document**: `core`'s history, or none for a read-only project; the file it was opened from or last saved to, if any; and the **dirty** flag, true while the history's present revision is not, by identity, the one last saved, opened, or created. It runs New, Open, Save, Save As, and Close one at a time (another answers `busy`). New, Open, and Close refuse a dirty document (`unsaved-changes`) unless the app says the user chose to discard the changes. Open reads through `ProjectFiles` and `parseProjectFile` (section 5.3).
- **Save** writes the history's present revision, serialized by `serializeProject`, to the document's file, or does Save As when it has none. **Save As** asks `ProjectFiles` for a new file, writes it, and makes it the document's file. Saving keeps the history: undo and redo still work, and the document is clean again whenever the present revision is the saved one.
- **Read-only projects.** A project read from a newer file ([ADR-0010](adrs/0010-project-file-versioning-and-validation.md)) can be played and exported, and its playhead moved, but the store refuses every command, undo, redo, and gesture (`read-only`) and the controller refuses Save, Save As, and autosave, so it is never written back.
- **Autosave and the recovery copy.** Autosave keeps one **recovery copy** per app in the `recovery` store of `AppPaths` (section 13.1): the present revision in the `.mmproj` format (`serializeProject`), with a small record naming the saved file it was made from, if any. It writes every 60 s and after each new history entry, starting at most once per 5 s; never during a gesture, only when the document changed since the last copy, never for a read-only project, and one write at a time. The copy exists only while there are unsaved changes: a successful Save or Save As, a New, Open, or Close that discards, a declined recovery offer, and undo or redo back to the saved revision delete it. Before a copy made for a different file is committed, the old record is removed, so a copy is never linked to a file it was not made from ([Phase 5](design/phase-5-playback-and-export.md) stage 5.1).
- **Recovery offer.** At start-up the session looks for the copy and offers it (`recovery()`): the file it belongs to, when it was written, whether it can be restored, and whether it would open read-only because its schema is newer (Phase 5 Q5.25, Q5.26). While the offer is pending, New and Open answer `unsaved-changes` (Q5.23). Restoring opens the copy as an unsaved document linked to the offer's file and keeps the copy until a Save or Save As succeeds; when that file is now newer than the app or gone, the restored document has no file, so Save becomes Save As (Q5.24). The UI shows the offer in the Restore dialog (UI vocabulary).
- **Playback beside the document.** The store holds document state only; the playhead and the playback status belong to `app-state`'s playback controller, outside the store, which follows the store's revisions and the document's `opened` number (section 14.1; [Phase 5](design/phase-5-playback-and-export.md) Q5.18 (b)). Neither a command nor undo, redo, or a gesture touches playback, and a listener of the store must not call a playback command synchronously from its notification (section 14.1, *The listener contract*).
- **Clipboard (cut, copy, paste)** stores serialized clips together with their asset references, so pasting into another project can add the missing assets.

### 6.1 Project files and portability

Fingerprint references and the Android app media folder are recorded in [ADR-0005](adrs/0005-fingerprint-asset-references-and-android-media-folder.md).

- **Project file (`.mmproj`).** A single UTF-8 JSON file contains the project model. It references assets and does not contain them. Its version, its validation, and which apps may edit it follow section 5.3 ([ADR-0010](adrs/0010-project-file-versioning-and-validation.md)).
- **Asset reference.** Each asset of a project is an `Asset` (section 5.2). It stores:
  - the content fingerprint, computed as in section 9, in its string form `fp1-<size>-<hash>`
  - the original file name
  - the probed metadata of its kind
  - the last known location for each operating system: a file path on Windows, macOS, and Linux, and on Android the path inside the app media folder, so one file can open on several devices. An app reads and writes only the location under its own system's key; in a browser, which has no key of its own, that is the key of the operating system the browser runs on (the playground's `RUNNING_ASSET_PLATFORM`, `linux` when the system is not recognised; [Phase 5](design/phase-5-playback-and-export.md) Q5.7)
- **Locations are untrusted input.** A project file can come from anywhere, so the paths in it are never trusted as they are: an app reads media only through `MediaAccess`, and on desktop the `media://` handler serves only resolved paths on its allowlist (section 13.2).
- **Android app media folder.** On Android, imported and captured media is copied into a media folder in app storage, named by fingerprint. Several projects share one copy, and projects need no persistable URI grants, which Android caps at 512 per app. The app shows the storage used and deletes media that no project references.
- **Relink.** When a location no longer resolves, the app searches the project's folder, the Android app media folder, and folders the user chooses, and matches files by fingerprint. Clip edits are preserved, as the glossary requires.
- **Packaged project (`.mmpack`).** "Package project" writes a zip with the project JSON and copies of all assets. Opening it extracts the media to a user-chosen folder on desktop, or into the app media folder on Android, and rewrites the locations. This is the reliable way to move a project between devices.
- **Device-independent content.** Aspect ratio instead of resolution, normalized coordinates, bundled fonts, and stable preset IDs mean that the same project renders equivalently on every device, with pixel differences only within GPU tolerance. Only the available export presets differ.

## 7. Edit plan

The edit plan compiler (`core`) is a pure, memoized function: `compile(revision, mode) → EditPlan`, with `mode` either `'preview'` or `'export'` ([ADR-0002](adrs/0002-edit-plan-shared-by-preview-and-export.md)). `core` uses no platform API, so `createCompiler(context)` returns `compile` bound to a `CompileContext` that the apps inject through `app-state`:

- **`resolveAsset(asset, mode)`** returns the media to read, `{ variant, source }`, where `variant` is `original`, `proxy`, or `intermediate` (section 9) and `source` is opaque to `core`, such as a URL; or nothing when the file is missing. The compiler resolves each asset once per compile, and only the assets that a clip uses. A proxy in an export is a programming error, never a fallback.
- **`isKnownPreset(id, slot)`** asks the engine's catalog (section 8.4) whether it knows a preset ID for a slot: `transition`, `pan-zoom`, `effect`, `clip-fade`, `text-entry`, or `text-exit`.

A revision is immutable, so its identity is the cache key: the same revision in the same mode returns the same plan object from the same compiler, and an equal but distinct revision is compiled again. A new state of the media or of the catalog takes a new compiler. A compile that throws caches nothing. Any revision that loads compiles, including a read-only one from a newer file (section 5.3); `core` refuses only to edit it.

**Placement.** The compiler places the revision as commands do (section 6): it clamps transitions that break the minimum clip duration (section 5.2) and settles captions and narration clips, the earlier one giving way ([ADR-0011](adrs/0011-earlier-caption-or-narration-clip-gives-way.md)). It derives every time from the result, so a loaded project that breaks the rule plays like the revision a command would make of it. The project itself is unchanged.

The edit plan is plain serializable data: plain objects, arrays, strings, finite numbers, and booleans, with no `undefined` value, so it can cross to workers and to a native engine (section 13.3). It contains:

- **Mode and canvas.** The mode it was compiled for, and the project's aspect ratio and background as stored.
- **Duration** of the movie.
- **Visual segments.** Non-overlapping `[start, end)` timeline ranges in time order that cover `[0, duration)`. Each clip gives a transition segment over its incoming transition, if it has one, then a body segment up to the start of the following clip's transition. A segment holds:
  - the **clip layer** of the clip shown, the incoming one in a transition segment. Every clip layer has the clip's whole interval, both overlaps included, its known effects in stored order, and its known entry and exit fades. By kind, it adds:
    - **photo:** asset, fingerprint, resolved media, EXIF orientation (already applied by decoding, section 9, so not used for drawing), rotation, resolved media fit, and Pan & Zoom as its preset with keyframe rectangles at the layer's start and end
    - **video:** asset, fingerprint, resolved media, source-time mapping (stored `in`, `out`, and speed), the source's rotation apart from the clip's rotation, and resolved media fit
    - **text:** background colour and text block
    - **missing:** a photo or video clip whose asset is missing, drawn as the project background with its own timing, effects, and fades
  - in a transition segment, the **transition**: its preset, the interval of the whole transition for its progress, and the outgoing layer, which is the preceding clip's layer with its own timing, or the project background for the first clip
  - every **caption** that meets the segment, by start, as an overlay layer with its resolved timeline interval, cut at the end of the movie, and its text block
- **Audio segments.** One per audible source, in this order: embedded video audio in sequence order, then music by track and clip in stored order, then narration. A segment holds its source kind, clip, asset, fingerprint, timeline interval, source-time mapping (speed 1 for music and narration), pitch mode (`preserve` for music and narration), and gain envelope. A video clip has one when `audioEnabled` is set, its asset has an audio stream, and the asset is not missing; its interval is the clip's whole interval. A music or narration clip has one when its asset is not missing and it starts before the end of the movie, and is cut there.
- **Diagnostics** (below).

**Gain envelopes.** An envelope is a level and a list of ramps, each with a start, a length, a direction, and a shape. The gain at timeline time `t` is the level times every ramp's gain at `t`, and `core` exports that formula as `gainAt` so the shared mixer evaluates the same one (section 10.4, [ADR-0008](adrs/0008-shared-audio-mixer-with-prepared-pcm.md)). The compiler builds them by these rules:

- **Level.** A video clip's volume; a music or narration clip's volume times its track's volume (section 5.2).
- **Fades** are linear in amplitude. A video clip's audio fade-in and fade-out are None (0), Fast (0.5 s), Medium (1 s), or Slow (2 s); these lengths are provisional (specification §9). Music and narration fades use the stored lengths. A pair of fades longer than its clip is scaled down in proportion, rounding down.
- **Crossfades** are equal-power: `sin` for the incoming ramp, `cos` for the outgoing one. Embedded video audio fades in over the clip's incoming transition and out over the following clip's transition, whether or not the other side has audio, so a crossfade can be one-sided.
- **Cut at the end of the movie.** A music or narration ramp stays where the stored clip puts it, so a fade-out past the end of the movie is cut with the clip, and a ramp that would start at or after the cut is left out.
- **Ducking** (section 5.2) is not in the envelopes. It joins them once its amount and ramps are decided (specification §9).

**Diagnostics.** A diagnostic is a code with a severity and the numbers and IDs it concerns; `core` formats no UI text. Diagnostics come in a fixed order: the notices of placement, with the same codes as a command's notices (transitions shortened or removed, captions and narration clips shortened or removed, narration fades shortened); then those of the visual clips in sequence order, of the captions, and of the music and narration clips. The codes added by the compiler are `missing-asset`, once per asset at its first use; `unknown-preset`, with the slot and item, the reference being left out so that the neutral fallback applies (section 5.2); and `beyond-source`, a source range beyond the asset's probed duration, kept as stored. A movie that placement would lengthen beyond the largest safe time compiles to an empty plan of duration 0 with `movie-too-long`. No diagnostic stops preview or export; the UI shows them.

**Time mapping.** For a video clip, `sourceTime = in + round((t − clipStart) × speed)`, limited to `out − 1` so that it stays inside `[in, out)`.

**Outgoing visual during a transition.** The compiler builds the outgoing layer from the preceding clip, following specification §5.1:

- **Photo, text, or video clip:** the layer keeps its normal timing, because the incoming clip starts `transition(i)` before the outgoing clip ends. Video keeps playing its trimmed range, and Pan & Zoom, effects, and text presets keep running, so nothing freezes. Embedded video audio crossfades into the incoming clip's audio over the transition.
- **First clip:** the project background.

The minimum clip duration (section 5.2) guarantees that two transitions never run at the same time.

## 8. Rendering engine

### 8.1 Contract

```ts
renderFrame(plan: EditPlan, t: Micros, target: RenderTarget, sources: SourceTextures,
            options?: { capture?: boolean;
                        onPresetUnavailable?: (preset: PresetUnavailable) => void }): Promise<RenderResult>
```

The function is deterministic. The same plan, time, output size, and GPU produce the same pixels, and different GPUs differ only within the golden-frame tolerance (section 14.2). Both preview and export call it. Preview uses proxies, so its frames match export in content and timing, not pixel for pixel. `sources` supplies the frame's pictures from the frame source (section 8.2). The result says whether the frame was drawn, with its pixels when `capture` is set, or whether the context was lost while the sources were awaited. A time at or after the end of the movie, or an empty plan, draws the project background alone. In a transition segment the frame draws the outgoing and the incoming layer, each at `t` from its own timing, and composites them (section 8.3). A preset the frame draws without, because the engine's catalog does not know it in its slot or its Pan & Zoom rectangles are invalid, is passed to `onPresetUnavailable` with its ID, slot, and reason, and the frame shows the neutral fallback (section 5.2).

### 8.2 Threading

The engine runs in a dedicated Web Worker with an `OffscreenCanvas`. Decoding, texture uploads, and shader passes stay off the UI thread. The UI thread sends plan updates and, during play, one render at a time at the preview clock's time for the instant the picture will be shown (section 10.3), and the worker returns frame-ready and diagnostic messages.

- **Start-up.** An app owns the worker file, which calls `startEngineWorker(port, options)` from the `engine` root; that runs the message loop over the WebGL2 backend. The options are the frame source (below) and two development switches, `allowFrameCapture` and `allowContextLossSimulation`, which only the playground sets. The port is structural, `postMessage` and a `message` listener, so a worker's global scope or a `MessagePort` serves, and `engine` names no worker-scope type. The UI thread creates the canvas, transfers its control with `transferControlToOffscreen()`, and sends it in the first message; from then on only the worker draws on it.
- **Messages.** From the UI thread: `init` (the canvas and the output size), `resize`, `plan`, `render` (a request ID and a time), and two that a worker accepts only when started with their switch: `capture`, a render whose reply carries the pixels, and `simulate-context-loss`. From the worker: `ready` (the largest texture size and the renderer's name), `frame-ready`, `frame-captured` (the size and the RGBA pixels, rows top to bottom), `frame-skipped` with a reason (not initialised, no plan, context lost, or error), and `diagnostic`. Every message is plain data except the transferred canvas and the transferred pixel buffer of `frame-captured`, and the worker keeps the plan as received, with no copy or normalisation ([ADR-0002](adrs/0002-edit-plan-shared-by-preview-and-export.md)). The worker checks each message's shape at the boundary, reading of the plan only what it renders, and answers anything else, including a switched-off `capture`, with `invalid-message` and no frame reply; a size above the backend's texture or viewport limit is refused with `invalid-size`. Messages are handled one at a time in arrival order, and every valid `render` or `capture` gets exactly one reply; dropping stale requests is the playback controller's job (section 14.1).
- **Driving it.** `app-state`'s playback controller (section 14.1) is the one sender of `plan` and `render` in the apps. The app attaches the view's worker to it through `attachEngine`, with a port that posts only those two messages, listens for the worker's replies, and takes request IDs from the app's one counter, which its own captures share, so no two requests carry the same ID; attaching posts the current plan, then a render at the playhead, and answers the detach, and a second attach detaches the first. One render is in flight at a time. While playing, each animation frame reads the preview clock at the instant the picture will be shown, the frame time plus a lead (two 60 Hz frame intervals until 8 round trips are measured, then the median of the last 8 round trips plus the median animation-frame interval), and posts a render at that time; a frame that finds a render in flight posts nothing (counted as a wait, the frame dropped), one whose time is not past the last posted time holds the picture (it never goes back), and the clock reaching the movie's end ends the run. While paused or scrubbing, a request made while a render is in flight becomes the single pending one, replacing an earlier one (latest wins), and is posted when the answer arrives. An answer to a render posted during a run is measured against the clock: more than 45 ms (`PLAYBACK_LATE_AFTER_US`) after its time was heard it is counted late, and no diagnostic reports it; nothing is posted again for it (Phase 5 K19). The counters (posted, answered, skipped, late, waits, replaced, holds, and the lateness and lead) are the controller's `counters()` ([Phase 5](design/phase-5-playback-and-export.md) stage 5.2).
- **Engine diagnostics** are codes with a severity and values, separate from the plan's (section 7) and, like them, with no UI text: `webgl2-unavailable`, `context-lost`, `context-restored`, `context-loss-unavailable`, `invalid-message` (echoing the message's type, cut to 64 UTF-16 code units), `invalid-size`, `render-failed`, `source-unavailable` (below), `preset-unavailable`, and `preset-program-failed`. A render that throws is answered with `render-failed` and a skipped frame, and the loop keeps running; if the context is lost when it throws, the throw is the loss and is answered as one (below). `preset-unavailable` carries the preset ID (cut to 64 UTF-16 code units), its slot (`transition` or `pan-zoom`), and the reason (`unknown`, or `invalid` for Pan & Zoom rectangles outside the picture), once per ID, slot, and reason until the next plan. `preset-program-failed` carries the preset ID, the stage (`compile` or `link`), and the driver's log cut to 512 UTF-16 code units, once per preset until the context is restored. Either way the frame is drawn, with the neutral fallback.
- **Frame source.** `FrameSource` is `engine`'s own input interface, exported from its root with `FrameRequest` and `SourceFrame`: given a request it resolves to a `VideoFrame` or an `ImageBitmap`, or to nothing. `media` implements it without importing `engine` (section 3), and the app's worker file passes it to `startEngineWorker`, so it lives in the worker and no frame crosses a message. It is not a platform adapter (section 13.1). A request carries the kind, the asset, its fingerprint, the plan's own resolved media object, the size limit, and for video the source time from the plan's mapping (section 7); before the layer's start and from its end on, which only a plan built by hand reaches, the request asks for `in` and `out − 1`, the layer's first and last source times, so a layer's timing alone never fails the frame. A photo frame arrives upright, its EXIF orientation applied (section 9); a video frame keeps its coded orientation, with no rotation or flip of its own. The engine owns each frame it receives and closes it exactly once, right after its upload and before any other wait, and also on every failure path. A frame requests all its sources before uploading any, the outgoing and incoming layers of a transition in the same request round, and if the context is lost meanwhile it closes them and skips the frame. A layer on both sides of a transition is requested once, and two video layers of one asset are two requests, each at its own source time. A photo's texture is kept, keyed by fingerprint, media variant, and source, until a plan no longer uses it or the context is lost; a video frame's texture lasts one frame. A missing asset makes no request. A source that resolves to nothing, rejects, or gives an invalid frame (an empty or fractional size, or a video frame with its own rotation or flip) leaves its layer drawn as the project background and is reported as `source-unavailable` with that reason, once per asset and reason until the next plan; the frame is still drawn. The engine sets no timeout, so a source that never settles stalls the message queue; the decoder pool owns timeouts (section 9).
- **Texture size.** The limit is the smaller of the GPU's largest texture and viewport sizes, and requests carry it. A frame larger than the limit is downscaled by the engine before upload: its longer side becomes the limit and the other keeps the proportion, rounded, at least one pixel. The backend draws it on a 2D `OffscreenCanvas` of that size with high-quality smoothing and uploads the canvas, synchronously, because an asynchronous resize would hold the frame open across a wait. A 2D canvas may store premultiplied alpha, so semi-transparent pixels of a downscaled frame can lose colour precision.
- **Backend.** `renderFrame` draws through `RenderBackend`, `engine`'s own interface over the GPU (section 2): its limits and renderer name, creating and deleting targets (a texture with its framebuffer), creating a texture from a source frame at a given size and deleting it, clearing a target, drawing an image (a texture or a target) into a whole-pixel rectangle of a target through a 2×3 matrix with `nearest` or `linear` filtering and optional alpha blending, reading a target's pixels back, presenting a target to the canvas, setting the canvas size, and context loss and restoration. It also compiles and runs fragment programs: creating a program links a whole GLSL ES 3.00 fragment shader to the backend's own vertex shader, which gives `v_uv` over the destination, and looks up its uniforms once; a compile or link failure throws `ProgramError` with the stage and the driver's log, after deleting what it created. Running a program draws it over a rectangle of a target with up to eight inputs (textures or other targets), bound in order to texture units and their sampler uniforms with `nearest` or `linear` filtering, and number or pair uniforms; a uniform the shader does not declare is skipped, and an input that is the target itself is refused before any GPU call. It never closes a frame it is given. It is not a platform adapter (section 13.1). The WebGL2 backend ([ADR-0007](adrs/0007-webgl2-renderer-with-data-only-presets.md)) asks for a context without alpha, antialiasing, depth, stencil, or a preserved drawing buffer, uses RGBA8 targets and textures, uploads frames top row first without premultiplying, and presents by blitting; its draw program is engine code in GLSL ES 3.00, not a preset. Without WebGL2 it reports `webgl2-unavailable`, with no WebGL1 fallback.
- **Render target and pool.** A `RenderTarget` holds the backend, the output size, a pool of intermediate targets of any size, and the program cache. The pool never hands out a target twice at once, gives ping-pong pairs whose read and write targets differ (section 8.3), deletes at the end of each frame the free targets that frame did not use, and deletes free targets of another size when the output size changes; `renderFrame` releases what it acquired and deletes its one-frame textures, also when it throws. The program cache compiles a preset's shader program on first use and keeps it; a program that fails to compile or link is remembered as failed, reported once, and not tried again. A compile or link that fails while the context is lost says nothing about the shader: it is neither remembered nor reported, and the error goes on to the render, which answers it as the loss.
- **Context loss.** On a loss the worker cancels the event, so the browser may restore the context, forgets the pooled targets, the kept photo textures, and the program cache, failures included, without deleting them, posts `context-lost` once, and skips renders while the context is lost. It also asks the context at the start of every render, because the event can come late, and again when a render throws: a throw while the context is lost, from a preset program, the engine's own draw program, or a target, runs the same loss handling and skips the frame as `context-lost`, not `render-failed`. After a restoration the next render recreates the targets, the draw program, the preset programs, and the textures it needs, and posts `context-restored` before its `frame-ready`. If the browser never restores the context, renders stay skipped.

### 8.3 Per-frame pipeline

```mermaid
flowchart LR
    S[Source<br/>video frame, image, or text raster] --> O[Orientation and rotation]
    O --> SB[Stabilization transform]
    SB --> PZ[Pan & Zoom]
    PZ --> F[Fit to canvas]
    F --> FX[Visual effects]
    FX --> FD[Clip fade]
    FD --> T{Transition?}
    T -- no --> C[Caption overlay]
    T -- yes --> TR[Transition composite<br/>with outgoing layer] --> C
    C --> OUT[Output]
```

- A step that draws is a render pass into a pooled target: ping-pong targets where a step reads and writes the same size, a target of its own size where the size changes. A step that only changes what a later step draws, such as Pan & Zoom, makes no pass of its own, and neither does a step with nothing to do for a layer, such as Pan & Zoom without a preset or a clip without effects, which hands its input on.
- The orientation and rotation step turns the source upright, then applies the clip's rotation, clockwise. A photo arrives upright, because decoding applied its EXIF orientation (section 9), so only the clip's rotation applies; a video frame arrives as coded, so the source's rotation applies first. The step copies the uploaded picture pixel for pixel, with no filtering, into a target of the oriented size, so it only permutes pixels. It is also the one place that turns the top-row-first upload into the bottom-row-first layout of every target.
- The fit step uses the clip's resolved media fit. It clears its target to the project background and draws the picture over it with linear filtering, so transparent source pixels show the background. `fit` scales the whole picture inside the canvas: its size is rounded to whole pixels and centred, an odd remainder going to the right or bottom bar. `fill` scales it to cover the canvas and crops around the center, to a fraction of a source pixel.
- Pan & Zoom interpolates its rectangles at `t` into a region of the oriented picture, and the fit step draws that region in place of the whole picture, in its one draw, so the picture is resampled once and no target follows the motion's size. Pan & Zoom rectangles keep the source picture's proportions with `fit`, so the picture area and its bars stay the same during the motion. With `fill`, they keep the canvas proportions. The motion runs over the layer's whole interval, its transitions included, so a clip keeps moving while it fades in or out.
- The transition step takes the outgoing and incoming layers, each drawn through the steps above at the frame's time from its own timing into a target of the output size, and runs the transition's shader into a third, with the transition's progress over its whole interval; the shader reads the outgoing picture as `u_from` and the incoming one as `u_to`, both with `nearest` filtering. The first clip's outgoing side is the project background colour, and a missing, unavailable, or text layer on either side is drawn as it would be alone. A transition preset the engine does not know, or whose program failed, is a hard cut at the transition's start, where the compiler's own fallback puts it: the incoming layer alone.
- Captions are an overlay above the sequence. Visual effects, clip fades, and transitions do not apply to them, so a caption spanning several clips stays stable. Their own entry and exit presets animate them.
- Video frames are uploaded from `VideoFrame` to a texture and closed immediately.

### 8.4 Preset system

Rendering presets as versioned data with no JavaScript is recorded in [ADR-0007](adrs/0007-webgl2-renderer-with-data-only-presets.md).

Every transition, visual effect, Pan & Zoom preset, clip fade, and text entry or exit preset is a catalog entry. A preset's definition is its metadata, in the catalog entry point (section 4), and its program, on the renderer side of `engine`, keyed by the same ID and of the kind its metadata names. Both are data, not code:

```ts
interface PresetMetadata {       // @moviemaker/engine/catalog
  id: string;                    // versioned, for example 'transition.wipe.bow-tie-horizontal@1'
  slot: PresetSlot;              // core's: transition, pan-zoom, effect, clip-fade, text-entry, text-exit
  kind: 'shader' | 'mesh' | 'particles' | 'transform';
  family: string; displayName: string;
  params?: ParamSchema;          // drives UI controls and validation; absent when the preset has no parameters
  framing?: PanZoomFraming;      // Pan & Zoom only: the start and end framing that resolvePanZoom turns into rectangles
}
// Renderer side, never exported by the catalog entry point:
type PresetProgram = …;          // GLSL ES 3.00 sources, mesh grid, particle emitter, or transform curves
```

- The engine runs every preset through a small set of generic code paths, one per kind. A `shader`, `mesh`, or `particles` preset is a render pass; a `transform` preset is applied by the draw of the step it belongs to, so Pan & Zoom's is the fit step's draw (section 8.3). Presets contain no JavaScript.
- A preset whose program or framing changes gets a new ID with the next version, and the old metadata and program stay.
- Shaders are GLSL ES 3.00, which both WebGL2 and OpenGL ES 3 accept, so a native renderer can load the same catalog (section 13.3). A transition's shader starts with `#version 300 es`, reads `in vec2 v_uv` (0 to 1 over the output, origin bottom left), writes `out vec4 out_color`, uses no `#extension`, and declares no uniform but `sampler2D u_from` and `u_to` (the outgoing and incoming pictures, each of the output's size), `float u_progress` (0 at the transition's start, towards 1 at its end), and `vec2 u_resolution` (the output size in pixels); a native renderer meets the same interface.
- A plan can come from another catalog, such as a newer app's, so the renderer checks every preset reference against its own catalog, by slot, and its programs, and draws the neutral fallback for one it cannot apply (section 8.2).

| Kind | Used for | Examples from the specification |
|---|---|---|
| `shader` | Full-screen fragment shader reading its input pictures and uniforms such as progress, clip progress, time, resolution, and parameters | Wipes, bars, checkerboard, dissolves, blur, pixelate, iris and shapes, black and white, sepia, posterize, threshold, edge detection, hue spectrum cycle, mirror |
| `mesh` | Tessellated grid with vertex animation | Page curls, flip, roll, fans, shatter, whirlwind, wrap |
| `particles` | Instanced sprites | Cinematic Burst (lens flares), stars |
| `transform` | Affine transform and opacity per layer or per glyph | Pan & Zoom, 360° spin, slide, spin in, fly in, scroll, zoom in |

The MIT-licensed gl-transitions collection is written in GLSL and can supply many `shader` transitions. Every preset has golden-frame tests (section 14).

### 8.5 Text

- Text is laid out by a shared layout module (wrapping, alignment, line height) and rasterized with Canvas2D in the worker into cached textures. The cache key is content, style, and output scale.
- Layout produces glyph runs, so `transform` presets can animate per glyph (Scroll, Swing Down) or the whole box (Fade, Zoom).
- **Fonts are bundled.** The `fonts` package ships the font set in section 8.5.1 and loads it with the `FontFace` API. `engine` imports it to load the set into its worker and resolve `fontId`, and `ui-kit` imports it for font pickers. Projects reference `fontId`, never system fonts. Text then renders the same on Android and desktop.

#### 8.5.1 Bundled font set

The app bundles 20 widely used font families. Common proprietary fonts such as Arial, Times New Roman, Courier New, Calibri, and Cambria cannot be redistributed, so the set includes metric-compatible substitutes for them.

| Category | Families |
|---|---|
| Substitutes for common system fonts | Liberation Sans (Arial), Liberation Serif (Times New Roman), Liberation Mono (Courier New), Carlito (Calibri), Caladea (Cambria) |
| Sans serif | Roboto, Open Sans, Lato, Montserrat, Noto Sans, Poppins, Inter |
| Serif | Noto Serif, Merriweather, Playfair Display |
| Display | Oswald, Bebas Neue |
| Casual and handwriting | Comic Neue, Dancing Script, Pacifico |

- **Licences.** All families use the SIL Open Font License or Apache 2.0. Each family's licence file is checked and shipped with it.
- **Styles.** Each family includes regular, bold, italic, and bold italic where the family provides them. Variable fonts are used where available. The text renderer synthesizes missing styles.
- **Size.** Fonts are subset to Latin, Latin Extended, Greek, and Cyrillic to keep the app small. Noto Sans and Noto Serif provide the broadest coverage.

### 8.6 Colour

The pipeline is 8-bit sRGB. HDR and 10-bit sources are converted to SDR during decode or upload. Conversion quality depends on the platform (section 15).

## 9. Media layer

| Function | Design |
|---|---|
| **Probe** | `probeAsset(access, location)` in `media` opens the location once through `MediaAccess` and tells a photo from a container by its first bytes, never by its name. Mediabunny reads the container metadata of videos and audio files (MP4 and QuickTime, Matroska and WebM, MP3, WAVE, ADTS, FLAC, and Ogg) through a source over the reader's range reads, with a cache of at most 8 MiB: duration, tracks, codecs, coded dimensions, rotation (clockwise, as the model's), frame rate, and audio presence; nothing is decoded. No single read that Mediabunny asks for may exceed 64 MiB: a file that needs one, such as one declaring a larger MP4 `moov` box, is unsupported, for probing and decoding alike ([Phase 3](design/phase-3-media-and-platform.md) stage 3.3, G13). Mediabunny reads no image format, so photos are probed by an in-house header reader in `media`, with no dependency: the coded width and height and the EXIF orientation of a JPEG (1 when absent), and the width and height of a PNG, reading at most the first 1 MiB in blocks of at most 64 KiB (the probe never reads a photo whole; decoding does, within a cap, *Image decode*); other image types are unsupported until they get a reader or go through `ImageConverter` (Phase 3 Q3.7). The result is the asset's kind and metadata in `core`'s types, its fingerprint and size, and diagnostics, such as a mirrored video imported without its mirroring (schema version 1 stores no flip, Phase 3 Q3.9); an abort, a read failure, an unsupported file, or an invalid header is a result, never a rejection. The probe uses no DOM API and runs on any thread. The result is cached on the asset. Probing runs as a probe job in the job worker (section 12). |
| **Fingerprint** | `fp1-<size>-<hex>`: the file size, and the SHA-256 (Web Crypto) of the first, middle, and last 1 MiB, concatenated in file order; the middle mebibyte starts at `floor((size − 1 MiB) / 2)`, and a file of at most 3 MiB is hashed whole, each byte once. At most 3 MiB is read, and only after a successful probe. Web Crypto's `crypto.subtle` exists only in a secure context: without it `probeAsset` throws before it opens the location, and a probe job fails `environment-unsupported` before any read. Used for relinking and as the cache key. |
| **Video decode** | `createMediaFrameSource(access, options)` in `media` implements the engine's frame source (section 8.2) without importing `engine`, and runs in the engine worker. Video goes through a pool of decoder slots, two by default (one per transition layer); the app passes the capability profile's decoder count, so it can be set per device, because Android limits hardware decoders. A slot is one asset's reader, its Mediabunny input, and at most one open sample iterator, which is one WebCodecs `VideoDecoder`; only `src/mediabunny-input.ts` touches Mediabunny. A request gets the frame whose presentation interval contains the source time: a slot advances its iterator while no key frame lies between its current frame and that time, and otherwise seeks from the key frame at or before it. Each slot keeps a frame cache around its current frame, two frames behind and two ahead, clamped so that one decoder never holds more than five frames, because Chrome's decoder stops producing frames when too many of its frames are held ([Phase 3](design/phase-3-media-and-platform.md) stage 3.3, benchmark). The cache's byte budget, 64 MiB over all slots, is a soft cap: it never evicts a slot's current frame or the first one ahead, so very large frames take more (about 71 MiB for two slots at 4K and 285 MiB at 8K; Phase 3 Q3.25). Every frame handed out is a copy the caller owns, scaled down first when it exceeds the request's size limit. Every request settles within a timeout the pool owns (10 s, queue time included). Frames keep their coded orientation; the engine applies the track's rotation (section 8.3). |
| **Intermediates (desktop)** | When WebCodecs cannot decode a source, for example HEVC on Windows without the HEVC extension or on Linux, the FFmpeg sidecar transcodes it once into a high-quality H.264 intermediate at source resolution, cached by fingerprint. Proxies and export use the intermediate. On Android, the app reports that the format is not supported on the device. |
| **Image decode** | A photo is read whole for decoding, in range reads of at most 8 MiB, only when it is at most 64 MiB and its coded size at most 100 million pixels; a larger one is refused as too large, and the encoded bytes are dropped once decoded (Phase 3 Q3.20 and Q3.23). A photo takes no decoder slot, and `media` keeps no decoded photo: the engine keeps the texture. `createImageBitmap` downscaled to the largest size needed (export resolution × maximum Pan & Zoom factor) and clamped to the GPU's texture limit, which each frame request carries; the engine downscales any larger frame itself before upload (section 8.2). EXIF orientation is applied, so photos reach the engine upright (section 8.3); the probe stores a JPEG's EXIF orientation and orientation 1 for a PNG, whose `eXIf` chunk it does not read, and decoding must agree with what it stored: a decoded size that disagrees is refused (Phase 3 stage 3.2 *Plan*, *O*; Chrome applies a PNG's `eXIf` orientation, so such a PNG is refused, stage 3.3). HEIC goes through a platform adapter. |
| **Proxies** | Generated on demand in a background job when the capability profile says the original cannot be decoded and scrubbed smoothly, for example long-GOP 4K or HEVC on a mid-range phone. Clips nearest the playhead go first. Proxies are short-GOP H.264 at about 540p–720p, stored in the cache by fingerprint. Other sources preview from the original. Export never uses proxies. |
| **Thumbnails and waveforms** | Filmstrip thumbnails and waveform peaks, generated in the background and cached by fingerprint. A thumbnail is made by a thumbnail job (section 12) through the job worker's own frame source: a photo upright, or the video frame at the start of the requested tenth of a second turned clockwise by the video's rotation, drawn on an `OffscreenCanvas` with its longer side 96, 192, or 384 pixels and never upscaled, encoded as JPEG at quality 0.8. Its cache entry is keyed by the fingerprint, the side, and for a video the tenth of a second, with no project or location, so the same file in two projects shares one entry. |
| **Capabilities** | A capability profile, gathered at startup, says what the device can do. Each package gathers the part it owns and only the app composes them, so no profile type exists below the app: each app composes it and hands it to `app-state`'s session, whose store keeps it as a read-only slice typed by the app (`AppState<P>`), set once when it resolves ([Phase 3](design/phase-3-media-and-platform.md) Q3.27, [Phase 5](design/phase-5-playback-and-export.md) Q5.14). `media` asks WebCodecs' `isConfigSupported()` for a fixed list of decode and encode configurations (`probeMediaCapabilities`: H.264, HEVC, VP9, and AV1 video, and AAC, MP3, Opus, and FLAC audio), each answered `supported`, `unsupported`, or `unknown` (a missing class, a throw, or no answer within a timeout, which callers treat as "try and see"), keeps the definitive answers in memory for the life of its thread, and reports the decoder count; nothing is decoded or encoded. `checkVideoDecode` asks the same of one asset's own codec and size, so the app reports a codec the device refuses as a diagnostic before any decoding, and the frame source blocks such an asset after its first refusal. `engine` reports its texture limit and renderer name in its `ready` message and keeps using that limit itself: nothing in the profile is passed back to it (Q3.29). `@moviemaker/platform/browser` reports which browser APIs its implementation needs and finds (`browserSupport`). The app adds device facts (processor count, memory, cross-origin isolation), gathers the media part in the engine worker, where decoding runs, and passes its decoder count to the frame source. The profile is plain data, kept in memory and never written to disk, because a browser or WebView update changes it. It drives decoder limits, export preset filtering, proxy decisions, and the Android WebView check (section 13.3). |
| **I/O** | Media is read with range requests through a platform-provided URL or a reader (section 13). Video and audio are never loaded whole into memory; a photo is read whole for decoding, within a cap (*Image decode*, Phase 3 Q3.20). |

## 10. Audio

One mixer for preview and export, fed by prepared PCM, is recorded in [ADR-0008](adrs/0008-shared-audio-mixer-with-prepared-pcm.md).

### 10.1 Sources and mix

Three sources are mixed into a stereo bus at 48 kHz:

1. **Embedded video audio**, when `audioEnabled` is true. It follows the clip's speed, pitch mode, volume, and audio fade-in and fade-out (None, Slow, Medium, Fast). During a transition, the outgoing clip's embedded audio crossfades into the incoming clip's embedded audio over the transition duration.
2. **Music tracks**, each holding one or more songs with their start time, in and out points, fade in and out, and volume. Songs on different tracks can overlap and are mixed. Each track has its own volume.
3. **Narration track**, with the same controls as music. Narration clips are anchored to visual clips (section 5.2).

The edit plan compiler computes the gain envelopes (section 7): volume, fades, and transition crossfades, and, once its amount and ramps are decided, ducking of music under narration.

### 10.2 Audio preparation, speed, and pitch

Every audio source is decoded and converted to 48 kHz stereo ahead of time by an audio preparation job in `media`'s job worker (section 12). It decodes the asset's primary audio track through Mediabunny's `AudioSampleSink` (a WebCodecs `AudioDecoder` underneath), makes stereo (a mono source copied to both channels at full level; of more than two, the first two, provisional; values stay as decoded, with no gain or clipping), and resamples with an in-house windowed-sinc resampler, a pure module of `media` that runs on any thread, streams, and gives the same output for any division of its input into chunks; output frame `n` is input position `n × rate / 48 000`, computed from integers, so it does not drift, and a 48 kHz input passes through unchanged ([Phase 4](design/phase-4-audio.md) Q4.1, Q4.6). Its kernel has at most 64 taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above, and keeps tones up to min(18 kHz, 0.408 × rate) within 0.1 dB with components at or above 24 kHz at least 80 dB down (Q4.12). At speed 1 one prepared file covers an asset's whole audio track, keyed by its fingerprint alone (Q4.8). Frame 0 of a prepared file is source time 0 as the file states it, and the file covers `[0, D)`, `D` being the decoded track's end: decoded frames before timestamp 0 (a declared priming) are dropped, a track that starts after 0 is preceded by zeros, frames past `D` (padding) are dropped, and a shortfall of at most 4 096 input frames is filled with zeros; a delay the file does not declare stays in the prepared audio, the same in preview and export (Q4.11). Every decoded chunk is placed at its own timestamp ([Phase 4](design/phase-4-audio.md) Q4.13): its position is the timestamp's magnitude in input frames rounded half up, with its sign applied; a chunk that starts more than one frame after the frames placed so far is preceded by zeros, one that starts more than one frame before them loses its overlapping frames, and one within one frame is taken as contiguous. Only positions in `[0, D)` are written, so the file always has the frame count its header states, and the 4 096-frame shortfall rule applies only to the end. A duration or a chunk timestamp that is not a whole, safe number of microseconds (a negative duration included) fails the job `source-unavailable`. Mediabunny itself builds decoded audio timestamps from the decoded durations, returning to the packet's timestamp only when they differ by a whole chunk, so a container's millisecond rounding never reaches the job, and a gap or overlap shorter than one chunk is not seen. A speed or pitch change adds prepared audio keyed by fingerprint, range, speed, and pitch mode. For a speed change, the user chooses the pitch mode of each video clip:

- **`shift`**: resample, so pitch changes with speed.
- **`preserve`**: time-stretch with Signalsmith Stretch. Where time-stretch runs is open, because the preparation job is in `media`, which does not import `audio` ([Phase 8](design/phase-8-feature-widening.md) Q8.5).

Prepared PCM lives on disk in the `cache` store as `pcm1-<fingerprint>.pcm`, in the prepared-audio cache (section 12), in the `pcm1` format: a 32-byte little-endian header (the magic `MMPCMF32`, format version 1, header length, rate 48 000, 2 channels, the frame count) followed by interleaved 32-bit floats, and a file is valid only when its size is exactly the header plus 8 bytes a frame (Q4.3). The format's name and version change together when the file's layout or meaning changes (rate, channels, the trimming rule, what frame 0 is), not for a change to the resampler alone. It is read by range: `audio` declares the reader the mixer needs, `PreparedAudioSource`, whose `open(fingerprint)` gives a prepared file whose `read(start, into)` fills interleaved stereo frames from `start`, zeros at and past its end, so that any range reads the same samples as the whole file; failures are results (`not-prepared`, `invalid`, `aborted`, `io-error`), never rejections. `media` implements it, `createPreparedAudioSource({ access, appPaths })`, without importing `audio`, and `app-state` or the app's worker start-up connects them (section 4). Preview and export read the same prepared audio, so they sound the same, and preview never time-stretches in real time.

### 10.3 Preview clock

The `AudioContext` clock is the master clock ([ADR-0008](adrs/0008-shared-audio-mixer-with-prepared-pcm.md)). The **preview clock** in `audio`, `createPreviewClock`, turns it into the movie time being heard, and the playback controller uses it (section 14.1), so the picture matches what the user hears ([Phase 4](design/phase-4-audio.md) Q4.26). The heard context frame comes from `getOutputTimestamp()` alone, projected from its `performanceTime` to the instant read; a pair whose `contextTime` is 0 or that is more than 50 ms old is not used. Its `contextTime` already includes the output latency (Chrome on Windows: the 58 ms of `baseLatency` plus `outputLatency` measured inside it), so `outputLatency` and `baseLatency` are recorded in the clock's statistics, never added (Q4.28 (a); no ADR: ADR-0008's "corrected by `getOutputTimestamp()` and `outputLatency`" is read as deciding the master clock and its correction for the output path, not a formula). On Android, output latency is often 100–200 ms. Video follows the clock and drops late frames rather than drifting (below). When the plan has no audio, the clock still runs from the `AudioContext` (the processor mixes silence), so an edit that adds the first sound changes no mode; it runs in `'system'` mode on `performance.now()` only when no host can run: the app gave the controller no audio ports, or the context or the host was refused or has failed for good ([Phase 5](design/phase-5-playback-and-export.md) Q5.46 (a)). In `'audio'` mode it holds while the context is not running, the output timestamp is unusable, or the run's anchor is not yet heard, and after holding for the hold limit (2 s by default) it falls to `'system'` mode from the held time, with no switch back within a run, so the picture still plays, silently, at the right speed (Q4.34 (a)).

The preview host's processor (section 10.4) takes a **clock anchor**, the processor's pairing of the output frame it mixes first in a render quantum with that quantum's first context frame (`currentFrame`), in its epoch: a `'start'` anchor at its first mixed quantum after a seek or a play, and a `'jump'` anchor at any mixed quantum whose `currentFrame` is not the previous mixed quantum's plus that quantum's length. Chrome's context clock may jump 4 or 8 render quanta right after a context's first quantum ([Phase 4](design/phase-4-audio.md) stage 4.3 G3, Q4.27 (A)); the `'jump'` anchor records it. The clock maps the heard frame through the latest anchor at or before it, never past the next anchor's position, so it holds through a jump's gap rather than running into it. A run starts after the host's `seek` (and `play`) and holds at its start time until that seek's `'start'` anchor is heard, about one priming plus the output latency; its time stays within the run's start and the movie's end and never goes below an earlier reading of the same run at an earlier instant. A resume after a pause is a seek to the paused time (Q4.33 (a)).

**Late frames.** During play the page keeps one render in flight. At each animation frame it reads the clock at the instant the picture will be shown, now plus a lead (the median of recent render round trips plus one frame interval, so it adapts as renders slow down or speed up), and posts that time only when no render is in flight, the time is neither the one last posted (unless that render was skipped) nor earlier than the latest one posted, and the clock has not already passed it at the current instant; otherwise it posts nothing for that animation frame, and a frame not posted because a render was in flight is dropped. So nothing queues in the engine worker and nothing needs discarding there (section 8.2). A frame answered more than 45 ms (section 15's A/V criterion) after its time was heard is counted late; no diagnostic reports it yet (Q4.30 (a)). The playback controller's render driver follows these rules (section 8.2, *Driving it*); it replaced the playground's sync driver of [Phase 4](design/phase-4-audio.md) stage 4.4 ([Phase 5](design/phase-5-playback-and-export.md) stage 5.2).

**The controller's audio.** The playback controller (section 14.1) creates and owns the preview's audio from three factories the app passes (`PlaybackAudioPorts`): `createContext`, the worklet module's URL, and `startFeeder`, which starts a feeding worker. The first `play()` creates the 48 kHz context synchronously, inside the user's gesture, and every `play()` resumes it there before any await; the controller then creates the host (`createMixPreviewHost`, one feeding worker per host), sends it each new plan once, and runs each run on a preview clock it creates: `seek` and `play` on the host, the clock started at the run's time. A host's `play()` that answers `unsupported` is asked again up to 3 more times (`PLAYBACK_MAX_PLAY_RETRIES`, Phase 4 G16); after that the run goes on silently on the system clock until the next `play()`. A host that fails, in its creation, its `play()`, or its statistics, read every 100 ms (`PLAYBACK_FEED_POLL_MS`) while it lives, is closed with its feeding worker and replaced, at most 3 times per controller (`PLAYBACK_MAX_HOST_RECOVERIES`); meanwhile the run goes on on the system clock, and a run on the system clock that a host's `play()` then answers is moved back onto the host at the time read. Once no host can run, the movie plays silently on the system clock. The state's `sound` says whether the sound is on and, if not, why: `no-audio-ports`, `not-started`, `wrong-sample-rate`, `unsupported`, or `host-failed`, for logs and a developer's view, never UI text; each failure is also a `playback` diagnostic (section 14.1). A cold start that holds past the hold limit falls to `'system'` mode as above (Phase 5 Q5.71). A pause stops the clock and pauses the host together; a scrub pauses the run and is silent, and its end restarts the run at its last time with one `host.seek`. The app's page or window being hidden pauses the run; being shown again does not resume it. `dispose()` closes the host, terminates the feeding worker, and closes the context.

### 10.4 Shared mixer

One mixer in `audio` reads prepared PCM, applies the gain envelopes, and sums the sources. All sources are already 48 kHz stereo (`MIX_SAMPLE_RATE`, `MIX_CHANNELS`), so the mixer does not resample. It has two parts, because an `AudioWorklet`'s `process` cannot wait for a read ([Phase 4](design/phase-4-audio.md) Q4.16):

- **The mixer** (`createAudioMixer`) is synchronous: `mix(plan, start, frames, into, source)` overwrites `into` with the bus of output frames `[start, start + frames)`, frame `k` being timeline time `k / 48 000` s, and returns how many source frames the source did not hold, which play as silence. It reads only the plan's audio segments (`MixPlan`) and pulls each segment's prepared frames from a `MixSource`, a synchronous `pull(fingerprint, start, frames, into)` that answers contiguously from `start`. Frames map to timeline and source time in exact integers: a frame's gain is `core`'s `gainAt` at its time rounded to the microsecond (section 7), the same on both channels, and the source frame read is within half a frame of `toSourceTime`'s position. A segment at a speed other than 1 plays silence and is never pulled (Phase 8 prepares other speeds); source frames outside the segment's stored range are not pulled, and those past the end of the prepared audio are the reader's zeros, so they play silence too (Q4.17). A source sample that is not finite is read as 0. The sum, in plan order and in double precision, is clipped to [−1, 1] (Q4.18). A frame's value depends only on its index, the plan, and the source's samples, so any division of a range into calls gives the same bus over a source that answers alike for any division. It uses no DOM, Web Audio, promise, timer, or `AbortSignal`, and allocates per call nothing once running: its scratch at creation, and each plan's schedule at that plan's first `mix`, kept per `audio` array, so its caller passes one plan object per edit, as the compiler's memoised plan is (section 7; Q4.19).
- **The mix feed** (`createMixFeed`) is the asynchronous part, over a `PreparedAudioSource`, and is itself a `MixSource`. `fill(plan, start, frames, { signal })` reads, for a range of at most `maxFrames` frames (10 s by default), the source frames every audible segment needs, replacing what it held. It opens one reader per fingerprint, keeps it while a segment ahead needs it, and closes it otherwise; a reader that fails (`not-prepared`, `invalid`, `io-error`) makes its segments silent and is reported once in the fill's result as an issue, with no further open until `reopen(fingerprint)`, which the app calls once that asset's preparation is done. An abort marks nothing failed. Its buffers are bounded by the segments audible at once in a fill.

The mixer's and the feed's tests read through fakes of `PreparedAudioSource` and `MixSource`, since `audio` never imports `media`.

- **Preview:** the mixer runs in an `AudioWorklet`, in the **preview host**, three parts of `audio` joined by one **mix ring** (Phase 4 stage 4.3):
  - **The processor** (`defineMixProcessor`, over the worklet scope's `AudioWorkletProcessor`, which the app's worklet module passes in and registers as `MIX_PROCESSOR_NAME`) mixes once per render quantum, taking the quantum's length from its output on every call (128 frames in Chrome today), with the ring as its `MixSource`. It keeps the plan of each `plan` message until the next, so the mixer builds one schedule per edit. It is silent and does not advance while paused, before the ring is primed, or without a plan; it never throws (a failing `mix` is reported once, then silence). It takes the clock anchors (section 10.3) and posts each to the host once, when it takes it; it reports its position, the quanta mixed, the source frames the ring did not hold, its first anchor, and the `'jump'` anchors taken since the last seek (`anchorJumps`).
  - **The feeder** (`startMixFeeder`, in the app's feeding worker, over a `PreparedAudioSource`) keeps a mix feed filled up to the **read-ahead** past the play position (48 000 frames, 1 s, by default) in fills of half of it, and copies each audible run of source frames into a lane of the ring. It checks every 10 ms and after each fill, and with the port transport also on the processor's position and returned-buffer messages. A feed's issues reach the host once each.
  - **The host** (`createMixPreviewHost`, on the page) loads the app's worklet module, creates the node (no input, one stereo output) and connects it to the destination, chooses the transport, joins the processor and the feeder with a `MessageChannel`, and offers `setPlan`, `play` (resuming the context, from a user gesture), `pause`, `seek`, `reopen`, `stats`, `anchors`, and `close`. `play` answers `unsupported` when the context is not running 1 s after `resume()`, which Chrome can take longer than, so its caller retries ([Phase 4](design/phase-4-audio.md) stage 4.4 G16, [Phase 5](design/phase-5-playback-and-export.md) stage 5.2). `anchors()` gives the current epoch's clock anchors, its `'start'` anchor first, at most 16 (the first and the 15 latest), and none from a `seek` until the processor mixes; an anchor of an earlier epoch is dropped, and one of a later epoch (the rollover's) starts a new list. It needs a 48 kHz context, and it resolves a typed failure (`unsupported`, `module-failed`, `processor-failed`, `feeder-failed`) rather than rejecting. The context and the feeding worker are their owner's, not the host's, so its `close` leaves both: in the apps, the playback controller's, created from the app's factories (section 10.3, *The controller's audio*; [Phase 5](design/phase-5-playback-and-export.md) Q5.31 (b)).
  - **The mix ring** is one buffer: four 32-bit control words (the processor's epoch, its play position in the epoch, the epoch the feeder has primed, and the frames missing), then the lanes (8 by default, at most 32), each a 128-byte header (the fingerprint, the epoch, the run's first source frame, the frames written) and a circular block of twice the read-ahead of stereo 32-bit floats, about 6.1 MB at the defaults. A lane holds one contiguous run of one fingerprint's source frames. The feeder writes a block's samples and then publishes it with an `Atomics.store` of the written count; the processor loads that count before reading, and `pull` answers from the lane holding the most frames from `start`, never across a frame it does not hold. A frame is released for overwriting once the play position has passed every output frame that reads it.
  - **Two transports, one reader** (`chooseMixTransport`, at runtime): `'shared'` when the page is cross-origin isolated and has `SharedArrayBuffer`: the ring is one `SharedArrayBuffer` that both sides use in place; otherwise `'port'`: the processor keeps the ring in a private `ArrayBuffer` of the same layout, the feeder transfers each written block over the `MessageChannel`, the processor copies it in and transfers the buffer back for reuse, and posts its play position every 8 quanta.
  - **Seek** starts a new **epoch**: the processor sets its position, stops mixing, and ignores every lane of an earlier epoch, so the ring is flushed; the feeder aborts its fill, frees the lanes, and **primes** the whole read-ahead from the new frame before announcing the epoch primed; the processor then resumes at exactly that frame. A seek is silent for one priming.

  The playground is served with COOP (`same-origin`) and COEP (`require-corp`) headers by `vite` and `vite preview`, so its pages and workers are cross-origin isolated and the shared transport is exercised; the port transport is exercised in the same run on pages whose responses the test strips of the two headers ([Phase 4](design/phase-4-audio.md) Q4.2, Q4.21).
- **Export:** the same mixer runs in a worker in chunks of about 10 seconds, each a mix feed's `fill` then the mixer's `mix`, so long projects do not need one huge buffer. Ten minutes of stereo float audio is about 230 MB. Each chunk goes to `AudioEncoder`.

`OfflineAudioContext` is not used. It is not available in workers, and it would duplicate the mixing logic.

## 11. Export

```mermaid
sequenceDiagram
    participant UI
    participant EC as Export controller
    participant ENG as Engine worker
    participant VE as VideoEncoder
    participant AE as AudioEncoder
    participant MX as Muxer (Mediabunny)
    participant SK as Export sink (platform)
    UI->>EC: start(preset)
    EC->>EC: compile plan (originals)
    loop each frame n
        EC->>ENG: renderFrame(t_n)
        ENG->>VE: VideoFrame
        VE->>MX: encoded chunk
    end
    loop each audio chunk
        EC->>AE: AudioData
        AE->>MX: encoded chunk
    end
    MX->>SK: streamed bytes
    SK-->>UI: done (file location)
```

- **Export presets** define resolution, frame rate, container, video codec and bitrate, and audio codec. The UI offers only presets the capability profile supports, so mobile devices may see fewer options.
- **Default output** is MP4 with H.264 and AAC. When WebCodecs lacks an encoder, the platform fills the gap: the FFmpeg sidecar on desktop, or MediaCodec AAC encoding on Android. The last resort is WebM with VP9 and Opus, and the UI explains why. Opus in MP4 is not offered, because many players do not support it.
- **Backpressure.** The controller pauses rendering while `encodeQueueSize` is above a threshold, which keeps memory flat.
- **Streaming output.** The muxer writes progressively to a platform **export sink** and never holds the whole file in memory.
- **Before encoding,** pending jobs that the plan needs, such as stabilization analysis, intermediates, and audio preparation, run first and report progress.
- **Cancel** stops cleanly and deletes the partial file. Progress and ETA come from the frame index.
- **Keep awake.** Export holds a keep-awake lock. On Android, export runs in the foreground with a progress screen (section 13.3).
- **Desktop FFmpeg sidecar** ([ADR-0009](adrs/0009-desktop-ffmpeg-sidecar.md)). The Electron app bundles an LGPL FFmpeg build that runs as a separate process. It creates intermediates for sources WebCodecs cannot decode (section 9) and encodes streams WebCodecs cannot encode, such as AAC on Linux. H.264 encoding through the sidecar uses OpenH264 or platform hardware encoders, because libx264 is GPL. Frames still come from `renderFrame`, so preview and export still match.

## 12. Background jobs and caches

A job scheduler in `media` runs work in workers with priorities, cancellation, and progress:

| Job | Trigger | Cache key |
|---|---|---|
| Probe and fingerprint | Import, relink | None on disk: the result is kept on the asset (section 9); probes of one location in flight are one job |
| Proxy generation | Capability profile requires a proxy for a video, nearest to the playhead first | Fingerprint, proxy profile |
| Intermediate transcode (desktop) | Video that WebCodecs cannot decode | Fingerprint, intermediate profile |
| Thumbnails and waveform | Import | Fingerprint; for a thumbnail also its side and, for a video, the tenth of a second |
| Audio preparation (decode, make stereo, resample; time-stretch, section 10.2) | Import, speed or pitch change | Fingerprint at speed 1, for the whole track; with a speed or pitch change also range, speed, mode |
| Stabilization analysis | Stabilization enabled | Fingerprint, range, algorithm version |
| HEIC conversion | Import of HEIC | Fingerprint |

Caches live in the platform cache directory. A size limit with least-recently-used eviction keeps them bounded. A missing cache entry is always recomputable.

**Scheduler.** At most a fixed number of jobs run at once (two by default). Queued jobs start by priority, `user`, then `normal`, then `background`, and in submission order within one; a running job is never pre-empted, and a waiting one never gains priority with age. Submissions of one job (the same kind and key) while it is queued or running share one run, at the highest priority asked, which is aborted only when every caller has cancelled. Every caller gets exactly one outcome, `done`, `failed` with a code, or `cancelled`, and progress as a fraction that never decreases, at most every 100 ms. Each job kind has a timeout (30 s for a probe, 15 s for a thumbnail, 10 minutes for prepared audio), after which the job fails, its signal is aborted, and its slot is freed; a run that ignores its signal is not stopped. Jobs are not resumable: a crash loses those in flight, and whoever needs a result asks again. The scheduler uses no DOM and runs on any thread.

**Job worker.** The app owns the job worker's file, which calls `startMediaJobWorker(port, { access, appPaths })` from `media`'s root with the platform's `MediaAccess` and `AppPaths` created in that worker, as the engine worker's file calls `startEngineWorker` (section 8.2); the page submits jobs through `createMediaJobClient(port)`. Messages are plain data, checked at the boundary: page to worker `submit`, `cancel`, `set-priority`, and `dispose`; worker to page `progress`, `done`, `failed`, `cancelled`, and `invalid-message`. The worker gives each job id one outcome, refuses a submission beyond a limit of live jobs (`busy`), and makes its own frame source, with one decoder, for thumbnails, so with the preview's two up to three decoders run at once. The client settles every pending job as failed when the worker reports an error or an unreadable message. The defaults (`MEDIA_JOB_DEFAULTS`) are provisional and measured on devices in [Phase 9](design/phase-9-android-app.md) stage 9.5; the `dispose` message, the live-job limit, and the client's failure codes were added beyond the plan first approved and ratified by the user ([Phase 3](design/phase-3-media-and-platform.md) Q3.31). The skeleton's job kinds, `probe`, `thumbnail`, and `prepared-audio` ([Phase 4](design/phase-4-audio.md) Q4.6), are a closed set in `media`. A `prepared-audio` job for an asset with no audio track answers that there is none and stores nothing; the app submits it only for assets whose probe found audio. Its job worker opens the prepared-audio cache beside the thumbnail cache, with its own budget option. On `dispose` it disposes both caches, each writing its recency index; its own frame source is not disposed on that path ([Phase 5](design/phase-5-playback-and-export.md) stage 5.1, G62).

**The session's job worker.** In an app, `app-state`'s session starts the job worker through the app's factory once the staged-file sweep has settled (section 13.1), starts a new one when it reports an error, at most 3 times in a session, and at its close sends `dispose` without terminating it. It keeps one location and probed rotation per fingerprint, only for fingerprints it computed itself, and re-probes the assets of an opened project at `background` priority, because the file's fingerprints come from another run.

**Thumbnail cache.** It reads and writes only the `cache` store of `AppPaths` (section 13.1). An entry's name is its key alone, as one flat name, `thumb1-<fingerprint>-s<side>.jpg` or `…-s<side>-t<tenth>.jpg`, because a store name has one segment (Phase 3 Q3.30); `thumb1` changes when the thumbnail's form does. An entry is written whole or not at all through the store's writer, so a cancelled or failed job leaves none, and it is a whole JPEG (its start and end markers, at least 8 bytes) when the cache opens and when it is read, else it is deleted and recomputed. After each write the cache lists the area and, above its budget (512 MiB, provisional), deletes the least recently used entries until the total is at most 90 % of it, never the entry being written or the one just returned; it counts, checks, and evicts only `thumb1-` files ([Phase 4](design/phase-4-audio.md) Q4.7). Recency is the last use in this worker, kept in an index file in the same area written at most every 30 s and on disposal, else a file's modification time; the listing, never the index, says what exists. Two tabs share the area, each with its own index, and at worst evict each other's entries. Deleting the area loses only time.

**Cache partition and the prepared-audio cache.** The `cache` store holds several caches, each owning one name prefix and one index: the thumbnail cache `thumb1-` and `index-lru1.json`, the prepared-audio cache `pcm1-` and `index-pcm1.json`. Each counts, checks, deletes, and evicts only the files of its own prefix, through one least-recently-used implementation in `media`; a file of no known prefix is left alone ([Phase 4](design/phase-4-audio.md) Q4.7). The prepared-audio cache's entries are written whole by the `prepared-audio` job, so a cancelled or failed job leaves none, and are checked against the `pcm1` format (section 10.2) when the cache opens and on every lookup. Its budget is 2 GiB (`preparedAudioBudgetBytes`, provisional, measured on devices in [Phase 9](design/phase-9-android-app.md) stage 9.5); above it, entries are deleted least recently used first until the total is at most 90 % of it, with the thumbnail cache's protections. An entry being read is never evicted or deleted: a reader holds a shared Web Lock `moviemaker-pcm1-<fingerprint>` from before it opens the file until it closes it, and the cache deletes a `pcm1-` file only while holding that lock exclusively, asked for without waiting, skipping the file when a reader holds it. Where the job worker has no Web Locks, the prepared-audio cache neither evicts nor deletes and reports that it is over budget; a reader whose lock request fails for a reason other than an abort, or whose context has no Web Locks, reads without a lock ([Phase 4](design/phase-4-audio.md) Q4.14, ratified 2026-12-09, and kept in [Phase 5](design/phase-5-playback-and-export.md) stage 5.1, where only the writers' rule changed, section 13.1). Two tabs may prepare the same file at once; the second write replaces the first whole.

### 12.1 Stabilization

Stabilization is a planned feature. The architecture reserves these hooks:

1. **Analysis job:** estimate inter-frame motion (feature tracking), smooth the camera path, and store a per-frame transform track (translation, rotation, scale) for the clip's source range.
2. **Edit plan:** reference the transform track and the `strength` setting.
3. **Renderer:** apply the transform and a compensating crop in the stabilization pass (section 8.3).

The rest of the system does not change when the analysis algorithm is implemented or replaced.

## 13. Platform layer

### 13.1 Adapter interfaces

| Interface | Responsibility | Thread | Electron | Android | Browser (playground) |
|---|---|---|---|---|---|
| `ProjectFiles` | `list`, `chooseToOpen`, `chooseToSave`, `read`, and `write` of `.mmproj` text: UTF-8, at most `MAX_PROJECT_FILE_BYTES` (64 MiB), each write replacing the file atomically | UI | Native dialogs, `fs`; `list` gives recent projects | Project list in app storage (`chooseToOpen` is `unsupported`). SAF for importing and exporting `.mmpack` files. | OPFS `projects/`, as on Android |
| `AssetPicker` | `pick('visual' \| 'audio')`: one or more files, each a location `MediaAccess` reads, with its name, size, and MIME type | UI, from a user gesture | Native dialog | Photo Picker (images and video) and SAF (audio). The selection is copied into the app media folder (section 6.1). | `showOpenFilePicker`, else `<input type="file">`; each file copied into OPFS `media/`, all or nothing |
| `MediaAccess` | `open(location)` gives a reader of the size and of byte ranges `[start, end)`; never a whole asset | Any | Custom `media://` protocol | Plugin-served URL with range support for files in app storage | OPFS `slice`, or a same-origin HTTP `Range` request |
| `ImageConverter` | HEIC and other unsupported image formats | | libheif (WASM) in a worker | Android `ImageDecoder` | None |
| `MediaTranscoder` | Intermediates for undecodable sources, and encoders missing from WebCodecs | | FFmpeg sidecar process | MediaCodec AAC encoder | None |
| `Capture` | Photo and video capture, narration recording | | `getUserMedia` and `MediaRecorder` | System camera intent. `getUserMedia` or native recorder for narration. Results go into the app media folder. | None |
| `ExportSink` | `open({ suggestedName, mimeType })` gives a writer of chunks at byte positions; `close` gives the file's location and display name, `abort` deletes it (unless a `close` already replacing the name wins, see *Writers*) | UI | Write stream in main via IPC | Plugin writes to MediaStore (`Movies/`) | OPFS `exports/`, under an unused name |
| `KeepAwake` | `acquire()` gives a hold; the device may sleep once every hold is released | UI | `powerSaveBlocker` | Keep-screen-on flag | Screen Wake Lock, requested again when the page is visible again |
| `AppPaths` | `store('data' \| 'cache' \| 'recovery')` gives a store of named files: `location`, `create` (a writer), `list`, `delete`; no paths. The `cache` store holds only recomputable data (section 12) and may vanish at any time | Any | `app.getPath` | App-specific storage | OPFS `data/`, `cache/`, `recovery/` |
| `Permissions` | Camera and microphone access | | OS prompts | Runtime permissions and WebView permission grants | None |

The interfaces import no other package (section 4). They deal in bytes, byte ranges, opaque location strings, and small types of their own, never project model types; `app-state` and `media` translate between those and `core` types, so a change to the project model never reaches an adapter implementation. The six with members were approved as written in [Phase 3](design/phase-3-media-and-platform.md) stage 3.1 *Plan*, *B* (Q3.2); the other four get theirs in the phase that needs them. Common rules:

- **Results, not rejections.** Every expected outcome (I/O, the user's choice, an abort) is a `PlatformResult`, either `{ ok: true, value }` or `{ ok: false, failure: { code, message } }`, with the codes `not-found`, `permission-denied`, `cancelled`, `aborted`, `unsupported`, `changed`, `too-large`, `no-space`, and `io-error`; the message is for logs, never UI text. Misuse the types cannot prevent (an invalid range or store name, a closed reader or writer, a second write in flight) throws a `PlatformUsageError` with the code `invalid-range`, `invalid-name`, `closed`, or `busy` (their union is exported as `PlatformUsageErrorCode`, Phase 3 Q3.13). `MediaAccess`'s `open` and `read` accept an `AbortSignal`.
- **Writers.** `ExportSink` and `AppPaths` stores share one writer shape: positioned writes, one at a time; `close` resolves once everything is durable, and only then is the file listed and readable under its name; `abort` removes everything written and leaves any earlier file untouched, except that it may lose the race against a `close` that has already begun replacing the name: then `close` resolves ok with the whole new file and `abort` resolves after it (Phase 3 Q3.15). The name holds the earlier file or the whole new one, never a partial file or none.
- **Locations are opaque.** A location from a `PickedAsset`, an `AppStore`, or an `ExportedFile` is readable through `MediaAccess` on the same platform, on any thread, including the engine and job workers.
- **Fakes and contract suites.** `@moviemaker/platform/testing` (section 4) has an in-memory fake of each of the six and one contract suite per interface; every fake and every implementation must pass them (test instructions, *Platform tests*).

The playground implements these interfaces with browser APIs (`@moviemaker/platform/browser`: OPFS, File System Access where present, HTTP range requests, Screen Wake Lock), which is enough for engine work and tests; its `MediaAccess` and `AppPaths` work in a dedicated worker. A file is written under a random name in one hidden `.tmp/` folder of the origin private file system and moved under its name on `close`. Every writer holds an exclusive Web Lock named for its staged file (`moviemaker-staged-<uuid>`) from before the file is created until it is moved or removed, because removing a file takes no lock of the file system's own. A writer whose lock request is refused for a reason other than an abort answers `io-error` and writes nothing ([Phase 5](design/phase-5-playback-and-export.md) stage 5.1, G51); the prepared-audio reader still reads without a lock in that case (section 12). `sweepStagedFiles()` then deletes the staged files that writers left when their page or worker ended (a crash, a closed tab): it lists `.tmp/`, and deletes a file named by a UUID only while holding its lock, so a live writer's file, in any tab or worker, is kept; it answers how many files it removed, kept, and failed to remove, or `unsupported` where there are no Web Locks. The app passes it to `app-state`'s session, which runs it at start-up before any writer opens (section 14.1). Chromium keeps a `<uuid>.crswap` swap file beside an open writable's file and removes it itself; the sweep leaves such files alone. It has no `MediaTranscoder`. It can also be published as a Chromium-only web version that works offline as an installable web app; before that, its `MediaAccess`, which reads any same-origin path a project names, needs a narrower rule (Phase 3 stage 3.1, G3).

### 13.2 Desktop (Electron)

- **Processes**
  - Main process: file system, dialogs, menus, `media://` protocol, export sink, FFmpeg sidecar management.
  - Preload: a typed `contextBridge` API.
  - Renderer: the React UI.
  - Engine, mixer, and job workers.
  - FFmpeg sidecar: a child process started on demand.
- **Security**
  - `contextIsolation` and `sandbox` are on and `nodeIntegration` is off. A strict Content Security Policy applies, and no remote content is loaded.
  - Every IPC call validates its arguments.
  - The `media://` handler serves only files the user picked or that open projects reference (an allowlist of resolved paths), which blocks arbitrary file reads and path traversal.
  - The FFmpeg sidecar is spawned without a shell, from fixed argument templates, and receives only allowlisted paths.
- **Packaging:** electron-builder for Windows, macOS, and Linux installers.

### 13.3 Android (Capacitor)

- **WebView requirement.** The app needs an Android WebView with WebCodecs, OffscreenCanvas WebGL2, and the required codecs (section 13.5). It checks at startup and asks the user to update the WebView if needed.
- **Media storage.** Imported and captured media is copied into the app media folder (section 6.1), so projects need no persistable URI grants.
- **Kotlin plugins:** asset picking and import into the app media folder, media serving with range requests, HEIC conversion, camera and recorder, AAC encoding fallback, export sink, keep-awake.
- **Binary data.** The Capacitor bridge serializes messages and is unsuitable for large binary payloads. Media input therefore goes through range-capable URLs. Export output needs an efficient binary channel, for example WebView message ports with ArrayBuffer support or chunked writes. This needs an early prototype (section 15).
- **Resource limits.** Hardware decoder counts and WebView memory are device-dependent. The capability profile sets the decoder pool size and the proxy resolution.
- **Background behaviour.** Export runs in the foreground. If the app is backgrounded, export pauses and resumes when the app returns, without corrupting output. If the OS ends the app during export, the next start deletes the partial file and offers to restart the export. A future native background export would need a foreground service and the native engine below.
- **Native engine fallback.** If the Android prototypes in section 15 fail their pass criteria, Android moves decode, render, and encode into a Kotlin engine built on Media3 (Transformer and Composition with custom OpenGL ES effects). It loads the same preset catalog (GLSL ES 3.00, section 8.4) and the same serialized edit plan (section 7). The UI, `app-state`, and `core` stay unchanged. Text rasterization and the mixer would need native ports, checked against the same golden frames and audio tests.

### 13.4 iOS (future)

iOS would add a Capacitor shell and another set of adapter implementations. WKWebView WebCodecs coverage must be checked at that time. Nothing in the shared packages assumes Android.

### 13.5 Minimum platform versions

Each desktop minimum is the lowest version that supports the full feature set. The Android minimum is deliberately higher.

| Platform | Minimum | Determined by |
|---|---|---|
| Windows | Windows 10, x64 and arm64 | Electron platform support |
| macOS | macOS 13 Ventura, Intel and Apple silicon | Electron platform support |
| Linux | x64 and arm64 releases of major distributions (Ubuntu, Fedora, Debian) still supported by Chromium and the distribution | Electron platform support |
| Android | Android 10 (API 29) | Chosen minimum. Older devices rarely handle the decode and render load, and API 29 provides HEIC decoding and scoped storage without special cases. Capacitor 8 supports it. |
| Android WebView | Chromium 94 or later, which introduced WebCodecs, and it must pass the capability check | WebCodecs availability |

- **Desktop** has no separate browser requirement, because Electron bundles its own Chromium. Raising the Electron version can raise the OS minimums, so check them at each Electron upgrade.
- **The browser implementation in `platform`** is the playground's only and needs a current desktop Chromium: `AbortSignal.any` (Chromium 116), OPFS with `createWritable` (Chromium 86 on desktop, 109 on Android), and the non-standard `FileSystemFileHandle.move()` (Chromium 102), per MDN's browser compatibility data, checked 2026-12-03; and Web Locks (`navigator.locks`, Chromium 69, MDN, checked 2026-12-08), which guard staged files (section 13.1); its `KeepAwake` also needs the Screen Wake Lock. `media` uses Web Locks too, outside `platform`, to keep a prepared-audio file from being evicted while it is read (section 12); without them it reads unlocked and never evicts. `browserSupport()` reports which of these are present, without calling or requesting any (section 9, *Capabilities*). The Electron and Android apps use implementations of their own, so it does not raise the Android WebView minimum above; reusing any of its code there would.
- **Android capabilities depend on the WebView, not the OS.** Android System WebView updates through Google Play. The startup check tests capabilities (WebCodecs decode and encode, OffscreenCanvas WebGL2, H.264 encoding) rather than a version number, reading them from the capability profile (section 9).
- **Preview audio** (section 10.4) needs `AudioWorklet` (Chromium 66, WebView Android 66) and an `AudioContext` at 48 kHz (`sampleRate` option, Chromium 74, WebView Android 74). Its shared transport needs `SharedArrayBuffer`, which a page has only when it is cross-origin isolated (COOP and COEP headers; Chrome Android 89); MDN's compatibility data lists no support in Android's WebView, so the Android app uses the port transport whatever its headers, and the Electron renderer needs the two headers from its protocol handler to use the shared one (MDN, checked 2026-12-10). The preview clock (section 10.3) needs `AudioContext.getOutputTimestamp()` (Chromium 57, WebView Android 57) and records `outputLatency` (Chromium 102, WebView Android 102) and `baseLatency` (Chromium 58) (MDN, checked 2026-12-16).

## 14. UI architecture and testing

### 14.1 UI

- `app-state` provides the store, selectors, the document controller (section 6), the session, a **playback controller** (below), and an **export controller**. It imports no React: each app writes its own React hooks over the store's `getState` and `subscribe`, and over the playback controller's ([Phase 5](design/phase-5-playback-and-export.md) Q5.6).
- **The store** holds the open document (section 6), the transient revision of a gesture (never a history entry), the selection, the notices of commands (at most 20) and the diagnostics (at most 50), each kept until dismissed or pushed out, and the capability profile as a read-only slice (section 9). The open document carries `opened`, a number set afresh at each New, Open, or restore and kept by every edit and Save, so a change of it is a different document. A diagnostic is a key, a kind (`document`, `platform`, `job`, `feed`, `engine`, or `playback`), a code, and a message, for logs and a developer's view, never UI text; a second report with the same key replaces the first. The store holds no playhead and no playback state: those are the playback controller's (Phase 5 Q5.18 (b)). An app gets the store only from its session, without the setters the session keeps.
- **The session.** An app starts `app-state` with `startAppSession`, passing its platform adapters, its asset location key (section 6.1), the sweep of staged files, a factory for its job worker, and a promise of its capability profile. The session attaches the profile's handler, runs the sweep before any writer opens (section 13.1), starts the job worker (section 12), creates the document controller, and checks for a recovery copy last, so the offer reflects the storage after the sweep. It turns the issues a mix feed or preview host reports into `feed` diagnostics, once each, submits a prepared-audio job for an asset not yet prepared, and calls `reopen` on the registered reopen targets once that job is done. `close` is idempotent: it cancels an open gesture, stops autosave, waits for the write in flight, and disposes the job worker; after it every document operation but `recovery()` answers `platform` `aborted`.
- **The playback controller.** An app creates it with `createPlaybackController`, once its session has started, passing the session (its store and feed path), the compiler's asset resolver, a scheduler (the clock's time, animation frames, and timeouts, so the controller reads no DOM global), and, for sound, the audio factories (section 10.3, *The controller's audio*); it reads the store and never writes to it except its diagnostics. Its state (`getState`, `subscribe`) is the **playback status** (`paused`, `starting` while a run waits for its clock, `playing` while the clock runs, `ended`), whether a scrub is in progress, the playhead `t` within `[0, duration]`, the plan's duration and the plan last sent, the sound (section 10.3), and `lastReading`, the clock reading the controller used for its latest change of status, scrub, or duration. Its commands are `play()` (from 0 once ended; it resolves once the run's clock reads running, or with `stopped` when a pause, seek, scrub, document change, or `dispose` came first), `pause()`, `seek(t)`, `beginScrub()`, `scrubTo(t)` (latest request wins, section 8.2), `endScrub()`, `setHidden(hidden)` (section 10.3), `attachEngine(port)` (section 8.2), `readClock()`, `counters()`, `stats()`, and `dispose()`; a command it cannot run is refused with a code (`no-document`, `scrubbing`, `no-scrub`, `empty`, `disposed`). It compiles the store's latest revision, a gesture's transient revisions included, coalescing a burst of revisions into one compile per animation frame, and sends each plan once to the engine and to the host; a new document stops a run and a scrub and puts the playhead at 0, and a shorter plan pulls the playhead back within its duration. The engine's diagnostics reach the store as `engine` diagnostics and its own audio failures as `playback` ones. Its code is in `app-state`'s `playback/` folder; only `createPlaybackController` and its types and constants are exported ([Phase 5](design/phase-5-playback-and-export.md) stage 5.2).
- **The listener contract.** A listener of the playback controller (`subscribe`) or of the session's store must not call a playback command synchronously from within a notification; it defers the call (a microtask or the next animation frame). The controller defers its own notifications that follow an await or a background audio event, and guards them against a later command, but only for the cases its stage covered; a listener that breaks the contract can see a command undone, a run restarted after `dispose`, or a host left open. These are known limits of Phase 5 stage 5.2, revisited in [Phase 6](design/phase-6-desktop-shell.md) stage 6.3, when the desktop app's React hooks subscribe to both (Phase 5 Q5.75 (a)).
- `ui-kit` holds the React components both apps share: thumbnails, filmstrips, waveform views, preset grids, and property controls. Each app owns its layout and interaction.
- **Desktop UI:** storyboard and timeline views, menus, keyboard shortcuts, drag and drop, multi-select, and property panels.
- **Mobile UI:** storyboard strip, bottom sheets for presets and properties, touch gestures for trim and reorder, and full-screen preview.
- **Preset pickers** use catalog metadata and pre-rendered preset thumbnails from the engine.

### 14.2 Testing

| Level | Scope | Tooling |
|---|---|---|
| Unit | Commands, Fit to Music, timing, soft anchors, edit plan compiler, migrations, envelopes; `app-state`'s store, document controller, autosave, recovery copy, and session over `platform`'s fakes; the playback controller (its render driver, plan feed, and audio preview) over fakes of the engine port, the scheduler, the audio context, and the preview host, with a seeded random walk of its commands and audio events | Vitest |
| Golden frame | `renderFrame` at fixed times for every preset and pipeline step, compared with reference PNGs within a tolerance | Playwright and headless Chromium in the playground |
| Platform | Each adapter implementation and fake against the shared contract suites of `@moviemaker/platform/testing`; the staged-file locks and sweep across tabs and workers | Vitest for the fakes; Playwright in the playground for the browser implementation, on the page, in a dedicated worker, and in two tabs |
| Media | `media`'s probe and fingerprint on committed fixture media: in Node over `platform`'s fakes, and in the playground on the page and in a dedicated worker over the browser implementation; how the browser draws a rotated video; the frame source's decoding (every frame at its interval's boundaries, photos upright, every frame released) and the playground playing a plan of the fixture media; the capability profile (its parts, the page and the engine worker agreeing, and a video codec the browser refuses reported before decoding); the probe and thumbnail jobs through the playground's job worker (thumbnails upright and at the right frame, the cache reused across locations, cancellation leaving no entry, the cache area deleted with no project data lost, eviction, priorities, the concurrency limit, and `dispose` writing the recency index of both caches); the prepared-audio job and reader through the same worker on the AAC fixtures (48 kHz stereo of the expected length, the tone's level and frequency, any range equal to the whole, no job for a video without audio, cancellation leaving no entry, staged file, or open `AudioDecoder`, and an entry being read not evicted); the preview host in Chrome on both transports, on isolated pages and on pages stripped of the isolation headers (the 20 s tone with no missing frame while the picture is scrubbed, the quanta mixed matching the context's, the output compared bit for bit with the mixer's through a test tap, a seek resuming at its exact frame, the crossfade of embedded audio, the cost of a mix call, and a tone not yet prepared reported by the host, shown by the session as a `feed` diagnostic, prepared by its job, and delivered by the reopened host); the preview clock in Chrome on both transports (the context's clock probed, the sync pattern's flash-to-beep account, a plan with no audio at the right speed in `'audio'` and `'system'` modes, late frames counted, a seek and a resume holding until their anchor, the fall to `'system'` with the context suspended, and the context clock's jumps against the `'jump'` anchors), driven since [Phase 5](design/phase-5-playback-and-export.md) stage 5.2 through the playback controller's test hook; the playback controller in Chrome on both transports (the click on *Play movie* resolving with the sound on and the audio clock, an edit and a scrub during play against the clock anchors, a feeding worker that ends replaced by a new host on the same context, a tone not yet prepared reaching the controller's host after its job, `close` releasing the context and the worker, a scrub burst under a slow render posting at most two renders with no ID posted twice, a silent movie played to its end, a new document during play, a hidden document pausing (the wiring only), and a fresh page's cold start, which may fall to `'system'` by design) | Vitest; Playwright in the playground on Google Chrome, which decodes H.264 and AAC where Playwright's bundled Chromium does not |
| Audio | Sample-level checks of the shared mixer: envelopes, speed mapping, ducking, and mix levels; the mix ring, the processor, the feeder, and the preview host over fakes (contiguous pulls, publication before reading, epochs and seeks, priming, both transports leaving the same ring, the clock anchors); the preview clock over a fake context and host (anchors, jumps, holds, the fallback); the resampler, channel conversion, and `pcm1` format in `media` against computed signals | Vitest |
| Export smoke | Export short fixture projects, then probe the output for duration, frame count, and audio sync | Playwright, Electron |
| Device | Real Android devices across vendors and WebView versions, including preview A/V sync. Emulators lack hardware codecs. | Manual and scripted |

**Golden frames.** A case is a playground fixture plan rendered at a fixed time and read back from the worker's final target (RGBA, through the capture message of section 8.2, not a screenshot), then compared with a reference PNG committed under `apps/playground/tests/golden/references/`. A pixel differs when any of its four channels, alpha included, differs by more than a channel threshold, and a case passes when at most a maximum share of its pixels differ. The numbers come from calibrating against the references on two hardware GPUs of different vendors, an Intel and an NVIDIA GPU, by the rule in [Phase 2](design/phase-2-engine.md) stage 2.5 (CAL2), which gives a threshold of 2 and a share of 0.05 %; the test instructions (*Golden frames*) record the values in the code. References are written only by an explicit update command and only on headless Chromium's software GL (SwiftShader); a hardware GPU only compares. The comparator and the PNG codec are the harness's own, on Node's `zlib`, with no image library. The specs that compare rendered pixels with values computed by their own formulas stay beside the golden frames, as an oracle that does not share the renderer's code.

**Media fixtures.** Fixture media are made in house by a generator in the playground, run in Google Chrome (WebCodecs encoders, Mediabunny's muxer, the browser's image encoders, and an in-house EXIF writer), and committed as TypeScript modules of base64 bytes in `media`, which its tests import and the browser specs read by path ([Phase 3](design/phase-3-media-and-platform.md) Q3.4 and Q3.17). The generator runs only by its own command and configuration, never in a test run, and the tests take the expected metadata from what it was asked to make. A check on a real phone video runs only when a local file is named (Phase 3 stage 3.2, RT4). The decode checks identify each video frame by a pattern the generator drew into it and compare colours within bounds of their own, not with golden references, because decoded colours depend on the decoder (Phase 3 stage 3.3, T8); thumbnails likewise, because JPEG encoding differs by platform too (stage 3.5, T9). A decode benchmark runs only by its own command and configuration, headed, outside every test run (Phase 3 stage 3.3, BM).

**Load flakes.** A few Chrome cases depend on timing that heavy load can upset; they are accepted as known load flakes with their assertions unchanged: Google Chrome's aborted first navigation (Phase 3 G65), the sync pattern's clock rate in `preview-clock.spec.ts`, and the edit window of a playback controller case ([Phase 5](design/phase-5-playback-and-export.md) Q5.70 (a), Q5.74 (a)). A fresh page's cold start that holds past the preview clock's hold limit falls to `'system'` mode by design, and has its own case per transport (Q5.71 (a)). A run that fails on one of them is re-run, the file alone, and both runs are reported; no assertion is loosened. The test instructions (*Playback tests in Chrome*) list the cases.

## 15. Risks and early prototypes

Prototypes must validate these risks before features depend on them. The pass criteria are provisional and are confirmed before the prototypes run.

| Risk | Impact | Prototype | Pass criterion |
|---|---|---|---|
| Binary transfer between WebView and native on Android | Export speed and memory | Stream a 1 GB export to MediaStore | At least 20 MB/s with flat memory |
| Hardware decoder limits and seek latency on long-GOP phone video | Transitions between two videos, scrubbing | Two simultaneous 4K HEVC decodes, scrub test | Two proxy decodes in real time at 30 fps, seek under 300 ms, and original 4K decode for export at 10 fps or more on a mid-range phone |
| Preview A/V sync on Android | Lip sync and music timing | Play a sync test pattern with built-in speakers and wired headphones | Offset within ±45 ms after latency correction |
| AAC and H.264 encoder availability (Linux, some Android devices) | Default export format | Capability matrix across target platforms | MP4 with H.264 and AAC exports on every target, through WebCodecs or the documented fallback |
| HEVC decoding on desktop | Phone footage on Windows and Linux | Import HEVC clips on Windows without the HEVC extension and on Linux | Clips preview and export through FFmpeg intermediates |
| Text rasterization differences between platforms | Visual parity of projects across devices | Golden frames on Windows, macOS, Linux, Android | Within golden-frame tolerance |
| HDR and 10-bit phone footage | Colour accuracy in preview and export | Import HDR clips from recent phones | No visible clipping or colour shift in reviewed samples |
| Time-stretch quality and speed | Pitch preservation at 0.5×–4× | Benchmark on a mid-range phone | At least 4× faster than real time, no audible artefacts at 0.5× and 2× |
| Mesh and particle presets (page curl, shatter, lens flares) | Effort and mobile GPU performance | One preset of each kind on a low-end device | 30 fps at preview resolution |
| Stabilization analysis cost | Feasibility on mobile | OpenCV.js tracking on a 1-minute 1080p clip | Under 2 minutes on a mid-range phone |

**Android decision gate.** If the binary transfer or decoder prototype fails on Android, Android adopts the native engine fallback (section 13.3) before Android feature work starts. The gate passed on 2026-11-26 (section 15.1), so the shared engine runs in the Android WebView and the fallback is not adopted.

### 15.1 Prototype results

Results land here as prototypes finish. Methods, devices, and full numbers are in [phase 7](design/phase-7-platform-prototypes.md). One high-end phone (Samsung SM-G990B, Android 16) and one Windows machine have been measured so far. The gate was closed with that phone; a mid-range phone is untested.

| Risk | Result |
|---|---|
| Binary transfer between WebView and native on Android | Capacitor plugin calls reach 11 MB/s. A loopback HTTP server reaches 96 to 136 MB/s but renderer memory grows to about 1 GB. `addWebMessageListener` ArrayBuffer messages of 1 MiB reach 227 MB/s with flat memory. The last is the candidate for the Android `ExportSink`. |
| Hardware decoder limits and seek latency | A 4K HEVC decode runs at 109 fps and two at 80 fps each. Five 4K hardware decoders work at once. Proxy seek takes 39 ms at the 95th percentile, and 4K original seek 496 ms with a 2 s key frame interval. A mid-range phone is untested. |
| Preview A/V sync on Android | The WebView reports 8 to 24 ms output latency. A speaker-to-microphone loopback measured a stable 211 ms round trip, which cannot be split into output and input latency, so the offset against the picture is not measured. |
| AAC and H.264 encoder availability | WebCodecs encodes both and the MP4 mux works on Windows (Electron) and on the Android phone. macOS and Linux are untested. |
| Preview A/V sync on Windows (not a prototype: [Phase 4](design/phase-4-audio.md) stage 4.4) | Google Chrome 158 on the development laptop's speakers: the user saw the flash and heard the beep of the sync test pattern together. The camera measurement was waived, so no end-to-end offset in milliseconds exists. Inside the page, the clock's own account put each flash 7.8 to 11.0 ms after its beep on average and at most 26.4 ms, without the display's and the speakers' own delays; Chrome's `contextTime` already includes the 58 ms of latency it reports. |

## 16. Walking skeleton

The first build proves the end-to-end path on desktop before the feature set widens. It does not set release priorities (specification §9).

1. Playground and desktop app only.
2. Photo and video clips: add, reorder, trim, change duration.
3. Crossfade with the uniform transition overlap, and one Pan & Zoom preset.
4. One music track through the shared mixer, with the preview clock.
5. Save, open, autosave, and undo.
6. Export to MP4 with H.264 and AAC through WebCodecs, with backpressure and streaming output.

Android work starts after the Android prototypes in section 15 pass or the decision gate selects the native engine. More presets, captions, narration, capture, time-stretch, and stabilization follow.

## 17. Open questions

Product behavior questions are tracked in specification §9. Questions that a phase of the implementation must answer, some of which change this document, are tracked with recommendations in that phase's design document, listed in the [roadmap](design/roadmap.md). No other architecture question is open.
