import { asAssetId, asClipId } from '@moviemaker/core';
import type { ClipLayer, EditPlan, PhotoLayer, VideoLayer, VisualSegment } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { ProgramError } from '../backend/index';
import type { BackendLimits, BackendTexture, RenderBackend } from '../backend/index';
import type { FrameRenderer, FrameRendererResult, RenderedFrame } from '../index';
import type { EnginePort } from '../protocol/index';
import type { FrameRequest, FrameSource, SourceFrame } from '../source/index';
import { runEngineWorker } from '../worker/index';
import { createFrameRendererWith } from './frame-renderer';

const CROSSFADE = 'transition.blend.crossfade@1';
const ZOOM_IN = 'panzoom.zoom-in.center@1';
const FULL = { x: 0, y: 0, width: 1, height: 1 };
const HALF = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
const SIZE = { width: 64, height: 36 };
const FRAME_DURATION = 33_333;

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

// A GPU that logs what it is asked, keeps a canvas that is emptied in the next task, and counts its releases.
const makeGpu = (limits?: BackendLimits) => {
  const log: string[] = [];
  const live = new Set<BackendTexture>();
  const canvas: { picture: string | undefined } = { picture: undefined };
  const state = {
    lost: false,
    releases: 0,
    presents: 0,
    failNextClear: false,
    loseDuringNext: undefined as 'clear' | 'create-program' | undefined,
    loseAfterPresent: false,
    programError: undefined as ProgramError | undefined,
  };
  let programs = 0;
  const lostListeners: (() => void)[] = [];
  const backend: RenderBackend = {
    limits: limits ?? { maxTextureSize: 4096, maxViewportWidth: 4096, maxViewportHeight: 4096 },
    renderer: 'fake gpu',
    createTarget(width, height) {
      log.push('create');
      return { width, height };
    },
    deleteTarget: () => void log.push('delete'),
    createTexture(_frame, width, height) {
      log.push(`texture:${width}x${height}`);
      const texture = { width, height };
      live.add(texture);
      return texture;
    },
    deleteTexture(texture) {
      log.push('delete-texture');
      live.delete(texture);
    },
    createProgram() {
      log.push('create-program');
      if (state.loseDuringNext === 'create-program') {
        state.loseDuringNext = undefined;
        state.lost = true;
        throw new Error('context lost');
      }
      if (state.programError !== undefined) throw state.programError;
      return { id: ++programs };
    },
    deleteProgram: () => void log.push('delete-program'),
    runProgram: () => void log.push('run-program'),
    draw: (_target, draw) =>
      void log.push(
        `draw:${draw.image.width}x${draw.image.height}:${draw.filter}:${JSON.stringify(draw.destination)}:${JSON.stringify(draw.matrix)}`,
      ),
    readPixels(target) {
      log.push('read');
      return new Uint8Array(target.width * target.height * 4);
    },
    clear(_target, color) {
      log.push(`clear:${color.red},${color.green},${color.blue},${color.alpha}`);
      if (state.loseDuringNext === 'clear') {
        state.loseDuringNext = undefined;
        state.lost = true;
        throw new Error('context lost');
      }
      if (state.failNextClear) {
        state.failNextClear = false;
        throw new Error('clear failed');
      }
    },
    present() {
      log.push('present');
      canvas.picture = `picture-${++state.presents}`;
      // A real canvas keeps no picture after the task.
      setTimeout(() => {
        canvas.picture = undefined;
      }, 0);
      if (state.loseAfterPresent) state.lost = true;
    },
    setCanvasSize: (width, height) => void log.push(`canvas-size:${width}x${height}`),
    isContextLost: () => state.lost,
    onContextLost: (listener) => void lostListeners.push(() => listener({ preventDefault() {} })),
    onContextRestored: () => undefined,
    loseContext() {
      state.releases++;
      state.lost = true;
      for (const listener of lostListeners) listener();
      return true;
    },
    restoreContext: () => undefined,
  };
  return { backend, canvas, log, live, state };
};

interface FakeFrame {
  readonly picture: string | undefined;
  readonly timestamp: number;
  readonly duration: number;
  closes: number;
  close(): void;
}

