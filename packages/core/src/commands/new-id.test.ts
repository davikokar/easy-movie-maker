import { describe, expect, it } from 'vitest';

import type { Project } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { drawId, usedIds } from './new-id';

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

describe('usedIds', () => {
  it('holds the IDs of assets, clips, captions, music tracks, music clips, and narration clips', () => {
    const used = usedIds(everyField);

    expect(
      ['audio-song', 'clip-text', 'caption-3', 'music-b', 'music-clip-b1', 'narration-1'].filter(
        (id) => !used.has(id),
      ),
    ).toEqual([]);
  });
});

describe('drawId (C4)', () => {
  it.each(['a', 'A1', 'x_y-z', '7up', 'f47ac10b-58cc-4372-a567-0e02b2c3d479', 'a'.repeat(64)])(
    'accepts the ID "%s"',
    (id) => {
      const id1 = drawId(new Set(), () => id);

      expect(id1).toBe(id);
    },
  );

  it.each([
    ['an empty string', ''],
    ['65 characters', 'a'.repeat(65)],
    ['__proto__', '__proto__'],
    ['a leading dash', '-a'],
    ['a space', 'a b'],
    ['a newline at the end', 'a\n'],
  ])('throws invalid-generated-id for %s', (_label, id) => {
    const run = () => drawId(new Set(), () => id);

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws invalid-generated-id for a value that is not a string', () => {
    const run = () => drawId(new Set(), (() => undefined) as unknown as () => string);

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it.each([
    ['an asset', 'audio-song'],
    ['a visual clip', 'clip-photo'],
    ['a caption', 'caption-2'],
    ['a music track', 'music-a'],
    ['a music clip', 'music-clip-a1'],
    ['a narration clip', 'narration-1'],
  ])('throws invalid-generated-id for an ID already used by %s', (_label, id) => {
    const used = usedIds(everyField);

    const run = () => drawId(used, () => id);

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws invalid-generated-id when one command draws the same ID twice', () => {
    const used = new Set<string>();
    drawId(used, () => 'same');

    const run = () => drawId(used, () => 'same');

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('calls the generator exactly once per drawn ID', () => {
    let calls = 0;
    const generator = () => `id-${(calls += 1)}`;
    const used = new Set<string>();

    const ids = [drawId(used, generator), drawId(used, generator), drawId(used, generator)];

    expect([ids, calls]).toEqual([['id-1', 'id-2', 'id-3'], 3]);
  });

  it('adds the drawn ID to the used set', () => {
    const used = new Set<string>();

    drawId(used, () => 'fresh');

    expect(used.has('fresh')).toBe(true);
  });
});
