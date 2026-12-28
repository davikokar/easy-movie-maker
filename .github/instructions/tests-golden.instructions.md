---
description: "Testing conventions for the browser specs that check rendered pixels and the golden frames with their reference images."
applyTo: "apps/playground/tests/golden/**"
---

# Test conventions: golden frames and browser checks

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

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
