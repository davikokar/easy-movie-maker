import { EXPORT_SETTINGS_1080P } from '@moviemaker/app-state';
import type {
  Diagnostic,
  ExportCancelAnswer,
  ExportOutcome,
  ExportSettings,
  ExportStartOptions,
  ExportState,
  ExportWorker,
  MediaJob,
  MediaJobs,
  PlaybackStatus,
} from '@moviemaker/app-state';
import { MIX_CHANNELS, MIX_SAMPLE_RATE } from '@moviemaker/audio';
import { createCompiler } from '@moviemaker/core';
import type { Micros, NewAsset, Project } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import { createPreparedAudioSource, probeMediaCapabilities } from '@moviemaker/media';
import type { CodecCheck, CodecSupport, MediaResult, ProbedAsset } from '@moviemaker/media';
import type {
  ExportSink,
  KeepAwake,
  PlatformFailureCode,
  PlatformResult,
} from '@moviemaker/platform';

import { ASSET_PLATFORM, startBrowserPlayback, startBrowserSession } from './app-session';
import type { PlaygroundSession } from './app-session';
import { createPlaygroundExport } from './export-controller';
import type { PlaygroundExport, PlaygroundExportParts } from './export-controller';
import type { ExportWorkerFaults } from './export-faults.worker';
import {
  EXPORT_FIRST_PHOTO_FIXTURE,
  EXPORT_LONG_VIDEO,
  buildExportProject,
  exportLongPhotoName,
} from './export-projects';
import type { ExportProjectName, ExportProjectProblem } from './export-projects';
import { runProbe } from './media-check-shared';
import { createBrowserPlatform } from './platform';
import { resolveAssetUnder } from './playback-controller';
import type { PlaybackAudioParts } from './playback-controller';
import { hookedController } from './playback-hook';
import { playbackEdit } from './playback-projects';

export type { ExportProjectName };

export interface ExportArm {
  /** Stored fixture media by name: what `jobs.store.write` answered. 'long' needs its music only. */
  readonly locations?: Readonly<Record<string, string>>;
  /** 'long' only; default 10. */
  readonly minutes?: number;
  /** 'full' (2 or 3) and 'silent' only: another length, the last clip shorter or longer. */
  readonly seconds?: number;
  /** Something wrong with the first asset (or the transition) from the start. 'deleted': the project names a copy that
   *  this `arm` made at a place of its own and deleted again, so the shared file stays. 'changed': the project records
   *  another fingerprint of the same size, so the file itself still gives a picture. */
  readonly problem?: ExportProjectProblem;
  /** The controller's clock and timers run this many times faster, so the 60 s watchdog can be met; default 1. */
  readonly timeScale?: number;
}
export interface ExportArmed {
  readonly duration: Micros;
  readonly aspect: { readonly w: number; readonly h: number };
  readonly assetIds: readonly string[];
  /** The sounds the plan hears. */
  readonly fingerprints: readonly string[];
}
/** 'small': `EXPORT_SETTINGS_1080P` with a box of 320 × 180; '1080p': the constant itself. */
export type ExportHookSettings = 'small' | '1080p' | ExportSettings;
export type ExportHookCommand = 'start' | 'cancel' | 'dispose';
export interface ExportMoment {
  readonly status: ExportState['status'];
  /** At least this many frames done, or sounds done. */
  readonly frames?: number;
  readonly sounds?: number;
}
/** A place in the picture, 0 to 1 from the top left. */
export interface PicturePoint {
  readonly x: number;
  readonly y: number;
}
export type Rgb = readonly [red: number, green: number, blue: number];

export interface ExportFileReport {
  readonly bytes: number;
  readonly mimeType: string;
  /** `media`'s own probe of the file. */
  readonly probe: MediaResult<ProbedAsset>;
  readonly video: {
    readonly codec: string;
    readonly width: number;
    readonly height: number;
    readonly packets: number;
    /** The time of each packet, in the order shown. */
    readonly times: readonly Micros[];
    readonly keyPackets: readonly Micros[];
    readonly first: Micros;
    readonly end: Micros;
  } | null;
  readonly audio: {
    readonly codec: string;
    readonly sampleRate: number;
    readonly channels: number;
    readonly packets: number;
    readonly first: Micros;
    readonly end: Micros;
  } | null;
  /** One row per time asked, one colour per point: the mean of a small square. */
  readonly colours: readonly (readonly Rgb[])[];
  /** The loudness (RMS, 0 to 1) of each range asked. */
  readonly levels: readonly number[];
}

type HoldName = 'open' | 'job' | 'write' | 'close' | 'abort';
interface FileEntry {
  readonly call: 'open' | 'write' | 'close' | 'abort';
  readonly position?: number;
  readonly bytes?: number;
  readonly at: number;
  settled: number | null;
  answer: string | null;
}
interface JobEntry {
  readonly kind: 'probe' | 'prepared-audio';
  readonly of: string;
  outcome: 'done' | 'failed' | 'cancelled' | 'refused' | null;
}
interface StoredFileReport {
  readonly name: string;
  readonly bytes: number;
}

