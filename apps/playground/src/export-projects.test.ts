import { describe, expect, it } from 'vitest';
import { createCompiler, validateProject } from '@moviemaker/core';
import type { AssetPlatform, NewAsset, Project } from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import {
  EXPORT_FIRST_PHOTO_FIXTURE,
  EXPORT_LONG_PHOTO_COUNT,
  EXPORT_LONG_VIDEO,
  EXPORT_SECOND_PHOTO_FIXTURE,
  EXPORT_TONE_FIXTURE,
  EXPORT_UNKNOWN_TRANSITION,
  EXPORT_VIDEO_FIXTURE,
  buildExportProject,
  exportLongPhotoName,
} from './export-projects';
import type { ExportProjectName, ExportProjectOptions } from './export-projects';
import type { ProbeStored } from './playback-projects';

const PLATFORM: AssetPlatform = 'windows';
const SECOND = 1_000_000;

let counter = 0;
const fingerprint = (size: number): string =>
  `fp1-${size}-${(counter += 1).toString(16).padStart(64, '0')}`;

const location = (name: string) => ({ [PLATFORM]: `opfs:${name}` });

const photo = (name: string, width: number, height: number, size: number): NewAsset => ({
  kind: 'photo',
  fingerprint: fingerprint(size),
  fileName: name,
  locations: location(name),
  metadata: { mimeType: 'image/jpeg', width, height, orientation: 1 },
});

const video = (name: string, duration: number, width: number, height: number): NewAsset => ({
  kind: 'video',
  fingerprint: fingerprint(1000),
  fileName: name,
  locations: location(name),
  metadata: {
    mimeType: 'video/mp4',
    duration,
    width,
    height,
    rotation: 0,
    frameRate: { num: 30, den: 1 },
    videoCodec: 'avc1.42E01E',
    audio: { codec: 'mp4a.40.2', sampleRate: 48000, channels: 2 },
  },
});

