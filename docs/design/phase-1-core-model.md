# Phase 1 — Core Model and Edit Plan

**Status:** In progress (started 2026-11-27) · Part of the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Build `packages/core`: the project model, its schema, timing, commands with undo, and the edit plan
compiler. Everything is pure and covered by unit tests.

**In scope:** the walking-skeleton subset (architecture §16): photo and video clips (add, reorder,
trim, change duration), a crossfade transition, one Pan & Zoom preset, one music track, and the
serialization that save and open need.

**Out of scope:** captions, narration, text clips, effects, fades, speed, split, Fit to Music,
clipboard, and relink. Phase 8 adds them. The schema may already describe them (Q1.1).

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 1.1 | Time and sequence timing | Complete (2026-11-27) — exit criteria checked on disk by the Planner; the gate run after the review fixes rests on the Coder's report (stage 1.1 *Check of the exit criteria*) |
| 1.2 | Project model, schema, and serialization | Not started — next; blocked by Q1.1, Q1.2, and Q1.4 |
| 1.3 | Commands and history | Not started |
| 1.4 | Edit plan compiler | Not started |

## 3. Stages

### 1.1 Time and sequence timing

- **Outcome:** the `Micros` type, rational frame rates, export frame time
  `round(n × 1 000 000 × den / num)`, effective duration `round((out − in) / speed)`, the source-time
  mapping, derived clip starts and movie duration, and the minimum clip duration rule with its
  provisional 0.1 s margin (architecture §5.1, §5.2, §7;
  [ADR-0003](../adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md)).
- **Owner:** Coder; Planner for the documents after it lands.
- **Exit criteria:**
  - One function computes effective duration and one computes the source-time mapping. Every later
    package uses them. (Checked in this stage: each exists once in `core` and is exported from
    `@moviemaker/core`; no other file in `core` divides or multiplies a time by a speed. The
    second sentence is checked by the reviews of later phases.)
  - Unit tests cover 30000/1001 frame times, rounding at speed ≠ 1, the first-clip transition not
    shifting timing, and transitions overlapping the outgoing clip.
  - *Added 2026-11-27 with the plan below:* the rounding and validation rules R1 to R6 are each
    pinned by at least one test, including a tie that tells half-up from half-even and a frame
    time whose intermediate product exceeds `Number.MAX_SAFE_INTEGER`.
  - *Added 2026-11-27:* the stage adds no model type, schema, dependency, or configuration change:
    only the files listed under *Files*.
  - *Added 2026-11-27:* the gate in AGENTS.md *Definition of done* passes, run once by the Coder
    over the finished stage and reported with each command and its output.

#### Plan (2026-11-27)

**Why the stage is not blocked.** Checked against §5 and the sources, not assumed:

- §5 gives Q1.1, Q1.2, and Q1.4 to stage 1.2, Q1.5 to 1.3, and Q1.3 to 1.4. None names 1.1.
- Everything 1.1 computes is fixed by documents in force: `Micros` (architecture §5.2), rational
  frame rates and the frame-time formula (§5.1), effective duration and the single function for it
  and the source-time mapping (§5.1), the mapping formula `in + round((t − clipStart) × speed)`
  (§7), derived starts and the end of the movie (§5.2), and the minimum clip duration with its
  provisional 0.1 s margin (§5.2, specification §5.1), all as in
  [ADR-0003](../adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md).
- 1.1 needs no project model type (the functions take small structural inputs, below), so the
  answers to Q1.1 and Q1.2 cannot change it; no third-party import, so not Zod (Q1.4); no ID
  (Q1.5); no audio (Q1.3).
- What the documents leave open is local to the one function ADR-0003 requires: which rounding
  `round` means, what happens at the exclusive out point, and how invalid input fails. Derived
  times are never stored, so these choices change no file format. They are decided here (§4).
- The margin is provisional, and confirming it is an open product decision (specification §9,
  *Fit to Music*). It lives in one constant, so the answer changes one line; it does not block.

**Files.** All new files are under `packages/core/src/timing/`; tests are colocated
(test instructions). Kebab-case file names, like `tools/lint/`.

