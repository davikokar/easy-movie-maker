import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { MusicClip, MusicTrack, Project } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { canUndo, createHistory, execute, undo, undoName } from '../history/index';
import { addMusicClip, moveMusicClip, trimMusicClip } from './index';
import type { CommandApplied, CommandContext, CommandName, CommandResult } from './index';

const S = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

function rejectedWith(code: ProjectModelErrorCode): unknown {
  return expect.objectContaining({ name: 'ProjectModelError', code });
}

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

function expectUndoRestores(
  project: Project,
  name: CommandName,
  command: (project: Project) => CommandResult,
): void {
  const update = execute(createHistory(project), name, command);

  expect(update.history.present).not.toBe(project);
  expect(undoName(update.history)).toBe(name);
  const undone = undo(update.history);
  expect(undone.present).toBe(project);
  expect(canUndo(undone)).toBe(false);
}

const skeleton = fixtureProject('v1-skeleton');
const everyField = fixtureProject('v1-every-field');

function trackOf(project: Project, id: string): MusicTrack {
  const track = project.music.find((candidate) => candidate.id === id);
  if (track === undefined) throw new Error(`no track ${id}`);
  return track;
}

function musicClipOf(project: Project, id: string): MusicClip {
  const clip = project.music
    .flatMap((track) => track.clips)
    .find((candidate) => candidate.id === id);
  if (clip === undefined) throw new Error(`no music clip ${id}`);
  return clip;
}

const song = asAssetId('song-1');
const everySong = asAssetId('audio-song');

function addToSkeleton(start: number, inPoint: number, out: number) {
  return addMusicClip(
    skeleton,
    { trackId: 'music-1', assetId: song, start, in: inPoint, out },
    counter(),
  );
}

