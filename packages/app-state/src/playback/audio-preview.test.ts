import { MIX_SAMPLE_RATE, createPreviewClock, mixFrameAt } from '@moviemaker/audio';
import type {
  MixFeedIssue,
  MixPreviewFailure,
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewResult,
  MixPreviewStats,
  PreviewClock,
} from '@moviemaker/audio';
import { asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type { EditPlan, Fingerprint, Micros, PhotoAsset, Project } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createAppStateStore } from '../store/store';
import type { Diagnostic } from '../store/state';
import {
  PLAYBACK_FEED_POLL_MS,
  PLAYBACK_MAX_HOST_RECOVERIES,
  PLAYBACK_MAX_PLAY_RETRIES,
  createAudioPreview,
} from './audio-preview';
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

type FailureCode = 'unsupported' | 'module-failed' | 'processor-failed' | 'feeder-failed';

function statsOf(
  issues: readonly MixFeedIssue[] = [],
  failure: MixPreviewFailure | null = null,
): MixPreviewStats {
  return {
    transport: 'port',
    playing: false,
    primed: true,
    position: 0,
    anchor: null,
    quantaMixed: 0,
    framesMissing: 0,
    anchorJumps: 0,
    issues,
    lanesExhausted: 0,
    failure,
  };
}

const failureOf = (code: FailureCode): MixPreviewFailure => ({ code, message: `${code} (test)` });

function issueOf(letter: string, code: MixFeedIssue['code'] = 'not-prepared'): MixFeedIssue {
  return {
    code,
    fingerprint: `fp1-1000-${letter.repeat(64)}` as Fingerprint,
    message: `${code} ${letter} (test)`,
  };
}

