# Phase 5 sub-stage 5.4.2 — Export smoke test: plan

**Accepted (2026-12-31).** The user accepted this plan and answered Q5.145 (a), Q5.146 (b), and Q5.147 (a), each as recommended
(§2). P0 is done; **C1 is next**, and no code of 5.4.2 exists yet. The list of sub-stages is
in [stage 5.4](phase-5-stage-5.4.md), the stage's exit criteria in [Phase 5](phase-5-playback-and-export.md) §3, *5.4*. The
code was read at `168b1a3`, the gate of record.

## 1. Outcome

A new browser spec exports short test projects with the real export controller, worker, encoders, and file, reads each file back,
and fails if its length, its number of frames, or the place of its sound against its picture is wrong, or if the export did not
wait for a sound that was still being prepared.

**What exists and is used as it is:** the hook `moviemakerPlayground.export` (`export-hook.ts`), the projects of
`export-projects.ts`, the reader `read-movie.ts`, the skip rule `needEncoders` (Q5.119), and the 20 s tone fixture. T122 to T128
of `export.spec.ts` are a first, loose look at the same things; they stay.

**What is missing, and built here:** a project whose picture and sound change at the same known moments; a reading that finds
those moments in the file; the smoke cases; their conventions.

**Not here:** bitrate, key frames, the 60 s watchdog, and the player check (5.4.3); the smoke test in Electron (Phase 6 stage
6.4); any change to a package under `packages/`; new presets.

**What it closes** of stage 5.4's exit criteria: length, frame count, and sound in sync within one frame; and the wait for
prepared sound. It also measures what KL14 of [stage 5.3](phase-5-stage-5.3-plan.md) (*I*) left open: the ends of picture and
sound, and the encoder's delay. "The file plays in a common player" stays open for 5.4.3.

## 2. Answered questions

All three were answered by the user on 2026-12-31, as recommended ([answers](phase-5-stage-5.4-questions.md)).

| # | Question | Answer | Rules |
|---|---|---|---|
| **Q5.145** | Which command runs the smoke test? | **(a)** `pnpm test:golden`, with no configuration change | CM1, CM2 |
| **Q5.146** | How far may sound and picture be apart before the test fails? | **(b)** 10 ms, stricter than the criterion's one frame | SY4 |
| **Q5.147** | May the helpers of `export.spec.ts` move to a file that both specs use? | **(a)** Yes, moved unchanged, no assertion touched | C2's files |

### Options as they were put

**Q5.145 (the command).** Q5.119 left this to 5.4: `test:golden` too, or a command of its own.
**(a)** A new file `tests/media/export-smoke.spec.ts`. The Playwright project `media` takes every spec in its folder except two,
so `pnpm test:golden` and CI run it with no change to a `package.json`, a configuration, or lint. Alone, it runs with
`pnpm --filter @moviemaker/playground exec playwright test export-smoke.spec.ts --project media`. Cost: no short name of its own.
**(b)** As (a), and a script `pnpm test:export` for that second command. Cost: one line in the root `package.json` and one in the
playground's.
**(c)** Its own configuration and script, outside the gate, as `pnpm measure:export` has. Cost: a change that breaks exports
passes the gate and CI; it also needs a configuration file, two scripts, and new entries in `eslint.config.js` and a tsconfig.
**Recommended: (a).** The test is short, and a smoke test is worth most when it always runs. (b) can be added at any time.

**Q5.146 (the limit).** The exit criterion says one frame, 33.3 ms at 30 fps. But AAC encoders delay the sound, typically by
1 024 samples, 21.3 ms at 48 kHz, which the file must correct. If that correction were lost, a limit of one frame would not
notice. In stage 5.3's session C4, clicks were heard 0.02 ms late, in memory and on this machine only.
**(a)** One frame at every mark; the measured values are only noted. Cost: misses the fault above.
**(b)** 10 ms at every mark. It is under half of that delay and well above the reading's own error, at most 3 ms (SY3). The
criterion's one frame is then met too. Cost: another system's encoder may miss 10 ms and still meet the criterion; the run then
fails, and you decide.
**(c)** Measure first, and choose the limit afterwards. Cost: a rule made after the data, as Q5.131 (b) was.
**Recommended: (b).** A miss is reported and never settled by widening the limit.

