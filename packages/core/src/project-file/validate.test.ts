import { describe, expect, it } from 'vitest';

import type { Project } from '../model/index';
import { FIXTURES } from './fixtures/index';
import { v1EveryField } from './fixtures/v1-every-field';
import { v1Empty } from './fixtures/v1-empty';
import { validateProject } from './index';
import type { ProjectIssue, ProjectIssueCode } from './index';
import { checkProject } from './schema';

type Path = readonly (string | number)[];
type Edit = readonly [Path, unknown];

// The fixture's timeline, in µs: clip-photo [0, 4M), clip-video [3.2M, 8.2M) at speed 2,
// clip-silent [8.2M, 12.2M) at speed 0.5, clip-text [11.7M, 14.7M).
// Captions and narration are anchored to these clips; music-a has two clips, music-b one.

function load(edits: readonly Edit[], text: string = v1EveryField): Project {
  const root: unknown = JSON.parse(text);
  for (const [path, value] of edits) {
    const parent = path
      .slice(0, -1)
      .reduce<unknown>((node, key) => (node as Record<string | number, unknown>)[key], root);
    const key = path[path.length - 1] as string | number;
    if (value === undefined) delete (parent as Record<string | number, unknown>)[key];
    else (parent as Record<string | number, unknown>)[key] = value;
  }
  const result = checkProject(root, 'strict');
  if (!result.ok)
    throw new Error(`the test project must pass the schema: ${JSON.stringify(result.issues)}`);
  return result.project;
}

function summary(issues: readonly ProjectIssue[]): { code: ProjectIssueCode; path: Path }[] {
  return issues.map(({ code, path }) => ({ code, path }));
}

function issuesIn(edits: readonly Edit[], text: string = v1EveryField) {
  return summary(validateProject(load(edits, text)));
}

const textBlock = {
  content: 'x',
  fontId: 'sans-regular',
  size: 0.1,
  color: '#ffffff',
  bold: false,
  italic: false,
  align: 'center',
  box: { x: 0.1, y: 0.1, width: 0.8, height: 0.2 },
};

const caption = (id: string, anchorClipId: string, offset: number, duration: number) => ({
  id,
  anchorClipId,
  offset,
  duration,
  text: textBlock,
});

const narrationClip = (id: string, anchorClipId: string, offset: number, length: number) => ({
  id,
  assetId: 'audio-voice',
  in: 0,
  out: length,
  fadeIn: 0,
  fadeOut: 0,
  volume: 1,
  anchorClipId,
  offset,
});

const musicClip = (id: string, start: number, length: number) => ({
  id,
  assetId: 'audio-song',
  in: 0,
  out: length,
  fadeIn: 0,
  fadeOut: 0,
  volume: 1,
  start,
});

const textClip = (id: string, duration: number, transition?: number) => ({
  id,
  kind: 'text',
  duration,
  background: '#000000',
  effects: [],
  text: textBlock,
  ...(transition === undefined
    ? {}
    : { transitionIn: { id: 'transition.crossfade@1', duration: transition } }),
});

const NO_CAPTIONS_OR_NARRATION: readonly Edit[] = [
  [['captions'], []],
  [['narration', 'clips'], []],
];

describe('the fixtures', () => {
  it.each(FIXTURES.map((fixture) => [fixture.name, fixture.text] as const))(
    '%s has no issue',
    (_name, text) => {
      const project = load([], text);

      const issues = validateProject(project);

      expect(issues).toEqual([]);
    },
  );
});

describe('I1 IDs are unique across kinds', () => {
  const duplicateCases: readonly (readonly [string, readonly Edit[], Path])[] = [
    ['a caption and a clip', [[['captions', 0, 'id'], 'clip-photo']], ['captions', 0, 'id']],
    ['a clip and an earlier clip', [[['sequence', 2, 'id'], 'clip-video']], ['sequence', 2, 'id']],
    ['a music track and a clip', [[['music', 0, 'id'], 'clip-video']], ['music', 0, 'id']],
    [
      'a music clip and a music track',
      [[['music', 1, 'clips', 0, 'id'], 'music-a']],
      ['music', 1, 'clips', 0, 'id'],
    ],
    [
      'a narration clip and a music clip',
      [[['narration', 'clips', 0, 'id'], 'music-clip-a1']],
      ['narration', 'clips', 0, 'id'],
    ],
    [
      'two music clips on different tracks',
      [[['music', 1, 'clips', 0, 'id'], 'music-clip-a2']],
      ['music', 1, 'clips', 0, 'id'],
    ],
  ];

  it.each(duplicateCases)('reports %s at the later one', (_label, edits, path) => {
    const issues = issuesIn(edits);

    expect(issues).toEqual([{ code: 'duplicate-id', path }]);
  });

  it('reports a clip that takes an asset ID at the clip, since assets come first', () => {
    const edits: readonly Edit[] = [[['assets', 'audio-voice', 'id'], 'clip-photo']];

    const issues = issuesIn(edits);

    expect(issues).toContainEqual({ code: 'duplicate-id', path: ['sequence', 0, 'id'] });
  });
});

