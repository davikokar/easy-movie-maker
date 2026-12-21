import {
  addAssets,
  addClips,
  asAssetId,
  asClipId,
  createCompiler,
  setTransition,
} from '@moviemaker/core';
import type {
  AssetPlatform,
  CommandApplied,
  CommandResult,
  EditPlan,
  Micros,
  NewAsset,
  NewVisualClip,
} from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';
import type { ProbedAsset } from '@moviemaker/media';

import { emptyProject } from './fixtures';

export const MEDIA_PLAN_NAME = 'media-plan';

const CROSSFADE = 'transition.blend.crossfade@1';

/** What a browser says about the system it runs on: `navigator`, or `navigator.userAgentData` (Chromium) in `userAgentData`. */
export interface SystemHints {
  readonly userAgentData?: { readonly platform?: string };
  readonly platform?: string;
  readonly userAgent?: string;
}

// Schema version 1 has no key for a browser, so a location goes under the key of the system it runs on (Q5.7 (a)).
// The first hint that says anything decides. Android is tested before Linux, whose name its user agent
// carries, and macOS before Windows, since `darwin` holds `win`. A system with no key, or hints that say
// nothing, count as Linux, the family the unlisted systems belong to.
export function assetPlatformOf(hints: SystemHints): AssetPlatform {
  const said = [hints.userAgentData?.platform, hints.platform, hints.userAgent].find(
    (text) => text !== undefined && text !== '',
  );
  const system = (said ?? '').toLowerCase();
  if (system.includes('android')) return 'android';
  if (system.includes('mac') || system.includes('darwin')) return 'macos';
  if (system.includes('win')) return 'windows';
  return 'linux';
}

/** The key of the system this page or worker runs on. */
export const RUNNING_ASSET_PLATFORM: AssetPlatform = assetPlatformOf(
  typeof navigator === 'undefined' ? {} : (navigator as SystemHints),
);

interface PlanEntry {
  /** The fixture media's name; the asset's file name. */
  readonly asset: string;
  /** A photo clip's length; a video clip plays its whole file. */
  readonly duration?: Micros;
  /** A crossfade from the clip before into this one. */
  readonly crossfade?: Micros;
}

export const MEDIA_PLAN_TABLE: readonly PlanEntry[] = [
  { asset: 'photo-orientation-6', duration: 2_000_000 },
  { asset: 'video-h264-aac', crossfade: 500_000 },
  { asset: 'video-rotated-90' },
  { asset: 'photo-png', duration: 1_000_000 },
];

/** A fixture media file stored in the data store, and what probing it found. */
export interface StoredMedia {
  readonly name: string;
  readonly location: string;
  readonly probed: ProbedAsset;
}

function applied(result: CommandResult): CommandApplied {
  if (!result.ok) {
    throw new Error(`a command of the media plan was rejected: ${result.rejection.code}`);
  }
  return result;
}

/** The plan of the fixture media: assets resolve to their locations under `assetPlatform`, read through `media`. */
export function buildMediaPlan(
  stored: readonly StoredMedia[],
  assetPlatform: AssetPlatform = RUNNING_ASSET_PLATFORM,
): EditPlan {
  const byName = new Map(stored.map((media) => [media.name, media]));
  const find = (name: string): StoredMedia => {
    const media = byName.get(name);
    if (media === undefined) throw new Error(`the media plan needs ${name}`);
    return media;
  };
  let nextId = 0;
  const context = { newId: () => `media-plan-${(nextId += 1)}` };

  const newAssets: NewAsset[] = MEDIA_PLAN_TABLE.map(({ asset }) => {
    const { probed, location } = find(asset);
    return {
      ...probed.media,
      fingerprint: probed.fingerprint,
      fileName: asset,
      locations: { [assetPlatform]: location },
    };
  });
  const withAssets = applied(
    addAssets(emptyProject(MEDIA_PLAN_NAME, { w: 16, h: 9 }, 'black'), newAssets, context),
  );

  const newClips = MEDIA_PLAN_TABLE.map(({ asset, duration }, index): NewVisualClip => {
    const assetId = asAssetId(withAssets.created[index] ?? '');
    return find(asset).probed.media.kind === 'photo'
      ? { kind: 'photo', assetId, ...(duration === undefined ? {} : { duration }) }
      : { kind: 'video', assetId };
  });
  const withClips = applied(addClips(withAssets.project, { at: 0, clips: newClips }, context));

  let project = withClips.project;
  MEDIA_PLAN_TABLE.forEach(({ crossfade }, index) => {
    const clipId = withClips.created[index];
    if (crossfade === undefined || clipId === undefined) return;
    const transition = { id: CROSSFADE, duration: crossfade };
    project = applied(setTransition(project, { clipId: asClipId(clipId), transition })).project;
  });

  const compile = createCompiler({
    resolveAsset: (asset) => {
      const source = asset.locations[assetPlatform];
      return source === undefined ? undefined : { variant: 'original', source };
    },
    isKnownPreset,
  });
  return compile(project, 'preview');
}
