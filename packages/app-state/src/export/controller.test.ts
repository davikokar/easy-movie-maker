import type { PreparedAudio, PreparedAudioResult, PreparedAudioSource } from '@moviemaker/audio';
import { asAssetId, asClipId } from '@moviemaker/core';
import type {
  Asset,
  AssetId,
  CommandResult,
  CompileMode,
  Fingerprint,
  PhotoAsset,
  Project,
  ReadOnlyReason,
  VideoAsset,
  VisualClip,
} from '@moviemaker/core';
import type { FrameRendererResult } from '@moviemaker/engine';
import type {
  CodecApis,
  MovieBlockSink,
  MovieWriter,
  MovieWriterResult,
  MovieWriterSettings,
  ProbedAsset,
} from '@moviemaker/media';
import type {
  ExportedFile,
  ExportRequest,
  ExportSink,
  ExportWriter,
  KeepAwake,
  KeepAwakeHold,
  PlatformFailure,
  PlatformResult,
} from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import { describe, expect, it } from 'vitest';

import type { MediaJob, MediaJobAnswer, MediaJobOptions, MediaJobs } from '../session/media-jobs';
import type { SessionTimers } from '../session/session';
import type { Diagnostic } from '../store/state';
import { createAppStateStore } from '../store/store';
import { createExportControllerWith } from './controller';
import type { EncoderAnswer, ExportFailureCode, ExportOutcome, ExportState } from './controller';
import type { ExportStartMessage, ExportWorker } from './export-protocol';
import { EXPORT_SETTINGS_1080P } from './export-settings';
import type { ExportSettings } from './export-settings';
import { startExportWorkerWith } from './export-worker';
import type { ExportWorkerPort } from './export-worker';

const S = 1_000_000;
const SETTINGS = EXPORT_SETTINGS_1080P;

interface Profile {
  readonly tag: string;
}

const fp = (letter: string): Fingerprint => `fp1-1000-${letter.repeat(64)}`;

// Lets every promise the controller waits on settle, rounds included.
async function flush(): Promise<void> {
  for (let turn = 0; turn < 60; turn += 1) await Promise.resolve();
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(error: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}

// ---- The projects ----

const AUDIO_STREAM = { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 };

function photoAsset(id: string, letter: string, location: string | undefined): PhotoAsset {
  return {
    id: asAssetId(id),
    fingerprint: fp(letter),
    fileName: `${id}.jpg`,
    locations: location === undefined ? { macos: `/media/${id}.jpg` } : { windows: location },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

const PHOTO = photoAsset('photo-1', 'a', 'C:\\media\\photo-1.jpg');
const PHOTO_GONE = photoAsset('photo-gone', 'g', undefined);

const VIDEO: VideoAsset = {
  id: asAssetId('video-1'),
  fingerprint: fp('v'),
  fileName: 'video-1.mp4',
  locations: { windows: 'C:\\media\\video-1.mp4' },
  kind: 'video',
  metadata: {
    mimeType: 'video/mp4',
    duration: 10 * S,
    width: 1920,
    height: 1080,
    rotation: 0,
    videoCodec: 'avc1.640028',
    audio: AUDIO_STREAM,
  },
};

function photoClip(id: string, asset: Asset, duration = 4 * S, transition?: number): VisualClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asset.id,
    duration,
    rotation: 0,
    effects: [],
    ...(transition === undefined
      ? {}
      : { transitionIn: { id: 'transition.crossfade@1', duration: transition } }),
  } as VisualClip;
}

function videoClip(id: string, asset: Asset): VisualClip {
  return {
    kind: 'video',
    id: asClipId(id),
    assetId: asset.id,
    in: 0,
    out: 4 * S,
    speed: 1,
    pitch: 'preserve',
    audioEnabled: true,
    volume: 1,
    audioFadeIn: 'none',
    audioFadeOut: 'none',
    rotation: 0,
    effects: [],
  };
}

function projectOf(assets: readonly Asset[], sequence: readonly VisualClip[]): Project {
  return {
    schemaVersion: 1,
    id: 'project-export-controller-tests',
    name: 'Export controller tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])) as Record<AssetId, Asset>,
    sequence,
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

const PHOTOS = projectOf([PHOTO], [photoClip('clip-1', PHOTO), photoClip('clip-2', PHOTO)]);
const WITH_SOUND = projectOf(
  [PHOTO, VIDEO],
  [photoClip('clip-1', PHOTO), videoClip('clip-2', VIDEO)],
);
const EMPTY = projectOf([PHOTO], []);
const MISSING = projectOf([PHOTO_GONE], [photoClip('clip-1', PHOTO_GONE)]);
// A clamped transition lengthens the movie beyond the safe range: the plan is empty with `movie-too-long`.
const TOO_LONG = projectOf(
  [PHOTO],
  [
    photoClip('clip-1', PHOTO, S),
    photoClip('clip-2', PHOTO, Number.MAX_SAFE_INTEGER - 99_999, 950_000),
  ],
);

const READ_ONLY: ReadOnlyReason = {
  code: 'newer-schema-version',
  fileVersion: 2,
  supportedVersion: 1,
};

function probed(fingerprint: Fingerprint): MediaJobAnswer<'probe'> {
  const value: ProbedAsset = {
    fingerprint,
    size: 1000,
    media: { kind: 'photo', metadata: PHOTO.metadata },
    diagnostics: [],
  };
  return { status: 'done', output: { ok: true, value } };
}

// ---- The fakes ----

interface FakeTimers extends SessionTimers {
  advance(ms: number): void;
  pending(): number;
}

function fakeTimers(): FakeTimers {
  let now = 0;
  let nextHandle = 1;
  const timeouts = new Map<number, { readonly due: number; readonly run: () => void }>();
  return {
    now: () => now,
    setTimeout(callback, ms) {
      const handle = nextHandle++;
      timeouts.set(handle, { due: now + ms, run: callback });
      return handle;
    },
    clearTimeout(handle) {
      timeouts.delete(handle as number);
    },
    advance(ms) {
      now += ms;
      for (const [handle, timeout] of [...timeouts].sort((a, b) => a[1].due - b[1].due)) {
        if (timeout.due > now || !timeouts.delete(handle)) continue;
        timeout.run();
      }
    },
    pending: () => timeouts.size,
  };
}

interface FakeProbe {
  readonly location: string;
  readonly priority: MediaJobOptions['priority'];
  cancelled: boolean;
  answered: boolean;
  settle(answer: MediaJobAnswer<'probe'>): void;
}

interface FakeEncoderCall {
  readonly movie: MovieWriterSettings;
  answer(answer: EncoderAnswer): void;
}

interface FakeSinkCall {
  readonly request: ExportRequest;
  answer(result: PlatformResult<ExportWriter>): void;
  reject(error: unknown): void;
}

interface FakeLockCall {
  released: number;
  answer(result: PlatformResult<KeepAwakeHold>): void;
  grant(): void;
  reject(error: unknown): void;
}

/** `abort`: how a writer's abort answers; `silent` never does. A write and the close answer as their mode says. */
interface FakeWriter extends ExportWriter {
  readonly abortCalls: number[];
  readonly writes: number[];
  readonly writtenBytes: number[];
  closeCalls: number;
  writeMode: 'ok' | 'held' | PlatformFailure | 'throws' | 'rejects';
  closeMode: 'ok' | 'held' | PlatformFailure | 'throws' | 'rejects';
  readonly writeAnswers: Array<Deferred<PlatformResult<undefined>>>;
  readonly closeAnswer: Deferred<PlatformResult<ExportedFile>>;
  abortAnswer: Deferred<undefined>;
}

const FILE: ExportedFile = { location: 'movies/Movie.mp4', displayName: 'Movie.mp4' };

function fakeWriter(abort: 'ok' | 'silent', log: string[]): FakeWriter {
  const abortAnswer = deferred<undefined>();
  const abortCalls: number[] = [];
  const writes: number[] = [];
  const closeAnswer = deferred<PlatformResult<ExportedFile>>();
  const writer: FakeWriter = {
    abortCalls,
    writes,
    writtenBytes: [],
    closeCalls: 0,
    writeMode: 'ok',
    closeMode: 'ok',
    writeAnswers: [],
    closeAnswer,
    abortAnswer,
    write(position, data) {
      writes.push(position);
      writer.writtenBytes.push(data.byteLength);
      log.push(`writer.write ${position}`);
      if (writer.writeMode === 'throws') throw new Error('write broke');
      if (writer.writeMode === 'rejects') return Promise.reject(new Error('write broke'));
      if (writer.writeMode === 'ok') return Promise.resolve({ ok: true, value: undefined });
      if (writer.writeMode !== 'held') {
        return Promise.resolve({ ok: false, failure: writer.writeMode });
      }
      const answer = deferred<PlatformResult<undefined>>();
      writer.writeAnswers.push(answer);
      return answer.promise;
    },
    close() {
      writer.closeCalls += 1;
      log.push('writer.close');
      if (writer.closeMode === 'throws') throw new Error('close broke');
      if (writer.closeMode === 'rejects') return Promise.reject(new Error('close broke'));
      if (writer.closeMode === 'ok') return Promise.resolve({ ok: true, value: FILE });
      if (writer.closeMode !== 'held') {
        return Promise.resolve({ ok: false, failure: writer.closeMode });
      }
      return closeAnswer.promise;
    },
    abort() {
      abortCalls.push(abortCalls.length);
      log.push('writer.abort');
      if (abort === 'ok') abortAnswer.resolve(undefined);
      return abortAnswer.promise;
    },
  };
  return writer;
}

interface FakeWorker extends ExportWorker {
  readonly sent: unknown[];
  terminated: number;
  /** How many listeners it had when it was sent `start`. */
  listenersAtStart: number | undefined;
  /** What a `stop` is answered with: `stopped` in a microtask, or nothing. */
  stopMode: 'answers' | 'silent';
  emit(data: unknown): void;
  emitError(): void;
  emitMessageError(): void;
}

type WorkerListener = (event: { data?: unknown }) => void;

function fakeWorker(
  log: string[],
  postThrows: () => boolean,
  hooks: { onPost?: (type: string) => void },
): FakeWorker {
  const listeners: Record<'message' | 'error' | 'messageerror', WorkerListener[]> = {
    message: [],
    error: [],
    messageerror: [],
  };
  const worker: FakeWorker = {
    sent: [],
    terminated: 0,
    listenersAtStart: undefined,
    stopMode: 'answers',
    postMessage(message) {
      const type = (message as { readonly type?: unknown } | null)?.type;
      log.push(`worker.post ${String(type)}`);
      hooks.onPost?.(String(type));
      if (postThrows()) throw new Error('post broke');
      worker.sent.push(message);
      if (type === 'start') {
        worker.listenersAtStart =
          listeners.message.length + listeners.error.length + listeners.messageerror.length;
      }
      if (type === 'stop' && worker.stopMode === 'answers') {
        void Promise.resolve().then(() => {
          if (worker.terminated === 0) worker.emit({ type: 'stopped' });
        });
      }
    },
    addEventListener(type, listener) {
      listeners[type].push(listener);
    },
    terminate() {
      worker.terminated += 1;
      log.push('worker.terminate');
    },
    emit(data) {
      for (const listener of listeners.message) listener({ data });
    },
    emitError() {
      for (const listener of listeners.error) listener({});
    },
    emitMessageError() {
      for (const listener of listeners.messageerror) listener({});
    },
  };
  return worker;
}

interface FakePrepare {
  readonly fingerprint: Fingerprint;
  readonly priority: MediaJobOptions['priority'];
  cancelled: boolean;
  settle(answer: MediaJobAnswer<'prepared-audio'>): void;
  progress(fraction: number): void;
}

interface FakeSoundOpen {
  readonly fingerprint: Fingerprint;
  closes: number;
  failed: boolean;
  settle(): void;
  fail(): void;
}

const PREPARED: MediaJobAnswer<'prepared-audio'> = {
  status: 'done',
  output: { audio: 'prepared', location: 'opfs:cache/pcm1-x', frames: 48_000, cached: false },
};

interface WorldOptions {
  readonly project?: Project | undefined;
  readonly open?: boolean;
  readonly readOnly?: ReadOnlyReason;
  readonly file?: { readonly name: string };
  /** `held`: the test answers each encoder question; `codecs`: the default check over these classes. */
  readonly encoders?: 'ready' | 'held';
  readonly codecs?: CodecApis;
  /** The assets the session is taken to have probed already; default: all of them. */
  readonly probing?: boolean;
  /** Makes the worker in place of the fake one (T114's joined ports). */
  readonly startWorker?: () => ExportWorker;
}

function createWorld(options: WorldOptions = {}) {
  const log: string[] = [];
  const diagnostics: Diagnostic[] = [];
  const probes: FakeProbe[] = [];
  const encoderCalls: FakeEncoderCall[] = [];
  const resolveCalls: Array<{ readonly id: AssetId; readonly mode: CompileMode }> = [];
  const switches = {
    resolveFails: false,
    openThrows: 'no' as 'no' | 'throw',
    acquireThrows: false,
    workerThrows: false,
    postThrows: false,
    stopMode: 'answers' as 'answers' | 'silent',
    soundMode: 'open' as 'open' | 'held' | 'throws' | 'rejects',
    soundCloseThrows: undefined as string | undefined,
    probeMode: 'ok' as 'ok' | 'throws' | 'rejects',
    prepareMode: 'ok' as 'ok' | 'throws' | 'rejects',
    terminateThrows: false,
  };
  const prepares: FakePrepare[] = [];
  const soundOpens: FakeSoundOpen[] = [];
  const workers: FakeWorker[] = [];
  const storeSubscriptions = { count: 0 };
  // What a port does when it is called: a test makes it call a command from inside.
  const hooks: {
    onResolve?: () => void;
    onEncoders?: () => void;
    onProbe?: () => void;
    onSinkOpen?: () => void;
    onPrepare?: () => void;
    onStartWorker?: () => void;
    onPost?: (type: string) => void;
  } = {};
  const timers = fakeTimers();
  const store = createAppStateStore<Profile>();
  const project = options.project ?? PHOTOS;
  if (options.open !== false) {
    store.setDocument({
      project,
      ...(options.readOnly === undefined ? {} : { readOnly: options.readOnly }),
      file:
        options.file === undefined
          ? undefined
          : { location: `projects/${options.file.name}`, name: options.file.name, modified: 1 },
      clean: true,
    });
  }
  const known = new Map<Fingerprint, string>();
  if (options.probing !== true) {
    for (const asset of Object.values(project.assets)) {
      const location = asset.locations.windows;
      if (location !== undefined) known.set(asset.fingerprint, location);
    }
  }

  const media: MediaJobs = {
    location: (fingerprint) => known.get(fingerprint),
    probe(location, jobOptions) {
      log.push(`probe ${location}`);
      hooks.onProbe?.();
      if (switches.probeMode === 'throws') throw new Error('probe broke');
      const answer = deferred<MediaJobAnswer<'probe'>>();
      const entry: FakeProbe = {
        location,
        priority: jobOptions?.priority,
        cancelled: false,
        answered: false,
        settle(result) {
          entry.answered = true;
          answer.resolve(result);
        },
      };
      probes.push(entry);
      if (switches.probeMode === 'rejects') {
        entry.answered = true;
        answer.reject(new Error('probe broke'));
      }
      return {
        outcome: answer.promise,
        cancel() {
          entry.cancelled = true;
          log.push(`probe cancelled ${location}`);
        },
      } satisfies MediaJob<'probe'>;
    },
    thumbnail() {
      throw new Error('the controller must not ask for a thumbnail');
    },
    prepareAudio(fingerprint, jobOptions) {
      log.push(`prepare ${fingerprint.slice(-1)}`);
      hooks.onPrepare?.();
      if (switches.prepareMode === 'throws') throw new Error('job broke');
      const answer = deferred<MediaJobAnswer<'prepared-audio'>>();
      if (switches.prepareMode === 'rejects') answer.reject(new Error('job broke'));
      const entry: FakePrepare = {
        fingerprint,
        priority: jobOptions?.priority,
        cancelled: false,
        settle: answer.resolve,
        progress: (fraction) => jobOptions?.onProgress?.(fraction),
      };
      prepares.push(entry);
      return {
        outcome: answer.promise,
        cancel() {
          entry.cancelled = true;
          log.push(`prepare cancelled ${fingerprint.slice(-1)}`);
        },
      } satisfies MediaJob<'prepared-audio'>;
    },
  };

  // The sink and the lock answer when a test says so; a writer's abort answers as its test says.
  const sinkCalls: FakeSinkCall[] = [];
  const writers: FakeWriter[] = [];
  const exportSink: ExportSink = {
    open(request) {
      log.push(`sink.open ${request.suggestedName} ${request.mimeType}`);
      hooks.onSinkOpen?.();
      if (switches.openThrows === 'throw') throw new Error('sink broke');
      const answer = deferred<PlatformResult<ExportWriter>>();
      sinkCalls.push({
        request,
        answer(result) {
          answer.resolve(result);
        },
        reject(error) {
          answer.reject(error);
        },
      });
      return answer.promise;
    },
  };
  const lockCalls: FakeLockCall[] = [];
  const keepAwake: KeepAwake = {
    acquire() {
      log.push('keepAwake.acquire');
      if (switches.acquireThrows) throw new Error('lock broke');
      const answer = deferred<PlatformResult<KeepAwakeHold>>();
      const call: FakeLockCall = {
        released: 0,
        answer(result) {
          answer.resolve(result);
        },
        grant() {
          answer.resolve({
            ok: true,
            value: {
              release() {
                call.released += 1;
                log.push('hold.release');
              },
            },
          });
        },
        reject(error) {
          answer.reject(error);
        },
      };
      lockCalls.push(call);
      return answer.promise;
    },
  };
  const soundSource: PreparedAudioSource = {
    open(fingerprint): Promise<PreparedAudioResult<PreparedAudio>> {
      log.push(`soundSource.open ${fingerprint.slice(-1)}`);
      if (switches.soundMode === 'throws') throw new Error('sound open broke');
      if (switches.soundMode === 'rejects') return Promise.reject(new Error('sound open broke'));
      const answer = deferred<PreparedAudioResult<PreparedAudio>>();
      const entry: FakeSoundOpen = {
        fingerprint,
        closes: 0,
        failed: false,
        fail() {
          entry.failed = true;
          answer.resolve({
            ok: false,
            failure: { code: 'io-error', message: 'sound open failed' },
          });
        },
        settle() {
          answer.resolve({
            ok: true,
            value: {
              sampleRate: 48_000,
              channels: 2,
              frames: 48_000,
              read: () => Promise.resolve({ ok: true, value: 0 }),
              close() {
                entry.closes += 1;
                log.push(`sound.close ${fingerprint.slice(-1)}`);
                if (switches.soundCloseThrows === fingerprint.slice(-1)) {
                  throw new Error('sound close broke');
                }
              },
            },
          });
        },
      };
      soundOpens.push(entry);
      if (switches.soundMode === 'open') entry.settle();
      return answer.promise;
    },
  };

  const checkEncoders =
    options.codecs === undefined
      ? (movie: MovieWriterSettings): Promise<EncoderAnswer> => {
          log.push('encoders');
          hooks.onEncoders?.();
          const answer = deferred<EncoderAnswer>();
          encoderCalls.push({ movie, answer: answer.resolve });
          if (options.encoders !== 'held') {
            answer.resolve({
              video: 'supported',
              audio: movie.audio === undefined ? undefined : 'supported',
              maxDecoders: 2,
            });
          }
          return answer.promise;
        }
      : undefined;

  const controller = createExportControllerWith<Profile>(
    {
      session: {
        store: {
          ...store,
          subscribe(listener) {
            storeSubscriptions.count += 1;
            return store.subscribe(listener);
          },
          reportDiagnostic(diagnostic) {
            log.push(`diagnostic ${diagnostic.key}`);
            diagnostics.push(diagnostic);
            store.reportDiagnostic(diagnostic);
          },
        },
        media,
      },
      resolveAsset(asset, mode) {
        log.push(`resolve ${asset.id} ${mode}`);
        resolveCalls.push({ id: asset.id, mode });
        if (switches.resolveFails) throw new Error('resolver broke');
        hooks.onResolve?.();
        const source = asset.locations.windows;
        return source === undefined ? undefined : { variant: 'original', source };
      },
      exportSink,
      keepAwake,
      soundSource,
      startExportWorker() {
        log.push('startExportWorker');
        hooks.onStartWorker?.();
        if (switches.workerThrows) throw new Error('worker factory broke');
        if (options.startWorker !== undefined) return options.startWorker();
        const worker = fakeWorker(log, () => switches.postThrows, hooks);
        worker.stopMode = switches.stopMode;
        if (switches.terminateThrows) {
          worker.terminate = () => {
            worker.terminated += 1;
            throw new Error('terminate broke');
          };
        }
        workers.push(worker);
        return worker;
      },
      timers,
    },
    {
      ...(checkEncoders === undefined ? {} : { checkEncoders }),
      ...(options.codecs === undefined ? {} : { codecs: options.codecs }),
    },
  );

  const states = (): ExportState['status'][] => {
    const seen: ExportState['status'][] = [];
    controller.subscribe((state) => seen.push(state.status));
    return seen;
  };

  return {
    store,
    controller,
    timers,
    log,
    diagnostics,
    probes,
    encoderCalls,
    resolveCalls,
    switches,
    hooks,
    states,
    sinkCalls,
    lockCalls,
    writers,
    prepares,
    soundOpens,
    workers,
    storeSubscriptions,
    /** Answers the last `open` with a new writer, whose abort answers as `abort` says. */
    openFile(abort: 'ok' | 'silent' = 'ok'): FakeWriter {
      const writer = fakeWriter(abort, log);
      writers.push(writer);
      sinkCalls[sinkCalls.length - 1]?.answer({ ok: true, value: writer });
      return writer;
    },
    /** What EN3 asks of a reported ending, as far as the parts of C11 go: every worker terminated once, no job left
     *  open, every writer closed or aborted, every sound closed, no lock released twice, no timer pending. */
    expectNothingLeft(): void {
      expect(workers.filter((worker) => worker.terminated !== 1)).toEqual([]);
      expect(probes.filter((probe) => !probe.cancelled && !probe.answered)).toEqual([]);
      expect(
        writers.filter((writer) => writer.abortCalls.length + writer.closeCalls === 0),
      ).toEqual([]);
      expect(soundOpens.filter((entry) => entry.closes > 1)).toEqual([]);
      expect(lockCalls.filter((call) => call.released > 1)).toEqual([]);
      expect(timers.pending()).toBe(0);
    },
  };
}

// The settings, changed in one place.
function settingsWith(change: Partial<ExportSettings>): ExportSettings {
  return { ...SETTINGS, ...change };
}

// Cancels, and answers the file the sink was asked for (EF3): the cancel waits for that answer.
async function cancelAndSettle(
  world: ReturnType<typeof createWorld>,
  run: Promise<ExportOutcome>,
): Promise<void> {
  const cancelled = world.controller.cancel();
  if (world.sinkCalls.length > world.writers.length) world.openFile();
  await cancelled;
  await run;
}

describe('SZ1: impossible settings throw', () => {
  const impossible: ReadonlyArray<readonly [string, ExportSettings]> = [
    ['an odd box width', settingsWith({ box: { width: 1921, height: 1080 } })],
    ['an odd box height', settingsWith({ box: { width: 1920, height: 1081 } })],
    ['a box side of 0', settingsWith({ box: { width: 1920, height: 0 } })],
    ['a fractional box side', settingsWith({ box: { width: 1920.5, height: 1080 } })],
    ['a box taller than wide', settingsWith({ box: { width: 1080, height: 1920 } })],
    ['a frame rate numerator of 0', settingsWith({ frameRate: { num: 0, den: 1 } })],
    ['a fractional frame rate denominator', settingsWith({ frameRate: { num: 30, den: 1.5 } })],
    ['a video bitrate of 0', settingsWith({ video: { ...SETTINGS.video, bitrate: 0 } })],
    [
      'an empty video codec string',
      settingsWith({ video: { ...SETTINGS.video, codecString: '' } }),
    ],
    ['a negative audio bitrate', settingsWith({ audio: { ...SETTINGS.audio, bitrate: -1 } })],
    [
      'an empty audio codec string',
      settingsWith({ audio: { ...SETTINGS.audio, codecString: '' } }),
    ],
  ];

  it.each(impossible)('%s throws RangeError and changes nothing', (_label, settings) => {
    const world = createWorld();
    const before = world.controller.getState();
    expect(() => world.controller.start(settings)).toThrow(RangeError);
    expect(world.controller.getState()).toBe(before);
    expect(world.log).toEqual([]);
  });

  it('throws while an export goes on, leaving it alone', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    const before = world.controller.getState();
    expect(() =>
      world.controller.start(settingsWith({ box: { width: 1921, height: 1080 } })),
    ).toThrow(RangeError);
    expect(world.controller.getState()).toBe(before);
    expect(world.encoderCalls).toHaveLength(1);
    await world.controller.cancel();
    await first;
  });

  it('throws after dispose, before it answers disposed', async () => {
    const world = createWorld();
    await world.controller.dispose();
    const before = world.controller.getState();
    expect(() =>
      world.controller.start(settingsWith({ video: { ...SETTINGS.video, bitrate: 0 } })),
    ).toThrow(RangeError);
    expect(world.controller.getState()).toBe(before);
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
  });
});

describe('CM1: what is refused at once', () => {
  it.each([
    ['no-document', { open: false }],
    ['empty', { project: EMPTY }],
    ['movie-too-long', { project: TOO_LONG }],
  ] as const)('refuses %s', async (reason, worldOptions) => {
    const world = createWorld(worldOptions);
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason });
    expect(world.controller.getState()).toEqual({ status: 'idle' });
  });

  it('refuses disposed', async () => {
    const world = createWorld();
    await world.controller.dispose();
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
  });

  it('refuses gesture-active while an edit gesture is not finished', async () => {
    const world = createWorld();
    expect(world.store.beginGesture()).toEqual({ ok: true });
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'gesture-active',
    });
    expect(world.controller.getState()).toEqual({ status: 'idle' });
  });

  it('refuses busy from an accepted start until its ending is reported', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'busy' });
    await world.controller.cancel();
    await first;
    expect(world.controller.getState().status).toBe('cancelled');
    const second = world.controller.start(SETTINGS, { name: 'again' });
    expect(world.controller.getState().status).toBe('checking');
    await world.controller.cancel();
    await second;
  });

  it('answers disposed before busy when both apply', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    void world.controller.dispose();
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    await first;
  });

  it('answers busy before gesture-active when both apply', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    world.store.beginGesture();
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'busy' });
    await world.controller.cancel();
    await first;
  });

  it('answers gesture-active before empty when both apply', async () => {
    const world = createWorld({ project: EMPTY });
    world.store.beginGesture();
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'gesture-active',
    });
  });

  it('accepts a read-only project', async () => {
    const world = createWorld({ readOnly: READ_ONLY, encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    expect(world.controller.getState().status).toBe('checking');
    await world.controller.cancel();
    await first;
  });
});

