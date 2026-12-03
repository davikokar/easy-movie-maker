# Phase 1 — Core Model and Edit Plan

**Status:** Complete (2026-11-30; started 2026-11-27) · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 1.1 | Time and sequence timing | Complete (2026-11-27) — exit criteria checked on disk by the Planner; its 128 tests also pass in the Reviewer's independent gate in a fresh clone of `2bdfa42` (stage 1.2 *Closing check result*) |
| 1.2 | Project model, schema, and serialization | Complete (2026-11-27) — schema version 1 approved and **frozen by the user on 2026-11-27** (Q1.9), the preset-ID cap applied (`25ed1b5`); every exit criterion, the freeze included, checked on disk by the Planner; the final code and the gate checked independently by the Reviewer in a fresh clone of `2bdfa42` (stage 1.2 *Closing check result*) |
| 1.3 | Commands and history | Complete (2026-11-29) — every exit criterion checked on disk by the Planner (stage 1.3 *Check of the exit criteria*); the code of `4d38892` and its gate checked independently by the Reviewer in a fresh clone; the review fixes of `00b0ae3` rest on the Coder's gate and mutation proofs |
| 1.4 | Edit plan compiler | Complete (2026-11-30) — every exit criterion checked on disk by the Planner (stage 1.4 *Check of the exit criteria*); the code of `3299cd7` and its gate checked independently by the Reviewer in a fresh clone, with an oracle and 36 mutations; the review fixes of `394ae03` rest on the Coder's gate; Q1.12 to Q1.15 answered by the user as recommended (2026-11-30) |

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
  re-runs all 128; if a timing test fails there, this stage reopens. (*Closed 2026-11-27:* the
  Reviewer's independent gate in a fresh clone of `2bdfa42` ran 143 timing tests, stage 1.1's 125
  and C2's 18, and `index.test.ts`'s 4, all passing, so every one of stage 1.1's 128 tests has now
  passed outside the Coder's working tree; stage 1.2 *Closing check result*.)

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
    fixture, and schema version 1 is frozen as Q1.8 decides. (*Met 2026-11-27:* frozen by the
    user's answer to Q1.9.)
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
  before the fixes, which touched only issue messages (`describeIssue`) and tests. (*Corrected
  2026-11-27 after the freeze:* `describeIssue` assigns each Zod issue its `ProjectIssueCode` as
  well as its message, so the fixes also decide codes; see *Check after the freeze*.)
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
  these files; no behaviour depends on them. (*Resolved:* changed in the C3 commit `682dc6b`;
  checked on disk on 2026-11-27: public exports come from `./index` or `../model/index`, and only
  the internal `formatPath` from `./errors`.)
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
  freeze review. (*Superseded 2026-11-27:* preset IDs are capped at 64 characters, the `@version`
  suffix included, by the approved row 4, `25ed1b5`.)
- *Added 2026-11-27 by the closing check (U2):* number text that `JSON.parse` turns into an
  integer is accepted as that integer: `2000000.0000000001` loads as 2 000 000, and `1e-400` and
  `-1e-400` load as 0. Like a repeated key, it cannot be detected without a JSON parser of `core`'s
  own, and the next save writes the integer.
- *Added 2026-11-27 by the closing check (U1, open for the user in §5):* a file of a later version
  that uses a value a later version allows and version 1 does not, such as a preset ID longer than
  64 characters, a colour with alpha, a volume above 2, or an `fp2` fingerprint, does not open in a
  version 1 app at all (`unreadable-newer-version`, `invalid-format` or `out-of-range` at the exact
  path), because the lenient read applies version 1's ranges and formats to every field it knows
  (ADR-0010). The same holds for every later relaxation in every older app. (*Accepted by the user
  on 2026-11-28, §4.*)

#### Freeze review (prepared 2026-11-27, Q1.9)

Every decision of schema version 1 that the user has not yet approved. Approving them freezes
version 1 (ADR-0010). *Later* says what a change costs after the freeze: **relax** — a version
bump whose migration only raises `schemaVersion`; every existing file stays valid, but older apps
open new files read-only; **reshape** — a migration that rewrites existing files, and must be
right for every file users have; **code** — no file change, possible at any time.

> *Corrected 2026-11-27 after the closing check; the table stays as approved.* The definition of
> **relax** above, and row 4's "relaxing later is free", were wrong for older apps, and rows 4 and
> 15 were approved on that basis. Relaxing a rule is free for existing files, which stay valid,
> and for the app that relaxes it. It is not free for older apps: their lenient read ignores
> unknown fields but checks every field they know against their own version's ranges and formats
> (ADR-0010), so a file that **uses** a relaxed value (a preset ID of 65 characters, a colour with
> alpha, a volume above 2, an `fp2` fingerprint, a location only under a new platform key) does
> not open in them at all; only a later file that uses no relaxed value opens read-only. Row 15
> named only new values of a fixed set and new platform keys; every *relax* in rows 3, 4, 5, 7, 8,
> 9, 11, and 12 has the same cost. The code matches ADR-0010; the record described the cost
> wrongly. Whether to accept that is U1 (§5). (*Accepted by the user on 2026-11-28.*)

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

**Answered 2026-11-27: approved as written.** The user approved every row, confirming the
recommendations of rows 4 (preset IDs capped at 64 characters, the `@version` suffix included),
15 (the newer-version behaviours as written), 17 (Phase 6 Q6.6: play, seek, and export allowed with
a **Notice** naming both versions; editing, Save, Save As, and autosave disabled), and 18 (the
specification §1 bullet). **Schema version 1 and its three fixtures are frozen as of 2026-11-27**;
it is the first project file schema the user has approved. The table above is kept as the record
of what was approved; its row 4 *Current value* describes the code before the cap.

#### Check after the freeze (2026-11-27)

Read on disk by the Planner at `25ed1b5`, with a clean working tree. The Planner ran no build or
package script.

- **Row 4, applied in place by the Coder in `25ed1b5`, the only change after the approval.**
  `presetId` in `project-file/schema.ts` accepts a string only if `s.length <= 64` and the S4
  pattern matches, so the `@version` suffix counts toward the 64. It is the one validator of every
  place a preset ID appears, nine in all: a visual clip's effects, entry fade, exit fade,
  transition, and Pan & Zoom `presetId`, and the entry and exit presets of a text clip and of a
  caption (both use the one text block schema). A longer ID is `invalid-format`, with `core`'s own
  message naming the limit. Tests, counted on disk: 20 added to `schema.test.ts` (an `it.each` over
  the nine places accepting 64 characters, one rejecting 65 with code and path, the suffix counted,
  the message) and one to `serialize.test.ts` (an unknown 64-character ID through save, load, and
  save). The commit changes exactly those three files. No fixture has changed since `682dc6b`, and
  the longest preset ID in them has 25 characters (`transition.future.swirl@3`), so they stay
  valid. The cap's tests use the strict form; the lenient form shares the same `presetId`.
- **Rows 17 and 18 recorded:** Phase 6 Q6.6 is resolved there, and specification §1 has the
  bullet.
- **Criterion 8, now met:** the fixtures are registered (unchanged since the check above) and
  version 1 is frozen. Criteria 1 to 7 hold as checked above; the cap changes none of them, and
  criterion 2 still holds for an unknown ID of up to 64 characters (the new `serialize.test.ts`
  case). Criterion 9 holds by its own wording, on the Coder's report below.
- **What rests on the Coder alone.** (1) The gate after the cap, all six commands exit 0:
  `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test` (21 files, 2 682 tests, 485 in
  `core` = 464 + 21), `pnpm test:golden`, and `pnpm build`. No one else has run a gate since
  Phase 0's clone check; stage 1.1's 128 tests, too, have been seen passing only by the Coder.
  (2) The fixes after the Reviewer's attack. `describeIssue` decides each Zod issue's code as well
  as its message, so the code that assigns `ProjectIssueCode`s was rewritten after the attack; the
  Planner read it, but nobody has run the attack against it. The attacked code was never
  committed, so `git diff` cannot show the difference. (3) That the cap's tests fail without the
  cap (the Coder's mutation). (*All three checked independently on 2026-11-27: Closing check
  result.*)
- **Verdict: stage 1.2 stays In progress for one closing check.** Every exit criterion holds on
  disk, the freeze included. It is not marked Complete yet because the freeze makes version 1's
  behaviour permanent: from now on a defect in what it accepts or rejects cannot be fixed in
  place, only by a new schema version or by rejecting files that were valid (ADR-0010).
  (*Corrected 2026-11-27 after the closing check:* this said "what it accepts or which code it
  reports". Issue codes and messages are not stored in a `.mmproj` file; row 13 of the freeze
  review classes them as code, changeable at any time. Only what version 1 accepts or rejects is
  permanent.)
  That behaviour now rests on code that only its author has run since the review. Stage 0.3 was
  closed on an independent reproduction for the same reason; stage 1.1 was closed on the Coder's
  report because nothing irreversible depended on it. The check is short, and stage 1.3 does not
  wait for it.

**Closing check** (for a Reviewer, scheduled by the Orchestrator). In a fresh clone of the commit
that holds these documents, whose `packages/` are identical to `25ed1b5`, so that it does not share
a working tree with stage 1.3:

1. `pnpm install`, then `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
   `pnpm test:golden`, and `pnpm build`, each reported with its output. Expected: all exit 0;
   `pnpm test` reports 21 files and 2 682 tests, 485 of them in `core` (128 from stage 1.1, 18 from
   C2, 318 from C3, 21 from the cap).
2. Read `describeIssue` and `toProjectIssues` in `schema.ts`: every issue either form of the schema
   can produce gets the code that rules S1 to S8 assign, at its JSON path, and no Zod text reaches a
   message. Say whether the `default` branches can be reached by any input.
3. Run, against this code, the invalid-file classes and the fuzz of the earlier attack (or an
   equivalent set if the scratch copy is gone), at least those for S4 and S8, plus a 65-character
   preset ID at each of the nine places in the lenient form. Each must be rejected with its code,
   never thrown and never accepted.
4. Remove `s.length <= 64 &&` from `presetId`, confirm that the nine 65-character tests and the
   suffix test fail, and restore it.

If all four pass, the Planner marks stage 1.2 Complete with the check's date, and stage 1.1's
remaining caveat (its tests seen only by the Coder) closes with it. If a finding concerns what
version 1 accepts or rejects, it is not fixed silently: after the freeze, rejecting a file the code
accepts is a tightening (ADR-0010). No real project file exists before Phase 6, so an in-place fix
remains possible, but the Planner takes it to the user first.

#### Closing check result (2026-11-27)

**Run by the Reviewer on 2026-11-27**, in a fresh clone of `2bdfa42` outside the working
repository (its `packages/` identical to `25ed1b5`: `git diff 25ed1b5 2bdfa42 -- packages/` is
empty, checked by the Planner), deleted afterwards. As reported by the Reviewer; the Planner ran no
build or package script.

1. **Gate, all exit 0:** `pnpm install` (135 packages, no warnings), `pnpm typecheck`,
   `pnpm lint`, `pnpm format:check`, `pnpm test` (21 files, 2 682 tests; `core` 485: timing 143,
   which are stage 1.1's 125 and C2's 18, `index.test.ts` 4, `project-file` 338), `pnpm test:golden`
   (no specs), and `pnpm build`. All of stage 1.1's 128 tests pass.
2. **`describeIssue` and `toProjectIssues` read against S1 to S8:** the codes match the plan and
   the tests, the paths are exact, and nothing of Zod can reach a `ProjectIssue`.
3. **Attacks re-run against this code:** more than 28 000 hostile inputs with no exception; fuzz
   runs of 8 000 and 20 000 mutations; every accepted file round-trips and validates; deleting,
   nulling, or mistyping each leaf of `v1-every-field` gave exactly one issue at the exact path.
   Preset IDs of 64 and 65 characters at all nine places, in files of versions 1, 2, and 7: 64
   accepted, 65 rejected with `invalid-format` at its path, never thrown.
4. **Mutations:** 19, all caught. Deleting `s.length <= 64 &&` from `presetId` fails 11 tests: the
   nine 65-character cases, the suffix test, and the message test.

**Verdict: no hard violation; stage 1.2 may be marked Complete,** and stage 1.1's caveat closes.
**Findings**, none a defect in what version 1 accepts or rejects, so the code is unchanged:

- *The freeze record misstated the cost of relaxing a rule* (rows 4 and 15, and the definition
  of *relax*). Corrected under *Freeze review*; the consequence is U1 for the user (§5).
  ADR-0010 states it correctly and is unchanged.
- *The record said issue codes became permanent at the freeze.* They do not; corrected under
  *Check after the freeze* and in §4.
- *A missing field has no code of its own:* it is `invalid-type`, or `invalid-value` for a field
  with a fixed set of values. U3 (§5).
- *The `invalid-json` message contains the JavaScript engine's text,* and neither a message nor
  the list of issues has a size limit. U4 (§5).
- *Number text that parses to an integer is accepted* (`2000000.0000000001` as 2 000 000). U2,
  added to *Accepted limits*.

**Exit criteria, checked again on disk by the Planner on 2026-11-27** at `2bdfa42`, with a clean
working tree:

- 1 to 4: `serialize.test.ts` *round trip (exit criterion 1)* and *unknown presets survive load
  and save (exit criterion 2)*; the typed failures with paths and the `newer-schema-version` and
  `unreadable-newer-version` cases in `parse.test.ts`.
- 5: architecture §5.2 lists the `Asset` union, its metadata, locations, and fingerprint.
- 6: a `describe` for each of S1 to S8, I1 to I11, and F2 to F7 in the `project-file` tests; F1
  and F8 in `migrations.test.ts` (*the chain of this version*, *the stored fixtures (F8)*) and
  `index.test.ts`; F9's fixtures unchanged. No throw: the Reviewer's attacks above.
- 7: `from 'zod'` only in `project-file/schema.ts` among package and app sources and tests
  (elsewhere only as a string in `tools/lint/package-boundary.test.ts`).
- 8: the three fixtures last changed in `682dc6b`; version 1 frozen on 2026-11-27 (Q1.9, roadmap
  §6).
- 9: the Coder's gate (*Check after the freeze*), and now the Reviewer's independent one above,
  with `core`'s 128 stage 1.1 tests among the 485.

**Stage 1.2 is Complete (2026-11-27).**

### 1.3 Commands and history

- **Outcome:** a command type that takes a revision and returns a new immutable revision, an undo and
  redo stack with structural sharing, and transient revisions for gestures (architecture §6). The
  skeleton commands: add clips, remove clips, reorder, trim, change duration, set transition, set
  Pan & Zoom, and add, move, and trim a music clip. A trim or duration change that breaks the minimum
  duration scales both transitions of the clip proportionally and returns a notice. (*2026-11-28,
  Q1.11:* so does adding, removing, or reordering clips, for every clip whose minimum it breaks.)
- **Owner:** Coder.
- **Depends on:** 1.2's code (sub-step C3), not on the freeze of schema version 1 (*decided
  2026-11-27 with P2*, §4). (*2026-11-27:* version 1 is frozen, so 1.3 changes no model type and
  no file format; nor does it need stage 1.2's closing check.)
- **Exit criteria:**
  - Every command has an undo test (test instructions).
  - A gesture of many transient updates followed by one commit is one undo step.
  - Proportional transition scaling is pinned by tests, including the first clip's transition.
  - Commands return notices as data; `core` never formats UI text.
  - *Added 2026-11-27 with the stage 1.2 plan:* every command test also checks that
    `validateProject` finds no issue in the revision the command returns, and the injected ID
    generator (Q1.5) yields IDs of the form of stage 1.2 rule M4.
  - *Added 2026-11-27 with the plan below:* every rule C1 to C7, A1 to A5, K1 to K9, and H1 to H7
    is pinned by at least one test; no command mutates its input (tests pass deeply frozen
    projects) and the parts it does not change keep their identity.
  - *Added 2026-11-27:* every revision a command that changes the sequence returns has no minimum
    clip duration violation (`minimumDurationViolations` is empty), except a clip that was already
    shorter than the margin and has no transition left to shorten (C6).
  - *Added 2026-11-27:* a project whose `schemaVersion` is not the current one is refused by every
    command and by `createHistory` (C2).
  - *Added 2026-11-27:* Q1.10 is answered and its rule is what A4 implements. (*Answered
    2026-11-28: the earlier item gives way, [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md);
    A4 below states it.*)
  - *Added 2026-11-27 when stage 1.2 closed:* Q1.11 is answered and C6 runs after the commands
    the answer names; if the answer extends specification §5.1, the user has approved its new
    wording. (*Answered 2026-11-28: yes, after adding, removing, and reordering clips too;
    specification §5.1 carries the approved wording.*)
  - *Added 2026-11-28 (Phase 6 Q6.7):* `core` exports `DEFAULT_PHOTO_DURATION` (5 000 000 µs) and
    `DEFAULT_TRANSITION_DURATION` (1 000 000 µs), and `addClips` and `setTransition` use them as
    K2 and K7 say.
  - *Added 2026-11-27:* the gate in AGENTS.md *Definition of done* passes, run once by the Coder
    over the finished stage and reported with each command and its output; `pnpm test` still
    contains the 485 tests `core` had after stage 1.2.

#### Plan (2026-11-27; finalized 2026-11-28, ready for the Coder)

**What is decided where.** **[Doc]** marks what an existing document or a user answer fixes;
**[Rec]** marks a recommendation of this plan. None of the [Rec] rules changes the model or the
file format, so each can be revised later without a migration. (*2026-11-28:* the two forks this
plan left open are answered by the user, each as recommended: Q1.10, how a clip command resolves
captions, or narration clips, that it pushes onto each other, now
[ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md) and rule A4; and Q1.11,
whether C6 runs after adding, removing, and reordering clips, now specification §5.1 and rule C6.
Phase 6 Q6.7 fixes the default durations, which K2 and K7 use. Nothing in this plan waits for a
decision.)

- [Doc] A command takes a revision and returns a new immutable revision; a gesture updates a
  transient revision that history does not record, and its release commits one command; compound
  operations are one command; undo and redo keep a revision stack with structural sharing
  (architecture §6). The minimum clip duration, and the proportional shortening of both
  transitions with a notice when an edit breaks it: a trim, a speed or duration change, or adding,
  removing, or reordering clips; the next such edit also corrects a project opened with a clip
  that is too short (architecture §5.2, specification §5.1 as approved on 2026-11-28 with Q1.11,
  R5). Soft anchors: re-anchoring after every command; captions and narration clips pushed onto
  each other resolved by the earlier one giving way, removed only when it would become empty
  ([ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md), Q1.10); a caption
  removed with its anchor, narration re-anchored to the clip that takes its anchor's place and
  removed with the last visual clip, every adjustment reported and undone in one step
  ([ADR-0004](../adrs/0004-soft-anchors-for-captions-and-narration.md), architecture §5.2,
  specification §3, §8). A new photo clip lasts 5 s and a new transition 1 s (Phase 6 Q6.7,
  specification §3, §5.1). Music keeps absolute times. Every command has an undo
  test, and every soft-anchor rule is pinned (test instructions). The injected ID generator
  (Q1.5). Notices as data; `core` formats no UI text (stage 1.2). Read-only projects are never
  edited (ADR-0010, Phase 6 Q6.6). Schema version 1 is frozen (Q1.9).
- [Rec] Everything else below. Principle: **a command keeps every revision valid by itself**, so
  the store, the compiler, and save never meet a project that `validateProject` would reject.

**What a revision is** [Rec]: a `Project` value, with no wrapper. Why: commands, the compiler
(stage 1.4 memoizes by identity), and `serializeProject` take the same value, and history keeps the
order of revisions itself.

**Sub-steps.** One Coder runs them in order; all touch `core` only. No dependency, configuration,
lint table, or fixture changes.

| Sub-step | Owner | Outcome | Depends on |
|---|---|---|---|
| C1 Groundwork | Coder | the shared helpers moved or extracted without behaviour change, the error codes added; stage 1.2's tests pass unchanged | — |
| C2 Rules | Coder | the command types and the internal rules C4, C6, and A1 to A5, with their tests | C1 |
| C3 Commands | Coder | the eleven commands of K1 to K9, with their tests | C2 |
| C4 History | Coder | the history and gestures, the random walk, the entry point | C3 |
| C5 Gate | Coder | the six gate commands, once | C4 |
| R Review | Reviewer | the checks under *Gate and review* | C5 |
| P2 Documents | Planner | the documents under *Documents*; the exit criteria checked on disk | R |

**Files.** Under `packages/core/src/`. Tests are colocated, one per module, kebab-case (test
instructions).

| File | Sub-step | Contents |
|---|---|---|
| `model/ids.ts` (modify) | C1 | the internal `isId(value: string): boolean` (M4's pattern), moved from `project-file/schema.ts`; not re-exported from the package. *As landed:* also the internal `isPresetId(value: string): boolean` (S4's pattern with the 64-character cap), moved the same way, which `requirePresetId` uses for K7 and K8 |
| `project-file/schema.ts` (modify) | C1 | uses `isId` instead of its own pattern; nothing else changes (version 1 is frozen; the S4 tests must pass unchanged). *As landed:* uses `isPresetId` too |
| `project-file/validate.ts` (modify) | C1 | internal helpers extracted from rules I1, I7, and I8 for commands to reuse: every ID of a project, and the sequence's effective durations and clip starts; behaviour unchanged. *As landed:* `forEachProjectId` and `effectiveDurations` only. Commands take clip starts from timing's `sequenceTiming`, the one function that derives them ([ADR-0003](../adrs/0003-integer-microsecond-time-and-derived-sequence-timing.md)), not from a helper of `validate.ts` |
| `commands/guards.ts`, `guards.test.ts` | C1 | *Added as landed (not in the plan):* internal, not re-exported: the version check of C2; the argument guards of C5 (`requireMicros`, `requireIndex`, `requireDistinct`, `requirePresetId`); the lookups that throw `unknown-id` or `wrong-kind`; `sequenceDurations` and `videoDuration` (an effective duration beyond the safe range becomes a rejection, not a throw); `replaceClip` and `without` for structural sharing (C3); and the `applied` and `rejected` result builders |
| `project-file/errors.ts` (modify) | C1 | `ProjectModelErrorCode` gains `unknown-id`, `wrong-kind`, `invalid-argument`, `invalid-generated-id`, `gesture-active`, and `no-gesture` |
| `commands/types.ts` | C2 | `IdGenerator`, `CommandContext`, `CommandResult`, `CommandApplied`, `CommandRejected`, `Rejection`, `RejectionCode`, `Notice`, `NoticeCode`, `NoticeSeverity`, `CommandName`, `NewAsset`, `NewVisualClip`. *As landed:* also `PanZoom` (a photo clip's Pan & Zoom) and `TransitionArgument` (`PresetRef` with an optional duration), both exported |
| `commands/new-id.ts`, `new-id.test.ts` | C2 | internal: draws an ID from the generator and checks it (C4) |
| `commands/minimum-duration.ts`, `minimum-duration.test.ts` | C2 | internal: the proportional shortening of transitions (C6) |
| `commands/anchors.ts`, `anchors.test.ts` | C2 | internal: anchor removal, re-anchoring, and overlap resolution (A1 to A5) |
| `commands/settle.ts` | C2 | internal: the steps every command that changes the sequence runs after its own change (C7); tested through `anchors.test.ts` and the command tests |
| `commands/assets.ts`, `assets.test.ts` | C3 | `addAssets` (K1) |
| `commands/visual-clips.ts`, `visual-clips.test.ts` | C3 | `addClips`, `removeClips`, `reorderClips`, `trimClip`, `setClipDuration` (K2 to K6); the constant `DEFAULT_PHOTO_DURATION` |
| `commands/transitions.ts`, `transitions.test.ts` | C3 | `setTransition`, `maxTransitionDuration` (K7); the constant `DEFAULT_TRANSITION_DURATION` |
| `commands/pan-zoom.ts`, `pan-zoom.test.ts` | C3 | `setPanZoom` (K8) |
| `commands/music.ts`, `music.test.ts` | C3 | `addMusicClip`, `moveMusicClip`, `trimMusicClip` (K9) |
| `commands/index.ts` | C3 | re-exports the public API of the commands |
| `history/history.ts`, `history.test.ts` | C4 | the history (H1 to H7) and the random walk |
| `history/index.ts` | C4 | re-exports the public API of the history |
| `index.ts` (modify) | C4 | also re-exports `./commands/index` and `./history/index`; `PACKAGE_NAME` stays |
| `index.test.ts` (modify) | C4 | one added test: the entry point exposes the eleven commands, `maxTransitionDuration`, `DEFAULT_PHOTO_DURATION`, `DEFAULT_TRANSITION_DURATION`, `createHistory`, `execute`, `undo`, `redo`, and the four gesture functions. *As landed:* three tests, one each for the commands, the default durations, and the history functions (`canUndo`, `canRedo`, `undoName`, `redoName`, and `currentRevision` included) |

**Public API** added to `@moviemaker/core`. Names follow the glossary (*Command*, *Notice*, and
*gesture*, added with this plan; *Transition*, *Anchor*, *Caption*, *Narration*, *Trim*, *Minimum
clip duration*). Signatures are the contract; the bodies are the Coder's.

```ts
// Commands (architecture §6)
type IdGenerator = () => string;               // apps pass crypto.randomUUID, tests a deterministic one (Q1.5)
interface CommandContext { readonly newId: IdGenerator }

type CommandResult = CommandApplied | CommandRejected;
interface CommandApplied {
  readonly ok: true;
  readonly project: Project;                   // the input itself when nothing changed (C3)
  readonly notices: readonly Notice[];         // every automatic adjustment, in the order of C7
  readonly created: readonly string[];         // IDs of what the command added, in order
}
interface CommandRejected { readonly ok: false; readonly rejection: Rejection }

type Rejection =
  | { readonly code: 'clip-too-short'; readonly minimum: Micros }
  | { readonly code: 'transition-too-long'; readonly maximum: Micros }
  | { readonly code: 'beyond-source'; readonly sourceDuration: Micros }
  | { readonly code: 'before-timeline-start'; readonly minimumIn: Micros }
  | { readonly code: 'after-timeline-limit'; readonly maximum: Micros }    // as landed (00b0ae3)
  | { readonly code: 'music-overlap'; readonly otherClipId: ClipId }
  | { readonly code: 'sequence-too-long'; readonly maximum: Micros };      // as landed (4d38892)
type RejectionCode = Rejection['code'];

type NoticeSeverity = 'info' | 'warning';     // removals are warnings (UI vocabulary, Notice)
type Notice =
  | { readonly code: 'transition-shortened'; readonly severity: 'info'; readonly clipId: ClipId; readonly from: Micros; readonly to: Micros }
  | { readonly code: 'transition-removed'; readonly severity: 'warning'; readonly clipId: ClipId; readonly from: Micros }
  | { readonly code: 'caption-reanchored'; readonly severity: 'info'; readonly captionId: string; readonly anchorClipId: ClipId; readonly moved: boolean }
  | { readonly code: 'caption-shortened'; readonly severity: 'info'; readonly captionId: string; readonly from: Micros; readonly to: Micros }
  | { readonly code: 'caption-removed'; readonly severity: 'warning'; readonly captionId: string; readonly reason: 'anchor-removed' | 'same-start' }
  | { readonly code: 'narration-reanchored'; readonly severity: 'info'; readonly clipId: ClipId; readonly anchorClipId: ClipId; readonly moved: boolean }
  | { readonly code: 'narration-shortened'; readonly severity: 'info'; readonly clipId: ClipId; readonly from: Micros; readonly to: Micros }
  | { readonly code: 'narration-removed'; readonly severity: 'warning'; readonly clipId: ClipId; readonly reason: 'same-start' | 'no-visual-clips' }
  | { readonly code: 'fades-shortened'; readonly severity: 'info'; readonly clipId: ClipId; readonly fadeIn: Micros; readonly fadeOut: Micros };
type NoticeCode = Notice['code'];
// A transition notice names the clip that owns the transition (its incoming clip); from and to are
// durations; a *-shortened notice of a caption or narration clip gives its timeline length.

type CommandName =
  | 'add-assets' | 'add-clips' | 'remove-clips' | 'reorder-clips' | 'trim-clip'
  | 'set-clip-duration' | 'set-transition' | 'set-pan-zoom'
  | 'add-music-clip' | 'move-music-clip' | 'trim-music-clip';

const DEFAULT_PHOTO_DURATION: Micros = 5_000_000;      // Phase 6 Q6.7, specification §3
const DEFAULT_TRANSITION_DURATION: Micros = 1_000_000; // Phase 6 Q6.7, specification §5.1

type NewAsset = Omit<PhotoAsset, 'id'> | Omit<VideoAsset, 'id'> | Omit<AudioAsset, 'id'>;
type NewVisualClip =
  | { readonly kind: 'photo'; readonly assetId: AssetId; readonly duration?: Micros }   // absent: DEFAULT_PHOTO_DURATION
  | { readonly kind: 'video'; readonly assetId: AssetId };

function addAssets(project: Project, assets: readonly NewAsset[], context: CommandContext): CommandResult;
function addClips(project: Project, args: { readonly at: number; readonly clips: readonly NewVisualClip[] }, context: CommandContext): CommandResult;
function removeClips(project: Project, args: { readonly clipIds: readonly ClipId[] }): CommandResult;
function reorderClips(project: Project, args: { readonly clipIds: readonly ClipId[]; readonly to: number }): CommandResult;
function trimClip(project: Project, args: { readonly clipId: ClipId; readonly in: Micros; readonly out: Micros }): CommandResult;
function setClipDuration(project: Project, args: { readonly clipId: ClipId; readonly duration: Micros }): CommandResult;
function setTransition(project: Project, args: { readonly clipId: ClipId; readonly transition: (PresetRef & { readonly duration?: Micros }) | undefined }): CommandResult;   // absent duration: K7
function maxTransitionDuration(project: Project, clipId: ClipId): Micros;
function setPanZoom(project: Project, args: { readonly clipId: ClipId; readonly panZoom: PhotoClip['panZoom'] }): CommandResult;
function addMusicClip(project: Project, args: { readonly trackId: string; readonly assetId: AssetId; readonly start: Micros; readonly in: Micros; readonly out: Micros }, context: CommandContext): CommandResult;
function moveMusicClip(project: Project, args: { readonly clipId: ClipId; readonly start: Micros }): CommandResult;
function trimMusicClip(project: Project, args: { readonly clipId: ClipId; readonly in: Micros; readonly out: Micros }): CommandResult;

// History (architecture §6)
interface History { /* readonly; its fields are the Coder's */ }
interface HistoryUpdate { readonly history: History; readonly result: CommandResult }
function createHistory(project: Project, options?: { readonly limit?: number }): History;
function execute(history: History, name: CommandName, command: (project: Project) => CommandResult): HistoryUpdate;
function undo(history: History): History;
function redo(history: History): History;
function canUndo(history: History): boolean;
function canRedo(history: History): boolean;
function undoName(history: History): CommandName | undefined;   // for "Undo <command>" in the UI
function redoName(history: History): CommandName | undefined;
function beginGesture(history: History): History;
function updateGesture(history: History, command: (base: Project) => CommandResult): HistoryUpdate;
function commitGesture(history: History, name: CommandName): History;
function cancelGesture(history: History): History;
function currentRevision(history: History): Project;            // the gesture's transient revision, else the present one
```

A caller binds a command's arguments and context in a closure:
`execute(history, 'trim-clip', (p) => trimClip(p, { clipId, in: a, out: b }))`. The commands of
architecture §6 that are not here (`Split`, `SetSpeed`, `SetVolume`, `ApplyToAll`, `FitToMusic`,
`Paste`) are Phase 8's and use the same types and rules C6 and A1 to A5.

**Command rules (C).**

- **C1 Pure** [Doc §4, §6]. A command reads only its arguments, mutates nothing (its input may be
  deeply frozen), and calls `context.newId` once per ID it creates and for nothing else. The same
  project, arguments, and generator output give the same result. `core` source still uses no
  `crypto`, `Date`, `Math.random`, `structuredClone`, or `TextEncoder`.
- **C2 Current version only** [Doc ADR-0010; Rec mechanism]. Every command, and `createHistory`,
  throws `ProjectModelError` `not-current-version` for a project whose `schemaVersion` is not
  `CURRENT_SCHEMA_VERSION`. Why: a project read leniently from a newer file lacks the fields this
  app ignored; `app-state` keeps it read-only (Phase 6 Q6.6), and `core` refuses as well, so a slip
  there cannot edit it.
- **C3 Structural sharing** [Doc §6; Rec identity]. A command copies only the objects and arrays on
  the path to what it changes; everything else keeps its identity, `assets` included unless assets
  change. A command that changes nothing returns `ok` with its input project itself and no notice,
  so history records no step.
- **C4 Generated IDs** [Doc Q1.5, M4, I1; Rec check]. Each ID a command creates comes from
  `context.newId()`. A value that is not of the M4 form, or that is already used in the project by
  any kind of item, or earlier in the same command, throws `invalid-generated-id`; nothing retries.
- **C5 Three outcomes** [Rec]. (a) **A programming error throws** `ProjectModelError`: an ID that
  names nothing (`unknown-id`) or an item of the wrong kind for the command (`wrong-kind`), and a
  value that could not be stored (`invalid-argument`): a time that is not `Micros` (R6; `-0` is
  accepted as 0 and never stored), `in ≥ out`, an index out of range, a repeated ID in one list, a
  malformed preset ID (S4), a rectangle outside M6. The types and the UI prevent all of them.
  (b) **A rule that depends on the rest of the project is a rejection**: `ok: false` with the
  limit, and nothing changes: a clip shorter than `MINIMUM_CLIP_MARGIN`, a transition longer than
  `maxTransitionDuration`, a source range beyond the asset's probed duration, a music clip before
  timeline 0 after a trim, or music clips overlapping on one track. (c) Otherwise `ok: true`, with a
  notice for every automatic adjustment. Why: a drag computed against stale limits is an expected
  state that must not crash the store, while malformed input is a bug; the UI bounds its inputs
  with the same limits. (*As landed, 2026-11-29:* two more rejections carry
  `maximum: Number.MAX_SAFE_INTEGER`. **`sequence-too-long`**: the movie, or a clip's effective
  duration, would end beyond the safe range. `addClips`, `reorderClips`, `trimClip` (also when a
  speed below 1 makes the effective duration itself too long), `setClipDuration`, and
  `setTransition` return it; `removeClips` and `setPanZoom` return it only through C6 on a loaded
  project that breaks the minimum, where shortening transitions lengthens the movie.
  **`after-timeline-limit`**: `trimMusicClip` would move the clip's start beyond the safe range.
  What still throws `invalid-argument` is an argument that cannot be stored itself: a `start`
  above the safe range passed to `moveMusicClip` or `addMusicClip`, or a source range that is not
  `Micros`; a music clip whose end lies beyond the safe range is allowed, as architecture §5.3
  says.)
- **C6 Minimum clip duration** [Doc §5.2, specification §5.1, R5, Q1.11; Rec rounding]. For
  each visual clip in
  sequence order, with effective duration `d`, incoming transition `a` (as left by the previous
  clip's step; for the first clip its transition from the background), and following transition
  `b` (0 for the last clip): if `a + b + MINIMUM_CLIP_MARGIN > d`, then with
  `room = max(0, d − MINIMUM_CLIP_MARGIN)`, `a' = floor(a × room / (a + b))` and
  `b' = floor(b × room / (a + b))`, computed exactly (with `BigInt` where `a × room` exceeds
  `Number.MAX_SAFE_INTEGER`, as R1). Flooring keeps `a' + b' ≤ room`. A transition reduced to 0 is
  removed, because the schema requires a positive duration (`transition-removed`); otherwise
  `transition-shortened`. It runs over every clip, not only the edited one: adding, removing, and
  reordering change a clip's neighbours, and a loaded project may already break the rule, which is
  not a load error. (*Confirmed by the user with Q1.11, 2026-11-28:* specification §5.1 names
  trims, speed and duration changes, and adding, removing, and reordering clips, and says that the
  next such edit corrects a project opened with a clip that is too short. C7 runs C6 after every
  command that changes `sequence`, so `setTransition` and `setPanZoom` also correct such a project;
  they never break the rule themselves.) A clip already shorter than the margin keeps no transition
  and stays as it is; only a loaded file can contain one, because C5 rejects a command that would
  make one.
- **C7 Settling** [Doc ADR-0004; Rec order]. Every command that changes `sequence` then runs, in
  order: C6, A1 and A2 (removed anchors), A3 (re-anchoring), and A4 (overlaps). Notices follow that
  order. `addAssets` and the music commands do not change `sequence`, run none of them, and never
  touch captions or narration. On a project that already satisfies them the steps change nothing
  and return it unchanged (identity).

**Anchor rules (A).** With `start` and the effective durations of the revision after C6, an item's
timeline start is `t = start(anchor) + offset`; its timeline length is a caption's `duration` or a
narration clip's `out − in`.

- **A1 A caption whose anchor was removed** is removed (`caption-removed`, reason
  `anchor-removed`) [Doc §5.2].
- **A2 A narration clip whose anchor was removed** is re-anchored to the clip that takes its place
  [Doc §5.2]: [Rec, for several removed at once] the first clip after it in the sequence before the
  command that remains, else the last remaining clip before it. Its offset is kept, clamped to the
  new anchor's effective duration − 1 (`narration-reanchored`, with `moved: true` when its timeline
  start after the command differs from its timeline start before the command, computed exactly
  with `BigInt`; *clarified 2026-11-29:* the first version of the code set it when the offset was
  clamped, the Reviewer's finding F1, fixed in `4d38892`; a project whose timing before the
  command was beyond the safe range counts as moved). When no visual clip remains, every
  narration clip is removed (`narration-removed`, reason `no-visual-clips`) [Doc §5.2].
- **A3 Re-anchoring** [Doc ADR-0004]. An item whose anchor remains and whose offset is still below
  the anchor's effective duration keeps its anchor and offset, even where it now lies under a
  transition. Otherwise it re-anchors to the clip containing `t`: [Rec] the last clip whose start
  is at most `t`, which inside a transition is the incoming clip, with offset `t − start`. If `t` is
  at or past the end of the movie, it anchors to the last clip with offset = its effective
  duration − 1, so its start moves (`moved: true`). Each re-anchoring is reported
  (`caption-reanchored`, `narration-reanchored`), as ADR-0004 asks of every automatic adjustment;
  an item that simply moves with its anchor is not.
- **A4 Overlaps** [Doc [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md),
  Q1.10, §5.2, specification §3, §8]. **The earlier item gives way.** Captions, and separately
  narration clips, sorted by timeline start, ties by their order in the array; each item is
  compared with the one right after it in that order. If it overlaps it, it is shortened to end
  where that one starts (`caption-shortened`: its `duration` becomes `next start − t`;
  `narration-shortened`: its `out` becomes `in + next start − t`, `in` unchanged), also when the
  next item lies entirely inside it. An item that would be shortened to nothing, because it
  starts where the next one starts, is removed (`caption-removed` or `narration-removed`, reason
  `same-start`, a warning); that is the only removal A4 makes. Touching items are left alone. No
  start changes, so the outcome does not depend on the order in which pairs are handled, and no two
  items overlap afterwards. [Rec] The overlap test compares the item's length with
  `next start − t`, so no end beyond `Number.MAX_SAFE_INTEGER` is formed (a loaded caption may end
  there, architecture §5.3). A shortened narration clip whose fades no longer fit has both fades
  scaled down by C6's floor rule (`fades-shortened`); captions have no fades. Captions and
  narration differ only in what is shortened, in their notices, and in A1 and A2.
- **A5 Array order** [Rec]: captions and narration clips keep their order in their arrays; a removal
  deletes in place. Music is never touched by A1 to A4 [Doc §5.2].

**Commands (K).** Each also obeys C1 to C7.

- **K1 `addAssets`** [Rec]. Each new asset gets an ID (C4) and is added to `assets`; one whose
  fingerprint the project already has is not added again, and `created` holds the existing asset's
  ID in its place (I3: one fingerprint, one asset). The result is checked with the internal strict
  schema check and `validateProject`; a failure is `invalid-argument` naming the issues' paths.
  Clips are not touched; an asset no clip uses stays in the media library.
- **K2 `addClips`** [Doc Q6.7 for the photo duration; Rec other defaults]. Inserts the new clips,
  in order, at index `at` (0 to the sequence length), each with a generated ID. The asset must
  exist and be of the clip's kind. A photo clip gets the given `duration`, or
  `DEFAULT_PHOTO_DURATION` (5 s) when none is given, rotation 0, and no effects; a video clip gets
  `in` 0, `out` the asset's duration, speed 1, pitch `preserve`, `audioEnabled` when the asset has
  an audio stream, volume 1, both audio fades `none`, rotation 0, and no effects. No clip gets a
  transition, media fit, Pan & Zoom, or picture fade. A clip shorter than the margin is
  `clip-too-short`. Inserting a clip can break its own minimum or a neighbour's, which C6 then
  restores.
- **K3 `removeClips`**. Removes the listed clips and their own transitions; an empty list changes
  nothing. The next remaining clip keeps its transition, now over the new preceding clip, or from
  the background if it becomes first. Assets stay. Captions and narration follow A1 and A2.
- **K4 `reorderClips`**. Moves the listed clips, keeping their relative order, so that the first of
  them lands at index `to` of the sequence without them (0 to its length). Each keeps its
  transition. A move that changes nothing returns the input.
- **K5 `trimClip`**. A video clip's `in` and `out`: `out` above the asset's duration is
  `beyond-source`; an effective duration below the margin is `clip-too-short`. Speed is kept; the
  effective duration comes from `effectiveDuration` (1.1); one beyond the safe range, possible
  only at a speed below 1, is `sequence-too-long` (*as landed in `00b0ae3`*).
- **K6 `setClipDuration`**. A photo or text clip's `duration`; below the margin is
  `clip-too-short`.
- **K7 `setTransition`** [Rec limit]. Sets or removes a clip's `transitionIn`. The duration is at
  least 1 µs and at most `maxTransitionDuration(project, clipId)`, which is
  `d(i) − margin − b(i+1)` and, from the second clip on, also at most `d(i−1) − margin − a(i−1)`,
  never below 0 (`transition-too-long` with that maximum, so a clip with no room reports 0).
  Removing a transition is always allowed. Why reject rather than scale: the user chose this
  duration; specification §5.1 scales only when a later edit of the clip breaks the rule.
  [Doc Q6.7; Rec the rest] **Without a `duration`**, the transition takes the clip's current
  transition duration if it has one (changing only the preset keeps its length), else
  `DEFAULT_TRANSITION_DURATION` (1 s), capped at `maxTransitionDuration`, as specification §5.1's
  "the editor limits transition and clip durations accordingly" asks; with a maximum of 0 it is
  `transition-too-long` with maximum 0. An explicit `duration` is never capped.
- **K8 `setPanZoom`**. Sets or removes a photo clip's Pan & Zoom; a well-formed preset ID and
  rectangles of M6 (otherwise `invalid-argument`). Timing does not change for a project that
  already obeys the minimum clip duration. (*Clarified 2026-11-29:* like every command that
  changes `sequence`, it runs C7, so on a loaded project with a clip that is too short it also
  shortens transitions and moves anchored items, with their notices, and may return
  `sequence-too-long`. Q1.11 asked only about adding, removing, and reordering; this wider reach
  follows from C6 running after every command that changes the sequence, which the plan stated
  and the user did not object to.)
- **K9 Music** [Doc §5.2, I11; Rec trim]. `addMusicClip` adds a clip of an audio asset to the track
  `trackId` with fades 0 and volume 1; `moveMusicClip` changes its `start` only; moving between
  tracks is Phase 8's. `trimMusicClip` sets `in` and `out` and moves `start` by the change of `in`
  (`start + in' − in`), so the audio that remains stays where it was on the timeline; a start that
  would fall below 0 is `before-timeline-start` with the smallest allowed `in`, one beyond the
  safe range is `after-timeline-limit` (*as landed in `00b0ae3`*), and fades that no
  longer fit are scaled as in A4 (`fades-shortened`). All three reject `out` beyond the asset's
  duration (`beyond-source`) and an overlap with another clip on the same track
  (`music-overlap`); touching is allowed, as are clips past the end of the movie.

**History rules (H).**

- **H1 Snapshots** [Doc §6]. History keeps revisions, not inverse operations. Undo makes the
  previous revision present again, the same object, so "apply, then undo, returns the original
  revision" holds by identity (`toBe`). Structural sharing (C3) keeps the stack small.
- **H2 `execute`** runs the command on the present revision. An applied result that changed the
  project pushes one step, named by `name`, and clears redo; a rejection or an unchanged project
  returns the same `History` object. The result is returned beside the history, so the caller can
  show its notices or its rejection.
- **H3 Limit** [Rec]: `createHistory` takes `limit`, a positive integer, default 100 steps; beyond
  it the oldest step is dropped. `app-state` may choose another (Phase 5). (*As landed:* a limit
  that is not a positive safe integer throws `invalid-argument`; `canUndo` and `canRedo` look at
  the recorded steps only, so `canUndo` stays true during a gesture, when `undo` cancels it.)
- **H4 Gestures** [Doc §6; Rec details]. `beginGesture` records the present revision as the base.
  `updateGesture` runs its command on the base, not on the previous transient revision, and makes
  the result the transient revision that `currentRevision` returns; a rejected update keeps the
  previous transient revision and returns the rejection. `commitGesture` pushes one step from the
  base to the last transient revision, or none if it equals the base, and clears redo;
  `cancelGesture` drops the transient revision. The gesture's notices are those of its last update.
- **H5 Misuse** [Rec]: `beginGesture` and `execute` during a gesture throw `gesture-active`;
  `updateGesture`, `commitGesture`, and `cancelGesture` without one throw `no-gesture`. `undo`
  during a gesture cancels it and undoes nothing else; `redo` during a gesture returns the history
  unchanged. Why: Undo pressed in the middle of a drag drops the drag.
- **H6 Read-only:** `createHistory` refuses a project of another version (C2).
- **H7 Immutable:** every function returns a new `History` or the same one, and none mutates.

**Unit tests** (Vitest, Node environment; the style of the test instructions; each names its rule).
Start projects are parsed from the frozen fixtures (`v1-empty`, `v1-skeleton`, `v1-every-field`,
through the internal registry `../project-file/fixtures/index` and `parseProjectFile`), or built by
helpers local to each test file; there is no shared test helper file. Each test file has a local
deterministic generator (`id-1`, `id-2`, …), a local deep-freeze helper, and a local helper that
asserts an applied result and that `validateProject` finds no issue in it.

- `new-id.test.ts`: M4 values accepted; an empty string, 65 characters, `__proto__`, an ID already
  used by an asset, a caption, or a music track, and a repeat within one command throw
  `invalid-generated-id`; the generator is called exactly once per created ID.
- `minimum-duration.test.ts`: a project that satisfies the rule is returned unchanged; specification
  §1.1's clip (2 600 000 needed) at 2 000 000 gets 1 140 000 and 760 000; floor: `a` 100 000,
  `b` 200 000, `d` 300 000 give 66 666 and 133 333; the first clip's transition from the
  background is scaled; the last clip scales only its incoming transition; a clip of exactly the
  margin loses both transitions, with warnings; a product beyond 2^53 is exact; a clip's step
  reduces the next clip's incoming transition, and the next step uses the reduced value; a loaded
  violation away from the edited clip is fixed and reported; a clip shorter than the margin
  without transitions stays.
- `anchors.test.ts`: A1 to A5 one by one, with their boundaries: an offset of `d − 1` stays and
  one of `d` re-anchors to the next clip at offset 0; inside a transition the incoming clip wins;
  past the end, the last clip with `moved: true`; a caption of a removed anchor is removed; narration
  re-anchors to the following clip, to the preceding one when its anchor was last, and across
  several removed clips; removing the last clip removes narration; captions stored out of timeline
  order; shortening; a same-start pair, the one first in the array removed; narration's out point
  and fades; touching items untouched; music untouched; a settled project returned with identity
  and no notice. *Added 2026-11-28 for ADR-0011 (Q1.10), each for captions and for narration:*
  an item lying entirely inside an earlier one keeps its place and length, and the earlier one is
  shortened to end where it starts, with no removal (the case ADR-0004's wording would have
  removed); a chain of three with distinct starts, each overlapping the next, shortens the first
  two and keeps the third; three items at the same start remove the first two in array order and
  keep the third; one long item over two later overlapping ones is shortened to the first of them,
  which is shortened to the second; items that A3 moves past the end of the movie to the same
  start leave one item, the last in array order; a removal happens only at a same start, never
  for an item with a start of its own; no start changes; a narration clip keeps its `in`, its new
  `out` is `in + next start − t`, and its fades are scaled when they no longer fit; a caption
  whose end lies beyond `Number.MAX_SAFE_INTEGER` is shortened exactly; the notices carry
  `same-start` and the shortened lengths.
- `assets.test.ts`, `visual-clips.test.ts`, `transitions.test.ts`, `pan-zoom.test.ts`,
  `music.test.ts`, for every command: its effect; its undo test through `execute` and `undo`
  (the original revision, `toBe`); no issue from `validateProject`; untouched clips and `assets`
  keep their identity; a deeply frozen input; each rejection with its limit and the project
  unchanged; each `ProjectModelError` code; the no-change identity; C2's refusal. Also: a reorder
  that moves a clip with a transition to the front leaves timing unchanged (as sequence test 3);
  a reorder that breaks the minimum rule triggers C6; removing the first clip; a removal after which
  the following transition is too long is scaled; a trim exactly at the margin accepted and 1 µs
  below rejected; a trim of a clip at speed 2; `setTransition` at its maximum accepted and 1 µs
  above rejected, the first clip limited by itself only, and `maxTransitionDuration` of a clip with
  no room is 0; `setPanZoom` on a video clip is `wrong-kind`; music clips touching accepted,
  overlapping by 1 µs rejected, overlapping on another track accepted; `trimMusicClip` keeps the
  remaining audio in place and rejects a start below 0; `out` equal to the asset's duration
  accepted and 1 µs more rejected; `addAssets` with a known fingerprint returns the existing ID;
  `addClips` into an empty sequence and with a video shorter than the margin. *Added 2026-11-28
  for Q1.11 (C6):* inserting a short photo clip before a clip with a long transition shortens that
  transition; removing a clip so that a long transition lands after a short clip shortens it;
  a reorder doing the same shortens it; each returns its notices and undoes in one step; a loaded
  project with a too-short clip away from the edited one is corrected by `addClips`,
  `removeClips`, and `reorderClips`, and also by `setPanZoom` (C7). *Added 2026-11-28 for Q6.7:*
  `DEFAULT_PHOTO_DURATION` is 5 000 000 and `DEFAULT_TRANSITION_DURATION` 1 000 000; a photo clip
  added without a duration gets 5 000 000 and one with a duration keeps it; `setTransition`
  without a duration gives a clip with room 1 000 000, a clip with less room exactly
  `maxTransitionDuration`, a clip with no room `transition-too-long` with maximum 0, and a clip
  that has a transition its current duration (capped at the maximum); an explicit duration 1 µs
  above the maximum is still rejected.
- `history.test.ts`: H1 to H7; redo cleared by a new step; rejected and unchanged commands add no
  step; the limit drops the oldest step; **a gesture of 50 updates and one commit is one undo step
  whose undo returns the base** (exit criterion 2); updates computed from the base (a trim dragged
  out and back); a rejected update keeps the previous transient revision; cancel; every misuse
  code; undo during a gesture; a read-only project refused; `undoName` and `redoName`.
- **Random walk** (in `history.test.ts`): from each fixture, 1 000 skeleton commands with arguments
  drawn by a seeded generator local to the test, through `execute`; every applied result has no
  `validateProject` issue and no minimum-duration violation (C6's exception aside), and undoing all
  of them returns the fixture's project by identity. `v1-every-field` exercises captions and
  narration.
- `index.test.ts`, as in *Files*.

**Edge cases.** Besides those in the tests: an empty sequence (remove everything, then add); one
clip with narration; a generator that repeats or returns `__proto__`; a video asset shorter than
the margin; a loaded project whose transitions already break the rule or that holds a clip shorter
than the margin; a gesture whose last update equals its base; undo past the limit; `-0`, `NaN`, and
fractional times as arguments; `to` and `at` beyond the sequence; an unknown ID in `removeClips`;
an empty music track; a music clip starting past the end of the movie.

**Gate and review.** The Coder is the sole implementer and owns the gate: after C4, once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output; intermediate typecheck and
unit-test runs of its own are allowed. It does not run in the working tree of stage 1.2's closing
check at the same time. The Reviewer then checks:

- each rule C1 to C7, A1 to A5, K1 to K9, H1 to H7 against the code and a test that pins it, with
  mutations of its own for C6's floor and order, A3's choice of the incoming clip, A4's tie rule
  and its earlier-gives-way rule (a mutant that removes an item lying inside another must fail),
  K7's cap of an absent duration, and H4's base;
- **try to construct command sequences that produce a project `validateProject` rejects, that
  leave a removable minimum-duration violation, that mutate an input, that throw where a rejection
  is due, or that undo to anything but the earlier revision:** among others, removing an anchor
  while captions are stored out of order, moving a clip with a long transition behind a short clip,
  trimming the clip before a narration clip's anchor, shortening a clip under a transition so that
  an item lands inside it, removing several clips around a narration anchor, gesture misuse, and
  IDs repeated by the generator;
- that `C1` holds (no `crypto`, `Date`, `Math.random`, `structuredClone`, or `TextEncoder` in
  `core` source), that `zod` is still imported only by `schema.ts`, and that C1's moves changed no
  behaviour (stage 1.2's tests unchanged and passing);
- that names match the glossary, and the gate output (`core` still has its 485 earlier tests, now
  among more).

**Documents.**

- *Now (with this plan):* the glossary gains *Command* (with *gesture*) and *Notice*, which the code
  of this stage names. Q1.10 opened; Phase 6 Q6.7 opened on the default durations of a new photo
  clip and a new transition, which the commands take from their caller.
- *Done 2026-11-28, with the user's answers:* [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md)
  (Q1.10) and its index entry; specification §3, §5.1, and §8 (the overlap rule, C6's reach, the
  default durations), approved by the user; architecture §5.2 (C6's reach, the overlap rule, the
  ADR-0011 link). The commands now use `core`'s default constants rather than their caller's.
- *P2, after the code lands, from what landed:* architecture §6 (commands as pure functions with an
  injected ID generator, the three outcomes, notices and rejections as data, history of revisions
  with a limit, gestures, the refusal of other versions, the default durations, the commands as
  landed) and §5.2 (checked against what landed: C6 after every sequence command, A3's choice of
  the incoming clip, A4 as ADR-0011 decides); the test
  instructions, if the deep-frozen inputs, fixtures as start projects, and the seeded random walk
  are to become conventions; then the exit criteria are checked on disk, the stage is marked
  Complete, and the roadmap, AGENTS.md *Current phase*, and repository memory are updated. No ADR
  for the stage's structure: architecture §6 already fixes it (commands, a revision stack,
  transient revisions), and every [Rec] choice here is code that can change without touching a
  file. (*2026-11-28:* ADR-0011 records the one product rule that ADR-0004 left ambiguous.)
  (*Done 2026-11-29:* architecture §5.2 and §6, the test instructions (*Command tests*), the
  architecture-docs instructions' note on what exists as code, the roadmap, AGENTS.md *Current
  phase*, and repository memory; the exit criteria are checked below.)

**Handed on.**

- Phase 5 stage 5.1: the store holds a `History`, maps `CommandName`, notices, and rejections to UI
  text, chooses the history limit, and keeps a read-only project out of `createHistory`.
- Phase 6 stage 6.3: the default durations (Q6.7, answered 2026-11-28) come from `core`: the UI
  adds a photo clip without a duration and applies a transition without one, or uses
  `DEFAULT_PHOTO_DURATION` and `DEFAULT_TRANSITION_DURATION` where it shows a value; the UI bounds
  trims, durations, and transitions with `MINIMUM_CLIP_MARGIN`, `maxTransitionDuration`, and the
  asset's duration.
- Phase 8: `Split`, `SetSpeed`, `ApplyToAll`, `FitToMusic`, `Paste`, the caption and narration
  commands, and moving music between tracks reuse these types and rules C6 and A1 to A5.
- Stage 1.4 compiles any revision, transient ones included, and needs no command.

#### Check of the exit criteria (2026-11-29)

Checked by the Planner against `packages/core/src/` at `00b0ae3`, by reading the code and the
tests. The Planner ran no build and no test.

| Exit criterion | How it was checked | Holds |
|---|---|---|
| Every command has an undo test | `expectUndoRestores` (through `execute` and `undo`, `toBe` the original) for `add-clips`, `remove-clips`, `reorder-clips`, `trim-clip`, `set-clip-duration` (`visual-clips.test.ts`), `set-transition`, the three music commands; an equivalent test in `assets.test.ts` and `pan-zoom.test.ts`; the random walk applies and undoes all eleven (`appliedNames.size` is 11) | Yes |
| A gesture of many transient updates and one commit is one undo step | `history.test.ts`, "records 50 updates and one commit as one undo step whose undo returns the base" | Yes |
| Proportional scaling pinned, the first clip's transition included | `minimum-duration.test.ts`, *restoreMinimumDurations (C6)*, "scales the first clip's transition from the background together with the next one", and the floor cases of the plan | Yes |
| Notices as data; `core` formats no UI text | `Notice` and `Rejection` are unions of codes and numbers (`commands/types.ts`); the only text is the developer message of `ProjectModelError` | Yes |
| `validateProject` finds no issue in returned revisions; generated IDs have M4's form | the local applied-result helper of each command test file calls `validateProject`; `drawId` checks `isId` and repeats (`new-id.test.ts`, 8 tests) | Yes |
| Every rule C1 to C7, A1 to A5, K1 to K9, H1 to H7 pinned; inputs deeply frozen; identity kept | every rule is named in a `describe` or test title (A4 and A5 through `describe.each(kinds)`); a local `deepFreeze` in the five command test files and `history.test.ts`; identity of `assets` and untouched clips asserted with `toBe`; the Reviewer's rule table (part B) found every rule implemented | Yes |
| No removable minimum-duration violation in a returned revision | the random walk asserts no violation after every applied command; C6's exception for a clip shorter than the margin is tested in `minimum-duration.test.ts` | Yes |
| Another `schemaVersion` refused by every command and by `createHistory` | one `not-current-version` test per command (eleven) and one for `createHistory`; `assertCurrentVersion` is the first call of each command | Yes |
| Q1.10 answered; A4 implements it | [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md); `resolveOverlaps` in `anchors.ts` and *A4 and A5 for $name (ADR-0011)* | Yes |
| Q1.11 answered; C6 after the commands it names; specification §5.1 approved | `settledResult` (C6, then A1 to A4) is called by `addClips`, `removeClips`, `reorderClips`, `trimClip`, `setClipDuration`, `setTransition`, and `setPanZoom` | Yes |
| `DEFAULT_PHOTO_DURATION` and `DEFAULT_TRANSITION_DURATION` exported and used | `visual-clips.ts` and `transitions.ts`; re-exported by `commands/index.ts`; `index.test.ts` checks 5 000 000 and 1 000 000 | Yes |
| The gate passes, run once by the Coder; `pnpm test` still holds `core`'s 485 earlier tests | see below | Yes |

**What was verified independently, and what rests on the Coder's report.**

- *Independent:* the Reviewer's closing check in a fresh clone of `4d38892`: `pnpm install` and all
  six gate commands exit 0 (31 files, 3 121 tests, 924 in `core`, of which 481 are timing and
  project-file tests and the rest the commands, history, and entry point; the 485 earlier tests
  are among them). Also the Reviewer's checks of the stage: schema version 1 unchanged (10 226
  inputs parsed, validated, and serialized with no difference between `HEAD` and the working
  tree; fixtures identical), a differential oracle of C6 and A1 to A4 on 12 000 random projects
  (exact match), random walks of 21 000 and 20 000 steps (no problem), 41 and then 18 mutations
  (the two survivors of the first round now killed by added tests), and F1 (`moved`) on 3 000
  random cases.
- *The Coder's report only:* the gate after `00b0ae3` (all six commands exit 0; 31 files, 3 129
  tests) and its mutation proofs (reverting each of its three fixes fails its new test). On disk,
  `00b0ae3` changes only `commands/` (three source lines in `trimClip`, `trimMusicClip`, and
  `videoDuration`, one rejection code, and tests): it adds nine test titles and removes one, so
  `core` has 932 tests, consistent with 3 129 = 3 121 + 8.
