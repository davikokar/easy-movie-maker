import {
  addAssets,
  addClips,
  addMusicClip,
  asAssetId,
  asClipId,
  setPanZoom,
  setTransition,
  trimClip,
} from '@moviemaker/core';
import type {
  Asset,
  CommandApplied,
  CommandResult,
  NewAsset,
  NewVisualClip,
  PhotoAsset,
  Project,
} from '@moviemaker/core';
import { resolvePanZoom } from '@moviemaker/engine/catalog';

import { emptyProject } from './fixtures';
import type { ProbeStored } from './playback-projects';

// This file imports no `?worker&url` module, no React, and nothing of `media-fixtures/`, so a Node test loads it.

export const EXPORT_TONE_FIXTURE = 'audio-aac-stereo-20s';
export const EXPORT_VIDEO_FIXTURE = 'video-h264-aac';
export const EXPORT_FIRST_PHOTO_FIXTURE = 'photo-orientation-1';
export const EXPORT_SECOND_PHOTO_FIXTURE = 'photo-no-exif';

/** The names `arm('long')` stores its own pictures under (made by `media-fixtures/export-media.ts`). */
export const EXPORT_LONG_VIDEO = 'export-long-video';
export const EXPORT_LONG_PHOTO_COUNT = 24;
export const exportLongPhotoName = (index: number): string =>
  `export-long-photo-${String(index + 1).padStart(2, '0')}`;

/** 'full': 3 s with a photo (Pan & Zoom), a crossfade, a video with sound, and music from 0.5 s; 'silent': 1 s, two photos, no sound; 'tall': 'silent' at 9:16; 'long': 1080p video and 24 photos, repeated. */
export type ExportProjectName = 'full' | 'silent' | 'tall' | 'long';
export type ExportProjectProblem = 'no-location' | 'deleted' | 'changed' | 'unknown-preset';

export interface ExportProjectOptions {
  readonly probe: ProbeStored;
  /** 'full' (up to 3) and 'silent' only: the movie's length, by its last clip; default 3 and 1. */
  readonly seconds?: number;
  /** 'long' only, a whole number; default 10. */
  readonly minutes?: number;
  /** Something wrong with the first clip's asset, or with the first transition. */
  readonly problem?: ExportProjectProblem;
  /** The place of the copy that 'deleted' names. */
  readonly deletedLocation?: string;
}

export const EXPORT_UNKNOWN_TRANSITION = 'transition.blend.unknown@1';

const SECOND = 1_000_000;
const CROSSFADE = 'transition.blend.crossfade@1';
const ZOOM_IN_CENTER = 'panzoom.zoom-in.center@1';
const FULL_PHOTO_LENGTH = 1_500_000;
const FULL_CROSSFADE = SECOND / 2;
const FULL_MUSIC_START = SECOND / 2;
const SILENT_FIRST_LENGTH = 750_000;
const SILENT_CROSSFADE = SECOND / 2;
const LONG_PHOTO_LENGTH = 3 * SECOND;
const LONG_VIDEO_LENGTH = 9 * SECOND;
const LONG_CROSSFADE = SECOND;
const LONG_DEFAULT_MINUTES = 10;
const TONE_LENGTH = 20 * SECOND;

function applied(result: CommandResult, what: string): CommandApplied {
  if (!result.ok) throw new Error(`${what} was rejected: ${result.rejection.code}`);
  return result;
}

function newIds(prefix: string) {
  let next = 0;
  return { newId: () => `${prefix}-${(next += 1)}` };
}

function photoPanZoom(asset: PhotoAsset, project: Project) {
  const { width, height, orientation } = asset.metadata;
  const turned = orientation >= 5;
  const size = turned ? { width: height, height: width } : { width, height };
  const rectangles = resolvePanZoom(
    ZOOM_IN_CENTER,
    size,
    project.canvas.aspect,
    project.defaultFit,
  );
  if (rectangles === undefined) throw new Error(`the catalog does not know ${ZOOM_IN_CENTER}`);
  return { presetId: ZOOM_IN_CENTER, ...rectangles };
}

function withPanZoom(project: Project, clipId: string): Project {
  const clip = project.sequence.find((candidate) => candidate.id === clipId);
  const asset =
    clip !== undefined && clip.kind === 'photo' ? project.assets[clip.assetId] : undefined;
  if (asset === undefined || asset.kind !== 'photo') {
    throw new Error(`clip ${clipId} is not a photo of the project`);
  }
  return applied(
    setPanZoom(project, { clipId: asClipId(clipId), panZoom: photoPanZoom(asset, project) }),
    'Pan & Zoom',
  ).project;
}

