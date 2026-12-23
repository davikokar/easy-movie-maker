import { MIX_SAMPLE_RATE, mixFrameAt } from '@moviemaker/audio';
import type {
  MixFeedIssue,
  MixPreviewFailure,
  MixPreviewHost,
  MixPreviewResult,
  MixPreviewStats,
  PreviewClock,
  PreviewClockOptions,
  PreviewClockReading,
} from '@moviemaker/audio';
import { asAssetId, asClipId, serializeProject, setClipDuration } from '@moviemaker/core';
import type { CommandResult, Micros, PhotoAsset, Project } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import { createFakePlatform } from '@moviemaker/platform/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { startAppSession } from '../session/session';
import type { AppSession, JobWorker } from '../session/session';
import { createAppStateStore } from '../store/store';
import type { Diagnostic } from '../store/state';
import { PLAYBACK_MAX_PLAY_RETRIES } from './audio-preview';
import type { PlaybackFeeder } from './audio-preview';
import { createPlaybackControllerWith } from './controller';
import type {
  PlaybackController,
  PlaybackEnginePort,
  PlaybackScheduler,
  PlaybackSession,
  PlaybackState,
  PlaybackStatus,
} from './controller';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type RenderPost = Extract<HostMessage, { type: 'render' }>;
type SkipReason = Extract<WorkerMessage, { type: 'frame-skipped' }>['reason'];
type Command = (project: Project) => CommandResult;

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

// Lets every promise the controller is waiting on settle.
async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

function photoAsset(): PhotoAsset {
  return {
    id: asAssetId('photo-1'),
    fingerprint: `fp1-1000-${'a'.repeat(64)}`,
    fileName: 'photo-1.jpg',
    locations: { windows: 'C:\\media\\photo-1.jpg' },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

// One photo clip per entry of `seconds`; the last clip is `clip-<n>`.
function projectOf(name: string, seconds: readonly number[]): Project {
  const asset = photoAsset();
  return {
    schemaVersion: 1,
    id: 'project-controller-tests',
    name,
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: { [asset.id]: asset },
    sequence: seconds.map((length, index) => ({
      kind: 'photo' as const,
      id: asClipId(`clip-${index + 1}`),
      assetId: asset.id,
      duration: length * S,
      rotation: 0 as const,
      effects: [],
    })),
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

const lastClipTakes =
  (clip: number, duration: Micros): Command =>
  (project) =>
    setClipDuration(project, { clipId: asClipId(`clip-${clip}`), duration });

const renaming =
  (name: string): Command =>
  (project) => ({ ok: true, project: { ...project, name }, notices: [], created: [] });

interface FakeScheduler extends PlaybackScheduler {
  /** Advances `now` and runs the frames queued before it, each with the new `now`. */
  frame(ms: number): void;
  /** Advances `now` and runs the timeouts that fall due, in order. */
  advance(ms: number): void;
  pendingFrames(): number;
  pendingTimeouts(): number;
}

function fakeScheduler(time: { ms: number }): FakeScheduler {
  let nextHandle = 1;
  const frames = new Map<number, (frameTime: number) => void>();
  const timeouts = new Map<number, { due: number; run: () => void }>();
  return {
    now: () => time.ms,
    requestFrame(callback) {
      const handle = nextHandle++;
      frames.set(handle, callback);
      return handle;
    },
    cancelFrame(handle) {
      frames.delete(handle as number);
    },
    setTimeout(callback, ms) {
      const handle = nextHandle++;
      timeouts.set(handle, { due: time.ms + ms, run: callback });
      return handle;
    },
    clearTimeout(handle) {
      timeouts.delete(handle as number);
    },
    frame(ms) {
      time.ms += ms;
      for (const handle of [...frames.keys()]) {
        const callback = frames.get(handle);
        if (callback === undefined) continue;
        frames.delete(handle);
        callback(time.ms);
      }
    },
    advance(ms) {
      time.ms += ms;
      for (;;) {
        const due = [...timeouts]
          .filter(([, timeout]) => timeout.due <= time.ms)
          .sort(([, a], [, b]) => a.due - b.due)[0];
        if (due === undefined) return;
        timeouts.delete(due[0]);
        due[1].run();
      }
    },
    pendingFrames: () => frames.size,
    pendingTimeouts: () => timeouts.size,
  };
}

interface FakePort extends PlaybackEnginePort {
  readonly posts: Array<Extract<HostMessage, { type: 'plan' | 'render' }>>;
  readonly renders: () => RenderPost[];
  /** Renders posted and not yet answered. */
  inFlight(): number;
  /** The engine answers the oldest unanswered render, as it would. */
  answer(reason?: SkipReason): void;
  /** Delivers any message, such as an answer to a capture of the app's. */
  emit(message: WorkerMessage): void;
  listeners(): number;
  removals(): number;
}

function fakePort(log: string[]): FakePort {
  const posts: FakePort['posts'] = [];
  const listeners = new Set<(event: { data: WorkerMessage }) => void>();
  const answered = new Set<number>();
  let ids = 0;
  let removed = 0;
  const renders = (): RenderPost[] =>
    posts.filter((post): post is RenderPost => post.type === 'render');
  return {
    posts,
    renders,
    postMessage(message) {
      posts.push(message);
      log.push(message.type === 'plan' ? 'post:plan' : `post:render:${message.t}`);
    },
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      removed += 1;
      listeners.delete(listener);
    },
    nextRequestId: () => ++ids,
    inFlight: () => renders().filter((post) => !answered.has(post.requestId)).length,
    answer(reason) {
      const render = renders().find((post) => !answered.has(post.requestId));
      if (render === undefined) return;
      answered.add(render.requestId);
      const message: WorkerMessage =
        reason === undefined
          ? { type: 'frame-ready', requestId: render.requestId, t: render.t }
          : { type: 'frame-skipped', requestId: render.requestId, t: render.t, reason };
      for (const listener of [...listeners]) listener({ data: message });
    },
    emit(message) {
      for (const listener of [...listeners]) listener({ data: message });
    },
    listeners: () => listeners.size,
    removals: () => removed,
  };
}

interface ClockScript {
  state: 'running' | 'holding';
  mode: 'audio' | 'system';
  from: Micros;
  startedAt: number;
  readonly starts: Array<{ from: Micros; duration: Micros }>;
  /** What the controller's last read of the clock answered. */
  lastReading: PreviewClockReading | undefined;
  /** How many times the controller read the clock. */
  reads: number;
}

type PlayAnswer = MixPreviewResult<void>;

const OK: PlayAnswer = { ok: true, value: undefined };

interface Options {
  /** The app passes audio ports (default false). */
  readonly audio?: boolean;
  readonly sampleRate?: number;
  /** The host's creation waits for `arrive()` (default false: it answers at once). */
  readonly held?: boolean;
  readonly seconds?: readonly number[];
  readonly open?: boolean;
  /** The clock reads 'holding' from the start of a run (default running). */
  readonly holding?: boolean;
  readonly attach?: boolean;
}

interface Contextual {
  sampleRate: number;
  state: AudioContextState;
  baseLatency: number;
  outputLatency: number;
  getOutputTimestamp(): AudioTimestamp;
  resume(): Promise<void>;
  close(): Promise<void>;
}

function makeWorld(session: PlaybackSession<Profile>, options: Options = {}) {
  const log: string[] = [];
  const time = { ms: 0 };
  const scheduler = fakeScheduler(time);
  const port = fakePort(log);
  const script: ClockScript = {
    state: options.holding === true ? 'holding' : 'running',
    mode: 'system',
    from: 0,
    startedAt: 0,
    starts: [],
    lastReading: undefined,
    reads: 0,
  };
  const calls = { createContext: 0, resume: 0, close: 0, feeders: 0, terminate: 0, hostPlays: 0 };
  const creations: Array<Deferred<MixPreviewResult<MixPreviewHost>>> = [];
  const hosts: MixPreviewHost[] = [];
  // How many times each host was closed, in the order the hosts were made.
  const hostCloses: number[] = [];
  // How many times each host was played, in the same order.
  const hostPlaysBy: number[] = [];
  // Each `stats()` answers the next one as its `failure`, and null once none is left.
  const failures: MixPreviewFailure[] = [];
  // Each `stats()` carries the next batch of feed issues, and none once none is left.
  const issueBatches: MixFeedIssue[][] = [];
  // What the host was asked to reopen.
  const reopened: string[] = [];
  const hostPlays: Array<PlayAnswer | Deferred<PlayAnswer>> = [];
  const setPlans: unknown[] = [];

  const context: Contextual = {
    sampleRate: options.sampleRate ?? MIX_SAMPLE_RATE,
    state: 'suspended',
    baseLatency: 0,
    outputLatency: 0,
    getOutputTimestamp: () => ({ contextTime: 0, performanceTime: 0 }),
    resume() {
      calls.resume += 1;
      log.push('resume');
      context.state = 'running';
      return Promise.resolve();
    },
    close() {
      calls.close += 1;
      log.push('context.close');
      context.state = 'closed';
      return Promise.resolve();
    },
  };

  const feeder: PlaybackFeeder = {
    postMessage: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    terminate: () => {
      calls.terminate += 1;
      log.push('terminate');
    },
  };

  function fakeHost(): MixPreviewHost {
    const index = hostCloses.push(0) - 1;
    hostPlaysBy.push(0);
    const host: MixPreviewHost = {
      transport: 'port',
      setPlan(plan) {
        log.push('setPlan');
        setPlans.push(plan);
      },
      play() {
        calls.hostPlays += 1;
        hostPlaysBy[index] = (hostPlaysBy[index] ?? 0) + 1;
        log.push('play');
        const next = hostPlays.shift() ?? OK;
        return 'promise' in next ? next.promise : Promise.resolve(next);
      },
      pause: () => {
        log.push('pause');
      },
      seek: (frame) => {
        log.push(`seek:${frame}`);
      },
      anchors: () => [],
      reopen: (fingerprint) => {
        reopened.push(fingerprint);
      },
      stats: () =>
        Promise.resolve({
          ...statsOf(),
          failure: failures.shift() ?? null,
          issues: issueBatches.shift() ?? [],
        }),
      close: () => {
        hostCloses[index] = (hostCloses[index] ?? 0) + 1;
        log.push('close');
      },
    };
    hosts.push(host);
    return host;
  }

  const controller: PlaybackController = createPlaybackControllerWith(
    {
      session,
      resolveAsset: (asset) => ({ variant: 'original', source: asset.fileName }),
      audio:
        options.audio === true
          ? {
              createContext: () => {
                calls.createContext += 1;
                log.push('createContext');
                return context as unknown as AudioContext;
              },
              workletUrl: 'mix.worklet.js',
              startFeeder: () => {
                calls.feeders += 1;
                log.push('startFeeder');
                return feeder;
              },
            }
          : undefined,
      scheduler,
    },
    {
      createMixPreviewHost: () => {
        log.push('createHost');
        if (options.held === true) {
          const creation = deferred<MixPreviewResult<MixPreviewHost>>();
          creations.push(creation);
          return creation.promise;
        }
        return Promise.resolve({ ok: true, value: fakeHost() });
      },
      createPreviewClock: (clockOptions?: PreviewClockOptions): PreviewClock => {
        script.mode = clockOptions?.audio === undefined ? 'system' : 'audio';
        log.push(clockOptions?.audio === undefined ? 'clock:system' : 'clock:audio');
        const read = (at: number = time.ms): PreviewClockReading => {
          const reading: PreviewClockReading =
            script.state === 'holding'
              ? { t: script.from, state: 'holding', mode: script.mode }
              : {
                  t: script.from + Math.max(0, Math.round((at - script.startedAt) * 1000)),
                  state: 'running',
                  mode: script.mode,
                };
          script.lastReading = reading;
          script.reads += 1;
          return reading;
        };
        return {
          start(from, duration) {
            log.push(`clock.start:${from}`);
            script.starts.push({ from, duration });
            script.from = from;
            script.startedAt = time.ms;
          },
          stop() {
            log.push('clock.stop');
            return read().t;
          },
          read,
          stats: () => ({
            mode: script.mode,
            fallbacks: 0,
            lastFallback: null,
            anchorsUsed: 0,
            lastOutputTimestamp: null,
            baseLatency: null,
            outputLatency: null,
          }),
        };
      },
    },
  );

  if (options.attach !== false) controller.attachEngine(port);

  // The status, as the listener sees it, after each change.
  const statuses: PlaybackStatus[] = [];
  controller.subscribe((state, previous) => {
    if (state.status !== previous.status) statuses.push(state.status);
  });

  return {
    controller,
    session,
    scheduler,
    port,
    log,
    time,
    script,
    calls,
    context,
    hosts,
    hostCloses,
    hostPlaysBy,
    failures,
    issueBatches,
    reopened,
    hostPlays,
    setPlans,
    creations,
    statuses,
    state: (): PlaybackState => controller.getState(),
    frame: (ms = 16): void => scheduler.frame(ms),
    // Runs `count` frames of `ms`, answering the render in flight after each, as an engine at once.
    frames(count: number, ms = 16): void {
      for (let n = 0; n < count; n += 1) {
        scheduler.frame(ms);
        port.answer();
      }
    },
    // The creation answers with a host.
    async arrive(): Promise<void> {
      creations.at(-1)?.resolve({ ok: true, value: fakeHost() });
      await settle();
    },
    // The first frame sends the opened document's plan; its picture is drawn and answered.
    settleFirstPlan(): void {
      scheduler.frame(16);
      port.answer();
      log.length = 0;
      port.posts.length = 0;
    },
    // Plays and lets the host's creation and play settle, then a frame to read the clock.
    async play(): Promise<ReturnType<PlaybackController['play']>> {
      const started = controller.play();
      await settle();
      return started;
    },
    renderTimes: (): Micros[] => port.renders().map((post) => post.t),
    plans: (): number => port.posts.filter((post) => post.type === 'plan').length,
  };
}

function statsOf(): MixPreviewStats {
  return {
    transport: 'port',
    playing: false,
    primed: true,
    position: 0,
    anchor: null,
    quantaMixed: 0,
    framesMissing: 0,
    anchorJumps: 0,
    issues: [],
    lanesExhausted: 0,
    failure: null,
  };
}

function localSession() {
  const store = createAppStateStore<Profile>();
  const diagnostics: Diagnostic[] = [];
  const counts = { subscribed: 0, unsubscribed: 0, targetsAdded: 0, targetsRemoved: 0 };
  const session: PlaybackSession<Profile> = {
    store: {
      ...store,
      subscribe: (listener) => {
        counts.subscribed += 1;
        const unsubscribe = store.subscribe(listener);
        return () => {
          counts.unsubscribed += 1;
          unsubscribe();
        };
      },
      reportDiagnostic: (diagnostic) => {
        diagnostics.push(diagnostic);
        store.reportDiagnostic(diagnostic);
      },
    },
    reportFeedIssues: () => undefined,
    addReopenTarget: () => {
      counts.targetsAdded += 1;
      return () => {
        counts.targetsRemoved += 1;
      };
    },
  };
  return { store, session, diagnostics, counts };
}

// A controller over the store of the test's own, with a document open and its plan sent and drawn.
function build(options: Options = {}) {
  const local = localSession();
  if (options.open !== false) {
    local.store.setDocument({
      project: projectOf('Controller tests', options.seconds ?? [4, 3, 5]),
      file: undefined,
      clean: true,
    });
  }
  const world = makeWorld(local.session, options);
  if (options.open !== false) world.settleFirstPlan();
  return { ...world, store: local.store, diagnostics: local.diagnostics, counts: local.counts };
}

type World = ReturnType<typeof build>;

function execute(world: World, command: Command): void {
  const answer = world.store.execute('set-clip-duration', command);
  if (!answer.ok) throw new Error(`the store refused the command: ${answer.refused}`);
}

const MAX = Number.MAX_SAFE_INTEGER;

describe('transport: play (TR1)', () => {
  it.each([
    ['no-document', { open: false }],
    ['disposed', {}],
  ] as const)(
    'resolves refused %s, never rejecting, with nothing posted or started',
    async (refused, options) => {
      const world = build(options);
      if (refused === 'disposed') await world.controller.dispose();

      await expect(world.controller.play()).resolves.toEqual({ ok: false, refused });

      expect(world.state().status).toBe('paused');
      expect(world.log).toEqual([]);
    },
  );

  it('resolves refused scrubbing during a scrub', async () => {
    const world = build();
    world.controller.beginScrub();

    await expect(world.controller.play()).resolves.toEqual({ ok: false, refused: 'scrubbing' });

    expect(world.state().status).toBe('paused');
  });

  it('is starting when play() returns, and resolves from, and the sound, once the clock runs', async () => {
    const world = build();

    const started = world.controller.play();

    expect(world.state().status).toBe('starting');
    world.frame();
    expect(world.state().status).toBe('playing');
    await expect(started).resolves.toEqual({
      ok: true,
      from: 0,
      sound: { on: false, silence: 'no-audio-ports' },
    });
  });

  it('starts at 0 from ended, and at the playhead from paused', () => {
    const world = build({ seconds: [2] });
    world.controller.seek(1 * S);
    void world.controller.play();
    expect(world.script.starts).toEqual([{ from: 1 * S, duration: MAX }]);
    world.frames(1, 1500);
    expect(world.state().status).toBe('ended');

    void world.controller.play();

    expect(world.state().t).toBe(0);
    expect(world.script.starts.at(-1)).toEqual({ from: 0, duration: MAX });
  });
});

describe('transport: one run (TR2)', () => {
  it('answers the same promise to a second play() while starting, and while playing, with one host.play', async () => {
    const world = build({ audio: true });

    const first = world.controller.play();
    const second = world.controller.play();
    await settle();

    expect(second).toBe(first);
    expect(world.log.filter((entry) => entry === 'play')).toHaveLength(1);

    world.frame();
    expect(world.state().status).toBe('playing');
    const third = world.controller.play();

    expect(third).toBe(first);
    expect(world.log.filter((entry) => entry === 'play')).toHaveLength(1);
    expect(world.log.filter((entry) => entry.startsWith('clock.start'))).toHaveLength(1);
  });
});

describe('transport: a run’s order (TR3)', () => {
  it('seeks the host, plays it, then starts the clock with the largest safe time, in that order', async () => {
    const world = build({ audio: true });

    void world.controller.play();
    await settle();

    expect(world.log).toEqual([
      'createContext',
      'resume',
      'startFeeder',
      'createHost',
      'setPlan',
      'clock:audio',
      `seek:${mixFrameAt(0)}`,
      'play',
      'clock.start:0',
    ]);
    expect(world.script.starts).toEqual([{ from: 0, duration: MAX }]);
  });

  it('does all three in one synchronous step once the host exists, and starts only the clock without audio', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frame();
    world.controller.pause();
    world.log.length = 0;

    queueMicrotask(() => world.log.push('microtask'));
    void world.controller.play();

    expect(world.log).toEqual([
      `seek:${mixFrameAt(world.state().t)}`,
      'play',
      `clock.start:${world.state().t}`,
    ]);
    await settle();
    expect(world.log.at(-1)).toBe('microtask');

    const silent = build();
    void silent.controller.play();
    expect(silent.log).toEqual(['clock:system', 'clock.start:0']);
  });
});

describe('transport: pause (TR4)', () => {
  it.each(['starting', 'playing'] as const)(
    'while %s pauses the host and stops the clock in one call, sets t to the clock’s answer, stops the frames, and settles the pending play() stopped',
    async (status) => {
      const world = build({ audio: true });
      const started = world.controller.play();
      await settle();
      if (status === 'playing') world.frames(2);
      expect(world.state().status).toBe(status);
      world.log.length = 0;
      const posted = world.port.renders().length;

      const stoppedAt = world.controller.pause();

      expect(world.log).toEqual(['pause', 'clock.stop']);
      expect(world.state()).toMatchObject({ status: 'paused', t: stoppedAt });
      // The clock's time at now, not the last time posted for drawing, which is a lead ahead of it.
      expect(stoppedAt).toBe((world.time.ms - world.script.startedAt) * 1000);
      expect(world.scheduler.pendingFrames()).toBe(0);
      world.frames(20);
      expect(world.port.renders()).toHaveLength(posted);
      if (status === 'starting') {
        await expect(started).resolves.toEqual({ ok: false, refused: 'stopped' });
      }
    },
  );

  it('while paused and while ended answers t and calls nothing', () => {
    const world = build({ seconds: [2] });
    world.controller.seek(1 * S);

    expect(world.controller.pause()).toBe(1 * S);

    void world.controller.play();
    world.frames(1, 1500);
    expect(world.state().status).toBe('ended');
    world.log.length = 0;

    expect(world.controller.pause()).toBe(2 * S);
    expect(world.log).toEqual([]);
  });
});

describe('transport: seek while stopped (TR5) and the time (ER1)', () => {
  it('clamps to the duration, posts one render, calls no host method, and leaves the state paused', () => {
    const world = build({ audio: true });

    const answer = world.controller.seek(99 * S);

    expect(answer).toEqual({ ok: true });
    expect(world.state()).toMatchObject({ status: 'paused', t: 12 * S });
    expect(world.log).toEqual(['post:render:' + (12 * S - 1)]);
  });

  it('leaves ended as paused, with the playhead where it was sought', () => {
    const world = build({ seconds: [2] });
    void world.controller.play();
    world.frames(1, 2500);
    expect(world.state().status).toBe('ended');

    expect(world.controller.seek(1 * S)).toEqual({ ok: true });

    expect(world.state()).toMatchObject({ status: 'paused', t: 1 * S });
  });

  it.each([-1, 1.5, Number.NaN, 2 ** 53])('throws RangeError for %s', (t) => {
    const world = build();

    expect(() => world.controller.seek(t)).toThrow(RangeError);
    expect(world.state().t).toBe(0);
  });

  it.each([
    ['no-document', { open: false }],
    ['disposed', {}],
  ] as const)('answers refused %s', async (refused, options) => {
    const world = build(options);
    if (refused === 'disposed') await world.controller.dispose();

    expect(world.controller.seek(1 * S)).toEqual({ ok: false, refused });
  });

  it('answers refused scrubbing during a scrub', () => {
    const world = build();
    world.controller.beginScrub();

    expect(world.controller.seek(1 * S)).toEqual({ ok: false, refused: 'scrubbing' });
  });
});

describe('transport: seek while running (TR6)', () => {
  it('restarts the run: one host.seek, one clock.start, no second host.play, a new floor, starting, and the pending play() settled stopped', async () => {
    const world = build({ audio: true });
    const started = world.controller.play();
    await settle();
    world.frames(3, 1000);
    const before = world.renderTimes();
    world.log.length = 0;

    expect(world.controller.seek(1 * S)).toEqual({ ok: true });

    expect(world.log).toEqual([`seek:${mixFrameAt(1 * S)}`, `clock.start:${1 * S}`]);
    expect(world.state()).toMatchObject({ status: 'starting', t: 1 * S });
    // The floor of the run is cleared: the first post after the restart is earlier than the last before it.
    world.frames(1, 16);
    expect(world.renderTimes().at(-1)).toBeLessThan(before.at(-1) ?? 0);
    // A play() answered the run before the seek; a pending one is settled stopped.
    await expect(started).resolves.toMatchObject({ ok: true });

    const second = build({ audio: true });
    const pending = second.controller.play();
    await settle();
    second.controller.seek(2 * S);
    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
  });

  it('while the host is being made moves the playhead, settles play() stopped, leaves starting, calls nothing, and starts at that time when the host arrives', async () => {
    const world = build({ audio: true, held: true });
    const pending = world.controller.play();
    await settle();
    world.log.length = 0;

    world.controller.seek(2 * S);

    expect(world.state()).toMatchObject({ status: 'starting', t: 2 * S });
    expect(world.log).toEqual([]);
    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });

    await world.arrive();

    expect(world.log).toEqual([
      'setPlan',
      'clock:audio',
      `seek:${mixFrameAt(2 * S)}`,
      'play',
      `clock.start:${2 * S}`,
    ]);
  });
});

