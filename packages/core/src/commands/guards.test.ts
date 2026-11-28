import { describe, expect, it } from 'vitest';

import { asClipId } from '../model/index';
import type { Project } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import {
  assertCurrentVersion,
  failLookup,
  findAsset,
  findVisualClip,
  requireDistinct,
  requireIndex,
  requireMicros,
  requirePresetId,
  sequenceDurations,
  without,
} from './guards';

function rejectedWith(code: ProjectModelErrorCode): unknown {
  return expect.objectContaining({ name: 'ProjectModelError', code });
}

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

const everyField = fixtureProject('v1-every-field');

describe('assertCurrentVersion (C2)', () => {
  it('accepts schema version 1', () => {
    const run = () => assertCurrentVersion(everyField);

    expect(run).not.toThrow();
  });

  it.each([0, 2, 7])('refuses schema version %s', (schemaVersion) => {
    const run = () => assertCurrentVersion({ ...everyField, schemaVersion });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('requireMicros (C5)', () => {
  it('returns 0 for -0 and never -0', () => {
    const value = requireMicros(-0, 'time');

    expect(Object.is(value, 0)).toBe(true);
  });

  it.each([
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['a negative', -1],
    ['2^53', 2 ** 53],
    ['Infinity', Number.POSITIVE_INFINITY],
  ])('throws invalid-argument for %s', (_label, value) => {
    const run = () => requireMicros(value, 'time');

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });
});

describe('requireIndex', () => {
  it.each([0, 3])('accepts %s of 0 to 3', (value) => {
    expect(requireIndex(value, 3, 'at')).toBe(value);
  });

  it.each([-1, 4, 1.5, Number.NaN])('throws invalid-argument for %s of 0 to 3', (value) => {
    const run = () => requireIndex(value, 3, 'at');

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });
});

describe('requireDistinct and requirePresetId', () => {
  it('throws invalid-argument for a repeated ID', () => {
    const run = () => requireDistinct(['a', 'b', 'a'], 'clipIds');

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('accepts distinct IDs', () => {
    const run = () => requireDistinct(['a', 'b'], 'clipIds');

    expect(run).not.toThrow();
  });

  it.each(['', 'transition.crossfade', 'Transition@1', 'a@0', `${'a'.repeat(63)}@1`])(
    'throws invalid-argument for the preset ID "%s"',
    (id) => {
      const run = () => requirePresetId(id, 'id');

      expect(run).toThrow(rejectedWith('invalid-argument'));
    },
  );

  it('accepts a preset ID of exactly 64 characters', () => {
    const run = () => requirePresetId(`${'a'.repeat(62)}@1`, 'id');

    expect(run).not.toThrow();
  });
});

describe('lookups', () => {
  it('throws unknown-id for an ID that names nothing', () => {
    const run = () => findVisualClip(everyField, 'nothing');

    expect(run).toThrow(rejectedWith('unknown-id'));
  });

  it.each(['caption-1', 'music-a', 'narration-1', 'audio-song'])(
    'throws wrong-kind for the ID "%s", which is not a visual clip',
    (id) => {
      const run = () => findVisualClip(everyField, id);

      expect(run).toThrow(rejectedWith('wrong-kind'));
    },
  );

  it('throws wrong-kind for an asset of another kind', () => {
    const run = () => findAsset(everyField, 'audio-song', 'photo');

    expect(run).toThrow(rejectedWith('wrong-kind'));
  });

  it('does not resolve an inherited property name as an asset', () => {
    const run = () => findAsset(everyField, 'constructor', 'photo');

    expect(run).toThrow(rejectedWith('unknown-id'));
  });

  it('finds an asset of the right kind and a clip by ID', () => {
    const asset = findAsset(everyField, 'audio-song', 'audio');
    const found = findVisualClip(everyField, 'clip-video');

    expect([asset.id, found.index]).toEqual(['audio-song', 1]);
  });

  it('failLookup names the expected thing', () => {
    const run = () => failLookup(everyField, asClipId('clip-photo'), 'music clip');

    expect(run).toThrow(rejectedWith('wrong-kind'));
  });
});

describe('without', () => {
  it('returns a copy that lacks the key and leaves the original alone', () => {
    const original = { a: 1, b: 2 };

    const copy = without(original, 'a');

    expect([copy, original]).toEqual([{ b: 2 }, { a: 1, b: 2 }]);
  });
});

describe('sequenceDurations', () => {
  it('returns the effective duration of each clip: speed 2 halves 10 s, speed 0.5 doubles 2 s', () => {
    const durations = sequenceDurations(everyField);

    expect(durations).toEqual([4_000_000, 5_000_000, 4_000_000, 3_000_000]);
  });
});
