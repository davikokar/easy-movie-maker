import type { PreparedAudioSource } from '@moviemaker/audio';
import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment, EditPlan } from '@moviemaker/core';
import type { FrameProblem, FrameRendererOptions, FrameRendererResult } from '@moviemaker/engine';
import { createMediaFrameSource } from '@moviemaker/media';
import type * as MediaModule from '@moviemaker/media';
import type {
  FrameSourceStats,
  MediaFrameRequest,
  MediaFrameSource,
  MovieWriter,
  MovieWriterFailure,
  MovieWriterResult,
} from '@moviemaker/media';
import { createFakePlatform } from '@moviemaker/platform/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ExportHostMessage, ExportStartMessage, ExportWorkerMessage } from './export-protocol';
import { startExportWorkerWith } from './export-worker';
import type { ExportWorkerPort } from './export-worker';

vi.mock('@moviemaker/media', async (importOriginal) => {
  const original = await importOriginal<typeof MediaModule>();
  return { ...original, createMediaFrameSource: vi.fn(original.createMediaFrameSource) };
});

// ---------------------------------------------------------------------------------------------
// The fakes: a worker port, a renderer, a writer, and a source of sound, over one merged log
// ---------------------------------------------------------------------------------------------

const OK: MovieWriterResult<undefined> = { ok: true, value: undefined };
const NO_STATS: FrameSourceStats = {
  decoders: 0,
  openReaders: 0,
  cachedFrames: 0,
  cachedBytes: 0,
  pending: 0,
  handedOut: 0,
};
const LAST_MESSAGES = new Set(['finished', 'failed', 'stopped']);

async function flush(): Promise<void> {
  for (let i = 0; i < 300; i++) await Promise.resolve();
}

interface Posted {
  readonly message: ExportWorkerMessage;
  readonly transfer: readonly Transferable[] | undefined;
}

interface FakeFrame {
  closed: number;
  close(): void;
}

type RenderAnswer = 'drawn' | 'hold' | 'throw' | 'hold-then-throw' | readonly FrameProblem[];
type WriterKind = 'frame' | 'audio' | 'finish';
type SoundAnswer = 'silent' | 'missing' | 'hang';

const lostPicture: FrameProblem = {
  code: 'source-unavailable',
  severity: 'warning',
  assetId: 'asset-a',
  reason: 'none',
};

const track: AudioSegment = {
  kind: 'music',
  clipId: asClipId('clip'),
  assetId: asAssetId('asset-music'),
  fingerprint: 'fp-music',
  start: 0,
  end: 1_000_000,
  mapping: { in: 0, out: 1_000_000, speed: 1 },
  pitch: 'preserve',
  gain: { level: 1, ramps: [] },
};

interface StartOptions {
  readonly frames?: number;
  readonly sound?: boolean;
  readonly assetIds?: readonly string[];
  readonly fingerprints?: readonly string[];
}

// 10 frames a second: 10 frames are a second, which is 48 000 frames of sound.
function startMessage(options: StartOptions = {}): ExportStartMessage {
  const frames = options.frames ?? 3;
  const sound = options.sound ?? false;
  return {
    type: 'start',
    plan: { audio: sound ? [track] : [], visual: [], diagnostics: [] } as unknown as EditPlan,
    movie: {
      container: 'mp4',
      video: {
        codec: 'h264',
        codecString: 'avc1.640028',
        width: 320,
        height: 180,
        frameRate: { num: 10, den: 1 },
        bitrate: 1_000_000,
      },
      ...(sound ? { audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 128_000 } } : {}),
    } as ExportStartMessage['movie'],
    frameCount: frames,
    soundFrames: sound ? Math.round(frames * 4800) : 0,
    maxDecoders: 2,
    accepted: {
      assetIds: (options.assetIds ?? []).map(asAssetId),
      fingerprints: options.fingerprints ?? [],
    },
  };
}

