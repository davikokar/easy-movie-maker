import { describe, expect, it } from 'vitest';

import { asAssetId } from '../model/index';
import type { AudioAsset, PhotoAsset, Project, VideoAsset } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { createHistory, execute, undo } from '../history/index';
import { without } from './guards';
import { addAssets } from './index';
import type { CommandApplied, CommandContext, CommandResult, NewAsset } from './index';

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

function rejectedWith(code: ProjectModelErrorCode): unknown {
  return expect.objectContaining({ name: 'ProjectModelError', code });
}

/** A deterministic generator: id-1, id-2, … and a count of its calls. */
function counter(): CommandContext & { readonly calls: () => number } {
  let calls = 0;
  return { newId: () => `id-${(calls += 1)}`, calls: () => calls };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

function appliedOf(result: CommandResult): CommandApplied {
  if (!result.ok) throw new Error(`rejected: ${JSON.stringify(result.rejection)}`);
  expect(validateProject(result.project)).toEqual([]);
  return result;
}

const skeleton = fixtureProject('v1-skeleton');
const photoAsset = skeleton.assets[asAssetId('photo-1')] as PhotoAsset;
const videoAsset = skeleton.assets[asAssetId('video-1')] as VideoAsset;
const audioAsset = skeleton.assets[asAssetId('song-1')] as AudioAsset;

function fingerprint(digit: string): string {
  return `fp1-1000-${digit.repeat(64)}`;
}

function newPhoto(digit: string): NewAsset {
  return {
    ...without(photoAsset, 'id'),
    fingerprint: fingerprint(digit),
    fileName: `${digit}.jpg`,
  };
}

describe('addAssets (K1)', () => {
  it('adds an asset under an ID from the generator and reports it in `created`', () => {
    const context = counter();

    const result = appliedOf(addAssets(skeleton, [newPhoto('a')], context));

    expect(result.created).toEqual(['id-1']);
    expect(result.project.assets[asAssetId('id-1')]).toEqual({
      ...newPhoto('a'),
      id: 'id-1',
    });
  });

  it('adds photo, video, and audio assets in order, one generator call each', () => {
    const context = counter();
    const assets: NewAsset[] = [
      newPhoto('a'),
      { ...without(videoAsset, 'id'), fingerprint: fingerprint('b') },
      { ...without(audioAsset, 'id'), fingerprint: fingerprint('c') },
    ];

    const result = appliedOf(addAssets(skeleton, assets, context));

    expect([result.created, context.calls()]).toEqual([['id-1', 'id-2', 'id-3'], 3]);
    expect(result.created.map((id) => result.project.assets[asAssetId(id)]?.kind)).toEqual([
      'photo',
      'video',
      'audio',
    ]);
  });

  it('keeps the existing assets and the rest of the project by identity', () => {
    const result = appliedOf(addAssets(skeleton, [newPhoto('a')], counter()));

    expect(result.project.sequence).toBe(skeleton.sequence);
    expect(result.project.music).toBe(skeleton.music);
    expect(result.project.captions).toBe(skeleton.captions);
    expect(
      Object.keys(skeleton.assets).every(
        (id) => result.project.assets[asAssetId(id)] === skeleton.assets[asAssetId(id)],
      ),
    ).toBe(true);
  });

  it('touches no clip: an asset no clip uses stays in the media library', () => {
    const result = appliedOf(addAssets(skeleton, [newPhoto('a')], counter()));

    expect(result.notices).toEqual([]);
    expect(result.project.sequence).toBe(skeleton.sequence);
  });

  it('does not add an asset again when the project has its fingerprint (I3), and returns the existing ID', () => {
    const context = counter();
    const known: NewAsset = { ...without(photoAsset, 'id'), fileName: 'copy.jpg' };

    const result = appliedOf(addAssets(skeleton, [known], context));

    expect([result.project, result.created, context.calls()]).toEqual([skeleton, ['photo-1'], 0]);
    expect(result.project).toBe(skeleton);
  });

  it('adds a fingerprint given twice in one call once', () => {
    const context = counter();

    const result = appliedOf(addAssets(skeleton, [newPhoto('a'), newPhoto('a')], context));

    expect([result.created, Object.keys(result.project.assets).length, context.calls()]).toEqual([
      ['id-1', 'id-1'],
      Object.keys(skeleton.assets).length + 1,
      1,
    ]);
  });

  it('mixes known and new fingerprints, keeping the order of `created`', () => {
    const known: NewAsset = without(photoAsset, 'id');

    const result = appliedOf(addAssets(skeleton, [newPhoto('a'), known], counter()));

    expect(result.created).toEqual(['id-1', 'photo-1']);
  });

  it('changes nothing for an empty list', () => {
    const context = counter();

    const result = appliedOf(addAssets(skeleton, [], context));

    expect([result.project === skeleton, result.created, context.calls()]).toEqual([true, [], 0]);
  });

  it('is one undo step that returns the original revision', () => {
    const history = createHistory(skeleton);

    const update = execute(history, 'add-assets', (project) =>
      addAssets(project, [newPhoto('a')], counter()),
    );

    expect(update.history.present).not.toBe(skeleton);
    expect(undo(update.history).present).toBe(skeleton);
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(addAssets(frozen, [newPhoto('a')], counter()));

    expect(Object.keys(result.project.assets)).toContain('id-1');
  });

  it('draws IDs in the form of M4, accepting the form of a UUID', () => {
    const context: CommandContext = { newId: () => 'f47ac10b-58cc-4372-a567-0e02b2c3d479' };

    const result = appliedOf(addAssets(skeleton, [newPhoto('a')], context));

    expect(result.created).toEqual(['f47ac10b-58cc-4372-a567-0e02b2c3d479']);
  });

  it.each([
    ['an ID of an asset', 'photo-1'],
    ['an ID of a clip', 'clip-1'],
    ['an ID of a music track', 'music-1'],
    ['a malformed ID', '__proto__'],
  ])('throws invalid-generated-id for %s', (_label, id) => {
    const run = () => addAssets(skeleton, [newPhoto('a')], { newId: () => id });

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws invalid-generated-id when the generator repeats an ID within the command', () => {
    const run = () => addAssets(skeleton, [newPhoto('a'), newPhoto('b')], { newId: () => 'same' });

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws invalid-argument, naming the path, for an asset the schema would reject', () => {
    const invalid = { ...newPhoto('a'), fingerprint: 'nope' } as NewAsset;

    const run = () => addAssets(skeleton, [invalid], counter());

    expect(run).toThrow(rejectedWith('invalid-argument'));
    expect(run).toThrow(/assets/);
  });

  it('throws invalid-argument for an asset with an unknown field (strict check)', () => {
    const invalid = { ...newPhoto('a'), extra: 1 } as unknown as NewAsset;

    const run = () => addAssets(skeleton, [invalid], counter());

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it.each([0, 2])('throws not-current-version for schema version %s (C2)', (schemaVersion) => {
    const run = () => addAssets({ ...skeleton, schemaVersion }, [newPhoto('a')], counter());

    expect(run).toThrow(rejectedWith('not-current-version'));
  });

  it('is deterministic: the same project, assets, and generator give the same result (C1)', () => {
    const first = addAssets(skeleton, [newPhoto('a')], counter());
    const second = addAssets(skeleton, [newPhoto('a')], counter());

    expect(first).toEqual(second);
  });
});
