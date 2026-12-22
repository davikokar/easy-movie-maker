import { describe, expect, it } from 'vitest';
import type { PlaybackScheduler } from '@moviemaker/app-state';
import { MIX_SAMPLE_RATE } from '@moviemaker/audio';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import { createFakePlatform } from '@moviemaker/platform/testing';

import { startPlaygroundSession } from './app-session';
import type { PlaygroundSessionPorts } from './app-session';
import { createCapabilityProfileSource } from './capability-profile';
import { fixtures } from './fixtures';
import {
  createPlaybackAudioPorts,
  createPlaygroundPlayback,
  enginePortOver,
  followVisibility,
  resolveAssetUnder,
} from './playback-controller';

type Page = Parameters<typeof followVisibility>[0];
type Listener = (event: { data: WorkerMessage }) => void;

function fakePage(): Page & { hidden: boolean; fire(): void; listeners(): number } {
  const listeners = new Set<() => void>();
  return {
    hidden: false,
    addEventListener: ((_type: string, listener: () => void) => listeners.add(listener)) as never,
    removeEventListener: ((_type: string, listener: () => void) =>
      listeners.delete(listener)) as never,
    fire() {
      for (const listener of [...listeners]) listener();
    },
    listeners: () => listeners.size,
  };
}

function fakeWorker() {
  const posts: HostMessage[] = [];
  const listeners = new Set<Listener>();
  return {
    posts,
    listeners: () => listeners.size,
    emit: (data: WorkerMessage) => {
      for (const listener of [...listeners]) listener({ data });
    },
    postMessage: (message: HostMessage) => void posts.push(message),
    addEventListener: (_type: 'message', listener: Listener) => void listeners.add(listener),
    removeEventListener: (_type: 'message', listener: Listener) => void listeners.delete(listener),
  };
}

// Frames run when the test says so; the controller reads no clock of its own.
function fakeScheduler(): PlaybackScheduler & { frame(): void } {
  let frames: Array<(frameTime: number) => void> = [];
  let now = 0;
  return {
    now: () => now,
    requestFrame: (callback) => frames.push(callback),
    cancelFrame: () => undefined,
    setTimeout: () => 0,
    clearTimeout: () => undefined,
    frame() {
      now += 16;
      const due = frames;
      frames = [];
      for (const callback of due) callback(now);
    },
  };
}

async function startSession() {
  const platform = createFakePlatform();
  const profiles = createCapabilityProfileSource({
    platform: () => ({
      opfs: true,
      writableFiles: true,
      moveFile: true,
      abortSignalAny: true,
      webLocks: true,
      wakeLock: true,
      secureContext: true,
      missing: [],
    }),
    device: () => ({ hardwareConcurrency: 4, deviceMemoryGiB: null, crossOriginIsolated: true }),
    log: () => undefined,
  });
  const ports: PlaygroundSessionPorts = {
    projectFiles: platform.projectFiles,
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
    sweep: () => Promise.resolve({ ok: true, value: { removed: 0, kept: 0, failed: 0 } }),
    startJobWorker: () => ({
      postMessage: () => undefined,
      addEventListener: () => undefined,
      terminate: () => undefined,
    }),
    capabilities: profiles.profile,
  };
  return startPlaygroundSession(ports);
}

const audio = {
  workletUrl: 'mix.worklet.js',
  startFeeder: () => {
    throw new Error('no feeder in a Node test');
  },
};

