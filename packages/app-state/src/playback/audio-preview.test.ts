import { MIX_SAMPLE_RATE, createPreviewClock, mixFrameAt } from '@moviemaker/audio';
import type {
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewResult,
  PreviewClock,
} from '@moviemaker/audio';
import { asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type { EditPlan, Fingerprint, Micros, PhotoAsset, Project } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import { describe, expect, it } from 'vitest';

import type { Diagnostic } from '../store/state';
import { PLAYBACK_MAX_PLAY_RETRIES, createAudioPreview } from './audio-preview';
import type { AudioPreview, PlaybackFeeder } from './audio-preview';

const S = 1_000_000;

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

// Lets every promise the preview is waiting on settle.
async function flush(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

const OK: MixPreviewResult<void> = { ok: true, value: undefined };

const failing = (
  code: 'unsupported' | 'module-failed' | 'processor-failed' | 'feeder-failed',
): MixPreviewResult<void> => ({ ok: false, failure: { code, message: `${code} (test)` } });

type PlayAnswer = MixPreviewResult<void> | Deferred<MixPreviewResult<void>>;

function photoPlan(): EditPlan {
  const asset: PhotoAsset = {
    id: asAssetId('photo-1'),
    fingerprint: `fp1-1000-${'a'.repeat(64)}`,
    fileName: 'photo-1.jpg',
    locations: { windows: 'C:\\media\\photo-1.jpg' },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
  const project: Project = {
    schemaVersion: 1,
    id: 'project-audio-preview-tests',
    name: 'Audio preview tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: { [asset.id]: asset },
    sequence: [
      {
        kind: 'photo',
        id: asClipId('clip-1'),
        assetId: asset.id,
        duration: 4 * S,
        rotation: 0,
        effects: [],
      },
    ],
    captions: [],
    music: [],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
  const compile = createCompiler({
    resolveAsset: (found) => ({ variant: 'original', source: found.fileName }),
    isKnownPreset,
  });
  return compile(project, 'preview');
}

interface Options {
  readonly audio?: boolean;
  readonly sampleRate?: number;
  readonly contextState?: AudioContextState;
  readonly plays?: readonly PlayAnswer[];
  readonly resume?: 'resolve' | 'reject';
  readonly close?: 'resolve' | 'reject';
  readonly createContextThrows?: boolean;
  readonly startFeederThrows?: boolean;
  readonly createHostRejects?: boolean;
  readonly noPlan?: boolean;
}

// The controller's part is played by the test: `waiting` is what the target answers while a run waits for the host.
function build(options: Options = {}) {
  const log: string[] = [];
  const time = { ms: 0 };
  const diagnostics: Diagnostic[] = [];
  const reopened: Fingerprint[] = [];
  const targets: Array<{ reopen(fingerprint: Fingerprint): void }> = [];
  const hostOptionsSeen: MixPreviewHostOptions[] = [];
  const setPlans: EditPlan[] = [];
  const target: {
    waiting: Micros | undefined;
    starts: Array<[PreviewClock, Micros]>;
    sound: number;
  } = {
    waiting: undefined,
    starts: [],
    sound: 0,
  };
  const calls = { resume: 0, close: 0, terminate: 0, hostClose: 0, plays: 0, feeders: 0 };
  const plays = [...(options.plays ?? [])];
  const creations: Array<Deferred<MixPreviewResult<MixPreviewHost>>> = [];
  const contextBox = {
    sampleRate: options.sampleRate ?? MIX_SAMPLE_RATE,
    state: options.contextState ?? ('suspended' as AudioContextState),
    baseLatency: 0,
    outputLatency: 0,
    getOutputTimestamp: (): AudioTimestamp => ({ contextTime: 0, performanceTime: 0 }),
    resume: (): Promise<void> => {
      calls.resume += 1;
      return options.resume === 'reject'
        ? Promise.reject(new Error('resume refused'))
        : Promise.resolve();
    },
    close: (): Promise<void> => {
      calls.close += 1;
      return options.close === 'reject'
        ? Promise.reject(new Error('close refused'))
        : Promise.resolve();
    },
  };
  const context = contextBox as unknown as AudioContext;

  const feeder: PlaybackFeeder = {
    postMessage: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    terminate: () => {
      calls.terminate += 1;
      log.push('terminate');
    },
  };

  const host: MixPreviewHost = {
    transport: 'port',
    setPlan(plan) {
      log.push('setPlan');
      setPlans.push(plan as EditPlan);
    },
    play() {
      calls.plays += 1;
      log.push('play');
      const answer = plays.shift() ?? OK;
      return 'promise' in answer ? answer.promise : Promise.resolve(answer);
    },
    pause: () => {
      log.push('pause');
    },
    seek: (frame) => {
      log.push(`seek:${frame}`);
    },
    anchors: () => [],
    reopen: (fingerprint) => {
      reopened.push(fingerprint);
    },
    stats: () => Promise.reject(new Error('stats is not used here')),
    close: () => {
      calls.hostClose += 1;
      log.push('close');
    },
  };

  const preview: AudioPreview = createAudioPreview(
    {
      audio:
        options.audio === false
          ? undefined
          : {
              createContext: () => {
                if (options.createContextThrows === true) throw new Error('no context');
                return context;
              },
              workletUrl: 'mix.worklet.js',
              startFeeder: () => {
                if (options.startFeederThrows === true) throw new Error('no worker');
                calls.feeders += 1;
                log.push('startFeeder');
                return feeder;
              },
            },
      now: () => time.ms,
      addReopenTarget: (registered) => {
        log.push('register');
        targets.push(registered);
        return () => {
          log.push('unregister');
        };
      },
      reportDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      target: {
        waitingRunStart: () => target.waiting,
        runStarted: (clock, from) => {
          target.starts.push([clock, from]);
        },
        soundChanged: () => {
          target.sound += 1;
        },
      },
    },
    {
      createMixPreviewHost: (hostOptions: MixPreviewHostOptions) => {
        log.push('createHost');
        hostOptionsSeen.push(hostOptions);
        if (options.createHostRejects === true) return Promise.reject(new Error('no host'));
        const creation = deferred<MixPreviewResult<MixPreviewHost>>();
        creations.push(creation);
        return creation.promise;
      },
      createPreviewClock: (clockOptions) => {
        log.push(clockOptions?.audio === undefined ? 'clock:system' : 'clock:audio');
        const real = createPreviewClock(clockOptions);
        return {
          start(from, duration) {
            log.push(`clock.start:${from}`);
            real.start(from, duration);
          },
          stop() {
            log.push('clock.stop');
            return real.stop();
          },
          read: (at) => real.read(at),
          stats: () => real.stats(),
        };
      },
    },
  );
  if (options.noPlan !== true) preview.setPlan(photoPlan());

  return {
    preview,
    log,
    time,
    diagnostics,
    reopened,
    targets,
    hostOptionsSeen,
    context,
    feeder,
    setPlans,
    target,
    calls,
    contextBox,
    host,
    // Like the controller's `play()`: the gesture, then the run from `from`.
    play(from: Micros): void {
      target.waiting = from;
      preview.gesture();
      preview.startRun(from);
    },
    // The creation answers with the host.
    async arrive(): Promise<void> {
      creations.at(-1)?.resolve({ ok: true, value: host });
      await flush();
    },
    async refuseCreation(code: 'unsupported' | 'module-failed'): Promise<void> {
      creations.at(-1)?.resolve({ ok: false, failure: { code, message: `${code} (test)` } });
      await flush();
    },
    creations: () => creations.length,
  };
}

type Built = ReturnType<typeof build>;

const countOf = (log: readonly string[], entry: string): number =>
  log.filter((item) => item === entry || item.startsWith(`${entry}:`)).length;

const keys = (diagnostics: readonly Diagnostic[]): string[] => diagnostics.map((d) => d.key);

describe('the audio preview: the clock follows the audio with a host (CL1)', () => {
  it('runs on the audio clock once a host exists', async () => {
    const built = build();

    built.play(0);
    await built.arrive();

    expect(built.preview.clockStats()?.mode).toBe('audio');
    expect(built.preview.readClock()?.mode).toBe('audio');
  });

  it('runs on the system clock, silent for no-audio-ports, when the app passed no audio', () => {
    const built = build({ audio: false });

    built.play(0);

    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.preview.sound()).toEqual({ on: false, silence: 'no-audio-ports' });
    expect(built.target.starts).toHaveLength(1);
    expect(built.log).toEqual(['clock:system', 'clock.start:0']);
  });

  it('runs on the audio clock for a plan with no audio segment: the host plays every plan', async () => {
    const built = build({ noPlan: true });
    const plan = photoPlan();
    built.preview.setPlan(plan);

    built.play(0);
    await built.arrive();

    expect(plan.audio).toEqual([]);
    expect(built.setPlans).toEqual([plan]);
    expect(built.preview.clockStats()?.mode).toBe('audio');
    expect(built.calls.plays).toBe(1);
  });
});

describe('the audio preview: the clock falls by itself, the preview does not restart it (CL4)', () => {
  async function fallen(): Promise<Built> {
    const built = build({ plays: [deferred<MixPreviewResult<void>>()] });
    built.play(0);
    await built.arrive();
    built.time.ms = 2_500;
    return built;
  }

  it('starts no clock when the audio clock falls to system within a run', async () => {
    const built = await fallen();

    const reading = built.preview.readClock();

    expect(reading?.mode).toBe('system');
    expect(countOf(built.log, 'clock.start')).toBe(1);
    expect(built.target.starts).toHaveLength(1);
  });

  it('does not switch back to audio when the context runs afterwards', async () => {
    const built = await fallen();
    built.preview.readClock();

    built.contextBox.state = 'running';
    built.time.ms = 3_000;

    expect(built.preview.readClock()?.mode).toBe('system');
    expect(countOf(built.log, 'clock.start')).toBe(1);
  });
});

describe('the audio preview: the sample rate (AU2)', () => {
  it('closes a context that is not at 48 kHz once, makes no feeder or host, and runs on the system clock', async () => {
    const built = build({ sampleRate: 44_100 });

    built.play(0);
    await flush();
    built.preview.gesture();
    built.preview.startRun(0);
    await built.preview.dispose();

    expect(built.calls.close).toBe(1);
    expect(built.calls.feeders).toBe(0);
    expect(built.creations()).toBe(0);
    expect(built.calls.resume).toBe(0);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'wrong-sample-rate' });
    expect(built.diagnostics).toEqual([
      expect.objectContaining({
        key: 'playback:host-unavailable',
        kind: 'playback',
        code: 'wrong-sample-rate',
      }),
    ]);
    expect(built.target.starts).toHaveLength(2);
    expect(built.target.starts[0]?.[0].read().mode).toBe('system');
  });
});

describe('the audio preview: the host is created once and the run waits for it (AU3)', () => {
  it('makes the feeder, then the host, then gives it the plan, then the clock, then seeks, plays, and starts', async () => {
    const built = build();

    built.play(1_500_000);

    expect(built.log).toEqual(['startFeeder', 'createHost']);
    expect(built.preview.readClock()).toBeUndefined();
    expect(built.target.starts).toHaveLength(0);

    await built.arrive();

    expect(built.log).toEqual([
      'startFeeder',
      'createHost',
      'register',
      'setPlan',
      'clock:audio',
      `seek:${mixFrameAt(1_500_000)}`,
      'play',
      'clock.start:1500000',
    ]);
    expect(built.setPlans).toHaveLength(1);
    expect(built.calls.feeders).toBe(1);
    expect(built.creations()).toBe(1);
  });

  it('hands the host the plan last given, by identity, even when it changed while the host was made', async () => {
    const built = build({ noPlan: true });
    const first = photoPlan();
    const second = photoPlan();
    built.preview.setPlan(first);

    built.play(0);
    built.preview.setPlan(second);
    await built.arrive();

    expect(built.setPlans).toHaveLength(1);
    expect(built.setPlans[0]).toBe(second);
  });

  it('starts no run for a pause made while the host was made, and the next run uses that host', async () => {
    const built = build();
    built.play(0);

    built.target.waiting = undefined;
    const stoppedAt = built.preview.stopRun();
    await built.arrive();

    expect(stoppedAt).toBeUndefined();
    expect(built.log).toEqual(['startFeeder', 'createHost', 'register', 'setPlan', 'clock:audio']);
    expect(built.preview.readClock()).toBeUndefined();

    built.target.waiting = 700_000;
    built.preview.startRun(700_000);

    expect(built.log.slice(5)).toEqual([
      `seek:${mixFrameAt(700_000)}`,
      'play',
      'clock.start:700000',
    ]);
    expect(built.creations()).toBe(1);
  });

  it('starts the run at the time the target wants when it arrives, after a seek during the creation', async () => {
    const built = build();
    built.play(0);

    built.target.waiting = 2 * S;
    await built.arrive();

    expect(built.log.slice(-3)).toEqual([
      `seek:${mixFrameAt(2 * S)}`,
      'play',
      'clock.start:2000000',
    ]);
    expect(built.target.starts.map(([, from]) => from)).toEqual([2 * S]);
  });

  it("registers the host as the session's reopen target, and a reopen reaches the host", async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const fingerprint = `fp1-1000-${'b'.repeat(64)}` as Fingerprint;

    built.targets[0]?.reopen(fingerprint);

    expect(built.targets).toHaveLength(1);
    expect(built.reopened).toEqual([fingerprint]);
  });

  it('creates the host from the context, the worklet URL, and the feeder, and leaves the transport to the host', () => {
    const built = build();

    built.play(0);

    expect(built.hostOptionsSeen).toHaveLength(1);
    expect(built.hostOptionsSeen[0]).toEqual({
      context: built.context,
      workletUrl: 'mix.worklet.js',
      feeder: built.feeder,
    });
  });

  it('asks for no second creation while one is awaited', () => {
    const built = build();

    built.play(0);
    built.preview.startRun(S);

    expect(built.creations()).toBe(1);
    expect(built.calls.feeders).toBe(1);
  });
});

