import fs from 'node:fs';
import path from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

import { expect, test } from '@playwright/test';

import { capture, openFixture } from './browser';
import {
  PROVISIONAL_TOLERANCE,
  REFERENCES_DIR,
  caseName,
  compareFrames,
  decideCase,
  maxDifferingPixels,
  mayWriteReferences,
  referencePath,
} from './golden';
import type { UpdateMode } from './golden';
import { GOLDEN_CASES } from './golden-cases';
import { MAX_DECODED_PIXELS, decodePng, encodePng } from './png';
import type { Rgba } from './png';

const MAX_REFERENCE_BYTES = 100 * 1024;
const MAX_REFERENCES_BYTES = 3 * 1024 * 1024;

const { channelThreshold, maxShare } = PROVISIONAL_TOLERANCE;

// Mulberry32: the same seed gives the same sequence on every machine.
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function randomFrame(width: number, height: number, seed: number): Rgba {
  const next = seeded(seed);
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < pixels.length; index += 1) pixels[index] = Math.floor(next() * 256);
  return { width, height, pixels };
}

const filled = (width: number, height: number, rgba: readonly number[]): Rgba => {
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < pixels.length; index += 1) pixels[index] = rgba[index % 4] ?? 0;
  return { width, height, pixels };
};

const clamp = (value: number): number => Math.min(255, Math.max(0, value));

// The capture shifted by (dx, dy) with its edge row or column repeated.
function shifted(frame: Rgba, dx: number, dy: number): Rgba {
  const out = new Uint8Array(frame.pixels.length);
  for (let y = 0; y < frame.height; y += 1) {
    for (let x = 0; x < frame.width; x += 1) {
      const from =
        (Math.min(frame.height - 1, Math.max(0, y - dy)) * frame.width +
          Math.min(frame.width - 1, Math.max(0, x - dx))) *
        4;
      out.set(frame.pixels.subarray(from, from + 4), (y * frame.width + x) * 4);
    }
  }
  return { ...frame, pixels: out };
}

function withRedAdded(frame: Rgba, amount: number): Rgba {
  const pixels = Uint8Array.from(frame.pixels);
  for (let index = 0; index < pixels.length; index += 4) {
    pixels[index] = clamp((pixels[index] ?? 0) + amount);
  }
  return { ...frame, pixels };
}

// Every RGB channel moved by 1 or 2, up or down; alpha unchanged.
function withNoise(frame: Rgba, seed: number): Rgba {
  const next = seeded(seed);
  const pixels = Uint8Array.from(frame.pixels);
  for (let index = 0; index < pixels.length; index += 1) {
    if (index % 4 === 3) continue;
    const step = (next() < 0.5 ? -1 : 1) * (next() < 0.5 ? 1 : 2);
    pixels[index] = clamp((pixels[index] ?? 0) + step);
  }
  return { ...frame, pixels };
}

// Exactly `count` distinct pixels get their red channel moved by 40.
function withMoved(frame: Rgba, count: number, seed: number): Rgba {
  const next = seeded(seed);
  const pixels = Uint8Array.from(frame.pixels);
  const chosen = new Set<number>();
  while (chosen.size < count) chosen.add(Math.floor(next() * frame.width * frame.height));
  for (const pixel of chosen) {
    const red = pixels[pixel * 4] ?? 0;
    pixels[pixel * 4] = red + 40 <= 255 ? red + 40 : red - 40;
  }
  return { ...frame, pixels };
}

test('a difference of exactly the channel threshold passes and one more is counted', () => {
  const base = filled(10, 10, [100, 100, 100, 255]);
  const atThreshold = compareFrames(filled(10, 10, [102, 98, 100, 255]), base);
  expect(atThreshold).toMatchObject({ maxDifference: 2, differingPixels: 0, passes: true });
  const above = compareFrames(filled(10, 10, [103, 100, 100, 255]), base);
  expect(above).toMatchObject({ maxDifference: 3, differingPixels: 100, passes: false });
  expect(above.histogram[3]).toBe(100);
  expect(above.histogram.reduce((sum, count) => sum + count, 0)).toBe(100);
});

