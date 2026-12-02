import { toSourceTime, validateProject } from '@moviemaker/core';
import type { ClipLayer } from '@moviemaker/core';
import { resolvePanZoom } from '@moviemaker/engine/catalog';
import { describe, expect, it } from 'vitest';

import { PICTURE_SIZES } from './fixture-patterns';
import {
  DEFAULT_FIXTURE,
  FIXTURE_NAMES,
  compileFixture,
  fixtureFromSearch,
  fixtures,
} from './fixtures';

const CROSSFADE = 'transition.blend.crossfade@1';
const ZOOM_IN_CENTER = 'panzoom.zoom-in.center@1';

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
    [
      'panzoom-fit-16x9',
      'fit',
      { w: 16, h: 9 },
      [
        ['landscape', 0],
        ['portrait', 0],
        ['landscape', 90],
        ['landscape', 0],
      ],
    ],
    [
      'panzoom-fill-4x3',
      'fill',
      { w: 4, h: 3 },
      [
        ['landscape', 0],
        ['portrait', 0],
        ['landscape', 90],
      ],
    ],
  ] as const)(
    'gives every clip of %s two seconds of Zoom In — Center with the catalog’s rectangles',
    (name, fit, aspect, clips) => {
      const plan = compileFixture(name);
      const layers = plan.visual.map((segment) => segment.layer);

      expect(plan.diagnostics).toEqual([]);
      expect(plan.duration).toBe(2_000_000 * clips.length);
      expect(plan.visual.every((segment) => segment.transition === undefined)).toBe(true);
      layers.forEach((layer, index) => {
        const [picture, rotation] = clips[index] ?? ['landscape', 0];
        const { width, height } = PICTURE_SIZES[picture];
        const turned = rotation === 90;
        const catalog = resolvePanZoom(
          'panzoom.zoom-in.center@1',
          turned ? { width: height, height: width } : { width, height },
          aspect,
          fit,
        );
        const byHand = name === 'panzoom-fit-16x9' && index === 3;

        expect(layer.kind === 'photo' ? layer.rotation : undefined).toBe(rotation);
        expect(layer.kind === 'photo' ? layer.panZoom : undefined).toEqual({
          presetId: 'panzoom.zoom-in.center@1',
          from: byHand ? { x: 0, y: 0, width: 1, height: 1 } : catalog?.start,
          to: byHand ? { x: 0.1, y: 0.2, width: 0.5, height: 0.3 } : catalog?.end,
        });
      });
    },
  );

  it('starts Zoom In — Center of the fit fixtures at the whole picture and ends it at 80 % about the centre', () => {
    const layer = compileFixture('panzoom-fit-16x9').visual[0]?.layer;
    const panZoom = layer?.kind === 'photo' ? layer.panZoom : undefined;

    expect(panZoom?.from).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    expect(panZoom?.to.x).toBeCloseTo(0.1, 12);
    expect(panZoom?.to.y).toBeCloseTo(0.1, 12);
    expect(panZoom?.to.width).toBeCloseTo(0.8, 12);
    expect(panZoom?.to.height).toBeCloseTo(0.8, 12);
  });

  it('draws transition-crossfade as a crossfade from the background, a crossfade into clip 2, and a body each', () => {
    const plan = compileFixture('transition-crossfade');

    expect(plan.canvas).toEqual({ aspect: { w: 16, h: 9 }, background: 'white' });
    expect(plan.diagnostics).toEqual([]);
    expect(plan.duration).toBe(7_000_000);
    expect(
      plan.visual.map((segment) => [
        segment.start,
        segment.end,
        segment.layer.clipId,
        segment.transition?.preset.id,
        segment.transition?.outgoing.kind === 'background'
          ? 'background'
          : segment.transition === undefined
            ? undefined
            : 'clip',
      ]),
    ).toEqual([
      [0, 1_000_000, 'clip-1', 'transition.blend.crossfade@1', 'background'],
      [1_000_000, 2_000_000, 'clip-1', undefined, undefined],
      [2_000_000, 3_000_000, 'clip-2', 'transition.blend.crossfade@1', 'clip'],
      [3_000_000, 5_000_000, 'clip-2', undefined, undefined],
      [5_000_000, 7_000_000, 'clip-3', undefined, undefined],
    ]);
    expect(
      plan.visual.map((segment) =>
        segment.layer.kind === 'photo' ? segment.layer.panZoom?.presetId : undefined,
      ),
    ).toEqual([
      undefined,
      undefined,
      'panzoom.zoom-in.center@1',
      'panzoom.zoom-in.center@1',
      undefined,
    ]);
    expect(plan.visual[2]?.layer).toMatchObject({ start: 2_000_000, end: 5_000_000 });
  });

  it('draws transition-panzoom as three Zoom In — Center clips with two crossfades', () => {
    const plan = compileFixture('transition-panzoom');
    const layers = plan.visual.map((segment) => segment.layer);

    expect(plan.canvas).toEqual({ aspect: { w: 16, h: 9 }, background: 'black' });
    expect(plan.diagnostics).toEqual([]);
    expect(plan.duration).toBe(5_000_000);
    expect(
      plan.visual.map((segment) => [
        segment.start,
        segment.end,
        segment.layer.clipId,
        segment.transition?.preset.id,
        segment.transition?.start,
        segment.transition?.end,
        segment.transition?.outgoing.kind === 'photo'
          ? segment.transition.outgoing.clipId
          : undefined,
      ]),
    ).toEqual([
      [0, 1_000_000, 'clip-1', undefined, undefined, undefined, undefined],
      [1_000_000, 2_000_000, 'clip-2', CROSSFADE, 1_000_000, 2_000_000, 'clip-1'],
      [2_000_000, 3_000_000, 'clip-2', undefined, undefined, undefined, undefined],
      [3_000_000, 4_000_000, 'clip-3', CROSSFADE, 3_000_000, 4_000_000, 'clip-2'],
      [4_000_000, 5_000_000, 'clip-3', undefined, undefined, undefined, undefined],
    ]);
    expect([layers[0], layers[1], layers[3]].map((layer) => [layer?.start, layer?.end])).toEqual([
      [0, 2_000_000],
      [1_000_000, 4_000_000],
      [3_000_000, 5_000_000],
    ]);
    for (const segment of plan.visual) {
      if (segment.transition?.outgoing.kind === 'photo') {
        expect(segment.transition.outgoing.end).toBe(segment.transition.end);
      }
    }
  });

  it('gives each clip of transition-panzoom the catalog’s Zoom In — Center rectangles', () => {
    const plan = compileFixture('transition-panzoom');
    const clips = [
      ['landscape', 0, 'fit'],
      ['portrait', 0, 'fit'],
      ['landscape', 90, 'fill'],
    ] as const;
    const layers = [plan.visual[0], plan.visual[1], plan.visual[3]].map(
      (segment) => segment?.layer,
    );

    layers.forEach((layer, index) => {
      const [picture, rotation, fit] = clips[index] ?? clips[0];
      const { width, height } = PICTURE_SIZES[picture];
      const catalog = resolvePanZoom(
        ZOOM_IN_CENTER,
        rotation === 90 ? { width: height, height: width } : { width, height },
        { w: 16, h: 9 },
        fit,
      );

      expect(layer?.kind === 'photo' ? [layer.rotation, layer.fit] : []).toEqual([rotation, fit]);
      expect(layer?.kind === 'photo' ? layer.panZoom : undefined).toEqual({
        presetId: ZOOM_IN_CENTER,
        from: catalog?.start,
        to: catalog?.end,
      });
    });
    expect(plan.visual[3]?.transition?.outgoing).toMatchObject({
      kind: 'photo',
      panZoom: { presetId: ZOOM_IN_CENTER },
    });
  });

  it('draws transition-video as video, video, and a photo with two half-second crossfades', () => {
    const plan = compileFixture('transition-video');

    expect(plan.canvas).toEqual({ aspect: { w: 16, h: 9 }, background: 'black' });
    expect(plan.diagnostics).toEqual([]);
    expect(plan.duration).toBe(5_000_000);
    expect(
      plan.visual.map((segment) => [
        segment.start,
        segment.end,
        segment.layer.clipId,
        segment.layer.kind,
        segment.transition?.start,
        segment.transition?.end,
        segment.transition?.outgoing.kind === 'background'
          ? undefined
          : segment.transition?.outgoing.clipId,
        segment.transition?.outgoing.kind,
      ]),
    ).toEqual([
      [0, 1_500_000, 'clip-1', 'video', undefined, undefined, undefined, undefined],
      [1_500_000, 2_000_000, 'clip-2', 'video', 1_500_000, 2_000_000, 'clip-1', 'video'],
      [2_000_000, 3_000_000, 'clip-2', 'video', undefined, undefined, undefined, undefined],
      [3_000_000, 3_500_000, 'clip-3', 'photo', 3_000_000, 3_500_000, 'clip-2', 'video'],
      [3_500_000, 5_000_000, 'clip-3', 'photo', undefined, undefined, undefined, undefined],
    ]);
    for (const segment of plan.visual) {
      expect(segment.transition?.preset.id ?? CROSSFADE).toBe(CROSSFADE);
      if (segment.transition !== undefined && segment.transition.outgoing.kind !== 'background') {
        expect(segment.transition.outgoing.end).toBe(segment.transition.end);
      }
    }
  });

  it('reads transition-video’s two video clips from one asset at two source times', () => {
    const plan = compileFixture('transition-video');
    const first = plan.visual[0]?.layer;
    const second = plan.visual[1]?.layer;

    expect(first?.kind === 'video' && second?.kind === 'video').toBe(true);
    if (first?.kind !== 'video' || second?.kind !== 'video') return;
    expect([first.start, first.end, second.start, second.end]).toEqual([
      0, 2_000_000, 1_500_000, 3_500_000,
    ]);
    expect(first.assetId).toBe(second.assetId);
    expect(first.media.source).toBe('fixture:video');
    expect(toSourceTime(first.mapping, first.start, first.start)).toBe(20_000);
    expect(toSourceTime(second.mapping, second.start, second.start)).toBe(4_020_000);
  });

  it('leaves out every preset of unknown-presets and reports each', () => {
    const plan = compileFixture('unknown-presets');

    expect(plan.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'unknown-preset',
      'unknown-preset',
      'unknown-preset',
    ]);
    expect(plan.duration).toBe(3_100_000);
    expect(
      plan.visual.map((segment) => [segment.start, segment.end, segment.layer.clipId]),
    ).toEqual([
      [0, 1_000_000, 'clip-1'],
      [1_000_000, 1_100_000, 'clip-1'],
      [1_100_000, 2_100_000, 'clip-2'],
      [2_100_000, 3_100_000, 'clip-2'],
    ]);
    expect(plan.visual.every((segment) => segment.transition === undefined)).toBe(true);
    expect(
      plan.visual.every((segment) => segment.layer.kind === 'photo' && !segment.layer.panZoom),
    ).toBe(true);
  });

  it('keeps every preset of engine-unknown-presets for the engine to judge', () => {
    const plan = compileFixture('engine-unknown-presets');

    expect(plan.diagnostics).toEqual([]);
    expect(plan.duration).toBe(3_100_000);
    expect(plan.visual.map((segment) => segment.transition?.preset.id)).toEqual([
      'transition.blend.nowhere@1',
      undefined,
      'panzoom.zoom-in.center@1',
      undefined,
    ]);
    expect(plan.visual.map((segment) => segment.transition?.outgoing.kind)).toEqual([
      'background',
      undefined,
      'photo',
      undefined,
    ]);
    expect(plan.visual[0]?.layer.kind === 'photo' && plan.visual[0].layer.panZoom?.presetId).toBe(
      'panzoom.zoom-in.nowhere@1',
    );
  });

  describe('engine-video-limits', () => {
    const base = compileFixture('transition-video');
    const plan = compileFixture('engine-video-limits');
    const clipOf = (layer: ClipLayer | { kind: 'background' } | undefined, clipId: string) =>
      layer !== undefined && layer.kind === 'video' && layer.clipId === clipId ? layer : undefined;

    it('differs from transition-video only in clip 1’s source end and clip 2’s start', () => {
      const edited = (layer: ClipLayer): ClipLayer => {
        if (layer.kind !== 'video') return layer;
        if (layer.clipId === 'clip-1') {
          return { ...layer, mapping: { in: 20_000, out: 1_770_000, speed: 1 } };
        }
        return layer.clipId === 'clip-2' ? { ...layer, start: 1_750_000 } : layer;
      };

      expect(plan.diagnostics).toEqual([]);
      expect(plan.visual).toHaveLength(base.visual.length);
      expect(plan.visual).toStrictEqual(
        base.visual.map((segment) => ({
          ...segment,
          layer: edited(segment.layer),
          ...(segment.transition === undefined
            ? {}
            : {
                transition: {
                  ...segment.transition,
                  outgoing:
                    segment.transition.outgoing.kind === 'background'
                      ? segment.transition.outgoing
                      : edited(segment.transition.outgoing),
                },
              }),
        })),
      );
      expect({ ...plan, visual: [] }).toStrictEqual({ ...base, visual: [] });
    });

    it('moves the two layers off the limits a compiled plan keeps to', () => {
      const first = clipOf(plan.visual[0]?.layer, 'clip-1');
      const second = clipOf(plan.visual[1]?.layer, 'clip-2');

      expect(first?.mapping).toEqual({ in: 20_000, out: 1_770_000, speed: 1 });
      expect(first !== undefined && toSourceTime(first.mapping, first.start, 1_749_999)).toBe(
        1_769_999,
      );
      expect(second?.start).toBe(1_750_000);
      expect(second?.mapping).toEqual({ in: 4_020_000, out: 6_020_000, speed: 1 });
      expect(plan.visual[1]?.transition).toMatchObject({ start: 1_500_000, end: 2_000_000 });
    });

    it('keeps one object for each layer in every segment that holds it', () => {
      const [first, incoming, body, third] = [0, 1, 2, 3].map((index) => plan.visual[index]);

      expect(first?.layer).toBe(incoming?.transition?.outgoing);
      expect(incoming?.layer).toBe(body?.layer);
      expect(incoming?.layer).toBe(third?.transition?.outgoing);
      expect(first?.layer).not.toBe(incoming?.layer);
    });

    it('survives structuredClone', () => {
      expect(structuredClone(plan)).toStrictEqual(plan);
    });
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
