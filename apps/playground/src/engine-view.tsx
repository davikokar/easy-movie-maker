import { useEffect, useRef } from 'react';
import type { EditPlan, Micros } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';

import { askMediaSource } from './media-source-report';
import type { MediaSourceCommand, MediaSourceReport } from './media-source-report';
import { RENDER_DELAY_MESSAGE } from './sync-play';

const CANVAS_WIDTH = 640;

export const canvasSizeFor = (aspect: { w: number; h: number }) => ({
  width: CANVAS_WIDTH,
  height: Math.round((CANVAS_WIDTH * aspect.h) / aspect.w),
});

/** The pixels of one frame, RGBA with rows top to bottom. */
export interface CapturedFrame {
  width: number;
  height: number;
  pixels: ArrayBuffer;
}

interface PlaygroundHook {
  /** Renders `t` and resolves with its pixels; rejects when the frame is skipped. */
  capture(t: Micros): Promise<CapturedFrame>;
  /** Posts one `render` at `t`, as the sync driver does, and resolves with its answer. */
  renderAt(t: Micros): Promise<RenderAnswer>;
  /** Makes the engine worker hold each `render` this many milliseconds before the engine sees it. */
  delayRenders(ms: number): void;
  /** Every `render` posted and every answer to one, in order; a spec clears it by setting `length` to 0. */
  renderLog: RenderLogEntry[];
  /** Asks the engine worker's media frame source for its statistics, or to dispose first. */
  mediaSource(command: MediaSourceCommand): Promise<MediaSourceReport>;
}

/** How the worker answered a render. */
export interface RenderAnswer {
  readonly t: Micros;
  readonly skipped: boolean;
}

export type RenderLogEntry =
  | { readonly event: 'post'; readonly requestId: number; readonly t: Micros }
  | {
      readonly event: 'answer';
      readonly requestId: number;
      readonly t: Micros;
      readonly type: 'frame-ready' | 'frame-skipped';
    };

const renderLog: RenderLogEntry[] = [];

const hookHost = globalThis as typeof globalThis & {
  moviemakerPlayground?: Partial<PlaygroundHook>;
};

interface PendingCapture {
  resolve(frame: CapturedFrame): void;
  reject(error: Error): void;
}

interface PendingRender {
  resolve(answer: RenderAnswer): void;
  reject(error: Error): void;
}

interface EngineViewProps {
  plan: EditPlan;
  t: Micros;
  /** Each change asks for another render at `t`. */
  renderToken: number;
  /** Each change after 0 asks the worker to lose its context. */
  lossToken: number;
  /** Must be stable: the worker is created once. */
  onMessage: (message: WorkerMessage) => void;
}

// The canvas is controlled by the worker, so only the worker draws on it (architecture 8.2).
export function EngineView({ plan, t, renderToken, lossToken, onMessage }: EngineViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker | undefined>(undefined);
  const size = canvasSizeFor(plan.canvas.aspect);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const postedSize = useRef(size);
  const requestId = useRef(0);
  // The ids of the renders posted, so an answer to a capture is not logged as one.
  const renderIds = useRef(new Set<number>());

  const post = (message: HostMessage, transfer: Transferable[] = []) =>
    worker.current?.postMessage(message, transfer);

  const postRender = (t: Micros): number => {
    requestId.current += 1;
    renderIds.current.add(requestId.current);
    renderLog.push({ event: 'post', requestId: requestId.current, t });
    post({ type: 'render', requestId: requestId.current, t });
    return requestId.current;
  };

  // A fresh canvas for each worker: a canvas can be transferred only once, also under StrictMode.
  useEffect(() => {
    const canvas = document.createElement('canvas');
    container.current?.append(canvas);
    const offscreen = canvas.transferControlToOffscreen();
    const created = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    created.addEventListener('message', (event: MessageEvent<WorkerMessage>) =>
      onMessage(event.data),
    );
    worker.current = created;
    postedSize.current = sizeRef.current;
    post({ type: 'init', canvas: offscreen, ...sizeRef.current }, [offscreen]);

    const pending = new Map<number, PendingCapture>();
    const renders = new Map<number, PendingRender>();
    created.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
      if (message.type === 'frame-ready' || message.type === 'frame-skipped') {
        if (renderIds.current.delete(message.requestId)) {
          renderLog.push({
            event: 'answer',
            requestId: message.requestId,
            t: message.t,
            type: message.type,
          });
        }
        const waiting = renders.get(message.requestId);
        if (waiting !== undefined) {
          renders.delete(message.requestId);
          waiting.resolve({ t: message.t, skipped: message.type === 'frame-skipped' });
        }
      }
      if (message.type !== 'frame-captured' && message.type !== 'frame-skipped') return;
      const settle = pending.get(message.requestId);
      if (settle === undefined) return;
      pending.delete(message.requestId);
      if (message.type === 'frame-captured') settle.resolve(message);
      else settle.reject(new Error(`capture skipped: ${message.reason}`));
    });
    hookHost.moviemakerPlayground = {
      ...hookHost.moviemakerPlayground,
      capture: (t) =>
        new Promise<CapturedFrame>((resolve, reject) => {
          requestId.current += 1;
          pending.set(requestId.current, { resolve, reject });
          post({ type: 'capture', requestId: requestId.current, t });
        }),
      renderAt: (t) =>
        new Promise<RenderAnswer>((resolve, reject) => {
          renders.set(postRender(t), { resolve, reject });
        }),
      delayRenders: (ms) => {
        if (!Number.isFinite(ms) || ms < 0)
          throw new RangeError(`the delay must be 0 or more, got ${ms}`);
        created.postMessage({ type: RENDER_DELAY_MESSAGE, ms });
      },
      renderLog,
      mediaSource: askMediaSource,
    };

    return () => {
      if (hookHost.moviemakerPlayground) {
        delete hookHost.moviemakerPlayground.capture;
        delete hookHost.moviemakerPlayground.renderAt;
        delete hookHost.moviemakerPlayground.delayRenders;
        delete hookHost.moviemakerPlayground.mediaSource;
      }
      for (const settle of pending.values())
        settle.reject(new Error('the engine view was unmounted'));
      for (const settle of renders.values())
        settle.reject(new Error('the engine view was unmounted'));
      created.terminate();
      canvas.remove();
      worker.current = undefined;
    };
  }, [onMessage]);

  useEffect(() => {
    post({ type: 'plan', plan });
  }, [plan]);

  useEffect(() => {
    const { width, height } = size;
    if (postedSize.current.width === width && postedSize.current.height === height) return;
    postedSize.current = size;
    post({ type: 'resize', width, height });
  }, [size.width, size.height]);

  useEffect(() => {
    postRender(t);
  }, [plan, t, renderToken]);

  useEffect(() => {
    if (lossToken > 0) post({ type: 'simulate-context-loss' });
  }, [lossToken]);

  return <div ref={container} />;
}