- *Judged sufficient without another review* (§4): stage 1.4's review runs the full gate in a
  fresh clone, which runs `00b0ae3`'s tests independently; its *Gate and review* checks that
  `core` still holds these 932 tests.

### 1.4 Edit plan compiler

- **Outcome:** a pure, memoized `compile(revision, mode)` producing visual segments (clip layer,
  transition segments with the outgoing layer, the project background for the first clip), audio
  segments with gain envelopes (music; embedded video audio at speed 1, Q1.3), the movie duration, and
  diagnostics (architecture §7; [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md)).
  The plan is plain serializable data. `mode` selects proxies or originals, both resolved through
  an injected asset resolver. (*Plan of 2026-11-29:* `compile` is made by `createCompiler`, which
  takes the asset resolver and the preset lookup; the plan also holds captions, text clips, and
  narration, which `v1-every-field` contains and the criterion on derived ends already names.
  It also describes embedded video audio at any speed, reading Q1.3's "speed 1 only" as a limit
  on what Phase 4 prepares and mixes; Q1.14 asks the user to confirm that reading. *Confirmed by
  the user on 2026-11-30.*)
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
  - *Added 2026-11-29 with the plan below:* every rule E1 to E6, V1 to V5, G1 to G7, and D1 to D5
    is pinned by at least one test; the compiler mutates no input (tests pass deeply frozen
    projects) and throws for no revision that a command or `parseProjectFile` returns, read-only
    ones included.
  - *Added 2026-11-29:* the visual timing of a loaded project that breaks the minimum clip
    duration equals the timing of the revision a sequence command returns for it (E4: one rule,
    shared with C6).
  - *Added 2026-11-29:* Q1.12 and Q1.13 are answered, and the curve and length constants are what
    the answers say. (*Added 2026-11-29 on the Planner's check:* Q1.14 and Q1.15 are answered,
    and G1 and E5 are what the answers say.)
  - *Added 2026-11-29:* the gate in AGENTS.md *Definition of done* passes, run once by the Coder
    over the finished stage and reported with each command and its output; `pnpm test` still
    contains the 932 tests `core` had after stage 1.3.

