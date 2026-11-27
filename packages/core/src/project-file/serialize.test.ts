import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { Project } from '../model/index';
import { FIXTURES } from './fixtures/index';
import { v1EveryField } from './fixtures/v1-every-field';
import { parseProjectFile, serializeProject } from './index';

function loaded(text: string): Project {
  const result = parseProjectFile(text);
  if (!result.ok) throw new Error(`fixture did not load: ${JSON.stringify(result.error)}`);
  return result.project;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((member) => deepFreeze(member));
    Object.freeze(value);
  }
  return value;
}

/** The same value with the keys of every object created in the opposite order. */
function reversedKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reversedKeys);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .reverse()
      .map(([key, member]) => [key, reversedKeys(member)]),
  );
}

const builtProject: Project = {
  schemaVersion: 1,
  id: 'built',
  name: 'Built in a test',
  canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
  defaultFit: 'fit',
  assets: {
    [asAssetId('photo-1')]: {
      id: asAssetId('photo-1'),
      kind: 'photo',
      fingerprint: `fp1-10-${'ab'.repeat(32)}`,
      fileName: 'a.jpg',
      locations: { linux: '/a.jpg' },
      metadata: { mimeType: 'image/jpeg', width: 10, height: 10, orientation: 1 },
    },
  },
  sequence: [
    {
      id: asClipId('clip-1'),
      kind: 'photo',
      assetId: asAssetId('photo-1'),
      duration: 3_000_000,
      rotation: 0,
      effects: [{ id: 'effect.unknown-yet@7', params: { amount: 0.5 } }],
    },
  ],
  captions: [],
  music: [{ id: 'music-1', volume: 1, clips: [] }],
  narration: { volume: 1, clips: [] },
  ducking: { enabled: false, amount: 0.5 },
};

describe('round trip (exit criterion 1)', () => {
  it.each(FIXTURES.map((fixture) => [fixture.name, fixture.text] as const))(
    'serialize then parse returns an equal project for %s',
    (_name, text) => {
      const project = loaded(text);

      const again = loaded(serializeProject(project));

      expect(again).toStrictEqual(project);
    },
  );

  it('returns an equal project for one built in the test', () => {
    const again = loaded(serializeProject(builtProject));

    expect(again).toStrictEqual(builtProject);
  });

  it('keeps text with a newline, U+2028, a character outside the BMP, a backslash, and a quote', () => {
    const project = loaded(v1EveryField);

    const again = loaded(serializeProject(project));

    expect(again.captions.map((caption) => caption.text.content)).toEqual([
      'Line one\nLine two\u2028and a smiley \u{1F600}',
      '',
      'Caption with a "quote" and a back\\slash',
    ]);
    expect(again.assets[asAssetId('photo-all')]?.locations.windows).toBe(
      'C:\\Users\\Anna\\Pictures\\Holiday\\beach.jpg',
    );
  });
});

describe('unknown presets survive load and save (exit criterion 2)', () => {
  it('keeps an unknown preset ID with its parameters, and an unknown font ID', () => {
    const project = loaded(serializeProject(loaded(v1EveryField)));

    const video = project.sequence[1];
    const text = project.sequence[3];
    expect({
      transition: video?.transitionIn,
      font: text?.kind === 'text' && text.text.fontId,
    }).toEqual({
      transition: {
        id: 'transition.future.swirl@3',
        params: { turns: 2.5, mode: 'double', reverse: true },
        duration: 800_000,
      },
      font: 'future-font-9',
    });
  });

  it('keeps the unknown ID of a project built in a test through save, load, and save', () => {
    const again = loaded(serializeProject(builtProject));

    const text = serializeProject(again);

    expect(again.sequence[0]?.effects[0]).toEqual({
      id: 'effect.unknown-yet@7',
      params: { amount: 0.5 },
    });
    expect(text).toContain('"id": "effect.unknown-yet@7"');
  });

  it('keeps an unknown preset ID of 64 characters through save, load, and save', () => {
    const longId = `effect.${'a'.repeat(55)}@1`;
    const first = loaded(
      serializeProject({
        ...builtProject,
        sequence: [{ ...builtProject.sequence[0]!, effects: [{ id: longId }] }],
      }),
    );

    const text = serializeProject(first);

    expect(longId).toHaveLength(64);
    expect(first.sequence[0]?.effects[0]).toEqual({ id: longId });
    expect(serializeProject(loaded(text))).toBe(text);
  });
});

describe('F6 format', () => {
  const text = serializeProject(builtProject);

  it('starts with schemaVersion as the first key, indented by two spaces', () => {
    expect(text.startsWith('{\n  "schemaVersion": 1,\n')).toBe(true);
  });

  it('uses LF only and ends with exactly one newline', () => {
    expect([text.includes('\r'), text.endsWith('}\n'), text.endsWith('\n\n')]).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('gives the same text whatever order the keys were created in', () => {
    const reversed = reversedKeys(loaded(v1EveryField)) as Project;
    const original = loaded(v1EveryField);

    expect(serializeProject(reversed)).toBe(serializeProject(original));
  });

  it('puts schemaVersion first even when it was created last', () => {
    const { schemaVersion, ...rest } = builtProject;
    const lastFirst: Project = { ...rest, schemaVersion };

    expect(serializeProject(lastFirst).startsWith('{\n  "schemaVersion": 1,\n')).toBe(true);
  });

  it('is deterministic', () => {
    expect(serializeProject(builtProject)).toBe(serializeProject(builtProject));
  });

  it('does not mutate a frozen input', () => {
    const frozen = deepFreeze(structuredClone(builtProject));
    const before = JSON.stringify(frozen);

    const written = serializeProject(frozen);

    expect(JSON.stringify(frozen)).toBe(before);
    expect(written.length).toBeGreaterThan(0);
  });

  it('does not validate: a project that breaks an invariant is still written', () => {
    const broken: Project = {
      ...builtProject,
      captions: [],
      sequence: [],
      narration: {
        volume: 1,
        clips: [
          {
            id: asClipId('n'),
            assetId: asAssetId('missing'),
            in: 0,
            out: 1,
            fadeIn: 0,
            fadeOut: 0,
            volume: 1,
            anchorClipId: asClipId('none'),
            offset: 0,
          },
        ],
      },
    };

    const run = () => serializeProject(broken);

    expect(run).not.toThrow();
  });
});

describe('F6 refusal of other versions (ADR-0010)', () => {
  it.each([
    ['2', 2],
    ['0', 0],
    ['a newer file read leniently', 3],
  ])('throws not-current-version for schemaVersion %s', (_label, schemaVersion) => {
    const project: Project = { ...builtProject, schemaVersion };

    const run = () => serializeProject(project);

    expect(run).toThrow(
      expect.objectContaining({ name: 'ProjectModelError', code: 'not-current-version' }),
    );
  });

  it('refuses to write back a project that was opened read-only', () => {
    const newer = v1EveryField.replace('"schemaVersion": 1', '"schemaVersion": 2');
    const result = parseProjectFile(newer);

    const run = () => serializeProject(result.ok ? result.project : builtProject);

    expect(result.ok && result.readOnly?.fileVersion).toBe(2);
    expect(run).toThrow(expect.objectContaining({ code: 'not-current-version' }));
  });
});
