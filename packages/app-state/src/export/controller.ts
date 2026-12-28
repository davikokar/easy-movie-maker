import type { PreparedAudioSource } from '@moviemaker/audio';
import { MIX_CHANNELS, MIX_SAMPLE_RATE } from '@moviemaker/audio';
import { createCompiler } from '@moviemaker/core';
import type {
  Asset,
  AssetId,
  CompileMode,
  Diagnostic as PlanDiagnostic,
  EditPlan,
  Fingerprint,
  Micros,
  Project,
  ResolvedMedia,
} from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import { DEFAULT_MAX_DECODERS, probeMediaCapabilities } from '@moviemaker/media';
import type { CodecApis, CodecCheck, CodecSupport, MovieWriterSettings } from '@moviemaker/media';
import type {
  ExportedFile,
  ExportSink,
  ExportWriter,
  KeepAwake,
  KeepAwakeHold,
  PlatformFailure,
  PlatformResult,
  ProjectEntry,
} from '@moviemaker/platform';

import type { AppSession, SessionTimers } from '../session/session';
import { selectGestureActive } from '../store/selectors';
import type { Diagnostic } from '../store/state';
import { readWorkerMessage } from './export-protocol';
import type { ExportStartMessage, ExportWorker, ExportWorkerMessage } from './export-protocol';
import { exportFrameCount, exportSize, exportSoundFrames } from './export-settings';
import type { ExportSettings } from './export-settings';
import {
  listProblems,
  soundsToPrepare,
  startAssetCheck,
  startSoundPreparation,
} from './preparation';
import type {
  AssetCheck,
  SoundPreparation,
  SoundPreparationOutcome,
  SoundProgress,
} from './preparation';
import { createFrameProgress, createProgressThrottle } from './progress';
import type { FrameProgress, ProgressThrottle } from './progress';

/** The part of the session the controller uses. */
export type ExportSession<P> = Pick<AppSession<P>, 'store' | 'media'>;

export interface ExportControllerOptions<P> {
  readonly session: ExportSession<P>;
  /** The playback controller's resolver, asked here in mode `'export'`. */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  readonly exportSink: ExportSink;
  readonly keepAwake: KeepAwake;
  /** The app's reader of prepared sounds, such as `media`'s. The controller opens each sound it had
   *  prepared and closes it when the export has ended, so that the cache deletes none; it reads nothing. */
  readonly soundSource: PreparedAudioSource;
  /** Called once per export, when its encoding starts; the worker file is the app's (B7). */
  readonly startExportWorker: () => ExportWorker;
  /** For the time left, the progress throttle, and the watchdog. Required, as the playback
   *  controller's scheduler is: the controller reads no global. */
  readonly timers: SessionTimers;
}

/** Which export this is; the same object through all its states. */
export interface ExportRun {
  /** From 1, per controller; a refused `start` takes none, except one refused for `problems`. */
  readonly number: number;
  /** The project it was started from, which may no longer be the open one (Q5.106 (a)). */
  readonly project: { readonly opened: number; readonly name: string };
}

export type ExportState =
  | { readonly status: 'idle' }
  /** The encoders are asked and unknown assets are probed. */
  | { readonly status: 'checking'; readonly run: ExportRun }
  /** The sink is asked for a file; a dialog may be showing. */
  | { readonly status: 'opening'; readonly run: ExportRun }
  | {
      readonly status: 'preparing';
      readonly run: ExportRun;
      /** `fraction` is the current sound's own, 0 to 1. */
      readonly sounds: { readonly done: number; readonly total: number; readonly fraction: number };
      readonly awake: boolean;
    }
  | {
      readonly status: 'encoding';
      readonly run: ExportRun;
      /** `done`: frames the encoder has accepted. */
      readonly frames: { readonly done: number; readonly total: number };
      /** Undefined for the first 3 s and whenever it cannot be told. */
      readonly timeLeft: Micros | undefined;
      /** A keep-awake lock was granted; a hidden page may have lost it for a while. */
      readonly awake: boolean;
    }
  | { readonly status: 'finishing'; readonly run: ExportRun; readonly awake: boolean }
  /** Cleaning up after `cancel` or `dispose`. */
  | { readonly status: 'cancelling'; readonly run: ExportRun }
  | (ExportEnding & { readonly run: ExportRun });

export type ExportEnding =
  | { readonly status: 'done'; readonly file: ExportedFile }
  | { readonly status: 'cancelled' }
  | { readonly status: 'failed'; readonly failure: ExportFailure };

/** What the movie would lack. Codes and values only. */
export type ExportProblem =
  | Extract<PlanDiagnostic, { code: 'missing-asset' | 'unknown-preset' | 'beyond-source' }>
  | {
      readonly code: 'unreadable-asset';
      readonly severity: 'warning';
      readonly assetId: AssetId;
      readonly fingerprint: Fingerprint;
      /** `failed`: the probe failed, as for a deleted file; `changed`: another file is there now. */
      readonly reason: 'failed' | 'changed';
      readonly message: string;
    };

export type ExportFailureCode =
  | 'unsupported' // no encoder for the settings; normally found before the file is opened
  | 'no-space' // the disk is full
  | 'file-failed' // any other failure of the sink or its writer
  | 'sound-not-prepared' // a prepared-audio job failed, or its sound could not be opened (Q5.96)
  | 'sound-missing' // the mix lacked a sound that had been prepared (Q5.97)
  | 'picture-missing' // a photo or a video frame could not be drawn (Q5.98)
  | 'preset-failed' // a preset could not be drawn (Q5.98)
  | 'renderer-unavailable' // no WebGL2, or the size is beyond the graphics card's
  | 'render-failed'
  | 'context-lost' // Q5.99
  | 'encode-failed'
  | 'worker-failed' // it did not start, died, or sent what is not of the protocol
  | 'stalled'; // the watchdog (Q5.112)

export interface ExportFailure {
  readonly code: ExportFailureCode;
  /** For logs, never UI text. */
  readonly message: string;
  /** `unsupported`: which encoder. */
  readonly track?: 'video' | 'audio';
  /** `picture-missing`. */
  readonly assetId?: AssetId;
  /** `sound-not-prepared` and `sound-missing`: every sound known to have failed. */
  readonly fingerprints?: readonly Fingerprint[];
  /** `preset-failed`. */
  readonly presetId?: string;
  /** `no-space` and `file-failed`. */
  readonly platform?: PlatformFailure;
}

