import { describe, expect, it } from 'vitest';
import { createCompiler } from '@moviemaker/core';
import type { AssetPlatform, NewAsset, Project } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import {
  PLAYBACK_FIRST_VIDEO,
  PLAYBACK_SECOND_VIDEO,
  PLAYBACK_SYNC_FLASHES,
  PLAYBACK_TONE_FIXTURE,
  buildPlaybackProject,
  playbackEdit,
} from './playback-projects';
import type { PlaybackProjectName, ProbeStored } from './playback-projects';

const PLATFORM: AssetPlatform = 'windows';
const SECOND = 1_000_000;

const fingerprint = (digit: string) => `fp1-1000-${digit.repeat(64)}`;

const stored: Readonly<Record<string, NewAsset>> = {
  [PLAYBACK_TONE_FIXTURE]: {
    kind: 'audio',
    fingerprint: fingerprint('1'),
    fileName: PLAYBACK_TONE_FIXTURE,
    locations: { [PLATFORM]: 'opfs:tone' },
    metadata: {
      mimeType: 'audio/mp4',
      duration: 20 * SECOND,
      codec: 'mp4a.40.2',
      sampleRate: 48000,
      channels: 2,
    },
  },
  'audio-other': {
    kind: 'audio',
    fingerprint: fingerprint('4'),
    fileName: 'audio-other',
    locations: { [PLATFORM]: 'opfs:other' },
    metadata: {
      mimeType: 'audio/mp4',
      duration: 3 * SECOND,
      codec: 'mp4a.40.2',
      sampleRate: 48000,
      channels: 2,
    },
  },
  [PLAYBACK_FIRST_VIDEO]: videoAsset('2', PLAYBACK_FIRST_VIDEO),
  [PLAYBACK_SECOND_VIDEO]: videoAsset('3', PLAYBACK_SECOND_VIDEO),
};

function videoAsset(digit: string, fileName: string): NewAsset {
  return {
    kind: 'video',
    fingerprint: fingerprint(digit),
    fileName,
    locations: { [PLATFORM]: `opfs:${fileName}` },
    metadata: {
      mimeType: 'video/mp4',
      duration: 2 * SECOND,
      width: 320,
      height: 180,
      rotation: 0,
      frameRate: { num: 30, den: 1 },
      videoCodec: 'avc1.42E01E',
      audio: { codec: 'mp4a.40.2', sampleRate: 48000, channels: 2 },
    },
  };
}

const probe: ProbeStored = async (name) => {
  const asset = stored[name];
  if (asset === undefined) throw new Error(`not stored: ${name}`);
  return asset;
};

const compile = createCompiler({
  resolveAsset: (asset) => {
    const source = asset.locations[PLATFORM];
    return source === undefined ? undefined : { variant: 'original', source };
  },
  isKnownPreset,
});

const build = (name: PlaybackProjectName) =>
  buildPlaybackProject(name, { probe, assetPlatform: PLATFORM });

const lastClip = (project: Project) => project.sequence[project.sequence.length - 1]!;

describe('the sync project', () => {
  it('is twenty white and twenty black pictures with a beep from the tone under each white one', async () => {
    const { project, flashes } = await build('sync');
    const plan = compile(project, 'preview');

    expect(flashes).toBe(PLAYBACK_SYNC_FLASHES);
    expect(plan.duration).toBe(20 * SECOND);
    expect(project.sequence).toHaveLength(40);
    expect(plan.audio.map((segment) => segment.start)).toEqual(
      Array.from({ length: 20 }, (_, second) => second * SECOND),
    );
    expect(plan.audio.every((segment) => segment.end - segment.start === SECOND / 10)).toBe(true);
    expect(plan.diagnostics).toEqual([]);
  });

  it('keeps the pictures as fixture sources under the running system key', async () => {
    const { project } = await build('sync');

    expect(
      Object.values(project.assets)
        .filter((asset) => asset.kind === 'photo')
        .map((asset) => asset.locations[PLATFORM]),
    ).toEqual(['fixture:white', 'fixture:black']);
  });
});

describe('the silent project', () => {
  it('has the same pictures and flashes and no audio', async () => {
    const { project, flashes } = await build('silent');
    const plan = compile(project, 'preview');

    expect(flashes).toBe(PLAYBACK_SYNC_FLASHES);
    expect(plan.duration).toBe(20 * SECOND);
    expect(plan.audio).toEqual([]);
    expect(project.music.flatMap((track) => track.clips)).toEqual([]);
  });
});

