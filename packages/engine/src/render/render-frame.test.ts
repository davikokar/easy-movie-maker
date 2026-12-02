import { asAssetId, asClipId, toSourceTime } from '@moviemaker/core';
import type {
  ClipLayer,
  EditPlan,
  MediaFit,
  PanZoomLayer,
  PhotoLayer,
  Rotation,
  VisualSegment,
} from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { ProgramError } from '../backend/index';
import type {
  BackendProgram,
  BackendTarget,
  BackendTexture,
  ImageDraw,
  ProgramRun,
  RenderBackend,
  Rgba,
} from '../backend/index';
import { orientedSize, rotationOrientation, uploadToTargetMatrix } from '../passes/index';
import { PRESET_PROGRAMS } from '../presets/index';
import { createSourceTextures } from '../source/index';
import type { SourceFrame, UnavailableReason } from '../source/index';
import { createRenderTarget, renderFrame } from './index';
import type { PresetUnavailable } from './index';

type Call =
  | { call: 'create'; target: BackendTarget }
  | { call: 'delete'; target: BackendTarget }
  | { call: 'clear'; target: BackendTarget; color: Rgba }
  | { call: 'draw'; target: BackendTarget; draw: ImageDraw }
  | { call: 'create-program'; program: BackendProgram; fragment: string }
  | { call: 'delete-program'; program: BackendProgram }
  | { call: 'run-program'; target: BackendTarget; run: ProgramRun }
  | { call: 'present'; target: BackendTarget }
  | { call: 'read'; target: BackendTarget }
  | { call: 'canvas-size'; width: number; height: number }
  | { call: 'texture'; texture: BackendTexture }
  | { call: 'delete-texture'; texture: BackendTexture }
  | { call: 'request'; kind: string; source: string; sourceTime?: number }
  | { call: 'close' };

const bitmap = (width: number, height: number, calls: Call[]): SourceFrame =>
  ({ width, height, close: () => void calls.push({ call: 'close' }) }) as unknown as SourceFrame;
const videoFrame = (width: number, height: number, calls: Call[]): SourceFrame =>
  ({
    displayWidth: width,
    displayHeight: height,
    rotation: 0,
    flip: false,
    close: () => void calls.push({ call: 'close' }),
  }) as unknown as SourceFrame;

interface RigOptions {
  failOn?: 'clear' | 'present' | 'second-create' | 'texture' | 'draw' | 'run-program' | 'read';
  /** The 1-based index of the only `draw` call that throws. */
  failOnDraw?: number;
  /** Source requests are made at once but resolve only after `open()`. */
  hold?: boolean;
  /** A source that rejects, resolves nothing, or yields a bad frame; others give 120x80 or 81x121 pictures. */
  sources?: Record<string, 'reject' | 'none' | 'zero-size'>;
  limit?: number;
  /** Every `createProgram` throws it, after logging the attempt. */
  programError?: ProgramError;
}

// A backend, a frame source, and the textures between them, all logging into one list of calls.
const makeRig = (options: RigOptions = {}) => {
  const calls: Call[] = [];
  const reports: [string, UnavailableReason][] = [];
  let created = 0;
  let programs = 0;
  let draws = 0;
  let open: () => void = () => undefined;
  const gate = options.hold ? new Promise<void>((resolve) => (open = resolve)) : undefined;
  const limit = options.limit ?? 4096;
  const backend: RenderBackend = {
    limits: { maxTextureSize: limit, maxViewportWidth: limit, maxViewportHeight: limit },
    renderer: 'fake',
    createTarget(width, height) {
      if (options.failOn === 'second-create' && created++ >= 1) throw new Error('out of memory');
      const target = { width, height };
      calls.push({ call: 'create', target });
      return target;
    },
    deleteTarget: (target) => void calls.push({ call: 'delete', target }),
    clear(target, color) {
      if (options.failOn === 'clear') throw new Error('clear failed');
      calls.push({ call: 'clear', target, color });
    },
    createTexture(frame, width, height) {
      if (options.failOn === 'texture') throw new Error('texture failed');
      const texture = { width, height };
      calls.push({ call: 'texture', texture });
      void frame;
      return texture;
    },
    deleteTexture: (texture) => void calls.push({ call: 'delete-texture', texture }),
    draw(target, draw) {
      if (options.failOn === 'draw' || options.failOnDraw === ++draws) {
        throw new Error('draw failed');
      }
      calls.push({ call: 'draw', target, draw });
    },
    createProgram(fragment) {
      const program = { id: ++programs };
      calls.push({ call: 'create-program', program, fragment });
      if (options.programError !== undefined) throw options.programError;
      return program;
    },
    deleteProgram: (program) => void calls.push({ call: 'delete-program', program }),
    runProgram(target, run) {
      if (options.failOn === 'run-program') throw new Error('run failed');
      calls.push({ call: 'run-program', target, run });
    },
    readPixels(target) {
      if (options.failOn === 'read') throw new Error('read failed');
      calls.push({ call: 'read', target });
      return new Uint8Array([target.width, target.height]);
    },
    present(target) {
      if (options.failOn === 'present') throw new Error('present failed');
      calls.push({ call: 'present', target });
    },
    setCanvasSize: (width, height) => void calls.push({ call: 'canvas-size', width, height }),
    isContextLost: () => false,
    onContextLost: () => undefined,
    onContextRestored: () => undefined,
    loseContext: () => false,
    restoreContext: () => undefined,
  };
  const sources = createSourceTextures(
    backend,
    {
      async frame(request) {
        calls.push({
          call: 'request',
          kind: request.kind,
          source: request.media.source,
          ...(request.kind === 'video' ? { sourceTime: request.sourceTime } : {}),
        });
        await gate;
        const mode = options.sources?.[request.media.source];
        if (mode === 'reject') throw new Error('decode failed');
        if (mode === 'none') return undefined;
        if (mode === 'zero-size') return bitmap(0, 0, calls);
        if (request.kind === 'video') return videoFrame(120, 80, calls);
        return request.media.source.includes('portrait')
          ? bitmap(81, 121, calls)
          : bitmap(120, 80, calls);
      },
    },
    (assetId, reason) => void reports.push([assetId, reason]),
  );
  return { backend, calls, sources, reports, open: () => open() };
};

const fingerprint = 'fp1-1-x';
const photo = (
  source: string,
  options: {
    start?: number;
    end?: number;
    rotation?: Rotation;
    fit?: MediaFit;
    orientation?: 1 | 6;
    panZoom?: PanZoomLayer;
  } = {},
): PhotoLayer => ({
  kind: 'photo',
  clipId: asClipId(`clip-${source}`),
  start: options.start ?? 0,
  end: options.end ?? 1_000_000,
  effects: [],
  assetId: asAssetId(`asset-${source}`),
  fingerprint: `${fingerprint}-${source}`,
  media: { variant: 'original', source },
  orientation: options.orientation ?? 1,
  rotation: options.rotation ?? 0,
  fit: options.fit ?? 'fit',
  ...(options.panZoom === undefined ? {} : { panZoom: options.panZoom }),
});

// Consecutive layers of one second each.
const planOf = (
  background: 'black' | 'white',
  layers: ClipLayer[] = [],
  overrides: Partial<EditPlan> = {},
): EditPlan => ({
  mode: 'preview',
  duration: layers.reduce((end, layer) => Math.max(end, layer.end), 0),
  canvas: { aspect: { w: 16, h: 9 }, background },
  visual: layers.map((layer) => ({ start: layer.start, end: layer.end, layer, captions: [] })),
  audio: [],
  diagnostics: [],
  ...overrides,
});