describe('transport: play() of a run a seek restarted (TR2, TR6)', () => {
  it('answers with the time the restarted run started at, once the clock runs', async () => {
    const world = build();
    void world.controller.play();
    world.frames(2);
    world.controller.seek(2 * S);
    const asked = world.controller.play();
    world.frames(1);

    await expect(asked).resolves.toMatchObject({ ok: true, from: 2 * S });
    await expect(world.controller.play()).resolves.toMatchObject({ ok: true, from: 2 * S });

    world.controller.seek(3 * S);
    world.frames(1);
    expect(world.state().status).toBe('playing');
    await expect(world.controller.play()).resolves.toMatchObject({ ok: true, from: 3 * S });
  });
});

describe('a command sees the latest revision, not the last frame’s (RV5)', () => {
  it('sends a marked plan before a run starts', () => {
    const world = build();
    execute(world, lastClipTakes(3, 1 * S));

    void world.controller.play();

    const plan = world.log.indexOf('post:plan');
    expect(plan).toBeGreaterThanOrEqual(0);
    expect(plan).toBeLessThan(world.log.indexOf('clock.start:0'));
  });

  it('clamps a seek and a scrub step to the duration of the latest revision', () => {
    const world = build();
    execute(world, lastClipTakes(3, 1 * S));

    world.controller.seek(10 * S);
    expect(world.state()).toMatchObject({ t: 8 * S, duration: 8 * S });

    execute(world, lastClipTakes(3, 2 * S));
    world.controller.beginScrub();
    world.controller.scrubTo(10 * S);
    expect(world.state()).toMatchObject({ t: 9 * S, duration: 9 * S });
  });
});

describe('transport: the host is being made (TR4, TR6)', () => {
  it('pauses with no host or clock method, settles play() stopped, and starts nothing when the host arrives, until the next play(), which makes no second host', async () => {
    const world = build({ audio: true, held: true });
    const pending = world.controller.play();
    await settle();
    world.log.length = 0;

    world.controller.pause();

    expect(world.log).toEqual([]);
    expect(world.state().status).toBe('paused');
    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });

    await world.arrive();

    expect(world.log).toEqual(['setPlan', 'clock:audio']);
    expect(world.state().status).toBe('paused');
    world.log.length = 0;

    void world.controller.play();

    expect(world.log).toEqual([`seek:${mixFrameAt(0)}`, 'play', 'clock.start:0']);
    expect(world.creations).toHaveLength(1);
  });

  it('answers a play() after a seek with the time the run will start at', async () => {
    const world = build({ audio: true, held: true });
    void world.controller.play();
    await settle();
    world.controller.seek(2 * S);

    const again = world.controller.play();
    await world.arrive();
    world.frame();

    await expect(again).resolves.toMatchObject({ ok: true, from: 2 * S });
  });
});

describe('transport: a resume is a seek and a play (TR7)', () => {
  it('seeks the host at the paused time before playing it', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(3, 100);
    const pausedAt = world.controller.pause();
    world.log.length = 0;

    void world.controller.play();

    expect(world.log).toEqual([`seek:${mixFrameAt(pausedAt)}`, 'play', `clock.start:${pausedAt}`]);
  });
});

describe('transport: the end (TR8, TR9)', () => {
  it('pauses the host and stops the clock together, ends at the duration, posts no render at or past it, then does nothing', async () => {
    const world = build({ audio: true, seconds: [2] });
    void world.controller.play();
    await settle();
    world.frames(1, 100);
    world.log.length = 0;

    world.frames(1, 1950);

    expect(world.log).toEqual(['pause', 'clock.stop']);
    expect(world.state()).toMatchObject({ status: 'ended', t: 2 * S });
    expect(world.renderTimes().every((t) => t < 2 * S)).toBe(true);
    const posted = world.port.renders().length;
    world.log.length = 0;

    world.frames(50, 100);

    expect(world.port.renders()).toHaveLength(posted);
    expect(world.log).toEqual([]);
    expect(world.scheduler.pendingFrames()).toBe(0);
  });

  it('holds, posting nothing, a frame whose display instant is at the end while the clock is not', () => {
    const world = build({ seconds: [2] });
    void world.controller.play();
    world.frames(1, 100);
    const posted = world.port.renders().length;
    const holds = world.controller.counters().holds;

    // At now the clock reads 1.98 s; its display instant, a lead later, is past 2 s.
    world.frame(1880);

    expect(world.state().status).toBe('playing');
    expect(world.port.renders()).toHaveLength(posted);
    expect(world.controller.counters().holds).toBe(holds + 1);
    expect(world.renderTimes().every((t) => t < 2 * S)).toBe(true);
  });
});

describe('transport: an empty movie (TR10, AU1)', () => {
  it('creates and resumes the context in the call, starts no run, leaves the state, and resolves empty', async () => {
    const world = build({ audio: true, seconds: [] });
    const before = world.state();
    world.log.length = 0;

    const answer = world.controller.play();

    expect(world.log).toEqual(['createContext', 'resume']);
    await expect(answer).resolves.toEqual({ ok: false, refused: 'empty' });
    await settle();
    expect(world.state()).toBe(before);
    expect(world.log).toEqual(['createContext', 'resume']);
  });
});