test('a difference in alpha alone is counted', () => {
  const base = filled(10, 10, [100, 100, 100, 255]);
  const comparison = compareFrames(filled(10, 10, [100, 100, 100, 250]), base);
  expect(comparison).toMatchObject({ maxDifference: 5, differingPixels: 100, passes: false });
});

test.describe('each of the four channels is compared on its own', () => {
  const grey = filled(10, 10, [100, 100, 100, 100]);
  for (const [channel, name] of ['red', 'green', 'blue', 'alpha'].entries()) {
    const only = (amount: number): Rgba => {
      const rgba = [100, 100, 100, 100];
      rgba[channel] = 100 + amount;
      return filled(10, 10, rgba);
    };
    test(`${name}: a difference of 2 passes and 3 is counted`, () => {
      expect(compareFrames(only(2), grey)).toMatchObject({
        maxDifference: 2,
        differingPixels: 0,
        passes: true,
      });
      expect(compareFrames(only(3), grey)).toMatchObject({
        maxDifference: 3,
        differingPixels: 100,
        passes: false,
      });
      expect(compareFrames(only(-3), grey)).toMatchObject({ maxDifference: 3, passes: false });
    });
  }
});

test('frames of different sizes are rejected naming both', () => {
  expect(() =>
    compareFrames(filled(10, 10, [0, 0, 0, 255]), filled(10, 11, [0, 0, 0, 255])),
  ).toThrow(/10 x 10 against 10 x 11/);
});

test('a frame whose bytes are not width x height x 4 is rejected, whichever side it is', () => {
  const whole = filled(10, 10, [0, 0, 0, 255]);
  const short = { ...whole, pixels: whole.pixels.subarray(0, 399) };
  const long = { ...whole, pixels: new Uint8Array(401) };
  expect(() => compareFrames(short, whole)).toThrow(
    /the actual frame has 399 bytes, not 10 x 10 x 4/,
  );
  expect(() => compareFrames(whole, short)).toThrow(
    /the expected frame has 399 bytes, not 10 x 10 x 4/,
  );
  expect(() => compareFrames(long, whole)).toThrow(/the actual frame has 401 bytes/);
});

test('two frames with no pixels are rejected instead of passing', () => {
  const empty = { width: 0, height: 0, pixels: new Uint8Array(0) };
  expect(() => compareFrames(empty, empty)).toThrow(/0 x 0 have no pixels/);
  const thin = { width: 0, height: 5, pixels: new Uint8Array(0) };
  expect(() => compareFrames(thin, thin)).toThrow(/0 x 5 have no pixels/);
});

test('the share limit passes at exactly the limit and fails one pixel above', () => {
  const base = filled(100, 100, [50, 50, 50, 255]);
  const limit = maxDifferingPixels(100 * 100, maxShare);
  expect(limit).toBe(10);
  const atLimit = compareFrames(withMoved(base, limit, 1), base);
  expect(atLimit).toMatchObject({ differingPixels: limit, passes: true });
  const above = compareFrames(withMoved(base, limit + 1, 1), base);
  expect(above).toMatchObject({ differingPixels: limit + 1, passes: false });
});

test('the limit is the whole pixels of the share: 230 at 640 x 360 and 307 at 640 x 480', () => {
  expect(maxDifferingPixels(640 * 360, maxShare)).toBe(230);
  expect(maxDifferingPixels(640 * 480, maxShare)).toBe(307);
  expect(channelThreshold).toBe(2);
});

test.describe('which renderers may write references', () => {
  for (const [renderer, allowed] of [
    [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)',
      true,
    ],
    ['ANGLE (Intel, Intel(R) UHD Graphics (0x00009A68) Direct3D11 vs_5_0 ps_5_0, D3D11)', false],
    ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0, D3D11)', false],
    ['none', false],
  ] as const) {
    test(`${allowed ? 'accepts' : 'refuses'} ${renderer}`, () => {
      expect(mayWriteReferences(renderer)).toBe(allowed);
    });
  }
});

