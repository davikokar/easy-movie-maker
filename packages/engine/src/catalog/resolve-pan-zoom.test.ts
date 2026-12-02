import { CURRENT_SCHEMA_VERSION, asAssetId, asClipId, setPanZoom } from '@moviemaker/core';
import type { MediaFit, Project, Rect } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { resolvePanZoom } from './index';

const PRESET = 'panzoom.zoom-in.center@1';
const SCALE = 0.8;
const NEAR = 1e-12;

const pictures = [
  ['landscape', 4000, 3000],
  ['portrait', 3000, 4000],
  ['square', 1000, 1000],
  ['100 000 x 1', 100_000, 1],
  ['1 x 100 000', 1, 100_000],
] as const;
const canvases = [
  ['16:9', 16, 9],
  ['4:3', 4, 3],
  ['1:1', 1, 1],
] as const;
const fits: MediaFit[] = ['fit', 'fill'];

const rows = pictures.flatMap(([pictureName, width, height]) =>
  canvases.flatMap(([canvasName, w, h]) =>
    fits.map((fit) => ({
      label: `${pictureName} on ${canvasName}, ${fit}`,
      width,
      height,
      w,
      h,
      fit,
    })),
  ),
);

const project = (): Project => {
  const photo = asAssetId('photo-1');
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: 'project-1',
    name: 'One photo',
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
    sequence: [
      {
        id: asClipId('clip-1'),
        kind: 'photo',
        assetId: photo,
        duration: 4_000_000,
        rotation: 0,
        effects: [],
      },
    ],
    captions: [],
    music: [],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
};

// The base frame, restated: the whole picture for fit, the largest centred crop of the canvas's proportions for fill.
const baseFrame = (width: number, height: number, w: number, h: number, fit: MediaFit): Rect => {
  if (fit === 'fit') return { x: 0, y: 0, width: 1, height: 1 };
  const a = width / height / (w / h);
  return a > 1
    ? { x: (1 - 1 / a) / 2, y: 0, width: 1 / a, height: 1 }
    : { x: 0, y: (1 - a) / 2, width: 1, height: a };
};

const differs = (a: Rect, b: Rect) =>
  [a.x - b.x, a.y - b.y, a.width - b.width, a.height - b.height].some(
    (gap) => !(Math.abs(gap) <= NEAR),
  );

describe('resolvePanZoom (CA7)', () => {
  it('gives Zoom In — Center on a fit picture as the whole picture, then 80 % of it about the centre', () => {
    const rects = resolvePanZoom(PRESET, { width: 4000, height: 3000 }, { w: 16, h: 9 }, 'fit');

    expect(rects?.start).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(rects?.end.x).toBeCloseTo(0.1, 12);
    expect(rects?.end.y).toBeCloseTo(0.1, 12);
    expect(rects?.end.width).toBeCloseTo(0.8, 12);
    expect(rects?.end.height).toBeCloseTo(0.8, 12);
  });

  it('gives a 4:3 picture on a 16:9 canvas, filled, a 3/4-high band, then 80 % of it', () => {
    const rects = resolvePanZoom(PRESET, { width: 4000, height: 3000 }, { w: 16, h: 9 }, 'fill');

    expect(rects?.start).toEqual({ x: 0, y: 0.125, width: 1, height: 0.75 });
    expect(rects?.end.x).toBeCloseTo(0.1, 12);
    expect(rects?.end.y).toBeCloseTo(0.2, 12);
    expect(rects?.end.width).toBeCloseTo(0.8, 12);
    expect(rects?.end.height).toBeCloseTo(0.6, 12);
  });

  it.each(rows)('every rectangle for $label is accepted by setPanZoom', (row) => {
    const rects = resolvePanZoom(
      PRESET,
      { width: row.width, height: row.height },
      { w: row.w, h: row.h },
      row.fit,
    );
    if (rects === undefined) throw new Error('the preset must resolve');

    const result = setPanZoom(project(), {
      clipId: asClipId('clip-1'),
      panZoom: { presetId: PRESET, ...rects },
    });

    expect(result.ok).toBe(true);
  });

  it('keeps fit rectangles square in the picture and fill rectangles in the canvas proportions', () => {
    const problems: string[] = [];
    for (const row of rows) {
      const rects = resolvePanZoom(
        PRESET,
        { width: row.width, height: row.height },
        { w: row.w, h: row.h },
        row.fit,
      );
      for (const [name, rect] of Object.entries(rects ?? {})) {
        if (row.fit === 'fit') {
          if (rect.width !== rect.height) problems.push(`${row.label} ${name}: not square`);
        } else {
          const aspect = (rect.width * row.width) / (rect.height * row.height);
          const wanted = row.w / row.h;
          if (!(Math.abs(aspect - wanted) <= NEAR * wanted)) {
            problems.push(`${row.label} ${name}: ${aspect}`);
          }
        }
      }
    }

    expect(problems).toEqual([]);
  });

  it('starts at the base frame and ends at it scaled about its centre by 80 %', () => {
    const problems: string[] = [];
    for (const row of rows) {
      const rects = resolvePanZoom(
        PRESET,
        { width: row.width, height: row.height },
        { w: row.w, h: row.h },
        row.fit,
      );
      const base = baseFrame(row.width, row.height, row.w, row.h, row.fit);
      const scaled: Rect = {
        x: base.x + (base.width * (1 - SCALE)) / 2,
        y: base.y + (base.height * (1 - SCALE)) / 2,
        width: base.width * SCALE,
        height: base.height * SCALE,
      };
      if (rects === undefined || differs(rects.start, base)) problems.push(`${row.label} start`);
      if (rects === undefined || differs(rects.end, scaled)) problems.push(`${row.label} end`);
    }

    expect(problems).toEqual([]);
  });

  it.each([
    ['__proto__'],
    ['toString'],
    [''],
    ['panzoom.zoom-in.center@2'],
    ['transition.blend.crossfade@1'],
  ])('gives nothing for %j, which is not a known pan-zoom preset', (id) => {
    expect(resolvePanZoom(id, { width: 4, height: 3 }, { w: 16, h: 9 }, 'fit')).toBeUndefined();
  });
});