describe('the clock: playing is the clock running (CL2)', () => {
  it('stays starting, with play() unresolved, while the clock holds after host.play() resolved ok, and plays at the first running frame', async () => {
    const world = build({ audio: true, holding: true });
    const answered = vi.fn();

    void world.controller.play().then(answered);
    await settle();
    world.frames(2);

    expect(world.log.filter((entry) => entry === 'play')).toHaveLength(1);
    expect(world.state().status).toBe('starting');
    expect(answered).not.toHaveBeenCalled();

    world.script.state = 'running';
    world.frame();

    expect(world.state().status).toBe('playing');
    await settle();
    expect(answered).toHaveBeenCalledWith({
      ok: true,
      from: 0,
      sound: { on: true, mode: 'audio' },
    });
  });
});

describe('the clock: the reading of a state change (CL2)', () => {
  // Each change of the status, with the reading the state carried and the clock reads made by then.
  function watch(world: World) {
    const seen: Array<{
      status: PlaybackStatus;
      reading: PreviewClockReading | null;
      reads: number;
      lastRead: PreviewClockReading | undefined;
    }> = [];
    world.controller.subscribe((state, previous) => {
      if (state.status === previous.status) return;
      seen.push({
        status: state.status,
        reading: state.lastReading,
        reads: world.script.reads,
        lastRead: world.script.lastReading,
      });
    });
    return seen;
  }

  it('holds, at the change to playing, the reading the controller made the change on, and no later one', () => {
    const world = build();
    void world.controller.play();
    const seen = watch(world);
    const before = world.script.reads;

    world.frame();

    expect(seen.map((change) => change.status)).toEqual(['playing']);
    const [change] = seen;
    expect(change?.reading).toEqual({ t: 16_000, state: 'running', mode: 'system' });
    // The frame's one read, and the state carries that very object: no read was made for the listener.
    expect(change?.reads).toBe(before + 1);
    expect(change?.reading).toBe(change?.lastRead);
    // Later reads of the frame made other readings, which the state does not take.
    expect(world.script.reads).toBeGreaterThan(before + 1);
    expect(world.state().lastReading).toBe(change?.reading);
    expect(world.state().lastReading).not.toBe(world.script.lastReading);
  });

  it('is kept by changes of the time alone, and replaced at the next change of the status', () => {
    const world = build();
    void world.controller.play();
    world.frame();
    const atPlaying = world.state().lastReading;

    world.frame();
    world.script.state = 'holding';
    const beforeHold = world.script.reads;
    const held = watch(world);
    world.frame();

    expect(held.map((change) => change.status)).toEqual(['starting']);
    expect(held[0]?.reading).toEqual({ t: 0, state: 'holding', mode: 'system' });
    expect(held[0]?.reads).toBe(beforeHold + 1);
    expect(held[0]?.reading).not.toBe(atPlaying);
    expect(atPlaying).toEqual({ t: 16_000, state: 'running', mode: 'system' });
  });

  it('holds the reading the controller made the change to ended on', () => {
    const world = build({ seconds: [2] });
    void world.controller.play();
    const seen = watch(world);
    const before = world.script.reads;

    world.frame(2500);

    expect(seen.map((change) => change.status)).toEqual(['ended']);
    // The frame's read, then the stop's (which answers where the clock stopped): the state carries the frame's.
    expect(seen[0]?.reads).toBe(before + 2);
    expect(seen[0]?.reading).not.toBe(seen[0]?.lastRead);
    expect(seen[0]?.reading).toEqual({ t: 2_500_000, state: 'running', mode: 'system' });
  });

  it('is null for a change no clock reading was made for', () => {
    const world = build();
    expect(world.state().lastReading).toBeNull();

    void world.controller.play();
    expect(world.state().lastReading).toBeNull();

    world.frame();
    expect(world.state().lastReading).not.toBeNull();
    world.controller.pause();
    expect(world.state().status).toBe('paused');
    expect(world.state().lastReading).toBeNull();

    world.controller.seek(S);
    expect(world.state().lastReading).toBeNull();
  });
});

describe('the clock: a hold in a run (CL3)', () => {
  it('sets starting on a hold after playing and playing again when the clock runs: playing, starting, playing', () => {
    const world = build();
    void world.controller.play();
    world.frames(2);

    world.script.state = 'holding';
    world.frame();
    world.script.state = 'running';
    world.frame();

    expect(world.statuses).toEqual(['starting', 'playing', 'starting', 'playing']);
  });
});

describe('the clock: frames only while running (CL5)', () => {
  it('has no frame pending paused or ended with nothing marked, after any command, and queues one for one store change', () => {
    const world = build({ seconds: [2] });
    expect(world.scheduler.pendingFrames()).toBe(0);
    world.controller.seek(1 * S);
    world.controller.beginScrub();
    world.controller.scrubTo(S / 2);
    world.controller.endScrub();
    world.controller.setHidden(true);
    world.controller.setHidden(false);
    world.controller.pause();
    expect(world.scheduler.pendingFrames()).toBe(0);

    void world.controller.play();
    world.frames(1, 1500);
    expect(world.state().status).toBe('ended');
    expect(world.scheduler.pendingFrames()).toBe(0);

    execute(world, lastClipTakes(1, 3 * S));
    expect(world.scheduler.pendingFrames()).toBe(1);
    execute(world, lastClipTakes(1, 4 * S));
    expect(world.scheduler.pendingFrames()).toBe(1);
  });
});

describe('the gesture (AU1)', () => {
  it('creates the context and resumes it before play() returns, resumes a suspended one the same way, and not a running one', async () => {
    const world = build({ audio: true });

    const first = world.controller.play();

    expect(world.log.slice(0, 2)).toEqual(['createContext', 'resume']);
    expect(world.calls.createContext).toBe(1);
    await settle();
    world.frame();
    world.controller.pause();
    world.log.length = 0;

    void world.controller.play();
    expect(world.log).not.toContain('resume');
    world.controller.pause();
    world.context.state = 'suspended';
    world.log.length = 0;

    void world.controller.play();

    expect(world.log[0]).toBe('resume');
    expect(world.calls.createContext).toBe(1);
    await first;
  });
});

describe('scrubbing: begin (SB1)', () => {
  it.each([
    ['no-document', { open: false }],
    ['disposed', {}],
  ] as const)('answers refused %s', async (refused, options) => {
    const world = build(options);
    if (refused === 'disposed') await world.controller.dispose();

    expect(world.controller.beginScrub()).toEqual({ ok: false, refused });
  });

  it('answers refused scrubbing in a scrub', () => {
    const world = build();
    world.controller.beginScrub();

    expect(world.controller.beginScrub()).toEqual({ ok: false, refused: 'scrubbing' });
  });

  it('pauses a run as TR4 does, remembers it, and settles the pending play() stopped', async () => {
    const world = build({ audio: true });
    const pending = world.controller.play();
    await settle();
    world.log.length = 0;

    expect(world.controller.beginScrub()).toEqual({ ok: true });

    expect(world.log).toEqual(['pause', 'clock.stop']);
    expect(world.state()).toMatchObject({ scrubbing: true, status: 'paused' });
    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
  });
});

describe('scrubbing: steps are picture only (SB2)', () => {
  it('calls no host method and starts no clock across 100 steps, and the playhead is the clamped last time', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.controller.beginScrub();
    world.log.length = 0;

    for (let step = 1; step <= 100; step += 1) world.controller.scrubTo(step * 200_000);
    world.controller.scrubTo(99 * S);

    expect(world.log.filter((entry) => !entry.startsWith('post:'))).toEqual([]);
    expect(world.state().t).toBe(12 * S);
  });
});

describe('scrubbing: outside a scrub (SB3)', () => {
  it('posts nothing and changes no state', () => {
    const world = build();
    const before = world.state();

    world.controller.scrubTo(2 * S);

    expect(world.state()).toBe(before);
    expect(world.port.posts).toEqual([]);
  });
});

describe('scrubbing: end (SB4)', () => {
  it('is refused no-scrub without a scrub', () => {
    const world = build();

    expect(world.controller.endScrub()).toEqual({ ok: false, refused: 'no-scrub' });
  });

  it('restarts a run it stopped with exactly one host.seek at the last time and TR3’s order', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.controller.beginScrub();
    world.controller.scrubTo(5 * S);
    world.log.length = 0;

    expect(world.controller.endScrub()).toEqual({ ok: true });

    expect(world.log).toEqual([`seek:${mixFrameAt(5 * S)}`, 'play', `clock.start:${5 * S}`]);
    expect(world.state()).toMatchObject({ scrubbing: false, status: 'starting', t: 5 * S });
  });

  it('calls no host method when no run was stopped, and the next play() seeks', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.controller.pause();
    world.controller.beginScrub();
    world.controller.scrubTo(3 * S);
    world.log.length = 0;

    world.controller.endScrub();

    expect(world.log.filter((entry) => !entry.startsWith('post:'))).toEqual([]);
    expect(world.state().status).toBe('paused');
    void world.controller.play();
    expect(world.log).toEqual([`seek:${mixFrameAt(3 * S)}`, 'play', `clock.start:${3 * S}`]);
  });
});

describe('scrubbing: a scrub ended for it (SB5)', () => {
  async function scrubbingAfterARun() {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.controller.beginScrub();
    world.controller.scrubTo(5 * S);
    world.log.length = 0;
    return world;
  }

  it('restarts nothing after a document change, which ends the scrub', async () => {
    const world = await scrubbingAfterARun();

    world.store.setDocument({ project: projectOf('Other', [6]), file: undefined, clean: true });
    world.frame();

    expect(world.state()).toMatchObject({ scrubbing: false, status: 'paused', t: 0 });
    expect(world.controller.endScrub()).toEqual({ ok: false, refused: 'no-scrub' });
    expect(world.log.filter((entry) => /^(seek|play|clock\.start)/.test(entry))).toEqual([]);
  });

  it('restarts nothing after setHidden(true)', async () => {
    const world = await scrubbingAfterARun();

    world.controller.setHidden(true);

    expect(world.controller.endScrub()).toEqual({ ok: true });
    expect(world.state().status).toBe('paused');
    expect(world.log.filter((entry) => /^(seek|play|clock\.start)/.test(entry))).toEqual([]);
  });

  it('restarts nothing after dispose, which refuses the end', async () => {
    const world = await scrubbingAfterARun();

    await world.controller.dispose();

    expect(world.controller.endScrub()).toEqual({ ok: false, refused: 'disposed' });
    expect(world.log.filter((entry) => /^(seek|play|clock\.start)/.test(entry))).toEqual([]);
  });
});

describe('scrubbing: a burst (RQ1, RQ2, RQ3, SB2)', () => {
  it('posts one render for 1 000 steps in one task, then one more at the last time, then nothing; 998 were replaced', () => {
    const world = build();
    world.controller.beginScrub();

    for (let step = 1; step <= 1000; step += 1) world.controller.scrubTo(step * 10_000);

    expect(world.renderTimes()).toEqual([10_000]);
    expect(world.port.inFlight()).toBe(1);

    world.port.answer();

    expect(world.renderTimes()).toEqual([10_000, 1000 * 10_000]);
    world.port.answer();
    expect(world.port.inFlight()).toBe(0);
    world.frames(5);
    expect(world.renderTimes()).toEqual([10_000, 1000 * 10_000]);
    expect(world.controller.counters().replaced).toBe(998);
  });
});

describe('edits while playing (ED1, ED4)', () => {
  const edits: Array<[string, (world: World) => void]> = [
    ['a store command', (world) => execute(world, lastClipTakes(3, 6 * S))],
    [
      'an undo',
      (world) => {
        expect(world.store.undo()).toEqual({ ok: true });
      },
    ],
    [
      'a redo',
      (world) => {
        expect(world.store.redo()).toEqual({ ok: true });
      },
    ],
  ];

  it.each(edits)(
    '%s during a run sends one new plan at the next frame and calls no host or clock method, with the status unchanged',
    async (name, edit) => {
      const world = build({ audio: true });
      // An undo needs an edit before it, and a redo an undone one.
      if (name !== 'a store command') execute(world, lastClipTakes(3, 6 * S));
      if (name === 'a redo') world.store.undo();
      world.frame();
      world.port.answer();
      world.log.length = 0;
      void world.controller.play();
      await settle();
      world.frames(2);
      const status = world.state().status;
      world.log.length = 0;

      edit(world);

      expect(world.log).toEqual([]);
      world.frame();
      world.port.answer();

      expect(world.log.filter((entry) => entry === 'post:plan')).toHaveLength(1);
      expect(world.log.filter((entry) => entry === 'setPlan')).toHaveLength(1);
      expect(
        world.log.filter((entry) => /^(seek|play|pause|clock\.(start|stop))/.test(entry)),
      ).toEqual([]);
      expect(world.state().status).toBe(status);
      const planAt = world.log.indexOf('post:plan');
      expect(world.log.slice(planAt + 1).some((entry) => entry.startsWith('post:render'))).toBe(
        true,
      );
    },
  );
});

describe('a new plan is a new picture (RQ2 after a plan)', () => {
  it('draws a time again after an edit while its first picture is in flight', () => {
    const world = build();
    world.controller.seek(1 * S);
    expect(world.renderTimes()).toEqual([1 * S]);

    execute(world, lastClipTakes(3, 6 * S));
    world.frame();
    expect(world.renderTimes()).toEqual([1 * S]);
    world.port.answer();

    expect(world.renderTimes()).toEqual([1 * S, 1 * S]);
  });
});

describe('edits while playing: the sound follows through setPlan (ED2)', () => {
  it('reaches the host only through setPlan, never a seek', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.log.length = 0;

    execute(world, renaming('Louder') as Command);
    world.frame();

    expect(world.log.filter((entry) => entry === 'setPlan')).toHaveLength(1);
    expect(world.log.filter((entry) => entry.startsWith('seek'))).toEqual([]);
    expect(world.setPlans.at(-1)).toBe(world.state().plan);
  });
});

describe('edits while playing: a length change (ED3)', () => {
  it('ends the run at the next frame when the movie is shortened below the playhead', () => {
    const world = build();
    void world.controller.play();
    world.frames(8, 1000);
    expect(world.state().status).toBe('playing');

    execute(world, lastClipTakes(3, 1 * S));
    world.frame(100);

    expect(world.state()).toMatchObject({ status: 'ended', duration: 8 * S });
  });

  it('plays on past the old duration when the movie is lengthened, and the duration follows', () => {
    const world = build({ seconds: [2] });
    void world.controller.play();
    world.frames(1, 1500);
    execute(world, lastClipTakes(1, 5 * S));
    world.frames(1, 100);

    expect(world.state()).toMatchObject({ status: 'playing', duration: 5 * S });
    world.frames(1, 1000);
    expect(world.state().t).toBeGreaterThan(2 * S);
    expect(world.state().status).toBe('playing');
  });
});

