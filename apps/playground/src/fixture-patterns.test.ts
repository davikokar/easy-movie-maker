import { describe, expect, it } from 'vitest';

import {
  BLACK,
  BLUE,
  FIXTURE_SOURCE_NAMES,
  GREEN,
  PHOTO_RING,
  PICTURE_SIZES,
  RED,
  SOLID_PICTURES,
  WHITE,
  YELLOW,
  cssColor,
  patternRects,
  ringThickness,
  videoRingColor,
} from './fixture-patterns';
import type { Rgb } from './fixture-patterns';

// Paints the rectangles in order on a grid, the way the fixture source paints a canvas.
function paintGrid(width: number, height: number, ring: Rgb): Rgb[][] {
  const grid: Rgb[][] = Array.from({ length: height }, () => []);
  for (const rect of patternRects(width, height, ring)) {
    for (let y = rect.y; y < rect.y + rect.height; y += 1) {
      for (let x = rect.x; x < rect.x + rect.width; x += 1) grid[y]![x] = rect.color;
    }
  }
  return grid;
}

describe('the fixture pattern (A7)', () => {
  it.each([
    ['120×80 landscape', 120, 80, 8],
    ['81×121 portrait', 81, 121, 8],
    ['10×10', 10, 10, 1],
    ['25×50', 25, 50, 3],
  ])('has a ring of round(0.1 × the shorter side) on %s', (_label, width, height, ring) => {
    expect(ringThickness(width, height)).toBe(ring);
  });

  it.each([
    ['landscape', PICTURE_SIZES.landscape],
    ['portrait', PICTURE_SIZES.portrait],
    ['video', PICTURE_SIZES.video],
  ] as const)(
    'paints every pixel of the %s picture: a ring and four quadrants split at the floor of the half',
    (_label, { width, height }) => {
      const grid = paintGrid(width, height, PHOTO_RING);
      const edge = ringThickness(width, height);
      const splitX = Math.floor(width / 2);
      const splitY = Math.floor(height / 2);
      const wrong: string[] = [];

      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const inRing = x < edge || y < edge || x >= width - edge || y >= height - edge;
          const expected = inRing
            ? PHOTO_RING
            : y < splitY
              ? x < splitX
                ? RED
                : GREEN
              : x < splitX
                ? BLUE
                : YELLOW;
          if (grid[y]?.[x] !== expected) wrong.push(`${x},${y}`);
        }
      }

      expect(wrong).toEqual([]);
    },
  );

  it('puts the extra pixel of an odd size in the right and bottom quadrants (81×121)', () => {
    const grid = paintGrid(81, 121, PHOTO_RING);

    expect([grid[20]?.[39], grid[20]?.[40]]).toEqual([RED, GREEN]);
    expect([grid[59]?.[20], grid[60]?.[20]]).toEqual([RED, BLUE]);
    expect(grid[100]?.[80 - 8]).toBe(YELLOW);
    expect(grid[100]?.[80 - 7]).toBe(PHOTO_RING);
  });

  it('keeps the ring colour of a video frame: frames 0, 31, and 32 (A7)', () => {
    expect(videoRingColor(0)).toEqual([4, 251, 128]);
    expect(videoRingColor(31)).toEqual([252, 3, 128]);
    expect(videoRingColor(32)).toEqual([4, 251, 128]);
  });

  it('gives each of 32 consecutive video frames its own ring colour', () => {
    const colours = new Set(
      Array.from({ length: 32 }, (_, frame) => cssColor(videoRingColor(frame))),
    );

    expect(colours.size).toBe(32);
  });

  it('writes a colour as CSS', () => {
    expect(cssColor([1, 2, 3])).toBe('rgb(1, 2, 3)');
  });
});

describe('the sync pattern pictures (SP2)', () => {
  it('has a white and a black picture, each 16 by 9, served as fixture sources', () => {
    expect(SOLID_PICTURES).toEqual({
      white: { width: 16, height: 9, color: WHITE },
      black: { width: 16, height: 9, color: BLACK },
    });
    expect(WHITE).toEqual([255, 255, 255]);
    expect(BLACK).toEqual([0, 0, 0]);
    expect(FIXTURE_SOURCE_NAMES).toContain('white');
    expect(FIXTURE_SOURCE_NAMES).toContain('black');
  });
});