**Q5.147 (the shared helpers).** `needEncoders`, the page set-up, and the clean-up are private to `export.spec.ts`. A spec cannot
import another spec.
**(a)** They move, unchanged, to `tests/media/export-page.ts`, and `export.spec.ts` imports them. None of its cases or assertions
changes, and its 46 cases must pass as before. Cost: an accepted spec file is edited.
**(b)** The smoke spec gets its own copies, about 150 lines. Cost: the skip rule of Q5.119 exists twice and can drift.
**(c)** The smoke cases go into `export.spec.ts`. Cost: that file has some 1 600 lines already, and the smoke test cannot be run
by its file name.
**Recommended: (a).**

**Decided here, not asked,** because each follows an earlier decision or is easily changed: a missing encoder skips on Linux only
(Q5.119 (a)); the picture may end up to one frame late (Q5.116 (a)); white and black pictures are made on the page, as the memory
run's are, so no fixture module is added; small pictures, except in one case.

## 3. Rules

**Command and place.**

- **CM1** The cases are in `apps/playground/tests/media/export-smoke.spec.ts`, in the project `media`, on Google Chrome.
- **CM2** No `package.json`, lockfile, Playwright configuration, tsconfig, or `eslint.config.js` changes. Adding dependencies,
  adapter interfaces, or fixture modules is not needed either.
- **CM3** A case calls `needEncoders` first: `'P'` for a movie without sound, `'S'` for one with sound, with the settings it
  exports with. Missing encoders skip on Linux and fail elsewhere.
- **CM4** The whole file adds at most 60 s to the headless gate. (Some 600 small frames and 90 at 1080p; stage 5.3's D13 measured
  up to 9.8 and 22.9 ms a frame, and up to 9 s for a fresh Chrome's first use of its encoders.) V records the real time.

**Length and frames.** The expected numbers are written in the spec, not taken from the product's functions.

- **LN1** The plan's length (`arm`'s `duration`) is the length the case expects, exactly.
- **LN2 Frames.** The number of video packets is the smallest `n` with `round(n × 1 000 000 / 30) ≥ length`, and packet `n` is
  within 1 µs of `n / 30` s. The number of frames that Chrome **decodes** is the same.
- **LN3 End of the picture:** the number of frames divided by 30, within 1 µs. So it is 0 to one frame after the plan's end.
- **LN4 End of the sound:** from the plan's end to 1 024 samples (21 334 µs) after it, both by the track's data and by the last
  decoded sample. A movie without sound has no sound track.
- **LN5 The probe.** `media`'s `probeAsset` reads the file as a video. Its duration, which is the picture track's, is LN3's within
  1 µs.
- **LN6 Noted, not asserted:** both ends against the plan, the difference between them, and the sound's first packet time. A
  negative time is the encoder's delay that a player which ignores the file's start entry would add (KL14).

**Sound against picture.**

- **SY1 The project `'sync'`:** 12 s, 16:9, 30 fps, 360 frames. The picture is black, with a white flash of 100 ms at 0, 1, 2, …
  11 s and at 11.9 s, all hard cuts on whole frames. A 100 ms beep starts with each flash. It is longer than 10 s because the
  export mixes in steps of 10 s: the flash at 10 s sits on the seam. The last flash and beep end with the movie.
- **SY2 The beeps** are music clips cut from the middle of the 20 s tone, from `start + 1 s` on. So neither the fixture's own late
  start (451 frames, Phase 4 Q4.11) nor its end takes part.