// A session over the fake platform, with a job worker that records what is posted and delivers what the test emits.
async function realWorld(options: Options = {}, source: 'new' | 'read-only' = 'new') {
  const platform = createFakePlatform({ now: () => 1_000 });
  const posted: Array<Record<string, unknown>> = [];
  const listeners: Array<(event: { data?: unknown }) => void> = [];
  const worker: JobWorker = {
    postMessage: (message) => {
      posted.push(message as Record<string, unknown>);
    },
    addEventListener: (type, listener) => {
      if (type === 'message') listeners.push(listener as (event: { data?: unknown }) => void);
    },
    terminate: () => undefined,
  };
  const session: AppSession<Profile> = await startAppSession({
    projectFiles: platform.projectFiles,
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
    assetPlatform: 'windows',
    sweep: () => Promise.resolve({ ok: true, value: { removed: 0, kept: 0, failed: 0 } }),
    startJobWorker: () => worker,
    capabilities: Promise.resolve({ tag: 'profile' }),
    timers: { now: () => 1_000, setTimeout: () => 0, clearTimeout: () => undefined },
  });
  const world = makeWorld(session, options);
  const project = projectOf('First', options.seconds ?? [4, 3, 5]);
  if (source === 'new') {
    await session.documents.newDocument(project, { discard: true });
  } else {
    // A file a later version wrote opens read-only.
    const chosen = await platform.projectFiles.chooseToSave('future');
    if (!chosen.ok) throw new Error('setup failed');
    const newer = serializeProject(project).replace('"schemaVersion": 1', '"schemaVersion": 2');
    await platform.projectFiles.write(chosen.value.location, newer);
    const opened = await session.documents.open(chosen.value.location, { discard: true });
    if (!opened.ok) throw new Error(`open failed: ${opened.failure.code}`);
  }
  world.settleFirstPlan();
  return {
    ...world,
    platform,
    app: session,
    documents: session.documents,
    closeSession: () => session.close(),
    /** What the session posted to its job worker. */
    posted,
    /** The job worker answers. */
    emitJob(data: unknown): void {
      for (const listener of listeners) listener({ data });
    },
  };
}

describe('document changes stop playback (DO1)', () => {
  const second = projectOf('Second', [6]);

  // The run is stopped before the new plan, `play()` is settled, and the new document is drawn once at 0.
  async function expectStopped(
    world: Pick<World, 'controller' | 'frame' | 'frames' | 'log' | 'plans' | 'state'>,
    change: () => Promise<void> | void,
    progress: 'starting' | 'playing',
  ): Promise<void> {
    const pending = world.controller.play();
    await settle();
    if (progress === 'playing') world.frames(2);
    expect(world.state().status).toBe(progress);
    world.log.length = 0;
    const planned = world.plans();

    await change();
    world.frame();

    expect(world.state()).toMatchObject({ status: 'paused', t: 0, duration: 6 * S });
    if (progress === 'starting') {
      await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
    }
    const stop = world.log.indexOf('clock.stop');
    const plan = world.log.indexOf('post:plan');
    expect(stop).toBeGreaterThanOrEqual(0);
    expect(stop).toBeLessThan(plan);
    expect(world.plans()).toBe(planned + 1);
    expect(world.log.slice(plan + 1).filter((entry) => entry.startsWith('post:render'))).toEqual([
      'post:render:0',
    ]);
  }

  const changes: Array<[string, (world: Awaited<ReturnType<typeof realWorld>>) => Promise<void>]> =
    [
      [
        'newDocument',
        async (world) => {
          await world.documents.newDocument(second, { discard: true });
        },
      ],
      [
        'open',
        async (world) => {
          const chosen = await world.platform.projectFiles.chooseToSave('second');
          if (!chosen.ok) throw new Error('setup failed');
          await world.platform.projectFiles.write(chosen.value.location, serializeProject(second));
          const opened = await world.documents.open(chosen.value.location, { discard: true });
          if (!opened.ok) throw new Error(`open failed: ${opened.failure.code}`);
        },
      ],
    ];

  it.each(
    changes.flatMap(([name, change]) => [
      [name, change, 'starting'] as const,
      [name, change, 'playing'] as const,
    ]),
  )(
    '%s while %s stops the run, settles play() stopped, and draws once at 0, paused',
    async (_name, change, progress) => {
      const world = await realWorld({ audio: true });

      await expectStopped(world, () => change(world), progress);
    },
  );

  // A restore needs a pending offer, which any other opening declines, so no session can restore during a run: the store's own document set, as the restore makes it.
  it('a restore, a document set from a copy, stops the run as the others do', async () => {
    const world = build({ audio: true });

    await expectStopped(
      world,
      () => world.store.setDocument({ project: second, file: undefined, clean: false }),
      'playing',
    );
  });
});

describe('a document closed (DO2)', () => {
  it('leaves no plan, a playhead and duration of 0, posts and sets no plan, and refuses play, seek, and beginScrub', async () => {
    const world = await realWorld({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.log.length = 0;

    await world.documents.close({ discard: true });
    world.frame();

    expect(world.state()).toMatchObject({
      plan: undefined,
      t: 0,
      duration: 0,
      status: 'paused',
    });
    expect(world.log.filter((entry) => entry === 'post:plan' || entry === 'setPlan')).toEqual([]);
    expect(world.log.filter((entry) => entry.startsWith('post:render'))).toEqual([]);
    await expect(world.controller.play()).resolves.toEqual({
      ok: false,
      refused: 'no-document',
    });
    expect(world.controller.seek(1 * S)).toEqual({ ok: false, refused: 'no-document' });
    expect(world.controller.beginScrub()).toEqual({ ok: false, refused: 'no-document' });
  });
});

describe('visibility (VS1, VS2)', () => {
  it.each(['starting', 'playing'] as const)(
    'setHidden(true) while %s pauses as TR4 does',
    async (status) => {
      const world = build({ audio: true });
      void world.controller.play();
      await settle();
      if (status === 'playing') world.frames(2);
      expect(world.state().status).toBe(status);
      world.log.length = 0;

      world.controller.setHidden(true);

      expect(world.log).toEqual(['pause', 'clock.stop']);
      expect(world.state().status).toBe('paused');
      expect(world.scheduler.pendingFrames()).toBe(0);
    },
  );

  it('setHidden(true) while paused and while ended calls nothing and leaves the state', () => {
    const world = build({ audio: true, seconds: [2] });
    const paused = world.state();
    world.log.length = 0;

    world.controller.setHidden(true);

    expect(world.state()).toBe(paused);
    expect(world.log).toEqual([]);
  });

  it('setHidden(false) calls nothing and leaves the state, and play() while hidden runs', async () => {
    const world = build({ audio: true });
    world.controller.setHidden(true);
    const before = world.state();
    world.log.length = 0;

    world.controller.setHidden(false);

    expect(world.state()).toBe(before);
    expect(world.log).toEqual([]);

    world.controller.setHidden(true);
    void world.controller.play();
    await settle();
    expect(world.state().status).toBe('starting');
    expect(world.log).toContain('clock.start:0');
  });

  it('setHidden(false) during a run leaves it running', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    world.log.length = 0;

    world.controller.setHidden(false);

    expect(world.state().status).toBe('playing');
    expect(world.log).toEqual([]);
  });
});

describe('the end of the movie is drawn as its last frame (TR11)', () => {
  // Each case answers the port that was asked for the picture.
  const endPictures: Array<[string, (world: World) => FakePort]> = [
    [
      'a seek to the duration',
      (world) => {
        world.controller.seek(2 * S);
        return world.port;
      },
    ],
    [
      'a scrub step to the duration',
      (world) => {
        world.controller.beginScrub();
        world.controller.scrubTo(2 * S);
        return world.port;
      },
    ],
    [
      'an edit while ended',
      (world) => {
        void world.controller.play();
        world.frames(1, 2500);
        expect(world.state().status).toBe('ended');
        world.port.posts.length = 0;
        execute(world, renaming('Again') as Command);
        world.frame();
        return world.port;
      },
    ],
    [
      'an attach while ended',
      (world) => {
        void world.controller.play();
        world.frames(1, 2500);
        expect(world.state().status).toBe('ended');
        const other = fakePort(world.log);
        world.controller.attachEngine(other);
        return other;
      },
    ],
  ];

  it.each(endPictures)(
    'asks the engine for duration − 1 µs after %s, while the playhead stays at the duration',
    (_name, act) => {
      const world = build({ seconds: [2] });

      const asked = act(world);

      expect(world.state().t).toBe(2 * S);
      expect(asked.renders().map((post) => post.t)).toEqual([2 * S - 1]);
    },
  );

  it('asks for a time one microsecond before the duration as it is', () => {
    const world = build({ seconds: [2] });

    world.controller.seek(2 * S - 1);

    expect(world.renderTimes().at(-1)).toBe(2 * S - 1);
    expect(world.state().t).toBe(2 * S - 1);
  });
});

describe('a context suspended during a run pauses (CL6)', () => {
  async function playingOnAudio() {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    expect(world.state().status).toBe('playing');
    expect(world.script.mode).toBe('audio');
    return world;
  }

  it.each([['suspended'], ['interrupted']])(
    'a context %s pauses at the next frame as TR4 does, leaving the sound and the diagnostics',
    async (contextState) => {
      const world = await playingOnAudio();
      const sound = world.state().sound;
      world.context.state = contextState as AudioContextState;
      world.log.length = 0;

      world.frame();

      expect(world.log).toEqual(['pause', 'clock.stop']);
      expect(world.state()).toMatchObject({ status: 'paused', sound });
      expect(world.scheduler.pendingFrames()).toBe(0);
      expect(world.diagnostics).toEqual([]);
    },
  );

  it('resumes a suspended context in the next play(), in the call', async () => {
    const world = await playingOnAudio();
    world.context.state = 'suspended';
    world.frame();
    world.log.length = 0;

    void world.controller.play();

    expect(world.log[0]).toBe('resume');
  });

  it('does not pause a run on the system clock, a closed context, or a context lost while starting', async () => {
    const onSystem = await playingOnAudio();
    onSystem.script.mode = 'system';
    onSystem.context.state = 'suspended';
    onSystem.frame();
    expect(onSystem.state().status).toBe('playing');

    const closed = await playingOnAudio();
    closed.context.state = 'closed';
    closed.frame();
    expect(closed.state().status).toBe('playing');

    const starting = build({ audio: true, holding: true });
    void starting.controller.play();
    await settle();
    starting.context.state = 'suspended';
    starting.frames(2);
    expect(starting.state().status).toBe('starting');
  });
});

describe('a synchronous reading of the clock (CL7)', () => {
  it('answers the clock’s reading at now during a run, holding and the mode included', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2, 100);

    expect(world.controller.readClock()).toEqual({ t: 200_000, state: 'running', mode: 'audio' });

    world.script.state = 'holding';
    expect(world.controller.readClock()).toEqual({ t: 0, state: 'holding', mode: 'audio' });
  });

  const fallbacks: Array<[string, () => Promise<World>]> = [
    ['paused', () => Promise.resolve(build())],
    [
      'ended',
      () => {
        const world = build({ seconds: [2] });
        void world.controller.play();
        world.frames(1, 2500);
        return Promise.resolve(world);
      },
    ],
    [
      'starting before the host',
      async () => {
        const world = build({ audio: true, held: true });
        void world.controller.play();
        await settle();
        return world;
      },
    ],
    ['without a document', () => Promise.resolve(build({ open: false }))],
    [
      'after dispose',
      async () => {
        const world = build();
        void world.controller.play();
        world.frames(2);
        await world.controller.dispose();
        return world;
      },
    ],
  ];

  it.each(fallbacks)(
    'answers the playhead, paused, on the system clock, while %s, and calls no clock method',
    async (_name, make) => {
      const world = await make();
      const calls = world.log.length;

      expect(world.controller.readClock()).toEqual({
        t: world.state().t,
        state: 'paused',
        mode: 'system',
      });
      expect(world.log).toHaveLength(calls);
    },
  );
});

describe('counters()', () => {
  it('answers the render path’s counters and no others, the lead included once an answer came', () => {
    const world = build();
    void world.controller.play();
    world.frames(3);

    const counters = world.controller.counters();

    expect(Object.keys(counters).sort()).toEqual([
      'answered',
      'behindClock',
      'holds',
      'lastLatenessUs',
      'late',
      'leadMs',
      'maxLatenessUs',
      'posted',
      'replaced',
      'skipped',
      'waits',
    ]);
    // The picture of the first plan was posted before the port's log was cleared.
    expect(counters.posted).toBe(world.port.renders().length + 1);
    expect(counters.answered).toBe(counters.posted);
    expect(typeof counters.leadMs).toBe('number');
  });
});

describe('what stats() reads of the clock and the host', () => {
  it('has neither before a run, the clock’s and the live host’s during one, and no host after dispose', async () => {
    const world = build({ audio: true });

    const before = await world.controller.stats();
    expect(before).toEqual({
      state: world.state(),
      counters: world.controller.counters(),
      clock: null,
      host: null,
    });

    void world.controller.play();
    await settle();
    world.frames(2);
    const during = await world.controller.stats();
    expect(during.clock).toMatchObject({ mode: 'audio' });
    expect(during.host).toEqual(statsOf());

    await world.controller.dispose();
    expect((await world.controller.stats()).host).toBeNull();
  });
});

describe('refusals are answers, and only a bad time throws (ER1)', () => {
  it('answers every refusal as a value, and throws RangeError for a bad time in seek and scrubTo, in a scrub or not', async () => {
    const world = build();
    const refusals = [
      () => world.controller.endScrub(),
      () => world.controller.beginScrub(),
      () => world.controller.beginScrub(),
      () => world.controller.seek(1 * S),
    ];
    for (const call of refusals) expect(call).not.toThrow();
    expect(world.controller.endScrub()).toEqual({ ok: true });

    expect(() => world.controller.scrubTo(-1)).toThrow(RangeError);
    expect(() => world.controller.scrubTo(0.5)).toThrow(RangeError);
    world.controller.beginScrub();
    expect(() => world.controller.scrubTo(-1)).toThrow(RangeError);

    await world.controller.dispose();
    expect(() => world.controller.play()).not.toThrow();
    await expect(world.controller.play()).resolves.toEqual({ ok: false, refused: 'disposed' });
  });
});

describe('a throwing listener (ER3)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('does not stop the next listener, and its error is rethrown asynchronously', () => {
    vi.useFakeTimers();
    const world = build();
    const failure = new Error('a listener threw');
    const seen: string[] = [];
    world.controller.subscribe(() => {
      throw failure;
    });
    world.controller.subscribe((state) => seen.push(state.status));

    expect(() => world.controller.seek(1 * S)).not.toThrow();
    void world.controller.play();

    expect(seen).toEqual(['paused', 'starting']);
    expect(() => vi.runAllTimers()).toThrow(failure);
  });
});

