# Phase 4 — Audio

**Status:** In progress (since 2026-12-09; stage 4.1 In progress, every session unblocked) · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 4.1 | Audio preparation | **In progress (2026-12-09):** file-level plan below (*Plan*: SM, AT, CH, RS, PF, CP, PC, AJ, RD, WP, T, LN; sessions C1 to C7, R, P), accepted as written (Q4.10). Every session unblocked: CI's run of `86c8980` is green on Linux Chrome (Phase 3 G47, G66 closed; the user's report, 2026-12-09). No session started yet |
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

#### Plan (2026-12-09): accepted as written (Q4.10, 2026-12-09); every session unblocked (CI green on `86c8980`, G47 and G66 closed)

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
audio track through Mediabunny's `AudioSampleSink`, trims AAC priming and padding to the probed
duration, makes stereo, resamples to 48 kHz with an in-house windowed-sinc resampler, and writes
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

- **AT1** The job keeps the decoded frames whose time lies in `[t0, t0 + D)`: `K = round(D ×
  rate / 10^6)` input frames from the first decoded frame, half up in integers. Decoded frames
  beyond `K` (padding) are dropped; a shortfall of at most 4 096 input frames (one packet of AAC,
  HE-AAC, MP3, Opus, or FLAC) is filled with zeros; a larger shortfall fails the job
  `source-unavailable`.
- **AT2** Frame 0 of a prepared file is source time 0. That holds when AT0 finds `t0 = 0` and an
  onset within 1 ms for both fixtures. **If either is not so** (priming decoded as leading
  silence, or a start other than 0), session C5 stops: trimming the start shifts audio against
  the picture, so the Planner asks the user how the start is trimmed, as a new question.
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
- **RS5** Quality, against the analytic signal and away from the edges (RS7): tones up to 18 kHz
  keep their level within 0.1 dB, and the residual against the exact sine at the output
  instants is at most −80 dB; when downsampling, components at or above 24 kHz are at least
  80 dB down; a constant stays within 1e-4. These are the plan's targets: a session that cannot
  meet them with at most 64 taps per output sample and channel stops and reports.
- **RS6** Rates: as CH2.
- **RS7** Input is zero outside its frames, so the first and last half-kernel of output frames
  are excluded from RS5.
- **RS8** Speed is measured in Node (stereo 44.1 to 48 kHz; target at least 20 times real time
  on the development machine) and recorded in *Result*, not asserted. Phones: Phase 9 stage 9.5.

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
  CA1 to CA8) are unchanged, and `cache.test.ts`'s existing cases pass unchanged (a case that
  relied on counting another prefix's files is reported, not rewritten silently).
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
  reader's context has none, it reads without a lock (a known limit, as stage 3.5's SW3).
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
  whatever the duration.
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
- **T2** Node, `channels.test.ts` (CH1, CH2) and `pcm-format.test.ts`: the header written and
  read back, every PF2 field wrong in turn, a size one byte off either way, frames beyond 2^53 −
  1, and seeded mutations of the 32 header bytes, each rejected unless it equals the original.
- **T3** Node, `jobs/cache.test.ts` additions (a `pcm1-` file and a file of no known prefix
  neither counted nor evicted nor deleted when empty by the thumbnail cache) and
  `jobs/prepared-audio-cache.test.ts` over `createFakeAppPaths`, the fake `MediaAccess`, and a
  fake lock manager: PC1 to PC5, a held entry skipped and evicted after release, no Web Locks
  meaning no eviction, a cancel at every await of a put leaving the entry whole or absent.
