# Phase 8 — Feature Widening

**Status:** Not started · Leads to the desktop feature set · [Roadmap](roadmap.md)

## 1. Goal and scope

Grow the walking skeleton into the full desktop feature set of the
[functional specification](../moviemaker-functional-specification.md), one track at a time, on
desktop. Each track runs through `core`, the engine or audio, `app-state`, and the desktop UI, so
Phase 9 can reuse everything except the UI.

**In scope:** every specification capability not in the skeleton.

**Out of scope:** the Android UI and adapters (Phase 9), installers and release work (Phase 10).

Tracks are independent unless a dependency is listed. Release scope (specification §9) decides
which tracks the first release needs. A track is refined into file-level stages by the Planner when
it starts, and this document is updated then.

## 2. Progress

| Stage | Track | Depends on | Blocked by | Status |
|---|---|---|---|---|
| 8.1 | Editing completeness | — | — | Not started |
| 8.2 | Project settings | — | Specification §9: custom aspect ratio, background colour choice | Not started |
| 8.3 | Shader transitions | — | — | Not started |
| 8.4 | Mesh and particle presets | 8.3 | Prototype 7.10 | Not started |
| 8.5 | Visual effects and clip fades | 8.3 | Specification §9: what appears behind a single-clip fade | Not started |
| 8.6 | Pan & Zoom families | — | Specification §9: Automatic behaviour | Not started |
| 8.7 | Text and captions | — | Specification §9: caption styling, text presets, second Cinematic Burst; prototype 7.7 | Not started |
| 8.8 | Video clip editing | — | Specification §9: audio fade lengths; prototype 7.9 | Not started |
| 8.9 | Music, narration, and ducking | 8.1 | Specification §9: ducking amount and ramps | Not started |
| 8.10 | Fit to Music | 8.9 | Specification §9: Fit to Music decisions | Not started |
| 8.11 | Portability | — | — | Not started |
| 8.12 | Desktop codecs and proxies | — | Prototypes 7.1, 7.6, 7.8 | Not started |
| 8.13 | Capture | 8.9 | Permissions approval | Not started |
| 8.14 | Stabilization | 8.8 | Prototype 7.11 | Not started |
| 8.15 | Desktop UI completeness | 8.1 | Wireframe open questions | Not started |

## 3. Stages

### 8.1 Editing completeness

Specification §3. Split, remove, select all, multi-select, cut, copy, and paste with asset
references (architecture §6), rotate left and right, per-clip media fit, and apply-to-all as one
command.
**Exit:** every command has an undo test; pasting into another project adds the missing assets.

### 8.2 Project settings

Specification §1. Aspect ratio (16:9, 4:3, custom), default media fit, and project background
colour.
**Exit:** changing the aspect ratio re-renders every clip correctly in golden frames; the project
file stays resolution-independent.

### 8.3 Shader transitions

Specification §5.1. Every `shader` preset in the transition table, many ported from gl-transitions
(MIT), each with a duration limit in the UI and **Apply to all clips**.
**Exit:** every preset has golden frames at three progress values; every preset family is approved
by the user before it is added (AGENTS.md).

### 8.4 Mesh and particle presets

Architecture §8.4. Generic passes for the `mesh` and `particles` kinds, then page curls, flip, roll,
fans, shatter, whirlwind, wrap, and Cinematic Burst.
**Exit:** golden frames per preset; 30 fps at preview resolution on the low-end device from
prototype 7.10.

### 8.5 Visual effects and clip fades

Specification §6. The effect stack (add, reorder, remove), every effect preset, and the four clip
fade presets.
**Exit:** golden frames for each effect and for a stack of two in both orders. *(Added 2026-12-29,
[Phase 5](phase-5-playback-and-export.md) stage 5.3 KL17:)* effects and clip fades are also checked
in an exported file; until this track they are missing from it without a message (Q5.123 (a)).

### 8.6 Pan & Zoom families

Specification §5.2. Every Pan & Zoom preset, including Automatic, resolved into stored rectangles
when applied.
**Exit:** the same project renders the same framing on every run and device. *(Added 2026-12-02,
Phase 2 Q2.21, its gap G15:)* the first Pan & Zoom preset whose framing is not centred gets a
`fill` golden frame, so `resolvePanZoom`'s `fill` base frame is checked in pixels, not only by its
unit test.

### 8.7 Text and captions

