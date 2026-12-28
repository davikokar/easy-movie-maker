import { describe, expect, it, vi } from 'vitest';

import { createMovieWriterWith } from './movie-writer';
import type {
  MovieOutput,
  MovieOutputChunk,
  MovieOutputSound,
  MovieWriter,
  MovieWriterFailure,
  MovieWriterResult,
  MovieWriterSettings,
} from './movie-writer';

// The library's classes are replaced for the one case that asks what the writer requests of them (T21);
// every other case gives the writer a fake output through `createOutput`.
const library = vi.hoisted(() => ({ calls: [] as { name: string; args: unknown[] }[] }));

vi.mock('mediabunny', () => {
  const record = (name: string, args: unknown[]) => {
    library.calls.push({ name, args });
  };
  return {
    Mp4OutputFormat: class {
      constructor(...args: unknown[]) {
        record('Mp4OutputFormat', args);
      }
    },
    StreamTarget: class {
      constructor(...args: unknown[]) {
        record('StreamTarget', args);
      }
    },
    Quality: class {
      readonly options: unknown;
      constructor(options: unknown) {
        this.options = options;
      }
    },
    VideoSampleSource: class {
      constructor(...args: unknown[]) {
        record('VideoSampleSource', args);
      }
      add(): Promise<void> {
        return Promise.resolve();
      }
    },
    AudioSampleSource: class {
      constructor(...args: unknown[]) {
        record('AudioSampleSource', args);
      }
      add(): Promise<void> {
        return Promise.resolve();
      }
    },
    VideoSample: class {
      close(): void {}
    },
    AudioSample: class {
      constructor(...args: unknown[]) {
        record('AudioSample', args);
      }
      close(): void {}
    },
    Output: class {
      constructor(...args: unknown[]) {
        record('Output', args);
      }
      addVideoTrack(...args: unknown[]): void {
        record('addVideoTrack', args);
      }
      addAudioTrack(...args: unknown[]): void {
        record('addAudioTrack', args);
      }
      start(): Promise<void> {
        return Promise.resolve();
      }
      cancel(): Promise<void> {
        return Promise.resolve();
      }
    },
  };
});

const WIDTH = 64;
const HEIGHT = 48;
const MIB = 1_048_576;
const SOUND_FRAMES = 480;

function settingsOf(withAudio = true): MovieWriterSettings {
  return {
    container: 'mp4',
    video: {
      codec: 'h264',
      codecString: 'avc1.640028',
      width: WIDTH,
      height: HEIGHT,
      frameRate: { num: 30, den: 1 },
      bitrate: 4_000_000,
    },
    ...(withAudio
      ? { audio: { codec: 'aac' as const, codecString: 'mp4a.40.2', bitrate: 192_000 } }
      : {}),
  };
}

interface Deferred {
  readonly promise: Promise<void>;
  resolve(): void;
  reject(error: unknown): void;
}

