import { useSyncExternalStore } from 'react';
import { createPreviewClock, mixFrameAt } from '@moviemaker/audio';
import type {
  MixPreviewAnchor,
  MixPreviewHost,
  MixPreviewResult,
  MixPreviewStats,
  MixTransport,
  PreviewClock,
  PreviewClockMode,
  PreviewClockReading,
  PreviewClockStats,
} from '@moviemaker/audio';
import type { EditPlan, Micros } from '@moviemaker/core';

import type { RenderAnswer } from './engine-view';
import { setMediaPlan } from './media-plan-store';
import {
  SYNC_FLASHES,
  armMixPreview,
  closeMixPreview,
  mixPreviewSession,
  mixPreviewStarted,
  silentPlan,
  startMixPreview,
  syncPlan,
  tonePlan,
} from './mix-preview-check';
import { createSyncDriver, syncStartTime } from './sync-play';
import type { FlashRecord, SyncCounters, SyncDriver } from './sync-play';

/** 'sync': flash and beep each second; 'silent': the same pictures with no audio; 'tone': the 20 s tone under one picture. */
export type SyncPlanName = 'sync' | 'silent' | 'tone';

export interface SyncArm {
  readonly plan: SyncPlanName;
  /** Stored fixture media by name: the locations `jobs.store.write` gave. */
  readonly locations: Readonly<Record<string, string>>;
  /** Default: the host's own choice from the page's isolation. */
  readonly transport?: MixTransport;
  /** 'none': no audio context, no host; the clock runs on `performance.now()`. */
  readonly audio?: 'none';
}

export interface SyncArmed {
  readonly duration: Micros;
  /** The fingerprints the plan's audio reads. */
  readonly fingerprints: readonly string[];
  /** Flashes `flashes()` lists. */
  readonly flashes: number;
}

export type SyncPhase = 'idle' | 'starting' | 'running' | 'paused' | 'ended';

export type SyncStarted =
  | {
      readonly ok: true;
      readonly from: Micros;
      readonly duration: Micros;
      readonly mode: PreviewClockMode;
      /** Null without audio. */
      readonly transport: MixTransport | null;
      readonly contextState: AudioContextState | null;
    }
  | { readonly ok: false; readonly failure: { readonly code: string; readonly message: string } };

export interface SyncStats {
  readonly phase: SyncPhase;
  /** Where the clock stopped; meaningful when not running. */
  readonly t: Micros;
  readonly duration: Micros;
  readonly clock: PreviewClockStats | null;
  readonly driver: SyncCounters | null;
  readonly leadMs: number | null;
  /** The host's anchors and stats; null without audio. */
  readonly host: {
    readonly anchors: readonly MixPreviewAnchor[];
    readonly stats: MixPreviewStats;
  } | null;
}

/** What the Chrome specs and the user's console call on the page. */
export interface SyncPlayHook {
  /** Builds the plan, gives it to the engine view as the fixture `media-plan`, and arms *Play in sync*; close the previous preview first. */
  arm(request: SyncArm): Promise<SyncArmed>;
  /** Resolves once a click on *Play in sync* (or `resume`) has begun a run: the clock started, the audio seeked and playing. */
  started(): Promise<SyncStarted>;
  /** A seek during a run restarts the audio and the clock at `t`; otherwise it sets where the next run starts. */
  seek(t: Micros): void;
  /** Stops the audio and the clock, and returns the time it stopped at. */
  pause(): Micros;
  /** Starts a run at the paused time, or at 0 after the end: a seek, then a play. */
  resume(): Promise<SyncStarted>;
  /** The clock now. */
  read(): PreviewClockReading;
  stats(): Promise<SyncStats>;
  /** One record per flash of the run since its last start. */
  flashes(): readonly FlashRecord[];
  /** The engine worker holds each render this many milliseconds before it draws; 0 undoes it. */
  setRenderDelay(ms: number): void;
  /** Suspends the audio context, so the clock stops hearing audio. */
  suspendContext(): Promise<void>;
  /** Stops the run and closes the preview. */
  close(): Promise<void>;
}

interface Armed {
  readonly plan: EditPlan;
  readonly audio: boolean;
  readonly driver: SyncDriver;
}

/** What the page's *Play in sync* control shows. */
export interface SyncView {
  /** Rises at each `arm`, so the page can switch to the plan. */
  readonly armCount: number;
  readonly armed: boolean;
  readonly state: SyncPhase;
  readonly t: Micros;
  readonly duration: Micros;
}