- **T4** Node, `jobs/prepared-audio-job.test.ts` over a fake seam (chunks of chosen rates,
  channels, timestamps, and sizes, counting closes) and a fake writer: AT1's table (extra frames
  dropped, exact, short by at most and by more than 4 096), `t0 > 0` windows, CH2's changes, AJ2
  to AJ9 (a hit opening nothing, no audio, `canDecode` false, a cancel at every await leaving no
  entry and every chunk closed, progress, the held chunks bounded).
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
  the playground's job worker and the page: AT0's measurement test (C1); `audio-aac` and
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
| C1 | AT0: the measurement in Chrome | new `apps/playground/src/media-fixtures/audio-measure.ts`; `apps/playground/src/media-check.ts` (the hook `measureAudio`); new `apps/playground/tests/media/prepared-audio.spec.ts` (the measurement test only) | `pnpm --filter @moviemaker/playground exec playwright test --project media prepared-audio.spec.ts`, its annotation (`t0`, `D`, frames, onset, rates, channels per fixture) in the report | — (CI green on `86c8980`, G47 and G66: met 2026-12-09) |
| C2 | RS, CH, PF: pure modules | new `packages/media/src/prepared-audio/resampler.ts`, `channels.ts`, `pcm-format.ts`, and their tests | `pnpm exec vitest run --project media`; RS8's measurement in the report | — (CI green: met 2026-12-09) |
| C3 | `audio`'s reader interface | new `packages/audio/src/prepared-audio.ts`; `packages/audio/src/index.ts`, `src/index.test.ts` | `--project audio` | — (Q4.10: answered 2026-12-09) |
| C4 | CP, PC: the partition and the prepared-audio cache | `packages/media/src/jobs/cache.ts`; new `jobs/cache-area.ts`, `jobs/prepared-audio-cache.ts`, `jobs/locks.ts` (the structural lock manager and its default); `jobs/cache.test.ts`; new `jobs/prepared-audio-cache.test.ts` | `--project media`; `cache.test.ts`'s existing cases unchanged | C2 (Q4.10: answered 2026-12-09) |
| C5 | SM, AJ: the seam and the job | new `packages/media/src/audio-samples.ts`; `src/mediabunny-input.ts`, `src/mediabunny-input.test.ts`; new `jobs/prepared-audio-job.ts`, `jobs/prepared-audio-job.test.ts` | `--project media` | C1 recorded by the Planner with AT2 holding; C2, C4 |
| C6 | RD, WP: reader, protocol, host, exports, compat | new `packages/media/src/prepared-audio/source.ts`, `source.test.ts`; `jobs/protocol.ts`, `jobs/protocol.test.ts`, `jobs/host.ts`, `jobs/client.ts` (only if its output check needs it); `src/index.ts`, `src/index.test.ts`; new `packages/app-state/src/prepared-audio-compat.test.ts` | `--project media --project audio --project app-state`; `pnpm typecheck` (T7 is type-level) | C3, C4, C5 |
| C7 | T8 and **the gate** | `apps/playground/src/media-jobs-check.ts`, `media-jobs-check-shared.ts`, `media-jobs.worker.ts` (`AudioDecoder` counts in its stats), `decode-instrument.ts` (wraps `AudioDecoder`); `tests/media/prepared-audio.spec.ts` (the rest); `tests/media/decode.spec.ts` (only the comment above `VIDEO_QUADRANT_TOLERANCE`: hardware within 12, software about 15 before JPEG, CI's Linux Chrome) | The six gate commands with what they printed; the headed run of the three projects with `--workers=2`, with its counts | C1, C6 |
| R | Reviewer: fresh clone of C7's commit | — | `pnpm install`, the six gate commands; at least 15 mutations, each killed: RS2's position off by one frame; RS4's state dropped between chunks; CH1's mono at half level; PF1's frames big endian; PF2's size check removed; AT1's drop of extra frames removed; AT1's 4 096 threshold off; CP1's thumbnail cache counting `pcm1-` files; CP1's empty-file deletion of any prefix; PC3's eviction ignoring the lock; RD1's lock taken after the open; AJ2's hit decoding; AJ6's writer abort removed; AJ7's sample not closed; RD2's zero fill removed; WP1's output check accepting a wrong shape | C7 |
| P | Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§3 if the diagram's labels need it; §4: `media`'s entry point bullet, the Mediabunny review convention; §10.2 and §10.4 as built; §12: the job kinds, the job worker, the caches' partition, the prepared-audio cache; §13.5: Web Locks used by `media`; §14.2's *Media* row), `.github/instructions/architecture-docs.instructions.md` (the callout's list of existing code), `docs/moviemaker-glossary.md` (*Prepared audio*), `.github/instructions/tests.instructions.md` (*Media tests*, *Test levels*' audio row if the resampler's tests count there), `AGENTS.md` (DoD step 4 counts, *Current phase*), the roadmap, [Phase 5](phase-5-playback-and-export.md) (5.1: the job worker start-up and the reader's connection; 5.4: export waits for preparation), [Phase 9](phase-9-android-app.md) stage 9.5, this document | R |

C1, C2, and C3 may run side by side (CI green and Q4.10 answered, 2026-12-09); C4 needs C2; C5
needs C1's numbers recorded with AT2 holding, C2, and C4; C6 needs C3 to C5; C7 needs C1 and C6.
**C7 owns the stage's definition-of-done gate**, headless and headed; R re-runs it in a fresh
clone; P runs no build.

