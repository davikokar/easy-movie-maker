import {
  CURRENT_SCHEMA_VERSION,
  asAssetId,
  asClipId,
  createCompiler,
  type EditPlan,
  type PhotoLayer,
  type Project,
  type VideoLayer,
} from '@moviemaker/core';
import { describe, expect, it, vi } from 'vitest';

import { ProgramError } from '../backend/index';
import type { BackendLimits, ContextLossEvent, RenderBackend } from '../backend/index';
import type { EnginePort, WorkerMessage } from '../protocol/index';
import type { FrameRequest, FrameSource } from '../source/index';
import { runEngineWorker, startEngineWorker } from './index';
import type { EngineWorkerOptions } from './index';

interface FakeOptions {
  canSimulate?: boolean;
  /** `loseContext()` dispatches the loss event before it returns (G3). */
  lossEventInsideCall?: boolean;
  limits?: BackendLimits;
}

// A GPU that logs what it is asked and can lose its context the way a browser does.
const makeFakeGpu = (options: FakeOptions = {}) => {
  const log: string[] = [];
  const lossEvents: { prevented: number; preventDefault(): void }[] = [];
  const lostListeners: ((event: ContextLossEvent) => void)[] = [];
  const restoredListeners: (() => void)[] = [];
  const state = {
    lost: false,
    glCallsWhileLost: 0,
    failNextClear: false,
    /** The next call of this kind loses the context, without the event, and throws. */
    loseDuringNext: undefined as 'clear' | 'create-program' | undefined,
    created: 0,
    programs: 0,
    programError: undefined as ProgramError | undefined,
  };

  const gl = (entry: string) => {
    if (state.lost) state.glCallsWhileLost++;
    log.push(entry);
  };
  const fireLoss = () => {
    const event = {
      prevented: 0,
      preventDefault() {
        this.prevented++;
      },
    };
    lossEvents.push(event);
    for (const listener of lostListeners) listener(event);
  };
  const fireRestoration = () => {
    for (const listener of restoredListeners) listener();
  };

  const backend: RenderBackend = {
    limits: options.limits ?? {
      maxTextureSize: 4096,
      maxViewportWidth: 4096,
      maxViewportHeight: 4096,
    },
    renderer: 'fake gpu',
    createTarget(width, height) {
      gl('create');
      state.created++;
      return { width, height };
    },
    deleteTarget: () => gl('delete'),
    createTexture(_frame, width, height) {
      gl(`texture:${width}x${height}`);
      return { width, height };
    },
    deleteTexture: () => gl('delete-texture'),
    createProgram() {
      gl('create-program');
      if (state.loseDuringNext === 'create-program') {
        state.loseDuringNext = undefined;
        state.lost = true;
        throw state.programError ?? new Error('context lost');
      }
      if (state.programError !== undefined) throw state.programError;
      return { id: ++state.programs };
    },
    deleteProgram: () => gl('delete-program'),
    runProgram: () => gl('run-program'),
    draw: (_target, draw) =>
      void gl(`draw:${draw.image.width}x${draw.image.height}:${draw.filter}`),
    readPixels(target) {
      gl('read');
      return new Uint8Array(target.width * target.height * 4).fill(7);
    },
    clear(_target, color) {
      gl(`clear:${color.red},${color.green},${color.blue},${color.alpha}`);
      if (state.loseDuringNext === 'clear') {
        state.loseDuringNext = undefined;
        state.lost = true;
        throw new Error('context lost');
      }
      if (state.failNextClear) throw new Error('clear failed');
    },
    present: () => gl('present'),
    setCanvasSize: (width, height) => void log.push(`canvas-size:${width}x${height}`),
    isContextLost: () => state.lost,
    onContextLost: (listener) => void lostListeners.push(listener),
    onContextRestored: (listener) => void restoredListeners.push(listener),
    loseContext() {
      if (options.canSimulate === false) return false;
      state.lost = true;
      if (options.lossEventInsideCall) fireLoss();
      else queueMicrotask(fireLoss);
      return true;
    },
    restoreContext() {
      log.push('restore-context');
      state.lost = false;
      queueMicrotask(fireRestoration);
    },
  };

  return {
    backend,
    log,
    lossEvents,
    state,
    /** The browser loses the context and tells the page. */
    lose() {
      state.lost = true;
      fireLoss();
    },
    /** The context is lost but the event has not come yet. */
    loseWithoutEvent() {
      state.lost = true;
    },
    dispatchLossEvent: fireLoss,
    restore() {
      state.lost = false;
      fireRestoration();
    },
  };
};