export type ExportRefusal =
  | 'busy' // an export runs, its cleaning up included
  | 'no-document'
  | 'empty' // duration 0
  | 'movie-too-long' // the plan says so
  | 'gesture-active' // an edit gesture is not finished
  | 'disposed'
  | 'problems'; // see `ExportProblem`; start again with `acceptProblems`

/** What `start` resolves with; it never rejects. */
export type ExportOutcome =
  | { readonly status: 'refused'; readonly reason: Exclude<ExportRefusal, 'problems'> }
  | {
      readonly status: 'refused';
      readonly reason: 'problems';
      readonly problems: readonly ExportProblem[];
    }
  | ExportEnding;

/** What `cancel` resolves with: how the export ended. `done`: the cancel came too late. */
export type ExportCancelAnswer = ExportEnding | { readonly status: 'not-running' };

export interface ExportStartOptions {
  /** Suggested to the sink. Default: the project file's name without its extension, or "Movie". */
  readonly name?: string;
  /** Export although problems are listed, and with a sound that cannot be prepared (Q5.96). */
  readonly acceptProblems?: boolean;
}

export interface ExportController {
  getState(): ExportState;
  /** Called from a microtask after a change, never inside a command. Answers the unsubscribe. */
  subscribe(listener: (state: ExportState, previous: ExportState) => void): () => void;
  /** Starts one export of the current revision. Settles once, with its ending; never rejects. Throws
   *  at once: `RangeError` for impossible settings, or what compiling the project threw. `checking` shows
   *  in `getState()` when it returns. */
  start(settings: ExportSettings, options?: ExportStartOptions): Promise<ExportOutcome>;
  /** Settles when all is cleaned up. A second call gets the same promise. */
  cancel(): Promise<ExportCancelAnswer>;
  /** Cancels, waits for the cleaning up, and ends the controller. Idempotent. Call it before the
   *  session's `close`. */
  dispose(): Promise<void>;
}

/** What the encoder check says about this movie; `audio` is undefined for a movie with no sound track. */
export interface EncoderAnswer {
  readonly video: CodecSupport;
  readonly audio: CodecSupport | undefined;
  /** What the frame source of the export worker gets as `maxDecoders`. */
  readonly maxDecoders: number;
}

