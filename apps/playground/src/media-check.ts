import type { VideoMetadata } from '@moviemaker/core';
import { checkVideoDecode, probeMediaCapabilities } from '@moviemaker/media';
import type { CodecSupport, MediaCapabilities } from '@moviemaker/media';
import { createBrowserAppPaths } from '@moviemaker/platform/browser';

import { refusedVideoDiagnostics } from './capability-profile';
import { runProbe } from './media-check-shared';
import type { ProbeOutcome, ProbeReply, ProbeRequest } from './media-check-shared';
import { MEDIA_PLAN_TABLE, buildMediaPlan } from './media-plan';
import type { StoredMedia } from './media-plan';
import { setMediaPlan } from './media-plan-store';
import { askMediaCapabilities } from './media-source-report';
import { measureAudio } from './media-fixtures/audio-measure';
import type { AudioMeasurement } from './media-fixtures/audio-measure';
import { checkVideoTurn } from './media-fixtures/rotation-check';
import type { TurnReport } from './media-fixtures/rotation-check';

export type ProbeWhere = 'page' | 'worker';

/** What the Chrome specs call on the page. */
export interface MediaHook {
  /** Writes the bytes, then `paddedTo - bytes.length` more of the padding pattern, to the data store; resolves the location. */
  storeMedia(name: string, base64: string, paddedTo?: number): Promise<string>;
  probeMedia(request: ProbeRequest, where: ProbeWhere): Promise<ProbeOutcome>;
  checkVideoTurn(base64: string, rotation: number): Promise<TurnReport>;
  /** What `AudioSampleSink` decodes from an MP4's primary audio track: timestamps, chunk sizes, duration, and the tone's onset. */
  measureAudio(base64: string): Promise<AudioMeasurement>;
  /** Whether Chrome says it can decode `codec` at this size. */
  canDecode(codec: string, width: number, height: number): Promise<boolean>;
  /** The media capabilities gathered on the page, to compare with the engine worker's. */
  probeCapabilities(): Promise<MediaCapabilities>;
  /** The media capabilities the engine worker gathers in its own thread, asked again now. */
  probeEngineWorkerCapabilities(): Promise<MediaCapabilities>;
  /** What `media` says of one video's own codec and size. */
  checkVideoDecode(
    video: Pick<VideoMetadata, 'videoCodec' | 'width' | 'height'>,
  ): Promise<CodecSupport>;
  /** Probes the stored fixture media (name to location), makes the plan, and offers it as the fixture `media-plan`. */
  loadMediaPlan(locations: Readonly<Record<string, string>>): Promise<MediaPlanSummary>;
}

export interface MediaPlanSummary {
  readonly duration: number;
  readonly segments: number;
  readonly diagnostics: readonly string[];
}

const store = () => createBrowserAppPaths().store('data');

const fromBase64 = (base64: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));

/** Byte `index` of the padding after a file's own bytes; the specs restate this formula. */
const paddingByte = (index: number): number => (index * 31 + (index >>> 13)) & 0xff;

async function storeMedia(name: string, base64: string, paddedTo?: number): Promise<string> {
  const bytes = fromBase64(base64);
  const length = Math.max(bytes.length, paddedTo ?? 0);
  const padded = new Uint8Array(length);
  padded.set(bytes);
  for (let index = bytes.length; index < length; index += 1) padded[index] = paddingByte(index);

  const target = store();
  const writer = await target.create(name);
  if (!writer.ok) throw new Error(`create ${name}: ${writer.failure.code}`);
  const written = await writer.value.write(0, padded);
  if (!written.ok) throw new Error(`write ${name}: ${written.failure.code}`);
  const closed = await writer.value.close();
  if (!closed.ok) throw new Error(`close ${name}: ${closed.failure.code}`);
  return target.location(name);
}

function probeInWorker(request: ProbeRequest): Promise<ProbeOutcome> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./media-check.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('message', (event: MessageEvent<ProbeReply>) => {
      worker.terminate();
      if ('error' in event.data) reject(new Error(`the probe worker failed: ${event.data.error}`));
      else resolve(event.data.outcome);
    });
    worker.addEventListener('error', (event) => {
      worker.terminate();
      reject(new Error(`the probe worker failed to run: ${event.message}`));
    });
    worker.postMessage(request);
  });
}

async function canDecode(codec: string, width: number, height: number): Promise<boolean> {
  if (typeof VideoDecoder === 'undefined') return false;
  const support = await VideoDecoder.isConfigSupported({
    codec,
    codedWidth: width,
    codedHeight: height,
  });
  return support.supported === true;
}

async function loadMediaPlan(
  locations: Readonly<Record<string, string>>,
): Promise<MediaPlanSummary> {
  const stored: StoredMedia[] = [];
  for (const { asset } of MEDIA_PLAN_TABLE) {
    const location = locations[asset];
    if (location === undefined) throw new Error(`no stored location for ${asset}`);
    const { result } = await runProbe({ location, abort: 'none' });
    if (!result.ok) throw new Error(`probe ${asset}: ${result.failure.code}`);
    stored.push({ name: asset, location, probed: result.value });
  }
  const plan = buildMediaPlan(stored);
  const refused = await refusedVideoDiagnostics(stored, plan, checkVideoDecode);
  setMediaPlan(plan, refused);
  return {
    duration: plan.duration,
    segments: plan.visual.length,
    diagnostics: [...plan.diagnostics.map((diagnostic) => diagnostic.code), ...refused],
  };
}

export function installMediaHook(): void {
  const host = globalThis as { moviemakerPlayground?: object };
  const media: MediaHook = {
    storeMedia,
    probeMedia: (request, where) => (where === 'page' ? runProbe(request) : probeInWorker(request)),
    checkVideoTurn: (base64, rotation) => checkVideoTurn(fromBase64(base64), rotation),
    measureAudio: (base64) => measureAudio(new Blob([fromBase64(base64)], { type: 'video/mp4' })),
    canDecode,
    probeCapabilities: () => probeMediaCapabilities(),
    probeEngineWorkerCapabilities: () => askMediaCapabilities(),
    checkVideoDecode: (video) => checkVideoDecode(video),
    loadMediaPlan,
  };
  host.moviemakerPlayground = { ...host.moviemakerPlayground, media };
}