describe('the playground’s playback wiring', () => {
  it('tells the controller the page was hidden or shown, until it is stopped', () => {
    const page = fakePage();
    const seen: boolean[] = [];
    const stop = followVisibility(page, { setHidden: (hidden) => seen.push(hidden) });

    page.hidden = true;
    page.fire();
    page.hidden = false;
    page.fire();
    stop();
    page.hidden = true;
    page.fire();

    expect(seen).toEqual([true, false]);
    expect(page.listeners()).toBe(0);
  });

  it('follows the page from the controller’s creation to its close', async () => {
    const session = await startSession();
    const page = fakePage();
    const playback = createPlaygroundPlayback({
      session,
      assetPlatform: 'windows',
      audio,
      page,
      scheduler: fakeScheduler(),
    });

    expect(page.listeners()).toBe(1);
    await playback.close();
    expect(page.listeners()).toBe(0);
  });

  it('draws through the view’s one counter: a capture and a controller render never share an id', async () => {
    const session = await startSession();
    const scheduler = fakeScheduler();
    const { controller, close } = createPlaygroundPlayback({
      session,
      assetPlatform: 'windows',
      audio,
      page: fakePage(),
      scheduler,
    });
    let counter = 0;
    const nextRequestId = () => (counter += 1);
    const worker = fakeWorker();
    const captureIds: number[] = [];
    await session.documents.newDocument(fixtures['missing-photos']);
    scheduler.frame();

    captureIds.push(nextRequestId());
    controller.attachEngine(enginePortOver(worker, nextRequestId));
    captureIds.push(nextRequestId());
    controller.seek(1_000_000);
    const firstRender = worker.posts.find((post) => post.type === 'render');
    expect(firstRender?.type).toBe('render');
    worker.emit({ type: 'frame-ready', requestId: firstRender?.requestId ?? 0, t: 0 });
    scheduler.frame();

    const renderIds = worker.posts.flatMap((post) =>
      post.type === 'render' ? [post.requestId] : [],
    );
    expect(worker.posts[0]?.type).toBe('plan');
    expect(renderIds.length).toBeGreaterThanOrEqual(2);
    expect(new Set([...renderIds, ...captureIds]).size).toBe(renderIds.length + captureIds.length);
    await close();
  });

  it('posts nothing and listens to nothing once a fixture view has detached it', async () => {
    const session = await startSession();
    const scheduler = fakeScheduler();
    const { controller, close } = createPlaygroundPlayback({
      session,
      assetPlatform: 'windows',
      audio,
      page: fakePage(),
      scheduler,
    });
    const worker = fakeWorker();
    await session.documents.newDocument(fixtures['missing-photos']);
    scheduler.frame();
    const detach = controller.attachEngine(enginePortOver(worker, () => 1));
    expect(worker.listeners()).toBe(1);

    detach();
    const posted = worker.posts.length;
    // The fixture view's own plan and render, which the controller does not answer.
    worker.postMessage({ type: 'plan', plan: controller.getState().plan! });
    controller.seek(2_000_000);
    scheduler.frame();

    expect(worker.listeners()).toBe(0);
    expect(worker.posts).toHaveLength(posted + 1);
    await close();
  });

  it('disposes the controller before it closes the session', async () => {
    const session = await startSession();
    const events: string[] = [];
    const closeSession = session.close.bind(session);
    session.close = async () => {
      events.push(`session.close, seek ${JSON.stringify(controller.seek(0))}`);
      await closeSession();
    };
    const { controller, close } = createPlaygroundPlayback({
      session,
      assetPlatform: 'windows',
      audio,
      page: fakePage(),
      scheduler: fakeScheduler(),
    });

    await close();

    expect(events).toEqual(['session.close, seek {"ok":false,"refused":"disposed"}']);
  });

  it('tells the view of each post before the worker gets it', () => {
    const worker = fakeWorker();
    const order: string[] = [];
    const port = enginePortOver(
      worker,
      () => 7,
      (message) => order.push(`seen ${message.type}`),
    );
    const post = worker.postMessage;
    worker.postMessage = (message) => {
      order.push(`posted ${message.type}`);
      post(message);
    };

    port.postMessage({ type: 'render', requestId: port.nextRequestId(), t: 0 });

    expect(order).toEqual(['seen render', 'posted render']);
    expect(worker.posts).toEqual([{ type: 'render', requestId: 7, t: 0 }]);
  });

  it('asks the audio context for the mix’s sample rate', () => {
    const asked: AudioContextOptions[] = [];
    const ports = createPlaybackAudioPorts({
      ...audio,
      createAudioContext: (options) => {
        asked.push(options);
        return {} as AudioContext;
      },
    });

    ports.createContext();

    expect(asked).toEqual([{ sampleRate: MIX_SAMPLE_RATE }]);
    expect(ports.workletUrl).toBe('mix.worklet.js');
  });

  it('resolves an asset to the location stored under the running system’s key', () => {
    const asset = {
      ...Object.values(fixtures['missing-photos'].assets)[0]!,
      locations: { windows: 'opfs:media/a.jpg' },
    };

    expect(resolveAssetUnder('windows')(asset, 'preview')).toEqual({
      variant: 'original',
      source: 'opfs:media/a.jpg',
    });
    expect(resolveAssetUnder('macos')(asset, 'preview')).toBeUndefined();
  });
});
