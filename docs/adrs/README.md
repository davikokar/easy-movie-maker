# Architecture Decision Records

Decisions with lasting impact on MovieMaker's structure, dependencies, file formats, security,
performance, platform support, or licensing. Rules for writing, numbering, and superseding them are
in [architecture-docs instructions](../../.github/instructions/architecture-docs.instructions.md).

The seed records 0001–0009 were extracted from the
[architecture draft](../moviemaker-architecture.md) of 23 November 2026.

| ADR | Title | Status | Date |
|---|---|---|---|
| [0001](0001-shared-typescript-engine-electron-capacitor.md) | Shared TypeScript engine hosted by Electron and Capacitor | Active | 2026-11-24 |
| [0002](0002-edit-plan-shared-by-preview-and-export.md) | Preview and export consume a compiled edit plan | Active | 2026-11-24 |
| [0003](0003-integer-microsecond-time-and-derived-sequence-timing.md) | Integer microsecond time and derived sequence timing | Active | 2026-11-24 |
| [0004](0004-soft-anchors-for-captions-and-narration.md) | Soft anchors for captions and narration | Active; its overlap clauses superseded by [ADR-0011](0011-earlier-caption-or-narration-clip-gives-way.md) | 2026-11-24 |
| [0005](0005-fingerprint-asset-references-and-android-media-folder.md) | Fingerprint asset references and the Android app media folder | Active | 2026-11-24 |
| [0006](0006-licensing-policy-for-dependencies.md) | Licensing policy for dependencies | Active | 2026-11-24 |
| [0007](0007-webgl2-renderer-with-data-only-presets.md) | WebGL2 renderer with data-only presets | Active | 2026-11-24 |
| [0008](0008-shared-audio-mixer-with-prepared-pcm.md) | Shared audio mixer with prepared PCM | Active | 2026-11-24 |
| [0009](0009-desktop-ffmpeg-sidecar.md) | FFmpeg sidecar on desktop for unsupported codecs | Active | 2026-11-24 |
| [0010](0010-project-file-versioning-and-validation.md) | Project file versioning and validation | Active | 2026-11-27 |
| [0011](0011-earlier-caption-or-narration-clip-gives-way.md) | The earlier caption or narration clip gives way when a clip command makes them overlap | Active; supersedes the overlap clauses of ADR-0004 | 2026-11-28 |