#### Plan (2026-11-29, ready for the Coder)

**What is decided where.** **[Doc]** marks what an existing document or a user answer fixes;
**[Rec]** marks a recommendation of this plan. The edit plan is not stored in any file, so every
[Rec] here is code that can change later without a migration; it does pass between packages and
workers, which is why architecture §7 records its shape after the code lands (ADR-0002, *Negative*).
Two choices are the user's, Q1.12 (gain curves) and Q1.13 (provisional audio fade lengths); the
Coder implements their recommendations as named constants, and an answer that differs changes
those constants in place before the stage is Complete. (*2026-11-30:* the user accepted both
recommendations, and Q1.14's and Q1.15's; the constants and G1 and E5 stand as written.)

- [Doc] A pure, memoized compiler in `core` turns a revision into plain serializable data;
  `mode` selects proxies for preview, or originals and intermediates for export; problems are
  diagnostics and never stop preview (ADR-0002, architecture §7). Visual segments do not overlap;
  transition segments carry the outgoing layer, the first clip's the project background; captions
  are overlay layers with resolved timeline times; audio segments carry source ranges, speed,
  pitch mode, and gain envelopes that combine fades, volume, and transition crossfades
  (architecture §7, §10.1; specification §5.1, §7, §8). The outgoing clip keeps playing through a
  transition: video, Pan & Zoom, effects, and text presets keep moving, and its embedded audio
  crossfades into the incoming clip's (specification §5.1, architecture §7). The compiler clamps
  transitions that break the minimum clip duration as commands do and reports it (architecture
  §5.2). An unknown preset keeps its reference and renders a neutral fallback, a hard cut or no
  effect, with a warning (architecture §5.2). Ends beyond `Number.MAX_SAFE_INTEGER` are computed
  without rounding (architecture §5.3, stage 1.2's limit). Mixer and renderer share the plan
  (ADR-0002, ADR-0008). Embedded video audio is in the skeleton (Q1.3). A read-only project can be
  played and exported (specification §1, Phase 6 Q6.6). Ducking's ramps and default amount, and the
  Slow, Medium, and Fast fade lengths, are open behaviour decisions (specification §9; roadmap §7,
  Phase 8). The preset catalog lives in `engine`, which `core` cannot import (architecture §4).
- [Rec] Everything else below. Principle: **the plan says everything the renderer and the mixer
  need to know about time**, so neither derives a start, an overlap, or a gain from the project.

**Sub-steps.** One Coder runs them in order; all touch `core` only. No dependency, configuration,
lint table, model, or fixture changes.

| Sub-step | Owner | Outcome | Depends on |
|---|---|---|---|
| C1 Placement | Coder | the plan types, the placement of E4 (clamping, anchors, clip starts), and its tests | — |
| C2 Visual | Coder | the layers and visual segments of V1 to V5 and their diagnostics, with tests | C1 |
| C3 Audio | Coder | `gainAt`, the audio segments of G1 to G7 and their diagnostics, with tests | C1 |
| C4 Compiler | Coder | `createCompiler` with E1 to E3 and D1, the invariant tests, the random walk, the entry point | C2, C3 |
| C5 Gate | Coder | the six gate commands, once | C4 |
| R Review | Reviewer | the checks under *Gate and review*, in a fresh clone | C5 |
| P2 Documents | Planner | the documents under *Documents*; the exit criteria checked on disk | R |

**Files.** Under `packages/core/src/edit-plan/`, a new folder; tests colocated, one per module
(test instructions).

| File | Sub-step | Contents |
|---|---|---|
| `edit-plan/types.ts` | C1 | `CompileMode`, `MediaVariant`, `ResolvedMedia`, `PresetSlot`, `CompileContext`, `Compile`, `EditPlan`, `VisualSegment`, `TransitionLayer`, `ClipLayer` and its four kinds, `PanZoomLayer`, `CaptionLayer`, `AudioSourceKind`, `AudioSegment`, `GainEnvelope`, `GainRamp`, `RampShape`, `Diagnostic`, `DiagnosticCode` |
| `edit-plan/placement.ts`, `placement.test.ts` | C1 | internal: E4 and D5: the clamped and settled project, its clip starts and movie duration, the resolved times of captions and narration clips, and the adjustment diagnostics; reuses `restoreMinimumDurations` and `settleAnchors` from `commands/` and `sequenceTiming` from `timing/` |
| `edit-plan/layers.ts`, `layers.test.ts` | C2 | internal: a clip's layer (V2, V4), the preset filter of V5, the resolver calls of E3, and the diagnostics of D2 to D4 for visual clips and captions |
| `edit-plan/visual-segments.ts`, `visual-segments.test.ts` | C2 | internal: V1 and V3 |
| `edit-plan/gain.ts`, `gain.test.ts` | C3 | `gainAt` (G2), exported; the internal constants `FADE_SHAPE` and `CROSSFADE_SHAPE` (Q1.12) |
| `edit-plan/audio-segments.ts`, `audio-segments.test.ts` | C3 | internal: G1 and G3 to G7, and D2 to D4 for audio clips; the internal constant `AUDIO_FADE_DURATIONS` (Q1.13) |
| `edit-plan/compile.ts`, `compile.test.ts` | C4 | `createCompiler` (E1 to E3, D1); the invariant tests and the random walk |
| `edit-plan/index.ts` | C4 | re-exports the public API |
| `index.ts` (modify) | C4 | also re-exports `./edit-plan/index` |
| `index.test.ts` (modify) | C4 | one added test: the entry point exposes `createCompiler` and `gainAt` |

Shared with stage 1.3's code, unchanged: `commands/minimum-duration.ts` (`restoreMinimumDurations`,
`fitFades`), `commands/anchors.ts` (`settleAnchors`), and `commands/guards.ts`
(`sequenceDurations`), imported by path as internal helpers. If one of them must change, its
stage 1.3 tests must still pass unchanged.

