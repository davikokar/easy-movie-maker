import { useEffect, useRef, useState } from 'react';
import type { PlaybackController, PlaybackEnginePort } from '@moviemaker/app-state';
import type { EditPlan, Micros } from '@moviemaker/core';
import type { HostMessage, WorkerMessage } from '@moviemaker/engine';

import { askMediaSource } from './media-source-report';
import type { MediaSourceCommand, MediaSourceReport } from './media-source-report';
import { enginePortOver } from './playback-controller';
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
  /** The playback controller, attached to the worker while `controlled`. */
  controller?: Pick<PlaybackController, 'attachEngine'>;
  /** The controller draws: the view posts no `plan` and no `render` of its own, and `plan` only sizes the canvas. */
  controlled?: boolean;
  /** No picture to show: the canvas is hidden, since the engine cannot clear it. */
  hidden?: boolean;
}

// The canvas is controlled by the worker, so only the worker draws on it (architecture 8.2).
export function EngineView({
  plan,
  t,
  renderToken,
  lossToken,
  onMessage,
  controller,
  controlled = false,
  hidden = false,
}: EngineViewProps) {
  const container = useRef<HTMLDivElement>(null);
  const worker = useRef<Worker | undefined>(undefined);
  const [port, setPort] = useState<PlaybackEnginePort | undefined>(undefined);
  const attached = useRef(false);
  const size = canvasSizeFor(plan.canvas.aspect);
  const sizeRef = useRef(size);
  sizeRef.current = size;
  const postedSize = useRef(size);
  const requestId = useRef(0);
  // The ids of the renders posted, so an answer to a capture is not logged as one.
  const renderIds = useRef(new Set<number>());

  const post = (message: HostMessage, transfer: Transferable[] = []) =>
    worker.current?.postMessage(message, transfer);

  const nextRequestId = (): number => {
    requestId.current += 1;
    return requestId.current;
  };

  const noteRender = (id: number, t: Micros) => {
    renderIds.current.add(id);
    renderLog.push({ event: 'post', requestId: id, t });
  };

  const postRender = (t: Micros): number => {
    const id = nextRequestId();
    noteRender(id, t);
    post({ type: 'render', requestId: id, t });
    return id;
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
    setPort(
      enginePortOver(created, nextRequestId, (message) => {
        if (message.type === 'render') noteRender(message.requestId, message.t);
      }),
    );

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
          const id = nextRequestId();
          pending.set(id, { resolve, reject });
          post({ type: 'capture', requestId: id, t });
        }),
      renderAt: (t) =>
        new Promise<RenderAnswer>((resolve, reject) => {
          if (attached.current) {
            reject(new Error('the playback controller is attached: it draws'));
            return;
          }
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
      setPort(undefined);
    };
  }, [onMessage]);

  useEffect(() => {
    if (!controlled) post({ type: 'plan', plan });
  }, [plan, controlled]);

  useEffect(() => {
    const { width, height } = size;
    if (postedSize.current.width === width && postedSize.current.height === height) return;
    postedSize.current = size;
    post({ type: 'resize', width, height });
  }, [size.width, size.height]);

  // After the resize, which clears the canvas: attaching posts the plan and a render again.
  useEffect(() => {
    if (!controlled || controller === undefined || port === undefined) return;
    attached.current = true;
    const detach = controller.attachEngine(port);
    return () => {
      attached.current = false;
      detach();
    };
  }, [controller, controlled, port, size.width, size.height]);

  useEffect(() => {
    if (!controlled) postRender(t);
  }, [plan, t, renderToken, controlled]);

  useEffect(() => {
    if (lossToken > 0) post({ type: 'simulate-context-loss' });
  }, [lossToken]);

  return <div ref={container} hidden={hidden} />;
}