| File | Contents |
|---|---|
| `packages/core/src/timing/errors.ts` | `TimingError`, `TimingErrorCode` |
| `packages/core/src/timing/micros.ts` | `Micros`, and the internal checks that a value is a non-negative safe integer (not re-exported from the package) |
| `packages/core/src/timing/frame-rate.ts` | `FrameRate`, `frameTime` |
| `packages/core/src/timing/source-time.ts` | `SourceTimeMapping`, `effectiveDuration`, `toSourceTime` |
| `packages/core/src/timing/sequence.ts` | `ClipTiming`, `SequenceTiming`, `sequenceTiming`, `MINIMUM_CLIP_MARGIN`, `minimumClipDuration`, `MinimumDurationViolation`, `minimumDurationViolations` |
| `packages/core/src/timing/index.ts` | re-exports the public API below |
| `packages/core/src/timing/frame-rate.test.ts`, `source-time.test.ts`, `sequence.test.ts`, `micros.test.ts` | the tests below |
| `packages/core/src/index.ts` (modify) | also re-exports `./timing/index`; `PACKAGE_NAME` stays |
| `packages/core/src/index.test.ts` (modify) | one added test: the entry point exposes the stage 1.1 functions |

Constraints from Phase 0 (§4): source imports only relative paths inside `src/`, nothing else; no
DOM, Node, `crypto`, `structuredClone`, or `TextEncoder` (none typechecks in `core` source).
`BigInt` is part of the ES2023 library and needs no import, if the Coder wants it for R1. Tests
import only `vitest` and relative paths inside `src/`, use integer microseconds, and assert one
behaviour each. No change to any `package.json`, tsconfig, `eslint.config.js`, or
`vitest.config.ts` is needed: `src/**/*.test.ts` already matches nested folders. Files created on
Windows may get CRLF; `pnpm format` fixes them (AGENTS.md *Environment*).

**Public API** of `@moviemaker/core` after this stage. Names follow the glossary (*Effective
duration*, *Source time / timeline time*, *Transition*, and, added with this plan, *Movie
duration* and *Minimum clip duration*). Signatures are the contract; the bodies are the Coder's.

```ts
type Micros = number;                                       // integer microseconds (architecture §5.2)
interface FrameRate { readonly num: number; readonly den: number }
function frameTime(frame: number, rate: FrameRate): Micros; // export frame n

interface SourceTimeMapping { readonly in: Micros; readonly out: Micros; readonly speed: number }
function effectiveDuration(mapping: SourceTimeMapping): Micros;
function toSourceTime(mapping: SourceTimeMapping, clipStart: Micros, timelineTime: Micros): Micros;

interface ClipTiming { readonly effectiveDuration: Micros; readonly transitionInDuration: Micros }
interface SequenceTiming { readonly clipStarts: readonly Micros[]; readonly movieDuration: Micros }
function sequenceTiming(clips: readonly ClipTiming[]): SequenceTiming;

const MINIMUM_CLIP_MARGIN: Micros;                          // 100_000, provisional (spec §5.1, §9)
function minimumClipDuration(transitionInDuration: Micros, nextTransitionInDuration: Micros): Micros;
interface MinimumDurationViolation { readonly index: number; readonly effectiveDuration: Micros; readonly minimum: Micros }
function minimumDurationViolations(clips: readonly ClipTiming[]): readonly MinimumDurationViolation[];

class TimingError extends RangeError { readonly code: TimingErrorCode }
type TimingErrorCode =
  | 'not-integer' | 'negative' | 'unsafe-integer' | 'invalid-range'
  | 'invalid-speed' | 'invalid-frame-rate' | 'outside-clip' | 'transition-exceeds-clip';
```

`transitionInDuration` is the duration of the clip's incoming transition, 0 without one. It is
deliberately not called `transitionIn`, the model's name for the whole transition object, so a
model clip cannot be passed where `ClipTiming` is expected by accident.

**Rounding and validation rules.** Every rounded quantity in this stage is non-negative, so
*half-up* (ties toward +∞) and half away from zero coincide; negative inputs never reach rounding.

- **R1 — frame time.** `frameTime(n, { num, den })` is the exact rational
  `n × 1 000 000 × den / num`, rounded to the nearest integer, ties up. Exact means no
  floating-point error at any step, even when the intermediate product exceeds
  `Number.MAX_SAFE_INTEGER`, as long as the result is a safe integer. `n` is a non-negative safe
  integer; `num` and `den` are positive safe integers (`invalid-frame-rate` otherwise); a result
  above `Number.MAX_SAFE_INTEGER` is `unsafe-integer`.
- **R2 — effective duration.** `q = (out − in) / speed`, evaluated as one IEEE-754 double
  division; the result is the nearest integer to `q`, ties up. Not an exact rational, because
  `speed` is a `number` in the model (architecture §5.2); one correctly rounded division gives the
  same value on every JavaScript engine, and at speed 1 it is `out − in` exactly. `in` and `out`
  are non-negative safe integers with `out ≥ in` (`invalid-range` otherwise); `speed` is finite and
  greater than 0 (`invalid-speed` otherwise); a result above `Number.MAX_SAFE_INTEGER`, including
  an infinite `q`, is `unsafe-integer`. A result of 0 is valid here; the minimum clip duration
  rule reports it.