// What a fake host's stats() answers next: a stats object, a rejection, or a held answer.
type StatsScript = MixPreviewStats | Error | Deferred<MixPreviewStats>;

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
  readonly resume?: 'resolve' | 'reject' | 'hold';
  readonly close?: 'resolve' | 'reject';
  readonly setTimeoutThrows?: boolean;
  readonly reportFeedIssuesThrows?: boolean;
  readonly removeTargetThrows?: boolean;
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
  const liveTargets = new Set<{ reopen(fingerprint: Fingerprint): void }>();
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
  const calls = {
    resume: 0,
    close: 0,
    terminate: 0,
    hostClose: 0,
    plays: 0,
    feeders: 0,
    stats: 0,
    unregister: 0,
  };
  const plays = [...(options.plays ?? [])];
  const creations: Array<Deferred<MixPreviewResult<MixPreviewHost>>> = [];
  const feedReports: MixFeedIssue[][] = [];
  // Faults a test switches on after the first host exists.
  const faults = { startFeederThrows: false, createHostRejects: false };
  // How deep inside `work` each notification to the target was sent.
  const inWork = { depth: 0, notified: [] as number[] };
  const kinds: string[] = [];
  const resumes: Array<Deferred<void>> = [];
  // The fake scheduler's timeouts: `advance` moves the one clock the preview and the scheduler share.
  const timeouts: Array<{ id: number; due: number; run: () => void }> = [];
  let timeoutIds = 0;
  const scheduler = {
    set: (run: () => void, ms: number): unknown => {
      if (options.setTimeoutThrows === true) throw new Error('no timers');
      timeoutIds += 1;
      timeouts.push({ id: timeoutIds, due: time.ms + ms, run });
      return timeoutIds;
    },
    clear: (handle: unknown): void => {
      const at = timeouts.findIndex((timeout) => timeout.id === handle);
      if (at >= 0) timeouts.splice(at, 1);
    },
  };
  const contextBox = {
    sampleRate: options.sampleRate ?? MIX_SAMPLE_RATE,
    state: options.contextState ?? ('suspended' as AudioContextState),
    baseLatency: 0,
    outputLatency: 0,
    getOutputTimestamp: (): AudioTimestamp => ({ contextTime: 0, performanceTime: 0 }),
    resume: (): Promise<void> => {
      calls.resume += 1;
      if (options.resume === 'hold') {
        const held = deferred<void>();
        resumes.push(held);
        return held.promise;
      }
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

  // Every creation answers a host of its own, so a replaced host is told from its replacement.
  interface FakeHost extends MixPreviewHost {
    script: StatsScript;
    closed: boolean;
    reopenCalls: Fingerprint[];
  }
  const hosts: FakeHost[] = [];
  function makeFakeHost(): FakeHost {
    const made: FakeHost = {
      transport: 'port',
      script: statsOf(),
      closed: false,
      reopenCalls: [],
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
        made.reopenCalls.push(fingerprint);
      },
      stats: () => {
        calls.stats += 1;
        const script = made.script;
        if (script instanceof Error) return Promise.reject(script);
        return 'promise' in script ? script.promise : Promise.resolve(script);
      },
      close: () => {
        calls.hostClose += 1;
        made.closed = true;
        log.push('close');
      },
    };
    hosts.push(made);
    return made;
  }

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
                if (options.startFeederThrows === true || faults.startFeederThrows) {
                  throw new Error('no worker');
                }
                calls.feeders += 1;
                log.push('startFeeder');
                return feeder;
              },
            },
      now: () => time.ms,
      addReopenTarget: (registered) => {
        log.push('register');
        targets.push(registered);
        liveTargets.add(registered);
        return () => {
          calls.unregister += 1;
          liveTargets.delete(registered);
          log.push('unregister');
          if (options.removeTargetThrows === true) throw new Error('no remover');
        };
      },
      reportFeedIssues: (issues) => {
        feedReports.push([...issues]);
        if (options.reportFeedIssuesThrows === true) throw new Error('no feed');
      },
      setTimeout: scheduler.set,
      clearTimeout: scheduler.clear,
      reportDiagnostic: (diagnostic) => diagnostics.push(diagnostic),
      work: (action) => {
        inWork.depth += 1;
        try {
          return action();
        } finally {
          inWork.depth -= 1;
        }
      },
      target: {
        waitingRunStart: () => target.waiting,
        runStarted: (clock, from) => {
          target.starts.push([clock, from]);
          kinds.push('runStarted');
          inWork.notified.push(inWork.depth);
        },
        soundChanged: () => {
          target.sound += 1;
          kinds.push('soundChanged');
          inWork.notified.push(inWork.depth);
        },
      },
    },
    {
      createMixPreviewHost: (hostOptions: MixPreviewHostOptions) => {
        log.push('createHost');
        hostOptionsSeen.push(hostOptions);
        if (options.createHostRejects === true || faults.createHostRejects) {
          return Promise.reject(new Error('no host'));
        }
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

  // The time moves; the scheduler's timeouts run in order, each when due.
  function advance(ms: number): void {
    time.ms += ms;
    for (;;) {
      const due = timeouts
        .filter((timeout) => timeout.due <= time.ms)
        .sort((a, b) => a.due - b.due)[0];
      if (due === undefined) return;
      timeouts.splice(timeouts.indexOf(due), 1);
      due.run();
    }
  }

  return {
    preview,
    log,
    time,
    diagnostics,
    reopened,
    targets,
    liveTargets,
    hostOptionsSeen,
    context,
    feeder,
    setPlans,
    target,
    calls,
    contextBox,
    hosts,
    faults,
    feedReports,
    resumes,
    timeouts,
    advance,
    notifiedDepths: inWork.notified,
    notifiedKinds: kinds,
    // Like the controller's `play()`: the gesture, then the run from `from`.
    play(from: Micros): void {
      target.waiting = from;
      preview.gesture();
      preview.startRun(from);
    },
    // The creation answers with the host.
    async arrive(): Promise<void> {
      creations.at(-1)?.resolve({ ok: true, value: makeFakeHost() });
      await flush();
    },
    async refuseCreation(code: FailureCode): Promise<void> {
      creations.at(-1)?.resolve({ ok: false, failure: { code, message: `${code} (test)` } });
      await flush();
    },
    // The time moves and the poll's answers settle.
    async elapse(ms: number): Promise<void> {
      advance(ms);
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

  it("makes no host for a run asked for without a new play()'s gesture after the retries are spent (the gesture is AU6's)", async () => {
    const built = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported')),
    });
    built.play(0);
    await built.arrive();

    built.preview.stopRun();
    built.preview.startRun(S);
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

function lastHost(built: Built) {
  const found = built.hosts.at(-1);
  if (found === undefined) throw new Error('no host was made');
  return found;
}

// The newest host's stats carry a failure and the poll reads it.
async function failLastHost(built: Built, code: FailureCode = 'processor-failed'): Promise<void> {
  lastHost(built).script = statsOf([], failureOf(code));
  await built.elapse(PLAYBACK_FEED_POLL_MS);
}

// A failure, then the replacement's creation answers a host.
async function replaceLastHost(
  built: Built,
  code: FailureCode = 'processor-failed',
): Promise<void> {
  await failLastHost(built, code);
  await built.arrive();
}

// Every recovery the limit allows is used, and the last host has failed: nothing can replace it.
async function exhaustRecoveries(built: Built, from: Micros = 0): Promise<void> {
  built.play(from);
  await built.arrive();
  for (let n = 1; n <= PLAYBACK_MAX_HOST_RECOVERIES; n += 1) await replaceLastHost(built);
  await failLastHost(built);
}

describe('the audio preview: a failed host is replaced on the same context (HR1, FE4)', () => {
  it.each(['processor-failed', 'feeder-failed', 'module-failed'] as const)(
    'replaces a host whose polled stats carry %s',
    async (code) => {
      const built = build();
      built.play(0);
      await built.arrive();

      await failLastHost(built, code);

      expect(built.hosts[0]?.closed).toBe(true);
      expect(built.calls.terminate).toBe(1);
      expect(built.calls.unregister).toBe(1);
      expect(built.diagnostics).toEqual([
        expect.objectContaining({ key: 'playback:host-failed', kind: 'playback', code }),
      ]);
      expect(built.creations()).toBe(2);
      expect(built.calls.feeders).toBe(2);
      expect(built.hostOptionsSeen[1]?.context).toBe(built.context);
      expect(built.hostOptionsSeen[1]?.context).toBe(built.hostOptionsSeen[0]?.context);
      expect(built.calls.close).toBe(0);
    },
  );

  it('replaces a host whose play() answers the failure itself, and the new host is registered and given the plan', async () => {
    const built = build({ plays: [failing('processor-failed')] });

    built.play(0);
    await built.arrive();
    await built.arrive();

    expect(built.hosts[0]?.closed).toBe(true);
    expect(built.calls.terminate).toBe(1);
    expect(keys(built.diagnostics)).toEqual(['playback:host-failed']);
    expect(built.diagnostics[0]).toMatchObject({ code: 'processor-failed' });
    expect(built.creations()).toBe(2);
    expect(built.hosts).toHaveLength(2);
    expect(built.liveTargets.size).toBe(1);
    expect(built.setPlans).toHaveLength(2);
  });

  it('replaces a host whose play() answers a failure after the run was stopped', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    built.preview.stopRun();

    answer.resolve(failing('feeder-failed'));
    await flush();

    expect(built.hosts[0]?.closed).toBe(true);
    expect(built.creations()).toBe(2);
    expect(keys(built.diagnostics)).toEqual(['playback:host-failed']);
  });
});

describe('the audio preview: the run follows the new host (HR2)', () => {
  it('restarts a run under way on the new host at the time the clock reads, the run going on on the system clock meanwhile', async () => {
    const built = build();
    built.play(S);
    await built.arrive();
    const before = built.log.length;

    await failLastHost(built);

    expect(built.target.starts.map(([, from]) => from)).toEqual([S, S]);
    expect(built.target.starts[1]?.[0].read().mode).toBe('system');
    expect(built.preview.readClock()?.mode).toBe('system');

    await built.elapse(300);
    await built.arrive();

    expect(built.log.slice(before)).toEqual([
      'clock.stop',
      'unregister',
      'close',
      'terminate',
      'clock:system',
      `clock.start:${S}`,
      'startFeeder',
      'createHost',
      'register',
      'setPlan',
      'clock:audio',
      'clock.stop',
      `seek:${mixFrameAt(S + 300_000)}`,
      'play',
      `clock.start:${S + 300_000}`,
    ]);
    expect(built.target.starts.map(([, from]) => from)).toEqual([S, S, S + 300_000]);
    expect(built.preview.readClock()?.mode).toBe('audio');
    expect(built.calls.plays).toBe(2);
  });

  it('replaces a host that fails while paused and starts nothing: no seek, no play, no clock start', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    built.target.waiting = undefined;
    built.preview.stopRun();
    const before = built.log.length;

    await failLastHost(built);
    await built.arrive();

    expect(built.log.slice(before)).toEqual([
      'unregister',
      'close',
      'terminate',
      'startFeeder',
      'createHost',
      'register',
      'setPlan',
      'clock:audio',
    ]);
    expect(built.preview.readClock()).toBeUndefined();
    expect(built.target.starts).toHaveLength(1);
  });

  it('follows a seek made while the replacement is made, and starts nothing for a pause made then', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    await failLastHost(built);

    built.preview.startRun(2 * S);
    await built.elapse(100);
    await built.arrive();

    expect(built.target.starts.map(([, from]) => from)).toEqual([0, 0, 2 * S, 2 * S + 100_000]);
    expect(built.creations()).toBe(2);

    await failLastHost(built);
    const stoppedAt = built.preview.stopRun();
    built.target.waiting = undefined;
    const before = built.log.length;
    await built.arrive();

    expect(stoppedAt).toBeGreaterThanOrEqual(2 * S);
    expect(built.log.slice(before)).toEqual(['register', 'setPlan', 'clock:audio']);
    expect(built.preview.readClock()).toBeUndefined();
  });

  it('goes on after a failure during the retries: the old host answers its late unsupported to nobody', async () => {
    const retry = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [failing('unsupported'), retry] });
    built.play(0);
    await built.arrive();
    expect(built.calls.plays).toBe(2);

    await failLastHost(built);
    retry.resolve(failing('unsupported'));
    await flush();

    expect(built.calls.plays).toBe(2);
    expect(keys(built.diagnostics)).toEqual(['playback:host-failed']);
    expect(built.creations()).toBe(2);
  });

  it('ignores the late success of a held play() of a host that failed meanwhile: the sound stays off and the run is not restarted by it', async () => {
    const held = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [held] });
    built.play(0);
    await built.arrive();

    await failLastHost(built);
    const starts = built.target.starts.length;
    held.resolve(OK);
    await flush();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'not-started' });
    expect(built.target.starts).toHaveLength(starts);
    expect(built.creations()).toBe(2);
    expect(built.hosts[0]?.closed).toBe(true);
  });
});

