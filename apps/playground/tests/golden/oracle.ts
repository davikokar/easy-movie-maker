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
  panZoom?: PanZoomCase;
}

// Keyframes in the unit square of the oriented picture, origin top left, at the clip's start and end.
export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface PanZoomCase {
  from: Rectangle;
  to: Rectangle;
}

// A part of the oriented picture, in its pixels, origin top left.
export interface Region {
  left: number;
  top: number;
  width: number;
  height: number;
}

// Zoom In, Center: the whole picture (`fit`) or the largest centred frame of the canvas's proportions
// (`fill`), then the same frame at 80 % about its centre.
export function zoomInCenter(
  picture: { width: number; height: number },
  aspect: { w: number; h: number },
  fit: Fit,
): PanZoomCase {
  let from: Rectangle = { x: 0, y: 0, width: 1, height: 1 };
  if (fit === 'fill') {
    const a = picture.width / picture.height / (aspect.w / aspect.h);
    from =
      a > 1
        ? { x: (1 - 1 / a) / 2, y: 0, width: 1 / a, height: 1 }
        : { x: 0, y: (1 - a) / 2, width: 1, height: a };
  }
  const width = from.width * 0.8;
  const height = from.height * 0.8;
  return {
    from,
    to: {
      x: from.x + (from.width - width) / 2,
      y: from.y + (from.height - height) / 2,
      width,
      height,
    },
  };
}

export interface ZoomFlaw {
  reversed?: boolean;
  ignored?: boolean;
  eased?: boolean;
  // Progress measured over this interval instead of the clip's own.
  interval?: { start: number; duration: number };
}

export const clipCase = (
  source: Source,
  rotation: number,
  fit: Fit,
  start: number,
  duration: number,
): ClipCase => ({
  source,
  sourceRotation: 0,
  rotation,
  fit,
  duration,
  speed: 1,
  sourceIn: 0,
  start,
});

// Zoom In, Center on a clip, with the rectangles of the catalog's rule, or the ones given.
export const zoomed = (
  clip: ClipCase,
  aspect: { w: number; h: number },
  byHand?: ClipCase['panZoom'],
): ClipCase => ({ ...clip, panZoom: byHand ?? zoomInCenter(orientedSize(clip), aspect, clip.fit) });

export function orientedSize(clip: ClipCase): { width: number; height: number } {
  const { width, height } = SIZES[clip.source];
  const turns = (clip.rotation + clip.sourceRotation) % 360;
  return turns === 90 || turns === 270 ? { width: height, height: width } : { width, height };
}

// The part of the picture shown at `t`: the keyframes mixed by the share of the clip's interval gone.
export function panZoomRegion(clip: ClipCase, t: number, flaw: ZoomFlaw = {}): Region | undefined {
  if (clip.panZoom === undefined || flaw.ignored) return undefined;
  const { width, height } = orientedSize(clip);
  const interval = flaw.interval ?? clip;
  const linear = Math.min(1, Math.max(0, (t - interval.start) / interval.duration));
  const amount = flaw.eased ? linear * linear : linear;
  const [from, to] = flaw.reversed
    ? [clip.panZoom.to, clip.panZoom.from]
    : [clip.panZoom.from, clip.panZoom.to];
  const mix = (a: number, b: number) => a + (b - a) * amount;
  return {
    left: mix(from.x, to.x) * width,
    top: mix(from.y, to.y) * height,
    width: mix(from.width, to.width) * width,
    height: mix(from.height, to.height) * height,
  };
}

export interface CrossfadeFlaw {
  reversed?: boolean;
  eased?: boolean;
}

// How far a transition from `start` to `end` has gone at `t`, as the mix amount of the crossfade.
export function crossfadeAmount(t: number, start: number, end: number, flaw: CrossfadeFlaw = {}) {
  const linear = Math.min(1, Math.max(0, (t - start) / (end - start)));
  const amount = flaw.eased ? linear * linear : linear;
  return flaw.reversed ? 1 - amount : amount;
}

// A linear mix of the sRGB values, per channel.
export const crossfadeColor = (from: Rgb, to: Rgb, amount: number): Rgb => [
  Math.round(from[0] + (to[0] - from[0]) * amount),
  Math.round(from[1] + (to[1] - from[1]) * amount),
  Math.round(from[2] + (to[2] - from[2]) * amount),
];

// A transition from the outgoing clip to the incoming one over `[start, end)`; each clip's interval is its
// whole layer, the overlap included, so both keep moving through it.
export interface TransitionCase {
  start: number;
  end: number;
  outgoing: ClipCase;
  incoming: ClipCase;
}

export type TransitionFlaw =
  | 'outgoing-frozen'
  | 'outgoing-jumped'
  | 'outgoing-zoom-over-transition'
  | 'progress-reversed'
  | 'sides-swapped'
  | 'outgoing-ignored'
  | 'incoming-zoom-ignored';