/** What the Chrome cases and the memory run call on the page: `moviemakerPlayground.export`. */
export interface ExportHook {
  // --- set up and end ---
  /** Disposes the last controller, builds the project, opens it in the page's session, and makes a new
   *  controller over wrapped parts. Clears every fault and log. */
  arm(name: ExportProjectName, options?: ExportArm): Promise<ExportArmed>;
  /** Disposes the controller and lets go of every hold. */
  close(): Promise<void>;
  /** `close()` of the armed `PlaygroundExport` with the real parts: export controller, then the playback controllers (the
   *  playback hook's and the page's), then the session (XG6).
   *  Afterwards only `state`, `start`, `outcome`, `files`, `removeFiles`, `close`, and the logs are of use. */
  endPage(): Promise<void>;

  // --- commands ---
  /** Calls `start` without waiting; answers the number of the call, from 1 since `arm`. */
  start(settings?: ExportHookSettings, options?: ExportStartOptions): number;
  /** The outcome of call `start` (default: the last). */
  outcome(start?: number): Promise<ExportOutcome>;
  cancel(): Promise<ExportCancelAnswer>;
  dispose(): Promise<void>;
  /** Calls the command once from inside a listener, at the first notification at or after `moment`: a
   *  listener of the controller, or of the session's store. A `start` uses 'small'. */
  callFromListener(
    moment: ExportMoment,
    command: ExportHookCommand,
    of?: 'controller' | 'store',
  ): void;
  /** What those calls answered, in order, each once settled. */
  listenerCalls(): Promise<
    readonly { readonly command: ExportHookCommand; readonly answer: unknown }[]
  >;
  /** One store command on the open project while the export runs. */
  edit(): void;
  /** Opens another project of stored media in the same session, unsaved changes discarded. */
  openOther(): Promise<void>;

  // --- what the controller says ---
  state(): ExportState;
  /** Every state told to a listener since `arm`, with `performance.now()`. */
  stateLog(): readonly { readonly state: ExportState; readonly at: number }[];
  /** Resolves at the first state told since `arm` that is at or after `moment`, past ones included. */
  reached(moment: ExportMoment): Promise<ExportState>;
  /** The session store's diagnostics. */
  diagnostics(): readonly Diagnostic[];
  /** The status of the playback controller that an export pauses. */
  playback(): PlaybackStatus;

  // --- what is on disk and in the file; these work before `arm`, so also after a reload ---
  /** Finished exports, and every name in the hidden folder: our staged files, and `other` for the rest, such as the
   *  `.crswap` file in which Chrome collects the bytes of an open one. */
  files(): Promise<{
    readonly finished: readonly StoredFileReport[];
    readonly staged: readonly StoredFileReport[];
    readonly other: readonly StoredFileReport[];
  }>;
  /** Deletes all that `files` lists. */
  removeFiles(): Promise<void>;
  /** Reads an exported file back with `probeAsset` and Mediabunny (`media-fixtures/read-movie.ts`). */
  read(
    location: string,
    want?: {
      readonly times?: readonly Micros[];
      readonly points?: readonly PicturePoint[];
      readonly ranges?: readonly { readonly from: Micros; readonly to: Micros }[];
    },
  ): Promise<ExportFileReport>;
  /** The same points of the preview's own picture, through the engine worker's `capture`. */
  previewColours(
    times: readonly Micros[],
    points: readonly PicturePoint[],
  ): Promise<readonly (readonly Rgb[])[]>;
  /** What this browser answers for the encoders of `settings`: the skip rule on Linux (Q5.119). */
  encoders(
    settings?: ExportHookSettings,
  ): Promise<{ readonly h264: CodecSupport; readonly aac: CodecSupport }>;

  // --- logs of the wrapped parts, since `arm` ---
  /** Calls of the sink and its writer; `at` when called, `settled` null while unanswered. */
  fileLog(): readonly {
    readonly call: 'open' | 'write' | 'close' | 'abort';
    readonly position?: number;
    readonly bytes?: number;
    readonly at: number;
    readonly settled: number | null;
    /** 'ok', or the failure's code. */
    readonly answer: string | null;
  }[];
  lockLog(): readonly {
    readonly what: 'granted' | 'refused' | 'released';
    readonly status: ExportState['status'];
    readonly at: number;
  }[];
  workerLog(): readonly { readonly what: 'started' | 'terminated'; readonly at: number }[];
  /** The probe and prepared-audio jobs the controller asked for. */
  jobLog(): readonly {
    readonly kind: 'probe' | 'prepared-audio';
    readonly of: string;
    readonly outcome: 'done' | 'failed' | 'cancelled' | 'refused' | null;
  }[];

