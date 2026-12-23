import { createMixPreviewHost } from '@moviemaker/audio';
import type {
  MixPreviewHost,
  MixPreviewHostOptions,
  MixPreviewStats,
  PreviewClock,
  PreviewClockReading,
  PreviewClockStats,
} from '@moviemaker/audio';
import type { Asset, CompileMode, EditPlan, Micros, ResolvedMedia } from '@moviemaker/core';
import type { EngineDiagnostic, HostMessage, WorkerMessage } from '@moviemaker/engine';

import type { AppSession } from '../session/session';
import { createAudioPreview } from './audio-preview';
import type { AudioPreviewInternals, PlaybackAudioPorts, PlaybackSound } from './audio-preview';
import { createPlanFeed } from './plan-feed';
import { createRenderDriver, createRenderSender, playbackStartTime } from './render-driver';
import type { PlaybackCounters, RenderAnswer, RenderClock, RenderSink } from './render-driver';

/** 'playing' is the clock running, never `play()`'s resolution. */
export type PlaybackStatus = 'paused' | 'starting' | 'playing' | 'ended';

export interface PlaybackState {
  readonly status: PlaybackStatus;
  /** A scrub is in progress; `status` is 'paused' during it. */
  readonly scrubbing: boolean;
  /** The time last posted for drawing while playing, else the time set by a seek, a scrub, a pause, or the end; in [0, duration]. */
  readonly t: Micros;
  /** The current plan's `duration`; 0 without a document. */
  readonly duration: Micros;
  /** The plan last sent to the engine and the host, as the compiler returned it; undefined without a document. */
  readonly plan: EditPlan | undefined;
  readonly sound: PlaybackSound;
  /** The clock reading the controller used for its latest change of `status`, `scrubbing`, or `duration`, as it read it and never read again; null when that change used none. */
  readonly lastReading: PreviewClockReading | null;
}

export type PlaybackRefusal = 'no-document' | 'scrubbing' | 'no-scrub' | 'empty' | 'disposed';

export type PlaybackAnswer =
  { readonly ok: true } | { readonly ok: false; readonly refused: PlaybackRefusal };

/** What `play()` resolves with, once the run's clock reads 'running' or the run stopped first. */
export type PlaybackStart =
  | { readonly ok: true; readonly from: Micros; readonly sound: PlaybackSound }
  /** 'stopped': a pause, a seek, a scrub, a document change, or `dispose` came first. */
  | { readonly ok: false; readonly refused: PlaybackRefusal | 'stopped' };

/** The part of the session the controller uses: the store, and the feed path. */
export type PlaybackSession<P> = Pick<
  AppSession<P>,
  'store' | 'reportFeedIssues' | 'addReopenTarget'
>;

/** Time and frames, required from the app so the controller reads no DOM global. */
export interface PlaybackScheduler {
  /** Milliseconds in `performance.now()`'s origin, the clock's and the frame callback's. */
  now(): number;
  /** One callback at the next animation frame, given its timestamp; answers the handle. */
  requestFrame(callback: (frameTime: number) => void): unknown;
  cancelFrame(handle: unknown): void;
  /** For the feed poll and a paused retry, and nothing else. */
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

/** The engine worker's page side, as the app's view holds it. */
export interface PlaybackEnginePort {
  /** The controller posts only `plan` and `render`. */
  postMessage(message: Extract<HostMessage, { type: 'plan' | 'render' }>): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  removeEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  /** The app's one counter of request IDs, shared with its own captures. */
  nextRequestId(): number;
}

export interface PlaybackOptions<P> {
  readonly session: PlaybackSession<P>;
  /** The compiler's resolver; `isKnownPreset` is the engine catalog's, wired by the controller. */
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  /** Absent: no sound ever; the clock runs in 'system' mode. */
  readonly audio?: PlaybackAudioPorts;
  readonly scheduler: PlaybackScheduler;
}

export interface PlaybackStats {
  readonly state: PlaybackState;
  readonly counters: PlaybackCounters;
  /** Null before a clock exists. */
  readonly clock: PreviewClockStats | null;
  /** Null without a host; the host's `stats()` as it answered. */
  readonly host: MixPreviewStats | null;
}

export interface PlaybackController {
  getState(): PlaybackState;
  /** Called once per change, after it; answers the unsubscribe. */
  subscribe(listener: (state: PlaybackState, previous: PlaybackState) => void): () => void;