interface RigOptions {
  limits?: BackendLimits;
  noWebGl2?: boolean;
  /** Frame requests wait until `rig.open()`. */
  hold?: boolean;
  /** Sources that answer no frame. */
  gone?: readonly string[];
}

const makeRig = (options: RigOptions = {}) => {
  const gpu = makeGpu(options.limits);
  const frames: FakeFrame[] = [];
  const requests: FrameRequest[] = [];
  const hooks = {
    makeFrameThrows: false,
    onMakeFrame: undefined as (() => void) | undefined,
  };
  let open: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => (open = resolve));
  const frameSource: FrameSource = {
    async frame(request) {
      requests.push(request);
      if (options.hold) await gate;
      if (options.gone?.includes(request.media.source)) return undefined;
      const frame =
        request.kind === 'photo'
          ? { width: 4, height: 3, close: () => undefined }
          : { displayWidth: 4, displayHeight: 3, rotation: 0, flip: false, close: () => undefined };
      return frame as unknown as SourceFrame;
    },
  };
  const internals = {
    createCanvas: () => gpu.canvas as unknown as OffscreenCanvas,
    createBackend: () => (options.noWebGl2 ? undefined : gpu.backend),
    makeFrame(_canvas: OffscreenCanvas, init: { timestamp: number; duration: number }) {
      if (hooks.makeFrameThrows) throw new Error('cannot make frame');
      hooks.onMakeFrame?.();
      const frame: FakeFrame = {
        picture: gpu.canvas.picture,
        timestamp: init.timestamp,
        duration: init.duration,
        closes: 0,
        close() {
          this.closes++;
        },
      };
      frames.push(frame);
      return frame as unknown as VideoFrame;
    },
  };
  return { gpu, frames, requests, hooks, frameSource, internals, open: () => open() };
};

type Rig = ReturnType<typeof makeRig>;

const create = (rig: Rig, size = SIZE): FrameRendererResult =>
  createFrameRendererWith({ ...size, frameSource: rig.frameSource }, rig.internals);

const start = (rig: Rig, plan?: EditPlan): FrameRenderer => {
  const result = create(rig);
  if (!result.ok) throw new Error(`the renderer was not made: ${result.diagnostic.code}`);
  if (plan !== undefined) result.renderer.setPlan(plan);
  return result.renderer;
};

const drawn = (result: RenderedFrame) => {
  if (result.status !== 'drawn') throw new Error(`expected a drawn frame, got ${result.status}`);
  return { frame: result.frame as unknown as FakeFrame, problems: result.problems };
};

const photo = (name: string, extra: Partial<PhotoLayer> = {}): PhotoLayer => ({
  kind: 'photo',
  clipId: asClipId(`clip-${name}`),
  start: 0,
  end: 2_000_000,
  effects: [],
  assetId: asAssetId(`asset-${name}`),
  fingerprint: `fp1-1-${name}`,
  media: { variant: 'original', source: `fixture:${name}` },
  orientation: 1,
  rotation: 0,
  fit: 'fit',
  ...extra,
});

const video = (name: string): VideoLayer => ({
  kind: 'video',
  clipId: asClipId(`clip-${name}`),
  start: 0,
  end: 2_000_000,
  effects: [],
  assetId: asAssetId(`asset-${name}`),
  fingerprint: `fp1-1-${name}`,
  media: { variant: 'original', source: `fixture:${name}` },
  mapping: { in: 0, out: 2_000_000, speed: 1 },
  sourceRotation: 0,
  rotation: 0,
  fit: 'fit',
});

const missing = (name: string): ClipLayer => ({
  kind: 'missing',
  clipId: asClipId(`clip-${name}`),
  start: 0,
  end: 2_000_000,
  effects: [],
  assetId: asAssetId(`asset-${name}`),
});

const segment = (
  start: number,
  end: number,
  layer: ClipLayer,
  transition?: { outgoing: ClipLayer | { kind: 'background' }; presetId?: string },
): VisualSegment => ({
  start,
  end,
  layer,
  ...(transition === undefined
    ? {}
    : {
        transition: {
          preset: { id: transition.presetId ?? CROSSFADE },
          start,
          end,
          outgoing: transition.outgoing,
        },
      }),
  captions: [],
});

