import type { PhotoMetadata, Rotation } from '@moviemaker/core';
import type { ImageMatrix } from '../backend/index';

/** A mirror (horizontal, applied first) and then `turns` clockwise quarter turns (O1). */
export interface Orientation {
  readonly mirror: boolean;
  readonly turns: 0 | 1 | 2 | 3;
}

export const IDENTITY_ORIENTATION: Orientation = { mirror: false, turns: 0 };

const TURNS: readonly (0 | 1 | 2 | 3)[] = [0, 1, 2, 3];

// EXIF value 1 to 8, indexed by value - 1.
const EXIF_ORIENTATIONS: readonly Orientation[] = [
  { mirror: false, turns: 0 },
  { mirror: true, turns: 0 },
  { mirror: false, turns: 2 },
  { mirror: true, turns: 2 },
  { mirror: true, turns: 3 },
  { mirror: false, turns: 1 },
  { mirror: true, turns: 1 },
  { mirror: false, turns: 3 },
];

export function exifOrientation(value: PhotoMetadata['orientation']): Orientation {
  return EXIF_ORIENTATIONS[value - 1]!;
}

/** A `Rotation` of 90 is a quarter turn clockwise (Q2.13). */
export function rotationOrientation(rotation: Rotation): Orientation {
  return { mirror: false, turns: TURNS[rotation / 90]! };
}

/** Applies `first`, then `then`; a mirror after a turn reverses the turn. */
export function composeOrientation(first: Orientation, then: Orientation): Orientation {
  const turns = (then.turns + (then.mirror ? -first.turns : first.turns) + 4) % 4;
  return { mirror: first.mirror !== then.mirror, turns: TURNS[turns]! };
}

/** O3: an odd number of quarter turns swaps width and height. */
export function orientedSize(
  orientation: Orientation,
  width: number,
  height: number,
): { readonly width: number; readonly height: number } {
  return orientation.turns % 2 === 1 ? { width: height, height: width } : { width, height };
}

// Points of the unit square, centred on the origin, y downward.
type Point = readonly [number, number];

const turnCounterClockwise = ([x, y]: Point): Point => [y, -x];

/** Where a point of the oriented picture lies in the source picture. */
function sourcePoint(orientation: Orientation, oriented: Point): Point {
  let point = oriented;
  for (let turn = 0; turn < orientation.turns; turn++) point = turnCounterClockwise(point);
  return orientation.mirror ? [-point[0], point[1]] : point;
}

// Turns a negative zero into zero.
const clean = (value: number): number => (value === 0 ? 0 : value);

/**
 * The affine map from the oriented picture to the source picture, both normalized with the origin at the top left and
 * y downward: `s = a·X + c·Y + e`, `r = b·X + d·Y + f`.
 */
export function orientedToSourceMatrix(orientation: Orientation): ImageMatrix {
  const at = (x: number, y: number) => sourcePoint(orientation, [x - 0.5, y - 0.5]);
  const origin = at(0, 0);
  const right = at(1, 0);
  const down = at(0, 1);
  return [
    clean(right[0] - origin[0]),
    clean(right[1] - origin[1]),
    clean(down[0] - origin[0]),
    clean(down[1] - origin[1]),
    clean(origin[0] + 0.5),
    clean(origin[1] + 0.5),
  ];
}

/**
 * O4: from the unit square of a target (origin at the bottom left, v upward) to the coordinates of a texture uploaded
 * top down. This is the one place that flips.
 */
export function uploadToTargetMatrix(orientation: Orientation): ImageMatrix {
  const [a, b, c, d, e, f] = orientedToSourceMatrix(orientation);
  // X = u, Y = 1 - v.
  return [clean(a), clean(b), clean(-c), clean(-d), clean(c + e), clean(d + f)];
}