// A port that goes on delivering to a listener it was told to remove.
function stubbornPort(log: string[]): FakePort {
  const inner = fakePort(log);
  let asked = 0;
  return {
    ...inner,
    removeEventListener: () => {
      asked += 1;
    },
    removals: () => asked,
  };
}

// The port's next post throws `failure`, once.
function failNextPost(port: FakePort, failure: Error): void {
  const post = port.postMessage.bind(port);
  let armed = true;
  port.postMessage = (message) => {
    if (armed) {
      armed = false;
      throw failure;
    }
    post(message);
  };
}

// The port's next request ID throws `failure`, once.
function failNextId(port: FakePort, failure: Error): void {
  const next = port.nextRequestId.bind(port);
  let armed = true;
  port.nextRequestId = () => {
    if (armed) {
      armed = false;
      throw failure;
    }
    return next();
  };
}

describe('the engine port: attach (EP1, EP2)', () => {
  it('moves t with nothing posted before any attach, then posts the plan and one render at t', () => {
    const world = build({ attach: false });
    void world.controller.play();
    world.frames(3, 100);
    expect(world.state().t).toBe(300_000);
    const stoppedAt = world.controller.pause();
    expect(stoppedAt).toBeGreaterThan(0);
    expect(world.state().t).toBe(stoppedAt);
    expect(world.port.posts).toEqual([]);
    world.log.length = 0;

    world.controller.attachEngine(world.port);

    expect(world.log).toEqual(['post:plan', `post:render:${stoppedAt}`]);
    expect(world.port.posts[0]).toMatchObject({ type: 'plan', plan: world.state().plan });
    expect(world.port.posts.every((post) => post.type === 'plan' || post.type === 'render')).toBe(
      true,
    );
  });

  it('posts nothing on attach before any document, and the plan the document gets later', () => {
    const world = build({ open: false });
    expect(world.port.posts).toEqual([]);

    world.store.setDocument({ project: projectOf('Late', [4]), file: undefined, clean: true });
    world.frame();

    expect(world.port.posts.map((post) => post.type)).toEqual(['plan', 'render']);
  });
});

describe('the engine port: one port (EP3)', () => {
  it('detaches the first port, frees its slot for the second, and ignores the first port’s later answers', () => {
    const world = build({ attach: false });
    const first = stubbornPort(world.log);
    world.controller.attachEngine(first);
    world.controller.seek(1 * S);
    expect(first.inFlight()).toBe(1);
    const second = fakePort(world.log);

    world.controller.attachEngine(second);

    expect(first.removals()).toBe(1);
    expect(second.posts.map((post) => post.type)).toEqual(['plan', 'render']);
    expect(second.renders().map((post) => post.t)).toEqual([1 * S]);
    // Both ports number their renders from 1: only the second port's answer is the one in flight.
    const before = world.controller.counters();
    first.answer();
    expect(world.controller.counters()).toEqual(before);
    second.answer();
    expect(world.controller.counters().answered).toBe(before.answered + 1);
  });
});

describe('the engine port: detach (EP4)', () => {
  it('removes the listener, frees the slot, posts nothing more, and is idempotent', () => {
    const world = build({ attach: false });
    const detach = world.controller.attachEngine(world.port);
    world.controller.seek(1 * S);
    expect(world.port.inFlight()).toBe(1);

    detach();

    expect(world.port.listeners()).toBe(0);
    expect(world.port.removals()).toBe(1);
    const posted = world.port.posts.length;
    void world.controller.play();
    world.frames(3);
    world.controller.pause();
    execute(world, lastClipTakes(3, 6 * S));
    world.frame();
    world.controller.seek(2 * S);
    world.controller.beginScrub();
    world.controller.scrubTo(3 * S);
    expect(world.port.posts).toHaveLength(posted);

    // The slot is free: the next port gets its picture at once.
    const next = fakePort(world.log);
    world.controller.attachEngine(next);
    expect(next.renders()).toHaveLength(1);

    detach();

    expect(world.port.removals()).toBe(1);
    expect(next.listeners()).toBe(1);
    expect(next.inFlight()).toBe(1);
  });
});

describe('the engine port: a port that throws (ER5)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers the command as usual, rethrows a render post’s error asynchronously, and posts again at the next request', () => {
    vi.useFakeTimers();
    const world = build();
    const failure = new Error('postMessage threw');
    failNextPost(world.port, failure);

    expect(world.controller.seek(1 * S)).toEqual({ ok: true });

    expect(world.renderTimes()).toEqual([]);
    expect(() => vi.runAllTimers()).toThrow(failure);
    world.controller.seek(2 * S);
    expect(world.renderTimes()).toEqual([2 * S]);
  });

  it.each(['postMessage', 'nextRequestId'] as const)(
    'a run’s frame whose %s throws is rethrown asynchronously and the next frame posts',
    async (method) => {
      vi.useFakeTimers();
      const world = build();
      const failure = new Error(`${method} threw`);
      const started = world.controller.play();
      if (method === 'postMessage') failNextPost(world.port, failure);
      else failNextId(world.port, failure);

      expect(() => world.frame()).not.toThrow();

      expect(world.renderTimes()).toEqual([]);
      expect(world.state().status).toBe('playing');
      await expect(started).resolves.toMatchObject({ ok: true });
      expect(() => vi.runAllTimers()).toThrow(failure);
      world.frame();
      expect(world.renderTimes()).toHaveLength(1);
    },
  );

  it('frees the slot when the post an answer makes throws', () => {
    vi.useFakeTimers();
    const world = build();
    world.controller.beginScrub();
    world.controller.scrubTo(1 * S);
    world.controller.scrubTo(2 * S);
    const failure = new Error('postMessage threw');
    failNextPost(world.port, failure);

    expect(() => world.port.answer()).not.toThrow();

    expect(() => vi.runAllTimers()).toThrow(failure);
    expect(world.renderTimes()).toEqual([1 * S]);
    world.controller.scrubTo(3 * S);
    expect(world.renderTimes()).toEqual([1 * S, 3 * S]);
  });

  it('rethrows the error of a plan post, which a frame and an attach go on past', () => {
    vi.useFakeTimers();
    const world = build();
    execute(world, lastClipTakes(3, 6 * S));
    const failure = new Error('the plan post threw');
    failNextPost(world.port, failure);

    expect(() => world.frame()).not.toThrow();

    expect(() => vi.runAllTimers()).toThrow(failure);
    expect(world.renderTimes()).toEqual([0]);

    const second = fakePort(world.log);
    failNextPost(second, failure);
    world.controller.attachEngine(second);
    expect(second.renders().map((post) => post.t)).toEqual([0]);
    expect(() => vi.runAllTimers()).toThrow(failure);
  });
});

describe('the engine’s diagnostics and the controller’s (DG1, DG3)', () => {
  it('reports each engine diagnostic once, keyed by its code and its asset or preset, as kind engine', () => {
    const world = build();

    world.port.emit({
      type: 'diagnostic',
      diagnostic: {
        code: 'source-unavailable',
        severity: 'warning',
        assetId: 'photo-1',
        reason: 'none',
      },
    });
    world.port.emit({
      type: 'diagnostic',
      diagnostic: {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'zoom-in@1',
        slot: 'pan-zoom',
        reason: 'unknown',
      },
    });
    world.port.emit({
      type: 'diagnostic',
      diagnostic: { code: 'context-lost', severity: 'warning' },
    });

    expect(
      world.store.getState().diagnostics.map(({ key, kind, code }) => ({ key, kind, code })),
    ).toEqual([
      { key: 'engine:source-unavailable:photo-1', kind: 'engine', code: 'source-unavailable' },
      { key: 'engine:preset-unavailable:zoom-in@1', kind: 'engine', code: 'preset-unavailable' },
      { key: 'engine:context-lost', kind: 'engine', code: 'context-lost' },
    ]);
    expect(world.diagnostics).toHaveLength(3);
  });

  it('reports nothing for the answers of a detached port, and nothing of another message', () => {
    const world = build({ attach: false });
    const port = stubbornPort(world.log);
    const detach = world.controller.attachEngine(port);
    detach();

    port.emit({ type: 'diagnostic', diagnostic: { code: 'context-lost', severity: 'warning' } });

    expect(world.diagnostics).toEqual([]);
  });

  it('reports a host’s failure and a refused context as kind playback, with the keys of B8’s table', async () => {
    const failed = build({ audio: true });
    failed.failures.push({ code: 'processor-failed', message: 'the processor stopped' });
    void failed.controller.play();
    await settle();
    failed.scheduler.advance(100);
    await settle();

    expect(failed.store.getState().diagnostics).toEqual([
      expect.objectContaining({
        key: 'playback:host-failed',
        kind: 'playback',
        code: 'processor-failed',
      }),
    ]);

    const refused = build({ audio: true, sampleRate: 44_100 });
    void refused.controller.play();
    await settle();

    expect(refused.store.getState().diagnostics).toEqual([
      expect.objectContaining({
        key: 'playback:host-unavailable',
        kind: 'playback',
        code: 'wrong-sample-rate',
      }),
    ]);
  });
});

describe('counters are not diagnostics (DG4)', () => {
  it('reports nothing for 10 late frames, 10 waits, and 10 skipped answers', () => {
    const world = build();
    void world.controller.play();
    // A frame may hold instead of posting, as the lead shrinks.
    for (let n = 0; n < 50 && world.controller.counters().skipped < 10; n += 1) {
      world.frame(16);
      world.port.answer('error');
    }
    world.frame(16);
    for (let n = 0; n < 10; n += 1) world.frame(16);
    world.port.answer();
    // Three quick answers to one slow one keep the lead short, so the slow ones are late.
    for (let n = 0; n < 100 && world.controller.counters().late < 10; n += 1) {
      world.frame(16);
      if (n % 4 === 3) world.time.ms += 200;
      world.port.answer();
    }

    const counters = world.controller.counters();
    expect(counters.skipped).toBe(10);
    expect(counters.waits).toBeGreaterThanOrEqual(10);
    expect(counters.late).toBeGreaterThanOrEqual(10);
    expect(world.diagnostics).toEqual([]);
    expect(world.store.getState().diagnostics).toEqual([]);
  });
});

describe('a picture lost with the context is asked again while stopped (RQ11)', () => {
  const lostAt = (world: World, t: Micros): void => {
    world.controller.seek(t);
    world.port.answer('context-lost');
  };

  it('asks again at the same time after 100 ms, and after each such answer, until one is drawn', () => {
    const world = build();
    lostAt(world, 1 * S);
    expect(world.scheduler.pendingTimeouts()).toBe(1);

    world.scheduler.advance(99);
    expect(world.renderTimes()).toEqual([1 * S]);
    world.scheduler.advance(1);
    expect(world.renderTimes()).toEqual([1 * S, 1 * S]);
    world.port.answer('context-lost');
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    world.scheduler.advance(100);
    expect(world.renderTimes()).toEqual([1 * S, 1 * S, 1 * S]);

    world.port.answer();

    expect(world.scheduler.pendingTimeouts()).toBe(0);
    world.scheduler.advance(1000);
    expect(world.renderTimes()).toHaveLength(3);
  });

  it('keeps at most one timeout pending, through a scrub whose two pictures were both lost', () => {
    const world = build();
    world.controller.beginScrub();
    world.controller.scrubTo(1 * S);
    world.controller.scrubTo(2 * S);

    world.port.answer('context-lost');
    expect(world.renderTimes()).toEqual([1 * S, 2 * S]);
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    world.port.answer('context-lost');

    expect(world.scheduler.pendingTimeouts()).toBe(1);
    world.scheduler.advance(100);
    expect(world.renderTimes().at(-1)).toBe(2 * S);
    expect(world.scheduler.pendingTimeouts()).toBe(0);
  });

  it('schedules nothing for a skip for another reason, or for one answered while playing', () => {
    const world = build();
    world.controller.seek(1 * S);
    world.port.answer('error');
    expect(world.scheduler.pendingTimeouts()).toBe(0);

    void world.controller.play();
    world.frame();
    world.port.answer('context-lost');

    expect(world.scheduler.pendingTimeouts()).toBe(0);
    world.frame();
    expect(world.port.inFlight()).toBe(1);
  });

  const clearers: Array<[string, (world: World & { detach(): void }) => Promise<void> | void]> = [
    ['play', (world) => void world.controller.play()],
    ['seek', (world) => void world.controller.seek(2 * S)],
    ['beginScrub', (world) => void world.controller.beginScrub()],
    [
      'a new plan',
      (world) => {
        execute(world, lastClipTakes(3, 6 * S));
        world.frame();
      },
    ],
    [
      'a detach',
      (world) => {
        world.detach();
      },
    ],
    ['dispose', (world) => world.controller.dispose()],
  ];

  it.each(clearers)('%s clears the pending timeout', async (_name, act) => {
    const local = build({ attach: false });
    const detach = local.controller.attachEngine(local.port);
    const world = Object.assign(local, { detach });
    lostAt(world, 1 * S);
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    await act(world);
    expect(world.scheduler.pendingTimeouts()).toBe(0);
    world.port.answer();
    const posted = world.port.renders().length;

    expect(world.scheduler.pendingTimeouts()).toBe(0);
    world.scheduler.advance(1000);

    expect(world.port.renders()).toHaveLength(posted);
  });

  it('is cleared by a drawn picture, such as the next step of a scrub whose earlier picture was lost', () => {
    const world = build();
    world.controller.beginScrub();
    world.controller.scrubTo(1 * S);
    world.port.answer('context-lost');
    world.controller.scrubTo(2 * S);
    expect(world.scheduler.pendingTimeouts()).toBe(1);

    world.port.answer();

    expect(world.scheduler.pendingTimeouts()).toBe(0);
    world.scheduler.advance(1000);
    expect(world.renderTimes()).toEqual([1 * S, 2 * S]);
  });

  it('asks nothing when it falls due in a run a scrub’s end restarted', () => {
    const world = build();
    void world.controller.play();
    world.frames(2);
    world.controller.beginScrub();
    world.controller.scrubTo(1 * S);
    world.port.answer('context-lost');
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    world.controller.endScrub();
    expect(world.state().status).toBe('starting');
    const posted = world.port.renders().length;

    world.scheduler.advance(100);

    expect(world.port.renders()).toHaveLength(posted);
  });

  it('asks nothing when it falls due after a new document, or a closed one', () => {
    const replaced = build();
    lostAt(replaced, 1 * S);
    replaced.store.setDocument({
      project: projectOf('Second', [6]),
      file: undefined,
      clean: false,
    });
    replaced.frame();
    replaced.port.answer();
    const afterReplace = replaced.port.renders().length;
    replaced.scheduler.advance(1000);
    expect(replaced.port.renders()).toHaveLength(afterReplace);

    const closed = build();
    lostAt(closed, 1 * S);
    closed.store.setDocument(undefined);
    closed.frame();
    const afterClose = closed.port.renders().length;
    closed.scheduler.advance(1000);
    expect(closed.port.renders()).toHaveLength(afterClose);
    expect(closed.scheduler.pendingTimeouts()).toBe(0);
  });

  it('ignores a timeout it could not clear, which still falls due', () => {
    vi.useFakeTimers();
    try {
      const world = build();
      lostAt(world, 1 * S);
      const failure = new Error('clearTimeout threw');
      const real = world.scheduler.clearTimeout.bind(world.scheduler);
      world.scheduler.clearTimeout = () => {
        throw failure;
      };

      world.controller.seek(2 * S);
      world.port.answer();
      world.scheduler.clearTimeout = real;
      const posted = world.port.renders().length;
      world.scheduler.advance(1000);

      expect(world.port.renders()).toHaveLength(posted);
      expect(() => vi.runAllTimers()).toThrow(failure);
    } finally {
      vi.useRealTimers();
    }
  });
});

