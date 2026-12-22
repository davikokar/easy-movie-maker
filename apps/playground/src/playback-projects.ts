import {
  addAssets,
  addClips,
  addMusicClip,
  asAssetId,
  asClipId,
  setClipDuration,
  setTransition,
  trimClip,
} from '@moviemaker/core';
import type {
  AssetPlatform,
  CommandApplied,
  CommandName,
  CommandResult,
  NewAsset,
  NewVisualClip,
  Project,
  VisualClip,
} from '@moviemaker/core';

import { emptyProject } from './fixtures';

// This file imports no `?worker&url` module and no React, so a Node test loads it.

export const PLAYBACK_TONE_FIXTURE = 'audio-aac-stereo-20s';
export const PLAYBACK_FIRST_VIDEO = 'video-h264-aac';
export const PLAYBACK_SECOND_VIDEO = 'video-h264-aac-660hz';

/** 'sync': a flash and a beep each second; 'silent': the same pictures with no audio; 'tone': the 20 s tone under one picture; 'crossfade': two videos with a crossfade between them. */
export type PlaybackProjectName = 'sync' | 'silent' | 'tone' | 'crossfade';
export type PlaybackEditKind = 'volume' | 'shorten' | 'transition';

/** Flashes in the sync project, one a second. */
export const PLAYBACK_SYNC_FLASHES = 20;

const SECOND = 1_000_000;
const FLASH = 100_000;
const TONE_LENGTH = 20 * SECOND;
const FADE = SECOND;
const CROSSFADE = 'transition.blend.crossfade@1';
const CROSSFADE_LENGTH = SECOND;
const SHORT_CROSSFADE_LENGTH = SECOND / 2;

/** The asset of a stored fixture file, probed as an import would: its locations carry the running system's key. */
export type ProbeStored = (name: string) => Promise<NewAsset>;

export interface PlaybackProjectOptions {
  readonly probe: ProbeStored;
  /** The key the pictures' `fixture:` locations are stored under. */
  readonly assetPlatform: AssetPlatform;
  /** The tone project's music; default the 20 s tone. */
  readonly tone?: string;
}

export interface BuiltPlaybackProject {
  readonly project: Project;
  /** Flashes the run's flash log expects: 0 for a project without the pattern. */
  readonly flashes: number;
}

function applied(result: CommandResult, what: string): CommandApplied {
  if (!result.ok) throw new Error(`${what} was rejected: ${result.rejection.code}`);
  return result;
}

function newIds(prefix: string) {
  let next = 0;
  return { newId: () => `${prefix}-${(next += 1)}` };
}

const solidAsset = (
  assetPlatform: AssetPlatform,
  fileName: 'white' | 'black',
  digit: string,
): NewAsset => ({
  kind: 'photo',
  fingerprint: `fp1-1000-${digit.repeat(64)}`,
  fileName,
  locations: { [assetPlatform]: `fixture:${fileName}` },
  metadata: { mimeType: 'image/jpeg', width: 16, height: 9, orientation: 1 },
});

// A white 100 ms photo clip and a black 900 ms one, 20 times; with music, a 100 ms beep from the tone under each white one.
async function syncProject(
  options: PlaybackProjectOptions,
  withMusic: boolean,
): Promise<BuiltPlaybackProject> {
  const tone = withMusic ? await options.probe(PLAYBACK_TONE_FIXTURE) : undefined;
  const context = newIds('sync');
  const withAssets = applied(
    addAssets(
      emptyProject('sync', { w: 16, h: 9 }, 'black', 'fill'),
      [
        solidAsset(options.assetPlatform, 'white', 'a'),
        solidAsset(options.assetPlatform, 'black', 'b'),
        ...(tone === undefined ? [] : [tone]),
      ],
      context,
    ),
    'adding the assets',
  );
  const [whiteId, blackId, toneId] = withAssets.created;
  if (whiteId === undefined || blackId === undefined) {
    throw new Error('the assets were not created');
  }
  const clips: NewVisualClip[] = [];
  for (let second = 0; second < PLAYBACK_SYNC_FLASHES; second += 1) {
    clips.push(
      { kind: 'photo', assetId: asAssetId(whiteId), duration: FLASH },
      { kind: 'photo', assetId: asAssetId(blackId), duration: SECOND - FLASH },
    );
  }
  let { project } = applied(
    addClips(withAssets.project, { at: 0, clips }, context),
    'adding the pictures',
  );
  if (toneId !== undefined) {
    for (let second = 0; second < PLAYBACK_SYNC_FLASHES; second += 1) {
      const start = second * SECOND;
      ({ project } = applied(
        addMusicClip(
          project,
          {
            trackId: 'music-1',
            assetId: asAssetId(toneId),
            start,
            in: start,
            out: start + FLASH,
          },
          context,
        ),
        `adding beep ${second}`,
      ));
    }
  }
  return { project, flashes: PLAYBACK_SYNC_FLASHES };
}

