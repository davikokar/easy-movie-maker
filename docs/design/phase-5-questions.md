# Phase 5 — Answered questions

Q5.1 to Q5.134, all answered: Q5.1 to Q5.26 for stage 5.1, Q5.27 to Q5.75 for stage 5.2, Q5.76 to Q5.134 for stage 5.3. Search
for the number. The table has each question and its answer; *Options* has the reasoning. Later questions are in
[Phase 5](phase-5-playback-and-export.md) §5. Sections cited as §1 to §7 are those of that document.

## Questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q5.1 | Approve Zustand and Immer (both MIT)? *(2026-12-18: options (a) to (d) below.)* | **Resolved 2026-12-19, answered as recommended:** (c) a hand-written store in Zustand's style (`getState`, `setState`, `subscribe`), no dependency; no Zustand, no Immer; architecture §2's "Immer-like" to be dropped. | 5.1: the store's interface; Q5.9 |
| Q5.2 | Which export presets does the skeleton offer? | **Resolved 2026-12-19, answered as recommended:** one preset, 1080p at 30 fps, MP4, H.264 and AAC; 720p added only if the capability profile rejects 1080p on a target. | 5.4 |
| Q5.3 | Autosave interval? *(2026-12-18: sub-choices (i) to (vi) below.)* | **Resolved 2026-12-19, answered as recommended:** (i) (a) every 60 s while there are changes not yet autosaved; (ii) (a) also after each new history entry, at most one start per 5 s; (iii) (a) never during a gesture, no transient revision written; (iv) only when changed since the last autosave; (v) never when read-only; (vi) one at a time, a tick during a write coalesced into one more. | 5.1: autosave rules; Q5.11 |
| Q5.4 | Where does the export smoke test run before Electron exists? | **Resolved 2026-12-19, answered as recommended:** in the playground with Playwright; Phase 6 moves it to Electron, the target named in architecture §14.2. | 5.4 |
| Q5.5 | Which packages may `app-state` import? | Resolved 2026-11-26 ([Phase 0 Q0.11](phase-0-workspace-scaffold.md#5-open-questions)): `core`, `engine` (root and catalog), `audio`, `media`, and the `platform` root; never `@moviemaker/platform/browser` or `fonts`. | 5.1 |
| Q5.6 | Does `app-state` depend on React for the hooks architecture §14.1 promises the apps? | **Resolved 2026-12-19, answered as recommended:** (d) no React in `app-state`: the store exposes `getState` and `subscribe`, and each app writes its hooks over `useSyncExternalStore`; revisited at Phase 6, when a second React app exists. | 5.1: the store's interface, the package's manifest and lint rows (Q5.9) |
| Q5.7 | Where does a browser asset location (`opfs:media/…`) go, schema version 1 being frozen with no browser key in `AssetPlatform`, and every asset needing at least one location? | **Resolved 2026-12-19, answered as recommended:** (a) under the key of the operating system the browser runs on (`core` treats locations as opaque); schema version 1 unchanged; another app on that system finds the asset missing and relinks it by fingerprint. | 5.1: the document controller's open and save, the playground's media import |
| Q5.8 | Does stage 5.1 need a platform adapter interface change, an Electron IPC channel, or an Android permission? | **Resolved 2026-12-19, answered as recommended:** (a) confirmed: no adapter interface change, no IPC channel, no Android permission; the document controller takes `ProjectFiles`, `AppPaths`, and `MediaAccess`. | the plan's interface (document controller over `ProjectFiles` and `AppPaths`) |
| Q5.9 | Approve the manifest, tsconfig, lockfile, and lint changes stage 5.1 makes? | **Resolved 2026-12-19, answered as recommended:** (a) approved for the answers taken (Q5.1 (c), Q5.6 (d)): only the playground declaring `@moviemaker/app-state` (its `package.json`, its `tsconfig.json` reference, the lockfile's workspace link); no lint row. | 5.1's first session |
| Q5.10 | Is the store and document-controller shape a new architectural pattern, or in conflict with an active ADR? | **Resolved 2026-12-19, answered as recommended:** (a) no new pattern, no conflict with an active ADR; no ADR. | the plan's interface |
| Q5.11 | The recovery copy: location, format, naming, how "newer than the saved file" is decided, when it is discarded, what restore offers. | **Resolved 2026-12-19, answered as recommended:** the (a)s, newer by (a): one copy per app in `AppPaths.store('recovery')`, in the `.mmproj` format, with a small record of the saved file it belongs to; it exists only while there are unsaved changes, so its existence is "newer"; discarded after Save or Save As, on a discarding Close, New, or Open, and on a declined restore; restore (as an unsaved document) or discard offered. | 5.1: autosave and restore rules |
| Q5.12 | The document lifecycle: unsaved changes on New, Open, or Close; the dirty flag; the document's identity; undo history after Save; Save on a read-only or invalid file. | **Resolved 2026-12-19, answered as recommended:** the (a)s: New, Open, and Close answer `unsaved-changes` unless the app passes `{ discard: true }` (the prompt is the UI's); dirty means the current revision is not the last saved one; history is kept after Save; a read-only project refuses Save and Save As, following ADR-0010 (a read-only project is never written, Save As included), the specification §1 sentence "Save As writes a separate editable project" to be corrected in a draft by the Planner for the user's approval; an invalid file does not open (ADR-0010, not a choice). | 5.1: the document controller's interface |
| Q5.13 | Writers and locks: G49 (`.crswap`), G50 (every writer closed or aborted), G51 with Phase 4 Q4.14 (a) (one lock rule or two), and how the start-up sweep reaches `app-state`. | **Resolved 2026-12-19, answered as recommended:** G49 (b) leave `.crswap` files alone; G50 (a) every writer `app-state` opens is closed or aborted on every path; G51 (b) two rules: a writer whose lock request fails refuses, a reader still reads unlocked, and where Web Locks do not exist writers proceed as today; sweep (b) the controller takes a sweep function from the app and runs it before any writer opens. | 5.1: the controller's start-up; the browser writer (`platform/browser`) |
| Q5.14 | How does the app expose the composed capability profile (G40), and how does the engine worker order the frame source against the probe (G41)? | **Resolved 2026-12-19, answered as recommended:** G40 (a) a read-only store slice set by `app-state`'s start-up; G41 (a) the worker creates the source after the probe and disposes it at once if a `dispose` came first. | 5.1: the capability slice; the playground's `engine.worker.ts` |
| Q5.15 | The media job worker: who starts and ends it, restart on `error` (G58), G55, G56, and disposing the cache at close (G62). | **Resolved 2026-12-19, answered as recommended:** (a) `app-state` starts it from a worker factory the app passes, restarts it at most 3 times per session, then reports a diagnostic; it alone submits jobs, from its own fingerprint map; at close the worker's `dispose`, which must also dispose its caches (a `media` change), best effort. | 5.1: the job seam; `media`'s job host |
| Q5.16 | The audio side: who creates the preview host and its feeding worker, where feed issues go, `reopen` after preparation, and recovery from a host `failure`. | **Resolved 2026-12-19, answered as recommended:** (b) 5.1 builds only the job-side half (feed issues as diagnostics, `reopen` once the job is done); the host's creation and its recovery by a new host go to stage 5.2 with the playback controller, and the stage 5.1 criteria of 2026-12-16 move with them. | 5.1's scope; 5.2's plan |
| Q5.17 | Notices, diagnostics, and selection: what 5.1 decides. | **Resolved 2026-12-19, answered as recommended:** (a) 5.1 fixes only the slices' shapes (a bounded notice list, a bounded and de-duplicated diagnostic list with a kind, a set of clip IDs); durations, wording, and which notices exist are Phase 6's. | 5.1: the store's slices |
| Q5.18 | Does the store own the playhead and playback state, or does stage 5.2's controller? | **Resolved 2026-12-19, answered as recommended:** (b) stage 5.2's controller owns the playhead and playback state, outside the store; the store holds document state only. | 5.1: the store's slices; 5.2's plan |
| Q5.19 | The specification says nothing about autosave, the recovery copy, or the unsaved-changes prompt (architecture §6 does). Add it? | **Resolved 2026-12-19, answered as recommended:** (a) yes: the Planner drafts specification §1 text on autosave, restore, and the unsaved-changes prompt from the answers to Q5.3, Q5.11, and Q5.12, for the user's approval. | 5.1's Complete, not its start |
| Q5.20 | An opened, restored, or new project's assets carry fingerprints another run computed, and G56 lets the app pass only fingerprints it computed. Who probes them? *(2026-12-18, from the Plan's *B3*.)* | **Resolved 2026-12-19, answered as recommended:** (a) the session probes each asset's location under `assetPlatform` at `background` priority when a document is opened, restored, or created, and records only the fingerprints that match; a mismatch or a failure is a `job` diagnostic; the relink is Phase 8's. | 5.1: the session's fingerprint records (*B3*); 5.2's prepared audio on an opened project |
| Q5.21 | `core` has no function that makes an empty project. Where does New's project come from? *(2026-12-18, from the Plan's *B5*.)* | **Resolved 2026-12-19, answered as recommended:** (a) in 5.1 the app passes New's project to `newDocument` (the playground builds it, as its `fixtures.ts` `emptyProject` does); a shared default goes to `core` or `app-state` in Phase 6, once the specification names the defaults. | 5.1: `DocumentController.newDocument` (*B2*) |
| Q5.22 | Same-origin tabs or windows share OPFS and so the one recovery copy (RC1): each tab's autosave replaces the other's copy, and one tab's Save or discarding Close deletes the copy holding the other's changes. What does 5.1 do? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (a) left as a known limit of 5.1, written in *I*; revisited in Phase 6, Electron running one window. | 5.1: RC1 (C3) |
| Q5.23 | An unanswered recovery offer is lost when the user creates or opens another document and edits it: RC1's one copy is replaced by that document's first autosave. What protects it? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (c) New and Open answer `unsaved-changes` while an offer is pending, as for a dirty document; with `{ discard: true }` they delete the copy, as a declined offer does. | 5.1: DC8's pending-offer case and RC5 (C3, where the offer is built) |
| Q5.24 | A restore onto a saved file that has since become newer-schema (written by a newer app): the restored document's Save would overwrite the newer file, against ADR-0010. What does restore do? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (b) restore reads the record's file; if it opens read-only (or cannot be read), the restored document gets `file` undefined, so its Save is Save As. | 5.1: RC4 and RC8 (C3) |
| Q5.25 | A recovery copy written by a newer app version (the user then installed an older one) parses as read-only, which *B2* does not cover. What does the offer allow? *(2026-12-18, from the Plan's *I*.)* | **Resolved 2026-12-19, answered as recommended:** (b) restore opens it read-only (play and export only), with `file` undefined, and keeps the copy. Whether `RecoveryOffer` gains `readOnly?: ReadOnlyReason` ("may" in the option; not in *B2* as accepted) is put to the user as Q5.26. | 5.1: RC3, RC4 (C3) |
| Q5.26 | Q5.25 (b) restores a newer-schema recovery copy read-only, but *B2*'s `RecoveryOffer`, accepted as written, cannot say so before the restore. Does the offer carry a read-only indication? *(2026-12-19, from the Plan's finalisation, RC3 and *K*.)* | **Resolved 2026-12-21, answered as recommended:** (b) add `readOnly?: ReadOnlyReason` to `RecoveryOffer`, set from `core`'s parse of the copy at start-up (RC3), undefined for an editable or unrestorable copy; the one field beyond *B* as accepted, added to *B2* with a dated note. Session C3 now needs only C2. | 5.1: session C3 only (RC3, RC4, *B2*'s `RecoveryOffer`) |
| Q5.27 | Where does the playback controller live, and over which seams does it reach the engine worker, the audio, and the animation frames? *(2026-12-22, stage 5.2's plan.)* | **Resolved 2026-12-22, answered as recommended:** (a) in `app-state`, `src/playback/`, exported from its root, created by the app with its session and over ports the app passes: a page-side engine port (`HostMessage` out, `WorkerMessage` in), the audio factories (Q5.31), an animation-frame scheduler, `now`, and `resolveAsset` for its compiler; the controller alone posts `plan` and `render` to the engine worker. | 5.2: *B* (the whole interface), every session |
| Q5.28 | Does stage 5.2 need a third-party dependency, a platform adapter interface or a change to one, an Electron IPC channel, an Android permission, a project file schema change, or a preset family? | **Resolved 2026-12-22, answered as recommended:** (a) none: the controller uses `core`, `engine`, and `audio` as exported, the browser's `AudioContext`, `Worker`, and `requestAnimationFrame` through the app's ports, and the six adapter interfaces unchanged. | 5.2: *B*, *E* |
| Q5.29 | Does stage 5.2 change a manifest, a tsconfig, the lockfile, `eslint.config.js`, `tools/`, a Playwright configuration, or a `vite.config.ts`? | **Resolved 2026-12-22, answered as recommended:** (a) none: `app-state` already declares and references `audio`, `core`, and `engine`, the base tsconfig has the DOM library, and the playground already declares `app-state`; any such change found later stops for the user. | 5.2: *E*, *F* |
| Q5.30 | Is the playback controller a new architectural pattern, or in conflict with an active ADR? | **Resolved 2026-12-22, answered as recommended:** (a) no: it is the controller architecture §8.2, §10.3, and §14.1 already describe, under ADR-0002 and ADR-0008; no ADR. | 5.2: *B*, the architecture update after the stage |
| Q5.31 | Who creates and owns the audio context, the worklet module, the feeding worker, the preview host, and the preview clock? | **Resolved 2026-12-22, answered as recommended:** (b) the app passes factories (a context at 48 kHz, its worklet module's URL, a feeding worker that runs `startMixFeeder`); the controller calls them, creates the host with `createMixPreviewHost` and the clock with `createPreviewClock`, owns all of them, and at `dispose` closes the host, terminates the worker, and closes the context. | 5.2: *B*, Q5.32, Q5.43 |
| Q5.32 | The user gesture (R's DR4 note): is the context resumed in the gesture itself, or after awaits relying on sticky activation? | **Resolved 2026-12-22, answered as recommended:** (a) the controller's `play()` creates the context (the first time) and calls `resume()` synchronously, before any await, so the gesture holds on every platform; the Electron and WebView checks become a regression check in Phase 6 stage 6.4 and Phase 9 stage 9.5. | 5.2: *B*'s `play`, the rules on starting |
| Q5.33 | Phase 4 G16: how does the controller retry a play whose context is not running 1 s after `resume()`, and how many times? | **Resolved 2026-12-22, answered as recommended:** (a) up to 3 more attempts while the clock holds; if one succeeds after the clock fell to `'system'`, the run restarts at the time then read, so the clock follows the audio again; after the last, it plays silently on the system clock and reports one diagnostic (Q5.45). | 5.2: the G16 rules and their test |
| Q5.34 | The controller's play state: what does it report from `play()` until the clock runs, and during a hold within a run (G14)? | **Resolved 2026-12-22, answered as recommended:** (a) four states, `paused`, `starting` (from `play()` or a seek while playing until the clock reads `running`), `playing` (the clock running, G14), and `ended`; a hold within a run (a seek while playing, a suspended context) is `starting` again. | 5.2: *B*'s state, the rules on the playing signal |
| Q5.35 | Latest-request-wins and the bound on frame requests in flight (Phase 3 G46): how many, and which request is posted next? | **Resolved 2026-12-22, answered as recommended:** (a) one render in flight in every state (paused, scrubbing, playing); while it is in flight a later request replaces a single pending one, posted when the answer comes unless it asks for the time just answered (and not skipped). | 5.2: the scrub and render rules, G46's test |
| Q5.36 | When does a scrub seek the audio: at its end, or on each step? | **Resolved 2026-12-22, answered as recommended:** (a) at its end only: the audio is silent during a scrub, and one `host.seek` follows the end of the scrub when playback continues (or the next play). | 5.2: the scrub rules, *B*'s scrub calls |
| Q5.37 | What does a scrub or a seek do while playing? | **Resolved 2026-12-22, answered as recommended:** (a) a scrub pauses the run for its length (picture only, Q5.35) and the run restarts at the scrub's last time when it ends; a seek while playing restarts the run at once at its time, as the *Play in sync* driver does. | 5.2: the seek and scrub rules |
| Q5.38 | An edit during playback: is every revision, transient ones included, sent to the engine and the host as soon as the store changes, or the latest one once per animation frame? | **Resolved 2026-12-22, answered as recommended:** (b) the controller compiles the revision `selectRevision` answers and sends the latest plan at most once per animation frame, each plan sent once, the same object to the engine's `plan` and the host's `setPlan`; "once per revision" in stage 5.2's criterion read as "never more than once, never a copy". | 5.2: the edit rules, *B*; the reading of the 2026-12-16 criterion |
| Q5.39 | An edit during playback that changes the movie's duration: the clock's run is started with a fixed duration. What happens? | **Resolved 2026-12-22, answered as recommended:** (d) the controller starts each run with the largest safe time as its duration and ends the run itself when the clock's time reaches the current plan's duration, so an edit never restarts the run; no change to `audio`. | 5.2: the end and edit rules |
| Q5.40 | The end of the movie: does playback stop, return to the start, or loop? | **Resolved 2026-12-22, answered as recommended:** (a) it stops at the end, the playhead staying there (`ended`); Play from there starts at 0, as the *Play in sync* driver does; no loop in the skeleton. | 5.2: the end rules |
| Q5.41 | Pause and resume in the app: is a resume a seek to the paused time, as in the playground (Phase 4 Q4.33 (a))? | **Resolved 2026-12-22, answered as recommended:** (a) yes: pause stops the clock and pauses the host; resume is a seek to the paused time and a play, silent for one priming. | 5.2: the play and pause rules |
| Q5.42 | What does playback do when the app is hidden (a hidden tab or window, the app sent to the background)? | **Resolved 2026-12-22, answered as recommended:** (a) the controller pauses when the app tells it the page is hidden, and does not resume when it is shown again; the hidden-tab hand check then records what the context and the feeding worker do when hidden, for Phase 9. | 5.2: the visibility rule, *B*'s port, the hand check |
| Q5.43 | A preview host `failure` (`processor-failed`, `feeder-failed`, `module-failed`) or a host that cannot be created (`unsupported`): what does the controller do? | **Resolved 2026-12-22, answered as recommended:** (a) for a failure, close the host, terminate its worker, and create a new host on the same context, at most 3 times per session, the run restarting at the time read; after that, and at once for `unsupported`, it plays on the system clock with no sound; each case one diagnostic (Q5.45). | 5.2: the recovery rules and their tests |
| Q5.44 | How does the controller learn of feed issues and host failures, and register its host for `reopen`? | **Resolved 2026-12-22, answered as recommended:** (a) while a host exists it polls `host.stats()` every 100 ms, as the playground does, passes each new issue once to the session's `reportFeedIssues`, reads `failure` there, and registers each host it creates with `addReopenTarget`, removing it when the host closes. | 5.2: *B*'s session input, the feed rules |
| Q5.45 | Which diagnostics does playback report, and through what? | **Resolved 2026-12-22, answered as recommended:** (a) a new kind `'playback'` in the store's diagnostics (a change to *B1*'s accepted `DiagnosticKind`) and a session method to report it (a change to *B3*), for a host failure, a host that cannot be created, and a play that kept failing; engine diagnostics as `'engine'`; frame skips and late frames only in the controller's counters (Phase 4 Q4.30 (a)); the plan's own diagnostics left to Phase 6. *(Note 2026-12-22, run 11b, K12: no session method is needed: the store's `reportDiagnostic` is already public through the session (`publicStoreOf` in `session.ts`), so *B3* is unchanged and only `'playback'` is added to `DiagnosticKind` (*B8*); the recommendation reads so.)* | 5.2: *B*, *B1*, *B3*, the diagnostic rules |
| Q5.46 | A plan with no audio segment (also a project with no audio at all): does the clock follow the audio context, or run in `'system'` mode? | **Resolved 2026-12-22, answered as recommended:** (a) once a context exists the controller always plays through the host in `'audio'` mode, the processor mixing silence, so an edit that adds the first sound needs no change of mode; `'system'` only when no host can run (Q5.33, Q5.43). Settles the conflict between architecture §10.3 and stage 5.2's criterion. | 5.2: the clock rules, *B* |
| Q5.47 | What happens to playback when the document changes (New, Open, a restore, Close)? | **Resolved 2026-12-22, answered as recommended:** (a) the controller stops, sets the playhead to 0, and compiles the new document's revision; undo and redo are edits (Q5.38) and keep playing. | 5.2: the document rules |
| Q5.48 | The playground's *Play* stepper (`play.ts`, Phase 3 Q3.21), its *Play in sync* driver (`sync-play.ts`, `sync-check.ts`), and the specs and benchmark that use them: replaced how? | **Resolved 2026-12-22, answered as recommended:** (a) the controller replaces *Play in sync* and its hook, `preview-clock.spec.ts` driving the controller with the same assertions; the stepper stays as the decode check behind `playback.spec.ts` and the benchmark, renamed so it is not taken for playback. | 5.2: *F*'s playground sessions, *D*'s browser checks |
| Q5.49 | What is checked in Chrome by Playwright (headless, muted), what by hand, by whom, and on what material? | **Resolved 2026-12-22, answered as recommended:** (a) every rule in Node with fakes; in Chrome, the controller over the real engine worker and host (latest-request-wins in the render log, an edit while playing, a suspended context, a killed feeder); by hand, the user on Windows in Chrome on the dev server: the hidden tab, the crossfade heard over a second, distinct video fixture, and the sync pattern once more. | 5.2: *D*, *F*'s hand sessions, the fixture media |
| Q5.50 | The engine worker is the app's view's, and the playground also posts `plan`, `capture`, `render` (`renderAt`), and context-loss messages to it, numbering its own requests. How does the controller share it? *(2026-12-22, from the Plan's *B2*.)* | **Resolved 2026-12-22, answered as recommended:** (a) the controller gets the worker through `attachEngine(port)` (answering the detach), posts only `plan` and `render`, takes its request IDs from the port's `nextRequestId()`, the app's one counter, and ignores answers to other IDs; while it is attached the app posts no `plan` or `render` of its own (its `init`, `resize`, `capture`, and context loss stay the app's). | 5.2: *B2*, *B4*, *B7*, *B10* |
| Q5.51 | 5.1's `OpenDocument` has no field that tells a new document (New, Open, a restore) from an edit of the old one. How does the controller see a document change (Q5.47)? *(2026-12-22, from the Plan's *B5*.)* | **Resolved 2026-12-22, answered as recommended:** (a) `OpenDocument` gains `readonly opened: number`, increasing per session at each New, Open, or restore that succeeds and kept by every edit (a change to 5.1's accepted *B1*, with a dated note). | 5.2: *B5*, *B8*'s *B1* changes, the document rules; `app-state`'s store and document controller |
| Q5.52 | Playing an empty movie (a plan of `duration` 0): the clock never reads `running`, so what does `play()` do? *(2026-12-22, from the Plan's *C*, TR10.)* | **Resolved 2026-12-22, answered as recommended:** (a) `play()` still creates and resumes the context in the gesture, starts no run, and resolves `{ ok: false, refused: 'empty' }`, a fifth `PlaybackRefusal` (a change to the proposed *B4*). | 5.2: *C*'s TR10, *B4* |
| Q5.53 | The engine has no message to clear its plan: what is drawn after Close? *(2026-12-22, from the Plan's *C*, DO2.)* | **Resolved 2026-12-22, answered as recommended:** (a) the controller posts nothing on Close; the app's view hides or empties its canvas when there is no document; no `engine` change. | 5.2: *C*'s DO2 |
| Q5.54 | The app hidden during a scrub that paused a run: does the scrub's end restart it? *(2026-12-22, from the Plan's *C*, VS1.)* | **Resolved 2026-12-22, answered as recommended:** (a) no: hiding drops the scrub's remembered run, so the app is paused when shown, as after any hide. | 5.2: *C*'s VS1, SB5 |
| Q5.55 | An app port that throws (`createContext`, `startFeeder`, the engine port's `postMessage` or `nextRequestId`): what does the controller do? *(2026-12-22, from the Plan's *D*, T39, T71.)* | **Resolved 2026-12-22, answered as recommended:** (a) an audio port that throws silences the sound as a refused creation does (`'unsupported'`, one `playback:host-unavailable`), `play()` still resolves, the run goes on on `'system'`; an engine port that throws has its error rethrown asynchronously, the render slot freed, and the next frame posts. | 5.2: *C* (a rule beside ER4), *D*'s T39, T71 |
| Q5.56 | The Chrome case *a plan with no audio plays at the right speed in system mode* needs a controller without `audio` ports, which one controller per session does not give: how is it reached? *(2026-12-22, from the Plan's *D*, D6.)* | **Resolved 2026-12-22, answered as recommended:** (a) the playground's hook disposes the session's controller, makes one without `audio` for that case, and restores the first after it, one controller at a time. | 5.2: *D*'s D6, PG1, PG6 |
| Q5.57 | H3's second, distinct video fixture (Q5.49 (a)): the generator gives every fixture the same tones (440 and 880 Hz), and a fixture module lives in `packages/media/src/fixtures/`, which PD2 and *E* say no session changes. What is made, and where? *(2026-12-22, from the Plan's *F*, C9.)* | **Resolved 2026-12-22, answered as recommended:** (a) the generator's audio spec gains an optional tone frequency (default unchanged, so no existing module changes) and one new module, `video-h264-aac-660hz` (as `video-h264-aac`, tones of 660 and 1 320 Hz), is generated by the Coder on Windows in Chrome with `pnpm fixtures:media` into `media`'s fixture folder; `media.spec.ts` and `jobs.spec.ts` count 17; PD2 and *E* then read "no source file of `media`". | 5.2: *F*'s C9, C11, H3; *D*'s browser totals |
| Q5.58 | Stage 5.3 depends on 5.1, not on 5.2, and would share `app-state`'s root and its exact export list, the playground's `app.tsx` and `app-session.ts`, `tests/media/`, the test instructions, and `AGENTS.md`'s counts with this stage: may its plan and its sessions overlap stage 5.2's? *(2026-12-22, from the Plan's *G*.)* | **Resolved 2026-12-22, answered as recommended:** (a) stage 5.3's plan (docs only, the Planner) may be written once stage 5.2's plan is accepted, never in the same run as another Planner edit of this document; its sessions start after stage 5.2's P. | 5.2: *G*; 5.3's start |
| Q5.59 | The picture at the end: `renderFrame` draws no layer at `t = duration`, so a render the controller posts at the end (after an edit while `ended`, a re-attach, a seek or scrub to the end) shows the background, while a run that ends leaves its last frame. What is drawn at the end? *(2026-12-22, from the Plan's *I*, I14.)* | **Resolved 2026-12-22, answered as recommended:** (a) a render for a playhead at `duration` (> 0) asks the engine for `duration − 1` µs, the movie's last instant, so the end always shows the last frame; `t` stays `duration`; no `engine` change. | 5.2: *C* (a rule beside TR8), *D*'s T19, T49 |
| Q5.60 | The engine's context lost while paused: one render is skipped `context-lost`, nothing asks again, and the engine says nothing when the context is restored. Does the controller redraw? *(2026-12-22, from the Plan's *I*, I19.)* | **Resolved 2026-12-22, answered as recommended:** (b) while `paused` or `ended`, a render skipped `context-lost` is asked again every 100 ms through the scheduler's `setTimeout` until a `frame-ready` or a command; no `engine` change. | 5.2: *C* (a rule beside RQ8), *D* |
| Q5.61 | After AU5's retries run out, the sound is silent `unsupported` until `dispose` (*B3*), so a later click cannot bring it back. Does a later `play()` try again? *(2026-12-22, from the Plan's *I*, I24.)* | **Resolved 2026-12-22, answered as recommended:** (b) the next `play()` clears a silence that `play()`'s failures caused (not AU4's refused creation), makes a new feeder and host on the same context, and runs AU5 again, the new hosts counted against HR3's limit. | 5.2: *B3*, *C*'s AU5 and HR3, *D*'s T27 |
| Q5.62 | The context suspended or interrupted during a run (the system, the audio focus, a device switch): no rule covers it; the picture stops 2 s, then runs on the `'system'` clock with no sound. What does the controller do? *(2026-12-22, from the Plan's *I*, I25.)* | **Resolved 2026-12-22, answered as recommended:** (b) at a frame whose context state is not `running` after the run reached `playing`, the controller pauses as TR4 does; the next `play()` from a click resumes the context in the gesture (AU1). | 5.2: *C* (a rule in CL), *D*; Phase 9 stage 9.5's device run |
| Q5.63 | `preview-clock.spec.ts` reads a synchronous clock reading through the hook's `syncPlay.read()` (`{ t, state, mode }`, with `holding` and `mode` asserted after a seek and a pause); the controller of *B4* has no such reading. How does the spec, under D6's "every assertion as written", read the clock? *(2026-12-22, from the Plan's *K*, K22.)* | **Resolved 2026-12-22, answered as recommended:** (a) *B4* gains `readClock(): PreviewClockReading`, synchronous, the run's clock read at now, or `{ t, state: 'paused', mode: 'system' }` when no clock exists (as `sync-check.ts` does), exported with the controller; the playground's hook's `read()` calls it. | 5.2: *B4*, *C* (a rule beside SB or CL), *D* (a Node test; D6), *F*'s C6 and C11 |
| Q5.64 | C9's `video-h264-aac-660hz` (`38938cb`) draws the same picture as `video-h264-aac` (the same ring colour per frame, the same four quadrants); only its sound differs (660 and 1 320 Hz against 440 and 880 Hz). Q5.49 (a), Q5.57, and *D*'s H3 speak of a distinct second video. Is a crossfade that differs in sound only accepted for H3? *(2026-12-22, from C9's report.)* | **Resolved 2026-12-23, answered as recommended: (a)** accept the sound-only difference; H3 is a listening check; no generator change. | 5.2: *D*'s H3, *F*'s C9 (and a further session under (b)) |
| Q5.65 | No `core` command sets a clip's volume, so C11's hook (`654f71e`) runs `edit('volume')` as a hand-built result through `store.execute`, named `'trim-music-clip'`: a test surface that bypasses "every edit is one command" (AGENTS.md, *Conventions*). Is it accepted? *(2026-12-22, from C11's report.)* | **Resolved 2026-12-23, answered as recommended: (a)** accepted for the test hook only, with a dated note in the hook's doc comment (a to-do for the next Coder session that touches `playback-hook.ts`, else P). | 5.2: *F*'s C11 (the hook), C13 (T91's volume edit), H3 |
| Q5.66 | C12 (`9b6ec09`) feeds `expectIncreasing` and `answeredPosts` the posts since the click instead of the whole watch in `preview-clock.spec.ts`'s pattern and silent cases, because the open document's two `t` = 0 draws precede the click. Is the changed input accepted? *(2026-12-22, from C12's report; *K* K48.)* | **Resolved 2026-12-23, answered as recommended: (a)** accepted: the watch counts the run's posts; posted-equals-counters unchanged. | 5.2: *F*'s C12 (a revert or a change under (b) or (c)), C14, R |
| Q5.67 | May C13 add test-only methods to the playground's playback hook (`apps/playground/src/playback-hook.ts`, which *F*'s C13 row does not list; *B10* lists the hook's methods) so T90, T93, and T94 are asserted as planned? *(2026-12-23, from C13's stopped run; *K* K49.)* | **Resolved 2026-12-23, answered as recommended: (a)** add `diagnostics()` and `stateLog()` to the hook (`playback-hook.ts`, now in *F*'s C13 row, with Q5.65 (a)'s comment); assertions as planned. | 5.2: *F*'s C13 (its files), D7 (T90, T93, T94), *B10*'s note, C14, R |
| Q5.68 | Chrome on Windows posts extra `'jump'` anchors in pairs at random times, about one per 8 s, even before any edit (*K* K50), so T91's whole-run check that an edit adds no anchor fails on both transports in some runs. Is T91 reworked: anchors strictly in about 150 ms around each edit, over the whole run only `'start'` anchors and `framesMissing`? *(2026-12-23, from C13's finishing runs.)* | **Resolved 2026-12-23, answered as recommended: (a)** accept the reworked T91, with C13's other spec and hook adjustments (D7's note). | 5.2: *F*'s C13, D7 (T91), C14, R; [Phase 9](phase-9-android-app.md) stage 9.5 (K50's device check) |
| Q5.69 | T90's Chrome CL2 check ("changes to playing made while the clock did not read running") failed once in C14 on the `'port'` transport because the hook's `stateLog()` re-reads the live clock after the change, which can flip `running` → `holding` in between; the hook cannot get the controller's own reading. How is the check kept? *(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 2.)* | **Resolved 2026-12-23, answered as recommended: (a)** the controller's state carries the clock reading it used for its latest status change (e.g. `PlaybackState.lastReading`, the shape of `readClock()`'s answer; the exact name from remediation 1's Coder report) *(as built by remediation 1, `c7cd6e2`: `PlaybackState.lastReading: PreviewClockReading \| null`, *B3*'s note)*, and `stateLog()` entries carry that reading; the CL2 check exactly as strict. A change beyond *B* as accepted, approved for this purpose only. | 5.2: *B3*'s note, D7 (T90), remediation 1, C14's re-run, R |
| Q5.70 | T90's shared-page case answered `play()` with clock `mode` `'system'` instead of `'audio'` in C14, reproduced only under heavy CPU starvation (the clock's 2 s hold limit falling back by design). How is it treated? *(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 3.)* | **Resolved 2026-12-23, answered as recommended: (a)** a known load flake like Phase 3 G65 (*I*, for the user to confirm at P): the assertion stays; a failing run is re-run and both runs reported. *(**Superseded 2026-12-23 by Q5.71 (a) for the :521 shared shape**, *K* K52: remediation 1 found it at ordinary load, the cold start of a fresh page; (a) still holds for shapes seen only under load, such as T91's window (K50) and G65.)* | 5.2: D7 (T90), *I*'s known limits, C14's re-run, P |
| Q5.71 | T90's shared-page case (`playback-controller.spec.ts` :521, the first case of its worker, on a fresh page) answers `play()` with the clock's `mode` `'system'` in 4 of 7 full runs at ordinary load: the cold start exceeds the preview clock's 2 s hold limit and the clock falls back by design (*K* K52), so Q5.70 (a)'s reading was wrong for this shape. How is T90 kept? *(2026-12-23, from remediation 1's runs.)* | **Resolved 2026-12-23, answered as recommended: (a)** ("I accept"): T90's assertion strict after an unasserted warm-up play; a new Chrome case per transport asserting the cold start's true behaviour (+2 browser tests, 311 → 313 listed). Supersedes Q5.70 (a) for this shape. | 5.2: D7 (T90), remediation 2, C14's re-run, R, P |
| Q5.72 | R's review of `24dc182` found no blocking finding and five should-fix ones: a re-entrant listener (R1 to R4), a seek during a pending `host.play()` that then answers `unsupported` (O4), and three missing tests (D14, F4, P5); also S1 (rule tags in source comments) and the note R5 (`-0`). What is done with them? *(2026-12-23, from R's reports; *K* K53.)* | **Resolved 2026-12-23: (a)**, the user's choice: a Coder's remediation 3 fixes R1 to R4 and O4, adds the D14, F4, and P5 tests, normalises `-0`, and removes the rule tags from source comments, under new rules ER6, TR12, and TR13 (*C*) and tests T105 to T110 (*D*); then C14 re-run 2 and R's re-check. The user also confirmed RV6's literal reading (F4). | 5.2: remediation 3, C14 re-run 2, R's re-check, H2, H3, P |
| Q5.73 | R's re-check of `03f0c2c` found five more failures, all from notifications sent outside a command: a listener's command on a notification from a background audio event (AU5's retire, a host failure, the poll, a recovery) is undone or leaves a host and a feeder open after `dispose` (N1, N1b/N2, N2b, N11), and the plan feed notifies an emptied plan's state before its clamp (N12, N12a: `t` above `duration` 0). What is done with them? *(2026-12-23, from `C:/tmp/r52-C-report.md` and `C:/tmp/r52-C.md`; *K* K54.)* | **Resolved 2026-12-23: (a)**, the user's choice: a Coder's remediation 4 brings those notifications under ER6's deferral and epoch guards (new rule ER7) and clamps before notifying (new rule RV7), with tests T111 to T116 (*D*); then C14 re-run 3 (once) and R re-check 2 on the new diff. | 5.2: remediation 4, C14 re-run 3, R re-check 2, H2, H3, P |
| Q5.74 | `preview-clock.spec.ts` :673 on the shared page (the sync pattern's clock rate, a Phase 4 assertion ported unchanged by C12, never loosened) has failed three times since C12 in about ten full runs, never in a run of the file alone, each time passing on a re-run: C14's headed run (flashes `[15]`), remediation 2's headless H2 (a rate deviation of 0.00215), and C14 re-run 3's headless run ("the clock advanced 9940.5 ms in 10010.5 ms", 0.00699, over the 0.002 tolerance), each with :1171, its cascade; the deviations vary from 0.2 % to 0.7 %, not a fixed offset. Phase 4's gate had it clean in three headless runs and one headed, with the old driver. How is it treated? (a) accept it as a known load flake with the re-run rule; (b) a Coder's diagnosis session in Node and Chrome; (c) loosen the tolerance. *(2026-12-23, from C14 re-run 3; *K* K55, *I*.)* | **Resolved 2026-12-23: (a)**, the user's choice, as recommended: a known load flake; the assertion and its tolerance unchanged; a failing run is re-run once (the file alone) and both runs reported. | 5.2: *I*'s known limits, P |
| Q5.75 | R re-check 2 of `816f684` found the same family one layer out: a listener of the **session store** that calls a controller command synchronously on a diagnostic the controller reports inside its own work (`reportDiagnostic`, the store notifying at once) is undone, restarts a run after `dispose`, leaves a host and a feeder unclosed, makes `play()` throw or never settle, or leaves `scrubbing` while playing (E1, E1b, E2, E2b, E3, E10, E11, E12; E1 marked blocking in the Reviewer's draft); 29 failures in 56 firings of a store-listener chaos configuration, in a random harness of 160 000 steps whose other configurations failed once, a harness artefact. ER6 and ER7 cover only the controller's own listeners. What is done? (a) a documented contract with a known limit; (b) a third remediation routing session-store reports through the deferral; (c) a Planner redesign of the notifications through one outbox. *(2026-12-23, from `C:/tmp/r52-D.md` and the draft `C:/tmp/r52-D-report.md`; *K* K56.)* | **Resolved 2026-12-23: (a)**, the user's choice: **the listener contract**: listeners of the controller (`subscribe`) and of the session store must not call controller commands synchronously from within a notification; they defer (a microtask or the next frame). ER6 and ER7 stay as hardening for what they cover; E1, E1b, E2, E2b, E3, E10, E11, E12 and the notes N3, N5, N6, N7, N9, E5 are known limits of stage 5.2 (*I*), revisited in Phase 6 stage 6.3; no further remediation; R closed with notes. | 5.2: *B3*, *C* (ER6, ER7), *I*, *K* K56, P (architecture §6, §14.1); [Phase 6](phase-6-desktop-shell.md) stage 6.3 |
| Q5.76 | How does the export reach `renderFrame`, which `@moviemaker/engine` does not export? (a) a new root function that makes a renderer giving one `VideoFrame` per time; (b) a new engine worker message answering a `VideoFrame`; (c) the development `capture` message; (d) export `renderFrame` and its parts as they are. *(2026-12-24, stage 5.3's plan.)* | **Resolved 2026-12-24, answered as recommended:** (a), a frame renderer in `engine`'s root over the same `renderFrame`; the worker protocol unchanged. | 5.3: *B* (the engine interface), the engine session |
| Q5.77 | On which thread does an export run? (a) one export worker of its own that renders, mixes, encodes, and muxes; (b) the preview's engine worker; (c) two export workers, picture and sound; (d) encoding on the page. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), one dedicated worker per export, ended with it. | 5.3: *A*, *B*, every session after the engine's |
| Q5.78 | In which package do encoding and muxing live? No package muxes today. (a) `media`; (b) `app-state`; (c) the app's own worker file; (d) a new package. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a) `media`, where Mediabunny is already allowed. | 5.3: *B* (`media`'s interface), *E*, the `media` session |
| Q5.79 | Who owns the `VideoEncoder` and the `AudioEncoder`: (a) Mediabunny's sample sources; (b) our own encoders, Mediabunny only muxing; (c) our own for video, Mediabunny's for audio? *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a); it also corrects the AAC encoder's start delay, which our own would have to do. | 5.3: *B*, *C* (backpressure), the `media` session; Q5.86's queue threshold |
| Q5.80 | How do the encoded bytes reach `ExportSink`, a UI-thread interface with one write at a time, and how is the MP4 laid out? (a) one block at a time to the page, answered before the next; (b) several blocks in flight; (c) the sink opened in the worker; (d) the whole file in memory. Layout: (i) index at the end; (ii) fragmented; (iii) space reserved at the start. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a) with blocks of about 1 MiB, and (i). | 5.3: *B* (the worker's messages), *C*, the `media` and controller sessions |
| Q5.81 | Where does the mixer run for an export, and who owns its mix feed and prepared-audio reader? (a) in the export worker, which makes and closes its own; (b) in a second worker for sound; (c) in the preview's feeding worker. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), each 10 s of sound mixed just before the 10 s of picture it belongs to. | 5.3: *B*, *C* (mixing), the worker session |
| Q5.82 | Where does the code live that joins the renderer (`engine`), the mixer (`audio`), and the writer (`media`) inside the export worker? (a) `app-state`'s root exports `startExportWorker`, the app owns a short worker file; (b) all of it in the app's worker file; (c) as (a), behind a separate entry point of `app-state`; (d) a new package. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B*, *E*, the worker session; Q5.91 |
| Q5.83 | What are the export controller's seams: (a) `createExportController` in `app-state`, made by the app over the session, as the playback controller is; (b) a part of the session; (c) a part of the playback controller? *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), with `exportSink`, `keepAwake`, `resolveAsset`, and a worker factory passed by the app. | 5.3: *B* (the controller's interface), the controller session |
| Q5.84 | How many video decoders does an export use while the preview may hold two and the job worker one? (a) the capability profile's number, two, the preview's kept; (b) one; (c) two, the preview's released first. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a) for the skeleton, measured on devices in Phase 9 stage 9.5. | 5.3: *B*, *C*, *I*, the worker session |
| Q5.85 | What does the controller accept as the export's settings, stage 5.4 owning the preset data? (a) a plain settings object, with one constant for Q5.2's preset; (b) a preset ID; (c) nothing, the one preset built in. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B*, the `media` and controller sessions; 5.4's preset data |
| Q5.86 | Which encoder settings does the one preset use (Q5.2 fixed only 1080p, 30 fps, MP4, H.264, AAC)? (a) those the capability checks already ask about: H.264 High level 4.0 at 8 Mbit/s, AAC at 192 kbit/s; (b) a higher video bitrate; (c) a quality level in place of a bitrate. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), provisional, with a key frame every 2 s. | 5.3: *B*, *C*, the `media` session; 5.4 |
| Q5.87 | What size is a "1080p" export of a project that is not 16:9? No document says. (a) the largest even size of the project's proportions inside 1920 × 1080, or inside 1080 × 1920 when it is taller than wide; (b) always inside 1920 × 1080; (c) always 1920 × 1080, with bars; (d) refuse it for now. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (the output size), the controller session; specification §2 or §9 |
| Q5.88 | "Pending jobs run first": which jobs, and who submits them? Only `probe`, `thumbnail`, and `prepared-audio` exist. (a) the controller prepares every sound the plan hears, through `session.media`, before the worker starts; (b) the worker starts at once and the controller prepares what its feed reports missing; (c) the app prepares, and the controller refuses to start until all is ready. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), with a probe first for an asset this session has not probed yet. | 5.3: *B*, *C* (jobs), the controller session; stage 5.4's criterion on prepared audio |
| Q5.89 | Which accepted interfaces change? (a) only `DiagnosticKind`, which gains `'export'`; the export's state stays in its controller; (b) none, export problems reported under existing kinds; (c) as (a), and an export slice in the store. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B*, the controller session |
| Q5.90 | Does stage 5.3 need a third-party dependency, a platform adapter change, an Electron IPC channel, an Android permission, a project file change, or a preset family? (a) none of them; (b) an addition to `ExportSink`'s request, such as the expected size. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), none. | 5.3: *B*, the plan's scope |
| Q5.91 | Approve the manifest, tsconfig, lockfile, lint, Playwright, CI, and Vite changes of stage 5.3? (a) none is needed under the recommended answers, but the five for the memory run, asked in Q5.117 and Q5.122; other answers need those listed in the *Options*. *(2026-12-24; amended the same day.)* | **Resolved 2026-12-24, answered as recommended:** (a), none but those five. | 5.3: *E*, every session |
| Q5.92 | Is the export worker and its controller a new architectural pattern, or in conflict with an active ADR? (a) neither, no ADR, the architecture updated from the code; (b) an ADR for "one export worker does everything". *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B*, *P*'s documents |
| Q5.93 | What does a second `start` answer while an export runs? (a) it is refused as `busy`, the first goes on; (b) it waits in a queue; (c) it replaces the first. Two browser tabs: a known limit? *(2026-12-24, stage 5.3's plan, behaviour and testing questions, Q5.93 to Q5.121.)* | **Resolved 2026-12-24, answered as recommended:** (a), two tabs a known limit. | 5.3: *C* (start), *I*, the controller session |
| Q5.94 | Which starts are refused at once, with nothing opened? (a) no document, an empty movie, a movie too long, a gesture in progress, a codec this browser cannot encode, a disposed controller; (b) as (a), but a start during a gesture exports the last finished edit. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). A read-only project exports, as settled. | 5.3: *B* (the refusals), *C*, the controller session |
| Q5.95 | What does an export do when the plan already has a problem: a missing file, an unknown preset, a clip longer than its source? (a) `start` answers the list of problems, and exports only when called again with consent; (b) it refuses; (c) it exports and only reports. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B* (`start`'s options), *C*, the controller session; Q5.96 to Q5.98 |
| Q5.96 | What if a pending job fails: a sound cannot be prepared, or its file is gone or changed? (a) the export fails before anything is encoded, unless the user consented under Q5.95 (a); (b) it always goes on with silence; (c) it always fails. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (jobs), the controller session |
| Q5.97 | What does a non-zero missing-frame count or a fill's issue do to an export (stage 5.3's criterion from Phase 4)? (a) the export fails and leaves no file; (b) silence in the file and a diagnostic; (c) the sound is prepared again once, then as (a). *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), except for a sound the user accepted as missing. | 5.3: *C* (mixing), the worker session |
| Q5.98 | What does a picture that cannot be drawn as planned do to an export: a source frame missing or failing to decode, a preset whose program fails, a render error? (a) the export fails; (b) it goes on with what the preview would show, and a diagnostic; (c) the frame is tried once more, then as (a). *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), except for what the user accepted at the start. | 5.3: *B* (the frame renderer's answers), *C*, the engine and worker sessions |
| Q5.99 | What does a lost graphics context do to an export? (a) the export fails; (b) it waits for the context to come back, draws the frame again, and goes on. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a) for the skeleton. | 5.3: *B*, *C*, *I*, the engine and worker sessions |
| Q5.100 | In which order does an export open its file, take the keep-awake lock, and run the pending jobs? (a) checks, then the file, then the lock, then the jobs, then the encoding; (b) the jobs first, the file just before the encoding. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (the order), the controller session |
| Q5.101 | Which file name does an export suggest, and what happens to an earlier export of that name? (a) the project file's name, or "Movie" for one never saved, and an earlier export is never replaced unless the user says so in the system's own dialog; (b) the app must always pass a name; (c) an earlier export is replaced. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B* (`start`'s options), *C*, the controller session; specification §1 |
| Q5.102 | How is the file closed or removed on every path: cancel, a failure in each phase, a dead worker, `dispose()`, the page closing, a crash? (a) one ending used by every path, and the start-up sweep for what a closed page or a crash leaves; (b) as (a), and the page also tries to remove it while closing; (c) as (a), and the browser asks before the page closes. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a); (c) belongs to the apps. | 5.3: *C* (the ending), *D*, *I*, the controller session |
| Q5.103 | What is reported when a cancel comes too late, while the finished file is being put in its place (Phase 3 Q3.15)? (a) the truth: the export ends as done, with its file, and the cancel says it came too late; (b) the file is then deleted; (c) Cancel is not possible in that last moment. *(2026-12-24; the criterion's wording amended the same day for a `close()` that succeeds only after the export was given up, see the Options and Q5.112.)* | **Resolved 2026-12-24, answered as recommended:** (a), with the criterion "cancel at any point leaves no output file" worded to match. | 5.3: *B* (`cancel`'s answer), *C*, *H*, the controller session |
| Q5.104 | What does playback do during an export? (a) the app pauses it when the export starts, and playing again is not prevented; (b) paused and locked until the export ends; (c) nothing changes. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C*, *I*, the playground session; Q5.89 if (b) |
| Q5.105 | What do an edit, an undo, or a redo do to a running export? (a) nothing: the export is of the edit as it was at the start; (b) editing is refused while it runs; (c) the export is cancelled. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C*, the controller session |
| Q5.106 | What do New, Open, a restore, and closing the project do to a running export? (a) it goes on to its end; (b) it is cancelled; (c) they are refused while it runs. And closing the session: always cancelled? *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a); closing the session cancels it. | 5.3: *C*, the controller and playground sessions; [Phase 6](phase-6-desktop-shell.md) stage 6.3 |
| Q5.107 | What does a hidden page or window do to a running export? (a) it goes on; (b) it pauses until shown; (c) it is cancelled. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a) here; Android's pause stays in Phase 9 stage 9.5. | 5.3: *C*, *I*, the controller session |
| Q5.108 | What do the controller's state and progress look like, the pending jobs having no frames to count? (a) one state with a step name, and each step's own count: sounds prepared of a total, then frames of a total; (b) one percentage for everything; (c) progress only while frames are encoded. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), told at most about 10 times a second. | 5.3: *B* (the state), *C*, the controller session; Q5.89 |
| Q5.109 | How is the time left estimated? (a) from the speed of about the last 10 s, only while frames are encoded and only after the first 3 s; (b) from the average since the first frame; (c) not in this stage. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), numbers provisional. | 5.3: *C* (progress), the controller session |
| Q5.110 | What is the export controller's notification model, and what may a listener do? (a) every input handled one at a time to its end, and listeners and diagnostics told only afterwards, from a microtask, so a listener may call `start`, `cancel`, or `dispose`; (b) listeners told at once, with the deferral rules of stage 5.2; (c) listeners told at once, and forbidden to call the controller. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). To be settled before any state-machine code (Q5.72, Q5.73, Q5.75). | 5.3: *B* (the contract), *C*, *D*, the controller session |
| Q5.111 | What do `start`, `cancel`, and `dispose` answer? (a) `start` one promise that settles once with how the export ended (refused, done, cancelled, failed), and `cancel` and `dispose` once everything is cleaned up; (b) `start` answers when the export is accepted, the ending read from the state. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). None of them ever rejects. | 5.3: *B*, *C*, the controller session |
| Q5.112 | What if the worker, an encoder, the renderer, or a write stops answering? (a) one watchdog: no progress of any kind for 60 s ends the export as failed; (b) none, the user presses Cancel; (c) a limit of its own for each step. *(2026-12-24; amended the same day: under (a), a file that is given up can turn out whole, see the Options and Q5.103.)* | **Resolved 2026-12-24, answered as recommended:** (a), 60 s provisional. | 5.3: *C*, *D*, the controller session |
| Q5.113 | What does an export do when the keep-awake lock is refused or not there? (a) it goes on, with a diagnostic; (b) it fails; (c) it asks. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (the lock), the controller session |
| Q5.114 | How is the lock checked against one really granted, and on which platforms (the criterion from Phase 3)? (a) a case in the export's browser spec that asserts it in the headed run, on the browser on this Windows machine, the one platform this stage ships; (b) a hand check only. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a); Electron in Phase 6 stage 6.2, Android in Phase 9 stage 9.3. | 5.3: *D*, *H*, the browser-tests session |
| Q5.115 | Does a movie with no sound at all get a sound track? (a) no, picture only; (b) yes, a silent one. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C*, the `media` and worker sessions; Q5.119 |
| Q5.116 | How many frames does an export have when the movie's length is not a whole number of frames? No document says. (a) every frame that begins before the end, so the picture may last up to one frame longer than the movie; (b) rounded to the nearest; (c) as (a), the last frame shortened to end exactly with the movie. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (the frames), the worker session; 5.4's duration check |
| Q5.117 | How is flat memory measured? (a) a separate automated run outside the gate, a 10-minute 1080p export in headed Chrome, the memory of all of Chrome's processes read from Windows, passing when it grows by at most 100 MB from minute 2 to the end; (b) the same by hand with the Task Manager; (c) a script memory figure inside the gate. It needs configuration changes if (a). *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), with its configuration changes approved here. | 5.3: *D*, *E*, *H*, the memory session |
| Q5.118 | How long and how large are the exports tested in a browser, how is the file checked, and what is left to stage 5.4? (a) movies of 1 to 3 s at 320 × 180, one of 2 s at 1080p, checked for tracks, frame count, and length; the sync and smoke tests stay in 5.4; (b) longer ones at full size; (c) no browser export before 5.4. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *D*, the browser-tests session; 5.4 |
| Q5.119 | Which command runs the export specs, and what happens on CI, whose Linux Chrome has no AAC encoder? (a) `pnpm test:golden`, the cases that need an encoder the browser lacks skipped there with a checked reason, never on Windows; (b) a command of their own, not run on CI; (c) a WebM test export that CI can encode. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *D*, *E*, the browser-tests session; 5.4's smoke command |
| Q5.120 | How do the Chrome cases start exports and cause faults? (a) a test hook that wraps the parts the app gives the controller, plus a playground-only worker file with a faulty source; faults inside the graphics context in Node only; (b) fault switches in the product code; (c) Chrome tests only the success and the cancel. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *B* (the hook's methods), *D*, the playground session |
| Q5.121 | Which checks does the user run by hand? (a) two: play an exported file in a common player, and one long export with the computer's sleep set short and the tab hidden for a while; (b) only the first; (c) none, all left to stage 5.4. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a), with a "Save exported file" link added to the playground. | 5.3: *F* (the hand checks), *H*, the playground session |
| Q5.122 | May `apps/playground/tsconfig.node.json` name the memory run's new Playwright configuration file? Q5.117 (a) does not list this file. Asked only if Q5.117 is answered (a). (a) yes, one line, so the file is type-checked like the three others; (b) no, it is left out of the type check. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *E*, *G*, the memory session |
| Q5.123 | What does an export do with what a project can store but the app cannot draw or play yet (text and captions, effects, clip fades, stabilization, ducking, the sound of a clip at a changed speed)? (a) the file is as the preview shows and plays it, with no message, a known limit until Phase 8; (b) they are listed as problems the user must accept. *(2026-12-24; ducking and stabilization added the same day.)* | **Resolved 2026-12-24, answered as recommended:** (a). | 5.3: *C* (PS1, CH6, XG3), *I*, the controller session |
| Q5.124 | May session C1, a throwaway check in Chrome that commits nothing, run before the plan is accepted? (a) yes, on the user's word; (b) no, it waits like every other session. *(2026-12-24.)* | **Resolved 2026-12-24, answered as recommended:** (a); moot, since the plan was accepted with the answer and C1 runs after it. | 5.3: *F*, C1 only |
| Q5.125 | What does an export do when its sounds, prepared whole, need more than the cache's 2 GiB (about 93 minutes), so that preparing one deletes another? With nothing done, it fails at every try. (a) the page keeps each prepared sound open until the export ends, which already protects it from deletion; (b) such an export is refused at the start; (c) a known limit; (d) a larger cache. *(2026-12-24, from the Plan's *I*, I8.)* | **Resolved 2026-12-24, answered as recommended:** (a), one more part passed by the app, which the plan assumes. | 5.3: *B4*, *B8*, *C* (PS7, EN2, EN3, EN6), *D* (T38a, T96a, T109a, T125a), C6, C9, C12, C13, C16, C19 |
| Q5.126 | How long may an export wait for one picture? The frame source gives up after 10 s, and architecture §9 says so. (a) no limit of its own during an export: only the watchdog of Q5.112 decides; (b) 10 s, as in the preview; (c) 60 s, the watchdog's number. *(2026-12-24, from the Plan's *I*, IG3, and *K*, K27.)* | **Resolved 2026-12-24, answered as recommended:** (a), which the plan assumes. | 5.3: *B7*, *C* (WP11), *D* (T57a), C8 and C18; architecture §9 in P2 |
| Q5.127 | Who ends the page's parts (export controller, then playback, then session) when the playground's page closes? Nothing does today. (a) nobody at that moment: the order is one function, tested in Node and called for real by a Chrome case; (b) the page also calls it while it closes; (c) nobody, and only the Node test with fakes. *(2026-12-24, from the Plan's *H*, EC8, and *K*, K42.)* | **Resolved 2026-12-24, answered as recommended:** (a), which the plan assumes. | 5.3: *B8*, *C* (XG6), *D* (T118, T138a), C16, C18, C20 |
| Q5.128 | At what size does an export decode photos? Architecture §9 says reduced to "the largest size needed (export resolution × maximum Pan & Zoom factor)"; the code never does that, in the preview either. (a) full size, as the preview; §9 is corrected; (b) reduced, in the export only; (c) reduced to one and the same limit in preview and export. *(2026-12-24, from the Plan's *K*, K28.)* | **Resolved 2026-12-24, answered as recommended:** (a), which the plan assumes. | 5.3: C8; *I* (I28, KL13); architecture §9 in P2 |
| Q5.129 | What does the user's consent to problems (Q5.95 (a)) cover? The second `start` checks again and, after an edit, may find a problem that was not in the list the user saw. (a) all that this check finds; each is reported afterwards; (b) only the problems of the list, which the app hands back; a new one is asked about again; (c) as (b), but the controller remembers its last list, so the interface does not change. *(2026-12-24, from the plan's review, A8.)* | **Resolved 2026-12-25, answered as recommended:** (a), which the plan assumes. | 5.3: **C9**, and so all after it, not C1 to C8; *B5* under (b); *C* (CH7), *D* (T85), *H* (EC3), *I* (I11) |
| Q5.130 | What does the memory run (T151) do about noise? In C23's 2-minute try single values swung by 421.9 MB within a minute, over the 100 MB at which Q5.117 (a) stops and asks. (a) keep the pass rule, the means of two minutes at most 100 MB apart, and apply the noise stop to those means; (b) a steadier number, such as the lowest value of each minute or longer windows, with the same limit; (c) a higher limit. *(2026-12-25, from session C23.)* | **Resolved 2026-12-25, answered as recommended:** (a). The pass rule and the 100 MB are unchanged. | 5.3: C25 and R4's memory run only; *D9* and the memory spec under (b) or (c) |
| Q5.131 | What is done about the memory run's failure? In C25 the mean of the last minute was 203.1 MB above that of the second, limit 100; the cause is unknown. (a) diagnose first: memory per process and a longer run, the pass rule unchanged; (b) change the pass rule or the limit; (c) accept the growth as a known limit. *(2026-12-25, from session C25.)* | **Resolved 2026-12-28, in two steps.** First, as recommended, (a): the pass rule and the 100 MB unchanged; session C26 then ended as "still unknown". **Then, the same day, (b)** ("Decision: b)"): the last minute is compared with minute 6 instead of minute 2, the 100 MB stay, the movie has 30 minutes, and one confirming run is made. | 5.3: C27, then R, H1, H2, P, and the exit criterion on memory; *D9* and the memory spec under (a) or (b); *I* under (c) |
| Q5.132 | What is done about R5's two hard findings, both remediation rounds being used (`preparation.ts`: a throwing probe `cancel()` stops the others from being cancelled; `encode-movie.ts`: with accepted and unaccepted sounds in one fill the message calls them all not accepted)? (a) a third remediation round for those two findings only, then the gate whole and once, a review of that commit, the 30-minute memory run, H1, H2, P; (b) known limits. *(2026-12-29, from R5; *F*, "R's result".)* | **Resolved 2026-12-29, answered as recommended: (a)** ("let's continue with the recommendations"): a third remediation round, for those two findings only; the rule "at most two rounds" (§3, 5.3's *Plan*) is passed once, by the user. J2, J3, J10 to J14, R5's judgement calls, and the survivors of R3 are not in it. | 5.3: remediation 3, the gate, a review of its commit, C27's memory run again, H1, H2, P |
| Q5.133 | What is done about the `.crswap` file that stays in the app's storage after all of Chrome ends during an export (R4: it stays for good, up to nearly a movie; 29 MB seen)? (a) a known limit, no code change, Q5.13 (G49 (b)) unchanged; (b) the app deletes it, through the app's own OPFS call, at the next start. *(2026-12-29, from R4; KL8.)* | **Resolved 2026-12-29, answered as recommended: (a)** ("let's continue with the recommendations"): a known limit; no code change; Q5.13 unchanged. KL8 says "stays" since P1. | 5.3: *I* (KL8, NS27, I18), P |
| Q5.134 | The memory run of record passes only through its last reading (+63.8 MB with it, +100.2 without, limit 100; J11). (a) accept it as met by the rule as written, J11 a known limit; (b) leave the last reading out and run once more; (c) first diagnose the graphics process's rise. *(2026-12-29, from P1.)* | **Resolved 2026-12-29, answered as recommended: (a)** ("Q5.134: a"): "Memory stays flat" is met by the rule as written; that the run passes only because of its last reading is a known limit (J11). | 5.3: completion |