  // --- faults on the page; each acts once, on the next export ---
  /** 'cancelled' is a dismissed dialog. */
  failOpen(code: PlatformFailureCode): void;
  failWrite(n: number, code: PlatformFailureCode): void;
  failClose(code: PlatformFailureCode): void;
  refuseLock(): void;
  /** The job that `holdJob` would catch, found in the same way. */
  failJob(fingerprint: string): void;
  /** The factory throws. */
  failWorkerStart(): void;
  /** Now: terminated, then an `error` event, as a crash gives. */
  killWorker(): void;
  /** From now on the page hears nothing from the worker. */
  silenceWorker(): void;
  // Holds: the call waits, before it does anything, until `letGo`.
  holdOpen(): void;
  /** The export's next job of one kind for this fingerprint. For a sound (one of `ExportArmed.fingerprints`): its
   *  preparation, never its probe. For a photo: its probe, which is then always asked for, because the wrapped
   *  `session.media.location` answers undefined for it while this is set. */
  holdJob(fingerprint: string): void;
  holdWrite(n: number): void;
  holdClose(): void;
  holdAbort(): void;
  /** Resolves with the name of the next call a hold catches, or has caught and not told yet. */
  held(): Promise<HoldName>;
  /** Lets that call go on; with no name, all of them. */
  letGo(call?: HoldName): void;

  // --- faults in the worker ---
  /** The next export runs `export-faults.worker.ts`. `request` and `read` count from 1. */
  useFaultyWorker(faults: ExportWorkerFaults): void;
}

const COLOUR_SQUARE = 5;
const ENDINGS: readonly ExportState['status'][] = ['done', 'cancelled', 'failed'];
const RANK: Record<ExportState['status'], number> = {
  idle: 0,
  checking: 1,
  opening: 2,
  preparing: 3,
  encoding: 4,
  finishing: 5,
  cancelling: 6,
  done: 7,
  cancelled: 7,
  failed: 7,
};
const STAGED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const STAGED_FOLDER = '.tmp';
const EXPORTS_FOLDER = 'exports';

const SMALL_SETTINGS: ExportSettings = {
  ...EXPORT_SETTINGS_1080P,
  box: { width: 320, height: 180 },
};

function settingsOf(settings: ExportHookSettings): ExportSettings {
  if (settings === 'small') return SMALL_SETTINGS;
  return settings === '1080p' ? EXPORT_SETTINGS_1080P : settings;
}

// "At or after": a later status counts at once; an ending only matches itself.
function atOrAfter(state: ExportState, moment: ExportMoment): boolean {
  if (ENDINGS.includes(moment.status)) return state.status === moment.status;
  const here = RANK[state.status];
  const wanted = RANK[moment.status];
  if (here !== wanted) return here > wanted;
  if (state.status === 'preparing' && moment.sounds !== undefined) {
    return state.sounds.done >= moment.sounds;
  }
  if (state.status === 'encoding' && moment.frames !== undefined) {
    return state.frames.done >= moment.frames;
  }
  return true;
}

const failure = (code: PlatformFailureCode): PlatformResult<never> => ({
  ok: false,
  failure: { code, message: `the export hook made this call fail with ${code}` },
});

const textOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

let platform: ReturnType<typeof createBrowserPlatform> | undefined;
const browser = () => (platform ??= createBrowserPlatform());

async function storeBytes(name: string, bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const store = browser().appPaths.store('data');
  const writer = await store.create(name);
  if (!writer.ok) throw new Error(`create ${name}: ${writer.failure.code}`);
  const written = await writer.value.write(0, bytes);
  if (!written.ok) throw new Error(`write ${name}: ${written.failure.code}`);
  const closed = await writer.value.close();
  if (!closed.ok) throw new Error(`close ${name}: ${closed.failure.code}`);
  return store.location(name);
}

async function readBytes(location: string): Promise<Uint8Array<ArrayBuffer>> {
  const opened = await browser().mediaAccess.open(location);
  if (!opened.ok) throw new Error(`open ${location}: ${opened.failure.code}`);
  try {
    const read = await opened.value.read(0, opened.value.size);
    if (!read.ok) throw new Error(`read ${location}: ${read.failure.code}`);
    return read.value;
  } finally {
    opened.value.close();
  }
}

// 'long' brings its own pictures, made once per page and kept in the data store.
let longLocations: Record<string, string> | undefined;
async function storeLongMedia(): Promise<Record<string, string>> {
  if (longLocations !== undefined) return longLocations;
  const { makeExportLongMedia } = await import('./media-fixtures/export-media');
  const made = await makeExportLongMedia();
  const stored: Record<string, string> = {
    [EXPORT_LONG_VIDEO]: await storeBytes(EXPORT_LONG_VIDEO, made.video),
  };
  for (const [index, photo] of made.photos.entries()) {
    const name = exportLongPhotoName(index);
    stored[name] = await storeBytes(name, photo);
  }
  longLocations = stored;
  return stored;
}