**Public API** added to `@moviemaker/core`. Names follow the glossary (*Edit plan*, *Proxy*,
*Intermediate*, *Transition*, *Caption*, *Narration*, *Keyframe*, *Movie duration*; *Diagnostic*,
added with this plan). Signatures are the contract; the bodies are the Coder's.

```ts
// Edit plan (architecture §7, ADR-0002)
type CompileMode = 'preview' | 'export';
type MediaVariant = 'original' | 'proxy' | 'intermediate';
interface ResolvedMedia {
  readonly variant: MediaVariant;
  readonly source: string;            // opaque to core: what the frame source understands, such as a URL
}
type PresetSlot = 'transition' | 'pan-zoom' | 'effect' | 'clip-fade' | 'text-entry' | 'text-exit';
interface CompileContext {
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;  // undefined: the file is missing
  readonly isKnownPreset: (id: string, slot: PresetSlot) => boolean;                     // engine's catalog, wired by app-state
}
type Compile = (revision: Project, mode: CompileMode) => EditPlan;
function createCompiler(context: CompileContext): Compile;

interface EditPlan {
  readonly mode: CompileMode;
  readonly duration: Micros;                       // the movie duration
  readonly canvas: Canvas;                         // aspect and background, as stored
  readonly visual: readonly VisualSegment[];       // in time order, covering [0, duration)
  readonly audio: readonly AudioSegment[];         // in the order of G1
  readonly diagnostics: readonly Diagnostic[];     // in the order of D1
}

interface VisualSegment {
  readonly start: Micros;
  readonly end: Micros;                            // [start, end), end > start
  readonly layer: ClipLayer;                       // the clip shown; in a transition, the incoming one
  readonly transition?: TransitionLayer;           // only in a transition segment
  readonly captions: readonly CaptionLayer[];      // every caption that meets [start, end), by start
}
interface TransitionLayer {
  readonly preset: PresetRef;                      // id and params as stored
  readonly start: Micros;
  readonly end: Micros;                            // the whole transition, for its progress
  readonly outgoing: ClipLayer | { readonly kind: 'background' };
}

interface LayerBase {
  readonly clipId: ClipId;
  readonly start: Micros;
  readonly end: Micros;                            // the clip's whole interval, both overlaps included
  readonly effects: readonly PresetRef[];          // known ones, in stored order
  readonly entryFade?: PresetRef;                  // known ones only
  readonly exitFade?: PresetRef;
}
interface PhotoLayer extends LayerBase {
  readonly kind: 'photo'; readonly assetId: AssetId; readonly fingerprint: Fingerprint;
  readonly media: ResolvedMedia; readonly orientation: PhotoMetadata['orientation'];
  readonly rotation: Rotation; readonly fit: MediaFit; readonly panZoom?: PanZoomLayer;
}
interface PanZoomLayer { readonly presetId: string; readonly from: Rect; readonly to: Rect }  // keyframes at the layer's start and end
interface VideoLayer extends LayerBase {
  readonly kind: 'video'; readonly assetId: AssetId; readonly fingerprint: Fingerprint;
  readonly media: ResolvedMedia; readonly mapping: SourceTimeMapping;   // for toSourceTime(mapping, start, t)
  readonly sourceRotation: Rotation; readonly rotation: Rotation; readonly fit: MediaFit;
}
interface TextLayer extends LayerBase { readonly kind: 'text'; readonly background: Color; readonly text: TextBlock }
interface MissingLayer extends LayerBase { readonly kind: 'missing'; readonly assetId: AssetId }  // drawn as the project background
type ClipLayer = PhotoLayer | VideoLayer | TextLayer | MissingLayer;
interface CaptionLayer { readonly captionId: string; readonly start: Micros; readonly end: Micros; readonly text: TextBlock }

type AudioSourceKind = 'video' | 'music' | 'narration';
interface AudioSegment {
  readonly kind: AudioSourceKind;
  readonly clipId: ClipId; readonly assetId: AssetId; readonly fingerprint: Fingerprint;
  readonly start: Micros;
  readonly end: Micros;                            // [start, end) on the timeline, cut at the movie duration
  readonly mapping: SourceTimeMapping;             // stored in, out, and speed (1 for music and narration)
  readonly pitch: 'preserve' | 'shift';            // 'preserve' for music and narration
  readonly gain: GainEnvelope;
}
interface GainEnvelope { readonly level: number; readonly ramps: readonly GainRamp[] }
interface GainRamp {
  readonly start: Micros; readonly length: Micros; // length > 0; no end, which may lie beyond MAX_SAFE_INTEGER (G6)
  readonly direction: 'in' | 'out';
  readonly shape: RampShape;
}
type RampShape = 'linear' | 'equal-power';
function gainAt(envelope: GainEnvelope, t: Micros): number;   // the mixer's definition of gain (G2)

type Diagnostic =
  | Notice                                         // an adjustment the next command would make (E4)
  | { readonly code: 'missing-asset'; readonly severity: 'warning'; readonly assetId: AssetId }
  | { readonly code: 'unknown-preset'; readonly severity: 'warning'; readonly presetId: string; readonly slot: PresetSlot; readonly itemId: string }
  | { readonly code: 'beyond-source'; readonly severity: 'warning'; readonly clipId: ClipId; readonly sourceDuration: Micros }
  | { readonly code: 'movie-too-long'; readonly severity: 'warning'; readonly maximum: Micros };
type DiagnosticCode = Diagnostic['code'];
```