describe('the audio preview: a limit on new hosts (HR3)', () => {
  it('reports the fourth failure, makes no host, is silent host-failed until dispose, and goes on on the system clock', async () => {
    const built = build();
    await exhaustRecoveries(built);

    expect(built.creations()).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.calls.feeders).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });
    expect(built.diagnostics).toHaveLength(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(new Set(keys(built.diagnostics))).toEqual(new Set(['playback:host-failed']));
    expect(built.hosts.every((host) => host.closed)).toBe(true);
    expect(built.calls.terminate).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.liveTargets.size).toBe(0);
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.preview.readClock()?.mode).toBe('system');
    expect(built.timeouts).toHaveLength(0);
  });

  it('keeps one diagnostic in the store, the key replaced each time', async () => {
    const built = build();
    await exhaustRecoveries(built);
    const store = createAppStateStore<unknown>();

    for (const diagnostic of built.diagnostics) store.reportDiagnostic(diagnostic);

    expect(store.getState().diagnostics).toEqual([
      expect.objectContaining({ key: 'playback:host-failed', kind: 'playback' }),
    ]);
  });

  it('counts a creation that answers a failure, and retries it on the same context until the limit', async () => {
    const built = build();
    built.play(0);

    await built.refuseCreation('module-failed');
    await built.refuseCreation('processor-failed');
    await built.refuseCreation('feeder-failed');
    expect(built.creations()).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'not-started' });
    await built.refuseCreation('module-failed');

    expect(built.creations()).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'module-failed',
      'processor-failed',
      'feeder-failed',
      'module-failed',
    ]);
    expect(built.calls.terminate).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.target.starts.map(([, from]) => from)).toEqual([0]);
    expect(built.calls.close).toBe(0);
  });

  it("is silent for good when a replacement's creation answers unsupported", async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    await failLastHost(built);

    await built.refuseCreation('unsupported');
    built.play(S);
    await flush();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(keys(built.diagnostics)).toEqual(['playback:host-failed', 'playback:host-unavailable']);
    expect(built.creations()).toBe(2);
    expect(built.preview.clockStats()?.mode).toBe('system');
  });

  it.each(['startFeederThrows', 'createHostRejects'] as const)(
    'is silent for good when the replacement cannot be made because of a port that throws (%s)',
    async (fault) => {
      const built = build();
      built.play(0);
      await built.arrive();
      built.faults[fault] = true;

      await failLastHost(built);
      await flush();
      built.play(S);
      await flush();

      expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
      expect(keys(built.diagnostics)).toEqual([
        'playback:host-failed',
        'playback:host-unavailable',
      ]);
      expect(built.calls.feeders).toBe(fault === 'createHostRejects' ? 2 : 1);
      expect(built.calls.terminate).toBe(fault === 'createHostRejects' ? 2 : 1);
      expect(built.preview.clockStats()?.mode).toBe('system');
      expect(built.preview.readClock()?.mode).toBe('system');
      expect(built.timeouts).toHaveLength(0);
      expect(built.calls.close).toBe(0);
    },
  );
});

