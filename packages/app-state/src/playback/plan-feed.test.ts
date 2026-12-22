import type { PreviewClockReading } from '@moviemaker/audio';
import { asAssetId, asClipId, setClipDuration } from '@moviemaker/core';
import type {
  Asset,
  CommandResult,
  EditPlan,
  Micros,
  PhotoAsset,
  Project,
  ResolvedMedia,
} from '@moviemaker/core';
import type { HostMessage } from '@moviemaker/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAppStateStore } from '../store/store';
import type { InternalAppStateStore } from '../store/store';
import { createPlanFeed } from './plan-feed';
import type { PlanFeed, PlanFeedPlayhead, PlanFeedStatus, PlanFeedTarget } from './plan-feed';
import { createRenderDriver, createRenderSender } from './render-driver';
import type { RenderClock, RenderSink } from './render-driver';

const S = 1_000_000;

interface Profile {
  readonly tag: string;
}

type Store = InternalAppStateStore<Profile>;
type Command = (project: Project) => CommandResult;
type Resolve = (asset: Asset) => ResolvedMedia | undefined;
type RenderPost = Extract<HostMessage, { type: 'render' }>;
type PlanPost = Extract<HostMessage, { type: 'plan' }>;

function photoAsset(id: string, letter: string): PhotoAsset {
  return {
    id: asAssetId(id),
    fingerprint: `fp1-1000-${letter.repeat(64)}`,
    fileName: `${id}.jpg`,
    locations: { windows: `C:\\media\\${id}.jpg` },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

function photoClip(id: string, assetId: string, duration: Micros) {
  return {
    kind: 'photo' as const,
    id: asClipId(id),
    assetId: asAssetId(assetId),
    duration,
    rotation: 0 as const,
    effects: [],
  };
}

// 4 s, 3 s, and 5 s of photos: a 12 s movie.
function startProject(): Project {
  return {
    schemaVersion: 1,
    id: 'project-plan-feed-tests',
    name: 'Plan feed tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: {
      [asAssetId('photo-1')]: photoAsset('photo-1', 'a'),
      [asAssetId('photo-2')]: photoAsset('photo-2', 'b'),
    },
    sequence: [
      photoClip('clip-1', 'photo-1', 4 * S),
      photoClip('clip-2', 'photo-2', 3 * S),
      photoClip('clip-3', 'photo-1', 5 * S),
    ],
    captions: [],
    music: [],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

const resolvable: Resolve = (asset) => ({ variant: 'original', source: asset.fileName });

const lastClipTakes =
  (duration: Micros): Command =>
  (project) =>
    setClipDuration(project, { clipId: asClipId('clip-3'), duration });

const renaming =
  (name: string): Command =>
  (project) => ({ ok: true, project: { ...project, name }, notices: [], created: [] });

function fakeScheduler() {
  let time = 0;
  let next = 1;
  const frames = new Map<number, (frameTime: number) => void>();
  return {
    now: () => time,
    requestFrame(callback: (frameTime: number) => void): unknown {
      const handle = next++;
      frames.set(handle, callback);
      return handle;
    },
    cancelFrame(handle: unknown): void {
      frames.delete(handle as number);
    },
    // Advances `now` and runs the frames queued before it, each only if it is still queued.
    frame(ms: number): void {
      time += ms;
      for (const handle of [...frames.keys()]) {
        const callback = frames.get(handle);
        if (callback === undefined) continue;
        frames.delete(handle);
        callback(time);
      }
    },
    pendingFrames: () => frames.size,
  };
}

// Reads `t` in microseconds as the milliseconds since instant 0, running.
const runningClock: RenderClock = {
  read: (at = 0): PreviewClockReading => ({
    t: Math.round(at * 1000),
    state: 'running',
    mode: 'audio',
  }),
};

interface Options {
  readonly resolveAsset?: Resolve;
  readonly open?: boolean;
  readonly store?: Store;
  readonly subscribe?: Store['subscribe'];
}

// A small controller of the test's own: the feed's target over a fake engine port, a fake host, and the real render path.
function build(options: Options = {}) {
  const store = options.store ?? createAppStateStore<Profile>();
  if (options.open !== false) {
    store.setDocument({ project: startProject(), file: undefined, clean: true });
  }
  const scheduler = fakeScheduler();
  const log: string[] = [];
  const plans: PlanPost[] = [];
  const renders: RenderPost[] = [];
  const hostPlans: EditPlan[] = [];
  const answered = new Set<number>();
  const state: { plan: EditPlan | undefined } = { plan: undefined };
  const playhead: { status: PlanFeedStatus; t: Micros } = { status: 'paused', t: 0 };
  let documentChanges = 0;
  let cleared = 0;
  let requestIds = 0;

  const driver = createRenderDriver({ now: scheduler.now });
  const sink: RenderSink = {
    postMessage(message) {
      renders.push(message);
      log.push(`render:${message.t}`);
    },
    nextRequestId: () => ++requestIds,
  };
  const sender = createRenderSender(driver, sink);

  const target: PlanFeedTarget = {
    playhead: (): PlanFeedPlayhead => ({ status: playhead.status, t: playhead.t }),
    documentChanged() {
      documentChanges += 1;
      log.push('document');
      playhead.status = 'paused';
      playhead.t = 0;
    },
    sendPlan(plan) {
      plans.push({ type: 'plan', plan });
      log.push(`plan:${plan.duration}`);
      driver.planPosted();
      hostPlans.push(plan);
      log.push(`setPlan:${plan.duration}`);
      state.plan = plan;
    },
    clearPlan() {
      cleared += 1;
      state.plan = undefined;
    },
    settle(t, status) {
      playhead.t = t;
      playhead.status = status;
    },
    draw: (t) => sender.request(t),
  };

  const feed: PlanFeed = createPlanFeed({
    store: options.subscribe === undefined ? store : { ...store, subscribe: options.subscribe },
    scheduler,
    resolveAsset: options.resolveAsset ?? resolvable,
    target,
  });

  // Answers the render in flight, if there is one, as the engine would.
  const answer = (reason?: 'context-lost'): void => {
    const render = renders.findLast((post) => !answered.has(post.requestId));
    if (render === undefined) return;
    answered.add(render.requestId);
    sender.answer(
      reason === undefined
        ? { type: 'frame-ready', requestId: render.requestId, t: render.t }
        : { type: 'frame-skipped', requestId: render.requestId, t: render.t, reason },
    );
  };

  // The first frame sends the opened document's plan; its picture is drawn and answered.
  const settleFirstPlan = (): void => {
    scheduler.frame(16);
    answer();
  };

  const startRun = (from: Micros): void => {
    feed.flush();
    log.push('seek');
    playhead.status = 'playing';
    playhead.t = from;
    driver.restart(runningClock);
    const loop = (frameTime: number): void => {
      feed.flush();
      if (playhead.status !== 'playing') return;
      sender.frame(frameTime);
      scheduler.requestFrame(loop);
    };
    scheduler.requestFrame(loop);
  };

  return {
    store,
    scheduler,
    feed,
    log,
    plans,
    renders,
    hostPlans,
    state,
    playhead,
    answer,
    draw: (t: Micros): void => sender.request(t),
    settleFirstPlan,
    startRun,
    documentChanges: () => documentChanges,
    cleared: () => cleared,
    rendersAt: (): Micros[] => renders.map((post) => post.t),
  };
}

type World = ReturnType<typeof build>;

function execute(world: World, command: Command): void {
  const answer = world.store.execute('set-clip-duration', command);
  if (!answer.ok) throw new Error(`the store refused the command: ${answer.refused}`);
}

function lastPlan(world: World): EditPlan {
  const post = world.plans.at(-1);
  if (post === undefined) throw new Error('no plan was posted');
  return post.plan;
}

describe('the plan feed: one subscription (RV1)', () => {
  it('subscribes once at creation, whatever the changes and frames, and unsubscribes once at dispose, after which a change asks for no frame', () => {
    const store = createAppStateStore<Profile>();
    let subscribed = 0;
    let unsubscribed = 0;
    const world = build({
      store,
      subscribe: (listener) => {
        subscribed += 1;
        const off = store.subscribe(listener);
        return () => {
          unsubscribed += 1;
          off();
        };
      },
    });
    expect([subscribed, unsubscribed]).toEqual([1, 0]);

    world.settleFirstPlan();
    execute(world, lastClipTakes(6 * S));
    world.scheduler.frame(16);
    expect([subscribed, unsubscribed]).toEqual([1, 0]);

    world.feed.dispose();
    world.feed.dispose();
    expect([subscribed, unsubscribed]).toEqual([1, 1]);
    execute(world, lastClipTakes(7 * S));
    expect(world.scheduler.pendingFrames()).toBe(0);
    world.scheduler.frame(16);
    expect(world.plans).toHaveLength(2);
  });
});

describe('the plan feed: a store change is marked and compiled at a frame (RV2)', () => {
  it.each([1, 2, 50])(
    'compiles nothing and posts nothing before the frame, then one plan for the latest revision, after %s change(s)',
    (changes) => {
      const calls: string[] = [];
      const world = build({
        resolveAsset: (asset) => {
          calls.push(asset.id);
          return { variant: 'original', source: asset.fileName };
        },
      });
      world.settleFirstPlan();
      const compiled = calls.length;
      const sent = world.plans.length;

      for (let n = 1; n <= changes; n += 1) execute(world, lastClipTakes(5 * S + n * 1000));

      expect(calls.length).toBe(compiled);
      expect(world.plans).toHaveLength(sent);
      expect(world.scheduler.pendingFrames()).toBe(1);

      world.scheduler.frame(16);

      expect(world.plans).toHaveLength(sent + 1);
      expect(lastPlan(world).duration).toBe(12 * S + changes * 1000);
      expect(calls.length).toBeGreaterThan(compiled);
      expect(world.scheduler.pendingFrames()).toBe(0);
    },
  );
});

describe('the plan feed: one plan object, once (RV3)', () => {
  it('sends the plan the compiler made, uncopied: the engine message, the host, the state, and the feed hold one object', () => {
    const world = build({
      resolveAsset: (asset) => ({ variant: 'original', source: asset.fileName }),
    });

    world.settleFirstPlan();
    const message = world.plans[0]!.plan;

    expect(world.plans).toHaveLength(1);
    expect(world.hostPlans[0]).toBe(message);
    expect(world.state.plan).toBe(message);
    expect(world.feed.plan()).toBe(message);
    expect(world.hostPlans[0]!.audio).toBe(message.audio);
    expect(world.state.plan!.audio).toBe(message.audio);
    expect(message.duration).toBe(12 * S);
    expect(message.mode).toBe('preview');
  });

  it('sends nothing for a change that leaves the revision, a selection or a save', () => {
    const world = build();
    world.settleFirstPlan();

    world.store.select([asClipId('clip-1')]);
    world.store.markSaved(
      { location: 'projects/a.mmproj', name: 'a.mmproj', modified: 1 },
      world.store.getState().document!.revision,
    );

    expect(world.scheduler.pendingFrames()).toBe(0);
    world.scheduler.frame(16);
    expect(world.plans).toHaveLength(1);
    expect(world.hostPlans).toHaveLength(1);
  });

  it('compiles a revision once, however many changes and flushes follow it', () => {
    const calls: string[] = [];
    const world = build({
      resolveAsset: (asset) => {
        calls.push(asset.id);
        return { variant: 'original', source: asset.fileName };
      },
    });
    world.settleFirstPlan();
    const compiled = [...calls];
    expect(compiled.sort()).toEqual(['photo-1', 'photo-2']);

    world.store.select([asClipId('clip-2')]);
    world.feed.flush();
    world.store.select([]);
    world.scheduler.frame(16);
    world.feed.flush();

    expect(calls.sort()).toEqual(compiled);
    expect(world.plans).toHaveLength(1);
  });
});

describe('the plan feed: transient revisions play (RV4)', () => {
  it('sends the revision of each update a frame sees, and the committed revision at the gesture end', () => {
    const world = build();
    world.settleFirstPlan();
    const first = world.state.plan;

    world.store.beginGesture();
    world.store.updateGesture((base) => lastClipTakes(6 * S)(base));
    world.scheduler.frame(16);
    expect(lastPlan(world).duration).toBe(13 * S);
    world.store.updateGesture((base) => lastClipTakes(7 * S)(base));
    world.store.updateGesture((base) => lastClipTakes(8 * S)(base));
    world.scheduler.frame(16);
    expect(lastPlan(world).duration).toBe(15 * S);
    world.store.updateGesture((base) => lastClipTakes(9 * S)(base));
    world.store.commitGesture('set-clip-duration');
    world.scheduler.frame(16);

    expect(world.plans.map((post) => post.plan.duration)).toEqual([12 * S, 13 * S, 15 * S, 16 * S]);
    expect(world.feed.plan()).toBe(lastPlan(world));
    expect(world.state.plan).not.toBe(first);
    expect(world.hostPlans.at(-1)).toBe(lastPlan(world));
  });

  it('sends one plan, the base, when the gesture is cancelled: the base compiles to its own plan again', () => {
    const world = build();
    world.settleFirstPlan();
    const base = world.state.plan;
    world.store.beginGesture();
    world.store.updateGesture((project) => lastClipTakes(6 * S)(project));
    world.scheduler.frame(16);

    world.store.cancelGesture();
    world.scheduler.frame(16);

    expect(world.plans.map((post) => post.plan.duration)).toEqual([12 * S, 13 * S, 12 * S]);
    expect(lastPlan(world)).toBe(base);
  });
});

describe('the plan feed: a plan before its use (RV5)', () => {
  it('posts a plan to the engine, then the host, before the render of it, paused and in a run', () => {
    const world = build();
    world.settleFirstPlan();
    world.startRun(0);
    world.scheduler.frame(16);
    world.answer();
    world.log.push('edit');

    execute(world, lastClipTakes(9 * S));
    world.scheduler.frame(16);

    const after = world.log.slice(world.log.indexOf('edit') + 1);
    expect(after.slice(0, 2)).toEqual([`plan:${16 * S}`, `setPlan:${16 * S}`]);
    expect(after[2]).toMatch(/^render:/);
    expect(world.renders.length).toBeGreaterThanOrEqual(3);
  });

  it('has sent a marked plan to the engine and the host before a run seeks the host, when the run flushes first', () => {
    const world = build();

    world.startRun(0);

    const seek = world.log.indexOf('seek');
    expect(world.log.indexOf(`plan:${12 * S}`)).toBeGreaterThanOrEqual(0);
    expect(world.log.indexOf(`plan:${12 * S}`)).toBeLessThan(
      world.log.indexOf(`setPlan:${12 * S}`),
    );
    expect(world.log.indexOf(`setPlan:${12 * S}`)).toBeLessThan(seek);
    expect(world.log.findIndex((entry) => entry.startsWith('render:'))).toBeGreaterThan(
      world.log.indexOf(`plan:${12 * S}`),
    );
  });
});

describe('the plan feed: paused, a new plan is drawn (RV6)', () => {
  it('clamps a paused playhead past a shorter plan to its duration and posts one render there', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.t = 10 * S;
    const before = world.renders.length;

    execute(world, lastClipTakes(1 * S));
    world.scheduler.frame(16);

    expect(world.playhead).toEqual({ status: 'paused', t: 8 * S });
    expect(world.renders.length).toBe(before + 1);
    expect(world.renders.at(-1)!.t).toBe(8 * S);
    expect(world.log.slice(-3)).toEqual([`plan:${8 * S}`, `setPlan:${8 * S}`, `render:${8 * S}`]);
  });

  it('makes an ended playhead paused under a longer plan, leaving t, and draws one render there', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.status = 'ended';
    world.playhead.t = 12 * S;
    const before = world.renders.length;

    execute(world, lastClipTakes(7 * S));
    world.scheduler.frame(16);

    expect(world.playhead).toEqual({ status: 'paused', t: 12 * S });
    expect(world.renders.length).toBe(before + 1);
    expect(world.renders.at(-1)!.t).toBe(12 * S);
  });

  it('keeps an ended playhead ended under a plan of the same duration, and draws one render at the end', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.status = 'ended';
    world.playhead.t = 12 * S;
    const before = world.renders.length;

    execute(world, renaming('Renamed'));
    world.scheduler.frame(16);

    expect(world.playhead).toEqual({ status: 'ended', t: 12 * S });
    expect(world.renders.length).toBe(before + 1);
    expect(world.renders.at(-1)!.t).toBe(12 * S);
  });

  it('draws a new plan at the playhead when a render of that time was just answered from the old plan (RQ2)', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.t = 2 * S;
    world.draw(2 * S);
    world.answer();
    const before = world.rendersAt();
    expect(before.at(-1)).toBe(2 * S);

    execute(world, lastClipTakes(6 * S));
    world.scheduler.frame(16);

    expect(world.rendersAt()).toEqual([...before, 2 * S]);
    expect(world.playhead).toEqual({ status: 'paused', t: 2 * S });
  });

  it('draws a new plan at the playhead when the render of that time is still in flight from the old plan: the request waits, and is not dropped when the old answer comes', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.t = 2 * S;
    world.draw(2 * S);
    const before = world.renders.length;

    execute(world, lastClipTakes(6 * S));
    world.scheduler.frame(16);
    expect(world.renders).toHaveLength(before);
    world.answer();

    expect(world.rendersAt().slice(-2)).toEqual([2 * S, 2 * S]);
    expect(world.renders).toHaveLength(before + 1);
  });

  it.each<PlanFeedStatus>(['starting', 'playing'])(
    'sends a new plan and leaves a %s playhead alone: no render of its own, no move (ED1)',
    (status) => {
      const world = build();
      world.settleFirstPlan();
      world.playhead.status = status;
      world.playhead.t = 10 * S;
      const before = world.renders.length;

      execute(world, lastClipTakes(1 * S));
      world.feed.flush();

      expect(lastPlan(world).duration).toBe(8 * S);
      expect(world.renders).toHaveLength(before);
      expect(world.playhead).toEqual({ status, t: 10 * S });
    },
  );

  it('draws at the playhead and posts one render for the first plan of an opened document', () => {
    const world = build();

    world.scheduler.frame(16);

    expect(world.log).toEqual(['document', `plan:${12 * S}`, `setPlan:${12 * S}`, 'render:0']);
  });
});

