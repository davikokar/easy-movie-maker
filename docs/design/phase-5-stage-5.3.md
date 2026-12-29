# Phase 5 stage 5.3 — Export controller

**Complete (2026-12-29).** Outcome, exit criteria, and *Result*. The plan is in
[phase-5-stage-5.3-plan.md](phase-5-stage-5.3-plan.md); parts named by a letter (*A* to *K*) are its parts. Sections
cited as §1 to §7 are those of [Phase 5](phase-5-playback-and-export.md).

## Outcome and exit criteria

- **Outcome:** export compiles a plan with originals, runs pending jobs first, renders each frame
  through `renderFrame` into `VideoEncoder`, mixes audio in a worker in chunks of about 10 seconds
  into `AudioEncoder`, and muxes with Mediabunny into a streaming `ExportSink` (architecture §11).
  Rendering pauses while `encodeQueueSize` is above a threshold. Progress and time left come from
  the frame index. Cancel deletes the partial file. `KeepAwake` is held throughout.
- **Owner:** Coder.
- **Depends on:** 5.1, Phase 2 stage 2.4, Phase 4 stage 4.2, Phase 7 stage 7.1.
- **Exit criteria:**
  - Memory stays flat during a long export (measured on a project of several minutes).
    - ***Not met (2026-12-25):*** *session C25's run grew by 203.1 MB, over the limit of 100 MB (*F*, C25; Q5.131, answered 2026-12-28, (a): diagnose first).*
    - *Session C26 (2026-12-28) did not decide it:* two 30-minute runs grew by 59.9 and 129.8 MB, no leak found, the plateau rule met in one run and missed in the other, so "still unknown" (*F*, C26). Still not met; C25 stays the run of record.
    - *Decided 2026-12-28, Q5.131 (b):* the last minute is now compared with the sixth instead of the second, over 30 minutes of movie, limit 100 MB unchanged (*D9*); a rule chosen after the data. Still not met until session C27's one confirming run, then the run of record, passes.
    - ***Met under the rule changed on 2026-12-28 (session C27's run, 2026-12-28):*** *30 minutes of movie, the mean of the last minute 1 592.0 MB against 1 646.9 MB for the sixth: growth −54.8 MB, limit 100; `done`, 54 000 packets, one file. It was the run of record until 2026-12-29 (*F*, C27). The old rule would have given +1.5 MB. The rule was chosen after the data and can miss a slow leak (§5, Q5.131).*
    - ***Met again, and now the run of record (2026-12-29, on `6d46bfa`, after the third remediation):*** *30 minutes of movie, the mean of the last minute 1 691.6 MB against 1 627.8 MB for the sixth: growth +63.8 MB, limit 100; `done`, 54 000 packets, one file; exit 0 (*F*, "R's result"). Still met under the rule of Q5.131 (b).*
    - ***Read by P1 (2026-12-29): met by the rule as written, but only through the last reading*** *(*Result*, "The memory runs"); accepting that was Q5.134.* *Without the last reading the growth is +100.2 MB, just over the limit (2026-12-29, from the single values).*
    - ***Met: accepted by the user (2026-12-29, Q5.134 (a)),*** *by the rule as written. **Known limit:** the run of record passes only because of its last reading (J11).*
  - Cancel at any point leaves no output file.
    - *Accepted wording (Q5.103 (a), 2026-12-24; W2):* a cancel that is answered as cancelled leaves no output file, unless
      `export:file-left` is reported; one that comes after the finished file began to take its name is answered as too late.
  - The export uses the same `renderFrame` and mixer as preview; no export-only render path exists.
  - *Added 2026-12-06 ([Phase 3](phase-3-media-and-platform.md) stage 3.1 G2 and G12, Q3.14):*
    the controller runs one export at a time (two browser exports with one suggested name would get
    one file name, and the later `close` would replace the earlier file), with a test; and
    `KeepAwake` is checked against a granted lock on each platform this stage ships, by a headed
    or on-device run, since headless Chromium refuses the wake lock.
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.5 G50, confirmed by the
    user):* every writer the controller opens is closed or aborted on every path, cancel and
    failure included, since an unfinished writer keeps its lock and staged file until its page
    or worker ends.
  - *Added 2026-12-10 ([Phase 4](phase-4-audio.md) stage 4.2, Implemented):* the export worker
    mixes each chunk with `audio`'s mix feed and mixer in step: `fill(plan, start, frames,
    { signal })` for the chunk (at most the feed's `maxFrames`, 480 000 frames or 10 s by
    default), then `mix(plan, start, frames, into, feed)` over the same range, with one plan
    object for the whole export; cancel aborts the fill's signal and closes the feed. `mix`
    returns the source frames the feed did not hold, which after a completed fill should be 0;
    this stage's plan decides what a non-zero count or a fill's issue does to an export
    (silence in the file or a failed export; a behaviour question for the user).

## Result (2026-12-29; Complete)

*(Written by P, step P1: documents only, no build. Each session's own record stays in *F*, and the departures in *K* K47 to
K49; this part sums them up and replaces none of them. **Closed on 2026-12-29, when the user reported CI green on the pushed
head `c68083f`.**)*

**Commits.** C2 `7e01d51` to C24's remediation 1 `59e2fb2` are in *F*'s table, pushed with `beb3e08`. Pushed
with `c68083f`, for the code: C26 `a8db8a5`, C27 `c277d02`, remediation 2 `4859a57`, `c7faa5f`, `d91da0e`, and remediation 3
`6d46bfa`. C1 and C4 made no commit.

**What was built.**

- `engine`: `createFrameRenderer` (`render/frame-renderer.ts`), which draws each frame with the unchanged `renderFrame` and
  gives a `VideoFrame`.
- `media`: `createMovieWriter` (`movie-writer.ts`), H.264 and AAC into a streamed MP4 through Mediabunny.
- `app-state`, in `src/export/`: the settings, progress, preparation, messages, encode loop, worker, and controller. The root
  gains three values, `createExportController`, `startExportWorker`, and `EXPORT_SETTINGS_1080P`, and 17 types;
  `DiagnosticKind` gains `'export'`.
- The playground: *Export movie*, *Cancel export*, *Save exported file*; `export.worker.ts` (580 kB, without React),
  `export-controller.ts`; for the tests `export-hook.ts`, `export-faults.worker.ts`, `export-projects.ts`, `read-movie.ts`, and
  `export-media.ts`; `export.spec.ts` (42 cases with T138b); and `pnpm measure:export`, outside the gate.

**The gate of record, at `6d46bfa`** (2026-12-29): `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, and `pnpm
format:check` exit 0; `pnpm test` 10 906 in 140 files; 355 browser tests listed; 353 passed and 2 skipped, headless and
headed; the wake lock granted; no flake.