describe('the audio preview: the context is not the host (HR4)', () => {
  it('is closed by dispose alone, not by a failure, a retry, a recovery, or the limit', async () => {
    const built = build({ plays: [failing('unsupported'), OK] });
    built.play(0);
    await built.arrive();
    expect(built.calls.close).toBe(0);

    for (let n = 1; n <= PLAYBACK_MAX_HOST_RECOVERIES; n += 1) {
      await replaceLastHost(built);
      expect(built.calls.close).toBe(0);
    }
    await failLastHost(built);
    expect(built.calls.close).toBe(0);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });

    await built.preview.dispose();

    expect(built.calls.close).toBe(1);
    expect(built.hosts.every((host) => host.closed)).toBe(true);
  });
});

describe('the audio preview: the feed poll (FE1)', () => {
  it('has no timeout pending before a host exists, and sets one for the live host when it is made', async () => {
    const built = build();

    built.play(0);
    expect(built.timeouts).toHaveLength(0);
    await built.arrive();

    expect(built.timeouts).toHaveLength(1);
    expect(built.timeouts[0]?.due).toBe(built.time.ms + PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(0);
  });

  it('sets the next timeout only after the previous stats() answers', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const held = deferred<MixPreviewStats>();
    lastHost(built).script = held;

    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(1);
    expect(built.timeouts).toHaveLength(0);
    await built.elapse(10 * PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(1);

    held.resolve(statsOf());
    await flush();
    expect(built.timeouts).toHaveLength(1);
    expect(built.timeouts[0]?.due).toBe(built.time.ms + PLAYBACK_FEED_POLL_MS);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(2);
  });

  it('asks again every period and keeps asking after a stats() that rejects', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    lastHost(built).script = new Error('stats refused');

    await built.elapse(PLAYBACK_FEED_POLL_MS);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    lastHost(built).script = statsOf([], failureOf('feeder-failed'));
    await built.elapse(PLAYBACK_FEED_POLL_MS);

    expect(built.calls.stats).toBe(3);
    expect(built.creations()).toBe(2);
  });

  it('has no timeout pending without a host: after the limit, after the retries are spent, or after dispose', async () => {
    const limit = build();
    await exhaustRecoveries(limit);
    expect(limit.timeouts).toHaveLength(0);

    const spent = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported')),
    });
    spent.play(0);
    await spent.arrive();
    expect(spent.timeouts).toHaveLength(0);

    const disposed = build();
    disposed.play(0);
    await disposed.arrive();
    expect(disposed.timeouts).toHaveLength(1);
    await disposed.preview.dispose();
    expect(disposed.timeouts).toHaveLength(0);
    await disposed.elapse(10 * PLAYBACK_FEED_POLL_MS);
    expect(disposed.calls.stats).toBe(0);
  });

  it('has no timeout pending for a host that is replaced, and one for its replacement', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    lastHost(built).script = statsOf([], failureOf('processor-failed'));

    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.timeouts).toHaveLength(0);
    await built.arrive();

    expect(built.timeouts).toHaveLength(1);
    await built.elapse(10 * PLAYBACK_FEED_POLL_MS);
    expect(built.hosts[0]?.closed).toBe(true);
    expect(built.calls.stats).toBeGreaterThanOrEqual(2);
  });
});