// What dispose itself may call, in any order.
const CLOSING = ['pause', 'clock.stop', 'close', 'terminate', 'context.close'];

describe('dispose closes everything (DP1)', () => {
  it('closes the host, feeder, context, listener, subscription, reopen target, frame, and timeout once each, settles play() stopped, and answers a second call with the same promise', async () => {
    const world = build({ audio: true, holding: true });
    const pending = world.controller.play();
    await settle();
    expect(world.state().status).toBe('starting');
    expect(world.scheduler.pendingFrames()).toBe(1);
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    expect(world.counts.targetsAdded).toBe(1);
    expect(world.counts.subscribed).toBeGreaterThan(0);
    world.log.length = 0;

    const first = world.controller.dispose();
    await first;

    expect(world.hostCloses).toEqual([1]);
    expect(world.calls.terminate).toBe(1);
    expect(world.calls.close).toBe(1);
    expect(world.port.listeners()).toBe(0);
    expect(world.port.removals()).toBe(1);
    expect(world.counts.unsubscribed).toBe(world.counts.subscribed);
    expect(world.counts.targetsRemoved).toBe(1);
    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(world.scheduler.pendingTimeouts()).toBe(0);
    expect(world.log.filter((entry) => entry === 'pause')).toHaveLength(1);
    expect(world.log.filter((entry) => entry === 'clock.stop')).toHaveLength(1);
    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
    const entries = world.log.length;

    const second = world.controller.dispose();

    expect(second).toBe(first);
    await second;
    expect(world.log).toHaveLength(entries);
    expect(world.hostCloses).toEqual([1]);
    expect(world.calls.close).toBe(1);
    expect(world.calls.terminate).toBe(1);
    expect(world.port.removals()).toBe(1);
    expect(world.counts.unsubscribed).toBe(world.counts.subscribed);
    expect(world.counts.targetsRemoved).toBe(1);
  });
});

describe('a dispose inside an await (DP2)', () => {
  interface Mark {
    readonly world: World;
    readonly port: FakePort;
    /** The log's length, and the port's posts, when dispose was called. */
    readonly at: number;
    readonly posted: number;
  }

  const rows: Array<[string, () => Promise<Mark>]> = [
    [
      'the frame that compiles a pending revision',
      async () => {
        const world = build({ audio: true });
        void world.controller.play();
        await settle();
        world.frames(2);
        execute(world, lastClipTakes(3, 6 * S));
        let mark: Mark | undefined;
        world.controller.subscribe((state, previous) => {
          if (state.plan === previous.plan || mark !== undefined) return;
          mark = { world, port: world.port, at: world.log.length, posted: world.port.posts.length };
          void world.controller.dispose();
        });
        world.frame();
        if (mark === undefined) throw new Error('the frame did not compile the revision');
        return mark;
      },
    ],
    [
      'a render answer held across it',
      async () => {
        const world = build({ attach: false });
        const port = stubbornPort(world.log);
        world.controller.attachEngine(port);
        world.controller.beginScrub();
        world.controller.scrubTo(1 * S);
        world.controller.scrubTo(2 * S);
        expect(port.inFlight()).toBe(1);
        const mark = { world, port, at: world.log.length, posted: port.posts.length };

        void world.controller.dispose();
        port.answer();
        await settle();

        expect(port.posts).toHaveLength(mark.posted);
        return mark;
      },
    ],
    [
      'the host’s creation',
      async () => {
        const world = build({ audio: true, held: true });
        const pending = world.controller.play();
        await settle();
        expect(world.creations).toHaveLength(1);
        const mark = {
          world,
          port: world.port,
          at: world.log.length,
          posted: world.port.posts.length,
        };

        void world.controller.dispose();
        await world.arrive();

        expect(world.hostCloses).toEqual([1]);
        expect(world.setPlans).toEqual([]);
        await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
        return mark;
      },
    ],
  ];

  it.each(rows)(
    '%s: nothing is posted or called after it, but what it closes',
    async (_name, run) => {
      const { world, port, at, posted } = await run();
      await settle();
      await world.controller.dispose();

      expect(world.log.slice(at).filter((entry) => !CLOSING.includes(entry))).toEqual([]);
      expect(port.posts).toHaveLength(posted);
      expect(world.calls.close).toBeLessThanOrEqual(1);
      expect(world.hostCloses.every((closes) => closes <= 1)).toBe(true);
    },
  );

  it('leaves no host open when it comes before the creation is even asked for', async () => {
    const world = build({ audio: true, held: true });
    const pending = world.controller.play();

    void world.controller.dispose();
    await settle();
    await world.arrive();

    await expect(pending).resolves.toEqual({ ok: false, refused: 'stopped' });
    expect(world.hostCloses.every((closes) => closes === 1)).toBe(true);
    expect(world.log.filter((entry) => /^(seek|play|clock\.start|setPlan)/.test(entry))).toEqual(
      [],
    );
  });
});

describe('after dispose (DP3)', () => {
  type Row = [string, (world: World, other: FakePort) => unknown, unknown];
  const rows: Row[] = [
    ['play', (world) => world.controller.play(), { ok: false, refused: 'disposed' }],
    ['seek', (world) => world.controller.seek(1 * S), { ok: false, refused: 'disposed' }],
    ['beginScrub', (world) => world.controller.beginScrub(), { ok: false, refused: 'disposed' }],
    ['endScrub', (world) => world.controller.endScrub(), { ok: false, refused: 'disposed' }],
    ['pause', (world) => world.controller.pause(), 2 * S],
    [
      'scrubTo',
      (world) => {
        world.controller.scrubTo(3 * S);
        return undefined;
      },
      undefined,
    ],
    [
      'setHidden(true)',
      (world) => {
        world.controller.setHidden(true);
        return undefined;
      },
      undefined,
    ],
    [
      'setHidden(false)',
      (world) => {
        world.controller.setHidden(false);
        return undefined;
      },
      undefined,
    ],
    [
      'attachEngine',
      (world, other) => {
        const detach = world.controller.attachEngine(other);
        detach();
        return 'detached';
      },
      'detached',
    ],
  ];

  it.each(rows)(
    '%s answers as DP3 says and changes and posts nothing',
    async (_name, act, expected) => {
      const world = build({ audio: true });
      world.controller.seek(2 * S);
      await world.controller.dispose();
      const state = world.state();
      const entries = world.log.length;
      const other = fakePort(world.log);

      await expect(Promise.resolve(act(world, other))).resolves.toEqual(expected);

      expect(world.state()).toBe(state);
      expect(world.log).toHaveLength(entries);
      expect(other.posts).toEqual([]);
      expect(other.listeners()).toBe(0);
    },
  );

  it('still answers getState, counters, and stats', async () => {
    const world = build({ audio: true });
    world.controller.seek(2 * S);
    await world.controller.dispose();

    expect(world.controller.getState()).toMatchObject({ status: 'paused', t: 2 * S });
    expect(world.controller.counters().posted).toBeGreaterThan(0);
    expect(await world.controller.stats()).toMatchObject({ state: world.state(), host: null });
  });
});

describe('a session closed first (DP4)', () => {
  it('still closes the context, the host, and the feeder in dispose', async () => {
    const world = await realWorld({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    expect(world.hosts).toHaveLength(1);

    await world.closeSession();
    await world.controller.dispose();

    expect(world.hostCloses).toEqual([1]);
    expect(world.calls.terminate).toBe(1);
    expect(world.calls.close).toBe(1);
    expect(world.state().status).toBe('paused');
  });
});

describe('the seeded walk (RQ1, RQ5, RQ10, EP2, CL2, AU5, DP1, ED5)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  // mulberry32: a small seeded generator, so a failing seed reproduces.
  const generator = (seed: number): (() => number) => {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  };

  const STEPS = 100;

  interface Coverage {
    renders: number;
    hosts: number;
    playingSteps: number;
    endedSteps: number;
    skips: number;
  }

  // 'frame' and 'answer' steps may post within a run; any other step may restart it.
  type Kind = 'frame' | 'answer' | 'store' | 'other';

  async function walk(seed: number, failures: string[], coverage: Coverage): Promise<void> {
    vi.useFakeTimers();
    const random = generator(seed);
    const whole = (below: number): number => Math.floor(random() * below);
    const world = build({ audio: true, attach: false });
    const fail = (step: number, what: string): void => {
      failures.push(`seed ${seed} step ${step}: ${what}`);
    };

    const ports: FakePort[] = [];
    const seen = new Map<FakePort, number>();
    const usedIds = new Map<FakePort, Set<number>>();
    let attached: { readonly port: FakePort; readonly detach: () => void } | undefined;
    const attach = (): void => {
      const port = fakePort(world.log);
      ports.push(port);
      attached = { port, detach: world.controller.attachEngine(port) };
    };
    attach();

    const unsupported: PlayAnswer = {
      ok: false,
      failure: { code: 'unsupported', message: 'scripted' },
    };
    const actions: Array<[Kind, () => Promise<void> | void]> = [
      [
        'other',
        () => {
          void world.controller.play();
        },
      ],
      [
        'other',
        () => {
          void world.controller.play();
        },
      ],
      ['other', () => void world.controller.pause()],
      ['other', () => void world.controller.seek(whole(14 * S))],
      ['other', () => void world.controller.seek(9 * S + whole(3 * S))],
      ['other', () => void world.controller.beginScrub()],
      ['other', () => void world.controller.scrubTo(whole(14 * S))],
      ['other', () => void world.controller.endScrub()],
      [
        'store',
        () =>
          void world.store.execute(
            'set-clip-duration',
            lastClipTakes(1 + whole(3), (1 + whole(5)) * S),
          ),
      ],
      ['store', () => void world.store.undo()],
      ['store', () => void world.store.redo()],
      ['other', () => world.controller.setHidden(random() < 0.5)],
      ['frame', () => world.frame(16)],
      ['frame', () => world.frame(16)],
      ['frame', () => world.frame(16)],
      ['frame', () => world.frame(400)],
      ['frame', () => world.frame(2500)],
      ['answer', () => attached?.port.answer()],
      ['answer', () => attached?.port.answer()],
      ['answer', () => attached?.port.answer(random() < 0.5 ? 'error' : 'context-lost')],
      ['other', () => void world.hostPlays.push(unsupported)],
      ['other', () => void world.failures.push({ code: 'processor-failed', message: 'scripted' })],
      ['other', attach],
      ['other', () => attached?.detach()],
      ['other', () => world.scheduler.advance(50)],
      ['other', () => world.scheduler.advance(150)],
      [
        'other',
        () => {
          world.script.state = world.script.state === 'running' ? 'holding' : 'running';
        },
      ],
    ];

    // Half the seeds dispose somewhere in the walk; the others run to its end.
    const disposeAt = seed % 2 === 0 ? whole(STEPS) : -1;
    let disposedLog: number | undefined;
    let lastHistory = world.store.getState().document?.history;
    let runPostT: number | undefined;
    let baseline: number[] = [];

    for (let step = 0; step < STEPS; step += 1) {
      let kind: Kind = 'other';
      if (step === disposeAt) {
        await world.controller.dispose();
      } else {
        const [chosen, act] = actions[whole(actions.length)] ??
          actions[0] ?? ['other', () => undefined];
        kind = chosen;
        await act();
      }
      await settle();
      if (step === disposeAt) disposedLog = world.log.length;

      const state = world.controller.getState();
      const running = state.status === 'starting' || state.status === 'playing';
      if (!Number.isSafeInteger(state.t) || state.t < 0 || state.t > state.duration) {
        fail(step, `t ${state.t} outside [0, ${state.duration}]`);
      }
      if (state.status === 'playing' && world.script.lastReading?.state !== 'running') {
        fail(step, 'playing though the last reading was not running (CL2)');
      }
      if (state.status === 'playing') coverage.playingSteps += 1;
      if (state.status === 'ended') coverage.endedSteps += 1;

      if (attached !== undefined && attached.port.inFlight() > 1) fail(step, 'RQ1: two in flight');
      for (const port of ports) {
        const posts = port.posts.slice(seen.get(port) ?? 0);
        seen.set(port, port.posts.length);
        const used = usedIds.get(port) ?? new Set<number>();
        usedIds.set(port, used);
        for (const post of posts) {
          const type: string = post.type;
          if (type !== 'plan' && type !== 'render') fail(step, `EP2: posted ${type}`);
          if (post.type !== 'render') continue;
          coverage.renders += 1;
          if (used.has(post.requestId)) fail(step, `RQ10: ID ${post.requestId} posted twice`);
          used.add(post.requestId);
          if (running && (kind === 'frame' || kind === 'answer')) {
            if (runPostT !== undefined && post.t < runPostT) {
              fail(step, `RQ5: ${post.t} posted after ${runPostT} in a run`);
            }
            runPostT = post.t;
          }
        }
      }
      if (!running || kind === 'other' || kind === 'store') runPostT = undefined;

      if (world.hostCloses.filter((closes) => closes === 0).length > 1)
        fail(step, 'two live hosts');
      if (running) {
        world.hostPlaysBy.forEach((plays, index) => {
          if (plays - (baseline[index] ?? 0) > 1 + PLAYBACK_MAX_PLAY_RETRIES) {
            fail(
              step,
              `AU5: host ${index} played ${plays - (baseline[index] ?? 0)} times in a run`,
            );
          }
        });
      } else {
        baseline = [...world.hostPlaysBy];
      }
      if (
        world.hostCloses.some((closes) => closes > 1) ||
        world.calls.close > 1 ||
        world.calls.terminate > world.calls.feeders ||
        ports.some((port) => port.removals() > 1)
      ) {
        fail(step, 'DP1: a fake was closed twice');
      }
      if (disposedLog !== undefined) {
        if (world.log.length !== disposedLog) fail(step, 'DP1: called after dispose');
        if (world.scheduler.pendingFrames() + world.scheduler.pendingTimeouts() > 0) {
          fail(step, 'DP1: a frame or timeout pending after dispose');
        }
      }

      const history = world.store.getState().document?.history;
      if (kind === 'store') lastHistory = history;
      else if (history !== lastHistory) fail(step, 'ED5: the history changed without the test');
    }

    coverage.hosts += world.hosts.length;
    coverage.skips += world.controller.counters().skipped;
    try {
      vi.runAllTimers();
    } catch (error) {
      fail(STEPS, `an error was rethrown: ${String(error)}`);
    }
    vi.useRealTimers();
  }

  it('keeps every invariant after every step: 3 000 steps, 30 seeds', async () => {
    const failures: string[] = [];
    const coverage: Coverage = { renders: 0, hosts: 0, playingSteps: 0, endedSteps: 0, skips: 0 };
    for (let seed = 1; seed <= 30; seed += 1) await walk(seed, failures, coverage);

    expect(failures).toEqual([]);
    // The walk reaches what it checks.
    expect(coverage.renders).toBeGreaterThan(150);
    expect(coverage.hosts).toBeGreaterThan(20);
    expect(coverage.playingSteps).toBeGreaterThan(100);
    expect(coverage.endedSteps).toBeGreaterThan(0);
    expect(coverage.skips).toBeGreaterThan(20);
  });
});

describe('a read-only document is played, never edited (ED5)', () => {
  it('plays, seeks, scrubs, and ends, and leaves the store as it was, with no history', async () => {
    const world = await realWorld({ audio: true }, 'read-only');
    const before = world.app.store.getState();
    expect(before.document?.history).toBeUndefined();
    expect(before.document?.readOnly).toBeDefined();

    const pending = world.controller.play();
    await settle();
    world.frames(3);
    world.controller.seek(2 * S);
    await settle();
    world.controller.pause();
    world.controller.beginScrub();
    world.controller.scrubTo(5 * S);
    world.controller.endScrub();
    void world.controller.play();
    await settle();
    world.frames(1, 20_000);
    world.frames(1, 20_000);
    await pending;

    expect(world.state().status).toBe('ended');
    expect(world.state().t).toBe(world.state().duration);
    expect(world.app.store.getState()).toBe(before);
    expect(world.app.store.getState().document?.history).toBeUndefined();
  });
});

describe('no DOM global is read (PD1)', () => {
  it('makes, plays, scrubs, and disposes a controller that reads no window, document, performance, requestAnimationFrame, AudioContext, or Worker', async () => {
    const names = [
      'window',
      'document',
      'performance',
      'requestAnimationFrame',
      'AudioContext',
      'Worker',
    ];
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

    try {
      const world = build({ audio: true });
      void world.controller.play();
      await settle();
      world.frames(3);
      world.controller.seek(1 * S);
      world.controller.beginScrub();
      world.controller.scrubTo(2 * S);
      world.controller.endScrub();
      world.controller.setHidden(true);
      await world.controller.dispose();
    } finally {
      for (const [name, descriptor] of saved) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
        else Object.defineProperty(globalThis, name, descriptor);
      }
    }

    expect(reads).toEqual([]);
  });
});

