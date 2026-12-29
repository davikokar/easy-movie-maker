import { createAudioMixer } from '@moviemaker/audio';
import type { MixFeed, MixFeedIssue, MixPlan, PreparedAudioSource } from '@moviemaker/audio';
import { asAssetId, asClipId } from '@moviemaker/core';
import type { AudioSegment, EditPlan, FrameRate } from '@moviemaker/core';
import type { FrameProblem, RenderedFrame } from '@moviemaker/engine';
import type { MovieWriterFailure, MovieWriterResult } from '@moviemaker/media';
import { describe, expect, it } from 'vitest';

import { createMixSound, encodeMovie } from './encode-movie';
import type { EncodeMessage, EncodeParts, EncodeResult, SoundRange } from './encode-movie';
import type { ExportStartMessage } from './export-protocol';
import { exportFrameCount, exportSoundFrames } from './export-settings';

// ---------------------------------------------------------------------------------------------
// The fakes: a renderer, a sound, and a movie writer over one merged log
// ---------------------------------------------------------------------------------------------

const STEP = 480_000;
const OK: MovieWriterResult<undefined> = { ok: true, value: undefined };

async function flush(): Promise<void> {
  for (let i = 0; i < 5000; i++) await Promise.resolve();
}

interface FakeFrame {
  readonly id: number;
  closed: number;
  close(): void;
}

type RenderSpec =
  | { readonly status: 'drawn'; readonly problems?: readonly FrameProblem[] }
  | { readonly status: 'context-lost' }
  | { readonly status: 'failed'; readonly detail: string };

interface SoundSpec {
  readonly issues?: readonly MixFeedIssue[];
  readonly missing?: number;
}

type WriterKind = 'frame' | 'audio' | 'finish';
type WriterAnswer = 'ok' | 'hold' | MovieWriterFailure;

interface Pending {
  readonly frame?: FakeFrame;
  readonly settle: (result: MovieWriterResult<never>) => void;
}

function movieSettings(rate: FrameRate, sound: boolean): ExportStartMessage['movie'] {
  return {
    container: 'mp4',
    video: {
      codec: 'h264',
      codecString: 'avc1.640028',
      width: 320,
      height: 180,
      frameRate: rate,
      bitrate: 1_000_000,
    },
    ...(sound ? { audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 128_000 } } : {}),
  } as ExportStartMessage['movie'];
}

interface StartOptions {
  readonly seconds?: number;
  readonly rate?: FrameRate;
  readonly sound?: boolean;
  readonly assetIds?: readonly string[];
  readonly fingerprints?: readonly string[];
  readonly plan?: EditPlan;
}

function startMessage(options: StartOptions = {}): ExportStartMessage {
  const duration = Math.round((options.seconds ?? 25) * 1_000_000);
  const rate = options.rate ?? { num: 10, den: 1 };
  const sound = options.sound ?? true;
  return {
    type: 'start',
    plan: options.plan ?? ({ audio: [], visual: [], diagnostics: [] } as unknown as EditPlan),
    movie: movieSettings(rate, sound),
    frameCount: exportFrameCount(duration, rate),
    soundFrames: sound ? exportSoundFrames(duration) : 0,
    maxDecoders: 2,
    accepted: {
      assetIds: (options.assetIds ?? []).map(asAssetId),
      fingerprints: options.fingerprints ?? [],
    },
  };
}