let armed: Armed | undefined;
let clock: PreviewClock | undefined;
let playingHost: MixPreviewHost | undefined;
let phase: SyncPhase = 'idle';
let stoppedAt: Micros = 0;
let armCount = 0;
// A pause or a new run changes it, which ends the animation frame loop and cancels a start still waiting for the audio.
let runId = 0;
let started: Promise<SyncStarted> | undefined;
let frameHandle: number | undefined;

let view: SyncView = { armCount, armed: false, state: 'idle', t: 0, duration: 0 };
const listeners = new Set<() => void>();

function publish(): void {
  view = {
    armCount,
    armed: armed !== undefined,
    state: phase,
    t: stoppedAt,
    duration: armed?.plan.duration ?? 0,
  };
  for (const listener of listeners) listener();
}

export function useSyncPlay(): SyncView {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => view,
  );
}

/** One line for the page: the driver's counters and the clock's mode. */
export function syncPlayStatus(): string {
  const counters = armed?.driver.counters();
  if (counters === undefined) return 'none';
  const mode = clock?.stats().mode ?? 'none';
  return `${phase}, clock ${mode}, posted ${counters.posted}, late ${counters.late}, waits ${counters.waits}, lead ${armed?.driver.leadMs().toFixed(1)} ms`;
}

const engineHooks = () =>
  (
    globalThis as {
      moviemakerPlayground?: {
        renderAt?(t: Micros): Promise<RenderAnswer>;
        delayRenders?(ms: number): void;
      };
    }
  ).moviemakerPlayground;

async function arm(request: SyncArm): Promise<SyncArmed> {
  if (mixPreviewSession() !== undefined) throw new Error('close the previous preview first');
  stopRun();
  const plan =
    request.plan === 'sync'
      ? await syncPlan(request.locations)
      : request.plan === 'silent'
        ? await silentPlan()
        : await tonePlan(request.locations);
  const audio = request.audio !== 'none';
  const flashes = request.plan === 'tone' ? 0 : SYNC_FLASHES;
  if (audio) armMixPreview(plan, request.transport);
  armed = {
    plan,
    audio,
    driver: createSyncDriver({ now: () => performance.now(), flashCount: flashes }),
  };
  clock = undefined;
  playingHost = undefined;
  started = undefined;
  stoppedAt = 0;
  phase = 'idle';
  armCount += 1;
  setMediaPlan(plan);
  publish();
  return {
    duration: plan.duration,
    fingerprints: [...new Set(plan.audio.map((segment) => segment.fingerprint))],
    flashes,
  };
}

function cancelFrame(): void {
  if (frameHandle !== undefined) cancelAnimationFrame(frameHandle);
  frameHandle = undefined;
}

function stopRun(): void {
  if (phase !== 'running' && phase !== 'starting') return;
  runId += 1;
  cancelFrame();
  playingHost?.pause();
  stoppedAt = clock?.stop() ?? stoppedAt;
  phase = 'paused';
  publish();
}

function post(current: Armed, t: Micros): void {
  const renderAt = engineHooks()?.renderAt;
  if (renderAt === undefined) {
    console.warn('sync play: the engine view has no renderAt');
    current.driver.answered(true);
    return;
  }
  renderAt(t).then(
    (answer) => current.driver.answered(answer.skipped),
    (error: unknown) => {
      console.warn('sync play: a render was not answered', error);
      current.driver.answered(true);
    },
  );
}

function finishRun(): void {
  playingHost?.pause();
  stoppedAt = clock?.stop() ?? stoppedAt;
  phase = 'ended';
  publish();
}

function startFrames(current: Armed, id: number): void {
  const frame = (frameTime: number): void => {
    if (id !== runId || phase !== 'running') return;
    const next = current.driver.tick(frameTime);
    if (next.action === 'ended') return finishRun();
    if (next.action === 'render') post(current, next.t);
    frameHandle = requestAnimationFrame(frame);
  };
  frameHandle = requestAnimationFrame(frame);
}

function abandon(id: number, failure: { code: string; message: string }): SyncStarted {
  if (id === runId) {
    phase = 'idle';
    publish();
  }
  return { ok: false, failure };
}