  /** Starts a run at `t`, or at 0 from 'ended'. Synchronously, before any await, it creates the context the first time and calls `resume()` in the caller's gesture; call it from the click. While already starting or playing it answers the run under way. */
  play(): Promise<PlaybackStart>;
  /** Stops the clock and pauses the host together; answers the time it stopped at. */
  pause(): Micros;
  /** Moves the playhead to `t`, clamped to [0, duration]; while playing, restarts the run there. Throws `RangeError` for a `t` that is not a safe integer ≥ 0. */
  seek(t: Micros): PlaybackAnswer;

  /** Pauses a run for the scrub's length; the audio is silent. */
  beginScrub(): PlaybackAnswer;
  /** The picture at `t`, clamped; latest request wins. Ignored outside a scrub. Throws `RangeError` for a `t` that is not a safe integer ≥ 0, even outside a scrub. */
  scrubTo(t: Micros): void;
  /** Ends the scrub at its last time; restarts the run there if one was paused by it, with one `host.seek`. */
  endScrub(): PlaybackAnswer;

  /** The app's page or window was hidden (true) or shown; hidden pauses, shown does nothing. */
  setHidden(hidden: boolean): void;

  /** Attaches the view's engine worker: posts the current plan, then a render at `t`; answers the detach. A second attach detaches the first. */
  attachEngine(port: PlaybackEnginePort): () => void;

  /** The current run's clock read now, without awaiting; `{ t: state.t, state: 'paused', mode: 'system' }` when no run has a clock. */
  readClock(): PreviewClockReading;

  /** The render path's counters since the controller was made. */
  counters(): PlaybackCounters;
  /** The counters, the clock's stats, and the host's, for the specs and a developer's view. */
  stats(): Promise<PlaybackStats>;

