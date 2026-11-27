import { describe, expect, expectTypeOf, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { AssetId, ClipId, Project } from '../model/index';
import { formatPath } from './errors';
import { v1EveryField } from './fixtures/v1-every-field';
import { v1Empty } from './fixtures/v1-empty';
import type { ProjectIssue, ProjectIssueCode } from './index';
import { checkProject, findForbiddenKeys } from './schema';
import type { ParsedProject } from './schema';

type Path = readonly (string | number)[];
type Mode = 'strict' | 'lenient';

const ALL_CODES: readonly ProjectIssueCode[] = [
  'invalid-type',
  'invalid-value',
  'invalid-format',
  'invalid-micros',
  'out-of-range',
  'too-few',
  'unrecognized-key',
  'forbidden-key',
  'duplicate-id',
  'asset-key-mismatch',
  'duplicate-fingerprint',
  'missing-asset',
  'asset-kind-mismatch',
  'invalid-range',
  'fade-exceeds-clip',
  'rect-out-of-bounds',
  'empty-clip',
  'transition-exceeds-clip',
  'invalid-timing',
  'missing-anchor',
  'offset-out-of-range',
  'overlap',
];

// The fixture has these paths: sequence 0 photo, 1 video, 2 silent video, 3 text clip.
function edit(path: Path, value: unknown, text: string = v1EveryField): unknown {
  const root: unknown = JSON.parse(text);
  const parent = path
    .slice(0, -1)
    .reduce<unknown>((node, key) => (node as Record<string | number, unknown>)[key], root);
  const last = path[path.length - 1] as string | number;
  if (value === undefined) delete (parent as Record<string | number, unknown>)[last];
  else (parent as Record<string | number, unknown>)[last] = value;
  return root;
}

function issuesOf(value: unknown, mode: Mode = 'strict'): readonly ProjectIssue[] {
  const result = checkProject(value, mode);
  return result.ok ? [] : result.issues;
}

function summary(issues: readonly ProjectIssue[]): { code: ProjectIssueCode; path: Path }[] {
  return issues.map(({ code, path }) => ({ code, path }));
}

function projectOf(value: unknown, mode: Mode = 'strict'): Project {
  const result = checkProject(value, mode);
  if (!result.ok) throw new Error(`expected a valid project: ${JSON.stringify(result.issues)}`);
  return result.project;
}

describe('the fixtures pass the schema', () => {
  it.each([
    ['v1-every-field', v1EveryField],
    ['v1-empty', v1Empty],
  ])('accepts %s strictly and leniently', (_name, text) => {
    const raw: unknown = JSON.parse(text);

    const issues = [...issuesOf(raw, 'strict'), ...issuesOf(raw, 'lenient')];

    expect(issues).toEqual([]);
  });
});

describe('S1 time', () => {
  const durationPath = ['sequence', 0, 'duration'];

  it.each([
    ['a fraction', 1.5, 'invalid-micros'],
    ['a negative', -1, 'invalid-micros'],
    ['2^53', 2 ** 53, 'invalid-micros'],
    ['a string', '1000', 'invalid-type'],
    ['true', true, 'invalid-type'],
    ['null', null, 'invalid-type'],
  ])('rejects %s as a duration with %s', (_label, value, code) => {
    const rejected = issuesOf(edit(durationPath, value));

    expect(summary(rejected)).toEqual([{ code, path: durationPath }]);
  });

  it('accepts Number.MAX_SAFE_INTEGER', () => {
    const project = projectOf(edit(durationPath, Number.MAX_SAFE_INTEGER));

    expect(project.sequence[0]).toMatchObject({ duration: Number.MAX_SAFE_INTEGER });
  });

  it.each([
    ['a photo clip duration', ['sequence', 0, 'duration']],
    ['a transition duration', ['sequence', 0, 'transitionIn', 'duration']],
    ['a caption duration', ['captions', 0, 'duration']],
    ['an asset duration', ['assets', 'video-audio', 'metadata', 'duration']],
  ])('rejects 0 as %s', (_label, path) => {
    const rejected = issuesOf(edit(path, 0));

    expect(summary(rejected)).toEqual([{ code: 'out-of-range', path }]);
  });

  it.each([
    ['a video in point', ['sequence', 1, 'in']],
    ['a caption offset', ['captions', 0, 'offset']],
    ['a music clip start', ['music', 0, 'clips', 0, 'start']],
    ['a fade', ['music', 0, 'clips', 0, 'fadeIn']],
  ])('accepts 0 as %s', (_label, path) => {
    const rejected = issuesOf(edit(path, 0));

    expect(rejected).toEqual([]);
  });
});

describe('S2 other numbers', () => {
  it.each([
    ['clip volume', ['sequence', 1, 'volume'], 0, 2, -0.001, 2.001],
    ['track volume', ['music', 0, 'volume'], 0, 2, -0.001, 2.001],
    ['narration volume', ['narration', 'volume'], 0, 2, -1, 3],
    ['audio clip volume', ['music', 0, 'clips', 0, 'volume'], 0, 2, -0.5, 2.5],
    ['ducking amount', ['ducking', 'amount'], 0, 1, -0.1, 1.1],
    ['stabilization strength', ['sequence', 1, 'stabilization', 'strength'], 0, 1, -0.1, 1.1],
  ])('%s accepts both limits and rejects just outside', (_label, path, low, high, below, above) => {
    const accepted = [low, high].flatMap((value) => issuesOf(edit(path, value)));
    const rejected = [below, above].map((value) => summary(issuesOf(edit(path, value))));

    expect(accepted).toEqual([]);
    expect(rejected).toEqual([[{ code: 'out-of-range', path }], [{ code: 'out-of-range', path }]]);
  });

  it.each([
    ['speed 0', ['sequence', 1, 'speed'], 0],
    ['a negative speed', ['sequence', 1, 'speed'], -2],
    ['text size 0', ['sequence', 3, 'text', 'size'], 0],
    ['text size above 1', ['sequence', 3, 'text', 'size'], 1.01],
    ['a negative rect x', ['sequence', 0, 'panZoom', 'start', 'x'], -0.1],
    ['rect width 0', ['sequence', 0, 'panZoom', 'start', 'width'], 0],
    ['rect height 0', ['sequence', 3, 'text', 'box', 'height'], 0],
    ['image width 0', ['assets', 'photo-all', 'metadata', 'width'], 0],
    ['a fractional image height', ['assets', 'photo-all', 'metadata', 'height'], 1.5],
    ['sample rate 0', ['assets', 'audio-song', 'metadata', 'sampleRate'], 0],
    ['a fractional channel count', ['assets', 'audio-song', 'metadata', 'channels'], 1.5],
    ['aspect width 0', ['canvas', 'aspect', 'w'], 0],
    ['frame rate num 0', ['assets', 'video-audio', 'metadata', 'frameRate', 'num'], 0],
    ['frame rate den 2^53', ['assets', 'video-audio', 'metadata', 'frameRate', 'den'], 2 ** 53],
  ])('rejects %s', (_label, path, value) => {
    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'out-of-range', path }]);
  });

  it.each([
    ['speed far below 1', ['sequence', 1, 'speed'], 1e-300],
    ['text size 1', ['sequence', 3, 'text', 'size'], 1],
    ['an aspect that is not reduced', ['canvas', 'aspect', 'w'], 32],
  ])('accepts %s', (_label, path, value) => {
    const rejected = issuesOf(edit(path, value));

    expect(rejected).toEqual([]);
  });

  it('rejects a string and an infinite number (1e999 in the text) as numbers', () => {
    const infinite = JSON.parse(
      v1EveryField.replace('"radius": 4.5', '"radius": 1e999'),
    ) as unknown;

    const rejected = [
      summary(issuesOf(edit(['ducking', 'amount'], '0.5'))),
      summary(issuesOf(infinite)),
    ];

    expect(rejected).toEqual([
      [{ code: 'invalid-type', path: ['ducking', 'amount'] }],
      [{ code: 'out-of-range', path: ['sequence', 0, 'effects', 1, 'params', 'radius'] }],
    ]);
  });

  it('loads -0 as 0 everywhere a number is stored (R6)', () => {
    const text = v1EveryField
      .replace('"volume": 1.5', '"volume": -0')
      .replace('"in": 2000000', '"in": -0');

    const project = projectOf(JSON.parse(text));

    const video = project.sequence[1];
    expect(video?.kind === 'video' && Object.is(video.volume, 0) && Object.is(video.in, 0)).toBe(
      true,
    );
  });

  it('loads -0 in a preset parameter as 0', () => {
    const raw = edit(['sequence', 0, 'effects', 1, 'params', 'radius'], -0);

    const project = projectOf(raw);

    const radius = project.sequence[0]?.effects[1]?.params?.radius;
    expect(Object.is(radius, 0)).toBe(true);
  });
});

