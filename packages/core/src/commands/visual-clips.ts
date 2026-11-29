import { asClipId } from '../model/index';
import type { ClipId, PhotoClip, Project, VideoClip, VisualClip } from '../model/index';
import { ProjectModelError } from '../project-file/index';
import { MINIMUM_CLIP_MARGIN } from '../timing/index';
import type { Micros } from '../timing/index';
import {
  applied,
  assertCurrentVersion,
  findAsset,
  findVisualClip,
  rejected,
  replaceClip,
  requireDistinct,
  requireIndex,
  requireMicros,
  videoDuration,
  wrongKind,
} from './guards';
import { drawId, usedIds } from './new-id';
import { settledResult } from './settle';
import type { CommandContext, CommandResult, NewVisualClip } from './types';

/** Phase 6 Q6.7, specification §3. */
export const DEFAULT_PHOTO_DURATION: Micros = 5_000_000;

type Resolved =
  | { readonly kind: 'photo'; readonly assetId: PhotoClip['assetId']; readonly duration: Micros }
  | {
      readonly kind: 'video';
      readonly assetId: VideoClip['assetId'];
      readonly duration: Micros;
      readonly audioEnabled: boolean;
    };

function resolveNewClip(project: Project, spec: NewVisualClip, index: number): Resolved {
  if (spec.kind === 'photo') {
    findAsset(project, spec.assetId, 'photo');
    const duration =
      spec.duration === undefined
        ? DEFAULT_PHOTO_DURATION
        : requireMicros(spec.duration, `clips[${index}].duration`);
    return { kind: 'photo', assetId: spec.assetId, duration };
  }
  const asset = findAsset(project, spec.assetId, 'video');
  return {
    kind: 'video',
    assetId: spec.assetId,
    duration: asset.metadata.duration,
    audioEnabled: asset.metadata.audio !== undefined,
  };
}

function buildClip(resolved: Resolved, id: ClipId): VisualClip {
  if (resolved.kind === 'photo') {
    return {
      kind: 'photo',
      id,
      assetId: resolved.assetId,
      duration: resolved.duration,
      rotation: 0,
      effects: [],
    };
  }
  return {
    kind: 'video',
    id,
    assetId: resolved.assetId,
    in: 0,
    out: resolved.duration,
    speed: 1,
    pitch: 'preserve',
    audioEnabled: resolved.audioEnabled,
    volume: 1,
    audioFadeIn: 'none',
    audioFadeOut: 'none',
    rotation: 0,
    effects: [],
  };
}

/** K2: inserts new clips, in order, at index `at`. */
export function addClips(
  project: Project,
  args: { readonly at: number; readonly clips: readonly NewVisualClip[] },
  context: CommandContext,
): CommandResult {
  assertCurrentVersion(project);
  const at = requireIndex(args.at, project.sequence.length, 'at');
  if (args.clips.length === 0) return applied(project);

  const resolved = args.clips.map((spec, index) => resolveNewClip(project, spec, index));
  if (resolved.some((clip) => clip.duration < MINIMUM_CLIP_MARGIN)) {
    return rejected({ code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN });
  }

  const used = usedIds(project);
  const added = resolved.map((clip) => buildClip(clip, asClipId(drawId(used, context.newId))));
  const sequence = [...project.sequence.slice(0, at), ...added, ...project.sequence.slice(at)];
  return settledResult(
    project,
    { ...project, sequence },
    added.map((clip) => clip.id),
  );
}

/** K3: removes the clips and their own transitions. */
export function removeClips(
  project: Project,
  args: { readonly clipIds: readonly ClipId[] },
): CommandResult {
  assertCurrentVersion(project);
  requireDistinct(args.clipIds, 'clipIds');
  args.clipIds.forEach((clipId) => findVisualClip(project, clipId));
  if (args.clipIds.length === 0) return applied(project);

  const removed = new Set<string>(args.clipIds);
  const sequence = project.sequence.filter((clip) => !removed.has(clip.id));
  return settledResult(project, { ...project, sequence });
}

/** K4: moves the clips, in their sequence order, so that the first lands at index `to` of the sequence without them. */
export function reorderClips(
  project: Project,
  args: { readonly clipIds: readonly ClipId[]; readonly to: number },
): CommandResult {
  assertCurrentVersion(project);
  requireDistinct(args.clipIds, 'clipIds');
  args.clipIds.forEach((clipId) => findVisualClip(project, clipId));
  const moving = new Set<string>(args.clipIds);
  const rest = project.sequence.filter((clip) => !moving.has(clip.id));
  const to = requireIndex(args.to, rest.length, 'to');
  if (args.clipIds.length === 0) return applied(project);

  const moved = project.sequence.filter((clip) => moving.has(clip.id));

  const sequence = [...rest.slice(0, to), ...moved, ...rest.slice(to)];
  if (sequence.every((clip, index) => clip === project.sequence[index])) return applied(project);
  return settledResult(project, { ...project, sequence });
}

/** K5: a video clip's source range. */
export function trimClip(
  project: Project,
  args: { readonly clipId: ClipId; readonly in: Micros; readonly out: Micros },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, index } = findVisualClip(project, args.clipId);
  if (clip.kind !== 'video') return wrongKind(clip.id, 'a video clip');
  const start = requireMicros(args.in, 'in');
  const end = requireMicros(args.out, 'out');
  if (end <= start) {
    throw new ProjectModelError('invalid-argument', `out (${end}) must be after in (${start})`);
  }

  const asset = findAsset(project, clip.assetId, 'video');
  if (end > asset.metadata.duration) {
    return rejected({ code: 'beyond-source', sourceDuration: asset.metadata.duration });
  }
  const duration = videoDuration({ in: start, out: end, speed: clip.speed });
  if (duration === undefined) {
    return rejected({ code: 'sequence-too-long', maximum: Number.MAX_SAFE_INTEGER });
  }
  if (duration < MINIMUM_CLIP_MARGIN) {
    return rejected({ code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN });
  }
  if (start === clip.in && end === clip.out) return applied(project);

  return settledResult(project, replaceClip(project, index, { ...clip, in: start, out: end }));
}

/** K6: a photo or text clip's duration. */
export function setClipDuration(
  project: Project,
  args: { readonly clipId: ClipId; readonly duration: Micros },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, index } = findVisualClip(project, args.clipId);
  if (clip.kind === 'video') return wrongKind(clip.id, 'a photo or text clip');
  const duration = requireMicros(args.duration, 'duration');
  if (duration < MINIMUM_CLIP_MARGIN) {
    return rejected({ code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN });
  }
  if (duration === clip.duration) return applied(project);

  return settledResult(project, replaceClip(project, index, { ...clip, duration }));
}