function harness() {
  const log: string[] = [];
  const messages: EncodeMessage[] = [];
  const frames: FakeFrame[] = [];
  const renders: { t: number; duration: number }[] = [];
  const audio: { start: number; frames: number }[] = [];
  const pendingWrites = new Set<Pending>();
  let heldRender: ((spec: RenderSpec) => void) | undefined;
  let sounds = 0;
  let cancels = 0;
  let plans = 0;
  let alive = 0;
  let maxAlive = 0;
  let running = 0;
  let maxRunning = 0;
  const calls = { frame: 0, audio: 0, finish: 0, render: 0, mix: 0 };

  const behaviour: {
    render: (call: number) => RenderSpec | 'hold';
    writer: (kind: WriterKind, call: number) => WriterAnswer;
    mix: (call: number) => SoundSpec | 'hold';
    /** Microtasks each fake call waits, so interleavings can show. */
    delay: number;
  } = {
    render: () => ({ status: 'drawn' }),
    writer: () => 'ok',
    mix: () => ({}),
    delay: 0,
  };

  async function wait(): Promise<void> {
    for (let i = 0; i < behaviour.delay; i++) await Promise.resolve();
  }
  function enter(): void {
    running += 1;
    maxRunning = Math.max(maxRunning, running);
  }

  function makeFrame(): FakeFrame {
    const frame: FakeFrame = {
      id: frames.length,
      closed: 0,
      close() {
        if (frame.closed === 0) alive -= 1;
        frame.closed += 1;
      },
    };
    frames.push(frame);
    alive += 1;
    maxAlive = Math.max(maxAlive, alive);
    return frame;
  }

  function rendered(spec: RenderSpec): RenderedFrame {
    if (spec.status !== 'drawn') return spec;
    return {
      status: 'drawn',
      frame: makeFrame() as unknown as VideoFrame,
      problems: spec.problems ?? [],
    };
  }

  async function write(kind: WriterKind, frame?: FakeFrame): Promise<MovieWriterResult<never>> {
    enter();
    const call = calls[kind]++;
    log.push(`${kind}+ ${call}`);
    try {
      await wait();
      const answer = behaviour.writer(kind, call);
      if (answer === 'hold') {
        return await new Promise<MovieWriterResult<never>>((resolve) => {
          const pending: Pending = {
            ...(frame === undefined ? {} : { frame }),
            settle: (result) => {
              pendingWrites.delete(pending);
              resolve(result);
            },
          };
          pendingWrites.add(pending);
        });
      }
      frame?.close();
      log.push(`${kind}- ${call}`);
      if (answer === 'ok') return OK as unknown as MovieWriterResult<never>;
      return { ok: false, failure: answer };
    } finally {
      running -= 1;
    }
  }

  const parts: EncodeParts = {
    renderer: {
      setPlan() {
        plans += 1;
      },
      async render(t, duration) {
        enter();
        const call = calls.render++;
        renders.push({ t, duration });
        log.push(`render ${call}`);
        try {
          await wait();
          const spec = behaviour.render(call);
          if (spec === 'hold') {
            return await new Promise<RenderedFrame>((resolve) => {
              heldRender = (late) => resolve(rendered(late));
            });
          }
          return rendered(spec);
        } finally {
          running -= 1;
        }
      },
    },
    writer: {
      addFrame: (frame) => write('frame', frame as unknown as FakeFrame),
      addAudio: (start, samples) => {
        audio.push({ start, frames: samples.length / 2 });
        return write('audio');
      },
      finish: async () => {
        const result = await write('finish');
        return result.ok ? { ok: true, value: { bytes: 1234 } } : result;
      },
      async cancel() {
        cancels += 1;
        log.push('cancel');
        for (const pending of [...pendingWrites]) {
          pending.frame?.close();
          pending.settle({ ok: false, failure: { code: 'cancelled', message: 'cancelled' } });
        }
      },
    },
    makeSound() {
      sounds += 1;
      const samples = new Float32Array(STEP * 2);
      return {
        async mix(_start, count, signal): Promise<SoundRange> {
          enter();
          const call = calls.mix++;
          log.push(`mix ${call}`);
          try {
            await wait();
            const spec = behaviour.mix(call);
            if (spec === 'hold') {
              await new Promise<void>((resolve) => {
                signal.addEventListener('abort', () => resolve(), { once: true });
              });
              return { aborted: true, issues: [], missing: 0, samples: samples.subarray(0, 0) };
            }
            return {
              aborted: false,
              issues: spec.issues ?? [],
              missing: spec.missing ?? 0,
              samples: samples.subarray(0, count * 2),
            };
          } finally {
            running -= 1;
          }
        },
        close() {
          log.push('sound-closed');
        },
      };
    },
    send(message) {
      messages.push(message);
      log.push(`send ${message.type}`);
    },
  };

  return {
    parts,
    log,
    messages,
    frames,
    renders,
    audio,
    behaviour,
    calls,
    settleRender: (spec: RenderSpec) => heldRender?.(spec),
    sounds: () => sounds,
    cancels: () => cancels,
    plans: () => plans,
    maxAlive: () => maxAlive,
    maxRunning: () => maxRunning,
    pendingWrites: () => pendingWrites.size,
  };
}