describe("the audio preview: each issue of the host's feed is reported once (FE2)", () => {
  it('passes each issue to the session once across three polls, in the order read', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const [a, b, c] = [issueOf('a'), issueOf('b'), issueOf('c')] as const;

    lastHost(built).script = statsOf([a]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    lastHost(built).script = statsOf([a, b]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    lastHost(built).script = statsOf([a, b, c]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    await built.elapse(PLAYBACK_FEED_POLL_MS);

    expect(built.feedReports).toEqual([[a], [b], [c]]);
  });

  it('reports an issue again after a reopen cleared it, and drops a reply asked for before the reopen', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const a = issueOf('a');
    const b = issueOf('b');
    lastHost(built).script = statsOf([a, b]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.feedReports).toEqual([[a, b]]);

    // The reply is asked for before the reopen and answers after it.
    const stale = deferred<MixPreviewStats>();
    lastHost(built).script = stale;
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    [...built.liveTargets][0]?.reopen(a.fingerprint);
    stale.resolve(statsOf([a, b]));
    await flush();
    expect(built.feedReports).toEqual([[a, b]]);
    expect(lastHost(built).reopenCalls).toEqual([a.fingerprint]);

    lastHost(built).script = statsOf([a, b]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.feedReports).toEqual([[a, b], [a]]);
  });

  it('reports nothing when no issue is new, and each host starts with nothing reported', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const a = issueOf('a');
    lastHost(built).script = statsOf([a]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.feedReports).toEqual([[a]]);

    await replaceLastHost(built);
    lastHost(built).script = statsOf([a]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);

    expect(built.feedReports).toEqual([[a], [a]]);
  });

  it('reports the issues of a stats() that carries a failure, then replaces the host', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const a = issueOf('a');

    lastHost(built).script = statsOf([a], failureOf('feeder-failed'));
    await built.elapse(PLAYBACK_FEED_POLL_MS);

    expect(built.feedReports).toEqual([[a]]);
    expect(built.creations()).toBe(2);
  });
});

