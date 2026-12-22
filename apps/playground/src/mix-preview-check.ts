import {
  MIX_SAMPLE_RATE,
  createAudioMixer,
  createMixFeed,
  createMixPreviewHost,
} from '@moviemaker/audio';
import type {
  MixFeedIssue,
  MixPreviewAnchor,
  MixPreviewHost,
  MixPreviewResult,
  MixPreviewStats,
  MixTransport,
} from '@moviemaker/audio';
import {
  addAssets,
  addClips,
  addMusicClip,
  asAssetId,
  asClipId,
  createCompiler,
  setTransition,
} from '@moviemaker/core';
import type {
  Asset,
  CommandApplied,
  CommandResult,
  EditPlan,
  NewAsset,
  NewVisualClip,
  Project,
} from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import { createPreparedAudioSource } from '@moviemaker/media';
import { createBrowserAppPaths, createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { startBrowserSession } from './app-session';
import { FIXTURE_SOURCE_NAMES } from './fixture-patterns';
import { emptyProject } from './fixtures';
import { runProbe } from './media-check-shared';
import { RUNNING_ASSET_PLATFORM } from './media-plan';
import { ISOLATION_REPLY, ISOLATION_REQUEST } from './mix-preview-shared';
import workletUrl from './mix.worklet.ts?worker&url';

/** The bundled worklet module's URL, for the playback controller's audio ports. */
export const MIX_WORKLET_URL: string = workletUrl;

/** A feeding worker, as the Phase 4 checks and the playback controller's audio ports start one. */
export function startMixFeedWorker(): Worker {
  return new Worker(new URL('./mix-feed.worker.ts', import.meta.url), { type: 'module' });
}

export const TONE_FIXTURE = 'audio-aac-stereo-20s';
export const EMBEDDED_FIXTURE = 'video-h264-aac';

const TONE_LENGTH = 20_000_000;
const MEDIUM_FADE = 1_000_000;
const CROSSFADE = 'transition.blend.crossfade@1';
const CROSSFADE_LENGTH = 1_000_000;
// The tone plan's movie needs a picture to last as long as the music; the file is never read.
const BACKDROP = 'tone-backdrop.jpg';

export type MixPreviewPlanName = 'tone' | 'crossfade';

export interface MixPreviewArm {
  readonly plan: MixPreviewPlanName;
  /** Stored fixture media by name: the locations `jobs.store.write` gave. */
  readonly locations: Readonly<Record<string, string>>;
  /** Default: the host's own choice from the page's isolation. */
  readonly transport?: MixTransport;
  /** The fixture the tone plan's music is, probed by the app session as an import would; default the 20 s tone, which the page does not probe. */
  readonly tone?: string;
}

export interface MixPreviewArmed {
  /** The movie duration in microseconds. */
  readonly duration: number;
  /** The fingerprints the plan's audio reads. */
  readonly fingerprints: readonly string[];
}

export type MixPreviewStarted =
  | {
      readonly ok: true;
      readonly transport: MixTransport;
      readonly sampleRate: number;
      /** The context's state right after the click created it: whether the autoplay policy let it run. */
      readonly stateOnCreation: AudioContextState;
      readonly stateAfterPlay: AudioContextState;
      readonly baseLatency: number;
      readonly outputLatency: number;
    }
  | { readonly ok: false; readonly failure: { readonly code: string; readonly message: string } };

export interface MixPreviewIsolation {
  readonly page: boolean;
  readonly feeder: boolean;
}

/** The processor's counters beside the context's own: the tap's reading lies between two readings of the processor's. */
export interface MixPreviewCounters {
  /** The processor's reading before the tap's. */
  readonly stats: MixPreviewStats;
  /** The processor's `quantaMixed` in its reading after the tap's. */
  readonly quantaMixedAfter: number;
  /** The host's anchors since the last seek, read after the second stats. */
  readonly anchors: readonly MixPreviewAnchor[];
  /** Render quanta the context rendered since the anchor, counted by the tap; 0 before an anchor. Its start offset from the processor varies, so compare increases. */
  readonly contextQuanta: number;
  /** The context frame the tap's last quantum began at; -1 before its first. */
  readonly contextFrame: number;
}

/** The tap's frames for a window of output frames, compared with the mixer's own for the same frames. */
export interface TapComparison {
  readonly output: number;
  readonly frames: number;
  /** The context frame the window's first output frame was mixed at. */
  readonly contextFrame: number;
  /** Whole render quanta the context ran without the processor between the anchor's mapping and the window. */
  readonly gapQuanta: number;
  /** False when the tap no longer held the window. */
  readonly held: boolean;
  /** The samples compared, both channels. */
  readonly samples: number;
  /** The samples whose 32 bits differ, and the index of the first. */
  readonly mismatches: number;
  readonly firstMismatch: number | null;
  /** The largest sample of the tap, so a window of silence cannot pass for a match. */
  readonly peak: number;
  /** The source frames the page's own mix did not hold; 0 when its feed was whole. */
  readonly referenceMissing: number;
}

/** What the app session did with the host's feed: the issues reported to it, the `feed` diagnostics its store held, and the `reopen` calls it made. */
export interface MixFeedLog {
  /** `code:fingerprint`, in the order reported. */
  readonly reported: string[];
  /** Keys of the `feed` diagnostics, in the order first seen. */
  readonly diagnostics: string[];
  /** Keys of the `feed` diagnostics the store holds now. */
  held: string[];
  /** The fingerprints the session called `reopen` for. */
  readonly reopened: string[];
}

export interface ScrubReport {
  /** Pictures captured, and requests the engine answered as skipped. */
  readonly captures: number;
  readonly skipped: number;
  readonly milliseconds: number;
}

export interface MixCost {
  readonly calls: number;
  readonly quantumFrames: number;
  /** Microseconds per call over all of them, and over the slowest batch of 100. */
  readonly meanMicros: number;
  readonly worstBatchMeanMicros: number;
}

/** What the Chrome specs call on the page. */
export interface MixPreviewHook {
  /** Probes the plan's media and arms the *Play audio* button; a click on it starts the preview. */
  arm(request: MixPreviewArm): Promise<MixPreviewArmed>;
  /** Resolves once the click has created the context, the feeding worker, and the host, and played. */
  started(): Promise<MixPreviewStarted>;
  isolation(): Promise<MixPreviewIsolation>;
  play(): Promise<MixPreviewResult<void>>;
  pause(): void;
  seek(frame: number): void;
  stats(): Promise<MixPreviewStats>;
  /** The session's side of the host's feed since the last `arm`. */
  feedLog(): MixFeedLog;
  /** The stats, the tap's last quantum, and the stats again, asked one after the other. */
  counters(): Promise<MixPreviewCounters>;
  /** Waits until the tap has the window, then compares it with the mixer's output for the same frames, mixed on the page. */
  compareTap(window: {
    readonly output: number;
    readonly frames: number;
    readonly quantaTolerance: number;
  }): Promise<TapComparison>;
  /** Captures pictures at seeded random times of the plan on the page, one request at a time, until `stopScrub`. */
  startScrub(duration: number, seed: number): void;
  stopScrub(): Promise<ScrubReport>;
  /** Times the mixer over the armed plan on the page, 128 frames a call. */
  measureMixCost(): Promise<MixCost>;
  /** Closes the host, the feeding worker, and the context. */
  close(): Promise<void>;
}

interface Armed {
  readonly transport: MixTransport | undefined;
  /** Whether the click's open plays at once; the sync preview seeks first. */
  readonly play: boolean;
  /** Whether the host is a reopen target of the app session, which hears its feed's issues. */
  readonly session: boolean;
  readonly plan: EditPlan;
}

interface Session {
  readonly context: AudioContext;
  readonly worker: Worker;
  readonly feedLog: MixFeedLog;
  started: Promise<MixPreviewStarted> | undefined;
  host: MixPreviewHost | undefined;
  tap: Tap | undefined;
  /** Ends the session's hold on the host's feed. */
  unwire: (() => void) | undefined;
}

const emptyFeedLog = (): MixFeedLog => ({ reported: [], diagnostics: [], held: [], reopened: [] });

let armed: Armed | undefined;
let session: Session | undefined;
let lastFeedLog: MixFeedLog = emptyFeedLog();

// Restated from mix.worklet.ts, which cannot be imported here.
const TAP_PROCESSOR_NAME = 'moviemaker-mix-tap';
const QUANTUM_FRAMES = 128;
const COST_CALLS = 10_000;
const COST_BATCH = 100;
const COMPARE_TIMEOUT_MS = 30_000;

type TapReply =
  | {
      readonly type: 'tap-state';
      readonly id: number;
      readonly lastQuantumStart: number;
      readonly lastQuantumFrames: number;
    }
  | {
      readonly type: 'tap-window';
      readonly id: number;
      readonly held: boolean;
      readonly left: Float32Array;
      readonly right: Float32Array;
    };

interface Tap {
  readonly node: AudioWorkletNode;
  state(): Promise<Extract<TapReply, { type: 'tap-state' }>>;
  read(from: number, frames: number): Promise<Extract<TapReply, { type: 'tap-window' }>>;
}

function createTap(context: AudioContext): Tap {
  const node = new AudioWorkletNode(context, TAP_PROCESSOR_NAME, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
    channelCount: 2,
    channelCountMode: 'explicit',
  });
  const waiting = new Map<number, (reply: TapReply) => void>();
  let nextId = 0;
  node.port.onmessage = (event: MessageEvent<TapReply>) => {
    waiting.get(event.data.id)?.(event.data);
    waiting.delete(event.data.id);
  };
  const ask = <Type extends TapReply['type']>(request: {
    readonly type: 'tap-state' | 'tap-read';
    readonly from?: number;
    readonly frames?: number;
  }): Promise<Extract<TapReply, { type: Type }>> =>
    new Promise((resolve) => {
      nextId += 1;
      waiting.set(nextId, resolve as (reply: TapReply) => void);
      node.port.postMessage({ ...request, id: nextId });
    });
  return {
    node,
    state: () => ask<'tap-state'>({ type: 'tap-state' }),
    read: (from, frames) => ask<'tap-window'>({ type: 'tap-read', from, frames }),
  };
}

