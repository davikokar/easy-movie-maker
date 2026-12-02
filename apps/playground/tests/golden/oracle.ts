// An independent oracle: it restates the picture and the pipeline's rules and imports no
// playground or engine code, so a bug in either cannot hide in both.
export type Rgb = readonly [number, number, number];
export type Fit = 'fit' | 'fill';

export const RED: Rgb = [255, 0, 0];
export const GREEN: Rgb = [0, 255, 0];
export const BLUE: Rgb = [0, 0, 255];
export const YELLOW: Rgb = [255, 255, 0];
export const CYAN: Rgb = [0, 255, 255];
export const MAGENTA: Rgb = [255, 0, 255];
export const BLACK: Rgb = [0, 0, 0];
export const WHITE: Rgb = [255, 255, 255];

const FRAME_US = 40_000;

export const SIZES = {
  landscape: { width: 120, height: 80 },
  portrait: { width: 81, height: 121 },
  video: { width: 120, height: 80 },
} as const;
export type Source = keyof typeof SIZES;

export interface ClipCase {
  source: Source;
  sourceRotation: number;
  rotation: number;
  fit: Fit;
  duration: number;
  speed: number;
  sourceIn: number;
  start: number;
}

// Section 7's mapping: `in + round((t - start) × speed)`, limited to `out - 1`; then the frame number.
function videoFrameAt(clip: ClipCase, t: number): number {
  const out = clip.sourceIn + clip.duration * clip.speed;
  const sourceTime = Math.min(clip.sourceIn + Math.round((t - clip.start) * clip.speed), out - 1);
  return Math.floor(sourceTime / FRAME_US);
}

export function ringColor(clip: ClipCase, t: number): Rgb {
  if (clip.source !== 'video') return CYAN;
  const step = videoFrameAt(clip, t) % 32;
  return [8 * step + 4, 251 - 8 * step, 128];
}

// The picture at a point of a `width × height` source: a ring around four quadrants.
function pictureColor(width: number, height: number, x: number, y: number, ring: Rgb): Rgb {
  const edge = Math.round(0.1 * Math.min(width, height));
  if (x < edge || y < edge || x >= width - edge || y >= height - edge) return ring;
  if (y < Math.floor(height / 2)) return x < Math.floor(width / 2) ? RED : GREEN;
  return x < Math.floor(width / 2) ? BLUE : YELLOW;
}

export interface Flaw {
  mirror?: boolean;
  shiftX?: number;
  shiftY?: number;
}

// What the output should show at pixel (X, Y), from the rules alone.
export function expectation(
  canvas: { width: number; height: number },
  background: Rgb,
  clip: ClipCase,
  ring: Rgb,
  flaw: Flaw = {},
) {
  const turns = (clip.rotation + clip.sourceRotation) % 360;
  const { width: w, height: h } = SIZES[clip.source];
  const swapped = turns === 90 || turns === 270;
  const orientedWidth = swapped ? h : w;
  const orientedHeight = swapped ? w : h;
  const scaleX = canvas.width / orientedWidth;
  const scaleY = canvas.height / orientedHeight;
  const scale = clip.fit === 'fit' ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
  const rect = {
    width: Math.min(canvas.width, Math.round(orientedWidth * scale)),
    height: Math.min(canvas.height, Math.round(orientedHeight * scale)),
    left: 0,
    top: 0,
  };
  rect.left = Math.floor((canvas.width - rect.width) / 2);
  rect.top = Math.floor((canvas.height - rect.height) / 2);

  const at = (rawX: number, rawY: number): Rgb => {
    const x = rawX - (flaw.shiftX ?? 0);
    const y = rawY - (flaw.shiftY ?? 0);
    let u: number;
    let v: number;
    if (clip.fit === 'fit') {
      const outside =
        x < rect.left || x >= rect.left + rect.width || y < rect.top || y >= rect.top + rect.height;
      if (outside) return background;
      u = ((x + 0.5 - rect.left) / rect.width) * orientedWidth;
      v = ((y + 0.5 - rect.top) / rect.height) * orientedHeight;
    } else {
      u = orientedWidth / 2 + (x + 0.5 - canvas.width / 2) / scale;
      v = orientedHeight / 2 + (y + 0.5 - canvas.height / 2) / scale;
    }
    // A rotation turns clockwise; this undoes it to find the point of the upright source.
    const [sx, sy] =
      turns === 0
        ? [u, v]
        : turns === 90
          ? [v, h - u]
          : turns === 180
            ? [w - u, h - v]
            : [w - v, u];
    return pictureColor(w, h, flaw.mirror ? w - sx : sx, sy, ring);
  };
  return { at, rect, scale };
}

export const same = (a: Rgb, b: Rgb): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

// A sample counts only where the rules give one colour all round it, so a blend at an edge never decides.
export function colorAwayFromEdges(
  at: (x: number, y: number) => Rgb,
  x: number,
  y: number,
  margin: number,
): Rgb | undefined {
  const centre = at(x, y);
  for (const dx of [-margin, 0, margin]) {
    for (const dy of [-margin, 0, margin]) {
      if (!same(at(x + dx, y + dy), centre)) return undefined;
    }
  }
  return centre;
}