// Waits for the worker's chain of promises and for the timers it sets.
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
};

const summarize = (message: WorkerMessage): string => {
  switch (message.type) {
    case 'ready':
      return 'ready';
    case 'frame-ready':
      return `frame-ready:${message.requestId}`;
    case 'frame-skipped':
      return `frame-skipped:${message.requestId}:${message.reason}`;
    case 'frame-captured':
      return `frame-captured:${message.requestId}:${message.width}x${message.height}`;
    case 'diagnostic':
      return message.diagnostic.code === 'invalid-message'
        ? `invalid-message:${message.diagnostic.received}`
        : message.diagnostic.code;
  }
};

const start = (
  options: EngineWorkerOptions = {},
  fake: FakeOptions & { unavailable?: boolean } = {},
) => {
  const gpu = makeFakeGpu(fake);
  const sent: WorkerMessage[] = [];
  const canvases: unknown[] = [];
  let deliver: (event: { data: unknown }) => void = () => undefined;
  const port: EnginePort = {
    postMessage: (message) => void sent.push(message),
    addEventListener: (_type, listener) => {
      deliver = listener;
    },
  };
  runEngineWorker(port, options, (canvas) => {
    canvases.push(canvas);
    return fake.unavailable ? undefined : gpu.backend;
  });
  return {
    gpu,
    sent,
    canvases,
    /** Delivers every message at once, as a busy UI thread would, then waits for the worker. */
    async send(...messages: unknown[]) {
      for (const data of messages) deliver({ data });
      await settle();
    },
    /** What the worker sent since the last call, in order. */
    take() {
      return sent.splice(0).map(summarize);
    },
    sentMessages: sent,
  };
};

const canvas = { width: 300, height: 150 };
const init = { type: 'init', canvas, width: 640, height: 360 };
const planMessage = (background: 'black' | 'white', duration = 0) => ({
  type: 'plan',
  plan: {
    mode: 'preview',
    duration,
    canvas: { aspect: { w: 16, h: 9 }, background },
    visual: [],
    audio: [],
    diagnostics: [],
  },
});
const render = (requestId: number, t = 0) => ({ type: 'render', requestId, t });

describe('start-up and the order of messages (W3)', () => {
  it('answers a valid init with ready, with the limit and the renderer of the backend', async () => {
    const worker = start();

    await worker.send(init);

    expect(worker.sentMessages).toEqual([
      { type: 'ready', maxTextureSize: 4096, renderer: 'fake gpu' },
    ]);
    expect(worker.canvases).toEqual([canvas]);
    expect(worker.gpu.log).toEqual(['canvas-size:640x360']);
  });

  it('answers resize before init with invalid-message and render before init with both replies', async () => {
    const worker = start();

    await worker.send({ type: 'resize', width: 10, height: 10 }, render(4, 7));

    expect(worker.take()).toEqual([
      'invalid-message:resize',
      'invalid-message:render',
      'frame-skipped:4:not-initialised',
    ]);
  });

  it('accepts a plan before init and renders it after init', async () => {
    const worker = start();

    await worker.send(planMessage('white'), init, render(1));

    expect(worker.take()).toEqual(['ready', 'frame-ready:1']);
    expect(worker.gpu.log).toContain('clear:1,1,1,1');
  });

  it('answers a second init with invalid-message and keeps the first canvas', async () => {
    const worker = start();
    await worker.send(init);
    worker.take();

    await worker.send({ ...init, canvas: { other: true } });

    expect(worker.take()).toEqual(['invalid-message:init']);
    expect(worker.canvases).toEqual([canvas]);
  });

  it('skips a render without a plan with no-plan', async () => {
    const worker = start();
    await worker.send(init);
    worker.take();

    await worker.send(render(2));

    expect(worker.take()).toEqual(['frame-skipped:2:no-plan']);
  });

  it('reports webgl2-unavailable and stays uninitialised, so renders are skipped', async () => {
    const worker = start({}, { unavailable: true });

    await worker.send(init, planMessage('black'), render(1));

    expect(worker.take()).toEqual([
      'webgl2-unavailable',
      'invalid-message:render',
      'frame-skipped:1:not-initialised',
    ]);
  });
});