describe('CM2: a refusal touches nothing', () => {
  it.each([
    ['no-document', { open: false }],
    ['empty', { project: EMPTY }],
    ['movie-too-long', { project: TOO_LONG }],
  ] as const)(
    '%s calls no port but resolveAsset and keeps the state object',
    async (_reason, worldOptions) => {
      const world = createWorld(worldOptions);
      const before = world.controller.getState();
      await world.controller.start(SETTINGS);
      expect(world.log.filter((entry) => !entry.startsWith('resolve '))).toEqual([]);
      expect(world.controller.getState()).toBe(before);
    },
  );

  it('leaves a running export alone', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    const before = world.controller.getState();
    const logBefore = [...world.log];
    await world.controller.start(SETTINGS);
    expect(world.controller.getState()).toBe(before);
    expect(world.log).toEqual(logBefore);
    await world.controller.cancel();
    await first;
  });
});

describe('CM3: an accepted start', () => {
  it('shows checking with a new run when start returns', () => {
    const world = createWorld({ encoders: 'held' });
    void world.controller.start(SETTINGS);
    const state = world.controller.getState();
    expect(state.status).toBe('checking');
    expect(state).toMatchObject({ run: { number: 1, project: { opened: 1, name: 'Movie' } } });
  });

  it('answers a second start in the same task with busy', async () => {
    const world = createWorld({ encoders: 'held' });
    void world.controller.start(SETTINGS);
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'busy' });
  });

  it('compiles once, in mode export, inside start', async () => {
    const world = createWorld({ probing: true });
    const outcome = world.controller.start(SETTINGS);
    const compiled = world.resolveCalls.length;
    expect(compiled).toBeGreaterThan(0);
    expect(world.resolveCalls.every((call) => call.mode === 'export')).toBe(true);
    await flush();
    expect(world.probes).toHaveLength(1);
    await world.controller.cancel();
    await outcome;
    // The asset check resolves the one used asset again, and nothing compiles a second time.
    expect(world.resolveCalls).toHaveLength(compiled + 1);
    world.expectNothingLeft();
  });

  it('does not compile again after the asset check, up to encoding', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    const compiled = world.resolveCalls.length;
    await flush();
    world.openFile();
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    expect(world.resolveCalls).toHaveLength(compiled + 1);
    await world.controller.cancel();
    await run;
  });

  it('does not compile again after an edit made while checking', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    const compiled = world.resolveCalls.length;
    await flush();
    world.store.execute('trim-clip', (project): CommandResult => ({
      ok: true,
      project: { ...project, name: 'Edited' },
      notices: [],
      created: [],
    }));
    world.openFile();
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    expect(world.resolveCalls).toHaveLength(compiled + 1);
    await world.controller.cancel();
    await run;
  });
});

describe('CM4: a compile that throws', () => {
  it('throws out of start, changes nothing, and lets the next start work', async () => {
    const world = createWorld({ encoders: 'held' });
    world.switches.resolveFails = true;
    const before = world.controller.getState();
    expect(() => world.controller.start(SETTINGS)).toThrow('resolver broke');
    expect(world.controller.getState()).toBe(before);
    expect(world.log.filter((entry) => !entry.startsWith('resolve '))).toEqual([]);
    world.switches.resolveFails = false;
    const next = world.controller.start(SETTINGS);
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 1 } });
    await world.controller.cancel();
    await next;
  });
});

describe('NM4: nothing is told inside a command', () => {
  it('calls no listener and reports nothing before start and cancel return', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen = world.states();
    const first = world.controller.start(SETTINGS);
    expect(seen).toEqual([]);
    expect(world.diagnostics).toEqual([]);
    const cancelled = world.controller.cancel();
    expect(seen).toEqual([]);
    expect(world.diagnostics).toEqual([]);
    await Promise.all([first, cancelled]);
    expect(seen).toEqual(['cancelled']);
  });

  it('tells a state change in a microtask after start returns', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen = world.states();
    const first = world.controller.start(SETTINGS);
    await Promise.resolve();
    expect(seen).toEqual(['checking']);
    await world.controller.cancel();
    await first;
  });

  it('causes no round for an immediate refusal', async () => {
    const world = createWorld({ project: EMPTY });
    const seen = world.states();
    await world.controller.start(SETTINGS);
    await flush();
    expect(seen).toEqual([]);
    expect(world.diagnostics).toEqual([]);
  });
});

describe('NM6, NM7: one story for all', () => {
  it('gives two listeners the same two objects', async () => {
    const world = createWorld({ encoders: 'held' });
    const first: Array<readonly [ExportState, ExportState]> = [];
    const second: Array<readonly [ExportState, ExportState]> = [];
    world.controller.subscribe((state, previous) => first.push([state, previous]));
    world.controller.subscribe((state, previous) => second.push([state, previous]));
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await run;
    expect(first).toHaveLength(2);
    expect(second).toHaveLength(2);
    first.forEach(([state, previous], index) => {
      expect(second[index]?.[0]).toBe(state);
      expect(second[index]?.[1]).toBe(previous);
    });
    expect(first[0]?.[1]).toEqual({ status: 'idle' });
    expect(first[1]?.[1]).toBe(first[0]?.[0]);
  });

  it('lets getState be ahead of what a round tells', async () => {
    const world = createWorld({ encoders: 'held' });
    const told: ExportState[] = [];
    const ahead: ExportState[] = [];
    let again: Promise<ExportOutcome> | undefined;
    world.controller.subscribe((state) => {
      told.push(state);
      if (state.status === 'cancelled' && again === undefined) {
        again = world.controller.start(SETTINGS);
      }
    });
    world.controller.subscribe(() => ahead.push(world.controller.getState()));
    const first = world.controller.start(SETTINGS);
    void world.controller.cancel();
    expect((await first).status).toBe('cancelled');
    await flush();
    expect(told.map((state) => state.status)).toEqual(['cancelled', 'checking']);
    expect(told[1]).toMatchObject({ run: { number: 2 } });
    expect(ahead[0]).toMatchObject({ status: 'checking', run: { number: 2 } });
    await world.controller.cancel();
    await again;
  });

  it('skips an ending joined with a new start, while the first promise tells it', async () => {
    const world = createWorld({ encoders: 'held' });
    const told: ExportState[] = [];
    world.controller.subscribe((state) => told.push(state));
    const first = world.controller.start(SETTINGS);
    await flush();
    void world.controller.cancel();
    const second = world.controller.start(SETTINGS);
    expect((await first).status).toBe('cancelled');
    expect(told.map((state) => state.status)).toEqual(['checking', 'checking']);
    expect(told[1]).toMatchObject({ run: { number: 2 } });
    await world.controller.cancel();
    await second;
  });
});

describe('NM10: a listener that throws', () => {
  it('stops no other listener, no promise, and no run; the error comes in a later task', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen: ExportState['status'][] = [];
    world.controller.subscribe(() => {
      throw new Error('listener broke');
    });
    world.controller.subscribe((state) => seen.push(state.status));
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(seen).toEqual(['checking']);
    expect(world.timers.pending()).toBe(1);
    await world.controller.cancel();
    expect((await run).status).toBe('cancelled');
    expect(seen).toEqual(['checking', 'cancelled']);
    expect(world.timers.pending()).toBe(2);
    expect(() => world.timers.advance(0)).toThrow('listener broke');
    expect(() => world.timers.advance(0)).toThrow('listener broke');
    expect(world.timers.pending()).toBe(0);
  });

  it('still reports the diagnostic of a failed run and settles its promise', async () => {
    const world = createWorld({ encoders: 'held' });
    world.controller.subscribe(() => {
      throw new Error('listener broke');
    });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer({ video: 'unsupported', audio: undefined, maxDecoders: 2 });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'unsupported' } });
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:failed']);
    expect(world.controller.getState().status).toBe('failed');
    expect(() => world.timers.advance(0)).toThrow('listener broke');
  });
});

describe('NM11: subscribing during a round', () => {
  it('first calls a listener added during a round in the next round', async () => {
    const world = createWorld({ encoders: 'held' });
    const late: Array<readonly [string, string]> = [];
    let added = false;
    world.controller.subscribe(() => {
      if (added) return;
      added = true;
      world.controller.subscribe((state, previous) => late.push([state.status, previous.status]));
    });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(late).toEqual([]);
    await world.controller.cancel();
    await run;
    expect(late).toEqual([['cancelled', 'checking']]);
  });

  it('does not call a listener removed during a round, even in that round', async () => {
    const world = createWorld({ encoders: 'held' });
    const calls: string[] = [];
    let removeSecond: () => void = () => undefined;
    world.controller.subscribe(() => {
      calls.push('first');
      removeSecond();
    });
    removeSecond = world.controller.subscribe(() => calls.push('second'));
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(calls).toEqual(['first']);
    await world.controller.cancel();
    await run;
    expect(calls).toEqual(['first', 'first']);
  });

  it('calls one function subscribed twice twice', async () => {
    const world = createWorld({ encoders: 'held' });
    const calls: string[] = [];
    const listener = (state: ExportState): void => {
      calls.push(state.status);
    };
    world.controller.subscribe(listener);
    const removeSecond = world.controller.subscribe(listener);
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(calls).toEqual(['checking', 'checking']);
    removeSecond();
    await world.controller.cancel();
    await run;
    expect(calls).toEqual(['checking', 'checking', 'cancelled']);
  });
});

describe('NM12: dispose from a listener', () => {
  it('during a run: the round goes on, dispose settles with the ending, then nothing is called', async () => {
    const world = createWorld({ encoders: 'held' });
    const calls: string[] = [];
    let answer: Promise<void> | undefined;
    world.controller.subscribe((state) => {
      calls.push(`first ${state.status}`);
      answer ??= world.controller.dispose();
    });
    world.controller.subscribe((state) => calls.push(`second ${state.status}`));
    const run = world.controller.start(SETTINGS);
    await flush();
    await answer;
    expect(calls).toEqual([
      'first checking',
      'second checking',
      'first cancelled',
      'second cancelled',
    ]);
    expect((await run).status).toBe('cancelled');
    const logAfter = [...world.log];
    await flush();
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    await flush();
    expect(calls).toHaveLength(4);
    expect(world.log).toEqual(logAfter);
    world.expectNothingLeft();
  });

  it('at an ending: the round goes on, dispose settles in the next round', async () => {
    const world = createWorld({ encoders: 'held' });
    const calls: string[] = [];
    let answer: Promise<void> | undefined;
    world.controller.subscribe((state) => {
      calls.push(`first ${state.status}`);
      if (state.status === 'cancelled') answer ??= world.controller.dispose();
    });
    world.controller.subscribe((state) => calls.push(`second ${state.status}`));
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await run;
    await answer;
    expect(calls).toEqual([
      'first checking',
      'second checking',
      'first cancelled',
      'second cancelled',
    ]);
    await flush();
    expect(calls).toHaveLength(4);
    expect(world.controller.getState().status).toBe('cancelled');
  });

  it('from a round with nothing running: dispose asks for its own round', async () => {
    const world = createWorld({ project: MISSING });
    const calls: string[] = [];
    let answer: Promise<void> | undefined;
    world.controller.subscribe((state) => {
      calls.push(state.status);
      if (state.status === 'idle') answer ??= world.controller.dispose();
    });
    const outcome = await world.controller.start(SETTINGS);
    expect(outcome).toMatchObject({ status: 'refused', reason: 'problems' });
    await answer;
    await flush();
    expect(calls).toEqual(['checking', 'idle']);
    expect(await world.controller.cancel()).toEqual({ status: 'not-running' });
    world.expectNothingLeft();
  });
});

describe('NM13: a new start after an ending', () => {
  it('is accepted in the listener that is told the ending', async () => {
    const world = createWorld({ encoders: 'held' });
    let second: Promise<ExportOutcome> | undefined;
    world.controller.subscribe((state) => {
      if (state.status === 'cancelled' && second === undefined) {
        second = world.controller.start(SETTINGS);
      }
    });
    const first = world.controller.start(SETTINGS);
    await flush();
    void world.controller.cancel();
    expect((await first).status).toBe('cancelled');
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 2 } });
    await world.controller.cancel();
    expect((await second)?.status).toBe('cancelled');
  });

  it('is accepted after awaiting the first start', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    void world.controller.cancel();
    expect((await first).status).toBe('cancelled');
    const second = world.controller.start(SETTINGS);
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 2 } });
    await world.controller.cancel();
    expect((await second).status).toBe('cancelled');
  });

  it('is accepted between the ending and the settling of the first promise', async () => {
    const world = createWorld({ encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    void world.controller.cancel();
    expect(world.controller.getState().status).toBe('cancelled');
    const second = world.controller.start(SETTINGS);
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 2 } });
    expect((await first).status).toBe('cancelled');
    await world.controller.cancel();
    expect((await second).status).toBe('cancelled');
  });
});

interface FakeEncoderClass {
  readonly configs: unknown[];
  isConfigSupported(config: unknown): Promise<{ readonly supported: boolean }>;
}

function fakeEncoderClass(supported: boolean): FakeEncoderClass {
  const configs: unknown[] = [];
  return {
    configs,
    isConfigSupported(config) {
      configs.push(config);
      return Promise.resolve({ supported });
    },
  };
}

describe('CH2: the encoders are asked about this movie', () => {
  it('asks the picture and sound encoder for exactly the movie that would be written', async () => {
    const VideoEncoder = fakeEncoderClass(true);
    const AudioEncoder = fakeEncoderClass(true);
    const world = createWorld({ project: WITH_SOUND, codecs: { VideoEncoder, AudioEncoder } });
    const run = world.controller.start(
      settingsWith({
        box: { width: 1280, height: 720 },
        frameRate: { num: 30_000, den: 1001 },
        video: { codec: 'h264', codecString: 'avc1.4d401f', bitrate: 5_000_000 },
        audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 128_000 },
      }),
    );
    await flush();
    expect(VideoEncoder.configs).toEqual([
      {
        codec: 'avc1.4d401f',
        width: 1280,
        height: 720,
        framerate: 30_000 / 1001,
        bitrate: 5_000_000,
      },
    ]);
    expect(AudioEncoder.configs).toEqual([
      { codec: 'mp4a.40.2', sampleRate: 48_000, numberOfChannels: 2, bitrate: 128_000 },
    ]);
    await cancelAndSettle(world, run);
  });

  it('asks about the size of a project that is not 16:9', async () => {
    const VideoEncoder = fakeEncoderClass(true);
    const AudioEncoder = fakeEncoderClass(true);
    const portrait: Project = {
      ...PHOTOS,
      canvas: { aspect: { w: 9, h: 16 }, background: 'black' },
    };
    const world = createWorld({ project: portrait, codecs: { VideoEncoder, AudioEncoder } });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(VideoEncoder.configs).toMatchObject([{ width: 1080, height: 1920 }]);
    await cancelAndSettle(world, run);
  });

  it('does not ask about the sound encoder for a movie without sound', async () => {
    const VideoEncoder = fakeEncoderClass(true);
    const AudioEncoder = fakeEncoderClass(true);
    const world = createWorld({ project: PHOTOS, codecs: { VideoEncoder, AudioEncoder } });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(VideoEncoder.configs).toHaveLength(1);
    expect(AudioEncoder.configs).toEqual([]);
    await cancelAndSettle(world, run);
  });

  it.each([
    ['no picture encoder', { video: false, audio: true }, 'video'],
    ['no sound encoder', { video: true, audio: false }, 'audio'],
    ['neither encoder', { video: false, audio: false }, 'video'],
  ] as const)('ends as unsupported with %s, probing no asset', async (_label, has, track) => {
    const world = createWorld({
      project: WITH_SOUND,
      probing: true,
      codecs: {
        VideoEncoder: fakeEncoderClass(has.video),
        AudioEncoder: fakeEncoderClass(has.audio),
      },
    });
    const outcome = await world.controller.start(SETTINGS);
    expect(outcome).toMatchObject({ status: 'failed', failure: { code: 'unsupported', track } });
    expect(world.probes).toEqual([]);
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:failed']);
    world.expectNothingLeft();
  });

  it('ends as unsupported when the browser has no WebCodecs class', async () => {
    const world = createWorld({ project: WITH_SOUND, probing: true, codecs: {} });
    expect(await world.controller.start(SETTINGS)).toMatchObject({
      status: 'failed',
      failure: { code: 'unsupported', track: 'video' },
    });
    expect(world.probes).toEqual([]);
    world.expectNothingLeft();
  });
});

describe('CH1, CH3: the order, and an answer that does not come', () => {
  const unknown: EncoderAnswer = { video: 'unknown', audio: undefined, maxDecoders: 2 };
  const supported: EncoderAnswer = { video: 'supported', audio: undefined, maxDecoders: 2 };
  const unsupported: EncoderAnswer = { video: 'unsupported', audio: undefined, maxDecoders: 2 };

  it('probes nothing and calls no later port before the encoders have answered', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(world.log).toEqual(['resolve photo-1 export', 'encoders']);
    world.encoderCalls[0]?.answer(supported);
    await flush();
    expect(world.log.slice(-1)).toEqual(['probe C:\\media\\photo-1.jpg']);
    expect(world.probes[0]?.priority).toBe('user');
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('asks once more after unknown and goes on when the second answer is yes', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(unknown);
    await flush();
    expect(world.encoderCalls).toHaveLength(2);
    expect(world.probes).toHaveLength(0);
    world.encoderCalls[1]?.answer(supported);
    await flush();
    expect(world.probes).toHaveLength(1);
    await world.controller.cancel();
    await run;
  });

  it('ends as unsupported when the second answer is no', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(unknown);
    await flush();
    world.encoderCalls[1]?.answer(unsupported);
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'unsupported' } });
    expect(world.probes).toEqual([]);
  });

  it('goes on after unknown twice, asking no third time', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(unknown);
    await flush();
    world.encoderCalls[1]?.answer(unknown);
    await flush();
    expect(world.encoderCalls).toHaveLength(2);
    expect(world.probes).toHaveLength(1);
    await world.controller.cancel();
    await run;
  });

  it('treats a check that throws as unknown', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    world.hooks.onEncoders = () => {
      throw new Error('check broke');
    };
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(world.encoderCalls).toHaveLength(0);
    expect(world.log.filter((entry) => entry === 'encoders')).toHaveLength(2);
    expect(world.probes).toHaveLength(1);
    await world.controller.cancel();
    await run;
  });
});

describe('CH5, CH7: what a probe says, and consent', () => {
  it('refuses with the list and goes back to idle when a probe failed', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
    const outcome = await run;
    expect(outcome).toMatchObject({
      status: 'refused',
      reason: 'problems',
      problems: [{ code: 'unreadable-asset', reason: 'failed', assetId: 'photo-1' }],
    });
    expect(world.controller.getState()).toEqual({ status: 'idle' });
    world.expectNothingLeft();
    // The number is taken, and the next export is the second.
    void world.controller.start(SETTINGS);
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 2 } });
  });

  it('lists a replaced file as changed', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.probes[0]?.settle(probed(fp('z')));
    expect(await run).toMatchObject({
      status: 'refused',
      reason: 'problems',
      problems: [{ code: 'unreadable-asset', reason: 'changed' }],
    });
  });

  it('lists the missing asset of the plan without probing it', async () => {
    const world = createWorld({ project: MISSING });
    expect(await world.controller.start(SETTINGS)).toMatchObject({
      status: 'refused',
      reason: 'problems',
      problems: [{ code: 'missing-asset' }],
    });
    expect(world.probes).toEqual([]);
  });

  it('goes on without a question when the probe says the same fingerprint', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.probes[0]?.settle(probed(PHOTO.fingerprint));
    await flush();
    expect(world.controller.getState().status).not.toBe('idle');
    await cancelAndSettle(world, run);
  });
});

describe('NM1, NM2: one input at a time', () => {
  it('answers a start from inside the compile with busy and waits a cancel until start returns', async () => {
    const world = createWorld({ encoders: 'held' });
    let inner: Promise<ExportOutcome> | undefined;
    let cancelled: Promise<unknown> | undefined;
    let stateInside: ExportState | undefined;
    world.hooks.onResolve = () => {
      world.hooks.onResolve = undefined;
      stateInside = world.controller.getState();
      inner = world.controller.start(SETTINGS);
      cancelled = world.controller.cancel();
    };
    const run = world.controller.start(SETTINGS);
    expect(stateInside).toEqual({ status: 'idle' });
    expect(await inner).toEqual({ status: 'refused', reason: 'busy' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.encoderCalls).toHaveLength(1);
  });

  it('waits a cancel from inside the encoder check, which then sees the state as checking', async () => {
    const world = createWorld({ encoders: 'held' });
    let cancelled: Promise<unknown> | undefined;
    let stateInside: ExportState | undefined;
    world.hooks.onEncoders = () => {
      stateInside = world.controller.getState();
      cancelled = world.controller.cancel();
    };
    const run = world.controller.start(SETTINGS);
    expect(stateInside).toMatchObject({ status: 'checking' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect((await run).status).toBe('cancelled');
  });

  it('waits a cancel and a dispose from inside a probe until the input ends, then cancels the probe', async () => {
    const world = createWorld({ probing: true });
    let cancelled: Promise<unknown> | undefined;
    let disposed: Promise<void> | undefined;
    let startAnswer: Promise<ExportOutcome> | undefined;
    world.hooks.onProbe = () => {
      cancelled = world.controller.cancel();
      disposed = world.controller.dispose();
      startAnswer = world.controller.start(SETTINGS);
      expect(world.controller.getState().status).toBe('checking');
    };
    const run = world.controller.start(SETTINGS);
    expect(await run).toEqual({ status: 'cancelled' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    await disposed;
    expect(await startAnswer).toEqual({ status: 'refused', reason: 'disposed' });
    expect(world.probes[0]?.cancelled).toBe(true);
    expect(world.controller.getState().status).toBe('cancelled');
    world.expectNothingLeft();
  });

  it('gives a second cancel from inside a port the promise of the first', async () => {
    const world = createWorld({ encoders: 'held' });
    let first: Promise<unknown> | undefined;
    let second: Promise<unknown> | undefined;
    world.hooks.onEncoders = () => {
      first = world.controller.cancel();
      second = world.controller.cancel();
    };
    const run = world.controller.start(SETTINGS);
    expect(second).toBe(first);
    await run;
  });
});

describe('CM6: the run names its project', () => {
  it.each([
    ['Trip.mmproj', 'Trip'],
    ['a.b.mmproj', 'a.b'],
    ['Holiday', 'Holiday'],
    ['.mmproj', 'Movie'],
    ['   .mmproj', 'Movie'],
  ])('takes %s as %s', async (fileName, expected) => {
    const world = createWorld({ encoders: 'held', file: { name: fileName } });
    const run = world.controller.start(SETTINGS);
    expect(world.controller.getState()).toMatchObject({ run: { project: { name: expected } } });
    await world.controller.cancel();
    await run;
  });

  it('takes Movie when the project has no file, and ignores options.name', async () => {
    const world = createWorld({ encoders: 'held' });
    const run = world.controller.start(SETTINGS, { name: 'Other' });
    expect(world.controller.getState()).toMatchObject({ run: { project: { name: 'Movie' } } });
    await world.controller.cancel();
    await run;
  });

  it('ignores options.name for a project with a file', async () => {
    const world = createWorld({ encoders: 'held', file: { name: 'Trip.mmproj' } });
    const run = world.controller.start(SETTINGS, { name: 'Other' });
    expect(world.controller.getState()).toMatchObject({ run: { project: { name: 'Trip' } } });
    await world.controller.cancel();
    await run;
  });
});

describe('NM3: an encoder answer that comes late', () => {
  const supported: EncoderAnswer = { video: 'supported', audio: undefined, maxDecoders: 2 };

  it('after a cancel changes nothing and probes no asset', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await run;
    world.encoderCalls[0]?.answer(supported);
    await flush();
    expect(world.probes).toEqual([]);
    expect(world.controller.getState().status).toBe('cancelled');
    world.expectNothingLeft();
  });

  it('during the next run changes nothing of that run', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const first = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await first;
    const second = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(supported);
    await flush();
    expect(world.probes).toEqual([]);
    expect(world.controller.getState()).toMatchObject({ status: 'checking', run: { number: 2 } });
    await world.controller.cancel();
    await second;
  });

  it('after a cancel and a dispose changes nothing', async () => {
    const world = createWorld({ probing: true, encoders: 'held' });
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.dispose();
    await run;
    world.encoderCalls[0]?.answer({ video: 'unsupported', audio: undefined, maxDecoders: 2 });
    await flush();
    expect(world.diagnostics).toEqual([]);
    expect(world.controller.getState().status).toBe('cancelled');
  });
});

describe('CM6: the sink is given the name', () => {
  it.each([
    ['a given name', 'Trip.mmproj', 'Holiday', 'Holiday', 'Trip'],
    ['a blank name', 'Trip.mmproj', '   ', 'Trip', 'Trip'],
    ['no name and Trip.mmproj', 'Trip.mmproj', undefined, 'Trip', 'Trip'],
    ['no name and a.b.mmproj', 'a.b.mmproj', undefined, 'a.b', 'a.b'],
    ['no name and no file', undefined, undefined, 'Movie', 'Movie'],
    ['an empty name and no file', undefined, '', 'Movie', 'Movie'],
  ])('%s', async (_label, fileName, given, suggested, projectName) => {
    const world = createWorld(fileName === undefined ? {} : { file: { name: fileName } });
    const run = world.controller.start(SETTINGS, given === undefined ? {} : { name: given });
    await flush();
    expect(world.sinkCalls).toHaveLength(1);
    expect(world.sinkCalls[0]?.request).toEqual({
      suggestedName: suggested,
      mimeType: 'video/mp4',
    });
    // `run.project.name` is the default, whatever options.name says.
    expect(world.controller.getState()).toMatchObject({
      status: 'opening',
      run: { project: { name: projectName } },
    });
    await cancelAndSettle(world, run);
    world.expectNothingLeft();
  });
});
describe('CH7: consent opens the file', () => {
  it('asks for no file when a list is refused, and leaves the state at idle', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
    expect(await run).toMatchObject({ status: 'refused', reason: 'problems' });
    expect(world.controller.getState()).toEqual({ status: 'idle' });
    expect(world.sinkCalls).toEqual([]);
    world.expectNothingLeft();
  });

  it('goes on to the file with acceptProblems, though the same list is found', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
    await flush();
    expect(world.controller.getState().status).toBe('opening');
    expect(world.sinkCalls).toHaveLength(1);
    await cancelAndSettle(world, run);
    world.expectNothingLeft();
  });
});

describe('EF2: a file that does not open', () => {
  it.each([
    ['cancelled', { status: 'cancelled' }],
    ['no-space', { status: 'failed', failure: { code: 'no-space' } }],
    ['permission-denied', { status: 'failed', failure: { code: 'file-failed' } }],
    ['io-error', { status: 'failed', failure: { code: 'file-failed' } }],
  ] as const)('%s ends the run as %j', async (code, expected) => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    const failure = { code, message: 'the sink says so' };
    world.sinkCalls[0]?.answer({ ok: false, failure });
    const outcome = await run;
    expect(outcome).toMatchObject(expected);
    expect(world.controller.getState()).toMatchObject(expected);
    if (code === 'cancelled') {
      expect(world.diagnostics).toEqual([]);
    } else {
      expect(outcome).toMatchObject({ failure: { platform: failure } });
      expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:failed']);
    }
    // No file, so no lock was asked for, and nothing was aborted.
    expect(world.lockCalls).toEqual([]);
    expect(world.log.some((entry) => entry.startsWith('keepAwake'))).toBe(false);
    world.expectNothingLeft();
  });
});

