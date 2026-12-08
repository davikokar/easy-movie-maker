# Phase 2 — Engine

Archived — 2026-12-03

**Status:** Complete (2026-12-03; started 2026-12-01) · Part of the walking skeleton · [Roadmap](roadmap.md)

No longer maintained. Archived on 2026-12-03, when the user answered Q2.28 and Q2.30: every
question in §5 is resolved, and each gap carried past the phase is recorded in the stage or
document that closes it (§7, *Carried*). Later work on the engine and the golden frames is
planned in the phase that needs it.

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
| 2.2 | Sources, orientation, and fit | Complete (2026-12-01) |
| 2.3 | Preset catalog and generic passes | Complete (2026-12-02) |
| 2.4 | Transition compositing | Complete (2026-12-02) |
| 2.5 | Golden-frame harness | Complete (2026-12-03) |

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
  replaces it. Uploads close each `VideoFrame` immediately. Passes for orientation (a video's
  source rotation; photos arrive upright, because the frame source applies EXIF orientation) and
  clip rotation, and for media fit (`fit` with bars in the project background, `fill` cropping
  around the centre).
- **Owner:** Coder.
- **Depends on:** 2.1, Phase 1 stage 1.4; Q2.13 to Q2.15 (resolved 2026-12-01).
- **Exit criteria:**
  - Golden frames for each rotation and for both fits, with landscape and portrait sources on 16:9
    and 4:3 canvases.
  - Texture sizes are clamped to `MAX_TEXTURE_SIZE`.
  - *(Note 2026-12-01, Q2.15: in this stage the first criterion is met by browser checks against
    expected pixels computed by formulas, read back exactly through the worker (T15, X1); their
    reference PNGs and tolerance are added in stage 2.5. The criterion's wording is unchanged.)*

#### Plan (2026-12-01, ready for the Coder)

**What is decided where.** [Doc] marks what a document or a user answer fixes, [Rec] a
recommendation of this plan. Nothing here is stored in a project file and the edit plan does not
change: every [Rec] is code.

- [Doc] The frame source is `engine`'s own interface; `media` implements it in Phase 3 stage 3.3
  without importing `engine`, and `app-state` or the app's worker start-up wires it (Q2.6, Phase 0
  Q0.8; architecture §3, §4). The pipeline order is architecture §8.3's: source, orientation and
  rotation, stabilization, Pan & Zoom, fit, visual effects, clip fade, transition, caption overlay;
  each step a pass into a pooled ping-pong target. `fit` shows the whole picture with bars in the
  project background, `fill` covers the canvas and crops around the centre (§8.3, specification §1
  and §3, glossary *Media fit*). A `VideoFrame` is uploaded and closed immediately (§8.3). Image
  decoding downscales, clamps to `MAX_TEXTURE_SIZE`, and applies EXIF orientation (§9, Phase 3
  stage 3.3). A missing layer is the project background (§7). Pan & Zoom rectangles are
  normalized to the rotated source image (§5.1). The plan crosses unchanged (ADR-0002, P2).
- [Doc] What the plan carries (`packages/core/src/edit-plan/types.ts`, `layers.ts`): a
  `PhotoLayer` has `media`, `fingerprint`, `orientation` (EXIF 1–8), `rotation`, and `fit`
  (resolved: the clip's, else the project's default); a `VideoLayer` has `media`, `fingerprint`,
  `mapping`, `sourceRotation` (the asset's), `rotation`, and `fit`. **Source pixel sizes are not in
  the plan**; the engine takes them from the frame it receives, so no plan or model field is
  missing.
- [Doc] The user's answers of 2026-12-01: the frame source applies a photo's EXIF orientation and
  the plan's `orientation` is not used for drawing; a `Rotation` turns clockwise; the source's
  correction applies before the clip's rotation (Q2.13; S2, O1, O2, R7). `fit`'s bars are the
  project background colour (Q2.14; F4). 2.2 checks every rotation and fit against computed
  expected pixels and 2.5 adds their reference PNGs (Q2.15; T15).
- [Rec] Everything else. Principle: **2.2 draws one clip layer per frame through the first real
  steps of the pipeline; every later step is a pass-through in its fixed place.**

**Sub-steps.** One Coder, in order.

| Sub-step | Owner | Outcome | Depends on |
|---|---|---|---|
| C1 Gaps | Coder | G2, G3 with their tests | — |
| C2 Math | Coder | O1 to O5, F1 to F6, S6 (pure functions) with unit tests T10 to T12 | — |
| C3 Engine | Coder | S1 to S5, S7, S8, B6 to B10, R1 to R7, X1 to X3, G1, with tests T13 and T14 | C1, C2 |
| C4 Playground | Coder | A7 to A11, with unit test T16 | C3 |
| C5 Browser check | Coder | T15 | C4 |
| C6 Gate and commit | Coder | the gate once (*Gate and review*), then a commit of the code | C5 |
| R Review | Reviewer | *Gate and review*, in a fresh clone of C6's commit | C6 |
| P2 Documents | Planner | *Documents* below; exit criteria checked on disk | R |

**Files.** Unit tests colocated, one per module (test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `packages/engine/src/protocol/parse.ts`, `parse.test.ts` (modify) | C1, then C3 | G2; then X1 |
| `packages/engine/src/worker/engine-worker.ts`, `engine-worker.test.ts` (modify) | C1, then C3 | G3; then S4, S8, X2, G1 |
| `packages/engine/src/passes/` (new): `orientation.ts`, `fit.ts`, `index.ts`, a test for each of the first two | C2 | O1 to O5, F1 to F6 |
| `packages/engine/src/source/` (new): `frame-source.ts`, `clamp.ts`, `clamp.test.ts`, `index.ts` | C2 (`clamp.ts`), C3 | S1, S2, S6 |
| `packages/engine/src/source/`: `source-textures.ts`, `source-textures.test.ts` | C3 | S3 to S5, S7, B9 |
| `packages/engine/src/backend/`: `backend.ts`, `webgl2.ts` (modify) | C3 | B6 to B8, B10; `webgl2.ts` runs only in a browser (T15) |
| `packages/engine/src/render/`: `target-pool.ts`, `target-pool.test.ts`, `render-frame.ts`, `render-frame.test.ts` (modify) | C3 | B9, R1 to R7 |
| `packages/engine/src/protocol/messages.ts` (modify) | C3 | S8's diagnostic, X1 |
| `packages/engine/src/index.ts`, `index.test.ts` (modify) | C3 | the public API below; one added test: the root exposes `startEngineWorker` with a `frameSource` option |
| `apps/playground/src/`: `fixture-patterns.ts`, `fixture-patterns.test.ts`, `fixture-source.ts` (new) | C4 | A7, A8 |
| `apps/playground/src/`: `fixtures.ts`, `fixtures.test.ts`, `engine.worker.ts`, `engine-view.tsx`, `app.tsx` (modify) | C4 | A9 to A11 |
| `apps/playground/tests/golden/sources.spec.ts` (new) | C5 | T15 |

Shared files, edited by one sub-step at a time: `protocol/messages.ts`, `protocol/parse.ts`,
`worker/engine-worker.ts` and its test (C1, then C3), and `packages/engine/src/index.ts`.
**Unchanged on purpose:** everything in `packages/core` (the plan and the model do not change),
`eslint.config.js`, `tools/lint/`, every `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
`vitest.config.ts`, every tsconfig, `.github/workflows/ci.yml`, `playwright.config.ts`, and
`--pass-with-no-tests` (2.5 removes it). `engine` imports only `@moviemaker/core` and its own
files; the playground's source imports only `@moviemaker/core`, `@moviemaker/engine`, React, and
its own files. If any of those lists must change, or a dependency seems needed, **stop and
report**.

**Public API** added to the `engine` root. Signatures are the contract; the bodies are the
Coder's.

```ts
type FrameRequest =                                  // `media` is the plan's object, as received
  | { kind: 'photo'; assetId: AssetId; fingerprint: Fingerprint; media: ResolvedMedia; maxSize: number }
  | { kind: 'video'; assetId: AssetId; fingerprint: Fingerprint; media: ResolvedMedia;
      sourceTime: Micros; maxSize: number };
type SourceFrame = VideoFrame | ImageBitmap;
interface FrameSource {
  /** Resolves to a frame the engine then owns, or `undefined` when there is none. */
  frame(request: FrameRequest): Promise<SourceFrame | undefined>;
}
interface EngineWorkerOptions {                      // 2.1's, extended
  allowContextLossSimulation?: boolean;
  allowFrameCapture?: boolean;                       // X1
  frameSource?: FrameSource;                         // S4
}
// Added to HostMessage, WorkerMessage, and EngineDiagnostic:
//   { type: 'capture'; requestId: number; t: Micros }
//   { type: 'frame-captured'; requestId: number; t: Micros; width: number; height: number;
//     pixels: ArrayBuffer }                         // RGBA, rows top to bottom, transferred
//   { code: 'source-unavailable'; severity: 'warning'; assetId: string;
//     reason: 'none' | 'error' | 'invalid-frame' }
```

**Frame source**

- **S1 Shape.** `FrameSource`, `FrameRequest`, and `SourceFrame` live in `source/frame-source.ts`
  and are exported from the root, so an app's worker start-up can type what it wires. `media`
  (Phase 3) matches them structurally without importing them. It is **not a platform adapter**
  under architecture §13.1: adapters are implemented once per platform, import no package, and
  deal in bytes, paths, and URLs, while the frame source is an input of `engine` that `media`
  implements identically on every platform, in terms of `core` types and decoded frames, like
  `RenderBackend` (B1). No adapter interface is added.
- **S2 The contract** [Q2.13]. A photo frame is **upright**: the source has applied EXIF
  orientation, as `createImageBitmap` does in every current browser and architecture §9 requires.
  A video frame has its **coded orientation**: the source does not rotate it, and a `VideoFrame`'s
  `rotation` is 0 and `flip` false where the browser has those attributes (Chromium 138 and
  later). `sourceTime` is `toSourceTime(layer.mapping, layer.start, t)` from `core`. `maxSize` is
  the engine's limit (S6); a source should not return a larger frame, and the engine clamps one
  that does (S6). A frame's size is a `VideoFrame`'s `displayWidth` and `displayHeight`, else an
  `ImageBitmap`'s `width` and `height`, told apart by property, never by `instanceof` (Node has
  neither class).
- **S3 Ownership.** A returned frame belongs to the engine, which closes it **exactly once**:
  right after its upload, before any other `await`; and also when another request of the frame
  rejects, the upload throws, the context is lost while the frame waits, or the frame is invalid
  (S8). A `VideoFrame` is never kept past its upload; an `ImageBitmap` neither: a photo's texture is
  kept instead (S5). The engine never closes or keeps the request's `media`.
- **S4 Where the source lives.** In the worker: the app's worker file passes it to
  `startEngineWorker(port, { frameSource })`, as architecture §3 has an app's worker start-up wire
  `engine`'s inputs. **No frame crosses a message**, so the protocol keeps P1. Without the option
  every request resolves to `undefined` (S8). `runEngineWorker` takes the source with the other
  options, so tests pass a fake.
- **S5 Photo textures.** A photo is requested once and its uploaded texture kept, keyed by
  `fingerprint`, `media.variant`, and `media.source`. Kept textures not used by the plan of the
  latest `plan` message are deleted when that message arrives; all are forgotten without deletion
  on a context loss (K2), so the next render requests and uploads them again. Video frames are
  requested every frame; their texture is deleted, or reused for the same size, at the end of the
  frame. Texture counts stay constant over repeated frames of one plan.
- **S6 Clamp** (`source/clamp.ts`). The limit is `min(MAX_TEXTURE_SIZE, MAX_VIEWPORT_DIMS)`, as P4.
  A frame of `w × h` with `max(w, h) ≤ limit` is uploaded as it is. Otherwise its longer side
  becomes exactly `limit`, the other `max(1, round(other × limit / longer))` with JavaScript's
  `Math.round`, so the proportions are kept within half a pixel. The backend downscales before
  uploading (B7).
- **S7 Requests per frame.** A frame requests the sources of the layers it draws (R2), all before
  any upload, and waits for all of them; then it checks the context (K1) and, if it was lost
  meanwhile, closes every frame and is answered `frame-skipped` with `context-lost`.
- **S8 Missing and unavailable.** A `MissingLayer` makes no request and is drawn as the project
  background (§7). A request that resolves `undefined` (reason `none`), rejects (`error`), or
  yields an invalid frame (`invalid-frame`: a size of 0, a size that is not an integer, or a
  `VideoFrame` with `rotation` other than 0 or `flip` true) draws that layer as the background,
  closes what it got, and posts `source-unavailable` once per asset and reason until the next
  `plan` message. The frame is still `frame-ready`: like the plan's diagnostics, this never stops
  preview. The engine sets no timeout: a source must settle, and one that never does stalls the
  queue (known limit; Phase 3 stage 3.3's decoder pool owns timeouts).

**Backend, textures, and pool**

- **B6 Textures.** `RenderBackend` gains textures (`BackendTexture`, with `width` and `height`):
  create one from a `SourceFrame` at a given size, and delete one. Uploads use `RGBA8`,
  `UNPACK_FLIP_Y_WEBGL` false (row 0 is the picture's top), `UNPACK_PREMULTIPLY_ALPHA_WEBGL` false,
  the browser's default colour conversion, `CLAMP_TO_EDGE`, and no mipmaps. The backend does not
  close the frame it was given (S3 keeps ownership in one place).
- **B7 Downscale.** When the size asked for differs from the frame's, the backend first makes a
  bitmap of that size with `createImageBitmap(frame, { resizeWidth, resizeHeight, resizeQuality:
  'high' })`, uploads that, and closes it itself.
  *(Deviation as built, 2026-12-01: this rule contradicted S3, because `createImageBitmap` is
  asynchronous and S3 closes the frame right after its upload with no `await` in between. The
  backend instead draws the frame on a 2D `OffscreenCanvas` of the clamped size with
  `imageSmoothingQuality: 'high'` and uploads that canvas, synchronously; a 2D canvas may
  premultiply alpha. Recorded as G7 in *Result*.)*
- **B8 Draw.** One internal draw: an image (a texture or a target) onto a target, into a
  destination rectangle in whole target pixels, with a 2×3 matrix from the destination's unit
  square to the image's texture coordinates, a filter (`nearest` or `linear`), and a blend flag:
  off for O4, which copies; on for F4, so transparent source pixels show the bar colour
  (`SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, output alpha kept at 1) [Rec]. Its GLSL ES 3.00 program is engine
  code, not a preset: no catalog entry and no ID (ADR-0007 governs presets, which 2.3 adds). The
  backend creates its program and buffers lazily and again after a restoration, before the first
  draw (K4).
- **B9 Pool of any size.** The pool also hands out targets of source size (O4). On top of 2.1's
  rules: at the end of each frame, free targets that were not acquired during that frame are
  deleted; a resize still deletes free targets of other sizes. Over 100 frames of one plan the
  pool's count stays constant.
- **B10 Readback.** For X1 only: read a target's pixels as RGBA bytes, rows top to bottom.

**Orientation and rotation** [Q2.13 for O1 and O2; Rec otherwise]

- **O1 One transform.** An orientation is an element of the square's symmetry group: a mirror
  (horizontal, applied first) and a clockwise quarter-turn count. EXIF values map as: 1 none;
  2 mirror; 3 180°; 4 mirror and 180°; 5 mirror and 270°; 6 90°; 7 mirror and 90°; 8 270°.
  A `Rotation` of 90 is a quarter turn **clockwise** (Q2.13), as WebCodecs' `VideoFrame.rotation`
  and Mediabunny's track rotation are (the latter to be confirmed in Phase 3 stage 3.2).
- **O2 Order.** The source's correction first, then the clip's rotation: a photo `upright ∘
  rotation` (S2: the source applied EXIF, so the engine's photo correction is identity and the
  plan's `orientation` is not drawn); a video `sourceRotation ∘ rotation`. The pure functions also
  take an EXIF value, which T10 tests, but no layer passes one.
- **O3 Oriented size.** A quarter-turn count that is odd swaps width and height.
- **O4 The pass.** It draws the source texture, at 1:1 and with `nearest` filtering, into a pooled
  target of the oriented size, so it only permutes pixels, and it turns the top-down upload into
  the bottom-up layout of every target (the one place that flips, so presenting by blit shows the
  picture upright). Pan & Zoom (2.3) then works on this target, the rotated source image of §5.1.
- **O5 Pass-throughs.** Stabilization, Pan & Zoom, visual effects, clip fade, and caption overlay
  are functions in `passes/index.ts`, called in §8.3's order, that return their input and make no
  backend call. A transition segment draws its incoming layer alone until 2.4.

**Fit** (`passes/fit.ts`; pure rectangle math, then one draw)

- **F1 Scale.** For an oriented source `w × h` and an output `W × H`: `fit` uses
  `s = min(W / w, H / h)`, `fill` `s = max(W / w, H / h)`.
- **F2 `fit` rectangle.** Width `round(w × s)` and height `round(h × s)`, each limited to `W` and
  `H`; left `floor((W − width) / 2)` and top `floor((H − height) / 2)`, so an odd remainder puts
  the extra pixel in the right or bottom bar. A source of the canvas's aspect fills it with no bar.
- **F3 `fill` crop.** The destination is the whole output; the visible source rectangle is
  `W / s × H / s` source pixels centred on the source's centre, in floating point, so the crop is
  centred to a fraction of a source pixel.
- **F4 Bars** [Q2.14]. The pass clears its target to the bar colour, then draws the picture with
  `linear` filtering. The bar colour comes from one function and is the project background
  (`canvas.background`, with B4's clear colours), so a white project has white bars.
- **F5 Sampling** [Rec]. `linear` without mipmaps: minification beyond 2:1 can alias. Media's
  downscale to the size needed (§9) keeps the ratio small; mipmaps or a pre-scale are left to a
  later stage if golden frames show aliasing.
- **F6 Inputs.** Only the layer's `fit`, the oriented size, and the output size; nothing reads the
  project's default fit (the compiler resolved it).

**Frame**

- **R1 Segment.** `renderFrame` finds the visual segment with `start ≤ t < end`. A `t ≥ duration`,
  or an empty plan, draws the background alone [Rec; the playback controller decides which `t` it
  asks for at the end of the movie].
- **R2 Layer.** Photo and video layers run O4, the pass-throughs, and F; a missing layer, and a
  source that failed (S8), is the background; a text layer fills the output with its `background`
  colour until text arrives (Phase 8).
- **R3 Order of calls**, observable on the fake backend: requests, uploads and closes, the
  orientation draw, the fit clear and draw, present, releases.
- **R4 Release.** Every target and every per-frame texture is released or deleted, and every frame
  closed, also on a throw (B4's rule extended).
- **R5 Determinism.** Same plan, `t`, size, and GPU give the same calls and pixels (§8.1); no time
  or random value is read.
- **R6 Errors.** A backend error is a `render-failed` (W4); a source problem is S8, not an error.
- **R7 What the plan is read for:** `canvas.background`, `duration`, `visual`, and of a layer its
  kind, `start`, `media`, `fingerprint`, `assetId`, `mapping`, `sourceRotation`, `rotation`,
  `fit`, and a text layer's `background`. Nothing else: a photo layer's `orientation` is not read
  (O2, Q2.13). *(Amended 2026-12-02 by stage 2.3's UP5, as built: also a segment's `transition`
  (`preset.id`, `start`, `end`, `outgoing.kind`) and a photo layer's `panZoom` (`presetId`,
  `from`, `to`); the layer's `start` and `end` also give Pan & Zoom its progress. A preset's
  `params` are not read (UP4).)*

**Capture** (development only, like K5)

- **X1 Messages.** With `allowFrameCapture`, `capture` renders `t` like `render`, reads the final
  target back (B10) before presenting, and replies `frame-captured` with the pixels transferred, or
  `frame-skipped` for the same reasons as a render. Without the option it is an
  `invalid-message`. `parseHostMessage` checks `requestId` and `t` as for `render`. P1 gains its
  second exception: `frame-captured.pixels`, a transferred `ArrayBuffer`.
- **X2 Order.** A capture is a render for P6: one reply, in order.
- **X3 Use.** The playground enables it so T15 compares exact pixels, alpha included, with no
  screenshot or page layout in between. Whether 2.5's references use it is 2.5's choice.

**Stage 2.1's gaps** (Q2.12, accepted 2026-12-01)

- **G1 Plan identity.** A worker test posts a plan through the fake port (no clone) and checks
  that each `FrameRequest.media` the fake source receives **is** (`toBe`) the `media` object of the
  posted plan's layer. A worker that copies the plan (M4a) fails it. M4c, a change made by the
  host before posting, stays an accepted limit.
- **G2 Bounded echo.** `invalid-message.received` is cut to its first 64 UTF-16 code units, as
  preset IDs are capped. Tests: a 64-unit `type` is echoed whole; 65 and 10 000 units give 64.
- **G3 Flag before the call.** `simulate-context-loss` sets `restoreAfterLoss` before calling
  `loseContext()` and clears it when the call returns `false`. Test: a fake backend that dispatches
  the loss event synchronously inside `loseContext()` still gets `restoreContext()` in a later
  task; one without the extension gets `context-loss-unavailable` and no restore.

**Playground**

- **A7 Patterns** (`fixture-patterns.ts`, pure). A fixture picture of `w × h` is a ring of
  thickness `round(0.1 × min(w, h))` around four quadrants split at `floor(w / 2)` and
  `floor(h / 2)`: top left red, top right green, bottom left blue, bottom right yellow (fully
  saturated, opaque). A ring is cyan for photos; for video frame `n` it is
  `(8 × (n mod 32) + 4, 251 − 8 × (n mod 32), 128)`. Any of the eight orientations of the
  quadrants is distinct, so a wrong mirror or turn shows.
- **A8 Fixture source** (`fixture-source.ts`, runs in the worker). It implements `FrameSource` for
  `media.source` strings `fixture:<name>`, drawing the pattern on an `OffscreenCanvas` and returning
  `createImageBitmap(canvas)` for a photo and `new VideoFrame(canvas, { timestamp, duration })` for
  a video at 25 frames per second (frame `n` covers `[40 000 n, 40 000 (n + 1))` µs). Sources:
  `landscape` 120×80 and `portrait` 81×121 (odd) photos; `video` with coded size 120×80;
  `oversize`, a photo of width `maxSize + 1` and height 256, solid magenta, which ignores the hint
  on purpose; `none`, which resolves `undefined`; `error`, which rejects. No file is read and no
  binary is checked in.
- **A9 Fixtures** (`fixtures.ts`), typed `Project` literals as in 2.1, compiled in `preview` with a
  resolver that maps each fixture asset to `{ variant: 'original', source: 'fixture:<name>' }` or,
  for missing assets, `undefined`. New fixtures: `fit-16x9`, `fit-4x3`, `fill-16x9`, `fill-4x3`,
  each eight one-second photo clips (`landscape` and `portrait` at rotations 0, 90, 180, 270, set
  by `defaultFit`, with one clip overriding `fit`; in `fit-16x9` one asset has EXIF orientation 6,
  which the fixture source, like a real one, has already applied, so it must not turn again);
  `fit-16x9-white` (two photo clips on white, whose bars are white, Q2.14); `video-rotations` (16:9, `fit`, six two-second video clips: assets with source rotation
  0, 90, 180, 270 at clip rotation 0, and source rotation 90 with clip rotations 90 and 270, one of
  them at speed 2); `oversize`; `unavailable` (white, 16:9: a missing asset, `fixture:none`, and
  `fixture:error`). Asset metadata matches the fixture sources. 2.1's fixtures stay.
- **A10 Worker file.** `startEngineWorker(self, { allowContextLossSimulation: true,
  allowFrameCapture: true, frameSource: createFixtureFrameSource() })`, importing only the engine
  and `./fixture-source`.
- **A11 Capture hook.** While mounted, `EngineView` exposes
  `globalThis.moviemakerPlayground.capture(t)`, resolving to `{ width, height, pixels }` from X1,
  and removes it in its cleanup. The fixture list in `app.tsx` grows; no other control.

**Tests**

- **T10 Orientation** (`orientation.test.ts`): the eight EXIF values and four rotations as a table
  of group elements, oriented sizes, and where each corner of the source lands; composition laws
  (four quarter turns are identity; EXIF 6 then 270 is identity; a mirror twice is identity; order
  matters once a mirror is involved).
- **T11 Fit** (`fit.test.ts`): `fit` and `fill` for 120×80 and 81×121 sources at every rotation on
  640×360 and 640×480; odd outputs (641×361); equal aspect (no bar); 1×1; extreme aspects
  (8 193×256). Invariants checked on every row: the `fit` rectangle lies in the output, touches two
  opposite edges, is centred within one pixel, and keeps the aspect within one pixel; the `fill`
  crop lies within the source and is centred.
- **T12 Clamp** (`clamp.test.ts`): at the limit, one over, both sides over, 1×(limit + 1),
  (limit + 1)×1, and a 100 000:1 aspect (other side 1).
- **T13 Sources** (`source-textures.test.ts`, `render-frame.test.ts`), with fake frames that
  count `close()` and the fake backend: every frame closed exactly once on success, upload throw,
  a sibling rejection, a loss during the wait, and each invalid frame; a photo requested once over
  100 frames, again after a loss and after a plan without it; a photo layer with `orientation` 6
  makes the same backend calls as with 1; video requests carry `toSourceTime`'s
  value at segment boundaries; `source-unavailable` once per asset and reason; R1's boundaries
  (`t` at a segment's start and `end − 1`, `t = duration`, empty plan); R3's order; pass-throughs
  make no call; a transition segment draws its incoming layer; constant texture and target counts
  over 100 frames.
- **T14 Protocol and worker** (`parse.test.ts`, `engine-worker.test.ts`): `capture` valid and
  invalid variants in T1's table; `frame-captured` survives `structuredClone`; capture without the
  option; capture while the context is lost; G1, G2, G3.
- **T15 Browser check** (`tests/golden/sources.spec.ts`; Q2.15). For each fixture of A9 and each
  clip, capture at the clip's middle and check, **from formulas the spec restates itself** (it
  imports no playground or engine code, so it is an independent oracle): the bar colour, the
  project background, at bar centres; the quadrant colour at each displayed quadrant's centre, which identifies the
  orientation; the ring on the sides `fit` keeps and its absence on the sides `fill` crops; the
  picture's edge at F2's position (bar 2 px outside, picture 2 px inside); for video, the ring's
  frame number from §7's mapping at times inside a source frame. Every sample lies at least 3 output
  pixels from an expected edge, within 2 per channel, alpha 255. `oversize`: the strip's centre is
  magenta and no `render-failed`. `unavailable`: white everywhere and three diagnostics
  (`missing-asset`, `source-unavailable` with `none` and with `error`). Each test fails on a wrong
  turn, mirror, scale, centring, or bar colour; **reference PNGs are not written here** (2.5).
  If a `VideoFrame` made from an `OffscreenCanvas` is not an RGB format in the installed Chromium
  (its `format`), **stop and report** rather than widening the tolerance.
- **T16 Fixtures** (`fixtures.test.ts`, `fixture-patterns.test.ts`): each fixture validates and
  compiles to the expected layer kinds, rotations, fits, and diagnostic codes; the pattern's ring
  and quadrants for even and odd sizes; the ring colour for frames 0, 31, 32.

**Gate and review.** The Coder is the sole implementer and owns the gate (C6): once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output; then T15 once headed on this
machine's Intel GPU, reporting both renderer strings. Then the Coder **commits the code** (not
pushed), so the Reviewer can use a fresh clone, unlike 2.1. The Reviewer, in a fresh clone of that
commit: `pnpm install --frozen-lockfile` and the six commands; each rule against the code and a
test that pins it; and these mutations, each expected to fail a test: rotation counter-clockwise;
clip rotation before the source correction (with an EXIF mirror input); `min` and `max` swapped in
F1; the `fill` crop anchored top left; F2's extra pixel on the left; no flip in O4; a `VideoFrame`
not closed on a sibling rejection; the clamp skipped; the clamp's longer side `limit − 1`; the
photo cache kept across a loss; bars always black; a photo's plan `orientation` applied as well;
G1's copy (M4a); G2's cap removed; G3's
old order; `t = duration` drawing the last segment. Attacks: a source that returns the same frame
twice, a closed frame, a frame of 0×0, or never settles (expected: stall, the known limit of S8).

**Documents.**

- *Now:* this plan; Q2.11 and Q2.12 resolved; Q2.13 to Q2.15 opened, then resolved on 2026-12-01
  as recommended; G4 carried into 2.5. For Q2.13 and Q2.14, in the same change: specification §1
  and §5.2 and the glossary's *Media fit* (bars in the project background colour, the user's
  decision), architecture §5.2 (`Rotation` clockwise, the bars), §7 (the photo layer's
  orientation), §8.3 (the orientation step, the bars), and §9 (*Image decode*, *Video decode*);
  Phase 3 stage 3.2 notes the clockwise check of Mediabunny's rotation.
- *P2, after the code lands, from what landed* (done 2026-12-01, see *Result*): architecture §8.2 (the frame source and its
  ownership rules, textures, draw, readback, capture, `source-unavailable`, the options) and §8.3
  (the pass-throughs, and the orientation and fit steps wherever what landed differs from what
  §8.3 already says); the glossary gains *Frame source* (the engine's input that supplies decoded
  pictures); the test instructions' *Engine tests* (fake frames, the capture hook, the
  restated-formula oracle); then the exit criteria checked on disk.
  No ADR: ADR-0002 and ADR-0007 govern, the frame source was settled by Q0.8, and every [Rec] is
  code.