/** What a test replaces; none of it is in the root. */
export interface ExportControllerInternals {
  /** Replaces the encoder check; the default asks `probeMediaCapabilities`. */
  readonly checkEncoders?: (movie: MovieWriterSettings) => Promise<EncoderAnswer>;
  /** The WebCodecs classes the default encoder check asks; absent: the page's own. */
  readonly codecs?: CodecApis;
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  readonly resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

interface Subscription {
  readonly listener: (state: ExportState, previous: ExportState) => void;
  active: boolean;
}

/** One export worker, from its making to its end; the page's view of it (WP6 to WP10). */
interface WorkerSide {
  readonly worker: ExportWorker;
  readonly frames: FrameProgress;
  readonly throttle: ProgressThrottle<undefined>;
  readonly frameCount: number;
  readonly soundFrames: number;
  /** Its last message, or an error, was met: nothing more is read from it (WP9). */
  over: boolean;
  terminated: boolean;
  stopSent: boolean;
  /** EN2 (2): the 2 s the worker has to answer `stop`. */
  stopTimer: unknown;
  frameDone: number;
  soundDone: number;
  finishing: boolean;
  /** The block the file is writing; the worker sends no other meanwhile. */
  openBlock: number | undefined;
  lastBlock: number;
  /** The end of the furthest block the file has taken (WP7). */
  furthest: number;
}

interface ActiveRun {
  readonly info: ExportRun;
  readonly plan: EditPlan;
  readonly assets: Project['assets'];
  readonly movie: MovieWriterSettings;
  readonly acceptProblems: boolean;
  /** What the sink is asked to suggest (CM6). */
  readonly fileName: string;
  readonly startAnswer: Deferred<ExportOutcome>;
  cancelAnswer: Deferred<ExportCancelAnswer> | undefined;
  /** Set once, by the first way out (EN1). */
  decided: boolean;
  /** What `decided` decided; the state becomes it when the clean-up is over. */
  ending: ExportEnding | undefined;
  /** The ending was reported. */
  finished: boolean;
  assetCheck: AssetCheck | undefined;
  /** What the check found unreadable and the user accepted (CH8). */
  unreadable: readonly Extract<ExportProblem, { code: 'unreadable-asset' }>[];
  /** From the last encoder answer, for the worker's frame source. */
  maxDecoders: number;
  preparation: SoundPreparation | undefined;
  soundThrottle: ProgressThrottle<SoundProgress> | undefined;
  /** Sounds that are accepted as silent (PS3) or as failed (PS5). */
  acceptedSounds: readonly Fingerprint[];
  worker: WorkerSide | undefined;
  /** `close()` was called and has not answered (EF6). */
  closing: boolean;
  /** The sink was asked and has not answered (EF3). */
  opening: boolean;
  /** The open file; undefined once aborted. */
  writer: ExportWriter | undefined;
  /** `abort()` was called and is waited for (EF9). */
  aborting: boolean;
  /** `abort()` was called at all; one call per file. */
  abortCalled: boolean;
  /** The 10 s that `abort()` and a `close()` still open are waited for together (EF7, EF9). */
  fileTimer: unknown;
  fileTimedOut: boolean;
  abortFailed: boolean;
  /** WD: the open wait, the last sign of life, and the frame count it had. */
  watch: Watch | undefined;
  lastSign: string;
  /** The keep-awake lock: asked, granted, refused, or given up (KH). */
  lock: 'none' | 'asking' | 'granted' | 'refused' | 'released';
  hold: KeepAwakeHold | undefined;
}

/** EF9: how long an `abort()` is waited for. Provisional. */
const ABORT_LIMIT_MS = 10_000;
/** EN2 (2): how long the worker has to send its last message after `stop`. Provisional. */
const WORKER_STOP_LIMIT_MS = 2_000;
/** WD4: the two waits of the watchdog; a firing later than the whole 60 s is a sleep. Provisional. */
const WATCH_WAIT_MS = 30_000;
const WATCH_SLEEP_MS = 60_000;

interface Watch {
  readonly handle: unknown;
  readonly due: number;
  readonly second: boolean;
}

/** A run whose ending was reported and whose promises wait for the next round (NM5 (4)). */
interface EndedRun {
  readonly run: ActiveRun;
  readonly outcome: ExportOutcome;
  readonly answer: ExportCancelAnswer;
}

const isPositiveSafe = (value: number): boolean => Number.isSafeInteger(value) && value > 0;
const isEvenPositiveSafe = (value: number): boolean => isPositiveSafe(value) && value % 2 === 0;

/** SZ1: impossible settings throw before anything else is looked at. */
function checkSettings(settings: ExportSettings): void {
  const { box, frameRate, video, audio } = settings;
  if (!isEvenPositiveSafe(box.width) || !isEvenPositiveSafe(box.height)) {
    throw new RangeError(
      `The box sides must be even positive integers, got ${box.width} x ${box.height}`,
    );
  }
  if (box.height > box.width) {
    throw new RangeError(`The box is given landscape, got ${box.width} x ${box.height}`);
  }
  if (!isPositiveSafe(frameRate.num) || !isPositiveSafe(frameRate.den)) {
    throw new RangeError(
      `The frame rate must have positive integer parts, got ${frameRate.num}/${frameRate.den}`,
    );
  }
  if (!isPositiveSafe(video.bitrate)) {
    throw new RangeError(`The video bitrate must be a positive integer, got ${video.bitrate}`);
  }
  if (video.codecString === '') throw new RangeError('The video codec string is empty');
  if (!isPositiveSafe(audio.bitrate)) {
    throw new RangeError(`The audio bitrate must be a positive integer, got ${audio.bitrate}`);
  }
  if (audio.codecString === '') throw new RangeError('The audio codec string is empty');
}

/** CM6: the project file's name without its last extension; "Movie" when there is none or it is blank. */
function defaultName(file: ProjectEntry | undefined): string {
  const name = file?.name ?? '';
  const dot = name.lastIndexOf('.');
  const stem = dot >= 0 ? name.slice(0, dot) : name;
  return stem.trim() === '' ? 'Movie' : stem;
}

function encoderChecks(movie: MovieWriterSettings): readonly CodecCheck[] {
  const { video, audio } = movie;
  const checks: CodecCheck[] = [
    {
      id: 'export-video',
      kind: 'video-encode',
      codec: video.codecString,
      width: video.width,
      height: video.height,
      framerate: video.frameRate.num / video.frameRate.den,
      bitrate: video.bitrate,
    },
  ];
  if (audio !== undefined) {
    checks.push({
      id: 'export-audio',
      kind: 'audio-encode',
      codec: audio.codecString,
      sampleRate: MIX_SAMPLE_RATE,
      channels: MIX_CHANNELS,
      bitrate: audio.bitrate,
    });
  }
  return checks;
}

// A missing WebCodecs class is a *no* (CH2); a check that failed or timed out stays `unknown` (CH3).
async function askBrowser(
  movie: MovieWriterSettings,
  codecs: CodecApis | undefined,
): Promise<EncoderAnswer> {
  const capabilities = await probeMediaCapabilities({
    checks: encoderChecks(movie),
    ...(codecs === undefined ? {} : { codecs }),
  });
  const [video, audio] = capabilities.checks;
  return {
    video: capabilities.webCodecs.videoEncoder ? (video?.support ?? 'unknown') : 'unsupported',
    audio:
      movie.audio === undefined
        ? undefined
        : capabilities.webCodecs.audioEncoder
          ? (audio?.support ?? 'unknown')
          : 'unsupported',
    maxDecoders: capabilities.maxDecoders,
  };
}

function unsupportedTrack(answer: EncoderAnswer): 'video' | 'audio' | undefined {
  if (answer.video === 'unsupported') return 'video';
  return answer.audio === 'unsupported' ? 'audio' : undefined;
}

const reasonOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export function createExportController<P>(options: ExportControllerOptions<P>): ExportController {
  return createExportControllerWith(options);
}

export function createExportControllerWith<P>(
  options: ExportControllerOptions<P>,
  internals: ExportControllerInternals = {},
): ExportController {
  const { store, media } = options.session;
  const { timers } = options;
  const compile = createCompiler({ resolveAsset: options.resolveAsset, isKnownPreset });
  const checkEncoders = internals.checkEncoders ?? ((movie) => askBrowser(movie, internals.codecs));

  const IDLE: ExportState = { status: 'idle' };
  let state: ExportState = IDLE;
  // The state the last round told, which is `previous` for the next one (NM6).
  let told: ExportState = IDLE;
  let active: ActiveRun | undefined;
  let nextNumber = 1;

  // NM1: one input at a time; what arrives meanwhile waits in the queue.
  let running = false;
  let starting = false;
  const queue: Array<() => void> = [];

  // NM4 to NM6: what a round tells, in the order it arose.
  let roundScheduled = false;
  const subscriptions: Subscription[] = [];
  const pendingDiagnostics: Diagnostic[] = [];
  const ended: EndedRun[] = [];

  let disposed = false;
  let disposing = false;
  let finished = false;
  let disposeAnswer: Deferred<void> | undefined;
  let queuedCancel: Deferred<ExportCancelAnswer> | undefined;

  // NM10: a listener's error comes in a later task.
  function raise(error: unknown): void {
    timers.setTimeout(() => {
      throw error;
    }, 0);
  }

  function scheduleRound(): void {
    if (roundScheduled || finished) return;
    roundScheduled = true;
    void Promise.resolve().then(round);
  }

  function round(): void {
    roundScheduled = false;
    if (finished) return;
    // (1) The state as it is now, and what this round will tell.
    const noted = state;
    const quiet = active === undefined;
    const closing = disposing && quiet;
    const settling = ended.splice(0);
    const listeners = [...subscriptions];
    const diagnostics = pendingDiagnostics.splice(0);
    // (2) Diagnostics, in the order they arose.
    for (const diagnostic of diagnostics) {
      try {
        store.reportDiagnostic(diagnostic);
      } catch (error) {
        raise(error);
      }
    }
    // (3) Listeners, in the order they subscribed.
    if (noted !== told) {
      const previous = told;
      told = noted;
      for (const subscription of listeners) {
        if (!subscription.active) continue;
        try {
          subscription.listener(noted, previous);
        } catch (error) {
          raise(error);
        }
      }
    }
    // (4) Promises: each run's `start`, then its `cancel`; then `dispose`.
    for (const { run, outcome, answer } of settling) {
      run.startAnswer.resolve(outcome);
      run.cancelAnswer?.resolve(answer);
    }
    if (closing) {
      finished = true;
      disposeAnswer?.resolve();
    }
  }

  function drain(): void {
    running = true;
    try {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        try {
          next();
        } catch (error) {
          raise(error);
        }
      }
    } finally {
      running = false;
    }
  }