describe("the audio preview: the live host alone is the session's reopen target (FE3)", () => {
  it('registers a host once when it is made, and removes it once when it closes: a failure, the retries, dispose', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    expect(countOf(built.log, 'register')).toBe(1);
    expect(built.liveTargets.size).toBe(1);

    await replaceLastHost(built);

    expect(countOf(built.log, 'register')).toBe(2);
    expect(built.calls.unregister).toBe(1);
    expect(built.liveTargets.size).toBe(1);
    const unregisterAt = built.log.indexOf('unregister');
    expect(unregisterAt).toBeGreaterThan(-1);
    expect(built.log.indexOf('register', unregisterAt)).toBeGreaterThan(unregisterAt);

    [...built.liveTargets][0]?.reopen(issueOf('a').fingerprint);
    expect(built.hosts[0]?.reopenCalls).toEqual([]);
    expect(built.hosts[1]?.reopenCalls).toEqual([issueOf('a').fingerprint]);

    await built.preview.dispose();

    expect(countOf(built.log, 'register')).toBe(2);
    expect(built.calls.unregister).toBe(2);
    expect(built.liveTargets.size).toBe(0);
  });

  it("removes the target of a host that play()'s retries ended, and registers none for a refused creation", async () => {
    const spent = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported')),
    });
    spent.play(0);
    await spent.arrive();

    expect(countOf(spent.log, 'register')).toBe(1);
    expect(spent.calls.unregister).toBe(1);
    expect(spent.liveTargets.size).toBe(0);

    const refused = build();
    refused.play(0);
    await refused.refuseCreation('unsupported');
    expect(countOf(refused.log, 'register')).toBe(0);
    expect(refused.calls.unregister).toBe(0);
  });
});

describe('the audio preview: the silence the retries left ends at the next play() (AU6, HR3)', () => {
  const spentPlays = (): PlayAnswer[] =>
    Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported'));

  it("clears the silence before play() returns, resumes the context in the call, and makes one new feeder and host, the sound on at its play()'s success", async () => {
    const built = build({ plays: [...spentPlays(), OK] });
    built.play(0);
    await built.arrive();
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    const resumes = built.calls.resume;
    const soundChanges = built.target.sound;

    built.target.waiting = S;
    built.preview.gesture();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'not-started' });
    expect(built.target.sound).toBe(soundChanges + 1);
    expect(built.calls.resume).toBe(resumes + 1);
    expect(built.creations()).toBe(1);

    built.preview.startRun(S);
    expect(built.creations()).toBe(2);
    expect(built.calls.feeders).toBe(2);
    await built.arrive();

    expect(built.calls.plays).toBe(PLAYBACK_MAX_PLAY_RETRIES + 2);
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
    expect(built.preview.readClock()?.mode).toBe('audio');
    expect(built.hostOptionsSeen[1]?.context).toBe(built.context);
    expect(built.log.slice(-3)).toEqual([`seek:${mixFrameAt(S)}`, 'play', `clock.start:${S}`]);
    expect(built.calls.close).toBe(0);
  });

  it('lifts the silence of a context that is running as well, resuming it no more', async () => {
    const built = build({ contextState: 'running', plays: [...spentPlays(), OK] });
    built.play(0);
    await built.arrive();
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });

    built.play(S);
    await built.arrive();

    expect(built.calls.resume).toBe(1);
    expect(built.creations()).toBe(2);
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
  });

  it('counts that host against the limit: with it spent, play() makes no feeder or host and the silence becomes host-failed', async () => {
    const built = build({
      plays: [...Array.from({ length: PLAYBACK_MAX_HOST_RECOVERIES }, () => OK), ...spentPlays()],
    });
    built.play(0);
    await built.arrive();
    for (let n = 1; n <= PLAYBACK_MAX_HOST_RECOVERIES; n += 1) await replaceLastHost(built);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    const creations = built.creations();
    const feeders = built.calls.feeders;

    built.play(S);
    await flush();
    built.play(2 * S);
    await flush();

    expect(built.creations()).toBe(creations);
    expect(built.calls.feeders).toBe(feeders);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });
    expect(built.preview.clockStats()?.mode).toBe('system');
    expect(built.target.starts.at(-1)?.[1]).toBe(2 * S);
  });

  it('counts the hosts of earlier recoveries and of the silence together', async () => {
    const built = build({ plays: [OK, ...spentPlays(), ...spentPlays(), ...spentPlays()] });
    built.play(0);
    await built.arrive();
    await replaceLastHost(built);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });

    // Two hosts so far; a third and a fourth are allowed, each failing its retries.
    built.play(S);
    await built.arrive();
    expect(built.creations()).toBe(3);
    built.play(2 * S);
    await built.arrive();
    expect(built.creations()).toBe(4);
    built.play(3 * S);
    await flush();

    expect(built.creations()).toBe(1 + PLAYBACK_MAX_HOST_RECOVERIES);
    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });
  });

  const lasting: ReadonlyArray<readonly [string, () => Promise<Built>, PlaybackSilenceName]> = [
    [
      'a wrong sample rate',
      async () => {
        const built = build({ sampleRate: 44_100 });
        built.play(0);
        await flush();
        return built;
      },
      'wrong-sample-rate',
    ],
    [
      'a creation answering unsupported (AU4)',
      async () => {
        const built = build();
        built.play(0);
        await built.refuseCreation('unsupported');
        return built;
      },
      'unsupported',
    ],
    [
      'a feeder port that throws (ER5)',
      async () => {
        const built = build({ startFeederThrows: true });
        built.play(0);
        await flush();
        return built;
      },
      'unsupported',
    ],
    [
      'the limit spent by failures',
      async () => {
        const built = build();
        await exhaustRecoveries(built);
        return built;
      },
      'host-failed',
    ],
  ];

  it.each(lasting)(
    'makes no feeder or host at a second play() after %s, the run on the system clock',
    async (_name, silent, silence) => {
      const built = await silent();
      const creations = built.creations();
      const feeders = built.calls.feeders;
      const soundChanges = built.target.sound;

      built.play(S);
      await flush();

      expect(built.creations()).toBe(creations);
      expect(built.calls.feeders).toBe(feeders);
      expect(built.preview.sound()).toEqual({ on: false, silence });
      expect(built.target.sound).toBe(soundChanges);
      expect(built.preview.clockStats()?.mode).toBe('system');
      expect(built.target.starts.at(-1)?.[1]).toBe(S);
    },
  );
});