A caller creates one compiler per state of the media and the catalog:
`const compile = createCompiler({ resolveAsset, isKnownPreset })`, then
`compile(currentRevision(history), 'preview')`. When a proxy or an intermediate becomes available,
an asset is relinked, or the catalog changes, it creates a new compiler (E3).

**Compiler rules (E).**

- **E1 Pure, any version** [Doc ADR-0002; Rec input]. `compile` reads only its arguments and its
  context, mutates nothing (its input may be deeply frozen), and returns the same plan for the
  same revision, mode, and context. `core` source still uses no `crypto`, `Date`, `Math.random`,
  `structuredClone`, or `TextEncoder`. Its input is a revision that `validateProject` accepts:
  every result of a command and of `parseProjectFile` is one, and the compiler does not validate
  again. Unlike a command (C2), it accepts any `schemaVersion`, because a read-only project is
  played and exported.
- **E2 Memoization** [Doc ADR-0002; Rec mechanism]. Each compiler keeps a `WeakMap` from revision
  to its plans, one per mode; compiling the same revision in the same mode returns the same
  object. Nothing is cached at module level and no cache library is used. Why: a revision is an
  immutable object (H1), so its identity is a complete key; entries go when history and the
  gesture drop the revision; and a new compiler for a new state of the media cannot return a plan
  that the old state produced. Revisions that are equal but distinct objects are compiled again.
- **E3 Context** [Rec]. `resolveAsset` is called at most once per asset per compile, and only
  for assets that a clip uses; `isKnownPreset` once per preset reference. Both must give the same
  answer for the same arguments as long as their compiler lives. In `export` mode a `proxy`
  variant is a programming error and throws `ProjectModelError` `invalid-argument` (glossary:
  final export never uses proxies). An exception thrown by the context propagates. Why a
  context: `core` cannot import the catalog (`engine`) or know which proxies exist (`media`);
  `app-state` wires both, as it does the ID generator (Q1.5). It is `core`'s own input type, not a
  platform adapter interface (architecture §13.1).
- **E4 Placement** [Doc architecture §5.2; Rec reuse]. The compiler applies C6 to the revision
  with `restoreMinimumDurations`, the function the commands use. When that changes a transition,
  it also runs `settleAnchors`, as C7 would, because later clips now start later and can push a
  caption or narration clip onto another. Clip starts and the movie duration come from
  `sequenceTiming` on the result; captions and narration clips get their timeline start
  `start(anchor) + offset` from it. Every notice of these steps becomes a diagnostic as it is
  (D1), so the plan of a loaded project that breaks the rule shows what the next command will
  make of it. On a project that obeys the rule (every revision a command returns) nothing changes
  and nothing is reported.
- **E5 Cut at the end of the movie** [Rec; Doc §5.3 for the exactness]. Nothing in the plan
  lasts beyond `duration`. A caption or audio clip that ends after it ends there; a music clip
  that starts at or after it is left out. The test is `length > duration − start`, so no end is
  formed beyond `Number.MAX_SAFE_INTEGER`, as A4 does. Neither is reported: music and captions
  past the end of the movie are allowed (architecture §5.3). A fade-out that lay past the cut is
  not moved (*2026-11-29:* the user decides this with Q1.15, because specification §8 places the
  fade-out at "the end of its audible interval"; *decided 2026-11-30 as written:* the audible
  interval is the clip's interval on the timeline).
- **E6 Plain data** [Doc ADR-0002]. The plan holds only plain objects, arrays, strings, finite
  numbers, and booleans: no `Map`, class instance, function, `undefined` value, or shared
  mutable state; an absent optional field is left out. It passes `structuredClone` and
  `JSON.parse(JSON.stringify(plan))` unchanged. Every list has a fixed order (V1, V3, G1, D1),
  so equal revisions give equal plans.

**Visual rules (V).** With, for clip *i* after E4, start `s(i)`, effective duration `d(i)`, end
`e(i) = s(i) + d(i)`, and incoming transition `a(i)` (0 without one; `a(n) = 0` past the last).

- **V1 Segments** [Doc §7; Rec boundaries]. For each clip in sequence order: if `a(i) > 0`, a
  transition segment `[s(i), s(i) + a(i))`, then a body segment `[s(i) + a(i), e(i) − a(i+1))`.
  After E4 every body is at least the margin long, or, for a loaded clip shorter than the margin,
  its whole length, which is at least 1 µs; so segments are non-empty, never overlap, and the last
  ends at `duration`. An empty sequence has no segment and `duration` 0.
- **V2 Layers** [Doc §5.2, §7, §8.3; Rec fields]. A layer spans its clip's whole interval
  `[s(i), e(i))`, the parts under both transitions included, and the same layer object appears in
  every segment of its clip and as the outgoing layer of the next clip's transition. A photo or
  video clip's `fit` is its own or the project's `defaultFit`. A photo layer carries the asset's
  EXIF orientation and the clip's rotation; a video layer the source rotation, the clip's
  rotation, and the stored `in`, `out`, and `speed`. A text clip is a text layer. When
  `resolveAsset` returns nothing, the layer is a missing layer, drawn as the project background,
  with the clip's timing unchanged (D2). Stabilization is not in the plan; Phase 8 adds its
  reference with the analysis job (architecture §12.1).
- **V3 Transitions and captions** [Doc §5.1, §7]. A transition segment's `transition.outgoing` is
  the previous clip's layer, or `{ kind: 'background' }` for the first clip; its `start` and `end`
  are the transition's, so progress is `(t − start) / (end − start)`. Each segment lists every
  caption whose interval, cut by E5, meets it, in order of start; a caption layer holds the
  caption's whole interval, not the part inside the segment. Segments are not split at caption
  boundaries.
- **V4 Pan & Zoom** [Doc specification §5.1, §5.2, glossary *Keyframe*; Rec form]. A photo
  layer's `panZoom` holds the preset ID and the stored start and end rectangles as `from` and
  `to`, the keyframes at the layer's `start` and `end`. The motion therefore runs through both
  transitions of the clip, as specification §5.1 asks. The preset's curve between them is the
  engine's (architecture §8.4).
- **V5 Unknown presets** [Doc §5.2; Rec per slot]. A reference that `isKnownPreset` rejects for
  its slot keeps nothing in the plan and is reported (D3): an unknown transition leaves a segment
  with no `transition`, so the incoming clip cuts in at `s(i)` and the timing stays; an unknown
  Pan & Zoom leaves the photo still; an unknown effect, clip fade, or text entry or exit preset is
  left out. A known ID in the wrong slot, such as an effect used as a transition, is unknown for
  that slot. Font IDs are not checked; the engine resolves fonts (architecture §8.5).

**Audio rules (G).**

- **G1 Sources** [Doc §7, §10.1, Q1.3; Rec order]. One segment per audible clip: each video clip
  with `audioEnabled` whose asset has an audio stream, at any speed, with its pitch mode (Q1.3
  limits what the skeleton prepares and mixes, Phase 4, not what the plan describes; *2026-11-29:*
  the user confirms this reading with Q1.14; *confirmed 2026-11-30*); each music
  clip that starts before `duration`; each narration clip. A clip whose asset is missing has no
  segment (D2). Order: video clips in sequence order, then music tracks and their clips in stored
  order, then narration clips in stored order. A video segment's interval and mapping equal its
  visual layer's. The segment carries the fingerprint; the mixer's reader finds the prepared PCM
  by fingerprint, range, speed, and pitch mode (architecture §10.2, §12).
- **G2 Envelopes** [Rec]. `gain(t) = level × ∏ ramp(t)` over the segment's ramps. With
  `p = (t − start) / (end − start)`, an `in` ramp is 0 before its start, `p` (linear) or
  `sin(p·π/2)` (equal-power) inside, and 1 from its end; an `out` ramp is 1 before its start,
  `1 − p` or `cos(p·π/2)` inside, and 0 from its end. `gainAt` is the one definition; the mixer
  evaluates the same formula (Phase 4 stage 4.2). Why ramps rather than breakpoints: a fade and a
  crossfade over the same interval multiply, which a list of points with one curve each cannot
  express exactly, and ducking can later add ramps of its own.
- **G3 Level** [Doc §5.2, §10.1]. A video clip's `volume`; a music clip's `volume` × its track's;
  a narration clip's `volume` × the narration track's. So the level lies between 0 and 4.
- **G4 Fades** [Doc §7, §8; Q1.12, Q1.13]. A music or narration clip's `fadeIn` and `fadeOut`
  become an `in` ramp at its start and an `out` ramp at its end, of shape `FADE_SHAPE`. A video
  clip's `audioFadeIn` and `audioFadeOut` take their lengths from `AUDIO_FADE_DURATIONS` (none: no
  ramp) over the clip's interval; if the two exceed its effective duration, both are scaled down
  with C6's floor rule (`fitFades`), silently, because nothing is stored.
