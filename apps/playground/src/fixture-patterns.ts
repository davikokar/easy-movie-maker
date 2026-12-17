export type Rgb = readonly [number, number, number];

export interface PatternRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly color: Rgb;
}

export const RED: Rgb = [255, 0, 0];
export const GREEN: Rgb = [0, 255, 0];
export const BLUE: Rgb = [0, 0, 255];
export const YELLOW: Rgb = [255, 255, 0];
export const PHOTO_RING: Rgb = [0, 255, 255];
export const MAGENTA: Rgb = [255, 0, 255];
export const WHITE: Rgb = [255, 255, 255];
export const BLACK: Rgb = [0, 0, 0];

/** Sizes of the fixture pictures; `portrait` is odd on purpose. */
export const PICTURE_SIZES = {
  landscape: { width: 120, height: 80 },
  portrait: { width: 81, height: 121 },
  video: { width: 120, height: 80 },
} as const;
export type PictureName = keyof typeof PICTURE_SIZES;

export const OVERSIZE_HEIGHT = 256;

/** The sync pattern's flash and its rest: one colour over a 16 by 9 picture. */
export const SOLID_PICTURES = {
  white: { width: 16, height: 9, color: WHITE },
  black: { width: 16, height: 9, color: BLACK },
} as const;
export type SolidName = keyof typeof SOLID_PICTURES;
/** The fixture video runs at 25 frames per second: frame `n` covers `[40 000 n, 40 000 (n + 1))`. */
export const FRAME_DURATION_US = 40_000;

/** The `fixture:<name>` sources the fixture source serves; any other asset is missing. */
export const FIXTURE_SOURCE_NAMES = [
  'landscape',
  'portrait',
  'video',
  'oversize',
  'white',
  'black',
  'none',
  'error',
] as const;

export const ringThickness = (width: number, height: number): number =>
  Math.round(0.1 * Math.min(width, height));

/** The ring of video frame `frame` tells which frame was drawn. */
export function videoRingColor(frame: number): Rgb {
  const step = frame % 32;
  return [8 * step + 4, 251 - 8 * step, 128];
}

export const cssColor = ([red, green, blue]: Rgb): string => `rgb(${red}, ${green}, ${blue})`;

/** A ring around four quadrants; painting the rectangles in order draws the picture. */
export function patternRects(width: number, height: number, ring: Rgb): readonly PatternRect[] {
  const edge = ringThickness(width, height);
  const splitX = Math.floor(width / 2);
  const splitY = Math.floor(height / 2);
  const right = width - edge;
  const bottom = height - edge;
  return [
    { x: 0, y: 0, width, height, color: ring },
    { x: edge, y: edge, width: splitX - edge, height: splitY - edge, color: RED },
    { x: splitX, y: edge, width: right - splitX, height: splitY - edge, color: GREEN },
    { x: edge, y: splitY, width: splitX - edge, height: bottom - splitY, color: BLUE },
    { x: splitX, y: splitY, width: right - splitX, height: bottom - splitY, color: YELLOW },
  ];
}
