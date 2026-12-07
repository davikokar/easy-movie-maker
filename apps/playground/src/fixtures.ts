import { CURRENT_SCHEMA_VERSION, asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type {
  Asset,
  ClipLayer,
  EditPlan,
  MediaFit,
  PhotoAsset,
  PhotoClip,
  Project,
  Rect,
  Rotation,
  VideoAsset,
  VideoClip,
  VisualClip,
} from '@moviemaker/core';
import { isKnownPreset, resolvePanZoom } from '@moviemaker/engine/catalog';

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
  'panzoom-fit-16x9',
  'panzoom-fill-4x3',
  'transition-crossfade',
  'transition-panzoom',
  'transition-video',
  'unknown-presets',
  'engine-unknown-presets',
  'engine-video-limits',
] as const;
export type FixtureName = (typeof FIXTURE_NAMES)[number];
export const DEFAULT_FIXTURE: FixtureName = 'black-16x9';

type Aspect = { w: number; h: number };

export const emptyProject = (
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
  options: {
    duration?: number;
    rotation?: Rotation;
    fit?: MediaFit;
    transitionIn?: PhotoClip['transitionIn'];
    panZoom?: PhotoClip['panZoom'];
  } = {},
): PhotoClip => ({
  id: asClipId(id),
  kind: 'photo',
  assetId: asAssetId(assetId),
  duration: options.duration ?? 5_000_000,
  rotation: options.rotation ?? 0,
  ...(options.fit === undefined ? {} : { fit: options.fit }),
  ...(options.transitionIn === undefined ? {} : { transitionIn: options.transitionIn }),
  ...(options.panZoom === undefined ? {} : { panZoom: options.panZoom }),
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
  transitionIn?: VideoClip['transitionIn'],
): VideoClip => ({
  id: asClipId(id),
  kind: 'video',
  assetId: asAssetId(assetId),
  ...(transitionIn === undefined ? {} : { transitionIn }),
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

// Landscape then portrait, each at four rotations; the last clip overrides the fit.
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

const CROSSFADE = 'transition.blend.crossfade@1';
const ZOOM_IN_CENTER = 'panzoom.zoom-in.center@1';

type PicturePhoto = Exclude<PictureName, 'video'>;

// The picture as drawn before fit: upright, then turned by the clip's rotation.
const orientedSize = (name: PicturePhoto, rotation: Rotation) => {
  const { width, height } = PICTURE_SIZES[name];
  return rotation === 90 || rotation === 270 ? { width: height, height: width } : { width, height };
};

const zoomInCenter = (
  name: PicturePhoto,
  rotation: Rotation,
  aspect: Aspect,
  fit: MediaFit,
): NonNullable<PhotoClip['panZoom']> => {
  const rectangles = resolvePanZoom(ZOOM_IN_CENTER, orientedSize(name, rotation), aspect, fit);
  if (rectangles === undefined) throw new Error(`the catalog does not know ${ZOOM_IN_CENTER}`);
  return { presetId: ZOOM_IN_CENTER, ...rectangles };
};

// The same Zoom In — Center clips as `[picture, rotation]` pairs, each two seconds long.
const ZOOM_CLIPS: readonly (readonly [PicturePhoto, Rotation])[] = [
  ['landscape', 0],
  ['portrait', 0],
  ['landscape', 90],
];

// A rectangle that is not of the picture's proportions, so `fit` resizes the picture area.
const HAND_FROM: Rect = { x: 0, y: 0, width: 1, height: 1 };
const HAND_TO: Rect = { x: 0.1, y: 0.2, width: 0.5, height: 0.3 };

const panZoomFixture = (id: string, aspect: Aspect, fit: MediaFit): Project => {
  const assets = ZOOM_CLIPS.map(([name], index) => picturePhoto(index + 1, name));
  const sequence = ZOOM_CLIPS.map(([name, rotation], index) =>
    photoClip(`clip-${index + 1}`, `asset-${index + 1}`, {
      duration: 2_000_000,
      rotation,
      panZoom: zoomInCenter(name, rotation, aspect, fit),
    }),
  );
  if (fit === 'fit') {
    assets.push(picturePhoto(4, 'landscape'));
    sequence.push(
      photoClip('clip-4', 'asset-4', {
        duration: 2_000_000,
        panZoom: { presetId: ZOOM_IN_CENTER, start: HAND_FROM, end: HAND_TO },
      }),
    );
  }
  return withClips(emptyProject(id, aspect, 'black', fit), assets, sequence);
};

const transitionCrossfade = (): Project => {
  const assets = [
    picturePhoto(1, 'landscape'),
    picturePhoto(2, 'portrait'),
    picturePhoto(3, 'landscape'),
  ];
  const transitionIn = { id: CROSSFADE, duration: 1_000_000 };
  const sequence = [
    photoClip('clip-1', 'asset-1', { duration: 3_000_000, transitionIn }),
    photoClip('clip-2', 'asset-2', {
      duration: 3_000_000,
      transitionIn,
      panZoom: zoomInCenter('portrait', 0, ASPECT_16X9, 'fit'),
    }),
    photoClip('clip-3', 'asset-3', { duration: 2_000_000 }),
  ];
  return withClips(emptyProject('transition-crossfade', ASPECT_16X9, 'white'), assets, sequence);
};

// Zoom In — Center on every clip: crossfades at 1 s and 3 s, the last into a `fill` clip.
const transitionPanZoom = (): Project => {
  const assets = [
    picturePhoto(1, 'landscape'),
    picturePhoto(2, 'portrait'),
    picturePhoto(3, 'landscape'),
  ];
  const transitionIn = { id: CROSSFADE, duration: 1_000_000 };
  const sequence = [
    photoClip('clip-1', 'asset-1', {
      duration: 2_000_000,
      panZoom: zoomInCenter('landscape', 0, ASPECT_16X9, 'fit'),
    }),
    photoClip('clip-2', 'asset-2', {
      duration: 3_000_000,
      transitionIn,
      panZoom: zoomInCenter('portrait', 0, ASPECT_16X9, 'fit'),
    }),
    photoClip('clip-3', 'asset-3', {
      duration: 2_000_000,
      rotation: 90,
      fit: 'fill',
      transitionIn,
      panZoom: zoomInCenter('landscape', 90, ASPECT_16X9, 'fill'),
    }),
  ];
  return withClips(emptyProject('transition-panzoom', ASPECT_16X9, 'black'), assets, sequence);
};

// One video asset at two source times, then a photo; 0.5 s transitions fit two-second video clips.
const transitionVideo = (id: string): Project => {
  const assets = [fixtureVideo(1, 0), picturePhoto(2, 'landscape')];
  const transitionIn = { id: CROSSFADE, duration: 500_000 };
  const sequence = [
    fixtureVideoClip('clip-1', 'asset-1', 0, 20_000, 1),
    fixtureVideoClip('clip-2', 'asset-1', 0, 4_020_000, 1, transitionIn),
    photoClip('clip-3', 'asset-2', { duration: 2_000_000, transitionIn }),
  ];
  return withClips(emptyProject(id, ASPECT_16X9, 'black'), assets, sequence);
};

// IDs no catalog has, and a Pan & Zoom ID in the transition slot. Clip 1 is as short as its two transitions and
// the minimum margin allow, so the compiler shortens neither.
const unknownPresets = (id: string): Project => {
  const assets = [picturePhoto(1, 'landscape'), picturePhoto(2, 'portrait')];
  const sequence = [
    photoClip('clip-1', 'asset-1', {
      duration: 2_100_000,
      transitionIn: { id: 'transition.blend.nowhere@1', duration: 1_000_000 },
      panZoom: {
        ...zoomInCenter('landscape', 0, ASPECT_16X9, 'fit'),
        presetId: 'panzoom.zoom-in.nowhere@1',
      },
    }),
    photoClip('clip-2', 'asset-2', {
      duration: 2_000_000,
      transitionIn: { id: ZOOM_IN_CENTER, duration: 1_000_000 },
    }),
  ];
  return withClips(emptyProject(id, ASPECT_16X9, 'black'), assets, sequence);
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
  'panzoom-fit-16x9': panZoomFixture('panzoom-fit-16x9', ASPECT_16X9, 'fit'),
  'panzoom-fill-4x3': panZoomFixture('panzoom-fill-4x3', { w: 4, h: 3 }, 'fill'),
  'transition-crossfade': transitionCrossfade(),
  'transition-panzoom': transitionPanZoom(),
  'transition-video': transitionVideo('transition-video'),
  'unknown-presets': unknownPresets('unknown-presets'),
  'engine-unknown-presets': unknownPresets('engine-unknown-presets'),
  // Compiled as `transition-video`; `compileFixture` then edits two of its layers.
  'engine-video-limits': transitionVideo('engine-video-limits'),
};

// The fixture source serves the named fixtures.
const resolveAsset: Parameters<typeof createCompiler>[0]['resolveAsset'] = (asset) =>
  FIXTURE_SOURCE_NAMES.some((name) => name === asset.fileName)
    ? { variant: 'original', source: `fixture:${asset.fileName}` }
    : undefined;

const compile = createCompiler({ resolveAsset, isKnownPreset });

// Stands in for a plan from another catalog: the compiler keeps every preset and the engine decides.
const compileForeign = createCompiler({ resolveAsset, isKnownPreset: () => true });

// Clip 1's source runs out at 1 750 000 µs of its layer, 250 000 µs before its transition ends; clip 2's
// layer starts 250 000 µs after its transition does. A compiled plan has neither.
const VIDEO_LIMITS_CLIP_1_OUT = 1_770_000;
const VIDEO_LIMITS_CLIP_2_START = 1_750_000;

const editedLayer = (layer: ClipLayer): ClipLayer => {
  if (layer.kind !== 'video') return layer;
  if (layer.clipId === 'clip-1') {
    return { ...layer, mapping: { ...layer.mapping, out: VIDEO_LIMITS_CLIP_1_OUT } };
  }
  if (layer.clipId === 'clip-2') return { ...layer, start: VIDEO_LIMITS_CLIP_2_START };
  return layer;
};

// A layer is edited once, so it stays one object wherever the plan holds it.
const withVideoLimits = (plan: EditPlan): EditPlan => {
  const edited = new Map<string, ClipLayer>();
  const edit = (layer: ClipLayer): ClipLayer => {
    const known = edited.get(layer.clipId);
    if (known !== undefined) return known;
    const result = editedLayer(layer);
    edited.set(layer.clipId, result);
    return result;
  };
  return {
    ...plan,
    visual: plan.visual.map((segment) => ({
      ...segment,
      layer: edit(segment.layer),
      ...(segment.transition === undefined
        ? {}
        : {
            transition: {
              ...segment.transition,
              outgoing:
                segment.transition.outgoing.kind === 'background'
                  ? segment.transition.outgoing
                  : edit(segment.transition.outgoing),
            },
          }),
    })),
  };
};

export const compileFixture = (name: FixtureName): EditPlan => {
  if (name === 'engine-unknown-presets') return compileForeign(fixtures[name], 'preview');
  const plan = compile(fixtures[name], 'preview');
  return name === 'engine-video-limits' ? withVideoLimits(plan) : plan;
};

/** The fixture named by `?fixture=<name>`, else the default. */
export function fixtureFromSearch(search: string): FixtureName {
  const requested = new URLSearchParams(search).get('fixture');
  return FIXTURE_NAMES.find((name) => name === requested) ?? DEFAULT_FIXTURE;
}
