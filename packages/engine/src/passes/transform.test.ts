import type { PanZoomLayer } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { panZoomRegion } from './index';
import type { TopDownRect } from './index';

const ZOOM_IN = 'panzoom.zoom-in.center@1';
const FULL = { x: 0, y: 0, width: 1, height: 1 };
const ZOOMED = { x: 0.1, y: 0.2, width: 0.5, height: 0.3 };
const START = 1_000_000;
const END = 5_000_000;

const layerWith = (panZoom?: Partial<PanZoomLayer>, interval = { start: START, end: END }) => ({
  ...interval,
  panZoom: { presetId: ZOOM_IN, from: FULL, to: ZOOMED, ...panZoom },
});

const regionOf = (outcome: ReturnType<typeof panZoomRegion>): TopDownRect => {
  if (outcome.status !== 'applied') throw new Error(`expected a region, got ${outcome.status}`);
  return outcome.region;
};

const expectRegion = (actual: TopDownRect, expected: TopDownRect) => {
  expect(actual.left).toBeCloseTo(expected.left, 9);
  expect(actual.top).toBeCloseTo(expected.top, 9);
  expect(actual.width).toBeCloseTo(expected.width, 9);
  expect(actual.height).toBeCloseTo(expected.height, 9);
};

const picture = { width: 120, height: 80 };

describe('panZoomRegion: the rectangle at t', () => {
  it.each([
    ['the start', START, { left: 0, top: 0, width: 120, height: 80 }],
    ['half way', 3_000_000, { left: 6, top: 8, width: 90, height: 52 }],
    ['a quarter in', 2_000_000, { left: 3, top: 4, width: 105, height: 66 }],
    ['the end', END, { left: 12, top: 16, width: 60, height: 24 }],
  ])('interpolates linearly at %s', (_name, t, expected) => {
    expectRegion(regionOf(panZoomRegion(layerWith(), t, picture)), expected);
  });

  it('stays at the first rectangle before the layer and at the last after it', () => {
    expectRegion(regionOf(panZoomRegion(layerWith(), 0, picture)), {
      left: 0,
      top: 0,
      width: 120,
      height: 80,
    });
    expectRegion(regionOf(panZoomRegion(layerWith(), 99_000_000, picture)), {
      left: 12,
      top: 16,
      width: 60,
      height: 24,
    });
  });

  it('moves one frame at the last microsecond of the layer, not at its end', () => {
    const last = regionOf(panZoomRegion(layerWith(), END - 1, picture));

    expect(last.width).toBeGreaterThan(60);
    expect(last.width).toBeCloseTo(60, 4);
  });

  it('runs over the whole interval of the layer, whatever segment is drawn', () => {
    const wide = layerWith(undefined, { start: 0, end: 10_000_000 });

    expectRegion(regionOf(panZoomRegion(wide, 5_000_000, picture)), {
      left: 6,
      top: 8,
      width: 90,
      height: 52,
    });
  });

  it('shows the last rectangle for an interval that ends where it starts', () => {
    const empty = layerWith(undefined, { start: START, end: START });

    expectRegion(regionOf(panZoomRegion(empty, START, picture)), {
      left: 12,
      top: 16,
      width: 60,
      height: 24,
    });
  });

  it('scales the rectangle to an odd oriented picture', () => {
    expectRegion(regionOf(panZoomRegion(layerWith(), END, { width: 81, height: 121 })), {
      left: 8.1,
      top: 24.2,
      width: 40.5,
      height: 36.3,
    });
  });

  it('keeps the region inside the picture when interpolation rounds past an edge', () => {
    const edge = layerWith({
      from: { x: 0.7, y: 0.7, width: 0.3, height: 0.3 },
      to: { x: 0.1, y: 0.1, width: 0.9, height: 0.9 },
    });
    for (const size of [
      { width: 120, height: 80 },
      { width: 81, height: 121 },
      { width: 4097, height: 3001 },
    ]) {
      for (let step = 0; step <= 1000; step++) {
        const region = regionOf(panZoomRegion(edge, START + (step * (END - START)) / 1000, size));

        expect(region.left).toBeGreaterThanOrEqual(0);
        expect(region.top).toBeGreaterThanOrEqual(0);
        expect(region.left + region.width).toBeLessThanOrEqual(size.width);
        expect(region.top + region.height).toBeLessThanOrEqual(size.height);
      }
    }
  });
});

describe('panZoomRegion: no region', () => {
  it('is none for a layer without Pan & Zoom', () => {
    expect(panZoomRegion({ start: START, end: END }, START, picture)).toStrictEqual({
      status: 'none',
    });
  });

  it.each([
    ['an unknown ID', 'panzoom.zoom-in.nowhere@1'],
    ['a newer version', 'panzoom.zoom-in.center@2'],
    ['a transition ID', 'transition.blend.crossfade@1'],
    ['an empty ID', ''],
    ['an inherited property name', 'toString'],
    ['the prototype key', '__proto__'],
  ])('is unknown for %s', (_name, presetId) => {
    expect(panZoomRegion(layerWith({ presetId }), 3_000_000, picture)).toStrictEqual({
      status: 'unavailable',
      reason: 'unknown',
    });
  });

  const bad = [
    ['NaN', { ...ZOOMED, x: Number.NaN }],
    ['an infinite width', { ...ZOOMED, width: Number.POSITIVE_INFINITY }],
    ['a negative x', { ...ZOOMED, x: -0.1 }],
    ['a negative y', { ...ZOOMED, y: -0.1 }],
    ['a zero width', { ...ZOOMED, width: 0 }],
    ['a zero height', { ...ZOOMED, height: 0 }],
    ['x + width beyond 1', { ...ZOOMED, x: 0.6, width: 0.5 }],
    ['y + height beyond 1', { ...ZOOMED, y: 0.9, height: 0.2 }],
  ] as const;

  it.each(bad)('is invalid for %s in the end rectangle', (_name, rect) => {
    expect(panZoomRegion(layerWith({ to: rect }), 3_000_000, picture)).toStrictEqual({
      status: 'unavailable',
      reason: 'invalid',
    });
  });

  it.each(bad)('is invalid for %s in the start rectangle', (_name, rect) => {
    expect(panZoomRegion(layerWith({ from: rect }), START, picture)).toStrictEqual({
      status: 'unavailable',
      reason: 'invalid',
    });
  });

  it('accepts rectangles that touch the edges of the picture', () => {
    const edge = layerWith({ from: FULL, to: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 } });

    expect(panZoomRegion(edge, END, picture).status).toBe('applied');
  });

  it('reports an unknown preset before an invalid rectangle', () => {
    const both = layerWith({ presetId: 'panzoom.zoom-in.nowhere@1', to: { ...ZOOMED, width: 0 } });

    expect(panZoomRegion(both, START, picture)).toStrictEqual({
      status: 'unavailable',
      reason: 'unknown',
    });
  });
});
