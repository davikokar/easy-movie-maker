# Phase 4 — Audio

**Status:** In progress (since 2026-12-09; stage 4.1 Implemented: C1 to C7 pushed in `5860d30`, session C8 (Q4.13 (A), G7) committed locally as `ce1c3d3` and `bd1d9f8` and reviewed (R2); the placements of its gaps and deviations D1 to D7 confirmed by the user on 2026-12-09; awaiting only the push of `ce1c3d3` and `bd1d9f8` and CI's green run of that head) · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 4.1 | Audio preparation | **Implemented (2026-12-09), awaiting the user** (*Result*, *Session C8, review R2, and step P2*): session C8 (Q4.13 (A), G7) committed locally as `ce1c3d3` and its remediation `bd1d9f8`, not pushed; the Coder's gate on `bd1d9f8` passed (8 387 unit tests; 261 browser tests, 259 passed and 2 skipped, headless and headed), the Reviewer's R2 in a fresh clone of `ce1c3d3` found no hard violation (18 mutations, the two survivors killed by `bd1d9f8`, one equivalent), and step P2 checked the exit criteria on disk. G1 and G7 closed by C8, G2 by Q4.14 (a). *2026-12-09, later:* the user confirmed the placements of G3 to G6 and G8 to G10 and deviations D1 to D7 as proposed. Awaiting only: the push of `ce1c3d3` and `bd1d9f8`, and CI's run of that head green on Linux Chrome, as the user reports; Complete on those. *(History, Q4.13's answer:)* **Implemented (2026-12-09), awaiting session C8**: sessions C1 to C7 (`82241af` to `e4694ca`) and step P's documents pushed in the user's commit `5860d30` (2026-12-09), whose CI run is not yet reported. The user answered **Q4.13 (A)** (the job honours every decoded chunk's timestamp, with G7, in a session C8) and **Q4.14 (a)** (the wider lock rule ratified, PC3 amended, no code change) on 2026-12-09. Next: C8 (code, tests, the stray `audio-measure.ts.new` removed, the gate), then the Reviewer's R2, then the Planner's P2; Complete when every criterion holds on disk and CI's run of the head carrying C8 is green, as the user reports. Also awaiting: the user's confirmation of the placements of gaps G1 to G10 and of deviations D1 to D7 (recommended: confirm all as proposed). *(History, step P:)* **Implemented (2026-12-09), awaiting the user** (step P; *Result*, *Implemented*): sessions C1 to C7 committed locally, `82241af` to `e4694ca`, not pushed; the gate passed for the Coder and in the Reviewer's fresh clone of `e4694ca`; every exit criterion holds on disk except the last of *O*, CI's run of the pushed head, which needs the push. Also awaiting: **Q4.13** (chunk timestamp gaps and overlaps), **Q4.14** (a failed lock request read unlocked), and the user's confirmation of the placements of gaps G1 to G10 and of deviations D1 to D7. *(History:)* **In progress (2026-12-09):** file-level plan below (*Plan*: SM, AT, CH, RS, PF, CP, PC, AJ, RD, WP, T, LN; sessions C1 to C7, R, P), accepted as written (Q4.10). Every session unblocked: CI's run of `86c8980` is green on Linux Chrome (Phase 3 G47, G66 closed; the user's report, 2026-12-09). *(2026-12-09, later:)* C1 committed (`82241af`), its AT0 numbers in *Result*: **AT2 does not hold** (onset 9.4 and 10.2 ms, not within 1 ms), so **C5 waits for Q4.11**. C2 stopped before writing: RS5's targets are out of reach with 64 taps at 88 200 Hz and above, so **C2 waits for Q4.12** (and C4 after it). *(2026-12-09, later still:)* the user answered **Q4.11 (A)** and **Q4.12 (i)**, both as recommended; *Plan* AT1, AT2, RS5, RS8, AJ5, and T1 (with T4, T8, and *O*) amended, so no session waits for a question. C3 under way; next C2, then C4, C5, C6, C7 |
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
  - *Added 2026-12-09 (stage 4.1 G8, its placement confirmed by the user):* NaN samples pass
    through the resampler as decoded (stage 4.1 CH1) and spread over about one kernel of
    prepared output. This stage's plan decides whether the mixer or the preparation sanitises
    them, and a test pins the rule chosen: a NaN in a source never reaches the mixed bus. *(G7,
    the other gap once proposed for this plan, was closed by stage 4.1's session C8.)*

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

## 7. Handoff

*(Rewritten 2026-12-09 at stage 4.1's step P: stage 4.1 is Implemented and waits for the user,
and the next work is stage 4.2's plan. The handoff it replaces led stage 4.1's sessions C1 to
C7, all done; §6 keeps its history. Updated 2026-12-09, later: Q4.13 (A) and Q4.14 (a)
answered, `5860d30` pushed; stage 4.1's next work is session C8. Updated 2026-12-09, step P2:
C8, R2, and P2 done; stage 4.1 waits only for the user, and the next work is stage 4.2's
plan. Updated 2026-12-09, later: the gaps' placements and D1 to D7 confirmed; stage 4.1 waits
only for the push and CI.)*

- **State of the repository (2026-12-09).** `origin/main` is `5860d30` ("Stage 4.1", the user's
  commit of step P's documents, on top of stage 4.1's session commits `82241af` to `e4694ca`).
  HEAD is `bd1d9f8`, on top of `ce1c3d3`: session C8 and its remediation, local, not pushed.
  Step P2's documents are uncommitted in the working tree. Run `git --no-pager log --oneline
  -10` and `git --no-pager status`. Gate at `bd1d9f8` (the Coder's; R2's fresh clone checked
  `ce1c3d3`): 105 files, 8 387 unit tests; 261 browser tests (90 + 22 + 149), 259 passed and 2
  skipped (the phone cases), headless and headed. The last CI run reported green is that of
  `86c8980`; CI's run of `5860d30` has not been reported.
- **Stage 4.1 waits for the push and CI only** (stage 4.1 *Result*, *Session C8, review R2, and
  step P2*): the user confirmed the placements of gaps G3 to G6 and G8 to G10 and the
  deviations D1 to D7 as proposed on 2026-12-09 (G1, G2, and G7 closed); what remains is the
  push of `ce1c3d3` and `bd1d9f8` (with the uncommitted documents) and the user's report of
  CI's run of that head. A red CI run stops for the user; no assertion is loosened. Then the
  Planner checks *O*'s last criterion and marks stage 4.1 Complete, with a §6 line; nothing
  else is outstanding.
- **Then stage 4.2's file-level plan (Planner).** It can be written while stage 4.1 waits for
  the user (nothing it reads changes); its
  sessions start once stage 4.1 is Complete, unless the user decides otherwise. Read, in order:
  [AGENTS.md](../../AGENTS.md) (*Current phase*, *Definition of done*); this document's stage
  4.2, §4, §5, and stage 4.1's *B* and *Result* (gap G8);
  [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md) and
  [ADR-0002](../adrs/0002-edit-plan-shared-by-preview-and-export.md); architecture §7
  (*Audio segments*), §10.1, §10.2, and §10.4; `packages/core/src/edit-plan/types.ts`
  (`AudioSegment`, `AudioSourceKind`, `GainEnvelope`, `GainRamp`), `gain.ts` (`gainAt`), and
  `audio-segments.ts`; `packages/audio/src/prepared-audio.ts`; the
  [test instructions](../../.github/instructions/tests.instructions.md), *Test levels* and *Unit
  test style*; `/memories/repo/` notes on `audio` and `media`.
- **What stage 4.1 gives stage 4.2.** `audio`'s root declares `MIX_SAMPLE_RATE` (48 000),
  `MIX_CHANNELS` (2), and the reader `PreparedAudioSource`: `open(fingerprint)` gives a
  `PreparedAudio` whose `read(start, into)` fills interleaved stereo frames from `start`, zeros at
  and past `frames`, and resolves how many came from the file, and whose `close` is idempotent;
  failures are results, `not-prepared`, `invalid`, `aborted`, or `io-error`. Frame `n` is source
  time `n / 48 000` s, frame 0 the file's timestamp 0 (Q4.11 (A)), and every decoded chunk sits
  at its own timestamp within one frame, gaps silent (Q4.13 (A); gaps and overlaps shorter than
  one chunk are hidden by Mediabunny, stage 4.1 *P*); one file covers an asset's
  whole track at speed 1, keyed by its fingerprint (Q4.8). `media`'s `createPreparedAudioSource`
  implements it; connecting it to the mixer is [Phase 5](phase-5-playback-and-export.md) stage
  5.1's. The mixer's tests read through a fake `PreparedAudioSource` of computed samples, since
  `audio` never imports `media` (Phase 0 Q0.8).
- **What stage 4.2's plan must settle,** with questions for the user where AGENTS.md *What to ask
  before doing* applies: how an `AudioSegment`'s source time maps to prepared frames (integer
  microseconds, rounding; ADR-0003); how the mixer reads ahead without allocating per chunk
  (stage 4.2's criterion); silence for a segment at a speed other than 1 and at or past the
  probed duration (stage 4.2's criterion, Phase 1 Q1.14); what a reader failure plays and
  reports; G8, now one of stage 4.2's exit criteria (its placement confirmed; G7 is closed by
  session C8); G9 and G10's clean-up in any session that touches their files (stage 4.1
  *Result*'s gap table; `packages/audio/src/index.test.ts` is G10's); and the
  audio-level test conventions, which the first mixer test establishes (test instructions).
- **Not decided.** Whether the
  fixtures' 451-frame onset is the encoder's ramp
  (checks 1 to 3 point that way; inferred, not established); where time-stretch runs
  ([Phase 8](phase-8-feature-widening.md) Q8.5); how stage 4.3 forces the `MessagePort`
  fallback; the device numbers ([Phase 9](phase-9-android-app.md) stage 9.5). *(The one-frame
  timestamp tolerance, listed here before, is settled: kept on the Reviewer's evidence at R2,
  stage 4.1 *P*.)*
- **Gates.** As in stage 4.1: each session runs `pnpm typecheck`, `pnpm lint`,
  `pnpm format:check`, and its own tests, and commits locally; no session pushes. The plan's last
  session owns the definition-of-done gate, headless and headed, each command reported with what
  it printed; the Reviewer re-runs it in a fresh clone with mutations; the Planner checks the exit
  criteria on disk and runs no build. Pushing is the user's.
- **Environment.** Git Bash: `cd /c/git/easy-movie-maker && …`, POSIX paths. `pnpm test:golden`
  needs Playwright's Chromium and Google Chrome (`pnpm --filter @moviemaker/playground exec
  playwright install chromium` and `… install chrome`), and port 4173 free (stop a leftover
  `vite preview`). Headed: `pnpm --filter @moviemaker/playground exec playwright test --headed
  --workers=2 --project chromium --project platform --project media`. Run one spec:
  `pnpm --filter @moviemaker/playground exec playwright test --project media
  prepared-audio.spec.ts`. Files created on Windows may get CRLF: `pnpm format` before
  `format:check`. After a type-level mutation, `tsc -b` may report the project up to date; run
  `pnpm exec tsc -b --force` (test instructions, *Media tests*).
- **Then.** Stage 4.3 (Q4.2's headers, Q4.9's 20 s fixture; the first reader in a worker in
  Chrome, D7) and stage 4.4, in order.
- **Starting prompt** for the Orchestrator in a fresh chat:

```text
Repository C:\git\easy-movie-maker (Git Bash: cd /c/git/easy-movie-maker). Read AGENTS.md, then
docs/design/phase-4-audio.md: §7 Handoff, stage 4.1's Result (its last part, Session C8, review
R2, and step P2), §4, §5, and stage 4.2. Stage 4.1 is Implemented, not Complete: C8 is in
ce1c3d3 and bd1d9f8, reviewed, and I confirmed its gaps' placements and deviations D1 to D7; it
waits only for my push and CI's green run of that head, which I will report; then the
Planner closes it. Have the Planner write stage 4.2's file-level plan (the shared mixer:
sessions, files, rules, tests, exit criteria, and its public interface for my acceptance) and
stop with its open questions; no session of 4.2 starts before stage 4.1 is Complete, unless I
say so. Never push. Stop and report to me on any change beyond a plan's public interface, any
edit to eslint.config.js, a package.json, pnpm-lock.yaml, a Playwright configuration or CI, any
loosened assertion, and a red CI run.
```