describe('the plan feed: a throwing compile (ER2)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps the last plan sent and the run, rethrows the error asynchronously, and tries again at the next revision', () => {
    vi.useFakeTimers();
    const failure = new Error('resolveAsset failed');
    let failing = false;
    const world = build({
      resolveAsset: (asset) => {
        if (failing) throw failure;
        return { variant: 'original', source: asset.fileName };
      },
    });
    world.settleFirstPlan();
    world.startRun(2 * S);
    const sent = world.plans[0]!.plan;
    const logged = [...world.log];

    failing = true;
    execute(world, lastClipTakes(9 * S));
    expect(() => world.scheduler.frame(16)).not.toThrow();

    expect(world.feed.plan()).toBe(sent);
    expect(world.state.plan).toBe(sent);
    expect(world.plans).toHaveLength(1);
    expect(world.hostPlans).toHaveLength(1);
    expect(world.playhead.status).toBe('playing');
    expect(world.log.filter((entry) => !entry.startsWith('render:'))).toEqual(
      logged.filter((entry) => !entry.startsWith('render:')),
    );
    expect(() => vi.runAllTimers()).toThrow(failure);

    failing = false;
    execute(world, lastClipTakes(10 * S));
    world.scheduler.frame(16);

    expect(world.plans).toHaveLength(2);
    expect(lastPlan(world).duration).toBe(17 * S);
  });
});