##### N. Shared files (hotspots)

`apps/playground/tests/media/prepared-audio.spec.ts` (C1, then C7); `packages/media/src/jobs/
cache.ts` (C4 only); `src/mediabunny-input.ts` (C5 only); `jobs/protocol.ts`, `jobs/host.ts`, and
`src/index.ts` (C6 only). `jobs.spec.ts` is not touched, so Phase 3 G63 and G64 (its split and
fixed waits) stay with the next change that extends it.

##### O. Exit criteria added by the plan

- RS1 to RS7, CH1, CH2, PF1 to PF4, CP1, CP2, PC1 to PC5, AJ1 to AJ10, RD1 to RD5, and WP1 to
  WP3 are pinned by T1 to T8.
- AT0 is recorded in *Result*, AT2 holds (or its question is answered), and AT3 holds for both
  fixtures in Chrome.
- `media`'s root adds exactly *B*'s media part and `audio`'s root exactly *B*'s audio part;
  `core`, `engine`, `platform`, and `app-state`'s source are unchanged; T7 compiles.
- The thumbnail cache counts and evicts only `thumb1-` files; stage 3.5's cache tests pass
  unchanged otherwise.
- In Chrome: a cancelled preparation leaves no entry, no staged file, and no open
  `AudioDecoder`; an entry being read is not evicted.
- *L* holds: no new dependency or configuration change.
- The gate is reported, headless and headed, and CI's run of the head that carries this stage
  is green on Linux Chrome, as the user reports.

##### P. Edge cases and known limits

- A long file: about 1.4 GB an hour on disk (Q4.8), so the 2 GiB budget holds about 90 minutes
  of prepared audio; a preparation longer than 10 minutes fails `job-timeout`. Both provisional,
  measured in Phase 9 stage 9.5.
- Two long preparations take both scheduler slots, so thumbnails wait (no pre-emption, JS1; as
  Phase 3 G54); the app's priorities (Phase 5, Phase 6) decide what is submitted when.
- MP3's encoder delay is not trimmed beyond AT1 (no MP3 fixture, Q4.9); a codec the platform
  cannot decode fails `source-unavailable`.
- Two tabs preparing one file at once both decode; the second `close` replaces the first whole
  (PC5), and a reader holding the first may then fail `io-error`; rare, and the reader is
  reopened.
- Without Web Locks a prepared file is never evicted (PC3); every target platform has them
  (architecture §13.5: Chromium 69).

##### Q. Not in stage 4.1

The mixer (4.2); the worklet host, the ring buffer, and the playground's COOP and COEP headers
(4.3, Q4.2); the preview clock (4.4); speed, pitch modes, and time-stretch, and per-range
prepared files (Phase 8, Q8.5); waveforms (Phase 8); connecting the reader to the mixer in
`app-state` and the job worker's start-up in the apps (Phase 5 stage 5.1); export waiting for
preparation (Phase 5 stage 5.4); per-device numbers (Phase 9 stage 9.5); the 20 s fixture for 4.3
(Q4.9).

#### Result

