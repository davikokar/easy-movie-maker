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
  - *Added 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) G47 and G66, carried when Phase 3
    was archived):* the commits up to `6f88f6e` were pushed on 2026-12-09, and CI's run of that
    head is the first of Phase 3's `capabilities.spec.ts` and `jobs.spec.ts` on Linux Chrome. The
    user reports its result from the repository's *Actions* page, and the Planner records it in
    §6 before this stage's plan is accepted, since this stage builds on the job worker; a
    failure stops for the user, and no assertion is loosened.
  - *Noted 2026-12-09 ([Phase 3](phase-3-media-and-platform.md) stage 3.4 G37):*
    `probeMediaCapabilities` keeps its answers keyed by the identity of the checks and ignores
    the timeout; if this stage asks with audio checks or a timeout of its own, its plan revisits
    that.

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
| Q4.1 | Which resampler? | **Resolved 2026-12-09, as recommended:** a small in-house windowed-sinc resampler in TypeScript, tested against reference signals; no dependency. Where it sits (`media`, beside decoding, or `audio`) is stage 4.1's plan, with Q4.5's consequence. *(2026-12-09, found in the start review: Mediabunny, installed in `media` since Phase 3 stage 3.2, also resamples and up/downmixes audio in its Conversion API (`audio.sampleRate`, `numberOfChannels`, `sampleFormat: 'f32'`; mediabunny.dev guide, *Converting media files*), so the reason "it avoids a dependency" no longer separates the two; its algorithm and quality are not documented there. The answer stands; reported to the user.)* The recommendation as it stood: A small in-house windowed-sinc resampler in TypeScript, tested against reference signals. It avoids a dependency, and only one rate conversion target exists. Revisit if quality or speed falls short. | 4.1 |
| Q4.2 | Is the playground cross-origin isolated? | Yes. Serve it with COOP and COEP headers so the `SharedArrayBuffer` path is exercised. Keep the fallback tested. | 4.3 |
| Q4.3 | Format of the prepared PCM cache? | **Resolved 2026-12-09, as recommended:** raw interleaved 32-bit float with a small header (format version, rate, channels, frames). Its name, its place in `AppPaths.store('cache')`, and its eviction are stage 4.1's plan (§7, the second finding). The recommendation as it stood: Raw interleaved 32-bit float with a small header (format version, rate, channels, frames). | 4.1 |
| Q4.4 | Crossfade gain curve for embedded audio during a transition? | Equal-power. A linear crossfade dips audibly in the middle. | Moved 2026-11-29 to [Phase 1 Q1.12](phase-1-core-model.md#5-open-questions), because the edit plan compiler (stage 1.4) computes the envelopes; stage 4.2 evaluates them with `gainAt`. **Resolved 2026-11-30** with Phase 1 Q1.12, as recommended: equal-power (`sin` in, `cos` out); fades linear in amplitude |
| Q4.5 | May `audio` import `media` for decoding and the job scheduler, or are they connected in `app-state`? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): `audio` does not import `media`. `audio` declares the prepared-PCM reader the mixer needs as its own interface, `media` implements it without importing `audio`, and `app-state` or the app's worker start-up connects them. Consequence for 4.1: decoding (Mediabunny, `AudioDecoder`) and the job scheduler are in `media`, which cannot import `audio`; the 4.1 plan says where resampling sits and how the job reaches it, together with Q4.1. | 4.1 |
| Q4.6 | Where do the in-house resampler and the audio preparation job live, given Q4.5 (`audio` never imports `media`) and that `JobKind` is closed (§7, the first finding)? Architecture §4's tree puts "resampling, time-stretch" in `audio/`, but decoding and the job scheduler are in `media`. *(2026-12-09, start review.)* | **Both in `media`:** a third built-in job kind keyed by fingerprint, range, speed, and pitch mode (architecture §12) decodes through Mediabunny's `AudioSampleSink` (WebCodecs `AudioDecoder` underneath; mediabunny.dev guide, *Media sinks*), makes stereo (mono copied to both channels at full level; more than two channels: the first two, provisional), resamples to 48 kHz with the in-house resampler, a pure module of `media`, and writes Q4.3's format. `media` also implements the prepared-PCM reader `audio` declares for the mixer, connected in the app's worker start-up (Q4.5). Additive to `media`'s approved public shape (`JobKind`, its inputs and results, a timeout in `MEDIA_JOB_DEFAULTS`); the Planner moves "resampling" from `audio/` to `media/` in architecture §4 after it lands, and time-stretch's place is Phase 8's. Alternative: the resampler in `audio`, and `startMediaJobWorker` gains an option for the app to register job kinds, so the app's job worker joins `media`'s decoding to `audio`'s resampler: keeps §4's tree, but opens the closed job set with a registration API. | 4.1 |
| Q4.7 | Where does prepared PCM live in `AppPaths.store('cache')`, and how does its eviction relate to the thumbnail cache's, which counts and deletes every file of the area but its index (§7, the second finding)? *(2026-12-09, start review.)* | **The same `cache` store, under a name prefix of its own (`pcm1-…`, one flat segment, as Phase 3 Q3.30) and a budget of its own** (2 GiB, provisional, measured on devices in Phase 9 stage 9.5); the thumbnail cache's eviction is narrowed to its `thumb1-` files and the PCM cache's to its `pcm1-` files; an entry being read for playback or export is never evicted. Architecture §12's *Thumbnail cache* paragraph is amended after it lands. Alternatives: one eviction over the whole area with one budget (a single large PCM file can push out every thumbnail); a new store area (a change to `AppPaths`' frozen signatures, Phase 3 Q3.2). | 4.1 |
| Q4.8 | What does a prepared file cover, and how are AAC priming and padding trimmed (stage 4.1's G18 criterion)? *(2026-12-09, start review.)* | **The whole audio track at speed 1**, read by range: one preparation per asset serves every clip and every trim, at 384 KB a second on disk (about 1.4 GB an hour); per-range files come with speed and pitch changes (Phase 8). Trimming: the plan checks in Chrome which timestamps `AudioSampleSink` gives for the two AAC fixtures (not documented; Phase 3 G18), keeps only samples in `[first timestamp, first timestamp + probed duration)`, and states the bound as one AAC frame (1 024 source samples, about 23 ms at 44.1 kHz) of each fixture's `made` duration. Alternative: files per clip range (smaller, but re-prepared on every trim). | 4.1 |
| Q4.9 | Does Phase 4 need new fixture media? *(2026-12-09, start review.)* | **None for 4.1:** `audio-aac` (mono, 44.1 kHz), `video-h264-aac` (stereo, 48 kHz), and `video-h264` (no audio) cover its criteria. **For 4.3,** one in-house stereo 44.1 kHz AAC tone of about 20 s (about 0.3 MB), made by `pnpm fixtures:media` within Phase 3 Q3.4's limits (1 MB each, 5 MB in all), for "plays music without dropouts while scrubbing". No MP3 fixture: Chrome has no MP3 encoder, and an encoder library is a dependency question (LAME is LGPL, ADR-0006); MP3 decoding stays a capability check. | 4.3's plan |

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

## 7. Handoff

- **Read first:** architecture §7 (*Audio segments*, *Gain envelopes*), §9, §10, §12, ADR-0008,
  Phase 1 Q1.3; [Phase 3](phase-3-media-and-platform.md) §7 (archived 2026-12-09), *What Phase 3
  gives Phases 4 to 6*.
- **Do next (2026-12-09).** Phase 3 is Complete, so stage 4.1's start conditions hold, and Q4.1
  and Q4.3 are answered. The Planner writes stage 4.1's file-level plan once the user has
  answered the questions it needs (below); the user reports CI's run of `6f88f6e` (stage 4.1's
  criteria) before that plan is accepted. Stages 4.2 to 4.4 follow in order; answer Q4.2 before
  4.3. *(Until 2026-12-09 this read: after Phase 3 stage 3.5, answer Q4.1 and Q4.3 and start
  stage 4.1 (Q4.5 is resolved; its consequence for 4.1 is part of that stage's plan).)* Phase 1
  is complete (2026-11-30) and Q4.4 is resolved: stage 4.2 reads the plan's `AudioSegment` and
  `GainEnvelope` types and evaluates envelopes with `gainAt`, all from `@moviemaker/core`
  (architecture §7; Phase 1 stage 1.4 *Handed on*).
- **Questions stage 4.1's plan puts to the user (start review, 2026-12-09; in §5 as Q4.6 to Q4.8,
  with Q4.9 for stage 4.3).** How
  the audio preparation job runs, given that `JobKind` is closed (a third job kind built into
  `media`, which implements a prepared-PCM reader `audio` declares, or a registration option
  for the app); where the prepared PCM lives in the `cache` area and how its eviction relates to
  the thumbnail cache's (an area or prefix of its own and a budget of its own); what range a
  prepared file covers (the whole source or the clip's range) and how AAC priming and padding
  are trimmed (G18); whether new fixture media are needed (a longer or 44.1 kHz stereo source).
- **What Phase 3 stage 3.5 gives 4.1, and two findings for its plan** (2026-12-08; Phase 3 stage
  3.5 *Result*, Complete 2026-12-09, the cache's flat names and the job protocol's additions
  ratified, Phase 3 Q3.30 and Q3.31): `media` has a job scheduler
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