describe('the audio preview: a creation refused (AU4)', () => {
  it('terminates its feeder, is silent until the end, reports once, and makes no second host', async () => {
    const built = build();
    built.play(0);

    await built.refuseCreation('unsupported');
    for (let n = 1; n <= 3; n += 1) {
      built.play(n * S);
      await flush();
    }

    expect(built.calls.terminate).toBe(1);
    expect(built.creations()).toBe(1);
    expect(built.calls.feeders).toBe(1);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(keys(built.diagnostics)).toEqual(['playback:host-unavailable']);
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.target.starts.map(([, from]) => from)).toEqual([0, S, 2 * S, 3 * S]);
  });
});

describe('the audio preview: play answers unsupported, the preview retries (AU5)', () => {
  it.each([1, 2, 3])(
    'goes on after %i failures: no pause, no silence, the sound on at the success',
    async (failures) => {
      const built = build({
        plays: [...Array.from({ length: failures }, () => failing('unsupported')), OK],
      });

      built.play(0);
      await built.arrive();

      expect(built.calls.plays).toBe(failures + 1);
      expect(built.log).not.toContain('pause');
      expect(built.log).not.toContain('close');
      expect(built.diagnostics).toEqual([]);
      expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
      expect(built.preview.readClock()).toBeDefined();
    },
  );

  it('keeps the sound off until the success', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    const before = built.preview.sound();

    answer.resolve(OK);
    await flush();

    expect(before).toEqual({ on: false, silence: 'not-started' });
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
  });

  it('gives up after the retries: one diagnostic, silent, the host closed, its feeder ended, its target removed, the run on the system clock', async () => {
    const built = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 2 }, () => failing('unsupported')),
    });

    built.play(0);
    await built.arrive();

    expect(built.calls.plays).toBe(PLAYBACK_MAX_PLAY_RETRIES + 1);
    expect(keys(built.diagnostics)).toEqual(['playback:play-failed']);
    expect(built.diagnostics[0]).toMatchObject({ kind: 'playback', code: 'unsupported' });
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(built.calls.hostClose).toBe(1);
    expect(built.calls.terminate).toBe(1);
    expect(built.log).toContain('unregister');
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.preview.readClock()?.mode).toBe('system');
    expect(built.target.starts).toHaveLength(2);
    expect(built.target.starts[1]?.[1]).toBe(0);
  });

  it('makes no host after the retries are spent, whatever the later runs', async () => {
    const built = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported')),
    });
    built.play(0);
    await built.arrive();

    built.preview.stopRun();
    built.play(S);
    await flush();

    expect(built.creations()).toBe(1);
    expect(built.calls.plays).toBe(PLAYBACK_MAX_PLAY_RETRIES + 1);
  });
});

