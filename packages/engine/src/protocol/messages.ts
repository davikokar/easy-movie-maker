import type { EditPlan, Micros } from '@moviemaker/core';

/** UI thread to worker. Every field is plain data except `init.canvas`, which is transferred (P1). */
export type HostMessage =
  | { type: 'init'; canvas: OffscreenCanvas; width: number; height: number }
  | { type: 'resize'; width: number; height: number }
  | { type: 'plan'; plan: EditPlan }
  | { type: 'render'; requestId: number; t: Micros }
  | { type: 'simulate-context-loss' }
  /** X1, development only: like `render`, but replies with the pixels. */
  | { type: 'capture'; requestId: number; t: Micros };

export type FrameSkipReason = 'not-initialised' | 'no-plan' | 'context-lost' | 'error';

/** Worker to UI thread. */
export type WorkerMessage =
  | { type: 'ready'; maxTextureSize: number; renderer: string }
  | { type: 'frame-ready'; requestId: number; t: Micros }
  | { type: 'frame-skipped'; requestId: number; t: Micros; reason: FrameSkipReason }
  /** P1's second exception: `pixels` is transferred, RGBA, rows top to bottom. */
  | {
      type: 'frame-captured';
      requestId: number;
      t: Micros;
      width: number;
      height: number;
      pixels: ArrayBuffer;
    }
  | { type: 'diagnostic'; diagnostic: EngineDiagnostic };

/** Separate from the plan's `Diagnostic`; codes and values only, never UI text (P5). */
export type EngineDiagnostic =
  | { code: 'webgl2-unavailable'; severity: 'error' }
  | { code: 'context-lost'; severity: 'warning' }
  | { code: 'context-restored'; severity: 'info' }
  | { code: 'context-loss-unavailable'; severity: 'info' }
  /** `received` is the message's `type` when it has one, else its `typeof`. */
  | { code: 'invalid-message'; severity: 'error'; received: string }
  | { code: 'invalid-size'; severity: 'error'; width: number; height: number; maximum: number }
  | { code: 'render-failed'; severity: 'error'; detail: string }
  /** S8: the layer is drawn as the project background; once per asset and reason until the next plan. */
  | {
      code: 'source-unavailable';
      severity: 'warning';
      assetId: string;
      reason: 'none' | 'error' | 'invalid-frame';
    };

/** The part of a worker global scope or `MessagePort` that the engine uses (W2). */
export interface EnginePort {
  postMessage(message: WorkerMessage, options?: StructuredSerializeOptions): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}
