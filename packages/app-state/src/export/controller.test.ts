import type { PreparedAudio, PreparedAudioResult, PreparedAudioSource } from '@moviemaker/audio';
import { asAssetId, asClipId } from '@moviemaker/core';
import type {
  Asset,
  AssetId,
  CompileMode,
  Fingerprint,
  PhotoAsset,
  Project,
  ReadOnlyReason,
  VideoAsset,
  VisualClip,
} from '@moviemaker/core';
import type { CodecApis, MovieWriterSettings, ProbedAsset } from '@moviemaker/media';
import type { ExportSink, KeepAwake } from '@moviemaker/platform';
import { describe, expect, it } from 'vitest';

import type { MediaJob, MediaJobAnswer, MediaJobOptions, MediaJobs } from '../session/media-jobs';
import type { SessionTimers } from '../session/session';
import type { Diagnostic } from '../store/state';
import { createAppStateStore } from '../store/store';
import { createExportControllerWith } from './controller';
import type { EncoderAnswer, ExportOutcome, ExportState } from './controller';
import { EXPORT_SETTINGS_1080P } from './export-settings';
import type { ExportSettings } from './export-settings';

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
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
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
}

function createWorld(options: WorldOptions = {}) {
  const log: string[] = [];
  const diagnostics: Diagnostic[] = [];
  const probes: FakeProbe[] = [];
  const encoderCalls: FakeEncoderCall[] = [];
  const resolveCalls: Array<{ readonly id: AssetId; readonly mode: CompileMode }> = [];
  const switches = { resolveFails: false };
  // What a port does when it is called: a test makes it call a command from inside.
  const hooks: { onResolve?: () => void; onEncoders?: () => void; onProbe?: () => void } = {};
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
    prepareAudio() {
      throw new Error('C9 prepares no sound');
    },
  };

  const exportSink: ExportSink = {
    open() {
      log.push('sink.open');
      return Promise.reject(new Error('C9 opens no file'));
    },
  };
  const keepAwake: KeepAwake = {
    acquire() {
      log.push('keepAwake.acquire');
      return Promise.reject(new Error('C9 asks for no lock'));
    },
  };
  const soundSource: PreparedAudioSource = {
    open(): Promise<PreparedAudioResult<PreparedAudio>> {
      log.push('soundSource.open');
      return Promise.reject(new Error('C9 opens no sound'));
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
        throw new Error('C9 starts no worker');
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
    /** The part of EN3 that exists in C9: no port of a later step was called, no probe is left open, no timer is pending. */
    expectNothingLeft(): void {
      expect(
        log.filter((entry) => /^(sink|keepAwake|soundSource|startExportWorker)/.test(entry)),
      ).toEqual([]);
      expect(probes.filter((probe) => !probe.cancelled && !probe.answered)).toEqual([]);
      expect(timers.pending()).toBe(0);
    },
  };
}

// The settings, changed in one place.
function settingsWith(change: Partial<ExportSettings>): ExportSettings {
  return { ...SETTINGS, ...change };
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
    await world.controller.cancel();
    await run;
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
    await world.controller.cancel();
    await run;
  });

  it('does not ask about the sound encoder for a movie without sound', async () => {
    const VideoEncoder = fakeEncoderClass(true);
    const AudioEncoder = fakeEncoderClass(true);
    const world = createWorld({ project: PHOTOS, codecs: { VideoEncoder, AudioEncoder } });
    const run = world.controller.start(SETTINGS);
    await flush();
    expect(VideoEncoder.configs).toHaveLength(1);
    expect(AudioEncoder.configs).toEqual([]);
    await world.controller.cancel();
    await run;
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
    await world.controller.cancel();
    await run;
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