describe('the audio preview: a late success restarts the run (AU5)', () => {
  it('restarts at the time the clock read after it fell to system: one seek, one clock start', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    built.time.ms = 2_500;
    const seeks = countOf(built.log, 'seek');

    answer.resolve(OK);
    await flush();

    expect(countOf(built.log, 'seek')).toBe(seeks + 1);
    expect(built.log.slice(-2)).toEqual([`seek:${mixFrameAt(500_000)}`, 'clock.start:500000']);
    expect(countOf(built.log, 'clock.start')).toBe(2);
    expect(built.target.starts.map(([, from]) => from)).toEqual([0, 500_000]);
    expect(built.preview.readClock()?.mode).toBe('audio');
  });

  it('calls nothing more for a success while the clock still holds', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    built.time.ms = 500;
    const before = [...built.log];

    answer.resolve(OK);
    await flush();

    expect(built.log).toEqual(before);
    expect(built.target.starts).toHaveLength(1);
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
  });
});

describe('the audio preview: a pause, a seek, or the end stops the retries (AU5)', () => {
  const stops = {
    pause: (built: Built) => built.preview.stopRun(),
    seek: (built: Built) => built.preview.startRun(S),
    end: (built: Built) => built.preview.stopRun(),
  };

  it.each(['pause', 'seek', 'end'] as const)('asks no more of play() after a %s', async (stop) => {
    const first = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [first, failing('unsupported'), failing('unsupported')] });
    built.play(0);
    await built.arrive();

    stops[stop](built);
    first.resolve(failing('unsupported'));
    await flush();

    expect(built.calls.plays).toBe(1);
    expect(built.diagnostics).toEqual([]);
    expect(built.calls.hostClose).toBe(0);
  });
});

