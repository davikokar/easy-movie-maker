# Phase 4 — Audio

Archived — 2026-12-18

**Status:** **Complete (2026-12-18)**; archived 2026-12-18 (started 2026-12-09; stage 4.1 **Complete (2026-12-09)**: every commit of the stage, `82241af` to `bd1d9f8`, pushed with the documents, and CI's run of the pushed head `da78591` green, as the user reports; stage 4.2 **Complete (2026-12-10)**: sessions C1 to C6, `861ba66` to `371ade5`, pushed with the documents as `69b7b07`, CI's run of that head green, as the user reports, and the placements of G3 to G8 confirmed by the user; stage 4.3 **Complete (2026-12-16)**: its fifteen commits (`642c4aa` to `322b47a`: sessions C1 to C12, C7 in two commits, and `d4a5ca6` and `d0afabc`, approved by the user) pushed with the documents as `779f143` (`origin/main` = HEAD), CI's run of that head green, as the user reports (no run id given); session U and step P done; G1 closed by that run under the rule the user confirmed; G3 placed in stage 4.4's plan; R's and R2's code-quality notes placed by the user; stage 4.4 **Complete (2026-12-18)**: the stage's commits (`1ea3be9` to `561aafa`) pushed with the documents, `origin/main` = HEAD = `5abf084`, and CI's run of that head green, as the user reports (no run id given); every exit criterion holds, the sync pattern's offset with the user's waiver of the camera measurement (U2: flash and beep perceived together); D5, D6, G16, S5, and S6 answered as proposed (*History of stage 4.4:* In progress from 2026-12-16: its plan accepted, Q4.25 to Q4.34 answered by the user as recommended on 2026-12-16; sessions C1 and C2 committed locally (`1ea3be9`, `5605254`; their record `7ab33dc`), not pushed; session U1 done by the user and step P1 done on 2026-12-17 (no MS3 stop; CK3 confirmed: `contextTime` includes the output latency; CT6's fallback case amended, G9; their record `cbe6525`); on 2026-12-17 the user confirmed D1, D2, and G1 to G9's placements as proposed and reported a clean tone in U1; session C3 committed locally (`cf4a836`, 2026-12-17, the clock; not pushed; its readings of CK and FB written into *Plan* *D*); session C4 committed locally (`96082f0`, 2026-12-17, *Play in sync*: the sync driver and the `syncPlay` hook; not pushed; LF2, SP3, and CT6 amended from it); their record `cc219ff`; on 2026-12-17 the user confirmed D3, G10, G11, D4, and G12 to G15 as proposed and chose option (A) for C5's seek case (CK4, FB1, and CT6 amended "C5, 2026-12-17"; one assertion weakened); session C5 part A committed locally (`220e0ec`, 2026-12-17: the specs, CT6 and CT7; not pushed; two more spec defects fixed, one of which weakens the resume hold's judgment as option (A) did the seek's, **D5, for the user to ratify**, and **G16**, the host's 1 s resume wait against Chrome's 0.86 to 1.8 s, for the user to place); C5 part B's first gate, over `220e0ec`, stopped on a driver ordering failure (one posted time not later than the one before), fixed in `ae37a46` (2026-12-17, C4's driver: a tick whose time is before its latest post holds; **D6, for the user to accept**); the gate of record over `ae37a46` passed (C5 part B, the Coder's, 2026-12-17: 9 274 unit tests; 287 passed and 2 skipped in three headless runs and one headed), review R done in a fresh clone of `ae37a46` (57 mutations: 52 killed, 1 equivalent, 4 test gaps), and its remediation `561aafa` (tests and comments only; 9 278 unit tests) committed locally, not pushed; U2 (the user's hand run) and step P done on 2026-12-18). *(Stage 4.3's history: §2, §6, and its *Result*.)*) · Part of the walking skeleton · [Roadmap](roadmap.md)

No longer maintained. Archived on 2026-12-18, when the user placed the five hand checks that
stage 4.4's step P had proposed (§7, *Placed*): every question in §5 is resolved, and each item
carried past the phase is recorded in the stage that closes it, or is a known limit or a "next
change" item listed in §7, *Carried*. The live handoff is now
[Phase 5](phase-5-playback-and-export.md) §7. Later work on `audio` and on `media`'s prepared
audio is planned in the phase that needs it.

## 1. Goal and scope

Build `packages/audio`: audio preparation, the shared mixer, the `AudioWorklet` host for preview,
and the preview clock ([ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md)).

**In scope:** one music track, and embedded video audio at speed 1 (Phase 1 Q1.3, accepted
2026-11-27). Gain
envelopes for fades, volume, and the transition crossfade. (*2026-11-30, Phase 1 Q1.14:* the edit
plan holds an audio segment for embedded audio at any speed; this phase prepares speed 1 only and
plays silence for a segment it cannot prepare yet.)

**Out of scope:** speed changes, pitch modes and time-stretch, narration, ducking, and waveforms
(Phase 8).

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 4.1 | Audio preparation | **Complete (2026-12-09)** (*Result*, *Closing*): the user pushed the stage's commits (`82241af` to `bd1d9f8`, with the documents in `5860d30` and `da78591`) and reported CI's run of the pushed head `da78591` green on 2026-12-09 (no run id given); every exit criterion of the stage and of *O* checked on disk at `da78591` by the Planner. *(History, step P2 and the confirmations:)* **Implemented (2026-12-09), awaiting the user** (*Result*, *Session C8, review R2, and step P2*): session C8 (Q4.13 (A), G7) committed locally as `ce1c3d3` and its remediation `bd1d9f8`, not pushed; the Coder's gate on `bd1d9f8` passed (8 387 unit tests; 261 browser tests, 259 passed and 2 skipped, headless and headed), the Reviewer's R2 in a fresh clone of `ce1c3d3` found no hard violation (18 mutations, the two survivors killed by `bd1d9f8`, one equivalent), and step P2 checked the exit criteria on disk. G1 and G7 closed by C8, G2 by Q4.14 (a). *2026-12-09, later:* the user confirmed the placements of G3 to G6 and G8 to G10 and deviations D1 to D7 as proposed. Awaiting only: the push of `ce1c3d3` and `bd1d9f8`, and CI's run of that head green on Linux Chrome, as the user reports; Complete on those. *(History, Q4.13's answer:)* **Implemented (2026-12-09), awaiting session C8**: sessions C1 to C7 (`82241af` to `e4694ca`) and step P's documents pushed in the user's commit `5860d30` (2026-12-09), whose CI run is not yet reported. The user answered **Q4.13 (A)** (the job honours every decoded chunk's timestamp, with G7, in a session C8) and **Q4.14 (a)** (the wider lock rule ratified, PC3 amended, no code change) on 2026-12-09. Next: C8 (code, tests, the stray `audio-measure.ts.new` removed, the gate), then the Reviewer's R2, then the Planner's P2; Complete when every criterion holds on disk and CI's run of the head carrying C8 is green, as the user reports. Also awaiting: the user's confirmation of the placements of gaps G1 to G10 and of deviations D1 to D7 (recommended: confirm all as proposed). *(History, step P:)* **Implemented (2026-12-09), awaiting the user** (step P; *Result*, *Implemented*): sessions C1 to C7 committed locally, `82241af` to `e4694ca`, not pushed; the gate passed for the Coder and in the Reviewer's fresh clone of `e4694ca`; every exit criterion holds on disk except the last of *O*, CI's run of the pushed head, which needs the push. Also awaiting: **Q4.13** (chunk timestamp gaps and overlaps), **Q4.14** (a failed lock request read unlocked), and the user's confirmation of the placements of gaps G1 to G10 and of deviations D1 to D7. *(History:)* **In progress (2026-12-09):** file-level plan below (*Plan*: SM, AT, CH, RS, PF, CP, PC, AJ, RD, WP, T, LN; sessions C1 to C7, R, P), accepted as written (Q4.10). Every session unblocked: CI's run of `86c8980` is green on Linux Chrome (Phase 3 G47, G66 closed; the user's report, 2026-12-09). *(2026-12-09, later:)* C1 committed (`82241af`), its AT0 numbers in *Result*: **AT2 does not hold** (onset 9.4 and 10.2 ms, not within 1 ms), so **C5 waits for Q4.11**. C2 stopped before writing: RS5's targets are out of reach with 64 taps at 88 200 Hz and above, so **C2 waits for Q4.12** (and C4 after it). *(2026-12-09, later still:)* the user answered **Q4.11 (A)** and **Q4.12 (i)**, both as recommended; *Plan* AT1, AT2, RS5, RS8, AJ5, and T1 (with T4, T8, and *O*) amended, so no session waits for a question. C3 under way; next C2, then C4, C5, C6, C7 |
| 4.2 | Shared mixer | **Complete (2026-12-10)** (*Result*, *Closing*): the user pushed the six sessions (`861ba66`, `a76abca`, `9e9ddd6`, `5934aa5`, `2823fc8`, `371ade5`) with the documents as `69b7b07` (`origin/main` = HEAD) and reported CI's run of that head green on 2026-12-10 (no run id given); the user's "ok" to the Orchestrator's recommendation confirmed the placements of G3 to G8 as proposed (*Plan*, *K*); every exit criterion checked on disk at `69b7b07` by the Planner, three of them shown only as far as this stage can, as *Result* records. *(History, step P:)* **Implemented (2026-12-10), not Complete** (*Result*): sessions C1 to C6 committed locally (`861ba66`, `a76abca`, `9e9ddd6`, `5934aa5`, `2823fc8`, `371ade5`), not pushed; the Coder's gate on `2823fc8` (109 files, 8 667 unit tests; 259 browser tests passed and 2 skipped) and on `371ade5`, the Reviewer's R in a fresh clone of `2823fc8` (56 mutations, one equivalent survivor) and R2 in a fresh clone of `371ade5` (no finding); every exit criterion checked on disk by the Planner, three of them shown only as far as this stage can (*Result*). G1 and G2 closed by C6. It then awaited the user's confirmation of the placements of G3 to G8 (*Plan*, *K*), the push of the six commits with the documents, and CI's run of that head green, as the user reports; all three came on 2026-12-10 (above). *(History:)* **In progress (2026-12-10)**: the user answered Q4.15 to Q4.19 on 2026-12-10, all as recommended, so stage 4.2 *Plan* is accepted as written (Q4.15) and amended where it conditioned on the answers; sessions C1 to C5, R, and P as its *Sessions* table orders them, none started, none waiting for a question; session C2 runs (Q4.19 (a)). *(History:)* **Planned (2026-12-09)**: file-level plan in stage 4.2 *Plan* (sessions C1 to C5, R, P); C1 needed no answer; C2 to C5 waited for Q4.15 to Q4.19. |
| 4.3 | Preview host | **Complete (2026-12-16)** (*Result*, *Closing*): the user pushed the stage's fifteen commits (`642c4aa` to `322b47a`: sessions C1 to C12, C7 in two commits, and `d4a5ca6` and `d0afabc`, approved by the user) with step P's documents as `779f143` (`origin/main` = HEAD) and reported CI's run of that head green on 2026-12-16 (no run id given); `779f143` changes documents and instruction files only, so CI ran the code of C12's gate; **G1 closed** by that run under the rule the user confirmed ("closed on CI's green run of the pushed head, provided no full run has missed a frame"); **G3** placed in stage 4.4's plan; R's and R2's code-quality notes placed by the user (the multi-line comments a clean-up in the next change touching each file; `createHostWithNode`'s swap and the spec's 128-frame quanta known limits); every exit criterion of the stage and of *M* holds on disk at `779f143`, the listening one as far as this stage can (the port transport not heard). *(History, step P:)* **Implemented (2026-12-16), not Complete** (*Result*, *Session U*, *Step P*): **session U done** on 2026-12-16 (the user listened by hand in Google Chrome 158.0.8127.109 on the laptop's speakers, the dev server, the shared transport: the 20 s tone continuous and faded in and out, no click, gap, or crackle reported; dragging *Time* did not affect the sound; the seeks to 12 s and to 0 resumed cleanly after a short silence; the port transport and the crossfade not tried by hand; no console error reported); **step P done** the same day: every exit criterion of the stage and of *M* checked on disk at `322b47a`, the listening criterion shown by U on the shared transport and by the automated checks on both, the CI criterion pending. The user confirmed **G1's closing rule** and **G3's placement**. It then awaited the push and CI's run of the pushed head, both done on 2026-12-16 (above). *(History, C12:)* **In progress (2026-12-14, resumed after an interruption)**: *2026-12-15, latest:* **sessions C10, C11, and C12 committed** locally, tests only (`790cbee`: tests for N5 and N11, N18 judged equivalent, the quanta comparison bracketed; `c7e1b91`: the comparison over bracketed increments; `322b47a`: the tap's windows placed at a whole-quanta gap), not pushed; HEAD `322b47a`, fourteen commits on `69b7b07`. **G2 resolved** (C10, C11). **G3** found by C12: Chrome's context clock sometimes jumps 4 or 8 render quanta right after a context's first quantum, so the processor's anchor (PR6) lags the context time by whole quanta from then on; the test allows for it; the anchor finding goes to stage 4.4's plan, for the user's confirmation. The Coder's gate on `322b47a` passed (113 files, 9 096 unit tests; three full headless runs and one headed, each 270 passed and 2 skipped). Next: **session U**, then step P, then the push (the user's). *2026-12-15, C9 and R2:* **C9 committed** locally as `a23906a` (the feeder primes the whole read-ahead; four files of `audio`), not pushed; the Coder's gate on it passed (113 files, 9 094 unit tests; three full headless runs and one headed, each 270 passed and 2 skipped). **Review R2 done** in a fresh clone of `a23906a`: the gate again, two full headless runs passing; under 12 CPU burners the shared tone passed (G1's symptom absent) but the port tone failed the quanta comparison (30 quanta apart against a tolerance of 2, `framesMissing` 0), a measurement racy by construction (**G2**); 26 mutations, 19 killed, 2 timed out, 5 survived (N2 and N25 equivalent; **N5, N11, N18** test gaps); F6 equivalent, accepted; 15 attacks passed. The user approved **session C10** (tests only: N5, N11, and N18 killed; the quanta comparison bracketed, the tolerance kept at 2), since committed (above). *(Earlier:)* sessions C1 to C8 committed locally on 2026-12-11 (`642c4aa`, `3982125`, `1a5f93a`, `c2a5049`, `af4e96e`, `3b84cfd`, `d4a5ca6`, `d0afabc`, `18ffa49`, `5a4f228`, `588a3e0`), not pushed; `d4a5ca6` (the capabilities spec expecting the isolated playground) and `d0afabc` (stage 4.2 G8's timeouts) approved by the user. *2026-12-15, later:* **review R done** in a fresh clone of `588a3e0`: no hard violation; 51 mutations, 49 killed, P3 and F6 surviving; three test files importing root exports from their modules; **G1 recurred** in its full headless run (16 384 frames missing on the shared transport, the nine tests passing on a re-run). **G1 reopened** by the user, who approved **session C9** ("C9 full": the feeder's priming raised from 9 600 frames to the whole read-ahead, SK3 and SK4 amended; the refill's wake stated in FW2, no protocol change; tests for P3 and F6; the test imports). Next: C9 (owns the gate), R2, U, P; the push is the user's. *(History, 2026-12-15:)* **G1 resolved by the user's choice (c)**: a known limit of a loaded machine, the test's thresholds kept, no code change, after an investigation in which 115 valid runs under load missed no frame (*Result*). *(History, 2026-12-14:)* The Coder's gate on `588a3e0` failed the shared transport's 15 s tone once under load (33 216 frames missing), passing on a re-run; three full headless runs on 2026-12-14 passed (9 084 unit tests; 270 browser tests passed and 2 skipped). **Open: G1** (*Result*), the user's decision; review R, session U, and step P not done. *(History:)* **In progress (2026-12-11)**: the user answered Q4.20 to Q4.24 on 2026-12-11, all as recommended, so stage 4.3 *Plan* is accepted as written (Q4.20 (a)) and amended where it conditioned on the answers (Q4.21 (a), Q4.22 (a), Q4.23 (A), Q4.24 (a)); sessions C1 to C8, R, U, and P as its *Sessions* table (*K*) orders them, none started, none waiting for a question. The configuration files the answers approve are edited by session C6 alone: the playground's `vite.config.ts` (the two headers), `package.json` and `tsconfig.json` (declaring `audio`), and `pnpm-lock.yaml` (the workspace link only); any other configuration change stops for the user. *(History:)* **Planned (2026-12-10)**: file-level plan in stage 4.3 *Plan* (sessions C1 to C8, R, U, P); C1 needed no answer; C2 to C5 waited for Q4.20, C6 for Q4.20 to Q4.22, C7 for Q4.23, C8 for all of them and Q4.24. |
| 4.4 | Preview clock | **Complete (2026-12-18)** (*Result*, *Closing*): the user reported on 2026-12-18 every commit pushed (`origin/main` = HEAD = `5abf084`, checked by the Planner) and CI's run of the pushed head green (no run id given); `5abf084` and `bbf8665` change only documents after `561aafa`, so CI ran the code of `561aafa`; *K*'s CI clause met on that report; every other criterion as at step P (no code changed since). *(History, step P:)* **Implemented, not Complete (2026-12-18)** (*Result*, *Session U2*, *Step P*): every exit criterion holds on disk at `bbf8665` (the code at `561aafa`); the sync pattern's offset recorded in §6 with the user's **waiver of the camera measurement** (U2: flash and beep perceived together on the laptop's speakers; the page's own flash-to-beep account 7.8 to 11.0 ms at the mean; U1's 58 ms of latency inside `contextTime`); D5, D6, G16, S5, S6, and the remediation's one headless run answered by the user as proposed. Awaiting the user: the push of the stage's commits (`1ea3be9` to `561aafa`, with the documents) and CI's green run of the pushed head; Complete on those. *(History, the gate of record and R:)* **In progress (2026-12-16): C1 to C5, the C4 fix, and R's remediation committed locally (`1ea3be9`, `5605254`, `cf4a836`, `96082f0`, `220e0ec`, `ae37a46`, `561aafa`; records `7ab33dc`, `cbe6525`, `cc219ff`), not pushed; U1 and P1 done; the gate of record over `ae37a46` passed (C5 part B, the Coder's, 2026-12-17) and review R done (a fresh clone of `ae37a46`; remediation round 1 `561aafa`, tests and comments only, the Coder's); next U2 (the user's hand run, *Session U2's procedure*, to be run now), then P (the Planner), then the push and CI (the user's)** (*Result*). Awaiting the user, none blocking U2: **D5** (ratify the resume hold's judgment), **D6** (accept the C4 fix), **G16** (place the host's 1 s resume wait; proposed: a known limit in *M* and a [Phase 5](phase-5-playback-and-export.md) stage 5.2 criterion), **S5 and S6** (R's judgement items; proposed: known limits, titles unchanged), and whether the remediation's single headless browser run suffices for its comment-only spec edits (proposed: yes). *(History, the first gate's record:)* **In progress (2026-12-16): C1 to C4, C5 part A, and the C4 fix committed locally (`1ea3be9`, `5605254`, `cf4a836`, `96082f0`, `220e0ec`, `ae37a46`; records `7ab33dc`, `cbe6525`, `cc219ff`), not pushed; U1 and P1 done; option (A) for the seek case (2026-12-17); C5 part B's first gate over `220e0ec` stopped on 2026-12-17 (one posted time not later than the one before, the shared sync pattern), the driver fixed in `ae37a46`; C5 part B (the gate, the Coder's) re-running from the start over `ae37a46`, then R, U2, P** (*Result*). Awaiting the user, none blocking part B (a refusal of D5 or D6 sends the change back and the gate is run again): **D5**, the resume hold's judgment weakened in part A as option (A) weakened the seek's (CT6 amended "C5, 2026-12-17"), to ratify; **D6**, the C4 fix, a driver change after C5's specs that no row of *I* foresaw (no public name), to accept; **G16**, the host's 1 s wait for `resume()` against Chrome's 0.86 to 1.8 s, to place (proposed: a known limit in *M* and a criterion of [Phase 5](phase-5-playback-and-export.md) stage 5.2). *(History, C5 part A's record:)* **In progress (2026-12-16): C1 to C4 and C5 part A committed locally (`1ea3be9`, `5605254`, `cf4a836`, `96082f0`, `220e0ec`; records `7ab33dc`, `cbe6525`, `cc219ff`), not pushed; U1 and P1 done; option (A) for the seek case (2026-12-17); C5 part B (the gate, the Coder's) running since 2026-12-17, then R, U2, P** (*Result*). Awaiting the user, neither blocking part B (a refusal of D5 sends the spec back to part A and the gate is run again): **D5**, the resume hold's judgment weakened in part A as option (A) weakened the seek's (CT6 amended "C5, 2026-12-17"), to ratify; **G16**, the host's 1 s wait for `resume()` against Chrome's 0.86 to 1.8 s, to place. *(History, C5 part A's diagnosis:)* **In progress (2026-12-16): C1 to C4 committed locally (`1ea3be9`, `5605254`, `cf4a836`, `96082f0`; records `7ab33dc`, `cbe6525`, `cc219ff`), not pushed; U1 and P1 done; every recorded item confirmed by the user (D1, D2, G1 to G9; and on 2026-12-17 D3, G10, G11, D4, G12 to G15, as proposed); option (A) chosen by the user for C5's seek case (2026-12-17: CK4, FB1, and CT6 amended "C5, 2026-12-17"; one assertion weakened to a window bounded by the lead); C5 part A (the specs: CT6, CT7) in progress, then part B (the gate), R, U2, P** (*Result*). *(History, C4's record:)* **In progress (2026-12-16): C1 and C2 committed locally (`1ea3be9`, `5605254`; their record `7ab33dc`), not pushed; U1 done by the user (2026-12-17: the probe on the laptop's speakers, both transports; a clean tone heard) and P1 done (2026-12-17; their record `cbe6525`): no MS3 stop, CK3 confirmed (`contextTime` includes the output latency, so Q4.28 (a) stands), CT6's fallback case amended (G9, for C5); D1, D2, and G1 to G9's placements confirmed by the user as proposed (2026-12-17); C3 committed locally (`cf4a836`, 2026-12-17: the clock, `createPreviewClock` and `mixFrameAt`; the Coder's `--project audio` 840 tests, `pnpm test` 9 226 in 114 files), not pushed; C4 committed locally (`96082f0`, 2026-12-17: the sync driver, the `syncPlay` hook, *Play in sync*, the drawn `white` and `black` pictures, the render delay; the Coder's `--project playground` 12 files, 171 tests, and the headless smoke 21 of 21 three times; *Play in sync* run headless and headed, no late frame, flash offsets 8 to 14 ms at the mean), not pushed; next C5 (the gate), then R, U2, P** (*Result*); D3, G10, and G11 (C3's) and D4 and G12 to G15 (C4's) await the user's confirmation, none blocking C5; LF2 and SP3 amended to what C4 built and CT6 amended for C5 (the rate window from 2 s after the first `'running'` read, the tolerance unchanged), for the user to see. *(History, C3's record: C4 in progress; D3, G10, and G11 awaiting the user.)* *(History, the confirmations: C3 in progress, nothing awaiting the user.)* *(History, U1 and P1: next C3; D1, D2, and G1 to G9's placements then awaited the user.)* *(History, C1 and C2:)* C1, the clock probe and its spec (the Coder's runs: 5 passed headless and headed; the muted values recorded); C2, the anchors and jump detection (G3; `--project audio` 748 tests), with deviation D1 (`index.test.ts`'s two key-list literals, the Orchestrator's decision) for the user to accept; gaps G1 to G9 with proposed placements, and MS3 judged on the medians (a plan amendment for the user to see). No gate run (C5 owns it). *(History:)* **Accepted (2026-12-16); In progress, C1 and C2 next**: the user answered Q4.25 to Q4.34 on 2026-12-16, all as recommended (Q4.25 (a), Q4.26 (a), Q4.27 (A), Q4.28 (a), Q4.29 (a), Q4.30 (a), Q4.31 (A), Q4.32 (a), Q4.33 (a), Q4.34 (a)), so stage 4.4 *Plan* is accepted as written and amended where it conditioned on the answers; Q4.28 (a) stands with MS3's stop (if U1 shows `contextTime` leaving out the latency, the question returns); no ADR (Q4.26, Q4.28, Q4.34). No session started; next C1, then C2, each its own local commit, then U1 by the user. *(History:)* **Planned (2026-12-16)**, awaiting the user's answers to Q4.25 to Q4.34 (*Plan*; §5): the preview clock in `audio` over `getOutputTimestamp()` and the processor's anchors, re-taken at every context clock jump (G3; PR6 amended as AN1), holding for the audio and falling back to the system clock after 2 s; the playground draws at the clock with one render in flight and a sync test pattern built on the page; sessions C1, U1, P1, C2 to C5, R, U2, and P (C5 owns the gate); no session started, none before the answers. |

## 3. Stages

### 4.1 Audio preparation

- **Outcome:** a job that decodes an audio source (Mediabunny and `AudioDecoder`), converts it to
  48 kHz stereo, and stores it in the cache by fingerprint, range, speed, and pitch mode. The cache
  can be read by range (architecture §10.2, §12).
- **Owner:** Coder.
- **Depends on:** Phase 3 stages 3.2 and 3.5.
- **Exit criteria:**
  - Mono, 44.1 kHz, and 48 kHz fixtures produce 48 kHz stereo with the expected sample count for
    their duration.
  - Reading any range returns the same samples as reading the whole file.
  - Video files without audio produce no job and no error.
  - *Added 2026-12-07 (Phase 3 stage 3.2 G18, Q3.19):* AAC pads to whole frames and adds
    priming, so a probed duration is not the duration encoded (Phase 3's fixtures are checked
    within 100 ms). The plan of this stage decides how priming and padding are trimmed, and the
    prepared PCM of Phase 3's AAC fixtures has the sample count of the duration each was made
    with (its `made` record), within the bound that plan states.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) G47 and G66, carried when Phase 3
    was archived):* the commits up to `6f88f6e` were pushed on 2026-12-09, and CI's run of that
    head is the first of Phase 3's `capabilities.spec.ts` and `jobs.spec.ts` on Linux Chrome. The
    user reports its result from the repository's *Actions* page, and the Planner records it in
    §6 before this stage's plan is accepted, since this stage builds on the job worker; a
    failure stops for the user, and no assertion is loosened.
    *(2026-12-09, the user's report:)* CI's run of `6f88f6e` failed two tests of `jobs.spec.ts`
    on Linux Chrome: the `video-rotated-90` thumbnail case, quadrant 2 at 251.9, 253.1, 16.1
    against the quadrant tolerance 16, and the counters test as a consequence (a failed test
    restarts the worker, which resets the module's counters). Cause: CI's Linux Chrome decodes
    H.264 in software, whose YUV to RGB conversion moves one channel by 10 to 16 over a whole
    saturated quadrant (hardware decode on Windows stays within about 4.1; photos, within 12.8,
    are unaffected). Fixed in `86c8980`, `jobs.spec.ts` only, recorded by the user as the fix:
    `QUADRANT_TOLERANCE` split into `PHOTO_QUADRANT_TOLERANCE = 16` and
    `VIDEO_QUADRANT_TOLERANCE = 24` (measured maximum 16.1, reproduced on Windows with
    `--disable-gpu --disable-accelerated-video-decode`); the ring and golden-frame tolerances
    unchanged. The Coder's gate on Windows passed (7 896 unit tests; 243 passed and 2 skipped of
    245 browser tests), and the mutations (counter-clockwise, rotation 0 and 180, mirrored) still
    fail on the software path. `7093e6b` and `86c8980` were pushed on 2026-12-09. G47 and G66
    stayed open until the user reported CI's run of that head, or a later one, green.
    *(2026-12-09, the user's report:)* CI's run of `86c8980` is green on Linux Chrome. **G47 and
    G66 are closed**, and this criterion holds (§6). At risk over
    software decode, not changed: `decode.spec.ts`'s video quadrant tolerance 20 (software about
    15 before JPEG) and `playback.spec.ts`'s 22; a failure there is reported, as this one was.
    The comment above `VIDEO_QUADRANT_TOLERANCE` in `decode.spec.ts` still gives the Windows
    figure ("a pure primary in a quadrant within 12"): a one-line follow-up in session C7.
  - *Noted 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G37):*
    `probeMediaCapabilities` keeps its answers keyed by the identity of the checks and ignores
    the timeout; if this stage asks with audio checks or a timeout of its own, its plan revisits
    that. *(2026-12-09, the plan:* it does not; the job asks Mediabunny's `canDecode` of the
    track it decodes, and G37 stays a known limit.)*
  - *Added 2026-12-09 with the plan below:* the criteria of *O. Exit criteria added by the plan*.

#### Plan (2026-12-09): accepted as written (Q4.10, 2026-12-09); every session unblocked (CI green on `86c8980`, G47 and G66 closed); AT1, AT2, RS5, RS8, AJ5, T1, T4, T8, and *O* amended for Q4.11 (A) and Q4.12 (i) (2026-12-09); AJ5, PC3, and *P* annotated at step P from the Reviewer's findings (2026-12-09); AT1, AJ5, PC3, T4, *M* (sessions C8, R2, P2), *N*, *O*, and *P* amended for Q4.13 (A) and Q4.14 (a) (2026-12-09); AT1's rounding and tolerance sentences and T4 corrected to what C8 built, and *P*'s timestamp-precision limit replaced, at step P2 from the Reviewer's R2 (2026-12-09)

Drafted by the Planner on 2026-12-09 from architecture §3, §4, §7 (*Audio segments*), §9,
§10, §12, §13.1 (*Writers*, *AppPaths*, the browser's staged-file locks), §13.5; ADR-0006,
ADR-0008; the answers Q4.1 to Q4.3 and Q4.6 to Q4.9; Phase 3 stage 3.5's *B*, CA, JS, WP, and
SW rules as built; `media`'s `mediabunny-input.ts` (the only file that imports Mediabunny,
review convention MB1), `video-frames.ts`, `jobs/cache.ts`, `jobs/host.ts`, `jobs/protocol.ts`,
and `index.ts`; the fixtures `audio-aac` (`made`: AAC, mono, 44.1 kHz, 1 s) and
`video-h264-aac` (`made`: AAC, stereo, 48 kHz, 1.9 s requested; the generator's tone is 440 Hz
on the first channel and 880 Hz on the second, amplitude 0.25, from sample 0); `app-state`'s
manifest, which already declares `audio` and `media`. Checked on 2026-12-09 against the
mediabunny.dev guide, *Media sinks*: `AudioSampleSink(track)` decodes internally; `samples()`
iterates in presentation order and `return()` frees the decoder; an `AudioSample` copies out
with `allocationSize` and `copyTo({ format: 'f32' | 'f32-planar', planeIndex })` and is closed by
its user. Not documented there: how AAC priming and edit lists reach the samples' timestamps
(Phase 3 G18), which C1 measures. Rule tags (SM, AT, CH, RS, PF, CP, PC, AJ, RD, WP, T, LN) are
for this plan and its tests' titles; new code comments carry none.

##### A. Summary

`media` gains a third built-in job kind, `prepared-audio`, which decodes an asset's primary
audio track through Mediabunny's `AudioSampleSink`, keeps the decoded frames from timestamp 0 to
the probed duration (AT1, Q4.11), makes stereo, resamples to 48 kHz with an in-house windowed-sinc resampler, and writes
one prepared file per fingerprint covering the whole track at speed 1 (Q4.8) into
`AppPaths.store('cache')` under `pcm1-` (Q4.7), in the `pcm1` format: a 32-byte little-endian
header and interleaved 32-bit floats (Q4.3). `media` also implements the prepared-audio reader
that `audio` declares (Q4.5, Q4.6); `app-state` checks the two shapes agree without either
package importing the other. The `cache` store is partitioned: the thumbnail cache counts and
evicts only `thumb1-` files, the prepared-audio cache only `pcm1-` files, with a budget of its own
(2 GiB, provisional), and never deletes a file a reader holds (a Web Lock, as stage 3.5's staged
files). No dependency, schema change, adapter interface member, entry point, lint table, or
Playwright configuration change (*L*). The public additions are *B*, for the user's acceptance
(Q4.10; *2026-12-09:* accepted as written).

##### B. Public interface (accepted with Q4.10, 2026-12-09)

```ts
// ===== @moviemaker/audio root, stage 4.1 (C3) =====
import type { Fingerprint } from '@moviemaker/core';

/** The mix's rate and channels; prepared audio is already in them (architecture §10.4). */
export const MIX_SAMPLE_RATE = 48_000;
export const MIX_CHANNELS = 2;

export type PreparedAudioFailureCode = 'not-prepared' | 'invalid' | 'aborted' | 'io-error';
export interface PreparedAudioFailure {
  readonly code: PreparedAudioFailureCode;
  readonly message: string;            // for logs, never UI text
}
export type PreparedAudioResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: PreparedAudioFailure };

/** One asset's whole audio track at speed 1, 48 kHz stereo; frame n is source time n / 48 000 s. */
export interface PreparedAudio {
  readonly sampleRate: typeof MIX_SAMPLE_RATE;
  readonly channels: typeof MIX_CHANNELS;
  readonly frames: number;
  /** Fills `into` (left, right, left, …) from frame `start`; frames at or past `frames` are 0.
   *  Resolves how many frames came from the file. `into.length` is even. */
  read(start: number, into: Float32Array,
       options?: { readonly signal?: AbortSignal }): Promise<PreparedAudioResult<number>>;
  /** Idempotent; a read after it throws. */
  close(): void;
}
/** Declared here, implemented by `media`, connected by the app (architecture §3). */
export interface PreparedAudioSource {
  /** `not-prepared` when no prepared file exists: the app submits the preparation job. */
  open(fingerprint: Fingerprint,
       options?: { readonly signal?: AbortSignal }): Promise<PreparedAudioResult<PreparedAudio>>;
}

// ===== @moviemaker/media root, stage 4.1 additions (C6) =====
// JobInputs gains:
  readonly 'prepared-audio': { readonly location: string; readonly fingerprint: Fingerprint };
// JobOutputs gains:
  readonly 'prepared-audio':
    | { readonly audio: 'prepared'; readonly location: string;
        readonly frames: number; readonly cached: boolean }
    | { readonly audio: 'none' };             // no audio track: nothing stored, no failure
// MediaJobWorkerOptions gains:
  readonly preparedAudioBudgetBytes?: number; // a positive safe integer; default 2 GiB
// MEDIA_JOB_DEFAULTS gains:
  preparedAudioBudgetBytes: 2_147_483_648, preparedAudioTimeoutMs: 600_000,
// New, structurally audio's types under media's own names (as MediaFrameSource is the engine's):
export type MediaPreparedAudioFailureCode = 'not-prepared' | 'invalid' | 'aborted' | 'io-error';
export interface MediaPreparedAudioFailure { /* as PreparedAudioFailure */ }
export type MediaPreparedAudioResult<T> = /* as PreparedAudioResult<T> */;
export interface MediaPreparedAudio { /* the members of PreparedAudio, sampleRate 48 000, channels 2 */ }
export interface MediaPreparedAudioSource {
  open(fingerprint: Fingerprint, options?: { readonly signal?: AbortSignal }):
    Promise<MediaPreparedAudioResult<MediaPreparedAudio>>;
}
export interface PreparedAudioSourceOptions {
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
}
export function createPreparedAudioSource(options: PreparedAudioSourceOptions): MediaPreparedAudioSource;
```

`JobFailureCode`, `JobKind`'s other members, the client, and every other export are unchanged.
The lock manager and the decoding seam are injected only through internal factories
(`createPreparedAudioSourceWith`, the job's dependencies), as `createFrameSourceWith` is, so the
public shape names no Web Locks type.

##### C. The decoding seam and the measurement (SM, AT0)

- **SM1** `src/mediabunny-input.ts` gains `openAudioSamples(reader, signal)`, over the primary
  audio track: whether there is one, its codec's `canDecode()`, its `computeDuration()` in
  microseconds, and an iterator of decoded chunks, each `{ timestamp: Micros, sampleRate,
  channels, frames, planes }`, with at most the first two channels copied out as
  `Float32Array`s (`copyTo` with `f32-planar`) and the `AudioSample` closed in the seam. Its
  types live in a new `src/audio-samples.ts`, as `video-frames.ts`'s do. It stays the only file
  that imports Mediabunny.
- **SM2** Closing the iterator returns Mediabunny's iterator (freeing its `AudioDecoder`) and
  disposes the input; an abort of the signal does the same.
- **AT0** Session C1 measures in Chrome, for `audio-aac` and `video-h264-aac`, through
  `AudioSampleSink` directly (the playground's `src/media-fixtures/`, beside the rotation check,
  so `media` is unchanged in C1): the first sample's timestamp `t0`, each chunk's rate, channel
  count, and frames, the total decoded frames, the track's `computeDuration()` `D`, and the
  onset, the first frame whose absolute value reaches 0.01 (the tone starts at sample 0). The
  Planner records the numbers in this stage's *Result* before session C5.

##### D. Trimming (AT)

- **AT1** The job keeps the decoded frames whose time lies in `[max(t0, 0), D)` in source time,
  `D` being `computeDuration()`, the last sample's end timestamp (Q4.11 (A)): when `t0` < 0 (a
  declared priming), the first `round(−t0 × rate / 10^6)` decoded frames are dropped. The
  prepared track covers `[0, D)`: `K = round(D × rate / 10^6)` input frames, half up in
  integers, frame 0 at source time 0; when `t0` > 0, the first `round(t0 × rate / 10^6)` of them
  are zeros. Decoded frames beyond `K` (padding) are dropped; a shortfall of at most 4 096 input
  frames (one packet of AAC, HE-AAC, MP3, Opus, or FLAC) is filled with zeros; a larger shortfall
  fails the job `source-unavailable`. *(Amended 2026-12-09 for Q4.11 (A); it read: the window
  `[t0, t0 + D)`, `K` frames from the first decoded frame.)*

  *(Amended 2026-12-09 for Q4.13 (A), with G7; session C8.)* **Every chunk at its timestamp.**
  A chunk's start position `s`, in input frames from source time 0, is the magnitude
  `|timestamp| × rate / 10^6` rounded half up in integers, with the timestamp's sign applied:
  half a frame rounds away from zero, up after time 0 and down before it, as the first chunk's
  clauses above round (−5 000 µs at 44 100 Hz is −220.5 frames, so `s` = −221 and 221 frames
  are dropped; +5 000 µs gives 221 leading zeros). *(Corrected at step P2, 2026-12-09, to the
  rule as built and pinned; it read "half up in integers for either sign", which would give
  −220.)* The first chunk is placed exactly as above (its
  `s` gives the frames dropped before 0 or the leading zeros, with no tolerance). Every later
  chunk is compared with `e`, the position just after the previous chunk's frames as placed
  (whether kept, dropped before 0, or dropped at or past `K`): a chunk that starts more than one
  frame after the frames fed so far (`s − e > 1`) is preceded by `s − e` zeros; one that starts
  more than one frame before them (`e − s > 1`) has its overlapping frames dropped, its first
  `e − s` frames, or the whole chunk if it has no more; and within one frame (`|s − e| ≤ 1`) it
  is contiguous, placed at `e`. Frames and zeros are written only at positions in `[0, K)`: a
  gap's zeros stop at `K`, and frames at or past `K` are dropped as padding, so the file still
  has the `N` frames its header states (PF4: `K` comes from `D` alone). The 4 096-frame
  shortfall rule then applies only to the end: when the decode ends, the positions of `[0, K)`
  not yet written, at most 4 096, are filled with zeros, and more fail the job
  `source-unavailable`. CH2's checks of a chunk come before its placement. A duration that is
  not a safe integer of microseconds of at least 0 (negative, NaN, infinite, fractional; 0
  already fails as "no frames"), and a chunk timestamp that is not a safe integer, fail the job
  `source-unavailable` (the writer aborted, AJ6), never a bare `RangeError` (G7). The one-frame
  tolerance (`CHUNK_TIMESTAMP_TOLERANCE_FRAMES` = 1, internal to the job's module) was the
  Planner's (Q4.13) and is kept on the Reviewer's recommendation at R2 (*P*): timestamps
  truncated to whole microseconds are at most 0.384 of a frame off up to 384 000 Hz (0.044 at
  44.1 kHz), so `s` is exact for C1's truncated timestamps. A chunk one frame from `e` is
  placed at `e`, contiguous; when the offsets grow, the next chunk two frames from `e` is
  preceded by two zeros (or loses two frames), so no chunk is placed more than one frame from
  its timestamp. *(It read before: chunks after the first were taken as back to back, their
  timestamps not read; *P*, G1.)*
- **AT2** Frame 0 of a prepared file is source time 0 as the file states it (AT1); nothing is
  trimmed from the start but the frames before timestamp 0, so a delay the file does not declare
  stays in the prepared audio. **Settled by Q4.11 (A), 2026-12-09, not by an onset within 1 ms:**
  AT0 found `t0` = 0 and the onset at frame 451 for both fixtures (*Result*), and T8 asserts
  `t0` = 0 and an onset of at most 1 024 input frames. C1's measurement stays a recorded value;
  session C7 adds checks 1 to 3 of *Result* to the measurement test as recorded values, not
  assertions. *(Amended 2026-12-09; it read: AT2 holds when AT0 finds `t0 = 0` and an onset
  within 1 ms for both fixtures, and otherwise session C5 stops for a new question.)*
- **AT3** The bound (G18, Q4.8): the prepared frame count `N` is within one AAC frame of the
  `made` duration, `|N − round(made seconds × 48 000)| ≤ ceil(1 024 × 48 000 / made rate)`:
  48 000 ± 1 115 frames for `audio-aac`, 91 200 ± 1 024 for `video-h264-aac`.

##### E. Channels (CH) and the resampler (RS)

- **CH1** One channel is copied to both at full level, so left and right are bit-identical; two
  are kept; more than two keep the first two (provisional, Q4.6); none fails the job
  `source-unavailable`. No gain, normalisation, or clipping: values stay as decoded.
- **CH2** The rate and channel count of the first chunk hold for the track; a chunk that differs
  fails the job `source-unavailable`. A rate that is not an integer from 8 000 to 384 000 Hz
  fails it too. (HE-AAC decodes at twice its configured rate; the chunks' own rate is used.)
- **RS1** A pure module of `media` (Q4.1, Q4.6), no DOM, any thread, streaming: it takes chunks
  and gives output as it goes. For `K` input frames it gives `round(K × 48 000 / rate)` output
  frames, half up.
- **RS2** Output frame `n` is input position `n × rate / 48 000` exactly, computed from integers,
  so there is no drift over hours of audio.
- **RS3** At 48 kHz the output is the input, bit for bit.
- **RS4** The output is bit-identical for any division of the input into chunks.
- **RS5** Quality, against the analytic signal and away from the edges (RS7): tones up to
  min(18 kHz, 0.408 × rate), 0.816 of the input's Nyquist, keep their level within 0.1 dB, and
  the residual against the exact sine at the output instants is at most −80 dB; when
  downsampling, components at or above 24 kHz are at least 80 dB down; a constant stays within
  1e-4. The kernel has at most 64 taps per output sample and channel up to 64 000 Hz and at most
  `ceil(rate / 1 000)` above it. A session that cannot meet these targets within that bound
  stops and reports. *(Amended 2026-12-09 for Q4.12 (i); it read: tones up to 18 kHz, and at
  most 64 taps at every rate.)*
- **RS6** Rates: as CH2.
- **RS7** Input is zero outside its frames, so the first and last half-kernel of output frames
  are excluded from RS5.
- **RS8** Speed is measured in Node, stereo 44.1 to 48 kHz (target at least 20 times real time
  on the development machine) and stereo 192 to 48 kHz (no target), and recorded in *Result*,
  not asserted. Phones: Phase 9 stage 9.5. *(Amended 2026-12-09 for Q4.12 (i): the 192 kHz
  measurement added.)*

##### F. The prepared file format, `pcm1` (PF)

- **PF1** A prepared file is a 32-byte header and the samples, every multi-byte value little
  endian on every host:

  | Offset | Bytes | Field | Value |
  |---|---|---|---|
  | 0 | 8 | Magic | ASCII `MMPCMF32` |
  | 8 | 4 | Format version | unsigned, 1 |
  | 12 | 4 | Header length | unsigned, 32 |
  | 16 | 4 | Sample rate | unsigned, 48 000 |
  | 20 | 4 | Channels | unsigned, 2 |
  | 24 | 8 | Frames | unsigned, at least 1, at most 2^53 − 1 |
  | 32 | frames × 8 | Samples | 32-bit floats, interleaved left, right |

- **PF2** A file is valid only when every header field has the value above and its size is
  exactly `32 + frames × 8`; anything else is invalid (the cache deletes it, PC4).
- **PF3** The format's name is `pcm1`, which is also the cache names' prefix (PC1); the name and
  the format version change together when the file's layout or meaning changes (rate, channels,
  trimming rule, what frame 0 is). A change to the resampler alone keeps them.
- **PF4** The job knows `N` before decoding (AT1, RS1), so it writes the header first and the
  samples in order, in positioned writes of at most one second (384 000 bytes).

##### G. The cache partition (CP) and the prepared-audio cache (PC)

- **CP1** The `cache` store holds several caches, each owning one name prefix and one index:
  the thumbnail cache `thumb1-` and `index-lru1.json` (unchanged), the prepared-audio cache
  `pcm1-` and `index-pcm1.json`. Each counts, validates, deletes empty files of, and evicts only
  the files of its own prefix; a file of no known prefix is left alone by both. *(This narrows
  stage 3.5's CA4, "it counts every file of the area but its index", for Q4.7.)*
- **CP2** One least-recently-used implementation serves both, parameterised by prefix, index
  name, budget, entry check, and a deletion guard; the thumbnail cache's other rules (stage 3.5
  CA1 to CA8) are unchanged, and `cache.test.ts`'s existing cases pass unchanged except one:
  `a thumbnail cache: eviction` › `counts files it did not write, and not its own index`, which
  relies on stage 3.5's CA4 (it seeds a `thumb0-` file and expects it counted and evicted). It
  is rewritten to CP1's narrowed rule (Q4.10): it seeds a `thumb1-` file beside a `thumb0-` file
  and asserts that the `thumb0-` file is neither counted nor evicted nor deleted and that the
  `thumb1-` file is counted and evicted. This asserts the accepted rule; it loosens nothing. Any
  other existing case that fails is reported, not rewritten. *(Amended 2026-12-09: session C4
  stopped before writing on this case, as this rule then told it to; the Orchestrator kept CP1,
  the Coder's option 1.)*
- **PC1** Names: `pcm1-<fingerprint>.pcm`, one flat segment (Phase 3 Q3.30), keyed by the
  fingerprint alone, since the file covers the whole track at speed 1 (Q4.8); every name passes
  `checkStoreName`.
- **PC2** Budget `preparedAudioBudgetBytes`, 2 GiB (provisional, Q4.7; Phase 9 stage 9.5): after a
  put above it, entries are deleted least recently used first to 90 % of it, never the entry
  being written or the one just returned (CA4's protections), and never one being read (PC3). An
  entry larger than the budget alone is kept, reported `overBudget`.
- **PC3** A reader holds a shared Web Lock `moviemaker-pcm1-<fingerprint>` from before it opens
  the file until it is closed; eviction deletes a `pcm1-` file only while holding that lock
  exclusively, requested with `ifAvailable`, and skips it when a reader holds it. Where the job
  worker has no Web Locks, the prepared-audio cache never evicts and reports `overBudget`; where a
  reader's context has none, or its shared lock request fails for a reason other than an abort,
  it reads without one (a known limit, as stage 3.5's SW3); an abort answers `aborted`.
  *(Step P, 2026-12-09, from the Reviewer's findings: where the job worker has no Web Locks, an
  invalid entry is not deleted either (PC4); it stays a miss until a later put replaces it whole
  (G6). As built, a reader whose lock request fails for any reason, not only where the context
  has no Web Locks, reads without a lock (`jobs/locks.ts`): Q4.14.)* *(Amended 2026-12-09 for
  Q4.14 (a): the rule as built ratified, `jobs/locks.ts` and its test unchanged; it read: where
  a reader's context has none, it reads without a lock. Revisited with Phase 3 G51 in
  [Phase 5](phase-5-playback-and-export.md) stage 5.1, so that readers and writers follow one
  rule.)*
- **PC4** An entry is checked (PF2: its header and its size) when the cache opens and on every
  lookup; an invalid one is deleted, if no reader holds it, and is a miss.
- **PC5** Two job workers (two tabs) share the area, each with its own index (CA7): they may
  prepare the same file at once, and the second `close` replaces the first whole (AP3).

##### H. The job (AJ)

- **AJ1** Kind `prepared-audio`, input `{ location, fingerprint }`, scheduler key the fingerprint
  (JS2): callers for the same fingerprint join one run, whatever their locations (as Phase 3
  G55). The job trusts the fingerprint it is given (as G56); the app passes only its own.
- **AJ2** A hit answers `{ audio: 'prepared', location, frames, cached: true }` without opening
  the asset or a decoder.
- **AJ3** A file with no audio track answers `{ audio: 'none' }`: nothing written, no failure.
  The app submits no job for a video whose probe has no `audio` (the stage's criterion "Video
  files without audio produce no job and no error"); the playground's check does the same.
- **AJ4** A track whose codec does not decode here (`canDecode` false) fails
  `source-unavailable`, its message naming the codec. No capability check is asked (G37).
- **AJ5** Decoding, trimming (AT1), channels (CH), and resampling (RS) stream: the job holds at
  most one decoded chunk, one output block of at most one second, and the resampler's state,
  at most one kernel of input frames per channel (64, or `ceil(rate / 1 000)` above 64 kHz),
  whatever the duration. *(Amended 2026-12-09 for Q4.12 (i).)* The resampler also keeps a
  coefficient table whose size depends on the input rate, not the duration: one row of taps per
  phase of the rate's ratio to 48 000 Hz, filled as phases are first used, at most 4 194 304
  coefficients (32 MiB); a rate whose table would be larger keeps none and computes each output
  frame's coefficients again. *(Added at step P, 2026-12-09, from the Reviewer's finding; G5.)*
  *(Added 2026-12-09 for Q4.13 (A):)* a gap's zeros (AT1) are fed in slices from one reused
  buffer of at most one second of input, as the end's shortfall is, so a gap of any length holds
  no more; all the zeros together are at most `K` frames.
- **AJ6** A put is one `create`, the header and samples written (PF4), then `close`; a failure,
  an abort, or a timeout aborts the writer, so an entry is whole or absent and no staged file
  remains (AP3, SW1).
- **AJ7** Every decoded sample is closed exactly once (SM1), the seam's iterator is closed and its
  input disposed on every exit path, and no `AudioDecoder` stays open after the job settles.
- **AJ8** Progress is the frames written over `N`, never decreasing (JS4).
- **AJ9** Timeout `preparedAudioTimeoutMs`, 10 minutes (provisional; Phase 9 stage 9.5); a longer
  preparation fails `job-timeout` (*P*).
- **AJ10** It needs no `crypto.subtle` and is not affected by PJ1.

##### I. The reader (RD)

- **RD1** `createPreparedAudioSource({ access, appPaths })` gives `open(fingerprint)`: it takes
  PC3's shared lock, opens `pcm1-<fingerprint>.pcm` in `appPaths.store('cache')` through
  `access`, and reads and checks the header (PF2). A missing file is `not-prepared`, an invalid
  one `invalid` (the reader deletes nothing; the job worker's cache does), an abort `aborted`,
  any other failure `io-error`; every failure releases the lock and the reader.
- **RD2** `read(start, into)` reads the bytes of frames `[start, min(start + into.length / 2,
  frames))` in one range read, converts them little endian, zero-fills the rest of `into`, and
  resolves the frames read.
- **RD3** A read of any range gives the same values as the same frames of a whole read.
- **RD4** `close` releases the reader and the lock; it is idempotent; `read` after it throws.
- **RD5** An odd `into.length`, or a `start` that is not a non-negative safe integer, throws a
  `RangeError`.
- **RD6** It runs on the page and in a worker (MA6); 4.3's feeding worker and the export
  worker use it. Allocation per read is the reader's; the mixer's own rule (4.2) is not.

##### J. The worker and its protocol (WP)

- **WP1** `parseJobHostMessage` accepts the kind with `location` (at most 4 096) and
  `fingerprint` (at most 128) and fails anything else `invalid-input`; the message naming the
  known kinds lists all three. `isJobOutput` checks the new output's two shapes.
- **WP2** `startMediaJobWorker` builds the kind, opens the prepared-audio cache when the first
  such job needs it (as the thumbnail cache), and validates `preparedAudioBudgetBytes` as
  `cacheBudgetBytes`. Both caches share the scheduler's concurrency (2).
- **WP3** `MEDIA_JOB_DEFAULTS` gains the two values of *B*; the other values are unchanged.

##### K. Tests (T)

- **T1** Node, `packages/media/src/prepared-audio/resampler.test.ts`: RS1 to RS7 against an
  independent oracle, the analytic sine at the output instants (`sin(2π f n / 48 000 + φ)`),
  with a Goertzel measure for levels and stopbands; the rates 8 000, 11 025, 16 000, 22 050,
  32 000, 44 100, 48 000, 88 200, 96 000, and 192 000 Hz; the length rule as a table; RS4 over
  seeded random chunkings, one-frame chunks included; a constant; an empty input and one frame.
  *(Added 2026-12-09 for Q4.12 (i):)* each rate's passband tones up to RS5's limit; for every
  rate above 48 000 Hz, stopband tones from 24 kHz to the input's Nyquist; the kernel length per
  rate as a table against RS5's bound.
- **T2** Node, `channels.test.ts` (CH1, CH2) and `pcm-format.test.ts`: the header written and
  read back, every PF2 field wrong in turn, a size one byte off either way, frames beyond 2^53 −
  1, and seeded mutations of the 32 header bytes, each rejected unless it equals the original.
- **T3** Node, `jobs/cache.test.ts` additions (a `pcm1-` file and a file of no known prefix
  neither counted nor evicted nor deleted when empty by the thumbnail cache), the one existing
  case CP2 names rewritten as CP2 says (a `thumb1-` file beside a `thumb0-` file: the `thumb0-`
  file neither counted nor evicted nor deleted, the `thumb1-` file counted and evicted), its
  other existing cases unchanged, and
  `jobs/prepared-audio-cache.test.ts` over `createFakeAppPaths`, the fake `MediaAccess`, and a
  fake lock manager: PC1 to PC5, a held entry skipped and evicted after release, no Web Locks
  meaning no eviction, a cancel at every await of a put leaving the entry whole or absent.
- **T4** Node, `jobs/prepared-audio-job.test.ts` over a fake seam (chunks of chosen rates,
  channels, timestamps, and sizes, counting closes) and a fake writer: AT1's table (extra frames
  dropped, exact, short by at most and by more than 4 096), `t0` < 0 windows (frames before 0
  dropped) and `t0` > 0 windows (leading zeros; Q4.11 (A)), CH2's changes, AJ2
  to AJ9 (a hit opening nothing, no audio, `canDecode` false, a cancel at every await leaving no
  entry and every chunk closed, progress, the held chunks bounded).
  *(Added 2026-12-09 for Q4.13 (A) and G7, session C8; at 48 kHz, where the output is the input,
  so positions are compared frame for frame, unless a rate is named:)* a gap of 2 frames and one
  of 4 097 frames, each filled with that many zeros (the second no longer a failure); an overlap
  of 2 frames dropped, and a chunk wholly inside the frames fed dropped whole; a gap and an
  overlap of exactly 1 frame ignored (the chunk contiguous: no zero, no frame dropped); a first
  chunk one frame before 0 (that frame dropped) and one frame after (one leading zero), with no
  tolerance at the start; at 44 100 Hz, C1's truncated timestamps (`floor(k × 1 024 × 10^6 /
  44 100)` µs) giving output bit-identical to the same chunks fed back to back, no zero
  inserted; a drift of one frame per chunk (chunks of 1 000 frames at 0, 1 001, 2 002, 3 003,
  and 4 004): the chunk one frame from `e` placed at `e`, with no zero, and the next, then two
  frames from `e`, preceded by two zeros, twice over; a gap reaching past `K` (zeros stopping at `K`, later frames dropped, `N` frames written, no
  failure); a second chunk before 0 after a first before 0 (its frames before 0 dropped, no
  zero); timestamps jumping back to 0 midway (the rest dropped as overlap, then the end short by
  more than 4 096 frames: `source-unavailable`); after a gap, an end short by 4 096 frames
  (zero-filled) and by 4 097 (failed); a gap of more than three seconds fed in slices that each
  give at most about one second (AJ5); G7: a duration of −1, NaN, +∞, −∞, and 1.5 µs, and a
  chunk timestamp of NaN, +∞, −∞, and 1.5 µs (on the first chunk and on a later one), each
  failing `source-unavailable`, not a `RangeError`, with no entry left and every chunk closed.
  Every existing T4 case passes unchanged; one that fails is reported, not rewritten.
  *(Added at step P2, 2026-12-09, as built in C8:)* the tolerance's value pinned (1); a gap
  before 0 after a first chunk before 0 (no zero written before 0), and a gap reaching from
  before 0 past it (zeros only from 0). *(Added at step P2 from the Reviewer's R2, `bd1d9f8`:)*
  `e` counting the frames dropped before 0: after a first chunk wholly before 0, a chunk one
  frame after where it ends, at or past 0 (contiguous from 0, no zero) and still before 0
  (contiguous, nothing shifted); and after a first chunk partly before 0, a chunk one frame
  after where it ends (contiguous, no zero).
- **T5** Node, `prepared-audio/source.test.ts`: RD1 to RD5, the lock taken before the open and
  released after the close (fake lock manager), 500 seeded ranges equal to a whole read (RD3).
- **T6** Node, `jobs/protocol.test.ts` additions (WP1); `src/index.test.ts`, `media`'s root
  exports exactly *B*'s additions; `packages/audio/src/index.test.ts`, `audio`'s root exports
  exactly *B*'s audio part.
- **T7** Node, `packages/app-state/src/prepared-audio-compat.test.ts`, type-level as the
  playground's `frame-source-compat.test.ts`: `MediaPreparedAudioSource` extends
  `PreparedAudioSource`, and `MediaPreparedAudio` and `PreparedAudio`, and the two result and
  failure types, are each assignable to the other.
- **T8** Chrome, `apps/playground/tests/media/prepared-audio.spec.ts` (project `media`), through
  the playground's job worker and the page: AT0's measurement test (C1), its values recorded,
  with checks 1 to 3 of *Result* added by C7 as recorded values, not assertions, and `t0` = 0
  and an onset of at most 1 024 input frames asserted (AT2, Q4.11 (A)); `audio-aac` and
  `video-h264-aac` prepared at 48 kHz stereo with `N` within AT3, left equal to right for the
  mono one, the tones at 440 and 880 Hz by zero crossings within 1 Hz and their RMS within a
  bound measured on Windows; `video-h264` gets no job from the check, and a forced job answers
  `none` with nothing stored; 200 seeded range reads equal to a whole read; a second job a hit
  with no `AudioDecoder` created; the same bytes under two locations one entry; the cache area
  deleted, then the job recomputing the same samples bit for bit; 20 seeded cancels leaving no
  `pcm1-` entry that fails PF2, no staged file, and no open `AudioDecoder`; the partition (a small
  thumbnail budget evicting only `thumb1-` files, a small prepared-audio budget only `pcm1-`
  files, least recently used first); an entry open in a page reader surviving an eviction in the
  job worker, and evicted after its close; a corrupt entry deleted and recomputed; a last test
  that every group ran and no page logged an error or a warning. Chrome's AAC decoding is
  expected to be the same software decoder on every OS, so CI's Linux run checks the bounds
  measured on Windows; a failure beyond them is reported, not widened.
- **T9** No reference audio is committed: the oracles are computed (T1) or measured bounds (T8).

##### L. Lint and registration (LN)

- **LN1** No change to `eslint.config.js` (`allowedImports`, `entryPoints`, `entryIsolation`,
  `packageTestEntryPoints`, the playground's `specs`), `tools/lint/`, any `package.json`,
  `pnpm-lock.yaml`, a tsconfig, a Playwright configuration, or CI. Why none is needed: `media`'s
  new files are under its `src/`, and its source already may import `@moviemaker/core`,
  `@moviemaker/platform`, and `mediabunny`; `audio`'s new file imports only `@moviemaker/core`
  types, which it declares; `app-state` already declares and may import `audio` and `media`, and
  its tests `vitest`; the new spec is under `tests/media/`, which the `media` project runs and
  whose lint group needs nothing new; Web Locks and `AudioDecoder` are globals. A session that
  finds one of these must change stops and reports.
- **LN2** The playground's new measurement module imports `mediabunny` under
  `src/media-fixtures/`, extending the review convention of Phase 3 Q3.17 (architecture §4
  lists those files; step P adds it).

##### M. Sessions

As Phase 3's stages: one local commit per session (`Phase 4 stage 4.1 Cn: …`), never pushed by a
session; `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` in each; no rule tags in
comments; a long session commits what holds and reports. Run every command from
`/c/git/easy-movie-maker` in Git Bash.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 (`82241af`) | AT0: the measurement in Chrome | new `apps/playground/src/media-fixtures/audio-measure.ts`; `apps/playground/src/media-check.ts` (the hook `measureAudio`); new `apps/playground/tests/media/prepared-audio.spec.ts` (the measurement test only) | `pnpm --filter @moviemaker/playground exec playwright test --project media prepared-audio.spec.ts`, its annotation (`t0`, `D`, frames, onset, rates, channels per fixture) in the report | — (CI green on `86c8980`, G47 and G66: met 2026-12-09) |
| C2 (`f95b78f`) | RS, CH, PF: pure modules | new `packages/media/src/prepared-audio/resampler.ts`, `channels.ts`, `pcm-format.ts`, and their tests | `pnpm exec vitest run --project media`; RS8's measurement in the report | — (CI green: met 2026-12-09). *(2026-12-09: stopped before writing, RS5's 64-tap bound; **Q4.12** answered (i) the same day and RS5 amended: free)* |
| C3 (`8752072`) | `audio`'s reader interface | new `packages/audio/src/prepared-audio.ts`; `packages/audio/src/index.ts`, `src/index.test.ts` | `--project audio` | — (Q4.10: answered 2026-12-09). *(2026-12-09: under way)* |
| C4 (`a2d634a`) | CP, PC: the partition and the prepared-audio cache | `packages/media/src/jobs/cache.ts`; new `jobs/cache-area.ts`, `jobs/prepared-audio-cache.ts`, `jobs/locks.ts` (the structural lock manager and its default); `jobs/cache.test.ts`; new `jobs/prepared-audio-cache.test.ts` | `--project media`; `cache.test.ts`'s existing cases unchanged except `a thumbnail cache: eviction` › `counts files it did not write, and not its own index`, rewritten to CP1 as CP2 says (*2026-12-09: amended after C4 stopped before writing on it*) | C2 (Q4.10: answered 2026-12-09) |
| C5 (`38537ca`) | SM, AJ: the seam and the job | new `packages/media/src/audio-samples.ts`; `src/mediabunny-input.ts`, `src/mediabunny-input.test.ts`; new `jobs/prepared-audio-job.ts`, `jobs/prepared-audio-job.test.ts` | `--project media` | C1 recorded by the Planner with AT2 holding; C2, C4. *(2026-12-09: C1 recorded, AT2 did not hold as first written; **Q4.11** answered (A) the same day, AT2 amended and settled: C5 needs only C2 and C4)* |
| C6 (`b990426`) | RD, WP: reader, protocol, host, exports, compat | new `packages/media/src/prepared-audio/source.ts`, `source.test.ts`; `jobs/protocol.ts`, `jobs/protocol.test.ts`, `jobs/host.ts`, `jobs/client.ts` (only if its output check needs it); `src/index.ts`, `src/index.test.ts`; new `packages/app-state/src/prepared-audio-compat.test.ts` | `--project media --project audio --project app-state`; `pnpm typecheck` (T7 is type-level) | C3, C4, C5 |
| C7 (`e4694ca`) | T8 (with checks 1 to 3 of *Result* in the measurement test, recorded, not asserted) and **the gate** | `apps/playground/src/media-fixtures/audio-measure.ts` (checks 1 to 3); `apps/playground/src/media-jobs-check.ts`, `media-jobs-check-shared.ts`, `media-jobs.worker.ts` (`AudioDecoder` counts in its stats), `decode-instrument.ts` (wraps `AudioDecoder`); `tests/media/prepared-audio.spec.ts` (the rest); `tests/media/decode.spec.ts` (only the comment above `VIDEO_QUADRANT_TOLERANCE`: hardware within 12, software about 15 before JPEG, CI's Linux Chrome) | The six gate commands with what they printed; the headed run of the three projects with `--workers=2`, with its counts | C1, C6 |
| R (done 2026-12-09, fresh clone of `e4694ca`) | Reviewer: fresh clone of C7's commit | — | `pnpm install`, the six gate commands; at least 15 mutations, each killed: RS2's position off by one frame; RS4's state dropped between chunks; CH1's mono at half level; PF1's frames big endian; PF2's size check removed; AT1's drop of extra frames removed; AT1's 4 096 threshold off; CP1's thumbnail cache counting `pcm1-` files; CP1's empty-file deletion of any prefix; PC3's eviction ignoring the lock; RD1's lock taken after the open; AJ2's hit decoding; AJ6's writer abort removed; AJ7's sample not closed; RD2's zero fill removed; WP1's output check accepting a wrong shape | C7 |
| P (done 2026-12-09) | Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§3 if the diagram's labels need it; §4: `media`'s entry point bullet, the Mediabunny review convention; §10.2 and §10.4 as built; §12: the job kinds, the job worker, the caches' partition, the prepared-audio cache; §13.5: Web Locks used by `media`; §14.2's *Media* row), `.github/instructions/architecture-docs.instructions.md` (the callout's list of existing code), `docs/moviemaker-glossary.md` (*Prepared audio*), `.github/instructions/tests.instructions.md` (*Media tests*, *Test levels*' audio row if the resampler's tests count there), `AGENTS.md` (DoD step 4 counts, *Current phase*), the roadmap, [Phase 5](phase-5-playback-and-export.md) (5.1: the job worker start-up and the reader's connection; 5.4: export waits for preparation), [Phase 9](phase-9-android-app.md) stage 9.5, this document | R |
| C8 (added 2026-12-09, Q4.13 (A); `ce1c3d3`, remediation `bd1d9f8`) | AT1 as amended (every chunk at its timestamp) and G7 (an unusable duration or timestamp fails `source-unavailable`), T4's added cases, the stray scratch file removed, and **the gate** | `packages/media/src/jobs/prepared-audio-job.ts`, `jobs/prepared-audio-job.test.ts`; `src/audio-samples.ts`, `src/mediabunny-input.ts`, and `src/mediabunny-input.test.ts` only if the seam's timestamps need it (not expected: the seam already gives each chunk's timestamp in whole microseconds, and the job checks it); `git rm apps/playground/src/media-fixtures/audio-measure.ts.new` (tracked by `5860d30`; the bytes of `audio-measure.ts` with CRLF endings, a leftover of a create-then-move, not part of the plan). **Not changed:** `jobs/locks.ts`, its comment and behaviour, and its test (Q4.14 (a) ratified the rule as built); `tests/media/prepared-audio.spec.ts` and the rest of the playground: the fixtures' chunks are contiguous (C1), so their prepared samples do not change, and T8's existing assertions (`N`, the onset, the tones' level and frequency, the recompute bit for bit) show that in Chrome; no fixture has a gap (Q4.9), so T4's fake seam is the only check of the new rules | `pnpm exec vitest run --project media`; `pnpm --filter @moviemaker/playground exec playwright test --project media`; `pnpm typecheck`, `pnpm lint`, `pnpm format:check`; then the gate, because `media`'s code changed (AGENTS.md *Definition of done*, step 4): the six gate commands as C7, `pnpm test` and `pnpm test:golden` headless included, and the headed run of the three projects with `--workers=2`, each with what it printed and its counts | Q4.13 (answered (A), 2026-12-09) |
| R2 (done 2026-12-09, fresh clone of `ce1c3d3`) | Reviewer: fresh clone of C8's commit | — | `pnpm install`, the six gate commands, the headed run; that `audio-measure.ts.new` is no longer tracked and `jobs/locks.ts` and its test are unchanged against `5860d30`; at least 8 mutations of the gap, overlap, and duration rules, each killed: the tolerance 1 made 0 (a 1-frame jitter then filled or dropped); the tolerance made 2 (a 2-frame gap then ignored); a gap's zeros removed; an overlap's drop removed; an overlap dropping one frame fewer; a gap's zeros not stopped at `K`; the shortfall rule applied to a gap, not only the end (a 4 097-frame gap then failing); `e` not counting the frames dropped before 0; the first chunk placed with the tolerance (a first chunk one frame before 0 then kept whole); G7's duration check removed (NaN then a `RangeError`); the chunk timestamp's check removed | C8 |
| P2 (done 2026-12-09) | Planner: the exit criteria on disk again; documents | this document (*Result*, §2, §6, §7, the status line); architecture §10.2 (its sentence on chunks taken as back to back, rewritten from what landed); `AGENTS.md` (*Current phase*; *Definition of done* step 4 if a count there changes); the roadmap | R2 |

C1, C2, and C3 may run side by side (CI green and Q4.10 answered, 2026-12-09); C4 needs C2; C5
needs C1's numbers recorded with AT2 holding, C2, and C4; C6 needs C3 to C5; C7 needs C1 and C6.
*(2026-12-09: C2 also needed Q4.12's answer, and C5 Q4.11's, since AT2 did not hold as first
written; both answered the same day, so C2 is free and C5 needs C2 and C4.)*
**C7 owns the stage's definition-of-done gate**, headless and headed; R re-runs it in a fresh
clone; P runs no build.
*(2026-12-09, Q4.13 (A):)* C8 needs only the answer; R2 needs C8; P2 needs R2. **C8 owns the
gate again** for the head that carries it, headless and headed, since `media`'s code changes; R2
re-runs it in a fresh clone; P2 runs no build. C8 commits locally and never pushes; stage 4.1
stays Implemented until the user pushes C8 and reports CI's run of that head green on Linux
Chrome.

##### N. Shared files (hotspots)

`apps/playground/tests/media/prepared-audio.spec.ts` and
`apps/playground/src/media-fixtures/audio-measure.ts` (C1, then C7); `packages/media/src/jobs/
cache.ts` (C4 only); `src/mediabunny-input.ts` (C5 only); `jobs/protocol.ts`, `jobs/host.ts`, and
`src/index.ts` (C6 only). `jobs.spec.ts` is not touched, so Phase 3 G63 and G64 (its split and
fixed waits) stay with the next change that extends it. *(2026-12-09:)* `jobs/prepared-audio-job.ts`
and its test are C8's only.

##### O. Exit criteria added by the plan

- RS1 to RS7, CH1, CH2, PF1 to PF4, CP1, CP2, PC1 to PC5, AJ1 to AJ10, RD1 to RD5, and WP1 to
  WP3 are pinned by T1 to T8.
- AT0 is recorded in *Result*, with checks 1 to 3 recorded by C7; AT2 holds as amended for
  Q4.11 (A) (`t0` = 0 and an onset of at most 1 024 input frames, asserted by T8); and AT3 holds
  for both fixtures in Chrome.
- `media`'s root adds exactly *B*'s media part and `audio`'s root exactly *B*'s audio part;
  `core`, `engine`, `platform`, and `app-state`'s source are unchanged; T7 compiles.
- The thumbnail cache counts and evicts only `thumb1-` files; stage 3.5's cache tests pass
  unchanged otherwise, except the one case CP2 names, rewritten to assert that rule (a `thumb0-`
  file neither counted nor evicted nor deleted, a `thumb1-` file counted and evicted).
- In Chrome: a cancelled preparation leaves no entry, no staged file, and no open
  `AudioDecoder`; an entry being read is not evicted.
- *L* holds: no new dependency or configuration change.
- The gate is reported, headless and headed, and CI's run of the head that carries this stage
  is green on Linux Chrome, as the user reports.
- *(Added 2026-12-09 for Q4.13 (A) and Q4.14 (a):)* AT1's timestamp rule and G7's checks are
  pinned by T4's added cases and R2's mutations; `jobs/locks.ts` and its test are unchanged
  since `5860d30`; no `audio-measure.ts.new` is tracked; C8's gate is reported, headless and
  headed; and the head whose CI run closes the stage carries C8.

##### P. Edge cases and known limits

- A long file: about 1.4 GB an hour on disk (Q4.8), so the 2 GiB budget holds about 90 minutes
  of prepared audio; a preparation longer than 10 minutes fails `job-timeout`. Both provisional,
  measured in Phase 9 stage 9.5.
- Two long preparations take both scheduler slots, so thumbnails wait (no pre-emption, JS1; as
  Phase 3 G54); the app's priorities (Phase 5, Phase 6) decide what is submitted when.
- MP3's encoder delay is not trimmed beyond AT1 (no MP3 fixture, Q4.9); a codec the platform
  cannot decode fails `source-unavailable`.
- A delay the file does not declare stays in the prepared audio (Q4.11 (A)): 451 frames (9 to
  10 ms) in the fixtures, at most one AAC frame by AT2's bound, the same in preview and export.
  Revisited with Q4.11's option (B) if a device recording in Phase 9 stage 9.5 shows an
  undeclared delay longer than a video frame.
- Above 64 000 Hz the kernel grows with the rate (RS5, Q4.12 (i)): a 192 kHz file costs about
  three times a 44.1 kHz one's in real time (inferred from the tap counts; RS8 measures it).
- Two tabs preparing one file at once both decode; the second `close` replaces the first whole
  (PC5), and a reader holding the first may then fail `io-error`; rare, and the reader is
  reopened.
- Without Web Locks a prepared file is never evicted (PC3); every target platform has them
  (architecture §13.5: Chromium 69). Nor is an invalid entry deleted: it stays a miss until a put
  replaces it (PC4; G6, added at step P). *(2026-12-09, Q4.14 (a):)* a reader whose shared lock
  request fails for a reason other than an abort reads without one too; it risks only PC5's
  case, an eviction during the read, after which the reader fails `io-error` and is reopened.
- *(Added at step P, 2026-12-09, from the Reviewer's findings.)* The resampler's coefficient
  table (AJ5) is small at the common rates (44 100 Hz reduces to 160 phases) but reaches about
  24.6 MB at a rate that does not reduce, such as 44 101 Hz (48 000 phases × 64 taps), and above
  64 kHz such a rate passes the 32 MiB cap (88 201 Hz: 88 taps, 4 224 000 coefficients), so every
  output frame computes its coefficients again: slow for a long file, which may reach the
  10-minute timeout (AJ9). Not measured; Phase 9 stage 9.5 (G5). *(The figures are the
  Planner's, from `resampler.ts`; the Reviewer gave 44 101 Hz as an example above the cap, which
  by the code holds its table.)*
- *(Added at step P, 2026-12-09.)* After the first chunk the job takes decoded chunks as back to
  back and reads no later timestamp: a gap in a track's timestamps makes the audio after it play
  early, an overlap late, and gaps that leave the decode more than 4 096 frames short fail the
  job `source-unavailable` (AT1). AT1 speaks only of the start. Whether timestamps are honoured
  is Q4.13 (G1). C1 found the fixtures' chunks contiguous. *(Resolved 2026-12-09, Q4.13 (A):
  session C8 places every chunk at its timestamp, within one frame (AT1 as amended); built in
  `ce1c3d3` and `bd1d9f8`, G1 closed.)*
- *(Added 2026-12-09 with Q4.13 (A); replaced at step P2, 2026-12-09, from the Reviewer's
  R2.)* **Timestamp precision; the one-frame tolerance confirmed.** Established from Mediabunny
  1.66.5's source, read by the Reviewer, not run (`media-sink.ts`, about lines 2411 to 2468 and
  2755 to 2764; `sample.ts` line 325, `Math.trunc`): Mediabunny builds each decoded audio
  sample's timestamp by summing the decoded durations, going back to the decoder's or the
  packet's timestamp only when the two differ by at least one chunk's duration, then rounds it
  to the sample rate; the microsecond timestamp the seam gives is truncated. So a container's
  millisecond jitter (at most 0.5 ms, as Matroska's and WebM's usual 1 ms timescale gives,
  against chunks of 2.7 to 21 ms) never reaches the job, and a gap or overlap shorter than one
  chunk is hidden by Mediabunny: the job sees the chunks as back to back, and such a gap plays
  its later audio early by less than one chunk (a known limit; the job cannot see it). The
  truncation puts a timestamp at most 0.044 frame off at 44.1 kHz, 0.048 at 48 kHz, and 0.384
  at 384 kHz, computed per chunk index, so it does not accumulate and the fixtures' chunks are
  placed back to back (T4's 44.1 kHz case); Mediabunny's floating-point sum drifts at most about
  0.25 frame over 10 hours. **The tolerance stays at one frame**, as the Reviewer recommends
  (`CHUNK_TIMESTAMP_TOLERANCE_FRAMES` = 1, AT1), and no question for the user follows.
  Inferred, not run: other browsers take the same path (the timestamps are Mediabunny's, not the
  browser decoder's); no Matroska or WebM fixture exists (Q4.9). *(It read: inferred, a
  container whose timestamps are coarser than a frame could make the job insert or drop up to 24
  frames at a chunk, and a tolerance following the container's precision would be a question for
  the user.)*

##### Q. Not in stage 4.1

The mixer (4.2); the worklet host, the ring buffer, and the playground's COOP and COEP headers
(4.3, Q4.2); the preview clock (4.4); speed, pitch modes, and time-stretch, and per-range
prepared files (Phase 8, Q8.5); waveforms (Phase 8); connecting the reader to the mixer in
`app-state` and the job worker's start-up in the apps (Phase 5 stage 5.1); export waiting for
preparation (Phase 5 stage 5.4); per-device numbers (Phase 9 stage 9.5); the 20 s fixture for 4.3
(Q4.9).

#### Result

**AT0 (2026-12-09, session C1, `82241af`, local, not pushed):** the measurement test of
`prepared-audio.spec.ts`, project `media`, headless Google Chrome on the Windows development
machine (Playwright 1.65.1; the Chrome version is not in the report), both tests passed. The
fixtures were made on 2026-12-06 in Google Chrome 158.0.8127.89 on Win32 (their modules' header).

| Fixture (`made`) | `t0` | Chunks | Rate, channels | Decoded frames | `D` (`computeDuration()`) | Onset (first \|x\| ≥ 0.01) |
|---|---|---|---|---|---|---|
| `audio-aac` (AAC, mono, 44.1 kHz, 1 s: 44 100 frames) | 0 µs | 44 × 1 024 | 44 100 Hz, 1 | 45 056 | 1 021 678 µs (45 056 / 44 100 s) | frame 451, 10.227 ms |
| `video-h264-aac` (AAC, stereo, 48 kHz, 1.9 s: 91 200 frames) | 0 µs | 90 × 1 024 | 48 000 Hz, 2 | 92 160 | 1 920 000 µs (92 160 / 48 000 s) | frame 451, 9.396 ms |

- Chunk `k`'s timestamp is `floor(k × 1 024 × 10^6 / rate)` µs for every chunk (0, 23 219,
  46 439, …, 998 458; 0, 21 333, 42 666, …, 1 898 666): contiguous, no gap or overlap, truncated
  to whole microseconds. Rate and channels never change within a track (CH2 holds).
- The files, read by the Planner from the committed modules: no `edts` or `elst` box; the audio
  `stts` is 44 × 1 024 and 90 × 1 024; `mdhd` gives 45 056 at timescale 44 100 and 92 160 at
  48 000. So `D` is every packet's length, and the files declare no priming and no padding.
- **AT1 and AT3 on these numbers:** `K` = 45 056 and 92 160 (every decoded frame: AT1 trims
  nothing from these files, start or end); `N` = 49 041 and 92 160; `|N − 48 000|` = 1 041 ≤
  1 115 and `|N − 91 200|` = 960 ≤ 1 024, so **AT3 holds untrimmed**, with 74 and 64 frames to
  spare. With 451 input frames trimmed from the start, `N` = 48 550 and 91 709 (550 and 509).
- **AT2 does not hold.** Its text: "That holds when AT0 finds `t0 = 0` and an onset within 1 ms
  for both fixtures." `t0 = 0` holds for both; the onset, 10.227 ms and 9.396 ms, is not within
  1 ms for either. By AT2, session C5 stops and the start's trimming is the user's: Q4.11.
  *(Resolved 2026-12-09: the user answered Q4.11 (A), as recommended. AT2 is amended and
  settled by that answer, not by a 1 ms onset: only frames before timestamp 0 are dropped, and
  the fixtures' 451-frame onset stays; these measurements stay as recorded values, and C7 adds
  checks 1 to 3 below as recorded values, not assertions. C5 no longer waits.)*
- **Why frame 451, established:** the generator (`generate.ts`, `toneSample`) writes
  `0.25 × sin(2π f n / rate)` for every frame from 0, as one `AudioSample` at timestamp 0, with no
  fade; frame 1 is already 0.0157 (440 Hz at 44.1 kHz) and 0.0144 and 0.0287 (440 and 880 Hz at
  48 kHz), so a lossless chain gives an onset at frame 1, and a generator fade-in is ruled out.
  The delay is the same in frames (451) at 44.1 and 48 kHz, mono and stereo: a fixed number of
  samples, as a codec's delay is, not a fixed time. The decoded totals exceed the frames given to
  the encoder by 956 and 960, less than one packet.
- **Inferred, not established:** that the 451 frames are codec delay (encoder priming, perhaps
  with decoder delay) that shifts the whole tone by some `P` frames, rather than an encoder that
  attenuates its first 10 ms in place; both are counted in samples. If it is a shift, and every
  input frame is in the file, `P` ≤ 956, less than the 1 024 or 2 112 frames of the usual AAC
  priming, and at least about 451 (the 0.01 threshold and MDCT pre-echo can put the onset before
  `P`). Whether it is the encoder's (in the file) or Chrome's decoder's is unknown; a decoder's
  delay could differ by OS.
- **What would tell them apart** (none of it run): (1) the largest |x| over frames 0 to 450:
  zero or far below 0.01 means leading silence, a smooth rise a ramp or pre-echo; (2) the tone's
  end, the last frame with |x| ≥ 0.01: about 44 100 + `P` and 91 200 + `P` (about 44 551 of
  45 056, 91 651 of 92 160) for a shift, about 44 100 and 91 200 for a ramp; (3) the 440 and
  880 Hz phase fitted over a steady stretch (0.2 to 0.8 s) against the generator's: a lag of `P`
  frames modulo a period (about 100 and 109 frames), which with (2) gives `P` to a frame; (4) the
  same measurement in CI's Linux Chrome: the same `P` means the file's, another the decoder's;
  (5) a fixture made differently, the tone after a known silence or a click (the onset moves by
  `P` if shifted, not if ramped) or made by another encoder (Chrome on macOS), beyond Q4.9's
  answer; (6) one run on the phone video of Phase 3's check U (`MOVIEMAKER_PHONE_VIDEO`) would
  show whether a phone recording declares its priming (an edit list). (1) to (3) need only C1's
  module extended, in the playground.

**C2 stopped before writing (2026-12-09).** The Coder's standalone script (Kaiser windowed sinc,
exact continuous response; best beta and cutoff keeping the passband within 0.1 dB up to 18 kHz;
worst stopband the highest response from 24 kHz to the input's Nyquist) found RS5's targets out
of reach with 64 taps per output sample and channel at 88 200 Hz and above:

| Input rate | 64 taps | More taps |
|---|---|---|
| 32 000 Hz | −124.6 dB | — |
| 44 100 Hz | −123.3 dB | — |
| 64 000 Hz | −107.8 dB | — |
| 88 200 Hz | −76.7 dB (3.3 dB short) | 80 taps: −97.3 dB |
| 96 000 Hz | −68.1 dB (11.9 dB short) | 80 taps: −91.6 dB |
| 192 000 Hz | −11.9 dB | 128 taps: −67 dB; 192 taps: −108 dB (about 150 needed) |

At 192 kHz the 18 to 24 kHz transition is 3 % of the input rate. Below 44.1 kHz the passband
holds only when taken as 0.816 of the input's Nyquist (an 18 kHz tone does not exist at
32 kHz). T1 lists 88 200, 96 000, and 192 000 Hz. By RS5, C2 stops: Q4.12.
*(Resolved 2026-12-09: the user answered Q4.12 (i), as recommended. RS5 now allows at most 64
taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above (89, 96, 192, and 384 at 88 200,
96 000, 192 000, and 384 000 Hz), and its passband is min(18 kHz, 0.408 × rate); T1, RS8, and
AJ5 amended with it. The table stays as the Coder's measurement; C2 no longer waits.)*

**Implemented (2026-12-09; step P).** Sessions C1 to C7 are committed locally on top of
`origin/main` `6dee5f0`, none pushed: C1 `82241af`, C3 `8752072`, C2 `f95b78f`, C4 `a2d634a`,
C5 `38537ca`, C6 `b990426`, C7 `e4694ca` (HEAD). The stage is **not Complete**: *O*'s last
criterion needs CI's run of a pushed head that carries it, green on Linux Chrome, as the user
reports; and Q4.13, Q4.14, and the placements below are the user's.
*(2026-12-09, later: the user committed step P's documents as `5860d30` ("Stage 4.1") on top of
`e4694ca` and pushed it, so C1 to C7 and the documents are on `origin/main`; CI's run of
`5860d30` is not yet reported. That commit also tracks a stray
`apps/playground/src/media-fixtures/audio-measure.ts.new`, the bytes of `audio-measure.ts` with
CRLF endings, a leftover of a Coder's create-then-move, not part of the plan: session C8 removes
it. The user answered Q4.13 (A) and Q4.14 (a) the same day: *Plan* AT1, AJ5, PC3, T4, *M*, *N*,
*O*, and *P* amended, and session C8 added.)*

- **What landed.** `media`: the decoding seam `openAudioSamples` in `src/mediabunny-input.ts`
  (types in `src/audio-samples.ts`); the pure modules `src/prepared-audio/resampler.ts`,
  `channels.ts`, and `pcm-format.ts`; the cache partition (`src/jobs/cache-area.ts`, one
  least-recently-used implementation; `cache.ts` the thumbnail cache over it) and the
  prepared-audio cache (`jobs/prepared-audio-cache.ts`) with the structural lock manager
  (`jobs/locks.ts`); the job (`jobs/prepared-audio-job.ts`); the reader
  (`prepared-audio/source.ts`); the protocol and host additions; the root's exports. `audio`:
  `src/prepared-audio.ts` and its root's exports. `app-state`: `src/prepared-audio-compat.test.ts`
  only. The playground: `src/media-fixtures/audio-measure.ts` (AT0 and checks 1 to 3), the hook
  `measureAudio`, `AudioDecoder` counting in `decode-instrument.ts` and the job worker's stats,
  the job check's audio calls, and `tests/media/prepared-audio.spec.ts`; `decode.spec.ts` changed
  in one comment only (the software-decode figure, stage 4.1's criteria).
- **Gate.** The Coder's on Windows, and the Reviewer's independently in a fresh clone of
  `e4694ca` (Google Chrome 158.0.8127.109; no device attached): `pnpm typecheck` exit 0;
  `pnpm lint` exit 0; `pnpm format:check` clean; `pnpm test` 105 files, 8 356 tests;
  `pnpm test:golden` headless 259 passed and 2 skipped (`chromium` 90, `platform` 22, `media` 147
  passed and 2 skipped); the headed run of the three projects with `--workers=2` 259 passed and 2
  skipped. Browser tests: 261 = 90 + 22 + 149, where 149 = 24 + 34 + 7 + 18 + 50 + 16 (the new
  `prepared-audio.spec.ts`); the 2 skipped are the phone cases. *(The Reviewer corrected the
  Coder's "old 245": stage 3.5's 245 already counted the 2 skipped, so the spec adds 16.)*
- **Mutations.** The Reviewer's, in the fresh clone: 34, every one of *M*'s list among them, all
  killed but M22 (the resampler's per-phase coefficient normalisation removed: a constant then
  deviates by up to 6e-6, inside RS5's 1e-4), judged equivalent under the plan, not a test gap.
  Earlier, the Coders': C5 27 (one survivor, removing `stopIfAborted` after `cache.begin`,
  behaviourally equivalent), C6 32, all killed.
- **RS5 and RS8 (C2).** Every rate of T1's list meets RS5; the tightest margin is about 12 dB.
  Taps: 64 up to 64 000 Hz, 88 at 88 200 Hz, 96 at 96 000 Hz, 192 at 192 000 Hz, 384 at
  384 000 Hz (even numbers within `ceil(rate / 1 000)`). RS8, Node 26.12.1 on the development
  machine, five runs each: stereo 44.1 to 48 kHz at 61, 53, 42, 43, and 44 times real time
  (target 20); stereo 192 to 48 kHz at 17, 18, 20, 17, and 22 times real time (no target), about
  2.5 times 44.1 kHz's cost by the medians, against *P*'s inferred "about three times".
- **In Chrome (C7, T8).** The prepared files: `audio-aac` `N` = 49 041 against 48 000 made
  (difference 1 041, AT3's bound 1 115), `video-h264-aac` 92 160 against 91 200 (960, bound
  1 024): **AT3 holds**. The tones' RMS within 0.00013 of the generated tone's (asserted within
  0.0005, the bound T8 measures on Windows) and their frequency within 0.0008 Hz (asserted within
  1 Hz, the plan's number); the mono track's left equal to its right; the onset in the prepared
  files at frame 491 (`audio-aac`, 451 input frames at 44.1 kHz) and 451 (`video-h264-aac`).
  `t0` = 0 and an onset of at most 1 024 input frames asserted for both (AT2 as amended).
- **AT0's checks 1 to 3 (C7, recorded, not asserted).**

  | Fixture | (1) largest \|x\|, frames 0 to 450 | Onset | (2) last frame with \|x\| ≥ 0.01 (made) | (3) phase delay against the generator |
  |---|---|---|---|---|
  | `audio-aac` | 0.007485 | 451 | 44 099 (44 100) | about 0 modulo the period (100.224 against 100.227 frames) |
  | `video-h264-aac` | 0.007608 | 451 | 91 270 (91 200) | 0.0029 frames at 440 Hz (period 109.09), 54.5447 at 880 Hz (period 54.545): about 0 |

  **Reading, inferred, not established:** the lead region is a low-level ramp, its peak just
  under the 0.01 threshold, not leading silence; the tone is not shifted and ends at the made
  length. So the 451 frames look like the encoder attenuating the start in place, not a delay,
  which supports Q4.11 (A): nothing to trim. Checks 4 to 6 (CI's Linux Chrome, another encoder,
  a phone recording) were not run; Phase 9 stage 9.5 revisits Q4.11 with phone recordings.
- **Exit criteria, checked on disk by the Planner (2026-12-09)** with `git --no-pager diff
  6dee5f0 e4694ca`, `git --no-pager log`, the code, and the Reviewer's report; the Planner ran no
  build or test.
  - *Mono, 44.1 kHz, and 48 kHz fixtures give 48 kHz stereo of the expected count:* T8's
    `the job gives 48 kHz stereo of the length asked for, …` for `audio-aac` (mono, 44.1 kHz:
    `round(45 056 × 48 000 / 44 100)` = 49 041) and `video-h264-aac` (stereo, 48 kHz: 92 160);
    the counts above from the gate's run. Holds.
  - *Any range equals the whole:* `source.test.ts` (500 seeded ranges, Node) and T8's `200 seeded
    range reads …` per fixture (Chrome). Holds.
  - *Video without audio: no job, no error:* T8's `video-h264 has no audio: the check submits no
    job, a forced job answers none, and nothing is stored`. Holds.
  - *G18 (AAC priming and padding):* the plan decided it (AT1, amended for Q4.11 (A)); AT3 holds
    for both fixtures (above). Holds.
  - *G47 and G66 (CI's run of `86c8980`):* held since 2026-12-09 (§6).
  - *G37:* `prepared-audio-job.ts` asks the seam's `canDecode`, no capability check; G37 stays a
    known limit. Holds.
  - *O, pinned by T1 to T8:* the test files of *K* exist (`resampler.test.ts`, `channels.test.ts`,
    `pcm-format.test.ts`, `cache.test.ts`, `prepared-audio-cache.test.ts`,
    `prepared-audio-job.test.ts`, `source.test.ts`, `protocol.test.ts`, `mediabunny-input.test.ts`,
    `media`'s and `audio`'s `index.test.ts`, `prepared-audio-compat.test.ts`,
    `prepared-audio.spec.ts` with its 16 tests); the Reviewer's mutations (above) show the rules
    pinned. Holds, with the deviations D5 to D7 below.
  - *O, AT0 recorded and AT2 asserted, AT3 in Chrome:* above; `prepared-audio.spec.ts` asserts
    `t0Micros` 0 and `onsetFrame` at most `AAC_FRAME` (1 024). Holds.
  - *O, public additions exactly B:* the diff of `packages/media/src/index.ts` adds
    `createPreparedAudioSource` and the six types `MediaPreparedAudio`, `MediaPreparedAudioFailure`,
    `MediaPreparedAudioFailureCode`, `MediaPreparedAudioResult`, `MediaPreparedAudioSource`,
    `PreparedAudioSourceOptions`; `JobInputs` and `JobOutputs` gain `'prepared-audio'`
    (`jobs/protocol.ts`), `MediaJobWorkerOptions` `preparedAudioBudgetBytes`, and
    `MEDIA_JOB_DEFAULTS` `preparedAudioBudgetBytes` 2 147 483 648 and `preparedAudioTimeoutMs`
    600 000 (`jobs/host.ts`); `packages/audio/src/prepared-audio.ts` matches *B*'s audio part
    member for member. No file under `packages/core/`, `packages/engine/`, or
    `packages/platform/` changed, and `app-state` only by its new test. T7 compiles (the gate's
    `pnpm typecheck`). Holds.
  - *O, the thumbnail cache counts and evicts only `thumb1-` files:* the diff of `cache.test.ts`
    rewrites only the case CP2 names (a `thumb0-` file kept, byte for byte, a `thumb1-` file
    evicted) and adds two cases (strangers neither counted nor evicted; empty files of other
    prefixes kept); no other existing case changed. Holds.
  - *O, in Chrome a cancelled preparation leaves no entry, no staged file, and no open
    `AudioDecoder`, and an entry being read is not evicted:* T8's cancel and partition tests.
    Holds, with D6.
  - *O, L:* the diff touches no `eslint.config.js`, `package.json`, `pnpm-lock.yaml`, tsconfig,
    Playwright configuration, CI workflow, or `tools/lint/` file. Holds.
  - *O, the gate reported headless and headed:* above. Holds. **CI's run of the head that carries
    this stage, green on Linux Chrome as the user reports: not yet; the commits are not pushed.**
- **Decisions and deviations taken in the sessions, for the user's confirmation** (none
  loosens an assertion; *2026-12-09:* still awaiting the user's confirmation; the Orchestrator
  recommends confirming all as recorded; *2026-12-09, later:* **D1 to D7 confirmed by the user
  as recorded**):
  - **D1** `cache.test.ts`'s case `counts files it did not write, and not its own index`
    rewritten to CP1, as CP2 was amended (the Orchestrator's choice, §6).
  - **D2** Session C5's Coder bounded three unbounded `while (…) await Promise.resolve()` loops in
    existing tests at 1 000 iterations (no assertion changed) and added a test of the size of a
    resampler push.
  - **D3** `open` answers `not-prepared` for a malformed fingerprint, without taking a lock (RD1
    is silent). The Reviewer accepts it and notes that *B* says `not-prepared` means "the app
    submits the job", which would then fail `invalid-input`. The Planner records it as a
    decision: the app passes only fingerprints it computed (Phase 3 G56, Phase 5 stage 5.1), so
    the path is a programming error either way, and `not-prepared` keeps the failure codes *B*
    fixed.
  - **D4** The thumbnail cache's `get` on a disposed cache now checks the key first, so a
    malformed key there fails `invalid-key`, not `disposed`.
  - **D5** The reader's test of a platform `read` that throws expects a rejection, not
    `io-error`: a throw is misuse under the platform's results-not-rejections rule (architecture
    §13.1), not an I/O failure.
  - **D6** T8's cancel test submits 20 jobs and cancels 19 after seeded delays; the first runs to
    completion. T8 says 20 cancels.
  - **D7** RD6 (the reader in a worker) is tested only in Node; in Chrome the reader runs on the
    page. Stage 4.3's feeding worker is the first to read in a worker in Chrome.
- **Known gaps, with proposed placements** (the Reviewer's judgement findings, none a hard
  violation; the user confirms the placements, as in Phase 3; *2026-12-09:* still awaiting the
  user's confirmation; the Orchestrator recommends confirming all as proposed, G1 and G2 now
  resolved by Q4.13 (A) and Q4.14 (a), and G7 in session C8; *2026-12-09, step P2:* **G1 and G7
  closed by session C8, G2 closed by Q4.14 (a)'s ratification**; the placements of G3 to G6 and
  G8 to G10 still await the user, and the Orchestrator recommends confirming them as proposed;
  *2026-12-09, later:* **the user confirmed every placement as proposed**: G3, G4, and G6 known
  limits, G5 in Phase 9 stage 9.5, G8 in stage 4.2's plan (its criteria), G9 and G10 a
  clean-up in the next change that touches those files):

  | # | Gap | Proposed placement |
  |---|---|---|
  | G1 | Decoded chunks after the first are taken as back to back; their timestamps are not read, so a gap plays the later audio early and an overlap late (*P*) | **Q4.13**; *answered (A), 2026-12-09:* session C8 (AT1 as amended); **closed by C8** (`ce1c3d3`, `bd1d9f8`) |
  | G2 | A reader whose Web Lock request fails for any reason, in a context that has Web Locks, reads without a lock; PC3 allows that only where the context has none | **Q4.14**; *answered (a), 2026-12-09:* ratified, PC3 amended, no code change; revisited with Phase 3 G51 in [Phase 5](phase-5-playback-and-export.md) stage 5.1; **closed by the ratification** (`jobs/locks.ts` unchanged since `5860d30`) |
  | G3 | SM2: disposing the input when the seam's iterator closes is not pinned by a Node test | Known limit; **confirmed 2026-12-09** |
  | G4 | AJ7: the job settles before the `AudioDecoder` is freed (the iterator's `return()` is not awaited), so "no decoder open after the job settles" holds just after it; T8's cancel test polls and finds none open | Known limit; **confirmed 2026-12-09** |
  | G5 | AJ5 left out the resampler's coefficient table (now in AJ5 and *P*); a long file at a rate above 64 kHz that does not reduce recomputes coefficients for every frame and may reach the 10-minute timeout | AJ5 and *P* amended here; the time measured in [Phase 9](phase-9-android-app.md) stage 9.5; **confirmed 2026-12-09** (stage 9.5's criterion carries it) |
  | G6 | PC4 without Web Locks: an invalid entry is never deleted; a later put replaces it | Known limit, noted beside PC3 and in *P* here; **confirmed 2026-12-09** |
  | G7 | A negative or NaN duration from the seam throws a bare `RangeError` (from the length arithmetic) instead of failing the job `source-unavailable` | Stage 4.2's plan, as a fix in `media` (or Q4.13's session, if the user chooses (A) there); *2026-12-09: Q4.13 answered (A), so session C8 (AT1 as amended, T4)*; **closed by C8** (`ce1c3d3`; the duration's message made truthful in `bd1d9f8`) |
  | G8 | NaN samples pass through the resampler, as CH1 says ("values stay as decoded"), and spread over about one kernel of output | Stage 4.2's plan decides whether the mixer or the preparation sanitises them; **confirmed 2026-12-09** (stage 4.2's criteria carry it) |
  | G9 | Comments: rule tags in `resampler.test.ts` (line 91, `RS7`) and `prepared-audio-compat.test.ts` (lines 15 and 16); a two-line doc comment in `audio-samples.ts`; long doc comments in `prepared-audio-cache.ts`, `resampler.ts`, `media-check.ts`, and `audio-measure.ts` | A clean-up in the next change that touches those files; not a blocker; **confirmed 2026-12-09** |
  | G10 | `packages/audio/src/index.test.ts` line 27: the title says a source opens a reader that reads, but the test only opens and gets `not-prepared` | With G9; **confirmed 2026-12-09** |

- **Scratch.** The Reviewer's artifacts of the clone check are at `C:/tmp/rev41` (outside the
  repository); the clone `/c/git/_rev41` is to be deleted (on 2026-12-09 at step P it was no
  longer under `/c/git`).
- **What remains for Complete:** the user's answers to Q4.13 and Q4.14 (and any session they
  call for, with its gate and review), the user's confirmation of G1 to G10's placements and of
  D1 to D7, the push, and CI's run of the pushed head reported green on Linux Chrome by the user.
  *(2026-12-09, later: Q4.13 and Q4.14 answered and the commits pushed (`5860d30`). What
  remains: session C8 with its gate, the Reviewer's R2, the Planner's P2, the user's
  confirmation of G1 to G10's placements and of D1 to D7, the push of C8, and CI's run of the
  head carrying C8 reported green on Linux Chrome by the user.)*
  *(2026-12-09, step P2: C8, R2, and P2 done, below. What remains: the user's confirmation of
  the placements of G3 to G6 and G8 to G10 and of D1 to D7, the push of `ce1c3d3` and
  `bd1d9f8`, and CI's run of that head reported green on Linux Chrome by the user.)*
  *(2026-12-09, later: the placements and D1 to D7 confirmed by the user. What remains: the
  push of `ce1c3d3` and `bd1d9f8`, and CI's run of that head reported green on Linux Chrome by
  the user.)*

**Session C8, review R2, and step P2 (2026-12-09).** Q4.13 (A) and G7, committed locally on top
of `5860d30`, not pushed: `ce1c3d3` (the job places every chunk at its timestamp; G7's checks;
T4's added cases; `git rm` of the stray `apps/playground/src/media-fixtures/audio-measure.ts.new`)
and `bd1d9f8` (the remediation: three T4 cases pinning `e` after frames before time 0, the
duration's failure message made truthful, "is not a safe integer of microseconds of at least
0", and the comment on `DecodedAudioChunk.timestamp` in `audio-samples.ts` corrected from
"rounded" to "truncated" to whole microseconds).

- **What landed.** `packages/media/src/jobs/prepared-audio-job.ts` (AT1 as amended: `frameAt`,
  the magnitude rounded half up and the sign applied; `CHUNK_TIMESTAMP_TOLERANCE_FRAMES` = 1,
  exported from the module, not from `media`'s root; the duration and timestamp checks of G7)
  and its test (337 lines added, none removed: every existing T4 case unchanged);
  `src/audio-samples.ts`, one comment. Nothing else: `git --no-pager diff --numstat 5860d30
  bd1d9f8` lists those three files and the removed `.new` file; `jobs/locks.ts`,
  `prepared-audio.spec.ts`, `src/mediabunny-input.ts`, and every configuration file unchanged.
- **Gate.** The Coder's on `bd1d9f8`, Windows: `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; `pnpm test` 105 files, **8 387 tests**; `pnpm test:golden`
  headless and the headed run of the three projects with `--workers=2` each 259 passed and 2
  skipped of 261 (`chromium` 90, `platform` 22, `media` 147 passed and 2 skipped), no flaky test.
  The Reviewer's R2, in a fresh clone of `ce1c3d3`: `pnpm install` and the gate passed
  (`pnpm test` 8 384 tests, the three `bd1d9f8` cases not yet there); `pnpm test:golden`'s
  first run failed once on a start-up timeout of `engine-worker.spec.ts`'s `black-16x9` case
  (30 s, project `chromium`, which C8 does not touch), then passed, 259 passed and 2 skipped;
  the headed run 259 passed and 2 skipped. The timeout is recorded as a flake under load, as
  AGENTS.md *Environment* says (reported, no assertion or worker count changed; Phase 3 G65).
  `bd1d9f8`'s gate is the Coder's alone; it adds three test cases, one message, and one
  comment.
- **Mutations.** The Coder's in C8: 16, all killed. The Reviewer's R2: 18, *M*'s R2 list among
  them: 15 killed; M13 (the `duration < 0` check removed) equivalent in outcome, since a
  negative duration still gives `K` ≤ 0 and fails `source-unavailable` as "no frames"; M7 and
  M8 (the `e` bookkeeping after frames before time 0) survived `ce1c3d3`'s suite and are killed
  by `bd1d9f8`'s three cases (M7 by two, M8 by one), as the Reviewer checked. **R2's verdict:**
  no hard violation remains.
- **The tolerance.** Kept at one frame on the Reviewer's recommendation, from Mediabunny
  1.66.5's source (*P*, the timestamp-precision bullet: established for Chrome, inferred for
  other browsers, no Matroska or WebM fixture). No question for the user.
- **Exit criteria, checked on disk by the Planner at step P2 (2026-12-09)** with `git --no-pager
  diff --numstat 5860d30 bd1d9f8`, `git ls-files`, the code, the test file, and the Coder's and
  Reviewer's reports; the Planner ran no build or test.
  - *O, AT1's timestamp rule and G7's checks pinned by T4's added cases and R2's mutations:*
    the cases listed in T4 (as corrected at P2) are in `prepared-audio-job.test.ts`, under
    `chunks at their timestamps (AT1) at 48 kHz` and `a duration or a timestamp that is no whole
    number of microseconds (G7)`; the rounding is pinned elsewhere in the file by −5 000 µs at
    44.1 kHz (`44.1 kHz mono with a priming`: 221 frames dropped) and +5 000 µs (221 leading
    zeros); R2's survivors killed or equivalent (above). Holds.
  - *O, `jobs/locks.ts` and its test unchanged since `5860d30`:* no diff. Holds.
  - *O, no `audio-measure.ts.new` tracked:* `git ls-files` lists none. Holds.
  - *O, C8's gate reported headless and headed:* above. Holds.
  - *O, the head whose CI run closes the stage carries C8, and that run is green on Linux
    Chrome, as the user reports:* **not yet**; `ce1c3d3` and `bd1d9f8` are not pushed.
  - The stage's other criteria and *O*'s others: unchanged since step P (C8 touched only the
    job, its test, and one comment); T8's assertions in Chrome still hold in both gates, so the
    fixtures' prepared samples did not change. Hold.
- **Still awaiting the user** (the stage stays Implemented): the push of `ce1c3d3` and
  `bd1d9f8`; CI's run of that head reported green on Linux Chrome. CI's run of `5860d30` has not
  been reported either. Stage 4.1 is Complete on those, at the Planner's next check. *(The
  placements of G3 to G6 and G8 to G10 and deviations D1 to D7, listed here at P2, were
  confirmed by the user as proposed on 2026-12-09.)*

**Closing (2026-12-09).** The user pushed `ce1c3d3` and `bd1d9f8` with step P2's documents as
`da78591` ("Phase 4 document"), so `origin/main` and HEAD are `da78591`, and reported CI's run of
that head green (the repository's *Actions* page; no run id given). CI's run of `5860d30` was
never reported; `da78591`'s carries every commit of the stage. Checked on disk by the Planner at
`da78591`; the Planner ran no build or test.

- `git --no-pager merge-base --is-ancestor bd1d9f8 da78591` holds, and `git --no-pager diff
  --numstat bd1d9f8 da78591` lists documents only (`AGENTS.md`, this document, Phase 5, Phase 9,
  the roadmap, the architecture), so the code CI ran is the code of C8's gate and R2's review.
- *O, CI's run of the head that carries this stage, C8 included, green on Linux Chrome, as the
  user reports:* holds (`da78591`, the user's report of 2026-12-09).
- *O, `jobs/locks.ts` and its test unchanged since `5860d30`, and no `audio-measure.ts.new`
  tracked:* no diff from `5860d30` to `da78591`; `git ls-files` lists no such file. Hold.
- *O, `core`, `engine`, and `platform` unchanged, and L:* `git --no-pager diff --stat 6dee5f0
  da78591` over `packages/core`, `packages/engine`, `packages/platform`, `eslint.config.js`,
  `pnpm-lock.yaml`, every `*.json`, `tools/`, `.github/workflows`, and the Playwright
  configurations is empty. Hold.
- *O, AT1's timestamp rule and G7's checks:* `CHUNK_TIMESTAMP_TOLERANCE_FRAMES = 1` and its two
  comparisons in `prepared-audio-job.ts`; the test's blocks `chunks at their timestamps (AT1) at
  48 kHz` and `a duration or a timestamp that is no whole number of microseconds (G7)`. Hold.
- The stage's own criteria and *O*'s others: as checked at steps P and P2 (above), on code
  unchanged since `bd1d9f8`. Hold.

**Stage 4.1 is Complete (2026-12-09).** Carried: G3, G4, and G6 known limits; G5 in
[Phase 9](phase-9-android-app.md) stage 9.5; G8 in stage 4.2 (its plan's NF1); G10 in stage
4.2's session C5, which touches `packages/audio/src/index.test.ts`; G9 in the next change that
touches its files (none in stage 4.2's plan).

### 4.2 Shared mixer

- **Outcome:** one mixer that reads prepared PCM for the edit plan's audio segments, applies the
  gain envelopes, and sums the sources into a stereo bus. It runs unchanged in a worklet and in a
  worker (architecture §10.4).
- **Owner:** Coder.
- **Depends on:** 4.1, Phase 1 stage 1.4.
- **Exit criteria:**
  - Audio-level tests (architecture §14.2) check envelope values at sample positions, a fade's start
    and end, volume 0, 1, and 2, and the crossfade between two clips' embedded audio.
  - Mixing a range in one call or in many small chunks gives identical samples.
  - The mixer allocates nothing per chunk once running.
  - *Added 2026-11-30 (Q4.4 resolved with Phase 1 Q1.12 and Q1.14):* the gain applied at every
    sample equals `gainAt` from `@moviemaker/core` for the segment's envelope (equal-power
    crossfade, linear fades); the mixer derives no gain or interval from the project. A segment
    at a speed other than 1, and source times at or past the end of the asset's prepared audio,
    which for an audio asset is its probed duration, play silence. *(Reworded 2026-12-10 for
    Q4.17 (A); it read "source times at or past the asset's probed duration".)*
  - *Added 2026-12-09 (stage 4.1 G8, its placement confirmed by the user):* NaN samples pass
    through the resampler as decoded (stage 4.1 CH1) and spread over about one kernel of
    prepared output. This stage's plan decides whether the mixer or the preparation sanitises
    them, and a test pins the rule chosen: a NaN in a source never reaches the mixed bus. *(G7,
    the other gap once proposed for this plan, was closed by stage 4.1's session C8.)*
    *(2026-12-09, the plan below:* the mixer reads a non-finite source sample as 0, NF1.)*
  - *Added 2026-12-09 with the plan below:* the criteria of *J. Exit criteria added by the
    plan*.

#### Plan (2026-12-09): accepted as written (Q4.15, 2026-12-10); Q4.16 (a), Q4.17 (A), Q4.18 (a), and Q4.19 (a) answered as recommended (2026-12-10); *A*, *B*'s heading, MX4, MX7, ML1, *H* (session C2 runs; no session waits for a question), *I*, *J*, *K*, and *L* amended for them (2026-12-10); from R's findings on `2823fc8`, FD7 found not held and remediated by session C6, MX7's and *K*'s schedule key corrected to `plan.audio`, and *H* (C6, R2), *I*, and *K* (G1 to G6) amended (2026-12-10); the placements of G3 to G8 confirmed by the user, *K* annotated (2026-12-10, closing)

Drafted by the Planner on 2026-12-09 from ADR-0002 and ADR-0008; architecture §4, §7 (*Audio
segments*, *Gain envelopes*, *Time mapping*), §10.1, §10.2, and §10.4; `core`'s
`src/edit-plan/types.ts` (`AudioSegment`: kind, clip, asset, fingerprint, `[start, end)` on the
timeline cut at the movie's end, `mapping` with the stored `in`, `out`, and speed, `pitch`, and
`gain`; no probed duration), `gain.ts` (`gainAt(envelope, t)`, the level times each ramp's gain,
a `for…of` over the ramps), `audio-segments.ts` (a video clip's segment over its whole interval,
linear fades and equal-power ramps over its incoming and the following transition; music and
narration at speed 1, level the clip's volume times the track's, so up to 4), and
`src/timing/source-time.ts` (`toSourceTime`: `in + round((t − clipStart) × speed)`, limited to
`out − 1`); `audio`'s `src/prepared-audio.ts` and `index.ts` as stage 4.1 built them; `media`'s
`src/container.ts` (an audio asset's probed duration is its audio track's `computeDuration()`, a
video asset's its video track's); `audio`'s manifest, tsconfigs (the DOM library, as every
package but `core`), and lint rows (`@moviemaker/core` and `@moviemaker/platform` in its source;
`vitest` and `@moviemaker/platform/testing` added in its tests; no Node specifier). No external
documentation was needed: the stage uses no third-party or browser API (the `AudioWorklet` and
its global scope are stage 4.3's, whose plan checks them). Rule tags (MF, MX, NF, FD, MT, ML)
are for this plan and its tests' titles; new code comments carry none.

##### A. Summary

`audio` gains the shared mixer in two parts. **The mixer** (`createAudioMixer`) is synchronous
and allocates nothing per call once running: `mix(plan, start, frames, into, source)` writes
the 48 kHz stereo bus of output frames `[start, start + frames)` into the caller's buffer,
reading each audio segment's prepared frames from a synchronous `MixSource` and applying
`gainAt` at every frame. It uses no DOM, Web Audio, `AbortSignal`, timer, or promise and does
not import `media`, so stage 4.3's `AudioWorklet`, whose `process` cannot await, and the export
worker run it unchanged. **The feed** (`createMixFeed`) is the asynchronous part, over `audio`'s
`PreparedAudioSource`: it opens one reader per fingerprint and holds it while a segment ahead
needs it, reads for a range of the timeline the source frames every audible segment needs,
reports a reader's failure once as an issue (its segments play silence), and is itself a
`MixSource`. Export (Phase 5 stage 5.4; *corrected at step P, 2026-12-10: stage 5.3, the
export controller, which mixes in chunks*) calls `fill` then `mix` per chunk; stage 4.3's feeding
worker calls `fill` ahead of the playhead and carries what it holds to the worklet, whose ring
buffer is the worklet's `MixSource` (Q4.16 (a)). Frames map to timeline and source time in
integers (MF). A segment at a speed other than 1 plays silence, and so do source frames outside
its stored range and past the prepared file's end (Q4.17 (A)). A non-finite source sample is
read as 0 (G8, NF1). The bus is clipped to [−1, 1] (Q4.18 (a)). No dependency, configuration,
entry point, schema, or `media` change (*G*); `core` changes only in `gainAt`'s loop over the
ramps, made an indexed loop with its behaviour and tests unchanged (Q4.19 (a), session C2);
Q4.17 (A) asks nothing of it. The public additions are *B*, accepted as written (Q4.15,
2026-12-10).

##### B. Public interface (accepted as written, Q4.15, 2026-12-10)

```ts
// ===== @moviemaker/audio root, stage 4.2 additions =====
import type { EditPlan, Fingerprint } from '@moviemaker/core';

/** What the mixer and the feed read: an edit plan, or its audio segments alone. */
export type MixPlan = Pick<EditPlan, 'audio'>;

/** A synchronous source of prepared frames; it never waits. */
export interface MixSource {
  /** Copies interleaved stereo frames [start, start + frames) of `fingerprint`'s prepared audio
   *  into `into` from index 0 and returns how many it holds, contiguously from `start`; the mixer
   *  plays the rest as silence and counts them missing. Writes nothing past 2 × frames. */
  pull(fingerprint: Fingerprint, start: number, frames: number, into: Float32Array): number;
}

export interface AudioMixer {
  /** Overwrites into[0, 2 × frames) with the bus of output frames [start, start + frames),
   *  frame k being timeline time k / 48 000 s. Returns the number of source frames `source`
   *  did not hold (0 when fed in time). */
  mix(plan: MixPlan, start: number, frames: number, into: Float32Array, source: MixSource): number;
}
export function createAudioMixer(): AudioMixer;

export type MixFeedIssueCode = Exclude<PreparedAudioFailureCode, 'aborted'>;
export interface MixFeedIssue {
  readonly code: MixFeedIssueCode;
  readonly fingerprint: Fingerprint;
  readonly message: string;               // for logs, never UI text
}
export interface MixFillResult {
  readonly aborted: boolean;
  /** Fingerprints whose reader failed during this fill, each reported once until `reopen`. */
  readonly issues: readonly MixFeedIssue[];
}
export interface MixFeed extends MixSource {
  /** Reads what every audible segment of `plan` needs for output frames [start, start + frames),
   *  replacing what the feed held. Rejects only on misuse (FD6). */
  fill(plan: MixPlan, start: number, frames: number,
       options?: { readonly signal?: AbortSignal }): Promise<MixFillResult>;
  /** Forgets a failure, so the next fill opens the fingerprint again (after its preparation). */
  reopen(fingerprint: Fingerprint): void;
  /** Closes every reader; idempotent; a fill after it rejects. */
  close(): void;
}
export interface MixFeedOptions {
  /** The most frames one fill covers: a positive safe integer; default 480 000 (10 s). */
  readonly maxFrames?: number;
}
export function createMixFeed(source: PreparedAudioSource, options?: MixFeedOptions): MixFeed;
```

The existing exports are unchanged. The mixer's buffer allocator is injected only through an
internal factory (`createAudioMixerWith`, exported from its module, not from the root), as
`media`'s `createFrameSourceWith` is, so the public shape names no test hook.

##### C. Frames and time (MF)

- **MF1** Output frame `k` (a non-negative safe integer) is at timeline time `k × 125 / 6` µs
  exactly (1 / 48 000 s, `MIX_SAMPLE_RATE`). Its gain time `t(k)` is that time rounded half up
  to whole microseconds, `floor((125 × k + 3) / 6)` (computed as MF4 says), because `gainAt`
  takes `Micros` (ADR-0003).
- **MF2** A segment `[start, end)` covers the output frames whose exact time lies in it:
  `[K0, K1)`, `K0 = ceil(6 × start / 125)` and `K1 = ceil(6 × end / 125)`. The gain time of a
  covered frame lies in `[start, end]`.
- **MF3** At speed 1, covered frame `k` reads source frame `k + Δ`, with `Δ` the signed value
  `6 × (in − start) / 125` rounded half up (toward +∞), so the frame read is within half a frame
  (about 10 µs) of the source position at frame `k`'s exact time, which `toSourceTime` gives to
  the microsecond. The segment's source window is `[Fin, Fout)`, `Fin` and `Fout` being `6 × in
  / 125` and `6 × out / 125` rounded half up; a source frame outside it plays silence, as
  `toSourceTime` keeps inside `[in, out)`.
- **MF4** Every value above is computed exactly in integers for times up to
  `Number.MAX_SAFE_INTEGER` µs, without a product beyond 2^53 (BigInt or a quotient and
  remainder, as `core`'s `frameTime`), and depends only on `k` and the segment, never on how a
  range is divided into calls.
- **MF5** These are internal to `audio` (`src/mix-frames.ts`); nothing in `core` changes for
  them.

##### D. The mixer (MX) and non-finite samples (NF)

- **MX1** `mix` overwrites `into[0, 2 × frames)` and nothing else; a frame no segment covers is
  0 on both channels.
- **MX2** A frame's bus value is the sum, in the plan's segment order, of `gainAt(segment.gain,
  t(k))` times the segment's source sample, the same gain on both channels, accumulated in double
  precision, then clipped (MX6), then stored as a 32-bit float. The mixer derives no gain or
  interval from anything but the segment (the stage's criterion).
- **MX3** A segment whose `mapping.speed` is not exactly 1 plays silence and is never pulled
  (Phase 1 Q1.14; Phase 8 prepares other speeds). `pitch` is not read: at speed 1 it changes
  nothing.
- **MX4** Source frames outside the window (MF3) are not pulled; frames the source does not hold
  are silence, counted in `mix`'s result. Frames past a prepared file's end are the reader's
  zeros (stage 4.1 RD2), so source times at or past the end of the prepared audio play silence
  (Q4.17 (A): a segment carries no probed duration, and `core`'s plan types are unchanged).
- **MX5** Mixing a range in one call or in any division of it into calls gives bit-identical
  output: a frame's value depends only on `k`, the plan, and the source's samples (MF4, MX2).
- **MX6** Each bus sample is clipped to [−1, 1] after the sum (Q4.18 (a)); a value within it is
  unchanged.
- **MX7** No allocation per call once running (the stage's criterion): `createAudioMixer`
  allocates its scratch buffers (a pull block of 4 096 interleaved frames and a double
  accumulator); the first `mix` of a plan's `audio` array builds that array's schedule (per
  segment `K0`, `K1`, `Δ`, `Fin`, `Fout`, and whether it is at speed 1) and keeps it, keyed on
  that array (`plan.audio`), not on the plan object; the compiler memoises its plan
  (architecture §7), so an edit allocates once. *(Amended 2026-12-10 from R: it said the
  schedule is kept for the plan object; the code keys it on `plan.audio`, which *B*'s `MixPlan`
  makes the only part read.)* `mix` uses indexed loops and
  no closure, iterator, spread, array or object literal, `subarray`, or `slice`; a range longer
  than the block is mixed block by block. `gainAt` is called per frame and segment; its loop
  over the ramps is an indexed loop, so it creates no iterator (Q4.19 (a), session C2).
- **MX8** `mix` throws a `RangeError`, a programming error as stage 4.1's RD5, for a `start` or
  `frames` that is not a non-negative safe integer, a range ending beyond the frame of
  `Number.MAX_SAFE_INTEGER` µs, or an `into` shorter than `2 × frames`; `frames` 0 does nothing
  and returns 0. It never throws for a plan's values (validated plain data, architecture §7) and
  never mutates a plan.
- **NF1** (G8) A source sample that is not finite (NaN, +∞, −∞) is read as 0 before its gain, so
  no NaN or infinity reaches the bus whatever the gain (∞ × 0 would be NaN). **The mixer, not
  the preparation, removes them:** a `pcm1` file's sample values are not checked when it is
  opened (stage 4.1 PF2 checks the header and the size), so a damaged or hand-made file can hold
  them whatever the preparation does; stage 4.1's CH1 ("values stay as decoded") and `pcm1`'s
  name and version stay. A NaN in decoded audio spreads over about one kernel of prepared frames
  (G8), so it plays as about 1.3 ms of silence (*K*).

##### E. The feed (FD)

- **FD1** `fill(plan, start, frames)` takes the segments at speed 1 that cover a frame of the
  range and reads, for each, the part of its source window the range needs (MF3), one `read` per
  segment, in plan order, into a buffer of the feed; it then holds those windows, replacing what
  it held. `pull(fingerprint, start, …)` copies from the window of that fingerprint that holds
  the most frames from `start`, so held windows stay usable under a new plan whose source ranges
  are the same (a volume edit).
- **FD2** One reader per fingerprint, opened by the first fill that needs it
  (`PreparedAudioSource.open`, with the fill's signal) and shared by every segment of that
  fingerprint; one reader's reads are sequential.
- **FD3** After a fill, a reader is closed when no segment of its fingerprint ends after the
  fill's last frame; a later fill that needs it opens it again (a seek back). `close` closes
  every reader.
- **FD4** An `open` or a `read` that fails `not-prepared`, `invalid`, or `io-error` marks the
  fingerprint failed: its reader, if open, is closed; its windows in this fill are zeros, held
  (silence, not missing); the fill's `issues` lists it once. Later fills skip it, with no issue
  and no open, until `reopen(fingerprint)`; the app reopens it when the preparation job it
  submitted is done (Phase 5 stage 5.1).
- **FD5** An abort of the fill's signal resolves `{ aborted: true, issues }`, holds nothing until
  the next fill, and marks no fingerprint failed (an aborted `open` or `read` is no failure);
  readers already open stay open.
- **FD6** Misuse rejects the fill with a `RangeError` or an `Error`: `frames` above `maxFrames`,
  numbers as MX8 refuses them, a fill while another runs, or a fill after `close`.
  `createMixFeed` throws for a `maxFrames` that is not a positive safe integer.
- **FD7** One buffer of `2 × maxFrames` floats (3.84 MB at the default) per segment audible at
  once in a fill, allocated when first needed and reused by later fills. The feed's allocation
  per fill (the reader's promises and results) is allowed: MX7 binds the mixer only (stage 4.1
  RD6).
- **FD8** A range read in one fill or in several gives the same windows (stage 4.1 RD3: any
  range reads the same samples as the whole), so the feed and the mixer together are
  independent of chunking too.

##### F. Tests (MT)

Node and Vitest, in `packages/audio/src/`, with the test instructions' *Unit test style*. They
are the first audio-level tests, so they establish that level's conventions, which step P
writes into the test instructions. Fakes are local to each test file: a `PreparedAudioSource`
of computed samples (frame `n`, channel `c` of each fingerprint a distinct seeded value in
[−0.5, 0.5]; a chosen length; failures and delays on demand), counting its opens, reads, and
closes; and a `MixSource` over arrays. The oracle restates MF (in BigInt) and MX in the test,
summing each frame in plan order; outputs are compared bit for bit (`Object.is` per sample, the
failing frames collected in an array asserted to equal `[]`).

- **MT1** `mix-frames.test.ts`: MF1 to MF4 as tables and against BigInt over seeded values up
  to `Number.MAX_SAFE_INTEGER` µs, ties included (62.5 µs rounding to 63); `K0` and `K1`
  against a brute-force search; `Δ` within half a frame of the exact source position.
- **MT2** `mixer.test.ts`, plans built by hand: the gain at every frame equal to
  `Math.fround(gainAt(envelope, t(k)))` over a source of 1 (level at most 1); a fade-in's first
  frame 0 and its end 1, a fade-out's end 0; volume 0, 1, and 2, and 4 (a music clip at 2 on a
  track at 2), clipped by MX6 where the sum passes 1; the equal-power crossfade of two segments
  (`cos` out, `sin` in) and a one-sided one; overlapping music segments summed in plan order;
  speeds 0.5 and 2 silent and never pulled; frames before `Fin` and at or past `Fout` silent; a
  source holding fewer frames (silence, the missing count); NF1, NaN, +∞, and −∞ at chosen
  frames under gains 0, 1, and 2 (the bus finite everywhere and equal to the oracle with those
  samples as 0); MX5 over 200 seeded divisions, with one-frame calls and boundaries at `K0`,
  `K1`, ramp ends, and the 4 096-frame block; MX1, MX6 (±1 exactly and beyond), MX8's errors; a
  deeply frozen plan; MX7 through `createAudioMixerWith`: after a plan's first `mix`, 10 000
  calls with that plan call the injected allocator no more and pass the same scratch object to
  `pull`, and a second plan builds its schedule once.
- **MT3** `mix-feed.test.ts`: FD1 to FD8: one open per fingerprint whatever its segments; two
  segments of one fingerprint at different source ranges; a reader closed after its last
  segment and opened again on a seek back; `not-prepared`, `invalid`, and `io-error` on open and
  on read (silence held, one issue, no open until `reopen`, then one); an abort before a fill,
  during an open, and during a read; FD6's rejections; buffers reused; a range filled whole and
  in parts holding the same windows.
- **MT4** `mix-plan.test.ts`: plans compiled by `core`'s `createCompiler` from projects built in
  the test: two video clips with audio and a 1 s transition (the crossfade between two clips'
  embedded audio, the stage's criterion), a third clip at speed 2, and a music clip with fades on
  a track; fed by `createMixFeed` over the fake source and mixed in 10 s calls and in 128-frame
  calls with fills of other sizes: identical, and equal to the oracle.
- **MT5** `index.test.ts`: the root exports exactly *B*'s additions besides the existing ones;
  G10's title corrected to what its test does.
- **MT6** No reference audio is committed: every expectation is computed.

##### G. Lint and registration (ML)

- **ML1** No change to `eslint.config.js`, `tools/lint/`, any `package.json`, `pnpm-lock.yaml`, a
  tsconfig, `vitest.config.ts`, a Playwright configuration, or CI: `audio`'s source imports only
  `@moviemaker/core`, which it declares and its lint row allows, and its tests `vitest` and
  `@moviemaker/core`; no Node or third-party specifier. A session that finds one of these must
  change stops and reports (Q4.19 (b), not chosen, would have been such a change).
- **ML2** `mix-frames.ts` and `mixer.ts` import only `@moviemaker/core` and each other, and use
  no DOM, Web Audio, `AbortSignal`, timer, or promise: a review convention (TypeScript gives
  `audio` the DOM library, and lint checks imports, not globals), checked by R. The feed may use
  `AbortSignal` and promises.

##### H. Sessions

As stage 4.1's: one local commit per session (`Phase 4 stage 4.2 Cn: …`), never pushed by a
session; `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` in each; no rule tags in
comments; a long session commits what holds and reports. Run every command from
`/c/git/easy-movie-maker` in Git Bash.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 (`861ba66`) | MF: frame arithmetic | new `packages/audio/src/mix-frames.ts`, `mix-frames.test.ts` | `pnpm exec vitest run --project audio` | — |
| C2 (`a76abca`) | `core` (Q4.19 (a)): `gainAt`'s `for…of` over the ramps made an indexed loop over `envelope.ramps`, in the same order, so the product and its floating-point result are unchanged; nothing else in `core` changes (Q4.17 (A) asks nothing of it) | `packages/core/src/edit-plan/gain.ts` only; `gain.test.ts` and every other test unchanged | `pnpm exec vitest run --project core`: every existing case passing, `gain.test.ts` unchanged; `git --no-pager diff --stat HEAD~1` lists `gain.ts` alone | — |
| C3 (`9e9ddd6`) | MX, NF: the mixer | new `packages/audio/src/mixer.ts`, `mixer.test.ts` | `--project audio` | C1, C2 |
| C4 (`5934aa5`) | FD: the feed | new `packages/audio/src/mix-feed.ts`, `mix-feed.test.ts` | `--project audio` | C3 |
| C5 (`2823fc8`) | Exports, MT4, G10, and **the gate** | `packages/audio/src/index.ts`, `index.test.ts`; new `mix-plan.test.ts` | the gate (AGENTS.md *Definition of done*, step 4, since the mixer changed): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and `pnpm test:golden` headless, each with what it printed and its counts; no headed run, since no browser code changes | C3, C4 |
| R (`2823fc8`, in two parts, 2026-12-10) | Reviewer: a fresh clone of C5's commit | — | `pnpm install` and the gate; ML2 and C2's indexed loop (no `for…of`, behaviour unchanged) by reading; at least 15 mutations, each killed: MF1 rounded down; `K0` as a floor; `Δ` rounded toward zero, and off by one; `Fout` inclusive; MX3's speed check removed; one gain per block, not per frame; the gain at the exact, unrounded time; the sum's order reversed; NF1 removed; NF1 applied after the gain; MX6 removed, and at 0.999; a pull one frame short; the missing count dropped; FD2 one open per segment; FD3's close removed; FD4 retrying every fill, and reporting every fill; FD5 marking an aborted fingerprint failed; FD6's `maxFrames` check removed; a scratch buffer allocated in `mix` | C5 |
| C6 | Remediation of R's G1 and G2 (*K*). **FD7 as written, no rule changed:** a fill reads into at most M buffers of `2 × maxFrames` floats, M being the largest number of its reads (FD1) whose output frames include one same frame, so at most its segments audible at once; reads whose output frames are disjoint share a buffer, each at its own offset in it (its first output frame's distance from the fill's start), assigned before reading, the reads still one per segment in plan order (FD1); a buffer is allocated when first needed and reused by later fills, so the feed never holds more than the largest M of any fill since it was created; `close` drops them, as a closed feed has no later fill (FD6). `pull`'s answers and every other FD rule and test unchanged. Tests (MT3, FD7): sequential short clips in one fill (five 200-frame segments in a 1 000-frame fill: one buffer, each window held bit for bit); three segments of which at most two overlap (two buffers); many fills over a plan of sequential clips (the distinct buffers seen never more than the fills' largest M); the existing two-at-once case kept. **G2** (test instructions, *Unit test style*): `mixer.test.ts` and `mix-feed.test.ts` import the root's exports, types included (`createAudioMixer`, `AudioMixer`, `MixPlan`, `MixSource`, `createMixFeed`, `MixFeed`, `MixFillResult`, the `PreparedAudio*` types), from `./index`; names no `index` exports (`createAudioMixerWith`, `MixerAllocator`, `MAX_MIX_FRAME_END` and the other `mix-frames` helpers) stay imported from their modules; no assertion changes | `packages/audio/src/mix-feed.ts`, `mix-feed.test.ts`, `mixer.test.ts` | **the gate** (AGENTS.md *Definition of done*, step 4, since the mixer's package changed): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and `pnpm test:golden` headless, each with what it printed and its counts; no headed run, since no browser code changes | R |
| R2 | Reviewer: a fresh clone of C6's commit | — | `pnpm install` and the gate; G2's imports and `close` dropping the buffers by reading; mutations, each killed: one buffer per read (`2823fc8`'s behaviour); every read in one buffer, overlapping ones included; a shared buffer's read at offset 0; a new buffer per fill | C6 |
| P | Planner: the exit criteria on disk; documents | architecture §4 (`audio`'s entry point bullet), §10.4 as built (§7 unchanged: Q4.17 (A)); `.github/instructions/architecture-docs.instructions.md` (its callout's list of existing code); the test instructions (*Audio tests*, new, from MT; *Test levels*' audio row; the opening callout); the glossary (*Mixer*, *Bus* if the documents need them); `AGENTS.md` (*Current phase* and its list of what exists as code; *Definition of done* step 3's audio tests); the roadmap; [Phase 5](phase-5-playback-and-export.md) stages 5.1, 5.2, and 5.4 (`reopen` after preparation, the feed in the playback and export controllers); this document | R2 |

No session waits for a question (Q4.15 to Q4.19 answered on 2026-12-10). C1 and C2 may run now,
in either order (their files are disjoint); C3 needs C1 and C2; C4 needs C3; C5 needs C3 and C4.
**C5 owns the stage's definition-of-done gate**; R re-runs it in a fresh clone; P runs no build.
Stage 4.2 is Complete when every criterion holds on disk and CI's run of a pushed head carrying
it is green, as the user reports. *(2026-12-10: C1 to C5 committed locally, `861ba66` to
`2823fc8`; R ran on `2823fc8` in two parts and found G1 to G6 (*K*). **C6 remediates G1 and G2
and owns the gate** over the integrated change; R2 re-runs it in a fresh clone of C6's commit;
P follows R2. The placements of G1 to G6 await the user.)* *(2026-12-10, step P: C6 committed
(`371ade5`), R2 and P done; G1 and G2 closed by C6; G7 and G8 added from R and the gate runs
(*K*); the stage is Implemented (*Result*).)* *(2026-12-10, closing: the user confirmed the
placements of G3 to G8, pushed the six sessions with the documents as `69b7b07`, and reported
CI's run of it green; the stage is Complete (*Result*, *Closing*).)*

##### I. Shared files (hotspots)

`packages/core/src/edit-plan/gain.ts` (C2 only; under Q4.17 (A) `types.ts`, `audio-segments.ts`,
and their tests are unchanged); `packages/audio/src/mixer.ts` (C3; C4 imports `MixSource`'s type
from it and does not edit it); `packages/audio/src/index.ts` and `index.test.ts` (C5 only);
`packages/audio/src/mix-feed.ts` and `mix-feed.test.ts` (C4, then C6); `mixer.test.ts` (C3,
then C6's imports only).

##### J. Exit criteria added by the plan

- MF1 to MF5, MX1 to MX8, NF1, and FD1 to FD8 are pinned by MT1 to MT5, and R's mutations are
  killed.
- `audio`'s root adds exactly *B*; `media`, `engine`, `platform`, `app-state`, and the
  playground are unchanged; `core` is unchanged but for C2's indexed loop in `gain.ts`
  (Q4.19 (a)), with every existing `core` test passing unchanged.
- ML1 holds, and ML2 by R's reading.
- The gate is reported, and CI's run of the head that carries this stage is green, as the user
  reports.

##### K. Edge cases and known limits

- A source frame is within half a frame (about 10 µs) of `toSourceTime`'s position (MF3), so a
  video clip's sound and picture agree to that.
- A plan's `audio` array is scheduled once (MX7): every edit makes a new plan, so the mixer
  allocates once per edit, not per call, as long as its caller passes one `audio` array per edit
  (G3). *(Amended 2026-12-10 from R: it said "a plan object".)*
- A segment at a speed other than 1 is silent with no diagnostic: the plan states the speed, the
  UI's notice is Phase 6's, and Phase 8 prepares other speeds.
- Narration segments are mixed as music segments; ducking is not in the envelopes (architecture
  §7).
- Q4.17 (A): a video asset whose audio track outlasts its video track plays that audio
  past its probed (video) duration in a clip whose range goes beyond it, which the compiler
  already reports `beyond-source`; the renderer, whose video layer carries no probed duration
  either, likewise draws from what the decoded stream holds.
- A NaN decoded in a source plays as about 1.3 ms of silence (G8, NF1).
- Q4.18 (a): a loud sum distorts as hard clipping, the same in preview and export; a
  limiter would be a feature (Phase 8, if wanted).
- The feed's memory is 3.84 MB per segment audible at once at the default `maxFrames`.
- MX7's test proves that the mixer makes no buffer per call; it cannot see an object the
  JavaScript engine allocates on its own (an iterator in unoptimised code), which MX7's coding
  rule and C2's indexed loop in `gainAt` avoid and R checks by reading (Q4.19 (a)).
- `gainAt` runs per frame and segment, `sin` or `cos` in a crossfade: cheap in Node; its cost in
  a worklet is measured in stage 4.3.
- For stage 4.3: `core`'s root also re-exports its project-file module, which imports Zod; its
  `sideEffects: false` lets a bundler drop it, but a worklet module loaded unbundled (the Vite
  dev server) would evaluate it, and Zod probes `new Function` (Phase 6 Q6.5). `AbortSignal` is
  not assumed in an `AudioWorkletGlobalScope`; only the feed uses it.
- *2026-12-10, R's findings on `2823fc8` (C1 to C5), with proposed placements, **confirmed by
  the user on 2026-12-10** (G3 to G6; G1 and G2 closed by C6):*
  - **G1** FD7 not held: `mix-feed.ts` takes a new buffer index for every read of a fill
    (`bufferAt(buffersUsed)`), so sequential clips in one fill each cost `2 × maxFrames` floats
    (3.84 MB at the default) and the buffers stay until the feed is dropped; FD7 and this list
    bound them by the segments audible at once. Remediated by session C6 (*H*), FD7 unchanged.
    **Closed by C6 (`371ade5`, step P, 2026-12-10).**
  - **G2** `mixer.test.ts` and `mix-feed.test.ts` import the root's exports from their modules,
    against the [test instructions](../../.github/instructions/tests.instructions.md), *Unit
    test style*. Remediated by session C6. **Closed by C6 (`371ade5`, step P, 2026-12-10).**
  - **G3** For stage 4.3's criteria: `pull` answers contiguously from `start` (*B*), so the
    worklet's `MixSource`, its ring buffer, holds for each fingerprint a contiguous run of source
    frames from the play position, or what plays depends on how chunks fall (MX5 holds only over
    a source that answers alike for any division); and the worklet keeps one `MixPlan` object,
    so one `audio` array, per edit, since a new array per chunk builds a schedule per chunk
    (MX7).
  - **G4** The mixer trusts `pull`'s return: a count above `frames`, negative, fractional, or
    NaN gives a wrong missing count. A clean-up (a clamp, or the contract restated) in the next
    change that touches `mixer.ts`, stage 4.3's at the latest, whose ring buffer is the second
    `MixSource`.
  - **G5** The source-window cut is written twice, in `mixer.ts`'s `buildSchedule` and
    `mix-feed.ts`'s `planNeeds`, which must agree (the feed reads what the mixer pulls). A
    clean-up into `mix-frames.ts` in the next change that touches both; not C6.
  - **G6** FD3 keeps a reader open one fill longer when a segment of it ends exactly at the
    fill's end (its last covered frame is the fill's last frame, and its end is after that
    frame, as FD3 is worded); a test pins it. A known limit: the next fill closes it.
- *2026-12-10, step P, from R's reading and the gate runs, with proposed placements,
  **confirmed by the user on 2026-12-10** (G8 as proposed, not an alternative):*
  - **G7** `mix-frames.ts` opens with a two-line comment where the repository's comments are
    one short line. A clean-up with G5's, which moves code into the same file.
  - **G8** The default Vitest timeout of 5 s per test (`vitest.config.ts` sets one only for
    `lint-rules`) is too tight under the full suite's load for the random-walk cases of `core`'s
    `src/edit-plan/compile.test.ts` (*a random walk of skeleton commands, compiled after every
    applied command*) and `media`'s `src/jobs/prepared-audio-job.test.ts`, *holds about one
    chunk and one output block however long the track is*: about 0.5 to 0.7 s each alone, 6 to
    10 s in a full `pnpm test` on the 14-core development machine, so they timed out in four of
    the last five full runs (the Coder's at C5 and C6, R2's), and passed on a re-run or alone.
    No stage 4.2 file is among them, and no assertion failed. **Proposed:** the next change
    that touches either file gives those tests an explicit, generous timeout (Vitest's third
    argument to `it`, 30 s), changing no assertion; until then a gate that fails only by these
    timeouts is re-run and reported with both runs, as AGENTS.md *Environment* says of browser
    runs under load (report, never loosen an assertion). Alternatives for the user: that change
    now, as one test-only commit before stage 4.3's sessions; or a `testTimeout` for every
    project in `vitest.config.ts` (a configuration change, which ML1 keeps out of this stage).

##### L. Not in stage 4.2

The worklet processor, the ring buffer and its two transports as the worklet's `MixSource`, the
feeding worker's loop, its read-ahead distance, seek's flush, and plan changes during playback,
and the COOP and COEP headers (4.3; Q4.2, Q4.16 (a)); the preview clock (4.4); connecting `media`'s
reader to the feed and calling `reopen` after preparation in `app-state` (Phase 5 stage 5.1);
export's chunks and `AudioEncoder` (Phase 5 stage 5.4; *stage 5.3 at step P, 2026-12-10*); speed, pitch, time-stretch, and ducking
(Phase 8); G9's clean-up (none of its files changes here).

#### Result

**Implemented (2026-12-10; step P).** Sessions C1 to C6 are committed locally on top of
`origin/main` `da78591`, none pushed: C1 `861ba66`, C2 `a76abca`, C3 `9e9ddd6`, C4 `5934aa5`,
C5 `2823fc8`, C6 `371ade5` (HEAD). The stage is **not Complete**: *J*'s last criterion needs
CI's run of a pushed head that carries it, green, as the user reports; and the placements of G3
to G8 (*K*) are the user's.

- **What landed.** `audio`: `src/mix-frames.ts` (MF: the frame arithmetic, with
  `MAX_MIX_FRAME_END`, internal), `src/mixer.ts` (`createAudioMixer`, and the internal
  `createAudioMixerWith` and `MixerAllocator`), `src/mix-feed.ts` (`createMixFeed`), the root's
  exports (exactly *B*'s: `createAudioMixer` and `createMixFeed`, with the types `MixPlan`,
  `MixSource`, `AudioMixer`, `MixFeed`, `MixFeedIssue`, `MixFeedIssueCode`, `MixFeedOptions`,
  and `MixFillResult`), and their tests `mix-frames.test.ts`, `mixer.test.ts`,
  `mix-feed.test.ts`, `mix-plan.test.ts`, and `index.test.ts` (G10's title corrected, stage 4.1).
  `core`: `src/edit-plan/gain.ts` alone, `gainAt`'s loop over the ramps indexed (C2). C6
  (G1): a fill reads into at most as many buffers as it has reads covering one same output
  frame, reads that never overlap sharing a buffer at their own offsets; `close` drops them.
- **Gate (C5, the Coder's, on `2823fc8`).** `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; `pnpm test` 109 files, 8 667 tests; `pnpm test:golden` headless 259
  passed and 2 skipped (`chromium` 90, `platform` 22, `media` 147 passed and 2 skipped), only on
  the third attempt: the first two ran under heavy machine load (Photomatix and Docker Desktop
  running, WMI at 88 %; the user closed them) and failed on different tests each time
  (`platform.spec.ts:252`, the staged sweep; `engine-worker.spec.ts:105` and
  `capabilities.spec.ts:393`; then a 30 s timeout of `sources.spec.ts:114` that passed on
  re-run); a clean full run followed. Browser tests unchanged from stage 4.1: 261.
- **Review R (the Reviewer, a fresh clone of `2823fc8`, two parts).** Part B: the gate passed
  first time (109 files, 8 667 tests; 259 passed and 2 skipped, 4.3 min); 56 mutations, 55
  killed, one survivor judged equivalent (X09: NF1 testing `gain × sample` for finiteness, not
  the sample; the gain is always finite); 15 attacks passed (ranges near `MAX_MIX_FRAME_END`, 0
  and 100 segments, odd buffers, odd readers, NaN and infinities at volume 2, chunks of 1,
  4 097, and random sizes, shared plans; a fuzz of 3 000 random segments confirms that the
  mixer rightly needs no lower bound on the source window). Part A (reading): two hard
  findings, both closed by C6 (G2, test imports; G1, FD7, ruled a deviation from FD7's wording,
  not an open question); by judgement: `pull`'s `subarray` per call allowed (MX7 binds the
  mixer only, FD7), the duplicated window cut (G5), FD3's reader kept one fill longer (G6),
  `mix-frames.ts`'s two-line comment (G7), MX7's wording (amended to `plan.audio`), and MX5's
  dependence on a contiguous `pull` (G3). Its observation that `mix` trusts `pull`'s return is
  G4.
- **C6 (the Coder's gate on `371ade5`).** `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; the `audio` project 290 tests; `pnpm test` 109 files, 8 669 passed
  and 4 failed on the first run, every failure a 5 s timeout (G8), all passing on a re-run;
  `pnpm test:golden` headless 259 passed and 2 skipped in 1.9 min; 14 mutations, 13 killed, the
  survivor `close` no longer dropping its buffers (below).
- **Review R2 (the Reviewer, a fresh clone of `371ade5`).** `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; `pnpm test` 109 files, 8 673 tests, 8 671 passed and 2 failed,
  both random-walk cases of `core`'s `compile.test.ts` timing out at 5 s under the full suite
  (6 025 and 8 058 ms; the file alone passed, 57 of 57, those cases 0.5 to 0.7 s; G8);
  `pnpm test:golden` headless 259 passed and 2 skipped, first time. No finding on either axis. 17
  mutations of the buffer assignment, 16 killed; the survivor, `close` not dropping the
  buffers (the Coder's M6), cannot be observed from the tests the lint rules allow (no `node:*`
  in `audio`'s tests); the Reviewer saw it with a garbage-collector probe outside them and
  accepted it by reading. Four attacks passed: 1 000 random reads against an independent oracle
  of the buffer count, end-to-end touching reads, zero-length reads, and allocations counted
  equal to that count.
- **Counts.** 8 673 unit tests in 109 files at `371ade5`: 8 387 at stage 4.1's `bd1d9f8`, plus
  280 by C1 to C5 (8 667, the gate's count at `2823fc8`), plus 6 by C6, which the Planner
  counted in `git --no-pager diff 2823fc8 371ade5` (three new tests and a three-row table in
  `mix-feed.test.ts`); R2's run counted 8 673. The `audio` project has 290 (the Coder's count;
  4 before the stage). Browser tests: 261, unchanged.
- **Exit criteria, checked on disk by the Planner (2026-12-10)** with `git --no-pager diff
  da78591 371ade5`, `git --no-pager log`, the code, the test titles, and the reports above; the
  Planner ran no build or test.
  - *Envelope values at sample positions, a fade's start and end, volume 0, 1, and 2, and the
    crossfade between two clips' embedded audio:* `mixer.test.ts` (*gain at every frame*: every
    frame of 12 000 equal to `gainAt` at its rounded time; linear fade-in and fade-out; the
    equal-power and one-sided crossfades) and `mix-plan.test.ts` over plans compiled by `core`
    (*volumes 0, 1, and 2 of embedded audio*; *the equal-power crossfade between two clips'
    embedded audio*; *fades*). Holds.
  - *One call or many small chunks give identical samples:* `mixer.test.ts` (*independence from
    how a range is divided (MX5)*: seeded divisions, one-frame calls around every special frame)
    and `mix-plan.test.ts` (*the same samples in other chunks, with fills of other sizes*). Holds
    over a source that answers alike for any division, as the feed does (FD8); the ring buffer
    of stage 4.3 must too (G3).
  - *No allocation per chunk once running:* `mixer.test.ts` (*no allocation per call (MX7)*:
    the injected allocator not called in 10 000 calls after a plan's first `mix`, the same
    scratch passed to every `pull`), and `mixer.ts` read by the Planner: no closure, literal,
    iterator, spread, `subarray`, or `slice` in `mix`; `gainAt`'s loop indexed (C2). **Shown as
    far as this stage can:** in Node, through the injected allocator; in a worklet it also
    depends on the caller passing one `audio` array per edit, which stage 4.3 must keep (G3),
    and it cannot see an allocation the JavaScript engine makes on its own (*K*).
  - *The gain equals `gainAt`; a segment at a speed other than 1 and source times at or past
    the end of the prepared audio play silence:* `mixer.test.ts` (*gain at every frame*; *speed
    and the source window (MX3, MX4)*) and `mix-plan.test.ts` (*a segment at a speed other than
    1*; *source times past the end of the prepared audio*). **Shown by composition:** the
    tests read through fakes that give zeros past the end as `PreparedAudioSource` requires;
    `media`'s real reader does so by stage 4.1's RD2, pinned by its own tests, and `audio`
    cannot import it (Phase 0 Q0.8); [Phase 5](phase-5-playback-and-export.md) stage 5.1
    connects them.
  - *A NaN in a source never reaches the bus (G8 of stage 4.1):* NF1, `mixer.test.ts`
    (*non-finite samples read as 0*) and `mix-plan.test.ts` (*non-finite source samples*).
    Holds.
  - *J:* MF, MX, NF, and FD pinned by MT1 to MT5, R's and R2's mutations killed but the
    equivalent X09 and the unobservable M6, both accepted by reading; `audio`'s root adds
    exactly *B* (`index.ts`, `index.test.ts`); `media`, `engine`, `platform`, `app-state`, and
    the playground unchanged, `core` changed in `gain.ts` alone, with no test of `core` changed;
    ML1: no change to `eslint.config.js`, `tools/`, any manifest, the lockfile, a tsconfig,
    `vitest.config.ts`, a Playwright configuration, or CI; ML2: `mixer.ts` and `mix-frames.ts`
    import only `@moviemaker/core` and each other and use no promise, timer, or `AbortSignal`
    (R's reading and the Planner's). The gate is reported. Holds, but **CI's run of a pushed
    head carrying the stage**, not yet run.
  - *The outcome's "runs unchanged in a worklet and in a worker"* is not demonstrated by this
    stage: the mixer is written for it (ML2, MX7) and tested in Node; stage 4.3 runs it in an
    `AudioWorklet` and Phase 5 stage 5.3 in the export worker.
- **Remaining for Complete** (at step P): the user's confirmation of the placements of G3 to G8
  (*K*; recommended as proposed), the push of `861ba66` to `371ade5` with the documents, and
  CI's green run of that head, as the user reports. *(All three done on 2026-12-10: *Closing*.)*

**Closing (2026-12-10).** The user answered "ok" to the Orchestrator's recommendation, which
confirms the placements of G3 to G8 as *K* proposes them: G3 and G4 in stage 4.3's criteria (G4
at the latest there); G5 and G7 one clean-up in the next change that touches both `mixer.ts`
and `mix-feed.ts`; G6 a known limit; G8 an explicit timeout in the next change that touches
`compile.test.ts` or `prepared-audio-job.test.ts`, a gate failing only by those timeouts being
re-run and both runs reported meanwhile. The user pushed the six sessions with the documents as
`69b7b07` ("documents updates"), so `origin/main` and HEAD are `69b7b07`, and reported CI's run
of that head green (no run id given). Checked on disk by the Planner at `69b7b07`; the Planner
ran no build or test.

- `git --no-pager merge-base --is-ancestor 371ade5 69b7b07` holds, and `git --no-pager diff
  --numstat 371ade5 69b7b07` lists documents only (`AGENTS.md`, the architecture-docs and test
  instructions, the architecture, the glossary, the roadmap, this document, and Phase 5), so the
  code CI ran is the code of C6's gate and R2's review.
- *J, CI's run of the head that carries this stage, green, as the user reports:* holds
  (`69b7b07`, the user's report of 2026-12-10).
- The stage's own criteria and *J*'s others: as checked at step P (above), on code unchanged
  since `371ade5`. Hold, three of them as far as this stage can show them (above); the worklet
  and the worker runs belong to stage 4.3 and Phase 5 stage 5.3.

**Stage 4.2 is Complete (2026-12-10).** Carried: G3 and G4 in stage 4.3 (its criteria and
*Plan*); G5 and G7 in stage 4.3's session C1, which touches both files; G6 a known limit; G8 in
the next change that touches its test files (none in stage 4.3's plan).

### 4.3 Preview host

- **Outcome:** the mixer in an `AudioWorklet`, fed by a worker that reads prepared PCM ahead of the
  playhead through a ring buffer. A `SharedArrayBuffer` is used when the page is cross-origin
  isolated, otherwise chunks transferred over a `MessagePort` (architecture §10.4).
- **Owner:** Coder.
- **Depends on:** 4.2.
- **Exit criteria:**
  - The playground plays music without dropouts while scrubbing the picture.
  - Both transports work, selected at runtime.
  - Seek flushes the ring buffer and resumes at the new position.
  - *Added 2026-12-09 (Q4.2, answered as recommended):* the playground is served with COOP
    (`same-origin`) and COEP (`require-corp`) headers by `vite` and `vite preview`, so its pages
    and workers are cross-origin isolated and the `SharedArrayBuffer` transport is exercised; the
    `MessagePort` fallback stays tested in the same run (how it is forced is this stage's plan).
  - *Added 2026-12-09 (Q4.9, answered as recommended):* "plays music without dropouts" uses one
    in-house stereo 44.1 kHz AAC tone of about 20 s (about 0.3 MB), made by `pnpm fixtures:media`
    within Phase 3 Q3.4's limits; no MP3 fixture.
  - *Carried 2026-12-10 from stage 4.2 (G3 and G4, placements confirmed by the user on
    2026-12-10):* the ring
    buffer, the worklet's `MixSource`, answers `pull` for each fingerprint with a contiguous run
    of source frames from the requested start, so the bus does not depend on how render quanta
    fall (stage 4.2 MX5 holds only over such a source); the worklet keeps one `MixPlan` object,
    so one `audio` array, per edit, since a new array per render quantum builds a schedule per
    quantum (stage 4.2 MX7); and `pull`'s return is a whole number in `[0, frames]`, by a clamp
    in the mixer or by the ring buffer's contract and a test (G4, if no earlier change to
    `mixer.ts` closes it). The cost of `gainAt` per frame in a worklet is measured here (stage
    4.2 *K*). *(Wording, 2026-12-15, from R's finding: PT6 measures the cost of `mix` per
    128-frame call over the crossfade plan on the page's main thread with `performance.now()`,
    a proxy for the worklet, not a measurement in it.)*
  - *Added 2026-12-10 with the plan below:* the criteria of *M. Exit criteria added by the
    plan*.

#### Plan (2026-12-10): accepted as written (Q4.20 (a), 2026-12-11); Q4.21 (a), Q4.22 (a), Q4.23 (A), and Q4.24 (a) answered as recommended (2026-12-11); the "Not checked" paragraph, *A*, *B*'s heading, PG1 to PG3, FX1, FX2, LR2, *K* (no session waits for a question; the configuration C6 alone edits), and *M* amended for them (2026-12-11)

Drafted by the Planner on 2026-12-10 from ADR-0002 and ADR-0008; architecture §3, §4 (`audio`'s
tree line "shared mixer, AudioWorklet host", its one entry point, the lint tables), §10.3,
§10.4, §13.1, and §13.5; the answers Q4.2, Q4.9, and Q4.16 (a); stage 4.2's *B*, MX, FD, *K*,
and *Closing* (G3 to G8 placed); stage 4.1's D7 (the reader has run in a worker only in Node);
the code at `69b7b07`: `audio`'s `src/mixer.ts` (`createAudioMixerWith`, the schedule kept in a
`WeakMap` keyed on `plan.audio`, `addSegment` trusting `pull`'s count), `src/mix-feed.ts`
(`planNeeds`, the window cut written a second time, G5), `src/mix-frames.ts`, and `index.ts`;
`media`'s `createPreparedAudioSource` (`src/prepared-audio/source.ts`: Web Locks through
`jobs/locks.ts`, a reader per open), `startMediaJobWorker`; the playground's `vite.config.ts`
(no headers; `worker.format: 'es'`), its workers (`new Worker(new URL('./x.worker.ts',
import.meta.url), { type: 'module' })`), `media-jobs.worker.ts` and `media-jobs-check.ts` (the
page hook `moviemakerPlayground`, sessions, `prepareAudio`, page readers), `engine-view.tsx`
(the `capture(t)` hook), `package.json` (declares `core`, `engine`, `media`, `platform`; not
`audio`) and `tsconfig.json` (references the same four; no `vite/client` types),
`playwright.config.ts` (projects `chromium`, `platform`, `media` on Google Chrome),
`playwright.fixtures.config.ts`, `src/media-fixtures/generate.ts` (one `makeMp4` per fixture at
`QUALITY_MEDIUM`, tones 440 Hz and 880 Hz at 0.25) and `tests/media/generate.spec.ts` (rewrites
every module and the registry); `media`'s `src/fixtures/fixtures.test.ts` (its budget: 990 000
base64 characters a module, 4 950 000 in all, and the list of names); `eslint.config.js` (an
app may import every entry point; `tests/media/` allows `@playwright/test`, `node:fs`, and
`node:path`); CI (`.github/workflows/`: Chromium and Chrome installed with `--with-deps`).

**Checked on 2026-12-10 against current documentation:**
- MDN, `AudioWorkletProcessor.process()`: called on the audio rendering thread once per render
  quantum, today 128 frames, but "you must always check the size of the sample array rather
  than assuming a particular size", which may change over time; outputs are zero-filled;
  returning `true` keeps a source node alive; an uncaught exception fires `processorerror` and
  the node outputs silence for the rest of its life.
- MDN, `AudioWorkletGlobalScope`: `currentFrame`, `currentTime`, `sampleRate`, and
  `registerProcessor` (Chrome 66, WebView Android 66); the scope's own `port` is not in Chrome,
  so the plan uses the processor's `port`, the counterpart of `AudioWorkletNode.port`.
- MDN, `AudioWorkletNode()`: `numberOfInputs`, `numberOfOutputs`, `outputChannelCount`, and
  `processorOptions`, structured-cloned into the processor's constructor; secure contexts only
  (the playground is served from `http://127.0.0.1`).
- MDN, `SharedArrayBuffer`: shared memory needs a secure context that is cross-origin isolated;
  otherwise `postMessage` throws for it and the global constructor is hidden; `Atomics` is always
  there. Its compatibility table gives **WebView Android: no support** (Chrome Android 89).
- MDN, `Cross-Origin-Embedder-Policy` and `crossOriginIsolated`: COOP `same-origin` with COEP
  `require-corp` (or `credentialless`) isolates a document; `require-corp` blocks only
  cross-origin `no-cors` loads without a CORP header; `WorkerGlobalScope.crossOriginIsolated`
  answers for a worker.
- MDN, `AudioContext()`: `sampleRate` from 3 000 to 768 000 Hz (Chrome 74, WebView Android 74),
  `NotSupportedError` when not supported; `latencyHint` defaults to `interactive`.
- MDN, *Autoplay guide*: Web Audio started outside a user's interaction is subject to autoplay
  blocking.
- Vite's guide (vite.dev, *Features* and *Static Asset Handling*): `?worker&url` gives the URL
  of the bundled worker script, emitted as its own chunk; `new URL('./x', import.meta.url)`
  outside `new Worker(…)` is a static asset, copied without transformation, so it cannot load a
  TypeScript module with imports; `server.headers` and `preview.headers` set response headers.
- Mediabunny's guide, *Media sources*: `AudioSampleSource({ codec: 'aac', quality: new
  Quality({ bitrate }) })` encodes at a given bitrate.

**Not checked; each is a recorded check in a session, not an assumption:** that a
`SharedArrayBuffer` posted to an `AudioWorkletNode`'s port arrives in the processor and is
shared with `Atomics` there (inferred from the Web Audio design and common practice; C6 checks
it in Chrome); that Vite 8's `?worker&url` chunk evaluates in an `AudioWorkletGlobalScope`,
which has no `self`, `location`, or `importScripts` (C6 checks the built chunk; the dev server
is checked by hand only); whether a dedicated worker of an isolated page is isolated by
inheritance or by its own response headers (the spec asserts `crossOriginIsolated` in each
worker; the headers are on every response either way); whether headless Chrome on CI's Linux,
which has no audio device, runs an `AudioContext` in real time (C8 records it on Windows; CI's
run is the check, and a failure stops for the user); whether Playwright launches Chrome with a
relaxed autoplay policy (the spec clicks, a real gesture, either way); whether Chrome exposes
output underruns to the page (not looked for: Q4.24 was answered (a), not (c)); whether TypeScript's libraries declare the worklet
globals (the plan declares the three it uses locally, PG3). Rule tags (RB, PR, FW, SK, PL, TR,
HO, PG, FX, PT, LR) are for this plan and its tests' titles; new code comments carry none.

##### A. Summary

`audio` gains the preview host, in three parts joined by one internal **mix ring**. **The
feeding worker** runs `startMixFeeder` over a `PreparedAudioSource` (in the playground, `media`'s
`createPreparedAudioSource`, the first reader in a worker in Chrome, stage 4.1 D7): it keeps a
mix feed filled ahead of the play position and copies each audible segment's source frames into
a *lane* of the ring, one contiguous run of source frames per lane (RB, FW). **The processor**,
an `AudioWorkletProcessor` defined by `defineMixProcessor` over the base class the worklet
scope passes in, holds one plan object per edit and calls stage 4.2's mixer once per render
quantum with the ring as its `MixSource` (PR; G3). **The host**, `createMixPreviewHost` on the
page, loads the app's worklet module, creates the node, chooses the transport, connects the
feeder and the processor over a `MessageChannel`, and offers `setPlan`, `play`, `pause`,
`seek`, `reopen`, `stats`, and `close` (HO). The ring's bytes live in one `SharedArrayBuffer`
shared by the feeder and the processor when the page is cross-origin isolated; otherwise the
feeder transfers each written block over the port and the processor copies it into a private
ring of the same layout, so one reader serves both transports (TR). A seek flushes the ring
under a new epoch and the processor resumes at exactly the new frame once the feeder has
refilled it (SK). The mixer reads `pull`'s count clamped to `[0, frames]` (G4, MX9, session C1),
and the window cut is written once in `mix-frames.ts` (G5, G7). The playground is served with
COOP and COEP headers (Q4.2, Q4.21); the `MessagePort` fallback is exercised in the same run by
pages whose responses the spec strips of the two headers, so the runtime choice itself is
tested (TR1, PT6). A 20 s stereo AAC tone is added to the fixtures, made alone (Q4.9, Q4.23).
No dependency, schema, adapter interface, preset, entry point, lint table, Playwright
configuration, CI, Electron IPC channel, or Android permission changes; the playground's Vite
configuration (headers), its manifest and tsconfig (declaring `audio`), and its fixture
generator change, each approved by the user on 2026-12-11 (Q4.21 (a), Q4.22 (a), Q4.23 (A)).
No ADR: ADR-0008 and architecture §10.4 already decide the worklet, the ring buffer, and the
two transports; the injected base class is a pattern of this plan, accepted with *B* (Q4.20
(a), 2026-12-11).

##### B. Public interface (accepted as written, Q4.20 (a), 2026-12-11)

```ts
// ===== @moviemaker/audio root, stage 4.3 additions =====
import type { Fingerprint } from '@moviemaker/core';

/** How the feeding worker's frames reach the processor (architecture §10.4). */
export type MixTransport = 'shared' | 'port';
/** 'shared' when `scope` is cross-origin isolated and has SharedArrayBuffer, else 'port'. */
export function chooseMixTransport(scope: { readonly crossOriginIsolated?: boolean }): MixTransport;

/** The name the app's worklet module registers the processor under. */
export const MIX_PROCESSOR_NAME = 'moviemaker-mix';
/** What the processor reads of the AudioWorkletGlobalScope. */
export interface MixWorkletScope {
  readonly sampleRate: number;
  readonly currentFrame: number;
}
/** What the processor needs of AudioWorkletProcessor. */
export interface MixProcessorBase {
  readonly port: MessagePort;
}
export interface MixProcessor extends MixProcessorBase {
  process(inputs: Float32Array[][], outputs: Float32Array[][]): boolean;
}
/** The preview processor over the worklet scope's AudioWorkletProcessor; evaluates no worklet
 *  global itself, so the root stays importable anywhere. */
export function defineMixProcessor(
  base: new (options?: unknown) => MixProcessorBase,
  scope: MixWorkletScope,
): new (options?: { readonly processorOptions?: unknown }) => MixProcessor;

/** The feeding worker's side: answers the host's connect message on `scope`. */
export interface MixFeederScope {
  addEventListener(type: 'message', listener: (event: MessageEvent<unknown>) => void): void;
}
export interface MixFeederOptions {
  readonly source: PreparedAudioSource;
}
export function startMixFeeder(scope: MixFeederScope, options: MixFeederOptions): void;

export type MixPreviewFailureCode =
  | 'unsupported'        // no AudioWorklet, a context not at 48 kHz or not running (HO3),
                         // 'shared' where it cannot be, or an option out of range (HO1)
  | 'module-failed'      // the worklet module did not load or did not register the processor
  | 'processor-failed'   // the processor stopped; its message says why
  | 'feeder-failed';     // the feeding worker failed or ended
export interface MixPreviewFailure {
  readonly code: MixPreviewFailureCode;
  readonly message: string;            // for logs, never UI text
}
export type MixPreviewResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MixPreviewFailure };

export interface MixPreviewStats {
  readonly transport: MixTransport;
  readonly playing: boolean;
  /** False from a seek until the feeder has written the frames from it (SK3). */
  readonly primed: boolean;
  /** The next output frame the processor mixes. */
  readonly position: number;
  /** The output frame mixed first after the last seek or play, and the context frame it was
   *  mixed at; null before. */
  readonly anchor: { readonly position: number; readonly contextFrame: number } | null;
  /** Since the last seek: render quanta mixed, and source frames the ring did not hold. */
  readonly quantaMixed: number;
  readonly framesMissing: number;
  /** The feed's issues, each once until `reopen` (stage 4.2 FD4). */
  readonly issues: readonly MixFeedIssue[];
  /** Runs not written because every lane was in use (FW3). */
  readonly lanesExhausted: number;
  readonly failure: MixPreviewFailure | null;
}

export interface MixPreviewHost {
  readonly transport: MixTransport;
  /** Sends the plan to the processor and the feeder; call it once per edit, with the
   *  compiler's plan, which is one object per edit (G3). */
  setPlan(plan: MixPlan): void;
  /** Resumes the context if suspended (call it from a user gesture) and plays from `position`. */
  play(): Promise<MixPreviewResult<void>>;
  pause(): void;
  /** Flushes the ring and resumes at output frame `frame` once the feeder has refilled it. */
  seek(frame: number): void;
  /** Forgets a failed fingerprint, so the feeder opens it again (stage 4.2 FD4). */
  reopen(fingerprint: Fingerprint): void;
  stats(): Promise<MixPreviewStats>;
  /** Idempotent; disconnects the node and stops the feeder; leaves the context to the app. */
  close(): void;
}
export interface MixPreviewHostOptions {
  /** Created by the app with { sampleRate: MIX_SAMPLE_RATE }. */
  readonly context: AudioContext;
  /** The app's worklet module, which registers MIX_PROCESSOR_NAME. */
  readonly workletUrl: string | URL;
  /** The feeding worker, running startMixFeeder. */
  readonly feeder: Pick<Worker, 'postMessage' | 'addEventListener' | 'removeEventListener'>;
  /** Default: chooseMixTransport(globalThis). */
  readonly transport?: MixTransport;
  /** Frames kept written ahead of the play position: an integer in [9 600, 480 000];
   *  default 48 000 (1 s). */
  readonly readAhead?: number;
  /** Runs of source frames held at once: an integer in [1, 32]; default 8. */
  readonly lanes?: number;
}
export function createMixPreviewHost(
  options: MixPreviewHostOptions,
): Promise<MixPreviewResult<MixPreviewHost>>;
```

The existing exports are unchanged. The ring, the message protocol, and the host's parts
(`createMixPreviewHostWith`, which takes the node constructor and `MessageChannel`, for Node
tests) are internal to `audio`, exported from their modules and not from the root, as
`createAudioMixerWith` is. `MixFeedIssue` gains no code: a run beyond the lanes is counted in
`lanesExhausted`, not reported as an issue.

##### C. The mix ring (RB)

- **RB1** One buffer holds a control area of 32-bit integer words and `lanes` lanes. A lane is
  one run of contiguous source frames of one fingerprint: its header names the fingerprint by
  its ASCII characters (at most 96; an `fp1-` fingerprint has at most 85, `core`'s model M9),
  the epoch it belongs to, its first source frame (a 64-bit float, exact for every safe
  integer), and the count of frames written; its data is a circular block of `2 × readAhead`
  stereo frames of 32-bit floats. At the defaults, 8 lanes of 96 000 frames, the buffer is
  about 6.1 MB (6 144 000 bytes of samples and the headers). Its size and offsets come from one internal function used by the host, the
  feeder, and the processor.
- **RB2** One writer (the feeder) and one reader (the processor). The writer writes a block's
  samples and the lane's header, then publishes them with an `Atomics.store` of the lane's
  written count; the reader reads that count with `Atomics.load` before reading the samples, so
  it never reads a sample that was not published (the JavaScript memory model: atomics are
  sequentially consistent and order the plain writes before them). The reader writes only the
  control words of RB5.
- **RB3** `pull(fingerprint, start, frames, into)` (the ring as the processor's `MixSource`)
  looks among the lanes of the processor's current epoch for those of `fingerprint` that hold
  frame `start`, takes the one holding the most frames from `start` (the lowest index on a
  tie), and copies `min(frames, held)` frames contiguously from `start`, wrapping inside the
  circular block, and returns that count. A lane holds `[first + released, first + written)`;
  it never answers across a frame it does not hold, so what it returns is contiguous from
  `start` (G3). Two lanes of one fingerprint hold the same samples for the same source frame,
  since both are copies of one prepared file, so which one answers changes only the count. The
  fingerprint is compared character by character; `pull` allocates nothing and calls no
  function that allocates.
- **RB4** A frame is released, and its slot may be overwritten, when the processor's published
  play position has passed every output frame that reads it: for a lane serving shift `Δ`
  (stage 4.2 MF3), source frames below `played + Δ`. The writer never overwrites an unreleased
  frame; a lane whose writer would have to waits (FW3).
- **RB5** Control words: the processor's epoch, its play position relative to the epoch's start,
  the epoch the feeder has primed, and the frames missing since the epoch began. Positions in
  shared words are relative to the epoch's start frame, which both sides hold as a number, so
  32-bit words cover 2^31 − 1 frames (12 h 25 min) of play from one seek; at 2^30 frames the
  processor starts a new epoch at its position (SK5).
- **RB6** The layout and RB1 to RB5 are identical whatever the transport; with `'port'` only
  where the bytes live and how they get there differs (TR3).

##### D. The processor (PR)

- **PR1** `defineMixProcessor(base, scope)` returns a class extending `base`. Its constructor
  reads `processorOptions` (the ring's options and the transport), creates its mixer
  (`createAudioMixer`) and a scratch block of 2 × 128 interleaved floats, and listens on
  `this.port` for the host's and the feeder's messages. The host creates the node with
  `numberOfInputs: 0`, `numberOfOutputs: 1`, and `outputChannelCount: [2]`.
- **PR2** `process(inputs, outputs)` reads `n` from `outputs[0][0].length` on every call
  (MDN: not always 128). While playing, primed, and holding a plan, it mixes output frames
  `[position, position + n)` with `mix(plan, position, n, scratch, ring)`, writes the left and
  right samples into `outputs[0][0]` and `outputs[0][1]`, adds the missing count to RB5's word,
  advances `position` by `n`, and publishes it. Otherwise it leaves the outputs as zeros and
  `position` unchanged. It returns `true` until `close`.
- **PR3** No allocation in `process` once running: the scratch block is allocated in the
  constructor and grown once if a call is larger than it holds; the mixer allocates a plan's
  schedule at that plan's first `mix` only (stage 4.2 MX7). The message handler, which runs on
  the same thread between calls of `process`, may allocate (a plan, a port block, a stats
  reply). *(Wording corrected 2026-12-15 from R's finding, no rule changed: besides these,
  `process` itself posts, with `'port'`, a `position` message every 8 mixed quanta (TR3) and,
  with either transport, a `flushed` message at the 2^30 rollover (SK5), each an allocation on
  the audio thread, as *N* records; with `'shared'` it allocates nothing else once running.)*
- **PR4** One plan object per edit (G3): a `plan` message's `audio` array, structured-cloned
  once when it arrives, is kept and passed to every `mix` until the next `plan` message, so the
  mixer builds one schedule per edit.
- **PR5** `process` never throws. If `mix` throws (a programming error, stage 4.2 MX8), the
  processor posts one `failed` message with its text, outputs silence from then on, and returns
  `false`; the host reports `processor-failed`. If `scope.sampleRate` is not 48 000 when the
  processor is constructed, it reports `failed` and stays silent: the host checks the context's
  rate first (HO1), so this guards only against a module registered elsewhere.
- **PR6** The anchor (*B*, `MixPreviewStats.anchor`): at the first mixed call after a seek or a
  `play`, the processor records `position` and `scope.currentFrame`. Stage 4.4's clock builds on
  this pair. *(Annotated 2026-12-15 from C12's finding, G3 in *Result*; the rule unchanged, as
  built and pinned by PT2: the pair is right for the quantum it is taken at, but Chrome's
  context clock may jump 4 or 8 quanta right after a context's first quantum, after which
  `position` lags the context time by that many quanta, so the pair alone is not a mapping
  between play position and context time. Stage 4.4's plan re-takes the anchor (for example
  at a later quantum, or when the context advanced more than one quantum between two calls of
  `process`) and amends PR6 then; placement confirmed by the user on 2026-12-16.)*
- **PR7** `mixer.ts`, `mix-frames.ts`, and the ring's reader are the only `audio` modules the
  processor evaluates beyond its own and the protocol's; none uses a promise, timer,
  `AbortSignal`, or DOM global (a review convention, as stage 4.2 ML2).

##### E. The feeder (FW)

- **FW1** `startMixFeeder(scope, { source })` waits for the host's `connect` message on `scope`,
  which carries the port to the processor, the transport, the ring's options, and, with
  `'shared'`, the `SharedArrayBuffer`; it then creates one mix feed (`createMixFeed(source, {
  maxFrames: readAhead })`, stage 4.2) and works on that port. A second `connect` is refused
  (logged, ignored).
- **FW2** One written output frame `W` per epoch: every audible run is written up to `W`.
  Whenever `W` is less than `readAhead` past the play position, the feeder fills
  `[W, W + readAhead / 2)` with one `fill` (one at a time, stage 4.2 FD6), then copies each
  audible segment's source frames for that range from the feed into its run's lane (the feed's
  `pull`), publishes them (RB2), and advances `W`. It checks every 10 ms (a timer), after each
  fill, and, with `'port'`, on each `position` and `returned` message from the processor (TR3;
  so C4 built it). With `'shared'` the processor posts nothing after start (PR3), so during play
  the 10 ms timer is the only wake (besides a `plan`, `reopen`, or `flushed` message) and its
  period the only lever; it stays 10 ms. A wake by message would
  run in the same event loop as the timer and be starved alike (G1's timer gaps, *Result*), and
  posting from `process` with `'shared'` would allocate on the audio thread (PR3) or need
  `Atomics.notify` with `Atomics.waitAsync`, which the protocol does not have; the margin is
  raised instead (SK3). *(Amended 2026-12-15 for session C9, the user's decision on G1; the
  wake decided by the Planner from `mix-feeder.ts` at `588a3e0`, no code change to it. Before:
  "It checks every 10 ms (a timer) and after each fill.")*
- **FW3** Runs: segments at speed 1 that share a fingerprint and a shift `Δ` share one run (the
  same source frames); others get a run each, assigned a free lane in plan order. More runs
  audible at once than lanes: the extra ones are not written, so they are silent and counted
  missing, and `lanesExhausted` counts them (once per run per epoch). A lane is free once its
  run has no audible segment ahead of the play position. A copy that would overwrite an
  unreleased frame (RB4) waits for the next check.
- **FW4** The feed's issues (`not-prepared`, `invalid`, `io-error`) go to the host once each,
  as the feed reports them (stage 4.2 FD4); their segments are silent, written as zeros, not
  missing. `reopen` from the host calls the feed's `reopen`.
- **FW5** A seek (SK2) aborts the fill in flight through its signal (stage 4.2 FD5: nothing
  marked failed) before the new epoch's first fill starts.
- **FW6** The feeder never throws out of a message handler: an unexpected error is posted to the
  host as `feeder-failed` and the feeder stops; the processor keeps playing what the ring holds,
  then silence, counted missing.

##### F. Seek (SK) and plan changes (PL)

- **SK1** `host.seek(frame)` posts `seek` with a new epoch and `frame` to the processor only.
- **SK2** The processor handles it between two calls of `process`: it sets its epoch and
  `position = frame`, marks itself not primed, publishes the epoch (RB5), resets its missing
  count, and posts `flushed` (epoch, frame) to the feeder. From then on `pull` ignores every
  lane of an earlier epoch, so no sample from before the seek is mixed after it (the ring is
  flushed).
- **SK3** On `flushed`, the feeder aborts its fill (FW5), frees every lane, sets `W = frame`,
  fills `[frame, frame + readAhead)` (the whole read-ahead: 48 000 frames, 1 s, at the
  default) in fills of at most half the read-ahead, as FW2's, publishes them under the new
  epoch, and marks the epoch primed (RB5 with `'shared'`, a `primed` message with `'port'`)
  once `W` reaches `frame + readAhead`; then FW2 runs as usual. So the first refill after
  priming, due as soon as the play position moves, has about the whole read-ahead (1 s at the
  default) to land before a frame is missing. Fills of at most half the read-ahead keep the
  scratch block and the `'port'` buffers at half the read-ahead each, as today (the Planner's
  choice: one fill of the whole read-ahead would double them, to 384 000 bytes a buffer at the
  default and up to 64 buffers of 3.84 MB at 32 lanes and 480 000 frames). *(Amended
  2026-12-15 for session C9, the user's decision on G1. Before: "fills `[frame, frame + 9 600)`
  (200 ms), publishes it under the new epoch, and marks the epoch primed (RB5 with `'shared'`,
  a `primed` message with `'port'`); then FW2 runs as usual." At 9 600 frames the first refill
  had 200 ms, the smallest margin of the design, *Result*, G1.)*
- **SK4** The processor stays silent and does not advance while not primed; its first mixed
  call after priming mixes output frame `frame` (the anchor's position, PR6), with the whole
  read-ahead written from it (SK3): the seek resumes at exactly the new position. *(Amended
  2026-12-15 for session C9: "with the whole read-ahead written from it" added; before, 9 600
  frames, 200 ms, were written from it.)*
- **SK5** A seek while not primed starts another epoch; the feeder drops the older one's work.
  After 2^30 frames of play from one seek, the processor seeks to its own position (RB5), a
  refill gap of one priming (a known limit, *N*).
- **PL1** `host.setPlan(plan)` posts the same `plan` message to the processor (PR4) and the
  feeder. The processor uses it from its next call of `process`.
- **PL2** The feeder keeps each run that a segment at speed 1 of the new plan still reads with
  the same fingerprint and shift, and frees the others; frames the new plan needs that are not
  yet written are filled from the play position. Until then they are missing and counted: an
  edit during playback may be heard as a gap of at most one fill (a known limit, *N*); an edit
  that keeps every segment's source frames (a volume or a fade) loses nothing, since the runs
  stay.

##### G. The host (HO) and the transports (TR)

- **HO1** `createMixPreviewHost(options)` resolves `unsupported` when the context has no
  `audioWorklet`, when `context.sampleRate` is not 48 000, when `transport` is `'shared'` but
  `chooseMixTransport(globalThis)` is `'port'`, or when `readAhead` or `lanes` is out of range
  (*B*); `module-failed` when `addModule(workletUrl)` rejects or the node cannot be created with
  `MIX_PROCESSOR_NAME`. It never rejects.
- **HO2** On success it creates the node (PR1), connects it to `context.destination`, creates a
  `MessageChannel`, and sends `connect` with one port to the processor (through the node's port)
  and with the other to the feeder; with `'shared'` both messages carry the one
  `SharedArrayBuffer` of RB1's size.
- **HO3** `play()` resumes a suspended context and resolves `ok` once it runs; called outside a
  user gesture the context may stay suspended under the autoplay policy (whether Chrome then
  settles or holds `resume()`'s promise is not checked), and if it is not running 1 s after
  `resume()` was called, `play` resolves `unsupported` with that reason rather than waiting.
  `pause()` stops the processor advancing;
  the feeder keeps the ring as it is.
- **HO4** `stats()` asks the processor and resolves its counters with the feeder's issues and
  lane counts the host has received; a failure reported by either side, or the feeder worker's
  `error` event, sets `failure`.
- **HO5** `close()` posts `close` to both sides, disconnects the node, and removes its
  listeners; it does not close the context or terminate the worker, which are the app's.
- **TR1** `chooseMixTransport(scope)` is `'shared'` exactly when `scope.crossOriginIsolated` is
  `true` and `SharedArrayBuffer` is a function in the calling realm; otherwise `'port'`. The
  host calls it with `globalThis` unless told otherwise, so the choice is made at runtime.
- **TR2** `'shared'`: the feeder writes lanes in place in the shared buffer; the processor reads
  them there; the control words are shared too.
- **TR3** `'port'`: the processor keeps the ring in a private `ArrayBuffer` of RB1's layout and
  posts its play position to the feeder every 8 render quanta (about 21 ms). The feeder keeps
  the same bookkeeping, and for each block it would have written posts a `frames` message (lane,
  epoch, fingerprint, first source frame, the samples) with the samples' buffer transferred; the
  processor's handler copies the block into its ring where the shared writer would have put it,
  publishes it (RB2), and transfers the buffer back for reuse. `primed` and `flushed` are
  messages.
- **TR4** For the same plan, prepared audio, and play positions, both transports leave the same
  samples in the ring for every published frame, so the processor's bus is the same (the reader
  is one code path, RB6).

##### H. The playground (PG) and the fixture (FX)

- **PG1** (Q4.21 (a), approved 2026-12-11) `vite.config.ts` sets `Cross-Origin-Opener-Policy: same-origin` and
  `Cross-Origin-Embedder-Policy: require-corp` in `server.headers` and `preview.headers`, so
  every page, worker script, and asset is served with them by `vite` and `vite preview`; every
  existing browser spec then runs cross-origin isolated (the playground loads nothing
  cross-origin).
- **PG2** (Q4.22 (a), approved 2026-12-11) The playground declares `@moviemaker/audio` (`workspace:*`) and references
  `packages/audio` in its `tsconfig.json`; `pnpm install` changes the lockfile's workspace link
  only.
- **PG3** (Q4.22 (a), approved 2026-12-11) The worklet module `src/mix.worklet.ts` declares the three worklet globals it
  uses (`AudioWorkletProcessor`, `registerProcessor`, and the scope as `MixWorkletScope`) in the
  file itself and registers `defineMixProcessor(AudioWorkletProcessor, globalThis)` as
  `MIX_PROCESSOR_NAME`; it also registers the playground's test tap (PG6). The page imports its
  URL as `./mix.worklet.ts?worker&url`, typed by a local `declare module '*?worker&url'` (no
  `vite/client` types). C6 first checks in Chrome, on the built playground, that the chunk loads
  in the worklet and registers both processors; if it does not, C6 stops and reports.
- **PG4** The feeding worker `src/mix-feed.worker.ts` creates the browser `MediaAccess` and
  `AppPaths` (adapters never cross a message, as the job worker), `media`'s
  `createPreparedAudioSource`, and `startMixFeeder(self, { source })` (architecture §3: the
  app's worker start-up connects `audio` and `media`; `app-state` already checks their shapes).
- **PG5** A page hook `moviemakerPlayground.mixPreview` (in `src/mix-preview-check.ts`, as
  `media-jobs-check.ts`): it arms a *Play audio* button; the click creates the `AudioContext`
  with `{ sampleRate: 48 000 }`, the feeder, and the host, and plays; the hook sets plans,
  seeks, pauses, reads stats, reads the tap (PG6), and closes. Plans are compiled by `core`'s
  compiler from projects made on the page: the tone (FX1) as one music clip over `[0, 20 s)`
  with Medium fades; and the same with two clips of `video-h264-aac` and a 1 s transition, so a
  crossfade of embedded audio and a fingerprint used by two segments at once are played.
- **PG6** A test tap, playground code only: a second processor in the same module, connected
  after the mix node with `channelCountMode: 'explicit'` and 2 channels, keeps the frames of
  chosen context-frame windows and answers them to the page; with the anchor (PR6) the spec
  maps them to output frames. *(2026-12-15, C12: with the anchor and one whole-quanta gap per
  test, G3.)*
- **PG7** "While scrubbing the picture": the spec drives the existing `capture(t)` hook of the
  engine view at random `t` over a fixture media plan, one request at a time, for the whole
  measured play, as `playback.spec.ts` drives the engine worker.
- **FX1** (Q4.23 (A), approved 2026-12-11) `audio-aac-stereo-20s`: MP4, AAC-LC, 44 100 Hz, 2 channels, 20 s requested,
  440 Hz on the first channel and 880 Hz on the second at amplitude 0.25 from sample 0 (the
  generator's tone), encoded at 96 000 bit/s; `made` records the rate, channels, seconds, and
  bitrate. About 240 KB, about 320 000 base64 characters (inferred: 20 s at 96 kbit/s plus the
  container), inside Phase 3 Q3.4's limits and `fixtures.test.ts`'s budget; C7 records the
  real size. Q4.9's "about 0.3 MB" holds only with an explicit bitrate: at the generator's
  medium quality the 1 s mono `audio-aac` takes about 17 KB, so 20 s of stereo could take
  0.6 MB or more (inferred).
- **FX2** (Q4.23 (A), approved 2026-12-11) Made alone: `generate.spec.ts` writes only the fixtures named in
  `MOVIEMAKER_FIXTURES` (comma-separated) when it is set, and rewrites the registry from every
  module on disk; `MOVIEMAKER_FIXTURES=audio-aac-stereo-20s pnpm fixtures:media` on Windows in
  Chrome leaves every existing module byte for byte as it is. The generator checks the file as
  it checks the others (`checkMp4`). `fixtures.test.ts` lists the new name after `audio-aac`.

##### I. Tests (PT)

Node and Vitest in `packages/audio/src/` (the test instructions' *Unit test style*; root
exports imported from `./index`, internals from their modules), and one Chrome spec. Fakes are
local to each file: a `PreparedAudioSource` of computed samples with delays and failures on
demand (as stage 4.2's MT), a port pair that delivers messages in order on a manual queue, a
fake base class with a `port`, a fake `AudioContext` and node constructor. Every expectation is
computed; no reference audio is committed (stage 4.2 MT6).

- **PT1** `mix-ring.test.ts`: RB1's sizes and offsets; writes and pulls across the wrap; RB3's
  contiguity (never across an unwritten or released frame), lane choice, and the equal samples
  of two lanes of one fingerprint; RB4 (no overwrite of an unreleased frame); an old epoch
  ignored; fingerprints of 85 and 96 characters, and a 97-character one refused by the writer
  with a `RangeError`; `pull` allocation-free (the reader's buffers from an injected allocator,
  as stage 4.2 MX7's test); the mixer over the ring in random quantum sizes (1, 127, 128, 129,
  4 097) bit-identical to the mixer over the feed (G3: stage 4.2 MX5 holds over the ring).
- **PT2** `mix-processor.test.ts`: PR1 to PR7 with the fake base: `n` of 128 and of other sizes;
  silence while paused, not primed, or without a plan; SK2 and SK4 (the first mixed frame after
  a seek is exactly the new frame; no lane of the old epoch read after the seek message); PR4
  (one mixer schedule per `plan` message, through `createAudioMixerWith`'s injected allocator,
  over 10 000 calls); PR5 (a throwing mix reported once, then silence and `false`; a wrong
  sample rate); PR6's anchor.
- **PT3** `mix-feeder.test.ts`: FW1 to FW6, SK3, SK5, PL2 with fake ports and timers: the
  read-ahead kept; RB4 honoured under a slow source; a seek during a fill aborts it, and nothing
  of the new epoch is written before `flushed`; a volume edit keeps every run, a trim frees and
  refills; lanes exhausted counted once per run; issues forwarded once, and `reopen`; TR3's
  messages and buffer reuse; TR4, the private ring after `'port'` byte-identical to the shared
  ring after `'shared'` for one schedule of play positions.
- **PT4** `mix-preview-host.test.ts`: HO1's failures, one per cause; HO2's messages and node
  options; TR1's table (isolated or not, with or without `SharedArrayBuffer`); HO3 to HO5;
  `close` idempotent.
- **PT5** `index.test.ts`: the root exports exactly *B*'s additions besides the existing ones.
- **PT6** `apps/playground/tests/media/mix-preview.spec.ts`, in the `media` project (Google
  Chrome: it decodes AAC), the tone prepared by the job worker first (`prepareAudio`):
  - *isolated*: `crossOriginIsolated` is true on the page, in the feeding worker, and in the job
    worker; the host's transport is `'shared'`;
  - *not isolated*: a page whose every response the spec strips of the two headers through
    Playwright's `page.route` (the request fetched and fulfilled without them):
    `crossOriginIsolated` is false and the host, given no `transport`, chooses `'port'` (TR1 at
    runtime, not forced by an option);
  - on each transport, Q4.24 (a): the tone plan played for at least 15 s of context time while
    PG7 scrubs; after priming, `framesMissing` is 0 and `quantaMixed` is within 2 of the quanta
    the context rendered; the tap's frames at three windows equal, bit for bit, the mixer's
    output for the same output frames computed on the page by `createAudioMixer` over
    `createMixFeed` and a page reader;
  - on each transport, a seek to 12 s during play: the epoch changes, `primed` goes false then
    true, the anchor's position is exactly 576 000, and the tap's frames from the anchor equal
    the mixer's output from 576 000; *(wording, 2026-12-16, step P, from R's point: the epoch
    is not in *B*'s stats, so the spec shows the flush by `primed` false, `quantaMixed` 0, and
    no anchor right after the seek, then the anchor at exactly 576 000; no rule changed)*
  - the crossfade plan on each transport: no missing frame, the tap equal to the mixer;
  - the cost of `mix` per 128-frame call over the crossfade plan, measured on the page with
    `performance.now()` over 10 000 calls: recorded in the test's annotations, asserted below a
    quarter of a quantum's 2 667 µs; above it, C8 stops and reports (stage 4.2 *K*);
  - the context's state before the click recorded (whether Playwright's Chrome relaxed the
    autoplay policy).
- **PT7** `packages/media/src/fixtures/fixtures.test.ts`: the name list (FX2); the budget
  unchanged.

##### J. Lint and registration (LR)

- **LR1** `audio`: no new entry point, no change to `eslint.config.js`, `tools/lint/`, its
  manifest, or its tsconfigs: its new files import only `@moviemaker/core`, `audio`'s own
  modules, and, in tests, `vitest`. The processor's modules use no DOM global and no promise
  (PR7); `mix-preview-host.ts` uses `AudioWorkletNode`, `MessageChannel`, and
  `SharedArrayBuffer`, typed by the DOM library `audio` already has, and reaches them through
  its parts so Node tests inject fakes.
- **LR2** The playground: PG1 (Q4.21 (a)) and PG2 (Q4.22 (a)), approved on 2026-12-11; `apps.playground.source` already allows
  every entry point, so no lint table changes; `tools/lint`'s check of declared dependencies
  against the tables runs in C6, and if it requires a table change, C6 stops and reports. The
  `?worker&url` specifier is relative; if `moviemaker/package-boundary` refuses it, C6 stops and
  reports.
- **LR3** No Playwright configuration or CI change: the spec is in `tests/media/`, whose lint
  group allows what it imports (`@playwright/test`), and runs in the `media` project; the
  header stripping is in the spec. `generate.spec.ts` stays outside the gate
  (`playwright.fixtures.config.ts` alone runs it).
- **LR4** A session that finds it must change anything else listed in AGENTS.md *What to ask
  before doing* stops and reports.

##### K. Sessions

As stages 4.1 and 4.2: one local commit per session (`Phase 4 stage 4.3 Cn: …`), never pushed
by a session; `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` in each; no rule tags in
comments; a long session commits what holds and reports. Run every command from
`/c/git/easy-movie-maker` in Git Bash.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 (`642c4aa`, done 2026-12-11) | Stage 4.2's G4, G5, and G7, inside `audio`, no public change. **MX9 (G4):** `pull`'s return is read as a whole number in `[0, frames asked]`: NaN or below 0 as 0, above as the frames asked, a fraction as its floor; the frames beyond it are silent and counted missing; behaviour over a correct source unchanged. **G5:** the cut of a segment's audible output frames and source window, now in `mixer.ts`'s `buildSchedule` and `mix-feed.ts`'s `planNeeds`, becomes one function of `mix-frames.ts` that both call, results unchanged. **G7:** `mix-frames.ts`'s opening comment one line. Tests: MX9's cases (−1, NaN, 1.5, `frames + 1`) in `mixer.test.ts`; the new function in `mix-frames.test.ts` against both former cuts over seeded segments; every existing case unchanged | `packages/audio/src/mixer.ts`, `mixer.test.ts`, `mix-feed.ts`, `mix-frames.ts`, `mix-frames.test.ts` | `pnpm exec vitest run --project audio`; `git --no-pager diff --stat HEAD~1` lists only those files; `index.ts` unchanged | — *(Done: MX9's clamp in `mixer.ts`'s `addSegment`; the cut one function, `audibleFrames` in `mix-frames.ts`, called by `buildSchedule` and `planNeeds`; the comment one line; the five listed files only.)* |
| C2 (`3982125`, done 2026-12-11) | RB: the ring's layout, writer, and reader (internal) | new `packages/audio/src/mix-ring.ts`, `mix-ring.test.ts` | `--project audio` | C1 (Q4.20 answered) *(Done: the ring's layout, buffer, writer, and reader, and their tests; the two files only.)* |
| C3 (`1a5f93a`, done 2026-12-11) | PR, SK2, SK4, PL1: the processor and the message protocol | new `packages/audio/src/mix-processor.ts`, `mix-processor.test.ts`, `mix-protocol.ts` | `--project audio` | C2 *(Done: `defineMixProcessor` over an internal `defineMixProcessorWith`, the protocol's messages, and the tests; the three files only.)* |
| C4 (`c2a5049`, done 2026-12-11) | FW, SK3, SK5, PL2, TR2 to TR4: the feeder | new `packages/audio/src/mix-feeder.ts`, `mix-feeder.test.ts`; `mix-protocol.ts` | `--project audio` | C3 *(Done: `startMixFeeder` over an internal `startMixFeederWith` (a check every 10 ms, priming 9 600 frames, fills of half the read-ahead), the protocol's feeder messages, and the tests; the three files only. 2026-12-15: C9 raises the priming to the whole read-ahead, SK3 as amended.)* |
| C5 (`af4e96e`, done 2026-12-11) | HO, TR1: the host; the root's exports | new `packages/audio/src/mix-preview-host.ts`, `mix-preview-host.test.ts`; `index.ts`, `index.test.ts`; `mix-protocol.ts` | `--project audio`; `pnpm test` (every project, since the root changed) | C4 *(Done: `createMixPreviewHost` and `chooseMixTransport` over an internal `createMixPreviewHostWith` (read-ahead 48 000 frames, 8 lanes by default), the root's additions (*B*), and the tests; `mix-protocol.ts` not changed.)* |
| C6 (`3b84cfd`, done 2026-12-11; then `d4a5ca6` and `d0afabc`, approved by the user) | PG1 to PG5, without the tap: headers, manifest, worklet module, feeding worker, hook, *Play audio* button; PG3's check in Chrome first (headed or headless, on the built playground): the worklet chunk loads, both processors register, a `SharedArrayBuffer` reaches the processor and `Atomics` works on it; `crossOriginIsolated` on the page and in both workers | `apps/playground/vite.config.ts`, `package.json`, `tsconfig.json`, `pnpm-lock.yaml`; new `apps/playground/src/mix.worklet.ts`, `mix-feed.worker.ts`, `mix-preview-check.ts`, `worker-url.d.ts`; `src/app.tsx` (the button and the hook's start) | `pnpm install`; `pnpm exec vitest run --project lint-rules`; the PG3 check, its result recorded; the dev server's worklet by hand (`pnpm --filter @moviemaker/playground dev`), recorded, not a stop | C5 (Q4.21 and Q4.22 answered) *(Done: the files listed plus `src/mix-preview-shared.ts` (two message names shared by the page and the feeding worker); the configuration exactly as approved (*Result*); PG3's check passed in Chrome 158, as the Coder reports. The Coder stopped on an existing spec failing under the headers (`capabilities.spec.ts`'s isolation assertion); the user approved changing it to `true` (`d4a5ca6`) and approved `d0afabc` (stage 4.2 G8's explicit timeouts). *Result*.)* |
| C7 (`18ffa49`, `5a4f228`, done 2026-12-11) | FX1, FX2: the generator's filter and the tone | `apps/playground/src/media-fixtures/generate.ts`, `apps/playground/tests/media/generate.spec.ts`; new `packages/media/src/fixtures/audio-aac-stereo-20s.fixture.ts` (generated); `packages/media/src/fixtures/index.ts` (generated), `fixtures.test.ts` | `MOVIEMAKER_FIXTURES=audio-aac-stereo-20s pnpm fixtures:media` on Windows in Chrome; `git --no-pager diff --stat` lists only those files (every existing module unchanged); `pnpm exec vitest run --project media`; the module's size recorded | — (Q4.23 answered); not while C6 or C8 has uncommitted playground changes (both build it) *(Done: the filter, the tone module (326 927 bytes), the registry, and `fixtures.test.ts` in `18ffa49`; `5a4f228` makes `media.spec.ts` and `jobs.spec.ts` count the sixteenth fixture, two files outside this row. *Result*.)* |
| C8 (`588a3e0`, done 2026-12-11) | PG6, PG7, PT6, and **the gate** | `apps/playground/src/mix.worklet.ts`, `mix-preview-check.ts`; new `apps/playground/tests/media/mix-preview.spec.ts` | the gate (AGENTS.md *Definition of done*, step 4: the mixer, `media`'s fixture media, and browser code changed): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:golden` headless, and the headed run (*Environment*), each with what it printed and its counts; a failure of an existing spec under the headers stops for the user, never loosened (Q4.21) | C1 to C7 (Q4.24 answered) *(Done: the tap processor in `mix.worklet.ts`, the hook's play, seek, stats, scrub, and tap comparison, and `mix-preview.spec.ts`, 9 tests. The gate's headless run failed the shared transport's 15 s tone once (33 216 frames missing) and the dependent group check, the nine passing on a re-run; three full runs on 2026-12-14 passed. **G1** (*Result*): a known limit by the user's choice (c), 2026-12-15; reopened the same day when it recurred in R's fresh clone, and remediated by C9.)* |
| R | Reviewer: a fresh clone of C8's commit | — | `pnpm install` and the gate, headless; PR3, PR7, and LR1 by reading; at least 20 mutations, each killed: RB2's publication before the samples; RB3 answering across a gap, and preferring the fewest frames; RB4's release by `played` without `Δ`; an old epoch read after SK2; SK4 mixing before primed, and resuming at `frame + 128`; SK3 filling before `flushed`; PR4 cloning the plan per call; PR2 assuming 128; PR5 rethrowing; MX9 removed; FW3 one run per segment; FW5's abort removed; PL2 freeing every run on a volume edit; TR1 ignoring `crossOriginIsolated`; TR3 not returning buffers; HO1's rate check removed; HO3 waiting for a gesture; PR6's anchor taken at the seek message rather than at the first mixed call. FX2's filter is outside the gate (`generate.spec.ts`), so R checks it by reading and against C7's recorded diff | C8 *(2026-12-14: after the user's decision on G1; R also judges G1, *Result*. 2026-12-15: decided, (c), a known limit; R may run and still judges G1 and the investigation's evidence. 2026-12-15, later: **done** in a fresh clone of `588a3e0`: no hard violation; G1 recurred in its headless run; 51 mutations, 49 killed, P3 and F6 survived; the attacks written but not run (*Result*, *Review R*))* |
| C9 (approved by the user on 2026-12-15, "C9 full": G1 reopened) | **G1's remediation**, inside `audio`, no public change. (1) **SK3 as amended:** the priming is the whole read-ahead (48 000 frames, 1 s, at the default), written in fills of at most half the read-ahead, and the epoch announced primed once `W` reaches `frame + readAhead`; the internal `MIX_FEEDER_PRIME_FRAMES` (9 600, not in *B*) goes; *B*, the host's read-ahead range [9 600, 480 000], and its default are unchanged. (2) **FW2 as amended:** with `'port'` the refill already wakes on `position` and `returned` (C4); with `'shared'` the 10 ms timer stays the only wake during play; no protocol message, no change to `mix-processor.ts`. (3) **Tests:** every expectation that pins 9 600 frames of priming updated to the amended rule (an expectation following an amended rule, not a loosening); new cases that kill R's surviving mutants **P3** (`quantaMixed` counts one render quantum per mixed call whatever `n`: calls of 1, 127, 129, and 4 097 frames) and **F6** (a fill that finishes after `close` or a failure writes nothing to the ring and posts nothing; if C9 finds F6 equivalent, because a stop always aborts the fill in flight and closes the feed, which then answers `aborted` (stage 4.2 FD5; R's X3 killed), it gives that argument in its report, adds no test seam, and R2 judges it); a case that the ring holds the whole read-ahead when the epoch is announced primed and that the first refill starts once the play position moves, on both transports; the `'port'` wake on `position` kept pinned. (4) `mix-processor.test.ts`, `mix-feeder.test.ts`, and `mix-preview-host.test.ts` import the root's exports from `./index` and internals from their modules (*I*; R's standards finding). `mix-preview.spec.ts` and its thresholds unchanged | `packages/audio/src/mix-feeder.ts`, `mix-feeder.test.ts`, `mix-processor.test.ts`, `mix-preview-host.test.ts` (`mix-processor.ts` not needed: (2) changes no code) | `pnpm exec vitest run --project audio`; `git --no-pager diff --stat HEAD~1` lists only those files; then **the gate** (AGENTS.md *Definition of done*, step 4: the mixer's feeder changed): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, and three full `pnpm test:golden` headless runs, `mix-preview.spec.ts` included, each with what it printed and its counts; a failure under load is re-run and both runs reported, never loosened | C8, R *(Done: `a23906a`, 2026-12-15, the four files only; F6 argued equivalent, accepted by R2; the gate passed (*Result*).)* |
| R2 | Reviewer: a fresh clone of C9's commit | — | `pnpm install` and the gate, headless (`mix-preview.spec.ts` included); at least 10 mutations of C9's priming and wake logic, each killed (for example: the priming back to 9 600 frames; the priming in one fill of the whole read-ahead; `primed` announced before `W` reaches `frame + readAhead`; the first refill not started when the play position moves; the `'port'` wake on `position` or `returned` removed; the check period changed), and P3 and F6 again (F6 judged if C9 calls it equivalent); the attacks R wrote and did not run; if feasible, the full parallel `pnpm test:golden` under CPU burners, recorded as evidence on G1, not as the gate | C9 *(**Done** 2026-12-15, a fresh clone of `a23906a`: no regression; 26 mutations, 19 killed, 2 timed out, 5 survived (N5, N11, N18 to C10); F6 equivalent; 15 attacks passed; the stress run found G2 (*Result*, *Review R2*).)* |
| C10 (`790cbee`, done 2026-12-15; approved by the user, "C10 yes") | **Tests only, no source change.** (1) `mix-feeder.test.ts`: cases that kill R2's surviving mutants **N5** (the epoch announced primed on the planned end of the priming rather than on the write frontier: a `'port'` fill cut short by the block limit must not announce primed until the frontier reaches `frame + readAhead`), **N11** (a `'port'` block's buffer bounded by one fill's chunk, `chunk × 8` bytes, not by the whole read-ahead), and **N18** (the feeder's stop on a stall during priming removed, so it loops; a case in which priming cannot advance and the feeder waits for a wake). (2) **G2:** the quanta comparison becomes **bracketing**: `mix-preview-check.ts`'s `counters()` reads the processor's stats before and after the tap's state, and `mix-preview.spec.ts` checks the tap's count of context quanta within `[stats₁.quantaMixed − QUANTA_TOLERANCE, stats₂.quantaMixed + QUANTA_TOLERANCE]`, `QUANTA_TOLERANCE` still 2; every other assertion unchanged (`framesMissing` 0 after priming, the position by whole quanta from the anchor, the tap's windows); the comment saying the two replies are "handled in different quanta" corrected | `packages/audio/src/mix-feeder.test.ts`, `apps/playground/src/mix-preview-check.ts`, `apps/playground/tests/media/mix-preview.spec.ts` | `pnpm exec vitest run --project audio`; N5, N11, and N18 each re-applied and killed; `git --no-pager diff --stat HEAD~1` lists only those files; then **the gate**, a separate step after C10's commit (AGENTS.md *Definition of done*, step 4): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, three full `pnpm test:golden` headless runs and the headed run, each with what it printed and its counts; a failure under load is re-run and both runs reported, never loosened | C9, R2 *(Done: `790cbee`, the three files only: tests for N5 and N11; N18 judged equivalent by the Coder rather than tested (for step P); the quanta comparison brackets the processor's readings. *Result*.)* |
| C11 (`c7e1b91`, done 2026-12-15) | **Tests only.** The quanta comparison uses the increases of the bracketed counts between two readings, so the tap's constant start offset from the processor cancels; `QUANTA_TOLERANCE` still 2 | `apps/playground/src/mix-preview-check.ts`, `apps/playground/tests/media/mix-preview.spec.ts` | `git --no-pager show --stat` lists the two files | C10 *(Done. Its gate showed tap-window failures, later found to be G3, not a regression of C11; *Result*.)* |
| C12 (`322b47a`, done 2026-12-15; a line of work approved by the user) | **Tests only.** G3: `compareTap` places a window at the whole-quanta gap (at least 0) that a `counters()` reading allows (within `QUANTA_TOLERANCE`, 2) and requires a bit-exact match with the mixer's own samples at one candidate gap; the spec requires the same gap for every window of a test and records `gapQuanta` in its annotations; non-vacuity shown by the Coder (a shift of one frame fails; a forced gap of 0 fails under an injected lag; one sample off by 10⁻³ fails) | `apps/playground/src/mix-preview-check.ts`, `apps/playground/tests/media/mix-preview.spec.ts` | the gate (AGENTS.md *Definition of done*, step 4): typecheck, lint, format, `pnpm test`, three full `pnpm test:golden` headless runs and the headed run; 12 standalone runs of `mix-preview.spec.ts` | C11 *(Done; its gate passed, *Result*. The gate of record for the stage's head.)* |
| U | The user, by hand, as *Session U's procedure* below: Google Chrome on Windows, speakers or headphones, the playground's dev server; the 20 s tone played with *Play audio* while the picture is scrubbed and after seeks, on the shared transport and on the port transport (forced by `transport: 'port'`), and optionally the crossfade plan; reported as heard or not, with the device and Chrome's version | — | — | C12's gate *(**Done 2026-12-16**, the user's report (*Result*, *Session U*): steps 1 to 5 on the shared transport on the dev server, Google Chrome 158.0.8127.109, the laptop's speakers; heard as expected; steps 6 (the port transport) and 7 (the crossfade) not tried. 2026-12-15, latest: C12's gate passed, so U is next; before: after C10's gate, as the user ordered; before that: after C9, possibly beside R2; before that: C8)* |
| P | Planner: the exit criteria on disk; documents | architecture §4 (`audio`'s entry point bullet), §10.4 as built, §13.5 (Web Audio and `SharedArrayBuffer` facts, WebView Android); the architecture-docs instructions' callout; the test instructions (*Audio tests*, *Media tests*: the new spec, the headers, the stripped-header pages, the fixture's filter); the glossary (*Preview host*, *Mix ring*, if the documents need them); `AGENTS.md` (*Current phase*, its list of what exists as code, *Definition of done* step 4's counts and spec list, *Environment*: the headers); the roadmap; [Phase 5](phase-5-playback-and-export.md) stage 5.1 (the host in the playback controller, `reopen`), [Phase 6](phase-6-desktop-shell.md) and [Phase 9](phase-9-android-app.md) (the headers in Electron and the WebView; the port transport on Android); this document; the commits of C10 to C12 in *Result*, N18's equivalence judged, and G1's closing rule and G3's placement as the user confirms them | C12's gate, U *(**Done 2026-12-16** (*Result*, *Step P*): the exit criteria checked on disk at `322b47a`, N18's equivalence judged by reading, the user's answers on G1 and G3 recorded, the documents of this row updated; no build run. 2026-12-15, latest; before: C10's gate, U; before that: R2, U; before 2026-12-15: R, U)* |

No session waits for a question (Q4.20 to Q4.24 answered on 2026-12-11, all as recommended).
C1 may run now; C2 to C5 follow it in order; C6 needs C5; C7 may run at any point before C8,
not while C6 or C8 has uncommitted playground changes; C8 needs every session. **The
configuration files the answers approve are edited by C6 alone:** `apps/playground/vite.config.ts`
(COOP `same-origin` and COEP `require-corp` in `server.headers` and `preview.headers`, nothing
else; Q4.21 (a)); `apps/playground/package.json` (`@moviemaker/audio`: `workspace:*`) and
`apps/playground/tsconfig.json` (a reference to `packages/audio`) (Q4.22 (a)); and
`pnpm-lock.yaml` (the playground's workspace link only, written by `pnpm install`). C7's
generator filter (Q4.23 (A)) is the fixture generator's code, not configuration. Any other change to a manifest,
tsconfig, lockfile, `eslint.config.js`, `tools/`, a Playwright configuration, CI, or
`vite.config.ts` beyond the two headers, in any session, stops for the user (LR4). **C8 owns
the stage's definition-of-done gate**; R re-runs it in a fresh clone; U is the user's; P runs
no build. Stage 4.3 is Complete when every criterion holds on disk, U is reported, and CI's
run of a pushed head carrying the stage is green, as the user reports. *(Before 2026-12-11: C1
needed no answer; C2 to C5 waited for Q4.20, C6 for Q4.21 and Q4.22, C7 for Q4.23, and C8 for
Q4.24.)* *(2026-12-14, resumed after an interruption: C1 to C8 committed locally on
2026-12-11, `642c4aa` to `588a3e0` with `d4a5ca6` and `d0afabc`, not pushed; R, U, and P not
done; G1, the shared transport's missing frames under load, awaits the user (*Result*).)*
*(2026-12-15: G1 a known limit by the user's choice (c), the thresholds kept, no code change;
R, U, and P next, in that order, U possibly beside R.)* *(2026-12-15, later: R done; G1 recurred
in R's fresh clone, so the user reopened it and approved session C9 ("C9 full"). Next: C9,
then R2, then U (possibly beside R2), then P. **C9 owns the definition-of-done gate** for the
stage's head (three full headless runs); R2 re-runs it in a fresh clone. C9 changes no
configuration: an edit to `eslint.config.js`, any `package.json`, `pnpm-lock.yaml`, a
Playwright configuration, CI, or `vite.config.ts` stops for the user, as does any public
interface or protocol message beyond *B* (LR4).)* *(2026-12-15, C10 approved: C9 done (`a23906a`)
and R2 done; the user approved session C10 ("C10 yes"), tests only, three files, no source
or configuration change. Next then: C10's commit, then **the gate** on it as a
separate step (three full headless runs and the headed run), then U, then P. A change to
`QUANTA_TOLERANCE` or to any other assertion of `mix-preview.spec.ts` than the bracketing
stops for the user.)* *(2026-12-15, latest: C10, C11, and C12 committed, tests only
(`790cbee`, `c7e1b91`, `322b47a`); C12 changed the tap-window assertion, a line of work the
user approved; **C12's gate is the gate of record** for the stage's head. Next: **U**, then
**P**, then the push, which is the user's.)* *(2026-12-16: U done (the user's report) and P done
(*Result*); stage 4.3 Implemented, not Complete. Next: the user commits the documents and
pushes the fourteen commits; CI's run of that head, green as the user reports, completes the
stage, which the Planner then closes.)* *(2026-12-16, closing: pushed with the documents as
`779f143`, fifteen commits `642c4aa` to `322b47a` ("fourteen" above miscounted); CI's run of
that head green, as the user reports; stage 4.3 Complete, *Result*, *Closing*.)*

**Session U's procedure** (2026-12-15; written by the Planner from `app.tsx`,
`mix-preview-check.ts`, `media-check.ts`, `media-jobs-check.ts`, and `vite.config.ts` at
`322b47a`; not run by the Planner). Not through Playwright: it starts Chrome with
`--mute-audio` (a default argument of `playwright-core` 1.65.1), so a headed run of the spec is
silent; and the spec's stored media live in its own browser profile.

1. Start the dev server, which sends the isolation headers (PG1):
   `cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev`. Open the URL it
   prints (by default `http://localhost:5173/`) in Google Chrome (Chromium has no AAC
   decoder). Turn the volume down first: the tone's amplitude is 0.25 (about −12 dBFS).
2. DevTools (F12), *Console* (type `allow pasting` if Chrome asks), paste and run:

   ```js
   const pg = globalThis.moviemakerPlayground;
   const { FIXTURE_MEDIA } = await import('/@fs/C:/git/easy-movie-maker/packages/media/src/fixtures/index.ts');
   const loc = {};
   for (const n of ['audio-aac-stereo-20s', 'video-h264-aac', 'photo-orientation-6', 'video-rotated-90', 'photo-png'])
     loc[n] = await pg.media.storeMedia(`${n}.bin`, FIXTURE_MEDIA.find((f) => f.name === n).base64);
   const jobs = await pg.jobs.start({});
   for (const n of ['audio-aac-stereo-20s', 'video-h264-aac'])
     console.log(n, (await pg.jobs.outcome(jobs, (await pg.jobs.prepareAudio(jobs, loc[n])).job)).status);
   await pg.media.loadMediaPlan(loc);
   await pg.mixPreview.arm({ plan: 'tone', locations: loc });
   ```

   It logs `done` twice. An error here is a finding: stop and report it.
3. Choose *Fixture* `media-plan` (listed once step 2 has run) and click **Play audio**.
   Expected: the 20 s tone, 440 Hz in the left channel and 880 Hz in the right, fading in over
   the first second and out over the last, otherwise steady: no click, gap, crackle, or change
   of pitch.
4. While it plays, drag the *Time* slider back and forth (the picture redraws; the audio must
   not react), or press the picture's *Play*.
5. Seek during play, in the console: `pg.mixPreview.seek(12 * 48000)` (to 12 s) and
   `pg.mixPreview.seek(0)` (to the start; this also replays the tone after it ends). Expected:
   a short silence (the priming, *N*), then the tone from that point, clean.
6. The port transport: `await pg.mixPreview.close(); await pg.mixPreview.arm({ plan: 'tone',
   locations: loc, transport: 'port' });`, click **Play audio**, and repeat 3 to 5;
   `(await pg.mixPreview.stats()).transport` shows `'port'`. The page stays isolated, so the
   transport is forced; the runtime choice on a page without the headers is PT6's, automated.
7. Optional, the crossfade: `await pg.mixPreview.close(); await pg.mixPreview.arm({ plan:
   'crossfade', locations: loc });`, click **Play audio**: about 3 s of `video-h264-aac`'s
   tone, a second copy crossfading over the first for 1 s in the middle, where the level may
   swell or dip smoothly (one tone at two phases). Each clip's audio (1.9 s) stops abruptly,
   which may click; judge the rest.
8. Report: heard as expected, or what was heard, when, and on which transport; the output
   device (speakers or headphones, and which); Chrome's version (`chrome://version`); and
   whether step 2 or the worklet failed on the dev server (this also records C6's dev-server
   check, which R found unrecorded).

*(Run by the user on 2026-12-16: steps 1 to 5 on the shared transport, as expected; steps 6
and 7 not tried; *Result*, *Session U*.)*

##### L. Shared files (hotspots)

`packages/audio/src/mixer.ts`, `mix-feed.ts`, `mix-frames.ts` (C1 only); `mix-protocol.ts`
(C3, then C4, then C5); `packages/audio/src/index.ts` and `index.test.ts` (C5 only);
`apps/playground/src/mix.worklet.ts` and `mix-preview-check.ts` (C6, then C8);
`apps/playground/package.json`, `tsconfig.json`, `vite.config.ts`, and `pnpm-lock.yaml` (C6
only); `packages/media/src/fixtures/index.ts` and `fixtures.test.ts` (C7 only; the registry is
generated). C6, C7, and C8 all build the playground, so they do not run at once.
*(2026-12-15:)* `packages/audio/src/mix-feeder.ts` and the three test files of C9's row: C9
only. *(2026-12-15, R2:)* `mix-feeder.test.ts` (C9, then C10);
`apps/playground/src/mix-preview-check.ts` (C6, C8, then C10) and
`apps/playground/tests/media/mix-preview.spec.ts` (C8, then C10). *(2026-12-15, latest:)*
the same two playground files: C10, then C11, then C12.

##### M. Exit criteria added by the plan

- RB1 to RB6, PR1 to PR7, FW1 to FW6, SK1 to SK5, PL1, PL2, HO1 to HO5, TR1 to TR4, and MX9 are
  pinned by PT1 to PT5 and C1's tests, and R's mutations are killed.
- `audio`'s root adds exactly *B*; `core`, `engine`, `platform`, and `app-state` are unchanged;
  `media` changes only in its fixtures (FX1, FX2, PT7); stage 4.2's G4, G5, and G7 are closed
  by C1.
- No change to `eslint.config.js`, `tools/`, a Playwright configuration, CI, or any manifest or
  tsconfig but the playground's (LR1 to LR3); the playground's changes are those Q4.21 (a) and
  Q4.22 (a) approved on 2026-12-11 (*K*).
- PT6 passes in Google Chrome headless and headed on Windows, with both transports and the
  stripped-header pages, and in CI; the gate is reported; U is reported by the user; CI's run
  of the head that carries this stage is green, as the user reports.
- G3 holds (RB3, PR4, PT1, PT2); G4 holds (MX9); the cost of `mix` per quantum is recorded.
- *(Added 2026-12-15, G1 reopened:)* SK3 and FW2 as amended hold and are pinned (C9), R2's
  mutations of them are killed, and R's survivors P3 and F6 are killed or, for F6, judged
  equivalent by R2; PT6's thresholds unchanged (`framesMissing` 0 after priming).
- *(Added 2026-12-15, R2:)* R2's surviving mutants N5, N11, and N18 are killed by C10's tests
  (N2 and N25 equivalent, F6 equivalent, as R2 judged); PT6's quanta comparison brackets the
  tap's count between two readings of the processor's stats (G2), `QUANTA_TOLERANCE` still 2,
  every other assertion unchanged.
- *(Added 2026-12-15, C10 to C12:)* N5 and N11 killed by C10's tests and N18 judged
  equivalent by C10, which step P checks; the quanta comparison over bracketed increments
  (C11); every tap window of a test bit-exact to the mixer at one whole-quanta gap from the
  anchor, the gap at least 0 and within `QUANTA_TOLERANCE` of a `counters()` reading (C12,
  G3).

##### N. Edge cases and known limits

- A fingerprint read by two segments at once at different shifts (a split clip with a
  transition) takes two lanes holding the same file's frames; at the same shift, one.
- More runs audible at once than lanes (8 by default) leaves the extra ones silent, counted in
  `lanesExhausted`; the skeleton's plans have at most three.
- A seek past the plan's last segment, or a plan with no audio, plays silence and still primes
  (nothing to write); the processor still runs, so stage 4.4's clock has a context to follow.
- A segment not prepared is silent and reported once (FW4); the playground prepares first, and
  connecting preparation to `reopen` is [Phase 5](phase-5-playback-and-export.md) stage 5.1's.
- An edit during playback may leave a gap of up to one fill for the segments whose source frames
  changed (PL2); a volume or fade edit loses nothing.
- Every 2^30 frames (6 h 12 min) of play from one seek, a refill gap of one priming (SK5).
- With `'port'`, the processor's message handler allocates a message per block on the audio
  thread (about two a second per run at the defaults) and once per 8 quanta for the play
  position; with `'shared'`, nothing after start. PT6 measures both for missing frames; neither
  can show a glitch of the output device itself (Q4.24).
- Per MDN's compatibility data, Android's WebView has no `SharedArrayBuffer`, so the Android app
  would use the port transport whatever its headers; [Phase 9](phase-9-android-app.md) stage
  9.5 checks it on a device. Electron's pages need the two headers from its protocol handler
  ([Phase 6](phase-6-desktop-shell.md)).
- No latency correction and no tie to the picture: the processor's position advances by quanta
  from the anchor; stage 4.4 adds the clock.
- The dev server's worklet is checked by hand only (C6); the gate runs the built playground.
  *(2026-12-16: checked by the user in session U: on the dev server the worklet loaded
  unbundled and the host played on the shared transport, which it chooses only on a
  cross-origin isolated page, TR1.)*
  Unbundled, `core`'s root evaluates its project-file module and Zod (stage 4.2 *K*); the
  playground has no CSP, so this works, but an app with one must bundle the worklet.
- Under the headers, every page of the playground is cross-origin isolated, which changes what
  it may load cross-origin (nothing today) and makes `performance.now()` finer.
- Stage 4.2's G6 (a reader kept one fill longer) and G8 (unit-test timeouts under load) stay
  as placed.
- *(Added 2026-12-15, G1; rewritten the same day when G1 was reopened:)* on a loaded machine
  the shared transport has missed frames twice, each in a full parallel gate run: 33 216
  frames (0.69 s) in C8's and 16 384 (0.34 s) in R's fresh clone; 115 standalone runs under
  artificial load missed none. Until C9, the smallest margin was the priming: 9 600 frames
  (200 ms) written when the processor starts, against which the worst measured fill (117 ms)
  and read (111 ms) are about 0.6 (*Result*, G1; the earlier "about an eighth of at least
  700 ms" measured after the first refill, the wrong baseline). C9 primes the whole read-ahead
  (SK3), so the first refill has about 1 s at the default. The test's thresholds stay
  (`framesMissing` 0 after priming). The devices are measured in
  [Phase 9](phase-9-android-app.md) stage 9.5. *(Before the rewrite: one miss, "a known limit",
  the worst stall "about an eighth of the ring's smallest level", reopening "on a recurrence
  on a quiet machine, or on a recorded feeder stall longer than the ring's margin".)*
- *(Added 2026-12-15, with SK3 as amended:)* a seek, and the 2^30 rollover (SK5), stays
  silent until the whole read-ahead is written: at the defaults two fills of 24 000 frames
  rather than one of 9 600, so the silence grows by about one fill's time (3 to 6 ms at the
  median, up to 117 ms under load in G1's investigation; inferred, not measured on the new
  code). A larger `readAhead` lengthens it in proportion.
- *(Added 2026-12-15, G2:)* PT6 cannot read the processor's count and the context's at one
  instant: each is answered by its own node's handler on the audio thread, and under load the
  thread renders catch-up bursts between the two. Until C10 the spec compared one reading of
  each (30 quanta, 80 ms, apart in R2's stress run); C10 brackets the context's count between
  two readings of the processor's. A failure of the bracketed check is a real miscount.
  *(2026-12-15, latest: C11 compares the increases between two bracketed readings, so the
  tap's start offset cancels; part of what was read as this race was G3, below.)*
- *(Added 2026-12-15, G3, C12:)* Chrome's context clock sometimes jumps 4 or 8 render quanta
  right after a context's first quantum (on the port transport in 3 of 12 standalone runs;
  neither the mix processor nor the tap is called for the skipped frames). The audio stays
  contiguous and correct, but from then on the processor's `position` lags the context time
  by those quanta (512 or 1 024 frames, up to about 21 ms), constant afterwards, so the
  anchor pair (PR6) is not a mapping between play position and context time. PT6 allows for
  it (C12: one gap per test, at least 0); stage 4.4's clock must not rely on the pair as
  taken (*Result*, G3; stage 4.4).

##### O. Not in stage 4.3

The preview clock, `getOutputTimestamp()` and `outputLatency`, and the picture following the
audio (4.4); the playback controller and connecting preparation and `reopen` in `app-state`
([Phase 5](phase-5-playback-and-export.md) stage 5.1); export's mixing (Phase 5 stage 5.3); the
headers and the worklet in Electron (Phase 6) and Android's WebView (Phase 9); speed, pitch,
time-stretch, ducking, and a limiter (Phase 8); stage 4.2's G6 and G8. *(2026-12-14: G8 was
done in this stage after all, by `d0afabc`, approved by the user; *Result*, D5.)*

#### Result

**Complete (2026-12-16)** (*Closing*, at the end of this *Result*): the stage's fifteen commits
pushed with the documents as `779f143`, and CI's run of that head green, as the user reports.
*(History, step P, 2026-12-16:)* Implemented, not Complete: session U reported by the user and
every exit criterion checked on disk at `322b47a` (*Session U* and *Step P*, below), awaiting
the push and CI. *(History, the paragraph as written before step P:)* In progress (2026-12-14, resumed after an
interruption); not step P. Written by the
Planner on 2026-12-14 from `git --no-pager log` and `git show --stat` of the eleven commits and
from the code at `588a3e0`; the gate numbers, PG3's check, and the load investigation are the
Coder's reports, marked as such. No exit criterion has been checked on disk yet (step P).
Sessions C1 to C8 are committed locally on top of `origin/main` `69b7b07`, all dated
2026-12-11, none pushed: C1 `642c4aa`, C2 `3982125`, C3 `1a5f93a`, C4 `c2a5049`, C5
`af4e96e`, C6 `3b84cfd`, then `d4a5ca6` and `d0afabc` (both approved by the user), C7
`18ffa49` and `5a4f228`, C8 `588a3e0` (HEAD). Review R, session U, and step P are not done.
**G1** was open until 2026-12-15, when the user chose (c): a known limit, the test's
thresholds kept, no code change (below). *(2026-12-15, later: review R done; G1 recurred in
R's fresh clone, so the user reopened it and approved session C9, "C9 full"; C9, R2, U, and
P remain.)* *(2026-12-15, latest: C9 committed as `a23906a` (HEAD), its gate passed; R2 done
in a fresh clone of it; G2 opened and, with R2's three test gaps, given to session C10, tests
only, approved by the user (since committed, below); C10's gate, U, and P remained then. The C9 and R2
numbers below are the Coder's and the Reviewer's reports (the Reviewer's notes outside the
repository), marked as such.)* *(2026-12-15, latest: C10, C11, and C12 committed, tests
only (HEAD `322b47a`, fourteen commits on `69b7b07`, none pushed); C12's gate passed; G2
resolved; G3 found and allowed for; U, P, the push, and CI remain. The C10 to C12 numbers are
the Coder's reports; the commits' files are from `git show --stat`.)*

- **What landed, by session** (from the commits and the code).
  - **C1** (`642c4aa`; five files, as *K* lists): MX9, `mixer.ts`'s `addSegment` reads
    `pull`'s count as `min(floor(n), wanted)` when `n >= 0` and as 0 otherwise (NaN included);
    G5, the cut of a segment's audible frames one function, `audibleFrames` in `mix-frames.ts`,
    called by `buildSchedule` and `planNeeds`; G7, `mix-frames.ts`'s comment one line;
    `MixSource.pull`'s comment states the clamp. Tests in `mixer.test.ts` and
    `mix-frames.test.ts`.
  - **C2** (`3982125`; two files): `mix-ring.ts` (`mixRingLayout`, `createMixRingBuffer`,
    `createMixRingWriter`, `createMixRingReader`; fingerprints of at most 96 characters) and
    `mix-ring.test.ts`; internal.
  - **C3** (`1a5f93a`; three files): `mix-processor.ts` (`MIX_PROCESSOR_NAME`
    `'moviemaker-mix'`, `defineMixProcessor` over an internal `defineMixProcessorWith`, its
    mixer from `createAudioMixerWith`), `mix-protocol.ts`, `mix-processor.test.ts`.
  - **C4** (`c2a5049`; three files): `mix-feeder.ts` (`startMixFeeder` over an internal
    `startMixFeederWith`; a check every 10 ms, priming of 9 600 frames, fills of half the
    read-ahead, two blocks in flight per lane with `'port'`), the feeder's messages in
    `mix-protocol.ts`, `mix-feeder.test.ts`. *(2026-12-15: C9 raises the priming to the whole
    read-ahead, SK3 as amended.)*
  - **C5** (`af4e96e`; four files, `mix-protocol.ts` unchanged): `mix-preview-host.ts`
    (`createMixPreviewHost` and `chooseMixTransport` over an internal
    `createMixPreviewHostWith`; read-ahead 48 000 frames by default, 9 600 to 480 000; 8 lanes
    by default, at most 32; a resume timeout of 1 000 ms), `mix-preview-host.test.ts`; the
    root's additions, as *B*: `MixTransport`, `MIX_PROCESSOR_NAME`, `defineMixProcessor`,
    `MixProcessor`, `MixProcessorBase`, `MixWorkletScope`, `startMixFeeder`, `MixFeederOptions`,
    `MixFeederScope`, `chooseMixTransport`, `createMixPreviewHost`, `MixPreviewFailure`,
    `MixPreviewFailureCode`, `MixPreviewHost`, `MixPreviewHostOptions`, `MixPreviewResult`, and
    `MixPreviewStats`; `index.test.ts`.
  - **C6** (`3b84cfd`; ten files): the configuration below; `src/mix.worklet.ts` (the three
    worklet globals declared locally, `defineMixProcessor` registered as `MIX_PROCESSOR_NAME`);
    `src/mix-feed.worker.ts` (the browser `MediaAccess` and `AppPaths`,
    `createPreparedAudioSource`, `startMixFeeder(self, { source })`, and an answer to the page's
    isolation question); `src/mix-preview-check.ts` (the hook); `src/worker-url.d.ts` (the
    local `declare module '*?worker&url'`); `src/mix-preview-shared.ts` (D1); `src/app.tsx`
    (the hook installed in an effect and the *Play audio* button calling `startMixPreview`, as
    PG5 plans). **PG3's check** (the Coder's, Chrome 158, the built playground): the worklet
    chunk refers to no `self`, `location`, or `importScripts`; a `SharedArrayBuffer` posted on
    the processor's port arrived shared and `Atomics` worked on it. The dev server's worklet by
    hand: no record reached this document (not established).
  - **`d4a5ca6`** (after C6's stop, approved by the user): D4.
  - **`d0afabc`** (approved by the user): D5.
  - **C7** (`18ffa49`; five files, as *K* lists): the generator's `MOVIEMAKER_FIXTURES` filter
    (`generate.ts`, `generate.spec.ts`); `audio-aac-stereo-20s.fixture.ts`, 326 927 bytes
    (`git show --stat`); the registry and `fixtures.test.ts`. `5a4f228` (two files): D6.
  - **C8** (`588a3e0`; three files): the test tap, a second processor in `mix.worklet.ts`
    (`moviemaker-mix-tap`, the last 2^20 context frames kept for the page); the hook's play,
    seek, stats, scrub, and tap comparison in `mix-preview-check.ts`;
    `tests/media/mix-preview.spec.ts`, 9 tests: on each transport, isolation and the runtime
    choice, the tone for 15 s while the picture is scrubbed, a seek to 12 s, and the crossfade
    plan with the cost of `mix`; then one check that every group ran.
  - **C9** (`a23906a`, 2026-12-15; four files, as *K* lists: `mix-feeder.ts`, 15 lines
    changed, and `mix-feeder.test.ts`, `mix-processor.test.ts`, `mix-preview-host.test.ts`):
    the priming is the whole read-ahead, written in fills of at most half of it, and the epoch
    announced primed once the write frontier reaches `frame + readAhead` (SK3 as amended);
    `MIX_FEEDER_PRIME_FRAMES` gone; the tests that pinned 9 600 frames follow the amended rule;
    new cases for P3 and for the whole read-ahead at `primed` and the first refill on a move,
    on both transports; the three test files import the root's exports from `./index`. F6
    argued equivalent rather than tested (a stop aborts the fill in flight and closes the feed,
    which answers `aborted`).
  - **C10** (`790cbee`, 2026-12-15; three files, as *K* lists: `mix-feeder.test.ts`,
    `mix-preview-check.ts`, `mix-preview.spec.ts`; tests only): cases killing N5 and N11;
    N18 judged equivalent by the Coder rather than tested (step P judges it); the quanta
    comparison brackets the tap's count between two readings of the processor's stats.
  - **C11** (`c7e1b91`, 2026-12-15; two files, `mix-preview-check.ts` and
    `mix-preview.spec.ts`; tests only): the comparison uses the increases of the bracketed
    counts between two readings, so the tap's constant start offset cancels;
    `QUANTA_TOLERANCE` still 2.
  - **C12** (`322b47a`, 2026-12-15; the same two files, 92 lines added and 18 removed; tests
    only; a line of work the user approved): G3's allowance. `compareTap` places a window at
    the whole-quanta gap (at least 0) a `counters()` reading allows, within
    `QUANTA_TOLERANCE` (2), and requires a bit-exact match with the mixer's own samples at
    one candidate gap; the spec requires the same gap for every window of a test and records
    `gapQuanta`. Non-vacuity (the Coder's): a shift of one frame fails; a forced gap of 0
    fails under an injected lag; one sample off by 10⁻³ fails.
- **Configuration (C6 only, as Q4.21 (a) and Q4.22 (a) approved; read in `git show
  3b84cfd`).** `apps/playground/vite.config.ts`: one object with `Cross-Origin-Opener-Policy:
  same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on `server.headers` and
  `preview.headers`, nothing else; `apps/playground/package.json`: `@moviemaker/audio`:
  `workspace:*`; `apps/playground/tsconfig.json`: a reference to `../../packages/audio`;
  `pnpm-lock.yaml`: three lines, the playground's link to `packages/audio`. `git --no-pager
  diff --name-only 69b7b07 HEAD` lists no `eslint.config.js`, `tools/`, Playwright
  configuration, CI file, or other manifest or tsconfig, and nothing in `engine`, `platform`,
  or `app-state`.
- **Gate (C8, the Coder's, run g10, on `588a3e0`).** `pnpm test`: 113 files, 9 084 tests
  passed. `pnpm test:golden` headless: 268 passed, 2 skipped, 2 failed: `mix-preview.spec.ts:347`
  on the shared transport (the 15 s tone: "source frames the ring did not hold", expected 0,
  received 33 216, about 0.69 s; the port variant passed) and the dependent check that every
  group ran (`:514`); a re-run of the nine `mix-preview.spec.ts` tests passed. Headed run: 270
  passed and 2 skipped.
- **Gate again (the Coder's, 2026-12-14, at `588a3e0`; the machine not quiet: CPU at 80 to
  85 % from VS Code, a pyright node process, and adb).** `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; `pnpm test` 113 files, 9 084 tests passed; `pnpm test:golden`
  headless three full runs, the same counts each: `chromium` 90, `platform` 22, `media` 160
  (158 passed and 2 skipped), 270 passed and 2 skipped, none unexpected, none flaky;
  `mix-preview.spec.ts` passed in every run (264 s, 163 s, 160 s). The headed run was not
  repeated. Browser tests: 272, 11 more than stage 4.2's 261: the 9 of `mix-preview.spec.ts`
  and, inferred, one each in `media.spec.ts` and `jobs.spec.ts` for the sixteenth fixture.
  Two untracked diagnostic files were removed from the working tree (copies outside it).
- **Gate (C9, the Coder's, on `a23906a`, 2026-12-15).** `pnpm typecheck`, `pnpm lint`, and
  `pnpm format:check` exit 0; `pnpm test` 113 files, 9 094 tests passed (10 more than at
  `588a3e0`); `pnpm test:golden` three full headless runs and one headed run, each 270 passed
  and 2 skipped (`chromium` 90, `platform` 22, `media` 160 with the 2 skipped). Browser tests
  still 272.
- **Gate (C12, the Coder's, on `322b47a`, 2026-12-15; the gate of record for the stage's
  head).** `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 113
  files, 9 096 tests passed; `pnpm test:golden` three full headless runs and one headed run,
  each 270 passed and 2 skipped (`chromium` 90, `platform` 22, `media` 160 with the 2
  skipped), none failed. The first third run was disrupted by a machine suspend
  (`net::ERR_NETWORK_IO_SUSPENDED`, a test timed out after 40.9 min, seven failures in
  consequence) and re-run in full (3b), clean. A nonzero `gapQuanta` in run 1 (the port
  crossfade, 4); the shared tone passed in every run. C12's own 12 standalone runs of
  `mix-preview.spec.ts`: no failure, three with a nonzero gap (4, 8, 4); three runs under 6
  CPU burners passed. C10's and C11's gates are superseded by it: C11's showed tap-window
  failures, which were G3, not a regression of C11. Browser tests still 272.
- **Deviations** (for R and P to judge; D4 and D5 approved by the user):
  - **D1** `apps/playground/src/mix-preview-shared.ts`, not in C6's file list: the two message
    names of the page's isolation question to the feeding worker, shared by both.
  - **D2** The internal factories `defineMixProcessorWith` and `startMixFeederWith`, besides
    the planned `createMixPreviewHostWith` (*B*): exported from their modules, not from the
    root, as `createAudioMixerWith` is.
  - **D3** The tone plan has a 20 s photo clip (`tone-backdrop.jpg`) under the music clip, not
    in PG5: a movie with no pictures has duration 0 (the Coder's finding), so the music alone
    would not play.
  - **D4** `d4a5ca6`: `capabilities.spec.ts`'s device test (line 509) expected
    `crossOriginIsolated` false and failed under the headers; C6 stopped as *K* says, and the
    user approved expecting `true`, which Q4.21 (a) makes the truth; nothing loosened.
  - **D5** `d0afabc`: stage 4.2 G8's explicit timeouts, 60 s, in `core`'s `compile.test.ts`,
    `media`'s `prepared-audio-job.test.ts`, and `audio`'s `mix-plan.test.ts` (four tests by the
    commit's subject); `mix-plan.test.ts` was not among G8's files. So `core` and `media` each
    change by one test's timeout beyond what *M* lists (`core` unchanged; `media` only in its
    fixtures), and stage 4.2's G8 is done.
  - **D6** `5a4f228`: `media.spec.ts` and `jobs.spec.ts`, outside C7's file list, now expect
    16 fixture modules instead of 15.
  - *Not a deviation:* the *Play audio* button is PG5's and C6's (*K*).
- **G1, closed (2026-12-16) on CI's green run of the pushed head (*Closing*); reopened
  (2026-12-15, later), remediated by session C9; a known limit from the
  user's choice (c) earlier that day until then; opened 2026-12-14; the stage's own
  numbering, the first gap of stage 4.3.** The shared
  transport's 15 s tone missed 33 216 source frames (about 0.69 s) once, in C8's full headless
  run; the port variant passed in the same run, the nine tests passed on a re-run, and three
  later full runs on a busy machine passed. An investigation afterwards under artificial CPU
  load (the Coder's, an instrumented feeding worker in a scratch copy outside the repository,
  since removed) saw the worker's timer fire with gaps of 50 to 170 ms and
  `Blob.arrayBuffer` calls taking up to 143 ms: the feeder can starve on a busy machine. Its
  conclusion was not recorded and no fix is in the tree. At the defaults the ring holds at
  most 1 s ahead (48 000 frames), refilled in fills of 0.5 s, after a priming of 0.2 s
  (inferred from the code: a fill delayed past the frames ahead leaves the processor reading
  unwritten frames, counted missing). *(2026-12-15: C9 makes the priming the whole read-ahead,
  1 s, SK3 as amended.)* The user's options (as put on 2026-12-14):
  - **(a)** raise the feeder's priming or read-ahead (SK3's 9 600 frames; the host's default
    48 000), trading memory and seek latency for slack;
  - **(b)** reduce what blocks the feeder on its path: the reader's slow `Blob.arrayBuffer`
    reads and lock waits, measured, not inferred from timer gaps alone;
  - **(c)** accept it as a known limit of a loaded machine and keep the test's thresholds
    (`framesMissing` 0 after priming).
  - **Recommended:** investigate first: a Coder session that reproduces the failure under a CPU
  burner and measures where the feeder's time goes (fill duration, reads, lock waits, timer
  lateness) before choosing (a), (b), or (c); no threshold changes, and none in the meantime
  (AGENTS.md *Environment*). The Reviewer's R also judges G1.
  - **The investigation (2026-12-14 to 2026-12-15; the Coder's, in a scratch copy outside the
    repository; its report, `C:/tmp/g1/REPORT.md`, factual; no fix prototyped; the burner
    processes stopped; the repository unchanged).** 115 valid runs, **none with a missing
    frame**: a diagnostic spec with no burner 10, with 14 CPU burners 10, with 14 burners and
    the gate's other specs looping 8, with 28 burners 10, with 14 burners headed 9; the
    repository's own `mix-preview.spec.ts` in sets m1 11, m2 53 (both transports at 0, 8, and
    14 burners, 5 of them on the shared transport at 20 burners), and chk2 4. 10 runs invalid
    or unfinished, as the report counts them, from these causes: in m1, nine timeouts waiting
    for 15 s of context time, the `AudioContext` clock stalling for about 8 minutes while
    nothing changed and running again once the loop stopped (likely an audio-device or session
    window; it did not recur in m2); two runs at a 4-minute `page.goto` timeout, not audio; one
    headed run interrupted. *(The causes listed number 12 against the count of 10; the report
    does not reconcile them.)*
  - **Stalls measured** (the worst per set): the feeding worker's timer gap 84 to 125 ms,
    `Blob.arrayBuffer` up to 111 ms, a fill up to 117 ms; the page's main-thread lag up to
    5.6 s, which does not hold the feeder (it runs in its own worker). Medians:
    `Blob.arrayBuffer` 1.7 to 3.2 ms, a fill 3 to 6 ms. The ring's level stayed at 700 ms or
    more after priming in every run (read-ahead 48 000 frames, 1.0 s; fills of 24 000; the
    level between 1.0 and 1.5 s): the worst stall is about an eighth of the smallest level.
    *(Corrected 2026-12-15 from R's analysis: 700 ms is the level after the first refill
    (9 600 + 24 000 frames), not the smallest margin. When the epoch is announced primed the
    ring holds 9 600 frames (200 ms) and the processor starts at once, so the first refill
    must land within 200 ms; the worst measured fill (117 ms) and `Blob.arrayBuffer` (111 ms)
    are about 0.6 of that, not an eighth.)*
  - **The gate's failure unexplained.** 33 216 frames are 0.692 s; the feeder would have had
    to deliver nothing for about 1.7 to 2.2 s, which no measurement comes near. A stall of the
    whole Chrome process or of the audio clock is not ruled out. It happened once, in a full
    run on the machine at its busiest (Photomatix and Docker running); four later full runs
    passed, as the report counts them (the three of 2026-12-14 and a fresh gate).
  - **Decision (the user, 2026-12-15): (c).** *(Superseded later that day by the reopening
    below; kept as taken.)* A known limit of a loaded machine (*Plan* *N*);
    the test's thresholds kept (`framesMissing` 0 after priming); no code change; options (a)
    and (b) not taken. **Reopens on** a recurrence on a quiet machine, or a recorded stall of
    the feeder longer than the ring's margin (the frames ahead at that moment, at least 700 ms
    in every measured run). A gate failure of this kind under load is re-run and both runs
    reported, never loosened (AGENTS.md *Environment*). The devices are measured in
    [Phase 9](phase-9-android-app.md) stage 9.5 (the port transport, which the WebView uses).
    **R still judges G1** and this evidence.
  - **Recurrence (review R, 2026-12-15; the Reviewer's notes).** In R's fresh clone of
    `588a3e0`, the full headless `pnpm test:golden` run (CPU at about 45 %: the Docker
    backend about 1.1 cores and VS Code about 0.9, nothing else above 0.15; not a quiet
    machine, not a burner load) failed `mix-preview.spec.ts:347` on the shared transport ("source
    frames the ring did not hold", expected 0, received **16 384**, exactly 128 quanta of 128
    frames, about 0.34 s) and the dependent group check (`:514`); 268 passed, 2 skipped. A
    re-run of the nine `mix-preview.spec.ts` tests passed. Both failures so far came in full
    parallel runs; the 115 standalone runs under artificial load never failed. This is the
    reopen condition the user set with (c).
  - **The margin, corrected (R's analysis).** The smallest margin of the design is the
    priming: at `primed` the ring holds 9 600 frames (200 ms), the processor starts at once,
    and the first fill after priming, `[9 600, 33 600)`, must land within those 200 ms; with
    `'shared'` that fill is started only by the 10 ms timer (FW2). The worst measured fill
    (117 ms) and read (111 ms) use about 0.6 of 200 ms; the "about an eighth" above used the
    700 ms level after that fill. The *Plan*'s *N* and AGENTS.md are corrected to match.
  - **Hypothesis, unproven (R's arithmetic, not a measurement).** 33 216 = 33 600 − 384 (three
    quanta), consistent with frames `[384, 33 600)` missing, a run present only from the
    second fill after priming; and 33 216 + 33 600 = 66 816 = 522 × 128, consistent with a gap
    from the frontier 33 600 to a resynchronisation at a quantum boundary. Neither is
    established, and R offers no such reading of 16 384 (128 × 128). A recurrence after C9
    should record the stats at the anchor.
  - **Decision (the user, 2026-12-15, later): reopen G1, "C9 full".** Session C9 (*Plan* *K*):
    the priming raised to the whole read-ahead (SK3, SK4 as amended); the refill's wake stated
    (FW2 as amended: with `'port'` already on `position` and `returned`, with `'shared'` the
    10 ms timer, unchanged; no new protocol message, so no question for the user); the tests
    that pin the old priming updated, new tests killing R's survivors P3 and F6; the three
    test files importing the root's exports from `./index`; `mix-preview.spec.ts`'s thresholds
    unchanged. C9 owns the gate (three full headless runs); then R2 (a fresh clone, the gate,
    at least 10 mutations of the new priming and wake logic, R's unrun attacks, a CPU-burner
    stress of the full parallel suite if feasible), U, and P. No change to `eslint.config.js`,
    any `package.json`, `pnpm-lock.yaml`, a Playwright configuration, CI, or `vite.config.ts`.
  - **Status after C9 (2026-12-15, latest).** The fix is in place (`a23906a`, SK3 as amended:
    the first refill has about 1 s at the default, not 200 ms). G1's symptom has not recurred:
    absent in the Coder's three headless runs and one headed run and in R2's two headless runs
    (five full headless runs and one headed at `a23906a`), and in R2's stress run under 12 CPU
    burners (CPU 81 to 96 %), where the shared tone passed: seven full runs in all. G1 stays
    open, **to be watched in CI** on the pushed head (proposed, for the user to confirm:
    closed on CI's green run of it if no full run has missed a frame); a recurrence after C9
    records the stats at the anchor (above) and stops for the user.
  - **Status after C12 (2026-12-15, latest).** The symptom (the ring missing frames on the
    shared tone) has not recurred in any run since C9, about fifteen full or standalone runs
    with R2's stress run (the Coder's and the Reviewer's counts). G1 stays open, watched in CI;
    **the closing rule above awaits the user's confirmation** (*§7*).
  - **Closing rule confirmed (the user, 2026-12-16).** G1 is closed on CI's green run of the
    pushed head, provided no full run has missed a frame. **Status at step P: fix in place
    (C9, `a23906a`), to be closed on CI's green run of the pushed head.** No run since C9 has
    missed a frame (the C12 gate's four full runs, read in the Coder's reports at step P,
    `framesMissing` 0 in every tone, seek, and crossfade case), and the user heard no gap on
    the shared transport in session U. A recurrence before then stops for the user, with the
    stats at the anchor recorded.
  - **Closed (2026-12-16, closing).** CI's run of the pushed head `779f143`, whose code is
    `322b47a`'s, is green, as the user reports (no run id given), and no full run since C9 has
    missed a frame. By the confirmed rule, **G1 is closed**, the fix in place (C9, `a23906a`).
    A missed frame in a later full run, or in a device run of
    [Phase 9](phase-9-android-app.md) stage 9.5, reopens it.
- **G2, opened 2026-12-15 by R2; resolved by sessions C10 and C11 (tests only; C10 approved
  by the user, "C10 yes").** PT6's quanta comparison is load-sensitive, racy by
  construction: `counters()` (`mix-preview-check.ts`) posts `host.stats()` and `tap.state()`
  together, but each is answered by a different node's handler on the audio thread, and nothing
  makes both run in the same quantum; under load the thread renders catch-up bursts between the
  two message tasks. In R2's stress run `mix-preview.spec.ts:347`, the **port** tone, failed:
  "5603 quanta mixed, 5633 rendered by the context", expected at most 2, received 30 (about
  80 ms), with `framesMissing` 0 and the failure, issues, lanes, and primed checks passing;
  `:514` (every group ran) failed in consequence. Not a missed frame and unrelated to the
  priming (R2's reading: a node in the graph cannot skip `process` calls while another
  renders). The spec's comment, that the two replies are "handled in different quanta" and so
  differ by at most 2, assumed what does not hold. **Resolution (C10):** a bracketing check,
  the processor's stats read before and after the tap's state and the tap's count within
  `[stats₁ − 2, stats₂ + 2]`, `QUANTA_TOLERANCE` kept at 2, every other assertion unchanged,
  the comment corrected (*Plan* *K*, *M*, *N*). *(2026-12-15, latest: done in `790cbee`; C11,
  `c7e1b91`, compares the increases between two bracketed readings, so the tap's start offset
  cancels. By C12's reading, R2's 30 quanta and a later 1 062 against 1 058 were G3 as well,
  hidden by the order of the assertions; the bracketing stays, since the race it removes is
  real by construction.)*
- **G3, found 2026-12-15 by C12 (the Coder's; the stage's own numbering, not stage 4.2's G3
  of *M*): Chrome's context clock jumps at a context's start.** In 3 of 12 standalone runs, on
  the port transport, the clock jumped 4 or 8 render quanta right after the first quantum:
  neither the mix processor nor the tap was called for frames 128 to 639, and the
  processor's log of `currentFrame` read 0, 640, … rather than 0, 128, 256, …. The anchor
  pair {position 0, context frame 0} (PR6, taken at the first mixed call) is right for
  quantum 0, but from then on `position` lags the context time by a whole number of quanta
  (512 or 1 024 frames, at most about 21 ms), constant afterwards. The audio is contiguous
  and correct, and the exact-position checks (the anchor's position after a seek) are
  unaffected. The old window placement, `anchor.contextFrame + (output − anchor.position)`,
  assumed no gap, so every sample of a window differed (best shift +512, no sample wrong at
  that shift). **In 4.3: allowed for by C12** (*K*), not a defect of the host.
  **For stage 4.4 (placement confirmed by the user on 2026-12-16):** the anchor pair is not
  a valid mapping between play position and context time after such a jump, and stage 4.4's
  clock builds on it with `getOutputTimestamp()`; its plan re-takes the anchor (at a later
  quantum, or when the context advanced more than one quantum between two calls of
  `process`) and amends PR6 then. **PR6 as written needs no amendment now:** it describes
  what is recorded, as built and pinned by PT2; it is annotated with this finding. The stage
  4.4 section carries it as an input.
- **Review R (2026-12-15; the Reviewer, a fresh clone of `588a3e0`; notes outside the
  repository).** `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0;
  `pnpm test` 113 files, 9 084 tests passed; `pnpm test:golden` headless 268 passed, 2
  skipped, 2 failed (G1's recurrence, above), the nine `mix-preview.spec.ts` tests passing on
  a re-run. **No hard violation.** The configuration is as approved (`git diff --stat
  69b7b07..588a3e0`); D4 to D6 weaken nothing; RB2's publication, RB3, RB4, PR2, PR4 to PR6,
  SK2, SK4, FW5's race, HO1, TR1, LR1, and PR7 hold by reading.
  - **Mutations:** 51 run, 49 killed, **2 survived**: **P3** (the processor's quanta count
    wrong for render sizes other than 128) and **F6** (a feeder fill finishing after a stop
    is written). Both go to C9 (F6 possibly equivalent: a stop aborts the fill in flight and
    closes the feed, which then answers `aborted`; C9 shows it or kills it, R2 judges).
  - **Standards:** `mix-processor.test.ts`, `mix-feeder.test.ts`, and
    `mix-preview-host.test.ts` import root exports (`MIX_PROCESSOR_NAME`,
    `defineMixProcessor`, `MixProcessor`, `startMixFeeder`, `MixTransport`) from their
    modules, not from `./index` (test instructions, *Unit test style*; *Plan* *I*): C9.
  - **Documents, fixed in the *Plan* text on 2026-12-15 without changing a rule:** PR3's
    wording (with `'port'` `process` posts a position every 8 quanta, and a `flushed` at the
    rollover); the carried criterion's "in a worklet" (PT6 measures on the page); G1's margin
    (200 ms, above; *N*).
  - **Judgement items, not fixed; proposed for step P and the user:** the dev server's
    worklet and headers check by hand (C6's row) has no record (not established; P records
    it so unless U or C9 does it); multi-line comments in `mix-ring.ts` (lines 5 to 14),
    `mix-protocol.ts` (7 to 9), and `mix.worklet.ts` (16 to 18), a clean-up in the next
    change touching those files (C9 touches none of them); the playground's
    `createHostWithNode` swaps `globalThis.AudioWorkletNode` to capture the host's node,
    fragile but test-only and commented, a known limit; `mix-preview.spec.ts` assumes
    128-frame quanta (`position` advancing by `quantaMixed × 128`), true in Chrome today,
    while `audio` itself reads `n` per call (PR2, pinned by PT2), a known limit; PT6's "the
    epoch changes" is not observable through *B* (the spec shows the seek by `primed`,
    `quantaMixed` 0, and the anchor), a wording point for P.
  - **Attacks:** written by R, not run; R2 runs them.
- **Review R2 (2026-12-15; the Reviewer, a fresh clone of `a23906a`; notes outside the
  repository).** `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0;
  `pnpm test` 113 files, 9 094 tests passed; two full `pnpm test:golden` headless runs, each
  270 passed and 2 skipped (`chromium` 90, `platform` 22, `media` 160 with the 2 skipped),
  `mix-preview.spec.ts` 9 of 9 in both; C9's diff the four files only, no configuration
  change. **Stress run** (12 CPU burners, CPU 81 to 96 %, median 85 %; evidence, not the
  gate): 268 passed, 2 skipped, 2 failed, G2 (above); the shared tone passed.
  - **End of the range** (by reading and a throwaway test of 31 cases, all passing, not
    kept): a plan or clip shorter than the read-ahead, a seek near the end, a prepared file
    shorter than needed, a last segment ending inside the ring, and only segments at a speed
    other than 1: the frontier advances to the end of each fill, so `primed` is always
    announced; no hang, no regression from `588a3e0`. No finding.
  - **Test diff:** every changed expectation follows the amended priming rule, all exact
    equalities; none loosened.
  - **F6:** equivalent (a stop aborts the fill in flight and closes the feed, which answers
    `aborted`, so a stopped feeder never writes a fill's result); accepted.
  - **Mutations:** 26 run, 19 killed, 2 timed out (N14 and N21, which never terminate:
    killed in effect), **5 survived**: **N2** and **N25** (the priming's target and length
    taken from the play position: equivalent while priming, since the processor does not
    advance before `primed`); **N5** (primed on the planned end, not the frontier: differs
    when a `'port'` fill is cut by the block limit mid-fill; a test gap); **N11** (`'port'`
    buffers of the whole read-ahead: no test bounds a block's buffer by the chunk; a gap);
    **N18** (no stop on a stall during priming: a gap). N5, N11, and N18 go to C10.
  - **Attacks:** R's 15, run: all passed.
- **Recorded at the closing (2026-12-16):** CI's run of the pushed head `779f143`, green, as
  the user reports (no run id given). *(Before the closing: not yet recorded, since only the
  user can report it.)* *(Before step P: the cost of `mix` per 128-frame call (PT6's annotation; *M*), the
  context's state before the click, U, and the exit criteria on disk (P); all recorded on
  2026-12-16, below. R's mutations recorded 2026-12-15, above.)*
- **Remaining for Complete:** none since the closing (2026-12-16, *Closing*). *(2026-12-16,
  step P done:)* the user's commit of the
  documents; the push of the fourteen commits `642c4aa` to `322b47a` with them; and CI's run
  of that head green, as the user reports, which also closes G1 by its confirmed rule; then
  the Planner closes the stage. *(Before, 2026-12-15, latest: C10 to C12 and C12's gate done)*
  **session U**, reported by the user (*Plan* *K*, *Session U's procedure*); P (C10 to C12
  recorded, N18's equivalence judged, the exit criteria on disk, G1's closing rule and G3's
  placement as the user confirms them); the push, which is the user's; and CI's run of a
  pushed head carrying the stage, green, as the user reports. *(Before, 2026-12-15, C10
  approved: session C10 and its gate; U; P; the push; CI.)* *(Before that, 2026-12-15, later: session C9 and its gate; R2 in a fresh clone of C9's commit;
  U; P; the push; CI. Before that: R in a fresh clone of the head, U, P, the push, and CI.)*

**Session U (2026-12-16; the user's report to the Orchestrator).** The listening is the user's;
the Planner heard nothing and records what the user reported. By hand, as *Plan* *K*'s
*Session U's procedure* says, in Google Chrome 158.0.8127.109 on Windows, on the laptop's
speakers, through the dev server (`pnpm --filter @moviemaker/playground dev`), on the shared
transport (the host's own choice; no `transport` given).

- **Step 2** (the console's set-up) ran on the dev server and the worklet module loaded there,
  unbundled; no console error was reported. This records C6's dev-server check, which R found
  unrecorded. That the dev server's responses carry the isolation headers is inferred from the
  report: the host chose `'shared'`, which it does only on a cross-origin isolated page (TR1).
- **Step 3:** the 20 s tone was continuous and faded in and out; no click, gap, or crackle was
  reported.
- **Step 4:** dragging the *Time* slider had no effect on the sound, as intended (the picture
  does not drive the audio before stage 4.4, *N*).
- **Step 5:** the seeks during play, `pg.mixPreview.seek(12 * 48000)` and `seek(0)`, worked as
  expected: the tone resumed cleanly after a short silence (the priming, *N*).
- **Steps 6 and 7** (the port transport and the crossfade, by hand): not tried. Both are
  covered by PT6's automated cases only, so the port transport has not been heard; a glitch
  of an output device on it would show only by ear or on a device
  ([Phase 9](phase-9-android-app.md) stage 9.5, where the WebView uses it).

**Recorded at step P from C12's gate.** The Coder's Playwright JSON reports of the gate's four
full runs (`C:/tmp/c12g-golden-1.json`, `-2.json`, `-3b.json`, `-4h.json`, outside the
repository; each 270 expected, 2 skipped, 0 unexpected, 0 flaky), read by the Planner:

- **The cost of `mix`** per 128-frame call over the crossfade plan, 10 000 calls on the page's
  main thread with `performance.now()` (PT6; a proxy for the worklet, as the carried criterion's
  wording says): a mean of 14.2 to 18.5 µs on the isolated page and 8.8 to 14.7 µs on the
  stripped one, the worst batch's mean 76 µs, against the limit of 667 µs (a quarter of a
  quantum's 2 667 µs).
- **The context:** `running` on creation and after `play` in every run and on both pages;
  `sampleRate` 48 000; `baseLatency` 0.01 s; `outputLatency` 0 (headless and headed alike in
  these runs). The context is created in the click's handler, a user gesture (PG5), so this does
  not show whether Playwright's Chrome relaxes the autoplay policy.
- **G3's gap:** `gapQuanta` 0 in every case of every run but the port crossfade of run 1 (4).

**Step P (2026-12-16; the Planner, on disk at `322b47a`; no build or package script run).** How
each exit criterion of the stage and of *M* is shown. "The gate" is C12's, the Coder's (*Gate
(C12)* above); the files are read at `322b47a` and the diffs are `git --no-pager diff 69b7b07
HEAD`.

| Criterion | How it is shown | Holds |
|---|---|---|
| Plays music without dropouts while scrubbing the picture | PT6 on both transports: the tone for 15 s of context time while the engine view captures random times (at least 15 captures); `framesMissing` 0 after priming; the tap's increase of quanta within the processor's bracketed increases ± 2 (C11); the position advanced by whole quanta from the anchor; three tap windows bit-exact to the mixer's samples computed on the page, at one whole-quanta gap (C12). Passed in the gate's three headless runs and its headed run, and in R2's two headless runs at `a23906a`. Heard by the user on the shared transport while *Time* was dragged (U). | Yes, as far as this stage can: the port transport not heard; CI pending *(CI green at the closing, 2026-12-16)* |
| Both transports work, selected at runtime | `chooseMixTransport` (`mix-preview-host.ts`): `'shared'` exactly when `crossOriginIsolated` is true and `SharedArrayBuffer` is a function, the host defaulting to it over `globalThis`; PT4's table in Node; PT6: the isolated page gets `'shared'` and the page stripped of the two headers by `page.route` gets `'port'`, the host given no `transport`, with the page and the engine, job, and feeding workers asserted isolated or not; every PT6 case runs on both | Yes |
| Seek flushes the ring and resumes at the new position | SK2 and SK4 pinned by `mix-processor.test.ts` and `mix-feeder.test.ts`; PT6 on both transports: right after `seek(576 000)` `primed` false, `quantaMixed` 0, and no anchor; then the anchor at exactly 576 000, at a later context frame, and the tap's window from 576 000 bit-exact to the mixer; U's step 5 by ear | Yes |
| COOP `same-origin` and COEP `require-corp` on `vite` and `vite preview`; the fallback tested in the same run | `vite.config.ts`: one `isolationHeaders` object on `server.headers` and `preview.headers`, nothing else changed; PT6 asserts both headers on `vite preview`'s response; every spec runs isolated (`capabilities.spec.ts` expects `crossOriginIsolated` true, D4); the stripped pages in the same `media` project; the dev server by U (inferred from `'shared'`) | Yes |
| The 20 s stereo AAC tone within Phase 3 Q3.4's limits | `audio-aac-stereo-20s.fixture.ts`, 326 927 bytes (at most 1 MB a module; `fixtures.test.ts` checks its base64 against 990 000 characters); its `made`: MP4, 44 100 Hz, 2 channels, 20 s requested, 96 000 bit/s, Chrome 158.0.8127.109, 2026-12-11; the sixteen modules 510 860 bytes in all (5 MB; 4 950 000 characters); no other module changed since `69b7b07`; no MP3 | Yes |
| Carried stage 4.2 G3: a contiguous `pull`; one plan object per edit | The ring's reader (`mix-ring.ts`) answers from the one lane of the epoch holding `start` with the most frames, never across a frame it does not hold (RB3); `mix-ring.test.ts`'s "G3 and RB3" cases: the mixer over the ring bit-identical to the mixer over the feed in quanta of 1, 127, 128, 129, and 4 097 frames and seeded mixes of them. The processor keeps each `plan` message's `audio` (PR4); `mix-processor.test.ts`: one schedule per plan message over 10 000 calls, a second for the next message | Yes |
| Carried stage 4.2 G4: `pull`'s count a whole number in `[0, frames]` | `mixer.ts`'s `addSegment`: `reported >= 0 ? Math.min(Math.floor(reported), wanted) : 0` (MX9, C1); `mixer.test.ts`'s MX9 cases (−1, NaN, 1.5, `frames + 1`) | Yes |
| Carried: the cost of `gainAt` (of `mix`) per quantum measured | Above: 8.8 to 18.5 µs mean per call, on the page, a proxy, as the criterion's wording says | Yes |
| *M*: RB, PR, FW, SK, PL, HO, TR, and MX9 pinned by PT1 to PT5 and C1's tests; R's mutations killed | The five test files of `audio` (`mix-ring`, `mix-processor`, `mix-feeder`, `mix-preview-host`, `index`) and C1's cases; R: 51 mutations, 49 killed, P3 killed by C9's tests, F6 equivalent (R2) | Yes |
| *M*: the root adds exactly *B*; `core`, `engine`, `platform`, `app-state` unchanged; `media` only in its fixtures; stage 4.2 G4, G5, G7 closed by C1 | `index.ts`'s diff adds the seventeen names of *B* and nothing else; `index.test.ts` asserts the root's runtime keys exactly and the host's types. No source change in `core`, `engine`, `platform`, or `app-state`; `core`'s `compile.test.ts` and `media`'s `prepared-audio-job.test.ts` each gain one 60 s timeout (D5, approved), and `media` otherwise changes only in its fixtures. G5: `audibleFrames` in `mix-frames.ts`, called by `mixer.ts`'s `buildSchedule` and `mix-feed.ts`'s `planNeeds`; G7: `mix-frames.ts`'s opening comment one line | Yes, with D5 |
| *M*: no configuration change beyond Q4.21 (a) and Q4.22 (a) | The diff lists no `eslint.config.js`, `tools/`, Playwright configuration, `.github/` file, root configuration, or manifest or tsconfig but the playground's; those are `@moviemaker/audio` in `package.json`, the reference in `tsconfig.json`, the two headers in `vite.config.ts`, and `pnpm-lock.yaml`'s three lines of the workspace link; `audio`'s manifest unchanged | Yes |
| *M*: PT6 passes in Chrome headless and headed on Windows, on both transports and the stripped pages, and in CI; the gate reported; U reported; CI's run green | The gate (three headless, one headed, 270 passed and 2 skipped each); U reported on 2026-12-16; CI's run of the pushed head not yet: the push is the user's *(met at the closing: CI's run of `779f143` green, as the user reports)* | All but CI *(all since the closing, 2026-12-16)* |
| *M*: stage 4.2's G3 and G4 hold; the cost recorded | The rows above | Yes |
| *M* (G1 reopened): SK3 and FW2 as amended, pinned; R2's mutations killed; P3 killed, F6 equivalent; PT6's thresholds unchanged | `mix-feeder.ts`'s `work`: the priming ends at `epochStart + readAhead`, in fills of at most half the read-ahead, the epoch announced primed once the frontier reaches it; the check every 10 ms (`MIX_FEEDER_CHECK_MS`); with `'port'`, `position` and `returned` messages wake it. C9's cases pin both (the Coder's). R2: 26 mutations, 19 killed, 2 timed out (killed in effect), N2 and N25 equivalent, N5, N11, N18 below. `git diff 588a3e0 HEAD` of the spec changes neither `QUANTA_TOLERANCE` (2) nor the `framesMissing` 0 assertions | Yes |
| *M* (R2, C10 to C12): N5 and N11 killed; N18 judged equivalent; bracketed increments; every tap window of a test at one gap, at least 0 and within 2 | C10's cases in `mix-feeder.test.ts` (among them "does not announce the epoch primed while a fill cut short by the buffers leaves the frontier before the read-ahead", N5); N5 and N11 re-applied and killed by the Coder, not re-run by the Planner; N18 below; `expectQuantaIncreaseBracketed` and `expectOneGap` in the spec, `compareTap`'s `quantaTolerance` in `mix-preview-check.ts` | Yes |

- **N18, judged by reading (step P).** The mutant removes the feeder's stop when a pass of
  priming writes nothing (`if (frontier === start) return;` in `work`), so the loop would
  repeat. During priming that stop is never what ends the loop: with `'shared'` a priming write
  cannot be refused, since each run's lane is fresh in the new epoch, holds `2 × readAhead`
  frames, and the priming writes at most `readAhead` of them (RB4 refuses only an unreleased
  frame), and a run refused a lane (FW3) does not hold the frontier back; with `'port'` the only
  way a pass writes nothing is that no buffer is free (`acquire` returns null at
  `inFlight >= blockLimit`), and the loop's first statement returns on exactly that condition.
  So the mutant is **equivalent**, as the Coder judged; no test is owed. Judged from
  `mix-feeder.ts` at `322b47a`, not run.
- **The plan's "Not checked" points, as they stand.** A `SharedArrayBuffer` posted to the
  processor arrives shared and `Atomics` works there: checked by C6 (PG3) and by every PT6
  shared case. The `?worker&url` chunk in the worklet scope: built, every gate run; on the dev
  server, U. Workers isolated: PT6 asserts each of the three on both pages. Headless Chrome on
  CI's Linux running a context in real time: shown only by CI's run of the pushed head
  (pending; a failure stops for the user). *(Closing: shown by CI's green run of `779f143`,
  which runs `pnpm test:golden`, `mix-preview.spec.ts` included, as the user reports.)* Playwright's autoplay policy: not shown (above).
  Output underruns: not looked for (Q4.24 (a)). The worklet globals: declared in
  `mix.worklet.ts` (PG3).
- **Code-quality notes for the user, from R and R2, with proposed placements** (none blocks
  Complete; *2026-12-16, closing:* every placement confirmed by the user as proposed):
  - **Multi-line comments** against the one-short-line convention: `mix-ring.ts` lines 5 to 14
    (the byte layout, now also in architecture §10.4), `mix-protocol.ts` 7 to 9, and
    `mix.worklet.ts` 16 to 18 (the tap). Proposed: shortened in the next change that touches
    each file (stage 4.4 is likely to touch `mix-protocol.ts`).
  - **`createHostWithNode`** (`mix-preview-check.ts`, the playground's test hook) replaces
    `globalThis.AudioWorkletNode` with a subclass for the one `createMixPreviewHost` call, to
    take the node the host does not give away, and restores it in a `finally`; another node
    created on the page meanwhile would be the subclass. Test code only, commented. Proposed:
    a known limit; no hook is added to the host for it.
  - **The spec assumes 128-frame quanta** (`QUANTUM_FRAMES`: the position advanced by
    `quantaMixed × 128`), true in Chrome 158, while `audio` reads `n` on every call (PR2,
    pinned by PT2). Proposed: a known limit; a Chrome with another render quantum fails the
    spec rather than passing it.
  - **N18:** equivalent (above), no test.
  - **PT6's "the epoch changes":** not observable through *B*; the wording amended at step P,
    no rule changed (*Plan* *I*).

**Closing (2026-12-16).** The user pushed the stage's commits with step P's documents as
`779f143` ("step 4.3"), so `origin/main` and HEAD are `779f143`, reported CI's run of that head
green (no run id given), and confirmed the placements of R's and R2's code-quality notes as
proposed. Checked on disk by the Planner at `779f143`; the Planner ran no build or test.

- `git --no-pager rev-list --count 69b7b07..322b47a` is 15: sessions C1 to C12 (C7 in two
  commits, `18ffa49` and `5a4f228`) and `d4a5ca6` and `d0afabc`; the "fourteen" of earlier
  entries miscounted. `git --no-pager merge-base --is-ancestor 322b47a origin/main` holds;
  `779f143` is the only commit after `322b47a`, and `git --no-pager diff --stat 322b47a HEAD --
  packages apps tools` is empty: it changes documents and instruction files only (`AGENTS.md`,
  the architecture-docs and test instructions, the architecture, the glossary, the roadmap,
  this document, and Phases 5, 6, and 9), no manifest, tsconfig, lockfile, `eslint.config.js`,
  `vitest.config.ts`, Playwright configuration, `vite.config.ts`, or `.github/workflows/` file.
  So the code CI ran is the code of C12's gate.
- *M*, CI's run of the head that carries this stage, green, as the user reports: holds
  (`779f143`, the user's report of 2026-12-16; CI runs `pnpm test:golden`, the `media` project
  and so `mix-preview.spec.ts` included, on Linux Chrome). With it the step P table's open
  cells hold, and the "Not checked" point on headless Chrome on CI's Linux running a context in
  real time is shown.
- The stage's other criteria and *M*'s: as the *Step P* table records, on code unchanged since
  `322b47a`; spot-checked again at HEAD: the two isolation headers on `server.headers` and
  `preview.headers` in `vite.config.ts`; `chooseMixTransport`'s rule; MX9's clamp in
  `mixer.ts`; the seventeen names `index.ts` adds since `69b7b07`; the tone module's 326 927
  bytes among sixteen modules; `QUANTA_TOLERANCE` 2 and the `framesMissing` 0 assertions in
  `mix-preview.spec.ts`; the feeder's fills of half the read-ahead and its 10 ms check. Since
  `69b7b07` the configuration diff is the playground's `package.json`, `tsconfig.json`,
  `vite.config.ts`, and `pnpm-lock.yaml` only, and outside `audio` and the playground only
  `media`'s fixtures and the two test timeouts of D5 changed. Hold, the listening one as far
  as this stage can (the port transport not heard).
- **G1 closed** by the rule the user confirmed on 2026-12-16 ("closed on CI's green run of the
  pushed head, provided no full run has missed a frame"; *G1* above).
- **G3** placed in stage 4.4's plan (confirmed by the user on 2026-12-16; stage 4.4's *Input
  from stage 4.3*), where PR6 is amended.
- **Code-quality notes** (above), placed as proposed: the multi-line comments of `mix-ring.ts`,
  `mix-protocol.ts`, and `mix.worklet.ts` a clean-up in the next change touching each file;
  `createHostWithNode`'s temporary swap of `globalThis.AudioWorkletNode` and the spec's
  128-frame quanta known limits.

**Stage 4.3 is Complete (2026-12-16).** Carried: G3 into stage 4.4's plan; the clean-up and
the known limits above; the port transport heard, and the feeder's margin and a seek's silence
measured, on the devices ([Phase 9](phase-9-android-app.md) stage 9.5); stage 4.2's G6 a known
limit.

### 4.4 Preview clock

- **Outcome:** the `AudioContext` clock as master, corrected with `getOutputTimestamp()` and
  `outputLatency`. The engine renders at the corrected position and drops late frames. The clock
  runs when there is no audio (architecture §10.3).
- **Owner:** Coder.
- **Depends on:** 4.3, Phase 2 stage 2.4.
- **Exit criteria:**
  - A sync test pattern (flash and beep) plays in the playground with the offset measured on the
    development machine and recorded in the stage log.
    *(Step P, 2026-12-18: **holds with a waiver by the user.** The offset is recorded in §6 as
    measured in three ways: inside the page, by the clock's own flash-to-beep account (SP3) in
    the gate of record, mean 7.8 to 11.0 ms and at most 26.4 ms over both transports and four
    runs, which leaves out the display's and the speakers' own delays; the output latency
    Chrome reports, 58 ms on the laptop's speakers, measured in U1 as already inside
    `contextTime` (CK3); and by the user in U2, who saw and heard flash and beep together. The
    camera measurement of MS4 (U2's steps 4 and 5) was **waived by the user on 2026-12-18**: he
    could not count the frames of a phone video. So no end-to-end figure in milliseconds
    exists for this machine.)*
  - A project with no audio plays at the right speed.
    *(Step P, 2026-12-18: holds. CT6's no-audio cases, in `'audio'` mode (the processor mixing
    silence) and in `'system'` mode, passed in every run of the gate of record: −2.9 to
    +25.2 ppm and −0.25 to +0.5 ppm against wall time over 10 s, against 0.2 %.)*
  - *Added 2026-12-16 with the plan below, for the user's acceptance (Q4.25):* the criteria of
    *K. Exit criteria added by the plan*. The two criteria above are unchanged; *K* only adds to
    them. *Accepted by the user on 2026-12-16 (Q4.25 (a)).*
- **Input from stage 4.3 (G3, 2026-12-15; placement confirmed by the user on 2026-12-16):**
  Chrome's context clock may jump 4 or 8 render quanta right after a context's first quantum,
  after which the processor's anchor pair {position, `currentFrame` at the first mixed call}
  (stage 4.3 PR6) lags the context time by those quanta (up to about 21 ms), constant
  afterwards. The pair is then not a mapping between play position and context time. This
  stage's plan, which maps play position to output time through `getOutputTimestamp()`, must
  re-take the anchor (for example at a later quantum, or when the context advanced more than
  one quantum between two calls of `process`) and amend PR6; its tests include a start with
  such a jump (stage 4.3 *Result*, G3). Also from stage 4.3's step P: in every run of C12's
  gate Chrome reported `baseLatency` 0.01 s and `outputLatency` 0, headless and headed
  (Playwright launches Chrome with `--mute-audio`), so the sync pattern's offset is measured
  with a real output device, by hand (stage 4.3 *Result*, *Recorded at step P*). *(2026-12-16:
  both carried into the plan below, *C* and *F*; every other item stage 4.3 carried is in *L*.)*
  *(2026-12-16, from C1: that `outputLatency` 0 was read right after `play` in the hook's
  `open` (`mix-preview-check.ts`), before the context's first output timestamp; muted Chrome
  reports 0 for about the first 0.5 s only, then 0.032 s (isolated page) or 0.04 s (stripped
  page), headless and headed, and `getOutputTimestamp()` advances normally (*Result*).)*
- **Status:** **Complete (2026-12-18)**: the user pushed the stage's commits with the documents
  (`origin/main` = HEAD = `5abf084`) and reported CI's run of the pushed head green (no run id
  given), which meets *K*'s CI clause; every exit criterion holds (*Result*, *Closing*).
  *(Before, 2026-12-18, at step P:)* **Implemented, not Complete (2026-12-18)**: every exit criterion holds on disk at
  `bbf8665` (the code at `561aafa`), the sync pattern's offset with the user's waiver of the
  camera measurement (*Result*, *Step P*); awaiting the user's push of the stage's commits and
  CI's green run of the pushed head, as the user reports; Complete on those, and Phase 4 with
  it. *(Before, 2026-12-17, until step P:)* **In progress (2026-12-16): C1 to C5, the C4 fix `ae37a46`, and R's
  remediation `561aafa` committed locally, not pushed; the gate of record over `ae37a46`
  passed and review R done (2026-12-17); next U2 (the user's, to be run now), then P**
  (*Result*; D5, D6, G16, S5, and S6 for the user). *(Before, 2026-12-17, until the gate of
  record:)* **In progress (2026-12-16): C1 and C2 committed locally (`1ea3be9`,
  `5605254`; their record `7ab33dc`), not pushed; U1 done by the user and P1 done on
  2026-12-17 (no MS3 stop; CK3 confirmed; their record `cbe6525`); D1, D2, and G1 to G9's
  placements confirmed by the user (2026-12-17); C3 committed locally (`cf4a836`,
  2026-12-17), not pushed; C4 committed locally (`96082f0`, 2026-12-17), not pushed; next
  C5 (the gate), then R, U2, and P** (*Result*; D3, G10, G11, D4, and G12 to G15 for the
  user, none blocking C5). *(Before, 2026-12-17, later still: C4 in progress. Before,
  2026-12-17, later: C3 in progress. Before, 2026-12-17: next C3, the confirmations awaited. Before, 2026-12-16: next U1,
  then P1, then C3. Before that: Accepted (2026-12-16),
  C1 and C2 next, the user having answered Q4.25 to Q4.34, all as recommended (§5); before
  that, Planned (2026-12-16), awaiting the answers.)*

#### Plan (2026-12-16): accepted as written (Q4.25 (a), 2026-12-16); Q4.26 (a), Q4.27 (A), Q4.28 (a), Q4.29 (a), Q4.30 (a), Q4.31 (A), Q4.32 (a), Q4.33 (a), and Q4.34 (a) answered as recommended (2026-12-16); the criteria's note, *A*, *B*'s heading, CK3, *I*, and *O* amended for them (2026-12-16); corrected the same day against the code at `779f143` and re-fetched documentation (the grounding paragraph, the checked facts, AN1, CK2, *C*'s files and CT7's formula, DR3, *I*'s C1 and C5 rows, *J*, *M*, and Q4.28's ADR note); from sessions C1 and C2 (2026-12-16; *Result*): the *Input*'s latency sentence, *Not checked*, the gate's paragraph, *C*'s files, CK2's note, MS1 (D2), MS3 (judged on the medians, G2; for the user to see), CT3 (G1, G8), CT6 (G4, G9), *I* (C2, C3, and C5 rows, D1), *J*, *K*'s counts, *M* (G6, G7, the start-up hold), and *Session U1's procedure* (checked against the code; G3, G5); at step P1 (2026-12-17) from session U1 (*Result*): *Not checked*, CK2's note, CK3, MS3 (applied), MS4's note, DR7 and CT6 (G9), *I* (U1 and P1 done), *K*, *M* (G9), and *Session U1's procedure* (done); for the user's confirmations of D1, D2, and G1 to G9 (2026-12-17): MS3, CT6, *I*, and *M* annotated; from session C3 (2026-12-17; *Result*), for the user to see: *B* (D3, as built), *D* (CK5, CK6 (G10), CK8, CK9, CK10, FB1, and FB2 (G11): the Coder's smallest readings, marked "C3, 2026-12-17"), and *I* (C3 done, C4 in progress); from session C4 (2026-12-17; *Result*), for the user to see: LF2 and SP3 amended to what C4 built (the Coder's corrections of the first draft, marked "C4, 2026-12-17"; SP3 as first worded would have broken CT6's ±45 ms mean), DR7 annotated (D4), CT6 amended for C5 (the rate window, the late-frames case, `read().state` polled, the fallback case's hook; marked "C4, 2026-12-17"; the 0.2 % tolerance unchanged), *I* (C4 done, C5 next), *M*'s start-up bullet (G12), and *Session U2's procedure* written (checked against the code at `96082f0`); for the user's confirmations of D3, G10, G11, D4, and G12 to G15 and C5 part A's diagnosis (2026-12-17; *Result*): CK4 and FB1 annotated and CT6's seek case amended for option (A), the user's choice (marked "C5, 2026-12-17"; one assertion weakened), CT6's monotonic check and last case annotated (spec-side), DR7, CT6, and *M* annotated for the confirmations, and *I* (C5 split into part A, the specs, in progress, and part B, the gate); from C5 part A, the first gate, and the C4 fix (2026-12-17; §6): CT6 (D5), DR1, LF2, CT5, and *I*; from the gate of record and review R (2026-12-17; *Result*): *I* (C5 part B and R done, a row for R's remediation `561aafa`, U2 to be run now), *Session U2's procedure* (checked again against the code at `561aafa`; step 3 says what to do if no beep is heard, R's DR4 note), *K*'s count note, and *O* (what step P amends, completed from R); at step P (2026-12-18; *Result*, *Step P*), from U2 and the user's answers: MS4 and *K* annotated (the camera measurement waived by the user), *I* (U2 and P done), *L*'s rows for stage 4.3's hand checks (proposed placements), *M* (G16, S5, S6), and *O* (applied)

Drafted by the Planner on 2026-12-16 from ADR-0002 and ADR-0008; architecture §3, §4 (the
dependency rules, `audio`'s one entry point), §8.2 (the UI thread sends "the latency-corrected
clock position"; dropping stale requests is the playback controller's job), §10.3, §10.4,
§13.1, §13.5, §14.1 (the playback controller in `app-state`), §15 (the ±45 ms A/V criterion)
and §15.1; stage 4.3's *Plan* (*B*, PR2, PR3, PR6, SK2 to SK5, PL1, HO3, TR3, PG5 to PG7, *N*)
and *Result* (G3, *Session U*, *Recorded at step P*, the code-quality notes, *Closing*);
[Phase 5](phase-5-playback-and-export.md) stages 5.1 and 5.2 (5.2 "drives the engine and mixer
from the preview clock" and depends on this stage); [Phase 7](phase-7-platform-prototypes.md)
stage 7.5 (the Android sync probe: `heard = contextTime + (now − performanceTime) / 1000`,
`prototypes/android-probes/src/probe-sync.js` lines 159 and 160; `currentTime` minus
`contextTime` 3 to 28 ms against `outputLatency` 8 to 24 ms; Q7.6: an external recording at
60 fps or more would settle the offset); and the code at `779f143` (= `322b47a` for code):
`audio`'s `src/mix-processor.ts` (`createProcessorMachine`: `anchorPending` set by `startEpoch`
and by `play` when not playing, the pair `anchorPosition`/`anchorContextFrame` taken from
`scope.currentFrame` at the first mixed call and never again until the next seek or play;
`process` returns early, not advancing, while paused, without a plan, or not primed),
`src/mix-protocol.ts` (`MixProcessorToHost` is `stats` and `failed` only; `MixProcessorStats`
has `epoch`, which `MixPreviewStats` does not expose), `src/mix-preview-host.ts`
(`createMixPreviewHostWith`: the host learns the anchor only through `stats()`, a round trip
over the node's port; `seek(frame)` increments the host's `epoch`; `seek(0)` at creation),
`src/mix-frames.ts` (`firstFrameAtOrAfter`, `frameGainTime`: frame `k` is `k × 125 / 6` µs),
`src/mix-feeder.ts`, `src/mix-ring.ts`, and `src/index.ts` (no clock export);
the playground's `src/app.tsx` (the *Play* button's stepper: `play.current.waitingFor`, the
next render posted only when the worker has answered the one it waits for, at
`nextPlayTime(t, duration)`, which is `t + PLAY_STEP_US` or `undefined` past the end, so Play
advances 33 333 µs per answered frame with no clock, as Phase 3 Q3.21 accepted), `src/play.ts` and `play.test.ts`, `src/engine-view.tsx`
(renders are React effects on `t` and `renderToken`; `capture(t)` posts directly; the canvas is
transferred to the worker, which alone draws), `src/engine.worker.ts` (`startEngineWorker(self,
…)` over a frame source router of drawn fixtures and `media`'s frame source),
`src/frame-source-router.ts`, `src/fixture-source.ts` and `src/fixture-patterns.ts` (drawn
pictures, `FIXTURE_SOURCE_NAMES`), `src/media-plan-store.ts` (`setMediaPlan`), `src/mix.worklet.ts`,
`src/mix-feed.worker.ts`, and `src/mix-preview-check.ts` (`startMixPreview` creates the
`AudioContext` in the *Play audio* click; `tonePlan` and `crossfadePlan`; `compilePlan`
resolves every photo asset to no source; `counters`, `compareTap` with C12's whole-quanta gap);
`tests/media/playback.spec.ts` (seven tests pin the stepper: "Play renders every 33 333 µs step
to the end, each posted after the previous answered") and `mix-preview.spec.ts`;
`playwright.config.ts` (the `media` project takes every spec in `tests/media/` but
`generate.spec.ts` and `decode-benchmark.spec.ts`, so a new spec needs no configuration
change); `vite.config.ts`; `engine`'s `src/protocol/messages.ts` (`render { requestId, t }`;
`frame-ready { requestId, t }`; `FrameSkipReason` closed: `not-initialised`, `no-plan`,
`context-lost`, `error`) and `src/worker/engine-worker.ts` (messages handled one at a time on a
promise chain, every `render` answered once, the frame presented when drawn; no deadline, no
superseding); `media`'s frame source (`FrameSource.frame(request)` has no signal; a photo's
texture is kept by the engine, so a drawn photo is requested once per plan);
`packages/app-state/src/index.ts` (only `PACKAGE_NAME`) and its `package.json` (declares
`audio`, `core`, `engine`, `media`, `platform`); `eslint.config.js` (`allowedImports.audio`:
`@moviemaker/core`, `@moviemaker/platform`; `app-state` may import `audio`; `engine` may not
import `audio`); TypeScript 6.0's `lib.dom.d.ts` (declares `AudioTimestamp` with both fields
**optional**, `contextTime?` and `performanceTime?`, `AudioContext.outputLatency`,
`getOutputTimestamp()`, and `AudioContextState` with `'interrupted'`). Rule tags (AN, CK, FB,
DR, LF, SP, MS, CT, CL) are for this plan and its tests' titles; new code comments carry none.

**Checked on 2026-12-16 against current documentation** (the W3C Web Audio API editor's draft,
webaudio.github.io, dated 17 November 2026; MDN; Chrome for Developers). *(Re-fetched by the
Planner on 2026-12-16 when the plan was finished: the W3C draft's `getOutputTimestamp()`,
`outputLatency`, `baseLatency`, `currentTime`, `suspend()`, `AudioContextState`,
`AudioWorkletGlobalScope`, `renderQuantumSize`, `sinkchange`, and `AudioPlaybackStats` text;
MDN's `getOutputTimestamp()`, `outputLatency`, `baseLatency`, `currentTime`, `state`, and
`DedicatedWorkerGlobalScope.requestAnimationFrame()` pages with their compatibility tables;
and Chrome for Developers' *Heavy throttling of chained JS timers*. Not re-fetched, kept as
first drafted: `requestVideoFrameCallback`'s Chrome version, the autoplay article, and MDN's
`sinkchange` compatibility.)*
- `getOutputTimestamp()` (W3C): `contextTime` is "the time of the sample frame which is
  currently being rendered by the audio output device (i.e., output audio stream position)", in
  `currentTime`'s units and origin; `performanceTime` estimates "the moment when the sample frame
  corresponding to the stored `contextTime` value was rendered by the audio output device", in
  `performance.now()`'s units and origin. "If the context's rendering graph has not yet processed
  a block of audio", both are zero. Once it has, `currentTime` always exceeds `contextTime`. The
  spec's own example estimates a later context time's performance time as `performanceTime +
  (contextTime′ − contextTime) × 1000`, more accurate the closer the two are. Its note:
  `currentTime − contextTime` "cannot be considered as a reliable output latency estimation"
  because `currentTime` may advance at non-uniform intervals; `outputLatency` should be used for
  that. MDN: Chrome 57, WebView Android 57.
- `outputLatency` (W3C, MDN): seconds, "the interval between the time the UA requests the host
  system to play a buffer and the time at which the first sample in the buffer is actually
  processed by the audio output device"; it "may change while the context is running or the
  associated audio output device changes", so query it often. MDN: Chrome 102, WebView Android
  102. `baseLatency` (MDN): seconds of processing latency from the destination node into the
  host's audio subsystem; Chrome 58.
- `currentTime` (MDN): advances in render-quantum steps while running, "represents the start of
  the next block to be processed", may repeat between reads, "stops advancing while the context
  is suspended"; Chrome adds no timer rounding. The W3C draft: while running it "is updated by
  the rendering thread in uniform increments, corresponding to one render quantum", and each
  rendered quantum increments `[[current frame]]` by the quantum size; so stage 4.3's G3 (the
  worklet scope's `currentFrame` running 4 or 8 quanta ahead of the frames mixed) is not what
  the text describes, and whether Chrome skips `process` calls or advances the frame counter
  is not known (inferred from G3's tap readings; AN1 detects either). `suspend()` (W3C): suspends `currentTime`'s
  progression, plays out what is already rendered, and `AudioWorkletNode`s "cease to have their
  processing handlers invoked while suspended". `state` (MDN): `suspended`, `running`, `closed`,
  and `interrupted` (an interruption outside the app's control; Chrome 136).
- The render quantum (W3C): 128 frames by default (`renderSizeHint`, a hint);
  `AudioWorkletGlobalScope.currentFrame` is "the current frame of the block of audio being
  processed" and `currentTime` equals the context's `currentTime`; the scope's `renderQuantumSize`
  exists in the draft (not checked in Chrome; this plan reads each call's length, PR2, as 4.3
  does).
- `requestAnimationFrame` (MDN): about once per display refresh, **paused in background tabs**;
  also on `DedicatedWorkerGlobalScope` (Chrome 69, WebView Android 67) when the worker has an
  owner window, so the engine worker could drive its own loop (not proposed here).
  `requestVideoFrameCallback` is a method of `HTMLVideoElement` (Chrome 83) for a `<video>`
  element's frames: it does not apply, since the playground draws through an `OffscreenCanvas` in
  the engine worker and has no `<video>`.
- Timers (Chrome for Developers, *Heavy throttling of chained JS timers*, Chrome 88): a hidden
  page's timers are checked once a second, and chained timers (chain count 5 or more) after
  5 minutes hidden and 30 s silent once a minute; a page that "has made noises in the past 30
  seconds" gets only minimal throttling.
  Autoplay (Chrome for Developers): Web Audio is under the autoplay policy since Chrome 71; a
  context created before a user gesture starts `suspended` and needs `resume()` after one.
- `sinkchange` (MDN, experimental, Chrome 110): fired when the output device, and so `sinkId`,
  has changed.

**Not checked; each is a measurement in a session, never an assumption** (MS):
*(2026-12-16, after C1: the second, third, and last items are answered for muted Chrome 158 on
Windows, and the first and fourth in part; each item says what remains; values in *Result*.)*
*(2026-12-17, after U1: the first item answered for the laptop's speakers; the third
confirmed there; the fourth over 10 s only (G5); the fifth to seventh still open, for U2.)*
- Whether Chrome's `contextTime` includes the output latency that `outputLatency` reports, so
  that adding `outputLatency` would count it twice (the W3C text says it is the device's output
  position; Phase 7 stage 7.5's WebView numbers point the same way; **unverified in Chrome on
  Windows, measured in session U1**, with C1 recording the muted values). *(C1, muted: the
  median of `currentTime − contextTime` 42.5 ms against `baseLatency + outputLatency` 42 ms,
  52.5 against 50 on the stripped page, so it includes it there; with a real device, U1.)*
  *(**Answered by U1, 2026-12-17**, for Chrome 158 on Windows with the laptop's speakers, on
  both transports: medians 58.431 and 58.374 ms against `baseLatency + outputLatency` 58 ms
  (0.01 + 0.048 s); `contextTime` includes the output latency. Other devices untried.)*
- What `getOutputTimestamp()` gives under Playwright's `--mute-audio`, headless and headed: zero,
  frozen, or advancing; stage 4.3's gate saw `outputLatency` 0 and `baseLatency` 0.01 s there
  (**unverified, measured in C1**; CI's Linux Chrome is shown only by CI's run of C5's head).
  *(Answered by C1 for Windows: advancing, headless and headed; zero only before `currentTime`
  first exceeds 0, 0.04 to 0.55 s after the click, and never after; `outputLatency` 0 only
  until then, 0.032 or 0.04 s after; a first nonzero pair may be seconds old (G1). CI's Linux
  Chrome still only by CI's run of C5's head.)*
- How often Chrome refreshes `getOutputTimestamp()` and how much `performanceTime` jitters
  (**C1, U1**). *(C1, muted: a new pair every 19.9 ms at the median, 9.4 to 20.8 ms; the age
  `now − performanceTime` 4.6 to 5.3 ms at the median, at most 10.2 ms, and down to −0.2 ms,
  a `performanceTime` slightly ahead of `now`. U1 with a real device.)* *(U1, the speakers:
  19.9 ms at the median, 8.8 to 21.3 ms; the age 5.0 to 5.1 ms at the median, at most
  10.35 ms, down to −0.09 ms.)*
- The drift between the context clock and `performance.now()` over a minute (**C1, U1**; the
  rate checks' tolerance is provisional until then, MS3). *(C1: over 10 s only, −59 to
  −22 ppm from `currentTime`, −4.5 to +0.4 ppm from the timestamp pairs; a minute not run,
  G5.)* *(U1, the speakers, 10 s: −17.3 to +3.07 ppm from `currentTime`, −3.87 to +2.38 ppm
  from the pairs; the minute still not run, G5, optional.)*
- Whether `outputLatency` and `getOutputTimestamp()` follow a change of output device made in
  the operating system (headphones plugged in, Bluetooth connected), and whether `sinkchange`
  fires then (MDN describes `setSinkId` changes only) (**optional in U1 and U2**; a known limit
  otherwise, *M*). *(Not tried in U1; still open, optional in U2.)*
- Whether Chrome keeps a context running in a hidden tab on Windows, and whether the feeding
  worker's 10 ms timer is throttled then (**optional in U2**; a known limit otherwise).
- When the engine worker's committed `OffscreenCanvas` frame becomes visible (the display
  delay after `frame-ready`) (**shown only end to end, by the user's camera in U2**).
- Whether Chrome exposes `AudioContext.playbackStats` (the W3C draft's `AudioPlaybackStats`,
  §1.33: underrun and latency statistics, updated at most once a second and only for a visible
  document or one with microphone permission) (**recorded by C1 if present, never asserted**;
  stage 4.3 Q4.24 (a) sought no underrun statistic). *(C1: present in Chrome 158, headless and
  headed; recorded only; one underrun of 9.9 ms in the stripped page's first second, G4.)*
  *(U1, the speakers, both transports on the isolated page: no underrun; `averageLatency`
  0.052 s.)*

**What the gate's Chrome can and cannot show.** Playwright starts Chrome with `--mute-audio`
(stage 4.3 *Session U's procedure*), so no spec hears anything, and in stage 4.3's runs
`outputLatency` read 0: the gate can show the clock's arithmetic, its holding and fallback, its
rate against `performance.now()`, that the picture follows it, one render in flight, and late
frames counted; it cannot show the real offset between what is seen and what is heard, which is
measured by hand with a real output device (U2), nor any Bluetooth or device-change behaviour.
*(2026-12-16, C1: "`outputLatency` read 0" holds only for about the first 0.5 s of a context;
after that muted Chrome reports 0.032 or 0.04 s and its output timestamps advance, so the gate
can run CT6's `'audio'`-mode cases on Windows; what is seen against what is heard still needs
U2.)*

##### A. Summary

`audio` gains the **preview clock**, `createPreviewClock`: a small object on the page that says,
for any instant in `performance.now()`'s time, which timeline time the user hears. It maps the
instant to the context frame being output through `getOutputTimestamp()` (CK2), and the context
frame to the processor's play position through the processor's **anchors** (CK4), which this
stage extends: besides the anchor stage 4.3 takes at the first mixed quantum after a seek or a
play, the processor takes one whenever the context's frame is not the previous mixed quantum's
end, a jump of Chrome's context clock (G3), and posts each to the host, which keeps the current
epoch's anchors for the clock (AN; stage 4.3 PR6 amended). Between an anchor and the next, the
clock holds rather than running into a gap, so it never goes backwards. It holds at the start
time until the seek's first anchor is heard (the priming, SK3), holds while the context is not
running or its output timestamp is stale, and after 2 s of holding runs on `performance.now()`
from where it held ('system' mode, FB), which is also its mode when no audio can run at all; a
plan without audio runs on the context as any other, since the processor mixes silence (stage
4.3 *N*). The playground gains a **Play in sync** control and a page hook that draw at the
clock: on each animation frame, if no render is in flight, the page posts one render at the
clock's time for the predicted display instant; a time not drawn in time is never asked for, so
late frames are dropped rather than queued, and a frame answered more than 45 ms after its time
was heard is counted late (DR, LF). `engine` does not change: it already answers each render
once, in order (architecture §8.2). A **sync test pattern** plan (a white frame and a beep each
second for 20 s) is built on the page from the committed 20 s tone and two drawn pictures (SP),
with no new committed fixture. The offset between flash and beep is measured by the user with a
phone camera on the development machine and recorded in the stage log (U2), after a short hand
measurement of the Web Audio clock values (U1). No dependency, adapter interface, schema,
preset, entry point, lint table, manifest, tsconfig, lockfile, Playwright configuration, CI, or
Vite configuration changes. No ADR (Q4.26 (a), Q4.28 (a), Q4.34 (a), answered 2026-12-16): the clock is ADR-0008's
`AudioContext` clock corrected by `getOutputTimestamp()`; the plan adds where it lives and what
it does when the context cannot run, which architecture §10.3 is amended to say after step P.

##### B. Public interface (accepted as written, Q4.25 (a), 2026-12-16)

```ts
// ===== @moviemaker/audio root, stage 4.4 additions =====
import type { Micros } from '@moviemaker/core';

/** A pairing of the processor's play position with the context's frames, taken while mixing (PR6 as amended). */
export interface MixPreviewAnchor {
  /** The epoch it was taken in; a seek, or the rollover after 2^30 frames of play, starts a new one. */
  readonly epoch: number;
  /** The output frame mixed first in the render quantum it was taken at. */
  readonly position: number;
  /** That quantum's first context frame: the worklet scope's `currentFrame`. */
  readonly contextFrame: number;
  /** 'start': the first quantum mixed after a seek or a play; 'jump': the context ran quanta without the processor. */
  readonly reason: 'start' | 'jump';
}

// MixPreviewStats (stage 4.3) gains one field; `anchor` keeps its meaning (the 'start' anchor):
  /** Anchors taken because the context clock jumped, since the last seek. */
  readonly anchorJumps: number;

// MixPreviewHost (stage 4.3) gains one method:
  /** The current epoch's anchors in the order taken, its 'start' anchor first: at most 16 (the first and the 15 latest); empty from `seek` until the processor mixes. The same array is returned until it changes. */
  anchors(): readonly MixPreviewAnchor[];

/** The first output frame at or after timeline time `time` (a non-negative safe integer): the frame `seek` takes. */
export function mixFrameAt(time: Micros): number;

/** What the clock reads of the audio context; an `AudioContext` is one. */
export interface PreviewClockContext {
  readonly state: AudioContextState;
  readonly sampleRate: number;
  readonly baseLatency: number;
  readonly outputLatency: number;
  getOutputTimestamp(): AudioTimestamp;
}

/** 'audio': the clock follows what the output device plays; 'system': it runs on `now` alone. */
export type PreviewClockMode = 'audio' | 'system';
export type PreviewClockState = 'paused' | 'holding' | 'running' | 'ended';
/** Why the clock left 'audio' for 'system' (FB2). */
export type PreviewClockFallback = 'no-anchor' | 'context-not-running' | 'output-stalled';

export interface PreviewClockReading {
  /** The timeline time heard ('audio') or due ('system') at the instant read: in [from, duration], never below an earlier reading of the same run at an earlier or equal instant. */
  readonly t: Micros;
  readonly state: PreviewClockState;
  readonly mode: PreviewClockMode;
}

export interface PreviewClockStats {
  readonly mode: PreviewClockMode;
  /** Falls from 'audio' to 'system' since the clock was created, and the last one's reason. */
  readonly fallbacks: number;
  readonly lastFallback: PreviewClockFallback | null;
  /** Anchors the current run has mapped through. */
  readonly anchorsUsed: number;
  /** The last values read from the context, for the record; null before the first read in 'audio'. */
  readonly lastOutputTimestamp: AudioTimestamp | null;
  readonly baseLatency: number | null;
  readonly outputLatency: number | null;
}

export interface PreviewClockOptions {
  /** The audio to follow; absent: the clock runs in 'system' mode. */
  readonly audio?: {
    readonly context: PreviewClockContext;
    readonly host: Pick<MixPreviewHost, 'anchors'>;
  };
  /** Milliseconds in `performance.now()`'s origin; default `() => performance.now()`. */
  readonly now?: () => number;
  /** How long the clock holds in 'audio' before it runs in 'system': an integer in [100, 10 000]; default 2 000. */
  readonly holdLimitMs?: number;
}

export interface PreviewClock {
  /** Starts a run from `from` to `duration` (safe integers, 0 ≤ from ≤ duration); with audio, call it right after the host's `seek(mixFrameAt(from))` (and `play` when paused): it holds at `from` until that seek's 'start' anchor is heard. */
  start(from: Micros, duration: Micros): void;
  /** Ends the run at the time read now, which it returns; the state becomes 'paused'. */
  stop(): Micros;
  /** The clock at `at` (default `now()`), which may lie ahead of now, such as a picture's display instant. */
  read(at?: number): PreviewClockReading;
  stats(): PreviewClockStats;
}

/** Throws a RangeError for an option out of range. */
export function createPreviewClock(options?: PreviewClockOptions): PreviewClock;
```

The existing exports are unchanged but for the two additions to `MixPreviewStats` and
`MixPreviewHost`, which add members to stage 4.3's accepted shapes (Q4.20 (a)): an existing
caller is unaffected, but an object written by hand to satisfy `MixPreviewHost` (a test fake)
must add `anchors`. The `anchor` message, the processor's jump detection, and the clock's
helpers are internal. `AudioContextState` and `AudioTimestamp` are the DOM library's, which
`audio` already compiles with; `engine`, `media`, `platform`, `core`, and `app-state` gain
nothing.

*(C3, 2026-12-17, as built (`cf4a836`): `audio`'s root exports exactly *B*'s new names,
`MixPreviewAnchor` as a type re-exported from `./mix-protocol`, where C2 defined it (*C*), and
the clock's from `./preview-clock`; the doc comments are *B*'s without the rule tags. One
difference in form (D3): `createPreviewClock(options: PreviewClockOptions = {})`, a defaulted
parameter where *B* writes `options?`; its type is the same for callers.)*

##### C. Anchors (AN) and PR6 as amended

- **AN1 (PR6 as amended, Q4.27 (A))** The processor takes an anchor at the first mixed call after
  a seek or a `play` (reason `'start'`, as stage 4.3 built), and at every later mixed call whose
  `scope.currentFrame` is not the previous mixed call's `scope.currentFrame` plus that call's
  frame count `n` (reason `'jump'`): the context's frame advanced past the frames mixed (G3;
  whether Chrome skipped calls or advanced the counter is not known, and either is caught). An
  anchor records `position` (the output frame about to be mixed) and `scope.currentFrame`, with
  the epoch. A call that returns before mixing records nothing. After a pause, no plan, or not
  primed, the next mixed call is a `'start'` (each of those states keeps or sets the pending
  anchor of a seek or a play, as `mix-processor.ts` does today). A call while playing whose
  output is missing or empty records nothing either, and the next mixed call then sees the
  frames it spanned as a `'jump'`, which is right: the processor did not advance over them.
- **AN2** `MixPreviewStats.anchor` stays the `'start'` anchor (stage 4.3 *B*, PT6's "the anchor's
  position is exactly 576 000" unchanged); `anchorJumps` counts the `'jump'` anchors since the
  last seek. The processor's stats reply carries the count.
- **AN3** Each anchor is posted once to the host on the node's port as an `anchor` message (the
  internal protocol, `MixProcessorToHost`). Posting allocates on the audio thread, at most once
  per seek or play and once per jump; PR3's list of allocations in `process` gains it, and with
  `'shared'` nothing else is posted after start (PR3 otherwise unchanged).
- **AN4** The host keeps the anchors of its current epoch: it empties the list in `seek`, drops an
  anchor whose epoch is below its own, and on an anchor of a higher epoch (the processor's own
  rollover, SK5) adopts that epoch and starts a new list with it. It keeps at most 16, the first
  and the 15 latest, and returns the same frozen array from `anchors()` until the list changes.
- **AN5** No other change to the processor's rules: PR2's per-call length (a jump is judged by
  each call's own `n`, never by 128), PR4, PR5, PR7, SK1 to SK5, and TR1 to TR4 stand.
- **Why (A).** Q4.27 weighs it against (B), one anchor taken a fixed number of quanta after the
  start (simple, but blind to a jump at any other moment, and it delays the first anchor and
  moves its position off the seek frame, so PT6 changes), and (C), every quantum's pair
  published in shared control words (no message, but only with `'shared'`; the port transport
  would post per quantum, an allocation per quantum that PR3 forbids).
- **Stage 4.3 files this changes** (session C2): `packages/audio/src/mix-processor.ts` (the
  detection and the post), `mix-protocol.ts` (the `anchor` message, `anchorJumps` in the stats
  reply; its multi-line comment, lines 7 to 9, shortened: the carried code-quality note),
  `mix-preview-host.ts` (`anchors()`, `anchorJumps`, AN4), and their tests
  `mix-processor.test.ts` and `mix-preview-host.test.ts`; `index.ts` and `index.test.ts` (C3);
  *(2026-12-16, as built: C2 also changed `index.test.ts`'s two key-list literals,
  `'anchors'` and `'anchorJumps'`, without which its commit does not typecheck (D1), and
  defined `MixPreviewAnchor` in `mix-protocol.ts`, beside the `anchor` message, so C3's
  `index.ts` re-exports it from there as it does `MixTransport`)*
  the playground's `mix-preview-check.ts` and `tests/media/mix-preview.spec.ts` (C5: the hook's
  `counters()` also returns the host's `anchors()` and `anchorJumps`; when a test has `'jump'`
  anchors before a window, it asserts that C12's `gapQuanta` equals their quanta, each jump's
  `(jump.contextFrame − start.contextFrame − (jump.position − start.position)) / 128` as
  the spec's 128-frame quanta assume; a stronger check, nothing loosened). PR6's annotation of
  2026-12-15 is replaced by AN1's wording when C2 lands; PT2's existing anchor cases stay.

##### D. The clock (CK) and its fallback (FB)

- **CK1** Mode `'audio'` when `options.audio` is given, else `'system'`; `'audio'` falls to
  `'system'` only by FB2, and a later `start` tries `'audio'` again.
- **CK2 The heard context frame** at instant `T`: read `ts = context.getOutputTimestamp()`; it is
  usable when `context.state` is `'running'`, both `ts.contextTime` and `ts.performanceTime` are
  present and finite (the DOM library types them optional), `ts.contextTime > 0`, and `now() −
  ts.performanceTime` is at most 50 ms (a fresher timestamp than that is expected every
  callback; unverified, C1 records the refresh interval); then the heard frame is `(ts.contextTime
  + (T − ts.performanceTime) / 1000) × context.sampleRate`, a fractional frame. `T` may lie ahead
  of `now()` (a display instant); the 50 ms guard is on the timestamp's age, not on `T`.
  *(C1, muted, 2026-12-16: a new pair every 19.9 ms at the median, at most 20.8 ms; the age at
  most 10.2 ms while steady and down to −0.2 ms (usable: the guard bounds the age from above
  only); the first nonzero pairs of a context up to 4.4 s old, which the guard rejects (G1).)*
  *(U1, the speakers, 2026-12-17: the same refresh, at most 21.3 ms; the age at most 10.35 ms,
  down to −0.09 ms; the 50 ms guard unchanged.)*
- **CK3 Latencies are recorded, not added** (Q4.28 (a)): `contextTime` is the output device's
  position (W3C), so `outputLatency` and `baseLatency` go into `stats()` only. U1 checks that
  Chrome agrees (MS3); if not, Q4.28 comes back to the user with (b). *(2026-12-16: Q4.28 (a)
  answered; it stands with this stop, applied at step P1 before C3.)* *(**Confirmed at step
  P1, 2026-12-17**: U1 on the laptop's speakers gave the median of `currentTime −
  contextTime` 58.431 ms (shared) and 58.374 ms (port) against `baseLatency + outputLatency`
  58 ms; a `contextTime` leaving out the 48 ms of `outputLatency` would give about 10 ms.
  Adding `outputLatency` would count it twice; Q4.28 (a) stands.)*
- **CK4 Position from the anchors.** Over `host.anchors()`, take the last anchor `a` whose
  `contextFrame` is at most the heard frame; none: hold at `from`. Otherwise the position is
  `a.position + (heard − a.contextFrame)`, capped at the next anchor's `position` when there is
  one (a jump's gap holds the clock: nothing new is heard there), and `t` is `floor(position ×
  125 / 6)` µs (frame `k` is `k / 48 000` s; MF of stage 4.2), clamped to `[from, duration]`.
  *(**C5, 2026-12-17, option (A), the user's choice; it weakens one assertion of CT6:** "none:
  hold at `from`" holds only until the first reading ahead of now. A hold reads the floor (FB1
  as built), and a lookahead read (the driver reads at `now + lead`, DR1, which CK2 allows) can
  find the first anchor heard before a read at `now` does and raise the floor by up to the
  lead (17 to 19 ms in C5's diagnosis). A read at `now` before the clock first reads
  `'running'` may then be `'holding'` with `t` in `[from, from + lead]`, not exactly `from`.
  The clock does not change: option (B), a hold reading what was heard at its own instant (a
  change to FB1 and CK5 in `audio`), not taken. CT6's seek case amended to match.)*
- **CK5 Monotonic.** Within a run, a reading at an instant at or after the previous reading's is
  never below it (timestamp jitter, a device's latency growing); a reading at an earlier instant
  is computed afresh and does not move the floor.
  *(C3, 2026-12-17, as built: the instant is the read's `at` (default `now()`); the floor
  applies, and moves with its instant, only on a reading at or after the previous floor's
  instant; a holding reading moves neither; `start` resets the floor to `from`, with no
  instant.)*
- **CK6 Ended.** At `t = duration` the state is `'ended'` and stays until `start`; the caller
  pauses the host.
  *(C3, 2026-12-17, as built (G10): `'ended'` is the floor at `duration`, not a latch: a read
  at or after the instant that reached it reads `'ended'` (in `'audio'` without reading the
  context); a read at an earlier instant is computed afresh under CK5 and may read `'running'`
  below `duration`.)*
- **CK7 'system'.** From the instant `T0` and time `t0` it entered `'system'` (a `start`, or a fall
  by FB2): `t = t0 + floor((T − T0) × 1 000)`, clamped as CK4. It reads nothing of the context.
- **CK8 Only this seek's anchors.** A run maps only through an anchor list whose first anchor is
  a `'start'` anchor at `mixFrameAt(from)` (SK4: the first frame mixed after a seek is exactly the
  seek frame); a list whose first anchor is elsewhere (another seek's, or the 2^30 rollover's,
  SK5) is ignored, and the clock holds (FB1).
  *(C3, 2026-12-17, as built: the list is accepted only if its first anchor's reason is
  `'start'` and its `position` is `mixFrameAt(from)`, computed at `start`; a heard frame below
  the first anchor's `contextFrame` is CK4's "none", a hold counted as `'no-anchor'`.)*
- **CK9** `stop()` ends the run at `read().t` and reads `'paused'` with that `t` until the next
  `start`; `start` on a running clock begins a new run (a seek during play).
  *(C3, 2026-12-17, as built: `start` throws a `RangeError` when `from` or `duration` is not a
  non-negative safe integer or `from > duration`, and `mixFrameAt` when `time` is not a
  non-negative safe integer; *B* states them as preconditions only. `stop` on a paused clock
  returns its paused `t`.)*
- **FB1 Holding** (`'audio'` only): the clock holds its last `t` (state `'holding'`) while no
  anchor of CK8 is heard yet, while `context.state` is not `'running'` (suspended, interrupted,
  closed: no extrapolation past a stopped context), or while the output timestamp is unusable
  (CK2: zero, or older than 50 ms). The audio is the master: the picture waits for it.
  *(C3, 2026-12-17, as built: a holding reading's `t` is the floor's, `from` before any
  reading, at any instant `at`.)*
  *(C5, 2026-12-17, option (A): that floor may already have been raised, by up to the lead,
  by a reading ahead of now (DR1's lookahead) before a read at `now` finds an anchor heard;
  see CK4's note. No code change.)*
- **FB2 Falling back** (Q4.34 (a)): after `holdLimitMs` (2 000 ms by default) of continuous
  holding, the clock enters `'system'` from its held `t`, so `t` does not jump, counts the fall
  with its reason (`'no-anchor'` before the first anchor; `'context-not-running'`;
  `'output-stalled'`), and stays `'system'` for the rest of the run. The default covers a seek's
  priming many times over (the whole read-ahead in two fills, 3 to 6 ms at the median and up to
  117 ms under load in stage 4.3's G1 investigation).
  *(C3, 2026-12-17, as built, three readings the plan left open: (1) holding is timed on
  `now()`, not on `at`: it starts at `start`'s instant, or at the first read that finds
  holding after a good read, and a good read ends it; the cause may change within one hold.
  (2) The fall's instant is `holdingSince + holdLimitMs`, not the detecting read's: after a
  fall, `t` = the held value + `floor((at − that instant) × 1 000)` µs, whatever the reads'
  cadence (a read exactly at the limit reads the held value); with sparse reads the first
  reading after a fall is therefore ahead of the held value by the time since the limit
  passed (G11). (3) The fall's reason is the cause found by the detecting read, checked in
  the order `'context-not-running'`, `'output-stalled'`, `'no-anchor'`; so a context not
  running before the first anchor falls as `'context-not-running'`, not as `'no-anchor'` as
  the parenthesis above reads.)*
- **FB3 No switch back** to `'audio'` during a run: it would move `t` to wherever the audio is.
  A `start` (a seek, or a resume, DR4) tries `'audio'` again.
- **CK10** The clock allocates nothing per `read` once running beyond its result object; it uses
  no timer of its own (holding is judged at each `read`), so a hidden tab whose animation frames
  stop costs nothing.
  *(C3, 2026-12-17, as built: shown by counting calls, not allocation: CT3 asserts one
  `getOutputTimestamp()` and one `anchors()` call per audio read and `vi.getTimerCount()` 0;
  allocation is not measurable under *Audio tests*, so "nothing beyond its result" (and the
  context's own timestamp object) rests on reading, R's.)*

##### E. Drawing at the clock (DR) and late frames (LF): the playground

- **DR1 One render in flight.** A loop on the page's `requestAnimationFrame` (the page posts;
  the engine worker draws, architecture §8.2): at each tick, if a render is unanswered, it posts
  nothing (counted as a wait); otherwise it posts one `render` at `clock.read(now + lead).t`, so
  the newest time is always the one drawn and nothing queues (latest wins, architecture §14.1).
  *(**Amended C5, 2026-12-17**, to the fix `ae37a46` (D6, for the user to accept): a tick
  also posts nothing, and returns `hold`, when `clock.read(now + lead).t` is earlier than the
  latest time posted since the last restart, so the posted times only increase. DR2's lead
  can shrink by more than the clock advances between two ticks, which put a post up to about
  33 ms before the one before it; C5 part B's first gate failed on it (*Result*).)*
- **DR2 The lead** is the median of the last 8 render round trips (post to `frame-ready` or
  `frame-skipped`) plus the median interval of the last 8 animation-frame timestamps; before 8
  renders, two intervals of 16.7 ms. It estimates when the frame will be seen; U2 measures what
  remains, and nothing corrects for that residue in this stage (Q4.28).
- **DR3 One plan object** is given to the engine view (`setMediaPlan`, with the *Fixture* select
  switched to `media-plan`, as `playback.spec.ts` does, since `app.tsx` draws the media plan
  only then) and to the host (`setPlan`), as Phase 5 stage 5.2's criterion asks of the
  controller.
- **DR4 Transport in the playground** (Q4.33 (a)): *Play in sync* from `t`: `host.seek(mixFrameAt(t))`,
  `host.play()` in the click (a gesture), `clock.start(t, plan.duration)`; a seek during play:
  `host.seek`, `clock.start`; pause: `host.pause()`, `t = clock.stop()`; resume: as *Play in sync*
  from that `t`, so sound and picture restart together after one priming; `'ended'`: the loop
  stops and the host is paused. Without audio (`audio: 'none'` in the hook, or no context), the
  same with a `'system'` clock and no host.
- **DR5 The stepper stays** (Q4.29 (a)): the *Play* button and its 33 333 µs stepper
  (`play.ts`), which `playback.spec.ts` pins as Phase 3's decode check, are unchanged; *Play in
  sync* is a separate button; [Phase 5](phase-5-playback-and-export.md) stage 5.2's playback
  controller replaces both.
- **DR6 A test switch for slow renders**: the playground's `engine.worker.ts` gains a
  development command that holds each `render` message a set number of milliseconds before the
  engine sees it, by wrapping the structural port it passes to `startEngineWorker` (playground
  code; `engine` unchanged; order kept, since every message waits alike). It is how CT6 makes
  frames late.
- **DR7 The hook** `moviemakerPlayground.syncPlay` (in a new `src/sync-check.ts`, as
  `mix-preview-check.ts`): `arm({ plan: 'sync' | 'silent' | 'tone', locations, transport?,
  audio?: 'none' })` builds the plan and arms *Play in sync*; then `started()`, `seek(t)`,
  `pause()`, `resume()`, `read()`, `stats()` (the clock's stats, the driver's counters, the host's
  anchors and stats), `flashes()` (SP3's record), `setRenderDelay(ms)` (DR6), and `close()`.
  `'silent'` is a plan with no audio segment (a drawn fixture plan of `fixtures.ts`).
  *(P1, 2026-12-17, for G9: the hook also has `suspendContext()`, which suspends the session's
  `AudioContext` for CT6's fallback case; a playground test hook, no name in `audio`'s root
  (*B*); C4 builds it in `sync-check.ts`, C5 uses it.)*
  *(C4, 2026-12-17, as built (D4, accepted by the user on 2026-12-17): `'silent'` is `silentPlan()` in
  `mix-preview-check.ts`, the sync plan's 40 photo clips (white 100 ms, black 900 ms, 20 s)
  with no music, not a plan of `fixtures.ts`, which was outside C4's files and whose drawn
  plans are shorter than CT6's window (the Coder's reading: 10 s and 8 s). The requirement
  holds: `arm` returns `fingerprints: []` for it with and without `audio: 'none'`. The hook
  as landed, checked in `sync-check.ts`, is listed in *Result*, *Session C4*.)*
- **LF1 Late** (Q4.30 (a)): a frame answered at `T_r` for time `t` is late when `clock.read(T_r).t
  − t` exceeds 45 000 µs, architecture §15's A/V criterion. The driver counts renders posted,
  answered, skipped by the worker, late, the largest lateness, and ticks spent waiting.
- **LF2 Dropping is not asking.** No render is ever posted for a time the clock has passed; the
  frames between two posted times are dropped, and their number per second is the counters'
  difference from the display rate. `engine` keeps its rule that every valid render gets one
  reply (architecture §8.2); no render is superseded inside the worker, and no `FrameSkipReason`
  is added (Q4.30's (c) would).
  *(**Amended C4, 2026-12-17**, to what C4 built; for the user to see, no intent changed:
  a tick whose time for the display instant, `clock.read(now + lead).t`, is below the
  clock's time now, `clock.read(now).t`, posts nothing and is counted in `behindClock`
  (`SyncCounters`), as `wait` and `hold` are; the frames dropped are the ticks not posted
  (`waits`, `holds`, `behindClock`). The Coder's correction of C4's first draft, which
  counted such a post (`postedBehindClock`) and still made it. A test pins it; with the real
  clock it never fired in C4's smoke runs.)*
  *(**Amended C5, 2026-12-17**, to the fix `ae37a46` (D6, for the user to accept): a
  further kind of `hold`. A tick whose time for the display instant is **earlier than the
  latest time posted** since the last restart (`start`, a seek, a resume) posts nothing and
  is counted in `holds`, checked after `behindClock`; a skipped answer does not clear that
  time (it lets the same time be asked again, never an earlier one), a restart does. The
  picture never goes back. The frames dropped are still the ticks not posted (`waits`,
  `holds`, `behindClock`); no counter, name, or diagnostic added; DR2's lead untouched, so
  LF1's late counting is unchanged.)*
- **LF3 No diagnostic** in this stage: the counters are shown on the page and returned by the
  hook; [Phase 5](phase-5-playback-and-export.md) stage 5.2 decides what the app reports.

##### F. The sync test pattern (SP) and the measurement (MS)

- **SP1 The plan** (Q4.31 (A)), built on the page like stage 4.3's `tonePlan`: project
  background black; the sequence, 20 times, a 100 ms photo clip of a drawn white picture and a
  900 ms photo clip of a drawn black picture (`fixture:white`, `fixture:black`, 16:9, media fit
  `fill`), so the movie is 20 s; one music track of 20 clips of `audio-aac-stereo-20s`, clip `k`
  over timeline `[k s, k s + 100 ms)` and source `[k s, k s + 100 ms)`, fades None, level 1: beep
  `k` and flash `k` both start at frame `48 000 k` (`mixFrameAt(k × 10^6)`). The photo clips are
  at the minimum clip duration (no transitions; margin 100 ms, Phase 1). The hard edges of each
  beep may click; that helps the eye and ear.
- **SP2 The pictures are drawn**: `fixture-patterns.ts` and `fixture-source.ts` gain `white` and
  `black` (a uniform 16 × 9 picture each); nothing is committed beyond code, so no fixture
  budget applies, and the generator does not run. The sync plan's photo assets resolve to
  those sources (`compilePlan` in `mix-preview-check.ts` today resolves photos to none).
- **SP3 The internal offset**, recorded by the hook for each flash `k`: the instant the first
  answered frame with `t` in `[k s, k s + 100 ms)` was answered plus one animation-frame interval
  (when it is shown, as DR2 estimates), minus the instant the clock reads `k s` (when beep `k` is
  heard). It is the system's own account and excludes what no page can see (the display's and the
  speaker's own delays); U2 measures the real one.
  *(**Amended C4, 2026-12-17**, for the user to see: "the first answered frame" is the first
  one **posted while the clock's state was `'running'`**; a frame posted while the clock
  holds does not count. As first worded, flash 0 of a run from 0 took the frame drawn while
  the clock held at `from` waiting for its first anchor, long before beep 0 is heard: C4's
  first throwaway run gave −1 190.8 ms for flash 0 and a mean of −292 ms, which **would have
  broken CT6's "mean internal offset within ±45 ms"** with no fault in the clock. The
  Coder's correction of C4's first draft (`InFlight.running`), pinned by a test; after it,
  flash 0 read +24 to +28 ms and the means 9 to 14 ms. "Heard" as built: the instant the
  clock reads `k s`, found by going back from each `'running'` read at `now + lead`.)*
- **MS1 The probe** (session C1): `moviemakerPlayground.clockProbe.sample(ms)` reads, at every
  animation frame for `ms`, `performance.now()`, the context's `state`, `currentTime`,
  `getOutputTimestamp()`, `baseLatency`, and `outputLatency`, and the host's stats; it returns
  them with derived values: `currentTime − contextTime` (median, minimum, maximum),
  `baseLatency + outputLatency`, the timestamp's refresh interval, the context clock's rate
  against `performance.now()` over the window in parts per million, whether `contextTime` was 0
  at any read after the first quantum, and whether `context.playbackStats` exists.
  *(As built, D2: the host's stats are read at the probe's start and end only, since `stats()`
  is a round trip over the node's port; everything else at every animation frame.)*
- **MS2** C1 runs it in the spec (muted, headless and headed; annotations only, no assertion)
  and U1 by hand with a real output device (*Session U1's procedure*).
- **MS3 Stop rules** (reported at step P1 to the user, never decided by a session; *amended
  2026-12-16 from C1's values, G2, for the user to see: the first rule judged on the
  medians*): if U1 finds the median of `currentTime − contextTime` over a steady probe
  (`currentMinusContextMs.median`) below the median of `baseLatency + outputLatency`
  (`latency.sumMs.median`) by more than two quanta (5.3 ms) on a device whose `outputLatency` is
  above 0, CK3 does not hold (Q4.28 (b)); if the
  rate differs from `performance.now()` by more than 1 000 ppm, CT6's rate tolerance (0.2 %) is
  reconsidered; if `getOutputTimestamp()` stays zero or frozen under `--mute-audio`, CT6's
  `'audio'`-mode cases cannot run in the gate and the plan comes back to the user.
  *(Before: "`currentTime − contextTime` below `baseLatency + outputLatency` by more than two
  quanta", which a single read would trip: `currentTime` advances at uneven intervals (the W3C
  note), and C1's per-read minimum was 10.1 ms below the sum, 31.9 against 42 ms, while the
  median was 0.5 ms above it. The third rule is answered for Windows by C1, neither zero nor
  frozen headless or headed; it stands for CI's Linux Chrome.)* *(**Applied at step P1,
  2026-12-17**, to U1's values (*Result*): the first rule holds (58.431 and 58.374 ms against
  58, `outputLatency` 0.048 s), the second holds (at most 17.3 ppm), the third does not apply
  to an unmuted run; **no stop**. As first worded, judged per read, the first rule would have
  tripped (minima 47.583 and 47.375 ms), which is why G2 asks to judge the medians.)*
  *(The medians reading confirmed by the user on 2026-12-17, G2.)*
- **MS4 The offset for the stage log** (Q4.32 (a)), by the user in U2: a phone (or camera)
  filming the screen and hearing the speakers at 60 frames a second or more, a hand clap in view
  first (its sight and sound meet within about 1 ms at arm's length, so it measures the phone's
  own A/V offset), then the sync pattern; the offset is picture minus sound per flash, less the
  clap's, as a mean and range over the flashes read; reported with the device, the output (the
  laptop's speakers required; wired headphones and Bluetooth optional), Chrome's version, the
  transport, and C1's and U1's `outputLatency` and `baseLatency`. |offset| above 45 ms stops
  for the user; it fails no test. *(P1, 2026-12-17: U1's are 0.048 and 0.01 s on the laptop's
  speakers. Since `contextTime` already includes them (CK3), the offset U2 measures leaves
  out the 58 ms Chrome reports; what remains is the display delay after `frame-ready`, the
  lead's error, and any device delay Chrome does not report (inferred, no figure).)*
  *(**Step P, 2026-12-18: the camera measurement waived by the user.** In U2 he watched and
  listened to the sync pattern on the laptop's speakers and reported flash and beep together,
  but could not count the frames of a phone video, so steps 4 and 5 gave no figure; he waived
  them. The offset in §6 is therefore the page's own account (SP3), U1's latency inside
  `contextTime`, and his perception; the display's and the speakers' own delays stay
  unmeasured on this machine. MS4's method stays the one for [Phase 9](phase-9-android-app.md)
  stage 9.5's devices.)*

##### G. Tests (CT)

Node and Vitest in `packages/audio/src/` (*Audio tests*: fakes local to each file, every
expectation computed) and in `apps/playground/src/` for the driver's pure logic; one new Chrome
spec. Root exports are imported from `./index`, internals from their modules.

- **CT1** `mix-processor.test.ts` (AN1, AN2, AN3, AN5): a fake scope whose `currentFrame` runs
  0, 640, 768, … gives a `'start'` anchor (p, 0) and a `'jump'` anchor (p + 128, 640), one
  `anchor` message each, `anchorJumps` 1; consecutive quanta of 128, and of 127 then 129, take
  none; a jump of 8 quanta; two jumps; a jump while paused or not primed takes none, and the next
  mixed call after a play or seek is a `'start'`; the stats' `anchor` stays the `'start'` one;
  over 10 000 calls without a jump, nothing is posted (`'shared'`).
- **CT2** `mix-preview-host.test.ts` (AN4): the list per epoch, emptied by `seek`, an older
  epoch's anchor dropped, a newer epoch's starting a new list, the cap of 16 keeping the first,
  the same array returned between changes, `anchorJumps` in `stats()`.
- **CT3** `preview-clock.test.ts` (CK1 to CK10, FB1 to FB3), over a fake context (scripted
  timestamps, latencies, and states), a fake host's anchors, and a fake `now`: holding at
  `from` until the `'start'` anchor is heard, then `t` from it; **a start with a jump** (G3):
  `t` holds through the gap and resumes, never decreasing, exactly as CK4 computes; a stale or
  zero timestamp, a suspended or interrupted context: holding, then a fall at exactly
  `holdLimitMs` with `t` continuous and the right reason; `'system'` exact to the µs; no switch
  back; CK8 (another seek's list ignored); `'ended'`; `stop`/`start`; `read(at)` ahead of now; a
  change of `outputLatency` leaving `t` unchanged (CK3); options out of range refused.
  *(Added 2026-12-16 from C1 and C2: **a context's start as Chrome gave it** (G1): output
  timestamps `{0, 0}` first, then a first nonzero pair whose `performanceTime` is seconds old,
  then pairs whose `contextTime` steps back by a few ms before running on, and an age slightly
  below 0: the clock holds through the stale pair, uses the negative age, and never decreases;
  and **a pause and a play within one epoch** (G8): the host's list then holds a second
  `'start'` anchor after the seek's, which CK8 accepts and CK4 maps through.)*
- **CT4** `index.test.ts`: the root adds exactly *B*'s names; `mixFrameAt` against
  `firstFrameAtOrAfter` over seeded times.
- **CT5** `apps/playground/src/sync-play.test.ts` (DR1, DR2, DR4, LF1, LF2): over a fake clock,
  fake ticks, and a fake engine that answers after a chosen delay: never two in flight; each
  post at the clock's time for `now + lead`; the lead's medians; late counting at 45 000 µs
  exactly; pause and resume as DR4; `'ended'` stops the loop.
  *(**Amended C5, 2026-12-17**, with the fix `ae37a46` (D6): seven cases pin LF2's new hold:
  a step back of 1 µs held; an equal time held; the lead decaying about 50 ms a tick over
  220 ticks never posting an earlier time; a steady run never held; the first post after a
  restart, a seek back, and a resume allowed below the latest; a restart while a render is in
  flight; a skipped answer allowing the same time again, not an earlier one. Three of them
  fail on the driver before the fix. `--project playground` 178 tests in 12 files (171
  before).)*
- **CT6** `apps/playground/tests/media/preview-clock.spec.ts` (the `media` project, Google
  Chrome; the tone prepared by the job worker first, as `mix-preview.spec.ts`):
  - *the probe* (C1): MS1's values recorded in annotations, headless and headed;
    *(as built in C1: 5 tests, per transport a refusal case and a probe case, a 2 s probe from
    the click and a 10 s one, and a last case that every group ran with no error or warning;
    the `media` project lists 165 tests, 160 + 5)*;
    *(C5, 2026-12-17, spec-side: the last case's counters are per Playwright worker, and a
    failed case starts a new worker, so the case holds only when no case fails; a failure of
    it alongside another is that failure's consequence, as in `mix-preview.spec.ts`. No
    change.)*
  - *the sync pattern*, on each transport (the isolated page `'shared'`, the stripped page
    `'port'`, as PT6): played for 20 s; every flash drawn (a white frame answered for each `k`);
    the clock `'audio'` throughout, no fall; `t` monotonic; its advance against
    `performance.now()` within 0.2 % (20 ms per 10 s; provisional, MS3); never two renders in
    flight; SP3's offsets, the counters, `anchorJumps`, and the latencies recorded; the mean
    internal offset within ±45 ms;
    *(2026-12-16, G4: `playbackStats` recorded in the annotations where present, never
    asserted)*;
    *(C5, 2026-12-17, spec-side: "`t` monotonic" is checked on the driver's posted times,
    strictly increasing, not on the page sampler's reads at `now`. CK5's floor binds only a
    reading at or after its instant, and the driver reads later (`now + lead`), so a sampler
    read can step back 0.4 to 6.3 ms by timestamp-pair jitter, as CK5 allows: 1 to 4 such
    steps per 8 s traced run, and no non-increasing post among about 485 per run. Not a
    weakening: the sampler's reads were never covered by CK5.)*
    *(C5 part B, 2026-12-17: the posts' check failed once in the first gate (a post at
    121 664 µs not later than the one before, shared): the driver was at fault, not the
    spec, and was fixed (`ae37a46`, LF2 amended, D6); the assertion is unchanged. "No
    non-increasing post" above held for the traced runs only.)*
    *(**Amended C4, 2026-12-17, for C5; the user's attention asked, G13:** the rate window
    starts **2 s after the clock first reads `'running'`** and spans 10 s (the 20 s plan
    leaves room), and the 0.2 % tolerance over it is **unchanged** (20 ms per 10 s). From the
    first `'running'` read itself C4's smoke saw the clock advance 0.3 to 0.6 % less than
    wall time over 5 s (16 to 38 ms; 38.5 ms over 3 s), more than 0.2 % of 10 s absorbs, and
    after 2 s of warm-up 0.6 to 7.9 ppm over 8 s: a start-up transient (G13). So the rate
    check no longer judges the first 2 s; their advance is recorded in the annotations, not
    asserted; every other assertion still covers the whole run. This is a change of what
    the check measures, not of its tolerance, and the user confirmed it with G13 on
    2026-12-17.)*
    *(**Amended C4, 2026-12-17, for C5:** every case starts by clicking **Play in sync** and
    then **polls `syncPlay.read().state` until it is `'running'`**; `started()` resolves when
    the host's `play()` does, about 5 ms after the click, while the clock still holds
    (G14), so it gives the start's result (`ok` or `failure`) but not the clock's state. The
    time from the click to `'running'` is recorded in the annotations (G12).)*
  - *a plan with no audio plays at the right speed*: the `'silent'` plan in `'audio'` mode (the
    context runs, the processor mixes silence) and with `audio: 'none'` (`'system'`): over 10 s
    the same rate check, frames answered with increasing `t`, and the last answered frame within
    45 ms of the clock plus the lead;
    *(Amended C4, 2026-12-17, for C5: the same rate window as the sync pattern's, 10 s from
    2 s after the first `'running'` read, in both modes (in `'system'` it changes nothing:
    C4 saw a ratio of 1.0000 from the first read); `'silent'` is `silentPlan()`, D4.)*
  - *late frames*: with DR6's delay at 100 ms, never two in flight, every posted `t` at or after
    the clock's time when posted, frames counted late; after the delay is set back to 0, the next
    answered frame is within 45 ms of the clock (no backlog);
    *(**Amended C4, 2026-12-17, for C5; the user's attention asked:** with the delay, the case
    asserts that **some** frames are late (`late` > 0), **not all**: DR2's lead is the median
    of the last 8 round trips plus a frame interval, so after about 8 delayed renders it
    grows to about 119 ms and later frames are answered before their time (C4's smoke: 6
    late of 29 answered in 3 s, at most 68.9 ms late, then `lastLatenessUs` about −18 ms).
    "Every posted `t` at or after the clock's time when posted" is LF2 as amended (a tick
    behind the clock posts nothing, `behindClock`). After the delay is set back to 0,
    "within 45 ms of the clock" is read as both of: the next answered frame **not late**
    (`lastLatenessUs` at most 45 000 µs, so no backlog) and `late` not rising afterwards;
    and, **once 8 renders posted after the reset have been answered**, `lastLatenessUs`
    within ±45 000 µs. The second bound waits for the lead to shrink: until it has, a frame
    answered quickly is early by up to the old lead (about 100 ms), which the first draft's
    wording did not foresee. No tolerance changed; the user confirmed the reading on
    2026-12-17.)*
  - *seek and resume*: a seek to 12 s during play holds at 12 s until the anchor, then runs; a
    pause and resume (DR4) read the same `t` at both, then advance;
    *(**Amended C5, 2026-12-17, option (A), the user's choice; this weakens one assertion:**
    "holds at 12 s until the anchor" is judged as every read before the first `'running'`
    read being `'holding'` with `12 s ≤ t ≤ 12 s + leadMs × 1 000 + one sampler interval`,
    `leadMs` the lead at that moment from the hook's `stats()` (derived, no new constant);
    before, `t` had to be exactly 12 s. That failed in 8 of 10 case-runs, both transports,
    with holds 0.6 to 16.8 ms above 12 s: the driver's lookahead read (DR1) had raised the
    floor (CK4's and FB1's notes; the clock is right as built). The failure label prints
    `leadMs` and the host's anchors. **Unexplained:** one rerun under load (the diagnosis's
    third) held at 12 591 113 µs (shared, two reads) and 12 571 543 µs (port), about 590 ms
    and 30 times the lead, not reproduced in 24 traced repetitions (at most 16.8 ms);
    attributed to load (render-thread stalls), not proven. The window's bound is the lead at
    the moment, so a recurrence fails the case and is diagnosable from its label; it is never
    widened.)*
    *(**Amended C5, 2026-12-17, as built in part A (`220e0ec`); this weakens the resume's
    hold in the same way as option (A) weakened the seek's, and it was not asked of the user
    before it was made: D5, for the user to ratify.** "A pause and resume read the same `t`
    at both, then advance" is judged, for the reads from the `resume` call to the first
    `'running'` read, as `'paused'` reads, then `'holding'` reads, never a `'paused'` read
    after a `'holding'` one, every one with `paused.t ≤ t ≤ paused.t + leadMs × 1 000 + one
    sampler interval` (`leadMs` from `stats()` after the resume; the sampler interval
    10 ms). Part A's first draft required every such read to be `'holding'`; run n2 failed
    on a `'paused'` read at the paused time (`{ state: 'paused', t: 12 527 857 }`, port):
    the resume starts the clock some awaits after the call, so a read in between is still
    paused. The ceiling above `paused.t` is option (A)'s (a hold reads a floor that a
    lookahead read may have raised by up to the lead; CK4's note). `resumePausedReads` and
    the hold's maximum above the paused time are recorded. The pause itself (300 ms of
    reads exactly at the paused time) and the clock are unchanged.)*
  - *fallback* (**amended at step P1, 2026-12-17, G9; for C5**): during *Play in sync* of the
    tone plan, the context is suspended through the hook (`suspendContext()`, DR7); the clock
    holds (FB1, `'context-not-running'`), then falls to `'system'` at the hold limit (FB2) with
    `t` continuous across the fall and the fall's reason `'context-not-running'`, and stays
    `'system'` (FB3), `t` advancing at the rate check's tolerance. No rule changed.
    *(Before: "a host whose processor is paused under a running clock (forced through the
    hook) falls to `'system'` after the hold limit with `t` continuous", which cannot hold:
    with the context running and its timestamps fresh, CK4 maps through the last anchor and
    FB1 never holds, since `anchors()` does not say that the processor stopped (G9). Applied
    at the brief's word, and **confirmed as applied by the user on 2026-12-17**; the
    alternative, the clock learning that the processor stopped, which would add to *B*, not
    taken.)*
    *(C4, 2026-12-17, as landed: `moviemakerPlayground.syncPlay.suspendContext()` suspends
    the session's `AudioContext` (through `mixPreviewSession()`; it throws before the
    click); the plan is `arm({ plan: 'tone', locations })`. "`t` continuous across the
    fall" is judged as G11 (confirmed by the user on 2026-12-17): no step beyond one read
    interval, to the rate check's tolerance.)*
    *(C5, 2026-12-17, spec-side, part A (`220e0ec`); no assertion or tolerance changed: once
    the fall has been seen and 10 s of reads on the system clock taken, the case resumes the
    context through `mixPreview.play` so that `stats()`, a round trip to the processor, can
    answer; that call is retried for up to
    10 s (`RESUME_WAIT_MS`), and `resumeMs` and `resumeAttempts` are recorded. The host's
    `play()` waits 1 000 ms for `resume()` (`MIX_HOST_RESUME_TIMEOUT_MS`, stage 4.3 HO3) and
    then answers `{ ok: false }`; Chrome took 0.86 to 1.8 s to resume a context suspended
    about 14 s, so the single call of the first draft failed on the shared transport in
    runs h1 to h3 (G16).)*
- **CT7** `mix-preview.spec.ts`: `anchorJumps` recorded; with `'jump'` anchors before a window,
  `gapQuanta` equals their quanta (*C*), read through the hook's `counters()`; every other
  assertion unchanged.

##### H. Lint and registration (CL)

- **CL1** No change to `eslint.config.js`, `tools/lint/`, any `package.json`, tsconfig,
  `pnpm-lock.yaml`, a Playwright configuration, CI, or `vite.config.ts`. `audio`'s new file
  imports `@moviemaker/core` (types) and its own modules; the playground's new files import
  `@moviemaker/audio`, `@moviemaker/core`, and `@moviemaker/engine`, which it declares; the new
  spec imports `@playwright/test` (and `node:fs`, `node:path`, allowed in `tests/media/`, if it
  reads fixtures as `mix-preview.spec.ts` does). The `media` project picks the spec up by its
  folder.
- **CL2** `engine`, `media`, `platform`, `core`, and `app-state` are not touched; `engine` and
  `audio` still never import `media`, and `engine` never imports `audio` (the clock reaches the
  engine only as a time in a `render` message).
- **CL3** A session that finds it must change anything AGENTS.md *What to ask before doing* lists
  stops and reports.

##### I. Sessions

As stages 4.1 to 4.3: one local commit per session (`Phase 4 stage 4.4 Cn: …`), never pushed by
a session; `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` in each; no rule tags in
comments; a long session commits what holds and reports. Run every command from
`/c/git/easy-movie-maker` in Git Bash. *(Amended 2026-12-16: the user answered Q4.25 to Q4.34,
all as recommended, so every question in the* Needs *column is answered and no session waits
for one.)* **Next: C1, then C2, each its own local commit (the user's order, 2026-12-16; C2
shares no file with C1), then U1 by the user, then P1.** *(2026-12-16, later: C1 committed as
`1ea3be9` and C2 as `5605254`, local, not pushed (*Result*). **Next: U1 by the user (it needs
C1), then P1 (MS3's stop rules, and G9's amendment of CT6 once the user confirms it), then C3
(it needs C2, P1, and the answered questions).**)* *(2026-12-17: U1 done by the user and P1
done (no MS3 stop; CT6's fallback case amended, G9). **Next: C3** (C2, P1, and the answers:
all met), then C4, C5, R, U2, P.)* *(2026-12-17, later: the user confirmed D1, D2, and G1 to
G9's placements as proposed; **C3 in progress**, then C4, C5, R, U2, P.)* *(2026-12-17, later
still: C3 committed locally as `cf4a836`, not pushed (*Result*); **C4 in progress** (started
2026-12-17), then C5, R, U2, P.)* *(2026-12-17, C4's record: C4 committed locally as
`96082f0`, not pushed (*Result*); **next: C5** (CT6 as amended "C4, 2026-12-17", CT7, the
gate), then R, U2 (*Session U2's procedure* below, to be run after C5 and R), P.)* *(2026-12-17,
C5's diagnosis: the user confirmed D3, G10, G11, D4, and G12 to G15 as proposed and chose
option (A) for the seek case (CK4, FB1, and CT6 amended "C5, 2026-12-17"); C5 split into
**part A** (the specs: CT6, CT7), **in progress**, and **part B** (the gate over part A's
tree), then R, U2, P.)* *(2026-12-17, C5 part A's record: part A committed locally as
`220e0ec`, not pushed (*Result*); **C5 part B, the gate, running** (the Coder's, started
2026-12-17), then R, U2, P. D5 and G16 await the user, neither blocking part B.)*
*(2026-12-17, C5 part B's first gate: it stopped on golden2's failure of the shared sync
pattern's posts, a driver ordering assertion (*Result*); the driver fixed in `ae37a46`, in
C4's files (D6); **C5 part B re-running the gate from the start over `ae37a46`** (the
Coder's), then R, U2, P. D5, D6, and G16 await the user, none blocking part B.)*
*(2026-12-17, the gate of record and R: C5 part B's gate over `ae37a46` passed (the Coder's)
and R done in a fresh clone of `ae37a46`; R's remediation round 1 committed as `561aafa`
(tests and comments only, the Coder's; *Result*). **Next: U2 by the user, to be run now
(*Session U2's procedure* below), then P.**)*
*(2026-12-18, step P: U2 done by the user (flash and beep seen and heard together; the camera
measurement waived; *Result*, *Session U2*) and P done (*Step P*). **Next: the user pushes the
stage's commits and reports CI's run of the pushed head**; Complete on its green run.)*

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 | MS1, MS2: the probe hook and the spec's probe cases | new `apps/playground/src/clock-probe.ts`; `apps/playground/src/mix-preview-check.ts` (an accessor for the session's context and host, whose `session` is module-private today; C4 reuses it); `apps/playground/src/app.tsx` (installs the hook); new `apps/playground/tests/media/preview-clock.spec.ts` (probe cases only) | `pnpm --filter @moviemaker/playground exec playwright test --project media preview-clock.spec.ts`, headless and headed (*Environment*); the values recorded in the report | Q4.25, Q4.32 **Done 2026-12-16, `1ea3be9`** |
| U1 | The user, by hand: *Session U1's procedure* below; the probe with the laptop's speakers on both transports (the port run added 2026-12-16, G3; a minute's probe, wired headphones, and Bluetooth optional) | — | — | C1 **Done 2026-12-17** (the speakers, both transports, 10 s each; the optional steps not run) |
| P1 | Planner: C1's and U1's values in *Result*; MS3's stop rules applied (a stop goes to the user); G9's amendment of CT6, once the user confirms it | this document | — | U1 **Done 2026-12-17** (no stop; CT6 amended at the brief's word, G9 confirmed as applied by the user on 2026-12-17; DR7 gains `suspendContext()` for C4) |
| C2 | AN1 to AN5: the anchors, PR6 amended; `mix-protocol.ts`'s comment shortened | `packages/audio/src/mix-processor.ts`, `mix-processor.test.ts`, `mix-protocol.ts`, `mix-preview-host.ts`, `mix-preview-host.test.ts`; *(as built, D1: also `index.test.ts`'s two key-list literals, `'anchors'` and `'anchorJumps'`, the Orchestrator's decision so the commit typechecks)* | `pnpm exec vitest run --project audio`; `git --no-pager diff --stat HEAD~1` lists only those files | Q4.25, Q4.27 (may run beside C1, U1, and P1: no shared file) **Done 2026-12-16, `5605254`** |
| C3 | CK1 to CK10, FB1 to FB3: the clock; `mixFrameAt`; the root's exports | new `packages/audio/src/preview-clock.ts`, `preview-clock.test.ts`; `index.ts` (re-exporting `MixPreviewAnchor` from `./mix-protocol`), `index.test.ts` (*B*'s new names; **not** the two key-list literals C2 added, D1) | `--project audio`; `pnpm test` (the root changed) | C2, P1 (no MS3 stop; G9's CT6 amendment), Q4.26, Q4.28, Q4.33, Q4.34 **Done 2026-12-17, `cf4a836`** (the Coder's: `--project audio` 840 tests in 10 files; `pnpm test` 9 226 in 114 files; 38 mutations killed; its readings of CK and FB in *D*, D3, G10, G11) |
| C4 | DR1 to DR7, LF1 to LF3, SP1 to SP3: the driver, the hook, *Play in sync*, the drawn pictures, the render delay | new `apps/playground/src/sync-play.ts`, `sync-play.test.ts`, `sync-check.ts`; `fixture-patterns.ts`, `fixture-source.ts` (and their tests where they list the names); `engine-view.tsx` (a direct render path for the driver, as `capture`); `engine.worker.ts` (DR6); `mix-preview-check.ts` (the sync plan, photo sources, and a way for `sync-check.ts` to reach the session's host and context); `app.tsx` (the button, the hook's start) | `pnpm exec vitest run --project playground`; a headed smoke run of *Play in sync* on the built playground, recorded | C3, Q4.29, Q4.30, Q4.31 **Done 2026-12-17, `96082f0`** (10 files, +1 447 −17, all within this row; the Coder's: `--project playground` 12 files, 171 tests; the headless smoke of `playback.spec.ts`, `mix-preview.spec.ts`, and `preview-clock.spec.ts` 21 of 21 three times; *Play in sync* run headless and headed on a throwaway build; LF2 and SP3 amended, D4, G12 to G15) |
| C5 part A | CT6 (as amended "C4, 2026-12-17" and "C5, 2026-12-17"), CT7: the specs | `apps/playground/tests/media/preview-clock.spec.ts`; `apps/playground/tests/media/mix-preview.spec.ts`; `apps/playground/src/mix-preview-check.ts` (`counters()` returns the anchors, CT7) | `pnpm typecheck`, `pnpm lint`, `pnpm format:check`; the two specs headless (`pnpm --filter @moviemaker/playground exec playwright test --project media preview-clock.spec.ts mix-preview.spec.ts`), every failure diagnosed and reported, never loosened (a weakening only at the user's word, as option (A)) | C4 **Done 2026-12-17, `220e0ec`** (3 files, +930 −6, all within this row: `mix-preview-check.ts` +4, `mix-preview.spec.ts` +41, `preview-clock.spec.ts` 891 changed; 12 new cases, 6 per transport: `preview-clock.spec.ts` 17 tests, the `media` project 177, all projects 289 in 15 files; the two specs 26 passed in runs r1 to r3 headless and once headed; two more spec defects fixed, one of them weakening the resume hold, D5, for the user; G16; *Result*) |
| C5 part B | **The gate** over part A's commit `220e0ec` *(from 2026-12-17: over `ae37a46`, the C4 fix, D6)*; a local commit only if a failure needs a fix, which goes back to part A *(as first written: "over part A's tree; C5's one local commit"; part A made its own commit)* | none beyond part A's, unless a failure needs a fix, which goes back to part A | the gate (AGENTS.md *Definition of done*, step 4: the mixer's host and browser code changed): `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, three full `pnpm test:golden` headless runs and the headed run, each with what it printed and its counts (at `220e0ec`: 289 browser tests listed in 15 files, 90 + 22 + 177, 2 skipped, the Coder's `--list`; 277 at C1's `1ea3be9`); a failure under load is re-run and both runs reported, never loosened; a missed frame in any run reopens stage 4.3's G1 and stops; a fall to `'system'` on a first start stops (G12); a seek or resume hold beyond the lead's window stops for the user with its label | C5 part A **First run stopped (2026-12-17**, over `220e0ec`: golden2 failed the shared sync pattern's posts, a driver ordering assertion; *Result*); the driver fixed in `ae37a46` (C4's files, D6); re-run from the start over `ae37a46` (2026-12-17), the Coder's: **Done 2026-12-17, the gate of record** (typecheck, `tsc -b --force`, lint, format exit 0; `pnpm test` 115 files, 9 274 tests; 289 listed; three headless runs and one headed, each 287 passed and 2 skipped; no stop condition; *Result*) |
| R | Reviewer: a fresh clone of C5's commit *(2026-12-17: of the head C5 part B's gate passes on, `ae37a46` or later; add the mutation "the driver posting a time earlier than its latest post", D6)* | — | `pnpm install` and the gate, headless; PR3, PR7, CK10, and CL1 by reading; at least 20 mutations, each killed: the jump judged against 128 instead of `n`; against the previous call rather than the previous **mixed** call; an anchor posted every quantum; `anchor` in the stats moved to the latest; the host not emptying on `seek`; keeping an older epoch; the cap dropping the first; the clock adding `outputLatency`; no cap at the next anchor (t decreasing in a gap); no monotonic floor; the 50 ms guard removed; holding on a context not running removed; the hold limit ignored; a fall restarting at `from`; a switch back to `'audio'`; `'system'` at a wrong rate; `'ended'` not clamped; CK8 accepting another seek's list; the driver posting while in flight; posting the next step rather than the clock's time; the lead ignored; LF1's comparison reversed; `mixFrameAt` rounding down | C5 **Done 2026-12-17** (a fresh clone of `ae37a46`; the gate headless once; 57 mutations: 52 killed, P2 equivalent, H4, S8, C18, and C22 test gaps; S1, S3, S4 hard (minor), S2, S5, S6 judgement; *Result*) |
| R fix | Coder: R's remediation, round 1: tests TG1 to TG4 for the four survivors; the rule tags removed from the two specs' comments (S1); S2's comment; S3's title | `packages/audio/src/mix-preview-host.test.ts`, `preview-clock.test.ts`; `apps/playground/src/sync-play.test.ts`; `apps/playground/tests/media/preview-clock.spec.ts`, `mix-preview.spec.ts` (comments only) | typecheck, lint, format; `--project audio`, `--project playground`; `pnpm test`; one headless `pnpm test:golden` (the specs' changes are comments) | R **Done 2026-12-17, `561aafa`** (5 files, +56 −13; 9 278 unit tests in 115 files; 287 passed and 2 skipped; the Coder's; *Result*) |
| U2 | The user, by hand: *Session U2's procedure* (written by the Planner from C4's code before U2): the sync pattern on the dev server, the offset measured as MS4; also stage 4.3's carried steps, the port transport and the crossfade heard (its *Session U's procedure*, steps 6 and 7); optional: a tab hidden for 10 s and shown again, wired headphones, Bluetooth | — | — | C5's gate and R *(the procedure written 2026-12-17 from `96082f0`, below, and checked again at `561aafa`)*: **Done 2026-12-18, in part** (the user's report: on the dev server, Chrome, the laptop's speakers, "the beep and flash are in sync"; the camera measurement of steps 4 and 5 waived by the user; the JSON of the runs, Chrome's version, the port transport, the crossfade, the hidden tab, headphones, and console errors not reported; *Result*, *Session U2*) |
| P | Planner: the exit criteria on disk; the offset in §6 (the criterion); the documents | this document; architecture §3, §4, §8.2, §10.3, §10.4, §13.5, §14.1 (*O*); the architecture-docs callout; the test instructions (*Audio tests*, *Media tests*); the glossary if needed; AGENTS.md; the roadmap; [Phase 5](phase-5-playback-and-export.md) stages 5.1 and 5.2; [Phase 6](phase-6-desktop-shell.md) and [Phase 9](phase-9-android-app.md) where the clock's device checks land | R, U2 **Done 2026-12-18** (*Result*, *Step P*; no build run) |

**C5 owns the stage's definition-of-done gate**; R re-runs it in a fresh clone; U1 and U2 are
the user's; P1 and P run no build. Stage 4.4 is Complete when every criterion holds on disk, U2's
offset is recorded in §6, and CI's run of a pushed head carrying the stage is green, as the user
reports. With 4.4, Phase 4 is complete.

**Session U1's procedure** (2026-12-16; written by the Planner for the hook MS1 names; C1's
report confirms the names before U1). *(Checked and corrected by the Planner on 2026-12-16
against the code at `5605254`: `clock-probe.ts` (`moviemakerPlayground.clockProbe.sample(ms)`,
installed by `app.tsx`; it rejects before *Play audio*, for a non-positive `ms`, and after 2 s
without an animation frame), `mix-preview-check.ts` (`mixPreview.arm`, `close`;
`mixPreviewSession`), `media-check.ts` (`media.storeMedia`, `loadMediaPlan`), and
`media-jobs-check.ts` (`jobs.start`, `prepareAudio`, `outcome`): every name below exists. Added:
the port run (G3), the optional minute (G5), the tab kept in front, a fresh `close` and `arm`
before each further run, and Chrome's version from `chrome://version`, since the report's user
agent reads `Chrome/158.0.0.0`. The report cannot name the output device (`sinkId` is `''`
for the default one), so the user names it.)* *(**Done by the user on 2026-12-17**, steps 1 to
3 and 6 (the speakers, both transports); steps 4 and 5 not run; values in *Result*.)* Not through Playwright, which mutes Chrome.
About five to ten minutes. The tone plays at about −12 dBFS: turn the volume down first.

1. As stage 4.3's *Session U's procedure*, steps 1 and 2: the dev server
   (`cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev`), the URL it
   prints in Google Chrome, and the console's set-up, which ends in
   `await pg.mixPreview.arm({ plan: 'tone', locations: loc })` and logs `done` twice. The
   output device is the laptop's speakers, chosen in Windows before **Play audio** is clicked.
2. Click **Play audio**, wait about 2 s (a new context's first output timestamps are zero or
   stale for up to about 0.5 s, G1), keep the tab in front, and run in the console:

   ```js
   copy(JSON.stringify(await pg.clockProbe.sample(10_000)))
   ```

   It resolves after 10 s, while the 20 s tone still plays, and puts the report on the
   clipboard; paste it into the report (or a file) as the run *shared, speakers*.
3. The port transport, on the same page:

   ```js
   await pg.mixPreview.close(); await pg.mixPreview.arm({ plan: 'tone', locations: loc, transport: 'port' });
   ```

   then click **Play audio**, wait 2 s, and run step 2's command again (*port, speakers*).
4. Optional, the drift over a minute (G5): `await pg.mixPreview.close(); await
   pg.mixPreview.arm({ plan: 'tone', locations: loc });`, click **Play audio**, wait 2 s, and
   run `copy(JSON.stringify(await pg.clockProbe.sample(60_000)))`, the tab in front for the
   whole minute; the tone ends after 20 s and the context runs on, which the probe reads alike.
5. Optional: step 2 again with wired headphones, and with Bluetooth headphones, each a separate
   run after `close` and `arm` as in step 4, the device chosen in Windows first.
6. Report, per run: the pasted JSON; the output device (the laptop's speakers, or which
   headphones); the transport; Chrome's version from `chrome://version`; anything heard that
   was not the tone; any console error.

**Session U2's procedure** (2026-12-17; **done in part by the user on 2026-12-18**: the
sync pattern watched and heard on the laptop's speakers, steps 4 and 5's camera reading
waived, the other steps not reported; *Result*, *Session U2*; C5's gate and R are done;
written by the Planner from the code at `96082f0` and C4's report, not run by the Planner;
*checked again at `561aafa`*: `sync-check.ts` and `app.tsx` are unchanged since `96082f0`
and `mix-preview-check.ts` changed only in `counters()` (C5 part A), so every name below
stands; step 3 now says what to do if no beep is heard, R's note on DR4). Every name below was checked in the code: `sync-check.ts`
(`moviemakerPlayground.syncPlay`: `arm`, `started`, `seek`, `pause`, `resume`, `read`,
`stats`, `flashes`, `close`; `arm` throws `close the previous preview first` while a preview
is open, and `close` also closes the *Play audio* preview), `app.tsx` (the **Play in sync**
button, enabled once armed, labelled **Pause in sync** while a run starts or plays; it starts
from the *Time* slider, which `arm` sets to 0 and which follows the run when it pauses or
ends; the *Fixture* select switched to `media-plan` by `arm`; the `Sync:` status line),
`mix-preview-check.ts` (`mixPreview.arm` with `plan: 'tone'` or `'crossfade'`, `seek` in
48 kHz frames, `stats`, `close`; the sync plan's beeps from `audio-aac-stereo-20s`, the
crossfade's audio from `video-h264-aac`), and the unchanged `media.storeMedia` and
`jobs.start`, `prepareAudio`, `outcome`. Not through Playwright, which mutes Chrome. About 30
minutes. What it needs: Google Chrome on the development machine (Chromium has no AAC
decoder); a phone or camera that films at **60 frames a second or more**, with sound (120 or
240 is better: one frame is 16.7 ms at 60, 4.2 ms at 240); a quiet room; and, to read the
film, a video player or editor that steps frame by frame and shows the sound's waveform
(for example Shotcut, Kdenlive, or DaVinci Resolve).

1. **Set-up.** In Windows, choose the laptop's speakers as the output device and set a
   moderate volume (the beeps are the 20 s tone's 440 Hz and 880 Hz at about −12 dBFS, 100 ms
   each). Start the dev server, `cd /c/git/easy-movie-maker && pnpm --filter
   @moviemaker/playground dev`, and open the URL it prints (by default
   `http://localhost:5173/`) in Google Chrome. Keep the tab in front for every run (except
   step 8's).
2. **Console** (F12, *Console*; type `allow pasting` if Chrome asks), paste and run, as one
   block (C4's commands):

   ```js
   const pg = globalThis.moviemakerPlayground;
   const { FIXTURE_MEDIA } = await import('/@fs/C:/git/easy-movie-maker/packages/media/src/fixtures/index.ts');
   const loc = {};
   loc['audio-aac-stereo-20s'] = await pg.media.storeMedia('audio-aac-stereo-20s.bin', FIXTURE_MEDIA.find((f) => f.name === 'audio-aac-stereo-20s').base64);
   const jobs = await pg.jobs.start({});
   console.log((await pg.jobs.outcome(jobs, (await pg.jobs.prepareAudio(jobs, loc['audio-aac-stereo-20s'])).job)).status);   // done
   await pg.syncPlay.arm({ plan: 'sync', locations: loc });
   ```

   Expected: `done` logged; `arm` resolves with `duration: 20000000`, one fingerprint, and
   `flashes: 20`; the page shows the *Fixture* `media-plan`, *Time* 0, and **Play in sync**
   enabled. Do not move the *Time* slider: **Play in sync** starts from it. An error here is a
   finding: stop and report it.
3. **Rehearsal, without filming.** Click **Play in sync**. Expected: a white full-frame flash
   and a beep each second for 20 s; the button reads **Pause in sync**; the `Sync:` line reads
   `running, clock audio, …, late 0, …`. The first flash and beep may come about 1.2 s after
   the click on a page's first run (G12); later runs start in about 0.2 s. Watch and listen:
   do flash and beep seem together; is any beep or flash missing; does the picture stutter?
   After the 20th flash the button reads **Play in sync** again. Then run:

   ```js
   copy(JSON.stringify({ stats: await pg.syncPlay.stats(), flashes: pg.syncPlay.flashes() }))
   ```

   and paste the clipboard into the report as *rehearsal, shared*. In it, `stats.clock.mode`
   should be `'audio'` with `fallbacks` 0; `stats.clock.outputLatency` and `baseLatency` are
   the latencies Chrome reports; `stats.driver.late` should be 0; each flash's `offsetMs` is
   the page's own account of picture minus sound (SP3), which leaves out the screen's and the
   speakers' own delays. **If the flashes run but no beep is heard**, or `stats.clock.mode`
   is `'system'`, or `fallbacks` is above 0, stop and report it with the JSON: the click
   creates the audio context, but the audio's seek and play run a few steps later, as
   stage 4.3's **Play audio** does, which Chrome normally allows after a click; U2 is where
   this is checked.
4. **The filmed run (MS4).** Place the phone so that the whole picture is in frame and its
   microphone is within about 50 cm of the laptop's speakers (sound takes about 1.5 ms to
   travel 50 cm). Start filming at 60 frames a second or more and note the rate. First, **one
   hand clap** in view, the hands in front of the screen and at about arm's length from the
   phone: its sight and sound reach the phone within about 1 ms of each other, so it shows
   the phone's own offset between picture and sound. Then click **Play in sync** (it plays
   from 0 again, since the last run ended) and film the whole 20 s; stop filming after the
   last flash. Run step 3's `copy(…)` command and paste it as *filmed, shared*.
5. **Read the film.** In the editor, frame by frame with the waveform:
   - the clap: the first frame in which the hands touch (picture) and the onset of the clap's
     sound in the waveform (sound); the **clap offset** = picture − sound, in ms;
   - for each flash `k` (at least 10 of the 20; say which): the first frame in which the
     screen shows white (any white, if the frame catches the screen part-way through a
     refresh) and the onset of beep `k` in the waveform; the **offset** = (picture − sound) −
     the clap offset, in ms; positive means the picture comes after the sound.
   Report each offset read, their mean, smallest, and largest, how many flashes were read,
   and the clap offset. Each reading is uncertain by about one film frame (16.7 ms at
   60 frames a second). **If the mean offset is beyond ±45 ms, it stops for the user** (MS4;
   it fails no test): report it as such.
6. **The port transport** (the sync pattern, and stage 4.3's carried step 6). Run:

   ```js
   await pg.syncPlay.close(); await pg.syncPlay.arm({ plan: 'sync', locations: loc, transport: 'port' });
   ```

   Click **Play in sync**; `(await pg.syncPlay.started()).transport` shows `'port'`. Watch and
   listen as in step 3 (filming as in steps 4 and 5 is optional here), then copy as in step 3
   and paste as *port*. Then stage 4.3's step 6 with **Play audio**:

   ```js
   await pg.syncPlay.close(); await pg.mixPreview.arm({ plan: 'tone', locations: loc, transport: 'port' });
   ```

   Click **Play audio**: the 20 s tone, 440 Hz left and 880 Hz right, fading in over the first
   second and out over the last, otherwise steady: no click, gap, crackle, or change of pitch.
   While it plays, drag the *Time* slider (the audio must not react), then run
   `pg.mixPreview.seek(12 * 48000)` and later `pg.mixPreview.seek(0)` (12 s, then the start):
   a short silence each time, then the tone from that point, clean.
   `(await pg.mixPreview.stats()).transport` shows `'port'`.
7. **Optional: the crossfade** (stage 4.3's carried step 7). Run:

   ```js
   await pg.syncPlay.close();
   loc['video-h264-aac'] = await pg.media.storeMedia('video-h264-aac.bin', FIXTURE_MEDIA.find((f) => f.name === 'video-h264-aac').base64);
   console.log((await pg.jobs.outcome(jobs, (await pg.jobs.prepareAudio(jobs, loc['video-h264-aac'])).job)).status);   // done
   await pg.mixPreview.arm({ plan: 'crossfade', locations: loc });
   ```

   Click **Play audio**: about 3 s of `video-h264-aac`'s tone, a second copy crossfading over
   the first for 1 s in the middle, where the level may swell or dip smoothly (one tone at two
   phases). Each clip's audio (1.9 s) stops abruptly, which may click; judge the rest.
8. **Optional: a hidden tab.** Run
   `await pg.syncPlay.close(); await pg.syncPlay.arm({ plan: 'sync', locations: loc });`,
   click **Play in sync**, and about 3 s in open another tab (Ctrl+T) for about 10 s, then
   come back. Report whether the beeps went on while the tab was hidden, and whether flash and
   beep were together again at once on return, with no burst of catching up. Copy as in
   step 3 and paste as *hidden tab*.
9. **Optional: wired headphones, then Bluetooth headphones.** For each, choose the device in
   Windows first, then run
   `await pg.syncPlay.close(); await pg.syncPlay.arm({ plan: 'sync', locations: loc });`,
   and repeat steps 4 and 5 with the phone's microphone held against an earpiece (the clap
   still in view first). Copy as in step 3 and paste as *wired* or *Bluetooth*: its
   `outputLatency` shows whether Chrome reports the device's delay (*Not checked*).
10. **Report**, per run (*rehearsal*, *filmed*, *port*, and any optional one): the pasted
    JSON; for a filmed run, the phone (model) and its frame rate, the clap offset, and the
    offsets with their mean, smallest, and largest; the output device; the transport;
    Chrome's version from `chrome://version`; anything seen or heard that was not expected (a
    missing flash or beep, a stutter, a click other than the beeps' own edges); for steps 6
    and 7, heard as expected or what was heard; any console error.

##### J. Shared files (hotspots)

`packages/audio/src/mix-protocol.ts`, `mix-processor.ts`, `mix-preview-host.ts` and their tests
(C2 only); `packages/audio/src/index.ts` and `index.test.ts` (C3 only; *as built, C2 changed
`index.test.ts`'s two key-list literals first, D1, and C3 does not re-add them*);
`apps/playground/src/app.tsx` (C1, then C4); `apps/playground/src/mix-preview-check.ts` (C1,
C4, then C5); `apps/playground/tests/media/preview-clock.spec.ts` (C1, then C5);
`mix-preview.spec.ts` (C5 only). C1, C4, and C5 build the playground, so they do not run at
once; C2 and C3 touch only `audio`.

##### K. Exit criteria added by the plan

- AN1 to AN5, CK1 to CK10, FB1 to FB3, DR1 to DR7, LF1 to LF3, and SP1 to SP3 are pinned by CT1
  to CT7, and R's mutations are killed.
- **G3** (stage 4.3): a start with a context clock jump is tested in Node (CT1, CT3: the clock
  holds through the gap and never decreases), and Chrome's jumps are recorded (`anchorJumps`,
  CT6, CT7); PR6 reads as AN1.
- `audio`'s root adds exactly *B*; `engine`, `media`, `platform`, `core`, and `app-state` are
  unchanged; no configuration changes (CL1, CL2).
- CT6 passes in Google Chrome headless and headed on Windows, on both transports, and in CI; the
  gate is reported. *(At C1: the `media` project 165 tests and `pnpm test:golden` 277 listed,
  2 skipped, the Coder's count; AGENTS.md *Definition of done* step 4's 272 is updated at
  step P.)* *(At C5 part A, `220e0ec`: the `media` project 177 and all projects 289 in 15
  files listed, 90 + 22 + 177, the Coder's `playwright test --list`.)* *(At the gate of
  record over `ae37a46`: 289 listed, 287 passed and 2 skipped in each of its four runs;
  `pnpm test` 115 files, 9 274 tests, and 9 278 at `561aafa`, the Coder's.)* *(Closing,
  2026-12-18: **met**. The CI clause on the user's report that CI's run of the pushed head
  `5abf084` is green; no run id given, and the Planner did not see the run.)*
- A plan with no audio plays at the right speed in `'audio'` and `'system'` modes (CT6).
- U1's values are recorded and MS3 applied; U2's offset (MS4) is recorded in §6 with its method
  and device; an offset beyond ±45 ms has been brought to the user. *(The first half done at
  step P1, 2026-12-17: no stop.)* *(Step P, 2026-12-18: U2's offset recorded in §6 without
  MS4's camera figure, which the user waived; its method and device recorded there: the page's
  own account, U1's latency, and the user's perception on the laptop's speakers; nothing
  beyond ±45 ms was seen, so nothing went to the user on that count.)*

##### L. Carried items and their dispositions

| Item | From | Disposition |
|---|---|---|
| G3: the context clock's start-up jump; the anchor re-taken; PR6 amended; a test of such a start | 4.3 *Result*, stage 4.4 *Input* | **This stage**: AN1 to AN5 (C2), CK4 (C3), CT1, CT3, CT7 |
| The latency finding: `outputLatency` 0 under `--mute-audio`; the offset by hand with a real device | 4.3 *Recorded at step P* | **This stage**: MS1 to MS4 (C1, U1, U2) |
| The port transport not heard (4.3 U's step 6) | 4.3 *Session U* | **This stage**: U2, from 4.3's procedure; on Android's WebView, [Phase 9](phase-9-android-app.md) stage 9.5 as placed *(step P, 2026-12-18: not reported from U2, so still not heard by hand on Windows; proposed, for the user: a known limit, the WebView's runs in stage 9.5 being where the port transport is heard, since the WebView has only it)* *(Placed by the user on 2026-12-18, as proposed.)* |
| The crossfade not heard (4.3 U's step 7) | 4.3 *Session U* | **This stage**: U2 (optional, as before); PT6 covers it automatically *(step P, 2026-12-18: not reported from U2; proposed, for the user: a known limit, heard by hand in [Phase 5](phase-5-playback-and-export.md) stage 5.2's playback of a project with a transition between two videos)* *(Placed by the user on 2026-12-18, as proposed.)* |
| `mix-protocol.ts`'s multi-line comment (lines 7 to 9) | 4.3 code-quality notes | **This stage**: shortened in C2, which touches the file *(done, `5605254`)* |
| `mix-ring.ts`'s and `mix.worklet.ts`'s multi-line comments | 4.3 code-quality notes | **Stays**: neither file changes here; the next change touching each |
| `createHostWithNode`'s swap of `globalThis.AudioWorkletNode` | 4.3 code-quality notes | **Known limit**, unchanged; `anchors()` does not need the node |
| The spec's 128-frame quanta | 4.3 code-quality notes | **Known limit**, unchanged in `mix-preview.spec.ts` (CT7 uses it too); the clock itself never assumes 128 (AN5, CK4) |
| Whether Playwright's Chrome relaxes the autoplay policy | 4.3 *Recorded at step P*, §7 *Not decided* | **Stays not decided**: the spec still creates the context in a click |
| Output underruns not looked for | 4.3 Q4.24 (a) | **Recorded only** if `playbackStats` exists (MS1); never asserted |
| The feeder's margin and a seek's silence on devices | 4.3 *Closing*, G1 | **[Phase 9](phase-9-android-app.md) stage 9.5**, as placed; G1's reopening rule stands (C5's stop) |
| A gap of up to one fill after an edit during play (PL2); a seek silent for one priming; the 2^30 rollover | 4.3 *N* | **Known limits**; the clock holds through a priming (FB1) and, after the rollover's new epoch, falls to `'system'` (CK8, *M*) |
| "No latency correction and no tie to the picture" | 4.3 *N* | **This stage** (the clock, DR) |
| Stage 4.2's G6 (a reader kept one fill longer) | 4.2 *K* | **Known limit**, unchanged |
| Stage 4.1's G9 (comments in `media` and the playground's `media-check.ts`) | 4.1 *Result* | **Stays**: none of its files changes here |
| The stepper's meaning of "plays" (Phase 3 Q3.21) | Phase 3 | **Kept** (DR5); replaced by the playback controller in [Phase 5](phase-5-playback-and-export.md) stage 5.2 |
| What Phase 5 stage 5.2 needs: "drives the engine and mixer from the preview clock" | Phase 5 | **This stage** provides `createPreviewClock` and the driver's rules (DR, LF); 5.2 moves them into the playback controller (Q4.26) |
| Android A/V sync (Phase 7 stage 7.5, Q7.6: the offset unmeasured) | Phase 7, architecture §15 | **[Phase 9](phase-9-android-app.md) stage 9.5**, as placed; MS4's method is the one Q7.6 suggested |

##### M. Edge cases and known limits

- **Start-up:** the clock holds at `from` until the seek's `'start'` anchor is heard: the
  priming plus the output latency. If the anchor reaches the page after its frame is already
  being heard, `t` steps forward by that delay when it arrives (a few ms, inferred).
  *(C1, muted: a new context gave output timestamps `{0, 0}` for 0.04 to 0.55 s after the
  click, so the first run of a context holds about that long, within FB2's 2 s; a later seek's
  hold is the priming and the latency only, inferred.)*
  *(C4, 2026-12-17, G12, confirmed by the user on 2026-12-17: from the click on **Play in sync** to `'running'`, the
  first context of a page held 1 228 ms headless (1.23 to 1.25 s headless and headed), and
  later runs 148 to 174 ms, against FB2's 2 s; a slower device's first start could fall to
  `'system'` (`'no-anchor'`). Right after the first `'running'` read the clock also advanced
  0.3 to 0.6 % slower than wall time for about 2 s before settling (G13, confirmed: a known
  limit, CT6's rate window starting 2 s after the first `'running'` read).)*
- **A playing call with empty output** (G6): it records nothing, so the next mixed call sees
  the frames it spanned as a `'jump'` (AN1's wording; pinned by C2's tests). The processor did
  not advance over them, so the anchor is right; an output of length 0 is not expected from
  Chrome.
- **`anchorJumps` before the post** (G7): the count rises before `postAnchor` posts, so a
  post that throws still counts a jump; both sit in `process`'s `try`, whose `catch` fails the
  processor, so the count is not read afterwards. Harmless; a known limit.
- **A host paused under a running context** (G9, confirmed 2026-12-17): the clock cannot see it, since
  `anchors()` does not change when the processor stops; it keeps reading `'audio'` from the last
  anchor. The caller stops the clock with the host (DR4 does); P1 records this if the user
  confirms G9. *(P1, 2026-12-17: recorded as a known limit with CT6's case amended; confirmed
  by the user the same day, the alternative not taken.)*
- **A jump of the context clock** (G3) holds the clock for the jump's length (up to about 21 ms)
  rather than running into it (CK4).
- **Output device changes** (headphones, Bluetooth): the clock follows `getOutputTimestamp()`
  at every read; if the latency grows, CK5 holds the picture until the sound catches up; if it
  shrinks, `t` steps forward. Whether Chrome reports such a change at all is not checked (*Not
  checked*). *(Step P, 2026-12-18: not tried in U1 or U2; proposed, for the user: wired and
  Bluetooth headphones checked on the devices in [Phase 9](phase-9-android-app.md) stage 9.5,
  whose A/V criterion already names speakers and wired headphones, and in Electron in
  [Phase 6](phase-6-desktop-shell.md) stage 6.4's acceptance run.)* *(Placed by the user on
  2026-12-18, as proposed.)*
- **A hidden tab:** animation frames stop, so nothing is drawn; the clock keeps reading the
  audio, so the first frame after the tab is shown is at the right time, with no backlog. Whether
  the context and the feeding worker keep running while hidden is not checked (U2, optional).
  *(Step P, 2026-12-18: not reported from U2; proposed, for the user: checked by hand in
  [Phase 5](phase-5-playback-and-export.md) stage 5.2, whose controller decides what playback
  does when the app is hidden, and a minimised window in Electron in
  [Phase 6](phase-6-desktop-shell.md) stage 6.4.)* *(Placed by the user on 2026-12-18, as
  proposed.)*
- **The host's wait for `resume()`** (G16, placed by the user on 2026-12-18): the host's
  `play()` waits `MIX_HOST_RESUME_TIMEOUT_MS` (1 000 ms, stage 4.3 HO3) for the context to run
  and then answers `{ ok: false }` with code `'unsupported'` and a message suggesting autoplay;
  Chrome 158 took 0.86 to 1.8 s to resume a context suspended about 14 s, so the host can
  refuse a play that the next call finds running. A known limit here: the playground's *Play
  in sync* stops its run on that answer, and CT6's fallback case retries for up to 10 s
  (`RESUME_WAIT_MS`). [Phase 5](phase-5-playback-and-export.md) stage 5.2's controller handles
  "not running after resume" by retrying (its criterion). The timeout itself is unchanged.
- **Test titles and two of R's gaps** (S5 and S6, placed by the user on 2026-12-18 as known
  limits, the titles unchanged): CK9's refusal of `from` and CK6 as built were not pinned until
  `561aafa` added TG3 and TG4; no test title carries DR3, DR5, DR7, LF3, or SP1 (DR5 is pinned
  by the unchanged `playback.spec.ts`, LF3 is a negative rule, and DR3, DR7, and SP1 are
  exercised only by `preview-clock.spec.ts`, whose titles carry no tags).
- **The context created in the click, the play after it** (R's DR4 note): DR4 says
  `host.play()` runs in the click; as built, `startSyncPlay` creates the context in the click
  (`startMixPreview`), and `begin()` calls `host.seek` and `host.play()` after awaits, as stage
  4.3's *Play audio* does, relying on Chrome's sticky user activation. U2 heard the beeps on
  the dev server, so Chrome 158 on Windows allows it; Electron and the WebView are
  [Phase 5](phase-5-playback-and-export.md) stage 5.2's to check.
- **Main-thread stalls** (React, garbage collection) delay posts, not the clock: the next post is
  at the right time.
- **Autoplay:** *Play in sync* creates and resumes the context in its click (HO3); a context that
  never runs falls to `'system'` after the hold limit (FB2), so the picture still plays, silently.
- **The 2^30 rollover** (SK5, 6 h 12 min of play from one seek): the new epoch's `'start'`
  anchor is not at `mixFrameAt(from)`, so the clock holds and then falls to `'system'` for the
  rest of the run (CK8); a known limit. After it the processor's epoch is ahead of the host's,
  so an anchor of the rolled-over epoch that arrives after a later seek is taken by AN4 as
  newer until that seek's `'start'` anchor arrives; CK8 holds meanwhile (a few ms; inferred).
- **Drift** between the audio device's clock and `performance.now()` matters only after a fall
  to `'system'`, which never switches back within a run (FB3); its size is measured (MS1).
- **The lead** is an estimate (DR2); a residue between what is shown and what is heard is
  measured by U2 and not corrected in this stage (Q4.28).
- **Display delay** after `frame-ready` (the compositor and the screen) is invisible to the
  page and shown only by U2.
- **Two renders paths:** the stepper's *Play*, scrubbing by *Time*, and *Play in sync* share one
  engine worker; *Play in sync* stops the stepper and the slider's renders while it runs (C4),
  and the specs never run two at once.
- **CI's Linux Chrome** has no audio device; whether its context gives output timestamps is
  shown only by CI's run (MS3's third stop applies if not).

##### N. Not in stage 4.4

The playback controller in `app-state`, its store, and the app's play, pause, seek, and scrub
behaviour (when a scrub seeks the audio; [Phase 5](phase-5-playback-and-export.md) stage 5.2);
export (stage 5.3; it uses no clock); a user latency setting or calibration (Q4.28 (c); app
settings or a schema change, for the user to decide later, as Phase 7 stage 7.5 suggests for
Android in [Phase 9](phase-9-android-app.md)); a playback loop inside the engine worker
(`DedicatedWorkerGlobalScope.requestAnimationFrame`); any `engine` protocol change (a render
deadline, superseding, a `late` skip reason); diagnostics for late frames; underrun statistics;
`setSinkId` and output-device selection; Electron's and the WebView's clocks
([Phase 6](phase-6-desktop-shell.md), Phase 9 stage 9.5); speed changes and time-stretch
(Phase 8).

##### O. Proposed for step P (the plan accepted on 2026-12-16; applied at step P, not now)

*(**Applied at step P, 2026-12-18**, from the code at `561aafa`: architecture §3, §4, §8.2,
§10.3, §10.4, §13.5, §14.1, §14.2, and §15.1; the architecture-docs callout; the glossary
(*Clock anchor* added, *Preview clock* widened); the test instructions; AGENTS.md; the
roadmap; [Phase 5](phase-5-playback-and-export.md) stage 5.2, [Phase 6](phase-6-desktop-shell.md)
stage 6.4, and [Phase 9](phase-9-android-app.md) stage 9.5. §15.1 records the offset as U2
gave it, without the camera figure the user waived. *Result*, *Step P*, lists each change.)*

- **Architecture §10.3**, rewritten as built: the clock in `audio` (`createPreviewClock`,
  Q4.26 (a)), used by the playback controller rather than implemented by it; the heard frame from
  `getOutputTimestamp()` alone, `outputLatency` and `baseLatency` recorded (CK3, if U1 bears it
  out); the anchors, `'start'` and `'jump'` (AN1), and the hold through a jump's gap; holding,
  and the fall to the system clock when the context cannot run (FB, Q4.34 (a)); "When there is
  no audio, the clock still runs from the `AudioContext`" kept, as built. The second paragraph's
  G3 sentence replaced by the rule.
- **Architecture §10.4:** the processor's bullet gains the anchors and `anchorJumps`; the host's
  gains `anchors()`.
- **Architecture §8.2:** the UI thread posts one render at a time at the clock's time for the
  display instant; nothing else changes (the engine already answers each render once).
- **Architecture §14.1:** the playback controller drives the preview clock and the host.
- **Architecture §4 and §3:** `audio`'s entry point bullet and tree line gain the preview clock.
- **Architecture §13.5:** `getOutputTimestamp()` (Chromium 57), `outputLatency` (Chromium 102,
  WebView Android 102), `baseLatency` (58), as MDN lists them (checked 2026-12-16).
- **Architecture §15.1:** the Windows offset U2 measured, beside Phase 7's Android row.
- **Terms:** architecture §10.3 calls the processor's pair an **anchor**, which the glossary
  defines as the visual clip a caption or narration clip is attached to. The code's name
  (`MixPreviewStats.anchor`) is stage 4.3's, accepted; step P writes "the processor's clock
  anchor" in the architecture's prose, so the glossary's term keeps one meaning (reported, not
  decided).
- *(Added 2026-12-17 from review R of `ae37a46`; proposed for step P, not applied.)*
  - **Architecture §10.3 in detail:** sentence 2 ("The playback controller corrects it with
    `getOutputTimestamp()` and `outputLatency`") becomes: the clock is `audio`'s
    `createPreviewClock`, the heard frame from `getOutputTimestamp()` alone, `outputLatency`
    and `baseLatency` recorded, never added (CK3, Q4.28 (a), borne out by U1); sentence 4
    ("When there is no audio, …") gains the `'system'` mode and the fall after the hold limit
    (FB2); the second paragraph (one anchor, G3, "the clock's plan re-takes it") is replaced
    by the `'start'` and `'jump'` anchors (AN1) and the hold through a jump's gap, naming the
    pair "the processor's clock anchor" (the *Terms* bullet above). ADR-0008 is unchanged
    (append-only; its Decision bullet decides the clock, not the formula, §4's 2026-12-16
    answers to Q4.26, Q4.28, and Q4.34); §10.3 says so.
  - **Architecture §10.4:** the processor's bullet ("It reports its position, … and the
    anchor") gains the posted anchors and `anchorJumps`; the host's ("offers `setPlan`,
    `play`, …, and `close`") gains `anchors()`.
  - **Architecture §8.2, §14.1, §4 and §3, §13.5, and §15.1:** as the bullets above.
  - **AGENTS.md *Definition of done*:** step 3's "9 096 tests in 113 files" becomes 9 278 in
    115 at `561aafa` (9 274 at `ae37a46`, the gate of record); step 4's "272 tests" becomes
    289 listed, 287 passed and 2 skipped, 90 + 22 + 177 (`preview-clock.spec.ts` 17);
    `preview-clock.spec.ts` joins the `media` project's spec list, with stage 4.4 cited; "Audio
    tests are part of `pnpm test`, except … `mix-preview.spec.ts`" gains
    `preview-clock.spec.ts`. *Current phase*'s counts with them.
  - **The test instructions** (*Media tests*, *Audio tests*): `preview-clock.spec.ts` (the
    probe, the sync pattern, plans with no audio, late frames, seek and resume, the fallback;
    values recorded, their hand runs U1 and U2 on the dev server, since Playwright mutes
    Chrome); the clock's unit tests in `audio`, in Node.

#### Result

**Complete (2026-12-18)** (*Closing* below): the user reported every commit pushed and CI's run
of the pushed head `5abf084` green (no run id given). *(Before the closing:)*
**Implemented, not Complete (2026-12-18)**: U2 done by the user and step P done (*Session U2*
and *Step P* below); every exit criterion holds on disk, the sync pattern's offset with the
user's waiver of the camera measurement; awaiting the push and CI's green run of the pushed
head, both the user's. *(History:)*
**In progress (2026-12-16): sessions C1 and C2 committed locally, not pushed; U1, P1, C3 to
C5, R, U2, and P remain.** *(2026-12-17: U1 and P1 done (*Session U1 and step P1* below); C3
to C5, R, U2, and P remain.)* *(2026-12-17, later: the user confirmed D1, D2, and G1 to G9's
placements as proposed and reported a clean tone in U1 (*The user's confirmations* below);
C3 in progress.)* *(2026-12-17, later still: C3 committed locally as `cf4a836`, not pushed
(*Session C3* below); C4 in progress (started 2026-12-17).)* *(2026-12-17, C4's record: C4
committed locally as `96082f0`, not pushed (*Session C4* below); next C5, the gate.)* *(2026-12-17, the gate of record and R: C5 part
B's gate over `ae37a46` passed, R done in a fresh clone of it, and R's remediation
committed as `561aafa` (*Session C5 part B: the gate of record*, *Review R*, and *R's
remediation* below); next U2, then P.)* Written by the Planner on 2026-12-16 from `git --no-pager show
--stat` of the two commits, the code at `5605254`, and the Coder's reports; the checks' counts
and C1's values are the Coder's, marked as such. No build or package script run by the
Planner; no exit criterion checked on disk yet (step P). On `origin/main` `779f143`: the
documents commit `c16fd7a` (stage 4.3's closing, this plan, and the answers), then C1
`1ea3be9` and C2 `5605254` (HEAD), all dated 2026-12-16, none pushed.

- **What landed, by session** (from the commits and the code).
  - **C1** (`1ea3be9`, "Phase 4 stage 4.4 C1: clock probe and its spec"; four files, +486
    −1, as *I* lists): new `apps/playground/src/clock-probe.ts`, `installClockProbeHook`,
    which installs `moviemakerPlayground.clockProbe.sample(ms)`: at every animation frame it
    reads `performance.now()`, the state, `currentTime`, `getOutputTimestamp()`,
    `baseLatency`, and `outputLatency`, and returns a `ClockProbeReport` with MS1's derived
    values (`currentMinusContextMs`, `latency.sumMs`, `outputTimestamp`'s `refreshIntervalMs`,
    `ageMs`, `contextStepMs`, `zeroAfterFirstQuantum`, and `frozen`; `rate.currentTimePpm` and
    `rate.outputTimestampPpm`, least-squares slopes against `performance.now()` in ppm; and
    `playbackStats`, present, before, and after), and, beyond MS1, `environment` (user agent,
    isolation, sample rate, `sinkId`), `display` (frame intervals, refresh rate), and at most
    30 raw rows; the host's stats at the start and end only (D2). It throws a `RangeError` for a
    non-positive or non-finite `ms`, throws `the mix preview has not started` before *Play
    audio*, and rejects after 2 s without an animation frame. `mix-preview-check.ts` gains
    `mixPreviewSession()` (`{ context, host }`, or undefined before the click); `app.tsx`
    installs the hook. New `tests/media/preview-clock.spec.ts`, 5 tests: per transport (the
    isolated page `'shared'`, the stripped page `'port'`), a refusal case and a probe case (a
    2 s "early" probe from the click, then a 10 s "steady" one; asserted only what stage 4.3
    established: the requested and elapsed times, more than one read, 48 000 Hz, the
    transport, `failure` null, `running` among the steady states; every value an annotation),
    and a last case that every group ran and no page logged an error or warning.
    **Checks (the Coder's):** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0;
    `pnpm exec vitest run --project playground` 11 files, 130 tests; the spec headless
    `5 passed (33.8s)` and headed `5 passed (35.9s)` (one worker). `pnpm test` and
    `pnpm test:golden` not run (C5's). The `media` project now lists 165 tests (160 + 5), so
    `pnpm test:golden` lists 277 (90 + 22 + 165), 2 skipped (the Coder's count; AGENTS.md
    *Definition of done* step 4 still says 272, for step P to update).
  - **C2** (`5605254`, "Phase 4 stage 4.4 C2: anchors and jump detection (G3)"; six files,
    +542 −6): AN1 in `mix-processor.ts`: `mixedEndFrame`, the previous mixed call's
    `currentFrame` plus its own `frames` (PR2's per-call length, never 128); in a mixed call, a
    `'start'` anchor when `anchorPending` (set by a seek, the rollover, or a `play` when not
    playing; the stats' `anchor` as before), otherwise a `'jump'` anchor when `currentFrame !==
    mixedEndFrame`, `anchorJumps += 1`; each posted once by `postAnchor` before `position`
    advances (AN3); a call that returns before mixing changes nothing; `startEpoch` resets
    `anchorJumps`, which the stats reply carries (AN2). `mix-protocol.ts`: `MixPreviewAnchor`,
    `MixAnchorMessage` in `MixProcessorToHost`, `anchorJumps` in `MixProcessorStats`; its
    header comment one line (the carried code-quality note, *L*). `mix-preview-host.ts`:
    `anchors()`, a frozen array returned unchanged until the list changes, `NO_ANCHORS` from
    `seek`; `takeAnchor` (AN4: an older epoch dropped, a newer one adopted with a new list) with
    `MIX_HOST_MAX_ANCHORS` = 16, the first and the 15 latest; `stats().anchorJumps` from the
    processor's last reply, 0 before one. Tests: +26 in `mix-processor.test.ts` over both
    transports (jumps of 4 and 8 quanta after a start, as G3 saw; contiguous calls of 128 and of
    127 then 129; a jump judged by each call's `n`, 64 and 300; one frame too many or too few;
    two jumps; an empty call between mixed calls; a call without output while playing, then a
    jump; none while paused or not primed; a seek's new epoch; the rollover; 10 000 calls without
    a jump posting only the `'start'` anchor), +12 in `mix-preview-host.test.ts` (AN4's rules,
    the cap at 16, 17, and 31 anchors, `anchorJumps` in `stats()`, and one end-to-end case per
    transport with the real processor, feeder, and host); and `index.test.ts`'s two key-list
    literals (D1). `index.ts` untouched: C3 re-exports `MixPreviewAnchor` from
    `./mix-protocol`. **Checks (the Coder's):** `pnpm typecheck` exit 0 with D1's edit (two
    TS2344 errors in `index.test.ts` without it); `pnpm lint`, `pnpm format:check` exit 0;
    `pnpm exec vitest run --project audio` 9 files, 748 tests (710 before, +38); before D1's
    test-only edit, a headless smoke run of `mix-preview.spec.ts`, `9 passed (52.0s)`, first
    run.
  - **Existing assertions C2 adapted** (adaptations to *B*'s added field and to AN1, none
    loosened): `mix-preview-host.test.ts`'s `processorStats` helper and its two whole-object
    `stats()` expectations (HO4: "asks the processor…" and "gives zeros…") gain
    `anchorJumps: 0`; in `mix-processor.test.ts`, "returns the played position in the stats
    and counts the quanta mixed" ran three quanta with `currentFrame` stuck at 0, which AN1
    now reads as two jumps, so its loop was made contiguous (`currentFrame` `q × 128`) and its
    expected object gained `anchorJumps: 0`; every other expectation unchanged. Other existing
    cases that leave `currentFrame` constant now post `'jump'` anchors; none asserts the host
    port's whole message list, and all pass.
- **Values recorded by C1** (MS1, MS2; muted Google Chrome 158 on Windows, Playwright's
  `--mute-audio`; the Coder's runs, raw JSON outside the repository). The steady 10 s probe,
  after the 2 s early one:

  | | headless shared | headless port | headed shared | headed port |
  |---|---|---|---|---|
  | `outputLatency` (s) | 0.032 | 0.040 | 0.032 | 0.040 |
  | `baseLatency` (s) | 0.01 | 0.01 | 0.01 | 0.01 |
  | base + output (ms) | 42 | 50 | 42 | 50 |
  | `currentTime − contextTime` (ms), median (min, max) | 42.5 (31.9, 43.9) | 52.5 (41.9, 53.9) | 42.5 (31.9, 43.9) | 52.5 (41.9, 53.9) |
  | timestamp refresh (ms), median (min, max) | 19.9 (9.4, 20.8) | 19.9 (9.4, 20.8) | 19.9 (9.5, 20.6) | 19.9 (9.4, 20.6) |
  | age `now − performanceTime` (ms), median (max) | 4.6 (10.2) | 5.2 (9.9) | 5.3 (10.1) | 5.1 (9.9) |
  | `contextTime` 0 after the first quantum; frozen | no; no | no; no | no; no | no; no |
  | rate from `currentTime` (ppm) | −25 | −22 | −59 | −36 |
  | rate from the timestamp pairs (ppm) | −4.5 | +0.4 | −0.2 | −1.8 |
  | animation frames (Hz) | 59.95 | 59.88 | 59.97 | 59.88 |
  | host `framesMissing`; `failure` | 0; null | 0; null | 0; null | 0; null |
  | `playbackStats` present; `underrunEvents` since the context's start | yes; 0 | yes; 1 (9.9 ms) | yes; 0 | yes; 1 (9.9 ms) |

  The early probe (2 s from the click): `getOutputTimestamp()` `{0, 0}` and `currentTime` 0 for
  the first 488 ms (headless) and 384 ms (headed) on the isolated page, 37 and 60 ms on the
  stripped one; after `currentTime` first exceeded 0, `contextTime` never 0. `outputLatency` 0
  until then, then 0.032 or 0.04 s for the rest of the run. The age's maximum 3 353 and 4 378 ms
  (isolated, headless and headed), 766 and 1 116 ms (stripped), and `contextStepMs`' minimum
  −6 ms and −1.7 ms (headless): one or two first nonzero pairs carry a `performanceTime` from
  long before (inferred; the rows are decimated, so not isolated). The early rates (down to
  −474 000 ppm) are artefacts of those pairs and of the zero start. The stripped
  page's one underrun (9.9 ms) fell in its first second, in both modes; `playbackStats`'
  `averageLatency` read 0.036 s (isolated) and 0.046 s (stripped). The user agent reads
  `HeadlessChrome/158.0.0.0` or `Chrome/158.0.0.0`; `sinkId` `''` (the default device).
- **Against MS3** (muted values, so not U1's answer): the first rule, judged on the medians
  (G2), holds: 42.5 against 42 ms and 52.5 against 50; the rate is within 1 000 ppm (at most
  59); `getOutputTimestamp()` neither stays zero nor freezes under `--mute-audio` on Windows,
  headless or headed. No MS3 stop applies to C1's values.
- **The plan's "Not checked" points, as they stand** (annotated in place): answered for muted
  Chrome 158 on Windows: what `getOutputTimestamp()` gives under `--mute-audio` (advancing; zero
  only at a context's start), its refresh and jitter, and whether `playbackStats` exists (yes);
  in part: whether `contextTime` includes the output latency (yes, muted; U1 with a device) and
  the drift (10 s, not a minute; G5); unchanged: device changes, a hidden tab, the display delay
  (U1 and U2, optional or by camera), and CI's Linux Chrome (CI's run of C5's head).
- **Deviations** (**accepted by the user as recorded items on 2026-12-17**; neither blocked a
  session):
  - **D1** C2 changed `packages/audio/src/index.test.ts`, which *I* and *J* gave to C3: its two
    type-level key lists (`keyof MixPreviewHost`, `keyof MixPreviewStats`) gained `'anchors'`
    and `'anchorJumps'`, without which `pnpm typecheck` fails on C2's commit (TS2344). The
    Coder stopped on it, as CL3 and *I* require; the Orchestrator decided that C2 carries the
    two literals so its commit typechecks. *I*'s C2 and C3 rows and *J* amended: C3 adds *B*'s
    new names to `index.test.ts` and does not re-add these two.
  - **D2** MS1 says the probe reads "the host's stats" at every animation frame; C1 reads them
    at the probe's start and end only, since `stats()` is a round trip over the node's port.
    MS1 annotated; `framesMissing` and `failure` before and after are what U1 needs.
- **Gaps** (the stage's own numbering), each with its proposed placement, **all confirmed by
  the user as proposed on 2026-12-17** (*The user's confirmations* below):
  - **G1** A context's first nonzero output timestamp may carry a `performanceTime` seconds old
    (up to 4.4 s), the next pairs' `contextTime` may step back by a few ms, and the age may be
    slightly negative (to −0.2 ms). CK2's 50 ms guard rejects the stale pair and accepts the
    negative age; CK5 keeps `t` from decreasing. *Proposed: C3; CT3 amended to include such a
    start (done here).*
  - **G2** MS3's first rule, as worded, judged any read: C1's per-read minimum was 10.1 ms below
    the sum while the median was 0.5 ms above it. *Proposed: MS3 judged on the medians,
    amended here for the user to see; P1 applies it to U1's values.* *(P1, 2026-12-17: applied;
    U1's per-read minima, 47.583 and 47.375 ms, were 10.4 and 10.6 ms below the sum, its
    medians 0.43 and 0.37 ms above; confirmed by the user on 2026-12-17.)*
  - **G3** `outputLatency` 0.032 s on the isolated page and 0.04 s on the stripped one, headless
    and headed (cause not known: the page's isolation, the transport, or the output stream
    opened). *Proposed: U1's port run on the isolated page (step 3, added) tells the transport
    from the page; recorded only otherwise; the clock never adds it (CK3).* *(U1, 2026-12-17:
    the difference did not recur: 0.048 s on both transports, both on the isolated page, on
    the laptop's speakers; C1's muted difference stays unexplained; recorded only.)*
  - **G4** The stripped page's context had one 9.9 ms underrun in its first second
    (`playbackStats`), in both modes; the isolated page none; host `framesMissing` 0
    throughout. *Proposed: recorded only (Q4.24 (a)); CT6 records `playbackStats` in its
    annotations, never asserted (C5; CT6 annotated).*
  - **G5** The drift over a minute was not measured (10 s: −59 to +0.4 ppm). *Proposed: U1's
    optional step 4; otherwise MS3's rate rule judged on the 10 s figures, and CT6's 0.2 %
    tolerance kept (2 000 ppm against at most 59 measured).* *(U1, 2026-12-17: the minute not
    run; 10 s on the speakers, at most 17.3 ppm; G5 stays open and optional, CT6's 0.2 %
    kept.)*
  - **G6** A call while playing with empty output records nothing, so the next mixed call sees
    the frames it spanned as a `'jump'`; it follows AN1's wording and C2's tests pin it.
    *Proposed: a known limit, *M*.*
  - **G7** `anchorJumps` rises before `postAnchor` posts, so a post that throws still counts;
    the processor then fails in the same `try`, so harmless. *Proposed: a known limit, *M*.*
  - **G8** (the Planner's, reading `mix-processor.ts` at `5605254`) A `pause` then a `play`
    within one epoch sets `anchorPending`, so the host's list gains a second `'start'` anchor
    after the seek's (AN4's "its `'start'` anchor first" still holds; CK8 accepts the list;
    CK4 maps through the later anchor, and caps at its position, which is right). DR4 resumes
    with a seek, so the playground never does it. *Proposed: C3; CT3 includes the case (done
    here).*
  - **G9** (the Planner's, reading the code) CT6's *fallback* case, "a host whose processor is
    paused under a running clock (forced through the hook) falls to `'system'` after the hold
    limit", cannot pass as planned: with the context running and its timestamps fresh, FB1
    never holds, and `anchors()` does not change when the processor stops, so CK4 runs on from
    the last anchor. *Proposed: P1 amends CT6's case to force the fall by suspending the
    context through the hook (FB1's `'context-not-running'`, then FB2's fall with `t`
    continuous), no rule changed and no public addition; a host paused under a running context
    a known limit in *M* (the caller stops the clock with the host, as DR4 does). The
    alternative, the clock learning that the processor stopped, would add to *B* (a question
    for the user).* *(P1, 2026-12-17: applied at the brief's word, CT6's case amended and
    *M* annotated; it needs one playground test-hook method, `suspendContext()` on
    `moviemakerPlayground.syncPlay` (DR7, `sync-check.ts`, C4), no name in *B*; the case is
    C5's. Confirmed as applied by the user on 2026-12-17; the alternative not taken.)*
- **The user's confirmations (2026-12-17)**, all as proposed: D1 and D2 accepted as recorded
  items; G1 and G8 to C3 (CT3's cases); G2, MS3 judged on the medians; G3 and G4 recorded
  only; G5, the minute-long drift run, stays optional; G6 and G7 known limits (*M*); G9 as
  applied (CT6's *fallback* case suspends the context through the hook, no public addition;
  the alternative, the clock learning that the processor stopped, not taken). Nothing in this
  stage awaits the user's confirmation now.
- **Plan corrections made with this record:** the *Input*'s latency sentence and the gate's
  paragraph (muted Chrome reports `outputLatency` after about 0.5 s); *Not checked* annotated;
  *C*'s files (D1; `MixPreviewAnchor` in `mix-protocol.ts`); CK2's note (the refresh interval
  and ages); MS1 (D2); MS3 (G2); CT3 (G1, G8); CT6 (C1's 5 tests; G4; G9 flagged); *I* (C1 and
  C2 done; C2's and C3's files; C5's counts; U1 and P1); *J*; *K*'s counts; *M* (the start-up
  hold, G6, G7, G9); *Session U1's procedure* checked against the code and corrected.
- **Session U1 and step P1 (2026-12-17).** U1 by the user, *Session U1's procedure* steps 1
  to 3 and 6: the dev server; Google Chrome 158.0.8127.109 (Official Build) (64-bit), from
  `chrome://version`; Windows; the laptop's speakers, the default output device (`sinkId`
  `''`); `crossOriginIsolated` true; 48 000 Hz; animation frames 59.95 Hz. Two 10 s probes,
  each about 2 s after **Play audio**: the shared transport, then, after `close` and `arm`
  with `transport: 'port'`, the port transport, both on the isolated page. Not run: step 4
  (the minute, G5) and step 5 (headphones, Bluetooth). What the user heard: a clean tone, on
  the laptop's speakers (reported on 2026-12-17, after P1). Anything else heard, and any
  console error: none reported. The
  values are quoted by the Planner from the user's pasted JSON (its 30 decimated rows not
  reproduced); the Planner heard nothing and checked the arithmetic only.

  | | shared, speakers | port, speakers |
  |---|---|---|
  | reads; elapsed (ms); states | 603; 10 016.5; `running` | 602; 10 001.6; `running` |
  | `baseLatency`; `outputLatency` (s), constant | 0.01; 0.048 | 0.01; 0.048 |
  | base + output (ms) | 58 | 58 |
  | `currentTime − contextTime` (ms), median (min, max) | 58.431 (47.583, 59.826) | 58.374 (47.375, 59.778) |
  | timestamp refresh (ms), median (min, max) | 19.89 (8.84, 21.26) | 19.907 (9.225, 21.10) |
  | `contextStepMs`, median (min, max) | 19.898 (8.851, 21.117) | 19.909 (9.239, 21.105) |
  | age `now − performanceTime` (ms), median (min, max) | 5.055 (−0.035, 10.315) | 4.995 (−0.09, 10.35) |
  | first nonzero read (ms into the probe); zero reads after the first quantum; frozen | 0.035; 0; no | 0.005; 0; no |
  | distinct timestamp pairs | 602 | 601 |
  | rate from `currentTime`; from the pairs (ppm) | +3.07; +2.38 | −17.3; −3.87 |
  | `playbackStats` `totalDuration` before → after (s); `averageLatency` after (s); underruns | 5.033 → 15.071; 0.05235; 0 | 3.023 → 13.050; 0.05236; 0 |
  | host `position` before → after (frames); `quantaMixed` | 285 184 → 766 080; 2 228 → 5 985 | 155 520 → 635 520; 1 215 → 4 965 |
  | host `framesMissing`; `anchorJumps`; anchor {position, contextFrame}; `failure` (both reads) | 0; 0; {0, 0}; null | 0; 0; {0, 0}; null |

  Shared run's rows: the first `currentTime` 5.9413 s, `contextTime` 5.8824 s (58.9 ms apart),
  the last 15.72 and 15.6625 s (57.5 ms); `outputLatency` 0.048 in every row; the host's
  `issues` empty and `lanesExhausted` 0.
  The Planner's arithmetic: each run's advance is whole quanta, 480 896 frames = 3 757 × 128
  (shared) and 480 000 = 3 750 × 128 (port), and each first `position` is `quantaMixed` × 128
  (285 184 = 2 228 × 128; 155 520 = 1 215 × 128).
- **MS3 applied (step P1; the rules as amended, judged on the medians, G2):**

  | Rule | shared | port | Verdict |
  |---|---|---|---|
  | 1. median `currentTime − contextTime` below median `baseLatency + outputLatency` by more than two quanta (5.33 ms), `outputLatency` above 0 | 58.431 against 58 (+0.431) | 58.374 against 58 (+0.374) | holds |
  | 2. rate against `performance.now()` beyond 1 000 ppm | +3.07, +2.38 | −17.3, −3.87 | holds |
  | 3. `getOutputTimestamp()` zero or frozen under `--mute-audio` | unmuted: no zero read, not frozen | the same | not applicable to U1; answered for Windows by C1; stands for CI's Linux Chrome |
  | MS4: \|offset\| above 45 ms | — | — | U2's |

  **No MS3 stop trips.** Judged per read, as first worded, rule 1 would trip (minima 47.583
  and 47.375 ms, 10.4 and 10.6 ms below 58), as C1's muted minima would have; the medians
  reading (G2) was confirmed by the user on 2026-12-17.
- **Q4.28's condition is not met.** If `contextTime` left out the 48 ms that `outputLatency`
  reports, `currentTime − contextTime` would sit near `baseLatency`, 10 ms. It measured
  58.431 and 58.374 ms at the median, 10 + 48 + 0.43 and + 0.37 ms (under one quantum,
  2.67 ms), and even the per-read minimum (47.4 ms) is 37 ms above 10. So Chrome's
  `contextTime` already includes the output latency on the laptop's speakers; adding
  `outputLatency` would count 48 ms twice. **CK3 confirmed; Q4.28 (a) stands**; nothing goes
  back to the user.
- **What else U1 shows** (one device, two 10 s runs; nothing here is a guarantee):
  - **No context clock jump seen:** `anchorJumps` 0 and the anchor {0, 0} at both reads of
    both runs, so C2's `'jump'` path was not exercised by hand; the first read, about 2 s
    after the click, would already count a start-up jump. Not seen here, not proof it never
    happens: stage 4.3's gate saw Chrome's start-up jump (3 of 12 standalone runs, port
    transport), and CT1, CT3, and CT7 still test it.
  - **G3 did not recur:** `outputLatency` 0.048 s on both transports, both on the isolated
    page (C1's muted 0.032 against 0.04 s compared the isolated page with the stripped one);
    recorded only.
  - **G1's stale start not exercised:** the probe began about 2 s after the click, so the
    first nonzero read came 0.005 to 0.035 ms into it; G1's negative age confirmed (down to
    −0.09 ms). CK2's 50 ms guard unchanged (age at most 10.35 ms; refresh at most 21.3 ms).
  - **Health:** no underrun in `playbackStats`, `framesMissing` 0, `failure` null, rates
    within 20 ppm; CT6's 0.2 % rate tolerance unchanged.
  - **The plan's "Not checked" points after U1:** whether `contextTime` includes the output
    latency: yes, on the laptop's speakers (other devices untried); refresh and jitter:
    confirmed there; the drift: 10 s only, G5 open and optional; device changes, a hidden tab,
    and the display delay: still open (U2, optional or by camera); CI's Linux Chrome: CI's
    run of C5's head.
- **Plan changes at step P1:** CK3 confirmed; *Not checked*, CK2's note, MS3, and MS4's note
  annotated (U2's offset should leave out the 58 ms Chrome reports; inferred, no figure);
  CT6's *fallback* case amended for G9 (the context suspended through the hook), with DR7's
  `suspendContext()` for C4 and the case for C5; *I* (U1, P1 done; next C3); *K*; *M* (G9);
  *Session U1's procedure* marked done. No rule changed, no name added to *B*, no ADR.
- **Session C3 (2026-12-17)**, recorded by the Planner from `git --no-pager show --stat
  cf4a836`, the code at `cf4a836`, and the Coder's report; the checks' counts are the
  Coder's. No build or package script run by the Planner.
  - **Commit** `cf4a836`, "Phase 4 stage 4.4 C3: the preview clock", on `cbe6525`, local, not
    pushed; four files, +1 113 −2, as *I* lists: new `packages/audio/src/preview-clock.ts`
    (251 lines) and `preview-clock.test.ts` (778); `index.ts` (13 lines changed, the root's
    exports) and `index.test.ts` (73: *B*'s new names; one existing title extended with ", and
    the preview clock"; D1's two key-list literals untouched, no existing assertion changed).
  - **Exports as landed** (checked in `index.ts`): `createPreviewClock` and `mixFrameAt`;
    the types `PreviewClock`, `PreviewClockContext`, `PreviewClockFallback`,
    `PreviewClockMode`, `PreviewClockOptions`, `PreviewClockReading`, `PreviewClockState`, and
    `PreviewClockStats` from `./preview-clock`; and `MixPreviewAnchor`, newly exported from the
    root, re-exported as a type from `./mix-protocol` beside `MixTransport`. With C2's
    `anchors()` and `anchorJumps`, that is exactly *B*. Two differences of form from *B*'s
    text: `createPreviewClock(options: PreviewClockOptions = {})`, a defaulted parameter for
    *B*'s `options?` (D3), and `MixPreviewAnchor` defined in an internal module and
    re-exported, which *B* lists as a root name and *C* already annotated (no deviation).
  - **How the rules are built** (checked in `preview-clock.ts`): CK2's guard as written, the
    age `now() − performanceTime` bounded from above only (G1's negative age used); the heard
    frame computed as `contextTime × rate + (at − performanceTime) × rate / 1 000`, CK2's
    formula rearranged so the tests' `floor` boundaries are exact; CK4 through the last anchor
    at or below the heard frame, capped at the next one's `position`, `t` =
    `floor(position × 125 / 6)` clamped to `[from, duration]`; CK7 from `start`'s `now()`;
    FB1 to FB3 as *D* now reads; `holdLimitMs` refused outside [100, 10 000] or non-integer.
  - **The Coder's smallest readings**, written into *Plan* *D* as amendments marked "C3,
    2026-12-17", for the user to see (none changes a rule's intent): holding timed on
    `now()`, not `at`, from `start` or the first read that finds holding after a good read
    (FB2 (1)); the fall's instant `holdingSince + holdLimitMs`, not the detecting read, and
    after a fall `t` = the held value + (`at` − that instant) (FB2 (2), G11); the fall's reason
    the cause on the detecting read, in the order `'context-not-running'`, `'output-stalled'`,
    `'no-anchor'` (FB2 (3)); a holding `t` the floor's at any instant (FB1); `start` and
    `mixFrameAt` throwing `RangeError` on an invalid argument (CK9); CK5's floor applied only
    to reads at an instant at or after the previous one (CK5); CK8's list accepted only if its
    first anchor is a `'start'` at `mixFrameAt(from)` (CK8); `'ended'` the floor at
    `duration`, not a latch (CK6, G10); CK10 shown by counting calls, not allocation (CK10).
    Also as built, recorded here only: `anchorsUsed` counts changes of the anchor mapped
    through, on reads at or after the floor's instant, reset by `start`; `fallbacks` and
    `lastFallback` are per clock (*B*), the latencies and `lastOutputTimestamp` keep their last
    values across a fall, a stop, and a new run.
  - **Checks (the Coder's):** `pnpm typecheck` exit 0; `pnpm lint` exit 0 (one
    `no-unused-vars` fixed first); `pnpm format:check` exit 0; `pnpm exec vitest run
    --project audio` 10 files, 840 tests (748 in 9 before, C2's figure; +89 in
    `preview-clock.test.ts`, +3 in `index.test.ts`); `pnpm test` 114 files, 9 226 tests, exit
    0, first run, no timeout (so no second run). CT3's cases carry their tags in their titles,
    G1's start (zero and stale pairs, a negative age, a context time stepping back), G3's gap
    sweeps (ascending, and descending past the floor so the cap is pinned alone), and G8's
    second `'start'` anchor among them; CT4's `mixFrameAt` against `firstFrameAtOrAfter` and
    an exact BigInt ceiling over 2 000 seeded times. **Mutations:** 38 hand-made mutations of
    `preview-clock.ts` (a throwaway runner outside the repository, the source restored and
    diffed); 3 survived at first (the guard taken as an absolute age, `contextTime < 0` for
    `<= 0`, no lower clamp), killed by tests added before the commit; all 38 killed. No
    Playwright run and no `pnpm test:golden`, as briefed (C5 owns the gate).
  - **Deviation** (accepted by the user on 2026-12-17, as recommended):
    - **D3** `createPreviewClock`'s parameter is `options: PreviewClockOptions = {}`, not
      *B*'s `options?`: the same type for every caller, the default written in the signature.
      *B* annotated.
  - **Gaps** (placements confirmed by the user on 2026-12-17, as proposed; none blocked C4 or
    C5):
    - **G10** `'ended'` is not a latch (CK6 says it "stays until `start`"): a read at an
      instant earlier than the one that reached `duration` is computed afresh under CK5 and
      may read `'running'`. The playground's driver reads forward only (DR1), so it does not
      arise there. *Proposed: CK6 read as amended ("at or after the instant that reached
      it"), no code change.*
    - **G11** With sparse reads, the first reading after a fall is ahead of the held value by
      the time since the limit passed (FB2 (2)), where FB2 says "`t` does not jump": the
      clock runs on from where `'system'` would have been at the limit, so its rate is right
      from then. At animation-frame reads (about 17 ms apart) the step is one read interval,
      as in running. *Proposed: accept as built; C5's CT6 *fallback* case judges "`t`
      continuous" as no step beyond one read interval, to the rate check's tolerance.*
- **Session C4 (2026-12-17)**, recorded by the Planner from `git --no-pager show --stat
  96082f0`, the code at `96082f0` (`sync-play.ts`, `sync-check.ts`, `mix-preview-check.ts`,
  `app.tsx`, `engine-view.tsx`), and the Coder's report; the checks' counts and the smoke
  numbers are the Coder's. No build or package script run by the Planner.
  - **Commit** `96082f0`, "Phase 4 stage 4.4 C4: the sync driver, hook, and test pattern", on
    `cf4a836`, local, not pushed; ten files, +1 447 −17, all in *I*'s C4 row: new
    `apps/playground/src/sync-play.ts` (315 lines: the driver `createSyncDriver`, the flash
    log `createFlashLog`, `withRenderDelay`), `sync-play.test.ts` (484), and `sync-check.ts`
    (418: the hook and *Play in sync*'s run); `app.tsx` (the button, the `Sync:` line, the
    hook installed), `engine-view.tsx` (`renderAt` and `delayRenders` on
    `moviemakerPlayground`, the driver's render path beside `capture`), `engine.worker.ts`
    (`startEngineWorker(withRenderDelay(self), …)`, DR6), `fixture-patterns.ts`,
    `fixture-patterns.test.ts`, and `fixture-source.ts` (`white` and `black`, 16 × 9,
    `SOLID_PICTURES`), and `mix-preview-check.ts` (110 lines changed: `syncPlan`, `silentPlan`,
    `SYNC_FLASHES` 20, photo assets named like a drawn source resolved to `fixture:<name>`,
    `armMixPreview` (the click opens the host without playing), `mixPreviewStarted`,
    `closeMixPreview`, `tonePlan` exported). `engine`, `audio`, and every configuration
    untouched.
  - **The hook as landed** (`moviemakerPlayground.syncPlay`, `SyncPlayHook` in
    `sync-check.ts`, installed by `app.tsx` through `installSyncPlayHook()`; checked in the
    code):
    - `arm({ plan: 'sync' | 'silent' | 'tone', locations, transport?, audio?: 'none' })` →
      `{ duration, fingerprints, flashes }` (`flashes` 20 for `'sync'` and `'silent'`, 0 for
      `'tone'`); throws `close the previous preview first` while a preview session is open;
      gives the plan to the engine view (`setMediaPlan`; the page switches *Fixture* to
      `media-plan` and *Time* to 0) and, with audio, arms the click's host without playing;
    - `started()` → `{ ok: true, from, duration, mode, transport | null, contextState | null }`
      or `{ ok: false, failure: { code, message } }`; rejects `no click yet` before a click;
      resolves when the host's `play()` has, **not** when the clock runs (G14);
    - `seek(t)` (during a run: the host's seek, `clock.start(t)`, the driver restarted;
      otherwise the time `resume()` starts from; throws while `'starting'`); `pause()` → the
      time stopped at; `resume()` → a run from the paused time, or 0 after the end;
    - `read()` → `{ t, state, mode }`, the clock now (`'paused'` and `'system'` at the stopped
      time when there is no clock);
    - `stats()` → `{ phase, t, duration, clock, driver, leadMs, host }`: the clock's
      `PreviewClockStats`, the driver's `SyncCounters` (`ticks`, `posted`, `answered`,
      `skipped`, `late`, `maxLatenessUs`, `lastLatenessUs`, `waits`, `holds`,
      `behindClock`), and the host's `{ anchors, stats }` (null without audio);
    - `flashes()` → `{ k, heardAt, answeredAt, offsetMs }` per flash since the run's last
      start; `setRenderDelay(ms)` (DR6; 0 undoes it); `suspendContext()` (the session's
      `AudioContext`; throws before the click; CT6's fallback, G9); `close()` (stops the run,
      resets the render delay, closes the preview).
  - **How the rules are built** (checked in `sync-play.ts` and `sync-check.ts`): DR1, a
    `requestAnimationFrame` loop calling `driver.tick`, which reads `clock.read(now + lead)`
    and returns `wait` while a render is in flight, `hold` when the time is the last posted
    one, else `render`; DR2, the median of the last 8 round trips (a restart's stale answer
    excluded) plus the median of the last 8 animation-frame **intervals**, a fixed
    2 × 16.7 ms before 8 round trips; DR4 as planned (the click creates the context; `seek`,
    `play`, `start`; pause `clock.stop()`; resume from `syncStartTime`, 0 after the end;
    `'ended'` stops the loop and pauses the host); DR5, `play.ts` and *Play* untouched;
    DR6, `withRenderDelay` holds each `render` in the worker, every message behind a held one
    waiting too; LF1, late above 45 000 µs, a skipped or stale answer not judged; LF2 and
    SP3 as amended below; LF3, counters only.
  - **The Coder's two corrections of C4's first draft**, written into *Plan* as amendments
    marked "C4, 2026-12-17", **for the user to see** (no rule's intent changed):
    - **LF2:** the first draft counted a render posted for a time the clock had passed
      (`postedBehindClock`) and still posted it; it now posts nothing and counts the tick in
      `behindClock`. Pinned by a test; 0 in every smoke run.
    - **SP3:** as worded, flash 0's "first answered frame" was the frame drawn while the clock
      held at `from`, long before beep 0: flash 0 −1 190.8 ms and a mean of −292 ms in the
      first throwaway run, which **would have broken CT6's ±45 ms mean** with no fault in the
      clock. Only a frame posted while the clock was `'running'` now counts; flash 0 then
      read +24 to +28 ms and the means 9 to 14 ms.
  - **Checks (the Coder's):** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0
    (re-run after the corrections); `pnpm exec vitest run --project playground` **12 files,
    171 tests** (169 + 2 for the corrections); the headless smoke `pnpm --filter
    @moviemaker/playground exec playwright test playback.spec.ts mix-preview.spec.ts
    preview-clock.spec.ts --project media` **21 of 21, three times** (58.1, 55.1, and 54.1 s;
    none re-run), so `playback.spec.ts`'s 7 stepper tests pass (DR5). **Not run:** `pnpm
    test`, the full `pnpm test:golden`, the gate (C5's).
  - **The smoke of *Play in sync*** (throwaway, outside the repository: a `vite build` of
    `96082f0` served by `vite preview` on port 4181, a Playwright script on Google Chrome,
    headless and headed; the real button clicked, then 5 s of play from the first `'running'`
    read; muted, so nothing was heard). Headless / headed:

    | Run | wall ms | clock advance ms | posted, all answered, 0 skipped | ticks / holds / waits / behind | late | lead ms | flash offsets, mean ms |
    |---|---|---|---|---|---|---|---|
    | sync, audio, shared | 5 000.9 / 5 000.8 | 4 984.5 / 4 984.6 | 283 / 283 | 351/68/0/0 / 353/70/0/0 | 0 / 0 | 18.5 / 17.9 | 9.2 / 13.5 |
    | silent, audio mode | 5 000.6 / 5 000.2 | 4 968.8 / 4 968.4 | 284 / 284 | 289/5/0/0 | 0 / 0 | 17.9 / 18.3 | 10.6 / 9.0 |
    | silent, `audio: 'none'` | 5 012.6 / 5 002.5 | equal (ratio 1.0000) | 285 / 284 | 285/0/0/0 | 0 / 0 | 18.0 / 17.9 | 14.3 / 10.6 |
    | sync, `audio: 'none'` | 5 002.3 / 5 004.8 | equal (ratio 1.0000) | 283 / 285 | 283/0/0/0 | 0 / 0 | 18.4 / 17.6 | 13.1 / 8.2 |
    | sync, audio, render delay 100 ms (3 s) | 3 000.5 / 3 000.3 | 2 961.5 / 2 961.5 | 30 / 30 (29 answered) | 198/22/146/0 | 6 (max 68 901 µs) / 6 (68 392) | 118.8 / 118.8 | flashes 0, 1: 125.7, 45.8 |

    About 57 renders a second, every one answered, none skipped; `lastLatenessUs` about
    −18 ms; the sync run's holds are the start's hold. Over 8 s after 2 s of warm-up the rate
    was +0.063 ms in 8 000.3 ms (7.9 ppm, silent, audio mode), 2.1 ppm (sync, audio), and
    0.6 ppm (`'system'`). Clock: mode `'audio'`, 0 fallbacks, `anchorsUsed` 1, `anchorJumps`
    0 (the headed silent run: 2 jumps, 3 anchors, handled), `framesMissing` 0, `baseLatency`
    0.01 s, `outputLatency` 0.04 to 0.048 s. Flash offsets 0.1 to 28 ms in `'audio'` mode,
    0.6 to 31.9 ms in `'system'`; flash 0 the largest in every run. Seek and resume
    (headless): after `seek(12 s)` during play `read()` was `'holding'` at 12 000 000, then
    `'running'` (13 451 941 1.5 s later); `pause()` returned 13 452 011, `read()` the same
    300 ms later; `resume()` started there (14 405 646 1 s later); headed alike. Click to
    `'running'`: 1 228 ms for a page's first context, then 174, 163, 148, and 164 ms. **No
    console error or warning on any page.**
  - **Smallest readings** (the Coder's, checked in the code; for the user to see): DR2's "last
    8 animation-frame timestamps" taken as the last 8 intervals; the lead a fixed 33.4 ms
    before 8 round trips; `seek` while not running only sets `resume()`'s start (the button
    starts from the page's *Time*, which follows the run only when it pauses or ends, and
    which `arm` sets to 0); `read()` with no clock returns `'paused'`/`'system'` at the
    stopped time; `arm` with `audio: 'none'` still builds the sync plan's music (the run just
    has no context or host); **Pause in sync** while `'starting'` cancels the start (the
    context stays open); the page's *Time* slider does not move while running (the `Sync:`
    line does); `flashes` is 0 for the `'tone'` plan.
  - **Deviation** (accepted by the user on 2026-12-17, as recommended):
    - **D4** DR7's parenthesis, "`'silent'` is … a drawn fixture plan of `fixtures.ts`", not
      followed: `'silent'` is `silentPlan()` in `mix-preview-check.ts`, the sync plan's
      pictures (20 s) with no music. `fixtures.ts` was outside C4's files, and its drawn
      plans are shorter than CT6's 10 s window plus a settle (the Coder's reading: 10 s and
      8 s). The requirement holds: `arm` returned `fingerprints: []` and 20 s in both
      `'audio'` mode and `audio: 'none'`. DR7 annotated.
  - **Gaps** (placements confirmed by the user on 2026-12-17, as proposed; none blocked C5):
    - **G12** A page's first context held the clock 1.23 to 1.25 s from the click (headless
      and headed), within FB2's 2 s; later starts 148 to 174 ms. A slower machine's first
      start could fall to `'system'` (`'no-anchor'`). *Proposed: FB2's 2 s kept (Q4.34 (a));
      C5 records the click-to-`'running'` time in CT6's annotations; a fall on a first run in
      the gate fails the case and stops for the user, never loosened; the first start's hold
      measured on the devices in [Phase 9](phase-9-android-app.md) stage 9.5 (placed at step
      P); *M* annotated.*
    - **G13** A start-up transient: from the first `'running'` read the clock advanced 0.3 to
      0.6 % less than wall time over 5 s (16 to 38 ms), then settled (0.6 to 7.9 ppm over the
      next 8 s). It reads a few tens of ms ahead right after it first runs; the cause is
      inferred (G1's start-up pairs, CK5's floor), not established. Within the ±45 ms
      criterion. *Proposed: CT6's rate window starts 2 s after the first `'running'` read,
      tolerance unchanged (amended here, for C5; **the user confirms it, since the rate check
      then does not judge the first 2 s**); the first 2 s recorded in the annotations; a
      known limit in *M* (annotated); R may look at the cause.*
    - **G14** `started()` resolves when the host's `play()` resolves (about 5 ms after the
      click), not when the clock runs. *Proposed: a known limit of the playground hook; CT6's
      cases poll `read().state` (amended here); [Phase 5](phase-5-playback-and-export.md)
      stage 5.2's controller defines its own signal.*
    - **G15** The headed silent run took two `'jump'` anchors (three in all) with no effect
      on the clock: stage 4.3's G3 seen again, in a plan with no audio. *Proposed: recorded
      only; AN1 and CK4 handled it, as CT1, CT3, and CT7 test.*
  - **Plan changes with this record:** LF2 and SP3 amended (above); DR7 annotated (D4); CT6
    amended for C5 (the rate window, G13; polling `read().state`, G14; the late-frames case
    asserting some frames late, not all, and its reset bound read as two bounds; the fallback
    case's hook as landed); *I* (C4 done, C5 next; U2's row); *M*'s start-up bullet (G12,
    G13); *Session U2's procedure* written. **No tolerance changed**: 0.2 % per 10 s, ±45 ms,
    and 45 000 µs stand. No name added to *B*, no ADR.
- **The user's confirmations (2026-12-17, during C5)**, all as proposed: **D3** (the defaulted
  `options = {}`) and **D4** (`'silent'` built in `mix-preview-check.ts`, not `fixtures.ts`)
  accepted as recorded items; **G10** `'ended'` not a latch, CK6 read as amended; **G11**
  after a fall the first reading steps by the time since the hold limit, and CT6 judges
  "continuous" as no step beyond one read interval; **G12** FB2's 2 s kept against a first
  context's hold of 1.23 to 1.25 s, C5 records the hold, and a fall in the gate stops for the
  user; **G13** the start-up transient a known limit, with CT6's rate window from 2 s after
  the first `'running'` read; **G14** `started()` resolves on `host.play()`, the specs poll
  `read().state`; **G15** Chrome's context clock jumps recorded only. LF2's and SP3's
  amendments and CT6's late-frames reading stand as written.
- **C5 part A's diagnosis (2026-12-17)**, recorded from the Coder's diagnosis on `cc219ff`
  (two headless runs of `preview-clock.spec.ts`, a throwaway trace on a `vite preview` of the
  built tree with a 5 ms page sampler, and three headless reruns of each failing case;
  nothing committed). Three findings, all in the spec, none in the clock:
  - **The seek case** failed in 8 of 10 case-runs on both transports: a read at `now` before
    the first `'running'` read was `'holding'` 0.6 to 16.8 ms above 12 s, because the
    driver's lookahead read (`now + lead`, DR1) found the anchor heard first and raised the
    floor that a hold reads (FB1 as built). A plan inconsistency: CK4 and CT6 did not foresee
    it. **The user chose option (A)** (spec and plan wording, no code): the case judges such
    a read against `[12 s, 12 s + leadMs × 1 000 + one sampler interval]`, `leadMs` from
    `stats()`, the label printing `leadMs` and the anchors; CK4, FB1, and CT6 amended "C5,
    2026-12-17". **This weakens one assertion** (`t` exactly 12 s becomes a window bounded
    by the lead). Option (B), a hold reading what was heard at its own instant (a change to
    FB1 and CK5 in `audio`), not taken. **Unexplained:** one rerun under load held about
    590 ms above 12 s (12 591 113 µs shared, 12 571 543 µs port), 30 times the lead, not
    reproduced in 24 traced repetitions; attributed to load (render-thread stalls seen as
    `'jump'` anchors under heavy load), unproven; outside the window, so a recurrence fails
    the case with a diagnosable label and stops for the user.
  - **The monotonic check** on the page sampler's reads failed once each in the sync-pattern
    and silent cases (shared): back 0.40 ms and 6.26 ms. CK5's floor binds only readings at
    or after its instant; the sampler reads at `now`, earlier than the driver's lookahead, so
    its reads are computed afresh and can step back by timestamp-pair jitter, as CK5 allows.
    The spec now checks the driver's posted times for strictly increasing order (no
    non-increasing post in any run; 12 of 12 reruns passed). Not a weakening; CT6 annotated.
  - **"The groups ran every case"** failed only after another case had failed: its counters
    are per Playwright worker, and a failed case starts a new worker, so it holds only when no
    case fails (the same pattern as `mix-preview.spec.ts`). No change; CT6 annotated.
- **Session C5 part A (2026-12-17)**, recorded by the Planner from `git --no-pager show --stat
  220e0ec`, the diffs of the two specs and of `mix-preview-check.ts` at `220e0ec`, and the
  Coder's report with its per-run summary; the runs, their counts, and the values are the
  Coder's. No build, test, or package script run by the Planner.
  - **Commit** `220e0ec`, "Phase 4 stage 4.4 C5 part A: clock specs", on `cc219ff`, local,
    not pushed; three files, +930 −6, all in *I*'s C5 part A row:
    `apps/playground/src/mix-preview-check.ts` +4 (`counters()` returns `host.anchors()`,
    CT7), `apps/playground/tests/media/mix-preview.spec.ts` +41, and
    `apps/playground/tests/media/preview-clock.spec.ts` 891 lines changed. `packages/`, the
    clock, the driver, every configuration, and the documents untouched.
  - **The cases** (`preview-clock.spec.ts`, 17 tests: 8 per transport, `'shared'` on the
    isolated page and `'port'` on the stripped one, and the last case; C1's 5 plus 12 new;
    checked in the spec):
    - *the probe refuses before Play audio and a duration that is not positive*, and *the
      probe records the context's clock …; nothing is asserted about the values* (C1's,
      unchanged in substance);
    - *the sync pattern plays 20 s on the audio clock, every flash drawn, the picture
      following the clock*: no reading on the system clock and `fallbacks` 0; the driver's
      posts strictly increasing; the rate over 10 s from 2 s after the first `'running'`
      read within 0.2 % (`RATE_TOLERANCE`); posts orderly, never two in flight, every post
      answered; the host's `failure` null and `framesMissing` 0; flashes 0 to 19 each with a
      white frame answered and a beep heard; the **mean** internal offset within ±45 ms.
      Recorded: the click to `'running'`, the first 2 s's advance, the offsets, the driver's
      counters (late among them, not asserted here), the lead, the clock's stats,
      `anchorJumps` and the anchors, and `playbackStats` (G4);
    - *a plan with no audio plays at the right speed in audio mode* and *… in system mode*:
      no audio read (`fingerprints` `[]`), the mode, the same rate check, answered frames
      increasing, the last answered frame within 45 000 µs of the clock's time plus the
      lead, `fallbacks` 0 in `'audio'` and no host in `'system'`;
    - *slow renders are counted late, never two are in flight, and the picture recovers when
      they speed up*: with 100 ms of render delay, `late` > 0 and below the answered count;
      after the reset, the next answered frame not skipped and at most 45 000 µs late, none
      late afterwards, and the eighth answered frame and the driver's last lateness within
      ±45 000 µs (CT6 as amended "C4, 2026-12-17");
    - *a seek to 12 s during play holds at 12 s until its anchor, then runs; a pause and a
      resume read the same time, then advance*: the reading right after the seek exactly
      `{ t: 12 s, 'holding', 'audio' }`; option (A)'s window for every read before the first
      `'running'` (ceiling 12 s + `leadMs` + 10 ms); no read and no post below 12 s; running
      afterwards, `'audio'` throughout; the pause's reading and 300 ms of reads exactly at the
      paused time; the resume's window as amended (D5); the clock advancing after both;
    - *with the context suspended the clock holds, falls to the system clock at the hold
      limit with t continuous, and stays there*: held reads all at the held time on the audio
      clock, the held time not below the last good one; at least 2 000 ms from the last good
      read to the first `'system'` read, and less than 2 000 ms of holding after the first
      held read; the step across the fall at least 0 and at most the read interval at the
      rate tolerance (G11); running on `'system'` afterwards, the rate check after the fall;
      the stats `mode: 'system'`, `fallbacks` 1, `lastFallback: 'context-not-running'`;
      `resumeMs` and `resumeAttempts` recorded (G16);
    - *the groups ran every case, and no page raised an error or a console warning*.
  - **CT7** (`mix-preview.spec.ts`, still 9 tests): each compared window's `gapQuanta` (the
    tone's three, the seek's, the crossfade's three) is asserted equal to the quanta that the
    host's `'jump'` anchors before it account for, from the `'start'` anchor (0 with no jump),
    the first anchor asserted `'start'` and the list below the cap of 16; `anchorJumps` and
    the anchors recorded. In every run, both transports, every window had `gapQuanta` 0 and
    `anchorJumps` 0, so the equality held at 0 and its jump accounting was not exercised by
    a nonzero gap in Chrome (the processor's detection was: below).
  - **Counts** (the Coder's `playwright test --list`): the `media` project **177** tests
    (`capabilities.spec.ts` 18, `decode.spec.ts` 34, `jobs.spec.ts` 51, `media.spec.ts` 25,
    `mix-preview.spec.ts` 9, `playback.spec.ts` 7, `prepared-audio.spec.ts` 16,
    `preview-clock.spec.ts` 17); all projects **289 tests in 15 files** (90 + 22 + 177), up
    from 277 at C1. AGENTS.md's counts are left to step P, after the gate.
  - **Runs.** Of record, at `220e0ec`, `pnpm --filter @moviemaker/playground exec playwright
    test preview-clock.spec.ts mix-preview.spec.ts --project media --reporter=list,json`
    (the two specs only, 26 tests): **r1, r2, r3 headless: 26 passed each** (3.1, 3.1, and
    2.9 min); **headed** (`--headed --workers=2`): **26 passed** (2.9 min). Static:
    `pnpm typecheck`, `pnpm lint`, `pnpm format:check` clean; `pnpm exec vitest run
    --project playground` 12 files, 171 tests. Not of record (part A's drafts): **h1, h2,
    h3** (the draft before the resume retry), 24 passed and 2 failed each: the fallback case
    on the shared transport (line 922 of the draft; G16) and, in consequence, the last case
    (per-worker counters); **n1** 26 passed; **n2** 24 passed and 2 failed: the resume hold's
    `'paused'` read on the port transport (D5) and the last case in consequence; **n3** 26
    passed. `pnpm test` and the full `pnpm test:golden` not run: part B.
  - **Two spec defects found and fixed in part A** (the clock and the driver unchanged):
    - **The fallback case's resume** (h1 to h3, shared only; also a targeted pair of the seek
      and fallback cases; alone it passed): the case's end resumes the suspended context
      through `mixPreview.play` so that `stats()` can answer. The host's `play()` waits
      `MIX_HOST_RESUME_TIMEOUT_MS` = 1 000 ms for `resume()` (stage 4.3 HO3, checked in
      `mix-preview-host.ts`) and answered `{ ok: false, failure: { code: 'unsupported',
      message: 'the audio context is not running 1000 ms after resume() (autoplay
      blocked?)' } }`: Chrome took 860 to 1 800 ms to resume a context suspended about 14 s
      (a diagnostic run 990 ms). Every assertion about the clock had passed before that
      step. Fixed in the spec: the call retried for up to 10 s (`RESUME_WAIT_MS`), with
      `resumeMs` and `resumeAttempts` recorded (CT6's fallback case annotated). Not a
      weakening. The finding behind it is G16.
    - **The resume hold** (n2, port): the first draft required every read from the `resume`
      call to the first `'running'` read to be `'holding'`; a read taken after the call but
      before the clock started was `{ state: 'paused', t: 12 527 857 }`. The judgment now
      accepts `'paused'` reads, then `'holding'` reads, never a `'paused'` read after a
      `'holding'` one, all within `[paused.t, paused.t + leadMs × 1 000 + 10 ms]`.
      **This weakens the resume's assertion in the same way as option (A) weakened the
      seek's (D5, below).**
  - **Recorded values** (r1 / r2 / r3 / headed; the Coder's summary of the JSON reports):

    | Case | `'shared'` | `'port'` |
    |---|---|---|
    | Sync pattern: rate (ppm, 10 s from 2 s after running) | −4.2 / −1.3 / +0.4 / −1.6 | −5.4 / +6.1 / −9.8 / −7.1 |
    | Sync pattern: click to `'running'` (ms) | 472 / 298 / 294 / 199 | 191 / 185 / 150 / 126 |
    | Sync pattern: flash offsets min / mean / max (ms) | 1.3/9.7/20.9; 0.6/9.9/21; 0.6/9.2/25.4; 0.9/9.8/24.2 | 0.3/9.3/23; 1/9/22; 0.9/9/22.3; 0.4/9.3/22.7 |
    | Sync pattern: late; lead (ms) | 0; 17.3 to 17.7 | 0; 17.2 to 17.6 |
    | Sync pattern: `anchorJumps` (anchors) | 5 (6) / 0 (1) / 0 (1) / 0 (1) | 6 (7) / 2 (3) / 2 (3) / 2 (3) |
    | Sync pattern: `playbackStats` underruns | 1 each: 8.7 / 9.1 / 9.4 / 9.2 ms | 1 each: 9.8 / 9.4 / 9.5 / 9.8 ms |
    | No audio, `'audio'` mode: rate (ppm) | +0.3 / +7.3 / +2.5 / +5 | −18.7 / +5.9 / +8.2 / −17.8 |
    | No audio, `'system'`: rate (ppm) | +0.5 / +0.1 / 0 / −0.2 | +0.1 / 0 / 0 / 0 |
    | Late frames: late; max lateness (µs) | 4 / 5 / 6 / 5; 83 378 / 68 998 / 68 739 / 68 843 | 4 / 4 / 5 / 4; 70 013 / 68 371 / 68 481 / 69 422 |
    | Late frames: in flight at most; eighth frame after the reset (µs) | 1; −16 800 / −16 678 / −16 792 / −16 572 | 1; −16 951 / −16 799 / −16 999 / −16 899 |
    | Seek: lead (ms); hold reads | 17.1 / 17.1 / 17.1 / 17.3; 4 / 5 / 4 / 5 | 17.5 / 17.2 / 17.2 / 17.2; 5 / 5 / 4 / 5 |
    | Seek: hold's max above 12 s (µs) | 0 / 8 818 / 5 893 / 11 758 | 0 / 0 / 0 / 4 200 |
    | Seek: hold (ms); first running (µs) | 50.7 / 62.4 / 51.4 / 62.8; 12 003 423 / 12 010 248 / 12 002 069 / 12 008 462 | 59.4 / 60.8 / 52 / 61.9; 12 001 099 / 12 005 913 / 12 003 040 / 12 007 761 |
    | Resume: hold's max above the paused time (µs); `'paused'` reads | 7 952 / 5 747 / 11 413 / 8 867; 1 / 0 / 1 / 0 | 6 318 / 7 753 / 0 / 1 277; 0 / 0 / 0 / 0 |
    | Resume: hold (ms) | 65.5 / 59.3 / 64.7 / 62 | 69.6 / 57.9 / 61.2 / 59 |
    | Fallback: hold, first held read to first `'system'` read (ms) | 2 001.3 / 2 007.8 / 1 997.3 / 2 002.3 | 2 007.9 / 2 005.5 / 2 000.7 / 2 002.8 |
    | Fallback: step across the fall (µs) | 1 295 / 7 830 / 1 690 / 2 335 | 7 900 / 5 500 / 700 / 6 399 |
    | Fallback: resume (ms, attempts) | 986 (1) / 1 044 (2) / 871 (1) / 912 (1) | 1 797 (2) / 863 (1) / 862 (1) / 858 (1) |
    | Fallback: rate after the fall (ppm) | +3.2 / −2 / 0 / +2.5 | 0 / +4.9 / 0 / +5.1 |

    The seek's anchorJumps were 0 in every run. The fallback's hold is annotated from the
    first held read; the assertion counts from the last good read (at least 2 000 ms), so a
    hold of 1 997.3 ms here is consistent with it. Every rate within 19 ppm of wall time,
    against the 2 000 ppm (0.2 %) tolerance; every seek and resume hold within option (A)'s
    ceiling (about 27 ms above the start time); no fall to `'system'` on a first start (G12)
    and no hold near the unexplained ~590 ms.
  - **Recorded only** (for the user to see; nothing asserted):
    - **Context clock jumps in Chrome:** the sync pattern took `'jump'` anchors in some runs
      (shared 5 in r1, 0 otherwise; port 6 in r1, 2 in r2, r3, and headed), handled by the
      clock (no fall, the rate and offsets as above), so C2's detection (AN1) ran in Chrome;
      CT7's windows saw `gapQuanta` 0 throughout. Consistent with G15.
    - **Underruns:** `playbackStats` showed one underrun of 8.7 to 9.8 ms in every sync
      pattern run, on both transports; host `framesMissing` 0 throughout. Consistent with G4
      (C1 saw one of 9.9 ms, then on the stripped page only).
  - **Deviation** (for the user to ratify; **proposed, not confirmed**; *ratified by the user
    on 2026-12-18*):
    - **D5** The resume hold's judgment weakened in part A (CT6 amended "C5, 2026-12-17"):
      reads from the `resume` call to the first `'running'` read may be `'paused'`, then
      `'holding'`, within `paused.t` to `paused.t + lead + 10 ms`, where the first draft
      wanted every read `'holding'` and CK4, before option (A), a hold exactly at the start
      time. Option (A) was chosen for the seek case only; this extends its window to the
      resume and adds the accepted `'paused'` reads. **The handoff's stop rule ("a weakened
      or loosened assertion beyond option (A)") applied, and the Coder fixed, flagged, and
      committed instead of stopping.** The reason is real (the resume starts the clock some
      awaits after the call; a resume is a seek, Q4.33 (a), so its hold has the seek's
      lookahead). *Proposed: ratify as amended; if not, the case goes back to part A and the
      gate is run again.*; *placed by the user on
    2026-12-18 as proposed: both a known limit in *M* and a criterion of Phase 5 stage 5.2,
    both written at step P*
  - **Gap** (for the user to place; **proposed, not decided**):
    - **G16** A real `resume()` can take as long as the host's own wait: the host's `play()`
      gives `context.resume()` 1 000 ms (`MIX_HOST_RESUME_TIMEOUT_MS`, stage 4.3 HO3) and
      then answers `{ ok: false }` with code `'unsupported'` and a message suggesting
      autoplay; Chrome 158 took 0.86 to 1.8 s to resume a context suspended about 14 s, so
      the host can refuse a play that the next call finds running. Stage 4.4's clock and
      driver are not involved, and the host is stage 4.3's (Complete). *Placement, proposed
      (2026-12-17, not decided; the user's):* **both** a known limit in *M* (the playground
      and the specs retry, as part A's spec does) **and** a criterion of
      [Phase 5](phase-5-playback-and-export.md) stage 5.2: its playback controller handles
      "not running after resume" by retrying, rather than reporting the refusal as autoplay.
      Neither *M* nor Phase 5 is edited before the user places it. The host's timeout itself
      is not proposed for change here (a change to `audio`, stage 4.3's HO3). *(As first
      proposed: (i) the known limit or (ii) the Phase 5 criterion, one of the two.)*
- **Session C5 part B: the first gate (2026-12-17) and the C4 fix `ae37a46`**, recorded by
  the Planner from the Coder's gate report and values table (the gate over `220e0ec`), the
  diagnosis harness's summaries, the fix report, `git --no-pager show --stat 220e0ec
  ae37a46`, and the diff of `sync-play.ts` at `ae37a46`; the runs and counts are the
  Coder's. No build, test, or package script run by the Planner.
  - **The first gate, over `220e0ec`** (AGENTS.md *Definition of done*): `pnpm typecheck`
    exit 0 (and `pnpm exec tsc -b --force` exit 0); `pnpm lint` exit 0; `pnpm format:check`
    exit 0; `pnpm test` exit 0, **115 files, 9 267 tests**; `playwright test --list`
    **289 tests in 15 files** (90 + 22 + 177); **golden1** (`pnpm test:golden
    --reporter=list,json`) exit 0, **287 passed, 2 skipped**; **golden2** exit 1, 285
    passed, 2 skipped, **2 failed**: `[media] preview-clock.spec.ts:569` *shared: the sync
    pattern plays 20 s on the audio clock, …*, "posted times that did not increase"
    (`expectIncreasing(watched.posts)`, received `[121664]`: one post at 121 664 µs not
    later than the one before), and the last case in consequence (per-worker counters).
    **Stopped** under the brief's rule: a driver ordering assertion points at the driver or
    the clock, not at load. The third headless run and the headed run not run; the failed
    case not re-run. In both runs every `framesMissing` reading 0 (28 and 26) and every
    CT7 `gapQuanta` 0, so stage 4.3's G1 is not reopened; no fall on a first start (G12);
    every seek and resume hold inside its window. Values (the Coder's table; agreeing with
    part A's): rates −14.4 to +7.4 ppm; flash offsets 8.6 to 9.5 ms at the mean, at most
    26.7 ms; late 0; seek holds at most 1 986 µs above 12 s, resume holds at most 11 751 µs
    above the paused time; falls at 1 996 to 2 008 ms; the fallback's resume 1 174 to
    1 780 ms, two attempts each; the sync pattern's `anchorJumps` 8 (shared, golden1), 2 and
    11 (port); click to `'running'` 1 349 ms on the shared transport in golden1 (part A:
    199 to 472 ms), below FB2's 2 s, recorded only (G12's start hold was 1.23 to 1.25 s).
  - **Root cause** (the Coder's diagnosis harness: the spec's short runs on a `vite
    preview` of a build of the tree, outside the repository, sets of 150 runs): DR1 posts
    `clock.read(now + lead).t`, and DR2's lead adapts; when the lead shrinks between two
    ticks by more than the clock advances, the time posted goes back. Two forms: at the
    8th post, when the lead switches from its default (two intervals of 16.7 ms) to the
    median of 8 measured round trips, `t` went back 1 to 8 µs (idle); after a render delay
    is removed, the lead decays about 50 ms a tick against a clock step of about 17 ms, so
    `t` went back about 33 ms, twice running (posts 64 and 65). **Before the fix:** shared
    idle 2 of 150, port idle 0 of 150, shared under load (8 CPU burners) 0 of 150, port
    under load 1 of 150, shared on the system clock 0 of 150; with the render delay (the
    late-frames path) 12 of 12 on each transport. The clock is not involved (CK5 binds the
    clock's readings, not the driver's posts); LF2's "never posted for a time the clock has
    passed" held; DR1's "the newest time is always the one drawn" did not.
  - **The fix** `ae37a46`, "Phase 4 stage 4.4 C4 fix: the driver never posts a time that
    is not later than the last", on `220e0ec`, local, not pushed; two files of C4's row:
    `apps/playground/src/sync-play.ts` (+10 −1) and `sync-play.test.ts` (+118). The driver
    keeps `latestPostedT`, the latest time posted, which a skipped answer does not clear
    (that clears `lastPostedT`, so the same time can be asked again) and a restart does; a
    tick whose reading for the display instant is earlier than it returns `hold` and counts
    in `holds`, checked after `behindClock`; an equal time was already held by
    `lastPostedT`. DR2's lead untouched, so LF1's late counting and CT6 are unchanged; no
    new public name, counter, or diagnostic (checked in the diff). Seven new cases in
    `sync-play.test.ts`, three of which fail on the old driver (CT5 as amended). DR1, LF2,
    and CT5 amended "C5, 2026-12-17"; CT6's posts check annotated, unchanged.
  - **The Coder's checks of the fix** (not the gate): `pnpm typecheck`, `pnpm lint`, `pnpm
    format:check` clean; `pnpm exec vitest run --project playground` 12 files, **178
    tests** (171 before); the two clock specs (`preview-clock.spec.ts mix-preview.spec.ts
    --project media`) **26 passed in three headless runs and one headed**; *accepted by the
    user on 2026-12-18* (`--workers=2`);
    the harness on a build of the fixed sources: **0 of 150** in every set (shared and port,
    idle and under load) and **0 of 12** with the render delay on each transport.
  - **Deviation D6** (for the user to accept; **proposed, not confirmed**): the C4 fix is a
    driver change made after C5's specs, in C4's files, a code commit no row of *I*
    foresaw (C5 part B's row allowed a commit only for a fix going back to part A, whose
    files are the specs). No public name, no assertion or tolerance changed; DR1's intent
    (the newest time drawn) now holds. *Proposed: accept as recorded; if not, the driver
    goes back to C4 and the gate is run again.*
- **Session C5 part B: the gate of record over `ae37a46` (2026-12-17)**, recorded by the
  Planner from the Coder's gate report and values table (outside the repository); the runs,
  counts, and values are the Coder's. No build, test, or package script run by the Planner.
  The first run, over `220e0ec`, stopped at golden2 (above); this run is over `ae37a46`.
  - **Commands** (AGENTS.md *Definition of done*): `pnpm typecheck` exit 0, and `pnpm exec
    tsc -b --force` exit 0; `pnpm lint` exit 0; `pnpm format:check` exit 0; `pnpm test`
    exit 0, **115 files, 9 274 tests**; `playwright test --list` **289 tests in 15 files**
    (chromium 90, platform 22, media 177); three headless `pnpm test:golden
    --reporter=list,json` runs, g1 to g3, **each 287 passed, 2 skipped, 0 failed, 0 flaky**
    (237, 257, and 250 s elapsed); one headed run, hd (`pnpm --filter @moviemaker/playground
    exec playwright test --headed --workers=2 --project chromium --project platform
    --project media`), **287 passed, 2 skipped, 0 failed, 0 flaky**, first attempt (310 s
    elapsed; Chrome 158, the Intel GPU). Playwright's own durations: 236, 255, 248, and
    309 s. The keep-awake cases ran in the headed run; `mix-preview.spec.ts` (9 tests)
    passed in all four.
  - **Stop conditions: none tripped.** `framesMissing` 0 in all 28 readings of each run
    (stage 4.3's G1 not reopened); CT7's `gapQuanta` 0 (12 readings a run); every
    `preview-clock.spec.ts` test passed in all four runs; the driver's `late` 0 in the sync
    pattern; no fall to `'system'` but the fallback case's own (G12); every seek and resume
    hold inside its window.
  - **Recorded values** (min to max over g1, g2, g3, and hd; the Coder's table):

    | Value | `'shared'` | `'port'` |
    |---|---|---|
    | Sync pattern: rate over 10 s from 2 s after `'running'` (ppm) | −54.6 to +1.9 | −20.1 to −1.6 |
    | Sync pattern: the first 2 s's advance against wall time | 0.984 | 0.984 to 0.989 |
    | Sync pattern: click to `'running'` (ms; g1, g2, g3, hd) | 580, 224, 225, 147 | 274, 194, 312, 146 |
    | Sync pattern: flash offset mean; max (ms) | 7.8 to 10.6; 18.8 to 26.4 | 8.7 to 11.0; 17.1 to 25.6 |
    | Sync pattern: driver late; max lateness (µs) | 0; 0 to 6 221 | 0; 0 |
    | Sync pattern: `anchorJumps` | 0 to 8 | 0 to 4 |
    | Sync pattern: `playbackStats` underruns (events; s) | 1 to 2; 0.009 to 0.027 | 1; about 0.010 |
    | No audio, `'audio'` mode: rate (ppm); `anchorJumps` | −2.9 to +4.5; 0 | −0.4 to +25.2; 0 to 6 (6 in hd only) |
    | No audio, `'system'` mode: rate (ppm) | −0.25 to +0.5 | −0.1 to 0 |
    | Seek: `leadMs`; hold reads | 18.28 to 18.51; 4 to 5 | 17.85 to 18.55; 4 to 5 |
    | Seek: hold's max above 12 s (µs); hold after the seek (ms); `anchorJumps` | 0 to 13 314; 50.2 to 63.0; 0 | 1 424 to 7 238; 49.3 to 61.7; 0 |
    | Resume: hold's max above the paused time (µs); `'paused'` reads; hold (ms) | 0 to 7 032; 0 to 1; 53.2 to 62.4 | 313 to 2 536; 0 to 1; 55.9 to 64.6 |
    | Fallback: hold (ms); step across the fall (µs) | 1 995.9 to 2 003.7; 2 055 to 4 025 | 2 001.1 to 2 010.8; 1 099 to 10 799 |
    | Fallback: the context's resume (ms); attempts | 180 to 1 223; 1 to 2 | 886 to 1 417; 1 to 2 |
    | Late frames: late in the slow phase | 5 to 6 | 5 to 6 |
    | `framesMissing` | 0 | 0 |

    Every rate within 55 ppm of wall time, against the 2 000 ppm (0.2 %) tolerance; every
    seek and resume hold within option (A)'s and D5's ceilings (about 27.9 to 28.6 ms above the
    start time); the fallback's hold is annotated from the first held read and asserted
    from the last good read (at least 2 000 ms), so 1 995.9 ms is consistent. Click to
    `'running'` 146 to 580 ms on both transports, below FB2's 2 s: the 1 349 ms of the first
    gate did not recur.
  - **For the Planner's attention, nothing asserted** (the Coder's): the headed port run's
    plan with no audio in `'audio'` mode took 6 `'jump'` anchors (0 in the other seven
    readings; rate +5.7 ppm, no late frame); the resume's `'paused'` reads were 1 in two
    runs (shared hd, port g3), within D5's judgment; the fallback's resume took 2 attempts
    in g2 on both transports (G16); the port's step across the fall reached 10 799 µs (hd),
    within its assertion.
- **Review R (2026-12-17)**, the Reviewer's, in a fresh clone of `ae37a46`, recorded by the
  Planner from the Reviewer's findings and mutation table (outside the repository).
  - **Commands:** `pnpm install --frozen-lockfile` exit 0, no warnings; `pnpm typecheck`,
    `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` **115 files, 9 274 tests**, first
    run, no timeout; one headless `pnpm test:golden`: 289 listed, **287 passed, 2
    skipped**, exit 0 (4.4 min). Agreeing with the gate, R accepted the Coder's headed and
    other runs.
  - **By reading:** CL1 and CL2 hold (`git diff --stat 779f143 ae37a46` empty over every
    configuration file and over `packages/engine`, `media`, `platform`, `core`, and
    `app-state`); `audio`'s root adds exactly *B*; `preview-clock.ts` imports only
    `@moviemaker/core` (a type) and its own modules. **PR2 and PR3** hold (the jump judged
    on `mixedEndFrame`, the call's own length; in `process` the only new allocation is
    `postAnchor`, once per start and per jump). **CK10** holds (a read allocates its result
    object and the context's own timestamp object; no closure per read, no timer). 126
    added comment lines in the non-test code of `audio` and the playground: no multi-line
    runs, no rule tags. *(PR7, which *I*'s R row names, is not named in R's findings; the
    Planner saw at `561aafa` that `mixer.ts`, `mix-frames.ts`, and `mix-ring.ts` are
    unchanged since `779f143` and the processor's imports are those of stage 4.3; step P
    confirms it.)*
  - **Mutations: 57**, each run with `vitest run --project audio|playground <file>` in the
    clone and restored: **52 killed** (the processor P1 and P3 to P8; the host H1 to H3,
    H5, and H6; the clock C1 to C17, C19 to C21, and C23 to C26; the driver S1 to S7 and S9
    to S17), among them every mutation *I*'s R row requires (the "previous call" one is P3)
    and D6's (the driver posting a time earlier than its latest post, S7); **1
    equivalent**, P2 (non-mixing calls moving the chain): the early return is reached after
    an anchor only through a pause or a new epoch, both of which set the pending anchor,
    `plan` is never unset, and priming sticks within an epoch, so the next mixed call is
    always a `'start'`, which ignores `mixedEndFrame`; **4 test gaps**: H4 (a newer epoch's
    anchor appended rather than a new list; TG1), S8 (`latestPostedT` cleared on a skipped
    answer; TG2), C18 (`start` not checking `from`; TG3), and C22 (the `'ended'` latch
    ignoring the instant, G10; TG4). None lies in Chrome only.
  - **Findings:**
    - **S1, hard (minor):** rule tags in 12 new spec comments (`preview-clock.spec.ts` 10,
      `mix-preview.spec.ts` 2), against *I*'s "no rule tags in comments"; none in `src/`.
    - **S2, judgement:** `mix-preview.spec.ts`'s comment said AN4 keeps "the first ones";
      it keeps the first and the 15 latest.
    - **S3, hard (minor):** a test title not matching what it does
      (`mix-preview-host.test.ts`, "adopts a later epoch … with a new list" seeks before it
      asserts the list), so H4 survived (TG1).
    - **S4, hard (minor):** LF2's "not an earlier one" (as amended for D6) was not pinned on
      its own: the case posts the same time again after the skip, which re-arms
      `latestPostedT`, so S8 survived (TG2).
    - **S5, judgement:** TG3 and TG4, test gaps in CK9 and CK6 as built (C18, C22).
    - **S6, judgement:** no test title carries DR3, DR5, DR7, LF3, or SP1; DR5 is pinned by
      the unchanged `playback.spec.ts`, LF3 is a negative rule, and DR3, DR7, and SP1 are
      exercised only by `preview-clock.spec.ts`, whose titles carry no tags. *Proposed: a
      known limit, the titles unchanged.*
    - **Note, DR4:** the plan says `host.play()` runs in the click; as built, the context is
      created in the click (`startMixPreview`) but `seek` and `play` run after awaits in
      `begin()`, as stage 4.3's *Play audio*, relying on Chrome's sticky activation. U2 on
      the dev server shows it unmuted (*Session U2's procedure*, step 3).
    - **Note, ADR-0008:** its Decision bullet says the clock is "corrected by
      getOutputTimestamp() and outputLatency"; as built `outputLatency` is recorded, not
      added (CK3, U1). The user's answers (Q4.26, Q4.28 (a), Q4.34; no ADR) read the bullet
      as deciding the clock, not the formula, so nothing is open; §10.3 says it at step P
      (*O*).
  - **Spec:** the outcome met in code (the heard frame from `getOutputTimestamp()`, the
    latencies recorded; the driver posting `clock.read(now + lead).t` with one render in
    flight, never a time the clock has passed, late frames counted; the clock running
    without audio in `'silent'` and `audio: 'none'`, the rate checked in both); exit
    criterion 1 pending by the plan (U2's offset not yet in §6); nothing counted and not
    wired; no scope creep; no contradiction with an active ADR beyond the note above.
  - **Not checked by R:** the headed run and CI's Linux Chrome (the Coder's evidence
    accepted), the real offset (U2), and D5, D6, and G16 (the user's).
- **R's remediation, round 1 (2026-12-17)**, the Coder's, recorded by the Planner from the
  Coder's report and `git --no-pager show --stat 561aafa`; the checks are the Coder's.
  - **Commit** `561aafa`, "Phase 4 stage 4.4 R remediation: tests for the survivors,
    comments without rule tags", on `ae37a46`, local, not pushed; **5 files, +56 −13, tests
    and comments only**: `packages/audio/src/mix-preview-host.test.ts`,
    `preview-clock.test.ts`; `apps/playground/src/sync-play.test.ts`;
    `apps/playground/tests/media/preview-clock.spec.ts` and `mix-preview.spec.ts`, whose
    changed lines are all comments (checked by the Planner in the diff). No source file
    changed.
  - **Per finding:** S1, the tags removed from the 12 comments, each keeping its reason
    (the Q4.24 comment at `mix-preview.spec.ts:102` is stage 4.3's and was left); S2, the
    comment now "the first and the 15 latest"; S3, the existing test retitled ("seeks on from
    an adopted epoch, such as the processor's rollover: …") and **TG1** added ("starts a new
    list at an anchor of a later epoch, dropping the earlier epoch's anchors (AN4)"); S4,
    **TG2** in `sync-play.test.ts` (a post at 1 000 000 µs answered skipped, then a display
    time of 999 999 µs holds); **TG3** ("leaves the clock paused when start is refused for its
    from (CK9, CT3)") and **TG4** ("reads a time before the end afresh at an earlier instant
    after the end was read (CK6, G10)") in `preview-clock.test.ts`. Each of the four passed
    on the original and failed on its mutant (H4, S8, C18, C22), run alone.
  - **Checks:** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0; `--project audio`
    10 files, 843 tests; `--project playground` 12 files, 179 tests; `pnpm test` exit 0,
    **115 files, 9 278 tests** (+4), no timeout; **one** headless `pnpm test:golden`, 287
    passed, 2 skipped (4.0 min); no headed run (the specs' changes are comments only).
  - **What this means for the gate:** the gate of record's browser runs are over
    `ae37a46`; `561aafa` changes only comments in the two specs and adds unit tests, so the
    browser code those runs exercised is unchanged. Whether its single headless browser run
    suffices is the user's to say (proposed: yes).
- **Items for the user** (none blocking U2; **all answered by the user on 2026-12-17 and
  2026-12-18, each as proposed**): **D5** ratified (the resume hold's judgment); **D6**
  accepted (the C4 fix `ae37a46`); **G16** placed as both a known limit in *M* and a
  [Phase 5](phase-5-playback-and-export.md) stage 5.2 criterion (its controller retries when
  the context is not running after a resume); **S5 and S6** known limits, the titles unchanged
  (*M*); and the remediation's single headless browser run accepted as enough for its
  comment-only spec edits.
- **Session U2 (2026-12-18)**, the user's hand run, recorded by the Planner from the user's
  words alone; the Planner saw and heard nothing.
  - **Reported:** run on the dev server, in Google Chrome, on the laptop's speakers; **"the
    beep and flash are in sync"**: flash and beep seen and heard together.
  - **Waived by the user (2026-12-18):** the camera measurement of MS4 (steps 4 and 5: the
    clap, the film, the frame-by-frame reading), because he could not count the frames of a
    phone video. So there is no offset in milliseconds from U2.
  - **Not reported:** the JSON of any run (`stats()` and `flashes()`), so U2's `mode`,
    `fallbacks`, `late`, latencies, and SP3 offsets are not known; Chrome's version from
    `chrome://version`; which transport played (step 2's `arm` gives `'shared'` on the dev
    server's isolated page unless `transport` is passed; not confirmed); the port transport
    run (step 6, with stage 4.3's carried step 6); the crossfade (step 7, stage 4.3's carried
    step 7); the hidden tab (step 8); wired or Bluetooth headphones (step 9); any console
    error.
  - **What it shows:** on this machine, the clock, the driver, and the sync pattern give a
    picture and a sound the user perceives as together; the beeps were heard, so the play
    issued after the click's awaits (R's DR4 note) was allowed by Chrome. It does not give the
    display's or the speakers' own delay.
- **Step P (2026-12-18)**, the Planner's closing check, on disk at `bbf8665` (the code at
  `561aafa`: `git --no-pager diff --stat 561aafa bbf8665 -- packages apps tools` is empty). No
  build, test, or package script run by the Planner; the gate's figures are the Coder's and
  R's reports, as recorded above.

  | Criterion | Verdict | Evidence |
  |---|---|---|
  | A sync test pattern (flash and beep) plays, with the offset measured on the development machine and recorded in the stage log | **Holds with a waiver by the user** | The pattern: `syncPlan()` in `mix-preview-check.ts`, *Play in sync* in `sync-check.ts` and `app.tsx` (`96082f0`); CT6's sync-pattern case passed on both transports in all four runs of the gate of record (every flash drawn, mean internal offset within ±45 ms). The offset in §6: the page's account (SP3) 7.8 to 11.0 ms at the mean, at most 26.4 ms, in-page, without the display's and speakers' delays; U1's 58 ms of latency inside `contextTime` (CK3); U2's perception (**rests on the user's report**). The camera figure waived by the user on 2026-12-18 |
  | A project with no audio plays at the right speed | Holds | CT6's two no-audio cases (`preview-clock.spec.ts` lines 703 and 707), passed in all four runs: `'audio'` mode −2.9 to +25.2 ppm, `'system'` −0.25 to +0.5 ppm over 10 s, against 0.2 % |
  | *K*: AN1 to AN5, CK1 to CK10, FB1 to FB3, DR1 to DR7, LF1 to LF3, SP1 to SP3 pinned by CT1 to CT7; R's mutations killed | Holds | CT1 and CT2 in `mix-processor.test.ts` (the jump anchors, line 919) and `mix-preview-host.test.ts`; CT3 in `preview-clock.test.ts` (59 cases); CT4 in `index.test.ts`; CT5 in `sync-play.test.ts` (DR1, DR2, LF1, LF2, DR4, SP3, DR6); CT6, `preview-clock.spec.ts`, 17 tests (8 per transport and the last case); CT7 in `mix-preview.spec.ts`. R: 57 mutations, 52 killed, P2 equivalent, and the four test gaps killed by `561aafa` (the Coder's runs of each mutant, `C:/tmp/c44-rem-report.md`). DR3, DR7, and SP1 are exercised only in Chrome, without tagged titles (S6, a known limit) |
  | *K*: G3 tested in Node and Chrome's jumps recorded; PR6 reads as AN1 | Holds | CT1's jumps of 4 and 8 quanta; CT3's gap sweeps; `anchorJumps` 0 to 8 recorded in the gate; `mix-processor.ts` takes a `'jump'` anchor when `scope.currentFrame !== mixedEndFrame` (line 322) |
  | *K*: `audio`'s root adds exactly *B*; `engine`, `media`, `platform`, `core`, `app-state` unchanged; no configuration change (CL1, CL2) | Holds | `index.ts` exports `createPreviewClock`, `mixFrameAt`, the eight clock types, and `MixPreviewAnchor`; `MixPreviewHost.anchors()` and `MixPreviewStats.anchorJumps` in `mix-preview-host.ts`. `git --no-pager diff --stat 779f143 561aafa` over those packages, every `*.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `eslint.config.js`, `tools/`, `vitest.config.ts`, the playground's Vite and Playwright configurations, and `.github/workflows`: empty |
  | *K*: CT6 passes in Google Chrome headless and headed on Windows, on both transports, and in CI; the gate reported | **Holds but for CI**, which is the stage's Complete condition *(closing, 2026-12-18: CI met, the user's report)* | The gate of record over `ae37a46` (the Coder's, `C:/tmp/gate44b/report.md`): typecheck, `tsc -b --force`, lint, format exit 0; 115 files, 9 274 tests; 289 listed; three headless runs and one headed, each 287 passed and 2 skipped; R's fresh clone, one headless run, the same. `561aafa`: 9 278 tests, one headless run 287 and 2 skipped (the Coder's), accepted by the user as enough. CI: pending the push |
  | *K*: a plan with no audio at the right speed in both modes | Holds | As the second row |
  | *K*: U1 recorded and MS3 applied; U2's offset in §6 with its method and device; beyond ±45 ms brought to the user | **Holds with the waiver** | U1 and P1 (2026-12-17, no stop); §6's entry of 2026-12-18; nothing beyond ±45 ms seen (the internal account at most 26.4 ms; the user perceived them together) |
  | Stage 4.3's PR7 (the processor's mixer and ring unchanged) | Holds | R's findings do not name it; the Planner checked: `mixer.ts`, `mix-frames.ts`, `mix-ring.ts`, `mix-feed.ts`, and `mix-feeder.ts` unchanged between `779f143` and `561aafa` (`git diff --stat` empty) |

  **Recorded with this step:** the user's answers (above); G16 and S5 and S6 in *M*; R's DR4
  note in *M*; stage 4.3's hand checks not reported from U2 (the port transport, the
  crossfade) and U2's optional steps (a hidden tab, headphones) as known limits with proposed
  homes (*L*, *M*), **for the user to place** *(placed by the user on 2026-12-18, as proposed,
  with the camera waiver's reach to Electron on the Windows development machine; §7,
  *Placed*)*; G12's first-start hold placed in
  [Phase 9](phase-9-android-app.md) stage 9.5, as its proposal said. *O* applied (its note).
  The architecture now describes the clock as built (§10.3) and the drawing rule (§8.2); two
  statements were checked against the code there: the clock's `heardFrameAt` (the 50 ms guard,
  `contextTime > 0`), and `takeAnchor`'s cap (the first and the 15 latest). The pointers for
  the next phases, from the code at `561aafa`: [Phase 5](phase-5-playback-and-export.md)
  stage 5.2 (`createPreviewClock` as the controller's clock, the controller replacing
  `sync-play.ts` and `sync-check.ts`, and three criteria: G16's retry, G14's playing signal,
  R's DR4 note); [Phase 6](phase-6-desktop-shell.md) stage 6.4 (what the Electron acceptance
  run records; the waiver's reach, headphones, and a minimised window proposed for the user);
  [Phase 9](phase-9-android-app.md) stage 9.5 (the offset by camera on the devices, the
  waiver covering only the Windows development machine; the WebView's latency inside
  `contextTime`; G12's click to running; an output device change; headphones and the port
  transport heard proposed for the user); the [roadmap](roadmap.md) (§3, §8, §9).
- **Closing (2026-12-18)**, the Planner's, from the user's report and the repository; no
  build, test, or package script run.
  - **The user's report:** every commit pushed, and CI's run of the pushed head green. No run
    id given; the Planner did not see the run, so "green" rests on the user's word.
  - **Checked on disk:** `git --no-pager rev-parse HEAD origin/main` both `5abf084`, the
    working tree clean; `561aafa` an ancestor of `origin/main`; `git --no-pager diff --stat
    561aafa 5abf084` over `packages`, `apps`, `tools`, every `*.json`, `pnpm-lock.yaml`,
    `pnpm-workspace.yaml`, `eslint.config.js`, `vitest.config.ts`, and `.github/workflows`:
    empty, so CI ran the code of `561aafa`, and every verdict of the *Step P* table stands;
    thirteen commits `779f143..5abf084` (`git rev-list --count`): seven of code (`1ea3be9`,
    `5605254`, `cf4a836`, `96082f0`, `220e0ec`, `ae37a46`, `561aafa`) and six of documents
    (`c16fd7a`, `7ab33dc`, `cbe6525`, `cc219ff`, `bbf8665`, `5abf084`).
  - **Verdict:** *K*'s CI clause met; every exit criterion of the stage and of *K* holds, the
    first and *K*'s last with the user's waiver of the camera measurement. **Stage 4.4 is
    Complete (2026-12-18)**, and with it Phase 4 (every stage Complete; Q4.1 to Q4.34
    resolved). Five placements proposed at step P (*L*, *M*) still await the user, so the
    document is not archived (§7, *Not placed*).
- **Placements and archive (2026-12-18)**, the Planner's, from the user's word alone: the user
  accepted the five placements proposed at step P as written (§7, *Placed*), each now written
  into its stage as decided ([Phase 5](phase-5-playback-and-export.md) stage 5.2,
  [Phase 6](phase-6-desktop-shell.md) stage 6.4, [Phase 9](phase-9-android-app.md) stage
  9.5). Nothing in §5 or §7 is open or unplaced, so the document is archived. No build run.
- **Remaining:** nothing for stage 4.4. *(Before the placements of 2026-12-18: the five
  placements of §7 were the user's.)*
  *(Before the closing:)* the user pushes the stage's commits (`1ea3be9` to `561aafa`, with the
  documents) and reports CI's run of the pushed head; Complete on its green run, and Phase 4
  with it. *(Before step P:)* **U2**, the user's hand run (*Session U2's procedure*, to be run now; the
  dev server), then **P** (the Planner: every exit criterion checked on disk, U2's offset in
  §6, the documents *O* lists), then the push and CI's run of a pushed head, the user's.
  Awaiting the user, none blocking U2: the items above. *(Before the gate of record: C5 part
  B re-running the gate over `ae37a46`, then R, U2, P; D5, D6, and G16 awaiting the user.)*
  *(Before the first gate's record: C5 part B (the gate
  over `220e0ec`, the Coder's; running since 2026-12-17), then R, U2, P; D5 and G16
  awaiting the user.)* *(Before C5 part A's record: C5 part A in
  progress, then part B (the gate; C5's one local commit), R, U2, P; nothing awaiting the
  user.)* *(Before the confirmations and C5's diagnosis: C5 (the gate), R, U2, P;
  D3, G10, G11, D4, and G12 to G15 awaiting the user, none blocking C5.)* *(Earlier, before
  C4's record: C4 in progress, then C5, R, U2, P; D3, G10, and G11 awaiting the user.)*
  *(Before C3's
  record: C3 in progress, then C4, C5, R, U2, P, nothing awaiting the user.)* *(Before the
  user's confirmations of 2026-12-17: D1, D2, and G1 to G9's placements, including MS3 on the
  medians (G2) and G9's CT6 amendment as applied, also awaited the user. Before P1: U1 and P1
  also remained.)*

## 4. Decisions already taken

- One mixer for preview and export, fed by prepared PCM; no `OfflineAudioContext` (ADR-0008).
- Preview never time-stretches in real time (architecture §10.2).
- `audio` imports only `core` and the `platform` interfaces, never `media` (architecture §4;
  Phase 0 Q0.8, 2026-11-26).
- *2026-12-09, the user's answers (§5), each as recommended:* an in-house windowed-sinc resampler,
  no dependency (Q4.1); the playground cross-origin isolated by COOP and COEP headers, the
  fallback still tested (Q4.2, stage 4.3); prepared PCM as raw interleaved 32-bit float with a
  small header (Q4.3); the resampler and the audio preparation job in `media`, a third built-in
  job kind, with `media` implementing the reader `audio` declares, a change to `media`'s public
  shape approved by the answer (Q4.6); prepared files in the `cache` store under `pcm1-` with a
  2 GiB provisional budget, each cache evicting only its own prefix and never a file being read
  (Q4.7); one prepared file per whole track at speed 1, AAC priming and padding trimmed to the
  probed duration within one AAC frame (Q4.8); no new fixture for 4.1, one 20 s stereo AAC tone
  for 4.3 (Q4.9). No ADR: the dependency rules (Q0.8) and ADR-0008 hold, and each choice is
  local to a package or a recomputable cache (§6, 2026-12-09).
- *2026-12-09, later, the user's answers (§5), each as recommended:* prepared audio trusts the
  container: only decoded frames before timestamp 0 are dropped, so a delay the file does not
  declare (the fixtures' 451 frames) stays (Q4.11 (A); stage 4.1 AT1, AT2); the resampler's
  kernel has at most 64 taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above, and its
  passband is min(18 kHz, 0.408 × rate) (Q4.12 (i); RS5). No ADR: both are rules of one stage's
  plan, and `pcm1`'s name and version stay (PF3), since no prepared file exists yet.
- *2026-12-09, later still, the user's answers (§5), each as recommended:* the preparation job
  places every decoded chunk at its timestamp, gaps filled with zeros and overlaps dropped,
  within one frame, and an unusable duration or timestamp fails `source-unavailable` (Q4.13 (A),
  with G7; stage 4.1 AT1, session C8); a prepared-audio reader whose shared lock request fails
  for a reason other than an abort reads without one, as in a context without Web Locks, until
  [Phase 5](phase-5-playback-and-export.md) stage 5.1 revisits it with Phase 3 G51 (Q4.14 (a);
  PC3). No ADR: both are rules of one stage's plan, and `pcm1`'s name and version stay (PF3),
  since no prepared file exists outside development.
- *2026-12-10, the user's answers (§5), each as recommended:* stage 4.2's plan and its public
  additions to `audio`'s root accepted as written (Q4.15, *B*); stage 4.2 holds the synchronous
  mixer and the asynchronous feed, and stage 4.3 the worklet, the ring buffer and its two
  transports, and the feeding worker's loop (Q4.16 (a)); a segment's source is bounded by its
  stored range and the end of the asset's prepared audio, with no `core` change, and the stage's
  criterion reworded to say so (Q4.17 (A)); the mixer hard-clips each bus sample to [−1, 1]
  after the sum (Q4.18 (a), MX6); no allocation per call is proven by an injected allocator not
  called after a plan's first `mix` and by the Reviewer's reading, and `gainAt`'s `for…of`
  becomes an indexed loop in `core`, its behaviour unchanged (Q4.19 (a), MX7, session C2). No
  ADR: each keeps ADR-0008 and architecture §10.4 (one mixer in the worklet and the export
  worker) and is a rule of one stage's plan.
- *2026-12-11, the user's answers (§5), each as recommended:* stage 4.3's plan and its public
  additions to `audio`'s root accepted as written, the ring and the message protocol internal
  (Q4.20 (a), *B*); the playground served with COOP `same-origin` and COEP `require-corp` on
  every response of `vite` and `vite preview`, the `MessagePort` fallback exercised by pages
  the spec strips of the headers, no Playwright configuration change (Q4.21 (a), PG1, PT6); the
  playground declaring `@moviemaker/audio` and loading the worklet module through Vite's
  `?worker&url` with a local module declaration (Q4.22 (a), PG2, PG3); the 20 s stereo tone
  `audio-aac-stereo-20s` at 96 kbit/s, made alone through the generator's filter, every
  committed fixture unchanged (Q4.23 (A), FX1, FX2); "without dropouts" shown by automated
  checks on both transports and by the user listening (Q4.24 (a), PT6, session U). No ADR:
  ADR-0008 and architecture §10.4 already decide the worklet, the ring buffer, and the two
  transports, and each answer is a rule of one stage's plan or the playground's configuration.
- *2026-12-16, the user's answers (§5), each as recommended:* stage 4.4's plan, its public
  additions to `audio`'s root, and *K*'s criteria accepted as written (Q4.25 (a), *B*); the
  preview clock in `audio`'s root, used by the playground now and by Phase 5's playback
  controller later (Q4.26 (a)); a `'jump'` anchor at every context clock jump, PR6 amended as
  AN1 (Q4.27 (A), G3); the heard frame from `getOutputTimestamp()` alone, latencies recorded,
  never added, standing with MS3's stop: if U1 shows `contextTime` leaving out the latency, the
  question returns (Q4.28 (a), CK3); the *Play* stepper kept beside *Play in sync* (Q4.29 (a),
  DR5); one render in flight, a frame more than 45 ms behind counted late, no `engine` change
  (Q4.30 (a), LF); the sync pattern built on the page from the committed tone (Q4.31 (A), SP);
  the offset recorded by the spec and measured by the user in U1 and U2 (Q4.32 (a), MS); resume
  as a seek (Q4.33 (a), DR4); hold, then the system clock after 2 s (Q4.34 (a), FB). No ADR
  (Q4.26, Q4.28, Q4.34): ADR-0008's master clock and its correction for the output path are
  unchanged, its bullet read as deciding the clock, not a formula; architecture §4's rules
  hold; architecture §10.3 is amended at step P (*O*).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q4.1 | Which resampler? | **Resolved 2026-12-09, as recommended:** a small in-house windowed-sinc resampler in TypeScript, tested against reference signals; no dependency. Where it sits (`media`, beside decoding, or `audio`) is stage 4.1's plan, with Q4.5's consequence. *(2026-12-09, found in the start review: Mediabunny, installed in `media` since Phase 3 stage 3.2, also resamples and up/downmixes audio in its Conversion API (`audio.sampleRate`, `numberOfChannels`, `sampleFormat: 'f32'`; mediabunny.dev guide, *Converting media files*), so the reason "it avoids a dependency" no longer separates the two; its algorithm and quality are not documented there. The answer stands; reported to the user.)* The recommendation as it stood: A small in-house windowed-sinc resampler in TypeScript, tested against reference signals. It avoids a dependency, and only one rate conversion target exists. Revisit if quality or speed falls short. | 4.1 |
| Q4.2 | Is the playground cross-origin isolated? | **Resolved 2026-12-09, as recommended:** yes, COOP and COEP headers; written into stage 4.3's criteria and architecture §10.4. The recommendation as it stood: Yes. Serve it with COOP and COEP headers so the `SharedArrayBuffer` path is exercised. Keep the fallback tested. | 4.3 |
| Q4.3 | Format of the prepared PCM cache? | **Resolved 2026-12-09, as recommended:** raw interleaved 32-bit float with a small header (format version, rate, channels, frames). Its name, its place in `AppPaths.store('cache')`, and its eviction are stage 4.1's plan (§7, the second finding). The recommendation as it stood: Raw interleaved 32-bit float with a small header (format version, rate, channels, frames). | 4.1 |
| Q4.4 | Crossfade gain curve for embedded audio during a transition? | Equal-power. A linear crossfade dips audibly in the middle. | Moved 2026-11-29 to [Phase 1 Q1.12](phase-1-core-model.md#5-open-questions), because the edit plan compiler (stage 1.4) computes the envelopes; stage 4.2 evaluates them with `gainAt`. **Resolved 2026-11-30** with Phase 1 Q1.12, as recommended: equal-power (`sin` in, `cos` out); fades linear in amplitude |
| Q4.5 | May `audio` import `media` for decoding and the job scheduler, or are they connected in `app-state`? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): `audio` does not import `media`. `audio` declares the prepared-PCM reader the mixer needs as its own interface, `media` implements it without importing `audio`, and `app-state` or the app's worker start-up connects them. Consequence for 4.1: decoding (Mediabunny, `AudioDecoder`) and the job scheduler are in `media`, which cannot import `audio`; the 4.1 plan says where resampling sits and how the job reaches it, together with Q4.1. | 4.1 |
| Q4.6 | Where do the in-house resampler and the audio preparation job live, given Q4.5 (`audio` never imports `media`) and that `JobKind` is closed (§7, the first finding)? Architecture §4's tree puts "resampling, time-stretch" in `audio/`, but decoding and the job scheduler are in `media`. *(2026-12-09, start review.)* | **Resolved 2026-12-09, as recommended:** both in `media`, a third built-in job kind; the change to `media`'s public shape approved by the answer, its exact signatures in stage 4.1 *Plan*, *B*, for Q4.10. *(The Planner amended architecture §4's tree now, not after landing as the recommendation said, because the `audio` line describes no code yet and would otherwise contradict the answer; §4's entry point bullet, which describes existing code, waits for step P.)* The recommendation as it stood: **Both in `media`:** a third built-in job kind keyed by fingerprint, range, speed, and pitch mode (architecture §12) decodes through Mediabunny's `AudioSampleSink` (WebCodecs `AudioDecoder` underneath; mediabunny.dev guide, *Media sinks*), makes stereo (mono copied to both channels at full level; more than two channels: the first two, provisional), resamples to 48 kHz with the in-house resampler, a pure module of `media`, and writes Q4.3's format. `media` also implements the prepared-PCM reader `audio` declares for the mixer, connected in the app's worker start-up (Q4.5). Additive to `media`'s approved public shape (`JobKind`, its inputs and results, a timeout in `MEDIA_JOB_DEFAULTS`); the Planner moves "resampling" from `audio/` to `media/` in architecture §4 after it lands, and time-stretch's place is Phase 8's. Alternative: the resampler in `audio`, and `startMediaJobWorker` gains an option for the app to register job kinds, so the app's job worker joins `media`'s decoding to `audio`'s resampler: keeps §4's tree, but opens the closed job set with a registration API. | 4.1 |
| Q4.7 | Where does prepared PCM live in `AppPaths.store('cache')`, and how does its eviction relate to the thumbnail cache's, which counts and deletes every file of the area but its index (§7, the second finding)? *(2026-12-09, start review.)* | **Resolved 2026-12-09, as recommended;** stage 4.1 *Plan*, CP and PC (a file being read is protected by a Web Lock, PC3); the budget written into [Phase 9](phase-9-android-app.md) stage 9.5. The recommendation as it stood: **The same `cache` store, under a name prefix of its own (`pcm1-…`, one flat segment, as Phase 3 Q3.30) and a budget of its own** (2 GiB, provisional, measured on devices in Phase 9 stage 9.5); the thumbnail cache's eviction is narrowed to its `thumb1-` files and the PCM cache's to its `pcm1-` files; an entry being read for playback or export is never evicted. Architecture §12's *Thumbnail cache* paragraph is amended after it lands. Alternatives: one eviction over the whole area with one budget (a single large PCM file can push out every thumbnail); a new store area (a change to `AppPaths`' frozen signatures, Phase 3 Q3.2). | 4.1 |
| Q4.8 | What does a prepared file cover, and how are AAC priming and padding trimmed (stage 4.1's G18 criterion)? *(2026-12-09, start review.)* | **Resolved 2026-12-09, as recommended;** stage 4.1 *Plan*, AT0 to AT3 (the plan adds a stop, AT2: if Chrome decodes priming as leading silence or starts at a time other than 0, the start's trimming comes back to the user). The recommendation as it stood: **The whole audio track at speed 1**, read by range: one preparation per asset serves every clip and every trim, at 384 KB a second on disk (about 1.4 GB an hour); per-range files come with speed and pitch changes (Phase 8). Trimming: the plan checks in Chrome which timestamps `AudioSampleSink` gives for the two AAC fixtures (not documented; Phase 3 G18), keeps only samples in `[first timestamp, first timestamp + probed duration)`, and states the bound as one AAC frame (1 024 source samples, about 23 ms at 44.1 kHz) of each fixture's `made` duration. Alternative: files per clip range (smaller, but re-prepared on every trim). | 4.1 |
| Q4.9 | Does Phase 4 need new fixture media? *(2026-12-09, start review.)* | **Resolved 2026-12-09, as recommended;** written into stage 4.3's criteria. The recommendation as it stood: **None for 4.1:** `audio-aac` (mono, 44.1 kHz), `video-h264-aac` (stereo, 48 kHz), and `video-h264` (no audio) cover its criteria. **For 4.3,** one in-house stereo 44.1 kHz AAC tone of about 20 s (about 0.3 MB), made by `pnpm fixtures:media` within Phase 3 Q3.4's limits (1 MB each, 5 MB in all), for "plays music without dropouts while scrubbing". No MP3 fixture: Chrome has no MP3 encoder, and an encoder library is a dependency question (LAME is LGPL, ADR-0006); MP3 decoding stays a capability check. | 4.3's plan |
| Q4.10 | Accept stage 4.1's plan as written? It fixes the exact public additions the answers to Q4.6 and Q4.7 approved in principle (*B*: `media`'s `prepared-audio` job kind, its input and output, `preparedAudioBudgetBytes`, two defaults, `createPreparedAudioSource` and its `Media…` types; `audio`'s reader interface and two constants), narrows stage 3.5's approved rule CA4 (the thumbnail cache counts and evicts only `thumb1-` files, CP1), and has `media` take Web Locks itself to protect a file being read (PC3), as `@moviemaker/platform/browser` does for staged files. *(2026-12-09, the plan.)* | **Resolved 2026-12-09, as recommended:** the plan and its *B* accepted as written; sessions C3 to C7 unblocked. The recommendation as it stood: **Accept as written.** The additions are the smallest that carry the answers: the reader is `audio`'s shape under `media`'s names, checked in `app-state` by types only; the lock manager stays internal. Alternatives: a lock-free reader guard (eviction skipping recently used entries), which cannot see a reader in another tab or worker; the lock manager as a public option, which adds a Web Locks type to `media`'s shape for tests only. | 4.1 sessions C3 to C7 |
| Q4.11 | AT2 does not hold (stage 4.1 *Result*, 2026-12-09): Chrome decodes both AAC fixtures from timestamp 0, but their tone, generated from frame 0, starts 451 frames in (10.2 ms at 44.1 kHz, 9.4 ms at 48 kHz), and neither file declares a delay (no edit list). How is the start of prepared audio trimmed, if at all? (Whether the 451 frames are a shift or a ramp, and the encoder's or the decoder's, is inferred, not established; *Result* lists the checks that would tell.) | **Resolved 2026-12-09, as recommended: (A).** Only decoded frames before timestamp 0 are dropped; the fixtures' 451-frame onset stays; AT2 is settled by this answer, not by a 1 ms onset. Stage 4.1 *Plan* AT1 (the window `[max(t0, 0), D)`), AT2, T4, T8, and *O* amended; C1's measurement stays a recorded value, and C7 adds checks 1 to 3 of *Result* as recorded values, not assertions; C5 unblocked. The recommendation as it stood: **Recommended: (A), with checks (1) to (3) of *Result* added to C1's measurement test as recorded annotations (session C7, no assertion), so the cause is recorded without blocking C5.** A fixed trim guesses an encoder the app cannot know; what (A) leaves is at most one AAC frame (23 ms at 44.1 kHz), measured 9 to 10 ms here, under one video frame (33 ms at 30 fps), and the same in preview and export (ADR-0008); a file that declares its priming is trimmed exactly (inferred from Mediabunny's guide, below; check 6 of *Result* would show it on a phone recording). Revisit with (B) if a device recording in [Phase 9](phase-9-android-app.md) stage 9.5 shows an undeclared delay longer than a video frame. **(A) Trust the container:** frame 0 of a prepared file is source time 0 as the file states it; decoded frames before timestamp 0 are dropped (a declared priming: Mediabunny's guide, *Reading media files*, says a track may start at a negative timestamp, its start cut off, and recommends not presenting such samples; that an edit list's priming arrives that way is inferred, no fixture has one), nothing else. These fixtures keep their first 451 frames as decoded. AT1's window becomes `[max(t0, 0), D)` in source time (the guide defines `computeDuration()` as the last sample's end timestamp, so `[t0, t0 + D)` overruns by `\|t0\|` when `t0` < 0); AT2 becomes "`t0` = 0, the onset recorded and at most 1 024 input frames"; AT3 holds as measured (1 041 ≤ 1 115, 960 ≤ 1 024); T8 asserts that onset bound; fixtures unchanged. **(B) Also trim a fixed AAC delay when the file declares none:** drop `P` input frames, `P` measured first (checks 1 to 4; about 451 to 956 here, against the 1 024 or 2 112 of other encoders): aligns these fixtures to within a few frames, but `P` belongs to the encoder that made the file, so for a user's file without an edit list the trim can cut up to `P` frames of real audio or leave a delay; per-OS values if the delay is the decoder's. AT2 holds after trimming; AT3 gives 48 550 and 91 709 (550, 509); fixtures unchanged; C1's module extended before C5. **(C) Measure first:** a playground-only session (C1b) runs checks 1 to 4 (CI's Linux Chrome included), and the Planner brings this question back with the cause established; C5 waits one session more, C2 to C4 unaffected. A new fixture (check 5) is beyond Q4.9 and would be a question of its own. In every option `pcm1`'s name and version stay (PF3), since no prepared file exists yet. | 4.1 session C5 (C6 and C7 after it) |
| Q4.12 | Session C2 stopped before writing (stage 4.1 *Result*, 2026-12-09): RS5's targets cannot be met with at most 64 taps per output sample and channel at input rates of 88 200 Hz and above (stopband −76.7 dB at 88.2 kHz, −68.1 at 96, −11.9 at 192, against 80), and its passband of 18 kHz does not exist below 44.1 kHz. How is RS5 changed? | **Resolved 2026-12-09, as recommended: (i), with the passband rule.** At most 64 taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above; the passband min(18 kHz, 0.816 × the input's Nyquist). Stage 4.1 *Plan* RS5, T1, RS8, and AJ5 amended as drafted below; C2 unblocked. The recommendation as it stood: **Recommended: (i), with the passband rule.** It meets the plan's targets at every rate T1 tests with the same single-stage design (80 taps measured −97.3 and −91.6 dB at 88.2 and 96 kHz; 192 taps −108 dB at 192 kHz), and its cost falls only on rare files: phones and cameras record 44.1 or 48 kHz and most music is 44.1 or 48 kHz; 88.2, 96, and 192 kHz are hi-res downloads and studio files. RS8's target stays at 44.1 kHz. **Passband rule (every option):** tones up to min(18 kHz, 0.816 of the input's Nyquist, that is 0.408 × rate): 3 264 Hz at 8 kHz, 13 056 Hz at 32 kHz, 18 kHz from 44.1 kHz. **(i) Kernel length grows with the downsampling ratio:** at most 64 taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above (89, 96, 192, and 384 at 88 200, 96 000, 192 000, and 384 000 Hz), so the work per input frame never exceeds that at 64 kHz; it breaks the 64-tap bound, and 192 kHz costs about three times 44.1 kHz's in real time (inferred from the tap counts). **(ii) An integer-ratio first stage** (decimate by 2 or 4 for rates of at least 96 000 Hz), taps counted per stage: cuts 192 kHz's cost, but, by the filter arithmetic and not measured, does not bring 88.2 or 96 kHz under 64 taps: the 18 to 24 kHz transition must still be made at the last stage's input rate, 88.2 or 96 kHz (about 75 to 80 taps for 80 dB), and a half-band decimator, symmetric about a quarter of its rate (24 kHz at 96 kHz), would let 24 to 30 kHz alias into 18 to 24 kHz; two stages for RS2 and RS4 to prove. **(iii) Keep 64 taps and relax RS5 above 64 kHz** to what 64 taps give (about −76, −68, and −12 dB at 88.2, 96, and 192 kHz), T1 asserting per-rate bounds: simplest, but a 192 kHz file's content from 24 kHz on aliases nearly unattenuated into the top of the output band. **Under (i) the plan would say:** *RS5* "Quality, against the analytic signal and away from the edges (RS7): tones up to min(18 kHz, 0.408 × rate), 0.816 of the input's Nyquist, keep their level within 0.1 dB, and the residual against the exact sine at the output instants is at most −80 dB; when downsampling, components at or above 24 kHz are at least 80 dB down; a constant stays within 1e-4. The kernel has at most 64 taps per output sample and channel up to 64 000 Hz and at most `ceil(rate / 1 000)` above it. A session that cannot meet these targets within that bound stops and reports." *T1* as now, plus: each rate's passband tones up to RS5's limit; for every rate above 48 000 Hz, stopband tones from 24 kHz to the input's Nyquist; the kernel length per rate as a table against RS5's bound. *RS8* "Speed is measured in Node, stereo 44.1 to 48 kHz (target at least 20 times real time on the development machine) and stereo 192 to 48 kHz (no target), and recorded in *Result*, not asserted. Phones: Phase 9 stage 9.5." *AJ5* "… and the resampler's state, at most one kernel of input frames per channel (64, or `ceil(rate / 1 000)` above 64 kHz), whatever the duration." | 4.1 session C2 (C4 to C7 after it) |
| Q4.13 | After the first decoded chunk, the preparation job takes the chunks as back to back and reads no later timestamp (stage 4.1 *Result*, G1; *P*). In a track whose timestamps have a gap (a packet dropped by a recorder, an empty edit) the audio after the gap plays early by its length, against the picture; an overlap plays it late; gaps adding up to more than 4 096 frames fail the job `source-unavailable`. AT1 speaks only of the start. Does the job honour every chunk's timestamp? *(2026-12-09, step P, from the Reviewer's finding.)* | **Resolved 2026-12-09, as recommended: (A), as a session C8 of stage 4.1 before its Complete, with G7 in the same session.** Each chunk's first frame goes at `round(timestamp × rate / 10^6)` input frames; a chunk that starts more than one frame after the frames fed so far is preceded by zeros, one that starts more than one frame before them has its overlapping frames dropped, and within one frame it is contiguous; the 4 096-frame shortfall rule then applies only to the end. Stage 4.1 *Plan* AT1 (with its interaction with `K` and the first chunk stated), AJ5, T4, *M* (sessions C8, R2, P2), *N*, *O*, and *P* amended; *P* adds a known limit, inferred: a container with timestamps coarser than a frame (Matroska, WebM). *(Step P2, 2026-12-09: built in session C8, `ce1c3d3` and `bd1d9f8`; that limit replaced in *P* by the Reviewer's evidence from Mediabunny 1.66.5's source, and the one-frame tolerance kept.)* The recommendation as it stood: **Recommended: (A), as a session C8 of stage 4.1 before its Complete, with G7 in the same session.** Players place audio by its timestamps, so under (B) a recording with a dropped packet plays in sync elsewhere and out of sync here, by more with each gap, in preview and export alike (ADR-0008); the change is local to one function of `prepared-audio-job.ts` and its tests, and keeps AJ5's bound (a gap is fed as silence in slices). The tolerance is the Planner's, inferred from C1's timestamps truncated to whole microseconds (less than one frame at 384 kHz), not measured on a file with a gap: no fixture has one (Q4.9), so T4's fake seam is the only check. `pcm1`'s name and version stay (PF3), since no prepared file exists outside development (as Q4.11). **(A) Honour timestamps:** each chunk's first frame goes at `round(timestamp × rate / 10^6)` input frames; a chunk that starts more than one frame after the frames fed so far is preceded by zeros, one that starts more than one frame before them has its overlapping frames dropped, and within one frame it is contiguous; the 4 096-frame shortfall rule then applies only to the end. One session (code, T4 cases: a gap, an overlap, a 1 µs truncation that is no gap, a gap beyond 4 096 frames now filled), its gate, and a review. **(B) Contiguity as a known limit:** *P* as amended here, with a T4 case pinning it (a gap inserts no silence), in the next change that touches the job; revisited if a device recording shows a gap in Phase 9 stage 9.5. **(C) Detect and fail:** a chunk more than one frame from the contiguous position fails the job `source-unavailable`: never silently out of sync, but refuses files that players play. | 4.1 Complete |
| Q4.14 | `jobs/locks.ts` turns any failed shared lock request into "no lock", so a prepared-audio reader in a context that has Web Locks reads without one when its request fails for a reason other than an abort (an abort answers `aborted`) (stage 4.1 *Result*, G2). PC3 allows a reader without a lock only where its context has no Web Locks. Ratify the wider rule, or narrow it? *(2026-12-09, step P, from the Reviewer's finding.)* | **Resolved 2026-12-09, as recommended: (a), ratify.** Any failed shared lock request other than an abort reads unlocked, as in a context without Web Locks; an abort answers `aborted`. Stage 4.1 *Plan* PC3's wording and *P* amended; `jobs/locks.ts` and its test unchanged; revisited with Phase 3 G51 in [Phase 5](phase-5-playback-and-export.md) stage 5.1 (its criterion updated). The recommendation as it stood: **Recommended: (a), ratify, with PC3's wording amended and the rule revisited with Phase 3 G51 in [Phase 5](phase-5-playback-and-export.md) stage 5.1, so that readers and writers follow one rule.** Reading unlocked risks only PC5's case, an eviction during the read, after which the reader fails `io-error` and is reopened; it reads no wrong samples, because the file is replaced whole (AP3) and a browser `File` read after its file changed fails rather than giving the new bytes (inferred for OPFS, not tested). When a request for a `moviemaker-pcm1-…` lock fails on a page or in a worker that has Web Locks is not known; none was seen. A refusal would turn that rare failure into silence in preview and a failed export. **(a) Ratify:** any failed request other than an abort reads unlocked, as in a context without Web Locks; PC3 amended, no code change. **(b) Narrow:** such a request fails `open` with `io-error`, so a reader never reads unlocked where Web Locks exist; a small change to `jobs/locks.ts` or `prepared-audio/source.ts` with a test, in Q4.13's session if there is one. | 4.1 Complete |
| Q4.15 | Accept stage 4.2's plan as written, with its public additions to `audio`'s root (*Plan*, *B*): `MixPlan`, `MixSource` (a synchronous `pull` by fingerprint and source frame), `AudioMixer` and `createAudioMixer` (`mix(plan, start, frames, into, source)`, returning the frames the source did not hold), and `MixFeed` and `createMixFeed` (`fill`, `reopen`, `close`, with `MixFeedIssue`, `MixFeedIssueCode`, `MixFillResult`, `MixFeedOptions`)? *(2026-12-09, the plan.)* | **Resolved 2026-12-10, as recommended:** stage 4.2's plan and its *B* accepted as written; no session started. The recommendation as it stood: **Recommended: accept as written.** They are the smallest shapes that let one mixer run in a worklet and a worker (ADR-0008): the mixer never waits, so the waiting is in the feed; `pull` is keyed by fingerprint and source frame, not by segment, so what the feed holds survives an edit that keeps the source ranges (a volume change) and stage 4.3's ring buffer carries source frames, not plan indices; a reader's failure is silence plus one issue in the fill's result, never a rejection (ADR-0002: no problem stops preview), and the app decides what to show and when to `reopen`. Alternatives: the mixer taking `readonly AudioSegment[]` (the same, less self-describing); failures through a callback (a second way to report); `pull` by segment index (simpler, but every edit invalidates what the feed holds). | 4.2 C3 to C5 |
| Q4.16 | Where does the line between stages 4.2 and 4.3 run? The reader's `read` is asynchronous and an `AudioWorklet`'s `process` cannot await, so the mixer must work over frames already read. *(2026-12-09, the plan.)* | **Resolved 2026-12-10, as recommended: (a).** Stage 4.2 holds the synchronous mixer and the asynchronous feed; stage 4.3 the worklet, the ring buffer and its two transports as the worklet's `MixSource`, and the feeding worker's loop. The plan was drawn so (*A*, *E*, *L*); only its references to the answer amended. The recommendation as it stood: **Recommended: (a).** Export (Phase 5 stage 5.4) needs the same opening, reading, and failure handling as stage 4.3's feeding worker, so writing it once in 4.2, tested in Node, keeps preview and export reading alike (ADR-0008) and leaves 4.3 only what needs a browser. **(a) 4.2: the synchronous mixer and the asynchronous feed** (open and hold readers, read a range, report failures; *Plan* *E*); **4.3:** the worklet, the ring buffer and its two transports as the worklet's `MixSource`, and the feeding worker's loop (read-ahead distance, seek's flush, plan changes during playback). **(b) 4.2: the mixer and `MixSource` only;** the feed moves to 4.3, and export gets it from there or its own in Phase 5: 4.2 is smaller, but the "reads prepared PCM" half of its outcome moves to 4.3. **(c) The mixer runs in the feeding worker and the worklet plays the mixed bus:** a one-stream ring buffer, but an edit (a volume or a fade) is heard only after the read-ahead drains, and it contradicts ADR-0008 and architecture §10.4 ("the mixer runs in an `AudioWorklet`"), so it needs a superseding ADR first; not recommended. | 4.2 C4 |
| Q4.17 | Stage 4.2's criterion says "source times at or past the asset's probed duration play silence". An `AudioSegment` carries no probed duration (`core`'s `types.ts`); the prepared file covers `[0, D)`, `D` being the audio track's own `computeDuration()`, which for an audio asset is its probed duration and for a video asset may differ from it (a video asset's probed duration is its video track's; `media`'s `container.ts`). What bounds a segment's source? *(2026-12-09, the plan.)* | **Resolved 2026-12-10, as recommended: (A).** A segment's source is bounded by its mapping's `out` (MF3) and the end of the asset's prepared audio (the reader's zeros, MX4); no change to `core`. The stage's criterion reworded to "at or past the end of the asset's prepared audio, which for an audio asset is its probed duration"; *Plan* *A*, MX4, *H* (C2 changes `gain.ts` alone), *I*, *J*, *K*, and P's row amended. The recommendation as it stood: **Recommended: (A).** It meets the criterion exactly for music and narration, needs no change to `core`, and agrees with the picture: the renderer's video layer carries no probed duration either and draws from what the decoded stream holds, so "no media" means the media's own end for both (Phase 1 D4). Its only difference from (B) is in a clip whose stored range already goes beyond its video's probed duration, which the compiler reports as `beyond-source`, and only by what the audio track outlasts the video track. **(A) The prepared audio's end:** a segment plays silence at or past its mapping's `out` (MF3) and past the prepared file's end (the reader's zeros, MX4); the criterion is reworded to "at or past the end of the asset's prepared audio, which for an audio asset is its probed duration". **(B) The probed duration in the plan:** `AudioSegment` gains `sourceDuration` (the asset's probed duration), filled by the compiler, and the mixer also plays silence at or past it: a change to `core`'s public edit plan types (not to the schema: the plan is never stored) and to the expectations of `core`'s compiler tests, in session C2, and architecture §7. | 4.2 C2 (under (B)), C3 |
| Q4.18 | What does the mixer do with a bus sample beyond [−1, 1]? Levels go up to 4 (a clip at 2 on a track at 2) and sources add; the specification says nothing of clipping (§7 and §8: volume "from silent to twice its original level"). *(2026-12-09, the plan.)* | **Resolved 2026-12-10, as recommended: (a).** The mixer clips each bus sample to [−1, 1] after the sum (MX6), the same in preview and export; no plan change. The recommendation as it stood: **Recommended: (a).** Preview and export must sound the same (ADR-0008), and only the mixer is shared: left to the output stage, preview's audio output clamps while each platform's AAC encoder in export does what it does with values beyond 1, which is not documented and may differ. **(a) Clip each bus sample to [−1, 1] in the mixer, after the sum** (MX6): the same in preview and export; a loud mix distorts as hard clipping. **(b) No clipping in the mixer:** the bus passes values beyond 1 and the output stage decides, so preview and export may differ. **(c) A limiter** (gain reduction with attack and release): a feature beyond the skeleton, whose parameters would be a behaviour decision; Phase 8 if wanted. | 4.2 C3 |
| Q4.19 | How is "the mixer allocates nothing per chunk once running" proven, and may `core`'s `gainAt` change for it? JavaScript has no allocation-free guarantee; Node's tests can measure the heap only with a forced garbage collection, which needs `--expose-gc` or `node:v8`. `gainAt` iterates its ramps with `for…of`, which creates an iterator object in unoptimised code. *(2026-12-09, the plan.)* | **Resolved 2026-12-10, as recommended: (a).** The mixer's allocator is injected through `createAudioMixerWith`, and a test asserts it is not called after a plan's first `mix` (MX7, MT2); the Reviewer checks the coding rule by reading; `gainAt`'s `for…of` over the ramps becomes an indexed loop in `core`, its behaviour and tests unchanged, so **session C2 runs**, changing `packages/core/src/edit-plan/gain.ts` alone. No configuration change (ML1). *Plan* MX7, ML1, *H* (C2's row, R's reading), *I*, *J*, and *K* amended. The recommendation as it stood: **Recommended: (a).** It needs no configuration change and keeps the gain formula in one place (`core`, as architecture §7 says); a heap measurement in Node would be noisy, and what matters is the worklet, which stage 4.3 runs in Chrome. **(a) By construction and by test:** the mixer gets its buffers from an injected allocator, and a test asserts that 10 000 calls after a plan's first allocate nothing and pass the same scratch to the source (MX7, MT2); the mixer's code uses indexed loops and no literal, closure, spread, or iterator, checked by the Reviewer by reading; and `gainAt`'s loop becomes an indexed loop, its behaviour unchanged and its tests unchanged (session C2, a change to `core`'s source). **(b) As (a), plus a heap test in Node:** `vitest.config.ts` gives the `audio` project `--expose-gc`, or `audio`'s tests may import `node:v8` and `node:vm` (an `eslint.config.js` allowlist change, ML1); the test runs a million calls and asserts the heap did not grow. **(c) As (a) without changing `core`:** `gainAt` keeps its `for…of`, accepted as engine-optimised in practice, and the criterion is read as "allocates no buffer". | 4.2 C2, C3 |
| Q4.20 | Accept stage 4.3's plan as written, with its public additions to `audio`'s root (*Plan*, *B*): `MixTransport` and `chooseMixTransport`; `MIX_PROCESSOR_NAME`, `MixWorkletScope`, `MixProcessorBase`, `MixProcessor`, and `defineMixProcessor`, which defines the processor over the `AudioWorkletProcessor` the app's worklet module passes in; `MixFeederScope`, `MixFeederOptions`, and `startMixFeeder`; `MixPreviewHost`, `MixPreviewHostOptions`, `MixPreviewStats`, `MixPreviewFailure`, `MixPreviewFailureCode`, `MixPreviewResult`, and `createMixPreviewHost`? The ring and the message protocol stay internal. *(2026-12-10, the plan.)* | **Resolved 2026-12-11, as recommended: (a).** Stage 4.3's plan and its *B* accepted as written; the ring and the message protocol stay internal, no new entry point; *Plan*'s heading, *A*, and *B*'s heading amended; no session started, every session unblocked. The recommendation as it stood: **Recommended: (a), accept as written.** It keeps architecture §4's single entry point for `audio` and its tree ("AudioWorklet host" in `audio`), and changes no lint table: the root evaluates no worklet global, so it stays importable on the page, in workers, and in Node tests, and the app's two-line worklet module does the registration. The host in `audio` means Phase 6 and Phase 9 reuse it rather than each writing one. **(a) As written.** **(b) A second entry point `@moviemaker/audio/worklet`** whose module registers the processor itself: the app imports it as the worklet module; a change to `audio`'s `exports`, `eslint.config.js`'s `entryPoints` and `entryIsolation` tables, and architecture §4, and a module with a side effect in a package marked `sideEffects: false`. **(c) The host in the playground**, `audio` exporting only the processor definer and the feeder: a smaller *B*, but the desktop and Android apps would each write the host again. | 4.3 C2 to C8 |
| Q4.21 | May the playground's `vite.config.ts` set `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` on every response of both `vite` (`server.headers`) and `vite preview` (`preview.headers`)? Q4.2 approved the isolation; this is the Vite configuration change that carries it (stage 4.3 *Plan* PG1). Every existing browser spec then runs cross-origin isolated. The `MessagePort` fallback is exercised in the same run by pages whose responses the spec strips of the two headers with Playwright's `page.route`, with no Playwright configuration change. *(2026-12-10, the plan.)* | **Resolved 2026-12-11, as recommended: (a).** COOP `same-origin` and COEP `require-corp` on every response of `vite` (`server.headers`) and `vite preview` (`preview.headers`), set by session C6 alone in the playground's `vite.config.ts` and nothing else there (PG1); the `MessagePort` fallback exercised by pages the spec strips of the two headers through `page.route` (PT6), no Playwright configuration change (LR3); an existing spec failing under the headers stops C8 for the user. The recommendation as it stood: **Recommended: (a).** It is the smallest change that isolates pages and workers alike; the playground loads nothing cross-origin, so `require-corp` blocks nothing it uses (MDN: only cross-origin `no-cors` loads without a CORP header); and stripping the headers per page tests the runtime choice itself rather than an override. A failure of an existing spec under the headers stops C8 for the user; no assertion is loosened. **(a) Both servers, every response.** **(b) Only a second page** (`mix.html`, a second build input) served with the headers: the other specs stay as they run today, but the audio spec no longer runs on the page the others test, and the build gains an entry. **(c) COEP `credentialless`** (Chrome 96): looser for cross-origin loads, which the playground has none of; Q4.2 named `require-corp`. | 4.3 C6, C8 |
| Q4.22 | May the playground declare `@moviemaker/audio` (`workspace:*` in `apps/playground/package.json`, a project reference in its `tsconfig.json`, the lockfile's workspace link) and load its worklet module through Vite's `?worker&url` import, typed by a local `declare module '*?worker&url'`, with the three worklet globals it uses declared in the module itself (stage 4.3 *Plan* PG2, PG3)? *(2026-12-10, the plan.)* | **Resolved 2026-12-11, as recommended: (a).** The playground declares `@moviemaker/audio` (`workspace:*` in its `package.json`, a reference to `packages/audio` in its `tsconfig.json`, the lockfile's workspace link only), edited by session C6 alone (PG2); the worklet module loaded through `?worker&url`, typed by the local `declare module '*?worker&url'`, its three worklet globals declared in the module (PG3); C6 still checks first that the chunk runs in the worklet, and stops if not. The recommendation as it stood: **Recommended: (a).** Vite's guide documents `?worker&url` as giving the bundled worker chunk's URL, which `audioWorklet.addModule` can load; `new URL('./mix.worklet.ts', import.meta.url)` is not an option, since outside `new Worker(…)` Vite treats it as a static asset and copies it untranspiled. Local declarations add no dependency and no global types. That the chunk evaluates in an `AudioWorkletGlobalScope` is not documented; C6 checks it first and stops if not. **(a) As described.** **(b) As (a), but with `vite/client` in the playground's `compilerOptions.types`** instead of the local module declaration: every Vite client shim becomes global in the playground. **(c) A Vite plugin** that emits the worklet as its own build input and gives its URL: more configuration, the same result. `@types/audioworklet` (a dependency) is not proposed. | 4.3 C6, C8 |
| Q4.23 | The 20 s tone fixture (Q4.9): may it be `audio-aac-stereo-20s` (MP4, AAC-LC, 44 100 Hz, stereo, 20 s, the generator's 440 Hz and 880 Hz at 0.25), encoded at an explicit 96 000 bit/s, and made alone by a filter for the generator (`MOVIEMAKER_FIXTURES`), leaving every committed fixture byte for byte as it is (stage 4.3 *Plan* FX1, FX2)? *(2026-12-10, the plan.)* | **Resolved 2026-12-11, as recommended: (A).** `audio-aac-stereo-20s` (MP4, AAC-LC, 44 100 Hz, stereo, 20 s, 440 Hz and 880 Hz at 0.25) at 96 000 bit/s, made alone through the generator's `MOVIEMAKER_FIXTURES` filter, every committed fixture byte for byte unchanged (FX1, FX2; session C7). The recommendation as it stood: **Recommended: (A).** Regenerating every fixture in today's Chrome may change bytes that existing tests were measured against (stage 4.1's 451-frame onset, the thumbnails' quadrants) and changes every module's provenance line; the filter avoids it. 96 kbit/s keeps the file near Q4.9's 0.3 MB (about 240 KB, inferred); at the generator's medium quality it could pass 0.6 MB (inferred from the 1 s mono fixture's 17 KB), still within Phase 3 Q3.4's 1 MB and the registry's budget. **(A) As described.** **(B) Regenerate every fixture** with the new one: no generator change, but existing fixtures may change and must then be re-checked by every spec that measured them. **(C) The generator's medium quality**, with the filter: no bitrate option, a larger file. | 4.3 C7, C8 |
| Q4.24 | How is "the playground plays music without dropouts while scrubbing the picture" shown (stage 4.3's first criterion)? A dropout can come from the ring not holding a frame in time, which the processor counts, or from the audio thread missing its deadline, which the page cannot see (not checked: whether Chrome reports output underruns). *(2026-12-10, the plan.)* | **Resolved 2026-12-11, as recommended: (a).** Automated checks on both transports (PT6: no missing frame after priming, the quanta mixed matching the context's, the tap bit-exact to the mixer at three windows, while the picture is scrubbed), plus session U, the user listening headed on Windows on both transports and after a seek; no output-underrun statistic sought (the "Not checked" paragraph amended). The recommendation as it stood: **Recommended: (a).** The counters and the bit-exact comparison prove that every sample the worklet played is the mixer's, in time; the user's ear covers the device's own glitches, which no test here can see. **(a) Automated, and heard:** in Google Chrome on both transports, the tone played for at least 15 s of context time while the engine view draws random positions, with no missing frame after priming, the quanta mixed matching the context's, and the frames at three windows equal bit for bit to the mixer's output computed on the page (PT6); plus session U, the user listening headed on Windows on both transports and after a seek. **(b) Automated only:** as (a) without U; a device glitch could pass unnoticed. **(c) As (a), plus an output-underrun statistic** if Chrome exposes one to the page (not checked; C8 would look and record it, never assert on an unverified API). | 4.3 C8 |
| Q4.25 | Accept stage 4.4's plan as written, with its public additions to `audio`'s root (*Plan*, *B*): `MixPreviewAnchor`; `anchorJumps` in `MixPreviewStats` and `anchors()` on `MixPreviewHost` (members added to stage 4.3's accepted shapes, Q4.20 (a)); `mixFrameAt`; `PreviewClockContext`, `PreviewClockMode`, `PreviewClockState`, `PreviewClockFallback`, `PreviewClockReading`, `PreviewClockStats`, `PreviewClockOptions`, `PreviewClock`, and `createPreviewClock`; and *K*'s exit criteria, which add to the stage's two? No dependency, adapter interface (architecture §13.1: Web Audio is used by `audio` directly, the same in Electron's renderer and Android's WebView, so no clock or latency adapter), schema, preset, entry point, permission, IPC channel, lint table, manifest, tsconfig, lockfile, Playwright configuration, CI, or Vite change. *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** Stage 4.4's plan, its *B*, and *K*'s criteria accepted as written; no new entry point and no configuration change; *Plan*'s heading, the criteria's note, *A*, *B*'s heading, CK3, *I*, and *O* amended; no session started, none waiting for a question; C1 and C2 next. The recommendation as it stood: **Recommended: (a), accept as written.** The clock needs a mapping from the processor (the anchors) and a place to compute it; these are the smallest shapes that carry it, and the host's additions are additive. **(a) As written.** **(b) As (a) without `anchors()`:** the clock reads `stats()` (a round trip per read, asynchronous, and only the first anchor, so G3 is not fixed). **(c) As (a), but the clock takes the context and host as arguments to `read`** rather than as options: more general, no state to hold, but every caller repeats the wiring. | 4.4 C1 to C5 |
| Q4.26 | Where does the preview clock live? Architecture §10.3 says "the playback controller corrects it", and §14.1 puts the playback controller in `app-state`, which holds no code yet ([Phase 5](phase-5-playback-and-export.md) stage 5.1 starts it). Dependency rules (§4): `app-state` may import `audio`; `engine` may not import `audio`; `audio` imports only `core` and `platform`. *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** The clock in `audio`'s root (`createPreviewClock`, *B*); the playground's driver uses it now, [Phase 5](phase-5-playback-and-export.md) stage 5.2's playback controller later; architecture §10.3's wording becomes "the playback controller uses it" at step P (*O*). No ADR: ADR-0008's clock and architecture §4's rules are unchanged. The recommendation as it stood: **Recommended: (a).** The clock's arithmetic is over `audio`'s own semantics (epochs, the processor's anchors, frames at 48 kHz) and the Web Audio clock, which `audio` already handles (the host takes the `AudioContext`); in `audio` it is tested in Node beside the processor, and Phase 5's controller in `app-state`, Phase 6, and Phase 9 import it. Architecture §10.3's wording becomes "the playback controller uses it" at step P; no ADR (ADR-0008's clock is unchanged, and the rules of §4 hold). **(a) `audio`'s root** (`createPreviewClock`, *B*); the playground's driver uses it now, Phase 5 stage 5.2's controller later. **(b) `app-state`'s root:** matches §10.3's wording, but starts `app-state` before its store (Q5.1), and the playground must declare `@moviemaker/app-state` (its `package.json`, `tsconfig.json`, and the lockfile's workspace link: a configuration change). **(c) The playground only:** no public addition now, but stage 5.2 writes it again in `app-state`, and stage 4.4's tests would not travel with it. | 4.4 C3 |
| Q4.27 | How is G3 resolved (stage 4.3 *Result*: Chrome's context clock jumps 4 or 8 quanta right after a context's first quantum, so the anchor pair of PR6 lags the context time by whole quanta afterwards)? *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (A).** A `'jump'` anchor at every mixed call whose `currentFrame` is not the previous mixed call's plus its `n`, posted to the host, which keeps the epoch's anchors (AN1 to AN5, session C2); PR6 amended as AN1 when C2 lands; PT6's assertions stand, CT7 strengthens one. The recommendation as it stood: **Recommended: (A).** It catches a jump whenever it happens, not only at the start, costs one message per jump, keeps the `'start'` anchor at the seek frame (so PT6 and C12's checks stand), and works alike on both transports. **(A) A new anchor at every jump** (*Plan* *C*, AN1): the processor compares each mixed call's `currentFrame` with the previous mixed call's plus its `n`, takes a `'jump'` anchor where they differ, and posts every anchor to the host, which keeps the epoch's anchors (`anchors()`); the clock maps through the latest heard and holds through a gap (CK4). PR6 amended as AN1; stage 4.3's files `mix-processor.ts`, `mix-protocol.ts`, `mix-preview-host.ts`, their tests, and (C5) `mix-preview-check.ts` and `mix-preview.spec.ts` change; PT6's assertions stand, CT7 strengthens one. **(B) One anchor at a later quantum** (say the 16th after a seek or play): no new message, but a jump at any other time is missed, the clock waits longer for its anchor, and the anchor's position is no longer the seek frame (PT6's "exactly 576 000" changes). **(C) Every quantum's pair in shared control words:** no message with `'shared'`, but `'port'` would post per quantum, an allocation per quantum on the audio thread (PR3). | 4.4 C2 |
| Q4.28 | How is the output latency applied? Architecture §10.3 and ADR-0008 say the clock is "corrected with `getOutputTimestamp()` and `outputLatency`"; the W3C text says `getOutputTimestamp()`'s `contextTime` is already the output device's position, so adding `outputLatency` as well would count it twice (whether Chrome agrees is measured in U1). A user calibration setting would be an app setting or a project field: a schema question (AGENTS.md *What to ask before doing*). *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a), with MS3's stop.** The heard frame from `getOutputTimestamp()` alone; `outputLatency` and `baseLatency` recorded in the clock's stats, never added (CK2, CK3); no setting. The answer stands with MS3's stop: **if U1 shows Chrome's `contextTime` leaving out the latency it reports, the question returns to the user** with (b), at step P1, before C3. No ADR: the answer accepts the reading of ADR-0008's bullet as deciding the master clock and its correction for the output path, not a formula; architecture §10.3 says how `outputLatency` is used at step P. The recommendation as it stood: **Recommended: (a), with MS3's stop:** if U1 shows Chrome's `contextTime` leaving out the latency it reports, the question comes back with (b). It follows the specification, needs no setting, and keeps both values on record. ADR-0008's bullet ("the `AudioContext` clock, corrected by `getOutputTimestamp()` and `outputLatency`") is read as deciding the master clock and its correction for the output path, not a formula, so (a) needs no new ADR and architecture §10.3 says how `outputLatency` is used at step P; if the user reads the ADR as requiring `outputLatency` to be added, (a) needs a superseding ADR first (ADRs are never edited) and the Planner drafts it. *(Added 2026-12-16 when the plan was finished.)* **(a) From `getOutputTimestamp()` alone** (CK2, CK3): `outputLatency` and `baseLatency` recorded in the clock's stats and checked by U1, never added; no setting. **(b) `getOutputTimestamp()` plus `outputLatency`**, if U1 shows it is not included: still automatic, no setting. **(c) A user calibration setting** (an offset the user measures, as Phase 7 stage 7.5's design idea for Android): app settings or a schema change, not in this stage; for [Phase 9](phase-9-android-app.md) if devices need it. | 4.4 C3 |
| Q4.29 | What happens to the playground's *Play* button, whose stepper advances 33 333 µs per answered frame with no clock (Phase 3 stage 3.3, Q3.21) and is pinned by `playback.spec.ts`? [Phase 5](phase-5-playback-and-export.md) stage 5.2's playback controller "drives the engine and mixer from the preview clock". *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** The *Play* button and its 33 333 µs stepper kept as they are, `playback.spec.ts` unchanged; *Play in sync* a separate button and hook (DR5); stage 5.2's controller replaces both. The recommendation as it stood: **Recommended: (a).** The stepper is Phase 3's decode check (every frame drawn in order); replacing it now rewrites a passing spec for a control Phase 5 replaces anyway. **(a) Kept as it is;** stage 4.4 adds a separate *Play in sync* button and hook (DR5); stage 5.2's controller replaces both. **(b) Replaced by the clock now:** one *Play*; `playback.spec.ts`'s seven tests rewritten (every step drawn no longer holds at the clock's pace). **(c) No button:** clock-driven play only through the page hook; U2 then needs the console to start it. | 4.4 C4 |
| Q4.30 | What is a late frame, and what is done with it? The engine answers every render once, in order, and presents it when drawn (architecture §8.2, `engine-worker.ts`); dropping stale requests is the playback controller's job (§8.2, §14.1). *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** One render in flight, posted at the clock's time for the predicted display instant; a frame answered more than 45 ms after its time was heard counted late; counters only, no diagnostic; no `engine` change (DR1, LF1 to LF3). The recommendation as it stood: **Recommended: (a).** With one render in flight at the clock's time nothing ever queues, so nothing needs dropping inside the worker; 45 ms is the A/V criterion the project already uses (architecture §15); a diagnostic's wording is the app's (stage 5.2). **(a) Never ask for a late time** (DR1, LF): one render in flight, posted at the clock's time for the predicted display instant; a frame answered more than 45 ms after its time was heard is counted late; counters only, no diagnostic in this stage; no `engine` change. **(b) As (a) with one frame at 30 fps (33 ms)** as the threshold and a playground warning after 30 late frames in a row. **(c) An `engine` protocol change:** `render` gains a deadline, and the worker skips a render past it (a new `FrameSkipReason`, `'late'`) or supersedes queued renders: a change to `engine`'s public `HostMessage` and `FrameSkipReason`, with the worker's tests. | 4.4 C4, C5 |
| Q4.31 | What is the sync test pattern made of? A new committed fixture is a question (Phase 3 Q3.3 and Q3.4: at most 1 MB each and 5 MB in all; sixteen modules are 510 860 bytes today). *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (A).** The sync pattern built on the page from the committed `audio-aac-stereo-20s` and two drawn pictures, `white` and `black`; nothing committed or generated (SP1, SP2). The recommendation as it stood: **Recommended: (A).** Nothing new is committed or generated, every committed fixture stays as it is, and the beeps go through the real mixer from prepared audio, as any music does. **(A) Built on the page** (SP1, SP2): 20 music clips of 100 ms from the committed `audio-aac-stereo-20s`, one a second, over a sequence of drawn white (100 ms) and black (900 ms) photo clips; two drawn pictures added to the playground's code. **(B) A committed beep track** (a 20 s AAC file of 100 ms beeps, made alone by `pnpm fixtures:media` as Q4.23's filter allows, about 0.1 to 0.3 MB, inferred) with the same drawn pictures. **(C) A committed MP4 with a flashing video and its beeps** (about 0.3 to 0.6 MB, inferred): tests embedded audio too, but its sync then also depends on the encoder's and the container's timing. | 4.4 C4 |
| Q4.32 | How is the offset measured on the development machine for the stage log, given that the gate's Chrome is muted (`outputLatency` read 0) and no page can see the display's or the speaker's own delay? *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** Automated and by hand (MS1 to MS4): the spec records the clock's values (C1, C5); U1, the user's hand run of the probe with the laptop's speakers after C1; U2, a phone filming at 60 frames a second or more with a hand clap first; an offset beyond ±45 ms stops for the user. *(2026-12-18: U2's camera measurement waived by the user, who could not count the frames of a phone video; the offset recorded from the spec's account, U1, and his perception, stage 4.4 *Result*, *Step P*.)* The recommendation as it stood: **Recommended: (a).** It measures the whole chain the user perceives, with a phone most people have; the clap removes the phone's own A/V offset; the automated half shows the arithmetic in every run. **(a) Automated and by hand** (MS): the spec records the clock's values and its own flash-to-beep account (muted, recorded, loosely asserted); U1, a five-minute hand run of the probe with the laptop's speakers, before the clock is built; U2, a phone filming the screen at 60 frames a second or more with a hand clap first, the offset read per flash; an offset beyond ±45 ms stops for the user. **(b) As (a), plus an unmuted automated run by the Coder:** a throwaway Playwright launch outside the repository without `--mute-audio` (no configuration change, but sound from the machine's speakers while an agent runs, and still no view of the display). **(c) A microphone loopback** (as Phase 7 stage 7.5): automated, but it adds the input path, which it cannot separate (Phase 7 measured a 211 ms round trip it could not split), and needs microphone permission. | 4.4 C1, U1, U2, Complete |
| Q4.33 | How does the playground resume after a pause? The processor stops advancing on `pause`, but what it mixed and the output device holds still plays out, so its position is ahead of what was heard by the output latency (stage 4.3 HO3, PR2). *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** Resume is a seek to the paused time (`seek`, `play`, `start`; DR4); the clock holds until the new anchor. The recommendation as it stood: **Recommended: (a).** Sound and picture restart together at the paused frame, with no jump of the picture, at the cost of one priming (DR4); stage 5.2 decides the app's own behaviour. **(a) Resume is a seek to the paused time** (`seek`, `play`, `start`): the clock holds until the new anchor. **(b) Resume plays on from the processor's position:** no priming, but the picture jumps forward by the output latency (about 10 ms here, 100 to 200 ms on Android, architecture §10.3). **(c) Suspend and resume the `AudioContext`:** the context's clock stops with it, but `suspend()` plays out what was rendered (W3C) and resuming may wait on the device. | 4.4 C3, C4 |
| Q4.34 | What does the clock do when the audio cannot run (the context does not start or stops, the host fails, the output timestamp stalls)? Architecture §10.3 and ADR-0008 make the `AudioContext` clock the master and say "when there is no audio, the clock still runs from the `AudioContext`"; a fall back to the system clock extends that. *(2026-12-16, the plan.)* | **Resolved 2026-12-16, as recommended: (a).** Hold, then fall back (FB1 to FB3): after 2 s of holding, the clock runs on `performance.now()` from the held time, with no switch back within a run. No ADR: ADR-0008's master clock is unchanged where a context runs; architecture §10.3 gains the fallback at step P. The recommendation as it stood: **Recommended: (a).** The picture waits for the sound while it can come (a priming, a short stall), so they stay together; after 2 s it plays on, silently, at the right speed, with no jump; a project without audio still runs on the context, as §10.3 says. No ADR: ADR-0008's master clock is unchanged where a context runs; architecture §10.3 gains the fallback at step P. **(a) Hold, then fall back** (FB1 to FB3): hold while no anchor is heard, the context is not running, or the timestamp is stale; after 2 s of holding, run on `performance.now()` from the held time until the next start. **(b) Fall back at once** whenever no anchor is heard: the picture runs ahead during every priming, so the sound starts behind it by the priming. **(c) Never fall back:** a context that cannot start leaves the picture frozen. | 4.4 C3 |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-26 | Q4.5 resolved through Phase 0 Q0.8. |
| 2026-11-27 | Phase 1 Q1.3 accepted: embedded video audio at speed 1 is in scope. |
| 2026-11-29 | Q4.4 moved to Phase 1 Q1.12 (gain curves), which stage 1.4 needs. |
| 2026-11-30 | Q4.4 resolved with Phase 1 Q1.12 (equal-power crossfade, linear fades); Phase 1 Q1.14 answered (the plan holds embedded audio at any speed). Phase 1 Complete: stage 4.2 gains an exit criterion on `gainAt` and silence, and the scope notes Q1.14. |
| 2026-12-07 | Phase 3 Q3.19 answered by the user as recommended: stage 4.1 gains an exit criterion from Phase 3 stage 3.2's G18 (AAC priming and padding trimmed). |
| 2026-12-08 | Phase 3 stage 3.5 implemented (awaiting Phase 3 Q3.30 and Q3.31): the handoff records what its job scheduler and cache give stage 4.1 and two findings for 4.1's plan (a closed `JobKind`; the thumbnail cache's eviction over the whole `cache` area). |
| 2026-12-09 | Q4.1 (an in-house windowed-sinc resampler) and Q4.3 (raw interleaved 32-bit float with a small header) answered by the user as recommended. Phase 3 Complete and archived: stage 4.1's start conditions (Phase 3 stages 3.2 and 3.5) hold; stage 4.1 gains Phase 3's carried G47 and G66 (CI's first Linux Chrome run of the capability and job specs, reported before its plan is accepted) and a note of G37. **Start review:** no stage started and no file-level plan written; the handoff lists the stages, the questions stage 4.1's plan must put to the user, and what Phase 4 inherits. Q4.1 annotated: Mediabunny's Conversion API also resamples (stale reason "it avoids a dependency"). |
| 2026-12-09 | The start review's questions recorded in §5 with recommendations: Q4.6 (the resampler and the preparation job both in `media`; architecture §4's tree to follow), Q4.7 (a `pcm1-` prefix and budget of its own in the `cache` store), Q4.8 (the whole track at speed 1; AAC trimming within one AAC frame), all blocking stage 4.1's plan; Q4.9 (no new fixture for 4.1, one longer AAC tone for 4.3). |
| 2026-12-09 | **CI (stage 4.1's G47 and G66 criterion), the user's report:** the run of `6f88f6e` failed two `jobs.spec.ts` tests on Linux Chrome, whose software H.264 decode moved a video thumbnail's quadrant by 16.1 against 16; fixed in `86c8980` (video quadrant tolerance 24, photos 16; Coder's gate on Windows passed). `7093e6b` and `86c8980` pushed; G47 and G66 stay open until CI's run of that head is reported green. |
| 2026-12-09 | Q4.2 and Q4.6 to Q4.9 answered by the user, each as recommended (Q4.1 and Q4.3 earlier; Q4.4 and Q4.5 before). **Phase 4 In progress; stage 4.1 Planned** with its file-level plan (sessions C1 to C7, R, P); Q4.10 (accept the plan and its public additions) opened, blocking C3 to C7. Stage 4.3 gains criteria from Q4.2 and Q4.9. No ADR (§4). Architecture §4's tree, §10.2, §10.4, and §12's table amended for the answers; the test instructions (*Media tests*) record the software-decode finding; [Phase 8](phase-8-feature-widening.md) gains Q8.5 (where time-stretch runs) and [Phase 9](phase-9-android-app.md) stage 9.5 the prepared-audio numbers; the roadmap and AGENTS.md *Current phase* updated. |
| 2026-12-09 | **CI (stage 4.1's G47 and G66 criterion), the user's report:** CI's run of `86c8980`, the pushed head with the video thumbnail quadrant fix, is green on Linux Chrome (the repository's *Actions* page, no run id recorded). **Phase 3 G47 and G66 closed**; the criterion holds. Q4.10 answered by the user as recommended: stage 4.1's plan and its *B* accepted as written. **Stage 4.1 In progress**, every session (C1 to C7) unblocked, none started; the handoff and its starting prompt no longer wait for either. The roadmap and AGENTS.md *Current phase* updated. |
| 2026-12-09 | Stage 4.1 session C1 committed (`82241af`, local): AT0 recorded in *Result* (`t0` = 0 for both AAC fixtures; onset frame 451, 10.2 and 9.4 ms; `D` every packet's length, no edit list). **AT2 does not hold**: Q4.11 (how the start is trimmed) opened, blocking C5; AT3 holds untrimmed (1 041 ≤ 1 115, 960 ≤ 1 024). Session C2 stopped before writing: RS5's targets need more than 64 taps at 88 200 Hz and above (the Coder's measurement in *Result*); Q4.12 (RS5's bound and passband) opened, blocking C2 and C4 after it. Neither decided. |
| 2026-12-09 | Q4.11 and Q4.12 answered by the user, both as recommended: **Q4.11 (A)**, trust the container (only frames before timestamp 0 dropped; the fixtures' 451-frame onset stays; AT2 settled by the answer, not by a 1 ms onset); **Q4.12 (i)**, at most 64 taps up to 64 000 Hz and at most `ceil(rate / 1 000)` above, RS5's passband min(18 kHz, 0.816 × the input's Nyquist). Stage 4.1 *Plan* amended: AT1, AT2, RS5, RS8, AJ5, T1, and with them T4, T8, *O*, the Sessions table (C7 extends C1's module for checks 1 to 3, recorded, not asserted), and *P*; *Result*'s two stops marked resolved, the measurements kept; §4 gains the answers (no ADR). No session waits for a question; C3 under way (HEAD `82241af`, local). |
| 2026-12-09 | Session C4 stopped before writing, as CP2 told it to: one existing case of `packages/media/src/jobs/cache.test.ts`, `a thumbnail cache: eviction` › `counts files it did not write, and not its own index`, relies on stage 3.5's CA4 (a `thumb0-` file counted and evicted), which CP1 narrows (Q4.10, accepted). The Orchestrator took the Coder's option 1: CP1 kept, and that one case rewritten to the narrowed rule (a `thumb1-` file beside a `thumb0-` file: the `thumb0-` file neither counted nor evicted nor deleted, the `thumb1-` file counted and evicted), which asserts the accepted rule and loosens nothing. Stage 4.1 *Plan* CP2, T3, *M*'s row C4, and *O* amended: every other existing cache case passes unchanged. The other `thumb0-` case (`deletes cut and short entries when it opens, …`) already agrees with CP1. |
| 2026-12-09 | **Stage 4.1 Implemented, not Complete** (step P). Sessions C2 to C7 committed locally after C1 (`8752072`, `f95b78f`, `a2d634a`, `38537ca`, `b990426`, `e4694ca`), none pushed. The Coder's gate and the Reviewer's fresh clone of `e4694ca` passed: 105 files, 8 356 unit tests; 261 browser tests (90 + 22 + 149), 259 passed and 2 skipped, headless and headed; the Reviewer's 34 mutations killed but one equivalent (M22). Every exit criterion checked on disk by the Planner, all holding but *O*'s CI run of the pushed head. Recorded in *Result*: AT3 in Chrome (1 041 ≤ 1 115, 960 ≤ 1 024), the tones' level and frequency, AT0's checks 1 to 3 (a low-level ramp before frame 451, the tone unshifted, inferred), RS5's taps and margins, RS8 (44.1 kHz 42 to 61 times real time; 192 kHz 17 to 22), deviations D1 to D7, and gaps G1 to G10 with proposed placements. **Q4.13** (honour chunk timestamps; recommended (A), a session C8) and **Q4.14** (a failed lock request reads unlocked; recommended ratify) opened, both blocking Complete. *Plan* AJ5, PC3, and *P* annotated (the resampler's coefficient table, an invalid entry kept without Web Locks, chunk contiguity). Architecture §3, §4, §10.2, §10.4, §12, §13.5, and §14.2, the architecture-docs callout, the glossary (*Prepared audio*), the test instructions, AGENTS.md, the roadmap, [Phase 5](phase-5-playback-and-export.md) stages 5.1 and 5.4, and [Phase 9](phase-9-android-app.md) stage 9.5 updated. The handoff turns to stage 4.2. |
| 2026-12-09 | **Pushed:** the user committed step P's documents as `5860d30` ("Stage 4.1") on top of `e4694ca` and pushed it, so sessions C1 to C7 and the documents are on `origin/main`; CI's run of `5860d30` is not yet reported. **Finding:** `5860d30` also tracks a stray `apps/playground/src/media-fixtures/audio-measure.ts.new` (the bytes of `audio-measure.ts` with CRLF endings, a Coder's create-then-move leftover, not part of the plan), removed in session C8. **Q4.13 and Q4.14 answered by the user, both as recommended:** Q4.13 (A), every decoded chunk placed at its timestamp, gaps filled with zeros and overlaps dropped, within one frame, with G7 (an unusable duration or timestamp fails `source-unavailable`), in a session C8; Q4.14 (a), the wider lock rule ratified, PC3's wording amended, no code change, revisited with Phase 3 G51 in [Phase 5](phase-5-playback-and-export.md) stage 5.1. Stage 4.1 *Plan* AT1, AJ5, PC3, T4, *N*, *O*, and *P* amended (*P* adds an inferred limit: timestamps coarser than a frame, as in Matroska and WebM); *M* gains sessions C8 (code, tests, the stray file removed, the gate headless and headed), R2 (a fresh clone, at least 8 mutations), and P2. §4 records both answers (no ADR); *Result*'s gap table and remaining work updated; the placements of G1 to G10 and D1 to D7 still await the user (recommended: confirm all as proposed). Stage 4.1 stays Implemented until CI's run of the head carrying C8 is green. Architecture §10.2 and §12 no longer call Q4.13 and Q4.14 open; Phase 5 stage 5.1's criterion records Q4.14's answer; AGENTS.md and the roadmap updated. |
| 2026-12-09 | **Stage 4.1 session C8, review R2, step P2.** C8 committed locally, not pushed: `ce1c3d3` (every decoded chunk placed at its timestamp within one frame, gaps zero-filled and overlaps dropped within `[0, K)`, the 4 096-frame shortfall rule only at the end; G7, an unusable duration or chunk timestamp failing `source-unavailable`; T4's cases; the stray `audio-measure.ts.new` removed) and `bd1d9f8` (three T4 cases pinning `e` after frames before time 0, the duration's message made truthful, a comment corrected to "truncated"). The Coder's gate on `bd1d9f8`: 105 files, 8 387 unit tests; 261 browser tests, 259 passed and 2 skipped, headless and headed, none flaky. R2 (fresh clone of `ce1c3d3`): the gate passed (8 384 unit tests; one start-up timeout of `engine-worker.spec.ts`'s `black-16x9` on the first headless run, then 259 passed and 2 skipped, recorded as a flake); 18 mutations, 15 killed, M13 equivalent, M7 and M8 killed by `bd1d9f8`; no hard violation. The one-frame tolerance confirmed from Mediabunny 1.66.5's source (*P*'s inferred Matroska and WebM risk replaced). Exit criteria checked on disk by the Planner: all hold but CI's run of a head carrying C8. *Plan* AT1 (the rounding is the magnitude half up with the sign applied, half away from zero before time 0; the drift sentence), T4 (the drift case as pinned; the `e` cases) corrected; *Result* gains the C8 record; **G1 and G7 closed by C8, G2 by Q4.14 (a)**. Stage 4.1 stays **Implemented**, awaiting the user's confirmation of G3 to G6, G8 to G10, and D1 to D7, the push of `ce1c3d3` and `bd1d9f8`, and CI's green run of that head. Architecture §10.2 rewritten as built; AGENTS.md (*Current phase*) and the roadmap updated. The handoff turns to stage 4.2's plan. |
| 2026-12-09 | **Stage 4.1's gaps and deviations confirmed by the user** ("confirmed", to the Orchestrator's recommendation): G3, G4, and G6 known limits; G5 in [Phase 9](phase-9-android-app.md) stage 9.5 (AJ5 and *P* amended at step P; stage 9.5's criterion already carries it); G8 in stage 4.2's plan, now one of stage 4.2's exit criteria; G9 and G10 a clean-up in the next change that touches those files; G1, G2, and G7 closed (C8, Q4.14 (a), C8); D1 to D7 accepted as recorded. *Result*, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. Stage 4.1 stays **Implemented**, awaiting only the push of `ce1c3d3` and `bd1d9f8` (still local; `origin/main` is `5860d30`) and CI's green run of that head, as the user reports. |
| 2026-12-09 | **Stage 4.1 Complete.** The user pushed `ce1c3d3` and `bd1d9f8` with step P2's documents as `da78591` (`origin/main` = HEAD) and reported CI's run of `da78591` green (no run id given; CI's run of `5860d30` was never reported). The Planner checked every exit criterion of the stage and of *O* on disk at `da78591` (*Result*, *Closing*): `bd1d9f8` an ancestor, only documents changed since it, `jobs/locks.ts` and its test unchanged since `5860d30`, no `audio-measure.ts.new`, no change to `core`, `engine`, `platform`, or any configuration since `6dee5f0`. **Stage 4.2 Planned** with its file-level plan (rules MF, MX, NF, FD; tests MT1 to MT6; sessions C1 to C5, R, P): a synchronous, allocation-free mixer over a `MixSource` and an asynchronous feed over `PreparedAudioSource`; G8 decided (the mixer reads a non-finite sample as 0, NF1). **Q4.15** (accept the plan and its public additions), **Q4.16** (the line between 4.2 and 4.3), **Q4.17** (what bounds a segment's source: the prepared audio's end, or a probed duration added to `AudioSegment`), **Q4.18** (clipping the bus), and **Q4.19** (how no allocation is proven; `gainAt`'s loop) opened, each with a recommendation; C1 needs none. The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. |
| 2026-12-10 | **Q4.15 to Q4.19 answered by the user, all as recommended:** Q4.15, stage 4.2's plan and its *B* accepted as written; Q4.16 (a), the mixer and the feed in 4.2, the worklet, ring buffer, transports, and the feeding worker's loop in 4.3; Q4.17 (A), a segment's source bounded by the end of the asset's prepared audio, no `core` change; Q4.18 (a), the bus hard-clipped in the mixer; Q4.19 (a), an injected allocator tested not to be called after a plan's first `mix`, the Reviewer checking by reading, and `gainAt`'s `for…of` made an indexed loop in `core`, behaviour unchanged. **Stage 4.2 In progress**, no session started. The stage's criterion reworded for Q4.17 (A); *Plan* *A*, *B*'s heading, MX4, MX7, ML1, *H* (session C2 runs, changing `gain.ts` alone; no session waits for a question; C1 and C2 in either order), *I*, *J*, *K*, and *L* amended; §4 records the answers (no ADR). The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. |
| 2026-12-10 | **Stage 4.2 sessions C1 to C5 committed locally** (`861ba66`, `a76abca`, `9e9ddd6`, `5934aa5`, `2823fc8`), not pushed. **R** ran on `2823fc8` in two parts; its findings recorded in *Plan* *K* as G1 to G6 with proposed placements, awaiting the user. **G1, FD7 not held:** the feed takes one `2 × maxFrames` buffer per read of a fill, not per segment audible at once (FD7, *K*), so sequential clips in one fill each cost 3.84 MB at the default; ruled a deviation from FD7's wording, not an open question. **G2:** two test files import root exports from modules (*Unit test style*). *H* gains session C6 (both remediated, FD7 unchanged; **C6 owns the gate**) and R2; P now follows R2. MX7's and *K*'s schedule key corrected to `plan.audio` (wording only); G3 (stage 4.3: a contiguous `pull` run, one plan object per edit), G4 and G5 (clean-ups), and G6 (FD3's reader kept one fill longer, a known limit) placed as proposals. *I* amended. |
| 2026-12-10 | **Stage 4.2 Implemented, not Complete** (step P). Session C6 committed locally (`371ade5`: a fill's buffers bounded by the reads audible at once, FD7 as written; the tests import the root's exports), not pushed; **G1 and G2 closed**. The Coder's gates on `2823fc8` (109 files, 8 667 unit tests; 259 browser tests passed and 2 skipped, on the third attempt after two runs under machine load) and on `371ade5`; R's part B in a fresh clone of `2823fc8` (gate first time; 56 mutations, one equivalent survivor; 15 attacks) and R2 in a fresh clone of `371ade5` (8 673 unit tests, two failing only by a 5 s timeout in `core`; 259 and 2 skipped; no finding; 17 mutations, one survivor unobservable from the allowed tests, accepted by reading). Every exit criterion checked on disk by the Planner: all hold but CI's run of a pushed head; three are shown as far as this stage can (silence past the prepared end by composition with fakes; no allocation in Node through the injected allocator; the worklet and worker runs in stage 4.3 and Phase 5 stage 5.3). *Plan* *K* gains **G7** (`mix-frames.ts`'s two-line comment, a clean-up with G5) and **G8** (the 5 s default unit-test timeout under the full suite's load; proposed: an explicit timeout in the next change touching those test files); the placements of G3 to G8 await the user. *Result* written; *A* and *L* corrected (export mixes in Phase 5 stage 5.3, not 5.4); stage 4.3 gains G3 and G4 as carried criteria. Architecture §4 and §10.4 as built, the architecture-docs callout, the glossary (*Mixer*, *Mix feed*), the test instructions (*Audio tests*), AGENTS.md, the roadmap, and [Phase 5](phase-5-playback-and-export.md) stages 5.1 to 5.3 updated. |
| 2026-12-10 | **Stage 4.2 Complete.** The user pushed sessions C1 to C6 (`861ba66` to `371ade5`) with the documents as `69b7b07` (`origin/main` = HEAD), reported CI's run of `69b7b07` green (no run id given), and confirmed the placements of G3 to G8 as proposed ("ok" to the Orchestrator's recommendation): G3 and G4 in stage 4.3's criteria (G4 earlier if a change touches `mixer.ts`); G5 and G7 one clean-up; G6 a known limit; G8 an explicit timeout in the next change touching those test files. The Planner checked every exit criterion on disk at `69b7b07` (*Result*, *Closing*); *Plan* *K* annotated. AGENTS.md (*Current phase*) and the roadmap updated. |
| 2026-12-10 | **Stage 4.3 Planned** with its file-level plan (*Plan* *A* to *O*: the mix ring RB, the processor PR, the feeder FW, seek SK and plan changes PL, the host HO and the transports TR, the playground PG and the fixture FX, tests PT, lint LR; sessions C1 to C8, R, U, P; C8 owns the gate). **Q4.20** (the plan and its public additions to `audio`'s root), **Q4.21** (COOP and COEP headers in the playground's Vite configuration), **Q4.22** (the playground declaring `audio`; the worklet module through `?worker&url`), **Q4.23** (the 20 s tone, made alone at 96 kbit/s), and **Q4.24** (how "without dropouts" is shown) opened, each with a recommendation. Session C1 (stage 4.2's G4, G5, and G7, inside `audio`) needs no answer. The stage gains *M*'s criteria; no ADR (*A*). The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. |
| 2026-12-11 | **Q4.20 to Q4.24 answered by the user, all as recommended:** Q4.20 (a), stage 4.3's plan and its *B* accepted as written; Q4.21 (a), COOP `same-origin` and COEP `require-corp` on every response of `vite` and `vite preview` in the playground's `vite.config.ts`, the fallback tested by `page.route` stripping, no Playwright configuration change; Q4.22 (a), the playground declares `@moviemaker/audio` (manifest, tsconfig reference, the lockfile's workspace link) and loads the worklet through `?worker&url` with a local `declare module`; Q4.23 (A), `audio-aac-stereo-20s` made alone through the generator's filter, every committed fixture unchanged; Q4.24 (a), automated checks on both transports plus session U. **Stage 4.3 In progress**, no session started, every session unblocked. *Plan*'s heading, the "Not checked" paragraph, *A*, *B*'s heading, PG1 to PG3, FX1, FX2, LR2, *K* (the *Needs* cells; the configuration files the answers approve, edited by session C6 alone: the playground's `vite.config.ts`, `package.json`, `tsconfig.json`, and `pnpm-lock.yaml`'s workspace link; any other configuration change stops for the user), and *M* amended; §4 records the answers (no ADR). The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. |
| 2026-12-11 | **Stage 4.3 sessions C1 to C8 committed locally** (recorded 2026-12-14, after the interruption), not pushed: C1 `642c4aa` (MX9, G5, G7), C2 `3982125` (the mix ring), C3 `1a5f93a` (the processor and protocol), C4 `c2a5049` (the feeder), C5 `af4e96e` (the host and the root's exports), C6 `3b84cfd` (the playground's worklet, feeding worker, hook, and the approved configuration; extra file `mix-preview-shared.ts`); C6 stopped on `capabilities.spec.ts` expecting `crossOriginIsolated` false, and the user approved `d4a5ca6` (expect `true`) and `d0afabc` (stage 4.2 G8's explicit timeouts); C7 `18ffa49` and `5a4f228` (the 20 s tone fixture, the generator's filter, the specs counting 16 fixtures); C8 `588a3e0` (the test tap, `mix-preview.spec.ts`, 9 tests). PG3's check passed in Chrome 158 (the Coder's). **The Coder's gate on `588a3e0`:** 113 files, 9 084 unit tests; headless 268 passed, 2 skipped, 2 failed (the shared transport's 15 s tone, 33 216 frames missing, and the dependent group check), the nine passing on a re-run; headed 270 passed and 2 skipped. A later investigation under artificial CPU load saw the feeding worker's timer gaps of 50 to 170 ms and `Blob.arrayBuffer` calls up to 143 ms; no conclusion recorded, no fix. |
| 2026-12-14 | **Stage 4.3 resumed after an interruption** (the document still said no session had started). The Coder's fresh gate at `588a3e0` on a busy machine: `pnpm typecheck`, `pnpm lint`, `pnpm format:check` exit 0; 113 files, 9 084 unit tests; three full headless runs, each 272 tests (90 + 22 + 160), 270 passed and 2 skipped, none flaky, `mix-preview.spec.ts` passing every time; headed not repeated; two untracked diagnostic files removed. *Plan* *K*'s rows C1 to C8 marked done, R's annotated; *O* notes G8 done by `d0afabc`; *Result* written (sessions, configuration, both gates, D1 to D6, and **G1**, the load finding, open with options (a) more priming or read-ahead, (b) less blocking on the feeder's read path, (c) a known limit, recommended: investigate first under a CPU burner, no threshold change). R, U, and P not done. AGENTS.md and the roadmap are left for a later step. |
| 2026-12-15 | **Stage 4.3's G1 resolved by the user's choice (c):** a known limit of a loaded machine, the test's thresholds kept (`framesMissing` 0 after priming), no code change. The investigation's facts (the Coder's report, factual; no fix prototyped; the repository unchanged), recorded in *Result*: 115 valid runs under CPU load (up to 28 burners, headed and headless, both transports), none with a missing frame; 10 invalid or unfinished (an `AudioContext` clock stall of about 8 minutes in set m1, two `page.goto` timeouts, one interrupted headed run; the causes listed number 12, not reconciled); worst stalls 125 ms (worker timer), 111 ms (`Blob.arrayBuffer`), 117 ms (a fill), against a ring level of at least 700 ms after priming; the gate's 0.692 s loss would need about 1.7 to 2.2 s without delivery, not explained, a whole-process or audio-clock stall not ruled out. Reopens on a recurrence on a quiet machine or a recorded feeder stall longer than the ring's margin. *Plan* *K* (C8 and R rows) and *N* (a line for G1) annotated; [Phase 9](phase-9-android-app.md) stage 9.5 gains the feeder's margin on the devices. Next: R in a fresh clone (at least 20 mutations; it still judges G1 and the evidence), U, P; the push is the user's. AGENTS.md and the roadmap updated. |
| 2026-12-15 | **Stage 4.3 review R done; G1 reopened; session C9 approved.** R, a fresh clone of `588a3e0` (the Reviewer's notes): install, typecheck, lint, format exit 0; 113 files, 9 084 unit tests; headless 268 passed, 2 skipped, 2 failed: G1 recurred (the shared tone, 16 384 frames missing, about 0.34 s, at about 45 % CPU, and the dependent group check), the nine `mix-preview.spec.ts` tests passing on a re-run; no hard violation; 51 mutations, 49 killed, **P3** and **F6** surviving; three test files import root exports from their modules; the attacks written, not run. R's analysis: the smallest margin is the priming, 9 600 frames (200 ms), not the 700 ms *Result* used; the worst measured fill and read are about 0.6 of it; a hypothesis on 33 216 frames recorded as unproven. **The user reopened G1 and approved C9 ("C9 full")**: the priming raised to the whole read-ahead (48 000 frames, 1 s), the refill's wake stated, tests for P3 and F6 and the amended priming, the test imports fixed, the spec's thresholds unchanged; C9 owns the gate (three full headless runs); then R2 (at least 10 mutations, R's attacks, a CPU-burner stress if feasible), U, P. *Plan* SK3 and SK4 amended (before: a priming of 9 600 frames, 200 ms; fills of at most half the read-ahead, the Planner's choice, keep buffer sizes) and FW2 (the wake: with `'port'` on `position` and `returned`, as built; with `'shared'` the 10 ms timer, unchanged, no protocol change, so no question raised); PR3's and the carried criterion's wording corrected from R (no rule changed); *K* (rows C4, C8, R annotated; rows C9 and R2 added; U after C9; P after R2 and U), *L*, *M*, and *N* (G1 rewritten with the 200 ms margin; a seek's longer silence) amended; *Result* (G1 reopened, R's review, the remaining work), the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. [Phase 9](phase-9-android-app.md) stage 9.5's feeder-margin criterion stays. |
| 2026-12-15 | **Stage 4.3 session C9 committed and review R2 done; G2 opened; session C10 approved.** C9 `a23906a` (local, not pushed; four files of `audio`): the feeder primes the whole read-ahead. The Coder's gate on it: typecheck, lint, format exit 0; 113 files, 9 094 unit tests; three full headless runs and one headed, each 270 passed and 2 skipped. R2, a fresh clone of `a23906a` (the Reviewer's notes): the same gate, two full headless runs passing; a stress run under 12 CPU burners (CPU 81 to 96 %): the shared tone passed (G1's symptom absent), the port tone failed the quanta comparison (30 against 2, `framesMissing` 0), racy by construction (**G2**), and the dependent group check in consequence; the end of the range shown to always announce `primed` (31 throwaway cases); F6 equivalent, accepted; every changed expectation follows the amended rule, none loosened; 26 mutations, 19 killed, 2 timed out, 5 survived (N2, N25 equivalent; N5, N11, N18 test gaps); 15 attacks passed. **The user approved session C10** ("C10 yes"): tests only, `mix-feeder.test.ts` killing N5, N11, N18, and the quanta comparison bracketed in `mix-preview-check.ts` and `mix-preview.spec.ts`, the tolerance kept at 2; being implemented; its gate a separate step; then U, then P. G1 stays open, to be watched in CI. *Plan* *K* (rows C9 and R2 annotated; row C10 added; U after C10's gate; P after C10's gate and U), *L*, *M*, and *N* (G2) amended; *Result* (C9, its gate, R2, G1's status, G2, the remaining work), the handoff and its starting prompt, AGENTS.md (*Current phase*, *Definition of done* step 3's count), and the roadmap updated. |
| 2026-12-15 | **Stage 4.3 sessions C10, C11, and C12 committed locally, tests only; G2 resolved; G3 found; C12's gate passed.** C10 `790cbee` (`mix-feeder.test.ts`, `mix-preview-check.ts`, `mix-preview.spec.ts`: tests for N5 and N11, N18 judged equivalent, the quanta comparison bracketed); C11 `c7e1b91` (the two playground files: bracketed increments, the start offset cancelling, the tolerance still 2); C12 `322b47a` (the same two files, a line of work the user approved): **G3**, Chrome's context clock jumping 4 or 8 quanta right after a context's first quantum (3 of 12 standalone runs, port transport), so the processor's `position` lags the context time by whole quanta from the anchor on; the audio correct; `compareTap` now places each window at one whole-quanta gap, the same for every window of a test, bit-exact, with non-vacuity shown. HEAD `322b47a`, fourteen commits on `69b7b07`, none pushed. **C12's gate (the Coder's):** typecheck, lint, format exit 0; 113 files, 9 096 unit tests; three full headless runs (the third re-run in full after a machine suspend) and one headed, each 270 passed and 2 skipped; 12 standalone runs and 3 under 6 CPU burners passed. G1's symptom absent since C9; its closing rule (closed on CI's green run of the pushed head if no full run has missed a frame) awaits the user. G3's consequence for the anchor proposed for stage 4.4's plan, for the user's confirmation; PR6 annotated, not amended. *Plan* PR6, PG6, *K* (rows C10 to C12, U with *Session U's procedure*, P), *L*, *M*, and *N* (G2, G3) amended; *Result*, stage 4.4 (its input), the handoff and its starting prompt, AGENTS.md, and the roadmap updated. Next: session U, step P, the push. |
| 2026-12-16 | **Stage 4.3 session U done and step P done; stage 4.3 Implemented, not Complete.** **U** (the user's report; the Planner heard nothing): Google Chrome 158.0.8127.109 on Windows, the laptop's speakers, the dev server, the shared transport: the 20 s tone continuous and faded in and out, no click, gap, or crackle reported; dragging *Time* had no effect on the sound; the seeks to 12 s and to 0 resumed cleanly after a short silence; the port transport and the crossfade not tried by hand; the worklet loaded on the dev server (C6's dev-server check recorded), no console error reported. **The user confirmed** G1's closing rule (closed on CI's green run of the pushed head, provided no full run has missed a frame; G1 now "fix in place, to be closed on CI's green run") and G3's placement (stage 4.4's plan re-takes the anchor and amends PR6). **P:** every exit criterion of the stage and of *M* checked on disk at `322b47a` (*Result*, *Step P*): all hold, the listening one as far as this stage can (the port transport not heard), but CI's run of the pushed head; the cost of `mix` (8.8 to 18.5 µs mean per 128-frame call against 667 µs) and the context's state recorded from C12's gate reports; N18 judged equivalent by reading; stage 4.2's G3, G4, G5, and G7 closed (RB3, PR4, MX9, `audibleFrames`); R's and R2's judgement items placed as proposals (multi-line comments a clean-up in the next change touching their files; `createHostWithNode` and the spec's 128-frame quanta known limits), awaiting the user. *Plan* PR6, PT6's wording, *K* (rows U and P, its closing note, the procedure), and *N* annotated; stage 4.4's input marked confirmed, with the latency finding. Architecture §3, §4, §10.3, §10.4, §13.5, and §14.2 as built; the architecture-docs callout; the glossary (*Preview host*, *Mix ring*, *Epoch*, *Priming*); the test instructions (*Audio tests*, *Media tests*); AGENTS.md; the roadmap; [Phase 5](phase-5-playback-and-export.md) stages 5.1, 5.2, and 5.4; [Phase 6](phase-6-desktop-shell.md) stage 6.1; [Phase 9](phase-9-android-app.md) stage 9.5 updated. Next: the user commits the documents, pushes the fourteen commits, and reports CI. |
| 2026-12-16 | **Handoff cleaned** (documents only): §7 holds one current handoff and one starting prompt; the superseded state, next-step, and starting-prompt entries (2026-12-11 to 2026-12-15) and the bullets that served stage 4.3's sessions removed (this log, *Plan*, and *Result* keep them); read-first, gate, and stop bullets written for the closing and stage 4.4's plan. Stage 4.3's *Step P* table re-read: it covers every criterion of the stage and of *M*. |
| 2026-12-16 | **Stage 4.3 Complete** (closing). The user pushed the stage's fifteen commits (`642c4aa` to `322b47a`: sessions C1 to C12, C7 in two commits, and `d4a5ca6` and `d0afabc`, approved by the user; the "fourteen" of earlier entries miscounted) with step P's documents as `779f143` (`origin/main` = HEAD), reported CI's run of that head green (no run id given), and confirmed the placements of R's and R2's code-quality notes as proposed (the multi-line comments of `mix-ring.ts`, `mix-protocol.ts`, and `mix.worklet.ts` a clean-up in the next change touching each; `createHostWithNode`'s swap and the spec's 128-frame quanta known limits). The Planner checked on disk (*Result*, *Closing*): `322b47a` an ancestor of `origin/main`; `779f143` changes only documents and instruction files, nothing in `packages/`, `apps/`, `tools/`, or any configuration; the *Step P* table's criteria spot-checked again at HEAD. **G1 closed** by CI's green run under the rule the user confirmed; **G3** placed in stage 4.4's plan (confirmed). §2, the status line, *Plan* *K*'s closing note, *Result* (G1, the remaining work, the *Step P* table's CI cells, the code-quality notes, *Closing*), and the handoff and its starting prompt (now for stage 4.4's plan) updated; AGENTS.md (*Current phase*, stage 4.3's history compressed), the roadmap, and [Phase 9](phase-9-android-app.md) stage 9.5's G1 note updated. No build run. |
| 2026-12-16 | **Stage 4.4 Planned** with its file-level plan (*Plan* *A* to *O*: anchors AN, with PR6 amended as AN1 for G3; the clock CK and its fallback FB; drawing at the clock DR and late frames LF; the sync test pattern SP and the measurement MS; tests CT1 to CT7; lint CL; sessions C1, U1, P1, C2 to C5, R, U2, P; C5 owns the gate). Grounded in the code at `779f143` and in the W3C Web Audio draft (through Context7), MDN, and Chrome for Developers, checked 2026-12-16; what could not be checked is listed as measurements (C1, U1, U2). **Q4.25** (the plan and its public additions to `audio`'s root), **Q4.26** (the clock in `audio`, `app-state`, or the playground), **Q4.27** (G3: an anchor at every jump), **Q4.28** (the latency from `getOutputTimestamp()` alone, or with `outputLatency`, or a user setting), **Q4.29** (the *Play* stepper kept beside *Play in sync*), **Q4.30** (a late frame: never asked for, counted past 45 ms), **Q4.31** (the sync pattern built on the page from the committed tone), **Q4.32** (the offset measured automatically and by the user with a phone camera), **Q4.33** (resume as a seek), and **Q4.34** (hold, then the system clock after 2 s) opened, each with a recommendation; no session starts before the answers. The stage's two exit criteria unchanged; *K* adds criteria for the user's acceptance (Q4.25). Carried items given dispositions (*L*). The glossary gains *Preview clock* and *Output latency*; architecture changes proposed for step P (*O*), not applied. The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-16 | **Stage 4.4's plan finished** (documents only; the drafting run had ended without a report). The plan re-read against the code at `779f143` and corrected: `nextPlayTime(t, duration)`; the DOM library's optional `AudioTimestamp` fields (CK2); AN1's wording on calls that do not mix (a call without output while playing yields a `'jump'`, not a `'start'`); CT7's jump formula generalised and `counters()` returning the anchors (C5 changes `mix-preview-check.ts`); C1 needs an accessor in `mix-preview-check.ts` for the session (*I*, *J*); DR3 switches the *Fixture* select to `media-plan`; *M* gains the rollover's stale-anchor case. The W3C draft (17 November 2026), MDN, and Chrome for Developers re-fetched: facts confirmed, the W3C `currentTime` text (uniform one-quantum increments) and `AudioPlaybackStats` recorded, three items marked not re-fetched. Q4.28 gains ADR-0008's reading. The glossary's *Preview clock* and *Output latency*, which the previous entry named but which were not written, added. The handoff (one state, one next step: the user answers Q4.25 to Q4.34, one starting prompt), AGENTS.md, and the roadmap made consistent. No build run. |
| 2026-12-16 | **Q4.25 to Q4.34 answered by the user, all as recommended:** Q4.25 (a), stage 4.4's plan, its *B*, and *K*'s criteria accepted as written; Q4.26 (a), the clock in `audio`'s root; Q4.27 (A), a `'jump'` anchor at every context clock jump (G3), PR6 amended as AN1; Q4.28 (a), the heard frame from `getOutputTimestamp()` alone, latencies recorded, never added, **standing with MS3's stop** (if U1 shows `contextTime` leaving out the latency, the question returns to the user, at P1); Q4.29 (a), the stepper kept beside *Play in sync*; Q4.30 (a), one render in flight, late past 45 ms, counters only; Q4.31 (A), the sync pattern built on the page; Q4.32 (a), the offset by the spec, U1, and U2; Q4.33 (a), resume as a seek; Q4.34 (a), hold, then the system clock after 2 s. **No ADR** (Q4.26, Q4.28, Q4.34: ADR-0008's clock unchanged, its bullet read as deciding the clock, not a formula). **Stage 4.4 Accepted; In progress**, no session started; the user asked for the documents to be committed and for sessions C1 and C2 to run, C1 then C2, each its own local commit, U1 the user's hand run after C1. The criteria's note, *Plan*'s heading, *A*, *B*'s heading, CK3, *I*, and *O* amended; §4 records the answers. The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-16 | **Stage 4.4 sessions C1 and C2 committed locally**, not pushed, on the documents commit `c16fd7a`: C1 `1ea3be9` (the clock probe hook `moviemakerPlayground.clockProbe.sample` and `preview-clock.spec.ts`, 5 tests; the Coder's runs `5 passed` headless and headed; the `media` project 165 tests, `pnpm test:golden` 277 listed with 2 skipped) and C2 `5605254` (AN1 to AN5: `'start'` and `'jump'` anchors, `anchors()`, `anchorJumps`; `--project audio` 748 tests, the Coder's). *Result* written: C1's muted values (Chrome 158 on Windows: `outputLatency` 0 only for about the first 0.5 s, then 0.032 or 0.04 s; output timestamps advancing every 19.9 ms; the median of `currentTime − contextTime` at or above `baseLatency + outputLatency`; the rate within 59 ppm over 10 s; `playbackStats` present); no MS3 stop. **D1** (C2 carried `index.test.ts`'s two key-list literals, the Orchestrator's decision) and **D2** (the host's stats read at the probe's start and end) for the user to accept as recorded items; **G1 to G9** with proposed placements (G9: CT6's *fallback* case cannot pass as planned; P1 amends it once the user confirms). **MS3's first rule judged on the medians** (G2), an amendment for the user to see. The *Input*, *Not checked*, the gate's paragraph, *C*, CK2, MS1, CT3, CT6, *I*, *J*, *K*, *M*, and *Session U1's procedure* (checked against the code at `5605254`; a port run and an optional minute added) amended. Next: U1 by the user, then P1, then C3. The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4 session U1 done by the user and step P1 done** (documents only; the C1 and C2 record committed as `7ab33dc`). **U1:** the dev server, Google Chrome 158.0.8127.109 on Windows, the laptop's speakers (default device), the isolated page, two 10 s probes about 2 s after **Play audio**, shared then port: `baseLatency` 0.01 s and `outputLatency` 0.048 s on both; the median of `currentTime − contextTime` 58.431 and 58.374 ms against 58; refresh 19.9 ms; age at most 10.35 ms, down to −0.09; rates +3.07 and −17.3 ppm (`currentTime`), +2.38 and −3.87 ppm (pairs); no underrun, `framesMissing` 0, `anchorJumps` 0, the anchor {0, 0}; the minute (G5), headphones, and Bluetooth not run; nothing else heard and no console error reported; whether the tone was heard cleanly not reported. **P1:** MS3's rules, judged on the medians, applied: **no stop** (per read, as first worded, rule 1 would trip on the minima, 47.6 and 47.4 ms); **Q4.28's condition not met**: `contextTime` includes the 48 ms of output latency (a `contextTime` leaving it out would give about 10 ms), so **CK3 confirmed** and Q4.28 (a) stands. G3 (C1's isolated-against-stripped `outputLatency`) did not recur, recorded only; no context clock jump seen in these two runs, not proof it never happens. **CT6's fallback case amended for G9** at the brief's word (the context suspended through the hook; DR7 gains `suspendContext()`, a playground test hook, for C4; the case C5's; no name in *B*), G9's placement still the user's. *Not checked*, CK2, CK3, MS3, MS4, DR7, CT6, *I*, *K*, *M*, *Session U1's procedure*, and *Result* annotated; D1, D2, and G1 to G9's placements still await the user. Next: C3. The handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4: the user's confirmations; session C3 started** (documents only; U1 and P1's record committed as `cbe6525`). The user confirmed every recorded item as proposed: **D1** and **D2** accepted as recorded items; **G1** and **G8** to C3 (CT3's cases); **G2**, MS3 judged on the medians; **G3** and **G4** recorded only; **G5**, the minute-long drift run, stays optional; **G6** and **G7** known limits; **G9** as applied (CT6's *fallback* case suspends the context through the hook, no public addition; the alternative, the clock learning that the processor stopped, not taken). The user also reported what he heard in U1: **a clean tone, on the laptop's speakers** (before: "not reported"). The user gave the go-ahead for **session C3**, now in progress (the Coder commits it locally when done). *Result* (the deviation and gap headings, G2, G9, a confirmations bullet, U1's hearing, the MS3 note, *Remaining*), *Plan*'s heading, MS3, CT6, *I* (and its P1 and C3 rows), *M* (G9), the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No rule changed. No build run. |
| 2026-12-17 | **Stage 4.4 session C3 recorded; C4 started** (documents only, uncommitted; the previous step's documents kept). **C3** `cf4a836` ("Phase 4 stage 4.4 C3: the preview clock", local, not pushed; four files of `packages/audio/src/`: new `preview-clock.ts` and `preview-clock.test.ts`, `index.ts`, `index.test.ts`): CK1 to CK10 and FB1 to FB3, `createPreviewClock` and `mixFrameAt`, the root exporting exactly *B*'s new names (`MixPreviewAnchor` re-exported from `./mix-protocol`). **The Coder's checks:** typecheck, lint, format exit 0; `--project audio` 840 tests in 10 files (748 in 9 before); `pnpm test` 114 files, 9 226 tests, first run, no timeout; 38 hand-made mutations, 3 surviving at first and killed by added tests; no Playwright run (C5 owns the gate). The Planner checked the exports in `index.ts` and each of the Coder's readings in `preview-clock.ts` and wrote them into *Plan* *D* as amendments marked "C3, 2026-12-17" (CK5, CK6, CK8, CK9, CK10, FB1, FB2), for the user to see; no rule's intent changed, no name added to *B*. **D3** (the defaulted `options = {}` parameter), **G10** (`'ended'` not a latch for a read at an earlier instant), and **G11** (after a fall, sparse reads step ahead by the time since the limit) recorded with proposed placements, none blocking. *B*'s note, *I* (C3 done, C4 in progress), *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4 session C4 recorded; C5 next** (documents only, uncommitted; the previous steps' documents kept). **C4** `96082f0` ("Phase 4 stage 4.4 C4: the sync driver, hook, and test pattern", local, not pushed; ten files of `apps/playground/src/`, +1 447 −17, all in *I*'s C4 row): the driver (`sync-play.ts`), the hook `moviemakerPlayground.syncPlay` with `suspendContext()` and *Play in sync* (`sync-check.ts`, `app.tsx`), the drawn `white` and `black` pictures, the sync and silent plans (`mix-preview-check.ts`), the render delay (`engine.worker.ts`, `engine-view.tsx`). **The Coder's checks:** typecheck, lint, format exit 0; `--project playground` 12 files, 171 tests; the headless smoke of `playback.spec.ts`, `mix-preview.spec.ts`, and `preview-clock.spec.ts` 21 of 21, three times; *Play in sync* on a throwaway build, headless and headed: about 57 renders a second, all answered, none late without the delay, flash offsets 8.2 to 14.3 ms at the mean, `'system'` at a ratio of 1.0000, no console error; `pnpm test`, `pnpm test:golden`, and the gate not run (C5's). The hook checked by the Planner in `sync-check.ts`. **LF2 and SP3 amended** to the Coder's two corrections of the first draft (a tick behind the clock posts nothing, `behindClock`; only frames posted while the clock runs count towards the flash offsets: as first worded, SP3 gave flash 0 −1 190.8 ms and would have broken CT6's ±45 ms mean), marked "C4, 2026-12-17", for the user to see. **CT6 amended for C5**: the rate window from 2 s after the first `'running'` read (the 0.2 % tolerance unchanged; G13), the cases polling `read().state` (G14), the late-frames case asserting some frames late, not all (the lead adapts) and its reset bound read as two bounds, the fallback case's hook as landed. **D4** (`'silent'` built in `mix-preview-check.ts`), **G12** (a page's first start holds 1.23 to 1.25 s against FB2's 2 s), **G13** (the start-up transient), **G14** (`started()` before the clock runs), and **G15** (G3 seen again) recorded with proposed placements; with C3's D3, G10, and G11 they await the user, none blocking C5. *Session U2's procedure* written from the code at `96082f0` (to be run after C5 and R). DR7, *I*, *M*, *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4: the user's confirmations and option (A); C5 part A in progress** (documents only, uncommitted; C3's and C4's record committed as `cc219ff`; C5 part A's uncommitted spec edits not touched). The user confirmed **D3**, **G10**, **G11** (C3's) and **D4**, **G12** to **G15** (C4's) as proposed. C5 part A's diagnosis on `cc219ff` (the Coder's) found three spec-side failures of `preview-clock.spec.ts`, none in the clock: the **seek case** (a hold read at `now` 0.6 to 16.8 ms above 12 s in 8 of 10 case-runs, the driver's lookahead read having raised the floor; a plan inconsistency of CK4 and CT6 with FB1 as built and DR1); the **monotonic check** on the page sampler's reads (CK5's floor binds only reads at or after its instant; the spec now checks the driver's posts); and **"the groups ran every case"** (per-worker counters, true only when no case fails). **The user chose option (A)** for the seek case: the spec judges a read before the first `'running'` against `[from, from + leadMs × 1 000 + one sampler interval]` and prints `leadMs` and the anchors; **CK4, FB1, and CT6's seek case amended "C5, 2026-12-17"; this weakens one assertion**, at the user's choice; the clock unchanged (option (B) not taken). A hold about 590 ms above 12 s, seen once under load, is unexplained, attributed to load, and fails the window. CT6's monotonic check and last case annotated; DR7, CT6, and *M* annotated for the confirmations; *I*'s C5 row split into part A (the specs) and part B (the gate). *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4 session C5 part A recorded; part B (the gate) running** (documents only, uncommitted; the previous steps' documents kept). **C5 part A** `220e0ec` ("Phase 4 stage 4.4 C5 part A: clock specs", local, not pushed; `mix-preview-check.ts` +4, `mix-preview.spec.ts` +41, `preview-clock.spec.ts` 891 changed): CT6's twelve new cases, six per transport (the sync pattern, a plan with no audio in `'audio'` and `'system'` modes, late frames, seek and resume, the fallback), and CT7 (`gapQuanta` against the `'jump'` anchors). Counts (the Coder's `--list`): the `media` project 177, all projects 289 in 15 files (277 before). **Runs of record** (the two specs, 26 tests): r1 to r3 headless 26 passed each, headed 26 passed; part A's draft runs h1 to h3 and n2 failed, n1 and n3 passed, recorded as not of record. All values recorded in *Result* (rates within 19 ppm; flash offsets 9 to 10 ms at the mean, at most 25.4 ms; seek and resume holds within option (A)'s window; falls at the hold limit; `anchorJumps` 0 to 6 in the sync pattern, CT7's gaps 0; one underrun of about 9 ms per pattern run). **Two spec defects fixed in part A:** the fallback case's resume (the host's `play()` waits 1 000 ms, `MIX_HOST_RESUME_TIMEOUT_MS`, and Chrome took 0.86 to 1.8 s to resume; the spec retries up to 10 s and records `resumeMs`), and the resume hold (a `'paused'` read before the clock started): **D5, the resume hold's judgment weakened as option (A) weakened the seek's, without the user's prior word, for the user to ratify**; CT6's resume and fallback wording amended or annotated "C5, 2026-12-17". **G16** (a real resume can take as long as the host's own wait, so the host can refuse a play that the next call finds running) proposed with two placements for the user: a known limit in *M*, or a criterion of [Phase 5](phase-5-playback-and-export.md) stage 5.2's controller. *I* (C5 part A done; part B over `220e0ec`, running since 2026-12-17), *K*'s count note, *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated; AGENTS.md's counts left to step P. No build run. |
| 2026-12-17 | **Stage 4.4: C5 part B's first gate stopped; the driver fixed (`ae37a46`); the gate re-running** (documents only, uncommitted; the previous steps' documents kept, C5 part A's record checked and not duplicated). **The first gate, over `220e0ec`** (the Coder's): typecheck, lint, and format exit 0; `pnpm test` 115 files, 9 267 tests; 289 listed in 15 files; golden1 287 passed and 2 skipped; **golden2 failed** `preview-clock.spec.ts:569` on the shared transport, "posted times that did not increase" (`[121664]`), with the last case in consequence: a driver ordering assertion, so the gate **stopped** (no third run, no headed run). `framesMissing` and `gapQuanta` 0 throughout (G1 not reopened). **Root cause** (the Coder's harness): DR1 posts `clock.read(now + lead).t` and DR2's lead can shrink between two ticks by more than the clock advances (1 to 8 µs back at the 8th post, idle; about 33 ms back, twice, as the lead decays about 50 ms a tick after a render delay); before the fix 3 bad runs in the 150-run sets without the delay (shared idle 2, port under load 1) and 12 of 12 with it on each transport. **The fix** `ae37a46` (C4's `sync-play.ts` and `sync-play.test.ts`, local, not pushed): the driver keeps `latestPostedT` and holds a tick whose time is earlier (counted in `holds`; a skipped answer does not clear it, a restart does); no public name; seven unit cases (`--project playground` 178 in 12 files); the two clock specs 26 passed three times headless and once headed; the harness 0 bad in every set. **DR1, LF2, and CT5 amended "C5, 2026-12-17"**; CT6's posts check annotated, unchanged. **D6** (the C4 fix, a code commit no row of *I* foresaw) for the user to accept; **G16**'s placement proposed as both a known limit in *M* and a [Phase 5](phase-5-playback-and-export.md) stage 5.2 criterion (the controller retries when the context is not running after a resume), not decided; D5 still awaits the user. **C5 part B re-running the gate from the start over `ae37a46`** (the Coder's). *I* (its note, C5 part B's and R's rows), *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-17 | **Stage 4.4: the gate of record passed, review R done, R's remediation committed; U2 next** (documents only, uncommitted; the previous steps' documents kept). **The gate of record over `ae37a46`** (C5 part B, the Coder's): `pnpm typecheck` and `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 115 files, 9 274 tests; 289 listed in 15 files (90 + 22 + 177); three headless `pnpm test:golden` runs each 287 passed, 2 skipped, 0 failed, 0 flaky (237, 257, 250 s), and one headed run 287 passed, 2 skipped (310 s); no stop condition (`framesMissing` 0 in all 28 readings of each run; `gapQuanta` 0; no fall on a first start; every hold inside its window); values in *Result* (rates −54.6 to +1.9 ppm; flash offsets 7.8 to 11.0 ms at the mean, at most 26.4 ms; click to `'running'` 146 to 580 ms, the first gate's 1 349 ms not recurring). **Review R** (the Reviewer's, a fresh clone of `ae37a46`): install, typecheck, lint, format exit 0; 115 files, 9 274 tests; one headless browser run 287 passed, 2 skipped; CL1, CL2 empty diffs; PR2, PR3, CK10 by reading; 57 mutations, 52 killed, P2 equivalent, H4, S8, C18, C22 test gaps; S1, S3, S4 hard (minor), S2, S5, S6 judgement; notes on DR4 (play after awaits in the click's handler, as stage 4.3's *Play audio*; U2 shows it) and ADR-0008 (`outputLatency` recorded, not added: Q4.28 (a), no ADR). **R's remediation** `561aafa` (the Coder's, local, not pushed; 5 test files, +56 −13, the specs' changes comments only): TG1 to TG4 each passing on the original and failing on its mutant, the 12 spec comments' tags removed, S2 fixed, S3 retitled; 9 278 tests in 115 files; one headless browser run 287 passed, 2 skipped; no headed run. For the user, none blocking U2: D5, D6, G16, S5 and S6 (proposed: known limits), and whether the remediation's one headless run suffices (proposed: yes). *Plan*'s heading, *I* (C5 part B and R done, a row for the remediation, U2 to be run now), *Session U2's procedure* (checked again at `561aafa`; step 3's no-sound case), *K*, *O* (step P's list completed from R: §10.3's sentences and paragraph, §10.4, AGENTS.md's counts, the test instructions), *Result*, the status lines, §2, the handoff and its starting prompt, AGENTS.md (*Current phase*), and the roadmap updated. No build run. |
| 2026-12-18 | **Stage 4.4 Implemented, not Complete: U2 done by the user, step P done** (documents only, uncommitted, on `bbf8665`; no build run). **The user's answers, all as proposed:** D5 ratified; D6 accepted; G16 placed as a known limit in *M* and a [Phase 5](phase-5-playback-and-export.md) stage 5.2 criterion (the controller retries when the context is not running after a resume); S5 and S6 known limits, titles unchanged; the remediation's one headless browser run enough for its comment-only spec edits. **U2** (the user's report, nothing else): on the dev server, Google Chrome, the laptop's speakers, "the beep and flash are in sync". **The offset (the exit criterion), as measured on the development machine:** (1) inside the page, the clock's own flash-to-beep account (SP3) in the gate of record over `ae37a46`, both transports, four runs: mean 7.8 to 11.0 ms, at most 26.4 ms, picture after sound, leaving out the display's and the speakers' own delays; (2) U1 (2026-12-17): `baseLatency` 0.01 s and `outputLatency` 0.048 s, whose 58 ms Chrome's `contextTime` already includes (median `currentTime − contextTime` 58.4 ms), so the clock counts it once (CK3); (3) U2: perceived in sync by the user. **The camera measurement (MS4, U2's steps 4 and 5) waived by the user on 2026-12-18**: he could not count the frames of a phone video; no end-to-end figure in milliseconds exists for this machine. Not reported from U2: the runs' JSON, Chrome's version, the transport, the port transport (stage 4.3's carried step 6), the crossfade (its step 7), a hidden tab, headphones, console errors. **Step P:** every exit criterion checked on disk at `bbf8665` (the code at `561aafa`; *Result*, *Step P*): all hold, the first and *K*'s last with the waiver, *K*'s CI clause pending; PR7 confirmed (`mixer.ts`, `mix-frames.ts`, `mix-ring.ts` unchanged since `779f143`). Recorded: G16, S5, S6, and R's DR4 note in *M*; stage 4.3's hand checks and U2's optional steps as known limits with proposed homes, **for the user to place** (*L*, *M*); G12's first start placed in [Phase 9](phase-9-android-app.md) stage 9.5. *O* applied: architecture §3, §4, §8.2, §10.3 (rewritten as built: the clock in `audio`, the heard frame from `getOutputTimestamp()` alone, latencies recorded, ADR-0008's bullet read as deciding the clock; the processor's clock anchors; holding and the fall to `'system'`; drawing at the clock), §10.4, §13.5, §14.1, §14.2, §15.1; the architecture-docs callout; the glossary (*Clock anchor* added, *Preview clock* widened); the test instructions (*Media tests*, *Audio tests*); AGENTS.md (*Current phase*, *Definition of done*: 9 278 tests in 115 files, 289 browser tests); the roadmap; Phase 5 stage 5.2, Phase 6 stage 6.4, Phase 9 stage 9.5. Stage 4.4 is Complete, and Phase 4 with it, when the user has pushed and reports CI's run of the pushed head green. |
| 2026-12-18 | **Stage 4.4 Complete; Phase 4 Complete; the document not archived** (documents only, uncommitted, on `5abf084`; no build run). **The user's report:** every commit pushed and CI's run of the pushed head green (no run id given). **Checked on disk:** `origin/main` = HEAD = `5abf084`, the tree clean; `561aafa` an ancestor; nothing in `packages`, `apps`, `tools`, or any configuration changed after `561aafa`, so CI ran the code of `561aafa` and step P's verdicts stand; thirteen commits `779f143..5abf084`, seven of code and six of documents. *K*'s CI clause met; every exit criterion of stage 4.4 holds, the offset criterion with the user's waiver (*Result*, *Closing*). **Phase 4 Complete:** stages 4.1 to 4.4 Complete; every question of §5 (Q4.1 to Q4.34) resolved. **Not archived:** the five placements proposed at step P (the port transport and the crossfade heard by hand, a hidden tab, wired and Bluetooth headphones, whether the camera waiver covers Electron; *L*, *M*) await the user (§7, *Not placed*); archived when the user has placed them and nothing else is open. Status line, §2, stage 4.4's status, *K*, *Result* (*Step P*'s CI cell, *Closing*, *Remaining*), and §7 (what Phase 4 gives, what it carries, the next step: Phase 5's plan, one starting prompt) updated; AGENTS.md (*Current phase*), the roadmap, and [Phase 5](phase-5-playback-and-export.md) (stage 5.2's input, §6, §7) updated. |
| 2026-12-18 | **The five placements decided; the document archived** (documents only, uncommitted, on `f489d80`, the user's commit of the closing's documents, not pushed; no build run). **The user accepted all five placements as proposed at step P:** (1) the port transport not heard by hand on Windows, a known limit, heard on Android's WebView in [Phase 9](phase-9-android-app.md) stage 9.5; (2) the crossfade not heard by hand, a known limit, heard in [Phase 5](phase-5-playback-and-export.md) stage 5.2; (3) a hidden tab checked in Phase 5 stage 5.2, a minimised Electron window in [Phase 6](phase-6-desktop-shell.md) stage 6.4; (4) wired and Bluetooth headphones in Phase 9 stage 9.5 and, for Electron, Phase 6 stage 6.4; (5) the camera-measurement waiver also covers Electron on the Windows development machine, recorded so in Phase 6 stage 6.4. The two items recorded as not decided stay where they were: the 451-frame onset's cause (Q4.11 (A) stands; its revisit in Phase 9 stage 9.5) and Playwright's autoplay policy (stage 4.4 *Plan* *L*; Phase 5 stage 5.2's DR4 criterion). Checked against this document: every question of §5 resolved; every carried item in §7 has a closing stage, a known limit, or a "next change" home. **Archived** (the banner under the title, as Phase 3's). *Plan* *L* (two rows) and *M* (two bullets), *Result* (*Step P*'s recorded line, a placements bullet, *Remaining*), the status line, and §7 (*Placed*, *Carried*, *Not decided*, the next step; the starting prompt moved to Phase 5 §7) updated; Phases 5, 6, and 9, the roadmap, and AGENTS.md updated. |

## 7. Handoff

*(History: rewritten or updated at every step of stages 4.1 to 4.4; §6 keeps each step. Rewritten
2026-12-18 at Phase 4's closing, and again the same day at its archiving: the five placements
recorded as decided, the next step and the starting prompt moved to
[Phase 5](phase-5-playback-and-export.md) §7, which is now the live handoff.)*

- **State (2026-12-18, Phase 4 Complete and archived).** At the closing, `origin/main` = HEAD
  = `5abf084` (checked), every commit of the phase pushed, and CI's run of that head green, as
  the user reports (no run id given). Stages 4.1 (2026-12-09), 4.2 (2026-12-10), 4.3
  (2026-12-16), and 4.4 (2026-12-18) Complete; Q4.1 to Q4.34 resolved, none with an ADR (§4).
  The closing's documents were committed by the user as `f489d80` (local, not pushed, when the
  archive was written); the archive's documents are uncommitted; committing and pushing both
  is the user's.
- **What Phase 4 gives Phases 5 to 9** (as built; architecture §4, §10, §12):
  - `media`: the `prepared-audio` job kind (decoding through Mediabunny's `AudioSampleSink`,
    the in-house windowed-sinc resampler to 48 kHz stereo, `pcm1` files under `pcm1-` in
    `AppPaths.store('cache')`, a provisional 2 GiB budget, a Web Lock per file read) and its
    reader `createPreparedAudioSource({ access, appPaths })`, `audio`'s `PreparedAudioSource`
    (stage 4.1).
  - `audio`'s root: the synchronous mixer `createAudioMixer` over a `MixSource` (the bus
    clipped, nothing allocated per call once running) and the mix feed `createMixFeed`
    (stage 4.2); the preview host `createMixPreviewHost` with `chooseMixTransport`,
    `defineMixProcessor`, and `startMixFeeder` over the mix ring, shared or by port (stage
    4.3); the preview clock `createPreviewClock` and `mixFrameAt` over the processor's
    `'start'` and `'jump'` anchors (`anchors()`), holding, then falling to the system clock
    (stage 4.4).
  - The playground: cross-origin isolated; its worklet module and feeding worker; *Play audio*;
    *Play in sync* with its driver (`sync-play.ts`, `sync-check.ts`); the 20 s tone
    `audio-aac-stereo-20s`; the specs `prepared-audio.spec.ts`, `mix-preview.spec.ts`, and
    `preview-clock.spec.ts`.
  - Where each is used next: [Phase 5](phase-5-playback-and-export.md) stage 5.1 (the job
    worker's `prepared-audio` jobs, the reader, the feed, the host's creation), 5.2 (the
    playback controller over the clock, replacing *Play in sync*), 5.3 (the export worker's
    `fill` then `mix` per chunk), and 5.4 (export waits for prepared audio);
    [Phase 6](phase-6-desktop-shell.md) stage 6.4 (Electron's acceptance run);
    [Phase 9](phase-9-android-app.md) stage 9.5 (the device numbers).
- **Carried, each with the stage that closes it** (placed by the user; *Result* of each stage,
  stage 4.4 *Plan* *L* and *M*):
  - Phase 5 stage 5.1: Q4.14 (a)'s lock rule revisited with Phase 3 G51; stage 4.1 D3 (the
    app passes only fingerprints it computed).
  - Phase 5 stage 5.2: stage 4.4 G16 (a play retried when the context is not running after a
    resume), G14 (the controller's playing signal is the clock running), and R's DR4 note
    (the play after the click's awaits, in Electron and the WebView); placed 2026-12-18: a
    hidden tab checked by hand, and the crossfade between two videos heard by hand.
  - [Phase 6](phase-6-desktop-shell.md) stage 6.4 (Electron on Windows): the click to the
    clock running and any fall to `'system'` (G12); placed 2026-12-18: the camera waiver
    covering Electron on the development machine, wired and Bluetooth headphones, and a
    minimised window during playback.
  - Phase 9 stage 9.5: stage 4.1 G5 and the prepared-audio budget; Q4.11 (A)'s revisit if a
    device recording shows an undeclared delay longer than a video frame; stage 4.3's feeder
    margin and a seek's silence, and the port transport on the WebView (heard by hand there,
    placed 2026-12-18); stage 4.4 G12 (a first start's hold) and the A/V offset by camera
    (MS4); wired and Bluetooth headphones (placed 2026-12-18); Android A/V sync (Phase 7
    stage 7.5).
  - [Phase 8](phase-8-feature-widening.md): where time-stretch runs (Q8.5).
  - The next change touching each file: stage 4.1 G9 (comments); the multi-line comments of
    `mix-ring.ts` and `mix.worklet.ts` (stage 4.3).
  - Known limits: stage 4.1 G3, G4, G6; 4.2 G6; 4.3 `createHostWithNode`'s swap, the spec's
    128-frame quanta, PL2's gap after an edit, a seek's priming silence, the 2^30 rollover;
    4.4 G6, G7, G9, G10, G11, G13, G14, G15, G16, S5, S6. Stage 4.4 G5 (a minute's drift)
    optional, not run. A missed frame in any full run or device run reopens stage 4.3's G1.
- **Placed (decided by the user on 2026-12-18, as proposed at stage 4.4's step P; *Plan* *L*
  and *M*).** Each is written into its stage as decided:
  1. the port transport not heard by hand on Windows: a known limit; heard on Android's WebView
     in [Phase 9](phase-9-android-app.md) stage 9.5;
  2. the crossfade not heard by hand: a known limit; heard in
     [Phase 5](phase-5-playback-and-export.md) stage 5.2's playback of a transition between two
     videos;
  3. a hidden tab: checked in Phase 5 stage 5.2; a minimised Electron window in
     [Phase 6](phase-6-desktop-shell.md) stage 6.4;
  4. wired and Bluetooth headphones: Phase 9 stage 9.5, and, for Electron, Phase 6 stage 6.4;
  5. the camera-measurement waiver also covers Electron on the Windows development machine;
     Phase 6 stage 6.4 records it so (the devices of Phase 9 stage 9.5 are still measured by
     camera).
- **Not decided (recorded, not blocking; placed as before):** whether the fixtures' 451-frame
  onset is the encoder's ramp (inferred; stage 4.1 *Result*): the answer Q4.11 (A) stands, and
  its revisit, a device recording with an undeclared delay longer than a video frame, is in
  [Phase 9](phase-9-android-app.md) stage 9.5; whether Playwright's Chrome relaxes the autoplay
  policy: stage 4.4 *Plan* *L* keeps it not decided (the specs create the context in a click),
  and Phase 5 stage 5.2's criterion from R's DR4 note checks the play after the click's awaits
  in Electron and the WebView.
- **Next:** [Phase 5](phase-5-playback-and-export.md) (playback and export), starting with the
  Planner's file-level plan of its stage 5.1. Its §7 is the live handoff: what Phases 2 to 4
  give it, the decisions already made, the traps learned in Phases 3 and 4, the gate, and the
  one starting prompt for the Orchestrator. *(The starting prompt written here at Phase 4's
  closing was replaced by that one at the archive, 2026-12-18.)*