describe('EF3: cancelled while the file is being asked for', () => {
  async function cancelWhileOpening(): Promise<{
    readonly world: ReturnType<typeof createWorld>;
    readonly run: Promise<ExportOutcome>;
    readonly cancelled: { settled: boolean; answer: unknown };
  }> {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    const cancelled = { settled: false, answer: undefined as unknown };
    void world.controller.cancel().then((answer) => {
      cancelled.settled = true;
      cancelled.answer = answer;
    });
    // An hour: only an open dialog has no limit.
    world.timers.advance(3_600_000);
    await flush();
    expect(world.controller.getState()).toMatchObject({ status: 'cancelling' });
    expect(cancelled.settled).toBe(false);
    expect(world.timers.pending()).toBe(0);
    return { world, run, cancelled };
  }

  it('waits for the answer, aborts the writer that arrives, and writes nothing', async () => {
    const { world, run, cancelled } = await cancelWhileOpening();
    const writer = world.openFile();
    expect(await run).toEqual({ status: 'cancelled' });
    await flush();
    expect(cancelled).toEqual({ settled: true, answer: { status: 'cancelled' } });
    expect(writer.abortCalls).toHaveLength(1);
    expect(writer.writes).toEqual([]);
    expect(world.controller.getState()).toMatchObject({ status: 'cancelled' });
    expect(world.lockCalls).toEqual([]);
    world.expectNothingLeft();
  });

  it('changes nothing when a failure arrives', async () => {
    const { world, run } = await cancelWhileOpening();
    world.sinkCalls[0]?.answer({ ok: false, failure: { code: 'no-space', message: 'full' } });
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.diagnostics).toEqual([]);
    world.expectNothingLeft();
  });

  it('changes nothing when the sink throws', async () => {
    const { world, run } = await cancelWhileOpening();
    world.sinkCalls[0]?.reject(new Error('sink broke'));
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.diagnostics).toEqual([]);
    world.expectNothingLeft();
  });
});
describe('EF9: an abort that does not answer', () => {
  async function cancelWithSilentAbort() {
    // A sound that is being prepared holds the run where no worker runs, so CM9's abort is at once.
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile('silent');
    await flush();
    const cancelled = world.controller.cancel();
    // CM9: the abort is called before cancel returns.
    expect(writer.abortCalls).toHaveLength(1);
    return { world, run, writer, cancelled };
  }

  it('ends after 10 s with export:file-left, the ending already decided', async () => {
    const { world, run, cancelled } = await cancelWithSilentAbort();
    world.timers.advance(9_999);
    await flush();
    expect(world.controller.getState().status).toBe('cancelling');
    world.timers.advance(1);
    expect(await run).toEqual({ status: 'cancelled' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(world.diagnostics).toEqual([
      expect.objectContaining({ key: 'export:file-left', kind: 'export', code: 'file-left' }),
    ]);
    expect(world.timers.pending()).toBe(0);
    expect(world.log.at(-1)).toBe('diagnostic export:file-left');
  });

  it('changes nothing when the abort answers late', async () => {
    const { world, run, writer } = await cancelWithSilentAbort();
    world.timers.advance(10_000);
    await run;
    const before = world.controller.getState();
    writer.abortAnswer.resolve(undefined);
    await flush();
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toHaveLength(1);
    expect(world.timers.pending()).toBe(0);
  });

  it('reports nothing when the abort answers in time, and stops the timer', async () => {
    const { world, run, writer } = await cancelWithSilentAbort();
    world.timers.advance(5_000);
    writer.abortAnswer.resolve(undefined);
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.diagnostics).toEqual([]);
    expect(world.timers.pending()).toBe(0);
  });
});

describe('KH1, KH3: the lock', () => {
  it('is asked once, right after the file is open, and not before', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(world.lockCalls).toEqual([]);
    world.openFile();
    await flush();
    expect(world.lockCalls).toHaveLength(1);
    expect(world.log.filter((entry) => entry === 'keepAwake.acquire')).toHaveLength(1);
    expect(world.log.indexOf('keepAwake.acquire')).toBe(
      world.log.findIndex((entry) => entry.startsWith('sink.open')) + 1,
    );
    await cancelAndSettle(world, run);
  });

  it('is released once, after the file was aborted', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile();
    await flush();
    // The run waits for its sound, so no worker runs; a granted lock is held until the ending.
    const cancelled = world.controller.cancel();
    expect(writer.abortCalls).toHaveLength(1);
    world.lockCalls[0]?.grant();
    expect(await run).toEqual({ status: 'cancelled' });
    await cancelled;
    expect(world.lockCalls[0]?.released).toBe(1);
    expect(world.log.indexOf('hold.release')).toBeGreaterThan(world.log.indexOf('writer.abort'));
    world.expectNothingLeft();
  });

  it('releases a lock that is granted after the ending, and changes no state', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    await world.controller.cancel();
    await run;
    const before = world.controller.getState();
    world.lockCalls[0]?.grant();
    await flush();
    expect(world.lockCalls[0]?.released).toBe(1);
    expect(world.controller.getState()).toBe(before);
    world.expectNothingLeft();
  });
});

describe('KH4: a run that opens no file asks for no lock', () => {
  it.each([
    [
      'a list that was refused',
      async (world: ReturnType<typeof createWorld>) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
        await run;
      },
      { probing: true },
    ],
    [
      'no encoder',
      async (world: ReturnType<typeof createWorld>) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.encoderCalls[0]?.answer({ video: 'unsupported', audio: undefined, maxDecoders: 2 });
        await run;
      },
      { encoders: 'held' },
    ],
    [
      'a dismissed dialog',
      async (world: ReturnType<typeof createWorld>) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.sinkCalls[0]?.answer({ ok: false, failure: { code: 'cancelled', message: 'x' } });
        await run;
      },
      {},
    ],
    [
      'a cancel while opening',
      async (world: ReturnType<typeof createWorld>) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        await cancelAndSettle(world, run);
      },
      {},
    ],
  ] as const)('%s', async (_label, scenario, worldOptions) => {
    const world = createWorld(worldOptions);
    await scenario(world);
    expect(world.lockCalls).toEqual([]);
    expect(world.log.some((entry) => entry.startsWith('keepAwake'))).toBe(false);
    world.expectNothingLeft();
  });
});

describe('DX4: the two other diagnostics', () => {
  it('reports export:not-awake with the lock failure code when the lock is refused', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    world.lockCalls[0]?.answer({
      ok: false,
      failure: { code: 'permission-denied', message: 'the browser says no' },
    });
    await flush();
    expect(world.diagnostics.find((diagnostic) => diagnostic.key === 'export:not-awake')).toEqual(
      expect.objectContaining({ kind: 'export', code: 'permission-denied' }),
    );
    // A refused lock releases nothing.
    expect(world.lockCalls[0]?.released).toBe(0);
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('reports export:file-left with the code file-left', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile('silent');
    await flush();
    void world.controller.cancel();
    world.timers.advance(10_000);
    await run;
    expect(world.diagnostics.map((diagnostic) => [diagnostic.key, diagnostic.code])).toEqual([
      ['export:file-left', 'file-left'],
    ]);
  });
});

describe('EN6: a sink or a lock that breaks its contract', () => {
  it('a sink that throws or rejects has failed to open: file-failed, no lock', async () => {
    const thrown = createWorld();
    thrown.switches.openThrows = 'throw';
    expect(await thrown.controller.start(SETTINGS)).toMatchObject({
      status: 'failed',
      failure: { code: 'file-failed' },
    });
    expect(thrown.lockCalls).toEqual([]);

    const rejected = createWorld();
    const run = rejected.controller.start(SETTINGS);
    await flush();
    rejected.sinkCalls[0]?.reject(new Error('sink broke'));
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
    expect(rejected.lockCalls).toEqual([]);
    thrown.expectNothingLeft();
    rejected.expectNothingLeft();
  });

  it.each(['throws', 'rejects'] as const)(
    'a lock that %s is a lock that was refused',
    async (how) => {
      const world = createWorld();
      if (how === 'throws') world.switches.acquireThrows = true;
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      if (how === 'rejects') world.lockCalls[0]?.reject(new Error('lock broke'));
      await flush();
      expect(world.diagnostics.find((diagnostic) => diagnostic.key === 'export:not-awake')).toEqual(
        expect.objectContaining({ code: 'io-error' }),
      );
      await world.controller.cancel();
      await run;
      world.expectNothingLeft();
    },
  );
});

describe('KH3, NM3: a lock that is granted during the next run', () => {
  it('is released at once and leaves the next run alone', async () => {
    const world = createWorld();
    const first = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    await world.controller.cancel();
    await first;
    const second = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    expect(world.lockCalls).toHaveLength(2);
    const before = world.controller.getState();
    world.lockCalls[0]?.grant();
    await flush();
    expect(world.lockCalls[0]?.released).toBe(1);
    expect(world.lockCalls[1]?.released).toBe(0);
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toEqual([]);
    world.lockCalls[1]?.grant();
    await flush();
    await world.controller.cancel();
    await second;
    world.expectNothingLeft();
  });
});

describe('EF1: the file is asked for after the check', () => {
  it('waits for the probes, and is asked once', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    expect(world.sinkCalls).toEqual([]);
    world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
    await flush();
    expect(world.log.filter((entry) => entry.startsWith('sink.open'))).toHaveLength(1);
    expect(world.log.indexOf('encoders')).toBeLessThan(
      world.log.findIndex((entry) => entry.startsWith('sink.open')),
    );
    await cancelAndSettle(world, run);
    world.expectNothingLeft();
  });
});

describe('KH3: a held lock is released after the file was aborted', () => {
  it('and not while the abort is still open', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile('silent');
    await flush();
    world.lockCalls[0]?.grant();
    await flush();
    void world.controller.cancel();
    expect(writer.abortCalls).toHaveLength(1);
    expect(world.lockCalls[0]?.released).toBe(0);
    writer.abortAnswer.resolve(undefined);
    await run;
    expect(world.lockCalls[0]?.released).toBe(1);
    world.expectNothingLeft();
  });
});

describe('EN6: an abort and a release that break their contract', () => {
  it('an abort that rejects is an abort that did not answer, without the wait', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile('silent');
    await flush();
    const cancelled = world.controller.cancel();
    writer.abortAnswer.reject(new Error('abort broke'));
    expect(await run).toEqual({ status: 'cancelled' });
    await cancelled;
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:file-left']);
    expect(world.timers.pending()).toBe(0);
  });

  it('an abort that throws is the same', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.sinkCalls[0]?.answer({
      ok: true,
      value: {
        write: () => Promise.resolve({ ok: true, value: undefined }),
        close: () => Promise.resolve({ ok: true, value: FILE }),
        abort: () => {
          throw new Error('abort broke');
        },
      },
    });
    await flush();
    void world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:file-left']);
    expect(world.timers.pending()).toBe(0);
  });

  it('a release that throws does not stop the clean-up; its error comes in a later task', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile();
    await flush();
    world.lockCalls[0]?.answer({
      ok: true,
      value: {
        release() {
          throw new Error('release broke');
        },
      },
    });
    await flush();
    void world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(writer.abortCalls).toHaveLength(1);
    expect(() => world.timers.advance(0)).toThrow('release broke');
    expect(world.timers.pending()).toBe(0);
  });
});

// ---- C11: the worker and a finished movie ----

type World = ReturnType<typeof createWorld>;

function workerOf(world: World): FakeWorker {
  const [worker] = world.workers;
  if (worker === undefined) throw new Error('no worker was made');
  return worker;
}

function startOf(worker: FakeWorker): ExportStartMessage {
  return worker.sent[0] as ExportStartMessage;
}

const EXPORT_ENCODERS: EncoderAnswer = { video: 'supported', audio: 'supported', maxDecoders: 2 };

// Runs to `encoding`: the file is open and, for a project with sound, its sound is prepared and open.
async function toEncoding(world: World, settings: ExportSettings = SETTINGS) {
  const run = world.controller.start(settings);
  await flush();
  const writer = world.openFile();
  await flush();
  for (const prepare of world.prepares) prepare.settle(PREPARED);
  await flush();
  return { run, writer, worker: workerOf(world) };
}

// What a worker sends for a whole movie: every frame, the end, one block, and `finished`.
async function finishMovie(worker: FakeWorker): Promise<void> {
  const { frameCount, soundFrames } = startOf(worker);
  if (soundFrames > 0) worker.emit({ type: 'sound', done: soundFrames });
  worker.emit({ type: 'frame', done: frameCount });
  worker.emit({ type: 'finishing' });
  worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(16) });
  await flush();
  worker.emit({ type: 'finished', bytes: 16 });
  await flush();
}

describe('WP6: the worker is made, listened to, and sent start in one go', () => {
  it('sends one start message with the size, the counts, and the accepted lists', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    expect(worker.sent).toHaveLength(1);
    expect(startOf(worker)).toMatchObject({
      type: 'start',
      movie: { video: { width: 1920, height: 1080 } },
      frameCount: 240,
      soundFrames: 0,
      maxDecoders: 2,
      accepted: { assetIds: [], fingerprints: [] },
    });
    expect(startOf(worker).movie.audio).toBeUndefined();
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('sends the sound counts and the sound track settings for a movie with sound', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const { run, worker } = await toEncoding(world);
    expect(startOf(worker)).toMatchObject({ soundFrames: 8 * 48_000, maxDecoders: 2 });
    expect(startOf(worker).movie.audio).toBeDefined();
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('listens for messages and errors before it sends start', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    expect(worker.listenersAtStart).toBe(3);
    await world.controller.cancel();
    await run;
  });
});

describe('WP8, WP10: a worker that breaks', () => {
  const workersStarted = (world: World): number =>
    world.log.filter((entry) => entry === 'startExportWorker').length;

  it('a factory that throws ends the export as worker-failed, and is not tried again', async () => {
    const world = createWorld();
    world.switches.workerThrows = true;
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile();
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'worker-failed' } });
    expect(workersStarted(world)).toBe(1);
    expect(writer.abortCalls).toHaveLength(1);
    world.expectNothingLeft();
  });

  it('a postMessage that throws ends the export as worker-failed, terminating the worker once', async () => {
    const world = createWorld();
    world.switches.postThrows = true;
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'worker-failed' } });
    expect(workersStarted(world)).toBe(1);
    expect(workerOf(world).terminated).toBe(1);
    world.expectNothingLeft();
  });

  it.each(['emitError', 'emitMessageError'] as const)(
    'a worker %s ends the export as worker-failed, terminating the worker once',
    async (how) => {
      const world = createWorld();
      const { run, writer, worker } = await toEncoding(world);
      worker[how]();
      expect(await run).toMatchObject({ status: 'failed', failure: { code: 'worker-failed' } });
      expect(workersStarted(world)).toBe(1);
      expect(worker.terminated).toBe(1);
      expect(writer.abortCalls).toHaveLength(1);
      world.expectNothingLeft();
    },
  );

  it('terminates the worker before the file is closed and before it is aborted', async () => {
    const finished = createWorld();
    const first = await toEncoding(finished);
    await finishMovie(first.worker);
    expect(await first.run).toMatchObject({ status: 'done' });
    expect(finished.log.indexOf('worker.terminate')).toBeLessThan(
      finished.log.indexOf('writer.close'),
    );
    expect(first.worker.terminated).toBe(1);

    const cancelled = createWorld();
    const second = await toEncoding(cancelled);
    await cancelled.controller.cancel();
    expect(await second.run).toEqual({ status: 'cancelled' });
    expect(cancelled.log.indexOf('worker.terminate')).toBeLessThan(
      cancelled.log.indexOf('writer.abort'),
    );
    expect(second.worker.terminated).toBe(1);
  });
});

describe('WP7: the page checks each message from the worker', () => {
  const bytes = (size: number): ArrayBuffer => new ArrayBuffer(size);
  // [what is wrong, what the worker sends, whether that message is itself the worker's last]
  const outOfPlace: ReadonlyArray<
    readonly [string, (worker: FakeWorker, writer: FakeWriter) => void | Promise<void>, boolean]
  > = [
    [
      'a frame count that goes back',
      (w) => {
        w.emit({ type: 'frame', done: 10 });
        w.emit({ type: 'frame', done: 5 });
      },
      false,
    ],
    ['a frame count past the total', (w) => w.emit({ type: 'frame', done: 241 }), false],
    [
      'a sound count past the total of a movie with no sound',
      (w) => w.emit({ type: 'sound', done: 1 }),
      false,
    ],
    [
      'a block while another is open',
      (w, writer) => {
        writer.writeMode = 'held';
        w.emit({ type: 'block', id: 1, position: 0, bytes: bytes(4) });
        w.emit({ type: 'block', id: 2, position: 4, bytes: bytes(4) });
      },
      false,
    ],
    [
      'a block with the wrong id',
      (w) => w.emit({ type: 'block', id: 2, position: 0, bytes: bytes(4) }),
      false,
    ],
    [
      'finishing before the last frame',
      (w) => {
        w.emit({ type: 'frame', done: 239 });
        w.emit({ type: 'finishing' });
      },
      false,
    ],
    [
      'finishing twice',
      (w) => {
        w.emit({ type: 'frame', done: 240 });
        w.emit({ type: 'finishing' });
        w.emit({ type: 'finishing' });
      },
      false,
    ],
    ['finished before finishing', (w) => w.emit({ type: 'finished', bytes: 0 }), true],
    [
      'finished with a size other than the end of the furthest block',
      async (w) => {
        w.emit({ type: 'frame', done: 240 });
        w.emit({ type: 'finishing' });
        w.emit({ type: 'block', id: 1, position: 0, bytes: bytes(16) });
        await flush();
        w.emit({ type: 'finished', bytes: 17 });
      },
      true,
    ],
    ['a stopped that nobody asked for', (w) => w.emit({ type: 'stopped' }), true],
  ];

  it.each(outOfPlace)('%s ends the export as worker-failed', async (_label, send, lastWord) => {
    const world = createWorld();
    if (lastWord) world.switches.stopMode = 'silent';
    const { run, writer, worker } = await toEncoding(world);
    await send(worker, writer);
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'worker-failed' } });
    expect(worker.terminated).toBe(1);
    expect(writer.abortCalls).toHaveLength(1);
    world.expectNothingLeft();
  });

  const wrongForm: ReadonlyArray<readonly [string, unknown]> = [
    ['a message that is not an object', 'frame'],
    ['a message of an unknown type', { type: 'dance' }],
    ['a frame count that is negative', { type: 'frame', done: -1 }],
    ['a block whose bytes are not a buffer', { type: 'block', id: 1, position: 0, bytes: 'no' }],
  ];

  it.each(wrongForm)('%s ends the export as worker-failed', async (_label, message) => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.emit(message);
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'worker-failed' } });
    expect(worker.terminated).toBe(1);
    world.expectNothingLeft();
  });
});

describe('CM7: the states of a run', () => {
  const answered: EncoderAnswer = { video: 'supported', audio: undefined, maxDecoders: 2 };

  it('goes through checking, opening, preparing, encoding, finishing, and done with a sound', async () => {
    const world = createWorld({ project: WITH_SOUND, encoders: 'held' });
    const seen = world.states();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(EXPORT_ENCODERS);
    await flush();
    world.openFile();
    await flush();
    world.prepares[0]?.settle(PREPARED);
    await flush();
    await finishMovie(workerOf(world));
    expect(await run).toEqual({ status: 'done', file: FILE });
    // The sound's progress changes the state without a step between states.
    expect(seen.filter((status, at) => status !== seen[at - 1])).toEqual([
      'checking',
      'opening',
      'preparing',
      'encoding',
      'finishing',
      'done',
    ]);
  });

  it('goes from opening straight to encoding without sound', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen = world.states();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(answered);
    await flush();
    world.openFile();
    await flush();
    await finishMovie(workerOf(world));
    expect(await run).toEqual({ status: 'done', file: FILE });
    expect(seen).toEqual(['checking', 'opening', 'encoding', 'finishing', 'done']);
  });

  it('goes from checking back to idle when the answer is problems', async () => {
    const world = createWorld({ project: MISSING, encoders: 'held' });
    const seen = world.states();
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(answered);
    expect(await run).toMatchObject({ status: 'refused', reason: 'problems' });
    expect(seen).toEqual(['checking', 'idle']);
  });
});

describe('CM5: the plan is fixed', () => {
  const edits: ReadonlyArray<readonly [string, (world: World) => void]> = [
    [
      'an edit',
      (world) => {
        const answer = world.store.execute('trim-clip', (project): CommandResult => ({
          ok: true,
          project: { ...project, sequence: project.sequence.slice(0, 1) },
          notices: [],
          created: [],
        }));
        expect(answer.ok).toBe(true);
      },
    ],
    [
      'an undo',
      (world) => {
        expect(world.store.undo().ok).toBe(true);
      },
    ],
    [
      'New',
      (world) => {
        world.store.setDocument({ project: EMPTY, file: undefined, clean: true });
      },
    ],
    [
      'Open',
      (world) => {
        world.store.setDocument({
          project: MISSING,
          file: { location: 'projects/Other.mmproj', name: 'Other.mmproj', modified: 2 },
          clean: true,
        });
      },
    ],
  ];

  it.each(edits)('%s during a run changes nothing in it', async (_label, change) => {
    const world = createWorld();
    // An edit to undo, made before the export starts.
    world.store.execute('trim-clip', (project): CommandResult => ({
      ok: true,
      project: { ...project, name: 'Before' },
      notices: [],
      created: [],
    }));
    const run = world.controller.start(SETTINGS);
    const before = world.controller.getState();
    await flush();
    change(world);
    world.openFile();
    await flush();
    const state = world.controller.getState();
    expect(state).toMatchObject({ status: 'encoding' });
    expect('run' in state && 'run' in before && state.run.project).toEqual(
      'run' in before ? before.run.project : undefined,
    );
    expect(startOf(workerOf(world)).plan.duration).toBe(8 * S);
    expect(world.storeSubscriptions.count).toBe(0);
    await world.controller.cancel();
    await run;
  });
});