const planOf = (visual: VisualSegment[]): EditPlan => ({
  mode: 'preview',
  duration: visual.length === 0 ? 0 : visual[visual.length - 1]!.end,
  canvas: { aspect: { w: 16, h: 9 }, background: 'white' },
  visual,
  audio: [],
  diagnostics: [],
});

const onePhoto = (extra: Partial<PhotoLayer> = {}) =>
  planOf([segment(0, 2_000_000, photo('landscape', extra))]);

describe('the preview picture (FR1)', () => {
  // The engine worker's capture over its own fake GPU, with the same frame source.
  const viaWorker = async (plan: EditPlan, t: number): Promise<string[]> => {
    const rig = makeRig();
    let deliver: (event: { data: unknown }) => void = () => undefined;
    const port: EnginePort = {
      postMessage: () => undefined,
      addEventListener: (_type, listener) => {
        deliver = listener;
      },
    };
    runEngineWorker(
      port,
      { allowFrameCapture: true, frameSource: rig.frameSource },
      () => rig.gpu.backend,
    );
    const messages = [
      { type: 'init', canvas: {}, ...SIZE },
      { type: 'plan', plan },
      { type: 'capture', requestId: 1, t },
    ];
    for (const data of messages) {
      deliver({ data });
      await nextTask();
      await nextTask();
    }
    return rig.gpu.log;
  };

  it.each([
    [
      'a photo with Pan & Zoom',
      planOf([
        segment(
          0,
          2_000_000,
          photo('landscape', { panZoom: { presetId: ZOOM_IN, from: FULL, to: HALF } }),
        ),
      ]),
      1_000_000,
    ],
    [
      'the middle of a crossfade',
      planOf([
        segment(1_000_000, 2_000_000, photo('portrait', { start: 1_000_000 }), {
          outgoing: photo('landscape'),
        }),
      ]),
      1_500_000,
    ],
    ['a video', planOf([segment(0, 2_000_000, video('clip'))]), 1_000_000],
    ['a missing layer', planOf([segment(0, 2_000_000, missing('lost'))]), 500_000],
  ])(
    'draws %s with the calls of the worker capture, but its readPixels',
    async (_label, plan, t) => {
      const expected = (await viaWorker(plan, t)).filter((entry) => entry !== 'read');
      const rig = makeRig();
      const renderer = start(rig, plan);

      const result = drawn(await renderer.render(t, FRAME_DURATION));

      expect(expected.length).toBeGreaterThan(2);
      expect(rig.gpu.log).toEqual(expected);
      expect(result.problems).toEqual([]);
    },
  );
});

describe('the frame is made at once (FR2)', () => {
  it('shows the drawn picture although the canvas is empty in the next task', async () => {
    const rig = makeRig();
    const renderer = start(rig, onePhoto());

    const first = drawn(await renderer.render(0, FRAME_DURATION));
    await nextTask();
    const second = drawn(await renderer.render(FRAME_DURATION, FRAME_DURATION));

    expect(rig.gpu.canvas.picture).toBe('picture-2');
    expect([first.frame.picture, second.frame.picture]).toEqual(['picture-1', 'picture-2']);
  });

  it('gives the frame the time asked and the duration asked, in microseconds', async () => {
    const rig = makeRig();
    const renderer = start(rig, onePhoto());

    const result = drawn(await renderer.render(1_234_567, 41_667));

    expect([result.frame.timestamp, result.frame.duration]).toEqual([1_234_567, 41_667]);
  });
});