**The memory runs** (T151, headed Google Chrome; private memory of all its processes; limit 100 MB). C25 to C26 compared the
last minute of encoding with the second, the later runs with the sixth (Q5.131 (b), a rule chosen after the data). The means of
each minute are in *F*.

| Run | Code | Movie, encoding (minutes) | First mean, MB | Last minute, MB | Growth, MB | Highest, MB | Verdict |
|---|---|---|---|---|---|---|---|
| C25 | `59e2fb2` | 10, 8.47 | 1 591.2 (minute 2) | 1 794.3 | **+203.1** | 1 911.7 | failed |
| C26, run 1 | `a8db8a5` | 30, 24.79 | 1 529.7 (minute 2) | 1 589.6 | +59.9 | 1 791.8 | a diagnosis |
| C26, run 2 | `a8db8a5` | 30, 21.45 | 1 568.0 (minute 2) | 1 697.8 | +129.8 | 1 928.3 | a diagnosis |
| C27 | `c277d02` | 30, 22.04 | 1 646.9 (minute 6) | 1 592.0 | −54.8 | 1 885.5 | passed |
| R4 | `c277d02` | 30, 18.44 | 1 732.0 (minute 6) | 1 717.4 | −14.6 | 1 980.8 | passed |
| R4, "keep every block" | mutated | 30 | 2 147.6 (minute 6) | 3 123.4 | +975.8 | not recorded | failed, as it must |
| **Of record** | `6d46bfa` | 30, 22.12 | 1 627.8 (minute 6) | 1 691.6 | **+63.8** | 1 862.0 | passed, exit 0 |