function rig() {
  const log: string[] = [];
  const posted: Posted[] = [];
  let listener: ((event: { data: unknown }) => void) | undefined;
  const port: ExportWorkerPort = {
    postMessage(message, options) {
      const typed = message as ExportWorkerMessage;
      log.push(`post ${typed.type}`);
      posted.push({ message: typed, transfer: options?.transfer });
    },
    addEventListener(_type, next) {
      listener = next;
    },
  };

  const behaviour: {
    renderer: 'ok' | 'no-webgl2' | 'too-large';
    render: (call: number) => RenderAnswer;
    writer: (kind: WriterKind, call: number) => 'ok' | MovieWriterFailure;
    sound: SoundAnswer;
    blocks: boolean;
    unawaitedBlock: boolean;
    rendererDisposeThrows: boolean;
    writerCancelThrows: boolean;
    sourceDisposeThrows: boolean;
  } = {
    renderer: 'ok',
    render: () => 'drawn',
    writer: () => 'ok',
    sound: 'silent',
    blocks: true,
    unawaitedBlock: false,
    rendererDisposeThrows: false,
    writerCancelThrows: false,
    sourceDisposeThrows: false,
  };
  const count = {
    rendererMade: 0,
    rendererDisposed: 0,
    writerMade: 0,
    cancels: 0,
    sourcesMade: 0,
    sourcesDisposed: 0,
    readersOpened: 0,
    readersClosed: 0,
    renders: 0,
    framesClosed: 0,
    frames: 0,
  };
  const rendererOptions: FrameRendererOptions[] = [];
  const sourceOptions: unknown[] = [];
  let heldRender: (() => void) | undefined;
  let furthest = 0;
  let openWrite: Promise<unknown> | undefined;

  vi.mocked(createMediaFrameSource).mockImplementation((_access, options) => {
    count.sourcesMade += 1;
    sourceOptions.push(options);
    const source: MediaFrameSource = {
      frame: () => Promise.resolve(undefined),
      stats: () => NO_STATS,
      dispose() {
        count.sourcesDisposed += 1;
        log.push('dispose source');
        if (behaviour.sourceDisposeThrows) throw new Error('the source would not end');
      },
    };
    return source;
  });

  const soundSource: PreparedAudioSource = {
    open() {
      if (behaviour.sound === 'missing') {
        return Promise.resolve({
          ok: false,
          failure: { code: 'not-prepared', message: 'not prepared' },
        });
      }
      count.readersOpened += 1;
      return Promise.resolve({
        ok: true,
        value: {
          sampleRate: 48_000,
          channels: 2,
          frames: 1_000_000,
          read(_start, into, readOptions) {
            if (behaviour.sound === 'hang') {
              return new Promise((resolve) => {
                readOptions?.signal?.addEventListener(
                  'abort',
                  () => resolve({ ok: false, failure: { code: 'aborted', message: 'aborted' } }),
                  { once: true },
                );
              });
            }
            into.fill(0.1);
            return Promise.resolve({ ok: true, value: into.length / 2 });
          },
          close() {
            count.readersClosed += 1;
            log.push('reader closed');
          },
        },
      });
    },
  };

  function createRenderer(options: FrameRendererOptions): FrameRendererResult {
    rendererOptions.push(options);
    if (behaviour.renderer === 'no-webgl2') {
      return { ok: false, diagnostic: { code: 'webgl2-unavailable', severity: 'error' } };
    }
    if (behaviour.renderer === 'too-large') {
      return {
        ok: false,
        diagnostic: {
          code: 'invalid-size',
          severity: 'error',
          width: options.width,
          height: options.height,
          maximum: 128,
        },
      };
    }
    count.rendererMade += 1;
    return {
      ok: true,
      renderer: {
        setPlan() {},
        async render(t, duration) {
          const answer = behaviour.render(count.renders++);
          if (answer === 'throw') throw new Error('the picture exploded');
          if (answer === 'hold' || answer === 'hold-then-throw') {
            await new Promise<void>((resolve) => {
              heldRender = resolve;
            });
            if (answer === 'hold-then-throw') throw new Error('the picture exploded late');
          }
          const frame: FakeFrame = {
            closed: 0,
            close() {
              frame.closed += 1;
              count.framesClosed += 1;
            },
          };
          count.frames += 1;
          void t;
          void duration;
          return {
            status: 'drawn',
            frame: frame as unknown as VideoFrame,
            problems: typeof answer === 'string' ? [] : answer,
          };
        },
        dispose() {
          count.rendererDisposed += 1;
          log.push('dispose renderer');
          if (behaviour.rendererDisposeThrows) throw new Error('the renderer would not end');
        },
      },
    };
  }

  function createWriter(
    _settings: unknown,
    sink: (position: number, data: Uint8Array<ArrayBuffer>) => Promise<void>,
  ): MovieWriter {
    count.writerMade += 1;
    async function put(position: number): Promise<MovieWriterResult<never> | undefined> {
      const bytes = new Uint8Array([1, 2, 3, 4]);
      openWrite = sink(position, bytes);
      try {
        await openWrite;
      } catch (error) {
        return {
          ok: false,
          failure: {
            code: 'write-failed',
            message: error instanceof Error ? error.message : String(error),
          },
        };
      } finally {
        openWrite = undefined;
      }
      furthest = Math.max(furthest, position + 4);
      return undefined;
    }
    const calls = { frame: 0, audio: 0, finish: 0 };
    function answer(kind: WriterKind): MovieWriterResult<undefined> {
      const given = behaviour.writer(kind, calls[kind]++);
      return given === 'ok' ? OK : { ok: false, failure: given };
    }
    let framesAdded = 0;
    return {
      async addFrame(frame) {
        const fake = frame as unknown as FakeFrame;
        const given = answer('frame');
        if (!given.ok) {
          fake.close();
          return given;
        }
        const position = 4 * framesAdded;
        framesAdded += 1;
        if (behaviour.unawaitedBlock) {
          // As the library's: a block is handed to the sink and the writer goes on.
          openWrite = sink(position, new Uint8Array([1, 2, 3, 4]));
          fake.close();
          return { ok: false, failure: { code: 'encode-failed', message: 'the encoder broke' } };
        }
        const written = behaviour.blocks ? await put(position) : undefined;
        fake.close();
        return written ?? OK;
      },
      addAudio() {
        return Promise.resolve(answer('audio'));
      },
      async finish() {
        const given = answer('finish');
        if (!given.ok) return given;
        const written = behaviour.blocks ? await put(0) : undefined;
        return written ?? { ok: true, value: { bytes: furthest } };
      },
      async cancel() {
        count.cancels += 1;
        log.push('cancel');
        if (behaviour.writerCancelThrows) throw new Error('the writer would not cancel');
        // As the library's: it settles once the sink has answered its open block.
        await openWrite?.catch(() => undefined);
      },
    };
  }

  const platform = createFakePlatform();

  function start(): void {
    startExportWorkerWith(
      port,
      { access: platform.mediaAccess, appPaths: platform.appPaths, soundSource },
      { createRenderer, createWriter },
    );
  }

  function send(data: unknown): void {
    listener?.({ data });
  }

  function blocks() {
    return posted.flatMap(({ message }) => (message.type === 'block' ? [message] : []));
  }

  function endings(): ExportWorkerMessage[] {
    return posted
      .map(({ message }) => message)
      .filter((message) => LAST_MESSAGES.has(message.type));
  }

  function last(): ExportWorkerMessage | undefined {
    return endings()[0];
  }

  // Answers every block as it comes, until a last message is posted.
  async function acknowledge(ok = true): Promise<void> {
    let answered = 0;
    for (let round = 0; round < 100 && last() === undefined; round++) {
      await flush();
      const fresh = blocks().slice(answered);
      for (const block of fresh) send({ type: 'written', id: block.id, ok });
      answered += fresh.length;
    }
    await flush();
  }

  return {
    log,
    posted,
    behaviour,
    count,
    rendererOptions,
    sourceOptions,
    start,
    send,
    blocks,
    endings,
    last,
    acknowledge,
    listening: () => listener !== undefined,
    releaseRender: () => heldRender?.(),
    names: () => posted.map(({ message }) => message.type),
  };
}