#### Result (2026-12-01)

**What landed** in `81f250e`: the files of *Files* above. `engine`'s root also exports
`FrameRequest`, `FrameSource`, and `SourceFrame`; `startEngineWorker(port, options)` takes
`frameSource`, `allowFrameCapture`, and `allowContextLossSimulation`. `renderFrame` stays internal
and now reads `renderFrame(plan, t, target, sources, options)`, resolving to `drawn` (with the
pixels when capturing) or `context-lost`. Differences from the plan, none of them a rule broken:

- `renderFrame` acquires one target of the output size and one of the oriented size from the pool,
  not a ping-pong pair; the pool still offers pairs for later passes.
- B7's downscale is a 2D canvas, not `createImageBitmap` (G7; B7 annotated).
- T15's edge check probes the exact pixels on each side of F2's edge (bar 1 px outside, picture on
  the edge pixel) rather than 2 px either side; its grid samples keep a margin of
  `max(3, ceil(scale / 2) + 1)` output pixels from any expected edge, since linear magnification
  blends half a source pixel each way, and the plan's 3 px fails at `fill`'s scale of 7.9.
- `packages/core/src/model/project.ts` changed in one comment only (`MediaFit`: bars in the project
  background colour, Q2.14), although the plan listed `core` as unchanged; no type or schema
  changed.

**Gate.** The Coder ran C6. The Reviewer re-ran it in a **fresh clone of `81f250e`**:
`pnpm install --frozen-lockfile` (no warnings), `pnpm typecheck`, `pnpm lint`, and
`pnpm format:check` exit 0; `pnpm test` 48 files, 4 001 tests; `pnpm test:golden` 13 passed
(3 `engine-worker.spec.ts`, 10 `sources.spec.ts`) in headless Chromium revision 1255; `pnpm build`
exit 0, the worker its own chunk. This clone also contains stage 2.1's code, so 2.1's caveat (gate
run on an uncommitted export) is closed. The Planner ran no command.

**Renderer strings**, as reported: headless, SwiftShader (`ANGLE Vulkan 1.3.0 SwiftShader`); headed
on this machine's hardware GPU, `ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`. All 13 specs pass
on both with no tolerance difference. A `VideoFrame` made from an `OffscreenCanvas` has format
`BGRA` on SwiftShader and `RGBA` on the Intel GPU; T15 accepts both RGB formats, so its stop rule
did not fire.

**Review.** One hard violation of the test standards and none of the specification:
`clamp.test.ts` imported `clampSize` from `./clamp`, not from the source folder's `index` (test
instructions, *Unit test style*). The Coder fixed it in `5e50212` (one import line); that commit's
gate is the Coder's to report. Of 12 mutations, 11
were killed and one survivor was equivalent. Seven judgement calls are recorded below as known gaps.

**Exit criteria**, checked on disk by the Planner on 2026-12-01 by reading the code and tests; the
runs are the Reviewer's.

1. *Golden frames for each rotation and both fits, landscape and portrait sources, 16:9 and 4:3*,
   met as Q2.15's note says, by browser checks against computed pixels. `fit-16x9`, `fit-4x3`,
   `fill-16x9`, and `fill-4x3` (`apps/playground/src/fixtures.ts`) each show `landscape` (120×80)
   and `portrait` (81×121) at rotations 0, 90, 180, and 270; the last clip, portrait at 270,
   takes the other fit, so the fill fixtures supply portrait-270 with `fit` and the fit fixtures
   with `fill`, and every combination is drawn. `sources.spec.ts` captures each clip at its middle
   through the worker (X1) and compares with its own oracle, which imports no playground or engine
   code; it also checks white bars (`fit-16x9-white`), video source rotations 0 to 270 and clip
   rotations on a rotated source at speed 2 (`video-rotations`), and that its check rejects a
   wrong turn, a mirror, the other fit, the other bar colour, and a 1 px shift. Holds; reference
   PNGs are 2.5's, and G8 and G9 say what the check cannot see.
2. *Texture sizes clamped to `MAX_TEXTURE_SIZE`.* `clampSize` (`source/clamp.ts`) with the limit
   `largestSize` = min(`MAX_TEXTURE_SIZE`, `MAX_VIEWPORT_DIMS`) (`backend/backend.ts`), applied in
   `source/source-textures.ts` before every upload; pinned by `clamp.test.ts` (T12) and
   `source-textures.test.ts` (an oversize frame uploaded at the clamped size); in the browser the
   `oversize` fixture, one pixel wider than the limit, is drawn with no `render-failed`. Holds;
   G6 and G7 qualify it.