describe('I2 asset keys', () => {
  it('reports an asset whose key differs from its id', () => {
    const issues = issuesIn([[['assets', 'audio-voice', 'id'], 'audio-other']]);

    expect(issues).toEqual([{ code: 'asset-key-mismatch', path: ['assets', 'audio-voice', 'id'] }]);
  });
});

describe('I3 fingerprints are unique', () => {
  it('reports the later asset that repeats a fingerprint', () => {
    const parsed = JSON.parse(v1EveryField) as { assets: Record<string, { fingerprint: string }> };
    const fingerprint = parsed.assets['photo-all']?.fingerprint;

    const issues = issuesIn([[['assets', 'video-silent', 'fingerprint'], fingerprint]]);

    expect(issues).toEqual([
      { code: 'duplicate-fingerprint', path: ['assets', 'video-silent', 'fingerprint'] },
    ]);
  });
});

describe('I4 references', () => {
  it.each([
    [
      'a photo clip naming a video asset',
      ['sequence', 0, 'assetId'],
      'video-audio',
      'asset-kind-mismatch',
    ],
    [
      'a video clip naming a photo asset',
      ['sequence', 1, 'assetId'],
      'photo-all',
      'asset-kind-mismatch',
    ],
    [
      'a music clip naming a video asset',
      ['music', 0, 'clips', 0, 'assetId'],
      'video-audio',
      'asset-kind-mismatch',
    ],
    [
      'a narration clip naming a photo asset',
      ['narration', 'clips', 0, 'assetId'],
      'photo-all',
      'asset-kind-mismatch',
    ],
    ['a photo clip naming no asset', ['sequence', 0, 'assetId'], 'no-such-asset', 'missing-asset'],
    ['a video clip naming a clip ID', ['sequence', 1, 'assetId'], 'clip-photo', 'missing-asset'],
    ['a music clip naming no asset', ['music', 1, 'clips', 0, 'assetId'], 'gone', 'missing-asset'],
    [
      'a narration clip naming no asset',
      ['narration', 'clips', 0, 'assetId'],
      'gone',
      'missing-asset',
    ],
    ['an asset called constructor', ['sequence', 0, 'assetId'], 'constructor', 'missing-asset'],
    ['an asset called toString', ['sequence', 1, 'assetId'], 'toString', 'missing-asset'],
    [
      'an asset called hasOwnProperty',
      ['music', 0, 'clips', 0, 'assetId'],
      'hasOwnProperty',
      'missing-asset',
    ],
    ['an asset called valueOf', ['narration', 'clips', 0, 'assetId'], 'valueOf', 'missing-asset'],
  ] as const)('reports %s', (_label, path, value, code) => {
    const issues = issuesIn([[path, value]]);

    expect(issues).toEqual([{ code, path }]);
  });

  it('accepts a real asset that is called constructor', () => {
    const photo = JSON.parse(v1EveryField) as { assets: Record<string, unknown> };
    const asset = { ...(photo.assets['photo-all'] as object), id: 'constructor' };

    const issues = issuesIn([
      [['assets', 'constructor'], asset],
      [['assets', 'photo-all'], undefined],
      [['sequence', 0, 'assetId'], 'constructor'],
    ]);

    expect(issues).toEqual([]);
  });
});