function run(
  h: ReturnType<typeof harness>,
  start: ExportStartMessage,
  controller = new AbortController(),
): { readonly result: Promise<EncodeResult>; readonly controller: AbortController } {
  return { result: encodeMovie(h.parts, start, controller.signal), controller };
}

function ofType<T extends EncodeMessage['type']>(
  messages: readonly EncodeMessage[],
  type: T,
): Extract<EncodeMessage, { type: T }>[] {
  return messages.filter((message): message is Extract<EncodeMessage, { type: T }> => {
    return message.type === type;
  });
}

function frameTimeOracle(frame: number, rate: FrameRate): number {
  const numerator = BigInt(frame) * 1_000_000n * BigInt(rate.den);
  const divisor = BigInt(rate.num);
  return Number((2n * numerator + divisor) / (2n * divisor));
}

const lostPicture: FrameProblem = {
  code: 'source-unavailable',
  severity: 'warning',
  assetId: 'asset-a',
  reason: 'none',
};

// ---------------------------------------------------------------------------------------------
// The steps and their order (EL1 to EL4, EL9)
// ---------------------------------------------------------------------------------------------

describe('encodeMovie, the steps (EL1)', () => {
  it('gives a movie of 25 s three steps, each frame after the sound of its step', async () => {
    const h = harness();
    h.behaviour.delay = 3;
    const { result } = run(h, startMessage({ seconds: 25 }));

    expect(await result).toEqual({ status: 'finished', bytes: 1234 });
    expect(h.audio).toEqual([
      { start: 0, frames: STEP },
      { start: STEP, frames: STEP },
      { start: 2 * STEP, frames: 240_000 },
    ]);

    const at = (entry: string): number => h.log.indexOf(entry);
    const firstFrameOf = (step: number): number => at(`render ${step * 100}`);
    // 10 frames a second: 100 frames are due before each 10 s.
    expect(at('audio- 0')).toBeLessThan(firstFrameOf(0));
    expect(at('audio- 1')).toBeLessThan(firstFrameOf(1));
    expect(at('audio- 2')).toBeLessThan(firstFrameOf(2));
    expect(at('frame- 99')).toBeLessThan(at('mix 1'));
    expect(at('frame- 199')).toBeLessThan(at('mix 2'));
    expect(h.renders).toHaveLength(250);
  });

  it('puts a frame at exactly 10 s into the second step, after the sound of that step', async () => {
    const h = harness();

    await run(h, startMessage({ seconds: 25 })).result;

    expect(h.renders[99]?.t).toBe(9_900_000);
    expect(h.renders[100]?.t).toBe(10_000_000);
    expect(h.log.indexOf('render 99')).toBeLessThan(h.log.indexOf('mix 1'));
    expect(h.log.indexOf('audio- 1')).toBeLessThan(h.log.indexOf('render 100'));
  });

  it('gives each fill and mix the same range, through one feed, one mixer, and one buffer (EL2)', async () => {
    const plan = { audio: [] } as unknown as EditPlan;
    const events: string[] = [];
    let feeds = 0;
    let mixers = 0;
    const buffers = new Set<ArrayBufferLike>();
    const feed = {
      async fill(received: MixPlan, start: number, frames: number) {
        events.push(`fill ${start}+${frames} ${received === plan}`);
        return { aborted: false, issues: [] };
      },
      pull: () => 0,
      reopen() {},
      close() {
        events.push('close');
      },
    } as unknown as MixFeed;
    const parts: EncodeParts = {
      ...harness().parts,
      makeSound: (made) =>
        createMixSound(made, {} as PreparedAudioSource, {
          createFeed: () => {
            feeds += 1;
            return feed;
          },
          createMixer: () => {
            mixers += 1;
            return {
              mix(received, start, frames, into, source) {
                events.push(`mix ${start}+${frames} ${received === plan} ${source === feed}`);
                buffers.add(into.buffer);
                return 0;
              },
            };
          },
        }),
    };

    const result = await encodeMovie(
      parts,
      startMessage({ seconds: 25, plan }),
      new AbortController().signal,
    );

    expect(result.status).toBe('finished');
    const ranges = [
      [0, STEP],
      [STEP, STEP],
      [2 * STEP, 240_000],
    ] as const;
    expect(events).toEqual([
      ...ranges.flatMap(([start, frames]) => [
        `fill ${start}+${frames} true`,
        `mix ${start}+${frames} true true`,
      ]),
      'close',
    ]);
    expect([feeds, mixers, buffers.size]).toEqual([1, 1, 1]);
  });
});