describe('S3 literal values', () => {
  it.each([
    ['clip kind', ['sequence', 0, 'kind'], 'audio'],
    ['a missing clip kind', ['sequence', 0, 'kind'], undefined],
    ['asset kind', ['assets', 'photo-all', 'kind'], 'document'],
    ['rotation', ['sequence', 0, 'rotation'], 45],
    ['rotation as a string', ['sequence', 0, 'rotation'], '90'],
    ['pitch', ['sequence', 1, 'pitch'], 'up'],
    ['align', ['sequence', 3, 'text', 'align'], 'justify'],
    ['fit', ['sequence', 0, 'fit'], 'stretch'],
    ['defaultFit', ['defaultFit'], 'zoom'],
    ['background', ['canvas', 'background'], 'grey'],
    ['an audio fade', ['sequence', 1, 'audioFadeIn'], 'instant'],
    ['EXIF orientation 9', ['assets', 'photo-all', 'metadata', 'orientation'], 9],
    ['EXIF orientation 0', ['assets', 'photo-all', 'metadata', 'orientation'], 0],
    ['video asset rotation', ['assets', 'video-audio', 'metadata', 'rotation'], 1],
  ])('rejects an unknown value for %s', (_label, path, value) => {
    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-value', path }]);
  });

  it('rejects a platform key the model does not have as an unrecognized key', () => {
    const raw = edit(['assets', 'photo-all', 'locations', 'ios'], '/var/x.jpg');

    const rejected = issuesOf(raw);

    expect(summary(rejected)).toEqual([
      { code: 'unrecognized-key', path: ['assets', 'photo-all', 'locations', 'ios'] },
    ]);
  });
});