**The run of record against J11** (P1, worked out from the single values in `C:/tmp/r53-mem/run.md`, which is not permanent).
The last of the 12 readings in the last minute is **1 291.0 MB, 422.5 MB below the one before** (1 713.5), nearly all in the
graphics process (1 306.8 to 914.1). It is the drop that J11 describes. **Without that one reading the mean is 1 728.1 MB and
the growth +100.2 MB, just over the limit** (+100.0, 99.97, if the 60 s window is moved back one reading, 1 272 to 1 327 s; the
last three readings are 1 724.5, 1 713.5, and 1 291.0 MB). The +63.8 MB as the spec computes it was confirmed again
(2026-12-29, from the single values). The same without the last reading for the other two passing runs: R4's run −14.6 becomes
−7.5 (−12.0 with the window moved back), and C27's run −54.8 becomes −46.8 (−40.7). The full minutes 21 and 22 are 115.4 and 110.9 MB above the sixth. Against a
steady leak: the means rise from 1 640.4 (minute 10) to 1 746.0 (minute 13), then stay between 1 689.2 and 1 752.5 through
minute 22 with no trend, and C27's last full minute was 40.8 MB below its sixth. The rise is the graphics process's (1 245.8 to
1 347.5 MB). The run passes by the rule as written, and
**the user accepted that on 2026-12-29 (Q5.134 (a))**, with J11 as a known limit: it passes only because of its last reading.