// A reader whose sample is hashed from the fingerprint, the frame, and the channel.
function sampleOf(fingerprint: string, frame: number, channel: number): number {
  let hash = (fingerprint.length * 2_654_435_761 + frame * 40_503 + channel * 9_973) | 0;
  hash = Math.imul(hash ^ (hash >>> 15), 2_246_822_519);
  hash = Math.imul(hash ^ (hash >>> 13), 3_266_489_917);
  return (((hash ^ (hash >>> 16)) >>> 0) / 4_294_967_296 - 0.5) * 0.5;
}

describe('encodeMovie, the real feed and mixer (EL2, XG2)', () => {
  it('hands the writer samples equal to one mix of the whole movie, bit for bit', async () => {
    const track: AudioSegment = {
      kind: 'music',
      clipId: asClipId('clip'),
      assetId: asAssetId('asset'),
      fingerprint: 'fp-music',
      start: 1_000_000,
      end: 24_000_000,
      mapping: { in: 0, out: 23_000_000, speed: 1 },
      pitch: 'preserve',
      gain: {
        level: 0.8,
        ramps: [{ start: 0, length: 2_000_000, direction: 'in', shape: 'linear' }],
      },
    };
    const plan = { audio: [track], visual: [], diagnostics: [] } as unknown as EditPlan;
    const source: PreparedAudioSource = {
      async open(fingerprint) {
        return {
          ok: true,
          value: {
            sampleRate: 48_000,
            channels: 2,
            frames: 1_200_000,
            async read(start, into) {
              for (let i = 0; i < into.length; i++) {
                into[i] = sampleOf(fingerprint, start + (i >> 1), i & 1);
              }
              return { ok: true, value: into.length / 2 };
            },
            close() {},
          },
        };
      },
    };
    const h = harness();
    const heard = new Float32Array(1_200_000 * 2);
    const parts: EncodeParts = {
      ...h.parts,
      makeSound: (made) => createMixSound(made, source),
      writer: {
        ...h.parts.writer,
        async addAudio(start, samples) {
          heard.set(samples, start * 2);
          return OK;
        },
      },
    };
    const start = startMessage({ seconds: 25, plan });

    expect((await encodeMovie(parts, start, new AbortController().signal)).status).toBe('finished');

    const whole = new Float32Array(1_200_000 * 2);
    createAudioMixer().mix(plan, 0, 1_200_000, whole, {
      pull(fingerprint, from, frames, into) {
        for (let i = 0; i < frames * 2; i++) {
          into[i] = sampleOf(fingerprint, from + (i >> 1), i & 1);
        }
        return frames;
      },
    });
    const different: number[] = [];
    for (let i = 0; i < whole.length; i++) {
      if (!Object.is(whole[i], heard[i])) different.push(i);
    }
    expect(different).toEqual([]);
    expect(whole.some((sample) => sample !== 0)).toBe(true);
  });
});

