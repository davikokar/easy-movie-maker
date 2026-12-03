# Phase 3 — Media and Platform

**Status:** Not started · Part of the walking skeleton · [Roadmap](roadmap.md)

## 1. Goal and scope

Build `packages/platform` (the adapter interfaces and the browser implementation used by the
playground) and `packages/media` (probe, fingerprint, decode, capabilities, jobs, and caches). Media
input then reaches the engine from real files.

**In scope:** the adapters the skeleton needs, probing and fingerprinting, video and image decoding,
the capability profile, the job scheduler with caches, and thumbnails.

**Out of scope:** proxies, intermediates, HEIC conversion, waveforms, and relink (Phase 8). Audio
decoding and preparation belong to Phase 4.

## 2. Progress

| Stage | Title | Status |
|---|---|---|
| 3.1 | Adapter interfaces and browser implementation | Not started |
| 3.2 | Probe and fingerprint | Not started |
| 3.3 | Video and image decoding | Not started |
| 3.4 | Capability profile | Not started |
| 3.5 | Job scheduler, caches, and thumbnails | Not started |

## 3. Stages

### 3.1 Adapter interfaces and browser implementation

- **Outcome:** TypeScript interfaces for the skeleton's adapters from architecture §13.1:
  `ProjectFiles`, `AssetPicker`, `MediaAccess`, `ExportSink`, `KeepAwake`, and `AppPaths`. Also a
  browser implementation in `platform` using the File System Access API and OPFS, injected by the
  playground at startup.
- **Owner:** Coder; Planner records the approved signatures in architecture §13.1 if they refine it.
- **Exit criteria:**
  - The interfaces are approved by the user before they are implemented (AGENTS.md).
  - `MediaAccess` reads byte ranges; no asset is loaded whole into memory (architecture §9).
  - `ExportSink` accepts a stream of chunks and supports abort with deletion of the partial file.

### 3.2 Probe and fingerprint