describe('the plan feed: the plan has diagnostics (DG4)', () => {
  it('reports none to the store: a plan with a missing asset adds no diagnostic and no change', () => {
    const store = createAppStateStore<Profile>();
    const changes: unknown[] = [];
    store.subscribe((state) => changes.push(state));
    const world = build({ store, resolveAsset: () => undefined });

    world.scheduler.frame(16);

    expect(world.plans[0]!.plan.diagnostics.map((diagnostic) => diagnostic.code)).toContain(
      'missing-asset',
    );
    expect(store.getState().diagnostics).toEqual([]);
    expect(changes).toHaveLength(1);
  });
});

describe('the plan feed: flush and document changes (RV5, DO1, DO2)', () => {
  it('sends a marked revision at once and cancels its frame, so the frame sends nothing more', () => {
    const world = build();
    world.settleFirstPlan();
    execute(world, lastClipTakes(6 * S));
    expect(world.scheduler.pendingFrames()).toBe(1);

    world.feed.flush();

    expect(world.scheduler.pendingFrames()).toBe(0);
    expect(world.plans).toHaveLength(2);
    world.scheduler.frame(16);
    expect(world.plans).toHaveLength(2);
  });

  it('tells the target a new document before its plan, draws it at 0 even when the same project is opened again, and sends no plan twice', () => {
    const world = build();
    world.settleFirstPlan();
    world.playhead.status = 'paused';
    world.playhead.t = 5 * S;
    const project = world.store.getState().document!.revision;
    world.log.length = 0;

    world.store.setDocument({ project, file: undefined, clean: true });
    world.scheduler.frame(16);

    expect(world.documentChanges()).toBe(2);
    expect(world.log).toEqual(['document', 'render:0']);
    expect(world.plans).toHaveLength(1);

    world.store.setDocument({
      project: { ...project, name: 'Other' },
      file: undefined,
      clean: true,
    });
    world.scheduler.frame(16);

    expect(world.log.slice(2, 5)).toEqual(['document', `plan:${12 * S}`, `setPlan:${12 * S}`]);
    expect(world.documentChanges()).toBe(3);
  });

  it('answers a closed document with no plan and no post, and sends the plan again when a document opens', () => {
    const world = build();
    world.settleFirstPlan();
    const posted = world.log.length;

    world.store.setDocument(undefined);
    world.scheduler.frame(16);

    expect(world.documentChanges()).toBe(2);
    expect(world.cleared()).toBe(1);
    expect(world.feed.plan()).toBeUndefined();
    expect(world.state.plan).toBeUndefined();
    expect(world.log.slice(posted)).toEqual(['document']);

    world.store.setDocument({ project: startProject(), file: undefined, clean: true });
    world.scheduler.frame(16);

    expect(world.plans).toHaveLength(2);
    expect(world.feed.plan()).toBe(world.state.plan);
  });
});