async function begin(current: Armed, from: Micros, id: number): Promise<SyncStarted> {
  let context: AudioContext | undefined;
  let host: MixPreviewHost | undefined;
  if (current.audio) {
    const opened = await mixPreviewStarted();
    if (opened === undefined) {
      return abandon(id, { code: 'no-session', message: 'the mix preview was not opened' });
    }
    if (!opened.ok) return abandon(id, opened.failure);
    const session = mixPreviewSession();
    if (session?.host === undefined) {
      return abandon(id, { code: 'no-host', message: 'the mix preview has no host' });
    }
    context = session.context;
    host = session.host;
  }
  if (id !== runId) return { ok: false, failure: { code: 'cancelled', message: 'paused first' } };

  const fresh = createPreviewClock(
    context === undefined || host === undefined ? {} : { audio: { context, host } },
  );
  let played: Promise<MixPreviewResult<void>> | undefined;
  if (host !== undefined) {
    host.seek(mixFrameAt(from));
    played = host.play();
  }
  fresh.start(from, current.plan.duration);
  clock = fresh;
  playingHost = host;
  current.driver.restart(fresh, from);
  phase = 'running';
  publish();
  startFrames(current, id);

  const result = played === undefined ? undefined : await played;
  if (result !== undefined && !result.ok) {
    if (id === runId) stopRun();
    return { ok: false, failure: result.failure };
  }
  return {
    ok: true,
    from,
    duration: current.plan.duration,
    mode: fresh.read().mode,
    transport: host?.transport ?? null,
    contextState: context?.state ?? null,
  };
}

/** The *Play in sync* click: creates the audio context inside the click, then runs the rest as the audio is ready. */
export function startSyncPlay(from: Micros): Promise<SyncStarted> {
  const current = armed;
  if (current === undefined) throw new Error('Play in sync is not armed');
  if (phase === 'starting' || phase === 'running') {
    return started ?? Promise.reject(new Error('a run is under way'));
  }
  runId += 1;
  const id = runId;
  clock = undefined;
  playingHost = undefined;
  phase = 'starting';
  stoppedAt = from;
  publish();
  if (current.audio && mixPreviewSession() === undefined) startMixPreview();
  started = begin(current, from, id).catch((error: unknown) =>
    abandon(id, {
      code: 'hook-error',
      message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    }),
  );
  return started;
}

export function pauseSyncPlay(): Micros {
  stopRun();
  return stoppedAt;
}

export function seekSyncPlay(t: Micros): void {
  const current = armed;
  if (current === undefined) throw new Error('Play in sync is not armed');
  if (phase === 'starting') throw new Error('the run has not started yet');
  const to = Math.min(Math.max(Math.floor(t), 0), current.plan.duration);
  if (phase === 'running' && clock !== undefined) {
    playingHost?.seek(mixFrameAt(to));
    clock.start(to, current.plan.duration);
    current.driver.restart(clock, to);
    return;
  }
  stoppedAt = to;
  publish();
}

function resume(): Promise<SyncStarted> {
  const current = armed;
  if (current === undefined) throw new Error('Play in sync is not armed');
  return startSyncPlay(syncStartTime(stoppedAt, current.plan.duration));
}

async function stats(): Promise<SyncStats> {
  const live = playingHost;
  return {
    phase,
    t: stoppedAt,
    duration: armed?.plan.duration ?? 0,
    clock: clock?.stats() ?? null,
    driver: armed?.driver.counters() ?? null,
    leadMs: armed?.driver.leadMs() ?? null,
    host: live === undefined ? null : { anchors: live.anchors(), stats: await live.stats() },
  };
}

async function suspendContext(): Promise<void> {
  const session = mixPreviewSession();
  if (session === undefined) throw new Error('the mix preview has not started');
  await session.context.suspend();
}

function setRenderDelay(ms: number): void {
  const delayRenders = engineHooks()?.delayRenders;
  if (delayRenders === undefined) throw new Error('the playground has no engine view');
  delayRenders(ms);
}

async function close(): Promise<void> {
  stopRun();
  engineHooks()?.delayRenders?.(0);
  await closeMixPreview();
  armed = undefined;
  clock = undefined;
  playingHost = undefined;
  started = undefined;
  stoppedAt = 0;
  phase = 'idle';
  publish();
}

export function installSyncPlayHook(): void {
  const hook: SyncPlayHook = {
    arm,
    started: () => started ?? Promise.reject(new Error('no click yet')),
    seek: seekSyncPlay,
    pause: pauseSyncPlay,
    resume,
    read: () => clock?.read() ?? { t: stoppedAt, state: 'paused', mode: 'system' },
    stats,
    flashes: () => armed?.driver.flashes() ?? [],
    setRenderDelay,
    suspendContext,
    close,
  };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, syncPlay: hook };
}
