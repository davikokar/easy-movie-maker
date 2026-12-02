import {
  CURRENT_SCHEMA_VERSION,
  asAssetId,
  asClipId,
  setPanZoom,
  setTransition,
} from '@moviemaker/core';
import type { CompileContext, PresetSlot, Project } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { PRESET_CATALOG, getPreset, isKnownPreset, presetsFor, resolvePanZoom } from './index';
import type { PresetMetadata } from './index';

// Lists the path of every value that is not plain data: undefined, a function, a symbol, a class instance, a non-finite number, -0.
const notPlainData = (value: unknown, path = '$'): string[] => {
  if (typeof value === 'string' || typeof value === 'boolean') return [];
  if (typeof value === 'number') {
    return Number.isFinite(value) && !Object.is(value, -0) ? [] : [path];
  }
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => notPlainData(item, `${path}[${index}]`));
  }
  if (typeof value === 'object' && value !== null) {
    if (Object.getPrototypeOf(value) !== Object.prototype) return [path];
    return Object.entries(value).flatMap(([key, child]) => notPlainData(child, `${path}.${key}`));
  }
  return [path];
};

// Lists the path of every object or array that is not frozen.
const notFrozen = (value: unknown, path = '$'): string[] => {
  if (typeof value !== 'object' || value === null) return [];
  const own = Object.isFrozen(value) ? [] : [path];
  return [
    ...own,
    ...Object.entries(value).flatMap(([key, child]) => notFrozen(child, `${path}.${key}`)),
  ];
};

class Instance {}

const ID_PATTERN =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)*@[1-9][0-9]*$/;

const photoProject = (): Project => {
  const photo = asAssetId('photo-1');
  const clip = (id: string) => ({
    id: asClipId(id),
    kind: 'photo' as const,
    assetId: photo,
    duration: 4_000_000,
    rotation: 0 as const,
    effects: [],
  });
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: 'project-1',
    name: 'Two photos',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: {
      [photo]: {
        id: photo,
        kind: 'photo',
        fingerprint: `fp1-1000-${'a'.repeat(64)}`,
        fileName: 'photo.jpg',
        locations: {},
        metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
      },
    },
    sequence: [clip('clip-1'), clip('clip-2')],
    captions: [],
    music: [],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
};

describe('the plain-data walkers find what they are meant to find', () => {
  it.each([
    ['undefined', undefined],
    ['a function', () => 1],
    ['a symbol', Symbol('x')],
    ['a class instance', new Instance()],
    ['a Map', new Map()],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['-0', -0],
    ['null', null],
  ])('flags %s', (_label, value) => {
    expect(notPlainData({ inner: [value] })).toEqual(['$.inner[0]']);
  });

  it('accepts strings, finite numbers, booleans, plain objects, and arrays', () => {
    expect(notPlainData({ a: ['x', 1, 0.5, true], b: { c: false } })).toEqual([]);
  });

  it('flags an object or array that is not frozen, at its path', () => {
    const half = Object.freeze({ a: [1], b: Object.freeze({}) });

    expect(notFrozen(half)).toEqual(['$.a']);
  });
});

describe('the catalog entries (CA3)', () => {
  it('holds the crossfade and Zoom In — Center, in this order, and nothing else', () => {
    expect(PRESET_CATALOG).toStrictEqual([
      {
        id: 'transition.blend.crossfade@1',
        slot: 'transition',
        kind: 'shader',
        family: 'Blends and pixel effects',
        displayName: 'Crossfade',
      },
      {
        id: 'panzoom.zoom-in.center@1',
        slot: 'pan-zoom',
        kind: 'transform',
        family: 'Zoom In',
        displayName: 'Center',
        framing: {
          start: { scale: 1, anchorX: 0.5, anchorY: 0.5 },
          end: { scale: 0.8, anchorX: 0.5, anchorY: 0.5 },
        },
      },
    ]);
  });

  it('is plain data: no function, symbol, undefined, class instance, or odd number', () => {
    expect(notPlainData(PRESET_CATALOG)).toEqual([]);
  });

  it('survives structuredClone and a JSON round trip unchanged', () => {
    expect(structuredClone(PRESET_CATALOG)).toStrictEqual(PRESET_CATALOG);
    expect(JSON.parse(JSON.stringify(PRESET_CATALOG))).toStrictEqual(PRESET_CATALOG);
  });

  it('is deeply frozen', () => {
    expect(notFrozen(PRESET_CATALOG)).toEqual([]);
    expect(notFrozen(presetsFor('transition'))).toEqual([]);
    expect(notFrozen(presetsFor('effect'))).toEqual([]);
  });
});

