import { describe, expect, it } from 'vitest';

import { FIXTURES } from './fixtures/index';
import { v1EveryField } from './fixtures/v1-every-field';
import { v1Empty } from './fixtures/v1-empty';
import { v1Skeleton } from './fixtures/v1-skeleton';
import { parseProjectFile } from './index';
import type { ProjectFileResult } from './index';
import type { Migration } from './migrations';
import { parseProjectFileWith } from './parse';

type Path = readonly (string | number)[];

function edited(path: Path, value: unknown, text: string = v1EveryField): string {
  const root: unknown = JSON.parse(text);
  const parent = path
    .slice(0, -1)
    .reduce<unknown>((node, key) => (node as Record<string | number, unknown>)[key], root);
  (parent as Record<string | number, unknown>)[path[path.length - 1] as string | number] = value;
  return JSON.stringify(root);
}

function failure(result: ProjectFileResult) {
  if (result.ok) throw new Error('expected a failure');
  return {
    code: result.error.code,
    fileVersion: result.error.fileVersion,
    issues: result.error.issues.map(({ code, path }) => ({ code, path })),
  };
}

describe('every fixture loads', () => {
  it.each(FIXTURES.map((fixture) => [fixture.name, fixture.text] as const))(
    '%s is an editable project with no read-only reason and no migration',
    (_name, text) => {
      const result = parseProjectFile(text);

      expect(result.ok).toBe(true);
      expect('readOnly' in result).toBe(false);
      expect('migratedFrom' in result).toBe(false);
    },
  );

  it('loads the content of v1-skeleton', () => {
    const result = parseProjectFile(v1Skeleton);

    expect(
      result.ok && [result.project.sequence.length, Object.keys(result.project.assets).length],
    ).toEqual([3, 4]);
  });
});

describe('F2 loading order', () => {
  it.each([
    ['the empty string', ''],
    ['whitespace', '  '],
    ['an unterminated object', '{'],
    ['a stray word', 'nope'],
    ['a trailing comma', '{"schemaVersion":1,}'],
    ['single quotes', "{'schemaVersion':1}"],
  ])('reports %s as invalid-json at the root', (_label, text) => {
    const result = parseProjectFile(text);

    expect(failure(result)).toEqual({
      code: 'invalid-json',
      fileVersion: undefined,
      issues: [{ code: 'invalid-format', path: [] }],
    });
  });

  it.each([
    ['an array', '[]'],
    ['null', 'null'],
    ['a number', '7'],
    ['a string', '"project"'],
    ['true', 'true'],
  ])('reports %s as not-a-project', (_label, text) => {
    const result = parseProjectFile(text);

    expect(failure(result).code).toBe('not-a-project');
  });

  it.each([
    ['missing', '{}', 'invalid-type'],
    ['the string "1"', '{"schemaVersion":"1"}', 'invalid-type'],
    ['null', '{"schemaVersion":null}', 'invalid-type'],
    ['0', '{"schemaVersion":0}', 'out-of-range'],
    ['−1', '{"schemaVersion":-1}', 'out-of-range'],
    ['1.5', '{"schemaVersion":1.5}', 'out-of-range'],
    ['2^53', '{"schemaVersion":9007199254740992}', 'out-of-range'],
    ['infinite (1e999)', '{"schemaVersion":1e999}', 'out-of-range'],
  ])('reports a schemaVersion that is %s', (_label, text, code) => {
    const result = parseProjectFile(text);

    expect(failure(result)).toEqual({
      code: 'invalid-schema-version',
      fileVersion: undefined,
      issues: [{ code, path: ['schemaVersion'] }],
    });
  });

  it('accepts one leading byte-order mark', () => {
    const result = parseProjectFile(`\uFEFF${v1Empty}`);

    expect(result.ok).toBe(true);
  });

  it('does not accept a second byte-order mark', () => {
    const result = parseProjectFile(`\uFEFF\uFEFF${v1Empty}`);

    expect(failure(result).code).toBe('invalid-json');
  });

  it('does not count a schemaVersion nested under another key', () => {
    const result = parseProjectFile('{"constructor":{"schemaVersion":1}}');

    expect(failure(result).code).toBe('invalid-schema-version');
  });

  it('rejects an own __proto__ key before any migration runs', () => {
    const calls: number[] = [];
    const hidesTheKey: Migration = {
      from: 1,
      migrate: (raw) => {
        calls.push(1);
        const copy: Record<string, unknown> = { ...raw, schemaVersion: 2 };
        delete copy['__proto__'];
        return copy;
      },
    };
    const text = v1Empty.replace('"assets": {}', '"assets": {}, "__proto__": { "x": 1 }');

    const result = parseProjectFileWith(text, 2, [hidesTheKey]);

    expect({ calls, result: failure(result) }).toEqual({
      calls: [],
      result: {
        code: 'invalid-project',
        fileVersion: 1,
        issues: [{ code: 'forbidden-key', path: ['__proto__'] }],
      },
    });
  });
});