describe('problems, once per plan (FR3)', () => {
  const unavailablePhoto = onePhoto({ media: { variant: 'original', source: 'fixture:gone' } });
  const unknownPanZoom = onePhoto({
    panZoom: { presetId: 'panzoom.zoom-in.nowhere@1', from: FULL, to: HALF },
  });
  const failedProgram = planOf([
    segment(0, 2_000_000, photo('landscape'), { outgoing: { kind: 'background' } }),
  ]);

  it.each([
    [
      'source-unavailable',
      unavailablePhoto,
      {
        code: 'source-unavailable',
        severity: 'warning',
        assetId: 'asset-landscape',
        reason: 'none',
      },
    ],
    [
      'preset-unavailable',
      unknownPanZoom,
      {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'panzoom.zoom-in.nowhere@1',
        slot: 'pan-zoom',
        reason: 'unknown',
      },
    ],
    [
      'preset-program-failed',
      failedProgram,
      {
        code: 'preset-program-failed',
        severity: 'error',
        presetId: CROSSFADE,
        stage: 'compile',
        detail: 'unexpected token',
      },
    ],
  ])(
    'lists %s by the first of three frames only, and again after setPlan',
    async (_code, plan, problem) => {
      const rig = makeRig({ gone: ['fixture:gone'] });
      rig.gpu.state.programError = new ProgramError('compile', 'unexpected token');
      const renderer = start(rig, plan);

      const first = [];
      for (const t of [0, 100_000, 200_000]) {
        first.push(drawn(await renderer.render(t, FRAME_DURATION)).problems);
      }
      renderer.setPlan(plan);
      const again = drawn(await renderer.render(300_000, FRAME_DURATION)).problems;

      expect(first).toEqual([[problem], [], []]);
      expect(again).toEqual([problem]);
    },
  );

  it('lists nothing for a missing layer', async () => {
    const rig = makeRig();
    const renderer = start(rig, planOf([segment(0, 2_000_000, missing('lost'))]));

    const result = drawn(await renderer.render(0, FRAME_DURATION));

    expect(result.problems).toEqual([]);
    expect(rig.requests).toEqual([]);
  });

  it('lists the problems of one frame together, in the order met', async () => {
    const rig = makeRig({ gone: ['fixture:gone'] });
    const layer = photo('landscape', {
      panZoom: { presetId: 'panzoom.zoom-in.nowhere@1', from: FULL, to: HALF },
    });
    const renderer = start(
      rig,
      planOf([segment(0, 2_000_000, layer, { outgoing: photo('gone') })]),
    );

    const result = drawn(await renderer.render(0, FRAME_DURATION));

    expect(result.problems.map((problem) => problem.code)).toEqual([
      'source-unavailable',
      'preset-unavailable',
    ]);
  });
});

describe('few photos in memory (FR4)', () => {
  // Ten photos; each after the first fades in over 500 ms from the one before.
  const SECOND = 1_000_000;
  const tenPhotos = () => {
    const visual: VisualSegment[] = [];
    for (let index = 0; index < 10; index++) {
      const layer = photo(`photo-${index}`, { start: index * SECOND, end: (index + 1) * SECOND });
      if (index === 0) {
        visual.push(segment(0, SECOND, layer));
        continue;
      }
      const outgoing = photo(`photo-${index - 1}`, {
        start: (index - 1) * SECOND,
        end: index * SECOND,
      });
      visual.push(segment(index * SECOND, index * SECOND + 500_000, layer, { outgoing }));
      visual.push(segment(index * SECOND + 500_000, (index + 1) * SECOND, layer));
    }
    return planOf(visual);
  };

  it('keeps one photo texture outside a transition and two inside one, at every frame', async () => {
    const rig = makeRig();
    const plan = tenPhotos();
    const renderer = start(rig, plan);
    const seen: number[] = [];
    const expected: number[] = [];

    for (let t = 0; t < 10 * SECOND; t += 100_000) {
      drawn(await renderer.render(t, FRAME_DURATION));
      seen.push(rig.gpu.live.size);
      const inTransition = plan.visual.some(
        (entry) => entry.transition !== undefined && entry.start <= t && t < entry.end,
      );
      expected.push(inTransition ? 2 : 1);
    }

    expect(seen).toEqual(expected);
  });

  it('does not list a problem met in segment 1 again when its asset returns in segment 3', async () => {
    const rig = makeRig({ gone: ['fixture:gone'] });
    const gone = photo('gone');
    const plan = planOf([
      segment(0, 1_000_000, gone),
      segment(1_000_000, 2_000_000, photo('other')),
      segment(2_000_000, 3_000_000, gone),
    ]);
    const renderer = start(rig, plan);

    const answers = [];
    for (const t of [0, 1_000_000, 2_000_000]) {
      answers.push(drawn(await renderer.render(t, FRAME_DURATION)).problems.length);
    }

    expect(answers).toEqual([1, 0, 0]);
    expect(rig.requests.map((request) => request.media.source)).toEqual([
      'fixture:gone',
      'fixture:other',
      'fixture:gone',
    ]);
  });
});