const BLACK: Rgba = { red: 0, green: 0, blue: 0, alpha: 1 };
const WHITE: Rgba = { red: 1, green: 1, blue: 1, alpha: 1 };

const only = <K extends Call['call']>(calls: Call[], kind: K) =>
  calls.filter((entry): entry is Extract<Call, { call: K }> => entry.call === kind);

// What a frame did, in order, without target and texture bookkeeping.
const sequence = (calls: Call[]): string[] =>
  calls.flatMap((entry): string[] => {
    switch (entry.call) {
      case 'request':
        return [`request:${entry.kind}:${entry.source}`];
      case 'texture':
        return [`texture:${entry.texture.width}x${entry.texture.height}`];
      case 'close':
        return ['close'];
      case 'draw':
        return [
          `draw:${entry.target.width}x${entry.target.height}<-${entry.draw.image.width}x${entry.draw.image.height}:${entry.draw.filter}:${entry.draw.blend ? 'blend' : 'copy'}`,
        ];
      case 'clear':
        return [`clear:${entry.color.red}`];
      case 'present':
        return ['present'];
      case 'read':
        return ['read'];
      case 'delete-texture':
        return ['delete-texture'];
      case 'create-program':
        return ['create-program'];
      case 'run-program':
        return ['run-program'];
      default:
        return [];
    }
  });

describe('renderFrame (B4)', () => {
  it.each([
    ['black', BLACK],
    ['white', WHITE],
  ] as const)(
    'clears a pooled target to the %s background and then presents it',
    async (background, color) => {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(planOf(background), 0, target, sources);

      const created = only(calls, 'create').map((entry) => entry.target);
      const cleared = only(calls, 'clear');
      const presented = only(calls, 'present');
      expect(cleared).toHaveLength(1);
      expect(cleared[0]?.color).toEqual(color);
      expect(created).toContain(cleared[0]?.target);
      expect(presented.map((entry) => entry.target)).toEqual([cleared[0]?.target]);
      expect(calls.indexOf(cleared[0]!)).toBeLessThan(calls.indexOf(presented[0]!));
    },
  );

  it('releases the targets it acquired and keeps them for the next frame', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('black'), 0, target, sources);
    await renderFrame(planOf('black'), 1_000_000, target, sources);

    expect(target.pool.handedOut).toBe(0);
    expect(target.pool.count).toBe(1);
    expect(only(calls, 'create')).toHaveLength(1);
  });

  it.each(['clear', 'present', 'second-create', 'texture', 'draw'] as const)(
    'releases every target and texture and closes the frame when the backend throws in %s (R4)',
    async (failOn) => {
      const { backend, calls, sources } = makeRig({ failOn });
      const target = createRenderTarget(backend, 640, 360);
      const plan = planOf('black', [photo('fixture:landscape')]);
      calls.length = 0;

      await expect(renderFrame(plan, 0, target, sources)).rejects.toThrow(/failed|memory/);

      expect(target.pool.handedOut).toBe(0);
      expect(only(calls, 'close')).toHaveLength(1);
      expect(only(calls, 'texture').length - only(calls, 'delete-texture').length).toBe(
        // The kept photo texture belongs to the plan, not to this frame.
        failOn === 'texture' ? 0 : 1,
      );
    },
  );

  it.each([
    ['negative', -1],
    ['fractional', 0.5],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['unsafe', 2 ** 53],
  ])('rejects a %s time without a backend call', async (_label, t) => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    calls.length = 0;

    await expect(renderFrame(planOf('black'), t, target, sources)).rejects.toThrow(RangeError);

    expect(calls).toEqual([]);
  });
});

describe('the segment at t (R1)', () => {
  const plan = planOf('black', [
    photo('fixture:first', { start: 0, end: 1_000_000 }),
    photo('fixture:second', { start: 1_000_000, end: 2_000_000 }),
  ]);

  it.each([
    ['the first microsecond', 0, 'fixture:first'],
    ['the last microsecond of the first segment', 999_999, 'fixture:first'],
    ['the first microsecond of the second segment', 1_000_000, 'fixture:second'],
    ['the last microsecond of the movie', 1_999_999, 'fixture:second'],
  ])('draws the layer of the segment at %s', async (_label, t, source) => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(plan, t, target, sources);

    expect(sequence(calls).filter((entry) => entry.startsWith('request'))).toEqual([
      `request:photo:${source}`,
    ]);
  });

  it.each([
    ['at the duration', 2_000_000],
    ['beyond the duration', 9_000_000],
  ])('draws the background alone %s, with no request', async (_label, t) => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(plan, t, target, sources);

    expect(sequence(calls)).toEqual(['clear:0', 'present']);
  });

  it('draws the background alone for an empty plan', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('white'), 0, target, sources);

    expect(only(calls, 'clear').map((entry) => entry.color)).toEqual([WHITE]);
  });

  it('requests the incoming and then the outgoing source of a transition between two clips', async () => {
    const incoming = photo('fixture:incoming');
    const outgoing = photo('fixture:outgoing');
    const base = planOf('black', [incoming]);
    const withTransition: EditPlan = {
      ...base,
      visual: [
        {
          ...base.visual[0]!,
          transition: {
            preset: { id: 'transition.blend.crossfade@1' },
            start: 0,
            end: 500_000,
            outgoing,
          },
        },
      ],
    };
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(withTransition, 0, target, sources);

    expect(sequence(calls).filter((entry) => entry.startsWith('request'))).toEqual([
      'request:photo:fixture:incoming',
      'request:photo:fixture:outgoing',
    ]);
  });
});

