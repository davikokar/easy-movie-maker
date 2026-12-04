# Phase 3 — Media and Platform

**Status:** In progress (since 2026-12-03; stage 3.1 implemented and remediated, awaiting Q3.12, Q3.13, and Q3.15) · Part of the walking skeleton · [Roadmap](roadmap.md)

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
| 3.1 | Adapter interfaces and browser implementation | Implemented, awaiting Q3.12, Q3.13, and Q3.15 (since 2026-12-03): code `34a16b3` to `268fd1a`, review remediation `ac23b5e` and `5073a1d` (2026-12-04), gate and fresh-clone re-check of `5073a1d` passed; criterion L holds in Chromium only (Q3.12), the root exports one type beyond *B* (Q3.13), and an abort that arrives during the move loses to the close, which WR5, AP3, and the `abort` doc comment do not say (Q3.15) (*Result*) |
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
  - *Added 2026-12-03 with the plan below:* the criteria of *L. Exit criteria added by the plan*.

#### Plan (2026-12-03): approved

Drafted by the Planner on 2026-12-03 under the process the user accepted that day (Q3.2).
*(Approved 2026-12-03:* the user approved the signatures in *B* as written, with the five points
of *What approving B also approves* (Q3.2), the `@moviemaker/platform/testing` entry point
(Q3.10), and the Playwright project `platform` (Q3.11), all as recommended.) **The approved
signatures are frozen for stage 3.1:** the Coder implements *B* as it stands, and any later change
to them, however small, is a new open question for the user, not an edit to this section.

##### A. Summary

