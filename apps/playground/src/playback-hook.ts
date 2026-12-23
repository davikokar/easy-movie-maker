import type {
  Diagnostic,
  PlaybackAnswer,
  PlaybackController,
  PlaybackCounters,
  PlaybackEnginePort,
  PlaybackFeeder,
  PlaybackSound,
  PlaybackStart,
  PlaybackState,
} from '@moviemaker/app-state';
import { createPlaybackController } from '@moviemaker/app-state';
import type {
  MixPreviewAnchor,
  MixPreviewStats,
  MixTransport,
  PreviewClockReading,
  PreviewClockStats,
} from '@moviemaker/audio';
import { createCompiler } from '@moviemaker/core';
import type { Micros, NewAsset } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import { ASSET_PLATFORM, startBrowserPlayback, startBrowserSession } from './app-session';
import type { PlaygroundSession } from './app-session';
import { runProbe } from './media-check-shared';
import {
  createPlaybackAudioPorts,
  followVisibility,
  pageScheduler,
  resolveAssetUnder,
} from './playback-controller';
import type { PlaybackAudioParts } from './playback-controller';
import { buildPlaybackProject, playbackEdit } from './playback-projects';
import type { PlaybackEditKind, PlaybackProjectName } from './playback-projects';
import { DEFAULT_FRAME_INTERVAL_MS, createFlashLog } from './sync-play';
import type { FlashLog, FlashRecord } from './sync-play';

export interface PlaybackArm {
  /** Stored fixture media by name: the locations `jobs.store.write` gave. */
  readonly locations?: Readonly<Record<string, string>>;
  /** `false`: a controller made without audio ports, for this arm only. */
  readonly audio?: false;
  /** The tone project's music, by fixture name; default the 20 s tone. */
  readonly tone?: string;
}

export interface PlaybackArmed {
  readonly duration: Micros;
  /** The fingerprints the plan's audio reads. */
  readonly fingerprints: readonly string[];
  /** Flashes `flashes()` lists. */
  readonly flashes: number;
}

export type PlaybackStarted =
  | {
      readonly ok: true;
      readonly from: Micros;
      readonly duration: Micros;
      readonly mode: PreviewClockReading['mode'];
      /** Null without a host. */
      readonly transport: MixTransport | null;
      readonly contextState: AudioContextState | null;
      readonly sampleRate: number | null;
      readonly sound: PlaybackSound;
    }
  | { readonly ok: false; readonly failure: { readonly code: string; readonly message: string } };

export interface PlaybackHookStats {
  readonly state: PlaybackState;
  readonly counters: PlaybackCounters;
  readonly leadMs: number | null;
  readonly clock: PreviewClockStats | null;
  /** The host's stats, and the anchors the processor posted since the last `arm`; null without a host. */
  readonly host: {
    readonly stats: MixPreviewStats;
    readonly anchors: readonly MixPreviewAnchor[];
  } | null;
}

/** One change of the controller's `status`, `scrubbing`, or `duration`, with the clock's reading when it was made. */
export interface PlaybackStateChange {
  readonly status: PlaybackState['status'];
  readonly scrubbing: boolean;
  readonly t: Micros;
  readonly duration: Micros;
  readonly reading: PreviewClockReading;
  /** `performance.now()` at the change. */
  readonly at: number;
}

/** What the Chrome specs and the user's console call on the page. */
export interface PlaybackHook {
  /** Builds the project and opens it as a document; disposes the previous controller and makes a new one, so each arm starts with clean counters and a fresh context. */
  arm(name: PlaybackProjectName, options?: PlaybackArm): Promise<PlaybackArmed>;
  /** Resolves once the click on *Play movie* (or `play()`) has started a run, or it stopped first. */
  started(): Promise<PlaybackStarted>;
  /** The controller's `play()` from the page, for a resume; the first run needs the click, a gesture. */
  play(): Promise<PlaybackStarted>;
  pause(): Micros;
  seek(t: Micros): PlaybackAnswer;
  beginScrub(): PlaybackAnswer;
  scrubTo(t: Micros): void;
  endScrub(): PlaybackAnswer;
  /** One store command while the movie plays: a volume toggled, the last clip halved, or the crossfade's length toggled. */
  edit(kind: PlaybackEditKind): void;
  setHidden(hidden: boolean): void;
  state(): PlaybackState;
  /** The controller's `readClock()`. */
  read(): PreviewClockReading;
  /** The app store's diagnostics, for the specs. */
  diagnostics(): readonly Diagnostic[];
  /** Every change of the controller's status, scrubbing, or duration since the last `arm`, in order. */
  stateLog(): readonly PlaybackStateChange[];
  counters(): PlaybackCounters;
  stats(): Promise<PlaybackHookStats>;
  /** One record per flash of the run since its last start. */
  flashes(): readonly FlashRecord[];
  /** The engine worker holds each render this many milliseconds before it draws; 0 undoes it. */
  setRenderDelay(ms: number): void;
  /** Suspends the audio context, so the clock stops hearing audio. */
  suspendContext(): Promise<void>;
  /** Ends the feeding worker as a crash does: terminated, then an `error` event, which `terminate()` alone never fires. */
  failFeeder(): void;
  /** Disposes the controller: the context closes and the feeding worker ends. */
  close(): Promise<void>;
}