describe('CM8: what cancel answers', () => {
  it('answers not-running when idle and after an ending', async () => {
    const world = createWorld();
    expect(await world.controller.cancel()).toEqual({ status: 'not-running' });
    const { run, worker } = await toEncoding(world);
    await finishMovie(worker);
    await run;
    expect(await world.controller.cancel()).toEqual({ status: 'not-running' });
  });

  it('gives two calls during a run the same promise', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    const first = world.controller.cancel();
    const second = world.controller.cancel();
    expect(second).toBe(first);
    expect(await first).toEqual({ status: 'cancelled' });
    await run;
  });

  it('answers done when the file was finished before the cancel could stop it', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.closeMode = 'held';
    worker.emit({ type: 'frame', done: 240 });
    worker.emit({ type: 'finishing' });
    worker.emit({ type: 'finished', bytes: 0 });
    await flush();
    expect(writer.closeCalls).toBe(1);
    const cancelled = world.controller.cancel();
    writer.closeAnswer.resolve({ ok: true, value: FILE });
    expect(await cancelled).toEqual({ status: 'done', file: FILE });
    expect(await run).toEqual({ status: 'done', file: FILE });
  });

  it('answers failed when a failure was decided first', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    const failure = { code: 'render-failed', message: 'the picture broke' } as const;
    worker.emit({ type: 'failed', failure });
    const cancelled = world.controller.cancel();
    expect(await cancelled).toEqual({ status: 'failed', failure });
    expect(await run).toEqual({ status: 'failed', failure });
  });
});

describe('CH1, EF1, KH1: the order of a good run', () => {
  it('asks the encoders, probes, opens the file once, asks for the lock, prepares each sound and opens it, then starts the worker', async () => {
    const world = createWorld({ project: WITH_SOUND, probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    for (const probe of world.probes) {
      probe.settle(probed(probe.location.includes('video') ? fp('v') : fp('a')));
    }
    await flush();
    world.openFile();
    await flush();
    world.prepares[0]?.settle(PREPARED);
    await flush();
    await finishMovie(workerOf(world));
    await run;
    expect(world.log.filter((entry) => !/^(resolve|diagnostic)/.test(entry))).toEqual([
      'encoders',
      'probe C:\\media\\photo-1.jpg',
      'probe C:\\media\\video-1.mp4',
      'sink.open Movie video/mp4',
      'keepAwake.acquire',
      'prepare v',
      'soundSource.open v',
      'startExportWorker',
      'worker.post start',
      'writer.write 0',
      'worker.post written',
      'worker.terminate',
      'writer.close',
      'sound.close v',
    ]);
  });
});

describe('CH3: the worker answers unsupported after a check that stayed unknown', () => {
  it('removes the file when the worker says unsupported', async () => {
    const world = createWorld({ encoders: 'held' });
    const unknown: EncoderAnswer = { video: 'unknown', audio: undefined, maxDecoders: 2 };
    const run = world.controller.start(SETTINGS);
    await flush();
    world.encoderCalls[0]?.answer(unknown);
    await flush();
    world.encoderCalls[1]?.answer(unknown);
    await flush();
    const writer = world.openFile();
    await flush();
    const failure = { code: 'unsupported', message: 'no encoder', track: 'video' } as const;
    workerOf(world).emit({ type: 'failed', failure });
    expect(await run).toEqual({ status: 'failed', failure });
    expect(writer.abortCalls).toHaveLength(1);
    expect(writer.closeCalls).toBe(0);
    world.expectNothingLeft();
  });
});

describe('CH8: what consent covers', () => {
  it('tells the worker the unreadable assets and their fingerprints, and prepares no sound of them', async () => {
    const world = createWorld({ project: WITH_SOUND, probing: true });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    for (const probe of world.probes) {
      if (probe.location.includes('video')) {
        probe.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
      } else probe.settle(probed(fp('a')));
    }
    await flush();
    world.openFile();
    await flush();
    expect(world.prepares).toEqual([]);
    expect(world.soundOpens).toEqual([]);
    const { accepted } = startOf(workerOf(world));
    expect(accepted).toEqual({ assetIds: ['video-1'], fingerprints: [fp('v')] });
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('fails the export for a picture that fails and was not accepted', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    expect(startOf(worker).accepted).toEqual({ assetIds: [], fingerprints: [] });
    const failure = { code: 'picture-missing', message: 'no picture', assetId: 'photo-1' } as const;
    worker.emit({ type: 'failed', failure });
    expect(await run).toEqual({ status: 'failed', failure });
    world.expectNothingLeft();
  });
});

describe('EF4: the blocks are written one at a time', () => {
  const block = (id: number, position: number, size: number) =>
    ({ type: 'block', id, position, bytes: new ArrayBuffer(size) }) as const;
  const written = (worker: FakeWorker) =>
    worker.sent.filter((message) => (message as { type?: unknown }).type === 'written');

  it('writes each block at its position, and answers written only after the write is answered', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = 'held';
    worker.emit(block(1, 0, 4));
    await flush();
    expect(writer.writes).toEqual([0]);
    expect(writer.writtenBytes).toEqual([4]);
    expect(written(worker)).toEqual([]);
    writer.writeAnswers[0]?.resolve({ ok: true, value: undefined });
    await flush();
    expect(written(worker)).toEqual([{ type: 'written', id: 1, ok: true }]);
    worker.emit(block(2, 4, 8));
    await flush();
    writer.writeAnswers[1]?.resolve({ ok: true, value: undefined });
    await flush();
    worker.emit(block(3, 0, 2));
    await flush();
    writer.writeAnswers[2]?.resolve({ ok: true, value: undefined });
    await flush();
    expect(writer.writes).toEqual([0, 4, 0]);
    expect(writer.writtenBytes).toEqual([4, 8, 2]);
    expect(written(worker)).toEqual([
      { type: 'written', id: 1, ok: true },
      { type: 'written', id: 2, ok: true },
      { type: 'written', id: 3, ok: true },
    ]);
    await world.controller.cancel();
    await run;
  });

  it('calls no write once the ending was decided, and answers no write that comes late', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = 'held';
    worker.emit(block(1, 0, 4));
    await flush();
    const cancelled = world.controller.cancel();
    worker.emit(block(2, 4, 4));
    writer.writeAnswers[0]?.resolve({ ok: true, value: undefined });
    await cancelled;
    await run;
    expect(writer.writes).toEqual([0]);
    expect(written(worker)).toEqual([]);
    world.expectNothingLeft();
  });
});

describe('EF5: a write that fails', () => {
  it.each([
    ['no-space', 'no-space'],
    ['io-error', 'file-failed'],
  ] as const)(
    '%s tells the worker ok: false, writes no more, and ends as %s',
    async (code, ended) => {
      const world = createWorld();
      const { run, writer, worker } = await toEncoding(world);
      writer.writeMode = { code, message: 'the disk says so' };
      worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
      expect(await run).toMatchObject({
        status: 'failed',
        failure: { code: ended, platform: { code } },
      });
      expect(worker.sent.slice(1, 2)).toEqual([{ type: 'written', id: 1, ok: false }]);
      expect(
        worker.sent.filter((message) => (message as { type?: unknown }).type === 'written'),
      ).toHaveLength(1);
      worker.emit({ type: 'block', id: 2, position: 4, bytes: new ArrayBuffer(4) });
      await flush();
      expect(writer.writes).toEqual([0]);
      expect(writer.abortCalls).toHaveLength(1);
      expect(writer.closeCalls).toBe(0);
      world.expectNothingLeft();
    },
  );
});

describe('EF6: the file is closed once, after the worker has ended', () => {
  it('calls close once, after finished, the last write, and terminate; done only after close answers ok', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.closeMode = 'held';
    await finishMovie(worker);
    expect(writer.closeCalls).toBe(1);
    expect(world.controller.getState().status).toBe('finishing');
    const order = (entry: string) => world.log.indexOf(entry);
    expect(order('writer.write 0')).toBeLessThan(order('worker.terminate'));
    expect(order('worker.terminate')).toBeLessThan(order('writer.close'));
    writer.closeAnswer.resolve({ ok: true, value: FILE });
    expect(await run).toEqual({ status: 'done', file: FILE });
    expect(writer.closeCalls).toBe(1);
    expect(writer.abortCalls).toEqual([]);
    world.expectNothingLeft();
  });

  it('aborts the file when close fails', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.closeMode = { code: 'io-error', message: 'the disk says so' };
    await finishMovie(worker);
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
    expect(writer.closeCalls).toBe(1);
    expect(writer.abortCalls).toHaveLength(1);
    expect(world.log.indexOf('writer.abort')).toBeGreaterThan(world.log.indexOf('writer.close'));
    world.expectNothingLeft();
  });
});

describe('PT2, PT5: the count reaches the state through the throttle', () => {
  it('shows a count held within the interval when its timer fires, and a later one at once', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.emit({ type: 'frame', done: 10 });
    await flush();
    expect(world.controller.getState()).toMatchObject({ frames: { done: 0, total: 240 } });
    world.timers.advance(100);
    await flush();
    expect(world.controller.getState()).toMatchObject({ frames: { done: 10, total: 240 } });
    world.timers.advance(100);
    worker.emit({ type: 'frame', done: 20 });
    await flush();
    expect(world.controller.getState()).toMatchObject({ frames: { done: 20, total: 240 } });
    await world.controller.cancel();
    await run;
    world.expectNothingLeft();
  });

  it('finishes a run whose timers never fire', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    world.expectNothingLeft();
  });
});

describe('KH1, KH2: awake follows the lock', () => {
  it('stays false while the lock is unanswered, turns true when it is granted', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    expect(world.controller.getState()).toMatchObject({ status: 'encoding', awake: false });
    worker.emit({ type: 'frame', done: 5 });
    await flush();
    world.lockCalls[0]?.grant();
    await flush();
    expect(world.controller.getState()).toMatchObject({ status: 'encoding', awake: true });
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    expect(world.lockCalls[0]?.released).toBe(1);
    world.expectNothingLeft();
  });

  it('leaves awake false when the lock is refused, and the export goes on', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    world.lockCalls[0]?.answer({
      ok: false,
      failure: { code: 'permission-denied', message: 'no' },
    });
    await flush();
    expect(world.controller.getState()).toMatchObject({ status: 'encoding', awake: false });
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    world.expectNothingLeft();
  });
});

// ---- C12: cancel anywhere, and the watchdog ----

interface Reached {
  readonly run: Promise<ExportOutcome>;
}

const REACH: ReadonlyArray<
  readonly [ExportState['status'], WorldOptions, (world: World) => Promise<Reached>]
> = [
  [
    'checking',
    { probing: true },
    async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      return { run };
    },
  ],
  [
    'opening',
    {},
    async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      return { run };
    },
  ],
  [
    'preparing',
    { project: WITH_SOUND },
    async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
  ],
  ['encoding', {}, async (world) => toEncoding(world)],
  [
    'finishing',
    {},
    async (world) => {
      const reached = await toEncoding(world);
      reached.worker.emit({ type: 'frame', done: 240 });
      reached.worker.emit({ type: 'finishing' });
      await flush();
      return reached;
    },
  ],
];

// Answers the file the sink is still asked for (EF3), which a cancel waits for.
function answerOpening(world: World): void {
  if (world.sinkCalls.length > world.writers.length) world.openFile();
}

// A run whose `close()` is open: the worker has finished and the movie's last write is answered.
async function toClosing(world: World, abort: 'ok' | 'silent' = 'ok') {
  const run = world.controller.start(SETTINGS);
  await flush();
  const writer = world.openFile(abort);
  writer.closeMode = 'held';
  await flush();
  const worker = workerOf(world);
  worker.emit({ type: 'frame', done: 240 });
  worker.emit({ type: 'finishing' });
  worker.emit({ type: 'finished', bytes: 0 });
  await flush();
  expect(writer.closeCalls).toBe(1);
  expect(world.controller.getState().status).toBe('finishing');
  return { run, writer, worker };
}

describe('CM9: a cancel acts now', () => {
  const direct: Record<string, string[]> = {
    checking: ['probe cancelled C:\\media\\photo-1.jpg'],
    opening: [],
    preparing: ['prepare cancelled v', 'writer.abort'],
    encoding: ['worker.post stop'],
    finishing: ['worker.post stop'],
  };

  it.each(REACH)(
    'in %s, the ports have been called before cancel returns',
    async (name, options, reach) => {
      const world = createWorld(options);
      const { run } = await reach(world);
      expect(world.controller.getState().status).toBe(name);
      const before = world.log.length;
      const cancelled = world.controller.cancel();
      expect(world.log.slice(before)).toEqual(direct[name]);
      expect(world.controller.getState().status).toBe(
        name === 'checking' ? 'cancelled' : 'cancelling',
      );
      answerOpening(world);
      expect(await cancelled).toEqual({ status: 'cancelled' });
      expect(await run).toEqual({ status: 'cancelled' });
      world.expectNothingLeft();
    },
  );
});

describe('CM10: dispose', () => {
  const afterwards = async (world: World): Promise<void> => {
    expect(await world.controller.start(SETTINGS)).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    expect(await world.controller.cancel()).toEqual({ status: 'not-running' });
    const told: ExportState[] = [];
    world.controller.subscribe((state) => told.push(state))();
    world.controller.subscribe((state) => told.push(state));
    await flush();
    expect(told).toEqual([]);
  };

  it('when idle, settles and refuses everything after', async () => {
    const world = createWorld();
    await world.controller.dispose();
    expect(world.controller.getState().status).toBe('idle');
    await afterwards(world);
  });

  it.each(REACH)(
    'in %s, settles when the run has been reported as cancelled',
    async (name, options, reach) => {
      const world = createWorld(options);
      const { run } = await reach(world);
      expect(world.controller.getState().status).toBe(name);
      const disposed = world.controller.dispose();
      answerOpening(world);
      await disposed;
      expect(await run).toEqual({ status: 'cancelled' });
      expect(world.controller.getState().status).toBe('cancelled');
      await afterwards(world);
      world.expectNothingLeft();
    },
  );

  it('after an ending, settles and keeps the last state', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    await world.controller.dispose();
    expect(world.controller.getState().status).toBe('done');
    await afterwards(world);
  });

  it('gives two calls the same promise', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    const first = world.controller.dispose();
    expect(world.controller.dispose()).toBe(first);
    await first;
    expect(await run).toEqual({ status: 'cancelled' });
    expect(world.controller.dispose()).toBe(first);
  });

  it('keeps the last state, answers cancel not-running, and tells no listener', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    await world.controller.dispose();
    await run;
    expect(world.controller.getState()).toMatchObject({ status: 'cancelled' });
    await afterwards(world);
  });
});

describe('EF7, EF9, WD5: a way out while close is unanswered', () => {
  // Each way to decide an ending while close() is open: the state is not final until close answers.
  const ways: ReadonlyArray<
    readonly [
      string,
      (world: World) => Promise<unknown>,
      { readonly not: ExportOutcome['status']; readonly diagnostics: string[] },
    ]
  > = [
    ['a cancel', (world) => world.controller.cancel(), { not: 'cancelled', diagnostics: [] }],
    ['a dispose', (world) => world.controller.dispose(), { not: 'cancelled', diagnostics: [] }],
    [
      'the watchdog',
      async (world) => {
        world.timers.advance(30_000);
        world.timers.advance(30_000);
        await flush();
      },
      { not: 'failed', diagnostics: ['export:failed'] },
    ],
  ];

  it.each(ways)(
    '%s: abort is called at once, and close answering ok gives done',
    async (_way, act) => {
      const world = createWorld();
      const { run, writer } = await toClosing(world);
      const acted = act(world);
      await flush();
      expect(writer.abortCalls).toHaveLength(1);
      expect(world.log.indexOf('writer.abort')).toBeGreaterThan(world.log.indexOf('writer.close'));
      expect(['cancelling', 'finishing']).toContain(world.controller.getState().status);
      writer.closeAnswer.resolve({ ok: true, value: FILE });
      expect(await run).toEqual({ status: 'done', file: FILE });
      await acted;
      expect(world.controller.getState()).toMatchObject({ status: 'done', file: FILE });
      expect(world.diagnostics).toEqual([]);
      world.expectNothingLeft();
    },
  );

  it.each(ways)(
    '%s: close answering not ok gives the way out its own ending',
    async (way, act, expected) => {
      const world = createWorld();
      const { run, writer } = await toClosing(world);
      const acted = act(world);
      await flush();
      writer.closeAnswer.resolve({ ok: false, failure: { code: 'io-error', message: 'no' } });
      const outcome = await run;
      await acted;
      expect(outcome.status).toBe(expected.not);
      if (way === 'the watchdog') expect(outcome).toMatchObject({ failure: { code: 'stalled' } });
      expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(expected.diagnostics);
      expect(writer.abortCalls).toHaveLength(1);
      expect(world.controller.getState().status).toBe(expected.not);
      world.expectNothingLeft();
    },
  );

  it('after a cancel, an abort that answers first decides nothing: close then answers ok', async () => {
    const world = createWorld();
    const { run, writer } = await toClosing(world, 'silent');
    const cancelled = world.controller.cancel();
    writer.abortAnswer.resolve(undefined);
    await flush();
    expect(world.controller.getState().status).toBe('cancelling');
    writer.closeAnswer.resolve({ ok: true, value: FILE });
    expect(await run).toEqual({ status: 'done', file: FILE });
    expect(await cancelled).toEqual({ status: 'done', file: FILE });
    expect(world.diagnostics).toEqual([]);
    world.expectNothingLeft();
  });

  it('after a cancel, an abort that answers first and a close that stays silent for 10 s give cancelled with file-left', async () => {
    const world = createWorld();
    const { run, writer } = await toClosing(world, 'silent');
    const cancelled = world.controller.cancel();
    writer.abortAnswer.resolve(undefined);
    await flush();
    world.timers.advance(9_999);
    await flush();
    expect(world.controller.getState().status).toBe('cancelling');
    world.timers.advance(1);
    expect(await run).toEqual({ status: 'cancelled' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:file-left']);
    world.expectNothingLeft();
  });
});

describe('WP5, EF7: a worker that has finished is no longer heard', () => {
  it.each(['failed', 'error'] as const)(
    'a %s after finished, while close is open, changes nothing',
    async (kind) => {
      const world = createWorld();
      const { run, writer, worker } = await toClosing(world);
      if (kind === 'error') worker.emitError();
      else worker.emit({ type: 'failed', failure: { code: 'render-failed', message: 'late' } });
      await flush();
      expect(writer.abortCalls).toEqual([]);
      expect(world.controller.getState().status).toBe('finishing');
      writer.closeAnswer.resolve({ ok: true, value: FILE });
      expect(await run).toEqual({ status: 'done', file: FILE });
    },
  );
});

describe('EF7, EF9: close and abort both silent for 10 s', () => {
  const ways: ReadonlyArray<
    readonly [string, (world: World) => void, ExportOutcome['status'], string[]]
  > = [
    [
      'a cancel',
      (world) => {
        void world.controller.cancel();
      },
      'cancelled',
      ['export:file-left'],
    ],
    [
      'the watchdog',
      (world) => {
        world.timers.advance(30_000);
        world.timers.advance(30_000);
      },
      'failed',
      ['export:file-left', 'export:failed'],
    ],
  ];

  it.each(ways)(
    'after %s the ending comes with file-left, and a late close changes nothing',
    async (_way, act, status, keys) => {
      const world = createWorld();
      const { run, writer } = await toClosing(world, 'silent');
      act(world);
      await flush();
      expect(world.controller.getState().status).not.toBe(status);
      world.timers.advance(10_000);
      const outcome = await run;
      expect(outcome.status).toBe(status);
      expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(keys);
      const before = world.controller.getState();
      writer.closeAnswer.resolve({ ok: true, value: FILE });
      writer.abortAnswer.resolve(undefined);
      await flush();
      expect(world.controller.getState()).toBe(before);
      expect(world.diagnostics).toHaveLength(keys.length);
      expect(world.timers.pending()).toBe(0);
    },
  );
});

describe('PS6, PS7, NM3, EN2: the sounds are closed once, after the file', () => {
  const VIDEO_B: VideoAsset = {
    ...VIDEO,
    id: asAssetId('video-2'),
    fingerprint: fp('w'),
    fileName: 'video-2.mp4',
    locations: { windows: 'C:\\media\\video-2.mp4' },
  };
  const TWO_SOUNDS = projectOf(
    [PHOTO, VIDEO, VIDEO_B],
    [photoClip('clip-1', PHOTO), videoClip('clip-2', VIDEO), videoClip('clip-3', VIDEO_B)],
  );

  // A run whose first sound is being opened: its prepared-audio job has answered, the opening has not.
  async function toOpeningSound() {
    const world = createWorld({ project: WITH_SOUND });
    world.switches.soundMode = 'held';
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    world.prepares[0]?.settle(PREPARED);
    await flush();
    expect(world.soundOpens).toHaveLength(1);
    return { world, run };
  }

  it('closes at once a sound that opens after the ending, and changes nothing', async () => {
    const { world, run } = await toOpeningSound();
    const cancelled = world.controller.cancel();
    expect(await cancelled).toEqual({ status: 'cancelled' });
    await run;
    const before = world.controller.getState();
    world.soundOpens[0]?.settle();
    await flush();
    expect(world.soundOpens[0]?.closes).toBe(1);
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toEqual([]);
    world.expectNothingLeft();
  });

  it('closes at once a sound that opens during the next run, which goes on undisturbed', async () => {
    const { world, run } = await toOpeningSound();
    await world.controller.cancel();
    await run;
    world.switches.soundMode = 'open';
    const next = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    world.prepares[1]?.settle(PREPARED);
    await flush();
    expect(world.controller.getState()).toMatchObject({ status: 'encoding' });
    world.soundOpens[0]?.settle();
    await flush();
    expect(world.soundOpens[0]?.closes).toBe(1);
    expect(world.soundOpens[1]?.closes).toBe(0);
    expect(world.controller.getState()).toMatchObject({ status: 'encoding' });
    await world.controller.cancel();
    await next;
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual([1, 1]);
  });

  it('after a cancel in preparing with one sound ready, closes each sound once, after the file was aborted', async () => {
    const world = createWorld({ project: TWO_SOUNDS });
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile();
    await flush();
    world.prepares[0]?.settle(PREPARED);
    await flush();
    expect(world.soundOpens).toHaveLength(1);
    expect(world.controller.getState().status).toBe('preparing');
    expect(await world.controller.cancel()).toEqual({ status: 'cancelled' });
    await run;
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual([1]);
    expect(writer.abortCalls).toHaveLength(1);
    expect(world.log.indexOf('sound.close v')).toBeGreaterThan(world.log.indexOf('writer.abort'));
    world.expectNothingLeft();
  });

  it('after a cancel in encoding, closes the sound once, after the worker ended and the file was aborted', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const { run } = await toEncoding(world);
    expect(await world.controller.cancel()).toEqual({ status: 'cancelled' });
    await run;
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual([1]);
    const closed = world.log.indexOf('sound.close v');
    expect(closed).toBeGreaterThan(world.log.indexOf('worker.terminate'));
    expect(closed).toBeGreaterThan(world.log.indexOf('writer.abort'));
    world.expectNothingLeft();
  });

  it('after a good run, closes the sound once, after the file was closed', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const { run, worker } = await toEncoding(world);
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual([1]);
    expect(world.log.indexOf('sound.close v')).toBeGreaterThan(world.log.indexOf('writer.close'));
    world.expectNothingLeft();
  });
});

describe('WP9: a worker of an earlier run is no longer heard', () => {
  const gap = { kind: 'picture', assetId: 'photo-1', reason: 'none' };
  const failure = { code: 'render-failed', message: 'late' };
  const heard: ReadonlyArray<readonly [string, (worker: FakeWorker) => void]> = [
    ['sound', (w) => w.emit({ type: 'sound', done: 1 })],
    ['frame', (w) => w.emit({ type: 'frame', done: 5 })],
    ['gap', (w) => w.emit({ type: 'gap', gap })],
    ['finishing', (w) => w.emit({ type: 'finishing' })],
    ['block', (w) => w.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) })],
    ['finished', (w) => w.emit({ type: 'finished', bytes: 0 })],
    ['failed', (w) => w.emit({ type: 'failed', failure })],
    ['stopped', (w) => w.emit({ type: 'stopped' })],
    ['an error', (w) => w.emitError()],
    ['a messageerror', (w) => w.emitMessageError()],
  ];

  it.each(heard)(
    "%s from the last run's worker, during the next run, changes nothing",
    async (_what, send) => {
      const world = createWorld();
      const first = await toEncoding(world);
      await world.controller.cancel();
      await first.run;
      const next = world.controller.start(SETTINGS);
      await flush();
      const writer = world.openFile();
      await flush();
      const worker = world.workers[1];
      if (worker === undefined) throw new Error('the next run made no worker');
      const state = world.controller.getState();
      const log = world.log.length;
      send(first.worker);
      await flush();
      expect(world.controller.getState()).toBe(state);
      expect(world.log.slice(log)).toEqual([]);
      expect(worker.sent).toHaveLength(1);
      expect(writer.writes).toEqual([]);
      expect(first.worker.terminated).toBe(1);
      await world.controller.cancel();
      await next;
      world.expectNothingLeft();
    },
  );
});

describe('WD1, WD6: when the watchdog watches', () => {
  const HOUR = 3_600_000;

  it.each(REACH.slice(0, 3))('%s: an hour ends nothing', async (name, options, reach) => {
    const world = createWorld(options);
    const { run } = await reach(world);
    world.timers.advance(HOUR);
    await flush();
    expect(world.controller.getState().status).toBe(name);
    answerOpening(world);
    await world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
  });

  it('keeps one timer in finishing, whatever signs come', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.emit({ type: 'frame', done: 240 });
    worker.emit({ type: 'finishing' });
    await flush();
    expect(world.timers.pending()).toBe(1);
    world.timers.advance(29_000);
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    await flush();
    expect(world.timers.pending()).toBe(1);
    await world.controller.cancel();
    await run;
  });

  it("has no timer left once an ending is decided, but the worker's 2 s", async () => {
    const world = createWorld();
    world.switches.stopMode = 'silent';
    const { run } = await toEncoding(world);
    const cancelled = world.controller.cancel();
    expect(world.timers.pending()).toBe(1);
    world.timers.advance(2_000);
    expect(await cancelled).toEqual({ status: 'cancelled' });
    await run;
    expect(world.timers.pending()).toBe(0);
  });
});