describe('the feed path through the real session (FE2)', () => {
  const SONG = `fp1-4000-${'d'.repeat(64)}`;
  const SONG_PROBE = {
    ok: true,
    value: {
      fingerprint: SONG,
      size: 4000,
      media: {
        kind: 'audio',
        metadata: {
          mimeType: 'audio/mp4',
          duration: 30 * S,
          codec: 'mp4a.40.2',
          sampleRate: 48_000,
          channels: 2,
        },
      },
      diagnostics: [],
    },
  };
  const PREPARED = { audio: 'prepared', location: 'opfs:pcm/song', frames: 48_000, cached: false };

  const submits = (world: { posted: Array<Record<string, unknown>> }) =>
    world.posted.filter((message) => message.type === 'submit');

  // The session has probed the song, so it can prepare it; the run is playing.
  async function started() {
    const world = await realWorld({ audio: true });
    const probe = world.app.media.probe('opfs:media/song.m4a');
    world.emitJob({ type: 'done', id: submits(world).length - 1, output: SONG_PROBE });
    await probe.outcome;
    void world.controller.play();
    await settle();
    world.frames(2);
    return world;
  }

  it('turns a polled issue into a feed diagnostic of the store and posts a prepared-audio job', async () => {
    const world = await started();
    const jobs = submits(world).length;
    world.issueBatches.push([{ code: 'not-prepared', fingerprint: SONG, message: 'not prepared' }]);

    world.scheduler.advance(100);
    await settle();

    expect(world.app.store.getState().diagnostics).toEqual([
      expect.objectContaining({
        key: `feed:not-prepared:${SONG}`,
        kind: 'feed',
        code: 'not-prepared',
        fingerprint: SONG,
      }),
    ]);
    expect(submits(world)).toHaveLength(jobs + 1);
    expect(submits(world).at(-1)).toMatchObject({
      kind: 'prepared-audio',
      input: { location: 'opfs:media/song.m4a', fingerprint: SONG },
    });
  });

  it('reopens the controller’s host when the job is done, clears the diagnostic, and reopens nothing after dispose', async () => {
    const world = await started();
    world.issueBatches.push([{ code: 'not-prepared', fingerprint: SONG, message: 'not prepared' }]);
    world.scheduler.advance(100);
    await settle();
    expect(world.reopened).toEqual([]);
    const id = submits(world).length - 1;

    world.emitJob({ type: 'done', id, output: PREPARED });
    await settle();

    expect(world.reopened).toEqual([SONG]);
    expect(world.app.store.getState().diagnostics).toEqual([]);

    world.issueBatches.push([{ code: 'not-prepared', fingerprint: SONG, message: 'not prepared' }]);
    world.scheduler.advance(100);
    await settle();
    await world.controller.dispose();
    world.emitJob({ type: 'done', id: submits(world).length - 1, output: PREPARED });
    await settle();

    expect(world.reopened).toEqual([SONG]);
  });
});

describe('the pending retry at the moment a document changes (RQ11, DO1)', () => {
  it('is already cleared when the playhead goes back to 0, before the new plan is sent', () => {
    const world = build();
    world.controller.seek(1 * S);
    world.port.answer('context-lost');
    expect(world.scheduler.pendingTimeouts()).toBe(1);
    const pendingAtReset: number[] = [];
    world.controller.subscribe((state, previous) => {
      if (state.t === 0 && previous.t !== 0) pendingAtReset.push(world.scheduler.pendingTimeouts());
    });

    world.store.setDocument({ project: projectOf('Second', [6]), file: undefined, clean: false });
    world.frame();

    expect(pendingAtReset).toEqual([0]);
  });
});

describe('dispose: what it waits for and ends (DP1, DP2)', () => {
  it('does not settle before the context has closed', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    const closing = deferred<void>();
    world.context.close = () => closing.promise;
    let settled = false;

    const disposal = world.controller.dispose().then(() => {
      settled = true;
    });
    await settle();

    expect(settled).toBe(false);
    closing.resolve();
    await disposal;
    expect(settled).toBe(true);
  });

  it('ends a scrub in progress', async () => {
    const world = build();
    world.controller.beginScrub();
    expect(world.state().scrubbing).toBe(true);

    await world.controller.dispose();

    expect(world.state().scrubbing).toBe(false);
  });
});

describe('a listener that calls a command (ER6)', () => {
  const stopping = ['pause', 'beginScrub', 'setHidden', 'dispose'] as const;

  it.each(stopping)(
    'stops the run a play() began when a listener calls %s on starting, and play() does not throw',
    async (command) => {
      const world = build();
      world.controller.subscribe((state, previous) => {
        if (state.status !== 'starting' || previous.status === 'starting') return;
        if (command === 'pause') world.controller.pause();
        else if (command === 'beginScrub') world.controller.beginScrub();
        else if (command === 'setHidden') world.controller.setHidden(true);
        else void world.controller.dispose();
      });
      let started: ReturnType<typeof world.controller.play> | undefined;

      expect(() => {
        started = world.controller.play();
      }).not.toThrow();

      await expect(started).resolves.toEqual({ ok: false, refused: 'stopped' });
      world.frames(3);
      expect(world.state().status).toBe('paused');
      expect(world.state().scrubbing).toBe(command === 'beginScrub');
      expect(world.scheduler.pendingFrames()).toBe(0);
      expect(world.log.filter((entry) => entry.startsWith('clock.start'))).toHaveLength(1);
      expect(world.log.filter((entry) => entry === 'clock.stop')).toHaveLength(1);
      expect(world.controller.readClock().state).toBe('paused');
      await world.controller.dispose();
    },
  );

  it('leaves a seek’s run stopped when a listener pauses on playing to starting', () => {
    const world = build();
    void world.controller.play();
    world.frames(2);
    expect(world.state().status).toBe('playing');
    world.controller.subscribe((state, previous) => {
      if (state.status === 'starting' && previous.status === 'playing') world.controller.pause();
    });

    world.controller.seek(2 * S);
    world.frames(3);
    world.frame(500);

    expect(world.state()).toMatchObject({ status: 'paused', scrubbing: false, t: 2 * S });
    expect(world.scheduler.pendingFrames()).toBe(0);
    const lastStart = world.log.findLastIndex((entry) => entry.startsWith('clock.start'));
    expect(world.log.findLastIndex((entry) => entry === 'clock.stop')).toBeGreaterThan(lastStart);
    expect(world.controller.readClock().state).toBe('paused');
  });

  it('posts no render after a pause a listener makes on starting to playing', () => {
    const world = build();
    void world.controller.play();
    let postsAtPause = -1;
    world.controller.subscribe((state, previous) => {
      if (state.status !== 'playing' || previous.status === 'playing') return;
      world.controller.pause();
      postsAtPause = world.port.posts.length;
    });

    world.frame();
    world.frames(2);

    expect(postsAtPause).toBeGreaterThanOrEqual(0);
    expect(world.port.posts.slice(postsAtPause)).toEqual([]);
    expect(world.state().status).toBe('paused');
    expect(world.scheduler.pendingFrames()).toBe(0);
  });
});

describe('a listener that calls a command in a frame (ER6)', () => {
  it('posts no render after a pause a listener makes on playing to starting', () => {
    const world = build();
    void world.controller.play();
    world.frames(2);
    expect(world.state().status).toBe('playing');
    let postsAtPause = -1;
    world.controller.subscribe((state, previous) => {
      if (state.status !== 'starting' || previous.status !== 'playing') return;
      world.controller.pause();
      postsAtPause = world.port.posts.length;
      world.script.state = 'running';
    });
    world.script.state = 'holding';

    world.frame();
    world.frames(2);

    expect(postsAtPause).toBeGreaterThanOrEqual(0);
    expect(world.port.posts.slice(postsAtPause)).toEqual([]);
    expect(world.state().status).toBe('paused');
  });

  it('goes no further with the frame when a listener seeks on starting to playing', () => {
    const world = build();
    void world.controller.play();
    let postsAtSeek = -1;
    world.controller.subscribe((state, previous) => {
      if (state.status !== 'playing' || previous.status === 'playing') return;
      world.controller.seek(2 * S);
      postsAtSeek = world.port.posts.length;
    });

    world.frame();

    expect(postsAtSeek).toBeGreaterThanOrEqual(0);
    expect(world.port.posts.slice(postsAtSeek)).toEqual([]);
    expect(world.state()).toMatchObject({ status: 'starting', t: 2 * S });
    expect(world.scheduler.pendingFrames()).toBe(1);
  });

  it('gives every listener each change in order when one of them calls a command', () => {
    const world = build();
    const first = world.controller.subscribe((state, previous) => {
      if (state.status === 'starting' && previous.status !== 'starting') world.controller.pause();
    });
    const seen: PlaybackStatus[] = [];
    world.controller.subscribe((state, previous) => {
      if (state.status !== previous.status) seen.push(state.status);
    });

    void world.controller.play();

    expect(seen).toEqual(['starting', 'paused']);
    first();
  });
});

describe('a host play() that a seek superseded and that answers unsupported (TR12)', () => {
  const UNSUPPORTED: PlayAnswer = { ok: false, failure: { code: 'unsupported', message: 'no' } };

  it('is played again by the next run on that host', async () => {
    const world = build({ audio: true });
    const held = deferred<PlayAnswer>();
    world.hostPlays.push(held);
    void world.controller.play();
    await settle();
    world.frame();
    expect(world.calls.hostPlays).toBe(1);
    world.controller.seek(3 * S);
    await settle();
    expect(world.calls.hostPlays).toBe(1);

    held.resolve(UNSUPPORTED);
    await settle();
    world.frames(5);
    expect(world.calls.hostPlays).toBe(1);
    world.controller.seek(4 * S);
    await settle();
    world.frame();

    expect(world.calls.hostPlays).toBe(2);
    expect(world.state().sound).toEqual({ on: true, mode: 'audio' });
    expect(world.state().status).toBe('playing');
  });

  it('does not take the host from a later play() still pending', async () => {
    const world = build({ audio: true });
    const first = deferred<PlayAnswer>();
    const second = deferred<PlayAnswer>();
    world.hostPlays.push(first, second);
    void world.controller.play();
    await settle();
    world.controller.pause();
    void world.controller.play();
    await settle();
    expect(world.calls.hostPlays).toBe(2);

    first.resolve(UNSUPPORTED);
    await settle();
    world.controller.seek(2 * S);
    await settle();

    expect(world.calls.hostPlays).toBe(2);
  });
});

describe('a render pending when the port is detached is never posted (EP3, EP4)', () => {
  it('posts the playhead’s picture after a re-attach, not the one that was pending', () => {
    const world = build({ attach: false });
    const detach = world.controller.attachEngine(world.port);
    world.port.answer();
    world.controller.beginScrub();
    world.controller.scrubTo(1 * S);
    expect(world.port.renders().at(-1)?.t).toBe(1 * S);
    world.controller.scrubTo(2 * S);
    expect(world.port.renders().map((post) => post.t)).not.toContain(2 * S);

    detach();
    world.controller.scrubTo(3 * S);
    world.controller.attachEngine(world.port);

    const last = world.port.renders().at(-1);
    expect(last?.t).toBe(3 * S);
    if (last !== undefined) {
      world.port.emit({ type: 'frame-ready', requestId: last.requestId, t: last.t });
    }
    expect(world.port.renders().map((post) => post.t)).not.toContain(2 * S);
    expect(world.port.renders().at(-1)?.t).toBe(3 * S);
  });
});