describe('a photo layer (O4, F4, R3, R7)', () => {
  it('makes its calls in order: request, upload, close, orientation, clear, fit, present', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    calls.length = 0;

    await renderFrame(planOf('black', [photo('fixture:landscape')]), 0, target, sources);

    expect(sequence(calls)).toEqual([
      'request:photo:fixture:landscape',
      'texture:120x80',
      'close',
      'draw:120x80<-120x80:nearest:copy',
      'clear:0',
      'draw:640x360<-120x80:linear:blend',
      'present',
    ]);
  });

  it('draws the orientation with the flipping matrix at the oriented size, then fits the whole picture', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('black', [photo('fixture:landscape')]), 0, target, sources);

    const [orientation, fit] = only(calls, 'draw');
    expect(orientation?.draw.matrix).toEqual(uploadToTargetMatrix(rotationOrientation(0)));
    expect(orientation?.draw.destination).toEqual({ x: 0, y: 0, width: 120, height: 80 });
    expect(fit?.draw.destination).toEqual({ x: 50, y: 0, width: 540, height: 360 });
    expect(fit?.draw.matrix).toEqual([1, 0, 0, 1, 0, 0]);
    expect(fit?.target).toBe(only(calls, 'present')[0]?.target);
    expect(fit?.draw.image).toBe(orientation?.target);
  });

  it.each([
    [0, 120, 80],
    [90, 80, 120],
    [180, 120, 80],
    [270, 80, 120],
  ] as const)(
    'a rotation of %i draws the oriented target of %ix%i',
    async (rotation, width, height) => {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(
        planOf('black', [photo('fixture:landscape', { rotation })]),
        0,
        target,
        sources,
      );

      const [orientation, fit] = only(calls, 'draw');
      expect(orientation?.target).toEqual({ width, height });
      expect(orientation?.draw.matrix).toEqual(uploadToTargetMatrix(rotationOrientation(rotation)));
      expect(fit?.draw.image).toEqual({ width, height });
      expect(orientedSize(rotationOrientation(rotation), 120, 80)).toEqual({ width, height });
    },
  );

  it('makes the same backend calls for a plan orientation of 6 as for 1 (R7, Q2.13)', async () => {
    const run = async (orientation: 1 | 6) => {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);
      calls.length = 0;
      await renderFrame(
        planOf('black', [photo('fixture:landscape', { orientation })]),
        0,
        target,
        sources,
      );
      return calls.map((entry) =>
        entry.call === 'draw'
          ? { ...entry, target: undefined, draw: { ...entry.draw, image: undefined } }
          : entry.call,
      );
    };

    expect(await run(6)).toEqual(await run(1));
  });

  it.each([
    ['black', BLACK],
    ['white', WHITE],
  ] as const)(
    'clears the output to the project background, %s, before a fit draws the bars (Q2.14)',
    async (background, color) => {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(
        planOf(background, [photo('fixture:portrait', { fit: 'fit' })]),
        0,
        target,
        sources,
      );

      const [cleared] = only(calls, 'clear');
      expect(cleared?.color).toEqual(color);
      expect(cleared?.target).toBe(only(calls, 'present')[0]?.target);
    },
  );

  it('draws a fill over the whole output with the cropped matrix', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 480);

    await renderFrame(
      planOf('black', [photo('fixture:landscape', { fit: 'fill' })]),
      0,
      target,
      sources,
    );

    const fit = only(calls, 'draw')[1]!;
    expect(fit.draw.destination).toEqual({ x: 0, y: 0, width: 640, height: 480 });
    expect(fit.draw.matrix[0]).toBeCloseTo(320 / 3 / 120, 9);
    expect(fit.draw.matrix[4]).toBeCloseTo(20 / 3 / 120, 9);
  });

  it('draws the second frame of a plan without another request: a photo is uploaded once', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    const plan = planOf('black', [photo('fixture:landscape')]);
    sources.setPlan(plan);

    await renderFrame(plan, 0, target, sources);
    calls.length = 0;
    await renderFrame(plan, 1, target, sources);

    expect(sequence(calls)).toEqual([
      'draw:120x80<-120x80:nearest:copy',
      'clear:0',
      'draw:640x360<-120x80:linear:blend',
      'present',
    ]);
  });

  it('the pass-throughs add no backend call: a frame is the orientation draw, a clear, a fit draw, and a present', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    calls.length = 0;

    await renderFrame(planOf('black', [photo('fixture:landscape')]), 0, target, sources);

    expect(calls.map((entry) => entry.call)).toEqual([
      'request',
      'texture',
      'close',
      'create',
      'create',
      'draw',
      'clear',
      'draw',
      'present',
    ]);
  });
});

describe('a video layer (S2, O2)', () => {
  const video = (
    sourceRotation: Rotation,
    rotation: Rotation,
    options: { in?: number; out?: number; speed?: number; start?: number } = {},
  ): ClipLayer => {
    const mapping = {
      in: options.in ?? 1_000_000,
      out: options.out ?? 3_000_000,
      speed: options.speed ?? 1,
    };
    const start = options.start ?? 0;
    return {
      kind: 'video',
      clipId: asClipId('video-clip'),
      start,
      end: start + 2_000_000 / mapping.speed,
      effects: [],
      assetId: asAssetId('video-asset'),
      fingerprint: 'fp1-1-video',
      media: { variant: 'original', source: 'fixture:video' },
      mapping,
      sourceRotation,
      rotation,
      fit: 'fit',
    };
  };

  it.each([
    [0, 0, 120, 80],
    [90, 0, 80, 120],
    [90, 90, 120, 80],
    [90, 270, 120, 80],
    [270, 0, 80, 120],
    [0, 270, 80, 120],
  ] as const)(
    'a source rotation of %i then a clip rotation of %i shows %ix%i',
    async (sourceRotation, rotation, width, height) => {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(planOf('black', [video(sourceRotation, rotation)]), 0, target, sources);

      expect(only(calls, 'draw')[0]?.target).toEqual({ width, height });
    },
  );

  it('requests the source time of core, also at the boundaries of the segment and at speed 2', async () => {
    const layer = video(0, 0, { speed: 2, start: 500_000 });
    const mapping = (layer as Extract<ClipLayer, { kind: 'video' }>).mapping;
    const plan = planOf('black', [layer]);
    for (const t of [500_000, 500_001, 1_000_000, layer.end - 1]) {
      const { backend, calls, sources } = makeRig();
      const target = createRenderTarget(backend, 640, 360);

      await renderFrame(plan, t, target, sources);

      expect(only(calls, 'request')[0]?.sourceTime).toBe(toSourceTime(mapping, 500_000, t));
    }
  });

  it("deletes a video frame's texture at the end of the frame", async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('black', [video(0, 0)]), 0, target, sources);

    expect(only(calls, 'delete-texture')).toHaveLength(1);
    expect(calls.at(-1)?.call).toBe('delete-texture');
  });
});

describe('missing, text, and unavailable layers (S8, R2)', () => {
  it('draws a missing layer as the project background with no request', async () => {
    const missing: ClipLayer = {
      kind: 'missing',
      clipId: asClipId('m'),
      start: 0,
      end: 1_000_000,
      effects: [],
      assetId: asAssetId('gone'),
    };
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('white', [missing]), 0, target, sources);

    expect(sequence(calls)).toEqual(['clear:1', 'present']);
  });

  it('fills a text layer with its background colour', async () => {
    const text: ClipLayer = {
      kind: 'text',
      clipId: asClipId('t'),
      start: 0,
      end: 1_000_000,
      effects: [],
      background: '#ff8000',
      text: { content: 'Hello' } as never,
    };
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    await renderFrame(planOf('black', [text]), 0, target, sources);

    const [cleared] = only(calls, 'clear');
    expect(cleared?.color).toEqual({ red: 1, green: 128 / 255, blue: 0, alpha: 1 });
  });

  it.each([
    ['none', 'none'],
    ['reject', 'error'],
    ['zero-size', 'invalid-frame'],
  ] as const)(
    'draws a source that gives %s as the background and reports %s once per plan',
    async (mode, reason) => {
      const { backend, calls, sources, reports } = makeRig({ sources: { 'fixture:bad': mode } });
      const target = createRenderTarget(backend, 640, 360);
      const plan = planOf('white', [photo('fixture:bad')]);
      sources.setPlan(plan);

      await renderFrame(plan, 0, target, sources);
      await renderFrame(plan, 1, target, sources);

      expect(only(calls, 'clear').map((entry) => entry.color)).toEqual([WHITE, WHITE]);
      expect(only(calls, 'draw')).toEqual([]);
      expect(only(calls, 'present')).toHaveLength(2);
      expect(reports).toEqual([['asset-fixture:bad', reason]]);
      expect(target.pool.handedOut).toBe(0);
    },
  );
});

describe('frames, textures, and targets stay bounded (S5, B9)', () => {
  it('keeps the texture and target counts constant over 100 frames of one plan', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    const plan = planOf('black', [
      photo('fixture:landscape', { rotation: 90 }),
      photo('fixture:portrait', { start: 1_000_000, end: 2_000_000 }),
    ]);
    sources.setPlan(plan);

    for (let frame = 0; frame < 100; frame++) {
      await renderFrame(plan, (frame % 2) * 1_000_000, target, sources);
    }

    const textures = only(calls, 'texture').length - only(calls, 'delete-texture').length;
    expect(textures).toBe(2);
    expect(only(calls, 'create').length - only(calls, 'delete').length).toBe(target.pool.count);
    expect(target.pool.count).toBeLessThanOrEqual(5);
    expect(target.pool.handedOut).toBe(0);
    expect(only(calls, 'close')).toHaveLength(2);
  });

  it('deletes pooled targets that a frame no longer needs (B9)', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    const plan = planOf('black', [
      photo('fixture:landscape', { rotation: 90 }),
      photo('fixture:landscape', { start: 1_000_000, end: 2_000_000 }),
    ]);
    sources.setPlan(plan);

    await renderFrame(plan, 0, target, sources);
    const afterFirst = target.pool.count;
    await renderFrame(plan, 1_000_000, target, sources);
    await renderFrame(plan, 1_000_001, target, sources);

    expect(afterFirst).toBe(2);
    expect(target.pool.count).toBe(2);
    expect(only(calls, 'delete').length).toBe(1);
  });
});