describe('WD2, WD3: signs of life and a stall', () => {
  type Send = (worker: FakeWorker, writer: FakeWriter) => void;
  const toFinishing: Send = (worker) => {
    worker.emit({ type: 'frame', done: 240 });
    worker.emit({ type: 'finishing' });
  };
  const signs: ReadonlyArray<readonly [string, Project, Send | undefined, Send]> = [
    ['sound', WITH_SOUND, undefined, (w) => w.emit({ type: 'sound', done: 1 })],
    ['frame', PHOTOS, undefined, (w) => w.emit({ type: 'frame', done: 5 })],
    [
      'finishing',
      PHOTOS,
      (w) => w.emit({ type: 'frame', done: 240 }),
      (w) => w.emit({ type: 'finishing' }),
    ],
    [
      'block',
      PHOTOS,
      toFinishing,
      (w) => w.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) }),
    ],
    ['finished', PHOTOS, toFinishing, (w) => w.emit({ type: 'finished', bytes: 0 })],
    [
      'a write answered',
      PHOTOS,
      (w, writer) => {
        writer.writeMode = 'held';
        toFinishing(w, writer);
        w.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
      },
      (_w, writer) => writer.writeAnswers[0]?.resolve({ ok: true, value: undefined }),
    ],
  ];

  it.each(signs)('%s starts the 60 s again', async (_name, project, setup, send) => {
    const world = createWorld({ project });
    const { run, writer, worker } = await toEncoding(world);
    writer.closeMode = 'held';
    setup?.(worker, writer);
    await flush();
    world.timers.advance(30_000);
    world.timers.advance(29_000);
    send(worker, writer);
    await flush();
    world.timers.advance(30_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.log).not.toContain('worker.post stop');
    expect(writer.abortCalls).toEqual([]);
    world.timers.advance(1);
    await flush();
    writer.closeAnswer.resolve({ ok: false, failure: { code: 'io-error', message: 'no' } });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'stalled' } });
    world.expectNothingLeft();
  });

  it('a block alone, its write still open, starts the 60 s again', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = 'held';
    world.timers.advance(30_000);
    world.timers.advance(29_000);
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    await flush();
    expect(writer.writeAnswers).toHaveLength(1);
    world.timers.advance(30_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.log).not.toContain('worker.post stop');
    expect(world.controller.getState().status).toBe('encoding');
    await world.controller.cancel();
    await run;
  });

  it('ends a silent worker as stalled, the message telling the state, the last sign, and the count', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.emit({ type: 'frame', done: 7 });
    await flush();
    world.timers.advance(30_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    world.timers.advance(1);
    const outcome = await run;
    expect(outcome).toMatchObject({ status: 'failed', failure: { code: 'stalled' } });
    const message = outcome.status === 'failed' ? outcome.failure.message : '';
    expect(message).toContain('encoding');
    expect(message).toContain('last sign: frame');
    expect(message).toContain('frames: 7');
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:failed']);
    world.expectNothingLeft();
  });

  it('ends a write that never answers as stalled, and aborts without waiting for it', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = 'held';
    toFinishing(worker, writer);
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    await flush();
    world.timers.advance(30_000);
    world.timers.advance(30_000);
    const outcome = await run;
    expect(outcome).toMatchObject({ status: 'failed', failure: { code: 'stalled' } });
    expect(outcome.status === 'failed' ? outcome.failure.message : '').toContain(
      'last sign: block',
    );
    expect(writer.abortCalls).toHaveLength(1);
    expect(writer.writeAnswers).toHaveLength(1);
    world.expectNothingLeft();
  });
});

describe('WD4: two waits, and a sleep', () => {
  const stalled = { status: 'failed', failure: { code: 'stalled' } };

  it('a firing 90 s after the last sign ends nothing: the waiting messages are read and the export ends as done', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    world.timers.advance(90_000);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
    world.expectNothingLeft();
  });

  it('without a sign, it then ends as stalled 30 s later', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    world.timers.advance(90_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    world.timers.advance(1);
    expect(await run).toMatchObject(stalled);
  });

  it('a firing more than 60 s late, as the first wait, starts both waits again', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    world.timers.advance(100_000);
    world.timers.advance(30_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    world.timers.advance(1);
    expect(await run).toMatchObject(stalled);
  });

  it('a firing more than 60 s late, as the second wait, starts both waits again', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    world.timers.advance(30_000);
    world.timers.advance(100_000);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    world.timers.advance(30_000);
    world.timers.advance(29_999);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    world.timers.advance(1);
    expect(await run).toMatchObject(stalled);
  });

  it('a second firing 59 s late counts', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    world.timers.advance(30_000);
    world.timers.advance(89_000);
    expect(await run).toMatchObject(stalled);
  });

  it('after a sleep, a sign that comes before the next firing keeps the export going', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    world.timers.advance(200_000);
    worker.emit({ type: 'frame', done: 3 });
    await flush();
    world.timers.advance(59_000);
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    await finishMovie(worker);
    expect(await run).toEqual({ status: 'done', file: FILE });
  });
});

describe('EN2, EN4, EN5: the clean-up', () => {
  it('goes in order: stop, terminate, abort, the lock, the sounds, then the ending', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const { run } = await toEncoding(world);
    world.lockCalls[0]?.grant();
    await flush();
    const before = world.log.length;
    await world.controller.cancel();
    await run;
    const order = world.log.slice(before).filter((entry) => !entry.startsWith('prepare'));
    expect(order).toEqual([
      'worker.post stop',
      'worker.terminate',
      'writer.abort',
      'hold.release',
      'sound.close v',
    ]);
  });

  it('terminates a worker that is silent after 2 s, and only then aborts the file', async () => {
    const world = createWorld();
    world.switches.stopMode = 'silent';
    const { run, writer, worker } = await toEncoding(world);
    const cancelled = world.controller.cancel();
    world.timers.advance(1_999);
    await flush();
    expect(worker.terminated).toBe(0);
    expect(writer.abortCalls).toEqual([]);
    world.timers.advance(1);
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(worker.terminated).toBe(1);
    expect(writer.abortCalls).toHaveLength(1);
    await run;
    world.expectNothingLeft();
  });

  const lastWords: ReadonlyArray<readonly [string, unknown]> = [
    ['stopped', { type: 'stopped' }],
    ['finished', { type: 'finished', bytes: 0 }],
    ['failed', { type: 'failed', failure: { code: 'render-failed', message: 'late' } }],
  ];

  it.each(lastWords)('cuts the 2 s short when the worker sends %s', async (_name, message) => {
    const world = createWorld();
    world.switches.stopMode = 'silent';
    const { run, writer, worker } = await toEncoding(world);
    const cancelled = world.controller.cancel();
    expect(world.timers.pending()).toBe(1);
    worker.emit(message);
    expect(worker.terminated).toBe(1);
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(writer.abortCalls).toHaveLength(1);
    await run;
    world.expectNothingLeft();
  });

  it('shows cancelling after a cancel and the old state after a failure, and answers start busy', async () => {
    const world = createWorld();
    world.switches.stopMode = 'silent';
    const first = await toEncoding(world);
    const cancelled = world.controller.cancel();
    expect(world.controller.getState().status).toBe('cancelling');
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'busy' });
    world.timers.advance(2_000);
    await cancelled;
    await first.run;

    const world2 = createWorld();
    world2.switches.stopMode = 'silent';
    const second = await toEncoding(world2);
    second.writer.writeMode = { code: 'io-error', message: 'no' };
    second.worker.emit({ type: 'frame', done: 240 });
    second.worker.emit({ type: 'finishing' });
    second.worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    await flush();
    expect(world2.controller.getState().status).toBe('finishing');
    expect(await world2.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'busy' });
    world2.timers.advance(2_000);
    expect(await second.run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
  });

  it('takes 12 s at most from the decision: 2 s for the worker and 10 s for the file', async () => {
    const world = createWorld();
    world.switches.stopMode = 'silent';
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile('silent');
    await flush();
    const cancelled = world.controller.cancel();
    world.timers.advance(2_000);
    await flush();
    world.timers.advance(9_999);
    await flush();
    expect(world.controller.getState().status).toBe('cancelling');
    world.timers.advance(1);
    expect(await cancelled).toEqual({ status: 'cancelled' });
    await run;
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:file-left']);
  });
});

// ---- C13: every ending ----

const FAILED_JOB = {
  status: 'failed',
  code: 'invalid-input',
  message: 'bad',
} as MediaJobAnswer<'prepared-audio'>;
const GONE_PROBE = { status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>;

function gapKeys(world: World): string[] {
  return world.diagnostics
    .map((diagnostic) => diagnostic.key)
    .filter((key) => key.startsWith('export:gap:'));
}

describe('DX1, DX2: a failure is reported once, with the ending', () => {
  const failedKeys = (world: World): string[] =>
    world.store
      .getState()
      .diagnostics.map((diagnostic) => diagnostic.key)
      .filter((key) => key === 'export:failed');

  it('done reports no failure', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    await finishMovie(worker);
    expect(await run).toMatchObject({ status: 'done' });
    expect(failedKeys(world)).toEqual([]);
  });

  it('cancelled reports no failure', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    await world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(failedKeys(world)).toEqual([]);
  });

  it('refused reports no failure', async () => {
    const world = createWorld({ project: EMPTY });
    expect(await world.controller.start(SETTINGS)).toEqual({ status: 'refused', reason: 'empty' });
    await flush();
    expect(failedKeys(world)).toEqual([]);
  });

  it('reports a failure once, kind export, with its code, the project name first, before the listeners', async () => {
    const world = createWorld({ file: { name: 'Trip.mmproj' } });
    const seen: string[][] = [];
    world.controller.subscribe((state) => {
      if (state.status === 'failed') seen.push(failedKeys(world));
    });
    const { run, worker } = await toEncoding(world);
    worker.emit({ type: 'failed', failure: { code: 'encode-failed', message: 'it broke' } });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'encode-failed' } });
    await flush();
    expect(world.diagnostics).toEqual([
      {
        key: 'export:failed',
        kind: 'export',
        code: 'encode-failed',
        message: 'Trip: it broke',
      },
    ]);
    expect(seen).toEqual([['export:failed']]);
  });

  it('leaves an earlier failure after a later success, and a later failure replaces it', async () => {
    const world = createWorld();
    const first = await toEncoding(world);
    first.worker.emit({ type: 'failed', failure: { code: 'encode-failed', message: 'one' } });
    await first.run;
    await flush();
    const second = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    const worker = world.workers[1];
    if (worker === undefined) throw new Error('no second worker');
    await finishMovie(worker);
    expect(await second).toMatchObject({ status: 'done' });
    expect(failedKeys(world)).toEqual(['export:failed']);
    const third = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    world.workers[2]?.emit({ type: 'failed', failure: { code: 'render-failed', message: 'two' } });
    await third;
    await flush();
    expect(world.store.getState().diagnostics).toEqual([
      expect.objectContaining({ key: 'export:failed', code: 'render-failed' }),
    ]);
  });
});

describe('DX3: a gap that was accepted is reported once', () => {
  const noSoundProject = WITH_SOUND;

  it('reports a plan problem when it is accepted, not before', async () => {
    const world = createWorld({ project: MISSING, file: { name: 'Trip.mmproj' } });
    expect(await world.controller.start(SETTINGS)).toMatchObject({ reason: 'problems' });
    await flush();
    expect(gapKeys(world)).toEqual([]);
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    expect(world.diagnostics).toEqual([
      {
        key: 'export:gap:photo-gone',
        kind: 'export',
        code: 'missing-asset',
        message: 'Trip: asset photo-gone is missing',
      },
    ]);
    await cancelAndSettle(world, run);
  });

  it('reports a sound that fails with consent, by its fingerprint', async () => {
    const world = createWorld({ project: noSoundProject });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    world.openFile();
    await flush();
    world.prepares[0]?.settle(FAILED_JOB);
    await flush();
    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: `export:gap:${fp('v')}`,
        kind: 'export',
        code: 'sound-not-prepared',
        fingerprint: fp('v'),
      }),
    ]);
    await cancelAndSettle(world, run);
  });

  it('reports a replaced file when it is accepted, with no gap from the worker', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    world.probes[0]?.settle(probed(fp('z')));
    await flush();
    world.openFile();
    await flush();
    expect(workerOf(world).sent.map((message) => (message as { type: string }).type)).toEqual([
      'start',
    ]);
    expect(world.diagnostics).toEqual([
      expect.objectContaining({ key: 'export:gap:photo-1', code: 'unreadable-asset' }),
    ]);
    await cancelAndSettle(world, run);
  });

  it('reports a file that failed its probe only when the worker lacks its picture', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    world.probes[0]?.settle(GONE_PROBE);
    await flush();
    world.openFile();
    await flush();
    expect(gapKeys(world)).toEqual([]);
    workerOf(world).emit({
      type: 'gap',
      gap: { kind: 'picture', assetId: asAssetId('photo-1'), reason: 'none' },
    });
    await flush();
    expect(world.diagnostics).toEqual([
      expect.objectContaining({ key: 'export:gap:photo-1', code: 'picture-missing' }),
    ]);
    await cancelAndSettle(world, run);
  });

  it('reports a sound the mix lacked, by its fingerprint', async () => {
    const world = createWorld({ project: noSoundProject });
    const { run, worker } = await toEncoding(world);
    worker.emit({
      type: 'gap',
      gap: { kind: 'sound', fingerprint: fp('v'), code: 'io-error', message: 'unreadable' },
    });
    await flush();
    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: `export:gap:${fp('v')}`,
        code: 'sound-missing',
        fingerprint: fp('v'),
      }),
    ]);
    await cancelAndSettle(world, run);
  });

  it('leaves one entry for the same gap in two exports', async () => {
    const world = createWorld({ project: MISSING });
    for (let turn = 0; turn < 2; turn += 1) {
      const run = world.controller.start(SETTINGS, { acceptProblems: true });
      await flush();
      await cancelAndSettle(world, run);
      await flush();
    }
    expect(gapKeys(world)).toEqual(['export:gap:photo-gone', 'export:gap:photo-gone']);
    expect(
      world.store.getState().diagnostics.filter((entry) => entry.key.startsWith('export:gap:')),
    ).toHaveLength(1);
  });

  it('reports nothing for a file that simply has no sound (PS3)', async () => {
    const world = createWorld({ project: noSoundProject });
    const run = world.controller.start(SETTINGS, { acceptProblems: true });
    await flush();
    world.openFile();
    await flush();
    world.prepares[0]?.settle({
      status: 'done',
      output: { audio: 'none' },
    } as MediaJobAnswer<'prepared-audio'>);
    await flush();
    expect(workerOf(world).sent).toHaveLength(1);
    expect(gapKeys(world)).toEqual([]);
    await cancelAndSettle(world, run);
  });
});

// ---- EN6: a port that breaks its contract ----

describe('EN6: a port that breaks its contract is treated as its failure', () => {
  const HOW = ['throws', 'rejects'] as const;

  async function toBlock(world: World, mode: 'write' | 'close', how: 'throws' | 'rejects') {
    const { run, writer, worker } = await toEncoding(world);
    if (mode === 'write') writer.writeMode = how;
    else writer.closeMode = how;
    return { run, worker };
  }

  it.each(HOW)('open that %s: file-failed, and no lock was asked for', async (how) => {
    const world = createWorld();
    if (how === 'throws') world.switches.openThrows = 'throw';
    const run = world.controller.start(SETTINGS);
    await flush();
    if (how === 'rejects') world.sinkCalls[0]?.reject(new Error('sink broke'));
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
    expect(world.lockCalls).toEqual([]);
    world.expectNothingLeft();
  });

  it.each(HOW)('write that %s: file-failed, the file aborted', async (how) => {
    const world = createWorld();
    const { run, worker } = await toBlock(world, 'write', how);
    worker.emit({ type: 'frame', done: 240 });
    worker.emit({ type: 'finishing' });
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
    expect(world.writers[0]?.abortCalls).toHaveLength(1);
    world.expectNothingLeft();
  });

  it.each(HOW)('close that %s: file-failed, the file aborted', async (how) => {
    const world = createWorld();
    const { run, worker } = await toBlock(world, 'close', how);
    await finishMovie(worker);
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'file-failed' } });
    expect(world.writers[0]?.abortCalls).toHaveLength(1);
    world.expectNothingLeft();
  });

  it.each(HOW)('abort that %s: the end is reported at once, with the file left', async (how) => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    if (how === 'throws') {
      world.sinkCalls[0]?.answer({
        ok: true,
        value: {
          write: () => Promise.resolve({ ok: true, value: undefined }),
          close: () => Promise.resolve({ ok: true, value: FILE }),
          abort: () => {
            throw new Error('abort broke');
          },
        },
      });
    } else {
      world.openFile('silent').abortAnswer.reject(new Error('abort broke'));
    }
    await flush();
    const cancelled = world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(await cancelled).toEqual({ status: 'cancelled' });
    expect(world.diagnostics.map((diagnostic) => diagnostic.key)).toEqual(['export:file-left']);
    expect(world.timers.pending()).toBe(0);
  });

  it.each(HOW)('acquire that %s: a lock that was refused, and the export goes on', async (how) => {
    const world = createWorld();
    if (how === 'throws') world.switches.acquireThrows = true;
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    if (how === 'rejects') world.lockCalls[0]?.reject(new Error('lock broke'));
    await flush();
    expect(world.controller.getState().status).toBe('encoding');
    expect(world.diagnostics).toEqual([
      expect.objectContaining({ key: 'export:not-awake', code: 'io-error' }),
    ]);
    await world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    world.expectNothingLeft();
  });

  it.each(HOW)('a probe that %s has failed: the asset is listed as unreadable', async (how) => {
    const world = createWorld({ probing: true });
    world.switches.probeMode = how;
    expect(await world.controller.start(SETTINGS)).toMatchObject({
      status: 'refused',
      reason: 'problems',
      problems: [{ code: 'unreadable-asset', reason: 'failed', assetId: 'photo-1' }],
    });
    expect(world.controller.getState()).toEqual({ status: 'idle' });
    world.expectNothingLeft();
  });

  it.each(HOW)('a job that %s has failed: sound-not-prepared, nothing left open', async (how) => {
    const world = createWorld({ project: WITH_SOUND });
    world.switches.prepareMode = how;
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    expect(await run).toMatchObject({
      status: 'failed',
      failure: { code: 'sound-not-prepared', fingerprints: [fp('v')] },
    });
    expect(world.writers[0]?.abortCalls).toHaveLength(1);
    expect(world.soundOpens).toEqual([]);
    world.expectNothingLeft();
  });

  it('a release that throws does not stop the clean-up, and its error comes in a later task', async () => {
    const world = createWorld();
    const run = world.controller.start(SETTINGS);
    await flush();
    const writer = world.openFile();
    await flush();
    world.lockCalls[0]?.answer({
      ok: true,
      value: {
        release() {
          throw new Error('release broke');
        },
      },
    });
    await flush();
    void world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(writer.abortCalls).toHaveLength(1);
    expect(() => world.timers.advance(0)).toThrow('release broke');
    world.expectNothingLeft();
  });

  it('a terminate that throws does not stop the clean-up, and its error comes in a later task', async () => {
    const world = createWorld();
    world.switches.terminateThrows = true;
    const { run, writer } = await toEncoding(world);
    void world.controller.cancel();
    expect(await run).toEqual({ status: 'cancelled' });
    expect(writer.abortCalls).toHaveLength(1);
    expect(() => world.timers.advance(0)).toThrow('terminate broke');
    world.expectNothingLeft();
  });
});

describe('EN6, PS7: a sound that breaks its contract', () => {
  const VIDEO_B: VideoAsset = {
    ...VIDEO,
    id: asAssetId('video-2'),
    fingerprint: fp('w'),
    fileName: 'video-2.mp4',
    locations: { windows: 'C:\\media\\video-2.mp4' },
  };
  const TWO: Project = projectOf(
    [PHOTO, VIDEO, VIDEO_B],
    [photoClip('clip-1', PHOTO), videoClip('clip-2', VIDEO), videoClip('clip-3', VIDEO_B)],
  );

  it.each(['throws', 'rejects'] as const)(
    'an opening that %s counts as a failed job',
    async (how) => {
      const world = createWorld({ project: WITH_SOUND });
      world.switches.soundMode = how;
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      world.prepares[0]?.settle(PREPARED);
      expect(await run).toMatchObject({
        status: 'failed',
        failure: { code: 'sound-not-prepared', fingerprints: [fp('v')] },
      });
      world.expectNothingLeft();
    },
  );

  it('a sound whose close throws leaves the others closed and the error for a later task', async () => {
    const world = createWorld({ project: TWO });
    world.switches.soundCloseThrows = 'v';
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    for (let turn = 0; turn < 2; turn += 1) {
      world.prepares[turn]?.settle(PREPARED);
      await flush();
    }
    await finishMovie(workerOf(world));
    expect(await run).toMatchObject({ status: 'done' });
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual([1, 1]);
    expect(() => world.timers.advance(0)).toThrow('sound close broke');
    world.expectNothingLeft();
  });
});

// ---- C13 part 2: every way out (T106), and two causes together (T107) ----

const GONE_PREPARE = { status: 'failed', message: 'gone' } as MediaJobAnswer<'prepared-audio'>;

// The ports as healthy as a new world's, for the export that follows an ending.
function heal(world: World): void {
  Object.assign(world.switches, {
    resolveFails: false,
    openThrows: 'no',
    acquireThrows: false,
    workerThrows: false,
    postThrows: false,
    stopMode: 'answers',
    soundMode: 'open',
    soundCloseThrows: undefined,
    probeMode: 'ok',
    prepareMode: 'ok',
    terminateThrows: false,
  });
  world.hooks.onResolve = undefined;
  world.hooks.onEncoders = undefined;
  world.hooks.onProbe = undefined;
  world.hooks.onSinkOpen = undefined;
  world.hooks.onPrepare = undefined;
  world.hooks.onStartWorker = undefined;
  world.hooks.onPost = undefined;
}

// EN7: a new export on the same controller, over healthy ports, ends as done.
async function nextExportEndsAsDone(world: World, project?: Project): Promise<void> {
  heal(world);
  if (project !== undefined) world.store.setDocument({ project, file: undefined, clean: true });
  const workersBefore = world.workers.length;
  const run = world.controller.start(SETTINGS);
  await flush();
  for (const call of world.encoderCalls) call.answer(EXPORT_ENCODERS);
  for (const probe of world.probes) {
    if (!probe.answered) probe.settle(probed(probe.location.includes('video') ? fp('v') : fp('a')));
  }
  await flush();
  world.openFile();
  await flush();
  for (const prepare of world.prepares) prepare.settle(PREPARED);
  await flush();
  expect(world.workers).toHaveLength(workersBefore + 1);
  const worker = world.workers[workersBefore];
  if (worker === undefined) throw new Error('no worker was made');
  await finishMovie(worker);
  expect(await run).toEqual({ status: 'done', file: FILE });
  world.expectNothingLeft();
}

interface Way {
  readonly world: WorldOptions;
  /** Does the way out, and gives the ending. */
  readonly out: (world: World) => Promise<ExportOutcome>;
  readonly ended: object;
  /** The project the next export is made of, where the way out left a different one open. */
  readonly next?: Project;
  /** A disposed controller takes no new export (CM1): the next `start` is refused instead. */
  readonly disposed?: true;
  /** Row-specific facts that EN3's check does not know. */
  readonly then?: (world: World) => Promise<void> | void;
}

async function grantedAtEncoding(world: World) {
  const reached = await toEncoding(world);
  world.lockCalls[0]?.grant();
  await flush();
  return reached;
}

async function releasedLate(world: World): Promise<void> {
  world.lockCalls[0]?.grant();
  await flush();
  expect(world.lockCalls[0]?.released).toBe(1);
}