let copies = 0;
// 'deleted': a copy of the first photo, made at a place of its own and then deleted.
async function makeDeletedCopy(locations: Readonly<Record<string, string>>): Promise<string> {
  const original = locations[EXPORT_FIRST_PHOTO_FIXTURE];
  if (original === undefined)
    throw new Error(`'deleted' needs ${EXPORT_FIRST_PHOTO_FIXTURE} stored`);
  copies += 1;
  const name = `export-deleted-copy-${Date.now()}-${copies}`;
  const place = await storeBytes(name, await readBytes(original));
  const deleted = await browser().appPaths.store('data').delete(name);
  if (!deleted.ok) throw new Error(`delete ${name}: ${deleted.failure.code}`);
  return place;
}

async function probeStored(
  name: string,
  locations: Readonly<Record<string, string>>,
): Promise<NewAsset> {
  const location = locations[name];
  if (location === undefined) throw new Error(`the export hook needs ${name} stored`);
  const { result } = await runProbe({ location, abort: 'none' });
  if (!result.ok) throw new Error(`probe ${name}: ${result.failure.code}`);
  const { fingerprint, media } = result.value;
  return { ...media, fingerprint, fileName: name, locations: { [ASSET_PLATFORM]: location } };
}

async function opfsFolder(name: string): Promise<FileSystemDirectoryHandle | undefined> {
  const root = await navigator.storage.getDirectory();
  try {
    return await root.getDirectoryHandle(name);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return undefined;
    throw error;
  }
}

async function listFolder(name: string): Promise<StoredFileReport[]> {
  const folder = await opfsFolder(name);
  const names: StoredFileReport[] = [];
  if (folder === undefined) return names;
  for await (const [entry, handle] of folder.entries()) {
    if (handle.kind === 'file') {
      names.push({ name: entry, bytes: (await (handle as FileSystemFileHandle).getFile()).size });
    }
  }
  return names;
}

async function fileAt(location: string): Promise<File> {
  const match = /^opfs:([^/]+)\/(.+)$/.exec(location);
  if (match === null) throw new Error(`the hook reads only opfs locations, got ${location}`);
  const folder = await opfsFolder(match[1]!);
  if (folder === undefined) throw new Error(`no folder ${match[1]}`);
  return (await folder.getFileHandle(match[2]!)).getFile();
}

const captureHook = () =>
  (
    globalThis as {
      moviemakerPlayground?: {
        capture?(t: Micros): Promise<{ width: number; height: number; pixels: ArrayBuffer }>;
      };
    }
  ).moviemakerPlayground?.capture;

function meanColour(
  frame: { width: number; height: number; pixels: ArrayBuffer },
  point: PicturePoint,
): Rgb {
  const data = new Uint8Array(frame.pixels);
  const clamp = (value: number, high: number) => Math.min(Math.max(0, value), high);
  const left = clamp(Math.round(point.x * frame.width) - 2, frame.width - COLOUR_SQUARE);
  const top = clamp(Math.round(point.y * frame.height) - 2, frame.height - COLOUR_SQUARE);
  const sum = [0, 0, 0];
  for (let row = top; row < top + COLOUR_SQUARE; row += 1) {
    for (let column = left; column < left + COLOUR_SQUARE; column += 1) {
      const at = (row * frame.width + column) * 4;
      for (let channel = 0; channel < 3; channel += 1) sum[channel]! += data[at + channel]!;
    }
  }
  const count = COLOUR_SQUARE * COLOUR_SQUARE;
  return [sum[0]! / count, sum[1]! / count, sum[2]! / count];
}

interface Armed {
  readonly exporter: PlaygroundExport;
  readonly session: PlaygroundSession;
  readonly project: Project;
  readonly fingerprints: readonly string[];
  readonly locations: Readonly<Record<string, string>>;
  readonly name: ExportProjectName;
  readonly page: { pause(): void; getState(): { status: PlaybackStatus } };
}