test('PNG round trips keep every pixel and give the same bytes twice', () => {
  for (const [width, height] of [
    [1, 1],
    [3, 2],
    [640, 360],
  ] as const) {
    const frame = randomFrame(width, height, width * 1000 + height);
    const bytes = encodePng(frame);
    expect(Buffer.compare(bytes, encodePng(frame))).toBe(0);
    const decoded = decodePng(bytes, 'round-trip.png');
    expect(decoded.width).toBe(width);
    expect(decoded.height).toBe(height);
    expect(Buffer.compare(Buffer.from(decoded.pixels), Buffer.from(frame.pixels))).toBe(0);
  }
});

function chunkOf(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

// A PNG written the way an encoder that filters would: every row with one filter type.
function pngFiltered(frame: Rgba, filter: number): Buffer {
  const stride = frame.width * 4;
  const raw = Buffer.alloc((stride + 1) * frame.height);
  const at = (x: number, y: number) => (x < 0 || y < 0 ? 0 : (frame.pixels[y * stride + x] ?? 0));
  for (let y = 0; y < frame.height; y += 1) {
    raw[y * (stride + 1)] = filter;
    for (let x = 0; x < stride; x += 1) {
      const a = at(x - 4, y);
      const b = at(x, y - 1);
      const c = at(x - 4, y - 1);
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
      raw[y * (stride + 1) + 1 + x] = (at(x, y) - predictor) & 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(frame.width, 0);
  header.writeUInt32BE(frame.height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunkOf('IHDR', header),
    chunkOf('IDAT', deflateSync(raw)),
    chunkOf('IEND', Buffer.alloc(0)),
  ]);
}

test('the reader undoes each of the five row filters', () => {
  const frame = randomFrame(17, 9, 42);
  for (const filter of [0, 1, 2, 3, 4]) {
    const decoded = decodePng(pngFiltered(frame, filter), `filter-${filter}.png`);
    expect(
      Buffer.compare(Buffer.from(decoded.pixels), Buffer.from(frame.pixels)),
      `filter ${filter}`,
    ).toBe(0);
  }
});

test('the reader rejects a bad CRC, another colour type, and truncated data, naming the file', () => {
  const bytes = encodePng(randomFrame(8, 8, 7));

  const badCrc = Buffer.from(bytes);
  badCrc[41] = (badCrc[41] ?? 0) ^ 0xff;
  expect(() => decodePng(badCrc, 'bad-crc.png')).toThrow(/bad-crc\.png: bad CRC in the IDAT chunk/);

  const rgb = Buffer.from(bytes);
  rgb[25] = 2;
  rgb.writeUInt32BE(crc32(rgb.subarray(12, 29)), 29);
  expect(() => decodePng(rgb, 'rgb.png')).toThrow(/rgb\.png: unsupported format: .*colour type 2/);

  expect(() => decodePng(bytes.subarray(0, bytes.length - 20), 'cut.png')).toThrow(/cut\.png: /);
  expect(() => decodePng(bytes.subarray(0, 30), 'cut.png')).toThrow(/cut\.png: truncated chunk/);
  expect(() => decodePng(bytes.subarray(0, bytes.length - 12), 'no-end.png')).toThrow(
    /no-end\.png: truncated data/,
  );
  expect(() => decodePng(Buffer.from('not a png'), 'text.png')).toThrow(/text\.png: not a PNG/);
});

test('a header claiming a huge size is refused before anything is inflated', () => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(16_384, 0);
  header.writeUInt32BE(16_384, 4);
  header[8] = 8;
  header[9] = 6;
  const bytes = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunkOf('IHDR', header),
    chunkOf('IDAT', deflateSync(Buffer.alloc(16))),
    chunkOf('IEND', Buffer.alloc(0)),
  ]);
  const started = performance.now();
  expect(() => decodePng(bytes, 'huge.png')).toThrow(
    /huge\.png: the header claims 16384 x 16384, above the \d+ pixel limit/,
  );
  expect(performance.now() - started).toBeLessThan(1000);
});

test('a reference at the pixel limit is still read', () => {
  const frame = filled(MAX_DECODED_PIXELS / 1024, 1024, [1, 2, 3, 255]);
  expect(decodePng(encodePng(frame), 'limit.png').pixels).toHaveLength(MAX_DECODED_PIXELS * 4);
});