// A clip as the frame shows it: drawn at `time`, with its Pan & Zoom measured as `zoom` says.
export interface Side {
  clip: ClipCase;
  time: number;
  zoom: ZoomFlaw;
}

// What a crossfade mixes at `t`: the side shown as `from`, the one as `to`, and the mix amount.
export function transitionSides(
  transition: TransitionCase,
  t: number,
  flaw?: TransitionFlaw,
): { from: Side; to: Side; amount: number } {
  const { outgoing, incoming, start, end } = transition;
  let from: Side = { clip: outgoing, time: t, zoom: {} };
  let to: Side = { clip: incoming, time: t, zoom: {} };
  let amount = crossfadeAmount(t, start, end);
  if (flaw === 'outgoing-frozen') from = { ...from, time: start };
  if (flaw === 'outgoing-jumped') from = { ...from, time: outgoing.start + outgoing.duration };
  if (flaw === 'outgoing-zoom-over-transition') {
    from = { ...from, zoom: { interval: { start, duration: end - start } } };
  }
  if (flaw === 'progress-reversed') amount = crossfadeAmount(t, start, end, { reversed: true });
  if (flaw === 'sides-swapped') [from, to] = [to, from];
  if (flaw === 'outgoing-ignored') amount = 1;
  if (flaw === 'incoming-zoom-ignored') to = { ...to, zoom: { ignored: true } };
  return { from, to, amount };
}

// Section 7's mapping: `in + round((t - start) × speed)`, limited to `[in, out - 1]`; then the frame number.
function videoFrameAt(clip: ClipCase, t: number): number {
  const out = clip.sourceIn + clip.duration * clip.speed;
  const mapped = clip.sourceIn + Math.round((t - clip.start) * clip.speed);
  const sourceTime = Math.max(clip.sourceIn, Math.min(mapped, out - 1));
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

// What the output should show at pixel (X, Y), from the rules alone; with a `region`, that part of the
// picture takes the picture's place.
export function expectation(
  canvas: { width: number; height: number },
  background: Rgb,
  clip: ClipCase,
  ring: Rgb,
  flaw: Flaw = {},
  region?: Region,
) {
  const turns = (clip.rotation + clip.sourceRotation) % 360;
  const { width: w, height: h } = SIZES[clip.source];
  const { width: orientedWidth, height: orientedHeight } = orientedSize(clip);
  const area = region ?? { left: 0, top: 0, width: orientedWidth, height: orientedHeight };
  // A region of the picture's proportions keeps the picture area, so the bars stay where they are.
  const proportional =
    Math.abs(area.width * orientedHeight - area.height * orientedWidth) <=
    1e-9 * orientedWidth * orientedHeight;
  const measured =
    clip.fit === 'fit' && !proportional ? area : { width: orientedWidth, height: orientedHeight };
  const scale =
    clip.fit === 'fit'
      ? Math.min(canvas.width / measured.width, canvas.height / measured.height)
      : Math.max(canvas.width / area.width, canvas.height / area.height);
  const rect = {
    width: Math.min(canvas.width, Math.max(1, Math.round(measured.width * scale))),
    height: Math.min(canvas.height, Math.max(1, Math.round(measured.height * scale))),
    left: 0,
    top: 0,
  };
  rect.left = Math.floor((canvas.width - rect.width) / 2);
  rect.top = Math.floor((canvas.height - rect.height) / 2);

  // The picture's colour at a canvas pixel, also beyond the picture area, where the texture goes on.
  const pictureAt = (rawX: number, rawY: number): Rgb => {
    const x = rawX - (flaw.shiftX ?? 0);
    const y = rawY - (flaw.shiftY ?? 0);
    let u: number;
    let v: number;
    if (clip.fit === 'fit') {
      u = area.left + ((x + 0.5 - rect.left) / rect.width) * area.width;
      v = area.top + ((y + 0.5 - rect.top) / rect.height) * area.height;
    } else {
      u = area.left + area.width / 2 + (x + 0.5 - canvas.width / 2) / scale;
      v = area.top + area.height / 2 + (y + 0.5 - canvas.height / 2) / scale;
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
  const at = (rawX: number, rawY: number): Rgb => {
    const x = rawX - (flaw.shiftX ?? 0);
    const y = rawY - (flaw.shiftY ?? 0);
    const outside =
      x < rect.left || x >= rect.left + rect.width || y < rect.top || y >= rect.top + rect.height;
    return clip.fit === 'fit' && outside ? background : pictureAt(rawX, rawY);
  };
  return {
    at,
    pictureAt,
    rect,
    scale: clip.fit === 'fit' ? (scale * measured.width) / area.width : scale,
  };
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
