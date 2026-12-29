---
description: "Testing conventions for the engine package's Node tests and the playground's fixtures."
applyTo: "packages/engine/**/*.test.ts, apps/playground/src/fixtures.test.ts, apps/playground/src/fixture-patterns.test.ts"
---

# Test conventions: engine

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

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
- **The export's frame renderer** (`render/frame-renderer.test.ts`, Phase 5 stage 5.3) runs over the
  same kind of fake GPU. Its tests check that each `VideoFrame` is made in the task that drew it, that
  problems are listed once per plan, that a throw becomes a `failed` answer, and that a frame it cannot
  hand over is closed once.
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
