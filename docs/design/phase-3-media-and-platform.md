# Phase 3 — Media and Platform

Archived — 2026-12-09

**Status:** Complete (2026-12-09; started 2026-12-03; stage 3.1 Complete 2026-12-06; stage 3.2 Complete 2026-12-07; stages 3.3 and 3.4 Complete 2026-12-08; stage 3.5 Complete 2026-12-09) · Part of the walking skeleton · [Roadmap](roadmap.md)

No longer maintained. Archived on 2026-12-09, when the user answered Q3.30 to Q3.32 and confirmed
the placements of G37 to G44, G46, G47, and G49 to G66: every question in §5 is resolved, and
each gap carried past the phase is recorded in the stage that closes it, or is a known limit or a
"next change" item listed in §7, *Carried*. The first CI run of stages 3.4's and 3.5's specs on
Linux Chrome (G47, G66; pushed 2026-12-09) is carried to [Phase 4](phase-4-audio.md) stage 4.1.
Later work on `media` and `platform` is planned in the phase that needs it.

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
| 3.1 | Adapter interfaces and browser implementation | **Complete (2026-12-06):** code `34a16b3` to `268fd1a`, review remediation `ac23b5e` and `5073a1d` (2026-12-04), gate and fresh-clone re-check of `5073a1d` passed; Q3.12 to Q3.15 answered by the user on 2026-12-06 as recommended (criterion L restated, `PlatformUsageErrorCode` approved, gaps placed, the abort wording amended); every exit criterion checked on disk (*Result*, *Closing*) |
| 3.2 | Probe and fingerprint | **Complete (2026-12-07):** code `7caea6e` to `031f658`, review remediation `6b6e628`; the Coder's gate at `6b6e628` and the Reviewer's fresh-clone re-checks of `031f658` and `6b6e628` passed (7 115 unit tests; 132 browser tests, 90 golden-frame, 18 platform, 24 media, the phone case skipped); the user's phone check U passed on 2026-12-07 on a Samsung Galaxy S21 FE 5G recording (RT4); every exit criterion checked on disk (*Result*, *Closing*). Q3.19 (its known gaps) answered 2026-12-07 as recommended; each gap written into its closing stage |
| 3.3 | Video and image decoding | **Complete (2026-12-08):** file-level plan (*Plan*: sessions C1 to C9, RM, U, R, P); Q3.20 to Q3.26 answered as recommended (2026-12-07 and 2026-12-08). Code `e5b542c` to `a18140b` (C1 to C8), `add73e0` and `374e6d8` (C9, the five-frame clamp), and `349ec81` (RM, the review's remediation: the byte budget a soft cap with a floor, finding VD4, accepted as Q3.25). The Coder's gate at `349ec81` and the Reviewer's fresh clones of `374e6d8` and `349ec81` passed (7 409 unit tests; 173 browser tests, 2 of them the skipped phone cases); a headed run at `349ec81` passed (171 passed, 2 skipped, Intel GPU). Every exit criterion checked on disk (*Result*, *Closing*). Known gaps G27 to G36 placed (confirmed by the user on 2026-12-08); the phone run U stays optional. *(2026-12-08: the commits up to `5f07b41` are pushed and every CI run is green, the user reports; G23 closed.)* |
| 3.4 | Capability profile | **Complete (2026-12-08):** file-level plan (*Plan*: CP, MC, BS, RP, PG, UC, T, LN; sessions C1 to C4, R, P); Q3.27 and Q3.29 answered 2026-12-08 as recommended. Code `aaa696f` (C1), `b27cdb5` (C2), `7329c0e` (C3), `12f5ea9` (only definitive answers cached), and `f6a130d` (C4). The Coder's gate at `f6a130d`, headless and headed, and the Reviewer's fresh clone of `f6a130d` passed (7 482 unit tests; 191 browser tests, 90 + 18 + 83, 2 of them the skipped phone cases); 21 mutations, 18 killed. The Coder's test-only follow-up `4d0c77d` pins the 3 survivors in `support.ts` (10 mutations killed; G48 closed) and tests the decoder count's pass-through through `openMediaSource` (G45 closed); its gate: 90 files, 7 544 unit tests, browser counts unchanged. Every exit criterion checked on disk (*Result*). Known gaps G37 to G47 recorded (G45 and G48 closed), the open ones' placements proposed for the user; no question open |
| 3.5 | Job scheduler, caches, and thumbnails | **Complete (2026-12-09):** Q3.30 and Q3.31 answered by the user on 2026-12-09 as recommended (the flat cache names and the additions beyond *B* ratified; CA1, CA5, WP2, and *B* amended), Q3.32 answered (no configuration change now); every exit criterion re-checked on disk at `6f88f6e` (only documents changed since `7f5c3c8`). *(Until 2026-12-09: Implemented (2026-12-08), awaiting Q3.30 and Q3.31.)* File-level plan (*Plan*: HL, SW, AB, JS, WP, CA, TH, PJ, T, LN; sessions C1 to C8, R, P); Q3.28 answered 2026-12-08. Code `61276d9` (C1) to `d5b0aa1` (C8), remediation `1ed72ff` to `7f5c3c8`. The Coder's gate at `7f5c3c8`, headless (five runs) and headed, and the Reviewer's fresh clones of `d5b0aa1` and `7f5c3c8` passed (98 files, 7 896 unit tests; 245 browser tests, 90 + 22 + 133, 2 of them the skipped phone cases); `e5f2137`'s clone failed on a Chrome first-navigation flake, fixed. Every exit criterion holds on disk except that the cache names are flat, not CA1's and CA5's (Q3.30), and the public shape has additions beyond *B* (Q3.31). Known gaps G49 to G66 recorded, placements proposed (*Result*) |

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
    *(2026-12-07, Q3.20: kept as written for this closed stage. As a standing rule it now reads:
    video and audio are never loaded whole; a photo is read whole for decoding, through
    `MediaAccess`'s range reads, within the cap of stage 3.3's PD1; architecture §9 says so.)*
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

*(2026-12-06: the block above stays as approved. Q3.13 adds the exported alias
`PlatformUsageErrorCode` (the union written inline as `PlatformUsageError['code']`) to the public
shape, and Q3.15 rewords what `abort` promises, as WR5 and AP3 below now say.)*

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
  *(2026-12-07, Q3.20: one read still holds at most its range. As a standing rule, video and
  audio are never loaded whole, and a photo is read whole for decoding within a cap, stage 3.3
  PD1 and PD2.)*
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
  `close` resolves. A failure or a crash leaves the earlier file or nothing: never a partial file
  under the name (stage 3.5: "a cancelled job leaves no partial cache entry"). `abort` removes
  everything written and leaves any earlier file untouched, except that it may lose the race
  against a `close` that has already begun replacing the name: then `close` resolves ok with the
  whole new file and `abort` resolves after it. *(Reworded 2026-12-06, Q3.15; the browser writer
  behaves so since `5073a1d`. Until then this rule said `abort` always leaves the earlier file or
  nothing.)*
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
- **WR5** `abort` removes everything written and leaves any earlier file untouched, except that
  it may lose the race against a `close` that has already begun replacing the name: then `close`
  resolves ok with the whole new file and `abort` resolves after it. It may be called at any time
  before `close` resolves and is idempotent; after `abort` or a successful `close`, `write` and
  `close` throw `closed`. *(Reworded 2026-12-06, Q3.15, to match the browser writer of
  `5073a1d`; the name holds the earlier file or the whole new one, never a partial file or none.)*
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
  browser-only type. *(2026-12-03: it also exports `PlatformUsageErrorCode`, not in *B*;
  approved on 2026-12-06 as an additive exported alias, so it is part of the public shape;
  Q3.13.)*
- The contract suites pass against every fake in Node, and each suite rejects every broken fake of
  *H*. The real implementation runs the shared contract suites in Chromium (the `platform`
  Playwright project), and the Node unit tests of the browser code cover the same rules by hand.
  *(Restated 2026-12-06, Q3.12. It said: "against every fake and against the browser
  implementation, in Node and in Chromium", which G's lint row made impossible in Node.)*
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

#### Result (2026-12-03, remediation 2026-12-04; Complete 2026-12-06)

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
Coder's and the Reviewer's, at `5073a1d`). *(2026-12-04: so stage 3.1 was not Complete until the
user answered Q3.12, Q3.13, and Q3.15; see *Closing*.)*

**Closing (2026-12-06).** The user accepted Q3.12 to Q3.15 as recommended on 2026-12-06:
criterion *L*'s second bullet is restated (Q3.12); `PlatformUsageErrorCode` is approved as an
additive exported alias (Q3.13); the known gaps close where *Known gaps* proposes (Q3.14); and the
wording of `abort` is amended, not the code (Q3.15): AP3 and WR5 above, architecture §13.1 (the
`ExportSink` row and *Writers*), and the test instructions (*Platform tests*) now say that `abort`
removes everything written and leaves any earlier file untouched, except that it may lose the race
against a `close` that has already begun replacing the name, when `close` resolves ok with the
whole new file and `abort` resolves after it. The `abort` doc comment in
`packages/platform/src/writer.ts` says the same since the Coder's comment-only commit `7560be6`
(2026-12-06). Two test titles still carry the old unconditional wording, *abort removes everything
written* (`packages/platform/src/testing/writer-contract.ts`) and *removes everything on abort,
idempotently, and then throws closed* (`packages/platform/src/browser/opfs.test.ts`): a cosmetic
follow-up in stage 3.2's session C1. **Exit criteria re-checked on
disk at `a511a6c`** (the Planner read files and ran searches, no build or test):

- Approval before implementation: Q3.2 answered while HEAD was `e266557`, before C1's commit
  `34a16b3` (stage log). Held.
- `MediaAccess` reads byte ranges and never a whole asset: the HTTP reader asks `Range` and cancels
  a longer body, and `http.test.ts` counts the bytes each body gave (*takes only the range from a
  server that answers the whole file…*, *…from a 206 whose body is longer than asked*). Held.
- `ExportSink` takes chunks and its `abort` deletes the partial file: the shared *ExportSink*
  suite's case *abort deletes the partial file* and the writer cases, run by `platform-check.ts`
  on the page. Held.
- *L*, the root: `packages/platform/src/index.ts` exports *B*'s names plus
  `PlatformUsageErrorCode` (approved, Q3.13); the ten root modules import only `./result` and
  `./writer`, and none names `Blob`, `File`, `ReadableStream`, `FileSystem*`, `Request`, or
  `Response` (searched). Held.
- *L*, the suites, as restated: `src/testing/contracts.test.ts` runs every suite against its fake
  and, through `rejectsFlaws`, against the broken fakes; `platform-check.ts` and
  `platform-check-shared.ts` run all six suites from `@moviemaker/platform/testing` against the
  real implementation, and `tests/platform/platform.spec.ts` asserts each suite's exact case count
  per place; `src/browser/` has Node tests for every interface (`opfs`, `http`, `locations`,
  `export-sink`, `project-files`, `asset-picker`, `keep-awake`, `file-names`). Held.
- *L*, the worker: `platform-check.worker.ts` runs `runStorageChecks` (the *MediaAccess* and
  *AppPaths* suites over HTTP and OPFS), and the spec asserts the worker's counts. Held.
- *L*, MA2's byte counts, `ExportSink`'s positioned writes and read-back, the lint cases
  (`package-boundary.test.ts`, *Phase 3 stage 3.1: the platform test-only entry point*), and the
  playground creating the implementation at startup (`main.tsx` calls `installPlatformHook()`):
  held.

The gate of record is the Coder's and the Reviewer's at `5073a1d`; `a511a6c` changed only
documents. **Stage 3.1 Complete (2026-12-06).**

**Known gaps** (accepted as proposed on 2026-12-06, Q3.14; each is written into the stage that
closes it: G6 in stage 3.3, G1, G4, and G11 in stage 3.5, G1 also in Phase 5 stage 5.1, G2 and
G12 in Phase 5 stage 5.3, G9 in Phase 6 stage 6.1 and Phase 9 stage 9.1; G5, G8, and G12 in the
test instructions; G3 in architecture §13.1; G7 is kept, and stage 3.2's plan does not replace
it):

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
  - *Added 2026-12-06 with the plan below:* the criteria of *N. Exit criteria added by the plan*.

#### Plan (2026-12-06): approved; implemented (C1 to C6, `7caea6e` to `031f658`; remediation `6b6e628`)

*(2026-12-06: the user answered Q3.16 to Q3.18 as recommended, so no session waits for a
question; C3 to C6 wait only for the session before them. C1 landed in `7caea6e`, the plan in
`6c27cdf`.)* *(2026-12-07: C1 to C6 landed; what differs from this plan is in *Result*, and the
stale rows are annotated where they stand: FX1, FX2, LN4, *L*, and *M*.)*

Drafted by the Planner on 2026-12-06 from architecture §4, §5.2, §9, and §13.1, Phase 1 M8 and
M9, `core`'s schema (`packages/core/src/project-file/schema.ts`: the asset metadata and the
fingerprint pattern), stage 3.1's interfaces and fakes as built, and Mediabunny's guide (*Reading
media files*, checked 2026-12-06: `CustomSource`, `getRotation`, `getFlip`,
`computeFrameRateMetrics`, `getMimeType`, `dispose`) and npm metadata (1.66.5, the latest on
2026-12-06, declares two `@types` dependencies, as 1.66.4 did in prototype 7.1's lockfile; Q3.16).
Rule tags (PI, MB, FR, PH, FP, RT, FX, T, LN) are for this plan and its tests' titles; new code
comments carry none.

##### A. Summary

`media`'s root gains `probeAsset(access, location, options)`: it opens the location once through
`MediaAccess`, tells a photo from a container by its first bytes, reads a JPEG's or PNG's header in
house or a video's or audio file's metadata through Mediabunny, computes the `fp1` fingerprint
with Web Crypto's SHA-256, closes the reader, and resolves a result: the asset's `kind` and
`metadata` in `core`'s types, its fingerprint and size, and diagnostics, or a failure with a code.
Nothing is ever read whole. Fixture media are made once by an in-house generator that runs in
Google Chrome (WebCodecs encoders, Mediabunny's muxer, the browser's JPEG and PNG encoders, an
in-house EXIF writer) and committed as TypeScript modules of base64 bytes in `media`, which its
Node tests import and the Chrome specs read by path. The Chrome-channel Playwright project of Q3.8
comes forward from stage 3.3 for the generator, a worker check of the probe, and G8. No schema
change, no new platform interface, no hash library: SHA-256 is `crypto.subtle`, present in Node,
browsers, and workers.

##### B. Public interface (PI)

The whole addition to `@moviemaker/media`'s root; `PACKAGE_NAME` stays.

```ts
// ===== @moviemaker/media: packages/media/src/index.ts (root), stage 3.2 =====
import type { AbortOptions, MediaAccess, PlatformFailure } from '@moviemaker/platform';
import type { AudioAsset, Fingerprint, PhotoAsset, VideoAsset } from '@moviemaker/core';

/** Every expected outcome is a result, never a rejection (PI1), as in platform. */
export type MediaResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: MediaFailure };

export type MediaFailureCode =
  | 'aborted'           // the caller's signal fired
  | 'read-failed'       // MediaAccess answered another failure: see readFailure
  | 'unsupported-media' // no reader here knows it, or it has no track or codec the app can name
  | 'invalid-media';    // recognised, but a header breaks a rule of PH, MB, or PI5

export interface MediaFailure {
  readonly code: MediaFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
  /** Present exactly when code is 'read-failed'. */
  readonly readFailure?: PlatformFailure;
}

export type ProbeDiagnosticCode =
  | 'video-flip-dropped'           // mirrored video imported with its rotation only (Q3.9)
  | 'video-non-square-pixels'      // pixel aspect ratio not 1:1; metadata keeps coded pixels
  | 'video-audio-track-ignored'    // an audio track whose codec has no name is left out
  | 'photo-orientation-unreadable'; // EXIF present but its orientation unreadable or not 1-8

export interface ProbeDiagnostic {
  readonly code: ProbeDiagnosticCode;
  readonly message: string;
}

/** Exactly the probed part of an asset, in core's types. */
export type ProbedMedia =
  | Pick<PhotoAsset, 'kind' | 'metadata'>
  | Pick<VideoAsset, 'kind' | 'metadata'>
  | Pick<AudioAsset, 'kind' | 'metadata'>;

export interface ProbedAsset {
  readonly fingerprint: Fingerprint;
  /** In bytes: MediaReader.size. */
  readonly size: number;
  readonly media: ProbedMedia;
  readonly diagnostics: readonly ProbeDiagnostic[];
}

/** Opens `location` once, probes and fingerprints it, closes it. Any thread (PI6). */
export function probeAsset(
  access: MediaAccess,
  location: string,
  options?: AbortOptions,
): Promise<MediaResult<ProbedAsset>>;
```

- **PI1** Every expected outcome (an I/O failure, an abort, unsupported or invalid content) is a
  result. A `PlatformUsageError` (a bug, such as a read after close) is rethrown; so is anything
  `media`'s own code throws. An error Mediabunny throws is mapped (MB6) and never escapes.
- **PI2** One `open` per call. The reader is closed on every path, success, failure, abort, and
  throw, and every Mediabunny `Input` is disposed (MB5).
- **PI3** Order: an aborted signal resolves `aborted` before `open`; then the probe; then, only if
  the probe succeeded, the fingerprint (unsupported files are not hashed). Each step passes the
  signal to every read.
- **PI4** Kind by content, never by location or name: bytes `[0, min(size, 8))` starting
  `FF D8 FF` are a JPEG and the 8-byte PNG signature a PNG, both read by PH and never given to
  Mediabunny; anything else goes to MB. A video is a file with a primary video track; a file with
  only a primary audio track is audio; neither is `unsupported-media`. A file of 0 bytes is
  `unsupported-media`.
- **PI5** Values hold `core`'s schema: widths, heights, sample rates, and channel counts positive
  safe integers; durations positive safe integer microseconds; codec strings and MIME types
  non-empty, a MIME type lower-case `type/subtype` without parameters. Anything else is
  `invalid-media` naming the field. Tests build an `Asset` from every successful probe and check
  that a project holding it passes `validateProject` (through `core`'s `addAssets` and
  `validateProject`).
- **PI6** Worker-safe: the probe uses only ES, `AbortSignal`, `crypto.subtle`, and the
  `MediaAccess` it is given; no `document`, `window`, `Blob`, object URL, `fetch`, timer, or
  WebCodecs call (Mediabunny's metadata calls in MB4 decode nothing; `canDecode` is stage 3.4's).
  The Chrome spec runs it in a dedicated worker.
- **PI7** Results are plain data and survive `structuredClone`; diagnostics are in the order found.

##### C. Where each `Asset` field comes from

| Field | Source |
|---|---|
| `id`, `fileName`, `locations` | Not `media`: `app-state` (Phase 5, Phase 6 stage 6.3), from a `PickedAsset`'s `name` and `location`; the browser's location key is Phase 5 stage 5.1's (schema version 1 has none) |
| `fingerprint` | FP |
| `kind` | PI4 |
| Photo `mimeType` | `image/jpeg` or `image/png` (PH5) |
| Photo `width`, `height` | JPEG: the first SOF segment; PNG: IHDR (coded, before orientation) |
| Photo `orientation` | JPEG: EXIF IFD0 tag `0x0112`, 1 when absent; PNG: 1 (PH3, PH4) |
| Video `mimeType` | `input.getMimeType()` before its first `;`, trimmed, lower-case (MB4) |
| Video `duration` | `round(videoTrack.computeDuration() × 1 000 000)` |
| Video `width`, `height` | `getCodedWidth()`, `getCodedHeight()`; non-square pixels add a diagnostic |
| Video `rotation` | `getRotation()` (RT1); `getFlip()` only adds a diagnostic (RT2) |
| Video `frameRate` | FR, from `computeFrameRateMetrics().underlyingFrameRate`; absent when null |
| Video `videoCodec` | `getCodecParameterString()`; null is `unsupported-media` |
| Video `audio` | The primary audio track: `getCodecParameterString()`, `getSampleRate()`, `getNumberOfChannels()`; absent with no audio track, absent with a diagnostic when its codec string is null |
| Audio `mimeType` | As video's, with a `video/` top-level type replaced by `audio/` (an `.m4a` is `audio/mp4`) |
| Audio `duration`, `codec`, `sampleRate`, `channels` | The primary audio track, as above |

##### D. The Mediabunny seam (MB)

- **MB1** Exactly one file imports `mediabunny`: `packages/media/src/mediabunny-input.ts`. It
  exports `openContainer(reader, signal)`, returning a small interface of `media`'s own with only
  the calls of MB4 and `dispose()`. `container.ts` maps that interface to `ProbedMedia` and takes
  the opener as a parameter, so its tests feed values no real file gives. The one-file rule is a
  review convention, as Zod's in `core` (architecture §4); lint allows `mediabunny` in every file
  of `media`.
- **MB2** Source: `new CustomSource({ getSize, read, prefetchProfile: 'network', maxCacheSize:
  8 MiB })` over the `MediaReader`; `read(start, end)` calls `reader.read(start, end, { signal })`
  and returns the bytes or throws a private error carrying the `PlatformFailure`. Never
  `BufferSource`, `BlobSource`, `UrlSource`, `FilePathSource`, a pathed source, or the deprecated
  `StreamSource` alias.
- **MB3** Formats: the named input formats for MP4, QuickTime, Matroska, WebM, MP3, WAVE, ADTS,
  FLAC, and Ogg, by the constant names of the installed version (C3 records them). Never
  `ALL_FORMATS`, HLS (it resolves further files by path), or MPEG-TS (not a camera or music format
  of the skeleton; added when wanted).
- **MB4** Calls: `canRead()`, `getMimeType()`, `getPrimaryVideoTrack()`,
  `getPrimaryAudioTrack()`; on a video track `getCodedWidth()`, `getCodedHeight()`,
  `getRotation()`, `getFlip()`, `getPixelAspectRatio()`, `getCodecParameterString()`,
  `computeDuration()`, `computeFrameRateMetrics()` (its default 256 packets); on an audio track
  `getCodecParameterString()`, `getSampleRate()`, `getNumberOfChannels()`, `computeDuration()`.
  Nothing that decodes.
- **MB5** Every `Input` is disposed in `finally`. An abort calls `dispose()`, which cancels
  Mediabunny's reads; the probe then resolves `aborted`, whatever Mediabunny threw.
- **MB6** Mapping: `canRead()` false, no video and no audio track, or a video codec string of null
  is `unsupported-media`; the carried `PlatformFailure` is `read-failed` (or `aborted` for its
  `aborted`); any other error Mediabunny throws on a recognised file is `invalid-media` with the
  error's name and message; a `PlatformUsageError` is rethrown.
- **MB7** Memory: Mediabunny's cache (at most 8 MiB) plus the reads in flight; `media` never
  concatenates a container.

##### E. Frame rate (FR)

- **FR1** `underlyingFrameRate` null: no `frameRate` (variable or unknown, architecture §5.2).
- **FR2** Otherwise, with `r` that value and `n = round(r)`: if `n ≥ 1` and `|r − n| ≤ 10⁻⁶·r`,
  `{ num: n, den: 1 }`; else with `n = round(r × 1001 / 1000)`: if `n ≥ 1` and
  `|r − n × 1000 / 1001| ≤ 10⁻⁶·r`, `{ num: 1000·n, den: 1001 }`; else no `frameRate`. The pair is
  reduced by its greatest common divisor (`7000/1001` is `1000/143`); `30000/1001`, `24000/1001`,
  and `60000/1001` stay.

##### F. The photo header reader (PH)

- **PH1** Reads through the `MediaReader` in blocks of at most 64 KiB, at most 1 MiB in all, and
  walks at most 1 024 JPEG segments; past either cap, `unsupported-media` naming the cap. A
  segment's body is skipped by its length, not read, except an APP1 that may hold EXIF and the
  SOF's first bytes.
- **PH2** JPEG: SOI (`FF D8`) at 0, then markers, each one or more `FF` fill bytes and a marker
  byte. `01` and `D0` to `D7` stand alone; any other has a 2-byte big-endian length of at least 2
  that must end inside the file. SOF is `C0`–`C3`, `C5`–`C7`, `C9`–`CB`, or `CD`–`CF` (not `C4`,
  `C8`, `CC`): length at least 8; height then width, 2 bytes each, both at least 1 (a height of 0
  is `unsupported-media`). The walk stops at the first SOF. SOS (`DA`) or EOI (`D9`) before a SOF,
  a length below 2, or a segment past the end is `invalid-media`.
- **PH3** EXIF: the first APP1 before the SOF whose body starts `Exif\0\0`; then `II` with 42
  little-endian or `MM` with 42 big-endian; IFD0's offset and every one of its 12-byte entries must
  lie inside the segment; tag `0x0112` with type SHORT and count 1 gives a value. Values 1 to 8 are
  the orientation; a missing tag is 1; anything else (another byte order mark, an offset outside,
  another type or count, a value 0 or above 8) is 1 with `photo-orientation-unreadable`. Only
  IFD0 is read: no next IFD, no sub-IFD, so no offset is followed twice. An XMP APP1 is skipped.
- **PH4** PNG: the signature, then a chunk of length 13 and type `IHDR` at byte 8; width and
  height 1 to 2³¹ − 1; else `invalid-media`. Orientation 1. The CRC is not checked.
- **PH5** `mimeType` is `image/jpeg` or `image/png`.
- **PH6** No regular expression, no recursion, no allocation sized by a header field; every index
  is checked against the bytes held before it is read.

##### G. The fingerprint (FP)

- **FP1** With `C` = 1 048 576 and `S` the reader's size, the sampled bytes are the union of the
  first, middle, and last `C` bytes, each byte once, in file order: for `S ≤ 3C` the whole file; for
  `S > 3C` the three disjoint ranges `[0, C)`, `[m, m + C)`, and `[S − C, S)` with
  `m = floor((S − C) / 2)`. (At `S = 3C` both readings give the whole file; at `3C + 1`, `m = C`.)
- **FP2** `fp1-<S>-<hex>`: `S` in decimal without leading zeros; `hex` the 64 lower-case digits of
  one SHA-256, `crypto.subtle.digest('SHA-256', …)`, over the sampled bytes concatenated, nothing
  else (no size, no separator). It matches `core`'s fingerprint pattern.
- **FP3** Reads only sampled bytes, in reads of at most `C`; at most 3 MiB held plus one copy.
- **FP4** The result depends only on `S` and the sampled bytes, not on read order or timing.
- **FP5** No `crypto.subtle` (an insecure context) is an environment fault and throws; the apps'
  origins are secure contexts (Phase 6's renderer is cross-origin isolated, which needs one).
- **Vectors** (T1): `S = 0` gives `fp1-0-e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`;
  the bytes `abc` give `fp1-3-ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`
  (FIPS 180-2's vectors); 4 MiB of zero bytes give `fp1-4194304-` and the SHA-256 of 3 MiB of zero
  bytes, which C1 computes with `head -c 3145728 /dev/zero | sha256sum` and pins with that command
  beside it.

##### H. Rotation, flip, and G8 (RT)

- **RT1** `rotation` is `getRotation()`, which Mediabunny documents as "the clockwise rotation in
  degrees by which the track's frames should be rotated", stored as is (a `Rotation` turns
  clockwise, Phase 2 Q2.13); a value other than 0, 90, 180, or 270 is `invalid-media`.
- **RT2** `getFlip()` true keeps RT1's rotation and adds `video-flip-dropped` (Q3.9): the picture
  may appear mirrored; schema version 1 has no place for the flip.
- **RT3** G8, in Chrome (C6): for `video-rotated-90`, the probe in a worker answers 90; a `<video>`
  element playing it reports `videoWidth × videoHeight` 180 × 320; and its frame at time 0, drawn
  on a canvas, matches the first frame decoded by Mediabunny and turned by the probed rotation
  clockwise (mean absolute difference per channel below 8, and below half of the same frame turned
  counter-clockwise), and each quadrant colour lies where the spec's own restatement of a
  clockwise quarter turn puts it. If Chrome draws the video unrotated, C6 stops and reports.
- **RT4** G8 on a real file (U): the same test without the quadrant part, skipped with a reason
  unless `MOVIEMAKER_PHONE_VIDEO` names a local portrait video recorded on a phone; the user runs
  it once (the Samsung SM-G990B or any phone), the file is not committed, and the stage's *Result*
  records the outcome. The user may waive it, and then G8 is recorded as checked against the
  generator's file and Chrome only.

##### I. Fixture media and the generator (FX)

- **FX1** One generator, in the playground's source under `apps/playground/src/media-fixtures/`:
  `generate.ts` (frames drawn with `fixture-patterns.ts`, so a frame's ring colour numbers it;
  encoded by Mediabunny's `Output` with WebCodecs), `exif.ts` (an APP1 writer: TIFF header and an
  IFD0 with one Orientation entry, inserted after SOI), and `mp4-flip.ts` (sets the video track's
  `tkhd` matrix to a horizontal flip, found by walking `moov`, `trak`, `tkhd` boxes, not by a byte
  search). A hook, `moviemakerPlayground.generateFixtureMedia()`, imports it on demand and resolves
  to `{ name, made, base64 }[]`. *(As built, 2026-12-07: no `mp4-flip.ts`. Mediabunny's `Output`
  writes the rotation and the flip into the track header from the track's metadata, and the
  generator reads every file back with Mediabunny and checks them before writing it; `exif.ts`
  also strips the APP2 ICC profile Chrome's JPEG encoder embeds (`6b6e628`), and has a test of
  its own, `exif.test.ts`.)*
- **FX2** It runs only through `pnpm fixtures:media` (root and playground script; Playwright
  project `media-generate`, spec `tests/media/generate.spec.ts`, Google Chrome), which writes each
  fixture to `packages/media/src/fixtures/<name>.fixture.ts` and the registry
  `packages/media/src/fixtures/index.ts`. It fails unless Chrome's `VideoEncoder` accepts H.264
  and its `AudioEncoder` AAC, so it runs on Windows or macOS, never in CI (Linux Chrome has no AAC
  encoder), and never inside `pnpm test:golden`. *(As built, `6b6e628`: the project
  `media-generate` lives in a configuration of its own, `apps/playground/playwright.fixtures.config.ts`,
  and `fixtures:media` is `playwright test -c playwright.fixtures.config.ts`, so no run of
  `playwright.config.ts`, a bare `playwright test` included, can rewrite the committed fixtures;
  in `031f658` the project sat in `playwright.config.ts`, and a bare run executed it, the review's
  hard finding.)*
- **FX3** The set (budget: at most 1 MB a module and 5 MB in all, Q3.4; expected well under
  0.5 MB):

| Name | Content | For |
|---|---|---|
| `video-h264-aac` | MP4: H.264 Baseline 320 × 180, 60 frames at 30000/1001, frame-numbered; AAC-LC 48 kHz stereo tone | MP4 with audio; FR's 1001 rule; stage 3.3's frame-numbered seek fixture |
| `video-h264` | MP4: H.264 320 × 180, 50 frames at 25/1, no audio | MP4 without audio; an integer frame rate |
| `video-rotated-90` | MP4: H.264 320 × 180, 30 frames at 30/1, rotation 90, as a phone's portrait recording | the rotated video; G8 |
| `video-mirrored` | MP4: H.264 320 × 180, 15 frames at 30/1, `tkhd` matrix flipped horizontally | Q3.9 |
| `audio-aac` | MP4 audio only (`.m4a`): AAC-LC 44.1 kHz mono, 1 s | an audio asset |
| `photo-orientation-1` to `-8` | JPEG 64 × 48 from Chrome's encoder, EXIF Orientation 1 to 8; odd values little-endian (`II`), even big-endian (`MM`) | EXIF orientation |
| `photo-no-exif` | JPEG 48 × 64 without APP1 | orientation absent |
| `photo-png` | PNG 40 × 30 from Chrome's encoder | PNG |

- **FX4** A module starts with a comment naming the generator, the command, the date, Chrome's
  version, and the OS, and that the content is made in house from generated test patterns; it
  exports one `FixtureMedia` object, `{ name, made, base64 }`, where `made` lists what was asked
  (sizes, frame count and rate, rotation, flip, sample rate, channels, orientation). The registry
  exports the list, the type, and a `fixtureBytes` decoder. Only tests import fixtures, as `core`'s
  stored project files. The PNG comes from Chrome's encoder, not the golden harness's codec as
  Q3.4's detail suggested, so one generator makes every fixture.
- **FX5** `.gitattributes` marks `packages/media/src/fixtures/*.fixture.ts` binary (Q3.4);
  Prettier still checks them, so C4 runs `pnpm format` after generating.
- **FX6** Expected metadata in tests comes from `made`, except codec strings: `videoCodec` is
  `avc1.` and 6 hexadecimal digits beginning `42` (Baseline was asked), an AAC track `mp4a.40.2`.
  `video-h264-aac`'s duration is 2 002 000 µs; a different value stops C5 for a report.
- **FX7** `range-fixture.bin` (G7) stays; the fixtures do not replace it.

##### J. Tests (T)

- **T1** `src/fingerprint.test.ts`: the vectors of *G*; files built by a local virtual
  `MediaAccess` whose byte `i` is `(31·i + (i >>> 13)) mod 256`, at `S` = `C − 1`, `C`, `3C − 1`,
  `3C`, `3C + 1`, `3C + 2`, `4C`, and 1 GiB + 7, against a test-local oracle that builds the
  sampled bytes by its own loop; the 1 GiB file reads exactly 3 MiB, no read above `C`; a reader
  answering in reverse order gives the same fingerprint; abort before and during; a read failure.
  The virtual `MediaAccess` (the memory fakes cannot hold 1 GiB) passes `mediaAccessContract` in
  the same file, the one exception to "no fakes of their own" (test instructions, *Platform
  tests*; P records it).
- **T2** `src/photo-header.test.ts`: synthetic headers from local builders (`jpeg(...segments)`,
  `png(width, height)`), not the generator's writer: every SOF marker against `C4`, `C8`, `CC`;
  fill bytes; standalone markers; SOS or EOI before SOF; a length below 2; a segment past the end;
  EXIF `II` and `MM`, tag absent, wrong type or count, values 0, 9, and 65 535, IFD0 or an entry
  outside the segment, XMP before EXIF; PNG with a wrong IHDR length or type and widths 0 and 2³¹;
  the caps (SOF at 1 MiB + 1, 1 025 segments); every truncation of each synthetic header; 5 000
  seeded mutations (a mulberry32 written in the test: flips, insertions, deletions, truncations):
  none throws, each resolves ok, `unsupported-media`, or `invalid-media`, with at most 1 MiB read
  and no read above 64 KiB.
- **T3** `src/container.test.ts` and `src/frame-rate.test.ts`: the mapping over a fake of
  `media`'s own container interface (NaN, infinite, zero, and negative durations; rotation 45;
  flip; pixel aspect 4:3; codec null for video and for audio; sample rate 0; a thrown non-`Error`;
  an abort mid-call; a `PlatformUsageError`), `dispose` called once on every path; FR as a table
  (24, 25, 30, 50, 60, 24000/1001, 30000/1001, 60000/1001, 12.5, 7000/1001, null).
- **T4** `src/probe-asset.test.ts`: every fixture through `createMemoryFiles` and
  `createFakeMediaAccess` from `@moviemaker/platform/testing`, with the real Mediabunny: the
  expected `ProbedAsset` from `made`; PI5's `validateProject` check; `video-mirrored`'s diagnostic;
  each video truncated to half and to 1 KiB, and 64 seeded random bytes, resolve
  `invalid-media` or `unsupported-media` without throwing; an aborted signal reads nothing; an
  abort during the probe resolves `aborted` and leaves no reader open; a missing location is
  `read-failed` with `readFailure.code` `not-found`.
- **T5** `src/fixtures/fixtures.test.ts`: every module registered once, names unique and
  kebab-case, every `base64` decodes, at most 990 000 characters each and 4 950 000 together.
- **T6** Chrome, `apps/playground/tests/media/media.spec.ts` (project `media`): an environment line
  (Chrome's version; `VideoDecoder.isConfigSupported` for `video-h264-aac`'s codec, recorded for
  stage 3.3); each fixture probed in a dedicated worker (`media-check.worker.ts`) from OPFS
  through the browser `MediaAccess`, after the page wrote its bytes through `AppPaths`, equal to a
  table the spec restates; RT3; RT4, skipped with its reason unless the variable is set. The spec
  reads each fixture module by path with `node:fs` and takes the text between `base64: '` and the
  next `'` (a string search, no regular expression).

##### K. Lint, scripts, and the gate (LN)

- **LN1** `allowedImports.media` gains `'mediabunny'`; `packages/media/package.json` declares it
  (the current release at install, recorded, as `zod` in `core`).
- **LN2** The playground declares `@moviemaker/media` (workspace) and `mediabunny` (the same
  range) and references `packages/media` in its tsconfig; `apps.playground.source` gains
  `'mediabunny'` (Q3.17), and `specs` gains `media: ['@playwright/test', 'node:fs', 'node:path']`.
- **LN3** `package-boundary.test.ts`: `mediabunny` refused in the source and tests of `core`,
  `platform`, `fonts`, `engine`, `audio`, `app-state`, and `ui-kit`, and in `tests/golden/`,
  `tests/platform/`, and `tests/media/`; accepted in `media`'s source and tests and the
  playground's source; `tests/media/` accepts `node:fs` and `node:path` and refuses `node:zlib`,
  `vitest`, and `react`. `workspace-configuration.test.ts`'s fixture tables follow.
- **LN4** `playwright.config.ts`: project `media` (`testDir: './tests/media'`, `testIgnore:
  'generate.spec.ts'`, `use: { channel: 'chrome' }`) and `media-generate` (`testMatch:
  'generate.spec.ts'`, the same channel). The playground's `test:golden` becomes
  `playwright test --project chromium --project platform --project media` (Q3.18);
  `fixtures:media` is `playwright test --project media-generate`. *(As built, `6b6e628`:
  `playwright.config.ts` has `chromium`, `platform`, and `media` only; `media-generate` is the one
  project of `playwright.fixtures.config.ts`, which `fixtures:media` names with `-c`; lint's
  playground `configs` table gains `playwright.fixtures.config`, and `tsconfig.node.json` includes
  it; see FX2.)*
- **LN5** CI (`.github/workflows/ci.yml`): before the golden step,
  `pnpm --filter @moviemaker/playground exec playwright install --with-deps chrome` (Q3.8).

##### L. Sessions

Each Coder session ends with its own checks, scoped to what it touched, and a local commit
(`Phase 3 stage 3.2 Cn: …`); none pushes. Every session runs `pnpm typecheck`, `pnpm lint`, and
`pnpm format:check` (run `pnpm format` first). New comments carry no rule tag or question number.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 | **Committed (`7caea6e`).** Result model, types of *B*, fingerprint; stage 3.1's two test titles (below) | `packages/media/src/{index,result,fingerprint}.ts`, `src/{index,fingerprint}.test.ts`; `packages/platform/src/testing/writer-contract.ts`, `packages/platform/src/browser/opfs.test.ts` (titles only) | `pnpm exec vitest run --project media` and `--project platform` | — |
| C2 | **Committed (`30c4197`).** Photo header reader | `packages/media/src/photo-header.ts`, `src/photo-header.test.ts` | `--project media` | C1 |
| C3 | **Committed (`b9d10ad`).** Install Mediabunny; registration and lint (*K* LN1 to LN3) | `packages/media/package.json`, `apps/playground/package.json` (dependencies), `apps/playground/tsconfig.json`, `eslint.config.js`, `tools/lint/{package-boundary,workspace-configuration}.test.ts`, `pnpm-lock.yaml` | `--project lint-rules`; a report of the name, version, licence, dependencies, and install scripts of `mediabunny` and the two `@types` packages from their installed `package.json`; stop on anything but MPL-2.0 and MIT, another dependency, or an install script | C2; Q3.16 and Q3.17 (approved) |
| C4 | **Committed (`ddd7548`; no `mp4-flip.ts`, `exif.test.ts` added; the generator's project moved to `playwright.fixtures.config.ts` in `6b6e628`).** Generator; run it; commit the fixtures | `apps/playground/src/media-fixtures/{generate,exif,mp4-flip}.ts`, `apps/playground/src/main.tsx`, `apps/playground/playwright.config.ts` (`media-generate`), `apps/playground/package.json` and root `package.json` (`fixtures:media`), `apps/playground/tests/media/generate.spec.ts`, `packages/media/src/fixtures/{*.fixture.ts,index.ts,fixtures.test.ts}`, `.gitattributes` | `playwright install chrome` once; `pnpm fixtures:media`; `--project media`; the fixture sizes reported | C3 |
| C5 | **Committed (`77d69f0`).** Mediabunny seam, container probe, frame rate, `probeAsset` | `packages/media/src/{mediabunny-input,container,frame-rate,probe-asset}.ts`, their tests, `src/index.ts` | `--project media` | C4 |
| C6 | **Committed (`031f658`; `media-check-shared.ts` added; remediation `6b6e628`).** Playground media check, G8, Chrome spec, scripts, CI; **the full gate** | `apps/playground/src/{media-check,media-check.worker}.ts`, `apps/playground/src/media-fixtures/rotation-check.ts`, `apps/playground/src/main.tsx`, `apps/playground/tests/media/media.spec.ts`, `apps/playground/playwright.config.ts` (`media`), `apps/playground/package.json` (`test:golden`), `.github/workflows/ci.yml` | All six gate commands (AGENTS.md *Definition of done*) with what they printed; one headed run of the three projects with `--workers=2` | C5; Q3.18 (approved) |
| U | **Done (2026-12-07): passed** (*Result*, *The phone check (U), run 2026-12-07*). The user: G8 on a phone video (RT4) | — | `MOVIEMAKER_PHONE_VIDEO=<path> pnpm --filter @moviemaker/playground exec playwright test --project media -g phone` | C6 |
| R | **Done (fresh clones of `031f658` and `6b6e628`).** Reviewer: fresh clone of C6's commit | — | `pnpm install`, `playwright install chrome`, the six gate commands; at least 15 mutations, each killed (FP's middle offset ±1 and `3C` boundary, a size in the hash input; PH's SOF set, byte order, default orientation, a cap off by one; FR's 1001 rule and reduction; RT1 negated; RT2's diagnostic dropped; MB5's dispose; PI3's order; the audio MIME rule); 50 000 seeded mutations of the photo fixtures and crafted MP4s (truncated `moov`, box sizes beyond the file, a `tkhd` with a rotation of 45) resolve without throwing or hanging; LN3's attacks by hand | C6 |
| P | **Done 2026-12-07** (the closing check after U: *Result*, *Closing*). Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§4 allowlists; §9 *Probe* and *Fingerprint* rows: the sampling of FP1 and the result model; §14.2), `docs/moviemaker-glossary.md` (*Diagnostic* also covers probing), `.github/instructions/tests.instructions.md` (*Media tests*: fixtures, generator, the Chrome project, the virtual reader), `AGENTS.md` (DoD step 4, *Environment*: Chrome), the roadmap, this document | R, U |

C1 also takes stage 3.1's cosmetic follow-up (Q3.15), in a commit of its own before its media
work: the test titles *abort removes everything written* in
`packages/platform/src/testing/writer-contract.ts` and *removes everything on abort, idempotently,
and then throws closed* in `packages/platform/src/browser/opfs.test.ts` are reworded to say that
the abort happens before any close (titles only, no assertion changed); checks
`pnpm exec vitest run --project platform`. No spec names either case (searched 2026-12-06), so the
platform spec's counts and skip pairs do not change; C6's full gate covers it.

C1 and C2 need nothing open. C3 to C6 touch shared files one after another; since 2026-12-06
Q3.16 to Q3.18 are answered, so each waits only for the session before it. *(2026-12-06, at
`7caea6e`:)* C1 put the two test titles in the same commit as its media work, not a commit of its
own, and added `src/result.test.ts`, which its file list did not name; neither changes an
assertion or another session's files.
C6 owns the definition-of-done gate; the Reviewer's run is the independent check.

##### M. Shared files (hotspots)

- `eslint.config.js`, `tools/lint/*.test.ts`, `pnpm-lock.yaml`, `packages/media/package.json`:
  C3 only. `apps/playground/package.json`: C3 (dependencies), C4 (`fixtures:media`), C6
  (`test:golden`), in order.
- `apps/playground/playwright.config.ts` and `src/main.tsx`: C4, then C6. *(The remediation
  `6b6e628` added `apps/playground/playwright.fixtures.config.ts`, `tsconfig.node.json`, and a
  lint `configs` key.)*
- `packages/media/src/index.ts`: C1, then C5. `packages/media/src/fixtures/`: C4 only (and the
  generator thereafter).
- Root `package.json` and `.gitattributes`: C4. `.github/workflows/ci.yml`: C6.
- `packages/platform/src/`: C1's two test titles only; nothing else in stage 3.2 touches
  `platform`.
- The architecture, the glossary, the test instructions, and `AGENTS.md`: P only.

##### N. Exit criteria added by the plan

- `media`'s root adds exactly *B*; only `src/mediabunny-input.ts` imports `mediabunny`; the probe
  code is worker-safe (PI6) and runs in a dedicated worker in Chrome.
- Every fixture of *I* probes to its expected metadata in Node and in Chrome, and every successful
  probe makes an `Asset` that `validateProject` accepts; `video-mirrored` carries
  `video-flip-dropped` (Q3.9).
- The fingerprint vectors and boundary sizes of T1 hold, and a 1 GiB file reads exactly 3 MiB.
- The photo header reader's caps hold and no malformed input makes it throw (T2).
- G8: RT3 passes in Chrome; RT4 has been run by the user, or the user waived it.
- The fixtures are generated in house, within the budget, marked binary, with their provenance.
- Mediabunny's version, licence, dependencies, and install scripts are recorded from the installed
  metadata, as are those of the two `@types` packages.
- Lint holds LN3's cases; `pnpm test:golden` runs the `media` project; the gate is reported.

##### O. Edge cases and known limits

- PNG `eXIf` is not read (PH4). If Chrome's `createImageBitmap` applies it, the decoded picture and
  the stored orientation disagree; stage 3.3 checks.
- A video track whose first timestamp is not 0, or an edit list: the duration is the end of the
  last frame (MB4); how source time maps to frames is stage 3.3's.
- Audio longer than the video in a video asset: the asset's duration is the video's.
- A cover picture in an MP3 is not a video track: the file is audio.
- HEIC, WebP, GIF, and anything else: `unsupported-media` (HEIC through `ImageConverter`, Phase 8).
- A file that changes while probed: `read-failed` with `changed` (MA4).
- Two files with equal sampled bytes and size share a fingerprint (ADR-0005's accepted risk);
  `core` refuses two assets with one fingerprint, so importing the second is the first again
  (Phase 6 stage 6.3's plan).
- Non-square pixels: coded sizes are stored and the picture may look stretched; schema version 1
  has no pixel aspect.

##### P. Not in stage 3.2

Decoding and the frame source (3.3); `canDecode` and the capability profile (3.4); probe and
fingerprint as jobs, caches, thumbnails (3.5); the browser's location key (Phase 5 stage 5.1);
relink (Phase 8); replacing `range-fixture.bin` (G7).

#### Result (2026-12-07; Complete 2026-12-07)

**What landed** in `7caea6e` (C1), `30c4197` (C2), `b9d10ad` (C3), `ddd7548` (C4), `77d69f0` (C5),
and `031f658` (C6), with the review's remediation `6b6e628`; the plan's documents are `6c27cdf`
and `d223a3a`. C1 to C5 carry 2026-12-06, C6 and the remediation 2026-12-07. None is pushed.
Differences from the plan and details it left open:

- **C1, the result model and the fingerprint** (`result.ts`, `fingerprint.ts`). *B*'s types; the
  root exports `PACKAGE_NAME`, `probeAsset`, and *B*'s seven types, nothing else (read at
  `6b6e628`). `sampledRanges(size)` gives FP1's ranges, a file of at most 3 MiB as consecutive
  reads of at most 1 MiB; `fingerprintReader` issues the reads together, places each at its
  offset, and hashes once. Stage 3.1's two test titles went into the same commit, and
  `result.test.ts` is beyond the file list (*L*).
- **C2, the photo header reader** (`photo-header.ts`). As PH: blocks of at most 64 KiB
  (`PHOTO_READ_BLOCK_BYTES`), nothing read at or past 1 MiB (`PHOTO_SCAN_BYTES`), at most 1 024
  segments, offsets only moving forward through reads that never overlap (4 KiB read-ahead).
  `photo-header.test.ts` (752 lines) has T2's cases and 5 000 seeded mutations.
- **C3, the install** (read by the Planner from the installed `package.json` files at
  `6b6e628`): `mediabunny` 1.66.5, MPL-2.0, in `packages/media` and `apps/playground` (`^1.66.5`);
  its two dependencies `@types/dom-webcodecs` 0.1.13, MIT, no dependency, and
  `@types/dom-mediacapture-transform` 0.1.12, MIT, which depends on `@types/dom-webcodecs`; no
  install or prepare script in any of the three (Q3.16). Lint as LN1 to LN3: `allowedImports.media`
  gains `mediabunny`, the playground's `source` gains it, and `specs.media` allows
  `@playwright/test`, `node:fs`, and `node:path`. In the playground only
  `src/media-fixtures/generate.ts` and `rotation-check.ts` import `mediabunny` (Q3.17's
  convention, searched).
- **C4, the generator and the fixtures.** `generate.ts` and `exif.ts` under
  `apps/playground/src/media-fixtures/`, with `exif.test.ts` (not in *I*); **no `mp4-flip.ts`**
  (FX1's annotation). H.264 is encoded with `hardwareAcceleration: 'prefer-software'` and the
  MP4's creation time left out, so four runs gave the same bytes (the Coder's check). The fifteen
  fixtures of FX3, as planned, are modules `packages/media/src/fixtures/<name>.fixture.ts` with the
  registry `index.ts` (`FIXTURE_MEDIA`, `FixtureMedia`, `fixtureBytes`), marked binary in
  `.gitattributes`. Each header names the generator, the command, the date, Chrome
  158.0.8127.89, and Win32, and says the content is generated test patterns and tones. Sizes
  (Q3.4: at most 1 MB a module, 5 MB in all): 136 740 decoded bytes at `ddd7548`; at `6b6e628`,
  after the ICC strip, 132 474 decoded bytes in 183 933 bytes of modules, the largest
  `video-h264-aac.fixture.ts` at 79 292 bytes (58 991 decoded; measured by the Planner).
- **C5, the seam and the probe.** `mediabunny-input.ts`, the one importer in `media`: a
  `CustomSource` with the `network` prefetch profile and an 8 MiB cache, the formats `MP4`,
  `QTFF`, `MATROSKA`, `WEBM`, `MP3`, `WAVE`, `ADTS`, `FLAC`, and `OGG` (MB3's constant names in
  1.66.5); `container.ts` (`media`'s own `OpenContainer` interface, *C*'s mapping, MB6's errors);
  `frame-rate.ts` (FR); `probe-asset.ts`. The four diagnostics are *B*'s. **Phase 2 G8:**
  Mediabunny's `getRotation()` is clockwise degrees, as `core`'s `Rotation`, so the value is
  stored as is (RT1); C6 confirmed it in Chrome.
- **C6, Chrome.** The hook `moviemakerPlayground.media` (`media-check.ts`: `storeMedia` writes
  bytes to the `data` store through `AppPaths`, `probeMedia` probes on the page or in
  `media-check.worker.ts`, `checkVideoTurn`, `canDecode`) and `media-check-shared.ts` (not in
  *I*; the probe run that page and worker share, counting opens, closes, and bytes read);
  `media-fixtures/rotation-check.ts` (RT3). `playwright.config.ts` gains the project `media`
  (`tests/media`, `testIgnore: 'generate.spec.ts'`, channel `chrome`); `test:golden` names
  `chromium`, `platform`, and `media`; CI installs Chrome with `--with-deps` before the browser
  step. `media.spec.ts` has 24 tests: the fifteen modules registered and probed in both places;
  the environment line (Chrome's version, `VideoDecoder.isConfigSupported` for the H.264
  fixture); one per fixture (15), the page and the worker giving the expected result and the
  fingerprint of its bytes; the eight EXIF orientations; a photo with 8 MiB behind its header,
  fingerprinted from its first, middle, and last mebibyte and read no further; truncated files a
  typed failure in both places; a missing location `read-failed` with `not-found`; an abort
  before and during the probe; RT3; and RT4, skipped unless `MOVIEMAKER_PHONE_VIDEO` is set. T6
  asked for the worker, RT3, and RT4; the page runs and the four failure and size tests are
  beyond it.
- **RT3, Phase 2 G8 in Chrome** (158.0.8127.89, Windows): `video-rotated-90` probes 90 in a
  worker; a `<video>` element reports 180 × 320 for its 320 × 180 coded frame; the frame Chrome
  draws differs from Mediabunny's first frame turned clockwise by a mean of 3.63 per channel and
  from the counter-clockwise turn by 92.1; every quadrant colour lies where a clockwise quarter
  turn puts it. Mediabunny, `core`, and Chrome agree: a rotation turns clockwise, and nothing is
  converted.

**Gate.** The Coder at `6b6e628`: `pnpm install`, `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm build` exit 0; `pnpm test` 74 files, 7 115 tests;
`pnpm test:golden` 132 tests (90 golden-frame, 18 platform, 24 media): 131 passed, 1 skipped (the
phone case), headless, the `media` project on Google Chrome 158.0.8127.89; headed with
`--workers=2`, the same counts. The Reviewer re-ran the gate in **fresh clones of `031f658` and
`6b6e628`**: every command exit 0, the same counts. The Planner ran no build or test; it read the
files and ran the searches named here.

**Review.** Round 1, on `031f658`, found one hard violation: the generator's project
`media-generate` sat in `playwright.config.ts`, so a bare `playwright test` rewrote the committed
fixtures. Its other findings: the nine JPEG fixtures carried the sRGB ICC profile (Google Inc.
2016) that Chrome's encoder embeds, third-party data in files that claim to be made in house; an
abort during a read could be reported `read-failed`, because `mapError` asked for a read error
before the signal; and `fingerprintReader` found a missing `crypto.subtle` only after its reads
(FP5). Mutations: 8 of `media`'s code, then 5 and 3, all killed; *R* asked for at least 15. The
report the Planner received does not give *R*'s 50 000 seeded mutations or LN3's attacks by hand.

**Remediation** (`6b6e628`, 2026-12-07): the generator moved to its own configuration (FX2's and
LN4's annotations), with a lint case for it; `exif.ts` strips every APP2 `ICC_PROFILE` segment and
the nine JPEGs were regenerated (each module about 630 bytes smaller); `mapError` checks the
signal before read errors; `fingerprintReader` throws on a missing `crypto.subtle` before it
reads; and `main.tsx` loads the media hook and the generator on demand, which shrank the
playground's index chunk from 763 kB to 308 kB. After it, the review found no hard violation.

**Exit criteria, checked on disk at `6b6e628`** (the Planner read files and ran searches, no build
or test):

- The fixtures (H.264 MP4 with and without audio, the rotated video, JPEGs with EXIF orientation,
  the PNG) probe to the expected metadata: `probe-asset.test.ts` in Node and `media.spec.ts` on the
  page and in a worker, run by the gates above. Held.
- Files under 3 MiB fingerprint correctly, with short and overlapping ranges: `sampledRanges` and
  `fingerprint.test.ts` at `C − 1`, `C`, `3C − 1`, `3C`, `3C + 1`, and above. Held.
- *N*: the root adds exactly *B*; only `mediabunny-input.ts` imports `mediabunny` in `media`; no
  `document`, `window`, `fetch`, timer, `Blob`, or WebCodecs name in `media`'s non-test source,
  and the probe runs in a dedicated worker in Chrome. Held.
- *N*: every fixture probes in Node and in Chrome; `probe-asset.test.ts` builds an `Asset` with
  `addAssets` and checks `validateProject`; `video-mirrored` carries `video-flip-dropped`. Held.
- *N*: T1's vectors and boundary sizes, and the 1 GiB file reading exactly 3 MiB
  (`fingerprint.test.ts`, whose virtual `MediaAccess` also passes `mediaAccessContract`). Held.
- *N*: the photo reader's caps and no throw on malformed input (T2, 5 000 seeded mutations). Held.
- *N*: G8: RT3 passes in Chrome. Held. RT4 was open at `6b6e628`; the user ran it on 2026-12-07
  and it passed (*The phone check (U), run 2026-12-07*, and *Closing*, below). Held.
- *N*: fixtures made in house, within the budget, marked binary, with their provenance (the ICC
  profile stripped). Held.
- *N*: Mediabunny's and the two `@types` packages' versions, licences, dependencies, and install
  scripts recorded (C3 above). Held.
- *N*: LN3's lint cases (`package-boundary.test.ts`); `pnpm test:golden` runs `media`; the gate is
  reported. Held.

So every criterion but RT4 held at `6b6e628`; RT4 passed on 2026-12-07, and stage 3.2 is
**Complete (2026-12-07)** (*Closing*).

**Deviations, in one list:** no `mp4-flip.ts`; `exif.test.ts` and `media-check-shared.ts` added;
the generator in `playwright.fixtures.config.ts`, run by `pnpm fixtures:media`
(`playwright test -c playwright.fixtures.config.ts`), so `test:golden` names its three projects
and a bare `playwright test` runs those three and never the generator; the ICC profile stripped
from the JPEGs; the media hook loaded on demand; the media spec's tests beyond T6 (above); C1's two
commits made one (*L*).

**Known gaps** (numbered after stage 3.1's G12; *proposed* placements, Q3.19). *(Resolved
2026-12-07: the user accepted every placement as proposed and G14 as intended (Q3.19). Written
into their closing stages: G13, G16, and G19 in stage 3.3's criteria; G15 in stage 3.5's; G18 in
[Phase 4](phase-4-audio.md) stage 4.1's; G23 in §7 with Phase 2's G31; G17 in §7, for the next
change that extends `photo-header.test.ts`; G14, G20, G21, and G22 closed as intended or known
limits, G22's regeneration rule and G18's tolerance already in the test instructions, *Media
tests*. G23: pushed on 2026-12-07; CI's result is awaited from the user, §6. *(2026-12-08: G23
closed: every CI run of the commits pushed up to `5f07b41` is green, the user reports.)*)*

- **G13** (MB7) Mediabunny's MP4 reader reads the whole declared `moov` box in one read, so a file
  declaring a large `moov` gets one read of up to the file's size: memory is bounded by the file,
  not by the 8 MiB cache (MB7's "plus the reads in flight" allows it). *Proposed:* stage 3.3's
  plan, which extends the seam for decoding, caps a single container read in
  `mediabunny-input.ts` (a read above the cap answered as `unsupported-media`) with a crafted-file
  test, or records why not.
- **G14** (FR2) A measured rate of exactly 29.97 gives no frame rate: 30000/1001 lies 2.997 × 10⁻⁵
  away, just above the tolerance 10⁻⁶ × 29.97. *Proposed:* intended; a real 30000/1001 track
  measures within the tolerance, and an absent rate means variable or unknown (architecture §5.2).
  The user confirms (Q3.19).
- **G15** (FP5) `fingerprintReader` checks `crypto.subtle` before its own reads, but `probeAsset`
  probes before it fingerprints, so in an insecure context a probe reads the header first and then
  throws. *Proposed:* stage 3.5's plan, which runs probe and fingerprint as jobs, checks the
  environment once before any job reads.
- **G16** Test titles carry tags: *G8 on a phone video* (Phase 2's G8, which reads as this phase's
  G8) and *(FP1)*-style rule names. *Proposed:* rule names stay (test instructions, *Unit test
  style*); the next change to `media.spec.ts` writes *Phase 2 G8* or drops the tag, keeping the
  word `phone` that `-g phone` selects.
- **G17** `photo-header.test.ts` is 752 lines. *Proposed:* split by format (JPEG, EXIF, PNG, caps
  and mutations) when next extended.
- **G18** The audio durations are checked within 100 ms: AAC pads to whole frames and adds
  priming, so a probed duration is not the duration asked for. *Proposed:* a known limit;
  Phase 4 stage 4.1 (audio preparation) decides how priming and padding are trimmed.
- **G19** `OpenContainer.dispose` runs twice after an abort (the signal's listener and the
  `finally`); harmless, since Mediabunny's `dispose` is idempotent, and the interface says it must
  be, but no test pins it. *Proposed:* stage 3.3, which extends the seam, adds the case.
- **G20** The fixture modules carry two dates: 2026-12-06 (the videos, the audio, the PNG) and
  2026-12-07 (the nine JPEGs, regenerated after the ICC strip). *Proposed:* accept; each date is
  when its file was made.
- **G21** Lint allows `mediabunny` in every file of `media`; only `mediabunny-input.ts` importing
  it (MB1) is a review convention, as Zod's in `core` (architecture §4). *Proposed:* a known limit
  kept by review.
- **G22** The fixtures depend on the encoder Chrome had when they were made. The bytes were
  reproducible over four runs on one machine and Chrome version (software H.264, no creation
  time); a later Chrome may encode differently. *Proposed:* a known limit: tests take their
  expectations from `made`, not the bytes, and a regeneration is a deliberate change whose report
  lists every module rewritten.
- **G23** *(Closed 2026-12-08: the commits up to `5f07b41` were pushed and the user reports every
  CI run green, the `media` project on CI's Linux Chrome included; §6, §7.)* CI's Linux Chrome
  has not run the `media` project: nothing is pushed. *Proposed:* the Planner records the first CI run after the user's next push, with Phase 2's G31 (§7); a failure
  stops for the user.

**The phone check (U).** Needs `pnpm install`, Google Chrome
(`pnpm --filter @moviemaker/playground exec playwright install chrome`, once), and port 4173 free.
Record a short portrait video (3 to 10 s, under about 50 MB) on a phone held upright, H.264 if the
camera offers it (on Samsung, *High efficiency video* off); copy it outside the repository; never
commit it. Then, from the repository root, in Git Bash:

```bash
cd /c/git/easy-movie-maker
MOVIEMAKER_PHONE_VIDEO='C:/Users/<you>/Videos/phone.mp4' \
PLAYWRIGHT_JSON_OUTPUT_FILE='C:/Users/<you>/phone-check.json' \
pnpm --filter @moviemaker/playground exec playwright test --project media -g phone --reporter=list,json
```

or in PowerShell:

```powershell
cd C:\git\easy-movie-maker
$env:MOVIEMAKER_PHONE_VIDEO = 'C:\Users\<you>\Videos\phone.mp4'
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = "$HOME\phone-check.json"
pnpm --filter @moviemaker/playground exec playwright test --project media -g phone --reporter=list,json
Remove-Item Env:MOVIEMAKER_PHONE_VIDEO, Env:PLAYWRIGHT_JSON_OUTPUT_FILE
```

Use an absolute path: the command runs in `apps/playground`. `1 skipped` means the variable was
not seen. Send back: the last lines the terminal printed (passed or failed, and any error);
`phone-check.json`, or at least its annotation `phone video` (the probed metadata and the
clockwise difference); the phone model, Android version, and camera app; and whether HEVC was
on. A failure with no picture on an HEVC file is a Chrome codec limit on Windows, not a rotation
result: record again in H.264. The user may instead waive U, and G8 is then recorded as checked
against the generator's file and Chrome only (RT4).

**The phone check (U), run 2026-12-07: passed.** The user ran the Git Bash command above
(`--project media -g phone --reporter=list,json`) on Google Chrome 158, with
`MOVIEMAKER_PHONE_VIDEO` naming a video recorded on a Samsung Galaxy S21 FE 5G (SM-G990B/DS),
Android 16: 1 passed, 0 skipped, 0 unexpected; the test took 4.8 s (the run 16.7 s, the web
server included). Whether *High efficiency video* was on is not known and does not matter: the
file is H.264. The camera app was not reported. The annotation `phone video` (read by the Planner
from the JSON report): `video/mp4`, duration 6 431 144 µs, coded 1920 × 1080, rotation 90, video
`avc1.640028` (H.264 High, level 4.0), audio `mp4a.40.2` (AAC-LC) at 48 000 Hz, 2 channels;
clockwise difference 0. So the stored frame is landscape with a clockwise quarter turn, a portrait
recording: the probe in a worker answered 90; the `<video>` element reported the swapped size,
portrait (both asserted by the spec); and the frame Chrome draws matched Mediabunny's first frame
turned clockwise with a mean difference of 0 per channel (threshold 8, and below half the
counter-clockwise difference, which the spec asserts and the annotation does not record). The
video lies outside the repository and is not committed (`git status` clean at `df17153`). RT4
holds on a real recording: Phase 2 G8 is confirmed on a phone's file as well as on the
generator's, and nothing is converted.

**Closing (2026-12-07).** RT4, the one criterion open at `6b6e628`, passed (above). Only
documents changed between `6b6e628` and `df17153` (`git diff --stat`: the architecture, the
glossary, the test and architecture-docs instructions, `AGENTS.md`, the roadmap, and this
document), so the on-disk checks above hold at `df17153`. Every exit criterion, *N*'s included,
holds: **stage 3.2 is Complete (2026-12-07).** Nothing else is outstanding. Q3.19 (where G13 to
G23 close, and whether G14 is intended) is still open with the user and blocks nothing: none of
those gaps is a criterion of this stage, and each is proposed for a later stage's plan or as a
known limit. Nothing is pushed, so CI's Linux Chrome has not run the `media` project (G23).
*(2026-12-08: it has since run green on CI; G23 closed, §6.)*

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
  - *Added 2026-12-06 (stage 3.1 G6, Q3.14):* `apps/playground/src/platform-check-shared.ts`
    (over 750 lines at `a511a6c`) is split into modules of one suite or helper group each before
    this stage adds to the playground's checks; the platform spec's counts do not change.
  - *Added 2026-12-07 (stage 3.2 G13, Q3.19):* no single container read exceeds a cap in
    `mediabunny-input.ts`; a file whose declared `moov` (or any one read Mediabunny asks for) is
    larger is `unsupported-media`, checked with a crafted file that reads nothing above the cap.
  - *Added 2026-12-07 (stage 3.2 G19, Q3.19):* a test pins that the real `openContainer`'s
    `dispose` may run twice (the abort listener and the `finally`) without throwing.
  - *Added 2026-12-07 (stage 3.2 G16, Q3.19):* the phone case in `media.spec.ts` is titled
    *Phase 2 G8* or without a gap tag, keeping the word `phone`.
  - *Added 2026-12-07 with the plan below:* the criteria of *O. Exit criteria added by the plan*.

#### Plan (2026-12-07): accepted (Q3.20 to Q3.22, 2026-12-07; Q3.23 and Q3.24, 2026-12-08); implemented (C1 to C9, `e5b542c` to `374e6d8`; remediation RM `349ec81`)

Drafted by the Planner on 2026-12-07 from architecture §4, §8.2 (*Frame source*, *Texture
size*), §9, §13.5; ADR-0002, ADR-0005, ADR-0006; Phase 2's handoff (*What Phase 2 gives Phases 3
to 5*); `engine`'s `source/frame-source.ts` and `source/source-textures.ts` as built (a resolve to
`undefined` is reason `none`, a rejection `error`; the engine awaits every request with no
timeout; `maxSize` is `largestSize(backend.limits)`, the texture limit); stage 3.2's code
(`mediabunny-input.ts`, `container.ts`, `photo-header.ts`, the fixtures and their `made`); the
playground's `engine.worker.ts`, `fixture-source.ts`, `fixtures.ts`, `app.tsx`, `media-check*.ts`;
`eslint.config.js`'s rows for `media` and the playground. Checked on 2026-12-07 against
Mediabunny's guide (*Media sinks*: sinks are stateless, `getSample` and the `samples` iterator
decode internally, an iterator holds its decoder until it ends or `return` is called,
`EncodedPacketSink.getKeyPacket` with `metadataOnly`; *Packets and samples*: timestamps in
seconds, `toVideoFrame()` gives a frame closed separately from the sample, a sample carries
`rotation` and `flip` with `setRotation` and `setFlip`) and MDN's `createImageBitmap`
(`imageOrientation: 'from-image'` the default since Chrome 112, `resizeWidth`, `resizeHeight`,
`resizeQuality`; available in workers). Rule tags (FS, RS, PD, VD, PC, ST, WK, PL, BM, T, LN) are
for this plan and its tests' titles; new code comments carry none.

##### A. Summary

`media`'s root gains `createMediaFrameSource(access, options)`, which implements the engine's
`FrameSource` structurally, without importing `engine`, and runs in the engine worker. A request's
`media.source` is a `MediaAccess` location. A photo is read whole (bounded, Q3.20), decoded by
`createImageBitmap` upright and no larger than `maxSize`, and handed over. A video is decoded
through Mediabunny's `VideoSampleSink` in the one Mediabunny file: a pool of at most two slots
(Q3.3), each one asset's reader, input, and one open sample iterator (one WebCodecs decoder), with
a few frames cached each side of the last one returned. Sequential requests advance the iterator;
a jump re-seeks from the key frame at or before the time. Every frame handed out is a new object
the engine owns; media closes every frame it keeps, exactly once. Every request settles, by a
timeout the pool owns. The playground's worker routes `fixture:` sources to its drawn fixtures
(golden frames unchanged) and every other source to `media`, and the playground plays a plan of
the committed fixture media stored in OPFS. No dependency, entry point, platform interface,
schema change, or lint change; the numbers are provisional until a benchmark (BM) has measured
them (Q3.22).

##### B. Public interface (FS)

The whole addition to `@moviemaker/media`'s root; stage 3.2's exports stay as they are.

```ts
// ===== @moviemaker/media: packages/media/src/index.ts (root), stage 3.3 additions =====
import type { AssetId, Fingerprint, Micros, ResolvedMedia } from '@moviemaker/core';
import type { MediaAccess } from '@moviemaker/platform';

/** The engine's FrameRequest, restated: media does not import engine (architecture §4). */
export type MediaFrameRequest =
  | { readonly kind: 'photo'; readonly assetId: AssetId; readonly fingerprint: Fingerprint;
      readonly media: ResolvedMedia; readonly maxSize: number }
  | { readonly kind: 'video'; readonly assetId: AssetId; readonly fingerprint: Fingerprint;
      readonly media: ResolvedMedia; readonly sourceTime: Micros; readonly maxSize: number };

/** A photo upright; a video frame as coded, with no rotation or flip of its own. The caller owns it. */
export type MediaFrame = VideoFrame | ImageBitmap;

export type FrameSourceDiagnosticCode =
  | 'source-missing'             // MediaAccess answered not-found or permission-denied
  | 'source-changed'             // the size differs from the fingerprint's, or MediaAccess answered changed
  | 'source-unreadable'          // any other read failure
  | 'unsupported-media'          // not a JPEG, PNG, or container with a video track; a read above the cap (G13)
  | 'invalid-media'
  | 'video-codec-unsupported'    // no WebCodecs, or VideoDecoder.isConfigSupported says no
  | 'photo-too-large'            // above photoMaxBytes or photoMaxPixels
  | 'photo-orientation-mismatch' // the decoded size disagrees with the header's orientation
  | 'decode-failed'
  | 'decode-timeout';

export interface FrameSourceDiagnostic {
  readonly code: FrameSourceDiagnosticCode;
  readonly assetId: AssetId;
  readonly fingerprint: Fingerprint;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

/** Provisional until the benchmark (BM, Q3.22). Final since 2026-12-08 (Q3.23). */
export interface FrameSourceTuning {
  readonly framesBehind: number;     // 2
  readonly framesAhead: number;      // 2
  readonly cacheBytes: number;       // 64 MiB over all slots; a soft cap since 349ec81 (PC4, Q3.25)
  readonly requestTimeoutMs: number; // 10 000
  readonly photoMaxBytes: number;    // 64 MiB
  readonly photoMaxPixels: number;   // 100 000 000
}
export const FRAME_SOURCE_TUNING: FrameSourceTuning;
/** One per transition layer (Q3.3); stage 3.4's capability profile passes its own. */
export const DEFAULT_MAX_DECODERS = 2;

export interface MediaFrameSourceOptions {
  readonly maxDecoders?: number;
  /** A further limit on a photo's longer side, such as export size × the largest Pan & Zoom factor. */
  readonly photoMaxSize?: number;
  readonly onDiagnostic?: (diagnostic: FrameSourceDiagnostic) => void;
  /** Tests and the benchmark; an app passes none. */
  readonly tuning?: Partial<FrameSourceTuning>;
}

export interface FrameSourceStats {
  readonly decoders: number;     // open sample iterators, each one WebCodecs decoder
  readonly openReaders: number;
  readonly cachedFrames: number;
  readonly cachedBytes: number;  // estimate: displayWidth × displayHeight × 1.5 per frame
  readonly pending: number;      // requests not yet settled
  readonly handedOut: number;    // frames given to callers since creation
}

export interface MediaFrameSource {
  frame(request: MediaFrameRequest): Promise<MediaFrame | undefined>;
  stats(): FrameSourceStats;
  /** Idempotent: settles every pending request, closes every frame, decoder, and reader it holds. */
  dispose(): void;
}

export function createMediaFrameSource(
  access: MediaAccess,
  options?: MediaFrameSourceOptions,
): MediaFrameSource;
```

- **FS1** `MediaFrameSource` is assignable to `engine`'s `FrameSource`, and `engine`'s
  `FrameRequest` and `MediaFrameRequest` are each assignable to the other. A method's parameter is
  checked bivariantly, so the passing of the source to `startEngineWorker` alone does not prove
  it: a playground unit test asserts both directions (T5). `media` never imports `engine`.
- **FS2** Every frame handed out is a new object the caller owns and closes; `media` keeps none of
  them (a cached video frame goes out as its `clone()`).
- **FS3** After `dispose`, `frame` resolves `undefined` at once and reads nothing; `stats()` is all
  zeros except `handedOut`.
- **FS4** The root adds exactly *B*; `probeAsset`'s behaviour changes only by G13 (VD10).

##### C. Resolving a request (RS)

- **RS1** `media.source` is a `MediaAccess` location, opened as it is (the playground's
  `opfs:data/…`; Phase 5 stage 5.1 and Phase 6 decide what `app-state` puts there). `media.variant`
  only enters the key. The key is `[fingerprint, variant, source]`, the engine's photo key.
- **RS2** After `open`, the reader's size must equal the size in the fingerprint
  (`fp1-<size>-…`); otherwise `source-changed` and `undefined`. Nothing is hashed at decode time
  (ADR-0005's fingerprint is checked at import and relink).
- **RS3** The request's `kind` decides the path. A photo request on content that is not a JPEG or
  PNG by its first bytes (stage 3.2 PI4), or a video request on a file with no primary video
  track, is `unsupported-media`.

##### D. Photo decode (PD)

- **PD1** Open, RS2, then `readPhotoHeader` (stage 3.2's reader, at most 1 MiB): format, coded
  size, orientation. A file above `photoMaxBytes`, or a coded size above `photoMaxPixels`, is
  `photo-too-large`, and nothing more is read.
- **PD2** The file is then read whole (Q3.20), in reads of at most 8 MiB into one buffer of
  exactly its size, and the reader is closed before decoding. This is the one place media holds a
  whole file, bounded by `photoMaxBytes`.
- **PD3** The oriented size swaps width and height for orientations 5 to 8. With `L` the smaller of
  `maxSize` and `photoMaxSize`, a picture whose longer oriented side exceeds `L` is resized so
  that side is `L` and the other is `max(1, round(other × L / longer))`: the engine's clamp rule
  (architecture §8.2), restated in a table that the test copies from `engine`'s clamp cases.
- **PD4** `createImageBitmap(new Blob([bytes], { type }), { imageOrientation: 'from-image',
  premultiplyAlpha: 'none', resizeWidth, resizeHeight, resizeQuality: 'high' })`, the resize keys
  only when PD3 resizes; `none` because the engine uploads without premultiplying. The buffer is
  dropped after the call.
- **PD5** The bitmap's size must be PD3's; otherwise it is closed, and the answer is
  `photo-orientation-mismatch` and `undefined`. This catches Chrome applying an orientation the
  header did not store, such as a PNG `eXIf` (stage 3.2 *O*). If Chrome turns out to apply
  `resizeWidth` before the orientation, C6 records it and PD3 passes the coded order.
- **PD6** No photo cache (the engine keeps the texture) and no decoder slot. HEIC, WebP, GIF, and
  anything else are `unsupported-media`.

##### E. Video decode (VD)

- **VD1** The seam grows in `mediabunny-input.ts`, still the only file of `media` importing
  `mediabunny` (MB1): `openVideoFrames(reader, signal)` returns `media`'s own interface
  `VideoFrames` (new file `video-frames.ts`, types only): `canDecode()`, `keyTimeAtOrBefore(t)`
  (an `EncodedPacketSink` `getKeyPacket` with `metadataOnly`, in microseconds, or `undefined`),
  `cursor(t)` returning a `FrameCursor` (`next()` resolving a `DecodedFrame`, `{ frame: VideoFrame;
  timestamp: Micros }`, or `undefined` at the end; `close()`), and `dispose()`. A cursor is one
  `VideoSampleSink` `samples(t / 10⁶)` iterator, so one decoder; `close()` calls its `return`.
  Each sample gets `setRotation(0)` and `setFlip(false)` before `toVideoFrame()`, then is closed.
  Never `getSample` (a hidden decoder per call), never `CanvasSink`. The exact names of 1.66.5's
  types are recorded by C2, as C3 of stage 3.2 did.
- **VD2** Timestamps are `Math.round(sample.timestamp × 10⁶)`, media's own rounding. For a request
  at `t`, the answer is frame `k` with `ts_k ≤ t < ts_{k+1}` in presentation order; before the
  first frame, the first; from the last frame's timestamp on, the last. A frame's own duration is
  not used (gaps and wrong durations exist). Times are the container's presentation times, origin
  Mediabunny's (the composition start), as the probed duration; a negative timestamp is never
  chosen, since `t ≥ 0` and a later frame starts at or before `t`.
- **VD3** A seek opens `cursor(t)`: Mediabunny starts at the key frame at or before `t` and yields
  from the sample containing `t`. Media then advances while the next frame's timestamp is at most
  `t`, closing each frame it passes, so a float rounding that starts one frame early is corrected.
  C6 confirms where Mediabunny starts on `video-h264-aac`.
- **VD4** Reuse: a slot of the key whose current frame `ts_c ≤ t` advances its cursor when no key
  frame lies in `(ts_c, t]` (`keyTimeAtOrBefore(t) ≤ ts_c`), else re-seeks; `t < ts_c` is answered
  from the cache or by a re-seek. Sequential playback therefore never re-seeks within a GOP.
  *(2026-12-08, the review of `374e6d8`, finding VD4: this did not hold for large frames. With
  PC4's hard budget, a slot's 32 MiB share held fewer 4K frames than a running cursor needs, so
  `trim` evicted the frame ahead and dropped the cursor, and sequential playback re-seeked every
  second frame (30 cursors for 60 frames; at 8K, 60). Since `349ec81` the budget is a soft cap
  with a floor (PC4), and 60 sequential frames open one cursor at 1080p, 4K, and 8K.)*
- **VD5** A frame whose display size's longer side exceeds `maxSize` is drawn onto an
  `OffscreenCanvas` of PD3's size and handed out as `new VideoFrame(canvas, { timestamp })`, so the
  engine's downscale stays unused (Phase 2 G7). Sizes are `displayWidth` and `displayHeight`, as
  the engine's `frameSize`.
- **VD6** A frame handed out has `rotation` 0 or absent and `flip` false or absent (the engine
  refuses one with its own, architecture §8.2); C6 checks it on `video-rotated-90` and, in U, on
  the phone video.
- **VD7** Before a key's first cursor, `canDecode()` (Mediabunny's check through
  `VideoDecoder.isConfigSupported`); false, or no `VideoDecoder`, is `video-codec-unsupported`,
  remembered for the key until `dispose`: no further open, no decode loop. Stage 3.4 moves the
  check into the capability profile.
- **VD8** The decoder's hardware preference is Mediabunny's default; it is not an option.
- **VD9** Ownership: every `VideoFrame` a cursor yields belongs to its slot until it is handed out
  as a clone (FS2), and is closed exactly once: when passed over, evicted from the cache, or when
  the slot is torn down by eviction, timeout, failure, or `dispose`.
- **VD10** G13: `CustomSource.read` refuses a range longer than `CONTAINER_READ_MAX_BYTES` (64 MiB,
  provisional) by throwing a private error that `container.ts` maps to `unsupported-media` naming
  the cap (MB6 extended), for probe and decode alike. G19: a test calls the real `dispose` twice.

##### F. Pool and cache (PC)

- **PC1** At most `maxDecoders` slots (default 2, Q3.3). A slot is one key's reader, Mediabunny
  input, sinks, at most one cursor, and its cache; `stats().decoders` counts cursors.
- **PC2** A video request takes the first that applies: (a) an idle slot of the key whose cache
  holds `t`, answered without decoding; (b) an idle slot of the key that VD4 may advance; (c) an
  idle slot of the key, re-seeking; (d) a free place, a new slot; (e) the least recently used idle
  slot, torn down and replaced; (f) all slots busy: a first-in, first-out queue. A slot serves one
  request at a time. Two layers of one asset in one frame take two slots.
- **PC3** A slot's cache holds up to `framesBehind` frames before its current frame, the current
  frame, and up to `framesAhead` decoded after it, each with the next frame's timestamp once known.
  A hit is a `t` inside an entry's `[ts_k, ts_{k+1})`. Frames ahead are decoded after the request
  is answered and before the slot's next request is served, so a prefetch never delays the request
  that caused it.
  *(As built, C9 and RM: the window is clamped first (`clampWindow`, *Result*, C9), so a slot
  holds at most 5 frames; while a cursor advances, `trimPassed(t)` closes the frames passed beyond
  `framesBehind` before the next one lands; and a prefetch stops when one more frame of the
  newest one's size would not fit the byte budget (`hasRoomAhead`), except that one frame ahead
  of the current one is always decoded.)*
- **PC4** `cachedBytes` over all slots stays at most `cacheBytes`: the farthest frame ahead goes
  first, then the oldest behind; the current frame always stays.
  *(2026-12-08, RM `349ec81`, after the review's finding VD4; accepted by the user on 2026-12-08,
  Q3.25. This no longer holds as written: the byte budget is a **soft cap with a floor**. Each slot's
  share is `cacheBytes / maxDecoders` (32 MiB with 2 decoders). Over it, `trim` evicts the frames
  behind first, oldest first, then the frames ahead beyond the first, farthest first, and only
  that drops the cursor; it never evicts the current frame or the first frame ahead, and a
  prefetch stops when one more frame would not fit. The Reviewer measured the real floor as three
  frames per slot, because the newest frame's end is known only once the next one is decoded:
  35.6 MiB a slot at 3840 × 2160 and 142.4 MiB at 7680 × 4320 (at the estimate of 1.5 bytes a
  pixel), so two slots hold about 71 MiB at 4K and 285 MiB at 8K against 64 MiB. At 1080p nothing
  changes: five frames take about 15 MiB a slot. The cache counts frames at their full decoded
  size; VD5's scaling to `maxSize` happens on the caller's copy.)*
- **PC5** Tearing a slot down closes its cursor, every cached frame, its input, and its reader.
- **PC6** Every number in *B*'s tuning, `DEFAULT_MAX_DECODERS`, and `CONTAINER_READ_MAX_BYTES` is
  provisional, marked so in one comment line, until the user accepts the benchmark's values
  (Q3.22).
  *(2026-12-08, Q3.23: the user accepted the values as they are; they are final, and C9 removes
  the "provisional" comment. A later change to one is a new question.)*

##### G. Settling and errors (ST)

- **ST1** Every `frame` call settles within `requestTimeoutMs` of the call, queue time included.
  On a timeout the slot is torn down (its signal disposes the input and cancels the reads) and the
  call rejects with `decode-timeout`.
- **ST2** Outcomes: a frame; `undefined` for `source-missing`, `source-changed`,
  `unsupported-media`, `video-codec-unsupported`, `photo-too-large`, `photo-orientation-mismatch`,
  and after `dispose`; a rejection with a `FrameSourceError` (an `Error` with the `code`) for
  `source-unreadable`, `invalid-media`, `decode-failed`, and `decode-timeout`. The engine reports
  `undefined` as `none` and a rejection as `error` (architecture §8.2). A `PlatformUsageError` or
  a bug in `media` rejects as it is.
- **ST3** `onDiagnostic` is called once per key and code for the source's life; a callback that
  throws does not change the outcome.
- **ST4** A `decode-failed` tears the slot down; after three in a row for one key, the key rejects
  with `decode-failed` at once, opening nothing, until `dispose`.
- **ST5** `dispose` resolves pending calls `undefined`, tears every slot down, and clears every
  timer; no promise of `media`'s is left without a handler (no unhandled rejection).

##### H. Worker and capability (WK)

- **WK1** The frame source uses only ES, `AbortController`, timers, `Blob`, `createImageBitmap`,
  `OffscreenCanvas`, `VideoFrame`, the `MediaAccess` it is given, and WebCodecs through Mediabunny:
  no `document`, `window`, element, object URL, or `fetch`. It runs in a dedicated worker in every
  Chrome check.
- **WK2** Without `VideoDecoder` a video request is `video-codec-unsupported`; without
  `createImageBitmap` a photo request is `unsupported-media`. Node tests inject fakes for both.
- **WK3** `probeAsset` keeps PI6; it decodes nothing.

##### I. What "the playground plays a fixture plan" means (PL)

*(Accepted by the user on 2026-12-07, Q3.21: PL1 is what the criterion means.)* The criterion comes before the preview clock (Phase 4 stage 4.4) and the playback controller
(Phase 5 stage 5.2), so it means:

- **PL1** In Chrome, the playground shows a plan of the committed fixture media, stored in OPFS
  through `AppPaths`, and the engine worker draws it through `renderFrame` with frames from
  `media`'s frame source: captures at fixed times show the expected pictures (T7), the scrubber
  renders any time, and a **Play** button steps `t` by 33 333 µs, posting the next `render` only
  after the previous `frame-ready` or `frame-skipped`, to the end. Play has no clock and drops
  nothing, so it adds no pattern Phase 4 or 5 must undo; it exercises sequential decoding, which
  the scrubber does not. Chosen over a timer-driven loop, which would invent a clock and a
  dropping policy before stage 4.4.
- **PL2** `engine.worker.ts` passes a small router (`src/frame-source-router.ts`): a source
  starting `fixture:` goes to `fixture-source.ts` (the golden frames stay as they are), any other
  to `createMediaFrameSource(createBrowserMediaAccess())`, whose diagnostics go to the console.
  No message is added to the engine protocol.
- **PL3** The plan: the media hook gains `loadMediaPlan(locations)`, which probes each location
  (stage 3.2's page probe), builds a project with `core`'s commands from a table in
  `src/media-plan.ts` (`photo-orientation-6`, a crossfade, `video-h264-aac`, `video-rotated-90`,
  `photo-png`), compiles it with `resolveAsset` giving `{ variant: 'original', source: location }`,
  and adds it to the fixture list as `media-plan`.

##### J. Benchmark (BM)

- **BM1** `apps/playground/tests/media/decode-benchmark.spec.ts`, skipped with its reason unless
  `MOVIEMAKER_DECODE_BENCHMARK=1`, so not part of any gate (every ordinary run reports one more
  skipped test). It runs headed on Windows on the Intel GPU, and on the NVIDIA GPU if available.
  *(As built, `acee967`: the spec runs only through its own configuration,
  `apps/playground/playwright.benchmark.config.ts` (project `media-benchmark`, Google Chrome,
  headed, one worker, the variable set by the configuration), with `pnpm benchmark:media`; the
  `media` project ignores it, so an ordinary run reports no extra skipped test. Run on the Intel
  GPU only (*Result*, G24).)*
- **BM2** Material: a 1920 × 1080 H.264 video, 30/1, 10 s, a key frame every 2 s, encoded in
  memory in Chrome by `src/media-fixtures/bench-video.ts` (Mediabunny's `Output` and WebCodecs,
  never committed), and the phone video when `MOVIEMAKER_PHONE_VIDEO` is set.
- **BM3** For `maxDecoders` 1, 2, 3 and (`framesBehind`, `framesAhead`) (0, 0), (2, 2), (4, 4):
  300 sequential frames (milliseconds per frame, median and 95th percentile); 50 seeded random
  seeks (same); a scrub of 300 requests jittering 1 to 5 frames around a moving point (hit rate,
  95th percentile); two assets interleaved, as a transition asks (1 and 2 decoders); peak
  `decoders`, `cachedFrames`, `cachedBytes`; and Play on a plan of the 1080p video, frames per
  second. The output is one JSON annotation.
  *(Refined in `a18140b`, the matrix run: `maxDecoders` 1 and 2; windows (0, 0), (1, 1), (2, 2),
  (3, 3), (4, 4); a 64 MiB cache; each setting one discarded warm-up and 3 repetitions pooled; a
  scenario given up after 3 failed requests; peak held frames (decoder outputs, cache clones, and
  scaled frames not yet closed) counted beside the stats; Play with the source's defaults. Dropped:
  3 decoders (an earlier run showed no difference from 2) and a 256 MiB cache row. Output:
  `test-results/decode-benchmark.md` and `.json` and the annotation.)*
- **BM4** The Planner records the table in *Result*; the user fixes the numbers (Q3.22), and only
  then do the constants change.
  *(2026-12-08: the table is recorded and the user fixed the numbers (Q3.23): unchanged, with a
  window clamp added in C9; *Result*, *Values fixed*.)*

##### K. Tests (T)

- **T1** Node, `src/mediabunny-input.test.ts` (new): G13, a crafted MP4 (`ftyp`, then a `moov`
  declaring 1 GiB) in a virtual reader: the probe resolves `unsupported-media` and no read
  exceeds the cap; G19, the real `dispose` twice, no throw, later reads `aborted`; the key frame
  and packet timestamps of `video-h264-aac` through `keyTimeAtOrBefore` (no decoder needed), frame
  `k` at `round(k × 1 001 000 / 30)` µs.
- **T2** Node, over a fake `VideoFrames` whose frames count `close` and `clone`:
  `src/frame-select.test.ts` (VD2 to VD4 as a table: each boundary ±1 µs, a first frame after 0,
  negative timestamps, gaps, a key frame inside and outside `(ts_c, t]`), `src/frame-cache.test.ts`
  (PC3, PC4, eviction order), `src/decoder-pool.test.ts` (PC1, PC2, the queue, `maxDecoders` 1 to
  3; never more cursors than slots).
- **T3** Node, `src/photo-frame.test.ts` with a fake `createImageBitmap`: PD1's caps (no read past
  the header), PD2's reads (the header, then the whole file once, none above 8 MiB), PD3's table
  for orientations 1 to 8 and limits, PD5's mismatch closing the bitmap.
- **T4** Node, `src/frame-source.test.ts`: RS and ST over fakes with Vitest's fake timers: size
  mismatch, missing location, timeout with queue time, `dispose` settling everything, ST4's three
  failures, diagnostics once, stats; 2 000 seeded requests over three assets with `maxDecoders`
  2, checking after each that `decoders ≤ 2` and `cachedBytes ≤ cacheBytes`, and after `dispose`
  that every fake frame was closed exactly once and every call settled.
  *(2026-12-08: `cachedBytes ≤ cacheBytes` holds for the fakes' small frames; for frames of
  which three exceed a slot's share, PC4's floor holds instead, pinned by the cases RM added to
  `frame-cache.test.ts` and `frame-select.test.ts`.)*
- **T5** Playground unit tests: `src/frame-source-compat.test.ts` (FS1 both ways, with
  `expectTypeOf`) and `src/frame-source-router.test.ts` (PL2's routing).
- **T6** Chrome, `tests/media/decode.spec.ts` (project `media`), the frame source driven directly
  in a dedicated worker (`src/decode-check.worker.ts`, hook in `src/decode-check.ts`), each frame
  drawn to an `OffscreenCanvas`, read back, and closed by the check, which counts:
  every frame `k` of `video-h264-aac` and `video-h264` at `ts_k`, `ts_k + 1`, the middle, and
  `ts_{k+1} − 1`, in order and in seeded random order, identified by its ring (the step from the
  ring interior's mean, each channel within 3 of the step's colour); `video-rotated-90` handed out
  320 × 180 with VD6; the eight orientations, `photo-no-exif`, and `photo-png` upright, colour
  regions where the EXIF transform puts them (mean absolute difference below 8), and a small
  `maxSize` honoured for a photo and a video frame; a PNG with an `eXIf` orientation 6 built in
  the spec (its own CRC-32), whose outcome is recorded and must satisfy PD5; 2 000 seeded scrub
  requests over two videos with stats bounded every 100, all zeros after `dispose`, and frames
  handed out equal to frames closed; live `VideoDecoder`s (the global wrapped in the worker before
  `media` loads) never above `maxDecoders`, 0 after `dispose`; a missing location, a truncated
  video, a wrong fingerprint size, and a 1 ms timeout each giving its outcome and leaving no
  decoder open; and the phone case (U), skipped unless `MOVIEMAKER_PHONE_VIDEO` is set.
- **T7** Chrome, `tests/media/playback.spec.ts`: the fixtures stored, `loadMediaPlan`, then
  captures through the engine at times inside each clip and in the crossfade: the photo upright,
  the video's ring step at its time, the rotated video turned clockwise, regions compared within
  12 per channel; Play to the end with every render `frame-ready` and no `source-unavailable`.
- **T8** No media-backed golden reference. Decoded H.264 colours depend on the decoder and its
  colour conversion (hardware or software, Windows or Linux), and JPEG decoding may differ by
  version; the golden tolerance (2 per channel) is for the renderer alone. T6 and T7 compare with
  values computed from `made` and the patterns, within the bounds above; a failure beyond them is
  reported, not widened.

##### L. Lint and registration (LN)

- **LN1** No new dependency, entry point, export condition, or allowlist entry: `media` already
  imports `core`, `platform`, and `mediabunny`; the playground source already allows `mediabunny`,
  used only under `src/media-fixtures/` (Q3.17's convention: `bench-video.ts` lives there);
  `tests/media/` already allows `@playwright/test`, `node:fs`, and `node:path`. `eslint.config.js`,
  `tools/lint/`, the package files, `pnpm-lock.yaml`, the Playwright configurations, and CI stay
  unchanged; a session that finds one of them must change stops and reports.
- **LN2** The `media` project picks up `decode.spec.ts`, `playback.spec.ts`, and
  `decode-benchmark.spec.ts` by its folder; its test counts change, recorded by C8 and in P.
  *(2026-12-07: C8 departed from LN1 and LN2 to give the benchmark its own configuration; *Result*,
  C8. Ratified by the user on 2026-12-08: the changes to the root and playground `package.json`,
  `playwright.config.ts`, `tsconfig.node.json`, `eslint.config.js`, and
  `tools/lint/package-boundary.test.ts` stand, because the benchmark runs for about 25 minutes,
  headed, and must stay out of the gate, which its own configuration
  (`playwright.benchmark.config.ts`, `pnpm benchmark:media`) does, as stage 3.2's fixture
  generator has `playwright.fixtures.config.ts` (Q3.18). LN1 holds for every other session.)*

##### M. Sessions

Each Coder session ends with its own checks and a local commit (`Phase 3 stage 3.3 Cn: …`); none
pushes. Every session runs `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` (after
`pnpm format`). New comments carry no rule tag or question number. Sessions are kept small: a
session that runs long commits what holds and reports.

| Session | Content | Files | Checks | Needs | Status (2026-12-08) |
|---|---|---|---|---|---|
| C1 | G6: split `platform-check-shared.ts` into modules of one suite or helper group each | `apps/playground/src/platform-check-shared.ts` (removed or reduced), new `apps/playground/src/platform-check/*.ts`, `src/platform-check.ts`, `src/platform-check.worker.ts` | `pnpm --filter @moviemaker/playground exec playwright test --project platform`: 18 tests, the same titles, counts, and skip pairs | — | Done, `e5b542c` |
| C2 | The seam: VD1, VD10 (G13, G19), `video-frames.ts` | `packages/media/src/{mediabunny-input,container,video-frames}.ts`, `src/mediabunny-input.test.ts`, `src/probe-asset.test.ts` (G13 case) | `pnpm exec vitest run --project media`; 1.66.5's names recorded | — | Done, `e27736a` |
| C3 | Selection, cache, pool over `VideoFrames` (VD2 to VD4, VD9, PC) | `packages/media/src/{frame-select,frame-cache,decoder-pool}.ts` and tests | `--project media` | C2 | Done, `b9bdda1` |
| C4 | Photo decode (PD) | `packages/media/src/photo-frame.ts` and test | `--project media` | C2 (Q3.20 answered 2026-12-07) | Done, `96efbc5` |
| C5 | `createMediaFrameSource`, RS, ST, WK, the root exports | `packages/media/src/{frame-source,index}.ts`, `src/frame-source.test.ts`, `src/index.test.ts` | `--project media` | C3, C4 | Done, `0ad9f19` |
| C6 | Chrome decode check (T6), G16's title | `apps/playground/src/{decode-check,decode-check.worker}.ts`, `src/main.tsx` (the hook on demand), `tests/media/decode.spec.ts`, `tests/media/media.spec.ts` (the phone title only) | `pnpm exec vitest run --project playground`; `pnpm --filter @moviemaker/playground exec playwright test --project media` | C5 | Done, `0cce70f` |
| C7 | The playground plays (PL, T5, T7) | `apps/playground/src/{engine.worker,frame-source-router,media-plan,app}.ts(x)`, `src/frame-source-router.test.ts`, `src/frame-source-compat.test.ts`, `src/media-check.ts` (`loadMediaPlan`), `tests/media/playback.spec.ts` | as C6, plus `--project chromium` (the golden frames unchanged) | C6 | Done, `6c27a86` |
| C8 | Benchmark (BM) and **the full gate** | `apps/playground/src/media-fixtures/bench-video.ts`, `src/decode-check.ts` (the benchmark call), `tests/media/decode-benchmark.spec.ts` | All six gate commands (AGENTS.md *Definition of done*) with what they printed; one headed run of the three projects with `--workers=2`; one headed benchmark run with its JSON | C7 | Done (`acee967`, `4d6c0c4`, `a18140b`; the benchmark's table in *Result*); its gate ran at `a18140b`, headless and headed with `--workers=2` (173 browser tests, 2 skipped, in both), and the playback spec's mutations were killed; the final gate is RM's |
| C9 | *Accepted 2026-12-08 (Q3.23):* the accepted values in `frame-tuning.ts` with the "provisional" comment removed (PC6), and the window clamp (*Result*, *Values fixed*: one decoder never caches more than 5 frames, `framesBehind + framesAhead + 1 ≤ 5`, the larger side cut first, whatever `tuning` asks) with its unit tests at the boundary; the benchmark's windows end at the cap | `packages/media/src/frame-tuning.ts`, the file that applies the window (`frame-source.ts` or `frame-select.ts`), their tests, `apps/playground/tests/media/decode-benchmark.spec.ts` | `--project media`; the six gate commands | C8's gate, Q3.23 | Done, `add73e0` and `374e6d8` (2026-12-08) |
| RM | *Added 2026-12-08:* the remediation of the review's finding VD4 (*Result*): the byte budget a soft cap with a floor (PC4), a prefetch only while one more frame fits (`hasRoomAhead`), and `connect` closing the reader when `openVideoFrames` throws | `packages/media/src/{frame-cache,frame-select,frame-source}.ts` and their tests | The six gate commands | R of `374e6d8` | Done, `349ec81` (2026-12-08); the final gate, headless |
| U | Optional, the user: the phone video decoded (T6's phone case) and, if wished, benchmarked | — | `MOVIEMAKER_PHONE_VIDEO=<path> pnpm --filter @moviemaker/playground exec playwright test --project media -g phone` (both phone cases run: `media.spec.ts` and `decode.spec.ts`) | C8 | Not run (optional; blocks nothing) |
| R | Reviewer: fresh clone of C8's commit | — | `pnpm install`, `playwright install chrome`, the six gate commands; at least 15 mutations, each killed (VD2's `<` and `≤`; VD4's key test negated; a cache hit handing out the kept frame, not a clone; a passed-over frame left open; PC4's budget off by one frame; LRU made MRU; a timeout not tearing down; ST2's `undefined` and rejection swapped; RS2 removed; PD3's swap for 5 to 8 removed; PD5 removed; VD10's cap off by one; `dispose` leaving a timer; `maxDecoders` + 1; VD1's `setRotation(0)` removed); 2 000 seeded requests with random `dispose` resolve without hanging; only `mediabunny-input.ts` imports `mediabunny` in `media` (searched) | C8 | Done (2026-12-08): fresh clones of `374e6d8` (30 mutations, 29 killed; the hard finding VD4) and of `349ec81` (VD4 holds; 4 mutations, 3 killed); *Result* |
| P | Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§9: *Video decode* and *Image decode* from what landed, the *Probe* row's G13 sentence; the *I/O* row and the photo read were amended on 2026-12-07 for Q3.20; §14.2 the media level), `docs/moviemaker-glossary.md` (*Diagnostic* also covers the frame source), `.github/instructions/tests.instructions.md` (*Media tests*: decode specs, counts, the benchmark variable), `AGENTS.md` (DoD step 4 counts, *Environment*), the roadmap, this document | R; the user's choice of values (BM4, Q3.22) | Done 2026-12-08: BM4 and the values in `faacae2` and `704d353`; the exit criteria, *Result*, and the documents after RM in this change (*Result*, *Exit criteria checked on disk*) |

No session waits for an open question: Q3.20 to Q3.22 were answered on 2026-12-07. C4 needs
C2, and C5 to C8 follow it. C8 owns the
definition-of-done gate; the Reviewer's run is the independent check. *(2026-12-07: the proposed
C9 waits for Q3.23; if it runs, its gate is the final one and R checks its commit.)*
*(2026-12-08: Q3.23 accepted; C9 is under way, its gate is the final one, and R checks its
commit.)* *(2026-12-08, later: C9 landed; R's check of `374e6d8` found VD4, fixed by RM
`349ec81`, whose gate is the final one, headless; R re-checked `349ec81`. The headed run is at
`a18140b`.)* *(2026-12-08, later: a headed run at `349ec81` passed, *Result*, *Closing*.)*

##### N. Shared files (hotspots)

- `packages/media/src/index.ts`: C5 only. `mediabunny-input.ts` and `container.ts`: C2 only.
- `apps/playground/src/main.tsx`: C6. `src/media-check.ts`, `src/app.tsx`, `src/engine.worker.ts`:
  C7. `src/decode-check.ts`: C6, then C8. `tests/media/media.spec.ts`: C6, the phone title only.
- `eslint.config.js`, `tools/lint/`, every `package.json`, `pnpm-lock.yaml`,
  `playwright.config.ts`, `playwright.fixtures.config.ts`, `.github/workflows/ci.yml`, and
  `packages/media/src/fixtures/`: no session (LN1). *(2026-12-08: C8's changes to some of them,
  for the benchmark's configuration, ratified by the user; LN1's note.)*
- The architecture, the glossary, the test instructions, and `AGENTS.md`: P only.

##### O. Exit criteria added by the plan

- `media`'s root adds exactly *B*; FS1 holds both ways (T5); only `mediabunny-input.ts` imports
  `mediabunny` in `media`; the frame source runs in dedicated workers in Chrome (WK1).
- Every frame of `video-h264-aac` and `video-h264` is returned at its boundaries, in order and at
  random (T6).
- Every `VideoFrame` is closed: frames handed out equal frames closed (T6), every fake frame closed
  exactly once (T4); live decoders never exceed `maxDecoders` and are 0 after `dispose`; a 2 000
  request scrub keeps the stats bounded and ends at zero.
- Photos arrive upright for orientations 1 to 8, without EXIF, and as PNG; `maxSize` is honoured
  for photos and video frames; the PNG `eXIf` outcome is recorded and satisfies PD5.
- Every request settles: timeouts with queue time, `dispose`, no unhandled rejection (T4, T6).
- The playground plays the media plan (PL, T7), and the golden frames are unchanged.
- G6, G13, G16, and G19 are closed as their criteria say.
- The benchmark has run, its table is recorded, and the user has accepted the numbers (Q3.22).
  *(2026-12-08: the user accepted them, Q3.23.)*
- *Added 2026-12-08 (Q3.23):* whatever `tuning` asks, one decoder's cache never holds more than
  5 frames (`framesBehind + framesAhead + 1 ≤ 5`, the larger side cut first), pinned by unit tests
  at the boundary; the cap is internal to `media` (the root unchanged); the benchmark's windows
  end at it (C9).
  *(As built, `374e6d8`: `framesBehind + max(framesAhead, 1) + 1 ≤ 5`, because the cursor's first
  frame past `t` is held even with no window ahead; `MAX_CACHED_FRAMES_PER_DECODER` and
  `clampWindow` live in `frame-tuning.ts`, outside the root.)*
- The gate is reported, headless and headed.
  *(2026-12-08: headless at `349ec81`, the final code; headed at `a18140b` only, before C9 and RM,
  which change the selector and the cache that the decode specs drive on the hardware decoder. A
  headed run at `349ec81` or later closes it.)* *(2026-12-08, later: closed by a headed run at
  `349ec81`, 171 passed and 2 skipped; *Result*, *Closing*.)*

##### P. Edge cases and known limits

- B-frames and open GOPs: Mediabunny yields presentation order; VD2 works on that order.
- Variable frame rate, gaps, and wrong durations: VD2 uses the next frame's timestamp.
- A first frame after 0 or an edit list: VD2's "before the first frame, the first".
- A key frame mislabelled in the file: the decode fails, `decode-failed`; `verifyKeyPackets` is not
  used (it costs a parse per packet).
- A file truncated inside its media data: frames before the cut decode, later ones are
  `decode-failed`.
- Coded sizes padded by the codec (1080 coded as 1088): sizes are display sizes (VD5).
- Non-square pixels: the frame's display size may differ from the stored coded size; schema
  version 1 stores none (stage 3.2 *O*).
- HEVC on Windows without the extension, or any codec Chrome refuses: `video-codec-unsupported`;
  intermediates are Phase 6 and 8.
- 10-bit and HDR: Chrome's conversion to 8-bit (architecture §8.6); not checked here.
- A context loss in the engine while a request waits: the engine closes what it gets; nothing for
  `media`.
- Two layers of one asset at different times: two slots (PC2), one decoder each.

##### Q. Not in stage 3.3

The capability profile and its diagnostics (3.4); probe, fingerprint, and thumbnails as jobs and
the disk caches (3.5); audio decoding (Phase 4); the preview clock (Phase 4 stage 4.4) and frame
dropping (Phase 5 stage 5.2); passing `photoMaxSize` from the export size (Phase 5); proxies and
intermediates (Phases 6 and 8); HEIC (Phase 8); the browser's location key (Phase 5 stage 5.1).

#### Result (2026-12-07; values fixed, C9, the review, and RM 2026-12-08; Complete 2026-12-08)

**What landed** in `e5b542c` (C1), `e27736a` (C2), `b9bdda1` (C3), `96efbc5` (C4), `0ad9f19`
(C5), `0cce70f` (C6), `6c27a86` (C7), and `acee967`, `4d6c0c4`, and `a18140b` (C8), all
2026-12-07; the plan's documents are `7e8526d` and `efa8ca1`. Then C9 (`add73e0`, `374e6d8`) and
the review's remediation RM (`349ec81`), 2026-12-08, with the documents `faacae2` and `704d353`.
None is pushed (`origin/main` is `d433620`). Read by the Planner from the commits and the code at
`a18140b`, and at `349ec81` for C9 and RM. Differences from the plan and details it left open:

- **C1, G6** (`e5b542c`). `platform-check-shared.ts` (772 lines) is removed; eight modules under
  `apps/playground/src/platform-check/` (`assertions`, `http-suite`, `interception`, `run`,
  `sandbox`, `storage-checks`, `storage-suite`, `types`) replace it, the largest `http-suite.ts`
  at 268 lines. The platform spec's 18 tests are the gate's to confirm.
- **C2, the seam** (`e27736a`). `mediabunny-input.ts` is still the only file of `media` importing
  `mediabunny` (searched at `a18140b`). `openVideoFrames(reader, signal)` returns `media`'s
  `VideoFrames` (`video-frames.ts`): `canDecode`, `keyTimeAtOrBefore` (an `EncodedPacketSink`
  `getKeyPacket` with `metadataOnly`), `cursor` (one `VideoSampleSink` `samples` iterator, so one
  decoder; each sample `setRotation(0)`, `setFlip(false)`, `toVideoFrame()`, then closed), and
  `dispose`; 1.66.5's names are `VideoSampleSink`, `EncodedPacketSink`, and `InputVideoTrack`.
  **G13:** `CustomSource.read` refuses a range longer than `CONTAINER_READ_MAX_BYTES` (64 MiB, in
  `container.ts`) as unsupported, mapped to `unsupported-media` naming the cap, for probe and
  decode alike. **G19:** the real `dispose` runs twice after an abort without throwing. Both are
  pinned in `mediabunny-input.test.ts` (a crafted `moov`, the cap's boundary); the plan's G13 case
  in `probe-asset.test.ts` went there and into `container.test.ts` instead.
- **C3, selection, cache, and pool** (`b9bdda1`). `frame-select.ts` (`createFrameSelector`: VD2
  to VD4 and VD9 over one video), `frame-cache.ts` (PC3, PC4), `decoder-pool.ts`
  (`createDecoderPool`: PC1, PC2, the queue). Beyond the file list: `frame-request-error.ts`, and
  `frame-tuning.ts`, which holds the provisional constants (PC6; *(2026-12-08: final, Q3.23;
  *Values fixed*)*): `FRAME_SOURCE_TUNING`
  (`framesBehind` 2, `framesAhead` 2, `cacheBytes` 64 MiB, `requestTimeoutMs` 10 000,
  `photoMaxBytes` 64 MiB, `photoMaxPixels` 100 000 000), `DEFAULT_MAX_DECODERS` 2,
  `CACHE_BYTES_PER_PIXEL` 1.5, and each slot's share of the byte budget, `cacheBytes` divided by
  `maxDecoders` (a soft cap since RM, PC4). `FrameSelector.frameAt` takes one call at a time per selector, as its interface
  comment says (G26).
- **C4, photos** (`96efbc5`). `photo-frame.ts`: `decodePhoto` (PD1 to PD6), `fitPhotoSize`
  (PD3), reads of at most `PHOTO_READ_CHUNK_BYTES` (8 MiB).
- **C5, the root API** (`0ad9f19`). `frame-source.ts`: `createMediaFrameSource(access, options)`
  over the pool, and `createFrameSourceWith` (injected dependencies, for the tests; not in the
  root); `frame-source-error.ts` (beyond the list: `FrameSourceError` and ST2's mapping). The root
  adds exactly *B* (read in `index.ts`): `createMediaFrameSource`, `DEFAULT_MAX_DECODERS`,
  `FRAME_SOURCE_TUNING`, and the types `FrameSourceDiagnostic`, `FrameSourceDiagnosticCode`,
  `FrameSourceStats`, `FrameSourceTuning`, `MediaFrame`, `MediaFrameRequest`, `MediaFrameSource`,
  and `MediaFrameSourceOptions`.
- **C6, Chrome decode specs** (`0cce70f`). `tests/media/decode.spec.ts` (T6) drives the source in
  `decode-check.worker.ts` through the hook `decode-check.ts`; beyond the list,
  `decode-check-shared.ts` (the run page and worker share) and `decode-instrument.ts` (wraps
  `VideoDecoder`, `VideoFrame`, and `createImageBitmap` to count live decoders and open and held
  frames). **G16:** the phone case is titled *Phase 2 G8 on a phone video*, keeping `phone`. With
  the playback spec, the `media` project now has 63 tests and 2 skipped on an ordinary run (the
  two phone cases), as the Coder reports; the gate confirms the count.
- **C7, the playground plays** (`6c27a86`). `frame-source-router.ts` (PL2; `countFrames` counts
  frames handed out and closed), `frame-source-compat.test.ts` (FS1 both ways, at the type level),
  `media-plan.ts` (PL3's `MEDIA_PLAN_TABLE`, the plan `media-plan`), `loadMediaPlan` in the media
  hook, the **Play** button (`play.ts`: `PLAY_STEP_US` 33 333, `nextPlayTime`, `startPlayAt`; PL1,
  Q3.21), and `tests/media/playback.spec.ts` (T7). Beyond the list: `engine-view.tsx`,
  `fixtures.ts`, `media-plan-store.ts`, `media-source-report.ts`, `play.test.ts`, and
  `media-plan.test.ts`.
- **C8, the benchmark** (`acee967`, `4d6c0c4`, `a18140b`). It runs in its own configuration,
  `playwright.benchmark.config.ts`, through `pnpm benchmark:media`, and is **not part of the
  gate** (BM1, annotated): the `media` project ignores `decode-benchmark.spec.ts`. The material is
  `src/media-fixtures/bench-video.ts`, the run `src/decode-benchmark*.ts` and its worker.
  `4d6c0c4` adds a stall guard (a scenario given up after 3 failed requests), truthful statistics,
  and one `frame-source.test.ts` case (a miss waiting on a prefetch pull that never settles times
  out, and the key recovers on a new slot); `a18140b` refines the matrix (BM3, annotated) and counts
  held frames. **Departure from LN1:** to give the benchmark its own configuration, `acee967`
  changed files LN1 kept unchanged, where a session that must change one "stops and reports": the
  root and playground `package.json` (the script `benchmark:media`), `playwright.config.ts` (the
  `media` project's `testIgnore`), `tsconfig.node.json`, `eslint.config.js` (the new
  configuration file may import `@playwright/test`), and `tools/lint/package-boundary.test.ts`
  (its cases). No dependency, entry point, or source allowlist entry was added. This document
  held no record of that departure being cleared with the user until **the user ratified it on
  2026-12-08**: the benchmark runs for about 25 minutes, headed, and must stay out of the gate,
  which a configuration of its own does, as stage 3.2's fixture generator has
  `playwright.fixtures.config.ts` (Q3.18); LN1's note records it.
- **C9, the clamp** (`add73e0`, `374e6d8`). `frame-tuning.ts` loses the "provisional" comment
  (PC6) and gains `MAX_CACHED_FRAMES_PER_DECODER` (5) and `clampWindow`: whole non-negative sides
  with `framesBehind + max(framesAhead, 1) + 1 ≤ 5`, the larger side cut first and
  `framesAhead` on a tie, so (3, 3) and (4, 4) become (2, 2), (0, 6) becomes (0, 4), and (4, 0)
  becomes (3, 0). `374e6d8` counts at least one frame ahead, because the cursor's first frame past
  `t` is held even with no window ahead, and adds `cache.trimPassed(t)`, which closes the passed
  frames beyond `framesBehind` while a cursor advances, so the cache never overshoots the cap.
  `createFrameSelector` applies the clamp; neither name is in the root (FS4). The benchmark's
  windows end at the cap.
- **The review of `374e6d8` (R)**, the Reviewer's fresh clone: the six gate commands exit 0;
  frame ownership and settling sound; 30 mutations, 29 killed, one surviving (M12, G35). **Hard
  finding VD4:** with the accepted 64 MiB over 2 decoders, a 4K frame (about 11.9 MiB estimated)
  made `trim` evict the frame ahead and drop the cursor, so sequential playback re-seeked every
  second frame: 30 cursors for 60 sequential frames, 60 at 8K (VD4's note).
- **RM, the remediation** (`349ec81`). The byte budget becomes a soft cap with a floor (PC4's
  note): the current frame and the first frame ahead are never evicted by it; over budget, `trim`
  evicts the frames behind first, oldest first, then the frames ahead beyond the first, farthest
  first (only that drops the cursor); a prefetch stops when one more frame would not fit
  (`hasRoomAhead`). At 1080p the behaviour is unchanged; 60 sequential frames now open 1 cursor at
  1080p, 4K, and 8K. Also, `connect` in `frame-source.ts` opens `openVideoFrames` inside its
  `try`, so a synchronous failure there closes the reader. The cache counts frames at their full
  decoded size: VD5's scaling to `maxSize` applies to the caller's copy only.
- **The review of `349ec81` (R)**, a second fresh clone: the six gate commands exit 0 with the
  same counts. VD4 holds: sequential requests open exactly 1 cursor at every size and budget
  tried; 7 200 random requests gave no wrong frame, at most 5 frames held, and no double close. 4
  mutations, 3 killed, one surviving (M3, G35). The playground part: no new dependency; `media`
  does not import `engine`; the lint attacks rejected as expected; FS1's type-level proof fails
  on a divergence; the playback mutations (a render posted without waiting, a step of 33 334, the
  router always drawing the fixture source, the media source not disposed) all killed; Play's
  166 steps over the 5 502 000 µs plan verified. The Reviewer measured the floor as three frames
  a slot (PC4's note).
- **The gate** (the Coder, at `349ec81`, the final one): `pnpm typecheck`, `pnpm lint`,
  `pnpm format:check`, and `pnpm build` exit 0; `pnpm test` 86 files, 7 409 tests;
  `pnpm test:golden` 173 tests, `chromium` 90, `platform` 18, and `media` 65, of which 171 passed
  and 2 skipped, the phone cases `media.spec.ts:409` and `decode.spec.ts:1133`. `media`'s 65 are
  `media.spec.ts` 24, `decode.spec.ts` 34, and `playback.spec.ts` 7 (counted by the Planner with
  `playwright test --list` at `349ec81`). Headed, with `--workers=2`, only at `a18140b`: the same
  counts, with the wake lock granted. Headed at `349ec81`: passed, 2026-12-08 (*Closing*).
- **PNG `eXIf` (PD5), recorded 2026-12-08** by the Planner, who ran only that case
  (`--project media -g "eXIf says"`, Google Chrome, headless, at `349ec81`): its outcome is
  `none` with `photo-orientation-mismatch`. Chrome applies the `eXIf` orientation 6 that the probe
  does not read, and the frame source refuses the photo rather than hand it out turned; PD5 holds.

**Benchmark result (BM4), run 2026-12-07** with `pnpm benchmark:media` (23.7 min), read by the
Planner from `apps/playground/test-results/decode-benchmark.md` (gitignored). Machine: Windows,
Google Chrome 158, 14 logical processors, 32 GiB; GPU ANGLE Intel(R) Graphics (0x7D41),
Direct3D11; `VideoDecoder.isConfigSupported` true for hardware and software. Material: a 1920 ×
1080 H.264 video (`avc1.640028`), 30 fps, 10 s (300 frames, 1.9 MiB), encoded in memory. Cache
64 MiB in every row; one discarded warm-up, then 3 repetitions pooled. Milliseconds, median / 95th
percentile; a hit is a request answered in at most 1 ms; held frames are decoder outputs, cache
clones, and scaled frames not yet closed, at their peak; failures are failed requests, all
`decode-timeout` (each after the 10 s timeout).

| Decoders | Window (behind, ahead) | Sequential (300) | Random seeks (50) | Scrub (300) | Scrub hits % | Two assets (300) | Peak decoders / cached / held frames / MiB | Failures |
|---|---|---|---|---|---|---|---|---|
| 1 | (0, 0) | 1.20 / 1.60 | 94.8 / 136.4 | 5.20 / 158.4 | 19 | 127.6 / 181.3 | 1 / 2 / 4 / 5.9 | 0 |
| 1 | (1, 1) | 0.90 / 1.50 | 100.8 / 147.9 | 4.10 / 154.1 | 24 | 123.4 / 181.2 | 1 / 3 / 5 / 8.9 | 0 |
| 1 | (2, 2) | 1.50 / 2.00 | 94.8 / 135.1 | 3.40 / 148.5 | 30 | 125.3 / 176.1 | 1 / 4 / 7 / 11.9 | 0 |
| 1 | (3, 3) | 1.30 / 2.10 | 111.3 / 164.0 | 72.9 / 10 013.3 | 6 | 122.5 / 173.9 | 1 / 5 / 7 / 14.8 | 6; scrub given up |
| 1 | (4, 4) | 1.70 / 10 015.1 | 160.0 / 10 007.9 | 57.4 / 10 017.8 | 8 | 122.0 / 178.8 | 1 / 6 / 7 / 17.8 | 9; sequential, random, scrub given up |
| 2 | (0, 0) | 1.30 / 1.80 | 99.7 / 145.7 | 5.80 / 163.7 | 18 | 0.20 / 1.30 | 2 / 4 / 10 / 11.9 | 0 |
| 2 | (1, 1) | 1.30 / 1.60 | 99.5 / 147.2 | 4.10 / 158.5 | 24 | 0.30 / 1.30 | 2 / 6 / 12 / 17.8 | 0 |
| 2 | (2, 2) | 1.20 / 1.60 | 95.6 / 144.9 | 3.90 / 153.0 | 30 | 0.40 / 1.80 | 2 / 9 / 14 / 26.7 | 0 |
| 2 | (3, 3) | 1.20 / 2.30 | 124.9 / 194.6 | 68.6 / 10 005.5 | 6 | 0.40 / 1.70 | 2 / 12 / 16 / 35.6 | 6; scrub given up |
| 2 | (4, 4) | 1.20 / 10 013.5 | 135.5 / 10 008.9 | 92.0 / 10 014.0 | 8 | 0.40 / 10 008.6 | 2 / 12 / 13 / 35.6 | 12; sequential, random, scrub, two assets given up |

Play (the engine worker drawing the video as a one-clip plan at 640 × 360 with the source's
defaults, each render posted after the last one answered, 299 renders): **116.0 frames per
second, render 7.30 / 15.4 ms, 0 skipped.**

Findings:

- **Healthy up to window (2, 2)** for 1 and 2 decoders: sequential 0.9 to 1.5 ms median (1.5 to
  2.0 ms p95), so sequential decoding runs at hundreds of frames a second; random seeks 95 to
  101 ms (135 to 148 ms p95), the cost of a re-seek from the key frame; scrub 3.4 to 5.8 ms
  (149 to 164 ms p95, the misses being re-seeks), with hit rates rising from 18 to 30 % as the
  window grows.
- **Two assets** (as a transition asks): with 1 decoder about 125 ms per request, because the one
  decoder is reopened on every request (300 opened per 300 requests); with 2 decoders 0.2 to
  0.4 ms. Two decoders are needed for transitions (Q3.3's reason, confirmed).
- **Failures:** at (3, 3) only the scrub fails (6 `decode-timeout`s; sequential, random, and two
  assets still work); at (4, 4) sequential, random, and scrub fail for both decoder counts, and
  two assets with 2 decoders. Every failure is a `decode-timeout`; the decoder count does not move
  the edge.
- **Held frames:** at the healthy edge (2, 2), 1 decoder peaked at 7 held frames and 2 decoders at
  14, without failure, so the limit looks **per decoder** (about 7 to 8 held frames each), not a
  total. The starving state itself probably holds more than the recorded peaks.
- **Likely cause (a hypothesis, unproven, G25):** Chrome's hardware `VideoDecoder` stops producing
  output while too many of its decoded `VideoFrame`s, the cache's clones among them, are still
  held.
- The byte budget does not bind at 1080p: a frame is estimated at 1920 × 1080 × 1.5 bytes
  (about 3 MiB), so a slot's share of 64 MiB with 2 decoders (32 MiB) holds the five frames of
  (2, 2) with room; at 3840 × 2160 (about 11.9 MiB a frame) the same share holds two, so the
  budget, not the window, would limit 4K (not measured).
  *(2026-12-08: worse than limiting the window, the hard budget made 4K re-seek every second
  frame (the review's finding VD4); since RM it is a soft cap with a floor, PC4.)*
- **Not measured:** the NVIDIA GPU, the phone video (1080p H.264 portrait), software decoding, 4K,
  3 decoders in the final run (an earlier run showed no difference from 2), and a 256 MiB cache
  (row dropped). The request timeout, the photo caps, and `CONTAINER_READ_MAX_BYTES` are not
  exercised by the benchmark.

**Values fixed (Q3.23, accepted by the user on 2026-12-08 as recommended).** These are final for
Windows on the Intel GPU (Q3.24) and stay named constants in `packages/media/src/frame-tuning.ts`
(`CONTAINER_READ_MAX_BYTES` in `container.ts`), without the "provisional" comment (PC6, C9):

| Constant | Value | Settled by |
|---|---|---|
| `DEFAULT_MAX_DECODERS` | 2 | The benchmark (two assets: about 125 ms a request with 1 decoder, under 0.5 ms with 2); Q3.3, Q3.23 |
| `framesBehind`, `framesAhead` | 2, 2 | The benchmark: the largest healthy window (scrub hits 30 %); Q3.23 |
| `cacheBytes` | 64 MiB over all slots, each slot `cacheBytes / maxDecoders`; since RM a soft cap with a floor of three frames a slot (PC4; accepted 2026-12-08, Q3.25) | The benchmark: it does not bind at 1080p; Q3.23 |
| `requestTimeoutMs` | 10 000 | Not exercised by the benchmark; kept as planned (Q3.22) and accepted as it is (Q3.23) |
| `photoMaxBytes`, `photoMaxPixels` | 64 MiB, 100 000 000 | Q3.20 (2026-12-07); not exercised by the benchmark; accepted as they are (Q3.23) |
| `CONTAINER_READ_MAX_BYTES` | 64 MiB | G13 (Q3.19); not exercised by the benchmark; accepted as it is (Q3.23) |

The margin is small, since (3, 3) fails. So the user also accepted **a guard**: the frame source
clamps the effective window so that one decoder's cache never holds more than **5 frames**
(`framesBehind + framesAhead + 1 ≤ 5`, the largest window the table shows healthy), whatever
`tuning` asks; a larger request is reduced from its larger side first (so (3, 3) and (4, 4) become
(2, 2), and (0, 6) becomes (0, 4)), with unit tests at the boundary, the cap kept internal to
`media` (the root unchanged, FS4), and the benchmark's windows ending at the cap. This is the
Coder session **C9** (*M*), done on 2026-12-08 (`add73e0`, `374e6d8`; as built, the ahead side
counts at least 1); asymmetric windows such as (0, 4) or
(1, 3) were not measured. *(Until 2026-12-08 this paragraph read "Proposed values (Q3.23), not
decided".)*

**Known gaps** (numbered after stage 3.2's G23; placements accepted by the user on 2026-12-08 with
Q3.23 and Q3.24):

- **G24** The benchmark's results come from one GPU (Intel, Direct3D11) and one video (synthetic
  1080p H.264). *Placed:* the numbers are fixed now for Windows on Intel, and the benchmark runs on
  the NVIDIA desktop and with the phone video in [Phase 9](phase-9-android-app.md) stage 9.5
  (Q3.24; written into its criteria on 2026-12-08).
- **G25** That held frames starve Chrome's decoder is a hypothesis: the benchmark shows the edge,
  not its cause, and the peaks it records may be below the starving count. *Placed:* a known
  limit; the clamp of Q3.23 guards against it whatever the cause, and a later run that moves the
  edge (another GPU, a later Chrome) revisits it.
- **G26** `FrameSelector.frameAt` allows one call at a time per selector (documented in its
  interface); the pool serves one request per slot at a time (PC2), so nothing calls it
  concurrently. *Placed:* a known limit kept by review.

**Known gaps found by C9, RM, the gate, and the reviews** (2026-12-08; placements *proposed*, for
the user; Q3.25 and Q3.26 ask the two that need a decision). *(2026-12-08, later: the user
accepted every recommendation, Q3.25 and Q3.26 included, so each placement below stands as
proposed. Written into their closing stages: G27, G29's revisit, G32, and G36's measurement in
[Phase 9](phase-9-android-app.md) stage 9.5's criteria; Q3.26's decision in
[Phase 8](phase-8-feature-widening.md) Q8.4. G28 needs no new criterion: Phase 5 stage 5.2's
"no backlog" bounds the queue. G30, G34, and G35 go with the next change to their files (§7);
G31 and G33 are known limits. G36's comment was corrected by the Coder in `c07d4ac`
(2026-12-08), a comment-only change to `frame-tuning.ts` (read with `git show`).)*

- **G27** Photo memory. One photo decode holds the encoded file (up to `photoMaxBytes`, 64 MiB),
  the `Blob` made from it, and Chrome's decode, which may be full size before the resize: up to
  100 million pixels × 4 bytes, about 400 MB. Photo decodes take no slot and no queue (PD6), so a
  transition between two large photos holds two at once, and Android's WebView may run out of
  memory. A 108 or 200 megapixel phone photo exceeds `photoMaxPixels` (Q3.20) and comes back
  `photo-too-large`, drawn as the background. *Proposed:* measured in
  [Phase 9](phase-9-android-app.md) stage 9.5, where one photo decode at a time is considered; the
  product limit is Q3.26.
- **G28** The pool's queue has no size bound; only each request's timeout limits it.
  *Proposed:* a known limit until the playback controller drops frames
  ([Phase 5](phase-5-playback-and-export.md) stage 5.2), which bounds the requests in flight.
- **G29** A frame prefetch has no timeout of its own: a hung prefetch makes the next miss on its
  slot wait for it until the pool's timeout (10 s), then `decode-timeout`. ST1 holds through the
  pool's timeout, which tears the slot down. *Proposed:* a known limit, revisited if Phase 9 stage
  9.5 sees a hang on a device.
- **G30** `MAX_DECODE_FAILURES_IN_A_ROW` (3, ST4) is a local constant of `frame-source.ts`,
  outside `frame-tuning.ts`. *Proposed:* moved there by the next change to `frame-tuning.ts`.
- **G31** PC2's order is approximated: among the key's idle slots the pool prefers the one whose
  last request was nearest (`prefer = −|t − lastTime|`), not explicitly (a) a cache hit, then
  (b) a slot VD4 may advance. *Proposed:* a known limit kept by review.
- **G32** Photo orientation rests on the browser applying EXIF: `imageOrientation: 'from-image'`
  is Chrome's default and `'none'` changes nothing there, so a mutation dropping the option cannot
  be detected in Chrome; PD5 catches a browser that orients differently from the header. Android's
  WebView and Safari need runs of their own. *Proposed:* the decode spec's orientation cases run
  in the Android WebView in Phase 9 stage 9.5; Safari with iOS (architecture §13.4).
- **G33** `countFrames` in the playground's `frame-source-router.ts` replaces `close` on the
  frames it hands out to count them, which is fragile. *Proposed:* a known limit of the
  playground, kept by review.
- **G34** `decode.spec.ts` is 1 190 lines. *Proposed:* split by the next change that extends it,
  as G17.
- **G35** Two surviving mutations: M12 (dropping `if (done) bitmap.close()` in `servePhoto`,
  redundant with `decodePhoto`'s own close on abort) and M3 (dropping `hasRoomAhead`'s early
  return when the current frame is the newest: at 8K, where two frames exceed a slot's share,
  nothing is prefetched, and no test notices). *Proposed:* the next change to
  `frame-select.test.ts` adds a case in which one frame is still prefetched when two exceed the
  share (M3); M12's line stays as a defensive close or goes, in the same change.
- **G36** The byte budget is a soft cap (PC4): two slots hold about 71 MiB at 4K and 285 MiB at
  8K, estimated, against 64 MiB; and the comment on `slotCacheBytes` in `frame-tuning.ts` ("so
  that the slots together stay within `cacheBytes`") is no longer true. *Proposed:* Q3.25 (accept
  the soft cap; memory measured on devices in Phase 9 stage 9.5), and the comment corrected by
  the Coder in a comment-only change once Q3.25 is answered.
- Unchanged: G21 (lint allows `mediabunny` in every file of `media`; a review convention) and
  G23 (CI's run of the pushed `d433620` not yet reported by the user, §6). *(2026-12-08: G23
  closed; every CI run of the commits pushed up to `5f07b41` is green, the user reports.)*

**Still open for the Complete (2026-12-08; both closed later that day, *Closing*):** (1) the user's answer to Q3.25 (if the soft cap is
refused, a session re-plans the budget and R repeats); (2) a headed run of the three projects
with `--workers=2` at `349ec81` or later, reported with its counts (*O*'s last criterion; the
headed run at `a18140b` predates C9 and RM). Every other exit criterion holds on disk (below).
Not needed: Q3.26 (a product note), the phone run U (optional, *M*), and the placements of G27
to G36. *(Until 2026-12-08 this read: C8's gate result, headless and headed; C9's commit and its
gate; R over C9's commit; and step P. Q3.23 and Q3.24 were answered on 2026-12-08.)*

**Exit criteria checked on disk** (P, by the Planner, 2026-12-08, at `349ec81`; no build run):

- *Plays a fixture plan:* `media-plan.ts`, `play.ts` (`PLAY_STEP_US` 33 333), and
  `playback.spec.ts` (7 tests: the captures, Play to the end, Pause, nothing held) in the gate.
- *Seeking returns the frame whose interval contains the time:* `decode.spec.ts`, every frame of
  `video-h264-aac` and `video-h264` at `ts_k`, `ts_k + 1`, the middle, and `ts_{k+1} − 1`, on the
  page and in the worker, in order and in seeded random order, and backward.
- *Every `VideoFrame` closed; a long scrub does not grow memory:* the decode spec's 2 000
  seeded requests (statistics bounded, nothing left open), the playback spec's "nothing held", and
  `frame-source.test.ts`; the hard count cap in `frame-tuning.ts` with its tests in
  `frame-tuning.test.ts`, `frame-select.test.ts`, and `frame-source.test.ts`.
- *G6:* `platform-check-shared.ts` is gone, eight modules under `src/platform-check/`; the
  `platform` project still has 18 tests. *G13:* `CONTAINER_READ_MAX_BYTES` (64 MiB) in
  `container.ts`, pinned in `mediabunny-input.test.ts`. *G19:* the real `dispose` twice, pinned
  there. *G16:* the phone case is titled *Phase 2 G8 on a phone video*.
- *O:* the root (`index.ts`) adds exactly *B*; only `mediabunny-input.ts` imports `mediabunny` in
  `media` (searched); FS1 in `frame-source-compat.test.ts`; the frame source runs in dedicated
  workers (`decode-check.worker.ts`, `engine.worker.ts`); photos upright for orientations 1 to 8,
  `photo-no-exif`, and `photo-png`, and `maxSize` honoured, in the decode spec; PD5's outcome
  recorded (above); the benchmark recorded and its values accepted (Q3.23); the clamp at its
  boundary (C9); the gate headless (above). Headed: open. *(Closed, *Closing*.)*

**Closing (2026-12-08).** The two items still open are closed. (1) The user accepted Q3.25 on
2026-12-08 as recommended: the byte budget is a soft cap with a floor of three frames a slot
(about 71 MiB in all at 4K and 285 MiB at 8K, estimated) rather than a hard 64 MiB, and memory
is measured on devices in [Phase 9](phase-9-android-app.md) stage 9.5 (written into its criteria
the same day); Q3.26 was accepted too (a known limit; the decision is Phase 8 Q8.4). (2) A
headed run at `349ec81`, after C9 and RM, reported to the Planner on 2026-12-08:
`playwright test --headed --workers=2 --project chromium --project platform --project media`
(the playground's Playwright), 171 passed, 2 skipped (the two phone cases), 0
failed, in 1.7 min, on the Intel GPU through Direct3D11 (hardware), with a clean working tree
afterwards. Only documents changed between `349ec81` and `fb0812a` (`git diff --stat`: the
architecture, the glossary, the test and architecture-docs instructions, `AGENTS.md`, the
roadmap, and this document), and `c07d4ac` changes two comments in `frame-tuning.ts` and nothing
else (G36), so the on-disk checks above hold at `c07d4ac`; re-checked on
disk on 2026-12-08: `platform-check-shared.ts` absent and the eight modules present, only
`mediabunny-input.ts` imports `mediabunny` in `media`, `CONTAINER_READ_MAX_BYTES` and
`MAX_CACHED_FRAMES_PER_DECODER` (5) in place, the phone case titled *Phase 2 G8 on a phone
video*. The Complete relies on the Coder's gate at `349ec81` (headless), the Reviewer's fresh
clones of `374e6d8` and `349ec81`, this headed run, and the on-disk checks; the Planner ran no
build or test. **No CI result is relied on:** CI's run of the pushed `d433620` (stage 3.2's code,
before stage 3.3) is still unreported (G23, Phase 2 G31), and nothing since is pushed. *(Later on
2026-12-08 the commits up to `5f07b41`, stage 3.3's included, were pushed, and the user reports
every CI run green: G23 and Phase 2 G31 closed, §6.)* Every exit
criterion, *O*'s included, holds: **stage 3.3 is Complete (2026-12-08).** The phone run U stays
optional.

**For the specification's owner (Q3.26, 2026-12-08).** The specification is unchanged and says
nothing of a photo size limit; §2 (media import) is where one would go. Since stage 3.3 a photo
above 100 million pixels or 64 MiB is refused as `photo-too-large` and drawn as the background,
so full-resolution photos from 108 and 200 megapixel phone cameras do not import usefully. The
user decides later, as [Phase 8](phase-8-feature-widening.md) Q8.4, whether to raise the cap,
downscale while decoding, or tell the user at import, and whether the specification states the
limit.

### 3.4 Capability profile

- **Outcome:** a startup profile built from `isConfigSupported()` checks and WebGL limits. It drives
  the decoder pool size, texture size limits, and, from Phase 5, export preset filtering
  (architecture §9).
- **Owner:** Coder.
- **Depends on:** 3.3.
- **Exit criteria:**
  - The profile is plain data, logged in the playground, and passed to the engine and media pools.
    *(2026-12-08: read, by Q3.29, answered 2026-12-08 as recommended, as "the decoder count is
    passed to the media frame source, and the renderer part is the engine's own limit, read from
    its `ready` message; nothing is passed back to the engine"; *Plan*, PG1, RP1, RP2.)*
  - An unsupported source codec produces a diagnostic rather than a failed decode loop.
  - *Added 2026-12-08 with the plan below:* the criteria of *K. Exit criteria added by the plan*.

#### Plan (2026-12-08): accepted (Q3.27 and Q3.29, 2026-12-08); implemented (C1 to C4, `aaa696f` to `f6a130d`, with `12f5ea9`)

*(Until 2026-12-08 this heading read: proposed; every session waits for Q3.27, the Complete
also for Q3.29. Then, until step P: accepted; C1 under way.)*

Drafted by the Planner on 2026-12-08 from architecture §3, §4 (dependency rules), §8.2
(*Start-up*, *Messages*: `ready` carries the largest texture size and the renderer's name;
*Texture size*), §9 (*Capabilities*, *Video decode*), §10.4, §11, §13.3, §13.5; ADR-0002,
ADR-0006, ADR-0008; stage 3.3 as built (`frame-source.ts` blocks a key after
`video-codec-unsupported`; `DEFAULT_MAX_DECODERS`); `engine`'s `protocol/messages.ts` and
`backend/backend.ts` (`largestSize`); the playground's `engine.worker.ts`,
`media-source-report.ts` (a `BroadcastChannel` between the page and the engine worker),
`app.tsx`, `media-check.ts`; `core`'s `VideoMetadata` (`videoCodec`, `width`, `height`); and
[Phase 5](phase-5-playback-and-export.md) (Q5.2, preset filtering) and
[Phase 9](phase-9-android-app.md) stage 9.1 (the WebView capability check). Checked on
2026-12-08 against MDN's `VideoEncoder.isConfigSupported()` (resolves `{ supported, config }`,
throws `TypeError` only for an invalid config, available in dedicated workers, Chrome 94).
Rule tags (CP, MC, BS, RP, PG, UC, T, LN) are for this plan and its tests' titles; new code
comments carry none.

##### A. Summary

The profile is not one type in a low package. Each fact is gathered by the package that owns it:
`media` gathers the WebCodecs answers (decode and encode, video and audio) and the decoder count;
`engine` already reports its texture limit and renderer name in `ready`, so it does not change;
`@moviemaker/platform/browser` reports which browser APIs its implementation needs and lacks.
The app composes the parts into one plain-data `CapabilityProfile`: in this stage the
playground (`src/capability-profile.ts`), from Phase 5 stage 5.1 `app-state`, the only package
§4 lets import all three. The media part is gathered in the engine worker, where decoding runs,
and decides `maxDecoders` for `createMediaFrameSource`; a codec the device refuses is reported
once at import, before any decoding, and the frame source's per-key block (3.3) keeps it from
looping. No dependency, schema change, adapter interface member, engine change, or lint change.

##### B. Where the profile lives (CP)

- **CP1** Not in `core`: the profile is not project data, never enters the `.mmproj` file or
  the edit plan, and `core` would then name WebCodecs and WebGL notions that §4 keeps out of it;
  schema version 1 is frozen and untouched.
- **CP2** Not in `platform`'s root: its six interfaces are frozen (Q3.2), and the profile is not
  an adapter. Only the browser implementation's own needs go in `@moviemaker/platform/browser`
  (BS), an entry point only apps import.
- **CP3** `media` exports its part (`MediaCapabilities`) and the functions that gather it;
  `engine` exports nothing new (its `ready` message is its part); `media` never imports `engine`
  and `engine` never imports `media` (§4).
- **CP4** The composite `CapabilityProfile` type and its composition live in the app: the
  playground in this stage; `app-state` in Phase 5 stage 5.1 (which moves the type there when
  export preset filtering first needs it). The question of where it lives was Q3.27, answered
  so on 2026-12-08: no shared type below the app, and no ADR.

##### C. Public interface

```ts
// ===== @moviemaker/media root (packages/media/src/index.ts), stage 3.4 additions =====
import type { VideoMetadata } from '@moviemaker/core';

export type CodecCheckKind = 'video-decode' | 'video-encode' | 'audio-decode' | 'audio-encode';
export interface CodecCheck {
  readonly id: string;               // stable, such as 'decode-h264-1080p'
  readonly kind: CodecCheckKind;
  readonly codec: string;            // WebCodecs codec string
  readonly width?: number;           // video: coded size
  readonly height?: number;
  readonly framerate?: number;       // encode
  readonly bitrate?: number;         // encode, bits per second
  readonly sampleRate?: number;      // audio
  readonly channels?: number;        // audio
}
/** 'unknown': the API is missing, threw, or did not answer within the timeout. */
export type CodecSupport = 'supported' | 'unsupported' | 'unknown';
export interface MediaCapabilities {
  readonly webCodecs: {
    readonly videoDecoder: boolean; readonly videoEncoder: boolean;
    readonly audioDecoder: boolean; readonly audioEncoder: boolean;
  };
  readonly checks: readonly { readonly check: CodecCheck; readonly support: CodecSupport }[];
  /** What `createMediaFrameSource` gets as `maxDecoders`. */
  readonly maxDecoders: number;
}
export const CAPABILITY_CHECKS: readonly CodecCheck[];
/** The four static `isConfigSupported` methods; tests pass fakes, an app passes none. */
export interface CodecApis { /* VideoDecoder?, VideoEncoder?, AudioDecoder?, AudioEncoder? */ }
export interface CapabilityOptions {
  readonly checks?: readonly CodecCheck[];  // default CAPABILITY_CHECKS
  readonly timeoutMs?: number;              // per check, default 5 000
  readonly codecs?: CodecApis;
}
export function probeMediaCapabilities(options?: CapabilityOptions): Promise<MediaCapabilities>;
/** One asset's own codec and size; the caller keeps the answer (for example on the asset). */
export function checkVideoDecode(
  video: Pick<VideoMetadata, 'videoCodec' | 'width' | 'height'>,
  options?: Omit<CapabilityOptions, 'checks'>,
): Promise<CodecSupport>;

// ===== @moviemaker/platform/browser, stage 3.4 addition =====
export interface BrowserSupport {
  readonly opfs: boolean;            // navigator.storage.getDirectory
  readonly writableFiles: boolean;   // FileSystemFileHandle.prototype.createWritable
  readonly moveFile: boolean;        // FileSystemFileHandle.prototype.move
  readonly abortSignalAny: boolean;
  readonly webLocks: boolean;        // navigator.locks (stage 3.5's sweep)
  readonly wakeLock: boolean;        // navigator.wakeLock; false in a worker
  readonly secureContext: boolean;   // isSecureContext and crypto.subtle
  /** The names above that are false, except wakeLock in a worker; empty when all is well. */
  readonly missing: readonly string[];
}
/** Synchronous, no I/O, any thread. */
export function browserSupport(): BrowserSupport;
// (2026-12-08, as built in `b27cdb5`: `browserSupport(scope: object = globalThis)`, the global
// object replaceable in tests; *Result*.)

// ===== apps/playground/src/capability-profile.ts (moves to app-state in Phase 5 stage 5.1) =====
export interface CapabilityProfile {
  readonly renderer: { readonly webgl2: boolean; readonly maxTextureSize: number; readonly renderer: string };
  readonly media: MediaCapabilities;          // gathered in the engine worker
  readonly platform: BrowserSupport;          // gathered on the page
  readonly device: {
    readonly hardwareConcurrency: number;
    readonly deviceMemoryGiB: number | null;  // navigator.deviceMemory, where present
    readonly crossOriginIsolated: boolean;    // SharedArrayBuffer for the audio ring buffer, §10.4
  };
}
```

##### D. Gathering (MC, BS, RP)

- **MC1** `CAPABILITY_CHECKS`, provisional (Q3.27): video decode H.264 (`avc1.640028`
  1920 × 1080; `avc1.640033` 3840 × 2160), HEVC (`hvc1.1.6.L120.90` 1920 × 1080), VP9
  (`vp09.00.40.08` 1920 × 1080), AV1 (`av01.0.08M.08` 1920 × 1080); video encode H.264
  (`avc1.640028` 1920 × 1080 at 30 fps, 8 Mb/s; `avc1.4d401f` 1280 × 720 at 30 fps, 5 Mb/s),
  VP9 (`vp09.00.40.08` 1920 × 1080 at 30 fps, 8 Mb/s); audio decode AAC (`mp4a.40.2`), MP3
  (`mp3`), Opus (`opus`), FLAC (`flac`), each 48 kHz stereo (MP3 44.1 kHz); audio encode AAC
  (`mp4a.40.2`, 48 kHz stereo, 192 kb/s) and Opus (48 kHz stereo, 128 kb/s). Ids are unique.
- **MC2** Each check is one `isConfigSupported` call with exactly the check's fields (`codec`,
  `codedWidth`/`codedHeight` to decode, `width`/`height`/`framerate`/`bitrate` to encode,
  `sampleRate`/`numberOfChannels` for audio, plus `bitrate` to encode), run all at once;
  `supported: true` is `supported`, `false` is `unsupported`; a missing class, a throw, or no
  answer within `timeoutMs` is `unknown`. Nothing rejects; nothing is decoded or encoded. No
  `hardwareAcceleration` is asked: it is a preference, not an answer (*L*).
- **MC3** `maxDecoders` is `DEFAULT_MAX_DECODERS` (2) everywhere in Phase 3: no web API reports a
  device's decoder count, and the benchmark measured Windows on Intel only (Q3.23, Q3.24).
  [Phase 9](phase-9-android-app.md) stage 9.5 sets it per device from measurements.
- **MC4** The result is plain data: equal after `structuredClone` and a JSON round trip, with the
  checks in `CAPABILITY_CHECKS`'s order.
- **MC5** `checkVideoDecode` asks `VideoDecoder.isConfigSupported({ codec, codedWidth,
  codedHeight })` for the asset, with MC2's outcome rules. It does not cache; the caller does.
- **MC6** Gathered once per thread start and kept in memory for the life of the page or worker;
  never written to disk (a browser or WebView update changes it, §13.5).
  *(2026-12-08, as built in `12f5ea9`: only definitive answers, `supported` and `unsupported`,
  are gathered once and kept; a check that gave `unknown` (it timed out, threw, or its class is
  missing) is asked again by the next call. The profile composed at startup is still set once and
  keeps any `unknown` it held (*Result*, G43).)*
- **BS1** `browserSupport` reads only the globals above, never throws, and runs on the page and
  in a dedicated worker. It decides nothing; the app reports `missing`.
- **RP1** The renderer part is the engine's `ready` message (`maxTextureSize`, which is already
  the smaller of the GPU's texture and viewport limits, and `renderer`), with `webgl2: true`; a
  `webgl2-unavailable` diagnostic instead gives `{ webgl2: false, maxTextureSize: 0, renderer: '' }`.
- **RP2** Nothing is passed back to the engine: it keeps using its own limit, which every frame
  request already carries as `maxSize` (§8.2). The exit criterion's "passed to the engine" is
  read so (Q3.29); a lower, profile-chosen limit would need a new `init` field, a protocol change
  left to the phase that needs it.

##### E. Composing and using it in the playground (PG, UC)

- **PG1** `engine.worker.ts` starts `probeMediaCapabilities()` when the worker starts and creates
  the media frame source on the first non-`fixture:` request, after the probe resolves, with
  `maxDecoders: capabilities.maxDecoders`. Fixture requests (the golden frames) never wait for it.
  *(2026-12-08, as built: the source is created as soon as the probe resolves, not on the first
  non-`fixture:` request; media requests wait for it, fixture requests do not (*Result*, G41).)*
- **PG2** The worker sends its media part to the page over the existing `BroadcastChannel` of
  `media-source-report.ts` (a `capabilities` command and answer); the engine's protocol is
  unchanged.
- **PG3** `app.tsx` composes the profile once `ready` (or `webgl2-unavailable`), the media part,
  and `browserSupport()` and the device values on the page are all in, logs it once with
  `console.info('capability profile', profile)`, shows a one-line summary beside the renderer's
  name, and exposes it to the specs as `window.__moviemakerCapabilityProfile` (set once, never
  changed). *(2026-12-08, as built: `globalThis.__moviemakerCapabilityProfile`, the page's
  `window`; writable, unchanged by convention (*Result*, G40).)*
- **UC1** `loadMediaPlan` (`media-check.ts`) calls `checkVideoDecode` for each probed video; an
  `unsupported` answer adds `video-codec-unsupported <assetId>` to the playground's diagnostics
  before anything is decoded; the asset stays in the plan (drawn as the background), as the
  specification's diagnostics change nothing in the project (glossary, *Diagnostic*).
- **UC2** The frame source keeps 3.3's rule: after `canDecode` says no, the key is blocked, one
  diagnostic is reported, and every later request resolves `undefined` without opening a reader
  again (no decode loop). T4 pins it in Chrome.

##### F. What later phases consume

- **Phase 4:** the audio decode rows (which sources import), `webCodecs.audioDecoder`, and
  `device.crossOriginIsolated` (the ring buffer, §10.4).
- **Phase 5:** the encode rows for export preset filtering (§11; Q5.2's 1080p and 720p H.264 with
  AAC, the WebM fallback's VP9 and Opus), with the composite moved into `app-state` (CP4).
- **Phase 9 stage 9.1:** the WebView capability check reads `missing`, `webCodecs`, the H.264
  rows, and `renderer.webgl2`; stage 9.5 sets `maxDecoders` per device (MC3).

##### G. Tests (T)

- **T1** Node, `packages/media/src/capabilities.test.ts`, over fake `CodecApis`: each check asked
  once with exactly its fields (a table); `true`, `false`, a missing class, a throw, and a hang
  (Vitest's fake timers, `timeoutMs`) mapped as MC2; `webCodecs` flags; `maxDecoders` equals
  `DEFAULT_MAX_DECODERS`; MC4's round trips; `checkVideoDecode`'s config and outcomes; ids unique.
- **T2** Node, `packages/platform/src/browser/support.test.ts`: each global removed in turn sets
  its field false and names it in `missing`; a worker-like global (no `navigator.wakeLock`) does
  not list `wakeLock`; nothing throws.
- **T3** Node, `apps/playground/src/capability-profile.test.ts`: composition from the three parts
  and RP1's `webgl2-unavailable` case; the composite is plain data.
- **T4** Chrome, `apps/playground/tests/media/capabilities.spec.ts` (project `media`): the
  profile appears once with every part; its `maxTextureSize` equals `ready`'s; the media parts
  gathered on the page and in the engine worker are equal; `decode-h264-1080p` is `supported`
  (Q3.8); no assertion on AAC encoding, which CI's Linux Chrome lacks (§11), only that the row
  exists; a video built in the spec from `video-h264` with its `avcC` profile byte changed to one
  Chrome refuses (first asserted refused by `VideoDecoder.isConfigSupported`, so the case cannot
  pass vacuously) gives `unsupported` from `checkVideoDecode`, UC1's diagnostic before decoding,
  and, driven through the decode check worker with 200 requests, exactly one
  `video-codec-unsupported` diagnostic, one reader opened (counted by a wrapping `MediaAccess`),
  and every request `undefined`; `stats().decoders` never exceeds the profile's `maxDecoders`.

##### H. Lint and registration (LN)

- **LN1** No new dependency, entry point, export condition, allowlist entry, or Playwright
  project: the new spec is picked up by the `media` project's folder. `eslint.config.js`,
  `tools/lint/`, every `package.json`, `pnpm-lock.yaml`, the Playwright configurations, and CI
  stay unchanged; a session that finds one must change stops and reports.

##### I. Sessions

Each Coder session ends with its own checks and a local commit (`Phase 3 stage 3.4 Cn: …`); none
pushes. Every session runs `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` (after
`pnpm format`). New comments carry no rule tag or question number. A session that runs long
commits what holds and reports.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 | MC: the media part and `checkVideoDecode`; the root exports | `packages/media/src/capabilities.ts`, `src/capabilities.test.ts`, `src/index.ts`, `src/index.test.ts` | `pnpm exec vitest run --project media` | Q3.27 (answered 2026-12-08) |
| C2 | BS: `browserSupport` | `packages/platform/src/browser/support.ts`, `src/browser/support.test.ts`, `src/browser/index.ts` | `pnpm exec vitest run --project platform` | Q3.27 (answered 2026-12-08) |
| C3 | PG, RP, UC1: the playground composes, logs, and uses the profile | `apps/playground/src/capability-profile.ts`, `src/capability-profile.test.ts`, `src/engine.worker.ts`, `src/media-source-report.ts`, `src/app.tsx`, `src/media-check.ts` | `pnpm exec vitest run --project playground`; `pnpm --filter @moviemaker/playground exec playwright test --project chromium --project media` | C1, C2 |
| C4 | T4 and **the gate** | `apps/playground/tests/media/capabilities.spec.ts`, `apps/playground/src/decode-check.ts`, `src/decode-check.worker.ts` (the crafted video's requests and the open count) | The six gate commands (AGENTS.md *Definition of done*) with what they printed; a headed run, `pnpm --filter @moviemaker/playground exec playwright test --headed --workers=2 --project chromium --project platform --project media`, with its counts | C3 |
| R | Reviewer: fresh clone of C4's commit | — | `pnpm install`, the six gate commands; at least 10 mutations, each killed (MC2's `true`/`false` swapped; a throw reported `supported`; the timeout removed; a check skipped; `maxDecoders` + 1; PG1's `maxDecoders` not passed; UC1 removed; UC2's block removed; RP1's `webgl2-unavailable` ignored; BS1's `move` probe inverted) | C4 |
| P | Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§9 *Capabilities*: who gathers what and where it is composed; §13.5 if a minimum changes), `docs/moviemaker-glossary.md` (*Capability profile*), `.github/instructions/tests.instructions.md` (*Media tests*: the capabilities spec and its counts), `AGENTS.md` (DoD step 4 counts, *Current phase*), the roadmap, this document | R |

C1 and C2 may run side by side; C3 needs both, and C4 follows C3. C4 owns the stage's
definition-of-done gate; the Reviewer's run is the independent check. If stage 3.5's last
session is integrated in the same change, one gate over both is enough (*J*).

##### J. Shared files (hotspots), with stage 3.5

- `packages/media/src/index.ts` and `src/index.test.ts`: 3.4 C1 and 3.5 C7. Never at once.
- `packages/platform/src/browser/index.ts`: 3.4 C2 and 3.5 C2. Never at once.
- `apps/playground/src/main.tsx`: 3.5 C8 only (3.4 exposes its profile from `app.tsx`).
  `src/app.tsx`, `src/engine.worker.ts`, `src/media-source-report.ts`, `src/media-check.ts`,
  `src/decode-check*.ts`: 3.4 only. `src/platform-check/`, `tests/platform/`: 3.5 only.
- `eslint.config.js`, `tools/lint/`, every `package.json`, `pnpm-lock.yaml`, the Playwright
  configurations, CI: no session of either stage (LN1).
- The architecture, the glossary, the test instructions, `AGENTS.md`, the roadmap: P of each
  stage, one at a time.

##### K. Exit criteria added by the plan

- `media`'s root adds exactly *C*'s media part; `@moviemaker/platform/browser` adds exactly
  `browserSupport` and its type; `engine`, `core`, and `platform`'s root are unchanged.
- The profile is plain data (MC4, T3), gathered once per thread (MC6), logged once, and its
  `maxDecoders` reaches `createMediaFrameSource` (PG1; T4's decoder count).
  *(2026-12-08: "gathered once" means the definitive answers gathered once per thread, MC6's
  note; and T4's decoder count passes the profile's value to the decode check's frame source,
  while the engine worker's pass-through is read on disk, not pinned by a test (*Result*, G45).
  Since `4d0c77d` the worker creates its source through `openMediaSource`, whose unit test fails
  when the probe's `maxDecoders` is not passed: G45 closed.)*
- A refused codec gives UC1's diagnostic before decoding and, in the frame source, one diagnostic,
  one reader, and no retry (T4).
- The gate is reported, headless and headed.

##### L. Edge cases and known limits

- `isConfigSupported` answering differently on the page and in a worker: the worker's answer is
  used (decoding runs there); T4 asserts they agree in Chrome.
- A hang or a throw is `unknown`, never `unsupported`: callers treat `unknown` as "try and see".
- `supported` does not promise hardware decoding or real-time speed; `prefer-hardware` is a hint
  that Chrome may accept and then decode in software. Smoothness is Phase 9 stage 9.5's
  measurement (and, later, proxies).
- Checks without a codec description (AAC, FLAC) answer for the bare codec; Phase 4 re-checks a
  source with its track's own configuration, as `canDecode` does for video.
- HEVC is commonly `supported` on Windows with the extension or hardware and `unsupported` on
  Linux: the profile only records it.
- `navigator.deviceMemory` is rounded and capped by Chrome; it is recorded, not used.

##### M. Not in stage 3.4

Export preset filtering (Phase 5 stage 5.4) and the composite in `app-state` (Phase 5 stage 5.1);
proxy decisions (Phase 8); per-device decoder counts (Phase 9 stage 9.5); the WebView check and
its update prompt (Phase 9 stage 9.1); any change to the engine's protocol.

#### Result (2026-12-08; Complete 2026-12-08)

**What landed** in `aaa696f` (C1), `b27cdb5` (C2), `7329c0e` (C3), `12f5ea9` (a fix to C1), and
`f6a130d` (C4), all 2026-12-08; the plan's documents are `6ca3ea5` and `af032d3`. None is
pushed (`origin/main` is `5f07b41`). Read by the Planner from the commits and the code at
`f6a130d`. Differences from the plan and details it left open:

- **C1, the media part** (`aaa696f`). `packages/media/src/capabilities.ts`: `CAPABILITY_CHECKS`,
  MC1's 14 checks in its order (5 video decode, 3 video encode, 4 audio decode, 2 audio encode);
  `probeMediaCapabilities(options?)` and `checkVideoDecode(video, options?)`, with a default
  timeout of 5 000 ms a check and the global WebCodecs classes unless `codecs` injects fakes.
  `maxDecoders` is `DEFAULT_MAX_DECODERS` (MC3). A check without the fields its kind needs (an
  encode without a size, audio without a rate and channels) is `unknown` without a call. The root
  adds exactly *C*'s media part (read in `index.ts`): the three values and the types
  `CapabilityOptions`, `CodecApis`, `CodecCheck`, `CodecCheckKind`, `CodecSupport`, and
  `MediaCapabilities`. `checkVideoDecode` caches nothing (MC5).
- **The cache fix** (`12f5ea9`). Results are kept per classes object (the globals sharing one
  key), then per checks array, and each check's definitive answer per check object; a result
  holding an `unknown` is dropped from the first map once settled, so the next call asks only the
  checks still unknown. MC6 is annotated: "gathered once" now means the definitive answers. The
  keys are identities, not contents (G37 to G39).
- **C2, the browser part** (`b27cdb5`). `packages/platform/src/browser/support.ts`:
  `browserSupport(scope = globalThis)` reads only presence (a property whose getter throws reads
  as absent), calls nothing, requests nothing, and never throws; `wakeLock` is left out of
  `missing` when `scope` is a `WorkerGlobalScope`. `@moviemaker/platform/browser` adds exactly
  `browserSupport` and `BrowserSupport`; the `scope` parameter is beyond *C*'s signature (annotated
  there), for the tests.
- **C3, the playground** (`7329c0e`). `apps/playground/src/capability-profile.ts`: the
  `CapabilityProfile` type (*C*), `rendererFromMessage` (RP1, `ready` or `webgl2-unavailable`),
  `readDevice` (the `device` part, gathered by the playground alone, from `navigator` and
  `crossOriginIsolated`: no package reports it), `composeCapabilityProfile` (a `structuredClone`
  of the parts), `summarizeCapabilityProfile` (the page's *Capabilities* line beside the
  renderer's name), `publishCapabilityProfile` (logs once with `console.info` and sets
  `globalThis.__moviemakerCapabilityProfile` once; PG3 asked for that name, unlike the
  `moviemakerPlayground.*` hooks, G40), and `refusedVideoDiagnostics` (UC1: only `unsupported` is
  reported, `unknown` is not a refusal). `engine.worker.ts` starts the probe at start-up and
  creates the media frame source with the probe's `maxDecoders` once it resolves (PG1's timing
  differs, annotated; G41); `media-source-report.ts` gains `announceMediaCapabilities` (the
  worker sends its part on start and probes again for each `capabilities` command) and
  `askMediaCapabilities` (PG2, over the existing `BroadcastChannel`); `media-check.ts`'s
  `loadMediaPlan` adds UC1's diagnostics, and the media hook gains `probeCapabilities`,
  `probeEngineWorkerCapabilities`, and `checkVideoDecode`. Beyond C3's file list:
  `media-plan-store.ts`, which keeps the playground's diagnostics beside the plan for the page's
  list.
- **C4, the Chrome spec** (`f6a130d`). `apps/playground/tests/media/capabilities.spec.ts`, 18
  tests in the `media` project: the environment line; the profile appearing once, logged once,
  and never changing; the renderer part against a WebGL 2 context of the browser; the media part
  (the four WebCodecs classes, the 14 checks in order, `decode-h264-1080p` and `decode-aac`
  `supported`, `encode-aac` only present); the platform part; the device part; plain data
  (`structuredClone`, JSON, and a `MessageChannel`); `maxTextureSize` and `renderer` equal to the
  engine worker's `ready` message; the page and the engine worker gathering the same media part;
  the page's one line; a second probe asking the browser nothing; `checkVideoDecode` on the
  fixtures' and a phone-style H.264; absurd codec and size never `supported` and an empty codec
  `unknown`; and a video whose `avcC` profile byte is patched to one Chrome refuses (asserted
  refused first, so the case cannot pass vacuously): `unsupported` from `checkVideoDecode`,
  `video-codec-unsupported media-plan-3` from `loadMediaPlan` with the frame source untouched,
  200 sequential requests on the page and in the worker each giving no frame, one diagnostic,
  and one reader, and 200 requests started at once giving no frame, one diagnostic, and every
  reader closed (G46). The decoder count is asserted at most the profile's `maxDecoders`
  throughout. **Not as planned:** C4 changed no `decode-check*.ts` file (the decode check's
  report already counted readers and decoders); it touched `engine.worker.ts`,
  `media-check.ts`, and `media-source-report.ts` instead (C3's files; *J* keeps them stage
  3.4's).
- LN1 held: no dependency, entry point, export condition, allowlist entry, Playwright project, or
  configuration changed (`git diff --stat 6ca3ea5 f6a130d`: only the files above, this document,
  the roadmap, and `AGENTS.md`). `engine`, `core`, and `platform`'s root are unchanged.

**The gate.** The Coder, at `f6a130d`: `pnpm install`, `pnpm typecheck`, `pnpm lint`,
`pnpm format:check`, and `pnpm build` exit 0; `pnpm test` 89 files, 7 482 tests;
`pnpm test:golden` 191 tests, `chromium` 90, `platform` 18, and `media` 83 (`media.spec.ts` 24,
`decode.spec.ts` 34, `playback.spec.ts` 7, `capabilities.spec.ts` 18), of which 189 passed and 2
skipped, the phone cases. Headed, `--workers=2`, the three projects: the same counts (`media` 81
passed and 2 skipped). The Reviewer's fresh clone of `f6a130d`: every command exits 0 with the
same counts.

**The review (R).** No hard violation. 21 mutations, 18 killed. The three survivors are in
`support.ts`: the "is a function" checks of `opfs`, `moveFile`, and `webLocks` are unpinned (an
object without the function still reads as present). Dropping PG1's `maxDecoders` is an
equivalent mutant while the profile's value equals the default (G45).

**The follow-up** (`4d0c77d`, 2026-12-08, test-only by the Coder; behaviour unchanged).
`packages/platform/src/browser/support.test.ts` pins each method check against a non-function, a
missing holder, and a throwing getter (10 mutations of `support.ts` killed, the three survivors
among them: G48 closed). `apps/playground/src/media-source-open.ts` adds
`openMediaSource(capabilities, create, access, onDiagnostic)`, which waits for the probe and
creates the media frame source with its `maxDecoders`; `engine.worker.ts` now calls it, and
`media-source-open.test.ts` (4 tests) fails when the value is not passed, when the source is
created before the probe answers, or when the diagnostic callback is dropped (G45 closed). The
Coder's gate at `4d0c77d`: `pnpm typecheck`, `pnpm lint`, and `pnpm format:check` exit 0;
`pnpm test` 90 files, 7 544 tests (`platform` 621, `playground` 130). `pnpm test:golden` was not
re-run: no browser code or spec changed, so its 191 tests stand. No Reviewer's fresh clone of
`4d0c77d` is reported. Read by the Planner on disk: `engine.worker.ts` passes its probe promise to
`openMediaSource`.

**Known gaps** (numbered after stage 3.3's G36; placements *proposed*, for the user; none blocks
the Complete; *confirmed by the user on 2026-12-09*, each written into its closing stage, §7):

- **G37** `probeMediaCapabilities` keys its memory by identity: a checks list or check object with
  the same content but new objects is asked again, and `timeoutMs` is not part of the key, so a
  later call with another timeout gets the first call's answers. *Proposed:* a known limit kept by
  review: the app asks with the default list and timeout; revisited if Phase 4 stage 4.1 or
  Phase 5 stage 5.4 asks with lists of its own.
- **G38** `timeoutMs: Infinity`, or any value above `setTimeout`'s limit (2^31 − 1 ms), overflows
  the timer, which fires at once, so every check is `unknown` immediately. *Proposed:* the next
  change to `capabilities.ts` clamps or rejects such a value, with a test; no caller passes one.
- **G39** The cached result is one object shared by every caller and not frozen; its types are
  `readonly`, and the playground composes a `structuredClone`, so a caller that mutates it
  anyway changes what later callers get. *Proposed:* a known limit kept by the types and by
  review, or frozen by the next change to `capabilities.ts`.
- **G40** `globalThis.__moviemakerCapabilityProfile` is a writable property, unchanged only by
  convention, and its name differs from the `moviemakerPlayground.*` hooks (PG3 asked for it).
  *Proposed:* a known limit of the playground; [Phase 5](phase-5-playback-and-export.md) stage 5.1,
  which moves the composite into `app-state`, decides how the app exposes it.
- **G41** The engine worker creates the media frame source as soon as the probe resolves, not on
  the first non-`fixture:` request (PG1), and a `dispose` command that arrives before the probe
  resolves disposes nothing, so the source created afterwards is never disposed. *Proposed:* a
  known limit of the playground (`dispose` is a test command); the app's worker start-up in
  Phase 5 stage 5.1 orders creation and disposal.
- **G42** `checkVideoDecode` with an empty codec string gives `unknown` (`isConfigSupported`
  rejects), so UC1 never reports such an asset; the spec pins it as intended (MC2). The frame
  source's `canDecode` still blocks the key at decode time (UC2). *Proposed:* intended, no change.
- **G43** The profile composed at startup is set once (PG3) and may hold an `unknown` from a check
  that timed out then; the spec tolerates it and compares only definitive answers with the
  worker's. *Proposed:* a known limit; a consumer that needs an answer (Phase 5 stage 5.4's preset
  filtering, Phase 9 stage 9.1's WebView check) calls `probeMediaCapabilities` again, which asks
  only what is still unknown.
- **G44** The absurd codec and size cases assert only "not `supported`" (`unsupported` or
  `unknown`); Chrome's exact answers are recorded as an annotation, not pinned. *Proposed:* a
  known limit.
- **G45** The profile's `maxDecoders` reaching the engine worker's `createMediaFrameSource` is
  read on disk (`engine.worker.ts`) but untested: the value equals the default (2), so a mutant
  that drops it survives; T4's decoder count passes the value explicitly to the decode check's
  source. *Proposed:* the Coder's follow-up attempts a test that fails when the value is not
  passed; otherwise [Phase 9](phase-9-android-app.md) stage 9.5, where the value first differs
  from the default by device. **Closed (2026-12-08, `4d0c77d`):** `openMediaSource`'s unit test
  (*The follow-up*); the call in `engine.worker.ts` is read on disk.
- **G46** Requests started at once against a refused video, before the first answer blocks the
  key, may each open a reader: the burst case asserts one diagnostic, no frame, and every reader
  closed, but no bound on the readers opened. (Found by the Planner reading the spec.)
  *Proposed:* a known limit of 3.3's per-key block; revisited by Phase 5 stage 5.2's playback
  controller, which bounds the requests in flight (as G28).
- **G47** CI's Linux Chrome may lack an AAC encoder (§11), so the spec asserts only that the
  `encode-aac` row exists; and the new spec has not run on Linux: CI green is reported only for
  the pushes up to `5f07b41`. *Proposed:* the Planner records the next push's CI run in §6, as
  G23; a failure there stops for the user.
- **G48** The three surviving mutations in `support.ts` (the review, above). *Proposed:* closed by
  the Coder's test-only follow-up commit, its hash and gate recorded in §6 once it lands.
  **Closed (2026-12-08, `4d0c77d`):** pinned in `support.test.ts` (*The follow-up*).

**Exit criteria checked on disk** (P, by the Planner, 2026-12-08, at `f6a130d`; no build or test
run; the gate and review results above are the Coder's and the Reviewer's reports):

- *The profile is plain data, logged in the playground, and passed to the engine and media pools*
  (read by Q3.29): `composeCapabilityProfile` clones plain data, `publishCapabilityProfile` logs
  once, `engine.worker.ts` passes `maxDecoders` to `createMediaFrameSource`, and the renderer part
  comes from `ready` with nothing passed back to the engine (the engine's files unchanged).
- *An unsupported source codec produces a diagnostic rather than a failed decode loop:* UC1 in
  `media-check.ts` and `refusedVideoDiagnostics`; the spec's refused-video cases (one diagnostic,
  one reader for sequential requests, no frame).
- *K:* the root additions read in `media`'s `index.ts` and `platform`'s `browser/index.ts`, with
  `engine`, `core`, and `platform`'s root absent from the diff; plain data in
  `capabilities.test.ts`, `capability-profile.test.ts`, and the spec; gathered once (as MC6's
  note) in the spec's "a second call asks nothing"; logged once in the spec; `maxDecoders` on disk
  in `engine.worker.ts` and in T4's decoder count (G45 for the missing test of the worker's
  pass-through; since `4d0c77d` tested through `openMediaSource`, which the worker calls); the
  refused codec as above; the gate reported headless and headed.

Every exit criterion holds: **stage 3.4 is Complete (2026-12-08).** No question is open (Q3.27
to Q3.29 answered); the placements of G37 to G44, G46, and G47 are for the user to confirm (G45
and G48 closed by `4d0c77d`).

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
  - *Added 2026-12-06 (stage 3.1 G1, G4, and G11; Q3.14):* a sweep deletes every staged file in
    the browser writers' shared hidden `.tmp/` folder that no writer of this page or worker holds
    (G1); this stage's plan says how a second tab writing at that moment keeps its file, and
    Phase 5 stage 5.1's start-up runs the sweep. A shared case checks that no staged file remains
    after an aborted close (G11). The test helpers written three times (`src/testing/contract.ts`,
    `src/browser/fake-opfs.ts`, the playground's `platform-check-shared.ts`) are exported once
    from `@moviemaker/platform/testing` for the playground, and the copies reduced (G4).
  - *Added 2026-12-07 (stage 3.2 G15, Q3.19):* the environment (`crypto.subtle` present) is
    checked once before any probe or fingerprint job reads, so an insecure context fails before
    the first read rather than after a probe's header reads.
  - *Added 2026-12-08 with the plan below:* the criteria of *M. Exit criteria added by the plan*.

#### Plan (2026-12-08): accepted (Q3.28, 2026-12-08); implemented (C1 to C8, `61276d9` to `d5b0aa1`; remediation `1ed72ff` to `7f5c3c8`)

*(Until 2026-12-08 this heading read: proposed; sessions C1 to C3 may start, C4 to C8 wait for
Q3.28. Then, until step P: accepted; every session may start in its order.)* *(2026-12-08, step
P:* where the code differs from this plan, the rule is annotated in place and listed in *Result*,
*Not as planned*; the rules themselves are not rewritten until the user answers Q3.30 and
Q3.31.)* *(2026-12-09: the user ratified both, as recommended. CA1 and CA5 are rewritten to the
flat names, their planned text kept as annotations; *B*'s and WP2's "as built" annotations are
now part of the approved shape.)

Drafted by the Planner on 2026-12-08 from architecture §3, §4, §8.2 (*Start-up*: the app owns
the worker file), §9 (*Thumbnails and waveforms*, *Fingerprint*, *Probe*: "the result is cached
on the asset"), §12, §13.1 (*Writers*, *AppPaths*, the browser's hidden `.tmp/` folder), §13.5;
ADR-0005, ADR-0006; stage 3.1's AP1 to AP6, WR5, *Result* G1, G4, G5, G11; stage 3.2's G15
(`fingerprintReader` throws without `crypto.subtle`, after `probeAsset` has read the header);
stage 3.3's frame source as built; `platform`'s `app-paths.ts`, `checks.ts` (`checkStoreName`),
`browser/opfs-writer.ts` (a staged file named by `crypto.randomUUID()` in `.tmp/`, moved on close),
`testing/contract.ts` and `testing/index.ts`; the playground's `platform-check/` modules. The
specification says nothing of thumbnails, caches, or background work (§2 only says Android shows
how much storage the app uses). Checked on 2026-12-08 against the File System Standard (a
`FileSystemWritableFileStream` takes a shared lock on its file, but `removeEntry` takes none, so
a lock on the staged file does not stop another tab from deleting it) and MDN's
`LockManager.request()` (`ifAvailable`, exclusive by default, across tabs and workers, in
dedicated workers; Chrome 69). Rule tags (HL, SW, AB, JS, WP, CA, TH, PJ, T, LN) are for this
plan and its tests' titles; new code comments carry none.

##### A. Summary

Two halves that share no file. **Platform** (C1 to C3, no open question): G4's helpers exported
once from `@moviemaker/platform/testing`; G1's sweep of the browser writers' `.tmp/` folder, made
safe for a second tab by a Web Lock each writer holds on its staged file; G11's check that an
aborted close leaves no staged file. **Media** (C4 to C8, Q3.28): a job scheduler (priorities,
a concurrency limit, cancellation, progress, de-duplication), a disk cache in
`AppPaths.store('cache')` with a size budget and least-recently-used eviction, two job kinds
(probe with fingerprint, and thumbnail), and a small message protocol by which the app's job
worker runs them, as the engine worker runs `renderFrame` (§8.2). Jobs are not resumable: a crash
loses the jobs in flight, leaves no partial cache entry (AP3), and its staged files are swept;
whoever needs a result asks again, and a missing entry is always recomputed (§12). No dependency,
schema change, adapter interface member, or lint change.

##### B. Public interface

```ts
// ===== @moviemaker/platform/testing, stage 3.5 additions (G4) =====
// Already written in src/testing/contract.ts and now exported:
export { check, failedWith, isPlainData, patternBytes, pause, readAll, sameBytes, sameValue,
  succeeded, throwsUsageError } from './contract';

// ===== @moviemaker/platform/browser, stage 3.5 addition (G1) =====
export interface StagedSweep { readonly removed: number; readonly kept: number }
/** Deletes every staged file in `.tmp/` that no live writer holds; 'unsupported' without Web Locks. */
export function sweepStagedFiles(options?: BrowserStorageOptions): Promise<PlatformResult<StagedSweep>>;
// (2026-12-08, as built, for Q3.31, ratified 2026-12-09: `StagedSweep` also has `failed`; the parameter is
// `StagedSweepOptions` (`BrowserStorageOptions` and a `signal`); `BrowserStorageOptions` gains
// `locks?: LockManagerProvider`, and the entry point exports the types `LockManagerLike`,
// `LockManagerProvider`, and `StagedSweepOptions`.)

// ===== @moviemaker/media root, stage 3.5 additions =====
import type { Fingerprint, Micros, Rotation } from '@moviemaker/core';
import type { AppPaths, MediaAccess } from '@moviemaker/platform';

export type JobPriority = 'user' | 'normal' | 'background';
export type ThumbnailSide = 96 | 192 | 384;
export interface JobInputs {
  readonly probe: { readonly location: string };
  readonly thumbnail: {
    readonly location: string;
    readonly fingerprint: Fingerprint;
    readonly media: 'photo' | 'video';
    readonly rotation: Rotation;   // the video's, from the probe; 0 for a photo
    readonly time?: Micros;        // video only
    readonly side: ThumbnailSide;  // the longer side, never upscaled
  };
}
export interface JobOutputs {
  readonly probe: MediaResult<ProbedAsset>;
  readonly thumbnail: { readonly location: string; readonly width: number;
                        readonly height: number; readonly cached: boolean };
}
export type JobKind = keyof JobInputs;
export type JobFailureCode =
  | 'environment-unsupported'  // no crypto.subtle (probe jobs; G15)
  | 'invalid-input'
  | 'job-timeout'
  | 'source-unavailable'       // the frame source gave no picture; its diagnostic in the message
  | 'failed';                  // a throw; the message for logs
// (2026-12-08, as built, for Q3.31, ratified 2026-12-09: also 'busy' (the host's live-job limit), and, set by the
// client alone, 'worker-failed' (the worker's `error` or `messageerror`) and 'invalid-message'
// (a malformed final message for a job).)
export type JobOutcome<K extends JobKind> =
  | { readonly status: 'done'; readonly output: JobOutputs[K] }
  | { readonly status: 'failed'; readonly code: JobFailureCode; readonly message: string }
  | { readonly status: 'cancelled' };
export interface JobHandle<K extends JobKind> {
  readonly outcome: Promise<JobOutcome<K>>;   // resolves exactly once, never rejects
  setPriority(priority: JobPriority): void;
  cancel(): void;
}
/** Structural, as the engine's: postMessage and a 'message' listener. */
export interface JobPort { /* postMessage(data), addEventListener('message', listener) */ }
// (2026-12-08, as built, for Q3.31, ratified 2026-12-09: the listener types are 'message', 'error', and
// 'messageerror'; the client listens for the last two.)
export interface MediaJobClient {
  submit<K extends JobKind>(kind: K, input: JobInputs[K], options?: {
    readonly priority?: JobPriority;                      // default 'normal'
    readonly onProgress?: (fraction: number) => void;
  }): JobHandle<K>;
  /** Cancels every job of this client; idempotent. */
  dispose(): void;
}
export function createMediaJobClient(port: JobPort): MediaJobClient;
export interface MediaJobWorkerOptions {
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
  readonly concurrency?: number;       // default 2
  readonly cacheBudgetBytes?: number;  // default 512 MiB
}
/** Called by the app's job worker file, as startEngineWorker is by the engine's. */
export function startMediaJobWorker(port: JobPort, options: MediaJobWorkerOptions): void;
export const MEDIA_JOB_DEFAULTS: {
  readonly concurrency: 2; readonly cacheBudgetBytes: number; // 512 MiB
  readonly probeTimeoutMs: 30_000; readonly thumbnailTimeoutMs: 15_000;
};
// (2026-12-08, as built, for Q3.31, ratified 2026-12-09: also `maxLiveJobs: 10_000`, the jobs submitted and not yet
// answered, beyond which a `submit` fails `busy`.)
```

##### C. G4: the test helpers once (HL)

- **HL1** `@moviemaker/platform/testing` exports the helpers of `src/testing/contract.ts` listed in
  *B*; their behaviour and the contract suites' case counts are unchanged.
- **HL2** The playground's `src/platform-check/assertions.ts` uses them instead of its copies
  (`assert`, `expectOk`, `expectFailure`, `expectUsageError`, `patternBytes`, `sameBytes`); only
  what has no counterpart (`fail`) stays. The platform spec's 18 tests, titles, counts, and skip
  pairs are unchanged.
- **HL3** `src/browser/fake-opfs.ts` keeps its `pattern`, `value`, and `codeOf`: the
  `entryIsolation` row of Q3.10 forbids every file under `src/browser/` to import `src/testing/`,
  so two copies remain by design (G5's recorded exception), and G4 closes with that note.

##### D. G1: sweeping staged files (SW)

- **SW1** Every browser writer (`opfs-writer.ts`, so `AppPaths` stores, `ExportSink`, and
  `ProjectFiles` alike) takes an exclusive Web Lock named `moviemaker-staged-<uuid>`, the staged
  file's own name, **before** creating the file, and releases it only after the file has been
  moved under its name or removed. The lock is held across the whole life of the writer,
  `close` and `abort` included; WR1 to WR5 and AP1 to AP6 are unchanged.
- **SW2** `sweepStagedFiles` lists `.tmp/` and, for each file, requests its lock with
  `ifAvailable: true`; it removes the file only while holding that lock, and keeps it when the lock
  is held elsewhere (a live writer in this or another tab or worker: the second tab keeps its
  file). A file that is gone by then counts as removed by nobody, and no failure. A name that is
  not a UUID (nothing writes one) is left alone.
- **SW3** The browser releases a context's locks when it ends, so a crashed or closed tab's staged
  files become sweepable; a writer whose lock request fails or that has no `navigator.locks` writes
  without one, and the sweep then answers `unsupported` and deletes nothing (§13.5 lists Web Locks,
  Chromium 69, with the browser implementation's other needs).
- **SW4** Phase 5 stage 5.1's start-up runs it (Q3.14); in this stage the playground's platform
  check runs it, and nothing else does.

##### E. G11: an aborted close leaves no staged file (AB)

- **AB1** The playground's storage checks, on the page and in the dedicated worker, count the
  files in `.tmp/` before a writer opens and after its `abort` settles, for an abort before
  `close`, during `close` (each point the check can reach, as the existing case *an abort at any
  point of a close*), and after it: the count is back where it started, and the name holds the
  earlier file or the whole new one (WR5). *(2026-12-08, as built: the count leaves out
  Chromium's `<uuid>.crswap` swap file, which Chromium lists beside an open writable's file and
  removes itself; G49.)*
- **AB2** The same checks run SW2 for real: a writer open in the dedicated worker keeps its staged
  file through a sweep from the page; after `worker.terminate()` the next sweep removes it; a
  stray file planted in `.tmp/` with no lock is removed.

##### F. The scheduler (JS)

- **JS1** At most `concurrency` jobs run at once. Jobs start by priority (`user`, then `normal`,
  then `background`), then in submission order. A running job is never pre-empted.
- **JS2** Two submissions of one job (the same kind and the same canonical input: a probe's
  location; a thumbnail's fingerprint, side, and time bucket, *TH1*) while it is queued or running
  are one job: it runs once, its priority is the highest asked, every caller gets the outcome,
  and it is cancelled only when every caller has cancelled.
- **JS3** A queued job cancelled is `cancelled` at once and never starts. A running job cancelled
  has its signal aborted and is `cancelled` once it settles, its output dropped, unless `done` was
  already sent.
- **JS4** Every caller gets exactly one outcome; progress is a fraction in `[0, 1]`, never
  decreasing, at most one event per 100 ms per job, none after the outcome.
- **JS5** A job still running after its kind's timeout fails with `job-timeout`, its signal is
  aborted, its slot is freed, and its late result is ignored.
- **JS6** A job that throws fails with `failed`; the scheduler keeps running; no promise of it is
  left without a handler.
- **JS7** `dispose` cancels every job, settles every outcome, and clears every timer.
- **JS8** The scheduler uses no DOM and runs on any thread; tests drive it with Vitest's fake
  timers.

##### G. The worker and its protocol (WP)

- **WP1** The app owns the job worker file, which calls `startMediaJobWorker(self, { access,
  appPaths })` with the platform's `MediaAccess` and `AppPaths` created in that worker (both work
  in workers, MA6, AP6). The skeleton runs one job worker; §12's "workers" can grow later.
- **WP2** Messages are plain data. Page to worker: `submit` (a client-chosen integer id, the kind,
  the input, the priority), `cancel` (id), `set-priority` (id, priority). Worker to page: `progress`,
  `done`, `failed`, `cancelled`, each with its id. The worker checks each message's shape at the
  boundary: an invalid `submit` fails with `invalid-input`; anything else unknown is answered
  `invalid-message` and ignored, as the engine does (§8.2). *(2026-12-08, as built, for Q3.31,
  ratified by the user on 2026-12-09:
  page to worker also `dispose`, which cancels every job at once, the queued ones before a slot
  frees, and after which a `submit` is answered `cancelled`; a `submit` whose id is live, or
  beyond `maxLiveJobs` live jobs, is answered `invalid-message` or `busy`.)*
- **WP3** The client resolves each handle exactly once; `dispose` cancels its jobs and resolves
  them `cancelled`; ids are never reused by one client.
- **WP4** The worker creates its own frame source (`maxDecoders: 1`) for thumbnails, separate
  from the engine worker's; together they may hold three decoders (*N*).

##### H. The cache (CA)

- **CA1** Entries live in `appPaths.store('cache')` only. Names, one flat segment each:
  `thumb1-<fingerprint>-s<side>.jpg` for a photo and `thumb1-<fingerprint>-s<side>-t<bucket>.jpg`
  for a video, where `bucket` is `floor(time / 100 000)` (a tenth of a second), and `thumb1`
  changes when the thumbnail's form changes. Every name passes AP1's rule (`checkStoreName`: one
  segment); the key has no project, asset id, or location, so one thumbnail serves every project
  (ADR-0005). *(Rewritten 2026-12-09, Q3.30 ratified by the user. Until then the rule named
  `thumb1/<fingerprint>/s<side>.jpg` and `thumb1/<fingerprint>/s<side>-t<bucket>.jpg`, nested,
  as Q3.28 approved; C5 built the flat names because the browser `AppPaths` store accepts a
  name of one segment only, with the key's content as planned.)*
- **CA2** A lookup finds an entry by name; a read failure of an entry (it vanished, it is short)
  is a miss: the job recomputes and overwrites it.
- **CA3** A put is one `create`, written, then closed; a cancelled or failed job aborts its
  writer, so an entry is whole or absent (AP3), and an abort that loses the race to `close` leaves
  a whole entry (Q3.15), never a partial one.
- **CA4** After each put, if the listed sizes exceed `cacheBudgetBytes`, entries are deleted
  least recently used first until the total is at most 90 % of the budget; an entry being written
  or just returned is never deleted. "Used" is the last access in this worker's life, else the
  file's modification time.
- **CA5** Last-access times are kept in `index-lru1.json` in the same area, written at most once
  every 30 s and on `dispose`; a missing or unreadable index is rebuilt from `list()`, and the
  index is never trusted for what exists (the listing is). *(Rewritten 2026-12-09, Q3.30
  ratified; until then the rule named `index/lru1.json`, nested.)* *(2026-12-08, as built:
  `startMediaJobWorker` never disposes its cache, so the index is written only by the 30 s rule
  while jobs run, and recency otherwise falls back to the files' modification times (G62).)*
- **CA6** The cache area may vanish at any time (AP6): `not-found` anywhere is a miss; the cache
  reads and writes nothing outside its area; deleting the whole area loses only time.
- **CA7** Two job workers (two tabs) share the area, each with its own index: at worst one evicts
  an entry the other has just written, which is recomputed later; AP3 keeps every entry whole.
- **CA8** `cacheBudgetBytes` 512 MiB and the side ladder 96, 192, 384 are provisional (Q3.28);
  Phase 9 stage 9.5 measures them on devices.

##### I. The jobs (TH, PJ)

- **TH1** A thumbnail is made through `createMediaFrameSource` (*WP4*), with `maxSize` the side;
  a video at `bucket × 100 000` µs (the frame whose interval contains it, VD2), a photo upright as
  the frame source gives it.
- **TH2** It is drawn on an `OffscreenCanvas` with high-quality smoothing, upright: a video frame
  turned clockwise by `rotation`; its longer side is `side`, or the source's own if smaller (never
  upscaled); the frame is closed right after the draw.
- **TH3** It is encoded as JPEG at quality 0.8 with `convertToBlob`, written to the cache (CA3),
  and the output is its location (readable through `MediaAccess`), size, and `cached: false`; a
  hit answers `cached: true` without opening the frame source (TH4).
- **TH5** A frame source that gives no picture fails the job with `source-unavailable` and the
  frame source's diagnostic code in the message; nothing is cached.
- **PJ1** `startMediaJobWorker` checks `globalThis.crypto?.subtle` once, when it starts; without it
  every probe job fails `environment-unsupported` before any read (G15). Thumbnail jobs are
  unaffected.
- **PJ2** `probeAsset` moves its own check to before it opens the location, so a direct caller in
  an insecure context also fails before reading; it still throws, as FP5 says, and changes nothing
  else.
- **PJ3** A probe job runs `probeAsset` with the job's signal; its output (the probe and the
  fingerprint, or a `MediaResult` failure, which is a `done` outcome) is not written to the disk
  cache: it is kept on the asset (§9).

##### J. Tests (T)

- **T1** Node, `packages/platform/src/browser/staged-sweep.test.ts` and `opfs.test.ts`, over the
  fake OPFS and a fake `LockManager`: SW1's order (the lock before the file, released only after the
  move or the removal, also on abort and failure); SW2 (held kept, free removed, a file vanishing
  mid-sweep, a non-UUID name left); SW3 (no `navigator.locks`: writers still work, the sweep
  `unsupported`, nothing deleted).
- **T2** Node, `packages/platform/src/testing/contracts.test.ts` (or the root `index.test.ts`):
  HL1's export list exactly.
- **T3** Chromium, `tests/platform/platform.spec.ts` (project `platform`): AB1 and AB2 on the page
  and in the worker; the spec's new case counts and titles asserted, as today.
- **T4** Node, `packages/media/src/jobs/scheduler.test.ts`: JS1 to JS7 as a table, and 2 000
  seeded random sequences of submit, cancel, set-priority, timeout, throw, and dispose, checking
  after each step that at most `concurrency` run, and at the end that every caller had exactly one
  outcome and no event followed it. *(2026-12-08, as built: eight seeded walks of 2 000 jobs
  each, concurrency 1 to 5, with timeouts in four and a dispose in three, checking the same
  things after each step and at the end; read by the Planner as meeting the rule.)*
- **T5** Node, `packages/media/src/jobs/cache.test.ts`, over `createFakeAppPaths`: CA1's names
  through `checkStoreName`; CA4's order and its 90 %; CA5's index lost and corrupted; CA6's area
  wiped mid-run; a cancel at every await point of a put leaves the entry whole or absent.
- **T6** Node, `packages/media/src/jobs/{probe-job,thumbnail-job}.test.ts`: PJ1 and PJ2 with a
  counting fake `MediaAccess` and no `crypto.subtle` (zero reads); TH2's rotation table (0, 90,
  180, 270) and no upscaling over a fake frame source and canvas; every fake frame closed once;
  TH4's hit opening nothing; TH5.
- **T7** Node, `packages/media/src/jobs/protocol.test.ts`: host and client over a fake port
  pair: WP2's validation, `invalid-message`, ids, dispose.
- **T8** Chrome, `apps/playground/tests/media/jobs.spec.ts` (project `media`), through the
  playground's job worker: probe jobs of the fixtures equal stage 3.2's page probe; thumbnails of
  `photo-orientation-6` and the PNG upright, of `video-h264-aac` at three times with the ring of
  the expected frame (stage 3.3's T6 method at thumbnail size), of `video-rotated-90` upright;
  **reuse across projects:** the same bytes stored under two locations (two "projects") give one
  entry, the second job `cached: true` with the job worker's frame source untouched; **cancel:**
  20 seeded cancel delays leave in the cache only entries that decode at their size, and no staged
  file in `.tmp/` once settled; **delete the cache:** after the OPFS `cache/` folder is removed,
  a project file in `data` and a file in `recovery` are byte-identical, and the next job recomputes
  (`cached: false`) the same picture within 2 per channel; a small `cacheBudgetBytes` keeps the
  total within it; with `concurrency` 1, a `user` job queued after `background` ones starts first.
- **T9** No golden reference for thumbnails: JPEG and decoder output differ by platform; T8
  compares with computed values within stated bounds, and a failure beyond them is reported, not
  widened.

##### K. Lint and registration (LN)

- **LN1** No new dependency, entry point, export condition, allowlist entry, or Playwright
  project. `media`'s new files are under its `src/jobs/`; the job worker file and its check hook
  are playground source; the new spec is picked up by the `media` project's folder. Web Locks,
  `OffscreenCanvas`, and `convertToBlob` are globals. `eslint.config.js`, `tools/lint/`, every
  `package.json`, `pnpm-lock.yaml`, the Playwright configurations, and CI stay unchanged; a session
  that finds one must change stops and reports.

##### L. Sessions

As stage 3.4's *I*: one local commit per session (`Phase 3 stage 3.5 Cn: …`), `pnpm typecheck`,
`pnpm lint`, and `pnpm format:check` in each, no rule tags in comments, a long session commits
what holds and reports.

| Session | Content | Files | Checks | Needs |
|---|---|---|---|---|
| C1 | HL: G4 | `packages/platform/src/testing/index.ts`, `src/testing/contract.ts` (exports only), `src/testing/contracts.test.ts`; `apps/playground/src/platform-check/assertions.ts` and the modules that import it | `pnpm exec vitest run --project platform --project playground`; `pnpm --filter @moviemaker/playground exec playwright test --project platform`: 18 tests, the same titles, counts, and skip pairs | — |
| C2 | SW: G1's lock and sweep | `packages/platform/src/browser/opfs-writer.ts`, `src/browser/opfs.ts`, new `src/browser/staged-sweep.ts`, `src/browser/index.ts`, `src/browser/fake-opfs.ts` (a fake `LockManager`), `src/browser/opfs.test.ts`, new `src/browser/staged-sweep.test.ts` | `--project platform` | — (not beside 3.4 C2: `browser/index.ts`) |
| C3 | AB: G11 and the sweep in Chromium | `apps/playground/src/platform-check/storage-checks.ts`, `storage-suite.ts`, `sandbox.ts` (if the worker case needs it), `apps/playground/src/platform-check.worker.ts`, `tests/platform/platform.spec.ts` | `playwright test --project platform`, the new counts recorded | C1, C2 |
| C4 | JS: the scheduler | new `packages/media/src/jobs/scheduler.ts`, `scheduler.test.ts` | `--project media` | Q3.28 (answered 2026-12-08) |
| C5 | CA: the cache | new `packages/media/src/jobs/cache.ts`, `cache.test.ts` | `--project media` | Q3.28 (answered 2026-12-08) |
| C6 | TH, PJ: the two jobs, G15 | new `packages/media/src/jobs/probe-job.ts`, `thumbnail-job.ts` and their tests; `packages/media/src/probe-asset.ts`, `src/probe-asset.test.ts` (PJ2) | `--project media` | C5 |
| C7 | WP: host, client, root exports | new `packages/media/src/jobs/protocol.ts`, `host.ts`, `client.ts`, `protocol.test.ts`; `packages/media/src/index.ts`, `src/index.test.ts` | `--project media` | C4, C6; not beside 3.4 C1 (`index.ts`) |
| C8 | The playground's job worker and T8; **the gate** | new `apps/playground/src/media-jobs.worker.ts`, `src/media-jobs-check.ts`; `src/main.tsx` (the hook on demand); new `tests/media/jobs.spec.ts` | The six gate commands with what they printed; the headed run of the three projects with `--workers=2`, with its counts | C3, C7 |
| R | Reviewer: fresh clone of C8's commit | — | `pnpm install`, the six gate commands; at least 15 mutations, each killed (SW1's lock taken after the file; SW2 deleting a held file; JS1's priority order reversed; JS2's join removed; JS3's queued cancel starting the job; JS4's second outcome; JS5's slot not freed; CA3's abort removed; CA4 evicting most recently used; CA4's 90 % off; CA1's key with the asset id; TH2's rotation counter-clockwise; TH4's hit decoding; PJ1 removed; AB1's count check removed); a second tab's writer kept through a sweep, by hand or in T3 | C8 |
| P | Planner: exit criteria on disk; documents | `docs/moviemaker-architecture.md` (§9 *Thumbnails and waveforms*; §12: the scheduler, the job worker, the cache names, budget, and eviction; §13.1 *Writers* and the browser paragraph: the Web Lock and the sweep; §13.5: Web Locks), `docs/moviemaker-glossary.md` (*Background job*, *Thumbnail*, *Cache* if used as a term), `.github/instructions/tests.instructions.md` (*Platform tests*, *Media tests*), `AGENTS.md` (DoD step 4 counts, *Current phase*), the roadmap, [Phase 5](phase-5-playback-and-export.md) stage 5.1 (the sweep's call, the job worker's start-up), [Phase 9](phase-9-android-app.md) stage 9.5 (three decoders, the cache budget), this document | R |

C1 and C2 may run side by side, and C4 and C5 too; C3 needs C1 and C2; C6 needs C5; C7 needs
C4 and C6; C8 needs C3 and C7. C8 owns the stage's definition-of-done gate.

**Side by side with stage 3.4** (shared files in 3.4's *J*): 3.4 C1 can run beside 3.5 C1, C2,
C4, C5, or C6, but not beside 3.5 C7; 3.4 C2 can run beside any 3.5 session except C2; 3.4 C3
and C4 can run beside any 3.5 session (3.4 owns `app.tsx` and the decode check, 3.5 `main.tsx`
and the platform check). When both stages finish in one integration, one gate covers both.

##### M. Exit criteria added by the plan

- G4: the helpers exported once (HL1), the playground's copies removed (HL2), `fake-opfs.ts`'s
  copies kept by the isolation rule (HL3); the platform spec's existing 18 tests unchanged.
- G1: every browser writer holds its staged file's Web Lock (SW1); the sweep removes only unheld
  staged files and keeps a live writer's, in another worker included (T1, T3).
- G11: no staged file remains after an aborted close, on the page and in the worker (AB1, T3).
- G15: without `crypto.subtle`, no probe job and no `probeAsset` call reads a byte (PJ1, PJ2, T6).
- The scheduler's rules JS1 to JS7 hold over 2 000 random sequences (T4).
- `media`'s root adds exactly *B*'s media part; the platform entry points add exactly *B*'s
  platform parts; `core`, `engine`, and `platform`'s root are unchanged. *(2026-12-09: *B*
  includes its "as built" additions, ratified by the user with Q3.31.)*
- The stage's own criteria in Chrome (T8): a cancelled job leaves no partial entry; deleting the
  cache area loses no project data and everything is recomputed; thumbnails are cached by
  fingerprint and reused across projects.
- The gate is reported, headless and headed.

##### N. Edge cases and known limits

- Three decoders at once (two in the engine worker, one for thumbnails): fine on desktop Chrome,
  unmeasured on Android, whose hardware decoders are few; measured in Phase 9 stage 9.5, where the
  job worker may get no decoder of its own while the preview plays.
- A job that ignores its signal keeps working after `job-timeout`; its result is dropped, and the
  frame source's own timeout (10 s) bounds a hung decode.
- A thumbnail at a time past the end of a video gets the last frame (VD2); the caller chooses
  the times (filmstrip layout is Phase 6's).
- Two tabs evicting each other's fresh entries (CA7); the index lost on a crash (rebuilt, CA5).
- The browser may clear the origin's storage under pressure; the cache is then empty, and nothing
  else is assumed (Phase 5 stage 5.1 asks for persistent storage if it wants it).
- Electron and Android writers stage differently; their sweeps are Phases 6 and 9's.

##### O. Not in stage 3.5

Waveforms, proxies, intermediates, and HEIC (Phase 8); audio preparation as a job (Phase 4, whose
`audio` code the app's job worker registers without `media` importing `audio`, §3); the export
controller's use of jobs (Phase 5 stage 5.4); filmstrip layout and thumbnail display (Phase 6);
calling the sweep at app start-up (Phase 5 stage 5.1); per-device budgets (Phase 9 stage 9.5).

#### Result (2026-12-08; Complete 2026-12-09)

**What landed**, all 2026-12-08, none pushed (`origin/main` is `5f07b41`); read by the Planner
from the commits and the code at `7f5c3c8`:

- **C1** (`61276d9`, HL). `@moviemaker/platform/testing` exports `check`, `failedWith`,
  `isPlainData`, `patternBytes`, `pause`, `readAll`, `sameBytes`, `sameValue`, `succeeded`, and
  `throwsUsageError` beside `runContractSuite` and `skip`, pinned by `contracts.test.ts`. The
  playground's platform check imports them; `assertions.ts` keeps only `fail`. `fake-opfs.ts`
  keeps its own copies (HL3; G4 closed with G5's recorded exception).
- **C2** (`44b6b63`, SW). `opfs.ts` gains `stagedLockName` (`moviemaker-staged-<uuid>`),
  `holdLock`, and the `locks` seam of `BrowserStorageOptions` (default `navigator.locks`).
  `createOpfsWriter` takes the exclusive lock **before** it creates the staged file and releases it
  after the move or the removal, on `close`, `abort`, and every failure; `AppPaths`, `ExportSink`,
  `ProjectFiles`, and `AssetPicker` pass the lock manager to it. New `staged-sweep.ts`:
  `sweepStagedFiles(options?)` gives `PlatformResult<{ removed, kept, failed }>`; it lists `.tmp/`,
  takes only files named by a lowercase UUID, requests each lock with `ifAvailable` (held: kept;
  free: deleted while holding it; vanished: counted nowhere), isolates each file's error (counted
  `failed`), checks the signal between files, and answers `unsupported` without a lock manager.
  Tests: `staged-locks.test.ts` (new, beyond the file list) and `staged-sweep.test.ts` over the
  fake OPFS and a fake `LockManager`.
- **C3** (`21ddd44`, AB). The *Browser storage* suite gains two cases on the page and in the worker
  (8 to 10 each): an abort before, during, and after a close leaves no staged file and the earlier
  file or the whole replacement; a sweep keeps a live writer's file, removes a stray one, and
  leaves a name that is no UUID. A new suite *Staged files across contexts* (page only, 1 case):
  a writer held in a dedicated worker survives a sweep from the page and is swept once the worker
  ends. `platform.spec.ts` gains three tests over two real tabs of one context: a sweep in the
  second tab keeps the first tab's live writer; a tab closed mid-write leaves a file the other
  tab's sweep removes; an abort in the first leaves nothing to sweep. **Found:** Chromium lists a
  `<uuid>.crswap` swap file beside an open writable's staged file; the checks' counts leave it out
  and the sweep ignores it (G49). **SW4 held:** nothing but the playground's platform check calls
  the sweep; Phase 5 stage 5.1's start-up is where it goes.
- **C4** (`b397b29`, JS). `jobs/scheduler.ts`: `createJobScheduler({ concurrency?, timers? })`,
  default concurrency 2; priorities `user`, `normal`, `background`, ties first-in first-out, no
  pre-emption; submissions with one key joined while queued or running; `cancel` per caller;
  progress throttled to one event per 100 ms; a per-job timeout (`job-timeout`); `dispose`; a
  `JobFailure` class carries a job's own code. `scheduler.test.ts`: JS1 to JS7, and eight seeded
  walks of 2 000 jobs (T4 annotated).
- **C5** (`812afe6`, CA). `jobs/cache.ts`, `openThumbnailCache({ appPaths, access, budgetBytes?,
  now? })` over `appPaths.store('cache')`: budget 512 MiB, eviction to 90 % least recently used
  first, the entry being written and the last one returned protected; sides 96, 192, 384; time
  bucket 100 000 µs; **flat names** `thumb1-<fp>-s<side>[-t<bucket>].jpg` and the index
  `index-lru1.json` (CA1 and CA5 annotated; Q3.30); the index written at most every 30 s and on
  `dispose`, rebuilt from the listing, a future time clamped to now; work on one name serialised.
  Opening lists the area, deletes empty and corrupt entries, and reads the index; a corrupt entry
  found by `get` is deleted and is a miss.
- **C6** (`2a5b1bb`, TH, PJ). `jobs/thumbnail-job.ts` (`createThumbnailJob`,
  `submitThumbnailJob`; the key is (fingerprint, side, bucket), with no location or rotation;
  a hit reads the stored JPEG's header for its size and opens no frame source, and an unreadable
  one is recomputed), `jobs/thumbnail-imaging.ts` (`browserThumbnailImaging`: an `OffscreenCanvas`
  draw turned clockwise, never upscaled, `convertToBlob` JPEG at 0.8), `jobs/probe-job.ts`
  (`createProbeJob`, `submitProbeJob`, key the location; `environment-unsupported` before any
  read), `jobs/job-failure.ts` (`JobFailureCode`). `probeAsset` throws before opening the location
  when `crypto.subtle` is missing (PJ2, G15 closed). None of these is in the root.
- **C7** (`0ce4857`, WP). `jobs/protocol.ts` (messages, `parseJobHostMessage`,
  `parseJobWorkerMessage`, `isJobOutput`; own properties of plain objects only, lengths bounded),
  `jobs/host.ts` (`runJobHost`, `startMediaJobWorker`, `MEDIA_JOB_DEFAULTS`; the worker's own frame
  source, `maxDecoders: 1`, made on the first thumbnail; the cache opened on first use and retried
  after a failed open), `jobs/client.ts` (`createMediaJobClient`). Beyond WP2: a `dispose` message
  (Q3.31). `media`'s root adds `createMediaJobClient`, `startMediaJobWorker`, `MEDIA_JOB_DEFAULTS`,
  and the types `JobFailureCode`, `JobHandle`, `JobInputs`, `JobKind`, `JobOutcome`, `JobOutputs`,
  `JobPort`, `JobPriority`, `MediaJobClient`, `MediaJobWorkerOptions`, and `ThumbnailSide`.
- **C8** (`d5b0aa1`). `apps/playground/src/media-jobs.worker.ts` (the job worker: its own
  `MediaAccess`, instrumented, and `AppPaths`; a stats message for the spec), `media-jobs-check.ts`
  and `media-jobs-check-shared.ts` (the hook `moviemakerPlayground.jobs`, loaded on demand from
  `main.tsx`), and `tests/media/jobs.spec.ts`, 50 tests in the `media` project: the environment;
  probe jobs (the fifteen fixtures equal to the page's probe, typed failures, a bad input, two
  probes joined, the module count); photo thumbnails (eight orientations upright at three sides,
  `photo-no-exif`, the PNG, a larger photo cut to the side); video thumbnails (two videos at three
  times, the rotated video upright, progress, the tenth-of-a-second bucket); the cache (hits that
  touch neither the file nor a decoder, **one entry for the same bytes under two locations**,
  corrupt entries rewritten, a reload, **the cache area deleted with the `data` and `recovery`
  files byte-identical and the picture remade**, a small budget evicting least recently used);
  scheduling (priority order, priority changes, the concurrency limit at 1, 2, 3, and the default,
  **cancels leaving no entry and no staged file**, 20 seeded cancels, dispose); and a closing
  check that every group ran and no page logged an error or warning.
- **The review's remediation.** `1ed72ff`: the cache checks a JPEG's end marker `FF D9` and a
  minimum of 8 bytes in `get`, on opening, and in `put`, so a cut JPEG is no hit. `a589228`: the
  client settles every pending job `worker-failed` on the worker's `error` or `messageerror`, and
  `invalid-message` on a malformed final message for a job; the host refuses beyond
  `maxLiveJobs` (10 000) live jobs with `busy`; a submit after `dispose` is `cancelled` (three
  codes and a default beyond *B*, Q3.31). `4ae4764`: a test of the minimum size on opening.
  `bed8ae9`: a failed read of an entry's head or tail no longer deletes it. `8251875` and
  `fe7b5e9`: after `dispose`, a submit with a live id gets `invalid-message`, so one outcome per
  id. `e5f2137` and `7f5c3c8`: a robust first navigation (below).
- **The flake.** At `e5f2137` the Reviewer's three `pnpm test:golden` runs failed intermittently:
  a first `page.goto` aborted with `net::ERR_ABORTED`. The Coder reproduced it with Google Chrome
  launched under load, whatever the URL (28 of 80 launches with 20 in parallel; never with the
  bundled Chromium): not a defect of the playground. `7f5c3c8` adds `gotoWithRetry` (two retries
  on `net::ERR_ABORTED` or `net::ERR_CONNECTION_*`, after the preview server answers again) and
  `openPlayground` and `closePage` in `apps/playground/tests/media/playground.ts` and
  `tests/platform/playground.ts`, and `gotoWithRetry` in `tests/golden/browser.ts` (three copies,
  G61); page hooks are null-safe; the closed-tab sweep test polls up to 60 s within a 90 s test
  timeout, because a closed tab's locks are released only when its process ends;
  `capabilities.spec.ts`'s `beforeAll` gets 120 s. No assertion was loosened (the Reviewer).
- **LN1 held:** no dependency, entry point, export condition, allowlist entry, Playwright project,
  configuration, or `package.json` changed (`git diff --stat e995a97 7f5c3c8`); `core`, `engine`,
  and `platform`'s root are unchanged.

**Not as planned** (each annotated in the plan; the first two need the user):

- CA1 and CA5: flat names instead of the nested ones (Q3.30).
- Beyond *B* (Q3.31): the `dispose` message and the host's answers around it (WP2);
  `MEDIA_JOB_DEFAULTS.maxLiveJobs` and `busy`; `worker-failed` and `invalid-message` as
  `JobFailureCode`s; `JobPort`'s `error` and `messageerror` listeners; `StagedSweep.failed`;
  `StagedSweepOptions` with a `signal`; `BrowserStorageOptions.locks` with the exported types
  `LockManagerLike` and `LockManagerProvider`. *M*'s criterion "the platform entry points add
  exactly *B*'s platform parts" and the root's "exactly *B*'s media part" hold only once these
  are ratified.
- AB1's count leaves out `.crswap` (G49); T4's shape (annotated, read as met).
- Files beyond the sessions' lists, all source or tests: C2's `staged-locks.test.ts`,
  `app-paths.ts`, `asset-picker.ts`, `export-sink.ts`, and `project-files.ts`; C3's
  `staged-suite.ts`, `staged-hook.ts`, `types.ts`, `http-suite.ts`, and `platform-check.ts`; C8's
  `media-jobs-check-shared.ts`; the remediation's specs and helpers.

**The gate.** The Coder, at `7f5c3c8`: `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, and
`pnpm build` exit 0; `pnpm test` 98 files, 7 896 tests; `pnpm test:golden` 245 tests, `chromium`
90, `platform` 22, `media` 133 (`media.spec.ts` 24, `decode.spec.ts` 34, `playback.spec.ts` 7,
`capabilities.spec.ts` 18, `jobs.spec.ts` 50), 243 passed and 2 skipped (the phone cases), five
runs in a row; headed, `--workers=2`, the three projects: the same counts.

**The review (R).** Fresh clones. At `d5b0aa1`: the gate passed after one intermittent
`ERR_ABORTED`. Platform half: no window found in the lock order (the lock is taken before the file
exists and released after the move or removal); 10 mutations, 9 killed; M5 (the `kind === 'file'`
filter dropped) survived, no test having a directory named like a UUID (G53). Media half: three
findings, fixed by the remediation: the client hanging when the worker dies, unbounded live jobs,
and a truncated JPEG served as a hit. The number of media-half mutations is not reported to this
document, so R's "at least 15 mutations" is not shown met. At `e5f2137`: 7 882 unit tests;
`pnpm test:golden` failed in 3 of 3 runs on the flake above, and a mutant (a failed read of an
entry deleting it) survived, fixed in `bed8ae9`. At `7f5c3c8`: 98 files, 7 896 tests; 3 of 3
`pnpm test:golden` runs passed (243 passed, 2 skipped); no assertion loosened.

**Known gaps** (numbered after stage 3.4's G48; placements *proposed*, for the user; none blocks
the Complete; *confirmed by the user on 2026-12-09*, each written into its closing stage, §7):

- **G49** The sweep ignores `.crswap` swap files (not UUID names), and the browser checks' counts
  leave them out where AB1 counts the files in `.tmp/`. Chromium removes a live writer's own; one
  survives only a crash of the whole browser, and is then never removed. *Proposed:* a known
  limit; Phase 5 stage 5.1's plan, which wires the sweep, decides whether it also removes a
  `.crswap` whose staged file is gone.
- **G50** A writer neither closed nor aborted keeps its lock and its staged file until its page or
  worker ends. *Proposed:* a known limit kept by review (every caller closes or aborts); Phase 5
  stages 5.1 and 5.3, whose controllers own the writers.
- **G51** SW3's fallback: a writer whose lock request fails while a lock manager exists writes
  without a lock, and a sweep in another context can then delete its staged file (its `close`
  fails). *Proposed:* a known limit (no such failure is known in Chromium); Phase 5 stage 5.1
  decides whether such a writer refuses to write instead.
- **G52** The sweep requests one lock at a time, so its cost grows with the files in `.tmp/`, and
  an abort mid-sweep answers `aborted` without the counts of what it removed. *Proposed:* a known
  limit; `.tmp/` holds a few files.
- **G53** No test has a directory named like a UUID in `.tmp/` (the surviving mutant M5).
  *Proposed:* the next change to `staged-sweep.test.ts` adds one.
- **G54** The scheduler has no aging: a steady stream of `user` jobs starves `background` ones.
  *Proposed:* a known limit; Phase 6, whose filmstrips submit many thumbnails, revisits it.
- **G55** The thumbnail job's key leaves out the location and the rotation, so a caller joined to
  a running job for another location or rotation gets the first caller's outcome, its failure
  included. *Proposed:* a known limit; the app submits one location and the probed rotation per
  fingerprint (Phase 5 stage 5.1's plan says so).
- **G56** The thumbnail job trusts the fingerprint it is given, and `fp1` samples only 3 MiB, so a
  hostile project that names another file's fingerprint, or a file crafted to share it, can put
  its own picture in the shared entry. *Proposed:* a known limit of ADR-0005's fingerprint; the app
  passes only fingerprints it computed itself (Phase 5 stage 5.1).
- **G57** Opening the cache reads the head and tail of every entry: at 512 MiB about 10 000
  entries, several seconds by estimate, not measured. *Proposed:* measured in Phase 9 stage 9.5
  with the budget; a later change validates lazily if it is slow.
- **G58** A Worker's `error` event also fires for an uncaught exception that does not stop the
  worker: the client then fails every pending and later job `worker-failed` for good, and the
  jobs running in the worker are not cancelled. *Proposed:* Phase 5 stage 5.1's job worker
  start-up terminates and restarts the worker on `error`.
- **G59** A cancelled job that ignores its signal and has no timeout holds its slot until
  `dispose`. Both job kinds have timeouts. *Proposed:* a known limit kept by review: every job
  kind gets a timeout.
- **G60** After `job-timeout`, a run that ignores its signal keeps working outside the
  concurrency limit (plan *N*). *Proposed:* a known limit; the frame source's 10 s timeout bounds
  a hung decode.
- **G61** `gotoWithRetry` is written three times (`tests/golden/browser.ts`,
  `tests/media/playground.ts`, `tests/platform/playground.ts`), one per spec folder's lint group.
  *Proposed:* a known limit kept by review; a change to one changes all three.
- **G62** `startMediaJobWorker` never disposes its cache, so the recency index is written only by
  the 30 s rule while jobs run, and recency after a restart falls back to the files' modification
  times. *Proposed:* Phase 5 stage 5.1's job worker start-up gives the worker a way to dispose
  its cache when the app closes.
- **G63** `jobs.spec.ts` is about 1 400 lines. *Proposed:* split by the next change that extends
  it, as G34.
- **G64** `jobs.spec.ts` waits a fixed 150 ms and 400 ms in two places (progress after the outcome;
  the aborted job's last read), against the test instructions' *No sleeps*. (Found by the Planner
  reading the spec.) *Proposed:* the next change to the spec polls for a condition instead, or
  records why it cannot.
- **G65** Chrome launched under load aborts a first navigation, and pages under heavy load time
  out; the retry handles the first. If the flake comes back, the Coder would set `workers: 4` and a
  `media` project timeout of 60 s in `playwright.config.ts`, a configuration change (Q3.32).
- **G66** CI's Linux Chrome has not yet run stage 3.4's and 3.5's specs (as G47): CI green is
  reported only up to `5f07b41`. *Proposed:* the Planner records the next push's run in §6; a
  failure stops for the user.

**Exit criteria checked on disk** (P, by the Planner, 2026-12-08, at `7f5c3c8`; no build or test
run; the gate and review results above are the Coder's and the Reviewer's reports):

- *A cancelled job leaves no partial cache entry:* `storeWhole` in `cache.ts` aborts its writer on
  the signal (AP3); `jobs.spec.ts`'s cancel cases and the 20 seeded cancels assert only whole
  entries and no staged file. Holds.
- *Deleting the cache directory loses no project data; everything is recomputed:* the cache
  writes only `store('cache')`; the spec's case removes the OPFS `cache/` folder and compares the
  `data` and `recovery` files and the remade picture. Holds.
- *Thumbnails are cached by fingerprint and reused across projects:* `thumbnailEntryName` and
  `thumbnailJobKey` have no location; the spec's two-locations case. Holds.
- *G1, G4, G11 (Q3.14):* the lock in `opfs-writer.ts` before `getFileHandle`, released in
  `commit`'s `finally` and after `discard`; `sweepStagedFiles`; the three two-tab tests and the
  worker suite; the abort case on the page and in the worker (counts without `.crswap`, G49);
  the helpers in `testing/index.ts`, the playground's copies gone but `fail`. Holds. The sweep at
  start-up is Phase 5 stage 5.1's (SW4).
- *G15:* `probeAsset` checks `crypto.subtle` before `access.open`; `createProbeJob` fails
  `environment-unsupported` before `probeAsset`; `probe-job.test.ts` and `probe-asset.test.ts`
  count zero reads. Holds.
- *M:* HL1 to HL3, SW1, SW2 (T1, T3), AB1 (as G49 says), PJ1, PJ2, JS1 to JS7 (T4 as annotated),
  the stage's own three in Chrome, and the gate headless and headed: hold. "Exactly *B*" for the
  root and the platform entry points: **not yet**, pending Q3.31; `core`, `engine`, and
  `platform`'s root unchanged: holds.

**Status:** every exit criterion holds on disk except *M*'s "exactly *B*", which waits for Q3.31,
and the cache names differ from CA1 and CA5, which waits for Q3.30. **Stage 3.5 is Implemented,
awaiting Q3.30 and Q3.31**; once both are answered as recommended, the plan's rules are amended
and the stage is Complete with no further code. Q3.32 blocks nothing. *(2026-12-09: both
answered as recommended; *M* holds with *B*'s ratified additions; Complete, *Closing* below.)*

**Closing (2026-12-09, by the Planner).** The user answered Q3.30 and Q3.31 as recommended:
the flat names and the additions beyond *B* are ratified; CA1 and CA5 are rewritten and *B*'s and
WP2's annotations marked ratified. Q3.32 answered as recommended: no `workers` or timeout change
now; if the flake returns, the Coder reports the run and asks again. The placements proposed for
G49 to G66 (and stage 3.4's G37 to G44, G46, and G47) are confirmed, and each is written into its
closing stage (§7, *Carried*). Re-checked on disk at `6f88f6e`: `git log 7f5c3c8..6f88f6e` is
one documentation commit, and no file under `packages/`, `apps/`, or `tools/`, nor
`eslint.config.js`, any `package.json`, or `pnpm-lock.yaml`, changed since `7f5c3c8`, so the
checks above hold; `media`'s `index.ts` and `platform`'s `browser/index.ts` export exactly *B*
with its ratified additions; `cache.ts` names `thumb1-` entries and `index-lru1.json`; `host.ts`
has `maxLiveJobs: 10_000` and `busy`; `client.ts` sets `worker-failed`. No build or test run by
the Planner; the gate is the Coder's and the Reviewer's at `7f5c3c8`. **Stage 3.5 is Complete
(2026-12-09).** The commits up to `6f88f6e` were pushed on 2026-12-09 (26 commits, `6ca3ea5` to
`6f88f6e`); CI's run of that head is the first of `capabilities.spec.ts` and `jobs.spec.ts` on
Linux Chrome (G47, G66), and its result is not known here: the user reports it from the
repository's *Actions* page (carried to [Phase 4](phase-4-audio.md) stage 4.1).

**For Phase 4 (found reading the code).** `JobKind` is a closed union (`probe`, `thumbnail`), and
`startMediaJobWorker` builds only those two: the app cannot register another job kind, though plan
*O* has Phase 4's audio preparation run as a job that "the app's job worker registers without
`media` importing `audio`". And the thumbnail cache's eviction lists and counts every file of the
`cache` area but its index, so another cache there (prepared PCM, architecture §12) would be
counted against the thumbnail budget and evicted by it. Phase 4 stage 4.1's plan decides both (a
change to `media`'s public shape, a question for the user); written into its handoff.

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
| Q3.12 | Restate stage 3.1's criterion *L* "the contract suites pass against every fake and against the browser implementation, in Node and in Chromium"? They pass against the browser implementation in Chromium only: *G*'s second `entryIsolation` row, which the user approved with Q3.10, forbids every file under `src/browser/`, tests included, to import `src/testing/`, so *H*'s Node runs cannot be written. In Node the browser implementation has hand-written tests of the same rules over a fake OPFS and a fake `fetch` server (stage 3.1 *Result*). | **Resolved 2026-12-06, as recommended:** criterion *L* is restated as "the real implementation runs the shared contract suites in Chromium (the `platform` Playwright project) and the Node unit tests of the browser code cover the same rules by hand"; the fakes' part (every suite passes against its fake in Node and rejects every broken fake) is unchanged. The recommendation as it stood: **Restate it** as: "The contract suites pass against every fake in Node and against the browser implementation in Chromium (the real implementation, on the page and, for `MediaAccess` and `AppPaths`, in a dedicated worker); in Node the browser implementation passes hand-written unit tests of the same rules over fakes of the browser APIs; each suite rejects every broken fake of *H*." The Chromium run is the stronger check (real OPFS, real HTTP range answers, a real worker), and the Node tests already cover each rule, with MA2's byte counts. Alternatives: run the suites in Node from files under `packages/platform/tests/`, which import the package by name (that folder needs a Vitest pattern, a tsconfig, and a fake OPFS of its own), or from a playground unit test; or a lint exception for `src/browser/*.test.ts`, a new pattern in the rule. | 3.1's Complete |
| Q3.13 | Approve `PlatformUsageErrorCode`, an exported type of `platform`'s root that *B* does not have? *B* is frozen for the stage, so any addition is a question. It is `'invalid-range' \| 'invalid-name' \| 'closed' \| 'busy'`, the union *B* writes inline as `PlatformUsageError['code']`. | **Resolved 2026-12-06, as recommended:** approved as an additive exported alias; *B*'s public shape gains it, and architecture §13.1 names it. The recommendation as it stood: **Approve it as an additive alias.** It changes no caller's type (`index.test.ts` pins that it equals `PlatformUsageError['code']`), and it is used across entry points: by the class's field and constructor, by `@moviemaker/platform/testing`'s `throwsUsageError`, by the browser tests, and by the playground's `expectUsageError`, so a consumer's test helper can name the code. Removing it means writing `PlatformUsageError['code']` in those places. Architecture §13.1 lists it beside `PlatformUsageError` once approved. | 3.1's Complete |
| Q3.14 | Where do stage 3.1's known gaps G1 to G12 close? *(2026-12-04: G10 to G12 added after the remediation.)* | **Resolved 2026-12-06, as recommended:** each gap closes as stage 3.1 *Result*, *Known gaps*, proposes, and is written into its closing stage (listed there). The recommendation as it stood: As proposed in stage 3.1 *Result*, *Known gaps*: G10 (`moveStarted`) no gap, nothing to close; G11 (the abort case does not check the staged file; only `opfs.test.ts` pins the move race) a known limit, with a check in stage 3.5's plan beside G1's sweep; G12 (the keep-awake cases that need a lock run only headed) a known limit, a change to the browser `KeepAwake` reporting a headed run, and Phase 5 stage 5.3 checking it on its platforms; G1 (staged files left by a crash) in stage 3.5's sweep, run at Phase 5 stage 5.1's start-up; G2 (two exports with one name) a known limit, one export at a time in Phase 5 stage 5.3; G3 (a project file reaching any same-origin path) a known limit until the playground is published; G4 (helpers written three times) in stage 3.5's plan; G5 (`fake-opfs.ts` shared) accepted as an exception in the test instructions; G6 (`platform-check-shared.ts` size) in stage 3.3; G7 (`range-fixture.bin` in the build) kept until the playground is published; G8 (a spec importing `src/` by path) and G9 (playground source importing the fakes) known limits kept by review. | Nothing; the plans of stages 3.3 and 3.5 and Phase 5 stages 5.1 and 5.3 |
| Q3.15 | May an `abort` lose to a `close` that has already begun replacing the name? Since `5073a1d` the browser writer does this (stage 3.1 *Result*, round 2): an `abort` that arrives before `moveFile` starts wins (the staged file is discarded, `close` resolves `aborted`, the earlier file is untouched); once the move has started, the close wins (`close` resolves ok with the whole new file under the name) and `abort` resolves after it. The wording still says otherwise, and it belongs to the approved, frozen signatures (Q3.2): WR5 ("`abort` removes everything written, may be called at any time before `close` resolves"), AP3 ("`abort`, a failure, or a crash leaves the earlier file or nothing"), the `abort` doc comment in `packages/platform/src/writer.ts` ("Removes everything written; idempotent."), and architecture §13.1 (the `ExportSink` row's "`abort` deletes it" and *Writers*' "`abort` removes everything written"). | **Resolved 2026-12-06, as recommended:** the wording is amended, not the code, to "`abort` removes everything written and leaves any earlier file untouched, except that it may lose the race against a `close` that has already begun replacing the name: then `close` resolves ok with the whole new file and `abort` resolves after it": in WR5, AP3, architecture §13.1, and the test instructions by the Planner on 2026-12-06, and in the `abort` doc comment of `writer.ts` by the Coder (a comment-only change). The recommendation as it stood: **Yes: amend the wording, not the code.** WR5 and AP3, the `abort` doc comment in `writer.ts` (a comment only, the signature unchanged), and architecture §13.1 say: "`abort` may lose the race against a `close` that has already begun replacing the name: then `close` resolves ok with the whole new file and `abort` resolves after it; otherwise `abort` removes everything written and the earlier file is untouched." No data is lost either way: the name holds the earlier file or the whole new one, never a partial file or none. The alternative, an `abort` that always wins, must restore the earlier file after the move has replaced it, which needs a backup copy before every move (more I/O on every close, and a crash between the steps leaves two files to reconcile) and is more complex. Owners: the Planner for *C* and §13.1, the Coder for the comment, whose change runs the gate's lint and format steps. | 3.1's Complete |
| Q3.16 | May Mediabunny's two dependencies be installed with it? The install rule (Q3.1; *Approvals* in §7) stops if Mediabunny brings a dependency, and its npm metadata (1.66.5, the latest on 2026-12-06, as 1.66.4 in prototype 7.1's lockfile) declares `@types/dom-webcodecs` (0.1.13) and `@types/dom-mediacapture-transform` (^0.1.11). | **Resolved 2026-12-06, as recommended:** yes, `@types/dom-webcodecs` and `@types/dom-mediacapture-transform` are installed with Mediabunny; C3 stops if either is not MIT or has an install script. The recommendation as it stood: **Yes.** Both are TypeScript declarations (WebCodecs, insertable media streams) with no runtime code. C3 confirms from the installed metadata that both are MIT with no install script and no dependency of their own, and stops otherwise. pnpm installs a package's dependencies with it, so refusing them means not using Mediabunny, against Q3.1 and architecture §2. TypeScript 6.0's DOM library already declares WebCodecs; `skipLibCheck` in the base tsconfig keeps a duplicate declaration between two `.d.ts` files from failing, which C3's typecheck shows. | Stage 3.2 sessions C3 to C6 (not C1, C2) |
| Q3.17 | How do the fixture generator and the Chrome media specs reach Mediabunny and the fixture bytes? Q3.4's detail encodes the video fixtures with WebCodecs and muxes them with Mediabunny in a browser and has `media`'s tests read them as TypeScript modules; the handoff installs Mediabunny "in `media` only", and the playground cannot import `media`'s internal files. | **Resolved 2026-12-06, as recommended:** the playground may declare `mediabunny`, and `tests/media/` gets a lint group allowing `@playwright/test`, `node:fs`, and `node:path`; no new entry point. The recommendation as it stood: **Three small extensions, no new entry point or dependency:** (1) the playground also declares `mediabunny`, at `media`'s range, in its `source` allowlist, imported only under `apps/playground/src/media-fixtures/` (the generator and stage 3.2's G8 check; a review convention, as Zod in `core`); (2) the spec folder `tests/media/` gets a lint group allowing `@playwright/test`, `node:fs`, and `node:path`; (3) the media specs read, and the generator writes, the fixture modules in `packages/media/src/fixtures/` through `node:fs` by path (not an import, which lint would refuse), so the bytes are committed once. Alternatives: a test-only entry point `@moviemaker/media/testing` exporting the fixtures (an entry point, an isolation row, and allowlist rows, as Q3.10); or committing each fixture twice, as a module in `media` and a binary in the playground's `public/` (twice the budget, and nothing checks that the copies agree). | Stage 3.2 sessions C3 (its playground part), C4, C6 |
| Q3.18 | Which command runs the Chrome media specs, from which stage? Q3.8 placed the `chrome` channel project in stage 3.3; stage 3.2 needs Chrome for its generator and for G8. | **Resolved 2026-12-06, as recommended:** a Playwright project `media` on Chrome is part of stage 3.2 and runs with `pnpm test:golden`; DoD step 4 grows to cover it (step P), and every machine that runs the gate needs Google Chrome. The recommendation as it stood: **Bring the project `media` into stage 3.2 and run it with `pnpm test:golden`**, which then names its three projects (`chromium`, `platform`, `media`) so the generator's project `media-generate` runs only through `pnpm fixtures:media`. DoD step 4 then also applies when `media` or its fixtures change, and every machine that runs the gate needs Google Chrome (`pnpm --filter @moviemaker/playground exec playwright install chrome`; CI the same with `--with-deps`, approved with Q3.8). One gate command, as Q3.11 chose. Alternative: a separate `pnpm test:media` with its own DoD line, so a machine without Chrome still runs the golden frames. | Stage 3.2 session C6 |
| Q3.19 | Where do stage 3.2's known gaps G13 to G23 close, and is G14 (a measured 29.97 gives no frame rate) intended? *(2026-12-07. Still open when stage 3.2 closed the same day, without it.)* | **Resolved 2026-12-07, as recommended:** every placement accepted and G14 intended; each gap is written into its closing stage (stage 3.2 *Result*, *Known gaps*, annotation): G13, G16, and G19 in stage 3.3's criteria, G15 in stage 3.5's, G18 in Phase 4 stage 4.1's, G17 and G23 in §7. The recommendation as it stood: **Accept the placements stage 3.2 *Result*, *Known gaps*, proposes:** G13 (one read of a whole declared `moov`) and G19 (`dispose` twice, unpinned) in stage 3.3's plan, which extends the Mediabunny seam; G15 (the `crypto.subtle` check after the probe's reads) in stage 3.5's plan, which runs probe and fingerprint as jobs; G18 (AAC durations within 100 ms) in Phase 4 stage 4.1; G23 (CI's Linux Chrome) recorded with Phase 2's G31 after the next push; G14 intended (an absent frame rate means variable or unknown, architecture §5.2, and a real 30000/1001 track measures within the tolerance); G16 and G17 cosmetic, done by the next change to those files; G20 accepted; G21 and G22 known limits kept by review and by the regeneration rule. Alternative for G14: widen FR2's tolerance so that 29.97, 23.976, and 59.94 map to the 1001 rates, at the cost of mapping a genuine 29.97 fps file to 30000/1001. | Nothing; the plans of stages 3.3 and 3.5 and Phase 4 stage 4.1 |
| Q3.20 | May a photo be read whole for decoding? Architecture §9's *I/O* row says media is "read with range requests through a platform-provided URL or a reader (section 13), never loaded whole into memory", and stage 3.1's criterion "`MediaAccess` reads byte ranges; no asset is loaded whole into memory (architecture §9)"; its *Image decode* row decodes with "`createImageBitmap` downscaled to the largest size needed", which takes the whole encoded file. *(2026-12-07, stage 3.3 *Plan*, PD.)* | **Resolved 2026-12-07, as recommended:** a photo may be read whole for decoding, up to 64 MiB and 100 million pixels, else `photo-too-large`; architecture §9's *I/O*, *Image decode*, and *Probe* rows say video and audio are never loaded whole and a photo is read whole for decoding within the cap; stage 3.1's criterion and MA2 are annotated, not rewritten. The recommendation as it stood: **Yes, bounded:** a photo is read whole (reads of at most 8 MiB into one buffer) only when it is at most `photoMaxBytes` (64 MiB, provisional) and its coded size at most `photoMaxPixels` (100 million), else `photo-too-large`; the buffer is dropped after `createImageBitmap`. Architecture §9's *I/O* row then says "never loaded whole, except a photo for decoding, within a cap" (step P). Any image decoder holds the encoded picture, which is smaller than the decoded one the engine uploads anyway. Alternatives: WebCodecs' `ImageDecoder` over a `ReadableStream` (it buffers the stream itself, and whether it applies EXIF orientation is unverified); or no cap, which lets one huge file exhaust the worker. | Stage 3.3 sessions C4 to C8 (not C1 to C3) |
| Q3.21 | What does stage 3.3's criterion "the playground plays a fixture plan of photos and videos from real files" mean, before the preview clock (Phase 4 stage 4.4) and the playback controller (Phase 5 stage 5.2)? *(2026-12-07, stage 3.3 *Plan*, PL.)* | **Resolved 2026-12-07, as recommended:** a **Play** button that steps 33 333 µs per frame, posting each render after the previous one answered, with no clock and no frame dropping (PL1). The recommendation as it stood: **PL1:** the playground shows a plan of the committed fixture media stored in OPFS, drawn by the engine worker with frames from `media`: captures at fixed times show the expected pictures, the scrubber renders any time, and a **Play** button steps 33 333 µs at a time, each render posted after the previous one answered, with no clock and no dropping, so nothing that stage 4.4 or 5.2 must undo. Alternative: a timer-driven loop at the frame rate, which would invent a clock and a dropping policy before stage 4.4. | Stage 3.3's Complete (C7 follows the recommendation) |
| Q3.22 | Which decoder and cache numbers does stage 3.3 fix? Q3.3 said two decoders and a few frames each side of the playhead, "measured in the playground before the numbers are fixed". *(2026-12-07, stage 3.3 *Plan*, BM.)* | **Resolved 2026-12-07, as recommended:** the numbers are fixed from the benchmark run headed on Windows (BM1), after the Planner records its results (BM4); the user then chooses the values from that table, which stage 3.3's Complete still needs. The recommendation as it stood: **Fix them from the benchmark (BM), run headed on Windows:** the provisional values (two decoders; two frames behind and two ahead; 64 MiB of cached frames; a 10 s request timeout; photos up to 64 MiB and 100 million pixels; a 64 MiB cap on one container read, G13) stay until the Planner records the measured table and the user accepts values from it, a change of constants only. *(2026-12-07: the table is recorded in stage 3.3 *Result*, *Benchmark result (BM4)*; the choice is Q3.23.)* | Stage 3.3's Complete |
| Q3.23 | Which decoder and cache values does stage 3.3 fix from the benchmark (Q3.22), and may the frame source clamp the window so that no decoder holds too many frames? On the Intel GPU, windows up to (2, 2) were healthy with 1 and 2 decoders, (3, 3) starved the scrub, and (4, 4) starved nearly everything, with `decode-timeout`s, whatever the decoder count (stage 3.3 *Result*). *(2026-12-07.)* | **Resolved 2026-12-08, as recommended:** the values are final as they are (2 decoders, window (2, 2), 64 MiB, a 10 s request timeout, photos up to 64 MiB and 100 million pixels, one container read up to 64 MiB; stage 3.3 *Result*, *Values fixed*), and the frame source clamps the window to 5 cached frames per decoder, the larger side cut first, in session C9 (under way). The recommendation as it stood: **Keep the provisional values and add a clamp:** 2 decoders (two assets need them: about 125 ms a request with 1, under 0.5 ms with 2), 2 frames behind and 2 ahead (the largest healthy window; scrub hits 30 %), a 64 MiB cache (it does not bind at 1080p), and the unmeasured ones as they are (10 s request timeout; photos up to 64 MiB and 100 million pixels; one container read up to 64 MiB); the "provisional" comment goes (PC6). Because the margin is one step ((3, 3) fails), a follow-up session **C9** makes the frame source clamp the effective window to `framesBehind + framesAhead + 1 ≤ 5` cached frames per decoder, whatever `tuning` asks, reducing the larger side first, with unit tests at the boundary; the cap stays inside `media` (the root unchanged) and the benchmark's windows end at it. Alternatives: fix the values without a clamp (a later tuning change could starve the decoder again); a smaller window such as (1, 1) for more margin (scrub hits 24 % instead of 30 %); or a clamp on held frames counted at run time instead of on the window (more code, and the count that starves is not known, G25). | Nothing now; C9 implements the clamp, and stage 3.3's Complete waits for it |
| Q3.24 | Is the benchmark repeated on the NVIDIA desktop and with the phone video before the numbers are fixed? It ran on the Intel GPU only, with a synthetic 1080p H.264 video (G24). *(2026-12-07.)* | **Resolved 2026-12-08, as recommended:** the numbers are fixed now for Windows on Intel (Q3.23); the runs on the NVIDIA desktop and with the phone video are an exit criterion of [Phase 9](phase-9-android-app.md) stage 9.5, written there on 2026-12-08. The recommendation as it stood: **No: fix the numbers now for Windows on Intel (Q3.23)**, and run `pnpm benchmark:media` on the NVIDIA desktop and with `MOVIEMAKER_PHONE_VIDEO` set as an item of [Phase 9](phase-9-android-app.md) stage 9.5 (device testing), where a different edge changes the constants or the clamp as a new question. Stage 3.4's capability profile, which sets the pool size per device, may also cite the result. Alternative: repeat it now on the NVIDIA desktop (about 25 minutes headed, the user's machine) and with the phone video before Q3.23 is answered, which delays stage 3.3's Complete. | Nothing; Phase 9 stage 9.5 |
| Q3.25 | Is the frame cache's byte budget a soft cap with a floor? Since `349ec81` (RM, after the review's finding VD4) `cacheBytes`, 64 MiB over all slots, never evicts a slot's current frame or the first frame ahead; the floor measured is three frames a slot, so two slots hold about 71 MiB at 4K and 285 MiB at 8K (estimated at 1.5 bytes a pixel) against 64 MiB. Q3.23 accepted 64 MiB as a budget that "does not bind at 1080p", where nothing changes. *(2026-12-08, stage 3.3 *Result*, PC4's note, G36.)* | **Resolved 2026-12-08, as recommended:** the byte budget is a soft cap with a floor of three frames a decoder slot (about 71 MiB in all at 4K and 285 MiB at 8K, estimated) instead of a hard 64 MiB; memory is measured on devices in [Phase 9](phase-9-android-app.md) stage 9.5 (written into its criteria on 2026-12-08), where a different budget is a new question; the Coder corrects the `slotCacheBytes` comment (G36, comment only). The recommendation as it stood: **Accept the soft cap with its floor**, as documented in PC4's note and architecture §9: a hard 64 MiB made sequential 4K playback re-seek every second frame and 8K every frame, which no window can fix. Refusing or downscaling very large frames is a product decision the skeleton does not need; memory is measured on devices in [Phase 9](phase-9-android-app.md) stage 9.5 beside G24, and a different budget there is a new question. The Coder then corrects the `slotCacheBytes` comment in `frame-tuning.ts` (comment only). Alternatives: a hard cap that refuses a frame above a slot's share (a new outcome, so a change to *B*); or a larger budget, which moves the edge without removing it. | Stage 3.3's Complete |
| Q3.26 | Is the 100-million-pixel photo cap (Q3.20) recorded as a product limit? Phones with 108 and 200 megapixel cameras, in their full-resolution modes, make photos above it, which come back `photo-too-large` and are drawn as the background (G27). *(2026-12-08.)* | **Resolved 2026-12-08, as recommended:** recorded as a known limit (stage 3.3 *Result*, G27 and *For the specification's owner*); the user decides later whether to raise the cap, downscale while decoding, or tell the user at import, carried as [Phase 8](phase-8-feature-widening.md) Q8.4; the specification is unchanged; photo memory is measured in Phase 9 stage 9.5. The recommendation as it stood: **Record it now as a known limit**, for the user to decide later (with [Phase 8](phase-8-feature-widening.md)'s feature widening) whether to raise the cap, downscale while decoding, or tell the user at import; the specification is unchanged until then. Photo memory on devices is measured in Phase 9 stage 9.5 (G27). | Nothing |
| Q3.27 | Where does the capability profile live, and who gathers each part? Architecture §9 says only that "`isConfigSupported()` checks and WebGL limits at startup produce a capability profile"; §4 lets no package below `app-state` import both `engine` (which owns the WebGL limits) and `media` (which owns the decoders), and a type that several packages share is an architecture decision (AGENTS.md *What to ask before doing*). *(2026-12-08, stage 3.4 *Plan*, CP.)* | **Resolved 2026-12-08, as recommended:** each package gathers its own part of the profile and the app (the playground in Phase 3, `app-state` from Phase 5 stage 5.1) composes them; no shared type below the app; no ADR (architecture §9's *Capabilities* row records it in stage 3.4's step P). Stage 3.4's sessions unblocked. The recommendation as it stood: **Each owner gathers its part; the app composes; no shared type below the app.** `media`'s root gains `MediaCapabilities`, `CAPABILITY_CHECKS` (MC1's provisional list), `probeMediaCapabilities`, and `checkVideoDecode` (stage 3.4 *Plan*, *C*); `engine` is unchanged, its `ready` message being its part; `@moviemaker/platform/browser` gains `browserSupport()` for its own needs (not an adapter interface or a change to `platform`'s frozen root); the composite `CapabilityProfile` is the playground's in this stage and moves to `app-state` in [Phase 5](phase-5-playback-and-export.md) stage 5.1. The media part is gathered in the engine worker, kept in memory, never persisted, and sets `maxDecoders` (2 everywhere until Phase 9 stage 9.5 measures devices). No ADR: architecture §9's *Capabilities* row records it after the stage lands. Alternatives: a `CapabilityProfile` in `core` (pure data every package can see, but not project data and not `core`'s concern, and it would bring WebCodecs and WebGL notions into the model package); in `platform`'s root (a change to the frozen signatures, Q3.2, for something that is not an adapter); or in `app-state` now (a package whose design is Phase 5's). | Stage 3.4, every session |
| Q3.28 | Approve stage 3.5's media half as planned: the job scheduler and its worker protocol in `media` (`startMediaJobWorker` in an app-owned job worker, `createMediaJobClient` on the page), the disk cache in `AppPaths.store('cache')` keyed by fingerprint (`thumb1/<fingerprint>/s<side>[-t<bucket>].jpg`), and the provisional numbers? *(2026-12-08, stage 3.5 *Plan*, *B*, F to I.)* | **Resolved 2026-12-08, as recommended:** stage 3.5's media half is approved as planned (the job scheduler, the cache, the probe and thumbnail jobs, the worker protocol, and the provisional numbers, measured in Phase 9 stage 9.5); not a new architectural pattern, since architecture §12 describes it. Sessions C4 to C8 unblocked. The recommendation as it stood: **Approve as planned.** It is not a new architectural pattern: architecture §12 already puts "a job scheduler in `media`" that "runs work in workers with priorities, cancellation, and progress" with a size-limited least-recently-used cache, and the worker start-up copies the engine's (§8.2: the app owns the worker file and calls the package's start function). What it fixes: one job worker; 3 priorities, no pre-emption; identical jobs joined; jobs not resumable (a crash loses them; entries whole or absent by AP3; the staged files swept); a thumbnail per (fingerprint, side, tenth of a second), JPEG 0.8, sides 96, 192, 384; a 512 MiB budget evicted to 90 % by last use, the index a lossy hint; probe results not cached on disk (they live on the asset, §9); the job worker's own decoder (three in all with the preview's two, measured on devices in Phase 9 stage 9.5). The numbers are provisional, measured in Phase 9 stage 9.5. Alternatives: the scheduler on the page (no worker; simpler, but probing, hashing, and thumbnail encoding would share the UI thread, against §12); a cache index as the source of truth (faster lookups, but a lost index would lose entries); one filmstrip file per video instead of one file per thumbnail (fewer files, but every new time rewrites the file; left to Phase 6 when the filmstrip's layout is known). | Stage 3.5 sessions C4 to C8 (not C1 to C3) |
| Q3.29 | How is stage 3.4's criterion "passed to the engine and media pools" met? The engine computes its own texture limit (the smaller of the GPU's texture and viewport sizes) and puts it in every frame request (architecture §8.2); the profile can only read it from the engine's `ready` message. Architecture §9's *Capabilities* row says the profile "drives … texture sizes". *(2026-12-08, stage 3.4 *Plan*, RP2.)* | **Resolved 2026-12-08, as recommended:** the decoder count goes to the media frame source (PG1) and the engine keeps its own texture limit, read by the profile from `ready` (RP1, RP2); no `init` field is added; architecture §9's row is worded so in stage 3.4's step P. The recommendation as it stood: **Read it as: the decoder count is passed to the media frame source (PG1), and the renderer part is the engine's own limit, read from `ready` (RP1); nothing is passed back to the engine.** Architecture §9's row is then worded so (step P). A lower, profile-chosen limit (for example to save memory on a phone) would need a new field in the engine's `init` message, a protocol change for the phase that needs it (Phase 9 stage 9.5). Alternative: add that `init` field now, unused by any device rule. | Stage 3.4's Complete (not its start) |
| Q3.30 | Ratify the thumbnail cache's flat names? CA1 planned `thumb1/<fingerprint>/s<side>[-t<bucket>].jpg` and CA5 `index/lru1.json`, which Q3.28 approved; the browser `AppPaths` store accepts a name of one segment only (`checkStoreName`), so C5 built `thumb1-<fingerprint>-s<side>[-t<bucket>].jpg` and `index-lru1.json`, with the key's content as planned (fingerprint, side, tenth of a second; no project, asset id, or location). Nothing records the change but this document. *(2026-12-08, stage 3.5 *Result*.)* | **Resolved 2026-12-09, as recommended:** the flat names `thumb1-<fingerprint>-s<side>[-t<bucket>].jpg` and `index-lru1.json` are ratified; CA1 and CA5 are rewritten, their planned text kept as annotations. The recommendation as it stood: **Ratify the flat names** as the replacement of CA1's and CA5's, and let the Planner amend the two rules (their history kept as annotations). They hold the same key, every name passes the store's rule, and nested names would need a change to the approved `AppPaths` signatures (Q3.2) or a store per fingerprint. Alternative: nested names through a change to `AppPaths` (a new question about frozen signatures) and a cache rewrite. | Stage 3.5's Complete |
| Q3.31 | Ratify the additions beyond stage 3.5 *B*? *M* asks that the entry points add exactly *B*. Added: the `dispose` message and the host's answers around it (WP2: after it a `submit` is `cancelled`; a live id is `invalid-message`); `MEDIA_JOB_DEFAULTS.maxLiveJobs` (10 000) with the `JobFailureCode` `busy`; `worker-failed` and `invalid-message`, set by the client alone when the worker dies or answers a job with a malformed message; `JobPort`'s `error` and `messageerror` listeners; and in `@moviemaker/platform/browser`, `StagedSweep.failed`, `StagedSweepOptions` (a `signal`), and `BrowserStorageOptions.locks` with the types `LockManagerLike` and `LockManagerProvider`. *(2026-12-08, stage 3.5 *Result*, *Not as planned*.)* | **Resolved 2026-12-09, as recommended:** every addition is ratified (the `dispose` message, `maxLiveJobs` 10 000 with `busy`, `worker-failed` and `invalid-message`, `JobPort`'s two listeners, `StagedSweep.failed`, the sweep's `signal`, and the `locks` option with its two types); *B* and WP2 include them. The recommendation as it stood: **Ratify them all**, and let the Planner amend *B* and WP2 (as annotated). Each answers a review finding or a case the plan left open: without `dispose` the queued jobs start as slots free; without the limit a page can queue without bound; without `worker-failed` a dead worker leaves every handle pending for ever; `failed` keeps a sweep's per-file errors apart from live writers; `signal` lets start-up stop it; the lock seam is how the Node tests inject a fake. All additive; no caller's type narrows. Alternative: remove some, each removal a code change with its tests. | Stage 3.5's Complete |
| Q3.32 | If the load-related flake comes back (a first navigation aborted, or a page timing out under load; G65), may the Coder set `workers: 4` and a `media` project timeout of 60 s in `apps/playground/playwright.config.ts`? A configuration change that LN1 keeps unchanged. *(2026-12-08.)* | **Resolved 2026-12-09, as recommended:** not now; no `workers` or timeout change. If the flake returns, the Coder reports the run and asks again. The recommendation as it stood: **Not now.** Since `7f5c3c8` the retry handles the first navigation, and the gate passed five runs in a row (the Coder) and three (the Reviewer's clone); a fixed worker count would slow every machine. If a failure recurs, the Coder reports it with its run and asks again. | Nothing |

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
| 2026-12-06 | The user accepted Q3.12 to Q3.15 as recommended: criterion *L*'s second bullet restated (the real implementation runs the suites in Chromium, the Node tests cover the same rules by hand); `PlatformUsageErrorCode` approved as an additive exported alias; the known gaps placed as proposed, each written into its closing stage (3.3, 3.5, Phase 5 stages 5.1 and 5.3, Phase 6 stage 6.1, Phase 9 stage 9.1) or recorded as a known limit; the abort wording amended in AP3, WR5, architecture §13.1, and the test instructions (the `writer.ts` comment is the Coder's comment-only commit `7560be6`; two test titles that keep the old wording go to stage 3.2's C1). Every exit criterion re-checked on disk at `a511a6c`. **Stage 3.1 Complete.** |
| 2026-12-06 | **Stage 3.2 In progress** with its file-level plan (*Plan*: public interface, the Mediabunny seam, frame rate, the photo header reader, the fingerprint, rotation and G8, the fixture generator, tests, lint, sessions C1 to C6, U, R, and P). Checked against Mediabunny's guide (*Reading media files*) and API (`FrameRateMetrics`, `InputFormat`) and its npm metadata, which shows two `@types` dependencies. Q3.16 (those dependencies), Q3.17 (Mediabunny and the fixture bytes in the playground), and Q3.18 (the Chrome project in `pnpm test:golden`) opened; sessions C1 and C2 need none of them. The Chrome-channel project moves from stage 3.3 to 3.2 if Q3.18 is accepted. |
| 2026-12-06 | Stage 3.2 session C1 committed (`7caea6e`: the result model, the `fp1` fingerprint, and stage 3.1's two test titles, in one commit rather than the plan's two, with `src/result.test.ts` beyond its file list); C2 under way. The user accepted Q3.16 to Q3.18 as recommended: Mediabunny's two type-only dependencies may be installed (C3 stops if either is not MIT or has an install script); the playground may declare `mediabunny` and `tests/media/` gets a lint group allowing `@playwright/test`, `node:fs`, and `node:path`, with no new entry point; the Chrome project `media` belongs to stage 3.2 and runs with `pnpm test:golden`, so every gate machine needs Chrome (DoD step 4 grows in step P). C3 to C6 unblocked. Stage 3.2 stays In progress. |
| 2026-12-07 | **Stage 3.2 implemented** (`7caea6e` to `031f658`, remediation `6b6e628`): `media`'s `probeAsset` with the result model, the `fp1` fingerprint, the in-house JPEG and PNG header reader, and the Mediabunny seam; Mediabunny 1.66.5 (MPL-2.0) and its two MIT `@types` packages installed; fifteen fixture media made in house in Chrome and committed as modules; the Playwright project `media` on Google Chrome, run by `pnpm test:golden`. Phase 2 G8 confirmed in Chrome: Mediabunny's rotation is clockwise, as `core`'s and as Chrome draws it. The review's hard finding (a bare `playwright test` ran the generator) and three others fixed in `6b6e628`. The Coder's gate at `6b6e628` and the Reviewer's fresh-clone re-checks of `031f658` and `6b6e628` passed (7 115 unit tests; 132 browser tests, 90 golden-frame, 18 platform, 24 media, 1 skipped); 16 mutations killed. Every exit criterion but RT4 checked on disk. **Stage 3.2 Implemented, awaiting the phone check (U)**; known gaps G13 to G23 and Q3.19 (their placement, blocks nothing) recorded. Architecture §4, §9, and §14.2, the glossary (*Probe*, *Fingerprint*, *Diagnostic*), the test instructions (*Media tests*), the architecture-docs instructions' status note, AGENTS.md, and the roadmap describe what landed. |
| 2026-12-07 | The user ran the phone check U (RT4): a portrait H.264 video from a Samsung Galaxy S21 FE 5G (SM-G990B/DS), Android 16, in Google Chrome 158; 1 passed, 0 skipped (4.8 s); probed 1920 × 1080, rotation 90, `avc1.640028` with AAC-LC 48 kHz stereo; clockwise difference 0 (threshold 8). Phase 2 G8 confirmed on a real recording. Only documents changed since `6b6e628`, so the on-disk checks hold at `df17153`. **Stage 3.2 Complete.** Q3.19 still open, blocking nothing. Stage 3.3 is next; stage 3.5 may be planned beside it. The roadmap and AGENTS.md updated; the architecture and the test instructions say nothing of the check pending and are unchanged. |
| 2026-12-07 | The user answered Q3.19 as recommended: every placement of stage 3.2's gaps accepted and G14 intended. Written into their closing stages and checked there: G13, G16, and G19 in stage 3.3's criteria; G15 in stage 3.5's; G18 in Phase 4 stage 4.1's; G17 and G23 in §7. **Commits pushed on 2026-12-07** (HEAD `d433620`, by the Orchestrator): the first CI run of that HEAD is the first of the `media` project on CI's Linux Chrome (G23) and of the golden frames on its Linux SwiftShader (Phase 2 G31). Its result is not known to this document: the user opens the repository's *Actions* page for the run of `d433620` and reports its outcome and any failure; a failure stops for the user, and no tolerance is widened. |
| 2026-12-07 | **Stage 3.3 In progress** with its file-level plan (*Plan*: the frame source's public interface, resolving, photo and video decoding, the pool and cache, settling, the worker, what "plays" means, a benchmark, tests, sessions C1 to C8, U, R, and P). Checked against Mediabunny's guide (*Media sinks*, *Packets and samples*) and MDN's `createImageBitmap`. Q3.20 (a photo read whole, bounded; architecture §9's *I/O* row and stage 3.1's criterion quoted), Q3.21 (what "plays" means before the preview clock), and Q3.22 (the numbers fixed from the benchmark) opened; C1 to C3 need none, C4 to C8 wait for Q3.20, and Q3.21 and Q3.22 block only the Complete. No dependency, entry point, platform interface, schema, or lint change. |
| 2026-12-07 | The user accepted Q3.20 to Q3.22 as recommended: a photo may be read whole for decoding, up to 64 MiB and 100 million pixels, else `photo-too-large` (Q3.20); "plays" is PL1's **Play** button, stepping 33 333 µs per frame and posting each render after the previous one answered, with no clock and no frame dropping (Q3.21); the decoder and cache numbers are fixed from the benchmark run headed on Windows, after the Planner records its results (Q3.22). Architecture §9's *I/O*, *Image decode*, and *Probe* rows amended (video and audio never loaded whole; a photo read whole for decoding within the cap); stage 3.1's criterion and MA2 annotated, their history kept. Stage 3.3's C4 to C8 unblocked (C2 under way); its Complete also needs the benchmark's table and the user's choice of values (BM4). |
| 2026-12-07 | **Stage 3.3's sessions C1 to C8 committed** (`e5b542c`, `e27736a`, `b9bdda1`, `96efbc5`, `0ad9f19`, `0cce70f`, `6c27a86`, and `acee967`, `4d6c0c4`, `a18140b`): G6's split, the Mediabunny seam with G13's 64 MiB read cap and G19, `openVideoFrames`, frame selection, cache, and pool with the provisional constants in `frame-tuning.ts`, `decodePhoto`, `createMediaFrameSource` in `media`'s root, the Chrome decode specs, the router, FS1's type-level proof, the media plan, the **Play** button, and the playback spec; the `media` project has 63 tests and 2 skipped phone cases (the Coder's count). The benchmark runs in its own configuration with `pnpm benchmark:media`, not in the gate; C8 changed files LN1 kept unchanged to do so (*Result*). **Benchmark result (BM4) recorded:** on Chrome 158 and an Intel GPU, healthy up to window (2, 2) with 1 and 2 decoders; (3, 3) starves the scrub and (4, 4) nearly everything (`decode-timeout`), whatever the decoder count; Play 116 fps. Known gaps G24 to G26, Q3.23 (keep 2 decoders, (2, 2), 64 MiB, and clamp the window to 5 frames per decoder in a session C9) and Q3.24 (NVIDIA and the phone video in Phase 9 stage 9.5) opened. **C8's gate pending.** Stage 3.3 stays In progress. |
| 2026-12-08 | The user accepted every recommendation: **Q3.23** resolved (the values final as they are: 2 decoders, window (2, 2), 64 MiB; the request timeout, photo caps, and container read cap as they are, per Q3.20 and Q3.22; and a clamp so that one decoder never caches more than 5 frames, `framesBehind + framesAhead + 1 ≤ 5`, the larger side cut first, whatever `tuning` asks), **Q3.24** resolved (the numbers fixed now for Windows on Intel; the NVIDIA and phone-video benchmark runs written into Phase 9 stage 9.5's criteria), and C8's changes to files LN1 kept unchanged (the root and playground `package.json`, `playwright.config.ts`, `tsconfig.node.json`, `eslint.config.js`, `tools/lint/package-boundary.test.ts`) **ratified**, since they give the benchmark its own configuration and keep it out of the gate, as stage 3.2's fixture generator (LN1's note). Known gaps G24 to G26 placed as proposed. *Result* records the values as final (*Values fixed*); PC6 and BM4 annotated; *O* gains the clamp's criterion. **C9 (the clamp) under way.** C8's gate still pending. Stage 3.3 stays In progress. |
| 2026-12-08 | **Stage 3.3 implemented.** C9 (`add73e0`, `374e6d8`): `clampWindow` and the hard cap `MAX_CACHED_FRAMES_PER_DECODER` (5), counting at least one frame ahead, with `trimPassed`. The Reviewer's fresh clone of `374e6d8` passed the gate and found VD4 (hard): with 64 MiB over 2 decoders, 4K re-seeked every second frame. RM (`349ec81`) makes the byte budget a soft cap with a floor (the current frame and the first ahead never evicted; the floor measured at three frames a slot), stops a prefetch that would not fit, and closes the reader when `openVideoFrames` throws. The Coder's gate at `349ec81` (7 409 unit tests; 173 browser tests, 90 + 18 + 65, 2 skipped phone cases) and the Reviewer's fresh clone of `349ec81` passed; surviving mutations M12 and M3. Step P: every exit criterion checked on disk at `349ec81` except the headed run (at `a18140b` only); PD5's PNG `eXIf` outcome recorded (`photo-orientation-mismatch`). Known gaps G27 to G36, Q3.25 (the soft cap; blocks the Complete) and Q3.26 (the 100-megapixel photo cap as a product limit; blocks nothing) recorded; PC3, PC4, VD4, T4, *O*, and *Values fixed* annotated. **Stage 3.3 Implemented, awaiting Q3.25 and a headed run at `349ec81` or later.** Architecture §4, §9, and §14.2, the glossary (*Decoder pool*, *Frame cache*, *Diagnostic*), the test instructions (*Media tests*), the architecture-docs instructions' status note, AGENTS.md, and the roadmap describe what landed. |
| 2026-12-08 | The user accepted every recommendation: **Q3.25** resolved (the byte budget a soft cap with a floor of three frames a slot, about 71 MiB in all at 4K and 285 MiB at 8K, instead of a hard 64 MiB; memory measured on devices in Phase 9 stage 9.5) and **Q3.26** resolved (the 100-megapixel photo cap a known limit; the decision carried as Phase 8 Q8.4; a note for the specification's owner in stage 3.3 *Result*); the placements of G27 to G36 accepted as proposed. Written into their stages: Phase 9 stage 9.5's criteria gain device memory (G27, G36), the photo orientation cases in the WebView (G32), and G29's revisit; Phase 8 gains Q8.4. A headed run at `349ec81` (three projects, `--workers=2`, Intel GPU) passed: 171 passed, 2 skipped, 0 failed, closing *O*'s last criterion. Only documents changed since `349ec81`, and the Coder's `c07d4ac` corrects G36's two comments in `frame-tuning.ts` (comment only). **Stage 3.3 Complete**, relying on the Coder's and the Reviewer's gates, the headed run, and the on-disk checks, with no CI result (G23 open). Stages 3.4 and 3.5 are next. Architecture §9's *Video decode* row gains the 8K figure. The roadmap and AGENTS.md updated. |
| 2026-12-08 | The user confirmed the placements of G27 to G36 as proposed (already written into their stages). **Pushed:** 20 commits, `d433620..5f07b41`, to `origin/main` by the Orchestrator; the user reports **every CI run green** (the repository's *Actions* page; no run id recorded here). These runs include the first of the `media` project on CI's Linux Chrome (the run of `d433620`, pushed 2026-12-07) and, at `5f07b41`, stage 3.3's decode and playback specs there, and the first of the golden frames on CI's Linux SwiftShader against the references made on Windows: **G23 and Phase 2 G31 are closed (2026-12-08, on the user's report)**, with no tolerance changed. AGENTS.md *Environment* and the roadmap updated; the archived Phase 2 document gains three dated notes of G31's closure at the user's request (its *Result*, *Known gaps*, and §7), otherwise unchanged. |
| 2026-12-08 | **Stages 3.4 and 3.5 planned.** Stage 3.4 (*Plan*: each owner gathers its part of the capability profile, `media` the WebCodecs answers and `maxDecoders`, `engine` its `ready` message unchanged, `@moviemaker/platform/browser` its own needs; the playground composes, logs, and uses it; sessions C1 to C4, R, P) is **Planned, waiting for Q3.27**; Q3.29 blocks only its Complete. Stage 3.5 (*Plan*: G4's helpers exported once; G1's sweep made safe for a second tab by a Web Lock per staged file; G11's check; the scheduler, the worker protocol, the cache, probe and thumbnail jobs, G15; sessions C1 to C8, R, P) is **In progress**: C1 to C3 need no question, C4 to C8 wait for Q3.28. Checked against MDN (`VideoEncoder.isConfigSupported()`, `LockManager.request()`) and the File System Standard (`removeEntry` takes no lock, so the sweep uses Web Locks). Q3.27 to Q3.29 opened. No dependency, schema change, adapter interface member, or lint change planned. |
| 2026-12-08 | The user accepted every recommendation: **Q3.27** resolved (each package gathers its own part of the capability profile, `media` the WebCodecs answers and `maxDecoders`, `engine` its `ready` message unchanged, `@moviemaker/platform/browser` its own needs; the app composes them, the playground in Phase 3; no shared type below the app; no ADR), **Q3.28** resolved (stage 3.5's media half approved as planned: the job scheduler, the cache, the jobs, the worker protocol; not a new architectural pattern, architecture §12 describing it), and **Q3.29** resolved (the decoder count goes to the frame source; the engine keeps its own texture limit, read from `ready`; nothing passed back to it). **Stage 3.4 In progress**, its C1 under way, uncommitted (HEAD `6ca3ea5`); stage 3.5's C4 to C8 unblocked, every session now free in its plan's order. Stage 3.4's exit criterion annotated (Q3.29); both plans' headings, CP4, and the sessions' *Needs* updated. Architecture §9 changes only in each stage's step P, from what lands. The roadmap and AGENTS.md updated. |
| 2026-12-08 | **Stage 3.4 Complete.** Code `aaa696f` (C1, `media`'s capability checks), `b27cdb5` (C2, `browserSupport`), `7329c0e` (C3, the playground composes, logs, and uses the profile), `12f5ea9` (only definitive answers cached; MC6 annotated), and `f6a130d` (C4, `capabilities.spec.ts`, 18 tests). The Coder's gate at `f6a130d`, headless and headed with `--workers=2`, and the Reviewer's fresh clone of it passed (89 files, 7 482 unit tests; 191 browser tests, 90 + 18 + 83, 2 skipped phone cases); 21 mutations, 18 killed, the 3 survivors in `support.ts` pinned in a follow-up commit by the Coder, under way (G48). Every exit criterion checked on disk at `f6a130d` (*Result*); PG1, PG3, MC6, *C*'s `browserSupport`, and *K* annotated as built. Known gaps G37 to G48 recorded, their placements proposed for the user; no question open. Architecture §4, §9 (*Capabilities*, *Video decode*), §13.5 (§13.3 checked, unchanged), and §14.2, the glossary (*Capability profile*), the test instructions (*Media tests*, *Platform tests*), the architecture-docs instructions' status note, AGENTS.md, and the roadmap describe what landed. Stage 3.5 is next, nothing of it committed. |
| 2026-12-08 | **Stage 3.4's test-only follow-up landed** (`4d0c77d`, the Coder): `support.test.ts` pins the three `support.ts` survivors (10 mutations killed; **G48 closed**), and `openMediaSource` in `apps/playground/src/media-source-open.ts`, called by `engine.worker.ts`, gets a unit test that fails when the probe's `maxDecoders` is not passed (**G45 closed**; criterion *K* now tested). The Coder's gate: typecheck, lint, and format:check exit 0; `pnpm test` 90 files, 7 544 tests; behaviour unchanged, so the 191 browser tests stand. The test instructions (*Platform tests*, *Media tests*) record it. Stage 3.4 stays Complete; G37 to G44, G46, and G47 await the user's confirmation. |
| 2026-12-08 | **Stage 3.5 implemented.** Code `61276d9` (C1, the shared test helpers), `44b6b63` (C2, a Web Lock per staged file and `sweepStagedFiles`), `21ddd44` (C3, the checks in Chromium: two tabs, a closed tab, an aborted close, a writer in a worker), `b397b29` (C4, the scheduler), `812afe6` (C5, the thumbnail cache, flat names), `2a5b1bb` (C6, the thumbnail and probe jobs, G15), `0ce4857` (C7, the protocol, host, client, and `media`'s root exports), `d5b0aa1` (C8, the playground's job worker and `jobs.spec.ts`, 50 tests); the review's remediation `1ed72ff`, `a589228`, `4ae4764`, `bed8ae9`, `8251875`, `fe7b5e9` (the cache's JPEG check, the client on worker death, `maxLiveJobs`, one outcome per id) and `e5f2137`, `7f5c3c8` (a retried first navigation, after a Chrome launch under load aborted it). The Coder's gate at `7f5c3c8` (98 files, 7 896 unit tests; 245 browser tests, 90 + 22 + 133, 2 skipped phone cases; five headless runs and one headed) and the Reviewer's fresh clones of `d5b0aa1` and `7f5c3c8` passed; 10 platform-half mutations, 9 killed. Every exit criterion checked on disk at `7f5c3c8` (*Result*): all hold but two plan deviations not yet ratified, so **stage 3.5 is Implemented, awaiting Q3.30 (flat cache names) and Q3.31 (additions beyond *B*)**; Q3.32 (a Playwright configuration change if the flake returns; recommended not now) blocks nothing. CA1, CA5, AB1, WP2, T4, and *B* annotated; known gaps G49 to G66 recorded with proposed placements; Phase 4 stage 4.1's handoff gains two findings (a closed `JobKind`, one eviction over the whole `cache` area). Architecture §4, §9, §12, §13.1, §13.5, and §14.2, the glossary (*Background job*, *Thumbnail cache*, *Staged file*), the test instructions (*Layout and commands*, *Platform tests*, *Media tests*), the architecture-docs instructions' status note, AGENTS.md, the roadmap, and Phases 4, 5, and 9 describe what landed. |
| 2026-12-09 | The user accepted every recommendation: **Q3.30** (the flat cache names `thumb1-<fingerprint>-s<side>[-t<bucket>].jpg` and `index-lru1.json` ratified; CA1 and CA5 rewritten, their history kept), **Q3.31** (the additions beyond *B* ratified: the `dispose` message, `maxLiveJobs` 10 000 with `busy`, `worker-failed` and `invalid-message`, `JobPort`'s listeners, `StagedSweep.failed`, the sweep's `signal`, the `locks` option; *B*, WP2, and *M* annotated), and **Q3.32** (no Playwright configuration change now); the placements of G37 to G44, G46, G47, and G49 to G66 confirmed and written into their closing stages (Phase 4 stage 4.1; Phase 5 stages 5.1 to 5.4; Phase 6 stage 6.3; Phase 9 stages 9.1 and 9.5; the rest known limits or next-change items, §7). Every exit criterion re-checked on disk at `6f88f6e` (only documents changed since `7f5c3c8`). **Stage 3.5 Complete. Phase 3 Complete (2026-12-09):** all five stages are Complete and Phase 3 has no criteria beyond theirs. **Pushed** on 2026-12-09: 26 commits, `6ca3ea5` to `6f88f6e`; CI's run of `6f88f6e` is the first of stages 3.4's and 3.5's specs on Linux Chrome (G47, G66), its result unknown here and carried to Phase 4 stage 4.1 for the user's report. **This document is archived (2026-12-09).** Architecture §12 no longer says the names and additions await ratification; the roadmap and AGENTS.md updated. |

## 7. Handoff

- **Phase 3 is Complete (2026-12-09), and this document is archived (2026-12-09).** Nothing in it
  is left to implement; Q3.30 to Q3.32 were answered on 2026-12-09 (§5). This bullet and
  *Carried* below supersede the rest of §7 where they differ; the rest is history.
- **What Phase 3 gives Phases 4 to 6.** `platform`: the six adapter interfaces (stage 3.1 *B*,
  with `PlatformUsageErrorCode`), the browser implementation (`@moviemaker/platform/browser`,
  with `browserSupport` and `sweepStagedFiles`), and the fakes and contract suites
  (`@moviemaker/platform/testing`). `media`: `probeAsset` and the `fp1` fingerprint (stage 3.2
  *B*), `createMediaFrameSource` (3.3 *B*), `probeMediaCapabilities` and `checkVideoDecode` (3.4),
  and the job scheduler, thumbnail cache, probe and thumbnail jobs, `startMediaJobWorker`, and
  `createMediaJobClient` (3.5 *B* with its ratified additions); fifteen fixture media, among
  them `audio-aac` (AAC, mono, 44.1 kHz, 1 s) and `video-h264-aac` (AAC, stereo, 48 kHz). The
  playground's engine worker, job worker, and composed capability profile. A change to an
  approved public shape is a question for the user.
- **Carried, with where each closes (confirmed by the user on 2026-12-09).** Stage 3.4: G37 a
  known limit, revisited by [Phase 4](phase-4-audio.md) stage 4.1 or
  [Phase 5](phase-5-playback-and-export.md) stage 5.4 if either asks with checks or a timeout of
  its own (noted in both); G38 by the next change to `capabilities.ts` (a timeout above
  2^31 − 1 ms clamped or rejected, with a test); G39 a known limit kept by the types and review,
  or frozen by that next change; G40 and G41 in Phase 5 stage 5.1; G42 intended; G43 a known
  limit, Phase 5 stage 5.4 and [Phase 9](phase-9-android-app.md) stage 9.1 asking again (noted in
  both); G44 a known limit; G46 in Phase 5 stage 5.2. Stage 3.5: G49, G51, G55, G56, G58, and
  G62 in Phase 5 stage 5.1, G50 in Phase 5 stages 5.1 and 5.3; G52, G59, G60, and G61 known
  limits (G59 and G61 kept by review); G53 by the next change to `staged-sweep.test.ts`; G54 in
  [Phase 6](phase-6-desktop-shell.md) stage 6.3; G57 in Phase 9 stage 9.5; G63 and G64 by the
  next change to `jobs.spec.ts`; G65 answered by Q3.32 (AGENTS.md *Environment*, the test
  instructions). **G47 and G66**, CI's first run of `capabilities.spec.ts` and `jobs.spec.ts` on
  Linux Chrome, of the head `6f88f6e` pushed on 2026-12-09: the user reports the result from
  the *Actions* page, and the Planner records it in Phase 4 §6 before stage 4.1's plan is
  accepted (Phase 4 stage 4.1's criteria); a failure stops for the user, with no assertion
  loosened. The earlier next-change items G17, G30, G34, and G35 stand as below. No planned
  stage does the next-change items; whoever next edits the named file does them.
- **Read first:** architecture §8.2 (*Frame source*, *Texture size*), §9, §12, §13.1; ADR-0005;
  stage 3.1 *Result*, stage 3.2 *Plan* and *Result*; the test instructions, *Platform tests* and
  *Media tests*;
  [Phase 2](phase-2-engine.md) §7 *What Phase 2 gives Phases 3 to 5* (archived 2026-12-03), which
  supersedes the stage 2.2 bullet at the end of this list.
- **Stages and what each needs (updated 2026-12-08, stage 3.5's step P).** Stages 3.1, 3.2, 3.3,
  and 3.4 are Complete; stage 3.5 is Implemented, awaiting Q3.30 and Q3.31. *(2026-12-09: stage
  3.5 Complete, Q3.30 and Q3.31 answered; Phase 3 Complete.)*
  - 3.1: Complete (2026-12-06). Its code is `34a16b3` to `268fd1a` with the remediation `ac23b5e`
    and `5073a1d`; the signatures of *B*, with `PlatformUsageErrorCode` (Q3.13), are the platform
    root's public shape, and a change to them is a question for the user.
  - 3.2: Complete (2026-12-07). Its code is `7caea6e` to `031f658` with the remediation
    `6b6e628`; the gate and the Reviewer's fresh clones passed, and the user's phone check U
    passed on a Samsung Galaxy S21 FE 5G recording (*Result*, *The phone check (U), run
    2026-12-07*). Its *B* (`probeAsset`, the result model, the `fp1` fingerprint) is `media`'s
    public shape. Q3.19 (where its gaps G13 to G23 close) was answered on 2026-12-07 as
    recommended; each gap is written into its closing stage.
  - 3.3: Complete (2026-12-08). Its code is `e5b542c` to `a18140b` (C1 to C8), `add73e0` and
    `374e6d8` (C9), and `349ec81` (RM); the Coder's gate, the Reviewer's fresh clones, and a
    headed run at `349ec81` passed (*Result*, *Closing*). Its *B* (`createMediaFrameSource`,
    `DEFAULT_MAX_DECODERS`, `FRAME_SOURCE_TUNING`, and their types) joins `media`'s public shape.
    The values are final for Windows on Intel (Q3.23): 2 decoders, a window of (2, 2) clamped to
    5 frames per decoder, a 64 MiB byte budget that is a soft cap with a floor (Q3.25), a 10 s
    request timeout, photos up to 64 MiB and 100 million pixels (a known limit, Q3.26), one
    container read up to 64 MiB. Its gaps G24 to G36 are placed (*Result*, *Known gaps*).
  - 3.4: Complete (2026-12-08). Its code is `aaa696f` (C1), `b27cdb5` (C2), `7329c0e` (C3),
    `12f5ea9`, and `f6a130d` (C4); the Coder's gate, headless and headed, and the Reviewer's
    fresh clone of `f6a130d` passed (*Result*). `media`'s root gains `CAPABILITY_CHECKS`,
    `probeMediaCapabilities`, `checkVideoDecode`, and their types; `@moviemaker/platform/browser`
    gains `browserSupport` and `BrowserSupport`; the playground composes the `CapabilityProfile`
    (`src/capability-profile.ts`), which moves to `app-state` in Phase 5 stage 5.1 (CP4). Its
    gaps G37 to G44, G46, and G47 have proposed placements (*Result*, *Known gaps*) for the user
    to confirm; G45 and G48 were closed by the Coder's test-only follow-up `4d0c77d` (90 files,
    7 544 unit tests; *Result*, *The follow-up*).
  - **3.5 (job scheduler, caches, and thumbnails) is Implemented (2026-12-08), awaiting Q3.30
    and Q3.31.** *(2026-12-09: Complete, Q3.30 and Q3.31 answered as recommended.)* Its code is `61276d9` to `d5b0aa1` (C1 to C8) with the remediation `1ed72ff` to
    `7f5c3c8`; the Coder's gate at `7f5c3c8`, headless and headed, and the Reviewer's fresh
    clone of it passed (*Result*). `media`'s root gains `createMediaJobClient`,
    `startMediaJobWorker`, `MEDIA_JOB_DEFAULTS`, and their types;
    `@moviemaker/platform/browser` gains `sweepStagedFiles`; `@moviemaker/platform/testing` the
    shared helpers. Every exit criterion holds on disk but the two deviations Q3.30 (flat cache
    names) and Q3.31 (additions beyond *B*) ask the user to ratify; with both answered as
    recommended the Planner amends CA1, CA5, WP2, and *B* and marks the stage Complete, with no
    further code. Its gaps G49 to G66 have proposed placements (*Result*, *Known gaps*).
  - *(Until 2026-12-08, stage 3.5's step P, the 3.5 bullet read:)* **3.5 is In progress (since
    2026-12-08), nothing of it committed yet:** Q3.28 was answered on 2026-12-08 as recommended, so both halves may run:
    the platform half (C1 G4's helpers, C2 G1's sweep with a Web Lock per staged file, C3 G11 and
    the sweep in Chromium) and the media half (C4 to C8: scheduler, cache, probe and thumbnail
    jobs with G15, the worker protocol, the playground's job worker and spec), in the order of
    its *L*: C1 and C2 side by side, then C3; C4 and C5 side by side, then C6, C7, and C8; the two
    halves share no file. Stage 3.4 being Complete, its shared files (*J*) no longer constrain
    3.5's C2 and C7, and the follow-up `4d0c77d` has landed, so nothing of 3.4 holds a 3.5
    session back. Phase 4 starts after 3.5;
    Phase 5 after Phases 3 and 4.
  - *(Until 2026-12-08, step P of stage 3.4, the 3.4 bullet read "In progress (since
    2026-12-08)", its C1 under way, and the next bullet said the two stages share
    `packages/media/src/index.ts` and `packages/platform/src/browser/index.ts`.)*
  - *(Until 2026-12-08, later, the 3.4 bullet read "planned, waiting for Q3.27", with Q3.29
    blocking only its Complete, and the 3.5 bullet had C4 to C8 waiting for Q3.28.)*
  - *(Until 2026-12-08 these read: 3.4 "is next and may start", its plan to say where the profile
    is built; 3.5 "may be planned and built beside 3.4", with G1, G4, G11, and G15 in its
    criteria.)*
  - *(Until 2026-12-08 the 3.3 bullet read "Implemented (2026-12-08), awaiting Q3.25 and a headed
    run at `349ec81` or later", with the session notes of its plan; 3.4 read "needs 3.3", and 3.5
    "may be planned and built beside 3.3".)*
- **What remains for Phase 3 Complete (2026-12-08).** *(2026-12-09: nothing; done as described
  here, with no code and no new gate.)* Phase 3 is Complete when each of its five
  stages is Complete, every one against its exit criteria in §3 (the outcome's criteria and the
  plan's added ones); it has no criteria of its own beyond them. In short: **3.1** the adapter
  interfaces approved before implementation, `MediaAccess` reading byte ranges, `ExportSink`
  streaming chunks with abort, and *L* (Complete); **3.2** the fixtures probing to their
  metadata, the fingerprint correct for small and overlapping ranges, and *N* (Complete);
  **3.3** the playground playing a fixture plan, seeking to the frame whose interval contains
  the time, every `VideoFrame` closed, G6, G13, G16, G19, and *O* (Complete); **3.4** the
  profile plain data, logged, its decoder count passed to the frame source (Q3.29), a refused
  codec reported as a diagnostic, and *K* (Complete); **3.5** a cancelled job leaving no partial
  entry, the cache area deletable without losing project data, thumbnails cached by fingerprint
  and reused across projects, G1, G4, G11, G15, and *M* (all hold on disk but *M*'s "exactly
  *B*" and the CA1 and CA5 names). 3.1, 3.2, 3.3, and 3.4 are Complete; 3.5's criteria hold on disk except
  the two deviations, so **Phase 3 Complete needs exactly: the user's answers to Q3.30 and Q3.31,
  then the Planner amending CA1, CA5, WP2, and *B* and marking stage 3.5 Complete** (no code,
  no new gate, unless an answer asks for a change, which then needs its own gate). Not needed for
  Complete, but for archiving this document: the user's confirmation of the proposed placements
  of G37 to G44, G46, G47, and G49 to G66, each then written into its closing stage, and Q3.32;
  the CI run of the next push (G47, G66) is recorded in §6.
- **What Phase 4 (audio) needs from Phase 3.** Its stage 4.1 *Depends on: Phase 3 stages 3.2 and
  3.5* ([Phase 4](phase-4-audio.md) §3), and its handoff starts it "after Phase 3 stage 3.5",
  with Q4.1 and Q4.3 answered first. Stage 3.2 is Complete; 3.5 is Complete once Q3.30 and Q3.31
  are answered. What 4.1 uses: Mediabunny through `media`'s seam (`src/mediabunny-input.ts`), the
  probe's audio facts, the `fp1` fingerprint, the scheduler and job worker of stage 3.5, and
  `AppPaths.store('cache')`. Two findings for its plan (stage 3.5 *Result*, *For Phase 4*):
  `JobKind` is closed and `startMediaJobWorker` cannot register a job kind, and the thumbnail
  cache's eviction counts and deletes every file of the `cache` area; both mean a change to
  `media`'s public shape, a question for the user in 4.1's plan.
- **Do next:** *(2026-12-09: done; Phase 4 next, its handoff.)* the user answers Q3.30 and Q3.31 (recommended: ratify both) and Q3.32
  (recommended: not now), and confirms or changes the proposed placements of G49 to G66 (stage
  3.5 *Result*) and of G37 to G44, G46, and G47 (stage 3.4 *Result*), which block nothing. The
  Planner then amends stage 3.5's plan and marks it and Phase 3 Complete. At the next push, the
  Planner records CI's run of the capability and job specs on Linux Chrome (G47, G66).
  *(Until 2026-12-08, stage 3.5's step P, this began: the user confirms or changes the proposed
  placements of G37 to G44, G46, and G47, which block nothing; the Coder runs stage 3.5 in its
  plan's order; its last session owns the gate, the Reviewer checks it in a fresh clone, and the
  Planner does its step P; at the next push, the Planner records CI's run of the capability spec
  on Linux Chrome (G47).)* Optional, the phone run U:
  `MOVIEMAKER_PHONE_VIDEO=<absolute path> pnpm --filter @moviemaker/playground exec playwright
  test --project media -g phone`, which runs both phone cases (`media.spec.ts`, already passed on
  2026-12-07, and `decode.spec.ts`). A change to an approved signature (stage 3.1 *B*, stage 3.2
  *B*, stage 3.3 *B*, stage 3.4 *C*, stage 3.5 *B*) stops for the user as a new question. *(Until 2026-12-08,
  `4d0c77d`, this began: the Coder lands stage 3.4's test-only follow-up (G48, and G45 if a test
  can pin it) with its gate, and the Planner records it in §6; the placements of G37 to G48 for
  the user.)* *(Until 2026-12-08,
  step P of stage 3.4, this read: the Coder finishes stage 3.4's C1 (under way) and runs the rest
  of both stages in their plans' order, observing the shared files: 3.4 C2 after or beside C1
  (not beside 3.5 C2), then C3 and C4; 3.5 C1 and C2 side by side, then C3; 3.5 C4 and C5 side by
  side, then C6, C7 (not beside 3.4 C1), and C8; each stage's last session owns its gate, the
  Reviewer checks it in a fresh clone, and the Planner does its step P; the phone run U optional;
  a change to stage 3.1, 3.2, or 3.3 *B* a new question.)* *(Until 2026-12-08, later, this read:
  the user answers Q3.27 (stage 3.4's start), Q3.28 (stage 3.5's C4 to C8), and Q3.29 (stage
  3.4's Complete); meanwhile the Coder runs stage 3.5's C1 to C3.)* *(Until 2026-12-08 this read: the
  Planner plans stages 3.4 and 3.5; the user reports the first CI run of the pushed HEAD
  `d433620` (G23, Phase 2 G31), done on 2026-12-08, every run green.)* *(Until 2026-12-08 this read: the user answers Q3.25 and Q3.26, the Coder or the
  user runs the three projects headed at `349ec81` or later, and the Planner marks stage 3.3
  Complete; the Planner may plan stage 3.5 beside 3.3. Before that: the Coder finishes C8's gate
  and commits C9, the Reviewer checks C9's commit, and the Planner does step P.)*
- **Carried from stage 3.2 (Q3.19):** G17, splitting `photo-header.test.ts` (752 lines) by
  format, is done by the next change that extends it; no planned stage does.
- **Carried from stage 3.3 (Q3.25, Q3.26; 2026-12-08):** G30 (`MAX_DECODE_FAILURES_IN_A_ROW`
  moved into `frame-tuning.ts`) by the next change to `frame-tuning.ts` (`c07d4ac`, comments
  only, did not);
  G34 (splitting `decode.spec.ts`, 1 190 lines) by the next change that extends it; G35 (a
  `frame-select.test.ts` case for one frame prefetched when two exceed a slot's share, M3; M12's
  defensive close kept or removed) by the next change to `frame-select.test.ts`. No planned stage
  does them.
- **Approvals (AGENTS.md *What to ask before doing*; roadmap §6).** Approved 2026-12-03: the
  adapter signatures (Q3.2), the test-only entry point (Q3.10), and the `platform` Playwright
  project (Q3.11).
  Mediabunny is approved (Q3.1, 2026-11-26; MPL-2.0 fits ADR-0006): the change that installs it
  puts the current release in `media` only (the prototypes use 1.66.4), records its licence,
  dependencies, and install scripts from the installed metadata, stops if the licence is not
  MPL-2.0, it brings a dependency, or it has an install script, as Phase 2 Q2.8 did, and adds
  `mediabunny` to `media`'s allowlist in `eslint.config.js`. *(2026-12-06: its npm metadata
  declares two `@types` dependencies, approved with it (Q3.16; C3 stops if either is not MIT or
  has an install script); the playground also declares it, with a `tests/media/` lint group
  allowing `@playwright/test`, `node:fs`, and `node:path` (Q3.17); the Chrome project `media`
  runs with `pnpm test:golden` from stage 3.2 (Q3.18). All approved 2026-12-06. Installed in
  stage 3.2's `b9d10ad`: `mediabunny` 1.66.5 (MPL-2.0), `@types/dom-webcodecs` 0.1.13 and
  `@types/dom-mediacapture-transform` 0.1.12 (MIT), no install script.)* Approved
  2026-12-03: Google Chrome as
  the media specs' browser, downloaded and installed locally and in CI (Q3.8); committed fixture
  media within the budget (Q3.4); no photo-metadata library (Q3.7). Stage 3.1 added no dependency,
  IPC channel, Android permission, or schema change; its one addition to the approved signatures,
  `PlatformUsageErrorCode`, was approved on 2026-12-06 (Q3.13).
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
    plan reads a photo whole, bounded, and the Planner words §9 to match. *(2026-12-07: done
    after Q3.20.)*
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
  - G8: stage 3.2 confirmed in Chrome with the rotated fixture that Mediabunny's rotation is
    clockwise, as `core`'s, and that Chrome draws it so; no conversion (its *Result*, RT3). The
    user's check on a real phone video (RT4, U) passed on 2026-12-07: G8 is closed.
  - The golden frames draw through the playground's `fixture-source.ts`, not `media`'s, so stage
    3.3's frame source is checked by its own tests. If a Phase 3 change edits the playground's
    fixtures, it also does Phase 2's G23 (test instructions, *Golden frames*); stage 3.2's
    generator only imports `fixture-patterns.ts` and did not edit it or `fixtures.ts`.
  - G31: the Planner records the golden result of the first CI run after the user's next push
    as calibration data, in this document's stage log; a failure stops for the user, and the
    tolerance is not widened. The same run is the first of the `media` project on CI's Linux
    Chrome (stage 3.2 G23). *(2026-12-07: pushed, 26 commits `b756195` to `d433620` to
    `origin/main`. The result of CI's run of `d433620` is not yet known here: the user opens the
    repository's Actions page for that run and reports its outcome and any failure, which the
    Planner then records in §6.)* *(2026-12-08: **closed.** 20 more commits, `d433620..5f07b41`,
    were pushed, and the user reports every CI run green, the golden frames on CI's Linux
    SwiftShader against the Windows references and the `media` project on CI's Linux Chrome
    included; recorded in §6; no tolerance changed. G31 and stage 3.2's G23 are closed.)*
  - Playwright runs `apps/playground/tests/golden/` (project `chromium`) and, since stage 3.1,
    `tests/platform/` (project `platform`), each folder with a lint group of its own (Phase 2
    Q2.28, Q3.11), and since stage 3.2 `tests/media/` (project `media`, on Google Chrome, Q3.8
    and Q3.18); the generator's project `media-generate` is in `playwright.fixtures.config.ts`
    and runs only through `pnpm fixtures:media`.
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
