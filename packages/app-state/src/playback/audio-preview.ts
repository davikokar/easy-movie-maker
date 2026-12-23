import {
  MIX_SAMPLE_RATE,
  createMixPreviewHost,
  createPreviewClock,
  mixFrameAt,
} from '@moviemaker/audio';
import type {
  MixFeedIssue,
  MixPreviewFailure,
  MixPreviewHost,
  MixPreviewStats,
  PreviewClock,
  PreviewClockReading,
  PreviewClockStats,
} from '@moviemaker/audio';
import type { EditPlan, Fingerprint, Micros } from '@moviemaker/core';

import type { Diagnostic } from '../store/state';

/** Attempts after the first when a host's `play()` answers `unsupported`. */
export const PLAYBACK_MAX_PLAY_RETRIES = 3;

/** New hosts per controller, after the first: for a failure or for `play()` after the retries. */
export const PLAYBACK_MAX_HOST_RECOVERIES = 3;

/** How often a host's `stats()` is read, in milliseconds. */
export const PLAYBACK_FEED_POLL_MS = 100;

/** The feeding worker the app starts: a module worker running `startMixFeeder`; `Worker` fits. */
export type PlaybackFeeder = Pick<
  Worker,
  'postMessage' | 'addEventListener' | 'removeEventListener' | 'terminate'
>;

/** The audio's factories; the preview calls them and owns what they answer. */
export interface PlaybackAudioPorts {
  /** `new AudioContext({ sampleRate: MIX_SAMPLE_RATE })`; called inside `play()`'s gesture. */
  createContext(): AudioContext;
  /** The app's bundled worklet module, which registers `defineMixProcessor` as `MIX_PROCESSOR_NAME`. */
  readonly workletUrl: string | URL;
  /** Called once per host the preview creates, recoveries included. */
  startFeeder(): PlaybackFeeder;
}

/** Why there is no sound; for logs and a developer's view, never UI text. */
export type PlaybackSilence =
  'no-audio-ports' | 'not-started' | 'wrong-sample-rate' | 'unsupported' | 'host-failed';

export type PlaybackSound =
  | { readonly on: true; readonly mode: 'audio' }
  | { readonly on: false; readonly silence: PlaybackSilence };

/** What the controller answers to the audio's events; each is called synchronously. */
export interface AudioPreviewTarget {
  /** A run waits for the host being created: where it starts now, or undefined when none waits any more. */
  waitingRunStart(): Micros | undefined;
  /** A run began, or restarted at `from`, on `clock`: the render path restarts on it. */
  runStarted(clock: PreviewClock, from: Micros): void;
  /** `sound()` changed. */
  soundChanged(): void;
}

export interface AudioPreviewOptions {
  /** Absent: no sound ever; every run is on the system clock. */
  readonly audio: PlaybackAudioPorts | undefined;
  /** Milliseconds in `performance.now()`'s origin, the clock's. */
  readonly now: () => number;
  /** The session's feed path: the host is a reopen target while it lives; answers the removal. */
  readonly addReopenTarget: (target: { reopen(fingerprint: Fingerprint): void }) => () => void;
  /** The session's feed path: each issue a host's `stats()` carries, once. */
  readonly reportFeedIssues: (issues: readonly MixFeedIssue[]) => void;
  /** The scheduler's, for the feed poll and nothing else. */
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
  readonly reportDiagnostic: (diagnostic: Diagnostic) => void;
  readonly target: AudioPreviewTarget;
  /** Runs what follows an await (a host's creation, `play()`, or `stats()`), so the target's notifications wait for its end; absent: it runs at once. */
  readonly work?: <T>(action: () => T) => T;
}

/** Test hooks of `createAudioPreview`; the controller passes its own through. */
export interface AudioPreviewInternals {
  readonly createMixPreviewHost?: typeof createMixPreviewHost;
  readonly createPreviewClock?: typeof createPreviewClock;
}