describe('encodeMovie, no gap and no repeat (EL3, SZ4)', () => {
  const hour = 3_600;
  it.each([
    ['30 frames a second', { num: 30, den: 1 }],
    ['25 frames a second', { num: 25, den: 1 }],
    ['30 000/1001 frames a second', { num: 30_000, den: 1001 }],
  ])(
    'draws every frame once at its time and joins the sound for an hour at %s',
    async (_label, rate) => {
      const h = harness();
      const start = startMessage({ seconds: hour, rate });

      expect(await run(h, start).result).toEqual({ status: 'finished', bytes: 1234 });

      const wrongFrames: number[] = [];
      for (let n = 0; n < start.frameCount; n++) {
        const call = h.renders[n];
        const time = frameTimeOracle(n, rate);
        if (call?.t !== time || call.duration !== frameTimeOracle(n + 1, rate) - time) {
          wrongFrames.push(n);
        }
      }
      expect(h.renders).toHaveLength(start.frameCount);
      expect(wrongFrames).toEqual([]);

      let joined = 0;
      const gaps: number[] = [];
      for (const range of h.audio) {
        if (range.start !== joined) gaps.push(range.start);
        joined += range.frames;
      }
      expect(gaps).toEqual([]);
      expect(joined).toBe(start.soundFrames);
      expect(ofType(h.messages, 'frame').at(-1)?.done).toBe(start.frameCount);
      expect(ofType(h.messages, 'sound').at(-1)?.done).toBe(start.soundFrames);
    },
    120_000,
  );
});

describe('encodeMovie, one call at a time (EL4)', () => {
  it('calls nothing else while the writer has not answered', async () => {
    const h = harness();
    h.behaviour.writer = (kind, call) => (kind === 'audio' && call === 0 ? 'hold' : 'ok');
    const { result } = run(h, startMessage({ seconds: 25 }));
    await flush();

    expect(h.log).toEqual(['mix 0', 'audio+ 0']);
    expect(h.pendingWrites()).toBe(1);

    h.behaviour.writer = () => 'ok';
    await h.parts.writer.cancel();
    expect(await result).toEqual({ status: 'stopped' });
  });

  it('never has two calls open, nor two frames alive, in a whole run', async () => {
    const h = harness();
    h.behaviour.delay = 4;

    expect((await run(h, startMessage({ seconds: 25 })).result).status).toBe('finished');

    expect(h.maxRunning()).toBe(1);
    expect(h.maxAlive()).toBe(1);
    expect(h.frames.every((frame) => frame.closed === 1)).toBe(true);
  });
});

describe('encodeMovie, the end (EL9)', () => {
  it('sends finishing once and calls finish once, both after the last frame', async () => {
    const h = harness();

    const result = await run(h, startMessage({ seconds: 2 })).result;

    expect(result).toEqual({ status: 'finished', bytes: 1234 });
    expect(h.log.slice(-7)).toEqual([
      'frame+ 19',
      'frame- 19',
      'send frame',
      'send finishing',
      'finish+ 0',
      'finish- 0',
      'sound-closed',
    ]);
    expect(h.log.filter((entry) => entry === 'send finishing')).toHaveLength(1);
    expect(h.calls.finish).toBe(1);
    expect(h.plans()).toBe(1);
  });
});

describe('encodeMovie, no sound track (EL11, SZ6)', () => {
  it('makes no sound and sends no sound message for a movie without one', async () => {
    const h = harness();
    const start = startMessage({ seconds: 25, sound: false });

    expect(await run(h, start).result).toEqual({ status: 'finished', bytes: 1234 });

    expect(h.sounds()).toBe(0);
    expect(h.calls.mix).toBe(0);
    expect(h.calls.audio).toBe(0);
    expect(ofType(h.messages, 'sound')).toEqual([]);
    expect(h.renders).toHaveLength(250);
  });
});

// ---------------------------------------------------------------------------------------------
// What is missing (EL5 to EL8)
// ---------------------------------------------------------------------------------------------

const lostSound: MixFeedIssue = { code: 'io-error', fingerprint: 'fp-1', message: 'gone' };
const otherSound: MixFeedIssue = { code: 'not-prepared', fingerprint: 'fp-2', message: 'none' };

