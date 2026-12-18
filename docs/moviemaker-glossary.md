# MovieMaker — Glossary

Use these terms in the product documentation, editor, and project model. The glossary describes the intended product, independent of any release or implementation phase, and evolves with the requirements and the architecture.

## Project and media

| Term | Definition |
|---|---|
| **Project** | A saved, editable montage with media references, a timeline, and output settings. |
| **Project file** | The saved form of a project (`.mmproj`): one JSON file that references its assets by fingerprint and location and does not contain them. A **packaged project** (`.mmpack`) adds copies of the assets, for moving a project between devices. |
| **Project revision** | An immutable snapshot of a project. Every edit produces a new revision, undo returns to an earlier one, and preview and export use the edit plan derived from the current revision. |
| **Asset** | An imported photo, video, or audio file referenced by a project. The same asset can appear in several clips. |
| **Fingerprint** | An identifier computed from an asset file's size and samples of its content. It finds the file again after it moves or is copied to another device (relink), and media shared by several projects is stored and cached once under it. The current form, `fp1`, is the size and a SHA-256 hash of the file's first, middle, and last mebibyte, or of the whole file when it is at most 3 MiB. |
| **Probe** | Read an asset file's metadata without decoding its pictures or sound, when it is imported or relinked: what kind of asset it is, its size in pixels, its duration, its codecs, its rotation and frame rate, whether a video has sound, and a photo's EXIF orientation. Probing also reports diagnostics, and tells a file it cannot read as unsupported or invalid. |
| **Clip** | One use of an asset on the timeline, with its own duration and settings. Use **photo clip**, **video clip**, **audio clip** or **text clip** when the distinction matters. |
| **Frame** | A single image in a video stream. Use **clip** for a timeline item with a duration. A four-second photo clip in a 30 fps export contributes 120 output frames. |
| **Frame rate (fps)** | The number of video frames per second. Source frame rate and export frame rate can differ. |
| **Media library** | The editor area that shows the assets available to the project. |
| **Relink** | Reconnect a project asset to its source file when the original reference stops working. Existing clip edits are preserved. |
| **Background job** | Work the app does on an asset apart from editing, such as probing it, making its thumbnails, or preparing its audio, so that editing never waits for it. A job has a **priority**: **user** for work the user is waiting for, **normal**, or **background** for work done ahead of need. A higher priority starts first, but a running job is never interrupted. Asking for the same job again while it waits or runs joins it rather than starting another. A job can be cancelled, reports its progress, and leaves nothing half-made behind; one that the app's end interrupts is simply asked for again. |
| **Thumbnail cache** | The thumbnails kept on the device between sessions, each stored under its file's fingerprint, its size, and, for a video, its tenth of a second, so the same file in several projects shares one copy. It has a size limit and deletes the least recently used thumbnails when it passes it. Deleting it loses no project data, only the time to make the thumbnails again. |
| **Prepared audio** | An asset's sound decoded ahead of time by a background job and converted to the form the mixer uses, 48 kHz stereo, so that preview and export play the same samples and never decode or resample while playing. At normal speed one prepared file holds an asset's whole sound, stored under its file's fingerprint; it starts at the time the file gives as its start, so a delay the file itself contains is kept. Prepared audio is kept on the device between sessions with its own size limit, separate from the thumbnail cache; the least recently used is deleted when it passes it, never while it is being played or exported. Deleting it loses no project data, only the time to prepare it again. |
| **Staged file** | A file while it is being written: kept under a temporary name until it is complete and then moved under its own name, so the name never holds a half-written project, export, or cache entry. A staged file that a crash leaves behind is deleted when the app next starts. |

## Timeline and editing