function deferred(): Deferred {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** One task, so everything already runnable has run. */
function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/** Only microtasks: no timer fires and no other task runs while it waits. */
async function microtasks(count = 40): Promise<void> {
  for (let step = 0; step < count; step += 1) await Promise.resolve();
}

function track<T>(promise: Promise<T>) {
  const state = { settled: false, value: undefined as T | undefined };
  void promise.then(
    (value) => {
      state.settled = true;
      state.value = value;
    },
    () => {
      state.settled = true;
    },
  );
  return state;
}

interface FakeFrame {
  readonly codedWidth: number;
  readonly codedHeight: number;
  readonly timestamp: number;
  readonly duration: number;
  closes: number;
  close(): void;
}

function fakeFrame(index = 0, width = WIDTH, height = HEIGHT): FakeFrame {
  const frame: FakeFrame = {
    codedWidth: width,
    codedHeight: height,
    timestamp: index * 33_333,
    duration: 33_333,
    closes: 0,
    close() {
      frame.closes += 1;
    },
  };
  return frame;
}

function asFrame(frame: FakeFrame): VideoFrame {
  return frame as unknown as VideoFrame;
}

function chunk(position: number, data: number | Uint8Array<ArrayBuffer>): MovieOutputChunk {
  const bytes = typeof data === 'number' ? new Uint8Array(data).fill((position % 250) + 1) : data;
  return { type: 'write', position, data: bytes };
}

function samples(frames = SOUND_FRAMES): Float32Array {
  return Float32Array.from({ length: frames * 2 }, (_, index) => (index % 7) / 10);
}

interface FakeSound {
  readonly start: number;
  readonly values: Float32Array;
  closed: number;
}

/** A stand-in for the library's output: it models the backpressure of its stream target. */
function fakeLibrary() {
  let writer: WritableStreamDefaultWriter<MovieOutputChunk> | undefined;
  const lib = {
    log: [] as string[],
    created: 0,
    entered: 0,
    taken: 0,
    cancels: 0,
    sounds: [] as FakeSound[],
    chunksFor: (index: number): MovieOutputChunk[] => [chunk(index * 4, 4)],
    finalChunks: (): MovieOutputChunk[] => [chunk(0, 2)],
    beforeStart: undefined as (() => Promise<void>) | undefined,
    beforeFrame: undefined as ((index: number) => Promise<void>) | undefined,
    beforeSound: undefined as ((sound: FakeSound) => Promise<void>) | undefined,
    beforeFinalize: undefined as (() => Promise<void>) | undefined,
    beforeCancel: undefined as (() => Promise<void>) | undefined,
    /** A block the library writes after the fact. */
    writeLate(piece: MovieOutputChunk): void {
      void writer?.write(piece).catch(() => undefined);
    },
    createOutput(
      _settings: MovieWriterSettings,
      stream: WritableStream<MovieOutputChunk>,
    ): MovieOutput {
      lib.created += 1;
      writer = stream.getWriter();
      const target = writer;
      const output: MovieOutput = {
        async start() {
          lib.log.push('start');
          await lib.beforeStart?.();
        },
        async addFrame(frame) {
          void frame;
          const index = lib.entered;
          lib.entered += 1;
          lib.log.push(`frame ${index}`);
          await lib.beforeFrame?.(index);
          await target.ready;
          for (const piece of lib.chunksFor(index)) void target.write(piece).catch(() => undefined);
          lib.taken += 1;
        },
        createSound(start, values): MovieOutputSound {
          const sound: FakeSound = { start, values: values.slice(), closed: 0 };
          lib.sounds.push(sound);
          lib.log.push(`sound ${start}`);
          return {
            async add() {
              await lib.beforeSound?.(sound);
            },
            close() {
              sound.closed += 1;
            },
          };
        },
        async finalize() {
          lib.log.push('finalize');
          await lib.beforeFinalize?.();
          for (const piece of lib.finalChunks()) void target.write(piece).catch(() => undefined);
          await target.close();
        },
        async cancel() {
          lib.log.push('cancel');
          lib.cancels += 1;
          await lib.beforeCancel?.();
        },
      };
      return output;
    },
  };
  return lib;
}

interface SinkCall {
  readonly position: number;
  readonly bytes: Uint8Array;
  readonly coversItsBuffer: boolean;
}

/** The block sink: records every call, can hold or fail them, and can detach each buffer after use. */
function fakeSink() {
  let open = 0;
  const sink = {
    calls: [] as SinkCall[],
    maxOpen: 0,
    detach: false,
    before: undefined as ((index: number) => Promise<void>) | undefined,
    write: async (position: number, data: Uint8Array<ArrayBuffer>): Promise<void> => {
      const index = sink.calls.length;
      open += 1;
      sink.maxOpen = Math.max(sink.maxOpen, open);
      sink.calls.push({
        position,
        bytes: Uint8Array.from(data),
        coversItsBuffer: data.byteOffset === 0 && data.byteLength === data.buffer.byteLength,
      });
      try {
        await sink.before?.(index);
      } finally {
        open -= 1;
        if (sink.detach) structuredClone(data.buffer, { transfer: [data.buffer] });
      }
    },
  };
  return sink;
}

function supportedCodecs(
  overrides: { video?: boolean | 'unknown'; audio?: boolean | 'unknown' } = {},
) {
  const answer = (value: boolean | 'unknown' | undefined) => ({
    isConfigSupported: () =>
      value === 'unknown'
        ? Promise.reject(new Error('no answer'))
        : Promise.resolve({ supported: value ?? true }),
  });
  return { VideoEncoder: answer(overrides.video), AudioEncoder: answer(overrides.audio) };
}

function setup(options: { audio?: boolean } = {}) {
  const lib = fakeLibrary();
  const sink = fakeSink();
  const codecs = supportedCodecs();
  const writer = createMovieWriterWith(settingsOf(options.audio ?? true), sink.write, {
    codecs,
    createOutput: (settings, stream) => lib.createOutput(settings, stream),
  });
  let frames = 0;
  return {
    lib,
    sink,
    writer,
    /** The next frame of the movie, a fake that counts its closes. */
    nextFrame(): FakeFrame {
      const frame = fakeFrame(frames);
      frames += 1;
      return frame;
    },
  };
}

type Context = ReturnType<typeof setup>;

function failureOf(result: MovieWriterResult<unknown> | undefined): MovieWriterFailure {
  if (result === undefined) throw new Error('the call has not settled');
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}

describe('movie writer: order and misuse', () => {
  it('hands frames and sound to the library in the order of the calls', async () => {
    const { writer, lib, nextFrame } = setup();

    await writer.addFrame(asFrame(nextFrame()));
    await writer.addAudio(0, samples());
    await writer.addFrame(asFrame(nextFrame()));
    await writer.addAudio(SOUND_FRAMES, samples());
    const finished = await writer.finish();

    expect(lib.log).toEqual(['start', 'frame 0', 'sound 0', 'frame 1', 'sound 480', 'finalize']);
    expect(finished.ok).toBe(true);
  });

  async function prelude(): Promise<Context> {
    const context = setup();
    await context.writer.addFrame(asFrame(context.nextFrame()));
    await context.writer.addAudio(0, samples());
    return context;
  }

  async function rejectsAsMisuse(context: Context, call: () => Promise<unknown>): Promise<void> {
    const before = [...context.lib.log];
    await expect(call()).rejects.toThrow(/misuse/);
    expect(context.lib.log).toEqual(before);
  }

  async function stillUsable(context: Context): Promise<void> {
    const added = await context.writer.addFrame(asFrame(context.nextFrame()));
    expect(added.ok).toBe(true);
    const finished = await context.writer.finish();
    expect(finished.ok).toBe(true);
  }

  const scenarios: [string, (context: Context) => Promise<void>][] = [
    [
      'a second call before the first settled',
      async (context) => {
        const gate = deferred();
        context.lib.beforeFrame = () => gate.promise;
        const first = context.writer.addFrame(asFrame(context.nextFrame()));
        await tick();
        await rejectsAsMisuse(context, () => context.writer.addFrame(asFrame(context.nextFrame())));
        await rejectsAsMisuse(context, () => context.writer.addAudio(SOUND_FRAMES, samples()));
        gate.resolve();
        expect((await first).ok).toBe(true);
        expect((await context.writer.finish()).ok).toBe(true);
      },
    ],
    [
      'sound with a gap',
      async (context) => {
        await rejectsAsMisuse(context, () => context.writer.addAudio(SOUND_FRAMES + 1, samples()));
        await stillUsable(context);
      },
    ],
    [
      'sound that overlaps',
      async (context) => {
        await rejectsAsMisuse(context, () => context.writer.addAudio(SOUND_FRAMES - 1, samples()));
        await stillUsable(context);
      },
    ],
    [
      'half a stereo frame',
      async (context) => {
        await rejectsAsMisuse(context, () =>
          context.writer.addAudio(SOUND_FRAMES, new Float32Array(3)),
        );
        await stillUsable(context);
      },
    ],
    [
      'sound without a sound track in the settings',
      async () => {
        const context = setup({ audio: false });
        await context.writer.addFrame(asFrame(context.nextFrame()));
        await rejectsAsMisuse(context, () => context.writer.addAudio(0, samples()));
        await stillUsable(context);
      },
    ],
    [
      'a frame of another size',
      async (context) => {
        await rejectsAsMisuse(context, () =>
          context.writer.addFrame(asFrame(fakeFrame(9, WIDTH + 2, HEIGHT))),
        );
        await stillUsable(context);
      },
    ],
    [
      'addFrame after finish',
      async (context) => {
        expect((await context.writer.finish()).ok).toBe(true);
        await rejectsAsMisuse(context, () => context.writer.addFrame(asFrame(context.nextFrame())));
      },
    ],
    [
      'addAudio after finish',
      async (context) => {
        expect((await context.writer.finish()).ok).toBe(true);
        await rejectsAsMisuse(context, () => context.writer.addAudio(SOUND_FRAMES, samples()));
      },
    ],
    [
      'finish after finish',
      async (context) => {
        expect((await context.writer.finish()).ok).toBe(true);
        await rejectsAsMisuse(context, () => context.writer.finish());
      },
    ],
  ];

  it.each(scenarios)('rejects %s and leaves the movie as it was', async (_name, scenario) => {
    const context = await prelude();

    await scenario(context);
  });
});

describe('movie writer: backpressure', () => {
  it('keeps addFrame open until the library has taken the frame', async () => {
    const { writer, lib, nextFrame } = setup();
    const gate = deferred();
    lib.beforeFrame = () => gate.promise;

    const call = track(writer.addFrame(asFrame(nextFrame())));
    await tick();

    expect(call.settled).toBe(false);
    gate.resolve();
    await tick();
    expect(call.settled).toBe(true);
    expect(call.value).toEqual({ ok: true, value: undefined });
  });

  it('stops taking frames while the block sink does not answer, and goes on after it does', async () => {
    const { writer, sink, nextFrame } = setup();
    const gate = deferred();
    sink.before = () => gate.promise;

    let taken = 0;
    let waiting: Promise<unknown> | undefined;
    for (let index = 0; index < 10; index += 1) {
      const call = writer.addFrame(asFrame(nextFrame()));
      const state = track(call);
      await tick();
      if (!state.settled) {
        waiting = call;
        break;
      }
      taken += 1;
    }

    expect(waiting).toBeDefined();
    expect(taken).toBe(1);
    gate.resolve();
    expect(await waiting).toEqual({ ok: true, value: undefined });
    for (let index = 0; index < 3; index += 1) {
      expect(await writer.addFrame(asFrame(nextFrame()))).toEqual({ ok: true, value: undefined });
    }
  });
});

describe('movie writer: blocks', () => {
  it('never calls the sink while its last promise is open', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    const gate = deferred();
    sink.before = () => gate.promise;
    lib.chunksFor = () => [chunk(0, 4), chunk(4, 4), chunk(8, 4)];

    await writer.addFrame(asFrame(nextFrame()));
    await tick();

    expect(sink.calls.length).toBe(1);
    gate.resolve();
    await writer.finish();
    expect(sink.calls.map((call) => call.position)).toEqual([0, 4, 8, 0]);
    expect(sink.maxOpen).toBe(1);
  });

  it('gives the blocks in the library order with their positions, an overwrite included', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    lib.chunksFor = () => [chunk(100, 4), chunk(0, 4), chunk(104, 2)];
    lib.finalChunks = () => [];

    await writer.addFrame(asFrame(nextFrame()));
    await writer.finish();

    expect(sink.calls.map((call) => [call.position, call.bytes.length])).toEqual([
      [100, 4],
      [0, 4],
      [104, 2],
    ]);
  });

  it('cuts 2.5 MiB sent in one go into blocks of at most 1 MiB that join back to the same bytes', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    const whole = Uint8Array.from({ length: 2.5 * MIB }, (_, index) => index % 251);
    lib.chunksFor = () => [{ type: 'write', position: 7, data: whole }];
    lib.finalChunks = () => [];

    await writer.addFrame(asFrame(nextFrame()));
    await writer.finish();

    expect(sink.calls.map((call) => [call.position, call.bytes.length])).toEqual([
      [7, MIB],
      [7 + MIB, MIB],
      [7 + 2 * MIB, 0.5 * MIB],
    ]);
    const joined = new Uint8Array(2.5 * MIB);
    for (const call of sink.calls) joined.set(call.bytes, call.position - 7);
    expect(joined).toEqual(whole);
  });

  it('gives each block a buffer of its own that it covers whole, so transferring the first leaves the second whole', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    const shared = Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]);
    lib.chunksFor = () => [
      { type: 'write', position: 0, data: shared.subarray(0, 4) },
      { type: 'write', position: 4, data: shared.subarray(4, 8) },
    ];
    lib.finalChunks = () => [];
    sink.detach = true;

    await writer.addFrame(asFrame(nextFrame()));
    await writer.finish();

    expect(sink.calls.map((call) => [...call.bytes])).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, 8],
    ]);
    expect(sink.calls.every((call) => call.coversItsBuffer)).toBe(true);
  });
});