type Rig = ReturnType<typeof rig>;

// Every part that was made is ended once, and before the last message (WP3, WP4).
function expectEnded(
  r: Rig,
  expected: { readonly rendererMade?: boolean; readonly writerMade?: boolean },
): void {
  const { rendererMade = true, writerMade = true } = expected;
  const finished = r.last()?.type === 'finished';
  expect(r.endings()).toHaveLength(1);
  expect(r.count.rendererDisposed).toBe(rendererMade ? 1 : 0);
  expect(r.count.cancels).toBe(writerMade && !finished ? 1 : 0);
  expect(r.count.sourcesDisposed).toBe(1);
  expect(r.count.readersClosed).toBe(r.count.readersOpened);
  expect(r.log.slice(r.log.lastIndexOf(`post ${r.last()?.type}`) + 1)).toEqual([]);
}

afterEach(() => {
  vi.useRealTimers();
});

// ---------------------------------------------------------------------------------------------
// WP1: start
// ---------------------------------------------------------------------------------------------

describe('the export worker, start (WP1)', () => {
  it('listens before anything is awaited and hears a start sent right after the call', async () => {
    const r = rig();
    r.start();
    expect(r.listening()).toBe(true);
    r.send(startMessage({ frames: 2 }));
    await r.acknowledge();

    expect(r.last()).toEqual({ type: 'finished', bytes: 8 });
    expect(r.rendererOptions).toHaveLength(1);
    expect(r.rendererOptions[0]).toMatchObject({ width: 320, height: 180 });
    expectEnded(r, {});
  });

  it.each([
    ['a string', 'start'],
    ['an unknown type', { type: 'go' }],
    ['a start without a plan', { ...startMessage(), plan: undefined }],
    ['a written as the first message', { type: 'written', id: 1, ok: true }],
  ])(
    'answers %s as the first message failed, worker-failed, and makes nothing',
    async (_label, first) => {
      const r = rig();
      r.start();
      r.send(first);
      await flush();

      expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'worker-failed' } });
      expect(r.endings()).toHaveLength(1);
      expect([r.count.rendererMade, r.count.writerMade, r.count.sourcesMade]).toEqual([0, 0, 0]);
    },
  );

  it.each([
    ['an unreadable message', 'garbage'],
    ['a second start', startMessage()],
  ])('ends the export failed, worker-failed, after %s during the loop', async (_label, second) => {
    const r = rig();
    r.behaviour.render = () => 'hold';
    r.start();
    r.send(startMessage());
    await flush();

    r.send(second);
    r.releaseRender();
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'worker-failed' } });
    expectEnded(r, {});
  });
});