describe('preset IDs (CA5)', () => {
  const ids = PRESET_CATALOG.map((preset) => preset.id);

  it.each(ids)('%s is well formed and at most 64 characters', (id) => {
    expect(id).toMatch(ID_PATTERN);
    expect(id.length).toBeLessThanOrEqual(64);
  });

  it('are unique', () => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each([
    ['transition', 'transition'],
    ['pan-zoom', 'panzoom'],
  ] as const)('the %s slot starts its IDs with %s', (slot, firstSegment) => {
    const wrong = PRESET_CATALOG.filter(
      (preset) => preset.slot === slot && !preset.id.startsWith(`${firstSegment}.`),
    ).map((preset) => preset.id);

    expect(wrong).toEqual([]);
  });

  it.each(PRESET_CATALOG.map((preset) => [preset.id, preset] as const))(
    'core stores %s in its slot',
    (id, preset) => {
      const project = photoProject();
      const clipId = asClipId('clip-2');
      const result =
        preset.slot === 'transition'
          ? setTransition(project, { clipId, transition: { id } })
          : setPanZoom(project, {
              clipId,
              panZoom: {
                presetId: id,
                start: { x: 0, y: 0, width: 1, height: 1 },
                end: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
              },
            });

      expect(result.ok).toBe(true);
    },
  );
});

describe('lookup (CA4)', () => {
  const slots: PresetSlot[] = [
    'transition',
    'pan-zoom',
    'effect',
    'clip-fade',
    'text-entry',
    'text-exit',
  ];
  const known = [
    ['transition.blend.crossfade@1', 'transition'],
    ['panzoom.zoom-in.center@1', 'pan-zoom'],
  ];
  const table = PRESET_CATALOG.flatMap((preset) =>
    slots.map((slot) => [preset.id, slot, preset.slot === slot] as const),
  );

  it.each(table)('isKnownPreset(%s, %s) is %s', (id, slot, expected) => {
    expect(isKnownPreset(id, slot)).toBe(expected);
  });

  it('answers the known pairs and no others', () => {
    const answers = PRESET_CATALOG.flatMap((preset) =>
      slots.filter((slot) => isKnownPreset(preset.id, slot)).map((slot) => [preset.id, slot]),
    );

    expect(answers).toEqual(known);
  });

  it.each([
    ['__proto__'],
    ['toString'],
    ['constructor'],
    ['hasOwnProperty'],
    [''],
    ['transition.blend.crossfade@2'],
    ['transition.blend.crossfade'],
    ['Transition.Blend.Crossfade@1'],
    [`transition.blend.${'a'.repeat(65)}@1`],
  ])('%j is unknown', (id) => {
    expect(getPreset(id)).toBeUndefined();
    expect(slots.filter((slot) => isKnownPreset(id, slot))).toEqual([]);
  });

  it('has the type core asks for, so app-state passes it as it is', () => {
    const lookup: CompileContext['isKnownPreset'] = isKnownPreset;

    expect(lookup('panzoom.zoom-in.center@1', 'pan-zoom')).toBe(true);
  });

  it('finds an entry by ID and lists the entries of a slot', () => {
    expect(getPreset('panzoom.zoom-in.center@1')).toBe(PRESET_CATALOG[1]);
    expect(presetsFor('transition')).toStrictEqual([PRESET_CATALOG[0]]);
    expect(presetsFor('pan-zoom')).toStrictEqual([PRESET_CATALOG[1]]);
    expect(presetsFor('effect')).toStrictEqual([]);
  });

  it('returns the same objects on every call', () => {
    const entries: PresetMetadata[] = [...PRESET_CATALOG];

    expect(entries.every((preset) => getPreset(preset.id) === preset)).toBe(true);
    expect(presetsFor('transition')).toBe(presetsFor('transition'));
    expect(presetsFor('effect')).toBe(presetsFor('text-entry'));
    expect(presetsFor('pan-zoom')[0]).toBe(PRESET_CATALOG[1]);
  });

  it('resolves no Pan & Zoom for a transition preset', () => {
    const picture = { width: 4, height: 3 };

    expect(resolvePanZoom('transition.blend.crossfade@1', picture, { w: 16, h: 9 }, 'fit')).toBe(
      undefined,
    );
  });
});