export interface AudioPreview {
  /** In `play()`'s gesture, before any await: makes the context the first time, resumes it if suspended, and lifts the silence `play()`'s retries left. */
  gesture(): void;
  /** Records the plan last sent; a host gets it now and when it is made. */
  setPlan(plan: EditPlan): void;
  /** No document: forgets the plan. */
  clearPlan(): void;
  /** Starts a run at `from`, or restarts the one under way (the host seeked, never played twice). With no host yet, makes it first and starts the run once it exists, if the target still wants one. */
  startRun(from: Micros): void;
  /** Pauses the host and stops the clock together; answers the time, or undefined without a run. */
  stopRun(): Micros | undefined;
  /** The current run's clock read now; undefined without a run. */
  readClock(): PreviewClockReading | undefined;
  /** The statistics of the clock last chosen; null before one. */
  clockStats(): PreviewClockStats | null;
  sound(): PlaybackSound;
  /** Stops a run, closes the host, terminates the feeder, closes the context; idempotent. */
  dispose(): Promise<void>;
}

// A rejection of the context's `resume` or `close` is ignored (the host's `play` answers for it).
async function settled(action: () => unknown): Promise<void> {
  try {
    await action();
  } catch {
    // Ignored.
  }
}

function errorText(error: unknown): string {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

// A port's throw must not stop the preview's own work; it is raised on the next task, as the store does.
function rethrowLater(error: unknown): void {
  setTimeout(() => {
    throw error;
  }, 0);
}

function guard(action: () => void): void {
  try {
    action();
  } catch (error) {
    rethrowLater(error);
  }
}

export function createAudioPreview(
  options: AudioPreviewOptions,
  internals: AudioPreviewInternals = {},
): AudioPreview {
  const { audio, now, target } = options;
  const work: <T>(action: () => T) => T = options.work ?? ((action) => action());
  const makeHost = internals.createMixPreviewHost ?? createMixPreviewHost;
  const makeClock = internals.createPreviewClock ?? createPreviewClock;

  let context: AudioContext | undefined;
  // A silence that lasts (wrong sample rate, a refused or failed host, play's retries spent).
  let lasting: PlaybackSilence | undefined;
  // `lasting` is the one `play()`'s retries left, which the next play() lifts.
  let retriable = false;
  let host: MixPreviewHost | undefined;
  let feeder: PlaybackFeeder | undefined;
  let removeTarget: (() => void) | undefined;
  let hostClock: PreviewClock | undefined;
  let systemClock: PreviewClock | undefined;
  // The clock of the mode last chosen, and the clock of the run under way.
  let chosen: PreviewClock | undefined;
  let active: PreviewClock | undefined;
  let hostPlaying = false;
  // Counts the `playHost` calls, so an answer knows whether a later one has taken its place.
  let playCalls = 0;
  // The host's `play()` has answered ok: the sound is on.
  let played = false;
  let creating = false;
  // Hosts creation was begun for; the first is free, each later one is a recovery.
  let hostsMade = 0;
  // Changes at each start and stop of a run, so an answer to an earlier run's `play()` stops retrying.
  let runToken = 0;
  let plan: EditPlan | undefined;
  let disposed = false;
  let disposal: Promise<void> | undefined;
  // The poll's pending timeout, and what the live host's feed has already reported.
  let pollTimer: { handle: unknown } | undefined;
  let reported = new Set<string>();
  let reopens = 0;
  let current: PlaybackSound = soundNow();

  function soundNow(): PlaybackSound {
    if (host !== undefined && played) return { on: true, mode: 'audio' };
    return {
      on: false,
      silence: lasting ?? (audio === undefined ? 'no-audio-ports' : 'not-started'),
    };
  }

  function refreshSound(): void {
    const next = soundNow();
    const same =
      next.on === current.on && (next.on || (!current.on && next.silence === current.silence));
    if (same) return;
    current = next;
    target.soundChanged();
  }

  function report(key: string, code: string, message: string): void {
    options.reportDiagnostic({ key, kind: 'playback', code, message });
  }

  function canMakeHost(): boolean {
    return hostsMade <= PLAYBACK_MAX_HOST_RECOVERIES;
  }

  function beginSystem(from: Micros): void {
    systemClock ??= makeClock({ now });
    chosen = systemClock;
    active = systemClock;
    systemClock.start(from, Number.MAX_SAFE_INTEGER);
    target.runStarted(systemClock, from);
  }

  function beginHost(openHost: MixPreviewHost, clock: PreviewClock, from: Micros): void {
    openHost.seek(mixFrameAt(from));
    if (!hostPlaying) {
      hostPlaying = true;
      void playHost(openHost, runToken);
    }
    chosen = clock;
    active = clock;
    clock.start(from, Number.MAX_SAFE_INTEGER);
    target.runStarted(clock, from);
  }

  function beginRun(from: Micros): void {
    if (host !== undefined && hostClock !== undefined) beginHost(host, hostClock, from);
    else beginSystem(from);
  }

  // The run that waits for the host, if there is one; a run that went on on the system clock while a replacement was made restarts on it at the time read.
  function resumeWaiting(): void {
    if (disposed) return;
    if (active !== undefined) {
      if (host !== undefined && hostClock !== undefined) beginHost(host, hostClock, active.stop());
      return;
    }
    const from = target.waitingRunStart();
    if (from !== undefined) beginRun(from);
  }

  function stopPolling(): void {
    const timer = pollTimer;
    pollTimer = undefined;
    if (timer !== undefined) guard(() => options.clearTimeout(timer.handle));
  }

  // The next read is set after the previous answers, so a held `stats()` leaves no timeout pending.
  function schedulePoll(openHost: MixPreviewHost): void {
    const timer: { handle: unknown } = { handle: undefined };
    try {
      timer.handle = options.setTimeout(() => {
        if (pollTimer !== timer) return;
        pollTimer = undefined;
        if (disposed || host !== openHost) return;
        poll(openHost).catch(rethrowLater);
      }, PLAYBACK_FEED_POLL_MS);
    } catch (error) {
      rethrowLater(error);
      return;
    }
    pollTimer = timer;
  }

  function reportFresh(issues: readonly MixFeedIssue[]): void {
    const fresh = issues.filter((issue) => !reported.has(`${issue.code}:${issue.fingerprint}`));
    for (const issue of fresh) reported.add(`${issue.code}:${issue.fingerprint}`);
    if (fresh.length > 0) guard(() => options.reportFeedIssues(fresh));
  }

  async function poll(openHost: MixPreviewHost): Promise<void> {
    const reopensBefore = reopens;
    let stats: MixPreviewStats | undefined;
    try {
      stats = await openHost.stats();
    } catch {
      // The next poll asks again.
    }
    work(() => polled(openHost, stats, reopensBefore));
  }

  function polled(
    openHost: MixPreviewHost,
    stats: MixPreviewStats | undefined,
    reopensBefore: number,
  ): void {
    if (disposed || host !== openHost) return;
    if (stats !== undefined) {
      // A reply asked for before a `reopen` may still carry the issue it cleared.
      if (reopens === reopensBefore) reportFresh(stats.issues);
      if (stats.failure !== null) {
        hostFailed(openHost, stats.failure);
        return;
      }
    }
    schedulePoll(openHost);
  }

  function registerTarget(created: MixPreviewHost): (() => void) | undefined {
    try {
      return options.addReopenTarget({
        reopen: (fingerprint) => {
          reopens += 1;
          for (const key of reported) if (key.endsWith(`:${fingerprint}`)) reported.delete(key);
          created.reopen(fingerprint);
        },
      });
    } catch (error) {
      rethrowLater(error);
      return undefined;
    }
  }

  // The host leaves: no poll, no reopen target, closed, its feeder ended; the context stays.
  function discardHost(): void {
    stopPolling();
    const remove = removeTarget;
    if (remove !== undefined) guard(remove);
    host?.close();
    feeder?.terminate();
    host = undefined;
    feeder = undefined;
    removeTarget = undefined;
    hostClock = undefined;
    hostPlaying = false;
    played = false;
  }

  // The host is gone for good and the run, if one is live, goes on on the system clock.
  function retire(silence: PlaybackSilence, key: string, code: string, message: string): void {
    const from = active?.stop();
    active = undefined;
    discardHost();
    lasting = silence;
    retriable = silence === 'unsupported';
    report(key, code, message);
    refreshSound();
    if (from !== undefined) beginSystem(from);
  }

  // A `failure` read in the host's stats or answered by its `play()` or its creation.
  function hostFailed(failedHost: MixPreviewHost, failure: MixPreviewFailure): void {
    if (disposed || host !== failedHost) return;
    const ports = audio;
    const open = context;
    if (!canMakeHost() || ports === undefined || open === undefined) {
      retire('host-failed', 'playback:host-failed', failure.code, failure.message);
      return;
    }
    // The run goes on on the system clock while the replacement is made.
    const from = active?.stop();
    active = undefined;
    discardHost();
    report('playback:host-failed', failure.code, failure.message);
    refreshSound();
    if (from !== undefined) beginSystem(from);
    beginCreation(ports, open);
  }

  function lateRestart(openHost: MixPreviewHost, clock: PreviewClock): void {
    const reading = clock.read();
    if (reading.mode !== 'system') return;
    openHost.seek(mixFrameAt(reading.t));
    clock.start(reading.t, Number.MAX_SAFE_INTEGER);
    target.runStarted(clock, reading.t);
  }

  async function playHost(openHost: MixPreviewHost, token: number): Promise<void> {
    const call = (playCalls += 1);
    for (let attempt = 0; ; attempt += 1) {
      const result = await openHost.play();
      if (!work(() => playAnswered(openHost, token, call, attempt, result))) return;
    }
  }

  // True when the host's `play()` is to be asked again.
  function playAnswered(
    openHost: MixPreviewHost,
    token: number,
    call: number,
    attempt: number,
    result: Awaited<ReturnType<MixPreviewHost['play']>>,
  ): boolean {
    if (disposed || host !== openHost) return false;
    if (result.ok) {
      played = true;
      refreshSound();
      if (token === runToken && hostClock !== undefined) lateRestart(openHost, hostClock);
      return false;
    }
    // A host that failed is replaced whether or not its run was stopped meanwhile.
    if (result.failure.code !== 'unsupported') {
      hostFailed(openHost, result.failure);
      return false;
    }
    // A pause, a seek, or the end stopped the run: no more attempts, and the next run plays the host again.
    if (token !== runToken) {
      if (call === playCalls) hostPlaying = false;
      return false;
    }
    if (attempt === PLAYBACK_MAX_PLAY_RETRIES) {
      retire(
        'unsupported',
        'playback:play-failed',
        'unsupported',
        `the host's play() answered unsupported ${attempt + 1} times: ${result.failure.message}`,
      );
      return false;
    }
    return true;
  }

  // The context is refused, or no host can run: silent from now on.
  function refuse(code: 'unsupported' | 'wrong-sample-rate', message: string): void {
    lasting = code;
    retriable = false;
    report('playback:host-unavailable', code, message);
    refreshSound();
  }

  // A creation is begun, the first or a recovery; the run waits for it.
  function beginCreation(ports: PlaybackAudioPorts, openContext: AudioContext): void {
    hostsMade += 1;
    creating = true;
    void createHost(ports, openContext);
  }

  async function createHost(ports: PlaybackAudioPorts, openContext: AudioContext): Promise<void> {
    let made: PlaybackFeeder;
    try {
      made = ports.startFeeder();
    } catch (error) {
      creating = false;
      refuse('unsupported', `startFeeder threw: ${errorText(error)}`);
      resumeWaiting();
      return;
    }

    let result: Awaited<ReturnType<typeof createMixPreviewHost>>;
    try {
      result = await makeHost({ context: openContext, workletUrl: ports.workletUrl, feeder: made });
    } catch (error) {
      work(() => creationThrew(made, error));
      return;
    }
    work(() => creationAnswered(ports, openContext, made, result));
  }

  function creationThrew(made: PlaybackFeeder, error: unknown): void {
    creating = false;
    made.terminate();
    if (disposed) return;
    refuse('unsupported', `createMixPreviewHost threw: ${errorText(error)}`);
    resumeWaiting();
  }

  function creationAnswered(
    ports: PlaybackAudioPorts,
    openContext: AudioContext,
    made: PlaybackFeeder,
    result: Awaited<ReturnType<typeof createMixPreviewHost>>,
  ): void {
    if (disposed) {
      creating = false;
      if (result.ok) result.value.close();
      made.terminate();
      return;
    }
    if (!result.ok) {
      made.terminate();
      const { failure } = result;
      if (failure.code === 'unsupported') {
        creating = false;
        refuse('unsupported', failure.message);
        resumeWaiting();
        return;
      }
      // A creation that failed is a failure of a host that never was: the next one, while the limit allows.
      report('playback:host-failed', failure.code, failure.message);
      if (canMakeHost()) {
        beginCreation(ports, openContext);
        return;
      }
      creating = false;
      lasting = 'host-failed';
      retriable = false;
      refreshSound();
      resumeWaiting();
      return;
    }

    creating = false;
    const created = result.value;
    host = created;
    feeder = made;
    reported = new Set();
    removeTarget = registerTarget(created);
    if (plan !== undefined) created.setPlan(plan);
    hostClock = makeClock({ audio: { context: openContext, host: created }, now });
    chosen = hostClock;
    hostPlaying = false;
    played = false;
    schedulePoll(created);
    resumeWaiting();
  }

  // The silence `play()`'s retries left ends at the next `play()`, if the limit allows another host.
  function liftRetrySilence(): void {
    retriable = false;
    lasting = canMakeHost() ? undefined : 'host-failed';
    refreshSound();
  }

  return {
    gesture() {
      if (disposed || audio === undefined) return;
      if (context !== undefined) {
        const open = context;
        if (open.state === 'suspended') void settled(() => open.resume());
        if (retriable) liftRetrySilence();
        return;
      }
      if (lasting !== undefined) return;
      let made: AudioContext;
      try {
        made = audio.createContext();
      } catch (error) {
        refuse('unsupported', `createContext threw: ${errorText(error)}`);
        return;
      }
      if (made.sampleRate !== MIX_SAMPLE_RATE) {
        refuse(
          'wrong-sample-rate',
          `the context runs at ${made.sampleRate} Hz, not ${MIX_SAMPLE_RATE}`,
        );
        void settled(() => made.close());
        return;
      }
      context = made;
      void settled(() => made.resume());
    },

    setPlan(next) {
      plan = next;
      host?.setPlan(next);
    },

    clearPlan() {
      plan = undefined;
    },

    startRun(from) {
      if (disposed) return;
      runToken += 1;
      if (host !== undefined) {
        beginRun(from);
        return;
      }
      // A run on the system clock (while a replacement is made, or after play()'s retries) follows the new start; any other run waits for the host (resumeWaiting).
      if (active !== undefined) beginSystem(from);
      if (creating) return;
      if (audio !== undefined && context !== undefined && lasting === undefined) {
        beginCreation(audio, context);
      } else if (active === undefined) {
        beginSystem(from);
      }
    },

    stopRun() {
      if (active === undefined) return undefined;
      runToken += 1;
      host?.pause();
      hostPlaying = false;
      const stoppedAt = active.stop();
      active = undefined;
      return stoppedAt;
    },

    readClock: () => active?.read(),
    clockStats: () => chosen?.stats() ?? null,
    sound: () => current,

    dispose() {
      disposal ??= (async () => {
        disposed = true;
        runToken += 1;
        if (active !== undefined) {
          host?.pause();
          active.stop();
          active = undefined;
        }
        stopPolling();
        const remove = removeTarget;
        if (remove !== undefined) guard(remove);
        host?.close();
        feeder?.terminate();
        host = undefined;
        feeder = undefined;
        removeTarget = undefined;
        hostClock = undefined;
        const closing = context;
        context = undefined;
        if (closing !== undefined) await settled(() => closing.close());
      })();
      return disposal;
    },
  };
}
