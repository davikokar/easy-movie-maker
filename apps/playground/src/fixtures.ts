import { CURRENT_SCHEMA_VERSION, asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type {
  Asset,
  EditPlan,
  MediaFit,
  PhotoAsset,
  PhotoClip,
  Project,
  Rotation,
  VideoAsset,
  VideoClip,
  VisualClip,
} from '@moviemaker/core';

import { FIXTURE_SOURCE_NAMES, OVERSIZE_HEIGHT, PICTURE_SIZES } from './fixture-patterns';
import type { PictureName } from './fixture-patterns';

export const FIXTURE_NAMES = [
  'black-16x9',
  'white-4x3',
  'missing-photos',
  'fit-16x9',
  'fit-4x3',
  'fill-16x9',
  'fill-4x3',
  'fit-16x9-white',
  'video-rotations',
  'oversize',
  'unavailable',
] as const;
export type FixtureName = (typeof FIXTURE_NAMES)[number];
export const DEFAULT_FIXTURE: FixtureName = 'black-16x9';

type Aspect = { w: number; h: number };

const emptyProject = (
  id: string,
  aspect: Aspect,
  background: 'black' | 'white',
  defaultFit: MediaFit = 'fit',
): Project => ({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  id,
  name: id,
  canvas: { aspect, background },
  defaultFit,
  assets: {},
  sequence: [],
  captions: [],
  music: [{ id: 'music-1', volume: 1, clips: [] }],
  narration: { volume: 1, clips: [] },
  ducking: { enabled: true, amount: 0.25 },
});

const withClips = (
  project: Project,
  assets: readonly Asset[],
  sequence: readonly VisualClip[],
): Project => ({
  ...project,
  assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
  sequence,
});

const photoAsset = (id: string, fileName: string, digit: string): PhotoAsset => ({
  id: asAssetId(id),
  kind: 'photo',
  fingerprint: `fp1-1000-${digit.repeat(64)}`,
  fileName,
  locations: {},
  metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
});

const photoClip = (
  id: string,
  assetId: string,
  options: { duration?: number; rotation?: Rotation; fit?: MediaFit } = {},
): PhotoClip => ({
  id: asClipId(id),
  kind: 'photo',
  assetId: asAssetId(assetId),
  duration: options.duration ?? 5_000_000,
  rotation: options.rotation ?? 0,
  ...(options.fit === undefined ? {} : { fit: options.fit }),
  effects: [],
});

const beach = photoAsset('photo-1', 'beach.jpg', 'a');
const dunes = photoAsset('photo-2', 'dunes.jpg', 'b');

const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];
const CLIP_US = 1_000_000;
const ASPECT_16X9: Aspect = { w: 16, h: 9 };

const fingerprintOf = (index: number): string => `fp1-1000-${(index % 16).toString(16).repeat(64)}`;

// An asset's file name is the name of the fixture source that serves it.
const fixturePhoto = (
  index: number,
  fileName: string,
  size: { width: number; height: number },
  orientation: PhotoAsset['metadata']['orientation'] = 1,
): PhotoAsset => ({
  id: asAssetId(`asset-${index}`),
  kind: 'photo',
  fingerprint: fingerprintOf(index),
  fileName,
  locations: {},
  metadata: { mimeType: 'image/jpeg', ...size, orientation },
});

const picturePhoto = (
  index: number,
  name: Exclude<PictureName, 'video'>,
  orientation?: PhotoAsset['metadata']['orientation'],
): PhotoAsset => fixturePhoto(index, name, PICTURE_SIZES[name], orientation);

const fixtureVideo = (index: number, rotation: Rotation): VideoAsset => ({
  id: asAssetId(`asset-${index}`),
  kind: 'video',
  fingerprint: fingerprintOf(index),
  fileName: 'video',
  locations: {},
  metadata: {
    mimeType: 'video/mp4',
    duration: 8_000_000,
    ...PICTURE_SIZES.video,
    rotation,
    frameRate: { num: 25, den: 1 },
    videoCodec: 'avc1.42E01E',
  },
});

// Two seconds long at any speed; `in` starts inside a source frame, never on its edge.
const fixtureVideoClip = (
  id: string,
  assetId: string,
  rotation: Rotation,
  start: number,
  speed: number,
): VideoClip => ({
  id: asClipId(id),
  kind: 'video',
  assetId: asAssetId(assetId),
  in: start,
  out: start + 2_000_000 * speed,
  speed,
  pitch: 'preserve',
  audioEnabled: false,
  volume: 1,
  audioFadeIn: 'none',
  audioFadeOut: 'none',
  rotation,
  effects: [],
});