const base = filled(10, 10, [60, 60, 60, 255]);
const far = filled(10, 10, [110, 60, 60, 255]);
const near = filled(10, 10, [61, 60, 60, 255]);
const SWIFTSHADER =
  'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)';
const INTEL = 'ANGLE (Intel, Intel(R) UHD Graphics Direct3D11, D3D11)';

// Which modes write a reference, and which fail, for each capture and reference.
const decisions: [string, UpdateMode, string, Rgba, Rgba | undefined, 'write' | 'fail' | 'pass'][] =
  [
    ['default: a missing reference fails', 'default', SWIFTSHADER, base, undefined, 'fail'],
    ['none: a missing reference fails', 'none', SWIFTSHADER, base, undefined, 'fail'],
    ['default: a capture far from its reference fails', 'default', SWIFTSHADER, far, base, 'fail'],
    ['default: an equal capture passes', 'default', SWIFTSHADER, base, base, 'pass'],
    ['default: a capture within the tolerance passes', 'default', INTEL, near, base, 'pass'],
    [
      'missing: a missing reference is written on SwiftShader',
      'missing',
      SWIFTSHADER,
      base,
      undefined,
      'write',
    ],
    [
      'missing: a missing reference is not written on a hardware GPU',
      'missing',
      INTEL,
      base,
      undefined,
      'fail',
    ],
    ['missing: a failing reference is not overwritten', 'missing', SWIFTSHADER, far, base, 'fail'],
    ['changed: a failing reference is overwritten', 'changed', SWIFTSHADER, far, base, 'write'],
    [
      'changed: a reference within the tolerance is kept',
      'changed',
      SWIFTSHADER,
      near,
      base,
      'pass',
    ],
    [
      'changed: a failing reference is not overwritten on a hardware GPU',
      'changed',
      INTEL,
      far,
      base,
      'fail',
    ],
    [
      'all: a reference that differs at all is overwritten',
      'all',
      SWIFTSHADER,
      near,
      base,
      'write',
    ],
    ['all: an equal reference is never rewritten', 'all', SWIFTSHADER, base, base, 'pass'],
    ['all: nothing is written on a hardware GPU', 'all', INTEL, far, base, 'fail'],
  ];

test.describe('the update modes', () => {
  for (const [title, mode, renderer, actual, reference, outcome] of decisions) {
    test(title, () => {
      const decision = decideCase({ name: 'case-t0', actual, reference, renderer, mode });
      expect(decision.write).toBe(outcome === 'write');
      expect(decision.failure !== undefined).toBe(outcome === 'fail');
    });
  }

  test('a failure names the case, the renderer, the difference, and the tolerance, and carries three images', () => {
    const decision = decideCase({
      name: 'case-t0',
      actual: far,
      reference: base,
      renderer: SWIFTSHADER,
      mode: 'default',
    });
    expect(decision.failure).toContain('case-t0');
    expect(decision.failure).toContain('SwiftShader');
    expect(decision.failure).toContain('largest channel difference 50');
    expect(decision.failure).toContain('100 pixels');
    expect(decision.failure).toContain('the limit is 0 pixels');
    expect(decision.images?.diff?.pixels.slice(0, 4)).toEqual(Uint8Array.of(255, 0, 0, 255));
  });

  test('a missing reference names the update command', () => {
    const decision = decideCase({
      name: 'case-t0',
      actual: base,
      reference: undefined,
      renderer: SWIFTSHADER,
      mode: 'default',
    });
    expect(decision.failure).toContain('pnpm test:golden:update');
  });

  test('a reference of another size fails naming both sizes, and is overwritten only when changed or all', () => {
    const reference = filled(10, 12, [60, 60, 60, 255]);
    const failing = decideCase({
      name: 'c-t0',
      actual: base,
      reference,
      renderer: SWIFTSHADER,
      mode: 'default',
    });
    expect(failing.failure).toContain('10 x 10');
    expect(failing.failure).toContain('10 x 12');
    for (const mode of ['changed', 'all'] as const) {
      const decision = decideCase({
        name: 'c-t0',
        actual: base,
        reference,
        renderer: SWIFTSHADER,
        mode,
      });
      expect(decision).toMatchObject({ write: true, failure: undefined });
    }
  });
});