describe('a lost context (FR5)', () => {
  const crossfadePlan = () =>
    planOf([segment(0, 2_000_000, photo('landscape'), { outgoing: { kind: 'background' } })]);

  it.each([
    [
      'before the drawing',
      (rig: Rig) => {
        rig.gpu.state.lost = true;
      },
      onePhoto,
    ],
    [
      'in clear',
      (rig: Rig) => {
        rig.gpu.state.loseDuringNext = 'clear';
      },
      onePhoto,
    ],
    [
      'in create-program',
      (rig: Rig) => {
        rig.gpu.state.loseDuringNext = 'create-program';
      },
      crossfadePlan,
    ],
    [
      'after the last call, when the frame was made',
      (rig: Rig) => {
        rig.gpu.state.loseAfterPresent = true;
      },
      onePhoto,
    ],
  ])(
    'answers context-lost, closes a frame it made, and answers so again, %s',
    async (_when, lose, plan) => {
      const rig = makeRig();
      const renderer = start(rig, plan());
      lose(rig);

      const answers = [];
      for (const t of [0, 100_000, 200_000]) answers.push(await renderer.render(t, FRAME_DURATION));
      const callsAfterFirst = rig.gpu.log.length;
      // A context the browser gave back is not used again (Q5.99 (a)).
      rig.gpu.state.lost = false;
      answers.push(await renderer.render(300_000, FRAME_DURATION));

      expect(answers).toEqual([
        { status: 'context-lost' },
        { status: 'context-lost' },
        { status: 'context-lost' },
        { status: 'context-lost' },
      ]);
      expect(rig.frames.map((frame) => frame.closes)).toEqual(rig.frames.map(() => 1));
      expect(rig.gpu.log).toHaveLength(callsAfterFirst);
    },
  );
});

describe('a throw is an answer (FR6)', () => {
  it('answers failed with the text when a backend call throws, and works again, with the problem it met', async () => {
    const rig = makeRig({ gone: ['fixture:gone'] });
    const gone = onePhoto({ media: { variant: 'original', source: 'fixture:gone' } });
    const renderer = start(rig, gone);
    rig.gpu.state.failNextClear = true;

    const failed = await renderer.render(0, FRAME_DURATION);
    const next = drawn(await renderer.render(100_000, FRAME_DURATION));

    expect(failed).toEqual({ status: 'failed', detail: 'clear failed' });
    expect(next.frame.timestamp).toBe(100_000);
    expect(next.problems.map((problem) => problem.code)).toEqual(['source-unavailable']);
  });

  it('answers failed with the text when the frame cannot be made, and works again', async () => {
    const rig = makeRig({ gone: ['fixture:gone'] });
    const gone = onePhoto({ media: { variant: 'original', source: 'fixture:gone' } });
    const renderer = start(rig, gone);
    rig.hooks.makeFrameThrows = true;

    const failed = await renderer.render(0, FRAME_DURATION);
    rig.hooks.makeFrameThrows = false;
    renderer.setPlan(onePhoto());
    const next = drawn(await renderer.render(100_000, FRAME_DURATION));

    expect(failed).toEqual({ status: 'failed', detail: 'cannot make frame' });
    expect(next.frame.timestamp).toBe(100_000);
    expect(next.problems).toEqual([]);
  });
});