type PlaybackSilenceName = 'wrong-sample-rate' | 'unsupported' | 'host-failed';

describe('the audio preview: a dispose inside each await of the failures and the poll (DP2)', () => {
  it('closes the replacement a creation answers after dispose, ends its feeder, and never registers, plans, or plays it', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    await failLastHost(built);
    expect(built.creations()).toBe(2);

    await built.preview.dispose();
    const before = built.log.length;
    await built.arrive();

    expect(built.log.slice(before)).toEqual(['close', 'terminate']);
    expect(built.hosts[1]?.closed).toBe(true);
    expect(countOf(built.log, 'register')).toBe(1);
    expect(built.target.starts.map(([, from]) => from)).toEqual([0, 0]);
    expect(built.calls.terminate).toBe(2);
    expect(built.timeouts).toHaveLength(0);
  });

  it('retries nothing when a creation answers a failure after dispose', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    await failLastHost(built);

    await built.preview.dispose();
    await built.refuseCreation('module-failed');

    expect(built.creations()).toBe(2);
    expect(built.calls.feeders).toBe(2);
    expect(built.calls.terminate).toBe(2);
    expect(built.diagnostics).toHaveLength(1);
  });

  it('acts on nothing a stats() answers after dispose: no issue reported, no replacement, no next timeout', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const held = deferred<MixPreviewStats>();
    lastHost(built).script = held;
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(1);

    await built.preview.dispose();
    held.resolve(statsOf([issueOf('a')], failureOf('processor-failed')));
    await flush();

    expect(built.feedReports).toEqual([]);
    expect(built.creations()).toBe(1);
    expect(built.diagnostics).toEqual([]);
    expect(built.timeouts).toHaveLength(0);
    expect(built.calls.hostClose).toBe(1);
  });

  it('acts on nothing a stats() answers after its host was replaced', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    const held = deferred<MixPreviewStats>();
    lastHost(built).script = held;
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    expect(built.calls.stats).toBe(1);

    answer.resolve(failing('processor-failed'));
    await flush();
    expect(built.creations()).toBe(2);
    held.resolve(statsOf([issueOf('a')], failureOf('feeder-failed')));
    await flush();

    expect(built.feedReports).toEqual([]);
    expect(built.creations()).toBe(2);
    expect(keys(built.diagnostics)).toEqual(['playback:host-failed']);
    expect(built.diagnostics[0]).toMatchObject({ code: 'processor-failed' });
    expect(built.timeouts).toHaveLength(0);
  });

  it('acts on nothing a held context.resume() settles after dispose', async () => {
    const built = build({ resume: 'hold' });
    built.play(0);
    await built.arrive();
    expect(built.resumes).toHaveLength(1);

    await built.preview.dispose();
    const after = [...built.log];
    built.resumes[0]?.resolve(undefined);
    await flush();

    expect(built.log).toEqual(after);
    expect(built.calls.close).toBe(1);
    expect(built.calls.hostClose).toBe(1);
    expect(built.creations()).toBe(1);
  });

  it('acts on nothing a failure answered by a held play() says after dispose', async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();

    const disposing = built.preview.dispose();
    answer.resolve(failing('processor-failed'));
    await disposing;
    await flush();

    expect(built.creations()).toBe(1);
    expect(built.diagnostics).toEqual([]);
    expect(built.calls.hostClose).toBe(1);
    expect(built.calls.terminate).toBe(1);
    expect(built.calls.close).toBe(1);
    expect(built.calls.unregister).toBe(1);
  });
});

