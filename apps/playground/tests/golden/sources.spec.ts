import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// An independent oracle: this spec restates the picture and the pipeline's rules and imports no
// playground or engine code. Pixels are read exactly through the worker's capture message (Q2.15).
type Rgb = readonly [number, number, number];
type Fit = 'fit' | 'fill';

const RED: Rgb = [255, 0, 0];
const GREEN: Rgb = [0, 255, 0];
const BLUE: Rgb = [0, 0, 255];
const YELLOW: Rgb = [255, 255, 0];
const CYAN: Rgb = [0, 255, 255];
const MAGENTA: Rgb = [255, 0, 255];
const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

const TOLERANCE = 2;
const CANVAS_WIDTH = 640;
const FRAME_US = 40_000;
const SAMPLE_STEP = 3;
const MIN_SAMPLES = 1000;

const SIZES = {
  landscape: { width: 120, height: 80 },
  portrait: { width: 81, height: 121 },
  video: { width: 120, height: 80 },
} as const;
type Source = keyof typeof SIZES;

interface ClipCase {
  source: Source;
  sourceRotation: number;
  rotation: number;
  fit: Fit;
  duration: number;
  speed: number;
  sourceIn: number;
  start: number;
}

interface FixtureCase {
  name: string;
  aspect: { w: number; h: number };
  background: Rgb;
  clips: ClipCase[];
}

const placed = (clips: Omit<ClipCase, 'start'>[]): ClipCase[] => {
  let start = 0;
  return clips.map((clip) => {
    const result = { ...clip, start };
    start += clip.duration;
    return result;
  });
};

const photoClip = (source: 'landscape' | 'portrait', rotation: number, fit: Fit) => ({
  source,
  sourceRotation: 0,
  rotation,
  fit,
  duration: 1_000_000,
  speed: 1,
  sourceIn: 0,
});

const videoClip = (sourceRotation: number, rotation: number, index: number, speed: number) => ({
  source: 'video' as const,
  sourceRotation,
  rotation,
  fit: 'fit' as const,
  duration: 2_000_000,
  speed,
  sourceIn: 20_000 + 400_000 * index,
});

// Landscape then portrait at 0, 90, 180, and 270; the last clip has the other fit.
const rotationClips = (fit: Fit): ClipCase[] =>
  placed(
    [0, 1].flatMap((group) =>
      [0, 90, 180, 270].map((rotation, index) =>
        photoClip(
          group === 0 ? 'landscape' : 'portrait',
          rotation,
          group === 1 && index === 3 ? (fit === 'fit' ? 'fill' : 'fit') : fit,
        ),
      ),
    ),
  );

const FIXTURES: FixtureCase[] = [
  { name: 'fit-16x9', aspect: { w: 16, h: 9 }, background: BLACK, clips: rotationClips('fit') },
  { name: 'fit-4x3', aspect: { w: 4, h: 3 }, background: BLACK, clips: rotationClips('fit') },
  { name: 'fill-16x9', aspect: { w: 16, h: 9 }, background: BLACK, clips: rotationClips('fill') },
  { name: 'fill-4x3', aspect: { w: 4, h: 3 }, background: BLACK, clips: rotationClips('fill') },
  {
    name: 'fit-16x9-white',
    aspect: { w: 16, h: 9 },
    background: WHITE,
    clips: placed([photoClip('landscape', 0, 'fit'), photoClip('portrait', 0, 'fit')]),
  },
  {
    name: 'video-rotations',
    aspect: { w: 16, h: 9 },
    background: BLACK,
    clips: placed([
      videoClip(0, 0, 0, 1),
      videoClip(90, 0, 1, 1),
      videoClip(180, 0, 2, 1),
      videoClip(270, 0, 3, 1),
      videoClip(90, 90, 4, 1),
      videoClip(90, 270, 5, 2),
    ]),
  },
];

// Section 7's mapping: `in + round((t - start) × speed)`, limited to `out - 1`; then the frame number.
function videoFrameAt(clip: ClipCase, t: number): number {
  const out = clip.sourceIn + clip.duration * clip.speed;
  const sourceTime = Math.min(clip.sourceIn + Math.round((t - clip.start) * clip.speed), out - 1);
  return Math.floor(sourceTime / FRAME_US);
}

