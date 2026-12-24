import type { EditPlan, Micros, VisualSegment } from '@moviemaker/core';
import { createWebGL2Backend, largestSize } from '../backend/index';
import type { RenderBackend } from '../backend/index';
import type { EngineDiagnostic } from '../protocol/index';
import { createSourceTextures } from '../source/index';
import type { FrameSource } from '../source/index';
import { createRenderTarget, renderFrame } from './render-frame';
import type { PresetUnavailable } from './render-frame';

export interface FrameRendererOptions {
  /** The picture's size in pixels: positive safe integers, else `RangeError`. */
  readonly width: number;
  readonly height: number;
  /** Where decoded pictures come from, as for `startEngineWorker`; the caller ends it. */
  readonly frameSource: FrameSource;
}

/** What a frame was drawn without. */
export type FrameProblem = Extract<
  EngineDiagnostic,
  { code: 'source-unavailable' | 'preset-unavailable' | 'preset-program-failed' }
>;

export type RenderedFrame =
  | {
      readonly status: 'drawn';
      /** The caller owns and closes it; `timestamp` is `t`, `duration` as asked, in microseconds. */
      readonly frame: VideoFrame;
      /** Empty when all was drawn. Each problem is listed once per plan, by the first frame that met it. */
      readonly problems: readonly FrameProblem[];
    }
  | { readonly status: 'context-lost' }
  /** `renderFrame` or the making of the `VideoFrame` threw; `detail` is for logs. */
  | { readonly status: 'failed'; readonly detail: string };

export interface FrameRenderer {
  /** Kept as received, uncopied; the problems may be listed again. */
  setPlan(plan: EditPlan): void;
  /** Draws the plan at `t` with the preview's `renderFrame`. One call at a time. Rejects only for
   *  misuse: no plan, a call before the last one settled, a call after `dispose`, or a `t` or
   *  `duration` that is not a safe integer (`t` ≥ 0, `duration` > 0). */
  render(t: Micros, duration: Micros): Promise<RenderedFrame>;
  /** Gives the graphics context up at once; a render under way still settles, and a frame it made
   *  is closed. Idempotent. */
  dispose(): void;
}

export type FrameRendererResult =
  | { readonly ok: true; readonly renderer: FrameRenderer }
  | {
      readonly ok: false;
      readonly diagnostic: Extract<
        EngineDiagnostic,
        { code: 'webgl2-unavailable' | 'invalid-size' }
      >;
    };

/** What `createFrameRendererWith` takes from outside, so Node tests run over a fake graphics backend. */
export interface FrameRendererInternals {
  readonly createCanvas: (width: number, height: number) => OffscreenCanvas;
  readonly createBackend: (canvas: OffscreenCanvas) => RenderBackend | undefined;
  readonly makeFrame: (
    canvas: OffscreenCanvas,
    init: { readonly timestamp: number; readonly duration: number },
  ) => VideoFrame;
}

const LOST: RenderedFrame = { status: 'context-lost' };
const DISPOSED: RenderedFrame = { status: 'failed', detail: 'the frame renderer was disposed' };

const MAX_PRESET_ID_LENGTH = 64;
const MAX_PROGRAM_LOG_LENGTH = 512;

const errorDetail = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const segmentAt = (plan: EditPlan, t: Micros): VisualSegment | undefined =>
  plan.visual.find((segment) => segment.start <= t && t < segment.end);