const WAYS: ReadonlyArray<readonly [string, Way]> = [
  [
    '1 refused at once',
    {
      world: { open: false },
      out: (world) => world.controller.start(SETTINGS),
      ended: { status: 'refused', reason: 'no-document' },
      next: PHOTOS,
      then: (world) => {
        expect(world.controller.getState()).toEqual({ status: 'idle' });
        expect(world.log).toEqual([]);
      },
    },
  ],
  [
    '2 problems without consent',
    {
      world: { project: MISSING },
      out: (world) => world.controller.start(SETTINGS),
      ended: { status: 'refused', reason: 'problems' },
      next: PHOTOS,
      then: (world) => {
        expect(world.controller.getState()).toEqual({ status: 'idle' });
        expect(world.sinkCalls).toEqual([]);
      },
    },
  ],
  [
    '3 no encoder',
    {
      world: { encoders: 'held' },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.encoderCalls[0]?.answer({ video: 'unsupported', audio: undefined, maxDecoders: 2 });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'unsupported' } },
      then: (world) => {
        expect(world.sinkCalls).toEqual([]);
        expect(world.probes).toEqual([]);
      },
    },
  ],
  [
    '4 cancel while checking',
    {
      world: { probing: true },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        await world.controller.cancel();
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => {
        expect(world.probes.filter((probe) => !probe.cancelled)).toEqual([]);
        expect(world.sinkCalls).toEqual([]);
      },
    },
  ],
  [
    '5 dialog dismissed',
    {
      world: {},
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.sinkCalls[0]?.answer({ ok: false, failure: { code: 'cancelled', message: 'no' } });
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => expect(world.writers).toEqual([]),
    },
  ],
  [
    '6 the file does not open',
    {
      world: {},
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.sinkCalls[0]?.answer({ ok: false, failure: { code: 'no-space', message: 'full' } });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'no-space' } },
      then: (world) => expect(world.writers).toEqual([]),
    },
  ],
  [
    '7 cancel while opening',
    {
      world: {},
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        const cancelled = world.controller.cancel();
        world.openFile();
        await cancelled;
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls).toEqual([]);
      },
    },
  ],
  [
    '8 a sound cannot be prepared',
    {
      world: { project: WITH_SOUND },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.openFile();
        await flush();
        world.prepares[0]?.settle(GONE_PREPARE);
        return run;
      },
      ended: { status: 'failed', failure: { code: 'sound-not-prepared' } },
      then: async (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.soundOpens).toEqual([]);
        await releasedLate(world);
      },
    },
  ],
  [
    '9 cancel while preparing',
    {
      world: { project: WITH_SOUND },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.openFile();
        await flush();
        await world.controller.cancel();
        return run;
      },
      ended: { status: 'cancelled' },
      then: async (world) => {
        expect(world.prepares.filter((prepare) => !prepare.cancelled)).toEqual([]);
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        await releasedLate(world);
      },
    },
  ],
  [
    '10 the worker does not start',
    {
      world: {},
      out: async (world) => {
        world.switches.workerThrows = true;
        const run = world.controller.start(SETTINGS);
        await flush();
        world.openFile();
        return run;
      },
      ended: { status: 'failed', failure: { code: 'worker-failed' } },
      then: async (world) => {
        expect(world.workers).toEqual([]);
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        await releasedLate(world);
      },
    },
  ],
  [
    '11 the worker sends failed',
    {
      world: {},
      out: async (world) => {
        const { run, worker } = await grantedAtEncoding(world);
        worker.emit({ type: 'failed', failure: { code: 'render-failed', message: 'broke' } });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'render-failed' } },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log).not.toContain('worker.post stop');
      },
    },
  ],
  [
    '12 a write fails',
    {
      world: {},
      out: async (world) => {
        const { run, writer, worker } = await grantedAtEncoding(world);
        writer.writeMode = { code: 'no-space', message: 'full' };
        worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'no-space' } },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log).toContain('worker.post stop');
      },
    },
  ],
  [
    '13 cancel while encoding, a write in flight',
    {
      world: {},
      out: async (world) => {
        const { run, writer, worker } = await grantedAtEncoding(world);
        writer.writeMode = 'held';
        worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
        await flush();
        const cancelled = world.controller.cancel();
        await flush();
        expect(writer.abortCalls).toHaveLength(1);
        writer.writeAnswers[0]?.resolve({ ok: true, value: undefined });
        await cancelled;
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => {
        expect(world.log).toContain('worker.post stop');
        expect(world.lockCalls[0]?.released).toBe(1);
      },
    },
  ],
  [
    '14 the worker breaks',
    {
      world: {},
      out: async (world) => {
        const { run, worker } = await grantedAtEncoding(world);
        worker.emitError();
        return run;
      },
      ended: { status: 'failed', failure: { code: 'worker-failed' } },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log).not.toContain('worker.post stop');
      },
    },
  ],
  [
    '15 no sign of life',
    {
      world: {},
      out: async (world) => {
        const { run } = await grantedAtEncoding(world);
        world.timers.advance(30_000);
        world.timers.advance(30_000);
        return run;
      },
      ended: { status: 'failed', failure: { code: 'stalled' } },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log).toContain('worker.post stop');
      },
    },
  ],
  [
    '16 close() fails',
    {
      world: {},
      out: async (world) => {
        const { run, writer } = await toClosing(world);
        world.lockCalls[0]?.grant();
        writer.closeAnswer.resolve({ ok: false, failure: { code: 'io-error', message: 'no' } });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'file-failed' } },
      then: (world) => {
        expect(world.writers[0]?.abortCalls).toHaveLength(1);
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log.indexOf('worker.terminate')).toBeLessThan(
          world.log.indexOf('writer.close'),
        );
      },
    },
  ],
  [
    '17 cancel during close(), abort() wins',
    {
      world: {},
      out: async (world) => {
        const { run, writer } = await toClosing(world);
        world.lockCalls[0]?.grant();
        const cancelled = world.controller.cancel();
        await flush();
        expect(writer.abortCalls).toHaveLength(1);
        writer.closeAnswer.resolve({ ok: false, failure: { code: 'io-error', message: 'no' } });
        expect(await cancelled).toEqual({ status: 'cancelled' });
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => {
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.diagnostics).toEqual([]);
      },
    },
  ],
  [
    '18 cancel during close(), close() wins',
    {
      world: {},
      out: async (world) => {
        const { run, writer } = await toClosing(world);
        world.lockCalls[0]?.grant();
        const cancelled = world.controller.cancel();
        await flush();
        writer.closeAnswer.resolve({ ok: true, value: FILE });
        expect(await cancelled).toEqual({ status: 'done', file: FILE });
        return run;
      },
      ended: { status: 'done', file: FILE },
      then: (world) => {
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.diagnostics).toEqual([]);
      },
    },
  ],
  [
    '19 no answer from close() for 60 s',
    {
      world: {},
      out: async (world) => {
        const { run, writer } = await toClosing(world);
        world.lockCalls[0]?.grant();
        world.timers.advance(30_000);
        world.timers.advance(30_000);
        await flush();
        expect(writer.abortCalls).toHaveLength(1);
        writer.closeAnswer.resolve({ ok: false, failure: { code: 'io-error', message: 'no' } });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'stalled' } },
      then: (world) => expect(world.lockCalls[0]?.released).toBe(1),
    },
  ],
  [
    '20 success',
    {
      world: {},
      out: async (world) => {
        const { run, worker } = await grantedAtEncoding(world);
        await finishMovie(worker);
        return run;
      },
      ended: { status: 'done', file: FILE },
      then: (world) => {
        expect(world.lockCalls[0]?.released).toBe(1);
        expect(world.log.indexOf('worker.terminate')).toBeLessThan(
          world.log.indexOf('writer.close'),
        );
        expect(world.writers[0]?.abortCalls).toEqual([]);
      },
    },
  ],
  ...REACH.map(([state, options, reach]): readonly [string, Way] => [
    `21 dispose in ${state}`,
    {
      world: options,
      out: async (world) => {
        const { run } = await reach(world);
        const disposed = world.controller.dispose();
        answerOpening(world);
        await disposed;
        return run;
      },
      ended: { status: 'cancelled' },
      disposed: true,
    },
  ]),
  [
    '22 the session is closed first, while checking',
    {
      world: { probing: true },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        for (const probe of world.probes) probe.settle({ status: 'cancelled' });
        return run;
      },
      ended: { status: 'refused', reason: 'problems' },
      next: PHOTOS,
    },
  ],
  [
    '22 the session is closed first, while preparing',
    {
      world: { project: WITH_SOUND },
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.openFile();
        await flush();
        world.prepares[0]?.settle({ status: 'cancelled' });
        return run;
      },
      ended: { status: 'failed', failure: { code: 'sound-not-prepared' } },
    },
  ],
  [
    '22 the session is closed first, while encoding',
    {
      world: { project: WITH_SOUND },
      out: async (world) => {
        const { run, worker } = await toEncoding(world);
        for (const prepare of world.prepares) prepare.settle({ status: 'cancelled' });
        await flush();
        expect(world.controller.getState().status).toBe('encoding');
        await finishMovie(worker);
        return run;
      },
      ended: { status: 'done', file: FILE },
    },
  ],
  [
    '23 abort() does not answer in 10 s',
    {
      world: {},
      out: async (world) => {
        const run = world.controller.start(SETTINGS);
        await flush();
        world.openFile('silent');
        await flush();
        world.lockCalls[0]?.grant();
        void world.controller.cancel();
        await flush();
        world.timers.advance(10_000);
        return run;
      },
      ended: { status: 'cancelled' },
      then: (world) => {
        expect(world.diagnostics.map((entry) => entry.key)).toEqual(['export:file-left']);
        expect(world.lockCalls[0]?.released).toBe(1);
      },
    },
  ],
  [
    '24 the lock is refused',
    {
      world: {},
      out: async (world) => {
        const { run, worker } = await toEncoding(world);
        world.lockCalls[0]?.answer({
          ok: false,
          failure: { code: 'permission-denied', message: 'no' },
        });
        await flush();
        expect(world.controller.getState().status).toBe('encoding');
        await finishMovie(worker);
        return run;
      },
      ended: { status: 'done', file: FILE },
      then: (world) => {
        expect(world.diagnostics.map((entry) => entry.key)).toEqual(['export:not-awake']);
        expect(world.lockCalls[0]?.released).toBe(0);
      },
    },
  ],
];

describe('EN1 to EN7, EF8, WP10, CM11: every way out, and then a new export', () => {
  it.each(WAYS)('row %s', async (_row, way) => {
    const world = createWorld(way.world);
    const outcome = await way.out(world);
    expect(outcome).toMatchObject(way.ended);
    expect(world.controller.getState().status).toBe(
      outcome.status === 'refused' ? 'idle' : outcome.status,
    );
    expect(world.diagnostics.filter((entry) => entry.key === 'export:failed')).toHaveLength(
      outcome.status === 'failed' ? 1 : 0,
    );
    world.expectNothingLeft();
    await way.then?.(world);
    if (way.disposed === true) {
      expect(await world.controller.start(SETTINGS)).toEqual({
        status: 'refused',
        reason: 'disposed',
      });
      return;
    }
    await nextExportEndsAsDone(world, way.next);
  });
});

interface Cause {
  /** Brings it about during `encoding`; a cancel or a dispose gives back its promise. */
  readonly act: (world: World, parts: { worker: FakeWorker; writer: FakeWriter }) => unknown;
  readonly ended: object;
  /** The failed write is decided only when the write is answered, so a later cause must follow it. */
  readonly settles?: true;
}

const CAUSES: Record<string, Cause> = {
  cancel: { act: (world) => world.controller.cancel(), ended: { status: 'cancelled' } },
  dispose: { act: (world) => world.controller.dispose(), ended: { status: 'cancelled' } },
  'worker failure': {
    act: (_world, { worker }) =>
      worker.emit({ type: 'failed', failure: { code: 'render-failed', message: 'broke' } }),
    ended: { status: 'failed', failure: { code: 'render-failed' } },
  },
  'failed write': {
    act: (_world, { worker, writer }) => {
      writer.writeMode = { code: 'no-space', message: 'full' };
      worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    },
    ended: { status: 'failed', failure: { code: 'no-space' } },
    settles: true,
  },
  'worker error': {
    act: (_world, { worker }) => worker.emitError(),
    ended: { status: 'failed', failure: { code: 'worker-failed' } },
  },
  watchdog: {
    act: (world) => {
      world.timers.advance(30_000);
      world.timers.advance(30_000);
    },
    ended: { status: 'failed', failure: { code: 'stalled' } },
  },
};

const PAIRS = Object.keys(CAUSES).flatMap((first) =>
  Object.keys(CAUSES)
    .filter((second) => second !== first)
    .map((second): readonly [string, string] => [first, second]),
);

describe('EN1: two causes together, the first decides', () => {
  it('has fifteen pairs in both orders', () => {
    expect(PAIRS).toHaveLength(30);
  });

  it.each(PAIRS)('%s, then %s', async (first, second) => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    const parts = { worker, writer };
    const a = CAUSES[first];
    const b = CAUSES[second];
    if (a === undefined || b === undefined) throw new Error('no such cause');
    const answers = [a.act(world, parts)];
    if (a.settles === true) await flush();
    answers.push(b.act(world, parts));
    const outcome = await run;
    expect(outcome).toMatchObject(a.ended);
    expect(world.controller.getState()).toMatchObject(a.ended);
    // A cancel that comes second answers with the ending that was decided first (CM8).
    for (const answer of answers) {
      if (answer instanceof Promise) await answer;
    }
    const cancelAnswer =
      first === 'cancel' ? answers[0] : second === 'cancel' ? answers[1] : undefined;
    if (cancelAnswer !== undefined) {
      // After a failed write the ending is reported within the same turn: nothing is left to cancel.
      expect(await cancelAnswer).toEqual(a.settles === true ? { status: 'not-running' } : outcome);
    }
    expect(world.diagnostics.filter((entry) => entry.key === 'export:failed')).toHaveLength(
      outcome.status === 'failed' ? 1 : 0,
    );
    await flush();
    world.expectNothingLeft();
    if (first !== 'dispose' && second !== 'dispose') await nextExportEndsAsDone(world);
  });
});

// ---- C14: orders and listeners (T69, T70, T73, T75, T76) ----

type Command = 'start' | 'cancel' | 'dispose';
type PortHook = 'onResolve' | 'onSinkOpen' | 'onPrepare' | 'onStartWorker' | 'onPost';

interface PortCase {
  readonly name: string;
  readonly hook: PortHook;
  readonly world: WorldOptions;
  /** Runs to the point where the port is called; the hook fires on the way. */
  readonly reach: (world: World) => Promise<{ readonly run: Promise<ExportOutcome> }>;
}

const PORT_CASES: readonly PortCase[] = [
  {
    name: 'resolveAsset',
    hook: 'onResolve',
    world: {},
    reach: (world) => Promise.resolve({ run: world.controller.start(SETTINGS) }),
  },
  {
    name: 'sink.open',
    hook: 'onSinkOpen',
    world: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      return { run };
    },
  },
  {
    name: 'prepareAudio',
    hook: 'onPrepare',
    world: { project: WITH_SOUND },
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
  },
  {
    name: 'startExportWorker',
    hook: 'onStartWorker',
    world: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
  },
  {
    name: 'postMessage',
    hook: 'onPost',
    world: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
  },
];

interface Inside {
  before?: ExportState;
  after?: ExportState;
  answer?: Promise<unknown>;
}

// Arms the port's hook: once, it calls `command` and records the state around the call.
function callFromPort(world: World, hook: PortHook, command: Command, inside: Inside): void {
  world.hooks[hook] = (type?: string) => {
    if (hook === 'onPost' && type !== 'start') return;
    world.hooks[hook] = undefined;
    inside.before = world.controller.getState();
    inside.answer =
      command === 'start'
        ? world.controller.start(SETTINGS)
        : command === 'cancel'
          ? world.controller.cancel()
          : world.controller.dispose();
    inside.after = world.controller.getState();
  };
}

describe('NM1: a command from inside a port waits its turn', () => {
  const rows = PORT_CASES.flatMap((port) =>
    (['start', 'cancel', 'dispose'] as const).map((command) => [port.name, command, port] as const),
  );

  it.each(rows)('from inside %s: %s', async (_name, command, port) => {
    const world = createWorld(port.world);
    const inside: Inside = {};
    callFromPort(world, port.hook, command, inside);
    const { run } = await port.reach(world);
    expect(inside.answer).toBeDefined();
    // The state read right after the call is the one before it: the command has not been handled yet.
    expect(inside.after).toEqual(inside.before);
    if (command === 'start') {
      expect(await inside.answer).toEqual({ status: 'refused', reason: 'busy' });
      await cancelAndSettle(world, run);
    } else {
      await flush();
      answerOpening(world);
      await flush();
      expect(await run).toEqual({ status: 'cancelled' });
      if (command === 'cancel') expect(await inside.answer).toEqual({ status: 'cancelled' });
      else await inside.answer;
      expect(world.controller.getState().status).toBe('cancelled');
      if (command === 'dispose') {
        expect(await world.controller.start(SETTINGS)).toEqual({
          status: 'refused',
          reason: 'disposed',
        });
      }
    }
    await flush();
    world.expectNothingLeft();
  });

  it('waits a worker message from inside the postMessage of start until that input ends', async () => {
    const world = createWorld();
    let before: ExportState | undefined;
    let after: ExportState | undefined;
    world.hooks.onPost = (type) => {
      if (type !== 'start') return;
      world.hooks.onPost = undefined;
      before = world.controller.getState();
      workerOf(world).emit({ type: 'frame', done: 7 });
      after = world.controller.getState();
    };
    const { run } = await toEncoding(world);
    expect(after).toEqual(before);
    world.timers.advance(1000);
    await flush();
    expect(world.controller.getState()).toMatchObject({
      status: 'encoding',
      frames: { done: 7 },
    });
    await cancelAndSettle(world, run);
    world.expectNothingLeft();
  });
});

describe('NM2: a port sees the new state', () => {
  const rows: ReadonlyArray<readonly [string, PortCase, ExportState['status']]> = [
    ['sink.open', PORT_CASES[1] as PortCase, 'opening'],
    ['prepareAudio', PORT_CASES[2] as PortCase, 'preparing'],
    ['startExportWorker', PORT_CASES[3] as PortCase, 'encoding'],
    ['postMessage', PORT_CASES[4] as PortCase, 'encoding'],
  ];

  it.each(rows)('%s reads %s from getState()', async (_name, port, status) => {
    const world = createWorld(port.world);
    let seen: ExportState | undefined;
    world.hooks[port.hook] = (type?: string) => {
      if (port.hook === 'onPost' && type !== 'start') return;
      world.hooks[port.hook] = undefined;
      seen = world.controller.getState();
    };
    const { run } = await port.reach(world);
    expect(seen?.status).toBe(status);
    await cancelAndSettle(world, run);
  });

  it('resolveAsset reads the state of the compile, before the run begins', async () => {
    const world = createWorld();
    let seen: ExportState | undefined;
    world.hooks.onResolve = () => {
      world.hooks.onResolve = undefined;
      seen = world.controller.getState();
    };
    const run = world.controller.start(SETTINGS);
    expect(seen).toEqual({ status: 'idle' });
    await cancelAndSettle(world, run);
  });
});

describe('NM5, DX2: the order of a round', () => {
  it('tells the diagnostics, then the listeners in order, then the promises of start, cancel, and dispose', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    const mark = world.log.length;
    for (const name of ['first', 'second']) {
      world.controller.subscribe((state) => {
        if (state.status === 'failed') world.log.push(`told ${name}`);
      });
    }
    worker.emitError();
    const cancelled = world.controller.cancel().then(() => world.log.push('settled cancel'));
    const disposed = world.controller.dispose().then(() => world.log.push('settled dispose'));
    void run.then(() => world.log.push('settled start'));
    await Promise.all([cancelled, disposed, run]);
    expect(
      world.log.slice(mark).filter((entry) => /^(diagnostic|told|settled)/.test(entry)),
    ).toEqual([
      'diagnostic export:failed',
      'told first',
      'told second',
      'settled start',
      'settled cancel',
      'settled dispose',
    ]);
    world.expectNothingLeft();
  });

  it('reports the diagnostic before any listener is called', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    world.controller.subscribe((state) => world.log.push(`listener ${state.status}`));
    worker.emitError();
    await run;
    const order = world.log.filter(
      (entry) => entry === 'diagnostic export:failed' || entry === 'listener failed',
    );
    expect(order).toEqual(['diagnostic export:failed', 'listener failed']);
  });
});

const RUNNING_STATES: readonly string[] = [
  'checking',
  'opening',
  'preparing',
  'encoding',
  'finishing',
  'cancelling',
];

function reachNamed(name: string): readonly [WorldOptions, (world: World) => Promise<Reached>] {
  const row = REACH.find(([status]) => status === name);
  if (row === undefined) throw new Error(`no way to reach ${name}`);
  return [row[1], row[2]];
}

// The ten states a listener is told, each with the way to a round that tells it.
const TOLD: ReadonlyArray<
  readonly [ExportState['status'], WorldOptions, (world: World) => Promise<Reached>]
> = [
  [
    'idle',
    { probing: true },
    async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>);
      await flush();
      return { run };
    },
  ],
  ['checking', ...reachNamed('checking')],
  ['opening', ...reachNamed('opening')],
  ['preparing', ...reachNamed('preparing')],
  ['encoding', ...reachNamed('encoding')],
  ['finishing', ...reachNamed('finishing')],
  [
    'cancelling',
    {},
    async (world) => {
      world.switches.stopMode = 'silent';
      const { run } = await toEncoding(world);
      void world.controller.cancel();
      await flush();
      return { run };
    },
  ],
  [
    'done',
    {},
    async (world) => {
      const { run, worker } = await toEncoding(world);
      await finishMovie(worker);
      return { run };
    },
  ],
  [
    'cancelled',
    {},
    async (world) => {
      const { run } = await toEncoding(world);
      await world.controller.cancel();
      await flush();
      return { run };
    },
  ],
  [
    'failed',
    {},
    async (world) => {
      const { run, worker } = await toEncoding(world);
      worker.emitError();
      await flush();
      return { run };
    },
  ],
];

// Lets whatever is left of a run end: the file is answered, the stop that never answers is given up.
async function endWhatIsLeft(world: World): Promise<void> {
  for (let turn = 0; turn < 3; turn += 1) {
    await flush();
    answerOpening(world);
    world.timers.advance(2_000);
  }
  await flush();
}

describe('NM8: a command from the first of two listeners', () => {
  const rows = TOLD.flatMap(([status, options, reach]) =>
    (['start', 'cancel', 'dispose'] as const).map(
      (command) => [status, command, options, reach] as const,
    ),
  );

  it.each(rows)('told %s: %s', async (status, command, options, reach) => {
    const world = createWorld(options);
    const seen: string[] = [];
    let answer: Promise<unknown> | undefined;
    world.controller.subscribe((state) => {
      seen.push(`first ${state.status}`);
      if (state.status !== status || answer !== undefined) return;
      answer =
        command === 'start'
          ? world.controller.start(SETTINGS)
          : command === 'cancel'
            ? world.controller.cancel()
            : world.controller.dispose();
    });
    world.controller.subscribe((state) => seen.push(`second ${state.status}`));
    const { run } = await reach(world);
    await flush();
    expect(answer).toBeDefined();
    // The second listener still gets the state that was noted.
    expect(seen.filter((entry) => entry.endsWith(` ${status}`))).toEqual([
      `first ${status}`,
      `second ${status}`,
    ]);
    const running = RUNNING_STATES.includes(status);
    if (command === 'start') {
      if (running) {
        expect(await answer).toEqual({ status: 'refused', reason: 'busy' });
        await endWhatIsLeft(world);
        await world.controller.cancel();
      } else {
        // An ending or idle takes a new export (NM13).
        expect(RUNNING_STATES).toContain(world.controller.getState().status);
        await cancelAndSettle(world, answer as Promise<ExportOutcome>);
      }
    } else if (command === 'cancel') {
      await endWhatIsLeft(world);
      const outcome = (await answer) as { readonly status: string };
      if (!running) expect(outcome).toEqual({ status: 'not-running' });
      else expect(['cancelled', 'done']).toContain(outcome.status);
    } else {
      await endWhatIsLeft(world);
      await answer;
      const told = seen.length;
      await flush();
      expect(seen).toHaveLength(told);
      expect(await world.controller.start(SETTINGS)).toEqual({
        status: 'refused',
        reason: 'disposed',
      });
    }
    await run;
    await flush();
    world.expectNothingLeft();
  });

  it('lets the first listener subscribe another, which hears the next round only', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen: string[] = [];
    let added = false;
    world.controller.subscribe((state) => {
      seen.push(`first ${state.status}`);
      if (added) return;
      added = true;
      world.controller.subscribe((next) => seen.push(`added ${next.status}`));
    });
    world.controller.subscribe((state) => seen.push(`second ${state.status}`));
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await run;
    expect(seen).toEqual([
      'first checking',
      'second checking',
      'first cancelled',
      'second cancelled',
      'added cancelled',
    ]);
  });

  it('lets the first listener remove the second, which then hears nothing', async () => {
    const world = createWorld({ encoders: 'held' });
    const seen: string[] = [];
    const second: { remove?: () => void } = {};
    world.controller.subscribe((state) => {
      seen.push(`first ${state.status}`);
      second.remove?.();
    });
    second.remove = world.controller.subscribe((state) => seen.push(`second ${state.status}`));
    const run = world.controller.start(SETTINGS);
    await flush();
    await world.controller.cancel();
    await run;
    expect(seen.filter((entry) => entry.startsWith('second'))).toEqual([]);
    expect(seen.filter((entry) => entry.startsWith('first'))).toEqual([
      'first checking',
      'first cancelled',
    ]);
  });
});

