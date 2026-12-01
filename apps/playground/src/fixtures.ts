import { CURRENT_SCHEMA_VERSION, asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type { EditPlan, PhotoAsset, PhotoClip, Project } from '@moviemaker/core';

export const FIXTURE_NAMES = ['black-16x9', 'white-4x3', 'missing-photos'] as const;
export type FixtureName = (typeof FIXTURE_NAMES)[number];
export const DEFAULT_FIXTURE: FixtureName = 'black-16x9';

const emptyProject = (
  id: string,
  aspect: { w: number; h: number },
  background: 'black' | 'white',
): Project => ({
  schemaVersion: CURRENT_SCHEMA_VERSION,
  id,
  name: id,
  canvas: { aspect, background },
  defaultFit: 'fit',
  assets: {},
  sequence: [],
  captions: [],
  music: [{ id: 'music-1', volume: 1, clips: [] }],
  narration: { volume: 1, clips: [] },
  ducking: { enabled: true, amount: 0.25 },
});

const photoAsset = (id: string, fileName: string, digit: string): PhotoAsset => ({
  id: asAssetId(id),
  kind: 'photo',
  fingerprint: `fp1-1000-${digit.repeat(64)}`,
  fileName,
  locations: {},
  metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
});

const photoClip = (id: string, assetId: string): PhotoClip => ({
  id: asClipId(id),
  kind: 'photo',
  assetId: asAssetId(assetId),
  duration: 5_000_000,
  rotation: 0,
  effects: [],
});

const beach = photoAsset('photo-1', 'beach.jpg', 'a');
const dunes = photoAsset('photo-2', 'dunes.jpg', 'b');

// Typed project literals of the current schema version, not stored project files.
export const fixtures: Readonly<Record<FixtureName, Project>> = {
  'black-16x9': emptyProject('black-16x9', { w: 16, h: 9 }, 'black'),
  'white-4x3': emptyProject('white-4x3', { w: 4, h: 3 }, 'white'),
  // Two photo clips whose files the resolver cannot find: missing layers over the background.
  'missing-photos': {
    ...emptyProject('missing-photos', { w: 16, h: 9 }, 'black'),
    assets: { [beach.id]: beach, [dunes.id]: dunes },
    sequence: [photoClip('clip-1', beach.id), photoClip('clip-2', dunes.id)],
  },
};

// Until stage 2.2 supplies media and 2.3 the preset catalog, no asset is found and no preset is known.
const compile = createCompiler({ resolveAsset: () => undefined, isKnownPreset: () => false });

export const compileFixture = (name: FixtureName): EditPlan => compile(fixtures[name], 'preview');

/** The fixture named by `?fixture=<name>`, else the default. */
export function fixtureFromSearch(search: string): FixtureName {
  const requested = new URLSearchParams(search).get('fixture');
  return FIXTURE_NAMES.find((name) => name === requested) ?? DEFAULT_FIXTURE;
}
