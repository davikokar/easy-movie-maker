# Phase 5 stage 5.3 — Export controller: plan

**Closed record: the stage is Complete (2026-12-29).** Read a part only when something names it; the outcome, exit criteria,
and *Result* are in [phase-5-stage-5.3.md](phase-5-stage-5.3.md). Sections cited as §1 to §7 are those of
[Phase 5](phase-5-playback-and-export.md), and questions are in [phase-5-questions.md](phase-5-questions.md).

## Plan (2026-12-24; accepted 2026-12-24)

**Status (2026-12-24): the plan is accepted by the user** ("I accept your suggestions", then "accept the plan, go").
**Stage 5.3 is Complete (2026-12-29; *Result*). Its course: sessions C1 to C24 are done and the gate passed at `59e2fb2` (2026-12-25; pushed by 2026-12-28); C25, the memory run, failed the same day; the user answered Q5.131 on 2026-12-28, (a): the failure is diagnosed first; and after the diagnosis, C26, (b): a new pass rule, session C27, which ran the same day and passed, so the memory criterion is met under the new rule.**

- **Questions:** Q5.76 to Q5.128 (§5) are answered as recommended, (a) each. Q5.124 is thereby moot: C1 runs after the
  acceptance, like every other session. **Q5.129,** which the plan's review added (what a consent to problems covers), is
  answered as recommended too, (a), on 2026-12-25: all that the second check finds. The plan stays as it is. **Q5.130,**
  from session C23 (the noise of the memory run), is answered as recommended, (a), on 2026-12-25: the pass rule and the
  100 MB stay, and the noise stop applies to the means of the minutes, not to single values. **Q5.131,** from session
  C25's failed run, is answered as recommended, (a), on 2026-12-28: diagnose first, the pass rule and the 100 MB unchanged;
  and after C26, the same day, (b): the pass rule compares with minute 6, over 30 minutes of movie. **Q5.132 and Q5.133,**
  from R5 and R4, are answered as recommended, (a) each, on 2026-12-29: a third remediation round for R5's two hard findings
  only, and the `.crswap` file left after all of Chrome ends a known limit (KL8), no code change. **Q5.134,** from P1's reading of the memory run of record, is answered as recommended, (a), the same day: met by the rule as written, J11 a known limit. No question is open. The next free number is Q5.135.
- **Interface:** part *B* is accepted as written, with its one change to stage 5.1's *B1* (`DiagnosticKind` gains
  `'export'`, Q5.89 (a)).
- **Configuration:** the five edits that Q5.117 (a) and Q5.122 (a) list (*E*) are approved, for C23 and nothing else.
- **With the plan:** *H*'s readings and added criteria, *I*'s known limits KL1 to KL18 (KL19 came with the review), *J*'s places, and *K*'s
  proposals where *K* has one. *K* says at each conflict whether it is settled or left to a later stage.
- **Commits:** each session makes one local commit; C1 has nothing to commit, and C4 only if it finds a defect. No push
  without the user's instruction.
- **Reviewed and repaired (2026-12-24).** The Reviewer read the plan in two runs (`C:/tmp/r53p-A.md`, A1 to A9;
  `C:/tmp/r53p-B.md`, B1 to B13): nothing blocking, ten findings to repair, twelve notes. Each repaired place says so, as
  "(2026-12-24, review A1)"; K46 lists them. No name, type, or message of the packages in *B* changed, no behaviour you
  chose, and no configuration edit. A8 was yours to answer: Q5.129, answered 2026-12-25, (a).
- **Built so far (2026-12-25):** the frame renderer in `engine`, the movie writer in `media`, and in `app-state` the
  settings, the progress, the preparation, the messages, the encode loop, the worker, and the controller, exported from its
  root since C15. Since C16 the playground exports a movie; its 41 cases in Chrome are in `export.spec.ts`, and the memory
  run is `pnpm measure:export`. *F* has each session's result, *D13* the first speeds, K47 what C1 to C8 corrected
  in this plan, K48 where C9 to C15 depart from it, and K49 where C16 to C24 do.
- **Next:** **nothing: the stage is Complete. `c68083f` is pushed and the user reported its CI green (2026-12-29).** The third remediation round (the user, 2026-12-29,
  Q5.132 (a)) is done: `6d46bfa` mends R5's two hard findings (`preparation.ts`: every probe is cancelled although one throws;
  `encode-movie.ts`: the mixed sound-missing message says which sounds were accepted); its review found no hard violation and
  three judgement calls; **the gate on `6d46bfa`, whole and once, passed and is the gate of record, and the 30-minute memory
  run on it passed (growth +63.8 MB, limit 100) and is the run of record** (all in *F*, "R's result"). R ran on `c277d02` and
  found six hard defects (H1 to H6) and fourteen judgement calls (J1 to J14); both remediation rounds and the third are used
  (C24's `59e2fb2`, R's `4859a57`, `c7faa5f`, and `d91da0e`, then `6d46bfa`). The `.crswap` file left after
  all of Chrome ends stays a known limit, no code change (the user, 2026-12-29, Q5.133 (a); KL8).
  *(Later on 2026-12-29: H1 and H2 are recorded and P1 to P4 are done, see the *Result*.)*
  *(Also 2026-12-29: a fresh clone of `129563f`, code `6d46bfa`, passed under the known-flake rule, and the T107 mutation in `decide()` survives, not proven equivalent; see the *Result*, "The fresh clone and T107".)*
  Session C27 (*F*, decided by the user on 2026-12-28, Q5.131 (b)) ran the same day: the new pass rule is in the memory spec, and its
  one 30-minute run passed (growth −54.8 MB, limit 100), so the criterion "Memory stays flat" is met under the rule changed on
  2026-12-28; the T151 run on `c277d02` (growth −14.6 MB) and the run on `6d46bfa` (+63.8 MB) agree. CI's run of
  the pushed `beb3e08` is green (the user's report, 2026-12-28).

The parts stand as they were written, under the recommended answers, which are now the answers. What they say of other
answers is kept as the record of the choice.

Parts, in the layout of stage 5.2's *Plan*, written one per run from this stage's text above, §5,
and the code at `fbb4f7a`: *A* summary, *B* public interface, *C* rules, *D* tests mapped to rules,
*E* lint and registration, *F* sessions, *G* shared files, *H* exit criteria added, *I* edge cases
and known limits, *J* not in this stage, *K* not checked, and conflicts between documents and code.
*Written so far: all parts, A to K (2026-12-24). The repairs listed in K43 and K44 were made the same day, and
the recommended answer to Q5.125 was worked in after them (*B4*, *B8*, PS7, and their tests).*

### A. Summary (accepted 2026-12-24)

Written first, so it gives the shape and the names, not the signatures (*B*), the rules (*C*), or
any count of rules, tests, or sessions (*D*, *F*). Where a later part has to depart from it, that
run corrects it here.

**A1. What the stage builds.** An **export controller** on the page and an **export worker**
beside it. The controller checks the project, opens the file, prepares the sound, starts one worker
for this one export, writes the bytes the worker sends, and ends every export in one way. The worker
draws, mixes, encodes, and muxes the movie. The result is an MP4 with H.264 and AAC, written through
`ExportSink`. The playground gets the wiring, a test hook, and browser tests; there is no product UI
(Phase 6).

**A2. The pieces.** New files unless marked. Type names are fixed here as names only; *B* gives
their members, and the complete list for each root: it adds types this table does not name.

| Where | Files | What it does | Public names |
|---|---|---|---|
| `packages/engine/src/render/` | `frame-renderer.ts` | Makes its own `OffscreenCanvas` at the export's size, calls the unchanged `renderFrame`, and answers one `VideoFrame` per time, with what could not be drawn (Q5.76, Q5.98) | `createFrameRenderer`; `FrameRenderer`, `FrameRendererOptions`, `RenderedFrame` |
| `packages/media/src/` | `movie-writer.ts` | Mediabunny's output half: takes `VideoFrame`s and blocks of stereo samples, gives positioned blocks of bytes (Q5.78, Q5.79, Q5.80) | `createMovieWriter`; `MovieWriter`, `MovieWriterSettings` |
| `packages/app-state/src/export/` | `controller.ts` | The commands, the states, the order at the start, the single ending, the watchdog, the notification model (Q5.93 to Q5.113) | `createExportController`; `ExportController`, `ExportControllerOptions`, `ExportState`, `ExportOutcome`, `ExportRefusal`, `ExportFailureCode`, `ExportProblem` |
| | `export-settings.ts` | The settings, the output size for the project's proportions, the number of frames (Q5.85 to Q5.87, Q5.116) | `EXPORT_SETTINGS_1080P`; `ExportSettings` |
| | `preparation.ts` | Probes every asset, then prepares every sound the plan hears, through `session.media` (Q5.88, Q5.95, Q5.96) | none |
| | `progress.ts` | Progress at most about every 100 ms, and the time left (Q5.108, Q5.109) | none |
| | `export-protocol.ts` | The messages between page and worker | `ExportWorker` (the page's handle on the worker) |
| | `encode-movie.ts` | The worker's loop, over three interfaces: renderer, sound, writer; so Node runs it with fakes (Q5.81) | none |
| | `export-worker.ts` | Joins `engine`, `audio`, and `media` in the worker and answers the messages (Q5.82) | `startExportWorker`; `ExportWorkerOptions` |
| `packages/app-state/src/store/` | `state.ts` (existing) | `DiagnosticKind` gains `'export'` (Q5.89) | a change to stage 5.1's accepted *B1* |
| `apps/playground/src/` | `export.worker.ts` | A few lines: `startExportWorker` with the browser's adapters | — |
| | `export-controller.ts` | Makes the controller over the session, pauses playback at the start, disposes in order (Q5.104, Q5.106) | — |
| | `export-hook.ts`, `export-projects.ts`, `export-faults.worker.ts` | The test hook `moviemakerPlayground.export`, the projects it opens (a file of their own so that Node can check them, *D*), and the worker with a faulty source (Q5.120) | — |
| | `media-fixtures/read-movie.ts` | Reads an exported file back with Mediabunny, for the hook's `read`; in this folder because no other playground file may import Mediabunny (*E*, LR6) | — |
| | `media-fixtures/export-media.ts` | Makes the pictures of the 'long' test movie in the browser: a 1080p video and 24 large photos *(2026-12-24, review B4)* | — |
| | `app.tsx` (existing) | *Export movie*, *Cancel export*, and the link *Save exported file* for the hand checks (Q5.121): test surfaces, not UI vocabulary names | — |
| `apps/playground/tests/` | `media/export.spec.ts` | Exports in Chrome, in `pnpm test:golden` (Q5.118, Q5.119) | — |
| | `export-memory/export-memory.spec.ts`, with `playwright.export-memory.config.ts` | The 10-minute memory run, `pnpm measure:export`, outside the gate (Q5.117) | — |

The two buttons are this part's proposal: Q5.121 asks only for the link, and a hand check needs a
way to start an export, as *Play movie* was for stage 5.2. They are accepted or refused with the
plan. The entry points (`index.ts`) of `engine`, `media`, and `app-state` and their
`index.test.ts` change too, as do `app-session.ts` and `main.tsx` in the playground where the wiring
needs them; *F* lists every file.

**A3. One export, from start to end.**

```mermaid
flowchart LR
    subgraph page [Page]
        EC[Export controller]
        JOBS[session.media]
        FW[ExportWriter]
        KA[KeepAwake]
    end
    subgraph jobworker [Job worker]
        PREP[probe and prepared-audio jobs]
    end
    subgraph worker [Export worker, one per export]
        LOOP[encode loop]
        FR[Frame renderer: renderFrame]
        SRC[Media frame source]
        MIX[Mix feed and mixer]
        MW[Movie writer: encoders and muxer]
    end
    EC -->|1 check, 4 prepare| JOBS --> PREP
    EC -->|2 open| FW
    EC -->|3 hold| KA
    EC -->|5 plan and settings| LOOP
    LOOP -->|10 s of sound| MIX -->|samples| MW
    LOOP -->|then its frames| FR -->|VideoFrame| MW
    SRC --> FR
    MW -->|6 block of bytes| EC
    EC -->|written, then next| FW
```

1. **Check.** The simple refusals, at once (Q5.94). Then the plan is compiled **once**, in mode
   `'export'`; the encoders are asked for exactly these settings, through the existing
   `probeMediaCapabilities` with checks of its own; and every asset not yet probed is probed. Problems
   are answered as `problems` unless the user accepted them (Q5.95). Nothing is open yet.
2. **Open the file** through `ExportSink` (a dismissed dialog is a cancel), 3. **take the lock**,
   and 4. **prepare the sound**, in that order (Q5.100). Each prepared sound is kept open until the end, so that the
   cache deletes none of them (Q5.125).
5. **Encode**, in steps of 10 s: fill and mix the step's sound, encode it, then draw and encode the
   step's frames. Each hand-over is awaited, so a slow encoder or disk slows the loop and nothing
   piles up (Q5.79, Q5.81).
6. **Write.** One block of about 1 MiB at a time, transferred to the page, written, and answered
   before the next (Q5.80).
7. **End.** Always the same steps: end the worker, `close()` or `abort()` (which itself waits for a write in flight),
   release the lock and the prepared sounds, report (Q5.102). `start()`'s promise and the state give the same
   ending: `done`, `cancelled`, or `failed`.

**A4. The threads.**

| Thread | Runs | Holds during an export |
|---|---|---|
| Page | the controller, `ExportSink` and its writer, `KeepAwake`, the watchdog | at most one block of the file; the prepared sounds, open but not read |
| Export worker (new) | renderer, video decoding (up to 2 decoders), feed and mixer, both encoders, muxer | the frame being encoded and the encoder's short queue; 10 s of mixed sound (3.84 MB) and its encoded packets; the frame caches of the decoders; the MP4 index, which grows slowly with the movie |
| Job worker (exists) | probes and audio preparation, before the encoding | as today |
| Preview's engine worker and feeding worker (exist) | untouched; the preview keeps its own graphics context and decoders | as today, so up to five video decoders in all (Q5.84) |

**A5. What exists and is reused, unchanged.** `renderFrame` with its presets and programs;
`createMediaFrameSource`; `createMixFeed`, `createAudioMixer`, and `createPreparedAudioSource`;
`createCompiler`, whose mode `'export'` exists and has no user yet, `isKnownPreset`, and
`frameTime`; `session.media` with its `probe` and `prepared-audio` jobs; `ExportSink` and `KeepAwake`,
which the playground creates and nothing uses; their fakes in `@moviemaker/platform/testing`; the
staged-file sweep at start-up; and the playground's `resolveAsset`. Mediabunny is in `media` already,
input half only. **No export-only way of drawing or mixing is added**, which is the stage's third
criterion. No dependency, adapter, permission, project file, or preset change (Q5.90), and no ADR
(Q5.92).

**A6. The main risks,** in the order the sessions should meet them (*F*).

1. **A `VideoFrame` made from a WebGL2 `OffscreenCanvas` is unproven here.** The prototypes and the
   fixture generator used 2D canvases. The canvas does not keep its picture after the task, so the
   frame has to be made directly after `renderFrame` has presented it, with nothing awaited between.
   The first `engine` session checks this in Chrome before it writes anything else, headless
   (software) and headed (GPU), comparing pixels with the preview's. If it fails, the session **stops
   and asks**. The known way round reads the pixels back, about 8.3 MB per 1080p frame (Q5.76 (c));
   it is not chosen in advance.
2. **Colours after encoding.** Whether the encoder's conversion keeps the preview's colours is not
   known. The first real export compares a few decoded frames, loosely (Q5.118).
3. **Endings.** Cancel, failures, a dead or stuck worker, `dispose()`, and listeners that call
   commands can meet in any order. Stage 5.2 needed three review rounds for this kind of defect, so
   the notification model (Q5.110) and the single ending (Q5.102) are written as rules before any
   code, and tested with a random walk and with faults in Chrome.
4. **Memory.** Flat only if sound and picture alternate and every hand-over is awaited. A mistake
   here passes every short test, hence the 10-minute run (Q5.117).
5. **The encoders cannot run in Node.** Node tests cover the loop and the controller with fakes;
   what `movie-writer.ts` really produces is seen only in Chrome, and with AAC only on Windows, since
   CI's Linux Chrome has no AAC encoder (Q5.119).
6. **Speed is unknown.** No export has been timed on any machine, nor 1080p in software. The first
   browser session measures it and stops above the limit of Q5.118.
7. **`app-state`'s root in a worker.** It runs only on the page today; the size of the worker's
   bundle is measured in the session that first builds it (Q5.82).

**A7. The answers the shape depends on.** Another answer to these moves files, threads, or accepted
interfaces. The rest of Q5.76 to Q5.128 change rules and tests inside the shape above.

| Question | Another answer would |
|---|---|
| Q5.76, renderer | (b): no `frame-renderer.ts`; the engine worker's accepted messages grow, and each frame crosses a thread. (d): four internal parts of `engine` become public |
| Q5.77, thread | (b): no second graphics context, but preview is impossible during an export and stage 5.2's interface changes. (c): two workers to start, watch, and end. Q5.92 is asked again under (b) |
| Q5.78, package of the muxer | (b): `movie-writer.ts` moves to `app-state`, with manifest, lockfile, and lint edits. (d): a new package, and Q5.92 is asked again |
| Q5.79, encoders | (b): two encoders of our own in `media`, testable in Node, with the AAC start delay ours to correct |
| Q5.80, bytes | (b): a bounded queue on the page, to be emptied on cancel |
| Q5.82, the loop's home | (b): `encode-movie.ts` moves to each app. (c): a new entry point and lint edits |
| Q5.83, seams | (b): the controller joins the session, and stage 5.1's accepted *B3* changes |
| Q5.88, pending jobs | (b): the worker can ask the page for a sound in the middle of an encode: a message back and a second state to cancel from |
| Q5.95, problems | (b) or (c): no `problems` answer and no consent; Q5.96 to Q5.98 lose their exception |
| Q5.99, lost context | (b): the renderer needs a way to wait and rebuild, and the loop a way to repeat a frame |
| Q5.110, notifications | (b) or (c): the controller's core is built differently; this must be answered before its first session |
| Q5.117, memory run | (b): no configuration file, script, or lint row; a hand measurement instead |
| Q5.120, faults | (b): test switches in the product. (c): no `export-faults.worker.ts` |
| Q5.125, much prepared sound | (b) to (d): `ExportControllerOptions` has no `soundSource`, and PS7 goes |

**A8. What the user was asked.** *Answered 2026-12-24: yes to the first three. The two lines for the specification are
decided in substance (Q5.87 (a), Q5.101 (a)); their wording is drafted in P4 and approved then.*

- answer Q5.76 to Q5.128, and accept *B* with its one change to stage 5.1's *B1* (Q5.89);
- approve the configuration changes of Q5.117 (a) and Q5.122 (a), the only ones of the stage: the new
  Playwright configuration, the script line in two `package.json`, the rows in `eslint.config.js`,
  `tools/lint/package-boundary.test.ts`, and one line in `apps/playground/tsconfig.node.json`;
- accept the reworded cancel criterion (Q5.103; *H*);
- approve two lines for the specification, drafted by the Planner: the export's size for other
  proportions (Q5.87) and its file name (Q5.101).

### B. Public interface (accepted 2026-12-24)

Accepted by the user as written, with Q5.76 to Q5.128 answered as recommended. The note under a
section says what another answer would have changed. Every existing name used
here was read in the code at `fbb4f7a`. "Root" is a package's `src/index.ts`. **New** marks a name
added to a root; **internal** marks one that no root exports.

**B1. `engine`: one frame at a time as a `VideoFrame`.** *(Q5.76 (a), Q5.98 (a), Q5.99 (a).)*
File `packages/engine/src/render/frame-renderer.ts`.

```ts
// ===== @moviemaker/engine root: new =====
import type { EditPlan, Micros } from '@moviemaker/core';
import type { EngineDiagnostic } from '../protocol/index'; // in the root already, unchanged
import type { FrameSource } from '../source/index';        // in the root already, unchanged

export interface FrameRendererOptions {
  /** The picture's size in pixels: positive safe integers, else `RangeError`. */
  readonly width: number;
  readonly height: number;
  /** Where decoded pictures come from, as for `startEngineWorker`; the caller ends it. */
  readonly frameSource: FrameSource;
}

/** What a frame was drawn without. */
export type FrameProblem = Extract<
  EngineDiagnostic,
  { code: 'source-unavailable' | 'preset-unavailable' | 'preset-program-failed' }
>;

export type RenderedFrame =
  | {
      readonly status: 'drawn';
      /** The caller owns and closes it; `timestamp` is `t`, `duration` as asked, in microseconds. */
      readonly frame: VideoFrame;
      /** Empty when all was drawn. Each problem is listed once per plan, by the first frame that met it. */
      readonly problems: readonly FrameProblem[];
    }
  | { readonly status: 'context-lost' }
  /** `renderFrame` or the making of the `VideoFrame` threw; `detail` is for logs. */
  | { readonly status: 'failed'; readonly detail: string };

export interface FrameRenderer {
  /** Kept as received, uncopied; the problems may be listed again. */
  setPlan(plan: EditPlan): void;
  /** Draws the plan at `t` with the preview's `renderFrame`. One call at a time. Rejects only for
   *  misuse: no plan, a call before the last one settled, a call after `dispose`, or a `t` or
   *  `duration` that is not a safe integer (`t` ≥ 0, `duration` > 0). */
  render(t: Micros, duration: Micros): Promise<RenderedFrame>;
  /** Gives the graphics context up at once; a render under way still settles, and a frame it made
   *  is closed. Idempotent. */
  dispose(): void;
}

export type FrameRendererResult =
  | { readonly ok: true; readonly renderer: FrameRenderer }
  | {
      readonly ok: false;
      readonly diagnostic: Extract<EngineDiagnostic, { code: 'webgl2-unavailable' | 'invalid-size' }>;
    };

/** Makes its own `OffscreenCanvas` and WebGL2 context, in whichever worker calls it. */
export function createFrameRenderer(options: FrameRendererOptions): FrameRendererResult;
```

*Semantics.*

- `renderFrame`, `createRenderTarget`, `createSourceTextures`, and the WebGL2 backend are used as they
  are and stay internal. `HostMessage`, `WorkerMessage`, `EngineDiagnostic`, and `startEngineWorker` do
  not change.
- The `VideoFrame` is made directly after `renderFrame` resolves, with nothing awaited between, because
  the canvas keeps no picture after the task (*A6*, risk 1).
- *Once per plan* is the renderer's own bookkeeping, so a frame that repeats an earlier problem lists
  nothing. That is enough here: an unaccepted problem ends the export at its first frame, and an accepted one
  is reported once (B7). *(Corrected from C, FR4: it said `createSourceTextures` does this. The renderer tells
  that part of the engine to drop the photos of past segments, which also clears its memory of what was
  reported. Without that, every photo of the movie would stay on the graphics card until the end.)*
- A `missing` layer, one whose asset has no location, is background by the plan and is **not** a problem;
  the compiler's `missing-asset` has told it already (B5).
- After `context-lost` the renderer is not used again (Q5.99 (a)); it has no wait and no restoration.

*Root of `engine`, additions:* the value `createFrameRenderer`; the types `FrameRenderer`,
`FrameRendererOptions`, `FrameRendererResult`, `FrameProblem`, `RenderedFrame`. Two of these names,
`FrameRendererResult` and `FrameProblem`, are not in *A2*'s table. `engine`'s `index.test.ts` has no
exact list of exports today, so nothing there breaks; it gains a check of the new value and types.
*Internal:* `createFrameRendererWith(options, internals)`, where `internals` replaces the canvas, the
backend, and the making of the `VideoFrame`, so Node tests run over the fake graphics backend.
*Imports:* `@moviemaker/core` only, declared and on `engine`'s lint list.

*If Q5.76 (b)*, none of this exists and `HostMessage` and `WorkerMessage` each gain one message. *If
Q5.99 (b)*, `FrameRenderer` gains `restored(limitMs)` and `context-lost` stops being final.

**B2. `media`: the movie writer.** *(Q5.78 (a), Q5.79 (a), Q5.80 (a) and (i), Q5.86 (a),
Q5.115 (a).)* File `packages/media/src/movie-writer.ts`, the second file of `media` that imports
Mediabunny.

```ts
// ===== @moviemaker/media root: new =====
import type { FrameRate } from '@moviemaker/core';

export interface MovieWriterSettings {
  readonly container: 'mp4';
  readonly video: {
    readonly codec: 'h264';
    /** The WebCodecs string, such as `avc1.640028`. */
    readonly codecString: string;
    /** Even positive safe integers: the size of every frame added. */
    readonly width: number;
    readonly height: number;
    readonly frameRate: FrameRate;
    /** Bits per second. */
    readonly bitrate: number;
  };
  /** Left out: the file gets no sound track. 48 kHz stereo, as prepared audio is. */
  readonly audio?: {
    readonly codec: 'aac';
    readonly codecString: string;
    readonly bitrate: number;
  };
}

/** Takes one block of the file. Called one at a time: the next call waits for this promise. `data`
 *  covers its whole buffer and is the callee's, which may transfer it. A later block may overwrite
 *  an earlier one. A rejection ends the movie as `write-failed`. */
export type MovieBlockSink = (position: number, data: Uint8Array<ArrayBuffer>) => Promise<void>;

export type MovieWriterFailureCode =
  | 'unsupported'    // the browser has no encoder for these settings
  | 'encode-failed'  // an encoder or the muxer failed
  | 'write-failed'   // the block sink rejected
  | 'cancelled';     // `cancel` was called

export interface MovieWriterFailure {
  readonly code: MovieWriterFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export type MovieWriterResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MovieWriterFailure };

export interface MovieWriter {
  /** Takes the frame and closes it on every path. Resolves when the library has taken it: the encoder's
   *  queue has room. While the block sink does not answer, it soon takes no more: awaiting it is the
   *  backpressure. */
  addFrame(frame: VideoFrame): Promise<MovieWriterResult<undefined>>;
  /** Interleaved stereo samples from output frame `start` (48 kHz); the array is the caller's again
   *  once it resolves. Each call continues where the last one ended, the first at 0. */
  addAudio(start: number, samples: Float32Array): Promise<MovieWriterResult<undefined>>;
  /** Empties the encoders and writes the index; resolves after the last block is written. */
  finish(): Promise<MovieWriterResult<{ readonly bytes: number }>>;
  /** Drops everything and frees the encoders; the block sink is not called after it. Idempotent;
   *  never rejects. */
  cancel(): Promise<void>;
}

/** Opens nothing until the first frame or sound. Throws `RangeError` for impossible settings. */
export function createMovieWriter(settings: MovieWriterSettings, write: MovieBlockSink): MovieWriter;
```

*Semantics.*

- Expected failures are results, as everywhere in `media`. After the first failure every later call
  answers that same failure. A rejection is misuse only: two calls at once, sound out of order or not a
  whole number of stereo frames, sound without `settings.audio`, or a call after `finish`.
- *(2026-12-24, review A4.)* Two comments promised more than the library's `add` gives, and only the comments are
  corrected. `addFrame` said that the blocks before it are written; the library hands a block over and waits for it only
  at a later one, so a few more frames are taken first (measured in Chrome 159 with a sink that never answers: 56 frames
  of 720p, then none). And `sound` in *B7* said "encoded": the encoder has accepted the step's sound, not yet encoded it.
- **The caller alternates.** Mediabunny holds a track's packets until the other track has data for the
  same time, so the export loop gives 10 s of sound, then those 10 s of frames (Q5.81 (a)). The writer
  cannot enforce it.
- **Blocks** are at most 1 MiB, an internal constant. *Checked in Mediabunny 1.66.5 as installed*
  (`target.js`): two blocks can be parts of one buffer, so the writer copies a part before it hands it
  over; otherwise the first transfer would empty the second. Rule for *C*, test for *D*.
- The rest of Q5.86 is inside the file, not in the settings: a key frame every 2 s, variable bitrate, no
  hardware preference, latency mode `quality`, and the index at the end.
- The settings are pixels, not a box: `media` cannot import `app-state`, which works the size out (B3).

*The encoder check adds nothing here.* `probeMediaCapabilities({ checks })` exists and answers for any
`CodecCheck`. The controller builds its two checks from the settings (B5).

*Root of `media`, additions:* the value `createMovieWriter`; the types `MovieWriter`,
`MovieWriterSettings`, `MovieBlockSink`, `MovieWriterResult`, `MovieWriterFailure`,
`MovieWriterFailureCode` (the last four beyond *A2*'s table). `media`'s `index.test.ts` asserts the exact
list of values, 12 today; it becomes 13, with `createMovieWriter` between `createMediaJobClient` and
`createPreparedAudioSource`. *Internal:* the block-size and key-frame constants, and a seam
`createMovieWriterWith(settings, write, internals)` that replaces Mediabunny's output in Node tests, where
WebCodecs does not exist. *Imports:* `mediabunny` and `@moviemaker/core`, both declared and on `media`'s
lint list.

*If Q5.79 (b)*, the surface stays and the encoders behind it become ours. *If Q5.78 (b)*, the same
declarations move to `app-state`'s `export/` folder as internal ones, and `mediabunny` is asked for there.
*If Q5.115 (b)*, `audio` is required.

**B3. `app-state`: the settings.** *(Q5.85 (a), Q5.86 (a), Q5.87 (a), Q5.116 (a).)* All of B3 to B7 is
in `packages/app-state/src/export/`, the public names re-exported by the package's one entry point.

```ts
// ===== @moviemaker/app-state root: new ===== (export-settings.ts)
import type { FrameRate } from '@moviemaker/core';

/** What `start` takes and stage 5.4's presets carry. Plain data. */
export interface ExportSettings {
  readonly container: 'mp4';
  /** The size limit, given landscape: even positive safe integers, width ≥ height. Turned for a project
   *  taller than wide; the movie gets the largest even size of the project's proportions inside it. */
  readonly box: { readonly width: number; readonly height: number };
  readonly frameRate: FrameRate;
  readonly video: { readonly codec: 'h264'; readonly codecString: string; readonly bitrate: number };
  /** Used only when the plan has sound (Q5.115 (a)); 48 kHz stereo. */
  readonly audio: { readonly codec: 'aac'; readonly codecString: string; readonly bitrate: number };
}

export const EXPORT_SETTINGS_1080P: ExportSettings = {
  container: 'mp4',
  box: { width: 1920, height: 1080 },
  frameRate: { num: 30, den: 1 },
  video: { codec: 'h264', codecString: 'avc1.640028', bitrate: 8_000_000 },
  audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 192_000 },
};
```

The constant's numbers are those of `media`'s checks `encode-h264-1080p` and `encode-aac`; a test compares
them, so the two cannot drift apart. *Internal:* `exportSize(aspect, box)` and
`exportFrameCount(duration, rate)`.

**B4. `app-state`: what the app passes.** *(Q5.83 (a), Q5.77 (a), Q5.88 (a), Q5.125 (a).)*

```ts
// ===== @moviemaker/app-state root: new ===== (controller.ts, export-protocol.ts)
import type { PreparedAudioSource } from '@moviemaker/audio';
import type { Asset, CompileMode, ResolvedMedia } from '@moviemaker/core';
import type { ExportSink, KeepAwake } from '@moviemaker/platform';
import type { AppSession, SessionTimers } from '../session/session'; // in the root already

/** The part of the session the controller uses. */
export type ExportSession<P> = Pick<AppSession<P>, 'store' | 'media'>;

/** The page's handle on the export worker; a `Worker` fits. */
export interface ExportWorker {
  postMessage(message: unknown, options?: StructuredSerializeOptions): void;
  addEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: { data?: unknown }) => void,
  ): void;
  terminate(): void;
}

export interface ExportControllerOptions<P> {
  readonly session: ExportSession<P>;
  /** The playback controller's resolver, asked here in mode `'export'`. */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  readonly exportSink: ExportSink;
  readonly keepAwake: KeepAwake;
  /** The app's reader of prepared sounds, such as `media`'s. The controller opens each sound it had
   *  prepared and closes it when the export has ended, so that the cache deletes none; it reads nothing. */
  readonly soundSource: PreparedAudioSource;
  /** Called once per export, when its encoding starts; the worker file is the app's (B7). */
  readonly startExportWorker: () => ExportWorker;
  /** For the time left, the progress throttle, and the watchdog. Required, as the playback
   *  controller's scheduler is: the controller reads no global. */
  readonly timers: SessionTimers;
}
```

`SessionTimers.now()` is the wall clock. That suits the watchdog, which must notice that the computer slept
(Q5.112); a clock set back hides the time left for 3 s and holds the progress back by at most 100 ms (*C*, PT2, PT4). The engine's `isKnownPreset` is wired inside, as in
the playback controller, and the encoder check calls `probeMediaCapabilities` directly, so neither is a
port. The export worker has a sound source of its own (B7), since a reader cannot cross a message; both may have the
same sound open.

*If Q5.125 (b), (c), or (d)*, `soundSource` goes.

**B5. `app-state`: state, answers, and failures.** *(Q5.93 to Q5.98, Q5.101, Q5.103, Q5.106, Q5.108,
Q5.109, Q5.111 to Q5.113, (a) each.)*

```ts
// ===== @moviemaker/app-state root: new ===== (controller.ts)
import type { AssetId, Diagnostic as PlanDiagnostic, Fingerprint, Micros } from '@moviemaker/core';
import type { ExportedFile, PlatformFailure } from '@moviemaker/platform';

/** Which export this is; the same object through all its states. */
export interface ExportRun {
  /** From 1, per controller; a refused `start` takes none, except one refused for `problems`. */
  readonly number: number;
  /** The project it was started from, which may no longer be the open one (Q5.106 (a)). */
  readonly project: { readonly opened: number; readonly name: string };
}

export type ExportState =
  | { readonly status: 'idle' }
  /** The encoders are asked and unknown assets are probed. */
  | { readonly status: 'checking'; readonly run: ExportRun }
  /** The sink is asked for a file; a dialog may be showing. */
  | { readonly status: 'opening'; readonly run: ExportRun }
  | {
      readonly status: 'preparing';
      readonly run: ExportRun;
      /** `fraction` is the current sound's own, 0 to 1. */
      readonly sounds: { readonly done: number; readonly total: number; readonly fraction: number };
      readonly awake: boolean;
    }
  | {
      readonly status: 'encoding';
      readonly run: ExportRun;
      /** `done`: frames the encoder has accepted. */
      readonly frames: { readonly done: number; readonly total: number };
      /** Undefined for the first 3 s and whenever it cannot be told. */
      readonly timeLeft: Micros | undefined;
      /** A keep-awake lock was granted; a hidden page may have lost it for a while. */
      readonly awake: boolean;
    }
  | { readonly status: 'finishing'; readonly run: ExportRun; readonly awake: boolean }
  /** Cleaning up after `cancel` or `dispose`. */
  | { readonly status: 'cancelling'; readonly run: ExportRun }
  | (ExportEnding & { readonly run: ExportRun });

export type ExportEnding =
  | { readonly status: 'done'; readonly file: ExportedFile }
  | { readonly status: 'cancelled' }
  | { readonly status: 'failed'; readonly failure: ExportFailure };

export type ExportFailureCode =
  | 'unsupported'          // no encoder for the settings; normally found before the file is opened
  | 'no-space'             // the disk is full
  | 'file-failed'          // any other failure of the sink or its writer
  | 'sound-not-prepared'   // a prepared-audio job failed, or its sound could not be opened (Q5.96)
  | 'sound-missing'        // the mix lacked a sound that had been prepared (Q5.97)
  | 'picture-missing'      // a photo or a video frame could not be drawn (Q5.98)
  | 'preset-failed'        // a preset could not be drawn (Q5.98)
  | 'renderer-unavailable' // no WebGL2, or the size is beyond the graphics card's
  | 'render-failed'
  | 'context-lost'         // Q5.99
  | 'encode-failed'
  | 'worker-failed'        // it did not start, died, or sent what is not of the protocol
  | 'stalled';             // the watchdog (Q5.112)

export interface ExportFailure {
  readonly code: ExportFailureCode;
  /** For logs, never UI text. */
  readonly message: string;
  /** `unsupported`: which encoder. */
  readonly track?: 'video' | 'audio';
  /** `picture-missing`. */
  readonly assetId?: AssetId;
  /** `sound-not-prepared` and `sound-missing`: every sound known to have failed. */
  readonly fingerprints?: readonly Fingerprint[];
  /** `preset-failed`. */
  readonly presetId?: string;
  /** `no-space` and `file-failed`. */
  readonly platform?: PlatformFailure;
}

export type ExportRefusal =
  | 'busy'            // an export runs, its cleaning up included
  | 'no-document'
  | 'empty'           // duration 0
  | 'movie-too-long'  // the plan says so
  | 'gesture-active'  // an edit gesture is not finished
  | 'disposed'
  | 'problems';       // see `ExportProblem`; start again with `acceptProblems`

/** What the movie would lack. Codes and values only. */
export type ExportProblem =
  | Extract<PlanDiagnostic, { code: 'missing-asset' | 'unknown-preset' | 'beyond-source' }>
  | {
      readonly code: 'unreadable-asset';
      readonly severity: 'warning';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      /** `failed`: the probe failed, as for a deleted file; `changed`: another file is there now. */
      readonly reason: 'failed' | 'changed';
      readonly message: string;
    };

/** What `start` resolves with; it never rejects. */
export type ExportOutcome =
  | { readonly status: 'refused'; readonly reason: Exclude<ExportRefusal, 'problems'> }
  | {
      readonly status: 'refused';
      readonly reason: 'problems';
      readonly problems: readonly ExportProblem[];
    }
  | ExportEnding;

/** What `cancel` resolves with: how the export ended. `done`: the cancel came too late. */
export type ExportCancelAnswer = ExportEnding | { readonly status: 'not-running' };

export interface ExportStartOptions {
  /** Suggested to the sink. Default: the project file's name without its extension, or "Movie". */
  readonly name?: string;
  /** Export although problems are listed, and with a sound that cannot be prepared (Q5.96). */
  readonly acceptProblems?: boolean;
}
```

*Semantics, and three readings, accepted with this part.*

- One `ExportState` object is replaced at each change and never mutated, so a UI can use
  `useSyncExternalStore`. An ending stays until the next `start` that is not refused at once.
- **Reading 1.** A simple refusal changes no state (Q5.94 (a)). `problems` is found after `checking` has
  shown, so the state then returns to `idle`; the earlier ending is gone.
- **Reading 2.** Q5.111 lists `cancelled`, `done`, and "nothing was running" for `cancel()`. An export can
  also be failing already when Cancel is pressed; `cancel()` then answers `failed`, the true ending. The
  first ending decided wins, but for one case: a `close()` that still answers ok makes it `done`, because the
  whole file is there (Q5.103 (a); *C*, EF7).
- **Reading 3.** While a **failed** export is cleaned up, the state keeps the status it had, and `start`
  answers `busy`; `cancelling` is for a cancel only (Q5.108 (a)).
- `movie-too-long` and the notices of the plan are never in `problems`: the first is a refusal, the second
  need no answer (Q5.95).
- The plan is compiled once. Accepting `unreadable-asset` does not compile it again; the worker is told
  which assets and sounds may be missing (B7).
- An `unknown` answer of the encoder check is asked once more, and then the export goes on (*C*, CH3): the
  writer's own `unsupported` (B2) maps to the same failure code, without `track`.

**B6. `app-state`: the controller and its listener contract.** *(Q5.83 (a), Q5.102 (a), Q5.110 (a),
Q5.111 (a).)*

```ts
// ===== @moviemaker/app-state root: new ===== (controller.ts)
export interface ExportController {
  getState(): ExportState;
  /** Called from a microtask after a change, never inside a command. Answers the unsubscribe. */
  subscribe(listener: (state: ExportState, previous: ExportState) => void): () => void;
  /** Starts one export of the current revision. Settles once, with its ending; never rejects. Throws
   *  at once: `RangeError` for impossible settings, or what compiling the project threw. `checking` shows
   *  in `getState()` when it returns. */
  start(settings: ExportSettings, options?: ExportStartOptions): Promise<ExportOutcome>;
  /** Settles when all is cleaned up. A second call gets the same promise. */
  cancel(): Promise<ExportCancelAnswer>;
  /** Cancels, waits for the cleaning up, and ends the controller. Idempotent. Call it before the
   *  session's `close`. */
  dispose(): Promise<void>;
}

export function createExportController<P>(options: ExportControllerOptions<P>): ExportController;
```

**The listener contract**, part of the interface:

1. A listener is called from a microtask, outside every command and every step of the controller's work. It
   may call **any** method of this controller, `dispose` included.
2. All listeners of one round get the same `state` and `previous`. Changes made in one go may be told as one,
   so a listener must not count statuses. `getState()` may already be ahead of `state`; read it before
   acting.
3. A listener that throws stops nobody: its error is raised in the next task.
4. Diagnostics reach `session.store` from that same microtask, so rule 1 also holds for a listener of the
   **store** that calls this controller.
5. After `dispose()` has settled no listener is called.
   The promises of `start`, `cancel`, and `dispose` settle after the listeners were told the ending, and a new
   `start` is accepted from the moment `getState()` shows it (*C*, NM5, NM13).
6. The playback controller's contract (Q5.75) is unchanged. A listener of the **export** controller may call
   playback commands.

A caller that needs every ending uses `start`'s promise, not `subscribe`. *Internal:*
`createExportControllerWith(options, internals)`, where `internals` may replace the encoder check and shorten
the constants (watchdog 60 s, abort 10 s, progress 100 ms, time left 3 s and 10 s, the worker's time to stop);
none of these constants is exported.

*Diagnostics.* *(Q5.89 (a), Q5.108 (a), Q5.112 (a), Q5.113 (a).)* One **change to an accepted type**, stage
5.1's *B1*, accepted by the user with this part:

```ts
export type DiagnosticKind =
  | 'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback'
  | 'export'; // new
```

`app-state`'s `index.test.ts` asserts this union exactly and changes with it. `Diagnostic` itself does not
change. Reported through the existing `store.reportDiagnostic`:

| Key | Code | When |
|---|---|---|
| `export:failed` | the `ExportFailureCode` | an export failed; the next failure replaces it |
| `export:gap:<assetId, presetId, clipId, or fingerprint>` | `missing-asset`, `picture-missing`, `sound-missing`, `sound-not-prepared`, `unknown-preset`, `beyond-source`, or `unreadable-asset` | each gap the user accepted, once per export; `unreadable-asset` for a file that was replaced (*C*, DX3) |
| `export:not-awake` | the `PlatformFailureCode` | the keep-awake lock was refused |
| `export:file-left` | `file-left` | `abort()` did not answer in time, or a `close()` that was still open at a cancel or a stall did not *(2026-12-24, review A2)*. The next start-up sweep removes a partial file; if a silent `close()` succeeds later, the whole file stays (*C*, EF9) |

*If Q5.110 (b) or (c)*, rules 1 to 5 are replaced and `subscribe`'s comment changes. *If Q5.111 (b)*, `start`
resolves with `{ status: 'accepted', run }` or a refusal. *If Q5.95 (b) or (c)*, `problems`, `ExportProblem`, and
`acceptProblems` go.

**B7. `app-state`: the export worker and its messages.** *(Q5.77 (a), Q5.80 (a), Q5.81 (a), Q5.82 (a),
Q5.84 (a), Q5.97 (a), Q5.98 (a), Q5.120 (a).)*

```ts
// ===== @moviemaker/app-state root: new ===== (export-worker.ts)
import type { PreparedAudioSource } from '@moviemaker/audio';
import type { FrameSource } from '@moviemaker/engine';
import type { AppPaths, MediaAccess } from '@moviemaker/platform';

/** The worker's side; a dedicated worker's `self` fits. */
export interface ExportWorkerPort {
  postMessage(message: unknown, options?: StructuredSerializeOptions): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}

export interface ExportWorkerOptions {
  /** The worker's own adapters; adapters never cross a message. */
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
  /** Default: `media`'s frame source over `access`, with no time limit of its own (Q5.126 (a)). */
  readonly frameSource?: FrameSource;
  /** Default: `media`'s prepared-audio reader over `access` and `appPaths`. */
  readonly soundSource?: PreparedAudioSource;
}

/** An app's worker file calls it once with its global scope, before anything is awaited. */
export function startExportWorker(port: ExportWorkerPort, options: ExportWorkerOptions): void;
```

The two optional sources go beyond the signature named in Q5.82 (a). They are how the playground's second
worker file gives a faulty source without a switch in the product (Q5.120 (a)), and they have the form of
`startEngineWorker`'s `frameSource` and `startMixFeeder`'s `source`. An app passes neither.

The default frame source is made with `tuning: { requestTimeoutMs: 2_147_483_647 }`, the longest time a timer can
have; a larger number, or `Infinity`, would fire at once. So the watchdog alone decides how long a picture may take
(*C*, WP11). `media`'s interface does not change; only the comment on `tuning`, which says that no app passes it, is
corrected.

**The messages**, all **internal** (`export-protocol.ts`). The app sees `ExportWorker` only. Everything is
plain data; only the bytes of a `block` are transferred.

```ts
// ===== internal: page to worker =====
export type ExportHostMessage =
  | ExportStartMessage
  /** The answer to `block` `id`. `ok: false`: the file refused it; the worker cleans up and stops. */
  | { readonly type: 'written'; readonly id: number; readonly ok: boolean }
  /** Clean up and stop, at any time; repeating it changes nothing. */
  | { readonly type: 'stop' };

/** The first message, sent once. */
export interface ExportStartMessage {
  readonly type: 'start';
  /** Compiled in mode `'export'`; the worker keeps this one object for the whole export. */
  readonly plan: EditPlan;
  readonly movie: MovieWriterSettings; // B2; without `audio` when the plan has no sound
  readonly frameCount: number;
  /** Output frames of sound at 48 kHz; 0 without a sound track. */
  readonly soundFrames: number;
  /** From the encoder check's `MediaCapabilities.maxDecoders`. */
  readonly maxDecoders: number;
  /** What the user accepted to be missing; anything else missing fails the export. */
  readonly accepted: {
    readonly assetIds: readonly AssetId[];
    readonly fingerprints: readonly Fingerprint[];
  };
}

// ===== internal: worker to page =====
export type ExportWorkerMessage =
  /** A step's sound is mixed, and the encoder has accepted it; `done` counts output frames of sound. */
  | { readonly type: 'sound'; readonly done: number }
  /** The encoder accepted a frame; `done` counts them. */
  | { readonly type: 'frame'; readonly done: number }
  /** The first time an accepted gap is met. */
  | { readonly type: 'gap'; readonly gap: ExportGap }
  /** Every frame is in; the encoders are being emptied and the index written. */
  | { readonly type: 'finishing' }
  /** One block of the file, at most 1 MiB. The next is sent only after its `written`. */
  | {
      readonly type: 'block';
      /** From 1, by 1. */
      readonly id: number;
      readonly position: number;
      readonly bytes: ArrayBuffer; // transferred
    }
  // The worker's last message is exactly one of these three; it has freed everything before it.
  /** Every block was answered `written` with `ok: true`. `bytes` is the file's size. */
  | { readonly type: 'finished'; readonly bytes: number }
  | { readonly type: 'failed'; readonly failure: ExportFailure }
  | { readonly type: 'stopped' };

export type ExportGap =
  | {
      readonly kind: 'picture';
      readonly assetId: AssetId;
      readonly reason: 'none' | 'error' | 'invalid-frame';
    }
  | {
      readonly kind: 'sound';
      readonly fingerprint: Fingerprint;
      readonly code: MixFeedIssueCode;
      readonly message: string;
    };
```

**How a write is answered.**

```mermaid
sequenceDiagram
    participant W as Export worker
    participant P as Controller (page)
    participant F as ExportWriter
    W->>P: block id, position, bytes (transferred)
    P->>F: write(position, bytes)
    alt written
        F-->>P: ok
        P-->>W: written, ok true
        W->>P: next block
    else refused, such as no-space
        F-->>P: failure
        Note over P: the export's failure is decided here, from the writer's answer
        P-->>W: written, ok false
        W-->>P: stopped
        P->>F: abort()
    end
```

Rules the messages fix; *C* gives the rest:

- **One block in flight.** The worker's block sink (B2) resolves on `written` with `ok: true` and rejects on
  `ok: false` or `stop`. The page therefore never calls `write` twice at once.
- **The failure of a write is the page's to name,** since it has the `PlatformFailure`. The worker does not
  send `failed` for it; it answers `stopped`.
- **Late messages.** There is one worker per export, so messages carry no export number: the page ignores
  every message of a worker it is no longer listening to. `finished` counts only if nothing has ended the
  export before it.
- **Signs of life** for the watchdog (Q5.112) are `sound`, `frame`, `finishing`, `block`, `finished`, and each
  write the writer completes.
- **No message is trusted blindly.** The page checks the type and fields it uses, as `media`'s job client
  does; anything else, an `error`, or a `messageerror` ends the export as `worker-failed`. A first message
  that is not a valid `start` is answered `failed`, `worker-failed`.
- There is no `ready` message: messages posted while a worker loads are kept for it.
- Which failure each of the worker's parts gives: `createFrameRenderer` not ok, `renderer-unavailable`;
  `source-unavailable` of an asset not accepted, `picture-missing`; a preset problem, `preset-failed`;
  `context-lost`; `failed`, `render-failed`; a feed issue not accepted or a missing count above 0,
  `sound-missing`; the writer's `unsupported` and `encode-failed` under the same names.

*Internal in `encode-movie.ts`:* `encodeMovie(parts, start, signal)`, over three interfaces so Node runs it with
fakes: the picture (`FrameRenderer`'s `render`), the sound (`fill` and `mix` in one call for a range), and the
file (`MovieWriter`). *Internal in `export-worker.ts` (added from D):* `startExportWorkerWith(port, options, internals)`,
where `internals` replaces the frame renderer and the movie writer, since Node has neither WebGL2 nor WebCodecs.

**The root of `app-state`, all additions.** `index.test.ts` asserts the exact list of **values**, 15 today; it
becomes 18:

- *Values:* `EXPORT_SETTINGS_1080P` (sorted after `DIAGNOSTIC_LIMIT`), `createExportController` (before
  `createPlaybackController`), `startExportWorker` (last, after `startAppSession`).
- *Types,* 17: `ExportCancelAnswer`, `ExportController`, `ExportControllerOptions`, `ExportEnding`,
  `ExportFailure`, `ExportFailureCode`, `ExportOutcome`, `ExportProblem`, `ExportRefusal`, `ExportRun`,
  `ExportSession`, `ExportSettings`, `ExportStartOptions`, `ExportState`, `ExportWorker`,
  `ExportWorkerOptions`, `ExportWorkerPort`; and, changed, `DiagnosticKind`. `Exported…` and `ExportSink`,
  `ExportWriter`, `ExportRequest` stay `platform`'s, and none is exported again.
- *Not exported,* and asserted so, as for playback: `createExportControllerWith`, `encodeMovie`,
  `exportSize`, `exportFrameCount`, and the messages.

*Imports of `packages/app-state/src/export/`:* `@moviemaker/core`, `@moviemaker/engine`,
`@moviemaker/engine/catalog`, `@moviemaker/audio`, `@moviemaker/media`, and `@moviemaker/platform`; in tests also
`@moviemaker/platform/testing`. All are declared in its `package.json` and on its lint list today.

*If Q5.80 (b)*, several `block`s may be unanswered and the page holds a bounded queue. *If Q5.82 (b)*,
`startExportWorker` and the messages move to each app, and the messages become public. *If Q5.88 (b)*, a
`need-sound` message and its answer are added. *If Q5.126 (b)*, the default frame source keeps its 10 s; *if (c)*, it
gets 60 s.

**B8. The playground: wiring and test hook.** *(Q5.104 (a), Q5.106 (a), Q5.117 (a) to Q5.121 (a), Q5.127 (a).)* Nothing
here is a package's interface. No package knows about tests.

*Wiring.* `export.worker.ts` is one call: `startExportWorker(self, { access: createBrowserMediaAccess(),
appPaths: createBrowserAppPaths() })`.

```ts
// ===== apps/playground/src/export-controller.ts =====
export interface PlaygroundExportParts {
  readonly exportSink: ExportSink;
  readonly keepAwake: KeepAwake;
  readonly soundSource: PreparedAudioSource;
  readonly startExportWorker: () => ExportWorker;
  readonly timers: SessionTimers;
}
export interface PlaygroundExportOptions<P> {
  readonly session: ExportSession<P>;
  readonly assetPlatform: AssetPlatform; // `resolveAssetUnder` makes the resolver, as for playback
  readonly parts: PlaygroundExportParts;
  /** `pause()` of whichever playback controller the page shows. */
  readonly pausePlayback: () => void;
  /** Ends the playback controller, then the session: `PlaygroundPlayback.close`. */
  readonly closePlayback: () => Promise<void>;
}
export interface PlaygroundExport {
  readonly controller: ExportController;
  /** The controller's `start`, then `pausePlayback` unless it was refused at once. */
  start(settings: ExportSettings, options?: ExportStartOptions): Promise<ExportOutcome>;
  /** Disposes the export controller, waits for it, then calls `closePlayback`. Idempotent. */
  close(): Promise<void>;
}
export function createPlaygroundExport<P>(options: PlaygroundExportOptions<P>): PlaygroundExport;

// ===== apps/playground/src/app-session.ts: new =====
/** One per page, made on the first call, whose argument counts. */
export function startBrowserExport(pausePlayback: () => void): Promise<PlaygroundExport>;
```

`startBrowserExport` stands beside `startBrowserPlayback`. Its argument comes from `app.tsx`, the only file that knows
which playback controller is shown (its own, or the one of `playback-hook.ts`, which already imports `app-session.ts`);
`closePlayback` is `app-session.ts`'s own, and so is `soundSource`: `createPreparedAudioSource({ access, appPaths })` over
the page's adapters, as `mix-preview-check.ts` makes it. **Teardown order,** in `PlaygroundExport.close()`: the export controller, then
`PlaygroundPlayback.close()`, which disposes the playback controller and closes the session. Nothing calls it while the
page closes; the hook's `endPage` calls it with the real parts (Q5.127 (a)). `app.tsx` gets *Export movie*, *Cancel
export*, and the link *Save exported file*, shown after `done`.

*The hook,* `moviemakerPlayground.export` (`export-hook.ts`). It is the complete list for the Chrome cases and
the memory run; *D* checks its cases against it before any session starts. Arguments and answers are plain data,
since they cross `page.evaluate`.

```ts
// ===== apps/playground/src/export-hook.ts =====
/** 'full': 3 s, a photo with Pan & Zoom, a crossfade, a video with its own sound, and music from 0.5 s on, so the
 *  first half second is silent; 'silent': 1 s, two photos with a crossfade, no sound at all; 'tall': 'silent' at
 *  9:16; 'long': 1080p video, 24 different photos of 4000 × 3000 with Pan & Zoom, transitions, and music, repeated for
 *  `minutes` (the memory run). `arm` makes the video and the photos in the page, once (`media-fixtures/export-media.ts`),
 *  stores them, and probes them for their fingerprints; the music is the stored fixture `audio-aac-stereo-20s`. */
export type ExportProjectName = 'full' | 'silent' | 'tall' | 'long';

export interface ExportArm {
  /** Stored fixture media by name: what `jobs.store.write` answered. 'long' needs its music only. */
  readonly locations?: Readonly<Record<string, string>>;
  /** 'long' only; default 10. */
  readonly minutes?: number;
  /** 'full' (2 or 3) and 'silent' only: another length, the last clip shorter or longer. */
  readonly seconds?: number;
  /** Something wrong with the first asset (or the transition) from the start. 'deleted': the project names a copy that
   *  this `arm` made at a place of its own and deleted again, so the shared file stays. 'changed': the project records
   *  another fingerprint of the same size, so the file itself still gives a picture. */
  readonly problem?: 'no-location' | 'deleted' | 'changed' | 'unknown-preset';
  /** The controller's clock and timers run this many times faster, so the 60 s watchdog can be met; default 1. */
  readonly timeScale?: number;
}
export interface ExportArmed {
  readonly duration: Micros;
  readonly aspect: { readonly w: number; readonly h: number };
  readonly assetIds: readonly string[];
  /** The sounds the plan hears. */
  readonly fingerprints: readonly string[];
}
/** 'small': `EXPORT_SETTINGS_1080P` with a box of 320 × 180; '1080p': the constant itself. */
export type ExportHookSettings = 'small' | '1080p' | ExportSettings;
export type ExportHookCommand = 'start' | 'cancel' | 'dispose';
export interface ExportMoment {
  readonly status: ExportState['status'];
  /** At least this many frames done, or sounds done. */
  readonly frames?: number;
  readonly sounds?: number;
}
/** A place in the picture, 0 to 1 from the top left. */
export interface PicturePoint { readonly x: number; readonly y: number }
export type Rgb = readonly [red: number, green: number, blue: number];

export interface ExportFileReport {
  readonly bytes: number;
  readonly mimeType: string;
  /** `media`'s own probe of the file. */
  readonly probe: MediaResult<ProbedAsset>;
  readonly video: {
    readonly codec: string;
    readonly width: number;
    readonly height: number;
    readonly packets: number;
    /** The time of each packet, in the order shown. */
    readonly times: readonly Micros[];
    readonly keyPackets: readonly Micros[];
    readonly first: Micros;
    readonly end: Micros;
  } | null;
  readonly audio: {
    readonly codec: string;
    readonly sampleRate: number;
    readonly channels: number;
    readonly packets: number;
    readonly first: Micros;
    readonly end: Micros;
  } | null;
  /** One row per time asked, one colour per point: the mean of a small square. */
  readonly colours: readonly (readonly Rgb[])[];
  /** The loudness (RMS, 0 to 1) of each range asked. */
  readonly levels: readonly number[];
}

export interface ExportHook {
  // --- set up and end ---
  /** Disposes the last controller, builds the project, opens it in the page's session, and makes a new
   *  controller over wrapped parts. Clears every fault and log. */
  arm(name: ExportProjectName, options?: ExportArm): Promise<ExportArmed>;
  /** Disposes the controller and lets go of every hold. */
  close(): Promise<void>;
  /** `close()` of the armed `PlaygroundExport` with the real parts: export controller, playback controller, session.
   *  Afterwards only `state`, `start`, `outcome`, `files`, `removeFiles`, `close`, and the logs are of use. */
  endPage(): Promise<void>;

  // --- commands ---
  /** Calls `start` without waiting; answers the number of the call, from 1 since `arm`. */
  start(settings?: ExportHookSettings, options?: ExportStartOptions): number;
  /** The outcome of call `start` (default: the last). */
  outcome(start?: number): Promise<ExportOutcome>;
  cancel(): Promise<ExportCancelAnswer>;
  dispose(): Promise<void>;
  /** Calls the command once from inside a listener, at the first notification at or after `moment`: a
   *  listener of the controller, or of the session's store. A `start` uses 'small'. */
  callFromListener(moment: ExportMoment, command: ExportHookCommand, of?: 'controller' | 'store'): void;
  /** What those calls answered, in order, each once settled. */
  listenerCalls(): Promise<readonly { readonly command: ExportHookCommand; readonly answer: unknown }[]>;
  /** One store command on the open project while the export runs. */
  edit(): void;
  /** Opens another project of stored media in the same session, unsaved changes discarded. */
  openOther(): Promise<void>;

  // --- what the controller says ---
  state(): ExportState;
  /** Every state told to a listener since `arm`, with `performance.now()`. */
  stateLog(): readonly { readonly state: ExportState; readonly at: number }[];
  /** Resolves at the first state told since `arm` that is at or after `moment`, past ones included. */
  reached(moment: ExportMoment): Promise<ExportState>;
  /** The session store's diagnostics. */
  diagnostics(): readonly Diagnostic[];
  /** The status of the playback controller that an export pauses. */
  playback(): PlaybackStatus;

  // --- what is on disk and in the file; these work before `arm`, so also after a reload ---
  /** Finished exports, and every name in the hidden folder: our staged files, and `other` for the rest, such as the
   *  `.crswap` file in which Chrome collects the bytes of an open one. */
  files(): Promise<{
    readonly finished: readonly { readonly name: string; readonly bytes: number }[];
    readonly staged: readonly { readonly name: string; readonly bytes: number }[];
    readonly other: readonly { readonly name: string; readonly bytes: number }[];
  }>;
  /** Deletes all that `files` lists. */
  removeFiles(): Promise<void>;
  /** Reads an exported file back with `probeAsset` and Mediabunny (`media-fixtures/read-movie.ts`). */
  read(
    location: string,
    want?: {
      readonly times?: readonly Micros[];
      readonly points?: readonly PicturePoint[];
      readonly ranges?: readonly { readonly from: Micros; readonly to: Micros }[];
    },
  ): Promise<ExportFileReport>;
  /** The same points of the preview's own picture, through the engine worker's `capture`. */
  previewColours(times: readonly Micros[], points: readonly PicturePoint[]): Promise<readonly (readonly Rgb[])[]>;
  /** What this browser answers for the encoders of `settings`: the skip rule on Linux (Q5.119). */
  encoders(settings?: ExportHookSettings): Promise<{ readonly h264: CodecSupport; readonly aac: CodecSupport }>;

  // --- logs of the wrapped parts, since `arm` ---
  /** Calls of the sink and its writer; `at` when called, `settled` null while unanswered. */
  fileLog(): readonly {
    readonly call: 'open' | 'write' | 'close' | 'abort';
    readonly position?: number;
    readonly bytes?: number;
    readonly at: number;
    readonly settled: number | null;
    /** 'ok', or the failure's code. */
    readonly answer: string | null;
  }[];
  lockLog(): readonly {
    readonly what: 'granted' | 'refused' | 'released';
    readonly status: ExportState['status'];
    readonly at: number;
  }[];
  workerLog(): readonly { readonly what: 'started' | 'terminated'; readonly at: number }[];
  /** The probe and prepared-audio jobs the controller asked for. */
  jobLog(): readonly {
    readonly kind: 'probe' | 'prepared-audio';
    readonly of: string;
    readonly outcome: 'done' | 'failed' | 'cancelled' | 'refused' | null;
  }[];

  // --- faults on the page; each acts once, on the next export ---
  /** 'cancelled' is a dismissed dialog. */
  failOpen(code: PlatformFailureCode): void;
  failWrite(n: number, code: PlatformFailureCode): void;
  failClose(code: PlatformFailureCode): void;
  refuseLock(): void;
  /** The job that `holdJob` would catch, found in the same way. */
  failJob(fingerprint: string): void;
  /** The factory throws. */
  failWorkerStart(): void;
  /** Now: terminated, then an `error` event, as a crash gives. */
  killWorker(): void;
  /** From now on the page hears nothing from the worker. */
  silenceWorker(): void;
  // Holds: the call waits, before it does anything, until `letGo`.
  holdOpen(): void;
  /** The export's next job of one kind for this fingerprint. For a sound (one of `ExportArmed.fingerprints`): its
   *  preparation, never its probe. For a photo: its probe, which is then always asked for, because the wrapped
   *  `session.media.location` answers undefined for it while this is set. */
  holdJob(fingerprint: string): void;
  holdWrite(n: number): void;
  holdClose(): void;
  holdAbort(): void;
  /** Resolves with the name of the next call a hold catches, or has caught and not told yet. */
  held(): Promise<'open' | 'job' | 'write' | 'close' | 'abort'>;
  /** Lets that call go on; with no name, all of them. */
  letGo(call?: 'open' | 'job' | 'write' | 'close' | 'abort'): void;

  // --- faults in the worker ---
  /** The next export runs `export-faults.worker.ts`. `request` and `read` count from 1. */
  useFaultyWorker(faults: {
    readonly frame?: { readonly request: number; readonly how: 'none' | 'throw' | 'hang' };
    readonly sound?: { readonly read: number; readonly how: 'not-prepared' | 'io-error' | 'hang' };
  }): void;
}
/** Called by `app.tsx` with the parts it also gives `installPlaybackHook`. */
export function installExportHook(audio: PlaybackAudioParts): void;
```

*Notes for the parts that use the hook.*

- **Changed from D,** where the cases were checked against this list: `ExportArm.seconds`, `video.times`, a name for
  `letGo`, `held` for two holds in turn, `timeScale` for the clock too, and exact contents for 'full' and
  'silent'; and, in the repair run, `endPage`, `other` in `files`, and the hold of a probe. **Four methods have no case:** `failOpen`, `refuseLock`, `failWorkerStart`, and `silenceWorker`; Node tests
  cover what they do, and *F* may leave them out.
- **Changed by the review, for test needs only** *(2026-12-24, reviews B2, B3, B4, B6, B13).*
  *`holdJob` and `failJob`:* opening a project makes the session probe all its assets in the background, past the hook's
  wrapped `session.media` (`checkOpenedAssets` in `session.ts`). So "nothing probed yet" cannot be arranged, and which
  job came first was chance; now the kind of asset decides. *'deleted'* has its own copy: at a place already probed,
  the check would find nothing, and later cases would miss the shared photo. *'long'* gets its pictures from a named
  file. *`installExportHook`* takes the audio parts, because the armed export pauses `hookedController()`, or else the
  page's own controller, and closes the page's playback; both come from `startBrowserPlayback(audio)`, which makes one
  per page.
- **More than Q5.120 lists, for test needs only:** the holds and faults of `open`, `close`, `abort`, jobs, and the
  worker's start; `held`, without which a test guesses the moment; `reached`; `timeScale`, since a real watchdog
  test would wait 60 s; the logs; `previewColours`, `encoders`, `playback`, `edit`, `openOther`, `listenerCalls`,
  and `removeFiles`; and `endPage` (Q5.127 (a)).
- **Faults in the worker count requests, not time.** Q5.120 says "at the given time", but a photo is asked for
  once and has no time. The worker file gets its faults through the `Worker`'s `name`, so the protocol has no
  test message, and passes a wrapped `frameSource` or `soundSource` to `startExportWorker` (B7).
- **A small movie may be written only at its end:** blocks are 1 MiB and a file under that size gives none before
  `finishing`. So a cancel in the middle of `encoding` is caught with `useFaultyWorker({ frame: { … 'hang' } })`
  and `reached`, not with `holdWrite`.
- **The test projects use stored media only,** those of 'long' stored by `arm` itself. The playground's drawn `fixture:` pictures live in its engine
  worker, so neither the probe nor the export worker could read them.
- Q5.114's record of `navigator.wakeLock` is the spec's own, put in before the page loads; `lockLog` shows the
  controller's side. That the page keeps the prepared sounds open is seen by the spec too, in `navigator.locks.query()`
  (T125a), so the hook has no method for it.
- The spec clicks *Play movie* for playback, which needs a gesture; `playback()` then shows that the export
  paused it.
- *Only in Node:* a lost graphics context, a failing preset program, a `RangeError` from `start`, a computer
  that slept, and a throwing listener.

**B9. What the interface uses, and whether it is allowed today.** Read in each `package.json` and in
`eslint.config.js` at `fbb4f7a`.

| File | Imports from | Declared | On the lint list |
|---|---|---|---|
| `engine` `frame-renderer.ts` | `core` | yes | yes; no `entryIsolation` row concerns `src/render/` |
| `media` `movie-writer.ts` | `core`, `mediabunny` | yes | yes |
| `app-state` `export/*` | `core`, `engine`, `engine/catalog`, `audio`, `media`, `platform` | yes | yes |
| `app-state` `export/*.test.ts` | those, `vitest`, `platform/testing` | yes | yes, tests only |
| playground `src/export*.ts`, `export.worker.ts` | `app-state`, `audio`, `core`, `engine`, `media`, `platform`, `platform/browser` | yes | yes |
| playground `src/media-fixtures/read-movie.ts` | `core`, `media`, `platform`, `mediabunny` | yes | yes; in this folder by convention (*E*, LR6) |
| `tests/media/export.spec.ts` | `@playwright/test`, `node:fs`, `node:path` | yes | yes |
| `tests/export-memory/*`, `playwright.export-memory.config.ts` | `@playwright/test`, `node:fs`, `node:path`, `node:child_process` | yes | **no**: asked in Q5.117 (a) |

**One gap found.** `apps/playground/tsconfig.node.json` names each Playwright configuration file one by one. A
new one is not type-checked until it is added there, and Q5.117 (a) does not list that file: **Q5.122**, open.

*Existing names the interface calls or extends, each checked in the code:*

| Name | Package | Used in |
|---|---|---|
| `renderFrame`, `createRenderTarget`, `createSourceTextures`, `createWebGL2Backend` (internal, unchanged) | `engine` | B1 |
| `EngineDiagnostic`, `FrameSource` | `engine` | B1, B7 |
| `isKnownPreset` | `engine/catalog` | B4 |
| `createCompiler`, `frameTime`, `EditPlan`, `FrameRate`, `Diagnostic` (the plan's) | `core` | B3, B5, B7 |
| `createMixFeed`, `createAudioMixer`, `PreparedAudioSource`, `MixFeedIssueCode` | `audio` | B7; `PreparedAudioSource` in B4 and B8 too |
| `createMediaFrameSource`, `createPreparedAudioSource`, `probeMediaCapabilities`, `CodecCheck`, `MediaCapabilities.maxDecoders` | `media` | B5, B7, B8 |
| `AppSession` (`store`, `media`), `SessionTimers`, `selectRevision`, `selectGestureActive`, `reportDiagnostic` | `app-state` | B4 to B6 |
| `ExportSink`, `ExportWriter`, `ExportedFile`, `KeepAwake`, `KeepAwakeHold`, `PlatformFailure`, `MediaAccess`, `AppPaths` | `platform` | B4, B5, B7 |

**Changes to interfaces accepted earlier:** one, `DiagnosticKind` gains `'export'` (stage 5.1's *B1*, Q5.89 (a)).
`HostMessage`, `WorkerMessage`, `AppSession`, `PlaybackController`, `MixFeed`, and the six adapters are unchanged.

**Checked:** the declarations of B1 to B8 compile together against the packages at `fbb4f7a` (`tsc`, strict, in a
scratch folder outside the repository), and a `Worker` fits `ExportWorker`, `self` fits `ExportWorkerPort`,
`media`'s two sources fit the worker's options, and an `AppSession` fits `ExportSession`. That proves the types
only, no behaviour.

### C. Rules (accepted 2026-12-24)

Each rule has a tag for the tests (*D*) to cite and says one thing a test can see fail. Every rule is written
under the **recommended** answer of the questions it names, which is the user's answer since 2026-12-24; the *if*
notes, on what another answer would change, are kept as the record. 133 rules in 16 groups. The tags are new to this document. *Observed* names what a Node test reads,
over fakes of the ports of *B*; "in Chrome" marks what only a browser run can show.

Words used below. A **run** is one export from an accepted `start` to its reported ending. An ending is
**decided** when the controller learns how the run ends, and **reported** when the state shows it, after the
clean-up between the two (EN).

| Tag | Group | Where |
|---|---|---|
| FR | the frame renderer | `engine` |
| MW | the movie writer | `media` |
| SZ | settings, size, and counts | `app-state` |
| CM | commands and states | `app-state` |
| NM | notifications and listeners | `app-state` |
| CH | the check before the file is opened | `app-state` |
| EF | the file | `app-state` |
| PS | preparing the sound | `app-state` |
| KH | the keep-awake lock | `app-state` |
| EL | the encode loop | `app-state`, in the worker |
| WP | the worker and its messages | `app-state`, both sides |
| PT | progress and time left | `app-state` |
| WD | the watchdog | `app-state` |
| EN | the endings, with the table of every way out | `app-state` |
| DX | diagnostics | `app-state` |
| XG | packages and the playground | all |

**The frame renderer (FR).** B1; the third exit criterion; ADR-0002.

- **FR1 The preview's picture.** For one plan, time, and size, the frame shows the pixels that the engine
  worker's `capture` gives. *Observed:* in Node, the fake backend gets the same calls from both, but for the
  `readPixels` that only `capture` makes *(2026-12-24, review B12)*; in Chrome, the
  first `engine` session compares pixels. *(Q5.76 (a).)*
- **FR2 The frame is made at once.** The `VideoFrame` is made in the same task as `renderFrame`'s last draw,
  nothing awaited between, with `timestamp` = `t` and `duration` = the duration asked. *Observed:* the fake
  canvas is emptied in the next task, and the frame still shows the picture. *(*A6*, risk 1.)*
- **FR3 Problems, once per plan.** Each problem (`source-unavailable` per asset and reason,
  `preset-unavailable` and `preset-program-failed` per preset) is listed by the first frame that met it and by no
  other until the next `setPlan`. A `missing` layer lists nothing. *Observed:* `problems` over three frames of
  one broken photo. *(Q5.98 (a).)*
- **FR4 Few photos in memory.** The renderer keeps only the photos of the segment it is drawing: at most one
  outside a transition, two inside one. *Observed:* the fake backend's live textures over a plan of ten photos.
  *(First exit criterion.)* *Why it is needed:* `createSourceTextures` keeps every photo until it is given a plan
  without it, and an export has one plan from start to end, so each photo would stay on the graphics card: about
  48 MB for 12 megapixels. The renderer hands it the current segment as the plan each time the segment changes.
  That call also clears its memory of what was reported, so FR3 is the renderer's own.
- **FR5 A lost context.** Lost before, during, or directly after the drawing, `render` answers `context-lost`
  and gives no frame (one already made is closed), and so does every later call. *(Q5.99 (a).)*
- **FR6 A throw is an answer.** A throw of `renderFrame` or of the frame's making gives `failed` with its text;
  the next call works. *(B1.)*
- **FR7 Misuse rejects.** The five misuses of B1 reject, draw nothing, and leave the renderer usable. *(B1.)*
- **FR8 Dispose.** `dispose()` gives the context up in the same call; a render under way then closes the frame it
  made and answers `failed`; a second `dispose` does nothing. *Observed:* the fake context's release count is 1.
- **FR9 Creation.** No WebGL2 gives `webgl2-unavailable`, a size above the graphics card's gives `invalid-size`,
  and no context stays open in either case; a size that is not a positive safe integer throws `RangeError`. *(B1.)*

**The movie writer (MW).** B2; Q5.78 to Q5.80, Q5.86, (a) each. Mediabunny's facts were read in 1.66.5 as
installed.

- **MW1 Order.** Frames are encoded in the order of the calls, and so is sound. A second call before the first
  settled, sound that does not continue where the last ended, half a stereo frame, sound without
  `settings.audio`, a frame of another size, and any call but `cancel` after `finish` reject and leave the movie
  as it was. *Observed:* the fake output's log.
- **MW2 Backpressure.** `addFrame` and `addAudio` settle only when the library's own `add` has: the encoder's
  queue has room (4, fixed there). The library waits for an open block only at a later one *(2026-12-24, review A4;
  this said that the bytes before it are written)*. While a block's promise is open, the
  number of frames taken stops growing, as long as the sound is given ahead of the pictures, as EL1 does: in a movie with
  a sound track the library keeps every picture in memory until it has sound to put beside it *(2026-12-24, C4: 19 to 24
  frames taken with EL1's order, 311 when no sound was given)*. *Observed:* a block sink that never answers. *(Q5.79 (a).)*
- **MW3 One block at a time.** The block sink is called again only after its last promise settled. Blocks come in
  the library's order with their positions, are never sorted or joined, and hold at most 1 MiB. *(Q5.80 (a).)*
- **MW4 Each block owns its buffer.** `data` covers its whole `ArrayBuffer`, and no two blocks share one, so
  transferring the first cannot empty the second. *Observed:* a target that writes two parts of one buffer, each
  buffer detached by the sink. *(B2.)*
- **MW5 The caller's things.** The writer closes each `VideoFrame` once on every path, misuse and `cancel`
  included; it closes its own sound samples; and it does not read the caller's array after the promise settled.
  *Observed:* counted closes; the array overwritten after each call.
- **MW6 Is there an encoder.** Before it opens anything, the first call asks the browser about these settings,
  with the check of `probeMediaCapabilities`. A definite *no*, or no such WebCodecs class, is `unsupported`. An
  *unknown* goes on to the library, which asks again. Any error of the library is `encode-failed`; the code is
  never guessed from an error's text. *Observed:* the three answers.
- **MW7 The first failure is the only one.** Once a failure is known, every call open or later answers that same
  failure, the block sink is not called again, and no promise is left rejected without a handler. *(B2.)*
- **MW8 Finish.** `finish()` empties both encoders, writes the index, and settles after the last block was taken.
  `bytes` is the end of the furthest block, since a block may overwrite an earlier one. With no frame added it
  answers `encode-failed`. *Observed:* the fake output; in Chrome, `bytes` is the file's size.
- **MW9 Open calls do not wait for the library; the promise of `cancel` does.** *(Heading and reason reworded 2026-12-24,
  C4; the rule is the same.)* `cancel()` makes every open call answer `cancelled` in the same
  task; from then on the block sink is not called, also when the library is finishing. The promise of `cancel`
  settles once the library let go of the encoders; it never rejects. *Why:* the library's own `cancel` waits for a
  running `finalize`, and its `add` waits for an event that a broken encoder may never send. So while a block is
  unanswered, `cancel`'s promise stays open; what releases it in the worker is WP5, which rejects the open block on `stop`
  (C4: settled within 1.5 ms of the block's answer, ok or rejected). *Observed:* a fake
  output whose `add` and `finalize` never settle.
- **MW10 Frame times.** *In Chrome.* The file's video has one packet per frame added; packet `n`, in the order
  shown, is at `n` divided by the frame rate, the first at 0, none lost and none twice, whatever order the
  encoder stores them in (it may use
  frames that refer to later ones). A key frame comes at least every 2 s. *(Q5.86 (a), Q5.116 (a).)*
- **MW11 Sound times.** *In Chrome, with AAC.* The encoder's start delay is corrected: a click mixed at time `x`
  is heard at `x` within one frame of the movie. The first packet may start before 0 (the file says so, and
  players skip it), and the track may end up to 1024 samples after the sound given. *(Q5.79 (a); the measured
  check is stage 5.4's.)*

**Settings, size, and counts (SZ).** B3; Q5.85 to Q5.87, Q5.115, Q5.116, (a) each.

- **SZ1 Impossible settings throw.** `start` throws `RangeError`, before it looks at anything else and whatever
  the state, for: a box side that is not an even positive safe integer; a box taller than wide; a rate whose
  parts, or a bitrate that is, not a positive safe integer; an empty codec string. The state does not change.
- **SZ2 The size.** The box is turned for a project taller than wide. One side of the movie is the box's; the
  other is the exact value rounded to the nearest even number (halfway goes up; *2026-12-24, C5*), at least 2 and never above the box. In
  1920 × 1080: 16:9 gives 1920 × 1080, 4:3 1440 × 1080, 1:1 1080 × 1080, 9:16 1080 × 1920, 21:9 1920 × 822.
  *(Q5.87 (a).)*
- **SZ3 The number of frames** is the smallest `n` with `frameTime(n) ≥ duration`, so at least 1. At 30 fps, 2 s
  gives 60, 2.01 s 61, and 1 µs 1. *(Q5.116 (a).)*
- **SZ4 The time of a frame.** Frame `n` is drawn at `frameTime(n)`, always before the movie's end, and lasts
  `frameTime(n + 1) − frameTime(n)`. At 30 000/1001 the times of an hour do not drift. *(ADR-0003.)*
- **SZ5 The length of the sound** is `ceil(duration × 48 000 / 1 000 000)` stereo frames, exact for every
  duration a project can have. *(Q5.116 (a).)*
- **SZ6 A sound track or none.** The movie has one when the plan has at least one audio segment, silent or not;
  otherwise the settings sent to the worker have no `audio` and the browser is not asked about AAC.
  *(Q5.115 (a).)*
- **SZ7 The constant** has the codec strings, size, rate, and bitrates of `media`'s checks `encode-h264-1080p` and
  `encode-aac`. *Observed:* a test compares them. *(Q5.86 (a).)*

**Commands and states (CM).** B5, B6; Q5.93, Q5.94, Q5.101, Q5.103, Q5.105, Q5.106, Q5.111, (a) each.

- **CM1 What is refused at once,** the first that applies, after SZ1: `disposed`; `busy`, from an accepted
  `start` until its ending is reported; `no-document`; `gesture-active`; `empty`; `movie-too-long`. A read-only
  project is not refused. *Observed:* one case each, and two reasons together.
- **CM2 A refusal touches nothing.** No port is called except `resolveAsset`, which compiling needs; the state
  object is the same one; a running export is not disturbed.
- **CM3 An accepted start.** When `start` returns, `getState()` is `checking` with a new `run`, so a second
  `start` in the same task is `busy`. The revision is read and compiled once, in mode `'export'`, inside that
  call. *Observed:* the compile count is 1 at the ending.
- **CM4 A compile that throws** (a mistake of ours, or of the app's `resolveAsset`) throws out of `start`; the
  state does not change and nothing was started.
- **CM5 The plan is fixed.** Edits, undo, New, and Open during a run change nothing in it, and `run.project` keeps
  naming the project it was started from. The controller does not subscribe to the store. *(Q5.105 (a),
  Q5.106 (a).)*
- **CM6 The name.** The sink is given `options.name`, or else the project file's name without its last extension,
  or else "Movie"; an empty or blank name counts as none. `run.project.name` is the same default, whatever
  `options.name` says. *(Q5.101 (a).)*
- **CM7 The steps between states** are these and no others. *Observed:* NM14's random runs check every change.

  | From | To | When |
  |---|---|---|
  | `idle` or an ending | `checking` | an accepted `start` |
  | `checking` | `idle` | the answer is `problems` |
  | `checking` | `opening` | the check passed |
  | `opening` | `preparing` | the file is open and there is sound to prepare |
  | `opening` | `encoding` | the file is open and there is none |
  | `opening` | `cancelled` | the user dismissed the dialog |
  | `preparing` | `encoding` | the last sound is ready |
  | `encoding` | `finishing` | the worker says so |
  | `finishing` | `done` | `close()` answered ok |
  | `checking`, `opening`, `preparing`, `encoding`, `finishing` | `failed` | a failure, once cleaned up |
  | the same five | `cancelling` | `cancel` or `dispose`, with no ending decided before |
  | `cancelling` | `cancelled` | cleaned up |
  | `cancelling` | `done` | the file was finished before it could be stopped (EF7) |

  `cancelling` and the ending may follow in one go, when there is nothing to wait for. A failing export keeps its
  state while it is cleaned up (B5, reading 3).
- **CM8 Cancel.** With no run, or after its ending, `cancel()` answers `not-running`. During a run, every call gets
  one promise, the same object, and it answers the run's true ending: `cancelled`, `done` when it came too late,
  or `failed` when a failure was decided first. *(Q5.103 (a), B5, reading 2.)*
- **CM9 A cancel acts now.** Before `cancel()` returns, the open jobs are cancelled, the worker is told to stop,
  and, when no worker runs, `abort()` is called on an open file. Nothing that would carry the export on is called
  after it. *Observed:* the ports' logs directly after the call, in each state.
- **CM10 Dispose** is `cancel` plus the end of the controller: from that call `start` is refused `disposed`. Its
  promise settles when the run, if any, has been reported; a second call gets the same promise. Afterwards
  `getState()` keeps the last state, `cancel()` answers `not-running`, and `subscribe` answers an unsubscribe
  that does nothing. *(Q5.111 (a).)*
- **CM11 Promises never reject.** `start`, `cancel`, and `dispose` settle once each, whatever the ports do (EN6).

**Notifications and listeners (NM).** B6; Q5.110 (a). This is the whole model; the state-machine code follows it
and adds nothing. It is written before that code because in stage 5.2 three reviews found one more hole each.

- **NM1 One input at a time.** An input is a command, a message or error of the worker, a promise of a port that
  settled, or a timer that fired. Each is handled to its end before the next starts. One that arrives inside
  another (a port that calls back at once) waits its turn; a `cancel` or `dispose` that waits still returns its
  promise, and a `start` from there is answered at once by CM1: `busy` while a run goes on. Only a late clean-up call
  comes with no run, the `release`, the sound's `close`, or the `abort` of something that arrived after the ending (NM3,
  KH3, PS7). It is the last thing its input does, so a `start` from inside it is accepted like any other *(2026-12-24,
  review A6)*.
  *Observed:* fake ports that call each command or send a message from inside `resolveAsset`, `open`,
  `prepareAudio`, `startExportWorker`, and `postMessage`.
- **NM2 State first, then the ports.** Handling an input sets the new state before it calls any port, so a port
  or a command that looks at `getState()` sees where the run is now.
- **NM3 Late answers.** Each answer awaited belongs to one run and one step. When that step is over, the answer
  changes no state. It is still cleaned up: a writer that arrives late is aborted, a lock that arrives late is
  released, a sound that is opened late is closed. *Observed:* deferred fakes settled after a cancel, and during the next run.
- **NM4 A round.** What has to be told is told in a **round**, in one microtask, scheduled by the first input that
  has something to tell. No listener and no store report runs inside a command or an input. *Observed:* a
  listener's call log is empty when `start` or `cancel` returns.
- **NM5 The order in a round:** (1) the state is noted as it is now; (2) diagnostics go to the store, in the
  order they arose; (3) if the noted state is not the one told last, the listeners are called in the order they
  subscribed; (4) the promises of each run that ended since the last round, `problems` included, are settled:
  `start`'s, then `cancel`'s, then `dispose`'s. So who awaits `start` knows that the listeners and the store were
  told first. A refusal at once (CM1) needs no round.
- **NM6 One story for all.** Every listener of a round gets the same two objects: the noted state, and the state
  noted by the round before (`idle` for the first). `getState()` may be ahead.
- **NM7 Changes may be joined.** A round tells the state of its moment, not each step on the way. An ending
  followed at once by a new `start` may therefore never reach a listener; `start`'s promise always tells it.
- **NM8 Commands from a listener.** A listener of the controller may call `start`, `cancel`, `dispose`,
  `subscribe`, or an unsubscribe. The command runs at once, as an input of its own; the round goes on with what
  it noted, and the change is told in the next round. *Observed:* each command from a listener in each state,
  with a second listener after it.
- **NM9 Listeners of the store.** The same holds for a listener of `session.store` that calls the controller
  while a round reports a diagnostic (step 2), and for one called by an edit of the app. *Observed:* the cases of
  NM8 again from the store's listener, for `export:failed` and `export:not-awake`.
- **NM10 A listener that throws** stops neither the other listeners, nor steps 3 and 4, nor the run. Its error is
  raised in a later task, through the controller's timers.
- **NM11 Subscribing.** A listener added during a round is first called in the next one; one removed during a
  round is not called any more, even in that round. The same function subscribed twice is called twice.
- **NM12 Dispose from a listener.** The round goes on to its last listener. The promise of `dispose` settles in
  step 4 of the round that tells the run's ending; when nothing runs, in step 4 of the next round, which
  `dispose` then asks for itself. After it no
  listener is called, nothing is reported, no timer is pending but one that raises a listener's error (NM10; *2026-12-24,
  review A6*), and no port is called but to release a lock that
  arrives late (KH3) or to close a sound that is opened late (PS7).
- **NM13 A new start after an ending.** From the moment `getState()` shows an ending, a `start` is accepted: in a
  listener, after `await`ing the first `start`, or between the two. The first promise still settles, with its own
  ending. *Observed:* the three places.
- **NM14 Random runs.** A test sends random sequences of inputs, commands from both kinds of listeners included,
  and checks after each: at most one run; the steps of CM7; at most one `write` open; at each ending, EN3's list;
  each promise settled once; no call to a port after `dispose` has settled but NM12's. *(*A6*, risk 3.)*

*The contract for callers* is B6's list, unchanged in sense: a listener may call anything on this controller; it
should read `getState()` first; it must not count states; and who needs every ending uses `start`'s promise.
The rules of the playback controller's contract (Q5.75) stay as they are.

**The check before the file is opened (CH).** B5; Q5.94, Q5.95, (a) each.

- **CH1 The order.** First the encoders are asked, then the assets are probed. Nothing else is called before both
  have answered: no sink, no lock, no worker. *Observed:* the ports' merged log.
- **CH2 The encoders** are asked about exactly this movie: its size, rate, codec strings, and bitrates, the sound
  only when SZ6 gives a track. A *no* ends the run as `failed`, `unsupported`, with `track` (`video` when both
  are missing), and no asset is probed. So does a browser without the WebCodecs class.
- **CH3 An answer that does not come.** `unknown` means the question failed or took more than 5 s, not that there
  is no encoder. The controller asks once more; if it is still `unknown`, the export goes on. The worker's movie
  writer asks again (MW6), and its *no* gives the same `unsupported`, only later: the file is then open and is
  removed. *Observed:* unknown then yes; unknown twice.
- **CH4 Which assets are probed.** Each asset the plan shows or plays, once, but not a missing one (it has no
  location) and not one the session has already probed at this same location. An asset in the project that no
  clip uses is not probed. All are asked together, at priority `user`.
- **CH5 What a probe says.** The same fingerprint: nothing to report. Another one: `unreadable-asset`, `changed`.
  Any other answer, a refused or dead job included: `unreadable-asset`, `failed`.
- **CH6 The list.** The plan's `missing-asset`, `unknown-preset`, and `beyond-source` in the plan's order, then the
  unreadable assets in the order the plan first uses them. Notices are never in it. An empty list goes on
  without a question.
- **CH7 Without consent** a list that is not empty ends the run as `refused`, `problems`, with all of it; the state
  goes back to `idle`. **With `acceptProblems`** the run goes on, and the list is reported (DX3). The second `start`
  compiles and checks again, and the consent covers all that this check finds, also what was not in the list shown before
  *(2026-12-24, review A8; confirmed by the user 2026-12-25, Q5.129 (a))*.
- **CH8 What consent covers.** The worker is told the unreadable assets and their fingerprints, and nothing more: a
  picture or sound that fails later and was not in the list still fails the export. *(Q5.97 (a), Q5.98 (a).)*

*Known limit:* a file deleted after its probe in this session is not noticed here; it fails later, as
`picture-missing` or `sound-not-prepared`.

**The file (EF).** B5, B7; the second and fifth exit criteria; Q5.80, Q5.100 to Q5.103, (a) each.

- **EF1 Opened once,** after CH and before the lock, the jobs, and the worker, with CM6's name and `video/mp4`.
- **EF2 A file that does not open.** `cancelled` (a dismissed dialog) ends the run as `cancelled`, with no
  diagnostic. `no-space` gives `no-space`, any other code `file-failed`, both with the platform's failure.
- **EF3 Cancelled while opening.** The state is `cancelling` until `open` answers, with no time limit, since the
  user may still have a dialog in front of them and no adapter can close it. A writer that arrives is aborted
  with nothing written; a failure that arrives changes nothing; the ending is `cancelled`. *Observed:* a
  deferred `open` settled each way.
- **EF4 One write at a time.** Each `block` gives one `write` of all its bytes at its position, in the order they
  came. `written` is sent only after that write answered. `write` is never called while one is open, nor after
  the ending was decided. *Observed:* the fake writer throws `busy` and `closed`, and neither is ever seen.
- **EF5 A write that fails** decides the ending: `no-space`, or `file-failed`. The worker is answered
  `ok: false`, nothing more is written, and the file is aborted.
- **EF6 Closing.** `close()` is called once, only after `finished`, with every write answered ok and the worker
  ended. Only its ok makes `done`, with its file. A `close()` that fails gives EF5's codes, and `abort()` is
  called after it.
- **EF7 Cancelled while closing.** `abort()` is called at once and the answer of `close()` decides: ok gives
  `done`, since the whole file is there under its name; anything else gives `cancelled`. The same holds when the
  watchdog ended the run (WD5). It is the one case where an ending already decided changes. **Both answers are waited
  for,** 10 s together. An `abort()` that answers first decides nothing: the adapters do not promise in which order the
  page sees the two *(2026-12-24, review A2)*. *(Q5.103 (a); Phase 3
  Q3.15.)*
- **EF8 No writer is forgotten.** At every ending, each writer that `open` ever gave has had an ok from `close()`
  or a call of `abort()`. *Observed:* the fake sink's open writers, in every row of EN's table.
- **EF9 No answer in 10 s.** An `abort()` that does not answer in 10 s is no longer waited for, and neither is a
  `close()` that was open at a cancel or a stall and is still silent then, whether or not `abort()` has answered
  *(2026-12-24, review A2)*. The ending is reported, with the
  diagnostic `export:file-left`; a later answer changes nothing, not even an ok of a `close()` that was silent.
  In that one case the whole file is there although the export was reported as `cancelled` or `stalled`.
  *(Q5.112 (a), Q5.103 (a).)*

**Preparing the sound (PS).** B5; Q5.88, Q5.96, (a) each.

- **PS1 Which sounds.** Each fingerprint of the plan's audio segments once, in the plan's order, but not those
  accepted as unreadable (CH8), nor those heard only at a changed speed, which the mixer plays as silence
  (Q5.123 (a)). With none left there is no `preparing`.
- **PS2 One at a time,** by `prepareAudio` at priority `user`. `sounds` counts the finished ones and shows the
  current one's own fraction, which starts at 0 for each.
- **PS3 No sound in the file.** A job that answers `none` is ready. The mixer's later report about that
  fingerprint is expected and is not told to anyone.
- **PS4 A failure without consent** ends the run at once as `sound-not-prepared`, with the fingerprint; the next
  sounds are not asked for. A job that was cancelled by someone else, or refused, counts as failed.
- **PS5 A failure with consent:** the run goes on, that fingerprint joins the accepted ones, and DX3 reports it.
  A refusal `closed` still fails the run: the session is gone, and every sound would be silence.
- **PS6 A cancel** cancels the open job, or gives up the opening of a sound, and asks for no other. The answer is not
  waited for and changes nothing.
- **PS7 Kept open until the end.** As soon as a sound is prepared, and before the next job is asked for, the controller
  opens it through `soundSource`. It never reads it, and closes it only in the clean-up (EN2). An open sound holds the
  lock that the cache respects, so no later job, no preview, and no other tab can delete it. A sound answered `none` is
  not opened. An opening that fails counts as a job that failed (PS4, PS5): the file may have been deleted between the
  job's end and the opening, the only moment without a lock. *Observed:* the merged log of jobs and openings; the count
  of open sounds. *(Q5.125 (a).)*

**The keep-awake lock (KH).** B5; the fourth exit criterion; Q5.100, Q5.107, Q5.113, (a) each.

- **KH1 Asked once,** directly after the file is open, before the first job and the worker. The run does not wait
  for the answer, so a lock that never answers stops nothing. `awake` becomes true when it is granted.
- **KH2 Refused.** The run goes on with `awake` false and one diagnostic, `export:not-awake`.
- **KH3 Released once at every ending,** after the file is closed or aborted. An answer still open then is not
  waited for: a lock that arrives later is released at once and changes no state, not even the next run's.
- **KH4 A run that opens no file asks for no lock.**

**The encode loop (EL).** `encodeMovie`, in the worker; B7; the first, third, and 2026-12-10 criteria; Q5.79 to
Q5.81, Q5.97, Q5.98, (a) each.

- **EL1 Ten seconds at a time.** Step `k` is the sound from second 10`k` to 10`k` + 10, then every frame whose time
  is before 10`k` + 10; the last step is shorter. No frame of a step is drawn before the encoder has accepted the step's
  sound *(2026-12-24, review A4: not "encoded", since those 10 s are one entry in its queue)*.
  *Observed:* the merged log of the three fakes over a 25 s movie.
- **EL2 Fill, then mix, on the same range.** Each step calls `fill(plan, start, frames, { signal })` and, after it
  completed, `mix(plan, start, frames, into, feed)`, with the same `start` and `frames` and the one plan object
  received. One feed, one mixer, and one buffer serve the whole export. *(2026-12-10 criterion.)*
- **EL3 Nothing left out, nothing twice.** The sound ranges join without a gap from 0 to `soundFrames`. Each frame
  from 0 to `frameCount` − 1 is drawn once, in order, at SZ4's time and duration.
- **EL4 Every step waits.** The loop has one call open at a time: a fill, a render, or a call of the movie writer.
  So at most one drawn frame and one step of mixed sound exist. *Observed:* the writer's fake answers late; no
  other fake is called meanwhile. *(First exit criterion.)*
- **EL5 Missing sound.** After each fill, an issue about an accepted fingerprint sends one `gap` per export; any
  other ends the export as `sound-missing`, naming every fingerprint of that fill. A count above 0 from `mix` ends
  it as `sound-missing` always, since accepted silence is not counted. That step's sound is not encoded.
- **EL6 Missing picture.** `source-unavailable` for an accepted asset sends one `gap` per asset and reason, and the
  frame is encoded; for any other asset it is `picture-missing`, with the asset. A preset problem is
  `preset-failed`, with the preset: one the user accepted as unknown is not in the plan, so it cannot appear.
- **EL7 No picture at all.** `context-lost` and `failed` end the export as `context-lost` and `render-failed`. The
  frame is not tried again. *(Q5.99 (a).)*
- **EL8 Every `VideoFrame` is closed once:** by the movie writer when it was handed over, else by the loop, as after
  EL6's failures or a stop that came during the drawing. *Observed:* counting frames in every ending of the loop.
- **EL9 The end.** After the last frame, `finishing` is sent and `finish()` called once; its answer ends the loop.
- **EL10 Stop.** After the signal, no new fill, render, or writer call starts; the open one is not waited for
  when it can be cut short (the fill by its signal, the writer by `cancel`). A render cannot: while it waits for a
  picture that does not come, the 2 s of EN2 pass, and the worker is terminated (row e) *(2026-12-24, review A9)*. A
  failure that comes after the signal is not told: the answer is `stopped`.
- **EL11 No sound track:** no feed, mixer, or reader is made, and no `sound` is sent. *(SZ6.)*

**The worker and its messages (WP).** B7; Q5.77, Q5.80, Q5.82, (a) each.

- **WP1 Start.** `startExportWorker` listens before it awaits anything. The first message must be a valid `start`
  or `stop`. Anything unreadable, at any time, or a second `start`, is answered `failed`, `worker-failed`.
- **WP2 Stop at any time.** `stop` before `start` is answered `stopped` with nothing made. During the loop it is
  EL10. A second one, and one after the last message, do nothing.
- **WP3 The worker cleans up first.** Before its last message it cancels the movie writer (unless it finished),
  disposes the renderer, closes the feed with its readers, and disposes the frame source it made, each once,
  and each also when another one throws. *Observed:* the fakes' close counts are 1 in every ending.
- **WP4 One last message:** `finished`, `failed`, or `stopped`, and nothing after it. An error thrown by a part
  against its contract is `failed`, `worker-failed`, with its text.
- **WP5 Blocks from the worker.** Ids are 1, 2, 3. The bytes are transferred, and the next block waits for
  `written` with its id. `ok: false` or `stop` makes the block sink reject, so nothing more is sent.
- **WP6 What the page sends first.** The worker is made, listened to, and sent `start` in one go, with SZ2's size,
  SZ3's and SZ5's counts, the accepted lists (CH8, PS3, PS5), and the encoder answer's `maxDecoders`.
- **WP7 The page checks each message:** its form, and its place. Out of place are: a count that goes back or passes
  its total; a block while another is open, or with a wrong id; `finishing` before the last frame or twice;
  `finished` before `finishing`; `finished` with a size other than the end of the furthest block written; and a
  `stopped` nobody asked for. Each ends the export as `worker-failed`. *Observed:* one case each.
- **WP8 A worker that breaks.** A factory or a `postMessage` that throws, an `error`, or a `messageerror` ends the
  export as `worker-failed`. The worker is not started again. *(Q5.102 (a).)*
- **WP9 Messages from the past.** After a worker sent its last message, or was terminated, whatever comes from it is
  ignored, errors included; so is anything from an earlier export's worker during a new one. While the page
  waits for a stop, it reads only the last message and errors. *Observed:* each message kind sent late, in the
  next run.
- **WP10 Terminated once.** Each worker made is terminated exactly once, before the file is closed or aborted.
- **WP11 No second limit on a picture.** The frame source that the worker makes gives up no request before the watchdog
  does: it gets the longest limit a timer can have, 2 147 483 647 ms. The preview's 10 s stay. *Observed:* a file that
  never answers, an hour on a false clock, and the request is still open. *(Q5.126 (a).)*

**Progress and time left (PT).** B5; Q5.108, Q5.109, (a) each.

- **PT1 The count** starts at 0 of the total when `encoding` starts and never goes back. `done` is the last `frame`
  message's.
- **PT2 At most every 100 ms.** Progress changes the state at most once in 100 ms; a new status at once. A count
  held back shows after the rest of the 100 ms, by a timer, or with the next message if that is earlier. So the
  last count is always seen, also when the worker then stands still. The sound's `fraction` follows the same rule. When
  the clock went back, the 100 ms start again from now.
- **PT3 The time left** is the frames not done, divided by the speed since the oldest count of the last 10 s. It is
  a whole number of microseconds, worked out when the state changes, with no timer of its own.
- **PT4 No time left** (`undefined`) in the first 3 s of `encoding`, and when no frame was done in those 10 s. When the
  clock went back, the counts noted so far are forgotten and the 3 s start again from now. *Observed:* a scripted clock.
- **PT5 The export needs no timer to go on.** With timers that never fire, an export still ends as `done`, since a
  hidden tab may delay them. *(Q5.107 (a).)*

**The watchdog (WD).** Q5.112 (a). 60 s, 10 s, and 2 s are provisional.

- **WD1 When it watches:** from the start of `encoding` until `close()` has answered. Not while checking, opening,
  or preparing, and not during a clean-up, which has its own limits (EN2).
- **WD2 Signs of life,** each starting the 60 s again: `sound`, `frame`, `finishing`, `block`, `finished`, and a write
  that was answered.
- **WD3 No sign for 60 s** ends the export as `failed`, `stalled`. The message tells the state, the last sign, and
  the frame count. *Observed:* the worker silent; a write that never answers.
- **WD4 Two waits, and a sleep.** The 60 s are two waits of 30 s, both started again by every sign. When the first ends
  without a sign, only the second begins; when the second ends too, WD3 applies. So whatever had piled up while the
  computer slept, the tab was frozen, or the page was blocked is handled before the export can end. A firing that comes
  more than 60 s after it was due, by `now()`, ends no wait: the computer slept, and both waits start again from that
  moment. An export that is stuck after a sleep still ends, at most 60 s after waking. *(2026-12-24, review A1. Before,
  one timer of 60 s counted when it fired up to 60 s late, so a sleep of 60 to 120 s ended a healthy export. The slowed
  timers of a hidden tab are at most about 60 s late; they count, and a stuck export is then noticed after at most 2.5
  minutes.)*
- **WD5 During `close()`** it ends the export too, but EF7 has the last word while the two answers are waited for.
- **WD6 One timer,** stopped when an ending is decided.

**The endings (EN).** The second and fifth exit criteria; Q5.102 (a), Q5.112 (a).

- **EN1 One way out.** Every run ends through the same procedure, whatever started it, and only once. The first
  ending decided stays, with EF7's exception. A failure, cancel, or `dispose` that comes later adds nothing but
  its promise. *Observed:* each pair of causes, in both orders.
- **EN2 The order of the clean-up.** (1) The watchdog and the progress timer stop, open jobs are cancelled, and a
  running worker is sent `stop` (after EF5's `ok: false` too, where it changes nothing). (2) The worker gets 2 s
  to send its last message, whichever of the three it is; then, or at once when it broke (WP8), it is
  terminated. (3) An open file is aborted, unless `close()` made it
  complete. `abort()` is called without waiting for a write in flight, because it waits for that itself; the
  write's own answer is ignored. A `close()` that is still open is waited for as well (EF7; *2026-12-24, review A2*).
  (4) The lock is released, and the sounds kept open (PS7) are closed. (5) The state
  becomes the ending, and a round tells it.
- **EN3 What is true at every reported ending:** no writer open (EF8), or `export:file-left` reported (EF9); no lock
  held, and one still asked for will be released (KH3); no prepared sound open, and one still being opened will be
  closed (PS7); every worker terminated (WP10); no job open that was not
  cancelled; no timer pending (but one that raises a listener's error, NM10); no listener left on anything that
  could change the state. The controller has no subscription to the store at any time. *Observed:* one check
  function, run by every test of an ending.
- **EN4 How long it can take:** from the decision at most 2 s for the worker and 10 s for the file. Only an open
  dialog has no limit (EF3).
- **EN5 The state meanwhile** is `cancelling` after a cancel or `dispose`, and unchanged after a failure; `start` is
  `busy` in both.
- **EN6 A port that breaks its contract,** by a throw or a rejection, is treated as its failure: `open`, `write`, and
  `close` as `file-failed`; a probe and a job as failed (CH5, PS4), and the opening of a sound too (PS7); `acquire` as refused; `abort` as EF9 without
  the wait. A `release`, a `terminate`, or a sound's `close` that throws does not stop the clean-up, and its error is raised in a later
  task. No promise of a command rejects. *Observed:* each port made to throw, and made to reject.
- **EN7 The next export works.** After every ending in the table, a new `start` with healthy ports ends as `done`.
- **EN8 A page that is gone** runs none of this: a close, a reload, or a crash leaves the unfinished file, whose lock
  the browser frees, and the next start of the app deletes it. Chrome's own `.crswap` file beside it, if it stays, is
  left alone (KL8). *Observed in Chrome:* reload during `encoding`,
  start the app, no staged file left. *(Q5.102 (a).)*

*Every way out, on the page.* "—": there is none yet. "Cancelled": the open jobs; those already done stay. "Aborted":
`abort()` called and waited for, 10 s at most. "Stopped": `stop`, 2 s at most, then terminated. The lock's column
holds also when it was refused (nothing to release) or is still being asked for (released when it comes). The prepared
sounds kept open (PS7) have no column: they are closed in the same step as the lock, in every row from 8 on in which the
export ends, and the browser closes them in row 25.

| | Way out | Ends as | Jobs | File | Lock | Worker |
|---|---|---|---|---|---|---|
| 1 | Refused at once (CM1) | `refused`, state unchanged | — | — | — | — |
| 2 | Problems without consent | `refused`, `problems`; state `idle` | all answered | — | — | — |
| 3 | No encoder | `failed`, `unsupported` | none asked | — | — | — |
| 4 | Cancel while `checking` | `cancelled` | cancelled | — | — | — |
| 5 | Dialog dismissed | `cancelled` | all answered | none was opened | — | — |
| 6 | The file does not open | `failed`, `no-space` or `file-failed` | all answered | none was opened | — | — |
| 7 | Cancel while `opening` | `cancelled`, once `open` answered | all answered | aborted when it arrives | never asked | — |
| 8 | A sound cannot be prepared | `failed`, `sound-not-prepared` | none left open | aborted | released | — |
| 9 | Cancel while `preparing` | `cancelled` | cancelled | aborted | released | — |
| 10 | The worker does not start | `failed`, `worker-failed` | done | aborted | released | terminated if it was made |
| 11 | The worker sends `failed` | `failed`, its code | done | aborted | released | terminated at once |
| 12 | A write fails | `failed`, `no-space` or `file-failed` | done | aborted | released | stopped |
| 13 | Cancel while `encoding`, or `finishing` before `finished` | `cancelled` | done | aborted, after the write in flight | released | stopped |
| 14 | The worker breaks, or its message is unreadable or out of place | `failed`, `worker-failed` | done | aborted | released | an `error`: terminated at once; a bad message: stopped |
| 15 | No sign of life, before `finished` | `failed`, `stalled` | done | aborted | released | stopped |
| 16 | `close()` fails | `failed`, `no-space` or `file-failed` | done | aborted | released | terminated before |
| 17 | Cancel during `close()`, `abort()` wins | `cancelled` | done | aborted, nothing left | released | terminated before |
| 18 | Cancel during `close()`, `close()` wins | `done`; `cancel` answers `done` | done | complete | released | terminated before |
| 19 | No answer from `close()` for 60 s | `failed`, `stalled`; `done` if it still answers ok in the 10 s | done | aborted, or complete | released | terminated before |
| 20 | Success | `done` | done | complete | released | terminated before `close()` |
| 21 | `dispose()` | as 4, 7, 9, 13, 17, or 18; as the failure if one was decided | as there | as there | as there | as there |
| 22 | The session is closed first (a mistake of the app) | while `checking`: as 2, or goes on with consent to 8; while `preparing`: 8; later: the export is not touched | refused or cancelled by the session | as there | as there | as there |
| 23 | `abort()`, or a `close()` that was still open (EF9), does not answer in 10 s | the ending already decided, with `export:file-left` | as there | given up; the next start deletes a partial file. If a silent `close()` succeeds later, the whole file stays (EF9) | released | terminated |
| 24 | The lock is refused | **not a way out:** the export goes on (KH2) | — | — | nothing to release | — |
| 25 | The page closes, reloads, or crashes | nothing is reported | die with the page | left; deleted at the next start | freed by the browser | dies with the page |

*Every way out, in the worker.*

| | Way out | Movie writer and its encoders | `VideoFrame` in hand | Fill, feed, readers | Frame source | Renderer |
|---|---|---|---|---|---|---|
| a | `finished` | finished by `finish()` | none | closed | disposed | disposed |
| b | A failure of picture, sound, or encoder | cancelled | closed | closed | disposed | disposed |
| c | `stop`, or `written` with `ok: false` | cancelled | closed | the fill aborted, then closed | disposed | disposed |
| d | `stop` before `start`, or a bad first message | none made | none | none made | none made | none made |
| e | Terminated without having answered (it broke, or 2 s passed) | die with the worker | dies with it | die with it; the browser frees the readers' locks | dies with it | dies with it |

Every row is a Node test with EN3's check; *D* says which are repeated in Chrome. Row e is what the browser
promises for a terminated worker; what Chrome does with a hardware encoder then was not checked.

*The races, and where each is settled:* a cancel while `open()` is unanswered, EF3; while `acquire()` is, KH3; a write
in flight at a cancel, EF4 and EN2; `abort()` losing to `close()`, EF7; messages of a stopped or earlier worker,
WP9; a `stop` crossing a `finished` or `failed`, EN2 (2) with EN1; a second `start` in one task, CM3; a failure and
a cancel together, EN1 and CM8; a job's or probe's late answer, PS6 and NM3; `dispose` in a listener, NM12.

**Diagnostics (DX).** B6's table; Q5.89, Q5.106, Q5.108, (a) each.

- **DX1 One for a failure.** A `failed` export reports `export:failed` once, kind `export`, with the failure's code and
  a message that begins with `run.project.name`. `done`, `cancelled`, and `refused` report nothing under that key,
  and a later success does not remove an earlier failure.
- **DX2 Told with the ending,** in the same round, before the listeners (NM5).
- **DX3 One for each gap accepted,** once per export. The plan's own problems and a sound that failed with consent
  are reported when they are accepted or fail, and so is an unreadable asset with the reason `changed`, as
  `unreadable-asset`, because a replaced file of the same size still gives a picture and the worker notices nothing. An
  unreadable asset with the reason `failed` is reported only when the worker really lacked it. A `gap` is reported as
  `picture-missing` or `sound-missing`, and takes the place of an earlier entry with the same key. Two exports with the
  same gap leave one entry, since the key is the same. The store keeps the newest 50 diagnostics of all kinds, so a
  longer list of gaps does not all stay there (KL19; *2026-12-24, review A5*).
- **DX4 The two others:** `export:not-awake` with the lock's failure code (KH2), and `export:file-left` (EF9).
- **DX5 For logs, not for people.** No message is meant as UI text; everything a UI needs is in the codes and fields.

**Packages and the playground (XG).** B8, B9; the third exit criterion; Q5.90, Q5.91, Q5.104, Q5.106, Q5.120,
(a) each.

- **XG1 No globals on the page's side.** The controller's files read no DOM or timer global: worker, clock, and
  timers come from the options. The encoder check is `media`'s and reads WebCodecs itself. *Observed:* the Node
  tests, one of them with recorders in place of the globals (*D*, T115).
- **XG2 One way to draw and to mix.** No file of this stage draws, composites, or mixes by itself: the picture comes
  from `renderFrame`, the sound from `createAudioMixer`. *Observed:* FR1, EL2, and the Reviewer's reading.
- **XG3 Not yet drawn, not yet exported.** What the preview does not show or play today (text and captions,
  effects, clip fades, stabilization, ducking, the sound of a clip at a changed speed) is missing from the file in the
  same way, with no diagnostic. *(Q5.123 (a).)*
- **XG4 Nothing else changes:** no manifest, lockfile, tsconfig, lint, Vite, Playwright, or CI file but those of
  Q5.117 (a) and Q5.122 (a), and no file of `core`, `audio`, or `platform`. A session that needs one stops and asks.
- **XG5 The playground pauses playback** once per `start` that was not refused at once, in the same task. Playback
  does not start again by itself. *(Q5.104 (a).)*
- **XG6 One controller per page,** made after the session and disposed before the playback controller and the
  session, by one function, `PlaygroundExport.close()`. It is not called while a page closes: that is EN8's case.
  *Observed:* the order of the three calls; in Chrome, the function called during an export. *(Q5.106 (a), Q5.127 (a).)*
- **XG7 Tests stay outside.** No file of a package names the hook, the faulty worker, or a test switch.
  *(Q5.120 (a).)*

**The criteria and the rules that cover them.**

| Exit criterion | Rules |
|---|---|
| Memory stays flat during a long export | FR4, MW2, MW3, EL1, EL4, WP5; measured by Q5.117's run |
| Cancel at any point leaves no output file (as reworded by Q5.103 (a), *H*) | CM8, CM9, EF3, EF7, EF8, EN1 to EN3, rows 4, 7, 9, 13, 17, 18 |
| The same `renderFrame` and mixer, no export-only path | FR1, EL2, XG2, XG3 |
| One export at a time | CM1, CM3, NM14 |
| `KeepAwake` checked against a granted lock | KH1 to KH4 for the behaviour; the granted lock itself by Q5.114's headed case |
| Every writer closed or aborted on every path | EF6 to EF9, EN3, and the first table |
| Fill and mix in step, one plan object, cancel aborts the fill and closes the feed, missing sound decided | EL2, EL3, EL5, EL10, WP3 |

| Question | Rules | Question | Rules |
|---|---|---|---|
| Q5.76 | FR1, FR2 | Q5.100 | EF1, KH1 |
| Q5.77, Q5.82 | WP1 to WP10 | Q5.101 | CM6 |
| Q5.78 to Q5.80 | MW1 to MW9, WP5 | Q5.102 | EN1 to EN8, WP8 |
| Q5.81 | EL1 to EL4 | Q5.103 | EF7, CM8 |
| Q5.84 | WP6 | Q5.104 | XG5 |
| Q5.85 to Q5.87 | SZ1, SZ2, SZ7, MW10 | Q5.105, Q5.106 | CM5, XG6, DX1 |
| Q5.88 | CH4, PS1, PS2 | Q5.107 | PT5, WD4 |
| Q5.89 | DX1 to DX4 | Q5.108, Q5.109 | PT1 to PT4, CM7 |
| Q5.90, Q5.91 | XG4 | Q5.110, Q5.111 | NM1 to NM14, CM8, CM10, CM11 |
| Q5.93, Q5.94 | CM1 to CM3, CH2 | Q5.112 | WD1 to WD6, EF9, EN2 |
| Q5.95 | CH4 to CH8 | Q5.113 | KH2 |
| Q5.96 | PS4, PS5 | Q5.115, Q5.116 | SZ3 to SZ6, EL11 |
| Q5.97 to Q5.99 | EL5 to EL7, CH8, FR5 | Q5.120, Q5.123 | XG7; PS1, XG3 |
| Q5.126 | WP11 | Q5.127 | XG6 |
| Q5.125 | PS7 | Q5.129 | CH7 |

No rule serves the others: Q5.83 is *B*'s, Q5.92 is about an ADR, Q5.114, Q5.117 to Q5.119, Q5.121, and Q5.122
are for *D* to *H*, Q5.124 is *F*'s, and Q5.128 (a), full-size photos, adds none.

*What another answer changes.* Q5.79 (b): MW2, MW6, MW9, and MW11 are rewritten for encoders of our own.
Q5.80 (b): EF4 and WP5 count several blocks. Q5.88 (b): PS moves into the worker's loop and WP gains a message.
Q5.95 (b) or (c): CH6 to CH8 and PS5 go. Q5.97 (b) and Q5.98 (b): EL5 and EL6 report and go on. Q5.99 (b): FR5 and
EL7 wait and repeat a frame. Q5.110 (b) or (c): all of NM is rewritten, and must be before the controller's first
session. Q5.123 (b): CH6 lists them and XG3 goes. Q5.125 (b), (c), or (d): PS7 goes, with its words in PS6, NM3, NM12, EN2, EN3, and
EN6; (b) also adds a reason to end before the file is opened. Q5.126 (b): WP11 goes; (c): it says 60 s. Q5.127 (b): XG6 also runs on
`pagehide`; (c): it is seen in Node only. Q5.129 (b): `acceptProblems` in *B5* becomes the accepted list, and CH7 answers
`problems` again for anything not in it; (c): the same, with the list kept by the controller.

*Not checked here:* no code was run. Read in the code or in Mediabunny as installed: the facts marked as such in
FR4, MW2, MW4, MW9, EF7, EL5, and PS7. From general knowledge only: that a hidden tab's timers can be slowed to one a
minute (WD4), and that Chrome's H.264 encoder may reorder frames (MW10).

### D. Tests (accepted 2026-12-24)

Written under the recommended answers, as *B* and *C* are. Each test names the rules of *C* it covers; the table at
the end shows that no rule is left out. A test item (T1, T2 …) is one `it`, or one `it.each` table; the number at
its end counts its cases. A number with a letter (T38a, T57a, T93a, T96a, T109a, T125a, T132a, T138a) was added after the numbering was fixed. All
counts are **estimates**, made from this list, for sizing the sessions. Test titles say
what holds, without T numbers (test instructions).

**Where.** Node tests (Vitest, `pnpm test`) sit beside the module they test, one file per module. Chrome tests are in
`apps/playground/tests/media/export.spec.ts`, project `media`, run by `pnpm test:golden`. The memory run is in
`apps/playground/tests/export-memory/`, outside the gate.

**The fakes,** each local to its test file, as the test instructions ask; only `platform`'s come from
`@moviemaker/platform/testing`.

| Fake | Stands for | What a test can do with it |
|---|---|---|
| **Graphics backend** | `engine`'s `RenderBackend`, as in `engine-worker.test.ts` | Read every call; count live textures; lose the context before, during, or after a call; make a call throw |
| **Canvas** | the renderer's `OffscreenCanvas` | It is emptied in the next task, like a real one; its context counts its releases |
| **Counting frame** | a `VideoFrame` | Counts `close()`; knows its picture, `timestamp`, and `duration` |
| **Library output** | Mediabunny's output, through `createMovieWriterWith` | Read what was added, in order; hold or fail `add`, `finalize`, and `cancel`; send file parts of any size and position, two in one buffer included |
| **Frame renderer, sound, movie writer** | the three parts of `encodeMovie` | One merged log; each call answers at once, late, never, or with a failure |
| **Worker port** | the export worker's `self` | Send any message, collect what comes back with its transfer list |
| **Export worker** | the page's `ExportWorker` | Send any message or event at any time, late ones too; throw from the factory or `postMessage`; counts `terminate` |
| **Sink and writer** | a wrapper around `createFakeExportSink` | Hold, fail, throw, or reject each `open`, `write`, `close`, and `abort`; the fake inside throws `busy` and `closed` on misuse, and lists the files left |
| **Keep-awake** | a wrapper around `createFakeKeepAwake` | Refuse, hold, or grant late; counts the holds not released |
| **Jobs** | `session.media` | Probes and sound preparation that wait, fail, report progress, or are refused; a cancelled one is recorded |
| **Sound source** | the app's `PreparedAudioSource` | Open at once, late, or not at all; throw from `open` or `close`; counts the sounds open, and every read |
| **Timers** | `SessionTimers` | The clock is moved by hand, forward or back; timers can be told never to fire; counts what is pending |

The store is the real one (`createAppStateStore`), with projects built through `core`'s commands. **Deferred** below
means a promise that the test settles by hand; no test sleeps.

**D1. `packages/engine/src/render/frame-renderer.test.ts` (new; Node).** Over the fake backend and canvas.

- **T1** FR1: for a photo with Pan & Zoom, the middle of a crossfade, a video, and a missing layer, a fresh
  renderer and the engine worker's `capture` give the same backend calls, but for `capture`'s `readPixels` *(2026-12-24,
  review B12)*. 4
- **T2** FR2: the frame shows the drawn picture although the canvas is empty in the next task; `timestamp` and
  `duration` are those asked. 2
- **T3** FR3: each of the three problem codes is listed by the first of three frames and by no other; again after
  `setPlan`; a missing layer lists nothing. 5
- **T4** FR3, FR4: over ten photos with crossfades, at most one live photo texture outside a transition and two
  inside, checked at every frame; a problem met in segment 1 is not listed again when the asset returns in
  segment 3. 2
- **T5** FR5: a context lost before the drawing, in `clear`, in `create-program`, and after the last call: each
  answers `context-lost`, closes a frame already made, and so do two later calls. 4
- **T6** FR6: a backend call that throws, and a frame that cannot be made: `failed` with the text; the next call
  works. 2
- **T7** FR7: no plan, a second call too early, a call after `dispose`, `t` of −1 and 0.5, `duration` of 0 and 0.5:
  each rejects with no backend call, and all but the third leave the renderer usable. 7
- **T8** FR8: `dispose` when idle, during a render (its frame closed, `failed`), and twice: one release each. 3
- **T9** FR9: no WebGL2, and a size above the limit: the two diagnostics, every context released; sizes 0, −2, 1.5,
  and `NaN` throw `RangeError`. 6
- **T10** B1, in `packages/engine/src/index.test.ts`: the root has `createFrameRenderer` and its types. 1

About 36. **Not shown in Node:** that Chrome makes a `VideoFrame` from this canvas with the right pixels. Two checks
in Chrome do: the first `engine` session's throwaway page compares a frame with `capture`, pixel by pixel, for
four pictures, headless and headed (*A6*, risk 1; nothing of it is committed); and T123 keeps watching it, loosely.

**D2. `packages/media/src/movie-writer.test.ts` (new; Node).** Over the fake library output. This proves how the
writer behaves around the library, never what an encoder makes: there is no WebCodecs in Node.

- **T11** MW1: frames and sound reach the library in the order of the calls; and nine misuses reject and leave the
  movie usable: a second call too early, sound with a gap, sound that overlaps, half a stereo frame, sound
  without `settings.audio`, a frame of another size, and `addFrame`, `addAudio`, `finish` after `finish`. 10
- **T12** MW2: `addFrame` is open until the library's `add` settles; with a block sink that never answers, the count
  of frames taken stops, and goes on after the answer. 2
- **T13** MW3: the sink is never called while its promise is open; parts come in the library's order, one that
  overwrites an earlier position included; 2.5 MiB sent in one go never gives a block above 1 MiB. 3
- **T14** MW4: two parts of one buffer, each buffer detached by the sink: the second block still has its bytes, and
  every `data` covers its whole buffer. 1
- **T15** MW5: each frame is closed once after success, misuse, a failure, `cancel` while it waits, and a call after
  the failure; every sound sample is closed; the caller's array, overwritten after each call, changes
  nothing. 7
- **T16** MW6: *no* for the picture, *no* for the sound, and no WebCodecs class give `unsupported` with no output
  made; *unknown* goes on; a library error that says "not supported" is still `encode-failed`. 5
- **T17** MW7: after a failed encode, a failed write, and a cancel, calls open and later answer the same failure
  object, and the sink is not called again (Vitest itself fails on an unhandled rejection). 3
- **T18** MW8: `finish` settles after the last block was taken; `bytes` is the furthest end, although the last block
  was at 0; with no frame it is `encode-failed`. 3
- **T19** MW9: with an `add` and with a `finalize` that never settle, open calls answer `cancelled` with no timer
  or task passing, and the sink stays silent; `cancel` twice, before the first call, and when the library's own
  `cancel` rejects. 5
- **T20** B2: an odd width, a height of 0, a bitrate of 0.5, and a rate of 30/0 throw `RangeError`. 4
- **T21** MW10 (the request only): the library is asked for the codec strings, a key frame every 2 s, variable
  bitrate, latency `quality`, and the index at the end. 1

About 44 *(built: 49; 2026-12-24, C3)*. MW10 and MW11 themselves are Chrome's (T122, T124). **Changed assertion:** `packages/media/src/index.test.ts`,
the exact list of values, 12 names to 13, with its title.

**D3. The small modules of `packages/app-state/src/export/` (new; Node).**

*`export-settings.test.ts`*

- **T22** SZ2: the five sizes of the rule; 1:100 and 100:1 stay at least 2 and inside the box; over 1 000 seeded
  proportions both sides are even, inside the box, and one is the box's. 8
- **T23** SZ3: 2 s gives 60, 2.01 s 61, 1 µs 1; a duration of exactly `frameTime(n)`, one microsecond less, and one
  more; over 1 000 seeded durations at 30 and 30 000/1001, the smallest `n`. 7
- **T24** SZ5: 1 µs, 1 s, 2.01 s, and the longest duration a project can have, against `BigInt`. 4
- **T25** SZ7: the constant equals `media`'s checks `encode-h264-1080p` and `encode-aac`, field by field. 2

*`progress.test.ts`,* over a scripted clock

- **T26** PT1: starts at 0 of the total; a smaller count never shows. 2
- **T27** PT2: three counts in 100 ms are one change; the last one shows by the timer, or with the next message if
  that is earlier; a new status shows at once; a sound's `fraction` follows the same rule; a clock set back an hour
  holds a count back for 100 ms and no longer. 6
- **T28** PT3: a steady speed; a slow start is forgotten after 10 s; the answer is a whole number of
  microseconds. 3
- **T29** PT4: nothing in the first 3 s, nothing when no frame was done for 10 s, nothing when the clock went
  back an hour, and a time again 3 s after that. 4

*`preparation.test.ts`,* over the fake jobs

- **T30** CH4: each asset the plan uses once, though two clips share it; not a missing one, an unused one, or one
  already probed at the same location, but one probed at another location is; all asked together at priority
  `user`. 6
- **T31** CH5: the same fingerprint, another one, a failed probe, a refused one, a dead job worker. 5
- **T32** CH6, XG3: the plan's three codes in the plan's order, then unreadable assets by first use; a notice is not
  listed; a clean project gives an empty list, and so does one with a text clip, a caption, an effect, a clip fade,
  stabilization, ducking, and a changed speed (Q5.123 (a)). 4
- **T33** PS1: each sound once in the plan's order; without an accepted unreadable one, and without one heard only at
  a changed speed; one heard at both speeds is prepared. 4
- **T34** PS2: the second sound is asked for only after the first; `sounds` counts, and its `fraction` starts again
  at 0. 2
- **T35** PS3: a sound answered `none` is ready and joins the list of expected silences. 1
- **T36** PS4: a job that fails, one cancelled by someone else, and one refused: `sound-not-prepared` with the
  fingerprint, and the next sound is never asked for. 3
- **T37** PS5: with consent the rest is prepared and the fingerprint is accepted; a refusal `closed` still fails. 2
- **T38** PS6: after a cancel the open job is cancelled, no other is asked for, and its late answer changes
  nothing. 2
- **T38a** PS7, PS4, PS5: each sound is opened after its own job and before the next one is asked for, stays open, and is
  never read; one answered `none` is not opened; an opening answered `not-prepared` ends as `sound-not-prepared`, and
  with consent the sound joins the accepted ones. 4

About 69 *(built: 80, that is 36 in C5 and 44 in C6; 2026-12-24)*.

**D4. `packages/app-state/src/export/encode-movie.test.ts` (new; Node).** The loop over the three fake parts and one
merged log.

- **T39** EL1: a movie of 25 s gives three steps; no frame is drawn before `addAudio` of its step has settled; a frame at
  exactly 10 s belongs to the second step. 2
- **T40** EL2: `fill` and `mix` get the same `start`, `frames`, and plan object; one feed, one mixer, one buffer. 1
- **T41** EL2, XG2: with `audio`'s real feed and mixer over a fake reader, the samples given to the writer equal one
  mix of the whole movie, bit for bit. 1
- **T42** EL3, SZ4: at 30, at 25, and at 30 000/1001 for one hour, the sound ranges join from 0 to `soundFrames`, and
  every frame comes once at `frameTime(n)` with the right duration, compared with `BigInt`. 3
- **T43** EL4: while a writer call is open nothing else is called; never two frames alive. 2
- **T44** EL5: an accepted sound gives one `gap` over three steps; another gives `sound-missing` with every
  fingerprint of the fill; a count above 0 from `mix` too, also when the sound was accepted; that step's sound is
  never encoded. 4
- **T45** EL6: an accepted picture gives one `gap` per reason, and its frame is encoded; another gives
  `picture-missing` with its asset; both preset problems give `preset-failed`. 4
- **T46** EL7: `context-lost` and `failed` end it under their codes, each after one try. 2
- **T47** EL8: every frame closed once after success, a missing picture, a writer failure, a stop during a render, and
  a stop during `addFrame`. 5
- **T48** EL9: `finishing` once, then `finish()` once, both after the last frame. 1
- **T49** EL10: a stop during a fill (its signal fires), a render, `addAudio`, `addFrame`, and `finish` (the writer is
  cancelled): nothing new starts; a failure after the stop is answered `stopped`. 6
- **T50** EL11, SZ6: a movie without a sound track makes no feed, mixer, or reader and sends no `sound`. 1

About 32 *(built: 37; 2026-12-24, C7)*. The hour of T42 is 107 893 frames over fakes; if it is slow under the full suite, the session gives that case
an explicit timeout and says so.

**D5. `packages/app-state/src/export/export-worker.test.ts` (new; Node).** Through `startExportWorkerWith` (B7), over the
fake worker port, a fake frame renderer, and a fake movie writer.

- **T51** WP1: a `start` sent directly after the call is heard; a string, an unknown type, a `start` without a plan, and a
  `written` as the first message, an unreadable one during the loop, and a second `start` are each answered
  `failed`, `worker-failed`. 7
- **T52** WP2: `stop` before `start` makes nothing and answers `stopped`; a second one, and one after the last message,
  do nothing. 3
- **T53** WP3 and rows a to d of the second table: after `finished`, a missing picture, a missing sound, an encoder
  failure, a renderer that cannot be made, `stop`, and `written` with `ok: false`, each part made was ended once,
  before the last message; also when one part's own ending throws. 8
- **T54** WP4: exactly one last message and nothing after it, checked in every case of T53; a part that throws is
  `worker-failed` with its text. 2
- **T55** WP5: ids 1, 2, 3; the bytes are in the transfer list; the next block waits for `written` with its id, and a
  wrong id does not release it; `ok: false` ends in `stopped`. 5
- **T56** B7: which failure each part gives: no WebGL2 and a size too large `renderer-unavailable`; the writer's
  `unsupported` and `encode-failed` under their names. 4
- **T57** B7: every message sent and read survives `structuredClone`. 1
- **T57a** WP11: with `media`'s real frame source over a file that never answers and Vitest's false clock, a picture asked
  for is still awaited after an hour; the preview's limit would have ended it after 10 s. 1

About 31 *(built: 39; 2026-12-24, C8)*.

**D6. `packages/app-state/src/export/controller.test.ts` (new; Node).** The whole controller through
`createExportControllerWith`, over the real store and the fake sink, lock, jobs, worker, and timers. Two helpers are
used throughout: `runTo(state)`, which brings a run to a state and holds it there, and **`nothingLeft()`**, the check
of EN3: writers, lock, open sounds, workers, jobs, timers, and listeners. Every test that reaches an ending calls it.

*Commands and states*

- **T58** SZ1: nine impossible settings throw `RangeError`, also while a run is going and after `dispose`; the state
  object is the same. 11
- **T59** CM1: each of the six refusals; three pairs, where the first in the rule's order wins; a read-only project is
  accepted. 10
- **T60** CM2: a refusal calls no port but `resolveAsset`, keeps the state object, and leaves a running export
  alone. 2
- **T61** CM3: `checking` when `start` returns; a second `start` in the same task is `busy`; one compile, in mode
  `'export'`, counted at the ending. 3
- **T62** CM4: a `resolveAsset` that throws comes out of `start`, and the next `start` works. 1
- **T63** CM5: an edit, an undo, New, and Open during a run: the worker got the first plan, `run.project` is the same,
  and the store was never subscribed to. 4
- **T64** CM6: a given name, a blank one, `Trip.mmproj`, `a.b.mmproj`, no file; `run.project.name` ignores
  `options.name`. 6
- **T65** CM7: the states of a whole run with sound, without sound, and after `problems`. 3
- **T66** CM8: `not-running` when idle and after an ending; two calls give one promise; the answers `cancelled`,
  `done`, and `failed`. 6
- **T67** CM9: in each of the five states, what the ports' logs show directly after `cancel()`, before any task. 5
- **T68** CM10: `dispose` when idle, in the five states, and after an ending; one promise for two calls; what each
  method answers afterwards. 9

*Notifications*

- **T69** NM1: from inside `resolveAsset`, `open`, `prepareAudio`, `startExportWorker`, and `postMessage`, the fake port
  calls `start`, `cancel`, `dispose`, or sends a worker message: the input waits its turn. 20
- **T70** NM2: `getState()` read inside each of those ports shows the new state. 5
- **T71** NM3: a probe, `open`, `acquire`, a job, a `write`, and `close` that answer only after the run ended: once with
  nothing running, once during the next run. No state changes; a late writer is aborted, a late lock
  released. 12
- **T72** NM4: no listener and no diagnostic before `start` and `cancel` return; an immediate refusal causes no
  round. 3
- **T73** NM5, DX2: the merged log of a failed run: diagnostics, the listeners in order, then the promises of `start`,
  `cancel`, and `dispose`. 2
- **T74** NM6, NM7: two listeners get the same two objects; `getState()` may be ahead; an ending joined with a new
  start is skipped, and the first promise still tells it. 3
- **T75** NM8: `start`, `cancel`, and `dispose` from the first of two listeners, in each of the ten states a listener
  can be told; the second listener still gets the noted state. Also `subscribe` and an unsubscribe. 32
- **T76** NM9: the three commands from a listener of the **store**, at `export:failed` and at `export:not-awake`; and
  once from a listener called by an edit. 7
- **T77** NM10: a listener that throws: the others, the diagnostics, the promises, and the run go on; the error comes in a
  later task. 2
- **T78** NM11: subscribing during a round, unsubscribing during it, and one function subscribed twice. 3
- **T79** NM12: `dispose` from a listener during a run, at an ending, and from a round with nothing running: the round
  is finished, the promise settles, and then nothing is ever called again. 3
- **T80** NM13: a `start` in the ending's listener, after `await start(…)`, and between the two. 3
- **T81** NM14: the random walk: 40 seeds of 300 inputs (commands from outside and from both kinds of listener, port
  answers good, bad, and late, worker messages, timers), with NM14's list checked **after every input**. It also
  asserts that it reached every state, every ending, and every failure code of the page. It has a time limit of its own,
  60 s, since `core`'s random walks have passed Vitest's 5 s under load *(2026-12-24, review B10)*. 1

*Check, file, and lock*

- **T82** CH1, EF1, KH1: the merged log of a good run: encoders, probes, `open` once with the name and `video/mp4`, the
  lock, the jobs, each followed by the opening of its sound, the worker. 1
- **T83** CH2: exactly this movie's size, rate, codec strings, and bitrates are asked, sound only when there is some;
  no picture encoder, no sound encoder, neither, and no WebCodecs class. 6
- **T84** CH3: unknown then yes, unknown then no, unknown twice (the run goes on), and then the worker's own
  `unsupported`: the file is removed. 4
- **T85** CH7: without consent `problems` with the whole list, then `idle`; with it, the run goes on. 2
- **T86** CH8: the worker is told the unreadable assets and sounds and no others; a picture that fails outside that
  list still fails the export. 2
- **T87** EF2: `cancelled` ends as cancelled with no diagnostic; `no-space`, `permission-denied`, and `io-error`. 4
- **T88** EF3: a cancel **while `open` is unanswered**: answered after an hour with a writer (aborted, nothing written),
  with a failure, and by a throw. 3
- **T89** EF4: three blocks give three writes in order, `written` only after each answer; none is called after the
  ending was decided. 2
- **T90** EF5: a write that fails with `no-space` and with `io-error`: the worker is told `ok: false`, and nothing more
  is written. 2
- **T91** EF6: `close` is called once, after `finished`, the last write, and `terminate`; when it fails, `abort` follows.
  2
- **T92** EF7, EF9, WD5: a cancel, a `dispose`, and the watchdog **while `close` is unanswered**, each with `close` then
  answering ok (`done`, the file is there) and not ok (`cancelled` or `stalled`, no file). And after a cancel, `abort`
  answering **first**: `close` then answers ok (`done`), or stays silent for 10 s (`cancelled`, with `export:file-left`)
  *(two cases, 2026-12-24, review A2)*. 8
- **T93** EF9, EN4: an `abort` that never answers: the ending comes after 10 s with `export:file-left`; a late answer
  changes nothing. 2
- **T93a** EF7, EF9, rows 19 and 23: `close` **and** `abort` both silent for 10 s, after a cancel and after the watchdog:
  `cancelled` or `stalled`, each with `export:file-left`. Then `close` answers ok: the file is there, and neither the
  state, the promises, nor the diagnostics change. 2
- **T94** KH1, KH2: a lock never answered stops nothing; `awake` turns true when it is granted; refused, one
  diagnostic and `awake` false. 3
- **T95** KH3, NM1: a cancel **while `acquire` is unanswered**, the lock granted after the ending and during the next run: it
  is released, and the next run's `awake` is its own; a `start` from inside that late `release`, with no run going, is
  accepted *(one case, 2026-12-24, review A6)*; at an ordinary ending the release comes after `close` or
  `abort`. 5
- **T96** KH4: no lock after `problems`, no encoder, a dismissed dialog, and a cancel while opening. 4
- **T96a** PS6, PS7, NM3, EN2: a cancel **while a sound is being opened**, which then opens after the ending or during the
  next run: it is closed at once and changes nothing. A cancel in `preparing` with one sound ready, a cancel in
  `encoding`, and a good run: each sound is closed once, after the file was closed or aborted. 5

*Worker, progress, watchdog*

- **T97** WP6: the one `start` message, with sound and without; the listener was there before it was sent. 3
- **T98** WP7: each of the nine messages out of place, and four of a wrong form, end as `worker-failed`. 13
- **T99** WP8: a factory and a `postMessage` that throw, an `error`, a `messageerror`; no second worker. 4
- **T100** WP9: each of the eight worker messages, an `error`, and a `messageerror` from the last run's worker, sent
  during the next run, change nothing. 10
- **T101** WP10: `terminate` once, before `close` and before `abort`. 2
- **T102** PT2, PT5: a throttled count reaches the state by the real wiring; with timers that never fire, the export
  still ends as `done`. 2
- **T103** WD1, WD6: an hour in `checking`, `opening`, and `preparing` ends nothing; one timer in `encoding`, none once an
  ending is decided. 5
- **T104** WD2, WD3: each of the six signs starts the 60 s again; a silent worker and a write that never answers end
  as `stalled` with state, last sign, and count in the message. 8
- **T105** WD4 *(rewritten 2026-12-24, review A1; two cases more)*: a firing 90 s after the last sign, as after a sleep,
  ends nothing: the waiting messages are then read and the export ends as `done`; without a sign it ends as `stalled` 30 s
  later. A firing more than 60 s late starts both waits again, as the first and as the second one, and 60 s without a sign
  after it end as `stalled`. A second firing 59 s late counts. 6

*Endings and diagnostics*

- **T106** EN1 to EN7, EF8, WP10, CM11, one table with a row for each way out of the page's table (rows 1 to 24; row 21
  in five states, row 22 in three): the ending, `nothingLeft()`, the files left, and then **a new export that ends
  as `done`**. 30
- **T107** EN1: a cancel, a `dispose`, a worker failure, a failed write, a worker `error`, and the watchdog, each pair
  in both orders: the first decides. 30
- **T108** EN2, EN4, EN5: the clean-up's order; the worker's 2 s used up, and cut short by each of its three last
  messages; the state meanwhile, with `start` answered `busy`; 12 s at most in all. 7
- **T109** EN6: `open`, `write`, `close`, `abort`, `acquire`, a probe, and a job made to throw and to reject; `release` and
  `terminate` made to throw: the clean-up is finished, and no promise of a command rejects. 16
- **T109a** EN6, PS7: the opening of a sound made to throw and to reject, which counts as a failed job; a sound's `close`
  made to throw: the others are closed, the clean-up is finished, and the error comes in a later task. 3
- **T110** NM3, EN1: a full run has about thirteen awaits; at each one in turn, a cancel, a `dispose`, and a worker `error`
  or, where no worker runs, a failure of the port. 39
- **T111** DX1: `done`, `cancelled`, and `refused` report no failure; the message begins with the project's name; a later
  success leaves the entry. 5
- **T112** DX3: a plan problem when accepted, a sound when it fails, a replaced file (`changed`) when accepted, with no
  `gap` from the worker; a file that `failed` its probe only after the worker's `gap`,
  as `picture-missing` and `sound-missing`; two exports leave one entry; a file that simply has no sound (PS3) gives
  none. 7
- **T113** DX4: `export:not-awake` with the lock's code; `export:file-left`. 2

*Joined, and the surroundings*

- **T114** WP1 to WP10, EF4: the real worker side and the real controller over two joined ports (messages cloned,
  bytes really transferred), with a fake renderer and movie writer: a good run whose file has every byte in place, a
  cancel in the middle, a full disk. 3
- **T115** XG1: a whole run while `window`, `document`, `Worker`, `navigator`, and `performance` are replaced by
  recorders: none is read (the technique of `session.test.ts`; a scan of the source files is not possible here, since
  lint allows `app-state`'s tests no `node:fs`). A timer or clock taken from outside the options would be seen by
  every other test, where no real time passes. 1

About 409: 60, 96, 57, 53, 139, and 4 by group. *The races asked for by *C*'s list* are T88 (`open`), T95 (`acquire`),
T89 and T106 row 13 (a write in flight), T92 (a late `close`) and T93a (one later still), T100 (messages of an earlier worker), T107 (two
causes together), and T110 (every await in turn).

**`packages/app-state/src/index.test.ts` (existing).**

- **T116** B7: the settings constant, the two functions, and the 17 types are exported; the seams
  (`createExportControllerWith`, `startExportWorkerWith`), `encodeMovie`, `exportSize`, and `exportFrameCount` are
  not. 2

**Changed assertions** in that file: the exact list of values, 15 names to 18, with its title; and the exact union of
`DiagnosticKind`, which gains `'export'`.

**D7. The playground and lint (Node).**

*`apps/playground/src/export-controller.test.ts` (new),* over fake parts

- **T117** XG5, Q5.104 (a): playback is paused once and in the same task for a `start` that was accepted, once for one
  that later answers `problems`, and not at all for one refused at once; the arguments and the answer pass
  unchanged. 4
- **T118** XG6: the controller is made after the session; `PlaygroundExport.close()` calls the export controller's
  `dispose`, then the playback controller's, then the session's `close`, each after the one before has settled. 1

*`apps/playground/src/export-projects.test.ts` (new).* The hook's projects are built in a file of their own,
`export-projects.ts`, as `playback-projects.ts` is, so Node can check them. Its assets come from a probe function that the
caller passes, as there; so Node needs none of the real pictures of 'long' *(2026-12-24, review B4)*.

- **T119** B8: 'full' (2 s and 3 s), 'silent' (1 s and 20 s), 'tall', and 'long' (1 minute) pass `validateProject` and
  compile in mode `'export'` without a diagnostic to the length, proportions, and sounds they promise; 'long' has
  at least 20 different photos (FR4); each of the four `problem` options gives the project it names. 10

*`tools/lint/package-boundary.test.ts` (existing; Q5.117 (a)).* **Only new cases; no existing expectation changes,**
since `node:child_process` stays refused everywhere else.

- **T120** the new configuration file may import `@playwright/test` and nothing more; a file of `tests/export-memory/` may
  import `@playwright/test`, `node:fs`, `node:path`, and `node:child_process`, in every import form; `node:os`,
  `mediabunny`, and the playground's source group stay refused. The cases are listed in *E*, LR9. 75

About 90.

**D8. `apps/playground/tests/media/export.spec.ts` (new; Google Chrome).** Real worker, encoders, private storage,
and locks. Every case drives `moviemakerPlayground.export` (B8). An export is 30 frames (1 s, 'silent' and 'tall') or 90
(3 s, 'full') at 320 × 180, unless the case says otherwise.

*How the file is built, against what broke earlier specs.*

- **Time.** Each test and each `beforeAll` asks for 120 s (`test.setTimeout`), not Playwright's 30 s. No case asserts
  how fast something was. The first browser session reports what the file adds to the headless gate, and stops
  and asks above 3 minutes (Q5.118 (a)).
- **A cold page.** Each group has its own page. No case depends on being first or on a warm page: a slow first
  export is only slow. The two cases with faster clocks (T142, T148) keep 15 real seconds of watchdog, and each makes
  one ordinary export first.
- **No counter of cases.** Older specs end with a test that reads module-level counters. Playwright starts a new worker
  after a failure, so one failure made that test fail too. Here each test checks its own page problems
  (console errors and warnings, uncaught errors) in `afterEach`, and that every case exists is shown by
  `playwright test --list` at the gate. One warning is allowed, in T146's 'deleted' case only: the page's preview shows
  the opened project, and its worker warns `media frame source {code: source-missing, …` for the missing file
  (`playback-controller.spec.ts` leaves out the same one) *(2026-12-24, review B6)*.
- **After each test:** `close()`, then `removeFiles()`, so no file or fault reaches the next test.
- **States** are read as an ordered selection, never counted, since changes may be joined (NM7). Moments are waited for
  with `reached` and `held`, never with a sleep.
- **Encoders.** Marks: **[S]** needs H.264 and AAC, **[P]** only H.264. The group asks `encoders()` first. If one is
  missing on Linux the case is skipped with the reason `no AAC encoder` or `no H.264 encoder`; on any other system
  it **fails** (Q5.119 (a)).

*Finished exports*

- **T121** the environment: Chrome's version, the encoders, and whether a wake lock is given, as annotations; on Windows
  both encoders are there. 1
- **T122** [S] EL3, MW8, MW10, MW11, SZ2 to SZ6: 'full'. `probeAsset` and Mediabunny read: MP4, H.264, 320 × 180, AAC,
  48 kHz, stereo; 90 packets at `n`/30 s within 1 µs; a key frame at 0 and none more than 2 s after the last;
  sound that starts at or up to 50 ms before 0 and ends 0 to 1 024 samples after 3 s; `bytes` is the size on
  disk. 1
- **T123** [S] FR1, FR2, XG2: three decoded frames of that file (the photo, the middle of the crossfade, the video), four
  places each, are within 16 per channel of `previewColours`. The places are flat and away from edges, and each is read as
  the mean of a square of 5 × 5 pixels *(2026-12-24, C4: such squares were within 6; blocks of 8 × 8 over the whole
  picture reach 23 at 320 × 180, at edges, where H.264 stores colour more coarsely)*. The same check must **fail** when the first frame is
  compared with the third's colours. The 16 is provisional: if the first run is above it, the session stops and
  reports the numbers (*A6*, risk 2). 1
- **T124** [S] EL2, MW11: the file is at least 20 times louder from 1 s to 1.4 s than from 0.05 s to 0.4 s, where
  the movie is silent. The exact sync is stage 5.4's. 1
- **T125** [S] CM7, EF1, EF4, EF6, WP10, PT1: that export's logs: the states in order; the frame count never goes back;
  one `open`; no write before the last was answered; `terminated` before the one `close`; no `abort`; one
  finished file, none staged. 1
- **T125a** [S] PS7: on a page of its own, `close` is held, so the export worker has ended and only the page can still hold
  a sound. `navigator.locks.query()` then shows one shared lock for each sound of `arm`'s answer, held by the page
  itself: its `clientId` is that of a lock which the test takes there. After `done` there is none. 1
- **T126** [P] SZ6, EL11: 'silent' has 30 packets and no sound track. 1
- **T127** [P] SZ2: 'tall' is 180 × 320. 1
- **T128** [S] SZ2, SZ7: 'full' cut to 2 s with the real settings: 1920 × 1080, 60 packets, both tracks. Its time is
  annotated: the first speed ever recorded. 1
- **T129** [P] CM1, CM6, EN7: two starts at once: the second is `busy`, the first is `done`; a third makes a second file
  with another name, and the first file is unchanged. 1
- **T130** [P] CM5: while `open` is held, an edit and then another project: the file still has the first project's 30
  frames. 1
- **T131** [P] XG5: a 20 s 'silent' project is playing (a click on *Play movie*, waited for up to 20 s); `start` and
  `playback()` in one call to the page show `paused`; then the export is cancelled. 1

T122 to T125 share one export per page, made by whichever runs first.

*Cancels: after each, no finished file and no staged one, read at once and not polled. A name in `other` (Chrome's
`.crswap`) is noted with its size and fails nothing.*

- **T132** [P] EF3, row 7: while `open` is held. 1
- **T132a** [P] CM9, CH1, row 4: while `checking`: the first photo's probe held, which the hook makes sure is asked for,
  whatever the session has probed already *(2026-12-24, review B2: a page that has probed nothing cannot be arranged)*.
  The job's outcome is `cancelled`, and `open` was never called. 1
- **T133** [S] PS6, row 9: while a sound's preparation is held, the state being `preparing`; its outcome is `cancelled`. 1
- **T134** [P] EN2, table row e, row 13: in the middle of the pictures, the second photo never coming, so the worker cannot
  answer and is ended after 2 s. 1
- **T135** [P] EF4, MW9, row 13: while the first write is held. A small movie is written only at its end, so the state is
  `finishing` and `finished` has not come: the case asserts both, and is also the cancel while the library writes the
  index. 1
- **T136** [P] EF7, row 17: while `close` is held: `cancelled`. 1
- **T137** [P] EF7, row 18: `close` and `abort` held, then `close` let go first: `cancel` answers `done`; the file is
  there, and still there after the `abort`. 1
- **T138** [P] CM10, row 21: `dispose` in the middle of the pictures; `start` is then refused. 1
- **T138a** [P] XG6, row 21: a page of its own; `endPage` in the middle of the pictures ends the real export controller,
  playback controller, and session: the export is `cancelled`, `start` is refused, and the page reports no error. 1
- **T139** [P] EN8, row 25: the page is reloaded in the middle of the pictures. No staged file is left once the
  playground has started again. A `.crswap` file that is left is noted with its size, not failed, since our start-up
  leaves it alone (WL4). A browser may free the old page's lock a little late, so this one case reloads
  again, for at most 60 s. 1

*Faults: each ends with no file left, and T140 to T142 then make a good export on the same page (EN7)*

- **T140** [P] EF5, EF6, rows 12 and 16: the first write answers `no-space`; `close` answers `io-error`. 2
- **T141** [P] WP8, row 14: the worker is killed in the middle: `worker-failed`. 1
- **T142** [P] WD3, row 15: the worker hangs, with clocks four times faster: `stalled` after 15 s. 1
- **T143** [P] EL6, row 11: the second photo missing, and its source throwing: `picture-missing` with its asset. 2
- **T144** [S] EL5: the sound reader answers `not-prepared`: `sound-missing` with the fingerprint. 1
- **T145** [S] PS4, PS5, DX3: a sound's preparation fails (never its probe; *B8*, *2026-12-24, review B3*):
  `sound-not-prepared`; with consent, a file whose music is silent and one
  diagnostic. 2
- **T146** [P] CH5 to CH7, DX3: a photo with no location, a deleted one, a changed one, and an unknown transition:
  `problems` with that one; with consent, a file and its diagnostic. The deleted one is a copy made for the case (*B8*;
  *2026-12-24, review B6*). The changed one has the size the project expects, so
  its picture is in the file and its diagnostic is `unreadable-asset`. 4
- **T147** CH2, row 3: with AAC here, a sound codec that Chrome refuses, `mp4a.40.99` *(2026-12-24, C1: not
  `mp4a.40.42`, which Chrome 159 accepts and encodes)*; without, the real settings:
  `unsupported`, `track` `audio` (`video` where H.264 is missing too), and `open` was never called. Never
  skipped. 1
- **T148** [P] EF9, row 23: `abort` never answers, clocks four times faster: `cancelled`, `export:file-left`, one staged
  file; after `letGo` it is gone. 1

*Listeners, and the lock*

- **T149** [P] NM8, NM9, NM12: `start` from a listener at `done`; `cancel` from one in the middle of the pictures;
  `dispose` from the store's listener at a failure. 3
- **T150** [P] KH1 to KH3, Q5.114 (a): its own page, where every request to `navigator.wakeLock` and every release is
  recorded before the page loads. A finished, a cancelled, and a failed export. *Lock given:* one is held in
  `encoding`, and none after each ending, released after the file was closed or aborted. *Lock refused:* the
  three endings are the same, with `export:not-awake`. The test notes `wake lock: granted` or `wake lock: refused`. Headed,
  which it reads from Playwright's `headless` fixture as `platform.spec.ts` does, a refused lock **fails** it *(2026-12-24,
  review B7)*.
  The number of requests is not asserted, since a covered window may lose and regain its lock. 1

**41 tests: 31 [P] or unmarked, 10 [S]** (T122 to T125, T125a, T128, T133, T144, and T145's two).

| Where | What runs |
|---|---|
| Windows, headless (the gate) | all 41; T150 may say *granted* or *refused*. Headless Google Chrome 159 grants the lock on the development machine *(2026-12-24, C1; this said that* refused *is expected)* |
| Windows, headed, `--workers=2` (the gate) | all 41; **T150 must say *granted***, which it asserts, or the lock criterion is not met |
| CI, Linux, headless | 31, the 10 [S] skipped: that Chrome has no AAC encoder. If it has no H.264 either, only T121 and T147 run; the first push tells |

**D9. `apps/playground/tests/export-memory/export-memory.spec.ts` (new; `pnpm measure:export`; outside the gate).**

- **T151** The first exit criterion; FR4, MW2, MW3, EL1, EL4, WP5 together. Headed Google Chrome with a real profile
  folder (a persistent context), one worker, Windows only. The spec stores the music, `audio-aac-stereo-20s`, and calls
  `arm('long', { minutes, locations })`, which makes the video and the photos (*B8*; *2026-12-24, review B4*); then an
  export with the real settings: at 10 minutes 18 000 frames, 1080p, 8 Mbit/s, about 600 MB. `minutes` comes from the
  environment variable `MOVIEMAKER_EXPORT_MINUTES`, read as `MOVIEMAKER_PHONE_VIDEO` is, with a default that C23 sets:
  10, or more where 10 would encode in under 5 minutes, that is faster than 60 frames a second *(2026-12-24, review
  B5)*. The default is measured, not assumed: from C4's speeds 10 minutes would encode in about 5.4 to 5.9 minutes, close
  enough to the limit that the real movie may be under it *(2026-12-24, C4; D13)*. *(2026-12-28, Q5.131 (b): the default is
  30 from C27 on, 54 000 frames and about 1.3 GB.)* 1

| Point | Value |
|---|---|
| **Tool** | PowerShell, started by the spec, reads Windows' process list: the browser process of this profile folder and every process under it |
| **Number** | their private memory (`PrivatePageCount`), added up, every 5 s |
| **Pass** *(since 2026-12-28, Q5.131 (b); in the spec from C27 on)* | the mean of the last minute of `encoding` is at most **100 MB** above the mean of its **sixth** minute; the export is `done`, with 1 800 packets a minute of movie (54 000 for 30) and one file. The movie is **30 minutes** long, the spec's default; a run with fewer minutes is a try and never counts for the criterion. The sixth minute runs from 5:00 to 6:00 after the first reading in `encoding`; the last minute is the 60 s before the last such reading, as before, not the table's partial minute |
| *Pass, the old rule (C23 to C26)* | *the same, but above the mean of the* second *minute, with a movie of 10 minutes (18 000 packets). C25 failed under it* |
| **Recorded** | the minutes, the highest value, the length of the encoding, and the whole table, in `test-results/export-memory.md`, which the next Playwright run deletes (*E*, LR11) |
| **Too short to judge** | under **9 minutes** of `encoding` the run fails and is repeated with more minutes, set in `MOVIEMAKER_EXPORT_MINUTES`. *(2026-12-28, with Q5.131 (b); it was 5 minutes. Four minutes later, like the first minute compared, so at least 2 minutes still lie between the two that are compared)* |
| **How long it takes** | forecast from C4: about 6 minutes for 10 minutes of movie (D13); C23 measures it. *(2026-12-28: 30 minutes of movie encoded in 21.5 and 24.8 minutes, C26.)* The test has a limit of 2 hours, only so that a hung run ends |

It is run by the memory session and once more by the Reviewer. Memory on the graphics card is not in the number; T4
covers the photos kept there. If the number alone swings by more than 100 MB, the session stops and asks
(Q5.117 (a)). *(2026-12-25, Q5.130 (a): "the number" is the one that is judged, the means of the minutes, not the single
values read every 5 s. The pass rule and the 100 MB are unchanged.)* *(2026-12-28, Q5.131 (b): the first minute compared is
the sixth instead of the second, and the movie has 30 minutes instead of 10; the 100 MB and Q5.130 (a) stay. **This rule was
chosen after the data**, and a slow leak, up to 5 to 6.5 MB a minute, can pass it: §5, Q5.131.)* *(2026-12-29, J12: about 8 MB a
minute on a faster run, such as R4's 18.44 minutes of encoding.)*

**D10. Hand checks by the user** (Q5.121 (a)). Windows, Google Chrome, on the dev server (`cd /c/git/easy-movie-maker &&
pnpm dev`), after the gate. The lines to paste into the console (they store the fixture media and call `arm`) are
written and tried (2026-12-29, below the checks; done). The record is the user's own words.

- **H1, the file plays.** About ten minutes, plus the export.
  1. Open the page, paste the lines for `arm('long', { minutes: 1 })`, and click *Export movie*.
  2. When it is finished, click *Save exported file*.
  3. Open the file in the Windows player, and in VLC if it is installed.
  4. Say whether: photos, video, and transitions are all there; the music plays without gaps or clicks; picture and
     sound seem together; jumping to the middle and close to the end works; the player shows one minute. The music is one
     piece of 20 s repeated, so a click exactly every 20 s is the movie's own.
- **H2, it survives being left alone.** Mostly waiting; the length of the export is known from T151 by then.
  1. Set Windows to sleep after 1 minute, for battery and for mains. Start a 10-minute movie with *Export movie*, and
     touch nothing. Say whether it finished without the computer sleeping.
  2. **Set sleep back to normal.** Start it again, switch to another tab for about five minutes, and come back. Say
     whether it finished, and how long it took compared with step 1.

*Console lines (written and tried 2026-12-29, after the gate):* open http://localhost:5173/ (`pnpm dev`) and paste this
block.

```js
(async () => {
  const { audioAacStereo20s: f } = await import('/@fs/C:/git/easy-movie-maker/packages/media/src/fixtures/audio-aac-stereo-20s.fixture.ts');
  while (!moviemakerPlayground.media || !moviemakerPlayground.export) await new Promise((r) => setTimeout(r, 100));
  const p = moviemakerPlayground;
  const music = await p.media.storeMedia('audio-aac-stereo-20s.bin', f.base64);
  await p.export.arm('long', { locations: { 'audio-aac-stereo-20s': music }, minutes: 1 });
  console.log('READY: click Export movie');
})().catch((e) => console.error('NOT READY', e));
```

For H2 use the same block with `minutes: 10`. The repository must be at C:/git/easy-movie-maker. In the try, the 1-minute
export took 25.6 s and saved movie.mp4 (44 464 725 bytes) to Chrome's download folder; the 10-minute block was armed only,
not exported.

**D11. What the Reviewer (R) tries.** In a fresh clone of C27's commit *(2026-12-28; it was the gate's commit)*, with the findings written down as they
come. A defect found gets a test; a mutation that no test notices is reported, not explained away.

*First, by reading:* the rules no test can show (below), and the controller's code against NM, input by input.

*Orders of events,* with a test program of R's own, not T81: `cancel`, `dispose`, `start`, a worker message, an
`error`, a timer, and each port's answer, in every order of three around each await; `dispose` in a listener, during a
round that a store listener started; `start` in a listener while the last run's `abort` has just been given up; `close`
answering in the same task as `cancel`; `finished` crossing `stop`; a lock granted between `close` and the ending.

*Crashes, in Chrome:* reload, close the tab, and end Chrome from the Task Manager, each in `opening`, `encoding`,
during a write, and during `close`; start the app again, and look at finished and staged files, and separately at what
is left under other names (`.crswap`), with sizes: after the end of all of Chrome this decides KL8. Cancel by hand while
`checking` and during `finishing` of a 10-minute movie, whose index takes longer than T135's. End only the graphics
process during `encoding`: the export must end, by any failure, within 72 s (WD3 and EN4) and leave no file. A second tab exporting at
the same time under the same name (a known limit: what happens is recorded).

*Mutations,* each of which should fail at least one test:

- **Picture:** wait for a task before the `VideoFrame` is made (T2; *2026-12-24, review B9*: an `await` of something
  settled stays in the same task and changes nothing); give the renderer the whole plan (T4); forget the
  repeated problems on a new segment (T4); do not close a frame after a lost context (T5).
- **Movie writer:** settle `addFrame` before the library (T12); send blocks without waiting (T13); hand over a part
  without copying it (T14); report the last block's end as the size (T18); make the open calls wait for the library in `cancel` (T19).
- **Loop:** all the sound first (T39); a step of 11 s (T39); `frameTime` added up instead of computed (T42); ignore the
  missing count (T44); go on after `context-lost` (T46); draw the next frame while one is being encoded (T43).
- **Worker:** the last message before the clean-up (T53); no answer to `stop` before `start` (T52); no transfer
  list (T55).
- **Commands:** accept a second `start` while cleaning up (T108); compile again after `checking` (T61); `cancel` that
  makes a new promise (T66); a late cancel answered `cancelled` although the file is there (T92).
- **Notifications:** call listeners inside the command (T72); settle `start` before the listeners (T73); read the
  state anew for each listener (T75); start an input inside another (T69); run no round after a store listener's
  command (T76).
- **File and lock:** `close` before `terminate` (T101); no `abort` after a failed `close` (T91); wait for `abort` alone
  while `close` is open (T92); drop a writer that
  comes late (T88); drop a lock that comes late (T95); release the lock before `abort` (T95).
- **Prepared sounds:** open them only after the last job (T38a); drop one that opens late, or close them before the file
  is closed (T96a); never close them (T96a, T106).
- **Watchdog and progress:** a sign of life that is not counted (T104); an end at the first firing (T105); a firing more
  than 60 s late that counts (T105), or that starts only one wait again (T105); a clock set back that is not noticed (T27,
  T29); the frame source's
  own 10 s limit (T57a); the last
  count never shown (T27); a timer the export needs (T102).
- **Endings:** the last decision wins (T107); an ok of `close()` that comes after the ending changes the state (T93a); an
  accepted `changed` file that is not reported (T112); a throw of `release` that stops the clean-up (T109); messages of the
  last worker accepted (T100).
- **Memory, once:** the page keeps every block. T151 must then **fail**, with about 500 MB more *(2026-12-28: about 950 MB
  under the rule of Q5.131 (b), with 30 minutes of movie)*.

*Then* the headed run of T150 and T151 on R's side.

**D12. Totals (estimates from the list above).**

| | Now, at `816f684` | Added | After |
|---|---|---|---|
| Unit tests (`pnpm test`) | 10 111 | about 772: `engine` 36, `media` 49, `app-state` 597, playground 15, lint 75 *(2026-12-25: C2 to C15 as built, 682 instead of 623; it was about 713, and 742 after C8)* | about 10 883 |
| Unit test files | 130 | 10 | 140 |
| Browser tests listed (`pnpm test:golden`) | 313 | 41 | 354 (90 + 22 + 242) |
| Browser spec files | | `export.spec.ts` in the gate; `export-memory.spec.ts` outside it | |

`export-protocol.ts` has no test file of its own: its checks are seen through T51 and T98.

**Existing assertions that change:** three, all because an exact list grows: `media`'s root values, `app-state`'s root
values, and the union `DiagnosticKind` (the last with Q5.89 (a)). **None is loosened.** The counts in `AGENTS.md` and in the
test instructions are the Planner's to update when the stage closes.

**Every rule and its tests.** Tests from T121 are in Chrome, T125a, T132a, and T138a too.

| Rules | Tests |
|---|---|
| FR1, FR2 | T1; T2; both T123 and the throwaway page of D1 |
| FR3, FR4 | T3, T4; T4 |
| FR5 to FR9 | T5, T6, T7, T8, T9 in that order |
| MW1 to MW7 | T11, T12, T13, T14, T15, T16, T17 in that order |
| MW8, MW9 | T18, T122; T19, T135 |
| MW10, MW11 | T21, T122; T122, T124 |
| SZ1, SZ2 | T58; T22, T122, T127, T128 |
| SZ3, SZ4, SZ5 | T23, T122; T42; T24, T122 |
| SZ6, SZ7 | T50, T65, T83, T126; T25, T128 |
| CM1 to CM4 | T59, T129; T60; T61; T62 |
| CM5, CM6, CM7 | T63, T130; T64, T129; T65, T81, T125 |
| CM8, CM9 | T66, T137; T67, T132a |
| CM10, CM11 | T68, T138; T81, T106, T109 |
| NM1 to NM5 | T69, T95; T70; T71, T96a, T110; T72; T73 |
| NM6, NM7 | T74 |
| NM8, NM9, NM12 | T75; T76; T79; all three T149 |
| NM10, NM11, NM13, NM14 | T77; T78; T80; T81 |
| CH1 to CH4 | T82, T132a; T83, T147; T84; T30 |
| CH5 to CH8 | T31, T146; T32, T146; T85, T146; T86 |
| EF1, EF2, EF3 | T82, T125; T87; T88, T132 |
| EF4, EF5, EF6 | T89, T114, T125, T135; T90, T140; T91, T125, T140 |
| EF7, EF8, EF9 | T92, T93a, T136, T137; T106; T92, T93, T93a, T148 |
| PS1, PS2, PS3 | T33; T34; T35, T112 |
| PS4, PS5, PS6 | T36, T38a, T145; T37, T38a, T145; T38, T96a, T133 |
| PS7 | T38a, T96a, T109a, T125a |
| KH1 to KH4 | T82, T94, T150; T94; T95, T150; T96 |
| EL1 to EL4 | T39; T40, T41, T124; T42, T122; T43 |
| EL5, EL6, EL7 | T44, T144; T45, T143; T46 |
| EL8 to EL11 | T47; T48; T49; T50, T126 |
| WP1 to WP5 | T51; T52; T53; T54; T55, T114 |
| WP6 to WP10 | T97; T98; T99, T141; T100; T101, T106, T125 |
| WP11 | T57a |
| PT1 to PT5 | T26, T125; T27, T102; T28; T29; T102 |
| WD1 to WD6 | T103; T104; T104, T142; T105; T92; T103 |
| EN1, EN2 | T106, T107, T110; T108, T134 |
| EN3 | `nothingLeft()` in every test of an ending, T81 and T106 above all |
| EN4 to EN8 | T93, T108; T108; T109, T109a; T106, T129, T140 to T142; T139 |
| DX1 to DX4 | T111; T73; T112, T145, T146; T113, T148 |
| XG1, XG5, XG6 | T115; T117, T131; T118, T138a |
| XG2, XG3 | in part: T41, T123; T32, T33. That no second way to draw or mix exists is R's reading |
| **DX5, XG4, XG7** | **no test, only R's reading:** the messages; the stage's `git diff --stat` against *G*; a search of the packages for the hook's and the faulty worker's names |

133 rules: 128 by tests, 2 by tests and reading, 3 by reading only. Tests with no rule of *C* behind them check *B* or
the set-up: T10, T20, T56, T57, T116, T119, T120, and T121. T151 is the first exit criterion's.

**The gate,** once over the whole change, by *F*'s verification session: `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, `pnpm test`, and `pnpm test:golden` headless and then headed with `--workers=2`. The headed run must
say `wake lock: granted`. A known load flake of an older spec is re-run alone, and both runs are reported (Q5.70 (a),
Q5.74 (a)). A failing case of `export.spec.ts` is **not** a known flake: it is examined first. T151 and the hand checks
follow the gate.

*Not checked here:* no test was written or run. Not known until the first browser session: how long these exports take
in software; that 320 × 180 is accepted at level 4.0; the colour difference of T123; that Chrome refuses `mp4a.40.42` as
an encoder (T147); that headed Google Chrome grants the lock (T150); how soon a reloaded page's lock is freed
(T139). For T151: that Windows' process list shows Chrome's processes as one tree. *(2026-12-24: C1 and C4 answered all
but the last two; K47.)*

**D13. The first speeds, and the forecast** (C4, 2026-12-24). The real frame renderer and movie writer, with sound, into
memory: no worker messages and no file. Google Chrome 159.0.8154.59 on the development machine (Intel graphics), after a
first export had warmed it up.

| Mode | 320 × 180, 90 frames | 1920 × 1080, 60 frames |
|---|---|---|
| Headless, on the graphics card (Chrome's default here) | 6.5 to 9.8 ms a frame | 20.7 to 22.9 ms a frame |
| Headed, on the graphics card | 4.0 to 4.1 ms | 18.1 to 19.6 ms |
| Headless in software (`--disable-gpu`) | 3.4 to 4.5 ms | 49 to 67 ms (72 ms without sound) |

The first export of a fresh Chrome is slower on the graphics card: 90 small frames took 2.5 to 3.7 s, most of it the sound
encoder's first use, and the first question to the video encoder took 3.3 to 5.0 s before that.

- **`export.spec.ts`:** the Planner's sum from these numbers, not a measurement: some 45 exports of at most 90 small frames,
  about 40 s; T128 under 5 s in either mode; T142's watchdog 15 s; and up to about 9 s for each Chrome that starts. That is
  under the 3 minutes of Q5.118 (a), but page loads are not in it. C19 measures the real time. The lengths in D8 stay.
- **T151's 10 minutes** (18 000 frames, headed): about 5.4 to 5.9 minutes of encoding. The file and the messages add to
  that, and pictures that stand still take less, so C23 measures it. *(2026-12-25, C23: 2 minutes of movie encoded in 1.50
  minutes, about 40 frames a second, so 10 minutes in about 7.5; `export.spec.ts` takes about 80 s, C22.)*

### E. Lint and registration (accepted 2026-12-24)

LR for short. Written under the recommended answers. Every new file of *A*, *B*, and *D* was held against the
configuration at `fbb4f7a`: `eslint.config.js`, the three files of `tools/lint/`, every tsconfig, the manifests,
`vitest.config.ts`, the three Playwright configurations, `vite.config.ts`, `.gitignore`, `.prettierignore`, and
`ci.yml`. For lint this was also **run**: ESLint read a few lines of import statements placed at each planned path,
once with today's configuration and once with a copy that holds the new rows. No file was created in the repository.
Typecheck, tests, the build, and Playwright were not run.

**The result.** Of the 29 new files, 27 pass today's lint unchanged *(28 and 26 until the review of 2026-12-24, B4, added
`export-media.ts`; that one was not run through ESLint, but it imports only what `bench-video.ts` beside it does, and
`bench-video.ts` itself)*. The other two, the memory run's spec and its
configuration, are refused until their rows exist. The stage needs **five configuration edits, all for the memory run**,
and all approved by the user on 2026-12-24 with Q5.117 (a) and Q5.122 (a). No new question comes from this part.

**The edits.**

| File | Exact change | Approved by |
|---|---|---|
| `eslint.config.js` | two rows, below | Q5.117 (a) |
| `tools/lint/package-boundary.test.ts` | 75 new cases (LR9); no existing case changes | Q5.117 (a) |
| `apps/playground/package.json` | in `scripts`, after `benchmark:media`: `"measure:export": "playwright test -c playwright.export-memory.config.ts"` | Q5.117 (a) |
| `package.json` | in `scripts`, after `benchmark:media`: `"measure:export": "pnpm --filter @moviemaker/playground measure:export"` | Q5.117 (a) |
| `apps/playground/tsconfig.node.json` | in `include`, after `"playwright.benchmark.config.ts"`: `"playwright.export-memory.config.ts"` | Q5.122 (a) |

```js
// eslint.config.js, apps.playground.specs, after `media` (line 96)
'export-memory': ['@playwright/test', 'node:fs', 'node:path', 'node:child_process'],
// eslint.config.js, apps.playground.configs, after 'playwright.benchmark.config' (line 102)
'playwright.export-memory.config': ['@playwright/test'],
```

**The new files, and the row that allows each.** Line numbers are those of `eslint.config.js` today.

| New file | Lint row | Typecheck | Run by |
|---|---|---|---|
| `engine` `src/render/frame-renderer.ts` | `engine`, 36; the catalog's isolation row (70) covers `src/catalog/` only | `include: ["src"]` | — |
| `media` `src/movie-writer.ts` | `media`, 38, with `mediabunny` | the same | — |
| `app-state` `src/export/*.ts`, seven files | `app-state`, 39 to 46; one entry point, so no isolation row | the same | — |
| the eight `*.test.ts` beside them | their package's row, `vitest` (76), and `platform/testing` (78 to 83) | `tsconfig.test.json` | `pnpm test` |
| playground `src/export*.ts`, `src/media-fixtures/read-movie.ts`, `src/media-fixtures/export-media.ts` | `source`, 90, and every entry point, 86 | `tsconfig.json` | — |
| playground `src/export-controller.test.ts`, `src/export-projects.test.ts` | `unitTest`, 91 | `tsconfig.test.json` | `pnpm test` |
| `tests/media/export.spec.ts` | `specs.media`, 96 | `tsconfig.test.json`, `tests/**/*.ts` | `pnpm test:golden`, project `media` |
| `tests/export-memory/export-memory.spec.ts` | **none; new row** | `tsconfig.test.json`, the same line | `pnpm measure:export` only |
| `playwright.export-memory.config.ts` | **none; new row** | **none; new line** | `pnpm measure:export` only |

The existing files that change (`index.ts` and `index.test.ts` of three packages, `store/state.ts`, `app.tsx`,
`app-session.ts`, `main.tsx`, and the comment on `tuning` in `media`'s `frame-source.ts`) need no row: their groups are
the same.

**Rules for the sessions.**

- **LR1 Nothing else is edited.** A session that meets another refusal stops and reports the file, the import, and the
  message. It does not widen a row, and it cannot switch a rule off: inline ESLint comments are ignored in packages and
  apps.
- **LR2 One commit.** The five edits, the memory run's configuration, and its spec land together, in the memory
  session. A file without its row fails `pnpm lint`, and also the lint test that reads every existing file
  (`package-boundary.test.ts`, line 1415).
- **LR3 Tests import no Node module.** In `engine`, `media`, and `app-state` every `node:` import is refused, in tests
  too. T114 and T115 therefore use what Node offers as globals.
- **LR4 The playground's unit tests** may not import `react` or `mediabunny`, and Node must be able to load what they
  test. So `export-controller.ts` and `export-projects.ts` import no React and nothing from `media-fixtures/`.
- **LR5 `export.spec.ts`** imports `@playwright/test`, `node:fs`, `node:path`, and `./playground`. It reaches the app
  through the hook, never by a path into `src/`: lint would let that pass, the test instructions forbid it.
- **LR6 Who imports Mediabunny.** Lint allows all of `media` and all of the playground's source. Two narrower
  conventions stand in architecture §4, kept by review. *In `media`,* only `mediabunny-input.ts`; `movie-writer.ts`
  becomes the second file, which is Q5.78 (a). *In the playground,* only files under `src/media-fixtures/`; the hook's
  `read` needs Mediabunny, so that part is a file there, `read-movie.ts`, as `audio-measure.ts` was in Phase 4.
- **LR7 The workers need no Vite change.** `new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' })`
  is found as the others are. The faulty worker gets its faults in `name`, which is not fixed text: Vite 8.3.8 accepts
  that if the options are written in place, with `type: 'module'` as plain text, as `media-jobs-check.ts` (line 154)
  does. The COOP and COEP headers already go out with every response.
- **LR8 The memory run's configuration** has one project, `export-memory`, with `testDir: './tests/export-memory'`,
  `workers: 1`, `channel: 'chrome'`, `headless: false`, and the base configuration's reporter and web server, as
  `playwright.benchmark.config.ts` has. It imports `@playwright/test` and `./playwright.config` only. The gate cannot
  start it by mistake: the gate's three projects look in `tests/golden/`, `tests/platform/`, and `tests/media/`.
- **LR9 The 75 lint cases (T120).**
  - *Added to four existing lists:* the new configuration may import `@playwright/test` (1); neither it nor a file of
    `tests/export-memory/` may import `mediabunny` (2 files, 12 import forms: 24); the configuration may import neither
    `react` nor `react-dom/client` (2), nor `node:fs`, `node:path`, or `node:zlib` (3).
  - *A new group for the folder:* its four specifiers in five import forms (20), and once each in `x.ts` and
    `nested/x.ts` (8); refused there: `node:os`, `node:zlib`, `node:fs/promises`, `child_process`, `node:Child_process`,
    `vitest`, `react`, and `vite` (8); and `node:child_process` refused in nine places outside it: `tests/export-memoryx/`,
    `tests/export-memory.spec.ts`, `tests/platform/`, the playground's source and unit tests, the new and the main
    Playwright configuration, `media`, and `app-state` (9).
  - All 75 gave the expected answer with the proposed rows.
- **LR10 The memory spec** takes `gotoWithRetry` and `closePage` from `../media/playground`; lint allows it, and a fourth
  copy of that helper is avoided. It opens its own persistent context, which takes the channel, `headless`, and the base
  address from the configuration (read in Playwright 1.65.1), and does not use the `page` fixture, which would start a
  second Chrome. It starts PowerShell with `execFile` and fixed arguments, not through a shell.
- **LR11 Its files.** `node:os` is refused, so the profile folder is not in Windows' temporary folder but in the test's
  output folder under `apps/playground/test-results/`, which Git, ESLint, and Prettier ignore. The spec deletes the
  profile at the end, since it holds the 600 MB movie. Every Playwright run first empties `test-results/`, so the table is
  copied into this document before the next run. The run uses port 4173, as the gate does, so the two never run at the
  same time.
- **LR12 The first `engine` session's throwaway page** (*D1*) is deleted before that session's commit and needs no
  configuration edit. It imports `@moviemaker/engine` by name: a path into the package is refused.

**Not edited, each checked.**

| File | Why nothing changes |
|---|---|
| `eslint.config.js`: `entryPoints`, `allowedImports`, `entryIsolation`, the test rows | no new entry point, package, or dependency |
| `tools/lint/workspace-configuration.test.ts` | it compares exports, dependencies, and folders, none of which change; it skips `node:` names, so the new row asks for no dependency |
| `tools/lint/eslint-config-files.test.ts` | no new ESLint configuration, no new ignored folder |
| root `tsconfig.json`, `tsconfig.base.json`, `tsconfig.tools.json`; every package's tsconfigs; the playground's `tsconfig.json` and `tsconfig.test.json` | the folders are included and the references exist; the DOM library is in the base |
| the packages' `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` | every import is declared; a script line does not touch the lockfile |
| `vitest.config.ts` | `src/**/*.test.{ts,tsx}` takes the new test files; a slow case gets its own time limit |
| `playwright.config.ts` | project `media` runs every spec of `tests/media/` but two named ones, so it takes `export.spec.ts`, headless and headed |
| `playwright.fixtures.config.ts`, `playwright.benchmark.config.ts` | each names its one spec |
| `vite.config.ts` | LR7 |
| `.github/workflows/ci.yml` | it runs `pnpm test:golden` with Google Chrome; the memory run is not part of CI. The job's limit is 30 minutes: Q5.118 (a) watches what the new spec adds |
| `.gitignore`, `.prettierignore` | `test-results/` is ignored by Git, and Prettier reads both files; the new code is formatted like the rest, with LF line endings |

**What lint and typecheck do not see,** and what does: a DOM global in the controller's files (XG1: T115); an internal
seam exported from a root (T116); the hook's or the faulty worker's name in a package (XG7: R); LR5's and LR6's
conventions (R).

**Documents that become stale,** for the Planner when the stage closes; none is a configuration file:

- architecture §4: the Mediabunny convention of `media`, the list of the playground's spec groups, and "the three
  Playwright configurations"; and §9, on who touches Mediabunny (Q5.78 (a));
- the test instructions: the spec groups, the folders and configurations, the shared helper, and the commands;
- `AGENTS.md`: *Definition of done* steps 3 and 4 and *Environment*, with the new command and the counts.

**Under other answers.** *Q5.117 (b) or (c):* none of the five edits, and T120 falls away. *Q5.122 (b):* no line in
`tsconfig.node.json`. *Q5.120 (c):* no `export-faults.worker.ts`. *Q5.78 (b) or (d), Q5.82 (c):* the edits listed in Q5.91's
*Options*.

### F. Sessions (accepted 2026-12-24)

Written under the recommended answers, as *B* to *E* are. A session is one Coder run. Long runs often ended without a
report in stages 5.1 and 5.2, so these are smaller: 23 sessions of work, C1 to C23, then the gate (C24), the memory run
(C25), its diagnosis (C26, added 2026-12-28), its new pass rule with one confirming run (C27, added 2026-12-28), the review (R), your two hand checks (H1, H2), and the closing of the documents (P). The plan is accepted and every
question answered (2026-12-24), so **no question holds up a session**. Q5.129, which the plan's review added and C9 needs
first, was answered on 2026-12-25, (a), and so was Q5.130, which C23 raised and C25 needs. The two tables at the end show which answer
each session builds on. The independent review of the plan, which had to come before C1, is done, and its findings are
repaired (the *Plan*'s status, above).

*Names used in the other parts:* the first `engine` session is C1 with C2; the `media` session C3; the worker sessions C7
and C8; the controller sessions C9 to C15; the playground sessions C16 to C18; the browser-tests sessions C19 to C22
(the first is C19, but the first speeds come from C1 and C4); the memory session C23, which builds the run, and C25,
which is the run.

**Rules for every session.**

- **One after another.** Never two runs at once. A documents run beside a Coder that uses a browser runs no command.
- **One local commit** each, `Phase 5 stage 5.3 Cn: …`, with the text given in the row. C1 commits nothing; C4 only if
  it finds a defect.
- **The checks before each commit,** each reported with what it printed: `pnpm format`, then `pnpm typecheck`,
  `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, and the whole of `pnpm test`. So every commit leaves
  the gate's Node half green, the exact export lists and the lint tests included. A unit test that fails only under
  load is run again alone, and both runs are reported.
- **Browser runs** are one spec at a time (`pnpm --filter @moviemaker/playground exec playwright test
  tests/media/<file> --project media`), as **smoke runs, not the gate**. They run as a background script that writes
  its output and then a `.done` file to `C:/tmp/c53-cn/`; the session reads the files, and never waits on a run in the
  foreground. Nothing may be left on port 4173 before or after. `pnpm test:golden` runs only in C24.
- **Notes as it goes** in `C:/tmp/c53-cn-notes.md`: files changed, tests added, checks and their output, and a last line
  `Committed: <hash>` or `Not committed: <what is missing>`. After a run that ends without a report, someone looks at
  the tree and the notes, and a finisher completes the row; it does not start again.
- **Splitting.** C9, C11, C12, C14, and C18 are the largest *(C18 added 2026-12-24, review B8)*. Such a session may stop at any point where all checks pass, commit
  what holds as `Cn (part 1)`, and say which T items are left, or for C18 which methods of *B8*'s list; the next run takes those only.
- **Every session stops and asks,** committing what holds, when: a rule of *C* cannot hold as written; a test can pass
  only if an assertion is weakened; it needs a file outside its list, a configuration edit outside C23, or a dependency;
  or a name of *B* has to change. The rows add their own conditions.
- **No push.** A push is a step of its own, on your instruction only (below).

**Done so far (2026-12-25; C1 to C24, all local, not pushed).** Each session's own result is the last line of its entry
below. Before each commit `pnpm format`, `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, and
the whole of `pnpm test` passed. `pnpm test:golden` and the headed run were C24's: the gate passed at `59e2fb2`.

| Commit | Session | `pnpm test` | New tests (planned) |
|---|---|---|---|
| none, as planned | C1 | — | — |
| `7e01d51` | C2 | 10 147 in 131 | 36 (36) |
| `327e53a` | C3 | 10 196 in 132 | 49 (44) |
| none, no defect found | C4 | — | — |
| `ede4477` | C5 | 10 232 in 134 | 36 (36) |
| `055e7d3` | C6 | 10 276 in 135 | 44 (33) |
| `021e204` | C7 | 10 313 in 136 | 37 (32) |
| `67fcd02` | C8 | 10 352 in 137 | 39 (31) |
| `38f0f87` | C9 | 10 430 in 138 | 78 (50) |
| `aab6de4` | C10 | 10 466 in 138 | 36 (23) |
| `6078991` | C11 | 10 513 in 138 | 47 (58) |
| `b033bf0` | C12 | 10 578 in 138 | 65 (65) |
| `cb4ee2f`, `711ecff` | C13, in two parts | 10 609, then 10 670 in 138 | 92 (91) |
| `cbe6f8c`, `8608a1d`, `a7d4802` | C14, in three parts | 10 691, 10 732, then 10 786 in 138 | 116 (117) |
| `f925ce5` | C15 | 10 793 in 138 | 7 (7) |
| `283df01` | C16 | 10 799 in 139 | 6 (5) |
| `228e047` | C17 | 10 809 in 140 | 10 (10) |
| `68c1eb6`, `7901e18` | C18, then a fix in `media` | 10 809, then 10 810 in 140 | none, as planned; 1 with the fix |
| `7e19b30` | C19 | 10 810 in 140 | in Chrome 12 (12) |
| `32e03a8` | C20 | 10 810 in 140 | in Chrome 10 (10) |
| `ec6a224` | C21 | 10 810 in 140 | in Chrome 15 (15) |
| `159c9cb` | C22 | 10 810 in 140 | in Chrome 4 (4) |
| `c0bce81` | C23 | 10 885 in 140 | 75 (75), and T151 outside the gate |
| `59e2fb2` | C24's remediation 1 | 10 885 in 140 | none: one helper of `export.spec.ts` |

The runs of C2, C3, C4, C7, and C8 ended without a report; a check of the tree by the Scout and a finisher completed each.
C10 and C11 needed finishers too. A run is cut off after about 10 minutes; from C12 on the brief gave each a limited budget and
asked it to commit a finished part early, and the runs reported.

**The order.**

```mermaid
flowchart LR
  C1[C1 Chrome probe] --> C2[C2 frame renderer] --> C3[C3 movie writer] --> C4[C4 first speeds]
  C4 --> C5[C5 settings, progress] --> C6[C6 preparation] --> C7[C7 encode loop] --> C8[C8 worker]
  C8 --> C9[C9 to C15 controller] --> C16[C16 to C18 playground, hook] --> C19[C19 to C22 Chrome tests]
  C19 --> C23[C23 memory test built] --> C24[C24 gate] --> C25[C25 memory run] --> C26[C26 diagnosis] --> C27[C27 new rule, one run] --> R[R review] --> H[H1, H2 user] --> P[P documents]
```

The arrows are the order of the runs. The real needs are fewer: C5 and C6 need nothing of C1 to C4; C7 needs C2's and
C3's types; C8 needs C7; C9 needs C5 and C6; C16 needs C15's exports; C18 needs C17; C23 needs C18 only.

**Part one: prove it, then the two packages.**

- **C1 Can Chrome do it? The riskiest fact, first.** No product code and **no commit.**
  - *Files:* none that stay. A throwaway page and worker in `apps/playground/` (`zz-export-probe*`), built to `C:/tmp`
    and served on port 4180, as in Phase 4 stage 4.3's C6. Deleted at the end; `git status` then shows nothing that was
    not there at the start; copies stay in
    `C:/tmp/c53-c1/` for C2 and C4.
  - *What it does,* in Google Chrome, headless (software) and headed (graphics card), with plain WebGL2 calls in a
    worker and nothing of ours: (1) draws on an `OffscreenCanvas` as the engine does: the context attributes of
    `packages/engine/src/backend/webgl2.ts` (`alpha`, `antialias`, `depth`, `stencil`, and `preserveDrawingBuffer` all
    false), drawn into a framebuffer and copied to the canvas with `blitFramebuffer`. It makes at least 8 frames, **each a
    different picture**, each `VideoFrame` in the same task as its drawing and **before** any `readPixels`, which could
    hide an unfinished drawing. At least 5 `VideoFrame`s stay open at once, as many as the encoder's queue and the loop
    can hold, and each is compared with its own picture only after the later ones were drawn, so that a frame that
    follows the canvas is seen *(2026-12-24, review B1)*. The same after one microtask and after one task, for the
    record; (2) encodes such frames
    with the settings of Q5.86 (a), 90 at 320 × 180 and 60 at 1920 × 1080, decodes them, and compares colours; (3) times
    both sizes. The record names Chrome's version and, in each mode, the graphics renderer that WebGL reports.
  - *Asked in passing, since the page is there:* whether 320 × 180 is accepted at level 4.0, whether an AAC encoder is
    there, whether `mp4a.40.42` is refused (T147), and whether headed Chrome grants the wake lock (T150).
  - ***Stops the stage*** if, in either mode, the `VideoFrame` cannot be made, is empty, or differs from `readPixels`
    of its own picture by more than 2 per channel, also after later ones were drawn, or if 1080p H.264 cannot be encoded from it. Nothing of C2 starts then: Q5.76 comes
    back to you with the measured cost of its answer (c). The other results are reported and change tests, not the
    design.
  - ***Done (2026-12-24, no commit): passed, no stop.*** Chrome 159.0.8154.59. In 24 cases (headless, headed, and in
    software; both sizes; four ways to time the frame) every `VideoFrame` had exactly the pixels of its own picture, largest
    difference 0, with 12 open at once and later ones drawn; a control frame made too late did differ. 1080p H.264 encodes
    from it: 60 frames in 0.95 s headless, 0.80 s headed, 4.1 s in software; colours at most 4 off. 320 × 180 is accepted at
    level 4.0, and AAC is there. **Three facts differ from the plan:** headless Google Chrome uses the Intel graphics card
    on this machine, so "headless (software)" needs `--disable-gpu`; `mp4a.40.42` is not refused (`mp4a.40.99` is: T147);
    headless Google Chrome grants the wake lock too (T150). Notes: `C:/tmp/c53-c1-notes.md`, copies in `C:/tmp/c53-c1/`.
- **C2 The frame renderer.** *Commit:* `C2: frame renderer in engine`.
  - *Files:* new `packages/engine/src/render/frame-renderer.ts`, `frame-renderer.test.ts`; `packages/engine/src/index.ts`,
    `index.test.ts`.
  - *Rules:* FR1 to FR9. *Tests:* T1 to T10 (36). *After it:* about 10 147 unit tests in 131 files.
  - *Also,* before the commit: the throwaway page again, now with `createFrameRenderer` against the engine worker's
    `capture`, four pictures (those of T1), headless and headed, then deleted (LR12). The four `VideoFrame`s stay open and
    are read after the last one was drawn *(2026-12-24, review B1)*.
  - *Stops if* a picture differs from `capture` by more than 2 per channel, or if `renderFrame` or another existing file
    of `engine` would have to change.
  - ***Done: `7e01d51` (2026-12-24, local).*** The four files, 36 tests; ten hand mutations, all killed. In Chrome 159 the four
    pictures in both sizes, headless, headed, and in software (24 cases), were identical to `capture`, largest difference 0,
    with four frames open and read last. `renderFrame` is unchanged; nothing departs from *B1*.
- **C3 The movie writer.** *Commit:* `C3: movie writer in media`.
  - *Files:* new `packages/media/src/movie-writer.ts`, `movie-writer.test.ts`; `packages/media/src/index.ts`,
    `index.test.ts` (the exact list, 12 names to 13).
  - *Rules:* MW1 to MW11 (MW10 and MW11 are first seen in C4). *Tests:* T11 to T21 (44). *After it:* about 10 191 in 132.
  - *Stops if* the types or the code of Mediabunny 1.66.5 contradict *B2* or *C*. Its tests run over a fake output, so how
    the library really behaves is first seen in C4 *(2026-12-24, review B11)*.
  - ***Done: `327e53a` (2026-12-24, local).*** The four files, 49 tests. 31 hand mutants: seven survived at first, six of
    them killed by five new cases and one changed one; the last (`cancel` after a finished movie) breaks no rule.
- **C4 The two joined, and the first speeds.** Normally **no commit.** *If a defect is found:* `C4: movie writer fixes`.
  - *Files:* `movie-writer.ts` and its test, or `frame-renderer.ts` and its test, only to fix a defect, each with a test.
    Otherwise a throwaway page and worker as in C1.
  - *What it does:* the real renderer and the real writer make small MP4 files in memory from stored fixture media (a
    photo with Pan & Zoom, a crossfade, a video) and a generated sound, headless and headed; it reads them back for
    MW10, MW11, and the colour difference of T123; and it times 90 frames at 320 × 180 and 60 at 1080p.
  - *Its result* is a table of speeds, and from it a forecast for `export.spec.ts` (D8) and for the 10-minute run. The
    Planner writes both into *D* before C17 fixes the lengths of the test movies.
  - *Stops if* the forecast for `export.spec.ts` is above 3 minutes headless (Q5.118 (a)), the 1080p case alone is above
    60 s (half its test's limit), a colour is off by more than 16, the sound is off by more than one frame, or Mediabunny
    behaves in a way that a rule of MW cannot hold with *(2026-12-24, review B11)*.
  - ***Done (2026-12-24, no commit): no defect, no stop.*** Real renderer, writer, and stored fixtures, in the three modes.
    MW10: 109 packets at exact times, key frames at 0 and 2 s. MW11: clicks heard 0.02 ms late, the sound 704 samples longer
    than given (at most 1 024 allowed). Blocks of at most 85 KB, one written over an earlier place; `bytes` was the file's
    length; `probeAsset` reads it. With a sink that never answers the writer took 19 to 24 frames, then waited. Colours at
    four places a picture were at most 6 off; some of those places may lie in the black bars, so C17 and C19 choose theirs
    inside the picture. Speeds and forecast: D13. It led to the new wording of MW2, MW9, T123, and T151 (K47). Notes:
    `C:/tmp/c53-c4-notes.md`, `C:/tmp/c53-c4/summary-condensed.txt`.

**Part two: `app-state` without the controller.** Nothing is exported from the root before C15.

- **C5 Settings and progress.** *Commit:* `C5: export settings and progress`.
  - *Files:* `packages/app-state/src/store/state.ts` (`DiagnosticKind` gains `'export'`, a change to stage 5.1's accepted
    *B1*), `src/index.test.ts` (that union only); new `src/export/export-settings.ts`, `progress.ts`,
    `export-settings.test.ts`, `progress.test.ts`.
  - *Rules:* SZ2, SZ3, SZ5, SZ7, PT1 to PT4. *Tests:* T22 to T29 (36). *After it:* about 10 227 in 134.
  - ***Done: `ede4477` (2026-12-24, local).*** The six files, 36 tests. Internal names beyond *B*: `exportSoundFrames` (SZ5),
    and in `progress.ts` `createProgressThrottle` and `createFrameProgress`. SZ2 rounds a side that is halfway up.
- **C6 Preparation.** *Commit:* `C6: probes and sound preparation for export`.
  - *Files:* new `src/export/preparation.ts`, `preparation.test.ts`, and `controller.ts`, which holds only the types that
    are needed so far (`ExportProblem`), until C9.
  - *Rules:* CH4 to CH6, PS1 to PS7, XG3. *Tests:* T30 to T38, T38a (33). *After it:* about 10 260 in 135.
  - ***Done: `055e7d3` (2026-12-24, local).*** The three files, 44 tests. Internal: `listProblems`, `startAssetCheck`,
    `soundsToPrepare`, `startSoundPreparation`. `controller.ts` holds `ExportProblem` only.
- **C7 The messages and the encode loop.** *Commit:* `C7: export messages and encode loop`.
  - *Files:* new `src/export/export-protocol.ts`, `encode-movie.ts`, `encode-movie.test.ts`; `controller.ts` (the type
    `ExportFailure` and its codes).
  - *Rules:* EL1 to EL11, SZ4, XG2. *Tests:* T39 to T50 (32). *After it:* about 10 292 in 136.
  - ***Done: `021e204` (2026-12-24, local).*** The four files, 37 tests: the 32, four for a failing writer, and one for EL9 (a
    stop that comes with the last frame), which a hand mutant showed to be missing; the 13 mutants are now all killed.
- **C8 The worker's side.** *Commit:* `C8: export worker`.
  - *Files:* new `src/export/export-worker.ts`, `export-worker.test.ts`; `export-protocol.ts` (the check of messages from
    the page); `packages/media/src/frame-source.ts`, the comment on `tuning` only (Q5.126 (a)).
  - *Rules:* WP1 to WP5, WP11. *Tests:* T51 to T57, T57a (31). *After it:* about 10 323 in 137.
  - ***Done: `67fcd02` (2026-12-24, local).*** The four files, 39 tests; in `frame-source.ts` only the comment. Internal:
    `readHostMessage` and `ExportWorkerInternals`. A mutant showed that no test covered a block the writer leaves open when it
    fails; one does now. The mutants still alive change nothing that can be seen.

**Part three: the controller, in seven steps.** All in `src/export/controller.ts` and `controller.test.ts`, so strictly in
this order. The whole notification model (NM) comes **first**, before the states that use it. Until C11 a run that gets
further than the code ends in a marked stub that fails it; no test asserts the stub, no app can reach it, and C11 removes
the last one.

- **C9 The machine and the check.** *Commit:* `C9: export controller, commands and notifications`.
  - *Files:* `controller.ts`; new `controller.test.ts`, with the fakes and the two helpers of D6.
  - *Builds:* the input queue, the rounds, subscribing, `start`, `cancel`, `dispose`, the refusals at once, `checking`,
    `problems`, and the one way out (EN1's shape, completed later).
  - *Rules:* CM1 to CM4, NM1 to NM13, CH1 to CH3, SZ1, SZ6. *Tests:* T58 to T62, T72, T74, T77 to T80, T83 (50). *After
    it:* about 10 402 in 138.
  - *Stops if* any part of NM needs an exception. In stage 5.2 each exception led to another review round.
  - ***Done: `38f0f87` (2026-12-25, local).*** The two files, 78 tests; CH1, CH3, CH5, and CH7 are covered here already. Of 46
    hand mutants four survived and were judged to change nothing. *Departure:* a `start` after `dispose` answers `disposed`
    even while the run is still ending: CM1's order and CM10, over NM1's "`busy` while a run goes on" (K48).
- **C10 The file, the lock, the sound.** *Commit:* `C10: export controller, file, lock, and sound`.
  - *Files:* `controller.ts`, `controller.test.ts`.
  - *Rules:* CH7, CM6, EF1 to EF3, EF9, KH1 to KH4, DX4. *Tests:* T64, T85, T87, T88, T93, T96, T113 (23). *After it:* about
    10 425.
  - ***Done: `aab6de4` (2026-12-25, local).*** The two files, 36 tests. The marked stub moved to after the lock's answer; C11
    removed it.
- **C11 The worker and a finished movie.** *Commit:* `C11: export controller, encoding to the finished file`.
  - *Files:* `controller.ts`, `controller.test.ts`, `export-protocol.ts` (the check of messages from the worker).
  - *Rules:* WP6 to WP10, EF4 to EF6, CH8, CM5, PT5. *Tests:* T63, T65, T66, T82, T84, T86, T89 to T91, T94, T95, T97 to
    T99, T101, T102 (58). *After it:* about 10 483.
  - ***Done: `6078991` (2026-12-25, local).*** The three files, 47 tests; the last stub is gone. A `finished` or `stopped` that
    came out of its place left the page waiting for the worker; mended before the commit.
- **C12 Cancel anywhere, and the watchdog.** *Commit:* `C12: export controller, cancel and watchdog`.
  - *Files:* `controller.ts`, `controller.test.ts`.
  - *Rules:* CM7 to CM11, EF7, WD1 to WD6, EN2, EN4, EN5. *Tests:* T67, T68, T92, T93a, T96a, T100, T103 to T105, T108 (65).
    *After it:* about 10 548.
  - ***Done: `b033bf0` (2026-12-25, local).*** The two files, 65 tests; ten hand mutants, all killed.
- **C13 Every way out.** *Commit:* `C13: export controller, every ending`.
  - *Files:* the same two.
  - *Rules:* EN1, EN3, EN6, EN7, EF8, DX1 to DX3, DX5. *Tests:* T106, T107, T109, T109a, T111, T112 (91, mostly tables). *After it:*
    about 10 639.
  - ***Done: `cb4ee2f` and `711ecff` (2026-12-25, local).*** The two files, 92 tests. **One defect, mended:** DX3 was missing,
    and the worker's `gap` was ignored. The diagnostic of an unreadable asset has the asset's ID in its key. *Departure:* T106's
    five `dispose` rows assert that a new `start` is refused `disposed`, since no export can follow a `dispose` (K48).
- **C14 Orders and listeners.** *Commit:* `C14: export controller, races and listeners`.
  - *Files:* the same two. No new rule: it attacks NM and EN as C9 to C13 built them.
  - *Tests:* T69 to T71, T73, T75, T76, T110 (117, tables). *After it:* about 10 756.
  - *Stops if* a failure cannot be mended within *C*'s rules; it reports the order of events that shows it.
  - ***Done: `cbe6f8c`, `8608a1d`, and `a7d4802` (2026-12-25, local).*** Only `controller.test.ts`, 116 tests; no defect of the
    controller. *Departures:* T69 has 16 cases, not 20; T71 has no late `open` during the next run; at one await of T110 the
    third cause is a failing `close` (K48). Two mutants survive, the guards of `onPrepared` and of the asset check; both are
    believed redundant, which was not tested again.
- **C15 The random walk, both sides joined, the public names.** *Commit:* `C15: export controller, random runs and root
  exports`.
  - *Files:* the same two; `packages/app-state/src/index.ts`, `src/index.test.ts` (15 values to 18, 17 types). Fixes of
    what the walk finds may also touch the other files of `src/export/`, each with a test of its own.
  - *Rules:* NM14, XG1. *Tests:* T81, T114 to T116 (7). *After it:* about 10 763.
  - ***Done: `f925ce5` (2026-12-25, local).*** `controller.test.ts`, `index.ts`, and `index.test.ts`, 7 tests. The walk found
    nothing to mend. The root now exports `createExportController`, `startExportWorker`, and `EXPORT_SETTINGS_1080P`, with
    their types.

**Part four: the playground.**

- **C16 The wiring and the buttons.** *Commit:* `C16: playground export`.
  - *Files:* new `apps/playground/src/export.worker.ts`, `export-controller.ts`, `export-controller.test.ts`;
    `app-session.ts`, `app.tsx` (*Export movie*, with the real 1080p settings, *Cancel export*, and *Save exported file*).
  - *How they meet:* `app.tsx` passes `startBrowserExport` a function that pauses the playback controller shown at that
    moment, so `app-session.ts` does not import `playback-hook.ts`; `PlaygroundExport.close()` ends the three parts in
    XG6's order, and nothing calls it while the page closes (Q5.127 (a)). `app-session.ts` makes the page's `soundSource`.
  - *Rules:* XG5, XG6. *Tests:* T117, T118 (5). *After it:* about 10 798 in 139.
  - *Also:* the size of the worker's bundle, from `vite build` (Q5.82; *A6*, risk 7), and `playback-controller.spec.ts` as
    a smoke run, since the page changed.
  - *Stops if* the worker's bundle holds React, or the build fails on the new worker.
  - ***Done: `283df01` (2026-12-25, local).*** 6 tests. The worker's bundle is 580 kB, without React. *Departure:* the page's
    export status is a plain `<p>`, not `role="status"`, because existing specs call `getByRole('status')` and allow one only.
- **C17 The test movies and the reader.** *Commit:* `C17: export test projects`.
  - *Files:* new `apps/playground/src/export-projects.ts`, `export-projects.test.ts`, `media-fixtures/read-movie.ts`,
    `media-fixtures/export-media.ts`.
  - *Tests:* T119 (10). *After it:* about 10 808 in 140. Lengths as D8 has them (C4 changes none, D13).
  - *Also:* `export-media.ts` makes the pictures of 'long' *(2026-12-24, review B4)*: the 1080p video with
    `makeBenchVideo` (`bench-video.ts`, unchanged), and 24 photos, each different, drawn on a canvas of 4000 × 3000
    and saved as JPEG. No Node test can run it, since it needs a canvas and an encoder; C18 runs it first.
  - ***Done: `228e047` (2026-12-25, local).*** 10 tests. The movie 'full' cannot be longer than 3 s.
- **C18 The test hook.** *Commit:* `C18: export test hook`.
  - *Files:* new `apps/playground/src/export-hook.ts`, `export-faults.worker.ts`; `app.tsx`, `main.tsx` (only to install the
    hook, with the page's audio parts from `app.tsx`, as `installPlaybackHook` gets them; *2026-12-24, review B13*).
  - *Rule:* XG7. *Tests:* none; every method of B8's list is there, `endPage` included, but for the four that no case
    uses. The faulty worker makes its own frame source with WP11's limit.
  - *May also mend,* for a defect only, `export-projects.ts`, `read-movie.ts`, and `export-media.ts`, which run in Chrome
    here for the first time.
  - *Also:* one real export through the hook in Chrome, headless, read back; the lines for H1 and H2 are written, tried on
    the dev server, and reported word for word.
  - *Stops if* `previewColours` needs a change to `engine-view.tsx` or `engine.worker.ts`.
  - ***Done: `68c1eb6`, then the fix `7901e18` (2026-12-25, local).*** All 41 methods of *B8*, and the faulty worker. **The first
    real export in Chrome found a defect that every Node test had missed:** each export ended `worker-failed`, because
    `media`'s movie writer read `block.byteLength` after the sink had transferred the buffer, when it is 0. The writer now
    counts first, with a regression test. The fakes in Node did not detach a transferred buffer.

**Part five: the tests in Chrome.** All four in `apps/playground/tests/media/export.spec.ts`. Each may also mend a defect in
`export-hook.ts`, `export-faults.worker.ts`, `export-projects.ts`, or `read-movie.ts`. A **new** hook method, or a defect
in a package, stops the session (stage 5.2's C13 met the first).

- **C19 Finished exports.** *Commit:* `C19: export specs, finished files`. *Files:* new `export.spec.ts`. *Tests:* T121 to T125, T125a, T126 to T131
  (12). *Listed after it:* 325. It reports the time of its cases and a new forecast for all 41. *Stops if* a colour is off
  by more than 16 (T123), or the forecast is above 3 minutes headless.
  - ***Done: `7e19b30` (2026-12-25, local).*** 12 cases, about 20 s headless. The video's codec reads `avc1.64000d` at
    320 × 180 and `avc1.640028` at 1080p. *Departure:* T123's fourth place is a point of the ring (K49); the limit stays 16.
- **C20 Cancels.** *Commit:* `C20: export specs, cancels`. *Tests:* T132, T132a, T133 to T138, T138a, T139 (10);
  *rule:* EN8. *Listed:* 335.
  - ***Done: `32e03a8` (2026-12-25, local).*** The file has 22 cases. *Departures:* T135 holds a later write, since Chrome's
    first is a header of 44 bytes during `encoding`; the second photo is frame request 2 (K49).
- **C21 Faults.** *Commit:* `C21: export specs, faults`. *Tests:* T140 to T148 (15). *Listed:* 350.
  - ***Done: `ec6a224` (2026-12-25, local).*** The file has 37 cases. *Departure:* T145 with consent expects the diagnostic
    `sound-missing`, which replaces `sound-not-prepared` under the same key (DX3; K49).
- **C22 Listeners and the lock.** *Commit:* `C22: export specs, listeners and lock`. *Tests:* T149, T150 (4). *Listed:* 354
  (90 + 22 + 242). It then runs the whole file twice, headless and headed with `--workers=2`, and reports both times.
  *Stops if* the headless time is above 3 minutes, or the headed run does not say `wake lock: granted`.
  - ***Done: `159c9cb` (2026-12-25, local).*** All 41 cases pass, headless in 80 s and headed in 78 s. The wake lock was granted
    in both, so T150's *Lock refused* half never runs in Chrome (K47).
- **C23 The memory test, built.** *Commit:* `C23: export memory run`. **The only session that edits configuration,** in one
  commit (LR2), as approved by Q5.117 (a) and Q5.122 (a).
  - *Files:* new `apps/playground/playwright.export-memory.config.ts`, `tests/export-memory/export-memory.spec.ts`;
    `eslint.config.js`, `tools/lint/package-boundary.test.ts`, `apps/playground/package.json`, `package.json`,
    `apps/playground/tsconfig.node.json`, each exactly as in *E*.
  - *Tests:* T120 (75); T151 is written here and run in C25. *After it:* about 10 883 in 140.
  - *May also mend,* for a defect only, `export-projects.ts`, `export-hook.ts`, `read-movie.ts`, or `export-media.ts`, since this is the first
    session that exports the 'long' movie: in a commit of its own, `C23: export test fixes`, **before** the
    configuration commit, which stays the only one with configuration in it.
  - *Also:* one short try with a 2-minute movie (`MOVIEMAKER_EXPORT_MINUTES=2`). It must end as "too short to judge", and its table shows that the process list is read, how much the number swings, and whether memory plainly grows.
    Its speed sets the default length of T151, never below 10 minutes and long enough for 5 minutes of encoding, before the
    configuration commit *(2026-12-24, review B5)*. C4 forecasts 5.4 to 5.9 minutes of encoding for 10 minutes of movie, close to
    the limit, so the default comes from this measurement, with some room *(2026-12-24, C4)*. The pass limit stays 100 MB.
  - *Stops if* Chrome's processes do not show as one tree, the number swings by more than 100 MB, or it already grows with
    the file.
  - ***Done: `c0bce81` (2026-12-25, local), and its stop condition fired: Q5.130, answered the same day, (a).*** The five approved configuration edits, 75
    lint cases, 354 browser tests listed. The processes show as one tree. *Departure:* with a fresh profile this machine's
    Chrome, which is managed, shows its profile picker, and Playwright's persistent context times out; the spec starts
    Chrome itself with a temporary `--user-data-dir` and joins it over the DevTools protocol (K49).
    *The 2-minute try,* "too short to judge" as expected:

    | Measured | Value |
    |---|---|
    | Encoding | 1.50 minutes, about 40 frames a second |
    | File | 85 MB, 3 600 video packets |
    | Highest value | 1 758.8 MB |
    | Second minute, last minute (means) | 1 499.6 MB, 1 511.7 MB: 12.1 MB more |
    | Swing within a minute | **421.9 MB** in single values, over the 100 MB of the stop condition as it was then read; since Q5.130 (a) it applies to the means |

    With 1.5 minutes of encoding the two minutes overlap, so the 12.1 MB say little. At this speed 10 minutes of movie
    encode in about 7.5 minutes, so the default stays 10.

**Part six: verification.**

- **C24 The gate.** One Coder, alone, on C23's commit; **it owns the definition-of-done gate**, and nobody else runs it.
  Background scripts to `C:/tmp/c53-gate/`, with a report file. No commit, no fix.
  - *Runs:* `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, `pnpm format:check`, `pnpm test`; `playwright test
    --list`; `pnpm test:golden` headless; then the headed run of the three projects with `--workers=2`.
  - *Expects:* about 10 883 unit tests in 140 files; 354 listed; 352 passed and 2 skipped (the phone cases) in both browser
    runs; `wake lock: granted` in the headed one.
  - *A failure* of a known flake (AGENTS.md, step 4) is run again alone, both runs reported. A failing case of
    `export.spec.ts` is not a known flake: the gate has failed, and remediation begins.
  - ***First run: failed, at `c0bce81` (2026-12-25).*** Headless, T122 said "no H.264 encoder": the test read an encoder check
    that had timed out (`unknown`) as a missing encoder. All else passed. *Remediation 1,* `59e2fb2`, the spec only:
    `needEncoders` asks up to 3 times while the answer is `unknown`, and fails on every system if it stays so. That is
    stricter than before, when Linux skipped the case.
  - ***Second run: passed, at `59e2fb2` (2026-12-25), the gate of record*** (`C:/tmp/c53-gate2/`). `pnpm typecheck`,
    `pnpm exec tsc -b --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 10 885 in 140 files; 354 listed.
    Headless 350 passed, 2 skipped, 2 failed: T91's edit window (`playback-controller.spec.ts` :614), a known load flake, and its
    cascade (:1065); that file run again alone, 19 passed. Headed 352 passed, 2 skipped, `wake lock: granted`.
- **C25 The memory run.** The same commit, after the gate. `pnpm measure:export`, once, as a background script; nothing else
  runs. *Test:* T151. The table is copied out before anything else starts (LR11). No commit. *Stops if* it fails or the
  noise is above 100 MB, in the means of the minutes, not in single values *(2026-12-25, Q5.130 (a))*.
  - ***Failed (2026-12-25), and its stop condition fired: Q5.131, answered 2026-12-28, (a).*** Run once, headed Google Chrome, 10 minutes of
    movie, the code of `59e2fb2`; exit 1. The export itself ended well (`done`). The table of single values is
    `C:/tmp/c53-c25/export-memory.md`; Chrome's version was not recorded.

    | Measured | Value |
    |---|---|
    | Growth, last minute over second (means) | **203.1 MB**, limit 100: 1 591.2 MB to 1 794.3 MB |
    | Highest value | 1 911.7 MB, at 312 s |
    | Encoding | 8.47 minutes, 99 samples |
    | File | 436.2 MB, 18 000 video packets, 1 finished file |
    | Swing of single values | 281.2 MB in the second minute, 321.2 MB in the last |

    | Minute of encoding | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 (partial, 6 samples) |
    |---|---|---|---|---|---|---|---|---|---|
    | Mean, MB | 1 582.7 | 1 591.2 | 1 642.5 | 1 671.6 | 1 723.1 | 1 776.1 | 1 763.9 | 1 757.5 | 1 831.4 |

    The means are not noisy: 6 to 53 MB from one minute to the next, 74 MB to the partial one. They rise by about 185 MB
    from minute 2 to minute 6, then stay about flat through minute 8. **The cause is unknown:** a slow leak, or a plateau not
    yet reached. The run records only the sum of all processes, so it does not say which one grows.
- **C26 The diagnosis of C25's failure** (Q5.131 (a)). *(Planned 2026-12-28; approved by the user the same day, "I approve C26": the two 30-minute runs, the sorting numbers (not a pass rule), and no new full gate for its commit. Run the same day: the result is the last bullet.)* *Commit:*
  `Phase 5 stage 5.3 C26: memory per process`. A diagnosis, not a remediation round: it decides neither pass nor fail.
  - *Files:* `apps/playground/tests/export-memory/export-memory.spec.ts` only. It **reports more**; T151's pass rule, the
    100 MB, the 5 minutes, the 2-hour limit, the default of 10 minutes, and every assertion stay as they are. No
    configuration, no new import, no dependency: the imports it has are enough.
  - *The movie:* `MOVIEMAKER_EXPORT_MINUTES=30`, **two runs**, the same commit. At C25's speed (35 frames a second)
    54 000 frames encode in about 25.5 minutes; the file is about 1.3 GB. *Checked in the code:* the variable takes any whole
    number from 1; the 'long' movie repeats its video and 24 photos to any length; the test's limit is 2 hours and the
    Playwright configurations set no shorter one; the file stays under 4 GiB (I2). 503 GB of the disk are free, and the spec
    deletes the profile with the movie.
  - *Why 30 minutes:* the pictures repeat after 56 s of movie, so no new picture comes after the first minute of encoding.
    C25's rise, about 46 MB a minute from minute 2 to 6, would add some 700 MB between minutes 6 to 10 and 21 to 25 if it
    went on; a plateau adds about nothing. Two runs, because one can mislead.
  - *Recorded, in the same `export-memory.md`:* Chrome's version (`browser.version()`); C25's table, unchanged; for every
    reading, the private memory of each process; and the mean of each minute of encoding, for each process and for the sum.
    The PowerShell script already reads `Win32_Process` every 5 s; it now also prints a line per process: its number, its
    `PrivatePageCount`, and its kind, from `--type=` and `--utility-sub-type=` in its command line (none: the browser
    process). *Tried 2026-12-28 on a running Chrome: all of these can be read.* The command line itself is not written down.
    The file is also written once a minute during the run, so a run that breaks off keeps its readings.
  - *How it is read,* for each process and the sum, from the means of minutes 6 to 10, 11 to 15, 16 to 20, and 21 to the end.
    These numbers only sort the result; they are no pass rule.

    | In both runs | Conclusion |
    |---|---|
    | The same kind of process rises at every step, 100 MB or more in all, and its last step is at least half its first | **A leak,** in that process |
    | For the sum and every process, the last three means lie within 50 MB | **A plateau.** A leak under about 5 MB a minute could still hide |
    | Anything else, or the runs disagree | **Still unknown** |

    The process says where to look first, not what the cause is. Expected, not checked: the page's renderer holds the page, the
    export worker, and the sound; the graphics process the pictures and, if the hardware is used, the video encoder and
    decoder; the browser process and the storage service the writing of the file. T151's own verdict on a 30-minute run is
    noted, but C25 stays the run of record.
  - *Four runs of an agent,* since the export outlasts one; notes in `C:/tmp/c53-c26-notes.md`, the rest in `C:/tmp/c53-c26/`:
    1. *Coder.* First of all copies C25's `apps/playground/test-results/export-memory.md` to `C:/tmp/c53-c25/` (create it;
       the next Playwright run deletes the original). Edits the spec; the checks before a commit; a 2-minute try in the
       background, which must end as "too short to judge" with the new tables filled; its table to `try.md`; the commit.
    2. *Coder.* Checks that port 4173 is free, starts a background script that outlives the agent's run (`pnpm
       measure:export`, then the table copied to `run-1.md`, then `run-1.done` with the exit code), sees the first readings
       in the table, and **ends without waiting.**
    3. *Coder,* once `run-1.done` exists: checks `run-1.md`, then starts run 2 in the same way, and ends.
    4. *Coder,* once `run-2.done` exists: works out the means above, and reports both runs and the conclusion.

    Each long run takes about 27 minutes. Meanwhile nothing else uses port 4173 or loads the computer; leave the test's
    window uncovered and the computer awake. Exit 1 is no fault if the export is `done` and only the growth is over 100 MB.
  - *Stops and asks if* another file, a configuration edit, or a changed assertion is needed; the try's new tables are empty
    or their sum differs from the old number; or an export does not end as `done`. No run is repeated without your word.
  - *After it,* the Recorder writes the results into this document only (not `AGENTS.md`, not the roadmap). **Then you
    decide:** a fix, or (b) or (c) of Q5.131 with evidence. The gate (C24) is not run again for C26: its browser runs do not
    include this spec, and its Node half passes before the commit.
  - ***Run (2026-12-28): the sorting table says "still unknown".*** *Commit* `a8db8a5`, local, not pushed (`12215bb` before it
    holds the plan's text, its approval, and CI green on `beb3e08`); the spec reports more (Chrome's version, each process's
    private memory and kind at every reading, minute means per process and kind, a count of readings whose per-process sum
    differs from the old sum, the file rewritten each minute); the pass rule, the 100 MB, the assertions, the configuration,
    and the imports are unchanged. Before the commit: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, and
    `pnpm format:check` exit 0; `pnpm test` 10 885 in 140 files; a 2-minute try ended as "too short to judge" with the new
    tables filled. Two runs of 30 minutes of movie, headed Google Chrome 159.0.8154.113, tables in `C:/tmp/c53-c26/run-1.md`
    and `run-2.md` (not permanent; the numbers that matter are here). Both ended `done` with one finished file and 54 000
    video packets, and the per-process sum equalled the old sum at every reading (299 and 259 readings, 0 differing).

    | Measured | Run 1 | Run 2 |
    |---|---|---|
    | Exit | 0 | 1 (growth only) |
    | Encoding | 24.79 minutes | 21.45 minutes |
    | Highest value | 1 791.8 MB | 1 928.3 MB |
    | Mean, second minute / last minute | 1 529.7 / 1 589.6 MB | 1 568.0 / 1 697.8 MB |
    | Growth, last minute over second | **59.9 MB** (within 100) | **129.8 MB** (limit 100) |
    | File | 1 309.1 MB | 1 309.8 MB |

    Means of the windows, MB, weighted by sample (the sorting numbers of the plan, no pass rule):

    | Process | Run | Minutes 6 to 10 | 11 to 15 | 16 to 20 | 21 to end |
    |---|---|---|---|---|---|
    | Sum | 1 | 1 574.9 | 1 567.3 | 1 580.1 | 1 575.8 |
    | Sum | 2 | 1 720.8 | 1 752.4 | 1 754.3 | 1 703.9 |
    | gpu-process | 1 | 1 197.0 | 1 187.2 | 1 195.2 | 1 190.8 |
    | gpu-process | 2 | 1 306.3 | 1 335.1 | 1 328.7 | 1 281.1 |
    | Renderers (summed; 7 in run 1, 8 in run 2) | 1 | 274.4 | 276.4 | 281.4 | 281.3 |
    | Renderers (summed; 7 in run 1, 8 in run 2) | 2 | 310.0 | 312.6 | 320.6 | 317.9 |

    The browser process (about 73 MB), the network service (about 15.5), the storage service (about 11), and the crashpad
    handler (about 4.7) are flat in both runs.

    **By the plan's reading rule: still unknown.** *No leak:* in neither run does a kind rise at every step, or by 100 MB in
    all. *Plateau:* run 1 meets it (the last three means of the sum lie within 12.8 MB); run 2 does not (50.45 MB on the sum,
    53.9 MB on the gpu-process, limit 50), and only because its last window is **lower**, not higher, than the one before.
    - *Observations, not conclusions:* C25's rise from minute 2 to minute 6 did not go on after minute 6 in either run (the
      slope from minute 6 on is +0.41 MB a minute in run 1 and +1.18 in run 2, while a single reading's standard deviation is
      78 and 103 MB); run 2 did rise from 1 568.0 in minute 2 to 1 746.0 in minute 5. Run 2 sits about 150 MB above run 1,
      nearly all in the gpu-process. The renderer that holds the page rises by about 6 to 9 MB between the windows of
      minutes 6 to 10 and 16 to 20 in both runs. The last reading of each run, at the end of encoding, drops sharply and
      lowers the last window and the last minute. The computer's other load was not measured.
    - *State:* the criterion "Memory stays flat" is still not met, and C25 stays the run of record. No pass rule or limit
      changed. **The user decides** (Q5.131): a fix, or (b) or (c) with this evidence; not yet taken. No new question is added.
      R, H1, H2, and P are not started. *(Decided later the same day: (b), session C27.)*
- **C27 The new pass rule, and one confirming run** (Q5.131 (b)). *(Planned 2026-12-28, on the user's decision; run the same day: the result is the last bullet.)*
  *Commit:* `Phase 5 stage 5.3 C27: memory pass rule from minute 6`. A change the user decided, not one of the two
  remediation rounds.
  - *Files:* `apps/playground/tests/export-memory/export-memory.spec.ts` only. No configuration, no new import.
  - *The change,* as *D9* now says: the growth is the last minute's mean over the **sixth** minute's (5:00 to 6:00 of
    `encoding`), in the assertion and in the lines and messages that name the second; the default is **30** minutes, with its
    comment; too short to judge under **9** minutes of `encoding`, still checked before the growth. Unchanged: the 100 MB, how
    the last minute is taken, the readings, the tables, the other assertions, and the 2-hour limit. The table still shows
    minute 2, so the old number can be worked out.
  - *Three runs of an agent;* notes in `C:/tmp/c53-c27-notes.md`, the rest in `C:/tmp/c53-c27/`:
    1. *Coder.* The edit; the checks before a commit; a try with `MOVIEMAKER_EXPORT_MINUTES=2` in the background, which must
       end as "too short to judge", its table copied to `try.md`; the commit.
    2. *Coder.* Checks that port 4173 is free and `MOVIEMAKER_EXPORT_MINUTES` is not set, starts a background script that
       outlives the agent's run (`pnpm measure:export`, then the table copied to `run.md`, then `run.done` with the exit
       code), sees the first readings, and **ends without waiting.**
    3. *Coder,* once `run.done` exists: reports `run.md`: Chrome's version, the outcome, the packets and files, the length of
       `encoding`, the two means and the growth, the means of all minutes, and the exit code.

    During the run nothing else uses port 4173 or loads the computer; the test's window stays uncovered and the computer awake.
  - *The result counts:* this run is **the run of record** for "Memory stays flat", whatever it says. If it passes, the
    criterion is met, by a rule chosen after the data (§5), and R follows.
  - *Stops and asks if* the run fails in any way, the noise is above 100 MB in the means of the minutes (Q5.130 (a)), another
    file or assertion has to change, or the try ends otherwise. **No repeat without the user's word.**
  - *The gate (C24) is not run again for C27:* its browser runs do not include this spec, its Node half passes before the
    commit, and R1 runs the gate headless on the new commit anyway. *After it* the Recorder writes the result into this
    document only.
  - ***Run (2026-12-28): passed, and it is the run of record.*** *Commit* `c277d02`, local, not pushed (`54bdc63` before it
    holds the documents); the spec only: 1 file, 12 insertions, 9 deletions. Before the commit (reported): `pnpm format`,
    `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` 10 885 in 140 files;
    a 2-minute try ended as "too short to judge" (its table: encoding 1.09 minutes, 14 samples, sixth minute `NaN`). The
    confirming run: `pnpm measure:export`, the default of 30 minutes of movie, started 2026-12-28 13:19:17, headed Google
    Chrome 159.0.8154.113, **exit 0** (`1 passed (22.6m)`). Tables in `C:/tmp/c53-c27/run-1.md` and `run-1.log` (not permanent;
    the numbers that matter are here). The Recorder read both files.

    | Measured | Value |
    |---|---|
    | Outcome | `done` |
    | Encoding | 22.04 minutes, 265 samples |
    | Highest value | 1 885.5 MB, at 160 s |
    | Mean, sixth minute (baseline) | 1 646.9 MB (swing of single values 286.3 MB) |
    | Mean, last minute | 1 592.0 MB (swing 175.4 MB) |
    | Growth, last minute over sixth | **−54.8 MB** (limit 100): the last minute is lower |
    | *Old rule, for comparison:* mean of the second minute; growth | 1 590.5 MB; +1.5 MB (the old rule would have passed this run too) |
    | File | 1 309.1 MB, 54 000 video packets, 1 finished file |
    | Per-process sum against the old sum | differs in 0 of 266 readings |
    | Processes | 1 browser process, 21 in all at the first reading; 16 from the 15th second; 12 at the end |

    The last minute (60 s before the last reading) is not the table's 22nd minute, which has the mean 1 606.1 MB; the 23rd is
    one sample (1 504.0 MB), not compared.

    | Minute of encoding | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 |
    |---|---|---|---|---|---|---|---|---|---|---|---|
    | Mean, MB | 1 610.6 | 1 590.5 | 1 662.6 | 1 630.7 | 1 633.7 | **1 646.9** | 1 658.4 | 1 660.7 | 1 704.8 | 1 690.2 | 1 649.0 |

    | Minute of encoding | 12 | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20 | 21 | 22 |
    |---|---|---|---|---|---|---|---|---|---|---|---|
    | Mean, MB | 1 592.9 | 1 610.2 | 1 619.1 | 1 598.5 | 1 584.7 | 1 636.3 | 1 640.3 | 1 688.1 | 1 645.9 | 1 596.6 | 1 606.1 |

    - *Observations, not conclusions:* there is no rise: after minute 3 the means stay between 1 584.7 and 1 704.8 MB, with no
      trend (minute 22 is 1 606.1, 40.8 MB below minute 6). The graphics process is most of it, 1 187 to 1 298 MB a minute;
      the renderers together 263 to 300 MB; the browser process about 72 MB; the others flat. A short-lived process (number
      33864, kind `other`, 208.2 MB) is in minute 3 only; minute 3's mean is 72.1 MB above minute 2's.
    - *Noise (Q5.130 (a)):* read as the change from one full minute's mean to the next, it is at most 72.1 MB (minutes 2 to 3,
      the short-lived process) and otherwise at most 56.1 MB, so the stop did not fire; the range of all 22 full minutes is
      120.1 MB (1 584.7 to 1 704.8), which Q5.130 (a) does not say how to read (not decided here).
    - *History kept:* C25 failed under the old rule (+203.1 MB); C26's two runs gave +59.9 and +129.8 MB under it and were
      "still unknown"; this run would have given +1.5 MB under it and gives −54.8 MB under the new one. The new rule was chosen
      after the data and can miss a leak of up to 5 to 6.5 MB a minute (§5, Q5.131); this run does not test that.
    - *State:* **the criterion "Memory stays flat" is met under the rule changed on 2026-12-28** (Q5.131 (b)); this run is the
      run of record. No question is added. R, H1, H2, and P are not started. The stage is not marked Complete.
- **R The review,** by the Reviewer, in a fresh clone of C27's commit *(2026-12-28; it was the gate's commit)*, C27's change included. *D11* in full; fault injection and mutation are
  not optional, since in stages 5.1 and 5.2 they found defects after a green gate. Four runs, each with its own findings
  file `C:/tmp/r53-*.md`:
  - *R1* `pnpm install`, the gate headless, and the reading: DX5, XG2, XG4, XG7, LR5, LR6, that nothing calls `PlaygroundExport.close()` while the
    page closes (Q5.127 (a)), and `git diff --stat` against the
    lists above.
  - *R2* orders of events and faults, in Node, with a program of the Reviewer's own.
  - *R3* the mutations, in Node. A survivor is reported, never explained away.
  - *R4* Chrome: the crashes, with any `.crswap` file reported apart; a cancel by hand while `checking` and during the
    `finishing` of a long movie; the second tab, the graphics process ended, T150 headed, T151, and the "keep every block"
    mutation, which T151 must catch.
  - **R's result *(2026-12-28; recorded by the Recorder from the Reviewer's findings files `C:/tmp/r53-R1.md` to `r53-R5.md` and the
    Coder's `r53-fix-notes.md`; `C:/tmp` is not permanent, so the numbers are here)*.** R ran on `c277d02` in the four runs above and a
    fifth, R5, a review of the remediation. **Hard findings H1 to H6 (not the hand checks H1 and H2 below) and judgement calls J1 to J14 were found; the remediation
    mended most, and R5 found two hard violations in it: the work stops for the user's decision (below).**
    - *R1 (clone, gate headless, reading):* `pnpm install` and the Node checks passed; `pnpm test` 10 885 in 140 files. The
      golden run, headless: 351 passed, 2 skipped, **1 failed, T134** (`export.spec.ts`:657: the cancel answered `cancelled` in
      22 ms where the case expected at least 1 500 ms; the case's loop took a slow worker for a stuck one); T134 alone passed,
      and 5 runs of 5 passed, and `export.spec.ts` alone 41 passed. Read and found right: C27's memory spec against D9 (the sixth
      minute as baseline, the last 60 s, 100 MB, 30 minutes by default, a 9-minute floor, 1 800 packets a minute, one file), XG2,
      XG4, LR5, LR6, XG7, and Q5.127 (a) (the only caller of `close()` is the hook's `endPage`). One reading for the Planner,
      not a violation: the spec lets a run of fewer than 30 minutes but at least 9 minutes of encoding pass without marking it
      "a try", where D9 says such a run never counts.
    - *R2 (orders of events and faults, in Node):* about 168 000 event orders (95 733 of three events over 12 stages and 3 gaps,
      61 096 pairs with a listener command, 11 396 runs of a command from inside every port), no violation from the orders
      themselves. **Five defects in `controller.ts`,** found by reading and reproduced by tests that all failed on `c277d02`:
      H1 (R2's A), `cancel()` or `dispose()` called directly does not mark the controller running, so a port that answers
      inside is nested and `stopWorker` arms its timer after the worker was terminated (EN3, NM12); H2 (B), the keep-awake lock
      is asked while the state is still `opening`, before the change (NM2); H3 (C), `cancel()` from inside a port returns another
      promise than a later `cancel()` and is settled after `dispose()`'s (CM8, NM5 (4)); H4 (D), a full disk is reported as
      `worker-failed` when `postMessage` throws while the controller tells the worker the write failed, instead of `no-space`
      (EF5, EN1); H5 (E), a job whose `cancel()` throws leaves the run in `cancelling` for ever (CM11). The orders program
      did not catch the mutant "guard of `onClosed` removed"; the tests of calls from inside the ports did.
    - *R3 (mutations, in Node):* 66 mutations; **survivors:** the movie writer's cancel (T19, two variants: `cancel` answers
      waiters only after `output.cancel()`, and `fail()` is called only after it), the plan compiled again after the asset check
      (T61, two variants), the sign `'block'` not restarting the watch (T104), the guards of `onWorkerMessage` and
      `onWorkerBroke` removed (T100), `decide()` on a decided run replacing `run.ending` (T107), and a step (4) placed before
      step (3) in one round (T73, mutation N2a: no test can see it, which is not explained away). The Reviewer's probe tests (not
      in the clone) pass on the unmutated code and fail on each survivor except the T61 variant and N2a, which were not probed.
      The findings file's own last line counts 50 mutations and 7 survivors for its second part; the first part, with the writer's
      two survivors, is above it.
    - *R4 (Chrome):* **crashes:** after a crash of Chrome's browser process the `.crswap` file of the staged file stays for good,
      after the next start, a clean restart of Chrome, and a good export: 175 865 bytes in a short kill during encoding, **29 275 967
      bytes** (29 MB) in a kill at frame 1 200 of 1 800 of a one-minute movie, 1 243 085 bytes in a kill during a write; the
      app's own OPFS call can delete it, and Chrome removes it itself on a closed tab or a reload. The staged file is swept at the
      next start (after a crash Chrome reopens the app's tab, so the start had swept before the Reviewer looked); a movie moved
      into place stays whole, with no notice. **The Reviewer decided KL8 on this evidence; whether the app should delete the
      `.crswap` file is the user's open choice and is not decided (Q5.13 keeps it today).** *(Decided by the user on 2026-12-29,
      Q5.133 (a): a known limit, no code change, Q5.13 unchanged.)* A cancel in `checking` at 7
      moments: `cancelled` within 1.1 ms, no sink opened, no file, the next export done. A cancel during `finishing` of a
      10-minute movie: `cancelled` in 243 ms, the stream aborted at about 457 MB written, no file left (a dry run with 1 minute:
      157 ms). **Second tab,** the same name, 6 s in one and 3 s in the other: both `done`, the shorter file replaced by the
      longer when that one ends, as KL1 says. **Graphics process ended** (at frames 300, 1, and 1 500 of 1 800): `failed` within
      1 s (207, 759, and 232 ms; `render-failed`, `context-lost`, `render-failed`), no file left; the next export on the page was
      `done` after the first two kills, and **after a third kill in one Chrome it was `renderer-unavailable`** (the third
      sighting is in `r53-R4-p2.jsonl`). T150 headed passed with the wake lock granted. **T135 does not catch the two `cancel()`
      mutations** tried on it (both passed). **T151 unmutated passed:** 30 minutes, 18.44 minutes of encoding, 54 000 packets,
      1 310.2 MB, one file, the sixth minute 1 732.0 MB, the last 1 717.4 MB, **growth −14.6 MB** (limit 100), highest value
      1 980.8 MB; **with "keep every block"** (the movie writer keeping a copy of each block) **it failed on growth, +975.8 MB**
      (2 147.6 to 3 123.4 MB), at its one assertion, as it must. Nothing left running afterwards.
    - *The hard findings, the sixth, and the judgement calls:* **H6** (R1), `endPage` disposes the hooked playback controller
      before the export, against XG6 and B8; no case armed both. The judgement calls were named J1 to J14. The sources
      explain only these: J1, with only accepted sounds in a fill, the message of `encode-movie.ts` said "not accepted" and
      named accepted sounds; J9, T134's 500 ms wait loop that took a slow worker for a stuck one. J4 to J6 and J8 (all fixed in
      `c7faa5f`; line references are at `c277d02`):
      - **J4** (T104): no case showed that `block` alone restarts the 60 s watch. **J5** (T100): removing the guards against a
        finished worker's messages or errors went unnoticed. **J6** (T61): a second compile after the asset check went unnoticed.
        **J8** (T19, T135): a `cancel()` that waits for the library passed both; fixed by Node cases.
      - Left, with the review's description of each:
      - **J2** (`controller.ts` ~666, ~1211): several gap diagnostics carry the asset, preset, or clip ID only in the key or the
        message (DX5); a new field may need the user's approval. Not fixed.
      - **J3** (`controller.ts` ~619, 722, 802, 852, 1296, 1344): the same `Promise.reject` wrapping six times; the review would
        leave it. Not fixed.
      - **J10** (`export-memory.spec.ts` ~279): a run under 30 minutes can pass without being marked a try (D9). Not fixed.
      - **J11** (`export-memory.spec.ts` ~365): the last reading can fall after the worker's memory is freed; in the mutated run
        it lowered the growth by about 159 MB, so a leak slightly over the limit could pass; the clean run shows no such drop. Not
        fixed; changing it changes how the user's rule is measured.
      - **J12** (D9, KL13, Q5.131): they say a leak up to 5 to 6.5 MB a minute can pass; the review's faster run makes it about 8.
        Owner: Planner (P).
      - **J13** (I25): after a third graphics-process kill in one Chrome the next export failed as renderer-unavailable; the first
        two recovered. A limit to record (P).
      - **J14** (KL1): two tabs under one name both report done and the later file replaces the earlier; accepted already.
    - *Remediation 2, the second and last round of two (the first was C24's `59e2fb2`), in three local commits:* **`4859a57`**
      mends H1 to H5 (the commands called directly are inputs; the lock is asked after opening; one cancel promise; no-space kept
      when the worker cannot be told; a throwing job `cancel()`, with `preparation.ts` cancelling in a `finally`) and J7;
      **`c7faa5f`** mends the rest of H3 (`cancelRun` adopts a queued cancel; `cancel()` returns the active answer), J1 (a
      truthful sound-missing message), J4, J5, J6, and J8; one existing assertion in `encode-movie.test.ts` was changed and made
      exact, which R5 read as not a loosening; **`d91da0e`** mends H6 (`endPage` ends the export first, then the playback
      controller, then the page's playback and session) with a new Chrome case, **T138b** (its own page; it compares the export's
      `cancelled` time with the playback hook's scrubbing-end time and fails on the old order, 2 346.9 against 2 342.1), and J9
      (T134 waits for `reached` `encoding` and picture 8). **Left: J2, J3, and J10 to J14.**
    - *The gate on `d91da0e`, whole, once; it passed and is the gate of record:* `pnpm typecheck`, `pnpm exec tsc -b --force`,
      `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` **10 904 tests in 140 files** (+19 since `c277d02`); `pnpm
      test:golden` `--list` **355** (90 + 22 + 243); headless **353 passed, 2 skipped**, no flake, no re-run; headed 353 passed, 2
      skipped, the wake lock granted.
    - *R5 (the review of the remediation, on the new commit only): two HARD violations remain.* (1) `preparation.ts`, about line
      160, the asset check's `cancel`: `for (const job of open) job.cancel()` stops at the first throw, so the other probes are not
      cancelled (EN3, CM9), which is H5 mended in one place only. (2) `encode-movie.ts`, about lines 171 to 178: with accepted and
      unaccepted sounds in one fill the message still says both were not accepted (J1 incomplete). **Judgement calls:** the tests of
      H5 do not see the clean-up in `preparation.ts`; a dead branch in the queued `cancel()`; a wrong rule tag at
      `controller.test.ts` about line 3077 (WP5, which should be WP9); B's comment on the `fingerprints` field ("every sound known
      to have failed") no longer matches the code, which drops a fingerprint (not loosened: the test uses `toEqual`); J7's test is
      not named in `c7faa5f`'s message; T138b is not in D's list.
    - *Held, then run (2026-12-29):* C27's memory run, which this document says must run again after a change of the page's writing (H4
      changed it), waited for the user's decision and ran on `6d46bfa` (below). The commits are local, not pushed.
    - *The user's decisions of 2026-12-29 ("let's continue with the recommendations"):* **Q5.132 (a)**, a third remediation round
      for R5's two hard findings only (the probes' `cancel()` in `preparation.ts`; the message of a fill with accepted and
      unaccepted sounds in `encode-movie.ts`); after it the gate, whole and once, a review of that commit, the 30-minute memory
      run, then H1, H2, and P. **Q5.133 (a)**, the `.crswap` file left after all of Chrome ends during an export stays a known
      limit (KL8), with no code change and Q5.13 unchanged. The round ran the same day: next bullets.
    - *Remediation 3, the third round (Q5.132 (a), 2026-12-29; reported by the Coder, the commits checked with `git --no-pager log`
      and `show --stat`), two local commits:* **`d9db0b2`** is the documents only (this document). **`6d46bfa`**, "remediation 3",
      touches four files, `preparation.ts` and `encode-movie.ts` with their tests (59 lines added, 9 removed): the asset check
      cancels **every** open probe although one `cancel()` throws (R5 (1); EN3, CM9), and the sound-missing message of a fill with
      accepted and unaccepted sounds says **which sounds were accepted** (R5 (2); J1, EL5). **Both new tests were seen failing
      first.** Before the commit the Node checks passed and `pnpm test` gave **10 906 tests in 140 files** (+2 since `d91da0e`).
    - *The review of `6d46bfa` (2026-12-29; reported):* **no hard violation.** Three judgement calls: only the first of several
      thrown cancel errors is raised; a local `parts` in `encode-movie.ts` shadows an outer name; the two failure branches of
      `soundEnding` repeat text. Not fixed; no round is left (§3, "When something fails").
    - *The gate on `6d46bfa`, whole and once, **passed and is the gate of record** (reported):* `pnpm typecheck`, `pnpm exec tsc -b
      --force`, `pnpm lint`, and `pnpm format:check` exit 0; `pnpm test` **10 906 tests in 140 files**; `pnpm test:golden` `--list`
      **355**; headless **353 passed, 2 skipped**; headed **353 passed, 2 skipped**, the wake lock granted; no flake.
    - *The memory run on `6d46bfa` (2026-12-29; read from `C:/tmp/r53-mem/run.md`, `run.log`, and `run.done`; `C:/tmp` is not
      permanent), **passed and is now the run of record**:* `pnpm --filter @moviemaker/playground measure:export`, headed Google
      Chrome **159.0.8154.113**, started 08:11:11, exit **0**, T151 passed in 22.6 minutes; 30 minutes of movie; outcome `done`;
      `encoding` **22.12 minutes**, 266 samples; the highest value **1 862.0 MB**; the sixth minute (baseline) mean **1 627.8 MB**
      (swing 328.1); the last minute mean **1 691.6 MB** (swing 510.7); **growth 63.8 MB** against the limit of 100; the file
      **1 309.6 MB**, **54 000** video packets, **1** finished file; the per-process sum differed from the old sum in 0 of 267
      readings. **"Memory stays flat" stays met under the rule of Q5.131 (b)**, which was chosen after the data and can miss a slow
      leak (J11, J12; the growth is now positive and 63.8 MB is nearer the limit than C27's −54.8 MB; the Planner reads this in P).
    - *Still needing the user (checked 2026-12-29):* the hand checks **H1 and H2 are not done**; **P is not started**; **nothing is
      pushed** (`origin/main` `beb3e08`, HEAD `6d46bfa`, 12 commits ahead); **stage 5.3 is not Complete.**
- **H1, H2 The user's hand checks** (D10), after R and any remediation, with the lines from C18. No session runs meanwhile.
  Recorded in the user's words, with Chrome's version.
  - ***Done (2026-12-29), the user's words, verbatim:***
    - "chrom version is: 159.0.8154.113 (Official Build) (64-bit) (cohort: Stable)"
    - "I tested the three scenarios, one with 1minutes movie, the two with 10minutes movies and 1 unplugged and with laptop on
      sleep and the other with a different browser tab selected. In all cases the export and the file saving were successfull and
      the movies succesffully playable."
  - ***The questions of D10 that these words left open, asked singly and answered the same day, verbatim:***
    - "Were photos, video and transitions all there? yes"
    - "Any gaps or clicks in the music? only the expected ones" (D10: the 20 s piece repeats, so a click every 20 s is the
      movie's own)
    - "Were picture and sound in step? yes"
    - "Did seeking work, and did it show one minute? it worked, it show one minute."
    - "Which player did you use? VLC player"
    - "Did the laptop stay awake until the export finished? How long did each export take? yes it stayed awayke, it took few
      minutes (3-4 minutes)"
  - **With these answers H1 and H2 pass (2026-12-29).** Not stated: whether the Windows player was tried too, and how long
    the other tab was shown.
- **P The Planner's closing,** documents only, no build. First every exit criterion, checked against the commits. Then, one
  run each:
  - *P1* this document: the *Result* with C25's, C26's, C27's, and R4's tables and the user's words, §2, §6, §7.
  - *P2* `docs/moviemaker-architecture.md`: §4, §6, §8.2, §9, §11, §13.1, §14.1, §14.2 where the stage changed them, from
    the code; `docs/moviemaker-glossary.md`: *Export controller* and *Export worker*, and other terms the *Result* uses.
    No ADR (Q5.92 (a)).
  - *P3* `.github/instructions/tests.instructions.md`, `AGENTS.md` (steps 3 and 4 and *Environment*, with the counts of the
    last gate only; *Current phase* takes no stage progress), `docs/design/roadmap.md`, and what goes to Phases 6, 8, and 9 (*J*'s
    table; what goes to Phase 9 stage 9.5 says "on the devices and on a desktop", NS24).
  - *P4* the drafts for the **specification**, for the user to approve, not edited in: the size for other proportions
    (Q5.87) and the file name (Q5.101). *(Approved by the user and added to specification §1 on 2026-12-29.)*

**When something fails: at most two rounds.** A finding of C24, C25, R, or H goes to one remediation run, whose files are
those of the finding and which adds a test for it. Then the gate again, whole and once (C24), C27's memory run again *(2026-12-28; it was C25's)* if the loop, the
writer, the renderer, or the page's writing changed, and the Reviewer on the new commit only. If a problem is left after
the second round, the work stops and the user decides. C1 to C23's own fixes before their commits are not rounds.

**Pushes.** None is part of a session. Two moments are worth asking you about: after C22, because only CI can tell whether
its Linux Chrome has an H.264 encoder (D8), and after P. The stage is Complete only once you report CI green on the pushed
head.

**Documents between sessions.** After C1, C4, C8, C15, C18, C25, C26, and C27 the Recorder records what was built and measured in
this document, in a run of its own (the Planner did so up to C25); those are the points where numbers change later sessions. Session progress is not
recorded in `AGENTS.md`.

**Which session owns what.** Checked by a script against *C* and *D* and by hand against the file lists of *A2*, *B*, *D*,
and *E*: each of the 133 rules has one owner, XG4 being the Reviewer's; each of T1 to T151, and of the eight with
a letter (T38a, T57a, T93a, T96a, T109a, T125a, T132a, T138a), is written by one session
(T151 by C23, and run by C25); each of the 29 new files is created by one session; and the 16 existing files that change
are each named. Files that more than one session touches, in this order only:

| File | Sessions |
|---|---|
| `src/export/controller.ts` | C6 and C7 (types), then C9 to C15 |
| `src/export/controller.test.ts` | C9 to C15 |
| `src/export/export-protocol.ts` | C7, C8, C11 |
| `packages/app-state/src/index.test.ts` | C5 (the union), C15 (the list) |
| `frame-renderer.ts`, `movie-writer.ts`, and their tests | C2 or C3, then C4 only for a defect |
| `apps/playground/src/app.tsx` | C16, C18 |
| `export.spec.ts` | C19 to C22 |
| `export-hook.ts`, `export-projects.ts`, `read-movie.ts` | C17 or C18, then C18 to C23 only for a defect |
| `export-media.ts` | C17, then C18 and C23 only for a defect |
| `export-faults.worker.ts` | C18, then C19 to C22 only for a defect |

*Counts:* unit 10 793 as built after C15 (10 352 after C8 + 78 + 36 + 47 + 65 + 92 + 116 + 7) + 15 (C16, C17) + 75 (C23) = about
10 883, in 138 + 2 files; browser 313 + 12 + 10 + 15 + 4 = 354. From C16 on they are *D*'s estimates *(moved up by 29
after C8 and by 30 on 2026-12-25, after C15; the plan's total was 10 824)*; each session reports its real
number, and C24's are the ones that count.

**Which question holds up which session.** *(Q5.76 to Q5.128 are answered since 2026-12-24, and the plan is accepted; what follows is
the record from before. Q5.129, from the plan's review and first needed by C9, is answered since 2026-12-25.)* The sessions run in one chain, so an open question stops its first session
**and all after it**; the ones before can be done. Whatever is answered, the plan (*B* above all) has to be accepted
before C2.

- **Everything:** needed before C2, the first code. Six questions: Q5.76, Q5.77, Q5.90, Q5.91, Q5.98, Q5.99.
- **Middle:** needed at the session named, between C3 and C12.
- **Late:** needed only from C16 on, when the packages are finished: Q5.104, Q5.114, Q5.117, Q5.118, Q5.119, Q5.121, Q5.122,
  Q5.127.
- **Words only:** Q5.92. No session waits for it; it decides what P2 writes.
- **C1 only:** Q5.124. No other question holds up C1. It tests what Q5.76 (a) and Q5.86 (a) recommend, and decides
  neither.

*By question.*

| Question | About | First session it holds up | Kind | Also followed by |
|---|---|---|---|---|
| Q5.76 | How the export reaches `renderFrame` | C2 | **everything** | C4 |
| Q5.77 | Which thread an export runs on | C2 | **everything** | C8, C11, C16 |
| Q5.78 | Which package encodes and muxes | C3 | middle | — |
| Q5.79 | Whose encoders: the library's or ours | C3 | middle | C4, C7 |
| Q5.80 | How the bytes reach the file, and the MP4's layout | C3 | middle | C7, C8, C11 |
| Q5.81 | Where the sound is mixed | C7 | middle | C8 |
| Q5.82 | Where the worker's code lives | C7 | middle | C8, C15, C16 |
| Q5.83 | Who makes the controller, and from what | C9 | middle | C15, C16 |
| Q5.84 | How many video decoders | C11 | middle | — |
| Q5.85 | What the settings look like | C5 | middle | C9 |
| Q5.86 | The preset's encoder settings | C3 | middle | C5 |
| Q5.87 | The size for other proportions | C5 | middle | C19, P4 |
| Q5.88 | Which jobs run first, and who asks for them | C6 | middle | C7, C10 |
| Q5.89 | The diagnostic kind `'export'` | C5 | middle | C10, C13 |
| Q5.90 | No dependency, adapter, permission, or project file change | C2 | **everything** | every session |
| Q5.91 | No configuration change, but Q5.117's and Q5.122's | C2 | **everything** | every session |
| Q5.92 | Whether an ADR is needed | — | words only | P2 |
| Q5.93 | A second start | C9 | middle | C19 |
| Q5.94 | Which starts are refused at once | C9 | middle | — |
| Q5.95 | A plan that already has problems | C6 | middle | C9, C10, C21 |
| Q5.96 | A sound that cannot be prepared | C6 | middle | C10, C21 |
| Q5.97 | A sound missing in the mix | C7 | middle | C11, C21 |
| Q5.98 | A picture that cannot be drawn | C2 | **everything** | C7, C21 |
| Q5.99 | A lost graphics context | C2 | **everything** | C7 |
| Q5.100 | The order: file, lock, jobs | C10 | middle | — |
| Q5.101 | The file's name | C9 | middle | C10, P4 |
| Q5.102 | One ending for every path | C9 | middle | C10 to C14, C20 |
| Q5.103 | A cancel that comes too late | C12 | middle | C20 |
| Q5.104 | Playback during an export | C16 | late | C19 |
| Q5.105 | An edit during an export | C9 | middle | C11, C19 |
| Q5.106 | New, Open, and closing during an export | C9 | middle | C11, C16, C19 |
| Q5.107 | A hidden page | C11 | middle | C12, H2 |
| Q5.108 | The state and the progress | C5 | middle | C9, C11 |
| Q5.109 | The time left | C5 | middle | — |
| Q5.110 | The notification model | C9 | middle | C13 to C15, C22 |
| Q5.111 | What the commands answer | C9 | middle | — |
| Q5.112 | The watchdog and its limits | C10 | middle | C12, C21 |
| Q5.113 | A refused lock | C10 | middle | C22 |
| Q5.114 | How a granted lock is checked | C22 | late | C24, R4 |
| Q5.115 | A movie without sound | C3 | middle | C7, C9, C19 |
| Q5.116 | The number of frames | C5 | middle | C7, C19 |
| Q5.117 | How flat memory is measured | C23 | late | C25, R4 |
| Q5.118 | Length and size of the tested exports | C17 | late | C19 to C22 |
| Q5.119 | Which command runs them, and CI | C19 | late | C20 to C22 |
| Q5.126 | How long to wait for a picture | C8 | middle | C18, P2 |
| Q5.127 | Who ends the page's parts | C16 | late | C18, C20 |
| Q5.120 | How faults are caused | C8 | middle | C18, C20, C21 |
| Q5.121 | The hand checks | C16 | late | C18, H1, H2 |
| Q5.122 | One line in `tsconfig.node.json` | C23 | late | — |
| Q5.123 | Text, effects, and changed speeds, not drawn or heard yet | C6 | middle | — |
| Q5.124 | May C1 run before the plan is accepted | C1 | C1 only | — |
| Q5.125 | More prepared sound than the cache holds | C6 | middle | C9, C12, C13, C16, C19 |
| Q5.128 | The size of the photos in an export | C8 | middle | P2 |
| Q5.129 | What a consent to problems covers | C9 | middle | C10, C21 |
| Q5.130 | What the memory run does about noise *(answered 2026-12-25, (a))* | C25 | late | R4 |
| Q5.131 | What to do about the memory run's failure *(answered 2026-12-28, (a), then (b))* | C26, C27 | late | R, H1, H2, P |
| Q5.132 | A third remediation round for R5's two findings *(answered 2026-12-29, (a))* | R | late | the gate, C27's run again, H1, H2, P |
| Q5.133 | The `.crswap` file after all of Chrome ends *(answered 2026-12-29, (a))* | R4 | late | P |

*By session.* The middle column is what must be answered before the session starts, beyond what earlier sessions
needed; the last column names earlier answers it also builds on.

| Session | Needs, for the first time | Builds on |
|---|---|---|
| C1 Chrome probe | Q5.124 | — |
| C2 frame renderer | Q5.76, Q5.77, Q5.90, Q5.91, Q5.98, Q5.99 | — |
| C3 movie writer | Q5.78, Q5.79, Q5.80, Q5.86, Q5.115 | — |
| C4 first speeds | none | Q5.76, Q5.79 |
| C5 settings, progress | Q5.85, Q5.87, Q5.89, Q5.108, Q5.109, Q5.116 | Q5.86 |
| C6 preparation | Q5.88, Q5.95, Q5.96, Q5.123, Q5.125 | — |
| C7 encode loop | Q5.81, Q5.82, Q5.97 | Q5.79, Q5.80, Q5.88, Q5.98, Q5.99, Q5.115, Q5.116 |
| C8 worker | Q5.120, Q5.126, Q5.128 | Q5.77, Q5.80, Q5.81, Q5.82 |
| C9 controller: machine, check | Q5.83, Q5.93, Q5.94, Q5.101, Q5.102, Q5.105, Q5.106, Q5.110, Q5.111, Q5.129 | Q5.85, Q5.95, Q5.108, Q5.115, Q5.125 |
| C10 controller: file, lock, sound | Q5.100, Q5.112, Q5.113 | Q5.88, Q5.89, Q5.95, Q5.96, Q5.101, Q5.102, Q5.129 |
| C11 controller: finished movie | Q5.84, Q5.107 | Q5.77, Q5.80, Q5.97, Q5.102, Q5.105, Q5.106, Q5.108 |
| C12 controller: cancel, watchdog | Q5.103 | Q5.102, Q5.107, Q5.112, Q5.125 |
| C13 controller: endings | none new | Q5.89, Q5.102, Q5.110, Q5.125 |
| C14 controller: races | none new | Q5.102, Q5.110 |
| C15 random walk, exports | none new | Q5.82, Q5.83, Q5.110 |
| C16 playground wiring | Q5.104, Q5.121, Q5.127 | Q5.77, Q5.82, Q5.83, Q5.106, Q5.125 |
| C17 test movies | Q5.118 | — |
| C18 test hook | none new | Q5.120, Q5.121, Q5.126, Q5.127 |
| C19 finished exports | Q5.119 | Q5.87, Q5.93, Q5.104, Q5.105, Q5.106, Q5.115, Q5.116, Q5.118, Q5.125 |
| C20 cancels | none new | Q5.102, Q5.103, Q5.118, Q5.119, Q5.120, Q5.127 |
| C21 faults | none new | Q5.95, Q5.96, Q5.97, Q5.98, Q5.112, Q5.118, Q5.119, Q5.120, Q5.129 |
| C22 listeners, lock | Q5.114 | Q5.110, Q5.113, Q5.118, Q5.119 |
| C23 memory test built | Q5.117, Q5.122 | — |
| C24 | none new | all |
| C25 | Q5.130 *(answered 2026-12-25, (a))* | all |
| C26 | Q5.131 *(answered 2026-12-28, (a))* | all |
| C27 | Q5.131 *(answered again 2026-12-28, (b))* | all |
| R | none new | all |
| H1, H2 | none new | Q5.107, Q5.121 |
| P | Q5.92 (P2) | Q5.87, Q5.101 (P4); Q5.126, Q5.128 (P2) |

*Notes.* Q5.77 is in the first group because its answer (b) draws the export in the preview's worker, which changes what C2
builds. C4 measures against the limit of Q5.118; while that is open, it only reports. Q5.90 and Q5.91 follow every session
because each must stop at a dependency or a configuration edit nobody approved. If Q5.117 is answered (b), C23 falls away,
C25 becomes a hand measurement, and Q5.122 is not asked. If Q5.110 is answered (b) or (c), C9 to C15 are planned again.

*Not checked here:* no command of the project was run. The sizes of the sessions are judged from *D*'s test counts and from
stage 5.2's sessions, not from code; C9, C11, C12, C14, and C18 may each take two runs.

### G. Shared files (hotspots; accepted 2026-12-24)

Taken from *F*'s file lists, each held against *A2*, *B8*, *D*, and *E*. *F*'s rule stands above every row: **one session at a
time, in *F*'s order.** The tables say what that order protects, and what other work has to keep away from. No new question.

**Files more than one session changes, or other work may want.** Paths under `src/export/` are in `packages/app-state/`;
those under `src/` and `tests/` alone are in `apps/playground/`.

| File | Sessions, in order, and what each changes | Other work | Rule |
|---|---|---|---|
| `src/export/controller.ts` | C6, C7: types only. C9 machine and check; C10 file, lock, sound; C11 worker and finished file; C12 cancel, watchdog; C13 endings; C14, C15 fixes | 5.4, if presets change `start` | never two at once; C9's notification model first |
| `src/export/controller.test.ts` | C9 creates it with the fakes; C10 to C15 add cases | — | a later session does not loosen an earlier case |
| `src/export/export-protocol.ts` | C7 messages; C8 check of the page's messages; C11 check of the worker's | — | in that order; C15 for a defect only |
| `src/export/export-settings.ts` | C5; C15 for a defect only | **5.4** (presets as data) | 5.4 after P |
| the other files of `src/export/` | `progress.ts` C5, `preparation.ts` C6, `encode-movie.ts` C7, `export-worker.ts` C8; C15 for a defect only, with a test | — | otherwise one owner each |
| `packages/app-state/src/index.test.ts` | C5 the `DiagnosticKind` union; C15 the export list, 15 to 18 | 5.4, Phase 6 | exact lists: whoever adds a name changes the list in the same commit |
| `packages/app-state/src/index.ts` | C15 only | 5.4, Phase 6 | nothing exported before C15 |
| `packages/app-state/src/store/state.ts` | C5 only | stage 5.1's accepted *B1* | the one union member of Q5.89 (a) |
| `frame-renderer.ts`, `movie-writer.ts`, their tests | C2 and C3 create them; C4 for a defect only | — | after C4, a defect in them stops the session |
| `index.ts`, `index.test.ts` of `engine`; of `media` | C2; C3 | 5.4, Phase 6 | one owner each; `media`'s list is exact, 12 to 13 |
| `src/app-session.ts` | C16 only | 5.4, Phase 6 as a model | after P |
| `src/app.tsx` | C16 buttons and wiring; C18 installs the hook, if it is done there | 5.4 | C16 first |
| `src/main.tsx` | C18 only, if the hook is installed there | — | — |
| `src/export-projects.ts`, `src/media-fixtures/read-movie.ts`, `src/media-fixtures/export-media.ts` | C17; C18 to C23 for a defect only (`export-media.ts`: C18 and C23), C23 before its configuration commit | 5.4 (its smoke tests can reuse the first two) | after P |
| `src/export-hook.ts` | C18; C19 to C23 for a defect only, C23 as above | 5.4 | a **new** method stops the session |
| `src/export-faults.worker.ts` | C18; C19 to C22 for a defect only | — | — |
| `packages/media/src/frame-source.ts` | C8, the comment on `tuning` only (Q5.126 (a)) | — | no code of it changes |
| `tests/media/export.spec.ts` | C19 creates it; C20, C21, C22 add groups | 5.4 | in that order; no assertion loosened |
| `eslint.config.js`, `tools/lint/package-boundary.test.ts`, `package.json` (root and playground), `apps/playground/tsconfig.node.json` | **C23 only, in one commit** (LR2) | **Phase 6 stage 6.1**, which registers `apps/desktop` in the first three | approved edits only; see 6.1 below |
| `apps/playground/zz-export-probe*` | C1, C2, C4, each making and deleting its own | — | gone before the checks and the commit: lint and typecheck would read them |

**Read, never changed:** `tests/media/playground.ts` (C19 to C23), the fixture media of `packages/media/src/fixtures/`,
`playback-hook.ts` (its `hookedController` tells which playback controller the page shows), `media-fixtures/bench-video.ts`, `engine-view.tsx`, and
`engine.worker.ts`. Beyond them: every file of `core`, `audio`, and `platform`, the preset catalog, the lockfile,
`pnpm-workspace.yaml`, `vitest.config.ts`, the root and package tsconfigs, the packages' manifests, and `ci.yml` (*E*, XG4).
R1 compares `git diff --stat`, limited to `apps`, `packages`, `tools`, and the root files, with this table: commits of
Phase 7 may lie between this stage's.

**Four gaps in *F*'s lists,** found while writing this part and repaired the same day in *F* and *B8*:

1. `export-faults.worker.ts` (C18) was on no later session's list: C19 to C22 may now mend it.
2. C23 is the first to export the 'long' movie: it may now mend `export-projects.ts`, `export-hook.ts`, and
   `read-movie.ts`, for a defect only, in a commit of its own **before** the configuration commit.
3. C1 could not end with a clean `git status` while this document is uncommitted (Q5.124 (a)): it now ends with nothing
   that was not there at the start.
4. `startBrowserExport` took no argument, but only `app.tsx` knows which playback controller to pause: it now takes
   `pausePlayback` from there. No further file.

**Documents: only the owner edits them.** A Coder or the Reviewer names what has become wrong in its report.

| Document | Owner, and when | Also wanted by |
|---|---|---|
| this document | Planner: at acceptance and after the plan's review (committed before C1), after C1, C4, C8, C15, C18, C25, and in P1 | 5.4's plan |
| architecture, glossary | Planner, P2 | Phase 7 (architecture §15.1) |
| `AGENTS.md`, roadmap | Planner, at acceptance (status only) and P3 | **Phase 7**, Phase 6 |
| test instructions; Phases 6, 8, and 9 documents | Planner, P3 | 5.4 (its smoke conventions), Phase 6 |
| specification | **the user**; P4 only drafts | — |
| ADRs and their index; UI vocabulary; wireframes; agent files | nobody in this stage (Q5.92 (a); no product UI) | — |

One Planner run at a time on any of them, whichever phase it is for.

**The machine.** Everything runs on one laptop, so these are shared as much as the files.

| Resource | Used by | Rule |
|---|---|---|
| port 4173 (`--strictPort`) | every Playwright run: smoke runs of C16 and C19 to C22, C23, C24, C25, C26, C27, R1, R4 | one at a time, R's clone included; free before and after |
| port 4180 | the throwaway pages of C1, C2, C4 | stopped before the session ends |
| port 5173 (dev server) | C18, then you for H1 and H2 | no session runs meanwhile: a saved file reloads your page. If the port is taken, Vite uses the next one, which has its own, empty storage |
| the terminal | every run | output can land in another run's terminal, and an interrupt can stop its command; so a documents run beside a browser run uses none (*F*) |
| the working tree and branch | every session; also Phase 7 and the Planner | commit by file name, never `git add -A`; leave files that are not yours, and report them |
| `node_modules/`, `dist/` | all | no session installs anything. `tsc -b --force` and `vite build` rewrite `dist/`, so never during a test run. R installs in its own clone |
| `apps/playground/test-results/` | every Playwright run empties it | copy what is needed first: the headless results before the headed run (C24), the memory table (C25, C26, C27, R4) |
| graphics card, processor, memory | headed runs, and every run that measures: C1, C4, C19, C22, C23, C24, C25, C26, C27, R4 | nothing else heavy at the same time: no Android build, no Electron probe, no second agent testing. You can use the laptop lightly, but leave the test's window uncovered: the wake lock needs it visible |
| Google Chrome | the same runs | its version is recorded in each; if it changes between C1 and C25, the reports say so |
| Windows' sleep setting | H2 | you set it back before anything else runs |
| `C:/tmp/` | `c53-cn-notes.md` and `c53-cn/` per session; `c53-c1/` is also read by C2 and C4; `c53-gate/` C24; `r53-*.md` R; `p53-*` the plan's own notes | nobody writes under another's name; `c53-c1/` stays until C4 is done |
| `C:/git/_rev53/` | R's clone | outside the repository; deleted by R at the end |

**Other work at the same time.**

- **Stage 5.4** builds on this stage and wants the same files: its plan and its sessions come after P.
- **Phase 6 stage 6.1** may, by its own handoff, start beside Phase 5. *This plan assumes that it does not.* It would
  install Electron into the shared `node_modules/`, change the lockfile, and edit three of C23's files, and the gate's
  counts would no longer be this stage's. If you want it earlier, it takes its turn between two sessions, never between
  C23 and C25, and C23's line numbers and counts are read again.
- **Phase 7** goes on beside this stage. What its handoff lists (the 7.5 offset, 7.10, 7.2 and 7.4 on other phones, 7.1 on
  macOS and Linux) lives in `prototypes/`, each with its own `node_modules/` and lockfile, outside lint, typecheck, and
  tests, and in its own document. No probe there starts a web server, so none needs port 4173. Three things do meet:
  - its results go into architecture §15.1, `AGENTS.md`, and the roadmap, so through the Planner, one run at a time;
  - its Android builds and probes load the laptop, so not during a run that measures (table above);
  - running 7.1 on a CI machine would need a workflow file. This stage changes none, so there is no conflict, but a push
    of either carries the commits of both.

*Not checked:* no command of the project was run. That the probes start no web server was read from their scripts and
sources, not from the generated Android project.

### H. Exit criteria added by the plan (accepted 2026-12-24)

Written under the recommended answers, as *B* to *G* are. The stage is Complete when every row of the first and third
tables holds. The stage's own criteria (above, under *5.3*) are **not changed here**; where their words do not fit another decision,
the second table says so. The plan being accepted, P1 adds the accepted wording there with a date and keeps the old
text. The added criteria are EC1 to EC15; H1 and H2 are the hand checks of *D10*. No new question.

**The stage's own criteria, and what shows each.** Everything in Chrome counts only as run by C24 (the gate), not by the
session that wrote it.

| Criterion, shortened | In Node (session) | In Chrome, measured, or read (session) | Depends on |
|---|---|---|---|
| Memory stays flat during a long export, measured on several minutes | T4 (C2); T12, T13 (C3); T39, T43 (C7); T55 (C8); T89 (C11): nothing piles up | **T151** (built in C23, run of record C25, then C27's *(2026-12-28, Q5.131 (b))*, again R4); R4's "keep every block" mutation must fail it | Q5.117; W1 |
| Cancel at any point leaves no output file | T87, T88 (C10); T67, T92, T93a, T108 (C12); T106, T107 (C13); T110, a cancel at every await (C14); T81, T114 (C15) | T132 to T138, T132a, T138a (C20), T149 (C22); R2 | **Q5.103**, Q5.112; **W2** |
| The same `renderFrame` and mixer, no export-only path | T1 (C2); T40, T41 (C7) | C2's page against `capture`; T123, T124 (C19). That no second path exists: **reading only**, R1 (XG2) | Q5.76, Q5.81, Q5.123; W3 |
| *(2026-12-06, G2)* One export at a time, with a test | T59, T61 (C9); T108 (C12); T81 (C15) | T129 (C19) | Q5.93; W4 |
| *(2026-12-06, G12)* `KeepAwake` against a granted lock, on each platform shipped, headed or on a device | T96 (C10); T94, T95 (C11), over a fake | **T150 headed, saying `wake lock: granted`** (C22, C24, R4); H2, step 1. CI and headless runs cannot show it | Q5.114; W5 |
| *(2026-12-09, G50)* Every writer closed or aborted on every path | T87, T88, T93 (C10); T90, T91 (C11); T92, T93a (C12); T106, T109 (C13); T110 (C14); T81 (C15) | T132 to T139 (C20), T140 to T148 (C21); page closed or crashed: R4 | Q5.102, Q5.112; W6 |
| *(2026-12-10)* `fill`, then `mix`, over the same range of at most 10 s, one plan object | T39, T40, T41, T42 (C7) | T124 (C19) | Q5.81; W7 |
| *(2026-12-10)* Cancel aborts the fill's signal and closes the feed | T49 (C7); T53 (C8) | T134 for a stuck worker (C20) | — |
| *(2026-12-10)* What missing sound does to an export | T44 (C7); T36, T37, T38a (C6); T86 (C11) | T144, T145 (C21) | **Q5.97**, Q5.96 |

*The Outcome's other promises:* one plan, with originals: T61 (C9), T63 (C11). Pending jobs first: T30 to T38 and T38a (C6), T82 (C11).
Progress and time left: T26 to T29 (C5), T102 (C11), T125 (C19). A streaming MP4: T13 (C3), T122 (C19).

**Where the words do not fit another decision.** Proposals or readings, all settled on 2026-12-24 by the answers to the
questions named or with the plan. The stage's text above gets the wording in P1.

| | The words | The conflict, or the reading this plan uses | Decided by |
|---|---|---|---|
| W1 | "flat", "several minutes" | Read as: a 10-minute movie at 1080p, at most 100 MB more in the last minute than in the second. *(2026-12-28, Q5.131 (b): a 30-minute movie, and the sixth minute instead of the second.)* Memory on the graphics card is not in that number | Q5.117, Q5.131 |
| **W2** | "**Cancel at any point leaves no output file**" | **Cannot hold as written:** by Phase 3 Q3.15 (resolved), an `abort` loses to a `close` that has begun to replace the name, and the whole file stays. Q5.103 (a) proposes: "a cancel that is answered as cancelled leaves no output file, unless `export:file-left` is reported; one that comes after the finished file began to take its name is answered as too late". The exception is for one case: if `close()` and `abort()` both stay silent for 10 s, the export is reported as `cancelled` with `export:file-left` (EF9), and a `close()` that succeeds later still leaves a whole file (T93a). *(2026-12-24, review A2: the same holds when `abort()` answered and only `close()` stayed silent, T92)* | **Q5.103** for the wording; Q5.112 for the 10 s |
| W3 | "no export-only render path" | The frame renderer is new code around the unchanged `renderFrame`; it draws nothing itself. What the preview does not show yet is missing from the file too (XG3) | Q5.76, Q5.123 |
| W4 | "the controller runs one export at a time" | True for each controller. Two tabs can still export at once. After an `abort()` that was given up (EF9), a new export may start while the old writer is still open | Q5.93; Q5.112 for the second |
| W5 | "each platform this stage ships" | Read as: Google Chrome on this Windows machine. P3 carries the check to Phase 6 stage 6.2 and Phase 9 stage 9.3 | Q5.114 |
| W6 | "closed or aborted on every path" | Read as: `close()` answered ok, or `abort()` was **called**. Two ways out do not wait for the result: an `abort()` silent for 10 s (row 23), and a page that is gone (row 25). The next start deletes what they leave | Q5.112; Q5.102 |
| W7 | "one plan object for the whole export" | Holds for the feed and the mixer. The renderer is given one segment at a time (FR4), so that photos do not pile up | *C*, accepted with the plan |
| W8 | Outcome: "pauses while `encodeQueueSize` is above a threshold" | The library waits at its own fixed number, 4; our code never reads `encodeQueueSize` | Q5.79 |
| W9 | Outcome: "`KeepAwake` is held throughout" | From the open file to the ending, not during the check or the file dialog; and an export goes on when the lock is refused | Q5.100, Q5.113 |

**Added by the plan.** Under another answer to the question named, the row changes or goes.

| | The stage is not Complete until | Shown by |
|---|---|---|
| **EC1** | Each of *C*'s 133 rules is shown as *D12*'s table says: 130 by tests (2 of them in part), DX5, XG4, and XG7 by reading. Each mutation of *D11* fails a test, or is reported as a survivor and answered with a test or your decision | C2 to C23; R1, R3 |
| **EC2** | The roots export exactly *B*'s names: `engine` gains `createFrameRenderer`, `media` goes from 12 values to 13, `app-state` from 15 to 18 with 17 types, `DiagnosticKind` gains `'export'`; no inner seam is exported | T10 (C2); `media`'s exact list (C3); `app-state`'s union (C5); T116 (C15) |
| **EC3** | No finished file lacks a picture or a sound silently: each gap was accepted and is reported, or the export failed. *(2026-12-24, review: "accepted" as Q5.129 (a) says, all that the second check finds; of more than 50 reports the store keeps the newest, KL19.)* Not covered, by Q5.123 (a): what the app cannot draw or play yet. *(Q5.95 to Q5.98.)* | T32, T36, T37 (C6); T45 (C7); T85 (C10); T86 (C11); T112 (C13); T143 to T146 (C21) |
| **EC4** | Each way out of *C*'s two tables ends once, with nothing left as EN3 lists it, and the next export on the same page works | T53 (C8); T96a (C12); T106, T107, T109, T109a (C13); T110 (C14); T81 (C15); T140 to T142 (C21); R2 |
| **EC5** | The notification model stands as written, with no exception added to NM1 to NM14 *(Q5.110)* | T69 to T81 (C9, C14, C15); T149 (C22); R2 |
| **EC6** | A part that stops answering while encoding or finishing ends the export within 72 s, except after the computer slept or its timers were slowed (WD4). *(60 s, 10 s, and 2 s are provisional; Q5.112. That no shorter limit interferes: Q5.126.)* | T57a (C8); T103 to T105, T108 (C12); T142, T148 (C21); R4, the graphics process ended |
| **EC7** | A `VideoFrame` made from our canvas has the drawn pixels, within 2 per channel, headless and headed; after encoding, colours are within 16 *(provisional)* | C1, C2; C4, T123 (C19) |
| **EC8** | In the playground, playback pauses when an export starts, and one function ends the export controller, then playback, then the session, with the real parts too *(Q5.104, Q5.106, Q5.127)* | T117, T118 (C16); T131 (C19); T138a (C20). That a closing page does not call it: read by R1 |
| **EC9** | Nothing outside *G*'s table changed: no dependency, no lockfile, no file of `core`, `audio`, or `platform`; the five configuration edits are in one commit, as approved | R1 and P, `git diff --stat`; C23 *(Q5.90, Q5.91, Q5.117, Q5.122)* |
| **EC10** | No existing assertion is loosened; only the three exact lists of *D12* grow | R1 |
| **EC11** | The first speeds are recorded: 1080p, headless and headed, and T151's length. `export.spec.ts` adds at most 3 minutes to the headless gate. The worker's bundle has no React, and its size is recorded | C4, C19, C22, C25; C16 *(Q5.118, Q5.82)* |
| **EC12** | The gate passes on one commit, each command with what it printed: about 10 883 unit tests in 140 files, 354 browser tests listed, 2 skipped, headless and headed (all but the 2 are *D*'s estimates; C24's real numbers count). R's clone passes headless | C24; R1 |
| **EC13** | The review is finished: every finding is fixed with a test, or accepted by you as a known limit; at most two rounds | R1 to R4 |
| **EC14** | You have done H1 and H2, and they are recorded in your words, with Chrome's version. What H1 shows does not close stage 5.4's player criterion | H1, H2 *(Q5.121)* |
| **EC15** | The documents are up to date (P1 to P3), P4's two drafts are in front of you, and you have reported CI green on the pushed head, with T122 to T125, T125a, T128, T133, T144, and T145 skipped there for the reason they name. Your approval of the drafts is not a condition | P; you *(Q5.119)* |

**What no test or session shows in full.** Two places, accepted with the plan as they are:

1. *Memory on the graphics card* during a long export. T151 cannot see it; T4 proves the rule for photos on a fake only.
2. *A page that really closes.* Nothing of ours runs then (EN8, Q5.127 (a)); T139 and R4 look at what is left.

Three more were listed here and now have tests: a cancel while `checking` (T132a) and in `finishing` before `finished`
(T135), the closing order with real parts (T138a), and `close()` and `abort()` both silent (T93a).

**Left to stage 5.4, and not claimed here:** length and frame count against the plan and sound in sync within one frame,
measured (T122 and T124 are a first, loose look); the player criterion (H1 is an early look); presets that are not offered,
with the reason; asking again about `unknown` encoder answers when presets are filtered (CH3 asks again for one export only);
and the criterion on prepared sound, whose waiting is built here (PS1 to PS7) but which 5.4 checks and closes.

*Not checked here:* no command of the project was run. Test and session numbers were held against *D* and *F* by hand and
by a script.

### I. Edge cases and known limits (accepted 2026-12-24)

Written under the recommended answers, as *B* to *H* are. The first list says, for each case, what happens and what covers
it. It ends in one of three ways: **Covered** (rules of *C* and tests of *D*), **Known limit** (KL, in the second list), or
a **question**. **KL1 to KL18 were accepted with the plan (2026-12-24);** KL19 came with the plan's review the same day. Five gaps found while writing it (IG1 to IG5) were repaired the
same day; the third list says how.

**The movie's length and size.**

- **I1 An empty or very short movie.** Length 0 is refused at once as `empty`. From 1 µs on there is at least one frame and
  one sample of sound. *CM1, SZ3, SZ5; T23, T24, T59.* **Covered.**
- **I2 A very long movie.** Nothing refuses it but the plan's own `movie-too-long`, which no real movie reaches. An hour is
  about 3.7 GB. Above 4 GiB, after about 70 minutes, the MP4 needs larger fields; Mediabunny writes them (read in its code).
  The longest export any test makes is 10 minutes, about 600 MB *(2026-12-28: 30 minutes, about 1.3 GB)*. *SZ4, SZ5; T42, T151.* **Known limit KL13.**
- **I3 Odd proportions.** The sides are even and inside the box; 1:100 still gives at least 2 pixels. An encoder may refuse
  such a strip: the export then ends as `unsupported` before a file is opened. *SZ2, CH2; T22, T83, T127.* **Covered.** The
  real tall size, 1080 × 1920, is encoded by no test; only the browser is asked about it.
- **I4 A length that is not a whole number of frames.** 2.01 s gives 61 frames, so the picture lasts up to one frame longer
  than the sound. *SZ3, SZ4; T23, T42, T122.* **Covered**; the difference is **KL14**.

**Sound.**

- **I5 Sound longer or shorter than the picture.** The movie ends with its last clip. The compiler cuts music and narration
  there. Where the sound stops earlier, the track goes on silent to the end. A file whose sound is shorter than its picture
  gives silence, which is not counted as missing. *SZ5, SZ6, EL3, EL5; T24, T42, T44.* **Covered.**
- **I6 AAC's start delay and last block.** The library corrects the delay: the track may start before 0, and may end up to
  1 024 samples (21 ms) late. *MW11; T122, T124.* **Covered** within 50 ms; the exact sync is stage 5.4's. A player that
  ignores the start entry: **KL14**.
- **I7 No sound at all.** No sound track, and AAC is not asked for. A movie whose only sound is at a changed speed does get a
  silent track, and so needs an AAC encoder. *SZ6, EL11; T50, T65, T83, T126.* **Covered.**
- **I8 More prepared sound than the cache holds.** Sounds are prepared whole, at 384 000 bytes a second, and the cache keeps
  2 GiB, about 93 minutes. *Checked in `cache-area.ts`:* after each new sound it deletes the longest unused ones until 90 %
  is left, and spares only the file being written, the one last handed out, and those open in a reader. So the page keeps
  each sound of the export open until the end; the cache then holds more than its 2 GiB until the first sound that is
  prepared after the export. Without that, a movie with a two-hour video and one song would fail as `sound-missing` at
  every try. *PS7; T38a, T96a, T109a, T125a.* **Covered** under **question Q5.125** (a). All its sounds must fit on the
  disk at once: I16.
- **I9 A sound that takes too long to prepare.** The job stops after 10 minutes, and the export ends as
  `sound-not-prepared`. *PS4, PS5; T36, T37, T145.* **Covered**; the limit itself is **KL12**.

**Files used by the movie.**

- **I10 Many files, or one file used many times.** At most two video decoders and two photos are open at once; each file is
  probed once and each sound prepared once. *FR4, CH4, PS1, PS2, WP6; T4, T30, T33, T34.* **Covered.**
- **I11 A file missing or moved before the start.** It is in the list of `problems`; with consent it is exported as background
  or silence, and reported. *CH5 to CH8, DX3; T31, T32, T85, T86, T112, T146.* **Covered.** The second `start` checks
  again. A problem that an edit added after the list was shown is then accepted without having been shown; it is
  reported like the rest. *(2026-12-24, review A8; a file lost in between is I12's case.)* That is enough: Q5.129, answered 2026-12-25, (a).
- **I12 A file deleted after this session has probed it.** The check does not see it. Its sound fails while it is prepared,
  unless it is still in the cache, and can be accepted (PS5). Its picture fails when the export reaches it, and at the next
  try again, because the file is not probed again and so cannot be accepted. *CH4, PS4, EL6; T36, T45, T143.*
  **Known limit KL4.**
- **I13 Another file in its place, accepted.** *Checked in `frame-source.ts`:* only the size is compared. With another size,
  the picture is background and reported. With the **same** size, the new file's picture is exported and its sound is silent.
  Either way, that the file was replaced is reported when it is accepted. *DX3; T112, T146.* **Covered.**
- **I14 A picture this browser cannot decode,** such as an unsupported video codec, or a photo above 64 MiB or 100 million
  pixels. The preview shows background. The export fails as `picture-missing` when it reaches it, also with
  `acceptProblems`, since it was not in the list. *CH8, EL6; T45, T86, T143.* **Known limit KL3.**
- **I15 The same file at two places** (two projects opened in one session). The session remembers the first place only. If that
  copy is gone, the sound cannot be prepared although the project's own copy is fine. *PS4; no test.* **Known limit KL5.**

**Disk, tabs, and the end of the page.**

- **I16 The disk or the browser's quota is full.** The export ends as `no-space` and its file is removed. While sounds are
  prepared, the same thing ends it as `sound-not-prepared`. *EF2, EF5, EF6, PS4; T87, T90, T91, T140.* **Covered**; no
  warning before, and the second code: **KL9**.
- **I17 A second start** in the same tab is `busy`. *CM1, CM3; T59, T61, T129.* **Covered.** **In a second tab** both run. Under
  one name, the one that finishes later replaces the other's file. *No test; R4 records it.* **Known limit KL1.**
- **I18 The page is closed, reloaded, or crashes.** The export is lost, without a question. Its unfinished file is deleted by
  the next start. *EN8; T139, R4.* **Covered**, but for Chrome's own temporary file (`.crswap`), where the bytes are
  collected: after a crash of the whole browser it stays *(2026-12-29, R4)*, and the start-up sweep leaves it alone (Q5.13, G49 (b)).
  The tests note such a file apart, with its size. **Known limit KL8.**
- **I19 A cancel in the last moment.** If the finished file is already taking its name, the answer is `done`. *EF7, CM8; T92,
  T136, T137.* **Covered** (Q5.103). If `close()` stays silent for 10 s, `abort()` too or not: **KL10** *(T92, T93a)*.
- **I20 A cancel while the save dialog is open** waits for the dialog. *EF3; T88, T132.* **Covered**; without a limit: **KL11**.

**Sleep, hidden tabs, and time.**

- **I21 The computer sleeps.** The export goes on when it wakes. The time left is hidden until frames are done again (PT4).
  *First*, the watchdog never ends the export at its first firing, and starts again after one that is more than 60 s late,
  so a healthy export goes on and one that is stuck after the sleep still ends (WD4; *2026-12-24, review A1*).
  *Second*, the frame source's own 10 s, which a sleep could use up, do not apply to an export (WP11): **question Q5.126**;
  under its answer (b) a sleep can end the export as `picture-missing`. *Third*, a sleep during a clean-up may use up the
  10 s of `abort()`; `export:file-left` is then reported although the file is removed a moment later, which is harmless.
  *PT5, WD4, WP11; T57a, T102, T105; H2.* **Covered** in Node; no test puts a computer to sleep.
- **I22 The tab is hidden.** The export goes on and needs no timer. The keep-awake lock is lost until the tab is shown. The
  watchdog may take up to 2.5 minutes *(2 until review A1, 2026-12-24)*. *PT5, WD4, KH1; T102, T105; H2 (five minutes).* **Covered** as far as rules can;
  what Chrome does to a tab hidden for long: **Known limit KL6**.
- **I23 The clock is changed.** Set forward, the watchdog may wait once more and the time left disappears for a moment. Set
  **back** by an hour, it hides the time left for 3 s and holds the progress back for at most 100 ms (PT2, PT4). The file is
  not affected. *T27, T29, T105.* **Covered.**
- **I24 A very slow machine.** Each frame, each 10 s of sound, and each block has 60 s. A single step that needs more fails the
  export as `stalled`, at every try. *WD2, WD3; T104, T142.* **Known limit KL7.** Under Q5.126 (b), the real limit for a
  frame of a source file is 10 s.

**The graphics card, the encoders, and memory.**

- **I25 The graphics context is lost.** The export ends as `context-lost`, or by another failure when the graphics process
  itself died. *FR5, EL7; T5, T46; R4.* **Covered**; it cannot be resumed: **KL2**. *(2026-12-29, J13, a limit: after the
  graphics process was ended a third time in one Chrome, the next export failed as `renderer-unavailable`; after the first two
  it worked.)*
- **I26 The browser takes an encoder back.** The WebCodecs specification (section 11) allows it for a codec that made no
  progress for 10 s, when resources are short; one that is working is safe, in a hidden tab too. *(Corrected 2026-12-24,
  review A3, from Mediabunny's code.)* A **video** encoder that was taken back is replaced by the library at the next
  frame, which becomes a key frame, and the export goes on. The **sound** encoder rests while 10 s of picture are drawn;
  if it were taken, the export would end as `encode-failed`, but the library's authors note that Chrome never does that
  in practice. *MW6, MW7; T16, T17.* **Covered**; the lost export is **KL2**.
- **I27 An encoder that stops answering** is noticed by the watchdog and ends the export as `stalled`. *WD3, MW9, EN2; T19,
  T104, T108, T142.* **Covered.**
- **I28 Large photos.** A photo is decoded at full size: up to about 400 MB each at 100 million pixels, two in a transition.
  *FR4; T4.* **Known limit KL13.** Whether it should be reduced first, as architecture §9 says, is **question Q5.128.**
- **I29 The preview is open or playing.** Playback is paused at the start and may be started again; up to five decoders are then
  open. If the browser refuses one, the export fails as `picture-missing`. *XG5, WP6; T117, T131.* **Known limit KL15.**

**Names, edits, and callers.**

- **I30 Characters in the file name.** The browser's sink keeps small letters, digits, `_`, and dashes, at most 100: "Été à
  Paris" becomes `ete-a-paris.mp4`, and a name in Japanese becomes `movie.mp4`. A name in use gets `-2`. *CM6; T64, T129, and
  the sink's own tests.* **Covered**; the lost letters are **KL16**.
- **I31 Edits, another project, or a closed session during an export.** The plan does not change. A session closed too early
  ends the export only while it checks or prepares. *CM5, row 22; T63, T106, T130.* **Covered.**
- **I32 A listener that calls a command.** Allowed at any time, from both kinds of listener. *NM1 to NM14; T69 to T81, T149.*
  **Covered.** States may be joined, so a listener can miss one; `start`'s promise never does.
- **I33 Text, effects, stabilization, ducking, or a changed speed in the project.** The file is as the preview shows and
  plays it today, without them and without a message. *XG3, PS1; T32, T33.* **Known limit KL17.**

**Known limits. KL1 to KL18 were accepted with the plan; KL19 came with its review and describes code that exists.**

| | The limit | What it costs | Fixed or looked at again |
|---|---|---|---|
| **KL1** | Two browser tabs can export at once (Q5.93) | Under one name, the later file replaces the earlier one | Phase 6 stage 6.1: the app runs one window |
| **KL2** | A lost graphics context, an encoder that broke, or a sound encoder that was taken back ends the export (Q5.99; I26) | A long export starts again from the beginning | Phase 9 stage 9.5 |
| **KL3** | A picture this browser cannot decode fails the export and cannot be accepted beforehand (Q5.98) | The failure comes only when the export reaches it, and again at each try, until the clip is removed | Phase 6 stage 6.3, telling it earlier; Phase 8 stage 8.12 and Q8.4, decoding it |
| **KL4** | A file deleted or damaged after this session probed it is not found by the check | The same, until the clip is removed or the app is started again | Phase 8 stage 8.11, with relinking |
| **KL5** | Of two copies of one file, the session uses the first it saw | A sound may be reported as unusable although the project's copy is fine | Phase 8 stage 8.11 |
| **KL6** | A hidden tab loses the lock, and the lock can be refused (Q5.107, Q5.113). Chrome may also slow, freeze, or close a tab hidden for long (not checked) | The computer may sleep and the export wait until it wakes; if the tab is closed, the export is lost | H2 looks at five minutes; Phase 6 stage 6.2; Phase 9 stage 9.5 |
| **KL7** | One step has 60 s (Q5.112, provisional) | On a machine slower than that, no export works. A part that is stuck is noticed after 60 s, in a hidden tab after up to 150 s *(120 s until review A1, 2026-12-24)*. A sleep of less than about 90 s that begins when one step has already taken more than 30 s can still end a healthy export (WD4) | Stage 5.4, once speeds are known; Phase 9 stage 9.5 |
| **KL8** | Closing the page ends the export without a question (Q5.102) | The export is lost. Up to a whole movie stays on disk until the next start; after a crash of the whole browser, Chrome's own temporary file stays *(2026-12-29, R4; 29 MB seen, up to nearly a movie)* | Phase 6 stage 6.3 asks before closing. The temporary file: a known limit, no code change (the user, 2026-12-29, Q5.133) |
| **KL9** | Nothing says beforehand that the disk is too small (Q5.90). A disk that fills during the preparation is reported as a sound that failed | A long export can fail near its end; the reason is only in the log text | Phase 6 stages 6.2 and 6.3 |
| **KL10** | An `abort()` silent for 10 s is given up, and so is a `close()` that was open at a cancel or a stall (Q5.112, EF9) | A partial file until the next start. If `close()` succeeds late, a whole file although the export said `cancelled`. A new export may start while the old file is still open | Not planned; no such silence is known |
| **KL11** | An open save dialog cannot be closed by us (Q5.102) | `cancel()` and `dispose()` wait until the user answers it | Phase 6 stage 6.2; the browser shows no dialog |
| **KL12** | Preparing one sound has 10 minutes (Phase 4 stage 4.1, G5). Opening it afterwards (PS7) has no limit, and the watchdog does not run yet *(2026-12-24, review A7)* | A very long or unusual sound file can be exported only as silence. If an opening never answered, which is not known to happen, the export would stay in `preparing` until Cancel, which works | Phase 9 stage 9.5 |
| **KL13** | Memory is measured for 10 minutes of movie *(30 since 2026-12-28; growth before the sixth minute of encoding, and a leak of up to 5 to 6.5 MB a minute, about 8 on a faster run (J12, 2026-12-29), are not caught, Q5.131 (b); the run of record passes only because of its last reading, J11, accepted 2026-12-29, Q5.134 (a))* and not on the graphics card (Q5.117). Photos are decoded at full size (Q5.128) | Longer movies, files above 4 GiB, and photos near 100 million pixels are expected to work but unproven. The MP4 index grows with the length and is kept in memory | Phase 9 stage 9.5 |
| **KL14** | The picture can be up to one frame (33 ms) longer than the sound, the sound track up to 21 ms longer than the movie (Q5.116). A player that ignores the track's start entry plays the sound late by the encoder's delay, not measured | A small difference at the very end; in such a player, sound slightly late throughout | Stage 5.4 measures it |
| **KL15** | Up to five video decoders with the preview (Q5.84) | Slower; where the browser allows fewer, the export fails | Phase 9 stage 9.5 |
| **KL16** | The browser's file names lose other letters. Finished files collect in the browser's storage, and nothing in the page deletes them (Q5.101) | Only the playground is affected | Phase 6 stage 6.2, whose sink must itself handle characters Windows forbids |
| **KL17** | What the app cannot draw or play yet is missing from the file without a word: text, captions, effects, clip fades, stabilization, ducking, sound at a changed speed (Q5.123) | A finished movie can lack a title or a sound, stay shaky, or have its music as loud under speech as elsewhere | Phase 8 stages 8.5, 8.7, 8.8, 8.9, and 8.14 |
| **KL18** | Exports with sound are tested on this one Windows machine only; CI has no AAC encoder (Q5.119) | A change that breaks them passes CI | Phase 6 stage 6.4 |
| **KL19** | The store keeps the newest 50 diagnostics of all kinds (`DIAGNOSTIC_LIMIT`) *(2026-12-24, review A5)* | A project with more than 50 accepted gaps, such as one whose drive is missing, loses its first gap reports and every older diagnostic from the list. All those found by the check were in the answer `problems` | Phase 6 stage 6.3, with what the user sees of diagnostics |

Where the table names Phase 9 stage 9.5 for KL2, KL7, KL12, KL13, or KL15, a desktop computer is meant too (NS24).

Q5.125 (b) or (c), if chosen, adds one more: a movie with more than about 93 minutes of prepared sound cannot be exported. Q5.126
(b) would add another: a picture that takes more than 10 s, or a sleep during one, ends the export.

**Gaps, repaired on 2026-12-24.** Four had one reasonable repair; IG3 turned out to be a choice and became a question.

| | What was wrong | The repair | Where |
|---|---|---|---|
| **IG1** | WD4 compares with the **last sign**. After an hour's sleep that sign is always more than 120 s old, so the watchdog waits again for ever, and a stuck export never ends | A timer that fires late becomes the new starting point: the next 60 s are counted from it *(the limits changed the same day, review A1: WD4 has them)* | WD4; T105 adds: late once, then silent for 60 s, ends as `stalled` |
| **IG2** | With the clock set back, "100 ms since the last change" and "the first 3 s" are not over until the old time is reached again. *B4* says that only the time left is disturbed | A clock that went back starts these spans again from now | PT2, PT4; T27 and T29 one case each |
| **IG3** | The frame source ends a request after 10 s (`requestTimeoutMs` in `frame-tuning.ts`). That is a second, shorter limit beside Q5.112's one watchdog, and it does not know about sleep | The export worker makes its source with the longest limit a timer can have, through the existing `tuning` option; the watchdog alone decides. Architecture §9 says otherwise today, so this is **Q5.126 (a), open** | *B7*, WP11; T57a |
| **IG4** | An accepted file that was replaced by one of the same size is exported and not reported. T146 expects a diagnostic for every accepted `changed` | Report `changed` when it is accepted, as the plan's own problems are. The picture stays what the preview shows | DX3; T112 one case; T146 says which size its file has |
| **IG5** | Chrome's `.crswap` file is not in the hook's list of staged files, so T139 and R4 could miss a movie-sized leftover | `files()` lists every name in the hidden folder; T139 and R4 report a `.crswap` separately | *B8*; T139, *D11* |

*Checked in the code at `fbb4f7a`:* the cache's eviction and what it spares, the readers' lock, the 10 s limit, the size
comparison, the photo limits, the file-name rule, where a session keeps a file's place, how the compiler cuts sound, and
Mediabunny's fields for large files. *Read:* the WebCodecs specification, section 11 (draft of 2026-11-19). *From general
knowledge only:* that timers count the time asleep, and what Chrome does to tabs hidden for long. Nothing was run.

### J. Not in this stage (accepted 2026-12-24)

Written under the recommended answers, as *B* to *I* are. What this stage does not build, so that nobody takes it as covered.
Most places below are already recorded in a stage's text, the architecture, or a question. **(proposed)** marks a place, or the lack of
one, that this part proposed and that you accepted with the plan. The known limits KL1 to KL19 have their places in *I*; they are repeated here only where
a later document needs an entry or where no stage takes them.

**Left to a stage that exists.**

| | Not built here | Where it goes |
|---|---|---|
| **NS1** | Export presets as data, hiding those this browser cannot encode, the reason, and asking again after an `unknown` answer. Here there is one settings constant (Q5.85) | Stage 5.4 |
| **NS2** | The measured proof of length, frame count, and sound in sync within one frame; the player criterion; the export smoke test and its conventions. H1, T122, and T124 are a first look | Stage 5.4; in Electron, Phase 6 stage 6.4 |
| **NS3** | Better numbers for bitrate, key frames, and the 60 s watchdog (Q5.86, Q5.112), once speeds are known | Stage 5.4 for this machine; Phase 9 stage 9.5 for phones |
| **NS4** | 4K, 60 fps, and the rest of the preset list. 720p comes earlier only if a target refuses 1080p (Q5.2) | Phase 8 stage 8.12 |
| **NS5** | Every screen: the **Export button**, the **Export dialog**, the **Export progress dialog**, the wording of refusals, problems, failures, and `export:*` diagnostics | Phase 6 stage 6.3; Phase 9 stage 9.4. The playground's two buttons and its link are test surfaces |
| **NS6** | Three things the wireframes show and the controller does not give: the work still to do *before* Export is pressed, the place to save chosen *inside* the dialog, and a small picture of the current frame | Phase 6 stage 6.3 decides each with the Designer. The picture would need a new worker message **(proposed)** |
| **NS7** | Opening the finished file or its folder (Q5.90). No wireframe shows it | Phase 6 stage 6.3, if you want it **(proposed)** |
| **NS8** | Asking before the window closes during an export (Q5.102), and a warning when the disk looks too small (KL9; it may need a change to `ExportSink`, which is a question for you) | Phase 6 stage 6.3 for the first; 6.2 and 6.3 for the second |
| **NS9** | Electron: its `ExportSink` and `KeepAwake`, their IPC channels, the granted lock, a hidden or minimised window | Phase 6 stage 6.2 |
| **NS10** | macOS and Linux. The encoders are untested there (Phase 7 stage 7.1, no machine) | Phase 7 stage 7.1; Phase 10 stage 10.2 |
| **NS11** | The FFmpeg sidecar, intermediates made before an export, an encoder where the browser has none (AAC on Linux), and WebM with VP9 and Opus as the last resort. Here such an export is refused as `unsupported` | Phase 8 stage 8.12 |
| **NS12** | Android: the sink to MediaStore, AAC through MediaCodec, the lock on a device | Phase 9 stage 9.3 |
| **NS13** | Android: pausing in the background and going on afterwards; deleting what a killed export left, with an offer to start again; waiting for a lost graphics context (Q5.99 (b)) | Phase 9 stage 9.5 |
| **NS14** | What the app cannot draw or play yet is not in the file either (KL17): text and captions; effects and clip fades; sound at a changed speed; ducking; stabilization | Phase 8 stages 8.7, 8.5, 8.8, 8.9, and 8.14 |
| **NS15** | Ducking and stabilization differ from the rest of NS14 in one way: a project can store both, but the compiler passes neither on (`audio-segments.ts`; no mention of stabilization in `edit-plan/`), so Phase 8 adds them to the plan first. Q5.123, XG3, I33, and KL17 name them since the repair of 2026-12-24 | Phase 8 stages 8.9 and 8.14 |
| **NS16** | The analysis job for stabilization, which architecture §11 names among the work done before encoding | Phase 8 stage 8.14, which adds it to `preparation.ts` |
| **NS17** | Finding a file again by its fingerprint (KL4, KL5), and photos above 64 MiB or 100 million pixels | Phase 8 stage 8.11; Phase 8 Q8.4 |

**Nowhere yet.** No stage has these. All are **(proposed)** as "not planned"; if you want one, it needs a place first.

- **NS18 On the desktop, going on with an export that failed or was interrupted,** or an offer to start it again. The offer is
  planned for Android only (NS13). The next start only deletes what is left.
- **NS19 A queue of exports,** or several at once (Q5.93).
- **NS20 A part of the movie, the picture alone, or the sound alone.** The specification has only the whole movie.
- **NS21 Anything more in the file:** title and date, chapters, a subtitle track, a second sound track, HDR. The renderer works
  in 8-bit sRGB (architecture §8).
- **NS22 A bitrate and frame rate chosen by the user.** An open question of the wireframes ("Advanced"); yours to answer.
- **NS23 A system notification** when the export ends.
- **NS24 Long exports on a desktop computer** beyond the 10 minutes of T151 *(30 since 2026-12-28)*: an hour, a file above 4 GiB, very large photos,
  graphics card memory (KL13), five decoders on another computer (KL15), a sound that needs more than 10 minutes (KL12).
  *I* sends these to Phase 9 stage 9.5, whose text covers phones and, by name, only a few desktop runs. P3's entry there must
  say "desktop too", or they stay without a place.
- **NS25 Running the memory measurement again.** `pnpm measure:export` is outside the gate and on no schedule. After this
  stage, nothing makes a later change to the loop, the writer, or the renderer run it.
- **NS26 An `abort()` that stays silent for 10 s** (KL10).
- **NS27 Chrome's own temporary file after a crash of the whole browser** (KL8). A known limit by the user's decision of 2026-12-29 (Q5.133): no code change.

Out of the project's plan altogether: exporting on Android while the app is in the background (architecture §13.3), and iOS
(§13.4).

**What other documents gain when the stage closes.** P adds these, dated, under the accepted answers. Nothing is edited now.

| Document | Entry |
|---|---|
| Stage 5.4 (P1) | *H*'s list of what is left to it; KL7 and KL14; that waiting for prepared sound is built here and only checked there; `export-projects.ts`, `read-movie.ts`, and the hook as its starting point; the numbers of NS3 |
| Phase 6, stage 6.1 | One window also answers KL1, two exports at once |
| Phase 6, stage 6.2 | The granted lock in Electron (Q5.114); a hidden or minimised window during an export (KL6); an open save dialog, which holds up `cancel()` and `dispose()` (KL11); file names with characters Windows forbids (KL16); the disk warning (KL9) |
| Phase 6, stage 6.3 | One export controller per session, disposed before playback and the session (XG6); its listeners *may* call commands, unlike playback's; playback paused by the app at the start (Q5.104); asking before closing (KL8), and then ending the three parts in XG6's order, waited for (Q5.127); a picture that cannot be decoded, told early (KL3); what the user sees of problems, failures, and a cancel that came too late (Q5.103), and of more than 50 diagnostics (KL19); text or speed offered before they can be drawn or heard must say so (Q5.123); NS6, NS7, and the disk warning |
| Phase 6, stage 6.4 | Exports with sound run nowhere but on this machine (KL18); a file's colours were compared only loosely, within 16 (EC7), so "matches the preview in content" needs a measure of its own |
| Phase 8, stages 8.5, 8.7, 8.8, 8.9, 8.14 | Once drawn or played, the feature is also checked in an exported file (KL17, NS15); 8.14 adds its job (NS16) |
| Phase 8, stage 8.11 | KL4 and KL5 |
| Phase 8, stage 8.12, and Q8.4 | KL3; NS4 and NS11 replace today's `unsupported` |
| Phase 9, stage 9.3 | The granted lock on a device (Q5.114); the page writes one block of about 1 MiB at a time and waits for the answer, to be set beside the channel's own acknowledgements |
| Phase 9, stage 9.4 | As stage 6.3, for the phone's screens |
| Phase 9, stage 9.5 | KL2 with Q5.99 (b); KL6 and KL7; KL12, KL13, and KL15, each "on the devices and on a desktop" (NS24) |
| Wireframes (the Designer, not P) | Note 7 of the dialogs says that diagnostics "never block preview or export". Under Q5.95 (a) to Q5.98 (a) a missing file asks first, and an unexpected gap fails the export. NS6 too. *(2026-12-29: still open for the Designer; the wireframe is not changed)* |

Phases 7 and 10 gain nothing: stages 7.1 and 10.2 already name macOS and Linux. The architecture, glossary, test
instructions, `AGENTS.md`, roadmap, and the specification's two drafts are P2's to P4's work (*F*).

*Checked:* the stages' texts in Phases 6 to 10, architecture §11 and §13.3, the wireframes' dialogs, and `core`'s model and
`edit-plan/` for what is stored and not compiled. No question is added by this part.

### K. Not checked, and conflicts (2026-12-24; settled the same day)

Two lists, collected from the notes of the runs that wrote *A* to *J*, §5, and the code at `fbb4f7a`: what this plan relies on
without having run or measured it (K1 to K20), and where two documents, or a document and the code, say different things
(K21 to K45), and what the plan's review changed (K46). Each conflict was looked up again in both files before it was written here.

**Settled on 2026-12-24, with the plan's acceptance:**

- **A conflict that names a question** is settled by that question's answer, (a) each (§5).
- **Where no question covers it and this part has a proposal,** the proposal is accepted: **K30, K33, K34, K40, K45**, and
  the wording proposed in **K31**. K41's stop, if CI lacks an H.264 encoder too, stands.
- **Where this part has no proposal,** nothing is decided; the later stage it names decides: **K36** and **K37** in Phase 6
  stage 6.3, **K39** when stage 5.4 is planned.

No other document was changed for this. The changes follow in the plan's P sessions, or with each document's owner.

*What was run while planning,* and nothing else: ESLint on the planned import lines (*E*), and `tsc` on *B*'s declarations
in a scratch folder, repeated today on the present text (no error). No test, build, browser, or export has run.

**Not run or measured.** "None" means that this stage does not show it at all, and you accept that with the plan.

| | What the plan relies on | What is known today | Shown by |
|---|---|---|---|
| **K1** | A `VideoFrame` made from a WebGL2 `OffscreenCanvas` has the drawn pixels | Nothing. The prototypes and the fixture generator used 2D canvases | **C1, then C2.** If it fails, the stage stops (Q5.76) |
| **K2** | The encoder keeps the preview's colours, within 16 | Nothing; 16 is a guess | C4; T123 (C19). Only a loose comparison |
| **K3** | Chrome encodes with our settings at 1920 × 1080, and at 320 × 180 with the same level | 1080p H.264 and AAC worked in Electron 45.5.0 on Windows, with our own encoders instead of the library's (Phase 7 stage 7.1) | C1, C4. **None** for the tall size, 1080 × 1920: no test encodes it |
| **K4** | Mediabunny 1.66.5 works as *B2* and *C* read it: it waits at 4 queued frames, may write a place in the file twice, puts the index at the end, and ends a cancel | Read in its installed code. The documentation service had 1.66.4 | C4 in Chrome; C3 runs over a fake output *(2026-12-24, review B11)*. **None** for an encoder that never answers: a precaution, not a known fault |
| **K5** | The library corrects AAC's start delay | Read in its code; the size of the delay is not known | C4; T122 and T124 (C19), within 50 ms. The exact sync is stage 5.4's |
| **K6** | How fast an export is | No export has been timed on any machine, nor 1080p in software, nor the mixing of 10 s of sound | C1, C4, C19, C22, C25. **None** for the mixing alone |
| **K7** | Memory stays flat | By design only | **C25** and R4, for 10 minutes. **None** for the graphics card's memory, an hour, or a file above 4 GiB (KL13) |
| **K8** | The memory measurement itself: Chrome's processes show as one tree, the number is steady enough, and only a real profile keeps files on disk | The last point is from general knowledge | C23's short try |
| **K9** | Writing blocks of 1 MiB to the browser's storage is fast enough | Nothing | C25, only as part of the whole |
| **K10** | Five video decoders can be open at once (Q5.84) | Nothing | **None.** T131 plays photos while it exports |
| **K11** | `app-state`'s root is small enough for a worker, without React | It runs only on the page today | C16 |
| **K12** | Headed Google Chrome grants the wake lock, and the lock keeps Windows awake | Granted in headed Chromium | C1, T150 (C22, C24); H2, step 1. Electron and Android: Phases 6 and 9 |
| **K13** | An export goes on in a hidden tab, and after the computer has slept | From general knowledge: hidden tabs' timers are slowed, and timers count the time asleep | H2, step 2: five minutes hidden. **None** for longer, or for a real sleep: T105 uses a false clock |
| **K14** | CI's Linux Chrome has an H.264 encoder, which every export test there needs | Not recorded anywhere. That it has no AAC encoder is written in several places, but no test asserts it | Only a push (*F* proposes one after C22) |
| **K15** | After a crash nothing stays on disk but what the next start deletes | Read in our code. Chrome's own `.crswap` file is not covered | T139 for a reload (C20); R4 for crashes; IG5 |
| **K16** | The export also ends when the graphics process dies, or when Chrome takes the sound encoder back; a video encoder is replaced (I26; *2026-12-24, review A3*) | The WebCodecs specification and Mediabunny's code, read | R4 for the first. **None** for the second |
| **K17** | Probing every file first is quick, also for many or very large files | A probe reads at most a few megabytes for its fingerprint; never timed | **None** |
| **K18** | Q5.125's failure (the first sound deleted while the next is prepared) is real, and an open sound prevents it | Read in `cache-area.ts` and `source.ts`, not reproduced. `media`'s own tests show, with a small budget, that a sound held by a reader, in another context too, is not deleted | T38a (C6) and T125a (C19): the page holds the sounds. **None** with more than 2 GiB of real sound |
| **K19** | The movie looks and sounds good on real photos and videos, and plays in other players | Nothing | H1: one movie, two players, your eyes. The rest is stage 5.4's |
| **K20** | The numbers: 60 s, 10 s, 2 s (Q5.112), 100 MB (Q5.117), 3 minutes (Q5.118), 2 per channel (C1), 8 Mbit/s (Q5.86); and the counts of tests and sessions | Chosen, not derived | C4, C22, C24, and C25 replace some with measurements. **None** shows that 60 s suits a slow computer (KL7) |

*Measured by the plan's review (2026-12-24, Chrome 159, headless and headed, in a scratch folder), with plain clears of the
canvas and not with our renderer:* a `VideoFrame` from a WebGL2 `OffscreenCanvas` in a worker had the drawn pixels (K1); one
colour, 0, 128, 64, came back from H.264 as 0, 128, 66 (K2); the library wrote blocks of at most 1 MiB, one at a time, with
the index at the end, and two of them did share a buffer, so MW4's copy is needed (K4); a click at 1.000 s was heard at
1.001 s (K5); 600 frames of 720p with 20 s of sound took 5.2 to 5.4 s (K6). These are early signs. C1 and C4 are still the
proof.

Electron, macOS, Linux, and Android are not touched by this stage at all (NS9, NS10, NS12). *H* lists four more things that
no test shows in full.

**Conflicts between the architecture and the plan.** Under the answers of 2026-12-24, P2 changes the architecture, from the
code. Until then the architecture keeps its present words, and these differences are known.

- **K21 The order of picture and sound.** Architecture §11's diagram: "loop each frame n", and after its end "loop each
  audio chunk". The same section: the muxer "never holds the whole file in memory". Taken literally, the first breaks the
  second, since the muxer keeps all pictures until sound arrives. The plan alternates every 10 s. **Q5.81.**
- **K22 The thread.** §11's diagram draws the export in the "Engine worker", and §8.2 knows one engine worker, which draws on
  the page's canvas. The plan has a second worker with its own canvas and graphics context. **Q5.77.**
- **K23 Who waits for the encoder.** §11: "The controller pauses rendering while `encodeQueueSize` is above a
  threshold"; this stage's Outcome says the same. In the plan the library waits, at its own fixed 4 (W8). **Q5.79.**
- **K24 Who touches Mediabunny.** §9: "only `src/mediabunny-input.ts` touches Mediabunny"; §4 says the same as a convention.
  The plan adds `movie-writer.ts`. **Q5.78.**
- **K25 How many decoders.** §12: "with the preview's two up to three decoders run at once". The plan: up to five. **Q5.84.**
- **K26 Progress.** §11: pending jobs "run first and report progress", and two lines later "Progress and ETA come from the
  frame index". Jobs have no frames. The plan counts sounds first, then frames. **Q5.108.**
- **K27 The time limit for a picture.** §9: "Every request settles within a timeout the pool owns (10 s, queue time
  included)". WP11 lifts that limit for the export, so that the one watchdog of Q5.112 decides. **Q5.126,** added when IG3
  was repaired; under (a) or (c), P2 adds the exception to §9.
- **K28 The size of photos: new, found while writing this part.** §9, *Image decode*: photos are "downscaled to the largest
  size needed (export resolution × maximum Pan & Zoom factor)". The code can do that (`photoMaxSize` in
  `packages/media/src/frame-source.ts`), but only tests set it, although Phase 3 stage 3.3 left it to this phase (its *Plan*,
  *Q*). Photos are decoded at full size, up to the graphics card's limit (I28, KL13), in the preview today and in this plan's
  export. **Q5.128,** added on 2026-12-24. The plan assumes (a), full size; P2 then corrects §9.

**Conflicts with this stage's own text, and with other stages.**

- **K29 "Cancel at any point leaves no output file"** (criterion). Phase 3 Q3.15 and architecture §13.1: `abort` "may lose the
  race against a `close` that has already begun replacing the name", and then the whole file stays. **Q5.103.** Its
  proposed sentence was amended on 2026-12-24 for one more case (W2): `close()` and `abort()` both silent, then `close()`
  succeeding, which Q5.112 (a) now names too. Both were answered (a), together.
- **K30 Where waiting for prepared sound belongs.** This stage's Outcome: export "runs pending jobs first". The criterion that
  checks it is in stage 5.4: "export waits until the prepared audio of every asset its plan hears is ready". The plan
  builds it here and closes it there (*H*). *No question covers this.* **Accepted 2026-12-24:** the criterion stays in 5.4.
- **K31 The same criterion against Q5.96 (a).** It goes on: "so the mixer never reads `not-prepared` during an export". With
  the user's consent, a sound that could not be prepared is exported as silence, and then the mixer does read it. **Q5.96**
  covers the behaviour, not the criterion's words. **Accepted 2026-12-24:** P1 adds "except a sound the user agreed to lose".
- **K32 The lock.** Outcome: "`KeepAwake` is held throughout"; the wireframe: "The computer stays awake until export ends". The
  plan takes the lock only after the file dialog, goes on when it is refused, and loses it in a hidden tab (W9, KL6).
  **Q5.100, Q5.107, Q5.113.**
- **K33 Stage 7.1.** This stage "depends on" it, and §7 says it "passed on Windows". Phase 7's table says *In progress*, because
  macOS and Linux are untested; its text allows Phase 5 to "rely on WebCodecs on Windows only". So nothing blocks this
  stage. *No question covers this.* **Accepted 2026-12-24:** that is enough, as Phase 7 already says.
- **K34 Phase 6 beside this stage.** Phase 6's handoff: "Stage 6.1 can start earlier, in parallel with Phase 5". *G* assumes
  that it does not: both change `eslint.config.js`, `tools/lint/package-boundary.test.ts`, and the root `package.json`, and
  6.1 also installs Electron. *No question covers this.* **Accepted 2026-12-24:** 6.1 waits until this stage is Complete.

**Conflicts with the specification, the wireframes, and the UI vocabulary.**

- **K35 Problems that stop an export.** Wireframe of the dialogs, note 7: "Diagnostics never block preview or export". The plan
  asks first when a file is missing, and fails the export on an unexpected gap. **Q5.95 to Q5.98.**
- **K36 The place to save.** The wireframe has "Save to … Browse…" inside the **Export dialog**, before *Export* is pressed,
  and the UI vocabulary lists "the destination" there. `ExportSink.open` asks and opens in one step, after the start.
  Q5.100 mentions it and leaves it to Phase 6. **No proposal here: left to Phase 6 stage 6.3.** A change of the adapter
  would be a question of its own.
- **K37 What the dialogs show.** Wireframe note 2: "Jobs the export needs are listed before it starts"; the UI vocabulary: "see
  **pending work** before export starts"; and the progress dialog has a picture of the "Current frame". The controller
  tells the work only after the start, and gives no picture (NS6). **No proposal here: left to Phase 6 stage 6.3.**
- **K38 Ducking and stabilization are missing without a word.** Specification §8: "When ducking is on, the music volume is
  lowered automatically"; §7: "Apply video stabilization"; §1: an export is made "from the current edit". The project file
  stores both. `core` compiles neither (`audio-segments.ts`: "Ducking is not compiled"), so preview and export leave them
  out silently. Nothing in the app can switch them on yet; only a file made elsewhere can hold them. Q5.123 covers text,
  captions, effects, clip fades, and changed speeds, and since the repair of 2026-12-24 these two as well, as do XG3, I33,
  and KL17 (NS15). **Q5.123.**
- **K39 Presets that cannot be used.** Stage 5.4: such a preset "is not offered, and the reason is available"; architecture §11:
  "offers only presets the capability profile supports". Wireframe note 1: "Unsupported presets stay visible but disabled,
  with the reason"; the UI vocabulary says the same. This stage has no presets. **No proposal here: left to stage 5.4's plan.**

**Conflicts between other documents and the code.**

- **K40 `renderFrame`'s form.** ADR-0002: `renderFrame(plan, t, target)`. Architecture §8.1 and the code also take `sources` and
  `options`. This is older than the stage, and the decision itself is kept. *No question covers this.* **Accepted 2026-12-24:**
  the ADR stays as it is, since decisions are not rewritten.
- **K41 Which encoder CI lacks.** `AGENTS.md` and the test instructions: the generator "needs Chrome's H.264 and AAC encoders, so
  it runs on Windows or macOS, never in CI". That can be read as if Linux had neither. Phase 3 (FX2) and
  `capabilities.spec.ts` name AAC only, and H.264 there is unknown (K14). **Q5.119** covers AAC. *Without a question:* if
  H.264 is missing too, no export test can pass on CI, and work stops for a new question.
- **K42 The page's ending.** XG6 sets an order of closing. In the code, nothing but a test calls
  `PlaygroundPlayback.close()`, and no file of the playground or of `app-state` listens for the page's end. Having C16 add
  such a caller, as *H* first proposed, would be Q5.102 (b), which is not recommended. So this is a choice: **Q5.127,**
  added on 2026-12-24. The plan assumes (a): one function, called in Chrome by the hook, never by a closing page.

**Where parts of this plan did not match each other.** Defects of the text, not choices; repaired on 2026-12-24.

- **K43 Questions that said less, or something else, than the rules made from them.** The questions' texts now say what the
  rules do; none is answered by that:
  - Q5.102 (a) and *A3* waited for the write in flight before the file is aborted; EN2 calls `abort()` at once, which waits
    itself.
  - Q5.107: "only the time left and the watchdog" use a timer; PT2 has one, and PT3, the time left, has none. PT5 holds
    either way: the export needs no timer to go on.
  - Q5.82 gave the worker `{ access, appPaths }`; *B7* adds an optional `frameSource` and `soundSource`, which Q5.120 (a)
    needs.
  - Q5.120: a fault "at the given time"; *B8* counts requests, because a photo is asked for once.
  - Q5.91 (a) said that no configuration file changes; the memory run changes five (Q5.117, Q5.122).
- **K44 Repairs written in:** *G*'s four gaps; *H*'s cases 2 to 4; IG1 to IG5, of which IG3 became Q5.126; NS15 with K38; the
  "desktop too" of NS24; KL1's place, stage 6.1; *A7* and *B*'s opening; and K43. One rule was added (WP11), and nine test
  cases: seven in Node and two in Chrome. After them, Q5.125 (a) was worked in: one more rule (PS7) and 16 test cases, 15
  in Node and one in Chrome.

**What is out of date because this plan now exists.**

- **K45 The handoff.** Until 2026-12-24, §7 and its starting prompt announced this plan as still to be written, as did the
  roadmap and `AGENTS.md` (*Current phase*), and §6 had no line about it. **Accepted and done 2026-12-24:** the status line,
  §2, §6, §7 with a new starting prompt (its copy is `C:/tmp/phase5-start-prompt.md`), the roadmap, and `AGENTS.md` now say
  that the plan is accepted. No question was open then. *(The review then added Q5.129, and C23 added
  Q5.130, both answered 2026-12-25, (a); C25 added Q5.131, answered 2026-12-28, (a), then (b); the next free number is Q5.132.)*

**What the plan's review changed (2026-12-24).**

- **K46 The findings, and where each repair is.** Two Reviewer runs, by reading and with scratch measurements.
  - *Rules and limits:* A1, WD4 and T105; A2, EF7, EF9, EN2, WD5, row 23, and T92; A3, I26, KL2, and K16; A4, MW2, EL1, and
    two comments in *B2* and *B7*; A5, DX3 and KL19; A6, NM1, NM12, and T95; A7, KL12; A9, EL10. A9 also proposed to dispose
    the frame source at `stop`, for a quicker answer. That is not built: the 2 s hold without it.
  - *Sessions and tests:* B1, C1 and C2; B2 and B3, `holdJob` and `failJob` in *B8*, T132a, T133, and T145; B4,
    `export-media.ts` in C17, for T151 and H1; B5, `MOVIEMAKER_EXPORT_MINUTES` in T151 and C23; B6, T146; B7, T150; B8,
    C18 may be split; B9, *D11*; B10, T81; B11, C3, C4, and K4; B12, FR1 and T1; B13, `installExportHook`.
  - *For you:* A8, what a consent covers: Q5.129, answered 2026-12-25, (a), so nothing changes.
  - *Counts:* five Node cases more (T92 two, T105 two, T95 one) and one new file; no rule, test number, or session more.

**What sessions C1 to C8 corrected (2026-12-24).**

- **K47 Wording only:** no name of *B*, no threshold, and no criterion changed. Each place carries its date and session.
  - *From C1:* T147 uses `mp4a.40.99`. The table of D8 no longer expects a refused lock from a headless run. That Chromium
    refuses it (Phase 3 G12, stage 5.3's 2026-12-06 criterion) was seen in Playwright's headless Chromium; Google Chrome
    grants it. T150's headed run stays the one that counts. Where no run is refused, T150's *Lock refused* half runs nowhere
    in Chrome, and T94 alone, over a fake, shows KH2. Where this plan says "headless (software)" of Google Chrome, read
    "headless": on this machine it draws on the graphics card, and software needs `--disable-gpu`.
  - *From C4:* MW2 (its bound needs EL1's order), MW9 (the open calls answer at once, the promise of `cancel` waits), T123
    (flat places, squares of 5 × 5; the limit stays 16), and T151 with C23 (the default minutes are measured).
  - *From C5:* SZ2, a tie goes up. *Counts:* 29 cases more than planned in C3, C6, C7, and C8.
  - *Answered of the table above:* K1; K2 and K5, loosely, as T123 and T124 will; K3 but for the tall size; K4 but for an encoder
    that never answers; K6 but for the file and the messages, and for the mixing (C4 used a generated sound); K12's first
    half. The others stand.

**Where sessions C9 to C15 depart from the plan (2026-12-25).**

- **K48 Tests and one reading;** no name of *B*, no rule, no threshold, and no criterion changed. For R to look at.
  - *C9, CM1 and CM10 over NM1:* a `start` after `dispose` answers `disposed` also while the run is still ending, since CM1
    names `disposed` first. NM1's "`busy` while a run goes on" holds for a controller that is not disposed.
  - *C13, T106:* its five `dispose` rows end with a `start` refused `disposed` instead of a new export that ends as `done`.
  - *C14:* T69 has 16 cases instead of 20. T71 cannot have a late `open` during the next run: a cancel waits for the file
    (EF3), so no next run begins before `open` has answered. T110 uses a failing `close` as the third cause at one await.
  - *C14, not tested again:* the guards of `onPrepared` and of the asset check can be taken out without a test failing; they
    are believed redundant.

**Where sessions C16 to C24 depart from the plan (2026-12-25).**

- **K49 Tests, the page, and one fix;** no name of *B*, no rule, no threshold, and no criterion changed. For R to look at.
  - *C16:* the export's status is a plain `<p>`, not `role="status"`.
  - *C18:* a fix in `media` (`7901e18`): the movie writer counted a block after its buffer had been transferred.
  - *C19, T123:* the fourth place compared is a point of the ring; the limit stays 16.
  - *C20, T135:* Chrome's first write is a header of 44 bytes, made while `encoding`, so the case holds the first write after
    `finishing` has begun. *T134:* the second photo is frame request 2.
  - *C21, T145:* with consent the diagnostic is `sound-missing`, which replaces `sound-not-prepared` under the same key
    (DX3); the music is listened for from 0.55 to 0.95 s.
  - *C22, T150:* its *Lock refused* half never runs in Chrome, which grants the lock headless too (K47).
  - *C23, T151:* the spec starts Chrome itself, with a temporary profile folder, and joins it over the DevTools protocol;
    *D9* names a persistent context, which times out here. The profile is as real as *D9* asks. The noise is Q5.130,
    answered 2026-12-25, (a): the noise stop applies to the means, and the spec stays as built. *(2026-12-28: C27 changes its
    pass rule, Q5.131 (b).)*
  - *C24:* `needEncoders` asks again while a check answers `unknown` (`59e2fb2`), stricter than before.

**Notes that were checked and left out.** ADR-0008 fits the plan: a worker, chunks of 10 s, an `AudioEncoder`, though the library
makes it. ADR-0002's sentence that problems "never stop preview" says nothing of exports. Android pauses an export in the
background (architecture §13.3) while the browser goes on (Q5.107): two platforms, no contradiction. H1's early look at a
player repeats stage 5.4's criterion and does not replace it. The note that `AGENTS.md` calls both encoders missing was too
strong; K41 has its real words.
