import type { PreparedAudioSource } from '@moviemaker/audio';
import { createFrameRenderer } from '@moviemaker/engine';
import type {
  FrameRenderer,
  FrameRendererOptions,
  FrameRendererResult,
  FrameSource,
} from '@moviemaker/engine';
import {
  createMediaFrameSource,
  createMovieWriter,
  createPreparedAudioSource,
} from '@moviemaker/media';
import type {
  MediaFrameSource,
  MovieBlockSink,
  MovieWriter,
  MovieWriterSettings,
} from '@moviemaker/media';
import type { AppPaths, MediaAccess } from '@moviemaker/platform';

import type { ExportFailure } from './controller';
import { createMixSound, encodeMovie } from './encode-movie';
import type { EncodeParts, EncodeResult } from './encode-movie';
import { readHostMessage } from './export-protocol';
import type { ExportStartMessage, ExportWorkerMessage } from './export-protocol';

/** The worker's side; a dedicated worker's `self` fits. */
export interface ExportWorkerPort {
  postMessage(message: unknown, options?: StructuredSerializeOptions): void;
  addEventListener(type: 'message', listener: (event: { data: unknown }) => void): void;
}

export interface ExportWorkerOptions {
  /** The worker's own adapters; adapters never cross a message. */
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
  /** Default: `media`'s frame source over `access`, with no time limit of its own. */
  readonly frameSource?: FrameSource;
  /** Default: `media`'s prepared-audio reader over `access` and `appPaths`. */
  readonly soundSource?: PreparedAudioSource;
}

/** What Node tests replace: neither WebGL2 nor WebCodecs is there. */
export interface ExportWorkerInternals {
  readonly createRenderer: (options: FrameRendererOptions) => FrameRendererResult;
  readonly createWriter: (settings: MovieWriterSettings, write: MovieBlockSink) => MovieWriter;
}

// The longest time a timer can have: a larger one fires at once. The watchdog alone decides how
// long a picture may take.
const LONGEST_TIMER_MS = 2_147_483_647;

const REAL_INTERNALS: ExportWorkerInternals = {
  createRenderer: createFrameRenderer,
  createWriter: createMovieWriter,
};

const text = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** An app's worker file calls it once with its global scope, before anything is awaited. */
export function startExportWorker(port: ExportWorkerPort, options: ExportWorkerOptions): void {
  startExportWorkerWith(port, options, REAL_INTERNALS);
}