3. *Sources closed* (the outcome's "uploads close each `VideoFrame` immediately").
   `source-textures.ts` closes each frame once, right after its upload and before any other
   `await`, and on every other path; `source-textures.test.ts` counts `close()` on fake frames for
   success, a sibling rejection, an upload throw, the same frame returned twice, a loss during the
   wait, and each invalid frame. Holds, in Node; the browser specs do not count closes.

**Known gaps.** The Reviewer's judgement calls, not fixed. Each carries the Planner's proposal;
the user decides (Q2.16). Numbering continues stage 2.1's.

- **G6 A throwing upload leaks.** In `createTexture` (`backend/webgl2.ts`) an exception thrown by
  `texImage2D`, unlike a GL error, which is handled, leaves the new GL texture undeleted and a
  downscale's scratch canvas at full size. Only the `render-failed` path reaches it; the frame is
  still closed (S3). *Proposal:* stage 2.3's first backend change deletes both in a `finally`;
  no Node test reaches `webgl2.ts`, so the Reviewer checks it by reading.
- **G7 B7's downscale deviates.** See B7's annotation: a synchronous 2D-canvas draw replaces
  `createImageBitmap`, which would need an `await` before the frame is closed. A 2D canvas may
  store premultiplied alpha, so semi-transparent pixels of a downscaled frame can lose colour
  precision; opaque pictures are unaffected. *Proposal:* accept as built (architecture §8.2 and §9
  now say so); stage 2.5 gives `oversize` a reference PNG; Phase 3 stage 3.3's decoders honour
  `maxSize`, so the engine's downscale stays a fallback.
- **G8 O2's order is invisible in the browser.** A video's source rotation and its clip rotation
  are both pure rotations, which commute, and photos arrive upright, so no rendered fixture can
  tell source-then-clip from the reverse; the spec's oracle simply adds the two angles. Only T10's
  composition tests, with a mirror, pin the order. *Proposal:* accept as a known limit; Phase 3
  stage 3.2 confirms the direction of Mediabunny's rotation on a real rotated phone video.
- **G9 `fill` has no edge probes.** `sources.spec.ts` probes edge pixels exactly only for `fit`.
  For `fill` its samples keep a margin of 4 to 5 output pixels from every expected colour
  boundary at the fixtures' scales, so a crop shifted by less than that passes in the browser;
  only T11 (`fit.test.ts`) pins the centring. *Proposal:* stage 2.3's first change adds `fill`
  edge probes where the crop cuts the ring or a quadrant boundary, else 2.5's reference PNGs.
- **G10 The playground enables the development options unconditionally.** Its worker file passes
  `allowFrameCapture` and `allowContextLossSimulation` always, which `pnpm test:golden` needs
  because it runs the production build. The options are the only guard: an app worker copied
  from the playground would expose pixel readback and context loss. *Proposal:* the stage that
  writes each app's engine worker file (provisionally Phase 6 stage 6.3 and Phase 9 stage 9.4)
  adds a test that its options leave both out.
- **G11 A capture without the option gets no reply.** It is answered with `invalid-message` only,
  as X1 says and as a malformed `render` is (P3), so a caller awaiting a reply waits until it gives
  up; the playground's hook stays pending until the view unmounts. *Proposal:* accept as designed.
- **G12 Plan-tag comments.** Bare comments such as `/** S8. */` and `S#`, `O#`, and `B#` tags
  point into this document, which will be archived, and tell a later reader nothing. *Proposal:*
  stage 2.3's plan asks for comments that state the rule, not its tag, in new code, and stage 2.5
  rewrites the remaining tags before the Phase 2 document is archived.

### 2.3 Preset catalog and generic passes

- **Outcome:** the single preset catalog in `engine` (metadata for UIs, programs for the renderer),
  a generic pass for the `shader` kind and generic handling of the `transform` kind, which Pan &
  Zoom applies in the fit step's draw (Q2.19; wording amended 2026-12-02), a crossfade transition
  (`transition.blend.crossfade@1`), and the Pan & Zoom preset Zoom In — Center
  (`panzoom.zoom-in.center@1`) applying resolved start and end rectangles (architecture §8.4;
  [ADR-0007](../adrs/0007-webgl2-renderer-with-data-only-presets.md); Q2.1, Q2.5). Unknown IDs
  render the neutral fallback. *(Added 2026-12-01 with the plan: the first clip's transition, whose
  outgoing side is the project background, is composited here (XF1), brought forward from 2.4
  because it needs no outgoing layer; stage 2.2's gaps G6 and G9 are closed here, Q2.16.)*
- **Owner:** Coder.
- **Depends on:** 2.2; Q2.17 to Q2.19 for sub-steps C3 to C6 (not for C1 and C2), answered
  2026-12-02.
- **Exit criteria:**
  - Preset definitions contain no JavaScript; shaders are GLSL ES 3.00.
  - Pan & Zoom with `fit` keeps the picture's proportions and bars; with `fill` it fills the canvas.
  - An unknown ID renders a hard cut or no effect and reports a diagnostic.
  - *(Added 2026-12-01 with the plan:)* the first clip's crossfade from the project background
    matches computed pixels at its start, middle, and end (XF1, T25); stage 2.2's G6 and G9 hold
    as the rules G6 and G9 below state, each pinned by its test.

#### Plan (2026-12-01; Q2.17 to Q2.19 answered 2026-12-02, C3 to C7 unblocked)

**What is decided where.** [Doc] marks what a document or a user answer fixes, [Q] what an open
question below decides, [Rec] a recommendation of this plan. Nothing is stored in a project file
and the edit plan does not change: `packages/core` is untouched.

- [Doc] Presets are data with no JavaScript, shaders GLSL ES 3.00, IDs stable and versioned; an
  unknown ID is kept and renders a neutral fallback with a diagnostic; the catalog lives in one
  place in `engine` and supplies UI metadata and renderer programs (ADR-0007; architecture §5.2,
  §8.4). `src/catalog/` may not import the rest of `engine`, the reverse is allowed (Phase 0 Q0.12,
  enforced by `moviemaker/entry-isolation`; Q2.7). The skeleton's presets are
  `transition.blend.crossfade@1` and `panzoom.zoom-in.center@1`, Zoom In — Center (Q2.1, Q2.5);
  no other preset is added (AGENTS.md).
- [Doc] What the plan carries (`packages/core/src/edit-plan/types.ts`): a transition segment's
  `transition` has `preset` (`id`, optional `params`), the whole transition's `start` and `end`,
  and `outgoing`, a clip layer or `{ kind: 'background' }`; a `PhotoLayer`'s optional `panZoom` has
  `presetId`, `from`, and `to`, the keyframes at the layer's `start` and `end`, normalized to the
  rotated picture, origin top left (architecture §5.1, §5.2). The compiler asks
  `CompileContext.isKnownPreset(id, slot)` and leaves an unknown reference out with its own
  `unknown-preset` diagnostic, the transition's timing kept (architecture §7, Phase 1 stage 1.4).
  A rectangle in a project passes `setPanZoom`'s check: finite, `x, y ≥ 0`, size `> 0`,
  `x + width ≤ 1`, `y + height ≤ 1`.
- [Doc] Spec §5.2: "With Fit, Pan & Zoom moves within the picture area, and any bars stay visible.
  With Crop to Fill, Pan & Zoom fills the canvas." Architecture §8.3: rectangles keep the
  picture's proportions with `fit` and the canvas's with `fill`. Spec §5.2 names Zoom In — Center
  but defines neither its rectangles nor its curve, and spec §5.1 lists Crossfade without a curve:
  their look is Q2.18. The equal-power curve is the **audio** crossfade's (architecture §7, Phase 1
  Q1.12, glossary *Gain envelope*); nothing applies it to pixels, and the pipeline is 8-bit sRGB
  (architecture §8.6).
- [Doc] Q2.16 (2026-12-01): G6 and G9 are rules of this plan; new code follows G12.
- [Doc] Q2.17 to Q2.19 (2026-12-02, as recommended): the catalog entry point exports metadata,
  `isKnownPreset`, and `resolvePanZoom`, and programs sit on the renderer side keyed by the same
  IDs (CA1, CA2, CA8); the crossfade is a linear mix of sRGB values and Zoom In — Center goes
  linearly from the unzoomed frame to 80 % of it about the centre (CA3, CA7, PR3, PR4); Pan & Zoom
  has no pass of its own and is drawn in the fit step's one draw (TR3, F7 to F9). Architecture
  §4, §8.3, and §8.4 describe this contract. The rules below are the answers.
- [Rec] Everything else. Principle: **2.3 adds the catalog, the two generic passes, and Pan & Zoom
  to the one layer 2.2 draws, and composites only the transition that needs no outgoing layer;
  2.4 adds the outgoing layer.**

**What 2.3 renders and the playground shows.** A body segment draws its layer with Pan & Zoom when
it has a known one. A transition segment from the project background (the first clip) crossfades
from the background colour into the incoming layer (XF1). A transition segment between two clips
still draws its incoming layer alone, whatever its preset (2.2's O5), so the playground shows it as
a cut at the transition's start until 2.4. An unknown or invalid preset gives a hard cut or no
motion and a diagnostic (UP1 to UP3).

**Sub-steps.** One Coder, in order, each a session of its own that ends with its checks and a
local commit (not pushed), so a later session starts from a clean tree. The full gate runs once,
in C7.

| Sub-step | Owner | Outcome | Ends with | Depends on |
|---|---|---|---|---|
| C1 Gaps | Coder | G6 with T17's upload cases; G9 in `sources.spec.ts`, with the spec's formulas moved to `tests/golden/oracle.ts` | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm exec vitest run --project engine`, `pnpm test:golden`; commit | — |
| C2 Backend programs | Coder | B11 to B16 with the rest of T17; the fake backends of the existing tests gain the new methods | typecheck, lint, format:check, the `engine` project; commit | C1 |
| C3 Catalog and programs | Coder | CA1 to CA8, PR1 to PR4, with T18 and T19 | the same; commit | C2; Q2.17, Q2.18 (answered 2026-12-02) |
| C4 Passes | Coder | TR1 to TR4, F7 to F9, SH1 to SH4, with T20 and T21 | the same; commit | C3; Q2.19 (answered 2026-12-02) |
| C5 Frame and worker | Coder | XF1 to XF4, UP1 to UP5, with T22 and T23 | the same; commit | C4 |
| C6 Playground | Coder | A12 to A15, with T24 and T25 | the same plus the `playground` project and `pnpm test:golden`; commit | C5 |
| C7 Gate | Coder | the gate once (*Gate and review*), the headed run, the final commit | the commit's hash in the report | C6 |
| R Review | Reviewer | *Gate and review*, in a fresh clone of C7's commit | report | C7 |
| P2 Documents | Planner | *Documents* below; exit criteria checked on disk | — | R |

Each session's report lists the rules it implemented, the tests that pin each, and the commands it
ran with their output. A session that cannot finish stops at a commit that passes its checks and
says which rules are left.

**Files.** Unit tests colocated, one per module (test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `packages/engine/src/backend/webgl2.ts` (modify), `webgl2.test.ts` (new) | C1, then C2 | G6; then B11 to B16; T17 |
| `apps/playground/tests/golden/oracle.ts` (new), `sources.spec.ts` (modify) | C1 | the restated formulas moved out of the spec unchanged; G9 |
| `packages/engine/src/backend/backend.ts`, `index.ts` (modify) | C2 | B11 to B16's types |
| the fake backends in `render/render-frame.test.ts`, `render/target-pool.test.ts`, `source/source-textures.test.ts`, `worker/engine-worker.test.ts` (modify) | C2 | the new methods, recording their calls; no test changes otherwise |
| `packages/engine/src/catalog/`: `types.ts`, `catalog.ts`, `resolve-pan-zoom.ts` (new), `index.ts` (rewrite), `catalog.test.ts`, `resolve-pan-zoom.test.ts` (new) | C3 | CA1 to CA8, T18 |
| `packages/engine/src/presets/` (new): `types.ts`, `programs.ts`, `index.ts`, `programs.test.ts` | C3 | PR1 to PR4, CA6's lock, T19 |
| `packages/engine/src/passes/`: `transform.ts`, `transform.test.ts`, `shader.ts`, `shader.test.ts` (new); `fit.ts`, `fit.test.ts`, `index.ts` (modify) | C4 | TR1 to TR4, F7 to F9, SH1, SH2, T20, T21 |
| `packages/engine/src/render/`: `programs.ts`, `programs.test.ts` (new), `index.ts` (modify) | C4 | SH3, SH4, T21 |
| `packages/engine/src/render/render-frame.ts`, `render-frame.test.ts` (modify) | C5 | XF1 to XF4, UP1, UP4, T22 |
| `packages/engine/src/protocol/messages.ts`, `parse.test.ts` (modify) | C5 | UP2, UP3, UP5, T23 |
| `packages/engine/src/worker/engine-worker.ts`, `engine-worker.test.ts` (modify) | C5 | the diagnostics' once-rules, the program cache's loss and restore, T23 |
| `apps/playground/src/fixtures.ts`, `fixtures.test.ts`, `app.tsx` (modify) | C6 | A12 to A14, T24 |
| `apps/playground/tests/golden/presets.spec.ts` (new), `oracle.ts` (extend) | C6 | T25 |

Shared files, edited by one sub-step at a time: `backend/webgl2.ts` and its test (C1, C2), the four
fake backends (C2, then C4 and C5 for their own tests), `tests/golden/oracle.ts` (C1, C6).
**Unchanged on purpose:** everything in `packages/core`, `eslint.config.js`, `tools/lint/`, every
`package.json` (`engine`'s `exports` already has `./catalog`), `pnpm-lock.yaml`,
`pnpm-workspace.yaml`, `vitest.config.ts`, every tsconfig, `.github/workflows/ci.yml`,
`playwright.config.ts`, `--pass-with-no-tests` (2.5 removes it), `packages/engine/src/index.ts`
(the new diagnostics reach apps through the exported `EngineDiagnostic`), and the playground's
`engine.worker.ts`, `engine-view.tsx`, `fixture-source.ts`, and `fixture-patterns.ts`. `engine`
imports only `@moviemaker/core` and its own files; `src/catalog/` imports only `@moviemaker/core`
types and its own files; the playground's source adds only `@moviemaker/engine/catalog`. No
dependency is added: if any of these lists must change, or a GLSL tool, catalog library, or other
package seems needed, **stop and report**.

**Comments (G12).** A new or changed comment states the rule it enforces, not its tag: no `S8`,
`O4`, `CA6`, or other tag of this document, alone or as a prefix, in any line 2.3 adds or changes.
Untouched comments keep their tags until stage 2.5 rewrites them.

**Catalog** (`src/catalog/`; Q2.17 for CA1, CA2, and CA8, Q2.18 for CA3 and CA7)

- **CA1 Two sides of one catalog.** `src/catalog/` holds the metadata of every preset, as data,
  and the functions UIs and `app-state` need over it; it is the `@moviemaker/engine/catalog` entry
  point. `src/presets/` holds the programs, on the renderer side, keyed by the same IDs, and may
  import the catalog. A definition never contains a function.
- **CA2 Types** (`catalog/types.ts`). Signatures are the contract.

  ```ts
  type PresetKind = 'shader' | 'transform';           // 'mesh' and 'particles' come with Phase 8
  interface PresetMetadata {
    readonly id: string;                              // `family.name@version`; the version is the suffix, no field
    readonly slot: PresetSlot;                        // core's
    readonly kind: PresetKind;
    readonly family: string;                          // the specification's family name
    readonly displayName: string;                     // the specification's preset name
    readonly framing?: PanZoomFraming;                // the pan-zoom slot only
  }
  interface PanZoomFraming { readonly start: Framing; readonly end: Framing }
  /** A share of the base frame (CA7), placed by its anchor: 0 left or top, 0.5 centre, 1 right or bottom. */
  interface Framing { readonly scale: number; readonly anchorX: number; readonly anchorY: number }
  ```

  No parameter schema, thumbnail, or default duration in 2.3 (Q2.17 b): neither preset has
  parameters, preset pickers come later, and a new transition's 1 s is `core`'s
  `DEFAULT_TRANSITION_DURATION` (Phase 6 Q6.7), not the catalog's.
- **CA3 Entries,** in this order: `transition.blend.crossfade@1` (slot `transition`, kind
  `shader`, family `Blends and pixel effects`, name `Crossfade`); `panzoom.zoom-in.center@1` (slot
  `pan-zoom`, kind `transform`, family `Zoom In`, name `Center`, framing `start` scale 1 and `end`
  scale 0.8, both anchored at 0.5, 0.5 [Q2.18]). No other entry.
- **CA4 Lookup.** `PRESET_CATALOG: readonly PresetMetadata[]` in CA3's order;
  `getPreset(id): PresetMetadata | undefined`; `isKnownPreset(id, slot): boolean`, with exactly
  `CompileContext['isKnownPreset']`'s type so `app-state` passes it as it is (an ID known for
  another slot is unknown); `presetsFor(slot): readonly PresetMetadata[]`. Lookup by own key only
  (a `Map`), so `__proto__`, `toString`, `constructor`, the empty string, and any ID not in CA3 are
  unknown. Every entry, framing, and array is deeply frozen, and each call returns the same objects.
- **CA5 IDs.** Each ID is a well-formed preset ID by `core`'s rule (dot-separated lowercase
  kebab-case segments, `@`, a positive version without leading zeros, at most 64 characters); its
  first segment is `transition` for the `transition` slot and `panzoom` for `pan-zoom`; IDs are
  unique.
- **CA6 Versions.** Changing a preset's program or framing means a new ID with the next version,
  and the old entry and program stay; `family` and `displayName` may change without one. A lock
  table in `programs.test.ts` maps each ID to the SHA-256 of the JSON of its program and framing
  (`crypto.subtle`, a global; no `node:` import), so editing or removing a locked preset fails the
  test. The table is written once, in C3 (Q2.18 is answered); the fix for a failure is a new version,
  never an edit of the table.
- **CA7 Resolving Pan & Zoom** (`resolve-pan-zoom.ts`):
  `resolvePanZoom(presetId, picture: { width; height }, canvasAspect: { w; h }, fit: MediaFit):
  { start: Rect; end: Rect } | undefined`, `undefined` for an ID that is not a known `pan-zoom`
  preset. `picture` is the size drawn before fit: upright, then turned by the clip's rotation.
  The **base frame** is `{ x: 0, y: 0, width: 1, height: 1 }` for `fit`; for `fill`, with
  `a = (width / height) / (w / h)`, it is `{ x: (1 − 1 / a) / 2, y: 0, width: 1 / a, height: 1 }`
  when `a > 1`, else `{ x: 0, y: (1 − a) / 2, width: 1, height: a }`, the largest centred rectangle
  of the canvas's proportions. A framing `{ scale: k, anchorX: u, anchorY: v }` gives width
  `base.width × k`, height `base.height × k`, `x = base.x + (base.width − width) × u`, and
  `y = base.y + (base.height − height) × v`. So with `fit` every resolved rectangle has
  `width === height` (the picture's proportions) and with `fill` the canvas's, and the start of
  Zoom In — Center is the frame without Pan & Zoom. Every result passes `setPanZoom`'s check.
  Applying a preset from a UI (Phase 6) calls this function; nothing in 2.3 but the playground does.
- **CA8 Entry point** (`catalog/index.ts`): CA2's types, `PRESET_CATALOG`, `getPreset`,
  `isKnownPreset`, `presetsFor`, and `resolvePanZoom`. The placeholder
  `PRESET_CATALOG_ENTRY_POINT` goes. `engine`'s root exports nothing new.

**Programs** (`src/presets/`)

- **PR1 Map.** `PRESET_PROGRAMS`, deeply frozen, from ID to `PresetProgram`, with exactly the
  catalog's IDs, each of its entry's kind:

  ```ts
  type PresetProgram =
    | { readonly kind: 'shader'; readonly fragment: string }      // a whole GLSL ES 3.00 shader
    | { readonly kind: 'transform'; readonly easing: 'linear' };  // Pan & Zoom: how `from` becomes `to`
  ```

- **PR2 The shader interface of a transition,** documented in `presets/types.ts` as the contract a
  native renderer would also meet. The first line is exactly `#version 300 es`; the shader declares
  `precision highp float;`, `in vec2 v_uv;` (0 to 1 over the output, origin bottom left), and
  `out vec4 out_color;`; it declares no uniform but `sampler2D u_from` (the outgoing picture),
  `sampler2D u_to` (the incoming one), `float u_progress` (0 at the transition's start, towards 1
  at its end), and `vec2 u_resolution` (the output size in pixels); no `#extension`.
- **PR3 Crossfade** [Q2.18]: `out_color = mix(texture(u_from, v_uv), texture(u_to, v_uv),
  u_progress);`, a linear mix of the sRGB values, not equal-power.
- **PR4 Zoom In — Center** [Q2.18]: `{ kind: 'transform', easing: 'linear' }`.

**Backend** (`backend/`)

- **B11 Programs.** `RenderBackend` gains:

  ```ts
  interface BackendProgram { readonly id: number }        // a handle; the backend knows what is behind it
  interface ProgramInput {
    readonly uniform: string;
    readonly image: BackendTarget | BackendTexture;
    readonly filter: 'nearest' | 'linear';
  }
  interface ProgramRun {
    readonly program: BackendProgram;
    readonly destination: TargetRect;
    readonly inputs: readonly ProgramInput[];              // texture units 0, 1, … in this order
    readonly uniforms: Readonly<Record<string, number | readonly [number, number]>>;
  }
  // RenderBackend:
  createProgram(fragment: string): BackendProgram;         // throws ProgramError
  deleteProgram(program: BackendProgram): void;
  runProgram(target: BackendTarget, run: ProgramRun): void;
  // ProgramError extends Error: readonly stage: 'compile' | 'link'; readonly log: string
  ```

- **B12 Vertex shader.** The backend's own GLSL ES 3.00 vertex shader for programs, engine code
  like 2.2's draw program, writes `v_uv` as the position in the unit square, origin bottom left,
  over the destination's viewport.
- **B13 Errors.** A compile or link failure throws `ProgramError` with its stage and the driver's
  info log, after deleting every shader and program it created; a successful link detaches and
  deletes its shaders.
- **B14 Uniforms.** Locations are looked up once, when the program is created. A uniform the
  shader does not declare is skipped without error; a number sets a `float`, a pair a `vec2`; each
  input's sampler is set to its unit. An input that is the target itself, or more than 8 inputs,
  throws before any GL call.
- **B15 Lifetime.** A program belongs to its context: on a loss the backend forgets every program
  handle without deleting it, as it forgets its draw program, and `runProgram` or `deleteProgram`
  with a forgotten handle throws. Creating it again is the engine's job (SH4).
- **B16 State.** `runProgram` leaves blending off and unbinds what it bound, as `draw` does.

**Stage 2.2's gaps** (Q2.16, accepted 2026-12-01)

- **G6 No leak on a throwing upload.** In `createTexture` the new GL texture and a downscale's
  scratch canvas are released on every exit: when `texImage2D` throws, the texture is deleted, the
  scratch canvas shrunk to 0×0, and the same exception rethrown; a reported GL error is handled as
  today. `createTarget` releases its texture and framebuffer when a call between their creation
  and the completeness check throws. Pinned by T17.
- **G9 `fill` edges in the browser** (`sources.spec.ts`). For every `fill` clip of `fill-16x9` and
  `fill-4x3`, and the `fill` clip of `fit-16x9` and `fit-4x3`, and for each colour boundary the
  crop leaves visible (the quadrant split lines, and the ring's inner edge where visible), along
  one row or column through the middle of a single-colour stretch on both sides: (a) the pure
  colours at the spec's margin on each side; (b) the **crossing**, the first pixel walking from
  the near side whose colour is nearer the far colour than the near one (sum of absolute channel
  differences), lies within one output pixel of the formula's position, the first output pixel
  whose centre maps past the boundary's source coordinate through the `fill` crop. The self-test
  gains a `fill` crop moved by 2 output pixels, which must be rejected. The one-pixel allowance is
  the rule: if it fails, **stop and report** rather than widening it.
- G7 and G12 are stage 2.5's (its exit criteria); G10 is Phase 6 stage 6.1's and Phase 9 stage
  9.4's; G8 and G11 are known limits.

**Shader pass** (`passes/shader.ts`, `render/programs.ts`)

- **SH1 Pass.** One `runProgram` over the whole output target with `u_from` and `u_to` (filter
  `nearest`: the inputs have the output's size, so each fragment reads its own pixel exactly),
  `u_progress`, and `u_resolution`. The output target differs from both inputs.
- **SH2 Progress.** `progress(t, start, end) = (t − start) / (end − start)` in double precision,
  limited to `[0, 1]`; `end ≤ start` gives 1. A transition uses its own `start` and `end`; Pan &
  Zoom uses its layer's (TR1).
- **SH3 Program cache** (`render/programs.ts`), one per worker, keyed by preset ID: a program is
  created on first use from `PRESET_PROGRAMS`, and kept for the worker's life (the catalog is small
  and fixed). A `ProgramError` is remembered as a failure, not retried, and reported once (UP3).
- **SH4 Loss.** On a context loss the cache is forgotten without deleting anything, failures
  included, like the kept photo textures (K2), so the first frame after the restoration compiles
  again.

**Pan & Zoom** (`passes/transform.ts`, `passes/fit.ts`; Q2.19 for TR3 and F7 to F9)

- **TR1 Rectangle at `t`.** For a photo layer whose `panZoom.presetId` is known for `pan-zoom`
  with a `transform` program: `p = progress(t, layer.start, layer.end)`, `e = p` for `linear`, and
  each of `x`, `y`, `width`, `height` is `from + (to − from) × e`. The layer's whole interval, its
  overlaps included, so the motion runs through its incoming transition and, from 2.4, its
  outgoing one.
- **TR2 Region.** The rectangle is normalized to the oriented picture (`w × h`, architecture
  §5.1): the region is `{ left: x·w, top: y·h, width: width·w, height: height·h }`, top down like
  `fitPlacement`'s `source`, limited to the picture.
- **TR3 One resample** [Q2.19]. The Pan & Zoom step draws nothing: it hands the region to the fit
  step, which draws that region of the oriented target in its one draw. No target follows the
  motion's size. Stabilization stays a pass-through.
- **TR4 Validity.** `from` and `to` must each pass `setPanZoom`'s check restated (finite,
  `x, y ≥ 0`, `width, height > 0`, `x + width ≤ 1`, `y + height ≤ 1`); otherwise the layer is drawn
  without Pan & Zoom and reported (UP2, reason `invalid`).
- **F7 Region in `fitPlacement`.** It takes an optional region; without one, F1 to F6 are
  unchanged and T11's rows still pass.
- **F8 `fit` with a region.** When the rectangle has `width === height`, the picture's proportions,
  the destination is exactly the one without a region, so the bars do not move during the motion;
  otherwise F2 applies to the region's size, in floating point, so the picture area follows the
  rectangle's proportions and is never stretched. The source is the region.
- **F9 `fill` with a region.** `s = max(W / region.width, H / region.height)`; the visible part is
  `W / s × H / s`, limited to the region and centred in it; the destination is the whole output.
  A region of the canvas's proportions is shown whole, with no bar.

**Transitions in 2.3** (`render/render-frame.ts`)

- **XF1 From the background.** A transition segment whose `outgoing` is `{ kind: 'background' }`
  and whose preset is known for `transition` with a `shader` program: the incoming layer is drawn
  as in a body segment (orientation, Pan & Zoom, fit, the effects and clip-fade pass-throughs)
  into an output-size target A; a second output-size target B is cleared to the project
  background; the shader pass writes into a third, C, at `progress(t, transition.start,
  transition.end)`; the caption pass-through and present follow on C. At `t = transition.start`
  the frame is the background exactly.
- **XF2 Between clips.** A transition segment whose `outgoing` is a clip layer draws its incoming
  layer alone, whatever its preset, until 2.4.
- **XF3 Order.** `afterFit` splits into the steps before the transition (effects, clip fade) and
  after it (caption overlay), as architecture §8.3 orders them.
- **XF4 Release.** A, B, and C come from the pool and are released like every target (R4); over
  100 frames of a first-clip transition the target and program counts stay constant.

**Unknown presets and diagnostics** (`render/`, `protocol/messages.ts`, `worker/`)

- **UP1 Second line of defence.** A plan can come from another catalog (a newer app's, a native
  engine's), so the engine checks each preset with the catalog's `isKnownPreset` and
  `PRESET_PROGRAMS`. A transition preset unknown for `transition`, or whose program failed (SH3),
  gives a hard cut: the incoming layer alone throughout the segment, the first clip's included.
  A Pan & Zoom preset unknown for `pan-zoom` gives no effect: the layer as without it. A known ID in
  the wrong slot is unknown.
- **UP2** `{ code: 'preset-unavailable'; severity: 'warning'; presetId: string; slot: 'transition' |
  'pan-zoom'; reason: 'unknown' | 'invalid' }`, `presetId` cut to its first 64 UTF-16 code units
  (G2's rule), posted once per `presetId` as cut, slot, and reason until the next `plan` message.
  The frame is still `frame-ready`.
- **UP3** `{ code: 'preset-program-failed'; severity: 'error'; presetId: string; stage: 'compile' |
  'link'; detail: string }`, `detail` the info log cut to 512 UTF-16 code units, posted once per
  preset until the context is restored (SH3, SH4); the frame falls back as UP1 and is still
  `frame-ready`.
- **UP4 Parameters.** A reference's `params` are ignored: neither preset has any.
- **UP5 Plain data.** Both diagnostics pass `structuredClone`; no host message changes. R7 grows by
  exactly a segment's `transition` (`preset.id`, `start`, `end`, `outgoing.kind`) and a photo
  layer's `panZoom` (`presetId`, `from`, `to`).

**Playground** (`apps/playground/`)

- **A12 The real catalog.** `fixtures.ts` compiles with `isKnownPreset` from
  `@moviemaker/engine/catalog` and builds every Pan & Zoom rectangle with `resolvePanZoom`, on the
  oriented fixture size (`PICTURE_SIZES`, swapped at rotations 90 and 270), except where A13 gives
  rectangles by hand.
- **A13 Fixtures,** photos only (`landscape` 120×80, `portrait` 81×121):
  - `panzoom-fit-16x9` (black, `fit`): four 2 s clips with Zoom In — Center: `landscape` at
    rotation 0, `portrait` at 0, `landscape` at 90, and a `landscape` clip at 0 with rectangles
    by hand from `{ 0, 0, 1, 1 }` to `{ x: 0.1, y: 0.2, width: 0.5, height: 0.3 }` (F8's other
    branch).
  - `panzoom-fill-4x3` (black, `fill`): the first three clips above, with `fill` rectangles.
  - `transition-crossfade` (white, 16:9, `fit`): clip 1 `landscape`, 3 s, with a 1 s crossfade
    from the background; clip 2 `portrait`, 3 s, with a 1 s crossfade from clip 1 and Zoom In —
    Center, so its motion starts at its layer's start, inside the transition; clip 3 `landscape`,
    2 s.
  - `unknown-presets` (black, 16:9, `fit`), compiled with the real catalog: clip 1 `landscape`,
    2 s, with a 1 s transition `transition.blend.nowhere@1` from the background and Pan & Zoom
    `panzoom.zoom-in.nowhere@1` with Zoom In — Center's rectangles; clip 2 `portrait`, 2 s, with a
    1 s transition whose ID is `panzoom.zoom-in.center@1`, a Pan & Zoom ID in the transition slot.
    The compiler reports three `unknown-preset`.
  - `engine-unknown-presets`: the same project compiled with a context whose `isKnownPreset`
    accepts every ID, standing in for a plan from another catalog: no plan diagnostic about
    presets; the engine posts three `preset-unavailable` with `unknown` and draws what
    `unknown-presets` draws.
- **A14 Page.** The fixture list in `app.tsx` grows; the engine diagnostics list shows
  `preset-unavailable (<reason>)` and `preset-program-failed (<stage>)` as it shows
  `source-unavailable (<reason>)`. No other control.
- **A15 What it shows:** the Pan & Zoom fixtures moving, the first clip of `transition-crossfade`
  fading in from white, and its second clip appearing as a cut at its transition's start (XF2).

**Tests**

- **T17 Fake GL** (`backend/webgl2.test.ts`, a new convention for the test instructions): a local
  recording fake of the WebGL2 calls the backend makes (`makeFakeGl`), returned by a fake canvas's
  `getContext('webgl2')`, with `OffscreenCanvas` stubbed by `vi.stubGlobal` for the downscale. C1:
  G6's cases, with and without a downscale (texture deleted once, scratch canvas 0×0, the same
  exception rethrown), the GL-error path, and `createTarget`'s. C2: compile and link failures
  (stage, log, every shader and program deleted), a success (shaders detached and deleted,
  locations looked up once), `runProgram` (units in order, sampler integers, `float` and `vec2`,
  an undeclared uniform skipped, a feedback input and a ninth input thrown before any call,
  blending off afterwards), handles forgotten after the loss event.
- **T18 Catalog** (`catalog.test.ts`, `resolve-pan-zoom.test.ts`): CA3's two entries in order; a
  walk of every value (strings, finite numbers, booleans, plain objects and arrays only; no
  function, symbol, `undefined`, or class instance), `structuredClone` and a JSON round trip equal
  to the original, deep freezing; CA5 by a restated pattern and by `core`'s `setTransition` and
  `setPanZoom` accepting each ID; CA4's table (each ID in each slot, the prototype keys, `''`, a
  65-character ID); the same objects on every call. `resolvePanZoom` for `landscape`, `portrait`,
  square, 100 000×1, and 1×100 000 pictures on 16:9, 4:3, and 1:1 canvases with both fits: every
  rectangle accepted by `setPanZoom`; `fit` rectangles with `width === height`; `fill` rectangles
  of the canvas's proportions within a relative 1e-12; `start` equal to the base frame and `end`
  the base frame scaled about its centre by CA3's factor; `undefined` for an unknown ID and for the
  crossfade.
- **T19 Programs** (`programs.test.ts`): PR1's keys and kinds equal to the catalog's; PR2 read
  from the source text (first line, precision, `in`, `out`, every `uniform` in the allowed set, no
  `#extension`); the plain-data walk; CA6's lock table.
- **T20 Geometry** (`transform.test.ts`, additions to `fit.test.ts`): TR1 at `p` 0, ½, and 1,
  before the layer and after it, `end ≤ start`, and a layer that starts before its segment; TR2 at
  odd sizes; F7 (T11's rows unchanged); F8 for regions of widths 1, 0.8, 0.5, and 0.123 over
  T11's sizes (destination identical to the one without a region) and for a non-proportional
  region (aspect within one pixel, inside the output); F9 (a canvas-proportioned region shown
  whole; any other region cropped centred inside it); the matrices map the destination's corners
  to the region's.
- **T21 Shader pass and cache** (`shader.test.ts`, `programs.test.ts` under `render/`, fake
  backend): SH1's call and uniforms; an output equal to an input throws; SH2's table; SH3 one
  creation over 100 frames and a failure remembered and reported once; SH4 forgotten on a loss
  with no `deleteProgram`, created again after the restoration.
- **T22 Frame** (`render-frame.test.ts`): XF1's call order at `t` = the transition's start, middle,
  and `end − 1`; XF2 without `runProgram`; XF4's constant counts; each UP1 fallback, and TR4's
  invalid rectangles (NaN, negative, `x + width` beyond 1), making the same backend calls as the
  plan without that preset; the fit draw of a Pan & Zoom layer at `p` 0 and ½; UP4; a plan whose
  objects carry only R7's fields renders the same.
- **T23 Worker and protocol** (`engine-worker.test.ts`, `parse.test.ts`): UP2 once per key until
  the next plan, cut to 64 for IDs of 65 and 10 000 units; UP3 once until restoration, `detail`
  cut to 512; both in the `structuredClone` table; the program cache forgotten on a loss and
  recreated after the restoration (the fake backend counts `createProgram`), `context-restored`
  before `frame-ready`.
- **T24 Fixtures** (`fixtures.test.ts`): A13's fixtures validate and compile to the expected layer
  kinds, transitions present or absent per segment, `panZoom` rectangles equal to
  `resolvePanZoom`'s (or A13's by hand), and diagnostic codes.
- **T25 Browser check** (`tests/golden/presets.spec.ts`; the oracle restates the fixture picture,
  F2, `fill`, TR1, CA7, and PR3 and imports no playground or engine code, like `sources.spec.ts`):
  - `panzoom-fit-16x9`, each clip at its start, middle, and last microsecond: the bars exactly
    where F2 puts them without Pan & Zoom (exact probes either side, as 2.2), at F8's rectangle
    for the clip by hand; quadrant colours and ring where the zoomed mapping puts them (the
    margin rule with `scale` = destination width / region width); at the middle, G9's crossing
    probes on the quadrant split.
  - `panzoom-fill-4x3`, the same times: no pixel within 8 of the background on the border rows and
    columns or on the grid, and the crossing probes.
  - `transition-crossfade`: at 0 every pixel white; at 250 000, 500 000, and 999 999 µs each
    sample `round(255 + (c − 255) × p)` per channel within 2, bars white throughout, alpha 255;
    at 1 000 000 clip 1 alone; over clip 2's transition, at its start, middle, and last
    microsecond, clip 2 alone with its Pan & Zoom at its own layer's progress.
  - `unknown-presets` and `engine-unknown-presets`: byte-equal captures at each clip's start,
    middle, and end (clip 1 at 0 and 500 000 shows the picture, not the background), and the plan
    and engine diagnostic lists of A13.
  - Context loss on `transition-crossfade` at 500 000: capture, simulate a loss, wait for
    `context-restored`, capture again: the same bytes.
  - The oracle rejects a real capture checked against Pan & Zoom reversed (`from` and `to`
    swapped), Pan & Zoom ignored, `fill` with bars, the crossfade reversed, the crossfade eased
    (`p²`), and a `fill` crop moved by 2 pixels.

**Gate and review.** The Coder is the sole implementer and owns the gate (C7): once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output; then `presets.spec.ts` and
`sources.spec.ts` once headed on this machine's Intel GPU, reporting both renderer strings; then
the commit (not pushed). The Reviewer, in a fresh clone of that commit: `pnpm install
--frozen-lockfile` and the six commands; each rule against the code and the test that pins it;
G12 by `git --no-pager diff 18b964c -- packages/engine apps/playground` showing no added comment
with a plan tag; and these mutations, each expected to fail a test: G6's release removed;
`createTarget`'s release removed; a failed program's shaders kept; an undeclared uniform throwing;
the feedback check removed; program handles kept after a loss; `from` and `to` swapped; Pan & Zoom
progress over the segment instead of the layer; easing `p²`; the region's y measured from the
bottom; F8 always using the region's size (may prove equivalent; say so); F9's crop anchored top
left; CA7's `fill` base with `a` inverted; a framing anchored at 0; `mix` with `u_from` and `u_to`
swapped; `u_progress` not set; `isKnownPreset` ignoring the slot; lookup through a plain object;
the 64-unit cut removed; diagnostics not reset by a new plan; the program cache kept across a loss;
a failed program retried every frame; an unknown first-clip transition still composited; an
unknown Pan & Zoom still applied; TR4 skipped; one character of the crossfade's GLSL changed (the
lock); in `fit.ts`, the `fill` crop moved by one source pixel (G9 must catch it in the browser).
Attacks: a 10 000-character preset ID; rectangles with NaN, −0, and `x + width` of 1.0000001; a
transition with `end = start`; the crossfade as a Pan & Zoom; `params` on the crossfade.

**Documents.**

- *Now:* this plan; Q2.16 resolved and carried into 2.3 (G6, G9), 2.5 (G7, G12), and Phase 6
  stage 6.1 and Phase 9 stage 9.4 (G10); Q2.17 to Q2.19 opened; 2.4's outcome notes XF1.
  *2026-12-02:* Q2.17 to Q2.19 resolved, and architecture §4 (the catalog entry point's exports;
  programs not exported), §8.3 (Pan & Zoom drawn in the fit step's draw, no pass of its own), and
  §8.4 (metadata and program keyed by the same ID; `transform` applied by its step's draw)
  describe the answers now, so the Coder reads one contract.
- *P2, after the code lands, from what landed:* architecture §4 and §8.3 and §8.4 checked against
  the code (names, exports, the region in the fit draw), §8.1 and §8.2 (program support in the
  backend, the program cache and its recovery after a loss, `preset-unavailable` and
  `preset-program-failed`), §8.3 (the transition step's place, the first clip's composite), and
  §8.4 (the shader interface of PR2, the kinds in use); the test instructions'
  *Engine tests* (the fake GL context, which ends 2.2's "reached only through `startEngineWorker`"
  rule; the lock table) and *Browser checks* (crossing probes, the shared `oracle.ts`, the
  presets spec); the architecture-docs instructions' status callout; AGENTS.md *Current phase*
  and *Definition of done* step 4 (the new spec); then the exit criteria checked on disk. No ADR:
  the answers to Q2.17 to Q2.19 keep ADR-0007 (checked 2026-12-02); the glossary's *Preset*
  already covers the catalog.

#### Result (2026-12-02)

**What landed** in `e9b70f6` (C1), `c61f138` (C2), `1a45f60` (C3), `02f340f` (C4), `b0bd3cb`
(C5), and `53d6095` (C6, the commit C7's gate ran on); the plan's documents are `ad0db11`. The
files of *Files* above, plus one the plan did not list: `apps/playground/tests/golden/browser.ts`,
the capture, view check, and `fill` crossing probes that `sources.spec.ts` and `presets.spec.ts`
share, beside `oracle.ts`. Differences from the plan and details it left open, none of them a rule
broken:

- `@moviemaker/engine/catalog` exports `PRESET_CATALOG`, `getPreset`, `isKnownPreset`,
  `presetsFor`, `resolvePanZoom`, and the types `PresetKind`, `PresetMetadata`, `PanZoomFraming`,
  and `Framing` (CA8). Its public types use `PresetSlot`, `Rect`, and `MediaFit` from `core`
  without re-exporting them (Q2.20). `engine`'s root exports nothing new.
- `PRESET_PROGRAMS` (`presets/programs.ts`) is a frozen plain object looked up with
  `Object.hasOwn`, not a `Map`, so `toString` and `__proto__` find nothing. The crossfade's shader
  declares `u_from`, `u_to`, and `u_progress`; `u_resolution`, which the shader pass sets, is
  skipped as undeclared (B14).
- The backend looks uniform locations up once, at creation, by listing the program's active
  uniforms (`ACTIVE_UNIFORMS`, `getActiveUniform`). `ProgramError` is exported from
  `backend/index.ts` with `BackendProgram`, `ProgramInput`, and `ProgramRun`.
- The program cache (`render/programs.ts`) is a field of `RenderTarget`, made by
  `createRenderTarget(backend, width, height, onProgramFailed)`; the worker forgets it in its loss
  handling, with the pool and the kept photo textures (SH4).
- `renderFrame`'s options gain `onPresetUnavailable`, called for each unavailable preset in every
  frame; the worker keeps the once-per-plan rule (UP2). A transition between two clips whose
  preset is unknown is reported too, and drawn as the cut a known one is until 2.4 (XF2, UP1).
- `fitPlacement` counts a region as having the picture's proportions within a relative 1e-9
  (F8), so `resolvePanZoom`'s rounding does not move the bars.
- C6's first run of `presets.spec.ts` failed twice. The Coder found both in the oracle, not the
  renderer: a `fit` probe on the zoomed picture's edge blended with a different colour just
  beyond the edge, as linear filtering should. Its fix probes an edge only on a line where the
  picture is one colour for the margin beyond it, so an edge with no such line gets no probe.

**Gate.** The Coder ran C7 on `53d6095`: `pnpm install`, `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm build` exit 0, the worker still its own chunk; `pnpm test` 55
files, 4 316 tests; `pnpm test:golden` 19 passed in headless Chromium (on disk: 3 in
`engine-worker.spec.ts`, 10 in `sources.spec.ts`, 6 in `presets.spec.ts`). The Reviewer re-ran the
full gate in a **fresh clone of `53d6095`**: every command exit 0, the same counts. The Planner ran
no command.

**Renderer strings**, as reported: headless, SwiftShader (ANGLE Vulkan 1.3.0); headed on this
machine's hardware GPU, `ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`. All 19 specs pass on
both.

**Review.** No violation of the specification. One hard violation of the standards: comments
that 2.3 added carry plan tags (such as `B11:` and `B13:` in `backend/backend.ts`), against
*Comments (G12)* above. Of 24 mutations (the Reviewer's 12, the Coder's 9, and 3 more), the
engine's unit tests killed all but two: the crossfade's direction reversed in `renderFrame`, which
`presets.spec.ts`'s crossfade samples cover but no unit test did; and the transition's progress
measured over its segment instead of its own interval, which cannot change any output today
(G14). Four judgement calls are recorded below as known gaps.

**Remediation** in `6c3ce69`: the plan tags are gone from the comments 2.3 added, in
`packages/engine` and `apps/playground/tests/golden` (none left on disk, checked by the Planner);
`render-frame.test.ts` pins the crossfade's direction (`toBe` on the program's inputs), so that
mutation is killed now; and `checkView` (`browser.ts`) counts the `fit` edge probes it makes, which
both pixel specs assert to be at least `MIN_FIT_EDGES` (2) where a probeable edge must exist, so a
frame whose edges all lose their probe fails instead of passing unprobed. The Coder's gate on
`6c3ce69`, as reported: `pnpm test:golden` 19 passed.

**Exit criteria**, checked on disk by the Planner on 2026-12-02 by reading the code and tests at
`53d6095`; the runs are the Coder's and the Reviewer's.

1. *Preset definitions contain no JavaScript; shaders are GLSL ES 3.00.* `PRESET_CATALOG`
   (`catalog/catalog.ts`) holds strings and numbers only, and `PRESET_PROGRAMS` a shader source
   string and `{ kind: 'transform', easing: 'linear' }`; the crossfade's first line is
   `#version 300 es`, with no `#extension`. Pinned by `catalog.test.ts` (the plain-data walk,
   `structuredClone` and JSON round trips, deep freezing) and `presets/programs.test.ts` (PR2 read
   from the source text, the plain-data walk, CA6's SHA-256 lock table). Holds.
2. *Pan & Zoom with `fit` keeps the picture's proportions and bars; with `fill` it fills the
   canvas.* `resolvePanZoom` scales `fit` rectangles from the whole picture and `fill` rectangles
   from the largest centred rectangle of the canvas's proportions (CA7); `fitPlacement` keeps the
   unzoomed destination for a region of the picture's proportions (F8) and covers the output for
   `fill` (F9). Pinned by `resolve-pan-zoom.test.ts`, `transform.test.ts`, and `fit.test.ts`; in
   the browser, `panzoom-fit-16x9` checks the bars and picture at each clip's start, middle, and
   last microsecond, including the hand-made rectangle of other proportions (F8's other branch),
   and `panzoom-fill-4x3` finds no pixel within 8 of the background. Holds; G15 qualifies it.
3. *An unknown ID renders a hard cut or no effect and reports a diagnostic.* The compiler leaves
   it out with `unknown-preset` (Phase 1); the engine checks each reference against its own
   catalog, by slot, and its programs (`render/render-frame.ts`, `passes/transform.ts`): an
   unknown transition draws the incoming layer alone, an unknown or invalid Pan & Zoom draws the
   layer without it, each reported as `preset-unavailable`, and a failed program falls back the
   same way with `preset-program-failed`. Pinned by `render-frame.test.ts`,
   `engine-worker.test.ts`, and `parse.test.ts`; in the browser, `unknown-presets` and
   `engine-unknown-presets` draw byte-equal frames, the first with three `unknown-preset` and the
   second with three `preset-unavailable (unknown)`. Holds.
4. *The first clip's crossfade from the project background matches computed pixels at its start,
   middle, and end; G6 and G9 hold.* `transition-crossfade` is white at 0 in every pixel and
   within 2 of `round(255 + (c − 255) × p)` at 250 000, 500 000, and 999 999 µs, and after a
   simulated context loss at 500 000 draws the same bytes. G6: `createTexture` and `createTarget`
   (`backend/webgl2.ts`) release what they made on every throw, pinned by `webgl2.test.ts`'s
   `createTexture` and `createTarget` cases. G9: `fillEdgeCheck` (`tests/golden/browser.ts`) probes
   the crossing of every boundary the crop leaves visible, at least `MIN_FILL_EDGES` (4) per `fill`
   clip in `sources.spec.ts`, and its self-test rejects a crop moved 2 pixels either way. Holds.

**Known gaps.** The Reviewer's judgement calls, not fixed. Each carries the Planner's proposal;
the user decides (Q2.21). Numbering continues stage 2.2's.

- **G13 A context loss during a compile reads as a failed program.** If the context is lost
  while `createProgram` compiles, the driver reports the compile as failed with no log, so the
  cache remembers `ProgramError('compile', '')` and the worker posts a false
  `preset-program-failed` with an empty `detail`. The loss handling then forgets the cache, so
  the program compiles again after the restoration; no test covers the case. *Proposal:* stage
  2.4, whose shader pass is the next change to the program path, checks for a lost context before
  treating a compile or link failure as a `ProgramError`, with a fake-GL case.
- **G14 No test separates a transition's interval from its segment's.** The compiler makes the
  two equal in every plan, so measuring the transition's progress over the segment cannot change
  any output, and the mutation survives. The plan type keeps them apart (`TransitionLayer.start`
  and `end`, "the whole transition, for its progress"). *Proposal:* stage 2.4's frame tests add a
  hand-made plan whose transition segment is shorter than its transition.
- **G15 `fill`'s base frame cannot be seen in pixels yet.** For a centred zoom, `resolvePanZoom`
  ignoring `fill` (using the whole picture as its base) gives the same pixels, because the fit
  step's `fill` crop centres the canvas's proportions inside the region anyway; only
  `resolve-pan-zoom.test.ts` catches it. *Proposal:* accept as a known limit while Zoom In —
  Center is the only Pan & Zoom preset; the first off-centre Pan & Zoom preset (Phase 8) gets a
  `fill` golden frame.
- **G16 Program compile and uniform listing ran on two drivers only.** `getActiveUniform` and
  compiling the crossfade were exercised on SwiftShader and one Intel GPU (Direct3D11).
  *Proposal:* stage 2.5's run on the second GPU of Q2.11 runs `presets.spec.ts` too and records
  the result; if that GPU is not the Phase 7 phone, Phase 9 stage 9.5's device testing covers the
  phone's driver.

### 2.4 Transition compositing

- **Outcome:** transition segments render the outgoing and incoming layers into separate
  framebuffers and composite them with the transition's progress. The first clip's transition
  composites over the project background. *(Note 2026-12-01: stage 2.3 composites the first
  clip's transition (its rule XF1), because it needs no outgoing layer; 2.4 replaces 2.3's
  interim rule that a transition between two clips draws its incoming layer alone (XF2), and its
  golden frames still cover the first clip's transition.)* *(Added 2026-12-02 with the plan: the
  `core` types of the catalog's public shape are re-exported from `@moviemaker/engine/catalog`
  (Q2.20, CA9), and stage 2.3's gaps G13 and G14 are closed here (Q2.21).)*
- **Owner:** Coder.
- **Depends on:** 2.3; Q2.20 and Q2.21, answered 2026-12-02.
- **Exit criteria:**
  - The outgoing clip keeps moving during the overlap (its Pan & Zoom advances), checked by golden
    frames at the start, middle, and end of a transition.
  - The same plan and time render the same pixels twice in a row.
  - *(Note 2026-12-02: Q2.15's decision applies here as it did to stage 2.2: "golden frames" in
    this stage are browser checks of captured pixels against the specs' independent oracle (T31);
    their reference PNGs come with stage 2.5.)*
  - *(Added 2026-12-02 with the plan, Q2.20 and Q2.21:)* CA9, G13, and G14 hold as the rules
    below state, each pinned by its test.

#### Plan (2026-12-02, ready for the Coder)

**What is decided where.** [Doc] marks what a document or a user answer fixes, [Rec] a
recommendation of this plan. Nothing is stored in a project file, the edit plan does not change,
no preset is added and no preset's look changes: `packages/core` is untouched.

- [Doc] What a transition segment carries (`packages/core/src/edit-plan/types.ts`, architecture
  §7): `layer`, the **incoming** clip layer; `transition.preset`; `transition.start` and `end`,
  "the whole transition, for its progress"; and `transition.outgoing`, the preceding clip's layer
  "with its own timing", or `{ kind: 'background' }` for the first clip. Every clip layer has "the
  clip's whole interval, both overlaps included" (`LayerBase.end`), so the outgoing layer's
  interval runs to the end of the transition.
- [Doc] The outgoing side keeps moving. Specification §5.1: "The outgoing clip keeps playing during
  the overlap. A video keeps moving and plays its whole trimmed range, and a photo or text clip
  keeps its Pan & Zoom motion, effects, and text presets, so nothing freezes." Architecture §7:
  "the layer keeps its normal timing … Video keeps playing its trimmed range, and Pan & Zoom,
  effects, and text presets keep running". Architecture §8.3: "The motion runs over the layer's
  whole interval, its transitions included." The plan and the documents leave nothing about the
  outgoing layer's progress open, and they agree with each other.
- [Doc] Architecture §8.3: "The transition step takes the outgoing and incoming layers, each drawn
  through the steps above into a target of the output size, and runs the transition's shader into
  a third, with the transition's progress over its whole interval. … A transition preset the
  engine does not know, or whose program failed, is a hard cut: the incoming layer alone." The
  compiler's own fallback for an unknown preset is the same cut: the segment keeps its timing and
  loses its transition (Phase 1 stage 1.4, V5), so the incoming clip shows from the transition's
  start.
- [Doc] The crossfade is `mix(u_from, u_to, u_progress)` on sRGB values (Q2.18, PR3); `u_from` is
  the outgoing picture and `u_to` the incoming one (PR2, architecture §8.4).
- [Doc] Q2.20 and Q2.21 (2026-12-02, as recommended): CA9, G13, and G14 below; G15 is a known
  limit until Phase 8 stage 8.6; G16 is stage 2.5's second-GPU run.
- [Doc] Q2.15 (2026-12-01): the "golden frames" of the exit criteria are computed-pixel checks;
  reference PNGs are stage 2.5's.
- [Rec] Everything else. Principle: **2.4 draws the outgoing clip layer exactly as a body segment
  would draw it at the same `t`, into the target 2.3 clears to the background, and changes nothing
  else in the frame.**

**What 2.4 renders and the playground shows.** A transition segment between two clips crossfades
from the outgoing clip, still moving, into the incoming one, each with its own Pan & Zoom, video
frame, rotation, and fit. The first clip's crossfade from the background is unchanged (XF1). An
unknown or failed transition preset still gives the hard cut of UP1. Where 2.3 showed a cut at the
start of `transition-crossfade`'s second transition, the playground now shows the crossfade.

**What remains of the first clip's transition.** Nothing to build: 2.3's XF1 already composites
it over the project background, and the 2.3 tests (`render-frame.test.ts`'s first-clip cases,
`presets.spec.ts`'s `transition-crossfade` checks at 0, 250 000, 500 000, and 999 999 µs and its
context loss) stay as they are and must still pass. 2.4 only routes it through the same program
selection as a transition between clips (XF5), so the background side is the one difference
between the two paths.

**Sub-steps.** One Coder, in order, each a session of its own that ends with its checks and a
local commit (not pushed), so a later session starts from a clean tree. The full gate runs once,
in C6. Each session's report lists the rules it implemented, the tests that pin each, and the
commands it ran with their output; a session that cannot finish stops at a commit that passes its
checks and says which rules are left.

| Sub-step | Owner | Outcome | Ends with | Depends on |
|---|---|---|---|---|
| C1 Catalog types | Coder | CA9 with T26 | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm exec vitest run --project engine`; commit | — |
| C2 Loss during a compile | Coder | G13 with T27 | the same; commit | C1 |
| C3 Frame | Coder | XF5 to XF9, OL1 to OL3, UP6, G14, with T28 | the same; commit | C2 |
| C4 Fixtures | Coder | A16 to A18 with T29 | the same plus `pnpm exec vitest run --project playground`; commit | C3 |
| C5 Browser spec | Coder | T30 and T31 | the same plus `pnpm test:golden`; commit | C4 |
| C6 Gate | Coder | the gate once (*Gate and review*), the headed run, a final commit if anything changed | the commit's hash in the report | C5 |
| R Review | Reviewer | *Gate and review*, in a fresh clone of C6's commit | report | C6 |
| P2 Documents | Planner | *Documents* below; exit criteria checked on disk | — | R |

**Files.** Unit tests colocated, one per module (test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `packages/engine/src/catalog/index.ts` (modify), `catalog/index.test.ts` (new) | C1 | CA9, T26 |
| `packages/engine/src/render/programs.ts`, `programs.test.ts` (modify) | C2 | G13 (a), T27 |
| `packages/engine/src/worker/engine-worker.ts`, `engine-worker.test.ts` (modify) | C2 | G13 (b), T27 |
| `packages/engine/src/render/render-frame.ts`, `render-frame.test.ts` (modify) | C3 | XF5 to XF9, OL1 to OL3, UP6, G14, T28 |
| `apps/playground/src/fixtures.ts`, `fixtures.test.ts` (modify) | C4 | A16, A17, T29 |
| `apps/playground/tests/golden/transitions.spec.ts` (new); `oracle.ts`, `browser.ts`, `presets.spec.ts` (modify) | C5 | T30, T31; the helpers both specs need move out of `presets.spec.ts` |
| `packages/engine/src/source/source-textures.ts`, `source-textures.test.ts` (modify; row added 2026-12-02, after the fact) | C3 (`cb23cc1`) | OL1's `out − 1` from the layer's end on; Q2.22 |

Shared hotspots, each edited by one sub-step only: `render/render-frame.ts` and its test (C3),
`render/programs.ts` (C2), `catalog/index.ts` (C1), `tests/golden/oracle.ts` and `browser.ts`
(C5). **Unchanged on purpose:** everything in `packages/core`; `eslint.config.js` and `tools/lint/`
(CA9 needs no lint change); `passes/`, `presets/`, `backend/`, `source/`, `protocol/`, and
`catalog/` other than `index.ts` (the shader pass, the programs, the backend's program support,
the frame source rules, and the messages already do what 2.4 needs; if one of them must change,
**stop and report** which rule needs it); `packages/engine/src/index.ts`; every `package.json`,
`pnpm-lock.yaml`, `pnpm-workspace.yaml`, `vitest.config.ts`, every tsconfig,
`.github/workflows/ci.yml`, `playwright.config.ts`, and `--pass-with-no-tests` (2.5 removes it);
the playground's `app.tsx` (its fixture list comes from `FIXTURE_NAMES`), `engine.worker.ts`,
`engine-view.tsx`, `fixture-source.ts`, and `fixture-patterns.ts`. No dependency is added: if any
of these lists must change, or a package seems needed, **stop and report**. *(Note 2026-12-02:
`cb23cc1` changed `source/source-textures.ts` and its test for OL1. The Coder reported OL1 unmet
and the Orchestrator directed the fix; the user has not approved the change to this list, which is
Q2.22.)* *(Ratified 2026-12-02 by the user, Q2.22: keeping `source/` unchanged was wrong, because
OL1 needed the end limit there and `core` does not give it; the row above records the change.)*

**Comments (G12).** A new or changed comment states the rule it enforces, not its tag: no `XF5`,
`OL1`, `G13`, or other tag of this document, alone or as a prefix, in any line 2.4 adds or changes.
Untouched comments keep their tags until stage 2.5 rewrites them.

**Catalog types** (Q2.20)

- **CA9 `core` types through the catalog entry point.** `catalog/index.ts` re-exports, as types
  only, every `core` type that appears in the entry point's public types and signatures: today
  `PresetSlot` (`PresetMetadata.slot`, `isKnownPreset`, `presetsFor`), `Rect` (`resolvePanZoom`'s
  result), and `MediaFit` (its `fit` argument), the three that `catalog/` imports from `core`
  (checked 2026-12-02 by a search of its imports). The line is an `export type { … } from
  '@moviemaker/core'`, so no `core` value reaches the UI bundle; the entry point's runtime exports
  stay `PRESET_CATALOG`, `getPreset`, `isKnownPreset`, `presetsFor`, and `resolvePanZoom`.
  `engine`'s root exports nothing new. A later `core` type in the catalog's public shape is added
  to the same line in the change that exposes it.
- **No lint change.** `moviemaker/package-boundary` checks an `export … from` like an import, and
  `@moviemaker/core` is in `engine`'s allowlist (`eslint.config.js`, `allowedImports.engine`); the
  `engine` row of `entryIsolation` forbids `src/catalog/` only `engine`'s other `src/` files and
  `@moviemaker/engine`, and `catalog/` already imports `core`'s types. The `lint-rules` suite lints
  every existing package file, so it lints the new line too. If lint rejects it, **stop and
  report**; do not edit `eslint.config.js` or `tools/lint/`.

**Stage 2.3's gaps** (Q2.21)

- **G13 A loss during a compile is a loss, not a failed program.** (a) The program cache
  (`render/programs.ts`) checks `backend.isContextLost()` when `createProgram` throws a
  `ProgramError`: if the context is lost it remembers nothing, reports nothing, and rethrows the
  error; otherwise it behaves as SH3 says (remembered, reported once, not retried). Its backend
  parameter gains `isContextLost`. (b) The worker answers a render whose `renderFrame` throws while
  `backend.isContextLost()` is true with its loss handling (K2: pool, kept textures, and program
  cache forgotten; one `context-lost`) and `frame-skipped` with reason `context-lost`, not
  `render-failed`; a throw while the context is not lost is still `render-failed`. After the
  restoration the program is compiled again, and a genuine failure then is reported once, with
  its log. [Rec] (b) goes beyond the gap's wording, because with (a) alone the rethrown error
  would read as `render-failed`, a false report of the same kind; it also covers the engine's own
  draw program and a target whose framebuffer check fails on a lost context, which read as
  `render-failed` today. No message changes: `context-lost` and the skip reason exist.
- **G14 A transition's progress is its own, not its segment's.** T28 includes a hand-made plan
  whose transition segment is shorter than its transition and starts after it, so the segment's,
  the transition's, and each layer's intervals give different numbers at the same `t`:
  outgoing photo layer with Pan & Zoom `[0, 1 000 000)`, transition `[200 000, 1 000 000)`,
  segment `[400 000, 600 000)`, incoming photo layer with Pan & Zoom `[200 000, 2 000 000)`. At
  `t = 400 000`, `u_progress` is 0.25 (not 0), the outgoing region is at layer progress 0.4, and
  the incoming region at 1/9; at 500 000 and 599 999 the same rules hold.
- G15 is a known limit until the first off-centre Pan & Zoom preset (Phase 8 stage 8.6); G16 is
  stage 2.5's (its exit criteria).

**The frame** (`render/render-frame.ts`)

- **XF5 Segment kinds** (supersedes XF2). For the segment at `t` (R1):
  - *Body segment:* as in 2.3, the layer drawn into the output, then `beforeTransition` and
    `afterTransition`.
  - *Transition whose preset is unavailable* (UP6): the same as a body segment, the incoming layer
    alone.
  - *Transition from the background* (XF1, unchanged): incoming layer into A, B cleared to the
    project background, the shader pass into C.
  - *Transition between two clips:* the incoming layer drawn into A as a body segment draws it,
    then the outgoing layer drawn into B by the same function at the same `t`, each through
    `beforeTransition` (effects, clip fade; pass-throughs today), then the shader pass into C,
    then `afterTransition` (caption overlay) and the capture and present on C. The outgoing side
    may be a photo, video, text, or missing layer (OL3).
  - A transition's program is available when its preset is known for `transition` with a `shader`
    program (as `isShaderTransition` checks today) and `target.programs.get(id)` returns one; the
    program is fetched after the sources are loaded, so no program is compiled and no target taken
    while the frame awaits (2.2's principle).
- **XF6 Targets.** A, B, and C have the output's size, come from the pool, and are pairwise
  distinct; each drawn source layer adds one target of its oriented size (2.2's orientation step),
  so a frame holds at most five targets (two in a body segment). Nothing else is acquired. Over
  100 consecutive frames of one transition between clips, the pool's count and the backend's
  target creations stay at the first frame's; `handedOut` is 0 after every frame.
- **XF7 Pass.** The shader pass (SH1, unchanged) is the frame's last draw before the caption
  pass-through: one `runProgram` over the whole of C, inputs `u_from` = B (outgoing) and `u_to` =
  A (incoming), both `nearest`, `u_progress = progress(t, transition.start, transition.end)`
  (SH2), `u_resolution` the output size. Nothing draws into A or B after the pass starts or into
  C before it.
- **XF8 Release on every path.** Every target the frame acquired is released, `loaded.release()`
  (the frame's video textures) and `pool.endFrame()` run exactly once, whether the frame returns
  or throws after its sources are loaded: while drawing either layer, in the pass, in the readback,
  or in the present. A frame whose load reports a loss acquires nothing.
- **XF9 Determinism.** Every pixel a step reads was written earlier in the same frame: the
  orientation draw covers its whole target with blending off, each layer's target is cleared
  before its fit draw (or only cleared, for a missing, text, or unavailable layer), and the pass
  covers the whole of C. Nothing carries from one frame to the next but the kept photo textures and
  the compiled programs, which depend only on the plan and the catalog. So the same plan, `t`,
  output size, and GPU give the same bytes twice in a row, and again after another time was
  rendered in between.

**The outgoing layer**

- **OL1 Its own timing.** The outgoing layer is drawn from its own fields at the frame's `t`, as
  in a body segment: Pan & Zoom at `progress(t, outgoing.start, outgoing.end)` (TR1), so its
  motion continues through the overlap and reaches its end rectangle at the transition's end; a
  video at `toSourceTime(outgoing.mapping, outgoing.start, t)` (2.2's request rule); its own
  rotation, source rotation, and fit. Nothing about the outgoing side
  is computed from the segment's or the transition's interval, or held at the transition's start.
  A plan from elsewhere whose outgoing layer ended before `t` draws it at its last state (progress
  limited to 1, source time `out − 1`), without error. *(Corrected 2026-12-02, after the code
  landed: the plan said `core` limits the source time to `out − 1`. It does not: `toSourceTime`
  throws `outside-clip` before the clip's start and at or after its end, and its `out − 1` limit
  only bounds the rounded result inside the clip. The engine's request rule gives `out − 1` from
  the layer's end on (`sourceTimeAt`, `source/source-textures.ts`, `cb23cc1`), a change to
  `source/` that *Files* kept unchanged: Q2.22.)*
- **OL2 Sources of both layers.** One `sources.load(layers, t)` per frame, with the incoming source
  layer then the outgoing one (each only if it is a photo or a video), so both requests are made
  before either is awaited and before any upload (S7), every frame is closed exactly once (S3),
  and a loss while waiting gives `context-lost`. Two layers with the same photo (fingerprint,
  variant, source) make one request and share the kept texture; two video layers of the same asset
  make two requests, each with its own source time, and get two one-frame textures. When the preset
  is unavailable by the catalog check, the outgoing layer is not requested; when only its program
  failed, the outgoing frame is requested (the failure is known only after the load) and released
  unused.
- **OL3 Missing or unavailable on either side.** A missing layer, a source that is unavailable
  (S8), or a text layer, on either side, is drawn as a body segment draws it, into its own target:
  the project background, or the text layer's background colour; the pass runs as usual. So a
  missing outgoing layer makes the same backend calls as the background side of XF1.
  `source-unavailable` is reported as before, once per asset and reason until the next plan.

**Unknown presets** (`render/render-frame.ts`)

- **UP6 The fallback between clips** (UP1 unchanged). A transition preset unknown for
  `transition`, without a `shader` program, or whose program failed gives the incoming layer alone
  throughout its segment, for either kind of outgoing side: a hard cut at the transition's start,
  where the compiler's own fallback puts it (V5). `preset-unavailable` and `preset-program-failed`
  are unchanged (UP2, UP3), and `engine-unknown-presets` still draws the bytes `unknown-presets`
  draws.

**Playground** (`apps/playground/src/fixtures.ts`)

- **A16 Fixtures,** compiled with the real catalog, Pan & Zoom rectangles from `resolvePanZoom` on
  the oriented fixture size (A12):
  - `transition-panzoom` (black, 16:9, `fit`): clip 1 `landscape`, 2 s, Zoom In — Center; clip 2
    `portrait`, 3 s, Zoom In — Center, a 1 s crossfade from clip 1; clip 3 `landscape` at rotation
    90 with `fill`, 2 s, Zoom In — Center with `fill` rectangles, a 1 s crossfade from clip 2.
    Layers `[0, 2 000 000)`, `[1 000 000, 4 000 000)`, `[3 000 000, 5 000 000)`; transitions
    `[1 000 000, 2 000 000)` (the outgoing clip's Pan & Zoom from progress 0.5 to 1) and
    `[3 000 000, 4 000 000)` (from 2/3 to 1, into a `fill` clip).
  - `transition-video` (black, 16:9): clip 1 the fixture video, `in` 20 000, 2 s; clip 2 the same
    asset, `in` 4 020 000, 2 s, a 0.5 s crossfade from clip 1; clip 3 `landscape`, 2 s, a 0.5 s
    crossfade from clip 2. Transitions `[1 500 000, 2 000 000)` (video to video, one asset at two
    source times) and `[3 000 000, 3 500 000)` (video to photo). 0.5 s, because the fixture video
    clip lasts 2 s and clip 2 needs its two transitions plus the 0.1 s margin; the video clip
    helper gains an optional incoming transition.
  - No change to the other fixtures.
- **A17 `transition-crossfade`** is unchanged as data; its second transition
  (`[2 000 000, 3 000 000)`, clip 1 without Pan & Zoom into clip 2 with it, on white) is now drawn
  as a crossfade. `fixtures.test.ts`'s description of it ("a cut to clip 2") is reworded; its
  expected segments do not change.
- **A18 What it shows:** both new fixtures in the fixture list (from `FIXTURE_NAMES`), each
  transition fading from the moving outgoing clip into the incoming one. No other page change.

**Tests**

- **T26 Catalog types** (`catalog/index.test.ts`, importing the entry point as `./index`, as the
  test instructions require): `expectTypeOf` shows each of `PresetSlot`, `Rect`, and `MediaFit`
  from `./index` equal to `@moviemaker/core`'s; the module's runtime keys are exactly the five
  names of CA9.
- **T27 Loss during a compile** (`render/programs.test.ts`, `worker/engine-worker.test.ts`, fake
  backend): a `ProgramError('compile', '')` while `isContextLost()` is true is rethrown, not
  reported, and not remembered (the next `get` calls `createProgram` again); the same while not
  lost is remembered and reported once (SH3's cases unchanged). In the worker: a render that throws
  while the context is lost posts one `context-lost` and `frame-skipped` (`context-lost`) and no
  `render-failed`; the next render after the restoration compiles the program again and posts
  `context-restored` before `frame-ready`; a throw while not lost is still `render-failed`.
- **T28 Frame** (`render/render-frame.test.ts`, the recording rig):
  - Between two photo clips with the crossfade: requests for the incoming then the outgoing source,
    both made before either resolves (a deferred fake source), and no upload before both; draws
    into A and then B; one `runProgram` into C whose `u_from` is B and `u_to` A (`toBe`) and whose
    `u_progress` is the transition's progress at its start, middle, and last microsecond; A, B, and
    C distinct; the fit draws' source regions equal TR1's for each layer at its own progress.
  - G14's hand-made plan (above).
  - Outgoing video: its request's source time is `toSourceTime` over the outgoing layer at `t`;
    two video layers of one asset make two requests; the same photo on both sides makes one
    request and both draws read the one texture.
  - OL3: a missing outgoing layer makes the same calls as the background side; an unavailable
    outgoing or incoming source draws that side as the background and reports once; a text
    outgoing layer is cleared to its colour.
  - UP6: an unknown preset between clips draws as the plan without the transition, requests only
    the incoming source, and is reported in each frame; a failed program draws the incoming layer
    alone and deletes the outgoing video frame's texture.
  - XF6: constant counts over 100 frames between clips, `handedOut` 0 after each. XF8: a backend
    that throws while drawing the outgoing layer, in `runProgram`, and in `readPixels` leaves
    `handedOut` 0, deletes the frame's video textures, and calls `endFrame` once. XF9: rendering
    `t1`, `t2`, then `t1` makes the same backend calls for both `t1` frames, targets compared by
    their order of first use in the frame.
  - The 2.3 cases that encoded XF2 ("draws a transition segment as its incoming layer alone, until
    2.4"; "draws a transition between two clips as the incoming layer alone, whatever its preset")
    are rewritten to XF5 and UP6; every other 2.3 case passes unchanged.
- **T29 Fixtures** (`fixtures.test.ts`): A16's fixtures validate and compile with no diagnostic,
  to the segments, layer kinds, intervals, and transitions listed there; each outgoing layer's
  `end` equals its transition's `end`; Pan & Zoom rectangles equal `resolvePanZoom`'s.
- **T30 Browser check** (`tests/golden/transitions.spec.ts`, new: `presets.spec.ts` is about the
  presets themselves and already long; the helpers both need, such as `clipCase`, `zoomed`,
  `viewOf`, and the crossfade's view, move into `browser.ts` or, for pure formulas, `oracle.ts`,
  unchanged in behaviour). The oracle stays independent: it restates the layers' timing of
  architecture §7 (each clip's whole interval, the outgoing one included) and imports no
  playground or engine code.
  - Transitions checked: both of `transition-panzoom`, both of `transition-video`, and the second
    of `transition-crossfade`. For each `[s, e)` of length `D`, at `s`, `s + D/4`, `s + D/2`,
    `s + 3D/4`, and `e − 1`: each sample within 2 of `round(o + (i − o) × p)` per channel, where
    `o` and `i` are what the outgoing and incoming clips alone would show at `t` (their own Pan &
    Zoom progress and video frame, rotation, fit, and bars) and `p = (t − s) / D`; alpha 255; more
    than `MIN_SAMPLES` samples, each picture's own blend zone skipped by its own margin and the
    frame's border by the larger. *(Corrected 2026-12-02 from what landed: the plan said the larger
    of the two views' margins for both pictures; the code skips each picture's edges by its own
    margin, which samples a sharp picture nearer its edges and so checks more.)* A mixed frame has
    no single picture edge, so `checkView` gains a mode without edge and crossing probes for it;
    at `s` the expectation is the outgoing clip alone and its usual probes run. At `e` the
    incoming clip alone (as before).
  - Determinism: on `transition-panzoom`, the frame at 1 500 000 captured twice in a row is
    byte-equal, and again after a capture at 3 500 000 in between.
  - Context loss on `transition-panzoom` at 1 500 000: capture, simulate a loss, wait for
    `context-restored`, capture: the same bytes.
  - No engine diagnostic on any of the three fixtures.
  - `presets.spec.ts` no longer expects `transition-crossfade`'s clip 2 alone at 2 000 000,
    2 500 000, and 2 999 999 (now T30's); its first-clip and body checks stay. Its title is
    reworded.
- **T31 The checks prove they can fail.** On real captures the oracle rejects, each by at least
  one mismatch: the outgoing clip **frozen** at the transition's start (its Pan & Zoom and, on
  `transition-video`, its video frame held at `s`), at `s + D/2`; the outgoing clip **jumped** to
  its end (progress 1 throughout), at `s + D/2`; the outgoing Pan & Zoom measured over the
  **transition's** interval instead of its layer's, at `s + D/2` (on `transition-panzoom`'s first
  transition, 0.5 against 0.75); the progress **reversed**, at `s + D/4`; the two sides
  **swapped**, at `s + D/4` (for a linear mix the same pixels as reversed; both are listed so a
  later asymmetric preset separates them); the outgoing side **ignored** (2.3's cut), at
  `s + D/2`; the incoming Pan & Zoom ignored, at `e − 1`. A flaw that the check fails to reject
  is reported, not dropped, and the fixture's timing is changed to make it visible.

**Gate and review.** The Coder is the sole implementer and owns the gate (C6): once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output and counts; then
`transitions.spec.ts` and `presets.spec.ts` once headed on this machine's Intel GPU, reporting both
renderer strings; then the commit (not pushed). The Reviewer, in a fresh clone of that commit:
`pnpm install --frozen-lockfile` and the six commands; each rule against the code and the test
that pins it; G12 by `git --no-pager diff 889093e -- packages/engine apps/playground` showing no
added comment with a plan tag; and these mutations, each expected to fail a test: `u_from` and
`u_to` swapped in the path between clips; the outgoing layer drawn at `transition.start` instead of
`t`; the outgoing Pan & Zoom over the transition's interval; the outgoing video's source time at
`transition.start`; the transition's progress over the segment (G14); the outgoing layer not
requested; the outgoing request made after awaiting the incoming one; A acquired once and used for
both layers; B not cleared for a missing outgoing layer; the release moved out of the `finally`;
an unknown preset between clips still composited; a failed program still composited; the
outgoing video texture kept after a failed program; the program fetched before the load; G13 (a)
remembering or reporting a failure while lost; G13 (b) posting `render-failed` for a throw while
lost; G13 (b) treating every throw as a loss; a `core` value re-exported from the catalog entry
point; one type re-export removed (typecheck must fail). Attacks: an outgoing layer that ended
before `t`; an outgoing layer that starts after `t`; a transition with `end = start`; the same
clip ID on both sides; an outgoing text layer; a 10 000-character preset ID on a transition
between clips.

**Documents.**

- *Now:* this plan; Q2.20 and Q2.21 resolved; stage 2.5's exit criteria name G16; Phase 8 stage
  8.6 names G15 and Phase 9 stage 9.5 names G16's phone run.
- *P2, after the code lands, from what landed:* architecture §4 (the catalog entry point's type
  re-exports), §8.1 (`renderFrame` draws both layers of a transition), §8.2 (G13: a compile that
  fails on a lost context is not remembered; a render that throws while the context is lost is
  answered as a loss), and §8.3 checked against the code; the test instructions' *Browser checks*
  (`transitions.spec.ts`, mixed expectations, the determinism comparisons, T31's flaws) and
  *Engine tests* if a convention is new; the architecture-docs instructions' status callout;
  AGENTS.md *Current phase* and *Definition of done* step 4 (four specs); then the exit criteria
  checked on disk. No ADR: 2.4 follows ADR-0002 and ADR-0007 and adds no pattern; the glossary's
  *Transition* already says the outgoing clip keeps playing.

#### Result (2026-12-02)

**What landed** in `36f6bbb` (C1 and C2), `70dd554` (C3), `cb23cc1` (OL1's end limit, after C3),
`48b82ea` (C4), and `11de81e` (C5, the commit C6's gate ran on; C6 changed nothing); the plan's
documents are `d9e2f83`. The files of *Files* above, including the `source/` row added after the
fact. Differences from the plan and details it left open:

- CA9 is one line in `catalog/index.ts`, `export type { MediaFit, PresetSlot, Rect } from
  '@moviemaker/core'`. `catalog/index.test.ts` checks with `expectTypeOf` that each equals
  `core`'s, and that the entry point's runtime keys are exactly `PRESET_CATALOG`, `getPreset`,
  `isKnownPreset`, `presetsFor`, and `resolvePanZoom`. No lint change.
- G13: the program cache (`render/programs.ts`, its backend now `createProgram` and
  `isContextLost`) rethrows a `ProgramError` while the context is lost, remembering and reporting
  nothing. The worker (`worker/engine-worker.ts`) asks `isContextLost()` when `renderFrame` throws
  and, if lost, runs its loss handling and skips the frame as `context-lost`; otherwise
  `render-failed` as before. The worker test's fake GPU gained `loseDuringNext` (`'clear'` or
  `'create-program'`), which loses the context during the next such call.
- The frame (`render/render-frame.ts`) has one path for every transition whose program is
  available: the incoming and then the outgoing layer are drawn by `drawLayer` into two
  output-size targets, the outgoing one cleared to the project background for the first clip, and
  the shader pass reads them as `u_from` (outgoing) and `u_to` (incoming) into the output.
  `backgroundTransitionProgram` is gone. The outgoing layer is requested only when the preset is
  known with a shader program, in the same `sources.load` as the incoming one. **Added by the
  Coder:** the same layer object on both sides, which only a hand-built plan has, is requested
  once, because two requests for one video layer would leave one of its one-frame textures
  undeleted ("requests a video layer on both sides once and deletes its texture").
- OL1's end limit (`cb23cc1`): `core`'s `toSourceTime` throws at or after the clip's end (OL1,
  corrected above), so a plan whose outgoing video ended before `t` failed the frame. The Coder
  reported OL1 unmet and, at the Orchestrator's direction, `sourceTimeAt`
  (`source/source-textures.ts`) requests `mapping.out − 1` when `t − layer.start ≥
  effectiveDuration(mapping)` and calls `toSourceTime` otherwise, pinned by
  `source-textures.test.ts` ("a video layer that ended before t": at the layer's last
  microsecond, at its end, long after it, and inside it). A time before the layer's start still
  throws, and that test pins it (G17).
- The browser spec (`transitions.spec.ts`, six tests): the three fixtures' transitions checked at
  `s`, `s + D/4`, `s + D/2`, `s + 3D/4`, `e − 1`, and also `e`, the outgoing clip alone at `s` and
  the incoming one alone at `e` with their usual probes; determinism; the context loss; and the
  flaw check. `oracle.ts` gained `TransitionCase`, `TransitionFlaw`, and `transitionSides`;
  `browser.ts` gained `mixedView` and `checkView`'s `mixed` mode. In a mixed frame each picture's
  blend zone is skipped by its own margin (T30, corrected above). Besides T31's seven flaws, the
  flaw check rejects a `fill` crop moved 2 pixels either way and a `fit` picture moved 2 pixels.
  `presets.spec.ts` no longer expects clip 2 alone at 2 000 000, 2 500 000, and 2 999 999, and its
  title says "then shows each clip alone"; its other checks are unchanged.

**Gate.** The Coder ran C6 on `11de81e`: `pnpm install`, `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm build` exit 0, the worker still its own chunk; `pnpm test` 56
files, 4 369 tests; `pnpm test:golden` 25 passed in headless Chromium (on disk: 3 in
`engine-worker.spec.ts`, 10 in `sources.spec.ts`, 6 in `presets.spec.ts`, 6 in
`transitions.spec.ts`). The Reviewer re-ran the full gate in a **fresh clone of `11de81e`**: every
command exit 0, the same counts. The Planner ran no command.

**Renderer strings**, as reported: headless, SwiftShader (`ANGLE Vulkan 1.3.0 SwiftShader`);
headed on this machine's hardware GPU, `ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`. All 25
specs pass on both; the plan asked for the two pixel specs headed, and the whole suite ran.

**Review.** No hard violation of the specification. One **process** violation of the standards:
`cb23cc1` changed `source/`, which *Files* kept unchanged with "if one of them must change, stop
and report". The change was reported (the Coder reported OL1 unmet and the Orchestrator directed
the fix), but the user has not approved it. The Reviewer's verdict: the change is correct,
minimal, and pinned by unit tests, and the plan's line attributing the limit to `core` was wrong.
The user's ratification is Q2.22 (ratified 2026-12-02). Of 27 mutations (the Reviewer's 13 and the Coder's 14), all were
killed; none survived. No comment that 2.4 adds or changes carries a plan tag (checked by the Planner
in `git --no-pager diff 889093e..HEAD -- packages/engine apps/playground`). Six judgement calls
are recorded below as known gaps.

**Remediation:** none needed.

**Exit criteria**, checked on disk by the Planner on 2026-12-02 by reading the code and tests at
`11de81e`; the runs are the Coder's and the Reviewer's.

1. *The outgoing clip keeps moving during the overlap (its Pan & Zoom advances), checked by golden
   frames at the start, middle, and end of a transition* (computed-pixel checks, Q2.15).
   `renderFrame` draws the outgoing layer with `drawLayer` at the frame's `t`, so its Pan & Zoom
   region and video source time come from its own interval. In the browser,
   `transitions.spec.ts` checks both transitions of `transition-panzoom` (the outgoing Pan & Zoom
   from 0.5 to 1 and from 2/3 to 1), both of `transition-video` (the outgoing video advancing,
   into a video and into a photo), and the second of `transition-crossfade`, at `s`, `s + D/4`,
   `s + D/2`, `s + 3D/4`, `e − 1`, and `e`, and rejects the outgoing clip frozen at `s`, jumped to
   its end, and zoomed over the transition's interval. In unit tests, `render-frame.test.ts`'s
   "the outgoing layer keeps its own timing" and "the intervals of a transition segment". Holds.
2. *The same plan and time render the same pixels twice in a row.* `transitions.spec.ts` captures
   `transition-panzoom` at 1 500 000 twice, then after 3 500 000, byte-equal each time, and again
   after a context loss; `render-frame.test.ts` makes the same calls for `t1`, `t2`, then `t1`,
   targets compared by order of first use (XF9). Holds.
3. *CA9, G13, and G14 hold as the rules state, each pinned by its test.* CA9: the line above and
   `catalog/index.test.ts` (T26). G13: `programs.test.ts` (a `compile` or `link` failure while
   lost rethrown, not reported, compiled again later; a failure that persists after the loss
   reported once with its log) and `engine-worker.test.ts` (a render throwing while lost answered
   as `context-lost` and recovered; no false `preset-program-failed`; a persisting failure told
   once after the restoration) (T27). G14: "the intervals of a transition segment", with G14's
   hand-made plan at 400 000, 500 000, and 599 999, and at 400 000 progress 0.25 exactly and the
   layers at 0.4 and 1/9 (T28). Holds.

**Known gaps.** The Reviewer's judgement calls, not fixed. Each carries the Planner's proposal;
the user decides (Q2.23, Q2.24). Numbering continues stage 2.3's. None is reachable from a plan
that `createCompiler` makes: there every layer drawn at `t` starts at or before `t` and ends after
it (architecture §7), so G17 to G19 concern hand-built plans only.

- **G17 A video layer that starts after `t` fails the frame.** `sourceTimeAt` calls
  `toSourceTime`, which throws `outside-clip` inside `sources.load`, so the worker posts
  `render-failed` and skips the frame, whereas a photo in the same position draws at Pan & Zoom
  progress 0. The plan set no rule; the Reviewer's attack found it on an outgoing layer, and the
  same holds for any video layer. *Proposal:* Q2.23.
- **G18 The end limit has no browser check.** Compiled plans never reach it: a 2 s video clip with
  a 0.5 s transition at its end is last drawn at 1 999 999 µs of its layer. Only
  `source-textures.test.ts` pins it, with fake frames. *Proposal:* stage 2.5 adds a fixture that
  edits a compiled plan, as `engine-unknown-presets` stands in for a foreign plan, so an outgoing
  video layer ends before its transition does, and a browser check that the frames after the
  layer's end show the ring of the frame at `out − 1` (the oracle already limits its time mapping
  to `out − 1`).
- **G19 The limit applies to every video layer, and a zero-length mapping gets a time before
  `in`.** `sourceTimeAt` serves every video request, not only the outgoing side; its comment
  ("a layer that ended holds source time `out − 1`") is accurate, but the commit and OL1 frame it
  as the outgoing side's. For `in == out`, which validation rejects in a project (`out` must
  exceed `in` and the effective duration be at least 1 µs), it requests `in − 1`. *Proposal:*
  accept the zero-length case as a known limit of hand-built plans; the change of Q2.23, if any,
  states the limit for every video layer in its comment.
- **G20 A test title holds a case it does not name.** In `source-textures.test.ts`, the block "a
  video layer that ended before t" also holds the row "inside the layer". *Proposal:* the change
  of Q2.23, which edits that block, renames it (or moves the row); otherwise stage 2.5's comment
  rewrite (G12) does.
- **G21 The flaw check skips `transition-crossfade`.** T31's flaws run on `transition-panzoom` and
  `transition-video` only. On `transition-crossfade`'s second transition the outgoing clip has no
  Pan & Zoom, so the frozen, jumped, and zoom flaws give its correct pixels, but the reversed,
  swapped, ignored, and incoming-zoom flaws would show. *Proposal:* stage 2.5, which reworks the
  specs for reference images, adds it with a guard that skips the flaws needing outgoing motion.
- **G22 A 10 000-character transition ID between clips was not tried.** The plan's attack list
  had it; the review did not run it. `preset-unavailable` cuts the ID to 64 UTF-16 code units
  (architecture §8.2) on the same path as the first clip's. *Proposal:* stage 2.5's review runs the
  attack; a fault it finds gets a worker test with its fix.

*(Decided 2026-12-02 by the user, every proposal as written (Q2.23, Q2.24): G17 becomes stage 2.5's
VL1, in its first sub-step; G18 is its A19 and T33; G19's zero-length mapping is a known limit,
stated in VL2's comment; G20 is VL3; G21 is T34; G22 is an attack of 2.5's review.)*

### 2.5 Golden-frame harness

- **Outcome:** a Playwright project that loads the playground headless, renders fixture plans at
  fixed times, and compares them with reference PNGs within a tolerance (architecture §14.2): a
  per-pixel channel threshold plus a maximum share of differing pixels, the numbers fixed after
  calibrating on two GPUs (Q2.2). References are generated in headless Chromium with software GL,
  and the tests also run on a hardware GPU to calibrate (Q2.3). The second GPU is an NVIDIA or AMD
  desktop GPU run headed, or else Chrome on the Phase 7 Samsung phone loading the playground from
  the dev server; software GL does not count (Q2.11, resolved 2026-12-01). Stage 2.1's gap G4 is
  closed here (Q2.12): the context-loss check runs on a frame that differs from both the page and
  an undrawn canvas, and the alpha check is dropped or reads pixels that keep alpha (stage 2.2's
  capture, X1, does).
- **Owner:** Coder; Planner adds the conventions to the test instructions.
- **Depends on:** 2.1. Grows with 2.2–2.4. Before the numbers are fixed: the run on the second GPU
  of Q2.11. *(Added 2026-12-02 with the plan:)* Q2.25 before sub-step C4, Q2.26 before C5, Q2.27
  before Complete; C1 to C3 depend on no open question. *(2026-12-02:)* all three resolved, so no
  sub-step waits for an open question.
- **Exit criteria:**
  - Every pipeline step and both presets have golden frames.
  - A deliberate one-pixel shader change fails the test; a GPU-level difference within tolerance
    passes.
  - The tolerance numbers come from runs on SwiftShader, the Intel GPU of stage 2.1's T9, and the
    second GPU of Q2.11, with the three renderer strings recorded. If no second GPU is available,
    the user decides whether to fix them on the Intel GPU alone and recalibrate later (Q2.11).
    *(Decided 2026-12-02, Q2.27:)* if no NVIDIA or AMD desktop is available, the numbers are
    fixed on SwiftShader and the Intel GPU, recorded as provisional with the two renderer
    strings, and recalibration on a second GPU is an exit criterion of Phase 9 stage 9.5.
    *(2026-12-03:)* the second GPU ran (an NVIDIA desktop GPU, Q2.29), so the fallback does not
    apply.
  - Stage 2.1's G4 holds as stated in the outcome.
  - *(Added 2026-12-01, Q2.16:)* stage 2.2's G7: the `oversize` fixture has a reference PNG, so
    the engine's 2D-canvas downscale is compared within the tolerance.
  - *(Added 2026-12-01, Q2.16:)* stage 2.2's G12: no comment in `packages/engine` or
    `apps/playground` cites a tag of this document (`S8`, `O4`, `B7`, and the like) alone or as a
    prefix; each states its rule instead, checked by a search in the review, before this document
    is archived.
  - *(Added 2026-12-02, Q2.21:)* stage 2.3's G16: the headed run on the second GPU of Q2.11
    includes `presets.spec.ts` and `transitions.spec.ts`, which compile the crossfade and list its
    uniforms on that driver, and its result is recorded with the renderer string. If that GPU is
    not the Phase 7 phone, Phase 9 stage 9.5's device tests cover the phone's driver.
  - The test instructions record the file layout, naming, fixtures, and command for golden frames.
  - `--pass-with-no-tests` is removed from the `test:golden` script in
    `apps/playground/package.json`, so the gate fails when no golden-frame spec runs. Phase 0 added
    the flag only because no spec existed.
  - *(Added 2026-12-02 with the plan, Q2.23 and Q2.24:)* VL1 to VL3 hold, pinned by their tests;
    G18's browser check of a video layer past its end and before its start, with real video
    frames, and G21's flaw checks on `transition-crossfade` pass; the review ran G22's attack.

#### Plan (2026-12-02, ready for the Coder: C1 to C6; Q2.25 to Q2.27 resolved the same day)

**What is decided where.** [Doc] marks what a document or a user answer fixes, [Rec] a
recommendation of this plan. No preset is added and no preset's look changes; the edit plan and
`packages/core` are untouched.

- [Doc] Architecture §14.2: a golden frame is `renderFrame` at a fixed time, for every preset and
  pipeline step, compared with a reference PNG within a tolerance, by Playwright and headless
  Chromium in the playground. §8.1: different GPUs differ only within that tolerance.
- [Doc] Q2.2 and Q2.3 (2026-12-01): the tolerance is a per-pixel channel threshold plus a maximum
  share of differing pixels, the numbers fixed after calibrating on two GPUs; references come from
  headless Chromium with software GL, and the tests also run on a hardware GPU. Q2.11: the second
  GPU is an NVIDIA or AMD desktop GPU run headed, else Chrome on the Phase 7 phone; software GL
  does not count.
- [Doc] Test instructions: pixels come from the capture hook, never a screenshot (*Browser
  checks*); golden frames compare within a tolerance, never exactly, and "a reference image is
  updated only when a preset gets a new version; the old version's reference stays" (*Rules the
  architecture already fixes*; GF9 reads it for steps without a preset).
- [Doc] Q2.12, Q2.16, and Q2.21: G4, G7, G12, and G16 are this stage's (exit criteria). Q2.22 to
  Q2.24 (2026-12-02, as recommended): `cb23cc1`'s end limit stands; a video layer that starts after
  `t` draws its first frame (VL1, the first sub-step); G18 and G21 here; G19's zero-length mapping
  a known limit; G20 with VL1's change; G22 in the review.
- [Rec] Everything else. Principle: **the computed-pixel specs stay, as the independent oracle; the
  golden frames add what they cannot: every pixel of a frame, edges included, compared with a
  stored reference, so a change anywhere in a frame and a GPU's drift are both seen.**

**What 2.5 adds.** A Playwright spec, `golden.spec.ts`, that captures 76 cases (fixture × time,
*Cases* below) through the capture hook and compares each with its PNG under
`tests/golden/references/`; a harness spec that proves the comparison can fail and pass; an
explicit update command that writes references only on SwiftShader; calibration statistics for
every run; the engine's lower source-time limit (VL1) with a fixture that reaches both limits with
real video frames; and the gaps G4, G7, G12, G16, G18, G21, and G22.

**Sub-steps.** One Coder, in order, each a session of its own that ends with its checks and a
local commit (not pushed), so a later session starts from a clean tree. The full gate runs once,
in C6. Each session's report lists the rules it implemented, the tests that pin each, and the
commands it ran with their output; a session that cannot finish stops at a commit that passes its
checks and says which rules are left. No new comment carries a plan tag (G12).

| Sub-step | Owner | Outcome | Ends with | Depends on |
|---|---|---|---|---|
| C1 Video limits | Coder | VL1 to VL3 with T32 | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm exec vitest run --project engine`; commit | — |
| C2 Browser checks | Coder | A19, A20, T33 (G18), T34 (G21), T35 (G4) | the same plus `pnpm exec vitest run --project playground` and `pnpm test:golden`; commit | C1 |
| C3 Comments | Coder | G12's rewrite (*Comments*), comment lines only | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`; commit | C2 |
| C4 Harness | Coder | LN1, GF1 to GF3, GF5 to GF8, GF10, GF11, PT1, SC3 | the C1 checks plus `pnpm exec vitest run --project lint-rules` and `pnpm test:golden`; commit | C3 (Q2.25 resolved 2026-12-02) |
| C5 References | Coder | GF4, GF9, GF12, *Cases*, SC1, SC2; references generated headless | `pnpm test:golden:update`, then `pnpm test:golden` twice and `git --no-pager status` clean after both; commit with the reference sizes in the report | C4 (Q2.26 resolved 2026-12-02) |
| C6 Gate | Coder | the gate once, the headed run on the Intel GPU with its statistics (CAL1), a final commit if anything changed | the commit's hash in the report | C5 |
| R Review | Reviewer | *Gate and review*, in a fresh clone of C6's commit | report | C6 |
| U Second GPU | **User** | *The user's second-GPU run* below | the files it lists, sent back | C6 (its commit pushed or copied) |
| C7 Numbers | Coder | CAL3, only if CAL2's numbers differ from GF6's | `pnpm test:golden`; commit | U (skipped with U under Q2.27's fallback) |
| P2 Documents | Planner | *Documents* below; exit criteria checked on disk | — | R, and C7 or Q2.27's fallback |

**Files.** Unit tests colocated, one per module (test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `packages/engine/src/source/source-textures.ts`, `source-textures.test.ts` (modify) | C1 | VL1 to VL3, T32 |
| `packages/engine/src/render/render-frame.test.ts` (modify) | C1 | T32's frame cases |
| `apps/playground/src/fixtures.ts`, `fixtures.test.ts` (modify) | C2 | A19, A20 |
| `apps/playground/tests/golden/oracle.ts`, `transitions.spec.ts` (modify) | C2 | T33, T34 |
| `apps/playground/tests/golden/engine-worker.spec.ts` (modify) | C2 | T35 |
| comment lines in `packages/engine/src/**` and `apps/playground/{src,tests}/**`, `apps/playground/*.ts` | C3 | G12 |
| `eslint.config.js`, `tools/lint/package-boundary.test.ts` (modify) | C4 | LN1 |
| `apps/playground/tests/golden/png.ts`, `golden.ts`, `golden-harness.spec.ts` (new) | C4 | GF1 to GF3, GF5 to GF8, GF10, GF11, SC3 |
| `apps/playground/package.json`, root `package.json` (modify) | C4 | PT1; the `test:golden:update` scripts (GF7) |
| `apps/playground/tests/golden/golden-cases.ts`, `golden.spec.ts` (new); `golden-harness.spec.ts` (modify) | C5 | GF4, GF12, SC1, SC2 |
| `apps/playground/tests/golden/references/*.png` (new, 76 files) | C5 | the references |
| `.gitattributes` (modify) | C5 | `*.png binary` (Q2.26) |
| `apps/playground/tests/golden/golden.ts`, `golden-harness.spec.ts` (modify) | C7 | CAL3, if needed |

Shared hotspots, each edited by one sub-step only unless the table says otherwise:
`source/source-textures.ts` (C1, C3 for its comments), `fixtures.ts` (C2, C3), `oracle.ts` and
`transitions.spec.ts` (C2, C3), `golden.ts` and `golden-harness.spec.ts` (C4, C5, C7), both
`package.json` files and `eslint.config.js` (C4), `.gitattributes` (C5). **Unchanged on purpose:**
`packages/core`; every `engine` file except `source/source-textures.ts` and the test files above
(C3 edits comments only); `browser.ts` (`capture` and `openFixture` are imported as they are; if
it must change, the change is C4's and is reported); `playwright.config.ts` (the harness needs no
snapshot setting); `.github/workflows/ci.yml` (`pnpm test:golden` already runs there; PT1);
`vitest.config.ts`, every tsconfig (the playground's test tsconfig already includes `tests/**` with
Node's types), `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.gitignore` (`test-results/` is ignored
already); the playground's `app.tsx`, `engine-view.tsx`, `engine.worker.ts`,
`fixture-source.ts`, and `fixture-patterns.ts` (C3 edits their comments only). No dependency is
added. If any of these must change, or a package seems needed, **stop and report**.

**Comments (G12, C3).** Every comment in `packages/engine/src/`, `apps/playground/src/`,
`apps/playground/tests/`, and the playground's root `.ts` files that cites a tag of this document
(`S8`, `K2`, `X1`, `T9`, `A9`, and the like), alone, as a prefix, or in parentheses, is rewritten to
state the rule it enforces in one short line, or loses the tag where the rest of the comment
already says it. Find them with `grep -rnE
"(//|/\*|\*).*\b(S|O|B|F|R|X|G|A|T|D|L|P|K|W|M|U|C|CA|PR|SH|TR|XF|UP|OL)[0-9]+[a-z]?\b"
packages/engine/src apps/playground/src apps/playground/tests apps/playground/*.ts` (60 lines in 18
files on 2026-12-02; some may be false hits, which stay). Constraints: comment text only, so
`git --no-pager diff -U0` of the commit shows nothing but comment lines; no identifier, string, or
test title changes (test titles keep the rule they pin, as *Unit test style* requires);
architecture section numbers and other documents' question numbers in comments stay. The search
after C3 finds no tag of this document in a comment, which the review repeats.

**Video layer limits** (Q2.22, Q2.23; `source/source-textures.ts`)

- **VL1 A video request stays inside `[in, out)`.** `sourceTimeAt` asks for `mapping.in` when
  `t < layer.start`, `mapping.out − 1` when `t − layer.start ≥ effectiveDuration(mapping)` (`cb23cc1`,
  ratified by Q2.22), and `toSourceTime(mapping, layer.start, t)` otherwise, unchanged. It serves
  every video layer, on either side of a transition and in a body segment, so no plan fails its
  frame because of a layer's timing alone, as a photo's Pan & Zoom progress is already limited to
  `[0, 1]`. A plan from `createCompiler` reaches neither limit (architecture §7).
- **VL2 The comment states the rule for every video layer (G19):** a layer asks for its first
  source time before it starts and its last from its end on; a zero-length mapping (`in == out`,
  which validation rejects in a project) asks for `in` before its start and `in − 1` from it, a
  known limit of hand-built plans (Q2.24).
- **VL3 The test block says what it holds (G20).** The block "a video layer that ended before t"
  becomes one about the source time at and beyond a layer's ends, with rows long before the start
  and one microsecond before it (`in`), at the start (`in`), inside, at the last microsecond, at the
  end, and long after (`out − 1`); the test "still rejects a time before the layer starts" is
  replaced by those rows. No row for the zero-length mapping.
- **T32** (C1): `source-textures.test.ts` as VL3, every row also asserting no report and one
  texture; `render-frame.test.ts`, with `handPlan`: a transition between two video layers where
  the incoming layer starts after `t`, and one where the outgoing layer does, each drawn without a
  throw, the late layer's request at its `mapping.in`, both layers drawn and the pass run.

**Playground** (`apps/playground/src/fixtures.ts`)

- **A19 `engine-video-limits`** (G18, VL1): `transition-video`'s project compiled as usual, then
  edited in a copy, as `engine-unknown-presets` stands in for a plan from another catalog: (a) clip
  1's layer gets `mapping.out = 1 770 000`, so its source runs out at 1 750 000 µs while its
  transition into clip 2 runs to 2 000 000; (b) clip 2's layer gets `start = 1 750 000`, so in
  `[1 500 000, 1 750 000)` the incoming video starts after `t`. Each edit replaces the layer object
  in every segment that holds it, so one layer stays one object. The fixture is in
  `FIXTURE_NAMES`, and `compileFixture` applies the edit by name. The checked times (T33) are ones
  where the limited request shows another frame number than the unlimited mapping would; if (a) or
  (b) do not give that, the Coder changes the edit's values and reports them.
- **A20** `fixtures.test.ts`: the edited plan differs from `transition-video`'s only in those two
  fields of those two layers, keeps one object per layer, and survives `structuredClone`.

**Browser checks** (`tests/golden/`)

- **T33 Limits with real video frames (G18, VL1)** (`transitions.spec.ts`): on `engine-video-limits`,
  mixed checks at 1 600 000 (the incoming video before its start shows its first frame; the
  outgoing one inside), 1 875 000 and 1 999 999 (the outgoing video past its end shows the frame at
  `out − 1`); no engine diagnostic, so no `render-failed`. The oracle's time mapping gains the lower
  limit, `in` before the start, beside its `out − 1`; the spec's case for the fixture restates the
  two edits as data.
- **T34 Flaw checks on `transition-crossfade` (G21)**: its second transition joins the flaw loop.
  The frozen and jumped flaws need outgoing motion (Pan & Zoom or video) and are skipped, not
  counted, where the outgoing clip has neither; there the reversed, swapped, outgoing-ignored, and
  incoming-zoom-ignored flaws must each be rejected.
- **T35 The worker spec tells drawn from undrawn (G4)** (`engine-worker.spec.ts`): (a) the context
  loss test opens `fit-16x9`, whose frame at 0 shows a picture over black bars, captures `t = 0`
  before the loss and after the recovery, byte-equal; the presented canvas (its screenshot, outer
  ring skipped) matches the capture within 2 per RGB channel at every grid sample where the capture
  is one colour for 3 pixels around; and more than 10 % of the frame's pixels are more than 2 away
  from both black and white in some channel, so neither an undrawn canvas nor the page passes.
  (b) Screenshot comparisons check RGB only; the alpha expectation leaves them (a screenshot is
  opaque whatever the canvas holds), and alpha is checked on captures. (c) The two background
  tests also capture `t = 0` and expect every pixel within 2 of the background and alpha 255,
  because a screenshot of black cannot tell a drawn canvas from an undrawn one.

**Golden-frame harness** (Q2.25; `tests/golden/png.ts`, `golden.ts`)

- **LN1 Lint.** The playground's `golden` group in `eslint.config.js` gains `node:fs`, `node:path`,
  and `node:zlib`, exactly, and nothing else; source and unit tests gain nothing.
  `package-boundary.test.ts` gains accepted cases for the three in `tests/golden/x.ts` and in a spec,
  rejected cases for each in playground source and in a unit test, and a rejected
  `node:child_process` in a spec. `workspace-configuration.test.ts` ignores `node:` names, so no
  manifest changes.
- **GF1 A frame** is what the capture hook returns (`browser.ts`'s `capture`): RGBA, rows top to
  bottom, read from the final target before presenting. No screenshot.
- **GF2 PNG, in-house** (`png.ts`, `node:zlib`). The writer emits the signature, `IHDR` (8-bit RGBA,
  colour type 6, no interlace), one `IDAT` (filter 0 on every row, `deflateSync` at level 9), and
  `IEND`, with no other chunk and CRCs from `zlib.crc32`, so the same pixels give the same bytes for
  a given zlib. The reader checks the signature and every CRC, accepts the `IHDR` the writer
  writes, concatenates `IDAT`s, and undoes filters 0 to 4; anything else is an error naming the
  file and the fault. Alpha is kept.
- **GF3 Layout and naming.** `apps/playground/tests/golden/references/<fixture>-t<micros>.png`,
  `<micros>` the integer time without separators, one file per case and nothing else in the folder.
- **GF5 Comparator** (`compareFrames`, pure, no I/O): sizes must match, or the case fails naming
  both; a pixel differs when any of its four channels differs by more than the channel threshold;
  the frame passes when the differing pixels are at most the maximum share of all its pixels. It
  returns the largest channel difference, the count and share of differing pixels, and a histogram
  of each pixel's largest channel difference (0 to 255).
- **GF6 Provisional tolerance:** channel threshold 2; maximum share 0.1 % (230 pixels at 640 × 360,
  307 at 640 × 480). The constants sit in `golden.ts` with a comment saying they are provisional
  until the calibration on two hardware GPUs. Why: every computed-pixel check passes at 2 per
  channel on both SwiftShader and the Intel GPU (stages 2.2 to 2.4, 25 specs on each); those
  checks skip edges, where filtering precision differs between GPUs, so the share leaves room for a
  few hundred edge pixels, while a one-pixel shift of a picture changes more than that (SC1 checks
  it on every case it lists).
- **GF7 Update modes,** read from `test.info().config.updateSnapshots`, which Playwright's
  `--update-snapshots` sets (`FullConfig.updateSnapshots`, checked in Playwright's documentation
  2026-12-02; if the property is missing, stop and report). `none` and `default`, every ordinary run
  (`pnpm test:golden`, CI): compare only, never write under `references/`; a missing reference
  fails its case with the update command in the message. `missing`: write absent references only;
  `pnpm test:golden:update` (root, calling the playground's `playwright test golden.spec.ts
  --update-snapshots=missing`). `changed`: also overwrite the references that fail; `all`:
  overwrite every reference whose pixels differ at all. A reference whose decoded pixels equal the
  capture is never rewritten. The overwriting modes are typed by hand (`pnpm --filter
  @moviemaker/playground exec playwright test golden.spec.ts --update-snapshots=changed`), and the
  change's report lists every file rewritten.
- **GF8 Only SwiftShader writes** (Q2.3). In a writing mode the case reads the playground's
  `Renderer:` line; unless it contains `SwiftShader`, the case fails ("references come from
  headless software GL") and writes nothing. A pure `mayWriteReferences(renderer)` holds the
  check, so the harness spec tests it. Comparisons run on any renderer.
- **GF9 When a reference changes.** A preset's references never change: a new preset version gets
  fixtures and references of its own, and the old ones stay (test instructions). A reference of a
  step without a preset (background, missing layer, orientation, rotation, fit, downscale) changes
  only in a change that alters that step on purpose, with the reason in its report. P2 rewords the
  test instructions' rule to say so.
- **GF10 Failure output.** A failing case writes `<case>-actual.png`, `<case>-expected.png`, and
  `<case>-diff.png` (differing pixels red, the rest the expected picture's luminance at a quarter)
  to `test.info().outputPath()`, under the gitignored `apps/playground/test-results/`, attaches
  them, and its message names the case, the renderer, the largest difference, the differing count
  and share, and the tolerance.
- **GF11 Calibration statistics.** Every comparing run writes, **before** asserting,
  `golden-stats/<fixture>.json` under the project's output folder
  (`apps/playground/test-results/golden-stats/`): the renderer string and, per case, its size, the
  largest channel difference, the differing count and share at the provisional threshold, and the
  histogram. A failing run still reports.
- **GF12 The folder stays exact.** A harness test fails on a PNG under `references/` that no case
  names, on a case without its reference (outside the writing modes), on a reference above 100 KB,
  and on a folder above 3 MB (Q2.26).
- **PT1** `--pass-with-no-tests` leaves the `test:golden` script in
  `apps/playground/package.json`. Nothing else depends on it (searched 2026-12-02: only that script
  sets it; AGENTS.md and this document mention it), and CI already runs `pnpm test:golden`.

**Cases** (GF4; `golden-cases.ts`, 76 references). `golden.spec.ts` has one test per fixture: it
opens the fixture once, captures its times in order, compares each, writes GF11's statistics, and
reports every failing case of the fixture before failing.

| Fixture | Times (µs) | Covers |
|---|---|---|
| `black-16x9`, `white-4x3` | 0 each | the background, both colours and aspects |
| `missing-photos` | 2 500 000 | a missing layer |
| `fit-16x9` | 500 000 + k × 1 000 000, k = 0 to 7 | each rotation, landscape and portrait, EXIF 6 applied by the source, the last clip `fill` |
| `fill-4x3` | the same eight | `fill` at each rotation, the last clip `fit` |
| `fit-4x3`, `fill-16x9` | 500 000 and 5 500 000 each | the other aspect of each fit |
| `fit-16x9-white` | 500 000, 1 500 000 | bars in the white background |
| `video-rotations` | 1 000 000 + k × 2 000 000, k = 0 to 5 | video frames, source and clip rotation, speed 2 |
| `oversize` | 500 000 | the 2D-canvas downscale (G7) |
| `unavailable` | 500 000, 1 500 000, 2 500 000 | a missing file, no frame, a failing source |
| `panzoom-fit-16x9` | each of its 4 clips at its start, middle, and last microsecond | Zoom In — Center with `fit`, the hand-made rectangle |
| `panzoom-fill-4x3` | each of its 3 clips likewise | Zoom In — Center with `fill` |
| `transition-crossfade` | 0, 500 000, 2 500 000, 4 000 000 | the first clip from white, a crossfade between clips, a body with Pan & Zoom |
| `transition-panzoom` | 1 250 000, 1 500 000, 1 999 999, 3 250 000, 3 500 000, 3 999 999 | crossfades between moving clips, into `fill` |
| `transition-video` | 1 625 000, 1 750 000, 3 250 000 | video into video, video into photo |
| `unknown-presets`, `engine-unknown-presets` | 500 000, 1 500 000 each | the fallback cut and no motion, from the compiler and from the engine |
| `engine-video-limits` | 1 600 000, 1 875 000, 1 999 999 | VL1 at both ends |

Every pipeline step that draws (orientation and rotation, Pan & Zoom, fit, transition) and both
presets have cases; the pass-through steps (stabilization, effects, clip fade, captions) are in
every frame unchanged.

**The harness proves it can fail and pass** (exit criterion 2; `golden-harness.spec.ts`)

- **SC1 A one-pixel change fails.** On real captures of `fit-16x9-t500000`, `fill-4x3-t500000`,
  `panzoom-fit-16x9-t1000000`, `transition-panzoom-t1500000`, `video-rotations-t1000000`, and
  `oversize-t500000`, compared with their references: the capture shifted by one pixel right,
  left, down, and up (the edge row or column repeated) fails, and so does the capture with 3 added
  to the red channel of every pixel. The test also asserts that each shift's differing share is at
  least twice the maximum share, so the margin is visible, not only the outcome.
- **SC2 A GPU-level difference passes.** The same captures with every RGB channel moved by a seeded
  ±1 or ±2 (alpha unchanged) pass; with, in addition, exactly `floor(maxShare × pixels)` pixels
  moved by 40 they pass, and with one pixel more they fail.
- **SC3 The parts on their own** (no page): the comparator at exactly the threshold (passes) and
  one above (counts), alpha counted, sizes that differ rejected; `mayWriteReferences` for the three
  renderer strings recorded so far; PNG round trips of seeded RGBA at 1 × 1, 3 × 2, and 640 × 360,
  equal pixels after decoding and equal bytes from two encodings; a bad CRC, another colour type,
  and truncated data rejected.
- **SC4 Manual mutations for the Reviewer:** the fit draw's destination moved one pixel right in
  `passes/`; the crossfade's GLSL with `u_progress * 0.98` (the locked-preset unit test fails too, by
  design); the Pan & Zoom region scaled by 1.002. Each must fail `golden.spec.ts` and pass again
  after `git checkout`.

**Calibration** (Q2.11, G16)

- **CAL1 Data.** SwiftShader: the references themselves, and CI's Linux SwiftShader run once C6's
  commit is pushed. The Intel GPU: C6's headed run of every spec, `golden-stats/` summarised in the
  report (per case the largest difference and the differing share). The second GPU: the user's run
  U. Each with its renderer string.
- **CAL2 The final numbers,** from both hardware GPUs: the threshold is the smallest value, at least
  2, under which at least 99.9 % of every case's pixels stay; the maximum share is twice the largest
  share of pixels above that threshold in any case, at least 0.05 %. Both must keep SC1's smallest
  one-pixel-shift share at least twice the maximum share. If they cannot, stop and report to the
  user; no per-case tolerance (for `oversize`'s downscale, say, G7) without the user.
- **CAL3** If CAL2's numbers differ from GF6's, C7 sets the constants and SC1 and SC2 follow; the
  Planner records the three renderer strings and the numbers in the *Result*.

**The user's second-GPU run (U).** On a desktop with an NVIDIA or AMD GPU and a display, from C6's
commit: `pnpm install --frozen-lockfile`; `pnpm --filter @moviemaker/playground exec playwright
install chromium`; then `pnpm --filter @moviemaker/playground exec playwright test --headed 2>&1 |
tee golden-run.txt`, leaving the browser window alone until it ends. Send back `golden-run.txt` (it
holds the pass and fail lines and the `Renderer:` lines, which must not say SwiftShader), the folder
`apps/playground/test-results/golden-stats/` zipped, for any failure its folder under
`apps/playground/test-results/` with the three PNGs of GF10, and the GPU model and driver version
(`chrome://gpu` shows both). The run covers every spec, `presets.spec.ts` and `transitions.spec.ts`
included (G16). The harness, references, and tests do not wait for U; only the numbers (CAL2, C7)
and Complete do. Playwright's runner drives desktop Chromium only: a run on the phone needs an
in-page runner this plan does not build (Q2.27). *(Q2.27, resolved 2026-12-02:)* the user runs U as
soon as C6's commit exists. If no NVIDIA or AMD desktop is available, U and C7 are skipped: GF6's
numbers, confirmed by C6's statistics on SwiftShader and the Intel GPU, stand; P2 records them as
provisional in the *Result* and in architecture §14.2, and recalibration by CAL2's rule is an exit
criterion of Phase 9 stage 9.5.

**Gate and review.** The Coder is the sole implementer and owns the gate (C6): once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output and counts; then every spec
once headed on this machine's Intel GPU (CAL1), with both renderer strings; then the commit (not
pushed). The Reviewer, in a fresh clone of that commit: `pnpm install --frozen-lockfile` and the
six commands; `pnpm test:golden:update` leaves `git --no-pager status` clean; each rule against the
code and the test that pins it; C3's search finding no tag of this document in a comment, and C3's
diff holding comment lines only; SC4's three mutations and these, each expected to fail a test:
VL1's lower limit removed (unit and browser); VL1's upper limit removed; the comparator's `>`
made `>=` and the share check dropped; alpha skipped; the size check dropped; a missing reference
written in compare mode; `mayWriteReferences` accepting any renderer. Attacks: **G22**, a
10 000-character transition ID between two clips, in a throwaway worker test with a hand-made plan
and in the browser through a scratch edit of `engine-unknown-presets` (expected: one
`preset-unavailable` with the ID cut to 64 UTF-16 code units, the incoming layer alone, no
`render-failed`; a fault gets a worker test with its fix); a corrupted reference; a reference of
another size; a stray PNG; a capture skipped by a context loss in a writing mode (writes nothing);
`pnpm test:golden:update` run headed (refused).

**Documents.**

- *Now:* this plan; Q2.22 to Q2.24 resolved and Q2.25 to Q2.27 opened; stage 2.4's records
  annotated; the roadmap and AGENTS.md *Current phase*.
- *P2, after the code lands, from what landed:* architecture §4 (the playground's golden group
  allows `node:fs`, `node:path`, and `node:zlib`, Q2.25; until LN1 lands §4 lists
  `@playwright/test` alone there, which is what is built), §8.2 (VL1: before the
  layer's start the request asks for `in`; today it says such a time fails the frame), and §14.2
  (references from software GL, the two-number tolerance, and the numbers once fixed, marked
  provisional under Q2.27's fallback); the test
  instructions: the opening callout, *Layout and commands* (the Node built-ins of the golden group,
  the sentence leaving layout to 2.5), a new *Golden frames* section (GF1 to GF12, *Cases*, the
  update command, SwiftShader-only writes, failure output, statistics, SC1 to SC3), *Browser
  checks* (T33 to T35), *Engine tests* (VL1's rows), and *Rules the architecture already fixes*
  (GF9); AGENTS.md *Definition of done* step 4 (five spec files, the reference comparison, no
  `--pass-with-no-tests`) and *Environment* (`pnpm test:golden:update`, headless only); then the
  exit criteria checked on disk. No ADR: the harness is test tooling inside §14.2's levels and
  follows ADR-0002 and ADR-0007. The glossary is unchanged (a golden frame is a test term, not a
  domain term).

**Edge cases.** CI's Linux SwiftShader against references made on Windows SwiftShader is only seen
once C6's commit is pushed; a failure there is calibration data (CAL1), not a reason to widen
GF6. A Playwright or Chromium upgrade can move SwiftShader's output; the upgrade is a dependency
change asked for first, and its references are rewritten under GF9 with the reason. A headed window
scaled by the desktop does not touch captures (the worker's target); T35's screenshot samples skip
edges for that reason. The `VideoFrame` format differs by GPU (`BGRA` on SwiftShader, `RGBA` on the
Intel GPU), so video cases are where a second GPU most likely differs. A stray `vite preview` on
port 4173 fails the run before any case.

#### Result (2026-12-02, calibrated 2026-12-03; Complete 2026-12-03)

**What landed** in `93e9233` (C1), `b9cfbb2` (C2), `9842aae` (C3), `4104454` (C4), `79f0c37`
(C5, the commit C6's gate first ran on), and `a5e2ca2` (the `oversize` fixture's fix, after C6's
headed run); the plan's documents are `c152f46` and `b94430d`. The review's remediation is
`3a2d909` (2026-12-03), in `apps/playground/tests/golden/` only: a comparator test for each of the
four channels (a difference of 2 passes, 3 is counted); `compareFrames` rejects a pixel array
whose length is not width × height × 4, on either side, and two 0 × 0 frames, which passed
before; and `decodePng` refuses a header declaring more than `MAX_DECODED_PIXELS` (1 048 576)
pixels before inflating anything, with a test at the limit. Its `pnpm test:golden` is reported
as 90 passed (82 and its eight new tests). *(2026-12-03:)* the Orchestrator's summary to the user
reports `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and `pnpm test:golden`
(90 passed) run by the Coder on `2b5bc42`, whose code is `3a2d909`'s; `pnpm build` was not run
there, last at `a5e2ca2`. Differences from the plan and details it left open:

- VL1 to VL3 as planned: `sourceTimeAt` (`source/source-textures.ts`) asks for `mapping.in`
  before the layer's start, `mapping.out − 1` from its end on, and `toSourceTime` otherwise, and
  its comment states the zero-length mapping's `in − 1`. The test block is "the source time of a
  video layer at and beyond its ends"; `render-frame.test.ts` holds T32's two transitions.
- A19 with the plan's values: clip 1's layer gets `mapping.out = 1 770 000` and clip 2's layer
  starts at 1 750 000. T33 is a test of its own in `transitions.spec.ts` ("a video layer before
  its start shows its first frame and after its end its last"); T34 adds `transition-crossfade`
  to the flaw check; T35 as planned in `engine-worker.spec.ts`.
- C3 rewrote 60 comment lines in 18 files. The Coder compared each file's syntax tree before and
  after, comments left out: identical, so only comments changed. Test titles keep their tags, as
  *Comments* requires.
- The harness: `png.ts` as GF2; `golden.ts` holds `PROVISIONAL_TOLERANCE` (`channelThreshold` 2,
  `maxShare` 0.001; since C7, `f652672`, `GOLDEN_TOLERANCE` with `maxShare` 0.0005), `compareFrames` (GF5), `mayWriteReferences` (GF8), `caseName` and
  `referencePath` (GF3), `decideCase`, and `checkFixture`. **Added by the Coder:** `decideCase` is
  the pure decision for one case in each update mode (compare, write, or fail, with the failure
  images), so the harness spec tests GF7 and GF8 without a page; `checkFixture` opens the fixture,
  captures its times, applies each decision, writes GF11's statistics, and then fails with every
  failing case. `pnpm test:golden:update` is a root script calling the playground's
  `playwright test golden.spec.ts --update-snapshots=missing`. LN1 as planned. PT1: the
  playground's `test:golden` is `playwright test`.
- The references (C5): 76 PNGs, 285 388 bytes in all, the largest 5 820 bytes, well inside GF12's
  100 KB and 3 MB. `.gitattributes` marks `apps/playground/tests/golden/references/** binary`
  rather than the plan's `*.png binary`: narrower, the same effect on the references.
  `golden-cases.ts` holds *Cases* as data, and `golden.spec.ts` has one test per fixture, 19.
- SC1 checks only the two vertical shifts on `oversize` (G23 below).
- **`oversize` (`a5e2ca2`).** C6's first headed run on the Intel GPU failed `oversize-t500000`
  (largest difference 255, 2.78 % of pixels). Cause: the fixture source drew a frame
  `maxSize + 1` wide and a fixed 256 high; the engine clamps it to the GPU's texture limit (8 192 on
  SwiftShader, 16 384 on the Intel GPU) and fits the clamped size, so the strip on the canvas was
  20 rows high on one and 10 on the other. The fixture was wrong, not the engine: its height now
  follows its width (`round(width / 32)` in `fixture-source.ts`), so the clamped strip has the
  same proportions on every GPU. SwiftShader's frame, and so its reference, did not change.

**Gate.** The Coder ran C6 on `79f0c37` and again after `a5e2ca2`: `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm build` exit 0; `pnpm test` 56 files, 4 759 tests;
`pnpm test:golden` 82 passed headless. The Reviewer re-ran the whole gate in a **fresh clone of
`a5e2ca2`**: every command exit 0, the same counts, the clone clean afterwards and the references
stored as binary. On `3a2d909`, `pnpm test:golden` 90 passed headless, as reported; the unit
tests are unchanged, since the remediation touches only Playwright files. The Planner ran no
command but the searches named below.

**Renderer strings and calibration** (CAL1), as reported. Headless: SwiftShader on ANGLE Vulkan
1.3.0, which made the references. Headed: `ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`, 82
passed after `a5e2ca2`; before it, `oversize-t500000` failed as above, and one test hit
Playwright's 30 s launch timeout and passed on a re-run. The Intel GPU against the SwiftShader
references, 76 cases: 64 cases differ somewhere, the largest channel difference is 2, and in
every case 0 % of pixels differ by more than 2. GF6's provisional 2 and 0.1 % held with margin on
this GPU. CAL2's rule on these numbers alone would give a threshold of 2 and its floor share of
0.05 %; CAL2 needs the second GPU, and under Q2.27's fallback GF6's numbers stand. **Not run
yet:** CI's Linux SwiftShader, which meets the Windows references only after a push (G31).
*(2026-12-08, after archiving, at the user's request: CI's Linux SwiftShader has run green on
every push since 2026-12-07, the user reports; G31 closed, no tolerance changed. Recorded in
[Phase 3](phase-3-media-and-platform.md) §6.)*

**The second GPU (U, 2026-12-03),** as the user and a Coder's analysis of its statistics report.
The user ran `pnpm --filter @moviemaker/playground exec playwright test --headed` on a second
desktop at `3a2d909`'s code: `ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11
vs_5_0 ps_5_0, D3D11)`, 90 passed in 22.9 s, `VideoFrame from an OffscreenCanvas: format RGBA`;
every spec ran, `presets.spec.ts` and `transitions.spec.ts` included (G16). The driver version
was not reported. Its `golden-stats/`: 19 files, 76 cases, none missing or duplicated; 65 cases
differ from the SwiftShader references somewhere (11 identical); the largest channel difference
is 2 (51 cases at most 1, 14 at 2, none above); **no pixel above 2 in any case**. The largest
share above 1 is 0.0055 % (17 pixels, `panzoom-fill-4x3-t3999999`); the largest share above 0 is
99.03 % (`transition-panzoom-t3500000`, all ±1 but two pixels at 2). Worst cases by largest
difference, then pixels above 1: `panzoom-fill-4x3-t3999999` (17), `transition-video-t1750000`
(7), `transition-video-t1625000` (6), `transition-video-t3250000`, `panzoom-fill-4x3-t1999999`,
and `panzoom-fill-4x3-t5999999` (4 each), `transition-panzoom-t3250000` and
`fill-4x3-t4500000` (3 each). For comparison, a threshold of 1 with a share of 0 would fail 14
cases, a threshold of 1 with 0.01 % none, and a threshold of 0 most cases. The Intel GPU, at the
same code: largest difference 2 in six cases (all also at 2 on NVIDIA), no pixel above 2, the
largest share above 1 0.0026 %.

**CAL2 applied to both hardware GPUs.** Threshold: the smallest value, at least 2, under which
at least 99.9 % of every case's pixels stay; at 2 every pixel of every case stays on both GPUs,
so **2**. Maximum share: twice the largest share above that threshold in any case, which is 0 on
both, so 0, raised to the floor: **0.05 %** (115 pixels at 640 × 360, 153 at 640 × 480). SC1's
condition holds: the harness spec, which passed on all three renderers, asserts every one-pixel
shift's share at least twice 0.1 %, so at least twice 0.05 % too. **The final tolerance is a
threshold of 2 per channel and a maximum share of 0.05 %.** It differs from GF6's 0.1 %, so CAL3
applies: sub-step C7 sets the constants, and SC1 and SC2 follow (they read the constant). No
reference changes.

**C7, as the code stands at `3a2d909`.** Every place that says provisional or depends on 0.1 %:
`apps/playground/tests/golden/golden.ts` line 18 (the comment "Provisional until calibrated on
two hardware GPUs (Phase 2 Q2.11, Q2.27)"), line 19 (`PROVISIONAL_TOLERANCE`, `maxShare: 0.001`),
and the constant's uses at lines 38, 147, and 260 (the last writes it into `golden-stats/`);
`golden-harness.spec.ts` lines 9 and 26 (the import and its use), line 172
(`expect(limit).toBe(10)` for 100 × 100, which becomes 5), and lines 179 to 181 (the title "the
limit is the whole pixels of the share: 230 at 640 x 360 and 307 at 640 x 480" and its two
values, which become 115 and 153). No other code, test title, script, or comment says
provisional (`grep -rni provisional` over `apps/playground`, `packages/engine/src`, `tools`, and
the root configuration, the gitignored `dist/` aside). Renaming the constant (to
`GOLDEN_TOLERANCE`, say) and rewriting line 18 to state the calibration without question numbers
belong to C7: it edits both files anyway, its file list names them, and G28 already assigns the
comment's rewrite to it. C7 ends with `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and
`pnpm test:golden` from the root, reported with their output, and a commit; its Coder owns that
gate. A headed rerun is not needed: no pixel exceeded 2 on either GPU, so the smaller share
changes no outcome there.

**C7 landed (`f652672`, 2026-12-03),** in `golden.ts` and `golden-harness.spec.ts` only, as
listed above: the constant is `GOLDEN_TOLERANCE`, `{ channelThreshold: 2, maxShare: 0.0005 }`,
with the comment "Calibrated on SwiftShader, an Intel GPU, and an NVIDIA GPU." (no question
number); the harness spec expects a limit of 5 for 100 × 100 and, in the test "the limit is the
whole pixels of the share: 115 at 640 x 360 and 153 at 640 x 480", 115 and 153; the Coder added
harness boundary tests and killed its mutations. No reference changed (`git --no-pager diff
3a2d909 f652672 -- apps/playground/tests/golden/references` is empty). The documents are
`54c8312`.

**Final check (2026-12-03).** The Reviewer re-ran the whole gate in a **fresh clone of
`54c8312`**: `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm build`
exit 0; `pnpm test` 56 files, 4 759 tests; `pnpm test:golden` 90 passed headless on SwiftShader
(ANGLE Vulkan 1.3.0); no reference rewritten. Two mutations, the share back to 0.001 and `>=`
for the share check, were killed. The Reviewer recomputed CAL2 from the two GPUs' data: a
threshold of 2 and the share's floor of 0.05 % = 0.0005 (`floor(230 400 × 0.0005)` = 115,
`floor(307 200 × 0.0005)` = 153), as set; SC1's margin, each one-pixel shift at least twice the
limit, holds in every case; no code calls the tolerance provisional. No hard violation. The
Reviewer's report as passed to the Planner does not mention G22's browser half (criterion 10).

**Review.** No hard violation. Of the Reviewer's 11 mutations, all were killed but one: a
comparator that ignores the blue channel passed, because the tests changed only red and alpha;
the remediation `3a2d909` adds a test for each channel. The summary passed to the Planner does not say
whether G22's attack (a 10 000-character transition ID between clips) ran; that is confirmed from
the Reviewer's report, or the attack is run, before Complete. *(2026-12-03:)* the Orchestrator's
summary to the user reports it ran: the ID in a hand-built plan is cut to 64 characters, as
intended. It does not say whether the browser half (a scratch edit of `engine-unknown-presets`)
ran; C7's report confirms that from the Reviewer's report. Nine judgement calls are recorded
below as known gaps.

**Exit criteria**, checked on disk by the Planner on 2026-12-02 by reading the code and tests at
`a5e2ca2`; the runs are the Coder's and the Reviewer's.

1. *Every pipeline step and both presets have golden frames.* `golden-cases.ts` lists the 19
   fixtures and 76 times of *Cases*, and `references/` holds exactly their 76 PNGs (the harness
   spec fails otherwise). Holds.
2. *A deliberate one-pixel change fails; a GPU-level difference within tolerance passes.* SC1 and
   SC2 in `golden-harness.spec.ts` on six real captures, each one-pixel shift at least twice the
   share limit, and the Reviewer's mutations. Holds, except a sideways shift of `oversize` (G23).
3. *The tolerance numbers come from SwiftShader, the Intel GPU, and the second GPU, with the three
   renderer strings.* Two of three: the second GPU has not run. **Not met**; Q2.27's fallback
   applies only if no NVIDIA or AMD desktop is available (Q2.29). *(2026-12-03:)* the three runs
   and their renderer strings are recorded above and CAL2 gives 2 and 0.05 %; **met once C7 sets
   them in `golden.ts`**, which the Planner checks on disk. *(2026-12-03, at `54c8312`:)*
   **Holds:** `golden.ts` line 19 is `GOLDEN_TOLERANCE = { channelThreshold: 2, maxShare: 0.0005 }`
   and line 18 states the three renderers; the harness spec pins 5, 115, and 153 (lines 172 and
   179 to 181); `grep -rni provisional` finds nothing in `apps/playground`, `packages/engine/src`,
   or `tools`.
4. *Stage 2.1's G4.* T35 in `engine-worker.spec.ts`: the loss test opens `fit-16x9` and asserts
   more than 10 % of the frame is picture, the screenshots compare RGB only, and the background
   tests read a capture. Holds.
5. *G7: `oversize` has a reference.* `oversize-t500000.png`, and after `a5e2ca2` the same strip on
   both GPUs. Holds.
6. *G12: no comment cites a tag of this document.* The Planner's search with *Comments*'s pattern,
   widened to this stage's tags (`VL`, `GF`, `SC`, `CAL`, `PT`, `LN`), finds no line in
   `packages/engine/src`, `apps/playground/src`, `apps/playground/tests`, or the playground's root
   `.ts` files. Holds. Comments still cite question numbers of this document (G28).
7. *G16: the second GPU's headed run includes `presets.spec.ts` and `transitions.spec.ts`.* **Not
   met** until U runs; under Q2.27's fallback, Phase 9 stage 9.5 covers it. *(2026-12-03:)*
   **Holds:** the NVIDIA run passed all 90 tests of the six specs, with its renderer string. The
   second GPU is not the phone, so Phase 9 stage 9.5 still runs both specs there.
8. *The test instructions record the golden frames' layout, naming, fixtures, and command.*
   *Golden frames* there, in this change. Holds.
9. *`--pass-with-no-tests` removed.* Holds (`apps/playground/package.json`).
10. *VL1 to VL3 pinned; G18's and G21's browser checks pass; the review ran G22's attack.* VL1 to
    VL3, T33, and T34 hold as above. G22's attack: **not confirmed**. *(2026-12-03:)* holds as
    reported for the worker half (*Review*); the browser half is confirmed in C7's report.
    *(2026-12-03, closing:)* **Holds** on the worker half: the review ran the attack on the
    engine code that truncates the ID (`MAX_PRESET_ID_LENGTH` in `worker/engine-worker.ts`),
    which the browser runs unchanged. No report seen by the Planner confirms the browser half
    (the scratch edit of `engine-unknown-presets`); it is recorded as unconfirmed, not as met.
    *(2026-12-03:)* the user accepted the default: the browser half runs once in the next change
    that touches `engine-unknown-presets` (test instructions, *Engine tests*).

**Known gaps.** The Reviewer's judgement calls, not fixed, each with the Planner's proposal; the
user decides (Q2.28 to Q2.30). Numbering continues stage 2.4's.

- **G23 `oversize` cannot catch a sideways one-pixel shift.** Its frame is one magenta strip over
  black, so a shift left or right changes two columns of the strip's height, 0.017 % of the
  pixels, under the 0.1 % limit (and under the final 0.05 %); SC1 checks only its vertical shifts. The downscale it covers
  (G7) can still move sideways unseen. *Proposal:* give the `oversize` picture vertical edges
  inside the strip (stripes across it) so a sideways shift moves enough pixels, with a new
  reference made under GF9 and SC1's sideways shifts switched on; in the next change that edits
  the playground's fixtures, and no later than Phase 9 stage 9.5 (2026-12-03: whose
  recalibration no longer applies, since the second GPU ran).
- **G24 The PNG reader inflated a reference to whatever size its header declared,** up to 16 384
  pixels a side, before comparing it with anything, so a corrupt or hostile reference could make
  the test allocate about 1 GiB (16 384 × 16 384 × 4 bytes). The captures are 640 pixels wide.
  *Proposal:* closed by `3a2d909`, which refuses a header above 1 048 576 pixels before
  inflating (its `pnpm test:golden` 90 passed), once its lint and type checks are reported
  (2026-12-03: reported, *Result*).
- **G25 `checkFixture`'s update-mode wiring has no direct test.** `decideCase` is tested for every
  mode, but nothing runs `checkFixture` in a writing mode, since Playwright's default never writes
  and the Reviewer's `pnpm test:golden:update` with every reference present writes nothing.
  *Proposal:* accept as a known limit; `checkFixture` only applies `decideCase`'s answer, and a
  change to its write path gets a test.
- **G26 SC2 adds the noise to the reference, not to the capture.** *Proposal:* accept as designed:
  the counts are then exact on any GPU, and the same test first compares the capture with its
  reference.
- **G27 The golden lint group is wider than Q2.25's "golden-frame tests".** It is every file under
  `apps/playground/tests/` and every `*.spec.*` file in the playground, so `tests/zz.spec.ts` and
  `src/zz.spec.ts` may import `node:fs`, `node:path`, and `node:zlib` too. *Proposal:* Q2.28.
- **G28 Comments cite question numbers of this document,** which will be archived: `golden.ts`
  (Q2.11, Q2.27) and `passes/orientation.ts` (Q2.13); test titles cite Q2.13 and Q2.14, which
  *Unit test style* allows. An archived document stays at its path, so the citations keep
  resolving. *Proposal:* accept; the `golden.ts` comment is rewritten when the numbers become
  final (C7 or Phase 9 stage 9.5; 2026-12-03: C7), and `orientation.ts`'s cites architecture §8.3
  when next edited. *(2026-12-03:)* `f652672` rewrote `golden.ts`'s comment without a question
  number; `orientation.ts` line 30 still cites Q2.13.
- **G29 About 123 comment lines in `packages/core/src` cite Phase 1's tags,** outside G12's scope.
  *Proposal:* rewrite them, as G12 did here, in the change that archives the Phase 1 document
  (its U3 and U4 wait for Phase 6).
- **G30 The second-GPU run is outstanding** (Q2.11, Q2.27). *Proposal:* Q2.29. *(2026-12-03:)*
  closed: the user ran U on an NVIDIA GPU (Q2.29 resolved).
- **G31 CI on Linux SwiftShader is untested** against references made on Windows SwiftShader; they
  meet only after a push, which is the user's. *Proposal:* the Planner records the first CI run's
  golden result as calibration data (CAL1); a failure there stops for the user, and the tolerance
  is not widened to pass it. *(2026-12-08: closed; every CI run of the pushes up to `5f07b41`
  green, the user reports; Phase 3 §6.)*

*(2026-12-03:)* **The user accepted every proposal (Q2.30) and Q2.28.** G23: stripes across
`oversize`'s strip in the next change to the playground's fixtures, by Phase 9 stage 9.5 at the
latest (recorded there and in the test instructions, *Golden frames*). G24 and G30 closed. G25
and G26 accepted limits. G27 closed by Q2.28: the golden lint group is
`apps/playground/tests/golden/**` (`eslint.config.js`, with cases in
`tools/lint/package-boundary.test.ts`; architecture §4 and the test instructions describe it).
G28 accepted: `passes/orientation.ts`'s citation of Q2.13 is rewritten when that file is next
edited. G29: recorded in the Phase 1 handoff for the change that archives that document. G31:
recorded in the Phase 3 handoff; the Planner records the first CI run's golden result after the
push, and a failure stops for the user.

**What closes the stage.** All four: (1) the remediation `3a2d909` with `pnpm typecheck`,
`pnpm lint`, and `pnpm format:check` reported passing on it (its `pnpm test:golden`, 90 passed,
is reported); (2) G22's attack confirmed as run, from the Reviewer's report, or run; (3) either
the second-GPU run U (*The user's second-GPU run* above, from `3a2d909` or a later commit) with
CAL2's numbers, and C7 if they differ from GF6's, or the user's word
that no NVIDIA or AMD desktop is available, which under Q2.27 closes the stage with 2 and 0.1 %
provisional (Q2.29); (4) the Planner's check of exit criteria 3, 7, and 10 on disk, then Complete
and the stage log.

*(2026-12-03:)* (1) and (2) are reported (*Result*, *Review*), the worker half of G22 explicitly;
(3) U ran, and CAL2's numbers (2 and 0.05 %) differ from GF6's, so **C7 is required**; exit
criteria 7 and 10 hold as above. What remains: **C7** (the constants, the rename, the two
harness tests' values, and the comment, as listed under *C7* above), its report confirming
G22's browser half from the Reviewer's report, and then the Planner's on-disk check of exit
criterion 3 in `golden.ts`, the test instructions' *Golden frames* tolerance bullet, AGENTS.md
*Definition of done* step 4, and Complete for the stage and Phase 2. Q2.28 and Q2.30 stay open
with the user and block neither (their *Blocks* column).

*(2026-12-03, closed:)* C7 landed in `f652672` and the Reviewer's gate in a fresh clone of
`54c8312` passed (*Final check*); the Planner checked exit criteria 1 to 10 against the code at
`54c8312` (criterion 3 newly, as annotated; criterion 10 on G22's worker half). The test
instructions' tolerance bullet and AGENTS.md *Definition of done* step 4 now state the final
numbers. **Stage 2.5 Complete (2026-12-03).**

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
  2026-12-01). The numbers, from stage 2.5's CAL2 on an Intel and an NVIDIA GPU: 2 per channel
  and 0.05 % (2026-12-03, Q2.29, set in `f652672`).
- The golden-frame harness has its own per-channel comparator and PNG codec on `node:zlib`, with
  `node:fs`, `node:path`, and `node:zlib` allowed in the playground's golden-frame tests and no new
  dependency; the references are committed in plain Git within 100 KB each and 3 MB in all, without
  Git LFS; only an explicit update command on SwiftShader writes them (Q2.25, Q2.26, GF7, GF8;
  2026-12-02). The golden-frame tests' lint group is `apps/playground/tests/golden/**` alone
  (Q2.28, 2026-12-03).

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
| Q2.11 | Which second GPU calibrates the golden-frame tolerance (Q2.2, Q2.3)? Stage 2.1's T9 measured one hardware GPU, this Windows machine's Intel (`ANGLE Intel(R) Graphics (0x00007D41) Direct3D11`), besides SwiftShader. | A hardware GPU of another vendor, run headed as T9 was: another desktop with an NVIDIA or AMD GPU, or, if none is at hand, Chrome on the Samsung phone of Phase 7 loading the playground from the dev server. Software GL does not count as the second GPU, since it is where references are made. If no second GPU is available before 2.5, the user decides whether 2.5 fixes the numbers on the Intel GPU alone and recalibrates later. Resolved 2026-12-01 by the user, as recommended; stage 2.5's outcome, dependencies, and exit criteria name the run. | 2.5 (the numbers) |
| Q2.12 | Close stage 2.1's known gaps G1 to G5 (stage 2.1 *Result*), and when? | As proposed there: G1's identity test, G2's cap, and G3's flag order in stage 2.2's first engine change; G4 in stage 2.5; G5 and M4c accepted as known limits. None blocks the start of 2.2, but its plan should include G1 to G3 if accepted. Resolved 2026-12-01 by the user, as recommended: G1 to G3 are rules of stage 2.2's plan (C1, C3), G4 is in stage 2.5's outcome and exit criteria, and G5 and M4c are known limits. | 2.2 (plan), 2.5 |
| Q2.13 | The orientation contract of the frame source (stage 2.2, S2, O1, O2): (a) who applies a photo's EXIF orientation, (b) which way a `Rotation` of 90 turns, (c) in which order source and clip corrections apply. | (a) **The frame source**: it returns photos upright. Every current browser's `createImageBitmap` applies EXIF orientation and none can skip it (MDN compatibility data, checked 2026-12-01: `imageOrientation: 'none'` unsupported everywhere, `from-image` the default), and architecture §9 and Phase 3 stage 3.3 already say decoding applies it. Architecture §7 and §8.3, and stage 2.2's outcome, read as if the engine applied it too; doing both would turn a photo twice. The plan's `orientation` stays in the plan, unused for drawing, and stage 2.2's outcome loses "EXIF orientation" for photos (the engine still applies a video's source rotation). (b) **Clockwise**, as WebCodecs' `VideoFrame.rotation` is; schema version 1 stores `0 \| 90 \| 180 \| 270` without saying, so this fixes the meaning of a frozen field without changing it, and Phase 3 confirms that Mediabunny's probed rotation is clockwise too. (c) The source's correction, then the clip's rotation. Declined (a): media must deliver photos as stored, which the browser cannot do with `createImageBitmap`. Resolved 2026-12-01 by the user, as recommended: (a) the frame source, (b) clockwise, (c) source then clip; architecture §5.2, §7, §8.3, and §9 and stage 2.2's outcome now say so. | 2.2 (C3, Complete) |
| Q2.14 | With `fit` on a white project background, are the bars black or the background? Specification §1 and §3, the glossary (*Media fit*), and architecture §5.2 and §8.3 say "black bars" or "over black"; a missing layer and the first transition's outgoing side are the project background (§7, specification §5.1). | **The project background**, so a white project is not framed in black and bars, missing layers, and the start of the first transition look the same; black projects are unchanged. If accepted, the Planner drafts the specification and glossary wording for approval and updates architecture §5.2 and §8.3. Declined: bars stay black on every project. Either way it is one function (stage 2.2, F4). Resolved 2026-12-01 by the user, as recommended: the bars are the project background colour on every project, a specification change the user decided; specification §1 and §5.2, the glossary's *Media fit*, and architecture §5.2 and §8.3 updated. | 2.2 (Complete) |
| Q2.15 | How does stage 2.2 meet its exit criterion "golden frames for each rotation and for both fits" when the golden-frame harness (reference PNGs, tolerance, `--pass-with-no-tests` removed) is stage 2.5's? | 2.2 checks every one of those combinations in the browser against **expected pixels computed by formulas the spec restates** (T15), read back exactly through the worker (X1); 2.5 then adds their reference PNGs, as its first exit criterion requires for every pipeline step. The computed check is an independent oracle, stronger than a reference made by the same code. The criterion would read: "Browser checks against computed expected pixels for each rotation and both fits, with landscape and portrait sources on 16:9 and 4:3 canvases; their reference PNGs are added in 2.5." Alternative: run 2.5 before closing 2.2. Resolved 2026-12-01 by the user, as recommended (T15, X1), with the criterion's wording kept and a note beneath it recording the decision. | 2.2 (Complete) |
| Q2.16 | Close stage 2.2's known gaps G6 to G12 (stage 2.2 *Result*), and when? | As proposed there: G6 (upload leak) and G9 (`fill` edge probes) in stage 2.3's first change; G7 (2D-canvas downscale) accepted as built, with an `oversize` reference PNG in 2.5 and decoders honouring `maxSize` in Phase 3 stage 3.3; G8 (order invisible in the browser) and G11 (capture without the option unanswered) accepted as known limits, G8 rechecked in Phase 3 stage 3.2; G10 (development options) tested in the stage that writes each app's engine worker file, provisionally Phase 6 stage 6.3 and Phase 9 stage 9.4; G12 (plan-tag comments) avoided in 2.3's new code and rewritten in 2.5. None blocks the start of 2.3, but its plan should include whatever is accepted for it. Resolved 2026-12-01 by the user, as recommended: G6 and G9 are rules of stage 2.3's plan (C1); G7 and G12 are exit criteria of stage 2.5, and stage 2.3's plan keeps tags out of new comments; G8 and G11 are known limits, G8 rechecked in Phase 3 stage 3.2; G10 is an exit criterion of Phase 6 stage 6.1 (corrected from 6.3: 6.1 is where the desktop app first runs the engine worker "as in the playground") and of Phase 9 stage 9.4. | 2.3 (plan), 2.5 |
| Q2.17 | The preset catalog's public shape (stage 2.3, CA1, CA2, CA8). Architecture §4 says "`@moviemaker/engine/catalog` is the preset catalog metadata, the only part of `engine` that `ui-kit` imports", while §8.4 draws one `PresetDefinition` holding metadata and `program` together, and ADR-0007 says "The catalog lives in one place, in `engine`, and supplies both UI metadata and renderer programs." | (a) **The entry point carries metadata only**: ID, slot, kind, family, display name, and Pan & Zoom's framing, with `getPreset`, `isKnownPreset` (typed as `core`'s `CompileContext` expects), `presetsFor`, and `resolvePanZoom`; the programs (GLSL sources, transform easing) live in `engine`'s `src/presets/`, keyed by the same IDs, with a test that keeps the two in step. One catalog in `engine` either way, so ADR-0007 holds, and the UI bundle does not carry shader sources (about a hundred by Phase 8). (b) **No parameter schema, thumbnail, or per-preset default duration yet**: neither preset has parameters, preset pickers come later, and a new transition's 1 s is `core`'s `DEFAULT_TRANSITION_DURATION` (Phase 6 Q6.7). (c) `resolvePanZoom` in the catalog, so the rule that makes a preset's rectangles is data plus one generic function that Phase 6 calls when a preset is applied. Alternative to (a): whole definitions, GLSL included, under `src/catalog/`, as §8.4 draws them; entry isolation still holds, since programs are data, not the renderer. Architecture §4 and §8.4 are updated after the code lands, from the answer. Resolved 2026-12-02 by the user, as recommended: (a), (b), and (c); architecture §4 and §8.4 describe the contract now, and P2 checks them against what lands. | 2.3 (C3) |
| Q2.18 | The look of the two approved presets (stage 2.3, CA3, CA7, PR3, PR4; AGENTS.md: a preset's look is the user's). Specification §5.1 lists Crossfade and §5.2 Zoom In — Center without defining either. | **Crossfade:** a per-pixel linear mix of the 8-bit sRGB values, `mix(outgoing, incoming, progress)`, progress linear in time over the transition. Equal-power is the audio crossfade's curve (architecture §7, Phase 1 Q1.12), keeping the sound's power steady; for pictures the linear mix is the standard dissolve and keeps a still picture unchanged. **Zoom In — Center:** from the frame without Pan & Zoom (the whole picture with `fit`, the centred canvas-shaped crop with `fill`) to that frame scaled to 80 % about its centre, a 1.25× zoom, each edge moving linearly over the clip's whole interval. Alternatives: an ease-in-out curve; a geometric zoom (constant apparent speed); a 1.5× zoom. The values are data of version 1 and are locked by a test once written (CA6). Resolved 2026-12-02 by the user, as recommended: the crossfade is a linear mix of sRGB values (equal-power stays audio-only), and Zoom In — Center goes linearly from the unzoomed frame to 80 % of it about the centre, a 1.25× zoom. | 2.3 (C3, C6) |
| Q2.19 | Does Pan & Zoom get a render pass of its own? Architecture §8.3: "A step that changes the picture is a render pass into a pooled target: ping-pong targets where a step reads and writes the same size, a target of its own size where the size changes." | **No** (stage 2.3, TR3, F7 to F9): the Pan & Zoom step computes the region of the oriented picture at `t` and the fit step draws that region in its one draw, so the picture is resampled once and no target's size follows the motion; with `fit` and a rectangle of the picture's proportions the bars stay exactly where they are without Pan & Zoom, and a rectangle of other proportions changes the picture area rather than stretching the picture. Alternative: its own pass into a target of the size the picture will have on the canvas, then fit copies it 1:1 (two draws, a target sized by the fit step, the same pixels). Architecture §8.3 is updated after the code lands. Resolved 2026-12-02 by the user, as recommended: no pass of its own, applied in the fit step's one draw; architecture §8.3 and §8.4 describe it now, and P2 checks them against what lands. | 2.3 (C4) |
| Q2.20 | May `ui-kit` name the catalog's types in full? The catalog entry point's public types use `PresetSlot` (`PresetMetadata.slot`, `presetsFor`, `isKnownPreset`), `Rect` (`resolvePanZoom`'s result), and `MediaFit` (its `fit` argument) from `core`, which `ui-kit` may not import (architecture §4), so `ui-kit` can only write them as `PresetMetadata['slot']` and the like. Found in stage 2.3's review; a change to a package's public shape (AGENTS.md *What to ask before doing*). | **Re-export them as types from `@moviemaker/engine/catalog`**: `export type { MediaFit, PresetSlot, Rect } from '@moviemaker/core'` in `catalog/index.ts`, and any other `core` type that the metadata or its functions expose later. Type-only, so no `core` code reaches the UI bundle; the catalog already imports `core`'s types, and the dependency rules do not change. Alternatives: let `ui-kit` import `core`'s types (a dependency-rule change in architecture §4 and `eslint.config.js`), or leave the indexed-access names. If accepted, a Coder change adds the line with a type test, and architecture §4's catalog sentence names the re-exports. Resolved 2026-12-02 by the user, as recommended: stage 2.4's CA9 (sub-step C1) re-exports `PresetSlot`, `Rect`, and `MediaFit` as types, with T26; no lint change is needed (CA9); architecture §4 is updated after the code lands. | Phase 6 stage 6.3 (skeleton UI), the first `ui-kit` code to name a preset slot; nothing in Phase 2 |
| Q2.21 | Close stage 2.3's known gaps G13 to G16 (stage 2.3 *Result*), and when? | As proposed there: G13 (a loss during a compile reported as a failed program) and G14 (no test with a transition interval apart from its segment) in stage 2.4's plan; G15 (`fill`'s base frame invisible for a centred zoom) a known limit until the first off-centre Pan & Zoom preset (Phase 8) gets a `fill` golden frame; G16 (programs exercised on two drivers) in stage 2.5's second-GPU run, and on the phone in Phase 9 stage 9.5 if the second GPU is not the phone. None blocks the start of 2.4's planning, but its plan should include whatever is accepted for it. Resolved 2026-12-02 by the user, as recommended: G13 and G14 are rules of stage 2.4's plan (C2, C3), with tests T27 and T28; G15 is a known limit, named in Phase 8 stage 8.6; G16 is an exit criterion of stage 2.5, with Phase 9 stage 9.5 covering the phone if the second GPU is not the phone. | 2.4 (plan), 2.5 |
| Q2.22 | Ratify `cb23cc1`'s change to `source/`? Stage 2.4's *Files* kept `source/` unchanged ("if one of them must change, stop and report"); OL1 required a plan whose outgoing video ended before `t` to draw without error and said `core` limits the source time, which it does not (OL1, corrected). The Coder reported OL1 unmet and the Orchestrator directed the fix: `sourceTimeAt` in `source/source-textures.ts` requests `out − 1` from the layer's end on, with unit tests (stage 2.4 *Result*). | **Yes**: the plan's line was wrong, not the code; the change is one small helper (`sourceTimeAt`) and the one call that uses it, limited to the video request's source time, and pinned by `source-textures.test.ts`, and the Reviewer judged it correct. Declined: the change is reverted, OL1's sentence on a layer that ended is dropped, and such a plan fails its frame with `render-failed`, as G17's case does. Resolved 2026-12-02 by the user, as recommended: the change stands, and the plan's line keeping `source/` unchanged is corrected by a note under stage 2.4's *Files*. | Nothing (stage 2.4 is Complete either way; a decline is a Coder change) |
| Q2.23 | What does the engine draw for a video layer that starts after `t` (stage 2.4, G17)? Today the frame fails with `render-failed`; a photo layer in the same place draws at Pan & Zoom progress 0. Only a hand-built plan has such a layer: the compiler gives every clip layer its clip's whole interval, so a layer drawn at `t` starts at or before it (architecture §7). | **Draw its first frame**: `sourceTimeAt` also limits a time before the layer's start to `mapping.in`, so the request stays inside `[in, out)` on both sides, like the photo's progress limited to `[0, 1]` and like the end limit Q2.22 ratifies; `renderFrame` then draws every structurally valid plan without failing on its layers' timing. A small change in `source/source-textures.ts` and its test (the test "still rejects a time before the layer starts" is rewritten, and G19's comment and G20's title go with it), in stage 2.5's first engine change. Alternative: accept as a known limit of hand-built plans, keeping `render-failed` as the report of a plan that breaks section 7's intervals; the photo case then stays different. Resolved 2026-12-02 by the user, as recommended: stage 2.5's VL1 to VL3 (sub-step C1, with T32, and the browser check T33); architecture §8.2's "a time before the layer's start fails the frame" changes after the code lands (P2). | 2.5 (plan) |
| Q2.24 | Close stage 2.4's known gaps G18 to G22 (stage 2.4 *Result*), and when? | As proposed there: G18 (no browser check of the end limit) by a stage 2.5 fixture that edits a compiled plan, checked in the browser; G19's zero-length mapping a known limit of hand-built plans; G20 (a test title) in Q2.23's change, else 2.5's comment rewrite; G21 (no flaw check on `transition-crossfade`) in stage 2.5's spec rework; G22 (a 10 000-character transition ID between clips) in stage 2.5's review. None blocks the start of 2.5's planning, but its plan should include whatever is accepted for it. Resolved 2026-12-02 by the user, as recommended: G18 is stage 2.5's A19 and T33 (real video frames past the end, and before the start for VL1); G19 a known limit stated in VL2; G20 is VL3, in C1; G21 is T34; G22 an attack of 2.5's review. | 2.5 (plan) |
| Q2.25 | How does the golden-frame harness compare and store frames (stage 2.5, LN1, GF2, GF5)? Playwright's own `toMatchSnapshot` compares PNGs with a `threshold` that its documentation defines as a perceived colour difference in YIQ space, not a per-channel difference; Q2.2 chose a per-pixel channel threshold. A harness of our own needs file access and a PNG codec, which the playground's golden group may not import today (`eslint.config.js`, architecture §4). | **Our own comparator over the captured RGBA bytes, an in-house PNG writer and reader on `node:zlib`, and references read and written with `node:fs` and `node:path`**: `eslint.config.js` adds exactly those three Node built-ins to the playground's `golden` group, with lint-rule cases (LN1); no third-party dependency, no manifest change, and architecture §4 is updated after the code lands. It keeps Q2.2's metric exactly, gives reference bytes that depend on the pixels and zlib only, and lets the update command and the statistics live in one place. Alternatives: (a) `toMatchSnapshot`, with the frame encoded to PNG in the page: no lint change and Playwright's update flag and diff images, but Q2.2's metric would change to YIQ, and its default path holds the platform, so references made on Windows are not found on CI's Linux without a path template; (b) our comparator with PNGs encoded and decoded by the page's 2D canvas and only `node:fs` and `node:path` allowed: no zlib, but the reference bytes depend on Chromium's encoder version. Resolved 2026-12-02 by the user, as recommended: our own per-channel comparator and an in-house PNG codec; `node:fs`, `node:path`, and `node:zlib` are to be allowed in the playground's golden-frame tests (LN1), with no new dependency; Playwright's `toMatchSnapshot` is not used. | 2.5 (C4) |
| Q2.26 | May the 76 reference PNGs be committed, and how? They are binary files in the repository. | **Yes, in plain Git**, with a budget enforced by a test (GF12): at most 100 KB each and 3 MB in all (the fixtures are flat colours on a 640-pixel-wide canvas, so most should be a few kilobytes; C5 reports the real sizes), and `*.png binary` in `.gitattributes`, which today has `* text=auto eol=lf` only. No Git LFS: it would need `git-lfs` on every clone and in CI, and a clone without it checks out pointer files that the PNG reader rejects with an obscure error. If the sizes exceed the budget, C5 stops and the Planner cuts the case list. Resolved 2026-12-02 by the user, as recommended: the 76 references are committed in plain Git, at most 100 KB each and 3 MB in all (GF12), with `*.png binary` in `.gitattributes`; no Git LFS. | 2.5 (C5) |
| Q2.27 | When is the second-GPU run (Q2.11), and what if it cannot happen soon? The harness, references, and tests do not wait for it; the tolerance numbers and stage 2.5's Complete do (its exit criteria). | **Run U on an NVIDIA or AMD desktop as soon as C6's commit is available** (the steps are in stage 2.5's plan, *The user's second-GPU run*), and keep stage 2.5 In progress until CAL2 fixes the numbers. If no such desktop is available, the exit criterion's own alternative applies: the user fixes the numbers on SwiftShader and the Intel GPU (GF6's, confirmed by C6's statistics), stage 2.5 closes with them recorded as provisional, and the Planner makes recalibration on a second GPU an exit criterion of Phase 9 stage 9.5, which runs on the phone anyway. A run on the phone in this stage needs an in-page runner in the playground (Playwright's runner drives desktop Chromium), which this plan does not build; if the phone is the only second GPU and the user wants it now, the Planner plans that sub-step. Resolved 2026-12-02 by the user, as recommended: U on the user's NVIDIA or AMD desktop as soon as C6's commit exists; if no desktop GPU is available, stage 2.5 closes with the numbers marked provisional and recalibration becomes an exit criterion of Phase 9 stage 9.5 (added there the same day). | 2.5 (Complete) |
| Q2.28 | Narrow the golden lint group to `tests/golden/`? Stage 2.5's G27: Q2.25 allowed `node:fs`, `node:path`, and `node:zlib` in "the playground's golden-frame tests", but `eslint.config.js` gives the golden group every file under `apps/playground/tests/` and every `*.spec.*` file in the playground, so a spec under `src/` or a future non-golden spec may read and write files too. | **Narrow it:** the three built-ins only for `apps/playground/tests/golden/**`; the other files under `tests/` and `*.spec.*` files keep `@playwright/test` alone. A Coder change to the playground's groups in `eslint.config.js` with `tools/lint/package-boundary.test.ts` cases (accepted in `tests/golden/x.ts`, rejected in `tests/zz.spec.ts` and `src/zz.spec.ts`); architecture §4 follows after it lands. Alternative: accept the wider group, and architecture §4 already says what it covers. Resolved 2026-12-03 by the user, as recommended: the golden group is `apps/playground/tests/golden/**`, with the lint-rule cases; architecture §4 and the test instructions describe it. | Nothing (a Coder change whenever accepted) |
| Q2.29 | Is an NVIDIA or AMD desktop available for the second-GPU run (Q2.11, Q2.27; stage 2.5's G30), and if not, does stage 2.5 close with provisional numbers now? On the Intel GPU the 76 cases differ by at most 2 per channel, with no pixel above the threshold. | **If such a desktop is at hand, run U** (stage 2.5's plan, *The user's second-GPU run*, from `3a2d909` or a later stage 2.5 commit, pushed or copied there) and send back what it lists; CAL2 then fixes the numbers. **If not, say so, and stage 2.5 closes now** with 2 and 0.1 % provisional and both renderer strings recorded, as Q2.27 decided; Phase 9 stage 9.5 already recalibrates. Waiting holds back Phase 5, which needs Phase 2 Complete, and not Phase 3; the Intel margin makes a change of the numbers unlikely. Resolved 2026-12-03 by the user, as recommended: U ran headed on an NVIDIA GeForce RTX 2060 (Direct3D11) at `3a2d909`'s code, 90 passed, no pixel above 2 in any case; CAL2 then gives a threshold of 2 and a share of 0.05 % (stage 2.5 *Result*), which C7 sets. Q2.27's fallback does not apply. | 2.5 (Complete) |
| Q2.30 | Close stage 2.5's known gaps G23 to G31 (stage 2.5 *Result*), and how? | As proposed there: G23 (no sideways check of `oversize`) by stripes across its strip and a new reference, in the next change to the playground's fixtures and no later than Phase 9 stage 9.5; G24 (PNG size bound) closed by `3a2d909`; G25 (`checkFixture`'s write path) and G26 (noise on the reference) accepted; G27 is Q2.28; G28 (question numbers in comments) accepted, rewritten when those files next change; G29 (Phase 1 tags in `core` comments) rewritten when the Phase 1 document is archived; G30 is Q2.29; G31 (CI's Linux SwiftShader) recorded at the first CI run after a push, a failure stopping for the user. Resolved 2026-12-03 by the user, as recommended; each gap's destination is recorded in stage 2.5 *Known gaps* and §7. | Nothing in stage 2.5 |

**Carried past Phase 2 (2026-12-03).** Q2.28 and Q2.30 were the last open questions; the user
answered both on 2026-12-03, as recommended. No question is open, the handoff (§7) lists where
each carried gap closes, and the document is archived.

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
| 2026-12-01 | Stage 2.1 committed (`338d043`, documents `2154271`). Q2.11 and Q2.12 resolved by the user as recommended: stage 2.5 names the second-GPU run and closes G4; G1 to G3 go into stage 2.2; G5 and M4c are known limits. **Stage 2.2 planned** (rules S1–S8, B6–B10, O1–O5, F1–F6, R1–R7, X1–X3, G1–G3, A7–A11, T10–T16; sub-steps C1–C6), waiting for Q2.13 (orientation contract) before C3; Q2.14 (bar colour on white) and Q2.15 (what 2.2 verifies of its golden-frame criterion) block its Complete. |
| 2026-12-01 | Q2.13 to Q2.15 resolved by the user as recommended: the frame source applies a photo's EXIF orientation, a `Rotation` turns clockwise, source correction before clip rotation; `fit`'s bars are the project background colour (specification §1 and §5.2, glossary *Media fit*, architecture §5.2, §7, §8.3, and §9 updated); 2.2 checks against computed pixels and 2.5 adds reference PNGs (note under the exit criteria). **Stage 2.2 In progress**, its plan ready for the Coder with no open question (F4, R7, A9, T13, T15, and the review's mutations follow the answers). |
| 2026-12-01 | **Stage 2.2 Complete:** the frame source interface, the orientation and fit passes with pass-throughs for the later steps, the texture clamp and downscale, textures, draw, and readback in the backend, capture and `source-unavailable` in the protocol, and stage 2.1's G1 to G3 are in `packages/engine/src/` (`81f250e`), and the playground draws its fixture pictures in code and checks them in `sources.spec.ts`. Every exit criterion checked on disk by the Planner; the Reviewer's gate in a fresh clone of `81f250e` passed (4 001 tests; 13 browser specs on SwiftShader and on the Intel GPU), which also closes stage 2.1's uncommitted-tree caveat. One test-import violation, fixed by the Coder in `5e50212`. B7's downscale deviation recorded; known gaps G6 to G12 recorded and Q2.16 opened. Architecture §8.1 to §8.3 and §9, the glossary (*Frame source*, *Diagnostic*), the test instructions, the roadmap, Phase 3's handoff, and AGENTS.md updated. Phase stays In progress; stage 2.3 next. |
| 2026-12-01 | Q2.16 resolved by the user as recommended: G6 and G9 go into stage 2.3, G7 and G12 into stage 2.5's exit criteria, G10 into Phase 6 stage 6.1 (corrected from the provisional 6.3) and Phase 9 stage 9.4, G8 and G11 are known limits. **Stage 2.3 In progress** with its file-level plan (rules CA1–CA8, PR1–PR4, B11–B16, G6, G9, SH1–SH4, TR1–TR4, F7–F9, XF1–XF4, UP1–UP5, A12–A15, T17–T25; sub-steps C1–C7, each a session ending in its checks and a local commit). The first clip's transition is composited in 2.3 (XF1); 2.4's outcome notes it. Q2.17 (catalog shape), Q2.18 (the two presets' look), and Q2.19 (Pan & Zoom without a pass of its own) opened; they block C3 to C6, not C1 and C2. |
| 2026-12-02 | C1 committed (`e9b70f6`); C2 under way. Q2.17 to Q2.19 resolved by the user as recommended: the catalog entry point exports metadata, `isKnownPreset`, and `resolvePanZoom`, programs sit on the renderer side keyed by the same IDs, no parameters, thumbnails, or default durations yet; the crossfade is a linear mix of sRGB values and Zoom In — Center a linear 1.25× zoom about the centre; Pan & Zoom is drawn in the fit step's one draw. Architecture §4, §8.3, and §8.4 describe the contract now; ADR-0007 still holds. **C3 to C7 unblocked**; stage 2.3 has no open question and stays In progress. |
| 2026-12-02 | **Stage 2.3 Complete:** the preset catalog (`@moviemaker/engine/catalog`) and the renderer-side programs of the crossfade and Zoom In — Center, program support in the backend, the shader pass, the program cache and its recovery after a loss, Pan & Zoom drawn in the fit step's one draw, the first clip's crossfade from the project background, the `preset-unavailable` and `preset-program-failed` diagnostics, and stage 2.2's G6 and G9 are in `packages/engine/src/` (`e9b70f6` to `53d6095`), checked in the browser by `presets.spec.ts`. Every exit criterion checked on disk by the Planner; the Reviewer's gate in a fresh clone of `53d6095` passed (4 316 tests; 19 browser specs on SwiftShader and on the Intel GPU). One standards violation (plan tags in new comments), fixed by the Coder in `6c3ce69`, which also pins the crossfade's direction in a unit test and counts the `fit` edge probes (`MIN_FIT_EDGES`); its golden run passed (19). Known gaps G13 to G16 recorded; Q2.20 (`core` types through the catalog entry point) and Q2.21 (the gaps) opened, neither blocking stage 2.4's planning. R7 amended. Architecture §8.1 to §8.4, the glossary's *Diagnostic*, the test instructions, the architecture-docs instructions' status note, the roadmap, and AGENTS.md updated. Phase stays In progress; stage 2.4 next. |
| 2026-12-02 | Q2.20 and Q2.21 resolved by the user as recommended: the catalog entry point re-exports `PresetSlot`, `Rect`, and `MediaFit` as types (CA9); G13 and G14 go into stage 2.4; G15 is a known limit until Phase 8 stage 8.6; G16 is an exit criterion of stage 2.5 (and Phase 9 stage 9.5 for the phone). **Stage 2.4 In progress** with its file-level plan (rules CA9, G13, G14, XF5–XF9, OL1–OL3, UP6, A16–A18, T26–T31; sub-steps C1–C6, each a session ending in its checks and a local commit). The exit criteria gain a note that Q2.15's computed-pixel checks stand for golden frames, and CA9, G13, and G14. No open question. |
| 2026-12-02 | **Stage 2.4 Complete:** transition compositing between two clips (the outgoing and incoming layers each drawn at `t` from their own timing into targets of their own and crossfaded), the catalog entry point's `core` type re-exports (CA9), stage 2.3's G13 (a loss during a compile or a render is answered as a loss) and G14, and a source time of `out − 1` for a video layer that has ended are in `packages/engine/src/` (`36f6bbb` to `11de81e`), with the fixtures `transition-panzoom` and `transition-video` and the browser spec `transitions.spec.ts`. Every exit criterion checked on disk by the Planner; the Reviewer's gate in a fresh clone of `11de81e` passed (4 369 tests; 25 browser specs on SwiftShader and on the Intel GPU); 27 mutations all killed; no remediation needed. One process violation: `cb23cc1` changed `source/`, which the plan kept unchanged, reported but not approved by the user (Q2.22). OL1's sentence on `core`'s limit, T30's margin, and *Files* corrected. Known gaps G17 to G22 recorded; Q2.22 to Q2.24 opened, none blocking stage 2.5's start. Architecture §4 and §8.1 to §8.3, the test instructions, the architecture-docs instructions' status note, the roadmap, and AGENTS.md updated; the glossary unchanged. Phase stays In progress; stage 2.5 next. |
| 2026-12-02 | Q2.22 to Q2.24 resolved by the user as recommended: `cb23cc1`'s end limit in `source/` is ratified and stage 2.4's *Files* annotated; a video layer that starts after `t` draws its first frame (VL1, stage 2.5's first sub-step, with G19's comment and G20's title); G18 and G21 go into stage 2.5's browser checks, G22 into its review, G19's zero-length mapping is a known limit. **Stage 2.5 In progress** with its file-level plan (rules VL1–VL3, A19, A20, T32–T35, LN1, GF1–GF12, SC1–SC4, CAL1–CAL3, PT1, G12's comment rewrite; sub-steps C1–C7, each a session ending in its checks and a local commit, and the user's second-GPU run U). Exit criteria gain VL1 to VL3, G18, G21, and G22. Q2.25 (own comparator and PNG codec, three Node built-ins in the golden group's allowlist) blocks C4; Q2.26 (committing 76 reference PNGs, budget, no LFS) blocks C5; Q2.27 (when the second-GPU run happens, and closing without it) blocks Complete. C1 to C3 may start. |
| 2026-12-02 | C1 committed (`93e9233`); C2 under way. Q2.25 to Q2.27 resolved by the user as recommended: our own per-channel comparator and an in-house PNG codec, with `node:fs`, `node:path`, and `node:zlib` to be allowed in the playground's golden-frame tests and no new dependency (LN1, in C4; architecture §4 updated by P2 after it lands); the 76 references committed in plain Git within GF12's budget, `*.png binary`, no Git LFS (C5); the user's second-GPU run U on an NVIDIA or AMD desktop as soon as C6's commit exists, or else stage 2.5 closes with provisional numbers and Phase 9 stage 9.5 gains the recalibration as an exit criterion (added there). **C4 and C5 unblocked**; no open question; Complete waits for U or the fallback. |
| 2026-12-02 | Stage 2.5 implemented and reviewed: video layers limited to `[in, out)` (VL1), the `engine-video-limits` fixture and the G4, G18, and G21 checks, G12's comment rewrite, and the golden-frame harness with 76 committed references (`93e9233` to `79f0c37`), plus `a5e2ca2`, which makes the `oversize` fixture's strip independent of the GPU's texture limit after it failed on the Intel GPU, and the review's remediation `3a2d909` (2026-12-03; its `pnpm test:golden` 90 passed, as reported). The Coder's gate (4 759 tests; 82 browser tests headless and headed on the Intel GPU) and the Reviewer's in a fresh clone of `a5e2ca2` passed. Intel against the SwiftShader references: largest difference 2, no pixel above the threshold. *Result* recorded with known gaps G23 to G31; Q2.28 (the golden lint group), Q2.29 (the second GPU or a provisional close now), and Q2.30 (the gaps) opened. Exit criteria 3 and 7 wait for the second GPU or Q2.27's fallback, 10 for G22's confirmation, and the stage for `3a2d909`'s checks. **Stage stays In progress.** Architecture §4, §8.2, and §14.2, the test instructions (*Golden frames*), the architecture-docs instructions' status note, the roadmap, and AGENTS.md updated; the glossary unchanged. |
| 2026-12-03 | Q2.29 resolved by the user, as recommended: the second-GPU run U, headed on an NVIDIA GeForce RTX 2060 (`ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 (0x00001F08) Direct3D11 vs_5_0 ps_5_0, D3D11)`) at `3a2d909`'s code, passed 90; its statistics show a largest difference of 2 and no pixel above 2 in any of the 76 cases (G16 and G30 closed). CAL2 on both hardware GPUs gives a threshold of 2 and a maximum share of 0.05 %, which differs from GF6's 0.1 %, so CAL3 requires C7 (the constants, the rename of `PROVISIONAL_TOLERANCE`, two harness tests' values, the comment). The remediation's typecheck, lint, and format checks and G22's worker-side attack are reported (Orchestrator's summary). Exit criteria 7 and 10 hold; 3 is met once C7 lands. **Stage stays In progress** for C7; Q2.28 and Q2.30 stay open and block nothing. Architecture §14.2, the test instructions (*Golden frames*), the roadmap, Phase 9 stage 9.5, and AGENTS.md updated. |
| 2026-12-03 | Sub-step C7 committed (`f652672`): `GOLDEN_TOLERANCE` is 2 per channel and a share of 0.0005 (0.05 %), the harness spec pins 5, 115, and 153 pixels, and no reference changed. The Reviewer's gate in a fresh clone of `54c8312` passed (4 759 tests; 90 browser tests headless on SwiftShader; two share mutations killed; CAL2 recomputed from the two GPUs' data and matching; no hard violation). Exit criteria 1 to 10 checked on disk by the Planner at `54c8312`; G22's browser half recorded as unconfirmed. **Stage 2.5 Complete. Phase 2 Complete (2026-12-03).** Q2.28 and Q2.30 stay open, carried and blocking nothing, so the document is not archived. The handoff now lists what Phases 3 to 5 rely on. The test instructions (*Golden frames*), the roadmap, and AGENTS.md updated; the architecture and the glossary unchanged (§14.2 already states the numbers). |
| 2026-12-03 | Q2.28 and Q2.30 resolved by the user, as recommended: the golden lint group is `apps/playground/tests/golden/**` (G27 closed); G23 goes into the next change to the playground's fixtures, by Phase 9 stage 9.5 at the latest; G25, G26, and G28 are accepted limits; G29 waits for the Phase 1 document's archive; G31 is recorded at the first CI run after the push. G22's browser half runs in the next change that touches `engine-unknown-presets` (the user accepted the default). Each carried gap recorded where it closes: G23 in Phase 9 stage 9.5 and the test instructions (*Golden frames*), G22 in the test instructions (*Engine tests*), G29 in the Phase 1 handoff, G31 in the Phase 3 handoff; G8, G10, G15, and G16 were already in Phase 3 stage 3.2, Phase 6 stage 6.1, Phase 9 stages 9.4 and 9.5, and Phase 8 stage 8.6. Architecture §4 and the test instructions describe the narrowed group. **Document archived (2026-12-03).** |

## 7. Handoff

- **Phase 2 is Complete (2026-12-03), and this document is archived (2026-12-03).** Nothing in
  it is left to implement; the bullets below say what later phases rely on and what they carry.
  Q2.28 and Q2.30 were answered on 2026-12-03 (§5).
- **Read first (for Phases 3 to 5):** architecture §8.1 to §8.4 and §14.2; the test instructions
  (*Engine tests*, *Browser checks*, *Golden frames*); the bullet below; then the stage bullets
  further down for detail, newest first.
- **Do next:** Phase 3 (media and platform) may start now (its handoff: Q3.2 before stage 3.1,
  Q3.4 before 3.2, Q3.3 before 3.3); Phase 4 follows Phase 3's stages 3.2 and 3.5; Phase 5 needs
  Phases 3 and 4 as well as this one.
- **What Phase 2 gives Phases 3 to 5 (2026-12-03; supersedes the stage bullets below where they
  differ).**
  - **The frame source interface** (architecture §8.2): `FrameSource`, `FrameRequest`, and
    `SourceFrame`, types exported from the `@moviemaker/engine` root. Phase 3 stage 3.3's `media`
    implements them structurally without importing `engine`. A request carries the plan's
    resolved media, the fingerprint, `maxSize`, and for video a source time that always lies in
    the layer's `[in, out)` (VL1). Photos come back upright, video frames as coded; a `Rotation`
    turns clockwise (Q2.13; stage 3.2 confirms Mediabunny's, G8); the engine closes every frame,
    sets no timeout, and downscales a frame above `maxSize` on a 2D canvas, a fallback that
    stage 3.3's decoders keep unused by honouring `maxSize` (G7).
  - **`startEngineWorker(port, options)`** from the `engine` root, called by an app's worker
    file; `EngineWorkerOptions` holds `frameSource` (without it every source is unavailable) and
    the development options `allowFrameCapture` and `allowContextLossSimulation`, which a
    production worker leaves off (G10: tested in Phase 6 stage 6.1 and Phase 9 stage 9.4). The
    host speaks the message protocol (`HostMessage`, `WorkerMessage`: `init`, `resize`, `plan`,
    `render`, `capture`; `ready`, `frame-ready`, `frame-skipped` with a `FrameSkipReason`,
    `frame-captured`, `diagnostic`). Phase 4 stage 4.4 and Phase 5 stage 5.2 drive preview through
    `plan` and `render`; Phase 5 stage 5.3's export calls the same `renderFrame` (ADR-0002).
  - **The catalog entry point** `@moviemaker/engine/catalog`: `PRESET_CATALOG`, `getPreset`,
    `isKnownPreset` (the catalog that `core`'s `createCompiler` expects, for Phase 5's store),
    `presetsFor`, `resolvePanZoom`, and the types `PresetMetadata`, `Framing`, `PanZoomFraming`,
    `PresetKind`, with `core`'s `PresetSlot`, `Rect`, and `MediaFit` re-exported (Q2.20, for
    Phase 6 stage 6.3's `ui-kit`). Two presets: `transition.blend.crossfade@1` and
    `panzoom.zoom-in.center@1`.
  - **The golden-frame harness** in `apps/playground/tests/golden/`: `pnpm test:golden` runs 90
    browser tests in six specs, `golden.spec.ts` comparing 76 cases with the SwiftShader
    references within `GOLDEN_TOLERANCE`, 2 per channel and 0.05 %, calibrated on SwiftShader, an
    Intel GPU, and an NVIDIA GPU. A hardware GPU may differ by 2 in almost every pixel and pass;
    anything beyond is a renderer change to explain, not a tolerance to widen.
    `pnpm test:golden:update` writes missing references on SwiftShader only. The frames draw
    through the playground's `fixture-source.ts`, not `media`'s, so stage 3.3's source is checked
    by its own tests. Phase 4 adds nothing here (its audio tests are Vitest). Phase 5 stage 5.4
    adds the export smoke tests, records their command in AGENTS.md *Definition of done* step 4,
    and their conventions in the test instructions.
  - **Carried, with where each closes (the user accepted Q2.28 and Q2.30 on 2026-12-03):** Q2.28
    is done: the golden lint group is `apps/playground/tests/golden/**`. Q2.30's gaps: G23
    (`oversize` blind to a sideways shift; the next change to the playground's fixtures, by Phase 9
    stage 9.5 at the latest, recorded there and in the test instructions), G25 and G26 (accepted
    limits), G28 (`orientation.ts` cites Q2.13; when that file is next edited), G29 (Phase 1 tags
    in `core` comments; when the Phase 1 document is archived, after Phase 6 settles its U3 and
    U4; recorded in the Phase 1 handoff), G31 (CI's Linux SwiftShader has never met the Windows
    references; the first CI run after the user's push is recorded as calibration data, and a
    failure stops for the user rather than widening the tolerance; recorded in the Phase 3
    handoff; *closed 2026-12-08*, every CI run green, the user reports). Also: G16's run of `presets.spec.ts` and `transitions.spec.ts` on the phone (Phase 9
    stage 9.5); G10 (Phase 6 stage 6.1, Phase 9 stage 9.4); G8's rotation check (Phase 3 stage
    3.2); G15 (Phase 8 stage 8.6); G22's browser half, never confirmed (*Result*, criterion 10),
    run once in the next change that touches `engine-unknown-presets` (the user accepted this
    default on 2026-12-03; test instructions, *Engine tests*).
- **What stage 2.5 gives the next stages (2026-12-02):** every video layer's request stays inside
  `[in, out)`, so a plan's layer timing alone never fails a frame. `pnpm test:golden` runs 90
  browser tests (since `3a2d909`) in six spec files: the four computed-pixel specs, `golden.spec.ts` (76 cases
  against `tests/golden/references/`), and `golden-harness.spec.ts`; `pnpm test:golden:update`
  writes missing references on SwiftShader only. **For Phase 3:** the golden frames draw through
  the playground's frame source (`fixture-source.ts`), not `media`'s, so stage 3.3's frame source
  is checked by its own tests. **For Phase 5:** export calls the same `renderFrame`, whose output
  the golden frames cover; export smoke tests have no command yet and are Phase 5's.
  **For Phase 8:** a new preset adds fixtures, cases, and references (test instructions, *Golden
  frames*); a changed look is a new version with references of its own.
- **What stage 2.4 gave the next stages (2026-12-02; the bullet above supersedes it where they
  differ):** `renderFrame` draws every transition whose preset is known with a shader program and
  whose program compiled the same way: the
  incoming layer and then the outgoing one, each through `drawLayer` at the frame's `t` from its
  own timing (the outgoing one cleared to the project background for the first clip, or for a
  missing, unavailable, or text layer drawn as a body segment draws it), into two output-size
  targets, then the shader pass into the output with `u_from` the outgoing picture, `u_to` the
  incoming one, and the transition's progress over its own interval. Both layers' sources come
  from one `sources.load`, the same layer object once; an unknown preset or failed program is the
  incoming layer alone. A video layer's request asks for `out − 1` from the layer's end on and,
  since stage 2.5's VL1 (`93e9233`), `mapping.in` before its start, where it used to throw (G17,
  Q2.23). A frame holds at most five targets. A render that
  throws while the context is lost is answered as the loss (G13). **For 2.5:**
  `transitions.spec.ts` (six tests) beside the other three specs, 25 tests in all; `oracle.ts`'s
  `transitionSides` and its flaws and `browser.ts`'s `mixedView` and `mixed` mode, which a
  reference-image comparison either keeps as a second check or replaces. **For Phase 6:** the
  catalog entry point's `PresetSlot`, `Rect`, and `MediaFit` types (Q2.20).
- **What stage 2.3 gave the next stages (2026-12-02; the bullet above supersedes it where they
  differ):** `renderFrame(plan, t, target, sources,
  options)` draws a body segment's layer through orientation, Pan & Zoom (a region handed to the
  fit draw, `passes/transform.ts`), and fit (`drawLayer` in `render/render-frame.ts`). A
  transition segment whose outgoing side is the background and whose preset has a shader program
  draws the incoming layer into one output-size target, clears a second to the project
  background, and runs the shader pass (`passes/shader.ts`) into the output at
  `progress(t, transition.start, transition.end)`; between the passes, `beforeTransition` (effects,
  clip fade) and `afterTransition` (caption overlay) are pass-throughs. **For 2.4:**
  `backgroundTransitionProgram` returns a program only for a background outgoing side; 2.4 draws
  the outgoing clip layer with `drawLayer` into the second target instead of clearing it, loads
  both layers' sources in one `sources.load`, and gives each layer its own Pan & Zoom progress over
  its own interval (TR1), which is what makes the outgoing clip keep moving; G13 and G14 if
  accepted. Programs come from `target.programs.get(id)`, created on first use and forgotten on a
  loss. *(2026-12-02: stage 2.4's plan fixes this as XF5 to XF9 and OL1 to OL3; Q2.21 accepted G13
  and G14 into it.)* **For 2.5:** `presets.spec.ts`, and `oracle.ts` and `browser.ts` shared by both pixel
  specs (tolerance 2, conditional `fit` edge probes, `fill` crossing probes). **For Phase 6:** the
  catalog entry point (`PRESET_CATALOG`, `getPreset`, `isKnownPreset` for `createCompiler`,
  `presetsFor`, `resolvePanZoom` when a Pan & Zoom preset is applied) and, from stage 2.4, the
  types `PresetSlot`, `Rect`, and `MediaFit` re-exported from it (Q2.20, CA9).
- **What stage 2.2 gave stage 2.3 (2026-12-01; the bullet above supersedes it where they
  differ):** `renderFrame(plan, t, target, sources,
  options)` draws the layer of the segment at `t` (background alone at or after `duration`):
  `sources.load` requests and uploads its frame, then the orientation pass draws it 1:1 with
  `nearest` into a pooled target of the oriented size (the one flip from top-down upload to
  bottom-up target), `beforeFit` runs the stabilization and Pan & Zoom pass-throughs, the fit pass
  clears an output-size target to the project background and draws with `linear` and blending,
  `afterFit` runs the effects, clip-fade, and caption pass-throughs, and the target is read back
  (capture only) and presented (`render/render-frame.ts`, `passes/index.ts`). **For 2.3:** Pan &
  Zoom replaces the `panZoom` pass-through and works on the oriented target, the rotated source
  image of architecture §5.1, before fit, keeping fit's bars (Q2.19, 2026-12-02: it draws nothing
  itself and hands the fit step a region, TR3); the backend's one draw (2×3 matrix,
  filter, blend) is engine code, created lazily and again after a loss, and 2.3's preset programs
  need the same recovery; `renderFrame` does not use the pool's ping-pong pairs yet. **For 2.4:**
  a transition segment draws its incoming layer alone; `sources.load` already takes several layers
  and requests them all before any upload. **For 2.5:** `sources.spec.ts` (its own pixel oracle,
  tolerance 2 per channel) and the capture hook (`globalThis.moviemakerPlayground.capture(t)`, X1),
  which can also close 2.1's G4; the `VideoFrame` format differs by GPU (`BGRA` on SwiftShader,
  `RGBA` on the Intel GPU); G7 and G12, now its exit criteria (Q2.16). **For Phase 3 stage 3.3:**
  the `FrameSource` contract (architecture §8.2).
- **What stage 2.1 gave stage 2.2 (2026-12-01; the bullet above supersedes it where they
  differ):** a frame is `renderFrame(plan, t, target)`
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