function ringColor(clip: ClipCase, t: number): Rgb {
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

interface Flaw {
  mirror?: boolean;
  shiftX?: number;
}

// What the output should show at pixel (X, Y), from the rules alone.
function expectation(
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

  const at = (rawX: number, y: number): Rgb => {
    const x = rawX - (flaw.shiftX ?? 0);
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

const same = (a: Rgb, b: Rgb): boolean => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

// A sample counts only where the rules give one colour all round it, so a blend at an edge never decides.
function colorAwayFromEdges(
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

interface Captured {
  width: number;
  height: number;
  pixels: Buffer;
}

function pixelMismatch(frame: Captured, x: number, y: number, expected: Rgb): string | undefined {
  const index = (y * frame.width + x) * 4;
  const got = [0, 1, 2, 3].map((offset) => frame.pixels[index + offset] ?? -1);
  const wanted = [...expected, 255];
  const off = got.some((value, channel) => Math.abs(value - (wanted[channel] ?? 0)) > TOLERANCE);
  return off ? `(${x}, ${y}) is [${got.join(', ')}], expected [${wanted.join(', ')}]` : undefined;
}

// Samples on a grid away from every expected edge, then the picture's edge pixels exactly (F2).
function checkFrame(
  frame: Captured,
  fixture: FixtureCase,
  clip: ClipCase,
  t: number,
  flaw: Flaw = {},
): { samples: number; mismatches: string[] } {
  const { width, height } = frame;
  const { at, rect, scale } = expectation(
    frame,
    fixture.background,
    clip,
    ringColor(clip, t),
    flaw,
  );
  const margin = Math.max(3, Math.ceil(scale / 2) + 1); // a linear blend spans one source pixel
  const mismatches: string[] = [];
  const report = (text: string | undefined) => {
    if (text !== undefined && mismatches.length < 5) mismatches.push(text);
  };

  let samples = 0;
  for (let y = margin; y < height - margin; y += SAMPLE_STEP) {
    for (let x = margin; x < width - margin; x += SAMPLE_STEP) {
      const expected = colorAwayFromEdges(at, x, y, margin);
      if (expected === undefined) continue;
      samples += 1;
      report(pixelMismatch(frame, x, y, expected));
    }
  }

  if (clip.fit === 'fit') {
    const midX = Math.floor(width / 2);
    const midY = Math.floor(height / 2);
    const right = rect.left + rect.width;
    const bottom = rect.top + rect.height;
    const probes: [number, number][] = [];
    if (rect.left > 0) probes.push([rect.left - 1, midY], [rect.left, midY]);
    if (right < width) probes.push([right - 1, midY], [right, midY]);
    if (rect.top > 0) probes.push([midX, rect.top - 1], [midX, rect.top]);
    if (bottom < height) probes.push([midX, bottom - 1], [midX, bottom]);
    for (const [x, y] of probes) report(pixelMismatch(frame, x, y, at(x, y)));
  }
  return { samples, mismatches };
}

const canvasSizeOf = (aspect: { w: number; h: number }) => ({
  width: CANVAS_WIDTH,
  height: Math.round((CANVAS_WIDTH * aspect.h) / aspect.w),
});

async function openFixture(page: Page, fixture: string): Promise<void> {
  await page.goto(`/?fixture=${fixture}`);
  await expect(page.getByRole('status')).toHaveText('Last frame: t 0', { timeout: 30_000 });
}

// The pixels come back as base64: a plain array of a million numbers would be slow to serialise.
async function capture(page: Page, t: number): Promise<Captured> {
  const { width, height, base64 } = await page.evaluate(async (time) => {
    const hook = (
      globalThis as unknown as {
        moviemakerPlayground?: {
          capture(t: number): Promise<{ width: number; height: number; pixels: ArrayBuffer }>;
        };
      }
    ).moviemakerPlayground;
    if (hook === undefined) throw new Error('the playground has no capture hook');
    const frame = await hook.capture(time);
    const bytes = new Uint8Array(frame.pixels);
    let binary = '';
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }
    return { width: frame.width, height: frame.height, base64: btoa(binary) };
  }, t);
  return { width, height, pixels: Buffer.from(base64, 'base64') };
}

const engineDiagnostics = (page: Page) => page.getByRole('list', { name: 'Engine diagnostics' });
const middleOf = (clip: ClipCase) => clip.start + clip.duration / 2;
const describeClip = (clip: ClipCase) =>
  `${clip.source} turned ${(clip.rotation + clip.sourceRotation) % 360}° with ${clip.fit}`;

test('a VideoFrame made from an OffscreenCanvas has an RGB format', async ({ page }) => {
  await page.goto('/');
  const format = await page.evaluate(() => {
    const canvas = new OffscreenCanvas(8, 8);
    canvas.getContext('2d')?.fillRect(0, 0, 8, 8);
    const frame = new VideoFrame(canvas, { timestamp: 0 });
    const result = frame.format;
    frame.close();
    return result;
  });
  console.log(`VideoFrame from an OffscreenCanvas: format ${format}`);

  expect(['RGBA', 'RGBX', 'BGRA', 'BGRX']).toContain(format);
});

for (const fixture of FIXTURES) {
  test(`${fixture.name} shows every clip as the rules of rotation, fit, and bars say`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openFixture(page, fixture.name);
    const canvas = canvasSizeOf(fixture.aspect);

    for (const clip of fixture.clips) {
      const t = middleOf(clip);
      const frame = await capture(page, t);
      expect(frame, 'the captured size').toMatchObject(canvas);
      expect(frame.pixels.length).toBe(canvas.width * canvas.height * 4);

      const { samples, mismatches } = checkFrame(frame, fixture, clip, t);
      expect.soft(mismatches, `${describeClip(clip)} at t ${t}`).toEqual([]);
      expect.soft(samples, `${describeClip(clip)}: samples compared`).toBeGreaterThan(MIN_SAMPLES);
    }
    await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
  });
}

test('the check fails on a wrong turn, mirror, fit, bar colour, or one pixel of centring', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const fixture = FIXTURES[0];
  const clip = fixture?.clips[5];
  if (fixture === undefined || clip === undefined) throw new Error('the fit-16x9 fixture changed');
  await openFixture(page, fixture.name);
  const t = middleOf(clip);
  const frame = await capture(page, t);

  expect(checkFrame(frame, fixture, clip, t).mismatches).toEqual([]);
  const wrong: [string, FixtureCase, ClipCase, Flaw][] = [
    ['a turn the other way', fixture, { ...clip, rotation: 270 }, {}],
    ['a mirror', fixture, clip, { mirror: true }],
    ['the other fit', fixture, { ...clip, fit: 'fill' }, {}],
    ['bars in the other colour', { ...fixture, background: WHITE }, clip, {}],
    ['a picture one pixel to the right', fixture, clip, { shiftX: 1 }],
  ];
  for (const [label, wrongFixture, wrongClip, flaw] of wrong) {
    expect(
      checkFrame(frame, wrongFixture, wrongClip, t, flaw).mismatches.length,
      `the check must reject ${label}`,
    ).toBeGreaterThan(0);
  }
});

test('oversize: a source wider than the texture limit is drawn, not failed', async ({ page }) => {
  test.setTimeout(120_000);
  await openFixture(page, 'oversize');
  const frame = await capture(page, 500_000);
  const canvas = canvasSizeOf({ w: 16, h: 9 });
  expect(frame).toMatchObject(canvas);

  const centre = pixelMismatch(frame, canvas.width / 2, canvas.height / 2, MAGENTA);
  const bar = pixelMismatch(frame, canvas.width / 2, 60, BLACK);
  expect(centre, 'the strip centre is magenta').toBeUndefined();
  expect(bar, 'above the strip is the black background').toBeUndefined();
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveCount(0);
});

test('unavailable: a missing, an absent, and a failing source are all the white background', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await openFixture(page, 'unavailable');
  const canvas = canvasSizeOf({ w: 16, h: 9 });

  for (const t of [500_000, 1_500_000, 2_500_000]) {
    const frame = await capture(page, t);
    expect(frame).toMatchObject(canvas);
    const wrong: string[] = [];
    for (let y = 0; y < canvas.height; y += 1) {
      for (let x = 0; x < canvas.width; x += 1) {
        const text = pixelMismatch(frame, x, y, WHITE);
        if (text !== undefined && wrong.length < 5) wrong.push(text);
      }
    }
    expect(wrong, `every pixel at t ${t}`).toEqual([]);
  }

  await expect(
    page.getByRole('list', { name: 'Plan diagnostics' }).getByRole('listitem'),
  ).toHaveText(['missing-asset']);
  await expect(engineDiagnostics(page).getByRole('listitem')).toHaveText([
    'source-unavailable (none)',
    'source-unavailable (error)',
  ]);
});