describe('the audio preview: stopping a run pauses the host and stops the clock together', () => {
  it('pauses the host, then stops the clock, answers the time, and calls nothing for a second stop', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const before = built.log.length;

    const first = built.preview.stopRun();
    const second = built.preview.stopRun();

    expect(first).toBe(0);
    expect(second).toBeUndefined();
    expect(built.log.slice(before)).toEqual(['pause', 'clock.stop']);
    expect(built.preview.readClock()).toBeUndefined();
  });

  it('stops a system run without touching a host', () => {
    const built = build({ audio: false });
    built.play(0);
    built.time.ms = 250;

    const stoppedAt = built.preview.stopRun();

    expect(stoppedAt).toBe(250_000);
    expect(built.log).toEqual(['clock:system', 'clock.start:0', 'clock.stop']);
  });
});

describe('the audio preview: the context gesture (AU1)', () => {
  it('makes the context and resumes it before gesture() returns, and resumes it again only while suspended', () => {
    const built = build();

    built.preview.gesture();
    const afterFirst = built.calls.resume;
    built.preview.gesture();
    const whileSuspended = built.calls.resume;
    built.contextBox.state = 'running';
    built.preview.gesture();

    expect(afterFirst).toBe(1);
    expect(whileSuspended).toBe(2);
    expect(built.calls.resume).toBe(2);
  });
});