function videoLength(asset: NewAsset, wanted: number): number {
  if (asset.kind !== 'video' || wanted > asset.metadata.duration) {
    throw new Error(`the video is shorter than the ${wanted} µs asked of it`);
  }
  return wanted;
}

async function fullProject(options: ExportProjectOptions): Promise<Project> {
  const seconds = options.seconds ?? 3;
  const photo = await options.probe(EXPORT_FIRST_PHOTO_FIXTURE);
  const video = await options.probe(EXPORT_VIDEO_FIXTURE);
  const tone = await options.probe(EXPORT_TONE_FIXTURE);
  const total = Math.round(seconds * SECOND);
  const videoOut = videoLength(video, total - FULL_PHOTO_LENGTH + FULL_CROSSFADE);
  const context = newIds('full');
  const withAssets = applied(
    addAssets(emptyProject('export-full', { w: 16, h: 9 }, 'black'), [photo, video, tone], context),
    'adding the assets',
  );
  const [photoId, videoId, toneId] = withAssets.created;
  if (photoId === undefined || videoId === undefined || toneId === undefined) {
    throw new Error('the assets were not created');
  }
  const withClips = applied(
    addClips(
      withAssets.project,
      {
        at: 0,
        clips: [
          { kind: 'photo', assetId: asAssetId(photoId), duration: FULL_PHOTO_LENGTH },
          { kind: 'video', assetId: asAssetId(videoId) },
        ],
      },
      context,
    ),
    'adding the clips',
  );
  const [photoClip, videoClip] = withClips.created;
  if (photoClip === undefined || videoClip === undefined) throw new Error('no clips were created');
  const trimmed = applied(
    trimClip(withClips.project, { clipId: asClipId(videoClip), in: 0, out: videoOut }),
    'trimming the video',
  );
  const crossfaded = applied(
    setTransition(trimmed.project, {
      clipId: asClipId(videoClip),
      transition: { id: CROSSFADE, duration: FULL_CROSSFADE },
    }),
    'the crossfade',
  );
  const withMusic = applied(
    addMusicClip(
      crossfaded.project,
      {
        trackId: 'music-1',
        assetId: asAssetId(toneId),
        start: FULL_MUSIC_START,
        in: 0,
        out: total - FULL_MUSIC_START,
      },
      context,
    ),
    'adding the music',
  );
  return withPanZoom(withMusic.project, photoClip);
}

async function silentProject(
  name: 'silent' | 'tall',
  options: ExportProjectOptions,
): Promise<Project> {
  const seconds = options.seconds ?? 1;
  const first = await options.probe(EXPORT_FIRST_PHOTO_FIXTURE);
  const second = await options.probe(EXPORT_SECOND_PHOTO_FIXTURE);
  const aspect = name === 'tall' ? { w: 9, h: 16 } : { w: 16, h: 9 };
  const context = newIds(name);
  const withAssets = applied(
    addAssets(emptyProject(`export-${name}`, aspect, 'black'), [first, second], context),
    'adding the assets',
  );
  const [firstId, secondId] = withAssets.created;
  if (firstId === undefined || secondId === undefined) {
    throw new Error('the assets were not created');
  }
  const secondLength = Math.round(seconds * SECOND) - SILENT_FIRST_LENGTH + SILENT_CROSSFADE;
  const withClips = applied(
    addClips(
      withAssets.project,
      {
        at: 0,
        clips: [
          { kind: 'photo', assetId: asAssetId(firstId), duration: SILENT_FIRST_LENGTH },
          { kind: 'photo', assetId: asAssetId(secondId), duration: secondLength },
        ],
      },
      context,
    ),
    'adding the clips',
  );
  const secondClip = withClips.created[1];
  if (secondClip === undefined) throw new Error('the clips were not created');
  return applied(
    setTransition(withClips.project, {
      clipId: asClipId(secondClip),
      transition: { id: CROSSFADE, duration: SILENT_CROSSFADE },
    }),
    'the crossfade',
  ).project;
}