*(Empty until session C1: AT0's numbers go here first.)*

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

## 7. Handoff

*(Updated 2026-12-09, later: CI's run of `86c8980` green and Q4.10 answered, so the start
conditions are gone from* Before any session *and the starting prompt.)*

*(Rewritten 2026-12-09, with stage 4.1's plan. Until then this handoff listed the start review's
questions, now Q4.6 to Q4.9 in §5, answered, and stage 3.5's two findings, a closed `JobKind`
and one eviction over the whole `cache` area, now solved by stage 4.1's plan, WP and CP.)*

- **Start stage 4.1 in a fresh context.** Read, in order: [AGENTS.md](../../AGENTS.md) (*Current
  phase*, *Definition of done*, *Environment*); this document's stage 4.1 with its *Plan*, §4,
  and §5; [ADR-0008](../adrs/0008-shared-audio-mixer-with-prepared-pcm.md) and
  [ADR-0006](../adrs/0006-licensing-policy-for-dependencies.md); architecture §3, §4, §9, §10,
  §12, and §13.1; the [test instructions](../../.github/instructions/tests.instructions.md),
  *Layout and commands* and *Media tests*; [Phase 3](phase-3-media-and-platform.md) stage 3.5
  *Plan* (archived, the job and cache rules this stage extends); `/memories/repo/` notes on
  `media`.
- **State of the repository (2026-12-09).** Phase 3 is Complete; `media` has the probe, the
  frame source, the capability checks, and the job scheduler with the thumbnail cache and the
  probe and thumbnail jobs; `audio` holds only its package name. HEAD is `86c8980`, pushed
  with `7093e6b` on 2026-12-09; this plan and the documents changed with it were written after
  it and are committed by the user (a later head, whose CI run counts as well). Run
  `git --no-pager log --oneline -5`. Gate at
  `86c8980` (the Coder's, on Windows): 98 files, 7 896 unit tests; 245 browser tests, 243 passed
  and 2 skipped (the phone cases); CI's run of `86c8980` is green on Linux Chrome (the user's
  report, 2026-12-09).
- **Before any session.** Nothing blocks: CI is green on `86c8980` (G47 and G66 closed, §6)
  and Q4.10 is answered (the plan and *B* accepted as written), both on 2026-12-09. A CI run
  reported red on a later head stops for the user; no assertion is loosened.
- **First sessions.** C1 measures in Chrome how `AudioSampleSink` decodes the two AAC fixtures
  (AT0: first timestamp, duration, frames, onset), from the playground's `src/media-fixtures/`,
  with `media` unchanged; the Planner records the numbers in stage 4.1's *Result* and checks
  AT2 before C5. C2 (the resampler, channels, and the `pcm1` format, pure modules) and C3
  (`audio`'s reader interface) run beside C1. Then C4 to C7 in *M*'s order; C7 also fixes the
  comment above `VIDEO_QUADRANT_TOLERANCE` in `decode.spec.ts` (the software-decode figure;
  stage 4.1's criteria).
- **Not decided.** How the start is trimmed if AT2 fails (a new question then); RS5's targets
  are the plan's and stop the session if a kernel of at most 64 taps cannot meet them; where
  time-stretch runs ([Phase 8](phase-8-feature-widening.md) Q8.5); how stage 4.3 forces the
  `MessagePort` fallback; the device numbers (Phase 9 stage 9.5). A change beyond *B*, to
  `eslint.config.js`, a `package.json`, `pnpm-lock.yaml`, a Playwright configuration, or CI is
  a new question for the user.
- **Gates.** Each session runs `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and its own
  tests, and commits locally; no session pushes. **C7 owns the definition-of-done gate**:
  `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm test`, `pnpm test:golden`, and the
  headed run below, each reported with what it printed. The Reviewer (R) re-runs it in a fresh
  clone with the mutations of *M*; the Planner (P) checks the exit criteria on disk and runs no
  build. Pushing is the user's.
- **Environment.** Git Bash: `cd /c/git/easy-movie-maker && …`, POSIX paths. `pnpm test:golden`
  needs Playwright's Chromium and Google Chrome (`pnpm --filter @moviemaker/playground exec
  playwright install chromium` and `… install chrome`), and port 4173 free (stop a leftover
  `vite preview`). Headed: `pnpm --filter @moviemaker/playground exec playwright test --headed
  --workers=2 --project chromium --project platform --project media`. Run one spec:
  `pnpm --filter @moviemaker/playground exec playwright test --project media
  prepared-audio.spec.ts`. Files created on Windows may get CRLF: `pnpm format` before
  `format:check`.
- **Then.** Stages 4.2 (the mixer; `gainAt`, `AudioSegment`, and `GainEnvelope` from
  `@moviemaker/core`, architecture §7), 4.3 (Q4.2's headers, Q4.9's fixture), and 4.4, in order.
- **Starting prompt** for the Orchestrator in a fresh chat:

```text
Repository C:\git\easy-movie-maker (Git Bash: cd /c/git/easy-movie-maker). Read AGENTS.md, then
docs/design/phase-4-audio.md: §7 Handoff, stage 4.1 and its Plan, §5. Run Phase 4 stage 4.1
(audio preparation) by that plan. Its start conditions hold (§6, 2026-12-09: CI green on
86c8980, G47 and G66 closed; Q4.10 answered, the plan and its B accepted as written).
Order: C1, C2, and C3 side by side; the Planner records C1's AT0 numbers in stage 4.1's Result
and checks AT2 before C5; then C4, C5, C6, C7 as the Sessions table says. One local commit per
session; never push. C7 runs the definition-of-done gate, headless and headed; then the
Reviewer checks a fresh clone (R); then the Planner does step P.
Stop and report to me on: AT2 failing, RS5's targets not met, any change beyond the plan's B,
any edit to eslint.config.js, a package.json, pnpm-lock.yaml, a Playwright configuration or CI,
and any loosened assertion.
```