// The host connects its node to the destination and does not give the node away, so the
// constructor is wrapped for the one call that creates the host, to take the node.
async function createHostWithNode(options: Parameters<typeof createMixPreviewHost>[0]): Promise<{
  readonly created: MixPreviewResult<MixPreviewHost>;
  readonly node: AudioWorkletNode | undefined;
}> {
  const Native = globalThis.AudioWorkletNode;
  const taken: { node?: AudioWorkletNode } = {};
  class TakingNode extends Native {
    constructor(context: BaseAudioContext, name: string, nodeOptions?: AudioWorkletNodeOptions) {
      super(context, name, nodeOptions);
      taken.node ??= this;
    }
  }
  globalThis.AudioWorkletNode = TakingNode;
  try {
    return { created: await createMixPreviewHost(options), node: taken.node };
  } finally {
    globalThis.AudioWorkletNode = Native;
  }
}

function applied(result: CommandResult, what: string): CommandApplied {
  if (!result.ok) throw new Error(`${what} was rejected: ${result.rejection.code}`);
  return result;
}

async function probeStored(name: string, locations: MixPreviewArm['locations']): Promise<NewAsset> {
  const location = locations[name];
  if (location === undefined) throw new Error(`the mix preview needs ${name} stored`);
  const { result } = await runProbe({ location, abort: 'none' });
  if (!result.ok) throw new Error(`probe ${name}: ${result.failure.code}`);
  const { fingerprint, media } = result.value;
  return {
    ...media,
    fingerprint,
    fileName: name,
    locations: { [RUNNING_ASSET_PLATFORM]: location },
  };
}