Specification §3–§4; architecture §8.5. The `fonts` package with the bundled set and licence files,
text layout and rasterization, text clips, captions on the single caption track with soft anchors
([ADR-0004](../adrs/0004-soft-anchors-for-captions-and-narration.md)), on-canvas caption editing,
and text entry and exit presets.
**Exit:** every soft-anchor rule is pinned by a unit test (test instructions); text golden frames
match across desktop OSs within tolerance. *(Added 2026-12-29, Phase 5 stage 5.3 KL17:)* text and
captions are also checked in an exported file, which lacks them until this track.

### 8.8 Video clip editing

Specification §7. Speed, pitch mode (`shift` by resampling, `preserve` with Signalsmith Stretch),
embedded audio on and off, volume, and audio fade-in and fade-out.
**Exit:** audio tests for speed mapping and both pitch modes; preview never time-stretches in real
time. *(Added 2026-12-29, Phase 5 stage 5.3 KL17:)* the sound of a clip at a changed speed is also
checked in an exported file, which lacks it until this track.

### 8.9 Music, narration, and ducking

Specification §8. Several music tracks, the narration track with soft anchors, track volumes,
ducking, and waveforms.
**Exit:** narration re-anchoring, shortening, and removal rules are pinned by unit tests; ducking is
checked at sample level. *(Added 2026-12-29, Phase 5 stage 5.3 KL17 and NS15:)* a project can store
ducking, but the compiler does not pass it on, so this track adds it to the edit plan first; it is
also checked in an exported file.

### 8.10 Fit to Music

Specification §1.1; architecture §6. A pure function in `core` returning new durations or a typed
reason, one undo step, and the **Fit to Music failure dialog**.
**Exit:** the worked examples in specification §1.1 are unit tests.

### 8.11 Portability

Architecture §6.1. Relink by fingerprint with the **Relink dialog**, missing media handling,
`.mmpack` package and unpack, and the recovery flow on every save path.
**Exit:** a packaged project opens on another desktop OS and renders the same golden frames. *(Added
2026-12-29, Phase 5 stage 5.3:)* the export's check finds a file deleted or damaged after the session
probed it (KL4), and of two copies of one file, the one the project names is used (KL5), or each stays
a known limit by the user's choice.

### 8.12 Desktop codecs and proxies

Architecture §9, §11; [ADR-0009](../adrs/0009-desktop-ffmpeg-sidecar.md). The FFmpeg sidecar
(LGPL, separate process, spawned without a shell), intermediates, encoder fallback, HEIC through
libheif in a worker, proxies, the WebM fallback, and the full export preset list.
**Exit:** HEVC footage previews and exports on Windows without the HEVC extension and on Linux; the
sidecar receives only allowlisted paths (tests). *(Added 2026-12-29, Phase 5 stage 5.3:)* a picture
the browser cannot decode no longer fails the export (KL3; Q8.4 for photos above the cap). The
intermediates, the encoder fallback (AAC on Linux), and WebM replace today's refusal as `unsupported`
(NS11), and the full preset list includes 4K and 60 fps (NS4). *(Added 2026-12-30,
[Phase 5](phase-5-stage-5.4.1-plan.md) stage 5.4.1:)* the presets are `app-state`'s `EXPORT_PRESETS`, and
`exportPresetChoices` looks only at the encoders' answers. A 4K preset also needs the renderer's texture limit, and
the sidecar's encoders must count as well; each new preset needs its own checks in `media`'s `CAPABILITY_CHECKS`.

### 8.13 Capture

Specification §2. Webcam photo and video, and narration recording through `Capture`, with results
added as assets.
**Exit:** each Electron permission and IPC channel added is approved; captured media relinks like
imported media.

### 8.14 Stabilization

Architecture §12.1. The analysis job (OpenCV.js in a worker), the transform track in the edit plan,
and the stabilization pass.
**Exit:** golden frames of a stabilized fixture; the analysis is cached and cancellable. *(Added
2026-12-29, Phase 5 stage 5.3 KL17, NS15, and NS16:)* a project can store stabilization, but the
compiler does not pass it on, so this track adds it to the edit plan first; its analysis job joins
the work done before encoding, in `app-state`'s `preparation.ts`; and it is also checked in an
exported file.

### 8.15 Desktop UI completeness

The full desktop wireframes: the complete **Timeline view**, **Menu bar**, keyboard shortcuts, drag
and drop, the **Status bar**, the **Diagnostics panel**, and job badges.
**Exit:** every named surface in the UI vocabulary's desktop section exists and carries its symbol.

## 4. Decisions already taken