describe('I5 ranges and fades', () => {
  it.each([
    ['a video clip with out equal to in', ['sequence', 1, 'out'], 2000000, ['sequence', 1, 'out']],
    ['a video clip with out before in', ['sequence', 1, 'out'], 1000000, ['sequence', 1, 'out']],
    [
      'a music clip with out before in',
      ['music', 1, 'clips', 0, 'out'],
      0,
      ['music', 1, 'clips', 0, 'out'],
    ],
    [
      'a narration clip with out equal to in',
      ['narration', 'clips', 0, 'out'],
      0,
      ['narration', 'clips', 0, 'out'],
    ],
  ] as const)('rejects %s, and nothing else', (_label, path, value, expected) => {
    const issues = issuesIn([[path, value]]);

    expect(issues).toEqual([{ code: 'invalid-range', path: expected }]);
  });

  it('accepts fades that add up to the clip, and rejects one µs more', () => {
    const clip = ['music', 0, 'clips', 1] as const;
    const exact: readonly Edit[] = [
      [[...clip, 'fadeIn'], 1000000],
      [[...clip, 'fadeOut'], 3000000],
    ];
    const over: readonly Edit[] = [
      [[...clip, 'fadeIn'], 1000000],
      [[...clip, 'fadeOut'], 3000001],
    ];

    const results = [issuesIn(exact), issuesIn(over)];

    expect(results).toEqual([[], [{ code: 'fade-exceeds-clip', path: [...clip, 'fadeOut'] }]]);
  });

  it('applies the fade rule to narration clips too', () => {
    const issues = issuesIn([[['narration', 'clips', 0, 'fadeIn'], 3000000]]);

    expect(issues).toEqual([
      { code: 'fade-exceeds-clip', path: ['narration', 'clips', 0, 'fadeOut'] },
    ]);
  });
});

describe('I6 rectangles', () => {
  it.each([
    [
      'a Pan & Zoom start',
      ['sequence', 0, 'panZoom', 'start'],
      { x: 0.5, y: 0, width: 0.6, height: 1 },
    ],
    [
      'a Pan & Zoom end',
      ['sequence', 0, 'panZoom', 'end'],
      { x: 0, y: 0.5, width: 1, height: 0.6 },
    ],
    ['a text clip box', ['sequence', 3, 'text', 'box'], { x: 0, y: 0.9, width: 1, height: 0.2 }],
    ['a caption box', ['captions', 0, 'text', 'box'], { x: 0.9, y: 0, width: 0.2, height: 1 }],
    ['a width above 1', ['sequence', 0, 'panZoom', 'start'], { x: 0, y: 0, width: 5, height: 1 }],
  ] as const)('rejects %s', (_label, path, rect) => {
    const issues = issuesIn([[path, rect]]);

    expect(issues).toEqual([{ code: 'rect-out-of-bounds', path }]);
  });

  it('accepts rectangles that end exactly at 1', () => {
    const issues = issuesIn([
      [['sequence', 0, 'panZoom', 'start'], { x: 0.5, y: 0.25, width: 0.5, height: 0.75 }],
      [['captions', 0, 'text', 'box'], { x: 0, y: 0, width: 1, height: 1 }],
    ]);

    expect(issues).toEqual([]);
  });
});

describe('I7 sequence timing is defined', () => {
  it('rejects a video clip whose speed rounds its duration to 0', () => {
    const issues = issuesIn([
      [['sequence', 1, 'in'], 0],
      [['sequence', 1, 'out'], 1],
      [['sequence', 1, 'speed'], 10],
      ...NO_CAPTIONS_OR_NARRATION,
    ]);

    expect(issues).toEqual([{ code: 'empty-clip', path: ['sequence', 1, 'speed'] }]);
  });

  it('accepts a video clip of exactly 1 µs', () => {
    const issues = issuesIn([
      [['sequence', 1, 'in'], 0],
      [['sequence', 1, 'out'], 1],
      [['sequence', 1, 'speed'], 1],
      [['sequence', 1, 'transitionIn'], undefined],
      ...NO_CAPTIONS_OR_NARRATION,
    ]);

    expect(issues).toEqual([]);
  });

  it('reports an effective duration that overflows as an issue, not an exception', () => {
    const issues = issuesIn([[['sequence', 1, 'speed'], 1e-300], ...NO_CAPTIONS_OR_NARRATION]);

    expect(issues).toEqual([{ code: 'invalid-timing', path: ['sequence', 1, 'speed'] }]);
  });

  it('reports a movie whose end overflows the safe range', () => {
    const sequence = [textClip('a', Number.MAX_SAFE_INTEGER), textClip('b', 5)];

    const issues = issuesIn([[['sequence'], sequence], ...NO_CAPTIONS_OR_NARRATION], v1Empty);

    expect(issues).toEqual([{ code: 'invalid-timing', path: ['sequence'] }]);
  });

  it('accepts a transition as long as its clip and the preceding clip', () => {
    const sequence = [textClip('a', 1000000), textClip('b', 1000000, 1000000)];

    const issues = issuesIn([[['sequence'], sequence]], v1Empty);

    expect(issues).toEqual([]);
  });

  it('does not report the minimum clip duration margin', () => {
    const sequence = [
      textClip('a', 200000),
      textClip('b', 200000, 150000),
      textClip('c', 200000, 150000),
    ];

    const issues = issuesIn([[['sequence'], sequence]], v1Empty);

    expect(issues).toEqual([]);
  });

  it.each([
    ['longer than the clip it starts', [textClip('a', 3000000), textClip('b', 1000000, 1000001)]],
    ['longer than the preceding clip', [textClip('a', 1000000), textClip('b', 3000000, 1000001)]],
    ['on the first clip, longer than the clip', [textClip('a', 1000000, 1000001)]],
  ])('rejects a transition %s', (_label, sequence) => {
    const index = sequence.length - 1;

    const issues = issuesIn([[['sequence'], sequence]], v1Empty);

    expect(issues).toEqual([
      { code: 'transition-exceeds-clip', path: ['sequence', index, 'transitionIn', 'duration'] },
    ]);
  });
});

