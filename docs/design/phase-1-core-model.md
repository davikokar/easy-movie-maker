# Phase 1 — Core Model and Edit Plan

**Status:** In progress (started 2026-11-27) · Part of the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Build `packages/core`: the project model, its schema, timing, commands with undo, and the edit plan
compiler. Everything is pure and covered by unit tests.

**In scope:** the walking-skeleton subset (architecture §16): photo and video clips (add, reorder,
trim, change duration), a crossfade transition, one Pan & Zoom preset, one music track, and the
serialization that save and open need.

**Out of scope:** captions, narration, text clips, effects, fades, speed, split, Fit to Music,
clipboard, and relink. Phase 8 adds their commands. The schema already describes them: schema
version 1 holds the full model of architecture §5.2 (Q1.1, accepted 2026-11-27), so Phase 8 adds
commands, not migrations, for those fields.

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 1.1 | Time and sequence timing | Complete (2026-11-27) — exit criteria checked on disk by the Planner; the gate run after the review fixes rests on the Coder's report (stage 1.1 *Check of the exit criteria*) |
| 1.2 | Project model, schema, and serialization | In progress (2026-11-27) — C1 to C4, the review, its fixes, and P2 done; every exit criterion but the freeze checked on disk by the Planner (stage 1.2 *Check of the exit criteria*); awaiting the user's freeze review (Q1.9, *Freeze review* below), which freezes schema version 1 and completes the stage |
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

- **Outcome:** TypeScript types for the full model of architecture §5.2 plus `Asset` (Q1.1, Q1.2),
  a runtime schema (Zod, Q1.4) and one validation of the model's invariants that every loaded file
  passes, `schemaVersion` 1, an empty migration chain with its test harness and stored fixtures,
  newer files flagged read-only with a reason, and pure functions that turn a project revision into
  `.mmproj` JSON text and back (§5.3, §6.1). File I/O stays out of `core`.
- **Owner:** Coder; Planner for ADR-0010 before the version handling, and for the architecture and
  the test instructions after the code lands.
- **Depends on:** 1.1; Q1.7 for sub-step C3 (plan below; answered 2026-11-27).
- **Exit criteria:**
  - A round trip (serialize, parse, validate) returns an equal project.
  - An unknown preset ID survives load and save (test instructions).
  - An invalid file is rejected with a typed error naming the failing path.
  - A file with a newer major `schemaVersion` loads as read-only with a reason. (*Added
    2026-11-27:* what "major" means is Q1.7. *Q1.7 answered 2026-11-27:* every greater
    `schemaVersion` counts,
    [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md).)
  - The `Asset` entity's fields (Q1.2) are added to architecture §5.2 in the same change.
  - *Added 2026-11-27 with the plan below:* every rule S1 to S8, I1 to I11, and F1 to F9 is pinned
    by at least one test, and neither `parseProjectFile` nor `validateProject` throws for any input
    the plan allows them (they return issues).
  - *Added 2026-11-27:* `zod` is imported only by `project-file/schema.ts`, no Zod type is part of
    `core`'s public API, and the dependency and configuration changes are exactly those of
    sub-step C1.
  - *Added 2026-11-27:* every schema version up to the current one has at least one stored
    fixture, and schema version 1 is frozen as Q1.8 decides.
  - *Added 2026-11-27:* the gate in AGENTS.md *Definition of done* passes, run once by the Coder
    over the finished stage and reported with each command and its output; `pnpm test` still
    contains the 128 tests `core` had after stage 1.1.

#### Plan (2026-11-27)

**What is decided where.** **[Doc]** marks what an existing document or a user answer fixes;
**[Rec]** marks a recommendation of this plan, open to the user's review (§4, Q1.8). Two choices
are real forks and are open questions instead: Q1.7 (what a newer version means and what happens to
unknown fields) and Q1.8 (when version 1 is frozen). (*Both answered 2026-11-27 as recommended and
recorded in [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md); the rules that
implement them, F4, F5, and F6's refusal, are now [Doc].*)

- [Doc] Fields, names, and comments of every entity: architecture §5.2. Integer microseconds and
  `[in, out)`: ADR-0003. Soft anchors: ADR-0004. What an asset reference stores: ADR-0005, §6.1,
  §9. Versioned preset IDs and unknown IDs kept: ADR-0007, §5.2. Validation on load, a migration
  chain, newer files read-only: §5.3. The full model in version 1: Q1.1. The `Asset` fields: Q1.2.
  Zod: Q1.4, licence per ADR-0006 (checked below). Reading and writing files belong to `platform`
  (§4 of this document, architecture §13.1 `ProjectFiles`).
- [Rec] Every rule M, S, I, and F below that the list above does not fix. One principle runs
  through them, **start strict**: where the documents leave a range or a format open, the plan
  takes the strictest one the product needs today. A rule relaxed later leaves every existing file
  valid, so its migration only raises `schemaVersion`; a rule tightened later can invalidate files
  that users already have.

**Zod, checked by the Planner on 2026-11-27** in a scratch folder outside the repository, with the
repository's TypeScript (6.0.3); no repository script was run.

- `npm view zod`: latest version 4.6.7, licence MIT (the tarball's `LICENSE` agrees), no
  dependencies, no install scripts, so `allowBuilds` in `pnpm-workspace.yaml` stays empty. The
  root specifier `zod` is the Zod 4 API.
- A file importing `zod`, compiled with `core`'s settings (`lib: ["ES2023"]`, `types: []`,
  `strict`, `moduleResolution: "bundler"`, `verbatimModuleSyntax`, `noUncheckedIndexedAccess`),
  exits 0 with `skipLibCheck: true`, which `tsconfig.base.json` sets. With `skipLibCheck: false` it
  fails on four uses of `URL` in `zod/v4/core/schemas.d.cts`, in URL helpers that `core` does not
  call. Zod's declarations contain no `/// <reference>` and no `declare global`, so they add no DOM
  or Node global: in the same compilation `structuredClone`, `TextEncoder`, `crypto`, `URL`, and
  `File` are still errors. The Phase 0 constraints on `core` (§4) therefore hold with Zod.
- At run time Zod keeps its configuration on `globalThis` and probes `new Function` once to decide
  whether to compile parsers. It calls no DOM or Node API. Under Electron's strict Content Security
  Policy (architecture §13.2) the probe is caught but reported as a CSP violation; that is Phase 6
  Q6.5, not this stage's.
- Behaviour the plan relies on, run against 4.6.7: `z.number().int()` rejects 2^53 and accepts
  `Number.MAX_SAFE_INTEGER`; `z.number()` rejects `NaN` and `Infinity`; a strict object reports an
  unknown key with its path and name; a discriminated union reports the path into the failing
  member (the probe got `["sequence", 1, "i"]` for a bad field `i` of the second clip); `-0` passes `.nonnegative()` and stays `-0`; a record silently
  drops an own `__proto__` key of `JSON.parse` output (rule S7); a record keyed by a branded ID
  type typechecks, and a plain `string` cannot index it.

**Sub-steps.** One Coder runs C1 to C4 in order: all of them touch `core`, and C1 touches the shared
configuration files, so nothing is gained by splitting them. C1 and C2 can run before Q1.7 is
answered; C3 cannot. (*2026-11-27:* C1 and C2 are committed in `3f8ee52`, P1 is done, and C3 is
unblocked.)

| Sub-step | Owner | Outcome | Depends on |
|---|---|---|---|
| C1 Dependency | Coder | Zod installed in `core`, allowed by lint for `core` only, the lint tests updated | the Q1.6 CI change having landed, since a POSIX fix there may edit `tools/lint/` too |
| C2 Model | Coder | the model types and `isMicros` | — |
| P1 ADR | Planner | ADR-0010 from the answer to Q1.7, its index entry, its link in architecture §5.3 (done 2026-11-27) | the user's answer to Q1.7 |
| C3 Project file | Coder | schema, validation, migrations, fixtures, parse, serialize, entry point | C1, C2, P1 |
| C4 Gate | Coder | the six gate commands, once | C3 |
| R Review | Reviewer | the checks under *Gate and review* | C4 |
| P2 Documents | Planner | the documents under *Documents*; the stage's exit criteria checked on disk | R |

**Files.** Under `packages/core/src/` unless the path says otherwise. Tests are colocated, one per
module, with kebab-case names (test instructions).

C1 — the shared hotspots. Nothing else edits them during this stage.

| File | Change |
|---|---|
| `packages/core/package.json` | `"dependencies": { "zod": "^4.6.7" }`, in the caret style of the root `package.json` |
| `pnpm-lock.yaml` | updated by `pnpm add zod@^4.6.7 --filter @moviemaker/core`, never by hand; the CI workflow installs from it |
| `eslint.config.js` | `'zod'` in `allowedImports.core`, so `core` source and tests may import exactly `zod`; the comment above `allowedImports` says the list holds the `@moviemaker` entry points a package may import and the third-party packages approved for it |
| `tools/lint/workspace-configuration.test.ts` | a package's allowed third-party packages are the third-party entries of its allowlist plus those of `packageTestImports` (today only the latter, so `zod` in `core`'s `package.json` would be reported); temporary-tree cases: a package declaring a third-party package its allowlist names passes, one not declaring it is reported, and an unlisted one is still refused |
| `tools/lint/package-boundary.test.ts` | accepted: `import 'zod'` in a `core` source file and in a `core` test; rejected in `core`: `zod/v4`, `zod/mini`, `Zod`, `zod/`; rejected: `zod` in the source of every other package and in the playground's source. The hand-written Q0.9 table stays as it is: it lists only `@moviemaker` entry points |