describe('sizes (P4)', () => {
  it('refuses an init above the smallest limit, with that limit, and applies nothing', async () => {
    const limits = { maxTextureSize: 8192, maxViewportWidth: 4096, maxViewportHeight: 2048 };
    const worker = start({}, { limits });

    await worker.send({ ...init, width: 3000, height: 3000 });

    expect(worker.sentMessages).toEqual([
      {
        type: 'diagnostic',
        diagnostic: {
          code: 'invalid-size',
          severity: 'error',
          width: 3000,
          height: 3000,
          maximum: 2048,
        },
      },
    ]);
    expect(worker.gpu.log).toEqual([]);
  });

  it('accepts a good init after a refused one', async () => {
    const worker = start(
      {},
      { limits: { maxTextureSize: 1000, maxViewportWidth: 1000, maxViewportHeight: 1000 } },
    );
    await worker.send({ ...init, width: 2000 }, init);

    expect(worker.take()).toEqual(['invalid-size', 'ready']);
  });

  it('refuses a resize above the limit and leaves the size alone; a smaller resize is applied', async () => {
    const worker = start(
      {},
      { limits: { maxTextureSize: 1000, maxViewportWidth: 1000, maxViewportHeight: 1000 } },
    );
    await worker.send({ ...init, width: 640, height: 360 });
    worker.take();

    await worker.send(
      { type: 'resize', width: 1001, height: 10 },
      { type: 'resize', width: 320, height: 180 },
    );

    expect(worker.take()).toEqual(['invalid-size']);
    expect(worker.gpu.log).toEqual(['canvas-size:640x360', 'canvas-size:320x180']);
  });
});

describe('invalid messages (P3, P6)', () => {
  it.each([
    ['null', null, 'object'],
    ['a string', 'render', 'string'],
    ['an unknown type', { type: 'nope' }, 'nope'],
    ['a render with a negative id', { type: 'render', requestId: -1, t: 0 }, 'render'],
    ['a render with a fractional time', { type: 'render', requestId: 1, t: 0.5 }, 'render'],
    ['a plan without a duration', { type: 'plan', plan: { canvas: {}, visual: [] } }, 'plan'],
  ])('answers %s with invalid-message and no frame reply', async (_label, data, received) => {
    const worker = start();
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send(data);

    expect(worker.take()).toEqual([`invalid-message:${received}`]);
  });

  it('keeps running after junk', async () => {
    const worker = start();
    await worker.send(init, planMessage('black'), undefined, 42, { type: 'render' }, render(1));

    expect(worker.take()).toEqual([
      'ready',
      'invalid-message:undefined',
      'invalid-message:number',
      'invalid-message:render',
      'frame-ready:1',
    ]);
  });
});

describe('one reply per render, in order (P6)', () => {
  it('replies once to each of many renders, in the order they arrived', async () => {
    const worker = start();
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send(render(1, 10), render(2, 20), render(3, 30));

    expect(worker.sentMessages).toEqual([
      { type: 'frame-ready', requestId: 1, t: 10 },
      { type: 'frame-ready', requestId: 2, t: 20 },
      { type: 'frame-ready', requestId: 3, t: 30 },
    ]);
  });

  it('handles a plan message that arrives between renders in arrival order', async () => {
    const worker = start();
    await worker.send(init);
    worker.gpu.log.length = 0;

    await worker.send(planMessage('black'), render(1), planMessage('white'), render(2));

    expect(worker.gpu.log.filter((entry) => entry.startsWith('clear'))).toEqual([
      'clear:0,0,0,1',
      'clear:1,1,1,1',
    ]);
  });
});

describe('errors while rendering (W4)', () => {
  it('answers a throwing render with render-failed and frame-skipped, then keeps running', async () => {
    const worker = start();
    await worker.send(init, planMessage('black'));
    worker.take();
    worker.gpu.state.failNextClear = true;

    await worker.send(render(1));
    const failed = worker.sentMessages.slice();
    worker.take();
    worker.gpu.state.failNextClear = false;
    await worker.send(render(2));

    expect(failed).toEqual([
      {
        type: 'diagnostic',
        diagnostic: { code: 'render-failed', severity: 'error', detail: 'clear failed' },
      },
      { type: 'frame-skipped', requestId: 1, t: 0, reason: 'error' },
    ]);
    expect(worker.take()).toEqual(['frame-ready:2']);
  });

  it('answers a render that throws while the context is lost as a loss, and recovers after the restoration', async () => {
    const worker = start();
    await worker.send(init, planMessage('black'));
    worker.take();
    worker.gpu.state.loseDuringNext = 'clear';

    await worker.send(render(1));
    worker.gpu.dispatchLossEvent();
    const duringLoss = worker.take();
    worker.gpu.restore();
    await worker.send(render(2));

    expect(duringLoss).toEqual(['context-lost', 'frame-skipped:1:context-lost']);
    expect(worker.take()).toEqual(['context-restored', 'frame-ready:2']);
  });
});