describe('capture (X1, B10)', () => {
  it('reads the final target back before presenting it', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    const result = await renderFrame(planOf('black'), 0, target, sources, { capture: true });

    expect(result).toEqual({ status: 'drawn', pixels: new Uint8Array([640, 360]) });
    expect(sequence(calls).slice(-3)).toEqual(['clear:0', 'read', 'present']);
  });

  it('reads nothing without the option', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);

    const result = await renderFrame(planOf('black'), 0, target, sources);

    expect(result).toEqual({ status: 'drawn' });
    expect(only(calls, 'read')).toEqual([]);
  });
});

describe('the render target (B5)', () => {
  it('sets the canvas to its size when it is created', () => {
    const { backend, calls } = makeRig();

    const target = createRenderTarget(backend, 640, 360);

    expect([target.width, target.height]).toEqual([640, 360]);
    expect(calls).toEqual([{ call: 'canvas-size', width: 640, height: 360 }]);
  });

  it('changes size only through resize, which resizes the canvas and drops the pooled targets of the old size', async () => {
    const { backend, calls, sources } = makeRig();
    const target = createRenderTarget(backend, 640, 360);
    await renderFrame(planOf('black'), 0, target, sources);

    target.resize(320, 180);
    await renderFrame(planOf('black'), 0, target, sources);

    expect([target.width, target.height]).toEqual([320, 180]);
    expect(only(calls, 'delete')).toHaveLength(1);
    expect(calls).toContainEqual({ call: 'canvas-size', width: 320, height: 180 });
    expect(only(calls, 'create').map((entry) => entry.target)).toEqual([
      { width: 640, height: 360 },
      { width: 320, height: 180 },
    ]);
  });
});

const CROSSFADE = 'transition.blend.crossfade@1';
const ZOOM_IN = 'panzoom.zoom-in.center@1';
const FULL = { x: 0, y: 0, width: 1, height: 1 };
const HALF = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };

type Transition = NonNullable<VisualSegment['transition']>;
type TransitionPreset = Transition['preset'];

// The layer's first 500 ms are a transition segment; the rest is a body segment.
const withTransition = (
  background: 'black' | 'white',
  layer: ClipLayer,
  preset: TransitionPreset | undefined,
  outgoing: Transition['outgoing'] = { kind: 'background' },
): EditPlan => {
  const transition = preset && { preset, start: 0, end: 500_000, outgoing };
  const visual: VisualSegment[] = [
    { start: 0, end: 500_000, layer, ...(transition ? { transition } : {}), captions: [] },
    { start: 500_000, end: 2_000_000, layer, captions: [] },
  ];
  return { ...planOf(background, [layer]), duration: 2_000_000, visual };
};

// What a frame did that a viewer could see, without program bookkeeping.
const shapeOf = (calls: Call[]) => ({
  steps: sequence(calls).filter((step) => step !== 'create-program'),
  draws: only(calls, 'draw').map(({ draw }) => [draw.destination, draw.matrix, draw.filter]),
  clears: only(calls, 'clear').map(({ color }) => color),
});

const renderAt = async (
  plan: EditPlan,
  times: number[],
  rigOptions: RigOptions = {},
  onProgramFailed?: (presetId: string, error: ProgramError) => void,
) => {
  const rig = makeRig(rigOptions);
  const target = createRenderTarget(rig.backend, 640, 360, onProgramFailed);
  const unavailable: PresetUnavailable[] = [];
  rig.sources.setPlan(plan);
  for (const t of times) {
    await renderFrame(plan, t, target, rig.sources, {
      onPresetUnavailable: (preset) => void unavailable.push(preset),
    });
  }
  return { ...rig, target, unavailable };
};

describe('the first clip fades in from the project background', () => {
  const layer = photo('fixture:landscape', { end: 2_000_000 });
  const plan = withTransition('white', layer, { id: CROSSFADE });

  it('draws the layer, clears the outgoing target to the project background, and runs the shader pass', async () => {
    const { calls } = await renderAt(plan, [0]);

    expect(sequence(calls)).toEqual([
      'request:photo:fixture:landscape',
      'texture:120x80',
      'close',
      'create-program',
      'draw:120x80<-120x80:nearest:copy',
      'clear:1',
      'draw:640x360<-120x80:linear:blend',
      'clear:1',
      'run-program',
      'present',
    ]);
    expect(only(calls, 'create-program')[0]?.fragment).toBe(
      (PRESET_PROGRAMS[CROSSFADE] as { fragment: string }).fragment,
    );
  });

  it('reads the cleared target as the outgoing picture and the fitted layer as the incoming one', async () => {
    const { calls } = await renderAt(plan, [0]);

    const [incomingClear, outgoingClear] = only(calls, 'clear');
    const { run, target: output } = only(calls, 'run-program')[0]!;
    expect(outgoingClear?.color).toEqual(WHITE);
    expect(run.inputs.map((input) => input.uniform)).toEqual(['u_from', 'u_to']);
    expect(run.inputs[0]?.image).toBe(outgoingClear?.target);
    expect(run.inputs[1]?.image).toBe(incomingClear?.target);
    expect(output).toBe(only(calls, 'present')[0]?.target);
    expect(new Set([incomingClear?.target, outgoingClear?.target, output]).size).toBe(3);
    expect(run.program).toBe(only(calls, 'create-program')[0]?.program);
  });

  it.each([
    ['its start', 0, 0],
    ['its middle', 250_000, 0.5],
    ['its last microsecond', 499_999, 499_999 / 500_000],
  ])('runs the pass at the progress of %s', async (_label, t, expected) => {
    const { calls } = await renderAt(plan, [t]);

    const { run } = only(calls, 'run-program')[0]!;
    expect(run.uniforms).toEqual({ u_progress: expected, u_resolution: [640, 360] });
  });

  it('draws the body segment after the transition with no pass', async () => {
    const { calls } = await renderAt(plan, [500_000]);

    expect(only(calls, 'run-program')).toEqual([]);
    expect(only(calls, 'create-program')).toEqual([]);
  });

  it('creates the program once and keeps the target counts constant over 100 frames', async () => {
    const { calls, target } = await renderAt(
      plan,
      Array.from({ length: 100 }, (_unused, frame) => frame * 4_000),
    );

    expect(only(calls, 'create-program')).toHaveLength(1);
    expect(only(calls, 'run-program')).toHaveLength(100);
    expect(only(calls, 'create')).toHaveLength(4);
    expect(only(calls, 'delete')).toHaveLength(0);
    expect(target.pool.count).toBe(4);
    expect(target.pool.handedOut).toBe(0);
  });

  it('releases every target when the shader pass throws', async () => {
    const rig = makeRig();
    const target = createRenderTarget(rig.backend, 640, 360);
    rig.backend.runProgram = () => {
      throw new Error('run failed');
    };

    await expect(renderFrame(plan, 0, target, rig.sources)).rejects.toThrow('run failed');

    expect(target.pool.handedOut).toBe(0);
  });
});