| Term | Definition |
|---|---|
| **Timeline** | The time-based editor view that shows where clips and audio play within the project. |
| **Sequence** | The ordered series of photo and video clips that makes up the main visual edit. |
| **Track** | A timeline lane for related material, such as background music. |
| **Playhead** | The marker that shows the current position in the timeline and determines what the preview displays. |
| **Seek / scrub** | To seek is to jump to a time. To scrub is to move the playhead interactively and view the changing preview while exploring the timeline. |
| **Source time / timeline time** | Source time is measured from the start of the asset. Timeline time is measured from the start of the project. |
| **In point / out point** | The start and end of the selected range within a source. The project model uses an inclusive in point and exclusive out point, written `[in, out)`. |
| **Trim** | Shorten or extend the source range used by a video or audio clip, within available media. For a photo clip, use **change duration**. |
| **Effective duration** | The time a clip occupies on the timeline. For a video clip, it is the trimmed source range divided by the playback speed. |
| **Minimum clip duration** | The shortest effective duration a clip may have: its incoming transition plus the following clip's transition plus a short margin, provisionally 0.1 seconds. It keeps part of every clip free of transitions, so two transitions never run at the same time. The first clip's transition from the project background counts as its incoming transition. |
| **Movie duration** | The length of the finished movie, from the start of the timeline to the end of the last clip in the sequence. Each transition shortens it by overlapping the end of the preceding clip; a transition on the first clip does not. |
| **Split** | Divide a clip into two clips at a chosen point, preserving their references to the same source asset. |
| **Command** | One edit of a project, such as adding, trimming, or reordering clips. It turns a project revision into a new one, together with any notices, and is one undo step, however much it changes. During a **gesture**, such as dragging a trim handle, the editor previews intermediate revisions that undo does not record; releasing the gesture commits one command. |
| **Notice** | A message reporting an adjustment the editor made on its own as part of a command, such as transitions shortened to keep the minimum clip duration or a caption removed with its anchor clip. A removal is a warning. Undoing the command reverts the adjustment too. |
| **Anchor** | The visual clip that a caption or narration clip is attached to. The item stores an offset from the anchor clip's start and moves with the anchor when the sequence changes. |
| **Caption** | Text shown over the pictures on the single caption track. A caption is anchored to the visual clip where it starts, can span several clips, and never overlaps another caption. A standalone title or credit is a **text clip** instead. |
| **Narration** | Spoken audio, recorded or imported, on the single narration track. Each narration clip is anchored to the visual clip where it starts, so it follows the pictures; narration clips never overlap. |
| **Hard cut** | An immediate change from one clip to the next. |
| **Background music** | Songs on one or more music tracks that play over the visual sequence and its original clip audio. Songs on different music tracks can overlap. |
| **Ducking** | Automatically lowering the music volume while narration plays. |

## Appearance and motion

| Term | Definition |
|---|---|
| **Transition** | A timed change at the edit point between two adjacent clips. A cross dissolve blends the outgoing clip into the incoming clip. The transition describes the relationship between the two clips. In MovieMaker, it is assigned to the incoming clip and overlaps the end of the outgoing clip, which keeps playing. |
| **Preset** | A ready-made look or motion from the app's catalog that the user applies to a clip or text: a transition, visual effect, Pan & Zoom, clip fade, or text entry or exit preset. A project refers to a preset by a stable, versioned ID; a preset whose look changes gets a new version, so existing projects keep their look. Not to be confused with an **export preset**. |
| **Media fit** | How a photo or video whose proportions differ from the output canvas is placed. **Fit** shows the whole picture with bars in the project background color; **Crop to Fill** fills the canvas and crops the rest. A clip uses its own media fit or the project's default media fit. |
| **Visual effect** | In MovieMaker, an appearance setting applied throughout one clip. Examples include black and white, a color filter, color inversion, and horizontal mirroring. |
| **Ken Burns effect (Pan & Zoom)** | A change in framing over time, typically from the beginning to the end of a photo clip. It can pan across the photo, zoom in or out, or combine both. Different start and end crop rectangles define the motion. **Pan & Zoom** is a candidate UI label. |
| **Keyframe** | A value assigned to a property at a specific time, such as a crop rectangle at the start or end of a photo clip. Intermediate values can be calculated between keyframes. |

A photo clip can use black and white throughout, pan and zoom from the full photo to a detail, and fade in during its first half-second. A cross dissolve into the next clip is a transition at the boundary between them. Choices such as what appears behind a single-clip fade, how animations interact with transitions, and how transition timing affects adjacent clips belong in the feature specification.

## Preview and output

