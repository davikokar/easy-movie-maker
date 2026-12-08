# Phase 4 — Audio

**Status:** Not started · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 4.1 | Audio preparation | Not started |
| 4.2 | Shared mixer | Not started |
| 4.3 | Preview host | Not started |
| 4.4 | Preview clock | Not started |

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
    at a speed other than 1, and source times at or past the asset's probed duration, play
    silence.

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

### 4.4 Preview clock

- **Outcome:** the `AudioContext` clock as master, corrected with `getOutputTimestamp()` and
  `outputLatency`. The engine renders at the corrected position and drops late frames. The clock
  runs when there is no audio (architecture §10.3).
- **Owner:** Coder.
- **Depends on:** 4.3, Phase 2 stage 2.4.
- **Exit criteria:**
  - A sync test pattern (flash and beep) plays in the playground with the offset measured on the
    development machine and recorded in the stage log.
  - A project with no audio plays at the right speed.

## 4. Decisions already taken

- One mixer for preview and export, fed by prepared PCM; no `OfflineAudioContext` (ADR-0008).
- Preview never time-stretches in real time (architecture §10.2).
- `audio` imports only `core` and the `platform` interfaces, never `media` (architecture §4;
  Phase 0 Q0.8, 2026-11-26).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q4.1 | Which resampler? | A small in-house windowed-sinc resampler in TypeScript, tested against reference signals. It avoids a dependency, and only one rate conversion target exists. Revisit if quality or speed falls short. | 4.1 |
| Q4.2 | Is the playground cross-origin isolated? | Yes. Serve it with COOP and COEP headers so the `SharedArrayBuffer` path is exercised. Keep the fallback tested. | 4.3 |
| Q4.3 | Format of the prepared PCM cache? | Raw interleaved 32-bit float with a small header (format version, rate, channels, frames). | 4.1 |
| Q4.4 | Crossfade gain curve for embedded audio during a transition? | Equal-power. A linear crossfade dips audibly in the middle. | Moved 2026-11-29 to [Phase 1 Q1.12](phase-1-core-model.md#5-open-questions), because the edit plan compiler (stage 1.4) computes the envelopes; stage 4.2 evaluates them with `gainAt`. **Resolved 2026-11-30** with Phase 1 Q1.12, as recommended: equal-power (`sin` in, `cos` out); fades linear in amplitude |
| Q4.5 | May `audio` import `media` for decoding and the job scheduler, or are they connected in `app-state`? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): `audio` does not import `media`. `audio` declares the prepared-PCM reader the mixer needs as its own interface, `media` implements it without importing `audio`, and `app-state` or the app's worker start-up connects them. Consequence for 4.1: decoding (Mediabunny, `AudioDecoder`) and the job scheduler are in `media`, which cannot import `audio`; the 4.1 plan says where resampling sits and how the job reaches it, together with Q4.1. | 4.1 |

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

## 7. Handoff

- **Read first:** architecture §10, ADR-0008, Phase 1 Q1.3.
- **Do next:** after Phase 3 stage 3.5, answer Q4.1 and Q4.3 and start stage 4.1 (Q4.5 is
  resolved; its consequence for 4.1 is part of that stage's plan). Phase 1 is complete
  (2026-11-30) and Q4.4 is resolved: stage 4.2 reads the plan's `AudioSegment` and `GainEnvelope`
  types and evaluates envelopes with `gainAt`, all from `@moviemaker/core` (architecture §7;
  Phase 1 stage 1.4 *Handed on*). Answer Q4.2 before 4.3.
- **What Phase 3 stage 3.5 gives 4.1, and two findings for its plan** (2026-12-08; Phase 3 stage
  3.5 *Result*, Implemented, awaiting Phase 3 Q3.30 and Q3.31): `media` has a job scheduler
  (priorities, joined duplicates, cancellation, progress, timeouts) run by an app-owned job worker
  through `startMediaJobWorker` and `createMediaJobClient`, and a thumbnail cache in
  `AppPaths.store('cache')` (architecture §12). **First:** `JobKind` is closed (`probe`,
  `thumbnail`) and `startMediaJobWorker` builds only those two, so the app cannot register an
  audio preparation job as Phase 3's plan assumed ("registers without `media` importing
  `audio`"). **Second:** the thumbnail cache's eviction counts every file of the `cache` area but
  its index and deletes the least recently used, so a prepared-PCM cache in the same area would
  be counted against the thumbnail budget and evicted by it. 4.1's plan proposes how each is
  solved (for example a job registration option and a cache area or name prefix of its own),
  each a change to `media`'s public shape and so a question for the user.