// Landscape then portrait, each at four rotations; the last clip overrides the fit (A9).
const rotationFixture = (
  id: string,
  aspect: Aspect,
  defaultFit: MediaFit,
  exifSixAt?: number,
): Project => {
  const assets: PhotoAsset[] = [];
  const sequence: PhotoClip[] = [];
  for (let index = 0; index < 8; index += 1) {
    const asset = picturePhoto(
      index + 1,
      index < 4 ? 'landscape' : 'portrait',
      index === exifSixAt ? 6 : undefined,
    );
    assets.push(asset);
    sequence.push(
      photoClip(`clip-${index + 1}`, asset.id, {
        duration: CLIP_US,
        rotation: ROTATIONS[index % 4],
        fit: index === 7 ? (defaultFit === 'fit' ? 'fill' : 'fit') : undefined,
      }),
    );
  }
  return withClips(emptyProject(id, aspect, 'black', defaultFit), assets, sequence);
};

const videoRotations = (): Project => {
  const assets = [
    ...ROTATIONS.map((rotation, index) => fixtureVideo(index + 1, rotation)),
    fixtureVideo(5, 90),
  ];
  const sequence = [
    ...ROTATIONS.map((_rotation, index) =>
      fixtureVideoClip(`clip-${index + 1}`, `asset-${index + 1}`, 0, 20_000 + 400_000 * index, 1),
    ),
    fixtureVideoClip('clip-5', 'asset-5', 90, 20_000 + 400_000 * 4, 1),
    fixtureVideoClip('clip-6', 'asset-5', 270, 20_000 + 400_000 * 5, 2),
  ];
  return withClips(emptyProject('video-rotations', ASPECT_16X9, 'black'), assets, sequence);
};

const whiteBars = (): Project => {
  const assets = [picturePhoto(1, 'landscape'), picturePhoto(2, 'portrait')];
  const sequence = assets.map((asset, index) =>
    photoClip(`clip-${index + 1}`, asset.id, { duration: CLIP_US }),
  );
  return withClips(emptyProject('fit-16x9-white', ASPECT_16X9, 'white'), assets, sequence);
};

const oversize = (): Project => {
  const asset = fixturePhoto(1, 'oversize', { width: 8193, height: OVERSIZE_HEIGHT });
  return withClips(
    emptyProject('oversize', ASPECT_16X9, 'black'),
    [asset],
    [photoClip('clip-1', asset.id, { duration: CLIP_US })],
  );
};

// A missing file, then a source that has no frame, then one that fails: all drawn as the background.
const unavailable = (): Project => {
  const size = PICTURE_SIZES.landscape;
  const assets = [
    fixturePhoto(1, 'missing.jpg', size),
    fixturePhoto(2, 'none', size),
    fixturePhoto(3, 'error', size),
  ];
  const sequence = assets.map((asset, index) =>
    photoClip(`clip-${index + 1}`, asset.id, { duration: CLIP_US }),
  );
  return withClips(emptyProject('unavailable', ASPECT_16X9, 'white'), assets, sequence);
};

// Typed project literals of the current schema version, not stored project files.
export const fixtures: Readonly<Record<FixtureName, Project>> = {
  'black-16x9': emptyProject('black-16x9', ASPECT_16X9, 'black'),
  'white-4x3': emptyProject('white-4x3', { w: 4, h: 3 }, 'white'),
  // Two photo clips whose files the resolver cannot find: missing layers over the background.
  'missing-photos': {
    ...emptyProject('missing-photos', ASPECT_16X9, 'black'),
    assets: { [beach.id]: beach, [dunes.id]: dunes },
    sequence: [photoClip('clip-1', beach.id), photoClip('clip-2', dunes.id)],
  },
  // In `fit-16x9` the second asset has EXIF orientation 6, which the fixture source has already applied.
  'fit-16x9': rotationFixture('fit-16x9', ASPECT_16X9, 'fit', 1),
  'fit-4x3': rotationFixture('fit-4x3', { w: 4, h: 3 }, 'fit'),
  'fill-16x9': rotationFixture('fill-16x9', ASPECT_16X9, 'fill'),
  'fill-4x3': rotationFixture('fill-4x3', { w: 4, h: 3 }, 'fill'),
  'fit-16x9-white': whiteBars(),
  'video-rotations': videoRotations(),
  oversize: oversize(),
  unavailable: unavailable(),
};

// Until 2.3 supplies the preset catalog no preset is known; the fixture source serves the named fixtures.
const compile = createCompiler({
  resolveAsset: (asset) =>
    FIXTURE_SOURCE_NAMES.some((name) => name === asset.fileName)
      ? { variant: 'original', source: `fixture:${asset.fileName}` }
      : undefined,
  isKnownPreset: () => false,
});

export const compileFixture = (name: FixtureName): EditPlan => compile(fixtures[name], 'preview');

/** The fixture named by `?fixture=<name>`, else the default. */
export function fixtureFromSearch(search: string): FixtureName {
  const requested = new URLSearchParams(search).get('fixture');
  return FIXTURE_NAMES.find((name) => name === requested) ?? DEFAULT_FIXTURE;
}
