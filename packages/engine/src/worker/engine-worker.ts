import type { EditPlan } from '@moviemaker/core';
import { createWebGL2Backend, largestSize } from '../backend/index';
import type { BackendLimits, RenderBackend } from '../backend/index';
import { describeReceived, parseHostMessage } from '../protocol/parse';
import type {
  EngineDiagnostic,
  EnginePort,
  FrameSkipReason,
  HostMessage,
  WorkerMessage,
} from '../protocol/index';
import { createRenderTarget, renderFrame } from '../render/index';
import type { PresetUnavailable, RenderTarget } from '../render/index';
import { NO_FRAME_SOURCE, createSourceTextures } from '../source/index';
import type { FrameSource, SourceTextures } from '../source/index';
import { nextContextState } from './context-state';
import type { ContextState } from './context-state';

export interface EngineWorkerOptions {
  /** K5: honours `simulate-context-loss`; without it the message is invalid. */
  readonly allowContextLossSimulation?: boolean;
  /** X1: honours `capture`; without it the message is invalid. */
  readonly allowFrameCapture?: boolean;
  /** S4: where decoded pictures come from; without it every source is unavailable. */
  readonly frameSource?: FrameSource;
}

export type CreateBackend = (canvas: OffscreenCanvas) => RenderBackend | undefined;

const errorDetail = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const MAX_PRESET_ID_LENGTH = 64;
const MAX_PROGRAM_LOG_LENGTH = 512;

/**
 * The message loop of the engine worker. Messages are handled one at a time, in arrival order, and every valid
 * `render` gets exactly one reply (P6). `createBackend` is injected so tests can pass a fake GPU (W1).
 */
