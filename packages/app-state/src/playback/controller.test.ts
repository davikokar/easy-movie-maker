import { MIX_SAMPLE_RATE, mixFrameAt } from '@moviemaker/audio';
import type {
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
  answer(reason?: 'context-lost' | 'error'): void;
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
  };
  const calls = { createContext: 0, resume: 0, close: 0, feeders: 0, terminate: 0, hostPlays: 0 };
  const creations: Array<Deferred<MixPreviewResult<MixPreviewHost>>> = [];
  const hosts: MixPreviewHost[] = [];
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
    const host: MixPreviewHost = {
      transport: 'port',
      setPlan(plan) {
        log.push('setPlan');
        setPlans.push(plan);
      },
      play() {
        calls.hostPlays += 1;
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
      reopen: () => undefined,
      stats: () => Promise.resolve(statsOf()),
      close: () => {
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
        const read = (at: number = time.ms): PreviewClockReading =>
          script.state === 'holding'
            ? { t: script.from, state: 'holding', mode: script.mode }
            : {
                t: script.from + Math.max(0, Math.round((at - script.startedAt) * 1000)),
                state: 'running',
                mode: script.mode,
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
  const session: PlaybackSession<Profile> = {
    store: {
      ...store,
      reportDiagnostic: (diagnostic) => {
        diagnostics.push(diagnostic);
        store.reportDiagnostic(diagnostic);
      },
    },
    reportFeedIssues: () => undefined,
    addReopenTarget: () => () => undefined,
  };
  return { store, session, diagnostics };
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
  return { ...world, store: local.store, diagnostics: local.diagnostics };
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

// A session over the fake platform, with the job worker a plain recorder.
async function realWorld(options: Options = {}) {
  const platform = createFakePlatform({ now: () => 1_000 });
  const worker: JobWorker = {
    postMessage: () => undefined,
    addEventListener: () => undefined,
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
  await session.documents.newDocument(projectOf('First', options.seconds ?? [4, 3, 5]), {
    discard: true,
  });
  world.settleFirstPlan();
  return { ...world, platform, documents: session.documents, closeSession: () => session.close() };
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