| Term | Definition |
|---|---|
| **Preview** | Playback of the current edit inside the editor. |
| **Proxy** | A lower-cost copy of source media used for responsive preview when the device cannot play the original smoothly. Final export never uses proxies. |
| **Intermediate** | A high-quality copy of a video at its original resolution, made once when the device cannot decode the original format. Preview and export then use it in place of the original. |
| **Edit plan** | The ordered segments, source and timeline positions, and settings derived from a project revision for preview and export. |
| **Segment** | One part of an edit plan. A **visual segment** is a timeline range in which the same clip and, during a transition, the same outgoing clip are shown, with the captions over them; the visual segments follow each other without overlapping and cover the whole movie. An **audio segment** is the timeline range of one audible source: a video clip's own sound, a music clip, or a narration clip, with its gain envelope. Audio segments can overlap; the mixer sums them. |
| **Layer** | One picture that a visual segment draws: a clip with its settings, the project background, or a caption above the pictures. A transition blends the outgoing clip's layer into the incoming clip's. |
| **Frame source** | What supplies the renderer with decoded pictures: given an asset and, for a video, a source time, it returns the picture to draw, a photo already upright, or nothing. The media layer provides it; the renderer uploads each picture and then releases it. A layer whose frame source returns nothing is drawn as the project background. |
| **Decoder pool** | The limited set of video decoders the frame source shares among the videos being drawn, one per video at a time; two by default, so that both sides of a transition between two videos decode at once. When every decoder is busy, a request waits its turn. |
| **Frame cache** | The few decoded video frames a decoder keeps around the frame it last returned, so that playing forward or scrubbing a little needs no new decoding. |
| **Capability profile** | What the device can do, gathered when the app starts and kept only in memory: which video and audio codecs it can decode and encode, how many video decoders to use, the largest picture the renderer can draw, which browser features the app needs are present, and a few device facts. Each part comes from the part of the app that owns it, and the app puts them together. It decides how many decoders the frame source uses, and later which export presets are offered and when a proxy is needed. Each codec answer is supported, unsupported, or unknown; unknown means "try and see", never a refusal. |
| **Gain envelope** | How loud an audio segment is over time: its level (the clip's volume, times the track's for music and narration) multiplied by its fades and crossfades. A fade changes the level in a straight line; a crossfade over a transition keeps the combined power of the two sounds steady. |
| **Mixer** | What turns the edit plan's audio segments into the movie's sound: for each moment it takes each audible segment's prepared audio, applies its gain envelope, and adds them into one stereo signal at 48 kHz, the **bus**, which never goes beyond full level (louder sums are cut off there). Preview and export use the same mixer, so they sound the same. It never waits: what it needs must already have been read, and what is missing plays as silence. A segment at a speed other than normal plays silence until other speeds are prepared. |
| **Mix feed** | What reads prepared audio for the mixer ahead of time: for a stretch of the movie it reads what every audible segment needs, so the mixer can take it without waiting. A sound whose prepared audio cannot be read plays as silence and is reported once, until the app has prepared it again. |
| **Preview host** | What plays the movie's sound during preview: the mixer running on the device's audio thread, a worker that keeps prepared audio read ahead of the play position, and the part of the page that starts, plays, pauses, and seeks them. It plays what the mixer makes for each moment, and a sound that was not read in time is silent and counted, never waited for. |
| **Mix ring** | The memory through which the preview host's worker hands prepared audio to the mixer on the audio thread: a few runs of consecutive sound of one asset each, written ahead of the play position and reused once played. It is shared memory when the page allows it, otherwise blocks of it are sent as messages; the mixer reads it the same way either way. |
| **Epoch** | In the preview host, the stretch of playback since the last seek. A seek starts a new epoch, so nothing written for an earlier one is played after it. |
| **Priming** | Filling the mix ring from a new play position before the sound starts there, after a seek or at the start of playback: the short silence before the sound resumes. |
| **Preview clock** | What tells preview which moment of the movie the user is hearing, so the picture can be drawn for that moment. It follows the sound the device is actually playing, its output latency included, and keeps running when there is no sound to follow. When playback starts or after a seek it waits until the sound is heard; if the sound does not start within a couple of seconds, it runs on by the device's own clock, so the picture still plays, silently. The picture is asked for one moment at a time, the one it will be shown at, never one already heard; a picture that would be shown too late is skipped rather than delaying the ones after it. |
| **Clock anchor** | In the preview host, a pairing of a moment of the movie's sound with the moment the device's audio clock reached it, taken when the sound starts after a seek or a play and again whenever the audio clock jumps, so the preview clock can tell which moment is being heard. Not to be confused with **Anchor**, the clip a caption or narration clip is attached to. |
| **Output latency** | The delay between the moment the app hands sound to the device and the moment it is heard from the speakers or headphones. It differs by device and output, from a few milliseconds on a computer to a fifth of a second on some phones; the preview clock allows for it so that picture and sound stay together. |
| **Diagnostic** | A problem or adjustment that probing or decoding an asset, compiling the edit plan, or rendering a frame reports. Probing reports ones such as a mirrored video imported without its mirroring, pixels that are not square, a sound track whose codec has no name and is left out, or a photo orientation that cannot be read. Compiling reports ones such as a missing asset, an unknown preset, or a transition shortened to keep the minimum clip duration; they never stop preview or export. Rendering reports ones such as the graphics context lost and later restored, or WebGL2 unavailable, during which frames are skipped; a frame source that gave no picture, whose layer is then drawn as the project background; and a preset the renderer does not know or whose shader failed to compile, which the frame is drawn without. Decoding reports ones such as a source file that is missing or has changed since it was imported, a video codec the device cannot decode (also reported before any decoding, from the capability profile's check of the video's codec), or a photo too large to decode. The editor shows diagnostics. Unlike a notice, a diagnostic changes nothing in the project. |
| **Render** | Process the sources and edit settings to produce the resulting video frames and audio. |
| **Export** | Write the rendered edit to a playable file, such as an MP4. |
| **Export preset** | A named group of output settings such as resolution, frame rate, container, and codecs. |

## Terminology references

- [Final Cut Pro glossary](https://support.apple.com/en-bh/guide/final-cut-pro/ver90ba496f/mac)
- [Final Cut Pro — Pan and zoom clips](https://support.apple.com/en-mide/guide/final-cut-pro/verb8e5de9c/mac)