  // An input from a port, the worker, or a timer: handled now, or when the one before it ends.
  function input(handle: () => void): void {
    queue.push(handle);
    if (!running) drain();
  }

  function refused(reason: Exclude<ExportRefusal, 'problems'>): Promise<ExportOutcome> {
    return Promise.resolve({ status: 'refused', reason });
  }

  function report(run: ActiveRun, outcome: ExportOutcome, answer: ExportCancelAnswer): void {
    run.finished = true;
    active = undefined;
    ended.push({ run, outcome, answer });
    scheduleRound();
  }

  // A diagnostic is told in the next round, in the order it arose (NM5 (2)).
  function diagnose(diagnostic: Diagnostic): void {
    if (finished) return;
    pendingDiagnostics.push(diagnostic);
    scheduleRound();
  }

  // EN1: the one way out. The first ending decided stays; the state becomes it when the clean-up is over.
  function decide(run: ActiveRun, ending: ExportEnding): void {
    if (run.decided) return;
    run.decided = true;
    run.ending = ending;
    stopWatch(run);
    // CM11: a job that throws when cancelled does not stop the clean-up.
    try {
      run.assetCheck?.cancel();
    } catch (error) {
      raise(error);
    }
    run.assetCheck = undefined;
    try {
      run.preparation?.cancel();
    } catch (error) {
      raise(error);
    }
    run.soundThrottle?.stop();
    run.worker?.throttle.stop();
    proceedCleanup(run);
  }

  function decideProblems(run: ActiveRun, problems: readonly ExportProblem[]): void {
    run.decided = true;
    run.assetCheck = undefined;
    state = IDLE;
    report(run, { status: 'refused', reason: 'problems', problems }, { status: 'not-running' });
  }

  function cancelRun(run: ActiveRun): Promise<ExportCancelAnswer> {
    if (run.cancelAnswer === undefined) {
      // CM8: a cancel that waits in the queue gets the promise it was already given.
      run.cancelAnswer = queuedCancel ?? deferred();
      queuedCancel = undefined;
    }
    if (!run.decided) {
      state = { status: 'cancelling', run: run.info };
      scheduleRound();
      decide(run, { status: 'cancelled' });
    }
    return run.cancelAnswer.promise;
  }

  // The clean-up, in the order of EN2 as far as it exists: the worker, the file, then the lock and the sounds,
  // then the ending. Called again by every answer it waits for.
  function proceedCleanup(run: ActiveRun): void {
    if (run.finished || run.opening) return;
    if (!stopWorker(run)) return;
    // EF7: a `close()` still open is waited for beside the `abort()`, which is called at once.
    if (run.writer !== undefined && !run.abortCalled) abortFile(run, run.writer);
    if (run.aborting || run.closing) return;
    run.writer = undefined;
    releaseLock(run);
    try {
      run.preparation?.close();
    } catch (error) {
      raise(error);
    }
    finishRun(run);
  }