// ---------------------------------------------------------------------------------------------
// WP2: stop at any time
// ---------------------------------------------------------------------------------------------

describe('the export worker, stop (WP2)', () => {
  it('answers a stop before the start stopped and makes nothing', async () => {
    const r = rig();
    r.start();
    r.send({ type: 'stop' });
    await flush();

    expect(r.names()).toEqual(['stopped']);
    expect([r.count.rendererMade, r.count.writerMade, r.count.sourcesMade]).toEqual([0, 0, 0]);
  });

  it('does nothing for a second stop, and for a start after it', async () => {
    const r = rig();
    r.start();
    r.send({ type: 'stop' });
    r.send({ type: 'stop' });
    r.send(startMessage());
    await flush();

    expect(r.names()).toEqual(['stopped']);
    expect(r.count.rendererMade).toBe(0);
  });

  it('answers stopped, not the failure, when a part fails after the stop', async () => {
    const r = rig();
    r.behaviour.render = () => 'hold-then-throw';
    r.start();
    r.send(startMessage());
    await flush();

    r.send({ type: 'stop' });
    r.releaseRender();
    await flush();

    expect(r.names()).toEqual(['stopped']);
    expectEnded(r, {});
  });

  it('does nothing for a stop after the last message', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 1 }));
    await r.acknowledge();
    const before = r.posted.length;

    r.send({ type: 'stop' });
    await flush();

    expect(r.last()?.type).toBe('finished');
    expect(r.posted).toHaveLength(before);
  });
});

// ---------------------------------------------------------------------------------------------
// WP3: the worker cleans up first
// ---------------------------------------------------------------------------------------------

