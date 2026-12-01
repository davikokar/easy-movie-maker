import type { EditPlan } from '@moviemaker/core';
import { createWebGL2Backend } from '../backend/index';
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
import type { RenderTarget } from '../render/index';
import { nextContextState } from './context-state';
import type { ContextState } from './context-state';

export interface EngineWorkerOptions {
  /** K5: honours `simulate-context-loss`; without it the message is invalid. */
  readonly allowContextLossSimulation?: boolean;
}

export type CreateBackend = (canvas: OffscreenCanvas) => RenderBackend | undefined;

const largestSize = (limits: BackendLimits): number =>
  Math.min(limits.maxTextureSize, limits.maxViewportWidth, limits.maxViewportHeight);

const errorDetail = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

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
  let plan: EditPlan | undefined;
  let contextState: ContextState = 'ready';
  let restoreAfterLoss = false;

  const post = (message: WorkerMessage) => port.postMessage(message);
  const diagnostic = (value: EngineDiagnostic) => post({ type: 'diagnostic', diagnostic: value });
  const invalidMessage = (received: string) =>
    diagnostic({ code: 'invalid-message', severity: 'error', received });
  const skip = (message: Extract<HostMessage, { type: 'render' }>, reason: FrameSkipReason) =>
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
      diagnostic({ code: 'context-lost', severity: 'warning' });
    }
    contextState = nextContextState(contextState, 'loss');
  };

  const initialise = (message: Extract<HostMessage, { type: 'init' }>) => {
    if (target !== undefined) return invalidMessage(message.type);
    const backend = createBackend(message.canvas);
    if (backend === undefined) return diagnostic({ code: 'webgl2-unavailable', severity: 'error' });
    if (!sizeFits(backend.limits, message.width, message.height)) return;
    target = createRenderTarget(backend, message.width, message.height);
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

  const render = async (message: Extract<HostMessage, { type: 'render' }>) => {
    if (target === undefined) {
      invalidMessage(message.type);
      return skip(message, 'not-initialised');
    }
    // The loss event can come late, so the context is asked at every render (K1).
    if (contextState !== 'lost' && target.backend.isContextLost()) handleLoss();
    if (contextState === 'lost') return skip(message, 'context-lost');
    if (plan === undefined) return skip(message, 'no-plan');
    const recovering = contextState === 'restored';
    try {
      await renderFrame(plan, message.t, target);
    } catch (error) {
      diagnostic({ code: 'render-failed', severity: 'error', detail: errorDetail(error) });
      return skip(message, 'error');
    }
    if (recovering && contextState === 'restored') {
      contextState = nextContextState(contextState, 'recovery');
      diagnostic({ code: 'context-restored', severity: 'info' });
    }
    post({ type: 'frame-ready', requestId: message.requestId, t: message.t });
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
        return;
      case 'render':
        return render(message);
      case 'simulate-context-loss':
        if (!options.allowContextLossSimulation || target === undefined) {
          return invalidMessage(message.type);
        }
        if (target.backend.loseContext()) restoreAfterLoss = true;
        else diagnostic({ code: 'context-loss-unavailable', severity: 'info' });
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
