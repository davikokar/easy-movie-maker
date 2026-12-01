# Phase 2 — Engine

**Status:** In progress (since 2026-12-01) · Part of the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Build `packages/engine`: a deterministic `renderFrame(plan, t, target)` running in a worker with
WebGL2. Also build the preset catalog and the golden-frame harness in `apps/playground`.

**In scope:** the per-frame pipeline steps the skeleton needs (architecture §8.3): orientation and
rotation, Pan & Zoom, fit to canvas, and transition compositing. Also the `shader` and `transform`
preset kinds, a crossfade, and one Pan & Zoom preset.

**Out of scope:** stabilization, visual effects, clip fades, captions and text, and the `mesh` and
`particles` kinds (Phase 8). Their pipeline steps exist as pass-throughs so the order is fixed now.

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 2.1 | Engine worker and render target | Complete (2026-12-01) |
| 2.2 | Sources, orientation, and fit | Not started |
| 2.3 | Preset catalog and generic passes | Not started |
| 2.4 | Transition compositing | Not started |
| 2.5 | Golden-frame harness | Not started |

## 3. Stages

### 2.1 Engine worker and render target

- **Outcome:** a dedicated worker owning an `OffscreenCanvas` with WebGL2, a message protocol (plan
  update, render at time `t`, frame ready, diagnostics), and a pooled set of ping-pong framebuffers
  (architecture §8.2).
- **Owner:** Coder.
- **Depends on:** Phase 1 stage 1.4 (the edit plan); Q2.4 and Q2.8 (resolved 2026-12-01).
- **Exit criteria:**
  - The playground renders the project background (black or white) through the worker.
  - Messages carry only serializable data; the edit plan crosses unchanged.
  - Losing the WebGL context is reported as a diagnostic and recovered on the next render.
  - React's four packages (Q2.8) are installed in `apps/playground`, and their licences and those
    of the packages they bring are recorded below from the installed metadata: all MIT, none with
    an install script.

#### Plan (2026-12-01, ready for the Coder)

**What is decided where.** **[Doc]** marks what a document or a user answer fixes; **[Rec]** marks
a recommendation of this plan. Nothing here is stored in a project file, so every [Rec] is code
that can change later without a migration.

- [Doc] WebGL2 behind a backend interface, in a dedicated worker owning an `OffscreenCanvas`; the
  UI thread sends plan updates and times, the worker returns frame-ready and diagnostic messages
  (architecture §2, §8.2; ADR-0007). `renderFrame(plan, t, target): Promise<void>` is
  deterministic and shared by preview and export (§8.1, ADR-0002). Each pipeline step renders into
  a pooled ping-pong framebuffer (§8.3). The plan is plain data and crosses to workers unchanged
  (§7, ADR-0002). `engine` imports only `core`, the `platform` interfaces, and `fonts`, and an
  app's worker start-up wires the engine's inputs (§3, §4). The missing layer and the background
  are drawn in `canvas.background` (§7). React in the playground, minimally, with the four
  packages of Q2.8, `jsx: react-jsx`, and no `@vitejs/plugin-react` (Q2.4, Q2.8).
- [Rec] Everything else. Principle: **2.1 builds the path of a frame, not its content.** A frame
  is the project background cleared into a pooled target and presented to the canvas, in the
  worker; stages 2.2 to 2.4 add passes on the same path.

**Sub-steps.** One Coder, in order.

| Sub-step | Owner | Outcome | Depends on |
|---|---|---|---|
| C1 Dependencies | Coder | D1 to D4 and L1 to L4: packages installed and checked, playground tsconfigs, lint tables and lint tests | — |
| C2 Engine | Coder | P1 to P6, B1 to B5, K1 to K5, W1 to W4, with unit tests T1 to T6 | — |
| C3 Playground | Coder | A1 to A6, with unit test T7 | C1, C2 |
| C4 Browser check | Coder | T8 and T9, the browser install in CI | C3; Q2.9 (accepted 2026-12-01) |
| C5 Gate | Coder | the six gate commands, once (*Gate and review* below) | C4 |
| R Review | Reviewer | *Gate and review* below, in a fresh clone | C5 |
| P2 Documents | Planner | *Documents* below; the exit criteria checked on disk | R |