No change to `pnpm-workspace.yaml`, any tsconfig, `vitest.config.ts`, or the root `package.json`.
No test in `tools/lint/` asserts that `core` imports no third-party package (searched), so none is
removed.

C2 — the model.

| File | Contents |
|---|---|
| `model/ids.ts` | `AssetId`, `ClipId`, `asAssetId`, `asClipId` (M3) |
| `model/project.ts` | `Project`, `Canvas`, `Ducking`, `MediaFit`, `AudioFade`, `Rotation`, `Color`, `Rect`, `PresetRef` |
| `model/asset.ts` | `Asset`, `AssetBase`, `AssetKind`, `PhotoAsset`, `VideoAsset`, `AudioAsset`, `PhotoMetadata`, `VideoMetadata`, `AudioMetadata`, `AudioStreamMetadata`, `AssetPlatform`, `AssetLocations`, `Fingerprint` (M8, M9) |
| `model/visual-clip.ts` | `VisualClip`, `VisualClipBase`, `PhotoClip`, `VideoClip`, `TextClip` |
| `model/text.ts` | `Caption`, `TextBlock` |
| `model/audio-clip.ts` | `AudioClipBase`, `MusicClip`, `NarrationClip`, `MusicTrack`, `NarrationTrack` |
| `model/index.ts` | re-exports the model |
| `timing/micros.ts` (modify) | adds the internal predicate `isMicros(value)`: a non-negative safe integer, `-0` included, R6's rule in one place; the existing assertions keep their behaviour and codes; not re-exported from the package |
| `timing/micros.test.ts` (modify) | an `it.each` table for `isMicros` |

C3 — the project file.

| File | Contents |
|---|---|
| `project-file/errors.ts` | `ProjectIssue`, `ProjectIssueCode`, `ProjectFileError`, `ProjectFileErrorCode`, `ProjectModelError`, `ProjectModelErrorCode` |
| `project-file/schema.ts` | the Zod schema in a strict and a lenient form (S1 to S8); the only importer of `zod`. It exports, to the rest of `src/` only, a function that checks a parsed JSON value and returns a `Project` or `ProjectIssue`s, never a Zod type |
| `project-file/schema.test.ts` | the S-rule tests and the type-level test |
| `project-file/validate.ts` | `validateProject` (I1 to I11) |
| `project-file/validate.test.ts` | the I-rule tests |
| `project-file/migrations.ts` | `CURRENT_SCHEMA_VERSION`, the internal `Migration` type, the chain (empty), and the internal function that runs a chain (F3) |
| `project-file/migrations.test.ts` | the harness (F8) |
| `project-file/parse.ts` | `parseProjectFile`, `ProjectFileResult`, `ReadOnlyReason` (F2 to F5, F7) |
| `project-file/parse.test.ts` | the loading tests |
| `project-file/serialize.ts` | `serializeProject` (F6) |
| `project-file/serialize.test.ts` | round trip, unknown presets, determinism |
| `project-file/fixtures/index.ts` | the fixture registry: name, schema version, text |
| `project-file/fixtures/v1-empty.ts`, `v1-skeleton.ts`, `v1-every-field.ts` | the stored version 1 files (F9) |
| `project-file/index.ts` | re-exports the public API of the project file |
| `index.ts` (modify) | also re-exports `./model/index` and `./project-file/index`; `PACKAGE_NAME` stays |
| `index.test.ts` (modify) | one added test: the entry point exposes `parseProjectFile`, `serializeProject`, `validateProject`, `asAssetId`, and `asClipId`, and `CURRENT_SCHEMA_VERSION` is 1 |

The fixture modules are source files under `src/` that only tests import: `core`'s tsconfig compiles
them, lint treats them as source (they import nothing), and `index.ts` does not export them. JSON
imports and `node:fs` stay unavailable (§4); the configuration does not change for fixtures.

**Public API** added to `@moviemaker/core`. Names follow the glossary: *Asset*, *Clip*, *Caption*,
*Narration*, *Track*, *Anchor*, *Ducking*, *Transition*, and, added with this plan, *Preset*, *Media
fit*, *Project file*, *Project revision*, and *Fingerprint*. Signatures are the contract; the
bodies are the Coder's.

```ts
// Model: architecture §5.2 with every property readonly and every array readonly (M1)
type AssetId = string & { readonly __brand: 'AssetId' };
type ClipId = string & { readonly __brand: 'ClipId' };
function asAssetId(value: string): AssetId;  // unchecked cast; the schema and the ID generator guarantee the format
function asClipId(value: string): ClipId;

type Color = string;                         // '#rrggbb', lowercase sRGB (M5)
interface Rect { readonly x: number; readonly y: number; readonly width: number; readonly height: number } // 0–1 (M6)
type Rotation = 0 | 90 | 180 | 270;
type MediaFit = 'fit' | 'fill';
type AudioFade = 'none' | 'slow' | 'medium' | 'fast';
interface PresetRef { readonly id: string; readonly params?: Readonly<Record<string, number | string | boolean>> }
interface Canvas { readonly aspect: { readonly w: number; readonly h: number }; readonly background: 'black' | 'white' }
interface Ducking { readonly enabled: boolean; readonly amount: number }

type Fingerprint = string;                   // 'fp1-<size>-<sha256 hex>' (M9)
type AssetKind = 'photo' | 'video' | 'audio';
type AssetPlatform = 'windows' | 'macos' | 'linux' | 'android';
type AssetLocations = Readonly<Partial<Record<AssetPlatform, string>>>;
interface AssetBase {
  readonly id: AssetId; readonly fingerprint: Fingerprint;
  readonly fileName: string;                 // original file name
  readonly locations: AssetLocations;        // last known location per platform
}
interface PhotoAsset extends AssetBase { readonly kind: 'photo'; readonly metadata: PhotoMetadata }
interface VideoAsset extends AssetBase { readonly kind: 'video'; readonly metadata: VideoMetadata }
interface AudioAsset extends AssetBase { readonly kind: 'audio'; readonly metadata: AudioMetadata }
type Asset = PhotoAsset | VideoAsset | AudioAsset;
interface PhotoMetadata {
  readonly mimeType: string; readonly width: number; readonly height: number;
  readonly orientation: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;   // EXIF
}
interface AudioStreamMetadata { readonly codec: string; readonly sampleRate: number; readonly channels: number }
interface VideoMetadata {
  readonly mimeType: string; readonly duration: Micros;
  readonly width: number; readonly height: number; readonly rotation: Rotation;
  readonly frameRate?: FrameRate;            // absent: not constant or unknown
  readonly videoCodec: string;
  readonly audio?: AudioStreamMetadata;      // absent: no audio track
}
interface AudioMetadata extends AudioStreamMetadata { readonly mimeType: string; readonly duration: Micros }

// Project, VisualClipBase, PhotoClip, VideoClip, TextClip, VisualClip, Caption, TextBlock,
// MusicTrack, NarrationTrack, AudioClipBase, MusicClip, NarrationClip: exactly architecture §5.2,
// readonly, with Project.canvas: Canvas, Project.ducking: Ducking,
// Project.assets: Readonly<Record<AssetId, Asset>>, and rotation: Rotation.

// Project file (architecture §5.3, §6.1)
const CURRENT_SCHEMA_VERSION: 1;
function serializeProject(project: Project): string;
function parseProjectFile(text: string): ProjectFileResult;
function validateProject(project: Project): readonly ProjectIssue[];

type ProjectFileResult =
  | { readonly ok: true; readonly project: Project; readonly readOnly?: ReadOnlyReason; readonly migratedFrom?: number }
  | { readonly ok: false; readonly error: ProjectFileError };
interface ReadOnlyReason { readonly code: 'newer-schema-version'; readonly fileVersion: number; readonly supportedVersion: number }
interface ProjectFileError { readonly code: ProjectFileErrorCode; readonly fileVersion?: number; readonly issues: readonly ProjectIssue[] }
type ProjectFileErrorCode =
  | 'invalid-json' | 'not-a-project' | 'invalid-schema-version'
  | 'migration-failed' | 'invalid-project' | 'unreadable-newer-version';
interface ProjectIssue { readonly code: ProjectIssueCode; readonly path: readonly (string | number)[]; readonly message: string }
type ProjectIssueCode =
  // one value, from the schema (S rules)
  | 'invalid-type' | 'invalid-value' | 'invalid-format' | 'invalid-micros' | 'out-of-range'
  | 'too-few' | 'unrecognized-key' | 'forbidden-key'
  // several values, from validateProject (I rules)
  | 'duplicate-id' | 'asset-key-mismatch' | 'duplicate-fingerprint' | 'missing-asset'
  | 'asset-kind-mismatch' | 'invalid-range' | 'fade-exceeds-clip' | 'rect-out-of-bounds'
  | 'empty-clip' | 'transition-exceeds-clip' | 'invalid-timing' | 'missing-anchor'
  | 'offset-out-of-range' | 'overlap';
class ProjectModelError extends RangeError { readonly code: ProjectModelErrorCode } // a programming error, like TimingError
type ProjectModelErrorCode = 'not-current-version';
```