describe('a transition the engine cannot draw is a cut', () => {
  const layer = photo('fixture:landscape', { end: 2_000_000 });
  const baseline = withTransition('white', layer, undefined);

  it.each([
    ['an unknown ID', 'transition.blend.nowhere@1'],
    ['a Pan & Zoom ID', ZOOM_IN],
    ['the prototype key', '__proto__'],
    ['an empty ID', ''],
  ])('draws %s as the incoming layer alone and reports it', async (_label, id) => {
    const expected = await renderAt(baseline, [0, 250_000]);

    const result = await renderAt(withTransition('white', layer, { id }), [0, 250_000]);

    expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
    expect(only(result.calls, 'create-program')).toEqual([]);
    expect(only(result.calls, 'run-program')).toEqual([]);
    expect(result.unavailable).toEqual([
      { presetId: id, slot: 'transition', reason: 'unknown' },
      { presetId: id, slot: 'transition', reason: 'unknown' },
    ]);
  });

  it.each(['compile', 'link'] as const)(
    'draws a program that fails to %s as the incoming layer alone and tells the failure once',
    async (stage) => {
      const failures: [string, ProgramError][] = [];
      const error = new ProgramError(stage, 'bad shader');
      const expected = await renderAt(baseline, [0, 100_000, 200_000]);

      const result = await renderAt(
        withTransition('white', layer, { id: CROSSFADE }),
        [0, 100_000, 200_000],
        { programError: error },
        (presetId, failure) => void failures.push([presetId, failure]),
      );

      expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
      expect(only(result.calls, 'create-program')).toHaveLength(1);
      expect(only(result.calls, 'run-program')).toEqual([]);
      expect(failures).toEqual([[CROSSFADE, error]]);
      expect(result.unavailable).toEqual([]);
    },
  );

  it.each([
    ['an unknown ID', 'transition.blend.nowhere@1'],
    ['a Pan & Zoom ID', ZOOM_IN],
    ['the prototype key', '__proto__'],
    ['an empty ID', ''],
  ])(
    'draws %s between two clips as the incoming layer alone, a hard cut at the transition start',
    async (_label, id) => {
      const expected = await renderAt(baseline, [0, 250_000]);
      const outgoing = photo('fixture:outgoing');

      const result = await renderAt(withTransition('white', layer, { id }, outgoing), [0, 250_000]);

      expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
      expect(only(result.calls, 'create-program')).toEqual([]);
      expect(only(result.calls, 'run-program')).toEqual([]);
      expect(only(result.calls, 'request').map((entry) => entry.source)).toEqual([
        'fixture:landscape',
      ]);
      expect(result.unavailable).toHaveLength(2);
    },
  );

  it('still reports an unknown preset of a transition between two clips', async () => {
    const result = await renderAt(
      withTransition('white', layer, { id: 'transition.blend.nowhere@1' }, photo('fixture:out')),
      [0],
    );

    expect(result.unavailable).toEqual([
      { presetId: 'transition.blend.nowhere@1', slot: 'transition', reason: 'unknown' },
    ]);
  });

  it('ignores a transition reference\u2019s parameters', async () => {
    const plain = await renderAt(withTransition('white', layer, { id: CROSSFADE }), [250_000]);

    const withParams = await renderAt(
      withTransition('white', layer, { id: CROSSFADE, params: { softness: 3, mode: 'x' } }),
      [250_000],
    );

    expect(shapeOf(withParams.calls)).toEqual(shapeOf(plain.calls));
    expect(only(withParams.calls, 'run-program')[0]?.run.uniforms).toEqual(
      only(plain.calls, 'run-program')[0]?.run.uniforms,
    );
  });

  it('renders a plan whose objects carry only the fields the engine reads the same as a complete one', async () => {
    const complete = photo('fixture:landscape', {
      end: 2_000_000,
      panZoom: { presetId: ZOOM_IN, from: FULL, to: HALF },
    });
    const minimal = {
      kind: 'photo',
      start: 0,
      end: 2_000_000,
      media: complete.media,
      fingerprint: complete.fingerprint,
      assetId: complete.assetId,
      rotation: 0,
      fit: 'fit',
      panZoom: { presetId: ZOOM_IN, from: FULL, to: HALF },
    } as unknown as ClipLayer;
    const minimalTransition = {
      preset: { id: CROSSFADE },
      start: 0,
      end: 500_000,
      outgoing: { kind: 'background' },
    } as Transition;
    const fullPlan = withTransition('white', complete, { id: CROSSFADE });
    const minimalPlan: EditPlan = {
      ...fullPlan,
      visual: [
        { start: 0, end: 500_000, layer: minimal, transition: minimalTransition },
        { start: 500_000, end: 2_000_000, layer: minimal },
      ] as unknown as VisualSegment[],
    };

    const full = await renderAt(fullPlan, [250_000, 1_000_000]);
    const stripped = await renderAt(minimalPlan, [250_000, 1_000_000]);

    expect(shapeOf(stripped.calls)).toEqual(shapeOf(full.calls));
  });
});

describe('Pan & Zoom in the fit draw', () => {
  const zoom = (options: { start?: number; end?: number; fit?: MediaFit } = {}) =>
    photo('fixture:landscape', {
      start: options.start ?? 0,
      end: options.end ?? 2_000_000,
      ...(options.fit === undefined ? {} : { fit: options.fit }),
      panZoom: { presetId: ZOOM_IN, from: FULL, to: HALF },
    });
  const segmentPlan = (layer: ClipLayer, start: number, end: number): EditPlan => ({
    ...planOf('black', [layer]),
    visual: [{ start, end, layer, captions: [] }],
  });

  it.each([
    ['its start', 0, [1, 0, 0, 1, 0, 0]],
    ['its middle', 1_000_000, [0.75, 0, 0, 0.75, 0.125, 0.125]],
  ])(
    'draws the region at the progress of the layer at %s, the bars staying put',
    async (_label, t, matrix) => {
      const { calls } = await renderAt(segmentPlan(zoom(), 0, 2_000_000), [t]);

      const fit = only(calls, 'draw')[1]!;
      expect(fit.draw.destination).toEqual({ x: 50, y: 0, width: 540, height: 360 });
      expect(fit.draw.matrix).toEqual(matrix);
    },
  );

  it('takes the progress from the layer\u2019s own start, which a transition overlap puts before its segment', async () => {
    const layer = zoom({ start: 1_000_000, end: 3_000_000 });

    const { calls } = await renderAt(segmentPlan(layer, 2_000_000, 3_000_000), [2_000_000]);

    expect(only(calls, 'draw')[1]?.draw.matrix).toEqual([0.75, 0, 0, 0.75, 0.125, 0.125]);
  });

  it('crops the region around its centre with fill', async () => {
    const { calls } = await renderAt(segmentPlan(zoom({ fit: 'fill' }), 0, 2_000_000), [1_000_000]);

    const fit = only(calls, 'draw')[1]!;
    expect(fit.draw.destination).toEqual({ x: 0, y: 0, width: 640, height: 360 });
    expect(fit.draw.matrix[0]).toBeCloseTo(0.75, 12);
    expect(fit.draw.matrix[3]).toBeCloseTo(50.625 / 80, 12);
    expect(fit.draw.matrix[4]).toBeCloseTo(0.125, 12);
    expect(fit.draw.matrix[5]).toBeCloseTo(1 - (14.6875 + 50.625) / 80, 12);
  });

  it.each([
    ['NaN', { ...FULL, x: Number.NaN }],
    ['negative', { ...FULL, x: -0.1 }],
    ['beyond the picture', { x: 0.5, y: 0, width: 0.6, height: 1 }],
    ['empty', { ...FULL, width: 0 }],
  ])('draws the whole picture for a %s rectangle and reports it as invalid', async (_label, to) => {
    const layer = photo('fixture:landscape', {
      end: 2_000_000,
      panZoom: { presetId: ZOOM_IN, from: FULL, to },
    });
    const expected = await renderAt(
      segmentPlan(photo('fixture:landscape', { end: 2_000_000 }), 0, 2_000_000),
      [1_000_000],
    );

    const result = await renderAt(segmentPlan(layer, 0, 2_000_000), [1_000_000]);

    expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
    expect(result.unavailable).toEqual([
      { presetId: ZOOM_IN, slot: 'pan-zoom', reason: 'invalid' },
    ]);
  });

  it.each([
    ['an unknown ID', 'panzoom.zoom-in.nowhere@1'],
    ['a transition ID', CROSSFADE],
  ])('draws the whole picture for %s and reports it as unknown', async (_label, presetId) => {
    const layer = photo('fixture:landscape', {
      end: 2_000_000,
      panZoom: { presetId, from: FULL, to: HALF },
    });
    const expected = await renderAt(
      segmentPlan(photo('fixture:landscape', { end: 2_000_000 }), 0, 2_000_000),
      [1_000_000],
    );

    const result = await renderAt(segmentPlan(layer, 0, 2_000_000), [1_000_000]);

    expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
    expect(result.unavailable).toEqual([{ presetId, slot: 'pan-zoom', reason: 'unknown' }]);
  });

  it('reports nothing for a photo without Pan & Zoom', async () => {
    const layer = photo('fixture:landscape', { end: 2_000_000 });

    const result = await renderAt(segmentPlan(layer, 0, 2_000_000), [1_000_000]);

    expect(result.unavailable).toEqual([]);
  });
});

