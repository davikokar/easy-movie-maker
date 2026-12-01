import { validateProject } from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FIXTURE,
  FIXTURE_NAMES,
  compileFixture,
  fixtureFromSearch,
  fixtures,
} from './fixtures';

describe('the playground fixtures (A5)', () => {
  it.each(FIXTURE_NAMES)('%s passes validateProject', (name) => {
    expect(validateProject(fixtures[name])).toEqual([]);
  });

  it.each([
    ['black-16x9', { w: 16, h: 9 }, 'black', 0, []],
    ['white-4x3', { w: 4, h: 3 }, 'white', 0, []],
    ['missing-photos', { w: 16, h: 9 }, 'black', 10_000_000, ['missing-asset', 'missing-asset']],
  ] as const)(
    'compiles %s with its aspect, background, duration, and diagnostics',
    (name, aspect, background, duration, codes) => {
      const plan = compileFixture(name);

      expect(plan.canvas).toEqual({ aspect, background });
      expect(plan.duration).toBe(duration);
      expect(plan.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(codes);
    },
  );

  it('draws the two missing photos as missing layers, one segment each', () => {
    const plan = compileFixture('missing-photos');

    expect(plan.visual.map((segment) => segment.layer.kind)).toEqual(['missing', 'missing']);
  });

  it('has an empty movie in the two background fixtures', () => {
    expect(compileFixture('black-16x9').visual).toEqual([]);
    expect(compileFixture('white-4x3').visual).toEqual([]);
  });

  it.each([
    ['fit-16x9', { w: 16, h: 9 }, 'black'],
    ['fit-4x3', { w: 4, h: 3 }, 'black'],
    ['fill-16x9', { w: 16, h: 9 }, 'black'],
    ['fill-4x3', { w: 4, h: 3 }, 'black'],
    ['fit-16x9-white', { w: 16, h: 9 }, 'white'],
    ['video-rotations', { w: 16, h: 9 }, 'black'],
    ['oversize', { w: 16, h: 9 }, 'black'],
  ] as const)(
    'compiles %s to its aspect and background with no diagnostic (A9)',
    (name, aspect, background) => {
      const plan = compileFixture(name);

      expect(plan.canvas).toEqual({ aspect, background });
      expect(plan.diagnostics).toEqual([]);
    },
  );

  it.each([
    ['fit-16x9', 'fit', 'fill'],
    ['fit-4x3', 'fit', 'fill'],
    ['fill-16x9', 'fill', 'fit'],
    ['fill-4x3', 'fill', 'fit'],
  ] as const)(
    'draws %s as eight one-second photo layers: landscape then portrait at 0, 90, 180, 270',
    (name, fit, lastFit) => {
      const plan = compileFixture(name);
      const layers = plan.visual.map((segment) => segment.layer);

      expect(plan.duration).toBe(8_000_000);
      expect(layers.map((layer) => layer.kind)).toEqual(Array(8).fill('photo'));
      expect(layers.map((layer) => (layer.kind === 'photo' ? layer.rotation : undefined))).toEqual([
        0, 90, 180, 270, 0, 90, 180, 270,
      ]);
      expect(layers.map((layer) => (layer.kind === 'photo' ? layer.fit : undefined))).toEqual([
        fit,
        fit,
        fit,
        fit,
        fit,
        fit,
        fit,
        lastFit,
      ]);
      expect(
        layers.map((layer) => (layer.kind === 'photo' ? layer.media.source : undefined)),
      ).toEqual([...Array(4).fill('fixture:landscape'), ...Array(4).fill('fixture:portrait')]);
    },
  );

  it('gives only the second photo of fit-16x9 an EXIF orientation of 6', () => {
    const orientations = compileFixture('fit-16x9').visual.map((segment) =>
      segment.layer.kind === 'photo' ? segment.layer.orientation : undefined,
    );

    expect(orientations).toEqual([1, 6, 1, 1, 1, 1, 1, 1]);
    expect(
      compileFixture('fit-4x3').visual.every(
        (segment) => segment.layer.kind === 'photo' && segment.layer.orientation === 1,
      ),
    ).toBe(true);
  });

  it('draws fit-16x9-white as two photos on a white background', () => {
    const plan = compileFixture('fit-16x9-white');

    expect(plan.duration).toBe(2_000_000);
    expect(plan.visual.map((segment) => segment.layer.kind)).toEqual(['photo', 'photo']);
  });

  it('draws video-rotations as six two-second video layers with the planned rotations', () => {
    const layers = compileFixture('video-rotations').visual.map((segment) => segment.layer);

    expect(layers.map((layer) => layer.kind)).toEqual(Array(6).fill('video'));
    expect(
      layers.map((layer) => (layer.kind === 'video' ? [layer.sourceRotation, layer.rotation] : [])),
    ).toEqual([
      [0, 0],
      [90, 0],
      [180, 0],
      [270, 0],
      [90, 90],
      [90, 270],
    ]);
    expect(layers.map((layer) => layer.end - layer.start)).toEqual(Array(6).fill(2_000_000));
    expect(layers.map((layer) => (layer.kind === 'video' ? layer.mapping.speed : 0))).toEqual([
      1, 1, 1, 1, 1, 2,
    ]);
    expect(layers.map((layer) => (layer.kind === 'video' ? layer.media.source : ''))).toEqual(
      Array(6).fill('fixture:video'),
    );
  });

  it('draws oversize as one photo of the oversize source', () => {
    const layers = compileFixture('oversize').visual.map((segment) => segment.layer);

    expect(
      layers.map((layer) => (layer.kind === 'photo' ? layer.media.source : layer.kind)),
    ).toEqual(['fixture:oversize']);
  });

  it('draws unavailable as a missing layer, then the none and error sources', () => {
    const plan = compileFixture('unavailable');
    const layers = plan.visual.map((segment) => segment.layer);

    expect(plan.canvas).toEqual({ aspect: { w: 16, h: 9 }, background: 'white' });
    expect(layers.map((layer) => layer.kind)).toEqual(['missing', 'photo', 'photo']);
    expect(
      layers.map((layer) => (layer.kind === 'photo' ? layer.media.source : undefined)),
    ).toEqual([undefined, 'fixture:none', 'fixture:error']);
    expect(plan.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(['missing-asset']);
  });

  it.each([
    ['a fixture name', '?fixture=white-4x3', 'white-4x3'],
    ['another name', '?fixture=missing-photos&x=1', 'missing-photos'],
    ['no query', '', DEFAULT_FIXTURE],
    ['an unknown name', '?fixture=nope', DEFAULT_FIXTURE],
    ['an empty name', '?fixture=', DEFAULT_FIXTURE],
  ])('reads the fixture from %s', (_label, search, expected) => {
    expect(fixtureFromSearch(search)).toBe(expected);
  });
});