describe('losing the context (K2 to K4)', () => {
  const ready = async () => {
    const worker = start();
    await worker.send(init, planMessage('black'), render(1));
    expect(worker.take()).toEqual(['ready', 'frame-ready:1']);
    return worker;
  };

  it('cancels the loss event, forgets the pooled targets without deleting them, and reports context-lost once', async () => {
    const worker = await ready();

    worker.gpu.lose();
    worker.gpu.dispatchLossEvent();

    expect(worker.gpu.lossEvents.map((event) => event.prevented)).toEqual([1, 1]);
    expect(worker.take()).toEqual(['context-lost']);
    expect(worker.gpu.log).not.toContain('delete');
  });

  it('skips renders while lost, makes no GL call, and stays skipped when the browser never restores', async () => {
    const worker = await ready();
    worker.gpu.lose();
    worker.take();

    await worker.send(render(2), render(3), render(4, 5));

    expect(worker.take()).toEqual([
      'frame-skipped:2:context-lost',
      'frame-skipped:3:context-lost',
      'frame-skipped:4:context-lost',
    ]);
    expect(worker.gpu.state.glCallsWhileLost).toBe(0);
  });

  it('recovers on the next render after restoration: new targets, context-restored before frame-ready', async () => {
    const worker = await ready();
    expect(worker.gpu.state.created).toBe(1);
    worker.gpu.lose();
    worker.gpu.restore();
    worker.take();

    await worker.send(render(2), render(3));

    expect(worker.take()).toEqual(['context-restored', 'frame-ready:2', 'frame-ready:3']);
    expect(worker.gpu.state.created).toBe(2);
  });

  it('skips the render that comes before the restoration and recovers on the one after', async () => {
    const worker = await ready();
    worker.gpu.lose();
    worker.take();

    await worker.send(render(2));
    worker.gpu.restore();
    await worker.send(render(3));

    expect(worker.take()).toEqual([
      'frame-skipped:2:context-lost',
      'context-restored',
      'frame-ready:3',
    ]);
  });

  it('repeats the whole cycle for a second loss after recovery', async () => {
    const worker = await ready();
    worker.gpu.lose();
    worker.gpu.restore();
    await worker.send(render(2));
    worker.take();

    worker.gpu.lose();
    await worker.send(render(3));
    worker.gpu.restore();
    await worker.send(render(4), render(5));

    expect(worker.take()).toEqual([
      'context-lost',
      'frame-skipped:3:context-lost',
      'context-restored',
      'frame-ready:4',
      'frame-ready:5',
    ]);
    expect(worker.gpu.state.created).toBe(3);
    expect(worker.gpu.lossEvents.map((event) => event.prevented)).toEqual([1, 1]);
  });

  it('notices a loss whose event has not come yet at the start of the render, and posts context-lost once', async () => {
    const worker = await ready();
    worker.gpu.loseWithoutEvent();

    await worker.send(render(2));
    worker.gpu.dispatchLossEvent();

    expect(worker.take()).toEqual(['context-lost', 'frame-skipped:2:context-lost']);
    expect(worker.gpu.lossEvents.map((event) => event.prevented)).toEqual([1]);
    expect(worker.gpu.state.glCallsWhileLost).toBe(0);
  });

  it('draws the same pixels after recovery as before the loss', async () => {
    const worker = start();
    await worker.send(init, planMessage('white'), render(1));
    const before = worker.gpu.log.filter((entry) => entry.startsWith('clear'));
    worker.gpu.lose();
    worker.gpu.restore();

    await worker.send(render(2));

    const all = worker.gpu.log.filter((entry) => entry.startsWith('clear'));
    expect(all).toEqual([...before, ...before]);
  });
});