- **G5 Crossfades** [Doc §5.1, §10.1; Q1.12]. Over each transition `[s(i), s(i) + a(i))`, the
  incoming video clip's audio gets an `in` ramp and the outgoing one's an `out` ramp, of shape
  `CROSSFADE_SHAPE`, whether or not the other side has audio, so a video's sound fades out into a
  photo, and the first clip's sound fades in over its transition from the background. A
  transition with an unknown preset keeps its crossfade, because its timing stays (V5).
- **G6 Cut** [Rec]: E5 applies; ramps stay as computed from the whole clip. (*Corrected
  2026-11-29 on the Planner's check against stage 1.2's limit:* a ramp is stored by `start` and
  `length`, not by its end, and G2's `p` is `(t − start) / length`, because a music or narration
  clip's fade-out may end beyond `Number.MAX_SAFE_INTEGER`. A ramp that starts at or after the
  segment's cut end is left out, so every stored `start` lies below `duration`; a fade-out's start
  is `clip start + (out − in − fadeOut)`, compared with `duration` as E5 compares, so no clip end
  is formed.)
- **G7 Not compiled** [Doc specification §9, roadmap §7]: ducking. `ducking` stays in the model;
  Phase 8 adds its ramps once their lengths and the default amount are decided.

**Diagnostics (D).**

- **D1 Order** [Rec]: the notices of E4 in the order of C7; then `movie-too-long` (D5); then,
  for each visual clip in sequence order, its `missing-asset`, `beyond-source`, and
  `unknown-preset` diagnostics (transition, Pan & Zoom, effects in order, entry fade, exit fade,
  text entry, text exit); then captions in stored order; then music tracks and clips, then
  narration clips, in stored order.
- **D2 Missing asset** [Doc §7]: one diagnostic per asset that `resolveAsset` does not find, at
  its first use; assets that no clip uses are not resolved.
- **D3 Unknown preset**: one per reference, naming the preset, its slot, and the clip or caption.
- **D4 Beyond source** [Doc stage 1.2]: a video, music, or narration clip whose `out` exceeds
  its asset's probed duration; the timing and the mapping stay as stored. The renderer and the
  mixer treat source times at or past the probed duration as having no media (Phases 2 and 4).
- **D5 Movie too long** [Rec]. When E4 lengthens the movie beyond `Number.MAX_SAFE_INTEGER`
  (`settleAnchors` reports it, the case where a command returns `sequence-too-long`), the plan is
  empty: `duration` 0, no segment, and the diagnostics of E4's C6 step followed by
  `movie-too-long` with that maximum. Only a hand-made file of nearly 300 years can reach it, and
  it must not throw.

**Unit tests** (Vitest, Node environment; the test instructions' style and their *Command
tests* conventions; each names its rule). Start projects come from the frozen fixtures, from
command results, or from helpers local to each test file. Each test file has a local context
builder: a resolver that maps every asset to `{ variant: 'original', source: 'asset:<id>' }`
unless told that an asset is missing or proxied, and a preset lookup that knows every preset
unless told otherwise.

- `placement.test.ts`: a revision that obeys the rule is used as it is, with no diagnostic, and
  its starts equal `sequenceTiming`'s; a loaded violation is clamped exactly as
  `restoreMinimumDurations` clamps it, first clip included, with its notices; a clamp that pushes
  a caption, and one that pushes a narration clip, onto the next is resolved by A4 with its
  notices; D5 at the limit (the movie one µs too long after clamping) and just inside it; a
  project with `schemaVersion` 2 compiles.
- `layers.test.ts`: each layer kind with its fields; `fit` from the clip and from the project;
  orientation and rotations; the same layer object in every segment of its clip and as the next
  outgoing layer; a missing photo asset and a missing video asset (a text clip needs none); one
  resolver call per asset across
  three clips; a proxy in `preview` kept and in `export` thrown; effects filtered in order;
  Pan & Zoom `from` and `to`; each unknown slot of V5, and an effect ID in the transition slot.
- `visual-segments.test.ts`: the skeleton fixture's segments with exact numbers; the first clip's
  transition from the background; the last clip; a clip shorter than the margin without
  transitions; an unknown transition as a cut with unchanged timing; captions listed in every
  segment they meet, with their whole interval, one ending exactly at a segment boundary not
  listed in the next; an empty sequence.
- `gain.test.ts`: `gainAt` for `in` and `out`, linear and equal-power, before, at the start, at
  the middle (0.5 and √½), at the end, and after; two ramps over the same interval multiply; the
  level 0, 1, 2, and 4; equal-power crossfade keeps `in² + out²` at 1 within 1e-12.