`platform`'s root gets the six adapter interfaces of the walking skeleton (architecture §13.1),
their shared result and error types, and two small checking functions every implementation calls.
The browser entry point (`@moviemaker/platform/browser`) gets an implementation of all six for the
playground, over the origin private file system (OPFS) and same-origin HTTP range requests, with
`showOpenFilePicker` for choosing media. A third entry point, `@moviemaker/platform/testing`
(Q3.10), holds in-memory fakes and **contract suites**: test cases, written without a test
framework, that every implementation of an interface must pass. Vitest runs them in Node against
the fakes and against the browser implementation over fakes of the browser APIs *(not possible
under G's second `entryIsolation` row; corrected 2026-12-03 in *H* and Q3.12)*; a Playwright
project of its own runs them in Chromium against the real browser APIs, inside a dedicated worker
for `MediaAccess` and `AppPaths` (Q3.11). The playground creates the browser implementation at
startup. Nothing in `media`, `engine`, `audio`, or `app-state` changes.

##### B. Signatures (approved 2026-12-03, Q3.2)

One block, the whole public shape of `platform`'s root. The rule tags (PS1, MA1, and so on) point
at *C*; each interface's comment says which stage first uses it.

```ts
// ===== @moviemaker/platform: packages/platform/src/ (root entry point). APPROVED 2026-12-03 (Q3.2) =====
// Imports nothing (architecture section 4). Uses only ES types and AbortSignal, which every thread
// (window, dedicated worker) and host (browser, Electron renderer, Android WebView, Node) has:
// no Blob, File, ReadableStream, or FileSystem* type, and no core type.

// ----- Shared: results, failures, misuse -----

/** Every expected outcome (I/O, the user's choice, an abort) is a result, never a rejection (PS1). */
export type PlatformResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: PlatformFailure };

export type PlatformFailureCode =
  | 'not-found'          // nothing at the location or name
  | 'permission-denied'  // the OS, the browser, or an allowlist refused (PS6)
  | 'cancelled'          // the user dismissed a dialog or picker
  | 'aborted'            // the caller's AbortSignal fired (PS5)
  | 'unsupported'        // the platform cannot: no wake lock, a server without byte ranges
  | 'changed'            // the file's size changed while it was open (MA4)
  | 'too-large'          // a project file above MAX_PROJECT_FILE_BYTES (PF4)
  | 'no-space'           // disk full or storage quota reached
  | 'io-error';          // anything else

export interface PlatformFailure {
  readonly code: PlatformFailureCode;
  /** For developers and logs, never UI text (as core's ProjectIssue.message). */
  readonly message: string;
}

/** Misuse the types cannot prevent: a programming error, thrown, like core's ProjectModelError. */
export class PlatformUsageError extends RangeError {
  readonly code: 'invalid-range' | 'invalid-name' | 'closed' | 'busy';
  constructor(code: PlatformUsageError['code'], message: string);
}

/** Throws 'invalid-name' unless `name` follows AP1. Every AppStore implementation calls it. */
export function checkStoreName(name: string): void;

/** Throws 'invalid-range' unless 0 <= start <= end <= size, all safe integers (PS2). */
export function checkRange(start: number, end: number, size: number): void;

export interface AbortOptions {
  readonly signal?: AbortSignal;
}

// ----- MediaAccess: range reads of an asset or a stored file. Any thread (MA6). -----
// First used by: media's probe, fingerprint, and photo header reader (3.2), decoders (3.3),
// thumbnails (3.5); audio decoding and prepared PCM (Phase 4, architecture section 10.2).

export interface MediaAccess {
  /** `location` is opaque: an asset's last known location, or one a PickedAsset, an AppStore, or
   *  an ExportedFile gave. Learns the size and reads nothing else (MA1). */
  open(location: string, options?: AbortOptions): Promise<PlatformResult<MediaReader>>;
}

export interface MediaReader {
  /** In bytes, a safe integer. */
  readonly size: number;
  /** Bytes [start, end): exactly end - start of them, in a fresh buffer the caller owns (MA1, MA2).
   *  Several reads may be in flight (MA3). */
  read(start: number, end: number, options?: AbortOptions): Promise<PlatformResult<Uint8Array<ArrayBuffer>>>;
  /** Idempotent. Reads in flight resolve 'aborted'; later reads throw 'closed' (MA5). */
  close(): void;
}

// ----- AppPaths: the app's own data, cache, and recovery storage. Any thread (AP6). -----
// First used by: caches (3.5, architecture section 12), prepared PCM (Phase 4, section 10.2),
// the recovery copy (Phase 5 stage 5.1, section 6).

export type AppArea = 'data' | 'cache' | 'recovery';

export interface AppPaths {
  /** No I/O (AP1). */
  store(area: AppArea): AppStore;
}

export interface AppStore {
  /** Where MediaAccess reads `name` (AP2). Throws 'invalid-name' (AP1). */
  location(name: string): string;
  /** `name` is listed and readable only once the writer's close resolves (AP3). */
  create(name: string): Promise<PlatformResult<StoreWriter>>;
  /** Every closed file of the area, in no particular order (AP4). */
  list(): Promise<PlatformResult<readonly StoredFile[]>>;
  /** A missing name is not a failure (AP5). */
  delete(name: string): Promise<PlatformResult<undefined>>;
}

export interface StoredFile {
  readonly name: string;
  readonly size: number;
  /** Milliseconds since 1970-01-01 UTC. */
  readonly modified: number;
}

// ----- Writers, shared by AppStore and ExportSink -----

export interface ByteWriter<Closed> {
  /** Writes `data` at byte `position`; a later write may overwrite an earlier one (WR1). One write
   *  at a time, else 'busy'; `data` is the caller's again once the promise settles (WR2). */
  write(position: number, data: Uint8Array): Promise<PlatformResult<undefined>>;
  /** Resolves once everything written is durable (WR4). */
  close(): Promise<PlatformResult<Closed>>;
  /** Removes everything written; idempotent (WR5). */
  abort(): Promise<void>;
}

export type StoreWriter = ByteWriter<StoredFile>;

// ----- ExportSink: the streamed export file. UI thread (EX4). -----
// First used by: the export controller (Phase 5 stage 5.3) through Mediabunny's StreamTarget,
// whose chunks are { data, position } to be written in order; the export smoke tests (5.4).

export interface ExportSink {
  /** Chooses the destination (a dialog, MediaStore, or app storage) and opens it (EX1). */
  open(request: ExportRequest): Promise<PlatformResult<ExportWriter>>;
}

export interface ExportRequest {
  /** Untrusted user text, made a valid file name by the implementation (EX2). */
  readonly suggestedName: string;
  readonly mimeType: 'video/mp4' | 'video/webm';
}

export interface ExportedFile {
  /** Readable through MediaAccess on the same platform (EX3). */
  readonly location: string;
  /** What the UI shows: a path, or a name in Movies/. */
  readonly displayName: string;
}

export type ExportWriter = ByteWriter<ExportedFile>;

// ----- KeepAwake. UI thread. -----
// First used by: the export controller (Phase 5 stage 5.3, architecture section 11).

export interface KeepAwake {
  acquire(): Promise<PlatformResult<KeepAwakeHold>>;
}

export interface KeepAwakeHold {
  /** Idempotent. The device may sleep once every hold is released (KA1). */
  release(): void;
}

// ----- ProjectFiles: .mmproj files. UI thread. -----
// First used by: the document controller (Phase 5 stage 5.1): open, save, save as, recent
// projects (specification section 1, architecture sections 6 and 6.1).

export const MAX_PROJECT_FILE_BYTES = 64 * 1024 * 1024;

export interface ProjectFiles {
  /** Desktop: recent projects. Android and browser: every project in app storage. Newest first (PF1). */
  list(): Promise<PlatformResult<readonly ProjectEntry[]>>;
  /** Desktop: an open dialog. Android and browser: 'unsupported'; the UI chooses from list() (PF2). */
  chooseToOpen(): Promise<PlatformResult<ProjectEntry>>;
  /** Desktop: a save dialog. Android and browser: a new unused location, with no UI (PF3). */
  chooseToSave(suggestedName: string): Promise<PlatformResult<ProjectEntry>>;
  /** The whole file as UTF-8 text (PF4). */
  read(location: string): Promise<PlatformResult<ProjectText>>;
  /** Replaces the file's content atomically (PF5). */
  write(location: string, text: string): Promise<PlatformResult<ProjectEntry>>;
}

export interface ProjectEntry {
  readonly location: string;
  /** The file name without its folder, for the UI. */
  readonly name: string;
  /** Milliseconds since 1970-01-01 UTC; 0 for a location not yet written. */
  readonly modified: number;
}

export interface ProjectText {
  readonly entry: ProjectEntry;
  readonly text: string;
}

// ----- AssetPicker. UI thread, from a user gesture (PK4). -----
// First used by: Add media in the Media library (Phase 6 stage 6.3); `name` becomes the asset's
// original file name (architecture section 6.1).

/** 'visual': photos and videos. 'audio': music and narration. */
export type AssetChoice = 'visual' | 'audio';

export interface AssetPicker {
  /** One or more files; choosing none is 'cancelled' (PK1). */
  pick(choice: AssetChoice): Promise<PlatformResult<readonly PickedAsset[]>>;
}

export interface PickedAsset {
  /** Readable through MediaAccess (PK2). */
  readonly location: string;
  readonly name: string;
  readonly size: number;
  /** '' when the platform does not know it. */
  readonly mimeType: string;
}
```

**What approving *B* also approves** (approved with *B*, 2026-12-03). These refine architecture §13.1 and Phase 6 Q6.3 without
contradicting them; the Planner records them there after the code lands (step P):

1. `MediaAccess` is a **reader**, not a URL. §13.1 allows either ("Range-readable URL or reader");
   a reader is the one shape that Mediabunny's `CustomSource` (`getSize`, `read(start, end)`),
   the fingerprint, and the photo header reader can all use, and that works the same in a worker
   on every platform. The Electron and Android implementations read their URLs behind it.
2. `AppPaths` gives **stores of named files**, not path strings. A sandboxed Electron renderer, its
   workers, and the browser cannot open a path, and keeping paths in the main process keeps them
   out of reach of a compromised renderer. Phase 6 Q6.3's "app paths" channel becomes the store
   operations (create, write, close, abort, list, delete); a store's `location` is readable through
   `media://`, so 6.2's allowlist includes the app's own areas.
3. One error convention for all six (*C*, PS1): results for every expected outcome, a thrown
   `PlatformUsageError` for misuse, as `core` does (`ProjectFileResult`, `ProjectModelError`).
   Platform failures are results rather than rejected promises because every caller must handle
   them (a missing file, a dismissed dialog) and a result crosses a worker message as plain data.
4. No `.mmpack`, relink search, capture, conversion, or permission member: those are Phase 8 and 9
   adapters (§13.1's other rows) or members added when their stage needs them.
5. No `core` type, so the `platform → core` rule change Q3.2 allowed is **not** needed.

##### C. Contract rules

The contract suites (*F*) test each rule that has a tag in *B*.

- **PS1** An expected outcome is a `PlatformResult`; no method rejects its promise for I/O, the
  user, or an abort. Misuse throws `PlatformUsageError` synchronously, or rejects with it where
  the method is asynchronous; anything else thrown is a bug in the implementation.
- **PS2** Positions, sizes, starts, and ends are non-negative safe integers; otherwise
  `invalid-range`.
- **PS3** Codes are the contract; messages are for developers, as in `core`, and carry no UI text.
- **PS4** Results, failures, and every value type in *B* are plain data, so they survive
  `structuredClone` and `postMessage`. Adapters, readers, writers, and holds are objects with
  methods: they never cross a message, and each thread creates its own from the app's start-up
  code, as the engine worker's frame source is created in the worker file (architecture §8.2).
- **PS5** A signal already aborted gives `aborted` with no I/O; an abort during an operation gives
  `aborted` promptly and releases what the operation started (an HTTP response body is cancelled).
- **PS6** A location is opaque. It comes from the implementation itself or from a project file,
  which is untrusted (architecture §6.1), so every implementation checks every location before
  any I/O and answers one it does not serve with `permission-denied` (outside what it serves) or
  `not-found`, never by reading it.
- **MA1** `open` resolves the size and reads at most a few bytes. `read(start, end)` resolves
  exactly `end − start` bytes in a fresh `ArrayBuffer`-backed `Uint8Array` that the caller owns
  (so it can go to `crypto.subtle.digest` or WebCodecs as it is); `start = end` resolves an empty
  array with no I/O; anything outside `0 ≤ start ≤ end ≤ size` is `invalid-range`.
- **MA2** No read holds more than its range plus one bounded transfer unit in memory: an HTTP body
  longer than asked is cancelled once the range has arrived, and a `200` answer to a range request
  is cancelled and answered `unsupported`. No asset is loaded whole (architecture §9).
- **MA3** Reads may overlap in time; each result is independent of the others' order.
- **MA4** A read that finds the file's size changed answers `changed`.
- **MA5** `close` is idempotent; reads in flight then resolve `aborted`; a later `read` throws
  `closed`.
- **MA6** `MediaAccess` works in a dedicated worker (Q3.2: `media`'s decoders run in the engine
  worker).
- **AP1** `store` does no I/O. A name is 1 to 8 segments joined by `/`, each matching
  `^[a-z0-9_-][a-z0-9._-]{0,127}$`: no `..`, no leading dot (the implementation's own temporary
  files use one), no upper case (so no two names differ only in case on Windows or macOS), no
  backslash, no empty segment. Anything else throws `invalid-name`. A fingerprint (`fp1-…`) fits.
- **AP2** `location(name)` is readable by the same platform's `MediaAccess` once the file exists.
- **AP3** A file appears under its name, replacing any earlier one, only when its writer's
  `close` resolves. `abort`, a failure, or a crash leaves the earlier file or nothing: never a
  partial file under the name (stage 3.5: "a cancelled job leaves no partial cache entry").
  *(2026-12-04: an `abort` that arrives once `close` has begun moving the file leaves the whole new
  file, as built in `5073a1d`; the wording awaits Q3.15.)*
- **AP4** `list` gives every closed file of the area with its size and modification time, and no
  file still being written.
- **AP5** `delete` of a missing name succeeds.
- **AP6** `AppPaths` works in a dedicated worker (stage 3.5's jobs and Phase 4's audio preparation
  run in workers). The areas are separate; the cache area may disappear at any time (architecture
  §12).
- **WR1** `write(position, data)` writes at `position`, in call order; a later write may overwrite
  an earlier one, and a gap reads back as zero bytes (Mediabunny's `StreamTarget`: "some byte
  regions in the output file may be written to multiple times").
- **WR2** One write at a time: a second call before the first settles throws `busy`. A write
  resolves when the data is accepted, which is the backpressure; the implementation never keeps,
  detaches, or transfers the caller's buffer, and copies it if it needs to.
- **WR3** After a failed write the writer is failed: `write` and `close` give the same failure;
  `abort` still cleans up.
- **WR4** `close` resolves when everything is durable (on disk or in MediaStore).
- **WR5** `abort` removes everything written, may be called at any time before `close` resolves,
  and is idempotent; after `abort` or a successful `close`, `write` and `close` throw `closed`.
  *(2026-12-04: the browser writer lets a `close` that has begun moving the file win over an
  `abort` (stage 3.1 *Result*, `5073a1d`); the wording awaits Q3.15.)*
- **EX1** `open` chooses the destination: on desktop a save dialog suggesting the name, on Android
  `Movies/` in MediaStore, in the browser the app's own storage. A dismissed dialog is
  `cancelled`.
- **EX2** `suggestedName` is user text; the implementation turns it into a valid file name for its
  platform and never uses it as a path.
- **EX3** `close` resolves the file's location, readable through `MediaAccess` on the same
  platform (Phase 5 stage 5.4 probes its output), and a name to show.
- **EX4** `ExportSink` and its writer run on the UI thread: desktop dialogs need it, and the
  binary channel of Android's sink (Phase 7 *Design signal*: `addWebMessageListener`) is a
  page-level object. Phase 5 stage 5.3 bridges muxer chunks to it if it muxes in a worker.
- **KA1** A hold lasts until released; overlapping holds are allowed; `release` is idempotent.
- **KA2** `unsupported` (no wake lock in this browser) or `permission-denied` does not stop an
  export; Phase 5 stage 5.3 decides what the UI says.
- **KA3** The browser releases a screen wake lock when the page is hidden, so the browser
  implementation requests it again when the page becomes visible while a hold is held.
- **PF1** `list`: on desktop the projects last read or written through it, at most 10, newest
  first; on Android and in the browser every project in app storage, newest first.
- **PF2** `chooseToOpen` shows an open dialog on desktop; on Android and in the browser it answers
  `unsupported`, and the UI shows `list()` instead (architecture §13.1: "Project list in app
  storage").
- **PF3** `chooseToSave(suggestedName)` shows a save dialog on desktop (which confirms an
  overwrite); on Android and in the browser it returns, with no UI, a location in app storage not
  used by another project, its name made from `suggestedName`. It creates no file.
- **PF4** `read` gives the whole file decoded as UTF-8; a file above `MAX_PROJECT_FILE_BYTES` is
  `too-large` without being read whole; bytes that are not UTF-8 are `io-error`, so no replacement
  character silently changes the project.
- **PF5** `write` replaces the file atomically (a temporary file, then a rename): after a crash the
  file holds the old or the new text, never a mix. Recovery copies are not project files: they go
  to the `recovery` area of `AppPaths`.
- **PK1** `pick('visual')` offers photos and videos, `pick('audio')` audio files; several may be
  chosen; choosing none is `cancelled`.
- **PK2** The locations are readable through `MediaAccess`. On Android and in the browser the files
  are first copied into app storage, so the originals may move (specification §2, ADR-0005); on
  desktop the location is the file's path, which Phase 6 stage 6.2 adds to the `media://`
  allowlist.
- **PK3** `name` is the original file name; `mimeType` is `''` when unknown.
- **PK4** The UI thread, from a user gesture (browsers require one for a picker).

##### D. Where each interface comes from and who uses it

| Interface | Architecture §13.1 row | Specification | Architecture | First used by |
|---|---|---|---|---|
| `ProjectFiles` | `ProjectFiles` (open, save, save as, recent projects) | §1 Open Project, Save, Save As | §6 Save, Save As; §6.1 project file | Phase 5 stage 5.1; Phase 6 stage 6.2; Phase 9 |
| `AssetPicker` | `AssetPicker` (photos, videos, audio) | §2 import; Android copies into app storage | §6.1 asset reference; ADR-0005 | Phase 6 stages 6.2 and 6.3; Phase 9 |
| `MediaAccess` | `MediaAccess` (range-readable URL or reader) | §2 (assets used by the project) | §9 I/O; §6.1 locations untrusted; §13.2 `media://`; §10.2 cached PCM read by range | Stages 3.2, 3.3, 3.5; Phase 4 |
| `ExportSink` | `ExportSink` (streamed write) | §1 Export Movie | §11 streaming output, cancel deletes the partial file | Phase 5 stages 5.3 and 5.4; Phase 6 stage 6.2; Phase 9 stage 9.3 |
| `KeepAwake` | `KeepAwake` (prevent sleep during export) | — | §11 keep awake | Phase 5 stage 5.3 |
| `AppPaths` | `AppPaths` (data, cache, recovery locations) | §2 Android storage use (Phase 9) | §6 autosave recovery copy; §10.2 prepared PCM; §12 caches | Stage 3.5; Phase 4; Phase 5 stage 5.1 |

`ImageConverter`, `MediaTranscoder`, `Capture`, and `Permissions` are not in the skeleton
(architecture §16); their phases plan them.

##### E. Threads, cloning, and DOM types

- **Which thread.** `MediaAccess` and `AppPaths` run on any thread and must work in a dedicated
  worker (MA6, AP6). `ExportSink`, `KeepAwake`, `ProjectFiles`, and `AssetPicker` run on the UI
  thread: they show dialogs, need a user gesture, or (wake lock) exist only on a page.
- **Cloning.** Values are plain data (PS4); implementations are created per thread. The app's
  worker file creates the worker's `MediaAccess` and `AppPaths`, as it creates the frame source
  today.
- **DOM types.** `platform` compiles with the base library list, ES2023, `DOM`, and
  `DOM.Iterable` (`tsconfig.base.json`; only `core` removes the DOM), and architecture §4 sets no
  library rule for it, so the root *could* name `Blob` or `ReadableStream`. The draft does not:
  the root names only `Uint8Array` (ES) and `AbortSignal`, which every target thread and Node
  have, so an Electron or Android implementation and a Node fake need no browser object. Keeping
  it so is a review convention (no lint rule checks it). The browser entry point uses DOM types
  freely inside. `showOpenFilePicker` is not in TypeScript's DOM library; the browser
  `AssetPicker` declares the small structural type it reads from `globalThis` rather than adding
  `@types/wicg-file-system-access` (no new dependency).

##### F. What stage 3.1 builds besides the interfaces

- **The browser implementation** (`packages/platform/src/browser/`), one factory per interface,
  each taking optional injections for tests (`fetch`, the origin, the OPFS root, the picker, the
  wake lock):
  - *Locations.* `opfs:<folder>/<name>` for a file in the origin private file system, where
    `<folder>` is `data`, `cache`, `recovery`, `exports`, `projects`, or `media` and `<name>`
    passes `checkStoreName`; or a path beginning with `/`, read by HTTP from the page's or worker's
    own origin. Anything else is `permission-denied` (PS6), including another origin, `..` in any
    form, and an `opfs:` location under a temporary folder.
  - `MediaAccess`: HTTP range requests (the size from the first answer's `Content-Range`) and OPFS
    reads (`getFile()` then `slice(start, end).arrayBuffer()`). The playground's checks read files
    that `vite preview` serves over HTTP range requests; its static server answers `206` with
    `Content-Range` (checked in Vite 8.3.8's bundled server, 2026-12-03).
  - `AppPaths`: one OPFS folder per area; a writer writes into a temporary file under a hidden
    folder and moves it under its name on `close` (AP3).
  - `ExportSink`: writes into OPFS `exports/` (a save-picker destination is left out: see *K*).
  - `ProjectFiles`: OPFS `projects/`, like Android's project list in app storage.
  - `AssetPicker`: `showOpenFilePicker`, then each chosen file streamed into OPFS `media/` under a
    generated name.
  - `KeepAwake`: the Screen Wake Lock API (`navigator.wakeLock`).
- **Fakes and contract suites** (`packages/platform/src/testing/`, entry point
  `@moviemaker/platform/testing`, Q3.10): an in-memory fake per interface, scriptable where the
  user acts (a picker's answers, a dialog's answer) and inspectable (the holds of `KeepAwake`, an
  export's bytes); and one contract suite per interface as plain data, a list of named cases each
  with an asynchronous `run()` that throws on failure, given a subject (the adapter and a way to
  seed a file). Being framework-free, the same suites run under Vitest and in the browser page.
  `media`'s tests (stage 3.2 on) and `app-state`'s (Phase 5) use the fakes.
- **The playground** creates the browser implementation at startup (`src/platform.ts`), exposes a
  check hook, `globalThis.moviemakerPlayground.platformCheck()`, which runs the contract suites
  against the real browser implementation (`MediaAccess` and `AppPaths` in a dedicated worker,
  the rest on the page) and resolves to a list of `{ name, ok, message }`, and a Playwright
  project `platform` with its own spec folder runs it (Q3.11). The engine worker does not use
  `MediaAccess` yet (stage 3.3).

##### G. Entry points and lint: exact edits (session C2)

- `packages/platform/package.json` `exports`: add `"./testing": "./src/testing/index.ts"`.
- `eslint.config.js`:
  - `entryPoints.platform`: add `'@moviemaker/platform/testing'`.
  - `entryIsolation`: add a second `platform` row, from `{ folder: 'src', except: 'src/testing' }`
    to `{ folder: 'src/testing', names: ['@moviemaker/platform/testing'] }`, reason "the platform
    root and browser implementation must not reach the test fakes (Phase 3 Q3.10)". The existing
    row already keeps `src/testing/` out of `src/browser/`. *(Corrected 2026-12-03:* this row's
    `from` covers every file under `src/` outside `src/testing/`, the tests under `src/browser/`
    included, so *H*'s `src/browser/*.test.ts` cannot import the suites; G and H contradicted each
    other, and the code follows G (stage 3.1 *Result*, Q3.12).)
  - A new exported table, `packageTestEntryPoints`, giving `engine`, `audio`, `media`, and
    `app-state` (the packages whose allowlist has `@moviemaker/platform`) the specifier
    `'@moviemaker/platform/testing'`, added to the allowlist of their **test** file groups only
    (the two blocks that pass `packageTestImports`).
  - `apps.playground`: the `golden` key becomes `specs: { golden: [...as today], platform:
    ['@playwright/test'] }`, one lint group per folder `tests/<key>/**`, and the block that builds
    the golden group iterates `specs`. Stage 3.3 adds `media` there (Q3.8).
- `tools/lint/workspace-configuration.test.ts`: its table types read `packageTestEntryPoints` and
  `specs`; it fails when a `packageTestEntryPoints` specifier is not in `entryPoints` or names a
  package the row's package does not declare, and counts each `specs` group's third-party names
  where it counts `golden`'s today; its fixture tables follow.
- `tools/lint/package-boundary.test.ts`: rejected, `@moviemaker/platform/testing` imported from
  source (`src/x.ts`) of `engine`, `audio`, `media`, and `app-state`, from tests of `core`, `fonts`,
  and `ui-kit`, and from `platform`'s root and `src/browser/` by name and by relative path;
  accepted, from tests (`src/x.test.ts`, `tests/x.ts`) of the four packages, and the root imported
  from `src/testing/`; in the playground, `tests/platform/x.spec.ts` may import `@playwright/test`
  and not `node:fs`, `vitest`, `react`, or a path under `src/`. Its hand-written entry-point
  tables gain `platform/testing`.
- `apps/playground/package.json`: dependency `"@moviemaker/platform": "workspace:*"`;
  `apps/playground/tsconfig.json`: a reference to `../../packages/platform`; `pnpm install
  --offline` updates `pnpm-lock.yaml` (a workspace link, no download).
- Not edited: `vitest.config.ts` (already has `platform`), the root `tsconfig.json`, and the
  existing browser `entryIsolation` row.

##### H. Tests

- **Node (Vitest project `platform`):**
  - `src/checks.test.ts`: `checkStoreName` accepts fingerprints, nested names, and 8 segments, and
    rejects `..`, `.`, a leading dot, upper case, a backslash, `%2e%2e`, an empty segment, NUL,
    9 segments, and a 129-character segment; `checkRange` accepts `start = end = size` and
    rejects negatives, fractions, `NaN`, `end > size`, and `start > end`.
  - `src/testing/contracts.test.ts`: every suite against its fake; and **the suites prove they
    can fail**: each runs against deliberately broken fakes (a read one byte short, end treated as
    inclusive, a name listed before `close`, `abort` that leaves the file, a shared buffer
    returned, a second write accepted, an aborted signal ignored, a location outside the store
    read) and must reject each with at least one case.
  - `src/browser/*.test.ts`: the same suites against the browser implementation over fakes of the
    browser APIs *(corrected 2026-12-03: G's second row forbids these files to import
    `src/testing/`, so they are hand-written tests of the same rules, and the suites run against
    the browser implementation in Chromium only; the fake OPFS is one module,
    `src/browser/fake-opfs.ts`, shared by the test files; stage 3.1 Result, Q3.12)*, kept local to
    each test file as the engine's tests keep `makeFakeGl`: a fake
    OPFS directory and a fake `fetch` server, which also plays the HTTP cases a real server can
    produce: a `200` answer, a body longer than the range (Vite's server sends the whole file for
    `bytes=0-0`, because it reads an end of `0` as missing), `Content-Encoding`, `416` for an
    empty file, a total that changes, another origin, and an abort mid-body, each counting the
    bytes taken from the body (MA2).
- **Browser (Playwright project `platform`, bundled Chromium):** `tests/platform/platform.spec.ts`
  calls the check hook through `page.evaluate` and expects every case to pass and the expected
  number of cases to have run; the HTTP cases read files of the built playground (`index.html` and
  a script under `assets/`), comparing with a whole-file `fetch` made by the check, not by the
  implementation. The spec imports `@playwright/test` only.

##### I. Sessions

Each Coder session ends with its own checks, scoped to what it touched, and a local commit
(`Phase 3 stage 3.1 Cn: …`); none pushes. Every session runs `pnpm typecheck`, `pnpm lint`, and
`pnpm format:check` (run `pnpm format` first: files created on Windows get CRLF).

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 | The root: types of *B*, `PlatformUsageError`, `checkStoreName`, `checkRange` | `packages/platform/src/{index,result,checks,media-access,app-paths,writer,export-sink,keep-awake,project-files,asset-picker}.ts`, `src/checks.test.ts`, `src/index.test.ts` | `pnpm exec vitest run --project platform` | Q3.2 (approved) |
| C2 | Registration and lint (*G*), `src/testing/index.ts` as an empty entry point | `packages/platform/package.json`, `packages/platform/src/testing/index.ts`, `eslint.config.js`, `tools/lint/workspace-configuration.test.ts`, `tools/lint/package-boundary.test.ts`, `apps/playground/package.json`, `apps/playground/tsconfig.json`, `pnpm-lock.yaml` | `pnpm exec vitest run --project lint-rules` | C1, Q3.10 and Q3.11 (approved) |
| C3 | Fakes and contract suites | `packages/platform/src/testing/*.ts`, `src/testing/contracts.test.ts` | `--project platform` | C2 |
| C4 | Browser OPFS base: locations, `AppPaths`, and `MediaAccess`'s OPFS reads | `packages/platform/src/browser/{index,locations,opfs,app-paths,media-access}.ts`, `src/browser/{opfs,locations}.test.ts` | `--project platform` | C3 |
| C5 | Browser `MediaAccess` over HTTP | `src/browser/{media-access,http}.ts`, `src/browser/http.test.ts`, `src/browser/index.ts` | `--project platform` | C4 |
| C6 | Browser `ExportSink` and `ProjectFiles` | `src/browser/{export-sink,project-files}.ts` and their tests, `src/browser/index.ts` | `--project platform` | C4 |
| C7 | Browser `AssetPicker` and `KeepAwake` | `src/browser/{asset-picker,keep-awake}.ts` and their tests, `src/browser/index.ts` | `--project platform` | C4 |
| C8 | Playground wiring, check hook, Playwright project and spec; **the full gate** | `apps/playground/src/{platform,platform-check,platform-check.worker}.ts`, `apps/playground/src/main.tsx`, `apps/playground/playwright.config.ts` (projects `chromium` with `testDir: './tests/golden'` and `platform` with `testDir: './tests/platform'`), `apps/playground/tests/platform/platform.spec.ts` | All six gate commands (AGENTS.md *Definition of done*), reported with what they printed | C5, C6, C7 |
| R | Reviewer: fresh clone of C8's commit | — | `pnpm install` and the six gate commands; the lint attacks of *G* by hand; at least 12 mutations of `src/browser/` and `src/testing/` (the broken fakes' flaws, applied to the real code), each killed; `curl` with `Range` against `vite preview` | C8 |
| P | Planner: exit criteria checked on disk; documents | `docs/moviemaker-architecture.md` §4 and §13.1, `.github/instructions/tests.instructions.md` (*Platform tests*), `AGENTS.md`, this document, the roadmap; carried notes to Phases 5, 6, and 9 | — | R |

C5, C6, and C7 touch different files except `src/browser/index.ts`, so they run one after another.
The C8 session owns the definition-of-done gate; the Reviewer's run is the independent check, as in
Phase 2.

##### J. Shared files (hotspots)

- `eslint.config.js`, `tools/lint/*.test.ts`, `packages/platform/package.json`,
  `apps/playground/package.json`, and `pnpm-lock.yaml`: C2 only.
- `packages/platform/src/index.ts`: C1 only. `src/testing/index.ts`: C2 creates it, C3 fills it.
  `src/browser/index.ts`: C4 to C7, in order.
- `apps/playground/playwright.config.ts` and `src/main.tsx`: C8 only. Stage 3.3 will edit the
  Playwright configuration and the `specs` table again for its `media` project (Q3.8).
- The architecture, the test instructions, and `AGENTS.md`: P only.

##### K. Not in stage 3.1

Mediabunny's install, probing, and fingerprinting (3.2); the fixture generator and fixture media
(3.2, Q3.4); decoding and the engine worker's `MediaAccess` (3.3); the Chrome channel project
(3.3, Q3.8); the capability profile (3.4); jobs, caches, and eviction over `AppPaths` (3.5); the
Electron implementations (Phase 6 stage 6.2) and the Android ones (Phase 9); `ImageConverter`,
`MediaTranscoder`, `Capture`, and `Permissions`; `.mmpack` and relink (Phase 8); a save-picker
export destination in the browser (the playground can offer a download in Phase 5 stage 5.4);
progress while Android copies a large import (Phase 9).

##### L. Exit criteria added by the plan

- The root's public shape is *B* as the user approved it, it imports nothing, and it names no
  browser-only type. *(2026-12-03: it also exports `PlatformUsageErrorCode`, not in *B*; Q3.13.)*
- The contract suites pass against every fake and against the browser implementation, in Node and
  in Chromium, and each suite rejects every broken fake of *H*. *(2026-12-03: met in Chromium
  only, since G's lint row keeps the suites out of `src/browser/`; restating it is Q3.12.)*
- In Chromium, `MediaAccess` and `AppPaths` pass their suites inside a dedicated worker, reading
  over HTTP range requests from `vite preview` and from OPFS.
- An HTTP answer longer than the range, or a `200`, never brings more than one transfer unit
  beyond the range into memory (MA2), shown by the byte counts of the Node tests.
- `ExportSink`'s writer takes positioned writes in order, and `abort` leaves no file; `close`
  gives a location `MediaAccess` reads back byte for byte.
- Lint rejects `@moviemaker/platform/testing` in package source and lets package tests use it;
  the `lint-rules` suite has the cases of *G*.
- The playground creates the browser implementation at startup.

##### M. Edge cases

- Vite's static server reads an end of `0` as missing, so `bytes=0-0` (and a read of `[0, 1)`)
  answers the whole file: the reader stops at its range and cancels the body (MA2), and the size
  probe asks for `bytes=0-1`.
- An empty file answers `416` with `Content-Range: bytes */0`: size 0, not a failure.
- A compressed answer (`Content-Encoding` other than `identity`) cannot be read by byte range:
  `unsupported`.
- Range reads of a file that changes on the server (a different total) are `changed` (MA4).
- OPFS quota exhaustion is `no-space`; a `NotFoundError` is `not-found`; any other `DOMException`
  is `io-error` with its name in the message.
- A writer's temporary file left by a crash is never listed (AP4); sweeping old ones is stage
  3.5's, together with eviction.
- Two `chooseToSave` calls with the same name before either is written may get the same location
  (PF3 creates no file); the document controller saves once at a time.
- The wake lock is refused when the page is hidden; `acquire` then answers `permission-denied`
  and KA3 requests it again on visibility.
- Apps may import every entry point (architecture §4), so lint cannot stop a shipped app's source
  from importing `@moviemaker/platform/testing`; the desktop and Android apps' reviews check it.

#### Result (2026-12-03, remediation 2026-12-04; implemented, awaiting Q3.12, Q3.13, and Q3.15)

**What landed** in `34a16b3` (C1), `2c2a343` (C2), `2a42c1f` (C3), `db45f07` (C4), `ac55364`
(C5), `31fc06a` (C6), `128a518` (C7), and `268fd1a` (C8, the commit the gate and the review ran
on); the plan's documents are `e266557` and `4dc67a1`. None is pushed. Differences from the plan
and details it left open:

- **C1, the root.** The six interfaces, the result model, `PlatformUsageError`, `checkStoreName`,
  `checkRange`, and `MAX_PROJECT_FILE_BYTES` as in *B*, in the files *I* lists; the root imports
  only its own modules and names no `Blob`, `File`, `ReadableStream`, `FileSystem*`, `Request`, or
  `Response` type (searched at `268fd1a`). **Added by the Coder:** an exported type
  `PlatformUsageErrorCode`, the union *B* writes inline as `PlatformUsageError['code']`, used by
  the class, by the testing entry point's `throwsUsageError`, by the browser tests, and by the
  playground's `expectUsageError`; `index.test.ts` pins that the two are equal. *B* is frozen, so
  this is Q3.13.
- **C2, lint.** As *G*, with one change of shape: `moviemaker/entry-isolation` now takes several
  rows per package, each with its own `from`, and the rows of one package share one ESLint block
  (ESLint keeps only the last options of a rule for a file, so a file under two rows needs both
  in one block). `packageTestEntryPoints` gives `engine`, `audio`, `media`, and `app-state`
  `@moviemaker/platform/testing` in their test groups only; the playground's `specs` map has
  `golden` and `platform`, one group per `tests/<key>/` folder. `workspace-configuration.test.ts`
  fails when a `packageTestEntryPoints` row names a package missing from `allowedImports`, a
  specifier that is no entry point, or a package the row's allowlist does not name, and counts
  every `specs` group's third-party names. `package-boundary.test.ts` has *G*'s cases except one:
  a `tests/platform/` spec importing a path under the playground's `src/` (G8 below).
- **C3, fakes and suites.** A suite is plain data, `{ name, cases: { name, run(subject) }[] }`, run
  by `runContractSuite(suite, createSubject)`, which gives every case a fresh subject and
  resolves one `{ name, ok, message }` per case (at `268fd1a`); six suites, one per interface, the
  writer rules (WR) shared by `AppPaths` and `ExportSink`. The fakes share one in-memory file store
  (`createMemoryFiles`), so a location from one fake is readable through the fake `MediaAccess`;
  `createFakePlatform` builds all six. `src/testing/contracts.test.ts` runs each suite against its
  fake and against the broken fakes of *H*, each rejected by at least one case.
- **G and H contradicted each other.** *G*'s second `entryIsolation` row keeps every file under
  `src/` outside `src/testing/`, tests included, from importing `src/testing/`, so *H*'s
  `src/browser/*.test.ts` could not run the suites. The Node tests of the browser implementation
  are hand-written tests of the same rules: over a fake OPFS, `src/browser/fake-opfs.ts`, a
  non-test module shared by five test files (*H* said each test file keeps its fakes), and a fake
  `fetch` server local to `http.test.ts`, which counts the bytes taken from each body (MA2). The
  suites run against the real browser implementation only in Chromium (Q3.12).
- **C4 to C7, the browser implementation** (`packages/platform/src/browser/`), each factory taking
  optional injections:
  - *Locations* as *F*: `opfs:<folder>/<name>` for the six folders, or a same-origin path; a path
    with a control character, a backslash, `?`, `#`, an empty segment, or a segment that decodes to
    `.`, `..`, or a separator is refused before any I/O.
  - *Writers* (`opfs-writer.ts`, shared by `AppPaths`, `ExportSink`, `ProjectFiles`, and
    `AssetPicker`) stage into a file named by `crypto.randomUUID()` in one hidden `.tmp/` folder
    at the OPFS root, write at positions through `createWritable()`, and on `close` move the file
    under its name with `FileSystemHandle.move()`, which Chromium has and TypeScript's DOM library
    does not declare.
  - *HTTP* (`http.ts`): every request carries `Range` and `redirect: 'error'`; the size comes from
    a probe of `bytes=0-1`; an answer's `Content-Range` is checked against the range asked for and
    the known total; a body longer than the range is cancelled once the range has arrived; a
    caller's signal is combined with the reader's own through `AbortSignal.any`.
  - `ExportSink` writes `exports/<name>.mp4` or `.webm`, the name made from `suggestedName` and
    unused among the files listed at `open`. `ProjectFiles` keeps `projects/*.mmproj`, refuses a
    file above the limit before reading it, and decodes with a fatal UTF-8 decoder.
  - `AssetPicker` uses `showOpenFilePicker` where the browser has it and **otherwise an
    `<input type="file">`** (not in *F*); it copies each file into `opfs:media/<uuid>.<ext>`
    (*F*: `<uuid>`; the lower-cased extension is kept so the format can be told from the name) in
    4 MiB chunks, all or nothing.
  - `KeepAwake` holds one screen wake lock while any hold is held and requests it again on
    `visibilitychange` (KA3).
- **C8, the playground.** `src/platform.ts` (`createBrowserPlatform`); `src/platform-check.ts`,
  whose `installPlatformHook()`, called by `main.tsx`, creates the platform at startup and exposes
  `moviemakerPlayground.platform` and `.platformCheck()`; `src/platform-check.worker.ts`; and
  `src/platform-check-shared.ts` (698 lines), the checks the page and the worker share, with two
  suites of the playground's own, *MediaAccess over HTTP* and *Browser storage*, beside the
  page-only *ExportSink in the browser* and *KeepAwake in the browser*. `engine-view.tsx` now
  merges its `capture` hook into the global object instead of replacing it. **Not in *H*:** the
  HTTP cases read `range-fixture.bin`, a 256 KiB generated file that a plugin in `vite.config.ts`
  emits into every build, rather than `index.html` and a script under `assets/`. The Playwright
  configuration has the projects `chromium` (`tests/golden/`) and `platform` (`tests/platform/`),
  both on the bundled Chromium; the Chrome channel comes with stage 3.3 (Q3.8).
- **The platform spec** (`tests/platform/platform.spec.ts`) runs the hook once in `beforeAll` and
  has 17 tests: one per suite and place, asserting that suite's exact case count (page and worker:
  *MediaAccess* 16 and 16, *MediaAccess over HTTP* 11 and 11, *AppPaths* 21 and 21, *Browser
  storage* 8 and 8; page only: *ExportSink* 16, *ExportSink in the browser* 1, *ProjectFiles* 13,
  *AssetPicker* 5, *KeepAwake* 4, *KeepAwake in the browser* 1), so 14; one that every one of the
  153 results passed (96 on the page, 56 in the worker, and an environment line); one that
  `vite preview` answers `bytes=0-1` with `206` and `Content-Range: bytes 0-1/262144`; and one that
  the startup platform opens `range-fixture.bin`. The counts are `268fd1a`'s; `5073a1d`'s are
  under *Remediation, round 2*.

**Gate.** The Coder ran it on `268fd1a`: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and
`pnpm build` exit 0; `pnpm test` 66 files, 5 988 tests; `pnpm test:golden` 107 passed headless on
SwiftShader (90 golden-frame and 17 platform tests). A headed run on the Intel GPU with the
default number of workers hit Playwright's 30 s page-load timeout under GPU contention; with
`--workers=2` 107 passed. The Reviewer re-ran the whole gate in a **fresh clone of `268fd1a`**:
every command exit 0, the same counts, the clone clean afterwards. The Planner ran no command but
the searches named here.

**Review.** No hard Standards violation. Mutations: 4 by the Coder and 10 by the Reviewer, all
killed; one of them crashed the platform spec's `beforeAll` rather than failing a named case.
*R* asked the Reviewer for at least 12; the two together made 14. The by-hand lint attacks of *G*
and the `curl` check of *R* are not in the review's report. Findings:

1. **Hard (Spec): criterion L** holds in Chromium only (above); Q3.12.
2. `PlatformUsageErrorCode` beyond *B*; Q3.13.
3. WR5: an `abort` arriving while `close` was moving the file could leave it under its name.
   Fixed in the remediation, in `opfs-writer.ts`.
4. Cases that cannot check their rule on a subject (an optional hook the subject lacks, the
   keep-awake cases' early returns) passed vacuously. Fixed in the remediation: such a case is
   reported as skipped, distinct from passed, and the platform spec asserts the exact set of
   skipped cases.
5. WR3, WR5, MA2, and KA3 had no shared case. Added in the remediation.

**Remediation, round 1** (`ac23b5e`, 2026-12-04): the three fixes above and a rollback of the
asset picker's copies.

- `opfs-writer.ts` handles an `abort` that arrives while `close` runs (finding 3).
- `runContractSuite` resolves each case as `passed`, `failed`, or `skipped`, with a message, and
  the suite's counts of each; a case that cannot check its rule calls `skip(reason)` (finding 4).
- Shared cases for WR3, WR5, MA2, and KA3, with the hooks they need in the fakes (finding 5).
- `AssetPicker` deletes the copies it made when a later copy fails, so a pick stays all or
  nothing.

**The Reviewer's fresh-clone check of `ac23b5e`** found three more:

1. **Hard, data loss:** an `abort` that won while `moveFile` ran deleted the **earlier** file under
   the name.
2. A missing keep-awake hook still passed in headless Chromium: the cases asked `needsWakeLock`
   before checking their hooks, so they skipped for the refused wake lock, and the platform spec
   compared the skipped cases by name only.
3. The playground's `probeWakeLock`, which decides which keep-awake cases may skip, asked the code
   under test.

**Remediation, round 2** (`5073a1d`, 2026-12-04):

- **The writer's rule as built** (`opfs-writer.ts`): an `abort` that arrives before `moveFile`
  starts wins: the staged file is discarded, `close` resolves `aborted`, and the earlier file under
  the name is untouched. Once the move has started, the close wins: `close` resolves ok with the
  whole new file under the name, and `abort` waits for it and resolves after it. Either way the
  name holds the earlier file or the whole new one, never a partial file or none. WR5, AP3, the
  `abort` doc comment in `packages/platform/src/writer.ts`, and architecture §13.1 still say that
  `abort` removes everything written: Q3.15. `opfs.test.ts` pins both sides of the move with the
  fake OPFS's `onMove` hook; a new `AppPaths` case, *an abort at any point of a close leaves the
  earlier file or the whole replacement, never a missing or partial file*, aborts after 0 to 16
  microtask turns and 0 to 8 ms and accepts either outcome.
- **Keep-awake cases check their hooks first.** A skip reason starts with `missing hook: ` or
  `no wake lock: `; the platform spec compares the exact (name, reason) pairs of the skipped cases
  and expects no `missing hook: ` skip, so a subject that loses a hook fails in every environment.
- **`probeWakeLock` requests `navigator.wakeLock` itself** and reports `granted`,
  `permission-denied`, or `unsupported` in the environment line; headless Chromium answers
  `permission-denied`, a headed run on the Intel GPU `granted`.
- **The platform spec now has 18 tests:** 14 per suite and place, each asserting its exact case
  count and its exact skipped pairs (page and worker: *MediaAccess* 17 and 17, *MediaAccess over
  HTTP* 11 and 11, *AppPaths* 27 and 27, *Browser storage* 8 and 8; page only: *ExportSink* 20,
  *ExportSink in the browser* 1, *ProjectFiles* 13, *AssetPicker* 5, *KeepAwake* 5, *KeepAwake in
  the browser* 1); one that the wake lock outcome is a known one, `permission-denied` when
  headless; one that all 172 results (108 on the page, 63 in the worker, and the environment line)
  passed except the expected skips; the `206` answer; and the startup platform opening
  `range-fixture.bin`. Expected skips: *ExportSink*'s dismissed-dialog case on every run, and,
  where the outcome is not `granted`, the four *KeepAwake* cases that need a lock (KA1's three and
  KA3's).

**Gate at `5073a1d`.** The Coder: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and
`pnpm build` exit 0; `pnpm test` 66 files, 6 027 tests; `pnpm test:golden` 108 passed headless on
SwiftShader (90 golden-frame and 18 platform tests; wake lock `permission-denied`, so the four
keep-awake cases that need a lock skipped as expected); headed with `--workers=2` on the Intel GPU
108 passed (wake lock `granted`, no Playwright test skipped, the four cases run); every mutation
killed. The Reviewer re-ran the whole gate in a **fresh clone of `5073a1d`**: every command exit 0,
6 027 tests and 108 browser tests; fixes 1 to 3 of round 2 hold. **One hard finding remains**,
documentation against the frozen signatures: WR5, AP3, the `abort` doc comment in `writer.ts`, and
architecture §13.1 say an `abort` removes everything written, but an `abort` that arrives during
the move leaves the new file under the name (Q3.15). The Planner ran no command; it read
`opfs-writer.ts`, `keep-awake-contract.ts`, `contract.ts`, `app-paths-contract.ts`,
`platform-check.ts`, and `platform.spec.ts` at `5073a1d` for the rule, the prefixes, the counts,
and the expected skips above.

**Exit criteria, checked on disk at `268fd1a`** (at `5073a1d` only what is read above).
Approval before implementation: held (Q3.2,
2026-12-03, before `34a16b3`). `MediaAccess` reads byte ranges and never a whole asset (OPFS
`slice`, HTTP `Range` with the excess body cancelled): held. `ExportSink` takes chunks and its
`abort` deletes the partial file: held, by the shared *ExportSink* suite in Chromium. Of *L*: the
root's shape is *B* plus one type (Q3.13); the suites pass against every fake and reject the
broken fakes in Node, and pass against the browser implementation in Chromium only (Q3.12); in
Chromium `MediaAccess` and `AppPaths` pass in a dedicated worker over HTTP and OPFS: held; MA2's
byte counts in `http.test.ts` (at most one chunk beyond the range, none for a refused location):
held; `ExportSink`'s positioned writes, `abort`, and read-back: held; the lint cases: held; the
playground creates the implementation at startup: held. The remediation's gate is reported (the
Coder's and the Reviewer's, at `5073a1d`). **So stage 3.1 is not Complete:** it closes when the
user answers Q3.12, Q3.13, and Q3.15, and what Q3.15's answer asks for has landed (the amended
wording, or the other behaviour with a reported gate); the Planner then checks the criteria on disk
again.

**Known gaps** (Q3.14 proposes where each closes; nothing blocks stage 3.2):

- **G1** A crash during a write leaves its staged file in `.tmp/`; it is never listed (AP4) but
  uses quota. *M* gave the sweep to stage 3.5. *Proposed:* stage 3.5 sweeps the whole `.tmp/`
  folder, which every browser writer shares, and Phase 5 stage 5.1's start-up runs it; its plan
  handles a second tab writing at that moment.
- **G2** Two exports open at once with the same suggested name get the same name (chosen from a
  listing at `open`), and the later `close` replaces the earlier file. *Proposed:* a known limit;
  Phase 5 stage 5.3's export controller runs one export at a time, as *M* says of `chooseToSave`.
- **G3** A crafted project file can make the browser `MediaAccess` fetch any same-origin path
  (PS6 serves them), with the origin's cookies. Low risk while the playground's origin serves only
  its static build. *Proposed:* a known limit, revisited by whoever publishes the playground
  (architecture §13.1) or puts an API on its origin; Electron and Android use allowlists of their
  own (Phase 6 stage 6.2, Phase 9 stage 9.2).
- **G4** Test helpers are written three times: in `src/testing/contract.ts`,
  `src/browser/fake-opfs.ts`, and the playground's `platform-check-shared.ts`. *Proposed:* stage
  3.5's plan, the next to touch the browser storage, exports the helpers from
  `@moviemaker/platform/testing` for the playground and, after Q3.12, reduces the copies.
- **G5** `fake-opfs.ts` is a shared non-test module in `src/browser/`, compiled with the package
  source though not exported, where *H* and the test instructions keep fakes local to a test file.
  *Proposed:* accept it as the recorded exception (test instructions, *Platform tests*).
- **G6** `platform-check-shared.ts` is 698 lines. *Proposed:* split when stage 3.3 adds the media
  checks to the playground.
- **G7** `range-fixture.bin` is emitted into every playground build, so it ships. *Proposed:* keep
  it; stage 3.2's fixture media (Q3.4) may replace it, and it leaves the build before the
  playground is published.
- **G8** A `tests/platform/` spec can import the playground's `src/` by relative path: an app's
  path rule stops at the app root, so *G*'s "not a path under `src/`" has no lint case and cannot
  have one without a new rule option; the same holds for `tests/golden/`. *Proposed:* a known
  limit kept by review.
- **G9** The playground's source imports `@moviemaker/platform/testing` for its check hook, which
  lint accepts because apps may import every entry point (architecture §4); the fakes ship in its
  build. *Proposed:* a known limit for the playground; the desktop and Android apps' reviews check
  their source (*M*).
- **G10** *(2026-12-04, a judgement call, no gap.)* `opfs-writer.ts` sets `moveStarted` just
  before it calls `moveFile`, and reads it only once the close's work has finished, so the flag
  records that the move was reached. Setting it after the move instead is an equivalent mutant
  unless the move fails, and either way the staged file is discarded. *Proposed:* nothing to close;
  recorded so that the surviving mutant is not reported again.
- **G11** *(2026-12-04.)* The new `AppPaths` case *an abort at any point of a close* does not
  check that the staged file is removed, and the memory fake has no move step, so the race against
  the move is pinned only by the fake-OPFS `onMove` tests in `opfs.test.ts`. *Proposed:* a known
  limit; stage 3.5's plan, which sweeps `.tmp/` (G1), adds a check that no staged file remains
  after an aborted close.
- **G12** *(2026-12-04.)* Headless Chromium refuses the wake lock (`permission-denied`), so the
  four keep-awake cases that need a lock (KA1's three and KA3's) skip there and run for real only
  in a headed run. CI runs headless, so `KeepAwake` against a granted lock is checked only by the
  fake in Node and by headed runs. *Proposed:* a known limit; a change to the browser `KeepAwake`
  reports a headed run (`--workers=2`) with its gate, and Phase 5 stage 5.3, its first caller,
  checks it on the platforms it ships.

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
  version 1 cannot store (Q3.9).) *(Resolved 2026-12-03:* photos are probed by an in-house JPEG
  and PNG header reader in `media` (Q3.7); a mirrored video imports with its rotation, the flip
  dropped and reported by a probe diagnostic (Q3.9); fixtures come from Q3.4's generator.)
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
| Q3.2 | Approve the adapter interface signatures? | **Resolved 2026-12-03, as recommended:** the signatures of stage 3.1 *Plan*, *B*, approved as written, with the five points of *What approving B also approves* (`MediaAccess` is a reader; `AppPaths` gives stores of named files; one error convention; no members for later phases; no `platform → core` rule change). They are frozen for stage 3.1: a later change to them is a new question. The recommendation as it stood: review them as a short, separate change before 3.1 is implemented. [Phase 0 Q0.10](phase-0-workspace-scaffold.md#5-open-questions) is resolved (2026-11-26): `platform` imports nothing, so the signatures use bytes, byte ranges, paths, URLs, and small types of their own, never `core` types; `app-state` or `media` translate. If a signature genuinely needs a `core` type, allowing `platform → core` is a one-line rule change, proposed together with the signatures. *(2026-12-03:)* Process: the Planner drafts the skeleton's six interfaces as stage 3.1's plan and the user approves them as written, or with changes, before any code; answering now means agreeing to that process. Two constraints from Phase 2 shape the draft: the engine's frame source lives in the engine worker (architecture §8.2), so `media`'s decoders and the `MediaAccess` reader they use must work inside a dedicated worker; and the playground's automated checks cannot drive a file picker, so the browser `MediaAccess` also reads files that the playground serves over HTTP range requests. *(2026-12-03, the user:)* the process is accepted. The draft is stage 3.1's *Plan*, *B*, with what approving it also approves; it needs no `core` type, so the `platform → core` change is not proposed. *(2026-12-03, the user:)* the signatures are approved as written (above). | 3.1 |
| Q3.3 | Default decoder pool size and frame cache size on desktop? | Resolved 2026-12-03, as recommended: start with two decoders (one per transition layer) and a cache of a few frames each side of the playhead, measured in the playground before the numbers are fixed (stage 3.3's plan says how). | 3.3 |
| Q3.4 | Where do fixture media files live, and under what licence? | **Resolved 2026-12-03, as recommended:** fixture media made in-house by a generator script in the repository, committed in plain Git (at most 1 MB each, 5 MB in all), marked binary, no Git LFS; `media`'s tests load them as TypeScript modules holding the bytes, with no `node:fs`. The recommendation as it stood: in a test fixtures folder, created in-house (generated test patterns), so their licence is clear. *(2026-12-03, detail:)* made by a script in the repository so they can be remade; committed in plain Git within a size budget (at most 1 MB each and 5 MB in all), marked binary, without Git LFS, as Phase 2 Q2.26 did for reference PNGs. The H.264 and AAC files are encoded with WebCodecs and muxed with Mediabunny in a browser that has those encoders (Q3.8), the rotated video with rotation metadata; the JPEG gets its EXIF orientation from an in-house segment writer and the PNG comes from the playground's PNG codec. Files of 3 MiB and more for the fingerprint are built in memory by the tests, not committed. `media`'s unit tests may not import `node:fs` (architecture §4), so they read fixtures as TypeScript modules holding the bytes, as Phase 1's stored project files are modules holding text; the alternative is allowing `node:fs` in `media`'s tests. | 3.2 |
| Q3.5 | Does `media` implement the engine's frame source without importing `engine`? | Resolved 2026-11-26 ([Phase 0 Q0.8](phase-0-workspace-scaffold.md#5-open-questions)): yes. `media` imports only `core` and the `platform` interfaces, implements the frame source of Phase 2 stage 2.2 without importing `engine`, and `app-state` or the app's worker start-up connects them. | 3.3 |
| Q3.6 | Does lint stop the `platform` root from reaching the browser implementation (for example `export * from './browser/index'` in `src/index.ts`), which would give `engine`, `audio`, and `media` a platform implementation? | Resolved 2026-11-26 ([Phase 0 Q0.12](phase-0-workspace-scaffold.md#5-open-questions)): yes. `moviemaker/entry-isolation` rejects any import of `src/browser/` or `@moviemaker/platform/browser` from `platform`'s `src/` outside `src/browser/`, with cases in the `lint-rules` suite, so 3.1 needs no extra exit criterion. The route through a file outside `src/` is closed too ([Phase 0 Q0.13](phase-0-workspace-scaffold.md#5-open-questions), resolved 2026-11-26 and implemented): a file under `src/` imports by path only inside its package's `src/`. The route through configuration is closed too ([Phase 0 Q0.15](phase-0-workspace-scaffold.md#5-open-questions), resolved and landed 2026-11-27 in `04c92c8`): `tools/lint/workspace-configuration.test.ts` fails when `platform`'s `exports` differ from its `entryPoints` row in `eslint.config.js` (for example `.` pointed at `./src/browser/index.ts`) or any tsconfig, in `engine`, `audio`, `media`, or elsewhere, sets `paths` or `baseUrl`, so 3.1 needs no extra exit criterion. The redirections that test does not read are accepted known limits (architecture §4, *Configuration matches the tables*). | 3.1 |
| Q3.7 | How are photos probed? Stage 3.2's outcome says probing is done with Mediabunny, but Mediabunny reads audio and video containers only (its documented formats: MP4 and MOV, Matroska and WebM, Ogg, MP3, WAVE, ADTS, FLAC, MPEG-TS, HLS; checked 2026-12-03), while `PhotoMetadata` needs the MIME type, the coded width and height, and the EXIF orientation 1 to 8 (Phase 1 M8). | **Resolved 2026-12-03, as recommended:** an in-house JPEG and PNG header reader in `media` for the size and the EXIF orientation, no new dependency; architecture §9's *Probe* row says so. The recommendation: **an in-house header reader in `media`, with no dependency:** JPEG (the size from the SOF segment, the orientation from the EXIF `Orientation` tag in APP1, 1 when absent) and PNG (IHDR; orientation 1), reading only the first bytes through `MediaAccess`. Any other image type is reported unsupported in the skeleton; HEIC goes through `ImageConverter` (Phase 8), and WebP can be added the same way when wanted. Alternatives: a library such as exifr (MIT; a new dependency, so an ADR-0006 check and your approval), or `createImageBitmap` for the size, which decodes the whole file and gives no orientation. | 3.2 |
| Q3.8 | Which browser runs stage 3.3's decoding checks? Playwright's bundled Chromium, which runs the golden frames, lacks the proprietary codecs (Playwright documentation, *Browsers*: "Chromium does not have all the codecs that Google Chrome or Microsoft Edge are bundling"), so H.264 and AAC, the skeleton's formats (architecture §16), cannot be expected to decode there. | **Resolved 2026-12-03, as recommended:** Google Chrome through Playwright's `chrome` channel for the media tests only, in their own test folder and lint group; downloading and installing Chrome locally and in CI is approved. The recommendation: **Google Chrome through Playwright's `chrome` channel, for the media specs only**, in a Playwright project of their own; the golden frames stay on the bundled Chromium with their SwiftShader references. Chrome is test tooling, not shipped and not a package dependency, but it is a download like Phase 2 Q2.9: Playwright uses an installed Chrome, and `playwright install chrome` installs it system-wide where it is missing (in CI with `--with-deps`). The first stage 3.3 session confirms with `VideoDecoder.isConfigSupported` that the bundled Chromium refuses `avc1` and Chrome accepts it, on this Windows machine and on CI's Ubuntu. The media specs also need a test folder and a lint group of their own (`@playwright/test` only), because only `tests/golden/` may import Playwright (Phase 2 Q2.28). Alternatives: VP9 in WebM fixtures for the automated checks, with H.264 checked by hand in Electron in Phase 6; or Microsoft Edge's channel. | 3.3; 3.2's fixture codecs |
| Q3.9 | What does probing do with a mirrored video track? Mediabunny reports a horizontal flip after rotation (`getFlip()`, from the track's transformation matrix), but schema version 1's `VideoMetadata` stores only `rotation` (frozen 2026-11-27), and the engine refuses a video frame with a flip of its own (architecture §8.2). | **Resolved 2026-12-03, as recommended:** a mirrored video imports with its rotation, the flip dropped, and the probe reports a diagnostic; storing the flip would need schema version 2. The recommendation: **import it with its rotation and drop the flip, with a diagnostic from the probe** that the picture may appear mirrored. Such files are rare (some front-camera recordings); storing a flip is a schema change (version 2 with a migration), left to Phase 8 if real files need it. Alternative: refuse the file as unsupported. | 3.2's Complete, not its start |
| Q3.10 | May `platform` have a third entry point, `@moviemaker/platform/testing`, with in-memory fakes and the contract suites, importable by the **tests** of `engine`, `audio`, `media`, and `app-state` but not by their source? It is a new pattern (AGENTS.md *What to ask before doing*): today an entry point a package may import is allowed in its source and tests alike. | **Resolved 2026-12-03, as recommended:** yes, the test-only entry point `@moviemaker/platform/testing`, with the edits of stage 3.1 *Plan*, *G*. The recommendation as it stood: **Yes**, with the edits of stage 3.1 *Plan*, *G*: an `exports` key, an `entryPoints` entry, an `entryIsolation` row so the root and the browser implementation cannot reach the fakes, and a `packageTestEntryPoints` table for the test file groups only. One set of fakes, checked by the same contract suites as the real implementations, serves `media` (stage 3.2 on) and `app-state` (Phase 5), and the playground can run the suites in a browser. Alternatives: fakes kept private to `platform`'s tests, with each consumer writing its own unchecked fakes and the browser check rewritten by hand in the playground; or the fakes in the root, which would put an implementation where `engine`, `audio`, and `media` source can import it (architecture §4). | 3.1 (sessions C2 on) |
| Q3.11 | How are `platform`'s browser checks run? Only `apps/playground/tests/golden/` may hold Playwright specs today, and Q3.8's Chrome project is for the media tests. | **Resolved 2026-12-03, as recommended:** a second Playwright project `platform` in `apps/playground/tests/platform/`, on the bundled Chromium, run by `pnpm test:golden`; one lint group per spec folder; `AGENTS.md` *Definition of done* step 4 covers changes to a browser implementation in `platform` (updated in step P). The recommendation as it stood: **A second Playwright project, `platform`, in `apps/playground/tests/platform/`, on the bundled Chromium** (no codec needed), run by the same `pnpm test:golden` command so the gate stays one command; the playground's lint table turns its `golden` key into `specs: { golden, platform }`, one group per folder, which stage 3.3 extends with `media`. `AGENTS.md` *Definition of done* step 4 then also applies when a browser implementation in `platform` changes, and the Planner updates it in step P. Alternative: a separate script (`test:browser`) and gate line. | 3.1 (sessions C2, C8) |
| Q3.12 | Restate stage 3.1's criterion *L* "the contract suites pass against every fake and against the browser implementation, in Node and in Chromium"? They pass against the browser implementation in Chromium only: *G*'s second `entryIsolation` row, which the user approved with Q3.10, forbids every file under `src/browser/`, tests included, to import `src/testing/`, so *H*'s Node runs cannot be written. In Node the browser implementation has hand-written tests of the same rules over a fake OPFS and a fake `fetch` server (stage 3.1 *Result*). | **Restate it** as: "The contract suites pass against every fake in Node and against the browser implementation in Chromium (the real implementation, on the page and, for `MediaAccess` and `AppPaths`, in a dedicated worker); in Node the browser implementation passes hand-written unit tests of the same rules over fakes of the browser APIs; each suite rejects every broken fake of *H*." The Chromium run is the stronger check (real OPFS, real HTTP range answers, a real worker), and the Node tests already cover each rule, with MA2's byte counts. Alternatives: run the suites in Node from files under `packages/platform/tests/`, which import the package by name (that folder needs a Vitest pattern, a tsconfig, and a fake OPFS of its own), or from a playground unit test; or a lint exception for `src/browser/*.test.ts`, a new pattern in the rule. | 3.1's Complete |
| Q3.13 | Approve `PlatformUsageErrorCode`, an exported type of `platform`'s root that *B* does not have? *B* is frozen for the stage, so any addition is a question. It is `'invalid-range' \| 'invalid-name' \| 'closed' \| 'busy'`, the union *B* writes inline as `PlatformUsageError['code']`. | **Approve it as an additive alias.** It changes no caller's type (`index.test.ts` pins that it equals `PlatformUsageError['code']`), and it is used across entry points: by the class's field and constructor, by `@moviemaker/platform/testing`'s `throwsUsageError`, by the browser tests, and by the playground's `expectUsageError`, so a consumer's test helper can name the code. Removing it means writing `PlatformUsageError['code']` in those places. Architecture §13.1 lists it beside `PlatformUsageError` once approved. | 3.1's Complete |
| Q3.14 | Where do stage 3.1's known gaps G1 to G12 close? *(2026-12-04: G10 to G12 added after the remediation.)* | As proposed in stage 3.1 *Result*, *Known gaps*: G10 (`moveStarted`) no gap, nothing to close; G11 (the abort case does not check the staged file; only `opfs.test.ts` pins the move race) a known limit, with a check in stage 3.5's plan beside G1's sweep; G12 (the keep-awake cases that need a lock run only headed) a known limit, a change to the browser `KeepAwake` reporting a headed run, and Phase 5 stage 5.3 checking it on its platforms; G1 (staged files left by a crash) in stage 3.5's sweep, run at Phase 5 stage 5.1's start-up; G2 (two exports with one name) a known limit, one export at a time in Phase 5 stage 5.3; G3 (a project file reaching any same-origin path) a known limit until the playground is published; G4 (helpers written three times) in stage 3.5's plan; G5 (`fake-opfs.ts` shared) accepted as an exception in the test instructions; G6 (`platform-check-shared.ts` size) in stage 3.3; G7 (`range-fixture.bin` in the build) kept until the playground is published; G8 (a spec importing `src/` by path) and G9 (playground source importing the fakes) known limits kept by review. | Nothing; the plans of stages 3.3 and 3.5 and Phase 5 stages 5.1 and 5.3 |
| Q3.15 | May an `abort` lose to a `close` that has already begun replacing the name? Since `5073a1d` the browser writer does this (stage 3.1 *Result*, round 2): an `abort` that arrives before `moveFile` starts wins (the staged file is discarded, `close` resolves `aborted`, the earlier file is untouched); once the move has started, the close wins (`close` resolves ok with the whole new file under the name) and `abort` resolves after it. The wording still says otherwise, and it belongs to the approved, frozen signatures (Q3.2): WR5 ("`abort` removes everything written, may be called at any time before `close` resolves"), AP3 ("`abort`, a failure, or a crash leaves the earlier file or nothing"), the `abort` doc comment in `packages/platform/src/writer.ts` ("Removes everything written; idempotent."), and architecture §13.1 (the `ExportSink` row's "`abort` deletes it" and *Writers*' "`abort` removes everything written"). | **Yes: amend the wording, not the code.** WR5 and AP3, the `abort` doc comment in `writer.ts` (a comment only, the signature unchanged), and architecture §13.1 say: "`abort` may lose the race against a `close` that has already begun replacing the name: then `close` resolves ok with the whole new file and `abort` resolves after it; otherwise `abort` removes everything written and the earlier file is untouched." No data is lost either way: the name holds the earlier file or the whole new one, never a partial file or none. The alternative, an `abort` that always wins, must restore the earlier file after the move has replaced it, which needs a backup copy before every move (more I/O on every close, and a crash between the steps leaves two files to reconcile) and is more complex. Owners: the Planner for *C* and §13.1, the Coder for the comment, whose change runs the gate's lint and format steps. | 3.1's Complete |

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
| 2026-12-03 | The user accepted every recommendation: Q3.3, Q3.4, Q3.7, Q3.8, and Q3.9 resolved; Q3.2's process accepted, the question open until the signatures are approved. Architecture §9's *Probe* row says photos are probed in-house (Q3.7). **Phase 3 In progress; stage 3.1 planned, waiting for Q3.2:** its *Plan* holds the draft signatures of the six adapter interfaces, their contract rules, the browser implementation, fakes and contract suites, the lint edits, and sessions C1 to C8, R, and P. Q3.10 (a test-only `platform/testing` entry point) and Q3.11 (a Playwright project for `platform`'s browser checks) opened; checked against Mediabunny's `StreamTarget` and `CustomSource` documentation and Vite 8.3.8's static server (range requests). |
| 2026-12-03 | The user accepted every recommendation: Q3.2 resolved (stage 3.1 *Plan*, *B*, approved as written with its five points; the signatures are frozen for stage 3.1, and a later change to them is a new question), Q3.10 (the test-only entry point `@moviemaker/platform/testing`) and Q3.11 (a second Playwright project `platform` in `tests/platform/` on the bundled Chromium, run by `pnpm test:golden`) resolved. **Stage 3.1 In progress:** the plan is approved and session C1 is under way, uncommitted (HEAD `e266557`). |
| 2026-12-03 | **Stage 3.1 implemented** (`34a16b3` to `268fd1a`): the six adapter interfaces in `platform`'s root, the lint tables, the fakes and contract suites in `@moviemaker/platform/testing`, the browser implementation over OPFS and HTTP range requests, and the playground's check hook with the Playwright project `platform`. The Coder's gate and the Reviewer's fresh-clone gate on `268fd1a` passed (5 988 tests; 107 browser tests, 90 golden-frame and 17 platform); 14 mutations killed. Not Complete: criterion *L* holds in Chromium only, because *G* and *H* contradicted each other (both annotated; Q3.12), and the root exports `PlatformUsageErrorCode` beyond *B* (Q3.13); the review's remediation (WR5 abort during close, skipped cases reported, shared cases for WR3, WR5, MA2, and KA3, the picker's rollback) is being committed. Known gaps G1 to G9 and Q3.14 recorded. Architecture §4, §13.1, §13.5 (the browser implementation's Chromium APIs), and §14.2 (a *Platform* test level), the test instructions (*Platform tests*), the architecture-docs instructions' status note, and AGENTS.md describe what landed; Phases 5, 6, and 9 gained the notes found while planning stage 3.1. |
| 2026-12-04 | **Stage 3.1's review remediation landed** in two rounds. `ac23b5e`: an abort during close, `runContractSuite` reporting `passed`, `failed`, or `skipped` with counts, shared cases for WR3, WR5, MA2, and KA3, and the picker's rollback. The Reviewer's fresh-clone check of `ac23b5e` found an abort winning during the move deleting the earlier file (hard, data loss), a missing keep-awake hook passing headless, and a wake lock probe asking the code under test; `5073a1d` fixes the three: an abort before the move wins, once the move has started the close wins; hook checks first, with `missing hook: ` and `no wake lock: ` reasons and exact (name, reason) skip pairs in the spec; a direct `navigator.wakeLock` probe. The Coder's gate (6 027 tests; 108 browser tests, 90 golden-frame and 18 platform, headless and headed with `--workers=2`) and the Reviewer's fresh-clone re-check of `5073a1d` passed. One hard finding remains: WR5, AP3, the `abort` doc comment, and architecture §13.1 say an abort removes everything written; Q3.15 opened. Known gaps G10 to G12 recorded and added to Q3.14. Stage 3.1 stays Implemented, awaiting Q3.12, Q3.13, and Q3.15. The test instructions (*Platform tests*), AGENTS.md, and the roadmap updated; architecture §13.1 unchanged until Q3.15 is answered. |

## 7. Handoff

- **Read first:** architecture §8.2 (*Frame source*, *Texture size*), §9, §12, §13.1; ADR-0005;
  stage 3.1 *Result*; the test instructions, *Platform tests*;
  [Phase 2](phase-2-engine.md) §7 *What Phase 2 gives Phases 3 to 5* (archived 2026-12-03), which
  supersedes the stage 2.2 bullet at the end of this list.
- **Stages and what each needs (updated 2026-12-04, after stage 3.1's remediation).** Stage 3.1
  is implemented; no other stage has started.
  - 3.1: implemented (`34a16b3` to `268fd1a`) and remediated (`ac23b5e`, `5073a1d`); the gate and
    the Reviewer's fresh-clone re-check of `5073a1d` passed. It closes when the user answers Q3.12
    (criterion *L*), Q3.13 (`PlatformUsageErrorCode`), and Q3.15 (an abort during the move), and
    what Q3.15's answer asks for has landed: if accepted, the Planner rewords WR5, AP3, and
    architecture §13.1, and the Coder the `abort` doc comment in `writer.ts`. The Planner then
    checks the criteria on disk again. The signatures of *B* stay frozen. Phase 5 stage 5.1 also
    depends on it.
  - **3.2 next.** It needs 3.1's interfaces and fakes, which no open question changes, so its plan
    may be written now and its code may start now that the remediation is committed; it needs: the
    Mediabunny install and licence check (*Approvals*); Q3.4 and Q3.7, answered (the in-house
    fixture generator, committed fixtures within the budget, and the in-house JPEG and PNG header
    reader); Q3.9, answered, before its Complete (a mirrored video's flip dropped, with a
    diagnostic). The fixture generator encodes H.264 and AAC with WebCodecs, so it runs in Google
    Chrome (Q3.8), whose Playwright project arrives with stage 3.3; stage 3.2's plan says how the
    generator is run before then. Its tests use `@moviemaker/platform/testing`'s fakes
    (`packageTestEntryPoints` already allows them in `media`'s tests).
  - 3.3 needs 3.2 and Phase 2 stage 2.2 (Complete); Q3.3 and Q3.8 are answered.
  - 3.4 needs 3.3.
  - 3.5 needs `AppPaths` from 3.1, so its scheduler and caches may be planned and built beside
    3.2; its probe and fingerprint jobs wait for 3.2 (its *Depends on*). It also takes G1, G4, and
    G11 if the user accepts Q3.14. Phase 4 starts after 3.2 and 3.5.
- **Do next:** the user answers Q3.12, Q3.13, Q3.14, and Q3.15; the Planner and the Coder apply
  Q3.15's answer; the Planner closes stage 3.1 and plans stage 3.2 (and, in parallel, 3.5). A
  change to an approved signature stops for the user as a new question.
- **Approvals (AGENTS.md *What to ask before doing*; roadmap §6).** Approved 2026-12-03: the
  adapter signatures (Q3.2), the test-only entry point (Q3.10), and the `platform` Playwright
  project (Q3.11).
  Mediabunny is approved (Q3.1, 2026-11-26; MPL-2.0 fits ADR-0006): the change that installs it
  puts the current release in `media` only (the prototypes use 1.66.4), records its licence,
  dependencies, and install scripts from the installed metadata, stops if the licence is not
  MPL-2.0, it brings a dependency, or it has an install script, as Phase 2 Q2.8 did, and adds
  `mediabunny` to `media`'s allowlist in `eslint.config.js`. Approved 2026-12-03: Google Chrome as
  the media specs' browser, downloaded and installed locally and in CI (Q3.8); committed fixture
  media within the budget (Q3.4); no photo-metadata library (Q3.7). Stage 3.1 added no dependency,
  IPC channel, Android permission, or schema change; its one addition to the approved signatures
  is Q3.13.
- **Found while planning stage 3.1 (2026-12-03), for later stages.** *(2026-12-03: the first,
  third, and fourth are now notes in [Phase 6](phase-6-desktop-shell.md) stage 6.2,
  [Phase 5](phase-5-playback-and-export.md) stage 5.1, and [Phase 9](phase-9-android-app.md)
  stage 9.2.)*
  - Phase 6 Q6.3's IPC list says "app paths"; with *B*'s `AppPaths`, the channels are the store
    operations, and 6.2's `media://` allowlist must include the app's own areas so their
    locations are readable. A worker in Electron has no preload bridge, so 6.2 gives the worker's
    `MediaAccess` (`fetch` of `media://`) and `AppPaths` (a `MessagePort` to the UI thread or main
    process) a route of their own. Q3.2 is approved (2026-12-03); the note is in Phase 6 stage 6.2.
  - Architecture §9's *I/O* row says media is "never loaded whole into memory", while its *Image
    decode* row decodes a photo with `createImageBitmap`, which needs the whole file: stage 3.3's
    plan reads a photo whole, bounded, and the Planner words §9 to match.
  - Schema version 1's `AssetPlatform` has no key for the browser, so a playground project that
    saves a picked asset's location has nowhere to put it; Phase 5 stage 5.1's plan decides
    (the schema is frozen, so a new key is a version 2 change).
  - Android's `AssetPicker` copies into the app media folder named by fingerprint (ADR-0005)
    before the fingerprint is known; Phase 9 renames the copy once `media` has computed it.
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
  - Playwright runs `apps/playground/tests/golden/` (project `chromium`) and, since stage 3.1,
    `tests/platform/` (project `platform`), each folder with a lint group of its own (Phase 2
    Q2.28, Q3.11); stage 3.3's media specs add a third folder, group, and project on the Chrome
    channel (Q3.8).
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
