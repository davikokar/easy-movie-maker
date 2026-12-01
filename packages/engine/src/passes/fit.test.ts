import { describe, expect, it } from 'vitest';

import { fitDraw, fitPlacement } from './index';

const SOURCES = [
  [120, 80],
  [80, 120],
  [81, 121],
  [121, 81],
] as const;
const OUTPUTS = [
  [640, 360],
  [640, 480],
  [641, 361],
] as const;
const rows = SOURCES.flatMap(([width, height]) =>
  OUTPUTS.map(([outputWidth, outputHeight]) => [width, height, outputWidth, outputHeight] as const),
);

describe('fit (F1, F2)', () => {
  it.each(rows)(
    'shows a %ix%i picture whole in %ix%i, centred, with an exact aspect',
    (w, h, outputWidth, outputHeight) => {
      const { destination, source } = fitPlacement('fit', w, h, outputWidth, outputHeight);

      expect(source).toEqual({ left: 0, top: 0, width: w, height: h });
      expect(destination.left).toBeGreaterThanOrEqual(0);
      expect(destination.top).toBeGreaterThanOrEqual(0);
      expect(destination.left + destination.width).toBeLessThanOrEqual(outputWidth);
      expect(destination.top + destination.height).toBeLessThanOrEqual(outputHeight);
      // Touches two opposite edges.
      expect(destination.width === outputWidth || destination.height === outputHeight).toBe(true);
      // Centred within one pixel, the extra pixel in the right or bottom bar.
      const right = outputWidth - destination.left - destination.width;
      const bottom = outputHeight - destination.top - destination.height;
      expect(right - destination.left).toBeGreaterThanOrEqual(0);
      expect(right - destination.left).toBeLessThanOrEqual(1);
      expect(bottom - destination.top).toBeGreaterThanOrEqual(0);
      expect(bottom - destination.top).toBeLessThanOrEqual(1);
      // Aspect within one pixel of the source's.
      expect(Math.abs(destination.width * h - destination.height * w)).toBeLessThanOrEqual(
        (w + h) / 2,
      );
    },
  );

  it('fits 120x80 in 640x360 as 540x360 at left 50', () => {
    expect(fitPlacement('fit', 120, 80, 640, 360).destination).toEqual({
      left: 50,
      top: 0,
      width: 540,
      height: 360,
    });
  });

  it('fits an odd 81x121 in 640x360 with the extra pixel of the odd remainder in the right bar', () => {
    const { destination } = fitPlacement('fit', 81, 121, 640, 360);

    expect(destination).toEqual({ left: 199, top: 0, width: 241, height: 360 });
  });

  it('fits a wide picture in an odd output with the extra pixel in the bottom bar', () => {
    const { destination } = fitPlacement('fit', 240, 80, 641, 361);

    expect(destination).toEqual({ left: 0, top: 73, width: 641, height: 214 });
    expect(361 - destination.top - destination.height).toBe(74);
  });

  it('leaves no bar for a source of the output aspect', () => {
    expect(fitPlacement('fit', 160, 90, 640, 360).destination).toEqual({
      left: 0,
      top: 0,
      width: 640,
      height: 360,
    });
  });

  it('draws a 1x1 source as the whole output', () => {
    expect(fitPlacement('fit', 1, 1, 360, 360).destination).toEqual({
      left: 0,
      top: 0,
      width: 360,
      height: 360,
    });
  });

  it('fits an extreme aspect, 8193x256 in 640x360, keeping at least one row', () => {
    const { destination } = fitPlacement('fit', 8193, 256, 640, 360);

    expect(destination.width).toBe(640);
    expect(destination.height).toBe(20);
    expect(destination.top).toBe(170);
  });

  it('keeps at least one pixel for an extreme aspect that would round to none', () => {
    expect(fitPlacement('fit', 100_000, 1, 640, 360).destination.height).toBe(1);
  });
});

describe('fill (F1, F3)', () => {
  it.each(rows)(
    'covers a %ix%i picture over %ix%i, cropping around the centre',
    (w, h, outputWidth, outputHeight) => {
      const { destination, source } = fitPlacement('fill', w, h, outputWidth, outputHeight);

      expect(destination).toEqual({ left: 0, top: 0, width: outputWidth, height: outputHeight });
      expect(source.left).toBeGreaterThanOrEqual(0);
      expect(source.top).toBeGreaterThanOrEqual(0);
      expect(source.left + source.width).toBeLessThanOrEqual(w + 1e-9);
      expect(source.top + source.height).toBeLessThanOrEqual(h + 1e-9);
      // Centred.
      expect(source.left).toBeCloseTo(w - source.left - source.width, 9);
      expect(source.top).toBeCloseTo(h - source.top - source.height, 9);
      // The crop has the output's aspect and keeps one whole side of the picture.
      expect(source.width / source.height).toBeCloseTo(outputWidth / outputHeight, 9);
      expect(Math.abs(source.width - w) < 1e-9 || Math.abs(source.height - h) < 1e-9).toBe(true);
    },
  );

  it('crops 120x80 on 640x480 to the middle 106.67 columns', () => {
    const { source } = fitPlacement('fill', 120, 80, 640, 480);

    expect(source.left).toBeCloseTo(20 / 3, 9);
    expect(source.width).toBeCloseTo(320 / 3, 9);
    expect(source.top).toBe(0);
    expect(source.height).toBe(80);
  });

  it('crops 80x120 on 640x360 to the middle rows', () => {
    const { source } = fitPlacement('fill', 80, 120, 640, 360);

    expect(source.left).toBe(0);
    expect(source.width).toBe(80);
    expect(source.height).toBeCloseTo(45, 9);
    expect(source.top).toBeCloseTo(37.5, 9);
  });

  it('crops nothing for a source of the output aspect', () => {
    expect(fitPlacement('fill', 160, 90, 640, 360).source).toEqual({
      left: 0,
      top: 0,
      width: 160,
      height: 90,
    });
  });

  it('covers with an extreme aspect, 8193x256 on 640x360', () => {
    const { source } = fitPlacement('fill', 8193, 256, 640, 360);

    expect(source.height).toBe(256);
    expect(source.width).toBeCloseTo((256 * 640) / 360, 9);
  });
});

describe('fitDraw', () => {
  it('draws the whole picture to the whole output with the unit matrix', () => {
    expect(fitDraw('fit', 160, 90, 640, 360)).toEqual({
      destination: { x: 0, y: 0, width: 640, height: 360 },
      matrix: [1, 0, 0, 1, 0, 0],
    });
  });

  it('measures the destination from the bottom: the extra pixel of the odd remainder lies in the lower bars', () => {
    const { destination } = fitDraw('fit', 120, 80, 640, 480);

    // 640x427 with 26 rows above and 27 below.
    expect(destination).toEqual({ x: 0, y: 27, width: 640, height: 427 });
  });

  it('samples the cropped part of a fill from the bottom-up picture', () => {
    const { destination, matrix } = fitDraw('fill', 80, 120, 640, 360);

    expect(destination).toEqual({ x: 0, y: 0, width: 640, height: 360 });
    expect(matrix[0]).toBe(1);
    expect(matrix[3]).toBeCloseTo(45 / 120, 9);
    expect(matrix[5]).toBeCloseTo(1 - (37.5 + 45) / 120, 9);
  });
});
