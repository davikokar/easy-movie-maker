import type { Rotation } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import {
  composeOrientation,
  exifOrientation,
  orientedSize,
  orientedToSourceMatrix,
  rotationOrientation,
  uploadToTargetMatrix,
} from './index';
import type { Orientation } from './index';

// A 2×2 picture as [top left, top right, bottom left, bottom right]; the source is R G / B Y.
type Picture = readonly [string, string, string, string];
const SOURCE: Picture = ['R', 'G', 'B', 'Y'];
const mirrored = ([a, b, c, d]: Picture): Picture => [b, a, d, c];
const turnedClockwise = ([a, b, c, d]: Picture): Picture => [c, a, d, b];

// The picture an orientation gives, found by looking up the source pixel under each quarter of the oriented picture.
function pictureOf(orientation: Orientation, source: Picture = SOURCE): Picture {
  const matrix = orientedToSourceMatrix(orientation);
  const at = (x: number, y: number) => {
    const s = matrix[0] * x + matrix[2] * y + matrix[4];
    const r = matrix[1] * x + matrix[3] * y + matrix[5];
    return source[(r < 0.5 ? 0 : 2) + (s < 0.5 ? 0 : 1)]!;
  };
  return [at(0.25, 0.25), at(0.75, 0.25), at(0.25, 0.75), at(0.75, 0.75)];
}

// Independent of the module: the picture a mirror and quarter turns give, applied literally.
function appliedTo(orientation: Orientation, picture: Picture): Picture {
  let result = orientation.mirror ? mirrored(picture) : picture;
  for (let turn = 0; turn < orientation.turns; turn++) result = turnedClockwise(result);
  return result;
}

const ALL_ORIENTATIONS: Orientation[] = [false, true].flatMap((mirror) =>
  ([0, 1, 2, 3] as const).map((turns) => ({ mirror, turns })),
);

describe('exifOrientation (O1)', () => {
  it.each([
    [1, { mirror: false, turns: 0 }, 'RGBY'],
    [2, { mirror: true, turns: 0 }, 'GRYB'],
    [3, { mirror: false, turns: 2 }, 'YBGR'],
    [4, { mirror: true, turns: 2 }, 'BYRG'],
    [5, { mirror: true, turns: 3 }, 'RBGY'],
    [6, { mirror: false, turns: 1 }, 'BRYG'],
    [7, { mirror: true, turns: 1 }, 'YGBR'],
    [8, { mirror: false, turns: 3 }, 'GYRB'],
  ] as const)('value %i is %j and shows the picture %s', (value, element, picture) => {
    const orientation = exifOrientation(value);

    expect(orientation).toEqual(element);
    expect(pictureOf(orientation).join('')).toBe(picture);
  });
});

describe('rotationOrientation (Q2.13)', () => {
  it.each([
    [0, 'RGBY'],
    [90, 'BRYG'],
    [180, 'YBGR'],
    [270, 'GYRB'],
  ] as const)('a rotation of %i turns the picture clockwise to %s', (rotation, picture) => {
    expect(pictureOf(rotationOrientation(rotation)).join('')).toBe(picture);
  });
});

describe('orientedSize (O3)', () => {
  it.each(ALL_ORIENTATIONS.map((orientation) => [orientation] as const))(
    'swaps width and height exactly for an odd number of quarter turns: %j',
    (orientation) => {
      const size = orientedSize(orientation, 120, 80);

      expect(size).toEqual(
        orientation.turns % 2 === 1 ? { width: 80, height: 120 } : { width: 120, height: 80 },
      );
    },
  );
});

describe('the group laws (T10)', () => {
  it('every element shows the picture of a literal mirror and turns', () => {
    for (const orientation of ALL_ORIENTATIONS) {
      expect(pictureOf(orientation)).toEqual(appliedTo(orientation, SOURCE));
    }
  });

  it('composing two elements shows the second applied to the picture of the first, for all 64 pairs', () => {
    for (const first of ALL_ORIENTATIONS) {
      for (const then of ALL_ORIENTATIONS) {
        const composed = composeOrientation(first, then);

        expect(pictureOf(composed)).toEqual(appliedTo(then, pictureOf(first)));
      }
    }
  });

  it('four quarter turns are the identity', () => {
    const quarter = rotationOrientation(90);
    let turned = rotationOrientation(0);
    for (let turn = 0; turn < 4; turn++) turned = composeOrientation(turned, quarter);

    expect(turned).toEqual({ mirror: false, turns: 0 });
  });

  it('EXIF 6 and then a rotation of 270 is the identity', () => {
    const composed = composeOrientation(exifOrientation(6), rotationOrientation(270));

    expect(composed).toEqual({ mirror: false, turns: 0 });
  });

  it('a mirror twice is the identity', () => {
    const composed = composeOrientation(exifOrientation(2), exifOrientation(2));

    expect(composed).toEqual({ mirror: false, turns: 0 });
  });

  it('the order matters once a mirror is involved', () => {
    const mirror = exifOrientation(2);
    const turn = rotationOrientation(90);

    expect(composeOrientation(mirror, turn)).not.toEqual(composeOrientation(turn, mirror));
    expect(pictureOf(composeOrientation(mirror, turn))).toEqual(appliedTo(turn, pictureOf(mirror)));
  });

  it('the order does not matter between rotations', () => {
    const rotations: Rotation[] = [0, 90, 180, 270];
    for (const first of rotations) {
      for (const then of rotations) {
        const forward = composeOrientation(rotationOrientation(first), rotationOrientation(then));
        const backward = composeOrientation(rotationOrientation(then), rotationOrientation(first));

        expect(forward).toEqual(backward);
      }
    }
  });
});

describe('the matrices (O4)', () => {
  it('the identity maps the oriented picture onto the source unchanged', () => {
    expect(orientedToSourceMatrix(exifOrientation(1))).toEqual([1, 0, 0, 1, 0, 0]);
  });

  it('the upload matrix of the identity is the flip of rows: texture row t = 1 − v', () => {
    expect(uploadToTargetMatrix(exifOrientation(1))).toEqual([1, 0, 0, -1, 0, 1]);
  });

  it('a clockwise quarter turn takes the source row 0 to the right column', () => {
    // The oriented picture's right column (X = 1) shows the source's top row (r = 0).
    const [a, b, c, d, e, f] = orientedToSourceMatrix(rotationOrientation(90));
    const atRightTop = [a * 1 + c * 0 + e, b * 1 + d * 0 + f];

    expect(atRightTop).toEqual([0, 0]);
  });

  it('holds no negative zero', () => {
    for (const orientation of ALL_ORIENTATIONS) {
      for (const value of [
        ...orientedToSourceMatrix(orientation),
        ...uploadToTargetMatrix(orientation),
      ]) {
        expect(Object.is(value, -0)).toBe(false);
      }
    }
  });

  it('the upload matrix shows the same picture as the oriented-to-source matrix with rows flipped', () => {
    for (const orientation of ALL_ORIENTATIONS) {
      const [a, b, c, d, e, f] = uploadToTargetMatrix(orientation);
      // Target pixel (u, v) with v upward; the picture's top row is v near 1.
      const at = (u: number, v: number) => {
        const s = a * u + c * v + e;
        const t = b * u + d * v + f;
        return SOURCE[(t < 0.5 ? 0 : 2) + (s < 0.5 ? 0 : 1)]!;
      };
      const shown = [at(0.25, 0.75), at(0.75, 0.75), at(0.25, 0.25), at(0.75, 0.25)].join('');

      expect(shown).toBe(pictureOf(orientation).join(''));
    }
  });
});