- `audio-segments.test.ts`: G1's sources and order; `audioEnabled` false and a video without an
  audio stream give no segment; a video at speed 2 and 0.5 has the layer's interval and mapping;
  G3's products; G4's ramps for each `AudioFade` value and their scaling when longer than the
  clip; G5's crossfade on both sides, into a photo, and from the background; a music clip that
  starts at, and one µs before, the end of the movie; a music clip and a caption ending beyond
  `Number.MAX_SAFE_INTEGER` (a sequence ending at the limit, as in stage 1.3's tests) cut exactly;
  a missing audio asset (no segment, one diagnostic for two clips); `beyond-source`; ducking
  enabled changes nothing; (*added 2026-11-29*) a music clip ending beyond
  `Number.MAX_SAFE_INTEGER` whose fade-out starts before the end of the movie keeps that ramp with
  its exact start and length, and one whose fade-out starts after it has no `out` ramp (G6).
- `compile.test.ts`: E2 (the same object for the same revision and mode; another object for the
  other mode, for another compiler, and for an equal but distinct revision); E6 (`structuredClone`
  and JSON round trip `toStrictEqual`, no `undefined` value anywhere); a deeply frozen input; D1's
  order on `v1-every-field` with every preset unknown and every asset missing; **invariants** for
  every fixture × both modes × three contexts (all found, all missing, all presets unknown): no
  exception, V1's coverage, every layer's interval equal to its clip's timing, every audio segment
  within `[0, duration]`; the **differential** of E4: a loaded project that breaks the rule and the
  revision `setPanZoom` returns for it (a new rectangle, so C7 runs) have equal segment
  boundaries, `duration`, and caption times. **Random walk:** from each fixture, 500 skeleton
  commands drawn by a seeded generator local to the test, through `execute`; every revision is
  compiled in both modes, with a context that misses one asset in three and knows one preset in
  two; no exception, the invariants hold, and after undoing all of them the first plan is
  returned again by identity (E2).
- `index.test.ts`, as in *Files*.

**Edge cases.** Besides those in the tests: a sequence of one clip with a transition from the
background as long as the clip allows; a transition as long as its whole clip in a loaded file;
a text clip between two videos; a caption that spans several clips and transitions; a caption
anchored in the overlap of a transition; a narration clip whose fades no longer fit after E4;
two music tracks overlapping; a music track with no clip; an asset used by a photo clip and
missing in only one mode; an unknown preset with `params`; volume 0; `speed` that makes the
mapping round (stage 1.1's R3 limit to `out − 1`); a project with no visual clip but with music.

**Gate and review.** The Coder is the sole implementer and owns the gate: after C4, once, from the
repository root, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`,
`pnpm test:golden`, and `pnpm build`, each reported with its output; intermediate typecheck and
unit-test runs of its own are allowed. The Reviewer then works **in a fresh clone** and checks:

- `pnpm install` and the six gate commands, with `core` still holding stage 1.3's 932 tests among
  more; this also runs `00b0ae3`'s fixes independently for the first time (§4);
- each rule E1 to E6, V1 to V5, G1 to G7, and D1 to D5 against the code and a test that pins it,
  with mutations of its own for V1's body boundary (`e(i) − a(i+1)`), the background of the first
  clip, E4's reuse of C6 (an off-by-one in the clamp), E5's comparison (`>` against `≥`), G2's
  shape and direction (`sin` and `cos` swapped), G5's two sides, V5's fallback, D2's once per
  asset, and E2's key (a cache that ignores the mode must fail);
- **an independent oracle:** a naive compiler written in the harness, compared with
  `createCompiler`'s segment boundaries, layers' intervals, audio intervals, and envelopes
  (through `gainAt` at sampled times) on random projects that include loaded violations, captions,
  narration, missing assets, and unknown presets;
- **try to construct a revision that makes the compiler throw, overlap two segments, leave a gap,
  list a caption in a segment it does not meet, give an audio segment outside the movie, or round
  an end beyond `Number.MAX_SAFE_INTEGER`**;
- that `core` source still uses none of C1's globals, that `zod` is still imported only by
  `schema.ts`, that stage 1.3's tests pass unchanged, and that names match the glossary.

**Documents.**

- *Now (with this plan):* the glossary gains *Diagnostic*, which the code names. Q1.12 and Q1.13
  opened; Phase 4 Q4.4 moves here as part of Q1.12; roadmap §7 notes the provisional fade
  lengths.
- *P2, after the code lands, from what landed:* architecture §7 (the compiler and its context, the
  layers, the cut at the end of the movie, the envelope as ramps, the diagnostics, read-only
  projects compiled), §10.1 (the curves, as Q1.12 decides), and §5.2 checked (the compiler clamps
  with the commands' rule); the test instructions, if the compile tests establish a convention;
  Phase 2 and Phase 4 (what their stages consume: `ResolvedMedia.source`, the missing layer,
  `gainAt`); then the exit criteria are checked on disk, the stage and Phase 1 are marked
  Complete if they hold, and the roadmap, AGENTS.md *Current phase*, and repository memory are
  updated. No ADR: ADR-0002 governs the compiler, and `createCompiler` keeps its
  `compile(revision, mode)`; every [Rec] here is code. If Q1.13's answer confirms lengths as
  final rather than provisional, specification §7 and §9 change with the user's approval.
  (*Done 2026-11-30:* architecture §7 rewritten and §10.1 pointing to it, §5.2 checked, the
  glossary's *Segment*, *Layer*, and *Gain envelope*, the test instructions' *Edit plan tests*,
  Phase 2's handoff and Phase 4's Q4.4 and stage 4.2; Q1.13 kept the lengths provisional, so
  the specification is unchanged.)

**Handed on.**

- Phase 2: `renderFrame` reads only the plan: the frame source receives `ResolvedMedia.source` and
  the source time `toSourceTime(layer.mapping, layer.start, t)`; a missing layer and the
  background are drawn in `canvas.background`; transition and Pan & Zoom progress come from the
  intervals in the plan. The engine's own fallback for an ID its catalog lacks (stage 2.3) stays
  as a second line of defence.
- Phase 3 and Phase 5: `media` knows which originals, proxies, and intermediates exist; `app-state`
  builds `resolveAsset` from it and `isKnownPreset` from `engine`'s catalog, creates a new
  compiler when either changes, compiles `currentRevision(history)` for preview (transient
  revisions included) and `export` for export, and maps diagnostic codes to UI text.
- Phase 4: the mixer evaluates `GainEnvelope` as `gainAt` does and plays silence past a source's
  probed duration; Q4.4 is answered with Q1.12 (*resolved 2026-11-30*).
- Phase 8: ducking (G7), the stabilization reference, the final Slow, Medium, and Fast lengths
  (Q1.13), and the renderer and mixer support for what the plan already holds (captions, text,
  narration, speed).

#### Check of the exit criteria (2026-11-30)

Checked by the Planner against `packages/core/src/edit-plan/` at `394ae03`, by reading the code
and the tests. The Planner ran no build and no test.

| Exit criterion | How it was checked | Holds |
|---|---|---|
| Segments never overlap and cover the movie without gaps | `planProblems` in `compile.test.ts` requires each segment to start where the previous one ended, to be non-empty, and the last to end at `duration`; it runs on every fixture \u00d7 both modes \u00d7 three contexts, in the random walk after every applied command, and on 1 500 seeded loaded violations; V1's cases in `visual-segments.test.ts` | Yes |
| A too-long transition clamped, with a diagnostic | `placeMovie` calls `restoreMinimumDurations` and passes its notices on (`placement.ts`); `placement.test.ts`; `compile.test.ts`, "lists the notices of E4 before the other diagnostics" and "shows the clamped timing of a loaded violation" | Yes |
| A missing asset and an unknown preset: a diagnostic and a neutral fallback, no exception | D2, D3, and V5 cases in `layers.test.ts` and `audio-segments.test.ts`; the invariants with every asset missing and with every preset unknown | Yes |
| A source range beyond the probed duration: a diagnostic, no exception | D4 cases in `layers.test.ts` and `audio-segments.test.ts`; `compile.test.ts`, "reports a source range beyond the probed duration and keeps the timing and the mapping as stored" | Yes |
| Ends beyond `Number.MAX_SAFE_INTEGER` computed without rounding | `cutEnd` compares `length > movieDuration \u2212 start` and forms no larger sum; the fade-out test in `clipSegment` does the same; `audio-segments.test.ts`, *beyond Number.MAX_SAFE_INTEGER* (four cases); `compile.test.ts`, the cut of music, narration, and a caption, and D5's empty plan | Yes |
| The plan passes `structuredClone` unchanged | `compile.test.ts`, *plain data (E6)*: `structuredClone` and a JSON round trip `toStrictEqual` for every fixture in both modes, and `notPlainData` empty | Yes |
| The same revision compiled twice returns the same object | `createCompiler` keeps a `WeakMap` by revision and mode (`compile.ts`); *createCompiler memoizes by revision identity (E2)*, six cases; the random walk returns the first plan by identity after undoing everything | Yes |
| Every rule pinned; inputs deeply frozen; no throw for a command's or `parseProjectFile`'s revision | E1 to E6, V1 to V3, V5, G1 to G7, and D1 to D5 are named in test titles; V4 by the Pan & Zoom cases of `layers.test.ts`; `deepFreeze` on the inputs of the E1 cases and the invariants; the random walk compiles every applied revision in both modes; a project of schema version 2 compiles; the Reviewer's 36 mutations were all killed | Yes |
| A loaded violation's visual timing equals a command's revision for it (E4) | `placement.ts` imports `restoreMinimumDurations` and `settleAnchors` from `commands/`; *the visual timing of a loaded violation equals that of a command's revision (E4, C6)*, against `setPanZoom`, with pushed and removed captions and narration clips, and on 1 500 seeded projects | Yes |
| Q1.12 to Q1.15 answered; the constants, G1, and E5 as answered | answered 2026-11-30 (\u00a74); `FADE_SHAPE` is `'linear'` and `CROSSFADE_SHAPE` `'equal-power'` (`gain.ts`, `sin` in, `cos` out); `AUDIO_FADE_DURATIONS` is 0, 500 000, 1 000 000, and 2 000 000 \u00b5s (`audio-segments.ts`); `videoSegments` sets no speed condition and passes the clip's pitch; `clipSegment` keeps the stored fade-out and drops one starting at or after the cut | Yes |
| The gate passes, run once by the Coder; `core` still holds stage 1.3's 932 tests | see below | Yes |

**What was verified independently, and what rests on the Coder's report.**

- *Independent:* the Reviewer's part A in a fresh clone of `3299cd7`: `pnpm install` and all six
  gate commands exit 0 (37 files, 3 378 tests, 1 181 in `core`); `691db9f..3299cd7` touches only
  `edit-plan/` and `core`'s `index.ts` and `index.test.ts`, so the frozen schema, the commands,
  history, timing, and project-file code and their 932 tests are unchanged and ran; `core`
  source still uses no global of E1; one minimum-duration rule; the constants as answered; an
  oracle written from this plan's text agreed on 42 fixture cases, 12 000 variants (47 292
  compiles), and 40 000 synthetic projects (30 828 compiles) with no mismatch. Part B1: 36
  mutations of the source, all killed (five by one test only).
- *The Coder's report only:* `394ae03` and its gate (all six commands exit 0; 37 files, 3 385
  tests, 1 188 in `core`). On disk, `394ae03` changes only test files and adds `LayerBase` to the
  type exports of `edit-plan/index.ts`; its seven added tests match 3 385 = 3 378 + 7.
- *Thin spots the Reviewer recorded:* the oracle rarely produced `caption-removed` and
  `narration-removed` (now pinned by two compile cases); `layers.ts`, `audio-segments.ts`, and
  `visual-segments.ts` were checked by oracle and mutation, not read line by line; part B2, a
  20 000-step walk compiling after every command by an independent reviewer, was not done; the
  Coder's own seeded walk compiles after every applied command. Judged sufficient (\u00a74).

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
- **Q1.9:** approved as written (the freeze review in stage 1.2), with the recommendations on
  rows 4, 15, 17, and 18 confirmed. **Schema version 1 and its fixtures are frozen as of
  2026-11-27**, the first project file schema the user has approved. Preset IDs are capped at 64
  characters, the `@version` suffix included (applied in place in `25ed1b5`, the last in-place
  change). From now on every change to the project model raises `schemaVersion` and adds a
  migration tested from a stored fixture, and no fixture is edited (ADR-0010). Phase 6 Q6.6 is
  answered with row 17, and specification §1 states the read-only behaviour (row 18).

Answered by the user on 2026-11-28, each as recommended (§5):

- **U1:** accepted. A file that uses a value a later version relaxed (a longer preset ID, a colour
  with alpha, a wider range, an `fp2` fingerprint, a new platform key) does not open in an older
  app at all; a newer file that uses none still opens read-only. ADR-0010 is unchanged. If older
  apps should one day still show such files, the lenient read must change before Phase 6 ships
  the first app, because version 1's apps are the older apps of every later version; nothing is
  planned for it.
- **Q1.10:** when a clip command pushes captions, or narration clips, onto each other, **the
  earlier item always gives way**: it is shortened to end where the next one starts, also when the
  next one lies entirely inside it, and an item is removed, with a warning, only when it would
  become empty because both start together. Recorded in
  [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md), which supersedes the
  overlap clauses of ADR-0004 (ADR-0004 unedited); specification §3 and §8 and architecture §5.2
  state it; stage 1.3 rule A4 implements it.
- **Q1.11:** yes, the proportional shortening of transitions also follows adding, removing, and
  reordering clips (rule C6 as planned), and a project opened with a clip that is too short is
  corrected by the next such edit. Specification §5.1 carries the draft wording, approved by the
  user; architecture §5.2 follows.
- **Phase 6 Q6.7** (recorded there): a new photo clip lasts 5 s and a new transition 1 s. These are
  the user's values, not verified against classic Windows Movie Maker. Specification §3 and §5.1
  state them.
- **U3 and U4** stay noted for Phase 6 as recommended (§5; Phase 6 §5).

Answered by the user on 2026-11-30, each as recommended (§5):

- **Q1.12:** the transition crossfade of embedded video audio is **equal-power** (`sin` in, `cos`
  out), also where only one side has audio and under an unknown transition preset; fade-ins and
  fade-outs of music, narration, and embedded audio are **linear in amplitude**. This also
  answers Phase 4 Q4.4. Each curve is one constant (`FADE_SHAPE`, `CROSSFADE_SHAPE`).
- **Q1.13:** Fast 0.5 s, Medium 1 s, Slow 2 s, **provisional**, in one constant
  (`AUDIO_FADE_DURATIONS`); specification §9 stays open and Phase 8's video editing track confirms
  or changes them. A change needs no migration but changes how existing projects sound.
- **Q1.14:** Q1.3's "speed 1 only" limits **only Phase 4**: the plan holds an audio segment for
  every audible video clip at any speed, and Phase 4's mixer plays silence for a segment it cannot
  prepare yet.
- **Q1.15:** a music or narration clip running past the end of the movie is cut there, and its
  fade-out stays where the stored clip ends; specification §8's "audible interval" is the clip's
  interval on the timeline. The specification is unchanged.

Taken by the Planner while planning stage 1.2 (2026-11-27), **open to the user's review** (Q1.8).
(*Approved by the user on 2026-11-27 with Q1.9 and frozen with version 1; no longer open.*)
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
  without a length limit (*capped at 64 characters with Q1.9*). The *Freeze review* table in
  stage 1.2 lists all of these as one checklist (Q1.9).

Taken by the Planner with stage 1.2's documents (P2, 2026-11-27):

- **Stage 1.3 depends on 1.2's code, not on the freeze.** Why: 1.3 needs the model and
  `validateProject`, which exist; a change asked for in the freeze review is made in place before
  the freeze, in 1.3's tests too, and costs no migration. Waiting would idle the phase on a review
  that is not on its path.
- **The architecture marks the formats and rules of version 1 that the user has not reviewed as
  provisional until the freeze** (architecture §5.2, §5.3, §17). Why: it describes structure,
  and an agent-chosen rule must not read as settled there. (*Ended 2026-11-27 with the freeze:
  the provisional notes are removed from the architecture.*)
- **The test convention covers every public export, types included**: a test imports it from the
  `index` that exports it. Why: the Reviewer's finding named exported functions; types follow the
  same rule in stage 1.1's tests (`TimingErrorCode` from `./index`), and the rule then needs no
  judgement.
- **What a read-only project allows is Phase 6 Q6.6**, not a Phase 1 question. Why: `core` only
  reports the reason; `app-state` and the desktop UI of stage 6.3 act on it. It is in the freeze
  checklist because it completes the user's picture of the version policy.

Taken by the Planner after the freeze (2026-11-27):

- **Stage 1.2 is closed only after an independent check of its final code and gate** (stage 1.2
  *Check after the freeze*), although every exit criterion holds on disk. Why: the freeze makes
  version 1's behaviour permanent, and the code that assigns its issue codes (`describeIssue`)
  and the preset-ID cap have been run only by the Coder since the review. Stage 1.3 does not wait
  for it. (*Done 2026-11-27: Closing check result. Corrected then:* what is permanent is what
  version 1 accepts or rejects; its issue codes and messages are not stored in a file and remain
  code, freeze review row 13. The check was still needed, because `describeIssue` also decides
  what the lenient and strict forms reject.)

Taken by the Planner when closing stage 1.2 (2026-11-27):

- **The freeze record is corrected by annotation, not rewritten.** The *Freeze review* table is
  the record of what the user approved, so the correction of *relax* stands beside it, and its
  consequence goes to the user as U1 rather than being treated as settled. Why: the user approved
  rows 4 and 15 on the inaccurate statement.
- **ADR-0010 stays unedited.** Its decision already says that the fields a lenient read knows
  must pass the same schema; the code matches it. Only the design record was wrong.
- **U2 is an accepted limit, not a defect:** like a repeated key, it cannot be detected without a
  JSON parser of `core`'s own, and nothing stored is ambiguous after the next save.
- **U3 and U4 change no file and are left to Phase 6,** which first maps issue codes to UI text;
  a one-line note there points back to §5. `core` is unchanged now.
- **Architecture §5.3 *Limits* gains both file-format limits** (U1's consequence and U2), because
  it listed only new values of a fixed set and new platform keys.

Taken by the Planner while planning stage 1.3 (2026-11-27); none changes the model or the file
format, so each can be revised without a migration. The reasons are in the stage 1.3 plan:

- **A revision is a `Project` value**, and history keeps revisions (snapshots), not inverse
  operations, so undo returns the earlier object itself.
- **Commands keep every revision valid by themselves:** a programming error throws, a rule that
  depends on the rest of the project is a rejection carrying its limit, and every automatic
  adjustment is a notice (C5).
- **The minimum clip duration is restored after every command that changes the sequence, for every
  clip**, by shortening both transitions proportionally with flooring, and a transition shortened
  to nothing is removed (C6). (*Its reach confirmed by the user with Q1.11, 2026-11-28.*)
- **Re-anchoring picks the incoming clip inside a transition** (A3), and every re-anchoring is
  reported, as ADR-0004 asks.
- **Commands refuse a project of another schema version** (C2), as a second guard behind
  `app-state` for read-only projects.
- **A gesture recomputes from its base on every update**, Undo during a gesture cancels it, and the
  history keeps 100 steps unless `app-state` chooses otherwise (H3 to H5).
- **`addAssets` reuses an asset with the same fingerprint**, and a music trim keeps the remaining
  audio where it was on the timeline (K1, K9).

Taken by the Planner when finalizing stage 1.3 (2026-11-28), after the user's answers:

- **Q1.10's rule becomes an ADR, ADR-0011.** Why: ADR-0004, which is Active and outranks the
  architecture and the design documents, says that an item pushed entirely under another is
  removed; the user's rule keeps that item and shortens the earlier one. Rewording the
  specification and the architecture alone would leave the binding record saying the opposite.
  ADR-0011 supersedes only ADR-0004's overlap clauses; ADR-0004 stays Active and unedited, and the
  ADR index notes the partial supersession.
- **The default durations are constants of `core`**, `DEFAULT_PHOTO_DURATION` and
  `DEFAULT_TRANSITION_DURATION`, used by `addClips` when a photo clip has no duration and by
  `setTransition` when a transition has none (K2, K7). Why: every app, and Phase 8's commands,
  then use the same values, and the cap of a default transition at `maxTransitionDuration` is
  computed in one place. A caller may still pass its own duration. The plan had left both to the
  caller only while Q6.7 was open.
- **A transition set without a duration keeps the clip's current length, else 1 s, capped at the
  maximum** (K7). Why: specification §5.1 says the editor limits transition durations, so a
  default that does not fit is limited rather than rejected, and changing only the preset should
  not reset a length the user chose. An explicit duration is still rejected beyond the maximum.
- **The removal reason is `same-start`**, not `covered`, so the notice names the only case A4
  removes an item in.

Taken by the Planner when closing stage 1.3 (2026-11-29):

- **`00b0ae3` gets no review of its own.** Why: it changes three source lines, each replacing a
  throw by a rejection at a limit beyond `Number.MAX_SAFE_INTEGER` µs, plus tests; it touches
  neither the model nor `project-file/`, so the frozen schema cannot move; the Coder showed that
  reverting each fix fails its new test; and stage 1.4's Reviewer runs the whole gate in a fresh
  clone, which runs those tests independently before Phase 1 closes.
- **The plan record is corrected by dated annotation, not rewritten**: the files and helpers that
  landed beyond the plan (`guards.ts`, `isPresetId`, clip starts from `sequenceTiming`), the two
  rejections, what still throws, `moved` in A2, and K8's reach. Why: the plan is the record of
  what was agreed, and the annotation shows what changed and why. K8's wider reach (C7 on a loaded
  project) was stated in C6 from the start; it is made explicit because Q1.11 asked the user only
  about adding, removing, and reordering.
- **The test conventions of stage 1.3 go into the test instructions** (*Command tests*): deeply
  frozen inputs, fixtures as start projects, an undo test through the history, `validateProject`
  on every applied result, and random walks driven by a seeded generator written in the test.
  Why: every command and history test file follows them, and stage 1.4's tests reuse them.

Taken by the Planner while planning stage 1.4 (2026-11-29); none changes the model or a file
format, so each can be revised without a migration. The reasons are in the stage 1.4 plan:

- **`createCompiler(context)` returns `compile(revision, mode)`**, the context holding the asset
  resolver and the preset lookup, and each compiler memoizes in a `WeakMap` by revision and mode
  (E2, E3). A change of the media or the catalog means a new compiler.
- **The compiler clamps with the commands' own functions** (`restoreMinimumDurations`, then
  `settleAnchors`), and their notices are its diagnostics (E4).
- **The plan holds the whole model the skeleton can load**: captions, text clips, narration, and
  embedded audio at any speed, not only the skeleton's subset. Why: `v1-every-field` holds them,
  stage 1.2's criterion on derived ends names captions and audio clips, and a plan that dropped
  them would silently lose content; Q1.3 limits what Phase 4 prepares and mixes, not what the plan
  describes. Ducking and the stabilization reference stay out (G7, V2).
- **Everything ends at the movie duration** (E5), without a diagnostic, because music and captions
  past the end are allowed.
- **A gain envelope is a level times a product of ramps**, evaluated by one function, `gainAt`
  (G2).
- **An unknown transition is a cut with unchanged timing and an unchanged audio crossfade**; other
  unknown presets are left out (V5, G5).
- **A movie that clamping would make too long compiles to an empty plan** with a diagnostic (D5).

Taken by the Planner when closing stage 1.4 and Phase 1 (2026-11-30):

- **`394ae03` gets no review of its own.** Why: it changes tests only, plus one type export
  (`LayerBase`); each added pinning test was proven by the Coder with a mutation; and it answers
  the Reviewer's own findings. The independent gate of `3299cd7` covers all the source.
- **Part B2 of the review is not required.** Why: the oracle's 78 120 compiles, the 36 killed
  mutations, and the Coder's walk that compiles after every applied command cover what B2 would
  check; Phase 5 compiles the revisions of real gestures and is the next place a gap would show.
- **This document is not archived yet.** U3 and U4 are still open in §5, and Phase 6 §5 points
  back here for them ("open there"). It gains its `Archived` line when Phase 6 settles them, or
  earlier if they move to Phase 6 §5 as its own questions.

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
| Q1.8 | When is schema version 1 frozen? AGENTS.md says every model change bumps `schemaVersion` and adds a migration, but until the user has reviewed the decisions of stage 1.2 (§4), no project file exists outside the tests. | Version 1 and its fixtures freeze when the user has reviewed those decisions, and no later than the first project file saved outside the tests (Phase 6 stage 6.3). A change asked for in that review is made in place, fixtures included, without a version bump or migration; after the freeze the AGENTS.md rule applies unchanged. The freeze date goes into the roadmap's approvals (§6 there). | Resolved 2026-11-27: accepted (§4, ADR-0010). The freeze itself, the user's review of §4, still blocks 1.2 Complete (*done 2026-11-27, Q1.9*) |
| Q1.9 | The freeze review: do you approve schema version 1 as listed in stage 1.2 *Freeze review*, the first project file schema? | Approve as written, with the 64-character cap on preset IDs (row 4), Phase 6 Q6.6 as recommended (row 17), and the bullet for specification §1 (row 18). *Approved as written* is defined under the table. Any row can be changed instead, in place, before the freeze. | Resolved 2026-11-27: approved as written, rows 4, 15, 17, and 18 confirmed; schema version 1 frozen (§4) |
| Q1.10 | How does a clip command resolve captions, or narration clips, that it pushes onto each other? Specification §3 and §8, ADR-0004, and architecture §5.2 say that the earlier item is shortened to end where the next one starts, and that an item pushed entirely under another is removed; when one item ends up inside another, the two sentences disagree on which one changes. | **The earlier item always yields** (stage 1.3 rule A4): sorted by timeline start, ties by their order in the array, each item that overlaps the next is shortened to end where the next starts, and one that would become empty, because both start together, is removed with a warning. It is predictable and never deletes an item that keeps a start of its own. The alternative first removes every item lying entirely inside another and then shortens the rest: the longer item stays whole, but text or narration the user made disappears. Code only; no file change. | Resolved 2026-11-28: accepted (§4); recorded in [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md), because ADR-0004's wording said otherwise |
| Q1.11 | Does the proportional shortening of transitions also apply after adding, removing, and reordering clips? Specification §5.1 (the user's document) names only "a later trim, speed change, or duration change". Stage 1.3 rule C6 runs after every command that changes the sequence, for every clip, so a reorder that puts a clip with a long transition behind a short clip, a removal, or an insertion also shortens transitions, and the next such edit corrects a clip that was already too short in an opened file. | **Yes, as C6 does.** The alternative is to reject such a reorder, removal, or insertion, which blocks plain edits for a timing detail the user did not touch. Add to specification §5.1, replacing its last sentence: "If a later edit makes a clip too short — a trim, a speed or duration change, or adding, removing, or reordering clips — both of its transitions are shortened proportionally to fit, and the editor shows a notice. A project opened with a clip that is too short is corrected the same way by the next such edit." Code only; no file change. Architecture §5.2 follows with stage 1.3's documents. | Resolved 2026-11-28: accepted (§4); specification §5.1 carries the wording, architecture §5.2 follows |
| Q1.12 | Which gain curves does the edit plan use? The compiler computes the gain envelopes (architecture §10.1), so the curve of the crossfade of embedded video audio during a transition (Phase 4 Q4.4, moved here) and the curve of fades are needed in stage 1.4, not Phase 4. | **Equal-power for the transition crossfade** (`sin` in, `cos` out; a linear crossfade dips audibly in the middle, as Q4.4 said), and **linear in amplitude for fade-in and fade-out** of music, narration, and embedded audio. The crossfade also applies where only one side has audio: a video's sound fades out over its transition into a photo or text clip, and the first clip's sound fades in over its transition from the background. A transition whose preset is unknown keeps its crossfade, because its timing stays. Code only (stage 1.4 rules G2, G4, G5); each curve is one constant. | Resolved 2026-11-30: accepted (§4); also resolves Phase 4 Q4.4 |
| Q1.13 | How long are the Slow, Medium, and Fast fades of embedded video audio? Specification §9 leaves them open, and roadmap §7 places the decision in Phase 8, but the compiler must turn every stored value into an envelope now: `v1-every-field` uses all three. | **Provisional values in one constant, as with the minimum clip margin: Fast 0.5 s, Medium 1 s, Slow 2 s** (not verified against classic Windows Movie Maker). Specification §9 stays open, and Phase 8's video editing track confirms or changes them. The lengths are not stored in project files, so a change needs no migration, but it changes how existing projects sound. A fade pair longer than its clip is scaled down with C6's floor rule (stage 1.4 rule G4). | Resolved 2026-11-30: accepted, lengths provisional (§4) |
| Q1.14 | Does Q1.3's "embedded video audio at speed 1 only" limit the edit plan, or only what Phase 4 prepares and mixes? Stage 1.4 rule G1 gives every audible video clip an audio segment at any speed, with its pitch mode, because `v1-every-field` and any loaded file may hold another speed. | **Only Phase 4.** The plan describes every clip as stored, so nothing is silently dropped and Phase 8 adds no plan change for speed; Phase 4's mixer plays silence for a segment it cannot prepare yet, and its plan says so. The alternative leaves such segments out of the plan until Phase 8. Code only. | Resolved 2026-11-30: accepted (§4) |
| Q1.15 | Where does the fade-out of a music or narration clip that runs past the end of the movie happen? Specification §8 places it "at the end of its audible interval"; stage 1.4 rule E5 cuts the clip at the end of the movie and leaves the fade-out where the stored clip ends, so the sound stops abruptly at the cut. | **Leave it where the clip ends, as E5 does,** and read "audible interval" in §8 as the clip's interval on the timeline. Music keeps its timing (specification §8), the user can trim the clip or use Fit to Music, and an automatic fade would change what the user set. The alternative moves the fade-out to end at the cut, which needs a rule for a fade longer than what remains; if you choose it, §8 gets a sentence saying so. Code only. | Resolved 2026-11-30: accepted (§4) |

**Findings of stage 1.2's closing check (Reviewer, 2026-11-27).** U2 is an accepted limit (stage
1.2 *Accepted limits*); the others are open here. None blocks a Phase 1 stage. (*2026-11-28:* U1
resolved; U3 and U4 stay open for Phase 6.)

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| U1 | **For the user.** The freeze review said that relaxing a rule later is free and that older apps would open such files read-only; you approved rows 4 and 15 on that basis. That was wrong. An older app's lenient read ignores unknown fields but checks the fields it knows against its own version's ranges and formats (ADR-0010), so a file that uses a relaxed value (a preset ID over 64 characters, a colour with alpha, a volume above 2, an `fp2` fingerprint, a new platform key) does not open in an older app at all (`unreadable-newer-version`). Do you accept that? | **Accept.** Older apps cannot open files that use a relaxed rule at all; files that use none still open read-only. Updating the app is cheap for one user, as ADR-0010 assumed. If older apps should still show such files, the lenient read must be changed (for example to skip values it cannot read) before Phase 6 ships the first app, because version 1's apps are the older apps of every later version. That is app code in `core`, not the file format; ADR-0010 is unchanged either way. | Resolved 2026-11-28: accepted (§4); no change planned |
| U3 | A missing field has no issue code of its own: it is reported as `invalid-type`, or `invalid-value` for a field with a fixed set of values. Should it get one, such as `missing-field`? | Decide before Phase 6 maps issue codes to UI text (note in Phase 6 §5). Codes are not stored in a file, so adding one is a code change at any time (freeze review row 13). | Phase 6 mapping of issue codes to UI text |
| U4 | The `invalid-json` issue's message contains the JavaScript engine's own text, and neither a message nor the list of issues has a size limit (a file can produce very many issues). | No change in `core` now: messages are for developers (architecture §5.3). The Phase 6 UI shows its own text per code, shortens any message it shows, and caps the number of issues listed (note in Phase 6 §5). | Phase 6 display of load errors |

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
| 2026-11-27 | **Q1.9 answered by the user: approved as written. Schema version 1 and its fixtures are frozen as of 2026-11-27**, the first project file schema the user has approved; rows 4, 15, 17, and 18 confirmed. The Coder applied row 4 in place (`25ed1b5`: preset IDs at most 64 characters, the `@version` suffix included; 21 tests; no fixture changed) and ran the gate once (all six commands exit 0; 21 files, 2 682 tests, 485 in `core`). Every stage 1.2 exit criterion, the freeze included, checked on disk by the Planner (stage 1.2 *Check after the freeze*); the earlier record that the review fixes touched only messages corrected (`describeIssue` also assigns codes). **Stage 1.2 stays In progress for an independent closing check** of the final code and gate (§4). Architecture §5.2, §5.3, and §17 lose their provisional notes and state the preset-ID rule; AGENTS.md *Conventions*, the test instructions, and roadmap §5 drop the exception before the freeze; specification §1 states the read-only behaviour (row 18); Phase 6 Q6.6 resolved (row 17) and Phase 5 stage 5.1 gains the read-only criterion. |
| 2026-11-27 | **Stage 1.3 In progress.** File-level plan with rules C1 to C7, A1 to A5, K1 to K9, H1 to H7, sub-steps C1 to C5, and its test list; five exit criteria added; the Planner's decisions in §4. Q1.10 opened (how pushed captions and narration clips yield; blocks Complete, not the start); Phase 6 Q6.7 opened (default durations of a new photo clip and a new transition). The glossary gains *Command* and *Notice*. No ADR; the architecture is updated after the code lands. |
| 2026-11-27 | **Stage 1.2 Complete.** The Reviewer's closing check in a fresh clone of `2bdfa42` passed (stage 1.2 *Closing check result*): `pnpm install` and all six gate commands exit 0 (21 files, 2 682 tests, 485 in `core`), `describeIssue` read against S1 to S8, the earlier attacks re-run with no exception, the cap checked at all nine places in versions 1, 2, and 7, and 19 mutations caught; no hard violation. Every exit criterion checked again on disk by the Planner. **Stage 1.1's caveat closes:** its 128 tests pass in the independent run. The freeze record corrected by annotation: relaxing a rule is not free for older apps, which cannot open a file that uses a relaxed value (U1, for the user), and issue codes are code, not frozen. U2 added to *Accepted limits*; U3 and U4 opened and noted in Phase 6. Q1.11 opened on the reach of C6 beyond specification §5.1 (blocks 1.3 Complete, not its start), with an exit criterion in 1.3. Architecture §5.3 *Limits* states both file-format limits. ADR-0010 unchanged. |
| 2026-11-28 | **U1, Q1.10, Q1.11, and Phase 6 Q6.7 answered by the user, each as recommended** (§4); U3 and U4 stay noted for Phase 6. **Stage 1.3's plan is finalized and ready for the Coder** (stays In progress): A4 states the earlier-gives-way rule, with removal only at a same start (reason `same-start`, was `covered`); C6's reach is the user's; K2 and K7 use the new constants `DEFAULT_PHOTO_DURATION` (5 s) and `DEFAULT_TRANSITION_DURATION` (1 s), a transition set without a duration keeping its current length or taking the default, capped at the maximum; tests added for each; one exit criterion added (the constants). [ADR-0011](../adrs/0011-earlier-caption-or-narration-clip-gives-way.md) (Active) records Q1.10's rule and supersedes ADR-0004's overlap clauses, ADR-0004 unedited. Specification §3, §5.1, and §8 updated with the user's approval (overlap rule, C6's reach, default durations); architecture §5.2 states the same and links ADR-0011. API names in the plan checked against `packages/core/src` at `2bdfa42`. |
| 2026-11-29 | **Stage 1.3 Complete.** Implemented by the Coder in `packages/core/src/commands/` and `history/` (`4d38892`), reviewed in two parts (schema version 1 unchanged on 10 226 inputs; rule table, a 12 000-project differential oracle, random walks, 41 mutations) with findings F1 to F7 fixed, then checked by the Reviewer in a fresh clone of `4d38892` (install and all six gate commands exit 0; 31 files, 3 121 tests, 924 in `core`; no hard violation). Three judgement calls fixed by the Coder in `00b0ae3` (`sequence-too-long` from `trimClip` at a speed below 1, the new rejection `after-timeline-limit` from `trimMusicClip`, tests of `sequence-too-long` through C6 for `removeClips` and `setPanZoom`); its gate (3 129 tests) is the Coder's report, and it gets no review of its own (§4). Every exit criterion checked on disk by the Planner (stage 1.3 *Check of the exit criteria*). The plan record annotated with what landed (Files, the `Rejection` union, C5, A2's `moved`, K5, K8, K9, H3). Architecture §5.2 and §6, the test instructions (*Command tests*), and the architecture-docs instructions updated; ADR-0004 gains its *Partly superseded by* line under a new status rule; specification §5.1 states the cap of a new transition, approved by the user. |
| 2026-11-29 | **Stage 1.4 In progress.** File-level plan with rules E1 to E6, V1 to V5, G1 to G7, D1 to D5, sub-steps C1 to C5, and its test list, ready for the Coder; four exit criteria added; the Planner's decisions in §4. Q1.12 (gain curves, taking over Phase 4 Q4.4) and Q1.13 (provisional Slow, Medium, and Fast lengths) opened; they block Complete, not the start. The glossary gains *Diagnostic*. No ADR; the architecture is updated after the code lands. Then checked by the Planner against schema version 1, ADR-0002, architecture §7 and §10.1, specification §5.1, §6, §7, and §8, stage 1.2's limit, and Q1.3: G6 corrected (a gain ramp is stored by start and length, because a fade-out may end beyond the safe range), one test added, and Q1.14 (embedded audio at any speed) and Q1.15 (a fade-out past the end of the movie) opened, blocking Complete, not the start. Roadmap §7 notes the provisional fade lengths. |
| 2026-11-30 | **Q1.12 to Q1.15 answered by the user, each as recommended** (§4): equal-power crossfade and linear fades (Phase 4 Q4.4 resolved with it), provisional fade lengths of 0.5, 1, and 2 s, embedded audio at any speed in the plan, and the fade-out past the end of the movie left where the clip ends. **Stage 1.4 Complete.** Implemented by the Coder in `packages/core/src/edit-plan/` (`3299cd7`); the Reviewer's fresh clone of `3299cd7` passed the gate (37 files, 3 378 tests, 1 181 in `core`), an independent oracle found no mismatch in about 78 000 compiles, and 36 mutations were all killed; the review's findings (test imports, `LayerBase`, thin pinning) fixed in `394ae03`, whose gate (3 385 tests, 1 188 in `core`) is the Coder's report. Every exit criterion checked on disk by the Planner (stage 1.4 *Check of the exit criteria*). Architecture §7 and §10.1, the glossary (*Segment*, *Layer*, *Gain envelope*), and the test instructions (*Edit plan tests*) describe what landed; Phase 2's handoff and Phase 4's stage 4.2 record what they consume. **Phase 1 Complete:** every stage is Complete and §1's goal holds. Not archived while U3 and U4 are open (§4). |
| 2026-12-03 | The handoff records Phase 2 G29, accepted by the user: the change that archives this document rewrites the comments in `packages/core/src` that cite its rule tags. |

## 7. Handoff

- **Done:** **Phase 1 is Complete (2026-11-30).** Stages 1.1 and 1.2 (2026-11-27), 1.3
  (2026-11-29), and 1.4 (2026-11-30): timing, the model, project files, commands, history, and
  the edit plan compiler are in `packages/core/src/`, all exported from `@moviemaker/core`.
  **Schema version 1 is frozen as of 2026-11-27** (Q1.9). Q1.1 to Q1.15 and U1 are resolved.
- **What later phases rely on:** the plan types in `packages/core/src/edit-plan/types.ts`,
  `createCompiler(context)`, and `gainAt` (stage 1.4 *Handed on*; architecture §7). Phase 2
  reads the visual segments, Phase 4 the audio segments and `gainAt`, Phases 3 and 5 build the
  compile context in `app-state`.
- **Open here:** U3 and U4, for Phase 6 (its §5); this document is archived once they are
  settled (§4). The provisional Slow, Medium, and Fast lengths (Q1.13) and the margin are
  confirmed in Phase 8.
- **The change that archives this document** also rewrites the comment lines in
  `packages/core/src` that cite this document's rule tags (about 123 lines, Phase 2 stage 2.5's
  count), stating the rule or citing the architecture instead, as Phase 2 stage 2.5 did for
  its own tags; test titles may keep theirs (Phase 2 G29, accepted by the user 2026-12-03).
- **Next:** Phase 2 (engine) and the remaining Phase 7 items (roadmap handoff).
- **Rule from now on:** every change to the project model raises `schemaVersion` and adds a
  migration tested from a stored fixture; no fixture of version 1 is ever edited (ADR-0010).