describe('movie writer: what the caller keeps', () => {
  it('closes a frame once after a call that succeeded', async () => {
    const { writer, nextFrame } = setup();
    const frame = nextFrame();

    await writer.addFrame(asFrame(frame));

    expect(frame.closes).toBe(1);
  });

  it('closes a frame once after a call that was misuse', async () => {
    const { writer } = setup();
    const wrongSize = fakeFrame(0, WIDTH, HEIGHT + 2);

    await expect(writer.addFrame(asFrame(wrongSize))).rejects.toThrow(/misuse/);

    expect(wrongSize.closes).toBe(1);
  });

  it('closes the frame whose encoding failed', async () => {
    const { writer, lib, nextFrame } = setup();
    lib.beforeFrame = () => Promise.reject(new Error('encoder broke'));
    const frame = nextFrame();

    const result = await writer.addFrame(asFrame(frame));

    expect(failureOf(result).code).toBe('encode-failed');
    expect(frame.closes).toBe(1);
  });

  it('closes a frame once when cancel comes while the library still holds it', async () => {
    const { writer, lib, nextFrame } = setup();
    lib.beforeFrame = () => new Promise(() => undefined);
    const frame = nextFrame();

    const call = writer.addFrame(asFrame(frame));
    await tick();
    await writer.cancel();
    const result = await call;

    expect(failureOf(result).code).toBe('cancelled');
    expect(frame.closes).toBe(1);
  });

  it('closes a frame once when it is given after a failure', async () => {
    const { writer, lib, nextFrame } = setup();
    lib.beforeFrame = () => Promise.reject(new Error('encoder broke'));
    await writer.addFrame(asFrame(nextFrame()));
    const late = nextFrame();

    const result = await writer.addFrame(asFrame(late));

    expect(failureOf(result).code).toBe('encode-failed');
    expect(late.closes).toBe(1);
  });

  it('closes every sound sample it made, whatever happened to the call', async () => {
    const { writer, lib, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    await writer.addAudio(0, samples());
    lib.beforeSound = () => new Promise(() => undefined);
    const held = writer.addAudio(SOUND_FRAMES, samples());
    await tick();
    await writer.cancel();
    await held;
    await writer.addAudio(2 * SOUND_FRAMES, samples());

    expect(lib.sounds.map((sound) => sound.closed)).toEqual([1, 1]);
  });

  it('copies the sound at the call, so the caller may overwrite its array once the call settled', async () => {
    const { writer, lib, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    const given = samples();
    const original = given.slice();

    await writer.addAudio(0, given);
    given.fill(-1);

    expect(lib.sounds).toHaveLength(1);
    expect(lib.sounds[0]?.values).toEqual(original);
  });
});

describe('movie writer: is there an encoder', () => {
  function withCodecs(codecs: object, settings = settingsOf()) {
    const lib = fakeLibrary();
    const sink = fakeSink();
    const writer = createMovieWriterWith(settings, sink.write, {
      codecs,
      createOutput: (settings, stream) => lib.createOutput(settings, stream),
    });
    return { lib, sink, writer };
  }

  it.each<[string, () => object]>([
    ['a no for the picture', () => supportedCodecs({ video: false })],
    ['a no for the sound', () => supportedCodecs({ audio: false })],
    ['no WebCodecs class at all', () => ({})],
    ['no sound encoder class', () => ({ VideoEncoder: supportedCodecs().VideoEncoder })],
  ])('answers unsupported and makes no output for %s', async (_name, codecs) => {
    const { writer, lib } = withCodecs(codecs());
    const frame = fakeFrame();

    const result = await writer.addFrame(asFrame(frame));

    expect(failureOf(result).code).toBe('unsupported');
    expect(lib.created).toBe(0);
    expect(frame.closes).toBe(1);
  });

  it('asks the browser about the picture and the sound of these settings', async () => {
    const asked: { kind: string; config: unknown }[] = [];
    const answer = (kind: string) => ({
      isConfigSupported: (config: unknown) => {
        asked.push({ kind, config });
        return Promise.resolve({ supported: true });
      },
    });
    const settings = settingsOf();
    const { writer } = withCodecs(
      { VideoEncoder: answer('video'), AudioEncoder: answer('audio') },
      { ...settings, video: { ...settings.video, frameRate: { num: 30_000, den: 1001 } } },
    );

    await writer.addFrame(asFrame(fakeFrame()));

    expect(asked).toEqual([
      {
        kind: 'video',
        config: expect.objectContaining({
          codec: 'avc1.640028',
          width: WIDTH,
          height: HEIGHT,
          framerate: 30_000 / 1001,
          bitrate: 4_000_000,
        }),
      },
      {
        kind: 'audio',
        config: expect.objectContaining({
          codec: 'mp4a.40.2',
          sampleRate: 48_000,
          numberOfChannels: 2,
          bitrate: 192_000,
        }),
      },
    ]);
  });

  it('goes on to the library when the browser gives no answer', async () => {
    const { writer, lib } = withCodecs(supportedCodecs({ video: 'unknown', audio: 'unknown' }));

    const result = await writer.addFrame(asFrame(fakeFrame()));

    expect(result).toEqual({ ok: true, value: undefined });
    expect(lib.created).toBe(1);
  });

  it('keeps encode-failed for a library error that says it is not supported', async () => {
    const { writer, lib } = withCodecs(supportedCodecs());
    lib.beforeStart = () => Promise.reject(new Error('This codec is not supported'));

    const result = await writer.addFrame(asFrame(fakeFrame()));

    expect(failureOf(result).code).toBe('encode-failed');
    expect(failureOf(result).message).toContain('not supported');
  });
});

describe('movie writer: the first failure is the only one', () => {
  const failures: [
    string,
    (context: Context) => Promise<MovieWriterFailure>,
    MovieWriterFailure['code'],
  ][] = [
    [
      'a failed encode',
      async (context) => {
        const gate = deferred();
        context.lib.beforeFrame = (index) => (index === 1 ? gate.promise : Promise.resolve());
        await context.writer.addFrame(asFrame(context.nextFrame()));
        const open = context.writer.addFrame(asFrame(context.nextFrame()));
        await tick();
        gate.reject(new Error('encoder broke'));
        return failureOf(await open);
      },
      'encode-failed',
    ],
    [
      'a failed write',
      async (context) => {
        const gate = deferred();
        context.sink.before = () => gate.promise;
        await context.writer.addFrame(asFrame(context.nextFrame()));
        const open = context.writer.addFrame(asFrame(context.nextFrame()));
        await tick();
        gate.reject(new Error('disk full'));
        return failureOf(await open);
      },
      'write-failed',
    ],
    [
      'a cancel',
      async (context) => {
        const gate = deferred();
        context.lib.beforeFrame = (index) => (index === 1 ? gate.promise : Promise.resolve());
        await context.writer.addFrame(asFrame(context.nextFrame()));
        const open = context.writer.addFrame(asFrame(context.nextFrame()));
        await tick();
        await context.writer.cancel();
        return failureOf(await open);
      },
      'cancelled',
    ],
  ];

  it.each(failures)(
    'answers the same failure to the open call and every later one after %s',
    async (_name, cause, code) => {
      const context = setup();
      const first = await cause(context);
      const writesBefore = context.sink.calls.length;

      const later = [
        failureOf(await context.writer.addFrame(asFrame(context.nextFrame()))),
        failureOf(await context.writer.addAudio(0, samples())),
        failureOf(await context.writer.finish()),
      ];
      context.lib.writeLate(chunk(1000, 4));
      await tick();

      expect(first.code).toBe(code);
      for (const failure of later) expect(failure).toBe(first);
      expect(context.sink.calls.length).toBe(writesBefore);
    },
  );
});

describe('movie writer: a late answer after a stop', () => {
  it('does not replace a cancel by the rejection of a block already being written', async () => {
    const { writer, sink, nextFrame } = setup();
    const gate = deferred();
    sink.before = () => gate.promise;
    await writer.addFrame(asFrame(nextFrame()));
    await tick();
    expect(sink.calls).toHaveLength(1);

    await writer.cancel();
    gate.reject(new Error('disk full'));
    await tick();

    expect(failureOf(await writer.addFrame(asFrame(nextFrame()))).code).toBe('cancelled');
  });
});

describe('movie writer: finish', () => {
  it('settles only after the last block was taken', async () => {
    const { writer, sink, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    const gate = deferred();
    sink.before = () => gate.promise;

    const finishing = track(writer.finish());
    await tick();
    expect(finishing.settled).toBe(false);
    gate.resolve();
    await tick();

    expect(finishing.settled).toBe(true);
    expect(finishing.value?.ok).toBe(true);
  });

  it('reports the end of the furthest block as the size, although the last block was at the start', async () => {
    const { writer, lib, nextFrame } = setup();
    lib.chunksFor = (index) => [chunk(100 * index, 100)];
    lib.finalChunks = () => [chunk(0, 8)];
    await writer.addFrame(asFrame(nextFrame()));
    await writer.addFrame(asFrame(nextFrame()));

    const finished = await writer.finish();

    expect(finished).toEqual({ ok: true, value: { bytes: 200 } });
  });

  it('reports the furthest end although the sink transfers every block it is given', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    sink.detach = true;
    lib.chunksFor = (index) => [chunk(100 * index, 100)];
    lib.finalChunks = () => [chunk(28, 8), chunk(200, 7)];
    await writer.addFrame(asFrame(nextFrame()));
    await writer.addFrame(asFrame(nextFrame()));

    const finished = await writer.finish();

    expect(finished).toEqual({ ok: true, value: { bytes: 207 } });
  });

  it('answers encode-failed when only sound was added', async () => {
    const { writer, lib } = setup();
    await writer.addAudio(0, samples());

    const finished = await writer.finish();

    expect(failureOf(finished).code).toBe('encode-failed');
    expect(lib.log).not.toContain('finalize');
  });

  it('answers encode-failed when no frame was added', async () => {
    const { writer, lib } = setup();

    const finished = await writer.finish();

    expect(failureOf(finished).code).toBe('encode-failed');
    expect(lib.created).toBe(0);
    expect(failureOf(await writer.addFrame(asFrame(fakeFrame())))).toBe(failureOf(finished));
  });
});

describe('movie writer: cancel', () => {
  it('answers an add that never settles as cancelled within the same task, with the sink silent', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    lib.beforeFrame = () => new Promise(() => undefined);
    const call = track(writer.addFrame(asFrame(nextFrame())));
    await tick();
    const writes = sink.calls.length;

    const cancelled = writer.cancel();
    await microtasks();

    expect(call.settled).toBe(true);
    expect(failureOf(call.value).code).toBe('cancelled');
    lib.writeLate(chunk(500, 4));
    await cancelled;
    await tick();
    expect(sink.calls.length).toBe(writes);
  });

  it('answers a finish whose finalize never settles as cancelled within the same task', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    lib.beforeFinalize = () => new Promise(() => undefined);
    const call = track(writer.finish());
    await tick();
    const writes = sink.calls.length;

    const cancelled = writer.cancel();
    await microtasks();

    expect(call.settled).toBe(true);
    expect(failureOf(call.value).code).toBe('cancelled');
    await cancelled;
    expect(sink.calls.length).toBe(writes);
  });

  it('can be called twice and lets the library go once', async () => {
    const { writer, lib, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));

    await Promise.all([writer.cancel(), writer.cancel()]);
    await writer.cancel();

    expect(lib.cancels).toBe(1);
  });

  it('before the first call opens nothing, and later calls answer cancelled', async () => {
    const { writer, lib } = setup();

    await writer.cancel();
    const frame = fakeFrame();
    const result = await writer.addFrame(asFrame(frame));

    expect(failureOf(result).code).toBe('cancelled');
    expect(lib.created).toBe(0);
    expect(frame.closes).toBe(1);
  });

  it('settles although the library failed to cancel', async () => {
    const { writer, lib, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    lib.beforeCancel = () => Promise.reject(new Error('cancel broke'));

    await expect(writer.cancel()).resolves.toBeUndefined();
  });

  it('answers an add that never settles as cancelled in the same task, though the library never cancels', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    lib.beforeFrame = () => new Promise(() => undefined);
    lib.beforeCancel = () => new Promise(() => undefined);
    const call = track(writer.addFrame(asFrame(nextFrame())));
    await tick();
    const writes = sink.calls.length;

    void writer.cancel();
    await microtasks();

    expect(call.settled).toBe(true);
    expect(failureOf(call.value).code).toBe('cancelled');
    lib.writeLate(chunk(500, 4));
    await tick();
    expect(sink.calls.length).toBe(writes);
  });

  it('answers a finish whose finalize never settles as cancelled in the same task, though the library never cancels', async () => {
    const { writer, lib, sink, nextFrame } = setup();
    await writer.addFrame(asFrame(nextFrame()));
    lib.beforeFinalize = () => new Promise(() => undefined);
    lib.beforeCancel = () => new Promise(() => undefined);
    const call = track(writer.finish());
    await tick();
    const writes = sink.calls.length;

    void writer.cancel();
    await microtasks();

    expect(call.settled).toBe(true);
    expect(failureOf(call.value).code).toBe('cancelled');
    await tick();
    expect(sink.calls.length).toBe(writes);
  });
});