async function toneProject(options: PlaybackProjectOptions): Promise<BuiltPlaybackProject> {
  const tone = await options.probe(options.tone ?? PLAYBACK_TONE_FIXTURE);
  const context = newIds('tone');
  const withAssets = applied(
    addAssets(
      emptyProject('tone', { w: 16, h: 9 }, 'black'),
      [tone, solidAsset(options.assetPlatform, 'black', 'b')],
      context,
    ),
    'adding the assets',
  );
  const [toneId, backdropId] = withAssets.created;
  if (toneId === undefined || backdropId === undefined) {
    throw new Error('the assets were not created');
  }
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
  const fade = Math.min(FADE, Math.floor(duration / 4));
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
  return { project, flashes: 0 };
}

async function crossfadeProject(options: PlaybackProjectOptions): Promise<BuiltPlaybackProject> {
  const first = await options.probe(PLAYBACK_FIRST_VIDEO);
  const second = await options.probe(PLAYBACK_SECOND_VIDEO);
  const context = newIds('crossfade');
  const withAssets = applied(
    addAssets(emptyProject('crossfade', { w: 16, h: 9 }, 'black'), [first, second], context),
    'adding the assets',
  );
  const [firstId, secondId] = withAssets.created;
  if (firstId === undefined || secondId === undefined) {
    throw new Error('the assets were not created');
  }
  const withClips = applied(
    addClips(
      withAssets.project,
      {
        at: 0,
        clips: [
          { kind: 'video', assetId: asAssetId(firstId) },
          { kind: 'video', assetId: asAssetId(secondId) },
        ],
      },
      context,
    ),
    'adding the clips',
  );
  const secondClip = withClips.created[1];
  if (secondClip === undefined) throw new Error('the clips were not created');
  const withTransition = applied(
    setTransition(withClips.project, {
      clipId: asClipId(secondClip),
      transition: { id: CROSSFADE, duration: CROSSFADE_LENGTH },
    }),
    'the crossfade',
  );
  return { project: withTransition.project, flashes: 0 };
}

/** The project the hook opens as a document, built with `core`'s commands over the stored fixture media. */
export function buildPlaybackProject(
  name: PlaybackProjectName,
  options: PlaybackProjectOptions,
): Promise<BuiltPlaybackProject> {
  switch (name) {
    case 'sync':
      return syncProject(options, true);
    case 'silent':
      return syncProject(options, false);
    case 'tone':
      return toneProject(options);
    case 'crossfade':
      return crossfadeProject(options);
  }
}

export interface PlaybackEdit {
  readonly name: CommandName;
  readonly command: (project: Project) => CommandResult;
}

const result = (project: Project): CommandApplied => ({
  ok: true,
  project,
  notices: [],
  created: [],
});

// `core` has no command that sets a volume, so this one is built by hand: the first music clip's, else the first video clip's, toggled between 1 and 0.5.
function toggleVolume(project: Project): CommandResult {
  const level = (volume: number): number => (volume === 1 ? 0.5 : 1);
  const track = project.music.find((candidate) => candidate.clips.length > 0);
  if (track !== undefined) {
    const [head, ...rest] = track.clips;
    const clips = [{ ...head!, volume: level(head!.volume) }, ...rest];
    return result({
      ...project,
      music: project.music.map((candidate) =>
        candidate === track ? { ...track, clips } : candidate,
      ),
    });
  }
  const index = project.sequence.findIndex((clip) => clip.kind === 'video');
  const video = project.sequence[index];
  if (video === undefined || video.kind !== 'video') {
    throw new Error('the project has no music or video clip to change the volume of');
  }
  const sequence: VisualClip[] = [...project.sequence];
  sequence[index] = { ...video, volume: level(video.volume) };
  return result({ ...project, sequence });
}

// The last clip, to half: a photo's duration, a video's source range.
function shortenLast(project: Project): CommandResult {
  const clip = project.sequence[project.sequence.length - 1];
  if (clip === undefined) throw new Error('the project has no clip to shorten');
  if (clip.kind === 'photo' || clip.kind === 'text') {
    return setClipDuration(project, { clipId: clip.id, duration: Math.floor(clip.duration / 2) });
  }
  return trimClip(project, {
    clipId: clip.id,
    in: clip.in,
    out: clip.in + Math.floor((clip.out - clip.in) / 2),
  });
}

// The transition into the second clip, toggled between 1 s and 0.5 s.
function toggleTransition(project: Project): CommandResult {
  const clip = project.sequence.find((candidate) => candidate.transitionIn !== undefined);
  if (clip?.transitionIn === undefined) throw new Error('the project has no transition');
  const duration =
    clip.transitionIn.duration === CROSSFADE_LENGTH ? SHORT_CROSSFADE_LENGTH : CROSSFADE_LENGTH;
  return setTransition(project, {
    clipId: clip.id,
    transition: { id: clip.transitionIn.id, duration },
  });
}

/** A store command that changes the playing movie: a volume, the last clip shortened, or the crossfade's length. */
export function playbackEdit(kind: PlaybackEditKind): PlaybackEdit {
  switch (kind) {
    case 'volume':
      return { name: 'trim-music-clip', command: toggleVolume };
    case 'shorten':
      return { name: 'set-clip-duration', command: shortenLast };
    case 'transition':
      return { name: 'set-transition', command: toggleTransition };
  }
}
