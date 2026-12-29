# Phase 5 stage 5.2 — Playback controller: plan

**Closed record: the stage is Complete (2026-12-24).** Read a part only when something names it; the outcome, exit criteria,
and *Result* are in [phase-5-stage-5.2.md](phase-5-stage-5.2.md). Sections cited as §1 to §7 are those of
[Phase 5](phase-5-playback-and-export.md), and questions are in [phase-5-questions.md](phase-5-questions.md).

## Plan (2026-12-22; accepted 2026-12-22; status 2026-12-24)

**Status (2026-12-24): stage 5.2 is Complete.** The plan was accepted on 2026-12-22; sessions
C1 to C13, remediations 1 to 4, and the gate's C14 re-run 3 (`816f684`, the gate of record) are
done; R's review is closed with notes by the user's Q5.75 (a) (R re-check 2, *K* K56); the user
reported H2 and H3 good and CI green on 2026-12-24 (the *Result*, after *K*); no question is
open. The record follows.

**Status (2026-12-22): the plan is accepted by the user.** Part *B*, the public interface, is
accepted as written, with its two changes to 5.1's accepted *B1* (*B8*: `DiagnosticKind` gains
`'playback'`, `OpenDocument` gains `opened`); Q5.27 to Q5.63 are answered as recommended (§5);
*H*'s standing proposals, *I*'s known limits, and *J*'s items are accepted with the plan. Parts
*A* to *K* stand as written under the recommended answers, which are now the answers. **Stage
5.2 is In progress; C1 (`47893da`), C2 (`bfe8036`), C3 (`622ccdf`), C4 (`24a59ef`), C5 (`bd307fb`), C6 (`a8ed06e`), and C7 (`98fcbd5`) are done, local, 2026-12-22, completing the `app-state` chain; C8 (`bb3cc5a`) and C9 (`38938cb`) are done, local, the same day, C10 (`696da35`, the playground's wiring) and C11 (`654f71e`, the hook) are done, local, the same day, and C12 (`9b6ec09`, *Play in sync* and `sync-check.ts` removed, `preview-clock.spec.ts` over the hook) is done, local, the same day, under the user's decision of 2026-12-22 on its conflict (option (a), *K* K47); the assertion input it changed was accepted by the user on 2026-12-23 (*K* K48, Q5.66 (a)). Q5.64 (C9's fixture differs in sound only, for H3), Q5.65 (the hook's volume edit without a command), and Q5.66 (C12's departure 2) were answered on 2026-12-23, (a) each; C13 stopped on 2026-12-23 before writing anything (HEAD `9b6ec09`) for Q5.67 (test-only methods on the playground's playback hook for T90, T93, and T94; *K* K49), answered by the user on 2026-12-23 as recommended, (a): C13 resumes, adding `diagnostics()` and `stateLog()` to `playback-hook.ts`, the assertions as planned. C13, resumed, is being finished (uncommitted; the spec green on 3 runs; gate and commit pending): T91's anchor check reworked for Chrome's jump-anchor pairs and five spec and hook adjustments, accepted by the user on 2026-12-23 (Q5.68 (a), *K* K50; D7's note).** **C13 is done (`21c3f8a`). C14, the gate, failed at `21c3f8a` on 2026-12-23** (unit and static steps green; browser 3 failed headless, 2 headed, then 1 more on a headed re-run; four shapes, *K* K51); the user answered Q5.69 (a) (`PlaybackState` carries the reading of its latest status change, *B3*'s note) and Q5.70 (a) (a known load flake, *I*) the same day; **remediation 1 is done** (`c7cd6e2`, local, after `21c3f8a`: `PlaybackState.lastReading` and T93's wait; `pnpm test` 10 071 in 130 files; *F*, *Remediation*), and its runs showed T90's shared-page `mode` `'system'` to be the cold start of a fresh page beyond the clock's hold limit at ordinary full-run load (*K* K52), so the user answered **Q5.71 (a)** the same day (T90 warmed up first, its assertion strict, and a new cold-start case per transport), superseding Q5.70 (a) for that shape; **remediation 2 is done**, `24dc182`, local, after `c7cd6e2` (the spec only: T90 warmed up, a cold-start case per transport; 313 browser tests listed, the spec 19; unit unchanged, 10 071 in 130 files; *F*, *Remediation*), and **C14's re-run passed at `24dc182` on 2026-12-23**, the gate of record until C14 re-run 2 (`C:/tmp/c52-gate2/report.md`: unit 10 071 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure, no re-run), then R, H2, H3, and P. **R's first pass is done** (2026-12-23, the Reviewer's review of `24dc182`: no blocking finding, five should-fix, *K* K53), and the user answered **Q5.72 (a)** the same day: **remediation 3** (a Coder, Node only) fixes R1 to R4 and O4 under the new rules ER6, TR12, and TR13 (*C*, 92 rules), adds T105 to T110 (*D*), and removes the rule tags from source comments (S1); RV6's literal reading is confirmed; then C14 re-run 2, R's re-check, H2, H3, and P (*F*, *Remediation*). **Remediation 3 is done** (`03f0c2c`, local, after `24dc182`: ER6, TR12, and TR13 as built, *C*'s notes; T105 to T110 in 18 tests; S1; `pnpm test` 10 089 in 130 files; *F*), and **C14 re-run 2 passed** at `03f0c2c` (2026-12-23: unit 10 089 in 130 files; browser 313 listed, 311 passed, 2 skipped, headless and headed; no failure), the gate of record for the stage's code; R's re-check of the fixes followed. **R's re-check is done** (2026-12-23, `C:/tmp/r52-C-report.md`, a draft with its mutation batch unfinished, and `C:/tmp/r52-C.md`; *K* K54): R1 to R5 and O4 fixed, D14 and F4 pinned, and five new failures, all from notifications sent outside a command (the audio's background events and the plan feed: N1, N1b/N2, N2b, N11, N12) or before the feed's clamp (N12a); the user answered **Q5.73 (a)** the same day: **remediation 4** (a Coder, Node only) under the new rules ER7 and RV7 (*C*, 94 rules), with T111 to T116 (*D*, 116 items), then **C14 re-run 3** (once) and **R re-check 2** on the new diff, then H2, H3, and P (*F*); a further failure returns to the Planner and the user. **Remediation 4 is done** (`816f684`, local, after `03f0c2c`, 2026-12-23: ER7 and RV7 as their as-built notes in *C* say; T111 to T116 in 22 tests; `pnpm test` 10 111 in 130 files; 37 mutants, 35 killed, 2 equivalent; *F*, *D*); **C14 re-run 3 passed** at `816f684` (2026-12-23: unit 10 111 in 130 files; browser 313 listed, headed 311 passed, 2 skipped; headless 309 passed with the known `preview-clock.spec.ts` :673 clock-rate load flake and its :1171 cascade, both passing on a re-run of the file alone; *K* K55, Q5.74 answered (a) the same day), the gate of record for the stage's code; then R re-check 2. **R re-check 2 is closed with notes by the user's Q5.75 (a)** (2026-12-23, *K* K56): N1 to N12a fixed; a session-store listener calling a controller command synchronously on a diagnostic the controller reports inside its work breaks ER6's and ER7's guarantees (E1, E1b, E2, E2b, E3, E10, E11, E12; E1 marked blocking in the Reviewer's draft, accepted by the user); **the listener contract** (listeners of the controller and of the session store defer any command they call from a notification; *B3*'s note, ER6's and ER7's notes) and the known limits in *I*, revisited in Phase 6 stage 6.3; no further remediation; Q5.74 answered (a) the same day. Next: H2 and H3 (the user's hand checks, procedures in *F*'s rows), then P. Sessions C1, C8, and C9 were free to start, C1
first: the chain C1 to C7, then C10 to C14, R, H2, H3, and P, with C8 and C9 at any point before
C10 (*F*). The paragraph below is the record of how the plan was written, kept as it stood
after run 11b.

Written by the Planner one part per run, in the layout of stage 5.1's *Plan* (*A* summary, *B*
public interface, *C* rules with tags, *D* tests mapped to rules, *E* lint and registration, *F*
sessions, *G* shared files, *H* exit criteria added, *I* edge cases and known limits, *J* not in
this stage, *K* not checked and conflicts), from stage 5.2's text above, §7, and the code at
`23b7c91`. So far its questions exist (§5, Q5.27 to Q5.63, each open, with its options and a
recommendation; Q5.50 and Q5.51 came from writing *B*, Q5.52 to Q5.54 from writing *C*, Q5.55
and Q5.56 from writing *D*, Q5.57 from writing *F*, Q5.58 from writing *G*, Q5.59 to Q5.62 from writing *I*, Q5.63 from writing *K*), part *B*, the public interface, part *C*,
the rules (89, in 17 groups), and part *D*, the tests (T1 to T104 with two hand sessions, H2 and
H3, and a mapping of every rule; about 9 995 unit tests in 129 files and at least 311 browser
tests listed, *D*'s 309 plus C9's cases, all estimates), part *E*, lint and registration (LR1 to LR7: no lint table,
manifest, tsconfig, lockfile, or configuration change; five typecheck risks, R1 to R5, R4 closed
by *B2*'s required scheduler; no new
question), part *F*, the sessions (C1 to C13, the gate C14, R, H2, H3, and P, with every
rule and test placed in one session), part *G*, the shared files (each file of *F* with the
sessions that touch it, the Orchestrator's hotspots, none touched by a session, and what the
stage must not touch), part *H*, the exit criteria added (H-1 to H-24, eleven proposed
moves, narrowings, or readings of §3's criteria for the user's acceptance (items 1 to 10 and 12;
item 11 withdrawn), and a table of every
§3 criterion to its rules, tests, and sessions), part *I*, the edge cases and known limits
(I1 to I34, each handled, a known limit, or a question, a few in part; ten known limits of
the stage for the user to confirm, each placed in the stage that picks it up; two amendments
proposed for *C* and *D*, RQ2's among them; four questions), and part *J*, what the stage does
not do (export, the product's UI, playback features left out, text and ducking, Electron and
Android, sessions and relinking, and stage 5.1's three items for the user, each with its owner;
thirteen items for the user's acceptance; no new question), and part *K*, what was not
checked and the conflicts (K1 to K45: fifteen defects of parts *B* to *H* and §5 that the
Planner's next run corrects before the plan is offered, sixteen items for the user under §5's
questions or *H*'s proposals, and the rest known and accepted; one new question, Q5.63), all
written on 2026-12-22 under the recommended answers
and **proposed, not accepted**; part *A* is not written yet, and each later
part is written under the recommended answers and marked with the questions it waits for. No
session starts before the user accepts the plan. *(Amended 2026-12-22, runs 11a and 11b: *K*'s
items marked "resolved by run 11" are applied in *B* to *H*, §5's Q5.45 row, and this
paragraph, each with a dated note; the questions are Q5.27 to Q5.63, all open, the next free
number Q5.64. Run 12, 2026-12-22: part *A* written, the heading and the status above
finalised; no other part changed.)* *(2026-12-22, run 13: part *A* is written (*A. Summary*,
below); this paragraph is superseded by the status paragraph above it.)*

### A. Summary (accepted 2026-12-22)

*(Accepted 2026-12-22 with the plan: *A2*'s proposals are the answers, and *A5*'s items 1 to 5
are accepted; *A5*'s item 6 is decided in stage 5.1's *Result*.)*

Written last (run 12) from parts *B* to *K* as they stand after run 11b, every number checked
against them. Like them, it is **proposed under the recommended answers**; another answer
changes what each part says beside it.

**A1. What the stage builds.** One new folder, `packages/app-state/src/playback/`, holds the
**playback controller**, exported from `app-state`'s root (Q5.27 (a); no new package, entry
point, or dependency, Q5.28 (a), Q5.29 (a); no ADR, Q5.30 (a)). It has four modules (*B1*):

- `render-driver.ts`: the render path, ported from the playground's `createSyncDriver`: one
  render in flight, a later request replacing the single pending one (latest-request-wins), the
  lead, late frames counted and not shown again, the counters (*B7*; RQ rules).
- `plan-feed.ts`: the store's revisions to plans: one subscription, one compiler in
  `'preview'` mode, the latest revision (transient ones included) compiled at most once per
  animation frame and the same plan object sent once to the engine's `plan` and the host's
  `setPlan` (*B5*; RV rules).
- `audio-preview.ts`: the audio context, the feeding worker, the preview host, and the preview
  clock, created by the controller from the app's factories and owned by it, with G16's play
  retries and a failed host's replacement (*B6*; CL, AU, HR, FE rules).
- `controller.ts`: `createPlaybackController` and its commands (`play`, `pause`, `seek`,
  `beginScrub`, `scrubTo`, `endScrub`, `setHidden`, `attachEngine`, `readClock`, `counters`,
  `stats`, `dispose`), its state (`paused`, `starting`, `playing`, `ended`; the playhead
  outside the store, Q5.18 (b)), edits while playing, the end, document changes, visibility,
  diagnostics, and disposal (*B3*, *B4*, *B8*; TR, SB, ED, DO, VS, EP, DG, DP, ER, PD rules).

**The ports the app passes** (*B2*): the session's `store`, `reportFeedIssues`, and
`addReopenTarget`; `resolveAsset` for the compiler; a required `PlaybackScheduler` (`now`,
animation frames, `setTimeout`), so the controller reads no DOM global (K7); the audio's
factories, `PlaybackAudioPorts` (`createContext` at 48 kHz, the worklet module's URL,
`startFeeder`), optional; and the engine worker's page side, `PlaybackEnginePort`, given through
`attachEngine` and sharing the app's request counter. Nothing is added to `core`, `engine`,
`audio`, `platform`, or a source file of `media` (PD2). Two changes to 5.1's accepted *B1*
are part of *B* (*B8*): `DiagnosticKind` gains `'playback'` (Q5.45 (a)) and `OpenDocument` gains
`opened` (Q5.51 (a)); C1 applies them, and only once the user accepts them.

**What it replaces in the playground** (*B10*, Q5.48 (a)): the *Play in sync* driver
(`sync-check.ts` removed; `sync-play.ts` loses `createSyncDriver` and keeps the flash log and
the render delay), its hook `syncPlay` (replaced by `moviemakerPlayground.playback`), and
`mix-preview-check.ts`'s host creation for playback (its Phase 4 tone and crossfade checks keep
their own host). The playground makes one controller after its session and disposes it before
`session.close()`, gives it the `EngineView`'s worker, calls `setHidden` on `visibilitychange`,
and adds a **`Play movie`** control (a test surface, not a UI vocabulary name). The 33 333 µs
stepper behind `playback.spec.ts` and the benchmark stays, renamed `frame-stepper.ts` (C8).
`preview-clock.spec.ts` drives the controller with every assertion as written (D6), and a new
Chrome spec, `playback-controller.spec.ts` (17 tests), checks the controller over the real
engine worker and host. A second video fixture, `video-h264-aac-660hz`, is generated for the
crossfade heard by hand (C9, Q5.57 (a)).

**A2. The main design decisions, as proposed.** Each is §5's recommendation, which the plan is
written under; none is decided.

| Topic | Question | Proposed |
|---|---|---|
| Where it lives | Q5.27 (a) | `app-state`'s `src/playback/`, from its root, over ports the app passes |
| Dependencies, adapters, schema, presets | Q5.28 (a) | none |
| Manifests, tsconfigs, lockfile, lint, configuration | Q5.29 (a) | none |
| A new pattern or an ADR | Q5.30 (a) | no: architecture §8.2, §10.3, §14.1, under ADR-0002 and ADR-0008 |
| Who owns the context, worker, host, clock | Q5.31 (b) | the controller, from the app's factories; it closes them all at `dispose` |
| The user gesture | Q5.32 (a) | `play()` creates and resumes the context before any await; Electron and WebView checks move to Phase 6 stage 6.4 and Phase 9 stage 9.5 |
| A context not running 1 s after `resume()` (G16) | Q5.33 (a) | up to 3 more attempts while the clock holds, then silent on the system clock, one diagnostic |
| The states | Q5.34 (a) | `paused`, `starting`, `playing` (the clock running, G14), `ended`; a hold is `starting` |
| Requests in flight (G46) | Q5.35 (a) | one render in flight in every state; a later request replaces the single pending one |
| Scrub and audio | Q5.36 (a) | silent during a scrub; one `host.seek` at its end |
| Scrub or seek while playing | Q5.37 (a) | a scrub pauses the run for its length; a seek restarts it at once |
| Edits while playing | Q5.38 (b) | the latest revision compiled at most once per animation frame, each plan sent once, never copied |
| An edit that changes the duration | Q5.39 (d) | each run started with the largest safe time; the controller ends it at the current plan's `duration` |
| The end | Q5.40 (a) | stop at the end (`ended`); Play from there starts at 0; no loop |
| Resume | Q5.41 (a) | a seek to the paused time and a play, silent for one priming |
| Hidden | Q5.42 (a) | pause when the app says hidden; no resume when shown |
| Host failure, or no host | Q5.43 (a) | a new host on the same context, at most 3 per controller; then, and at once for `unsupported`, silent on the system clock |
| Feed issues and reopen | Q5.44 (a) | poll `host.stats()` every 100 ms; issues to `reportFeedIssues`; each host an `addReopenTarget` |
| Diagnostics | Q5.45 (a) | a new kind `'playback'` (three keys), engine diagnostics as `'engine'`, through the store's public `reportDiagnostic` (no session method) |
| Clock mode | Q5.46 (a) | `'audio'` once a context exists, silence mixed for a plan without audio; `'system'` only when no host can run |
| Document change | Q5.47 (a) | stop, playhead to 0, compile the new document; undo and redo are edits |
| The playground | Q5.48 (a) | the controller replaces *Play in sync*; the stepper stays, renamed |
| What is checked where | Q5.49 (a) | every rule in Node; Chrome over the real worker and host; by hand the hidden tab, the crossfade, the sync pattern |
| The engine worker shared | Q5.50 (a) | `attachEngine(port)`; the controller posts only `plan` and `render`, with the app's request IDs |
| Seeing a document change | Q5.51 (a) | `OpenDocument.opened`, a change to 5.1's *B1* |
| An empty movie | Q5.52 (a) | `play()` resumes the context and answers `refused: 'empty'`, a fifth `PlaybackRefusal` (a change to *B4*'s code, which lists four) |
| The picture after Close | Q5.53 (a) | the controller posts nothing; the app hides its canvas |
| Hidden during a scrub | Q5.54 (a) | the scrub's remembered run is dropped; paused when shown |
| An app port that throws | Q5.55 (a) | an audio port: silent `'unsupported'`, `play()` still resolves; an engine port: rethrown asynchronously, the slot freed |
| Chrome's system-mode case | Q5.56 (a) | the hook disposes the session's controller and makes one without `audio`, one at a time |
| The second video fixture | Q5.57 (a) | an optional tone frequency in the generator and one new module, `video-h264-aac-660hz`; 17 fixtures |
| Stage 5.3 beside 5.2 | Q5.58 (a) | 5.3's plan after this plan is accepted; its sessions after this stage's P |
| The picture at the end | Q5.59 (a) | a render at `duration` asks for `duration − 1` µs |
| Engine context lost while paused | Q5.60 (b) | the render asked again every 100 ms until drawn or a command |
| Silence after G16's retries | Q5.61 (b) | the next `play()` tries again with a new feeder and host, counted against the limit |
| Context suspended mid-run | Q5.62 (b) | pause as TR4 does; the next click resumes in the gesture |
| The clock read by the spec | Q5.63 (a) | `readClock()` on the controller; the hook's `read()` calls it |

**A3. The sessions** (*F*; one Coder session per run, one after another). *Rules* and *T items*
are *F*'s tables; *About* is the change in unit tests (C13's are browser tests). Every session
also needs *B* accepted and Q5.27 to Q5.30 answered.

| Session | Content | After | Rules | T items | About |
|---|---|---|---|---|---|
| C1 | 5.1's *B1* changes: `'playback'`, `opened` | — | 0 | 2 | +5 |
| C2 | the render driver | C1 (order) | 10 | 12 | +39 |
| C3 | the plan feed | C2 (order) | 7 | 9 | +17 |
| C4 | the audio's start, G16's retries | C1, C3 | 8 | 10 | +24 |
| C5 | the audio's failures, the poll, reopen | C4 | 10 | 10 | +25 |
| C6 | the controller's commands and state; the root's names | C1 to C5 | 32 | 32 | +84 |
| C7 | `attachEngine`, diagnostics, `dispose`, the seeded walk | C6 | 14 | 16 | +40 |
| C8 | the stepper renamed `frame-stepper.ts` | — | 1 | 1 | 0 |
| C9 | the second video fixture, generated on Windows in Chrome | — | 0 | 0 | ≥ 2 browser |
| C10 | the playground's wiring, *Play movie* | C7, C8 | 5 | 1 | +5 |
| C11 | the hook `moviemakerPlayground.playback` | C10, C9 | 0 | 0 | 0 |
| C12 | `preview-clock.spec.ts` over the controller; `sync-check.ts` removed | C11 | 1 | 1 | −27 |
| C13 | `playback-controller.spec.ts` | C12 | 0 | 10 | 17 browser |
| C14 | the gate, once, as background scripts | C1 to C13 | — | — | — |
| R | the Reviewer: fresh clone, mutations, fault injection; owns PD2's check | C14 | 1 | — | — |
| H2 | the user: the hidden tab, the sync pattern (Windows, Chrome, dev server) | C14, R | — | — | — |
| H3 | the user: the crossfade heard | C14, R, C9 | — | — | — |
| P | the Planner's record and the documents | R, H2, H3 | — | — | — |

Order: the `app-state` chain C1 → C2 → … → C7; C8 and C9 at any point before C10, one at a
time; then C10 → C11 → C12 → C13 → C14 → R → H2, H3 → P. Totals: 89 rules (each with one
owner), T1 to T104 (each written by one session), +212 unit tests.

**A4. What blocks which session.** From *F*'s *Needs*; a session waits for every question
named and for the session before it. Q5.27 to Q5.30 and *B* block every session.

| Question | Sessions blocked |
|---|---|
| Q5.31, Q5.33, Q5.46 | C4 |
| Q5.32, Q5.34, Q5.36, Q5.37, Q5.41, Q5.52, Q5.54, Q5.59, Q5.62 | C6 |
| Q5.35 | C2 |
| Q5.38 | C3 |
| Q5.39 | C2, C3, C4, C6 |
| Q5.40 | C2, C6, C13 |
| Q5.42, Q5.53 | C6, C10 |
| Q5.43, Q5.44, Q5.61 | C5 |
| Q5.45 | C1, C3, C4, C5, C7 |
| Q5.47 | C6, C13 |
| Q5.48 | C8, C10, C11, C12 |
| Q5.49 | C9, C11, C13 |
| Q5.50 | C2, C7, C10 |
| Q5.51 | C1, C6, C13 |
| Q5.55 | C4, C7 |
| Q5.56 | C11, C12 |
| Q5.57 | C9 (and through its fixture C11 and H3) |
| Q5.58 | no session; stage 5.3's plan |
| Q5.60 | C7 |
| Q5.63 | C6, C11 |

**Free to start once the plan is accepted:** C1, C8, and C9. Every other session waits for the
one before it in its chain.

**A5. What the user is asked.**

1. **Accept *B*** as written or amended. Flagged: *B8*'s **two changes to 5.1's accepted *B1***,
   `DiagnosticKind` gaining `'playback'` (Q5.45 (a)) and `OpenDocument` gaining
   `readonly opened: number` (Q5.51 (a)), applied by C1 and approved by nothing else. Also
   flagged: under Q5.52 (a) *B4*'s `PlaybackRefusal` gains a fifth value, `'empty'`, which
   *B4*'s code block does not yet show (*C*'s TR10 and the Q5.52 row do).
2. **Answer Q5.27 to Q5.63** (§5, each with its options). The recommended answer of each, one
   line, is *A2*'s table; under them the plan stands as written, and another answer changes the
   parts its row names.
3. **Accept *H*'s eleven standing proposals** (items 1 to 10 and 12; item 11 withdrawn): the
   Electron and WebView gesture check moved to Phase 6 stage 6.4 and Phase 9 stage 9.5; the
   hidden tab checked in Chrome on Windows only; G16's test in Node only; G46 proved as the
   bound only; the 2026-12-18 criterion's `'system'` mode amended (Q5.46 (a)); "once per
   revision" read as the latest at most once per frame; the *Play in sync* replacement narrowed
   (the stepper stays); "the app creates the host" read as "from the app's factories"; the
   scrub's audio decided at its end; the crossfade heard over the new fixture; "dropped" late
   frames read as "counted late and not shown again".
4. **Confirm *I*'s ten known limits** (I4, I8 with I10, I18, I19, I26 with I28, I27, I30, I31,
   I32, I34), each placed in the stage that picks it up.
5. **Accept *J*'s thirteen items**: playback during an export left to stage 5.3's plan; no speed
   control, looping, or preview range; no scrub sound; no preview volume or mute; no media keys
   or Media Session; no background audio; no `KeepAwake` in preview; no gapless edit; the
   Electron checks to Phase 6 stage 6.4; the Android checks to Phase 9 stages 9.4 and 9.5; the
   hidden tab in Chrome on Windows only; no schema, adapter, entry point, dependency,
   configuration, or ADR change; nothing changed outside `app-state` and the playground but
   C9's fixture.
6. **Decide stage 5.1's three open items** (§7, *Do next* (2); this plan neither decides nor
   needs them, and no session of it touches the code they concern): the specification §1 draft
   under Q5.19 (approve, amend, or reject); 5.1's *K* item 17 (a newer-schema recovery copy
   restored read-only and replaced by New and an edit without a prompt); and R's two small
   items from 5.1's re-review, the untested `recorded = undefined` in `app-state`'s
   `recovery.ts` and T10 (the first write after start-up removing the record for the same
   file).

**A6. Standing rules this stage keeps** (*F*, §7's *Lessons*): one Coder session per run, one
after another, never two at once; one local commit per session, with notes in
`C:/tmp/c52-cN-notes.md` and a finisher run after an empty end, never a restart; each session's
own checks only, a spec alone as a smoke run at most; **the gate once, in C14**, as background
scripts writing to `C:/tmp/c52-gate/`; R in a fresh clone with mutations and **fault injection**
of the state machine; no assertion loosened, a failure under load re-run and both runs reported;
**no push** but at the user's request; no change to `eslint.config.js`, `tools/`, a
`package.json`, a tsconfig, `pnpm-lock.yaml`, a Playwright configuration, CI, or a
`vite.config.ts` beyond what the user approved: **under the recommended answers, none**. The one
change outside `packages/app-state` and `apps/playground` is C9's generated fixture under
Q5.57 (a), test material of `media`, no source.

**A7. Totals (estimates, *D* and *F*).** 89 rules in 17 groups; test items T1 to T104, with two
hand sessions (H2, H3); unit tests +212, from 9 783 in 124 files to about **9 995 in 129 files**;
browser tests at least **311 listed** (*D*'s 309, 90 + 22 + 197, plus C9's fixture cases, at
least 2), of which 2 are skipped on an ordinary run (the phone cases); 18 sessions and steps
(C1 to C13, C14, R, H2, H3, P); questions Q5.27 to Q5.63, all open, the next free Q5.64.
*(2026-12-22, as built by C9, `38938cb`: C9 adds exactly 2 browser tests, `media.spec.ts` 25
to 26 and `jobs.spec.ts` 52 to 53, and no unit test; so 294 listed after C9 (90 + 22 + 182)
and **311** once C13's spec lands (90 + 22 + 199). Q5.64 open since C9; answered 2026-12-23,
(a).)*

**What could not be checked** is part *K* (K1 to K45): fifteen defects of the plan, all resolved
by runs 11a and 11b; sixteen items for the user, under §5's questions or *H*'s proposals; and the
rest known and accepted, among them Electron's renderer and Android's WebView (K36), an output
device change (K37), latency unmuted (K38), the new fixture's size (K40), and port 4173 (K41).

### B. Public interface (accepted 2026-12-22)

A proposal for the user to accept or amend, written under the recommended answers of Q5.27 to
Q5.51; a note beside an item says what another answer would change. Every type below is
imported from the root of `@moviemaker/core`, `@moviemaker/audio`, or `@moviemaker/engine`, or
from `@moviemaker/engine/catalog`, as exported at `23b7c91`, or from `app-state`'s own root (5.1's
*B*). Nothing is added to `audio`, `engine`, `media`, `platform`, or `core`.

**B1. Where it lives, and the root's new exports.** *(Q5.27 (a), Q5.28 (a), Q5.29 (a).)* One
folder, `packages/app-state/src/playback/`, its public names re-exported by
`packages/app-state/src/index.ts` (the one entry point; no `exports` change, Q5.6 (d)), and
checked name by name in `index.test.ts`. The files: `controller.ts` (the factory and its
state), `render-driver.ts` (the render requests and their counters, from the playground's
`createSyncDriver`, B7), `audio-preview.ts` (the context, feeding worker, host, and clock, with
their recovery, B6), `plan-feed.ts` (the store's revisions to plans, B5). Added to the root:

- `createPlaybackController`: the factory (B4).
- `PlaybackController`: what it answers (B4).
- `PlaybackOptions`, `PlaybackSession`, `PlaybackScheduler`, `PlaybackAudioPorts`,
  `PlaybackFeeder`, `PlaybackEnginePort`: what the app passes (B2).
- `PlaybackState`, `PlaybackStatus`, `PlaybackSound`, `PlaybackSilence`: the controller's state
  (B3).
- `PlaybackAnswer`, `PlaybackRefusal`, `PlaybackStart`: the commands' answers (B4).
- `PlaybackCounters`, `PlaybackStats`: what the UI and the specs read of the render path and the
  audio (B7).
- `PLAYBACK_LATE_AFTER_US`, `PLAYBACK_MAX_PLAY_RETRIES`, `PLAYBACK_MAX_HOST_RECOVERIES`,
  `PLAYBACK_FEED_POLL_MS`: the constants the tests and the playground import, never restate.

*(Amended 2026-12-22, run 11b: these four are the root's only constants (T84). RQ11's 100 ms
retry after a `context-lost` skip is an internal constant of `controller.ts`, not exported, so
T84's list is unchanged (Q5.60 (b)). `readClock()` (B4, Q5.63 (a)) answers `audio`'s
`PreviewClockReading`, which the app imports from `@moviemaker/audio`'s root; the root adds no
name for it.)*

*(2026-12-22, C4 as built, `24a59ef`; *B*'s code unchanged: `PlaybackFeeder` and
`PlaybackAudioPorts` (*B2*), `PlaybackSilence` and `PlaybackSound` (*B3*), and
`PLAYBACK_MAX_PLAY_RETRIES` are defined in `audio-preview.ts`, not with the controller in
`controller.ts` as the file list above implies; C6 re-exports them to the root. The root's list
is unchanged.)*

*(2026-12-22, C6 as built, `a8ed06e`; *B*'s code unchanged: the root gains exactly the list
above, the values `createPlaybackController`, `PLAYBACK_FEED_POLL_MS`, `PLAYBACK_LATE_AFTER_US`,
`PLAYBACK_MAX_HOST_RECOVERIES`, `PLAYBACK_MAX_PLAY_RETRIES`, and the sixteen types, pinned by
T84 in `index.test.ts`; the seam `createPlaybackControllerWith` and the factories of the three
other modules are not exported, which T84 also asserts (*E*, LR4).)*

*Under Q5.27 (a); if (b), in each app, B1 to B9 move to `apps/playground/src/` and Phase 6 and
Phase 9 write them again; if (c), a package of its own, then a new workspace package, its
manifest, tsconfig, and lint rows, which Q5.29 (a) rules out and would put to the user. The
page-side engine port is the controller's own type (B2), so `engine`'s root is unchanged.*

**B2. What the app passes.** *(Q5.27 (a), Q5.31 (b), Q5.32 (a), Q5.42 (a), Q5.44 (a), Q5.50 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback controller's ports =====
import type { Asset, CompileMode, Micros, ResolvedMedia } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import type { AppSession } from '../session/session'; // 5.1's B3, in the root

/** The part of the session the controller uses: the store, and the feed path (5.1's FD rules). */
export type PlaybackSession<P> = Pick<AppSession<P>, 'store' | 'reportFeedIssues' | 'addReopenTarget'>;

/** Time and frames; required: the app passes the page's (`performance.now`,
 *  `requestAnimationFrame`, `setTimeout`), so the controller reads no DOM global (PD1, K7). */
export interface PlaybackScheduler {
  /** Milliseconds in `performance.now()`'s origin, the clock's and the frame callback's. */
  now(): number;
  /** One callback at the next animation frame, given its timestamp; answers the handle. */
  requestFrame(callback: (frameTime: number) => void): unknown;
  cancelFrame(handle: unknown): void;
  /** For the feed poll (Q5.44) and RQ11's paused retry (Q5.60 (b)), and nothing else. */
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** The feeding worker the app starts: a module worker running `startMixFeeder` over its own
 *  `MediaAccess` and `AppPaths` (stage 5.2's 2026-12-16 criterion); `Worker` fits. */
export type PlaybackFeeder = Pick<Worker, 'postMessage' | 'addEventListener' | 'removeEventListener' | 'terminate'>;

/** The audio's factories; the controller calls them and owns what they answer (Q5.31 (b)). */
export interface PlaybackAudioPorts {
  /** `new AudioContext({ sampleRate: MIX_SAMPLE_RATE })`; called inside `play()`'s gesture,
   *  before any await, the first time and after a context is closed (Q5.32 (a)). */
  createContext(): AudioContext;
  /** The app's bundled worklet module, which registers `defineMixProcessor` as `MIX_PROCESSOR_NAME`. */
  readonly workletUrl: string | URL;
  /** Called once per host the controller creates, recovery included (Q5.43 (a)). */
  startFeeder(): PlaybackFeeder;
}

/** The engine worker's page side, as the app's view holds it (Q5.50 (a)). */
export interface PlaybackEnginePort {
  /** The controller posts only `plan` and `render`. */
  postMessage(message: Extract<HostMessage, { type: 'plan' | 'render' }>): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  removeEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  /** The app's one counter of request IDs, shared with its own captures; the controller
   *  ignores answers to IDs it did not take. */
  nextRequestId(): number;
}

export interface PlaybackOptions<P> {
  readonly session: PlaybackSession<P>;
  /** The compiler's resolver (`CompileContext.resolveAsset`); `isKnownPreset` is the engine
   *  catalog's, wired by the controller (`core`'s comment on `CompileContext`). */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  /** Absent: no sound ever; the clock runs in 'system' mode (a Node test, an app without audio). */
  readonly audio?: PlaybackAudioPorts;
  /** Required (K7): no default from the page's globals. */
  readonly scheduler: PlaybackScheduler;
}
```

*Semantics.* The app creates the controller after `startAppSession` resolves and before its
first document opens, passing the session it got; the controller observes the store (B5) and
attaches to an engine worker only through `attachEngine` (B4), so the worker and its canvas stay
the view's, created and recreated with it (the playground's `EngineView`, React's StrictMode
included). With no engine attached, playback runs and the playhead moves; nothing is drawn.
`resolveAsset` is the app's because it knows the running system's `AssetPlatform` key, which
`AppSession` does not expose (the playground's is in `media-plan.ts`). The context's
`sampleRate` is checked: a context not at `MIX_SAMPLE_RATE` is closed and the controller plays
silently (B6). *Under Q5.31 (b); if (a), the app creates the host, then `PlaybackAudioPorts` is
replaced by a `host` and a `context` given at creation, and recovery (Q5.43) needs a callback
to the app for a new host. Under Q5.42 (a), the visibility is the app's to tell (`setHidden`,
B4), not a port the controller listens to.* *(Amended 2026-12-22, run 11b, K7: `scheduler` is
required, no longer optional with the page's defaults, so PD1's "read no DOM global" holds with
no exception and T82 checks it; the playground's wiring (C10) passes the page's functions and
the Node tests a local fake (B9). *E*'s R4 is closed by it.)* *(Note 2026-12-22, C4
`24a59ef`: the context is closed only for a wrong rate (AU2) and at `dispose`; `createContext`'s
"after a context is closed" names a case no rule covers (a context closed by the system or the
page), and C4 does not handle it: *K* K46, for C6; no rule edited.)*

**B3. The controller's state.** *(Q5.18 (b), Q5.34 (a), Q5.39 (d), Q5.40 (a), Q5.43 (a),
Q5.46 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback state =====
import type { EditPlan, Micros } from '@moviemaker/core';

/** G14: 'playing' is the clock running, never `play()`'s resolution. */
export type PlaybackStatus = 'paused' | 'starting' | 'playing' | 'ended';

/** Why there is no sound; for logs and a developer's view, never UI text. */
export type PlaybackSilence =
  | 'no-audio-ports'     // the app passed no `audio`
  | 'not-started'        // no play yet, so no context (the gesture creates it)
  | 'wrong-sample-rate'  // the context was not at 48 kHz
  | 'unsupported'        // `createMixPreviewHost` or `play()` answered 'unsupported' after the retries (Q5.33)
  | 'host-failed';       // a host failed past PLAYBACK_MAX_HOST_RECOVERIES (Q5.43)

export type PlaybackSound =
  | { readonly on: true; readonly mode: 'audio' }
  | { readonly on: false; readonly silence: PlaybackSilence };

export interface PlaybackState {
  readonly status: PlaybackStatus;
  /** A scrub is in progress (B4); `status` is 'paused' during it (Q5.37 (a)). */
  readonly scrubbing: boolean;
  /** The playhead: the time last posted for drawing while playing, else the time set by a seek,
   *  a scrub, a pause, or the end; always in [0, duration]. */
  readonly t: Micros;
  /** The current plan's `duration`; 0 without a document. */
  readonly duration: Micros;
  /** The plan last sent to the engine and the host (B5), as the compiler returned it; undefined
   *  without a document. */
  readonly plan: EditPlan | undefined;
  readonly sound: PlaybackSound;
}
```

*Semantics.* The state is the controller's alone (Q5.18 (b)); the store never holds it. One
`PlaybackState` object is replaced on each change and never mutated, as 5.1's `AppState` is,
so the apps' hooks use `useSyncExternalStore` over `getState` and `subscribe` (B4). While
playing, `t` changes at most once per animation frame, at each render posted (B7); a listener
that needs less (Phase 6's time readout) throttles itself. `starting` covers `play()` until the
clock reads `running`, and a hold within a run (a seek while playing, a suspended context,
Q5.34 (a)); `ended` is the playhead at `duration` after a run reached it (Q5.40 (a)); a seek
from `ended` is `paused`. `sound` reads `{ on: false, silence: 'not-started' }` until the first
`play()`. *(Amended 2026-12-22, run 11b, K3, K30: AU6 is the one statement of which silences
last.)* Under Q5.61 (b), `wrong-sample-rate` (AU2), `unsupported` from a refused creation (AU4)
or from an audio port that throws (ER5), and `host-failed` (HR3) last until the controller is
disposed; `unsupported` left by `play()`'s retries (AU5) lasts until the next `play()`, which
makes a new feeder and host on the same context, counted against HR3's limit (Q5.33 (a),
Q5.43 (a)). *If Q5.61 (a)*, every silence but `not-started` lasts until `dispose`. No selector is exported: the state's fields are read
directly. *Under Q5.34 (a); if (b), three states with a hold shown as `playing`, then
`PlaybackState` gains a `waiting: boolean` and `starting` is dropped. Under Q5.46 (a), `sound` is `on` for a plan
with no audio segment once a host runs; if (b), it would read a sixth silence,
`'no-audio-in-plan'`, and the clock would switch mode on an edit.* *(2026-12-22, C4
`24a59ef`: `PlaybackSilence` and `PlaybackSound` are defined in `audio-preview.ts`, as written
above, not with the controller (*B1*'s note). C4's reading: `sound` stays `not-started` after a
host arrives and turns `on` only when that host's first `play()` answers ok; with no audio ports
it reads `no-audio-ports` from the start.)* *(2026-12-23, Q5.69 (a), *K* K51 shape 2:
`PlaybackState` gains a field holding the clock reading the controller used for its latest
`status` change, in the shape of `readClock()`'s answer (`PreviewClockReading`), provisionally
`lastReading`; its exact name, and its value before any reading, are taken from remediation
1's Coder report. A change beyond *B* as accepted, approved by the user for this purpose only:
the hook's `stateLog()` entries carry that very reading, so T90's Chrome CL2 check stays
exactly as strict.)* *(2026-12-23, as built by remediation 1, `c7cd6e2`: the field is
`PlaybackState.lastReading: PreviewClockReading | null`, documented "the clock reading the
controller used for its latest change of `status`, `scrubbing`, or `duration`, as it read it
and never read again; `null` when that change used none". It is set when `status`,
`scrubbing`, or `duration` changes, from the reading the run's pause, end, or frame already
took, never a re-read. The hook's `stateLog()` entries take `state.lastReading ??
controller.readClock()`. A public addition beyond *B* as accepted, accepted by the user as
Q5.69 (a); pinned by four tests in `controller.test.ts` (a `describe` "the reading of a state
change") and by `index.test.ts`'s key list and type.)* *(2026-12-23, Q5.72 (a), *K* K53;
*B*'s types unchanged: `t` is never `-0` (TR13), and with a listener that calls a command
(ER6) each notification carries a state the controller then holds, never one a command
undoes after it.)* *(2026-12-23, Q5.75 (a), *K* K56: **the listener contract.** Listeners of
the controller (`subscribe`) and of the session store must not call controller commands
synchronously from within a notification; they defer (a microtask or the next frame). ER6
and ER7 stay as hardening for the cases they cover; a store listener's synchronous command
on a diagnostic the controller reports inside its work breaks the sentence above (E1, E1b,
E2, E2b, E3, E10, E11, E12): a known limit of stage 5.2 (*I*), revisited in Phase 6 stage
6.3. *B*'s code unchanged.)*

**B4. The factory and the commands.** *(Stage 5.2's outcome; Q5.32 (a), Q5.33 (a), Q5.36 (a),
Q5.37 (a), Q5.39 (d), Q5.40 (a), Q5.41 (a), Q5.42 (a), Q5.47 (a), Q5.50 (a).)*

```ts
// ===== @moviemaker/app-state root: the playback controller =====
import type { Micros } from '@moviemaker/core';
import type { PreviewClockReading } from '@moviemaker/audio';

export type PlaybackRefusal =
  | 'no-document'   // play, seek, beginScrub without a document
  | 'scrubbing'     // play, seek, beginScrub during a scrub
  | 'no-scrub'      // endScrub without one
  | 'empty'         // play with a plan of `duration` 0 (TR10, Q5.52 (a); if (b): not a value,
                    // the run starts and ends at its first frame and play resolves 'stopped')
  | 'disposed';     // any command after `dispose`

export type PlaybackAnswer =
  | { readonly ok: true }
  | { readonly ok: false; readonly refused: PlaybackRefusal };

/** What `play()` resolves with, once the run's clock reads 'running' or the run stopped first. */
export type PlaybackStart =
  | { readonly ok: true; readonly from: Micros; readonly sound: PlaybackSound }
  /** 'stopped': a pause, a seek, a scrub, a document change, or `dispose` came first. */
  | { readonly ok: false; readonly refused: PlaybackRefusal | 'stopped' };

export interface PlaybackController {
  getState(): PlaybackState;
  /** Called once per change, after it; answers the unsubscribe (as 5.1's store). */
  subscribe(listener: (state: PlaybackState, previous: PlaybackState) => void): () => void;

  /** Starts a run at `t`, or at 0 from 'ended' (Q5.40 (a)). Synchronously, before any await, it
   *  creates the context the first time and calls `resume()` in the caller's gesture (Q5.32 (a));
   *  call it from the click. While already starting or playing it answers the run under way. */
  play(): Promise<PlaybackStart>;
  /** Stops the clock and pauses the host (G9); answers the time it stopped at (Q5.41 (a)). */
  pause(): Micros;
  /** Moves the playhead to `t`, clamped to [0, duration]; while playing, restarts the run there
   *  (Q5.37 (a)). Throws `RangeError` for a `t` that is not a safe integer ≥ 0. */
  seek(t: Micros): PlaybackAnswer;

  /** Pauses a run for the scrub's length; the audio is silent (Q5.36 (a)). */
  beginScrub(): PlaybackAnswer;
  /** The picture at `t`, clamped; latest-request-wins (B7). Ignored outside a scrub. Throws
   *  `RangeError` for a `t` that is not a safe integer ≥ 0, even outside a scrub (ER1). */
  scrubTo(t: Micros): void;
  /** Ends the scrub at its last time; restarts the run there if one was paused by it, with one
   *  `host.seek` (Q5.36 (a), Q5.37 (a)). */
  endScrub(): PlaybackAnswer;

  /** The app's page or window was hidden (true) or shown; hidden pauses, shown does nothing (Q5.42 (a)). */
  setHidden(hidden: boolean): void;

  /** Attaches the view's engine worker: posts the current plan, then a render at `t`; answers the
   *  detach. A second attach detaches the first (Q5.50 (a)). */
  attachEngine(port: PlaybackEnginePort): () => void;

  /** The current run's clock read now, without awaiting (`holding` and the mode included);
   *  `{ t: state.t, state: 'paused', mode: 'system' }` when no run has a clock (CL7, Q5.63 (a)). */
  readClock(): PreviewClockReading;

  /** The render path's counters since the controller was made (B7). */
  counters(): PlaybackCounters;
  /** The counters, the clock's stats, and the host's, for the specs and a developer's view (B7). */
  stats(): Promise<PlaybackStats>;

  /** Stops, unsubscribes from the store, detaches the engine, removes its reopen targets, closes
   *  the host, terminates the feeding worker, and closes the context; idempotent. */
  dispose(): Promise<void>;
}

export function createPlaybackController<P>(options: PlaybackOptions<P>): PlaybackController;
```

*Semantics.* A refusal is an answer, not a throw, as in 5.1's store; a time that is not a
non-negative safe integer is a programming error and throws (ADR-0003's `Micros`). Read-only
documents play (5.1's fourth exit criterion; the specification §1). `play()` while a run is
starting or playing answers the same pending start, so two clicks start one run; `pause()`
while paused answers `t`. A document change (New, Open, a restore, Close; Q5.47 (a), Q5.51 (a))
stops the run, sets `t` to 0, and settles a pending `play()` with `stopped`; undo and redo are
edits and keep playing (B5). `dispose` is not a session method: the app calls it before
`session.close()`, which is the order the playground's teardown follows (B10). *Under
Q5.36 (a) and Q5.37 (a); if a scrub seeked the audio on each step (Q5.36 (b)), `scrubTo` would
also `host.seek`, and the state would need a `scrubbing` sound. If the run continued during a
scrub (Q5.37 (b)), `beginScrub` would not pause it and each `scrubTo` would restart it. Under
Q5.40 (a); if (b), the end sets `t` to 0 and `ended` is reached only for an instant; a loop (c)
would add a `loop` option.* *(Amended 2026-12-22, run 11b, K4, K22: `scrubTo`'s comment names
ER1's `RangeError`; `readClock()` is added under **Q5.63 (a)** for the playground's hook, whose
`read()` calls it (CL7, D6, *F*'s C11). If Q5.63 (b), `readClock()` is not added and the hook
builds a reading from `getState()`; if (c), it is not added and D6's two whole-reading
assertions change, the user's alone.)* *(2026-12-22, run 13: under **Q5.52 (a)** `PlaybackRefusal`
has five values, `no-document`, `scrubbing`, `no-scrub`, `empty`, and `disposed`; `empty` is
`play()`'s alone, for a plan of `duration` 0, after the context is created and resumed in the
gesture, with no run started and the state unchanged (TR10). If Q5.52 (b), `empty` is not a
value: the run starts and ends at its first frame and `play()` resolves `stopped`.)*
*(2026-12-22, C6 as built, `a8ed06e`; *B*'s code unchanged. Internal to `controller.ts`, not in
the root: `createPlaybackControllerWith(options, internals)`, the seam the tests drive; a clock
wrapper that reports `'ended'` once the reading reaches `duration` (TR8's note); wrappers around
`createContext` and `createMixPreviewHost` that track the context's state (CL6) and the live host
(`stats().host`), since `audio-preview.ts` exposes neither. `attachEngine`, its detach, and
`dispose` exist in a basic form because C6's tests need an engine port; RQ11, ER5's engine half,
and DG3 stay C7's (*F*'s C7 row).)* *(2026-12-23, Q5.72 (a), *K* K53; *B*'s code unchanged:
`subscribe`'s "as 5.1's store" is read with ER6: a listener may call any command, and the
command it interrupted completes against the state the listener left, never throwing (R's R1
to R4); `seek` and `scrubTo` accept `-0` as `0` (TR13), their `RangeError` otherwise
unchanged; a seek while a `host.play()` is pending is TR12's.)* *(2026-12-23, as built in
remediation 3, `03f0c2c`: *B*'s code still unchanged; `index.ts` unchanged, no new export;
ER6, TR12, and TR13 as their as-built notes in *C* say.)* *(2026-12-23, Q5.75 (a), *K* K56:
`subscribe` is bound by the listener contract (*B3*'s note): a listener defers any command
it calls; ER6 and ER7 are hardening, not a licence.)*

**B5. The store's revisions to plans.** *(Stage 5.2's outcome and its 2026-12-10 and 2026-12-16
criteria; Q5.38 (b), Q5.39 (d), Q5.45 (a), Q5.47 (a), Q5.51 (a).)* No new public name; the rules
the interface fixes:

- The controller subscribes to `session.store` once, at creation, and reads
  `selectRevision(state)` (5.1's *B1*), which answers the transient revision during a gesture,
  so a drag is played as it moves. It keeps **one** compiler, `createCompiler({ resolveAsset,
  isKnownPreset })` with `isKnownPreset` from `@moviemaker/engine/catalog`, and compiles in
  `'preview'` mode; the compiler's memo per revision (`WeakMap`) gives the same plan object for
  the same revision.
- A store change only marks the revision; the controller compiles the latest marked revision at
  the next animation frame (Q5.38 (b)), and, if its plan is not the one last sent, sends that
  object, uncopied, to the engine's `plan` and the host's `setPlan` (2026-12-10 and 2026-12-16
  criteria, MX7, PR4) and sets `state.plan` and `state.duration`. A revision the store passed
  through between two frames is never compiled or sent. *If Q5.38 (a), every revision is
  compiled and sent at once, and nothing here waits for a frame.*
- While paused, a new plan is drawn at `t` (one render, B7), `t` clamped to the new duration;
  while playing, the run goes on (stage 5.2's second criterion) and ends when the clock's time
  reaches the current plan's `duration` (Q5.39 (d): each run is started with
  `Number.MAX_SAFE_INTEGER` as the clock's duration, so `audio`'s clock is unchanged).
- A document change (Q5.51 (a): `OpenDocument.opened` differs, or the document appears or goes)
  is handled as in B4 before the new plan is sent.
- The plan's own `diagnostics` are not reported (Q5.45 (a): Phase 6's); a compile that throws is
  a programming error, rethrown asynchronously, the last plan kept.

*(2026-12-22, C3 as built, `622ccdf`; *B* unchanged, no root name: `plan-feed.ts` defines
internal `PlanFeedScheduler` (`requestFrame`, `cancelFrame`; a structural subset of *B2*'s
`PlaybackScheduler`, which is C6's), `PlanFeedTarget` (hooks `playhead`, `documentChanged`,
`sendPlan`, `clearPlan`, `settle`, `draw`; C6's `sendPlan` posts the engine's `plan`, calls the
driver's `planPosted()`, then `host.setPlan`, in that order), and `PlanFeed` (`flush()`,
`plan()`, `dispose()`). The session's readings, for the user to see: `flush()` is public and
idempotent, and C6 calls it at the start of each run frame and before a run's first `host.seek`
(so RV5 holds); a flush cancels the feed's pending frame; a document change is noticed at the
frame, `documentChanged()` called before `sendPlan`; an identical plan object sends nothing but
draws at 0 (the Coder's words); a stop is delayed until the next frame, or until C6 calls
`flush()` in a command; the feed marks a frame at creation if the store already holds a
document. RV6, TR11, and ER2 carry their own notes.)*

**B6. The audio: context, host, clock, and their recovery.** *(Stage 5.2's 2026-12-16 and
2026-12-18 criteria, G9, G14, G16; Q5.31 (b), Q5.32 (a), Q5.33 (a), Q5.43 (a), Q5.44 (a),
Q5.46 (a).)* No new public name besides the constants:

```ts
export const PLAYBACK_MAX_PLAY_RETRIES = 3;     // Q5.33 (a): attempts after the first
export const PLAYBACK_MAX_HOST_RECOVERIES = 3;  // Q5.43 (a): new hosts per controller (one per session, PG1)
export const PLAYBACK_FEED_POLL_MS = 100;       // Q5.44 (a): the playground's ISSUE_POLL_MS
```

- **Creation.** The first `play()` calls `audio.createContext()` and `context.resume()`
  synchronously (Q5.32 (a)), then `audio.startFeeder()` and `createMixPreviewHost({ context,
  workletUrl, feeder })`, the transport left to the host; then `host.setPlan(plan)` with the
  plan last sent, and `createPreviewClock({ audio: { context, host }, now })`. Without `audio`,
  or with the context at the wrong rate, the clock is `createPreviewClock({ now })` in
  `'system'` mode. Once a host exists it plays every plan, with or without audio segments
  (Q5.46 (a)).
- **A run.** `host.seek(mixFrameAt(from))`, `host.play()` when paused, then `clock.start(from,
  Number.MAX_SAFE_INTEGER)` (DR rules); `status` is `starting` until `clock.read()` is
  `running` (G14), then `playing`. A pause, a scrub, a seek, or the end calls `host.pause()`
  and `clock.stop()` together (G9).
- **G16.** A `play()` answering `{ ok: false }`, code `'unsupported'`, is retried while the clock
  holds, up to `PLAYBACK_MAX_PLAY_RETRIES` more times; a success after the clock fell to
  `'system'` restarts the run at the time then read; after the last, `sound` becomes
  `{ on: false, silence: 'unsupported' }` and the run goes on in `'system'` mode with one
  diagnostic (B8). *(Amended 2026-12-22, run 11b, K5: after the last failure the host is
  closed, its feeder terminated, and its reopen target removed (AU5); the silence then lasts as
  AU6 says, under Q5.61 (b) until the next `play()`, which makes a new feeder and host counted
  against `PLAYBACK_MAX_HOST_RECOVERIES`.)*
- **Feed and failures.** While a host exists, its `stats()` is read every
  `PLAYBACK_FEED_POLL_MS` (through the scheduler's timeout); each new issue goes once to
  `session.reportFeedIssues`, and each host is registered with `session.addReopenTarget(host)`
  when created and removed when closed. A `failure` (`processor-failed`, `feeder-failed`,
  `module-failed`) closes the host and terminates its feeder, and a new host on the same
  context replaces it, at most `PLAYBACK_MAX_HOST_RECOVERIES` times; a run under way restarts
  at the time read. Past the limit, or at once for a creation answering `'unsupported'`,
  `sound` turns silent and playback goes on in `'system'` mode (Q5.43 (a)). Which silences
  last, and until when, is AU6's alone (amended 2026-12-22, run 11b, K3, K30).
- **Closing.** `dispose` closes the host, terminates the feeder, and closes the context, which
  the host's own `close` leaves (stage 5.2's 2026-12-16 criterion). The controller exposes no
  host, context, or clock; the specs reach them through `stats()` (B7) and the playground's
  hook (B10).

*Under Q5.31 (b); if (a), creation and recovery leave the controller and B6 keeps only the run
and the polling. Under Q5.33 (a) and Q5.43 (a), the two limits are the numbers above; another
answer changes only the constants.*

*(2026-12-22, C4 as built, `24a59ef`; *B*'s code unchanged: `audio-preview.ts` defines
`PLAYBACK_MAX_PLAY_RETRIES` (3), the public types of *B1*'s note, and internal
`createAudioPreview(options, internals)`, `AudioPreview` (`gesture`, `setPlan`, `clearPlan`,
`startRun`, `stopRun`, `readClock`, `clockStats`, `sound`, `dispose`), and `AudioPreviewTarget`
(`waitingRunStart`, `runStarted(clock, from)`, `soundChanged`); `addReopenTarget` and
`reportDiagnostic` are passed in as plain functions (the controller passes
`session.addReopenTarget` and `store.reportDiagnostic`). The session's readings are on *F*'s C4
row and in the notes beside AU5, HR1, T26, and T29.)* *(2026-12-22, C5 as built, `bd307fb`;
*B*'s code unchanged: `PLAYBACK_MAX_HOST_RECOVERIES` and `PLAYBACK_FEED_POLL_MS` defined in
`audio-preview.ts`; `AudioPreviewOptions` gains `reportFeedIssues`, `setTimeout`, and
`clearTimeout`; the readings are on *F*'s C5 row and beside AU6, HR1, HR3, FE1, FE4, DP2, ER4,
and ER5.)*

**B7. The render path.** *(Stage 5.2's first criterion, G46's criterion, the 2026-12-18
criterion's DR and LF rules; Q5.35 (a).)*

```ts
// ===== @moviemaker/app-state root: the render path's counters =====
import type { Micros } from '@moviemaker/core';
import type { MixPreviewStats, PreviewClockStats } from '@moviemaker/audio';

/** A frame answered later than this after its display instant is counted late and not drawn again. */
export const PLAYBACK_LATE_AFTER_US: Micros = 45_000;

/** The playground's `SyncCounters`, kept by name, plus the scrub's and the paused renders. */
export interface PlaybackCounters {
  readonly posted: number;
  readonly answered: number;
  /** Answers that were `frame-skipped`. */
  readonly skipped: number;
  readonly late: number;
  readonly maxLatenessUs: number;
  readonly lastLatenessUs: number | null;
  /** Frames not posted because one was in flight while playing: the frames dropped. */
  readonly waits: number;
  /** Requests replaced, unposted, by a later one while one was in flight (scrub, paused edits). */
  readonly replaced: number;
  readonly holds: number;
  readonly behindClock: number;
  /** The estimate of how long after a post its picture is seen (median of the last 8 round trips
   *  plus a frame interval); null before an answer. */
  readonly leadMs: number | null;
}

export interface PlaybackStats {
  readonly state: PlaybackState;
  readonly counters: PlaybackCounters;
  /** Null before a clock exists. */
  readonly clock: PreviewClockStats | null;
  /** Null without a host; the host's `stats()` as it answered. */
  readonly host: MixPreviewStats | null;
}
```

*Semantics.* At most **one** render is in flight, in every state (G46's bound, Q5.35 (a)). While
playing, each animation frame asks the clock for its time at the picture's display instant
(`now + lead`) and posts it only if no render is in flight and the time is later than the last
posted (the C4 fix `ae37a46`); a frame answered more than `PLAYBACK_LATE_AFTER_US` after its
instant is counted late. While paused or scrubbing, a request made while one is in flight
replaces the single pending one (`replaced`), which is posted when the answer comes unless it
asks for the time just answered; so a burst of scrub steps posts at most two renders, the
first and the latest (the first criterion). The request IDs come from the port's
`nextRequestId()` (Q5.50 (a)); an answer to another ID is ignored, and a `frame-skipped` frees
the slot as a `frame-ready` does. The UI gets the counters through `counters()` and `stats()`,
never as state changes (Q5.45 (a), Phase 4 Q4.30 (a)). An engine detached with a render in flight
frees the slot. *Under Q5.35 (a); if (b), two in flight, then G46's bound is 2 and `waits`
counts the third.* *(Added 2026-12-22, run 11b: while paused or ended, a render answered
`frame-skipped` `context-lost` is asked again every 100 ms through the scheduler's `setTimeout`
(RQ11, Q5.60 (b)); the 100 ms is an internal constant of `controller.ts`, not a root export. A
render for a playhead at `duration` asks for `duration − 1` µs (TR11, Q5.59 (a)).)*

*(2026-12-22, C2 as built, `bfe8036`; *B* unchanged: `render-driver.ts` defines
`PLAYBACK_LATE_AFTER_US` and `PlaybackCounters` as above, and internal `createRenderDriver`,
`createRenderSender`, and `playbackStartTime`, none exported from the root yet (C6 does). The
session's own internal choices, for the user to see: an internal `RenderObserver` (optional
`clockRead` and `frameAnswered` callbacks) lets a copied test keep its flash assertion while
the flash log stays in the playground; `restart(clock)` drops the unused `from` argument.)*

**B8. Diagnostics.** *(Q5.45 (a); a change to 5.1's *B1* as accepted.)* The controller reports
through `session.store.reportDiagnostic`, which 5.1's public store already has, so **no session
method is added** (*B3* unchanged; Q5.45's recommendation names one, which the store makes
unneeded: a dated note is beside Q5.45 in *Options*). Reported:

| Key | Kind | Code | When |
|---|---|---|---|
| `playback:host-failed` | `'playback'` | the failure's code | each host `failure` (B6), replaced by the next |
| `playback:host-unavailable` | `'playback'` | `'unsupported'` or `'wrong-sample-rate'` | no host can run; silent from then on |
| `playback:play-failed` | `'playback'` | `'unsupported'` | the G16 retries ran out |
| `engine:<code>[:<assetId or presetId>]` | `'engine'` | the `EngineDiagnostic`'s `code` | each `diagnostic` message from the attached worker |

The message is for logs, never UI text, as 5.1's. Two changes to 5.1's accepted *B1*, each for
the user to accept with *B*:

- *(2026-12-22, proposed, Q5.45 (a))* `DiagnosticKind` gains `'playback'`:
  `'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback'`.
- *(2026-12-22, proposed, Q5.51 (a))* `OpenDocument` gains `readonly opened: number`, increasing
  per session at each New, Open, or restore that succeeds and kept by every edit, so a document
  change is seen by a field (B5) rather than guessed from the history. *(2026-12-22, as built
  in C1, `47893da`: the counter starts at 1, as the store's notice IDs do; the plan did not
  say, so this is the session's decision. `document/controller.ts` unchanged: it calls
  `setDocument` only on success.)*

*If Q5.45 (b), the controller reports nothing, B4 gains a `lastFailure` the app reads, and *B1*
keeps its five kinds; if (c), the three playback keys use `'engine'` and *B1* keeps its five
kinds. If Q5.51 (b), `OpenDocument` is unchanged and the app calls a `documentChanged()` method
added to B4 after each New, Open, restore, or Close.*

**B9. Test-only pieces.** *(Test instructions, *Unit test style*, *app-state tests*; Q5.49 (a).)*
No test-only entry point and no shared helper file: each fake is local to its test file, as the
*app-state tests* convention says, and `platform`'s fakes come from
`@moviemaker/platform/testing` where a real session is built.

- **An internal seam**, `createPlaybackControllerWith(options, internals)` in `controller.ts`,
  not exported from the root (as `audio`'s `createMixPreviewHostWith`): `internals` may replace
  `createMixPreviewHost` and `createPreviewClock`, so the rules of B6 run over a recording fake
  host (seek, play answers scripted per call, `stats()` with issues and a `failure`) and a fake
  clock (scripted readings), and over the real clock with a fake `PreviewClockContext`.
- **A local fake scheduler** (`advance(ms)`, frames run by hand with their timestamps), a
  **local fake engine port** recording `plan` and `render` posts and answering them when the
  test says, and a **local fake `PlaybackAudioPorts`** whose context records `resume()` and
  whether it was called before the first await, and whose feeder records `terminate`.
- **The session** is either `startAppSession` over `createFakePlatform` and a fake job worker (as
  5.1's session tests) or a local `PlaybackSession` fake over 5.1's store; no DOM global is read
  (the getters of *app-state tests*).

**B10. The playground.** *(Q5.48 (a), Q5.49 (a), Q5.50 (a); stage 5.2's 2026-12-18 criterion.)*

- **Replaced:** `apps/playground/src/sync-check.ts`'s run (its module state, `begin`,
  `stopRun`, the frame loop) and `sync-play.ts`'s `createSyncDriver` and `syncStartTime`, whose
  rules move to `render-driver.ts` and the controller (B7, B4); `sync-play.ts` keeps the flash
  log and `withRenderDelay`, which are the playground's test material. `mix-preview-check.ts`'s
  context, feeding worker, and host creation give way to the controller's `PlaybackAudioPorts`,
  which the playground builds from its `mix.worklet.ts` URL and `mix-feed.worker.ts`; its tone and
  crossfade checks keep their host for the Phase 4 specs.
- **Kept, renamed:** `play.ts`'s 33 333 µs stepper (Phase 3 Q3.21) as the decode check behind
  `playback.spec.ts` and the benchmark, under a name that is not "play" (the name is part *F*'s).
- **Wiring:** the playground creates the controller after its session (`app-session.ts`), gives
  the `EngineView`'s worker to `attachEngine` through a port whose `nextRequestId` is the view's
  own counter, and detaches it while a fixture view posts its own `plan` (Q5.50 (a)); its
  `visibilitychange` calls `setHidden`.
- **The hook:** `moviemakerPlayground.playback`, replacing `SyncPlayHook`: `arm` builds the sync,
  silent, tone, or crossfade project and opens it with `session.documents.newDocument(project,
  { discard: true })` (so the controller plays a document, not a plan); `started()`, `pause()`,
  `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit(...)` (a store command while
  playing), `setHidden(hidden)`, `state()`, `stats()`, `flashes()`, `setRenderDelay(ms)`,
  `suspendContext()`, `failFeeder()` (terminates the feeding worker, for the recovery check), and
  `close()`. The spec still clicks *Play* for the gesture. The names are part *F*'s to fix.
  *(Amended 2026-12-22, run 11b: the hook also has `read()`, calling the controller's
  `readClock()` (CL7, Q5.63 (a)); the wiring passes the page's `PlaybackScheduler` (B2, K7); the
  control is *Play movie* (*F*'s C10).)* *(Note 2026-12-22, C11 `654f71e`: the hook also has
  `play()` (a resume from the page; the first run still needs the click) and `counters()`;
  `edit('volume')` has no command behind it (Q5.65, accepted 2026-12-23: (a), for the test hook
  only); the names as built are on *F*'s C11
  row.)* *(Note 2026-12-23, Q5.67 (a): the hook also has `diagnostics()` (the store's
  `diagnostics`) and `stateLog()` (the controller's state changes since the last `arm`, each
  with the clock reading), test-only, added by C13 for T90, T93, and T94.)*

**What 5.2 reads from 5.1 and from `audio`, `engine`, `media`, and `core`.**

| Name | Package | Used for |
|---|---|---|
| `AppSession` (`store`, `reportFeedIssues`, `addReopenTarget`) | `app-state` (5.1) | the controller's session input (B2), the feed path (B6) |
| `AppStateStore.subscribe`, `getState`, `reportDiagnostic`; `selectRevision` | `app-state` (5.1) | revisions to plans (B5), diagnostics (B8) |
| `OpenDocument` (`opened`, proposed) | `app-state` (5.1) | document changes (B5, Q5.51) |
| `DiagnosticKind` (`'playback'`, proposed), `Diagnostic` | `app-state` (5.1) | B8 |
| `createCompiler`, `EditPlan`, `Asset`, `CompileMode`, `ResolvedMedia`, `Micros` | `core` | one compiler per controller (B5) |
| `isKnownPreset` | `engine/catalog` | the compiler's preset check (B5) |
| `HostMessage`, `WorkerMessage`, `EngineDiagnostic` | `engine` | the engine port (B2), render answers (B7), engine diagnostics (B8) |
| `createMixPreviewHost`, `MixPreviewHost`, `MixPreviewStats`, `MixPreviewFailureCode`, `MIX_SAMPLE_RATE` | `audio` | the host's creation, run, polling, and recovery (B6) |
| `createPreviewClock`, `mixFrameAt`, `PreviewClock`, `PreviewClockStats` | `audio` | the clock and its runs (B6, B7) |
| `MixFeedIssue` | `audio` | passed on to `reportFeedIssues` (B6) |
| `createPreparedAudioSource` | `media` | not by the controller: the app's feeding worker (B2's `startFeeder`) |

### C. Rules (accepted 2026-12-22, under the recommended answers)

Each rule is tagged for the tests (*D*) to cite, states one thing a test can observe, and names
where it comes from: a stage 5.2 criterion, a question of §5, an architecture section, or a
Phase 4 rule it keeps ([Phase 4](phase-4-audio.md) stage 4.4 *Plan* DR and LF, CK and FB;
stage 4.3 PR4, SK3, PL2; stage 4.2 MX7). Every rule is written under the **recommended** answer
of each question it names, marked `Q5.xx (a)`; where another option would change it, a short
*if (b)* says how. Nothing here decides a question; Q5.52 to Q5.54 are new, from writing this
part (§5). The tags are new to this document (those already in it are AS, CP, DC, DH, DR, FD,
FI, HO, JW, MP, MX, PL, PR, RC, RO, SK, ST, SU, SW, and WL): **RQ** render requests, **SB**
scrubbing, **TR** transport (play, pause, seek, resume, the end), **CL** the clock, **AU** the
audio's start (the gesture, creation, G16), **HR** host failure and recovery, **FE** feed issues
and reopen, **RV** revisions to plans, **ED** edits while playing, **DO** document changes,
**VS** visibility, **EP** the engine port, **DG** diagnostics, **DP** dispose, **ER** errors at
the boundaries, **PD** package and dependencies, **PG** the playground. 83 rules.
*(Amended 2026-12-22, run 11a: 89 rules. Six rules added from *K* and §5, each under its
question's recommended answer: RQ11 (Q5.60), TR11 (Q5.59), CL6 (Q5.62), CL7 (Q5.63), AU6
(Q5.61, the silences that last), ER5 (Q5.55); RQ2, AU2 to AU5, CL1, CL3, HR3, ER4, PD1, and
PD2 amended, each with a dated note. No tag renumbered.)*
*(Amended 2026-12-23, Q5.72 (a), after R's review of `24dc182` (*K* K53): 92 rules. Three
rules added, each appended to its group: TR12 (a superseded host `play()` that answers
`unsupported`, R's O4), TR13 (minus zero, R's R5), and ER6 (re-entrant listeners, R's R1 to
R4); RV6's reading confirmed by the user; CL4, EP3, EP4, and RV6 gain the tests R found
missing (*D*, T107 to T109). No tag renumbered.)*
*(Amended 2026-12-23, Q5.73 (a), after R's re-check of `03f0c2c` (*K* K54): 94 rules. Two
rules added, each appended to its group: ER7 (notifications sent outside a command, by the
audio's background events and by the plan feed, under ER6's deferral and epoch guards; R's
N1, N1b/N2, N2b, N11, N12) and RV7 (*B3*'s invariant as a rule: every notified state has
`t` in `[0, duration]`, `duration` 0 implying `t` 0; R's N12, N12a). No tag renumbered.)*
One reading of the code beside them: `audio`'s clock resets its mode to `'audio'` at each
`start` (`preview-clock.ts`, FB3), which AU5's and HR2's restarts rely on.

*Observed* names what a Node test reads, over the fakes of *B9*: the fake engine port's posts
and the answers the test gives, the fake host's and fake clock's call logs, `getState()` and the
listener's calls, `counters()` and `stats()`, the fake scheduler's pending frames and timeouts,
and the store's diagnostics. A rule observed only in Chrome or by hand says so. The rules of
the playground's driver are kept as the code at `23b7c91` has them (`sync-play.ts`'s
`createSyncDriver`, `sync-check.ts`'s run), not as first planned in Phase 4.

**Render requests (RQ).** Stage 5.2's first criterion, G46's criterion; B7; architecture
§8.2, §14.1.

- **RQ1 One in flight.** In every state (paused, scrubbing, starting, playing, ended), at most
  one `render` the controller posted is unanswered. *Observed:* across any script, the fake
  port's `render` posts minus the answers given never exceed 1. *(G46; Q5.35 (a); if (b), 2.)*
- **RQ2 Latest wins, paused or scrubbing.** A request made while a render is in flight replaces
  the single pending one, counted in `replaced`; when the answer comes the pending one is posted,
  unless it asks for the time just answered by a `frame-ready` and no plan has been posted since
  that render was posted. *Observed:* N `scrubTo` calls
  with no answer post one render; after its answer, exactly one more, at the last time;
  `replaced` is N − 2; a pending request at the time just answered, made after a new plan was
  posted, is posted. *(First criterion; Q5.35 (a).)* *(Amended 2026-12-22, run 11a, K1: the
  time just answered was drawn from the plan of its render; after a new plan (RV6, ED1, DO1,
  EP1) a request for the same time is a new picture and is never dropped. Tested by T9 and
  T19.)*
- **RQ3 No backlog.** Once a burst ends and each render posted is answered, nothing more is
  posted, and the last render posted is at the burst's last time. *Observed:* the port's log
  after the last answer. *(First criterion; architecture §14.1.)*
- **RQ4 One post per frame while playing.** At each animation frame of a run the controller
  reads the clock once at the display instant (`now + lead`) and posts at most one render, at
  that reading's `t`; with a render in flight it posts nothing and counts a `wait`. *Observed:*
  fake scheduler frames and a scripted fake clock. *(DR1; `createSyncDriver.tick`.)*
- **RQ5 The picture never goes back.** Within a run (from a run's start or restart), a render is
  posted only for a `t` later than every `t` posted since; a reading equal to the last posted,
  or earlier than the latest posted, counts a `hold`; a reading below the clock's time now
  (`clock.read(now).t`) counts `behindClock`; a `frame-skipped` answer lets the same `t` be asked
  again, never an earlier one; a restart clears the floor. *Observed:* a scripted shrinking lead
  and a skipped answer. *(DR1 and LF2 as amended at C4 and C5, the fix `ae37a46`; 2026-12-18
  criterion.)*
- **RQ6 The lead.** `leadMs` is the median of the last 8 round trips (post to `frame-ready` or
  `frame-skipped`) plus the median of the last 8 frame intervals; before 8 round trips it is
  2 × 16.7 ms. *Observed:* `counters().leadMs` after scripted answers. *(DR2.)*
- **RQ7 Late frames.** A `frame-ready` answered at instant `T` for time `t`, posted while the
  clock read `running`, is late when `clock.read(T).t − t > PLAYBACK_LATE_AFTER_US` (45 000);
  `late`, `maxLatenessUs` (never below 0), and `lastLatenessUs` are kept; a late frame is
  neither posted again nor reported as a diagnostic. An answer to a render posted before the
  run's last restart frees the slot and is not judged. *Observed:* counters with a scripted
  clock. *(LF1, LF3; 2026-12-18 criterion; Q5.45 (a).)* *(Note 2026-12-22, C2 `bfe8036`, for
  the user; the rule unchanged: the driver judges lateness for every frame a run posts,
  including while the clock holds, as `createSyncDriver` did, so "posted while the clock read
  `running`" is wider in the code than in this wording. A literal gap, not a change.)*
- **RQ8 Answers.** A `frame-ready` or `frame-skipped` carrying an ID the controller took frees
  the slot, a `frame-skipped` counted in `skipped`; an answer carrying another ID (the app's
  captures and its own renders) changes no counter and frees nothing. *Observed:* an answer with
  a foreign ID. *(Q5.50 (a).)*
- **RQ9 Dropping is not asking.** No render is posted for a time the clock has passed; the
  frames not drawn are the frames not posted (`waits`, `holds`, `behindClock`); the engine gets
  no new message and no new `FrameSkipReason`. *Observed:* RQ4 and RQ5's scripts; *PD2*.
  *(LF2; architecture §8.2.)*
- **RQ10 IDs.** Each render's `requestId` comes from one call of the port's `nextRequestId()`,
  and no ID is posted twice. *Observed:* the fake port's counter. *(Q5.50 (a).)*
- **RQ11 A paused render lost with the context is asked again.** *(Added 2026-12-22, run 11a,
  K27.)* While `paused` or `ended`, a render answered `frame-skipped` with reason
  `context-lost` is requested again, at the same time and under RQ2, after 100 ms through the
  scheduler's `setTimeout`, and again after each such answer, until a `frame-ready` answers it;
  any command (`play`, `seek`, `beginScrub`), a new plan, a detach (EP4), or `dispose` clears
  the pending timeout, and at most one is pending. While `starting` or `playing` nothing is
  scheduled for it (RQ5 asks at the next frame). *Observed:* the fake scheduler's timeouts and
  the fake port's posts after scripted `context-lost` answers. *(Q5.60 (b); if (a), no rule: the
  canvas stays as the loss left it until a command; if (c), an `engine` change against PD2.)*
  *(Note 2026-12-22, C2 `bfe8036`: the driver's `answered` carries no skip reason, so C7
  reads `context-lost` from the answer message in the controller.)* *(Note 2026-12-22, C7
  `98fcbd5`: built so, the timer in `controller.ts`, armed by the attach listener and cleared
  by `frame-ready`, the three commands, a plan sent or cleared, a document change, a detach,
  and `dispose`; the document change, beyond T101's six rows, has its own test.)*

**Scrubbing (SB).** B4; Q5.36 (a), Q5.37 (a).

- **SB1 Begin.** `beginScrub()` is refused `no-document`, `scrubbing`, or `disposed`; otherwise
  `scrubbing` becomes true and `status` `paused`; a run under way is stopped as by TR4 and
  remembered, and a pending `play()` settles `{ ok: false, refused: 'stopped' }`. *Observed:*
  state and the fake host's `pause` and the fake clock's `stop`. *(Q5.37 (a); if (b), the run
  goes on and nothing is stopped.)*
- **SB2 Steps are picture only.** `scrubTo(t)` during a scrub clamps `t` to [0, `duration`],
  sets `state.t`, and requests a render under RQ2; it calls no host method and starts no clock.
  *Observed:* the fake host's log is empty across the scrub. *(Q5.36 (a); if (b), each step
  also calls `host.seek(mixFrameAt(t))` with the host playing; 2026-12-16 criterion.)*
- **SB3 Outside a scrub.** `scrubTo` when no scrub is in progress posts nothing and changes no
  state. *(B4.)*
- **SB4 End.** `endScrub()` is refused `no-scrub` without a scrub; otherwise `scrubbing` becomes
  false and, if SB1 stopped a run, a run restarts at the scrub's last `t` with exactly one
  `host.seek(mixFrameAt(t))` and TR3's order; if none was stopped, no host method is called and
  the next `play()` seeks. *Observed:* one `seek` per scrub in the fake host's log. *(Q5.36 (a),
  Q5.37 (a); 2026-12-16 criterion: "when a scrub seeks the audio".)*
- **SB5 A scrub ended for it.** A document change (DO1), hiding (VS1), and `dispose` end or drop
  the scrub's remembered run, so no run restarts. *(Q5.47 (a), Q5.54 (a).)*

**Transport (TR).** B4, B6; the 2026-12-18 criterion's DR rules; Q5.39 (d), Q5.40 (a),
Q5.41 (a).

- **TR1 Play.** `play()` is refused `no-document`, `scrubbing`, or `disposed` (resolved, never
  rejected); otherwise `status` becomes `starting` before `play()` returns, the run starts at
  `t`, or at 0 when `status` is `ended` (`syncStartTime`), and the promise resolves
  `{ ok: true, from, sound }` once `status` is `playing` (CL2). *(B4; Q5.40 (a); if (b), the end
  already set `t` to 0.)* *(Note 2026-12-22, C6 `a8ed06e`: before the run has a clock (AU3's
  host still being made), a run's answer takes `state.t` as its `from`; a reading **to confirm
  at R**. No rule edited.)*
- **TR2 One run.** `play()` while `starting` or `playing` answers the same promise object and
  calls nothing on the host or the clock. *Observed:* two calls, one `host.play`. *(B4.)*
- **TR3 A run's order.** With a host: `host.seek(mixFrameAt(from))`, then `host.play()` when the
  host is paused, then `clock.start(from, Number.MAX_SAFE_INTEGER)`, in that order and in one
  synchronous step once the host exists; without one, `clock.start` alone. *Observed:* the fake
  host's and clock's merged call log. *(DR4; CK8; Q5.39 (d); if (a) to (c), the clock's duration
  is the plan's.)*
- **TR4 Pause.** `pause()` while `starting` or `playing` calls `host.pause()` and `clock.stop()`
  in the same synchronous call (the clock cannot see the host paused, G9), sets `t` to
  `clock.stop()`'s answer and `status` to `paused`, cancels the run's pending frame, settles a
  pending `play()` with `stopped`, and answers `t`; after it no render is posted until the next
  command. `pause()` while `paused` or `ended` answers `t` and calls nothing. *Observed:* the
  scheduler has no frame pending. *(G9; DR4; Q5.41 (a).)*
- **TR5 Seek while stopped.** `seek(t)` while `paused` or `ended` clamps `t` to [0,
  `duration`], sets `state.t` and `status` `paused`, and requests one render (RQ2); it calls no
  host method (the next run seeks, TR7). It throws `RangeError` for a `t` that is not a
  non-negative safe integer, and is refused `no-document`, `scrubbing`, or `disposed`.
  *(B4; Q5.36 (a).)*
- **TR6 Seek while running.** `seek(t)` while `starting` or `playing` restarts the run at the
  clamped `t`: `host.seek(mixFrameAt(t))` and `clock.start(t, Number.MAX_SAFE_INTEGER)`, no
  second `host.play()`, RQ5's floor cleared, `status` `starting`; a pending `play()` settles
  `stopped`. *(DR4; `seekSyncPlay`; B4; Q5.37 (a).)*
- **TR7 Resume is a seek and a play.** Every run from `paused` calls `host.seek(mixFrameAt(t))`
  before `host.play()`, even at the paused `t`, so sound and picture restart together after one
  priming (SK3). *(Q5.41 (a); Phase 4 Q4.33 (a).)*
- **TR8 The end.** At the first frame whose reading at now (`clock.read(now).t`) is at or past
  the current plan's `duration`, the controller pauses the host and stops the clock together
  (TR4's pair), sets `t` to `duration` and `status` to `ended`, and stops requesting frames; a
  frame whose reading at the display instant reaches `duration` while the reading at now does
  not posts nothing and counts a `hold`. No render is posted at or past `duration`.
  *(Q5.39 (d), Q5.40 (a); CK6 as the controller's own; `createSyncDriver.tick`'s `ended`.)*
  *(Note 2026-12-22, C6 `a8ed06e`: built with an internal clock wrapper that reports `'ended'`
  once the reading reaches `duration`, which gives the render driver this rule's hold at the
  display instant.)*
- **TR9 No loop.** After `ended` nothing is posted and no host or clock method is called until a
  command. *(Q5.40 (a); if (c), a `loop` option restarts the run at 0 instead.)*
- **TR10 An empty movie.** `play()` with a document whose plan's `duration` is 0 creates the
  context in the gesture as AU1 says, starts no run, leaves the state unchanged, and resolves
  `{ ok: false, refused: 'empty' }`. *(Q5.52 (a), a new `PlaybackRefusal` in B4; if (b), the run
  starts and ends at its first frame and `play()` resolves `stopped`.)*
- **TR11 The picture at the end.** *(Added 2026-12-22, run 11a, K26.)* A render the controller
  posts for a playhead at `duration`, when `duration` > 0 (RV6, EP1, TR5, SB2, RQ11), asks the
  engine for `duration − 1` µs, so the end shows the movie's last frame, not the background;
  `state.t` stays `duration`, and RQ2 compares the time asked. A render for any other `t` asks
  for `t`. *Observed:* the fake port's `render` times after a seek to `duration` and after an
  edit while `ended`. *(Q5.59 (a); `render-frame.ts` line 103 draws a segment for `start ≤ t <
  end`; if (b), no rule and the end may show the background; if (c), every clamp is to
  `duration − 1` and TR8 and *B3* change.)* *(Note 2026-12-22, C3 `622ccdf`: the plan feed's
  `draw(t)` hook passes the playhead `t`; C6's hook maps a playhead at `duration` to
  `duration − 1`.)*
- **TR12 A superseded host `play()` that fails.** *(Added 2026-12-23, Q5.72 (a), R's O4, *K*
  K53.)* When a run is restarted (a seek, TR6) while its `host.play()` is still pending, and
  that `host.play()` then answers `{ ok: false }` with `'unsupported'`, the host counts as
  paused: the next run on that host (the next seek while running, or the next `play()`) calls
  `host.play()` again in TR3's order, and AU5's retries apply to that call. TR6's "no second
  `host.play()`" holds only while the host is playing or its `host.play()` is pending. The
  Reviewer's first remedy; the other one, reporting the silence instead, is not taken.
  *Observed:* FH's `play()` held, then `play()`, a seek, the held answer `unsupported`, frames,
  and a second seek: the fake host's log has a second `play`. *(TR3, TR6; AU5, G16.)*
  *(2026-12-23, as built in remediation 3, `03f0c2c`: `audio-preview.ts` counts the host's
  `play()` calls (`playCalls`); after a seek while `host.play()` is pending, when that call
  answers `unsupported`, the next run on that host calls `host.play()` again. T106.)*
- **TR13 Minus zero is zero.** *(Added 2026-12-23, Q5.72 (a), R's R5, *K* K53.)* `seek` and
  `scrubTo` accept `-0` as `0`: neither throws, `state.t` is never `-0`
  (`Object.is(state.t, -0)` is false), and a render asks for `0`. Every other value keeps
  ER1's `RangeError` rule. *Observed:* `seek(-0)` from 3 s, and `scrubTo(-0)` during a scrub.
  *(ADR-0003; ER1.)* *(2026-12-23, as built in remediation 3, `03f0c2c`: `controller.ts`
  turns `-0` into `0` in `seek` and `scrubTo`. T110.)*

**The clock (CL).** B6; the 2026-12-18 criterion; Phase 4 Q4.26 (a); architecture §10.3.

- **CL1 Which clock.** With a running host the clock is `createPreviewClock({ audio: { context,
  host }, now })` (`'audio'`); with no `audio` ports, a context at the wrong rate, or the sound
  silent for `unsupported` or `host-failed`, it is `createPreviewClock({ now })` (`'system'`).
  With a host, a plan with no audio segment also runs on the `'audio'` clock. *Observed:*
  `stats().clock.mode`. *(Q5.46 (a); if (b), a plan with no audio segment runs on `'system'` and
  an edit adding the first sound restarts the run on `'audio'`.)* *(Amended 2026-12-22, run
  11a, K3: "silent" means any of AU6's silences while it lasts, `wrong-sample-rate` included.)*
- **CL2 Playing is the clock running.** `status` becomes `playing` only at a frame whose
  `clock.read(now)` state is `running`, and never because `host.play()` resolved. *Observed:*
  the fake host's `play` resolved `{ ok: true }` while the fake clock reads `holding` leaves
  `starting`; the clock reading `running` turns it `playing` at the next frame and resolves
  `play()`. *(G14.)*
- **CL3 A hold in a run.** A frame whose reading is `holding` after `playing` (a seek's priming,
  a suspended context) sets `status` back to `starting` until a reading is `running` again.
  *(Q5.34 (a); if (b), `status` stays `playing` and B3's `waiting` is set.)* *(Amended
  2026-12-22, run 11a, K28: under Q5.62 (b) a context that is not `running` after the run
  reached `playing` on the `'audio'` clock is CL6's, a pause; CL3 keeps the other holds, such as
  a seek's priming. If Q5.62 (a), CL3 covers the suspended context as written.)* *(Decision of
  the user, 2026-12-22, from C12, *K* K47, option (a): a context suspended **before** the run
  has reached `playing` on the `'audio'` clock since its last start is not CL6's: the clock's
  own hold (FB1) gives CL3's `starting`, and its fall at the hold limit (FB2, FB3) is CL4's.
  No rule names that case; it is read from CL3 and CL4 only, a known gap for R. No rule
  changed.)*
- **CL4 The clock's own fall.** The fall from `'audio'` to `'system'` within a run (FB2) and the
  absence of a switch back (FB3) are the clock's; the controller restarts a run on its own only
  for AU5's late success and HR2's new host. *Observed:* no `clock.start` when the fake clock's
  mode changes. *(FB2, FB3.)* *(Note 2026-12-23, R's P5, *K* K53: no test caught a mutant
  that restarts the run on the clock's fall after `playing`; T109 pins it, Q5.72 (a).)*
- **CL5 Frames only while running.** The controller requests animation frames only while
  `starting` or `playing`, and, paused, for one pending revision (RV2); while `paused` or
  `ended` with nothing marked, the scheduler has no frame pending. *(CK10's hidden-tab cost;
  B2's scheduler.)*
- **CL6 A context suspended during a run pauses.** *(Added 2026-12-22, run 11a, K28.)* At a
  frame of a run that has reached `playing` on the `'audio'` clock since its last start, when the
  context's `state` is neither `running` nor `closed`, the controller pauses as TR4 does (the
  host paused and the clock stopped together, `t` from `clock.stop()`, `status` `paused`, the
  frame cancelled), before CL3 reads the hold; `sound` is unchanged and no diagnostic is
  reported. The next `play()` resumes the context in its gesture (AU1). A run on the
  `'system'` clock (a silence of AU6, or the clock's own fall, CL4, while AU5 retries) is not
  paused by it. *Observed:* the fake context's `state` set to `suspended` (and to
  `interrupted`) during a fake run. *(Q5.62 (b); if (a), no rule: CL3's hold, then the clock's
  fall; if (c), one `context.resume()` outside a gesture, then a pause only if the clock falls.
  Android's audio focus is checked on a device in Phase 9 stage 9.5.)* *(Note 2026-12-22, C6
  `a8ed06e`: the context's state is read through an internal wrapper around `createContext`;
  a test checks that a `closed` context does not pause a run (*K* K46's note).)* *(Decision of
  the user, 2026-12-22, from C12, *K* K47: Q5.62 (b) and this rule stand. CL6 applies only to a
  run that has reached `playing` on the `'audio'` clock since its last start; the Phase 4
  fallback case of `preview-clock.spec.ts` therefore suspends the context before that (D6's
  note). A suspension during a run is checked by T103 in Node and on a device in Phase 9 stage
  9.5, not in Chrome.)*
- **CL7 A synchronous reading of the clock.** *(Added 2026-12-22, run 11a, K22.)*
  `readClock()` answers, without awaiting, the current run's clock read at the scheduler's now
  (`{ t, state, mode }`, `holding` and the mode included) while a run has a clock, and otherwise
  `{ t: state.t, state: 'paused', mode: 'system' }` (paused, ended, starting before AU3's host,
  no document, disposed); it calls no host or clock method other than `read` and posts nothing.
  *Observed:* the reading against the fake clock's scripted answer, and the fallback reading in
  each state. *(Q5.63 (a), a method of *B4*; the playground's hook's `read()` calls it (PG6,
  D6); if (b), no rule and the hook builds a reading from `getState()`; if (c), no rule and
  D6's two whole-reading assertions change, the user's alone.)*

**The audio's start (AU).** B2, B6; the 2026-12-16 and 2026-12-18 criteria; Q5.31 (b),
Q5.32 (a), Q5.33 (a).

- **AU1 The gesture.** The first `play()` with `audio` ports calls `audio.createContext()` and
  `context.resume()` before it returns, with no await before them; a later `play()` whose
  context is `suspended` calls `context.resume()` the same way. *Observed:* the fake context
  records `resume` before `play()` returns its promise. *(R's DR4 note; Q5.32 (a); if (b), the
  creation follows awaits and Electron and the WebView are checked in this stage.)*
- **AU2 The sample rate.** A context whose `sampleRate` is not `MIX_SAMPLE_RATE` is closed; no
  feeder or host is made; `sound` is `{ on: false, silence: 'wrong-sample-rate' }` until
  `dispose`, one `playback:host-unavailable` diagnostic is reported, and the run goes on on a
  `'system'` clock. *(B2, B6.)* *(Amended 2026-12-22, run 11a, K3: one of AU6's lasting
  silences.)*
- **AU3 Creation.** Once per host: `audio.startFeeder()` once, `createMixPreviewHost({ context,
  workletUrl, feeder })` once, the transport left to the host; when it answers a host,
  `host.setPlan` with the plan last sent, then the clock (CL1), then the run waiting for it
  (TR3); `status` is `starting` meanwhile. *Observed:* the order in the merged log over a
  deferred fake creation. *(2026-12-16 criterion; Q5.31 (b); if (a), the app passes the host and
  AU3 is the app's.)* *(Amended 2026-12-22, run 11a, K2: while the creation is awaited no host
  or clock exists, so a `pause()` (TR4, VS1, SB1) calls neither, sets `status` `paused`, and
  settles the pending `play()` `stopped`, and a `seek(t)` (TR6) moves `state.t` and settles the
  pending `play()` `stopped`, `status` staying `starting`. When the host arrives it is
  registered (FE3) and given the plan last sent in every case; the run waits for it only while
  `status` is still `starting`, and then starts at the `state.t` of that moment (TR3: one
  `host.seek(mixFrameAt(t))`, `host.play()`, `clock.start(t, …)`); if `status` is no longer
  `starting`, no run starts, no `host.seek`, `host.play`, or `clock.start` is called, and the
  next `play()` runs on that host. Tested by T25 and T47.)*
- **AU4 Creation refused.** A creation answering `unsupported` terminates its feeder, sets
  `sound` to `{ on: false, silence: 'unsupported' }` until `dispose`, reports one
  `playback:host-unavailable`, makes no further host, and runs on `'system'`; a creation
  answering `module-failed` is a failure under HR1. *(Q5.43 (a).)* *(Amended 2026-12-22, run
  11a, K3: one of AU6's lasting silences; ER5 treats an audio port that throws the same way.)*
- **AU5 G16: retry, never stop.** During a run, a `host.play()` answering `{ ok: false }` with
  code `'unsupported'` is followed by another `host.play()`, up to `PLAYBACK_MAX_PLAY_RETRIES`
  (3) more per run, while the run goes on and `status` never becomes `paused` for it; a success
  while the clock still holds changes nothing more; a success after the clock fell to
  `'system'` restarts the run at `clock.read().t` (`host.seek`, `clock.start`). After the last
  failure: one `playback:play-failed`, `sound` `{ on: false, silence: 'unsupported' }` until
  `dispose`, the host closed, its feeder terminated, its reopen target removed, and the run
  goes on on a `'system'` clock. A `pause`, a seek, or the end stops the retries. *Observed:* a
  fake host scripted to fail N times, for N from 1 to 4. *(G16, the criterion's test;
  Q5.33 (a).)* *(Amended 2026-12-22, run 11a, K30: under Q5.61 (b) the silence lasts until
  `dispose` or the next `play()`, which AU6 says; if Q5.61 (a), until `dispose` as written.)*
  *(Note 2026-12-22, C4 `24a59ef`, the session's readings: in C4 the silence lasts until
  `dispose`, AU6's next `play()` being C5's; a seek or a restart stops the retry chain (T29); a
  still-pending `play()` that later fails is ignored, that host never retried; a late ok still
  turns the sound on.)* *(Note 2026-12-22, C5 `bd307fb`: AU6's next `play()` built; the silence
  lasts until `dispose` or that `play()`, a run asked for without a new `play()`'s gesture
  making no host.)*
- **AU6 Which silences last.** *(Added 2026-12-22, run 11a, K3, K30; the one statement of it,
  which CL1, AU2, AU4, AU5, HR3, and ER5 follow.)* A silence of `wrong-sample-rate` (AU2), of
  `unsupported` from a refused creation (AU4) or an audio port that throws (ER5), and of
  `host-failed` (HR3) lasts until `dispose`: no later command makes a feeder or a host. A
  silence of `unsupported` that AU5's retries left lasts until the next `play()`, which clears
  it before returning and makes a new feeder and host on the same context as AU3 (its run
  waiting for it, AU1's `resume()` made in the gesture), each such host counted against HR3's
  limit; with the limit spent it makes none, and the silence becomes `host-failed` (HR3) until
  `dispose`. While any silence lasts, runs use the `'system'` clock (CL1). *Observed:* the fake
  creation's calls and `getState().sound` across a second `play()` after each silence.
  *(Q5.61 (b); if (a), every silence lasts until `dispose`, AU5's included, and no `play()`
  makes a host after one.)* *(Note 2026-12-22, C5 `bd307fb`: built with an internal
  `retriable` flag, set only for AU5's silence; T100.)*

**Host failure and recovery (HR).** B6; the 2026-12-16 criterion; Q5.43 (a).

- **HR1 Replace a failed host.** A `failure` (`processor-failed`, `feeder-failed`,
  `module-failed`) read in the host's `stats()` or answered by its `play()` closes the host,
  terminates its feeder, removes its reopen target, reports `playback:host-failed` with the
  code, and makes a new feeder and host on the same context as AU3. *Observed:* fake host logs
  and the store's diagnostics. *(Q5.43 (a).)* *(Note 2026-12-22, C4 `24a59ef`: until C5, a host
  failure other than `unsupported`, at creation or from `play()`, is handled provisionally as a
  lasting `host-failed`, one `playback:host-failed` diagnostic, and the run on the `'system'`
  clock; C5 replaces it with HR1 and HR3.)* *(Note 2026-12-22, C5 `bd307fb`: replaced; a
  creation answering a failure other than `unsupported` counts as a recovery and is retried on
  the same context up to HR3's limit; T30, T31.)*
- **HR2 The run follows.** A run under way at a failure restarts on the new host at
  `clock.read().t` with a new clock over it (TR3), `status` `starting` until CL2; a failure
  while paused replaces the host and starts nothing. *(Q5.43 (a).)*
- **HR3 A limit.** At most `PLAYBACK_MAX_HOST_RECOVERIES` (3) new hosts per controller; the
  next failure is reported, makes no host, sets `sound` to `{ on: false, silence:
  'host-failed' }` until `dispose`, and the run goes on on `'system'`. *(Q5.43 (a); its table row
  says "per session", B6 "per controller": one controller per session makes them the same.)*
  *(Amended 2026-12-22, run 11a, K30: the hosts AU6's `play()` makes after AU5's silence count
  against the same limit, under Q5.61 (b).)* *(Note 2026-12-22, C5 `bd307fb`: counted per
  preview, so per controller, **to confirm at R**; internal `PLAYBACK_MAX_HOST_RECOVERIES` in
  `audio-preview.ts`, C6 re-exporting it.)*
- **HR4 The context is not the host's.** No failure, retry, or recovery closes the context;
  only `dispose` and AU2 do. *Observed:* the fake context's `close` count. *(2026-12-16
  criterion: "the host's `close` leaves both".)*

**Feed issues and reopen (FE).** B6; the 2026-12-16 criterion; 5.1's FI rules; Q5.44 (a).

- **FE1 The poll.** While a host exists, its `stats()` is read through the scheduler's
  `setTimeout` every `PLAYBACK_FEED_POLL_MS` (100), the next read scheduled after the previous
  answers; no timeout is pending without a host or after `dispose`. *(Q5.44 (a).)* *(Note
  2026-12-22, C5 `bd307fb`: `PLAYBACK_FEED_POLL_MS` internal to `audio-preview.ts`; a
  `stats()` that rejects is ignored and polled again, **to confirm at R**; a reopen clears the
  already-reported issues of that fingerprint and drops a `stats()` reply asked for before it.)*
- **FE2 Each issue once.** Each issue a `stats()` carries is passed once to
  `session.reportFeedIssues`, in the order read. *Observed:* the fake session's calls.
  *(2026-12-16 criterion; FI1, FI2.)*
- **FE3 Reopen targets.** Each host is registered once with `session.addReopenTarget(host)` when
  made and its remover called when it closes (HR1, AU5, `dispose`), so 5.1's FI3 reaches only
  the live host. *(2026-12-16 criterion; FI3, FI4.)*
- **FE4 The poll sees failures.** A `failure` in a polled `stats()` starts HR1. *(Q5.44 (a).)*
  *(Note 2026-12-22, C5 `bd307fb`: FE3 and FE4 hold by structure (`registerTarget` and
  `discardHost`; the poll calls `hostFailed`) and are tested, T30, T37.)*

**Revisions to plans (RV).** B5; the outcome, the 2026-12-10 and 2026-12-16 criteria; MX7,
PR4; Q5.38 (b).

- **RV1 One subscription.** The controller subscribes to `session.store` once, at creation, and
  unsubscribes at `dispose`. *(B5.)*
- **RV2 Mark, then compile at a frame.** A store change compiles nothing and posts nothing
  before the next animation frame; at that frame the controller compiles `selectRevision`'s
  revision of the latest state, in `'preview'` mode, with its one compiler. *Observed:* N store
  changes between two frames give one plan post. *(Q5.38 (b); if (a), each change is compiled
  and sent at once.)*
- **RV3 One plan object, once.** A compiled plan not identical (`!==`) to the last sent is
  posted in one engine `plan` message and passed to one `host.setPlan`, and the three are the
  same object as `getState().plan`, never a copy or a rebuilt `audio` array; a plan identical to
  the last sent is not sent again. *Observed:* `===` across the fake port's message, the fake
  host's argument, and the state; one send per revision at most. *(2026-12-10 and 2026-12-16
  criteria; MX7, PR4; Q5.38 (b)'s reading of "once".)*
- **RV4 Transient revisions play.** A gesture's `updateGesture` revision is compiled and sent
  like any revision. *(The outcome; 5.1's ST6.)*
- **RV5 Plan before its use.** A plan is posted to the engine before any render of it, and given
  to the host before any `host.seek` of a run on it. *(B5; architecture §8.2.)*
- **RV6 Paused, a new plan is drawn.** While `paused` or `ended`, a new plan clamps `t` to its
  `duration` and requests one render at `t` (RQ2); `ended` stays `ended` only if `t` is still
  the new `duration`, else it becomes `paused`. *(B5.)* *(Note 2026-12-22, C3 `622ccdf`: the
  session's reading of RV6 and Q5.39 (d), **confirmed by the user 2026-12-23** (Q5.72, *K*
  K53, R's F4): "still the new `duration`" is
  read literally, comparing `t` before the clamp, so from `ended` a longer or a shorter plan
  gives `paused`, a shorter one also clamping `t`, and a plan of the same `duration` stays
  `ended`. The rule is unchanged.)* *(2026-12-23, as R's O13 shows from `ended` at 12 s: a
  plan of 9 s gives `paused` at 9 s, one of 16 s `paused` at 12 s, one of 12 s stays `ended`;
  pinned by T108.)*
- **RV7 A notified state lies within its plan.** *(Added 2026-12-23, Q5.73 (a), R's N12 and
  N12a, *K* K54; *B3*'s invariant made a rule of its own.)* Every state the controller
  notifies, from a command, a frame, or the plan feed, has `0 ≤ t ≤ duration`, and
  `duration` 0 implies `t` 0: the plan feed clamps `t` to a new plan (RV6, ED3) or sets it to
  0 with no plan (DO2) **before** it notifies, never after, so no listener sees a `t` past the
  `duration` it is given. *Observed:* every listener call of T115 and T116 checks it; R's
  N12a: paused at 2 s, the sequence emptied, the frame notifies no state with `t` 2 s and
  `duration` 0 (at `03f0c2c` the feed's `clearPlan` notified before the clamp). *(B3; RV6,
  ED3, DO2, TR10.)* *(2026-12-23, as built in remediation 4, `816f684`: the plan feed
  settles a stopped playhead before `sendPlan` (`t` clamped to the new `duration`, `ended`
  kept only at an equal `duration`, RV6's literal reading), and the controller's `sendPlan`
  clamps `t` against the new `duration` for a running playhead; the redraw follows. T115,
  T116, and the `it.each` from `ended` to a shorter and a longer plan.)*

**Edits while playing (ED).** Stage 5.2's second criterion; the 2026-12-16 criterion's PL2;
Q5.39 (d), Q5.47 (a).

- **ED1 No stop.** A new plan while `starting` or `playing` calls no `clock.start`,
  `clock.stop`, `host.seek`, `host.pause`, or `host.play`, and leaves `status`; the renders
  posted after it are drawn from it (RV5). *Observed:* a store command during a fake run.
  *(Second criterion; Chrome: *D*'s edit-while-playing check.)*
- **ED2 Sound by `setPlan` alone.** The sound follows an edit only through RV3's `setPlan`; a
  volume or fade edit is heard without a gap, and one that changes a segment's source frames may
  be heard with a gap of up to one fill (PL2), a known limit, not a defect. *Observed:* no
  `host.seek` (Node); the gap is not asserted. *(2026-12-16 criterion; PL2.)*
- **ED3 A length change.** An edit that changes `duration` while running updates
  `state.duration`; the run ends under TR8 when the clock reaches the new `duration`, at the
  next frame if `t` is already past it, and plays on past the old one when longer. *(Q5.39 (d);
  if (a) to (c), see the question.)*
- **ED4 Undo and redo are edits.** An undo or a redo while playing is handled by ED1, not DO1.
  *(Q5.47 (a).)*
- **ED5 Read-only plays and is never edited.** A read-only document plays, seeks, and scrubs as
  any other; the controller calls no store action that edits, so after any script the store's
  `history` is the one the test made. *(5.1's fourth exit criterion; specification §1.)*

**Document changes (DO).** B4, B5; Q5.47 (a), Q5.51 (a).

- **DO1 A new document stops playback.** When the store's `document` appears, goes, or has an
  `opened` different from the last seen (New, Open, a restore), the controller, before sending
  the new plan, stops a run as TR4 does, ends a scrub without a restart (SB5), settles a pending
  `play()` with `stopped`, and sets `t` to 0 and `status` to `paused`; then RV3 and one render at
  0. *Observed:* `newDocument` during a fake run. *(Q5.47 (a), Q5.51 (a); if Q5.51 (b), the app's
  `documentChanged()` call is the trigger.)*
- **DO2 Close.** With no document, `state.plan` is `undefined`, `duration` and `t` are 0, nothing
  is posted to the engine and `setPlan` is not called, and `play`, `seek`, and `beginScrub` are
  refused `no-document`. *(Q5.47 (a); Q5.53 (a): the engine has no message to clear its plan.)*

**Visibility (VS).** B4; Q5.42 (a); the hidden-tab criterion.

- **VS1 Hidden pauses.** `setHidden(true)` while `starting` or `playing` is `pause()` (TR4);
  during a scrub it drops the scrub's remembered run, so `endScrub` restarts nothing.
  *(Q5.42 (a); Q5.54 (a); if Q5.54 (b), the scrub's end resumes the run.)*
- **VS2 Shown does nothing.** `setHidden(false)` calls nothing and changes no state; a `play()`
  while hidden is allowed. *(Q5.42 (a).)* What the context and the feeding worker do in a hidden
  tab is the hand check's to record (*D*), not a rule.

**The engine port (EP).** B2, B4, B7; Q5.50 (a).

- **EP1 Attach.** `attachEngine(port)` posts the current plan, if any, then requests one render
  at `t` (RQ2), and answers the detach; before any attach nothing is posted, and a run moves `t`
  with nothing drawn. *(Q5.50 (a).)*
- **EP2 Only `plan` and `render`.** The controller never posts `init`, `resize`, `capture`, or
  `simulate-context-loss`. *(Q5.50 (a).)*
- **EP3 One port.** A second `attachEngine` detaches the first; a render in flight on the first
  frees the slot, and the first port's later answers are ignored. *(Q5.50 (a).)*
- **EP4 Detach.** The detach removes the controller's listener, frees the slot, posts nothing
  more to that port, and is idempotent. *(Q5.50 (a).)* *(Note 2026-12-23, R's D14, *K* K53:
  for EP3 and EP4 the freed slot also drops the request pending behind the render in flight,
  so a re-attach never posts it; the code holds it, and T107 pins it, Q5.72 (a).)*

**Diagnostics (DG).** B8; Q5.45 (a); LF3.

- **DG1 Through the store.** Every diagnostic goes through `session.store.reportDiagnostic`, with
  B8's keys, kinds, and codes; its message is for logs, never UI text. *(Q5.45 (a); if (b),
  nothing is reported and B4's `lastFailure` carries it; if (c), the kind is `'engine'`.)*
- **DG2 One per event.** One `playback:host-failed` per HR1 (the key replaced each time), one
  `playback:host-unavailable` when AU2 or AU4 silences the sound, one `playback:play-failed`
  when AU5 runs out; none for `no-audio-ports`. *(B8.)*
- **DG3 Engine diagnostics passed on.** Each `diagnostic` message from the attached port is one
  `'engine'` diagnostic keyed `engine:<code>[:<assetId or presetId>]`. *(B8.)* *(Note
  2026-12-22, C7 `98fcbd5`: reported from the attach listener; DG2 stays C5's.)*
- **DG4 Counters are not diagnostics.** Late, waiting, holding, and skipped frames are only
  counted (RQ4 to RQ8); the plan's own `diagnostics` are not reported (Phase 6's).
  *(LF3; Phase 4 Q4.30 (a); Q5.45 (a).)*

**Dispose (DP).** B4, B6; the 2026-12-16 criterion.

- **DP1 Everything closed.** `dispose()` stops a run (TR4's pair), cancels its frame and the
  poll's timeout, unsubscribes from the store (RV1), detaches the engine (EP4), settles a
  pending `play()` with `stopped`, removes each reopen target, closes the host, terminates the
  feeder, and closes the context, and resolves; a second call answers the same promise and
  closes nothing twice. *Observed:* each fake's close count is 1. *(B4; 2026-12-16 criterion.)*
- **DP2 During an await.** A `dispose` while a host's creation, a `play()`, or a `stats()` is
  awaited closes what that await answers when it answers (a host made after `dispose` is closed
  and its feeder terminated, never registered or played) and acts on nothing it answers.
  *Observed:* deferred fakes settled after `dispose`. *(B6; 5.1's WL1 and C8's pattern, G41.)*
  *(Note 2026-12-22, C5 `bd307fb`: the audio's half holds by `disposed` and `host !== openHost`
  checks after each await, tested by T40.)*
- **DP3 After dispose.** `play` resolves refused `disposed`, `seek`, `beginScrub`, and
  `endScrub` answer refused `disposed`, `pause` answers `t`, `scrubTo` and `setHidden` do
  nothing, `attachEngine` posts nothing and answers a detach that does nothing; `getState`,
  `counters`, and `stats` still answer. *(B4.)*
- **DP4 Before the session closes.** The app disposes the controller before `session.close()`;
  a controller whose session closed first still closes its own audio in `dispose`. *(B4, B10.)*

**Errors at the boundaries (ER).** B4, B5.

- **ER1 Refusals are answers.** A refused command answers, never throws; only a `t` that is not a
  non-negative safe integer throws `RangeError`, in `seek` and in `scrubTo`. *(B4; ADR-0003.)*
- **ER2 A throwing compile.** A compile that throws keeps the last plan sent and the run, and
  its error is rethrown asynchronously. *(B5.)* *(Note 2026-12-22, C3 `622ccdf`: rethrown
  through the global `setTimeout`, as `store.ts` does; the same revision is not compiled again
  unless the store changes again.)*
- **ER3 A throwing listener** does not stop the other listeners; its error is rethrown
  asynchronously. *(B3; 5.1's ST6.)*
- **ER4 The audio's rejections.** A `context.resume()` that rejects is ignored (the host's
  `play()` answers for it, AU5); a `context.close()` that rejects does not stop `dispose`; the
  host's own answers are results, not rejections, and are trusted as such. *(B6.)* *(Amended
  2026-12-22, run 11a, K13: a port that throws, rather than a promise that rejects, is ER5's.)*
  *(Note 2026-12-22, C5 `bd307fb`: a rejecting `play()` is not caught, the real host answering
  a result and never rejecting, **to confirm at R**.)*
- **ER5 A port that throws.** *(Added 2026-12-22, run 11a, K13.)* An audio port that throws
  (`createContext`, `startFeeder`) is a creation answering `unsupported` (AU4): a feeder already
  made is terminated, the context is not closed (HR4), `sound` is `{ on: false, silence:
  'unsupported' }` until `dispose` (AU6), one `playback:host-unavailable` is reported, `play()`
  still resolves (never rejects, TR1), and the run goes on on the `'system'` clock. An engine
  port that throws (`postMessage`, `nextRequestId`) has its error rethrown asynchronously, the
  render slot freed (RQ1 counts no render in flight for it), and the next frame, or the next
  request while paused, posts again; the command that caused it answers as usual. *(Note
  2026-12-22, C2 `bfe8036`: the render sender does not catch a throwing `postMessage` or
  `nextRequestId`; the engine half is C7's, which calls the driver's `abandon()` to free the
  slot.)* *(Note 2026-12-22, C7 `98fcbd5`: the engine half built, each sender call guarded,
  its throw raised on the next task by `rethrowLater` and the slot freed by `abandon()`; 5
  tests.)* *(Note 2026-12-22, C5 `bd307fb`: the audio half's remainder built, a port's throw
  raised on the next task by `rethrowLater` and `guard`, as in `plan-feed.ts`; the global
  `setTimeout` used only there, PD1's list not naming it, **to confirm at R**.)* *Observed:*
  fake ports scripted to throw; the error caught by the test's asynchronous rethrow hook.
  *(Q5.55 (a); if (b), the throw propagates: `play()` rejects and TR1 changes; if (c), no
  rule.)*
- **ER6 Re-entrant listeners.** *(Added 2026-12-23, Q5.72 (a), R's R1 to R4, *K* K53; the
  Planner's recommendation under that answer.)* A command called from inside a `subscribe`
  listener, while another command or a frame is changing the state, never throws and leaves a
  consistent state: the outer command completes against the state the listener left. So a
  `pause()` from a listener on `starting` leaves the controller `paused` with no frame pending,
  and the outer `play()` returns its promise, resolved `{ ok: false, refused: 'stopped' }`; a
  `beginScrub()`, `setHidden(true)`, or `dispose()` from such a listener likewise stops the
  run as SB1, VS1, or DP1 says, and the outer command neither restarts nor continues it; a
  `pause()` from a listener on `playing` → `starting` during a seek leaves it `paused`; and a
  `pause()` from a listener on `starting` → `playing` at a frame leaves no render posted after
  it (TR4). One way, not required: notify the listeners only once the command has finished,
  as 5.1's ST6 does for the store. *Observed:* R's R1 to R4 sequences
  (`C:/tmp/r52/findings.test.ts`, `C:/tmp/r52/zz-repro.test.ts`), T105. *(B3's `subscribe`,
  "as 5.1's store"; TR1, TR4, ER1, ER3.)* *(2026-12-23, as built in remediation 3,
  `03f0c2c`, `controller.ts`: (1) the commands `play`, `pause`, `seek`, `beginScrub`,
  `scrubTo`, `endScrub`, `setHidden`, and `dispose` run inside `withinCommand`; their state
  changes are queued and delivered in order when the outermost command ends, behind a
  `notifying` guard, so a listener's command queues behind them. (2) `onFrame` and a run's
  start (`runStarted`) are not commands and notify at once, a `runEpoch` check after each
  change (bumped by `stopRunning` and `runStarted`) ending a frame whose run a listener
  changed. (3) `dispose` sets its disposal before notifying. (4) The plan feed's `sendPlan`
  and `documentChanged` notify at once outside a command and wait inside one. (5) Observable
  in the playground, by reading only, for C14 re-run 2 to confirm: a command's own change
  (such as `starting` from `play()`) reaches the hook's `stateLog()` at the end of the
  command, in the same task, after the run's start and the frame's scheduling, so its
  reading and `at` are taken microseconds later; changes inside a frame are immediate. A
  first design deferring every notification broke CL2's two tests, which pin the reading at
  the notification inside `onFrame`; it was redesigned, the tests unchanged. T105.)*
  *(2026-12-23, R's re-check (*K* K54): the design covers commands and frames but not the
  notifications the audio's background events and the plan feed send outside both; ER7.)*
  *(2026-12-23, Q5.75 (a), *K* K56: **the listener contract** governs: listeners of the
  controller (`subscribe`) and of the session store must not call controller commands
  synchronously from within a notification; they defer (a microtask or the next frame). ER6
  stays as hardening for the cases it covers (commands and frames, for the controller's own
  listeners); a session-store listener is outside it, a known limit (*I*).)*
- **ER7 Notifications outside a command.** *(Added 2026-12-23, Q5.73 (a), R's N1, N1b/N2,
  N2b, N11, and N12, *K* K54; the Planner's statement under that answer.)* A notification no
  command sends, one caused by a **background audio event** (the host retired after AU5's
  retries, a host `failure` (HR1), the feed's poll (FE1, FE4), a recovery (HR2)) or by the
  **plan feed's** `clearPlan` or `documentChanged` (RV, DO1), behaves as ER6 says: a command
  a listener calls on it runs, and the work that sent the notification then finishes against
  the state the listener left, never undoing it. So after a listener's `pause()` no render is
  posted and no run restarts (TR4); after a listener's `dispose()` no `clock.start`,
  `audio.startFeeder()`, or `createHost` happens and no notification follows (DP1, DP2,
  DP3); and a listener's `seek()` or `endScrub()` on such a notification leaves no host or
  feeder unclosed after `dispose` (each fake's close count is 1, DP1). One way, not
  required: ER6's design extended (remediation 3's): the work of each such event queued as a
  command's notifications are, to the end of the outermost work, or a `runEpoch` check after
  each immediate notification, as a frame has. *Observed:* R's sequences, adapted from
  `C:/tmp/r52/zz-d.test.ts` (N1, N1b, N11, N12) and `C:/tmp/r52-C.md` (N2, N2b; no
  reproduction file), T111 to T115. *(B3's `subscribe`; ER6; TR4, DP1 to DP3, HR1, HR2, AU5,
  FE4, DO1.)* *(2026-12-23, as built in remediation 4, `816f684`: (1) `createAudioPreview`
  takes an optional `work`, and the controller passes `withinCommand`; every step after an
  await runs inside it: a host `play()` answer, a `stats()` poll answer, a creation answer,
  and a creation that throws. So the notifications of a retire, a host failure, a recovery,
  or the poll are queued and delivered in order when that work ends, behind the `notifying`
  guard; a listener's command runs after the work, which never goes on against the state it
  left. (2) `createPlanFeed` takes the same `work`; a flush runs inside it, so `clearPlan`,
  `documentChanged`, and `sendPlan` of a flush are held the same way. (3) `endScrub`
  restarts only when `duration > 0`. (4) `onFrame` and `runStarted` notify at once, as
  before. Observable in the playground, by reading only: the hook's `stateLog()` receives
  the changes of audio events and plan clears at the end of the work that made them, in
  order; changes inside `onFrame` are still immediate (CL2's checks unaffected); a
  `starting` from a late restart or a retire carries a `lastReading` taken microseconds
  later. Mutants: `pause` and `setHidden` outside `withinCommand` survive as equivalent
  (*D*'s mutation targets). T111 to T115, and 8 cases in `audio-preview.test.ts`.)*
  *(2026-12-23, R re-check 2 (*K* K56) and Q5.75 (a): ER7 holds for the controller's own
  listeners (R's N1 to N12a re-run, fixed); it does not cover a **session-store** listener
  that calls a command on a diagnostic the controller reports inside this work
  (`reportDiagnostic` notifies the store at once): E1, E1b, E2, E2b, E3, E10, E11, E12. **The
  listener contract** governs: listeners of the controller and of the session store must not
  call controller commands synchronously from within a notification; they defer (a microtask
  or the next frame). ER7 stays as hardening for the cases it covers (audio events and plan
  clears, for the controller's own listeners); the store-listener cases are known limits of
  stage 5.2 (*I*), revisited in Phase 6 stage 6.3.)*

**Package and dependencies (PD).** Q5.28 (a), Q5.29 (a); 5.1's DH rules.

- **PD1 Imports.** The controller's files import only `core`'s root, `engine`'s root and
  `@moviemaker/engine/catalog`, `audio`'s root, and `app-state`'s own files, and read no DOM
  global (`window`, `document`, `performance`, `requestAnimationFrame`, `AudioContext`,
  `Worker`): each comes through B2's options, so the Node tests run without them. *(DH1, DH2;
  imports enforced by `pnpm lint`, globals by T82.)* *(Amended 2026-12-22, run 11a, K7: lint
  has no globals rule (*E*, LR5), so only the imports are lint's; and *B2*'s default scheduler
  (`performance.now`, `requestAnimationFrame`) contradicts "read no DOM global" as written.
  This run chooses nothing between a required scheduler and an exception for the defaults:
  see *K*'s K7.)*
- **PD2 Nothing else changes.** No manifest, tsconfig, lockfile, lint configuration, `vite`
  or Playwright configuration, and no file of `audio`, `engine`, `media`, `platform`, or `core`
  changes in this stage. *(Q5.28 (a), Q5.29 (a); a change found needed stops for the user.)*
  *(Amended 2026-12-22, run 11a, K8: under Q5.57 (a) the one exception is C9's test material in
  `media`: the new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, the
  regenerated `packages/media/src/fixtures/index.ts`, and `packages/media/src/fixtures/fixtures.test.ts`'s
  list of names; no source file of `media` changes. If Q5.57 (b) or (c), no exception.)*

**The playground (PG).** B10; Q5.48 (a), Q5.49 (a), Q5.50 (a).

- **PG1 One controller.** The playground makes one controller after `startAppSession` resolves
  and disposes it before `session.close()`. *(B10.)*
- **PG2 Play in the click.** Its *Play* control calls `controller.play()` synchronously in the
  click handler. *Observed in Chrome:* the spec clicks *Play*. *(AU1.)*
- **PG3 Visibility.** Its `visibilitychange` handler calls `setHidden(document.hidden)`. *(VS1.)*
- **PG4 The view's worker.** The `EngineView`'s worker is attached through a port whose
  `nextRequestId` is the view's own counter, and detached while a fixture view posts its own
  `plan`. *(Q5.50 (a).)*
- **PG5 The stepper stays.** `play.ts`'s 33 333 µs stepper is kept, renamed, so that
  `playback.spec.ts`'s assertions and the benchmark are unchanged. *(Q5.48 (a); Phase 3 Q3.21.)*
- **PG6 The sync check over the controller.** `preview-clock.spec.ts` drives the controller
  through the new hook with the same assertions (the flash offsets, the late count, the
  fallback); the hook opens its projects with `newDocument(project, { discard: true })`.
  *Observed in Chrome.* *(Q5.48 (a); B10.)*
- **PG7 The Phase 4 checks keep their host.** The tone and crossfade checks of
  `mix-preview.spec.ts` keep their own host, outside the controller. *(B10.)*

**Rule tag → criterion or question it serves.**

| Rules | Serve |
|---|---|
| RQ1, RQ8 | G46's criterion; Q5.35 |
| RQ2, RQ3 | first criterion (scrubbing); Q5.35 |
| RQ4 to RQ7, RQ9 | 2026-12-18 criterion (DR1, DR2, LF1, LF2, LF3) |
| RQ10, EP1 to EP4, PG4 | Q5.50 |
| RQ11 | Q5.60 *(added 2026-12-22, run 11a)* |
| SB1 to SB5 | first criterion; 2026-12-16 criterion (when a scrub seeks); Q5.36, Q5.37 |
| TR1 to TR7 | the outcome (play, pause, seek); 2026-12-18 criterion (DR4, G9); Q5.37, Q5.41 |
| TR8, TR9 | Q5.39, Q5.40 |
| TR10 | Q5.52 |
| TR11 | Q5.59 *(added 2026-12-22, run 11a)* |
| TR12 | G16 (the sound not left silent); Q5.72 *(added 2026-12-23)* |
| TR13 | ADR-0003; Q5.72 *(added 2026-12-23)* |
| CL1 | 2026-12-18 criterion (`createPreviewClock`); Q5.46 |
| CL2, CL3 | G14; Q5.34 |
| CL4, CL5 | FB2, FB3, CK10 |
| CL6 | Q5.62 *(added 2026-12-22, run 11a)* |
| CL7 | Q5.63; 2026-12-18 criterion (the controller replaces *Play in sync*, D6) *(added 2026-12-22, run 11a)* |
| AU1 | R's DR4 note; Q5.32 |
| AU2 to AU4 | 2026-12-16 criterion (the host's creation); Q5.31, Q5.43 |
| AU5 | G16; Q5.33 |
| AU6 | Q5.61; G16; Q5.43 *(added 2026-12-22, run 11a)* |
| HR1 to HR4 | 2026-12-16 criterion (`failure` and a new host); Q5.43 |
| FE1 to FE4 | 2026-12-16 criterion (issues, `reopen`); Q5.44 |
| RV1 to RV6 | the outcome (recompile on every revision); 2026-12-10 and 2026-12-16 criteria; Q5.38 |
| RV7 | *B3*'s state (`t` within `duration`); Q5.73 *(added 2026-12-23)* |
| ED1 to ED4 | second criterion (editing while playing); PL2; Q5.39, Q5.47 |
| ED5 | 5.1's fourth exit criterion (read-only plays) |
| DO1, DO2 | Q5.47, Q5.51, Q5.53 |
| VS1, VS2 | hidden-tab criterion (behaviour only); Q5.42, Q5.54 |
| DG1 to DG4 | Q5.45; LF3 |
| DP1 to DP4 | 2026-12-16 criterion (closing the context and worker); B4 |
| ER1 to ER4 | B4, B5 |
| ER5 | Q5.55 *(added 2026-12-22, run 11a)* |
| ER6 | *B3*'s `subscribe` (as 5.1's ST6); Q5.72 *(added 2026-12-23)* |
| ER7 | *B3*'s `subscribe`; the 2026-12-16 criterion (closing the host and feeder, DP1); Q5.73 *(added 2026-12-23)* |
| PD1, PD2 | Q5.28, Q5.29 |
| PG1 to PG7 | 2026-12-18 criterion (the controller replaces *Play in sync*); Q5.48 |

**Stage 5.2's exit criteria and the rules that cover them.**

- *Rapid scrubbing renders only the latest requested time, with no backlog:* RQ1, RQ2, RQ3,
  SB2.
- *Editing while playing updates the picture and sound without stopping playback:* ED1, ED2,
  ED3, RV2 to RV5.
- *(G46) the controller bounds the frame requests in flight:* RQ1, RQ8. The bound's effect on
  Phase 3 G28 (no reader per request) follows from one request at a time; no rule watches the
  frame source.
- *(2026-12-10) one plan object per revision to the mixer's side:* RV3.
- *(2026-12-16) `setPlan` once per revision; when a scrub seeks the audio; PL2's gap:* RV3,
  SB2, SB4, ED2.
- *(2026-12-18) the clock is `createPreviewClock`, given audio or not:* CL1. *The controller
  replaces the driver, keeping DR and LF:* RQ4 to RQ7, RQ9, TR3, TR4, TR6, TR8, PG6, and CL7
  (the hook's reading, Q5.63 (a); added 2026-12-22, run 11a). *G16:* AU5, AU6 (the next
  `play()` after AU5's silence, Q5.61 (b); added 2026-12-22, run 11a).
  *G14:* CL2, CL3. *R's DR4 note:* AU1, PG2; the check in Electron's renderer and Android's
  WebView is **not covered by a rule**: under Q5.32 (a) the gesture is kept by AU1 and the
  check becomes a regression check in Phase 6 stage 6.4 and Phase 9 stage 9.5; under (b) it
  is this stage's, on those platforms, which do not exist yet. *The hidden tab:* VS1 and VS2
  fix the behaviour; the check itself is a hand run (*D*), **no rule**. *The crossfade heard:*
  **no rule**: a hand check on a second, distinct video fixture (Q5.49 (a)), part *D*'s and
  *F*'s.
- *(2026-12-16, moved from 5.1) the app creates the host as the playground does:* AU2, AU3,
  AU4, FE1 to FE4, HR1 to HR4, DP1, DP2, PG1. The criterion's "the app creates" reads, under
  Q5.31 (b), "the controller creates from the app's factories" (B2); the worklet module and the
  feeding worker's contents stay the app's and are checked in Chrome, not by a rule here.
- *(Added 2026-12-22, run 11a.)* Rules that serve no exit criterion but a question of §5 alone:
  RQ11 (Q5.60), TR11 (Q5.59), CL6 (Q5.62), ER5 (Q5.55); each falls if its question is answered
  otherwise than recommended, as its *if* says.
- *(Added 2026-12-23, Q5.72 (a).)* TR12 also serves *G16* (a run not left silent after a
  superseded `host.play()`); ER6 and TR13 serve Q5.72 alone (TR13 also ADR-0003).
- *(Added 2026-12-23, Q5.73 (a).)* ER7 also serves the 2026-12-16 criterion (the host and
  feeder closed, DP1); RV7 serves Q5.73 and *B3* alone.

### D. Tests (accepted 2026-12-22)

Written under the recommended answers, as *B* and *C* are; a test that depends on an answer
says `Q5.xx (a)`, and *if (b)* where another answer changes it. Q5.55 and Q5.56 are new, from
writing this part (§5). Counts are **estimates** for sizing the sessions, not targets; each test
item (T1, T2 …) is one `it`, or one `it.each` table whose rows are counted as cases.
*(Amended 2026-12-22, run 11a: T100 to T104 added for *C*'s new rules AU6, RQ11, TR11, CL6,
and CL7, appended after T99 (no test renumbered); T9, T19, T25, T27, T39, T47, T71, T82, D6,
H2, the totals, the mutation targets, and the mapping amended, each with a dated note. *F*'s
session rows do not yet place T100 to T104: run 11b's.)*
*(Amended 2026-12-23, Q5.72 (a), after R's review (*K* K53): T105 to T110 appended after T104
in *D4* (no test renumbered) for *C*'s new rules ER6, TR12, and TR13 and the missing tests of
CL4, EP3, EP4, and RV6; the mutation targets, the mapping, and the totals amended; *F*'s
remediation 3 writes them.)* *(2026-12-23, as built, `03f0c2c`: 18 tests, all in
`controller.test.ts`; `pnpm test` 10 089 in 130 files.)*
*(Amended 2026-12-23, Q5.73 (a), after R's re-check (*K* K54): T111 to T116 appended after
T110 in *D4* (no test renumbered) for *C*'s new rules ER7 and RV7; the mutation targets, the
mapping, and the totals amended; *F*'s remediation 4 writes them.)* *(2026-12-23, as built,
`816f684`: 22 tests, 14 in `controller.test.ts` and 8 in `audio-preview.test.ts`; `pnpm test`
10 111 in 130 files.)*

**Where.** Unit tests in Node (Vitest, the `app-state` project, already in `vitest.config.ts`),
one file beside each module of *B1*'s layout (test instructions, *Unit test style*), importing
the root's names from `../index` and the internals (`createPlaybackControllerWith`,
`render-driver.ts`'s and `plan-feed.ts`'s and `audio-preview.ts`'s own factories, whatever *F*
names them) from their modules, and `app-state`'s store from `../store/store`
(`createAppStateStore`, internal) where no session is built. No DOM global is read (*app-state
tests*), so every test runs with no `window`, `document`, `performance`,
`requestAnimationFrame`, `AudioContext`, or `Worker`. Browser checks in Google Chrome through
Playwright, the `media` project, in `apps/playground/tests/media/` (test instructions, *Media
tests*), with `--mute-audio`, so **nothing a spec runs is heard**; hearing is the two hand
sessions below.

**The fakes** (each local to its test file; *Unit test style*: "Helpers are local to the test
file"; no shared helper file, no test-only entry point, *B9*):

- **FS, the fake scheduler** (`PlaybackScheduler`): `now()` reads a number the test sets;
  `requestFrame` queues a callback; `frame(ms)` advances `now` by `ms` and runs the frames
  queued before it, with the new `now` as the frame time; `advance(ms)` runs due timeouts in
  order; `pendingFrames()` and `pendingTimeouts()` count what is queued. No real timer runs
  (*Rules the architecture already fixes*: "No sleeps").
- **FP, the fake engine port** (`PlaybackEnginePort`): records every posted message in order,
  with its `requestId`; `answer(id, kind)` delivers a `frame-ready` or `frame-skipped` for that
  ID at the scheduler's `now`; `diagnostic(d)` delivers an engine `diagnostic`; `nextRequestId`
  is a counter the test may also take from (the app's captures, RQ8); `inFlight()` is posts
  minus answers for the controller's IDs; it can be scripted to throw from `postMessage` or
  `nextRequestId` once (Q5.55).
- **FA, the fake audio ports** (`PlaybackAudioPorts`): `createContext()` answers a fake context
  (`sampleRate` chosen, `state`, `resume()` and `close()` recorded with a flag saying whether
  they were called before the first `await` of the command that called them, each answer a
  deferred the test settles or rejects); `startFeeder()` answers a fake feeder recording
  `terminate`; each can be scripted to throw once (Q5.55).
- **FH, the fake host**, through `createPlaybackControllerWith`'s `internals.createMixPreviewHost`:
  creation answers a deferred (a host, `unsupported`, or `module-failed`); the host records
  `setPlan` (the argument kept by identity), `seek`, `play`, `pause`, and `close`, in one log
  merged with FC's; `play()` answers per call from a script (`{ ok: true }`, `{ ok: false,
  code }`, or held); `stats()` answers a scripted `MixPreviewStats` (issues, a `failure`) or is
  held; `anchors()` as the clock needs.
- **FC, the clock**, two ways: **the scripted clock**, through `internals.createPreviewClock`,
  whose `read(now)` answers what the test scripts (state, `t`, mode) and which records `start`
  and `stop`; and **the real clock** (`createPreviewClock` itself) over a fake
  `PreviewClockContext` as `audio`'s `preview-clock.test.ts` writes its `FakeContext`, used where
  a rule is about the controller and the real clock together (CL1, CL4, AU5's fall).
- **The session**, two ways: **a local `PlaybackSession`** over `createAppStateStore()` with
  `reportFeedIssues` and `addReopenTarget` recorded (the remover's calls counted); and **the
  real session**, `startAppSession` over `createFakePlatform` and a fake job worker, as 5.1's
  `session.test.ts` builds it, where a rule crosses into 5.1 (ED5, DO1 through `newDocument`,
  FE2 through the real feed path).
- **Projects** are built by local helpers with `core`'s commands from its root (a photo clip,
  two video clips with a transition, a tone on the music track; durations in µs), and plans
  come from the controller's own compiler over a local `resolveAsset`; no `core` fixture is
  imported (*Stored project files*).
- **A deferred** helper (a promise with its `resolve` and `reject`), local to each file, is how
  every await is held, so a `dispose` or a command can be put **inside** each await.

**D1. `packages/app-state/src/playback/render-driver.test.ts` (new; Node).** The render path
of *B7* alone, over FP and the scripted clock. The playground's driver tests in
`apps/playground/src/sync-play.test.ts` (`median`, *the sync driver*, *late frames*, *a post is
never earlier than the last post of the run*, *seek and resume*, *the end of the movie*: 25
items, 27 Vitest tests with `median`'s three rows, at `23b7c91`) **move here with their assertions unchanged**, their titles keeping their
values and their DR and LF tags with the new tag beside them; none is weakened.

- **T1** RQ1, RQ4: while playing, a render in flight makes each frame post nothing and count a
  `wait`; the next post follows the answer. *(Moved.)* 1
- **T2** RQ6: the lead before 8 answers is 2 × 16.7 ms (a post at 100 ms is for 133 400 µs);
  after, the median of the last 8 round trips plus the median of the last 8 intervals;
  `median`'s three rows and its refusal of no values. *(Moved, 6.)* 6
- **T3** RQ7: late only above 45 000 µs (45 000 is not, 45 001 is); an early answer has a
  negative lateness and `maxLatenessUs` stays 0; a late frame is not posted again and nothing
  is reported (the store's diagnostics unchanged). *(Moved, 2, plus 1.)* 3 *(2026-12-22, C2
  `bfe8036`: the second half, nothing reported to the store, cannot be tested at the driver,
  which has no store; it goes with T21 (DG4), in C7.)*
- **T4** RQ5, RQ9: every post of a 60-frame run is at or after the clock when posted, and
  rises; a time the clock passed is not posted (`behindClock`); a holding clock gives one post,
  then `holds`; six cases of *a post is never earlier* (a lead falling exactly as the clock
  advances, equal to the last post, a 50 ms decay over ten frames, a steady lead, the first post
  of a run, a seek back, a resume, or a restart, a restart with a render in flight). *(Moved,
  9.)* 9
- **T5** RQ5, RQ8: a `frame-skipped` frees the slot, counts `skipped`, is not judged late, and
  the same `t` may be asked again, never an earlier one. *(Moved, 3.)* 3
- **T6** RQ5, RQ7, TR1: across a restart a render in flight is waited for without being judged;
  the first frame of a restart posts even at the time drawn before; a resume starts from the
  paused time, and from 0 once ended (`syncStartTime`); the time between runs is not a frame
  interval. *(Moved, 4.)* 4 *(2026-12-22, C2 `bfe8036`: *does not take the time between two
  runs…* keeps its `flashes()[0].offsetMs` assertion through the internal `RenderObserver`
  and a one-flash recorder built in the test; the flash log stays in the playground.)*
- **T7** TR8 (the driver's half): a frame whose display instant is past the end while the clock
  is not posts nothing and counts a `hold`; the end once the clock reading at now is; a frame
  before any run is refused. *(Moved, 2.)* 2
- **T8** RQ2, RQ3: paused, N requests with one in flight post one, and after its answer exactly
  one more, at the last time; `replaced` = N − 2, for N in {2, 3, 10, 1 000} (`it.each`). 4
- **T9** RQ2: a pending request for the time just answered by a `frame-ready` is not posted; for
  the time of a `frame-skipped` it is; for the time just answered, when a new plan was posted
  after that render, it is. *(Amended 2026-12-22, run 11a, K1: the third case.)* 3
- **T10** RQ1 under a seeded walk: 2 000 steps of requests, answers (in order, ready or
  skipped), runs and restarts, over 20 seeds; after every step `inFlight() ≤ 1`, and within each
  run the posted times strictly rise (the failing steps collected and asserted `[]`).
  *(Q5.35 (a); if (b), the bound is 2.)* 1
- **T11** RQ8, RQ10: an answer carrying an ID the port gave to someone else (a capture) changes
  no counter and frees nothing; every posted ID came from one `nextRequestId()` call and none is
  posted twice. *(Q5.50 (a).)* 2
- **T12** RQ4: the clock is read once per frame, at `now + lead`; the post's `t` is that
  reading's. 1 *(2026-12-22, C2 `bfe8036`: the driver reads the clock twice per posted frame,
  the second read at `now` for RQ5's behind-the-clock check, which the copied tests rely on;
  T12 asserts one read at `now + lead` per frame and that the post uses it.)*

About 38 tests (27 moved, 11 new). *(Amended 2026-12-22, run 11a: about 39, T9's third case.)*
*(2026-12-22, C2 as built, `bfe8036`: 43 tests, 27 copied with assertions unchanged (checked
by a diff script, `C:/tmp/c52-c2-diff.mjs`) and 16 new.)*

**D2. `packages/app-state/src/playback/plan-feed.test.ts` (new; Node).** *B5* over a local
`PlaybackSession`, the real compiler, FS, FP, and FH.

- **T13** RV1: one `subscribe` at creation, its unsubscribe called once at `dispose`. 1
- **T14** RV2: N store changes between two frames compile nothing before the frame and post one
  `plan` at it, for N in {1, 2, 50} (`it.each`). *(Q5.38 (b); if (a), N posts at once.)* 3
- **T15** RV3: the plan in the engine's `plan` message, `host.setPlan`'s argument, and
  `getState().plan` are one object (`toBe`), its `audio` array the compiler's own (`toBe`). 1
- **T16** RV3: a store change that leaves the revision unchanged (a selection) sends nothing
  (the compiler's memo answers the same object); the same revision is compiled once, counted
  through a `resolveAsset` that records its calls. 2
- **T17** RV4: during a gesture each `updateGesture` revision played at a frame is sent; the
  gesture's end sends the committed one. 2
- **T18** RV5: a render of a plan is never posted before its `plan` message; a `host.seek` of
  a run is never before the host's `setPlan` of that plan (the merged log). 2
- **T19** RV6: paused, a shorter plan clamps `t` to the new `duration` and posts one render; a
  longer plan leaves `ended` as `paused`; a plan of the same `duration` leaves `ended`; paused
  after a `frame-ready` at `t`, a new plan that leaves `t` unchanged posts one render at `t`
  (RQ2 as amended). *(Amended 2026-12-22, run 11a, K1: the fourth case; and under Q5.59 (a) a
  render for a playhead at `duration` is asserted at `duration − 1` µs, TR11, T102.)* 4
- **T20** ER2: a compile that throws (a `resolveAsset` that throws) keeps the last plan and the
  run, and the error is rethrown asynchronously (caught by a test hook on the next task). 1
- **T21** DG4: a plan whose `diagnostics` are not empty reports none to the store. 1

About 16 tests. *(Amended 2026-12-22, run 11a: about 17, T19's fourth case.)*
*(2026-12-22, C3 as built, `622ccdf`: 24 tests, T13 to T21's 17 as listed and 7 more: a new
plan while `starting` or `playing` sent but not drawn (ED1), T19's render in flight from the old
plan, the first plan of an opened document, `flush()` cancelling the pending frame, DO1's order,
DO2's close.)*

**D3. `packages/app-state/src/playback/audio-preview.test.ts` (new; Node).** *B6* over FA, FH,
the scripted clock and the real clock over a fake context, FS, and a local `PlaybackSession`.

- **T22** CL1: with a host the clock is the audio clock (`stats().clock.mode` `'audio'`, the
  real clock); without `audio` ports, `'system'` and `sound` `no-audio-ports`; with a plan with
  no audio segment and a host, `'audio'`. *(Q5.46 (a); if (b), the third row reads
  `'system'`.)* 3
- **T23** CL4: the real clock's fall to `'system'` within a run (the fake context held past the
  hold limit) causes no `clock.start` by the controller, and a later `running` context does not
  switch it back. 2
- **T24** AU2: a context at 44 100 Hz is closed once, no feeder or host is made, `sound` is
  `wrong-sample-rate` until `dispose`, one `playback:host-unavailable` (code
  `'wrong-sample-rate'`), and the run goes on on `'system'`. 1
- **T25** AU3: the merged log over a deferred creation is `startFeeder`, creation, `setPlan`
  (the plan last sent, by identity), the clock, `seek`, `play`, `clock.start`; `status` is
  `starting` while the creation is held; one feeder and one host per creation; a `pause()` while
  the creation is held calls no host or clock method, sets `paused`, and settles the pending
  `play()` `stopped`, and the host, when it arrives, is registered and given the plan but no
  `seek`, `play`, or `clock.start` follows until the next `play()`, which runs on it with no
  second creation. *(Amended 2026-12-22, run 11a, K2: the third case, AU3 as amended.)* 3
- **T26** AU4: a creation answering `unsupported` terminates its feeder, silences with
  `'unsupported'` until `dispose`, reports one diagnostic, makes no second host across three
  later `play()` calls, and runs on `'system'`; one answering `module-failed` is HR1's. 2
  *(Note 2026-12-22, C4 `24a59ef`: the `module-failed` half is untested in C4, its behaviour
  being C5's, HR1.)* *(Note 2026-12-22, C5 `bd307fb`: the `module-failed` half tested in C5.)*
- **T27** AU5: a `host.play()` scripted to fail N times, N in {1, 2, 3, 4} (`it.each`): for N ≤ 3
  the run goes on and `status` never becomes `paused`, `sound` on at the success; for N = 4, one
  `playback:play-failed`, `sound` `'unsupported'`, the host closed, the feeder terminated, the
  reopen target removed, the run on `'system'`. *(Q5.33 (a); if another limit, the constant
  changes and the table's rows with it.)* *(Amended 2026-12-22, run 11a, K30: N = 4's silence
  lasts until the next `play()` under Q5.61 (b), which T100 tests; if Q5.61 (a), until
  `dispose`, and T100's first two cases read "no host".)* 4
- **T28** AU5: a success after the real clock fell to `'system'` restarts the run at
  `clock.read().t` (one `host.seek`, one `clock.start`); a success while it still holds calls
  nothing more. 2
- **T29** AU5: a `pause`, a `seek`, and the end each stop the retries (no `host.play` after them)
  (`it.each`). 3 *(Note 2026-12-22, C4 `24a59ef`: the end and a `pause` are the same call,
  `stopRun`, at this level.)*
- **T30** HR1, FE4, DG2: a `failure` in a polled `stats()`, for each of `processor-failed`,
  `feeder-failed`, `module-failed` (`it.each`): the host closed, its feeder terminated, its
  remover called, one `playback:host-failed` with that code, a new feeder and host on the same
  context. 3
- **T31** HR1: a `failure` answered by `host.play()` itself starts the same replacement. 1
- **T32** HR2: a failure during a run restarts it on the new host at `clock.read().t`, `status`
  `starting` until the new clock reads `running`; a failure while paused replaces the host and
  starts nothing (no `seek`, no `play`). 2
- **T33** HR3: the fourth failure reports, makes no host, `sound` `'host-failed'` until
  `dispose`, the run on `'system'`; the key `playback:host-failed` replaced each time (one in
  the store). *(Q5.43 (a).)* 2
- **T34** HR4: across T27 to T33's scripts the fake context's `close` count is 0 until
  `dispose`, then 1. 1
- **T35** FE1: the poll's next timeout is set only after the previous `stats()` answers (a held
  `stats()` leaves no timeout pending); none without a host, none after `dispose`; the period is
  `PLAYBACK_FEED_POLL_MS`, imported. 3
- **T36** FE2: issues across three polls reach `reportFeedIssues` once each, in order. 1
- **T37** FE3: each host is registered once when made, its remover called once when it closes
  (HR1, AU5, `dispose`); only the live host is registered. 2
- **T38** ER4: a rejected `context.resume()` is ignored (the run goes on; the host's `play()`
  answers); a rejected `context.close()` does not stop `dispose` from resolving. 2
- **T39** ER5, Q5.55 (a): `createContext` or `startFeeder` throwing once silences the sound as AU4
  (`'unsupported'`, one `playback:host-unavailable`), `play()` still resolves, the run on
  `'system'`; when `startFeeder` throws the context is not closed (HR4). *(If (b), `play()`
  rejects with the error.)* *(Amended 2026-12-22, run 11a, K13: tagged ER5; the context's close
  asserted.)* 2
- **T40** DP2 (the audio's awaits), a `dispose` inside each await (`it.each`): the creation held
  (the host it answers is closed and its feeder terminated, never registered, `setPlan`-ed, or
  played), `host.play()` held, `stats()` held (its issues not reported, no next timeout),
  `context.resume()` held. 4
- **T100** AU6, HR3: *(added 2026-12-22, run 11a, K3, K30.)* after AU5's last failure (T27's
  N = 4), the next `play()` clears the silence before it returns, resumes the context in the
  call (AU1), and makes one new feeder and host as AU3 (`sound` on at its `host.play()`'s
  success); with HR3's limit spent by earlier failures, that `play()` makes no feeder or host and
  `sound` becomes `'host-failed'`; after each lasting silence (`wrong-sample-rate`, AU4's
  `unsupported`, ER5's `unsupported`, `host-failed`; `it.each`), a second `play()` makes no
  feeder or host and the run is on `'system'`. *(Q5.61 (b); if (a), the first two cases assert
  no host after AU5's silence too.)* 6

About 42 tests. *(Amended 2026-12-22, run 11a: about 49, T25's third case and T100's six.)*
*(2026-12-22, C4 as built, `24a59ef`: 36 tests, T22 to T29, T38, and T39 in 25, and 11 more
(*F*'s C4 row), AU1's gesture covered by one of them; T30 to T37, T40, and T100 are C5's.)*
*(2026-12-22, C5 as built, `bd307fb`: 45 more, T30 to T37, T40, and T100 all pinned; the file
81 tests, C4's 36 and C5's 45; one C4 test renamed for AU6, assertions unchanged (*F*'s C5
row).)*

**D4. `packages/app-state/src/playback/controller.test.ts` (new; Node).** The commands and the
state of *B3* and *B4* over all the fakes, the scripted clock unless said; the last groups over
the real session.

*Transport.*

- **T41** TR1: `play()` refused `no-document`, `scrubbing`, `disposed`, each resolved, never
  rejected (`it.each`); otherwise `status` is `starting` when `play()` returns; from `ended`
  the run starts at 0. *(Q5.40 (a).)* 5
- **T42** TR2: two `play()` calls answer the same promise (`toBe`) and one `host.play`. 1
- **T43** TR3: the merged log with a host is `seek(mixFrameAt(from))`, `play`, `clock.start(from,
  Number.MAX_SAFE_INTEGER)`, in one synchronous step once the host exists (no microtask between
  them, checked by a `queueMicrotask` marker); without `audio`, `clock.start` alone. *(Q5.39 (d).)*
  2
- **T44** TR4: `pause()` while `starting` and while `playing` (`it.each`) calls `host.pause` and
  `clock.stop` in one call, sets `t` to `clock.stop()`'s answer, leaves no frame pending, settles
  a pending `play()` `stopped`, and answers `t`; after it, 20 frames post nothing. 2
- **T45** TR4: `pause()` while `paused` and while `ended` answers `t` and calls nothing. 2
- **T46** TR5, ER1: paused, `seek` past `duration` clamps to it, posts one render, and calls no
  host method; `seek(-1)`, `seek(1.5)`, `seek(NaN)`, `seek(2 ** 53)` throw `RangeError`
  (`it.each`); the refusals `no-document`, `scrubbing`, `disposed` answer (`it.each`). 8
- **T47** TR6: a seek while `playing` restarts: one `host.seek`, one `clock.start`, no second
  `host.play`, RQ5's floor cleared (the next post may be earlier than the last), `status`
  `starting`, a pending `play()` settled `stopped`; while the host's creation is held, a
  `seek(t)` moves `state.t`, settles the pending `play()` `stopped`, leaves `status` `starting`,
  calls no host or clock method, and the run starts at that `t` when the host arrives (one
  `host.seek(mixFrameAt(t))`). *(Amended 2026-12-22, run 11a, K2: the third case, AU3 as
  amended.)* 3
- **T48** TR7: a resume at the paused `t` calls `host.seek(mixFrameAt(t))` before `host.play`. 1
- **T49** TR8, TR9: at the frame whose reading at now reaches `duration`: `host.pause` and
  `clock.stop` together, `t` = `duration`, `status` `ended`, no render at or past `duration`;
  then 50 frames post nothing and call nothing. *(Q5.40 (a); if (c), a loop restarts at 0.)* 2
- **T50** TR10: an empty movie: `play()` creates the context and resumes it in the call (AU1),
  starts no run, leaves the state unchanged (`toBe`), resolves `{ ok: false, refused:
  'empty' }`. *(Q5.52 (a); if (b), resolves `stopped` after one frame.)* 1

*The clock's states.*

- **T51** CL2: `host.play()` resolved `{ ok: true }` while the clock reads `holding` leaves
  `starting`, `play()` unresolved; the first frame reading `running` sets `playing` and
  resolves `{ ok: true, from, sound }`. 2
- **T52** CL3: a `holding` reading after `playing` sets `starting` until `running` again; the
  listener sees `playing → starting → playing`. *(Q5.34 (a); if (b), `waiting`.)* 1
- **T53** CL5: paused or ended with nothing marked, `pendingFrames()` is 0 after any command;
  one store change while paused queues exactly one frame. 2

*The gesture.*

- **T54** AU1: `createContext` and `resume` are called before `play()` returns, with no await
  before them (FA's flag); a later `play()` with the context `suspended` resumes it the same
  way; with the context `running`, no `resume`. *(Q5.32 (a); if (b), this test is replaced by
  the Electron and WebView checks.)* 3

*Scrubbing.*

- **T55** SB1: `beginScrub()` refused `no-document`, `scrubbing`, `disposed` (`it.each`); during
  a run it pauses (TR4's pair), remembers the run, settles a pending `play()` `stopped`.
  *(Q5.37 (a).)* 4
- **T56** SB2: across 100 `scrubTo` calls the host's log is empty and no `clock.start` is
  called; `state.t` is the clamped last time. *(Q5.36 (a); if (b), one `host.seek` per step.)* 1
- **T57** SB3: `scrubTo` outside a scrub posts nothing and changes no state (`toBe`). 1
- **T58** SB4: `endScrub()` refused `no-scrub`; after a scrub that stopped a run, exactly one
  `host.seek(mixFrameAt(last t))` and TR3's order; after one that stopped none, no host method,
  and the next `play()` seeks. 3
- **T59** SB5: a document change, `setHidden(true)`, and `dispose` during a scrub that stopped a
  run: `endScrub` (where still allowed) restarts nothing (`it.each`). *(Q5.47 (a), Q5.54 (a).)* 3
- **T60** RQ1, RQ2, RQ3, SB2 (the first criterion): a burst of 1 000 `scrubTo` in one task with
  the port's answer held posts one render; after the answer, one more, at the burst's last time;
  then nothing; `replaced` 998. 1

*Edits while playing, documents, visibility.*

- **T61** ED1, ED4: during a run, a store command, an undo, and a redo (`it.each`) each send one
  new plan at the next frame and call no `clock.start`, `clock.stop`, `host.seek`,
  `host.pause`, or `host.play`; `status` unchanged; the next render posted after the plan. 3
- **T62** ED2: a volume edit during a run reaches the host only through `setPlan` (no `seek`). 1
- **T63** ED3: an edit shortening the movie below `t` ends the run at the next frame; one
  lengthening it lets the run pass the old `duration`; `state.duration` follows. *(Q5.39 (d).)* 2
- **T64** DO1: `newDocument`, `open`, and a restore during a run (`it.each`, over the real
  session): the run stopped (TR4's pair) before the new plan's `plan` message, a pending `play()`
  `stopped`, `t` 0, `status` `paused`, one render at 0. *(Q5.47 (a), Q5.51 (a); if Q5.51 (b),
  the trigger is `documentChanged()`.)* 3
- **T65** DO2: after Close: `plan` undefined, `t` and `duration` 0, no `plan` post, no
  `setPlan`; `play`, `seek`, `beginScrub` refused `no-document`. *(Q5.53 (a).)* 2
- **T66** VS1, VS2: `setHidden(true)` while `starting` and while `playing` is TR4's pause
  (`it.each`); `setHidden(false)` calls nothing and leaves the state (`toBe`); `play()` while
  hidden runs. *(Q5.42 (a).)* 4

*The engine port.*

- **T67** EP1: with no port a run moves `t` and posts nothing; `attachEngine` posts the current
  plan, then one render at `t`; before any document it posts nothing. 3
- **T68** EP2: across the seeded walk of T80 only `plan` and `render` are posted. *(Counted in
  T80.)* 0
- **T69** EP3: a second attach detaches the first; a render in flight on the first frees the
  slot (the second gets a render at once); the first port's later answers change no counter. 2
- **T70** EP4: the detach removes the listener, frees the slot, posts nothing more, and a second
  call does nothing. 2
- **T71** ER5, Q5.55 (a): a port whose `postMessage` throws once: the error is rethrown
  asynchronously, the slot is free, and the next frame posts. *(If (b), the command that posted
  throws.)* *(Amended 2026-12-22, run 11a, K13: tagged ER5.)* 1

*Diagnostics.*

- **T72** DG1, DG3: an engine `diagnostic` from the attached port is one `'engine'` diagnostic
  keyed `engine:<code>:<id>`; every playback diagnostic of D3's scripts has kind `'playback'`
  and a key of *B8*'s table. *(Q5.45 (a); if (c), kind `'engine'`.)* 2
- **T73** DG4: 10 late frames, 10 waits, 10 skipped answers report nothing. 1

*Dispose.*

- **T74** DP1: during a run with a host, an attached port, a pending `play()`, and the poll
  pending: `dispose()` leaves each fake closed once (host, feeder, context, port listener, store
  subscription, reopen target, frame, timeout) and the `play()` `stopped`; a second `dispose()`
  answers the same promise (`toBe`) and closes nothing more. 2
- **T75** DP2 (the controller's awaits): `dispose` inside the frame that compiles a pending
  revision, inside a held render answer, and between `play()`'s return and the host's creation
  (`it.each`); nothing is posted or called after it. 3
- **T76** DP3: after `dispose` each command answers as DP3 says (`it.each`, nine rows);
  `getState`, `counters`, `stats` answer. 9
- **T77** DP4: a controller whose session closed first still closes its context, host, and
  feeder in `dispose`. 1

*Boundaries and package.*

- **T78** ER1: no command throws for a refusal (every refused row of T41, T46, T55, T58, T76
  asserted as a value); `scrubTo(-1)` and `scrubTo(0.5)` throw `RangeError`. 2
- **T79** ER3: a listener that throws does not stop the next listener; the error is rethrown
  asynchronously. 1
- **T80** The seeded walk (*Command tests*: a generator written in the test), 3 000 steps over 30
  seeds of `play`, `pause`, `seek`, scrubs, store commands, undo, redo, `setHidden`, frames of
  16 ms, render answers (ready or skipped, in order), the host's `play()` answers (ok, a scripted
  `unsupported`), polled failures, attach and detach, and, once per seed at a random step,
  `dispose`. After every step: RQ1 (`inFlight() ≤ 1`); RQ5 (posts within a run rise); RQ10 (no
  ID posted twice); EP2; `0 ≤ t ≤ duration`; `status` is `playing` only when the last reading
  was `running` (CL2); at most one live host; `host.play` calls per run ≤ 1 +
  `PLAYBACK_MAX_PLAY_RETRIES` (AU5); after `dispose` nothing is posted or called and each fake
  closed at most once (DP1); the store's `history` unchanged by the controller (ED5). Failing
  steps collected and asserted `[]`. 1 *(Note 2026-12-22, C7 `98fcbd5`: 30 seeds × 100 steps,
  the coverage tuned so that `dispose` comes in about half the seeds; per-host play counts
  through a harness counter.)*
- **T81** ED5 (over the real session): a read-only document (version-2 text) plays, seeks,
  scrubs, and ends, and the store's `history` stays `undefined` and its state is changed by no
  controller call. 1
- **T82** PD1: with recording getters on `globalThis`'s `window`, `document`, `performance`,
  `requestAnimationFrame`, `AudioContext`, and `Worker` (as 5.1's `session.test.ts`), a
  controller made, played, scrubbed, and disposed reads none. *(Amended 2026-12-22, run 11a,
  K7: as written the controller is made with FS, so the test does not reach *B2*'s default
  scheduler, which reads `performance` and `requestAnimationFrame`; whether the scheduler
  becomes required or the defaults an exception is not settled here: see *K*'s K7.)* 1
- **T83** FE2 through the real session: a polled issue reaches the store as a `feed` diagnostic
  and a prepared-audio job is posted to the fake job worker (5.1's FD rules); the reopen target
  registered by the controller is the one the session reopens. 2

*Added 2026-12-22, run 11a (rules RQ11, TR11, CL6, CL7).*

- **T101** RQ11: *(K27.)* paused, a render answered `frame-skipped` `context-lost` is asked again
  at the same `t` after 100 ms of FS's `advance`, and again after each such answer, until a
  `frame-ready`; at most one timeout is pending; a skip for another reason schedules nothing;
  while `playing` a `context-lost` skip schedules nothing (the next frame asks); `play`, `seek`,
  `beginScrub`, a new plan, a detach, and `dispose` each clear the pending timeout (`it.each`,
  six rows). *(Q5.60 (b); if (a), the test is dropped.)* 9
- **T102** TR11: *(K26.)* a render for a playhead at `duration` asks for `duration − 1` µs
  while `state.t` is `duration`, after a seek to `duration`, a scrub step to it, an edit while
  `ended`, and an attach while `ended` (`it.each`); a render at `duration − 1` itself asks for
  it. *(Q5.59 (a); if (b), the test is dropped; if (c), see the question.)* 5
- **T103** CL6: *(K28.)* during a run that reached `playing` on the `'audio'` clock, the fake
  context's `state` set to `suspended` and to `interrupted` (`it.each`) pauses at the next frame
  as TR4 (`host.pause` and `clock.stop` together, `status` `paused`, no frame pending), `sound`
  unchanged, no diagnostic; the next `play()` calls `context.resume()` before it returns; a run
  on the `'system'` clock (a silence, or the clock's fall while AU5 retries) is not paused; a
  suspended context while `starting` is CL3's hold, not a pause. *(Q5.62 (b); if (a), the test is
  dropped and T52 covers the hold.)* 5
- **T104** CL7: *(K22.)* during a run `readClock()` answers the scripted clock's `read(now)`
  (`holding` and the mode included) and calls nothing else; with no clock it answers `{ t:
  state.t, state: 'paused', mode: 'system' }` while paused, ended, starting before the host, with
  no document, and after `dispose` (`it.each`). *(Q5.63 (a); if (b) or (c), the test is
  dropped.)* 6

*Added 2026-12-23, Q5.72 (a), after R's review of `24dc182` (*K* K53): rules ER6, TR12, and
TR13, and the tests R found missing for CL4, EP3, EP4, and RV6. Written by remediation 3
(*F*), in `controller.test.ts` unless the Coder places one in the module's own file
(`render-driver.test.ts` for T107, `audio-preview.test.ts` for T106's host half);
`describe` titles carry the rule tags. R's tests in `C:/tmp/r52/findings.test.ts`,
`zz-repro.test.ts`, and `zz-order.test.ts` are the sequences to port.*

- **T105** ER6: a listener re-entering a command (`it.each`): R1, a `pause()` on `starting`
  from `play()`: `play()` does not throw, resolves `{ ok: false, refused: 'stopped' }`,
  `status` `paused`, no frame pending; R2, a `beginScrub()` on `starting`: after two frames
  `scrubbing` is true, `status` `paused`, no run; R3, a `pause()` on `playing` → `starting`
  during a seek: after frames still `paused`, the clock stopped; R4, a `pause()` on `starting`
  → `playing` at a frame: no render posted after the pause; and a `setHidden(true)` and a
  `dispose()` on `starting`: nothing throws and the run is stopped. 6
- **T106** TR12: R's O4: FH's `play()` held; `play()`, a frame, a seek, the held answer
  `unsupported`, frames answered, then a second seek: the fake host's
  log has 2 `play` calls (it had 1 at `24dc182`). 1
- **T107** EP3, EP4: R's D14: during a scrub, a render at 1 s in flight and a request at 2 s
  pending; the port detached; a step to 3 s; re-attached: no render at 2 s is ever posted, and
  the last render is at 3 s. 1
- **T108** RV6: R's F4 and O13, from `ended` at the end (`it.each`): a shorter plan gives
  `paused` at the new `duration` (its render at `duration − 1`, TR11); a longer plan `paused`
  at the old `t`; a plan of the same `duration` stays `ended` (the user's confirmation of
  2026-12-23). 3
- **T109** CL4: R's P5: a run that reached `playing` on the `'audio'` clock, the scripted
  clock then falling to `'system'` (its mode changed at a frame): no `clock.start` and no
  `host.seek` follow, and the run stays `playing`. 1
- **T110** TR13: `seek(-0)` from 3 s and `scrubTo(-0)` during a scrub (`it.each`): no throw,
  `Object.is(getState().t, -0)` false, the render posted at `0`. 2

*Added 2026-12-23, Q5.73 (a), after R's re-check of `03f0c2c` (*K* K54): rules ER7 and RV7.
Written by remediation 4 (*F*), in `controller.test.ts` unless the Coder places one in the
module's own file (`audio-preview.test.ts`, `plan-feed.test.ts`); `describe` titles carry
the rule tags. The sequences: adapt from `C:/tmp/r52/zz-d.test.ts` (N1, N1b, N11, N12,
N12a; all five fail at `03f0c2c`); N2 and N2b have no reproduction file and are written
from `C:/tmp/r52-C.md`'s description. Each listener in T111 to T116 also records every
notified state and checks RV7 on it.*

- **T111** ER7, TR4: R's N1: `PLAYBACK_MAX_PLAY_RETRIES + 1` host `play()` answers
  `unsupported` (AU5's retries run out, the host retired); a listener calls `pause()` on the
  change to `sound` silenced `unsupported`; frames: `status` `paused`, no frame pending, no
  render posted after the pause. 1
- **T112** ER7, DP1 to DP3: a listener's `dispose()` (`it.each`): N1b, on N1's retire
  silence: no `clock.start` after it, `status` not `starting`, `readClock()` not `running`,
  no notification after `dispose`; N2, on the sound going off at a poll that carries a
  `failure` with a recovery to follow (FE4, HR1): also no `audio.startFeeder()` and no host
  created after `dispose`. 2
- **T113** ER7, TR4: R's N2b: N2's poll failure with a recovery, a listener's `pause()` on
  the sound going off: `paused` stays (no `starting` or `playing` after it), no render after
  the pause. (R's N2c, a `pause()` on `runStarted`'s change, already holds; not a case.) 1
- **T114** ER7, DP1, HR1: R's N11: during a run, a listener's `seek(1 s)` on the sound going
  off at a host `processor-failed` (through the poll); frames; `dispose()`: every host's close
  count is 1 and every feeder made is terminated (at `03f0c2c`: 3 hosts, closes `[1, 0, 1]`).
  1
- **T115** ER7, RV7, TR10: R's N12: a scrub begun from a run; the sequence emptied by a store
  command; a listener's `endScrub()` on the change to `duration` 0 at the frame: `paused`,
  `t` 0, `duration` 0, no run started, and no notified state with `t` above `duration` (at
  `03f0c2c`: `starting`, `t` 48 000, `duration` 0). 1
- **T116** RV7: R's N12a, no listener command: paused at 2 s with the render answered, the
  sequence emptied, a frame: no notified state with `t` above `duration`, and `t` 0 whenever
  `duration` is 0 (at `03f0c2c` the feed's `clearPlan` notified `t` 2 s with `duration` 0). 1

About 96 tests. *(Amended 2026-12-22, run 11a: about 122, T47's third case and T101 to T104's
25.)* *(2026-12-22, C6 as built, `a8ed06e`: C6's share, planned about 84 with T84, is 85 tests
in `controller.test.ts` (T41 to T66, T78, T79, T102 to T104, mapped by rule: the `describe`
titles carry rule IDs, not T numbers) and T84's three cases in `index.test.ts` (one existing
case amended, two new; net +2), so +87 unit tests; C7's T67 to T77, T80 to T83, and T101 are
still to come.)* *(2026-12-22, C7 as built, `98fcbd5`: C7's share, planned about 40, is 50
tests, the file 135; `describe` titles tagged with rule IDs, as C6's.)* *(2026-12-23,
Q5.72 (a): T105 to T110, about 14 more, remediation 3's.)* *(2026-12-23, as built,
`03f0c2c`: 18 tests, all in `controller.test.ts` (+283 lines, none deleted; the playback
tests 287 → 305), in `describe`s tagged ER6 (two), TR12, EP3/EP4, RV6, CL4, and TR13; R's
D14, F4, and P5 now pinned; the Coder's hand mutants M01 to M15 all killed, one dropped as
redundant.)* *(2026-12-23, Q5.73 (a): T111 to T116, about 7 more, remediation 4's.)*
*(2026-12-23, as built, `816f684`: 20 `it` blocks, 22 tests: 12 blocks, 14 tests, in
`controller.test.ts` (T111 to T116, with E13's, E16's, and E17's listener cases and the plan
feed's; two `it.each` of 2), 8 in
`audio-preview.test.ts` (one per await, and A6's order case); no assertion removed or
loosened.)*

**D5. Changed Node test files.**

- **T84** `packages/app-state/src/index.test.ts` (changed): the root exports exactly *B1*'s new
  names besides 5.1's (values: `createPlaybackController` and the four constants, with their
  values 45 000, 3, 3, 100); `createPlaybackControllerWith` and the driver's, plan feed's, and
  audio's factories are not in it. 2
- **T85** `packages/app-state/src/store/store.test.ts` (changed): `reportDiagnostic` keeps a
  `'playback'` diagnostic like the others. *(Q5.45 (a).)* 1 *(2026-12-22: written in C1,
  `47893da`, 1 test.)*
- **T86** `packages/app-state/src/document/controller.test.ts` (changed): `opened` rises at each
  New, Open, and restore that succeeds, is kept by every edit, undo, redo, and Save, and is
  unchanged by a refused or cancelled New or Open. *(Q5.51 (a); if (b), these tests are the
  playground's `documentChanged()` calls instead.)* 4 *(2026-12-22: written in C1, `47893da`,
  4 tests. The type change also forced two existing files, no assertion loosened:
  `src/index.test.ts`'s `DiagnosticKind` union assertion gained `'playback'`, and
  `store/selectors.test.ts`'s one `OpenDocument` literal gained `opened: 1`.)*
- **T87** `apps/playground/src/sync-play.test.ts` (changed): the 27 driver tests leave (D1); the
  flash log's case *is filled by a run of the driver* is rewritten over `createPlaybackController`
  from `@moviemaker/app-state`'s root with the file's own fake ports, its assertions unchanged
  (each flash heard at k s and answered by the first frame in its window); the flash log's
  other 8 and the render delay's 6 are unchanged. −27 *(Note 2026-12-22, from C2 `bfe8036`: a
  second of those 8, *does not take a frame drawn while the clock held…*, also reads
  `driver.flashes()`, so it cannot stay unchanged once `createSyncDriver` leaves; C12 rewrites
  it as it rewrites *is filled by a run of the driver*, no assertion weakened, leaving 7
  unchanged.)* *(2026-12-22, as built by C12, `9b6ec09`: the file keeps 21 tests, 9 flash-log
  (the two rewritten over `createPlaybackController` with a fake scheduler and port, assertions
  unchanged, and 7 unchanged) and 12 render-delay, not the 6 this item counted; −27 as
  planned.)*
- **T88** the stepper's test (`apps/playground/src/play.test.ts`, 5 tests): renamed with
  `play.ts` (PG5; the name is *F*'s), unchanged. 0 *(2026-12-22, as built by C8, `bb3cc5a`:
  `frame-stepper.test.ts`, 5 tests, only identifiers and two `describe` titles renamed, no
  assertion changed; `pnpm test` 10 073 in 128 files, unchanged.)*
- **T89** `apps/playground/src/` a Node test beside the module *F* names for the playground's
  wiring (B10): PG3 (a dispatched `visibilitychange` calls `setHidden(document.hidden)` over a
  stubbed `document`), PG4 (the engine port's `nextRequestId` is the view's counter: a capture
  and a controller render never share an ID; detach while a fixture view posts its `plan`), PG1
  (the teardown calls `dispose` before `session.close()`), and the audio ports' `createContext`
  asks for `MIX_SAMPLE_RATE`. 5 *(2026-12-22, as built by C10, `696da35`:
  `apps/playground/src/playback-controller.test.ts`, 8 tests: PG1 (and the page listener removed
  at close), PG3 over a stubbed page, PG4 (one counter for captures and controller renders; a
  detach while a fixture view posts its own `plan`), the audio ports' sample rate and worklet
  URL, and an eighth pinning the order of posts: the view is told of each post before the worker
  gets it. PG2 is the click handler in `app.tsx`, which Node cannot observe; D6 and T90 cover it
  in the browser. PG7 holds by construction: `mix-preview-check.ts`'s tone and crossfade checks
  keep their own host. 13 hand mutants, M1 to M13, all killed.)*

**Unit totals.** About 192 new tests in `app-state` (38 + 16 + 42 + 96) plus 7 in its changed
files, 5 new and 27 removed in the playground: about **+177**, so about **9 960 tests in 129
files** (from 9 783 in 124: four new files in `app-state`, one in the playground). Estimates.
*(Amended 2026-12-22, run 11a: about 227 new tests in `app-state` (39 + 17 + 49 + 122) plus
the same 7, 5, and −27: about **+212**, so about **9 995 tests in 129 files**; C9's
`fixtures.test.ts` change may add cases, which C9 reports (K10).)* *(2026-12-22, as built by
C8 `bb3cc5a` and C9 `38938cb`: neither adds a unit test (C9's `EXPECTED_NAMES` loop is inside
one `it`); `pnpm test` 10 073 in 128 files at both.)* *(2026-12-22, as built by C10
`696da35`: T89's 8 tests in one new file; `pnpm test` 10 081 in 129 files, +8.)* *(2026-12-22,
as built by C11 `654f71e` and C12 `9b6ec09`: 10 094 in 130 files at C11, +13; 10 067 in 130
at C12, −27.)*

**D6. `apps/playground/tests/media/preview-clock.spec.ts` (changed; Chrome).** PG6. The hook
`moviemakerPlayground.syncPlay` gives way to the controller's hook (*B10*; names *F*'s), and the
six cases per transport that drive *Play in sync* drive the controller instead; the two clock
probe cases and the last test are unchanged. 17 tests, as now. **Every assertion stays** as
written at `23b7c91`: the sync pattern's flashes all drawn, the clock's rate within 0.2 % of wall
time, the mean flash-to-beep offset within 45 ms, `framesMissing` 0, the clock `{ mode: 'audio',
fallbacks: 0 }` after the run, renders answered equal to posted, at most one in flight, no post
behind the clock (posts, not samples, *Media tests*), the two plans with no audio at the right
rate, some but not all frames late under a 100 ms delay and the recovery after it, the seek's
and the resume's holds within the lead window (the stage 4.4 option (A) the user chose,
unchanged), and the fallback's continuity bounds and its 10 s resume loop. What changes, none
of it a weakening:

- the click is on the controller's *Play* control, not *Play in sync* (PG2), still a real
  gesture; `started` is the hook's reading of `play()`'s answer and `stats()` (mode,
  transport);
- the driver's counters are `counters()`'s (`posted`, `answered`, `late`, `waits`, `holds`,
  `behindClock`, `leadMs`: *B7* keeps `SyncCounters`' names);
- the posts the page watches carry IDs from the view's one counter (PG4), so "renders posted,
  by the page and by the driver" is read from the worker's messages as now;
- the `'system'` case of *a plan with no audio* (CL1, `stats.host` null) needs a controller
  without `audio` ports, which one controller per session (PG1) does not give: **Q5.56 (a)**,
  the hook disposes the session's controller and makes one without `audio` for that case, then
  restores it; *if (b)*, that case leaves Chrome, a weakening for the user (*K*);
- the fallback case's resume is `play()`, whose own retries (AU5) run inside the spec's 10 s
  loop; the attempts of both are annotations. Whether Chrome's resume outlasts the host's 1 s
  (`MIX_HOST_RESUME_TIMEOUT_MS`) and so provokes a retry is not in the spec's control: AU5 is
  proved in Node (T27 to T29), **not asserted in Chrome**. *(Decision of the user, 2026-12-22,
  from C12, *K* K47, option (a): the fallback case ("with the context suspended the clock
  holds, falls to the system clock at the hold limit with t continuous, and stays there")
  suspended the context in a run that had already reached `playing`, which CL6 (Q5.62 (b))
  turns into a pause, with no hold and no fall. Its setup changes: the context is suspended
  **before** the run reaches `playing`, where the clock's own hold (FB1) and fall (FB2, FB3)
  apply (CL3, CL4); **every assertion stays unchanged**. A suspension mid-run is CL6's, checked
  by T103 in Node and by Phase 9 stage 9.5's device run.)* *(2026-12-22, as built by C12,
  `9b6ec09`: the fallback case's resume is **not** `play()`, which is a no-op while the run is
  playing: the spec calls `context.resume()`, raced against 1 s, on the page's last
  `AudioContext`, recorded by a spec-side subclass, inside the same 10 s loop; so AU5's retries
  are not exercised by this case either. The setup holds the page's animation frames so the
  controller has not read the clock `running` before the suspend (*F*'s C12 row, departure 1).
  The pattern and silent cases' `expectIncreasing` reads the posts since the click: *K* K48,
  accepted 2026-12-23, Q5.66 (a).)*
- *(Added 2026-12-22, run 11a, K22.)* the spec's `syncPlay.read()` (lines 236, 794, 849 at
  `23b7c91`), whose readings carry `holding` and `mode`, becomes the hook's `read()` calling
  the controller's `readClock()` (CL7, T104) under **Q5.63 (a)**, so the two whole-reading
  assertions and the sampler stand as written. D6 depends on Q5.63: *if (b)*, the hook builds
  the reading from `getState()` and the assertions hold in form but test less; *if (c)*, two
  assertions are rewritten; either is a weakening for the user, not this plan's.

**D7. `apps/playground/tests/media/playback-controller.spec.ts` (new; Chrome).** The controller
in the playground over the real engine worker, worklet, feeding worker, and host, in the `media`
project (Google Chrome, `--mute-audio`, headless in the gate). Each transport is a
`test.describe` on its own page, as `mix-preview.spec.ts` (the `'port'` page through
`page.route` without COOP and COEP), and the tone and the fixture video are prepared by the
session's jobs first. Each case watches the worker's messages and the hook's state log.

Per transport (two each):

- **T90** PG2, AU1, AU3, CL1, CL2: the click on *Play* resolves `play()` `{ ok: true }` with
  `sound` on, the clock `'audio'`, the context at 48 000 Hz, the host on the chosen transport;
  no `playing` in the state log before the first `running` reading. *(2026-12-23, C14's
  failure, *K* K51: under Q5.69 (a) each state-log entry carries the controller's own reading
  for that change (*B3*'s note), not a re-read by the hook, which could read `holding` after
  a `running` the controller had read; the check is unchanged. Under Q5.70 (a), `mode`
  `'system'` instead of `'audio'` on the shared page under heavy CPU starvation is a known load
  flake (*I*): the assertion stays; a failing run is re-run and both runs reported.)*
  *(2026-12-23, Q5.71 (a), superseding Q5.70 (a) for this shape, *K* K52; as built by
  remediation 2, `24dc182`: T90 first plays once on its page, unasserted, as a warm-up (arm,
  click, `started`, a wait for `playing` whose failure is swallowed, `close()`), and then
  asserts as above, every assertion unchanged and strict. A new case per transport, placed
  first in its `describe`, so on a fresh page, "the transport: a cold start resolves play()
  ok, with the audio clock, or with the system clock only through the hold limit's fall",
  asserts the cold start's true behaviour: `play()` answers `{ ok: true }`, the run reaches
  `playing`, and the clock's `mode` is either `'audio'` or `'system'` reached through the hold
  limit's fall, `lastFallback` `'output-stalled'` no earlier than the hold limit
  (`HOLD_LIMIT_MS`, 2 000 ms) after the click. In the validation runs (H1 to H3 headless, HD
  headed) the click to `play()` took 413 to 2 058 ms on the shared page and 167 to 574 ms on
  the port page; one cold shared start in four (H1, 2 058 ms) fell back, by design, and the
  case accepted it; T90 passed on the warm page in every run, on both transports.)*
- **T91** ED1, ED2, ED3, RV3: an edit during play (the tone's volume, then a shorter clip)
  leaves `status` `playing` throughout, adds no `'start'` or `'jump'` anchor in about 150 ms
  around each edit and, over the whole run, no `'start'` anchor beyond the run's, keeps
  `framesMissing` 0, posts one more `plan` to the worker per edit, and the run ends at the new
  `duration`. *(As built, C13 `21c3f8a`.)* *(Reworked 2026-12-23, accepted by the user,
  Q5.68 (a), *K* K50: the anchors are compared strictly, `'start'` and `'jump'`, in a window of
  about 150 ms around each edit; over the whole run only the `'start'` anchors and
  `framesMissing` are checked, since Chrome on Windows posts extra `'jump'` anchors in pairs at
  random times, even before any edit.)* *(2026-12-23, remediation 1's A/B run N2, *K* K50:
  :564 shared failed once, a jump-anchor pair falling inside the window around the shorten
  edit; a known limit for the user to confirm at P (*I*), the window and the assertion
  unchanged.)*
- **T92** SB1, SB2, SB4, TR7: a scrub during play pauses the host, 30 steps add no anchor, and
  the scrub's end adds exactly one `'start'` anchor at `mixFrameAt` of its last time; the clock
  runs again; `framesMissing` 0.
- **T93** HR1, HR2, FE4, DG2: the hook's `failFeeder()` (the feeding worker terminated, then an
  `ErrorEvent` dispatched on it, as a crash would, since `Worker.terminate()` fires no event the
  host hears; as built, C13 `21c3f8a`): within two polls the store, read through the hook's
  `diagnostics()`, holds `playback:host-failed` with `feeder-failed`, a new host runs on the
  same transport, the run is `playing` again on `'audio'`, and the context is the same and not
  closed (HR4). *(2026-12-23, remediation 1, *K* K51 shape 1: the spec waits for `status`
  `playing` together with the clock on `'audio'`, since the clock reads `running` about 16 ms
  before the status flips at the next animation frame and HR2's interim `'system'` clock runs
  after `failFeeder()`; the assertion unchanged.)*
- **T94** FE2, FE3: a tone stored but not prepared: the session's `feed` diagnostic once, its
  job prepares it, the reopen reaches the controller's host, and after a seek to 0 no issue is
  held or reported again. The samples are **not** compared: the tap of `mix-preview.spec.ts`
  sits behind the Phase 4 checks' host only (PG7).
- **T95** DP1, PG1: the hook's `close()`: the context reads `'closed'`, the feeding worker is
  gone from `page.workers()`, and nothing is posted to the engine worker for 1 s after.

Once, on the shared page:

- **T96** RQ1, RQ2, RQ3, RQ8, RQ10, PG4: with a 100 ms render delay, 200 `scrubTo` in one
  `evaluate` post at most two renders during the burst, never two in flight (answers sorted
  first on ties by `event.timeStamp`), the last at the burst's last time; a capture made
  mid-burst through the page's `capture(t)` (the view's `renderAt` rejects while attached)
  gets its own answer, `frame-captured`, and no ID is posted twice. *(As built, C13
  `21c3f8a`.)*
- **T97** TR1, TR8, TR9: the last 3 s of the silent project (`arm('silent')`, a seek to
  `duration` − 3 s, a click on *Play movie*) play to `ended`, `t` = `duration`, no render
  posted at or past `duration`, nothing posted for 1 s after (`pause(1_000)`); *Play* again
  starts at 0. Then fixture `white-4x3` is chosen and *Play movie* clicked: the worker gets
  resize, `plan`, `render` in that order and the render is answered, which closes C10's
  reading of the re-attach after a canvas resize. *(Q5.40 (a); as built, C13 `21c3f8a`.)*
- **T98** DO1: a click on the page's *New document* button during play: `status` `paused`,
  `t` 0, the host paused, the new `plan` posted before one render at 0; waited for as
  `paused` and the last render post's `requestId` answered, since the render driver's
  `abandon()` on the port's detach leaves posted unequal to answered. *(Q5.47 (a), Q5.51 (a);
  as built, C13 `21c3f8a`.)*
- **T99** PG3, VS1: `document.hidden` redefined on the page and `visibilitychange` dispatched:
  `status` `paused` and the host paused. This proves the **wiring only**: Playwright cannot
  hide a page (headless pages are never hidden, and a second tab in front does not throttle a
  headless one), so what a real hidden tab does to frames, timers, the context, and the feeding
  worker is H2's.

And the last test, as in the other two specs: every group ran every case, with no page error or
console warning (the new-document case's expected `source-missing` worker warning filtered).
**17 tests** (6 × 2 + 4 + 1). *(2026-12-23, as built by C13, `21c3f8a`: 17 tests, 6 per
transport, 4 once, 1 final; 17 passed headless, 55.3 s, on the final run, and on runs 8 and 9
before it.)* *(2026-12-23, Q5.71 (a), as built by remediation 2, `24dc182`: **19 tests**
(7 × 2 + 4 + 1; the final check counts 7 cases per transport, the new `'cold'` among them, and
4 once); the browser total 313 listed, `media` 201, 2 skipped, 311 passing.)*

*(2026-12-23, from C13's stopped run at `9b6ec09`, *K* K49:* T93 and T94 read the store's
`diagnostics`, and T90 reads a state log, but nothing on the page exposes either: the hook has
`state()` only, `appSession` only `capabilities()`, and the page lists only plan and engine
diagnostics; host stats or the DOM instead would loosen the assertions, and polling `state()`
against `read()` at about 10 ms is weaker than a log when `playing` lasts under one interval.
This waited for **Q5.67**, answered 2026-12-23: (a), so C13 adds `diagnostics()` and
`stateLog()` to the hook and T90, T93, and T94 are asserted as planned. Without a hook change, and with every assertion unchanged in
meaning, the session's design for the rest: **T98** (DO1) clicks the page's *New document*
button (`recovery-panel.tsx`, a 16:9 demo project; answer `Last answer: New document: done`)
during play, on the same controller, since `arm()` replaces the controller; **T96** makes its
mid-burst capture through the page's `capture(t)`, since the view's `renderAt` rejects while
attached (the same request counter, answered `frame-captured`); **T97** uses `arm('silent')`,
`seek(duration − 3 s)`, and a click on *Play movie*, since no 3 s silent project exists, for the
same TR1, TR8, and TR9 observation; and **C10's open reading** (the re-attach after a canvas
resize), since every hook project and the demo project are 16:9: choose fixture `white-4x3`,
then click *Play movie*, and assert the worker's message order resize, `plan`, `render`, the
render answered.)*

*(2026-12-23, from C13's finishing runs, accepted by the user with Q5.68 (a); spec and hook
mistakes, no controller defect, `controller.ts` untouched:* **T91** reworked as its note says
(*K* K50); **T95 and T97** wait with `pause(1_000)`, not `pause(SECOND)` (a unit mistake:
`SECOND` is in microseconds); **T96** sorts the burst's answer events first on ties by
`event.timeStamp` (the spec's answer listener runs after the controller's, so a post made in
the answer's handler was logged before the answer, showing two renders in flight); **T98**
waits for `paused` and the last render post's `requestId` answered, since the render driver's
`abandon()` on the port's detach (the re-attach after the resize to 16:9) leaves posted unequal
to answered for good; the last test's console check filters the new-document case's expected
worker warning `media frame source {code: source-missing ...}`; and the hook's `failFeeder()`
(T93) terminates the feeding worker and then dispatches an `ErrorEvent` on it, as a crash
would, since the audio host notices only an `error` event or a `failed` message
(`mix-preview-host.ts`); `Worker.terminate()` fires neither. Hook-only.)*

**D8. Unchanged specs, run again.** `mix-preview.spec.ts` (11; PG7: the tone and crossfade
checks keep their own host); `playback.spec.ts` (7; PG5: the stepper's button keeps the label
its selector `^(Play|Pause)$` finds, so the controller's *Play* control needs a label of its own,
*F*'s to name, and the spec is unchanged); `engine-worker.spec.ts` and the golden specs (the
view's port and counter, PG4, change `engine-view.tsx`, not the worker); `jobs.spec.ts`,
`capabilities.spec.ts`, and the rest as they are.

**Browser totals.** 292 + 17 = **309 listed** (90 + 22 + 197), 2 skipped as now, so 307 pass.
*(Amended 2026-12-22, run 11a, K10: **309 plus C9's cases (at least 2)** listed under Q5.57 (a),
so at least 311 (90 + 22 + at least 199) and at least 309 passing; `media.spec.ts` and
`jobs.spec.ts` loop over the fixtures, how many cases each adds per fixture is not checked; C9's
report gives the numbers and C14's gate records them. If Q5.57 (b) or (c), 309.)*
*(2026-12-22, as built by C9, `38938cb`: one case per fixture in each spec, `media.spec.ts` 25
to 26 and `jobs.spec.ts` 52 to 53, so +2: 294 listed after C9 (90 + 22 + 182, from 292 at
`875c5c0`), and **311** with C13's 17 (90 + 22 + 199), 2 skipped, 309 passing. C9 ran the two
specs alone under `--project=media`: 78 passed, 1 skipped (the phone case).)*
*(2026-12-23, as built by C13, `21c3f8a`: `playwright test --list` 311 tests in 16 files (294
before); the `media` project 199 in 9 files: `media.spec.ts` 26, `decode.spec.ts` 34,
`playback.spec.ts` 7, `capabilities.spec.ts` 18, `jobs.spec.ts` 53, `prepared-audio.spec.ts`
16, `mix-preview.spec.ts` 11, `preview-clock.spec.ts` 17, `playback-controller.spec.ts` 17;
`chromium` 90 and `platform` 22 unchanged. Not yet run whole: C14's.)*
The gate's step 4 applies because the playground's playback, its engine view, and its audio
wiring change (*AGENTS.md*, *Definition of done*), though no file of `media`, `platform`, the
renderer, a preset, or the mixer does (PD2): the whole `pnpm test:golden`, headless, plus one
headed run (*Environment*'s command).

**What Chrome under Playwright cannot show.** Under `--mute-audio` nothing is heard, so neither
the offset heard nor the crossfade heard is a spec's (the sync offset stays Phase 4's measured
one); a headless page is never hidden (T99); headless runs on SwiftShader, so render timing,
the late count, and the lead are the hardware GPU's only in the headed run; a context resume
that outlasts the host's 1 s cannot be forced (D6); Electron's renderer and Android's WebView
are not Chrome (Q5.32 (a): Phase 6 stage 6.4, Phase 9 stage 9.5).

**Hand sessions.** Each is run by the **user**, on Windows in Google Chrome, on the dev server
(`cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev`), after the gate's
commit, with the speakers turned down first; the record is **the user's words alone**, quoted
in the stage's *Result*, with Chrome's version from `chrome://version` and the output device
named by the user. The hook's names are *F*'s and are checked against the code before the
session, as Phase 4's *Session U1's procedure* was.

- **H2, the hidden tab** (stage 5.2's hidden-tab criterion; VS1, VS2; CK10). About five minutes.
  1. Open the printed URL, let the session start, and open the sync pattern project through the
     hook's `arm`; click *Play movie*. Watch and listen 3 s. Record: each flash seen with its
     beep, yes or no. *(Amended 2026-12-22, run 11a, K11: was "click *Play*. Listen 3 s: the
     beeps are heard"; Q5.49 (a) has the sync pattern heard once through the controller, and
     *F* names the button *Play movie*.)*
  2. Switch to another tab for 10 s, then back. Record: whether the sound stopped when the tab
     was left, and whether it was silent while away (expected: stopped at once, VS1).
  3. Read `copy(JSON.stringify(await pg.playback.stats()))` (the name *F*'s) and paste it:
     `status` `paused`, `t` near the time the tab was left.
  4. Click *Play*: record whether picture and sound start together from that time.
  5. Repeat 1 to 4 minimising the window instead of switching tab, and once more covering it
     with another window without minimising (a covered window is not hidden in Chrome; record
     what is heard).
- **H3, the crossfade heard** (stage 5.2's criterion; Q5.49 (a): a second, distinct video
  fixture with sound, so the two sides differ). About five minutes.
  1. Open the crossfade project through the hook's `arm`; seek to 1 s before the transition;
     click *Play*. Record: whether the first video's sound fades out while the second's fades
     in, over about the transition's length, with no click, gap, or jump in level.
  2. Play it twice more, once from 3 s before. Record the same.
  3. During play, through the hook's `edit`, lower the second clip's volume: record whether
     the change is heard without a stop; then lengthen the transition: a gap of up to one fill
     may be heard (ED2, PL2, a known limit); record whether one is.

  *(2026-12-22, from C9's report, `38938cb`: the second video is **not distinct in picture**.
  `video-h264-aac-660hz` draws the same picture as `video-h264-aac` (the same ring colour per
  frame, the same four quadrants); only its sound differs, tones of 660 and 1 320 Hz against
  440 and 880 Hz (not measured). So H3's crossfade between the two videos differs in sound
  only. Making the picture differ needs a generator change beyond the accepted plan (Q5.57 (a)
  asked only for the tone): **Q5.64**, open, for the user.)* *(2026-12-23: the user answered
  Q5.64 (a): the sound-only difference is **accepted**. H3 is a listening check; "distinct" here
  reads "with a different sound"; no generator change. The picture's crossfade stays checked
  against computed pixels by the golden-frame specs.)*

**Mutation targets for the reviewer.** Each should fail at least one test above; a survivor is
reported, not explained away.

- RQ1: allow a post while one is in flight (T1, T10, T80). RQ2: post every request, or keep the
  first pending one instead of the latest (T8, T60). RQ3: post the pending request after an
  answer for the time just drawn (T9). RQ5: compare `≥` instead of `>` with the last post, or
  keep the floor across a restart (T4, T6). RQ6: use the mean, or 7 round trips (T2). RQ7:
  `≥ 45 000` instead of `>` (T3). RQ8: free the slot on a foreign ID (T11). RQ10: reuse an ID
  after a `frame-skipped` (T11, T80).
- SB2: `host.seek` per step (T56). SB4: seek twice, or not at all, at the end (T58). SB5: keep
  the remembered run after a document change (T59).
- TR2: a new promise per `play()` (T42). TR3: `clock.start` before `host.play`, or an `await`
  between them (T43). TR4: `clock.stop` without `host.pause` (T44). TR6: a second `host.play`
  on a seek (T47). TR7: skip the seek on a resume (T48). TR8: end on the display instant's
  reading, or post at `duration` (T7, T49). TR10: start a run for an empty movie (T50).
- CL2: `playing` when `host.play()` resolves (T51). CL3: stay `playing` on a hold (T52). CL5: a
  frame loop while paused (T53).
- AU1: create the context after an `await` (T54). AU2: keep a 44 100 Hz context (T24). AU3:
  `setPlan` after the clock, or not at all (T25). AU5: 2 retries, or 4; pause the run on a
  failure; restart on a success while holding (T27, T28, T29).
- HR1: close the context on a failure; skip terminating the feeder (T30, T34). HR3: no limit, or
  the limit off by one (T33). FE1: poll on a fixed interval while a `stats()` is held (T35).
  FE2: report each issue at every poll (T36). FE3: register the new host twice, or never remove
  the old (T37).
- RV2: compile on the store change (T14). RV3: send a copy, or send the same plan again (T15,
  T16). RV5: render before `plan` (T18). RV6: leave `t` past the new `duration` (T19).
- ED1: `host.seek` on an edit, or restart the clock (T61). ED3: end at the old `duration`
  (T63). DO1: keep `t` on New (T64). VS1: ignore `setHidden(true)` while `starting` (T66).
- EP3: keep the first port's listener (T69). EP4: post after the detach (T70). DG2: report a
  late frame (T73). DP1: close the host twice on a second `dispose` (T74). DP2: register a host
  made after `dispose` (T40). ER2: drop the run on a compile error (T20).
- *(Added 2026-12-22, run 11a.)* RQ2: drop a request for the time just answered after a new
  plan (T9, T19). AU3: start the waiting run after a pause during the creation, or at the `t`
  of `play()` rather than of the host's arrival (T25, T47). AU6: lift a lasting silence on a
  later `play()`, or keep AU5's silence, or not count AU6's host against HR3 (T100). RQ11: retry
  while playing, or keep the timeout after a command (T101). TR11: render at `duration` (T102).
  CL6: pause on a `'system'` clock, or not at all (T103). CL7: answer `getState()`'s `t` while a
  clock runs (T104). ER5: let an audio port's throw reject `play()`, or close the context
  (T39).
- *(Added 2026-12-23, Q5.72 (a), *K* K53.)* ER6: notify the listeners in the middle of a
  command, or let the outer command go on after a re-entrant `pause` (T105). TR12: keep the
  host counted as playing after a superseded `unsupported` (T106). EP3, EP4: keep the pending
  request across a detach (T107, R's D14). RV6: keep `ended` for a shorter plan (T108, R's
  F4). CL4: restart the run when the clock falls after `playing` (T109, R's P5). TR13: let
  `-0` through to the state (T110).
- *(Added 2026-12-23, Q5.73 (a), *K* K54.)* ER7, the deferral points of the background
  events: let the AU5 retire's, a host failure's, the poll's, or a recovery's notification go
  out before its work ends, or drop the `runEpoch` (or disposal) check after it, so that the
  work goes on to `beginSystem`, `beginCreation`, `clock.start`, `startFeeder`, or
  `createHost` after a listener's `pause` or `dispose` (T111 to T114). ER7, the plan feed's:
  notify `clearPlan`'s or `documentChanged`'s change before the frame's own checks (T115).
  RV7: notify a cleared or shorter plan's state before the clamp (T115, T116). ER6, the
  command deferral points: `dispose`, `pause`, `beginScrub`, or `endScrub` run outside
  `withinCommand` (R's partial batch at `03f0c2c`: E13, E15, E16, E17 survived; `play`'s,
  E14, killed): remediation 4 kills each with a test or reports it equivalent with its
  reason, and R re-check 2 re-runs them.
- *(2026-12-23, as built in remediation 4, `816f684`: the Coder's batch, 37 mutants, 35
  killed, 2 survivors, both equivalent.)*

  | Mutant | Result | Test or reason |
  |---|---|---|
  | E13 `dispose` outside `withinCommand` | killed | "a listener that calls dispose on the change a dispose makes" |
  | E14 `play` outside `withinCommand` | killed | the existing and the new listener cases |
  | E15 `pause` outside `withinCommand` | **survived, equivalent** | `pause` flushes nothing and its only state change is the last statement of `pauseRun` (`stopRun` and `settleAnswer` notify nothing): notifying at once or at the command's end is the same moment; inside a listener, a `work`, or another command it is deferred anyway |
  | E16 `beginScrub` outside `withinCommand` | killed (test added) | "a listener that seeks on the plan a beginScrub flushes": its `feed.flush()` notifies the plan change, and outside `withinCommand` a listener's `seek` ran before the scrub began |
  | E17 `endScrub` outside `withinCommand` | killed | "a listener that pauses on the change an endScrub makes" |
  | `setHidden` outside `withinCommand` | **survived, equivalent** | `pauseRun` is reached only while running; `scrubResume` is true only while scrubbing, and a run never exists while scrubbing, so `scrubResume` is already false at `pauseRun` whatever a listener does |
  | A6 the retire begins the system run before the silence is told | killed (test added) | `audio-preview.test.ts`, "tells the silence before the run restarts on the system clock" (harness field `notifiedKinds` equals `['soundChanged', 'runStarted']`; at the controller level the order is not observable, `status` already `starting`) |
  | F4 the draw clamp removed; F8 the stopped-playhead redraw removed; the other F mutants (8 in all, re-run after the lint fix) | killed | T115, T116, and the plan-feed `it.each` cases |
  | E10, E11, and the batch's other mutants | killed | `C:/tmp/c52-rem4/mut-results.txt` (script `mut2.mjs`) |

  The earlier pinned findings T105 to T110 (24 cases) pass; R's `zz-d.test.ts` (5) and
  `findings.test.ts` (3), copied in and removed, passed 8 of 8; the 16 new tests fail
  against `03f0c2c`'s sources.

**Mapping.** Every rule of *C* to a test or a check.

| Rules | Tests or check |
|---|---|
| RQ1 | T1, T10, T60, T80, T96, D6 (at most one in flight) |
| RQ2, RQ3 | T8, T9, T19 (RQ2 after a new plan), T60, T96 |
| RQ4 | T1, T12 |
| RQ5 | T4, T5, T6, T80, D6 (no post behind the clock) |
| RQ6 | T2 |
| RQ7 | T3, T6, D6 (late frames) |
| RQ8 | T5, T11, T96 |
| RQ9 | T4 |
| RQ10 | T11, T80, T96 |
| RQ11 | T101 *(added 2026-12-22, run 11a)* |
| SB1 | T55, T92 |
| SB2 | T56, T60, T92 |
| SB3 | T57 |
| SB4 | T58, T92 |
| SB5 | T59 |
| TR1 | T6, T41, T97 |
| TR2 | T42 |
| TR3 | T25, T43 |
| TR4 | T44, T45, D6 (the pause) |
| TR5 | T46 |
| TR6 | T47, D6 (the seek) |
| TR7 | T48, T92, D6 (the resume) |
| TR8, TR9 | T7, T49, T97 |
| TR10 | T50 |
| TR11 | T102, T19 *(added 2026-12-22, run 11a)* |
| TR12 | T106 *(added 2026-12-23)* |
| TR13 | T110 *(added 2026-12-23)* |
| CL1 | T22, T90, D6 (no audio, both modes; Q5.56 (a)) |
| CL2 | T51, T80, T90 |
| CL3 | T52, D6 (the seek's hold) |
| CL4 | T23, T109, D6 (the fallback) |
| CL5 | T53 |
| CL6 | T103 *(added 2026-12-22, run 11a)* |
| CL7 | T104, D6 (the hook's `read()`, Q5.63 (a)) *(added 2026-12-22, run 11a)* |
| AU1 | T50, T54, T90 |
| AU2 | T24 |
| AU3 | T25, T47, T90 |
| AU4 | T26 |
| AU5 | T27, T28, T29, T80; in Chrome an annotation only (D6) |
| AU6 | T26, T100 *(added 2026-12-22, run 11a)* |
| HR1, HR2 | T30, T31, T32, T93 |
| HR3 | T33, T100 |
| HR4 | T34, T93 |
| FE1 | T35 |
| FE2, FE3 | T36, T37, T83, T94 |
| FE4 | T30, T93 |
| RV1 | T13 |
| RV2 | T14 |
| RV3 | T15, T16, T91 |
| RV4 | T17 |
| RV5 | T18 |
| RV6 | T19, T108 |
| RV7 | T115, T116; every listener of T111 to T114 *(added 2026-12-23)* |
| ED1 | T61, T91 |
| ED2 | T62, T91; the gap heard: H3 |
| ED3 | T63, T91 |
| ED4 | T61 |
| ED5 | T80, T81 |
| DO1 | T64, T98 |
| DO2 | T65 |
| VS1 | T66, T99; a real hidden tab: H2 |
| VS2 | T66 |
| EP1 | T67 |
| EP2 | T80 (T68) |
| EP3 | T69, T107 |
| EP4 | T70, T107 |
| DG1, DG3 | T72 |
| DG2 | T24, T26, T27, T30, T33, T93 |
| DG4 | T3, T21, T73 |
| DP1 | T74, T80, T95 |
| DP2 | T40, T75 |
| DP3 | T76 |
| DP4 | T77 |
| ER1 | T46, T78 |
| ER2 | T20 |
| ER3 | T79 |
| ER4 | T38 |
| ER5 | T39, T71 *(added 2026-12-22, run 11a)* |
| ER6 | T105 *(added 2026-12-23)* |
| ER7 | T111, T112, T113, T114, T115 *(added 2026-12-23)* |
| PD1 | T82 (the globals; see *K*'s K7); `pnpm lint`'s `moviemaker/package-boundary` row for `app-state`, unchanged (the imports) |
| PD2 | **no test**: a file left unchanged is not observable by a test; the reviewer checks `git --no-pager diff --stat` of the stage against *G*'s file list (under Q5.57 (a), C9's three `media` fixture files the one exception) |
| PG1 | T89, T95 |
| PG2 | T90; D6's click |
| PG3 | T89, T99 |
| PG4 | T89, T96 |
| PG5 | T88; `playback.spec.ts` unchanged and passing (D8) |
| PG6 | D6 |
| PG7 | `mix-preview.spec.ts` unchanged and passing (D8) |

Q5.55's tests are T39 and T71 (ER5 since run 11a). *(Added 2026-12-22, run 11a: 89 rules,
each mapped above; test items T1 to T104; about 9 995 unit tests in 129 files; 309 plus C9's
cases browser tests listed.)* *(Added 2026-12-23, Q5.72 (a), *K* K53: 92 rules, each mapped
above (TR12, TR13, and ER6 new); test items T1 to T110; unit tests about 10 071 + 14 = about
10 085 in 130 files after remediation 3, an estimate; browser unchanged, 313 listed.)*
*(2026-12-23, as built: 10 089 in 130 files at `03f0c2c`, +18.)* *(Added 2026-12-23,
Q5.73 (a), *K* K54: 94 rules, each mapped above (ER7 and RV7 new); test items T1 to T116;
unit tests about 10 089 + 7 = about 10 096 in 130 files after remediation 4, an estimate;
browser unchanged, 313 listed.)* *(2026-12-23, as built: 10 111 in 130 files at `816f684`,
+22.)* Stage 5.2's criteria not carried by a rule (*C*'s list): the
hidden tab is H2; the crossfade heard is H3; the Electron and WebView gesture check is not this
stage's under Q5.32 (a); G28's effect on the frame source is not watched (one request at a time,
RQ1, is what bounds it).

**Who runs the gate.** As in 5.1: each session's sole implementer runs `pnpm typecheck`,
`pnpm lint`, `pnpm format:check`, and `pnpm test` over its own change; one verification session
(*F*'s last) runs the whole gate once over the integrated change, `pnpm test:golden` included
(headless, plus one headed run), each reported with its command and output. No other session
runs `pnpm test:golden`. H2 and H3 follow the gate, run by the user.

### E. Lint and registration (LR; accepted 2026-12-22)

Checked by reading the files at `23b7c91` (2026-12-22): `eslint.config.js` (`entryPoints`,
`allowedImports`, `entryIsolation`, `packageTestImports`, `packageTestEntryPoints`, `apps`, and
the blocks `dependencyRules` builds from them), `tools/lint/package-boundary.test.ts`,
`tools/lint/workspace-configuration.test.ts`, `tools/lint/eslint-config-files.test.ts`,
`vitest.config.ts`, the root `tsconfig.json` and `tsconfig.base.json`, `app-state`'s and the
playground's `package.json` and tsconfigs, and the three Playwright configurations. **Lint and
typecheck were not run** (a documentation-only run); each verdict below is read from the rules,
and the first session that adds a file runs `pnpm lint` and `pnpm typecheck` over it (*D*'s
*Who runs the gate*). Written under the recommended answers of Q5.27 to Q5.29 (all (a)), Q5.31
(b), Q5.50 (a), Q5.51 (a), Q5.55 (a), and Q5.56 (a); a row says what another answer changes.

**What the rules are, as read.** A package's file may import its own entry points, the
specifiers of its `allowedImports` row, and relative paths that stay inside `src/` (a file under
`src/`) or inside the package; its `*.test.*` files may also import `packageTestImports`
(`vitest`) and its `packageTestEntryPoints` row (`app-state`: `@moviemaker/platform/testing`);
no `node:*` specifier is allowed in a package, tests included. `app-state` has one entry point
and no `entryIsolation` row, so a relative import between its folders is not an entry-point
crossing. An app's file may import every entry point of every package (`everyEntryPoint`) plus
its group's third-party list: the playground's `source` group (every TypeScript file no later
group claims) `react`, `react-dom/client`, `mediabunny`; its `unitTest` group (any
`**/*.test.*`, which replaces `source`'s list, so a unit test may not import `react` or
`mediabunny`) `vitest`; its `specs.media` group (`tests/media/**`) `@playwright/test`,
`node:fs`, `node:path`. No rule restricts globals: `eslint.config.js` has no
`no-restricted-globals` or similar, and `app-state` compiles with `tsconfig.base.json`'s
`lib: ["ES2023", "DOM", "DOM.Iterable"]` (only `core` narrows it to `ES2023`), so neither
`pnpm lint` nor `pnpm typecheck` stops a DOM global in `app-state`'s source; T82 alone does (a
fact for *K*: *C*'s PD1 says "enforced by `pnpm lint`", true of its imports only).

**Each new or changed file of *B* and *D*, against those rules.**

| File | Imports *B*/*D* imply | Lint verdict (read, not run) |
|---|---|---|
| `packages/app-state/src/playback/controller.ts` (new) | `@moviemaker/core` (`createCompiler`, types), `@moviemaker/engine` (types `HostMessage`, `WorkerMessage`), `@moviemaker/engine/catalog` (`isKnownPreset`), `@moviemaker/audio` (`createMixPreviewHost`, `createPreviewClock`, `mixFrameAt`, `MIX_SAMPLE_RATE`, types), `../session/session`, `../store/…`, `./render-driver`, `./audio-preview`, `./plan-feed` | passes: every specifier is in `allowedImports['app-state']` or a path inside `src/`; `createPlaybackControllerWith` is an export of the module, not of the root, which no rule inspects (the `index.test.ts` export list, T84, is what keeps it out of the root) |
| `…/playback/render-driver.ts`, `audio-preview.ts`, `plan-feed.ts` (new) | subsets of the above (`audio-preview.ts`: `audio`'s root; `plan-feed.ts`: `core`'s root, `engine/catalog`) | passes, as above |
| `packages/app-state/src/index.ts` (changed) | `./playback/controller` and the other three, re-exports | passes |
| `packages/app-state/src/store/state.ts`, `store/store.ts`, `document/controller.ts` (changed: Q5.45 (a)'s `'playback'` kind, Q5.51 (a)'s `opened`) | no new specifier | passes |
| `…/playback/*.test.ts` (four new), `index.test.ts`, `store/store.test.ts`, `document/controller.test.ts` (changed) | `vitest`, `../index`, the modules beside them, `../store/store`, `../session/session`; `@moviemaker/platform/testing` (`createFakePlatform`) where a real session is built; `@moviemaker/core`, `@moviemaker/audio` types (`PreviewClockContext`, `MixPreviewStats`) | passes: `vitest` and `platform/testing` are the `app-state` test rows; **no `node:*`** may be imported (none is planned: the fakes need no file, timer, or path API) |
| `apps/playground/src/sync-play.ts`, `sync-check.ts`, `mix-preview-check.ts`, `app.tsx`, `engine-view.tsx`, `app-session.ts`, the renamed `play.ts` and `decode-benchmark-play.ts` (changed; the stepper's new name is *F*'s), the wiring module *F* names (new) | `@moviemaker/app-state` and the other entry points, `react`, relative paths, `./mix.worklet.ts?worker&url` (already in `mix-preview-check.ts`; typed by `worker-url.d.ts`) | passes: the `source` group; a removed module (`sync-check.ts`, if *F* removes it) is named by no lint table, Vitest project, or Playwright configuration |
| `apps/playground/src/sync-play.test.ts`, `play.test.ts` renamed, the wiring test (T89, new) | `vitest`, `@moviemaker/app-state`, `@moviemaker/audio` types, relative paths | passes: the `unitTest` group; it may **not** import `react` or `react-dom/client`, so the T89 module must be testable without importing them (a constraint on *F*'s module, not a lint change) |
| `apps/playground/tests/media/playback-controller.spec.ts` (new), `preview-clock.spec.ts` (changed) | `@playwright/test`, the folder's own helpers by relative path, at most `node:fs` and `node:path` | passes: the `specs.media` group; any other `node:*` (e.g. `node:url`) is refused and is a question, not an edit |

**Registration files, under the recommended answers.**

| File | Change | What | Approved by |
|---|---|---|---|
| `eslint.config.js` | none | `entryPoints['app-state']` stays `['@moviemaker/app-state']`; `allowedImports['app-state']` already lists `core`, `engine`, `engine/catalog`, `audio`, `media`, the `platform` root, every specifier *B* needs (`media` and `platform` unused by the controller, PD1); `packageTestEntryPoints['app-state']` stays `['@moviemaker/platform/testing']`; no `entryIsolation` row for `app-state` (one entry point; the seam is kept out of the root by T84, not by a row); `apps.playground` unchanged (`source`, `unitTest`, `specs.media`) | Q5.29 (a) |
| `tools/lint/package-boundary.test.ts` | none | its `allowed` table (`'app-state': ['core', 'engine', 'engine/catalog', 'audio', 'media', 'platform']`) and `testOnly` list still match; its `packages/app-state/src/x.ts` and `nested/x.ts` cases cover `src/playback/`; no case added or removed | Q5.29 (a) |
| `tools/lint/workspace-configuration.test.ts` | none | `app-state`'s `exports` stays `{ ".": "./src/index.ts" }`, equal to its `entryPoints` row; its declared dependencies stay the five its row allows; the playground already declares `@moviemaker/app-state` (5.1's LR2, done in C9); no tsconfig is added, so the test listing every tsconfig is unchanged | Q5.29 (a) |
| `tools/lint/eslint-config-files.test.ts` | none | no `eslint.config.*` and no generated folder added | — |
| `vitest.config.ts` | none | the `app-state` and `playground` Node projects include `src/**/*.test.{ts,tsx}`, which takes `src/playback/*.test.ts` and the wiring test | Q5.29 (a) |
| root `tsconfig.json`, `tsconfig.base.json` | none | both projects of `app-state` and the playground's three are referenced; the base `lib` has `DOM`, so `AudioContext`, `Worker`, `requestAnimationFrame`, and `performance` type-check in `app-state` | Q5.29 (a) |
| `packages/app-state/package.json` | none | `dependencies` already declare `audio`, `core`, `engine` (and `media`, `platform`); `exports` unchanged (B1, Q5.6 (d)) | Q5.28 (a), Q5.29 (a) |
| `packages/app-state/tsconfig.json`, `tsconfig.test.json` | none | references `../audio`, `../core`, `../engine` already; the test config's `types: ["node"]` with the base's DOM serves the Node tests (as 5.1's `session.test.ts`) | Q5.29 (a) |
| `apps/playground/package.json`, `tsconfig.json`, `tsconfig.test.json`, `tsconfig.node.json` | none | `@moviemaker/app-state` declared and referenced since 5.1's C9 (`d468345`); `tsconfig.test.json` includes `tests/**/*.ts`, so the new spec type-checks | Q5.29 (a) |
| `pnpm-lock.yaml`, `pnpm-workspace.yaml` | none | no dependency added; `allowBuilds` stays empty | Q5.28 (a) |
| `apps/playground/playwright.config.ts` | none | the `media` project (`testDir: './tests/media'`, `testIgnore` only `generate.spec.ts` and `decode-benchmark.spec.ts`) picks up `playback-controller.spec.ts`; the fixtures and benchmark configurations select by `testMatch`, so they do not | Q5.29 (a) |
| `apps/playground/playwright.fixtures.config.ts`, `playwright.benchmark.config.ts`, `vite.config.ts`, CI | none | the worklet and feeding worker are already bundled (`?worker&url`, `new URL(…, import.meta.url)`); COOP and COEP unchanged; the benchmark keeps the renamed stepper (Q5.48 (a)), an import path change inside `src/` only | Q5.48 (a), Q5.29 (a) |
| `packages/audio/**`, `engine/**`, `media/**`, `platform/**`, `core/**`, `ui-kit/**` | none | PD2. *(Amended 2026-12-22, run 11b, K8: under **Q5.57 (a)** the one exception is C9's three files in `packages/media/src/fixtures/`: the generated `video-h264-aac-660hz.fixture.ts` and `index.ts`, and `fixtures.test.ts`'s `EXPECTED_NAMES`; test material, no source file of `media` and no registration row; if Q5.57 (b) or (c), no exception.)* | Q5.28 (a), Q5.29 (a), Q5.57 (a) |

**Rules.**

- **LR1 No registration change.** Under Q5.28 (a) and Q5.29 (a) the stage changes no row of the
  table above. A session that finds it needs one (a refused specifier, a missing reference, a
  new `node:*` in a spec) stops and reports the file, the row, and the refusal; it does not
  edit a lint table, a manifest, a tsconfig, or the lockfile (AGENTS.md *What to ask before
  doing*; PD2).
- **LR2 Imports within the rows.** Each new file imports only what its row of the first table
  lists; in particular `@moviemaker/engine`'s root is imported **type-only** (`HostMessage`,
  `WorkerMessage`): its one value export, `startEngineWorker`, belongs to the worker, and the
  controller never needs it. The first session that adds a file runs `pnpm lint` and
  `pnpm typecheck` on it and reports both.
- **LR3 Test imports.** `app-state`'s tests import `vitest`, `@moviemaker/platform/testing`,
  workspace roots, and relative paths, never `node:*`; the playground's unit tests import
  `vitest` and workspace roots, never `react` or `react-dom/client`, so the module T89 tests
  imports neither (*F* places the React parts elsewhere).
- **LR4 The seam stays internal.** `createPlaybackControllerWith` and the three modules'
  factories are exported from their modules and not from `index.ts`; no lint rule sees this,
  T84 does. An `entryIsolation` row or a second entry point for them is not added (a lint and
  `exports` change, Q5.6 (d)).
- **LR5 DOM globals.** PD1's "no DOM global" is enforced by T82 and by review only (see *What
  the rules are*); no `no-restricted-globals` row is added (a lint change, LR1).
- **LR6 The lint tests' counts.** `tools/lint/`'s three files gain and lose no case; the
  `lint-rules` project's count is unchanged by this stage.
- **LR7 Counts in the documents.** The unit and browser counts (*D*: about 9 960 in 129 files;
  309 browser tests, 90 + 22 + 197) and the `media` project's spec list in AGENTS.md *Definition
  of done* step 4 (adding `playback-controller.spec.ts`) are documentation, updated by the
  Planner from the gate's report, not registration (*G*, *K*). *(Amended 2026-12-22, run 11b:
  *D* now estimates about 9 995 in 129 files, and 309 plus C9's cases (at least 2), so at
  least 311 browser tests, 90 + 22 + at least 199.)*

**Typecheck and lint risks** (for the sessions; none needs a row change):

- **R1** `app-state`'s source imports `audio`'s root and `engine/catalog` **as values** for the
  first time (5.1's source imports `audio`'s types only, and `engine` not at all). Both are
  declared and referenced, and both roots are already evaluated in Node by their own
  `index.test.ts`, so the Node tests can load them.
- **R2** *B2*'s `createContext(): AudioContext` and `PlaybackFeeder = Pick<Worker, …>` are DOM
  types in `app-state`'s public declarations: every consumer (the apps, `ui-kit`) has the DOM
  library; `core` does not import `app-state`. The Node fakes satisfy them with casts
  (`as unknown as AudioContext`) or narrowed objects; typescript-eslint's `recommended` set,
  the one configured, does not refuse a double cast.
- **R3** *B2*'s `PlaybackScheduler.setTimeout` answers `unknown`, so both the DOM's `number` and
  Node's `Timeout` fit under `tsconfig.test.json`'s `types: ["node"]`.
- **R4** *B2* gives the scheduler defaults from the page (`performance.now`,
  `requestAnimationFrame`), which read DOM globals inside `app-state`, against PD1 and T82's
  "reads none": type-check and lint accept either reading, so the conflict is *K*'s (the
  defaults in the app, or PD1 amended to "only when no scheduler is passed").
  *(Closed 2026-12-22, run 11b, K7: *B2*'s `scheduler` is required and has no default, so
  `app-state` reads no DOM global and PD1 holds with no exception; T82 checks it.)*
- **R5** A playground module that imports `./mix.worklet.ts?worker&url` is not known to load
  in Vitest's Node project (no playground unit test imports one today; not checked), so the T89
  module takes the worklet URL as a parameter rather than importing it (*F*).

**Under other answers.** *If Q5.27 (b)*: the files move to `apps/playground/src/`, the
`source` and `unitTest` groups take them, `app-state` gains no file, and still no row changes.
*If Q5.27 (c)*: a new package needs an `entryPoints`, `allowedImports`, and
`packageTestEntryPoints` row, the `packages` list of `vitest.config.ts`, two references in the
root `tsconfig.json`, its own `package.json`, `tsconfig.json`, and `tsconfig.test.json`, the
playground's dependency and reference, a lockfile importer, the `allowed` and `testOnly`
tables and package lists of `package-boundary.test.ts` (which fail until then, with
`workspace-configuration.test.ts`), and architecture §4: all the user's (Q5.29 (b)). *If
Q5.28 (b)* (a third-party package): its name in `allowedImports['app-state']`, the manifest,
the lockfile, the ADR-0006 licence check, and `allowBuilds` if it has a build script. *If
Q5.31 (a)* or *Q5.50 (b)*, *Q5.51 (b)*, *Q5.55 (b)*, *Q5.56 (b)*: no row changes. No new
question comes from this part.

### F. Sessions (accepted 2026-12-22)

Written under the recommended answers, as *B* to *E* are, from their file lists and counts and
from stage 5.1's sessions and its lessons (§7: small steps, one session per Coder run, sessions
one after another, a finisher after an empty end). One question is new from writing this part,
**Q5.57** (the second video fixture that H3 needs; §5), open. **No session starts before the
user accepts the plan** (*B* as written or amended, and the answers to Q5.27 to Q5.63, as
amended 2026-12-22, run 11b; was Q5.57); each
row also names the questions whose answers it needs.

As in stage 5.1: one local commit per session (`Phase 5 stage 5.2 Cn: …`), never pushed by a
session (the user pushes on request only, as an explicit step); no rule tags in code comments;
every command from `/c/git/easy-movie-maker` in Git Bash, `git --no-pager` always. **Each
session's checks** are `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and the unit tests
of its own project (`pnpm exec vitest run --project app-state` or `--project playground`, or
`--project media` for C9), each reported with what it printed; `pnpm test` whole is run by the
session that changes a count another project asserts (none is planned) and by C14. A session
whose row names a spec may run that spec alone (`pnpm --filter @moviemaker/playground exec
playwright test --project media <spec>`) as a **smoke run, not the gate**; `pnpm test:golden`
runs only in **C14**. `tsc -b` can report up to date after a type-only change: a session that
changed only types runs `pnpm exec tsc -b --force` (§7, *Traps*). `pnpm format` before the
commit (CRLF from the edit tools).

**Commit-pending protocol.** Each session keeps its notes in `C:/tmp/c52-cN-notes.md` (Git Bash
`/c/tmp/c52-cN-notes.md`), written as it goes: the files changed so far, the tests added and
their count, the checks run with what they printed, and a last line `Committed: <hash>` or
`Not committed: <what is missing>`. A run that ends without a report is followed by the Scout's
check (`git status`, `git log`, the row's files, the notes) and a **finisher** run that completes
the row from the notes, never by starting it again. Commits are counted with `git rev-list
--count`, never by hand. A session that finds it needs a file outside its row, a registration
change (*E*, LR1), or a rule that cannot hold as written stops, commits what holds, and reports
the file and the reason.

**Order (proposed 2026-12-22).** Run one after another, never two Coder runs at once (§7:
parallel agents share a terminal and `node_modules`); only docs-only Planner work may run
beside a Coder run that starts no browser.

- **The `app-state` chain**, in this order: **C1 first** (the changes to 5.1's accepted *B1*,
  which every later session compiles against), then C2, C3, C4, C5, C6, C7. C2 and C3 need no
  file of C1's, but run after it so that each session starts from a tree whose checks pass.
- **The playground chain**: C8 (the stepper's rename) and C9 (the fixture) depend on no
  `app-state` session and may run at any point before C10, one at a time; then C10 (after C7),
  C11, C12, C13.
- **Then** C14 (the gate), R (the Reviewer), H2 and H3 (the user), and P (the Planner).
- **Free to start once the plan is accepted:** C1 (Q5.45, Q5.51), C8 (Q5.48), and C9 (Q5.49,
  Q5.57). Every other session waits for the session before it in its chain.

```mermaid
flowchart LR
  C1[C1 5.1 types] --> C2[C2 render driver] --> C3[C3 plan feed] --> C4[C4 audio start] --> C5[C5 audio recovery] --> C6[C6 controller commands] --> C7[C7 controller port, dispose, walk]
  C8[C8 stepper renamed] --> C10
  C9[C9 second video fixture] --> C11
  C7 --> C10[C10 playground wiring] --> C11[C11 playback hook] --> C12[C12 preview-clock spec, sync check removed] --> C13[C13 playback-controller spec]
  C13 --> C14[C14 gate] --> R[R review] --> H[H2, H3 by the user] --> P[P Planner's record]
```

The arrows inside the `app-state` chain are the run order; the real dependencies are fewer:
C4 needs C1's `'playback'` kind; C6 needs C1's `opened` and the modules of C2 to C5; C7 needs C6;
C10 needs C7's root exports and C8's renamed stepper (both in `app.tsx`); C11 needs C10's
controller and C9's fixture (the crossfade project); C12 needs C11's hook; C13 needs C11 and
C12 (`sync-check.ts` gone).

**The sessions.** *Rules* are the rules of *C* the session implements (each rule has exactly
one owner, below); *Tests* are *D*'s items it writes (each in exactly one session). The counts
are *D*'s estimates. *Needs* lists the earlier session and the questions whose answers the row
is written under; every row also needs *B* accepted and Q5.27 to Q5.30 answered. *(Amended
2026-12-22, run 11b: run 11a's six rules and T100 to T104 placed, C4 to C7 and C11 to C14
amended, and the tables below recounted from *C*'s 89 tags and *D*'s T1 to T104. The new
rules wait for their questions: ER5 for Q5.55 (a) (C4, C7), AU6 for Q5.61 (b) (C5), TR11 for
Q5.59 (a), CL6 for Q5.62 (b), CL7 for Q5.63 (a) (C6), RQ11 for Q5.60 (b) (C7); under another
answer the rule and its T item drop, as *C* and *D* say.)*

| Session | Goal | Files (create or change) | Rules; tests | Checks | Needs |
|---|---|---|---|---|---|
| C1 *(Done: `47893da`, 2026-12-22, local; 5 new tests, `pnpm test` 9 788 in 124 files; the counter starts at 1, *B8*'s note; `controller.ts` unchanged)* | **The changes to 5.1's accepted *B1*, first.** *(2026-12-22, proposed with *B8*; beyond 5.1's accepted *B*, applied only once the user accepts them with this *B*.)* `DiagnosticKind` gains `'playback'` (Q5.45 (a)); `OpenDocument` gains `readonly opened: number`, set by the store each time a document is set with a project (New, Open, a restore), counting up per store, so per session, and kept by every edit, gesture, undo, redo, and Save (Q5.51 (a)) | `packages/app-state/src/store/state.ts` (both types), `store/store.ts` (the counter in `setDocument`; every `OpenDocument` it builds carries it), `store/store.test.ts` (T85), `document/controller.test.ts` (T86); *(2026-12-22, as built: also `src/index.test.ts`, the `DiagnosticKind` union assertion, and `store/selectors.test.ts`, one `OpenDocument` literal, both forced by the type change, no assertion loosened)*; `document/controller.ts` only if a refused or cancelled New or Open would otherwise move the counter (read at `23b7c91`: the controller calls `store.setDocument` only on success, so it is expected unchanged; the session reports which) | none of *C*'s (the two changes are *B8*'s); T85, T86 (about 5 tests) | the four; `--project app-state`; `pnpm exec tsc -b --force` (a type change); `index.ts` and `index.test.ts` unchanged (no new name) *(as built: `index.ts` unchanged; `index.test.ts`'s union assertion gained `'playback'`)* | *B8* accepted; Q5.45 (a), Q5.51 (a) |
| C2 *(Done: `bfe8036`, 2026-12-22, local; `render-driver.ts` and `render-driver.test.ts` only, 43 tests (T1 to T12: 27 copied from `sync-play.test.ts`, assertions unchanged, checked by `C:/tmp/c52-c2-diff.mjs`; 16 new against the plan's 11); exports in the module `createRenderDriver` (`createSyncDriver`'s port, with `request(t)`, `planPosted()`, `abandon()`), `createRenderSender` (IDs from `nextRequestId()`, answers with other IDs ignored), `PLAYBACK_LATE_AFTER_US`, `PlaybackCounters` (with `replaced`), `playbackStartTime`, not from the root (C6); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 831 in 125 files (+43), no timeouts. The session's own choices, none changing *B*: (1) an internal `RenderObserver` (optional `clockRead`, `frameAnswered`) keeps T6's copied flash assertion, the flash log staying in the playground; (2) a second playground flash-log case reads `driver.flashes()`, for C12 (T87's note); (3) `restart(clock)` drops the unused `from`; (4) two clock reads per posted frame, T12 asserting the one at `now + lead` (T12's note); (5) lateness judged for every posted frame, holding included, wider than RQ7's wording (RQ7's note, for the user); (6) T3's "nothing reported" half goes with T21 (T3's note); (7) ER5's engine-port throw left to C7, which calls `abandon()` (ER5's note); (8) RQ11's retry reads the answer message in the controller (RQ11's note))* | The render path alone (*B7*): one render in flight, the single pending request replaced by a later one, the lead, late frames, the floor of a run, the counters; `PlaybackCounters` and `PLAYBACK_LATE_AFTER_US` defined here. Ported from the playground's `createSyncDriver` (`sync-play.ts` at `23b7c91`), its 27 tests copied with their assertions unchanged (the playground's copies leave in C12) | new `packages/app-state/src/playback/render-driver.ts`, `render-driver.test.ts` | RQ1 to RQ10; T1 to T12 (about 38 tests: 27 copied, 11 new; *about 39 since run 11b*, T9's third case) | the four; `--project app-state`; the copied tests' titles and assertions diffed against `sync-play.test.ts` and the diff reported (none weakened) | C1 (order only); Q5.35 (a), Q5.39 (d), Q5.40 (a), Q5.50 (a) |
| C3 *(Done: `622ccdf`, 2026-12-22, local; `plan-feed.ts` and `plan-feed.test.ts` only, 24 tests (T13 to T21 account for 17: T13 1, T14 3, T15 1, T16 2, T17 2, T18 2, T19 4, T20 1, T21 1; 7 more: a new plan while `starting` or `playing` sent but not drawn (ED1), T19's render in flight from the old plan, the first plan of an opened document, `flush()` cancelling the pending frame, DO1's order, DO2's close); 19 hand mutants, all killed; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 855 in 126 files (+24). Internal additions, not in the root, none changing *B*: `PlanFeedScheduler`, `PlanFeedTarget`, `PlanFeed` (*B5*'s note). The session's readings, for the user to see: `flush()` public and idempotent, called by C6 at each run frame and before a run's first `host.seek` (RV5); a document change noticed at the frame; RV6 read literally (RV6's note; **confirmed by the user 2026-12-23**, Q5.72, *K* K53); TR11's mapping left to C6's `draw` hook (TR11's note); ER2's rethrow (ER2's note))* | The store's revisions to plans (*B5*): one subscription, a store change marked and compiled at the next frame with one compiler (`createCompiler` with `isKnownPreset` from `@moviemaker/engine/catalog`, `'preview'` mode), a plan sent once, the paused redraw, a throwing compile | new `packages/app-state/src/playback/plan-feed.ts`, `plan-feed.test.ts` | RV1 to RV6, ER2; T13 to T21 (about 16; *about 17 since run 11b*, T19's fourth case) | the four; `--project app-state`; the first value import of `engine/catalog` in `app-state`'s source (*E*, R1) reported with lint's and typecheck's output | C2 (order only); Q5.38 (b), Q5.39 (d), Q5.45 (a) |
| C4 *(Done: `24a59ef`, 2026-12-22, local; `audio-preview.ts` and `audio-preview.test.ts` only, 36 tests (T22 to T29, T38, T39 in 25; 11 more: an AU3 seek, the host's creation options, the reopen target, no second creation, the sound off until success, AU5 no host after the retries are spent, two stop-pairing cases, a rejected host creation, three `dispose`-inside-an-await cases; AU1's gesture covered by one of them); 20 hand mutants, 18 killed, 2 survivors equivalent or testable only once C5 replaces hosts (`soundNow`'s `played` check, `playHost`'s `host !== openHost` guard); the Coder's checks exit 0, `pnpm test` 9 891 in 127 files (+36). `PlaybackFeeder`, `PlaybackAudioPorts`, `PlaybackSilence`, `PlaybackSound`, and `PLAYBACK_MAX_PLAY_RETRIES` defined in `audio-preview.ts`, C6 re-exporting them (*B1*'s and *B3*'s notes); internal `createAudioPreview`, `AudioPreview`, `AudioPreviewTarget` (*B6*'s note). The session's readings, for the user to see, provisional where C5 takes over: a host failure other than `unsupported` a lasting `host-failed` (HR1's note); AU5's silence until `dispose` (AU5's note); `sound` `on` only at the first ok `play()` (*B3*'s note); T26's `module-failed` half untested (T26's note); a context closed other than by AU2 or `dispose` has no rule (*K* K46, for C6))* | The audio's start (*B6*, first half): the context's sample rate, the feeder and host made through the internals seam, `setPlan`, the clock chosen (`'audio'` or `'system'`), a run's audio half (`seek`, `play`, `clock.start` with `Number.MAX_SAFE_INTEGER`), G16's retries; `PLAYBACK_MAX_PLAY_RETRIES` here | new `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | CL1, CL4, AU2 to AU5, ER4, ER5; T22 to T29, T38, T39 (about 23; *about 24 since run 11b*, T25's third case). *(Amended 2026-12-22, run 11b, K13: ER5 owned here, its audio half (a throwing `createContext` or `startFeeder` treated as AU4's refused creation) tested by T39; its engine half (a throwing engine port rethrown, the slot freed) is written by C7 with T71, which C7 already owns.)* | the four; `--project app-state`; the first value import of `audio`'s root in `app-state`'s source (*E*, R1) reported | C1 (the `'playback'` kind), C3 (order); Q5.31 (b), Q5.33 (a), Q5.39 (d), Q5.45 (a), Q5.46 (a), Q5.55 (a) |
| C5 *(Done: `bd307fb`, 2026-12-22, local; `audio-preview.ts` and `audio-preview.test.ts` only (a first Coder run wrote the source and 41 tests and ended without a report; a finisher added 4 tests, ran the checks, and committed); 45 new tests, the file 81 (C4's 36 + 45), T30 to T37, T40, and T100 all pinned, `describe` titles tagged with rule IDs as in `plan-feed.test.ts`; FE3, FE4, and DP2 hold by structure and are tested (`registerTarget` and `discardHost`; the poll calls `hostFailed`; `disposed` and `host !== openHost` checks after each await); 46 hand mutants, 42 killed, 4 survivors all equivalent (redundant guards in the poll callback and `hostFailed`; host-failed marked retriable, masked by the lift reapplying it); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 9 936 in 127 files (+45), no timeout. One C4 test changed, assertions unchanged: "makes no host after the retries are spent, whatever the later runs" renamed "makes no host for a run asked for without a new play()'s gesture after the retries are spent (the gesture is AU6's)", its `built.play(S)` now `built.preview.startRun(S)` (AU6: a `play()`'s gesture lifts that silence); the shared fake host now one per creation, its `resume` with a `'hold'` option. Internal to `audio-preview.ts`, not in *B*: `PLAYBACK_MAX_HOST_RECOVERIES` (3), `PLAYBACK_FEED_POLL_MS` (100), a `retriable` flag (AU6), a `hostsMade` counter; a creation answering a failure other than `unsupported` counts as a recovery and is retried on the same context up to the limit; `rethrowLater` and `guard` raise a port's throw on the next task, as `plan-feed.ts` does; a reopen clears the already-reported issues of that fingerprint, and a `stats()` reply asked for before the reopen is dropped; `AudioPreviewOptions` gains `reportFeedIssues`, `setTimeout`, `clearTimeout`. Readings **to confirm at R**: a rejecting `stats()` is ignored and polled again, a rejecting `play()` is not caught (the real host answers a result, ER4's note); the global `setTimeout` used only in `rethrowLater` (PD1's DOM list omits it); recovery counted per preview, so per controller (HR3's note))* | The audio's failures (*B6*, second half): a host `failure` read by the poll or answered by `play()`, its replacement on the same context, the limit, the poll's schedule, each issue once, the reopen targets, a `dispose` inside each audio await; `PLAYBACK_MAX_HOST_RECOVERIES` and `PLAYBACK_FEED_POLL_MS` here | `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | HR1 to HR4, FE1 to FE4, DP2, AU6; T30 to T37, T40, T100 (about 25: 19, and T100's 6; *as built, 45, the file 81*). *(Amended 2026-12-22, run 11b: AU6, the one statement of which silences last, and T100 here, beside HR3's limit, which AU6's hosts count against.)* | the four; `--project app-state` | C4; Q5.43 (a), Q5.44 (a), Q5.45 (a), Q5.61 (b) |
| C6 *(Done: `a8ed06e`, 2026-12-22, local; `controller.ts` (632 lines), `controller.test.ts` (85 tests, `describe` titles tagged with rule IDs, not T numbers: T41 to T66, T78, T79, T102 to T104 map to them by rule), `src/index.ts` (+27 export lines), `src/index.test.ts` (T84: three cases, one existing amended and two new, the root's exact exports and the seam `createPlaybackControllerWith` and the three modules' factories absent); a first run ended mid-draft, two finisher runs completed and committed it; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 023 in 128 files (+87 against 9 936 in 127 at `bd307fb`), no timeout. 76 hand mutants, M01 to M76: survivors M08, M37, M51, M58, M60 equivalent, M55 (EP1) and M57 (DP3) C7's, M76 survived once and was killed on a re-run. Internal, not in *B*: the seam; a clock wrapper reporting `'ended'` at `duration` (TR8's note); wrappers around `createContext` and `createMixPreviewHost` for the context's state (CL6) and the live host; basic `attachEngine`, detach, and `dispose` for the tests' engine port, RQ11, ER5's engine half, and DG3 left to C7 (*B4*'s note). Reading **to confirm at R**: a run's answer takes `state.t` as `from` before the run has a clock (TR1's note). K46 answered by reading, still no rule (*K* K46's note))* | The controller (*B3*, *B4*): `createPlaybackController` and the internal `createPlaybackControllerWith`, the state and its listeners, `play` (the context made and resumed before any await), `pause`, `seek`, the scrub, the end, an empty movie, the clock's states, edits while playing, document changes, `setHidden`; the root's new names (*B1*), the constants re-exported from C2's and C4's and C5's modules. May be committed in two commits (the transport and the clock first, the rest second) under the commit-pending protocol | new `packages/app-state/src/playback/controller.ts`, `controller.test.ts`; `src/index.ts`, `src/index.test.ts` (T84) | TR1 to TR11, CL2, CL3, CL5, CL6, CL7, AU1, SB1 to SB5, ED1 to ED4, DO1, DO2, VS1, VS2, ER1, ER3; T41 to T66, T78, T79, T84, T102 to T104 (about 67; *about 84 since run 11b*: T47's third case, T102's 5, T103's 5, T104's 6). *(Amended 2026-12-22, run 11b: TR11, CL6, CL7, and `readClock()` (*B4*) here.)* | the four; `--project app-state`; T84 shows the seam and the three modules' factories absent from the root (*E*, LR4) | C1 (`opened`), C2 to C5; Q5.32 (a), Q5.34 (a), Q5.36 (a), Q5.37 (a), Q5.39 (d), Q5.40 (a), Q5.41 (a), Q5.42 (a), Q5.47 (a), Q5.51 (a), Q5.52 (a), Q5.53 (a), Q5.54 (a), Q5.59 (a), Q5.62 (b), Q5.63 (a) |
| C7 *(Done: `98fcbd5`, 2026-12-22, local; `controller.ts` (+106/−) and `controller.test.ts` (+1 286) only, no C1 to C6 file changed, nothing beyond *B*; a first run ended mid-way, three finisher runs completed and committed it; `controller.test.ts` 135 tests (C6's 85 + 50): EP1 to EP4, ER5's engine half (5 tests), DG1, DG3, DG4, RQ11 (T101's clearers, six rows), DP1 to DP4, T80's walk (30 seeds × 100 steps), T81 (ED5), T82 (PD1), T83 (FE2, two tests), and three more (`dispose` settles only after the context has closed; `dispose` ends a scrub in progress; a pending RQ11 retry cleared when a document change resets the playhead); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files (+50 against 10 023 at `a8ed06e`), no timeout. Hand mutants (two runs): M83, M87, M89 to M95 but M91, M97, M116, M119, and C6's M55 killed with the rest; equivalent by reading: M91 (a document change already clears before `clearPlan`), M96 (`dispose`'s detach clears), M111 (removing a reopen target is idempotent), M120 (`feed.flush` a no-op once the feed is disposed), M121 and C6's M57 (`status` never `running` once disposed), M124 and M125 (not scrubbing and not running after `dispose`). Internal harness additions in the test file only (a reading log, close counts, failure queues, the real session's job-worker posts))* | The controller, second half: `attachEngine` and its detach, engine diagnostics passed on, `dispose` and the commands after it, a session closed first, an engine port that throws, the seeded walk, the real-session cases (a read-only document, the feed path), no DOM global read | `packages/app-state/src/playback/controller.ts`, `controller.test.ts` | EP1 to EP4, DG1 to DG4, DP1, DP3, DP4, ED5, PD1, RQ11; T67 to T77, T80 to T83, T101 (about 31; *about 40 since run 11b*, T101's 9). *(Amended 2026-12-22, run 11b: RQ11 here, its timeout cleared by a detach (EP4) and `dispose`; ER5's engine half, owned by C4, written here with T71.)* | the four; `--project app-state`; T82 written with the required scheduler passed (*B2*, K7: no page default exists, so PD1 holds with no exception), the reading reported | C6; Q5.45 (a), Q5.50 (a), Q5.55 (a), Q5.60 (b) |
| C8 *(Done: `bb3cc5a`, 2026-12-22, local, after `98fcbd5`; `play.ts` → `frame-stepper.ts` and `play.test.ts` → `frame-stepper.test.ts` by `git mv` (Git shows the 20-line source as an add and a delete, below its rename similarity), `app.tsx` and `decode-benchmark-play.ts` imports and names only; exports `FRAME_STEP_US`, `nextStepTime`, `startStepAt`; behaviour and the `Play` and `Pause` labels unchanged; PG5 and T88 covered, the 5 tests unchanged but for renamed identifiers and two `describe` titles; no reference to `play.ts`, `PLAY_STEP_US`, `nextPlayTime`, or `startPlayAt` remains (grep); `playback.spec.ts` finds the button by `^(Play\|Pause)$` and imports nothing from `play.ts`, so it is unedited; the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files (unchanged); no browser run, the smoke run of `playback.spec.ts` not made (the spec unchanged); the benchmark only type-checked; no deviation)* | The stepper renamed so it is not taken for playback (Q5.48 (a), PG5): `play.ts` becomes `frame-stepper.ts` (`git mv`), its exports `FRAME_STEP_US`, `nextStepTime`, `startStepAt` (from `PLAY_STEP_US`, `nextPlayTime`, `startPlayAt`), its behaviour and its button unchanged: the button keeps the labels `Play` and `Pause` that `playback.spec.ts`'s selector `^(Play\|Pause)$` finds | `apps/playground/src/play.ts` → `frame-stepper.ts`, `play.test.ts` → `frame-stepper.test.ts` (T88, its 5 tests unchanged but for the names), `app.tsx`, `decode-benchmark-play.ts` (imports only) | PG5; T88 (0 net) | the four; `--project playground`; `playback.spec.ts` alone as a smoke run (7); the benchmark is not run (about 25 minutes, not the gate), only type-checked | none; Q5.48 (a) |
| C9 *(Done: `38938cb`, 2026-12-22, local, after `bb3cc5a`; new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, 79 381 bytes after Prettier, generated in Chrome 159 on Windows with `MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media` (1 passed); the 17 modules 590 241 bytes (from 510 860); `generate.ts`'s audio spec gains an optional tone frequency, default 440 Hz, so existing fixtures are unchanged by code and no existing module was regenerated (`git status` showed none changed); `index.ts` generated; `fixtures.test.ts` `EXPECTED_NAMES` 16 → 17 (unit count unchanged); `media.spec.ts` `EXPECTED_FIXTURE_COUNT` 17, cases 25 → 26; `jobs.spec.ts` 17, cases 52 → 53, and also `executed.probe` 16 → 17 in "the groups ran every case", not named in this row but forced by the probe loop over every fixture; browser +2, 294 listed, 311 with C13's spec (*D*'s note); the Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0, `pnpm test` 10 073 in 128 files, `media.spec.ts` and `jobs.spec.ts` alone under `--project=media` 78 passed, 1 skipped (the phone case), no navigation abort; tones not measured. **Deviation, for the user: the new fixture's picture is identical to `video-h264-aac`'s** (the same ring colour per frame, the same four quadrants); only the sound differs, so H3's crossfade differs in sound only, while Q5.49 (a) and *D*'s H3 speak of a distinct second video; a different picture needs a generator change beyond this row: **Q5.64**, accepted 2026-12-23 ((a): H3 is a listening check; no generator change))* | **The second video fixture** for H3 (Q5.49 (a), Q5.57 (a)): the generator's audio spec gains an optional tone frequency, its default the current 440 Hz × (channel + 1), so no existing module changes; a new video spec `video-h264-aac-660hz` (as `video-h264-aac`: 60 frames at 30000/1001, AAC 48 kHz stereo 1.9 s, with tones of 660 and 1 320 Hz); the module generated by the Coder on Windows in Google Chrome (Chrome's H.264 and AAC encoders; never in CI) with `MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media`, as Phase 4 stage 4.3's C7 made the tone; the specs that list every fixture count 17 | `apps/playground/src/media-fixtures/generate.ts`; new `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts` (generated); `packages/media/src/fixtures/index.ts` (generated); `apps/playground/tests/media/media.spec.ts` (its `EXPECTED` entry and `EXPECTED_FIXTURE_COUNT` 17, the "16 expected modules" title), `jobs.spec.ts` (its `EXPECTED` entry and `EXPECTED_FIXTURE_COUNT` 17); `packages/media/src/fixtures/fixtures.test.ts` (its `EXPECTED_NAMES` gains the new name; *(2026-12-22, run 13: it lists every fixture, so C9 changes it, *K*'s K10 and its *Settled by reading*)*); `tests/media/generate.spec.ts` only if it lists names (read by the session, reported) | none of *C*'s (H3's material); no T (the per-fixture loops of `media.spec.ts` and `jobs.spec.ts` add at least 2 browser tests, counted with `playwright test --list`) | the four; `--project media` and `--project playground`; `git --no-pager diff --stat` lists only the row's files and every existing module unchanged; the module's size recorded (at most 1 MB; the 16 modules are 510 860 bytes, the budget 5 MB, Phase 3 Q3.3 and Q3.4); `media.spec.ts` and `jobs.spec.ts` alone as smoke runs | none; Q5.49 (a), Q5.57 (a); not while another session has uncommitted playground changes (the generator builds the playground) |
| C10 *(Done: `696da35`, 2026-12-22, local, after `38938cb`; new `apps/playground/src/playback-controller.ts` and `playback-controller.test.ts` (T89, 8 tests against about 5); changed `app-session.ts` (`startBrowserPlayback`, memoised, one per page; its `close()` disposes the controller, then closes the session), `app.tsx` (`Play movie` / `Pause movie`; a `Movie: ...` status line, not `role=status`; a `movieView` state; *Play in sync*'s click pauses the controller and sets `movieView` false, and `Play movie` is disabled while the sync driver runs, so the old driver and the controller never both attach to the engine), `engine-view.tsx` (props `controller`, `controlled`, `hidden`; the port in state; an attach effect; `renderAt` rejects while attached), `mix-preview-check.ts` (exports `MIX_WORKLET_URL` and `startMixFeedWorker`); `app-session.test.ts` unchanged (no teardown case needed it). PG1, PG3, PG4 and the audio ports' sample rate pinned by T89 (the eighth test: the view is told of a post before the worker gets it); PG2 is the click handler, observed only in the browser (D6, T90); PG7: the tone and crossfade checks keep their own host. Not in *B*, internal to the playground: `EngineWorkerLike`, `resolveAssetUnder`, `pageScheduler`, `followVisibility`, `createPlaygroundPlayback` (in `playback-controller.ts`), `startBrowserPlayback`, `EngineView`'s three props, `movieView`. 13 hand mutants, M1 to M13, all killed. A first run ended without a report; a finisher fixed a typecheck failure of the test's fake worker with the narrower `EngineWorkerLike` type and added the eighth test. The Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` clean, `pnpm test` 10 081 in 129 files (+8, one file, against 10 073 in 128 at `38938cb`); **no browser run**: the row's smoke runs (`engine-worker.spec.ts`, `golden.spec.ts`, `mix-preview.spec.ts`) not made. **To confirm in a browser** (C13 or C14, else R): *Play in sync*'s click sets `movieView` false and the effect's cleanup must clear the attachment before the driver's first `renderAt`, else `renderAt` rejects; `EngineView` re-attaches after a canvas resize and posts the plan and a render again)* | **The playground's wiring** (*B10*): one controller made after `startAppSession` and disposed before `session.close()`; the audio ports from the worklet URL and a feeding-worker factory that `mix-preview-check.ts` already builds, passed in; the engine port over the `EngineView`'s worker with the view's own request counter, the view posting no `plan` or `render` of its own while the controller is attached and a fixture view detaching it first; the canvas hidden without a document (Q5.53 (a)); `visibilitychange` calling `setHidden(document.hidden)`; a **`Play movie`** control (`Pause movie` while starting or playing) that calls `play()` synchronously in its click handler | new `apps/playground/src/playback-controller.ts` (no `react` import, the worklet URL and the `document` it listens to taken as parameters, *E*'s R5 and LR3), `playback-controller.test.ts` (T89); `app-session.ts` (the controller beside the session, the teardown order), `engine-view.tsx`, `app.tsx`, `mix-preview-check.ts` (the worklet URL and the feeder factory exported for the ports; its tone and crossfade checks keep their own host, PG7); `app-session.test.ts` only if its teardown cases need the controller's `dispose` (reported) | PG1 to PG4, PG7; T89 (about 5) | the four; `--project playground`; `engine-worker.spec.ts` and `golden.spec.ts` (`--project chromium`) and `mix-preview.spec.ts` (`--project media`) alone as smoke runs, one at a time | C7, C8; Q5.42 (a), Q5.48 (a), Q5.50 (a), Q5.53 (a) |
| C11 *(Done: `654f71e`, 2026-12-22, local, after `696da35`; new `apps/playground/src/playback-hook.ts`, `playback-projects.ts`, `playback-projects.test.ts` (13 tests: the four projects, the three edits and their refusals); changed `app.tsx`. The hook as built: `arm(name, { locations?, audio?: false, tone? })` answers `{ duration, fingerprints, flashes }`; `started()` and `play()` answer `{ ok: true, from, duration, mode, transport \| null, contextState \| null, sampleRate \| null, sound }` or `{ ok: false, failure }`; `pause()`, `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit('volume' \| 'shorten' \| 'transition')`, `setHidden(h)`, `state()`, `read()` (the controller's `readClock()`), `counters()`, `stats()` (`{ state, counters, leadMs, clock, host: { stats, anchors } \| null }`), `flashes()`, `setRenderDelay(ms)`, `suspendContext()`, `failFeeder()`, `close()`. Each `arm` disposes the previous controller, closes any open document, makes a new controller (without `audio` ports under `audio: false`), and opens the project with `newDocument(project, { discard: true })` (Q5.56 (a)). Projects: sync (20 white 100 ms and 20 black 900 ms photo clips, a 100 ms beep of the 20 s tone under each white; 20 flashes), silent, tone (a 20 s picture with the 20 s tone, 1 s fades), crossfade (`video-h264-aac` then `video-h264-aac-660hz`, 1 s crossfade). Not in *B*, internal to the playground: `play()` and `counters()` on the hook (*B10*'s note); `recordAudioParts` (the last context and feeding worker, for `suspendContext` and `failFeeder`); `noteMoviePlay` (hands *Play movie*'s `play()` promise to `started()`); `viewOf` and `hookedController` (`app.tsx` attaches and follows the hook's controller); a page-wide `AudioWorkletNode` subclass the hook installs, recording the processor's `'anchor'` messages (the controller keeps its host private), so `stats().host.anchors` lists every anchor since the last `arm`, with its epoch; a `requestAnimationFrame` recorder feeding the flash log. **Deviations for the user:** (1) no `core` command sets a volume, so `edit('volume')` toggles the first music clip's (else the first video clip's) volume between 1 and 0.5 through `store.execute` with a hand-built result named `'trim-music-clip'`: **Q5.65**, accepted 2026-12-23 ((a), for the test hook only; **to do**, assigned to C13 on 2026-12-23 (Q5.67 (a) puts `playback-hook.ts` in its files): a dated note in the hook's doc comment saying so); (2) the old `arm`'s `transport` option is dropped (the controller picks it; the specs pick it by the page's isolation), and `stats().driver` is now `counters` (no `ticks`); (3) the specs cannot wrap `EngineView.renderAt` any more (it rejects while attached): they read posts from `renderLog` or the worker's messages; (4) the tone project's picture is a `fixture:black` photo, so the session's background probe of `fixture:*` locations may add `asset-probe-failed` diagnostics. 7 hand mutants of the builders, all killed; the hook has no Node test (C12's and C13's Chrome specs exercise it). The Coder's checks `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` clean, `pnpm test` 10 094 in 130 files (+13, one file, against 10 081 in 129 at `696da35`); **no browser run**, the smoke run of `preview-clock.spec.ts` not made.)* | **The hook** `moviemakerPlayground.playback` (*B10*; the names fixed here): `arm(name, options?)` with `name` one of `'sync'`, `'silent'`, `'tone'`, `'crossfade'` builds the project with `core`'s commands over the stored fixture media (the crossfade between `video-h264-aac` and C9's `video-h264-aac-660hz`) and opens it with `session.documents.newDocument(project, { discard: true })`; `options.audio: false` disposes the controller and makes one without `audio` ports until the next `arm` (Q5.56 (a)); `started()` (the pending `play()`'s answer), `pause()`, `seek(t)`, `beginScrub()`, `scrubTo(t)`, `endScrub()`, `edit(kind)` with `kind` one of `'volume'`, `'shorten'`, `'transition'`, `setHidden(hidden)`, `state()`, `read()` (calls the controller's `readClock()`, CL7, Q5.63 (a); *added 2026-12-22, run 11b*), `stats()`, `flashes()`, `setRenderDelay(ms)`, `suspendContext()`, `failFeeder()`, `close()`. Beside the old `syncPlay` hook, which C12 removes | new `apps/playground/src/playback-hook.ts`, `playback-projects.ts` (the four projects, no `react` import); `app.tsx` (installs the hook) | none of *C*'s (the hook carries PG6, C12's); no T (a unit test of the projects, if added, is reported with its count) | the four; `--project playground`; `preview-clock.spec.ts` alone as a smoke run (17, still over the old hook) | C10, C9; Q5.48 (a), Q5.49 (a), Q5.56 (a), Q5.63 (a) |
| C12 *(Done: `9b6ec09`, 2026-12-22, local, after `654f71e`. 2026-12-22: stopped on a conflict, the Phase 4 fallback case against CL6; **the user chose option (a)**, *K* K47: Q5.62 (b) kept, the case's setup changed so that the context is suspended before the run reaches `playing`, every assertion unchanged (D6's note); resumed under it. As built: changed `app.tsx` (*Play in sync*, its state, and its `Sync:` line gone), `mix-preview-check.ts` (the sync plans, `armMixPreview`, `mixPreviewStarted`, the `play` and `session` arm fields gone; `closeMixPreview` no longer exported), `playback-hook.ts` (a local `median` copy, since `median` left with `sync-play.ts`'s driver), `sync-play.ts` (the flash log and the render delay only), `sync-play.test.ts` (21 tests: 9 flash-log, the two that read `driver.flashes()` rewritten over `createPlaybackController` with a fake scheduler and port, assertions unchanged, and 12 render-delay; the 27 driver tests live in `render-driver.test.ts` since C2; T87's note), `tests/media/preview-clock.spec.ts` (ported onto the hook, still 17 tests); removed `sync-check.ts`. **Departure 1** (the user's (a), K47): the fallback case arms `'tone'`, records the page's `AudioContext` (a spec-side subclass), holds the page's animation frames (`holdFrames`) so the controller has not read the clock `running` before the suspend (CL6 then does not apply; the clock's own hold and fall do, CL3, CL4), clicks *Play movie*, waits for `running`, and suspends at once; the frames are released when the fall is seen; the resume loop calls `context.resume()` on the recorded context raced against 1 s, since `play()` is a no-op while playing (D6's note); two guards added (`suspend.status` is `'starting'`; `started()` answers `ok: true` after the resume); every assertion byte-identical; passes on both transports. **Departure 2, accepted 2026-12-23** (*K* K48, Q5.66 (a)): in the pattern and silent cases `expectIncreasing` and `answeredPosts` read `runPosts(watched)`, the posts since the click, instead of `watched.posts`, because the controller draws two pictures at `t` = 0 for the open document before the click and counts them in `counters().posted`; the posted-equals-counters assertion still reads the whole watch. C10's two browser readings: *Play in sync* detaching the controller is **closed** (*Play in sync* no longer exists); the re-attach after a canvas resize **stays open** for C13 or C14, else R. The Coder's checks: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` clean; `pnpm test` 10 067 in 130 files (−27 against 10 094 at `654f71e`, as planned); Playwright `--project=media`, headless: `preview-clock.spec.ts` alone failed 5 before departure 2 (pattern and silent-audio on both transports, and the final counters test), then 17 passed (2.8 min); the three files `preview-clock.spec.ts`, `mix-preview.spec.ts`, `playback.spec.ts` 35 passed (2.9 min), one run; `--project playground` not run as such (`pnpm test` covers it). Search of `apps/`, `packages/`, `tools/`, and `eslint.config.js` for `syncPlay`, `sync-check`, `syncPlan`, `Play in sync`, `armMixPreview`, `mixPreviewStarted`: no match in source or tests, only the gitignored `apps/playground/dist/types`.)* | **The sync check moves to the controller** (Q5.48 (a), PG6): `preview-clock.spec.ts` drives the new hook and clicks `Play movie`, every assertion as written at `23b7c91` (*D*'s D6); `sync-check.ts` removed (`git rm`); `sync-play.ts` loses `createSyncDriver`, `syncStartTime`, `median`, and their types and keeps the flash log, `withRenderDelay`, and `RENDER_DELAY_MESSAGE`; `sync-play.test.ts` loses the 27 driver tests (now C2's) and its flash-log case *is filled by a run of the driver* is rewritten over `createPlaybackController` with local fake ports (T87); *(2026-12-22, from C2 `bfe8036`: so is the flash-log case *does not take a frame drawn while the clock held…*, which also reads `driver.flashes()`, its assertions unchanged; T87's note)* *Play in sync* and its status line leave `app.tsx`; what only `sync-check.ts` used in `mix-preview-check.ts` and `playback-hook.ts` goes | `apps/playground/tests/media/preview-clock.spec.ts`; `apps/playground/src/sync-check.ts` (removed), `sync-play.ts`, `sync-play.test.ts`, `app.tsx`, `mix-preview-check.ts` (if it held exports only `sync-check.ts` used; reported), `playback-hook.ts` (what it kept for the old hook only; *added 2026-12-22, run 11b, K9*) | PG6; T87 (−27, the rewritten case kept), D6 | the four; `--project playground`; `preview-clock.spec.ts` alone as a smoke run (17), and `mix-preview.spec.ts` (11) if `mix-preview-check.ts` changed; `git --no-pager grep -n -e syncPlay -e sync-check` in `apps/` answers nothing | C11; Q5.48 (a), Q5.56 (a) |
| C13 *(Done: `21c3f8a`, 2026-12-23, local, after `9b6ec09`: new `tests/media/playback-controller.spec.ts` (17 tests: T90 to T95 per transport, 12; T96 to T99 once, 4; the final check, 1) and changed `playback-hook.ts` (the test-only `diagnostics()` and `stateLog()`, `failFeeder()` terminating then dispatching an `ErrorEvent`, the dated comment on `edit('volume')`, Q5.65 (a)); `controller.ts` untouched; C10's re-attach after a canvas resize checked inside T97 (resize, `plan`, `render`, answered), closed. The Coder's checks: the spec alone 17 passed (55.3 s) on the final run, 17 on runs 8 and 9; `preview-clock.spec.ts` 17 passed (2.8 min); `--list` 311 in 16 files (before 294), `media` 199; `pnpm test` 10 067 in 130 files (no unit test added); `pnpm typecheck`, `tsc -b --force`, `lint`, `format:check` exit 0. History: 2026-12-23: **stopped before writing anything**, HEAD `9b6ec09`, no change on disk, no gate or browser run; T93 and T94 need the store's `diagnostics` and T90 a state log, which nothing on the page exposes, and `playback-hook.ts` was not in this row's files: **Q5.67** (*K* K49), **answered 2026-12-23: (a)**, the row's files widened to `playback-hook.ts`. The session's design for T96, T97, T98, and C10's resize reading, without a hook change and with assertions unchanged in meaning, is in D7's dated note: *New document* for T98, `capture(t)` for T96, `arm('silent')` and a seek to `duration` − 3 s for T97, fixture `white-4x3` then *Play movie* for the resize (order resize, `plan`, `render`). Module-level `executed` counters are per worker process; keep the comment. Resumes as a Coder session, alone, with a browser. *2026-12-23, later:* resumed and being finished, uncommitted: the spec green on 3 runs (17 passed), gate and commit pending; T91 reads the anchors strictly in about 150 ms around each edit and over the whole run only `'start'` anchors and `framesMissing` (Chrome's jump-anchor pairs, *K* K50); the other adjustments, spec and hook mistakes with no controller defect, are `pause(1_000)`, the burst's answers sorted first on ties by `event.timeStamp`, T98's wait on the last render post answered, the expected `source-missing` worker warning filtered, and `failFeeder()` terminating and then dispatching an `ErrorEvent` (hook-only); all accepted 2026-12-23, Q5.68 (a); D7's note)* | **The new Chrome spec** (*D*'s D7): `playback-controller.spec.ts` over the hook, each transport a `test.describe` on its own page (`'port'` through `page.route` without COOP and COEP, as `mix-preview.spec.ts`), the tone and `video-h264-aac` prepared by the session's jobs first, and the last test (every group ran every case, no page error or console warning) | new `apps/playground/tests/media/playback-controller.spec.ts`; `apps/playground/src/playback-hook.ts` (*added 2026-12-23, Q5.67 (a)*: the test-only `diagnostics()` and `stateLog()`, and the one-line dated comment on `edit('volume')`, Q5.65 (a)); `tests/media/playground.ts` only if a helper is shared (reported) | none of *C*'s; T90 to T99 (17 tests: 6 × 2 + 4 + 1) | the four (`tsconfig.test.json` type-checks the spec); the spec alone as a smoke run, headless (17) | C12; Q5.40 (a), Q5.47 (a), Q5.49 (a), Q5.51 (a) |
| C14 *(Done: **`24dc182`, PASSED 2026-12-23** (the re-run, below). History: **2026-12-23: FAILED at `21c3f8a`** (the Coder's report, `C:/tmp/c52-gate/report.md`): `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0; `pnpm test` 10 067 tests in 130 files passed; `--list` 311 in 16 files (90 + 22 + 199); `pnpm test:golden` headless exit 1: 3 failed, 2 skipped, 306 passed (`playback-controller.spec.ts` :521 shared, `play()` `mode` `'system'` expected `'audio'`; :681 port, `status` `'starting'` expected `'playing'`; :1007, the counters' consequence), the file re-run alone 17 passed; headed exit 1: 2 failed, 2 skipped, 307 passed (`preview-clock.spec.ts` :673 shared, the sync pattern's "flashes with no white frame answered, or no beep heard" got `[15]`; :1171 consequence); headed `preview-clock.spec.ts` re-run: :673 passed, :1034 failed ("the reading before the hold": `holding`, expected `running`) with :1171; no golden-frame case failed; nothing loosened. Four shapes and their classes in *K* K51; Q5.69 (a) and Q5.70 (a). **Remediation 1 in progress** (a Coder); **the gate is then run once again, C14 re-run**, all steps, as this row says. *2026-12-23, later:* remediation 1 done, `c7cd6e2`; remediation 2 done, `24dc182` (Q5.71 (a), the spec only); **C14's re-run PASSED at `24dc182`** (a Coder, alone, background scripts to `C:/tmp/c52-gate2/`, report `C:/tmp/c52-gate2/report.md`): `pnpm typecheck` (`tsc -b`) exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 071 tests passed (50 s); `pnpm test:golden` headless "2 skipped, 311 passed (4.0m)"; headed (`--workers=2`, the three projects) "2 skipped, 311 passed (5.6m)"; `playwright test --list` 313 tests in 16 files: `chromium` 90 (engine-worker 3, golden 19, golden-harness 45, presets 6, sources 10, transitions 7), `platform` 22, `media` 201 (media 26, decode 34, playback 7, capabilities 18, jobs 53, prepared-audio 16, mix-preview 11, preview-clock 17, playback-controller 19); no failure, none of the known load flakes occurred (`golden.spec.ts` :7, `preview-clock.spec.ts` :673, T91, K50), no re-run needed; T90's warm case and the cold-start cases passed in both runs; the cold-start annotations (mode, ms, fell back) are not printed by the list reporter and were not collected. **The stage's gate of record** until C14 re-run 2 (its row below, `03f0c2c`): `24dc182` = C1 to C13, remediation 1 `c7cd6e2`, and remediation 2 `24dc182`; the failed run at `21c3f8a` above is kept as history; *Remediation* below))* | **The gate** over the integrated change: AGENTS.md *Definition of done* steps 1 to 5, step 4 triggered by the playground's playback, engine view, and audio wiring and by C9's fixture media | none, unless a failure needs a fix, which goes back to the session that owns the file (a finisher row, recorded) | — | from the repository root after `pnpm install`, as **background scripts** writing to `C:/tmp/c52-gate/` (Git Bash `/c/tmp/c52-gate/`), one step after another, each writing `<step>.out` and then `<step>.done` holding its exit code: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:golden` (headless), and the headed run (`pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project chromium --project platform --project media`); launched with `nohup` and absolute paths, read from the files, waiting `sleep 45` at most between reads (§7, *Lessons*); no `vite preview` left on port 4173 first. Expected, estimates: about 9 995 unit tests in 129 files (*D*, as amended 2026-12-22, run 11a; was about 9 960); at least 311 browser tests listed (90 + 22 + at least 199: *D*'s 309 plus C9's cases, at least 2), 2 skipped. *(2026-12-23, after C13 `21c3f8a`: expected 10 067 unit tests in 130 files; 311 browser tests listed, 90 + 22 + 199, 2 skipped, 309 passing.)* *(2026-12-23, after remediation 1 `c7cd6e2` and remediation 2 `24dc182`: expected 10 071 unit tests in 130 files; 313 browser tests listed, 90 + 22 + 201, 2 skipped, 311 passing; the browser numbers provisional until remediation 2 reports.)* A failure under load is re-run and both runs reported, never loosened | C1 to C13 |
| R *(Done, first pass: the review of `24dc182`, 2026-12-23 (`C:/tmp/r52-A-report.md`, `C:/tmp/r52-B-report.md`; clone `C:/git/_rev52`): fresh-clone gate headless passed (unit 10 071 in 130 files; 313 listed, 311 passed, 2 skipped), the headed run not repeated; 60 000 fault-injection steps; 110 mutants, 94 killed; **no blocking finding, five should-fix** (R1 to R4, O4, D14, F4, P5) and S1, *K* K53; the user chose **Q5.72 (a)**: remediation 3, below. **Re-check: done** (2026-12-23, in the clone `C:/git/_rev52` at `03f0c2c`, Node only; `C:/tmp/r52-C-report.md`, a draft whose mutation batch was unfinished, and `C:/tmp/r52-C.md`): R1 to R5 and O4 fixed, D14 and F4 pinned; **five new findings** from listeners on notifications sent outside a command (N1, N1b/N2, N11, N12) and a notified `t` above `duration` (N12a), reproduced in `C:/tmp/r52/zz-d.test.ts` (5 tests, all failing at `03f0c2c`), *K* K54; the user chose **Q5.73 (a)**: remediation 4, C14 re-run 3, and R re-check 2, below; **R re-check 2 closed with notes by the user's Q5.75 (a)**, 2026-12-23, *K* K56))* | **The Reviewer**: a fresh clone of C14's head | — | — | `pnpm install` and the gate headless, as C14's scripts; *C*'s 89 rules read against the code; *D*'s mutation targets, each killed or reported as a survivor, never explained away; **fault injection of the state machine** (§7, *Lessons*: R's attack on 5.1's write ordering found a defect after a green gate): a `dispose` inside each await (the host's creation, `host.play()`, `stats()`, `context.resume()`, the frame that compiles, a held render answer); a host creation answering after a document change, after a pause, and after a second `play()`; a feeder failure during G16's retries and during a seek's priming; a document change while `starting`; a seek while the host is being made; `attachEngine` twice in one task and a detach with a render in flight (React's StrictMode, PG4); `setHidden(true)` during a scrub and during a creation; an edit that empties the movie while playing; a throwing listener during `dispose`; each written as a test in the clone, run, and reported with its result; PD2: `git --no-pager diff --stat` of the stage against this part's file lists and *Approved changes* | C14 |
| Remediation 3 *(Done: `03f0c2c`, 2026-12-23, local, after `24dc182`; 4 files, +480/−138: `controller.ts` (ER6, TR13, S1), `audio-preview.ts` (TR12, S1), `plan-feed.ts` (comments only, S1), `controller.test.ts` (+283 lines, none deleted; 18 tests, the playback tests 287 → 305); `render-driver.ts` and the other test files unchanged; no rule tag left in the non-test sources; `index.ts` unchanged, no new export, no DOM global; M01 to M15 killed; the Coder's `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0, `pnpm test` 10 089 in 130 files (+18); no browser run; the design in *C*'s as-built notes on ER6, TR12, TR13. Added 2026-12-23, Q5.72 (a), *K* K53)* | **A Coder, Node only: R's should-fix findings and S1.** Fix R1 to R4 (ER6: a command from a listener never throws, and the outer command completes against the state the listener left) and O4 (TR12: after a superseded `host.play()` answers `unsupported`, the next run on that host calls `host.play()` again); normalise `-0` in `seek` and `scrubTo` (TR13); add the tests R found missing (D14, F4, P5); remove the rule tags from **source** comments (S1, the test instructions' *app-state tests*: "they are not written in source comments"; about 22 lines in `controller.ts`, 17 in `audio-preview.ts`, 5 in `plan-feed.ts`), the comments otherwise kept and the test titles keeping their tags. No change to *B*'s code; nothing loosened; a fix found to need a file outside this row, or a rule that cannot hold as written, stops and reports | `packages/app-state/src/playback/controller.ts`, `audio-preview.ts`, `render-driver.ts` only if needed (the Coder decides which file each fix needs and reports it), `plan-feed.ts` (comments only), and their test files `controller.test.ts`, `audio-preview.test.ts`, `render-driver.test.ts`, `plan-feed.test.ts` (only as the tests need) | ER6, TR12, TR13; T105 to T110 (about 14) | the four and `pnpm test` (Node only: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, `pnpm test`); no browser run; R's `findings.test.ts` R1 passing and D14, F4 kept; notes `C:/tmp/c52-rem3/` | R's first pass; Q5.72 (a) |
| C14 re-run 2 *(Done: **`03f0c2c`, PASSED 2026-12-23**, the gate of record until C14 re-run 3 (C1 to C13, remediation 1 `c7cd6e2`, remediation 2 `24dc182`, remediation 3 `03f0c2c`; the earlier runs kept as history); a Coder, alone, background scripts to `C:/tmp/c52-gate3/`, report `C:/tmp/c52-gate3/report.md`: `pnpm typecheck` (`tsc -b`) exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 089 tests passed (47 s); `pnpm test:golden` headless "2 skipped, 311 passed (3.9m)"; headed (`--workers=2`, the three projects) "2 skipped, 311 passed (6.6m)"; `playwright test --list` 313 tests in 16 files: `chromium` 90 (engine-worker 3, golden 19, golden-harness 45, presets 6, sources 10, transitions 7), `platform` 22, `media` 201 (capabilities 18, decode 34, jobs 53, media 26, mix-preview 11, playback 7, playback-controller 19, prepared-audio 16, preview-clock 17); no failure in either run, no re-run; the known load flakes (`golden.spec.ts`:7, `preview-clock.spec.ts`:673, T91's edit window) passed first try in both runs; every `playback-controller.spec.ts` case (T90's warm case, the cold start, T92 to T99, the `stateLog()` checks) passed in both runs: remediation 3 broke nothing in the Chrome specs)* | **The gate once more**, whole, over remediation 3's commit, as the C14 row says (headless and headed); then R's re-check | — | — | the gate | remediation 3 |
| Remediation 4 *(Done: `816f684`, 2026-12-23, local, after `03f0c2c`; five files in `packages/app-state/src/playback/`, +591/−36: `audio-preview.ts` (603 lines; an optional `work` option, every step after an await inside it: a host `play()` answer, a `stats()` poll answer, a creation answer, a creation that throws), `controller.ts` (passes `withinCommand` as `work`; `endScrub` restarts only when `duration > 0`), `plan-feed.ts` (the same `work` for a flush's `clearPlan`, `documentChanged`, and `sendPlan`; a stopped playhead settled before `sendPlan`, `t` clamped and `ended` kept only at an equal `duration`; one lint fix, an unused `plan` parameter of `redrawStopped` removed), `audio-preview.test.ts` (+8 `it`), `controller.test.ts` (+12 `it`): 20 `it` blocks, 22 tests, the 16 new tests failing against `03f0c2c`'s sources; R's `zz-d.test.ts` (5) and `findings.test.ts` (3) copied in, 8 passed, removed; T105 to T110 (24 cases) pass; no assertion removed or loosened; `index.ts` unchanged, no new export, no DOM global, no rule tag in source comments; 37 mutants, 35 killed, 2 survivors equivalent (`pause` and `setHidden` outside `withinCommand`; E16 and A6 killed by tests added in the session; *D*'s mutation targets); the Coder's `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check` exit 0, `pnpm test` 130 files, 10 111 tests (+22); no browser run; by reading, the playground's `stateLog()` receives audio-event and plan-clear changes at the end of their work, in order, changes in `onFrame` still immediate (CL2 unaffected); notes and report `C:/tmp/c52-rem4/`; the design in *C*'s as-built notes on ER7 and RV7. Added 2026-12-23, Q5.73 (a), *K* K54)* | **A Coder, Node only: notifications of audio events and plan clears.** The notifications that come from **background audio events** (the host retired after AU5's retries, a host `failure`, the feed's poll, a recovery) and from the **plan feed's** `clearPlan` and `documentChanged` go through the same deferral and epoch guards as commands and frames (remediation 3's ER6 design: a command's notifications queued to the end of the outermost command; frames notify at once with a `runEpoch` check), so a listener that calls a command on them cannot have its effect undone or leave a resource open (ER7); the feed clamps before it notifies (RV7). Port R's five tests and write N2 and N2b (T111 to T116, adapted from `C:/tmp/r52/zz-d.test.ts` and `C:/tmp/r52-C.md`); kill ER6's surviving deferral mutants (E13, E15 to E17: `dispose`, `pause`, `beginScrub`, `endScrub` outside `withinCommand`) with a test or report each equivalent with its reason. No change to *B*'s code; no rule tag in source comments (S1); nothing loosened; every existing test unchanged; a fix found to need a file outside this row, or a rule that cannot hold as written, stops and reports. One local commit, message `Phase 5 stage 5.2 remediation 4: notifications of audio events and plan clears`. **The third round of fixes since C14's failure and the second since R's review: if C14 re-run 3 or R re-check 2 fails again, the work returns to the Planner and the user, not to a remediation 5** | `packages/app-state/src/playback/*`: the sources `controller.ts`, `audio-preview.ts`, `plan-feed.ts`, `render-driver.ts` (the Coder decides which each fix needs and reports it) and their tests `controller.test.ts`, `audio-preview.test.ts`, `plan-feed.test.ts`, `render-driver.test.ts` (only as the tests need) | ER7, RV7; T111 to T116 (about 7 tests) | Node only: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, `pnpm test`; no browser run; R's `zz-d.test.ts` passing when run against the fix (its five tests); notes `C:/tmp/c52-rem4/` | R's re-check; Q5.73 (a) |
| C14 re-run 3 *(Done: **`816f684`, PASSED 2026-12-23**, with one known load flake; the gate of record for the stage's code (C1 to C13 and remediations 1 to 4; the failed and earlier runs kept as history); a Coder, alone, background scripts to `C:/tmp/c52-gate4/`, report `C:/tmp/c52-gate4/report.md`: `pnpm typecheck` exit 0, `pnpm exec tsc -b --force` exit 0, `pnpm lint` exit 0, `pnpm format:check` "All matched files use Prettier code style!"; `pnpm test` 130 files, 10 111 tests passed (41.6 s); `pnpm test:golden` headless exit 1 (4.6 min): 313 listed, 309 passed, 2 skipped, 2 failed: `preview-clock.spec.ts` :673 shared ("the sync pattern: the clock advanced 9940.5 ms in 10010.5 ms", a rate deviation of 0.00699 over the 0.002 tolerance; the assertion at :509, reached from :701) and :1171 "the groups ran every case", its cascade (the counters pattern, probe, and refusal 0 instead of 1: a new worker after the first failure); `preview-clock.spec.ts --project=media` re-run alone: 17 passed (2.8 min), both cases passing; headed (`--workers=2`, the three projects) "2 skipped, 311 passed" (5.8 min), no failure; `playwright test --list` 313 in 16 files: `chromium` 90, `platform` 22, `media` 201 (capabilities 18, decode 34, jobs 53, media 26, mix-preview 11, playback 7, playback-controller 19, prepared-audio 16, preview-clock 17); all 19 `playback-controller.spec.ts` cases (T90's warm case, the cold start, T92 to T99, the CL2 and `stateLog()` checks) passed in both full runs; nothing loosened. The :673 shape's third sighting: *I*'s known load flakes, *K* K55, Q5.74 (answered (a), 2026-12-23). Added 2026-12-23, Q5.73 (a))* | **The gate once more**, whole, **once**, over remediation 4's commit, as the C14 row says (headless and headed; a Coder, alone, background scripts to `C:/tmp/c52-gate4/`); expected unit 10 111 in 130 files (the Coder's count at `816f684`), browser 313 listed (90 + 22 + 201), 311 passed, 2 skipped. A failure under load is re-run and both runs reported (Q5.70 (a)), nothing loosened | — | — | the gate | remediation 4 |
| R re-check 2 *(Done: **closed with notes by the user's Q5.75 (a)**, 2026-12-23 (a Reviewer, Node only, in the clone `C:/git/_rev52` at `816f684`; the findings log `C:/tmp/r52-D.md` and the draft report `C:/tmp/r52-D-report.md`, "DRAFT (mutation running)", its verdict pending when the user closed it; the reproductions `zz-e.test.ts` only in the clone, `C:/git/_rev52/packages/app-state/src/playback/zz-e.test.ts`, no copy in `C:/tmp/r52/`): N1 to N12a fixed (`zz-d.test.ts` and `findings.test.ts` 8 of 8), R1 to R5 still fixed, the Coder's two equivalent mutants confirmed equivalent; the mutation batch produced no result (`D-mut.log`); new findings from **session-store** listeners on the controller's diagnostics, E1, E1b, E2, E2b, E3, E10, E11, E12 (**E1 was marked blocking in the Reviewer's draft, accepted as a known limit by the user**); the random harness 160 000 steps, cfg7 store-listener chaos 29 failures in 56 firings; *K* K56; the listener contract and the known limits in *I*; no further remediation. Added 2026-12-23, Q5.73 (a))* | **The Reviewer, on the new diff** (remediation 4's, `03f0c2c..816f684`, in the clone `C:/git/_rev52` or a fresh one; Node only): `C:/tmp/r52/zz-d.test.ts` re-run (its five tests pass; the Coder's copy passed 5 of 5 at `816f684`), N2 and N2b re-run, the attack harness `C:/tmp/r52/zz-attack.test.ts`, and the mutation batch re-run on the new diff, ER6's and ER7's deferral points and RV7's clamp first, the two survivors the Coder reports equivalent (`pause` and `setHidden` outside `withinCommand`) confirmed or refuted; the fresh-clone gate not repeated unless the Reviewer asks; a blocking finding returns to the Planner and the user (Remediation 4's row) | — | ER7, RV7 read against the code | the attack harness, the mutation batch | C14 re-run 3 |
| H2 *(Done: **2026-12-24, good**, on the user's words alone, "ok I run the H2 and H* tests. They are good."; no per-step answer, `stats()` output, Chrome version, or output device was given; the *Result*)* | **The user, by hand: the hidden tab** (*D*'s H2; stage 5.2's hidden-tab criterion; VS1, VS2), on Windows in Google Chrome, the dev server, after R; the hook is `moviemakerPlayground.playback` (`const pg = moviemakerPlayground`), the project `arm('sync')`, the control `Play movie`. Its step 1 also serves Q5.49 (a)'s "the sync pattern heard once through the controller" (*K*: *D*'s step 1 records only that the beeps are heard). The record, the user's words alone, quoted in the *Result*, with Chrome's version and the output device; what a hidden tab does to the context and the feeding worker goes to Phase 9 (Q5.42 (a)). *(Procedure, 2026-12-23, from *D*'s H2 with the names checked against `playback-hook.ts` and C11's report; the user runs it, about five minutes:* **(1)** In Windows, choose the output device and turn the speakers down. Start the dev server, `cd /c/git/easy-movie-maker && pnpm --filter @moviemaker/playground dev` (or use one already running; reload the page), and open the URL it prints (by default `http://localhost:5173/`) in Google Chrome. **(2)** DevTools (F12), *Console* (type `allow pasting` if Chrome asks); once per page load, paste and run: `const pg = globalThis.moviemakerPlayground; const { FIXTURE_MEDIA } = await import('/@fs/C:/git/easy-movie-maker/packages/media/src/fixtures/index.ts'); const loc = {}; const jobs = await pg.jobs.start({}); for (const n of ['audio-aac-stereo-20s', 'video-h264-aac', 'video-h264-aac-660hz']) { loc[n] = await pg.media.storeMedia(n + '.bin', FIXTURE_MEDIA.find((f) => f.name === n).base64); console.log(n, (await pg.jobs.outcome(jobs, (await pg.jobs.prepareAudio(jobs, loc[n])).job)).status); }`: it logs `done` three times (an error is a finding: stop and report it). **(3)** Run `await pg.playback.arm('sync', { locations: loc })` (it answers `duration` 20000000 and `flashes` 20), click *Play movie*, and watch and listen 3 s: is each white flash seen with its beep? **(4)** About 3 s in, switch to another tab (Ctrl+T) for about 10 s, then back: did the sound stop at once when the tab was left, and was it silent while away (VS1)? **(5)** Run `copy(JSON.stringify(await pg.playback.stats()))` and paste the clipboard into the report: `state.status` should be `paused` and `state.t` near the time the tab was left. **(6)** Click *Play movie*: do picture and sound start together from that time? **(7)** Repeat (3) to (6) (re-arming with (3)'s line first) minimising the window instead of switching tab, and once more covering the window with another window without minimising (a covered window is not hidden in Chrome: record what is heard). **(8)** Recorded: the user's words alone for (3), (4), (6), and (7), the pasted JSON, Chrome's version from `chrome://version`, and the output device. *D*'s step 4 says *Play*: the controller's button is *Play movie* (*Play* is the decode stepper, Q5.48 (a)).)* | — | VS1, VS2 by hand | — | C14, R; since Q5.73 (a), R re-check 2 |
| H3 *(Done: **2026-12-24, good**, on the same words, "H\*" read as H3; no per-step answer, Chrome version, or output device was given; the *Result*)* | **The user, by hand: the crossfade heard** (*D*'s H3; stage 5.2's crossfade criterion; ED2, PL2), the same set-up, `arm('crossfade')` over `video-h264-aac` and C9's `video-h264-aac-660hz`, the edits through `edit('volume')` and `edit('transition')`. *(Procedure, 2026-12-23, from *D*'s H3 with the names and the project checked against `playback-hook.ts`, `playback-projects.ts`, and C11's report; the user runs it, about five minutes. The two videos have the same picture and differ in sound only: `video-h264-aac` 440 Hz and 880 Hz, `video-h264-aac-660hz` 660 Hz and 1 320 Hz (Q5.64 (a)); the project is the first video, then the second with `transition.blend.crossfade@1` of 1 s, so the crossfade runs from about 1 s to 2 s of a movie of about 3 s:* **(1)** and **(2)** as H2's, in the same page if it is still open (the set-up block runs once per page load). **(3)** Run `await pg.playback.close(); await pg.playback.arm('crossfade', { locations: loc })` (it answers `flashes` 0 and the movie's `duration`), then click *Play movie* (the movie starts at 0, 1 s before the transition): does the first video's sound (440/880 Hz) fade out while the second's (660/1 320 Hz) fades in, over about 1 s, with no click, gap, or jump in level? Each video's audio track ends about 0.1 s before its picture and may stop with a click (Phase 4 stage 4.4, step 7): judge the rest. **(4)** Play it twice more: run `pg.playback.seek(0)`, then click *Play movie*; listen as in (3). *D*'s "once from 3 s before" cannot apply: the movie is about 3 s long and its transition starts at 1 s. **(5)** The volume edit during play: run `pg.playback.seek(0); await pg.playback.play(); setTimeout(() => pg.playback.edit('volume'), 1200)`: is the change of level heard without a stop? The hook toggles the **first** video's volume between 1 and 0.5 (*D* says the second clip's; the crossfade project has no music clip, so the hook's `edit('volume')` takes the first video clip); run the line again to toggle it back. **(6)** The transition edit during play: run `pg.playback.seek(0); await pg.playback.play(); setTimeout(() => pg.playback.edit('transition'), 500)` twice: the first toggles the crossfade from 1 s to 0.5 s, the second back to 1 s (*D*'s "lengthen"); is a gap heard (up to one fill may be, ED2, PL2, a known limit)? **(7)** Run `await pg.playback.close()`. **(8)** Recorded: the user's words alone for (3) to (6), Chrome's version from `chrome://version`, and the output device; optionally `copy(JSON.stringify(await pg.playback.stats()))` pasted after a run.)* | — | ED2 heard | — | C14, R, C9; since Q5.73 (a), R re-check 2 |
| — | **Not this stage**: the gesture check in Electron's renderer and Android's WebView (R's DR4 note). Under Q5.32 (a) the gesture is kept by AU1 and checked by T54 and T90; P writes it as a regression check into Phase 6 stage 6.4 and Phase 9 stage 9.5. Under Q5.48 (a) the user sees two play controls in the playground, *Play* (the decode stepper) and *Play movie* (the controller); no hand check is planned for the stepper, which `playback.spec.ts` keeps checking | — | — | — | — |
| P *(Done: step P1, this document's *Result*, §2, §6, §7, and the status line, 2026-12-23; H2's, H3's, and CI's records and the closing, 2026-12-24; the other documents by P's other steps, what is left named in the *Result*'s last part)* | **The Planner's closing record**: every exit criterion of stage 5.2 and *H* checked on disk against the commits; then the documents below, docs-only, no build | `docs/design/phase-5-playback-and-export.md` (stage 5.2's *Result* with H2's and H3's records, §2's row, §6's lines, §7's handoff for stage 5.3, the status line); `AGENTS.md` (*Current phase*; the paragraph of what exists as code: the playback controller; *Definition of done* step 3's count and step 4's `media` spec list with `playback-controller.spec.ts` and its counts, and the fixture count under Q5.57 (a); *2026-12-23, from C13 `21c3f8a`, unless C14 measures otherwise:* browser 311 listed, `media` 199, unit 10 067 in 130 files); `docs/design/roadmap.md` (stage 5.2's status); `docs/moviemaker-architecture.md` §6 (the controller beside the store, its state outside it, Q5.18 (b); **the listener contract**, Q5.75 (a): listeners of the controller and of the session store defer any controller command they call from a notification), §8.2 (one render in flight and the replaced pending request, as built), §10.3 (the clock given audio or not, Q5.46 (a)), §10.4 (the host made by the controller from the app's factories, Q5.31 (b)), §14.1 (the playback controller's place and its Node tests; **the listener contract** for the UI's subscribers, Q5.75 (a)), and §4 only if its `app-state` row names its folders; `docs/moviemaker-glossary.md` (*Playback controller*, a term the stage introduces, and any other the *Result* uses that is missing); `.github/instructions/tests.instructions.md` (*Media tests*: the new spec, its count, its module-level `executed` counter per worker process (C13), the hook `moviemakerPlayground.playback`, `preview-clock.spec.ts` over the controller, the seventeenth fixture under Q5.57 (a); *app-state tests*: the playback fakes and the internal seam); `docs/design/phase-6-desktop-shell.md` stage 6.4 and `docs/design/phase-9-android-app.md` stage 9.5 (the gesture regression check, Q5.32 (a); H2's record for Phase 9, Q5.42 (a)). *(2026-12-23, as C14 re-run 2 measured at `03f0c2c`: browser 313 listed, 311 passed, 2 skipped, `media` 201, unit 10 089 in 130 files; these supersede the C13 counts above; C14 re-run 3's, after remediation 4, supersede them in turn; *2026-12-23, at remediation 4 `816f684`, the Coder's:* unit 10 111 in 130 files, browser expected unchanged, 313 listed, `media` 201.)* *(2026-12-23, as C14 re-run 3 measured at `816f684`, the counts P writes: unit 10 111 in 130 files; browser 313 listed (90 + 22 + 201), headed 311 passed, 2 skipped, headless 309 passed with the :673 flake and its cascade (*K* K55); and the user's answer to Q5.74 for *I*'s :673 limit.)* *(2026-12-23, Q5.74 (a) and Q5.75 (a): P also records the user's confirmation of *I*'s known limits, the :673 load flake under Q5.74 (a) and **the listener contract with its known limits** (E1, E1b, E2, E2b, E3, E10, E11, E12; the notes N3, N5, N6, N7, N9, E5; *K* K56); writes the contract into architecture §6 and §14.1 (above); and adds to `docs/design/phase-6-desktop-shell.md` stage 6.3 the revisit of the contract's known limits when the UI's subscription hooks over `useSyncExternalStore` exist.)* The specification is not edited: if §1 or §9 lacks Q5.40's end or Q5.42's hidden pause, P drafts the change for the user *(done 2026-12-24: it stated neither; added to specification §1 on the user's "I 'd go with your recommendation", restating the accepted answers only)* | — | — (no build) | R, H2, H3 |

**C14 owns the stage's definition-of-done gate**; R re-runs it headless in a fresh clone; H2 and
H3 are the user's; P runs no build. C1 to C7 are sequential (one package, and C6 and C7 share
`controller.ts`); C10 to C13 are sequential (playground files); C8 and C9 may run at any point
before C10, one at a time, never beside a session with a browser run.

**Remediation** *(added 2026-12-23, after C14's failure, *K* K51 and K52; finisher work, recorded
here rather than as rows of the table):*

- **Remediation 1** (a Coder; `c7cd6e2`, local, after `21c3f8a`; 5 files, +134/−15; notes and
  reports in `C:/tmp/c52-rem1/`): `packages/app-state/src/playback/controller.ts`
  (`PlaybackState.lastReading`, Q5.69 (a), *B3*'s note), `controller.test.ts` (+4 tests, a
  `describe` "the reading of a state change"), `index.test.ts` (the root's key list and
  type), `apps/playground/src/playback-hook.ts` (`stateLog()` reads `state.lastReading ??
  controller.readClock()`), and `apps/playground/tests/media/playback-controller.spec.ts`
  (T93's wait at :681 on `status` `playing` with the clock on `'audio'`, the assertion
  unchanged; K51 shape 1). Its checks: `pnpm format` changed nothing; `pnpm typecheck`,
  `pnpm exec tsc -b --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 10 071
  tests in 130 files (+4). Its validation with the change: full headless runs F1 and F2 each
  307 passed, 2 skipped, 2 failed (:521 shared, `mode` `'system'`, and :1015, the counters'
  consequence), F3 309 passed, the headed FH 309 passed; without it (an A/B with the
  controller and hook stashed, the spec fix kept): N1 309 passed, N2 failed :521 shared, :564
  shared (T91's window around the shorten edit caught a jump-anchor pair, K50) and :1015, N3
  failed :521 shared and :1015. So `lastReading` is innocent; :521 shared is K52. Headed
  `preview-clock.spec.ts` runs H1 to H3 and a headless P1 passed, 34 each (with a diagnostic
  copy): K51's shape 4 (:673, :1034) **not reproduced in 4 runs**, open for R and C14's
  re-run. The diagnostic specs were deleted before the commit; no assertion loosened.
- **Remediation 2** (a Coder, the spec only; `24dc182`, local, after `c7cd6e2`; 1 file,
  +52/−2; notes and reports in `C:/tmp/c52-rem2/`): Q5.71 (a) in
  `apps/playground/tests/media/playback-controller.spec.ts`: T90's case first runs an
  unasserted warm-up play (arm, click, `started`, a wait for `playing` whose failure is
  swallowed, `close()`) and then the asserted play, every assertion unchanged; a new case per
  transport, first in each `describe`, asserts the cold start's true behaviour (`ok: true`,
  `playing` reached, the clock `'audio'`, or `'system'` with `lastFallback` `'output-stalled'`
  no earlier than `HOLD_LIMIT_MS`, 2 000 ms; D7's T90 note); the counters gain `'cold'`, and
  the final check counts 7 cases per transport and 4 once. Counts: `--list` 313 (311 + 2),
  `media` 201, the spec 19; `pnpm test` unchanged, 10 071 in 130 files. Its checks after
  `pnpm format`: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`
  clean. Its validation: headless H1 311 passed, 2 skipped, 0 failed; headless H2 309 passed,
  2 failed (`preview-clock.spec.ts` :673 shared, "the clock advanced 9983.3 ms in 10004.9 ms",
  a rate error of 0.00215 over the 0.002 tolerance under load, and :1171, its consequence);
  headless H3 311 passed; headed HD 311 passed, 0 failed; `preview-clock.spec.ts` alone (R1)
  17 passed (2.8 min). T90 passed on the warm page in every run, on both transports. The cold
  case, from the click to `play()` resolving: H1 shared `'system'` 2 058 ms (fell back,
  `output-stalled`), port `'audio'` 574 ms; H2 shared `'audio'` 1 262, port 167; H3 shared
  1 073, port 283; HD shared 413, port 168: one cold shared start in four fell back, by design,
  and the case accepted it. Nothing loosened. Then **C14 is re-run once**, whole: **passed at
  `24dc182` on 2026-12-23** (the C14 row), with no failure and no re-run.
- **Remediation 3** *(added 2026-12-23, after R's review of `24dc182`, *K* K53; **Q5.72 (a)**,
  the user's choice; **done**, `03f0c2c`, 2026-12-23; its row is in the table above)*: a Coder, Node only, fixes
  R1 to R4 (ER6) and O4 (TR12), normalises `-0` (TR13), adds the tests R found missing (D14,
  F4, P5: T107 to T109; with T105, T106, and T110, the items T105 to T110), and removes the rule tags from
  the source comments of `controller.ts`, `audio-preview.ts`, and `plan-feed.ts` (S1). Its
  files: `packages/app-state/src/playback/controller.ts`, `audio-preview.ts`,
  `render-driver.ts` only if needed (the Coder decides which), `plan-feed.ts` (comments only),
  and their test files. Its own checks: `pnpm typecheck`, `pnpm exec tsc -b --force`,
  `pnpm lint`, `pnpm format:check`, `pnpm test`; notes in `C:/tmp/c52-rem3/`; one local
  commit. **Order:** the Planner's record (this note) → remediation 3 → **C14 re-run 2**
  (the gate, once, whole, headless and headed) → **R's re-check** of the fixes (the attack
  harness `C:/tmp/r52/zz-attack.test.ts` and the mutation batch re-run on the fixed code; the
  fresh-clone gate not repeated unless the Reviewer asks) → H2, H3 (the user's hand checks)
  → P. *Done 2026-12-23:* `03f0c2c`, local, after `24dc182` (its row; *C*'s as-built notes);
  `pnpm test` 10 089 in 130 files; notes and report in `C:/tmp/c52-rem3/`. C14 re-run 2
  passed at `03f0c2c` on 2026-12-23 (its row); R's re-check followed (done, *K* K54;
  remediation 4 below).
- **Remediation 4** *(added 2026-12-23, after R's re-check of `03f0c2c`, *K* K54; **Q5.73
  (a)**, the user's choice; **done**, `816f684`, 2026-12-23; its row is in the table above)*: a Coder, Node only, brings the notifications of
  the audio's background events (AU5's retire, a host failure, the poll, a recovery) and of
  the plan feed's `clearPlan` and `documentChanged` under ER6's deferral and epoch guards
  (ER7), clamps before notifying (RV7), and writes T111 to T116 (its row above). **Order:**
  the Planner's record (this note) → remediation 4 → **C14 re-run 3** (the gate, once, whole,
  headless and headed) → **R re-check 2** (`zz-d.test.ts`, the attack harness, and the
  mutation batch on the new diff) → H2, H3 (the user's hand checks) → P. It is the third
  round of fixes since C14's failure and the second since R's review: a further failure of
  C14 re-run 3 or R re-check 2 returns to the Planner and the user. *Done 2026-12-23:*
  `816f684`, local, after `03f0c2c` (its row; *C*'s as-built notes on ER7 and RV7; *D*'s
  mutation targets); `pnpm test` 10 111 in 130 files; notes and report in
  `C:/tmp/c52-rem4/`. C14 re-run 3 passed at `816f684` (its row; `C:/tmp/c52-gate4/report.md`;
  the :673 flake once, headless, passing on a re-run of the file alone; *K* K55, Q5.74);
  R re-check 2 is under way. *(2026-12-23, later: R re-check 2 **closed with notes by the
  user's Q5.75 (a)** (its row; *K* K56): the session-store listener findings E1 to E12 are
  known limits under the listener contract (*I*); no remediation 5. Q5.74 answered (a).
  Next: H2, H3, then P; all done 2026-12-24.)*

**Approved changes.** The Orchestrator's standing rules stop a run that edits
`eslint.config.js`, `tools/`, a `package.json`, a tsconfig, `pnpm-lock.yaml`, a Playwright
configuration, CI, or a `vite.config.ts` beyond what the user approved, or that changes a
package outside the plan. **Under the recommended answers none of those files changes** (*E*:
Q5.28 (a), Q5.29 (a)), so nothing of that list is approved. The one change outside
`packages/app-state` and `apps/playground` is C9's, and only under **Q5.57 (a)**: the generated
`packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts` and `index.ts` (and
`fixtures.test.ts` if it lists names), test material of `media` and no source of it; under
Q5.57 (a) PD2's "no file of `media` … changes" and *E*'s `packages/media/**` row read "no
source file" (*K*). C1's change to `store/state.ts`, `store/store.ts`, and their tests is inside
`app-state` but changes 5.1's accepted *B1*: it is approved by accepting *B8*, and by nothing
else. A session that finds it needs any other such file stops and reports (*E*, LR1).

**Rule tag → session.** Each of *C*'s 89 rules has one owner, the session that implements it;
tests of it may sit in other sessions (*D*'s mapping). *(Amended 2026-12-22, run 11b: was 83.)*

| Session | Rules | Count |
|---|---|---|
| C2 | RQ1 to RQ10 | 10 |
| C3 | RV1 to RV6, ER2 | 7 |
| C4 | CL1, CL4, AU2, AU3, AU4, AU5, ER4, ER5 | 8 |
| C5 | HR1 to HR4, FE1 to FE4, DP2, AU6 | 10 |
| C6 | TR1 to TR11, CL2, CL3, CL5, CL6, CL7, AU1, SB1 to SB5, ED1 to ED4, DO1, DO2, VS1, VS2, ER1, ER3 | 32 |
| C7 | EP1 to EP4, DG1 to DG4, DP1, DP3, DP4, ED5, PD1, RQ11 | 14 |
| C8 | PG5 | 1 |
| C10 | PG1, PG2, PG3, PG4, PG7 | 5 |
| C12 | PG6 | 1 |
| R | PD2 (no test; *D*'s mapping: the diff against the file lists) | 1 |
| Remediation 3 *(added 2026-12-23, Q5.72 (a))* | TR12, TR13, ER6 | 3 |
| Remediation 4 *(added 2026-12-23, Q5.73 (a))* | ER7, RV7 | 2 |
| C1, C9, C11, C13, C14, H2, H3, P | none | 0 |

**Test → session.** Each of *D*'s items T1 to T104 is written by one session. *(Amended
2026-12-22, run 11b: was T1 to T99.)*

| Session | Tests | Items | About |
|---|---|---|---|
| C1 | T85, T86 | 2 | 5 |
| C2 | T1 to T12 | 12 | 39 |
| C3 | T13 to T21 | 9 | 17 |
| C4 | T22 to T29, T38, T39 | 10 | 24 |
| C5 | T30 to T37, T40, T100 | 10 | 25 |
| C6 | T41 to T66, T78, T79, T84, T102 to T104 | 32 | 84 *(as built, `a8ed06e`: 85 + T84's net 2, so 87)* |
| C7 | T67 to T77, T80 to T83, T101 | 16 | 40 *(as built, `98fcbd5`: 50)* |
| C8 | T88 | 1 | 0 |
| C10 | T89 | 1 | 5 *(as built, `696da35`: 8)* |
| C12 | T87 (and *D*'s D6, no T number) | 1 | −27 |
| C13 | T90 to T99 | 10 | 17 (browser) |
| Remediation 3 *(added 2026-12-23, Q5.72 (a))* | T105 to T110 | 6 | 14 *(as built, `03f0c2c`: 18)* |
| Remediation 4 *(added 2026-12-23, Q5.73 (a))* | T111 to T116 | 6 | 7 *(as built, `816f684`: 22)* |
| C9, C11, C14, R, H2, H3, P | none (C9's fixture adds at least 2 browser tests by loops; H2 and H3 are *D*'s hand sessions) | 0 | — |

**Count check.** *(Recounted 2026-12-22, run 11b, from *C*'s tags and *D*'s items; the
2026-12-22 first count was 83 rules, 99 items, +177, 9 960, about 311.)* Rules: 10 + 7 + 8 +
10 + 32 + 14 + 1 + 5 + 1 + 1 = **89**, every tag of *C*'s 17 groups once (RQ 11, SB 5, TR 11,
CL 7, AU 6, HR 4, FE 4, RV 6, ED 5, DO 2, VS 2, EP 4, DG 4, DP 4, ER 5, PD 2, PG 7). Test items:
2 + 12 + 9 + 10 + 10 + 32 + 16 + 1 + 1 + 1 + 10 = **104**, T1 to T104 each once (T68 counted in
C7, its cases in T80's walk). Unit tests: 5 + 39 + 17 + 24 + 25 + 84 + 40 + 5 − 27 = **+212**,
*D*'s total (9 783 → about 9 995; files 124 → 129: four new in `app-state`, one in the
playground; C8's rename and C12's removal of `sync-check.ts`, which has no test file, leave the
count; C9's change to `fixtures.test.ts` may add cases, which C9 reports). Browser: 17 new
(C13) and at least 2 from C9's fixture, so at least 311 listed, *D*'s 309 plus C9's cases.
*(2026-12-22, as built: C8 and C9 add no unit test, 10 073 in 128 files at `38938cb`; C9 adds
exactly 2 browser tests, so 294 listed after C9 and 311 with C13's.)* *(2026-12-23, Q5.72 (a),
*K* K53: rules 89 + 3 = **92** (TR 13, ER 6), the three remediation 3's; test items 104 + 6 =
**110**, T105 to T110 remediation 3's; unit tests about +14 over 10 071; browser unchanged,
313 listed.)* *(2026-12-23, as built, `03f0c2c`: +18, 10 089 in 130 files.)*
*(2026-12-23, Q5.73 (a), *K* K54: rules 92 + 2 = **94** (RV 7, ER 7), the two remediation
4's; test items 110 + 6 = **116**, T111 to T116 remediation 4's; unit tests about +7 over
10 089, about 10 096 in 130 files; browser unchanged, 313 listed.)* *(2026-12-23, as built,
`816f684`: +22, 10 111 in 130 files.)*

### G. Shared files (hotspots; accepted 2026-12-22)

Derived from *F*'s file lists, each file named there checked against every row. Sessions that
share a file run one after the other in the order given, never at once; so do sessions that run
a Playwright spec, because `vite preview` holds port 4173 with `--strictPort` (AGENTS.md
*Environment*). *F*'s rule stands above all of it: one Coder run at a time. One question is new
from writing this part, **Q5.58** (whether stage 5.3's plan and sessions may overlap this
stage's; §5), open; the *Others* column is written under its recommendation.

| File or area | Sessions | Others | Rule |
|---|---|---|---|
| `packages/app-state/src/store/state.ts`, `store/store.ts`, `store/store.test.ts` | C1 only | stage 5.1's accepted *B1*; stage 5.3's plan may need the store | changed only as *B8* says, once accepted (Q5.45 (a), Q5.51 (a)); C1 first in the chain |
| `packages/app-state/src/document/controller.test.ts` (and `controller.ts` only if C1 finds it needed, reported) | C1 only | stage 5.1's accepted module | as above |
| `packages/app-state/src/playback/render-driver.ts`, `render-driver.test.ts` | C2 (C6 imports it, no edit) | — | C2's alone |
| `packages/app-state/src/playback/plan-feed.ts`, `plan-feed.test.ts` | C3 (C6 imports it) | — | C3's alone |
| `packages/app-state/src/playback/audio-preview.ts`, `audio-preview.test.ts` | C4, then C5 | — | sequential, C4 first. *(2026-12-22, run 11b: C4 adds ER5's audio half; C5 adds AU6 and T100.)* |
| `packages/app-state/src/playback/controller.ts`, `controller.test.ts` | C6, then C7 | — | sequential; C6 may be two commits (*F*). *(2026-12-22, run 11b: C6 adds TR11, CL6, and `readClock()` (CL7) and T102 to T104; C7 adds RQ11's internal 100 ms timeout, ER5's engine half, and T101; no new file.)* |
| `packages/app-state/src/index.ts`, `index.test.ts` | C6 only (C1 checks them unchanged) | stage 5.3's export controller (its root names, the exact list of T84) | an Orchestrator hotspot in practice (the exact export list); stage 5.3's sessions after this stage's P (Q5.58 (a)) |
| `apps/playground/src/app.tsx` | C8, C10, C11, C12, in that order | stages 5.3 and 5.4 (export in the playground) | sequential; C8 before C10 (*F*) |
| `apps/playground/src/play.ts` → `frame-stepper.ts`, `play.test.ts` → `frame-stepper.test.ts`, `decode-benchmark-play.ts` | C8 only | — | `git mv`, imports only in the benchmark |
| `apps/playground/src/media-fixtures/generate.ts`; `packages/media/src/fixtures/index.ts` (generated) and the new `video-h264-aac-660hz.fixture.ts`; `tests/media/media.spec.ts`, `tests/media/jobs.spec.ts`; `packages/media/src/fixtures/fixtures.test.ts` and `tests/media/generate.spec.ts` only if they list names | C9 only | stage 5.4's smoke fixtures, if it adds any; Phase 9's phone media | C9 alone, never beside uncommitted playground changes (the generator builds the playground); a later fixture after this stage's P; every existing module byte-identical (Q5.57 (a)) |
| `apps/playground/src/playback-controller.ts`, `playback-controller.test.ts` (new) | C10 only | — | C10's alone |
| `apps/playground/src/app-session.ts` (and `app-session.test.ts` only if its teardown cases need `dispose`, reported) | C10 only | stage 5.3 (an export beside the session) | after this stage's P (Q5.58 (a)) |
| `apps/playground/src/engine-view.tsx` | C10 only | the golden-frame and media specs depend on it | C10's smoke runs (*F*) before its commit |
| `apps/playground/src/mix-preview-check.ts` | C10, then C12 (only if it held exports only `sync-check.ts` used, reported) | — | sequential |
| `apps/playground/src/playback-hook.ts`, `playback-projects.ts` (new) | C11, then C12 (`playback-hook.ts` only; *amended 2026-12-22, run 11b, K9*: C12's file list now names it) | — | C11 first; C12 touches it only to remove what only the old hook used, and reports it |
| `apps/playground/src/sync-check.ts` (removed), `sync-play.ts`, `sync-play.test.ts` | C12 only (C2 reads `sync-play.ts` and its test to copy them, no edit) | — | the copy (C2) before the removal (C12) |
| `apps/playground/tests/media/preview-clock.spec.ts` | C12 (C11 runs it as a smoke run, no edit) | — | every assertion kept (*D*'s D6) |
| `apps/playground/tests/media/playback-controller.spec.ts` (new), `tests/media/playground.ts` (only if a helper is shared, reported) | C13 only | stages 5.3 and 5.4 may share the helper | after this stage's P |
| port 4173 (any spec run, the generator's run in C9 included) | C8, C9, C10, C11, C12, C13, C14, R: never two at once | Phase 7's runs, if any uses it (not checked) | no `vite preview` left on the port before a run |
| the dev server for H2 and H3 | H2, H3 (the user) | — | after R; no session running |
| `C:/tmp/c52-cN-notes.md`, `C:/tmp/c52-gate/` | each session its own notes; C14 the gate's folder | — | never shared |

**The Orchestrator's known hotspots** (its agent file, *Known shared-file hotspots*): under the
recommended answers **no session touches any of them**, and P, the Planner, edits only the
documents among them.

| Hotspot | In this stage |
|---|---|
| the glossary, the specification, the architecture | P only (*Playback controller* in the glossary; architecture §6, §8.2, §10.3, §10.4, §14.1, and §4 only if needed); the specification not edited, P drafts for the user (*F*'s P row) |
| `AGENTS.md`, `docs/design/roadmap.md`, this document | P only, after R, H2, and H3; Phase 7's remaining items also edit `AGENTS.md` and the roadmap: one Planner run at a time on them |
| `docs/adrs/README.md` | none (Q5.30 (a): no ADR) |
| `packages/core/src/` model, schema, migrations | none (Q5.28 (a); schema version 1 frozen) |
| the preset catalog (`packages/engine/src/catalog/`) | none: C3 imports `isKnownPreset` from `@moviemaker/engine/catalog`, a read |
| the `platform` adapter interfaces (`packages/platform/src/*.ts` outside `browser/` and `testing/`) | none (Q5.28 (a); Phase 3 Q3.2) |
| the Electron preload API | none (no Electron app; Phase 6) |
| root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | none (Q5.29 (a)) |
| `eslint.config.js`, `vitest.config.ts`, root `tsconfig.json`, `tools/lint/**` | none (*E*, LR1, LR6; Q5.29 (a)) |
| a package's `package.json` or `tsconfig.json` references | none (`app-state` already declares and references `audio`, `core`, `engine`, `media`, `platform`; the playground already declares `app-state`) |
| `tsconfig.base.json`, `tsconfig.tools.json` | none |

**Not touched by this stage** (PD2, *F*'s *Approved changes*; under Q5.28 (a) to Q5.30 (a) and
Q5.57 (a)): every file of `packages/core`, `packages/engine`, `packages/audio`, and
`packages/platform`; every source file of `packages/media` (C9's generated fixture module and
`index.ts`, test material, being the one exception, and `fixtures.test.ts` only if it lists
names); stage 5.1's accepted `app-state` modules (`session/`, `document/` other than C1's test
and its possible `controller.ts` line, `store/selectors.ts`) except C1's two flagged changes
(*B8*); the playground's `engine.worker.ts`, `mix.worklet.ts`, `mix-feed.worker.ts`,
`media-source-open.ts`, `capability-profile.ts`, `platform.ts`, and `media-plan.ts` (no row names
them; a session that needs one stops and reports); every Playwright configuration, `vite.config.ts`,
and CI workflow. R checks it with `git --no-pager diff --stat` of the stage against these lists
(PD2).

**Parallel stages and phases.** Stage 5.3 (export controller) depends on 5.1 and Phase 7 stage
7.1, not on 5.2, so the roadmap would let it run beside this stage; it would touch
`app-state`'s root and its exact export list (T84), the playground's `app.tsx` and
`app-session.ts`, `tests/media/`, the test instructions, and `AGENTS.md`'s counts, all of them
this stage's too. Under **Q5.58 (a)** its plan (docs only, the Planner) may be written once this
plan is accepted, never in the same run as another Planner edit of this document, and its
sessions start after this stage's P. Stage 5.4 depends on 5.3 and follows it. Phase 7's
remaining items work in `prototypes/` (outside the workspace) and their own document; they share
only `AGENTS.md` and the roadmap, edited by the Planner one run at a time. Not checked: whether a
Phase 7 run uses port 4173.

### H. Exit criteria added by the plan (accepted 2026-12-22)

Written under the recommended answers, as *B* to *G* are. Stage 5.2's own criteria (§3 above)
are **not edited** by this part: the user accepts the plan first, and P edits them at the
stage's close, as stage 5.1's P did.

**Added to stage 5.2's own**, each checkable, with what proves it:

- **H-1** Every rule of *C* (89; 83 before run 11a's six, amended 2026-12-22, run 11b) is pinned
  by the test *D*'s mapping names, PD2 by R's diff;
  R's mutation targets are each killed or reported as a survivor, never explained away (R).
- **H-2** `@moviemaker/app-state`'s root exports exactly stage 5.1's names and *B1*'s new ones,
  the four constants at 45 000, 3, 3, and 100; `createPlaybackControllerWith` and the driver's,
  plan feed's, and audio's factories are not in it (T84; *E*'s LR4).
- **H-3** One compiler, one plan object per revision: the plan in the engine's `plan` message,
  `host.setPlan`'s argument, and the controller's current plan are the same object (`toBe`); a
  store change that leaves the revision sends nothing; at most one plan per frame; no render of
  a plan posted before its `plan` message (T14, T15, T16, T18; in Chrome T91's one `plan` per
  edit).
- **H-4** A `dispose` inside each await (the host's creation, `host.play()`, `stats()`,
  `context.resume()`, the frame that compiles, a held render answer) leaves no host, feeder,
  context, poll, listener, or store subscription open, and acts on nothing answered after it
  (T40, T74, T75; R's fault injection, each case a test in R's clone, reported).
- **H-5** After `dispose` every command answers as DP3 says; a controller whose session closed
  first still closes its audio; the playground disposes it before `session.close()` (T76, T77,
  T89, T95).
- **H-6** `play()` creates the context the first time and calls `resume()` before its first
  await, in the caller's task (T54; T90's click in Chrome).
- **H-7** No refusal throws; only a `t` that is not a non-negative safe integer throws
  `RangeError`, in `seek` and `scrubTo` (T78, T46).
- **H-8** The controller's files read no DOM global and import only PD1's list (T82 with the
  required scheduler passed, *B2* as amended 2026-12-22, run 11b, K7; `pnpm lint` for the
  imports).
- **H-9** No registration file changes, and no file of `core`, `engine`, `audio`, or `platform`,
  nor a source file of `media` (*G*, *Not touched*): `git --no-pager diff --stat` of the stage
  read by R and by P against *G*'s lists (PD2; *E*'s LR1).
- **H-10** The *Play in sync* driver no longer exists: `sync-check.ts` is gone, `sync-play.ts`
  has no `createSyncDriver`, and `git --no-pager grep -n -e syncPlay -e sync-check -- apps`
  prints nothing (C12's check; P searches again).
- **H-11** `preview-clock.spec.ts` runs over the controller, 17 tests, every assertion as
  written at `23b7c91` (*D*'s D6; R reads its diff, and a removed or loosened assertion fails
  this criterion).
- **H-12** The driver's 27 tests copied to `render-driver.test.ts` keep their titles and
  assertions (C2's diff against `sync-play.test.ts` at `23b7c91`, reported), and the flash-log
  case rewritten over the controller keeps its assertions (T87).
- **H-13** The stepper is renamed (`frame-stepper.ts`) with its behaviour unchanged:
  `playback.spec.ts` passes unchanged (7) and the benchmark type-checks (T88; PG5).
- **H-14** Stage 5.1's two type changes hold: a `'playback'` diagnostic is kept like the others,
  and `opened` rises only at a New, Open, or restore that succeeds (T85, T86).
- **H-15** *(Under Q5.57 (a).)* The seventeenth fixture `video-h264-aac-660hz` exists, at most
  1 MB, the fixtures within 5 MB in all, every existing module byte-identical, and `media.spec.ts`
  and `jobs.spec.ts` count 17 (C9's report: sizes, `git --no-pager diff --stat`, smoke runs).
- **H-16** `playback-controller.spec.ts` passes, 17 tests (T90 to T99 and the last test), in
  C14's headless and headed runs. *(2026-12-23, P: 19 tests as built, Q5.71 (a)'s two
  cold-start cases added by remediation 2; *K* K53 P1; *Result*.)*
- **H-17** C14's gate passes, each command reported with what it printed: `pnpm typecheck`,
  `pnpm lint`, `pnpm format:check`, `pnpm test` (about 9 995 tests in 129 files, an estimate),
  and `pnpm test:golden` headless once and headed once (at least 311 listed, *D*'s 309 plus
  C9's cases, 90 + 22 + at least 199, 2 skipped, the listing confirmed with `playwright test
  --list` before the run; amended 2026-12-22, run 11b, from about 9 960 and about 311); a
  failure under load re-run and both runs reported. R's fresh clone passes headless.
- **H-18** H2 and H3 are done by the user on Windows in Google Chrome on the dev server and
  recorded from the user's words alone, with Chrome's version and the output device.

*Added 2026-12-22, run 11b, for run 11a's rules, each only under the answer named (under
another answer the criterion drops with its rule):*

- **H-19** *(Q5.59 (a).)* The end shows the movie's last frame: a render for a playhead at
  `duration` asks the engine for `duration − 1` µs while `state.t` stays `duration` (TR11;
  T102, T19).
- **H-20** *(Q5.60 (b).)* A paused render answered `frame-skipped` `context-lost` is asked again
  every 100 ms until drawn, at most one timeout pending, cleared by any command, a new plan, a
  detach, and `dispose` (RQ11; T101).
- **H-21** *(Q5.62 (b).)* A context suspended during a run that reached `playing` on the
  `'audio'` clock pauses as `pause()` does, with no diagnostic, and the next `play()` resumes it
  in the gesture (CL6; T103).
- **H-22** *(Q5.63 (a).)* `readClock()` answers the run's clock reading synchronously, or the
  paused fallback, and the playground's hook's `read()` calls it, so `preview-clock.spec.ts`'s
  whole-reading assertions stand (CL7; T104, D6).
- **H-23** *(Q5.61 (b).)* The silences that last until `dispose` are exactly `wrong-sample-rate`,
  a refused creation's or a throwing port's `unsupported`, and `host-failed`; `unsupported` left
  by `play()`'s retries ends at the next `play()`, whose host counts against the recovery limit
  (AU6; T100, T26, T33).
- **H-24** *(Q5.55 (a).)* A throwing audio port is a refused creation (silent `unsupported`,
  `play()` resolves, the context not closed); a throwing engine port's error is rethrown
  asynchronously and the render slot freed (ER5; T39, T71).

**Moved, narrowed, or read differently: proposals for the user's acceptance, not settled.**
*(Accepted 2026-12-22 with the plan: items 1 to 10 and 12 stand as written; item 11 stays
withdrawn.)*
Each takes effect only if the user accepts the plan with the answer named; P then words it into
§3's criteria with a dated note, keeping the old text.

1. **R's DR4 note, the check in Electron's renderer and Android's WebView: moved** (Q5.32 (a)).
   This stage keeps the gesture by AU1 (T54, T90) and cannot run either platform (no app
   exists); P writes the check as a regression check into Phase 6 stage 6.4 and Phase 9 stage
   9.5. Under (b) the criterion stays open until those stages.
2. **The hidden tab: narrowed** (Q5.42 (a)). Checked by hand in Chrome on Windows only (H2);
   T99 proves the wiring only (Playwright cannot hide a page); what the context and the feeding
   worker do when hidden is recorded for Phase 9; Electron and Android are not checked here.
3. **G16's "with a test": narrowed to Node** (Q5.33 (a)). T27 to T29 pin the retries with a
   fake host; Chrome cannot provoke a resume slower than 1 s on demand (0.86 to 1.8 s measured),
   so no Chrome case asserts it; D6's fallback case covers the fall to `'system'` of a context
   suspended **before** the run reaches `playing` only (the clock's hold and fall, CL3 and CL4).
   *(Corrected 2026-12-22 on the user's decision, *K* K47: the item said the case covered "the
   suspended context's fall to `'system'`", which under Q5.62 (b) is wrong for a run that has
   reached `playing`: CL6 pauses it, T103 in Node, Phase 9 stage 9.5 on a device.)*
4. **G46: narrowed to the bound.** One render in flight is proved (T1, T10, T96); its effect on
   Phase 3 G28 (no reader per request against a refused video) follows from it, and no test
   watches the frame source.
5. **The 2026-12-18 criterion's "nothing for a plan without audio (`'system'` mode)": amended**
   (Q5.46 (a)): once a context exists the clock is `'audio'`, the processor mixing silence;
   `'system'` only when no host can run, as architecture §10.3 says. Chrome's system-mode case
   needs a controller without `audio` ports (Q5.56 (a)).
6. **"Once per revision" and the Outcome's "every revision (transient ones included)": read as
   "the latest revision, at most once per animation frame, never a copy"** (Q5.38 (b)); a
   transient revision superseded within one frame is never compiled.
7. **"The controller replaces … (`sync-play.ts` and `sync-check.ts`)": narrowed** (Q5.48 (a)):
   `sync-check.ts` and the driver go, `sync-play.ts` keeps the flash log and the render delay,
   and the stepper (`play.ts`) stays, renamed.
8. **The criterion moved from 5.1 on 2026-12-19, "the app creates the preview host": read as
   "the controller creates it from the app's factories"** (Q5.31 (b)); the worklet module and
   the feeding worker stay the app's. Its "the context and the worker are the app's: the host's
   `close` leaves both" holds for a host's replacement (HR4), but at `dispose` the controller
   closes the context and terminates the worker (DP1).
9. **"This stage's plan decides when a scrub seeks the audio":** decided under Q5.36 (a), at the
   scrub's end only (SB2, SB4); a reading, nothing moved.
10. **The crossfade heard: material added** (Q5.57 (a)): over C9's new fixture. Under (b) or (c)
    the criterion is heard on one side or as a level change only, a narrowing for the user.
11. **Q5.49 (a)'s "the sync pattern heard once through the controller"** is only H2's step 1
    ("beeps heard"), not the flash with its beep (*K*). *(Withdrawn 2026-12-22, run 11b, K11:
    *D*'s H2 step 1, as amended by run 11a, clicks *Play movie* and asks "each flash seen with
    its beep: yes or no", so Q5.49 (a) is met as worded and nothing is narrowed.)*
12. *(Added 2026-12-22, run 11b, K19.)* **The stage's text "a frame late past 45 ms dropped":
    read as "counted late and not shown again"**, as architecture §10.3 says ("counted late; no
    diagnostic reports it yet"), which beats this document: RQ7 counts a late frame and never
    posts it again, and a frame is dropped (never posted) only when a render is in flight at
    its animation frame (RQ4, `waits`), as the playground's driver does (RQ4: T1, T12; RQ7: T3,
    T6, D6). A reading, nothing moved.

Nothing else of §3's criteria is moved or left unmet; every one is in the table below.

**Stage 5.2 exit criterion → rules → tests → session.** Every criterion of §3, carried ones
included, then the added ones.

| Criterion (§3, stage 5.2) | Rules | Tests or check | Sessions |
|---|---|---|---|
| *Outcome:* play, pause, seek, scrub, latest-request-wins | TR1 to TR10, SB1 to SB5, RQ1 to RQ3 | T41 to T50, T55 to T59, T90, T92, T97 | C2, C6, C13 |
| *Outcome:* recompiles on every revision, transient ones included (proposal 6) | RV1 to RV6, ER2 | T13 to T20 | C3 |
| *Outcome:* drives the engine and mixer from the preview clock | CL1 to CL5, RQ4, RQ5 | T12, T22, T23, T51 to T53, T90 | C2, C4, C6, C13 |
| Rapid scrubbing renders only the latest time, no backlog | RQ1, RQ2, RQ3, SB2 | T8, T9, T60, T96 | C2, C6, C13 |
| Editing while playing updates picture and sound without stopping | ED1 to ED4, RV2 to RV5 | T61 to T63, T14 to T18, T91; H3 (heard) | C3, C6, C13, H3 |
| *(2026-12-09, Phase 3 G46)* bounded frame requests in flight (proposal 4) | RQ1, RQ8 | T1, T5, T10, T96 | C2, C13 |
| *(2026-12-10, MX7)* one plan object per revision to the mixer's side | RV3 | T15, T16, T91 | C3, C13 |
| *(2026-12-16, PR4)* `setPlan` once per revision (proposal 6) | RV3 | T15, T16 | C3 |
| *(2026-12-16)* when a scrub seeks the audio (proposal 9) | SB2, SB4 | T56, T58, T92 | C6, C13 |
| *(2026-12-16, PL2)* an edit's gap, a volume or fade losing nothing | ED2 | T62, T91; H3 | C6, C13, H3 |
| *(2026-12-18)* the clock is `createPreviewClock`, given audio or not (proposal 5) | CL1, CL4 | T22, T23; D6's system-mode case (Q5.56 (a)) | C4, C11, C12 |
| *(2026-12-18)* replaces *Play in sync* (proposal 7) | PG5, PG6 | T87, T88, D6; H-10's search | C8, C12 |
| *(2026-12-18, DR and LF)* one render in flight at the display instant, never a time not later than the last, late past 45 ms dropped | RQ1, RQ4 to RQ7, RQ9 | T1 to T7, T12; D6 | C2, C12 |
| *(2026-12-18)* on play and seek `host.seek(mixFrameAt(from))`, `play` when paused, `clock.start`; the clock stopped with the host (G9) | TR3, TR4, TR6, TR7 | T43, T44, T47, T48 | C6 |
| *(2026-12-18, G16)* not running after resume retried, with a test (proposal 3) | AU5 | T27, T28, T29 | C4 |
| *(2026-12-18, G14)* "playing" is the clock running | CL2, CL3 | T51, T52, T90 | C6, C13 |
| *(2026-12-18, R's DR4 note)* the gesture; Electron and WebView (proposal 1) | AU1, PG2 | T54, T90; the platform check moved to Phase 6 stage 6.4 and Phase 9 stage 9.5 | C6, C10, C13; P (the move) |
| *(2026-12-18, placed)* the hidden tab checked by hand (proposal 2) | VS1, VS2, PG3 | T66, T99; H2 | C6, C10, C13, H2 |
| *(2026-12-18, placed)* the crossfade between two videos heard (proposal 10) | ED2 (heard) | H3 over C9's fixture and C11's project | C9, C11, H3 |
| *(2026-12-16, moved from 5.1)* the host made from the app's worklet module, feeding worker, and 48 kHz context, resumed from a gesture (proposal 8) | AU1 to AU4, PG1 | T24 to T26, T54, T89, T90; `mix-preview.spec.ts` unchanged (11) | C4, C6, C10, C13 |
| *(same)* the host's issues shown once and `reopen` after the job | FE1 to FE4 | T35 to T37, T83, T94 | C5, C7, C13 |
| *(same)* a `failure` recovered with a new host; the context and worker | HR1 to HR4, DP1, DP2 | T30 to T34, T40, T74, T93, T95 | C5, C7, C13 |
| H-1 rules pinned, mutations | all of *C* | *D*'s mapping; R | C2 to C13, R |
| H-2 the root's exports | — (*B1*) | T84 | C6 |
| H-3 one plan object | RV2, RV3, RV5 | T14, T15, T16, T18, T91 | C3, C13 |
| H-4, H-5 dispose | DP1 to DP4 | T40, T74 to T77, T89, T95; R | C5, C7, C10, C13, R |
| H-6 the gesture's order | AU1 | T54, T90 | C6, C13 |
| H-7 refusals | ER1 | T46, T78 | C6 |
| H-8 no DOM global, imports | PD1 | T82; `pnpm lint` | C7, C14 |
| H-9 nothing else changes | PD2 | R's and P's diff | R, P |
| H-10 the driver gone | PG6 | the search | C12, P |
| H-11, H-12 assertions kept | PG6, RQ1 to RQ10 | D6; C2's diff; T87 | C2, C12, R |
| H-13 the stepper | PG5 | T88; `playback.spec.ts` | C8 |
| H-14 stage 5.1's types | — (*B8*) | T85, T86 | C1 |
| H-15 the fixture | — (Q5.57 (a)) | C9's report | C9 |
| H-16, H-17 the gate | — | `pnpm test:golden`, the four, `pnpm test` | C13, C14, R |
| H-18 the hand checks | VS1, VS2, ED2 | H2, H3 | H2, H3 |
| H-19 the end's picture *(added 2026-12-22, run 11b)* | TR11 | T102, T19 | C3, C6 |
| H-20 a paused render lost with the context | RQ11 | T101 | C7 |
| H-21 a context suspended during a run | CL6 | T103 | C6 |
| H-22 a synchronous clock reading | CL7 | T104, D6 | C6, C11, C12 |
| H-23 which silences last | AU6, HR3 | T100, T26, T33 | C4, C5 |
| H-24 a port that throws | ER5 | T39, T71 | C4, C7 |
| *(Added 2026-12-23, Q5.72 (a), *K* K53; through H-1, no new H item)* re-entrant listeners, a superseded host `play()` that fails, minus zero, and R's missing tests | ER6, TR12, TR13; CL4, EP3, EP4, RV6 | T105 to T110 | remediation 3 |

*(Amended 2026-12-22, run 11b: H-19 to H-24 added for run 11a's six rules; with them every one
of *C*'s 89 rules is reached through H-1 and *D*'s mapping, and the six new ones also by a row
of their own. The late-frame row above reads "dropped" as item 12 says.)*

### I. Edge cases and known limits (accepted 2026-12-22)

The controller read as a state machine (`paused`, `starting`, `playing`, `ended`, with
`scrubbing` beside them, a host being created or not, an engine attached or not), and every
situation found checked against *C*'s rules and *D*'s tests, under the recommended answers.
Each item says what happens, what pins it, and one verdict: **handled** (rules and tests named);
**known limit** of stage 5.2, for the user to confirm, with the stage or phase that picks it up;
or a **question** of §5 (Q5.59 to Q5.62, new, open), never decided here. Where a rule as written
gives a wrong result, the item says so and proposes an amendment for *C*'s finalisation; *C* is
not edited in this run. Code read for this part at `23b7c91`: `engine`'s
`protocol/messages.ts` and `worker/engine-worker.ts`, `render/render-frame.ts`, `audio`'s
`preview-clock.ts` and `mix-preview-host.ts`, and `core`'s `edit-plan/audio-segments.ts`.

**Starting, the commands, and their races.**

- **I1 Play twice, or a click while starting.** TR2: the same promise, one `host.play`, one
  run (T42). **Handled.**
- **I2 Pause while starting, also while the host's creation is awaited.** TR4 stops the clock,
  pauses the host, cancels the frame, and settles the pending `play()` `stopped` (T44). While
  AU3's creation is awaited there is no host to pause; AU3 then gives the new host its plan and
  starts "the run waiting for it", and after a pause none waits, so nothing plays. **Handled**,
  by AU3 and TR4 read together; no test names this order. *Proposed for finalisation:* AU3 to
  say that a run waits only while `status` is `starting`, and starts at the `t` of that moment;
  T25 to gain a pause during the deferred creation.
- **I3 A seek or a scrub while starting.** TR6 restarts at the clamped `t` and settles the
  pending `play()` `stopped`, though a run follows (B4's list; the playground's `syncPlay`
  threw instead, run 3's note); SB1 stops the run and remembers it. During the host's
  creation TR6 has no host to seek; the run waiting for it starts at the seeked `t` (the
  reading I2 proposes for AU3). **Handled**; T47 covers `playing` only and is to gain a
  `starting` row, one during a deferred creation. Keeping the pending `play()` across a seek
  instead is part of accepting *B4*, not a new question.
- **I4 `play()` while hidden.** VS2 allows it. A hidden tab gets no animation frames, so CL2
  never reads `running` at a frame: `status` stays `starting` and `play()` unsettled while the
  sound may play, if the context runs hidden (H2's question). **Known limit**: the apps' UIs
  (Phase 6 stage 6.3, Phase 9 stage 9.4) decide whether anything can call `play()` while
  hidden, and Android's background is Phase 9 stage 9.5's.
- **I5 `dispose` during an await** (the host's creation, `play()`, `stats()`, a pending
  frame's compile). DP2 (T40, T75). **Handled.**

**Documents and edits.**

- **I6 A document closed, replaced, or restored while playing or mid-scrub.** DO1 (stop as
  TR4, end the scrub without a restart, SB5, settle `play()` `stopped`, `t` 0, then the new
  plan and one render) and DO2 (T59, T64, T65, T98). After Close the canvas keeps the last
  picture, the engine having no message to clear its plan: Q5.53 (a), the app hides it.
  **Handled.**
- **I7 A read-only project.** ED5: it plays, seeks, and scrubs; the controller calls no store
  action that edits, and the store refuses them anyway (5.1's RO2) (T81). **Handled.**
- **I8 Transient revisions during a gesture while playing.** RV2 coalesces them to one plan per
  frame, RV4 sends them, ED1 keeps the run; the picture follows at the next render. The sound
  follows through `setPlan` alone (ED2): a revision that changes a segment's source frames (a
  trim of the clip under the playhead, a drag that moves it) may be heard as a gap of up to one
  fill (PL2), and each such plan may make another, so a drag across the playhead can sound
  broken for its length (T17, T61, T62, T91). **Known limit**, as the 2026-12-16 criterion
  accepts it (PL2); a gapless path would be an `audio` change, planned nowhere, for the user
  to place if wanted.
- **I9 Undo or redo while playing.** ED4: edits, not document changes (T61); an undo during a
  gesture cancels it (5.1's store), one new plan. **Handled.**
- **I10 A speed change under a playing clip.** An edit: ED1, ED3 if the duration changes,
  ED2's gap (PL2) for its sound; the frame source seeks to the new source times, and the
  frames it is late for are counted (`holds`, `late`; RQ5, RQ7), never reported (DG4).
  **Known limit**, as I8.
- **I11 A render in flight when the plan changes.** The engine worker handles its messages in
  order, one at a time (`engine-worker.ts`'s queue), so the render in flight is drawn from the
  old plan and every render posted after the `plan` message from the new one (RV5). Playing,
  the old revision shows for one frame and the next corrects it: **handled**. Paused, RV6
  asks for one render at the same `t`, which waits as RQ2's pending request; when the old
  plan's `frame-ready` for that `t` comes, RQ2 drops the pending request as "the time just
  answered", so **the new plan is never drawn** until the next command. **A defect in RQ2 as
  written** (it compares times only). *Proposed for finalisation:* a request made after a
  `plan` post is never dropped as answered by a render posted before it; T9 and T19 gain that
  case (an edit while paused with a render in flight at `t`). Handled once amended.
- **I12 The plan becomes empty (the last clip removed).** Playing: ED3 and TR8 end the run at
  the next frame (`t` ≥ 0 = `duration`), `ended`, `t` 0; the next `play()` is refused
  `empty` (TR10, Q5.52 (a)). Paused: RV6 clamps `t` to 0 and draws the background (I14).
  **Handled.**
- **I13 A plan shorter than the playhead during playback** (Q5.39 (d)). ED3: the run ends at
  the next frame; a longer plan plays on past the old end (T63). **Handled.**

**The end and the duration.**

- **I14 The playhead exactly at the end.** `renderFrame` draws the visual segment with
  `start ≤ t < end` (`render-frame.ts` line 103), so at `t = duration` no layer covers the
  frame and the project background is drawn. TR8 posts nothing at `duration`, so a run that
  ends leaves its last frame on screen (Q5.40 (a)'s "the playhead staying there"); but every
  later render at the end draws the background: RV6 after an edit while `ended`, EP1 when the
  view re-attaches (a remount), TR5's seek to or past the end (clamped), and SB2's scrub to
  the end. The picture at the end so depends on how the playhead got there. **Question
  Q5.59** (§5).
- **I15 A huge duration, and the clock's duration argument.** TR3 starts every run with
  `Number.MAX_SAFE_INTEGER` (Q5.39 (d)); the clock uses the duration only to clamp and compare
  (`preview-clock.ts` lines 138, 144, 169), so its own `ended` is never reached, and
  `mixFrameAt` of any time a plan can hold stays a safe integer. The end is TR8's (T43 pins the
  argument, T49 the end). **Handled.**
- **I16 The end crossed between two frames, or reached at the display instant first.** TR8: the
  end is taken from the reading at now; a display-instant reading past the end while now is
  not counts a `hold` and posts nothing (T7, T49). **Handled.**

**Assets, the engine's answers, and prepared audio.**

- **I17 An asset missing, or refused by the decoder, during playback.** Not a skipped frame:
  the engine draws that layer as the project background, answers `frame-ready`, and posts
  `source-unavailable` (`reason` `none`, `error`, or `invalid-frame`) once per asset and reason
  until the next plan (`messages.ts`). DG3 reports it as `engine:source-unavailable:<assetId>`;
  each new plan (each edit) re-arms the engine's once, and the store replaces the diagnostic
  by its key (5.1's ST9), so a drag adds none. Its sound is the feed's issue (FE2) and 5.1's
  FI rules. RQ1 bounds the requests against a refused video to one (G46). **Handled**;
  relinking is Phase 8's (ADR-0005).
- **I18 Each `FrameSkipReason`.** `messages.ts` line 13 has four:
  - `not-initialised`: a render before the view's `init`, or after `webgl2-unavailable`; the
    worker also posts an `invalid-message` diagnostic for each. Playing, every frame posts at
    the same or a later `t` (RQ5) and is skipped, the diagnostic replaced by key, the sound
    going on with no picture. **Known limit**: no rule pauses when nothing can be drawn;
    what the user sees is Phase 6 stage 6.1's (`webgl2-unavailable`) and stage 6.3's. PG4
    attaches the view's worker after its `init` (C10 confirms the order).
  - `no-plan`: unreachable: EP1 and RV5 post the plan before any render, and without a
    document nothing is posted (DO2). **Handled.**
  - `context-lost`: I19.
  - `error`: a `render-failed` diagnostic and a skip; playing, RQ5 asks again at each frame,
    so a time that always fails freezes the picture while the sound plays on, the diagnostic
    replaced each frame. **Known limit**; Phase 6 stage 6.3 shows it.
- **I19 The engine's context lost during playback, or while paused.** The worker forgets its
  targets, posts one `context-lost` diagnostic, and skips every render until the browser
  restores the context; the restoration is silent, `context-restored` being posted only after
  the first render that succeeds (`engine-worker.ts` lines 69 to 78, 162 to 165). Playing, RQ5
  asks at every frame, so the first frame after the restoration redraws (T5): **handled**.
  Paused, one skip frees the slot and nothing asks again, so the canvas stays empty until the
  next command: **question Q5.60** (§5). The two diagnostics have different keys under DG3,
  so `engine:context-lost` stays listed after `engine:context-restored`: **known limit**,
  Phase 6 stage 6.3 decides what is shown.
- **I20 The engine worker restarted or the view remounted** (React's StrictMode, a view made
  again). EP3 and EP4 detach the old port and free its slot; EP1 posts the plan and one render
  to the new one (T67, T69, T70). **Handled.**
- **I21 An asset whose prepared audio is not ready.** FE2 passes the feed's `not-prepared` to
  the session, whose FI2 submits the job and FI3 calls the host's `reopen` when it is done;
  until then that segment is silent, the picture unaffected and the run not paused (T83,
  T94). The job's decoding competes with playback's for the processor; the frames that cost
  are counted (RQ7). **Handled.**
- **I22 A video with no audio track.** `core` gives it no audio segment (`audio-segments.ts`,
  `videoSegments`: none when the asset's `metadata.audio` is undefined, nor when its audio is
  disabled), so no feed reads it, no issue is raised, and no job runs; this settles 5.1's *K*
  item 13. **Handled.**

**The audio context.**

- **I23 A context not at 48 kHz.** AU2: closed, no host, silent `wrong-sample-rate`, one
  diagnostic, the `'system'` clock (T24); a `createContext` that throws for the option is
  Q5.55 (a) (T39). **Handled.**
- **I24 The autoplay policy.** AU1 creates and resumes the context inside the click (T54,
  T90). A `play()` called outside a gesture (a shortcut handled after an await, a test hook)
  leaves the context suspended, the host's `play()` answers `unsupported` after 1 s, AU5
  retries three times (G16), and then the sound is silent `unsupported` **until `dispose`**
  (B3), the host closed: a later real click cannot bring the sound back, and neither can a
  slow resume that ran past AU5's four tries. **Question Q5.61** (§5).
- **I25 The context suspended or interrupted during a run** (the operating system, another
  app taking the audio focus on Android, a call, a device switched, Chrome suspending it).
  **No rule covers it.** The clock holds while `context.state` is not `running`
  (`preview-clock.ts` line 173, fallback `context-not-running`), so `status` goes back to
  `starting` (CL3) and the picture stops; after the hold limit (2 s) the clock falls to
  `'system'` for the rest of the run (FB2, FB3; CL4 restarts nothing), so the picture moves
  again while the sound is silent, or plays unfollowed if the context comes back by itself.
  AU5 covers only `host.play()`'s answer at a run's start, HR a host's `failure`, and nothing
  calls `resume()` during a run; the next `play()` from a click resumes it (AU1) and runs on
  the audio clock again (the clock's `start` resets its mode). **Question Q5.62** (§5), a
  rule gap.
- **I26 The output device changed.** If the context follows the new default device (Chrome's
  behaviour is not checked here), its `outputLatency` changes; the clock subtracts the latency at each read and never reads
  earlier than before, so a longer latency is a short hold (CL3) and a shorter one a jump
  forward, the frames between not posted (RQ9). A stall past the hold limit falls to
  `'system'` for the run, as I25. **Known limit**; Phase 6 stage 6.4 (Electron) and Phase 9
  stage 9.5 (a device) run the sync pattern again.
- **I27 `outputLatency` reading 0 for about the first 0.5 s** (§7, *Traps*, seen under
  Playwright's `--mute-audio`; whether unmuted Chrome does so is not checked). The clock's
  heard time is then early by the device's latency, so the picture leads the sound by that
  latency (not measured here) for the first half-second after a context is made.
  **Known limit**; no rule; Phase 9 stage 9.5's sync check on a device.
- **I28 A slow priming.** A seek's or a resume's priming (SK3, 1 s of read-ahead) that takes
  longer than the hold limit (a slow disk, a prepared-audio job holding the processor) falls
  to `'system'` for the whole run (FB2, FB3), the sound then unfollowed; the next seek or
  `play()` restarts on the audio clock. **Known limit**; Phase 9 stage 9.5 measures it on a
  phone.
- **I29 Microphone and permissions.** None: playback records nothing and needs no permission,
  adapter, or IPC channel (Q5.28 (a)). **Handled.**
- **I30 Safari and Android's WebView.** Safari is not among the product's platforms (Electron
  on the desktop and Android, `AGENTS.md` *Project*). Android's WebView is not checked here:
  the gesture (AU1), the host's transport without cross-origin isolation
  (`chooseMixTransport` falls back to a `MessagePort`; whether the Capacitor WebView is
  isolated is not known), `visibilitychange` when the app goes to the background (VS1), and
  an `interrupted` context state on losing the audio focus (I25). **Known limit**; Phase 9
  stage 9.5 (H's proposal 1 moves the gesture's check there and to Phase 6 stage 6.4).

**Visibility, power, memory, and the session.**

- **I31 The page hidden and shown.** VS1 pauses, VS2 resumes nothing, PG3 wires it (T66, T99,
  H2). While a host exists, FE1's poll goes on through `setTimeout`, which Chrome throttles
  in a hidden tab (to 1 s and more; 5.1's *K* item 14): issues and failures are read late
  while nothing plays. **Handled**; the throttled poll a **known limit**, harmless; Electron's
  background throttling is Phase 6 stage 6.1's.
- **I32 Power.** No `KeepAwake` hold during preview (Q5.28 (a)), so a long preview may let the
  screen sleep (on Android the app is then hidden, and VS1 pauses). **Known limit**; Phase 6
  stage 6.3 or Phase 9 stage 9.5 if the user wants it (Q5.28 (b)).
- **I33 Memory during a long play.** One render in flight (RQ1); the frames are cached by
  `media`'s frame source, clamped to 5 per decoder over 2 decoders within a soft 64 MiB budget
  with a floor of three frames a slot (Phase 3 stage 3.3); the controller keeps one plan (B3)
  and the last 8 round trips and intervals (RQ6); `core`'s compiler keeps one plan per
  revision in a `WeakMap`, so the plans of revisions still in the history (up to 100) stay
  while they do. Nothing the controller holds grows per frame. **Handled**; device memory is
  Phase 9 stage 9.5's (Phase 3 Q3.25). Whether the host's anchor list (`anchors()`) is bounded
  over a long run is not checked (*K*).
- **I34 Two controllers on one session.** Nothing prevents it (*B4* has no registry). Two would
  each subscribe and compile, each make a context and a host, each register a reopen target,
  and report the same diagnostic keys over each other; HR3's limit is "per session" only with
  one. PG1 makes one, and Q5.56 (a) keeps one at a time. **Known limit**; the desktop and
  mobile apps make one (Phase 6 stage 6.3, Phase 9 stage 9.4).

**Known limits of stage 5.2** (for the user to confirm; each with the stage that picks it up):
*(Accepted 2026-12-22 with the plan, each placed as written.)*

- I4 `play()` while hidden stays `starting`, its sound possibly playing: Phase 6 stage 6.3,
  Phase 9 stages 9.4 and 9.5.
- I8 and I10 an edit that changes source frames during playback may be heard as a gap of up to
  one fill (PL2), repeated over a drag: as the 2026-12-16 criterion accepts; planned nowhere.
- I18 nothing drawable (`not-initialised`, a time that always fails `error`) plays sound with no
  picture and does not pause: Phase 6 stages 6.1 and 6.3.
- I19 `engine:context-lost` stays listed after `engine:context-restored`: Phase 6 stage 6.3.
- I26 an output device change, and I28 a slow priming, can leave a run on the `'system'` clock:
  Phase 6 stage 6.4, Phase 9 stage 9.5.
- I27 the picture leads by the output latency for the first 0.5 s of a context: Phase 9 stage
  9.5.
- I30 Android's WebView unchecked (gesture, transport, background, `interrupted`): Phase 9
  stage 9.5.
- I31 the feed poll throttled in a hidden tab: harmless; Electron's throttling Phase 6 stage
  6.1.
- I32 no `KeepAwake` during preview: Phase 6 stage 6.3 or Phase 9 stage 9.5, if wanted
  (Q5.28 (b)).
- I34 two controllers on one session are not prevented: Phase 6 stage 6.3, Phase 9 stage 9.4.
- *(Added 2026-12-23, Q5.70 (a), *K* K51 shape 3; for the user to confirm at P.)* T90's
  shared-page case (`playback-controller.spec.ts` :521) can answer `play()` with the clock's
  `mode` `'system'` under heavy CPU starvation: the clock's 2 s hold limit falls back to the
  system clock by design (reproduced 9 of 24 under 13 CPU burners and 2 workers, 0 of 15
  under 6, 0 of 120 loaded diagnostic starts). A known load flake like Phase 3 G65: the
  assertion stays; a failing run is re-run and both runs reported; planned nowhere.
  *(Superseded 2026-12-23 by Q5.71 (a) for this shape, *K* K52: it is the cold start of a
  fresh page at ordinary full-run load, not a heavy-load flake; T90 is warmed up first and the
  cold start gets its own case per transport. Q5.70 (a)'s rule, re-run and report both runs,
  still holds for shapes seen only under load, as the items below.)*
- *(Added 2026-12-23, *K* K50; for the user to confirm at P.)* T91's window of about 150 ms
  around an edit can catch one of Chrome's jump-anchor pairs on Windows (remediation 1's run
  N2: :564 shared, around the shorten edit): the window and the assertion unchanged; a failing
  run is re-run and both runs reported; whether the pairs occur on a device is Phase 9 stage
  9.5's (K50).
- *(Added 2026-12-23; for the user to confirm at P.)* Phase 3 G65: Google Chrome launched
  under load can still abort a first navigation or fail a run beyond the retrying helper:
  re-run, both runs reported, nothing loosened, the worker count unchanged; planned nowhere.
- *(Added 2026-12-23, from remediation 2's run H2; a candidate, for R and P to confirm.)*
  `preview-clock.spec.ts` :673 on the shared page, the sync pattern's clock-rate shape (a
  Phase 4 assertion ported unchanged by C12): seen in C14's headed run ("flashes with no white
  frame answered, or no beep heard", got `[15]`) and in remediation 2's headless H2 ("the
  clock advanced 9983.3 ms in 10004.9 ms", a rate error of 0.00215 over the 0.002 tolerance),
  each with :1171, its consequence; not reproduced in remediation 1's four `preview-clock`
  runs, nor in remediation 2's R1, H1, H3, and HD. A known load flake candidate like G65: the
  assertion and its tolerance unchanged; a failing run is re-run and both runs reported;
  planned nowhere unless R or P finds otherwise.
  *(2026-12-23, C14 re-run 3 at `816f684` (*K* K55): **recorded as a known load flake**, no
  longer a candidate, for the user to confirm at P under Q5.74 (open, recommended (a)).
  Three sightings since C12 in about ten full runs, never in a run of the file alone, each
  passing on a re-run: (1) C14's headed run at `21c3f8a`, the flashes shape (got `[15]`);
  (2) remediation 2's headless H2 at `24dc182`, a rate deviation of 0.00215; (3) C14 re-run
  3's headless run at `816f684`, "the clock advanced 9940.5 ms in 10010.5 ms", a rate
  deviation of 0.00699; each against the 0.002 tolerance, with :1171 as its cascade. The
  deviations vary from 0.2 % to 0.7 %, so it is not a fixed offset. The assertion is Phase
  4's, ported unchanged by C12 and never loosened; Phase 4's gate had it clean in three
  headless runs and one headed, with the old *Play in sync* driver. A failing run is re-run
  (the file alone) and both runs reported.)* *(2026-12-23: **Q5.74 answered (a)** by the
  user: accepted as a known load flake; the assertion and its tolerance unchanged; a failing
  run is re-run once, the file alone, and both runs reported; P records the user's
  confirmation.)*
- *(Added 2026-12-23, Q5.75 (a), R re-check 2, *K* K56; for P to confirm with the user and to
  write into architecture §6 and §14.1.)* **The listener contract and its known limits.**
  Listeners of the controller (`subscribe`) and of the session store must not call controller
  commands synchronously from within a notification; they defer (a microtask or the next
  frame). ER6 and ER7 stay as hardening for the cases they cover (commands, frames, audio
  events, and plan clears, for the controller's own listeners). Known limits of stage 5.2,
  each reproduced by R in Node (`zz-e.test.ts`, *K* K56), a session-store listener calling a
  command synchronously on a diagnostic the controller reports inside its work
  (`reportDiagnostic`):
  - E1: a `pause()` on `playback:play-failed` (AU5's retire): `starting` → `paused` →
    `starting`, renders posted after the pause (marked blocking in the Reviewer's draft,
    accepted by the user).
  - E1b: a `dispose()` on the same: `starting` after `dispose`, `clock.start` called, a
    notification `paused` → `starting` (DP1, DP3).
  - E2: a `pause()` on `playback:host-failed` (a poll failure with a recovery): the pause
    undone, the run goes on, renders after it.
  - E2b: a `dispose()` on the same: `startFeeder` and `createHost` after `dispose` (closed
    later), `starting`.
  - E3: a `seek()` on `playback:host-failed`, then `dispose`: 3 hosts, closes `[1, 0, 1]`, a
    host and a feeder never closed (DP1).
  - E10: a `dispose()` on the gesture refusal's diagnostic (a wrong sample rate) inside
    `play()`: `play()` never settles; `starting` after `dispose`.
  - E11: a `pause()` on `playback:host-unavailable` (`startFeeder` throwing inside `play()`):
    `play()` throws a `TypeError` (ER6's "never throws").
  - E12: a `beginScrub()` on the retire's diagnostic: `playing` with `scrubbing` true (*B3*,
    SB1).
  - Notes, unchanged: N3 (a listener removed during a delivery is still called, as 5.1's
    store), N5 (a listener toggling `play`/`pause` loops without bound), N6 (`getState()` in a
    listener answers the later state), N7 (a listener's `seek` on `documentChanged` posts one
    render against the old plan), N9 (O4's residual: a stale `unsupported` leaves the live
    run silent until the next run), and E5 (a `reportDiagnostic` that throws inside the work:
    one unhandled rejection, the retire half done; pre-existing).
  The trigger is latent: no store listener in the playground calls a playback command today
  (`app.tsx`:102, a React read; `mix-preview-check.ts`:456; the recovery panel). Revisited in
  [Phase 6](phase-6-desktop-shell.md) stage 6.3, when the UI's subscription hooks over
  `useSyncExternalStore` exist.

**Amendments proposed for *C* and *D* at finalisation** (not made here): RQ2 not to drop a
request made after a `plan` post (I11; T9, T19); AU3's waiting run started only while
`starting`, at the `t` of that moment (I2, I3; T25, T47). Each question below adds a rule
only once answered.

**Questions this part added** (§5, open): **Q5.59** the picture at the end (I14); **Q5.60**
the canvas after a context loss while paused (I19); **Q5.61** the sound after AU5's retries run
out (I24); **Q5.62** the context suspended during a run (I25).

### J. Not in this stage (accepted 2026-12-22)

What stage 5.2 deliberately does not do, each with its reason and the stage, phase, or question
that owns it, so that no later reader takes it as covered. Written under the recommended
answers, as *B* to *I* are. An item marked **(proposed)** is a choice the user accepts with the
plan; the rest restate a placement already recorded (a §3 criterion, a roadmap stage, or an
answered question). Code read for this part at `23b7c91`: `core`'s `edit-plan/layers.ts` and
`audio-segments.ts`, `engine`'s `passes/index.ts` and `render/render-frame.ts`.

**Export (stages 5.3 and 5.4).**

- **The export controller**, its worker, `renderFrame` into `VideoEncoder`, the export
  worker's use of the mix feed and the mixer in step (`fill` then `mix` per chunk, one plan for
  the whole export), what a fill's issue or a non-zero `mix` count does to an export, one export
  at a time (Phase 3 G2), every writer closed or aborted (G50), and **`KeepAwake` held during
  export** (G12): [stage 5.3](phase-5-playback-and-export.md#53-export-controller) (§3). This stage compiles only in
  `'preview'` mode and opens no writer.
- **Export presets**, the capability profile's re-probe for them (G37, G43), export waiting for
  prepared audio, and **the export smoke tests and their command**:
  [stage 5.4](phase-5-playback-and-export.md#54-export-presets-and-smoke-tests); in Electron, Phase 6 stage 6.4.
- **What playback does while an export runs** (paused, refused, or left alone), and whether a
  read-only project's export (Phase 6 Q6.6, §7 *Decisions already made*) needs anything of the
  controller: stage 5.3's plan, written after this plan is accepted (Q5.58 (a)). **(proposed)**

**The product's UI (Phase 6, Phase 9, the Designer).**

- **The Preview, the Transport bar** (its **Play button**, previous and next, the time readout,
  the **scrub bar**), the **Storyboard view**, the timeline, the **Editor strip** that scrubs on
  Android, keyboard shortcuts (architecture §14.1), and every name, look, and
  wording of a playback control: [Phase 6](phase-6-desktop-shell.md) stage 6.3 (desktop),
  [Phase 9](phase-9-android-app.md) stage 9.4 (Android), and the Designer's
  [UI vocabulary](../../.github/instructions/ui-vocabulary.instructions.md); the apps' React
  hooks over the controller (Q5.6 (d): no React in `app-state`). This stage gives the commands
  and the state (*B3*, *B4*) only.
- **The playground's `Play movie` control** (`Pause movie` while starting or playing; *F*'s
  C10) and its hook `moviemakerPlayground.playback` (C11) are **test surfaces**, as 5.1's
  recovery panel is: they make the gesture for `play()` and drive the specs and H2, H3; their
  labels are not UI vocabulary names, and the stepper's *Play* beside it stays the decode check
  (Q5.48 (a)). The Designer is not asked to name them.
- **What the user sees of a refusal, a silence, or a diagnostic** (`playback:*`, `engine:*`; a
  Notice, a badge, nothing), and the plan's own diagnostics: Phase 6 stage 6.3 and Phase 9 stage
  9.4 (Q5.45 (a)); the canvas after Close (Q5.53 (a)) is the app's view, Phase 6 stage 6.3.
- **The Preview quality menu** (Auto, Full, Proxy) and proxies: no proxy is generated or chosen
  here (architecture §9, §12); Phase 8 stage 8.12 on the desktop and the Android phases.

**Playback features the stage leaves out.** None is in the specification; each, if wanted, is
a product decision for the user, placed nowhere until then.

- **A playback speed control** (preview faster or slower), **looping** (Q5.40 (a): stop at the
  end, no loop in the skeleton), and **in and out points for previewing a range**: not
  specified; planned nowhere. **(proposed)**
- **Audio while scrubbing** (a scrub sound): Q5.36 (a) keeps the audio silent during a scrub;
  planned nowhere. **(proposed)**
- **A master volume or mute for preview**: none; the **mute buttons** and **track volume** of
  the UI vocabulary's track headers belong to the timeline, Phase 8 stages 8.9 and 8.15.
  **(proposed)**
- **Hardware media keys, the Media Session API, and lock-screen or notification controls**:
  not specified; planned nowhere; on Android with Phase 9 stage 9.5 if the user wants them.
  **(proposed)**
- **Background audio**: under Q5.42 (a) playback pauses when the app is hidden and does not
  resume (VS1, VS2); playing on in the background or behind a locked screen is not planned;
  Android's background behaviour is Phase 9 stage 9.5's (architecture §13.3). **(proposed)**
- **`KeepAwake` during preview** (I32): not held (Q5.28 (a)); Phase 6 stage 6.3 or Phase 9
  stage 9.5 if wanted (Q5.28 (b)). **(proposed)**
- **A gapless sound across an edit that changes source frames** (I8, I10; PL2's gap of up to
  one fill): an `audio` change, planned nowhere. **(proposed)**

**What plays and what does not (the plan as `core` and `engine` give it at `23b7c91`).**

- **Plays:** photo and video clips with orientation, Pan & Zoom, and fit; the crossfade and Zoom
  In — Center; the music track; a video's embedded audio at its stored speed (I10); and
  **narration clips** already in a project, which `core` compiles into audio segments
  (`audio-segments.ts`) and the mixer mixes like music. No command of the eleven adds a
  narration clip, so only a project file or a test fixture has one.
- **Does not draw text:** `core` compiles captions into `CaptionLayer`s and text clips into
  `text` layers (`layers.ts`), but the engine's caption overlay passes the picture on unchanged
  (`passes/index.ts`) and a `text` layer is drawn as its background colour alone
  (`render-frame.ts`, `drawLayer`). Text layout, the `fonts` package, captions, and text
  presets: [Phase 8](phase-8-feature-widening.md) stage 8.7 (architecture §8.5). The controller
  needs no change for them: they arrive through the plan.
- **Not mixed:** ducking (`audio-segments.ts`: "Ducking is not compiled (G7)"): Phase 8
  stage 8.9. Keep pitch (`preserve`) and the speed controls: Phase 8 stage 8.8. Every other
  preset family: Phase 8 stages 8.3 to 8.6. No preset is added or changed here.

**Platforms.**

- **Electron:** its shell, adapters, IPC (none added, Q5.28 (a)), one-window rule, background
  throttling (I31), and the controller in its renderer: Phase 6 stages 6.1 to 6.3; **the gesture
  check in Electron's renderer** (R's DR4 note) and the sync pattern run again there (I26):
  Phase 6 stage 6.4, moved under Q5.32 (a) (*H*, proposal 1). **(proposed)**
- **Android:** the Capacitor app, its adapters, permissions (none, I29), the WebView's
  gesture, transport, background, and `interrupted` context (I30), the A/V offset on a device
  (I27), slow priming (I28), device memory, and seek latency: Phase 9 stages 9.4 and 9.5; the
  gesture check moved there under Q5.32 (a). Phase 7 continues alongside. **(proposed)**
- **The hidden tab outside Chrome on Windows** (Electron, Android): narrowed under Q5.42 (a)
  (*H*, proposal 2); H2 records what Chrome does, for Phase 9. **(proposed)**

**Sessions, documents, and assets.**

- **Two documents, two windows, or two controllers on one session** (I34; 5.1's Q5.22 (a)):
  one controller per session, made by the app; Electron's one-window rule is Phase 6 stage 6.1,
  the apps' single controller Phase 6 stage 6.3 and Phase 9 stage 9.4.
- **Relinking** a missing or changed asset (I17): [Phase 8](phase-8-feature-widening.md)
  (ADR-0005); here a missing asset draws as the project background and its sound is the feed's
  issue.
- **The playhead in the store** (Q5.18 (b)), a schema change, a new adapter interface, entry
  point, dependency, configuration change, or ADR: none (Q5.28 (a), Q5.29 (a), Q5.30 (a)).
  **(proposed)**
- **No change to `core`, `engine`, `audio`, `platform`, or a source file of `media`** (PD2,
  *G*): the end picture (Q5.59 (a)), the canvas after Close (Q5.53 (a)), and a lost context
  while paused (Q5.60 (b)) are handled in the controller; a gapless edit (above) and a message
  to clear the engine's plan are planned nowhere. **(proposed)**

**Documents and the user's open items.**

- **The architecture (§10.3, §14.1), the glossary, the test instructions, the roadmap, and
  `AGENTS.md`:** updated by P from what landed, after the gate, never by a session (*F*). The
  specification is not edited by this stage.
- **Stage 5.1's three items left for the user** (§7, *Do next* (2)): the specification §1 draft
  under Q5.19 (approve, amend, or reject; not applied), 5.1's *K* item 17 (a newer-schema
  recovery copy restored read-only and replaced by New and an edit without a prompt), and R's
  re-review's two small items (`recovery.ts`'s untested `recorded = undefined`; T10, the first
  write after start-up removing the record for the same file). This plan neither decides nor
  needs them; no session of stage 5.2 touches `app-state`'s document, autosave, or recovery
  code beyond *B8*'s two type changes. They are not recorded at the head of this plan.
  *(Decided 2026-12-22 by the user, as recommended: stage 5.1's *Result*, "Decisions on the
  carried items".)*
- **The decode benchmark and Phase 7's prototypes:** the benchmark is only type-checked after
  the stepper's rename (H-13), not run; the prototypes are untouched.

**Items the user accepts by accepting the plan** (each marked **(proposed)** above): *(accepted
2026-12-22 with the plan)* playback
during an export left to stage 5.3's plan; a speed control, looping, and preview ranges planned
nowhere; no scrub sound; no preview volume or mute; no media keys or Media Session; no
background audio; no `KeepAwake` in preview; no gapless edit; the Electron gesture and sync
checks moved to Phase 6 stage 6.4; the Android checks to Phase 9 stages 9.4 and 9.5; the hidden
tab checked in Chrome on Windows only; no schema, adapter, entry point, dependency,
configuration, or ADR change; no change outside `app-state` and the playground but C9's fixture.
No question is added by this part.

### K. Not checked, and conflicts between documents and code (2026-12-22)

Gathered from the notes of every run that wrote parts *B* to *J*, and from the stage's text,
§5, and the code at `23b7c91`, in one list. Each item is either something the plan relies on
without having verified it (what was not checked, and who checks it and how), or a conflict
between two documents or between a document and the code (both sides quoted, which side the
plan follows under `AGENTS.md` *Precedence*, and who resolves it). Each is marked:
**resolved by run 11** (a defect inside this plan; the Planner's next run edits the part named
before the plan is offered for acceptance), **for the user** (a question in §5), or **known and
accepted** (stated here, accepted with the plan). No item sets the specification against the
architecture or an ADR: the specification says nothing of the transport's behaviour beyond what
stage 5.2's text already carries.

*(2026-12-23: items K46 to K56 were added after the plan's acceptance, from the sessions,
the gate, and the reviews, at the end of the list under *Not checked*, in number order; the
last, K56, records R re-check 2, closed with notes by the user's Q5.75 (a).)*

**Defects inside the plan.**

- **K1 RQ2 drops a paused request after a new plan.** *(I11.)* RQ2 posts the pending request
  "unless it asks for the time just answered"; after a new plan (ED rules) the time just
  answered was drawn from the old plan, so a paused redraw at the same time is dropped and the
  edit is not shown. **Resolved by run 11:** RQ2 gains "or the plan has changed since that
  answer"; *D*'s T9 and T19 gain the case.
- **K2 AU3 leaves a pause or a seek during the host's creation unstated.** *(I2, I3.)* AU3 says
  the run waits for the host; it does not say what a `pause()` or a `seek()` made while
  `createMixPreviewHost` is awaited does to the waiting run. **Resolved by run 11:** AU3 states
  it (a pause ends the waiting run, `status` `paused`, the pending `play()` settled `stopped`; a
  seek moves the waiting run's start, as TR6); *D*'s T25 and T47 gain the two cases.
- **K3 B3's lasting silence versus AU2.** *B3*: "once silent for `unsupported` or
  `host-failed` it stays so until the controller" is disposed; AU2 makes `wrong-sample-rate`
  last as well (T29's row: "`wrong-sample-rate` until `dispose`"). **Resolved by run 11:** *B3*
  names the three silences that last, and Q5.61's answer narrows them (K30).
- **K4 B4's `scrubTo` and `RangeError`.** *B4*'s comment says `seek` "Throws `RangeError` for a
  `t` that is not a safe integer ≥ 0"; ER1: "a non-negative safe integer throws `RangeError`, in
  `seek` and in `scrubTo`", tested by T46 (`scrubTo(-1)`, `scrubTo(0.5)`). **Resolved by run
  11:** *B4*'s `scrubTo` comment says it throws.
- **K5 B6 is silent on the host after G16's retries run out.** AU5 closes the host, terminates
  its feeder, and removes its reopen target; *B6* says nothing of it. **Resolved by run 11:**
  *B6* gains the sentence, under Q5.61's answer (K30).
- **K6 "Per session" or "per controller".** Q5.43's row: new hosts "at most 3 times per
  session"; *B6*: `PLAYBACK_MAX_HOST_RECOVERIES = 3; // Q5.43 (a): new hosts per controller`.
  One controller per session (PG1) makes them the same (HR3's note). **Resolved by run 11:**
  *B6*'s comment reads "per controller (one per session, PG1)"; the question's wording stays.
- **K7 PD1's "no DOM global" versus B2's default scheduler.** *(E's R4.)* PD1: the controller's
  files "read no DOM global (`window`, `document`, `performance`, `requestAnimationFrame`,
  `AudioContext`, `Worker`) … *enforced by `pnpm lint`*"; *B2*: "the defaults are the page's
  (`performance.now`, `requestAnimationFrame`)". And lint has no globals rule (*E*, LR5): only
  the imports are enforced; the globals are checked by T82 alone. **Resolved by run 11:** *B2*'s
  `scheduler` becomes required (the playground's wiring, C10, passes the page's), so PD1 holds
  with no exception; PD1's tag reads "imports enforced by `pnpm lint`, globals by T82"; *E*'s R4
  is closed. *(2026-12-22, run 11b: done in *B2* and *E*'s R4; the "see K7" notes run 11a left
  in PD1 and T82 now read as resolved by it.)*
- **K8 PD2 and E versus C9's fixture.** PD2: "no file of `audio`, `engine`, `media`,
  `platform`, or `core` changes in this stage"; *E* says the same of `packages/media/**`; C9
  adds `packages/media/src/fixtures/video-h264-aac-660hz.fixture.ts`, regenerates `index.ts`,
  and changes `fixtures.test.ts` (*G*'s C9 row); *J* already says "no change outside `app-state`
  and the playground but C9's fixture". **For the user** (Q5.57), then **resolved by run 11:**
  under Q5.57 (a), PD2 and *E* name C9's three files as the one exception, no source file of
  `media` changing.
- **K9 C12's file list lacks `playback-hook.ts`.** C12's goal: "what only `sync-check.ts` used in
  `mix-preview-check.ts` and `playback-hook.ts` goes"; its file list names `app.tsx` and
  `mix-preview-check.ts` but not `playback-hook.ts`. **Resolved by run 11:** *F*'s C12 row and
  *G*'s row for `playback-hook.ts` add C12.
- **K10 The browser total, 309 or about 311.** *D*: "292 + 17 = **309 listed** (90 + 22 +
  197)"; *F* and *H*: "about 311 listed, 90 + 22 + 199", C9's fixture adding at least one case to
  each of `media.spec.ts` and `jobs.spec.ts`, which loop over the fixtures. Not checked: how
  many cases each loop adds per fixture, and whether `fixtures.test.ts`'s per-name cases add
  unit tests (its `EXPECTED_NAMES`, lines 10 to 27, lists every name, so C9 changes it).
  **Resolved by run 11:** *D*'s browser totals read "309 plus C9's cases (at least 2)"; C9's
  report gives the numbers, and C14's gate records them.
- **K11 H2 versus Q5.49 (a).** Q5.49 (a) has the sync pattern heard once through the
  controller; *D*'s H2 step 1: "click *Play*. Listen 3 s: the beeps are heard", not the flash
  with its beep (*H*'s item 11 proposes that as a narrowing). H2 also says *Play*, where *F*
  names the playground's button *Play movie*. **Resolved by run 11:** H2's step 1 says *Play
  movie* and asks "each flash seen with its beep: yes or no"; *H*'s item 11 is then withdrawn.
- **K12 Q5.45's row names a session method that is not needed.** The row recommends "a session
  method to report it (a change to *B3*)"; the store's `reportDiagnostic` is already public
  through the session (`publicStoreOf` in `session.ts`; run 2's dated note in Q5.45's *Options*
  paragraph), and *B8* changes only `DiagnosticKind`. **Resolved by run 11:** the row gains a
  dated note, "no session method: `reportDiagnostic` is public; only `'playback'` is added".
- **K13 Q5.55 has no rule.** Q5.55 (a) (a port that throws: the audio's throw a silence
  `unsupported`, the engine's rethrown) is tested by *D* but has no rule beside ER4 ("The
  audio's rejections"). **Resolved by run 11:** *C* gains ER5 under Q5.55 (a), mapped in *D*
  and placed in *F*'s C5 and C7 rows.
- **K14 A seek while `starting` settles the pending `play()`.** TR6: "a pending `play()`
  settles `stopped`" while the run restarts; the playground's `seekSyncPlay` threw on a seek
  while starting (`sync-check.ts`, line 346: "the run has not started yet"), and
  `preview-clock.spec.ts` seeks only once the clock has passed 1 s (`untilTime`, line 786),
  so no assertion depends on either. **Known and accepted** (proposed): a caller learns of the run's
  start from `subscribe`, not from the first `play()`; the user may instead ask for the pending
  `play()` kept until the restarted run plays (a change to TR6 and *B4*).
- **K15 The plan's bookkeeping.** The heading paragraph's counts (83 rules in 17 groups, T1 to
  T99, H2 and H3, C1 to C14, Q5.27 to Q5.62) do not yet include K1, K2, K13, Q5.60's and
  Q5.62's rules (*I*), or Q5.63 (K22). **Resolved by run 11:** after its edits, the Planner
  recounts the rules, the tests and their unit and browser totals, and the questions, and
  updates the heading paragraph, *C*'s tag table, *D*'s mapping, and *F*'s placement table.

**Conflicts between documents, and between documents and the code.**

- **K16 "The app creates the preview host" versus Q5.31 (b).** The criterion moved from 5.1
  (2026-12-16): "the app creates the preview host as the playground does … and
  `createMixPreviewHost({ context, workletUrl, feeder })`"; Q5.16 (b) moved "the host's creation
  and its recovery by a new host" to this stage, and Q5.31 (b) has the controller call
  `createMixPreviewHost` from the app's factories. Both are design-document text; the plan
  follows Q5.31 (b), the later decision, and *H*'s item 8 offers the reading. **For the user**
  (Q5.31, *H* item 8).
- **K17 "The context and the worker are the app's" versus DP1.** The same criterion: "The
  context and the worker are the app's: the host's `close` leaves both"; architecture §10.4:
  "The context and the feeding worker are the app's."; DP1: `dispose()` "closes the host,
  terminates the feeder, and closes the context". The host's `close` still leaves both (HR4),
  but the controller, not the app, ends them. The architecture beats this document, so the plan
  departs from §10.4 only if the user accepts Q5.31 (b); then the Planner amends §10.4 at P
  ("the context and the feeding worker are their owner's: the app's, or the playback
  controller's from the app's factories"). **For the user** (Q5.31, *H* item 8).
- **K18 Architecture §10.3 versus the criterion on a plan without audio.** §10.3: "When there
  is no audio, the clock still runs from the `AudioContext` (the processor mixes silence); given
  no audio at all it runs in `'system'` mode"; the criterion: "given `{ audio: { context, host }
  }` when there is audio and nothing for a plan without audio (`'system'` mode)". The plan
  follows the architecture, which beats this document: Q5.46 (a) keeps `'audio'` mode once a
  context exists and reads the criterion's "a plan without audio" as "no host" (no `audio`
  ports, a refused creation). **For the user** (Q5.46, *H*'s amendment of the criterion).
- **K19 Architecture §10.3 versus the stage's text on late frames.** §10.3: "A frame answered
  more than 45 ms … after its time was heard is counted late; no diagnostic reports it yet";
  the stage's text: "a frame late past 45 ms dropped". RQ7 follows the architecture (counted,
  never posted again, no diagnostic); a frame is dropped only when no render can be posted for
  it (RQ4), which is what the playground's driver does. The stage's "dropped" is read as "not
  shown again". **Resolved by run 11:** *H* gains this reading as item 12, for the user's
  acceptance with the others.
- **K20 "Once per revision".** The criterion: the controller "calls the preview host's
  `setPlan` once per revision with that plan object", against coalescing transient revisions
  to the latest plan once per animation frame. **For the user** (Q5.38 (b), *H*'s proposal 6).
- **K21 The stepper "replaced" versus `playback.spec.ts` and the benchmark.** §7 says `play.ts`
  is "also replaced by stage 5.2"; `tests/media/playback.spec.ts` asserts its every-frame
  stepping (Phase 3 Q3.21) through the *Play* and *Pause* buttons, and the decode benchmark
  uses it. The plan keeps it, renamed `frame-stepper.ts` (C8, *H*'s item 7). **For the user**
  (Q5.48 (a)).
- **K22 `preview-clock.spec.ts` reads the clock through `syncPlay.read()`.** The spec reads a
  synchronous clock reading through the hook (`read()`, line 236; after the seek, line 794,
  `toEqual({ t: SEEK_TO_US, state: 'holding', mode: 'audio' })`; after the pause, line 849,
  `toMatchObject({ t: paused.t, state: 'paused' })`), and `sync-check.ts` gives it
  (`read: () => clock?.read() ?? { t: stoppedAt, state: 'paused', mode: 'system' }`, line 409).
  *B4*'s controller has no synchronous reading of its clock: `getState()` has `status` and `t`
  (no `holding`, no `mode`), and `stats()` is a promise whose `clock` is the clock's statistics,
  not a reading; the seam that holds the clock is internal (LR4). So D6's "every assertion as
  written" cannot hold under *B* as written. **For the user:** new **Q5.63**.
- **K23 The engine worker is the view's.** `engine-view.tsx` owns the worker and its request
  IDs (shared with `capture` and `renderAt`) and posts a `plan` on each prop change; the
  controller needs a page-side port and the IDs (*B7*). **For the user** (Q5.50 (a)).
- **K24 No document identity.** 5.1's `OpenDocument` has no field that tells a New, an Open, or
  a restore from an edit (Q5.47's document change). **For the user** (Q5.51 (a), a change to
  5.1's accepted *B1*, applied by C1).
- **K25 The system-mode Chrome case.** "A plan with no audio plays at the right speed in system
  mode" needs a controller without `audio` ports, which one controller per session (PG1) does
  not give; Q5.56 (b) would drop that browser assertion, a weakening that is the user's alone.
  **For the user** (Q5.56 (a)).
- **K26 The picture at the end.** `engine`'s `render-frame.ts` (line 103) draws a segment for
  `start ≤ t < end`, so a render at `t = duration` draws the background, not the last frame,
  where TR8 leaves the playhead. **For the user** (Q5.59 (a): render at `duration − 1` µs; no
  `engine` change).
- **K27 A context lost while paused.** `engine-worker.ts` restores a lost context silently and
  posts `context-restored` only after a render succeeds, so a paused render skipped
  `context-lost` is never asked again. No rule covers it. **For the user** (Q5.60 (b): asked
  again every 100 ms; *DG3*'s `engine:context-lost` and `engine:context-restored` stay separate
  keys, I19).
- **K28 A context suspended during a run.** No rule covers a context the system suspends after
  the run reached `playing`; `createPreviewClock` holds 2 s, then runs on `'system'`, silent.
  **For the user** (Q5.62 (b): pause as TR4; a rule in *C*'s CL group, a test in *D*).
- **K29 Stage 5.1's three items for the user.** §7, *Do next* (2), alone holds them: the
  specification §1 draft under Q5.19, 5.1's *K* item 17, and R's re-review's two small items.
  *J* says this plan neither decides nor needs them. **Known and accepted:** they stay §7's;
  the Planner carries them into §7's *State* when this plan is accepted.
- **K30 B3's lasting silence versus a later click.** *B3*: silent `unsupported` "until
  `dispose`"; AU5 closes the host after G16's three retries (and AU2 a `wrong-sample-rate`
  context, K3), so no later gesture brings the sound back. **For the user** (Q5.61 (b): the next
  `play()` makes a new feeder and host on the same context for a silence `play()`'s failures
  caused, counted in HR3; not for AU4's refused creation or a wrong sample rate). Run 11 then
  edits *B3*, *B6*, AU5, HR3, and T27 (K3, K5).
- **K31 Q5.49 (a)'s G16 case in Chrome.** Q5.49 (a) lists, in Chrome, "a suspended context
  (G16)"; *H*'s item 3 narrows G16's "with a test" to Node, Chrome taking 0.86 to 1.8 s to
  resume against the host's 1 s, so no case can provoke it on demand. **For the user** (*H*'s
  item 3, accepted with *H*; Q5.49 (a)'s wording stands as the question's).
- **K32 Text, captions, narration, and ducking.** `core` compiles caption and text layers and
  narration's audio segments; `engine`'s caption overlay passes the picture through
  (`passes/index.ts`), and a text layer is drawn as its background colour alone
  (`render-frame.ts`'s `drawLayer`); no command among the eleven adds narration; ducking is not
  compiled (`core`'s `audio-segments.ts`, line 121: "Ducking is not compiled (G7)"). So a project's text plays blank
  and narration plays only if a file holds it. **Known and accepted** (*J*; Phase 8 stage 8.7 for
  text, 8.9 for ducking).
- **K33 *Play movie* is not a UI vocabulary name.** The UI vocabulary's *Transport bar* has a
  *Play button*, a *scrub bar*, and a *Preview quality menu*; the playground's *Play movie* and
  *Pause movie* (*F*, C10) are a test surface, which the vocabulary's `applyTo` (the desktop and
  mobile apps, `ui-kit`) does not cover. **Known and accepted.**
- **K34 T94 compares no samples.** The controller's host has no tap (the tap of
  `mix-preview.spec.ts` sits behind the Phase 4 checks' host, PG7), so in Chrome the feed path is
  checked by its diagnostics and reopen, not by what is heard. **Known and accepted** (H3 hears
  it by hand).
- **K35 Status text left stale by the plan's runs.** The status line under the document's title,
  §2's row for stage 5.2, §7's *State* and its starting prompt, §6's stage log (no line for any
  of runs 1 to 10), `AGENTS.md` *Current phase*, and the roadmap's row for stage 5.2 still read
  as before the plan was begun. **Known and accepted:** updated by the Planner at the plan's
  acceptance, not now.

**Not checked.**

- **K36 Electron's renderer and Android's WebView.** Whether `play()`'s resume in the gesture
  (Q5.32 (a)) and the sync hold there (R's DR4 note): not run in this stage. **For the user**
  (*H*'s move to Phase 6 stage 6.4 and Phase 9 stage 9.5; Capacitor's WebView cross-origin
  isolation, which decides the `SharedArrayBuffer` transport, is 9.4's, `chooseMixTransport`
  falling back to a `MessagePort`).
- **K37 An output device changed during a run.** Chrome's behaviour (a suspension, a new
  latency, nothing) is not known; Q5.62 (b) covers a suspension only. **Known and accepted:**
  a known limit; on Android Phase 9 stage 9.5's device run, on desktop proposed for Phase 6
  stage 6.4's hand checks, placed by the Planner at P.
- **K38 `outputLatency` unmuted.** Playwright launches Chrome with `--mute-audio`, so no spec
  sees a real output path's latency. **Known and accepted:** H2 and H3, on the dev server,
  paste `stats()`, whose clock statistics record `outputLatency` and `baseLatency`; recorded,
  not asserted.
- **K39 `?worker&url` under Vitest in Node** (*E*'s R5). Checked: only `mix-preview-check.ts`
  imports one (line 43), and no Node test loads that file. Not checked: what Vitest does with
  it. **Known and accepted:** T89's wiring module takes the worklet module's URL as a
  parameter (*F*'s C10), so its Node test never imports it; C10's run is the check.
- **K40 The second fixture's size and picture.** Estimated from `video-h264-aac.fixture.ts`
  (79 292 bytes) against Phase 3 Q3.3's 1 MB each and 5 MB in all; the picture the generator
  draws for the new spec not read. **Known and accepted:** C9 reports both, and stops for the
  user if the budget fails.
- **K41 Port 4173.** Whether a Phase 7 prototype or `playwright.fixtures.config.ts` serves on
  4173 while the gate runs: not checked; the specs' `--strictPort` fails the run rather than
  testing another server. **Known and accepted:** C9's generator run and C14's gate run alone.
- **K42 `page.workers()` after a terminate** (T95). Whether Playwright drops a terminated
  module worker at once: not checked. **Known and accepted:** C13 reports; a wait added to T95
  is a test's wait, never a loosened assertion.
- **K43 The engine before `ready`.** `engine-worker.ts` answers a `render` before `init` with
  `frame-skipped` (`not-initialised`) and also `invalid-message`; whether the controller can
  post before the app's view has its `ready` (EP rules) is not settled by reading. **Known and
  accepted:** C7 pins it in T67 to T71, a second answer being ignored by its request ID.
- **K44 `app-session.test.ts`.** Whether C10's wiring changes any of its teardown cases: not
  read. **Known and accepted:** C10 reports; a change to it joins *G*'s C10 row.
- **K45 The test instructions' list of media specs.** Whether *Media tests* names the specs one
  by one, as `AGENTS.md` *Definition of done* step 4 does: not read. **Known and accepted:** P
  (the Planner) reads both and adds `playback-controller.spec.ts` and the counts after the gate.
- **K46 A context closed other than by AU2 or `dispose`.** *(Added 2026-12-22, from C4
  `24a59ef`.)* *B2*'s `createContext` comment says it is called "the first time and after a
  context is closed", but no rule says what the controller does with a context the system or
  the page closed (CL6 leaves `closed` out); C4 does not handle it. **Open, for C6:** C6 reports
  how its `play()` reads a `closed` context; a new rule is the user's. No rule edited.
  *(Note 2026-12-22, C6 `a8ed06e`, by reading: `play()`'s gesture resumes only a context whose
  state is neither `running` nor `closed`, so a `closed` context is ignored: no resume, no pause
  of the run, no new context. Tested only by CL6's case "does not pause a run on a closed
  context". **Still no rule**; for the user, and for R to read. No rule added.)*
- **K47 The Phase 4 fallback case against CL6.** *(Added 2026-12-22, from C12; decided by the
  user the same day.)* `preview-clock.spec.ts`'s case "with the context suspended the clock
  holds, falls to the system clock at the hold limit with t continuous, and stays there"
  suspends the context in a run that has already reached `playing`; under Q5.62 (b) and CL6 the
  controller then pauses, with no hold and no fall, so the case cannot keep its setup and
  assertions together. *H*'s item 3 and D6 said wrongly that D6's fallback case covers the
  suspended context's fall to `'system'`. Options: (a) keep Q5.62 (b) and change the case's
  setup only: the context is suspended **before** the run reaches `playing`, where the clock's
  own hold (FB1) and fall (FB2, FB3) apply (CL3, CL4), every assertion unchanged; (b) reverse
  Q5.62 to (a), dropping CL6 and T103; (c) move the check to the clock's level and drop the
  Chrome case. **Decision of the user, 2026-12-22: (a).** The departure: the case no longer
  checks a suspension mid-run in Chrome; that is CL6's, checked by T103 in Node and by Phase 9
  stage 9.5's device run. Applied as dated notes on Q5.62's paragraph (§5), CL3, CL6, D6, *H*'s
  item 3 (corrected), and *F*'s C12 row. **Known gap, for R:** the pre-`playing` suspended case
  is named by no rule, only inferred from CL3 and CL4 (T103 also checks, with fakes, that a
  suspension while `starting` is not a pause); no rule added.
- **K48 C12's departure 2: the posts before the click.** *(Added 2026-12-22, from C12,
  `9b6ec09`; accepted 2026-12-23, Q5.66 (a).)* The controller draws two pictures at `t` = 0 for the open
  document before *Play movie* is clicked (the document's own draws on attach and open) and
  counts them in `counters().posted`. The page's watch, installed before `arm`, sees them, so
  "renders posted, by the page and by the driver" equals `counters().posted` as written, but
  `expectIncreasing(watched.posts)` failed on `[0, 0, 39839, …]`. C12 changed the input, not
  the assertion: in the pattern and silent cases `expectIncreasing(watched.posts)` became
  `expectIncreasing(runPosts(watched))` and `answeredPosts(watched.posts)` became
  `answeredPosts(runPosts(watched))`, `runPosts` keeping the posts since the click (what the old
  driver-only watch saw). The Coder judged it no weakening; the standing rule is that any
  assertion change stops for the user, so it is **Q5.66** (§5): (a) accept, the watch's order
  is checked over the run's posts; (b) keep `watched.posts` and let `expectIncreasing` allow the
  open document's leading `t` = 0 draws; (c) clear the counters and the watch at the click
  through the hook. Recommended (a). Committed; one revert away. *(2026-12-23: **accepted**;
  the user answered Q5.66 (a): the watch counts the run's posts, `expectIncreasing(runPosts(
  watched))` and `answeredPosts(runPosts(watched))` stand, and posted-equals-counters over the
  whole watch is unchanged. Nothing to revert; R reads it as settled.)*
- **K49 C13's planned assertions with nothing on the page to read.** *(Added 2026-12-23, from
  C13's stopped run at `9b6ec09`; nothing written.)* T93 (the store holds `playback:host-failed`
  with `feeder-failed`) and T94 (the session's `feed` diagnostic once, nothing held or reported
  again after the reopen) read the app store's `diagnostics`, and T90 (no `playing` before the
  first `running` reading) reads a state log; the hook (`playback-hook.ts`, *B10*) has neither,
  `appSession` has only `capabilities()`, the page lists only plan and engine diagnostics, and
  the store is module-private in the built bundle. Host stats or the DOM instead would loosen
  T93 and T94; polling `state().status` against `read().state` at about 10 ms is weaker than a
  log when `playing` lasts under one interval. *F*'s C13 row does not list `playback-hook.ts`,
  so this is **Q5.67** (§5): (a) add `diagnostics()` and `stateLog()` to the hook,
  assertions as planned; (b) `diagnostics()` only, T90 polled; (c) nothing, T90, T93, and T94
  Node-only. Recommended (a). T96, T97, T98, and C10's resize reading need no hook change (D7's
  dated note). **Accepted 2026-12-23: the user answered Q5.67 (a)**; *F*'s C13 row lists
  `playback-hook.ts`, and T90, T93, and T94 are asserted as planned.
- **K50 Chrome's jump-anchor pairs on Windows.** *(Added 2026-12-23, from C13's finishing
  runs.)* In Chrome on Windows the processor posts extra `'jump'` anchors in **pairs** (+128
  frames, then offset 0: one quantum repeated, one skipped) at random times, about once per 8 s,
  even before any edit (`mix-processor.ts` line 323: `currentFrame !== mixedEndFrame` when
  `process` skipped quanta). T91's whole-run check that no anchor was added failed on both
  transports in some runs; the pairs are not caused by edits. A finding about Chrome's audio on
  Windows, not a controller defect. **Accepted 2026-12-23 (Q5.68 (a))**: T91 asserts anchors
  strictly in a window of about 150 ms around each edit and over the whole run only `'start'`
  anchors and `framesMissing` (D7's T91 note). Recorded for the device runs of
  [Phase 9](phase-9-android-app.md) stage 9.5 (whether the pairs occur there and are audible).
- **K51 C14's gate failed at `21c3f8a`.** *(Added 2026-12-23, from the gate's report
  `C:/tmp/c52-gate/report.md`, a diagnosis run `C:/tmp/c52-diag/notes.md`, and remediation
  1's two Coder runs `C:/tmp/c52-rem1/notes.md`.)* The unit and static steps passed (10 067
  tests in 130 files); the browser steps failed in timing-sensitive Chrome audio-clock
  readings, each case passing in another run; no golden-frame case failed; nothing loosened.
  Class A is the system under load, class B a spec or hook artifact. Four shapes:
  (1) `playback-controller.spec.ts` :681 (T93, "a feeding worker that ends …"), `status`
  `'starting'` instead of `'playing'`: **class B, a spec race**: the audio clock reads
  `running` about 16 ms before the controller's status flips to `playing` at the next
  animation frame, and HR2's interim `'system'` clock runs after `failFeeder()`. **Fixed in
  the spec** (uncommitted): it waits for `status` `playing` with the clock on `'audio'`, the
  assertion unchanged; validated in two full loaded runs (333 and 428 passed, with the
  diagnostic specs). (2) :521 on the `'port'` transport, T90's CL2 check ("changes to playing
  made while the clock did not read running"): **class B, a hook artifact**: `stateLog()` took
  its clock reading after the change, and the clock can flip `running` → `holding` in between
  (1 in 120 loaded starts); the hook cannot get the controller's own reading (the preview clock
  is made inside the controller; `PreviewClock.read` is live). **Q5.69 (a)**: the state carries
  that reading (*B3*'s note), a change beyond *B* approved for this purpose only. (3) :521
  shared, `play()` `mode` `'system'` instead of `'audio'`: **class A**: reproduced only under
  heavy CPU starvation (13 burner processes, 2 workers: 9 of 24), 0 of 15 under 6 burners, 0
  of 120 loaded diagnostic starts; the clock's 2 s hold limit falls back to the system clock by
  design. **Q5.70 (a)**: a known load flake like Phase 3 G65 (*I*), the assertion kept, a
  failing run re-run and both runs reported. (4) headed `preview-clock.spec.ts` :673 (the sync
  pattern, flash 15 with no white frame answered or no beep) and :1034 ("the reading before
  the hold" `holding`, expected `running`): **not reproduced** in the diagnosis; being
  investigated by remediation 1. :1007 and :1171 ("the groups ran every case") are
  consequences (per-worker counters, §7 *Traps*). Two temporary diagnostic specs
  (`tests/media/zz-diag.spec.ts`, `zz-clock.spec.ts`) are untracked and are deleted before
  remediation 1 commits. After remediation 1, **C14 is re-run once**, whole.
  *(2026-12-23, remediation 1, `c7cd6e2` (*F*, *Remediation*): shape 1's spec fix committed;
  shape 2 fixed by `PlaybackState.lastReading` (*B3*'s note); shape 3 found at ordinary load,
  not only under starvation, and its decision superseded (K52, Q5.71 (a)); shape 4 not
  reproduced in 4 runs (headed H1 to H3, headless P1, 34 passed each), open for R and C14's
  re-run; the diagnostic specs deleted. C14 is re-run once after remediation 2.)*
  *(2026-12-23, remediation 2, `24dc182`: shape 4's :673 seen once more, headless H2, as a
  clock-rate error of 0.00215 over the 0.002 tolerance; a known load flake candidate in *I*,
  for R and P to confirm.)*
- **K52 T90's shared page: the cold start beyond the hold limit.** *(Added 2026-12-23, from
  remediation 1's runs, `C:/tmp/c52-rem1/notes.md` and `report.md`.)* The case "the click on
  Play resolves `play()` with the sound on, the audio clock, …" (T90,
  `playback-controller.spec.ts` :521) is the **first** of its worker, on a fresh page: the cold
  start (the `AudioContext`, the worklet module, the feeding worker, and the 1 s priming,
  under 7 parallel workers) can exceed the preview clock's 2 s hold limit, and the clock then
  falls back to the system clock (`lastFallback` `'output-stalled'`), by design (Phase 4
  FB2); the controller is right. In 10 cold fresh-page starts under parallel load the
  `'shared'` transport fell back 4 times (`playing` arriving 2 030 to 2 065 ms after
  `starting`: the hold limit, 2 000 ms, plus one frame; the passing starts held 1.0 to
  1.95 s), the `'port'` transport 0 of 10 (176 to 1 565 ms); alone, repeated, 2 of 10 failed.
  It happens at ordinary full-run load, in 4 of remediation 1's 7 full runs (F1, F2, N2, N3 of
  F1 to F3, FH, and N1 to N3), so Q5.70 (a)'s reading (a
  load flake seen only under heavy starvation) was wrong for this shape. **Q5.71 (a)**
  (2026-12-23): T90 keeps its assertion strict after an unasserted warm-up play, and a new
  case per transport asserts the cold start's true behaviour (D7's T90 note); remediation 2.
  *(2026-12-23, as built by remediation 2, `24dc182` (*F*, *Remediation*): T90 passed on the
  warm page in all four validation runs (H1 to H3 headless, HD headed), on both transports;
  the cold case passed in each, one cold shared start in four falling back (H1, 2 058 ms,
  `output-stalled`), the others on `'audio'` (shared 413 to 1 262 ms, port 167 to 574 ms).
  C14 is re-run once.)*
- **K53 R's review of `24dc182`.** *(Added 2026-12-23, from the Reviewer's reports
  `C:/tmp/r52-A-report.md` and `C:/tmp/r52-B-report.md`, its tests in `C:/tmp/r52/`
  (`findings.test.ts`, `zz-repro.test.ts`, `zz-order.test.ts`, `zz-attack.test.ts`), and its
  clone `C:/git/_rev52`.)* Part A: the fresh-clone gate headless passed (install, typecheck,
  lint, `format:check`; `pnpm test` 10 071 in 130 files; `--list` 313, 90 + 22 + 201;
  `pnpm test:golden` headless 311 passed, 2 skipped, 4.2 min, no failure, no re-run); **the
  headed run was not repeated by the Reviewer** (C14's re-run's stands); assertion integrity
  passed; every exit criterion met in code and tests but the hand checks (H2, H3, H-18). Part
  B: 60 000 random fault-injection steps in three configurations (failures only with a
  re-entrant listener); 110 mutants, 94 killed, 16 survivors (11 equivalent, K4 and K39
  equivalent with a note, 3 missing tests). **No blocking finding; five should-fix.** The user
  chose **Q5.72 (a)** on 2026-12-23: remediation 3 (*F*), then C14 re-run 2 and R's re-check.

  | # | Finding | Severity | Rules | Under Q5.72 (a) |
  |---|---|---|---|---|
  | 1 (R1 to R4) | A listener that calls a command while another command changes the state: `play()` throws a `TypeError` (R1, a `pause` on `starting`); `playing` with `scrubbing` true (R2); a seek undoes a pause (R3); a render posted after the pause (R4) | should-fix | TR1, ER1, TR4, *B3*'s `subscribe`, ST6 | fixed by remediation 3; new rule ER6; T105 |
  | 2 (O4) | A seek while `host.play()` is pending, then `unsupported`: the host stays counted as playing, no later `host.play()`, the run silent with no diagnostic and no retry until the next pause or play | should-fix (a gap between TR6 and AU5, not a breach of one rule) | TR3, TR6, AU5, G16 | fixed by remediation 3; new rule TR12; T106 |
  | 3 (D14) | The render driver's `abandon()` keeping the pending request: the mutant survived (a stale render after a re-attach); the code is correct | should-fix (a missing test) | EP3, EP4 | T107 |
  | 4 (F4) | RV6 from `ended` with a shorter plan: the mutant keeping `ended` survived; two readings | should-fix (a missing test) | RV6 | the literal reading **confirmed by the user 2026-12-23** (shorter: `paused` at the new `duration`; longer: `paused` at the old `t`; same: `ended`, R's O13); T108 |
  | 5 (P5) | CL4: a mutant restarting the run when the clock falls after `playing` survived all four playback test files | should-fix (a missing test) | CL4 | T109 |
  | S1 | Rule tags in source comments (`controller.ts` about 22 lines, `audio-preview.ts` 17, `plan-feed.ts` 5), against the test instructions' *app-state tests* ("not written in source comments") | should-fix | the test instructions | removed by remediation 3; the test titles keep their tags |
  | R5 | `seek(-0)` and `scrubTo(-0)` accepted, `state.t` becoming `-0`; the render posts 0 | note (still integer 0, ADR-0003) | ER1 | normalised by remediation 3; new rule TR13; T110 |
  | O6 | RQ11's retry timer firing after `setDocument` but before the frame's flush posts one render at 9 s of the old document; the new plan and a render at 0 follow at the frame | note | RQ11, DO1 | a known limit; no change |
  | P6 | ER4: a `context.resume()` that rejects is caught only by Vitest's unhandled-rejection error, by no assertion | note (a weak catch) | ER4 | a known limit; no change |
  | S2 to S4 | `rethrowLater` written twice and inline once (the global `setTimeout` outside PD1's list, not a violation, R's answer to ER5's "to confirm at R"); five `describe` titles without a rule tag; DG2 and PG1 to PG7 in no test title | notes | \u2014 | none |
  | P1 | H-16 says 17 tests; 19 were built (Q5.71 (a)) | note | H-16 | **P** words H-16 as 19 tests |
  | P2 | The fallback case resumes through `context.resume()` (K47); AU5's retry not exercised in Chrome (Node T27 to T29 only) | note | AU5 | known (K47) |

  Not checked by R: a headed run, Chrome or a device for part B (Node only), the other Coder
  survivors (M51, M60, M91, M111, M121, M57, M125). K51's shape 4 (headed :1034) and *I*'s :673
  candidate were not seen (R ran headless once, without a failure).

  *(2026-12-23, remediation 3 done, `03f0c2c`: findings 1 and 2, S1, and R5 fixed under ER6,
  TR12, and TR13; findings 3 to 5 (D14, F4, P5) now pinned by T107 to T109; 18 tests;
  `pnpm test` 10 089 in 130 files. R's re-check follows C14 re-run 2.)*
- **K54 R's re-check of `03f0c2c`.** *(Added 2026-12-23, from the Reviewer's
  `C:/tmp/r52-C-report.md` (a draft marked "mutation pending", unchanged when this was
  written) and `C:/tmp/r52-C.md`, its reproductions `C:/tmp/r52/zz-d.test.ts` (5 tests, all
  failing at `03f0c2c` and at `24dc182`'s sources), and its clone `C:/git/_rev52`; Node
  only.)* Earlier findings: R1 to R5 and O4 fixed (TR12: host plays 2), D14 and F4 pinned
  (T107, T108); O6 unchanged (a note). The mutation batch was unfinished: of its partial
  results, ER6's command deferral of `dispose`, `pause`, `beginScrub`, and `endScrub` (E13,
  E15 to E17) survived, `play`'s (E14) and the epoch mutants (E10, E11) were killed; P5's
  verdict waits for it. **Five new findings**, all pre-existing (identical at `24dc182`). The
  cause: the audio's background events (AU5's retire, `hostFailed`) notify through
  `refreshSound` outside a command and then call `beginSystem` or `beginCreation` whatever
  the listener did; the feed's `clearPlan` notifies before its clamp. The user chose
  **Q5.73 (a)** on 2026-12-23: remediation 4 (*F*), then C14 re-run 3 and R re-check 2. This
  is the third round of fixes since C14's failure: a further failure returns to the Planner
  and the user.

  | # | Finding | Severity | Rules | Under Q5.73 (a) |
  |---|---|---|---|---|
  | N1 | A listener's `pause()` on AU5's retire silence: `starting` → `paused` → `starting`, then `playing`, renders posted after the pause with no command | blocking candidate (R) | TR4 (last sentence), ER6, *B3* | fixed by remediation 4; new rule ER7; T111 |
  | N1b/N2 | A listener's `dispose()` on the retire silence: after `dispose`, `clock.start` and `status` `starting`, a notification `paused` → `starting` (N1b); on a poll failure with recovery, also `startFeeder` and `createHost` after `dispose`, though closed after (N2; DP2's cleanup holds) | blocking candidate | DP1, DP2, DP3 | ER7; T112 |
  | N2b | N2's poll failure, a listener's `pause()`: `playing` → `paused` → `starting` → `playing`, the pause undone (N2c, a pause on `runStarted`'s change, holds) | blocking candidate | TR4, ER6 | ER7; T113 |
  | N11 | A listener's `seek()` on the host-failure silence: 3 hosts, closes `[1, 0, 1]` after `dispose`: one host and one feeder never closed | blocking candidate | DP1 ("each fake's close count is 1"), HR1 | ER7; T114 |
  | N12 | A listener's `endScrub()` on the emptied plan's change inside a frame: `{ starting, t 48 000, duration 0 }` | blocking candidate | *B3* (`t` in `[0, duration]`), ER6 at a frame, TR10 | ER7, new rule RV7; T115 |
  | N12a | No listener command: emptying the sequence while paused at 2 s notifies `t` 2 s with `duration` 0 (`clearPlan` notifies before the clamp) | blocking candidate | *B3* | RV7; T116 |
  | N3 | A listener removed by an earlier listener during the same delivery is still called | note (as 5.1's store) | *B3*'s `subscribe` | none |
  | N4 | A throwing listener: both notifications reach the other listener, rethrown once per call | OK | ER3 | none |
  | N5 | A listener toggling `play`/`pause` on every change loops without bound | note (listener-made; the store has the same property) | ER6 | none |
  | N6 | `getState()` inside a listener for a queued change answers the later state | note (the store's queue behaves the same) | ER6 | none |
  | N7 | A listener's `seek` on the feed frame's `documentChanged` posts a render at 5 s against the old plan, then the plan at 1 s; final `paused` at 1 s | note (like O6) | RQ11, DO1 | none |
  | N8, N10 | No `-0` in `t` or a render (R5 fixed); no stale render from a listener's `seek`, `play`, `dispose`, or `beginScrub` on `onFrame`'s `playing` | OK | TR13, ER6 | none |
  | N9 | O4's residual: the run live when a stale `unsupported` answers stays `playing`, silent (`not-started`), host plays 1, no diagnostic until the next run | note (TR12 as written accepts it) | TR12 | none |
  | H1 | The hook-style reading `lastReading ?? readClock()` of `play()`'s `starting` change now reads the started run's clock (on the `'system'` clock: `running`; before remediation 3: `paused`) | note, latent: the specification is not affected today (only the warm gesture case asserts readings before the first `playing`, after requiring mode `'audio'`, and the real audio clock reads `holding` until a `'start'` anchor) | ER6, CL7, *B3*'s `lastReading` | for the Chrome spec and the hook to keep in mind; no change |

  *(2026-12-23, remediation 4 done, `816f684`: N1, N1b/N2, N2b, N11, N12, and N12a fixed under
  ER7 and RV7 (T111 to T116 and the audio-preview and plan-feed cases, 22 tests); R's
  `zz-d.test.ts` passes 5 of 5 and `findings.test.ts` 3 of 3; ER6's deferral mutants: E13,
  E14, E16, E17 killed, `pause` (E15) and `setHidden` reported equivalent with their reasons
  (*D*'s mutation targets); `pnpm test` 10 111 in 130 files. N3, N5, N6, N7, and N9 remain
  notes, and H1 stays a latent note (remediation 4 stamps a `starting` from a late restart or
  a retire with a `lastReading` taken microseconds later). C14 re-run 3 and R re-check 2
  follow.)*
- **K55 C14 re-run 3 at `816f684`: passed, with the :673 clock-rate flake.** *(Added
  2026-12-23, from the Coder's `C:/tmp/c52-gate4/report.md`.)* The static steps and
  `pnpm test` (10 111 in 130 files) passed; the headed run passed (311, 2 skipped); the
  headless run failed 2 of 313: `preview-clock.spec.ts` :673 shared ("the clock advanced
  9940.5 ms in 10010.5 ms", a rate deviation of 0.00699 over the 0.002 tolerance; the
  assertion at :509, reached from :701) and :1171, its cascade (per-worker counters, §7
  *Traps*); the file re-run alone passed 17 of 17. Every `playback-controller.spec.ts` case
  passed in both full runs, so remediation 4 broke nothing in Chrome. It is the third
  sighting of the :673 shape since C12 in about ten full runs (C14's headed run, flashes
  `[15]`; remediation 2's H2, 0.00215; this run, 0.00699), never in a run of the file
  alone, always passing on a re-run; the deviations vary from 0.2 % to 0.7 %, so it is not
  a fixed offset. The assertion is a Phase 4 assertion ported unchanged in C12, never
  loosened; **for the user at P:** Phase 4's gate had it clean in three headless runs and
  one headed, with the old *Play in sync* driver, so whether the controller's frame loop or
  the hook's recorders add load that distorts the sampling of the sync pattern is not known.
  Recorded in *I* as a known load flake; **Q5.74** (open, recommended (a)) asks how it is
  treated. Not checked: the cause; whether it occurs on a device or another GPU.
  *(2026-12-23: the user answered Q5.74 (a); *I*'s item.)*
- **K56 R re-check 2 of `816f684`: closed with notes by the user's Q5.75 (a).** *(Added
  2026-12-23, from the Reviewer's findings log `C:/tmp/r52-D.md` and its draft report
  `C:/tmp/r52-D-report.md` ("DRAFT (mutation running)", unchanged since 16:19 when this was
  written, 19:23), in the clone `C:/git/_rev52` at `816f684`; Node only.)* The reproductions
  of the new findings are `zz-e.test.ts`, **only in the clone**, at
  `C:/git/_rev52/packages/app-state/src/playback/zz-e.test.ts` (untracked, beside
  `zz-attack.test.ts`, `zz-c.test.ts`, `zz-d.test.ts`, `zz-order.test.ts`, `zz-repro.test.ts`,
  and `findings.test.ts`); `C:/tmp/r52/` holds no copy of it, only its outputs (`D-new.txt`,
  `D-new2.txt`, `D-new3.txt`, their `-03f0c2c` twins, `D-zz-out.json`, `D-zz.log`). **The
  verdict was pending**: E1 was marked blocking in the Reviewer's draft; the user accepted it
  as a known limit (Q5.75 (a)), so no third round followed. **The mutation batch produced no
  result** (`D-mut.log`: five "stdout is not a tty" lines, then `ALLDONE`; bare `node` under
  Git Bash, §7 *Traps*), so remediation 4's mutation record (37 mutants, 35 killed) is the
  Coder's alone. What R checked:
  - Earlier findings: `zz-d.test.ts` (N1, N1b/N2, N11, N12, N12a) and `findings.test.ts`, 8 of
    8 pass (all failing at `03f0c2c`); R1 still fixed (`zz-repro`'s old-throw assertion now
    fails, as it should), R2 to R5 fixed; `zz-c`: N1, N1b, N2, N2b fixed (paused, no renders,
    no `clock.start` or `startFeeder` after `dispose`), N11 fixed (closes `[1, 1]`), N7
    changed (a plan at 1 s, a render at 0, then a render at 999 999 µs after the answer: E4,
    OK); N3, N5, N6, and N9 unchanged notes; `zz-order` O1 to O16 as at `03f0c2c` (O6 a note).
  - The Coder's two equivalent mutants confirmed equivalent: `pause` outside `withinCommand`
    (`setState` is `pauseRun`'s last effect, `t` computed before) and `setHidden` outside it
    (after `pauseRun` a listener's `beginScrub` sets `scrubResume` false; the trailing reset a
    no-op).
  - The hook and the spec, by reading: `stateLog()` filters sound-only changes; audio-event
    notifications arrive after `clock.start` in the same task; no new risk to CL2's checks or
    the edit and scrub cases.
  - **New findings, a session-store listener** calling a command synchronously on a diagnostic
    the controller reports inside its work (`reportDiagnostic` notifies the store at once, so
    the command runs nested at depth 2 and the work then goes on): E1, E1b, E2, E2b, E3, E10,
    E11, E12, as *I* lists them; E1, E3, and E10 identical at `03f0c2c`'s sources (pre-existing).
    E4, E6b, E7, E8, E9 OK. E5 a note (a throwing `reportDiagnostic` inside the work: depth
    restored, one unhandled rejection, the retire half done; pre-existing).
  - **The random harness** (`zz-attack.test.ts` with three new configurations: cfg5 audio
    chaos with re-entrant listeners, cfg6 audio chaos with chaos and throwing listeners, cfg7
    store-listener chaos): 8 configurations × 100 seeds × 200 steps = **160 000 steps**; cfg0
    to cfg4 (100 000 steps) and cfg6 no failure; cfg5 one, a harness artefact (RQ5, seed 208
    step 45: `newDocument`'s stopped redraw at 0, then a listener's `play()` without
    `clock.start`); **cfg7: 29 failures in 56 firings**: `play()` threw a `TypeError` 13 times
    (E11), `scrubbing` while `starting`, `playing`, or `ended` 10 (E12), `starting` after
    `dispose` 5 (E1b), a `play()` never settled 1 (E10); 4 unhandled "scripted stats"
    rejections are the harness's own `void controller.stats()`.
  - The trigger is latent: the playground's store listeners (`app.tsx`:102, a React read;
    `mix-preview-check.ts`:456; the recovery panel) call no playback command.

  The user chose **Q5.75 (a)** on 2026-12-23: **the listener contract** (*B3*'s note, ER6's
  and ER7's notes): listeners of the controller (`subscribe`) and of the session store must
  not call controller commands synchronously from within a notification; they defer (a
  microtask or the next frame). ER6 and ER7 stay as hardening for the cases they cover; E1,
  E1b, E2, E2b, E3, E10, E11, E12 and the notes N3, N5, N6, N7, N9, and E5 are known limits
  of stage 5.2 (*I*), revisited in Phase 6 stage 6.3; no further remediation. P writes the
  contract into architecture §6 and §14.1. Not checked: the mutation batch on
  `03f0c2c..816f684`; whether a fix through the deferral would uncover another layer (Q5.75
  (b)'s expectation).

**Settled by reading** (no item): architecture §8.2 ("dropping stale requests is the playback
controller's job"; one render at a time during play) and §14.1 ("scrub with latest-request-wins")
agree with RQ1 to RQ10; §10.3 and §10.4 differ only as K17 to K19 say; `MIX_HOST_MAX_ANCHORS` is
16, so `anchors()` is bounded (I33); `preview-clock.spec.ts` never asserts the clock `ended`, so
Q5.39 (d)'s `Number.MAX_SAFE_INTEGER` duration changes no assertion; `fixtures.test.ts`'s
`EXPECTED_NAMES` (lines 10 to 27) lists every fixture and `generate.spec.ts` lists none (it
rewrites `index.ts` from the modules on disk), so C9 changes the first only; `syncPlan` and
`tonePlan` are used only by `mix-preview-check.ts` and `sync-check.ts`; `selectors.ts` exists;
the playground's *Play* and *Pause* buttons are matched by `playback.spec.ts`'s
`^(Play|Pause)$`, so the controller's buttons are named *Play movie* and *Pause movie* (*F*).