// One cycle: the video, then the 24 photos. Every clip after the first is crossfaded in, so a clip adds its length less
// one second; the last clip is cut to fill the movie exactly, and the movie's seconds are whole, so it is at least 2 s.
async function longProject(options: ExportProjectOptions): Promise<Project> {
  const minutes = options.minutes ?? LONG_DEFAULT_MINUTES;
  if (!Number.isInteger(minutes) || minutes < 1) throw new Error('minutes must be a whole number');
  const total = minutes * 60 * SECOND;
  const video = await options.probe(EXPORT_LONG_VIDEO);
  const photos: NewAsset[] = [];
  for (let index = 0; index < EXPORT_LONG_PHOTO_COUNT; index += 1) {
    photos.push(await options.probe(exportLongPhotoName(index)));
  }
  const tone = await options.probe(EXPORT_TONE_FIXTURE);
  videoLength(video, LONG_VIDEO_LENGTH);
  const context = newIds('long');
  const withAssets = applied(
    addAssets(
      emptyProject('export-long', { w: 16, h: 9 }, 'black'),
      [video, ...photos, tone],
      context,
    ),
    'adding the assets',
  );
  const [videoId, ...rest] = withAssets.created;
  const toneId = rest.pop();
  if (videoId === undefined || toneId === undefined || rest.length !== photos.length) {
    throw new Error('the assets were not created');
  }

  const clips: NewVisualClip[] = [];
  const lengths: number[] = [];
  let remaining = total;
  for (let position = 0; remaining > 0; position += 1) {
    const slot = position % (EXPORT_LONG_PHOTO_COUNT + 1);
    const full = slot === 0 ? LONG_VIDEO_LENGTH : LONG_PHOTO_LENGTH;
    const lead = position === 0 ? 0 : LONG_CROSSFADE;
    const length = full - lead <= remaining ? full : remaining + lead;
    remaining -= length - lead;
    lengths.push(length);
    clips.push(
      slot === 0
        ? { kind: 'video', assetId: asAssetId(videoId) }
        : { kind: 'photo', assetId: asAssetId(rest[slot - 1]!), duration: length },
    );
  }

  const withClips = applied(
    addClips(withAssets.project, { at: 0, clips }, context),
    'adding the clips',
  );
  let { project } = withClips;
  for (const [position, id] of withClips.created.entries()) {
    const clipId = asClipId(id);
    if (clips[position]!.kind === 'video') {
      project = applied(
        trimClip(project, { clipId, in: 0, out: lengths[position]! }),
        'trimming a video',
      ).project;
    } else {
      project = withPanZoom(project, id);
    }
    if (position > 0) {
      project = applied(
        setTransition(project, {
          clipId,
          transition: { id: CROSSFADE, duration: LONG_CROSSFADE },
        }),
        'a crossfade',
      ).project;
    }
  }
  for (let start = 0; start < total; start += TONE_LENGTH) {
    project = applied(
      addMusicClip(
        project,
        {
          trackId: 'music-1',
          assetId: asAssetId(toneId),
          start,
          in: 0,
          out: Math.min(TONE_LENGTH, total - start),
        },
        context,
      ),
      'adding the music',
    ).project;
  }
  return project;
}

function withProblem(project: Project, options: ExportProjectOptions): Project {
  const problem = options.problem;
  if (problem === undefined) return project;
  const [firstClip] = project.sequence;
  const first: Asset | undefined =
    firstClip === undefined || firstClip.kind === 'text'
      ? undefined
      : project.assets[firstClip.assetId];
  if (first === undefined) throw new Error('the project has no first asset');
  const replaced = (asset: Asset): Project => ({
    ...project,
    assets: { ...project.assets, [asset.id]: asset },
  });
  switch (problem) {
    case 'no-location':
      return replaced({ ...first, locations: {} });
    case 'deleted': {
      const place = options.deletedLocation;
      if (place === undefined) throw new Error("'deleted' needs the place of its copy");
      return replaced({
        ...first,
        locations: Object.fromEntries(Object.keys(first.locations).map((key) => [key, place])),
      });
    }
    case 'changed': {
      // The same size and another hash, so the file still gives its picture.
      const [prefix, size, hash] = first.fingerprint.split('-');
      return replaced({
        ...first,
        fingerprint: `${prefix}-${size}-${hash!.startsWith('0') ? '1' : '0'}${hash!.slice(1)}`,
      });
    }
    case 'unknown-preset': {
      const clip = project.sequence.find((candidate) => candidate.transitionIn !== undefined);
      if (clip?.transitionIn === undefined) throw new Error('the project has no transition');
      return applied(
        setTransition(project, {
          clipId: clip.id,
          transition: { id: EXPORT_UNKNOWN_TRANSITION, duration: clip.transitionIn.duration },
        }),
        'the unknown transition',
      ).project;
    }
  }
}

/** The project the export hook opens, built with `core`'s commands over stored media. */
export async function buildExportProject(
  name: ExportProjectName,
  options: ExportProjectOptions,
): Promise<Project> {
  switch (name) {
    case 'full':
      return withProblem(await fullProject(options), options);
    case 'silent':
    case 'tall':
      return withProblem(await silentProject(name, options), options);
    case 'long':
      return withProblem(await longProject(options), options);
  }
}