describe('the export worker, clean-up (WP3)', () => {
  it('ends every part once, but the writer, before the last message, after finished', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ sound: true, frames: 10 }));
    await r.acknowledge();

    expect(r.last()?.type).toBe('finished');
    expect(r.count.readersOpened).toBe(1);
    expectEnded(r, {});
    expect(r.count.cancels).toBe(0);
  });

  it('ends every part once after a missing picture', async () => {
    const r = rig();
    r.behaviour.render = () => [lostPicture];
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'picture-missing' } });
    expectEnded(r, {});
  });

  it('ends every part once after a missing sound', async () => {
    const r = rig();
    r.behaviour.sound = 'missing';
    r.start();
    r.send(startMessage({ sound: true, frames: 10 }));
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'sound-missing' } });
    expectEnded(r, {});
  });

  it('ends every part once after an encoder failure', async () => {
    const r = rig();
    r.behaviour.writer = (kind, call) =>
      kind === 'frame' && call === 1
        ? { code: 'encode-failed', message: 'the encoder broke' }
        : 'ok';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'encode-failed' } });
    expectEnded(r, {});
  });

  it('ends the frame source and the writer, and not the renderer that was never made', async () => {
    const r = rig();
    r.behaviour.renderer = 'no-webgl2';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'renderer-unavailable' } });
    expectEnded(r, { rendererMade: false, writerMade: false });
  });

  it('ends every part once after a stop, the fill aborted and its readers closed', async () => {
    const r = rig();
    r.behaviour.sound = 'hang';
    r.start();
    r.send(startMessage({ sound: true, frames: 10 }));
    await flush();
    expect(r.count.readersOpened).toBe(1);

    r.send({ type: 'stop' });
    await flush();

    expect(r.names()).toEqual(['stopped']);
    expectEnded(r, {});
  });

  it('ends every part once after a refused block', async () => {
    const r = rig();
    r.start();
    r.send(startMessage());
    await r.acknowledge(false);

    expect(r.last()).toEqual({ type: 'stopped' });
    expectEnded(r, {});
  });

  it('ends the other parts too when the renderer and the frame source throw in their endings', async () => {
    const r = rig();
    r.behaviour.rendererDisposeThrows = true;
    r.behaviour.sourceDisposeThrows = true;
    r.behaviour.writer = (kind) =>
      kind === 'frame' ? { code: 'encode-failed', message: 'the encoder broke' } : 'ok';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'encode-failed' } });
    expectEnded(r, {});
  });

  it('rejects a block the writer left open, so its cancel is not stuck behind it', async () => {
    const r = rig();
    r.behaviour.unawaitedBlock = true;
    r.start();
    r.send(startMessage());
    await flush();

    expect(r.names()).toEqual(['block', 'failed']);
    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'encode-failed' } });
    expectEnded(r, {});
  });

  it('ends the renderer and the source when the writer throws from its cancel', async () => {
    const r = rig();
    r.behaviour.writerCancelThrows = true;
    r.behaviour.writer = (kind) =>
      kind === 'frame' ? { code: 'encode-failed', message: 'the encoder broke' } : 'ok';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'encode-failed' } });
    expectEnded(r, {});
  });

  it('leaves a frame source the app gave to the app', async () => {
    const r = rig();
    const frameSource = { frame: () => Promise.resolve(undefined) };
    const platform = createFakePlatform();
    const posted: unknown[] = [];
    let listener: ((event: { data: unknown }) => void) | undefined;
    startExportWorkerWith(
      {
        postMessage: (message) => posted.push(message),
        addEventListener: (_type, next) => {
          listener = next;
        },
      },
      { access: platform.mediaAccess, appPaths: platform.appPaths, frameSource },
      {
        createRenderer: (options) => {
          expect(options.frameSource).toBe(frameSource);
          return { ok: false, diagnostic: { code: 'webgl2-unavailable', severity: 'error' } };
        },
        createWriter: () => {
          throw new Error('no writer is made');
        },
      },
    );
    listener?.({ data: startMessage() });
    await flush();

    expect(r.count.sourcesMade).toBe(0);
    expect(posted).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------------------------
// WP4: one last message
// ---------------------------------------------------------------------------------------------

describe('the export worker, the last message (WP4)', () => {
  const endings: [string, (r: Rig) => Promise<void>][] = [
    [
      'finished',
      async (r) => {
        r.send(startMessage());
        await r.acknowledge();
      },
    ],
    [
      'failed',
      async (r) => {
        r.behaviour.render = () => [lostPicture];
        r.send(startMessage());
        await r.acknowledge();
      },
    ],
    [
      'stopped',
      async (r) => {
        r.send(startMessage());
        await flush();
        r.send({ type: 'stop' });
        await flush();
      },
    ],
  ];

  it.each(endings)('sends nothing after %s, whatever the page sends later', async (type, drive) => {
    const r = rig();
    r.start();
    await drive(r);
    expect(r.last()?.type).toBe(type);
    const before = r.posted.length;

    for (const late of [
      { type: 'stop' },
      { type: 'written', id: 1, ok: true },
      'garbage',
      startMessage(),
    ]) {
      r.send(late);
    }
    await flush();

    expect(r.endings()).toHaveLength(1);
    expect(r.posted).toHaveLength(before);
  });

  it('answers a part that throws against its contract failed, worker-failed, with its text', async () => {
    const r = rig();
    r.behaviour.render = () => 'throw';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toEqual({
      type: 'failed',
      failure: { code: 'worker-failed', message: 'the picture exploded' },
    });
    expectEnded(r, {});
  });
});

// ---------------------------------------------------------------------------------------------
// WP5: blocks from the worker
// ---------------------------------------------------------------------------------------------

describe('the export worker, blocks (WP5)', () => {
  it('numbers the blocks 1, 2, 3, and on, with their positions', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 3 }));
    await r.acknowledge();

    expect(r.blocks().map(({ id, position }) => [id, position])).toEqual([
      [1, 0],
      [2, 4],
      [3, 8],
      [4, 0],
    ]);
    expect(r.last()).toEqual({ type: 'finished', bytes: 12 });
  });

  it('transfers the bytes of each block', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 2 }));
    await r.acknowledge();

    const sent = r.posted.filter(({ message }) => message.type === 'block');
    expect(sent).toHaveLength(3);
    for (const { message, transfer } of sent) {
      expect(
        message.type === 'block' && transfer?.length === 1 && transfer[0] === message.bytes,
      ).toBe(true);
    }
    expect(
      r.posted.filter(({ message }) => message.type !== 'block' && message.type !== 'frame'),
    ).not.toEqual([]);
    expect(
      r.posted
        .filter(({ message }) => message.type !== 'block')
        .every(({ transfer }) => transfer === undefined),
    ).toBe(true);
  });

  it('sends the next block only after the answer to the one before, and no frame meanwhile', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 3 }));
    await flush();
    expect(r.names()).toEqual(['block']);

    r.send({ type: 'written', id: 1, ok: true });
    await flush();

    expect(r.names()).toEqual(['block', 'frame', 'block']);
  });

  it('is not released by an answer with another id', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 3 }));
    await flush();

    r.send({ type: 'written', id: 7, ok: true });
    await flush();
    expect(r.blocks().map(({ id }) => id)).toEqual([1]);

    r.send({ type: 'written', id: 1, ok: true });
    r.send({ type: 'written', id: 1, ok: true });
    await flush();

    expect(r.blocks().map(({ id }) => id)).toEqual([1, 2]);
  });

  it('ends stopped, and sends no more, after a block answered not ok', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 3 }));
    await flush();

    r.send({ type: 'written', id: 1, ok: false });
    await flush();

    expect(r.names()).toEqual(['block', 'stopped']);
    expectEnded(r, {});
  });

  it('rejects the open block before the writer is cancelled, so a stop is not stuck behind it', async () => {
    const r = rig();
    r.start();
    r.send(startMessage({ frames: 3 }));
    await flush();
    expect(r.names()).toEqual(['block']);

    r.send({ type: 'stop' });
    await flush();

    expect(r.names()).toEqual(['block', 'stopped']);
    expectEnded(r, {});
  });
});

