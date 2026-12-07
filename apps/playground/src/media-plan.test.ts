import { describe, expect, it } from 'vitest';

import { MEDIA_PLAN_NAME, MEDIA_PLAN_TABLE, buildMediaPlan } from './media-plan';
import type { StoredMedia } from './media-plan';

const fingerprint = (digit: string) => `fp1-1000-${digit.repeat(64)}`;

const video = (duration: number, rotation: 0 | 90, frameRate: { num: number; den: number }) =>
  ({
    kind: 'video',
    metadata: {
      mimeType: 'video/mp4',
      duration,
      width: 320,
      height: 180,
      rotation,
      frameRate,
      videoCodec: 'avc1.42E01E',
    },
  }) as const;

// What the probe finds in the committed fixture media.
const STORED: readonly StoredMedia[] = [
  {
    name: 'photo-orientation-6',
    location: 'opfs:data/a.bin',
    probed: {
      fingerprint: fingerprint('a'),
      size: 1000,
      diagnostics: [],
      media: {
        kind: 'photo',
        metadata: { mimeType: 'image/jpeg', width: 64, height: 48, orientation: 6 },
      },
    },
  },
  {
    name: 'video-h264-aac',
    location: 'opfs:data/b.bin',
    probed: {
      fingerprint: fingerprint('b'),
      size: 1000,
      diagnostics: [],
      media: video(2_002_000, 0, { num: 30000, den: 1001 }),
    },
  },
  {
    name: 'video-rotated-90',
    location: 'opfs:data/c.bin',
    probed: {
      fingerprint: fingerprint('c'),
      size: 1000,
      diagnostics: [],
      media: video(1_000_000, 90, { num: 30, den: 1 }),
    },
  },
  {
    name: 'photo-png',
    location: 'opfs:data/d.bin',
    probed: {
      fingerprint: fingerprint('d'),
      size: 1000,
      diagnostics: [],
      media: {
        kind: 'photo',
        metadata: { mimeType: 'image/png', width: 40, height: 30, orientation: 1 },
      },
    },
  },
];

describe('the media plan', () => {
  it('is named media-plan and takes its four fixture media from the table', () => {
    expect(MEDIA_PLAN_NAME).toBe('media-plan');
    expect(MEDIA_PLAN_TABLE.map((entry) => entry.asset)).toEqual(STORED.map((media) => media.name));
  });

  it('lasts 5 502 000 µs with a crossfade from 1 500 000 to 2 000 000 µs and no diagnostic', () => {
    const plan = buildMediaPlan(STORED);

    expect(plan.diagnostics).toEqual([]);
    expect(plan.duration).toBe(5_502_000);
    expect(
      plan.visual.map((segment) => [segment.start, segment.end, segment.transition !== undefined]),
    ).toEqual([
      [0, 1_500_000, false],
      [1_500_000, 2_000_000, true],
      [2_000_000, 3_502_000, false],
      [3_502_000, 4_502_000, false],
      [4_502_000, 5_502_000, false],
    ]);
  });

  it('reads every layer from the stored location of its file, as the original', () => {
    const plan = buildMediaPlan(STORED);
    const layers = plan.visual.flatMap((segment) =>
      segment.layer.kind === 'photo' || segment.layer.kind === 'video'
        ? [[segment.layer.kind, segment.layer.media]]
        : [],
    );

    // The crossfade's segment holds the incoming video, with the photo as its outgoing layer.
    expect(layers).toEqual([
      ['photo', { variant: 'original', source: 'opfs:data/a.bin' }],
      ['video', { variant: 'original', source: 'opfs:data/b.bin' }],
      ['video', { variant: 'original', source: 'opfs:data/b.bin' }],
      ['video', { variant: 'original', source: 'opfs:data/c.bin' }],
      ['photo', { variant: 'original', source: 'opfs:data/d.bin' }],
    ]);
    expect(plan.visual[1]?.transition?.outgoing).toMatchObject({
      kind: 'photo',
      media: { source: 'opfs:data/a.bin' },
    });
  });

  it('turns the rotated video clockwise by its source rotation and keeps the photo’s EXIF orientation', () => {
    const layers = buildMediaPlan(STORED).visual.map((segment) => segment.layer);

    expect(layers[0]).toMatchObject({ kind: 'photo', orientation: 6, rotation: 0 });
    expect(layers[3]).toMatchObject({ kind: 'video', sourceRotation: 90, rotation: 0 });
  });

  it('fails clearly when a file the table names is missing', () => {
    expect(() => buildMediaPlan(STORED.slice(1))).toThrow(
      'the media plan needs photo-orientation-6',
    );
  });
});