const recorded: { context?: AudioContext; feeder?: PlaybackFeeder } = {};

/** The parts with the last context and feeding worker they made noted, for `suspendContext` and `failFeeder`. */
export function recordAudioParts(parts: PlaybackAudioParts): PlaybackAudioParts {
  const create = parts.createAudioContext ?? ((options) => new AudioContext(options));
  return {
    ...parts,
    createAudioContext: (options) => {
      recorded.context = create(options);
      return recorded.context;
    },
    startFeeder: () => {
      recorded.feeder = parts.startFeeder();
      return recorded.feeder;
    },
  };
}

// The processor's anchors, read from the worklet nodes' ports: the controller keeps its host to itself.
const anchorLog: MixPreviewAnchor[] = [];
let tapped = false;

function tapWorkletNodes(): void {
  const Native = globalThis.AudioWorkletNode;
  if (tapped || Native === undefined) return;
  tapped = true;
  class AnchorTappingNode extends Native {
    constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
      super(context, name, options);
      this.port.addEventListener('message', (event: MessageEvent<unknown>) => {
        const message = event.data as { type?: unknown; anchor?: MixPreviewAnchor } | null;
        if (message?.type === 'anchor' && message.anchor !== undefined) {
          anchorLog.push(message.anchor);
        }
      });
    }
  }
  globalThis.AudioWorkletNode = AnchorTappingNode;
}

interface Recorder {
  readonly flashes: () => readonly FlashRecord[];
  posted(requestId: number, t: Micros): void;
  answered(requestId: number, skipped: boolean): void;
  stop(): void;
}

// The animation-frame interval estimate: the median of the last frames, which are never empty here.
function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

// The flash log's inputs, seen from outside the controller: the clock at each animation frame, each render posted, and its answer.
function createRecorder(controller: PlaybackController, flashCount: number): Recorder {
  let log: FlashLog = createFlashLog(0, 0);
  let intervals: number[] = [];
  let lastFrame: number | undefined;
  let stopped = false;
  let handle: number | undefined;
  const inFlight = new Map<number, { readonly t: Micros; readonly running: boolean }>();
  const frameIntervalMs = (): number =>
    intervals.length === 0 ? DEFAULT_FRAME_INTERVAL_MS : median(intervals);

  const frame = (frameTime: number): void => {
    if (stopped) return;
    if (lastFrame !== undefined) intervals = [...intervals, frameTime - lastFrame].slice(-8);
    lastFrame = frameTime;
    const reading = controller.readClock();
    if (reading.state === 'running') log.noteClock(performance.now(), reading.t);
    handle = requestAnimationFrame(frame);
  };
  handle = requestAnimationFrame(frame);

  const unsubscribe = controller.subscribe((state, previous) => {
    const starts =
      state.status === 'starting' &&
      previous.status !== 'starting' &&
      previous.status !== 'playing';
    if (starts) log = createFlashLog(previous.status === 'ended' ? 0 : state.t, flashCount);
  });

  return {
    flashes: () => log.records(),
    posted(requestId, t) {
      inFlight.set(requestId, { t, running: controller.readClock().state === 'running' });
    },
    answered(requestId, skipped) {
      const flight = inFlight.get(requestId);
      if (flight === undefined) return;
      inFlight.delete(requestId);
      // A frame drawn while the clock held is on screen long before its beep is heard.
      if (!skipped && flight.running)
        log.noteAnswer(performance.now(), flight.t, frameIntervalMs());
    },
    stop() {
      stopped = true;
      if (handle !== undefined) cancelAnimationFrame(handle);
      unsubscribe();
    },
  };
}

let hooked: PlaybackController | undefined;
let session: PlaygroundSession | undefined;
let recorder: Recorder | undefined;
let stopFollowing: (() => void) | undefined;
let stopLogging: (() => void) | undefined;
const stateLog: PlaybackStateChange[] = [];
let lastStart: Promise<PlaybackStarted> | undefined;
const hookedListeners = new Set<() => void>();