describe("the audio preview: the audio's rejections (ER4)", () => {
  it("ignores a context.resume() that rejects: the run goes on and the host's play() answers", async () => {
    const built = build({ resume: 'reject' });

    built.play(0);
    await built.arrive();

    expect(built.preview.readClock()).toBeDefined();
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
    expect(built.diagnostics).toEqual([]);
  });

  it('resolves dispose although context.close() rejects', async () => {
    const built = build({ close: 'reject' });
    built.play(0);
    await built.arrive();

    await expect(built.preview.dispose()).resolves.toBeUndefined();

    expect(built.calls.close).toBe(1);
    expect(built.calls.hostClose).toBe(1);
  });
});

describe('the audio preview: a port that throws is a creation refused (ER5)', () => {
  it('treats a createContext that throws as unsupported: silent, one diagnostic, the run on the system clock', () => {
    const built = build({ createContextThrows: true });

    built.play(0);

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(built.diagnostics).toEqual([
      expect.objectContaining({ key: 'playback:host-unavailable', code: 'unsupported' }),
    ]);
    expect(built.creations()).toBe(0);
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.target.starts).toHaveLength(1);
  });

  it('treats a startFeeder that throws the same way, and leaves the context open', async () => {
    const built = build({ startFeederThrows: true });

    built.play(0);
    await flush();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(keys(built.diagnostics)).toEqual(['playback:host-unavailable']);
    expect(built.creations()).toBe(0);
    expect(built.calls.close).toBe(0);
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.target.starts.map(([, from]) => from)).toEqual([0]);
  });

  it('treats a host creation that throws the same way and ends the feeder', async () => {
    const built = build({ createHostRejects: true });

    built.play(0);
    await flush();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(keys(built.diagnostics)).toEqual(['playback:host-unavailable']);
    expect(built.calls.terminate).toBe(1);
    expect(built.target.starts).toHaveLength(1);
  });
});