describe('addMusicClip (K9)', () => {
  it('adds a clip to the end of the track with fades 0 and volume 1, under a generated ID', () => {
    const context = counter();

    const result = appliedOf(
      addMusicClip(
        skeleton,
        { trackId: 'music-1', assetId: song, start: 25 * S, in: 2 * S, out: 7 * S },
        context,
      ),
    );

    expect(trackOf(result.project, 'music-1').clips.at(-1)).toEqual({
      id: 'id-1',
      assetId: 'song-1',
      in: 2 * S,
      out: 7 * S,
      start: 25 * S,
      fadeIn: 0,
      fadeOut: 0,
      volume: 1,
    });
    expect([result.created, context.calls(), result.notices]).toEqual([['id-1'], 1, []]);
  });

  it('keeps the other clips of the track, the other tracks, the sequence, and the assets by identity', () => {
    const result = appliedOf(
      addMusicClip(
        everyField,
        { trackId: 'music-a', assetId: everySong, start: 20 * S, in: 0, out: S },
        counter(),
      ),
    );

    expect(trackOf(result.project, 'music-a').clips.slice(0, 2)).toEqual(
      trackOf(everyField, 'music-a').clips,
    );
    expect(trackOf(result.project, 'music-a').clips[0]).toBe(
      trackOf(everyField, 'music-a').clips[0],
    );
    expect(trackOf(result.project, 'music-b')).toBe(trackOf(everyField, 'music-b'));
    expect(result.project.sequence).toBe(everyField.sequence);
    expect(result.project.captions).toBe(everyField.captions);
    expect(result.project.assets).toBe(everyField.assets);
  });

  it('adds a clip to an empty track', () => {
    const empty: Project = {
      ...skeleton,
      music: [{ ...trackOf(skeleton, 'music-1'), clips: [] }],
    };

    const result = appliedOf(
      addMusicClip(
        empty,
        { trackId: 'music-1', assetId: song, start: 0, in: 0, out: S },
        counter(),
      ),
    );

    expect(trackOf(result.project, 'music-1').clips).toHaveLength(1);
  });

  it('accepts a clip that touches another one and rejects an overlap of one µs, naming the other clip', () => {
    const touching = addToSkeleton(20 * S, 0, S);
    const overlapping = addToSkeleton(20 * S - 1, 0, S);

    expect(touching.ok).toBe(true);
    expect(overlapping).toEqual({
      ok: false,
      rejection: { code: 'music-overlap', otherClipId: 'music-clip-1' },
    });
  });

  it('rejects a clip that contains or lies inside another one', () => {
    const inside = addToSkeleton(S, 0, S);
    const around = addMusicClip(
      everyField,
      { trackId: 'music-b', assetId: everySong, start: 0, in: 0, out: 20 * S },
      counter(),
    );

    expect(inside.ok).toBe(false);
    expect(around).toEqual({
      ok: false,
      rejection: { code: 'music-overlap', otherClipId: 'music-clip-b1' },
    });
  });

  it('accepts a clip that overlaps one on another track', () => {
    const result = appliedOf(
      addMusicClip(
        everyField,
        { trackId: 'music-b', assetId: everySong, start: 9 * S, in: 0, out: 4 * S },
        counter(),
      ),
    );

    expect(trackOf(result.project, 'music-b').clips).toHaveLength(2);
  });

  it('accepts a clip that starts past the end of the movie', () => {
    const result = appliedOf(addToSkeleton(1000 * S, 0, S));

    expect(musicClipOf(result.project, 'id-1').start).toBe(1000 * S);
  });

  it('accepts an `out` equal to the asset’s duration and rejects one µs more', () => {
    const accepted = addToSkeleton(40 * S, 0, 30 * S);
    const rejected = addToSkeleton(40 * S, 0, 30 * S + 1);

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'beyond-source', sourceDuration: 30 * S },
    });
  });

  it('draws no ID for a rejected command', () => {
    const context = counter();

    addMusicClip(skeleton, { trackId: 'music-1', assetId: song, start: 0, in: 0, out: S }, context);

    expect(context.calls()).toBe(0);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'add-music-clip', (project) =>
      addMusicClip(
        project,
        { trackId: 'music-1', assetId: song, start: 25 * S, in: 0, out: S },
        counter(),
      ),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      addMusicClip(
        frozen,
        { trackId: 'music-1', assetId: song, start: 25 * S, in: 0, out: S },
        counter(),
      ),
    );

    expect(trackOf(result.project, 'music-1').clips).toHaveLength(2);
  });

  it('throws unknown-id for a track or an asset that does not exist', () => {
    const track = () =>
      addMusicClip(
        skeleton,
        { trackId: 'nope', assetId: song, start: 25 * S, in: 0, out: S },
        counter(),
      );
    const asset = () =>
      addMusicClip(
        skeleton,
        { trackId: 'music-1', assetId: asAssetId('nope'), start: 25 * S, in: 0, out: S },
        counter(),
      );

    expect(track).toThrow(rejectedWith('unknown-id'));
    expect(asset).toThrow(rejectedWith('unknown-id'));
  });

  it('throws wrong-kind for a track ID that names a clip and for an asset that is not audio', () => {
    const track = () =>
      addMusicClip(
        skeleton,
        { trackId: 'clip-1', assetId: song, start: 25 * S, in: 0, out: S },
        counter(),
      );
    const asset = () =>
      addMusicClip(
        skeleton,
        { trackId: 'music-1', assetId: asAssetId('video-1'), start: 25 * S, in: 0, out: S },
        counter(),
      );

    expect(track).toThrow(rejectedWith('wrong-kind'));
    expect(asset).toThrow(rejectedWith('wrong-kind'));
  });

  it.each([
    ['in after out', 25 * S, S, 0],
    ['in equal to out', 25 * S, S, S],
    ['a fractional start', 1.5, 0, S],
    ['a negative start', -1, 0, S],
    ['NaN', Number.NaN, 0, S],
  ])('throws invalid-argument for %s', (_label, start, inPoint, out) => {
    const run = () => addToSkeleton(start, inPoint, out);

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it.each(['photo-1', 'music-clip-1', '__proto__'])(
    'throws invalid-generated-id for the generated ID "%s"',
    (id) => {
      const run = () =>
        addMusicClip(
          skeleton,
          { trackId: 'music-1', assetId: song, start: 25 * S, in: 0, out: S },
          { newId: () => id },
        );

      expect(run).toThrow(rejectedWith('invalid-generated-id'));
    },
  );

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      addMusicClip(
        { ...skeleton, schemaVersion: 2 },
        { trackId: 'music-1', assetId: song, start: 25 * S, in: 0, out: S },
        counter(),
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('moveMusicClip (K9)', () => {
  it('changes the start only', () => {
    const result = appliedOf(
      moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start: 5 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1')).toEqual({
      ...musicClipOf(skeleton, 'music-clip-1'),
      start: 5 * S,
    });
  });

  it('accepts a move that overlaps the clip’s own old position', () => {
    const result = moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start: 1 });

    expect(result.ok).toBe(true);
  });

  it('returns the input when the start does not change', () => {
    const result = appliedOf(
      moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start: 0 }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('keeps the other clips and tracks by identity', () => {
    const result = appliedOf(
      moveMusicClip(everyField, { clipId: asClipId('music-clip-a2'), start: 20 * S }),
    );

    expect(trackOf(result.project, 'music-a').clips[0]).toBe(
      trackOf(everyField, 'music-a').clips[0],
    );
    expect(trackOf(result.project, 'music-b')).toBe(trackOf(everyField, 'music-b'));
    expect(result.project.sequence).toBe(everyField.sequence);
  });

  it('accepts a move that touches the next clip and rejects one µs of overlap', () => {
    const withSecond = appliedOf(addToSkeleton(25 * S, 0, 5 * S)).project;

    const touching = moveMusicClip(withSecond, { clipId: asClipId('id-1'), start: 20 * S });
    const overlapping = moveMusicClip(withSecond, { clipId: asClipId('id-1'), start: 20 * S - 1 });

    expect(touching.ok).toBe(true);
    expect(overlapping).toEqual({
      ok: false,
      rejection: { code: 'music-overlap', otherClipId: 'music-clip-1' },
    });
  });

  it('rejects a move onto another clip of the track', () => {
    const result = moveMusicClip(everyField, { clipId: asClipId('music-clip-a1'), start: S });

    expect(result).toEqual({
      ok: false,
      rejection: { code: 'music-overlap', otherClipId: 'music-clip-a2' },
    });
  });

  it('accepts a move over clips of another track', () => {
    const result = moveMusicClip(everyField, { clipId: asClipId('music-clip-b1'), start: S });

    expect(result.ok).toBe(true);
  });

  it('accepts a move past the end of the movie', () => {
    const result = appliedOf(
      moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start: 500 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1').start).toBe(500 * S);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'move-music-clip', (project) =>
      moveMusicClip(project, { clipId: asClipId('music-clip-1'), start: 5 * S }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      moveMusicClip(frozen, { clipId: asClipId('music-clip-1'), start: 5 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1').start).toBe(5 * S);
  });

  it('throws unknown-id for an ID that names nothing and wrong-kind for another kind of item', () => {
    const unknown = () => moveMusicClip(skeleton, { clipId: asClipId('nope'), start: S });
    const other = () => moveMusicClip(skeleton, { clipId: asClipId('clip-1'), start: S });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });

  it.each([1.5, -1, Number.NaN, 2 ** 53])('throws invalid-argument for the start %s', (start) => {
    const run = () => moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      moveMusicClip(
        { ...skeleton, schemaVersion: 2 },
        { clipId: asClipId('music-clip-1'), start: S },
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('trimMusicClip (K9)', () => {
  it('moves `start` by the change of `in`, so the audio that remains stays where it was', () => {
    const result = appliedOf(
      trimMusicClip(skeleton, { clipId: asClipId('music-clip-1'), in: 5 * S, out: 20 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1')).toMatchObject({
      in: 5 * S,
      out: 20 * S,
      start: 5 * S,
    });
  });

  it('keeps `start` when only `out` changes', () => {
    const result = appliedOf(
      trimMusicClip(skeleton, { clipId: asClipId('music-clip-1'), in: 0, out: 10 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1')).toMatchObject({
      in: 0,
      out: 10 * S,
      start: 0,
    });
  });

  it('moves `start` by the change of `in` in both directions', () => {
    const later = appliedOf(
      trimMusicClip(everyField, { clipId: asClipId('music-clip-b1'), in: 2 * S, out: 6 * S }),
    );

    const earlier = appliedOf(
      trimMusicClip(later.project, { clipId: asClipId('music-clip-b1'), in: S, out: 6 * S }),
    );

    expect([
      musicClipOf(later.project, 'music-clip-b1').start,
      musicClipOf(earlier.project, 'music-clip-b1').start,
    ]).toEqual([4 * S, 3 * S]);
  });

  it('rejects a start below 0 with the smallest allowed `in`', () => {
    const result = trimMusicClip(everyField, {
      clipId: asClipId('music-clip-a1'),
      in: 4 * S,
      out: 15 * S,
    });

    expect(result).toEqual({
      ok: false,
      rejection: { code: 'before-timeline-start', minimumIn: 5 * S },
    });
  });

  it('accepts the smallest allowed `in`', () => {
    const result = trimMusicClip(everyField, {
      clipId: asClipId('music-clip-a1'),
      in: 5 * S,
      out: 14 * S,
    });

    expect(result.ok).toBe(true);
  });

  it('scales fades that no longer fit and reports them', () => {
    const result = appliedOf(
      trimMusicClip(skeleton, { clipId: asClipId('music-clip-1'), in: 0, out: S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1')).toMatchObject({ fadeIn: 0, fadeOut: S });
    expect(result.notices).toEqual([
      { code: 'fades-shortened', severity: 'info', clipId: 'music-clip-1', fadeIn: 0, fadeOut: S },
    ]);
  });

  it('keeps fades that exactly fit the new length, with no notice', () => {
    const result = appliedOf(
      trimMusicClip(everyField, { clipId: asClipId('music-clip-a1'), in: 5 * S, out: 8 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-a1')).toMatchObject({
      fadeIn: S,
      fadeOut: 2 * S,
    });
    expect(result.notices).toEqual([]);
  });

  it('scales fades that exceed the new length: 1 s and 2 s in 1.5 s become 500 000 and 1 000 000', () => {
    const result = appliedOf(
      trimMusicClip(everyField, { clipId: asClipId('music-clip-a1'), in: 5 * S, out: 6_500_000 }),
    );

    expect(musicClipOf(result.project, 'music-clip-a1')).toMatchObject({
      fadeIn: 500_000,
      fadeOut: 1_000_000,
    });
    expect(result.notices).toHaveLength(1);
  });

  it('accepts an `out` equal to the asset’s duration and rejects one µs more', () => {
    const accepted = trimMusicClip(skeleton, {
      clipId: asClipId('music-clip-1'),
      in: 10 * S,
      out: 30 * S,
    });
    const rejected = trimMusicClip(skeleton, {
      clipId: asClipId('music-clip-1'),
      in: 10 * S,
      out: 30 * S + 1,
    });

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'beyond-source', sourceDuration: 30 * S },
    });
  });

  it('rejects a trim that makes the clip overlap another one on its track, and accepts touching', () => {
    // music-clip-a1 lies at 0–10 s on the timeline, music-clip-a2 at 10–14 s.
    const overlapping = trimMusicClip(everyField, {
      clipId: asClipId('music-clip-a1'),
      in: 5 * S,
      out: 15 * S + 1,
    });
    const touching = trimMusicClip(everyField, {
      clipId: asClipId('music-clip-a1'),
      in: 6 * S,
      out: 15 * S,
    });

    expect(overlapping).toEqual({
      ok: false,
      rejection: { code: 'music-overlap', otherClipId: 'music-clip-a2' },
    });
    expect(touching.ok).toBe(true);
  });

  it('returns the input when the range does not change', () => {
    const result = appliedOf(
      trimMusicClip(skeleton, { clipId: asClipId('music-clip-1'), in: 0, out: 20 * S }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('keeps the other clips and tracks by identity', () => {
    const result = appliedOf(
      trimMusicClip(everyField, { clipId: asClipId('music-clip-a2'), in: 0, out: 2 * S }),
    );

    expect(trackOf(result.project, 'music-a').clips[0]).toBe(
      trackOf(everyField, 'music-a').clips[0],
    );
    expect(trackOf(result.project, 'music-b')).toBe(trackOf(everyField, 'music-b'));
    expect(result.project.sequence).toBe(everyField.sequence);
  });

  it('rejects a start beyond the safe range with the largest start', () => {
    const track = trackOf(skeleton, 'music-1');
    const maximum = Number.MAX_SAFE_INTEGER;
    const far = deepFreeze<Project>({
      ...skeleton,
      music: [
        { ...track, clips: [{ ...musicClipOf(skeleton, 'music-clip-1'), start: maximum - 10 }] },
      ],
    });
    const run = (inPoint: number) =>
      trimMusicClip(far, { clipId: asClipId('music-clip-1'), in: inPoint, out: 20 * S });

    const atLimit = run(10);
    const pastLimit = run(11);

    expect(atLimit.ok && musicClipOf(atLimit.project, 'music-clip-1').start).toBe(maximum);
    expect(pastLimit).toEqual({ ok: false, rejection: { code: 'after-timeline-limit', maximum } });
  });

  it('keeps throwing invalid-argument for a start argument beyond the safe range (move and add)', () => {
    const moved = () =>
      moveMusicClip(skeleton, {
        clipId: asClipId('music-clip-1'),
        start: Number.MAX_SAFE_INTEGER + 1,
      });
    const added = () =>
      addMusicClip(
        skeleton,
        {
          trackId: 'music-1',
          assetId: song,
          start: Number.MAX_SAFE_INTEGER + 1,
          in: 0,
          out: S,
        },
        counter(),
      );

    expect(moved).toThrow(rejectedWith('invalid-argument'));
    expect(added).toThrow(rejectedWith('invalid-argument'));
  });

  it('accepts a move and an add at the largest start, whose end lies beyond the safe range', () => {
    const maximum = Number.MAX_SAFE_INTEGER;

    const moved = moveMusicClip(skeleton, { clipId: asClipId('music-clip-1'), start: maximum });
    const added = addMusicClip(
      skeleton,
      { trackId: 'music-1', assetId: song, start: maximum, in: 0, out: S },
      counter(),
    );

    expect([moved.ok, added.ok]).toEqual([true, true]);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'trim-music-clip', (project) =>
      trimMusicClip(project, { clipId: asClipId('music-clip-1'), in: 5 * S, out: 20 * S }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      trimMusicClip(frozen, { clipId: asClipId('music-clip-1'), in: 5 * S, out: 20 * S }),
    );

    expect(musicClipOf(result.project, 'music-clip-1').start).toBe(5 * S);
  });

  it('throws unknown-id for an ID that names nothing and wrong-kind for another kind of item', () => {
    const unknown = () => trimMusicClip(skeleton, { clipId: asClipId('nope'), in: 0, out: S });
    const other = () => trimMusicClip(skeleton, { clipId: asClipId('clip-1'), in: 0, out: S });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });

  it.each([
    ['in after out', 2 * S, S],
    ['in equal to out', S, S],
    ['a fraction', 0.5, S],
    ['NaN', Number.NaN, S],
    ['a negative in', -1, S],
  ])('throws invalid-argument for %s', (_label, inPoint, out) => {
    const run = () =>
      trimMusicClip(skeleton, { clipId: asClipId('music-clip-1'), in: inPoint, out });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      trimMusicClip(
        { ...skeleton, schemaVersion: 2 },
        { clipId: asClipId('music-clip-1'), in: 0, out: S },
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('music commands never touch the sequence, captions, or narration (C7)', () => {
  it('leave them by identity and report no anchor notice', () => {
    const result = appliedOf(
      moveMusicClip(everyField, { clipId: asClipId('music-clip-b1'), start: 20 * S }),
    );

    expect(result.project.sequence).toBe(everyField.sequence);
    expect(result.project.captions).toBe(everyField.captions);
    expect(result.project.narration).toBe(everyField.narration);
    expect(result.notices).toEqual([]);
  });
});