/** The controller the hook last made; undefined until the first `arm`. The page shows and attaches this one. */
export const hookedController = (): PlaybackController | undefined => hooked;

export function subscribeHookedController(listener: () => void): () => void {
  hookedListeners.add(listener);
  return () => hookedListeners.delete(listener);
}

type ViewPort = Pick<PlaybackController, 'attachEngine'>;
const viewPorts = new WeakMap<PlaybackController, ViewPort>();

/** The controller as the `EngineView` attaches it: its worker's posts and answers are noted for the flash log. */
export function viewOf(controller: PlaybackController): ViewPort {
  let view = viewPorts.get(controller);
  if (view === undefined) {
    view = {
      attachEngine: (port: PlaybackEnginePort) => {
        const wrapped = new Map<unknown, (event: { data: unknown }) => void>();
        return controller.attachEngine({
          postMessage: (message) => {
            if (message.type === 'render') recorder?.posted(message.requestId, message.t);
            port.postMessage(message);
          },
          addEventListener: (type, listener) => {
            const noting: typeof listener = (event) => {
              const message = event.data;
              if (message.type === 'frame-ready' || message.type === 'frame-skipped') {
                recorder?.answered(message.requestId, message.type === 'frame-skipped');
              }
              listener(event);
            };
            wrapped.set(listener, noting as never);
            port.addEventListener(type, noting);
          },
          removeEventListener: (type, listener) => {
            const noting = wrapped.get(listener);
            wrapped.delete(listener);
            port.removeEventListener(type, (noting ?? listener) as typeof listener);
          },
          nextRequestId: () => port.nextRequestId(),
        });
      },
    };
    viewPorts.set(controller, view);
  }
  return view;
}

async function probeStored(
  name: string,
  locations: Readonly<Record<string, string>>,
): Promise<NewAsset> {
  const location = locations[name];
  if (location === undefined) throw new Error(`the playback hook needs ${name} stored`);
  const { result } = await runProbe({ location, abort: 'none' });
  if (!result.ok) throw new Error(`probe ${name}: ${result.failure.code}`);
  const { fingerprint, media } = result.value;
  return { ...media, fingerprint, fileName: name, locations: { [ASSET_PLATFORM]: location } };
}

function describeStart(
  controller: PlaybackController,
  start: Promise<PlaybackStart>,
): Promise<PlaybackStarted> {
  return start
    .then(async (answer): Promise<PlaybackStarted> => {
      if (!answer.ok) {
        return {
          ok: false,
          failure: { code: answer.refused, message: `play() answered ${answer.refused}` },
        };
      }
      const { host } = await controller.stats();
      return {
        ok: true,
        from: answer.from,
        duration: controller.getState().duration,
        mode: controller.readClock().mode,
        transport: host?.transport ?? null,
        contextState: recorded.context?.state ?? null,
        sampleRate: recorded.context?.sampleRate ?? null,
        sound: answer.sound,
      };
    })
    .catch((error: unknown): PlaybackStarted => ({
      ok: false,
      failure: {
        code: 'hook-error',
        message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
      },
    }));
}

/** The *Play movie* click's `play()`, for `started()`. */
export function noteMoviePlay(controller: PlaybackController, start: Promise<PlaybackStart>): void {
  lastStart = describeStart(controller, start);
}

function needController(): PlaybackController {
  if (hooked === undefined) throw new Error('the playback hook is not armed');
  return hooked;
}

const engineHooks = () =>
  (globalThis as { moviemakerPlayground?: { delayRenders?(ms: number): void } })
    .moviemakerPlayground;

// One controller at a time (Phase 5 stage 5.2 Q5.56): the page's own, or the last this hook made, is disposed first.
async function replaceController(
  parts: PlaybackAudioParts,
  withAudio: boolean,
  current: PlaygroundSession,
): Promise<PlaybackController> {
  const previous = hooked ?? (await startBrowserPlayback(parts)).controller;
  recorder?.stop();
  recorder = undefined;
  stopFollowing?.();
  await previous.dispose();
  // A document left open is dropped, so the new controller plays only the one `arm` opens.
  await current.documents.close({ discard: true });
  const controller = createPlaybackController({
    session: current,
    resolveAsset: resolveAssetUnder(ASSET_PLATFORM),
    ...(withAudio ? { audio: createPlaybackAudioPorts(parts) } : {}),
    scheduler: pageScheduler(),
  });
  stopFollowing = followVisibility(document, controller);
  hooked = controller;
  for (const listener of hookedListeners) listener();
  return controller;
}