describe('the audio preview: a dispose inside an await closes what the await answers', () => {
  it('closes a host that arrives after dispose, ends its feeder, and never registers, plans, or plays it', async () => {
    const built = build();
    built.play(0);

    await built.preview.dispose();
    await built.arrive();

    expect(built.log).toEqual(['startFeeder', 'createHost', 'close', 'terminate']);
    expect(built.calls.close).toBe(1);
    expect(built.target.starts).toHaveLength(0);
  });

  it('acts on nothing a held play() answers after dispose', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer, failing('unsupported')] });
    built.play(0);
    await built.arrive();

    await built.preview.dispose();
    const after = [...built.log];
    answer.resolve(failing('unsupported'));
    await flush();

    expect(built.log).toEqual(after);
    expect(built.calls.plays).toBe(1);
    expect(built.diagnostics).toEqual([]);
    expect(built.calls.hostClose).toBe(1);
  });

  it('makes no host for a run asked for after dispose, and answers the same promise twice', async () => {
    const built = build();
    built.play(0);
    await built.arrive();

    const first = built.preview.dispose();
    const second = built.preview.dispose();
    built.preview.gesture();
    built.preview.startRun(0);

    expect(second).toBe(first);
    await first;
    expect(built.calls.close).toBe(1);
    expect(built.calls.hostClose).toBe(1);
    expect(built.calls.terminate).toBe(1);
    expect(built.creations()).toBe(1);
    expect(built.log.filter((entry) => entry === 'pause')).toHaveLength(1);
  });
});