const videoLayer = (
  start: number,
  end: number,
  mapping: { in: number; out: number; speed: number },
): ClipLayer => ({
  kind: 'video',
  clipId: asClipId(`video-clip-${start}`),
  start,
  end,
  effects: [],
  assetId: asAssetId('video-asset'),
  fingerprint: 'fp1-1-video',
  media: { variant: 'original', source: 'fixture:video' },
  mapping,
  sourceRotation: 0,
  rotation: 0,
  fit: 'fit',
});

const zoomPhoto = (source: string, start: number, end: number): PhotoLayer =>
  photo(source, { start, end, panZoom: { presetId: ZOOM_IN, from: FULL, to: HALF } });

// One transition segment whose own interval, the transition's, and each layer's are all given.
const handPlan = (
  incoming: ClipLayer,
  outgoing: Transition['outgoing'],
  segment: [number, number],
  transition: [number, number],
  presetId = CROSSFADE,
): EditPlan => ({
  ...planOf('white', [incoming]),
  duration: segment[1],
  visual: [
    {
      start: segment[0],
      end: segment[1],
      layer: incoming,
      transition: { preset: { id: presetId }, start: transition[0], end: transition[1], outgoing },
      captions: [],
    },
  ],
});

// The draws of the fit step, which are the only `linear` ones.
const fitDraws = (calls: Call[]) =>
  only(calls, 'draw').filter(({ draw }) => draw.filter === 'linear');

// The matrix of a centred Pan & Zoom from `FULL` to `HALF` at layer progress `amount`.
const zoomMatrix = (amount: number) => [
  1 - amount / 2,
  0,
  0,
  1 - amount / 2,
  amount / 4,
  amount / 4,
];

const expectMatrix = (actual: readonly number[], expected: readonly number[]) => {
  expect(actual).toHaveLength(6);
  expected.forEach((value, index) => expect(actual[index]).toBeCloseTo(value, 12));
};

// Every target, texture, and program by its order of first use, so two frames can be compared.
const normalised = (calls: Call[]) => {
  const ids = new Map<object, number>();
  const id = (object: object) => {
    if (!ids.has(object)) ids.set(object, ids.size);
    return ids.get(object);
  };
  return calls.map((entry) => {
    switch (entry.call) {
      case 'draw':
        return {
          ...entry,
          target: id(entry.target),
          draw: { ...entry.draw, image: id(entry.draw.image) },
        };
      case 'run-program':
        return {
          call: entry.call,
          target: id(entry.target),
          program: id(entry.run.program),
          inputs: entry.run.inputs.map((input) => [input.uniform, id(input.image), input.filter]),
          uniforms: entry.run.uniforms,
        };
      case 'clear':
      case 'present':
      case 'read':
        return { ...entry, target: id(entry.target) };
      case 'texture':
      case 'delete-texture':
        return { call: entry.call, texture: id(entry.texture) };
      default:
        return entry;
    }
  });
};

describe('a transition between two clips', () => {
  const incoming = photo('fixture:landscape', { end: 2_000_000 });
  const outgoing = photo('fixture:portrait');
  const plan = withTransition('white', incoming, { id: CROSSFADE }, outgoing);

  it('makes both source requests before either resolves and uploads nothing until both are in', async () => {
    const rig = makeRig({ hold: true });
    const target = createRenderTarget(rig.backend, 640, 360);
    rig.sources.setPlan(plan);

    const rendering = renderFrame(plan, 250_000, target, rig.sources);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sequence(rig.calls)).toEqual([
      'request:photo:fixture:landscape',
      'request:photo:fixture:portrait',
    ]);
    expect(only(rig.calls, 'create')).toEqual([]);
    rig.open();
    await rendering;
    expect(only(rig.calls, 'close')).toHaveLength(2);
  });

  it('draws the incoming layer, then the outgoing layer, then runs the shader pass on the result', async () => {
    const { calls } = await renderAt(plan, [250_000]);

    expect(sequence(calls)).toEqual([
      'request:photo:fixture:landscape',
      'request:photo:fixture:portrait',
      'texture:120x80',
      'close',
      'texture:81x121',
      'close',
      'create-program',
      'draw:120x80<-120x80:nearest:copy',
      'clear:1',
      'draw:640x360<-120x80:linear:blend',
      'draw:81x121<-81x121:nearest:copy',
      'clear:1',
      'draw:640x360<-81x121:linear:blend',
      'run-program',
      'present',
    ]);
  });

  it('reads the outgoing picture as u_from and the incoming one as u_to, into a third target', async () => {
    const { calls } = await renderAt(plan, [250_000]);

    const [incomingFit, outgoingFit] = fitDraws(calls);
    const { run, target: output } = only(calls, 'run-program')[0]!;
    expect(run.inputs.map((input) => [input.uniform, input.filter])).toEqual([
      ['u_from', 'nearest'],
      ['u_to', 'nearest'],
    ]);
    expect(run.inputs[0]?.image).toBe(outgoingFit?.target);
    expect(run.inputs[1]?.image).toBe(incomingFit?.target);
    expect(output).toBe(only(calls, 'present')[0]?.target);
    expect(new Set([incomingFit?.target, outgoingFit?.target, output]).size).toBe(3);
    expect(only(calls, 'draw').at(-1)?.target).not.toBe(output);
  });

  it.each([
    ['its start', 0, 0],
    ['its middle', 250_000, 0.5],
    ['its last microsecond', 499_999, 499_999 / 500_000],
  ])('runs the pass at the progress of %s', async (_label, t, expected) => {
    const { calls } = await renderAt(plan, [t]);

    expect(only(calls, 'run-program')[0]?.run.uniforms).toEqual({
      u_progress: expected,
      u_resolution: [640, 360],
    });
  });

  it('draws the outgoing layer\u2019s own picture: its own size, rotation, and fit', async () => {
    const rotated = photo('fixture:portrait', { rotation: 90, fit: 'fill' });

    const { calls } = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }, rotated),
      [250_000],
    );

    const [orientation] = only(calls, 'draw').slice(2);
    expect(orientation?.target).toEqual({ width: 121, height: 81 });
    expect(fitDraws(calls)[1]?.draw.destination).toEqual({ x: 0, y: 0, width: 640, height: 360 });
  });

  it('shares one request and one texture when the same photo is on both sides', async () => {
    const shared = photo('fixture:landscape');
    const equal = photo('fixture:landscape');
    for (const other of [shared, equal]) {
      const result = await renderAt(
        withTransition('white', shared, { id: CROSSFADE }, other),
        [250_000],
      );

      expect(only(result.calls, 'request')).toHaveLength(1);
      const textures = only(result.calls, 'texture').map((entry) => entry.texture);
      expect(textures).toHaveLength(1);
      const orientations = only(result.calls, 'draw').filter(
        ({ draw }) => draw.filter === 'nearest',
      );
      expect(orientations.map(({ draw }) => draw.image)).toEqual([textures[0], textures[0]]);
      expect(only(result.calls, 'run-program')).toHaveLength(1);
    }
  });

  it('makes the same calls on a second frame of the same time as on the first (kept textures aside)', async () => {
    const rig = makeRig();
    const target = createRenderTarget(rig.backend, 640, 360);
    rig.sources.setPlan(plan);
    const frameCalls = async (t: number) => {
      const before = rig.calls.length;
      await renderFrame(plan, t, target, rig.sources);
      return normalised(rig.calls.slice(before));
    };

    await frameCalls(100_000);
    const first = await frameCalls(300_000);
    await frameCalls(400_000);
    const again = await frameCalls(300_000);

    expect(again).toEqual(first);
  });
});