describe('F4 the current version is validated strictly', () => {
  it('rejects an invalid field as invalid-project, naming its path', () => {
    const text = edited(['sequence', 1, 'speed'], 0);

    const result = parseProjectFile(text);

    expect(failure(result)).toEqual({
      code: 'invalid-project',
      fileVersion: 1,
      issues: [{ code: 'out-of-range', path: ['sequence', 1, 'speed'] }],
    });
  });

  it('rejects an invalid duration at its path', () => {
    const text = edited(['sequence', 3, 'duration'], 1.5);

    const result = parseProjectFile(text);

    expect(failure(result).issues).toEqual([
      { code: 'invalid-micros', path: ['sequence', 3, 'duration'] },
    ]);
  });

  it('rejects an invariant violation with the path validateProject gives', () => {
    const text = edited(['captions', 0, 'anchorClipId'], 'gone');

    const result = parseProjectFile(text);

    expect(failure(result)).toEqual({
      code: 'invalid-project',
      fileVersion: 1,
      issues: [{ code: 'missing-anchor', path: ['captions', 0, 'anchorClipId'] }],
    });
  });

  it('rejects an unknown key in a version 1 file, naming it', () => {
    const text = edited(['sequence', 0, 'colour'], 'red');

    const result = parseProjectFile(text);

    expect(failure(result).issues).toEqual([
      { code: 'unrecognized-key', path: ['sequence', 0, 'colour'] },
    ]);
  });

  it('returns every schema issue, not only the first', () => {
    const text = edited(['sequence', 0, 'colour'], 'red', edited(['ducking', 'amount'], 5));

    const result = parseProjectFile(text);

    expect(
      failure(result)
        .issues.map((issue) => issue.code)
        .sort(),
    ).toEqual(['out-of-range', 'unrecognized-key']);
  });

  it('rejects an own __proto__ key before anything else', () => {
    const result = parseProjectFile('{"schemaVersion":1,"__proto__":{"polluted":true}}');

    expect(failure(result)).toEqual({
      code: 'invalid-project',
      fileVersion: 1,
      issues: [{ code: 'forbidden-key', path: ['__proto__'] }],
    });
  });

  it('keeps the last of a key repeated in one object, as JSON.parse does (known limit)', () => {
    const text = v1Empty.replace('"name": "Empty project"', '"name": "first", "name": "second"');

    const result = parseProjectFile(text);

    expect(result.ok && result.project.name).toBe('second');
  });
});