test.describe('the references folder', () => {
  const expectedNames = GOLDEN_CASES.flatMap(({ fixture, times }) =>
    times.map((time) => `${caseName(fixture, time)}.png`),
  );
  const present = fs.existsSync(REFERENCES_DIR) ? fs.readdirSync(REFERENCES_DIR) : [];

  test('holds one reference per case and nothing else', () => {
    const writing = ['missing', 'changed', 'all'].includes(test.info().config.updateSnapshots);
    expect(new Set(expectedNames).size, 'case names are distinct').toBe(expectedNames.length);
    expect(
      present.filter((name) => !expectedNames.includes(name)),
      'files no case names',
    ).toEqual([]);
    if (!writing) {
      expect(
        expectedNames.filter((name) => !present.includes(name)),
        'cases without a reference',
      ).toEqual([]);
    }
  });

  test('stays within 100 KB a reference and 3 MB in all', () => {
    const sizes = present.map(
      (name) => [name, fs.statSync(path.join(REFERENCES_DIR, name)).size] as const,
    );
    expect(
      sizes.filter(([, size]) => size > MAX_REFERENCE_BYTES),
      'references above 100 KB',
    ).toEqual([]);
    expect(sizes.reduce((sum, [, size]) => sum + size, 0)).toBeLessThanOrEqual(
      MAX_REFERENCES_BYTES,
    );
  });
});

const readReferenceOf = (fixture: string, time: number): Rgba => {
  const file = referencePath(caseName(fixture, time));
  return decodePng(fs.readFileSync(file), file);
};

// Real captures against their references: a one-pixel shift and a colour change fail, noise of 1 to 2
// per channel passes, and the share limit holds at its boundary.
// `oversize` is one magenta strip: a sideways shift moves two columns of it, under the share limit.
for (const [fixture, time, sideways] of [
  ['fit-16x9', 500_000, true],
  ['fill-4x3', 500_000, true],
  ['panzoom-fit-16x9', 1_000_000, true],
  ['transition-panzoom', 1_500_000, true],
  ['video-rotations', 1_000_000, true],
  ['oversize', 500_000, false],
] as const) {
  test(`${fixture} at ${time}: a one-pixel shift or +3 red fails, noise of 1 to 2 passes, the share limit holds`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await openFixture(page, fixture);
    const frame = await capture(page, time);
    const reference = readReferenceOf(fixture, time);
    expect(compareFrames(frame, reference).passes, 'the capture against its reference').toBe(true);
    const pixels = frame.width * frame.height;

    for (const [label, dx, dy] of [
      ['right', 1, 0],
      ['left', -1, 0],
      ['down', 0, 1],
      ['up', 0, -1],
    ] as const) {
      if (dy === 0 && !sideways) continue;
      const result = compareFrames(shifted(frame, dx, dy), reference);
      expect(result.passes, `shifted ${label}`).toBe(false);
      expect(result.differingShare, `share of the shift ${label}`).toBeGreaterThanOrEqual(
        2 * maxShare,
      );
    }
    expect(compareFrames(withRedAdded(frame, 3), reference).passes, '+3 red').toBe(false);

    // Noise is applied to the reference itself, so the counts are exact on any GPU.
    const noisy = withNoise(reference, 11);
    expect(compareFrames(noisy, reference)).toMatchObject({ differingPixels: 0, passes: true });
    const limit = maxDifferingPixels(pixels, maxShare);
    const atLimit = compareFrames(withMoved(noisy, limit, 5), reference);
    expect(atLimit, 'noise and the most pixels allowed moved by 40').toMatchObject({
      differingPixels: limit,
      passes: true,
    });
    const above = compareFrames(withMoved(noisy, limit + 1, 5), reference);
    expect(above, 'one pixel more').toMatchObject({ differingPixels: limit + 1, passes: false });
  });
}