- Tracks reuse the skeleton's architecture; none introduces a new pattern without an ADR.
- Every schema change in any track bumps `schemaVersion` and adds a migration (AGENTS.md), unless
  Phase 1 Q1.1 already put the field in schema version 1. It did (accepted 2026-11-27): version 1
  holds the full model of architecture §5.2, so the tracks add commands, not migrations, for those
  fields.
- *Added 2026-11-27 (Phase 1 Q1.7,
  [ADR-0010](../adrs/0010-project-file-versioning-and-validation.md)):* every `schemaVersion`
  increase counts as major, so apps older than a track's schema change open files saved after it
  read-only, and each migration is tested from a stored fixture of the version before it.
- Each new preset kind or family needs approval; a changed look gets a new preset version.

## 5. Open questions

| # | Question | Recommendation | Blocks |
|---|---|---|---|
| Q8.1 | In what order do the tracks run? | 8.1, 8.3, 8.6, 8.7, 8.9, 8.8, 8.10, 8.11, 8.12, 8.5, then the rest. Titles, captions, music, and Fit to Music are what a montage needs most. The user sets release scope. | Phase start |
| Q8.2 | Approve Signalsmith Stretch (MIT), OpenCV.js (Apache 2.0), libheif (LGPL, replaceable module), and an LGPL FFmpeg build with OpenH264? | Approve each when its track starts, after the licence check. | 8.8, 8.12, 8.14 |
| Q8.3 | All specification §9 decisions listed in §2 above. | The Planner drafts a recommendation for each when its track starts; the user decides. | Their tracks |
| Q8.4 | *(Added 2026-12-08, [Phase 3](phase-3-media-and-platform.md) Q3.26.)* Photos above 100 million pixels or 64 MiB are refused as `photo-too-large` and drawn as the background (Phase 3 stage 3.3, G27), so full-resolution photos from 108 and 200 megapixel phone cameras do not import usefully. Raise the cap, downscale while decoding, or tell the user at import? Does the specification state the limit? | Decide with the feature widening, when the user sets release scope (Q8.1), using Phase 9 stage 9.5's photo decode memory measurements (G27) if they exist by then; until then the cap stays a known limit and the specification is unchanged. The user decides. | Nothing; the track that takes it |
| Q8.5 | *(Added 2026-12-09, [Phase 4](phase-4-audio.md) Q4.6.)* Where does time-stretch (the `preserve` pitch mode, Signalsmith Stretch) run? The audio preparation job and the resampler are in `media` (Phase 4 Q4.6), and `audio`, where architecture §4 lists time-stretch, never imports `media` (Phase 0 Q0.8). Per-range prepared files, keyed by range, speed, and pitch mode, come with it (Phase 4 Q4.8). | In `media`, as a step of the audio preparation job beside the resampler, with Signalsmith Stretch approved for `media` under Q8.2; architecture §4's tree and §3's diagram follow. Alternative: in `audio`, with the app's job worker joining `media`'s decoding to it through a registration API (the alternative Phase 4 Q4.6 did not take). The user decides when track 8.8 starts. | 8.8 |

## 6. Stage log

| Date | Change |
|---|---|
| 2026-11-24 | Document created. |
| 2026-11-27 | Phase 1 Q1.1 accepted: schema version 1 holds the full model (§4). |
| 2026-11-27 | Phase 1 Q1.7 accepted and recorded in ADR-0010: what a schema change means for older apps noted in §4. |
| 2026-12-02 | Stage 8.6 gains an exit criterion from Phase 2 Q2.21 (G15): a `fill` golden frame for the first Pan & Zoom preset whose framing is not centred. |
| 2026-12-08 | Q8.4 added from Phase 3 Q3.26: the 100-megapixel photo cap is a known limit, its fate the user's to decide. |
| 2026-12-09 | Q8.5 added from Phase 4 Q4.6: the audio preparation job and the resampler are in `media`, so where time-stretch runs is open for track 8.8. |
| 2026-12-29 | Phase 5 stage 5.3 (built, not yet Complete): what it leaves here is added to stages 8.5, 8.7, 8.8, 8.9, and 8.14 (each feature also checked in an exported file; ducking and stabilization not yet in the edit plan), 8.11 (KL4, KL5), and 8.12 (KL3, NS4, NS11). |
| 2026-12-30 | Phase 5 stage 5.4.1 Complete: stage 8.12 gains what the export preset filter does not look at. |

## 7. Handoff

- **Read first:** the roadmap, the specification section of the track, and the matching architecture
  sections.
- **Do next:** after the walking skeleton, answer Q8.1, then ask the Planner to refine the first
  track into file-level stages.
