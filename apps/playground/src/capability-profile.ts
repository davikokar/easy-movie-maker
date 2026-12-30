import type { EditPlan, VideoMetadata } from '@moviemaker/core';
import type { WorkerMessage } from '@moviemaker/engine';
import type { CodecSupport, MediaCapabilities } from '@moviemaker/media';
import type { BrowserSupport } from '@moviemaker/platform/browser';

import type { StoredMedia } from './media-plan';

export interface RendererCapabilities {
  readonly webgl2: boolean;
  readonly maxTextureSize: number;
  readonly renderer: string;
}

export interface DeviceCapabilities {
  readonly hardwareConcurrency: number;
  readonly deviceMemoryGiB: number | null;
  readonly crossOriginIsolated: boolean;
}

/** Plain data: each part is gathered by the package that owns it, and only the app sees all of them. */
export interface CapabilityProfile {
  readonly renderer: RendererCapabilities;
  readonly media: MediaCapabilities;
  readonly platform: BrowserSupport;
  readonly device: DeviceCapabilities;
}

export const VIDEO_CODEC_UNSUPPORTED = 'video-codec-unsupported';

/** The engine's own limit, from its `ready` message; a missing WebGL 2 context gives no limit at all. */
export function rendererFromMessage(message: WorkerMessage): RendererCapabilities | undefined {
  if (message.type === 'ready') {
    return { webgl2: true, maxTextureSize: message.maxTextureSize, renderer: message.renderer };
  }
  if (message.type === 'diagnostic' && message.diagnostic.code === 'webgl2-unavailable') {
    return { webgl2: false, maxTextureSize: 0, renderer: '' };
  }
  return undefined;
}

/** `scope` is the global object, replaceable in tests. */
export function readDevice(scope: object = globalThis): DeviceCapabilities {
  const { navigator, crossOriginIsolated } = scope as {
    navigator?: { hardwareConcurrency?: unknown; deviceMemory?: unknown };
    crossOriginIsolated?: unknown;
  };
  const cores = navigator?.hardwareConcurrency;
  const memory = navigator?.deviceMemory;
  return {
    hardwareConcurrency: typeof cores === 'number' ? cores : 0,
    deviceMemoryGiB: typeof memory === 'number' ? memory : null,
    crossOriginIsolated: crossOriginIsolated === true,
  };
}

/** Copies the parts into one structured-cloneable value, so a later change to a part cannot alter it. */
export function composeCapabilityProfile(parts: CapabilityProfile): CapabilityProfile {
  return structuredClone({
    renderer: parts.renderer,
    media: parts.media,
    platform: parts.platform,
    device: parts.device,
  });
}

/**
 * The profile with the fresh answers, check by check, matched by ID; an `unknown` never replaces a real answer,
 * and every other part is kept. `undefined` when no answer changed, so the caller has nothing to write.
 */
export function refreshCapabilityProfile(
  profile: CapabilityProfile,
  fresh: MediaCapabilities,
): CapabilityProfile | undefined {
  const answers = new Map(fresh.checks.map(({ check, support }) => [check.id, support]));
  let changed = false;
  const checks = profile.media.checks.map((entry) => {
    const support = answers.get(entry.check.id);
    if (support === undefined || support === 'unknown' || support === entry.support) return entry;
    changed = true;
    return { check: entry.check, support };
  });
  return changed ? { ...profile, media: { ...profile.media, checks } } : undefined;
}

export function summarizeCapabilityProfile(profile: CapabilityProfile): string {
  const { renderer, media, platform } = profile;
  const missing = platform.missing.length === 0 ? 'none' : platform.missing.join(', ');
  return `WebGL 2 ${renderer.webgl2 ? 'yes' : 'no'}, texture ${renderer.maxTextureSize} px, ${media.maxDecoders} decoders, browser APIs missing: ${missing}`;
}

export interface CapabilityProfileSource {
  /** Resolves once, when both parts have been given, and is the value the session hands to the store. */
  readonly profile: Promise<CapabilityProfile>;
  /** The first part given counts; later ones change nothing. */
  setRenderer(part: RendererCapabilities): void;
  setMedia(part: MediaCapabilities): void;
}

export interface CapabilityProfileSourceOptions {
  readonly platform: () => BrowserSupport;
  readonly device?: () => DeviceCapabilities;
  readonly log?: (message: string, profile: CapabilityProfile) => void;
}

/** Composes the profile once from the parts the page gathers, and logs it once. */
export function createCapabilityProfileSource(
  options: CapabilityProfileSourceOptions,
): CapabilityProfileSource {
  const { platform, device = readDevice, log = console.info } = options;
  let renderer: RendererCapabilities | undefined;
  let media: MediaCapabilities | undefined;
  let composed = false;
  let resolveProfile: (profile: CapabilityProfile) => void = () => undefined;
  const profile = new Promise<CapabilityProfile>((resolve) => {
    resolveProfile = resolve;
  });

  function compose(): void {
    if (composed || renderer === undefined || media === undefined) return;
    composed = true;
    const result = composeCapabilityProfile({
      renderer,
      media,
      platform: platform(),
      device: device(),
    });
    log('capability profile', result);
    resolveProfile(result);
  }

  return {
    profile,
    setRenderer(part) {
      renderer ??= part;
      compose();
    },
    setMedia(part) {
      media ??= part;
      compose();
    },
  };
}

/** `video-codec-unsupported <assetId>` for each probed video the browser says it cannot decode; `unknown` is not a refusal. */
export async function refusedVideoDiagnostics(
  stored: readonly StoredMedia[],
  plan: EditPlan,
  check: (video: VideoMetadata) => Promise<CodecSupport>,
): Promise<string[]> {
  const assetBySource = new Map<string, string>();
  for (const segment of plan.visual) {
    for (const layer of [segment.layer, segment.transition?.outgoing]) {
      if (layer?.kind === 'video') assetBySource.set(layer.media.source, layer.assetId);
    }
  }

  const answers = await Promise.all(
    stored.map(async ({ name, location, probed }) =>
      probed.media.kind === 'video' && (await check(probed.media.metadata)) === 'unsupported'
        ? `${VIDEO_CODEC_UNSUPPORTED} ${assetBySource.get(location) ?? name}`
        : undefined,
    ),
  );
  return answers.filter((answer) => answer !== undefined);
}