function compilePlan(project: Project, locations: MixPreviewArm['locations']): EditPlan {
  const compile = createCompiler({
    resolveAsset: (asset: Asset) => {
      if (asset.kind === 'photo') {
        return FIXTURE_SOURCE_NAMES.some((name) => name === asset.fileName)
          ? { variant: 'original', source: `fixture:${asset.fileName}` }
          : undefined;
      }
      const source = locations[asset.fileName];
      return source === undefined ? undefined : { variant: 'original', source };
    },
    isKnownPreset,
  });
  return compile(project, 'preview');
}

function newIds(prefix: string) {
  let next = 0;
  return { newId: () => `${prefix}-${(next += 1)}` };
}

export async function tonePlan(
  locations: MixPreviewArm['locations'],
  toneName: string = TONE_FIXTURE,
): Promise<EditPlan> {
  const tone = await probeStored(toneName, locations);
  const backdrop: NewAsset = {
    kind: 'photo',
    fingerprint: `fp1-1000-${'0'.repeat(64)}`,
    fileName: BACKDROP,
    locations: { [RUNNING_ASSET_PLATFORM]: BACKDROP },
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
  const context = newIds('mix-tone');
  const withAssets = applied(
    addAssets(emptyProject('mix-tone', { w: 16, h: 9 }, 'black'), [tone, backdrop], context),
    'adding the assets',
  );
  const [toneId, backdropId] = withAssets.created;
  if (toneId === undefined || backdropId === undefined)
    throw new Error('the assets were not created');
  const withPicture = applied(
    addClips(
      withAssets.project,
      { at: 0, clips: [{ kind: 'photo', assetId: asAssetId(backdropId), duration: TONE_LENGTH }] },
      context,
    ),
    'adding the picture',
  );
  const duration = tone.kind === 'audio' ? Math.min(TONE_LENGTH, tone.metadata.duration) : 0;
  // A tone shorter than the two fades keeps a body at full gain.
  const fade = Math.min(MEDIUM_FADE, Math.floor(duration / 4));
  const withMusic = applied(
    addMusicClip(
      withPicture.project,
      { trackId: 'music-1', assetId: asAssetId(toneId), start: 0, in: 0, out: duration },
      context,
    ),
    'adding the music',
  );
  const project: Project = {
    ...withMusic.project,
    music: withMusic.project.music.map((track) => ({
      ...track,
      clips: track.clips.map((clip) => ({ ...clip, fadeIn: fade, fadeOut: fade })),
    })),
  };
  return compilePlan(project, locations);
}

async function crossfadePlan(locations: MixPreviewArm['locations']): Promise<EditPlan> {
  const video = await probeStored(EMBEDDED_FIXTURE, locations);
  const context = newIds('mix-crossfade');
  const withAssets = applied(
    addAssets(emptyProject('mix-crossfade', { w: 16, h: 9 }, 'black'), [video], context),
    'adding the asset',
  );
  const assetId = asAssetId(withAssets.created[0] ?? '');
  const withClips = applied(
    addClips(
      withAssets.project,
      {
        at: 0,
        clips: [
          { kind: 'video', assetId },
          { kind: 'video', assetId },
        ],
      },
      context,
    ),
    'adding the clips',
  );
  const second = withClips.created[1];
  if (second === undefined) throw new Error('the clips were not created');
  const withTransition = applied(
    setTransition(withClips.project, {
      clipId: asClipId(second),
      transition: { id: CROSSFADE, duration: CROSSFADE_LENGTH },
    }),
    'the crossfade',
  );
  return compilePlan(withTransition.project, locations);
}

const SYNC_SECOND = 1_000_000;
const SYNC_FLASH = 100_000;
/** Flashes in the sync plan, one a second. */
export const SYNC_FLASHES = 20;

const solidAsset = (fileName: 'white' | 'black', digit: string): NewAsset => ({
  kind: 'photo',
  fingerprint: `fp1-1000-${digit.repeat(64)}`,
  fileName,
  locations: { [RUNNING_ASSET_PLATFORM]: fileName },
  metadata: { mimeType: 'image/jpeg', width: 16, height: 9, orientation: 1 },
});

// A white 100 ms photo clip and a black 900 ms one, 20 times; with music, a 100 ms beep from the tone under each white one.
async function syncPlanWith(
  locations: MixPreviewArm['locations'],
  withMusic: boolean,
): Promise<EditPlan> {
  const tone = withMusic ? await probeStored(TONE_FIXTURE, locations) : undefined;
  const context = newIds('sync');
  const withAssets = applied(
    addAssets(
      emptyProject('sync', { w: 16, h: 9 }, 'black', 'fill'),
      [solidAsset('white', 'a'), solidAsset('black', 'b'), ...(tone === undefined ? [] : [tone])],
      context,
    ),
    'adding the assets',
  );
  const [whiteId, blackId, toneId] = withAssets.created;
  if (whiteId === undefined || blackId === undefined)
    throw new Error('the assets were not created');
  const clips: NewVisualClip[] = [];
  for (let second = 0; second < SYNC_FLASHES; second += 1) {
    clips.push(
      { kind: 'photo', assetId: asAssetId(whiteId), duration: SYNC_FLASH },
      { kind: 'photo', assetId: asAssetId(blackId), duration: SYNC_SECOND - SYNC_FLASH },
    );
  }
  let { project } = applied(
    addClips(withAssets.project, { at: 0, clips }, context),
    'adding the pictures',
  );
  if (toneId !== undefined) {
    for (let second = 0; second < SYNC_FLASHES; second += 1) {
      const start = second * SYNC_SECOND;
      ({ project } = applied(
        addMusicClip(
          project,
          {
            trackId: 'music-1',
            assetId: asAssetId(toneId),
            start,
            in: start,
            out: start + SYNC_FLASH,
          },
          context,
        ),
        `adding beep ${second}`,
      ));
    }
  }
  return compilePlan(project, locations);
}

/** Flash and beep `k` both start at `k` seconds, for 20 s. */
export const syncPlan = (locations: MixPreviewArm['locations']): Promise<EditPlan> =>
  syncPlanWith(locations, true);

/** The sync plan's pictures with no audio segment. */
export const silentPlan = (): Promise<EditPlan> => syncPlanWith({}, false);

async function arm(request: MixPreviewArm): Promise<MixPreviewArmed> {
  const plan =
    request.plan === 'tone'
      ? await tonePlan(request.locations, request.tone)
      : await crossfadePlan(request.locations);
  if (request.tone !== undefined) await probeInSession(request.tone, request.locations);
  lastFeedLog = emptyFeedLog();
  armed = { transport: request.transport, play: true, session: true, plan };
  return {
    duration: plan.duration,
    fingerprints: [...new Set(plan.audio.map((segment) => segment.fingerprint))],
  };
}

// What an import does: the session learns the fingerprint and location of a file by a probe job.
async function probeInSession(name: string, locations: MixPreviewArm['locations']): Promise<void> {
  const location = locations[name];
  if (location === undefined) throw new Error(`the mix preview needs ${name} stored`);
  const answer = await (await startBrowserSession()).media.probe(location).outcome;
  if (answer.status !== 'done' || !answer.output.ok) {
    throw new Error(`the session's probe of ${name} did not succeed: ${answer.status}`);
  }
}

const ISSUE_POLL_MS = 100;

// The session is the host's reopen target, and hears each issue the host's stats carry once, until `reopen`.
async function wireSession(host: MixPreviewHost, log: MixFeedLog): Promise<() => void> {
  const appSession = await startBrowserSession();
  const reported = new Set<string>();
  let reopens = 0;
  const removeTarget = appSession.addReopenTarget({
    reopen: (fingerprint) => {
      reopens += 1;
      log.reopened.push(fingerprint);
      for (const key of reported) if (key.endsWith(`:${fingerprint}`)) reported.delete(key);
      host.reopen(fingerprint);
    },
  });
  const unsubscribe = appSession.store.subscribe((state) => {
    log.held = state.diagnostics.filter(({ kind }) => kind === 'feed').map(({ key }) => key);
    for (const key of log.held) if (!log.diagnostics.includes(key)) log.diagnostics.push(key);
  });
  let asking = false;
  const timer = setInterval(() => {
    if (asking) return;
    asking = true;
    const before = reopens;
    host.stats().then(
      ({ issues }) => {
        asking = false;
        // A reply asked for before a `reopen` may still carry the issue it cleared.
        if (reopens !== before) return;
        const fresh: MixFeedIssue[] = issues.filter(
          (issue) => !reported.has(`${issue.code}:${issue.fingerprint}`),
        );
        for (const issue of fresh) {
          reported.add(`${issue.code}:${issue.fingerprint}`);
          log.reported.push(`${issue.code}:${issue.fingerprint}`);
        }
        if (fresh.length > 0) appSession.reportFeedIssues(fresh);
      },
      () => {
        asking = false;
      },
    );
  }, ISSUE_POLL_MS);
  return () => {
    clearInterval(timer);
    removeTarget();
    unsubscribe();
  };
}

function failure(error: unknown): MixPreviewStarted {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return { ok: false, failure: { code: 'hook-error', message } };
}

async function open(current: Session, ready: Armed): Promise<MixPreviewStarted> {
  const { context, worker } = current;
  const stateOnCreation = context.state;
  const { transport } = ready;
  const { created, node } = await createHostWithNode({
    context,
    workletUrl,
    feeder: worker,
    ...(transport === undefined ? {} : { transport }),
  });
  if (!created.ok) return created;
  current.host = created.value;
  if (node === undefined) throw new Error('the host created no AudioWorkletNode');
  if (ready.session) current.unwire = await wireSession(created.value, current.feedLog);
  // The tap sits between the mix node and the destination, and changes nothing the user hears.
  const tap = createTap(context);
  node.disconnect();
  node.connect(tap.node);
  tap.node.connect(context.destination);
  current.tap = tap;
  created.value.setPlan(ready.plan);
  if (ready.play) {
    const played = await created.value.play();
    if (!played.ok) return played;
  }
  return {
    ok: true,
    transport: created.value.transport,
    sampleRate: context.sampleRate,
    stateOnCreation,
    stateAfterPlay: context.state,
    baseLatency: context.baseLatency,
    outputLatency: context.outputLatency,
  };
}

/** The *Play audio* button's click: the context is created inside the click, a user gesture. */
export function startMixPreview(): void {
  const ready = armed;
  if (ready === undefined || session !== undefined) return;
  const context = new AudioContext({ sampleRate: MIX_SAMPLE_RATE });
  const worker = startMixFeedWorker();
  const current: Session = {
    context,
    worker,
    feedLog: lastFeedLog,
    started: undefined,
    host: undefined,
    tap: undefined,
    unwire: undefined,
  };
  current.started = open(current, ready).catch(failure);
  session = current;
}

/** The page's context and, once created, its host; undefined before *Play audio* is clicked. */
export function mixPreviewSession():
  { readonly context: AudioContext; readonly host: MixPreviewHost | undefined } | undefined {
  return session === undefined ? undefined : { context: session.context, host: session.host };
}

/** What the click's open resolved to; undefined before the click. */
export function mixPreviewStarted(): Promise<MixPreviewStarted> | undefined {
  return session?.started;
}

/** Arms *Play audio* to open the session without playing, for a caller that seeks and plays itself. */
export function armMixPreview(plan: EditPlan, transport: MixTransport | undefined): void {
  armed = { transport, play: false, session: false, plan };
}

function hostOf(): MixPreviewHost {
  const host = session?.host;
  if (host === undefined) throw new Error('the mix preview has not started');
  return host;
}

async function isolation(): Promise<MixPreviewIsolation> {
  const worker = session?.worker;
  if (worker === undefined) throw new Error('the mix preview has not started');
  const feeder = new Promise<boolean>((resolve) => {
    const onMessage = (event: MessageEvent<{ type?: unknown; crossOriginIsolated?: unknown }>) => {
      if (event.data.type !== ISOLATION_REPLY) return;
      worker.removeEventListener('message', onMessage);
      resolve(event.data.crossOriginIsolated === true);
    };
    worker.addEventListener('message', onMessage);
  });
  worker.postMessage({ type: ISOLATION_REQUEST });
  return { page: crossOriginIsolated, feeder: await feeder };
}

function tapOf(): Tap {
  const tap = session?.tap;
  if (tap === undefined) throw new Error('the mix preview has no tap yet');
  return tap;
}

async function counters(): Promise<MixPreviewCounters> {
  const host = hostOf();
  const tap = tapOf();
  // Each reply is awaited before the next request goes out, so the tap is read after the first stats and before the second.
  const stats = await host.stats();
  const state = await tap.state();
  const after = await host.stats();
  const { anchor } = stats;
  const contextQuanta =
    anchor === null || state.lastQuantumStart < 0
      ? 0
      : (state.lastQuantumStart - anchor.contextFrame) / state.lastQuantumFrames + 1;
  return {
    stats,
    quantaMixedAfter: after.quantaMixed,
    anchors: host.anchors(),
    contextQuanta,
    contextFrame: state.lastQuantumStart,
  };
}

function pageSource() {
  return createPreparedAudioSource({
    access: createBrowserMediaAccess(),
    appPaths: createBrowserAppPaths(),
  });
}

function armedPlan(): EditPlan {
  if (armed === undefined) throw new Error('the mix preview is not armed');
  return armed.plan;
}

/** The mixer's output for output frames [start, start + frames) of the plan, from the prepared audio read on the page. */
async function referenceMix(
  plan: EditPlan,
  start: number,
  frames: number,
): Promise<{ readonly samples: Float32Array; readonly missing: number }> {
  const feed = createMixFeed(pageSource(), { maxFrames: frames });
  try {
    const filled = await feed.fill(plan, start, frames);
    if (filled.aborted || filled.issues.length > 0) {
      throw new Error(`the page's feed was not whole: ${JSON.stringify(filled)}`);
    }
    const samples = new Float32Array(frames * 2);
    return { samples, missing: createAudioMixer().mix(plan, start, frames, samples, feed) };
  } finally {
    feed.close();
  }
}

async function waitUntil(condition: () => Promise<boolean>, what: string): Promise<void> {
  const until = performance.now() + COMPARE_TIMEOUT_MS;
  while (!(await condition())) {
    if (performance.now() > until) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function compareTap(window: {
  readonly output: number;
  readonly frames: number;
  readonly quantaTolerance: number;
}): Promise<TapComparison> {
  const { output, frames, quantaTolerance } = window;
  const plan = armedPlan();
  const tap = tapOf();
  const reading = await counters();
  const { anchor } = reading.stats;
  if (anchor === null) throw new Error('the processor has mixed nothing since its last seek');
  const nominal = anchor.contextFrame + (output - anchor.position);
  // The context can run quanta the processor is never called for (Chrome's clock jumps at the start of a context),
  // so the window lies `gap` whole quanta after the anchor's mapping; the counters bound the gap.
  const gapLeast = Math.max(0, reading.contextQuanta - reading.quantaMixedAfter - quantaTolerance);
  const gapMost = Math.max(
    gapLeast,
    reading.contextQuanta - reading.stats.quantaMixed + quantaTolerance,
  );
  const first = nominal + gapLeast * QUANTUM_FRAMES;
  const length = frames + (gapMost - gapLeast) * QUANTUM_FRAMES;
  await waitUntil(
    async () => {
      const state = await tap.state();
      return state.lastQuantumStart + state.lastQuantumFrames >= first + length;
    },
    `the context to render frame ${first + length}`,
  );
  const kept = await tap.read(first, length);
  const reference = await referenceMix(plan, output, frames);

  const base = { output, frames, referenceMissing: reference.missing };
  if (!kept.held) {
    const none = { held: false, samples: 0, mismatches: 0, firstMismatch: null, peak: 0 };
    return { ...base, ...none, contextFrame: nominal, gapQuanta: 0 };
  }
  const channels = [kept.left, kept.right];
  const expected = new Uint32Array(reference.samples.buffer);
  // The first gap at which the window equals the mixer's samples bit for bit, else the closest.
  let found = { gap: gapLeast, ...differences(channels, 0, expected, frames) };
  for (let gap = gapLeast + 1; gap <= gapMost && found.mismatches !== 0; gap++) {
    const next = differences(channels, (gap - gapLeast) * QUANTUM_FRAMES, expected, frames);
    if (next.mismatches < found.mismatches) found = { gap, ...next };
  }
  const shift = (found.gap - gapLeast) * QUANTUM_FRAMES;
  let peak = 0;
  for (const channel of channels) {
    for (let frame = 0; frame < frames; frame++) {
      peak = Math.max(peak, Math.abs(channel[shift + frame]!));
    }
  }
  return {
    ...base,
    contextFrame: nominal + found.gap * QUANTUM_FRAMES,
    gapQuanta: found.gap,
    held: true,
    samples: frames * 2,
    mismatches: found.mismatches,
    firstMismatch: found.firstMismatch,
    peak,
  };
}

/** The samples of `channels` from frame `shift` on whose 32 bits differ from `expected` (interleaved), and the index of the first. */
function differences(
  channels: readonly Float32Array[],
  shift: number,
  expected: Uint32Array,
  frames: number,
): { mismatches: number; firstMismatch: number | null } {
  const bits = channels.map(
    (channel) => new Uint32Array(channel.buffer, channel.byteOffset, channel.length),
  );
  let mismatches = 0;
  let firstMismatch: number | null = null;
  for (let frame = 0; frame < frames; frame++) {
    for (const [channel, samples] of bits.entries()) {
      const index = frame * 2 + channel;
      if (samples[shift + frame] !== expected[index]) {
        mismatches += 1;
        firstMismatch ??= index;
      }
    }
  }
  return { mismatches, firstMismatch };
}

let scrubbing: { stopped: boolean; done: Promise<ScrubReport> } | undefined;

// mulberry32, so a spec's scrub is the same sequence of times each run.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function startScrub(duration: number, seed: number): void {
  if (scrubbing !== undefined) throw new Error('the picture is already being scrubbed');
  const random = seeded(seed);
  const state = {
    stopped: false,
    done: Promise.resolve<ScrubReport>({ captures: 0, skipped: 0, milliseconds: 0 }),
  };
  state.done = (async () => {
    const began = performance.now();
    let captures = 0;
    let skipped = 0;
    while (!state.stopped) {
      const hooks = (
        globalThis as { moviemakerPlayground?: { capture?(t: number): Promise<unknown> } }
      ).moviemakerPlayground;
      if (hooks?.capture === undefined) throw new Error('the playground has no capture hook');
      try {
        await hooks.capture(Math.floor(random() * duration));
        captures += 1;
      } catch (error) {
        if (!String(error).includes('capture skipped')) throw error;
        skipped += 1;
      }
    }
    return { captures, skipped, milliseconds: performance.now() - began };
  })();
  scrubbing = state;
}

async function stopScrub(): Promise<ScrubReport> {
  const state = scrubbing;
  if (state === undefined) throw new Error('the picture is not being scrubbed');
  state.stopped = true;
  scrubbing = undefined;
  return state.done;
}

async function measureMixCost(): Promise<MixCost> {
  const plan = armedPlan();
  const frames = Math.ceil((plan.duration * MIX_SAMPLE_RATE) / 1_000_000);
  const feed = createMixFeed(pageSource(), { maxFrames: frames });
  try {
    const filled = await feed.fill(plan, 0, frames);
    if (filled.aborted || filled.issues.length > 0) {
      throw new Error(`the page's feed was not whole: ${JSON.stringify(filled)}`);
    }
    const mixer = createAudioMixer();
    const into = new Float32Array(QUANTUM_FRAMES * 2);
    const quanta = Math.floor(frames / QUANTUM_FRAMES);
    let call = 0;
    const batch = (): void => {
      for (let n = 0; n < COST_BATCH; n++, call++) {
        const missing = mixer.mix(
          plan,
          (call % quanta) * QUANTUM_FRAMES,
          QUANTUM_FRAMES,
          into,
          feed,
        );
        if (missing !== 0) throw new Error(`the mix missed ${missing} frames`);
      }
    };
    // The first call builds the plan's schedule, which the worklet does once per edit.
    batch();
    let total = 0;
    let worst = 0;
    for (let done = 0; done < COST_CALLS; done += COST_BATCH) {
      const began = performance.now();
      batch();
      const took = performance.now() - began;
      total += took;
      worst = Math.max(worst, took);
    }
    return {
      calls: COST_CALLS,
      quantumFrames: QUANTUM_FRAMES,
      meanMicros: (total * 1000) / COST_CALLS,
      worstBatchMeanMicros: (worst * 1000) / COST_BATCH,
    };
  } finally {
    feed.close();
  }
}

export async function closeMixPreview(): Promise<void> {
  const current = session;
  session = undefined;
  armed = undefined;
  if (scrubbing !== undefined) await stopScrub().catch(() => undefined);
  if (current === undefined) return;
  current.unwire?.();
  current.host?.close();
  current.tap?.node.disconnect();
  current.worker.terminate();
  await current.context.close();
}

export function installMixPreviewHook(): void {
  const hook: MixPreviewHook = {
    arm,
    started: () => session?.started ?? Promise.reject(new Error('no click yet')),
    isolation,
    play: () => hostOf().play(),
    pause: () => hostOf().pause(),
    seek: (frame) => hostOf().seek(frame),
    stats: () => hostOf().stats(),
    feedLog: () => ({
      reported: [...lastFeedLog.reported],
      diagnostics: [...lastFeedLog.diagnostics],
      held: [...lastFeedLog.held],
      reopened: [...lastFeedLog.reopened],
    }),
    counters,
    compareTap,
    startScrub,
    stopScrub,
    measureMixCost,
    close: closeMixPreview,
  };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, mixPreview: hook };
}