describe('simulated context loss (K5)', () => {
  it('is an invalid-message without the option', async () => {
    const worker = start();
    await worker.send(init);
    worker.take();

    await worker.send({ type: 'simulate-context-loss' });

    expect(worker.take()).toEqual(['invalid-message:simulate-context-loss']);
    expect(worker.gpu.state.lost).toBe(false);
  });

  it('is an invalid-message before init, also with the option', async () => {
    const worker = start({ allowContextLossSimulation: true });

    await worker.send({ type: 'simulate-context-loss' });

    expect(worker.take()).toEqual(['invalid-message:simulate-context-loss']);
  });

  it('reports context-loss-unavailable without the extension and keeps rendering', async () => {
    const worker = start({ allowContextLossSimulation: true }, { canSimulate: false });
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send({ type: 'simulate-context-loss' }, render(1));

    expect(worker.take()).toEqual(['context-loss-unavailable', 'frame-ready:1']);
  });

  it('makes no restore attempt without the extension, and a later real loss is not restored either', async () => {
    const worker = start({ allowContextLossSimulation: true }, { canSimulate: false });
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send({ type: 'simulate-context-loss' });
    worker.gpu.lose();
    await worker.send(render(1));

    expect(worker.gpu.log).not.toContain('restore-context');
    expect(worker.take()).toEqual([
      'context-loss-unavailable',
      'context-lost',
      'frame-skipped:1:context-lost',
    ]);
  });

  it('still restores in a later task when the loss event comes inside loseContext() (G3)', async () => {
    const worker = start({ allowContextLossSimulation: true }, { lossEventInsideCall: true });
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send({ type: 'simulate-context-loss' });
    const afterLoss = worker.take();
    await worker.send(render(1));

    expect(afterLoss).toEqual(['context-lost']);
    expect(worker.gpu.log).toContain('restore-context');
    expect(worker.take()).toEqual(['context-restored', 'frame-ready:1']);
  });

  it('loses the context, restores it in a later task once the loss is handled, and recovers on the next render', async () => {
    const worker = start({ allowContextLossSimulation: true });
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send({ type: 'simulate-context-loss' });
    const afterLoss = worker.take();
    await worker.send(render(1));

    expect(afterLoss).toEqual(['context-lost']);
    expect(worker.gpu.log).toContain('restore-context');
    expect(worker.take()).toEqual(['context-restored', 'frame-ready:1']);
    expect(worker.gpu.lossEvents.map((event) => event.prevented)).toEqual([1]);
  });
});

describe('capture (X1, X2)', () => {
  const capture = (requestId: number, t = 0) => ({ type: 'capture', requestId, t });

  it('is an invalid-message without the option, with no reply and no readback', async () => {
    const worker = start();
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send(capture(1));

    expect(worker.take()).toEqual(['invalid-message:capture']);
    expect(worker.gpu.log).not.toContain('read');
  });

  it('replies frame-captured with the pixels read before presenting, in order with renders', async () => {
    const worker = start({ allowFrameCapture: true });
    await worker.send(init, planMessage('black'));
    worker.take();
    worker.gpu.log.length = 0;

    await worker.send(render(1), capture(2, 5), render(3));

    expect(worker.take()).toEqual(['frame-ready:1', 'frame-captured:2:640x360', 'frame-ready:3']);
    expect(worker.gpu.log.filter((entry) => entry === 'read' || entry === 'present')).toEqual([
      'present',
      'read',
      'present',
      'present',
    ]);
  });

  it('carries 4 bytes per pixel in the reply', async () => {
    const worker = start({ allowFrameCapture: true });
    await worker.send(init, planMessage('black'));
    worker.take();

    await worker.send(capture(1));

    expect(worker.sentMessages).toEqual([
      expect.objectContaining({ type: 'frame-captured', t: 0, pixels: expect.any(ArrayBuffer) }),
    ]);
    const [reply] = worker.sentMessages;
    expect((reply as { pixels: ArrayBuffer }).pixels.byteLength).toBe(640 * 360 * 4);
  });

  it('skips with the reasons of a render: no plan, and before init', async () => {
    const worker = start({ allowFrameCapture: true });

    await worker.send(capture(1));
    await worker.send(init);
    await worker.send(capture(2));

    expect(worker.take()).toEqual([
      'invalid-message:capture',
      'frame-skipped:1:not-initialised',
      'ready',
      'frame-skipped:2:no-plan',
    ]);
  });

  it('skips with context-lost while the context is lost, and makes no GL call', async () => {
    const worker = start({ allowFrameCapture: true });
    await worker.send(init, planMessage('black'), render(1));
    worker.gpu.lose();
    worker.take();

    await worker.send(capture(2));

    expect(worker.take()).toEqual(['frame-skipped:2:context-lost']);
    expect(worker.gpu.state.glCallsWhileLost).toBe(0);
  });

  it('captures again after the context is restored, announcing the recovery first', async () => {
    const worker = start({ allowFrameCapture: true });
    await worker.send(init, planMessage('black'), render(1));
    worker.gpu.lose();
    worker.gpu.restore();
    worker.take();

    await worker.send(capture(2));

    expect(worker.take()).toEqual(['context-restored', 'frame-captured:2:640x360']);
  });
});