describe('movie writer: settings', () => {
  it.each<[string, (settings: MovieWriterSettings) => MovieWriterSettings]>([
    ['an odd width', (s) => ({ ...s, video: { ...s.video, width: 63 } })],
    ['a height of 0', (s) => ({ ...s, video: { ...s.video, height: 0 } })],
    ['a bitrate of 0.5', (s) => ({ ...s, video: { ...s.video, bitrate: 0.5 } })],
    ['a rate of 30/0', (s) => ({ ...s, video: { ...s.video, frameRate: { num: 30, den: 0 } } })],
    [
      'a sound bitrate of 0.5',
      (s) => ({ ...s, audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 0.5 } }),
    ],
  ])('throws RangeError for %s', (_name, change) => {
    const sink = fakeSink();

    expect(() => createMovieWriterWith(change(settingsOf()), sink.write)).toThrow(RangeError);
  });
});

describe('movie writer: what it asks of the library', () => {
  it('asks for the codec strings, a key frame every 2 s, variable bitrate, latency quality, and the index at the end', async () => {
    library.calls.length = 0;
    const sink = fakeSink();
    const base = settingsOf();
    const writer: MovieWriter = createMovieWriterWith(
      { ...base, video: { ...base.video, frameRate: { num: 30_000, den: 1001 } } },
      sink.write,
      { codecs: supportedCodecs() },
    );

    await writer.addFrame(asFrame(fakeFrame()));

    const requested = (name: string) => library.calls.filter((call) => call.name === name);
    expect(requested('Mp4OutputFormat').map((call) => call.args)).toEqual([[{ fastStart: false }]]);
    expect(requested('VideoSampleSource').map((call) => call.args)).toEqual([
      [
        expect.objectContaining({
          codec: 'avc',
          fullCodecString: 'avc1.640028',
          quality: expect.objectContaining({
            options: { bitrate: 4_000_000, bitrateMode: 'variable' },
          }),
          keyFrameInterval: 2,
          latencyMode: 'quality',
          hardwareAcceleration: 'no-preference',
        }),
      ],
    ]);
    expect(requested('AudioSampleSource').map((call) => call.args)).toEqual([
      [
        expect.objectContaining({
          codec: 'aac',
          fullCodecString: 'mp4a.40.2',
          quality: expect.objectContaining({ options: { bitrate: 192_000 } }),
        }),
      ],
    ]);
    expect(requested('addVideoTrack').map((call) => call.args[1])).toEqual([
      { frameRate: 30_000 / 1001 },
    ]);

    await writer.addAudio(0, samples());
    expect(requested('AudioSample').map((call) => call.args)).toEqual([
      [
        expect.objectContaining({
          format: 'f32',
          numberOfChannels: 2,
          sampleRate: 48_000,
          timestamp: 0,
        }),
      ],
    ]);
    await writer.addAudio(SOUND_FRAMES, samples());
    expect(requested('AudioSample')[1]?.args[0]).toEqual(
      expect.objectContaining({ timestamp: SOUND_FRAMES / 48_000 }),
    );
    expect(requested('StreamTarget')[0]?.args[0]).toBeInstanceOf(WritableStream);
  });
});