describe('the intervals of a transition segment', () => {
  const outgoing = zoomPhoto('fixture:out', 0, 1_000_000);
  const incoming = zoomPhoto('fixture:in', 200_000, 2_000_000);
  const plan = handPlan(incoming, outgoing, [400_000, 600_000], [200_000, 1_000_000]);

  it.each([[400_000], [500_000], [599_999]])(
    'takes the progress from the transition and each Pan & Zoom from its own layer at %i',
    async (t) => {
      const { calls } = await renderAt(plan, [t]);

      const [incomingFit, outgoingFit] = fitDraws(calls);
      expect(only(calls, 'run-program')[0]?.run.uniforms.u_progress).toBeCloseTo(
        (t - 200_000) / 800_000,
        12,
      );
      expectMatrix(outgoingFit!.draw.matrix, zoomMatrix(t / 1_000_000));
      expectMatrix(incomingFit!.draw.matrix, zoomMatrix((t - 200_000) / 1_800_000));
    },
  );

  it('has the numbers the plan gives at 400 000: progress 0.25, layer progress 0.4 and 1/9', async () => {
    const { calls } = await renderAt(plan, [400_000]);

    const [incomingFit, outgoingFit] = fitDraws(calls);
    expect(only(calls, 'run-program')[0]?.run.uniforms.u_progress).toBe(0.25);
    expectMatrix(outgoingFit!.draw.matrix, [0.8, 0, 0, 0.8, 0.1, 0.1]);
    expectMatrix(incomingFit!.draw.matrix, [17 / 18, 0, 0, 17 / 18, 1 / 36, 1 / 36]);
  });
});

describe('the outgoing layer keeps its own timing', () => {
  it('requests the outgoing video at its own source time and the incoming one at theirs', async () => {
    const incoming = videoLayer(100_000, 2_100_000, { in: 5_000_000, out: 7_000_000, speed: 1 });
    const outgoing = videoLayer(0, 2_000_000, { in: 1_000_000, out: 3_000_000, speed: 1 });
    const plan = handPlan(incoming, outgoing, [400_000, 600_000], [200_000, 1_000_000]);
    const mapping = (layer: ClipLayer) => (layer as Extract<ClipLayer, { kind: 'video' }>).mapping;

    const { calls } = await renderAt(plan, [500_000]);

    expect(only(calls, 'request').map((entry) => entry.sourceTime)).toEqual([
      toSourceTime(mapping(incoming), 100_000, 500_000),
      toSourceTime(mapping(outgoing), 0, 500_000),
    ]);
    expect(only(calls, 'request').map((entry) => entry.sourceTime)).toEqual([5_400_000, 1_500_000]);
    expect(only(calls, 'texture')).toHaveLength(2);
    expect(only(calls, 'delete-texture')).toHaveLength(2);
  });

  it.each([
    ['incoming', 700_000, 0, [5_000_000, 1_500_000]],
    ['outgoing', 100_000, 700_000, [5_400_000, 1_000_000]],
  ])(
    'draws a video layer on the %s side that starts after t, from its first source time',
    async (_side, incomingStart, outgoingStart, sourceTimes) => {
      const incoming = videoLayer(incomingStart, incomingStart + 2_000_000, {
        in: 5_000_000,
        out: 7_000_000,
        speed: 1,
      });
      const outgoing = videoLayer(outgoingStart, outgoingStart + 2_000_000, {
        in: 1_000_000,
        out: 3_000_000,
        speed: 1,
      });

      const { calls } = await renderAt(
        handPlan(incoming, outgoing, [400_000, 600_000], [200_000, 1_000_000]),
        [500_000],
      );

      expect(only(calls, 'request').map((entry) => entry.sourceTime)).toEqual(sourceTimes);
      expect(only(calls, 'texture')).toHaveLength(2);
      expect(fitDraws(calls)).toHaveLength(2);
      expect(only(calls, 'run-program')).toHaveLength(1);
    },
  );

  it('draws an outgoing photo that ended before t at its last Pan & Zoom state, without error', async () => {
    const outgoing = zoomPhoto('fixture:out', 0, 1_000_000);
    const incoming = photo('fixture:in', { start: 2_500_000, end: 4_000_000 });

    const { calls } = await renderAt(
      handPlan(incoming, outgoing, [2_500_000, 3_500_000], [2_500_000, 3_500_000]),
      [3_000_000],
    );

    expectMatrix(fitDraws(calls)[1]!.draw.matrix, zoomMatrix(1));
  });

  it('draws a transition whose end is its start with the incoming layer showing', async () => {
    const { calls } = await renderAt(
      handPlan(photo('fixture:in'), photo('fixture:out'), [0, 500_000], [200_000, 200_000]),
      [250_000],
    );

    expect(only(calls, 'run-program')[0]?.run.uniforms.u_progress).toBe(1);
  });

  it('requests a video layer on both sides once and deletes its texture', async () => {
    const shared = videoLayer(0, 2_000_000, { in: 1_000_000, out: 3_000_000, speed: 1 });

    const { calls } = await renderAt(
      handPlan(shared, shared, [0, 500_000], [0, 500_000]),
      [250_000],
    );

    expect(only(calls, 'request')).toHaveLength(1);
    expect(only(calls, 'texture')).toHaveLength(1);
    expect(only(calls, 'delete-texture')).toHaveLength(1);
  });
});