- **R3 — source-time mapping.** For `clipStart ≤ t < clipStart + effectiveDuration(mapping)`,
  `p = (t − clipStart) × speed` as one double multiplication, `offset` = nearest integer to `p`,
  ties up, and the result is `min(in + offset, out − 1)`. The clamp keeps the result inside
  `[in, out)`: without it, at speeds below 1 the last microseconds of a clip can round to `out`,
  which is outside the range. A `t` outside the clip is `outside-clip`, so a clip with effective
  duration 0 maps no time. At speed 1 the result is `in + (t − clipStart)` exactly.
- **R4 — sequence timing.** `clipStarts[0] = 0` and
  `clipStarts[i] = clipStarts[i−1] + effectiveDuration[i−1] − transitionInDuration[i]`;
  `movieDuration = clipStarts[last] + effectiveDuration[last]`, and 0 for an empty sequence. The
  first clip's transition never enters the arithmetic. Integer arithmetic only, so exact; any
  intermediate or result above `Number.MAX_SAFE_INTEGER` is `unsafe-integer`.
  `transition-exceeds-clip` is thrown when a clip's transition is longer than the clip itself (the
  first clip included) or, from the second clip on, longer than the preceding clip. That keeps
  `clipStarts` non-decreasing and every clip ending by `movieDuration`. Equal is allowed.
- **R5 — minimum clip duration.** `minimumClipDuration(a, b) = a + b + MINIMUM_CLIP_MARGIN`, with
  `MINIMUM_CLIP_MARGIN = 100_000`. `minimumDurationViolations` reports, in index order, every clip
  whose effective duration is below `minimumClipDuration(transitionInDuration[i],
  transitionInDuration[i+1] or 0)`. The first clip's transition from the project background counts
  as its incoming transition (specification §1.1, §5.1); the last clip has no following
  transition. It returns data and never throws for a rule violation, even one that would make
  `sequenceTiming` throw, because commands (1.3) scale transitions with a notice and the compiler
  (1.4) clamps with a diagnostic. `sequenceTiming` does not apply this rule.
- **R6 — validation.** Every `Micros` argument and field must be a safe integer (`not-integer` for
  a fraction, `NaN`, or an infinity; `unsafe-integer` beyond `Number.MAX_SAFE_INTEGER`) and not
  negative (`negative`). `-0` is accepted as 0, and no function returns `-0`. The checks run in the
  order integer, safe range, sign, so `-(2^53)` is `unsafe-integer` and `-1.5` and `-Infinity` are
  `not-integer` (§4, *added 2026-11-27 after the review*). Errors are
  `TimingError` instances with one of the codes above. They mark programming errors: by 1.2 the
  schema validates loaded files, and from 1.3 commands keep the model valid.

**Not in this stage.** Proportional scaling of transitions (1.3, which the compiler's clamp in 1.4
reuses), conversions between seconds and microseconds (added with their first user, through these
modules, as ADR-0003 requires), the inverse mapping from source to timeline time, audio clip
timing, and any model type. The speed range the product allows is a Phase 8 decision (speed is
outside the skeleton); 1.1 accepts any finite positive speed.

**Unit tests** (Vitest, Node environment). Values are microseconds.

- `frame-rate.test.ts`
  1. 30000/1001: frames 0, 1, 2, 3 are 0, 33 367, 66 733, 100 100.
  2. 30000/1001: frame 29 999 is 1 000 966 633 and frame 30 000 is 1 001 000 000.
  3. 24000/1001 frame 1 is 41 708; 60000/1001 frame 1 is 16 683; 25/1 frame 7 is 280 000.
  4. Tie, half-up (R1): 128/1 frame 1 is 7 813 (half-even would give 7 812).
  5. Exact beyond 2^53 (R1): 30000/1001 frame 40 883 594 174 is 1 364 149 258 939 133.
     *Corrected 2026-11-27 after the review:* the plan first named frame 9 000 000 001
     (300 300 000 033 367). Its product exceeds 2^53, but the double formula
     `Math.round(n × 1 000 000 × den / num)` also gives 300 300 000 033 367, so the test passed
     with doubles and did not pin exactness. For frame 40 883 594 174 the double formula gives
     1 364 149 258 939 134. The frame 9 000 000 001 test is kept as a second value.
  6. Frames 0 to 10 000 at 30000/1001 are strictly increasing.
  7. A result above `Number.MAX_SAFE_INTEGER` is `unsafe-integer`.
  8. A negative or fractional frame, and `num` or `den` of 0, negative, or fractional, are rejected
     with their codes.