describe('misuse rejects (FR7)', () => {
  it.each([
    ['no plan', 'no plan', true],
    ['a call before the last one settled', 'early', true],
    ['a call after dispose', 'disposed', false],
    ['t of -1', 'negative t', true],
    ['t of 0.5', 'fractional t', true],
    ['a duration of 0', 'zero duration', true],
    ['a duration of 0.5', 'fractional duration', true],
  ])('rejects %s with no backend call; usable afterwards: %s', async (_label, kind, usable) => {
    const rig = makeRig({ hold: kind === 'early' });
    const renderer = start(rig, kind === 'no plan' ? undefined : onePhoto());
    let first: Promise<RenderedFrame> | undefined;
    if (kind === 'early') first = renderer.render(0, FRAME_DURATION);
    if (kind === 'disposed') renderer.dispose();
    const before = [...rig.gpu.log];
    const misuse: Record<string, () => Promise<RenderedFrame>> = {
      'no plan': () => renderer.render(0, FRAME_DURATION),
      early: () => renderer.render(100_000, FRAME_DURATION),
      disposed: () => renderer.render(0, FRAME_DURATION),
      'negative t': () => renderer.render(-1, FRAME_DURATION),
      'fractional t': () => renderer.render(0.5, FRAME_DURATION),
      'zero duration': () => renderer.render(0, 0),
      'fractional duration': () => renderer.render(0, 0.5),
    };

    await expect(misuse[kind]!()).rejects.toThrow();

    expect(rig.gpu.log).toEqual(before);
    if (first !== undefined) {
      rig.open();
      expect(drawn(await first).frame.timestamp).toBe(0);
    }
    if (kind === 'no plan') renderer.setPlan(onePhoto());
    if (usable) expect(drawn(await renderer.render(0, FRAME_DURATION)).frame.timestamp).toBe(0);
    else await expect(renderer.render(0, FRAME_DURATION)).rejects.toThrow();
  });
});

describe('dispose (FR8)', () => {
  it('releases the context once when idle', () => {
    const rig = makeRig();
    const renderer = start(rig, onePhoto());

    renderer.dispose();

    expect(rig.gpu.state.releases).toBe(1);
  });

  it('closes the frame a render under way made and answers failed, with one release', async () => {
    const rig = makeRig();
    const renderer = start(rig, onePhoto());
    rig.hooks.onMakeFrame = () => renderer.dispose();

    const result = await renderer.render(0, FRAME_DURATION);

    expect(result).toEqual({ status: 'failed', detail: 'the frame renderer was disposed' });
    expect(rig.frames.map((frame) => frame.closes)).toEqual([1]);
    expect(rig.gpu.state.releases).toBe(1);
  });

  it('releases once for two calls, and a render waiting for a picture answers failed', async () => {
    const rig = makeRig({ hold: true });
    const renderer = start(rig, onePhoto());
    const waiting = renderer.render(0, FRAME_DURATION);

    renderer.dispose();
    renderer.dispose();
    rig.open();

    expect(await waiting).toEqual({ status: 'failed', detail: 'the frame renderer was disposed' });
    expect(rig.frames).toEqual([]);
    expect(rig.gpu.state.releases).toBe(1);
  });
});

describe('creation (FR9)', () => {
  it('answers webgl2-unavailable and opens no context', () => {
    const rig = makeRig({ noWebGl2: true });

    const result = create(rig);

    expect(result).toEqual({
      ok: false,
      diagnostic: { code: 'webgl2-unavailable', severity: 'error' },
    });
    expect(rig.gpu.state.releases).toBe(0);
  });

  it('answers invalid-size for a size above the limit, with that limit, and releases the context', () => {
    const rig = makeRig({
      limits: { maxTextureSize: 8192, maxViewportWidth: 4096, maxViewportHeight: 2048 },
    });

    const result = create(rig, { width: 3000, height: 3000 });

    expect(result).toEqual({
      ok: false,
      diagnostic: {
        code: 'invalid-size',
        severity: 'error',
        width: 3000,
        height: 3000,
        maximum: 2048,
      },
    });
    expect(rig.gpu.state.releases).toBe(1);
    expect(rig.gpu.log).toEqual([]);
  });

  it.each([
    ['0', 0, 36],
    ['-2', 64, -2],
    ['1.5', 1.5, 36],
    ['NaN', 64, Number.NaN],
  ])('throws RangeError for a size of %s and makes nothing', (_label, width, height) => {
    const rig = makeRig();
    let canvases = 0;
    const internals = {
      ...rig.internals,
      createCanvas: () => {
        canvases++;
        return rig.internals.createCanvas();
      },
    };

    expect(() =>
      createFrameRendererWith({ width, height, frameSource: rig.frameSource }, internals),
    ).toThrow(RangeError);
    expect(canvases).toBe(0);
  });
});