// ---------------------------------------------------------------------------------------------
// B7: which failure each part gives
// ---------------------------------------------------------------------------------------------

describe('the export worker, the failure of each part (B7)', () => {
  it.each([
    ['no WebGL2', 'no-webgl2'],
    ['a size too large', 'too-large'],
  ] as const)('answers %s renderer-unavailable', async (_label, renderer) => {
    const r = rig();
    r.behaviour.renderer = renderer;
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code: 'renderer-unavailable' } });
  });

  it.each([
    ['unsupported', 'frame'],
    ['encode-failed', 'finish'],
  ] as const)("answers the writer's %s under its own name", async (code, kind) => {
    const r = rig();
    r.behaviour.writer = (given) =>
      given === kind ? { code, message: 'the writer said so' } : 'ok';
    r.start();
    r.send(startMessage());
    await r.acknowledge();

    expect(r.last()).toMatchObject({ type: 'failed', failure: { code } });
  });
});

describe('the export worker, plain data (B7)', () => {
  it('sends and reads only messages that survive structuredClone', async () => {
    const seen: unknown[] = [];

    const finished = rig();
    finished.behaviour.render = (call) => (call === 0 ? [lostPicture] : 'drawn');
    finished.start();
    const start = startMessage({ sound: true, frames: 10, assetIds: ['asset-a'] });
    finished.send(start);
    await finished.acknowledge();
    seen.push(...finished.posted.map(({ message }) => message));

    const failed = rig();
    failed.behaviour.render = () => [lostPicture];
    failed.start();
    failed.send(startMessage());
    await failed.acknowledge();
    seen.push(...failed.posted.map(({ message }) => message));

    const stopped = rig();
    stopped.start();
    stopped.send(startMessage());
    await flush();
    stopped.send({ type: 'stop' });
    await flush();
    seen.push(...stopped.posted.map(({ message }) => message));

    const hostMessages: ExportHostMessage[] = [
      start,
      { type: 'written', id: 1, ok: true },
      { type: 'stop' },
    ];
    seen.push(...hostMessages);

    const types = new Set(seen.map((message) => (message as { type: string }).type));
    expect([...types].sort()).toEqual(
      [
        'block',
        'failed',
        'finished',
        'finishing',
        'frame',
        'gap',
        'sound',
        'start',
        'stop',
        'stopped',
        'written',
      ].sort(),
    );
    const different = seen.filter((message) => {
      try {
        expect(structuredClone(message)).toEqual(message);
        return false;
      } catch {
        return true;
      }
    });
    expect(different).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// WP11: no second limit on a picture
// ---------------------------------------------------------------------------------------------

describe('the export worker, the time a picture may take (WP11)', () => {
  const request: MediaFrameRequest = {
    kind: 'photo',
    assetId: asAssetId('asset-a'),
    fingerprint: `fp1-1000-${'0'.repeat(64)}`,
    media: { variant: 'original', source: 'photo-a' },
    maxSize: 1024,
  };
  // A file that never answers.
  const access = { open: () => new Promise<never>(() => undefined) };

  it('still awaits a picture after an hour, where the preview would have given up after 10 s', async () => {
    vi.useFakeTimers();
    const original = await vi.importActual<typeof MediaModule>('@moviemaker/media');
    vi.mocked(createMediaFrameSource).mockImplementation(original.createMediaFrameSource);
    const platform = createFakePlatform();
    const outcome: string[] = [];
    let listener: ((event: { data: unknown }) => void) | undefined;
    startExportWorkerWith(
      {
        postMessage: () => undefined,
        addEventListener: (_type, next) => {
          listener = next;
        },
      },
      { access, appPaths: platform.appPaths },
      {
        createRenderer: (options) => ({
          ok: true,
          renderer: {
            setPlan() {},
            async render() {
              try {
                await options.frameSource.frame(request);
                outcome.push('answered');
              } catch {
                outcome.push('gave up');
              }
              return { status: 'failed', detail: 'the picture ended' };
            },
            dispose() {},
          },
        }),
        createWriter: () => ({
          addFrame: () => Promise.resolve({ ok: true, value: undefined }),
          addAudio: () => Promise.resolve({ ok: true, value: undefined }),
          finish: () => Promise.resolve({ ok: true, value: { bytes: 0 } }),
          cancel: () => Promise.resolve(),
        }),
      },
    );
    const preview = original.createMediaFrameSource(access);
    void preview.frame(request).then(
      () => outcome.push('preview answered'),
      () => outcome.push('preview gave up'),
    );

    listener?.({ data: startMessage() });
    await vi.advanceTimersByTimeAsync(3_600_000);

    expect(outcome).toEqual(['preview gave up']);
  });

  it('makes its frame source with the longest time a timer can have and the decoder count it was told', async () => {
    const r = rig();
    r.start();
    r.send({ ...startMessage(), maxDecoders: 3 });
    await r.acknowledge();

    expect(r.sourceOptions).toEqual([
      { maxDecoders: 3, tuning: { requestTimeoutMs: 2_147_483_647 } },
    ]);
  });
});