describe('the tone project', () => {
  it('plays the 20 s tone under one picture, faded in and out for a second', async () => {
    const { project, flashes } = await build('tone');
    const plan = compile(project, 'preview');
    const [clip] = project.music.flatMap((track) => track.clips);

    expect(flashes).toBe(0);
    expect(plan.duration).toBe(20 * SECOND);
    expect(project.sequence).toHaveLength(1);
    expect(clip).toMatchObject({
      start: 0,
      in: 0,
      out: 20 * SECOND,
      fadeIn: SECOND,
      fadeOut: SECOND,
    });
    expect(plan.audio.map((segment) => segment.fingerprint)).toEqual([fingerprint('1')]);
  });

  it('takes another audio fixture as its music', async () => {
    const { project } = await buildPlaybackProject('tone', {
      probe,
      assetPlatform: PLATFORM,
      tone: 'audio-other',
    });
    const [clip] = project.music.flatMap((track) => track.clips);

    expect(clip).toMatchObject({ out: 3 * SECOND, fadeIn: 750_000, fadeOut: 750_000 });
  });
});

describe('the crossfade project', () => {
  it('crosses from the first video to the second over one second', async () => {
    const { project, flashes } = await build('crossfade');
    const plan = compile(project, 'preview');

    expect(flashes).toBe(0);
    expect(project.sequence.map((clip) => clip.kind)).toEqual(['video', 'video']);
    expect(
      project.sequence.map((clip) =>
        clip.kind === 'video' ? project.assets[clip.assetId]?.fileName : '',
      ),
    ).toEqual([PLAYBACK_FIRST_VIDEO, PLAYBACK_SECOND_VIDEO]);
    expect(project.sequence[1]?.transitionIn).toEqual({
      id: 'transition.blend.crossfade@1',
      duration: SECOND,
    });
    expect(plan.duration).toBe(3 * SECOND);
    expect(plan.audio.map((segment) => segment.fingerprint)).toEqual(
      expect.arrayContaining([fingerprint('2'), fingerprint('3')]),
    );
  });
});

describe('the edits', () => {
  it('toggles the first music clip volume between 1 and 0.5', async () => {
    const { project } = await build('tone');
    const { command } = playbackEdit('volume');

    const once = command(project);
    expect(once.ok && once.project.music[0]?.clips[0]?.volume).toBe(0.5);
    const twice = once.ok ? command(once.project) : once;
    expect(twice.ok && twice.project.music[0]?.clips[0]?.volume).toBe(1);
  });

  it('toggles the first video clip volume when there is no music', async () => {
    const { project } = await build('crossfade');

    const changed = playbackEdit('volume').command(project);

    expect(changed.ok && changed.project.sequence[0]).toMatchObject({ kind: 'video', volume: 0.5 });
  });

  it('refuses a volume where nothing has one', async () => {
    const { project } = await build('silent');

    expect(() => playbackEdit('volume').command(project)).toThrow(/no music or video clip/);
  });

  it('halves the last picture, which shortens the movie', async () => {
    const { project } = await build('tone');

    const changed = playbackEdit('shorten').command(project);

    expect(changed.ok && lastClip(changed.project)).toMatchObject({
      kind: 'photo',
      duration: 10 * SECOND,
    });
    expect(changed.ok && compile(changed.project, 'preview').duration).toBe(10 * SECOND);
  });

  it('halves the last video range, which shortens the movie', async () => {
    const { project } = await build('crossfade');

    const changed = playbackEdit('shorten').command(project);

    const last = changed.ok ? lastClip(changed.project) : undefined;
    expect(last?.kind === 'video' && last.out - last.in).toBe(SECOND);
    expect(changed.ok && compile(changed.project, 'preview').duration).toBeLessThan(3 * SECOND);
  });

  it('toggles the crossfade between 1 s and 0.5 s', async () => {
    const { project } = await build('crossfade');
    const { command } = playbackEdit('transition');

    const shorter = command(project);
    expect(shorter.ok && shorter.project.sequence[1]?.transitionIn?.duration).toBe(SECOND / 2);
    const longer = shorter.ok ? command(shorter.project) : shorter;
    expect(longer.ok && longer.project.sequence[1]?.transitionIn?.duration).toBe(SECOND);
  });

  it('refuses a transition change where there is none', async () => {
    const { project } = await build('tone');

    expect(() => playbackEdit('transition').command(project)).toThrow(/no transition/);
  });
});
