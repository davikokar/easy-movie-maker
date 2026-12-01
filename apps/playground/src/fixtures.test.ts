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
    ['a fixture name', '?fixture=white-4x3', 'white-4x3'],
    ['another name', '?fixture=missing-photos&x=1', 'missing-photos'],
    ['no query', '', DEFAULT_FIXTURE],
    ['an unknown name', '?fixture=nope', DEFAULT_FIXTURE],
    ['an empty name', '?fixture=', DEFAULT_FIXTURE],
  ])('reads the fixture from %s', (_label, search, expected) => {
    expect(fixtureFromSearch(search)).toBe(expected);
  });
});