describe('S4 strings', () => {
  const idPath = ['sequence', 0, 'id'];

  it.each([
    ['the empty string', ''],
    ['65 characters', 'a'.repeat(65)],
    ['a leading underscore', '_clip'],
    ['a leading hyphen', '-clip'],
    ['__proto__', '__proto__'],
    ['a space', 'clip 1'],
    ['a dot', 'clip.1'],
    ['a newline at the end', 'clip-1\n'],
  ])('rejects the ID %s', (_label, value) => {
    const rejected = issuesOf(edit(idPath, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path: idPath }]);
  });

  it.each([
    ['a UUID', '3f2504e0-4f89-41d3-9a0c-0305e82c3301'],
    ['clip-1', 'clip-1'],
    ['64 characters', 'a'.repeat(64)],
    ['a single digit', '7'],
    ['constructor', 'constructor'],
  ])('accepts the ID %s', (_label, value) => {
    const rejected = issuesOf(edit(idPath, value));

    expect(rejected).toEqual([]);
  });

  it.each([
    ['an ID without a version', 'crossfade'],
    ['version 0', 'x@0'],
    ['a leading zero in the version', 'x@01'],
    ['an uppercase segment', 'X.y@1'],
    ['an empty segment', 'a..b@1'],
    ['a trailing hyphen', 'a-@1'],
    ['a space', 'a b@1'],
    ['a non-numeric version', 'a@x'],
  ])('rejects the preset ID %s', (_label, value) => {
    const path = ['sequence', 0, 'effects', 0, 'id'];

    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it('accepts an unknown well-formed preset ID with parameters, unchanged (ADR-0007)', () => {
    const raw = edit(['sequence', 0, 'effects', 0], {
      id: 'effect.not-invented-yet@12',
      params: { amount: 0.5, label: 'x', on: true },
    });

    const project = projectOf(raw);

    expect(project.sequence[0]?.effects[0]).toStrictEqual({
      id: 'effect.not-invented-yet@12',
      params: { amount: 0.5, label: 'x', on: true },
    });
  });

  // Every place a preset ID is accepted; each builds a raw project with the given ID there.
  const presetIdPlaces: readonly (readonly [string, Path, (id: string) => unknown])[] = [
    [
      'an effect',
      ['sequence', 0, 'effects', 0, 'id'],
      (id) => edit(['sequence', 0, 'effects', 0, 'id'], id),
    ],
    [
      'an entry fade',
      ['sequence', 0, 'entryFade', 'id'],
      (id) => edit(['sequence', 0, 'entryFade', 'id'], id),
    ],
    [
      'an exit fade',
      ['sequence', 0, 'exitFade', 'id'],
      (id) => edit(['sequence', 0, 'exitFade', 'id'], id),
    ],
    [
      'a transition',
      ['sequence', 0, 'transitionIn', 'id'],
      (id) => edit(['sequence', 0, 'transitionIn', 'id'], id),
    ],
    [
      'a pan and zoom',
      ['sequence', 0, 'panZoom', 'presetId'],
      (id) => edit(['sequence', 0, 'panZoom', 'presetId'], id),
    ],
    [
      'a text clip entry',
      ['sequence', 3, 'text', 'entry', 'id'],
      (id) => edit(['sequence', 3, 'text', 'entry', 'id'], id),
    ],
    [
      'a text clip exit',
      ['sequence', 3, 'text', 'exit', 'id'],
      (id) => edit(['sequence', 3, 'text', 'exit', 'id'], id),
    ],
    [
      'a caption entry',
      ['captions', 0, 'text', 'entry', 'id'],
      (id) => edit(['captions', 0, 'text', 'entry', 'id'], id),
    ],
    [
      'a caption exit',
      ['captions', 1, 'text', 'exit', 'id'],
      (id) => edit(['captions', 1, 'text', 'exit'], { id }),
    ],
  ];
  const presetIdOf64 = `${'a'.repeat(62)}@1`;
  const presetIdOf65 = `${'a'.repeat(63)}@1`;

  it.each(presetIdPlaces)('accepts a preset ID of 64 characters as %s', (_label, _path, build) => {
    expect(presetIdOf64).toHaveLength(64);

    const rejected = issuesOf(build(presetIdOf64));

    expect(rejected).toEqual([]);
  });

  it.each(presetIdPlaces)('rejects a preset ID of 65 characters as %s', (_label, path, build) => {
    expect(presetIdOf65).toHaveLength(65);

    const rejected = issuesOf(build(presetIdOf65));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it('counts the version suffix toward the 64 characters of a preset ID', () => {
    const path = ['sequence', 0, 'effects', 0, 'id'];

    const rejected = issuesOf(edit(path, `${'a'.repeat(60)}@1234`));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it("names the 64-character limit in core's own message for a preset ID", () => {
    const rejected = issuesOf(edit(['sequence', 0, 'effects', 0, 'id'], presetIdOf65));

    expect(rejected[0]?.message).toBe(
      'sequence[0].effects[0].id: expected a versioned preset ID of at most 64 characters, such as "transition.wipe.bow-tie-horizontal@1"',
    );
  });

  it.each([
    ['uppercase hex', '#FFFFFF'],
    ['short hex', '#fff'],
    ['an alpha channel', '#ffffff00'],
    ['a color name', 'white'],
    ['no hash', 'ffffff'],
  ])('rejects the color %s', (_label, value) => {
    const path = ['sequence', 3, 'background'];

    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  const hash = 'a1b2c3d4'.repeat(8);
  it.each([
    ['uppercase hex', `fp1-100-${hash.toUpperCase()}`],
    ['63 digits', `fp1-100-${hash.slice(1)}`],
    ['65 digits', `fp1-100-${hash}0`],
    ['a leading zero in the size', `fp1-0100-${hash}`],
    ['a size above Number.MAX_SAFE_INTEGER', `fp1-9007199254740992-${hash}`],
    ['a missing prefix', `100-${hash}`],
    ['another algorithm', `fp2-100-${hash}`],
    ['no size', `fp1--${hash}`],
  ])('rejects the fingerprint with %s', (_label, value) => {
    const path = ['assets', 'photo-all', 'fingerprint'];

    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it.each([
    ['size 0', `fp1-0-${hash}`],
    ['the largest safe size', `fp1-${Number.MAX_SAFE_INTEGER}-${hash}`],
  ])('accepts the fingerprint with %s', (_label, value) => {
    const rejected = issuesOf(edit(['assets', 'photo-all', 'fingerprint'], value));

    expect(rejected).toEqual([]);
  });

  it.each([
    ['a file name', ['assets', 'photo-all', 'fileName']],
    ['a location', ['assets', 'photo-all', 'locations', 'windows']],
    ['a MIME type', ['assets', 'photo-all', 'metadata', 'mimeType']],
    ['a video codec', ['assets', 'video-audio', 'metadata', 'videoCodec']],
    ['an audio codec', ['assets', 'audio-song', 'metadata', 'codec']],
  ])('rejects an empty string as %s', (_label, path) => {
    const rejected = issuesOf(edit(path, ''));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it.each([
    ['uppercase', 'Sans'],
    ['a space', 'sans regular'],
    ['65 characters', 'a'.repeat(65)],
    ['the empty string', ''],
  ])('rejects a font ID with %s', (_label, value) => {
    const path = ['sequence', 3, 'text', 'fontId'];

    const rejected = issuesOf(edit(path, value));

    expect(summary(rejected)).toEqual([{ code: 'invalid-format', path }]);
  });

  it('accepts an empty name and an empty caption content', () => {
    const raw = edit(['name'], '');

    const project = projectOf(raw);

    expect([project.name, project.captions[1]?.text.content]).toEqual(['', '']);
  });
});

describe('S5 counts', () => {
  it('rejects a project without a music track', () => {
    const rejected = issuesOf(edit(['music'], []));

    expect(summary(rejected)).toEqual([{ code: 'too-few', path: ['music'] }]);
  });

  it('rejects an asset without a location', () => {
    const path = ['assets', 'photo-all', 'locations'];

    const rejected = issuesOf(edit(path, {}));

    expect(summary(rejected)).toEqual([{ code: 'too-few', path }]);
  });

  it('accepts empty effects, sequence, captions, narration clips, and assets', () => {
    const raw: unknown = JSON.parse(v1Empty);

    const issues = issuesOf(raw);

    expect(issues).toEqual([]);
  });
});

describe('S6 unknown keys', () => {
  it.each([
    ['at the top level', ['colour'], ['colour']],
    ['in a clip', ['sequence', 0, 'colour'], ['sequence', 0, 'colour']],
    [
      'in asset metadata',
      ['assets', 'photo-all', 'metadata', 'exposure'],
      ['assets', 'photo-all', 'metadata', 'exposure'],
    ],
    [
      'in a nested rectangle',
      ['sequence', 0, 'panZoom', 'end', 'z'],
      ['sequence', 0, 'panZoom', 'end', 'z'],
    ],
  ])('strict mode rejects an unknown key %s, naming its path', (_label, path, expected) => {
    const rejected = issuesOf(edit(path, 1), 'strict');

    expect(summary(rejected)).toEqual([{ code: 'unrecognized-key', path: expected }]);
  });

  it.each([
    ['at the top level', ['colour']],
    ['in a clip', ['sequence', 0, 'colour']],
    ['in asset metadata', ['assets', 'photo-all', 'metadata', 'exposure']],
    ['in a nested rectangle', ['sequence', 0, 'panZoom', 'end', 'z']],
  ])('lenient mode drops an unknown key %s', (_label, path) => {
    const expected = projectOf(JSON.parse(v1EveryField));

    const lenient = projectOf(edit(path, 1), 'lenient');

    expect(lenient).toStrictEqual(expected);
  });

  it('allows any key in preset parameters', () => {
    const path = ['sequence', 0, 'effects', 0, 'params'];

    const rejected = issuesOf(edit(path, { anything: 1, 'with space': 'x', constructor: true }));

    expect(rejected).toEqual([]);
  });

  it('rejects a preset parameter that is neither number, string, nor boolean', () => {
    const path = ['sequence', 0, 'effects', 0, 'params'];

    const rejected = issuesOf(edit(path, { nested: { a: 1 } }));

    expect(summary(rejected)).toEqual([{ code: 'invalid-type', path: [...path, 'nested'] }]);
  });
});

describe('S7 the __proto__ key', () => {
  it('rejects an own __proto__ key in preset parameters, at its path', () => {
    const text = v1EveryField.replace('"radius": 4.5', '"__proto__": 1, "radius": 4.5');

    const rejected = issuesOf(JSON.parse(text));

    expect(summary(rejected)).toEqual([
      { code: 'forbidden-key', path: ['sequence', 0, 'effects', 1, 'params', '__proto__'] },
    ]);
  });

  it('rejects an own __proto__ key in assets, at its path', () => {
    const text = v1Empty.replace('"assets": {}', '"assets": { "__proto__": {} }');

    const rejected = issuesOf(JSON.parse(text));

    expect(summary(rejected)).toEqual([{ code: 'forbidden-key', path: ['assets', '__proto__'] }]);
  });

  it('rejects it in lenient mode and inside arrays too', () => {
    const text = v1EveryField.replace('"effects": []', '"effects": [{ "__proto__": 1 }]');

    const rejected = issuesOf(JSON.parse(text), 'lenient');

    expect(rejected.map((issue) => issue.code)).toEqual(['forbidden-key']);
  });

  it('allows constructor as a key and as an asset ID', () => {
    const raw = edit(['assets', 'constructor'], {
      id: 'constructor',
      kind: 'photo',
      fingerprint: `fp1-5-${'0'.repeat(64)}`,
      fileName: 'a.jpg',
      locations: { windows: 'C:\\a.jpg' },
      metadata: { mimeType: 'image/jpeg', width: 1, height: 1, orientation: 1 },
    });

    const project = projectOf(raw);

    expect(Object.hasOwn(project.assets, 'constructor')).toBe(true);
  });

  it('walks a very deep input without overflowing the stack', () => {
    const depth = 200_000;
    let deep: unknown = { leaf: true };
    for (let level = 0; level < depth; level += 1) deep = [deep];

    const found = findForbiddenKeys(deep);

    expect(found).toEqual([]);
  });
});

describe('S8 issues are core’s own', () => {
  it('reports only core issue codes, and each message starts with its path', () => {
    const hostile = edit(['sequence', 0], {
      kind: 'photo',
      id: 5,
      extra: 1,
      effects: 'x',
      duration: 'y',
    });
    const inputs: unknown[] = [
      hostile,
      {},
      [],
      null,
      7,
      'text',
      edit(['music'], 'none'),
      edit(['assets'], { 'bad id': 1 }),
    ];

    const issues = inputs.flatMap((input) => issuesOf(input));

    const unexpected = issues.filter(
      (issue) =>
        !ALL_CODES.includes(issue.code) ||
        !issue.message.startsWith(issue.path.length === 0 ? '$' : String(issue.path[0])),
    );
    expect({ count: issues.length > 0, unexpected }).toEqual({ count: true, unexpected: [] });
  });

  it('reports a key of assets that is not an ID as invalid-format at the key', () => {
    const rejected = issuesOf(edit(['assets', 'bad id'], 1));

    expect(summary(rejected).map((issue) => issue.code)).toContain('invalid-format');
  });

  // One input for each Zod issue code the schema can emit, at each kind of position:
  // invalid_type (object, array, record), invalid_union, invalid_key, too_small,
  // unrecognized_keys, and the custom issues of core's own checks.
  it.each([
    ['an object position holding a number', edit(['canvas'], 5), 'canvas: expected an object'],
    ['an object position holding null', edit(['canvas'], null), 'canvas: expected an object'],
    ['an object position holding an array', edit(['canvas'], []), 'canvas: expected an object'],
    ['an array position holding a string', edit(['music'], 'none'), 'music: expected an array'],
    [
      'a nested array position holding an object',
      edit(['sequence', 0, 'effects'], {}),
      'sequence[0].effects: expected an array',
    ],
    ['a record position holding an array', edit(['assets'], []), 'assets: expected an object'],
    [
      'a record of preset parameters holding an array',
      edit(['sequence', 0, 'effects', 0, 'params'], []),
      'sequence[0].effects[0].params: expected an object',
    ],
    ['a clip that is a number', edit(['sequence', 0], 5), 'sequence[0]: expected an object'],
    [
      'an unknown clip kind',
      edit(['sequence', 0, 'kind'], 'audio'),
      'sequence[0].kind: unknown value for a field with a fixed set of kinds',
    ],
    [
      'a missing asset kind',
      edit(['assets', 'photo-all', 'kind'], undefined),
      'assets.photo-all.kind: unknown value for a field with a fixed set of kinds',
    ],
    [
      'an asset key that is not an ID',
      edit(['assets', 'bad id'], 1),
      'assets.bad id: a key that is not a valid ID',
    ],
    ['an empty list of music tracks', edit(['music'], []), 'music: expected at least 1 item'],
    ['an unknown key', edit(['sequence', 0, 'colour'], 1), 'sequence[0].colour: unrecognized key'],
  ])('words the Zod issue for %s in core’s own text', (_label, raw, message) => {
    const messages = issuesOf(raw).map((issue) => issue.message);

    expect(messages).toEqual([message]);
  });

  it('never lets Zod’s wording into a message, and gives every issue a core code and a path', () => {
    const zodWording = /Invalid|received|Expected|Too small|Too big|Unrecognized|>=|<=|to have/;
    const inputs: unknown[] = [
      {},
      [],
      null,
      7,
      'text',
      edit(['canvas'], 5),
      edit(['canvas'], null),
      edit(['canvas', 'aspect'], 'wide'),
      edit(['music'], 'none'),
      edit(['music'], []),
      edit(['music', 0, 'clips'], 5),
      edit(['sequence'], 'x'),
      edit(['sequence', 0], null),
      edit(['sequence', 0], {}),
      edit(['sequence', 0], { kind: 'photo' }),
      edit(['sequence', 0, 'kind'], 'audio'),
      edit(['sequence', 0, 'kind'], undefined),
      edit(['sequence', 0, 'effects'], {}),
      edit(['sequence', 0, 'colour'], 1),
      edit(['sequence', 0, 'duration'], 'x'),
      edit(['sequence', 0, 'duration'], 1.5),
      edit(['sequence', 0, 'duration'], 0),
      edit(['sequence', 0, 'rotation'], 45),
      edit(['sequence', 0, 'id'], ''),
      edit(['sequence', 0, 'effects', 0, 'params'], []),
      edit(['sequence', 0, 'effects', 0, 'params'], { nested: { a: 1 } }),
      edit(['sequence', 1, 'speed'], 0),
      edit(['sequence', 1, 'volume'], 3),
      edit(['ducking', 'enabled'], 'yes'),
      edit(['assets'], []),
      edit(['assets'], 'x'),
      edit(['assets'], { 'bad id': 1 }),
      edit(['assets', 'photo-all'], 5),
      edit(['assets', 'photo-all', 'kind'], 'document'),
      edit(['assets', 'photo-all', 'locations'], {}),
      edit(['assets', 'photo-all', 'metadata', 'orientation'], 9),
      edit(['assets', 'photo-all', 'metadata', 'exposure'], 1),
    ];

    const problems = (['strict', 'lenient'] as const).flatMap((mode) =>
      inputs.flatMap((input) =>
        issuesOf(input, mode).flatMap((issue) => {
          const wrong: string[] = [];
          if (zodWording.test(issue.message)) wrong.push(`Zod wording in ${issue.message}`);
          if (!ALL_CODES.includes(issue.code)) wrong.push(`code ${issue.code} is not a core code`);
          if (!Array.isArray(issue.path)) wrong.push(`no path in ${issue.message}`);
          else if (!issue.message.startsWith(`${formatPath(issue.path)}: `)) {
            wrong.push(`${issue.message} does not start with its path`);
          }
          return wrong;
        }),
      ),
    );
    const issueCount = inputs.flatMap((input) => issuesOf(input)).length;

    expect({ problems, hasIssues: issueCount >= inputs.length }).toEqual({
      problems: [],
      hasIssues: true,
    });
  });
});

describe('M2 the schema matches the model types', () => {
  type DeepMutable<T> = T extends string
    ? T
    : T extends readonly (infer Item)[]
      ? DeepMutable<Item>[]
      : T extends object
        ? { -readonly [Key in keyof T]: DeepMutable<T[Key]> }
        : T;

  it('produces exactly the Project type, apart from readonly', () => {
    expectTypeOf<ParsedProject>().toEqualTypeOf<DeepMutable<Project>>();
    expectTypeOf<ParsedProject>().toExtend<Project>();
  });

  it('keeps a ClipId from being used where an AssetId is expected, and the reverse', () => {
    const takesAssetId = (id: AssetId): string => id;
    const takesClipId = (id: ClipId): string => id;

    // @ts-expect-error a ClipId is not an AssetId
    const fromClip = takesAssetId(asClipId('clip-1'));
    // @ts-expect-error an AssetId is not a ClipId
    const fromAsset = takesClipId(asAssetId('asset-1'));

    expect([fromClip, fromAsset]).toEqual(['clip-1', 'asset-1']);
  });
});