- **SY3 The reading.** The file's sound is decoded once, from its first packet to its last, as a player does; a new decoder in the
  middle of an AAC track may give a wrong first block. A beep starts where the loudness first reaches half of that beep's own
  steady level. A flash starts at the time of the first frame that is white (every channel at least 200) after one that is black
  (at most 55); any other colour in a frame that is looked at fails. The flash at 0 has no frame before it. On computed
  signals the reading is wrong by at most 3 ms.
- **SY4 The limit.** At every mark but one, sound start minus picture start is within ±10 ms (Q5.146). Each flash starts at
  exactly its frame. All values are noted, with the largest.
- **SY5 The test tests itself.** The beep of the flash at 6 s is put 100 ms late on purpose. The reading must say 100 ms, within
  10 ms. Without this, a reading that always answered 0 would pass.
- **SY6 The end.** The last frame is white, and the last beep still has at least half its level in the last 10 ms before 12 s.

**Waiting for prepared sound.**

- **PW1** The project is `'full'`, whose movie has two sounds, on a page that has prepared nothing yet. The preparation of the
  music is held with `holdJob`. While it is held: the state is `preparing`, no worker was started, and nothing was written.
- **PW2** After `letGo`: the export ends as `done`; both `prepared-audio` jobs ended as `done`; the first `encoding` state came
  after the last `preparing` one; no diagnostic of kind `export` exists.