describe('I8 anchors', () => {
  it.each([
    ['a caption ID', 'caption-2'],
    ['a music clip ID', 'music-clip-a1'],
    ['an asset ID', 'photo-all'],
    ['an unknown ID', 'no-such-clip'],
    ['constructor', 'constructor'],
  ])('rejects a caption anchored to %s', (_label, anchor) => {
    const issues = issuesIn([[['captions', 0, 'anchorClipId'], anchor]]);

    expect(issues).toEqual([{ code: 'missing-anchor', path: ['captions', 0, 'anchorClipId'] }]);
  });

  it('rejects a narration clip anchored to a caption', () => {
    const issues = issuesIn([[['narration', 'clips', 0, 'anchorClipId'], 'caption-1']]);

    expect(issues).toEqual([
      { code: 'missing-anchor', path: ['narration', 'clips', 0, 'anchorClipId'] },
    ]);
  });

  it('measures the offset against the effective duration: 5 000 000 at speed 2 is out, one less is in', () => {
    const inside = issuesIn([[['captions', 1, 'offset'], 4999999]]);
    const outside = issuesIn([[['captions', 1, 'offset'], 5000000]]);

    expect([inside, outside]).toEqual([
      [],
      [{ code: 'offset-out-of-range', path: ['captions', 1, 'offset'] }],
    ]);
  });

  it('applies the same offset rule to narration', () => {
    const issues = issuesIn([[['narration', 'clips', 0, 'offset'], 5000000]]);

    expect(issues).toEqual([
      { code: 'offset-out-of-range', path: ['narration', 'clips', 0, 'offset'] },
    ]);
  });

  it('rejects any caption on an empty sequence', () => {
    const issues = issuesIn([[['captions'], [caption('c1', 'clip-1', 0, 1000000)]]], v1Empty);

    expect(issues).toEqual([{ code: 'missing-anchor', path: ['captions', 0, 'anchorClipId'] }]);
  });
});