A `ProjectIssue`'s `path` is the JSON path from the file's root, such as
`['sequence', 3, 'transitionIn', 'duration']`; its `message` is for developers and names the path.
`core` formats no UI text: app-state maps the codes to the words the UI shows (stage 1.3's rule for
notices). In this stage a project revision is a `Project` value; whether stage 1.3 wraps it with
history data is 1.3's decision.

**Model decisions (M).**

- **M1 [Rec] Every property `readonly`, every array `readonly T[]`.** Why: revisions are immutable
  (architecture §6), so the compiler rejects an in-place edit in 1.3; stage 1.1's interfaces are
  readonly too; the schema's mutable output is assignable to them.
- **M2 [Rec] The hand-written types in `model/` are the source of truth;** the schema is checked
  against them, not derived from them with `z.infer`. A type-level test (Vitest `expectTypeOf`, in
  `schema.test.ts`) fails `pnpm typecheck` if the schema's output differs from the model in any
  field, optionality, or literal; the schema produces the model's branded IDs, not Zod's own brand.
  Why: every later package depends on the types, not on Zod; Zod stays private to `core`, where it
  can be replaced, and no other package may import it anyway; the types read like §5.2.
- **M3 [Rec] `AssetId` and `ClipId` are branded strings; `Project.id`, `Caption.id`, and
  `MusicTrack.id` stay `string`,** as §5.2 types them. Why: clips reference assets and captions and
  narration reference clips, all by string, and a brand makes passing one kind of ID for the other a
  compile error at no run-time cost. `asAssetId` and `asClipId` are the only casts. Reversible
  without touching a file.
- **M4 [Rec] ID format,** for every ID and every key of `assets`: 1 to 64 characters from `A–Z`,
  `a–z`, `0–9`, `_`, and `-`, starting with a letter or a digit. Why: it admits
  `crypto.randomUUID()` (Q1.5) and readable test IDs such as `clip-1`, and excludes the empty string
  and `__proto__`.
- **M5 [Rec] `Color` is `'#rrggbb'` in lowercase hex, sRGB, without alpha.** Why: the pipeline is
  8-bit sRGB (architecture §8.6); the specification has no transparent text or text-clip
  background (a caption's box is transparent because it has no background, specification §3); it
  is what a colour input yields; one spelling per colour keeps the round trip exact.
- **M6 [Rec] `Rect` is `{ x, y, width, height }`,** normalised to 0–1 with the origin at the top
  left and y downward: relative to the output canvas for text boxes, and to the rotated source
  image for Pan & Zoom (architecture §5.1). `x`, `y` ≥ 0, `width`, `height` > 0 (S2), and the box
  lies inside: `x + width ≤ 1`, `y + height ≤ 1`, evaluated as one double addition (I6). Commands
  in 1.3 use the same check, so a rectangle they create always loads. Why: the usual form for
  canvas and WebGL code; linear interpolation of Pan & Zoom is the same in either form.
- **M7 [Doc §5.2; Rec names and ranges] `Canvas`, `Ducking`, and `Rotation`** name types that
  §5.2 writes inline, because several entities or later packages use them. `canvas.aspect.w` and
  `h` are positive safe integers, not necessarily reduced (16:9 and 32:18 are both valid); how a
  custom ratio is entered is an open product decision (specification §9).
- **M8 [Doc Q1.2, §6.1, §9; Rec shape] `Asset` is a union by `kind`** with the metadata of its
  kind. Why: the type then knows that a video has a duration and a photo has none. The metadata is
  architecture §9's probe list: duration; dimensions as coded pixels before rotation; rotation;
  frame rate; codecs as WebCodecs codec strings; audio presence as the presence of `audio`; one
  video track and at most one audio track, the ones the app plays. `frameRate` is optional because
  variable-frame-rate phone video has no exact rate, and a rational because ADR-0003 stores frame
  rates as rationals. A photo stores its EXIF orientation 1 to 8, which includes the mirrored
  orientations a rotation cannot express. Locations are keyed by operating system, not by
  "desktop": a Windows and a macOS path differ in form, and one file can open on several devices
  (§6.1). The Android value is the path inside the app media folder (ADR-0005). `core` treats every
  path as an opaque string.
- **M9 [Doc ADR-0005, §9; Rec string form] A fingerprint is the string
  `fp1-<size>-<hash>`:** `size` is the file's byte length in decimal without leading zeros (a safe
  integer), and `hash` is 64 lowercase hex digits of one SHA-256 over the sampled bytes. `fp1`
  names the algorithm of ADR-0005; Phase 3 stage 3.2 pins which bytes are sampled for short files.
  Why: one string compares and keys caches directly; the prefix lets a future algorithm coexist;
  only `-` separates the parts, so it is a valid file name on every platform (the Android media
  folder and the caches are named by it).
- **M10 [Doc §5.2] `music` has at least one track** ("one or more music tracks"), so a new project
  has one empty music track; `narration` is always present, possibly with no clips.

**Schema rules (S).** One value at a time, in `schema.ts`. Each failure is a `ProjectIssue` with the
full path.

