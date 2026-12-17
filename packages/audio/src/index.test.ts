import { describe, expect, expectTypeOf, it } from 'vitest';

import * as audio from './index';
import { firstFrameAtOrAfter } from './mix-frames';
import type {
  AudioMixer,
  MixFeed,
  MixFeedIssue,
  MixFeedIssueCode,
  MixFeedOptions,
  MixFeederOptions,
  MixFeederScope,
  MixFillResult,
  MixPlan,
  MixPreviewAnchor,
  MixPreviewFailure,
  MixPreviewFailureCode,
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewResult,
  MixPreviewStats,
  MixProcessor,
  MixProcessorBase,
  MixSource,
  MixTransport,
  MixWorkletScope,
  PreparedAudio,
  PreparedAudioFailure,
  PreparedAudioFailureCode,
  PreparedAudioResult,
  PreparedAudioSource,
  PreviewClock,
  PreviewClockContext,
  PreviewClockFallback,
  PreviewClockMode,
  PreviewClockOptions,
  PreviewClockReading,
  PreviewClockState,
  PreviewClockStats,
} from './index';

describe('audio entry point', () => {
  it('exposes its package name', () => {
    const name = audio.PACKAGE_NAME;

    expect(name).toBe('@moviemaker/audio');
  });

  it('exports its package name, the mix format, the mixer, the feed, the preview host parts, and the preview clock, besides its types', () => {
    expect(Object.keys(audio).sort()).toEqual([
      'MIX_CHANNELS',
      'MIX_PROCESSOR_NAME',
      'MIX_SAMPLE_RATE',
      'PACKAGE_NAME',
      'chooseMixTransport',
      'createAudioMixer',
      'createMixFeed',
      'createMixPreviewHost',
      'createPreviewClock',
      'defineMixProcessor',
      'mixFrameAt',
      'startMixFeeder',
    ]);
  });

  it('mixes at 48 000 Hz in stereo', () => {
    expect([audio.MIX_SAMPLE_RATE, audio.MIX_CHANNELS]).toEqual([48_000, 2]);
  });

  it('exports the prepared audio types: a source whose file is not prepared fails to open', async () => {
    const code: PreparedAudioFailureCode = 'not-prepared';
    const failure: PreparedAudioFailure = { code, message: 'no file' };
    const missing: PreparedAudioResult<PreparedAudio> = { ok: false, failure };
    const source: PreparedAudioSource = { open: () => Promise.resolve(missing) };

    const result = await source.open('fp1-abc');

    expect(result).toEqual({ ok: false, failure: { code: 'not-prepared', message: 'no file' } });
  });

  it('exports the mixer types: a mixer over a source with no frames to give counts them missing', () => {
    const plan: MixPlan = { audio: [] };
    const source: MixSource = { pull: () => 0 };
    const mixer: AudioMixer = audio.createAudioMixer();
    const into = new Float32Array(8).fill(1);

    const missing = mixer.mix(plan, 0, 4, into, source);

    expect([missing, Array.from(into)]).toEqual([0, [0, 0, 0, 0, 0, 0, 0, 0]]);
  });

  it('exports the feed types: a feed over a source that never opens fills a plan with no segments', async () => {
    const options: MixFeedOptions = { maxFrames: 100 };
    const source: PreparedAudioSource = {
      open: () => Promise.reject(new Error('a plan with no segments opens nothing')),
    };
    const feed: MixFeed = audio.createMixFeed(source, options);
    const code: MixFeedIssueCode = 'io-error';
    const issue: MixFeedIssue = { code, fingerprint: 'fp1-abc', message: 'unused' };

    const result: MixFillResult = await feed.fill({ audio: [] }, 0, 100);

    expect([issue.code, result]).toEqual(['io-error', { aborted: false, issues: [] }]);
  });

  it('exports chooseMixTransport: shared only when isolated and SharedArrayBuffer exists', () => {
    const transports: MixTransport[] = [
      audio.chooseMixTransport({ crossOriginIsolated: true }),
      audio.chooseMixTransport({ crossOriginIsolated: false }),
      audio.chooseMixTransport({}),
    ];

    expect(transports).toEqual(['shared', 'port', 'port']);
  });

  it('exports the processor: a class over the base it is given, silent without a plan', () => {
    class Base implements MixProcessorBase {
      readonly port = { onmessage: null } as unknown as MessagePort;
    }
    const scope: MixWorkletScope = { sampleRate: 48_000, currentFrame: 0 };
    const Processor = audio.defineMixProcessor(Base, scope);
    const processor: MixProcessor = new Processor({
      processorOptions: { transport: 'port', ring: { readAhead: 9_600, lanes: 1 } },
    });
    const left = new Float32Array(128).fill(1);
    const right = new Float32Array(128).fill(1);

    const alive = processor.process([], [[left, right]]);

    expect([audio.MIX_PROCESSOR_NAME, alive, left.every((x) => x === 1)]).toEqual([
      'moviemaker-mix',
      true,
      true,
    ]);
  });

  it('exports the feeder: it listens on its scope for one message', () => {
    const types: string[] = [];
    const scope: MixFeederScope = { addEventListener: (type) => types.push(type) };
    const options: MixFeederOptions = {
      source: { open: () => Promise.reject(new Error('unused')) },
    };

    audio.startMixFeeder(scope, options);

    expect(types).toEqual(['message']);
  });

  it('exports the host: a context without a worklet is refused as unsupported', async () => {
    const options = {
      context: { sampleRate: 48_000, audioWorklet: undefined },
      workletUrl: 'mix.worklet.js',
      feeder: { postMessage: () => undefined },
    } as unknown as MixPreviewHostOptions;

    const result: MixPreviewResult<MixPreviewHost> = await audio.createMixPreviewHost(options);

    expect(result.ok).toBe(false);
    expect(!result.ok && result.failure.code).toBe('unsupported');
  });

  it('types the host: its methods, its statistics, and its failures are exactly the plan', () => {
    expectTypeOf<keyof MixPreviewHost>().toEqualTypeOf<
      'transport' | 'setPlan' | 'play' | 'pause' | 'seek' | 'anchors' | 'reopen' | 'stats' | 'close'
    >();
    expectTypeOf<keyof MixPreviewStats>().toEqualTypeOf<
      | 'transport'
      | 'playing'
      | 'primed'
      | 'position'
      | 'anchor'
      | 'quantaMixed'
      | 'framesMissing'
      | 'anchorJumps'
      | 'issues'
      | 'lanesExhausted'
      | 'failure'
    >();
    expectTypeOf<keyof MixPreviewHostOptions>().toEqualTypeOf<
      'context' | 'workletUrl' | 'feeder' | 'transport' | 'readAhead' | 'lanes'
    >();
    expectTypeOf<MixPreviewFailureCode>().toEqualTypeOf<
      'unsupported' | 'module-failed' | 'processor-failed' | 'feeder-failed'
    >();
    expectTypeOf<keyof MixPreviewFailure>().toEqualTypeOf<'code' | 'message'>();
    expectTypeOf<MixTransport>().toEqualTypeOf<'shared' | 'port'>();
    expectTypeOf<ReturnType<MixPreviewHost['play']>>().toEqualTypeOf<
      Promise<MixPreviewResult<void>>
    >();
    expectTypeOf<ReturnType<MixPreviewHost['stats']>>().toEqualTypeOf<Promise<MixPreviewStats>>();
  });

  it('exports mixFrameAt as the first frame at or after the time, over seeded times (CT4)', () => {
    let state = 12_345;
    const random = (): number => {
      state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
      return state / 4_294_967_296;
    };
    const wrong: number[] = [];

    for (let n = 0; n < 2_000; n += 1) {
      const time = Math.floor(random() * 2 ** Math.floor(1 + random() * 52));
      const exact = Number((6n * BigInt(time) + 124n) / 125n);
      const frame = audio.mixFrameAt(time);
      if (frame !== firstFrameAtOrAfter(time) || frame !== exact) wrong.push(time);
    }

    expect(wrong).toEqual([]);
  });

  it('exports the preview clock: without audio it runs on now alone (CT4)', () => {
    const options: PreviewClockOptions = { now: () => 2_000 };
    const clock: PreviewClock = audio.createPreviewClock(options);
    clock.start(500_000, 10_000_000);

    const at: PreviewClockReading = clock.read(2_250);

    expect([at, clock.stats().mode]).toEqual([
      { t: 750_000, state: 'running', mode: 'system' },
      'system',
    ]);
  });

  it('types the preview clock: its members, readings, statistics, and options are exactly the plan (CT4)', () => {
    expectTypeOf<keyof PreviewClock>().toEqualTypeOf<'start' | 'stop' | 'read' | 'stats'>();
    expectTypeOf<keyof PreviewClockReading>().toEqualTypeOf<'t' | 'state' | 'mode'>();
    expectTypeOf<keyof PreviewClockStats>().toEqualTypeOf<
      | 'mode'
      | 'fallbacks'
      | 'lastFallback'
      | 'anchorsUsed'
      | 'lastOutputTimestamp'
      | 'baseLatency'
      | 'outputLatency'
    >();
    expectTypeOf<keyof PreviewClockOptions>().toEqualTypeOf<'audio' | 'now' | 'holdLimitMs'>();
    expectTypeOf<keyof PreviewClockContext>().toEqualTypeOf<
      'state' | 'sampleRate' | 'baseLatency' | 'outputLatency' | 'getOutputTimestamp'
    >();
    expectTypeOf<PreviewClockMode>().toEqualTypeOf<'audio' | 'system'>();
    expectTypeOf<PreviewClockState>().toEqualTypeOf<'paused' | 'holding' | 'running' | 'ended'>();
    expectTypeOf<PreviewClockFallback>().toEqualTypeOf<
      'no-anchor' | 'context-not-running' | 'output-stalled'
    >();
    expectTypeOf<keyof MixPreviewAnchor>().toEqualTypeOf<
      'epoch' | 'position' | 'contextFrame' | 'reason'
    >();
    expectTypeOf<MixPreviewAnchor['reason']>().toEqualTypeOf<'start' | 'jump'>();
    expectTypeOf<AudioContext>().toMatchTypeOf<PreviewClockContext>();
  });
});