- **Outcome:** probing with Mediabunny (duration, tracks, codecs, dimensions, rotation, frame rate,
  audio presence) and the fingerprint: file size plus SHA-256 of the first, middle, and last 1 MiB
  (architecture §9). Results fill the `Asset` fields from Phase 1. *(Added 2026-11-27:* the
  metadata per asset kind and the fingerprint's string form `fp1-<size>-<sha256 hex>` are Phase 1
  stage 1.2's rules M8 and M9; this stage pins which bytes are sampled for files under 3 MiB.)
  *(Added 2026-12-01:* a `Rotation` turns clockwise (Phase 2 Q2.13); this stage confirms with the
  rotated phone video that Mediabunny's probed rotation is clockwise too, or converts it.)
  *(Added 2026-12-03, from Mediabunny's documentation:* `getRotation()` is "the clockwise rotation
  in degrees by which the track's frames should be rotated", so no conversion is expected; the
  fixture check stays (Phase 2 G8). Mediabunny reads audio and video containers only, no image
  format, so photos are probed another way (Q3.7); it also reports a horizontal flip, which schema
  version 1 cannot store (Q3.9).)
- **Owner:** Coder.
- **Depends on:** 3.1.
- **Exit criteria:**
  - Fixture files (H.264 MP4 with and without audio, rotated phone video, JPEG with EXIF
    orientation, PNG) probe to the expected metadata.
  - Files under 3 MiB fingerprint correctly, with overlapping or short ranges handled.

### 3.3 Video and image decoding

- **Outcome:** a pool of WebCodecs `VideoDecoder`s with a per-device instance limit, seeking from
  the nearest earlier keyframe, and a small frame cache around the playhead. Image decoding with
  `createImageBitmap`, downscaled to the largest size needed and EXIF-oriented. Together they
  implement the engine's frame source from Phase 2 stage 2.2.
- **Owner:** Coder.
- **Depends on:** 3.2, Phase 2 stage 2.2.
- **Exit criteria:**
  - The playground plays a fixture plan of photos and videos from real files.
  - Seeking to any time returns the frame whose presentation interval contains it, checked against
    a frame-numbered fixture video.
  - Every `VideoFrame` is closed; a long scrub does not grow memory.

### 3.4 Capability profile

- **Outcome:** a startup profile built from `isConfigSupported()` checks and WebGL limits. It drives
  the decoder pool size, texture size limits, and, from Phase 5, export preset filtering
  (architecture §9).
- **Owner:** Coder.
- **Depends on:** 3.3.
- **Exit criteria:**
  - The profile is plain data, logged in the playground, and passed to the engine and media pools.
  - An unsupported source codec produces a diagnostic rather than a failed decode loop.

### 3.5 Job scheduler, caches, and thumbnails

- **Outcome:** a scheduler running jobs in workers with priorities, cancellation, and progress.
  Caches live under `AppPaths` with a size limit and least-recently-used eviction. Probe,
  fingerprint, and thumbnail generation run as jobs (architecture §12).
- **Owner:** Coder.
- **Depends on:** 3.2.
- **Exit criteria:**
  - A cancelled job leaves no partial cache entry.
  - Deleting the cache directory loses no project data; everything is recomputed.
  - Thumbnails are cached by fingerprint and reused across projects.

## 4. Decisions already taken

- Mediabunny for demux and mux; WebCodecs for decode (architecture §2).
- Assets are referenced by fingerprint
  ([ADR-0005](../adrs/0005-fingerprint-asset-references-and-android-media-folder.md)).
- The playground uses browser APIs only and has no `MediaTranscoder` (architecture §13.1).
- `platform` imports no other package, and `media` imports only `core` and the `platform`
  interfaces (architecture §4; Phase 0 Q0.8 and Q0.10, 2026-11-26).

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q3.1 | Approve Mediabunny (MPL-2.0)? | Resolved 2026-11-26: approved. It is already used by prototype 7.1. | 3.2 |
| Q3.2 | Approve the adapter interface signatures? | Review them as a short, separate change before 3.1 is implemented. [Phase 0 Q0.10](phase-0-workspace-scaffold.md#5-open-questions) is resolved (2026-11-26): `platform` imports nothing, so the signatures use bytes, byte ranges, paths, URLs, and small types of their own, never `core` types; `app-state` or `media` translate. If a signature genuinely needs a `core` type, allowing `platform → core` is a one-line rule change, proposed together with the signatures. *(2026-12-03:)* Process: the Planner drafts the skeleton's six interfaces as stage 3.1's plan and the user approves them as written, or with changes, before any code; answering now means agreeing to that process. Two constraints from Phase 2 shape the draft: the engine's frame source lives in the engine worker (architecture §8.2), so `media`'s decoders and the `MediaAccess` reader they use must work inside a dedicated worker; and the playground's automated checks cannot drive a file picker, so the browser `MediaAccess` also reads files that the playground serves over HTTP range requests. | 3.1 |
| Q3.3 | Default decoder pool size and frame cache size on desktop? | Start with two decoders (one per transition layer) and a cache of a few frames each side of the playhead. Measure in the playground before fixing. | 3.3 |
| Q3.4 | Where do fixture media files live, and under what licence? | In a test fixtures folder, created in-house (generated test patterns), so their licence is clear. *(2026-12-03, detail:)* made by a script in the repository so they can be remade; committed in plain Git within a size budget (at most 1 MB each and 5 MB in all), marked binary, without Git LFS, as Phase 2 Q2.26 did for reference PNGs. The H.264 and AAC files are encoded with WebCodecs and muxed with Mediabunny in a browser that has those encoders (Q3.8), the rotated video with rotation metadata; the JPEG gets its EXIF orientation from an in-house segment writer and the PNG comes from the playground's PNG codec. Files of 3 MiB and more for the fingerprint are built in memory by the tests, not committed. `media`'s unit tests may not import `node:fs` (architecture §4), so they read fixtures as TypeScript modules holding the bytes, as Phase 1's stored project files are modules holding text; the alternative is allowing `node:fs` in `media`'s tests. | 3.2 |
| Q3.5 | Does `media` implement the engine's frame source without importing `engine`? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): yes. `media` imports only `core` and the `platform` interfaces, implements the frame source of Phase 2 stage 2.2 without importing `engine`, and `app-state` or the app's worker start-up connects them. | 3.3 |
| Q3.6 | Does lint stop the `platform` root from reaching the browser implementation (for example `export * from './browser/index'` in `src/index.ts`), which would give `engine`, `audio`, and `media` a platform implementation? | Resolved 2026-11-26 ([Phase 0 Q0.12](phase-0-workspace-scaffold.md#5-open-questions)): yes. `moviemaker/entry-isolation` rejects any import of `src/browser/` or `@moviemaker/platform/browser` from `platform`'s `src/` outside `src/browser/`, with cases in the `lint-rules` suite, so 3.1 needs no extra exit criterion. The route through a file outside `src/` is closed too ([Phase 0 Q0.13](phase-0-workspace-scaffold.md#5-open-questions), resolved 2026-11-26 and implemented): a file under `src/` imports by path only inside its package's `src/`. The route through configuration is closed too ([Phase 0 Q0.15](phase-0-workspace-scaffold.md#5-open-questions), resolved and landed 2026-11-27 in `04c92c8`): `tools/lint/workspace-configuration.test.ts` fails when `platform`'s `exports` differ from its `entryPoints` row in `eslint.config.js` (for example `.` pointed at `./src/browser/index.ts`) or any tsconfig, in `engine`, `audio`, `media`, or elsewhere, sets `paths` or `baseUrl`, so 3.1 needs no extra exit criterion. The redirections that test does not read are accepted known limits (architecture §4, *Configuration matches the tables*). | 3.1 |
| Q3.7 | How are photos probed? Stage 3.2's outcome says probing is done with Mediabunny, but Mediabunny reads audio and video containers only (its documented formats: MP4 and MOV, Matroska and WebM, Ogg, MP3, WAVE, ADTS, FLAC, MPEG-TS, HLS; checked 2026-12-03), while `PhotoMetadata` needs the MIME type, the coded width and height, and the EXIF orientation 1 to 8 (Phase 1 M8). | **An in-house header reader in `media`, with no dependency:** JPEG (the size from the SOF segment, the orientation from the EXIF `Orientation` tag in APP1, 1 when absent) and PNG (IHDR; orientation 1), reading only the first bytes through `MediaAccess`. Any other image type is reported unsupported in the skeleton; HEIC goes through `ImageConverter` (Phase 8), and WebP can be added the same way when wanted. Alternatives: a library such as exifr (MIT; a new dependency, so an ADR-0006 check and your approval), or `createImageBitmap` for the size, which decodes the whole file and gives no orientation. | 3.2 |
| Q3.8 | Which browser runs stage 3.3's decoding checks? Playwright's bundled Chromium, which runs the golden frames, lacks the proprietary codecs (Playwright documentation, *Browsers*: "Chromium does not have all the codecs that Google Chrome or Microsoft Edge are bundling"), so H.264 and AAC, the skeleton's formats (architecture §16), cannot be expected to decode there. | **Google Chrome through Playwright's `chrome` channel, for the media specs only**, in a Playwright project of their own; the golden frames stay on the bundled Chromium with their SwiftShader references. Chrome is test tooling, not shipped and not a package dependency, but it is a download like Phase 2 Q2.9: Playwright uses an installed Chrome, and `playwright install chrome` installs it system-wide where it is missing (in CI with `--with-deps`). The first stage 3.3 session confirms with `VideoDecoder.isConfigSupported` that the bundled Chromium refuses `avc1` and Chrome accepts it, on this Windows machine and on CI's Ubuntu. The media specs also need a test folder and a lint group of their own (`@playwright/test` only), because only `tests/golden/` may import Playwright (Phase 2 Q2.28). Alternatives: VP9 in WebM fixtures for the automated checks, with H.264 checked by hand in Electron in Phase 6; or Microsoft Edge's channel. | 3.3; 3.2's fixture codecs |
| Q3.9 | What does probing do with a mirrored video track? Mediabunny reports a horizontal flip after rotation (`getFlip()`, from the track's transformation matrix), but schema version 1's `VideoMetadata` stores only `rotation` (frozen 2026-11-27), and the engine refuses a video frame with a flip of its own (architecture §8.2). | **Import it with its rotation and drop the flip, with a diagnostic from the probe** that the picture may appear mirrored. Such files are rare (some front-camera recordings); storing a flip is a schema change (version 2 with a migration), left to Phase 8 if real files need it. Alternative: refuse the file as unsupported. | 3.2's Complete, not its start |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-26 | Q3.5 and Q3.6 resolved through Phase 0 Q0.8 and Q0.12; Phase 0 Q0.10, which shapes Q3.2, resolved. |
| 2026-11-27 | Q3.6 updated: Phase 0 Q0.13 resolved and implemented, closing the route through a file outside `src/`. |
| 2026-11-27 | Phase 0 Complete. Q3.6 updated: Phase 0 Q0.15 opened on redirecting an entry point through configuration. |
| 2026-11-27 | Q3.6 updated: Phase 0 Q0.15's test landed, closing redirection through `exports` and tsconfig `paths` or `baseUrl`; 3.1 needs no extra exit criterion. |
| 2026-11-27 | Stage 3.2 notes that Phase 1 stage 1.2 fixes the `Asset` metadata and the fingerprint's string form. |
| 2026-12-01 | Phase 2 stage 2.2 Complete: the handoff records the frame source contract that stage 3.3 implements. Phase not started. |
| 2026-12-03 | Phase 2 Complete and its document archived. **Start review** (handoff): stages and their dependencies, approvals, carried items, and findings recorded. Checked against Mediabunny's and Playwright's documentation: Mediabunny's rotation is clockwise (stage 3.2 note), it reads no image format (Q3.7 opened) and reports a flip that schema version 1 cannot store (Q3.9 opened); Playwright's bundled Chromium lacks H.264 and AAC (Q3.8 opened). Q3.2 and Q3.4 gain detail. The handoff's "after Phase 1 stage 1.2" and its stage 2.2 bullet were stale and are replaced. No stage started: stage 3.1 waits for Q3.2. Mediabunny's `getRotation()` and `getFlip()` re-checked against its guide (*Reading media files*) the same day; G31's "push" corrected (nothing pushed yet). |

## 7. Handoff

- **Read first:** architecture §8.2 (*Frame source*, *Texture size*), §9, §12, §13.1; ADR-0005;
  [Phase 2](phase-2-engine.md) §7 *What Phase 2 gives Phases 3 to 5* (archived 2026-12-03), which
  supersedes the stage 2.2 bullet at the end of this list.
- **Stages and what each needs (start review, 2026-12-03).** No stage has started.
  - 3.1 needs Q3.2: the Planner drafts the signatures as its plan, the user approves them. Nothing
    else blocks it. Phase 5 stage 5.1 also depends on it.
  - 3.2 needs 3.1, Q3.4, Q3.7, and the Mediabunny install check (*Approvals*); Q3.9 blocks its
    Complete; its fixture codecs follow Q3.8.
  - 3.3 needs 3.2 and Phase 2 stage 2.2 (Complete), Q3.3, and Q3.8.
  - 3.4 needs 3.3.
  - 3.5 needs 3.2 (and `AppPaths` from 3.1) and may run beside 3.3 and 3.4. Phase 4 starts after
    3.2 and 3.5.
- **Do next:** the user answers Q3.2 (the process), Q3.4, Q3.7, Q3.8, Q3.9, and Q3.3; the Planner
  then drafts the adapter signatures as stage 3.1's plan for the user's approval, and stage 3.1
  moves to In progress with it.
- **Approvals (AGENTS.md *What to ask before doing*; roadmap §6).** The adapter signatures (Q3.2).
  Mediabunny is approved (Q3.1, 2026-11-26; MPL-2.0 fits ADR-0006): the change that installs it
  puts the current release in `media` only (the prototypes use 1.66.4), records its licence,
  dependencies, and install scripts from the installed metadata, stops if the licence is not
  MPL-2.0, it brings a dependency, or it has an install script, as Phase 2 Q2.8 did, and adds
  `mediabunny` to `media`'s allowlist in `eslint.config.js`. Google Chrome as the media specs'
  browser, locally and in CI (Q3.8). Committed fixture media within a budget (Q3.4). A
  photo-metadata library only if Q3.7 is declined.
- **Carried from Phase 2:**
  - The frame source contract (architecture §8.2): `media` implements `FrameSource`,
    `FrameRequest`, and `SourceFrame` structurally without importing `engine`, and the app's
    worker file passes it to `startEngineWorker`, so it runs inside the engine worker. Photos come
    back upright, video frames as coded with no rotation or flip of their own; every request is
    settled, since the engine sets no timeout; decoders honour `maxSize`, so the engine's 2D-canvas
    downscale stays unused (G7); a video request's source time always lies in the layer's
    `[in, out)` (VL1).
  - G8: stage 3.2 confirms with the rotated fixture that Mediabunny's rotation is clockwise.
  - The golden frames draw through the playground's `fixture-source.ts`, not `media`'s, so stage
    3.3's frame source is checked by its own tests. If a Phase 3 change edits the playground's
    fixtures, it also does G23 (test instructions, *Golden frames*).
  - G31: the Planner records the golden result of the first CI run after the user's next push
    (`main` was 4 commits ahead of `origin/main` on 2026-12-03) as calibration data, in this
    document's stage log; a failure stops for the user, and the
    tolerance is not widened.
  - Playwright runs only `apps/playground/tests/golden/`, and only that folder may import
    `@playwright/test` (Phase 2 Q2.28); a Phase 3 browser spec adds a folder and a lint group of
    its own (Q3.8).
- **Found in the start review (2026-12-03):** stage 3.2's outcome assumed Mediabunny probes every
  asset, but it reads no image format (Q3.7); Mediabunny's flip has no place in schema version 1
  (Q3.9); H.264 cannot be expected to decode in Playwright's bundled Chromium (Q3.8); `media`'s
  tests cannot read files with `node:fs` (Q3.4). Stage 3.3's criterion "the playground plays a
  fixture plan" comes before the preview clock (Phase 4 stage 4.4) and the playback controller
  (Phase 5 stage 5.2), so its plan must say what "plays" means without them.
  No conflict with an active ADR or the architecture was found: ADR-0005's fingerprint and Phase 1
  M9's string form agree, and architecture §9's probe list matches `VideoMetadata`.
- **What Phase 2 stage 2.2 gives stage 3.3 (2026-12-01; superseded by Phase 2's final handoff
  where they differ):** the frame source `media` implements is
  code: `FrameSource`, `FrameRequest`, and `SourceFrame`, exported from the `engine` root for the
  worker start-up to type what it wires; `media` matches them structurally without importing
  `engine` (architecture §8.2). A request carries the plan's own resolved media object, the
  fingerprint, a size limit (`maxSize`), and for video the source time. Photos must come back
  upright, video frames as coded with no rotation or flip of their own; the engine closes every
  frame it gets, sets no timeout (the decoder pool must settle every request), and downscales a
  frame above `maxSize` itself on a 2D canvas, so honouring `maxSize` keeps that fallback unused
  (Phase 2 stage 2.2 *Result*, G7). Rotation is clockwise, and stage 3.2 confirms that
  Mediabunny's is too (Phase 2 G8).