const stored: Record<string, NewAsset> = {
  [EXPORT_FIRST_PHOTO_FIXTURE]: photo(EXPORT_FIRST_PHOTO_FIXTURE, 64, 48, 600),
  [EXPORT_SECOND_PHOTO_FIXTURE]: photo(EXPORT_SECOND_PHOTO_FIXTURE, 40, 30, 500),
  // The stored video is 60 frames at 29.97 frames a second.
  [EXPORT_VIDEO_FIXTURE]: video(EXPORT_VIDEO_FIXTURE, 2_002_000, 320, 180),
  [EXPORT_LONG_VIDEO]: video(EXPORT_LONG_VIDEO, 10 * SECOND, 1920, 1080),
  [EXPORT_TONE_FIXTURE]: {
    kind: 'audio',
    fingerprint: fingerprint(2000),
    fileName: EXPORT_TONE_FIXTURE,
    locations: location(EXPORT_TONE_FIXTURE),
    metadata: {
      mimeType: 'audio/mp4',
      duration: 20 * SECOND,
      codec: 'mp4a.40.2',
      sampleRate: 44100,
      channels: 2,
    },
  },
};
for (let index = 0; index < EXPORT_LONG_PHOTO_COUNT; index += 1) {
  const name = exportLongPhotoName(index);
  stored[name] = photo(name, 4000, 3000, 3_000_000 + index);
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

const build = (name: ExportProjectName, options: Partial<ExportProjectOptions> = {}) =>
  buildExportProject(name, { probe, ...options });

const planOf = (project: Project) => compile(project, 'export');

describe('the export test projects', () => {
  it("'full' is 3 s: a photo with Pan & Zoom, a crossfade, a video with its sound, and music from 0.5 s", async () => {
    const project = await build('full');
    const plan = planOf(project);
    const [photoClip, videoClip] = project.sequence;

    expect(validateProject(project)).toEqual([]);
    expect(plan.duration).toBe(3 * SECOND);
    expect(plan.canvas.aspect).toEqual({ w: 16, h: 9 });
    expect(plan.diagnostics).toEqual([]);
    expect(photoClip).toMatchObject({ kind: 'photo' });
    expect(photoClip?.kind === 'photo' ? photoClip.panZoom?.presetId : undefined).toBe(
      'panzoom.zoom-in.center@1',
    );
    expect(videoClip?.transitionIn?.id).toBe('transition.blend.crossfade@1');
    const sounds = plan.audio.map((segment) => segment.fingerprint);
    expect(new Set(sounds)).toEqual(
      new Set([
        stored[EXPORT_VIDEO_FIXTURE]!.fingerprint,
        stored[EXPORT_TONE_FIXTURE]!.fingerprint,
      ]),
    );
    const music = plan.audio.filter(
      (segment) => segment.fingerprint === stored[EXPORT_TONE_FIXTURE]!.fingerprint,
    );
    expect(Math.min(...music.map((segment) => segment.start))).toBe(SECOND / 2);
    expect(Math.max(...music.map((segment) => segment.end))).toBe(3 * SECOND);
    expect(Math.min(...plan.audio.map((segment) => segment.start))).toBeGreaterThanOrEqual(
      SECOND / 2,
    );
  });

  it("'full' cut to 2 s has a shorter video and shorter music", async () => {
    const project = await build('full', { seconds: 2 });
    const plan = planOf(project);

    expect(validateProject(project)).toEqual([]);
    expect(plan.duration).toBe(2 * SECOND);
    expect(plan.diagnostics).toEqual([]);
    expect(Math.max(...plan.audio.map((segment) => segment.end))).toBe(2 * SECOND);
  });

  it("'silent' is 1 s: two photos and a crossfade, and no sound at all", async () => {
    const project = await build('silent');
    const plan = planOf(project);

    expect(validateProject(project)).toEqual([]);
    expect(plan.duration).toBe(SECOND);
    expect(plan.canvas.aspect).toEqual({ w: 16, h: 9 });
    expect(plan.diagnostics).toEqual([]);
    expect(plan.audio).toEqual([]);
    expect(project.sequence).toHaveLength(2);
    expect(project.sequence[1]?.transitionIn?.duration).toBe(SECOND / 2);
  });

  it("'silent' can be 20 s long, by its last photo", async () => {
    const project = await build('silent', { seconds: 20 });
    const plan = planOf(project);

    expect(validateProject(project)).toEqual([]);
    expect(plan.duration).toBe(20 * SECOND);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.audio).toEqual([]);
  });

  it("'tall' is 'silent' at 9:16", async () => {
    const tall = await build('tall');
    const silent = await build('silent');
    const plan = planOf(tall);

    expect(validateProject(tall)).toEqual([]);
    expect(plan.canvas.aspect).toEqual({ w: 9, h: 16 });
    expect(plan.duration).toBe(SECOND);
    expect(plan.diagnostics).toEqual([]);
    expect(plan.audio).toEqual([]);
    expect(tall.sequence.map((clip) => clip.kind)).toEqual(
      silent.sequence.map((clip) => clip.kind),
    );
  });

  it("'long' for 1 minute is 60 s with 24 different photos, Pan & Zoom, crossfades, and music to the end", async () => {
    const project = await build('long', { minutes: 1 });
    const plan = planOf(project);
    const photos = project.sequence.flatMap((clip) => (clip.kind === 'photo' ? [clip] : []));
    const music = project.music.flatMap((track) => track.clips);

    expect(validateProject(project)).toEqual([]);
    expect(plan.duration).toBe(60 * SECOND);
    expect(plan.canvas.aspect).toEqual({ w: 16, h: 9 });
    expect(plan.diagnostics).toEqual([]);
    expect(new Set(photos.map((clip) => clip.assetId)).size).toBeGreaterThanOrEqual(20);
    expect(photos.every((clip) => clip.panZoom !== undefined)).toBe(true);
    expect(project.sequence.slice(1).every((clip) => clip.transitionIn !== undefined)).toBe(true);
    expect(project.sequence[0]?.kind).toBe('video');
    expect(music.map((clip) => clip.start)).toEqual([0, 20 * SECOND, 40 * SECOND]);
    expect(Math.max(...plan.audio.map((segment) => segment.end))).toBe(60 * SECOND);
  });

  it("'no-location' leaves the first asset without a place, which the plan reports", async () => {
    const project = await build('full', { problem: 'no-location' });
    const first = Object.values(project.assets).find((asset) => asset.kind === 'photo');

    expect(first?.locations).toEqual({});
    expect(planOf(project).diagnostics.map((entry) => entry.code)).toContain('missing-asset');
  });

  it("'deleted' puts the first asset at the place of its own copy and changes nothing else", async () => {
    const project = await build('silent', { problem: 'deleted', deletedLocation: 'opfs:copy' });
    const first = Object.values(project.assets).find(
      (asset) => asset.fileName === EXPORT_FIRST_PHOTO_FIXTURE,
    );

    expect(first?.locations).toEqual({ [PLATFORM]: 'opfs:copy' });
    expect(first?.fingerprint).toBe(stored[EXPORT_FIRST_PHOTO_FIXTURE]!.fingerprint);
    expect(planOf(project).diagnostics).toEqual([]);
    await expect(build('silent', { problem: 'deleted' })).rejects.toThrow(/place of its copy/);
  });

  it("'changed' gives the first asset another fingerprint of the same size", async () => {
    const project = await build('silent', { problem: 'changed' });
    const first = Object.values(project.assets).find(
      (asset) => asset.fileName === EXPORT_FIRST_PHOTO_FIXTURE,
    )!;
    const real = stored[EXPORT_FIRST_PHOTO_FIXTURE]!.fingerprint;

    expect(validateProject(project)).toEqual([]);
    expect(first.fingerprint).not.toBe(real);
    expect(first.fingerprint.split('-')[1]).toBe(real.split('-')[1]);
    expect(first.locations).toEqual(location(EXPORT_FIRST_PHOTO_FIXTURE));
  });

  it("'unknown-preset' names a transition the catalog does not know, with the same length", async () => {
    const project = await build('silent', { problem: 'unknown-preset' });

    expect(project.sequence[1]?.transitionIn).toEqual({
      id: EXPORT_UNKNOWN_TRANSITION,
      duration: SECOND / 2,
    });
    expect(isKnownPreset(EXPORT_UNKNOWN_TRANSITION, 'transition')).toBe(false);
    expect(planOf(project).diagnostics.map((entry) => entry.code)).toContain('unknown-preset');
  });
});