describe('F5 a newer version opens read-only', () => {
  const newer = (text: string) => edited(['schemaVersion'], 2, text);

  it('opens a version 2 file with an unknown field, read-only, without that field', () => {
    const text = newer(edited(['sequence', 0, 'colour'], 'red'));
    const expected = parseProjectFile(v1EveryField);

    const result = parseProjectFile(text);

    expect(result.ok && result.readOnly).toEqual({
      code: 'newer-schema-version',
      fileVersion: 2,
      supportedVersion: 1,
    });
    expect(result.ok && result.project).toStrictEqual(
      expected.ok && { ...expected.project, schemaVersion: 2 },
    );
  });

  it('opens a file whose version is the largest safe integer', () => {
    const text = v1Empty.replace(
      '"schemaVersion": 1',
      `"schemaVersion": ${Number.MAX_SAFE_INTEGER}`,
    );

    const result = parseProjectFile(text);

    expect(result.ok && result.readOnly?.fileVersion).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('rejects a version 2 file whose known fields are invalid, with the issues', () => {
    const text = newer(edited(['sequence', 1, 'speed'], 0));

    const result = parseProjectFile(text);

    expect(failure(result)).toEqual({
      code: 'unreadable-newer-version',
      fileVersion: 2,
      issues: [{ code: 'out-of-range', path: ['sequence', 1, 'speed'] }],
    });
  });

  it('rejects a version 2 file that breaks an invariant', () => {
    const text = newer(edited(['captions', 0, 'anchorClipId'], 'gone'));

    const result = parseProjectFile(text);

    expect(failure(result).code).toBe('unreadable-newer-version');
  });

  it('rejects an own __proto__ key in a version 2 file', () => {
    const result = parseProjectFile('{"schemaVersion":2,"__proto__":{}}');

    expect(failure(result)).toMatchObject({
      code: 'unreadable-newer-version',
      issues: [{ code: 'forbidden-key', path: ['__proto__'] }],
    });
  });
});

describe('F3 older versions are migrated first', () => {
  const upgrade: Migration = { from: 1, migrate: (raw) => ({ ...raw, schemaVersion: 2 }) };

  it.each(FIXTURES.map((fixture) => [fixture.name, fixture.text] as const))(
    'upgrades %s through a chain to a version 2 and reports where it came from',
    (_name, text) => {
      const result = parseProjectFileWith(text, 2, [upgrade]);

      expect(
        result.ok && [result.migratedFrom, result.project.schemaVersion, result.readOnly],
      ).toEqual([1, 2, undefined]);
    },
  );

  it('checks the migrated file strictly', () => {
    const addsUnknownField: Migration = {
      from: 1,
      migrate: (raw) => ({ ...raw, schemaVersion: 2, colour: 'red' }),
    };

    const result = parseProjectFileWith(v1Empty, 2, [addsUnknownField]);

    expect(failure(result)).toEqual({
      code: 'invalid-project',
      fileVersion: 1,
      issues: [{ code: 'unrecognized-key', path: ['colour'] }],
    });
  });

  it('reports a throwing step as migration-failed with the file’s version', () => {
    const throwing: Migration = {
      from: 1,
      migrate: () => {
        throw new Error('boom');
      },
    };

    const result = parseProjectFileWith(v1Empty, 2, [throwing]);

    expect(failure(result)).toEqual({
      code: 'migration-failed',
      fileVersion: 1,
      issues: [{ code: 'invalid-value', path: ['schemaVersion'] }],
    });
  });

  it('reports a chain with a gap as migration-failed', () => {
    const result = parseProjectFileWith(v1Empty, 3, [
      { from: 2, migrate: (raw) => ({ ...raw, schemaVersion: 3 }) },
    ]);

    expect(failure(result).code).toBe('migration-failed');
  });
});

describe('F7 nothing is thrown', () => {
  const fixtureText = v1EveryField;
  const hostile: readonly (readonly [string, string])[] = [
    ['an empty object', '{}'],
    ['a version only', '{"schemaVersion":1}'],
    ['assets as an array', '{"schemaVersion":1,"assets":[]}'],
    ['every field null', '{"schemaVersion":1,"id":null,"name":null,"canvas":null,"assets":null}'],
    ['a lone surrogate', '"\\ud800"'],
    ['200 000 nested arrays', '['.repeat(200_000)],
    ['200 000 nested closed arrays', `${'['.repeat(200_000)}${']'.repeat(200_000)}`],
    ['100 000 nested objects', '{"a":'.repeat(100_000)],
    ['a huge version', '{"schemaVersion":1e999}'],
    [
      'a newer file with a deep unknown field',
      `{"schemaVersion":2,"x":${'['.repeat(50_000)}${']'.repeat(50_000)}}`,
    ],
    ['the byte-order mark alone', '\uFEFF'],
    ['a NUL character', '\u0000'],
    ['a hostile key', '{"schemaVersion":1,"constructor":1,"toString":2,"hasOwnProperty":3}'],
  ];

  it.each(hostile)('returns a result for %s', (_label, text) => {
    const run = () => parseProjectFile(text);

    expect(run).not.toThrow();
    expect(run().ok).toBe(false);
  });

  it('returns a result for every prefix of a fixture', () => {
    const thrown: number[] = [];
    for (let length = 0; length < fixtureText.length; length += 7) {
      try {
        parseProjectFile(fixtureText.slice(0, length));
      } catch {
        thrown.push(length);
      }
    }

    expect(thrown).toEqual([]);
  });
});