export function installExportHook(audio: PlaybackAudioParts): void {
  const compile = createCompiler({
    resolveAsset: resolveAssetUnder(ASSET_PLATFORM),
    isKnownPreset,
  });

  let armed: Armed | undefined;
  let unsubscribers: (() => void)[] = [];
  let startCount = 0;
  const outcomes: Promise<ExportOutcome>[] = [];

  // Logs
  let stateLog: { state: ExportState; at: number }[] = [];
  let fileLog: FileEntry[] = [];
  let lockLog: {
    what: 'granted' | 'refused' | 'released';
    status: ExportState['status'];
    at: number;
  }[] = [];
  let workerLog: { what: 'started' | 'terminated'; at: number }[] = [];
  let jobLog: JobEntry[] = [];
  let listenerCalls: { command: ExportHookCommand; answer: Promise<unknown> }[] = [];
  let reachWaiters: { moment: ExportMoment; resolve: (state: ExportState) => void }[] = [];
  const fingerprintOfLocation = new Map<string, string>();

  // Faults and holds, each used once
  const faults: {
    open?: PlatformFailureCode;
    write?: { n: number; code: PlatformFailureCode };
    close?: PlatformFailureCode;
    lock: boolean;
    workerStart: boolean;
    worker?: ExportWorkerFaults;
    failSounds: Set<string>;
    failProbes: Set<string>;
  } = { lock: false, workerStart: false, failSounds: new Set(), failProbes: new Set() };
  const holds: {
    open: boolean;
    close: boolean;
    abort: boolean;
    write?: number;
    sounds: Set<string>;
    probes: Set<string>;
  } = { open: false, close: false, abort: false, sounds: new Set(), probes: new Set() };
  let waiting: { name: HoldName; release: () => void }[] = [];
  let unseen: HoldName[] = [];
  let seers: ((name: HoldName) => void)[] = [];
  let writeCount = 0;
  let currentWorker: { real: Worker; silenced: boolean } | undefined;

  const statusNow = (): ExportState['status'] =>
    armed?.exporter.controller.getState().status ?? 'idle';

  function wait(name: HoldName): Promise<void> {
    return new Promise((resolve) => {
      waiting.push({ name, release: resolve });
      const seer = seers.shift();
      if (seer === undefined) unseen.push(name);
      else seer(name);
    });
  }

  function letGo(call?: HoldName): void {
    const [released, kept] = [
      waiting.filter((entry) => call === undefined || entry.name === call),
      waiting.filter((entry) => call !== undefined && entry.name !== call),
    ];
    waiting = kept;
    if (call === undefined || call === 'open') holds.open = false;
    if (call === undefined || call === 'close') holds.close = false;
    if (call === undefined || call === 'abort') holds.abort = false;
    if (call === undefined || call === 'write') delete holds.write;
    if (call === undefined || call === 'job') {
      holds.sounds.clear();
      holds.probes.clear();
    }
    for (const entry of released) entry.release();
  }

  // --- the wrapped parts ---
  function logCall(call: FileEntry['call'], extra: { position?: number; bytes?: number } = {}) {
    const entry: FileEntry = { call, ...extra, at: performance.now(), settled: null, answer: null };
    fileLog.push(entry);
    return (answer: string) => {
      entry.settled = performance.now();
      entry.answer = answer;
    };
  }

  function wrapSink(real: ExportSink): ExportSink {
    return {
      async open(request) {
        const settle = logCall('open');
        writeCount = 0;
        if (holds.open) {
          holds.open = false;
          await wait('open');
        }
        if (faults.open !== undefined) {
          const code = faults.open;
          delete faults.open;
          settle(code);
          return failure(code);
        }
        const opened = await real.open(request);
        settle(opened.ok ? 'ok' : opened.failure.code);
        if (!opened.ok) return opened;
        const writer = opened.value;
        return {
          ok: true,
          value: {
            async write(position, data) {
              writeCount += 1;
              const settleWrite = logCall('write', { position, bytes: data.byteLength });
              if (holds.write === writeCount) {
                delete holds.write;
                await wait('write');
              }
              if (faults.write?.n === writeCount) {
                const { code } = faults.write;
                delete faults.write;
                settleWrite(code);
                return failure(code);
              }
              const written = await writer.write(position, data);
              settleWrite(written.ok ? 'ok' : written.failure.code);
              return written;
            },
            async close() {
              const settleClose = logCall('close');
              if (holds.close) {
                holds.close = false;
                await wait('close');
              }
              if (faults.close !== undefined) {
                const code = faults.close;
                delete faults.close;
                settleClose(code);
                return failure(code);
              }
              const closed = await writer.close();
              settleClose(closed.ok ? 'ok' : closed.failure.code);
              return closed;
            },
            async abort() {
              const settleAbort = logCall('abort');
              if (holds.abort) {
                holds.abort = false;
                await wait('abort');
              }
              await writer.abort();
              settleAbort('ok');
            },
          },
        };
      },
    };
  }

  function wrapKeepAwake(real: KeepAwake): KeepAwake {
    return {
      async acquire() {
        const note = (what: 'granted' | 'refused' | 'released') =>
          lockLog.push({ what, status: statusNow(), at: performance.now() });
        if (faults.lock) {
          faults.lock = false;
          note('refused');
          return failure('permission-denied');
        }
        const got = await real.acquire();
        if (!got.ok) {
          note('refused');
          return got;
        }
        note('granted');
        let released = false;
        return {
          ok: true,
          value: {
            release() {
              if (!released) {
                released = true;
                note('released');
              }
              got.value.release();
            },
          },
        };
      },
    };
  }

  function startWorker(): ExportWorker {
    if (faults.workerStart) {
      faults.workerStart = false;
      throw new Error('the export hook made the worker factory fail');
    }
    const faulty = faults.worker;
    delete faults.worker;
    const real =
      faulty === undefined
        ? new Worker(new URL('./export.worker.ts', import.meta.url), { type: 'module' })
        : new Worker(new URL('./export-faults.worker.ts', import.meta.url), {
            type: 'module',
            name: JSON.stringify(faulty),
          });
    const mine = { real, silenced: false };
    currentWorker = mine;
    workerLog.push({ what: 'started', at: performance.now() });
    let terminated = false;
    return {
      postMessage: (message, options) => real.postMessage(message, options),
      addEventListener: (type, listener) =>
        real.addEventListener(type, (event) => {
          if (!mine.silenced) listener(event as { data?: unknown });
        }),
      terminate() {
        if (!terminated) {
          terminated = true;
          workerLog.push({ what: 'terminated', at: performance.now() });
        }
        real.terminate();
      },
    };
  }

  // A job that is held waits before it does anything; one that is failed answers `failed` without running.
  function tracked<K extends 'probe' | 'prepared-audio'>(
    kind: K,
    of: string,
    hold: boolean,
    fail: boolean,
    start: () => MediaJob<K>,
  ): MediaJob<K> {
    const entry: JobEntry = { kind, of, outcome: null };
    jobLog.push(entry);
    let inner: MediaJob<K> | undefined;
    let cancelled = false;
    const outcome = (async () => {
      if (hold) await wait('job');
      if (cancelled) return { status: 'cancelled' } as const;
      if (fail) {
        return {
          status: 'failed',
          code: 'failed',
          message: 'the export hook failed this job',
        } as const;
      }
      inner = start();
      return inner.outcome;
    })().then((answer) => {
      entry.outcome = answer.status === 'refused' ? 'refused' : answer.status;
      return answer;
    });
    return {
      outcome,
      cancel() {
        cancelled = true;
        inner?.cancel();
        letGo('job');
      },
    };
  }

  function wrapMedia(media: MediaJobs, sounds: readonly string[]): MediaJobs {
    const isSound = (fingerprint: string) => sounds.includes(fingerprint);
    return {
      probe(location, options) {
        const of = fingerprintOfLocation.get(location) ?? location;
        const hold = holds.probes.delete(of);
        const fail = faults.failProbes.delete(of);
        return tracked('probe', of, hold, fail, () => media.probe(location, options));
      },
      prepareAudio(fingerprint, options) {
        const hold = holds.sounds.delete(fingerprint);
        const fail = faults.failSounds.delete(fingerprint);
        return tracked('prepared-audio', fingerprint, hold, fail, () =>
          media.prepareAudio(fingerprint, options),
        );
      },
      thumbnail: (fingerprint, request, options) => media.thumbnail(fingerprint, request, options),
      location(fingerprint) {
        if (
          !isSound(fingerprint) &&
          (holds.probes.has(fingerprint) || faults.failProbes.has(fingerprint))
        ) {
          return undefined;
        }
        return media.location(fingerprint);
      },
    };
  }

  function wrapParts(scale: number): PlaygroundExportParts {
    const real = browser();
    const origin = Date.now();
    return {
      exportSink: wrapSink(real.exportSink),
      keepAwake: wrapKeepAwake(real.keepAwake),
      soundSource: createPreparedAudioSource({ access: real.mediaAccess, appPaths: real.appPaths }),
      startExportWorker: startWorker,
      timers: {
        now: () => origin + (Date.now() - origin) * scale,
        setTimeout: (callback, ms) => setTimeout(callback, ms / scale),
        clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      },
    };
  }

  // --- arm and close ---
  function resetRun(): void {
    letGo();
    for (const unsubscribe of unsubscribers) unsubscribe();
    unsubscribers = [];
    startCount = 0;
    outcomes.length = 0;
    stateLog = [];
    fileLog = [];
    lockLog = [];
    workerLog = [];
    jobLog = [];
    listenerCalls = [];
    reachWaiters = [];
    unseen = [];
    seers = [];
    currentWorker = undefined;
    delete faults.open;
    delete faults.write;
    delete faults.close;
    delete faults.worker;
    faults.lock = false;
    faults.workerStart = false;
    faults.failSounds.clear();
    faults.failProbes.clear();
  }

  async function arm(name: ExportProjectName, options: ExportArm = {}): Promise<ExportArmed> {
    await close();
    resetRun();
    const session = await startBrowserSession();
    const pagePlayback = (await startBrowserPlayback(audio)).controller;
    const locations: Record<string, string> = {
      ...options.locations,
      ...(name === 'long' ? await storeLongMedia() : {}),
    };
    const deletedLocation =
      options.problem === 'deleted' ? await makeDeletedCopy(locations) : undefined;
    const project = await buildExportProject(name, {
      probe: (fixture) => probeStored(fixture, locations),
      ...(options.seconds === undefined ? {} : { seconds: options.seconds }),
      ...(options.minutes === undefined ? {} : { minutes: options.minutes }),
      ...(options.problem === undefined ? {} : { problem: options.problem }),
      ...(deletedLocation === undefined ? {} : { deletedLocation }),
    });
    const plan = compile(project, 'export');
    const fingerprints = [...new Set(plan.audio.map((segment) => segment.fingerprint))];
    fingerprintOfLocation.clear();
    for (const asset of Object.values(project.assets)) {
      const place = asset.locations[ASSET_PLATFORM];
      if (place !== undefined) fingerprintOfLocation.set(place, asset.fingerprint);
    }
    const page = {
      pause: () => (hookedController() ?? pagePlayback).pause(),
      getState: () => (hookedController() ?? pagePlayback).getState(),
    };
    const exporter = createPlaygroundExport({
      session: { store: session.store, media: wrapMedia(session.media, fingerprints) },
      assetPlatform: ASSET_PLATFORM,
      parts: wrapParts(options.timeScale ?? 1),
      pausePlayback: page.pause,
      closePlayback: async () => {
        await hookedController()?.dispose();
        await (await startBrowserPlayback(audio)).close();
      },
    });
    unsubscribers.push(
      exporter.controller.subscribe((state) => {
        stateLog.push({ state, at: performance.now() });
        const done = reachWaiters.filter((waiter) => atOrAfter(state, waiter.moment));
        reachWaiters = reachWaiters.filter((waiter) => !done.includes(waiter));
        for (const waiter of done) waiter.resolve(state);
      }),
    );
    armed = { exporter, session, project, fingerprints, locations, name, page };
    const opened = await session.documents.newDocument(project, { discard: true });
    if (!opened.ok) throw new Error(`the document did not open: ${JSON.stringify(opened.failure)}`);
    return {
      duration: plan.duration,
      aspect: project.canvas.aspect,
      assetIds: Object.keys(project.assets),
      fingerprints,
    };
  }

  async function close(): Promise<void> {
    letGo();
    const current = armed;
    if (current !== undefined) await current.exporter.controller.dispose();
  }

  async function endPage(): Promise<void> {
    letGo();
    await need().exporter.close();
  }

  const need = (): Armed => {
    if (armed === undefined) throw new Error('the export hook is not armed');
    return armed;
  };

  // --- commands ---
  function start(settings: ExportHookSettings = 'small', options?: ExportStartOptions): number {
    const current = need();
    startCount += 1;
    let running: Promise<ExportOutcome>;
    try {
      running = current.exporter.start(settingsOf(settings), options);
    } catch (error) {
      running = Promise.reject(error);
      running.catch(() => undefined);
    }
    outcomes[startCount] = running;
    return startCount;
  }

  function outcome(number = startCount): Promise<ExportOutcome> {
    const running = outcomes[number];
    if (running === undefined) return Promise.reject(new Error(`no start ${number}`));
    return running;
  }

  function runCommand(command: ExportHookCommand): Promise<unknown> {
    const { controller } = need().exporter;
    try {
      switch (command) {
        case 'start':
          return controller.start(SMALL_SETTINGS);
        case 'cancel':
          return controller.cancel();
        case 'dispose':
          return controller.dispose();
      }
    } catch (error) {
      return Promise.resolve({ threw: textOf(error) });
    }
  }

  function callFromListener(
    moment: ExportMoment,
    command: ExportHookCommand,
    of: 'controller' | 'store' = 'controller',
  ): void {
    const current = need();
    let fired = false;
    const call = (): void => {
      if (fired || !atOrAfter(current.exporter.controller.getState(), moment)) return;
      fired = true;
      unsubscribe();
      listenerCalls.push({ command, answer: runCommand(command) });
    };
    const unsubscribe =
      of === 'controller'
        ? current.exporter.controller.subscribe(call)
        : current.session.store.subscribe(call);
    unsubscribers.push(unsubscribe);
  }

  function reached(moment: ExportMoment): Promise<ExportState> {
    const past = stateLog.find((entry) => atOrAfter(entry.state, moment));
    if (past !== undefined) return Promise.resolve(past.state);
    return new Promise((resolve) => reachWaiters.push({ moment, resolve }));
  }

  async function openOther(): Promise<void> {
    const current = need();
    const project = await buildExportProject('silent', {
      probe: (fixture) => probeStored(fixture, current.locations),
    });
    for (const asset of Object.values(project.assets)) {
      const place = asset.locations[ASSET_PLATFORM];
      if (place !== undefined) fingerprintOfLocation.set(place, asset.fingerprint);
    }
    const opened = await current.session.documents.newDocument(project, { discard: true });
    if (!opened.ok)
      throw new Error(`the other document did not open: ${JSON.stringify(opened.failure)}`);
  }

  function edit(): void {
    const { name, command } = playbackEdit('shorten');
    const answer = need().session.store.execute(name, command);
    if (!answer.ok) throw new Error(`the edit was refused: ${answer.refused}`);
    if (!answer.result.ok)
      throw new Error(`the edit was rejected: ${answer.result.rejection.code}`);
  }

  // --- disk and file ---
  async function files() {
    const finished = await listFolder(EXPORTS_FOLDER);
    const hidden = await listFolder(STAGED_FOLDER);
    return {
      finished,
      staged: hidden.filter((file) => STAGED_NAME.test(file.name)),
      other: hidden.filter((file) => !STAGED_NAME.test(file.name)),
    };
  }

  async function removeFiles(): Promise<void> {
    const { finished, staged, other } = await files();
    const root = await navigator.storage.getDirectory();
    for (const [folder, listed] of [
      [EXPORTS_FOLDER, finished],
      [STAGED_FOLDER, [...staged, ...other]],
    ] as const) {
      const directory = await root.getDirectoryHandle(folder, { create: true });
      for (const file of listed) await directory.removeEntry(file.name);
    }
  }

  async function read(
    location: string,
    want: Parameters<ExportHook['read']>[1] = {},
  ): Promise<ExportFileReport> {
    const file = await fileAt(location);
    const { readMovie } = await import('./media-fixtures/read-movie');
    const { result: probe } = await runProbe({ location, abort: 'none' });
    const reading = await readMovie(file, {
      ...(want.times === undefined ? {} : { times: want.times }),
      ...(want.points === undefined ? {} : { points: want.points }),
      ...(want.ranges === undefined ? {} : { ranges: want.ranges }),
    });
    return { bytes: file.size, mimeType: file.type, probe, ...reading };
  }

  async function previewColours(
    times: readonly Micros[],
    points: readonly PicturePoint[],
  ): Promise<readonly (readonly Rgb[])[]> {
    const capture = captureHook();
    if (capture === undefined) throw new Error('the playground has no engine view to capture');
    const rows: (readonly Rgb[])[] = [];
    for (const time of times) {
      const frame = await capture(time);
      rows.push(points.map((point) => meanColour(frame, point)));
    }
    return rows;
  }

  async function encoders(settings: ExportHookSettings = 'small') {
    const { box, frameRate, video, audio: sound } = settingsOf(settings);
    const aspect = armed?.project.canvas.aspect;
    const turned = aspect !== undefined && aspect.h > aspect.w;
    const checks: CodecCheck[] = [
      {
        id: 'export-video',
        kind: 'video-encode',
        codec: video.codecString,
        width: turned ? box.height : box.width,
        height: turned ? box.width : box.height,
        framerate: frameRate.num / frameRate.den,
        bitrate: video.bitrate,
      },
      {
        id: 'export-audio',
        kind: 'audio-encode',
        codec: sound.codecString,
        sampleRate: MIX_SAMPLE_RATE,
        channels: MIX_CHANNELS,
        bitrate: sound.bitrate,
      },
    ];
    const capabilities = await probeMediaCapabilities({ checks });
    return {
      h264: capabilities.webCodecs.videoEncoder
        ? (capabilities.checks[0]?.support ?? 'unknown')
        : ('unsupported' as const),
      aac: capabilities.webCodecs.audioEncoder
        ? (capabilities.checks[1]?.support ?? 'unknown')
        : ('unsupported' as const),
    };
  }

  // A sound's job is its preparation, a photo's is its probe (review B3).
  function holdJob(fingerprint: string): void {
    (need().fingerprints.includes(fingerprint) ? holds.sounds : holds.probes).add(fingerprint);
  }
  function failJob(fingerprint: string): void {
    (need().fingerprints.includes(fingerprint) ? faults.failSounds : faults.failProbes).add(
      fingerprint,
    );
  }

  function killWorker(): void {
    const worker = currentWorker;
    if (worker === undefined) throw new Error('no export worker has been started');
    worker.real.terminate();
    workerLog.push({ what: 'terminated', at: performance.now() });
    // A terminated worker fires no event; the page learns of a crash from its `error` event.
    worker.real.dispatchEvent(new ErrorEvent('error', { message: 'the hook ended the worker' }));
  }

  const hook: ExportHook = {
    arm,
    close,
    endPage,
    start,
    outcome,
    cancel: () => need().exporter.controller.cancel(),
    dispose: () => need().exporter.controller.dispose(),
    callFromListener,
    async listenerCalls() {
      return Promise.all(
        listenerCalls.map(async ({ command, answer }) => ({ command, answer: await answer })),
      );
    },
    edit,
    openOther,
    state: () => need().exporter.controller.getState(),
    stateLog: () => [...stateLog],
    reached,
    diagnostics: () => need().session.store.getState().diagnostics,
    playback: () => need().page.getState().status,
    files,
    removeFiles,
    read,
    previewColours,
    encoders,
    fileLog: () => fileLog.map((entry) => ({ ...entry })),
    lockLog: () => [...lockLog],
    workerLog: () => [...workerLog],
    jobLog: () => jobLog.map((entry) => ({ ...entry })),
    failOpen(code) {
      faults.open = code;
    },
    failWrite(n, code) {
      faults.write = { n, code };
    },
    failClose(code) {
      faults.close = code;
    },
    refuseLock() {
      faults.lock = true;
    },
    failJob,
    failWorkerStart() {
      faults.workerStart = true;
    },
    killWorker,
    silenceWorker() {
      if (currentWorker === undefined) throw new Error('no export worker has been started');
      currentWorker.silenced = true;
    },
    holdOpen() {
      holds.open = true;
    },
    holdJob,
    holdWrite(n) {
      holds.write = n;
    },
    holdClose() {
      holds.close = true;
    },
    holdAbort() {
      holds.abort = true;
    },
    held() {
      const first = unseen.shift();
      if (first !== undefined) return Promise.resolve(first);
      return new Promise((resolve) => seers.push(resolve));
    },
    letGo,
    useFaultyWorker(workerFaults) {
      faults.worker = workerFaults;
    },
  };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, export: hook };
}