export function runEngineWorker(
  port: EnginePort,
  options: EngineWorkerOptions,
  createBackend: CreateBackend,
): void {
  let target: RenderTarget | undefined;
  let sources: SourceTextures | undefined;
  let plan: EditPlan | undefined;
  let contextState: ContextState = 'ready';
  let restoreAfterLoss = false;
  // Keys of the unavailable presets already reported for the current plan.
  const reportedPresets = new Set<string>();

  const post = (message: WorkerMessage) => port.postMessage(message);
  const diagnostic = (value: EngineDiagnostic) => post({ type: 'diagnostic', diagnostic: value });
  const invalidMessage = (received: string) =>
    diagnostic({ code: 'invalid-message', severity: 'error', received });
  type RenderRequest = Extract<HostMessage, { type: 'render' | 'capture' }>;
  const skip = (message: RenderRequest, reason: FrameSkipReason) =>
    post({ type: 'frame-skipped', requestId: message.requestId, t: message.t, reason });

  // True when the size fits; otherwise answers with `invalid-size` (P4).
  const sizeFits = (limits: BackendLimits, width: number, height: number): boolean => {
    const maximum = largestSize(limits);
    if (width <= maximum && height <= maximum) return true;
    diagnostic({ code: 'invalid-size', severity: 'error', width, height, maximum });
    return false;
  };

  // K2: the pool forgets its targets, and one `context-lost` is posted per loss.
  const handleLoss = () => {
    if (contextState !== 'lost') {
      target?.pool.invalidate();
      target?.programs.forgetAll();
      sources?.forgetAll();
      diagnostic({ code: 'context-lost', severity: 'warning' });
    }
    contextState = nextContextState(contextState, 'loss');
  };

  const reportPresetUnavailable = (preset: PresetUnavailable) => {
    const presetId = preset.presetId.slice(0, MAX_PRESET_ID_LENGTH);
    const key = JSON.stringify([presetId, preset.slot, preset.reason]);
    if (reportedPresets.has(key)) return;
    reportedPresets.add(key);
    diagnostic({
      code: 'preset-unavailable',
      severity: 'warning',
      presetId,
      slot: preset.slot,
      reason: preset.reason,
    });
  };

  const initialise = (message: Extract<HostMessage, { type: 'init' }>) => {
    if (target !== undefined) return invalidMessage(message.type);
    const backend = createBackend(message.canvas);
    if (backend === undefined) return diagnostic({ code: 'webgl2-unavailable', severity: 'error' });
    if (!sizeFits(backend.limits, message.width, message.height)) return;
    target = createRenderTarget(backend, message.width, message.height, (presetId, error) =>
      diagnostic({
        code: 'preset-program-failed',
        severity: 'error',
        presetId,
        stage: error.stage,
        detail: error.log.slice(0, MAX_PROGRAM_LOG_LENGTH),
      }),
    );
    sources = createSourceTextures(
      backend,
      options.frameSource ?? NO_FRAME_SOURCE,
      (assetId, reason) =>
        diagnostic({ code: 'source-unavailable', severity: 'warning', assetId, reason }),
    );
    // Without preventDefault the browser never restores the context.
    backend.onContextLost((event) => {
      event.preventDefault();
      handleLoss();
      if (restoreAfterLoss) {
        restoreAfterLoss = false;
        setTimeout(() => backend.restoreContext(), 0);
      }
    });
    backend.onContextRestored(() => {
      contextState = nextContextState(contextState, 'restoration');
    });
    post({
      type: 'ready',
      maxTextureSize: backend.limits.maxTextureSize,
      renderer: backend.renderer,
    });
  };

  const render = async (message: RenderRequest) => {
    if (target === undefined || sources === undefined) {
      invalidMessage(message.type);
      return skip(message, 'not-initialised');
    }
    // The loss event can come late, so the context is asked at every render (K1).
    if (contextState !== 'lost' && target.backend.isContextLost()) handleLoss();
    if (contextState === 'lost') return skip(message, 'context-lost');
    if (plan === undefined) return skip(message, 'no-plan');
    const recovering = contextState === 'restored';
    let result: Awaited<ReturnType<typeof renderFrame>>;
    try {
      result = await renderFrame(plan, message.t, target, sources, {
        capture: message.type === 'capture',
        onPresetUnavailable: reportPresetUnavailable,
      });
    } catch (error) {
      // Whatever the GPU threw on a lost context is the loss, not a failed frame.
      if (target.backend.isContextLost()) {
        handleLoss();
        return skip(message, 'context-lost');
      }
      diagnostic({ code: 'render-failed', severity: 'error', detail: errorDetail(error) });
      return skip(message, 'error');
    }
    if (result.status === 'context-lost') {
      if (target.backend.isContextLost()) handleLoss();
      return skip(message, 'context-lost');
    }
    if (recovering && contextState === 'restored') {
      contextState = nextContextState(contextState, 'recovery');
      diagnostic({ code: 'context-restored', severity: 'info' });
    }
    if (result.pixels === undefined) {
      post({ type: 'frame-ready', requestId: message.requestId, t: message.t });
      return;
    }
    const pixels = result.pixels.buffer as ArrayBuffer;
    port.postMessage(
      {
        type: 'frame-captured',
        requestId: message.requestId,
        t: message.t,
        width: target.width,
        height: target.height,
        pixels,
      },
      { transfer: [pixels] },
    );
  };

  const handle = async (data: unknown) => {
    const message = parseHostMessage(data);
    if (message === undefined) return invalidMessage(describeReceived(data));
    switch (message.type) {
      case 'init':
        return initialise(message);
      case 'resize':
        if (target === undefined) return invalidMessage(message.type);
        if (sizeFits(target.backend.limits, message.width, message.height)) {
          target.resize(message.width, message.height);
        }
        return;
      case 'plan':
        // Kept as received: no copy, no normalisation (P2).
        plan = message.plan;
        sources?.setPlan(plan);
        reportedPresets.clear();
        return;
      case 'render':
        return render(message);
      case 'capture':
        if (!options.allowFrameCapture) return invalidMessage(message.type);
        return render(message);
      case 'simulate-context-loss':
        if (!options.allowContextLossSimulation || target === undefined) {
          return invalidMessage(message.type);
        }
        // The loss event may fire inside loseContext(), so the flag is set first (G3).
        restoreAfterLoss = true;
        if (!target.backend.loseContext()) {
          restoreAfterLoss = false;
          diagnostic({ code: 'context-loss-unavailable', severity: 'info' });
        }
        return;
    }
  };

  let queue: Promise<void> = Promise.resolve();
  port.addEventListener('message', (event) => {
    queue = queue
      .then(() => handle(event.data))
      .catch((error: unknown) =>
        diagnostic({ code: 'render-failed', severity: 'error', detail: errorDetail(error) }),
      );
  });
}

/** W1: the worker file of an app calls this with its global scope. */
export function startEngineWorker(port: EnginePort, options: EngineWorkerOptions = {}): void {
  runEngineWorker(port, options, createWebGL2Backend);
}