describe('I9 captions do not overlap', () => {
  const photoAt = (offset: number) => ['clip-photo', offset] as const;

  it('accepts captions that touch', () => {
    const captions = [
      caption('c1', 'clip-video', 0, 1000000),
      caption('c2', 'clip-video', 1000000, 1000000),
    ];

    const issues = issuesIn([[['captions'], captions]]);

    expect(issues).toEqual([]);
  });

  it('rejects the later caption of an overlap', () => {
    const captions = [
      caption('c1', 'clip-video', 0, 1000000),
      caption('c2', 'clip-video', 999999, 1000000),
    ];

    const issues = issuesIn([[['captions'], captions]]);

    expect(issues).toEqual([{ code: 'overlap', path: ['captions', 1, 'offset'] }]);
  });

  it('compares with the longest earlier end: a short caption inside a long one does not hide a later overlap', () => {
    const captions = [
      caption('c1', 'clip-video', 0, 4000000),
      caption('c2', 'clip-video', 1000000, 500000),
      caption('c3', 'clip-video', 3000000, 500000),
    ];

    const issues = issuesIn([[['captions'], captions]]);

    expect(issues).toEqual([
      { code: 'overlap', path: ['captions', 1, 'offset'] },
      { code: 'overlap', path: ['captions', 2, 'offset'] },
    ]);
  });

  it('finds an overlap when the captions are stored out of timeline order', () => {
    const [anchor, offset] = photoAt(3500000);
    const early = caption('early', 'clip-video', 0, 1000000);
    const late = caption('late', anchor, offset, 1000000);

    const issues = issuesIn([[['captions'], [late, early]]]);

    expect(issues).toEqual([{ code: 'overlap', path: ['captions', 0, 'offset'] }]);
  });

  it('measures captions on the timeline, across different anchors', () => {
    const first = caption('c1', 'clip-photo', 3900000, 400000);
    const second = caption('c2', 'clip-video', 0, 800000);

    const issues = issuesIn([[['captions'], [first, second]]]);

    // c2 spans [3.2 s, 4.0 s) and c1 [3.9 s, 4.3 s): c1 is the later one on the timeline.
    expect(issues).toEqual([{ code: 'overlap', path: ['captions', 0, 'offset'] }]);
  });

  it('reports an overlap whose caption ends beyond the safe range without throwing', () => {
    const captions = [
      caption('c1', 'clip-video', 0, Number.MAX_SAFE_INTEGER),
      caption('c2', 'clip-video', 1, Number.MAX_SAFE_INTEGER),
    ];

    const issues = issuesIn([[['captions'], captions]]);

    expect(issues).toEqual([{ code: 'overlap', path: ['captions', 1, 'offset'] }]);
  });
});

describe('I10 narration clips do not overlap', () => {
  it('accepts clips that touch, and rejects the later one of an overlap', () => {
    const touching = [
      narrationClip('n1', 'clip-video', 0, 1000000),
      narrationClip('n2', 'clip-video', 1000000, 1000000),
    ];
    const overlapping = [
      narrationClip('n1', 'clip-video', 0, 1000000),
      narrationClip('n2', 'clip-video', 999999, 1000000),
    ];

    const results = [
      issuesIn([[['narration', 'clips'], touching]]),
      issuesIn([[['narration', 'clips'], overlapping]]),
    ];

    expect(results).toEqual([[], [{ code: 'overlap', path: ['narration', 'clips', 1, 'offset'] }]]);
  });

  it('compares with the longest earlier end: a short clip inside a long one does not hide a later overlap', () => {
    const clips = [
      narrationClip('n1', 'clip-video', 0, 4000000),
      narrationClip('n2', 'clip-video', 1000000, 500000),
      narrationClip('n3', 'clip-video', 3000000, 500000),
    ];

    const issues = issuesIn([[['narration', 'clips'], clips]]);

    expect(issues).toEqual([
      { code: 'overlap', path: ['narration', 'clips', 1, 'offset'] },
      { code: 'overlap', path: ['narration', 'clips', 2, 'offset'] },
    ]);
  });

  it('measures the clip by its source range, out minus in', () => {
    const clips = [
      narrationClip('n1', 'clip-video', 0, 3000000),
      narrationClip('n2', 'clip-video', 2999999, 100000),
    ];

    const issues = issuesIn([[['narration', 'clips'], clips]]);

    expect(issues).toEqual([{ code: 'overlap', path: ['narration', 'clips', 1, 'offset'] }]);
  });
});

describe('I11 music clips overlap only across tracks', () => {
  it('accepts overlapping clips on two tracks (the fixture has them)', () => {
    const issues = issuesIn([]);

    expect(issues).toEqual([]);
  });

  it('accepts clips that touch on one track, and rejects one µs of overlap', () => {
    const touching = [musicClip('m1', 0, 1000000), musicClip('m2', 1000000, 1000000)];
    const overlapping = [musicClip('m1', 0, 1000000), musicClip('m2', 999999, 1000000)];

    const results = [
      issuesIn([[['music', 0, 'clips'], touching]]),
      issuesIn([[['music', 0, 'clips'], overlapping]]),
    ];

    expect(results).toEqual([[], [{ code: 'overlap', path: ['music', 0, 'clips', 1, 'start'] }]]);
  });

  it('compares with the longest earlier end: a short clip inside a long one does not hide a later overlap', () => {
    const clips = [
      musicClip('m1', 0, 4000000),
      musicClip('m2', 1000000, 500000),
      musicClip('m3', 3000000, 500000),
    ];

    const issues = issuesIn([[['music', 0, 'clips'], clips]]);

    expect(issues).toEqual([
      { code: 'overlap', path: ['music', 0, 'clips', 1, 'start'] },
      { code: 'overlap', path: ['music', 0, 'clips', 2, 'start'] },
    ]);
  });

  it('finds an overlap in clips stored out of order', () => {
    const clips = [musicClip('m1', 500000, 1000000), musicClip('m2', 0, 1000000)];

    const issues = issuesIn([[['music', 0, 'clips'], clips]]);

    expect(issues).toEqual([{ code: 'overlap', path: ['music', 0, 'clips', 0, 'start'] }]);
  });
});