describe('encodeMovie, a sound that is missing (EL5)', () => {
  it('sends one gap for an accepted sound over three steps and goes on', async () => {
    const h = harness();
    h.behaviour.mix = () => ({ issues: [lostSound] });

    const result = await run(h, startMessage({ seconds: 25, fingerprints: ['fp-1'] })).result;

    expect(result.status).toBe('finished');
    expect(ofType(h.messages, 'gap')).toEqual([
      {
        type: 'gap',
        gap: { kind: 'sound', fingerprint: 'fp-1', code: 'io-error', message: 'gone' },
      },
    ]);
    expect(h.audio).toHaveLength(3);
  });

  it('fails as sound-missing, naming every fingerprint of the fill, for a sound that was not accepted', async () => {
    const h = harness();
    h.behaviour.mix = (call) => (call === 1 ? { issues: [lostSound, otherSound] } : {});

    const result = await run(h, startMessage({ seconds: 25, fingerprints: ['fp-1'] })).result;

    expect(result).toEqual({
      status: 'failed',
      failure: {
        code: 'sound-missing',
        message:
          'the mix lacked sound that was not accepted: fp-2 (not-prepared); accepted sounds with issues: fp-1 (io-error)',
        fingerprints: ['fp-1', 'fp-2'],
      },
    });
    expect(h.audio).toEqual([{ start: 0, frames: STEP }]);
  });

  it('says which sound was accepted and how many frames were lacking, when both kinds have issues', async () => {
    const h = harness();
    h.behaviour.mix = (call) =>
      call === 1 ? { issues: [lostSound, otherSound], missing: 12 } : {};

    const result = await run(h, startMessage({ seconds: 25, fingerprints: ['fp-1'] })).result;

    expect(result).toEqual({
      status: 'failed',
      failure: {
        code: 'sound-missing',
        message:
          'the mix lacked sound that was not accepted: fp-2 (not-prepared); 12 source frames of sound were missing; accepted sounds with issues: fp-1 (io-error)',
        fingerprints: ['fp-1', 'fp-2'],
      },
    });
  });

  it('fails as sound-missing when the mix lacks source frames, though nothing was reported', async () => {
    const h = harness();
    h.behaviour.mix = (call) => (call === 2 ? { missing: 480 } : {});

    const result = await run(h, startMessage({ seconds: 25 })).result;

    expect(result).toMatchObject({ status: 'failed', failure: { code: 'sound-missing' } });
    expect(h.audio).toHaveLength(2);
  });

  it('fails as sound-missing when the mix lacks frames, also when the sound was accepted', async () => {
    const h = harness();
    h.behaviour.mix = () => ({ issues: [lostSound], missing: 12 });

    const result = await run(h, startMessage({ seconds: 25, fingerprints: ['fp-1'] })).result;

    expect(result).toEqual({
      status: 'failed',
      failure: {
        code: 'sound-missing',
        message:
          'the mix lacked 12 source frames of sound (accepted sounds with issues: fp-1 (io-error))',
      },
    });
    expect(h.audio).toEqual([]);
    expect(ofType(h.messages, 'gap')).toEqual([]);
  });
});

describe('encodeMovie, a picture that is missing (EL6)', () => {
  it('sends one gap per reason for an accepted asset and still encodes every frame', async () => {
    const h = harness();
    h.behaviour.render = (call) => {
      if (call === 1 || call === 2) return { status: 'drawn', problems: [lostPicture] };
      if (call === 3) {
        return { status: 'drawn', problems: [{ ...lostPicture, reason: 'error' }] };
      }
      return { status: 'drawn' };
    };

    const result = await run(h, startMessage({ seconds: 1, sound: false, assetIds: ['asset-a'] }))
      .result;

    expect(result.status).toBe('finished');
    expect(ofType(h.messages, 'gap').map((message) => message.gap)).toEqual([
      { kind: 'picture', assetId: 'asset-a', reason: 'none' },
      { kind: 'picture', assetId: 'asset-a', reason: 'error' },
    ]);
    expect(h.calls.frame).toBe(10);
  });

  it('fails as picture-missing, with the asset, for one that was not accepted, and closes its frame', async () => {
    const h = harness();
    h.behaviour.render = (call) =>
      call === 2 ? { status: 'drawn', problems: [lostPicture] } : { status: 'drawn' };

    const result = await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(result).toEqual({
      status: 'failed',
      failure: {
        code: 'picture-missing',
        message: expect.any(String) as string,
        assetId: 'asset-a',
      },
    });
    expect(h.calls.frame).toBe(2);
    expect(h.frames.map((frame) => frame.closed)).toEqual([1, 1, 1]);
  });

  it.each([
    [
      'a preset that is unknown or invalid',
      {
        code: 'preset-unavailable',
        severity: 'warning',
        presetId: 'zoom@1',
        slot: 'pan-zoom',
        reason: 'unknown',
      },
    ],
    [
      'a preset whose program did not compile',
      {
        code: 'preset-program-failed',
        severity: 'error',
        presetId: 'zoom@1',
        stage: 'compile',
        detail: 'log',
      },
    ],
  ] as const)('fails as preset-failed, with the preset, for %s', async (_label, problem) => {
    const h = harness();
    h.behaviour.render = () => ({ status: 'drawn', problems: [problem] });

    const result = await run(h, startMessage({ seconds: 1, sound: false, assetIds: ['asset-a'] }))
      .result;

    expect(result).toEqual({
      status: 'failed',
      failure: { code: 'preset-failed', message: expect.any(String) as string, presetId: 'zoom@1' },
    });
    expect(h.frames.map((frame) => frame.closed)).toEqual([1]);
  });
});