describe('the audio preview: the ports of the feed and the poll that throw', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('survives a scheduler whose setTimeout throws: the run and the host go on, the error is rethrown asynchronously, no poll runs', async () => {
    vi.useFakeTimers();
    const built = build({ setTimeoutThrows: true });

    built.play(0);
    await built.arrive();

    expect(built.preview.readClock()?.mode).toBe('audio');
    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
    expect(built.calls.stats).toBe(0);
    expect(() => vi.runAllTimers()).toThrow('no timers');
    await expect(built.preview.dispose()).resolves.toBeUndefined();
    expect(built.calls.hostClose).toBe(1);
  });

  it('keeps polling after a reportFeedIssues that throws, its error rethrown asynchronously', async () => {
    vi.useFakeTimers();
    const built = build({ reportFeedIssuesThrows: true });
    built.play(0);
    await built.arrive();
    const a = issueOf('a');
    const b = issueOf('b');

    lastHost(built).script = statsOf([a]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);
    lastHost(built).script = statsOf([a, b]);
    await built.elapse(PLAYBACK_FEED_POLL_MS);

    expect(built.feedReports).toEqual([[a], [b]]);
    expect(() => vi.runAllTimers()).toThrow('no feed');
  });

  it('replaces a host and closes at dispose although a reopen target remover throws', async () => {
    vi.useFakeTimers();
    const built = build({ removeTargetThrows: true });
    built.play(0);
    await built.arrive();

    await failLastHost(built);
    await built.arrive();

    expect(built.hosts[0]?.closed).toBe(true);
    expect(built.creations()).toBe(2);
    await expect(built.preview.dispose()).resolves.toBeUndefined();
    expect(built.hosts[1]?.closed).toBe(true);
    expect(built.calls.terminate).toBe(2);
    expect(built.calls.close).toBe(1);
    expect(() => vi.runAllTimers()).toThrow('no remover');
  });
});

// What an await's answer sends to the target is sent inside `work`, so the target can hold it until the answer's work is done.
function expectSentInsideWork(built: Built, before: number): void {
  const sent = built.notifiedDepths.slice(before);
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.every((depth) => depth === 1)).toBe(true);
}

describe('the audio preview: the notifications of an answered await are sent inside work (ER7)', () => {
  it("is so for a host's play() answering success", async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    const before = built.notifiedDepths.length;

    answer.resolve(OK);
    await flush();

    expect(built.preview.sound()).toEqual({ on: true, mode: 'audio' });
    expectSentInsideWork(built, before);
  });

  it("is so for a host's play() answering a failure the run follows on the system clock", async () => {
    const answer = deferred<MixPreviewResult<void>>();
    const built = build({ plays: [answer] });
    built.play(0);
    await built.arrive();
    const before = built.notifiedDepths.length;

    answer.resolve(failing('processor-failed'));
    await flush();

    expect(built.preview.readClock()?.mode).toBe('system');
    expectSentInsideWork(built, before);
  });

  it("is so for the retire after the last retry of a host's play()", async () => {
    const built = build({
      plays: Array.from({ length: PLAYBACK_MAX_PLAY_RETRIES + 1 }, () => failing('unsupported')),
    });
    built.play(0);
    const before = built.notifiedDepths.length;

    await built.arrive();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expect(built.target.starts).toHaveLength(2);
    expectSentInsideWork(built, before);
  });

  it("is so for a host's stats() answering a failure", async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    const before = built.notifiedDepths.length;

    await failLastHost(built);

    expect(built.preview.readClock()?.mode).toBe('system');
    expectSentInsideWork(built, before);
  });

  it('is so for a creation answering a host', async () => {
    const built = build();
    built.play(0);
    const before = built.notifiedDepths.length;

    await built.arrive();

    expect(built.preview.readClock()?.mode).toBe('audio');
    expectSentInsideWork(built, before);
  });

  it('is so for a creation refused', async () => {
    const built = build();
    built.play(0);
    const before = built.notifiedDepths.length;

    await built.refuseCreation('unsupported');

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expectSentInsideWork(built, before);
  });

  it('is so for a creation that throws', async () => {
    const built = build({ createHostRejects: true });
    built.play(0);
    const before = built.notifiedDepths.length;

    await flush();

    expect(built.preview.sound()).toEqual({ on: false, silence: 'unsupported' });
    expectSentInsideWork(built, before);
  });
});

describe('the audio preview: the order of a retire’s notifications (ER7, HR3)', () => {
  it('tells the silence before the run restarts on the system clock', async () => {
    const built = build();
    built.play(0);
    await built.arrive();
    for (let n = 1; n <= PLAYBACK_MAX_HOST_RECOVERIES; n += 1) await replaceLastHost(built);
    built.notifiedKinds.length = 0;

    await failLastHost(built);

    expect(built.preview.sound()).toEqual({ on: false, silence: 'host-failed' });
    expect(built.notifiedKinds).toEqual(['soundChanged', 'runStarted']);
  });
});