describe('a missing or unavailable layer on either side', () => {
  const missing: ClipLayer = {
    kind: 'missing',
    clipId: asClipId('missing'),
    start: 0,
    end: 1_000_000,
    effects: [],
    assetId: asAssetId('gone'),
  };
  const text: ClipLayer = {
    kind: 'text',
    clipId: asClipId('text'),
    start: 0,
    end: 1_000_000,
    effects: [],
    background: '#ff8000',
    text: { content: 'Hello' } as never,
  };
  const incoming = photo('fixture:landscape', { end: 2_000_000 });

  it('makes the same calls for a missing outgoing layer as for the project background', async () => {
    const fromBackground = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }),
      [250_000],
    );

    const fromMissing = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }, missing),
      [250_000],
    );

    expect(shapeOf(fromMissing.calls)).toEqual(shapeOf(fromBackground.calls));
    expect(only(fromMissing.calls, 'request')).toHaveLength(1);
    expect(only(fromMissing.calls, 'run-program')).toHaveLength(1);
  });

  it('clears a text outgoing layer to its colour and the incoming side stays drawn', async () => {
    const { calls } = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }, text),
      [250_000],
    );

    const [, outgoingClear] = only(calls, 'clear');
    expect(outgoingClear?.color).toEqual({ red: 1, green: 128 / 255, blue: 0, alpha: 1 });
    expect(only(calls, 'run-program')[0]?.run.inputs[0]?.image).toBe(outgoingClear?.target);
  });

  it('draws an unavailable outgoing source as the background, reports it once, and still runs the pass', async () => {
    const result = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }, photo('fixture:out')),
      [100_000, 200_000],
      { sources: { 'fixture:out': 'none' } },
    );

    expect(only(result.calls, 'clear').map((entry) => entry.color)).toEqual([
      WHITE,
      WHITE,
      WHITE,
      WHITE,
    ]);
    const outgoingPicture = only(result.calls, 'run-program')[0]?.run.inputs[0]?.image;
    expect(fitDraws(result.calls)).toHaveLength(2);
    expect(fitDraws(result.calls).map((entry) => entry.target)).not.toContain(outgoingPicture);
    expect(only(result.calls, 'run-program')).toHaveLength(2);
    expect(result.reports).toEqual([['asset-fixture:out', 'none']]);
  });

  it('draws an unavailable incoming source as the background and the outgoing layer as usual', async () => {
    const result = await renderAt(
      withTransition('white', photo('fixture:in'), { id: CROSSFADE }, photo('fixture:out')),
      [100_000],
      { sources: { 'fixture:in': 'reject' } },
    );

    const [incomingClear] = only(result.calls, 'clear');
    const { run } = only(result.calls, 'run-program')[0]!;
    expect(incomingClear?.color).toEqual(WHITE);
    expect(run.inputs[1]?.image).toBe(incomingClear?.target);
    expect(fitDraws(result.calls)).toHaveLength(1);
    expect(fitDraws(result.calls)[0]?.target).toBe(run.inputs[0]?.image);
    expect(result.reports).toEqual([['asset-fixture:in', 'error']]);
  });
});

describe('a transition between two clips the engine cannot draw', () => {
  const incoming = photo('fixture:landscape', { end: 2_000_000 });
  const outgoingVideo = videoLayer(0, 1_000_000, { in: 1_000_000, out: 2_000_000, speed: 1 });

  it('draws an unknown preset as the plan without the transition, requesting only the incoming source', async () => {
    const id = 'transition.blend.nowhere@1';
    const expected = await renderAt(
      withTransition('white', incoming, undefined),
      [100_000, 200_000],
    );

    const result = await renderAt(
      withTransition('white', incoming, { id }, outgoingVideo),
      [100_000, 200_000],
    );

    expect(shapeOf(result.calls)).toEqual(shapeOf(expected.calls));
    expect(only(result.calls, 'request').map((entry) => entry.kind)).toEqual(['photo']);
    expect(result.unavailable).toHaveLength(2);
  });

  it('draws a failed program as the incoming layer alone and deletes the outgoing video frame\u2019s texture', async () => {
    const failures: string[] = [];
    const expected = await renderAt(
      withTransition('white', incoming, undefined),
      [100_000, 200_000],
    );

    const result = await renderAt(
      withTransition('white', incoming, { id: CROSSFADE }, outgoingVideo),
      [100_000, 200_000],
      { programError: new ProgramError('compile', 'bad') },
      (presetId) => void failures.push(presetId),
    );

    const shape = shapeOf(result.calls);
    expect(shape.draws).toEqual(shapeOf(expected.calls).draws);
    expect(shape.clears).toEqual(shapeOf(expected.calls).clears);
    expect(only(result.calls, 'run-program')).toEqual([]);
    expect(only(result.calls, 'request').map((entry) => entry.kind)).toEqual([
      'photo',
      'video',
      'video',
    ]);
    expect(only(result.calls, 'delete-texture')).toHaveLength(2);
    expect(failures).toEqual([CROSSFADE]);
    expect(result.target.pool.handedOut).toBe(0);
  });
});

describe('targets and releases between two clips', () => {
  const incoming = photo('fixture:landscape', { end: 2_000_000 });
  const outgoingPhoto = photo('fixture:portrait');
  const outgoingVideo = videoLayer(0, 1_000_000, { in: 1_000_000, out: 2_000_000, speed: 1 });

  it('keeps the target counts constant over 100 frames and hands none out afterwards', async () => {
    const rig = makeRig();
    const target = createRenderTarget(rig.backend, 640, 360);
    const plan = withTransition('white', incoming, { id: CROSSFADE }, outgoingPhoto);
    rig.sources.setPlan(plan);

    for (let frame = 0; frame < 100; frame++) {
      await renderFrame(plan, frame * 4_000, target, rig.sources);
      expect(target.pool.handedOut).toBe(0);
    }

    expect(only(rig.calls, 'create')).toHaveLength(5);
    expect(only(rig.calls, 'delete')).toHaveLength(0);
    expect(target.pool.count).toBe(5);
    expect(only(rig.calls, 'create-program')).toHaveLength(1);
  });

  it('closes both source frames and takes no target when an upload throws', async () => {
    const rig = makeRig({ failOn: 'texture' });
    const target = createRenderTarget(rig.backend, 640, 360);
    const plan = withTransition('white', incoming, { id: CROSSFADE }, outgoingPhoto);

    await expect(renderFrame(plan, 100_000, target, rig.sources)).rejects.toThrow('texture failed');

    expect(only(rig.calls, 'close')).toHaveLength(2);
    expect(only(rig.calls, 'create')).toEqual([]);
  });

  it.each([
    ['the outgoing orientation draw', { failOnDraw: 3 }],
    ['the outgoing fit draw', { failOnDraw: 4 }],
    ['the shader pass', { failOn: 'run-program' }],
    ['the readback', { failOn: 'read' }],
    ['the present', { failOn: 'present' }],
  ] as const)(
    'releases every target and texture and ends the frame once when %s throws',
    async (_label, failure) => {
      const rig = makeRig(failure);
      const target = createRenderTarget(rig.backend, 640, 360);
      const plan = withTransition('white', incoming, { id: CROSSFADE }, outgoingVideo);
      let framesEnded = 0;
      const endFrame = target.pool.endFrame.bind(target.pool);
      target.pool.endFrame = () => {
        framesEnded++;
        endFrame();
      };

      await expect(
        renderFrame(plan, 100_000, target, rig.sources, { capture: true }),
      ).rejects.toThrow(/failed/);

      expect(target.pool.handedOut).toBe(0);
      expect(only(rig.calls, 'close')).toHaveLength(2);
      expect(only(rig.calls, 'delete-texture')).toHaveLength(1);
      expect(framesEnded).toBe(1);
    },
  );
});