**The fresh clone and T107** (2026-12-29, from `C:/tmp/r53-R6.md`, which is not permanent). **A fresh clone** at `129563f` (its
code is `6d46bfa`; `git diff 6d46bfa..HEAD` is this document only): `pnpm install`, `pnpm typecheck`, `pnpm exec tsc -b --force`,
`pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 10 906 tests in 140 files; `pnpm test:golden` headless 351 passed, 2
failed, 2 skipped (355 run): `playback-controller.spec.ts`:614, T91's edit window (a known load flake), and its cascade, :1065
(the per-worker counters, which hold only when no case failed). That file alone in the clone: 19 passed, 0 failed, 0 flaky,
exit 0. **T107's mutation survives:** the mutation in `decide()` that makes "the last decision wins" left `controller.test.ts`
at 456 passed. The callers check `run.decided` before calling `decide()`, so the guard looks redundant and the mutation looks
equivalent; not every caller was traced, so it is **not proven** equivalent. The user accepted it as a known limit
(2026-12-29).

**Exit criteria, checked 2026-12-29** (P1: the commits and the code at `6d46bfa` read; the test results are the gate's, not run
again). First the stage's own.

| Criterion | Verdict | Evidence |
|---|---|---|
| Memory stays flat | **met, by the rule as written; accepted by the user (Q5.134 (a), 2026-12-29)** | The run of record, exit 0, and the reading above; J11 a known limit |
| Cancel leaves no output file | met, in Q5.103 (a)'s wording | T87, T88, T92, T93a, T106 to T108, T110; Chrome T132 to T138b; R4: cancels in `checking` and in `finishing` left no file |
| The same `renderFrame` and mixer | met | Read: `renderFrame` has two callers, `frame-renderer.ts` and `engine-worker.ts`; `encode-movie.ts` uses `audio`'s `createAudioMixer` and `createMixFeed`; T123, T124; R1 (XG2) |
| One export at a time, with a test | met, per controller; two tabs can (KL1) | T59, T61, T81, T108; T129 |
| `KeepAwake` against a granted lock | met for Google Chrome on Windows (W5) | T150 headed, `wake lock: granted`, in the gate and in R4; H2: the laptop stayed awake until the export finished (the user, 2026-12-29) |
| Every writer closed or aborted | met, as W6 reads it | T81, T87 to T93a, T106, T109, T110; T132 to T148; R4's crashes; the `.crswap` file is KL8 |
| `fill`, then `mix`, one plan object | met | T39 to T42; T124 |
| Cancel aborts the fill and closes the feed | met | T49, T53; T134, mended in `d91da0e` |
| What missing sound does | met (Q5.96, Q5.97) | T36 to T38a, T44, T86; T144, T145; J1 mended in `c7faa5f` and `6d46bfa` |

| Added | Verdict | Evidence, or what is missing |
|---|---|---|
| EC1 rules and mutations | **met, with three survivors accepted by the user (2026-12-29)** | The tests pass. Of R3's survivors, T19, T61, T100, and T104 got Node cases (`c7faa5f`). For T107 no fix is recorded by name, and its mutation in `decide()` survives `controller.test.ts` (456 passed, 2026-12-29), looking equivalent but not proven so (*The fresh clone and T107*); N2a (T73) can be seen by no test; T135 still misses its two mutations in Chrome (a Node case covers them, J8). The user accepted T107, N2a, and T135 as known limits, which is the decision EC1 asks for |
| EC2 exports | met | The three `index.ts` read; T10, T116 |
| EC3 no silent gap | met, within Q5.123 (a) and KL19 | T32, T36, T37, T45, T85, T86, T112; T143 to T146 |
| EC4 one ending, nothing left, the next export works | met, but for J13 | T106 to T110, T140 to T142; R2's 168 000 orders; H1 to H5 mended |
| EC5 the notification model | met, with K48's reading of NM1 after `dispose` | T69 to T81, T149; R2's H1 to H3 mended in `4859a57` and `c7faa5f` |
| EC6 a silent part ends the export within 72 s | met | T57a, T103 to T105, T108; T142, T148; R4: at most 0.76 s after the graphics process ended |
| EC7 pixels and colours | met | C1, C2: difference 0; C4: at most 6; T123 within 16 |
| EC8 the playground's order | met since `d91da0e` (H6) | T117, T118, T131, T138a, T138b; R1 |
| EC9 nothing else changed | met | `git diff --name-only fbb4f7a..6d46bfa`: no file of `core`, `audio`, or `platform`, no lockfile; configuration only in `c0bce81`. The `.github/` changes are the user's document commits `50e432b` and `dda43c2` |
| EC10 no assertion loosened | met | Read: in the older test files only import lines, two titles, and the exact lists changed; no older spec changed; R5 on `encode-movie.test.ts` |
| EC11 speeds, time, bundle | met | *D13*; C25's 8.47 minutes; `export.spec.ts` 80 s headless (C22, before T138b); 580 kB |
| EC12 the gate, and R's clone headless | **met under the known-flake rule** | R's clone of `c277d02` had one failure, T134, mended in `d91da0e`. The fresh clone of `129563f` (code `6d46bfa`, 2026-12-29) passed every static step and `pnpm test` (10 906 in 140); headless 351 passed, 2 failed, 2 skipped: T91's edit window (`playback-controller.spec.ts`:614, a known load flake) and its cascade (:1065); that file alone in the clone 19 passed |
| EC13 the review finished | **met (2026-12-29)** | All hard findings are mended with tests, in three rounds, one more than EC13 says, by the user's decision (Q5.132 (a)). The user accepted the judgement calls below as known limits: "I accept the known limits" |
| EC14 H1 and H2 | **met (2026-12-29)** | Both pass, in the user's words, with Chrome's version (*F*); played in VLC |
| EC15 documents, push, CI | **met (2026-12-29), on the user's report** | P1 to P3 are written; P4's two texts are approved and in specification §1; `origin/main` is `c68083f`, which differs from `6d46bfa` in documents only; the user: "c68083f is green". The log was not read, so the counts and the skips EC15 names are not confirmed |

**The review.** R ran on `c277d02`: six hard findings, H1 to H6 (not the hand checks), and J1 to J14. Remediation 2 mended H1 to
H6, J1, and J4 to J9; R5 found two hard findings in it, mended by remediation 3 (`6d46bfa`), whose review found none.

**Departures:** K47 to K49. The largest: a defect in `media`'s movie writer that only the first real export showed (`7901e18`),
the memory run's own way to start Chrome, its pass rule changed after the data, and a third remediation round.

**Known limits:** KL1 to KL19 (*I*). News since the plan:

- **KL8, Q5.133 (a):** after a crash of the whole browser, Chrome's `.crswap` file stays in the app's storage, up to nearly a
  movie; no code change.
- **J11, Q5.134 (a):** the memory run of record passes only because of its last reading (+63.8 MB with it, +100.2 without).
- **J12:** the memory rule can miss a leak of up to 5 to 6.5 MB a minute, and about 8 on a faster run.
- **J13:** after a third end of the graphics process in one Chrome the next export fails as `renderer-unavailable`.

**Not fixed, accepted by the user as known limits on 2026-12-29** ("I accept the known limits"; *F*, "R's result"), beside
J11 to J14 and the surviving mutations T107, N2a (T73), and T135 (EC1's row):

- J2 (some gap diagnostics carry their IDs only in the key or message), J3 (a repeated `Promise.reject` wrapping), J10 (a
  memory run under 30 minutes is not marked a try).
- From R5: H5's tests do not see the clean-up in `preparation.ts`; a dead branch in the queued `cancel()`; a wrong rule tag in
  `controller.test.ts` (WP5 for WP9); *B*'s comment on `fingerprints` no longer matches the code; T138b is not in *D*'s list.
- From the review of `6d46bfa`: only the first of several thrown cancel errors is raised; a local `parts` hides an outer name;
  two branches of `soundEnding` repeat text.

**Open for the Designer, not changed (2026-12-29):** note 7 of the [dialogs wireframe](../mockups/desktop-dialogs.html) says
that diagnostics "never block preview or export", but an export now asks first when a file is missing, and an unexpected gap
fails it (Q5.95 to Q5.98; *K* K35, *J*). It does not hold up the stage.

**What later phases get.** Stage 5.4: its note below. Phases 6, 8, and 9: *J*'s table, which P3 writes into their documents. An
app makes one controller per session with `createExportController`, gives it a worker that calls `startExportWorker`, and
disposes it before playback and the session (XG6). Unlike playback's, its listeners may call commands.

## What the stage needed from stages 5.1 and 5.2

- **What stage 5.3 needed from stages 5.1 and 5.2** (a record, read in the code at `816f684` before stage 5.3 was built; its
  gaps are closed and its questions answered, see stage 5.3's *Result*; read the code, not only this):
  - **The session and the store** (`startAppSession`, stage 5.1): `session.store` (`getState`,
    `subscribe`, `reportDiagnostic`); `selectRevision`, which answers the transient revision
    during a gesture; `OpenDocument.opened`, a number that changes with each New, Open, or
    restore, so a running export can tell that its document was replaced; `session.media`
    (`probe`, `thumbnail`, `prepareAudio(fingerprint)`, `location(fingerprint)`);
    `session.close()`, before which anything built on the session is disposed. `DiagnosticKind`
    is `'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback'`: an export kind would
    be a change to an accepted interface, so a question.
  - **The jobs that exist:** `probe`, `thumbnail`, and `prepared-audio` only. Of the jobs
    architecture §11 runs before encoding, audio preparation is the one there is.
  - **The plan:** `createCompiler` compiles in mode `'preview'` or `'export'` (`CompileMode`);
    `app-state` uses only `'preview'` so far, in the controller's own compiler, which is not
    exported. One plan object serves the whole export.
  - **The renderer: a gap.** `renderFrame` is not exported from `@moviemaker/engine`, whose root
    gives `startEngineWorker` and types only. The worker draws to its canvas and answers
    `frame-ready`; `capture` answers pixels, behind an option made for tests; no message gives a
    `VideoFrame` or feeds an encoder. The export therefore needs a change to `engine`'s
    interface, with one `renderFrame` for both (ADR-0002): part *B*'s first question.
  - **The muxer: a gap.** No package muxes. Lint allows `mediabunny` in `media` and in the
    playground's source, not in `app-state`, so where encoding and muxing live is a question.
  - **The mixer and the feed** (`audio`): `createMixFeed(source).fill(plan, start, frames,
    { signal })` answers `{ aborted, issues }` and replaces what was held; then
    `createAudioMixer().mix(plan, start, frames, into, feed)` over the same range answers the
    count of missing source frames. A fill covers at most 480 000 frames (10 s) by default, a
    fill after `close()` rejects, and a sound not prepared is silence with an issue, not a
    failure. The export makes its own feed and its own `createPreparedAudioSource({ access,
    appPaths })`, and closes both.
  - **The adapters** (`platform`): `ExportSink.open({ suggestedName, mimeType })` and
    `KeepAwake.acquire()` are UI-thread interfaces. The writer takes one
    `write(position, data)` at a time, else `busy`, and `abort()` may lose to a `close()` that
    has begun replacing the name (Phase 3 Q3.15), which matters for a late cancel.
  - **The playback controller** (stage 5.2's *Result*, "What stage 5.2 gives Phase 6 and
    later"): `getState()`, `subscribe`, `pause()`, `attachEngine` (one port). Nothing of it is
    export's. What playback does while an export runs was left to this plan to ask (stage 5.2's
    *J*; Q5.58 (a) settled only the order of the two stages). The preview and the job worker
    already use up to three video decoders before the export adds its own.
  - **The listener contract** (Q5.75 (a)): a listener of the playback controller or of the
    session store defers any playback command it calls from a notification. An export controller
    that listens to either keeps it; the plan asks for the export controller's own contract.
