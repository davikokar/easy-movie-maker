---
description: "Testing conventions for the media package and its Chrome specs: fixture media, probe, decoding, capabilities, jobs, prepared audio, the movie writer, and the export with its memory run."
applyTo: "packages/media/**/*.test.ts, packages/media/src/fixtures/**, apps/playground/src/media-*.test.ts, apps/playground/src/media-fixtures/**, apps/playground/src/frame-*.test.ts, apps/playground/src/capability-profile.test.ts, apps/playground/src/decode-benchmark-stats.test.ts, apps/playground/tests/media/media.spec.ts, apps/playground/tests/media/decode.spec.ts, apps/playground/tests/media/decode-benchmark.spec.ts, apps/playground/tests/media/playback.spec.ts, apps/playground/tests/media/capabilities.spec.ts, apps/playground/tests/media/jobs.spec.ts, apps/playground/tests/media/prepared-audio.spec.ts, apps/playground/tests/media/generate.spec.ts, apps/playground/tests/media/export.spec.ts, apps/playground/tests/export-memory/**"
---

# Test conventions: media

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## Media tests

Established by the tests of `packages/media/src/` and `apps/playground/tests/media/` (Phase 3
stage 3.2, Q3.4, Q3.8, Q3.17, and Q3.18; the frame source in stage 3.3; the capability profile
in stage 3.4). Architecture §9 describes the probe, the fingerprint, decoding, and the
capability profile, and §14.2 the level.

- **Fixture media are modules of bytes**, in `packages/media/src/fixtures/<name>.fixture.ts`,
  kebab-case names, each exporting one `FixtureMedia`, `{ name, made, base64 }`, where `made`
  lists what the generator was asked to make (sizes, frames and rate, rotation, flip, sample rate,
  channels, orientation). `fixtures/index.ts` registers them (`FIXTURE_MEDIA`) and decodes them
  (`fixtureBytes`). Why modules: `media`'s tests may not import `node:fs` (architecture §4). Only
  tests import fixtures; no `index` of the package exports them.
- **Provenance and budget.** Each module starts with a comment naming the generator, the command,
  the date, Chrome's version, and the OS, and saying the content is generated test patterns and
  tones. Nothing third-party goes in: the generator strips the ICC profile Chrome's JPEG encoder
  embeds. At most 1 MB a module and 5 MB in all (Q3.4); `fixtures/fixtures.test.ts` checks each
  module is registered once, names are unique, every `base64` decodes, and the sizes stay within
  990 000 characters each and 4 950 000 together. The modules are marked binary in
  `.gitattributes`, in plain Git, without Git LFS. A file of 3 MiB or more, for the fingerprint,
  is built in memory by the test, never committed.
- **Expected values come from `made`**, never from the bytes, except codec strings (`avc1.42…`
  for the Baseline H.264 asked for, `mp4a.40.2` for AAC-LC). Audio durations are checked within
  100 ms, because AAC pads to whole frames (Phase 3 G18).
- **The generator** is `apps/playground/src/media-fixtures/generate.ts` with the EXIF writer
  `exif.ts`, run in Google Chrome by `apps/playground/tests/media/generate.spec.ts` through the
  hook `moviemakerPlayground.generateFixtureMedia()`. It runs only through `pnpm fixtures:media`,
  which is `playwright test -c playwright.fixtures.config.ts`: its project `media-generate` lives
  in that configuration alone, so no run of `playwright.config.ts`, `pnpm test:golden` or a bare
  `playwright test` included, can rewrite the committed fixtures. It needs Chrome's H.264 and AAC
  encoders, so it runs on Windows or macOS, never in CI. It encodes H.264 with
  `prefer-software` and no creation time, so a rerun on the same Chrome gives the same bytes; a
  regeneration is a deliberate change whose report lists every module rewritten, and then runs
  `pnpm format`.