/** `startExportWorker` over `internals`. */
export function startExportWorkerWith(
  port: ExportWorkerPort,
  options: ExportWorkerOptions,
  internals: ExportWorkerInternals,
): void {
  let phase: 'idle' | 'running' | 'ended' = 'idle';
  // The page asked for a stop, or refused a block; a failure met after it is not told.
  let stopRequested = false;
  // The page broke the protocol; this ending beats every other.
  let broken: ExportFailure | undefined;
  const stopping = new AbortController();
  let openBlock: { readonly id: number; resolve(): void; reject(error: Error): void } | undefined;
  let blocksClosed = false;
  let lastBlockId = 0;

  function end(message: ExportWorkerMessage): void {
    phase = 'ended';
    port.postMessage(message);
  }

  // WP5: before the writer is cancelled, since its cancel waits for a sink that does not answer.
  function rejectOpenBlock(reason: string): void {
    blocksClosed = true;
    const block = openBlock;
    openBlock = undefined;
    block?.reject(new Error(reason));
  }

  function breakContract(message: string): void {
    const failure: ExportFailure = { code: 'worker-failed', message };
    if (phase === 'idle') {
      end({ type: 'failed', failure });
      return;
    }
    broken ??= failure;
    stopping.abort();
    rejectOpenBlock(message);
  }

  const writeBlock: MovieBlockSink = (position, data) =>
    new Promise<void>((resolve, reject) => {
      if (blocksClosed) {
        reject(new Error('the export is ending'));
        return;
      }
      if (openBlock !== undefined) {
        reject(new Error('a block is still waiting for its answer'));
        return;
      }
      lastBlockId += 1;
      openBlock = { id: lastBlockId, resolve, reject };
      try {
        port.postMessage(
          { type: 'block', id: lastBlockId, position, bytes: data.buffer },
          { transfer: [data.buffer] },
        );
      } catch (error) {
        openBlock = undefined;
        broken ??= { code: 'worker-failed', message: text(error) };
        reject(error instanceof Error ? error : new Error(text(error)));
      }
    });

  function onWritten(id: number, ok: boolean): void {
    if (openBlock?.id !== id) return;
    const block = openBlock;
    openBlock = undefined;
    if (ok) {
      block.resolve();
      return;
    }
    stopRequested = true;
    stopping.abort();
    blocksClosed = true;
    block.reject(new Error('the page refused the block'));
  }

  function onStop(): void {
    if (phase === 'idle') {
      end({ type: 'stopped' });
      return;
    }
    if (phase === 'ended') return;
    stopRequested = true;
    stopping.abort();
    rejectOpenBlock('the export was stopped');
  }

  function endingOf(result: EncodeResult): ExportWorkerMessage {
    if (broken !== undefined) return { type: 'failed', failure: broken };
    if (result.status === 'finished') return { type: 'finished', bytes: result.bytes };
    if (result.status === 'failed' && !stopRequested) {
      return { type: 'failed', failure: result.failure };
    }
    return { type: 'stopped' };
  }

  async function run(start: ExportStartMessage): Promise<void> {
    let ownSource: MediaFrameSource | undefined;
    let renderer: FrameRenderer | undefined;
    let cancelWriter: (() => Promise<void>) | undefined;
    let result: EncodeResult;
    try {
      const frameSource: FrameSource =
        options.frameSource ??
        (ownSource = createMediaFrameSource(options.access, {
          maxDecoders: start.maxDecoders,
          tuning: { requestTimeoutMs: LONGEST_TIMER_MS },
        }));
      const { width, height } = start.movie.video;
      const made = internals.createRenderer({ width, height, frameSource });
      if (!made.ok) {
        result = {
          status: 'failed',
          failure: {
            code: 'renderer-unavailable',
            message: `the renderer cannot be made (${made.diagnostic.code})`,
          },
        };
      } else {
        renderer = made.renderer;
        const writer = internals.createWriter(start.movie, writeBlock);
        // Once for each caller: the loop cuts a writer call short, and the clean-up ends it again.
        let cancelled: Promise<void> | undefined;
        cancelWriter = () =>
          (cancelled ??= (async () => {
            try {
              await writer.cancel();
            } catch {
              // `cancel` never rejects; if it does, the rest is still ended.
            }
          })());
        const parts: EncodeParts = {
          renderer: made.renderer,
          writer: {
            addFrame: (frame) => writer.addFrame(frame),
            addAudio: (from, samples) => writer.addAudio(from, samples),
            finish: () => writer.finish(),
            cancel: cancelWriter,
          },
          makeSound: (plan) =>
            createMixSound(
              plan,
              options.soundSource ??
                createPreparedAudioSource({ access: options.access, appPaths: options.appPaths }),
            ),
          send: (message) => port.postMessage(message),
        };
        result = await encodeMovie(parts, start, stopping.signal);
      }
    } catch (error) {
      result = { status: 'failed', failure: { code: 'worker-failed', message: text(error) } };
    }

    // WP3: each part once, in this order, and the rest also when one throws.
    rejectOpenBlock('the worker is ending');
    const steps: (() => unknown)[] = [
      () => (result.status === 'finished' ? undefined : cancelWriter?.()),
      () => renderer?.dispose(),
      () => ownSource?.dispose(),
    ];
    for (const step of steps) {
      try {
        await step();
      } catch {
        // The ending is already decided; the next part is still ended.
      }
    }
    end(endingOf(result));
  }

  // WP1: nothing is awaited before this listens.
  port.addEventListener('message', (event) => {
    if (phase === 'ended') return;
    const message = readHostMessage(event.data);
    if (message === undefined) {
      breakContract('the page sent a message that is not of the protocol');
      return;
    }
    switch (message.type) {
      case 'stop':
        onStop();
        return;
      case 'written':
        if (phase === 'idle') breakContract('the first message was not a start');
        else onWritten(message.id, message.ok);
        return;
      case 'start':
        if (phase !== 'idle') {
          breakContract('a second start');
          return;
        }
        phase = 'running';
        run(message).catch(() => undefined);
        return;
    }
  });
}