const requireSize = (name: string, value: number): void => {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive safe integer, got ${value}`);
  }
};

export function createFrameRendererWith(
  options: FrameRendererOptions,
  internals: FrameRendererInternals,
): FrameRendererResult {
  const { width, height, frameSource } = options;
  requireSize('width', width);
  requireSize('height', height);

  const canvas = internals.createCanvas(width, height);
  const backend = internals.createBackend(canvas);
  if (backend === undefined) {
    return { ok: false, diagnostic: { code: 'webgl2-unavailable', severity: 'error' } };
  }
  const maximum = largestSize(backend.limits);
  if (width > maximum || height > maximum) {
    backend.loseContext();
    return {
      ok: false,
      diagnostic: { code: 'invalid-size', severity: 'error', width, height, maximum },
    };
  }

  // Problems met but not yet handed out, and those handed out for the current plan; both by key.
  const pending = new Map<string, FrameProblem>();
  const listed = new Set<string>();
  // The render target remembers a failed program and tells no one twice, so a later plan needs this.
  const failedPrograms = new Map<string, FrameProblem>();
  const note = (key: string, problem: FrameProblem) => {
    if (!listed.has(key) && !pending.has(key)) pending.set(key, problem);
  };

  const target = createRenderTarget(backend, width, height, (presetId, error) => {
    const id = presetId.slice(0, MAX_PRESET_ID_LENGTH);
    const problem: FrameProblem = {
      code: 'preset-program-failed',
      severity: 'error',
      presetId: id,
      stage: error.stage,
      detail: error.log.slice(0, MAX_PROGRAM_LOG_LENGTH),
    };
    failedPrograms.set(presetId, problem);
  });
  const sources = createSourceTextures(backend, frameSource, (assetId, reason) =>
    note(JSON.stringify(['source', assetId, reason]), {
      code: 'source-unavailable',
      severity: 'warning',
      assetId,
      reason,
    }),
  );
  const noteUnavailable = (preset: PresetUnavailable) => {
    const presetId = preset.presetId.slice(0, MAX_PRESET_ID_LENGTH);
    note(JSON.stringify(['preset', presetId, preset.slot, preset.reason]), {
      code: 'preset-unavailable',
      severity: 'warning',
      presetId,
      slot: preset.slot,
      reason: preset.reason,
    });
  };

  let plan: EditPlan | undefined;
  // The segment the photo textures were last trimmed for.
  let shownKnown = false;
  let shown: VisualSegment | undefined;
  let busy = false;
  let disposed = false;
  let lost = false;
  // No preventDefault: the browser then never restores the context, and a loss is final.
  backend.onContextLost(() => {
    lost = true;
  });

  // Why a render cannot give its frame, if it cannot: the renderer was ended, or the context is gone.
  const stopped = (): RenderedFrame | undefined => {
    if (disposed) return DISPOSED;
    if (lost || backend.isContextLost()) {
      lost = true;
      return LOST;
    }
    return undefined;
  };

  // Only the photos of the segment on show stay on the graphics card (FR4).
  const keepPhotosOf = (current: EditPlan, segment: VisualSegment | undefined) => {
    if (shownKnown && shown === segment) return;
    sources.setPlan({ ...current, visual: segment === undefined ? [] : [segment] });
    shownKnown = true;
    shown = segment;
  };

  const draw = async (current: EditPlan, t: Micros, duration: Micros): Promise<RenderedFrame> => {
    const segment = segmentAt(current, t);
    let frame: VideoFrame;
    try {
      keepPhotosOf(current, segment);
      const result = await renderFrame(current, t, target, sources, {
        onPresetUnavailable: noteUnavailable,
      });
      if (result.status === 'context-lost') {
        lost = true;
        return stopped() ?? LOST;
      }
      // Nothing is awaited between the last draw and the frame: the canvas keeps no picture after the task.
      frame = internals.makeFrame(canvas, { timestamp: t, duration });
    } catch (error) {
      return stopped() ?? { status: 'failed', detail: errorDetail(error) };
    }
    const ended = stopped();
    if (ended !== undefined) {
      frame.close();
      return ended;
    }
    const transitionId = segment?.transition?.preset.id;
    const failed = transitionId === undefined ? undefined : failedPrograms.get(transitionId);
    if (transitionId !== undefined && failed !== undefined) {
      note(JSON.stringify(['program', transitionId]), failed);
    }
    const problems = [...pending.values()];
    for (const key of pending.keys()) listed.add(key);
    pending.clear();
    return { status: 'drawn', frame, problems };
  };

  const renderer: FrameRenderer = {
    setPlan(next) {
      plan = next;
      pending.clear();
      listed.clear();
      shownKnown = false;
      shown = undefined;
    },

    async render(t, duration) {
      if (disposed) throw new Error('the frame renderer was disposed');
      if (busy) throw new Error('a render is still under way');
      if (!Number.isSafeInteger(t) || t < 0) {
        throw new RangeError(`t must be a non-negative safe integer, got ${t}`);
      }
      if (!Number.isSafeInteger(duration) || duration < 1) {
        throw new RangeError(`duration must be a positive safe integer, got ${duration}`);
      }
      if (plan === undefined) throw new Error('no plan was set');
      const before = stopped();
      if (before !== undefined) return before;
      busy = true;
      try {
        return await draw(plan, t, duration);
      } finally {
        busy = false;
      }
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      backend.loseContext();
    },
  };
  return { ok: true, renderer };
}

/** Makes its own `OffscreenCanvas` and WebGL2 context, in whichever worker calls it. */
export function createFrameRenderer(options: FrameRendererOptions): FrameRendererResult {
  return createFrameRendererWith(options, {
    createCanvas: (width, height) => new OffscreenCanvas(width, height),
    createBackend: createWebGL2Backend,
    makeFrame: (canvas, init) => new VideoFrame(canvas, init),
  });
}