**Files.** Unit tests colocated, one per module (test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `apps/playground/package.json`, `pnpm-lock.yaml` | C1 | D1, written by `pnpm add` only |
| `apps/playground/tsconfig.json`, `apps/playground/tsconfig.test.json` | C1 | D3 |
| `eslint.config.js` | C1 | L1, L4 |
| `tools/lint/workspace-configuration.test.ts` | C1 | L2 |
| `tools/lint/package-boundary.test.ts` | C1 | L3, and L4's cases |
| `packages/engine/src/protocol/`: `messages.ts`, `parse.ts`, `parse.test.ts`, `index.ts` | C2 | P1 to P5 |
| `packages/engine/src/backend/`: `backend.ts`, `webgl2.ts`, `index.ts` | C2 | B1, B2; `webgl2.ts` runs only in a browser (T8) |
| `packages/engine/src/render/`: `target-pool.ts`, `render-frame.ts`, `index.ts`, and a test for each of the first two | C2 | B3 to B5 |
| `packages/engine/src/worker/`: `context-state.ts`, `engine-worker.ts`, `index.ts`, and a test for each of the first two | C2 | K1 to K5, W1 to W4, P6 |
| `packages/engine/src/index.ts`, `index.test.ts` (modify) | C2 | re-exports the public API below; one added test: the root exposes `startEngineWorker` |
| `apps/playground/index.html` (modify); `src/main.ts` renamed to `src/main.tsx` | C3 | A1 |
| `apps/playground/src/`: `app.tsx`, `engine-view.tsx`, `engine.worker.ts` | C3 | A2 to A4 |
| `apps/playground/src/fixtures.ts`, `fixtures.test.ts` | C3 | A5 |
| `apps/playground/vite.config.ts` (modify) | C3 | A6 |
| `apps/playground/playwright.config.ts` (modify), `tests/golden/engine-worker.spec.ts` (new, replacing `.gitkeep`), `.github/workflows/ci.yml` (modify) | C4 | T8 |

C5 and R write no file; the lint change, L4 included, is C1's. P2 writes only the documents
listed under *Documents* below.

Unchanged on purpose: the root `package.json`, `pnpm-workspace.yaml` (`allowBuilds` stays empty),
`vitest.config.ts`, the root `tsconfig.json` (the playground is registered already), `engine`'s
`package.json` and tsconfigs, every other package, and `--pass-with-no-tests` in `test:golden`
(stage 2.5 removes it). Shared files: `eslint.config.js`, `tools/lint/`, and `pnpm-lock.yaml`; no
other work may edit them while C1 runs.

**Public API** of the `engine` root. Signatures are the contract; the bodies are the Coder's.

```ts
type HostMessage =                                  // UI thread to worker
  | { type: 'init'; canvas: OffscreenCanvas; width: number; height: number }  // canvas transferred
  | { type: 'resize'; width: number; height: number }
  | { type: 'plan'; plan: EditPlan }                // as compiled, unchanged
  | { type: 'render'; requestId: number; t: Micros }
  | { type: 'simulate-context-loss' };              // only with K5's option
type WorkerMessage =                                // worker to UI thread
  | { type: 'ready'; maxTextureSize: number; renderer: string }
  | { type: 'frame-ready'; requestId: number; t: Micros }
  | { type: 'frame-skipped'; requestId: number; t: Micros;
      reason: 'not-initialised' | 'no-plan' | 'context-lost' | 'error' }
  | { type: 'diagnostic'; diagnostic: EngineDiagnostic };
type EngineDiagnostic =
  | { code: 'webgl2-unavailable'; severity: 'error' }
  | { code: 'context-lost'; severity: 'warning' }
  | { code: 'context-restored'; severity: 'info' }
  | { code: 'context-loss-unavailable'; severity: 'info' }  // K5 without WEBGL_lose_context
  | { code: 'invalid-message'; severity: 'error'; received: string }  // its type, else its typeof
  | { code: 'invalid-size'; severity: 'error'; width: number; height: number; maximum: number }
  | { code: 'render-failed'; severity: 'error'; detail: string };
interface EnginePort {
  postMessage(message: WorkerMessage): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}
function startEngineWorker(port: EnginePort, options?: { allowContextLossSimulation?: boolean }): void;
```

`renderFrame` keeps architecture §8.1's signature inside `engine` (`render/index.ts`); the root
exports it once a second caller exists (Phase 5's export).

**Dependencies and configuration**

- **D1 Install.** `pnpm --filter @moviemaker/playground add react react-dom
  @moviemaker/core@workspace:* @moviemaker/engine@workspace:*`, then `add -D @types/react
  @types/react-dom`. Only `apps/playground/package.json` and `pnpm-lock.yaml` change. `engine`
  already declares `@moviemaker/core` and imports it only by that name, types only in 2.1.
- **D2 Licence check, before any other file is written.** For the four packages and every package
  they install, read `license` and `scripts` from the installed `package.json` under
  `node_modules/.pnpm/`, and open the `LICENSE` file. **Stop and report** if a licence is not MIT,
  a package has a `preinstall`, `install`, or `postinstall` script, or pnpm reports ignored build
  scripts. Report a table (name, version, licence, install scripts) for P2 to record under
  *Licences*. The Planner's registry check (`pnpm view`, 2026-12-01): `react` 19.3.1, `react-dom`
  19.3.1 with `scheduler` 0.28.0, `@types/react` 19.3.3 with `csstype` 3.2.4, `@types/react-dom`
  19.3.0; all MIT; no install script (`react-dom` has only `start`, `csstype` only
  `prepublish`, which installing does not run).
- **D3 Tsconfigs.** The playground's `tsconfig.json` and `tsconfig.test.json` set
  `"jsx": "react-jsx"` and reference `../../packages/core` and `../../packages/engine`. No `lib`,
  `types`, `paths`, or `baseUrl` change; `tsconfig.node.json` and `engine`'s tsconfigs are
  unchanged. `engine` gets `OffscreenCanvas` and `WebGL2RenderingContext` from the DOM library
  it already has; the `WebWorker` library is not added, because it conflicts with DOM (W2).
- **D4 No new entry point.** The worker side is exported from the `engine` root and the app's
  worker file calls it (W1), so `engine`'s `exports`, its `entryPoints` and `entryIsolation` rows,
  and the table and `packageNames` in `package-boundary.test.ts` stay as they are. If a subpath
  such as `@moviemaker/engine/worker` proves necessary, **stop and report**: it changes, together,
  `engine`'s `exports` (`./worker` to `./src/worker/index.ts`), `entryPoints.engine`, the catalog
  row's `to.names` (or the catalog could import the new name), a new `entryIsolation` row if the
  worker entry must not reach the root, the allowlists of packages that may import it, the
  hand-written table and isolation cases in `package-boundary.test.ts`, and architecture §4's "two
  subpath entry points"; `workspace-configuration.test.ts` fails while `exports` and
  `entryPoints` disagree.

**Lint tables and lint tests**

- **L1 Allowlist.** `apps.playground` in `eslint.config.js` gains `source: ['react',
  'react-dom/client']`, used by the app block that covers every TypeScript file; unit tests,
  golden specs, and configuration files keep their own lists, so they cannot import React. The
  worker file needs no new file-group shape: it is app source and imports only
  `@moviemaker/engine`. `react/jsx-runtime`, which compiled JSX imports, is not written in source
  and is not listed.
- **L2 Configuration test.** In `workspace-configuration.test.ts`, `LintTables.apps` gains
  `source`, counted among the app's allowed third-party packages. A declared `@types/<p>`
  (`@types/<s>__<n>` for `@<s>/<n>`) is allowed exactly when `<p>` is an allowed third-party
  package of the same manifest, for packages and apps, and is never required. New cases on
  temporary trees: `@types/react` accepted where `react` is allowed, `@types/left-pad` rejected,
  `@types/react` rejected in a package that does not allow `react`. The existing fake tables gain
  `source: []`.
- **L3 Boundary cases.** Accepted: playground source, in `.ts` and `.tsx`, imports `react` and
  `react-dom/client`; `src/engine.worker.ts` imports `@moviemaker/engine`. Rejected by
  `moviemaker/package-boundary`: playground source imports `react-dom`, `React`, `react/`,
  `react/jsx-runtime`, or `react-dom/client/`; a playground unit test or golden spec imports
  `react`; any package's source imports `react`.
- **L4 JSX pragma (Q2.10, as recommended).** ESLint's built-in `no-warning-comments` with
  `terms: ['@jsxImportSource']` and `location: 'anywhere'`, as an error in every package and app
  file group, with rejecting cases in a line and a block comment, in `.ts` and `.tsx`. Q2.10 was
  accepted on 2026-12-01, so L4 stays.

**Protocol**

- **P1 Plain data.** Every message is an object discriminated by `type` whose fields are strings,
  finite numbers, booleans, and plain objects and arrays of them, with no `undefined` value. The
  one exception is `init.canvas`, an `OffscreenCanvas` that is transferred, not cloned.
- **P2 The plan crosses unchanged.** The `plan` message carries the `EditPlan` as `createCompiler`
  returned it. The worker keeps the received object as it is: no copy, normalisation, or
  re-derivation; it reads only what rendering needs.
- **P3 Validation at the boundary.** `parseHostMessage(data: unknown): HostMessage | undefined`
  (internal) accepts only the shapes above: `width` and `height` positive safe integers,
  `requestId` and `t` non-negative safe integers, `canvas` a non-null object, and `plan` a
  non-null object whose `canvas.background` is `black` or `white`, `duration` a non-negative safe
  integer, and `visual` an array; the plan is not validated deeper, since it comes from `core` in
  the same app. Extra fields are ignored. Anything else is answered with `invalid-message`; a
  malformed `render` gets no frame reply, because its `requestId` cannot be trusted.
- **P4 Sizes.** An `init` or `resize` larger than the backend's `MAX_TEXTURE_SIZE` or
  `MAX_VIEWPORT_DIMS` is answered with `invalid-size` and not applied.
- **P5 Diagnostics.** Engine diagnostics are separate from the plan's (`core`'s `Diagnostic`) and,
  like them, carry codes and values, never UI text; `render-failed.detail` is the thrown error's
  message, for developers. `context-lost` is posted once per loss.
- **P6 One reply per render, in order.** Messages are handled one at a time in arrival order; a
  render that arrives during another waits. Every valid `render` gets exactly one `frame-ready` or
  `frame-skipped` with its `requestId` and `t`. No coalescing: latest-request-wins belongs to
  `app-state`'s playback controller (architecture §14.1, Phase 5).

**Backend, pool, and frame**

- **B1 Backend interface.** `RenderBackend` (internal) is `engine`'s own interface over the GPU,
  so a WebGPU backend can be added without changing `renderFrame` (architecture §2). In 2.1 it
  offers: its limits and renderer string; create and delete a target (a texture with its
  framebuffer) of a size; clear a target to an RGBA colour; present a target to the canvas; set
  the canvas size; report and signal context loss and restoration; lose the context on request
  (K5). It is not a platform adapter (architecture §13.1): no platform implements it.
- **B2 WebGL2 backend.** `createWebGL2Backend(canvas)` asks for `webgl2` with `alpha: false`,
  `antialias: false`, `depth: false`, `stencil: false`, and `preserveDrawingBuffer: false`. No
  context means `webgl2-unavailable` and no WebGL1 fallback. Targets are RGBA8 textures with
  `CLAMP_TO_EDGE`; an incomplete framebuffer throws. Presenting copies the target to the default
  framebuffer (`blitFramebuffer`).
- **B3 Target pool.** Targets are pooled by size: `acquire` returns a free target of that size or
  creates one, never one already handed out; `release` of a target not handed out throws; a
  ping-pong pair gives a read and a write target that are never the same and swap; a size change
  deletes targets of other sizes; `invalidate` forgets every target without deleting it (the
  context that owned it is gone).
- **B4 Frame.** `renderFrame(plan, t, target)` rejects a `t` that is not a non-negative safe
  integer, clears the ping-pong write target to the background (`black` as (0, 0, 0, 1), `white`
  as (1, 1, 1, 1)), presents it, and releases every target it acquired, also when a call throws.
  It draws no clip layer yet: what a time outside `[0, duration)` shows is decided with the first
  layer pass (2.2).
- **B5 Render target.** `RenderTarget` (internal) holds the backend, the output size, and the
  pool; its size changes only through `resize`.

**Context loss**

- **K1 States.** `ready`, `lost`, `restored`, as a pure transition function in
  `context-state.ts`, driven by the backend's loss and restore signals and by `isContextLost()`,
  checked at the start of every render (an event can come late).
- **K2 Loss.** On loss the worker calls `preventDefault()` on the loss event (without it the
  browser never restores), invalidates the pool, and posts `context-lost` once.
- **K3 While lost.** A render is answered `frame-skipped` with `context-lost` and makes no GL
  call.
- **K4 Recovery on the next render.** After restoration the next render recreates the backend's
  GL state and the targets, renders, and posts `context-restored` before its `frame-ready`; the
  state returns to `ready`. A later loss repeats K2 to K4. If the browser never restores, renders
  stay skipped.
- **K5 Simulated loss.** Only when started with `allowContextLossSimulation`,
  `simulate-context-loss` calls `WEBGL_lose_context.loseContext()` and, once the loss is handled,
  `restoreContext()` in a later task; without the option it is an `invalid-message`, and without
  the extension a `context-loss-unavailable`. The playground enables it for T8.

**Worker**

- **W1 Start-up.** `startEngineWorker(port, options)` from the `engine` root runs the message loop
  with the WebGL2 backend. The app owns the worker file and calls it, as architecture §3 has an
  app's worker start-up wire the engine's inputs; the internal `runEngineWorker(port, options,
  createBackend)` takes the backend factory, so tests pass a fake one.
- **W2 Port.** `EnginePort` is structural. Nothing in `engine` names `DedicatedWorkerGlobalScope`
  or adds the `WebWorker` library or a triple-slash directive. If `self` in the app's worker file
  is not assignable to `EnginePort`, one cast there with a one-line comment is allowed.
- **W3 Order of messages.** `init` before `resize` and `render` (else `invalid-message` and
  `frame-skipped` with `not-initialised`); `plan` may come before `init`; a second `init` is an
  `invalid-message`. `ready` follows a successful `init`.
- **W4 Errors.** An exception while rendering is answered with `render-failed` and `frame-skipped`
  with `error`; the loop keeps running.

**Playground**

- **A1 Entry.** `index.html` gets a root element and loads `/src/main.tsx`, which renders `<App />`
  with `createRoot` from `react-dom/client`. The title keeps `PLAYGROUND_TITLE`.
- **A2 Shell** (`app.tsx`). A *Fixture* select (initially from `?fixture=<name>`, default
  `black-16x9`), a *Time* range over `[0, duration]` in µs, a *Render again* button, a
  *Simulate context loss* button, a status with the `t` of the last `frame-ready` and the
  renderer string, and the codes of the plan's and the engine's diagnostics. Controls have
  accessible names for T8. The playground is a development tool, so the UI vocabulary rules
  (`apps/desktop`, `apps/mobile`) do not apply.
- **A3 Engine view** (`engine-view.tsx`). One effect creates a fresh `<canvas>`, transfers it with
  `transferControlToOffscreen()`, creates the worker with `new Worker(new
  URL('./engine.worker.ts', import.meta.url), { type: 'module' })` written literally (Vite detects
  only that form), and posts `init` with the canvas in the transfer list; its cleanup terminates
  the worker and removes the canvas. A canvas is therefore never transferred twice, under React's
  strict mode or a fixture switch. Other effects post `plan` when the plan changes, `resize` when
  its aspect changes (width 640, height `round(640 × h / w)`), and `render` when the plan or `t`
  changes.
- **A4 Worker file** (`engine.worker.ts`). Calls `startEngineWorker(self, {
  allowContextLossSimulation: true })` and imports nothing else.
- **A5 Fixtures** (`fixtures.ts`). Typed `Project` literals of the current schema version, not
  stored project files: `black-16x9` and `white-4x3` (empty sequences, duration 0), and
  `missing-photos` (black, 16:9, two photo clips whose assets the resolver reports missing, so the
  plan has a duration, missing layers drawn in the background, and two `missing-asset`
  diagnostics). Compiled in `preview` mode by `createCompiler({ resolveAsset: () => undefined,
  isKnownPreset: () => false })` until 2.2 and 2.3 supply media and the catalog.
- **A6 Vite.** `worker: { format: 'es' }` to match the module worker; no React plugin. Vite reads
  `jsx` from the tsconfig; if the built bundle does not use the automatic runtime, set
  `oxc: { jsx: { runtime: 'automatic' } }` and say so.

**Tests**

- **T1 Protocol** (`parse.test.ts`). An `it.each` table of every valid message and every invalid
  variant (each field missing, of the wrong type, fractional, negative, or unsafe; an unknown
  `type`; `null`; a string). `structuredClone` of every worker message and of every host message
  except `init` equals the original (`toStrictEqual`).
- **T2 Pool** (`target-pool.test.ts`), with a fake backend: reuse, no target handed out twice,
  release errors, ping-pong read and write never equal, deletion on resize, `invalidate` deleting
  nothing, and a pool of constant size over 100 frames.
- **T3 Frame** (`render-frame.test.ts`): the clear colour for each background lands on a pooled
  target that is then presented; targets are released when the backend throws; a bad `t` is
  rejected.
- **T4 Context** (`context-state.test.ts`): every state and event pair as a table.
- **T5 Worker** (`engine-worker.test.ts`), with a fake backend and a fake port: K2 to K5 and W3,
  W4, including a second loss after recovery and recreated targets after it; P6's one reply per
  render, in order.
- **T6 The plan crosses unchanged** (`engine-worker.test.ts`): a plan compiled by `createCompiler`
  from a project with at least two clips, a transition, and an audio segment, posted through
  Node's global `MessageChannel`, arrives `toStrictEqual` to the original, and the worker renders
  its background. No `node:` import (lint forbids it in package tests).
- **T7 Fixtures** (`fixtures.test.ts`): each fixture passes `validateProject` and compiles to the
  expected aspect, background, duration, and diagnostic codes.
- **T8 Browser check** (`tests/golden/engine-worker.spec.ts`, C4, after Q2.9). `playwright.config.ts`
  gets a Chromium project and a `webServer` that builds the playground and serves it with
  `vite preview` on a fixed port with `--strictPort`, so the spec runs what ships. For
  `black-16x9` and `white-4x3`: wait for the status to show `t` 0; check that the page's canvas
  refuses `getContext('2d')` (its control was transferred, so only the worker draws); take a
  screenshot of the canvas, decode it in the page (`createImageBitmap`, then a 2D canvas's
  `getImageData`), and check every pixel within 2 per channel of the background. Then, on
  `missing-photos`: *Simulate context loss*, expect `context-lost`; press *Render again* until
  `context-restored` appears, under a bounded timeout (`toPass`), and check the pixels again.
  Waits poll under a bounded timeout and never sleep. This is a smoke check, not a golden frame:
  reference images and the tolerance of Q2.2 are 2.5's. Playwright 1.65.1 already passes
  `--enable-unsafe-swiftshader` and `--force-color-profile=srgb` to Chromium (checked in the
  installed `playwright-core`); if WebGL2 is still unavailable in its headless shell, **stop and
  report** rather than adding flags. `.github/workflows/ci.yml` installs Chromium with
  `--with-deps` before the golden-frame step, and its comment and `playwright.config.ts`'s are
  updated.
- **T9 Hardware GPU.** Once, on this Windows machine, run the spec headed
  (`playwright test --headed`) so Chromium uses the hardware GPU, and report both renderer
  strings; this starts the two-GPU record that Q2.2 and Q2.3 need.

**If Q2.9 is declined** (not taken: Q2.9 accepted 2026-12-01), C4 is skipped: a spec without an installed browser fails `pnpm
test:golden`. The first and third exit criteria are then checked by hand in a local Chromium-based
browser through `pnpm dev`, and reported as a hand check.

**Gate and review.** The Coder is the sole implementer and owns the gate (C5): after C4, once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output, plus D2's table and T9's
renderer strings. The Reviewer then works in a **fresh clone** of the commit and checks:

- `pnpm install` (no ignored build scripts, lockfile unchanged), D2 from the installed metadata,
  and the six gate commands, with Chromium from the shared Playwright cache;
- each rule against the code and a test that pins it, with mutations of its own: black and white
  swapped, no `preventDefault` on loss, a target handed out twice, no release on a throw, a render
  left unanswered, the plan copied or normalised in the worker;
- attacks: random junk and near-valid messages never throw in the worker and are answered with
  `invalid-message`; the lint cases of L1, L3, and L4 by hand, plus `@types/left-pad` in the
  playground's manifest; the dev server under React's strict mode transfers no canvas twice; the
  build emits the worker as its own ES chunk;
- that `engine` source names no `DedicatedWorkerGlobalScope`, imports `core` only by name, and
  that names follow the glossary.

**Documents.**

- *Now:* this plan; Q2.1 to Q2.5 and Q2.8 resolved; Q2.9 and Q2.10 opened, then resolved on
  2026-12-01.
- *P2, after the code lands, from what landed* (done 2026-12-01, see *Result*): *Licences* below from D2; architecture §4 (the
  playground's source allowlist, the `@types` rule of the configuration test, the JSX pragma
  rejected by L4, Q2.10) and §8.2 (the protocol, the backend interface, the pool, and context-loss
  recovery, as structure); the glossary's *Diagnostic*, which today names only compiling, widened
  to rendering; the test instructions (the first `engine` unit tests, the browser check, Playwright
  browsers installed); AGENTS.md *Definition of done* step 4 and *Environment* (`test:golden` runs
  a spec and needs Playwright's Chromium); then the exit criteria checked on disk and the roadmap
  updated. No ADR: ADR-0002 and ADR-0007 govern the worker and the backend, and every [Rec] here
  is code.

**Licences.** From D2's report, checked again by the Planner on 2026-12-01 against the `license`,
`scripts`, and dependency fields of the installed `package.json` files under `node_modules/.pnpm/`.
All MIT; none has a `preinstall`, `install`, or `postinstall` script; pnpm reported no ignored
build script, and `allowBuilds` stays empty. These six are the whole set: `react` and `scheduler`
depend on nothing, and `react-dom` and `@types/react-dom` name `react` and `@types/react` only as
peers.

| Package | Version | Licence | Install scripts | Brought in by |
|---|---|---|---|---|
| `react` | 19.3.1 | MIT | none | the playground (dependency) |
| `react-dom` | 19.3.1 | MIT | none | the playground (dependency) |
| `scheduler` | 0.28.0 | MIT | none | `react-dom` |
| `@types/react` | 19.3.3 | MIT | none | the playground (dev dependency) |
| `@types/react-dom` | 19.3.0 | MIT | none | the playground (dev dependency) |
| `csstype` | 3.2.4 | MIT | none (`prepublish` and development scripts, which installing does not run) | `@types/react` |

#### Result (2026-12-01)

**What landed**, uncommitted in the working tree when this was written: the files of *Files*
above, as planned. `engine`'s root exports `startEngineWorker` and the protocol types
(`HostMessage`, `WorkerMessage`, `EngineDiagnostic`, `EnginePort`, `FrameSkipReason`,
`EngineWorkerOptions`); `renderFrame` stays internal. No Oxc JSX option was needed (A6). One
deviation in T8: the pixel check skips the outer ring of the screenshot, because an element
screenshot of the canvas can include a row of page background.

**Gate.** The Coder ran C5. The Reviewer re-ran it independently in a scratch export of the working
tree, not a fresh clone, because the work is uncommitted: `pnpm install --frozen-lockfile`
(lockfile byte-identical, no warnings), `pnpm typecheck`, `pnpm lint`, and `pnpm format:check`
exit 0; `pnpm test` 43 files, 3 770 tests; `pnpm test:golden` 3 passed in headless Chromium
revision 1255 on SwiftShader; `pnpm build` exit 0, with the worker as its own chunk
(`dist/web/assets/engine.worker-*.js`). The Planner ran no command. If the committed tree differs
from the reviewed one, the gate runs again on the commit.

**T9 renderer strings**, as the Coder reported them (the spec logs the playground's *Renderer*
line): headless, `ANGLE Vulkan 1.3.0 SwiftShader` (software GL); headed on this Windows machine's
hardware GPU, `ANGLE Intel(R) Graphics (0x00007D41) Direct3D11 vs_5_0 ps_5_0`. All three specs
pass on both. This is the first of the two GPUs that Q2.2 and Q2.3's calibration needs (Q2.11).

**Review.** No hard violation on either axis (standards, specification). Of 7 mutations, 5 were
killed; M4a and M4c survived (G1). Five judgement calls are recorded below as known gaps.

**Exit criteria**, checked on disk by the Planner on 2026-12-01 by reading the code and tests; the
runs are the Reviewer's.

1. *Background through the worker.* `main.tsx` renders `App`; `EngineView` transfers a fresh
   canvas to `engine.worker.ts`, which calls `startEngineWorker`; `renderFrame`
   (`render/render-frame.ts`) clears a pooled ping-pong target to the plan's background and
   presents it. `engine-worker.spec.ts` checks the pixels of `black-16x9` and `white-4x3` and that
   the page can no longer get a 2D context of the canvas. Holds; G4 says what the pixel check
   cannot tell.
2. *Serializable messages; the plan crosses unchanged.* The message types are in
   `protocol/messages.ts`; `parse.test.ts` checks that every worker message and every host message
   but `init` survives `structuredClone` unchanged; the worker keeps `message.plan` as received
   (`worker/engine-worker.ts`); T6 posts a compiled plan with two clips, a transition, and an audio
   segment through a `MessageChannel` and receives it `toStrictEqual`. Holds; G1 says what the
   tests do not pin.
3. *Context loss reported and recovered on the next render.* K1 to K5 are in
   `worker/context-state.ts` and `worker/engine-worker.ts`, pinned by the unit tests of K1 to K5
   (a second loss and a late loss event included) and by the browser spec's loss and recovery on
   `missing-photos`. Holds; G3 and G4 qualify it.
4. *React's four packages and the licences.* Declared in `apps/playground/package.json`; licences
   in *Licences* above. Holds.

**Known gaps.** The Reviewer's judgement calls, not fixed. Each carries the Planner's proposal; the
user decides (Q2.12).

- **G1 Plan identity is not pinned.** T6 checks that the plan arrives equal, not that the worker
  renders the object it received: a worker that copies the plan with `structuredClone` (M4a)
  passes every unit test, and a host-side change to the plan before posting (M4c) passes the unit
  tests and the browser specs. The code keeps the object (P2). *Proposal:* stage 2.2's first
  change adds a T6 case that observes the object the worker renders, which kills M4a; M4c is
  accepted as a limit of the smoke check, since 2.5's golden frames catch such a change only when
  it alters pixels.
- **G2 Unbounded echo.** `invalid-message.received` echoes a message's `type` string of any
  length; P3 and P5 set no limit. The sender is the same app, so the cost is a large diagnostic,
  not an exposure. *Proposal:* cap it, for example at 64 characters as preset IDs are, in stage
  2.2's first engine change.
- **G3 Simulated loss relies on event order.** The worker sets its `restoreAfterLoss` flag only
  after `loseContext()` returns, which works because browsers dispatch the loss event as a later
  task rather than inside the call. Only K5's simulation path depends on it. *Proposal:* set the
  flag before the call and clear it when the call returns `false`, in stage 2.2.
- **G4 The browser checks prove less than they seem.** The context-loss spec runs on
  `missing-photos`, whose background is black, so after recovery its pixel check cannot tell a
  drawn frame from an undrawn one; only the `context-restored` diagnostic proves recovery. The
  alpha check proves nothing, because a screenshot composites the canvas over the page, so a
  canvas left undrawn is excluded only by the status text (`frame-ready` at `t` 0) and the
  assertion of no engine diagnostic. Planner's note, not run: an opaque WebGL canvas that was
  never drawn probably shows black, so the black fixture's pixel check may not tell drawn from
  undrawn either; the white one can. *Proposal:* stage 2.5 checks recovery on a frame that
  differs from both the page and an undrawn canvas, and drops the alpha check or reads pixels in a
  way that keeps alpha.
- **G5 The worker file shares the source allowlist.** By L1's design `src/engine.worker.ts` is
  playground source, so lint allows it `react` and `react-dom/client` and does not stop it using
  DOM-only APIs, which typecheck there because the app has the DOM library. Today it is two lines.
  *Proposal:* accept it as a known limit, now stated in architecture §4, and revisit when Phase 6
  gives the desktop app's processes their own file groups.

### 2.2 Sources, orientation, and fit

- **Outcome:** an engine-side frame source interface that returns a `VideoFrame` or `ImageBitmap`
  for a source and source time. The playground backs it with fixture images and videos until Phase 3
  replaces it. Uploads close each `VideoFrame` immediately. Passes for EXIF orientation and clip
  rotation, and for media fit (`fit` with bars, `fill` cropping around the centre).
- **Owner:** Coder.
- **Depends on:** 2.1, Phase 1 stage 1.4.
- **Exit criteria:**
  - Golden frames for each rotation and for both fits, with landscape and portrait sources on 16:9
    and 4:3 canvases.
  - Texture sizes are clamped to `MAX_TEXTURE_SIZE`.

### 2.3 Preset catalog and generic passes

- **Outcome:** the single preset catalog in `engine` (metadata for UIs, programs for the renderer),
  a generic pass for the `shader` kind and one for the `transform` kind, a crossfade transition
  (`transition.blend.crossfade@1`), and the Pan & Zoom preset Zoom In — Center
  (`panzoom.zoom-in.center@1`) applying resolved start and end rectangles (architecture §8.4;
  [ADR-0007](../adrs/0007-webgl2-renderer-with-data-only-presets.md); Q2.1, Q2.5). Unknown IDs
  render the neutral fallback.
- **Owner:** Coder.
- **Depends on:** 2.2.
- **Exit criteria:**
  - Preset definitions contain no JavaScript; shaders are GLSL ES 3.00.
  - Pan & Zoom with `fit` keeps the picture's proportions and bars; with `fill` it fills the canvas.
  - An unknown ID renders a hard cut or no effect and reports a diagnostic.

### 2.4 Transition compositing

- **Outcome:** transition segments render the outgoing and incoming layers into separate
  framebuffers and composite them with the transition's progress. The first clip's transition
  composites over the project background.
- **Owner:** Coder.
- **Depends on:** 2.3.
- **Exit criteria:**
  - The outgoing clip keeps moving during the overlap (its Pan & Zoom advances), checked by golden
    frames at the start, middle, and end of a transition.
  - The same plan and time render the same pixels twice in a row.

### 2.5 Golden-frame harness

- **Outcome:** a Playwright project that loads the playground headless, renders fixture plans at
  fixed times, and compares them with reference PNGs within a tolerance (architecture §14.2): a
  per-pixel channel threshold plus a maximum share of differing pixels, the numbers fixed after
  calibrating on two GPUs (Q2.2). References are generated in headless Chromium with software GL,
  and the tests also run on a hardware GPU to calibrate (Q2.3).
- **Owner:** Coder; Planner adds the conventions to the test instructions.
- **Depends on:** 2.1. Grows with 2.2–2.4.
- **Exit criteria:**
  - Every pipeline step and both presets have golden frames.
  - A deliberate one-pixel shader change fails the test; a GPU-level difference within tolerance
    passes.
  - The test instructions record the file layout, naming, fixtures, and command for golden frames.
  - `--pass-with-no-tests` is removed from the `test:golden` script in
    `apps/playground/package.json`, so the gate fails when no golden-frame spec runs. Phase 0 added
    the flag only because no spec existed.

## 4. Decisions already taken

- WebGL2 behind a backend interface, in a worker with `OffscreenCanvas` (architecture §2, §8.2).
- Presets are versioned data (ADR-0007).
- Preview and export call the same `renderFrame` (ADR-0002).
- `engine` imports `core`, the `platform` interfaces, and `fonts`, never `media` or a platform
  implementation; its inputs, such as the frame source, are its own interfaces (architecture §4;
  Phase 0 Q0.8 and Q0.9, 2026-11-26).
- `src/catalog/` may not import the rest of `engine`; the reverse is allowed (architecture §4;
  Phase 0 Q0.12).
- The playground uses React, minimally, with `react`, `react-dom`, `@types/react`, and
  `@types/react-dom` (MIT) and no `@vitejs/plugin-react` (Q2.4, Q2.8; 2026-12-01).
- The skeleton's presets are `transition.blend.crossfade@1` and `panzoom.zoom-in.center@1`, Zoom
  In — Center (Q2.1, Q2.5; 2026-12-01).
- Golden frames: a per-pixel channel threshold plus a maximum share of differing pixels,
  calibrated on two GPUs; references from headless Chromium with software GL (Q2.2, Q2.3;
  2026-12-01).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q2.1 | Which Pan & Zoom preset is in the skeleton? | Resolved 2026-12-01 by the user, as recommended: Zoom In — Center (specification §5.2). It has no random choice and shows the motion clearly. | 2.3 |
| Q2.2 | Golden-frame tolerance metric? | Resolved 2026-12-01 by the user, as recommended: per-pixel channel difference with a threshold, plus a maximum share of differing pixels, the numbers fixed after calibrating on two GPUs. | 2.5 |
| Q2.3 | Where are references generated? | Resolved 2026-12-01 by the user, as recommended: headless Chromium with its software GL renderer, for stable references; also run on a hardware GPU to calibrate the tolerance. | 2.5 |
| Q2.4 | Does the playground UI use React? | Resolved 2026-12-01 by the user, as recommended: yes, minimally, matching the apps. It hosts controls for loading a fixture and scrubbing, and the change that adds React also sets the TypeScript `jsx` option, which Phase 0 left unset. The answer settles the choice, not the packages: which ones are added, and their licence check under ADR-0006, is Q2.8. | 2.1 |
| Q2.5 | Preset ID scheme for the two presets? | Resolved 2026-12-01 by the user, as recommended: following the example in architecture §5.2, `transition.blend.crossfade@1` and `panzoom.zoom-in.center@1`. | 2.3 |
| Q2.6 | May `engine` import `media`, or does `media` implement the engine's frame source? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): `engine` does not import `media`. The frame source of 2.2 is an `engine` interface; `media` implements it in Phase 3 stage 3.3 without importing `engine`, and `app-state` or the app's worker start-up connects them. | 2.2 |
| Q2.7 | Does lint stop the catalog entry point from reaching the rest of `engine` (for example `export * from '../index'` in `src/catalog/index.ts`), which would give `ui-kit` the renderer? | Resolved 2026-11-26 ([Phase 0 Q0.12](phase-0-workspace-scaffold.md#5-open-questions)): yes. `moviemaker/entry-isolation` rejects any import from `src/catalog/` of the rest of `engine`'s `src/` or of `@moviemaker/engine`, with cases in the `lint-rules` suite, so 2.3 needs no extra exit criterion. The route through a file outside `src/` is closed too ([Phase 0 Q0.13](phase-0-workspace-scaffold.md#5-open-questions), resolved 2026-11-26 and implemented): a file under `src/` imports by path only inside its package's `src/`. The route through configuration is closed too ([Phase 0 Q0.15](phase-0-workspace-scaffold.md#5-open-questions), resolved and landed 2026-11-27 in `04c92c8`): `tools/lint/workspace-configuration.test.ts` fails when `engine`'s `exports` differ from its `entryPoints` row in `eslint.config.js` or any tsconfig sets `paths` or `baseUrl`, so 2.3 needs no extra exit criterion. The redirections that test does not read are accepted known limits (architecture §4, *Configuration matches the tables*). | 2.3 |
| Q2.8 | Approve the packages React in the playground adds (Q2.4), under ADR-0006? | Yes: `react` and `react-dom` (MIT) as dependencies of `apps/playground`, and `@types/react` and `@types/react-dom` (MIT) as its dev dependencies. No `@vitejs/plugin-react`: Vite 8 transforms `.tsx` itself with Oxc, and the plugin adds only Fast Refresh, which a minimal playground does not need. The change records each package's licence from its installed metadata, adds `react` and `react-dom/client` to the playground's import allowlist in `eslint.config.js`, and sets `jsx` to `react-jsx` in the playground's tsconfigs. Resolved 2026-12-01 by the user, as recommended, with one addition: the change stops and reports if any licence is not MIT or any package has an install script (stage 2.1, D2). | 2.1 |
| Q2.9 | May stage 2.1 download Playwright's Chromium for its browser check (T8), and CI install it? | Yes. `pnpm --filter @moviemaker/playground exec playwright install chromium` downloads Chromium 159.0.8154.6 and its headless shell (revision 1255, which Playwright 1.65.1 requires; this machine's cache holds only 1208 and 1209) into the user's Playwright cache, outside the repository; CI adds `playwright install --with-deps chromium` before the golden-frame step. No npm dependency changes, and 2.5 needs the same browser for Q2.3. Declined: the spec is not added, since without a browser it fails `pnpm test:golden`, and the exit criteria are checked by hand (stage 2.1, *If Q2.9 is declined*). Resolved 2026-12-01 by the user, as recommended. | 2.1 (C4) |
| Q2.10 | Close the `@jsxImportSource` route now that the playground sets `jsx`? | Yes (stage 2.1, L4): ESLint's built-in `no-warning-comments` rejects the pragma in package and app files. Otherwise a pragma in a playground `.tsx` file makes the compiled code import `<x>/jsx-runtime`, which no allowlist sees; architecture §4 lists the pragma among the unchecked forms, "effective only once a tsconfig sets `jsx`", which stage 2.1 does. The Coder implements the recommendation in C1, before the gate (C5). Resolved 2026-12-01 by the user, as recommended; implemented in stage 2.1, and architecture §4 now describes the rejection. | 2.1 (C1, L4) |
| Q2.11 | Which second GPU calibrates the golden-frame tolerance (Q2.2, Q2.3)? Stage 2.1's T9 measured one hardware GPU, this Windows machine's Intel (`ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`), besides SwiftShader. | A hardware GPU of another vendor, run headed as T9 was: another desktop with an NVIDIA or AMD GPU, or, if none is at hand, Chrome on the Samsung phone of Phase 7 loading the playground from the dev server. Software GL does not count as the second GPU, since it is where references are made. If no second GPU is available before 2.5, the user decides whether 2.5 fixes the numbers on the Intel GPU alone and recalibrates later. | 2.5 (the numbers) |
| Q2.12 | Close stage 2.1's known gaps G1 to G5 (stage 2.1 *Result*), and when? | As proposed there: G1's identity test, G2's cap, and G3's flag order in stage 2.2's first engine change; G4 in stage 2.5; G5 and M4c accepted as known limits. None blocks the start of 2.2, but its plan should include G1 to G3 if accepted. | 2.2 (plan), 2.5 |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-26 | Q2.6 and Q2.7 resolved through Phase 0 Q0.8 and Q0.12. |
| 2026-11-27 | Q2.7 updated: Phase 0 Q0.13 resolved and implemented, closing the route through a file outside `src/`. |
| 2026-11-27 | Phase 0 Complete. Q2.7 updated: Phase 0 Q0.15 opened on redirecting an entry point through configuration. |
| 2026-11-27 | Q2.7 updated: Phase 0 Q0.15's test landed, closing redirection through `exports` and tsconfig `paths` or `baseUrl`; 2.3 needs no extra exit criterion. |
| 2026-11-30 | Phase 1 Complete: the handoff records what the edit plan gives this phase. Phase not started. |
| 2026-12-01 | Q2.4 resolved by the user as recommended (React in the playground, minimally). Q2.8 opened on the packages it adds; stage 2.1 now waits only for Q2.8. Phase not started. |
| 2026-12-01 | Q2.1, Q2.2, Q2.3, Q2.5, and Q2.8 resolved by the user as recommended (Q2.8 with a stop on any licence other than MIT or any install script). **Phase In progress; stage 2.1 In progress** with its file-level plan. Q2.9 (Chromium download) and Q2.10 (JSX pragma) opened; neither blocks the start of 2.1. |
| 2026-12-01 | Q2.9 and Q2.10 resolved by the user as recommended: Playwright's Chromium is downloaded and installed in CI (C4), and `no-warning-comments` rejects `@jsxImportSource` (L4, in C1). Sub-step C5 (the gate) made explicit in the file assignment. Stage 2.1 has no open question and stays In progress; the Coder is implementing it, uncommitted. |
| 2026-12-01 | **Stage 2.1 Complete:** the engine worker, message protocol, WebGL2 backend, target pool, render target, and `renderFrame` (background only) are in `packages/engine/src/`, and the React playground renders through the worker (uncommitted). Every exit criterion checked on disk by the Planner; the Reviewer re-ran the gate in a scratch export of the working tree (all pass; 3 770 tests; 3 browser specs on SwiftShader) and found no hard violation. Licences recorded (all MIT, no install script). T9 ran on one hardware GPU (Intel, Direct3D11). Known gaps G1 to G5 recorded; Q2.11 (second GPU) and Q2.12 (the gaps) opened. Architecture §4 and §8.2, the glossary's *Diagnostic*, the test instructions, and AGENTS.md updated. Phase stays In progress. |

## 7. Handoff

- **Read first:** stage 2.1's *Result* (its known gaps), stage 2.2's outcome, architecture
  §7–§8, ADR-0002, ADR-0007, the test instructions (*Engine tests*).
- **Do next:** commit stage 2.1 as reviewed (if the committed tree differs, the gate runs again).
  Then the Planner writes stage 2.2's file-level plan, after the user answers Q2.12 so that the
  accepted fixes of G1 to G3 can ride in it. Q2.11 must be answered before 2.5 fixes its numbers;
  it does not block 2.2 to 2.4. Q2.1 to Q2.10 are resolved (Q2.2 and Q2.3 as a policy; the
  calibration still lacks its second GPU).
- **What stage 2.1 gives the next stages (2026-12-01):** a frame is `renderFrame(plan, t, target)`
  in the worker: it acquires a ping-pong pair of the output size from the pool, clears the write
  target to the background, presents it, and releases the pair, also on a throw. New passes go
  between the clear and the present, on the same pair, through `RenderBackend`, which today offers
  only targets, clear, present, canvas size, and context loss; 2.2 needs at least textures and a
  draw call added to it. What a time outside `[0, duration)` shows is still open and is 2.2's to decide with the
  first layer pass (B4). After a context loss the pool is empty and every GL object must be
  recreated, so 2.2's textures and 2.3's programs need the same recovery. The playground's
  fixtures (`src/fixtures.ts`) compile with a resolver that finds nothing and a catalog that knows
  nothing; 2.2 and 2.3 replace those.
- **What Phase 1 settles (2026-11-30):** the edit plan exists as code. Its types (`EditPlan`,
  `VisualSegment`, `TransitionLayer`, `ClipLayer` with `PhotoLayer`, `VideoLayer`, `TextLayer`,
  and `MissingLayer`, `LayerBase`, `PanZoomLayer`, `CaptionLayer`, `ResolvedMedia`, `Diagnostic`)
  are in `packages/core/src/edit-plan/types.ts`, and `createCompiler(context)` produces plans;
  all are exported from `@moviemaker/core`, with `toSourceTime`. The plan is plain data that
  passes `structuredClone` (2.1's message criterion). Visual segments tile `[0, duration)`; a
  transition segment holds the outgoing layer or `{ kind: 'background' }` and the transition's
  whole interval for its progress; a missing layer and the background are drawn in
  `canvas.background`; a video frame's source time is `toSourceTime(layer.mapping, layer.start,
  t)`; Pan & Zoom's `from` and `to` are the keyframes at the layer's start and end; an unknown
  preset is already left out of the plan, so 2.3's fallback is a second line of defence
  (architecture §7; Phase 1 stage 1.4 *Handed on*). `gainAt` is for the mixer (Phase 4), not the
  engine. The playground can build fixture plans with `createCompiler` and a resolver mapping
  fixture assets to its own sources.