export function installPlaybackHook(parts: PlaybackAudioParts): void {
  tapWorkletNodes();
  const compile = createCompiler({
    resolveAsset: resolveAssetUnder(ASSET_PLATFORM),
    isKnownPreset,
  });

  async function arm(name: PlaybackProjectName, options: PlaybackArm = {}): Promise<PlaybackArmed> {
    const current = await startBrowserSession();
    const locations = options.locations ?? {};
    const built = await buildPlaybackProject(name, {
      probe: (fixture) => probeStored(fixture, locations),
      assetPlatform: ASSET_PLATFORM,
      ...(options.tone === undefined ? {} : { tone: options.tone }),
    });
    const controller = await replaceController(parts, options.audio !== false, current);
    session = current;
    recorder = createRecorder(controller, built.flashes);
    stopLogging?.();
    stateLog.length = 0;
    stopLogging = controller.subscribe((state, previous) => {
      if (
        state.status === previous.status &&
        state.scrubbing === previous.scrubbing &&
        state.duration === previous.duration
      ) {
        return;
      }
      stateLog.push({
        status: state.status,
        scrubbing: state.scrubbing,
        t: state.t,
        duration: state.duration,
        reading: state.lastReading ?? controller.readClock(),
        at: performance.now(),
      });
    });
    anchorLog.length = 0;
    lastStart = undefined;
    const opened = await current.documents.newDocument(built.project, { discard: true });
    if (!opened.ok) throw new Error(`the document did not open: ${JSON.stringify(opened.failure)}`);
    const plan = compile(built.project, 'preview');
    return {
      duration: plan.duration,
      fingerprints: [...new Set(plan.audio.map((segment) => segment.fingerprint))],
      flashes: built.flashes,
    };
  }

  function play(): Promise<PlaybackStarted> {
    const controller = needController();
    noteMoviePlay(controller, controller.play());
    return lastStart!;
  }

  async function stats(): Promise<PlaybackHookStats> {
    const read = await needController().stats();
    return {
      state: read.state,
      counters: read.counters,
      leadMs: read.counters.leadMs,
      clock: read.clock,
      host: read.host === null ? null : { stats: read.host, anchors: [...anchorLog] },
    };
  }

  function edit(kind: PlaybackEditKind): void {
    if (session === undefined) throw new Error('the playback hook is not armed');
    // No `core` command sets a volume: 'volume' toggles the first music (else video) clip's between 1 and 0.5 through a hand-built result named 'trim-music-clip', for this hook only.
    const { name, command } = playbackEdit(kind);
    const answer = session.store.execute(name, command);
    if (!answer.ok) throw new Error(`the edit was refused: ${answer.refused}`);
    if (!answer.result.ok)
      throw new Error(`the edit was rejected: ${answer.result.rejection.code}`);
  }

  async function close(): Promise<void> {
    engineHooks()?.delayRenders?.(0);
    recorder?.stop();
    recorder = undefined;
    lastStart = undefined;
    await hooked?.dispose();
  }

  const hook: PlaybackHook = {
    arm,
    started: () => lastStart ?? Promise.reject(new Error('no click yet')),
    play,
    pause: () => needController().pause(),
    seek: (t) => needController().seek(t),
    beginScrub: () => needController().beginScrub(),
    scrubTo: (t) => needController().scrubTo(t),
    endScrub: () => needController().endScrub(),
    edit,
    setHidden: (hidden) => needController().setHidden(hidden),
    state: () => needController().getState(),
    read: () => hooked?.readClock() ?? { t: 0, state: 'paused', mode: 'system' },
    diagnostics: () => {
      if (session === undefined) throw new Error('the playback hook is not armed');
      return session.store.getState().diagnostics;
    },
    stateLog: () => [...stateLog],
    counters: () => needController().counters(),
    stats,
    flashes: () => recorder?.flashes() ?? [],
    setRenderDelay(ms) {
      const delayRenders = engineHooks()?.delayRenders;
      if (delayRenders === undefined) throw new Error('the playground has no engine view');
      delayRenders(ms);
    },
    async suspendContext() {
      if (recorded.context === undefined) throw new Error('no audio context has been made');
      await recorded.context.suspend();
    },
    failFeeder() {
      if (recorded.feeder === undefined) throw new Error('no feeding worker has been started');
      recorded.feeder.terminate();
      // A terminated worker fires no event; the host learns of a crash from its `error` event.
      const worker = recorded.feeder as unknown as EventTarget;
      worker.dispatchEvent(
        new ErrorEvent('error', { message: 'the feeding worker was ended by the hook' }),
      );
    },
    close,
  };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, playback: hook };
}