describe('the WebGL2 backend of startEngineWorker (B2)', () => {
  it('asks for a webgl2 context without alpha, antialiasing, depth, stencil, or preserved buffer, and reports webgl2-unavailable without one', async () => {
    const asked: unknown[][] = [];
    const noWebGl = {
      getContext: (...args: unknown[]) => {
        asked.push(args);
        return null;
      },
    };
    const sent: WorkerMessage[] = [];
    let deliver: (event: { data: unknown }) => void = () => undefined;
    startEngineWorker({
      postMessage: (message) => void sent.push(message),
      addEventListener: (_type, listener) => {
        deliver = listener;
      },
    });

    deliver({ data: { ...init, canvas: noWebGl } });
    await settle();

    expect(asked).toEqual([
      [
        'webgl2',
        {
          alpha: false,
          antialias: false,
          depth: false,
          stencil: false,
          preserveDrawingBuffer: false,
        },
      ],
    ]);
    expect(sent.map(summarize)).toEqual(['webgl2-unavailable']);
  });
});

describe('the plan crosses unchanged (P2, T6)', () => {
  const photo = asAssetId('photo-1');
  const video = asAssetId('video-1');
  const fingerprint = (digit: string) => `fp1-1000-${digit.repeat(64)}`;
  const project: Project = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: 'project-1',
    name: 'Two clips',
    canvas: { aspect: { w: 4, h: 3 }, background: 'white' },
    defaultFit: 'fit',
    assets: {
      [photo]: {
        id: photo,
        kind: 'photo',
        fingerprint: fingerprint('a'),
        fileName: 'photo.jpg',
        locations: {},
        metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
      },
      [video]: {
        id: video,
        kind: 'video',
        fingerprint: fingerprint('b'),
        fileName: 'video.mp4',
        locations: {},
        metadata: {
          mimeType: 'video/mp4',
          duration: 10_000_000,
          width: 1920,
          height: 1080,
          rotation: 0,
          videoCodec: 'avc1.64001f',
          audio: { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 },
        },
      },
    },
    sequence: [
      {
        id: asClipId('clip-1'),
        kind: 'photo',
        assetId: photo,
        duration: 4_000_000,
        rotation: 0,
        effects: [],
      },
      {
        id: asClipId('clip-2'),
        kind: 'video',
        assetId: video,
        in: 0,
        out: 5_000_000,
        speed: 1,
        pitch: 'preserve',
        audioEnabled: true,
        volume: 1,
        audioFadeIn: 'none',
        audioFadeOut: 'none',
        rotation: 0,
        effects: [],
        transitionIn: { id: 'transition.blend.crossfade@1', duration: 1_000_000 },
      },
    ],
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
  const compile = createCompiler({
    resolveAsset: (asset) => ({ variant: 'original', source: `asset:${asset.id}` }),
    isKnownPreset: () => true,
  });

  // Answers every request with a small valid frame and keeps the requests.
  const recordingSource = (requests: FrameRequest[]): FrameSource => ({
    frame: (request) => {
      requests.push(request);
      const frame =
        request.kind === 'photo'
          ? { width: 4, height: 3, close: () => undefined }
          : { displayWidth: 4, displayHeight: 3, rotation: 0, flip: false, close: () => undefined };
      return Promise.resolve(frame as unknown as VideoFrame);
    },
  });

  it("renders the object it received, not a copy: each frame request carries the plan layer's own media (G1)", async () => {
    const plan: EditPlan = compile(project, 'preview');
    const photoLayer = plan.visual[0]!.layer as PhotoLayer;
    const videoLayer = plan.visual[plan.visual.length - 1]!.layer as VideoLayer;
    expect(photoLayer.kind).toBe('photo');
    expect(videoLayer.kind).toBe('video');
    const requests: FrameRequest[] = [];
    const worker = start({ frameSource: recordingSource(requests) });

    await worker.send(init, { type: 'plan', plan }, render(1, 0), render(2, 3_500_000));

    expect(worker.take()).toEqual(['ready', 'frame-ready:1', 'frame-ready:2']);
    expect(requests.map((request) => request.kind)).toEqual(['photo', 'video']);
    expect(requests[0]!.media).toBe(photoLayer.media);
    expect(requests[1]!.media).toBe(videoLayer.media);
  });

  it('arrives equal through a MessageChannel, is kept as received, and renders its background', async () => {
    const plan: EditPlan = compile(project, 'preview');
    expect(plan.visual.length).toBeGreaterThanOrEqual(2);
    expect(plan.visual.some((segment) => segment.transition !== undefined)).toBe(true);
    expect(plan.audio.length).toBeGreaterThanOrEqual(1);
    const gpu = makeFakeGpu();
    const channel = new MessageChannel();
    const atWorker: unknown[] = [];
    const atHost: WorkerMessage[] = [];
    channel.port1.addEventListener('message', (event) => void atWorker.push(event.data));
    channel.port2.addEventListener(
      'message',
      (event) => void atHost.push(event.data as WorkerMessage),
    );
    runEngineWorker(channel.port1, { frameSource: recordingSource([]) }, () => gpu.backend);
    channel.port1.start();
    channel.port2.start();

    try {
      channel.port2.postMessage({ type: 'init', canvas, width: 640, height: 480 });
      channel.port2.postMessage({ type: 'plan', plan });
      channel.port2.postMessage({ type: 'render', requestId: 1, t: 0 });
      await vi.waitFor(() => expect(atHost.map(summarize)).toEqual(['ready', 'frame-ready:1']));
    } finally {
      channel.port1.close();
      channel.port2.close();
    }

    const arrived = atWorker.find((data) => (data as { type: string }).type === 'plan') as {
      plan: EditPlan;
    };
    expect(arrived.plan).toStrictEqual(plan);
    expect(gpu.log).toContain('clear:1,1,1,1');
  });
});