- **Node tests run the real Mediabunny** over `platform`'s fakes (`createMemoryFiles`,
  `createFakeMediaAccess`): every fixture probes to its expected result, and each successful probe
  makes an `Asset` that `core`'s `validateProject` accepts. `container.ts` is tested over a fake of
  `media`'s own container interface, which feeds values no real file gives. The fingerprint
  tests use a virtual `MediaAccess` local to `fingerprint.test.ts` (the memory fakes cannot hold
  1 GiB), which passes `mediaAccessContract` in the same file: the one exception to *Platform
  tests*' "no fakes of their own", recorded here. Malformed input is fed as seeded mutations
  (a mulberry32 in the test), and each must resolve to a typed result with bounded reads, never a
  throw.
- **The media check.** The playground loads the hook `moviemakerPlayground.media` on demand
  (`src/media-check.ts`): `storeMedia` writes bytes to the `data` store through the browser
  `AppPaths`, `probeMedia` probes a location on the page or in a dedicated worker
  (`media-check.worker.ts`, sharing `media-check-shared.ts`) and returns the result with the
  reader's opens, closes, and bytes read, `checkVideoTurn` compares how Chrome draws a video with
  Mediabunny's first frame turned each way, and `canDecode` asks `VideoDecoder.isConfigSupported`.
  `media.spec.ts` reads each fixture module by path with `node:fs` and takes the text between
  `base64: '` and the next `'`, a string search.