- **PW3** The held sound is in the file: from 0.6 to 0.95 s, where only the music plays, it is at least 20 times louder than from
  0.05 to 0.4 s, where nothing does (T124's rule).
- **PW4** The movie without sound asks for no `prepared-audio` job (in SM1).
- **PW5** A case never waits for a time; it waits for `held()`, `outcome()`, or a state.

## 4. Steps and files

One session after another, one commit each. No step runs in parallel: they share a terminal and port 4173.

| Step | Owner | Outcome | Files | Depends on | Status |
|---|---|---|---|---|---|
| **P0** | Planner | The answers and the acceptance recorded | this file, `docs/design/phase-5-stage-5.4.md`, `docs/design/phase-5-stage-5.4-questions.md`, `docs/design/phase-5-playback-and-export.md` | none | **Done (2026-12-31)**; not committed, nor are the documents of 5.4.1 ([Phase 5](phase-5-playback-and-export.md) §7) |
| **C1** | Coder | The project `'sync'` and the reading, with Node tests | **new** `apps/playground/src/media-fixtures/sync-marks.ts`, `sync-marks.test.ts`; **changed** `apps/playground/src/media-fixtures/read-movie.ts`, `apps/playground/src/media-fixtures/export-media.ts`, `apps/playground/src/export-projects.ts`, `apps/playground/src/export-projects.test.ts`, `apps/playground/src/export-hook.ts` | P0 | **Next**; not started |
| **C2** | Coder | The helpers moved; the smoke cases | **new** `apps/playground/tests/media/export-page.ts`, `export-smoke.spec.ts`; **changed** `apps/playground/tests/media/export.spec.ts` (moves and imports only) | C1 | Not started |
| **R** | Reviewer, then Coder for its findings | A review with the mutations of §5; one remediation if there are hard findings | the files of C1 and C2 only | C2 | Not started |
| **V** | Coder | The gate, whole and once, on the final commit | none | R | Not started |
| **P** | Planner | The result and the documents of §7 | §7's | V | Not started |

**What goes where in C1.**

- `sync-marks.ts`: pure functions from loudness values and frame colours to the start of each beep and flash. No Mediabunny and
  no page, so Node can test it.
- `read-movie.ts`: decodes the frames and the sound for it, and counts decoded frames and the decoded ends. These are new optional
  parts of `MovieWant` and `MovieReading`; what `export.spec.ts` and the memory run get does not change.
- `export-media.ts`: a white and a black JPEG, made on the page.
- `export-projects.ts`: the name `'sync'`, built with `core`'s commands like the others.
- `export-hook.ts`: `arm('sync')` stores the two pictures, as `arm('long')` stores its own; `read` passes the new parts through.

**Not expected to change:** anything under `packages/`; `playback-projects.ts` (its sync pattern uses drawn `fixture:` pictures,
which the export worker cannot read); the files CM2 names. A session that needs one of them stops and reports.

**If a smoke case fails because the product is wrong,** the session stops with the measured values. The fix is a decision of its
own, outside this file list. No limit is widened and no case is skipped to pass.

## 5. Tests

Each is seen to fail first. Numbers belong to this sub-stage.

**Node, C1**

- **T-S1** (`sync-marks.test.ts`) Computed beeps at known times, of several frequencies and levels, with a weak echo before the
  start as AAC gives: each start within 3 ms (SY3).
- **T-S2** The same with every beep 21.3 ms and 100 ms late: the reading says so.
- **T-S3** A missing beep, a beep at 0, and one that lasts to the end of the sound. A missing beep is told as missing, never as 0.
- **T-S4** Frame colours: a flash at its frame; one a frame late; none; a grey frame is an error.
- **T-S5** (`export-projects.test.ts`) `'sync'`: valid, 12 s, no diagnostics, thirteen flashes and beeps at the times of SY1, the
  beep of 6 s at 6.1 s, every cut on a whole frame.

**Google Chrome, C2** (`export-smoke.spec.ts`)

| Case | Project, settings | Expected | Encoders |
|---|---|---|---|
| **SM1** | `'silent'`, 1 s, small | 30 frames; no sound track; no sound job (LN1 to LN3, LN5, PW4) | H.264 |
| **SM2** | `'silent'`, 2.01 s, small | 61 frames; the picture ends at 2.0333 s (LN1 to LN3, LN5) | H.264 |
| **SM3** | `'full'`, 2.01 s, small | 61 frames; the sound ends from 2.01 s to 21 334 µs later (LN1 to LN6) | both |
| **SM4** | `'full'`, 3 s, 1080p, the preset's settings | 1920 × 1080, 90 frames (LN1 to LN6) | both |
| **SM5** | `'sync'`, 12 s, small | 360 frames; thirteen marks (LN1 to LN6, SY1 to SY6) | both |
| **SM6** | `'full'`, 3 s, small, the music's preparation held | PW1 to PW3 | both |

SM6 has a page of its own, so that nothing is prepared before it. "Small" is the hook's 320 × 180. SM4 uses the hook's `'1080p'`,
the same constant as the preset's settings; that the page's button exports with the chosen preset is T-B5's.

**Mutations for R,** each of which a test must catch, and each undone afterwards:

1. one frame too few, and one too many, in the encode loop (SM1 to SM5);
2. the sound handed to the writer 1 024 samples late (SM5);
3. the second step of the sound shifted by 20 ms (SM5: the marks from 10 s on);
4. the last 50 ms of the sound left silent (SM5, SY6);
5. the controller not waiting for the sound's preparation (SM6);
6. the reading answering 0 for every mark (T-S2, SM5 through SY5).

Mutations 1 to 5 change `packages/` for the moment only; R confirms with `git status` that none is left.

## 6. Exit criteria and the gate

- **EC1** One documented command exports the test projects and checks the files; it is part of the gate (CM1, CM2).
- **EC2** Length and frame count match the plan, for a whole and a broken number of frames, with and without sound (SM1 to SM5).
- **EC3** Sound and picture are together at every mark within the limit of Q5.146, from the first frame to the last (SM5).
- **EC4** An export waits for a sound that is still being prepared, and that sound is in the file (SM6).
- **EC5** The ends of picture and sound and the encoder's delay are measured and recorded in the *Result* (LN6), for KL14.
- **EC6** No existing assertion is changed; the 46 cases of `export.spec.ts` are the same cases (Q5.147). Only §4's files changed.
- **EC7** R has no open hard finding, and the gate has passed.
- **EC8** The documents of §7 are updated. A push happens only when the user asks for it. The user then reports CI, and which
  smoke cases it skipped.

**The gate is owned by step V and runs once,** on the final commit: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`,
`pnpm format:check`, `pnpm test`, `pnpm test:golden`, and the headed run of `AGENTS.md`. V compares with the gate of record,
10 984 unit tests in 142 files and 359 browser tests listed. The browser count grows by the six smoke cases, to 365; there is one
unit test file more. The memory run is not needed: the encode loop, the movie writer, the frame renderer, and the page's writing
do not change.

**What the other steps may run:** C1 the Node checks (typecheck, lint, format check, and the playground's Vitest project); C2
also `export-smoke.spec.ts` and `export.spec.ts`, headless, and the smoke spec once headed; R single test files. Nobody else runs
the whole browser suite.

## 7. Documents and decisions

**ADRs:** none new, none superseded. ADR-0002, ADR-0003, and ADR-0008 are kept; this checks what they promise.

After V, from what was built, the Planner updates:

- **Test instructions:** `tests-media` gets a section *Export smoke tests* (the command, the sync project, the reading, the
  limits, the skip rule, "a miss is reported, never widened"), the spec's path in `applyTo`, the new counts, and the sentence
  "which Phase 5 stage 5.4.2 adds" corrected; `tests.instructions.md` loses "Conventions for export smoke tests are added by the
  change that writes the first one", and its table names the new section.
- **`AGENTS.md`** *Definition of done*, step 4: the new spec in the `media` list; "Export smoke tests have no command yet"
  replaced by the command; the counts of the new gate of record.
- **Architecture** §14.2, *Export smoke*: today it is in Chrome in the playground; Electron comes with Phase 6.
- **Phase 5:** §3 (the two criteria met), §6, and §7; the stage file's status; the questions file; this file's *Result*.
- **Stage 5.4.3** gets the measured ends and delay. **Phase 6 stage 6.4** gets the project and the reading for the test in Electron.

The glossary needs nothing: "flash", "beep", and "mark" are words of this test only. The specification does not change.

## 8. Edge cases, traps, and known limits

**Known limits.**

- **KS1** On CI the cases with sound skip, because Chrome on Linux has no AAC encoder, so sound against picture is proved on
  Windows only. Whether SM1 and SM2 run there is not known: nobody has recorded whether CI's Chrome encodes H.264.
- **KS2** The sound measured is music. A video's own sound takes the same way through the mixer and the encoder, but is not measured
  against its picture: the fixtures' tones do not start at an exact moment.
- **KS3** Chrome decodes what Chrome encoded. Another player can differ; 5.4.3's player check looks at that.
- **KS4** 12 s do not show a drift that builds up over many minutes. The times of frames and samples are computed from their
  numbers, not added up, which Node tests cover.
- **KS5** Only 30 fps, the one preset's rate, is measured.

**Traps.**

- The picture and sound tracks may end at different times by design (LN3, LN4). Comparing them with each other instead of with the
  plan gives false failures.
- An AAC decoder can give a little sound just before a beep. A threshold near zero would find the start too early; hence half of
  the steady level.
- `letGo('job')` clears every held sound, so only one can be held in SM6. It holds the music by its fingerprint and does not assume
  which sound is prepared first.
- The hook's `seconds` for `'full'` is described as "2 or 3". C1 checks 2.01 in `export-projects.test.ts` before SM3 relies on it.
- A solid white picture is not exactly 255 after H.264; hence 200 and 55.
- Headed runs need `--workers=2`. The spec file's name goes before `--project`. A leftover `vite preview` on port 4173 fails the run.
- Known load flakes are re-run, the file alone, and both runs reported. A smoke case is not on that list: if one fails under load,
  it is reported as a finding.
- `tsc -b` can say "up to date" after a change of types only: use `--force`. New files can get CRLF: run `pnpm format`.
