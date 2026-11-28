import { asClipId } from '../model/index';
import type { AssetId, ClipId, MusicClip, MusicTrack, Project } from '../model/index';
import type { Micros } from '../timing/index';
import {
  applied,
  assertCurrentVersion,
  failLookup,
  findAsset,
  invalidArgument,
  rejected,
  requireMicros,
} from './guards';
import { fitFades } from './minimum-duration';
import { drawId, usedIds } from './new-id';
import type { CommandContext, CommandResult, Notice } from './types';

function findTrack(project: Project, trackId: string): { track: MusicTrack; index: number } {
  const index = project.music.findIndex((track) => track.id === trackId);
  const track = project.music[index];
  if (track === undefined) return failLookup(project, trackId, 'music track');
  return { track, index };
}

function findMusicClip(
  project: Project,
  clipId: string,
): { clip: MusicClip; trackIndex: number; clipIndex: number } {
  for (const [trackIndex, track] of project.music.entries()) {
    const clipIndex = track.clips.findIndex((clip) => clip.id === clipId);
    const clip = track.clips[clipIndex];
    if (clip !== undefined) return { clip, trackIndex, clipIndex };
  }
  return failLookup(project, clipId, 'music clip');
}

/** The first clip of the track, other than `ignore`, whose timeline interval overlaps `[start, start + length)`; touching is no overlap. */
function overlappingClip(
  track: MusicTrack,
  start: Micros,
  length: Micros,
  ignore?: ClipId,
): MusicClip | undefined {
  // BigInt: an end may lie beyond Number.MAX_SAFE_INTEGER.
  const end = BigInt(start) + BigInt(length);
  return track.clips.find(
    (other) =>
      other.id !== ignore &&
      BigInt(other.start) < end &&
      BigInt(start) < BigInt(other.start) + BigInt(other.out - other.in),
  );
}

function withTrack(project: Project, trackIndex: number, clips: readonly MusicClip[]): Project {
  return {
    ...project,
    music: project.music.map((track, index) =>
      index === trackIndex ? { ...track, clips } : track,
    ),
  };
}

function requireRange(start: Micros, end: Micros): void {
  if (end <= start) invalidArgument(`out (${end}) must be after in (${start})`);
}

/** K9: adds a clip of an audio asset to a music track, with no fades and volume 1. */
export function addMusicClip(
  project: Project,
  args: {
    readonly trackId: string;
    readonly assetId: AssetId;
    readonly start: Micros;
    readonly in: Micros;
    readonly out: Micros;
  },
  context: CommandContext,
): CommandResult {
  assertCurrentVersion(project);
  const { track, index } = findTrack(project, args.trackId);
  const asset = findAsset(project, args.assetId, 'audio');
  const start = requireMicros(args.start, 'start');
  const inPoint = requireMicros(args.in, 'in');
  const outPoint = requireMicros(args.out, 'out');
  requireRange(inPoint, outPoint);

  if (outPoint > asset.metadata.duration) {
    return rejected({ code: 'beyond-source', sourceDuration: asset.metadata.duration });
  }
  const other = overlappingClip(track, start, outPoint - inPoint);
  if (other !== undefined) return rejected({ code: 'music-overlap', otherClipId: other.id });

  const id = asClipId(drawId(usedIds(project), context.newId));
  const clip: MusicClip = {
    id,
    assetId: args.assetId,
    in: inPoint,
    out: outPoint,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    start,
  };
  return applied(withTrack(project, index, [...track.clips, clip]), [], [id]);
}

/** K9: changes a music clip's start on its track. */
export function moveMusicClip(
  project: Project,
  args: { readonly clipId: ClipId; readonly start: Micros },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, trackIndex, clipIndex } = findMusicClip(project, args.clipId);
  const start = requireMicros(args.start, 'start');
  if (start === clip.start) return applied(project);

  const track = project.music[trackIndex] as MusicTrack;
  const other = overlappingClip(track, start, clip.out - clip.in, clip.id);
  if (other !== undefined) return rejected({ code: 'music-overlap', otherClipId: other.id });

  const clips = track.clips.map((existing, position) =>
    position === clipIndex ? { ...clip, start } : existing,
  );
  return applied(withTrack(project, trackIndex, clips));
}

/** K9: trims a music clip's source range; `start` moves by the change of `in`, so the audio that remains stays in place. */
export function trimMusicClip(
  project: Project,
  args: { readonly clipId: ClipId; readonly in: Micros; readonly out: Micros },
): CommandResult {
  assertCurrentVersion(project);
  const { clip, trackIndex, clipIndex } = findMusicClip(project, args.clipId);
  const inPoint = requireMicros(args.in, 'in');
  const outPoint = requireMicros(args.out, 'out');
  requireRange(inPoint, outPoint);

  const asset = findAsset(project, clip.assetId, 'audio');
  if (outPoint > asset.metadata.duration) {
    return rejected({ code: 'beyond-source', sourceDuration: asset.metadata.duration });
  }
  if (inPoint === clip.in && outPoint === clip.out) return applied(project);

  const newStart = BigInt(clip.start) + BigInt(inPoint) - BigInt(clip.in);
  if (newStart < 0n)
    return rejected({ code: 'before-timeline-start', minimumIn: clip.in - clip.start });
  if (newStart > BigInt(Number.MAX_SAFE_INTEGER)) {
    invalidArgument(`the trimmed clip would start beyond ${Number.MAX_SAFE_INTEGER} µs`);
  }
  const start = Number(newStart);

  const track = project.music[trackIndex] as MusicTrack;
  const other = overlappingClip(track, start, outPoint - inPoint, clip.id);
  if (other !== undefined) return rejected({ code: 'music-overlap', otherClipId: other.id });

  const trimmed = fitFades({ ...clip, in: inPoint, out: outPoint, start }, outPoint - inPoint);
  const notices: Notice[] =
    trimmed.fadeIn === clip.fadeIn && trimmed.fadeOut === clip.fadeOut
      ? []
      : [
          {
            code: 'fades-shortened',
            severity: 'info',
            clipId: clip.id,
            fadeIn: trimmed.fadeIn,
            fadeOut: trimmed.fadeOut,
          },
        ];
  const clips = track.clips.map((existing, position) =>
    position === clipIndex ? trimmed : existing,
  );
  return applied(withTrack(project, trackIndex, clips), notices);
}