  /** Stops, unsubscribes from the store, detaches the engine, removes its reopen targets, closes the host, terminates the feeding worker, and closes the context; idempotent. */
  dispose(): Promise<void>;
}

/** Test hooks of `createPlaybackControllerWith`; `createPlaybackController` uses the defaults. */
export type PlaybackInternals = AudioPreviewInternals;

interface RunAnswer {
  readonly promise: Promise<PlaybackStart>;
  readonly resolve: (value: PlaybackStart) => void;
  readonly from: Micros;
  settled: boolean;
}

function newAnswer(from: Micros): RunAnswer {
  let resolve: (value: PlaybackStart) => void = () => undefined;
  const promise = new Promise<PlaybackStart>((done) => {
    resolve = done;
  });
  return { promise, resolve, from, settled: false };
}

function assertMicros(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer, got ${value}`);
  }
}

// A listener's throw must not stop the other listeners; it is raised on the next task, as the store does.
function rethrowLater(error: unknown): void {
  setTimeout(() => {
    throw error;
  }, 0);
}

const isRunning = (status: PlaybackStatus): boolean =>
  status === 'starting' || status === 'playing';

// A paused picture lost with the engine's context is asked for again after this long.
const CONTEXT_LOST_RETRY_MS = 100;

// The key reads `engine:<code>[:<assetId or presetId>]`.
function engineDiagnosticKey(diagnostic: EngineDiagnostic): string {
  const subject =
    'assetId' in diagnostic
      ? diagnostic.assetId
      : 'presetId' in diagnostic
        ? diagnostic.presetId
        : undefined;
  return subject === undefined
    ? `engine:${diagnostic.code}`
    : `engine:${diagnostic.code}:${subject}`;
}

export function createPlaybackController<P>(options: PlaybackOptions<P>): PlaybackController {
  return createPlaybackControllerWith(options, {});
}

export function createPlaybackControllerWith<P>(
  options: PlaybackOptions<P>,
  internals: PlaybackInternals = {},
): PlaybackController {
  const { session, scheduler } = options;
  const now = (): number => scheduler.now();
  const makeHost = internals.createMixPreviewHost ?? createMixPreviewHost;

  // The preview owns the context and the host and shows neither; the controller keeps what its suspended-context check and `stats()` read of them.
  let lastContext: AudioContext | undefined;
  let liveHost: MixPreviewHost | undefined;
  const given = options.audio;
  const audio: PlaybackAudioPorts | undefined =
    given === undefined
      ? undefined
      : {
          createContext: () => {
            const made = given.createContext();
            lastContext = made;
            return made;
          },
          workletUrl: given.workletUrl,
          startFeeder: () => given.startFeeder(),
        };
  const trackHost = async (hostOptions: MixPreviewHostOptions) => {
    const result = await makeHost(hostOptions);
    if (!result.ok) return result;
    const created = result.value;
    const tracked: MixPreviewHost = {
      ...created,
      close() {
        if (liveHost === tracked) liveHost = undefined;
        created.close();
      },
    };
    liveHost = tracked;
    return { ok: true as const, value: tracked };
  };

  let state: PlaybackState = {
    status: 'paused',
    scrubbing: false,
    t: 0,
    duration: 0,
    plan: undefined,
    sound: { on: false, silence: audio === undefined ? 'no-audio-ports' : 'not-started' },
    lastReading: null,
  };
  const listeners = new Set<(state: PlaybackState, previous: PlaybackState) => void>();
  // A listener may call any command: a command's changes are notified once it has finished, so it never goes on against a state a listener changed.
  const notifications: Array<{ next: PlaybackState; previous: PlaybackState }> = [];
  let commandDepth = 0;
  let notifying = false;
  let disposed = false;
  let disposal: Promise<void> | undefined;

  // Counts the stops and starts of a run, so a frame knows a listener changed the run under it.
  let runEpoch = 0;

  // The run under way: its clock, its frame, the answer `play()` gave, and whether the audio clock has run.
  let runClock: PreviewClock | undefined;
  let runFrom: Micros = 0;
  let reachedAudio = false;
  let runFrame: { handle: unknown } | undefined;
  let answer: RunAnswer | undefined;
  // A scrub stopped a run, which its end restarts.
  let scrubResume = false;

  let port: PlaybackEnginePort | undefined;
  let detachPort: (() => void) | undefined;

  // `reading` is the clock reading the change was decided on, if one was read for it.
  function setState(
    patch: Partial<Omit<PlaybackState, 'lastReading'>>,
    reading: PreviewClockReading | null = null,
  ): void {
    const previous = state;
    const merged = { ...previous, ...patch };
    const changed = (Object.keys(patch) as Array<keyof typeof patch>).some(
      (key) => merged[key] !== previous[key],
    );
    if (!changed) return;
    const marked =
      merged.status !== previous.status ||
      merged.scrubbing !== previous.scrubbing ||
      merged.duration !== previous.duration;
    const next = marked ? { ...merged, lastReading: reading } : merged;
    state = next;
    notifications.push({ next, previous });
    if (commandDepth === 0) notify();
  }

  function notify(): void {
    if (notifying) return;
    notifying = true;
    try {
      for (let item = notifications.shift(); item !== undefined; item = notifications.shift()) {
        for (const listener of [...listeners]) {
          try {
            listener(item.next, item.previous);
          } catch (error) {
            rethrowLater(error);
          }
        }
      }
    } finally {
      notifying = false;
    }
  }

  // The entry of a command: its changes are notified when it ends.
  function withinCommand<T>(action: () => T): T {
    commandDepth += 1;
    try {
      return action();
    } finally {
      commandDepth -= 1;
      if (commandDepth === 0) notify();
    }
  }

  function settleAnswer(value: PlaybackStart): void {
    if (answer === undefined || answer.settled) return;
    answer.settled = true;
    answer.resolve(value);
  }

  // The answer for the run under way; a run restarted by a seek has none until `play()` asks.
  function runAnswer(): Promise<PlaybackStart> {
    // Before the host's run starts there is no `runFrom` yet: the playhead is where it will.
    answer ??= newAnswer(runClock === undefined ? state.t : runFrom);
    if (state.status === 'playing') {
      settleAnswer({ ok: true, from: answer.from, sound: preview.sound() });
    }
    return answer.promise;
  }

  function refused(refusal: PlaybackRefusal): PlaybackAnswer {
    return { ok: false, refused: refusal };
  }

  function refusedStart(refusal: PlaybackRefusal): Promise<PlaybackStart> {
    return Promise.resolve({ ok: false, refused: refusal });
  }

  // The picture at the end is the movie's last frame, not the background.
  const drawTime = (t: Micros): Micros =>
    state.duration > 0 && t === state.duration ? state.duration - 1 : t;

  const sink: RenderSink = {
    postMessage(message) {
      port?.postMessage(message);
    },
    nextRequestId() {
      if (port === undefined) throw new Error('no engine is attached');
      return port.nextRequestId();
    },
  };
  const driver = createRenderDriver({ now });
  const sender = createRenderSender(driver, sink);

  // An engine port that throws has its error raised on the next task and the render slot freed.
  function guardEngine<T>(action: () => T): T | undefined {
    try {
      return action();
    } catch (error) {
      sender.abandon();
      rethrowLater(error);
      return undefined;
    }
  }

  // The pending retry of a picture the engine lost with its context; at most one.
  let retryTimer: { handle: unknown } | undefined;

  function clearRetry(): void {
    const timer = retryTimer;
    retryTimer = undefined;
    if (timer === undefined) return;
    try {
      scheduler.clearTimeout(timer.handle);
    } catch (error) {
      rethrowLater(error);
    }
  }

  function scheduleRetry(): void {
    if (retryTimer !== undefined) return;
    const timer: { handle: unknown } = { handle: undefined };
    try {
      timer.handle = scheduler.setTimeout(() => {
        if (retryTimer !== timer) return;
        retryTimer = undefined;
        // A run asks at its next frame.
        if (disposed || port === undefined || isRunning(state.status)) return;
        requestPicture(state.t);
      }, CONTEXT_LOST_RETRY_MS);
    } catch (error) {
      rethrowLater(error);
      return;
    }
    retryTimer = timer;
  }

  // One picture at `t` while stopped or scrubbing; nothing with no engine attached.
  function requestPicture(t: Micros): void {
    if (port !== undefined) guardEngine(() => sender.request(drawTime(t)));
  }

  // The clock the driver reads ends at the current plan's `duration`: the run's own duration is the largest safe time.
  function endingClock(clock: PreviewClock): RenderClock {
    return {
      read(at) {
        const reading = clock.read(at);
        return reading.t >= state.duration ? { ...reading, state: 'ended' } : reading;
      },
    };
  }

  function scheduleFrame(): void {
    if (runFrame !== undefined || disposed || !isRunning(state.status)) return;
    const requested: { handle: unknown } = { handle: undefined };
    runFrame = requested;
    requested.handle = scheduler.requestFrame((frameTime) => {
      if (runFrame === requested) runFrame = undefined;
      onFrame(frameTime);
    });
  }

  function cancelRunFrame(): void {
    const requested = runFrame;
    runFrame = undefined;
    if (requested !== undefined) scheduler.cancelFrame(requested.handle);
  }

  // Stops the clock and the host together, the frame, and the pending `play()`: answers the time the clock stopped at, if a run had one.
  function stopRunning(): Micros | undefined {
    runEpoch += 1;
    const stoppedAt = preview.stopRun();
    cancelRunFrame();
    runClock = undefined;
    reachedAudio = false;
    settleAnswer({ ok: false, refused: 'stopped' });
    answer = undefined;
    return stoppedAt;
  }

  function pauseRun(reading: PreviewClockReading | null = null): Micros {
    const stoppedAt = stopRunning();
    const t = stoppedAt === undefined ? state.t : Math.min(stoppedAt, state.duration);
    setState({ status: 'paused', t }, reading);
    return t;
  }

  function endRun(reading: PreviewClockReading): void {
    stopRunning();
    setState({ status: 'ended', t: state.duration }, reading);
  }

  const contextSuspended = (): boolean =>
    lastContext !== undefined && lastContext.state !== 'running' && lastContext.state !== 'closed';

  function onFrame(frameTime: number): void {
    if (disposed) return;
    feed.flush();
    if (!isRunning(state.status)) return;
    const clock = runClock;
    if (clock === undefined) {
      // The host is being made.
      scheduleFrame();
      return;
    }
    const epoch = runEpoch;

    const reading = clock.read(now());
    // A context the system suspended ends a run that had played on the audio clock.
    if (reachedAudio && reading.mode === 'audio' && contextSuspended()) {
      pauseRun(reading);
      return;
    }
    // The end is the clock's time at now reaching the current plan's duration.
    if (reading.t >= state.duration) {
      endRun(reading);
      return;
    }
    if (reading.state === 'running' && state.status === 'starting') {
      reachedAudio = reading.mode === 'audio';
      setState({ status: 'playing' }, reading);
      if (runEpoch !== epoch) return;
      if (answer !== undefined)
        settleAnswer({ ok: true, from: answer.from, sound: preview.sound() });
    } else if (reading.state === 'holding' && state.status === 'playing') {
      setState({ status: 'starting' }, reading);
      if (runEpoch !== epoch) return;
    }

    if (port === undefined) {
      // Nothing is drawn; the playhead follows the clock.
      if (reading.t > state.t) setState({ t: reading.t });
    } else {
      const tick = guardEngine(() => sender.frame(frameTime));
      if (tick?.action === 'render') setState({ t: tick.t });
    }
    scheduleFrame();
  }

  const preview = createAudioPreview(
    {
      audio,
      now,
      addReopenTarget: (target) => session.addReopenTarget(target),
      reportFeedIssues: (issues) => session.reportFeedIssues(issues),
      setTimeout: (callback, ms) => scheduler.setTimeout(callback, ms),
      clearTimeout: (handle) => scheduler.clearTimeout(handle),
      reportDiagnostic: (diagnostic) => session.store.reportDiagnostic(diagnostic),
      work: withinCommand,
      target: {
        // A run waits for the host while the playhead is `starting`; it starts where the playhead is then.
        waitingRunStart: () => (state.status === 'starting' ? state.t : undefined),
        runStarted(clock, from) {
          runEpoch += 1;
          runClock = clock;
          runFrom = from;
          reachedAudio = false;
          driver.restart(endingClock(clock));
          setState({ status: 'starting' });
          scheduleFrame();
        },
        soundChanged: () => setState({ sound: preview.sound() }),
      },
    },
    { createMixPreviewHost: trackHost, createPreviewClock: internals.createPreviewClock },
  );
  setState({ sound: preview.sound() });

  const feed = createPlanFeed({
    store: session.store,
    scheduler,
    resolveAsset: options.resolveAsset,
    work: withinCommand,
    target: {
      playhead: () => ({ status: state.status, t: state.t }),
      // A new document stops the run and the scrub, and starts at 0.
      documentChanged() {
        stopRunning();
        clearRetry();
        scrubResume = false;
        setState({ status: 'paused', scrubbing: false, t: 0 });
      },
      // The engine's plan, then the driver's mark, then the host's.
      sendPlan(plan) {
        clearRetry();
        postPlan(plan);
        driver.planPosted();
        preview.setPlan(plan);
        setState({
          plan,
          duration: plan.duration,
          t: isRunning(state.status) ? Math.min(state.t, plan.duration) : state.t,
        });
      },
      // The engine has no message to clear its plan, so nothing is posted.
      clearPlan() {
        clearRetry();
        preview.clearPlan();
        setState({ plan: undefined, duration: 0 });
      },
      settle: (t, status) => setState({ t, status }),
      draw: requestPicture,
    },
  });

  function detach(): void {
    const remove = detachPort;
    detachPort = undefined;
    remove?.();
  }

  // A plan the engine port refuses is not retried: the next revision sends again.
  function postPlan(plan: EditPlan): void {
    try {
      port?.postMessage({ type: 'plan', plan });
    } catch (error) {
      rethrowLater(error);
    }
  }

  // A skip for the lost context asks again while stopped; a drawn picture ends the retries.
  function answerRender(message: RenderAnswer): void {
    const taken = guardEngine(() => sender.answer(message));
    if (taken !== true) return;
    if (message.type === 'frame-ready') clearRetry();
    else if (message.reason === 'context-lost' && !isRunning(state.status)) scheduleRetry();
  }

  // The engine's own report, through the store.
  function reportEngine(diagnostic: EngineDiagnostic): void {
    session.store.reportDiagnostic({
      key: engineDiagnosticKey(diagnostic),
      kind: 'engine',
      code: diagnostic.code,
      message: JSON.stringify(diagnostic),
    });
  }

  function counters(): PlaybackCounters {
    const all = driver.counters();
    return {
      posted: all.posted,
      answered: all.answered,
      skipped: all.skipped,
      late: all.late,
      maxLatenessUs: all.maxLatenessUs,
      lastLatenessUs: all.lastLatenessUs,
      waits: all.waits,
      replaced: all.replaced,
      holds: all.holds,
      behindClock: all.behindClock,
      leadMs: all.leadMs,
    };
  }

  return {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    play() {
      return withinCommand(() => {
        if (disposed) return refusedStart('disposed');
        feed.flush();
        if (session.store.getState().document === undefined) return refusedStart('no-document');
        if (state.scrubbing) return refusedStart('scrubbing');
        if (isRunning(state.status)) return runAnswer();
        // The gesture: the context is made and resumed here, before anything is awaited.
        preview.gesture();
        clearRetry();
        if (state.duration === 0) return refusedStart('empty');

        const from = playbackStartTime(state.t, state.duration);
        answer = newAnswer(from);
        setState({ status: 'starting', t: from });
        preview.startRun(from);
        scheduleFrame();
        return answer.promise;
      });
    },

    pause() {
      return withinCommand(() => {
        if (disposed || !isRunning(state.status)) return state.t;
        return pauseRun();
      });
    },

    seek(t) {
      assertMicros(t, 'the time to seek to');
      return withinCommand(() => {
        if (disposed) return refused('disposed');
        feed.flush();
        if (session.store.getState().document === undefined) return refused('no-document');
        if (state.scrubbing) return refused('scrubbing');
        clearRetry();
        const target = Math.min(t === 0 ? 0 : t, state.duration);
        if (!isRunning(state.status)) {
          setState({ status: 'paused', t: target });
          requestPicture(target);
          return { ok: true };
        }
        // The run restarts at `target`; a `play()` waiting for the first start is settled, never kept.
        settleAnswer({ ok: false, refused: 'stopped' });
        answer = undefined;
        setState({ status: 'starting', t: target });
        preview.startRun(target);
        scheduleFrame();
        return { ok: true };
      });
    },

    beginScrub() {
      return withinCommand(() => {
        if (disposed) return refused('disposed');
        feed.flush();
        if (session.store.getState().document === undefined) return refused('no-document');
        if (state.scrubbing) return refused('scrubbing');
        clearRetry();
        const resume = isRunning(state.status);
        let t = state.t;
        if (resume) {
          const stoppedAt = stopRunning();
          if (stoppedAt !== undefined) t = Math.min(stoppedAt, state.duration);
        }
        scrubResume = resume;
        setState({ scrubbing: true, status: 'paused', t });
        return { ok: true };
      });
    },

    scrubTo(t) {
      assertMicros(t, 'the time to scrub to');
      withinCommand(() => {
        if (disposed || !state.scrubbing) return;
        const target = Math.min(t === 0 ? 0 : t, state.duration);
        setState({ t: target });
        requestPicture(target);
      });
    },

    endScrub() {
      return withinCommand(() => {
        if (disposed) return refused('disposed');
        feed.flush();
        if (!state.scrubbing) return refused('no-scrub');
        const resume = scrubResume && state.duration > 0;
        scrubResume = false;
        setState({ scrubbing: false, status: resume ? 'starting' : 'paused' });
        if (resume) {
          preview.startRun(state.t);
          scheduleFrame();
        }
        return { ok: true };
      });
    },

    setHidden(hidden) {
      withinCommand(() => {
        if (disposed || !hidden) return;
        if (isRunning(state.status)) pauseRun();
        // A scrub that ends while hidden restarts nothing.
        scrubResume = false;
      });
    },

    attachEngine(next) {
      if (disposed) return () => undefined;
      detach();
      const listener = (event: { data: WorkerMessage }): void => {
        if (port !== next) return;
        const message = event.data;
        if (message.type === 'frame-ready' || message.type === 'frame-skipped') {
          answerRender(message);
        } else if (message.type === 'diagnostic') {
          reportEngine(message.diagnostic);
        }
      };
      port = next;
      next.addEventListener('message', listener);
      let attached = true;
      const remove = (): void => {
        if (!attached) return;
        attached = false;
        if (port === next) {
          port = undefined;
          clearRetry();
          sender.abandon();
        }
        next.removeEventListener('message', listener);
      };
      detachPort = remove;
      const plan = state.plan;
      if (plan !== undefined) {
        postPlan(plan);
        driver.planPosted();
        requestPicture(state.t);
      }
      return () => {
        if (detachPort === remove) detachPort = undefined;
        remove();
      };
    },

    readClock() {
      return runClock?.read(now()) ?? { t: state.t, state: 'paused', mode: 'system' };
    },

    counters,

    async stats() {
      const host = liveHost === undefined ? null : await liveHost.stats();
      return { state, counters: counters(), clock: preview.clockStats(), host };
    },

    dispose() {
      // The assignment comes before the notifications, so a listener's `dispose()` finds it.
      return withinCommand(() => {
        disposal ??= (async () => {
          if (isRunning(state.status)) pauseRun();
          disposed = true;
          scrubResume = false;
          stopRunning();
          clearRetry();
          setState({ scrubbing: false });
          feed.dispose();
          detach();
          await preview.dispose();
        })();
        return disposal;
      });
    },
  };
}
