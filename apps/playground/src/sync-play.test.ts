import { createPlaybackController, startAppSession } from '@moviemaker/app-state';
import type { JobWorker, PlaybackEnginePort, PlaybackScheduler } from '@moviemaker/app-state';
import { asAssetId, asClipId } from '@moviemaker/core';
import type { PhotoAsset, Project } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';
import { createFakePlatform } from '@moviemaker/platform/testing';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FRAME_INTERVAL_MS,
  RENDER_DELAY_MESSAGE,
  createFlashLog,
  isRenderDelayCommand,
  withRenderDelay,
} from './sync-play';

const S = 1_000_000;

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

// One photo clip of `seconds`.
function projectOf(seconds: number): Project {
  const asset = photoAsset();
  return {
    schemaVersion: 1,
    id: 'project-flash-log-tests',
    name: 'Flash log tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: { [asset.id]: asset },
    sequence: [
      {
        kind: 'photo' as const,
        id: asClipId('clip-1'),
        assetId: asset.id,
        duration: seconds * S,
        rotation: 0 as const,
        effects: [],
      },
    ],
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

type RenderPost = Extract<HostMessage, { type: 'render' }>;

// A controller with no audio ports (so its clock is the system clock, `time.ms`), a fake engine port, and the flash log fed as the page's recorder does: the clock at each frame, each render posted, and its answer.
async function flashWorld(flashCount: number, seconds: number) {
  const time = { ms: 0 };
  let frames: Array<(frameTime: number) => void> = [];
  const scheduler: PlaybackScheduler = {
    now: () => time.ms,
    requestFrame: (callback) => frames.push(callback),
    cancelFrame: () => undefined,
    setTimeout: () => 0,
    clearTimeout: () => undefined,
  };
  const platform = createFakePlatform({ now: () => 1_000 });
  const worker: JobWorker = {
    postMessage: () => undefined,
    addEventListener: () => undefined,
    terminate: () => undefined,
  };
  const session = await startAppSession<{ tag: string }>({
    projectFiles: platform.projectFiles,
    appPaths: platform.appPaths,
    access: platform.mediaAccess,
    assetPlatform: 'windows',
    sweep: () => Promise.resolve({ ok: true, value: { removed: 0, kept: 0, failed: 0 } }),
    startJobWorker: () => worker,
    capabilities: Promise.resolve({ tag: 'profile' }),
    timers: { now: () => 1_000, setTimeout: () => 0, clearTimeout: () => undefined },
  });
  await session.documents.newDocument(projectOf(seconds), { discard: true });
  const controller = createPlaybackController({
    session,
    resolveAsset: () => ({ variant: 'original', source: 'photo-1.jpg' }),
    scheduler,
  });

  const log = createFlashLog(0, flashCount);
  const posted: RenderPost[] = [];
  const answered = new Set<number>();
  const flights = new Map<number, { t: number; running: boolean }>();
  const listeners = new Set<(event: { data: WorkerMessage }) => void>();
  let lastFrame: number | undefined;
  let intervalMs: number | undefined;
  let ids = 0;
  const port: PlaybackEnginePort = {
    postMessage(message) {
      if (message.type !== 'render') return;
      posted.push(message);
      flights.set(message.requestId, {
        t: message.t,
        running: controller.readClock().state === 'running',
      });
    },
    addEventListener: (_type, listener) => void listeners.add(listener),
    removeEventListener: (_type, listener) => void listeners.delete(listener),
    nextRequestId: () => (ids += 1),
  };

  const runFrames = (): void => {
    const due = frames;
    frames = [];
    for (const callback of due) callback(time.ms);
  };
  // The feed compiles the open document's plan at the controller's next frame.
  runFrames();
  await Promise.resolve();
  return {
    controller,
    log,
    time,
    port,
    posted,
    // The engine answers the oldest render it has not answered.
    pending: (): boolean => posted.some((post) => !answered.has(post.requestId)),
    answer(): void {
      const render = posted.find((post) => !answered.has(post.requestId));
      if (render === undefined) return;
      answered.add(render.requestId);
      for (const listener of [...listeners]) {
        listener({ data: { type: 'frame-ready', requestId: render.requestId, t: render.t } });
      }
      const flight = flights.get(render.requestId);
      // A frame drawn while the clock did not run is on screen long before its beep is heard.
      if (flight?.running === true) {
        log.noteAnswer(time.ms, flight.t, intervalMs ?? DEFAULT_FRAME_INTERVAL_MS);
      }
    },
    // One animation frame at `ms`: the recorder's reading, then the controller's frame.
    frame(ms: number): void {
      time.ms = ms;
      if (lastFrame !== undefined) intervalMs = ms - lastFrame;
      lastFrame = ms;
      const reading = controller.readClock();
      if (reading.state === 'running') log.noteClock(ms, reading.t);
      runFrames();
    },
    async stop(): Promise<void> {
      await controller.dispose();
      await session.close();
    },
  };
}

describe('the flash log (SP3)', () => {
  it('records when beep k is heard from a running clock read: the instant it read k s, found by going back', () => {
    const log = createFlashLog(0, 3);
    // At instant 500 the clock read 30 000 µs, so it read 0 at 470.
    log.noteClock(500, 30_000);
    log.noteClock(1480, 1_010_000);
    log.noteClock(3000, 2_500_000);

    expect(log.records().map(({ k, heardAt }) => [k, heardAt])).toEqual([
      [0, 470],
      [1, 1470],
      [2, 2500],
    ]);
  });

  it('records every flash a long gap between two reads spanned, each at its own instant', () => {
    const log = createFlashLog(0, 5);
    log.noteClock(0, 0);
    log.noteClock(3000, 2_500_000);

    expect(log.records().map(({ heardAt }) => heardAt)).toEqual([0, 1500, 2500, null, null]);
  });

  it('takes the first answered frame with a time in [k s, k s + 100 ms) only', () => {
    const log = createFlashLog(0, 2);
    log.noteAnswer(10, 999_999, 16);
    log.noteAnswer(1013, 1_099_999, 16);
    log.noteAnswer(1020, 1_050_000, 17);
    log.noteAnswer(1030, 1_100_000, 16);

    expect(log.records().map(({ k, answeredAt }) => [k, answeredAt])).toEqual([
      [0, null],
      [1, 1013],
    ]);
  });

  it('gives the offset as the answer instant plus one frame interval minus the heard instant', () => {
    const log = createFlashLog(0, 1);
    log.noteClock(500, 30_000);
    log.noteAnswer(485, 20_000, 16.5);

    expect(log.records()).toEqual([{ k: 0, heardAt: 470, answeredAt: 485, offsetMs: 31.5 }]);
  });

  it('leaves the offset null until the flash is both heard and drawn', () => {
    const log = createFlashLog(0, 1);
    log.noteClock(500, 30_000);

    expect(log.records()[0]?.offsetMs).toBeNull();
  });

  it('records only the flashes a run reaches: from 12.5 s, flashes 13 and later; from exactly 3 s, flash 3 too', () => {
    expect(
      createFlashLog(12_500_000, 20)
        .records()
        .map(({ k }) => k),
    ).toEqual([13, 14, 15, 16, 17, 18, 19]);
    const exact = createFlashLog(3_000_000, 5);
    exact.noteClock(40, 3_000_000);

    expect(exact.records().map(({ k, heardAt }) => [k, heardAt])).toEqual([
      [3, 40],
      [4, null],
    ]);
  });

  it('stops at the last flash of the plan: no record for flash 20 of 20', () => {
    const log = createFlashLog(0, 20);
    log.noteClock(20_000, 20_000_000);

    expect(log.records()).toHaveLength(20);
    expect(log.records()[19]?.heardAt).toBe(19_000);
  });

  it('does not take a frame drawn while the clock did not run for the flash: its beep is not heard yet', async () => {
    const world = await flashWorld(1, 4);
    world.controller.attachEngine(world.port);
    world.time.ms = 15;
    // The picture the controller asks for on attaching, while the clock does not run.
    world.answer();

    expect(world.posted).toHaveLength(1);
    expect(world.log.records()[0]?.answeredAt).toBeNull();
    await world.stop();
  });

  it('is filled by a run of the controller: each flash heard at k s and answered by the first frame inside its window', async () => {
    const world = await flashWorld(3, 4);
    world.controller.attachEngine(world.port);
    world.answer();
    void world.controller.play();
    for (let tick = 0; tick < 200; tick += 1) {
      world.frame(16 * tick);
      if (world.pending()) {
        world.time.ms += 5;
        world.answer();
      }
    }
    const [first, second, third] = world.log.records();

    // Tick 0 posts at 33.4 ms (the lead before 8 renders) with no interval yet, so 16.7 ms stands for the interval.
    expect(first).toMatchObject({ k: 0, answeredAt: 5 });
    expect(first?.heardAt).toBeCloseTo(0, 2);
    expect(first?.offsetMs).toBeCloseTo(5 + DEFAULT_FRAME_INTERVAL_MS, 2);
    // Later the lead is 5 + 16 = 21 ms: tick 62 (992 ms) posts 1 013 ms, answered at 997.
    expect(second).toMatchObject({ k: 1, answeredAt: 997 });
    expect(second?.heardAt).toBeCloseTo(1000, 2);
    expect(second?.offsetMs).toBeCloseTo(997 + 16 - 1000, 2);
    // Tick 124 (1 984 ms) posts 2 005 ms, answered at 1 989.
    expect(third).toMatchObject({ k: 2, answeredAt: 1989 });
    expect(third?.offsetMs).toBeCloseTo(1989 + 16 - 2000, 2);
    await world.stop();
  });
});

describe('the render delay (DR6)', () => {
  const flush = async () => {
    for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
  };

  const setup = () => {
    const heard: unknown[] = [];
    let deliver: (event: { data: unknown }) => void = () => undefined;
    const waits: { ms: number; release: () => void }[] = [];
    const port = withRenderDelay(
      {
        postMessage: () => undefined,
        addEventListener: (_type, listener) => {
          deliver = listener;
        },
      },
      (ms) => new Promise<void>((resolve) => waits.push({ ms, release: resolve })),
    );
    port.addEventListener('message', (event) => heard.push(event.data));
    return { port, heard, waits, send: (data: unknown) => deliver({ data }) };
  };

  it('hands a message to the engine at once while no delay is set', () => {
    const { heard, send } = setup();
    send({ type: 'render', requestId: 1, t: 0 });

    expect(heard).toEqual([{ type: 'render', requestId: 1, t: 0 }]);
  });

  it('consumes the command, so the engine never sees it', () => {
    const { heard, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });

    expect(heard).toEqual([]);
  });

  it('holds each render for the delay, and a message behind it waits too, so the order is kept', async () => {
    const { heard, waits, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'render', requestId: 1, t: 10 });
    send({ type: 'plan', plan: 'p' });
    send({ type: 'render', requestId: 2, t: 20 });
    await flush();

    expect(heard).toEqual([]);
    expect(waits.map(({ ms }) => ms)).toEqual([100]);

    waits[0]?.release();
    await flush();
    expect(heard).toEqual([
      { type: 'render', requestId: 1, t: 10 },
      { type: 'plan', plan: 'p' },
    ]);

    waits[1]?.release();
    await flush();
    expect(heard.map((data) => (data as { type: string }).type)).toEqual([
      'render',
      'plan',
      'render',
    ]);
  });

  it('goes back to handing messages over at once when the delay is set to 0 and nothing is held', async () => {
    const { heard, waits, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'render', requestId: 1, t: 10 });
    await flush();
    waits[0]?.release();
    await flush();
    send({ type: RENDER_DELAY_MESSAGE, ms: 0 });
    send({ type: 'render', requestId: 2, t: 20 });

    expect(heard).toHaveLength(2);
  });

  it('does not hold a capture', () => {
    const { heard, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'capture', requestId: 1, t: 10 });

    expect(heard).toEqual([{ type: 'capture', requestId: 1, t: 10 }]);
  });

  it('passes what the engine posts through, with its options', () => {
    const calls: unknown[][] = [];
    const port = withRenderDelay({
      postMessage: (message, options) => void calls.push([message, options]),
      addEventListener: () => undefined,
    });
    const options = { transfer: [] as Transferable[] };
    port.postMessage({ type: 'ready', maxTextureSize: 1, renderer: 'r' }, options);

    expect(calls).toEqual([[{ type: 'ready', maxTextureSize: 1, renderer: 'r' }, options]]);
  });

  it.each([
    ['a negative delay', { type: RENDER_DELAY_MESSAGE, ms: -1 }],
    ['a delay that is not a number', { type: RENDER_DELAY_MESSAGE, ms: 'long' }],
    ['an infinite delay', { type: RENDER_DELAY_MESSAGE, ms: Infinity }],
    ['no delay', { type: RENDER_DELAY_MESSAGE }],
    ['another type', { type: 'render', ms: 5 }],
    ['null', null],
  ])('does not take %s for the command', (_label, data) => {
    expect(isRenderDelayCommand(data)).toBe(false);
  });
});
