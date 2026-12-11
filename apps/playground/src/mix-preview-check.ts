import { MIX_SAMPLE_RATE, createMixPreviewHost } from '@moviemaker/audio';
import type {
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
  Project,
} from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import { emptyProject } from './fixtures';
import { runProbe } from './media-check-shared';
import { ISOLATION_REPLY, ISOLATION_REQUEST } from './mix-preview-shared';
import workletUrl from './mix.worklet.ts?worker&url';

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
    }
  | { readonly ok: false; readonly failure: { readonly code: string; readonly message: string } };

export interface MixPreviewIsolation {
  readonly page: boolean;
  readonly feeder: boolean;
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
  /** Closes the host, the feeding worker, and the context. */
  close(): Promise<void>;
}

interface Armed {
  readonly request: MixPreviewArm;
  readonly plan: EditPlan;
}

interface Session {
  readonly context: AudioContext;
  readonly worker: Worker;
  started: Promise<MixPreviewStarted> | undefined;
  host: MixPreviewHost | undefined;
}

let armed: Armed | undefined;
let session: Session | undefined;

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
  return { ...media, fingerprint, fileName: name, locations: { windows: location } };
}

function compilePlan(project: Project, locations: MixPreviewArm['locations']): EditPlan {
  const compile = createCompiler({
    resolveAsset: (asset: Asset) => {
      const source = asset.kind === 'photo' ? undefined : locations[asset.fileName];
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

async function tonePlan(locations: MixPreviewArm['locations']): Promise<EditPlan> {
  const tone = await probeStored(TONE_FIXTURE, locations);
  const backdrop: NewAsset = {
    kind: 'photo',
    fingerprint: `fp1-1000-${'0'.repeat(64)}`,
    fileName: BACKDROP,
    locations: {},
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
      clips: track.clips.map((clip) => ({ ...clip, fadeIn: MEDIUM_FADE, fadeOut: MEDIUM_FADE })),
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

async function arm(request: MixPreviewArm): Promise<MixPreviewArmed> {
  const plan =
    request.plan === 'tone'
      ? await tonePlan(request.locations)
      : await crossfadePlan(request.locations);
  armed = { request, plan };
  return {
    duration: plan.duration,
    fingerprints: [...new Set(plan.audio.map((segment) => segment.fingerprint))],
  };
}

function failure(error: unknown): MixPreviewStarted {
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return { ok: false, failure: { code: 'hook-error', message } };
}

async function open(current: Session, ready: Armed): Promise<MixPreviewStarted> {
  const { context, worker } = current;
  const stateOnCreation = context.state;
  const { transport } = ready.request;
  const created = await createMixPreviewHost({
    context,
    workletUrl,
    feeder: worker,
    ...(transport === undefined ? {} : { transport }),
  });
  if (!created.ok) return created;
  current.host = created.value;
  created.value.setPlan(ready.plan);
  const played = await created.value.play();
  if (!played.ok) return played;
  return {
    ok: true,
    transport: created.value.transport,
    sampleRate: context.sampleRate,
    stateOnCreation,
    stateAfterPlay: context.state,
  };
}

/** The *Play audio* button's click: the context is created inside the click, a user gesture. */
export function startMixPreview(): void {
  const ready = armed;
  if (ready === undefined || session !== undefined) return;
  const context = new AudioContext({ sampleRate: MIX_SAMPLE_RATE });
  const worker = new Worker(new URL('./mix-feed.worker.ts', import.meta.url), { type: 'module' });
  const current: Session = { context, worker, started: undefined, host: undefined };
  current.started = open(current, ready).catch(failure);
  session = current;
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

async function close(): Promise<void> {
  const current = session;
  session = undefined;
  armed = undefined;
  if (current === undefined) return;
  current.host?.close();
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
    close,
  };
  const host = globalThis as { moviemakerPlayground?: object };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, mixPreview: hook };
}