describe('NM9: a command from a listener of the store', () => {
  const CASES: ReadonlyArray<readonly [string, boolean, (world: World) => Promise<Reached>]> = [
    [
      'export:failed',
      false,
      async (world) => {
        const { run, worker } = await toEncoding(world);
        worker.emitError();
        await flush();
        return { run };
      },
    ],
    [
      'export:not-awake',
      true,
      async (world) => {
        const { run } = await toEncoding(world);
        world.lockCalls[0]?.answer({
          ok: false,
          failure: { code: 'permission-denied', message: 'no' },
        });
        await flush();
        return { run };
      },
    ],
  ];
  const rows = CASES.flatMap(([key, running, reach]) =>
    (['start', 'cancel', 'dispose'] as const).map(
      (command) => [key, command, running, reach] as const,
    ),
  );

  it.each(rows)('at %s: %s', async (key, command, running, reach) => {
    const world = createWorld();
    let answer: Promise<unknown> | undefined;
    world.store.subscribe(() => {
      if (answer !== undefined) return;
      if (!world.store.getState().diagnostics.some((entry) => entry.key === key)) return;
      answer =
        command === 'start'
          ? world.controller.start(SETTINGS)
          : command === 'cancel'
            ? world.controller.cancel()
            : world.controller.dispose();
    });
    const { run } = await reach(world);
    expect(answer).toBeDefined();
    if (command === 'start') {
      if (running) {
        expect(await answer).toEqual({ status: 'refused', reason: 'busy' });
        await world.controller.cancel();
      } else {
        await cancelAndSettle(world, answer as Promise<ExportOutcome>);
      }
    } else if (command === 'cancel') {
      await endWhatIsLeft(world);
      expect(await answer).toEqual(running ? { status: 'cancelled' } : { status: 'not-running' });
    } else {
      await endWhatIsLeft(world);
      await answer;
      expect(await world.controller.start(SETTINGS)).toEqual({
        status: 'refused',
        reason: 'disposed',
      });
    }
    await run;
    await flush();
    world.expectNothingLeft();
  });

  it('allows a cancel from a store listener called by an edit of the app', async () => {
    const world = createWorld();
    const { run } = await toEncoding(world);
    let answer: Promise<unknown> | undefined;
    world.store.subscribe(() => {
      answer ??= world.controller.cancel();
    });
    world.store.setDocument({ project: PHOTOS, file: undefined, clean: true });
    expect(answer).toBeDefined();
    await endWhatIsLeft(world);
    expect(await answer).toEqual({ status: 'cancelled' });
    expect(await run).toEqual({ status: 'cancelled' });
    world.expectNothingLeft();
  });
});

// ---- C14 part 3: late answers (T71) ----

type LastWorld = ReturnType<typeof createWorld>;

const lastWorkerOf = (world: LastWorld): FakeWorker => {
  const worker = world.workers[world.workers.length - 1];
  if (worker === undefined) throw new Error('no worker was made');
  return worker;
};

interface LateRow {
  readonly name: string;
  readonly options: WorldOptions;
  /** Starts a run and brings it to the point where the answer is outstanding. */
  readonly reach: (world: LastWorld) => Promise<{ readonly run: Promise<ExportOutcome> }>;
  readonly status: ExportState['status'];
  /** Ends the run while the answer is outstanding. */
  readonly end: (world: LastWorld) => Promise<void>;
  /** The answer, late; the first run's own. */
  readonly late: (world: LastWorld) => void;
  /** What the late answer must have cleaned up. */
  readonly cleaned: (world: LastWorld) => void;
}

const LATE_ROWS: readonly LateRow[] = [
  {
    name: 'a probe',
    options: { probing: true },
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      return { run };
    },
    status: 'checking',
    end: async (world) => {
      await world.controller.cancel();
    },
    late: (world) => world.probes[0]?.settle(probed(fp('a'))),
    cleaned: (world) => expect(world.sinkCalls).toEqual([]),
  },
  {
    name: 'a lock',
    options: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
    status: 'encoding',
    end: async (world) => {
      await world.controller.cancel();
    },
    late: (world) => world.lockCalls[0]?.grant(),
    cleaned: (world) => expect(world.lockCalls[0]?.released).toBe(1),
  },
  {
    name: 'a job',
    options: { project: WITH_SOUND },
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile();
      await flush();
      return { run };
    },
    status: 'preparing',
    end: async (world) => {
      await world.controller.cancel();
    },
    late: (world) => world.prepares[0]?.settle(PREPARED),
    cleaned: (world) => {
      expect(world.prepares[0]?.cancelled).toBe(true);
      expect(world.soundOpens).toEqual([]);
    },
  },
  {
    name: 'a write',
    options: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      const writer = world.openFile();
      writer.writeMode = 'held';
      await flush();
      lastWorkerOf(world).emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
      await flush();
      expect(writer.writeAnswers).toHaveLength(1);
      return { run };
    },
    status: 'encoding',
    end: async (world) => {
      await world.controller.cancel();
    },
    late: (world) =>
      world.writers[0]?.writeAnswers[0]?.resolve({
        ok: false,
        failure: { code: 'io-error', message: 'late' },
      }),
    cleaned: (world) => {
      expect(world.writers[0]?.abortCalls).toHaveLength(1);
      expect(world.writers[0]?.closeCalls).toBe(0);
    },
  },
  {
    name: 'a close',
    options: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      const writer = world.openFile('silent');
      writer.closeMode = 'held';
      await flush();
      const worker = lastWorkerOf(world);
      worker.emit({ type: 'frame', done: 240 });
      worker.emit({ type: 'finishing' });
      worker.emit({ type: 'finished', bytes: 0 });
      await flush();
      expect(writer.closeCalls).toBe(1);
      return { run };
    },
    status: 'finishing',
    end: async (world) => {
      const cancelled = world.controller.cancel();
      world.timers.advance(10_000);
      await cancelled;
    },
    late: (world) => world.writers[0]?.closeAnswer.resolve({ ok: true, value: FILE }),
    cleaned: (world) => expect(world.writers[0]?.abortCalls).toHaveLength(1),
  },
];

describe('NM3: an answer that comes after its run ended', () => {
  it.each(LATE_ROWS)('$name, with nothing running', async (row) => {
    const world = createWorld(row.options);
    const { run } = await row.reach(world);
    expect(world.controller.getState().status).toBe(row.status);
    await row.end(world);
    expect(await run).toEqual({ status: 'cancelled' });
    const before = world.controller.getState();
    const diagnostics = [...world.diagnostics];
    const log = world.log.length;
    row.late(world);
    await flush();
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toEqual(diagnostics);
    expect(world.log.slice(log).filter((entry) => entry.startsWith('worker.post'))).toEqual([]);
    row.cleaned(world);
    world.expectNothingLeft();
  });

  it.each(LATE_ROWS)('$name, during the next run', async (row) => {
    const world = createWorld(row.options);
    const first = await row.reach(world);
    await row.end(world);
    await first.run;
    const diagnostics = [...world.diagnostics];
    const second = await row.reach(world);
    const before = world.controller.getState();
    expect(before).toMatchObject({ status: row.status, run: { number: 2 } });
    const posted = world.log.filter((entry) => entry.startsWith('worker.post')).length;
    row.late(world);
    await flush();
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toEqual(diagnostics);
    expect(world.log.filter((entry) => entry.startsWith('worker.post'))).toHaveLength(posted);
    row.cleaned(world);
    expect(world.lockCalls[1]?.released ?? 0).toBe(0);
    void world.controller.cancel();
    for (let turn = 0; turn < 3; turn += 1) {
      await flush();
      answerOpening(world);
      world.timers.advance(10_000);
    }
    await second.run;
  });
});

describe('NM3: a file that is opened after its run was asked to end', () => {
  it.each(['cancel', 'dispose'] as const)(
    'by a %s: the writer is aborted and nothing else changes',
    async (command) => {
      const world = createWorld();
      const run = world.controller.start(SETTINGS);
      await flush();
      const ended = world.controller[command]();
      await flush();
      expect(world.controller.getState().status).toBe('cancelling');
      const writer = world.openFile();
      expect(await run).toEqual({ status: 'cancelled' });
      await ended;
      expect(writer.abortCalls).toHaveLength(1);
      expect(writer.writes).toEqual([]);
      expect(world.lockCalls).toEqual([]);
      expect(world.workers).toEqual([]);
      expect(world.diagnostics).toEqual([]);
      world.expectNothingLeft();
    },
  );
});

// ---- C14 part 3: a cancel, a dispose, and a failure at every await (T110) ----

interface Await {
  readonly name: string;
  readonly options: WorldOptions;
  readonly sound?: 'held';
  /** Starts a run and stops where one answer is outstanding. */
  readonly reach: (world: LastWorld) => Promise<{ readonly run: Promise<ExportOutcome> }>;
  /** A failure of the port, or, where a worker runs, its error. */
  readonly fail: (world: LastWorld) => void;
  readonly failed: object;
}

const NO_SPACE: PlatformFailure = { code: 'no-space', message: 'full' };
const FAILED_WORKER = { status: 'failed', failure: { code: 'worker-failed' } };
const UNKNOWN: EncoderAnswer = { video: 'unknown', audio: undefined, maxDecoders: 2 };
const UNSUPPORTED: EncoderAnswer = { video: 'unsupported', audio: undefined, maxDecoders: 2 };

async function startAndFlush(world: LastWorld): Promise<{ readonly run: Promise<ExportOutcome> }> {
  const run = world.controller.start(SETTINGS);
  await flush();
  return { run };
}

async function toSoundOpening(world: LastWorld): Promise<{ readonly run: Promise<ExportOutcome> }> {
  const { run } = await startAndFlush(world);
  world.openFile();
  await flush();
  world.prepares[0]?.settle(PREPARED);
  await flush();
  return { run };
}

const AWAITS: readonly Await[] = [
  {
    name: 'the encoder question',
    options: { encoders: 'held' },
    reach: startAndFlush,
    fail: (world) => world.encoderCalls[0]?.answer(UNSUPPORTED),
    failed: { status: 'failed', failure: { code: 'unsupported' } },
  },
  {
    name: 'the encoder question asked again',
    options: { encoders: 'held' },
    reach: async (world) => {
      const reached = await startAndFlush(world);
      world.encoderCalls[0]?.answer(UNKNOWN);
      await flush();
      expect(world.encoderCalls).toHaveLength(2);
      return reached;
    },
    fail: (world) => world.encoderCalls[1]?.answer(UNSUPPORTED),
    failed: { status: 'failed', failure: { code: 'unsupported' } },
  },
  {
    name: 'the probe of an asset',
    options: { probing: true },
    reach: startAndFlush,
    fail: (world) =>
      world.probes[0]?.settle({ status: 'failed', message: 'gone' } as MediaJobAnswer<'probe'>),
    failed: { status: 'refused', reason: 'problems' },
  },
  {
    name: 'the file',
    options: {},
    reach: startAndFlush,
    fail: (world) => world.sinkCalls[0]?.answer({ ok: false, failure: NO_SPACE }),
    failed: { status: 'failed', failure: { code: 'no-space' } },
  },
  {
    name: 'a prepared-audio job',
    options: { project: WITH_SOUND },
    reach: async (world) => {
      const reached = await startAndFlush(world);
      world.openFile();
      await flush();
      expect(world.controller.getState().status).toBe('preparing');
      return reached;
    },
    fail: (world) => world.prepares[0]?.settle(GONE_PREPARE),
    failed: { status: 'failed' },
  },
  {
    name: 'the opening of a sound',
    options: { project: WITH_SOUND },
    sound: 'held',
    reach: toSoundOpening,
    fail: (world) => world.soundOpens[0]?.fail(),
    failed: { status: 'failed' },
  },
  {
    name: 'the lock',
    options: {},
    reach: async (world) => toEncoding(world),
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: FAILED_WORKER,
  },
  {
    name: 'the first frame',
    options: {},
    reach: async (world) => {
      const reached = await toEncoding(world);
      world.lockCalls[0]?.grant();
      await flush();
      return reached;
    },
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: FAILED_WORKER,
  },
  {
    name: 'a write',
    options: {},
    reach: async (world) => {
      const reached = await toEncoding(world);
      reached.writer.writeMode = 'held';
      reached.worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
      await flush();
      return reached;
    },
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: FAILED_WORKER,
  },
  {
    name: 'the end of the movie',
    options: {},
    reach: async (world) => {
      const reached = await toEncoding(world);
      reached.worker.emit({ type: 'frame', done: 240 });
      reached.worker.emit({ type: 'finishing' });
      await flush();
      return reached;
    },
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: FAILED_WORKER,
  },
  {
    name: 'close',
    options: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      const writer = world.openFile();
      writer.closeMode = 'held';
      await flush();
      const worker = lastWorkerOf(world);
      worker.emit({ type: 'frame', done: 240 });
      worker.emit({ type: 'finishing' });
      worker.emit({ type: 'finished', bytes: 0 });
      await flush();
      expect(writer.closeCalls).toBe(1);
      return { run };
    },
    fail: (world) =>
      world.writers[0]?.closeAnswer.resolve({
        ok: false,
        failure: { code: 'io-error', message: 'close failed' },
      }),
    failed: { status: 'failed', failure: { code: 'file-failed' } },
  },
  {
    name: 'the last message of a worker that was told to stop',
    options: {},
    reach: async (world) => {
      world.switches.stopMode = 'silent';
      const reached = await toEncoding(world);
      void world.controller.cancel();
      await flush();
      return reached;
    },
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: { status: 'cancelled' },
  },
  {
    name: 'an abort',
    options: {},
    reach: async (world) => {
      const run = world.controller.start(SETTINGS);
      await flush();
      world.openFile('silent');
      await flush();
      void world.controller.cancel();
      await flush();
      expect(world.writers[0]?.abortCalls).toHaveLength(1);
      return { run };
    },
    fail: (world) => lastWorkerOf(world).emitError(),
    failed: { status: 'cancelled' },
  },
];

// Every answer that is still outstanding comes now, long after the ending (NM3).
function answerEverythingLate(world: LastWorld): void {
  for (const probe of world.probes) {
    if (!probe.answered) probe.settle(probed(fp('a')));
  }
  for (const prepare of world.prepares) prepare.settle(PREPARED);
  for (const entry of world.soundOpens) entry.settle();
  for (const call of world.lockCalls) {
    if (call.released === 0) call.grant();
  }
  for (const writer of world.writers) {
    for (const answer of writer.writeAnswers) answer.resolve({ ok: true, value: undefined });
    writer.closeAnswer.resolve({ ok: true, value: FILE });
  }
}

type Cause110 = 'cancel' | 'dispose' | 'fail';

describe('NM3, EN1: a cancel, a dispose, and a failure at every await', () => {
  const rows = AWAITS.flatMap((step) =>
    (['cancel', 'dispose', 'fail'] as const).map((cause) => [step.name, cause, step] as const),
  );

  it('has thirteen awaits', () => {
    expect(AWAITS).toHaveLength(13);
  });

  it.each(rows)('%s: %s', async (_name, cause: Cause110, step) => {
    const world = createWorld(step.options);
    if (step.sound === 'held') world.switches.soundMode = 'held';
    const { run } = await step.reach(world);
    const act =
      cause === 'fail' ? (): unknown => step.fail(world) : () => world.controller[cause]();
    const acted = act();
    // The file asked for (EF3), the stop that is not answered, and the close that is not (EF7) are given their time.
    for (let turn = 0; turn < 3; turn += 1) {
      await flush();
      if (cause !== 'fail') answerOpening(world);
      world.timers.advance(10_000);
    }
    const outcome = await run;
    await acted;
    expect(outcome).toMatchObject(cause === 'fail' ? step.failed : { status: 'cancelled' });
    expect(world.controller.getState().status).toBe(
      outcome.status === 'refused' ? 'idle' : outcome.status,
    );
    expect(world.diagnostics.filter((entry) => entry.key === 'export:failed')).toHaveLength(
      outcome.status === 'failed' ? 1 : 0,
    );
    world.expectNothingLeft();
    const before = world.controller.getState();
    const diagnostics = [...world.diagnostics];
    answerEverythingLate(world);
    await flush();
    expect(world.controller.getState()).toBe(before);
    expect(world.diagnostics).toEqual(diagnostics);
    expect(world.soundOpens.map((entry) => entry.closes)).toEqual(
      world.soundOpens.map((entry) => (entry.failed ? 0 : 1)),
    );
    expect(world.lockCalls.map((call) => call.released)).toEqual(world.lockCalls.map(() => 1));
    world.expectNothingLeft();
    if (cause === 'dispose') {
      expect(await world.controller.start(SETTINGS)).toEqual({
        status: 'refused',
        reason: 'disposed',
      });
      return;
    }
    await nextExportEndsAsDone(world);
  });
});

describe('EF4, NM3: a write that is answered while the ending is still being made', () => {
  it.each([
    ['ok', { ok: true, value: undefined }],
    ['not ok', { ok: false, failure: { code: 'no-space', message: 'full' } }],
  ] as const)(
    'answered %s: nothing is told to the worker and the ending stays',
    async (_name, answer) => {
      const world = createWorld();
      world.switches.stopMode = 'silent';
      const { run, writer, worker } = await toEncoding(world);
      writer.writeMode = 'held';
      worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
      await flush();
      const cancelled = world.controller.cancel();
      await flush();
      expect(world.controller.getState().status).toBe('cancelling');
      writer.writeAnswers[0]?.resolve(answer);
      await flush();
      expect(
        worker.sent.filter((message) => (message as { type?: unknown }).type === 'written'),
      ).toEqual([]);
      expect(world.controller.getState().status).toBe('cancelling');
      world.timers.advance(2_000);
      expect(await run).toEqual({ status: 'cancelled' });
      await cancelled;
      expect(world.diagnostics).toEqual([]);
      world.expectNothingLeft();
    },
  );
});

// ---- C15: the random walk (NM14, T81) ----

// mulberry32: the same seed, the same walk.
function walkRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type WalkStatus = ExportState['status'];

const WALK_ENDINGS: readonly WalkStatus[] = ['done', 'cancelled', 'failed'];
const WALK_STATUSES: readonly WalkStatus[] = [
  'idle',
  'checking',
  'opening',
  'preparing',
  'encoding',
  'finishing',
  'cancelling',
  ...WALK_ENDINGS,
];
const WALK_CODES: readonly ExportFailureCode[] = [
  'unsupported',
  'no-space',
  'file-failed',
  'sound-not-prepared',
  'sound-missing',
  'picture-missing',
  'preset-failed',
  'renderer-unavailable',
  'render-failed',
  'context-lost',
  'encode-failed',
  'worker-failed',
  'stalled',
];

// CM7's table: the steps a run takes, and no others.
const WALK_STEPS: Readonly<Record<WalkStatus, readonly WalkStatus[]>> = {
  idle: ['checking'],
  checking: ['idle', 'opening', 'failed', 'cancelling'],
  opening: ['preparing', 'encoding', 'cancelled', 'failed', 'cancelling'],
  preparing: ['encoding', 'failed', 'cancelling'],
  encoding: ['finishing', 'failed', 'cancelling'],
  finishing: ['done', 'failed', 'cancelling'],
  cancelling: ['cancelled'],
  done: ['checking'],
  cancelled: ['checking'],
  failed: ['checking'],
};

// Several steps may happen between two looks, so the later state must be reachable from the earlier.
function walkReachable(from: WalkStatus, to: WalkStatus): boolean {
  const seen = new Set<WalkStatus>([from]);
  const queue: WalkStatus[] = [from];
  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    if (next === to) return true;
    for (const step of WALK_STEPS[next]) {
      if (!seen.has(step)) {
        seen.add(step);
        queue.push(step);
      }
    }
  }
  return false;
}

function runNumberOf(state: ExportState): number | undefined {
  return 'run' in state ? state.run.number : undefined;
}

// CM7 between two looks at the state; `highest` is the highest run number seen before.
function expectWalkStep(from: ExportState, to: ExportState, highest: number): void {
  if (from === to) return;
  const label = `${from.status} to ${to.status}`;
  const fromRun = runNumberOf(from);
  const toRun = runNumberOf(to);
  if (to.status === 'idle') {
    expect(['checking', 'idle'], label).toContain(from.status);
    return;
  }
  if (fromRun === toRun) {
    expect(walkReachable(from.status, to.status), label).toBe(true);
    return;
  }
  // A new run, which only an idle controller or an ending lets in.
  expect(['idle', ...WALK_ENDINGS], label).toContain(from.status);
  expect(toRun ?? 0, label).toBeGreaterThan(highest);
  expect(walkReachable('checking', to.status), label).toBe(true);
}

interface WalkCoverage {
  readonly statuses: Set<WalkStatus>;
  readonly codes: Set<ExportFailureCode>;
  readonly refusals: Set<string>;
}

interface WalkCall {
  readonly kind: 'start' | 'cancel' | 'dispose';
  settled: number;
  value: unknown;
}

// What a walk keeps about the ports it has answered.
interface WalkPorts {
  readonly world: World;
  readonly project: Project;
  readonly random: () => number;
  readonly answered: Set<object>;
  readonly granted: Set<FakeLockCall>;
  readonly soundSettled: Set<FakeSoundOpen>;
  readonly scripts: Map<FakeWorker, number>;
  /** A calm walk breaks nothing of its own, so that runs reach `done`. */
  readonly calm: boolean;
  /** The failures sent so far, so that the codes take turns. */
  failures: number;
}

function walkPick<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)] as T;
}

const WALK_DISMISSED: PlatformFailure = { code: 'cancelled', message: 'dismissed' };

// Every answer a port is waiting for, each as a move; `good` leaves out the bad ones and the silent ones.
function walkAnswers(ports: WalkPorts, good: boolean): Array<() => void> {
  const { world, random, answered, granted, soundSettled } = ports;
  const pick = <T>(list: readonly T[]): T => walkPick(random, list);
  const moves: Array<() => void> = [];
  const once = (key: object, move: () => void): void => {
    if (answered.has(key)) return;
    moves.push(() => {
      answered.add(key);
      move();
    });
  };
  for (const call of world.encoderCalls) {
    once(call, () => {
      const audio = call.movie.audio === undefined ? undefined : 'supported';
      call.answer(
        good || random() < 0.6
          ? { video: 'supported', audio, maxDecoders: 2 }
          : { video: pick(['unknown', 'unsupported'] as const), audio, maxDecoders: 2 },
      );
    });
  }
  for (const probe of world.probes) {
    once(probe, () => {
      const asset = Object.values(ports.project.assets).find(
        (candidate) => candidate.locations.windows === probe.location,
      );
      const fingerprint = asset?.fingerprint ?? fp('z');
      probe.settle(
        good || random() < 0.7 ? probed(fingerprint) : pick([GONE_PROBE, probed(fp('z'))]),
      );
    });
  }
  for (const call of world.sinkCalls) {
    once(call, () => {
      const roll = good ? 0 : random();
      if (roll >= 0.7) {
        call.answer({ ok: false, failure: roll < 0.85 ? WALK_DISMISSED : NO_SPACE });
        return;
      }
      const writer = fakeWriter(good || random() < 0.8 ? 'ok' : 'silent', world.log);
      writer.writeMode = good ? 'ok' : pick(['ok', 'held', 'held', NO_SPACE] as const);
      writer.closeMode = good ? 'ok' : pick(['ok', 'ok', 'held', NO_SPACE] as const);
      world.writers.push(writer);
      call.answer({ ok: true, value: writer });
    });
  }
  for (const call of world.lockCalls) {
    once(call, () => {
      if (good || random() < 0.8) {
        granted.add(call);
        call.grant();
      } else if (random() < 0.5) {
        call.answer({ ok: false, failure: NO_SPACE });
      } else {
        call.reject(new Error('lock broke'));
      }
    });
  }
  for (const prepare of world.prepares) {
    once(prepare, () => prepare.settle(good || random() < 0.8 ? PREPARED : GONE_PREPARE));
  }
  for (const entry of world.soundOpens) {
    if (soundSettled.has(entry) || entry.failed) continue;
    once(entry, () => {
      if (good || random() < 0.8) {
        soundSettled.add(entry);
        entry.settle();
      } else {
        entry.fail();
      }
    });
  }
  for (const writer of world.writers) {
    for (const answer of writer.writeAnswers) {
      once(answer, () =>
        answer.resolve(
          good || random() < 0.8
            ? { ok: true, value: undefined }
            : { ok: false, failure: NO_SPACE },
        ),
      );
    }
    if (writer.closeCalls > 0 && writer.closeMode === 'held') {
      once(writer.closeAnswer, () =>
        writer.closeAnswer.resolve(
          good || random() < 0.8 ? { ok: true, value: FILE } : { ok: false, failure: NO_SPACE },
        ),
      );
    }
    if (writer.abortCalls.length > 0) {
      once(writer.abortAnswer, () => writer.abortAnswer.resolve(undefined));
    }
  }
  return moves;
}

// The next message of a good run from one worker, or a bad one.
function walkWorkerMove(ports: WalkPorts, good: boolean): void {
  const { world, random, scripts } = ports;
  const pick = <T>(list: readonly T[]): T => walkPick(random, list);
  const alive = world.workers[world.workers.length - 1];
  const worker = alive === undefined || random() < 0.2 ? pick(world.workers) : alive;
  if (worker === undefined) return;
  const start = worker.sent[0] as ExportStartMessage | undefined;
  const running = ['encoding', 'finishing'].includes(world.controller.getState().status);
  if (
    good &&
    start !== undefined &&
    !ports.calm &&
    running &&
    worker.terminated === 0 &&
    random() < 0.6
  ) {
    ports.failures += 1;
    const code = WALK_CODES[ports.failures % WALK_CODES.length] as ExportFailureCode;
    worker.emit({ type: 'failed', failure: { code, message: 'walk' } });
    return;
  }
  if (good && start !== undefined) {
    const next = scripts.get(worker) ?? 0;
    scripts.set(worker, next + 1);
    const script: unknown[] = [];
    if (start.soundFrames > 0) script.push({ type: 'sound', done: start.soundFrames });
    script.push(
      { type: 'frame', done: Math.floor(start.frameCount / 2) },
      { type: 'frame', done: start.frameCount },
      { type: 'finishing' },
      { type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(8) },
      { type: 'finished', bytes: 8 },
    );
    if (next < script.length) worker.emit(script[next]);
    return;
  }
  const roll = random();
  if (roll < 0.35) {
    const code = pick(WALK_CODES);
    worker.emit({ type: 'failed', failure: { code, message: 'walk' } });
  } else if (roll < 0.5) {
    worker.emit({ type: 'stopped' });
  } else if (roll < 0.6) {
    worker.emit({ type: 'nonsense' });
  } else if (roll < 0.7) {
    worker.emit({ type: 'gap', gap: { kind: 'picture', assetId: 'asset-1', reason: 'none' } });
  } else if (roll < 0.8) {
    worker.emit({ type: 'block', id: 9, position: 0, bytes: new ArrayBuffer(4) });
  } else if (roll < 0.9) {
    worker.emit({ type: 'frame', done: 1_000_000 });
  } else if (roll < 0.95) {
    worker.emitError();
  } else {
    worker.emitMessageError();
  }
}