describe('presets the engine cannot draw', () => {
  const CROSSFADE = 'transition.blend.crossfade@1';
  const ZOOM_IN = 'panzoom.zoom-in.center@1';
  const rectangle = { x: 0, y: 0, width: 1, height: 1 };
  const smallPicture: FrameSource = {
    frame: () =>
      Promise.resolve({ width: 4, height: 3, close: () => undefined } as unknown as ImageBitmap),
  };

  // A first clip that fades in over its first 500 ms, then a body segment.
  const presetPlan = (transitionId: string, panZoomId: string): EditPlan => {
    const layer: PhotoLayer = {
      kind: 'photo',
      clipId: asClipId('clip-1'),
      start: 0,
      end: 2_000_000,
      effects: [],
      assetId: asAssetId('asset-1'),
      fingerprint: 'fp1-1-x',
      media: { variant: 'original', source: 'photo' },
      orientation: 1,
      rotation: 0,
      fit: 'fit',
      panZoom: { presetId: panZoomId, from: rectangle, to: rectangle },
    };
    return {
      mode: 'preview',
      duration: 2_000_000,
      canvas: { aspect: { w: 16, h: 9 }, background: 'white' },
      visual: [
        {
          start: 0,
          end: 500_000,
          layer,
          transition: {
            preset: { id: transitionId },
            start: 0,
            end: 500_000,
            outgoing: { kind: 'background' },
          },
          captions: [],
        },
        { start: 500_000, end: 2_000_000, layer, captions: [] },
      ],
      audio: [],
      diagnostics: [],
    };
  };
  const planOf = (transitionId: string, panZoomId: string) => ({
    type: 'plan',
    plan: presetPlan(transitionId, panZoomId),
  });
  const diagnosticsOf = (worker: ReturnType<typeof start>, code: string) =>
    worker.sentMessages.flatMap((message) =>
      message.type === 'diagnostic' && message.diagnostic.code === code ? [message.diagnostic] : [],
    );
  const programCreations = (worker: ReturnType<typeof start>) =>
    worker.gpu.log.filter((entry) => entry === 'create-program').length;

  it('reports an unknown preset once per slot and reason until the next plan, and still answers every frame', async () => {
    const worker = start({ frameSource: smallPicture });
    const unknown = planOf('transition.blend.nowhere@1', 'panzoom.zoom-in.nowhere@1');

    await worker.send(init, unknown, render(1, 0), render(2, 100_000), render(3, 1_000_000));

    const expected = [
      {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'transition.blend.nowhere@1',
        slot: 'transition',
        reason: 'unknown',
      },
      {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'panzoom.zoom-in.nowhere@1',
        slot: 'pan-zoom',
        reason: 'unknown',
      },
    ];
    expect(diagnosticsOf(worker, 'preset-unavailable')).toEqual(expected);

    await worker.send(unknown, render(4, 0));

    expect(diagnosticsOf(worker, 'preset-unavailable')).toEqual([...expected, ...expected]);
    expect(worker.sentMessages.filter((message) => message.type === 'frame-ready')).toHaveLength(4);
  });

  it('reports an invalid Pan & Zoom rectangle as invalid', async () => {
    const worker = start({ frameSource: smallPicture });
    const message = planOf(CROSSFADE, ZOOM_IN);
    const layer = message.plan.visual[1]!.layer as PhotoLayer;

    await worker.send(
      init,
      {
        type: 'plan',
        plan: {
          ...message.plan,
          visual: [
            {
              ...message.plan.visual[1]!,
              layer: {
                ...layer,
                panZoom: { presetId: ZOOM_IN, from: rectangle, to: { ...rectangle, width: 2 } },
              },
            },
          ],
        },
      },
      render(1, 500_000),
    );

    expect(diagnosticsOf(worker, 'preset-unavailable')).toEqual([
      {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: ZOOM_IN,
        slot: 'pan-zoom',
        reason: 'invalid',
      },
    ]);
  });

  it.each([65, 10_000])('cuts a preset ID of %i UTF-16 code units to 64', async (length) => {
    const worker = start({ frameSource: smallPicture });

    await worker.send(init, planOf('t'.repeat(length), CROSSFADE), render(1, 0));

    expect(
      diagnosticsOf(worker, 'preset-unavailable').map(
        (diagnostic) => 'presetId' in diagnostic && diagnostic.presetId,
      ),
    ).toEqual(['t'.repeat(64), CROSSFADE]);
  });

  it('draws a known first-clip transition with no diagnostic', async () => {
    const worker = start({ frameSource: smallPicture });

    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0), render(2, 1_000_000));

    expect(worker.take()).toEqual(['ready', 'frame-ready:1', 'frame-ready:2']);
    expect(worker.gpu.log).toContain('run-program');
  });

  it('tells a failed program once with its stage and a log cut to 512 units, and falls back to a cut', async () => {
    const worker = start({ frameSource: smallPicture });
    worker.gpu.state.programError = new ProgramError('link', 'e'.repeat(10_000));

    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0), render(2, 100_000));

    expect(diagnosticsOf(worker, 'preset-program-failed')).toEqual([
      {
        code: 'preset-program-failed',
        severity: 'error',
        presetId: CROSSFADE,
        stage: 'link',
        detail: 'e'.repeat(512),
      },
    ]);
    expect(programCreations(worker)).toBe(1);
    expect(worker.gpu.log).not.toContain('run-program');
    expect(worker.sentMessages.filter((message) => message.type === 'frame-ready')).toHaveLength(2);
  });

  it('forgets the programs on a loss and creates them again after the restoration', async () => {
    const worker = start({ frameSource: smallPicture });
    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0), render(2, 100_000));
    expect(programCreations(worker)).toBe(1);
    worker.take();

    worker.gpu.lose();
    worker.gpu.restore();
    await worker.send(render(3, 200_000), render(4, 300_000));

    expect(worker.take()).toEqual([
      'context-lost',
      'context-restored',
      'frame-ready:3',
      'frame-ready:4',
    ]);
    expect(programCreations(worker)).toBe(2);
    expect(worker.gpu.log).not.toContain('delete-program');
  });

  it('does not tell a program failure that the loss caused, and compiles again after the restoration', async () => {
    const worker = start({ frameSource: smallPicture });
    worker.gpu.state.loseDuringNext = 'create-program';
    worker.gpu.state.programError = new ProgramError('compile', 'lost');
    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0));
    worker.gpu.state.programError = undefined;

    worker.gpu.restore();
    await worker.send(render(2, 0));

    expect(worker.take()).toEqual([
      'ready',
      'context-lost',
      'frame-skipped:1:context-lost',
      'context-restored',
      'frame-ready:2',
    ]);
    expect(diagnosticsOf(worker, 'preset-program-failed')).toEqual([]);
    expect(programCreations(worker)).toBe(2);
    expect(worker.gpu.log).toContain('run-program');
  });

  it('tells a program failure that persists after the restoration, once, with its log', async () => {
    const worker = start({ frameSource: smallPicture });
    worker.gpu.state.loseDuringNext = 'create-program';
    worker.gpu.state.programError = new ProgramError('compile', 'bad');
    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0));

    worker.gpu.restore();
    await worker.send(render(2, 0), render(3, 0));

    expect(diagnosticsOf(worker, 'preset-program-failed')).toEqual([
      {
        code: 'preset-program-failed',
        severity: 'error',
        presetId: CROSSFADE,
        stage: 'compile',
        detail: 'bad',
      },
    ]);
    expect(programCreations(worker)).toBe(2);
    expect(worker.sentMessages.filter((m) => m.type === 'frame-ready')).toHaveLength(2);
  });

  it('tells a failed program again after a restoration', async () => {
    const worker = start({ frameSource: smallPicture });
    worker.gpu.state.programError = new ProgramError('compile', 'bad');
    await worker.send(init, planOf(CROSSFADE, ZOOM_IN), render(1, 0));

    worker.gpu.lose();
    worker.gpu.restore();
    await worker.send(render(2, 0), render(3, 0));

    expect(diagnosticsOf(worker, 'preset-program-failed')).toHaveLength(2);
    expect(programCreations(worker)).toBe(2);
  });
});