  // EF9, EF7: `abort()` and a `close()` still open are waited for 10 s together; a late answer changes nothing.
  function abortFile(run: ActiveRun, writer: ExportWriter): void {
    run.abortCalled = true;
    run.aborting = true;
    run.fileTimer = timers.setTimeout(() => {
      input(() => {
        if (!run.aborting && !run.closing) return;
        run.fileTimedOut = true;
        run.aborting = false;
        run.closing = false;
        fileWaitOver(run);
      });
    }, ABORT_LIMIT_MS);
    const answered = (failed: boolean): void => {
      input(() => {
        if (!run.aborting) return;
        run.aborting = false;
        run.abortFailed = failed;
        fileWaitOver(run);
      });
    };
    let pending: Promise<void>;
    try {
      pending = writer.abort();
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    void pending.then(
      () => {
        answered(false);
      },
      () => {
        answered(true);
      },
    );
  }

  // Called after each answer the file's wait is given: the wait ends when none is open.
  function fileWaitOver(run: ActiveRun): void {
    if (run.aborting || run.closing) {
      proceedCleanup(run);
      return;
    }
    timers.clearTimeout(run.fileTimer);
    run.fileTimer = undefined;
    run.writer = undefined;
    // A file the close made whole is not left behind, whatever the abort said (EF7).
    if (run.fileTimedOut || (run.abortFailed && run.ending?.status !== 'done')) {
      diagnose({
        key: 'export:file-left',
        kind: 'export',
        code: 'file-left',
        message: `${run.info.project.name}: the file was not aborted in time and may be left behind`,
      });
    }
    proceedCleanup(run);
  }

  // KH3: an answer still open is not waited for; it is released when it comes.
  function releaseLock(run: ActiveRun): void {
    const { hold } = run;
    run.lock = 'released';
    run.hold = undefined;
    if (hold === undefined) return;
    try {
      hold.release();
    } catch (error) {
      raise(error);
    }
  }

  // DX3: a gap the user accepted is reported under its own key; a later report of the same key replaces it.
  function reportGap(
    run: ActiveRun,
    key: string,
    code: string,
    message: string,
    fingerprint?: Fingerprint,
  ): void {
    diagnose({
      key: `export:gap:${key}`,
      kind: 'export',
      code,
      message: `${run.info.project.name}: ${message}`,
      ...(fingerprint === undefined ? {} : { fingerprint }),
    });
  }

  // DX3: an unreadable asset that merely failed its probe is reported only if the worker really lacks it.
  function reportProblem(run: ActiveRun, problem: ExportProblem): void {
    switch (problem.code) {
      case 'missing-asset':
        reportGap(run, problem.assetId, problem.code, `asset ${problem.assetId} is missing`);
        return;
      case 'unknown-preset':
        reportGap(run, problem.presetId, problem.code, `preset ${problem.presetId} is unknown`);
        return;
      case 'beyond-source':
        reportGap(run, problem.clipId, problem.code, `clip ${problem.clipId} is beyond its source`);
        return;
      case 'unreadable-asset':
        if (problem.reason === 'changed') {
          reportGap(run, problem.assetId, problem.code, problem.message, problem.fingerprint);
        }
        return;
    }
  }

  function finishRun(run: ActiveRun): void {
    const { ending } = run;
    if (ending === undefined) return;
    if (ending.status === 'failed') {
      diagnose({
        key: 'export:failed',
        kind: 'export',
        code: ending.failure.code,
        message: `${run.info.project.name}: ${ending.failure.message}`,
      });
    }
    state = { ...ending, run: run.info };
    report(run, ending, ending);
  }

  function askEncoders(run: ActiveRun, attempt: 1 | 2): void {
    let pending: Promise<EncoderAnswer>;
    try {
      pending = checkEncoders(run.movie);
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    void pending
      .catch((): EncoderAnswer => ({
        video: 'unknown',
        audio: run.movie.audio === undefined ? undefined : 'unknown',
        maxDecoders: DEFAULT_MAX_DECODERS,
      }))
      .then((answer) => {
        input(() => {
          onEncoders(run, attempt, answer);
        });
      });
  }

  function onEncoders(run: ActiveRun, attempt: 1 | 2, answer: EncoderAnswer): void {
    if (active !== run || run.decided) return;
    run.maxDecoders = answer.maxDecoders;
    const track = unsupportedTrack(answer);
    if (track !== undefined) {
      decide(run, {
        status: 'failed',
        failure: {
          code: 'unsupported',
          message: `The browser has no ${track} encoder for these settings`,
          track,
        },
      });
      return;
    }
    // CH3: an answer that did not come is asked for once more.
    if (attempt === 1 && (answer.video === 'unknown' || answer.audio === 'unknown')) {
      askEncoders(run, 2);
      return;
    }
    startAssets(run);
  }

  function startAssets(run: ActiveRun): void {
    let check: AssetCheck;
    try {
      check = startAssetCheck({
        jobs: media,
        plan: run.plan,
        assets: run.assets,
        resolveAsset: options.resolveAsset,
      });
    } catch (error) {
      decide(run, {
        status: 'failed',
        failure: { code: 'worker-failed', message: `The asset check threw: ${reasonOf(error)}` },
      });
      return;
    }
    run.assetCheck = check;
    void check.outcome.then((outcome) => {
      input(() => {
        if (active !== run || run.decided || outcome.status !== 'checked') return;
        run.assetCheck = undefined;
        run.unreadable = outcome.unreadable;
        const problems = listProblems(run.plan, outcome.unreadable);
        if (problems.length > 0 && !run.acceptProblems) {
          decideProblems(run, problems);
          return;
        }
        for (const problem of problems) reportProblem(run, problem);
        startOpening(run);
      });
    });
  }

  // EF1: the file is asked for once, after the check and before the lock, the jobs, and the worker.
  function startOpening(run: ActiveRun): void {
    run.opening = true;
    state = { status: 'opening', run: run.info };
    scheduleRound();
    let pending: Promise<PlatformResult<ExportWriter>>;
    try {
      pending = options.exportSink.open({ suggestedName: run.fileName, mimeType: 'video/mp4' });
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    // EN6: a sink that breaks its contract has failed to open.
    void pending
      .catch((error: unknown): PlatformResult<ExportWriter> => ({
        ok: false,
        failure: { code: 'io-error', message: `The sink threw: ${reasonOf(error)}` },
      }))
      .then((result) => {
        input(() => {
          onOpened(run, result);
        });
      });
  }

  function onOpened(run: ActiveRun, result: PlatformResult<ExportWriter>): void {
    run.opening = false;
    if (result.ok) run.writer = result.value;
    // EF3: a cancel got here first; a writer that arrives is aborted, a failure changes nothing.
    if (run.decided) {
      proceedCleanup(run);
      return;
    }
    if (result.ok) {
      startPreparing(run);
      return;
    }
    const { failure } = result;
    if (failure.code === 'cancelled') {
      decide(run, { status: 'cancelled' });
      return;
    }
    decide(run, {
      status: 'failed',
      failure: {
        code: failure.code === 'no-space' ? 'no-space' : 'file-failed',
        message: `The file could not be opened (${failure.code}): ${failure.message}`,
        platform: failure,
      },
    });
  }

  // KH1: asked once, right after the file is open, without waiting for the answer.
  function askLock(run: ActiveRun): void {
    run.lock = 'asking';
    let pending: Promise<PlatformResult<KeepAwakeHold>>;
    try {
      pending = options.keepAwake.acquire();
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    // EN6: a lock that breaks its contract is a lock that was refused.
    void pending
      .catch((error: unknown): PlatformResult<KeepAwakeHold> => ({
        ok: false,
        failure: { code: 'io-error', message: `The lock threw: ${reasonOf(error)}` },
      }))
      .then((result) => {
        input(() => {
          onLock(run, result);
        });
      });
  }

  function onLock(run: ActiveRun, result: PlatformResult<KeepAwakeHold>): void {
    // KH3: the run is over with this step; a lock that comes now is released at once and changes nothing.
    if (run.lock !== 'asking') {
      if (!result.ok) return;
      try {
        result.value.release();
      } catch (error) {
        raise(error);
      }
      return;
    }
    if (result.ok) {
      run.lock = 'granted';
      run.hold = result.value;
    } else {
      run.lock = 'refused';
      // KH2: the run goes on without it.
      if (!run.decided) {
        diagnose({
          key: 'export:not-awake',
          kind: 'export',
          code: result.failure.code,
          message: `${run.info.project.name}: ${result.failure.message}`,
        });
      }
    }
    if (!run.decided) showAwake(run);
  }

  // KH1: `awake` turns true in the state when the lock is granted; the progress states carry it on.
  function showAwake(run: ActiveRun): void {
    const current = state;
    if (run.lock !== 'granted' || active !== run) return;
    if (
      (current.status === 'preparing' ||
        current.status === 'encoding' ||
        current.status === 'finishing') &&
      current.run === run.info
    ) {
      state = { ...current, awake: true };
      scheduleRound();
    }
  }

  // PS1 to PS7: the sounds are prepared one at a time, each kept open until the clean-up.
  function startPreparing(run: ActiveRun): void {
    const unreadable = new Set(run.unreadable.map((asset) => asset.fingerprint));
    const total = soundsToPrepare(run.plan, unreadable).length;
    if (total === 0) {
      startEncoding(run);
      return;
    }
    state = {
      status: 'preparing',
      run: run.info,
      sounds: { done: 0, total, fraction: 0 },
      awake: run.lock === 'granted',
    };
    scheduleRound();
    if (run.lock === 'none') askLock(run);
    run.soundThrottle = createProgressThrottle<SoundProgress>(timers, (progress) => {
      input(() => {
        showSounds(run, progress);
      });
    });
    const throttle = run.soundThrottle;
    const preparation = startSoundPreparation({
      jobs: media,
      soundSource: options.soundSource,
      plan: run.plan,
      unreadable,
      acceptProblems: run.acceptProblems,
      onProgress: (progress) => {
        throttle.offer(progress);
      },
      raise,
    });
    run.preparation = preparation;
    void preparation.outcome.then((outcome) => {
      input(() => {
        onPrepared(run, outcome);
      });
    });
  }

  function showSounds(run: ActiveRun, sounds: SoundProgress): void {
    if (active !== run || run.decided || state.status !== 'preparing') return;
    state = { ...state, sounds };
    scheduleRound();
  }

  function onPrepared(run: ActiveRun, outcome: SoundPreparationOutcome): void {
    if (active !== run || run.decided || outcome.status === 'cancelled') return;
    if (outcome.status === 'failed') {
      decide(run, {
        status: 'failed',
        failure: {
          code: 'sound-not-prepared',
          message: `A sound could not be prepared: ${outcome.message}`,
          fingerprints: outcome.fingerprints,
        },
      });
      return;
    }
    run.soundThrottle?.stop();
    run.acceptedSounds = [...outcome.silent, ...outcome.failed.map((sound) => sound.fingerprint)];
    for (const sound of outcome.failed) {
      reportGap(run, sound.fingerprint, 'sound-not-prepared', sound.message, sound.fingerprint);
    }
    startEncoding(run);
  }

  // WP6: the worker is made, listened to, and sent `start` in one go.
  function startEncoding(run: ActiveRun): void {
    const rate = run.movie.video.frameRate;
    const frameCount = exportFrameCount(run.plan.duration, rate);
    const soundFrames = run.movie.audio === undefined ? 0 : exportSoundFrames(run.plan.duration);
    const frames = createFrameProgress(timers, frameCount);
    state = { status: 'encoding', run: run.info, ...frames.read(), awake: run.lock === 'granted' };
    scheduleRound();
    if (run.lock === 'none') askLock(run);
    armWatch(run, false);
    const throttle = createProgressThrottle<undefined>(timers, () => {
      input(() => {
        showFrames(run);
      });
    });
    throttle.restart();

    let worker: ExportWorker;
    try {
      worker = options.startExportWorker();
    } catch (error) {
      decide(run, workerFailure(`The export worker could not be made: ${reasonOf(error)}`));
      return;
    }
    const side: WorkerSide = {
      worker,
      frames,
      throttle,
      frameCount,
      soundFrames,
      over: false,
      terminated: false,
      stopSent: false,
      stopTimer: undefined,
      frameDone: 0,
      soundDone: 0,
      finishing: false,
      openBlock: undefined,
      lastBlock: 0,
      furthest: 0,
    };
    run.worker = side;
    const startMessage: ExportStartMessage = {
      type: 'start',
      plan: run.plan,
      movie: run.movie,
      frameCount,
      soundFrames,
      maxDecoders: run.maxDecoders,
      accepted: {
        assetIds: run.unreadable.map((asset) => asset.assetId),
        fingerprints: [
          ...new Set([...run.unreadable.map((asset) => asset.fingerprint), ...run.acceptedSounds]),
        ],
      },
    };
    try {
      worker.addEventListener('message', (event) => {
        input(() => {
          onWorkerMessage(run, side, event.data);
        });
      });
      for (const kind of ['error', 'messageerror'] as const) {
        worker.addEventListener(kind, () => {
          input(() => {
            onWorkerBroke(
              run,
              side,
              `The export worker raised ${kind === 'error' ? 'an error' : 'a message that cannot be read'}`,
            );
          });
        });
      }
      worker.postMessage(startMessage);
    } catch (error) {
      onWorkerBroke(run, side, `The export worker could not be started: ${reasonOf(error)}`);
    }
  }

  // WD: two waits of 30 s, both started again by every sign of life (WD2, WD4).
  function armWatch(run: ActiveRun, second: boolean): void {
    if (run.watch !== undefined) timers.clearTimeout(run.watch.handle);
    const due = timers.now() + WATCH_WAIT_MS;
    const handle = timers.setTimeout(() => {
      input(() => {
        onWatch(run, handle);
      });
    }, WATCH_WAIT_MS);
    run.watch = { handle, due, second };
  }

  function stopWatch(run: ActiveRun): void {
    if (run.watch !== undefined) timers.clearTimeout(run.watch.handle);
    run.watch = undefined;
  }

  function sign(run: ActiveRun, what: string): void {
    run.lastSign = what;
    if (run.watch !== undefined) armWatch(run, false);
  }

  function onWatch(run: ActiveRun, handle: unknown): void {
    const watch = run.watch;
    if (watch === undefined || watch.handle !== handle || run.decided || run.finished) return;
    // WD4: a firing far later than it was due is a sleep; both waits begin again.
    if (timers.now() - watch.due > WATCH_SLEEP_MS) {
      armWatch(run, false);
      return;
    }
    if (!watch.second) {
      armWatch(run, true);
      return;
    }
    const frames = run.worker?.frameDone ?? 0;
    decide(run, {
      status: 'failed',
      failure: {
        code: 'stalled',
        message: `The export stalled: no sign of life for 60 s in the ${state.status} state (last sign: ${run.lastSign}, frames: ${frames})`,
      },
    });
  }

  function workerFailure(message: string): ExportEnding {
    return { status: 'failed', failure: { code: 'worker-failed', message } };
  }

  function showFrames(run: ActiveRun): void {
    const side = run.worker;
    if (side === undefined || active !== run || run.decided || state.status !== 'encoding') return;
    state = {
      status: 'encoding',
      run: run.info,
      ...side.frames.read(),
      awake: run.lock === 'granted',
    };
    scheduleRound();
  }

  // WP10: each worker is terminated once, before the file is closed or aborted.
  function endWorker(side: WorkerSide): void {
    side.over = true;
    timers.clearTimeout(side.stopTimer);
    side.stopTimer = undefined;
    if (side.terminated) return;
    side.terminated = true;
    try {
      side.worker.terminate();
    } catch (error) {
      raise(error);
    }
  }

  // EN2 (1), (2): the worker is sent `stop` and its last message waited for. True: nothing is left to wait for.
  function stopWorker(run: ActiveRun): boolean {
    const side = run.worker;
    if (side === undefined || side.terminated) return true;
    if (side.over) {
      endWorker(side);
      return true;
    }
    if (!side.stopSent) {
      side.stopSent = true;
      try {
        side.worker.postMessage({ type: 'stop' });
      } catch {
        endWorker(side);
        return true;
      }
      side.stopTimer = timers.setTimeout(() => {
        input(() => {
          if (side.terminated) return;
          endWorker(side);
          proceedCleanup(run);
        });
      }, WORKER_STOP_LIMIT_MS);
    }
    return false;
  }

  // WP8: a worker that breaks is terminated at once and the export fails.
  function onWorkerBroke(run: ActiveRun, side: WorkerSide, message: string): void {
    if (run.worker !== side || side.over || active !== run) return;
    endWorker(side);
    if (run.decided) proceedCleanup(run);
    else decide(run, workerFailure(message));
  }

  // WP7: a message the page does not expect ends the export; the worker is stopped.
  function outOfPlace(run: ActiveRun, what: string): void {
    decide(run, workerFailure(`The export worker sent a message out of place: ${what}`));
  }

  function onWorkerMessage(run: ActiveRun, side: WorkerSide, data: unknown): void {
    if (run.worker !== side || side.over || active !== run) return;
    const message = readWorkerMessage(data);
    const last =
      message?.type === 'finished' || message?.type === 'failed' || message?.type === 'stopped';
    // WP9: while the page waits for a stop, only the last message counts.
    if (run.decided) {
      if (last) {
        endWorker(side);
        proceedCleanup(run);
      }
      return;
    }
    if (message === undefined) {
      outOfPlace(run, 'it is not of the protocol');
      return;
    }
    handleMessage(run, side, message);
  }

  function handleMessage(run: ActiveRun, side: WorkerSide, message: ExportWorkerMessage): void {
    switch (message.type) {
      case 'sound':
        if (message.done < side.soundDone || message.done > side.soundFrames) {
          outOfPlace(run, `sound count ${message.done}`);
          return;
        }
        side.soundDone = message.done;
        sign(run, 'sound');
        return;
      case 'frame':
        if (message.done < side.frameDone || message.done > side.frameCount) {
          outOfPlace(run, `frame count ${message.done}`);
          return;
        }
        side.frameDone = message.done;
        sign(run, 'frame');
        if (side.frames.note(message.done)) side.throttle.offer(undefined);
        return;
      case 'gap':
        if (message.gap.kind === 'picture') {
          reportGap(
            run,
            message.gap.assetId,
            'picture-missing',
            `a picture could not be drawn (${message.gap.reason})`,
          );
        } else {
          const { fingerprint, code, message: reason } = message.gap;
          reportGap(run, fingerprint, 'sound-missing', `${code}: ${reason}`, fingerprint);
        }
        return;
      case 'finishing':
        if (side.finishing || side.frameDone !== side.frameCount) {
          outOfPlace(run, 'finishing');
          return;
        }
        side.finishing = true;
        sign(run, 'finishing');
        side.throttle.stop();
        state = { status: 'finishing', run: run.info, awake: run.lock === 'granted' };
        scheduleRound();
        return;
      case 'block':
        if (side.openBlock !== undefined || message.id !== side.lastBlock + 1) {
          outOfPlace(run, `block ${message.id}`);
          return;
        }
        sign(run, 'block');
        writeBlock(run, side, message);
        return;
      case 'finished':
        if (!side.finishing || side.openBlock !== undefined || message.bytes !== side.furthest) {
          endWorker(side);
          outOfPlace(run, `finished with ${message.bytes} bytes`);
          return;
        }
        endWorker(side);
        sign(run, 'finished');
        closeFile(run);
        return;
      case 'failed':
        endWorker(side);
        decide(run, { status: 'failed', failure: message.failure });
        return;
      case 'stopped':
        endWorker(side);
        outOfPlace(run, 'stopped');
    }
  }

  function post(run: ActiveRun, side: WorkerSide, message: unknown): void {
    try {
      side.worker.postMessage(message);
    } catch (error) {
      onWorkerBroke(run, side, `The export worker could not be sent a message: ${reasonOf(error)}`);
    }
  }

  function fileFailure(what: string, failure: PlatformFailure): ExportEnding {
    return {
      status: 'failed',
      failure: {
        code: failure.code === 'no-space' ? 'no-space' : 'file-failed',
        message: `${what} (${failure.code}): ${failure.message}`,
        platform: failure,
      },
    };
  }

  // EF4: one write at a time, all of a block's bytes at its position; `written` after the answer.
  function writeBlock(
    run: ActiveRun,
    side: WorkerSide,
    block: Extract<ExportWorkerMessage, { type: 'block' }>,
  ): void {
    side.openBlock = block.id;
    side.lastBlock = block.id;
    const bytes = new Uint8Array(block.bytes);
    let pending: Promise<PlatformResult<undefined>>;
    try {
      pending =
        run.writer === undefined
          ? Promise.reject(new Error('there is no open file'))
          : run.writer.write(block.position, bytes);
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    // EN6: a writer that breaks its contract has failed to write.
    void pending
      .catch((error: unknown): PlatformResult<undefined> => ({
        ok: false,
        failure: { code: 'io-error', message: `The writer threw: ${reasonOf(error)}` },
      }))
      .then((result) => {
        input(() => {
          onWritten(run, side, block.id, block.position + bytes.byteLength, result);
        });
      });
  }

  function onWritten(
    run: ActiveRun,
    side: WorkerSide,
    id: number,
    end: number,
    result: PlatformResult<undefined>,
  ): void {
    if (side.openBlock === id) side.openBlock = undefined;
    // EF4: after the ending was decided, a write's answer is ignored.
    if (active !== run || run.decided) return;
    if (result.ok) {
      side.furthest = Math.max(side.furthest, end);
      sign(run, 'written');
      post(run, side, { type: 'written', id, ok: true });
      return;
    }
    // EF5: the worker is told first; a worker that cannot be told does not change the ending (EN1).
    try {
      side.worker.postMessage({ type: 'written', id, ok: false });
    } catch {
      // The clean-up stops the worker, or ends it when it cannot be reached.
    }
    decide(run, fileFailure('A block could not be written', result.failure));
  }

  // EF6: `close()` once, after `finished`, with every write answered ok and the worker ended.
  function closeFile(run: ActiveRun): void {
    const { writer } = run;
    if (writer === undefined) {
      decide(run, workerFailure('The file was gone when the movie was finished'));
      return;
    }
    run.closing = true;
    let pending: Promise<PlatformResult<ExportedFile>>;
    try {
      pending = writer.close();
    } catch (error) {
      pending = Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
    void pending
      .catch((error: unknown): PlatformResult<ExportedFile> => ({
        ok: false,
        failure: { code: 'io-error', message: `The writer threw: ${reasonOf(error)}` },
      }))
      .then((result) => {
        input(() => {
          onClosed(run, result);
        });
      });
  }

  function onClosed(run: ActiveRun, result: PlatformResult<ExportedFile>): void {
    // A answer that came after the wait was given up changes nothing (EF9).
    if (!run.closing) return;
    run.closing = false;
    if (result.ok) {
      // Only its ok makes `done`; a cancel or the watchdog that came first loses to the whole file (EF7, WD5).
      run.writer = undefined;
      if (!run.decided) decide(run, { status: 'done', file: result.value });
      else {
        const { ending } = run;
        if (
          ending?.status === 'cancelled' ||
          (ending?.status === 'failed' && ending.failure.code === 'stalled')
        ) {
          run.ending = { status: 'done', file: result.value };
        }
        fileWaitOver(run);
      }
      return;
    }
    if (run.decided) fileWaitOver(run);
    else decide(run, fileFailure('The file could not be finished', result.failure));
  }

  function start(
    settings: ExportSettings,
    startOptions: ExportStartOptions = {},
  ): Promise<ExportOutcome> {
    checkSettings(settings);
    if (disposed) return refused('disposed');
    if (active !== undefined || starting) return refused('busy');
    const document = store.getState().document;
    if (document === undefined) return refused('no-document');
    if (selectGestureActive(store.getState())) return refused('gesture-active');

    const outer = running;
    running = true;
    starting = true;
    let answer: Promise<ExportOutcome>;
    try {
      const plan = compile(document.revision, 'export');
      // A plan that is too long has duration 0 too; it is `movie-too-long`, not `empty`.
      if (plan.diagnostics.some((diagnostic) => diagnostic.code === 'movie-too-long')) {
        answer = refused('movie-too-long');
      } else if (plan.duration === 0) {
        answer = refused('empty');
      } else {
        const size = exportSize(plan.canvas.aspect, settings.box);
        const info: ExportRun = {
          number: nextNumber,
          project: { opened: document.opened, name: defaultName(document.file) },
        };
        nextNumber += 1;
        const run: ActiveRun = {
          info,
          plan,
          assets: document.revision.assets,
          movie: {
            container: 'mp4',
            video: {
              codec: 'h264',
              codecString: settings.video.codecString,
              width: size.width,
              height: size.height,
              frameRate: settings.frameRate,
              bitrate: settings.video.bitrate,
            },
            // SZ6: a sound track when the plan has any audio segment, silent or not.
            ...(plan.audio.length > 0
              ? {
                  audio: {
                    codec: 'aac' as const,
                    codecString: settings.audio.codecString,
                    bitrate: settings.audio.bitrate,
                  },
                }
              : {}),
          },
          acceptProblems: startOptions.acceptProblems === true,
          fileName:
            startOptions.name !== undefined && startOptions.name.trim() !== ''
              ? startOptions.name
              : info.project.name,
          startAnswer: deferred(),
          cancelAnswer: undefined,
          decided: false,
          ending: undefined,
          finished: false,
          assetCheck: undefined,
          unreadable: [],
          maxDecoders: DEFAULT_MAX_DECODERS,
          preparation: undefined,
          soundThrottle: undefined,
          acceptedSounds: [],
          worker: undefined,
          closing: false,
          opening: false,
          writer: undefined,
          aborting: false,
          abortCalled: false,
          fileTimer: undefined,
          fileTimedOut: false,
          abortFailed: false,
          watch: undefined,
          lastSign: 'none',
          lock: 'none',
          hold: undefined,
        };
        active = run;
        state = { status: 'checking', run: info };
        scheduleRound();
        askEncoders(run, 1);
        answer = run.startAnswer.promise;
      }
    } finally {
      starting = false;
      running = outer;
      if (!outer) drain();
    }
    return answer;
  }

  function cancel(): Promise<ExportCancelAnswer> {
    if (!running) return cancelNow();
    if (queuedCancel === undefined) {
      const answered = active?.cancelAnswer;
      if (answered !== undefined) return answered.promise;
      const waiting = deferred<ExportCancelAnswer>();
      queuedCancel = waiting;
      input(() => {
        // A run took this promise as its own while the cancel waited.
        if (queuedCancel !== waiting) return;
        queuedCancel = undefined;
        const run = active;
        if (run === undefined) {
          waiting.resolve({ status: 'not-running' });
        } else if (run.cancelAnswer === undefined) {
          // CM8: a later cancel gets this same promise.
          run.cancelAnswer = waiting;
          void cancelRun(run);
        } else {
          void cancelRun(run).then(waiting.resolve);
        }
      });
    }
    return queuedCancel.promise;
  }

  // NM1: a command called directly is an input too: what its ports answer meanwhile waits in the queue.
  function direct<T>(act: () => T): T {
    const outer = running;
    running = true;
    try {
      return act();
    } finally {
      running = outer;
      if (!outer) drain();
    }
  }

  function cancelNow(): Promise<ExportCancelAnswer> {
    return direct(() => {
      if (active === undefined)
        return Promise.resolve<ExportCancelAnswer>({ status: 'not-running' });
      return cancelRun(active);
    });
  }

  function dispose(): Promise<void> {
    if (disposeAnswer !== undefined) return disposeAnswer.promise;
    const answer = deferred<void>();
    disposeAnswer = answer;
    disposed = true;
    const act = (): void => {
      disposing = true;
      if (active !== undefined) void cancelRun(active);
      scheduleRound();
    };
    if (running) input(act);
    else direct(act);
    return answer.promise;
  }

  return {
    getState: () => state,
    subscribe(listener) {
      if (finished) return () => undefined;
      const subscription: Subscription = { listener, active: true };
      subscriptions.push(subscription);
      return () => {
        subscription.active = false;
        const at = subscriptions.indexOf(subscription);
        if (at >= 0) subscriptions.splice(at, 1);
      };
    },
    start,
    cancel,
    dispose,
  };
}