- **Counts.** `media.spec.ts` has 26 tests: the seventeen modules registered and probed, the
  environment line (Chrome's version and whether it decodes the H.264 fixture), one per fixture
  on the page and in the worker, the eight EXIF orientations, an 8 MiB photo fingerprinted from
  three mebibytes, truncated files, a missing location, an abort before and during a probe, the
  rotated fixture drawn clockwise in Chrome, and the phone case. A new fixture adds a test and
  changes the module count the first test asserts. `decode.spec.ts` has 34: the environment line;
  every frame of `video-h264-aac` and `video-h264` at its boundaries, in order, on the page and in
  the worker (4); for each of the two videos, seeded random order, before the first and past the
  last frame, backward then forward, and sequential decoding with one decoder per key frame
  interval at most (8); the rotated and mirrored videos as coded; the eight orientations;
  `photo-no-exif` and `photo-png`; a smaller `maxSize` for a photo and for a video frame (2); the
  wrong kinds, a missing file, and a wrong size; truncated files; a 1 ms timeout; `dispose` with
  requests pending; the decoder count bounded; 2 000 seeded scrub requests; the page and the
  worker giving the same pixels; the PNG with an `eXIf` orientation (its outcome annotated,
  `png eXIf`); and the phone case. `playback.spec.ts` has 7: the plan's length and Play through
  every 33 333 µs step, nothing held after Play, the captured pictures, Pause and resume, Pause
  and Play while a render is in flight, a drawn fixture through the router, and the environment
  line. `capabilities.spec.ts` has 18 (*The capability tests*), `jobs.spec.ts` 53 (*The job
  tests*), `prepared-audio.spec.ts` 16 (*The prepared-audio tests*), `mix-preview.spec.ts`
  11 (*The preview host's tests*), `preview-clock.spec.ts` 17 (*The preview clock's tests*),
  `playback-controller.spec.ts` 19 (*The playback controller's tests*), and `export.spec.ts` 46
  (*Export tests in Chrome*). So the `media` project has 247 tests,
  26 + 34 + 7 + 18 + 53 + 16 + 11 + 17 + 19 + 46, and `pnpm test:golden` 359, 90 + 22 + 247, as
  counted in the gate's run at Phase 5 stage 5.4.1's `168b1a3`; 2 are skipped. The sixteenth fixture, `audio-aac-stereo-20s`
  (stage 4.3), added one test to `media.spec.ts` and one to `jobs.spec.ts`, and so did the
  seventeenth, `video-h264-aac-660hz` (Phase 5 stage 5.2, Q5.57 (a)).
- **The seventeenth fixture's role.** `video-h264-aac-660hz` draws the same picture as
  `video-h264-aac` and differs only in its tone, 660 Hz instead of 440 Hz (the generator's
  optional tone frequency, default 440 Hz, so every older module is byte-identical). The
  playback hook's `crossfade` project puts the two videos one after the other with a 1 s
  crossfade, so the crossfade of their embedded audio is told apart by ear in the user's hand
  check (Phase 5 stage 5.2, H3); no spec can hear it (*Playback tests in Chrome*, *Listening is by hand*).
- **The frame source's Node tests** run over fakes: `frame-select.test.ts`, `frame-cache.test.ts`,
  and `decoder-pool.test.ts` over a fake `VideoFrames` whose frames count `close` and `clone`;
  `photo-frame.test.ts` over a fake `createImageBitmap`; `frame-tuning.test.ts`, the window clamp
  at its boundary; and `frame-source.test.ts` over `createFrameSourceWith` (the injected
  dependencies, not in the root) with Vitest's fake timers. Every fake frame must be closed
  exactly once. Cases with frames of which three exceed a slot's byte share pin the soft cap's
  floor: sequential requests open one cursor (architecture §9, Phase 3 stage 3.3 PC4).
- **The decode check.** The playground loads the hook `moviemakerPlayground` decode check on
  demand (`src/decode-check.ts`, with `decode-check.worker.ts` and `decode-check-shared.ts`) and
  drives `createMediaFrameSource` directly, in a dedicated worker or on the page; each frame is
  drawn to an `OffscreenCanvas`, read back, and closed by the check. `decode-instrument.ts` wraps
  `VideoDecoder`, `VideoFrame`, `createImageBitmap`, and, since Phase 4 stage 4.1, `AudioDecoder`
  before `media` loads, to count live decoders and open and held frames; the job worker reports
  its `AudioDecoder` counts (made, open, most open at once) in its stats message. A video frame is identified by the ring the generator drew
  (the step from the ring interior's mean, each channel within 3 of the step's colour); photo
  regions compare within a mean absolute difference of 8, playback captures within 12 per
  channel. Decoded colours depend on the decoder, so there are no golden references for media
  (Phase 3 stage 3.3, T8): a failure beyond these bounds is reported, never widened.
- **Software decode.** CI's Linux Chrome decodes H.264 in software, whose YUV to RGB conversion
  moves a saturated primary by 10 to 16 in one channel over a whole quadrant; hardware decode on
  Windows stays within about 4.1 (CI's run of `6f88f6e`, 16.1 against 16). So `jobs.spec.ts`
  compares a video thumbnail's quadrants within 24 (`VIDEO_QUADRANT_TOLERANCE`) and a photo's
  within 16 (`PHOTO_QUADRANT_TOLERANCE`, photos within 12.8; `86c8980`); its ring and same-picture
  tolerances and the golden-frame tolerance are unchanged. `decode.spec.ts`'s video quadrant
  tolerance 20 (software about 15 before JPEG) and `playback.spec.ts`'s 22 are unchanged and at
  risk: a failure there is reported, as this one was. Reproduce software decode on Windows by
  launching Chrome with `--disable-gpu --disable-accelerated-video-decode`. A new video colour
  bound is set from the software path, and a mutation (a wrong turn or mirror, off by 255) must
  still fail on it.
- **The playback check.** `playback.spec.ts` stores the fixture media, loads the plan
  `media-plan` (`loadMediaPlan`), and captures through the engine worker, whose frame source is
  the router `src/frame-source-router.ts`: `fixture:` sources to the drawn fixtures (the golden
  frames unchanged), any other to `media`.
- **The capability tests** (Phase 3 stage 3.4). In Node, `capabilities.test.ts` runs
  `probeMediaCapabilities` and `checkVideoDecode` over fake WebCodecs classes passed as `codecs`
  (missing classes, throws, answers that never come, with Vitest's fake timers), including what
  is kept in memory: only definitive answers, so an `unknown` is asked again. In the playground,
  `src/capability-profile.test.ts` covers composing, refreshing, summarizing, publishing, and the
  refused-codec diagnostics, and `src/media-source-open.test.ts` proves that the probe's `maxDecoders` reaches
  `createMediaFrameSource` (`openMediaSource`, `4d0c77d`). In Chrome, `capabilities.spec.ts`
  reads the profile the page publishes and the hooks `probeCapabilities`,
  `probeEngineWorkerCapabilities`, and `checkVideoDecode` of `moviemakerPlayground.media`: each
  part against the browser, the renderer part equal to the engine worker's `ready`, the page and
  the worker agreeing on definitive answers, a second probe asking nothing, and a video whose
  H.264 profile is patched to one Chrome refuses, asserted refused first so the case cannot pass
  vacuously, reported once before decoding with every reader closed. Codec answers that differ
  by machine (an absurd codec or size, AAC encoding on Linux) are asserted only as "not
  `supported`" or as present, and an `unknown` from a timeout is tolerated (Phase 3 G43, G44,
  G47). The page asks again when an answer an export preset needs is `unknown`, so the profile can change
  after it first appears (Phase 5 Q5.142 to Q5.144): a case compares it with a snapshot of the same live
  read, not with one taken earlier. The "never changes" case compares exactly when both the preset's
  encoder answers (`encode-h264-1080p`, `encode-aac`) are known in the first profile; otherwise it accepts
  a change of answers that were `unknown`, and of nothing else.
- **The job tests** (Phase 3 stage 3.5). In Node, under `packages/media/src/jobs/`:
  `scheduler.test.ts` drives the scheduler with fake timers (the `timers` option): JS1 to JS7 as
  cases, and eight seeded walks of 2 000 jobs (concurrency 1 to 5, timeouts, dispose) checking
  after each step that no more than the limit run and at the end one outcome per caller, no
  event after it, and nothing left; `cache.test.ts` over `createFakeAppPaths` and the fake
  `MediaAccess` (names through `checkStoreName`, eviction order and its 90 %, the index lost or
  corrupt, the area wiped mid-run, a cancel at each await of a put, cut or empty JPEGs, a failed
  read that keeps the entry); `probe-job.test.ts` and `thumbnail-job.test.ts` over a counting
  `MediaAccess`, a fake frame source, and a fake imaging (zero reads without `crypto.subtle`;
  the rotation table; no upscaling; every frame closed once; a hit opening no frame source);
  `thumbnail-imaging.test.ts`; and `protocol.test.ts`, host and client over a fake port pair
  (validation, `invalid-message`, ids, `dispose`, `busy`, a dying worker, one outcome per id).
  In Chrome, `jobs.spec.ts` drives the playground's job worker (`src/media-jobs.worker.ts`,
  which wraps its `MediaAccess` to count opens and readers and answers a stats message) through
  the hook `moviemakerPlayground.jobs` (`src/media-jobs-check.ts`, loaded on demand): probe jobs
  of the seventeen fixtures equal to the page's probe; thumbnails upright and whole at 96, 192, and
  384, a video's at its tenth of a second identified by the generator's ring, the rotated video
  turned clockwise; the cache's hits, reuse of one entry for the same bytes under two locations,
  corrupt entries, a reload, the area deleted with `data` and `recovery` byte-identical, and a
  small budget's eviction; priorities, the concurrency limit, cancels (20 seeded delays) leaving
  no partial entry and no staged file, and dispose; disposing the job worker writing the recency
  index of both caches, thumbnail and prepared audio, which were not on disk before (Phase 5
  stage 5.1, G62: the test lists the `cache` store before and after `jobs.dispose` and polls for
  both index files); and a last test that every group ran and no
  page logged an error or a warning. Thumbnail colours are compared with computed values within
  stated bounds, never with references (stage 3.5, T9). Two fixed waits (150 ms and 400 ms) break
  *No sleeps* (Phase 3 G64); a new case polls instead.
- **The prepared-audio tests** (Phase 4 stage 4.1). In Node: `media`'s
  `src/prepared-audio/resampler.test.ts`, `channels.test.ts`, and `pcm-format.test.ts` check the
  pure modules against computed signals (tones and constants against their exact values away
  from the edges, any division into chunks bit-identical, 48 kHz passed through, the header's
  fields and sizes); `src/prepared-audio/source.test.ts` checks the reader (500 seeded ranges
  equal to a whole read) over `platform`'s fakes and a fake lock manager;
  `src/jobs/prepared-audio-cache.test.ts` and `cache.test.ts` the cache partition (each cache
  counts and evicts only its own prefix, a held entry never evicted);
  `src/jobs/prepared-audio-job.test.ts` the job over a fake of `media`'s audio seam
  (`openAudioSamples`), whose chunks a test builds; and `app-state`'s
  `src/prepared-audio-compat.test.ts` that `media`'s reader is assignable to `audio`'s, by types
  only (it fails `pnpm typecheck`, not `pnpm test`). In Chrome, `prepared-audio.spec.ts` (16
  tests) drives the job worker through the hook `moviemakerPlayground.jobs` (`prepareAudio`)
  and measures decoding through `moviemakerPlayground.media.measureAudio`
  (`src/media-fixtures/audio-measure.ts`): per AAC fixture, the measurement of what
  `AudioSampleSink` gives (the first timestamp 0 and an onset of at most 1 024 input frames
  asserted; the lead, the tone's end, and its phase recorded as annotations, not asserted), the
  prepared file's length (`audio-aac` 49 041 frames, `video-h264-aac` 92 160), level and
  frequency, and 200 seeded range reads; no job for `video-h264`; hits, one entry for two
  locations, the area deleted and remade bit for bit, a corrupt entry; 20 jobs, all but the
  first cancelled, leaving no staged file and no open `AudioDecoder`; each cache's budget
  evicting only its prefix; an entry open in a page reader surviving an eviction; and the last
  test that every group ran with no page error or warning. The tones' level is asserted within
  0.0005 and their frequency within 1 Hz, bounds measured on Windows, and a failure beyond them is
  reported, not widened. A reader in a worker is tested only in Node (stage 4.1 D7).
- **The movie writer's Node tests** (Phase 5 stage 5.3). `movie-writer.test.ts` runs
  `createMovieWriterWith` over a local fake library and a fake sink whose promises the test holds,
  so order, backpressure, the first failure, and a late answer after a stop are driven one step at a
  time. Real files are `export.spec.ts`'s: the first real export showed a defect the fake library had
  not (Phase 5 stage 5.3, `7901e18`), so a change to the writer runs both.
- **A type-level mutation needs `tsc -b --force`.** After a mutation that only types can catch,
  such as one in `prepared-audio-compat.test.ts`, a plain `tsc -b` (and so `pnpm typecheck`) can
  report the project up to date from its build info and pass; run `pnpm exec tsc -b --force` to
  see the error (Phase 4 stage 4.1, the review's mutations).
- **The phone cases** (*Phase 2 G8 on a phone video* in `media.spec.ts`, *a phone video decodes
  as coded, in order, with no rotation or flip of its own* in `decode.spec.ts`) are skipped with
  their reason unless `MOVIEMAKER_PHONE_VIDEO` names a local portrait video recorded on a phone,
  by an absolute path (the command runs in `apps/playground`): `MOVIEMAKER_PHONE_VIDEO=<path> pnpm
  --filter @moviemaker/playground exec playwright test --project media -g phone` runs both. The
  video is never committed. So `pnpm test:golden` reports 2 skipped on every ordinary run.
- **The decode benchmark** is `decode-benchmark.spec.ts`, with `src/decode-benchmark*.ts` and
  its worker, over a 1920 × 1080 H.264 video encoded in memory by
  `src/media-fixtures/bench-video.ts` (never committed). It runs only through
  `pnpm benchmark:media`, which is `playwright test -c playwright.benchmark.config.ts`: project
  `media-benchmark`, Google Chrome, headed, one worker, about 25 minutes; the `media` project
  ignores the spec, so no gate runs it. With `MOVIEMAKER_PHONE_VIDEO` set it also measures the
  phone video. It writes `test-results/decode-benchmark.md` and `.json` and an annotation; its
  numbers change a constant only once the user has chosen them (Phase 3 Q3.22, Q3.23).
- **What runs where.** `pnpm test` runs `media`'s Node tests and the EXIF writer's test;
  `pnpm test:golden` runs the `media` project with the other two, on Google Chrome, so every
  machine that runs the gate needs Chrome (AGENTS.md *Definition of done*, step 4). A headed run
  names the three projects and uses `--workers=2` (*Browser specs*).

## Export tests in Chrome

Established by `apps/playground/tests/media/export.spec.ts` and
`apps/playground/tests/export-memory/export-memory.spec.ts` (Phase 5 stage 5.3). The export's Node
tests are *app-state export tests*. They are not the export smoke tests of architecture §14.2, which
Phase 5 stage 5.4.2 adds.

- **The hook** is `moviemakerPlayground.export` (`src/export-hook.ts`). A case arms a project of
  `src/export-projects.ts` (`full`, `silent`, `tall`, `long`, and the faulty ones), starts the real
  export controller, and awaits its outcome. Its logs (states, file calls, sound locks, jobs, the
  worker's start and end) say what happened and when.
- **Hold, do not wait.** A case about a moment holds a call (`holdOpen`, `holdJob`, `holdWrite`,
  `holdClose`, `holdAbort`), awaits `held()` or `reached()`, acts, and calls `letGo()`. It never
  guesses the moment by a time.
- **Faults.** The hook makes a file call, a job, or the worker fail. Faults inside the worker come
  from `src/export-faults.worker.ts`, a second worker file that reads them from its `name`, so the
  export's protocol has no test message.
- **The finished file is read back** (`read`, `src/media-fixtures/read-movie.ts`): packets, times,
  codecs, size, sound level, and colours. Colours are compared with the preview's within 16 per
  channel, never with references.
- **One page per `describe`** (`useExportPage`). After each case the page must have logged no
  warning or error except those the group allows, and the case's files are removed.
- **A missing encoder skips on Linux only** (Q5.119 (a)). A case that encodes calls
  `needEncoders(page, mark)` first, with `'S'` when it needs H.264 and AAC and `'P'` when it needs
  only H.264. On Windows and macOS a missing encoder fails. An `unknown` answer is asked again, up to
  three times in all.
- **The export presets** (T-B1 to T-B3 and T-B5, Phase 5 stage 5.4.1) use the page's own select and button,
  not the hook's `start`, on a fresh page per case, because a changed answer must not reach the next case.
  An init script (`changeCapabilityAnswers`) wraps the page's `BroadcastChannel`: it counts the questions to
  the engine worker and changes the answer to one check on its way in. An init script does not run in a
  worker, so the worker's own answers stay real, and these cases do not show a browser that really
  refuses; `export-presets.test.ts` does, with fake encoder classes. A case waits for the answer it needs,
  never for a time. T-B1 compares the page with the profile in the store and runs everywhere; T-B3 and T-B5
  need the preset to be choosable, so they call `needEncoders` for H.264 and for AAC at `'1080p'`.
- **The wake lock** (T150) must be granted in a headed run. A headless Google Chrome may grant or refuse it
  (it granted it in the runs of 2026-12-30); the case annotates which mode it saw.
- **The memory run** (T151) runs only through `pnpm measure:export`: headed Google Chrome, one
  worker, Windows only, because PowerShell reads the private memory of all Chrome's processes every
  5 s. It exports 30 minutes of movie, or `MOVIEMAKER_EXPORT_MINUTES`. It passes when the mean of the
  last minute of encoding is at most 100 MB above the sixth minute's (Q5.131 (b)) and encoding took
  at least 9 minutes. A shorter movie is a try, not a result. The spec starts Chrome itself and
  connects to it, since a managed Chrome can show its profile picker to Playwright, and ends only
  that process tree. It writes `test-results/export-memory.md`; copy it before the next Playwright
  run, which deletes it. Repeat it when the encode loop, the movie writer, the frame renderer, or the
  page's writing changes.