describe('encodeMovie, how a failure of the writer ends it (B7)', () => {
  it.each([
    ['unsupported', { code: 'unsupported', message: 'no encoder' }, 'failed'],
    ['encode-failed', { code: 'encode-failed', message: 'broke' }, 'failed'],
    [
      'write-failed, which the page names itself (WP5)',
      { code: 'write-failed', message: 'x' },
      'stopped',
    ],
    ['cancelled', { code: 'cancelled', message: 'x' }, 'stopped'],
  ] as const)('answers %s as %s', async (_label, failure, status) => {
    const h = harness();
    h.behaviour.writer = (kind, call) => (kind === 'frame' && call === 1 ? failure : 'ok');

    const result = await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(result.status).toBe(status);
    if (result.status === 'failed') expect(result.failure.code).toBe(failure.code);
    expect(h.calls.frame).toBe(2);
    expect(h.frames.map((frame) => frame.closed)).toEqual([1, 1]);
  });
});

describe('encodeMovie, no picture at all (EL7)', () => {
  it.each([
    ['context-lost', { status: 'context-lost' }, 'context-lost'],
    ['failed', { status: 'failed', detail: 'the driver said no' }, 'render-failed'],
  ] as const)('ends as %s under its code after one try', async (_label, spec, code) => {
    const h = harness();
    h.behaviour.render = () => spec;

    const result = await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(result).toMatchObject({ status: 'failed', failure: { code } });
    expect(h.calls.render).toBe(1);
    expect(h.calls.frame).toBe(0);
  });
});