- **S1 Time.** Every `Micros` field passes `isMicros` (1.1's rule, R6) or fails with
  `invalid-micros`. These are also positive [Rec]: photo and text clip `duration`, the transition's
  `duration`, a caption's `duration`, and an asset's `duration`.
- **S2 Other numbers** are finite, and [Rec]: `volume` of clips, tracks, and video audio 0–2 and
  `ducking.amount` 0–1 [Doc §5.2]; `stabilization.strength` 0–1; `speed` > 0 (as R2; the product's
  range is a Phase 8 decision); `TextBlock.size` > 0 and ≤ 1 (relative to the canvas height,
  architecture §5.1); `Rect` fields as in M6; metadata `width`, `height`, `sampleRate`, `channels`,
  and the aspect's `w` and `h` positive safe integers; `frameRate` as 1.1's rule (positive safe
  integers); preset parameter numbers finite. Failures are `out-of-range` or `invalid-type`. Every
  parsed `-0` becomes 0, so no loaded value is `-0` (R6).
- **S3 Literal values** exactly as §5.2 and M8: clip and asset `kind`, `rotation`, `pitch`, `align`,
  `fit`, `defaultFit`, `background`, the `AudioFade` values, the platform keys, and `orientation`;
  anything else is `invalid-value`.
- **S4 Strings** [Rec]: IDs as M4; preset IDs (`PresetRef.id`, `panZoom.presetId`) are
  dot-separated lowercase kebab-case segments, `@`, and a positive integer version without leading
  zeros, such as `transition.wipe.bow-tie-horizontal@1`; any well-formed ID is accepted whether
  this app knows it or not (ADR-0007). `fontId` is lowercase kebab-case, 1 to 64 characters, and an
  unknown one is kept like an unknown preset. `Color` as M5; fingerprints as M9; `fileName`,
  location paths, `mimeType`, and codec strings are non-empty; `name` and `content` may be any
  string, including empty (an empty caption renders nothing, specification §3). Failures are
  `invalid-format`.
- **S5 Counts** [Doc M10; Rec locations]: at least one music track and at least one location per
  asset (an asset is always imported somewhere); `effects`, `sequence`, `captions`, track clips, and
  `assets` may be empty. A failure is `too-few`.
- **S6 Unknown keys.** In the strict form an unknown key is `unrecognized-key`, with the path of
  its object and the key's name; in the lenient form unknown keys are dropped at every level. Which
  form applies is F4 and F5. `PresetRef.params` is a record: any key is allowed (S7 aside), and its
  values are numbers, strings, or booleans.
- **S7 `__proto__`** [Rec]: an own key `__proto__` anywhere in the parsed JSON is `forbidden-key`
  at its path, checked before the schema runs. Why: Zod drops it from records without an issue
  (checked), so a preset parameter or an asset with that key would vanish on the next save.
  `constructor` and similar keys are harmless as own properties and stay allowed, but I4 must look
  references up as own properties.
- **S8 Issue codes are `core`'s.** Zod's codes and messages are mapped to `ProjectIssueCode` and a
  message naming the path; nothing of Zod reaches the result.

**Invariants (I).** Every rule that relates two or more values, in `validateProject`. Why one
function and not Zod refinements [Rec]: the rules need 1.1's derived timing, stage 1.3's command
tests call the same function on every revision a command returns, and the schema stays a plain
description of shapes. It returns every issue, not only the first, in a stable order, and never
throws for a project that passed the schema: a `TimingError` from 1.1 becomes an issue at the
clip's path.

- **I1 IDs are unique** [Rec] across assets, visual clips, captions, music tracks, music clips, and
  narration clips together; a repeat is `duplicate-id` at the later occurrence's `id`. Why: the ID
  generator (Q1.5) makes this free, and selections and diagnostics can then name any item by its
  ID alone.
- **I2 Every key of `assets` equals its asset's `id`** [Rec; the record is §5.2's, the `id` field
  Q1.2's]: `asset-key-mismatch`.
- **I3 Fingerprints are unique** [Rec]: `duplicate-fingerprint`. Why: relink, the caches, and the
  Android media folder all identify a file by its fingerprint (ADR-0005), so two assets with one
  fingerprint are indistinguishable to them.
- **I4 References** [Doc §5.2; Rec kinds]: a photo clip's `assetId` names an own property of
  `assets` whose `kind` is `photo`, a video clip's one of kind `video`, and a music or narration
  clip's one of kind `audio`: `missing-asset` or `asset-kind-mismatch`. An `assetId` of
  `constructor` or `toString` with no such asset is `missing-asset`.
- **I5 Ranges** [Doc `[in, out)`, ADR-0003; Rec non-empty and fades]: video, music, and narration
  clips have `in < out` (`invalid-range`), and audio clips `fadeIn + fadeOut ≤ out − in`
  (`fade-exceeds-clip`).
- **I6 Rectangles** lie inside 0–1 (M6): `rect-out-of-bounds` for Pan & Zoom `start` and `end` and
  for text boxes.
- **I7 Sequence timing is defined** [Doc R4, ADR-0003]: every visual clip's effective duration is
  at least 1 µs (`empty-clip`; for a video clip computed by 1.1's `effectiveDuration`, which can
  round to 0 at a high speed); no transition is longer than its own clip or the preceding clip
  (`transition-exceeds-clip`, at the transition's `duration`; the first clip's against its own
  only); every derived time is a safe integer (`invalid-timing`, for example at a tiny speed).
- **I8 Anchors** [Doc ADR-0004, §5.2]: a caption's or narration clip's `anchorClipId` names a clip
  in `sequence` (`missing-anchor`; the ID of a caption, an audio clip, or an asset does not count),
  and `0 ≤ offset < effective duration of the anchor` (`offset-out-of-range`).
- **I9 Captions do not overlap** [Doc ADR-0004]: on the timeline, from `start(anchor) + offset`
  for `duration`, in whatever order the array holds them; touching is allowed. `overlap` at the
  later caption.
- **I10 Narration clips do not overlap** [Doc ADR-0004]: from `start(anchor) + offset` for
  `out − in`, as I9.
- **I11 Music clips on one track do not overlap** [Doc §5.2]: from `start` for `out − in`; clips on
  different tracks may.

**Not checked on load** [Rec], each because something else handles it:

- the minimum clip duration's margin (R5): the compiler clamps and reports it (1.4), as the
  architecture says, and I7 already guarantees that timing is defined;
- a source range beyond the asset's probed duration: probing and relinking can change that fact, so
  it must not make a project unopenable; stage 1.4 reports it as a diagnostic (added there);
- unknown preset and font IDs: they must survive (ADR-0007);
- captions or music extending past the end of the movie, and `audioEnabled` on a video without an
  audio track: the compiler trims or ignores them;
- assets no clip uses: the media library holds them.

**File rules (F).**

- **F1 [Doc Q1.1, Q1.2] `CURRENT_SCHEMA_VERSION` is 1** and holds the full model of §5.2 plus
  `Asset`.
- **F2 Loading order** in `parseProjectFile`: drop one leading U+FEFF (a byte-order mark the
  platform's decoder may leave); `JSON.parse` (`invalid-json`); a plain object (`not-a-project` for
  an array, `null`, or a primitive) with an own `schemaVersion` that is a positive safe integer
  (`invalid-schema-version` at `['schemaVersion']` otherwise); S7; then by version, F3 to F5.
- **F3 An older version** [Doc §5.3; Rec mechanism]: migrations run on the raw JSON object, in
  order, each raising `schemaVersion` by exactly one; a migration that throws, or returns a wrong
  version, is `migration-failed` with the file's version. The result is then checked as the current
  version (F4) and returned with `migratedFrom`. Migrations work on raw JSON because old versions'
  types are not kept; only the current schema checks the result. The chain is empty in this stage,
  and no version below 1 exists.
- **F4 The current version** [Doc Q1.7, ADR-0010]: the strict schema (S6), then `validateProject`; any
  issue is `invalid-project` carrying every issue. Why strict: a misspelt or unknown field would
  otherwise be dropped on the next save without anyone noticing.
- **F5 A newer version** [Doc §5.3, Q1.7, ADR-0010]: the lenient schema, then `validateProject`.
  If both pass, the result is `ok` with `readOnly: { code: 'newer-schema-version', fileVersion,
  supportedVersion }` and the project as far as this app understands it; otherwise
  `unreadable-newer-version` with the file's version and the issues. `core` only reports: app-state
  disables editing and saving, and the UI explains why.
- **F6 `serializeProject`** [Rec]: JSON text in which `schemaVersion` is the first key, with
  two-space indentation, LF line ends, and a final newline, and the same project always gives the
  same text whatever order its objects' keys were created in. It throws `ProjectModelError`
  `not-current-version` unless `schemaVersion` is the current version, so a newer file read
  leniently can never be written back without its unknown fields (that refusal is Q1.7's,
  ADR-0010; the rest of F6 is [Rec]). It does not validate: a command
  bug should not stop a save, because a written file keeps the user's work on disk where an
  unsaved one is lost. It does not mutate its input. Encoding to UTF-8 and writing are `platform`'s.
- **F7 `parseProjectFile` never throws** for any string; every failure is a result.
- **F8 Migration harness** [Doc test instructions; Rec mechanism]: the chain is contiguous from
  version 1; every version below the current one has at least one stored fixture; the function that
  runs a chain is tested with synthetic chains (two steps applied in order, a throwing step, a step
  returning a wrong version, input not mutated). Fixtures are TypeScript modules that export the
  exact file text as `String.raw` template literals, so JSON escapes such as `\n` and `\\` stay as
  written (the text must contain no backtick and no `${`); the registry in `fixtures/index.ts`
  lists each with its name and version. A fixture is never edited once version 1 is frozen (Q1.8);
  a later version adds new fixtures beside it.
- **F9 Version 1 fixtures:** `v1-empty` (no assets, an empty sequence, one empty music track, an
  empty narration track); `v1-skeleton` (the walking skeleton: photo, video, and audio assets; two
  photo clips, one with Pan & Zoom; a video clip; a crossfade; one music clip); `v1-every-field`
  (every entity and optional field: all three asset kinds with locations on all four platforms, a
  video with and without audio and frame rate, a text clip, captions, narration anchored to a video
  clip at speed ≠ 1, effects with number, string, and boolean parameters, fades, stabilization, an
  unknown preset ID with parameters, an unknown font ID, a Windows path with backslashes, and text
  with `\n`, `\u2028`, and a character outside the Basic Multilingual Plane). The preset IDs in them
  are this plan's guesses; if Phase 2 names its catalog differently, they load as unknown presets,
  which is allowed.

**Unit tests** (Vitest, Node environment; the style of the test instructions; each names its rule).

- `schema.test.ts`: S1, a fraction, a negative, 2^53, a string, and `true` each rejected with
  `invalid-micros` or `invalid-type` at their path, and `Number.MAX_SAFE_INTEGER` accepted; S1, a
  positive field rejects 0; S2, every range at its two limits and just outside; `-0` loads as 0
  (`Object.is`); S3, each literal set rejects one unknown value; S4, IDs (empty, 65 characters,
  leading `_`, `__proto__`, a space rejected; a UUID and `clip-1` accepted), preset IDs (`crossfade`,
  `x@0`, `x@01`, `X.y@1` rejected; an unknown well-formed ID with parameters accepted unchanged),
  colours (`#FFFFFF`, `#fff`, `#ffffff00`, `white` rejected), fingerprints (uppercase, 63 digits,
  leading zero, a size above `Number.MAX_SAFE_INTEGER`, no prefix rejected); S5, `music: []` and
  `locations: {}` rejected; S6, an unknown key at the top level, in a clip, and in asset metadata
  rejected in the strict form and dropped in the lenient form; S7, `__proto__` in `params` and in
  `assets` (from `JSON.parse`) rejected at its path; S8, no issue carries a Zod code; the
  type-level test of M2.
- `validate.test.ts`: every fixture has no issue; one test per rule I1 to I11, each with the
  accepted boundary (equal transition, offset one below the anchor's effective duration, touching
  captions, touching narration, overlapping music on two tracks, fades summing to the clip) and the
  rejected case with its code and path; I4 with `constructor`; I7 at a speed that rounds to 0 and
  one that overflows, both as issues; I8 with an anchor at speed 2 measured by effective duration,
  and with captions on an empty sequence; two independent problems give two issues; a table of
  hostile but schema-valid projects returns issues and never throws; the minimum clip duration's
  margin is not an issue.
- `migrations.test.ts`: F8 as listed; `CURRENT_SCHEMA_VERSION` is 1 and the chain is empty.
- `parse.test.ts`: F2 for invalid JSON, each non-object, and each bad `schemaVersion` (missing,
  `"1"`, 0, −1, 1.5, 2^53); a byte-order mark accepted; an invalid field rejected as
  `invalid-project` naming its path (`['sequence', 1, 'duration']`); an invariant violation
  rejected with the path from `validateProject`; an unknown key in a version 1 file rejected; a
  version 2 file with an unknown field opens read-only with the reason and without the field; a
  version 2 file whose known fields are invalid is `unreadable-newer-version`; an editable result
  has no `readOnly` and no `migratedFrom`; a table of hostile strings never throws.
- `serialize.test.ts`: the round trip of every fixture, and of a project built in the test, is
  `toStrictEqual` (exit criterion 1; built projects have no key set to `undefined`); an unknown
  preset ID with parameters and an unknown font ID survive parse and serialize (exit criterion 2);
  two equal projects built with different key orders give the same text; the text starts with
  `{\n  "schemaVersion": 1,`, uses LF only, and ends with a newline; a frozen input is not mutated;
  a project with `schemaVersion` 2 throws `not-current-version`.
- `micros.test.ts` and `index.test.ts` as in *Files*.

**Edge cases.** Besides those in the tests: a file saved with `-0`; the same JSON key twice in one
object (`JSON.parse` keeps the last, which cannot be detected without a parser of our own; accepted
and recorded as a limit); fixture text containing `\\` or `\u2028`; a video clip whose effective
duration is 0 or overflows; an anchor at speed ≠ 1; captions not stored in timeline order; an
asset no clip uses; a newer file that also has an invalid known field; and the Windows and POSIX
forms of paths, which `core` never interprets. Paths in a project file are untrusted input for the
apps (Phase 6 stage 6.2's `media://` allowlist).

**Gate and review.** The Coder is the sole implementer and owns the gate: after C3, once, from the
repository root, `pnpm install` has run (C1), then `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, `pnpm test`, `pnpm test:golden`, and `pnpm build`, each reported with its
output; intermediate typecheck and unit-test runs of its own are allowed. The gate does not run at
the same time as the gate of the Q1.6 CI change. The Reviewer then checks:

- each rule M1 to M10, S1 to S8, I1 to I11, F1 to F9 against the code and a test that pins it;
- **try to construct files that are invalid but accepted:** among others `__proto__` and
  `constructor` keys and references, `-0`, 2^53, numbers as strings, duplicate IDs across kinds, an
  asset key different from its `id`, a clip referencing an asset of the wrong kind, an anchor that
  names a caption or a music clip, an offset equal to the anchor's effective duration at speed 2, a
  transition longer than the preceding clip, overlaps found only when captions are out of order,
  speeds that make 1.1's functions throw, fades longer than their clip, rectangles whose sum
  exceeds 1, a lenient read of a version 2 file followed by `serializeProject`; each must be
  rejected or refused, never thrown and never accepted;
- that `zod` is imported only by `schema.ts`, no exported type mentions Zod, and the files of C1
  are changed exactly as listed;
- that `core` source still uses no DOM, Node, `crypto`, `structuredClone`, or `TextEncoder`;
- that fixtures are text, registered, and match the version they declare;
- that names match the glossary, and the gate output (`core` still has its 128 timing and entry
  tests, now among more).

**Documents.**

- *Now (with this plan):* the glossary gains *Caption*, *Narration*, *Preset*, *Media fit*,
  *Project file*, *Project revision*, and *Fingerprint*, which the code of this stage names.
- *P1, before C3:* ADR-0010 *Project file versioning and validation*, from the answer to Q1.7: the
  meaning of a newer version, strict and lenient validation, the read-only rule, migrations on raw
  JSON with stored fixtures, and the start-strict principle. It is `Active` once the user adopts
  it; its link goes into architecture §5.3 in the same change (architecture-docs instructions
  *Timing*). Index entry in `docs/adrs/README.md`. (*Done 2026-11-27:* ADR-0010 is Active, adopted
  by the user's answers to Q1.7 and Q1.8, and indexed. Architecture §5.3 links it and was rewritten
  in the same change: Zod named instead of "for example", and the version rule of ADR-0010 instead
  of "major"; §6.1 links it from the project file. The test instructions' fixture rule gained the
  exception before the freeze, and AGENTS.md *Conventions* and roadmap §5 the same. The ADR
  records what the user decided and leaves out the mechanisms still open to review, such as
  migrations on raw JSON (F3), the text format of F6, and the start-strict principle, so that the
  review can change them without superseding it.)
- *P2, after the code lands, from what landed:* architecture §2 (a row for Zod: project file
  validation inside `core`, MIT), §4 (package source may also import the third-party packages
  approved for it; `core`: `zod`), §5.2 (the `Asset` types and the named types of M3 to M9, as an
  exit criterion requires), §5.3 (a schema per value and one validation of the relations, as
  landed; Zod and the version rule of ADR-0010 were added with P1), §6.1 (the asset
  reference refers to `Asset`, locations per operating system, the fingerprint's string form), and
  §17 (the `Asset` example is no longer open). No other `.mmproj` section is needed: the §5.2 types,
  the schema in `core`, and the fixtures define the format. The test instructions gain the first
  fixture convention (F8) and `zod` among the imports `core` tests may use. Then the exit criteria
  are checked on disk, the stage is marked Complete, and the roadmap, AGENTS.md *Current phase*,
  and repository memory are updated.

**Handed on.**

- Stage 1.3: every command test also checks `validateProject(result)` is empty, and the injected
  ID generator yields IDs of the M4 form (both added to 1.3's exit criteria);
  `ProjectModelError` takes 1.3's programming-error codes.
- Stage 1.4: a source range beyond the asset's probed duration is a diagnostic (added to 1.4's exit
  criteria).
- Phase 3 stage 3.2 fills the `Asset` metadata of M8 and computes the fingerprint in the form of
  M9, pinning the sampled bytes for short files.
- Phase 6: Q6.5 on Zod under the strict CSP; stage 6.2's `media://` tests treat locations read from
  a project file as untrusted.

#### Check of the exit criteria (2026-11-27)

Read on disk by the Planner in the working tree on top of `e5ec8b9`: C1 and C2 are in `3f8ee52`;
C3 is uncommitted (`git status`: `src/project-file/` new, `src/index.ts` and `src/index.test.ts`
modified, nothing else) and is committed by the Coder together with these documents. The Planner
ran no build or package script.

- **Review, before the fixes, independent of the Coder.** The Reviewer attacked C3 in a copy
  outside the repository: 65 classes of invalid file, a fuzz of 6 000 mutations with no exception,
  20 000 random projects cross-checked against an independent brute-force validator with no
  disagreement, and 40 mutations of its own to the code. It found: Zod's own messages reached
  `ProjectIssue.message` (S8); tests imported exported functions from their modules instead of
  `./index` (test instructions); the longest-earlier-end logic of the overlap rules (I9 to I11) and
  the `__proto__` check before migrations (F2) were pinned by no test; one test of an exit
  criterion did not parse what it serialized; and judgement items. It also recorded the
  consequences it accepted (*Accepted limits* below).
- **Fixes, by the Coder; not re-reviewed.** `describeIssue` in `schema.ts` writes `core`'s own
  message for each Zod issue code; tests import from `./index` except internal helpers; overlap
  tests for I9, I10, and I11 and an F2 order test, each shown by the Coder to fail under a
  mutation; the serialize test parses its output. The Reviewer's attack results apply to the code
  before the fixes, which touched only issue messages (`describeIssue`) and tests.
- **The fixes, read by the Planner.** `describeIssue` reads no Zod message: it maps each Zod code
  to its own text, and uses an issue's message only for a `custom` issue carrying `core`'s own
  `projectCode`, which only `schema.ts`'s own checks set. The S8 test checks 37 inputs in both
  forms for Zod's wording, a `core` code, and a message starting with its path. The overlap tests
  ("compares with the longest earlier end") exist under I9, I10, and I11; the F2 test gives a
  migration that would delete the `__proto__` key and expects it never to run; the round-trip
  tests parse the serialized text.
- **Import convention, partly met** (not an exit criterion; outstanding, minor). Public exports
  are still imported from their modules in `schema.test.ts` (`asAssetId` and `asClipId` from
  `../model/ids`; the types `ProjectIssue` and `ProjectIssueCode` from `./errors`),
  `serialize.test.ts` (`asAssetId` and `asClipId` from `../model/ids`), `validate.test.ts` (the
  same types from `./errors`), and, since stage 1.1, `timing/micros.test.ts` (`TimingError` from
  `./errors`). The test instructions now state the convention for every public export, types
  included. The Coder changes these imports in the commit of C3, or else with the next change to
  these files; no behaviour depends on them.
- **Criterion 1, met on disk.** `serialize.test.ts` *round trip (exit criterion 1)*: each
  registered fixture, and a project built in the test, is serialized, parsed, and
  `toStrictEqual` to what went in.
- **Criterion 2, met on disk.** `serialize.test.ts` *unknown presets survive load and save*:
  `transition.future.swirl@3` with three parameters and the font `future-font-9` from
  `v1-every-field`, and `effect.unknown-yet@7` of a built project through save, load, and save.
- **Criterion 3, met on disk.** A failure is `{ ok: false, error }` with a `ProjectFileErrorCode`
  and issues that each carry a `ProjectIssueCode` and a JSON path; the F4 tests in `parse.test.ts`
  expect the path, such as `['sequence', 1, 'duration']`.
- **Criterion 4, met on disk.** The F5 tests: a version 2 file with an unknown field opens with
  `readOnly: { code: 'newer-schema-version', fileVersion: 2, supportedVersion: 1 }` and without
  the field; one whose known fields fail is `unreadable-newer-version` with its issues.
- **Criterion 5, met with this change.** Architecture §5.2 lists the `Asset` union, its metadata,
  locations, and fingerprint, with §5.3, §6.1, §2, §4, and §17 updated (P2); the documents are
  committed with C3.
- **Criterion 6, met on disk by reading.** Each of S1 to S8 and I1 to I11 has a `describe` of its
  own in `schema.test.ts` or `validate.test.ts`; F1 is pinned in `migrations.test.ts` and
  `index.test.ts`, F2 to F5 and F7 in `parse.test.ts`, F6 in `serialize.test.ts`, and F8 in
  `migrations.test.ts`; F9's fixtures hold what F9 lists (searched in `v1-every-field.ts`: four
  platforms, a video with and one without audio and frame rate, a text clip, captions, narration
  on a video clip at speed 2, number, string, and boolean parameters, fades, stabilization, an
  unknown preset and font, backslash paths, `\n`, `\u2028`, and a character outside the Basic
  Multilingual Plane). No throw: `parse.test.ts` *F7 nothing is thrown* (hostile strings and every
  prefix of a fixture) and `validate.test.ts` *hostile but schema-valid projects*; by reading,
  `parseProjectFile` catches `JSON.parse` and each migration step, and `validateProject` turns
  every `TimingError` into an issue. The Reviewer's fuzz and random projects found no exception, on
  the code before the fixes.
- **Criterion 7, met on disk.** `from 'zod'` appears only in `project-file/schema.ts` among source
  and tests (searched; elsewhere only as a string in `tools/lint/package-boundary.test.ts` and in
  the git-ignored `packages/core/dist/`, which nothing imports: the package exports `src/`).
  `project-file/index.ts` re-exports nothing from `schema.ts`; `ParsedProject`, a Zod output type,
  is exported by `schema.ts` only for the type-level test. `3f8ee52` changed exactly C1's files
  (`packages/core/package.json` with `"zod": "^4.6.7"`, `pnpm-lock.yaml`, `eslint.config.js` with
  `allowedImports.core` `['zod']`, and the two lint tests) and C2's; C3 changes no configuration.
- **Criterion 8, fixtures met on disk; freeze not met.** `fixtures/index.ts` registers `v1-empty`,
  `v1-skeleton`, and `v1-every-field`, each a `String.raw` literal with no `${` and no backtick but
  its delimiters (counted), imported only by tests (searched); `migrations.test.ts` checks that
  every version up to the current one has a fixture and that each declares its version. **Schema
  version 1 is not frozen:** the user has not yet done the freeze review (Q1.9).
- **Criterion 9, the Coder's report only.** Run once by the Coder after the fixes, from the
  repository root, all exit 0: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`
  (21 files, 2661 tests, 464 in `core`), `pnpm test:golden`, and `pnpm build`. On disk: 21 test
  files (counted); the timing test files are unchanged since `3f8ee52`, so stage 1.1's 128 tests
  and C2's 18 are still there; 2661 = 2343 after C2 + 318, and 464 = 146 + 318 (the Planner did not
  recount the `it.each` rows).
- **Verdict.** Every criterion holds on disk except the freeze, which waits for the user; the gate
  rests on the Coder's report, and the fixes on the Coder's word and the Planner's reading. The
  stage stays **In progress**. When the user answers Q1.9, the Planner records the freeze date
  here, in §6, and in the roadmap's approvals, and marks the stage Complete. If the answer asks for
  changes, the Coder makes them in place, fixtures included, and runs the gate once, and the
  Planner checks them on disk first.

**Accepted limits** (recorded by the Reviewer, part of the freeze review):

- Validation keeps clip starts and the movie duration safe integers, not every derived end: a
  caption or audio clip whose end lies beyond `Number.MAX_SAFE_INTEGER` loads. Stage 1.4 computes
  such ends without rounding them to doubles (added to its exit criteria).
- A newer file that adds a value to a fixed set, such as a new clip kind, or whose asset has a
  location only for a new platform key, does not open at all (`unreadable-newer-version`) rather
  than read-only: the lenient read ignores unknown keys, not unknown values of known fields.
- `serializeProject({ ...readOnlyProject, schemaVersion: 1 })` is not prevented and would drop the
  ignored fields; `app-state` must keep a read-only project read-only (Phase 6 Q6.6).
- Three overlapping transitions load, because the minimum clip duration's margin is not a load
  error; the compiler clamps them (stage 1.4).
- A repeated key in one JSON object, `schemaVersion` included, keeps its last value.
- Preset IDs have no length limit; IDs and font IDs are capped at 64 characters. A point for the
  freeze review.

#### Freeze review (prepared 2026-11-27, Q1.9)

Every decision of schema version 1 that the user has not yet approved. Approving them freezes
version 1 (ADR-0010). *Later* says what a change costs after the freeze: **relax** — a version
bump whose migration only raises `schemaVersion`; every existing file stays valid, but older apps
open new files read-only; **reshape** — a migration that rewrites existing files, and must be
right for every file users have; **code** — no file change, possible at any time.

| # | Decision | Current value | Why | Later |
|---|---|---|---|---|
| 1 | Start strict | Where the documents leave a range or a format open, the strictest one the product needs today | Relaxing a rule leaves every file valid; tightening one breaks files users have | Principle for every later change |
| 2 | Model types (M1 to M3) | Every property and array `readonly`; the hand-written types are the source of truth and a type-level test holds the schema to them; `AssetId` and `ClipId` branded | Revisions are immutable; Zod stays private to `core`; mixing up ID kinds is a compile error | Code |
| 3 | IDs (M4, I1) | 1 to 64 of `A–Z a–z 0–9 _ -`, starting with a letter or digit; unique across assets, visual clips, captions, music tracks, and audio clips | Admits UUIDs (Q1.5) and readable IDs; excludes the empty string and `__proto__`; any item is named by its ID alone | Longer or more characters: relax. Narrower: reshape |
| 4 | Preset IDs (S4) | Dot-separated lowercase kebab-case segments, `@`, a version from 1 without leading zeros; **no length limit**; any well-formed ID accepted, known or not | ADR-0007's versioned IDs, one spelling each | **Recommendation: cap at 64 characters like IDs**, unless you want longer: relaxing later is free, tightening is not. Before the freeze, one line and a test, in place |
| 5 | Font IDs (S4) | Lowercase kebab-case, 1 to 64 characters | Catalog names (architecture §8.5.1) | Relax |
| 6 | Unknown fonts and presets | Kept unchanged through load and save; not load errors; the compiler falls back with a diagnostic | Projects stay readable across app versions and devices (ADR-0007) | — |
| 7 | Colour (M5) | `#rrggbb`, lowercase sRGB, no alpha | 8-bit sRGB pipeline; nothing transparent in the specification; one spelling keeps the round trip exact | Alpha or other spellings: relax |
| 8 | Rect (M6) | `{ x, y, width, height }` in 0–1, origin top left, y downward; `x`, `y` ≥ 0, sizes > 0, inside the unit square | The usual form for canvas and WebGL; commands use the same check | Other bounds: relax. Another form: reshape |
| 9 | Other ranges (S1, S2, S5, M7, M10) | Volumes 0–2; ducking and stabilization 0–1; speed > 0; text size > 0 and ≤ 1; durations of photo and text clips, transitions, captions, and assets > 0; aspect `w`, `h` positive integers, not reduced; at least one music track and one location per asset | §5.2 where it says so; otherwise start strict | Relax |
| 10 | Asset union and metadata (M8) | A union by kind. Photo: MIME type, width, height, EXIF orientation 1–8. Video: MIME type, duration, coded width and height, rotation, optional rational frame rate, codec string, optional audio stream. Audio: MIME type, duration, codec, sample rate, channels | The type knows a video has a duration; architecture §9's probe list; variable-frame-rate video has no exact rate | A new optional field: relax. A new required field or asset kind: reshape, and older apps cannot open such files (row 15) |
| 11 | Locations per operating system (M8) | Keys `windows`, `macos`, `linux`, `android`; the Android value is the path inside the app media folder; opaque to `core` | Paths differ in form per system; one file opens on several devices | A new key such as `ios`: relax, but an older app cannot open an asset located only there (row 15) |
| 12 | Fingerprint form (M9) | `fp1-<size>-<64 lowercase hex>`, size in decimal without leading zeros | One string compares and keys caches; `fp1` lets a later algorithm coexist; a valid file name everywhere | A new algorithm: relax (`fp2` beside `fp1`). Phase 3 stage 3.2 pins the sampled bytes without changing the form |
| 13 | Validation (S, I) and what is not a load error | One value at a time in the schema, relations in `validateProject`; `core`'s own issue codes with a JSON path; `parseProjectFile` returns a result. Not load errors: the minimum clip duration's margin (three overlapping transitions load; the compiler clamps), ranges beyond the probed duration, unknown presets and fonts, items past the end, unused assets | Stage 1.3 reuses `validateProject`; a project must not become unopenable for what the compiler can handle | Code; making one of them a load error is tightening |
| 14 | Migrations on raw JSON (F3) | Each step takes and returns the raw JSON object and raises `schemaVersion` by one; only the current schema checks the result; a fixture per version | Old versions' types are not kept | Code |
| 15 | Newer-version behaviours (ADR-0010, *Accepted limits*) | An unknown field: opens read-only. A new value in a fixed set (a clip kind) or an asset located only under a new platform key: does not open. `serializeProject` checks only `schemaVersion`, so `app-state` keeps read-only projects read-only. A repeated key keeps its last value; one leading byte-order mark is dropped; `__proto__` keys are rejected; derived ends beyond the safe range load | One user, for whom updating an app is cheap; the lenient read reuses the app's own schema | Opening such files read-only would need older apps to skip unknown items: it must be built into version 1's apps, so decide now. Recommendation: accept |
| 16 | Serialization format (F6) | `schemaVersion` first, keys sorted, two-space indentation, LF, final newline; no validation on save; any version but the current one refused (ADR-0010) | Equal projects give equal text; a command bug never blocks a save | Code (readers parse JSON, not layout) |
| 17 | What a read-only project allows (Phase 6 Q6.6) | Not decided; not part of the file | — | **Recommendation:** play and export allowed, with a **Notice** naming both versions; editing, Save, Save As, and autosave disabled. Needed before Phase 6 stage 6.3 |
| 18 | Specification §1 (the user's document) | Says nothing about versions | Product behaviour belongs there | **Recommendation:** add the bullet "A project saved by a newer version of MovieMaker opens read-only, with an explanation; updating the app makes it editable." |
| 19 | Fixtures (F9) | `v1-empty`, `v1-skeleton`, `v1-every-field` as on disk; their preset IDs are guesses that load as unknown if Phase 2 names presets differently | What version 1 files look like | Never edited after the freeze |

**Answering "approved as written"** approves every row as written, recommendations included: the
first project file schema is approved, and schema version 1 and its fixtures are frozen as
approved, on the date of the answer. The 64-character cap on preset IDs (row 4) is part of what is
approved, so the Coder applies it in place right after; it is the only in-place change after that
date. The Planner marks stage 1.2 Complete once that change has passed the gate and been checked,
and records the date in §6 and the roadmap's approvals. Q6.6 is answered as recommended,
and the Planner adds the bullet of row 18 to specification §1. From then on every change to the
project model raises `schemaVersion` and adds a migration tested from a stored fixture
(ADR-0010, AGENTS.md *Conventions*). Any row can instead be answered with a change, which is made in
place before the freeze.

### 1.3 Commands and history

- **Outcome:** a command type that takes a revision and returns a new immutable revision, an undo and
  redo stack with structural sharing, and transient revisions for gestures (architecture §6). The
  skeleton commands: add clips, remove clips, reorder, trim, change duration, set transition, set
  Pan & Zoom, and add, move, and trim a music clip. A trim or duration change that breaks the minimum
  duration scales both transitions of the clip proportionally and returns a notice.
- **Owner:** Coder.
- **Depends on:** 1.2's code (sub-step C3), not on the freeze of schema version 1 (*decided
  2026-11-27 with P2*, §4). A change the freeze review asks for is made in place, in 1.3's tests too.
- **Exit criteria:**
  - Every command has an undo test (test instructions).
  - A gesture of many transient updates followed by one commit is one undo step.
  - Proportional transition scaling is pinned by tests, including the first clip's transition.
  - Commands return notices as data; `core` never formats UI text.
  - *Added 2026-11-27 with the stage 1.2 plan:* every command test also checks that
    `validateProject` finds no issue in the revision the command returns, and the injected ID
    generator (Q1.5) yields IDs of the form of stage 1.2 rule M4.

### 1.4 Edit plan compiler

- **Outcome:** a pure, memoized `compile(revision, mode)` producing visual segments (clip layer,
  transition segments with the outgoing layer, the project background for the first clip), audio
  segments with gain envelopes (music; embedded video audio at speed 1, Q1.3), the movie duration, and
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
  - *Added 2026-11-27 with the stage 1.2 plan:* a source range beyond its asset's probed duration
    produces a diagnostic, never an exception (stage 1.2 does not reject it on load).
  - *Added 2026-11-27 with stage 1.2's documents (P2):* a caption or audio clip whose end lies
    beyond `Number.MAX_SAFE_INTEGER`, which stage 1.2 loads, is computed without rounding to
    doubles and produces a diagnostic or a clamp, never an exception.
  - The plan passes `structuredClone` unchanged.
  - Compiling the same revision twice returns the same object (memoization).

## 4. Decisions already taken

- The model, timing, and anchors follow architecture §5 and ADR-0003, ADR-0004.
- The runtime schema library is Zod (architecture §5.3), approved by the user on 2026-11-27 (Q1.4).
- File reading and writing belong to `platform`; `core` only serializes.

Answered by the user on 2026-11-27, each as recommended (§5):

- **Q1.1:** schema version 1 holds the full model of architecture §5.2, so Phase 8 adds commands,
  not migrations, for the fields it already describes.
- **Q1.2:** `Asset` has an ID, a kind (photo, video, audio), a fingerprint, the original file name,
  probed metadata, and the last known location per platform; the type is added to architecture
  §5.2. The shape of the metadata and the locations is stage 1.2's rule M8, open to review.
- **Q1.3:** the skeleton includes embedded video audio at speed 1 only (stage 1.4, Phase 4).
- **Q1.4:** Zod (MIT) is approved. The approval covers the dependency; the allowlist entry, the
  `package.json` dependency, and the lockfile are stage 1.2's sub-step C1.
- **Q1.5:** `core` takes an injected ID generator; apps pass `crypto.randomUUID`, tests a
  deterministic one (stage 1.3).
- **Q1.6:** the CI workflow is added now, as a separate Coder change on `ubuntu-latest`, outside
  this phase's stages; it was under way when stage 1.2 was planned.
- **Q1.7:** `schemaVersion` stays one integer and every increase counts as major. An app edits
  files up to its own version, older ones after migration, and validates them strictly: an unknown
  field is an error naming its path, never dropped silently on the next save. A file with a newer
  version opens read-only, read leniently with its unknown fields ignored, and `serializeProject`
  refuses to write it back; if even its known fields fail, it does not open. Recorded in
  [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md); rules F4, F5, and F6's
  refusal implement it.
- **Q1.8:** schema version 1 and its fixtures freeze when the user has reviewed the stage 1.2
  decisions below, and at the latest before Phase 6 saves the first real project file. Until then,
  a change the user asks for is made in place, fixtures included, without a version bump or a
  migration, because no real project file exists. The freeze date goes into the roadmap's
  approvals (§6 there) and this document's stage log. Also in ADR-0010.

Taken by the Planner while planning stage 1.2 (2026-11-27), **open to the user's review** (Q1.8).
The user did not comment on them when answering Q1.7 and Q1.8 (2026-11-27), so they stay open to
review until version 1 is frozen. Sub-step C3 builds on them meanwhile: a change asked for in the
review is made in place before the freeze, without a migration. The reasons are in the stage 1.2
plan under each rule; in short:

- **Start strict** where the documents leave a range or a format open: relaxing a rule later
  leaves existing files valid, tightening one does not.
- **Model types (M1 to M3):** readonly throughout; the hand-written types are the source of truth
  and a type-level test holds the schema to them; `AssetId` and `ClipId` are branded strings.
- **Formats (M4 to M9):** IDs of 1 to 64 characters from letters, digits, `_`, and `-`; `Color` as
  `#rrggbb` without alpha; `Rect` as `{ x, y, width, height }` inside 0–1; `Asset` as a union by
  kind with metadata per kind, locations per operating system; fingerprints as
  `fp1-<size>-<sha256 hex>`.
- **Validation (S, I):** one value at a time in the schema, every relation between values in one
  function, `validateProject`, which stage 1.3's tests reuse; IDs unique across every kind;
  fingerprints unique; asset kinds must match clip kinds; `__proto__` keys rejected; the minimum
  clip duration's margin and source ranges beyond the probed duration are not load errors.
- **Files (F):** loading returns a result rather than throwing; issues carry `core`'s own codes and
  a JSON path; `serializeProject` is deterministic and does not validate; migrations run on raw
  JSON; fixtures are TypeScript modules holding the file text. (The strict and lenient forms and
  the refusal to write any version but the current one are the user's, Q1.7 above.)
- **Accepted limits** of the review (stage 1.2 *Check of the exit criteria*), and preset IDs
  without a length limit. The *Freeze review* table in stage 1.2 lists all of these as one
  checklist (Q1.9).

Taken by the Planner with stage 1.2's documents (P2, 2026-11-27):

- **Stage 1.3 depends on 1.2's code, not on the freeze.** Why: 1.3 needs the model and
  `validateProject`, which exist; a change asked for in the freeze review is made in place before
  the freeze, in 1.3's tests too, and costs no migration. Waiting would idle the phase on a review
  that is not on its path.
- **The architecture marks the formats and rules of version 1 that the user has not reviewed as
  provisional until the freeze** (architecture §5.2, §5.3, §17). Why: it describes structure,
  and an agent-chosen rule must not read as settled there.
- **The test convention covers every public export, types included**: a test imports it from the
  `index` that exports it. Why: the Reviewer's finding named exported functions; types follow the
  same rule in stage 1.1's tests (`TimingErrorCode` from `./index`), and the rule then needs no
  judgement.
- **What a read-only project allows is Phase 6 Q6.6**, not a Phase 1 question. Why: `core` only
  reports the reason; `app-state` and the desktop UI of stage 6.3 act on it. It is in the freeze
  checklist because it completes the user's picture of the version policy.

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
  configuration change named in that stage's plan. (*Stage 1.2 plan, 2026-11-27:* fixtures are
  TypeScript modules holding the file text, so no configuration changes.)
- No CI yet; the workflow is added once this phase has real tests (Phase 0 Q0.4). When exactly is
  Q1.6. (*Q1.6 answered 2026-11-27:* now, as a separate change.)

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
| Q1.1 | Does `schemaVersion` 1 contain the full model in architecture §5.2, or only the skeleton subset? | The full model. Phase 8 then adds commands, not migrations, and the first saved files stay readable. | Resolved 2026-11-27: accepted (§4) |
| Q1.2 | What fields does `Asset` have? Architecture §6.1 lists them in prose only. | ID, kind (photo, video, audio), fingerprint, original file name, probed metadata, and last known location per platform. Add the type to architecture §5.2. | Resolved 2026-11-27: accepted (§4) |
| Q1.3 | Does the skeleton include embedded video audio, at speed 1 only? | Yes. It is cheap once the mixer exists, and it exercises the transition crossfade and A/V sync early. | Resolved 2026-11-27: accepted (§4) |
| Q1.4 | Approve Zod (MIT)? | Yes. | Resolved 2026-11-27: accepted (§4) |
| Q1.5 | How does `core` create IDs without a platform API? | Inject an ID generator. Apps pass `crypto.randomUUID`; tests pass a deterministic one. | Resolved 2026-11-27: accepted (§4) |
| Q1.6 | When is the CI workflow accepted in Phase 0 Q0.4 added, and on which runner? Q0.4 says "once Phase 1 has real tests"; stage 1.1 writes the first ones. | Right after stage 1.1 lands, as a separate small Coder change: a GitHub Actions workflow on `ubuntu-latest` running `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and `pnpm test`. It would be the first POSIX run, so the lint-rules case that expects a different rule on POSIX (Phase 0 stage 0.3 *Known limits*) may need a fix in that change. It takes effect only when the branch is pushed. | Resolved 2026-11-27: accepted (§4) |
| Q1.7 | What does "a newer major version" mean, and what happens to fields an app does not know? Architecture §5.3 opens a file with a newer *major* version read-only, but §5.2 types `schemaVersion` as one number. This fixes the compatibility of every future project file. | `schemaVersion` stays one integer, and every increase counts as major: an app edits files up to its own version (older ones after migration) and opens a greater version read-only. Files it may edit are validated strictly, so an unknown field is an error naming its path and is never dropped silently on the next save. A newer file is read with its unknown fields ignored, is never written back (`serializeProject` refuses it), and is rejected with its issues if even its known fields fail. An older app never edits a newer file. Why: keeping unknown fields through every command (split, copy, paste between projects) is complex and easy to get wrong, dropping them loses data, and an app update is cheap for one user. The alternative is a two-part version in which an older app edits a newer-minor file, keeping or dropping the fields it does not know. Recorded as ADR-0010; "major" leaves §5.3. | Resolved 2026-11-27: accepted (§4, [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md)) |
| Q1.8 | When is schema version 1 frozen? AGENTS.md says every model change bumps `schemaVersion` and adds a migration, but until the user has reviewed the decisions of stage 1.2 (§4), no project file exists outside the tests. | Version 1 and its fixtures freeze when the user has reviewed those decisions, and no later than the first project file saved outside the tests (Phase 6 stage 6.3). A change asked for in that review is made in place, fixtures included, without a version bump or migration; after the freeze the AGENTS.md rule applies unchanged. The freeze date goes into the roadmap's approvals (§6 there). | Resolved 2026-11-27: accepted (§4, ADR-0010). The freeze itself, the user's review of §4, still blocks 1.2 Complete |
| Q1.9 | The freeze review: do you approve schema version 1 as listed in stage 1.2 *Freeze review*, the first project file schema? | Approve as written, with the 64-character cap on preset IDs (row 4), Phase 6 Q6.6 as recommended (row 17), and the bullet for specification §1 (row 18). *Approved as written* is defined under the table. Any row can be changed instead, in place, before the freeze. | 1.2 Complete; must be answered before Phase 6 saves the first real project file |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-27 | Phase 0 Complete. The constraints it settled for `core` recorded in §4. |
| 2026-11-27 | **Phase 1 started; stage 1.1 In progress.** Checked against §5, architecture §5.1, §5.2, §7, and ADR-0003: Q1.1 to Q1.5 block 1.2 to 1.4, not 1.1, so 1.1 starts before they are answered (the handoff had said to answer them first, which the roadmap rule does not require). File-level plan, rounding rules R1 to R6, and test list in stage 1.1; three exit criteria added; the Planner's decisions in §4. Q1.6 opened on CI. The glossary gains *Movie duration* and *Minimum clip duration*. No ADR; architecture §7 gains one clause, the limit of the mapping to `out − 1`. |
| 2026-11-27 | **Stage 1.1 Complete.** Implemented by the Coder in `packages/core/src/timing/`; reviewed by the Reviewer, who verified R1 to R5 with `BigInt` references and found eight issues, all fixed by the Coder. Every exit criterion checked on disk by the Planner; the gate after the fixes (all six commands exit 0; 16 files, 2281 tests, 128 in `core`) is the Coder's report, with counts matching on disk. Plan corrected: frame-rate test 5 uses frame 40 883 594 174, because frame 9 000 000 001 does not tell exact from double arithmetic. The validation order of R6 recorded as a decision (§4). The test instructions record the unit test style these tests established. Stage 1.2 is next, blocked by Q1.1, Q1.2, and Q1.4. |
| 2026-11-27 | **Q1.1 to Q1.6 answered by the user, each as recommended** (§4): the full model in schema version 1, the `Asset` fields, embedded video audio at speed 1, Zod approved, an injected ID generator, and CI now as a separate Coder change on `ubuntu-latest`. |
| 2026-11-27 | **Stage 1.2 In progress.** File-level plan with rules M1 to M10, S1 to S8, I1 to I11, F1 to F9, sub-steps C1 to C4, and its test list; four exit criteria added; Zod 4.6.7 checked by the Planner outside the repository (MIT, no dependencies or install scripts, compiles with `core`'s library settings and adds no DOM or Node global). The Planner's decisions in §4 are open to the user's review. Q1.7 (version policy, blocks sub-step C3) and Q1.8 (freeze of version 1, blocks Complete) opened. One exit criterion each added to stages 1.3 and 1.4. The glossary gains *Caption*, *Narration*, *Preset*, *Media fit*, *Project file*, *Project revision*, and *Fingerprint*. ADR-0010 planned once Q1.7 is answered; the architecture is updated after the code lands. |
| 2026-11-27 | **Q1.7 and Q1.8 answered by the user, each as recommended** (§4), and recorded in [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md) (Active): sub-step P1 done. Architecture §5.3 rewritten around the ADR and §6.1 linked to it; the test instructions, AGENTS.md *Conventions*, and roadmap §5 gain the exception before the freeze. Rules F4, F5, and F6's refusal are now the user's decisions. The Planner's other decisions in §4 got no comment and stay open to review until the freeze. Sub-steps C1 and C2 are committed (`3f8ee52`, not yet reviewed); C3 is unblocked. Stage 1.2 stays In progress: C3, C4, the review, P2, and the user's review of §4, which freezes version 1, remain. |
| 2026-11-27 | **Stage 1.2: C3, C4, the review, and P2 done; the stage awaits the freeze review.** The Coder implemented C3 (`packages/core/src/project-file/`); the Reviewer attacked it (65 classes of invalid file, 6 000 fuzzed mutations, 20 000 random projects against an independent validator, 40 code mutations) and found four issues, all fixed by the Coder and not re-reviewed; the Coder's gate after the fixes passes (21 files, 2661 tests, 464 in `core`). Every exit criterion but the freeze checked on disk by the Planner (stage 1.2 *Check of the exit criteria*); test imports that still bypass `./index` recorded there as outstanding. P2: architecture §2 (Zod), §4 (third-party imports for `core`), §5.2 (named types, IDs, the `Asset` union, fingerprints, provisional formats), §5.3 (schema, invariants, loading, saving, migrations, limits), §6.1 (asset reference, untrusted locations), and §17 updated; the test instructions gain *Stored project files*, `zod` among `core`'s test imports, and the import rule for public exports. The Reviewer's accepted limits, the *Freeze review* checklist, and Q1.9 added; stage 1.3 now depends on 1.2's code, not on the freeze (§4); stage 1.4 gains an exit criterion on derived ends beyond the safe range. Phase 6 gains Q6.6 (what a read-only project allows) and a stage 6.2 criterion on untrusted locations. |

## 7. Handoff

- **Read first:** stage 1.2 *Freeze review* and *Check of the exit criteria*, §4 and §5 of this
  document, [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md), architecture §5.2,
  §5.3, §6, and §6.1, the test instructions, and the public API of `@moviemaker/core`
  (`packages/core/src/index.ts`).
- **Done:** stage 1.1 is Complete (2026-11-27). Stage 1.2's code (C1 to C3), gate (C4), review,
  fixes, and documents (P2) are done; it stays In progress only for the freeze review.
- **First, for the Orchestrator:** the Coder commits C3 together with the P2 documents (exit
  criterion 5 asks for one change), with the import fixes listed under *Check of the exit
  criteria* if they fit in that commit, else with the next change to those test files; whoever
  runs the next gate reports `core`'s 464 tests.
- **For the user:** the freeze review, Q1.9: the table in stage 1.2 *Freeze review*. Answering
  "approved as written" freezes schema version 1 and its fixtures, approves the first project file
  schema, and lets the stage be marked Complete once the preset-ID cap has landed; it must happen
  before Phase 6 saves the first real project file.
- **Do next:** after Q1.9, the Coder makes any change the answer asks for in place (at least the
  preset-ID cap if approved as written) and runs the gate once; the Planner checks it, records the
  freeze date, marks stage 1.2 Complete, and adds the specification bullet if approved. Stage 1.3
  may start now, before the freeze (§4): the Planner writes its file-level plan first (Q1.5's
  injected ID generator; every command test also runs `validateProject`).