describe('several problems', () => {
  it('gives two issues for two independent problems, in rule order', () => {
    const issues = issuesIn([
      [['assets', 'audio-voice', 'id'], 'audio-other'],
      [['music', 1, 'clips', 0, 'assetId'], 'gone'],
    ]);

    expect(issues).toEqual([
      { code: 'asset-key-mismatch', path: ['assets', 'audio-voice', 'id'] },
      { code: 'missing-asset', path: ['music', 1, 'clips', 0, 'assetId'] },
    ]);
  });

  it('returns the same issues in the same order on every call', () => {
    const project = load([
      [['assets', 'audio-voice', 'id'], 'audio-other'],
      [['captions', 0, 'anchorClipId'], 'gone'],
    ]);

    const [first, second] = [validateProject(project), validateProject(project)];

    expect(first).toEqual(second);
  });

  it('names the path in each message', () => {
    const issues = validateProject(load([[['captions', 0, 'anchorClipId'], 'gone']]));

    expect(issues.map((issue) => issue.message.startsWith('captions[0].anchorClipId: '))).toEqual([
      true,
    ]);
  });
});

describe('hostile but schema-valid projects', () => {
  const huge = Number.MAX_SAFE_INTEGER;
  const cases: readonly [string, readonly Edit[]][] = [
    ['the smallest positive speed', [[['sequence', 1, 'speed'], 5e-324]]],
    ['the largest speed', [[['sequence', 1, 'speed'], 1.7976931348623157e308]]],
    [
      'a huge source range',
      [
        [['sequence', 1, 'in'], 0],
        [['sequence', 1, 'out'], huge],
      ],
    ],
    [
      'a huge in point',
      [
        [['sequence', 1, 'in'], huge - 1],
        [['sequence', 1, 'out'], huge],
      ],
    ],
    [
      'huge anchor offsets',
      [
        [['captions', 0, 'offset'], huge],
        [['narration', 'clips', 0, 'offset'], huge],
      ],
    ],
    [
      'huge caption durations',
      [
        [['captions', 0, 'duration'], huge],
        [['captions', 2, 'duration'], huge],
      ],
    ],
    [
      'huge fades',
      [
        [['music', 0, 'clips', 0, 'fadeIn'], huge],
        [['music', 0, 'clips', 0, 'fadeOut'], huge],
      ],
    ],
    [
      'huge music times',
      [
        [['music', 0, 'clips', 0, 'start'], huge],
        [['music', 0, 'clips', 0, 'out'], huge],
      ],
    ],
    [
      'huge narration range',
      [
        [['narration', 'clips', 0, 'in'], 0],
        [['narration', 'clips', 0, 'out'], huge],
      ],
    ],
    [
      'huge transition durations',
      [
        [['sequence', 0, 'transitionIn', 'duration'], huge],
        [['sequence', 1, 'transitionIn', 'duration'], huge],
      ],
    ],
    ['a huge photo duration', [[['sequence', 0, 'duration'], huge]]],
    [
      'a tie at half a microsecond',
      [
        [['sequence', 1, 'in'], 0],
        [['sequence', 1, 'out'], 1],
        [['sequence', 1, 'speed'], 2],
      ],
    ],
    [
      'every sequence clip a huge text clip',
      [[['sequence'], [textClip('a', huge), textClip('b', huge), textClip('c', huge)]]],
    ],
  ];

  it.each(cases)('does not throw for %s', (_label, edits) => {
    const project = load(edits);

    const run = () => validateProject(project);

    expect(run).not.toThrow();
    expect(Array.isArray(run())).toBe(true);
  });
});