describe('encodeMovie, every frame closed once (EL8)', () => {
  const closedOnce = (h: ReturnType<typeof harness>): boolean[] =>
    h.frames.map((frame) => frame.closed === 1);

  it('closes each frame once after success', async () => {
    const h = harness();

    await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(closedOnce(h)).toEqual(Array<boolean>(10).fill(true));
  });

  it('closes the frame of a missing picture once', async () => {
    const h = harness();
    h.behaviour.render = () => ({ status: 'drawn', problems: [lostPicture] });

    await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(closedOnce(h)).toEqual([true]);
  });

  it('closes each frame once after a failure of the writer', async () => {
    const h = harness();
    h.behaviour.writer = (_kind, call) =>
      call === 3 ? { code: 'encode-failed', message: 'the encoder broke' } : 'ok';

    const result = await run(h, startMessage({ seconds: 1, sound: false })).result;

    expect(result).toMatchObject({ status: 'failed', failure: { code: 'encode-failed' } });
    expect(closedOnce(h)).toEqual([true, true, true, true]);
  });

  it('closes the frame of a render that a stop came during, when it comes', async () => {
    const h = harness();
    h.behaviour.render = (call) => (call === 2 ? 'hold' : { status: 'drawn' });
    const { result, controller } = run(h, startMessage({ seconds: 1, sound: false }));
    await flush();

    controller.abort();
    h.settleRender({ status: 'drawn' });

    expect(await result).toEqual({ status: 'stopped' });
    expect(closedOnce(h)).toEqual([true, true, true]);
  });

  it('closes the frame that a stop came during addFrame for, by cancelling the writer', async () => {
    const h = harness();
    h.behaviour.writer = (_kind, call) => (call === 2 ? 'hold' : 'ok');
    const { result, controller } = run(h, startMessage({ seconds: 1, sound: false }));
    await flush();

    controller.abort();

    expect(await result).toEqual({ status: 'stopped' });
    expect(closedOnce(h)).toEqual([true, true, true]);
    expect(h.cancels()).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------
// Stop (EL10)
// ---------------------------------------------------------------------------------------------

describe('encodeMovie, stop (EL10)', () => {
  async function stopped(
    hold: (h: ReturnType<typeof harness>) => void,
    start: ExportStartMessage,
  ): Promise<{ h: ReturnType<typeof harness>; result: EncodeResult; before: string[] }> {
    const h = harness();
    hold(h);
    const { result, controller } = run(h, start);
    await flush();
    const before = [...h.log];
    controller.abort();
    return { h, result: await result, before };
  }

  it('cuts a fill short by its signal and starts nothing more', async () => {
    const { h, result, before } = await stopped(
      (h) => {
        h.behaviour.mix = () => 'hold';
      },
      startMessage({ seconds: 25 }),
    );

    expect(result).toEqual({ status: 'stopped' });
    expect(h.log.slice(0, before.length)).toEqual(before);
    expect(h.log.filter((entry) => entry.startsWith('render') || entry.includes('+'))).toEqual([]);
    expect(h.cancels()).toBe(0);
  });

  it('waits for a render, which cannot be cut short, and starts nothing after it', async () => {
    const h = harness();
    h.behaviour.render = (call) => (call === 3 ? 'hold' : { status: 'drawn' });
    const { result, controller } = run(h, startMessage({ seconds: 25 }));
    await flush();
    const before = h.log.length;
    controller.abort();
    await flush();

    let settled = false;
    void result.then(() => {
      settled = true;
    });
    await flush();
    expect(settled).toBe(false);

    h.settleRender({ status: 'drawn' });

    expect(await result).toEqual({ status: 'stopped' });
    expect(h.log.slice(before)).toEqual(['sound-closed']);
    expect(h.cancels()).toBe(0);
  });

  it.each([
    ['addAudio', 'audio'],
    ['addFrame', 'frame'],
    ['finish', 'finish'],
  ] as const)(
    'cancels the writer for a stop during %s and starts nothing more',
    async (_label, kind) => {
      const { h, result, before } = await stopped(
        (h) => {
          h.behaviour.writer = (asked) => (asked === kind ? 'hold' : 'ok');
        },
        startMessage({ seconds: 2 }),
      );

      expect(result).toEqual({ status: 'stopped' });
      expect(h.cancels()).toBe(1);
      expect(h.log.slice(0, before.length)).toEqual(before);
      expect(h.log.slice(before.length)).toEqual(['cancel', 'sound-closed']);
      expect(h.pendingWrites()).toBe(0);
    },
  );

  it('sends no finishing and calls no finish when the stop comes with the last frame', async () => {
    const h = harness();
    const controller = new AbortController();
    const send = h.parts.send;
    const parts: EncodeParts = {
      ...h.parts,
      send(message) {
        send(message);
        if (message.type === 'frame' && message.done === 10) controller.abort();
      },
    };

    const result = await encodeMovie(
      parts,
      startMessage({ seconds: 1, sound: false }),
      controller.signal,
    );

    expect(result).toEqual({ status: 'stopped' });
    expect(h.calls.finish).toBe(0);
    expect(h.log).not.toContain('send finishing');
  });

  it('answers stopped, not the failure, when one comes after the stop', async () => {
    const h = harness();
    h.behaviour.render = (call) => (call === 1 ? 'hold' : { status: 'drawn' });
    const { result, controller } = run(h, startMessage({ seconds: 1, sound: false }));
    await flush();

    controller.abort();
    h.settleRender({ status: 'failed', detail: 'too late to matter' });

    expect(await result).toEqual({ status: 'stopped' });
    expect(h.calls.frame).toBe(1);
  });
});