describe('a new plan while ended (RV6)', () => {
  it.each([
    {
      name: 'a shorter plan',
      seconds: 2,
      expected: { status: 'paused', t: 9 * S, duration: 9 * S },
    },
    {
      name: 'a longer plan',
      seconds: 9,
      expected: { status: 'paused', t: 12 * S, duration: 16 * S },
    },
    {
      name: 'a plan of the same duration',
      seconds: 5,
      expected: { status: 'ended', t: 12 * S, duration: 12 * S },
    },
  ])('with $name gives $expected.status', async ({ seconds, expected }) => {
    const world = build();
    world.controller.seek(12 * S);
    void world.controller.play();
    await settle();
    world.frames(800);
    expect(world.state()).toMatchObject({ status: 'ended', t: 12 * S, duration: 12 * S });

    execute(world, lastClipTakes(3, seconds * S));
    world.frame();
    world.port.answer();

    expect(world.state()).toMatchObject(expected);
    if (expected.status === 'paused' && expected.duration === expected.t) {
      expect(world.renderTimes().at(-1)).toBe(expected.t - 1);
    }
  });
});

describe('a clock that falls to the system clock after playing (CL4)', () => {
  it('restarts neither the clock nor the host', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(2);
    expect(world.state().status).toBe('playing');
    expect(world.script.mode).toBe('audio');
    const starts = world.script.starts.length;
    const logged = world.log.length;

    world.script.mode = 'system';
    world.frames(5);

    expect(world.state().status).toBe('playing');
    expect(world.script.starts).toHaveLength(starts);
    expect(world.log.slice(logged).filter((entry) => /^(clock\.start|seek:)/.test(entry))).toEqual(
      [],
    );
  });
});

describe('minus zero is zero (TR13)', () => {
  it.each(['seek', 'scrubTo'] as const)('%s(-0) leaves t at 0 and draws 0', (command) => {
    const world = build();
    if (command === 'seek') {
      world.controller.seek(3 * S);
    } else {
      world.controller.beginScrub();
      world.controller.scrubTo(3 * S);
    }
    world.port.answer();

    expect(() => {
      if (command === 'seek') world.controller.seek(-0);
      else world.controller.scrubTo(-0);
    }).not.toThrow();

    expect(Object.is(world.state().t, 0)).toBe(true);
    expect(Object.is(world.renderTimes().at(-1), 0)).toBe(true);
  });
});

const emptying: Command = (project) => ({
  ok: true,
  project: { ...project, sequence: [] },
  notices: [],
  created: [],
});

// Every state a listener is given that has a `t` outside [0, duration].
function watchStates(world: World): () => string[] {
  const outside: string[] = [];
  world.controller.subscribe((state) => {
    if (state.t < 0 || state.t > state.duration) {
      outside.push(`${state.status} t=${state.t} duration=${state.duration}`);
    }
  });
  return outside.slice.bind(outside);
}

const retiringPlays = (): PlayAnswer[] =>
  Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => ({
    ok: false,
    failure: { code: 'unsupported', message: 'no' },
  }));

const soundWentOff = (state: PlaybackState, previous: PlaybackState): boolean =>
  previous.sound.on && !state.sound.on;

describe('a listener that pauses on a retired host (ER7, TR4)', () => {
  it('leaves the run paused with no frame pending and no render after the pause', async () => {
    const world = build({ audio: true });
    world.hostPlays.push(...retiringPlays());
    const outside = watchStates(world);
    let postsAtPause = -1;
    let logAtPause = -1;
    world.controller.subscribe((state, previous) => {
      if (postsAtPause >= 0 || state.sound.on || state.sound.silence !== 'unsupported') return;
      if (previous.sound.on || previous.sound.silence !== 'unsupported') {
        world.controller.pause();
        postsAtPause = world.port.posts.length;
        logAtPause = world.log.length;
      }
    });

    void world.controller.play();
    await settle();
    world.frames(5);
    await settle();

    expect(postsAtPause).toBeGreaterThanOrEqual(0);
    expect(world.state().status).toBe('paused');
    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(world.port.posts.slice(postsAtPause).filter((post) => post.type === 'render')).toEqual(
      [],
    );
    expect(world.log.slice(logAtPause).filter((entry) => entry.startsWith('clock.start'))).toEqual(
      [],
    );
    expect(world.controller.readClock().state).toBe('paused');
    expect(outside()).toEqual([]);
  });
});

describe('a listener that disposes on the audio going silent (ER7, DP1 to DP3)', () => {
  const sources = [
    {
      name: 'the retire after the last retry of the host’s play()',
      setup: async (world: World) => {
        world.hostPlays.push(...retiringPlays());
        void world.controller.play();
        await settle();
        world.frames(3);
        await settle();
      },
    },
    {
      name: 'a polled failure with a recovery to follow',
      setup: async (world: World) => {
        void world.controller.play();
        await settle();
        world.frames(3);
        world.failures.push({ code: 'processor-failed', message: 'x' });
        world.scheduler.advance(100);
        await settle();
        await settle();
      },
    },
  ];

  it.each(sources)('starts nothing after the dispose on $name', async ({ setup }) => {
    const world = build({ audio: true });
    const outside = watchStates(world);
    let at = -1;
    let disposing: Promise<void> | undefined;
    const statusesAfter: PlaybackStatus[] = [];
    world.controller.subscribe((state, previous) => {
      if (at >= 0) statusesAfter.push(state.status);
      const wentSilent =
        !state.sound.on && (previous.sound.on || previous.sound.silence !== state.sound.silence);
      if (at < 0 && wentSilent) {
        at = world.log.length;
        disposing = world.controller.dispose();
      }
    });

    await setup(world);
    await disposing;
    await settle();
    const notified = statusesAfter.length;
    world.frames(3);
    world.scheduler.advance(500);
    await settle();

    expect(at).toBeGreaterThanOrEqual(0);
    expect(
      world.log.slice(at).filter((entry) => /^(clock\.start|startFeeder|createHost)/.test(entry)),
    ).toEqual([]);
    expect(world.state().status).toBe('paused');
    expect(world.controller.readClock().state).not.toBe('running');
    expect(statusesAfter.indexOf('starting', statusesAfter.indexOf('paused'))).toBe(-1);
    expect(statusesAfter).toHaveLength(notified);
    expect(world.hostCloses).toEqual(world.hosts.map(() => 1));
    expect(world.calls.terminate).toBe(world.calls.feeders);
    expect(outside()).toEqual([]);
  });
});

describe('a listener that pauses on a failed host’s polled failure (ER7, TR4)', () => {
  it('leaves the pause alone: no starting or playing after it, no render after it', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(3);
    expect(world.state().status).toBe('playing');
    let postsAtPause = -1;
    const statusesAfter: PlaybackStatus[] = [];
    world.controller.subscribe((state, previous) => {
      if (postsAtPause >= 0) statusesAfter.push(state.status);
      if (postsAtPause < 0 && soundWentOff(state, previous)) {
        world.controller.pause();
        postsAtPause = world.port.posts.length;
      }
    });

    world.failures.push({ code: 'processor-failed', message: 'x' });
    world.scheduler.advance(100);
    await settle();
    await settle();
    world.frames(5);
    await settle();

    expect(postsAtPause).toBeGreaterThanOrEqual(0);
    const afterPause = statusesAfter.slice(statusesAfter.indexOf('paused'));
    expect(afterPause[0]).toBe('paused');
    expect(afterPause).not.toContain('starting');
    expect(afterPause).not.toContain('playing');
    expect(world.state().status).toBe('paused');
    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(world.port.posts.slice(postsAtPause).filter((post) => post.type === 'render')).toEqual(
      [],
    );
    expect(world.controller.readClock().state).toBe('paused');
  });
});

describe('a listener that seeks on a failed host’s silence (ER7, DP1, HR1)', () => {
  it('leaves no host and no feeder open after dispose', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(3);
    let fired = false;
    world.controller.subscribe((state, previous) => {
      if (!fired && soundWentOff(state, previous)) {
        fired = true;
        world.controller.seek(1 * S);
      }
    });

    world.failures.push({ code: 'processor-failed', message: 'x' });
    world.scheduler.advance(100);
    await settle();
    await settle();
    world.frames(3);
    await settle();
    await world.controller.dispose();
    await settle();

    expect(fired).toBe(true);
    expect(world.hosts.length).toBeGreaterThanOrEqual(2);
    expect(world.hostCloses).toEqual(world.hosts.map(() => 1));
    expect(world.calls.terminate).toBe(world.calls.feeders);
  });
});

describe('a listener that ends a scrub on a plan that went empty (ER7, RV7, TR10)', () => {
  it('starts no run and gives no state a t past its duration', () => {
    const world = build();
    void world.controller.play();
    world.frames(3);
    world.controller.beginScrub();
    const starts = world.log.filter((entry) => entry.startsWith('clock.start')).length;
    const outside = watchStates(world);
    let fired = false;
    world.controller.subscribe((state) => {
      if (fired || state.duration !== 0) return;
      fired = true;
      world.controller.endScrub();
    });

    execute(world, emptying);
    world.frame(16);
    world.frames(2);

    expect(fired).toBe(true);
    expect(world.state()).toMatchObject({
      status: 'paused',
      scrubbing: false,
      t: 0,
      duration: 0,
    });
    expect(world.log.filter((entry) => entry.startsWith('clock.start'))).toHaveLength(starts);
    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(outside()).toEqual([]);
  });
});

describe('a plan that went empty while paused (RV7)', () => {
  it('gives no state a t past its duration, and t 0 with a duration 0', () => {
    const world = build();
    world.controller.seek(2 * S);
    world.port.answer();
    const outside = watchStates(world);
    const seen: Array<{ t: Micros; duration: Micros }> = [];
    world.controller.subscribe((state) => seen.push({ t: state.t, duration: state.duration }));

    execute(world, emptying);
    world.frame(16);

    expect(seen.at(-1)).toEqual({ t: 0, duration: 0 });
    expect(world.state()).toMatchObject({ status: 'paused', t: 0, duration: 0 });
    expect(outside()).toEqual([]);
  });

  it.each([
    { name: 'a shorter plan', seconds: 2, expected: { t: 9 * S, duration: 9 * S } },
    { name: 'a longer plan', seconds: 9, expected: { t: 12 * S, duration: 16 * S } },
  ])('is clamped before it is notified with $name from ended', async ({ seconds, expected }) => {
    const world = build();
    world.controller.seek(12 * S);
    void world.controller.play();
    await settle();
    world.frames(800);
    expect(world.state().status).toBe('ended');
    const outside = watchStates(world);

    execute(world, lastClipTakes(3, seconds * S));
    world.frame();

    expect(world.state()).toMatchObject({ status: 'paused', ...expected });
    expect(outside()).toEqual([]);
  });
});

describe('a listener that calls a command on the plan feed’s change (ER7, RQ11, DO1)', () => {
  it('draws the listener’s seek against the new plan: the plan is posted before any render', () => {
    const world = build();
    world.controller.seek(5 * S);
    world.port.answer();
    world.controller.subscribe((state, previous) => {
      if (state.t === 0 && previous.t === 5 * S) world.controller.seek(1 * S);
    });
    const start = world.port.posts.length;

    world.store.setDocument({ project: projectOf('Second', [6]), file: undefined, clean: false });
    world.frame();

    const posted = world.port.posts.slice(start);
    expect(posted[0]?.type).toBe('plan');
    world.port.answer();
    expect(world.renderTimes().at(-1)).toBe(1 * S);
    expect(world.state()).toMatchObject({ status: 'paused', t: 1 * S, duration: 6 * S });
  });
});

describe('a listener that calls dispose on the change a dispose makes (ER6, DP1)', () => {
  it('is answered the same promise and closes nothing twice', async () => {
    const world = build({ audio: true });
    void world.controller.play();
    await settle();
    world.frames(3);
    expect(world.state().status).toBe('playing');
    let inner: Promise<void> | undefined;
    world.controller.subscribe((state, previous) => {
      if (state.status === 'paused' && previous.status !== 'paused') {
        inner = world.controller.dispose();
      }
    });

    const outer = world.controller.dispose();
    await outer;
    await settle();

    expect(inner).toBe(outer);
    expect(world.hostCloses).toEqual(world.hosts.map(() => 1));
    expect(world.calls.close).toBe(1);
    expect(world.calls.terminate).toBe(world.calls.feeders);
  });
});

describe('a listener that scrubs on the change a scrubTo makes (ER6, RQ1)', () => {
  it('has the picture of its own time drawn last, the scrubTo’s own picture first', () => {
    const world = build();
    world.controller.beginScrub();
    world.port.answer();
    let stepped = false;
    world.controller.subscribe((state) => {
      if (stepped || state.t !== 2 * S) return;
      stepped = true;
      world.controller.scrubTo(3 * S);
    });

    world.controller.scrubTo(2 * S);
    world.port.answer();
    world.port.answer();

    expect(stepped).toBe(true);
    expect(world.state().t).toBe(3 * S);
    expect(world.renderTimes().slice(-2)).toEqual([2 * S, 3 * S]);
    expect(world.port.inFlight()).toBe(0);
  });
});

describe('a listener that pauses on the change an endScrub makes (ER6, SB4)', () => {
  it('stops the run the endScrub restarted: the restart is not undone and no frame is left', () => {
    const world = build();
    void world.controller.play();
    world.frames(3);
    world.controller.beginScrub();
    world.controller.scrubTo(2 * S);
    let paused = false;
    world.controller.subscribe((state, previous) => {
      if (paused || state.status !== 'starting' || previous.status === 'starting') return;
      paused = true;
      world.controller.pause();
    });

    const answer = world.controller.endScrub();
    world.frames(3);

    expect(answer).toEqual({ ok: true });
    expect(world.state()).toMatchObject({ status: 'paused', scrubbing: false });
    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(world.controller.readClock().state).toBe('paused');
    const lastStart = world.log.findLastIndex((entry) => entry.startsWith('clock.start'));
    expect(world.log.findLastIndex((entry) => entry === 'clock.stop')).toBeGreaterThan(lastStart);
  });
});

describe('a listener that seeks on the plan a beginScrub flushes (ER6)', () => {
  it('gets the refusal of the scrub the beginScrub made, and its seek moves nothing', () => {
    const world = build();
    world.controller.seek(2 * S);
    world.port.answer();
    let answer: ReturnType<typeof world.controller.seek> | undefined;
    world.controller.subscribe((state, previous) => {
      if (answer !== undefined || state.plan === previous.plan) return;
      answer = world.controller.seek(1 * S);
    });

    world.store.setDocument({ project: projectOf('Second', [6]), file: undefined, clean: false });
    const begun = world.controller.beginScrub();

    expect(begun).toEqual({ ok: true });
    expect(answer).toEqual({ ok: false, refused: 'scrubbing' });
    expect(world.state()).toMatchObject({ scrubbing: true, status: 'paused', t: 0 });
  });
});