- `source-time.test.ts`
  1. Speed 1: effective duration is `out − in`.
  2. Speed 2: 6 000 000 of source is 3 000 000 (specification §1.1's example).
  3. Tie, half-up (R2): 5 at speed 2 is 3.
  4. Speed 1.5: 1 000 000 is 666 667; speed 0.5: 3 is 6.
  5. Zero length (`in == out`) is 0, and `Object.is` with 0 holds.
  6. Speed extremes: 2^20 on 1 000 000 is 1; `Number.MAX_VALUE` is 0; 2^−20 on 1 000 000 is
     1 048 576 000 000; `Number.MIN_VALUE` on 1 is `unsafe-integer`.
  7. Large: `in` 0, `out` `Number.MAX_SAFE_INTEGER`, speed 1 is `Number.MAX_SAFE_INTEGER`; the
     same range at speed 0.5 is `unsafe-integer`.
  8. `out < in` is `invalid-range`; a negative `in`, a fractional `out`, and an unsafe `out` are
     rejected with their codes; speed 0, −1, `NaN`, and `Infinity` are `invalid-speed`.
  9. Mapping at speed 1 is `in + (t − clipStart)` for every `t` of a short clip.
  10. Mapping at speed 2: `in` 1 000, `clipStart` 500, `t` 503 is 1 006.
  11. Tie, half-up (R3): speed 0.5, `in` 100, `out` 110, offset 5 is 103.
  12. Clamp (R3): `in` 0, `out` 1, speed 0.5 (effective duration 2), offset 1 is 0.
  13. For speeds 0.25, 0.5, 1/3, 1.5, 2, and 3, the last microsecond of the clip maps inside
      `[in, out)`.
  14. `t` one microsecond before the clip, `t` at its end, and any `t` on a zero-length clip are
      `outside-clip`.
- `sequence.test.ts`
  1. An empty sequence: no starts, movie duration 0.
  2. Hard cuts: 3 s, 2 s, 4 s start at 0, 3 s, 5 s; movie duration 9 s.
  3. The first clip's transition does not shift timing: 3 s with a 1 s transition, then 2 s,
     gives the same starts and movie duration as without it.
  4. A transition overlaps the outgoing clip: 3 s, then 2 s with a 0.5 s transition, start at 0
     and 2.5 s; movie duration 4.5 s.
  5. Specification §1.1's example: four 3 s photos and one 4 s video with 1 s transitions at all
     four edit points last 12 s.
  6. A transition equal to the preceding clip is accepted; one microsecond longer, or longer than
     its own clip (the first clip's too), is `transition-exceeds-clip`.
  7. Durations summing to `Number.MAX_SAFE_INTEGER` are accepted; one more is `unsafe-integer`.
  8. Negative and fractional durations are rejected with their codes.
  9. `minimumClipDuration(1 500 000, 1 000 000)` is 2 600 000 (specification §1.1's example), and
     with no transitions it is `MINIMUM_CLIP_MARGIN`, 100 000.
  10. A clip exactly at its minimum is not reported; one microsecond shorter is reported with its
      index, effective duration, and minimum.
  11. The first clip's own transition counts as incoming; the last clip has no following
      transition.
  12. A zero-length clip is reported; an empty sequence reports nothing.
  13. A transition longer than its clip is reported as a violation, not thrown.
- `micros.test.ts`: the shared checks of R6, if the Coder keeps them in `micros.ts`
  (`-0` accepted, `NaN`, `Infinity`, fractions, and unsafe integers rejected with their codes).
- `index.test.ts`: the entry point exposes `frameTime`, `effectiveDuration`, `toSourceTime`,
  `sequenceTiming`, `minimumClipDuration`, and `minimumDurationViolations`.
- *Added 2026-11-27 after the review* (the Reviewer's findings are in *Check of the exit criteria*
  below): `-0` inputs that would return `-0` without the normalisation they test (an `out` of
  `-0` in `effectiveDuration`, an `in` and `t` of `-0` in `toSourceTime`, a clip of `-0` in
  `minimumDurationViolations`), and `-0` in `frameTime` and `sequenceTiming`; the validation
  order of R6 (`-(2^53)`, `-Infinity`, `-1.5`); `frameTime` at exactly
  `Number.MAX_SAFE_INTEGER` and one above it, and the last safe frame of 1/1; a transition equal
  to its own clip; sequence test 13 split into a test that `minimumDurationViolations` reports
  and one that `sequenceTiming` throws; and the loop tests (frame-rate 6, source-time 9 and 13)
  listing every failing value.

**What stage 1.2 maps onto it** (so 1.1 does not decide the model):

- A photo or text clip's `ClipTiming.effectiveDuration` is its `duration`; a video clip's is
  `effectiveDuration(clip)`, since `in`, `out`, and `speed` match `SourceTimeMapping`
  structurally. If `schemaVersion` 1 has no `speed` (Q1.1, skeleton subset), 1.2 passes
  `{ in, out, speed: 1 }`.
- `transitionInDuration` is `clip.transitionIn?.duration ?? 0`.
- `Micros` moves nowhere: the model types of 1.2 import it from `timing/`.
- Music and narration clips have no speed; their timing is 1.2's and 1.4's, from `in` and `out`.

**Gate and review.** The Coder is the sole implementer and owns the whole gate: after the stage is
finished, once, from the repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`,
`pnpm test`, `pnpm test:golden`, and `pnpm build`, each reported with its output. Its own
intermediate runs of typecheck and unit tests are allowed. The gate must not run at the same time
as the gate of Phase 0 Q0.15's change, which is in `tools/lint/` and `eslint.config.js`; stage 1.1
starts after that change has landed, or its gate waits for it. The Reviewer then checks: that
R1 to R6 are implemented as written and each is pinned by a test (the tie cases above tell
half-up from half-even); that the frame-time test beyond 2^53 is exact; that effective duration
and the mapping each exist once; that `core` source has no import but relative paths inside
`src/` and no DOM, Node, `crypto`, `structuredClone`, or `TextEncoder`; that no model type,
schema, or dependency was added; that names match the glossary; and the gate output.

**Documents.** No architecture trigger fires: §5.1 already says one function computes effective
duration and the mapping, and R1 to R6 refine `round` inside it without changing the model, the
edit plan, or a file format. One clause was added to architecture §7 with this plan anyway: the
mapping is limited to `out − 1`. The `[in, out)` convention of ADR-0003 implies it, and without
the clause this plan would contradict the architecture's formula. No ADR: the choices are local
to the function ADR-0003 requires and are reversible without touching stored data. The glossary
gains *Movie duration* and *Minimum clip duration* with this plan. After the stage lands, the Planner checks the exit criteria on
disk, marks it Complete, records the first real unit tests in the test instructions (their banner
says only placeholder tests exist; naming and layout conventions are added by the change that
writes the first real test), updates AGENTS.md *Current phase*, and notes the gate in repository
memory.

#### Check of the exit criteria (2026-11-27)

Read on disk by the Planner in the working tree on top of `84e88ce` (the stage's code, which the
Orchestrator commits next); the Planner ran no build or package script. One arithmetic check was
run with Node outside any script (below).

- **Review, before the fixes, independent of the Coder.** The Reviewer checked R1 to R5 against
  `BigInt` references outside the repository (R1 over 302 000 cases, no mismatch; R2 to R5
  verified) and ran the 114 timing tests in a temporary copy. It accepted the Coder's first gate
  report and found: R1's exactness was not pinned (the frame 9 000 000 001 test passes with
  doubles); a `-0` leaked through `MinimumDurationViolation.effectiveDuration` (R6); some `-0`
  tests could not fail; the order of the validation checks for a negative unsafe value was
  undecided; some boundaries were untested; one test asserted two behaviours; the loop tests did
  not say which value failed; and one comment restated the code.
- **Fixes, by the Coder; not re-reviewed or re-run by anyone else.** Frame 40 883 594 174 added
  (test 5 above), shown by the Coder to fail when `frameTime` uses doubles; `+ 0` in
  `minimumDurationViolations`, with a test the Coder showed to fail without it; the validation
  order pinned as it was (§4); the boundary, split, and loop changes listed under *Unit tests*;
  the comment removed.
- **Criterion 1, met on disk.** `effectiveDuration` and `toSourceTime` are defined once, in
  `timing/source-time.ts`, re-exported by `timing/index.ts`, and `src/index.ts` adds
  `export * from './timing/index'`. `source-time.ts` is the only file in `core` source that
  multiplies or divides by `speed` (searched: elsewhere `speed` appears only in the error code
  `invalid-speed` and in tests). `toSourceTime` takes its duration from `effectiveDuration`.
- **Criterion 2, met on disk.** 30000/1001 frame times (frame-rate tests 1, 2, 5, 6), rounding at
  speed 1.5, 2, and 0.5 (source-time 2 to 4, 10, 11), the first clip's transition not shifting
  timing (sequence 3), and a transition overlapping the outgoing clip (sequence 4).
- **Criterion 3, met on disk.** R1: the 128/1 tie (7 813), frame 40 883 594 174, the safe-range
  boundaries, the frame and frame-rate codes. R2: the 5-at-speed-2 tie (3), speed extremes, an
  infinite quotient as `unsafe-integer`, the range and speed codes, 0 as a valid result. R3: the
  speed-0.5 tie (103), the clamp to `out − 1`, every microsecond of six speeds inside `[in, out)`,
  `outside-clip` at both ends and on a zero-length clip. R4: starts and movie duration, equal and
  one-longer transitions against the preceding and the own clip, the first clip included, the
  `Number.MAX_SAFE_INTEGER` sum. R5: the 2 600 000 example, the margin, the minimum exactly and one
  below, both neighbouring transitions, index order, a violation as data where `sequenceTiming`
  throws. R6: `-0` accepted (`micros.test.ts`), `-0` never returned by `frameTime`,
  `effectiveDuration`, `toSourceTime`, `sequenceTiming`, or `minimumDurationViolations`, the codes
  of each kind of bad value, the validation order, and `TimingError` as a `RangeError` named
  `TimingError` (`micros.test.ts`; the error assertions in the other three files match `name` and
  `code`). Checked by reading: the `-0`
  tests of `effectiveDuration`, `toSourceTime`, and `minimumDurationViolations` fail if the
  `+ 0` they protect is removed; those of `frameTime` and `sequenceTiming` cannot fail against the
  current code (`BigInt` has no `-0`, and clip starts are built from a literal 0), so they guard a
  rewrite rather than today's code. Checked by arithmetic (Node, `BigInt` against the double
  formula): frame 40 883 594 174 at 30000/1001 is 1 364 149 258 939 133 exactly and
  1 364 149 258 939 134 in doubles; frame 9 000 000 001 is 300 300 000 033 367 both ways; frame
  2^52 at 1 000 000/2 is 2^53, one above `Number.MAX_SAFE_INTEGER`.
- **Criterion 4, met on disk.** `git status` shows `packages/core/src/index.ts` and
  `index.test.ts` modified and ten new files under `packages/core/src/timing/`, exactly the
  *Files* table; no `package.json`, tsconfig, `eslint.config.js`, `vitest.config.ts`, or lockfile
  change. `core` source imports only relative paths inside `src/`, tests also `vitest`, and no
  file uses `crypto`, `structuredClone`, or `TextEncoder` (searched; `document` appears only in
  the existing test that asserts it is absent). `MINIMUM_CLIP_MARGIN` is 100 000 in one place.
- **Criterion 5, the Coder's report only.** Run once by the Coder after the fixes, from the
  repository root, all exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`
  (16 files, 2281 tests, 128 of them in `core`), `pnpm test:golden`, and `pnpm build`. Counted on
  disk, matching: 16 test files; 125 timing tests (24 in `frame-rate.test.ts`, 21 in
  `micros.test.ts`, 41 in `source-time.test.ts`, 39 in `sequence.test.ts`) plus 3 in
  `index.test.ts` make 128; 2281 = 2155 after Phase 0 Q0.15 + 126 new.
- **Verdict.** Every criterion holds on what can be read; the stage is Complete. Criterion 5 asks
  for the Coder's run by its own wording, and the plan gave the whole gate to the Coder. What no
  one but the Coder has observed is that the fixed tests pass. The next gate run over `core`
  re-runs all 128; if a timing test fails there, this stage reopens.

### 1.2 Project model, schema, and serialization

- **Outcome:** TypeScript types for architecture §5.2, a runtime schema that validates a loaded
  file, `schemaVersion` 1, an empty migration chain with its test harness, newer-major files flagged
  read-only, and pure functions that turn a revision into `.mmproj` JSON and back (§5.3, §6.1).
  File I/O stays out of `core`.
- **Owner:** Coder; Planner for the architecture update.
- **Depends on:** 1.1.
- **Exit criteria:**
  - A round trip (serialize, parse, validate) returns an equal project.
  - An unknown preset ID survives load and save (test instructions).
  - An invalid file is rejected with a typed error naming the failing path.
  - A file with a newer major `schemaVersion` loads as read-only with a reason.
  - The `Asset` entity's fields (Q1.2) are added to architecture §5.2 in the same change.

### 1.3 Commands and history

- **Outcome:** a command type that takes a revision and returns a new immutable revision, an undo and
  redo stack with structural sharing, and transient revisions for gestures (architecture §6). The
  skeleton commands: add clips, remove clips, reorder, trim, change duration, set transition, set
  Pan & Zoom, and add, move, and trim a music clip. A trim or duration change that breaks the minimum
  duration scales both transitions of the clip proportionally and returns a notice.
- **Owner:** Coder.
- **Depends on:** 1.2.
- **Exit criteria:**
  - Every command has an undo test (test instructions).
  - A gesture of many transient updates followed by one commit is one undo step.
  - Proportional transition scaling is pinned by tests, including the first clip's transition.
  - Commands return notices as data; `core` never formats UI text.

### 1.4 Edit plan compiler

- **Outcome:** a pure, memoized `compile(revision, mode)` producing visual segments (clip layer,
  transition segments with the outgoing layer, the project background for the first clip), audio
  segments with gain envelopes (music; embedded video audio per Q1.3), the movie duration, and
  diagnostics (architecture §7; [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md)).
  The plan is plain serializable data. `mode` selects proxies or originals, both resolved through
  an injected asset resolver.
- **Owner:** Coder.
- **Depends on:** 1.3.
- **Exit criteria:**
  - Segments never overlap and cover the movie without gaps.
  - The compiler clamps a too-long transition and reports a diagnostic.
  - A missing asset and an unknown preset each produce a diagnostic and a neutral fallback, never
    an exception.
  - The plan passes `structuredClone` unchanged.
  - Compiling the same revision twice returns the same object (memoization).

## 4. Decisions already taken

- The model, timing, and anchors follow architecture §5 and ADR-0003, ADR-0004.
- The runtime schema library is Zod or similar (architecture §5.3), subject to Q1.4.
- File reading and writing belong to `platform`; `core` only serializes.

Settled by Phase 0 (complete 2026-11-27) and binding here; see
[Phase 0](phase-0-workspace-scaffold.md) and architecture §4:

- `core` source compiles with `lib: ["ES2023"]` and no ambient types, so no DOM or Node global is
  declared there: `crypto`, `structuredClone`, and `TextEncoder` do not typecheck in `core`
  source. This settles the technical side of Q1.5: an injected ID generator is the only option
  that compiles. `core` tests get Node's types, so the `structuredClone` check of 1.4 works in a
  test.
- `core` source may import no bare specifier but its own entry point; its tests may also import
  `vitest`. Adding Zod (Q1.4) therefore also adds `zod` to `core`'s source allowlist in
  `eslint.config.js` and to `core`'s `package.json`, with the licence check of ADR-0006. Whether
  Zod's type declarations compile without the DOM library is checked when it is added.
- Tests are colocated under `packages/core/src/`, and a file there imports by path only inside
  `src/` (Phase 0 Q0.13). Fixtures, such as stored project files for migration tests, therefore
  live under `src/`. `node:fs` is not on the test allowlist, and no tsconfig sets
  `resolveJsonModule`, so stage 1.2 decides how a test reads a fixture; allowing either is a
  configuration change named in that stage's plan.
- No CI yet; the workflow is added once this phase has real tests (Phase 0 Q0.4). When exactly is
  Q1.6.

Taken by the Planner while planning stage 1.1 (2026-11-27); none changes the model, the edit
plan, or a file format, so the user may revisit any of them without a migration:

- **Timing functions take small structural inputs** (`SourceTimeMapping`, `ClipTiming`), not
  model types. Why: Q1.1 and Q1.2 are open, and 1.1 must not decide the model; 1.2 maps the model
  onto them (stage 1.1 *What stage 1.2 maps onto it*).
- **`round` means half-up** (ties toward +∞) everywhere in timing. Why: every rounded quantity is
  non-negative, so it equals the "round half away from zero" a reader expects from ADR-0003's
  `round`, and it is what JavaScript's built-in rounding does for non-negative numbers, so a
  hand-computed check agrees. Half-even avoids a bias of at most 0.5 µs per tie, which no timing
  here accumulates enough to matter.
- **Frame time is exact; effective duration and the mapping use one double operation each**
  (R1 to R3). Why: a frame rate is a rational of integers, so exactness is possible and keeps long
  exports drift-free; `speed` is a `number` in the model, so the closest reproducible definition is
  one correctly rounded IEEE-754 operation.
- **The mapping is clamped to `out − 1`** (R3). Why: `out` is exclusive, and without the clamp the
  last microseconds of a clip below speed 1 can round to `out`, outside the range. Architecture §7
  gave the unclamped formula and now names the limit (added with this plan).
- **Invalid input throws a `TimingError` with a code; the minimum clip duration rule returns data**
  (R4 to R6). Why: invalid input is a programming error once the schema (1.2) and commands (1.3)
  exist, while a rule violation is an expected state that commands and the compiler handle
  differently.
- **The margin is one constant, `MINIMUM_CLIP_MARGIN`, 100 000 µs.** Why: it is provisional, and
  confirming it is an open product decision (specification §9, *Fit to Music*).

Taken by the Planner after the review of stage 1.1 (2026-11-27):

- **A `Micros` value is checked for being an integer, then for the safe range, then for its
  sign** (R6). So `-(2^53)` is `unsafe-integer`, and `-1.5` and `-Infinity` are `not-integer`.
  The Reviewer found the order undecided; it is pinned as the code already had it. Why: each check
  then needs only the one before it (`Number.isInteger`, then `Number.isSafeInteger`, then the
  sign), and the order changes only which code a programming error reports, never whether it is
  reported, so the cheapest consistent order wins. A test pins it so that it does not change
  silently.

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q1.1 | Does `schemaVersion` 1 contain the full model in architecture §5.2, or only the skeleton subset? | The full model. Phase 8 then adds commands, not migrations, and the first saved files stay readable. | 1.2 |
| Q1.2 | What fields does `Asset` have? Architecture §6.1 lists them in prose only. | ID, kind (photo, video, audio), fingerprint, original file name, probed metadata, and last known location per platform. Add the type to architecture §5.2. | 1.2 |
| Q1.3 | Does the skeleton include embedded video audio, at speed 1 only? | Yes. It is cheap once the mixer exists, and it exercises the transition crossfade and A/V sync early. | 1.4 |
| Q1.4 | Approve Zod (MIT)? | Yes. | 1.2 |
| Q1.5 | How does `core` create IDs without a platform API? | Inject an ID generator. Apps pass `crypto.randomUUID`; tests pass a deterministic one. | 1.3 |
| Q1.6 | When is the CI workflow accepted in Phase 0 Q0.4 added, and on which runner? Q0.4 says "once Phase 1 has real tests"; stage 1.1 writes the first ones. | Right after stage 1.1 lands, as a separate small Coder change: a GitHub Actions workflow on `ubuntu-latest` running `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test`. It would be the first POSIX run, so the lint-rules case that expects a different rule on POSIX (Phase 0 stage 0.3 *Known limits*) may need a fix in that change. It takes effect only when the branch is pushed. | The CI workflow (no stage) |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-27 | Phase 0 Complete. The constraints it settled for `core` recorded in §4. |
| 2026-11-27 | **Phase 1 started; stage 1.1 In progress.** Checked against §5, architecture §5.1, §5.2, §7, and ADR-0003: Q1.1 to Q1.5 block 1.2 to 1.4, not 1.1, so 1.1 starts before they are answered (the handoff had said to answer them first, which the roadmap rule does not require). File-level plan, rounding rules R1 to R6, and test list in stage 1.1; three exit criteria added; the Planner's decisions in §4. Q1.6 opened on CI. The glossary gains *Movie duration* and *Minimum clip duration*. No ADR; architecture §7 gains one clause, the limit of the mapping to `out − 1`. |
| 2026-11-27 | **Stage 1.1 Complete.** Implemented by the Coder in `packages/core/src/timing/`; reviewed by the Reviewer, who verified R1 to R5 with `BigInt` references and found eight issues, all fixed by the Coder. Every exit criterion checked on disk by the Planner; the gate after the fixes (all six commands exit 0; 16 files, 2281 tests, 128 in `core`) is the Coder's report, with counts matching on disk. Plan corrected: frame-rate test 5 uses frame 40 883 594 174, because frame 9 000 000 001 does not tell exact from double arithmetic. The validation order of R6 recorded as a decision (§4). The test instructions record the unit test style these tests established. Stage 1.2 is next, blocked by Q1.1, Q1.2, and Q1.4. |

## 7. Handoff

- **Read first:** architecture §4–§7, ADR-0002, ADR-0003, ADR-0004, the test instructions
  (*Unit test style*), §4 and §5 of this document, and stage 1.1 *What stage 1.2 maps onto it*.
- **Done:** stage 1.1 is Complete (2026-11-27). The timing API is in
  `packages/core/src/timing/` and exported from `@moviemaker/core`.
- **First, for the Orchestrator:** the stage's code is committed together with these documents.
  The fixed timing tests have been run only by the Coder. Whoever runs the next gate (the Q1.6
  change or stage 1.2) reports `pnpm test` with 128 tests in `core`; a failing timing test reopens
  stage 1.1.
- **Do next:** the Planner writes the file-level plan of stage 1.2 once the user has answered
  Q1.1, Q1.2, and Q1.4. If the user accepts Q1.6, its CI workflow is a separate small Coder change
  that can go first.
- **For the user, in one go:** Q1.1 to Q1.6 (§5). Q1.1, Q1.2, and Q1.4 block stage 1.2, Q1.5
  blocks 1.3, Q1.3 blocks 1.4, and Q1.6 blocks only the CI workflow. Approving Zod (Q1.4) and the
  first schema (Q1.1) are approvals AGENTS.md requires.
