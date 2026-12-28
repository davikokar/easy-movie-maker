---
description: "Testing conventions for the audio package: mixer, mix feed, preview host, and preview clock in Node."
applyTo: "packages/audio/**/*.test.ts"
---

# Test conventions: audio

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## Audio tests

Established by the mixer and mix feed tests in `packages/audio/src/` (Phase 4 stage 4.2), the
preview host's (stage 4.3), and the preview clock's (stage 4.4). They run in Node with Vitest,
in `pnpm test`, like every unit test; the preview host and the preview clock in Chrome are
`mix-preview.spec.ts` and `preview-clock.spec.ts` (*Playback tests in Chrome*). The helpers named here are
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