## Options

Each question's options with their consequences. The "Waits for Qx" marks were removed on
2026-12-19, when the questions were answered, except Q5.26's. What this run did not check
against the code is said beside the question.
Every question was answered on 2026-12-19, as recommended; each paragraph keeps its options, led
by the answer. Q5.2 and Q5.4 have no paragraph here: their answers are in the table.
*(2026-12-22: Q5.27 to Q5.49, for stage 5.2's plan, are open; each paragraph after Q5.26's gives
the options, what each costs, and a recommendation, checked against the code at `23b7c91`. Later
the same day Q5.50 and Q5.51 were added from the Plan's *B*, open, in the same form, Q5.52
to Q5.54 from its *C*, and Q5.55 and Q5.56 from its *D*, and Q5.57 from its *F*, and Q5.58
from its *G*, and Q5.59 to Q5.62 from its *I*, and Q5.63 from its *K*.)*
*(2026-12-22, later: the user answered Q5.27 to Q5.63 as recommended, with the plan's
acceptance; each paragraph keeps its options, led by the answer. No question is open; the next
free number is Q5.64.)* *(2026-12-23: the user answered Q5.64, Q5.65, and Q5.66, raised by C9, C11,
and C12, as recommended, (a) each. No question is open; the next free number is Q5.67.)*
*(2026-12-23, later: Q5.67 added from C13's stopped run, open; the next free number is Q5.68.)*
*(2026-12-23, later still: the user answered Q5.67 as recommended, (a). No question is open;
the next free number is Q5.68.)*
*(2026-12-23, later: Q5.68 added from C13's finishing runs and answered by the user the same
day as recommended, (a). No question is open; the next free number is Q5.69.)*
*(2026-12-23, later: Q5.69 and Q5.70 added from C14's failed gate and remediation 1, and
answered by the user the same day as recommended, (a) each. No question is open; the next free
number is Q5.71.)*
*(2026-12-23, later: Q5.71 added from remediation 1's runs and answered by the user the same
day as recommended, (a); it supersedes Q5.70 (a) for T90's shared-page shape. No question is
open; the next free number is Q5.72.)*
*(2026-12-23, later: Q5.72 added from R's review of `24dc182` and answered by the user the same
day, (a). No question is open; the next free number is Q5.73.)*
*(2026-12-23, later: Q5.73 added from R's re-check of `03f0c2c` and answered by the user the
same day, (a). No question is open; the next free number is Q5.74.)*
*(2026-12-23, later: Q5.74 added from C14 re-run 3, **open**; the next free number is Q5.75.)*
*(2026-12-23, later: Q5.75 added from R re-check 2; the user answered Q5.74 and Q5.75 the same
day, (a) each ("a and a"). No question is open; the next free number is Q5.76.)*
*(2026-12-24: Q5.76 to Q5.92 added for stage 5.3's plan, its structure and interface questions, all
**open**; the facts were read at `fbb4f7a`. "Blocks" names the parts of stage 5.3's plan, which is not
written yet; its part *F* maps them to sessions. The behaviour and testing questions follow, from
Q5.93.)*
*(2026-12-24, later: Q5.93 to Q5.121 added, the behaviour, lifecycle, and testing questions of the same
plan, all **open**; the next free number is Q5.122.)*
*(2026-12-24, later: Q5.122 added from the same plan's part *B*, **open**; the next free number is
Q5.123.)*
*(2026-12-24, later: Q5.123 added from the same plan's part *C*, **open**; the next free number is
Q5.124.)*
*(2026-12-24, later: Q5.124 added from the same plan's part *F*, **open**; the next free number is
Q5.125.)*
*(2026-12-24, later: Q5.125 added from the same plan's part *I*, **open**; the next free number is
Q5.126.)*
*(2026-12-24, later: Q5.126 and Q5.127 added while the same plan was repaired, both **open**; Q5.82, Q5.91,
Q5.102, Q5.103, Q5.107, Q5.112, Q5.120, and Q5.123 amended, none answered. The next free number is Q5.128.)*
*(2026-12-24, later: Q5.128 added from the same plan's K28, **open**; Q5.125 amended, not answered. The next free
number is Q5.129.)*
*(2026-12-24, last: the user answered Q5.76 to Q5.128 as recommended, (a) each ("I accept your suggestions"),
and accepted stage 5.3's plan ("accept the plan, go"); Q5.124 is thereby moot. No question is open; the next free
number is Q5.129.)*
*(2026-12-24, after the plan's independent review: Q5.129 was added from its finding A8, first needed by session C9 of
stage 5.3. The next free number is Q5.130.)*
*(2026-12-25: the user answered Q5.129 as recommended, (a) ("5.129 a"). No question is open; the next free number is
Q5.130.)*
*(2026-12-25, later: Q5.130 added from session C23's stop condition; it concerned C25 and R's memory run only. The
next free number is Q5.131.)*
*(2026-12-25, last: the user answered Q5.130 as recommended, (a) ("5.130 a, commit the docs"). No question is open; the
next free number is Q5.131.)*
*(2026-12-25, after session C25: Q5.131 added from its failed memory run, **open**. The next free number is Q5.132.)*
*(2026-12-28: the user answered Q5.131 as recommended, (a). No question is open; the next free number is Q5.132.)*
*(2026-12-28, after session C26: the user answered Q5.131 again, now (b). It keeps its number, since (b) was one of its
options. No question is open; the next free number is Q5.132.)*
*(2026-12-29, after session R and its remediation 2: Q5.132 and Q5.133 added from R5's two hard findings and R4's `.crswap`
file, each answered by the user as recommended, (a). No question is open; the next free number is Q5.134.)*
*(2026-12-29, P1: Q5.134 added from the memory run of record; answered by the user the same day, (a). No question is open; the
next free number is Q5.135.)*

**Q5.1 (Zustand and Immer).** *Answered 2026-12-19: (c), a hand-written store, no Immer.*
Verified (2026-12-18, `npm view`, recorded by the Planner):
Zustand 5.1.0 is MIT, has no dependencies, declares `react`, `immer`, and
`use-sync-external-store` as optional peers, ships ESM through `exports`, and has a React-free
entry point, `zustand/vanilla`; Immer 11.2.15 is MIT, has no dependencies, is marked
side-effect-free, and is 1.1 MB unpacked; neither has an install script, so `allowBuilds`
stays empty. `core`'s commands already return new immutable revisions and its history keeps
them, so the store's own state is a few references (revision, history, selection, notices,
diagnostics) that object spreads update without a draft library. **(a) Zustand
(`zustand/vanilla`) and Immer:** the architecture's §2 wording as written; Immer adds a
dependency whose job `core` already does. **(b) Zustand's `zustand/vanilla` without Immer:** one
dependency, React-free, with middleware (devtools, persist) available later; architecture §2
amended to drop "Immer-like". **(c) A hand-written store** (`getState`, `setState`,
`subscribe`, in Zustand's style; a few dozen lines, tested in Node): no dependency, no lockfile or
lint change for `app-state`; architecture §2's "Zustand-like" still holds, "Immer-like" dropped.
**(d) Zustand with its React binding (`zustand`):** needs React in `app-state` (Q5.6 (a) or
(b)). **Recommended: (c)**, or (b) if the user prefers a maintained library; either way no
Immer. The original recommendation "Yes" is withdrawn in favour of this choice.

**Q5.3 (when autosave runs).** *Answered 2026-12-19: (i) (a), (ii) (a), (iii) (a), (iv) yes,
(v) yes, (vi) yes.*
Sub-choices, each needed by the plan:
(i) *Interval:* **(a)** 60 s while the document has changes not yet autosaved; (b) 30 s;
(c) 120 s. (ii) *"Significant commands"* (architecture §6): **(a)** every new history entry
(one per gesture or compound operation, as `core`'s history counts them), debounced so that at
most one autosave starts per 5 s; (b) a named list of commands (add, remove, reorder clips; add
media); (c) none, the interval alone. (iii) *A gesture in progress:* **(a)** the autosave waits
until the gesture ends and never writes a transient revision; (b) it writes the last committed
revision while the gesture continues (serialisation on the main thread may cost the gesture a
frame). (iv) *Only when changed since the last autosave* (by revision identity): **yes**.
(v) *Never when read-only:* already an exit criterion; confirm. (vi) *One autosave at a time:*
a tick while one is writing is coalesced into one more after it. **Recommended: (i) (a),
(ii) (a), (iii) (a), (iv) yes, (vi) yes.** Verified at `e320c50`
(`packages/core/src/history/history.ts`): `History` is immutable, with `past`, `present`,
`future`, `limit`, and an optional `gesture` (`base`, `transient`); `currentRevision` gives the
revision to draw. So "a new history entry" is a new `present` object, "a gesture in progress" is
`gesture` being set, and the dirty flag of Q5.12 (a) compares `present` with the last saved
project by identity; the store needs no history of its own beyond `core`'s.

**Q5.6 (React).** *Answered 2026-12-19: (d), no React in `app-state`.*
The notes record that `tools/lint/package-boundary.test.ts` asserts every
package, `app-state` included, rejects `react`, and that `allowedImports['app-state']` holds no
third-party import; the playground already depends on `react`, `react-dom`, and `@types/react`.
**(a) React and `@types/react` in `app-state`, hooks in its root:** `packages/app-state/package.json`,
`allowedImports['app-state']` in `eslint.config.js`, that test's block, and the lockfile change;
the store's Node tests then need React (and a renderer for hook tests: a further dependency
question). **(b) A separate entry point `@moviemaker/app-state/react`:** as (a), plus an
`exports` entry, an `entryIsolation` row, and their lint tests; the root stays React-free.
**(c) A new package for the hooks** (or `ui-kit`): a new package row in architecture §4 and every
table in `eslint.config.js`; not checked whether `ui-kit` may import `app-state`. **(d) No React
in `app-state`:** the store exposes `getState` and `subscribe`; each app writes its few hooks
over React's `useSyncExternalStore`; no lint or manifest change; architecture §14.1 ("both apps
use them through React hooks") still holds, the hooks being the apps'. Two apps would each carry
the same few lines until Phase 6 or 9 moves them. **Recommended: (d).**

**Q5.7 (browser asset location).** *Answered 2026-12-19: (a), the running operating system's
key.*
Verified at `e320c50`: `AssetPlatform` is
`'windows' | 'macos' | 'linux' | 'android'` and `AssetLocations` a partial record over it,
"opaque strings to `core`" (`packages/core/src/model/asset.ts`); the version-1 schema accepts any
non-empty string under those four keys, rejects any other key (`unrecognized-key`), and rejects an
asset with no location at all (`too-few`; `packages/core/src/project-file/schema.ts`). So an asset
cannot be saved with its location kept only outside the file. **(a) Under the running operating
system's key:** the playground writes `opfs:media/…` under `windows`, `macos`, or `linux` as the
browser reports it (how it learns the system is the plan's; not checked); no schema change; the
file reopens in the same browser profile; a desktop app on that system (Phase 6, not built) finds
no file at that string, treats the asset as missing, and relinks it by fingerprint (ADR-0005),
replacing the string. The cost is a key whose meaning is stretched from "a path on this system" to
"a location some app on this system gave". **(b) Schema version 2 with a `browser` key:** a
migration from version 1, a stored version-1 fixture, an older app unable to open the new files
(ADR-0010), and an origin-private path in a file meant to travel; a schema change, so the user's
(*What to ask before doing*). **(c) Outside the file plus a placeholder** under an OS key to pass
`too-few`: worse than (a), with an index to keep. **(d) The playground saves no imported asset in
5.1** (fixture media only, whose locations the plan names): defers the question to the first
product that runs in a browser. **Recommended: (a)**, or (d) if the user wants no stretched key
at all.

**Q5.8 (adapter interfaces, IPC, permissions).** *Answered 2026-12-19: (a), none.*
The six interfaces are frozen (Phase 3 Q3.2).
Stage 5.1 runs in the playground, so it adds no Electron IPC channel and no Android permission.
Verified at `e320c50` (`packages/platform/src/project-files.ts`, `app-paths.ts`, `writer.ts`):
`ProjectFiles` has `list`, `chooseToOpen` (browser: `unsupported`, the UI picks from `list`),
`chooseToSave` (browser: a new unused location, no UI), `read`, and `write(location, text)`,
which replaces the file atomically; each `ProjectEntry` carries `modified`. `AppPaths` has the
area `'recovery'`, whose `AppStore` offers `location`, `create` (a `ByteWriter` with `close` and
`abort`; the name is listed only once `close` resolves), `list` (with `modified`), and `delete`,
but no read: a recovery copy is read through `MediaAccess.open(store.location(name))`, so the
document controller takes `MediaAccess` as well as `ProjectFiles` and `AppPaths`. No operation
stage 5.1 needs is missing; `ProjectFiles` has no delete, which nothing here needs. **(a) Confirm
none.** (b) An addition the user wants anyway (a `ProjectFiles.read` of the recovery area, say):
not needed. **Recommended: (a).**

**Q5.9 (manifests, tsconfig, lockfile, lint).** *Answered 2026-12-19: (a), the playground's
three rows only.*
Under the recommendations (Q5.1 (c), Q5.6 (d)):
`apps/playground/package.json` (`"@moviemaker/app-state": "workspace:*"`),
`apps/playground/tsconfig.json` (a reference to `packages/app-state`), and `pnpm-lock.yaml`
(the importer's link). The notes record that apps may import every entry point, so
`eslint.config.js` needs no row for the playground; Vitest already has `app-state` as a Node
project. Q5.1 (c), answered 2026-12-19: no third-party dependency in `app-state`, so no
manifest or `allowedImports['app-state']` row (Q5.1 (a) or (b) would have added `zustand`, and
`immer` for (a), to both). Q5.6 (d), answered 2026-12-19: no React row; the Q5.6 paragraph
keeps the other options' deltas. **(a) Approve the rows for the answers taken.** (b) Approve
none; the playground does not use `app-state` in 5.1 (its tests in Node only), which leaves the
start-up criteria (sweep, job worker, capability profile) unchecked in a browser.
**Recommended: (a).**

**Q5.10 (pattern, ADRs).** *Answered 2026-12-19: (a), no conflict, no ADR.*
Checked against the ADR titles and the conventions in `AGENTS.md`:
ADR-0002 (preview and export consume only the plan): the store's transient revisions are compiled
like any other, no conflict; ADR-0005 (fingerprints): Q5.7 (a) keeps references by fingerprint;
ADR-0008 (shared mixer): the feed stays in workers; ADR-0010 (versioning): the read-only rule is
the stage's criterion. Ports injected into a controller are architecture §13.1's adapter pattern;
a worker factory passed by the app keeps the worker files the app's (Phase 3 Q3.28). **(a) No
conflict, no ADR.** (b) An ADR for the store's shape, if the user wants the transient-revision
rule recorded beyond architecture §6. **Recommended: (a).** ADR-0010's *Decision* was read in this run (Q5.12); the other ADR bodies
were not, beyond their titles and the conventions quoted in `AGENTS.md`.

**Q5.11 (recovery copy).** *Answered 2026-12-19: the (a)s (format, count, restore offers),
newer by (a).*
*Location:* `AppPaths.store('recovery')` (architecture §13.1, from the
notes). *Format:* **(a)** the `.mmproj` format through `core`'s serialiser, validated by its
parser on restore (an invalid copy is offered only for discarding); (b) a format with the undo
history, which no current function writes. *Count:* **(a)** one per app (one document is open at
a time); (b) one per document, keyed by an identity the document would need. *Newer than the saved
file:* **(a)** the copy exists only while there are unsaved changes (deleted after every
successful Save and on a discarding Close), so its existence is the answer, with a record of the
saved file's location and name for the prompt; (b) compare the copy's `modified` (`StoredFile`)
with the saved file's (`ProjectEntry`, from `ProjectFiles.list` or `read`), both offered
(Q5.8), which fails when another editor or a clock change intervenes; (c) both: the copy offered
only if it exists and is not older than the saved file, so a file saved later elsewhere wins. *Discarded:* after a successful Save or Save As; on Close, New, or Open that discards
changes; on a declined restore. *Restore offers:* **(a)** restore (opens it as an unsaved
document whose Save writes to the recorded location through `ProjectFiles.write`, or is Save As
if there is none) or discard; (b) also "later", keeping the copy. *Writing it:* `AppStore.create`
under one fixed name; whether a `close` over an existing name replaces it is the browser
writer's documented behaviour (Phase 3 Q3.15), not re-checked here for the other platforms.
**Recommended: the (a)s, newer by (a).** Q5.3 answered 2026-12-19.

**Q5.12 (lifecycle).** *Answered 2026-12-19: the (a)s; Save and Save As refused on a read-only
project, following ADR-0010; the specification §1 wording is for the Planner to draft a
correction to, for the user's approval.*
*Unsaved changes:* **(a)** New, Open, and Close answer `unsaved-changes`
unless called with `{ discard: true }`; the prompt is the UI's (Phase 6); (b) the controller takes
an injected `confirmDiscard()` callback. *Dirty:* **(a)** the current revision is not the last
saved one (undoing back to it is clean); (b) any command since Save. *Identity:* the saved file's
location from `ProjectFiles`, or none for a new document, whose Save is Save As. *History after
Save:* **(a)** kept; (b) cleared. *Read-only* (specification §1: "it cannot be edited or saved"; Phase 6 Q6.6; ADR-0010:
"`serializeProject` refuses any project whose `schemaVersion` is not the app's own"): Save and
Save As refused, play and export allowed, as the criterion says; Save As cannot make an editable
copy, since the specification's "Save As writes a separate editable project" (§1) is read with the
next line's "cannot be … saved". *An invalid file:* not a choice: ADR-0010 rejects an editable
file that fails validation "with a typed error naming the JSON path of each problem", and a newer
file whose known fields fail "does not open"; the controller answers that error and the UI shows
it. **Recommended: the (a)s.** Checked at `e320c50`: specification §1 and ADR-0010's *Decision*.

**Q5.13 (writers and locks).** *Answered 2026-12-19: G49 (b), G50 (a), G51 (b), sweep (b).*
*G49:* (a) the sweep also removes a `.crswap` file whose staged
file is gone, under the same Web Lock test; **(b)** leave them alone, as architecture §13.1 says
of `.crswap` files, until a measurement shows one left behind. Not checked: how Chrome names and
reclaims them. *G50:* **(a)** every writer `app-state` opens is closed or aborted on every path, with
tests; stage 5.3 does the same for export. Verified at `e320c50`: Save and Save As go through
`ProjectFiles.write(location, text)`, one call with no writer object, so in 5.1 the writers are
the recovery copy's `AppStore.create` (and any other `AppStore` file the plan adds). *G51 with Phase 4
Q4.14 (a):* (a) one rule, both refuse: a reader whose lock request fails answers an error, so a
sound plays as silence with an issue (Q4.14 (a) reversed); **(b)** two rules: a writer refuses
(another tab's start-up sweep could otherwise delete its live staged file and lose a Save), a
reader reads unlocked (an evicted file is detected as an error, nothing is lost); (c) one rule,
both proceed unlocked (as now). Where Web Locks do not exist at all (the sweep answers
`unsupported`) writers proceed as today; confirm. *The sweep's seam:* (a) the app runs
`sweepStagedFiles` before creating the controller and passes the result for a diagnostic;
**(b)** the controller takes a sweep function (typed by `app-state` itself, so it imports nothing
from `@moviemaker/platform/browser`) and runs it before any writer opens, the job worker's
included (Q5.15); (c) the app runs it and `app-state` never knows. **Recommended: G49 (b),
G50 (a), G51 (b), sweep (b).**

**Q5.14 (capability profile).** *Answered 2026-12-19: G40 (a), G41 (a).*
*G40:* **(a)** a read-only store slice that `app-state`'s
start-up fills from the parts the app hands in (architecture §9, Phase 3 Q3.27), refreshed by a
later re-probe (stage 5.4, G43); (b) a function on the controller; (c) a value the app passes in
and keeps. The playground's `globalThis.__moviemakerCapabilityProfile` goes; its specs that read
it (`capabilities.spec.ts`) then read the store through a test hook the plan names (not checked
in this run). *G41:* **(a)** the engine worker creates the frame source only after the probe, and
a `dispose` that arrives first marks the worker so the source is disposed as soon as it exists;
(b) the source is created at once and its decoder count set later (a change to `media`'s
interface). **Recommended: (a), (a).**

**Q5.15 (job worker).** *Answered 2026-12-19: (a).*
**(a)** `app-state` starts the worker from a factory the app passes (the
worker file stays the app's), after the sweep; on its `error` it terminates and restarts it, at
most 3 times per session, resubmitting each job in flight once, then reports a diagnostic and
answers further jobs as failed; it keeps one location and the probed rotation per fingerprint
(G55) and submits only fingerprints it computed (G56); at close it sends a `dispose` so the cache
writes its recency index (G62), best effort since a closing page may not wait. (b) The app starts
the worker and hands `app-state` a client; restart and dispose are the app's, written once per
app. **Recommended: (a).** Verified at `e320c50` (`packages/media/src/jobs/client.ts`, `host.ts`):
`MediaJobClient.dispose()` posts `{ type: 'dispose' }`, and the worker's host then cancels its live
jobs and refuses new ones, but does not call the thumbnail or prepared-audio cache's own
`dispose()` (which writes the recency index) and sends no answer. G62 therefore needs a `media`
change: the host's `dispose` also disposes both caches, and, if the app is to wait, a worker
message saying so (a protocol addition; not an adapter interface). Whether a closing page waits
for it is not checked; the plan treats it as best effort.

**Q5.16 (audio side).** *Answered 2026-12-19: (b), the job-side half only.*
(a) Stage 5.1 also creates the preview host and its feeding worker
through factories from the app, recovers from a `failure` with a new host (once, then silence
and a notice), and forwards the host's issues. **(b)** 5.1 builds only the job-side half: feed
issues become diagnostics, and `reopen(fingerprint)` is called once that asset's
`prepared-audio` job is done; the host's creation, recovery, and the user gesture that resumes
the context go to stage 5.2, whose controller drives the host. **Recommended: (b)**; the
stage 5.1 criteria of 2026-12-16 then move to stage 5.2 when the user agrees.

**Q5.17 (notices, diagnostics, selection).** *Answered 2026-12-19: (a), shapes only.*
**(a)** 5.1 fixes only the shapes: notices a list
bounded at a number the plan names, oldest dropped, each with an optional undo that calls the
store's own undo; diagnostics a bounded list, de-duplicated by key, with a kind (`document`,
`platform`, `job`, `feed`, `engine`); selection a set of clip IDs. Expiry, wording, which
notices exist, and where they show are Phase 6's. (b) Decide durations and the notice catalogue
now. **Recommended: (a).**

**Q5.18 (playhead).** *Answered 2026-12-19: (b), the controller owns it.*
(a) The store holds the playhead and the playing state, and stage 5.2's
controller writes them, which re-renders subscribers up to the display rate. **(b)** The
controller owns playback state outside the store and publishes the playhead through its own
subscription; the store holds document state (revisions, history, selection, notices,
diagnostics, capabilities). **Recommended: (b).** 5.2's plan revisits this if its interface needs
otherwise.

**Q5.19 (specification).** *Answered 2026-12-19: (a).*
**(a)** The Planner drafts specification §1 text on autosave,
restore, and the unsaved-changes prompt from the answers, for the user's approval; (b) leave
them to architecture §6. **Recommended: (a).**

*Draft of specification §1 text (2026-12-22, step P), **a draft for the user's approval, not
applied; the specification is the user's.*** *(2026-12-22, later: **approved by the user as
written**, and applied to the specification by the Planner in the same change.)* Written from Q5.3, Q5.11, Q5.12, Q5.23 to Q5.26,
and stage 5.1 as built (`d1bc95e`). Two changes to §1's bullets:

1. Replace the bullet "**Save** updates the current project. **Save As** writes a separate
   editable project under a different name or location." with:

   > - **Save** updates the current project; a project never saved asks for a name and place,
   >   as Save As does. **Save As** writes the current edit as a separate editable project
   >   under a different name or location, which becomes the current project. A project that
   >   opened read-only cannot be saved, with Save As or otherwise (see below).

2. Add after the read-only bullet:

   > - **Autosave and recovery.** While a project has unsaved changes, MovieMaker keeps a
   >   recovery copy of its latest edit: a few seconds after each edit, undo, or redo, and at
   >   least once a minute. The copy never replaces the saved project, and it is removed when
   >   the project is saved, when its changes are discarded, or when undo or redo returns it to
   >   its saved state. If MovieMaker closes without saving, the next start offers to restore
   >   that work; restoring opens it with unsaved changes, and discarding removes the copy. A
   >   restored project saves to its original file unless that file is gone, or now opens
   >   read-only, or cannot be known for sure, in which case Save asks for a new name and place.
   >   A recovery copy from a newer version of MovieMaker restores read-only, and the offer says
   >   so. Changes made in the last few seconds before a crash may be lost.
   > - **Unsaved changes.** New Project, Open Project, closing the project, and restoring a
   >   recovery copy ask before discarding unsaved changes; while a recovery offer is waiting,
   >   New Project and Open Project ask before discarding it.

Notes for the user: the first replacement corrects the conflict recorded in *K*, *Conflicts*
(ADR-0010: a read-only project is never written, Save As included; Q5.12 (a)). The timings
("a few seconds", "once a minute") are Q5.3's 5 s and 60 s, kept unnumbered as product text;
the provisional numbers stay in architecture §6. Two tabs or windows sharing one copy (Q5.22
(a)) is a known limit and is left out.

**Q5.20 (an opened project's fingerprints).** *Answered 2026-12-19: (a), the session probes.*
Stage 5.1's G56 (Phase 3 stage 3.5) says the app
passes to a job only fingerprints it computed, and Phase 4 stage 4.1 D3 relies on it: the
prepared-audio reader answers `not-prepared` for a malformed fingerprint, so a job submitted for
one would fail `invalid-input`. An opened file's `Asset.fingerprint` was computed by another run,
perhaps on another device, and its file may have changed since. **(a)** The session probes each
asset's location under `assetPlatform` (Q5.7) through its own `media.probe` at `background`
priority when a document is opened, restored, or created, and records a fingerprint only when the
probe answers the same one; a different fingerprint, a missing location, or a failed probe is a
`job` diagnostic, and that asset's thumbnail and prepared-audio jobs are refused
`unknown-fingerprint` until the user relinks it (Phase 8). Cost: one probe per asset per open,
which reads the file to fingerprint it (`fp1`), at background priority. (b) The app probes them
itself through `media.probe`; `app-state` adds nothing, and each app writes the same loop. (c)
The session trusts a fingerprint read from a valid project file (G56 narrowed to "computed or
read from a file `core` validated"); no probe, but a moved or changed file is found only when a
job fails. **Recommended: (a)**, so that stage 5.2's prepared audio works on any opened project
without each app writing the loop. Not checked: the time `fp1` takes on a large video.

**Q5.21 (the empty project).** *Answered 2026-12-19: (a), the app passes it.*
Checked at `e320c50`: `core`'s root re-exports `model/index.ts`,
whose only functions are `asAssetId` and `asClipId` (types otherwise), and its commands
(`commands/index.ts`) all take an existing project; no function makes a new one. The playground
builds its fixture projects with its own `emptyProject(id, aspect, background, fit?)`
(`apps/playground/src/fixtures.ts`). Specification §1 says only that "**New Project** creates an
empty editable project" and that Fit "is the initial default" Media Fit; it names no default
aspect ratio, background colour, or music track. **(a)** In 5.1 `newDocument(project)` takes the
project from the app (the playground builds it); a shared default goes to `core` or `app-state`
in Phase 6, once the specification names the defaults. (b) `app-state` exports
`createEmptyProject(id)` now, with defaults the user approves here (Fit, an aspect, a background,
the tracks schema version 1 requires). (c) `core` exports it (pure, beside the model), with the
same approval; a new `core` function, no schema change. **Recommended: (a)**: the defaults are
product behaviour (specification §1), and nothing in 5.1 needs them shared.

**Q5.22 (two tabs or windows).** *Answered 2026-12-19: (a), a known limit of 5.1.*
Same-origin tabs share OPFS, so the browser `AppPaths` gives
them the one recovery copy (RC1: one per app, not per document or session). Each tab's start-up
sweeps (another tab's live staged files are kept, their locks being held) and may offer the same
copy; each tab's autosave replaces the other's copy (last write wins); one tab's Save or
discarding Close deletes the copy holding the other tab's changes, rewritten only at that tab's
next change (AS3). Two tabs on one saved file both write it, the last Save winning with no
conflict check (`ProjectFiles` has none). **(a)** Leave it: a known limit of 5.1, written in *I*;
no code. Cost: in a browser, a user with two tabs can lose the changes of one after a crash.
(b) One session per app, held by a Web Lock the app takes and passes in (`app-state` reads no
`navigator`, DH2); a second tab opens read-only or is refused. Cost: a new session option in
*B3* (a *B* change), the playground's lock code, and a Chrome spec over two tabs; whether the
lock is a port or a platform adapter interface change is itself for the user (AGENTS.md *What to
ask before doing*). (c) One recovery copy per session, named by a session ID, and start-up offers
every copy whose session holds no lock. Cost: `recovery()` becomes a list (a *B2* change), RC1
and RC3 rewritten, a lock per session as in (b). **Recommended: (a)** in 5.1, revisited in
Phase 6, where Electron is to run one window and the question is whether the browser build needs
more. Blocks: under (a) nothing beyond RC1 as written; under (b) or (c), C3, C4, and C9.

**Q5.23 (an unanswered recovery offer).** *Answered 2026-12-19: (c).*
The offer stays until `restore` or `discardRecovery`
(RC5), but RC1's one copy is replaced by the first autosave of any other document the user
creates or opens and edits, so ignoring the offer loses it without a prompt. (a) As written: the
next autosave replaces it. Cost: a silent loss of the recovered changes. (b) No autosave while an
offer is pending. Cost: the new document is unprotected until the offer is answered, which the
UI may never force. **(c)** New and Open answer `unsaved-changes` while an offer is pending, as
for a dirty document; called with `{ discard: true }` they delete the copy and its record, as a
declined offer does (RC5). Cost: one more case in DC8 and its tests; the UI's existing
unsaved-changes prompt covers it, no *B* change. **Recommended: (c)**, so that losing the copy is
always the user's choice through the UI's prompt (DC8). Blocks: DC8's pending-offer case and
RC5, landed in C3 with the offer.

**Q5.24 (a restore onto a file now newer).** *Answered 2026-12-19: (b).*
Opening a read-only project writes no copy (RO4,
RC6), so a pending copy stays (RC1). If the copy's record names a saved file that a newer app has
since rewritten, a restore opens the version-1 copy as an editable document with that `file`, and
its Save would replace the newer file: ADR-0010's newer file is "never written back" by an older
app. (a) As written. Cost: a Save loses the newer file's content without a word. **(b)** Restore
reads the record's file through `ProjectFiles.read` and `parseProjectFile`; if it opens read-only
(or fails to read, RC8), the restored document gets `file` undefined, so its Save is Save As.
Cost: one read and parse per restore; no *B* change (`RecoveryOffer.file` stays the record's).
(c) The offer is then not restorable (discard only). Cost: the user's unsaved changes are lost.
**Recommended: (b)**, which keeps both the newer file and the changes. Blocks: RC4 and RC8 (C3).

**Q5.25 (a newer-schema recovery copy).** *Answered 2026-12-19: (b); the optional
`RecoveryOffer.readOnly` field is put to the user as Q5.26.*
A copy `core` refuses is offered with
`restorable: false`, for discarding only (RC3). A copy written by a newer app (the user then
installed an older one) parses with `readOnly`, which *B2* does not cover. (a) `restorable:
false`: discard only; if ignored it stays until the next autosave replaces it (Q5.23). Cost: the
changes cannot even be seen in this app. **(b)** Restore opens it read-only (play and export
only, RO1, RO6), with `file` undefined, and keeps the copy (no autosave for it, RO4, so it is
never replaced from this document); `RecoveryOffer` may gain `readOnly?: ReadOnlyReason` so the
UI can say so before restoring (a *B2* change, shown with *B*'s acceptance). Cost: one field and
one case in RC3 and RC4. **Recommended: (b)**, which loses nothing. Blocks: RC3, RC4, *B2*'s
`RecoveryOffer` (C3).

**Q5.26 (a read-only indication on the recovery offer).** *Answered 2026-12-21: (b).* Q5.25 (b)
restores a copy written by a newer app as a read-only document (RO1, RO6) and keeps it, and its
option said `RecoveryOffer` "may gain" `readOnly?: ReadOnlyReason`. *B2*, which the user
accepted as written on 2026-12-19, has no such field: `RecoveryOffer` is `file`, `modified`, and
`restorable`. Adding it is an interface change beyond *B*, so it is asked here rather than
made. (a) No field: the offer is built as in *B2*, and the UI learns that the restored document
is read-only only after `restore`, from `OpenDocument.readOnly`. Cost: the restore prompt cannot
warn the user that the restored project will open for play and export only; nothing to change.
**(b)** Add `readOnly?: ReadOnlyReason` to `RecoveryOffer`, set at start-up from `core`'s parse
of the copy (RC3), undefined for an editable or unrestorable copy. Cost: one optional field;
cases in RC3's and RC4's tests (`recovery.test.ts`, `session.test.ts`); no other change (the
parse already runs at start-up for `restorable`). **Recommended: (b)**, so that the UI can say
so before the user restores. Blocks: session C3 only (RC3, RC4); the sessions after C3 in
*F*'s order wait for C3 itself, not for this answer, and C1, C2, and C6 to C8 not at all.

**Q5.27 (where the controller lives, and its seams).** *Answered 2026-12-22: (a).* Architecture §14.1 puts the
playback controller in `app-state`, and `app-state` may import `core`, `engine`, and `audio`
(Q5.5). Today the playground's React `EngineView` (`engine-view.tsx`) owns the engine worker and
its canvas and posts a `render` on every change of `t`, with no bound, and its *Play in sync*
driver keeps module-level state in `sync-check.ts`. `engine` exports `HostMessage` and
`WorkerMessage`, and its `EnginePort` is the worker's side only. `core`'s `createCompiler`
memoises one plan per revision and mode, and needs the app's `resolveAsset`. **(a)** In
`app-state`, `src/playback/`, exported from its root; the app creates it with its session over
ports: a page-side engine port (posts `HostMessage`, hears `WorkerMessage`; the app keeps the
worker file and the canvas transfer), the audio factories (Q5.31), an animation-frame scheduler
and `now` (so the rules run in Node with fakes, as the session's timers do), and `resolveAsset`;
the controller alone posts `plan` and `render`. Cost: the playground's `EngineView` stops posting
on its own (a playground change); a page-side port type of the controller's own, or one added to
`engine`'s root (a change to `engine`, asked in *B*). (b) In each app, `app-state` holding none
of it. Cost: against architecture §14.1, and the rules written twice (Phase 6, Phase 9). (c) A
new package. Cost: a new package, manifests, lint rows, and the dependency rules of §4 changed,
for no gain. **Recommended: (a).** Blocks: *B* as a whole and every session.

**Q5.28 (dependencies, platform, IPC, permissions, schema, presets).** *Answered 2026-12-22: (a).* The controller's
work is scheduling, and what it schedules exists: the compiler, the engine worker's protocol,
the preview host, and the clock. **(a)** None: no third-party dependency, no adapter interface
added or changed (the six stay as frozen, Phase 3 Q3.2), no IPC channel, no Android permission,
no schema change (version 1 frozen), no preset family. Cost: nothing; a need found later comes
back as a question. (b) A `KeepAwake` hold during playback, so a screen does not sleep during a
long preview. Cost: the adapter exists, but it is a behaviour the specification does not ask
for, and export already holds it (stage 5.3). **Recommended: (a)**; (b) belongs to Phase 6 or
Phase 9 if the user wants it. Blocks: *B* and *E*.

**Q5.29 (standing-rule files).** *Answered 2026-12-22: (a).* `app-state`'s `package.json` already declares
`@moviemaker/audio`, `core`, `engine`, `media`, and `platform`; its `tsconfig.json` references
them; `eslint.config.js`'s `app-state` allowlist admits them; `tsconfig.base.json`'s `lib` has
`DOM`, so `AudioContext`, `Worker`, and `requestAnimationFrame` types are there; the playground
declares `@moviemaker/app-state` since stage 5.1's C9. **(a)** No change to a manifest, a
tsconfig, the lockfile, `eslint.config.js`, `tools/`, a Playwright configuration, or a
`vite.config.ts`; the playground's spec files change (Q5.48, Q5.49), which are not on that list.
Cost: nothing; any such change found during a session stops for the user. (b) Approve now a
Playwright project or configuration for the controller's Chrome checks. Cost: a configuration
change for checks that fit the existing `media` project. **Recommended: (a).** Blocks: *E* and
*F*.

**Q5.30 (a new architectural pattern, an ADR).** *Answered 2026-12-22: (a).* ADR-0002 (preview and export share the
plan) and ADR-0008 (one mixer, the `AudioContext` clock as master) govern the controller;
architecture §8.2, §10.3, and §14.1 describe it, and the late-frame rules are Phase 4's.
**(a)** No new pattern, no conflict with an active ADR, no ADR; the architecture's §14.1 gains
the controller as built, after the stage (the Planner). Cost: nothing. (b) An ADR for the
controller's scheduling (one render in flight, latest-request-wins). Cost: an ADR for rules
already recorded in §10.3 and easily changed. **Recommended: (a).** Blocks: *B*; the
architecture update after implementation.

**Q5.31 (who creates and owns the audio parts).** *Answered 2026-12-22: (b).* Stage 5.2's 2026-12-16 criterion says
"the app creates the preview host as the playground does" (its worklet module, its feeding
worker, a 48 kHz context, `createMixPreviewHost`), and that the context and the worker are the
app's; Q5.16 (b) moved the host's creation and its recovery by a new host to this stage, "with
the playback controller". In the playground, `mix-preview-check.ts` creates the context and the
worker in the click and the host after it, and `closeMixPreview` closes the host, terminates the
worker, and closes the context. (a) The app creates the context, the worker, and the host, and
passes the host. Cost: recovery by a new host (Q5.43) needs the app again, through a callback;
the controller cannot create the context in the gesture (Q5.32). **(b)** The app passes
factories (a context at `MIX_SAMPLE_RATE`, its worklet module's URL, a feeding worker that runs
`startMixFeeder` over `createPreparedAudioSource`); the controller calls them, creates the host
with `createMixPreviewHost` and the clock with `createPreviewClock`, and owns them all: at
`dispose` it closes the host, terminates the worker, and closes the context. The app's code
still makes the context and the worker, as the criterion asks; the host is created by
`app-state` on the app's parts. Cost: three factories in *B*; the criterion's "the app creates
the preview host" read as "the app supplies its parts" (to be recorded). (c) The app creates
the context and the worker once and passes them; the controller creates the host. Cost: a new
worker for a recovery (Q5.43) needs a factory anyway. **Recommended: (b)**, one owner for
recovery and disposal. Blocks: *B*, Q5.32, Q5.43.

**Q5.32 (the user gesture, R's DR4 note).** *Answered 2026-12-22: (a).* The playground creates the context in the
click but calls `host.seek` and `host.play()` (which calls `resume()`) in `begin()` after
awaits, relying on Chrome's sticky user activation; Chrome 158 on Windows allowed it (U2).
Electron's renderer and Android's WebView are not checked, and no app exists for either in this
stage. **(a)** `play()` is synchronous up to the resume: it creates the context the first time
and calls `context.resume()` before any await, inside the caller's gesture; the host's `play()`
then finds it running. Cost: a rule on `play()` tested in Node with a fake context (resume
called before the first await); the Electron and WebView checks are then a regression check,
placed in Phase 6 stage 6.4 and Phase 9 stage 9.5 (the user places them). (b) As the playground
does, with the checks in Electron and the WebView. Cost: not checkable in 5.2 (no apps); the
criterion stays open until Phases 6 and 9. (c) Both (a) and a hand check in Chrome that the
first play after a page load is heard. Cost: one hand step. **Recommended: (a)**, adding (c)'s
step to Q5.49's hand session if the user wants it. Blocks: *B*'s `play`, the starting rules.

**Q5.33 (G16: a play whose context is not running after resume).** *Answered 2026-12-22: (a).* The host's `play()`
answers `{ ok: false }`, `'unsupported'`, when the context is not running 1 s after `resume()`
(`MIX_HOST_RESUME_TIMEOUT_MS`); Chrome 158 took 0.86 to 1.8 s after a 14 s suspension; the
playground stops the run instead (`sync-check.ts`). The clock holds while the context is not
running and falls to `'system'` after 2 s, with no switch back within a run. **(a)** Retry
`play()` up to 3 more times (about 4 s in all) while the run continues; if a retry succeeds
after the clock fell to `'system'`, restart the run at the time then read, so the clock follows
the audio again (silent for one priming); after the last, the run goes on silently on the system
clock, with one diagnostic (Q5.45). Cost: a small state machine, tested in Node with a fake
host. (b) Retry while playing, without a limit. Cost: a context that never runs is retried
forever, every second. (c) Retry once. Cost: Chrome's 1.8 s is near the edge; a second slow
resume ends in silence. **Recommended: (a).** Blocks: the G16 rules and their test.

**Q5.34 (the play state and the playing signal, G14).** *Answered 2026-12-22: (a).* G14 makes the clock running,
not `play()`'s resolution, the controller's "playing" signal. The clock holds from a run's start
until its `'start'` anchor is heard (about one priming plus the output latency), and again when
the context stops. **(a)** Four states: `paused`, `starting` (from `play()`, or a seek while
playing, until the clock reads `running`), `playing` (the clock running), and `ended`; a hold
within a run makes it `starting` again. Cost: a UI may flicker between `playing` and `starting`
on a short hold; Phase 6 decides what it shows. (b) Three states, a hold shown as `playing` with
a `waiting` flag. Cost: two signals for one fact. **Recommended: (a).** Blocks: *B*'s state, the
playing-signal rules.

**Q5.35 (latest-request-wins and the bound in flight, Phase 3 G46).** *Answered 2026-12-22: (a).* The engine answers
every `render` once, in order, and has no cancel (architecture §8.2); a burst against a refused
video may open a reader per request before the frame source blocks the key (G46). The *Play in
sync* driver keeps one render in flight while playing; the playground's `EngineView` has no
bound when paused. **(a)** One render in flight in every state; while it is in flight, a newer
request replaces a single pending one, which is posted when the answer comes, unless it asks for
the time just answered and that answer was not skipped. Cost: a scrub's picture lags by one round
trip at most; G46's bound is 1. (b) Two in flight while paused or scrubbing. Cost: a stale frame
can be drawn after a newer one is asked for, and G46's bound doubles. **Recommended: (a)**, the
rule of architecture §10.3 applied in every state. Blocks: the render and scrub rules, G46's
test.

**Q5.36 (when a scrub seeks the audio).** *Answered 2026-12-22: (a).* The host's `seek` flushes the ring and is
silent until the feeder has primed the whole read-ahead (1 s, two fills; SK3), so a seek per
step is heard as silence anyway and makes the feeder read 1 s for every step. **(a)** At the
end only: no audio during a scrub; one `host.seek` when the scrub ends and playback continues
(Q5.37), or at the next play. Cost: a scrub is silent (no audio scrubbing). (b) On each step.
Cost: continuous re-priming and silence; nothing audible gained. (c) At most every 250 ms during
a scrub. Cost: the same silence, fewer reads. **Recommended: (a).** Blocks: the scrub rules and
*B*'s scrub calls (a scrub needs a start and an end).

**Q5.37 (a scrub or a seek while playing).** *Answered 2026-12-22: (a).* The *Play in sync* driver restarts the run
on a seek while running (`host.seek`, `clock.start`, the driver's `restart`). **(a)** A scrub
pauses the run for its length, the picture following it under Q5.35, and the run restarts at the
scrub's last time when it ends; a seek while playing restarts the run at once. Cost: one restart
per scrub, silent for one priming. (b) The run continues during a scrub, each step restarting
it. Cost: the clock never leaves its hold, and the feeder re-primes per step. **Recommended:
(a).** Blocks: the seek and scrub rules.

**Q5.38 (an edit during playback).** *Answered 2026-12-22: (b).* The criteria ask that the controller recompile on
every revision, transient ones included (`selectRevision` answers the gesture's), and hand the
engine and the host the compiler's plan object, "once per revision", never a copy (MX7, PR4). A
drag during playback makes a revision per pointer event; each `setPlan` that changes a segment's
source frames may be heard as a gap of up to one fill (PL2), and each `plan` message is a
structured clone to the engine worker. (a) Every store change whose revision differs: compile,
post `plan`, call `setPlan`, at once. Cost: up to one plan per pointer event, each a possible
gap. **(b)** Compile and send only the latest revision, at most once per animation frame; each
plan sent once, the same object to both. Cost: an intermediate transient revision is never
drawn or heard, which no one can see; "once per revision" read as "at most once, never a copy"
(to be recorded against the criterion). While paused, a new plan asks for a render at the
playhead (Q5.35). **Recommended: (b).** Blocks: the edit rules, *B*; the criterion's reading.

**Q5.39 (an edit that changes the duration during a run).** *Answered 2026-12-22: (d).* `createPreviewClock`'s
`start(from, duration)` fixes the duration for the run, and the clock reads `ended` at it.
(a) Restart the run at the time read on every duration change. Cost: silence for one priming
on every trim during playback. (b) Keep the run's duration; at its end, start a new run if the
movie is longer. Cost: silence at the old end, and a shorter movie plays past its end. (c) Add a
way to change a run's duration to `audio`'s clock. Cost: a change to `audio`'s public interface
and its tests. **(d)** Start each run with the largest safe time as its duration and end it in
the controller when the clock's time reaches the current plan's duration (the clock's own
`ended` unused). Cost: the controller owns the end rule; the clock's contract allows it
(`0 ≤ from ≤ duration`). **Recommended: (d)**, no restart and no `audio` change. Blocks: the end
and edit rules.

**Q5.40 (the end of the movie).** *Answered 2026-12-22: (a).* The specification does not say; the *Play in sync*
driver stops at the end and starts the next run from 0 (`syncStartTime`). **(a)** Stop at the
end, the playhead staying there, state `ended`; Play from there starts at 0. Cost: nothing new.
(b) Stop and move the playhead to 0. Cost: the last frame is not left on screen. (c) A loop
setting. Cost: a behaviour the specification does not have; Phase 8 if wanted. **Recommended:
(a)**; the Planner can draft specification text for the user if wanted. Blocks: the end rules.

**Q5.41 (pause and resume).** *Answered 2026-12-22: (a).* In the playground a resume is a seek to the paused time
(Q4.33 (a)); §7 leaves the app's behaviour to this stage. **(a)** Pause stops the clock and
pauses the host; resume is a seek to the paused time and a play. Cost: silence for one priming
at each resume. (b) Resume plays from the processor's position without a seek. Cost: the
processor ran past the paused time (output latency, a quantum), so picture and sound restart
apart; untested. **Recommended: (a)**, as measured in Phase 4. Blocks: the play and pause
rules.

**Q5.42 (a hidden app).** *Answered 2026-12-22: (a).* In a hidden tab Chrome stops animation frames, so the picture
stops; whether the context and the feeding worker keep running is the hidden-tab hand check's
question (placed 2026-12-18). Android's WebView is not checked. **(a)** The controller pauses
when the app tells it the page became hidden (a visibility input in *B*; the browser's
`visibilitychange`, as `platform/browser`'s keep-awake already uses), and stays paused when it
is shown again. Cost: background listening is not possible. (b) Keep the audio playing; the
picture catches up at the clock's time when shown. Cost: depends on what the hand check finds;
on Android the app may be suspended. (c) Decide after the hand check, run first on the
playground's current driver. Cost: the rule waits; the plan's *C* holds a gap. **Recommended:
(a)**, with the hand check still run and recorded for Phase 9. Blocks: the visibility rule,
*B*'s input, the hand check.

**Q5.43 (a host failure, and a host that cannot be created).** *Answered 2026-12-22: (a).* A failure reaches the
page in `play()`'s or the creation's result and in `stats().failure`; the criterion makes
recovery "with a new host" the app's, which Q5.31 (b) gives to the controller. **(a)** For
`processor-failed`, `feeder-failed`, or `module-failed`: close the host, terminate its worker,
create a new host and worker on the same context, at most 3 times per session (as the job worker,
Q5.15), the run restarting at the time read; after that, and at once for `unsupported` (no
`AudioWorklet`, or a context not at 48 kHz), play on the system clock without sound; one
diagnostic for each (Q5.45). Cost: a recovery path tested in Node with a fake host and in Chrome
by terminating the feeding worker. (b) No recovery: stop, report, and the next Play makes a new
host. Cost: the user has to press Play again; a repeating failure is retried forever. (c) Recover
once. Cost: as (a) with a smaller limit. **Recommended: (a).** Blocks: the recovery rules and
their tests.

**Q5.44 (feed issues, failures, and the reopen target).** *Answered 2026-12-22: (a).* The host has no event for
issues or failures: `stats()` carries each issue once until `reopen` and the failure; the
playground polls it every 100 ms (`wireSession` in `mix-preview-check.ts`) and passes fresh
issues to the session's `reportFeedIssues`; the session calls `reopen` on registered targets
(FI4). **(a)** While a host exists the controller polls `stats()` every 100 ms (one request at a
time), passes each new issue once to `reportFeedIssues`, reads `failure` (Q5.43), registers each
host it creates with `addReopenTarget`, and removes it when the host closes. Cost: a timer while
paused too, since priming after a seek fills. (b) Poll only while playing. Cost: an issue found
while priming at a paused seek waits for Play. **Recommended: (a).** Blocks: *B*'s session
input, the feed rules.

**Q5.45 (playback diagnostics).** *Answered 2026-12-22: (a), with no session method (K12).* The store's `DiagnosticKind` is `'document'`,
`'platform'`, `'job'`, `'feed'`, or `'engine'` (*B1*, accepted); the session reports only feed
issues (`reportFeedIssues`). Late frames have no diagnostic (Q4.30 (a)). **(a)** A new kind
`'playback'` and a session method to report one (changes to *B1* and *B3* as accepted), for a
host failure, a host that cannot be created, and a play that kept failing (Q5.33); the engine's
`diagnostic` messages as `'engine'`; frame skips and late frames only in the controller's
counters; the plan's own diagnostics (missing media, presets) left to Phase 6's UI, which reads
them from the controller's current plan. Cost: two additions to the accepted interface. (b) No
diagnostics: the controller exposes its counters and last failure and the app reports. Cost:
each app writes the same mapping. (c) As (a) but through `'engine'` and `'feed'`, no new kind.
Cost: a host failure filed as a feed issue misleads. **Recommended: (a).** Blocks: *B*, *B1*,
*B3*, the diagnostic rules. *(2026-12-22, the Plan's *B8*: 5.1's public store already has
`reportDiagnostic` (`session.store`, checked in `packages/app-state/src/session/session.ts`), so
(a) needs no session method and *B3* stays as accepted; (a)'s one change is `'playback'` in
*B1*'s `DiagnosticKind`.)*

**Q5.46 (a plan without audio).** *Answered 2026-12-22: (a).* Architecture §10.3 says "When there is no audio, the
clock still runs from the `AudioContext` (the processor mixes silence); given no audio at all it
runs in `'system'` mode"; stage 5.2's criterion says the clock is given `{ audio: { context,
host } }` "when there is audio and nothing for a plan without audio (`'system'` mode)". A video
without an audio track gives no audio segment (`core`'s `audio-segments.ts`, the asset's
`metadata.audio` absent; stage 5.1 *K* item 13). **(a)** Once a context exists, always play
through the host in `'audio'` mode, the processor mixing silence for a plan with no segment, so
an edit that adds the first sound changes nothing; `'system'` only when no host can run (Q5.33,
Q5.43). Cost: a silent project also needs the gesture's context. (b) `'system'` mode for a plan
with no audio segment, `'audio'` from the next run after an edit adds one. Cost: an edit that
adds music during a run is not heard until a restart, or forces one. **Recommended: (a)**; the
criterion's wording is then amended to match §10.3 (the Planner, with the user's answer).
Blocks: the clock rules, *B*.

**Q5.47 (a document change).** *Answered 2026-12-22: (a).* The playhead lives in the controller (Q5.18 (b)); the
session's document can change under it. **(a)** On New, Open, a restore, or Close the controller
stops, sets the playhead to 0, and compiles the new document's revision (none after Close);
undo and redo are edits (Q5.38) and keep playing. Cost: nothing new. (b) Keep the playhead,
clamped to the new duration. Cost: a new project opens in the middle. **Recommended: (a).**
Blocks: the document rules.

**Q5.48 (the playground's drivers, specs, and benchmark).** *Answered 2026-12-22: (a).* §7 says stage 5.2 replaces
both `sync-play.ts` with `sync-check.ts` (*Play in sync*) and `play.ts` (the 33 333 µs stepper).
The stepper is what `tests/media/playback.spec.ts` asserts (the *Play* button stepping every
frame, "Last frame: t …") and what `decode-benchmark-play.ts` uses for `pnpm benchmark:media`;
`preview-clock.spec.ts` drives *Play in sync* through its hook. **(a)** The controller replaces
*Play in sync* and its hook; `preview-clock.spec.ts` drives the controller with the same
assertions; the stepper stays as the decode check behind `playback.spec.ts` and the benchmark,
renamed so it is not taken for playback. Cost: two play controls in the playground. (b) Replace
both, rewriting `playback.spec.ts` for a clock that drops frames. Cost: its every-frame
assertions change (asked of the user as a loosening) and the benchmark needs its own stepper.
(c) Keep all three beside the controller. Cost: three drivers of one engine view. **Recommended:
(a).** Blocks: *F*'s playground sessions, *D*'s browser checks.

**Q5.49 (what is checked where, and by whom).** *Answered 2026-12-22: (a).* Playwright runs Chrome with
`--mute-audio`, and headless with SwiftShader; anything heard is a hand session on the dev
server, recorded from the user's words. The crossfade criterion asks for a crossfade between two
videos heard; the playground's crossfade plan uses one fixture, `video-h264-aac`, twice
(`mix-preview-check.ts`), which may not let the ear tell the crossfade apart. **(a)** Every rule
in Node with fakes; in Chrome (the `media` project), the controller over the real engine worker
and host: latest-request-wins in the render log, an edit while playing with the clock still
running, a suspended context (G16), and a terminated feeding worker (Q5.43); by hand, the user
on Windows in Chrome on the dev server: the hidden tab, the crossfade heard over a second,
distinct video fixture (made in house by `pnpm fixtures:media`, within Phase 3 Q3.3's budget of
1 MB each and 5 MB in all, not yet checked), and the sync pattern heard once through the
controller. Cost: one fixture and one hand session. (b) As (a) with the existing crossfade plan.
Cost: the crossfade may be inaudible between two copies of one sound. (c) As (a) plus a headed
run on the NVIDIA machine. Cost: a second machine for a check the gate's headed run already
covers. **Recommended: (a).** Blocks: *D*, *F*'s hand sessions, the fixture media.

**Q5.50 (sharing the engine worker).** *Answered 2026-12-22: (a).* The playground's `EngineView` creates the engine
worker and its canvas in a React effect (recreated under StrictMode), posts `plan` on every plan
change and a `render` on every time change, and serves `capture`, `renderAt`, render delays, and
context loss for the golden-frame and media specs, numbering requests with its own counter;
`engine` exports only the worker side's `EnginePort`. **(a)** The controller is attached to the
view's worker by `attachEngine(port)`, which answers the detach; it posts only `plan` and
`render`, takes request IDs from the port's `nextRequestId()`, the app's one counter, and
ignores other answers; while attached, the app posts no `plan` or `render` of its own, and a
fixture view detaches it first. Cost: the app writes a small port over its worker. (b) The
controller creates and owns the engine worker, given a canvas, and exposes capture and context
loss for the specs. Cost: development-only messages enter the public interface, and the
canvas's lifetime moves out of the view. (c) The port given at creation, request IDs in a
range of the controller's own. Cost: the view's worker cannot be recreated, and two counters
must never meet. **Recommended: (a).** Blocks: *B2*, *B4*, *B7*, *B10*.

**Q5.51 (seeing a document change).** *Answered 2026-12-22: (a).* 5.1's `OpenDocument` (*B1*, accepted) has
`history`, `readOnly`, `revision`, `file`, `cleanRevision`, and `dirty`; every edit replaces it
and its history, Save As changes `file`, and opening the same file twice gives equal fields, so
none of them tells a new document from an edit. The session knows (its internal `onOpened`) but
does not say. **(a)** `OpenDocument` gains `readonly opened: number`, increasing per session at
each New, Open, or restore that succeeds and kept by every edit; the controller compares it.
Cost: one field added to the accepted *B1*, set by the document controller. (b) The app calls a
`documentChanged()` on the controller after each New, Open, restore, or Close. Cost: each app
must remember it, and a missed call keeps playing the old playhead on a new document. (c) Guess
from the history (a revision not reachable from the last one). Cost: wrong for an undo past a
gesture's base and costly to check. **Recommended: (a).** Blocks: *B5*, *B8*, the document
rules; touches `app-state`'s store and document controller.

**Q5.52 (playing an empty movie).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, TR10.)* A
document whose plan's `duration` is 0 (a new, empty project; Q5.21's empty project)
can be played: the clock's run would end at once and never read `running`, so `play()`'s
promise (B4) would wait on a state it never reaches. **(a)** `play()` still creates and resumes
the context in the gesture (AU1), starts no run, leaves the state, and resolves
`{ ok: false, refused: 'empty' }`, a fifth `PlaybackRefusal` (a change to the proposed *B4*).
Cost: one refusal more for the apps to ignore. (b) The run starts and ends at its first frame;
`status` goes to `ended` and `play()` resolves `stopped`. Cost: a host seek and play for
nothing, and `stopped` then means two things. **Recommended: (a).** Blocks: TR10, *B4*'s
refusals.

**Q5.53 (the picture after Close).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, DO2.)* The
engine's protocol has no message that clears its plan (`plan` takes an `EditPlan`); after Close
the last picture drawn stays on the canvas. **(a)** The controller posts nothing on Close; the
app's view hides or empties its canvas when there is no document (Phase 6 stage 6.1's view, the
playground's fixture views). Cost: each app does it. (b) A new `clear` message in `engine`'s
protocol. Cost: a change to `engine`, which Q5.28 (a) rules out, and its tests. (c) The
controller posts an empty plan of its own making. Cost: a plan not compiled from a revision,
against B5. **Recommended: (a).** Blocks: DO2.

**Q5.54 (hidden during a scrub).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *C*, VS1.)* Under
Q5.37 (a) a scrub pauses a run and restarts it at the scrub's end; under Q5.42 (a) hiding the
app pauses. A page hidden during a scrub (a drag cut short by a window switch) leaves both.
**(a)** Hiding drops the scrub's remembered run: the scrub's end restarts nothing, so a shown
app is paused, as after any hide. Cost: none found. (b) Hiding changes nothing during a scrub;
its end restarts the run, possibly while hidden. Cost: playback starts in a hidden page, which
Q5.42 (a) means to avoid. **Recommended: (a).** Blocks: VS1, SB5.

**Q5.55 (a port that throws).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *D*, T39, T71.)* *B2*'s
ports are the app's code; *C*'s ER4 covers the audio's rejections, not a port's throw, and
TR1 says `play()` never rejects. **(a)** An audio port that throws (`createContext`,
`startFeeder`) is treated as a creation answering `unsupported` (AU4): the sound silent until
`dispose`, one `playback:host-unavailable`, `play()` resolved, the run on `'system'`; an engine
port that throws (`postMessage`, `nextRequestId`) has its error rethrown asynchronously, the
slot freed, and the next frame posts. Cost: a bug in the app's wiring is a silent movie and a
logged error, not a failed click. (b) Every throw propagates to the command that called the
port, so `play()` rejects and `seek` or a frame throws. Cost: TR1 and *B4*'s "resolved, never
rejected" change, and a throw inside a frame callback stops playback with no state to show it.
(c) A throw is a programming error and nothing is promised. Cost: no test can pin it, and
DP1's closing may be left half done. **Recommended: (a).** Blocks: *D*'s T39 and T71, and a
rule to add to *C* beside ER4 when the plan is finalised.

**Q5.56 (the system-mode case in Chrome).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *D*, D6.)*
`preview-clock.spec.ts` checks *a plan with no audio plays at the right speed in system mode*,
with no host (`stats.host` null). Under Q5.46 (a) a plan with no audio runs on the audio clock
once a host exists, and under PG1 the playground has one controller, made with `audio` ports.
**(a)** The hook disposes the session's controller, makes one without `audio` for that case,
and restores the first after it; one controller exists at a time, and the assertion is
unchanged. Cost: the hook gains a test-only path. (b) The case leaves Chrome and is proved in
Node only (T22). Cost: a browser assertion is dropped, a weakening that is the user's to
accept. (c) A test-only controller option forcing `'system'`. Cost: a public option for tests
in `app-state`'s root. **Recommended: (a).** Blocks: *D*'s D6.

**Q5.57 (H3's second video fixture).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *F*, C9.)* Q5.49 (a)
asks for the crossfade to be heard over a second, distinct video fixture. Read at `23b7c91`:
the generator (`apps/playground/src/media-fixtures/generate.ts`) writes every tone at 440 Hz ×
(channel + 1), so a second video made from its present specs sounds as `video-h264-aac` does;
its modules are written to `packages/media/src/fixtures/` with a generated `index.ts`, and
`media.spec.ts` and `jobs.spec.ts` each assert 16 fixtures and loop over them (at least one
test each per fixture). The 16 modules are 510 860 bytes (Phase 3 Q3.3 and Q3.4: 1 MB each,
5 MB in all). **(a)** The generator's audio spec gains an optional tone frequency, its default
the present one, so no existing module changes; one new spec, `video-h264-aac-660hz` (60
frames at 30000/1001, AAC 48 kHz stereo 1.9 s, tones of 660 and 1 320 Hz, about the 79 KB of
`video-h264-aac`, not measured), generated by the Coder on Windows in Google Chrome with
`MOVIEMAKER_FIXTURES=video-h264-aac-660hz pnpm fixtures:media` (never in CI), as Phase 4
stage 4.3's C7 made the tone; `media.spec.ts` and `jobs.spec.ts` gain its expectations and
count 17 (at least 2 more browser tests); PD2 and *E*'s `packages/media/**` row read "no source
file of `media`", the fixture being test material. Cost: a seventeenth fixture, two spec
edits, and PD2 narrowed. (b) No new fixture: H3 crossfades `video-h264-aac` into
`video-h264` (no audio), so the ear hears one side fade out against silence. Cost: the
criterion's "crossfade between two videos" is heard on one side only. (c) No new fixture: H3
crossfades two clips of `video-h264-aac` at different volumes (0 dB and −12 dB), so the level
moves across the transition. Cost: the same tones on both sides; a gap or click is audible, the
crossfade itself less so. **Recommended: (a).** Blocks: *F*'s C9, C11's crossfade project,
H3.

**Q5.58 (stage 5.3 beside stage 5.2).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *G*.)* Stage
5.3 depends on 5.1 and Phase 7 stage 7.1, not on 5.2, so the stage list would let it run
beside this stage. Its export controller would add names to `app-state`'s root, whose exact
list T84 asserts, and would touch the playground's `app.tsx` and `app-session.ts`,
`tests/media/`, the test instructions, and `AGENTS.md`'s counts, all of which this stage's
sessions or P change; §7 records that parallel Coder runs share a terminal and
`node_modules`. **(a)** Stage 5.3's plan, docs only, may be written by the Planner once this
plan is accepted, never in the same run as another Planner edit of this document; its sessions
start after this stage's P. Cost: stage 5.3's code waits for 5.2's close. (b) Its sessions
interleave with this stage's, one Coder run at a time, each stage's sessions in their own order
and the shared files (`index.ts`, `app.tsx`) ordered by the Orchestrator. Cost: each stage's
expected counts (T84's list, the unit and browser totals) drift under the other, and a failure
in the gate has two stages to blame. (c) Stage 5.3's plan waits too, until this stage's P.
Cost: nothing in parallel at all. **Recommended: (a).** Blocks: *G*'s *Others* column and
stage 5.3's start; no session of this stage.

**Q5.59 (the picture at the end).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *I*, I14.)* Read at
`23b7c91`: `renderFrame` takes the visual segment with `start ≤ t < end`
(`packages/engine/src/render/render-frame.ts` line 103), so at `t = duration` no layer is drawn
and the frame is the project background. TR8 posts no render at `duration`, so a run that ends
keeps its last frame (Q5.40 (a)); RV6, EP1, TR5, and SB2 can each post one at `duration`.
**(a)** A render the controller posts for a playhead at `duration`, when `duration` > 0, asks
for `duration − 1` µs, the last instant of `[0, duration)`; `state.t` stays `duration`. Cost:
one rule and its test; the render log shows a time one microsecond short of the playhead.
(b) Nothing: the end shows the background except after a run. Cost: the picture at the end
depends on how the playhead got there (an edit while `ended` blanks it). (c) The playhead never
reaches `duration`: every clamp is to `duration − 1`. Cost: *B3*'s range, TR8's `t = duration`,
and T49 and T97 change, and a time readout shows one microsecond short of the length.
**Recommended: (a).** Blocks: a rule beside TR8, *D*'s T19 and T49.

**Q5.60 (the canvas after a context loss while paused).** *Answered 2026-12-22: (b).* *(2026-12-22, from the
Plan's *I*, I19.)* Read at `23b7c91` (`engine-worker.ts`): on a loss the worker forgets its
targets and posts one `context-lost` diagnostic; every render is skipped `context-lost` until
the browser restores the context, which the worker notes silently, posting `context-restored`
only after the next render that succeeds. Playing, RQ5 asks at every frame; paused, RQ2 posts
nothing more after the skip. (a) Nothing: the canvas stays as the loss left it until the next
command (a seek, a play, an edit). Cost: a paused picture can vanish after a GPU reset with no
way back but a command. **(b)** While `paused` or `ended`, a render answered `frame-skipped`
`context-lost` is asked again after 100 ms through the scheduler's `setTimeout`, until a
`frame-ready` or any command, the timeout cleared at `dispose`. Cost: one rule and its test; up
to ten skipped messages a second while the context stays lost. (c) The engine posts a message
when the context is restored. Cost: an `engine` protocol change, against PD2 and Q5.28 (a).
**Recommended: (b).** Blocks: a rule beside RQ8, a test in *D*.

**Q5.61 (the sound after AU5's retries run out).** *Answered 2026-12-22: (b).* *(2026-12-22, from the Plan's *I*,
I24.)* *B3* makes the silence `unsupported` last until `dispose`, and AU5 closes the host.
G16's measure (a context suspended about 14 s took 0.86 to 1.8 s to resume) and a `play()` made
outside a gesture (a shortcut handled after an await) both reach it, and then no later click
brings the sound back. (a) As *B3*: silent until `dispose`. Cost: one bad start silences the
session; reloading the app is the way back. **(b)** The next `play()` clears a silence caused
by `play()`'s failures (not AU4's, a creation refused for a platform's lack), creates a new
feeder and host on the same context as AU3, and runs AU5 again; each such host counts against
HR3's `PLAYBACK_MAX_HOST_RECOVERIES`. Cost: *B3*'s "until disposed" narrowed, AU5 and HR3
amended, a test; a context that never runs costs one attempt of about 4 s per click. (c) AU5
keeps the host open after the last failure and the next `play()` retries `host.play()`. Cost:
a host left open while silent, and AU5's closing changes. **Recommended: (b).** Blocks: *B3*,
AU5, HR3, *D*'s T27.

**Q5.62 (the context suspended during a run).** *Answered 2026-12-22: (b).* *(2026-12-22, from the Plan's *I*,
I25.)* No rule of *C* covers it. Read at `23b7c91`: the clock holds while `context.state` is not
`running` (`preview-clock.ts` line 173), falls to `'system'` after the hold limit (2 s by
default), and does not switch back within the run (FB3); nothing calls `resume()` during a
run. The causes: the system or another app taking the audio (a call on Android), a device
switched, a browser suspending a background context. (a) No rule: the picture stops for 2 s
(`starting`, CL3), then runs on the `'system'` clock, silent while the context stays
suspended, unfollowed if it comes back; a `pause` and `play()` restore both. Cost: a silent
movie the user must stop and start. **(b)** At a frame whose context state is neither
`running` nor `closed` after the run reached `playing`, the controller pauses as TR4 does,
`status` `paused`, `sound` unchanged; the next `play()` from a click resumes the context in the
gesture (AU1). Cost: a rule and its test; a suspension the system lifts by itself still leaves
playback paused. (c) At such a frame it calls `context.resume()` once, outside a gesture
(Chrome may allow it after the page's sticky activation; not checked), and pauses only if the
clock then falls to `'system'`. Cost: rests on an unverified policy that differs by platform.
**Recommended: (b)**, with Android's audio focus checked on a device in Phase 9 stage 9.5.
Blocks: a rule in *C*'s CL group, a test in *D*. *(Decision of the user, 2026-12-22, from C12,
the Plan's *K* K47: (b) is kept. The Phase 4 fallback case of `preview-clock.spec.ts`, which
suspended the context after the run reached `playing`, keeps every assertion and changes its
setup: the context is suspended before the run reaches `playing`, where the clock's hold and
fall apply (CL3, CL4); a suspension mid-run is CL6's, checked by T103 and Phase 9 stage 9.5.)*

**Q5.63 (the clock reading the sync spec needs).** *Answered 2026-12-22: (a).* *(2026-12-22, from the Plan's *K*,
K22.)* `preview-clock.spec.ts` (at `23b7c91`) reads `syncPlay.read()` at lines 236, 794, and
849: its sampler records each reading's `state` and `t`, and two assertions compare a whole
reading, `toEqual({ t: SEEK_TO_US, state: 'holding', mode: 'audio' })` right after a seek and
`toMatchObject({ t: paused.t, state: 'paused' })` right after a pause. `sync-check.ts` answers
it synchronously from its clock (line 409). *B4*'s controller gives `getState()` (`status`, no
`holding`, no `mode`) and `stats()` (a promise, the clock's statistics, not a reading), and
the seam that holds the clock is internal (LR4). **(a)** *B4* gains `readClock():
PreviewClockReading`, synchronous: the current run's clock read at now, or `{ t, state:
'paused', mode: 'system' }` with the playhead's `t` when no clock exists; the hook's `read()`
calls it. Cost: one method on the public interface, a rule, and a Node test; no assertion
changes. (b) The hook builds a reading from `getState()`: `status` mapped to `state`
(`starting` to `holding`), `mode` from `sound`. Cost: `starting` also covers the wait for the
host and the retries, so the seek assertion may read `holding` for another reason, and a
`'system'` fall within a run is not seen; the assertions hold in form but test less, a
weakening that is the user's. (c) The two whole-reading assertions are rewritten over
`getState()` and the sampler over `stats()`. Cost: assertions changed, the user's alone, and the
sampler made asynchronous. **Recommended: (a).** Blocks: *B4*, a rule in *C*, *D*'s D6 and a
Node test, *F*'s C6 and C11.

**Q5.64 (H3's second video differs in sound only).** *Answered 2026-12-23: (a).* *(2026-12-22, from C9's report,
`38938cb`.)* Q5.57 (a) asked only for a new tone; C9 built exactly that, so
`video-h264-aac-660hz` paints every frame through `generate.ts`'s one pattern
(`patternRects` with `videoRingColor(frame)` from `fixture-patterns.ts`), the same picture as
`video-h264-aac`. **(a)** Accept it: H3 is a hearing check (stage 5.2's criterion, the
crossfade *heard*; ED2, PL2), and the two sides differ in what H3 listens to; the picture's
crossfade is checked against computed pixels by the golden-frame specs (Phase 2,
`transitions.spec.ts`). Cost: none in code; across the transition the picture shows no visible
change, and "distinct" in Q5.49 (a) and H3 reads "with a different sound". (b) A further Coder
session before H3 (after C10, never beside uncommitted playground changes): the generator
gains a picture option for the new spec (another ring colour sequence or quadrant order), the
module is regenerated in Chrome on Windows, and every spec or test that checks a fixture's
decoded pixels against `videoRingColor` is read and, where it covers the new fixture, given its
picture (`fixture-source.ts` and the decode specs use the pattern; whether any loops over every
fixture is not checked). Cost: a change to `generate.ts` and perhaps `fixture-patterns.ts`
beyond the accepted plan, a regenerated module, more smoke runs; not known to be cheap.
**Recommended: (a)**, since (b) is not shown to be cheap and H3 listens rather than looks.
Blocks: H3's wording only under (a); a session before H3 under (b); C10 to C14 and R in
either case not.

**Q5.65 (the hook's volume edit without a command).** *Answered 2026-12-23: (a).* *(2026-12-22, from C11's report,
`654f71e`.)* `core`'s eleven commands have none that sets a clip's volume, so the hook's
`edit('volume')` toggles the first music clip's (else the first video clip's) volume between 1
and 0.5 by building a command result by hand and running it through `store.execute` under the
name `'trim-music-clip'`. It reaches the controller as any revision does (ED2, T62's rule), but
it is not a command of `core`. **(a)** Accept it for the test hook only, with a dated note in
the hook's doc comment saying so; the app never does it. Cost: none in code; the convention is
bent in the playground's test surface only. (b) A later session adds a volume command to
`core` (a commands and perhaps a schema matter, a question of its own) and the hook uses it.
Cost: work beyond the accepted plan, in `core`. (c) Drop `edit('volume')` from the hook and
the volume case from T91 and H3, editing with `'transition'` and `'shorten'` only. Cost: the
criterion's "a volume or a fade loses nothing" (PL2) is then not exercised in Chrome or by
hand. **Recommended: (a).** Blocks: C13's T91 and H3 under (c); nothing under (a).

**Q5.66 (C12's departure 2: the posts before the click).** *Answered 2026-12-23: (a).* *(2026-12-22, from C12's
report, `9b6ec09`; *K* K48.)* The controller posts two renders at `t` = 0 for the open
document before *Play movie* is clicked, and counts them; the page's watch sees them, so
`expectIncreasing(watched.posts)` fails on the repeated 0. C12 feeds `expectIncreasing` and
`answeredPosts` `runPosts(watched)`, the posts since the click, in the pattern and silent cases;
every assertion's text, and posted-equals-counters over the whole watch, unchanged. **(a)**
Accept: the order is checked over the run's posts, which is what the old driver-only watch saw.
Cost: none; the two pre-click draws are checked only by the equality. (b) Keep
`watched.posts` and change `expectIncreasing` to allow the open document's leading `t` = 0
draws. Cost: a change to a shared helper, a spec session. (c) Clear the counters and the watch
at the click through the hook. Cost: a hook change and a spec session; the equality then no
longer covers the pre-click draws. **Recommended: (a).** Blocks: nothing before C14 under (a);
a session before C14 under (b) or (c).

**Q5.67 (test-only methods on the playback hook for C13).** *Answered 2026-12-23: (a).* *(2026-12-23, from C13's
stopped run at `9b6ec09`; *K* K49.)* T93 and T94 read the store's `diagnostics` and T90 a
state log; nothing on the page exposes either, and `playback-hook.ts` is not in *F*'s C13 row.
**(a)** Add `diagnostics()` (returns `session.store.getState().diagnostics`) and `stateLog()`
(an append-only log of the controller's state changes, with the clock reading at each change,
since the last `arm`) to the hook; the assertions stay as planned. The hook's methods are test
surface, not vocabulary, and no interface of part *B*'s package API changes. Cost: two hook
methods and C13's file list widened to `playback-hook.ts` (which then also takes Q5.65 (a)'s
dated note). (b) Add only `diagnostics()` and keep T90 as a polling check of `state().status`
against `read().state` at about 10 ms. Cost: T90 is weaker if `playing` lasted under one poll
interval, a recorded departure for the user. (c) Add nothing: T90, T93, and T94 become
Node-only (T35, T36, T37, T40 and the controller tests already pin the rules) and the Chrome
spec drops them. Cost: Chrome cases removed, a recorded departure; the browser total falls
below 311. **Recommended: (a).** Blocks: C13 in every case (its file list or its cases), then
C14.

**Q5.68 (T91's anchor check and Chrome's jump-anchor pairs).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C13's finishing runs; *K* K50.)* Chrome on Windows posts extra `'jump'`
anchors in pairs (+128 frames, then offset 0) at random times, about one per 8 s, even before
any edit; T91's whole-run check failed on both transports in some runs. **(a)** Accept the
reworked T91: anchors, `'start'` and `'jump'`, strictly in a window of about 150 ms around each
edit; over the whole run only `'start'` anchors and `framesMissing`; with C13's other spec and
hook adjustments (D7's note). Cost: an extra `'jump'` far from an edit goes unchecked in Chrome
(the Node tests pin the rules). (b) Keep the whole-run strict check. Cost: T91 fails at random
on Windows, on a cause outside the controller. (c) Drop the anchor check from the Chrome case.
Cost: T91 no longer shows an edit adds no anchor in Chrome. **Recommended: (a).** Blocks: C13,
then C14.

**Q5.69 (T90's CL2 check and the hook's re-read).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 2.)* The hook's `stateLog()`
took its clock reading after each change, and the live clock can flip `running` → `holding`
in between (1 in 120 loaded starts); the preview clock is made inside the controller and
`PreviewClock.read` is live, so the hook cannot get the controller's own reading. **(a)** The
controller's state carries the clock reading it used for its latest status change (e.g.
`PlaybackState.lastReading`, the shape of `readClock()`'s answer), so the hook's `stateLog()`
entries carry that very reading and the Chrome CL2 check stays exactly as strict. Cost: a
change beyond part *B*'s accepted interface, approved for this purpose only (*B3*'s note), in
`controller.ts`, its tests, and the hook. (b) Make T90's CL2 check Node-only. Cost: a Chrome
assertion dropped; the browser total falls below 311. (c) Allow the re-read in the spec. Cost:
a loosening. **Recommended: (a).** Blocks: remediation 1, then C14's re-run.

**Q5.70 (T90's shared-page `mode` `'system'` under load).** *Answered 2026-12-23: (a).*
*(2026-12-23, from C14's failure and remediation 1; *K* K51 shape 3.)* Reproduced only under
heavy CPU starvation (13 burner processes, 2 workers: 9 of 24), 0 of 15 under 6 burners, 0 of
120 loaded diagnostic starts: the clock's 2 s hold limit falls back to the system clock by
design. **(a)** Record it as a known load flake like Phase 3 G65 (*I*): the assertion stays;
a failing run is re-run and both runs reported. Cost: a red run under heavy load needs a
re-run. (b) Change what the spec waits for. Cost: the audio clock cannot be forced under
starvation, so it is a loosening. **Recommended: (a).** Blocks: C14's re-run, P (the user
confirms the known limit). *(Superseded 2026-12-23 by Q5.71 (a) for the :521 shared shape,
*K* K52; kept for shapes seen only under load.)*

**Q5.71 (T90's cold start beyond the hold limit).** *Answered 2026-12-23: (a).*
*(2026-12-23, from remediation 1's runs; *K* K52.)* T90's shared case is the first of its
worker, on a fresh page; its cold start (the context, the worklet module, the feeding worker,
and 1 s of priming, under 7 parallel workers) can exceed the preview clock's 2 s hold limit,
and the clock falls to the system clock with `lastFallback` `'output-stalled'`, by design
(Phase 4 FB2): 4 of 10 cold shared starts under parallel load, 0 of 10 on `'port'`, 2 of 10
alone, repeated; 4 of remediation 1's 7 full runs. **(a)** Keep T90's assertion strict and change its
setup: one unasserted warm-up play first; and add a separate Chrome case per transport
asserting the cold start's true behaviour: `{ ok: true }`, `playing` reached, and the clock's
`mode` either `'audio'` or `'system'` through the hold limit's fall, with reason
`'output-stalled'` no earlier than the hold limit. Cost: 2 more Chrome cases (311 → 313
listed). (b) Give the clock a longer hold limit in the app (100 to 10 000 ms). Cost: a
behaviour change to Phase 4's default and an interface addition. (c) Accept the flake. Cost:
about half of full runs fail. **Recommended: (a).** Blocks: remediation 2, then C14's re-run.

**Q5.72 (R's should-fix findings at `24dc182`).** *Answered 2026-12-23: (a).*
*(2026-12-23, from R's reports `C:/tmp/r52-A-report.md` and `C:/tmp/r52-B-report.md`; *K*
K53.)* No finding blocks; five are should-fix: a listener that calls a command mid-command
makes `play()` throw or leaves an inconsistent state (R1 to R4); a seek during a pending
`host.play()` that then answers `unsupported` leaves the run silent with no retry (O4); and
three rules have no catching test (D14 for EP3 and EP4, F4 for RV6, P5 for CL4). S1, rule tags
in source comments, breaks the test instructions; R5, `-0` accepted as a playhead, is a note.
**(a)** A Coder's **remediation 3** (Node only) fixes all should-fix findings and S1, under new
rules ER6 (re-entrant listeners), TR12 (the next run calls `host.play()` again), and TR13
(`-0` is `0`), with tests T105 to T110; then the gate once more (C14 re-run 2) and R's
re-check of the fixes. Cost: one more Coder session, a gate, and a re-check before H2 and H3.
(b) Only the missing tests (D14, F4, P5); R1 to R4, O4, S1, and R5 recorded as known limits.
Cost: a `play()` that can throw from a UI subscriber and a silent run carried into Phase 6;
the test instructions broken. (c) Every finding a known limit. Cost: as (b), and three rules
without a catching test. **Chosen: (a).** With it the user confirmed RV6's literal reading
(F4): from `ended`, a shorter plan gives `paused` at the new `duration`, a longer one
`paused` at the old `t`, one of the same `duration` stays `ended`. Blocks: remediation 3, C14
re-run 2, R's re-check, then H2, H3, and P. *(2026-12-23: remediation 3 done, `03f0c2c`;
Q5.72 is closed; C14 re-run 2 and R's re-check remain.)*

**Q5.73 (notifications outside a command, R's re-check of `03f0c2c`).** *Answered
2026-12-23: (a).* *(2026-12-23, from `C:/tmp/r52-C-report.md` and `C:/tmp/r52-C.md`, the
reproductions `C:/tmp/r52/zz-d.test.ts`; *K* K54.)* Remediation 3's ER6 defers a command's
notifications and guards a frame's with `runEpoch`, but the notifications the audio's
background events send (AU5's retire, a host failure, the poll, a recovery) and the plan
feed's `clearPlan` and `documentChanged` go out at once, and the work after them goes on
whatever a listener did: a listener's `pause()` is undone and renders follow it (N1, N2b);
a listener's `dispose()` is followed by `clock.start`, `startFeeder`, and `createHost`
(N1b, N2); a listener's `seek()` on a host failure leaves a host and a feeder never closed
(N11); a listener's `endScrub()` on an emptied plan starts a run at `t` 48 000 with
`duration` 0 (N12); and with no listener command, emptying the sequence notifies `t` 2 s
with `duration` 0 (N12a). All five predate remediation 3. **(a)** A Coder's **remediation
4** (Node only) closes the family: those notifications go through ER6's deferral and epoch
guards (new rule ER7), the feed clamps before notifying (new rule RV7, *B3*'s invariant as a
rule), with tests T111 to T116 adapted from R's; then the gate once (C14 re-run 3) and R
re-check 2 on the new diff. Cost: one more Coder session, a gate, and a re-check before H2
and H3; the third round of fixes since C14's failure, so a further failure returns to the
Planner and the user. (b) Fix only N11 (a host and a feeder never closed after `dispose`:
DP1) and N12a (*B3*: emptying the document notifies `t` 2 s with `duration` 0, `clearPlan`
notifying before the clamp), and record the rest as known limits. Cost: a smaller change, but
a UI subscriber's `pause` or `dispose` on a sound change can be undone or followed by a
restart, carried into Phase 6. (c) Record the family as known limits. Cost: as (b), and a
leaked host and feeder after `dispose` and a notified `t` past `duration`. **Chosen: (a).**
Blocks: remediation 4, C14 re-run 3, R re-check 2, then H2, H3, and P.

**Q5.74 (`preview-clock.spec.ts` :673, the sync pattern's clock rate under full-run load).**
*Answered 2026-12-23: (a).* *(2026-12-23, from C14 re-run 3, `C:/tmp/c52-gate4/report.md`; *K* K55; *I*.)* The
shared-page case of the sync pattern, a Phase 4 assertion ported unchanged by C12 and never
loosened, failed three times since C12 in about ten full runs, never in a run of the file
alone, and passed each time on a re-run: C14's headed run (flashes, got `[15]`), remediation
2's headless H2 (a rate deviation of 0.00215), and C14 re-run 3's headless run ("the clock
advanced 9940.5 ms in 10010.5 ms", 0.00699), each against the 0.002 tolerance, with :1171
as its cascade. The deviations vary from 0.2 % to 0.7 %, so it is not a fixed offset.
Phase 4's gate had it clean in three headless runs and one headed, with the old *Play in
sync* driver. **(a)** Accept it as a known load flake like Phase 3 G65 (*I*): the assertion
and its tolerance unchanged; a failing run is re-run (the file alone) and both runs
reported (Q5.70 (a)'s rule). Cost: a red full run now and then (three in about ten); a
real regression of the clock's rate under load could hide behind the re-run until it also
fails alone. **(b)** A diagnosis session (a Coder, Node and Chrome): whether the
controller's frame loop or the hook's recorders add load that distorts the sampling of the
sync pattern, against Phase 4's clean runs; a fix only if one is found, through a new
question. Cost: one more Coder session with a browser before P, and the outcome may still
be (a). **(c)** Loosen the tolerance. Cost: weakens a Phase 4 assertion, against the
standing rule that nothing is loosened. **Not recommended.** **Recommended: (a).** Blocks:
nothing before P (R re-check 2, H2, and H3 go on); P records the answer in *I*. **Chosen:
(a)** (the user, 2026-12-23, "a and a"): the :673 shape is a known load flake in *I*; the
assertion and its tolerance stay unchanged; a failing run is re-run once, the file alone,
and both runs reported.

**Q5.75 (session-store listeners on the controller's diagnostics, R re-check 2 of
`816f684`).** *Answered 2026-12-23: (a).* *(2026-12-23, from the Reviewer's findings log
`C:/tmp/r52-D.md` and its draft report `C:/tmp/r52-D-report.md`, the verdict pending; the
reproductions `zz-e.test.ts` in the clone `C:/git/_rev52`; *K* K56.)* Remediation 4 fixed
N1 to N12a, but the same family appears one layer out: the controller reports diagnostics
through the session store (`reportDiagnostic`) inside its own deferred work, and the store
notifies its listeners at once, so a **store** listener that calls a controller command runs
it nested inside that work, which then goes on against the state the listener left: a
`pause()` undone and renders after it (E1, E2), a run restarted after `dispose()` (E1b, E2b),
a host and a feeder never closed (E3), a `play()` that never settles (E10) or throws a
`TypeError` (E11), `scrubbing` while playing (E12); E1, E3, and E10 are identical at
`03f0c2c`'s sources. The random harness: 160 000 steps, failures only in its store-listener
chaos configuration (29 in 56 firings). Today's store listeners in the playground
(`app.tsx`:102, a React read; `mix-preview-check.ts`:456; the recovery panel) call no
playback command, so the trigger is latent. **(a)** A documented contract with a known
limit: listeners of the controller (`subscribe`) **and** of the session store must not call
controller commands synchronously from within a notification; they defer (a microtask or the
next frame). ER6 and ER7 stay as hardening for the cases they cover (commands, frames, audio
events, and plan clears, for the controller's own listeners). E1, E1b, E2, E2b, E3, E10,
E11, E12 and the notes N3, N5, N6, N7, N9, and E5 become known limits of stage 5.2,
revisited in Phase 6 stage 6.3, when the UI's subscription hooks over `useSyncExternalStore`
exist; no further remediation round. Cost: a rule the code does not enforce, carried into
Phase 6; a UI subscriber that breaks it reproduces the findings. **(b)** A third
remediation, also routing the session-store reports raised inside the controller's work
through the deferral, with the E10 to E12 variants. Cost: one more Coder session, a gate,
and a re-check, expected to uncover another layer (the fourth round since C14's failure).
**(c)** A Planner redesign of the notifications: every outgoing effect (state, diagnostics,
posts) through one outbox flushed once at the end of the work. Cost: a larger refactor of
`controller.ts`, `audio-preview.ts`, and `plan-feed.ts`, probably an ADR, and the stage's
gate and review again. **Chosen: (a)** (the user, 2026-12-23, "a and a"). R re-check 2 is
**closed with notes by the user's Q5.75 (a)**: its verdict was pending in the draft, where
E1 was marked blocking; the user accepted E1 as a known limit. P writes the contract into
architecture §6 and §14.1. Blocks: nothing; next H2, H3, then P.

**Q5.76 (how the export reaches `renderFrame`).** *Answered 2026-12-24: (a).* *(2026-12-24, stage 5.3's plan; facts read at
`fbb4f7a`.)* `renderFrame(plan, t, target, sources, options)` is internal to `engine`. The root
gives `startEngineWorker` and types. The worker draws on the canvas the page transferred and
answers `frame-ready`, without the picture. The export needs one picture per output frame, at the
export's own size, as a `VideoFrame` (what an encoder takes). ADR-0002 requires the same
`renderFrame` for both.
**(a)** `engine`'s root gains one function, for example `createFrameRenderer({ width, height,
frameSource, onDiagnostic })`, whose result has `setPlan(plan)`, `render(t, duration)` answering a
`VideoFrame` or that the graphics context was lost, and `dispose()`. It makes its own
`OffscreenCanvas` of the export size and calls the same `renderFrame`. It runs in whichever worker
calls it. Cost: a new public function of `engine`; the handling of a lost context and of the
renderer's diagnostics, now inside the worker's loop, is shared or written twice. `HostMessage`,
`WorkerMessage`, and the preview do not change.
**(b)** A new message pair on the engine worker, such as `export-frame`, answering a transferred
`VideoFrame`. The export would start a second engine worker. Cost: two accepted message types grow,
the playback controller's port sees a message it never uses, and every frame crosses from one thread
to another before it is encoded.
**(c)** `capture`, which exists behind a development switch. It reads the pixels back to memory,
about 8.3 MB per 1080p frame, and the encoder uploads them again. Cost: slow, and a development
switch becomes product behaviour. Not recommended.
**(d)** Export `renderFrame`, `createRenderTarget`, `createSourceTextures`, and the WebGL2 backend
as they are. Cost: four internal parts become public, and every later change of them is an
interface change.
**Recommended: (a).** Checked: `renderFrame` ends by copying the picture to the canvas, and the
canvas keeps no picture after the task (`preserveDrawingBuffer` is false), so the `VideoFrame` must
be made at once, inside `engine`. **Not checked:** making a `VideoFrame` from a WebGL2
`OffscreenCanvas`; the prototypes 7.1 and 7.2 and the fixtures used 2D canvases. The engine session
checks it first, in Chrome, and stops if it fails. Also not checked: whether the encoder's
conversion keeps the colours of the preview.

**Q5.77 (the export's thread).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Architecture §11 draws the renderer in "the engine
worker" and leaves the encoders' and the muxer's threads open. ADR-0008 puts the export's mixing in
a worker.
**(a)** One **export worker**, started for each export and ended with it, does everything: the
renderer of Q5.76, the video decoders, the mixer, both encoders, and the muxer. Only the plan and the
settings go in; only bytes, progress, and the outcome come out. Ending the worker frees its
decoders, encoders, and graphics memory whatever state it was in. Cost: a second WebGL2 context
and a second set of video decoders while the preview keeps its own (Q5.84); the shaders are compiled
again; while 10 s of sound is mixed, no frame is drawn (its length is not measured).
**(b)** The preview's engine worker. One graphics context and one set of decoders. Cost: it draws on
the canvas on screen, so the export would resize it and the view would show the export; preview is
impossible meanwhile; and the playback controller is by contract the only sender of `plan` and
`render` (architecture §8.2), so stage 5.2's accepted interface would change.
**(c)** Two workers: picture in one, sound and muxer in the other. Mixing never delays the picture.
Cost: encoded video crosses between them, and there are two workers to start, watch, and end on every
path.
**(d)** Rendering in a worker, encoding on the page. Cost: one `VideoFrame` per frame crosses to the
page, and the interface shares its thread with the encoders' and the muxer's work. Not recommended.
**Recommended: (a).** It is the simplest to cancel: end one worker, abort one file. Not checked: how
fast it runs beside an idle preview on this machine; stage 5.4's smoke test gives the first number.

**Q5.78 (the package of encoding and muxing).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked in `eslint.config.js`:
`mediabunny` is allowed in `media` and in the playground's source, nowhere else. `media` may not
import `engine` or `audio`, and does not need to: a movie writer takes `VideoFrame`s and blocks of
stereo samples and gives bytes with their positions.
**(a)** `media`: a new root function, for example `createMovieWriter(settings, write)`, with
`addFrame`, `addAudio`, `finish`, and `cancel`, in a new file beside `mediabunny-input.ts`. Cost:
`media`'s root grows; architecture §9's sentence that only `mediabunny-input.ts` touches Mediabunny
is amended. No lint, manifest, or lockfile change.
**(b)** `app-state`: the code sits beside the controller. Cost: `mediabunny` added to `app-state`'s
`package.json`, the lockfile, and the lint tables, and codec details in the package of application
state.
**(c)** The app's worker file: allowed today in the playground. Cost: Phase 6's desktop app and
Phase 9's mobile app each copy it, and it has no package tests.
**(d)** A new package, such as `export`. Cost: every place a package is registered (test
instructions), for one consumer.
**Recommended: (a).** Encoding and muxing are the counterpart of the decoding `media` already does.

**Q5.79 (who owns the encoders).** *Answered 2026-12-24: (a).* *(2026-12-24; read in Mediabunny 1.66.5 as installed.)*
Mediabunny can own the WebCodecs encoders (`VideoSampleSource`, `AudioSampleSource`), as our fixture
generator does, or take packets from encoders of ours (`EncodedVideoPacketSource`,
`EncodedAudioPacketSource`), as prototype 7.1 did.
**(a)** Mediabunny owns both. Its `add()` waits while the encoder's queue holds 4 or more, then waits
for the file writer, so awaiting it is the backpressure of architecture §11. It also measures and
corrects the start delay that WebCodecs' AAC encoder adds and does not report, which stage 5.4's
"audio in sync within one frame" depends on. Cost: the threshold of 4 is fixed in the library; our
code never sees `encodeQueueSize`; it encodes and decodes a short test sound at the start of an
export.
**(b)** Our own encoders. The threshold is ours (prototype 7.1 used 8), and Node tests can replace
the encoders with fakes. Cost: more code, encoder errors to route ourselves, and the AAC start delay
to measure and correct ourselves; missed, all sound is late by that delay.
**(c)** Our own for video, Mediabunny's for audio. Cost: two mechanisms for one job.
**Recommended: (a).** The threshold in the stage's Outcome ("rendering pauses while `encodeQueueSize` is
above a threshold") is then met by awaiting `add()`. Not checked: the size of the AAC delay on this
machine, and Mediabunny's hooks for encoders of one's own, which the FFmpeg sidecar may need later.

**Q5.80 (from the muxer to `ExportSink`, and the file's layout).** *Answered 2026-12-24: (a), layout (i).* *(2026-12-24.)* `ExportSink` is a
UI-thread interface. Its writer takes `write(position, data)`, one at a time; a second call before
the first answers throws `busy`. Mediabunny's `StreamTarget` gives blocks with a position, may write a
position twice, and slows the export down when a write is slow to answer. The two fit.
**(a)** The worker sends one block (transferred, not copied) and waits for the page's answer before
the next. A failed write (disk full) comes back as that answer. Blocks of about 1 MiB, by
Mediabunny's `chunked` option, whose default is 16 MiB. Cost: one round trip per block, about one a
second of movie at 8 Mbit/s.
**(b)** Several blocks in flight, queued on the page. Faster where a write is slow to answer, as on
Android (prototype 7.3 passed with 1 MiB blocks and a window). Cost: a queue on the page to bound and
to empty on cancel. It can be added later without changing `platform`.
**(c)** The sink opened inside the worker. Cost: against the interface approved in Phase 3 Q3.2 (UI
thread); it could work in the browser, not with Electron's dialog or Android's plugin.
**(d)** The whole file in memory, then one write. Cost: memory grows with the movie, against the exit
criterion. Not recommended.
*Layout.* **(i)** The index at the end of the file (`fastStart: false`): the least memory, and an
ordinary MP4. Cost: a player on a web server must fetch the end first; for a local file it does not
matter. (ii) Fragmented: written strictly in order. Cost: "not as widely supported" (Mediabunny's
documents), and some players cannot seek. (iii) Space reserved at the start for the index: starts
faster on the web. Cost: the number of packets must be bounded in advance for each track, and a wrong
bound fails the export at its end.
**Recommended: (a) with 1 MiB, and (i).** The block size is provisional. Not checked: the speed of
OPFS writes of this size beside an encoder.

**Q5.81 (the mixer for export).** *Answered 2026-12-24: (a).* *(2026-12-24.)* ADR-0008 and architecture §10.4 fix a worker, the
same mixer, and chunks of about 10 s. Checked: `createMixFeed`, `createAudioMixer`, and `media`'s
`createPreparedAudioSource({ access, appPaths })` use no page API and run in any worker; `MediaAccess`
and `AppPaths` are "any thread", and each playground worker already makes its own.
**(a)** The export worker of Q5.77 makes one mixer, one feed, and one reader for the export and closes
them on every path. It works in steps of 10 s: `fill` and `mix` the sound of the step, encode it, then
render and encode the frames of the same step. Mediabunny holds back packets until both tracks have
data, so this order keeps about 10 s of encoded sound waiting (about 240 KB at 192 kbit/s), never the
movie. Cost: the picture waits while a step is mixed.
**(b)** A second worker for sound. Cost: Q5.77 (c)'s.
**(c)** The preview's feeding worker. Cost: it serves the preview host and its ring, so playback and
export would share one feed, and a `fill` replaces what the other had read. Not recommended.
**Recommended: (a).** The diagram of architecture §11 shows all frames, then all sound; taken
literally it would hold every video packet in memory, so *P* redraws it with the two interleaved.
What a missing source frame or a fill's issue does to the export is a behaviour question of the next
batch, and so is whether a movie without sound gets a sound track.

**Q5.82 (where the export worker's code lives).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The worker needs `engine`,
`audio`, and `media` together. Checked in `eslint.config.js`: only `app-state` and the apps may import
all three, and architecture §4 already lets `app-state` or an app's worker start-up connect them.
**(a)** `app-state`'s root exports `startExportWorker(port, { access, appPaths })`, with two more options, a frame
source and a sound reader, that only the playground's faulty worker passes (Q5.120 (a); added 2026-12-24). The app owns a
worker file of a few lines that calls it with its platform's adapters, the pattern of
`startEngineWorker`, `startMediaJobWorker`, and `startMixFeeder`. The loop is tested in Node with
fakes. Cost: `app-state` runs in a worker for the first time (everything in it runs on the page
today), and the worker's bundle imports `app-state`'s root; the unused part should be dropped by the
build (`sideEffects: false`), which is not measured.
**(b)** The loop in the app's own worker file. Cost: Phase 6 and Phase 9 copy it, and the core of the
export has no package tests.
**(c)** As (a), behind an entry point such as `@moviemaker/app-state/export-worker`, so the page's and
the worker's code are apart by construction. Cost: edits to `app-state`'s `exports`, to the entry
point and isolation tables in `eslint.config.js`, and to the hand-written tables in `tools/lint/`.
**(d)** A new package. Cost: as Q5.78 (d).
**Recommended: (a).** If the bundle proves too large, (c) can follow without changing the loop.

**Q5.83 (the controller's seams).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The session (stage 5.1) takes no `ExportSink` and
no `KeepAwake`; the playground creates both and nothing uses them. The playback controller is made by
the app over the session, with ports.
**(a)** `createExportController(options)`, in a new `export/` folder of `app-state`. The app passes the
session (only its store and `media` are used), `resolveAsset` (the same function the playback
controller gets, here asked in mode `'export'`), `exportSink`, `keepAwake`, `startExportWorker` (a
factory for the worker, called once per export), and timers for the time left. It has `getState`,
`subscribe`, `start`, `cancel`, and `dispose`. It compiles the plan once, at the start, in mode
`'export'`, and that one plan serves the whole export. Cost: one more object the app creates and
disposes before it closes the session.
**(b)** A part of the session, `session.exports`. One object fewer. Cost: the session's accepted
interface (*B3* of stage 5.1) changes, and every app and test that starts a session must pass a sink, a
lock, and a worker.
**(c)** Methods of the playback controller. Cost: its accepted interface changes, and two unrelated
state machines share one object. Not recommended.
**Recommended: (a).** What `start` answers when an export already runs, the states, and the listener
contract are questions of the next batch.

**Q5.84 (video decoders).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: the preview's frame source keeps up to two
decoders open, also when paused, since a slot is closed only to make room or by `dispose()`; the job
worker's own source has one, for thumbnails.
**(a)** The export's source takes the capability profile's count, two, one for each side of a
transition. Up to five decoders are then open at once. Cost: more memory; Android limits hardware
decoders, and what a phone does at five is not known (this stage ships on the desktop browser only).
**(b)** One. Cost: in a transition between two videos every frame reopens a decoder for each side and
decodes again from the last key frame; the picture is right, but the transition is very slow.
**(c)** Two, the preview's two released during the export and reopened after it. Cost: a new message
to the preview's engine worker and a change to the playback controller, and the preview is dead while
an export runs.
**Recommended: (a)** for the skeleton, with the count on a phone added to Phase 9 stage 9.5's checks.
Not checked: five open decoders in Chrome on this machine.

**Q5.85 (what the controller accepts as a preset).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Q5.2 gives one preset. Its data,
its list, and its filtering by the capability profile are stage 5.4's.
**(a)** `start` takes a plain **settings** object: the size limit, the frame rate as a rational, the
container, the video codec with its string and bitrate, and the audio codec with its bitrate. The
types allow only what the skeleton writes (MP4, H.264, AAC). Stage 5.3 exports one constant with
Q5.2's values; stage 5.4 puts it in its preset list with an ID, a name, and the filter, and passes
`preset.settings`. Cost: a type fixed before the preset list exists; adding codecs later only widens
it.
**(b)** `start` takes a preset ID. Cost: the preset table and part of the filter move from 5.4 to 5.3.
**(c)** Nothing: the values are inside the controller. Cost: stage 5.4 changes an accepted interface,
and tests cannot ask for a small, fast export.
**Recommended: (a).** The browser tests also need it: a small size and a low rate keep them short.

**Q5.86 (the encoder settings).** *Answered 2026-12-24: (a).* *(2026-12-24.)* `media`'s `CAPABILITY_CHECKS` already ask the browser
about `avc1.640028` (H.264 High, level 4.0) at 1920 × 1080, 30 fps, 8 Mbit/s, and `mp4a.40.2` (AAC) at
48 kHz stereo, 192 kbit/s.
**(a)** Encode with exactly those, so that the answer in the profile is about the file really made. The
rest: a key frame every 2 s (Mediabunny's default; prototype 7.1 used 1 s), variable bitrate, no
preference between hardware and software, the encoder's `quality` mode, in which it drops no frame. A
minute is about 60 MB.
**(b)** 12 Mbit/s or more: better in fast scenes, larger files. Cost: the capability check must change
with it.
**(c)** A quality level: the size follows the content. Cost: neither the file size nor the capability
check is then exact.
**Recommended: (a),** all provisional: stage 5.4 looks at the first real exports. The encoder-queue
threshold is 4 under Q5.79 (a), fixed by the library; under Q5.79 (b) it would be 8, as in prototype
7.1. Not checked: how these settings look on real photos and videos.

**Q5.87 (the size for other proportions).** *Answered 2026-12-24: (a).* *(2026-12-24.)* A project stores its proportions (16:9, 4:3,
or custom), not pixels; architecture §5.1 gives the resolution to the export preset. H.264 needs even
sides.
**(a)** The preset's 1920 × 1080 is a box, turned to 1080 × 1920 for a project taller than wide. The
export is the largest even size of the project's proportions inside it: 4:3 gives 1440 × 1080, 9:16
gives 1080 × 1920. It never has more pixels than the encoder was asked about. Cost: rounding to an even
side can differ from the exact proportions by one pixel.
**(b)** The box is never turned: 9:16 gives 606 × 1080. Cost: a tall movie has about a third of the
pixels.
**(c)** Always 1920 × 1080, bars added around the project's canvas. Cost: the renderer has no bars
outside the canvas, so new rendering for export only, against ADR-0002's purpose. Not recommended.
**(d)** Refuse anything but 16:9 until later. Cost: 4:3 is a choice in the specification today.
**Recommended: (a).** This is product behaviour, so the answer also needs a line in the specification,
drafted by the Planner for your approval.

**Q5.88 (pending jobs).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Of the jobs architecture §11 names, only audio preparation
exists; stabilization and intermediates are Phase 8's. Thumbnails do not matter to an export. A sound
that is not prepared does not stop the mixer: it plays as silence. Checked:
`session.media.prepareAudio(fingerprint)` is refused with `unknown-fingerprint` until this session has
probed the asset, and an opened project's assets are probed in the background after it opens, so an
export started right after Open would be refused.
**(a)** The controller lists the distinct fingerprints of the plan's audio segments. For one the
session has no location for, it first calls `session.media.probe(location)` and compares the
fingerprint; a probe already running for that file is shared. Then it calls `prepareAudio` at `user`
priority, with progress. When all are done, the worker starts. Audio already prepared costs one short
job. Cost: the export begins with a wait that has no frame count (a job may take minutes for a long
file), so it needs a state and a progress of its own.
**(b)** Start at once; the feed reports `not-prepared`, the controller prepares that sound and the
worker fills the chunk again. Shorter for a movie whose first sound is late. Cost: a way back from the
middle of an encode, a second state to cancel from, and a file already open when a job fails.
**(c)** `start` answers `not-ready` with the fingerprints. Cost: each app writes the same wait.
**Recommended: (a).** It would also meet stage 5.4's criterion that the export waits for prepared audio,
which could then move to this stage. What a failed job, a missing file, or a changed file does to the
export is a question of the next batch. Not checked: whether the 2 GiB cache limit could evict one
sound while another is prepared; the cache protects only files being read or just written.

**Q5.89 (accepted interfaces).** *Answered 2026-12-24: (a).* *(2026-12-24.)* `DiagnosticKind` is `'document' | 'platform' | 'job' |
'feed' | 'engine' | 'playback'` (stage 5.1's *B1*, widened once in 5.2).
**(a)** It gains `'export'`. Nothing else changes: the session and the playback controller keep their
interfaces, and the export's state and progress stay in the export controller, as the playhead stays in
the playback controller (Q5.18). Cost: one accepted type widened, with its assertion in
`app-state`'s `index.test.ts`; no code in `app-state` or the playground branches on every kind.
**(b)** Nothing changes; export problems are reported as `'engine'`, `'feed'`, or `'platform'`. Cost: a
reader of the list cannot tell a preview problem from an export's, and one can replace the other when
their keys are equal.
**(c)** Also a slice of the store for the export's state. Cost: the store changes at each progress
update, and every store listener is called for it.
**Recommended: (a).** The app disposes the export controller before it closes the session, as it does
the playback controller. If the answer on playback during an export (next batch) needs more than the
existing `pause()`, that change is asked there.

**Q5.90 (dependencies, adapters, permissions, formats).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked against AGENTS.md's
*What to ask before doing*, item by item.
**(a)** None is needed. *Dependency:* Mediabunny is in `media` already and has the writing half.
*Adapters:* `ExportSink.open({ suggestedName, mimeType })` both chooses the destination (a dialog, or a
fixed folder) and opens it; a dismissed dialog answers `cancelled`; `abort()` removes the file; and
`KeepAwake` has `acquire` and `release`. The browser has both. *Electron IPC:* Phase 6 stage 6.2's.
*Android permission:* none, no Android code here. *`.mmproj`:* the export's settings are not stored in
the project. *Preset family:* none; an export preset is not one. Cost: two known limits: the sink cannot
say in advance that the disk is too small (a write then fails with `no-space`), and nothing opens the
finished file or its folder (a Phase 6 matter).
**(b)** An optional expected size in the request, so that a platform can refuse early. Cost: a change to
an interface you approved in Phase 3 (Q3.2), its fake, its contract suite, and its implementation, for
an estimate.
**Recommended: (a).**

**Q5.91 (configuration files).** *Answered 2026-12-24: (a).* *(2026-12-24.)* These files change only with your approval, given here.
Under the recommended answers, checked one by one:
**(a)** No change but the five edits for the memory run, asked and approved apart in Q5.117 and Q5.122 *(added
2026-12-24)*. For everything else, no change to: any `package.json` (`app-state` declares `audio`, `core`, `engine`, `media`, and
`platform`; the playground declares them all and `mediabunny`); any `tsconfig` (the references exist);
`pnpm-lock.yaml`; `eslint.config.js` (each import used is on its list, the fakes of `ExportSink` and
`KeepAwake` included, in tests); `tools/`; `playwright.config.ts` (the project `media` runs every spec
in `tests/media/` but two named ones, so a new `export.spec.ts` is picked up); `ci.yml`; and
`vite.config.ts` (a worker file is found through `new URL(…, import.meta.url)`, as the others are).
*Other answers would need:*
- Q5.78 (b): `mediabunny` in `packages/app-state/package.json`, in the lockfile, and in
  `eslint.config.js`'s `allowedImports` row of `app-state`; and the tests in
  `tools/lint/package-boundary.test.ts` and `tools/lint/workspace-configuration.test.ts` that say
  only `media` and the playground may import it.
- Q5.82 (c): `exports` in `packages/app-state/package.json`; the `entryPoints` row and a new
  `entryIsolation` row in `eslint.config.js`; the hand-written tables in
  `tools/lint/package-boundary.test.ts`.
- Q5.78 (d) or Q5.82 (d): a new package: its `package.json` and two tsconfigs, the root `tsconfig.json`
  and `vitest.config.ts`, the lockfile, `eslint.config.js`, the tables in `tools/lint/`, and the
  manifests and tsconfigs of what imports it.
**Recommended: (a).** One warning for the next batch: CI runs Google Chrome on Linux, where AAC
encoding is not expected to exist (AGENTS.md, on the fixture generator). How the export's browser tests
behave there, and where a long memory test runs, may need a configuration change; it is asked with them.

**Q5.92 (an ADR or not).** *Answered 2026-12-24: (a).* *(2026-12-24.)* ADR-0002 asks for one plan and one `renderFrame`: kept (Q5.76
(a)). ADR-0008 asks for the export's mixer in a worker, in chunks of about 10 s: kept (Q5.81 (a)).
ADR-0006 on licences: no new dependency. ADR-0009's FFmpeg sidecar is not in this stage and stays
possible.
**(a)** No ADR. The export worker follows the pattern of the engine, job, and feeding workers (a short
file owned by the app, a `start…` function of a package, plain messages), and the controller that of the
playback controller. *P* updates the architecture from the code: §11 (the diagram, the backpressure, the
decoders), §4, §8.2, §9, and §12; and the glossary gains **Export worker** and **Export controller**.
Cost: the reason for one worker is recorded only here and in the architecture.
**(b)** An ADR recording one export worker for picture, sound, and file, against the alternatives of
Q5.77. Cost: a record for a choice that stays inside two packages and can be changed without touching
projects or adapters.
**Recommended: (a),** if Q5.76 to Q5.82 are answered as recommended. Q5.77 (b) or Q5.78 (d) would need
this question asked again.

**Q5.93 (a second start).** *Answered 2026-12-24: (a).* *(2026-12-24; facts for Q5.93 to Q5.121 read at `fbb4f7a`.)* The stage's
criterion already says one export at a time; the question is what the second call gets. The
specification says nothing about it.
**(a)** `start` answers a refusal, `busy`, and the running export is not touched. It stays `busy` until
the first has finished cleaning up, a cancelled one included. Cost: none beyond a test.
**(b)** A queue. Cost: a list of exports to show, to cancel, and to keep when the project changes; no
document asks for it.
**(c)** The new one replaces the first. Cost: one wrong click loses a long export.
*Two tabs.* Each has its own controller, so two exports can run. Checked: the browser's sink picks a
free name when it **opens**, so two exports opened under one name get the same one, and the later to
close replaces the earlier file (Phase 3 stage 3.1 G2). Preventing it needs a lock between tabs, which no
adapter offers. The desktop and Android apps have one window, so it stays a browser-only known limit.
**Recommended: (a),** two tabs a known limit in part *I*.

**Q5.94 (what is refused at once).** *Answered 2026-12-24: (a).* *(2026-12-24.)* A refusal opens no file, asks for no lock, and starts
no worker; the controller's state does not change.
**(a)** Refused: no document open; an empty movie (duration 0); a movie the plan reports as
`movie-too-long`; an edit gesture in progress (a drag not yet released), because `selectRevision` would
give its unfinished state; an export running (Q5.93); a controller already disposed. An encoder this
browser lacks is found by asking it, which takes a moment, so it is an `unsupported` failure given just
after the start and still before any file is opened. Cost: the user releases the mouse before exporting,
which the dialog makes them do anyway.
**(b)** A start during a gesture exports the last finished edit. Cost: the file differs from what is on
screen at that moment.
*Settled, not asked:* a project opened read-only can be exported (specification §1, Phase 6 Q6.6).
**Recommended: (a).** The codec check asks `isConfigSupported` for the settings given, not only the stored
profile, whose answers may be `unknown` (stage 5.4's criterion G43).

**Q5.95 (problems the plan already has).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: the compiler never fails for these. A
missing asset shows the background and is silent, an unknown preset is left out, and a clip longer
than its source is reported (`missing-asset`, `unknown-preset`, `beyond-source`). A shortened transition
is only a notice, already shown when the edit was made; it never asks anything. The compiler knows a file
is missing only when the project has no location for it here; a file deleted since is found by reading
it. The wireframe's note 7 says "Diagnostics never block preview or export".
**(a)** `start(settings)` answers a refusal, `problems`, with the list. The app shows it, and the user
chooses; `start(settings, { acceptProblems: true })` exports with those gaps. The controller first checks
that every asset's file is there, by a probe, so the list is complete before the wait begins. Cost: one
more answer to handle, and a probe per asset not yet probed in this session.
**(b)** Refused until repaired. Cost: relinking comes in Phase 8, so a project with one lost photo could
not be exported at all; and it is against note 7.
**(c)** Exported with the gaps, and diagnostics in the list. Cost: a black hole in the movie is found by
watching it.
**Recommended: (a).** It blocks nothing and hides nothing. Not checked: how long probing every asset of a
large project takes; a probe reads only parts of a file.

**Q5.96 (a job that fails).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Q5.88 (a) prepares every sound before the worker starts. A job
answers done, failed, or cancelled; it has its own limit of 10 minutes and is sent again once if the
job worker dies. An asset without sound answers `none`, which is not a failure.
**(a)** Without consent, the export ends as failed, naming every sound that could not be prepared; nothing
was encoded and no file is left. With `acceptProblems` (Q5.95 (a)), it goes on, that sound is silence, and
a diagnostic says so. Cost: the user may wait for the other sounds before learning it; the controller
stops at the first failure when there is no consent, which shortens that.
**(b)** Always silence and a diagnostic. Cost: a movie that lost its music looks like a success.
**(c)** Always a failure. Cost: one damaged music file blocks the export until it is removed.
**Recommended: (a).** The same rule as Q5.95, so the user learns one thing.

**Q5.97 (missing sound while mixing).** *Answered 2026-12-24: (a).* *(2026-12-24.)* After Q5.88's wait every sound is ready, so this
is an accident: the file was evicted from the cache (2 GiB limit), or could not be read. Checked in the
code: a sound the feed cannot read gives **one** issue, at the first fill that needs it, and is then
silence that is **not** counted as missing; so the count alone would hide it, and both must be watched. A
count above 0 after a completed fill means a mistake in our own steps. The part of a clip past the end of
its sound is zero and gives neither, so a normal movie has none.
**(a)** Any issue or a count above 0 ends the export as failed, naming the sound, unless it is one the user
accepted (Q5.95, Q5.96). Cost: a long export can fail near its end.
**(b)** Silence, and a diagnostic. Cost: a finished file with a hole nobody was asked about.
**(c)** The worker asks the page to prepare the sound again, fills the same 10 s once more, and then fails.
Cost: a request from the worker back to the page, a wait of up to 10 minutes inside an encode, and tests
for both.
**Recommended: (a).** A file that is reported as finished is then always complete. (c) can be added if
evictions happen in practice.

**Q5.98 (a picture that fails).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: the preview draws on. A frame that cannot be read
or decoded becomes the background colour with `source-unavailable`, reported once per asset and reason;
a preset whose program fails gives `preset-program-failed` and is left out; an exception gives
`render-failed` and no frame. In an export nobody is watching.
**(a)** Each of them ends the export as failed, with the clip's asset or the preset in the message; no file
is left. What the user accepted at the start is not a failure. Cost: one bad frame in an hour of video
fails the export; the user removes or trims that clip.
**(b)** Go on and report. Cost: a flash of background in the file, noticed later or never.
**(c)** Try the frame once more first. Cost: a second path in the loop, and most decode errors repeat.
**Recommended: (a).** The frame renderer (Q5.76) therefore answers with each frame what it could not draw,
which ADR-0002 allows: the picture is the same, only the reaction differs. Not checked: whether real phone
videos sometimes give no frame at their very end, which would fail exports that preview well; Phase 9's
device videos will show it.

**Q5.99 (a lost graphics context).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The browser can take the graphics context away: a driver
reset, a graphics process crash, sometimes sleep. The preview waits and draws again when it returns.
**(a)** The export fails as `context-lost`, and the user starts it again. Cost: a long export is lost.
**(b)** The worker waits, up to a limit, for the context to return and renders the same frame again.
Cost: the textures and programs are rebuilt, a limit to choose, and tests of it; and it may not be enough,
since a crash of the graphics process can also break the hardware encoder and decoders, which cannot be
resumed.
**Recommended: (a)** for the skeleton, with (b) looked at again in Phase 9 stage 9.5, where an export must
survive the app going to the background. Not checked: what Chrome's encoder does when the graphics
process dies.

**Q5.100 (the order at the start).** *Answered 2026-12-24: (a).* *(2026-12-24.)* `ExportSink.open` both asks where to save (a dialog on
the desktop) and opens the file. The jobs may take minutes.
**(a)** The checks of Q5.94 and Q5.95; the file; the keep-awake lock; the jobs; the worker. The user
answers the dialog at once and can walk away; a dismissed dialog ends the export as cancelled, with no
error; the computer stays awake during the jobs too. Cost: an empty unfinished file exists during the
jobs and is removed if one fails.
**(b)** The jobs first. Nothing to remove when one fails. Cost: on the desktop the dialog would appear
minutes later, when nobody is there, and the export would wait for it.
**Recommended: (a).** One thing to know: the wireframe shows the place chosen inside the **Export dialog**
before Export is pressed, while the adapter chooses and opens in one step. That is Phase 6's to settle; it
is noted for part *K*.

**Q5.101 (the file name).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: the browser's sink turns the name into lower-case
letters, digits, and dashes, and takes the first free one: `summer-2026.mp4`, then `summer-2026-2.mp4`. It
never replaces an export. The real name is known only when the export is done (`displayName`).
**(a)** `start` may be given a name; without one, the controller suggests the project file's name without
its extension, or "Movie". On the desktop the system's save dialog asks before replacing, as everywhere.
Cost: repeated exports pile up in the browser's storage, which only the playground uses.
**(b)** The app must pass a name. Cost: each app repeats the rule.
**(c)** Replace the earlier one. Cost: a good export is lost to a bad one, and the browser's sink, already
approved and tested, changes.
**Recommended: (a).** The specification gets one line, drafted for your approval.

**Q5.102 (closing or removing the file on every path).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: an unfinished export is a
hidden staged file with a lock on it. `abort()` removes both. After a failed write the writer still holds
them until `abort()` is called. `abort()` waits for a write in flight. When the page or the browser dies,
the lock is freed and the file stays; the sweep at the next start of the app deletes staged files nobody
locks (not where the browser has no Web Locks).
**(a)** One ending, used by every path. In order: end the worker (after a short, bounded time to stop by
itself); `close()` for a complete movie or `abort()` for anything else, which itself waits for a write in
flight *(reworded 2026-12-24)*; release the keep-awake lock; report. It covers:
- cancel before the file is open (a dialog still showing is waited for, then its file is aborted), during
  the jobs (they are cancelled), during the encoding, and during the close (Q5.103);
- a failure of a job, the renderer, the mixer, an encoder, or a write (a full disk answers `no-space`),
  and a failed `close()`;
- the worker dying or failing to start; it is not started again;
- `dispose()`, which is a cancel that also ends the controller.

A page that closes, reloads, or crashes runs none of this: its staged file is removed by the next start-up
sweep. Cost: up to one movie's size stays on disk until then.
**(b)** Also start an `abort()` when the page is being closed. Cost: the browser does not wait for it, so it
sometimes works; the sweep is needed all the same.
**(c)** The browser's own "Leave site?" question while an export runs. Cost: the text cannot be ours; it
belongs to the app, not to the controller, and Phase 6 has the window's close to decide for unsaved work
too.
**Recommended: (a).** Not checked: whether Chrome leaves a second temporary file of its own beside the
staged one after a crash. The tests kill a page during an export, start the app again, and look.

**Q5.103 (a cancel that comes too late).** *Answered 2026-12-24: (a).* *(2026-12-24.)* In the last moment the finished file is being
moved under its name. Checked: an `abort()` before the move wins and leaves nothing; after the move has
begun, `close()` wins, the whole file is there, and `abort()` only waits. The controller learns which from
`close()`'s answer.
**(a)** The export ends as **done**, with the file's place, and `cancel()` answers that it came too late.
Cost: the user pressed Cancel and has a file; it is complete and can be deleted. The stage's criterion
"cancel at any point leaves no output file" becomes: "a cancel that is answered as cancelled leaves no
output file, unless `export:file-left` is reported; one that comes after the finished file began to take its
name is answered as too late".
*The exception, added 2026-12-24:* if `close()` and `abort()` both stay silent for 10 s (Q5.112 (a)), the export is
reported as cancelled with `export:file-left`. If `close()` then still succeeds, the whole file is there although
the answer was "cancelled". No such silence is known. Without the exception the sentence would promise more than any
adapter can. Please answer this question and Q5.112 together.
**(b)** Delete the file afterwards. Cost: `ExportSink` has no delete, so an approved interface changes.
**(c)** The state `finishing` accepts no cancel. Cost: finishing also writes the file's index and may take a
moment on a long movie, in which Cancel would do nothing although it still could.
**Recommended: (a).**

**Q5.104 (playback during an export).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: `pause()` exists; the playback controller has
no "locked" state and no refusal for one. The export has its own renderer and decoders (Q5.77, Q5.84), so
playing is possible, only slower for both. The wireframe's **Export progress dialog** is modal, so in the
finished app the user cannot reach Play.
**(a)** The app calls `pause()` when the export starts. Nothing prevents Play afterwards. The export
controller does not know the playback controller; the app connects them, in one line. Cost: a user who plays
during an export slows it.
**(b)** Locked. Cost: a new command and a new refusal in the interface accepted for stage 5.2, for something
the modal dialog already prevents.
**(c)** Not even paused. Cost: an export started while playing competes with it from the first frame.
**Recommended: (a).** Playback does not resume when the export ends, as after hiding (specification §1).

**Q5.105 (edits during an export).** *Answered 2026-12-24: (a).* *(2026-12-24.)* A revision never changes once made (architecture §6), and
the export compiles its plan once, from the revision at the start.
**(a)** The export goes on with that plan. Editing, undo, redo, and saving stay possible. Cost: the file is
of the project as it was at the start; an app that allows edits meanwhile should say so.
**(b)** Editing refused. Cost: a change to the store accepted in stage 5.1.
**(c)** Cancelled at the first edit. Cost: one key press loses a long export.
**Recommended: (a).** A start in the middle of a gesture is Q5.94.

**Q5.106 (New, Open, closing).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The plan holds all it needs, with the files' locations.
`OpenDocument.opened` tells the controller that another project took the place of the exported one. The
session's jobs go on across projects.
**(a)** The export goes on. Its state and its diagnostics name the project it was started from. Cost: for a
time the app shows one project and exports another.
**(b)** Cancelled when `opened` changes. Cost: opening another project loses the export without a question.
**(c)** New and Open refused. Cost: a change to the document controller accepted in stage 5.1.
*Closing the session* (the app is ending): the app disposes the export controller first, which cancels the
export and removes its file, then the playback controller, then closes the session. The order matters,
because the session ends the jobs. No other option was found.
**Recommended: (a).** In the finished app the modal dialog prevents it; whether closing the window asks
first is for Phase 6 stage 6.3.

**Q5.107 (a hidden page).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: the browser takes the keep-awake lock away from a hidden
page, and our adapter asks for it again when the page is shown. Playback pauses when hidden, because
nobody is watching; an export is the kind of work one leaves alone.
**(a)** It goes on. While hidden the computer may go to sleep; it then continues when it wakes, or fails if
the graphics context was lost (Q5.99). Cost: that gap in the lock, listed as a known limit.
**(b)** Paused until shown. Cost: switching to another tab stops the export, which surprises on a desktop.
Architecture §13.3 asks for this on Android, and Phase 9 stage 9.5 plans it.
**(c)** Cancelled. Cost: not reasonable on a desktop.
**Recommended: (a).** Not checked: whether Chrome slows a worker or its page's messages in a tab hidden for
many minutes. It slows page timers, on which the export must therefore not depend (only the watchdog of Q5.112,
the limits of the clean-up, and the display of a held-back progress count use one; reworded 2026-12-24). A hand run would show it (Q5.121).

**Q5.108 (state and progress).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The stage's Outcome takes progress from the frame index;
architecture §11 also wants the pending jobs to report progress, and they have no frames. The wireframe
shows steps ("Prepare audio 2 of 2"), then "frame 1 320 of 3 150", "42%", and "About 1 min left".
**(a)** One state object with a `status`:
- `idle`; then `checking` (Q5.94, Q5.95), `opening` (the file, perhaps a dialog), `preparing` (sounds done
  of a total, and the current job's own fraction), `encoding` (frames done of a total, and the time left),
  `finishing` (the file's index and its closing, no count);
- `cancelling`, while things are cleaned up after a cancel;
- the ending, kept until the next start: `done` with the file, `cancelled`, or `failed` with a code, a
  message, and the asset where there is one.

A frame counts as done when the encoder has accepted it. The state changes at each new status, and for
progress at most about every 100 ms. A failure, and each gap the user accepted, is also one diagnostic of
kind `export` in the session's list (Q5.89 (a)), so that it is still seen after the next start. Cost: the UI
shows steps, as the wireframe does, not one bar for all.
**(b)** One percentage over all steps. Cost: the share of the jobs has to be guessed, so the bar jumps.
**(c)** Nothing during the jobs. Cost: a wait of minutes that looks frozen.
**Recommended: (a).** The frame count stands still while 10 s of sound is mixed (Q5.81); that time is not
measured.

**Q5.109 (the time left).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Photos and videos encode at very different speeds, and we have
no measured export speed.
**(a)** Frames remaining divided by the speed of about the last 10 s; none shown in the first 3 s or in any
other step. Cost: the number changes when the movie goes from photos to video.
**(b)** The average since the first frame. Steadier. Cost: wrong for long after such a change.
**(c)** Left out. Cost: the stage's Outcome asks for it, and Phase 6's dialog shows it.
**Recommended: (a),** both numbers provisional until a real export is watched. The words ("about 1 min
left") are the UI's.

**Q5.110 (notifications and listeners).** *Answered 2026-12-24: (a).* *(2026-12-24.)* In stage 5.2 three review rounds each found one more
layer of one defect: a listener, told in the middle of the controller's work, called a command, and
the work then went on with a state that was no longer true (Q5.72, Q5.73). The last layer, listeners of
the session's store, was accepted as a known limit with a rule for callers (Q5.75). Checked: the store and
the playback controller both call listeners at once, inside the call that changed the state.
**(a)** A model that has no "inside":
1. Everything that reaches the controller is an input: a command, a message of the worker, a promise that
   settled, a timer. Inputs are handled one at a time, each to its end.
2. Handling an input changes the state first, then calls out (worker, file, lock, jobs). What these answer
   later is a new input. An answer that belongs to an earlier export is dropped by its number.
3. Listeners are called from a microtask after that, never inside a command and never inside the handling
   of an input. All get the same state and the one told before; what changed meanwhile comes in the next
   round. Changes made in one go may be told as one.
4. The diagnostics for the session's store are reported from that microtask too, so a listener of the store
   is also outside the controller's work.
5. **The contract:** a listener may call any method of the export controller. It should read `getState()`
   first, since another listener may have acted. A listener that throws stops nobody; its error is raised in
   the next task, as in the store. After `dispose()` has settled, no listener is called.

Cost: a listener hears of a change a moment after `getState()` shows it (less than a frame, not visible);
and the pattern differs from the store's and the playback controller's, so the architecture says so.
**(b)** Told at once, with stage 5.2's rules ER6 and ER7. Cost: the design that needed three rounds and still
has its known limits.
**(c)** Told at once, and calling back is forbidden. Cost: a rule the code does not enforce; a UI that
cancels or restarts from a listener would break it.
**Recommended: (a).** The tests call `start`, `cancel`, and `dispose` from a listener of the controller and
of the store at every status, and run a random sequence of inputs against the rules. Q5.75's rule for
**playback** commands is unchanged: a listener of the export controller that wants to pause playback may,
because it is not inside the playback controller's or the store's work. This is a pattern inside one
controller; it needs no ADR.

**Q5.111 (what the commands answer).** *Answered 2026-12-24: (a).* *(2026-12-24.)*
**(a)** `start(settings, options)` gives one promise. It settles once and never rejects: `refused` with the
reason (Q5.93 to Q5.95; the simple refusals at once, `problems` after the check), `done` with the file,
`cancelled`, or `failed` with the code. `cancel()` settles when everything is cleaned up, with how the
export ended: `cancelled`, or `done` when it came too late (Q5.103), or that nothing was running; a second
`cancel()` gives the same promise. `dispose()` cancels, settles after the cleaning, and may be called
twice; a `start` after it is `refused` as `disposed`. Cost: a caller that only wants to know "has it
started" reads the state.
**(b)** `start` settles when the export is accepted; the ending is only in the state. Cost: a caller that
waits for the file must subscribe, and could confuse one export's ending with the next one's.
**Recommended: (a).** The state shows the same endings, so a UI may ignore the promises. A programming
error, such as an impossible size in the settings, is thrown by `start`, as elsewhere in the code.

**Q5.112 (something stops answering).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Awaiting the encoder and one block at a time (Q5.79,
Q5.80) keeps memory flat, and also means that one part that never answers stops everything silently. A dead
worker is noticed; a stuck one is not.
**(a)** One watchdog on the page. From the start of `encoding` to the end of `finishing`, each finished frame,
mixed step, and written block is a sign of life; none for 60 s ends the export as failed, code `stalled`,
with the last thing it did. The ending of Q5.102 then runs, and in it `abort()` gets 10 s: if it does not
answer, the export is reported as ended with a diagnostic, `export:file-left`: a partial file may remain until the
next start, or, if a `close()` that was silent too still succeeds later, the whole file for good (Q5.103). A dialog
waiting for the user and the jobs (10 minutes of their own) are not watched. After the
computer has slept, the timer notices that it fired late and waits once more. Cost: two numbers; a very
slow machine that needs over 60 s for one step would fail, which is not expected and not measured.
**(b)** None. Cost: an export left overnight stays at 42 %.
**(c)** A limit per step: the frame, the mix, the write, the close. Cost: five numbers to choose and to test,
for little more information.
**Recommended: (a).**

**Q5.113 (the lock refused).** *Answered 2026-12-24: (a).* *(2026-12-24.)* The lock is taken after the file is open (Q5.100) and released
at every ending (Q5.102). A browser may refuse it (power saving, a hidden page) or not have it; the
headless browser of our tests always refuses.
**(a)** The export goes on, and one diagnostic says that the computer may go to sleep. Cost: an unattended
export may stop halfway through the night and go on in the morning.
**(b)** It fails. Cost: exports become impossible where the lock is not available, though nothing is wrong
with the movie; and no headless test could export.
**(c)** It asks. Cost: a question few can answer.
**Recommended: (a).** The wireframe's "The computer stays awake until export ends" should then show only
when the lock is held; the state says whether it is.

**Q5.114 (checking a granted lock).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: `platform`'s own tests already prove, in headed
Chromium, that a lock is held until released and comes back after hiding. What is not proved is that an
export takes and frees one. This stage ships on one platform, the browser, tested on this Windows machine;
there is no Electron or Android app yet.
**(a)** One case in the export spec records, before the page loads, each request to `navigator.wakeLock` and
each release. In the headed run it asserts: one lock granted, held through the encoding, released after a
finished, a cancelled, and a failed export. In a headless run, where the lock is refused, the same case
asserts Q5.113's diagnostic and that the export finishes. The case prints which of the two ran, and the gate
of record must include a headed run that says "granted". Cost: the criterion is met only by a headed run,
not by CI.
**(b)** By hand. Cost: it proves one export, once.
**Recommended: (a).** The criterion for the other platforms is carried to Phase 6 stage 6.2 and Phase 9 stage
9.3 when stage 5.3 closes. Not checked: that Google Chrome, which runs this spec, grants the lock headed as
Chromium does.

**Q5.115 (a movie without sound).** *Answered 2026-12-24: (a).* *(2026-12-24.)* A movie of photos with no music has no audio segment in its
plan.
**(a)** No sound track. The file is simpler, and such a movie can be exported where there is no AAC encoder,
CI's Linux included. Cost: one more path to test; a few programs that join movies expect a sound track.
**(b)** Always one, silent where needed. Cost: an AAC encoder is needed even for silence, and a little file
size.
**Recommended: (a).** A plan with any audio segment gets a track over the whole movie, silent parts included.

**Q5.116 (the number of frames).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: `core` has `frameTime(n, rate)`, the exact time of
frame *n*, and no function for a count. Stage 5.4 compares the file's frame count with the plan's length.
**(a)** Frames 0, 1, 2, … while `frameTime(n)` is before the end, each shown for a whole frame. A movie of
2.01 s at 30 fps has 61 frames, 2.033 s. The sound ends with the movie, at the sample. Cost: the picture can
be up to one frame (33 ms) longer than the sound.
**(b)** Rounded: 60 frames. Cost: up to half a frame of the movie is cut, or the plan is asked for a time
past its end.
**(c)** 61 frames, the last shown for 10 ms. The length is exact. Cost: files with one odd frame are read as
"variable frame rate" by some programs.
**Recommended: (a).** Also to know: AAC works in blocks of 1024 samples, so a player may report the sound as
up to 21 ms longer; stage 5.4's check allows for it.

**Q5.117 (flat memory).** *Answered 2026-12-24: (a), its configuration edits approved.* *(2026-12-24.)* The criterion says "flat during a long export, measured on a
project of several minutes". The memory in question is outside JavaScript: pictures in the graphics
process, encoder buffers, and the file in the browser process. So the number to read is the operating
system's: the **private memory of all of Chrome's processes of the run, added up**.
**(a)** An automated run outside the gate, like `pnpm benchmark:media`. A 10-minute movie (generated 1080p
video, photos with Pan & Zoom, transitions, music) is exported at 1080p, 30 fps, 8 Mbit/s, about 600 MB.
A script reads the memory every 5 s through Windows and writes the table. **Pass:** the mean of the last
minute of encoding is at most **100 MB** above the mean of its second minute; the highest value is
recorded, with no limit. A run that kept the file, or the encoded packets, in memory would grow by about
500 MB, and one that kept pictures (8 MB each) far more, so the limit tells them apart. Cost: it needs these
files, approved with this answer:
- a new `apps/playground/playwright.export-memory.config.ts`, and one script line, `measure:export`, in the
  root and the playground `package.json`;
- in `eslint.config.js`, a row for that configuration, and a row for a new folder
  `tests/export-memory/` that may import `@playwright/test`, `node:fs`, `node:path`, and
  `node:child_process` (to ask Windows);
- `tools/lint/package-boundary.test.ts`, which lists each configuration file and, today, expects
  `node:child_process` to be refused.

**(b)** By hand: the user starts the same export on the dev server and notes Chrome's memory from its Task
Manager at minute 2 and at the end. No configuration change. Cost: it is done once, and repeating it after a
change costs the user the same time again.
**(c)** Inside the gate, `performance.measureUserAgentSpecificMemory()` on a short export. Cost: it sees
script memory only, so it would miss the leaks that matter, and a short export is not "several minutes".
**Recommended: (a),** run on this machine by the memory session and once more by the Reviewer. One trap: a page
opened by Playwright in the usual way is like a private window, where Chrome may keep the site's files in
memory instead of on disk; the run must therefore use a real profile folder (a "persistent context"). That
is from general knowledge of Chrome and was not checked. Also not checked: how long the run takes (the
speed of an export has never been measured), how noisy the number is, and memory on the graphics card
itself, which Windows does not count in it. If noise alone is over 100 MB, the session stops and asks.
*(2026-12-25: that is noise in the means of the minutes, not in single values, Q5.130 (a).)*

**Q5.118 (the exports in the browser tests).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: Playwright stops a test after 30 s
unless the test asks for more; our longer specs ask for 120 s or more. The headless runs draw in software.
Every picture spec so far draws about 640 pixels wide, so **no speed is recorded for 1080p in software, nor
for any export**. An estimate would be a guess, so none is given.
**(a)** Small and short: 1 to 3 s at 320 × 180 and 30 fps (30 to 90 frames), for the success, each fault,
and each cancel; one export of 2 s at 1080p with the real settings. Each test asks for 120 s. The first
browser session measures what the file adds to the gate and reports it; above **3 minutes** headless it stops
and asks. The output is read back with `probeAsset` and Mediabunny: container, codecs, size, tracks, frame
count, key frames, and length; and a few frames are decoded and compared with the preview's colours, loosely,
because encoding changes them. *Left to 5.4:* the preset list and its filter, the smoke test over the
fixture projects, the measured sync of sound and picture, the player check of record, and the conventions in
the test instructions. Cost: a small export does not show problems of size; the one at 1080p and Q5.117's run
do.
**(b)** Full size and half a minute each. Cost: minutes per case in software, for cases that test orders of
events, not pictures.
**(c)** Only Node tests with fakes here. Cost: the first real file appears in stage 5.4, and the open points of
Q5.76 (a `VideoFrame` from WebGL2, its colours) are found late.
**Recommended: (a).** Not checked: whether the H.264 encoder accepts 320 × 180 at level 4.0; our fixture
videos are 320 pixels wide, encoded in Chrome with another setting.

**Q5.119 (the command, and CI).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: CI is one Linux job (`ubuntu-latest`, stopped after
30 minutes) that runs `pnpm test:golden` headless, the project `media` on Google Chrome. Our own spec notes
"CI's Linux Chrome has no AAC encoder". Whether it can encode **H.264** is not recorded anywhere: the spec
lets that answer be anything.
**(a)** A new `tests/media/export.spec.ts`, picked up by `pnpm test:golden` with no configuration change. Before
exporting, the spec asks the browser for its encoders. With AAC: every case runs. Without: cases with sound
are skipped with the reason `no AAC encoder`, one case asserts that such an export ends as `unsupported` and
leaves no file, and the movies without sound (Q5.115 (a)) are exported if there is H.264. A skip is allowed
only on Linux; on Windows a missing encoder fails the run. Cost: exports with sound are proved on Windows
only, which is what Phase 7 stage 7.1 allows this phase to rely on; the first push tells whether CI has
H.264.
**(b)** Their own command, outside CI. Cost: a change that breaks exports passes CI.
**(c)** The settings also allow WebM with VP9 and Opus, and CI exports that. Cost: a second format to build now,
planned as a last resort for later (architecture §11). VP9 encoding on CI is not recorded either.
**Recommended: (a).** Stage 5.4's smoke test then decides whether its command is `test:golden` too or one of
its own; AGENTS.md says that change records it.

**Q5.120 (the test hook and faults).** *Answered 2026-12-24: (a).* *(2026-12-24.)* In stage 5.2 a session stopped because the hook lacked two
methods (Q5.67), so they are listed now.
**(a)** The playground gets `moviemakerPlayground.export`, made for the specs. It builds the controller with the
real parts, each wrapped so that a test can disturb it. Methods:
- `arm(project, options)`, `start(settings, options)`, `cancel()`, `dispose()`, `close()`;
- `state()`, `stateLog()` (every state told to a listener), `outcome()`, `diagnostics()`;
- `files()` (finished exports and staged files, by name and size), `read(location)` (the probe, the packet
  counts, and chosen frames), `lockLog()` (keep-awake taken and released);
- `callFromListener(status, command)`, for the contract of Q5.110;
- faults on the page: `failWrite(n, code)`, `holdWrite(n)` and `holdClose()` with `letGo()`, `refuseLock()`,
  `failJob(fingerprint)`, `killWorker()`, `silenceWorker()`;
- faults in the worker: `useFaultyWorker({ frame, sound })`, which starts a second worker file of the
  playground whose frame source or sound reader fails at the given request, counted from 1 *(reworded
2026-12-24: a photo is asked for once and has no time)*. *B8* has the full list of methods.

A lost graphics context and a failing preset program are tested in Node with the fake graphics backend the
engine's tests already have. Cost: about one more file in the playground than the success alone needs; no
product code knows about tests.
**(b)** Switches in the product, like the engine's `allowContextLossSimulation`. Cost: each app must be tested
never to turn them on (Phase 2 Q2.16).
**(c)** Faults in Node only. Cost: the real file system and locks are never tested in a failure, where
stage 5.1's worst defect was found.
**Recommended: (a).** Every fault is also a Node test over `platform`'s fakes; Chrome repeats those that touch
a real file, lock, or worker.

**Q5.121 (hand checks).** *Answered 2026-12-24: (a).* *(2026-12-24.)* Checked: a finished export lies in the browser's private storage,
which File Explorer does not show, and the playground has no way to save it out.
**(a)** Two checks, on the dev server in Chrome, written out in the plan step by step:
1. *The file plays.* Export a short movie with photos, a video, a transition, and music; save it with the
   playground's new link **Save exported file**; open it in the Windows player and, if installed, VLC. Look
   for picture, sound, sync by ear, and jumping to the middle.
2. *It survives being left alone.* Set Windows to sleep after 1 minute, start an export that takes longer,
   and touch nothing: it must finish. Then once more with the tab hidden for a few minutes (Q5.107), sleep
   set back to normal: it must finish, and the time it took is noted.

Cost: your time, once, at the end of the stage; and one link in the playground.
**(b)** Only the first. Cost: that the lock really keeps a computer awake is then never seen, only that it
was granted.
**(c)** Neither: stage 5.4 has "the file plays in a common player" as its criterion. Cost: a file no player
opens would be found one stage later.
**Recommended: (a).** The first is an early look; stage 5.4 repeats it for its criterion.

**Q5.122 (type-checking the memory run's configuration).** *Answered 2026-12-24: (a), the edit approved.* *(2026-12-24, from part B.)* Checked:
`apps/playground/tsconfig.node.json` lists `vite.config.ts` and the three `playwright*.config.ts` files by name.
Q5.117 (a) adds a fourth and lists the files that change with it, but not this one.
**(a)** One line added there. `pnpm typecheck` then covers the new file. Cost: one more configuration file
changed with your approval.
**(b)** Not added. Cost: a type error in that file is seen only when the memory run is started.
**Recommended: (a).** If Q5.117 is answered (b), there is no such file and this question falls away.

**Q5.123 (what the app cannot draw or play yet).** *Answered 2026-12-24: (a).* *(2026-12-24, from part C.)* Checked: a project can store
things that no code draws or plays yet: the words of text clips and captions, effects, clip fades, stabilization,
ducking (lowering the music under speech), and the sound of a clip whose speed was changed. The preview leaves them
out: a text clip is its plain background, the changed clip is silent, a shaky video stays shaky, and the music stays
loud. For the last two the compiler passes nothing on, so neither the renderer nor the mixer can know. Phase 4 accepted that silence, without a message, as a known limit. Phase 8 builds them.
An export uses the same renderer and mixer, so its file lacks them too.
**(a)** The file is as the preview shows it, and nothing is said. Cost: a finished file can lack a title or a sound
without a word; until Phase 8 this is a known limit, listed in part *I*.
**(b)** They are listed as `problems` (Q5.95 (a)), so the user must accept them. Cost: new codes in
`ExportProblem`, one check per feature in the controller, each removed again when Phase 8 delivers the feature.
**Recommended: (a).** What you see in the preview is what you get, and nobody but us can make an export before
Phase 6. If Phase 6 offers text or speed before they are drawn or heard, it should say so where they are edited.

**Q5.124 (the Chrome probe first).** *Answered 2026-12-24: (a); moot, the plan being accepted before C1 runs.* *(2026-12-24, from part F.)* The stage rests on one fact that nobody has checked:
that Chrome makes a `VideoFrame` from a WebGL2 canvas in a worker, with the right pixels, and encodes it. C1 checks it
with a throwaway page, headless and headed, and times it. C1 writes no product code, commits nothing, and leaves no
file.
**(a)** C1 may run now, on your word, before the other questions are answered and the plan is accepted. You then answer
Q5.76 and Q5.118 knowing the result and the first speeds. Cost: one run whose page is thrown away.
**(b)** C1 waits for the accepted plan like the others. Cost: if the check fails, Q5.76 and part of *A* to *F* are
written again after you have accepted them.
**Recommended: (a).**

**Q5.125 (more prepared sound than the cache holds).** *Answered 2026-12-24: (a).* *(2026-12-24, from part I.)* Q5.88 (a) prepares every sound before
the encoding, and Q5.88 left open whether one sound could push another out of the cache. Checked: it can. A sound is prepared
whole, even when the movie uses one minute of it, at 384 000 bytes a second. When the cache is above 2 GiB, it deletes the
longest unused sounds, and spares only the one being written, the one last handed out, and those a reader has open. While the
export prepares, no reader is open. A two-hour video and one song are enough: the second deletes the first, the export fails
as `sound-missing`, and the next try does the same.
**(a)** The page opens each sound as soon as it is prepared and closes them all in the clean-up. An open reader holds a lock
that the cache already respects, in every tab and worker, and `media`'s reader works on the page. *(Checked again in the
code on 2026-12-24: it works as described; `media`'s tests already show that a sound held in another context is not
deleted.)* It also protects the sounds from the preview and from another tab during a long export, the accident of Q5.97.
Cost: `ExportControllerOptions` gets one more part, `soundSource` (the prepared-sound reader the app already makes in its
workers); one rule more (PS7), a line in the clean-up, 15 Node cases, and one in Chrome; and the cache may stay above 2 GiB
until the next sound is prepared after the export. A sound is without a lock for the moment between the end of its job and
its opening; if it is deleted just then, that counts as a sound that could not be prepared (Q5.96).
**(b)** The controller adds up the lengths of the sounds and refuses at the start, with a reason of its own. Cost: such
movies cannot be exported, and the check repeats a number that belongs to `media`; but the user knows at once.
**(c)** Nothing: a known limit. Cost: the export fails after the whole preparation, with a message about a missing sound, and
trying again never helps.
**(d)** A larger cache, such as 8 GiB. Cost: the same failure at about six hours of sound, and more of the disk used at all
times; the number is provisional until Phase 9 stage 9.5.
**Recommended: (a).** The plan is written for it. It adds to *B4*, so it is best answered before *B* is accepted, although
only C6 needs it. In the browser, an open sound keeps no file open between reads. If the browser refuses a lock, the
sound opens without one and the page is not told: it is then as unprotected as today, and Q5.97 applies. Not checked: how many
locks a page may hold; each sound is one.

**Q5.126 (how long to wait for a picture).** *Answered 2026-12-24: (a).* *(2026-12-24, from parts I and K.)* Checked in `packages/media/src/`: each
request for a photo or a video frame ends after 10 s (`requestTimeoutMs`), and architecture §9 states it as a rule. In
the preview that is right: a late picture is of no use. In an export it is a second, shorter limit beside the 60 s of
Q5.112. The wait also counts the time the computer slept, so a sleep at the wrong moment ends the export as
`picture-missing`, and a machine that needs more than 10 s for one picture can never export that movie.
**(a)** The export's own frame source gets the longest limit a timer can have, about 25 days, through the option
`tuning`, which exists and is exported. Only the watchdog then ends a wait, and it knows about sleep. Cost: P2 adds an
exception to architecture §9; the option's comment, "Tests and the benchmark; an app passes none", is corrected; and a
picture that never comes is reported after 60 s as `stalled`, without its name, instead of after 10 s with it.
**(b)** 10 s stays. Nothing changes in the code or in §9. Cost: the two failures above become a known limit, and WP11
and T57a fall away.
**(c)** 60 s for both. Cost: the same exception in §9, a sleep still ends the export, and which of the two limits
reports is chance.
**Recommended: (a).** The plan is written for it. The preview keeps its 10 s under every answer.

**Q5.127 (ending the page's parts).** *Answered 2026-12-24: (a).* *(2026-12-24, from parts H and K.)* Three things have to end in this order: the
export controller, the playback controller, the session (Q5.106). Checked: `PlaygroundPlayback.close()` does the last
two, but nothing except tests calls it, and nothing in the playground listens for the page's end. A page that closes
does not wait for promises, so nothing started then is sure to finish; that is why Q5.102 (a) leaves the file to the
next start.
**(a)** Nobody calls it while the page closes. The order is one function, `PlaygroundExport.close()`. A Node test checks
the order; a new hook method, `endPage()`, calls it with the real parts during an export, and a Chrome case looks at the
result. Phase 6 needs the same order when its window closes, where it can be waited for. Cost: one hook method and one
case.
**(b)** As (a), and the page calls it on `pagehide`. Cost: it sometimes works, as Q5.102 (b) says, which is not
recommended there; and a page the browser keeps for the Back button would come back with its parts ended.
**(c)** Only the Node test with fakes. Cost: that the real parts end cleanly together is first seen in Phase 6.
**Recommended: (a).** The plan is written for it.

**Q5.128 (the size of photos).** *Answered 2026-12-24: (a).* *(2026-12-24, from part K, K28.)* Architecture §9 says that a photo is reduced, while it is
decoded, to "the largest size needed (export resolution × maximum Pan & Zoom factor)". Checked in the code: it is not.
The engine asks for each photo at up to the graphics card's limit, and `media`'s option for a smaller limit,
`photoMaxSize`, is set by tests only; Phase 3 stage 3.3 left setting it to this phase. So a photo is held at full size,
in the preview and in this plan's export: 4 bytes a pixel, about 48 MB at 12 megapixels and 400 MB at the largest size
allowed, and two of them in a transition. The option is one number for the longer side of every photo. A photo that is
cropped to fill the picture needs more than §9's formula gives: at 1920 × 1080 and a zoom of 1.25, the formula gives 2400,
a 3:4 photo needs 3200, and a 4:1 panorama 5400. Each clip can also store a stronger zoom than the presets have.
**(a)** Full size, as the preview. P2 corrects §9 to what the code does. Cost: the memory above, which stays a known limit
(KL13) and is looked at again in Phase 9 stage 9.5, where phones have less of it.
**(b)** The export worker sets the option, from the movie's size. Cost: one more rule and its tests; the browser reduces
a photo more smoothly than the graphics card does, so a large photo looks slightly different in the file than in the
preview, and FR1 no longer holds for it; and a cropped or strongly zoomed photo gets blurred if the number is too small.
**(c)** Preview and export get the same number. The picture is then the same in both. Cost: as (b) for cropped and zoomed
photos; the number has to suit the largest export, so it saves less; and the preview's worker changes, which this stage
otherwise leaves alone (*G*).
**Recommended: (a).** The plan is written for it. A good limit has to be worked out for each clip, which is work of its own.
Not checked: how visible the difference in (b) is, and how much memory Chrome really uses for a photo.

**Q5.129 (what a consent to problems covers).** *Answered 2026-12-25: (a).* *(2026-12-24, from the plan's review, A8.)* Under Q5.95 (a), `start`
answers a list of problems, the app shows it, and `start(settings, { acceptProblems: true })` exports with those gaps.
That second `start` compiles the project again and probes the files that were unreadable before. If an edit was made in
between, it can find a problem that the user never saw, and today's plan exports with it. Nothing is hidden
afterwards: the gap is reported as a diagnostic (DX3). But the user said yes to another list. *Checked in
`media-jobs.ts`:* the review also named a file lost in between. That is not this case: a file whose probe succeeded is not
probed again (CH4), so its loss is not found here and fails the export later (KL4, CH8). A sound that fails only
while it is prepared is not part of this question either: Q5.96 (a) covers it under every answer.
**(a)** The consent covers all that the second check finds. Nothing in the plan changes. Cost: in a rare case the movie
has a gap the user was not asked about, and must be exported again once it is noticed.
**(b)** The app hands the list back: `acceptProblems` becomes that list instead of a yes. A problem that is not in it gives
`problems` again, with the new list. Cost: a change to *B5*, which you accepted; a rule for when two problems are the
same; about four more test cases; and an export can be asked about more than once.
**(c)** The same without a change to *B5*: the controller remembers the list it answered last and compares. Cost: as (b)
for rule and tests; and a yes that no list came before, as a script might send, is answered with `problems` once more.
**Recommended: (a).** Between the list and the answer the app shows a dialog, in which nobody edits, so a change is
rare, and it is reported. If you want it closed, (c) costs less than (b). The answer was needed before session C9, which
builds `start`; C1 to C8 do not depend on it. Not checked: nothing was run for this question.

**Q5.130 (the noise of the memory run).** *Answered 2026-12-25: (a), the pass rule and the 100 MB unchanged; the noise stop
applies to the means of the minutes.* *(2026-12-25, from session C23.)* Q5.117 (a) says that if noise alone is
over 100 MB, the session stops and asks. In C23's 2-minute try the memory of all of Chrome's processes moved up and down by
**421.9 MB within one minute**. The run is not judged on single values, though: it compares the mean of the last minute of
encoding with the mean of the second, and passes at up to 100 MB more.
*What a leak would add.* The try wrote 85 MB for 2 minutes of movie, so 10 minutes give about 425 MB, not the 600 MB assumed
in Q5.117. If the export kept the file in memory, the last minute's mean would be about 310 MB above the second's, since part
of the file is already there in the second minute. That is still three times the limit.
*What is not known.* No 10-minute run has been made. The try's two means differ by 12.1 MB, but with 1.5 minutes of encoding
the two minutes overlap, so that shows little. How much the mean of a minute varies from run to run was not measured. The
try's table of single values was not kept.
**(a)** Keep the pass rule and the 100 MB, and apply the noise stop to the number that is judged, the means, not to the single
values. No code changes; C25 runs as built, about 7.5 minutes of encoding. Cost: if the means turn out to be noisy, a good
export can fail, and we come back to this question with a real table. To hide a kept file, noise would have to take away
more than 200 MB. The review also checks this: R4 makes the page keep every block, and the run must then fail.
**(b)** Change the number to a steadier one, the limit unchanged: the lowest value of each minute, or longer windows. Cost: a
change to the memory spec and to the criterion of Q5.117 (a), chosen before we have seen a long run; longer windows also need
a longer movie; and the lowest value hides growth that is given back now and then.
**(c)** Raise the limit, for example to 200 MB. Cost: less room below the 310 MB of a kept file, and smaller leaks pass
unseen. Nothing measured so far asks for it.
**Recommended: (a).** The swing is in single values, and a mean over a minute evens out much of it; how much, only the
10-minute run can show. It costs one run and gives the table that (b) or (c) would need. Concerns C25 and R4's memory run
only; since the answer nothing is blocked.

**Q5.131 (the memory run failed).** *Answered 2026-12-28: first (a), diagnose first, the pass rule and the 100 MB unchanged;
then, after C26's evidence, the same day, (b), a new pass rule (below).*
*(2026-12-25, from session C25.)* The figures are in §3, *F*, C25. The means rise by about 185 MB from
minute 2 to minute 6 and are then about flat through minute 8; the partial last minute is higher again. One run cannot tell
a slow leak from a plateau not yet reached, and it does not show which process grows.
**(a)** Diagnose first, the pass rule and the 100 MB unchanged: record the memory of each process, and export a longer movie
to see whether the growth stops. Cost: a change to the memory spec, which then only reports more, and at least one run
longer than C25's 8.5 minutes of encoding. What it finds may lead to a fix, or back to (b) or (c) with evidence.
**(b)** Change the pass rule or the limit, for example a later first minute. Cost: a rule fitted to a failed run before the
cause is known; a real leak could pass.
**(c)** Accept it as a known limit. Cost: the exit criterion stays unmet or has to be reworded by you, and if it is a leak, an
hour-long export could use far more memory.
**Recommended: (a).** Only it says whether the export has a defect.
*The second answer, (b)* (2026-12-28, "Decision: b)"). C26 found no leak but could not prove a plateau (§3, *F*, C26). The
option as put to the user and accepted: "compare the last minute with minute 6 instead of minute 2, keep 100 MB, and use a
30-minute movie. All three runs would be within 25 MB this way. The catch is that this rule is chosen after seeing the data,
and it could miss a very slow leak." Then one confirming run, session C27; after it R, H1, H2, and P. *D9* has the rule.

| Under the new rule, MB | Minute 6 | Last minute | Growth | Under the old rule |
|---|---|---|---|---|
| C25, 10 minutes of movie | 1 776.1 | 1 794.3 | 18.2 | 203.1 |
| C26, run 1 | 1 568.3 | 1 589.6 | 21.3 | 59.9 |
| C26, run 2 | 1 686.9 | 1 697.8 | 10.9 | 129.8 |

*What it costs, plainly:*
- **The rule is fitted to these three runs,** so they do not confirm it; only C27's run is a test of it. The rise before
  minute 6 (about 185 MB in C25, 119 MB in C26's run 2) is no longer judged, and its cause is still unknown.
- C25, with 8.47 minutes of encoding, would now be "too short to judge"; its 18.2 MB only illustrate.
- In C26 the last reading of each run drops sharply as encoding ends, which lowers the last minute. Without that one reading
  the growth is 46.7 MB in run 1 and 48.0 MB in run 2: more than 25, still under 100. How the last minute is taken stays as it was.
- 15 to 19 minutes lie between the two minutes compared, so a leak of up to 5 to 6.5 MB a minute passes. A kept file would
  add some 950 MB and is still caught.

**Q5.132 (R5's two hard findings).** *Answered 2026-12-29: (a), a third remediation round for those two findings only.*
*(2026-12-29, from R5; the findings are in §3, *F*, "R's result".)* The plan says that at most two remediation rounds are
made on one change and that the work then stops for the user. Both are used (C24's `59e2fb2`; R's `4859a57`, `c7faa5f`,
`d91da0e`), and R5 found in the second a hard violation in `preparation.ts` (about line 160, `for (const job of open)
job.cancel()` stops at the first throw, so the other probes are not cancelled; EN3, CM9) and one in `encode-movie.ts` (about
lines 171 to 178: a fill with accepted and unaccepted sounds still says both were not accepted; J1 incomplete).
**(a)** A third round, for these two findings only, with a test for each. After it: the gate, whole and once, a review of that
commit, the 30-minute memory run again (H4 changed the page's writing), then H1, H2, and P. **(b)** Leave them as known limits.
**Recommended: (a).** The user's answer: "let's continue with the recommendations". It passes the two-round rule once; it does
not take in J2, J3, J10 to J14, R5's judgement calls, or the survivors of R3's mutations, which stay as *F* records them.

**Q5.133 (the `.crswap` file after all of Chrome ends).** *Answered 2026-12-29: (a), a known limit; no code change.*
*(2026-12-29, from R4; KL8.)* After a crash of Chrome's browser process the `.crswap` file of the staged file stays for good
(R4: 175 865 bytes, 29 275 967 bytes, and 1 243 085 bytes in three kills; up to nearly a movie), after the next start, a
clean restart of Chrome, and a good export; the start-up sweep leaves it alone (Q5.13, G49 (b)).
**(a)** A known limit: no code change; Q5.13 stays. **(b)** The app deletes it at the next start through its own OPFS call.
**Recommended: (a).** The user's answer: "let's continue with the recommendations". KL8's wording "may stay for good" is for the
Planner in P to make "stays"; *I*'s KL8 and NS27 point here, and I18's "it may stay" is for P too. *(Both done, P1, 2026-12-29.)*

**Q5.134 (the memory run of record passes only through its last reading).** *Answered 2026-12-29: (a), met by the rule as written; J11 a known limit.*
*(2026-12-29, from P1.)* In the run on `6d46bfa` the growth is +63.8 MB, limit 100. Its last reading, taken as the encoding ends, is 422.5 MB below the
one before (J11). Without it the growth is +100.2 MB, just over the limit (+100.0, 99.97, with the 60 s window moved back one
reading). The numbers are in stage 5.3's *Result*, "The memory
runs".
**(a)** Accept the criterion as met by the rule as written, with J11 as a known limit. **(b)** Leave the last reading out in the
memory spec and make one new run, which then counts; this changes how the rule is measured, once more after the data.
**(c)** First find out why the graphics process rose by about 100 MB between minutes 10 and 13.
**Recommended: (a).** From minute 13 to 22 the means show no trend, C27's last full minute was below its sixth, and the "keep
every block" mutation failed by a wide margin. Its cost: a slow leak near the limit stays unproven either way. Blocks: the
stage's completion, not P2 to P4. The user's answer: "Q5.134: a".

*The next free number is Q5.135.*