const WALK_SEEDS = 40;
const WALK_INPUTS = 300;

// One seed: random inputs from outside, from listeners, and from inside ports, NM14's list checked after each.
async function runWalk(seed: number, coverage: WalkCoverage): Promise<void> {
  const random = walkRandom(seed);
  const pick = <T>(list: readonly T[]): T => walkPick(random, list);
  const chance = (probability: number): boolean => random() < probability;
  const calm = seed % 4 === 3;
  const project = [PHOTOS, WITH_SOUND, MISSING, WITH_SOUND][seed % 4] as Project;
  const world = createWorld({
    project,
    encoders: seed % 3 === 0 ? 'held' : 'ready',
    probing: seed % 5 === 1,
  });
  world.switches.stopMode = seed % 7 === 0 ? 'silent' : 'answers';
  world.switches.soundMode = seed % 2 === 0 ? 'held' : 'open';
  const ports: WalkPorts = {
    world,
    project,
    random,
    answered: new Set(),
    granted: new Set(),
    soundSettled: new Set(),
    scripts: new Map(),
    calm,
    failures: seed,
  };
  const { controller, log, timers } = world;
  const calls: WalkCall[] = [];
  const endings = new Map<number, WalkStatus>();
  const classified = new Set<FakeSoundOpen>();
  const unsubscribes: Array<() => void> = [];
  let previous = controller.getState();
  let highest = 0;
  let told = 0;
  let afterDispose: { readonly log: number; readonly told: number } | undefined;
  let lastCancel: { readonly run: number; readonly promise: Promise<unknown> } | undefined;

  function track<T>(kind: WalkCall['kind'], promise: Promise<T>): Promise<T> {
    const call: WalkCall = { kind, settled: 0, value: undefined };
    calls.push(call);
    void promise.then((value) => {
      call.settled += 1;
      call.value = value;
    });
    return promise;
  }

  // CM7, run numbers, one ending per run, and at most one write open.
  function observe(): void {
    const state = controller.getState();
    coverage.statuses.add(state.status);
    if (state.status === 'failed') coverage.codes.add(state.failure.code);
    expectWalkStep(previous, state, highest);
    const number = runNumberOf(state);
    if (number !== undefined) {
      highest = Math.max(highest, number);
      if (WALK_ENDINGS.includes(state.status)) {
        const known = endings.get(number);
        expect(known === undefined || known === state.status, `run ${number} ended twice`).toBe(
          true,
        );
        endings.set(number, state.status);
      }
    }
    previous = state;
    const open = world.writers
      .filter((writer) => writer.abortCalls.length === 0 && writer.closeCalls === 0)
      .flatMap((writer) => writer.writeAnswers)
      .filter((answer) => !ports.answered.has(answer));
    expect(open.length, 'writes open').toBeLessThanOrEqual(1);
  }

  function startRun(): void {
    track('start', controller.start(SETTINGS, { acceptProblems: chance(0.5) }));
    observe();
  }

  function cancelRun(): void {
    const before = controller.getState();
    const promise = track('cancel', controller.cancel());
    const after = controller.getState();
    if (after.status === 'cancelling') {
      if (before.status === 'cancelling' && lastCancel?.run === after.run.number) {
        expect(promise, 'a second cancel gets the same promise').toBe(lastCancel.promise);
      }
      lastCancel = { run: after.run.number, promise };
    }
    observe();
  }

  function disposeRun(): void {
    void track('dispose', controller.dispose()).then(() => {
      afterDispose ??= { log: log.length, told };
    });
    observe();
  }

  function listener(): void {
    told += 1;
    observe();
    if (chance(calm ? 0.05 : 0.2)) command();
  }

  function command(): void {
    const roll = random();
    if (roll < 0.01) disposeRun();
    else if (roll < 0.55) startRun();
    else if (roll < 0.7) {
      if (!calm) cancelRun();
    } else if (roll < 0.85) unsubscribes.push(controller.subscribe(listener));
    else unsubscribes.splice(Math.floor(random() * unsubscribes.length), 1)[0]?.();
  }

  function flipSwitch(): void {
    const switches = world.switches;
    const roll = random();
    const on = chance(0.4);
    if (roll < 0.15) switches.openThrows = on ? 'throw' : 'no';
    else if (roll < 0.3) switches.acquireThrows = on;
    else if (roll < 0.45) switches.workerThrows = on;
    else if (roll < 0.6) switches.postThrows = on;
    else if (roll < 0.7) switches.terminateThrows = on;
    else if (roll < 0.8) {
      switches.soundMode = on ? pick(['throws', 'rejects', 'held'] as const) : 'open';
    } else if (roll < 0.9) switches.probeMode = on ? pick(['throws', 'rejects'] as const) : 'ok';
    else switches.prepareMode = on ? pick(['throws', 'rejects'] as const) : 'ok';
  }

  // A sound opened while the port answers at once is settled; the others wait for the walk.
  function classify(): void {
    for (const entry of world.soundOpens) {
      if (classified.has(entry)) continue;
      classified.add(entry);
      if (world.switches.soundMode === 'open') ports.soundSettled.add(entry);
    }
  }

  // A later task: the errors the controller raises for a port that broke are the only ones allowed.
  function advance(ms: number): void {
    for (let again = true; again;) {
      again = false;
      try {
        timers.advance(ms);
      } catch (error) {
        expect(String(error), 'an error raised in a later task').toMatch(/broke$/);
        again = true;
      }
    }
  }

  // After a full flush: EN3 at an ending, and NM12 after `dispose` has settled.
  async function settle(): Promise<void> {
    await flush();
    advance(0);
    classify();
    observe();
    if (WALK_ENDINGS.includes(controller.getState().status)) {
      world.expectNothingLeft();
      expect(
        world.soundOpens.filter(
          (entry) => ports.soundSettled.has(entry) && !entry.failed && entry.closes !== 1,
        ),
        'a sound left open',
      ).toEqual([]);
      expect(
        [...ports.granted].filter((lock) => lock.released !== 1),
        'a lock not released once',
      ).toEqual([]);
    }
    if (afterDispose !== undefined) {
      const later = log
        .slice(afterDispose.log)
        .filter((line) => !/^(hold\.release|sound\.close )/.test(line));
      expect(later, 'a port called after dispose').toEqual([]);
      expect(told, 'a listener called after dispose').toBe(afterDispose.told);
      expect(timers.pending(), 'a timer after dispose').toBe(0);
    }
  }

  const hook = (): void => {
    observe();
    if (chance(calm ? 0 : 0.04)) command();
  };
  world.hooks.onResolve = hook;
  world.hooks.onEncoders = hook;
  world.hooks.onProbe = hook;
  world.hooks.onSinkOpen = hook;
  world.hooks.onPrepare = hook;
  world.hooks.onStartWorker = hook;
  world.hooks.onPost = hook;
  unsubscribes.push(controller.subscribe(listener), controller.subscribe(listener));
  world.store.subscribe(listener);

  for (let input = 0; input < WALK_INPUTS; input += 1) {
    // A calm walk leaves out its cancels, its disposals, its bad messages, and its faults.
    const drawn = random();
    const quiet = (drawn >= 0.1 && drawn < 0.1315) || (drawn >= 0.68 && drawn < 0.73);
    const roll = calm && (quiet || (drawn >= 0.81 && drawn < 0.85)) ? 0.5 : drawn;
    if (roll < 0.1) startRun();
    else if (roll < 0.13) {
      if (chance(0.4)) cancelRun();
    } else if (roll < 0.1315) disposeRun();
    else if (roll < 0.43) pick([...walkAnswers(ports, false), () => undefined])();
    else if (roll < 0.68) walkWorkerMove(ports, true);
    else if (roll < 0.73) walkWorkerMove(ports, false);
    else if (roll < 0.81)
      advance(pick(calm ? [1_000, 5_000] : [1_000, 1_000, 5_000, 12_000, 125_000]));
    else if (roll < 0.85) flipSwitch();
    else if (roll < 0.88) world.prepares[world.prepares.length - 1]?.progress(random());
    else if (roll < 0.91) unsubscribes.push(controller.subscribe(listener));
    else if (roll < 0.94) command();
    else startRun();
    if (seed % 2 === 1 && input === 270) disposeRun();
    observe();
    await settle();
  }

  // The end: a good answer to everything, until `dispose` has settled, and then the late ones.
  disposeRun();
  for (let round = 0; round < 200 && afterDispose === undefined; round += 1) {
    for (const move of walkAnswers(ports, true)) move();
    advance(12_000);
    await settle();
  }
  expect(afterDispose, 'dispose settled').not.toBeUndefined();
  for (let round = 0; round < 2; round += 1) {
    for (const move of walkAnswers(ports, true)) move();
    await settle();
  }
  world.expectNothingLeft();
  expect(
    calls.filter((call) => call.settled !== 1),
    'every promise settled once',
  ).toEqual([]);
  const outcomes = calls
    .filter((call) => call.kind === 'start')
    .map((call) => call.value as ExportOutcome);
  for (const outcome of outcomes) {
    if (outcome.status === 'refused') coverage.refusals.add(outcome.reason);
  }
  const accepted = outcomes.filter(
    (outcome) =>
      (outcome.status !== 'refused' && WALK_ENDINGS.includes(outcome.status)) ||
      (outcome.status === 'refused' && outcome.reason === 'problems'),
  );
  expect(accepted.length, 'one answer for each accepted start').toBe(highest);
}

describe('NM14: random runs', () => {
  it('T81: 40 seeds of 300 inputs, each input followed by the checks of NM14', async () => {
    const coverage: WalkCoverage = {
      statuses: new Set(),
      codes: new Set(),
      refusals: new Set(),
    };
    for (let seed = 1; seed <= WALK_SEEDS; seed += 1) {
      try {
        await runWalk(seed, coverage);
      } catch (error) {
        if (error instanceof Error) error.message = `seed ${seed}: ${error.message}`;
        throw error;
      }
    }
    expect([...coverage.statuses].sort()).toEqual([...WALK_STATUSES].sort());
    expect([...coverage.codes].sort()).toEqual([...WALK_CODES].sort());
    expect([...coverage.refusals].sort()).toEqual(['busy', 'disposed', 'problems']);
  }, 60_000);
});

// ---------------------------------------------------------------------------------------------
// T114: the real worker side and the real controller, over two joined ports
// ---------------------------------------------------------------------------------------------

interface JoinedWorker {
  readonly worker: ExportWorker;
  readonly count: {
    terminated: number;
    blocks: number;
    rendererDisposed: number;
    framesMade: number;
    framesClosed: number;
    writerCancels: number;
  };
  /** The byte length each block had at the sender after the post: 0 when really transferred. */
  readonly bytesLeftAtSender: number[];
}

// Each side's message is cloned, and the bytes of a block are transferred; delivery takes a microtask.
function joinedWorker(): JoinedWorker {
  const pageListeners: Record<'message' | 'error' | 'messageerror', WorkerListener[]> = {
    message: [],
    error: [],
    messageerror: [],
  };
  let workerListener: ((event: { data: unknown }) => void) | undefined;
  const count = {
    terminated: 0,
    blocks: 0,
    rendererDisposed: 0,
    framesMade: 0,
    framesClosed: 0,
    writerCancels: 0,
  };
  const bytesLeftAtSender: number[] = [];

  const toPage = (data: unknown): void => {
    void Promise.resolve().then(() => {
      if (count.terminated > 0) return;
      for (const listener of pageListeners.message) listener({ data });
    });
  };
  const port: ExportWorkerPort = {
    postMessage(message, options) {
      const sent = message as { type?: unknown; bytes?: ArrayBuffer };
      toPage(structuredClone(message, options));
      if (sent.type === 'block' && sent.bytes !== undefined) {
        count.blocks += 1;
        bytesLeftAtSender.push(sent.bytes.byteLength);
      }
    },
    addEventListener(_type, listener) {
      workerListener = listener;
    },
  };
  const worker: ExportWorker = {
    postMessage(message, options) {
      const data = structuredClone(message, options);
      void Promise.resolve().then(() => {
        if (count.terminated === 0) workerListener?.({ data });
      });
    },
    addEventListener(type, listener) {
      pageListeners[type].push(listener);
    },
    terminate() {
      count.terminated += 1;
    },
  };

  function createRenderer(): FrameRendererResult {
    return {
      ok: true,
      renderer: {
        setPlan() {},
        render() {
          count.framesMade += 1;
          const frame = {
            close() {
              count.framesClosed += 1;
            },
          };
          return Promise.resolve({
            status: 'drawn',
            frame: frame as unknown as VideoFrame,
            problems: [],
          });
        },
        dispose() {
          count.rendererDisposed += 1;
        },
      },
    };
  }

  // Frame n is 4 bytes of n + 1 at position 4 * (n + 1); `finish` puts the 4 bytes of 0xaa in front.
  function createWriter(_settings: MovieWriterSettings, sink: MovieBlockSink): MovieWriter {
    let added = 0;
    const ok: MovieWriterResult<undefined> = { ok: true, value: undefined };
    return {
      async addFrame(frame) {
        added += 1;
        try {
          await sink(4 * added, new Uint8Array(4).fill(added));
        } catch (error) {
          return {
            ok: false,
            failure: { code: 'write-failed', message: error instanceof Error ? error.message : '' },
          };
        } finally {
          frame.close();
        }
        return ok;
      },
      addAudio: () => Promise.resolve(ok),
      async finish() {
        try {
          await sink(0, new Uint8Array(4).fill(0xaa));
        } catch (error) {
          return {
            ok: false,
            failure: { code: 'write-failed', message: error instanceof Error ? error.message : '' },
          };
        }
        return { ok: true, value: { bytes: 4 * (added + 1) } };
      },
      cancel() {
        count.writerCancels += 1;
        return Promise.resolve();
      },
    };
  }

  const platform = createFakePlatform();
  startExportWorkerWith(
    port,
    {
      access: platform.mediaAccess,
      appPaths: platform.appPaths,
      frameSource: { frame: () => Promise.resolve(undefined) },
    },
    { createRenderer, createWriter },
  );
  return { worker, count, bytesLeftAtSender };
}

// Takes what the file was given, as the file's bytes.
function recordBytes(writer: FakeWriter): Map<number, number> {
  const image = new Map<number, number>();
  const write = writer.write.bind(writer);
  writer.write = (position, data) => {
    data.forEach((value, offset) => image.set(position + offset, value));
    return write(position, data);
  };
  return image;
}

async function untilSettled(done: () => boolean): Promise<void> {
  for (let turn = 0; turn < 400 && !done(); turn += 1) await flush();
}

describe('WP1 to WP10, EF4: the worker side and the controller, joined', () => {
  function joinedWorld() {
    const joined = joinedWorker();
    const world = createWorld({ startWorker: () => joined.worker });
    return { joined, world };
  }

  it('a good run: every byte of the file is in place, and every part ended once', async () => {
    const { joined, world } = joinedWorld();
    let outcome: ExportOutcome | undefined;
    const run = world.controller.start(SETTINGS).then((result) => (outcome = result));
    await flush();
    const writer = world.openFile();
    const image = recordBytes(writer);
    await untilSettled(() => outcome !== undefined);
    await run;
    expect(outcome).toEqual({ status: 'done', file: FILE });
    const frames = joined.count.framesMade;
    expect(frames).toBeGreaterThan(1);
    expect(joined.count.blocks).toBe(frames + 1);
    expect(image.size).toBe(4 * (frames + 1));
    for (let position = 0; position < 4 * (frames + 1); position += 1) {
      const expected = position < 4 ? 0xaa : Math.floor(position / 4);
      expect(image.get(position)).toBe(expected);
    }
    expect(joined.bytesLeftAtSender.every((left) => left === 0)).toBe(true);
    expect(joined.count).toMatchObject({
      terminated: 1,
      rendererDisposed: 1,
      framesClosed: frames,
      writerCancels: 0,
    });
    expect(writer.closeCalls).toBe(1);
    expect(writer.abortCalls).toEqual([]);
    world.expectNothingLeft();
  });

  it('a cancel in the middle: the worker is stopped, the file aborted, no frame is left open', async () => {
    const { joined, world } = joinedWorld();
    let outcome: ExportOutcome | undefined;
    const run = world.controller.start(SETTINGS).then((result) => (outcome = result));
    await flush();
    const writer = world.openFile();
    writer.writeMode = 'held';
    await untilSettled(() => writer.writes.length > 0);
    expect(writer.writes).toEqual([4]);
    expect(outcome).toBeUndefined();
    const cancelled = world.controller.cancel();
    await untilSettled(() => outcome !== undefined);
    expect(await cancelled).toEqual({ status: 'cancelled' });
    await run;
    expect(outcome).toEqual({ status: 'cancelled' });
    expect(joined.count).toMatchObject({
      terminated: 1,
      rendererDisposed: 1,
      writerCancels: 1,
    });
    expect(joined.count.framesClosed).toBe(joined.count.framesMade);
    expect(writer.writes).toEqual([4]);
    expect(writer.abortCalls).toHaveLength(1);
    expect(writer.closeCalls).toBe(0);
    world.expectNothingLeft();
  });

  it('a full disk: the run fails no-space, the file is aborted, and nothing is written after', async () => {
    const { joined, world } = joinedWorld();
    let outcome: ExportOutcome | undefined;
    const run = world.controller.start(SETTINGS).then((result) => (outcome = result));
    await flush();
    const writer = world.openFile();
    writer.writeMode = { code: 'no-space', message: 'the disk is full' };
    await untilSettled(() => outcome !== undefined);
    await run;
    expect(outcome).toMatchObject({
      status: 'failed',
      failure: { code: 'no-space', platform: { code: 'no-space' } },
    });
    expect(writer.writes).toEqual([4]);
    expect(writer.abortCalls).toHaveLength(1);
    expect(writer.closeCalls).toBe(0);
    expect(joined.count).toMatchObject({ terminated: 1, rendererDisposed: 1 });
    expect(joined.count.framesClosed).toBe(joined.count.framesMade);
    world.expectNothingLeft();
  });
});

describe('XG1: no global of the page is read', () => {
  it('a good run and a cancelled one read no window, document, Worker, navigator, or performance', async () => {
    const names = ['window', 'document', 'Worker', 'navigator', 'performance'];
    const reads: string[] = [];
    const saved = new Map<string, PropertyDescriptor | undefined>();
    for (const name of names) {
      const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
      saved.set(name, descriptor);
      const value: unknown =
        descriptor === undefined
          ? undefined
          : descriptor.get === undefined
            ? descriptor.value
            : descriptor.get.call(globalThis);
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          reads.push(name);
          return value;
        },
      });
    }

    const outcomes: ExportOutcome[] = [];
    try {
      const good = createWorld({ startWorker: () => joinedWorker().worker });
      const goodRun = good.controller.start(SETTINGS).then((result) => outcomes.push(result));
      await flush();
      good.openFile();
      await untilSettled(() => outcomes.length === 1);
      await goodRun;
      good.expectNothingLeft();

      const cut = createWorld({ startWorker: () => joinedWorker().worker });
      const cutRun = cut.controller.start(SETTINGS).then((result) => outcomes.push(result));
      await flush();
      cut.openFile().writeMode = 'held';
      await flush();
      await cut.controller.cancel();
      await cutRun;
      cut.expectNothingLeft();
    } finally {
      for (const [name, descriptor] of saved) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
        else Object.defineProperty(globalThis, name, descriptor);
      }
    }

    expect(outcomes.map((outcome) => outcome.status)).toEqual(['done', 'cancelled']);
    expect(reads).toEqual([]);
  });
});

// ---- Remediation 2: a command called directly, the order of the ending, a port that throws ----

describe('NM1, EN3, NM12: a command called directly is an input', () => {
  it('cancel: a worker that answers `stop` inside postMessage leaves no timer', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.stopMode = 'silent';
    world.hooks.onPost = (type) => {
      if (type === 'stop') worker.emit({ type: 'stopped' });
    };
    void world.controller.cancel();
    expect((await run).status).toBe('cancelled');
    expect(world.timers.pending()).toBe(0);
  });

  it('dispose: a worker that answers `stop` inside postMessage leaves no timer', async () => {
    const world = createWorld();
    const { run, worker } = await toEncoding(world);
    worker.stopMode = 'silent';
    world.hooks.onPost = (type) => {
      if (type === 'stop') worker.emit({ type: 'stopped' });
    };
    await world.controller.dispose();
    expect((await run).status).toBe('cancelled');
    expect(world.timers.pending()).toBe(0);
  });
});

describe('NM2, KH1: the lock is asked after the file is open and the state has moved on', () => {
  it.each([
    ['without sound', PHOTOS, 'encoding'],
    ['with sound', WITH_SOUND, 'preparing'],
  ] as const)('%s: acquire sees %s', async (_name, project, expected) => {
    const world = createWorld({ project });
    let seen = '';
    const push = world.log.push.bind(world.log);
    world.log.push = (...entries: string[]) => {
      if (entries[0] === 'keepAwake.acquire') seen = world.controller.getState().status;
      return push(...entries);
    };
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    expect(seen).toBe(expected);
    await cancelAndSettle(world, run);
  });
});

describe('CM8, NM5: a cancel from inside a port', () => {
  it('is the same promise as a later cancel', async () => {
    const world = createWorld();
    let inner: Promise<unknown> | undefined;
    world.hooks.onSinkOpen = () => {
      inner = world.controller.cancel();
    };
    const run = world.controller.start(SETTINGS);
    await flush();
    const later = world.controller.cancel();
    expect(later).toBe(inner);
    world.openFile();
    await flush();
    await run;
  });

  it('is the same promise as a later cancel when a dispose in the queue answered first', async () => {
    const world = createWorld();
    let inner: Promise<unknown> | undefined;
    world.hooks.onSinkOpen = () => {
      void world.controller.dispose();
      inner = world.controller.cancel();
    };
    const run = world.controller.start(SETTINGS);
    await flush();
    const later = world.controller.cancel();
    expect(later).toBe(inner);
    world.openFile();
    await flush();
    expect(await later).toEqual({ status: 'cancelled' });
    await run;
  });

  it('is the same promise as a later cancel when the cancel was queued first', async () => {
    const world = createWorld();
    let inner: Promise<unknown> | undefined;
    world.hooks.onSinkOpen = () => {
      inner = world.controller.cancel();
      void world.controller.dispose();
    };
    const run = world.controller.start(SETTINGS);
    await flush();
    const later = world.controller.cancel();
    expect(later).toBe(inner);
    world.openFile();
    await flush();
    await run;
  });

  it('settles after `start` and before `dispose`', async () => {
    const world = createWorld();
    const order: string[] = [];
    world.hooks.onSinkOpen = () => {
      void world.controller.cancel().then(() => order.push('cancel'));
      void world.controller.dispose().then(() => order.push('dispose'));
    };
    void world.controller.start(SETTINGS).then(() => order.push('start'));
    await flush();
    world.openFile();
    await flush();
    expect(order).toEqual(['start', 'cancel', 'dispose']);
  });
});

describe('EF5, EN1, EN2: a full disk when the worker cannot be told', () => {
  it('stays no-space, and the worker was told before `stop`', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = { code: 'no-space', message: 'full' };
    world.switches.postThrows = true;
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'no-space' } });
    const posts = world.log.filter((entry) => entry.startsWith('worker.post'));
    expect(posts.slice(-2)).toEqual(['worker.post written', 'worker.post stop']);
    expect(world.diagnostics.filter((entry) => entry.key === 'export:failed')).toHaveLength(1);
  });

  it('after a write that was held, the first ending stays no-space', async () => {
    const world = createWorld();
    const { run, writer, worker } = await toEncoding(world);
    writer.writeMode = 'held';
    worker.emit({ type: 'block', id: 1, position: 0, bytes: new ArrayBuffer(4) });
    await flush();
    world.switches.postThrows = true;
    writer.writeAnswers[0]?.resolve({ ok: false, failure: { code: 'no-space', message: 'full' } });
    expect(await run).toMatchObject({ status: 'failed', failure: { code: 'no-space' } });
  });
});

describe('CM11: a job whose cancel throws does not leave the run cancelling', () => {
  it('the sound preparation', async () => {
    const world = createWorld({ project: WITH_SOUND });
    const run = world.controller.start(SETTINGS);
    await flush();
    world.openFile();
    await flush();
    const push = world.log.push.bind(world.log);
    world.log.push = (...entries: string[]) => {
      if (entries[0]?.startsWith('prepare cancelled') === true) throw new Error('cancel broke');
      return push(...entries);
    };
    let threw = false;
    try {
      void world.controller.cancel();
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    expect((await run).status).toBe('cancelled');
    expect(world.controller.getState().status).toBe('cancelled');
  });

  it('the asset check', async () => {
    const world = createWorld({ probing: true });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(world.probes.length).toBeGreaterThan(0);
    const push = world.log.push.bind(world.log);
    world.log.push = (...entries: string[]) => {
      if (entries[0]?.startsWith('probe cancelled') === true) throw new Error('cancel broke');
      return push(...entries);
    };
    let threw = false;
    try {
      void world.controller.cancel();
    } catch {
      threw = true;
    }
    expect(threw).toBe(false);
    expect((await run).status).toBe('cancelled');
    expect(world.controller.getState().status).toBe('cancelled');
  });
});
