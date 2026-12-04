import { useEffect, useRef } from 'react';
import type { EditPlan, Micros } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';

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
}

const hookHost = globalThis as typeof globalThis & {
  moviemakerPlayground?: Partial<PlaygroundHook>;
};

interface PendingCapture {
  resolve(frame: CapturedFrame): void;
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

  const post = (message: HostMessage, transfer: Transferable[] = []) =>
    worker.current?.postMessage(message, transfer);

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
    created.addEventListener('message', (event: MessageEvent<WorkerMessage>) => {
      const message = event.data;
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
    };

    return () => {
      if (hookHost.moviemakerPlayground) delete hookHost.moviemakerPlayground.capture;
      for (const settle of pending.values())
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
    requestId.current += 1;
    post({ type: 'render', requestId: requestId.current, t });
  }, [plan, t, renderToken]);

  useEffect(() => {
    if (lossToken > 0) post({ type: 'simulate-context-loss' });
  }, [lossToken]);

  return <div ref={container} />;
}
