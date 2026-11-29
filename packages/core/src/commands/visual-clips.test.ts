import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type {
  Caption,
  PhotoAsset,
  PhotoClip,
  Project,
  VideoAsset,
  VideoClip,
  VisualClip,
} from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { createHistory, execute, undo, undoName, canUndo } from '../history/index';
import { MINIMUM_CLIP_MARGIN, minimumDurationViolations, sequenceTiming } from '../timing/index';
import { sequenceDurations, without } from './guards';
import {
  DEFAULT_PHOTO_DURATION,
  addAssets,
  addClips,
  removeClips,
  reorderClips,
  setClipDuration,
  setTransition,
  trimClip,
} from './index';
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

function violations(project: Project) {
  const durations = sequenceDurations(project);
  return minimumDurationViolations(
    project.sequence.map((clip, index) => ({
      effectiveDuration: durations[index] ?? 0,
      transitionInDuration: clip.transitionIn?.duration ?? 0,
    })),
  );
}

/** An applied result whose project has no issue and no minimum duration violation. */
function appliedOf(result: CommandResult): CommandApplied {
  if (!result.ok) throw new Error(`rejected: ${JSON.stringify(result.rejection)}`);
  expect(validateProject(result.project)).toEqual([]);
  expect(violations(result.project)).toEqual([]);
  return result;
}

/** Runs the command through `execute` and checks that one undo returns the original revision (H1). */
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

function clipOf(project: Project, id: string): VisualClip {
  const clip = project.sequence.find((candidate) => candidate.id === id);
  if (clip === undefined) throw new Error(`no clip ${id}`);
  return clip;
}

function transitions(project: Project): (number | undefined)[] {
  return project.sequence.map((clip) => clip.transitionIn?.duration);
}

function photo(id: string, duration: number, transition?: number): PhotoClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asAssetId('photo-1'),
    duration,
    rotation: 0,
    effects: [],
    ...(transition === undefined
      ? {}
      : { transitionIn: { id: 'transition.crossfade@1', duration: transition } }),
  };
}

function withSequence(project: Project, sequence: readonly VisualClip[]): Project {
  return { ...project, sequence };
}

/** The skeleton with its third clip so short (550 000 µs, transition 500 000 µs) that it breaks the minimum, as a loaded file may. */
const loadedViolation = withSequence(skeleton, [
  skeleton.sequence[0] as VisualClip,
  skeleton.sequence[1] as VisualClip,
  { ...(skeleton.sequence[2] as PhotoClip), duration: 550_000 },
]);

describe('the skeleton fixture the tests below rely on', () => {
  it('has a 4 s photo, an 8 s video behind a 1 s transition, and a 3 s photo behind a 0.5 s transition', () => {
    expect(sequenceDurations(skeleton)).toEqual([4 * S, 8 * S, 3 * S]);
    expect(transitions(skeleton)).toEqual([undefined, S, 500_000]);
  });

  it('breaks the minimum once its third clip is 550 000 µs', () => {
    expect(violations(loadedViolation).map((violation) => violation.index)).toEqual([2]);
    expect(validateProject(loadedViolation)).toEqual([]);
  });
});

describe('addClips (K2)', () => {
  it('inserts the clips in order at index `at`, with generated IDs reported in `created`', () => {
    const context = counter();

    const result = appliedOf(
      addClips(
        skeleton,
        {
          at: 1,
          clips: [
            { kind: 'photo', assetId: asAssetId('photo-2') },
            { kind: 'photo', assetId: asAssetId('photo-1'), duration: 2 * S },
          ],
        },
        context,
      ),
    );

    expect(result.project.sequence.map((clip) => clip.id)).toEqual([
      'clip-1',
      'id-1',
      'id-2',
      'clip-2',
      'clip-3',
    ]);
    expect([result.created, context.calls()]).toEqual([['id-1', 'id-2'], 2]);
  });

  it('gives a photo clip DEFAULT_PHOTO_DURATION (5 000 000 µs) without a duration, rotation 0, and no effects', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 3, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );

    expect(DEFAULT_PHOTO_DURATION).toBe(5_000_000);
    expect(result.project.sequence[3]).toEqual({
      kind: 'photo',
      id: 'id-1',
      assetId: 'photo-2',
      duration: 5_000_000,
      rotation: 0,
      effects: [],
    });
  });

  it('keeps a given photo duration', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2'), duration: 1_234_567 }] },
        counter(),
      ),
    );

    expect((result.project.sequence[0] as PhotoClip).duration).toBe(1_234_567);
  });

  it('gives a video clip the whole asset, speed 1, preserved pitch, its audio, volume 1, and no fades', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 3, clips: [{ kind: 'video', assetId: asAssetId('video-1') }] },
        counter(),
      ),
    );

    expect(result.project.sequence[3]).toEqual({
      kind: 'video',
      id: 'id-1',
      assetId: 'video-1',
      in: 0,
      out: 12 * S,
      speed: 1,
      pitch: 'preserve',
      audioEnabled: true,
      volume: 1,
      audioFadeIn: 'none',
      audioFadeOut: 'none',
      rotation: 0,
      effects: [],
    });
  });

  it('disables the audio of a video clip whose asset has no audio stream', () => {
    const result = appliedOf(
      addClips(
        everyField,
        { at: 4, clips: [{ kind: 'video', assetId: asAssetId('video-silent') }] },
        counter(),
      ),
    );

    expect((result.project.sequence[4] as VideoClip).audioEnabled).toBe(false);
  });

  it('adds no transition, fit, Pan & Zoom, or picture fade', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );

    expect(Object.keys(result.project.sequence[0] ?? {}).sort()).toEqual(
      ['assetId', 'duration', 'effects', 'id', 'kind', 'rotation'].sort(),
    );
  });

  it('keeps the clips it does not add by identity, and assets and music too', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 1, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );

    expect(result.project.sequence[0]).toBe(skeleton.sequence[0]);
    expect(result.project.sequence[2]).toBe(skeleton.sequence[1]);
    expect(result.project.sequence[3]).toBe(skeleton.sequence[2]);
    expect(result.project.assets).toBe(skeleton.assets);
    expect(result.project.music).toBe(skeleton.music);
  });

  it('adds clips into an empty sequence', () => {
    const empty = fixtureProject('v1-empty');
    const withAssets = appliedOf(
      addAssets(
        empty,
        [
          {
            ...without(skeleton.assets[asAssetId('photo-1')] as PhotoAsset, 'id'),
          },
        ],
        counter(),
      ),
    ).project;

    const result = appliedOf(
      addClips(
        withAssets,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('id-1') }] },
        { newId: () => 'clip-new' },
      ),
    );

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-new']);
  });

  it('changes nothing for an empty list', () => {
    const context = counter();

    const result = appliedOf(addClips(skeleton, { at: 1, clips: [] }, context));

    expect([result.project === skeleton, result.created, context.calls()]).toEqual([true, [], 0]);
  });

  it('accepts a photo clip of exactly the margin and rejects one µs less', () => {
    const accepted = addClips(
      skeleton,
      {
        at: 3,
        clips: [{ kind: 'photo', assetId: asAssetId('photo-2'), duration: MINIMUM_CLIP_MARGIN }],
      },
      counter(),
    );
    const rejected = addClips(
      skeleton,
      {
        at: 3,
        clips: [
          { kind: 'photo', assetId: asAssetId('photo-2'), duration: MINIMUM_CLIP_MARGIN - 1 },
        ],
      },
      counter(),
    );

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN },
    });
  });

  it('rejects a video whose asset is shorter than the margin, and generates no ID', () => {
    const shortVideo = {
      ...(skeleton.assets[asAssetId('video-1')] as VideoAsset),
      metadata: {
        ...(skeleton.assets[asAssetId('video-1')] as VideoAsset).metadata,
        duration: 50_000,
      },
    };
    const project = {
      ...skeleton,
      assets: { ...skeleton.assets, [asAssetId('video-1')]: shortVideo },
    };
    const context = counter();

    const result = addClips(
      project,
      { at: 0, clips: [{ kind: 'video', assetId: asAssetId('video-1') }] },
      context,
    );

    expect([result.ok, context.calls()]).toEqual([false, 0]);
  });

  it('shortens the transition of a clip behind a short clip inserted before it, with a notice (Q1.11)', () => {
    const result = appliedOf(
      addClips(
        skeleton,
        { at: 1, clips: [{ kind: 'photo', assetId: asAssetId('photo-2'), duration: 600_000 }] },
        counter(),
      ),
    );

    expect(transitions(result.project)).toEqual([undefined, undefined, 500_000, 500_000]);
    expect(result.notices).toEqual([
      { code: 'transition-shortened', severity: 'info', clipId: 'clip-2', from: S, to: 500_000 },
    ]);
  });

  it('corrects a loaded violation away from the inserted clips and reports it (Q1.11)', () => {
    const result = appliedOf(
      addClips(
        loadedViolation,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );

    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'clip-3',
        from: 500_000,
        to: 450_000,
      },
    ]);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'add-clips', (project) =>
      addClips(
        project,
        { at: 1, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      addClips(
        frozen,
        { at: 1, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      ),
    );

    expect(result.project.sequence.length).toBe(4);
  });

  it.each([
    ['below 0', -1],
    ['above the length', 4],
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
  ])('throws invalid-argument for `at` %s', (_label, at) => {
    const run = () =>
      addClips(
        skeleton,
        { at, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      );

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws unknown-id for an asset that does not exist', () => {
    const run = () =>
      addClips(
        skeleton,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('nope') }] },
        counter(),
      );

    expect(run).toThrow(rejectedWith('unknown-id'));
  });

  it.each([
    ['a photo clip for a video asset', { kind: 'photo', assetId: asAssetId('video-1') }],
    ['a video clip for a photo asset', { kind: 'video', assetId: asAssetId('photo-1') }],
    ['a photo clip for an audio asset', { kind: 'photo', assetId: asAssetId('song-1') }],
  ] as const)('throws wrong-kind for %s', (_label, spec) => {
    const run = () => addClips(skeleton, { at: 0, clips: [spec] }, counter());

    expect(run).toThrow(rejectedWith('wrong-kind'));
  });

  it('throws invalid-argument for a photo duration that is not a time', () => {
    const run = () =>
      addClips(
        skeleton,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2'), duration: 1.5 }] },
        counter(),
      );

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws invalid-generated-id for an ID already used by an asset', () => {
    const run = () =>
      addClips(
        skeleton,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        { newId: () => 'photo-1' },
      );

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws invalid-generated-id when the generator repeats an ID within the command', () => {
    const run = () =>
      addClips(
        skeleton,
        {
          at: 0,
          clips: [
            { kind: 'photo', assetId: asAssetId('photo-2') },
            { kind: 'photo', assetId: asAssetId('photo-2') },
          ],
        },
        { newId: () => 'same' },
      );

    expect(run).toThrow(rejectedWith('invalid-generated-id'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      addClips(
        { ...skeleton, schemaVersion: 2 },
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-2') }] },
        counter(),
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('removeClips (K3)', () => {
  it('removes the clips and their own transitions; the next clip keeps its transition over the new neighbour', () => {
    const result = appliedOf(removeClips(skeleton, { clipIds: [asClipId('clip-2')] }));

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-1', 'clip-3']);
    expect(transitions(result.project)).toEqual([undefined, 500_000]);
  });

  it('keeps the transition of the clip that becomes first, now from the background', () => {
    const result = appliedOf(removeClips(skeleton, { clipIds: [asClipId('clip-1')] }));

    expect(transitions(result.project)).toEqual([S, 500_000]);
  });

  it('keeps assets, music, and the clips it does not remove by identity', () => {
    const result = appliedOf(removeClips(skeleton, { clipIds: [asClipId('clip-2')] }));

    expect(result.project.sequence[0]).toBe(skeleton.sequence[0]);
    expect(result.project.sequence[1]).toBe(skeleton.sequence[2]);
    expect(result.project.assets).toBe(skeleton.assets);
    expect(result.project.music).toBe(skeleton.music);
  });

  it('shortens a transition that is too long after a removal, with a notice (Q1.11)', () => {
    const project = withSequence(skeleton, [
      photo('a', 2 * S),
      photo('b', 4 * S, S),
      photo('c', 6 * S, 2_500_000),
    ]);

    const result = appliedOf(removeClips(project, { clipIds: [asClipId('b')] }));

    expect(transitions(result.project)).toEqual([undefined, 1_900_000]);
    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'c',
        from: 2_500_000,
        to: 1_900_000,
      },
    ]);
  });

  it('lists the notices of C6 before those of the anchors (C7)', () => {
    const project: Project = {
      ...withSequence(skeleton, [
        photo('a', 2 * S),
        photo('b', 4 * S, S),
        photo('c', 6 * S, 2_500_000),
      ]),
      captions: [
        { ...(everyField.captions[0] as Caption), anchorClipId: asClipId('b'), offset: 0 },
      ],
    };

    const result = appliedOf(removeClips(project, { clipIds: [asClipId('b')] }));

    expect(result.notices.map((notice) => notice.code)).toEqual([
      'transition-shortened',
      'caption-removed',
    ]);
  });

  it('corrects a loaded violation away from the removed clip (Q1.11)', () => {
    const result = appliedOf(removeClips(loadedViolation, { clipIds: [asClipId('clip-1')] }));

    expect(result.notices.map((notice) => notice.code)).toEqual(['transition-shortened']);
  });

  it('removes several clips at once', () => {
    const result = appliedOf(
      removeClips(skeleton, { clipIds: [asClipId('clip-3'), asClipId('clip-1')] }),
    );

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-2']);
  });

  it('removes every clip, then the captions and narration (A1, A2), and adding works on the empty sequence', () => {
    const ids = everyField.sequence.map((clip) => clip.id);

    const removed = appliedOf(removeClips(everyField, { clipIds: ids }));
    const added = appliedOf(
      addClips(
        removed.project,
        { at: 0, clips: [{ kind: 'photo', assetId: asAssetId('photo-all') }] },
        counter(),
      ),
    );

    expect([
      removed.project.sequence,
      removed.project.captions,
      removed.project.narration.clips,
    ]).toEqual([[], [], []]);
    expect(removed.notices.filter((notice) => notice.code === 'narration-removed')).toHaveLength(1);
    expect(added.project.sequence).toHaveLength(1);
  });

  it('removes a caption with its anchor and reports it', () => {
    const result = appliedOf(removeClips(everyField, { clipIds: [asClipId('clip-text')] }));

    expect(result.notices).toEqual([
      {
        code: 'caption-removed',
        severity: 'warning',
        captionId: 'caption-3',
        reason: 'anchor-removed',
      },
    ]);
  });

  it('re-anchors narration to the clip that takes its anchor’s place', () => {
    const result = appliedOf(removeClips(everyField, { clipIds: [asClipId('clip-video')] }));

    expect(result.project.narration.clips[0]?.anchorClipId).toBe('clip-silent');
  });

  it('changes nothing for an empty list', () => {
    const result = appliedOf(removeClips(skeleton, { clipIds: [] }));

    expect(result.project).toBe(skeleton);
  });

  it('is one undo step that returns the original revision, notices included', () => {
    expectUndoRestores(everyField, 'remove-clips', (project) =>
      removeClips(project, { clipIds: [asClipId('clip-video')] }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-every-field'));

    const result = appliedOf(removeClips(frozen, { clipIds: [asClipId('clip-video')] }));

    expect(result.project.sequence).toHaveLength(3);
  });

  it('throws unknown-id for an ID that names nothing, and wrong-kind for one that names something else', () => {
    const unknown = () => removeClips(skeleton, { clipIds: [asClipId('nope')] });
    const other = () => removeClips(skeleton, { clipIds: [asClipId('photo-1')] });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });

  it('throws invalid-argument for a repeated ID', () => {
    const run = () => removeClips(skeleton, { clipIds: [asClipId('clip-1'), asClipId('clip-1')] });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      removeClips({ ...skeleton, schemaVersion: 2 }, { clipIds: [asClipId('clip-1')] });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('reorderClips (K4)', () => {
  it('moves a clip, which keeps its transition', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [asClipId('clip-3')], to: 0 }));

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-3', 'clip-1', 'clip-2']);
    expect(transitions(result.project)).toEqual([500_000, undefined, S]);
  });

  it('leaves the timing of a clip with a transition moved to the front as sequence rule R4 says: the first clip starts at 0', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [asClipId('clip-2')], to: 0 }));

    const durations = sequenceDurations(result.project);
    const timing = sequenceTiming(
      result.project.sequence.map((clip, index) => ({
        effectiveDuration: durations[index] ?? 0,
        transitionInDuration: clip.transitionIn?.duration ?? 0,
      })),
    );

    expect(timing.clipStarts).toEqual([0, 8 * S, 11_500_000]);
  });

  it('moves several clips together in their sequence order, whatever order the IDs are given in', () => {
    const result = appliedOf(
      reorderClips(skeleton, { clipIds: [asClipId('clip-3'), asClipId('clip-1')], to: 1 }),
    );

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-2', 'clip-1', 'clip-3']);
  });

  it('takes `to` as an index of the sequence without the moved clips', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [asClipId('clip-1')], to: 2 }));

    expect(result.project.sequence.map((clip) => clip.id)).toEqual(['clip-2', 'clip-3', 'clip-1']);
  });

  it('returns the input for a move that changes nothing', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [asClipId('clip-1')], to: 0 }));

    expect(result.project).toBe(skeleton);
  });

  it('checks `to` before the empty list: an out-of-range index throws, the last one is a no-op', () => {
    const outOfRange = () => reorderClips(skeleton, { clipIds: [], to: 4 });
    const last = reorderClips(skeleton, { clipIds: [], to: 3 });

    expect(outOfRange).toThrow(rejectedWith('invalid-argument'));
    expect(appliedOf(last).project).toBe(skeleton);
  });

  it('shortens a transition when the move puts a short clip in front of it, with a notice (Q1.11)', () => {
    const project = withSequence(skeleton, [
      photo('a', 4 * S),
      photo('b', 4 * S, S),
      photo('s', 300_000),
    ]);

    const result = appliedOf(reorderClips(project, { clipIds: [asClipId('s')], to: 1 }));

    expect(transitions(result.project)).toEqual([undefined, undefined, 200_000]);
    expect(result.notices).toEqual([
      { code: 'transition-shortened', severity: 'info', clipId: 'b', from: S, to: 200_000 },
    ]);
  });

  it('corrects a loaded violation away from the moved clip (Q1.11)', () => {
    const result = appliedOf(
      reorderClips(loadedViolation, { clipIds: [asClipId('clip-1')], to: 2 }),
    );

    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'clip-3',
        from: 500_000,
        to: 450_000,
      },
    ]);
  });

  it('keeps the moved clips and the others by identity', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [asClipId('clip-3')], to: 0 }));

    expect(result.project.sequence).toEqual([
      skeleton.sequence[2],
      skeleton.sequence[0],
      skeleton.sequence[1],
    ]);
    expect(result.project.sequence[0]).toBe(skeleton.sequence[2]);
    expect(result.project.assets).toBe(skeleton.assets);
  });

  it('changes nothing for an empty list', () => {
    const result = appliedOf(reorderClips(skeleton, { clipIds: [], to: 0 }));

    expect(result.project).toBe(skeleton);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'reorder-clips', (project) =>
      reorderClips(project, { clipIds: [asClipId('clip-3')], to: 0 }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(reorderClips(frozen, { clipIds: [asClipId('clip-3')], to: 0 }));

    expect(result.project.sequence[0]?.id).toBe('clip-3');
  });

  it.each([
    ['below 0', -1],
    ['above the length without the moved clips', 3],
    ['a fraction', 0.5],
  ])('throws invalid-argument for `to` %s', (_label, to) => {
    const run = () => reorderClips(skeleton, { clipIds: [asClipId('clip-1')], to });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws unknown-id, wrong-kind, and invalid-argument for a bad ID list', () => {
    const unknown = () => reorderClips(skeleton, { clipIds: [asClipId('nope')], to: 0 });
    const other = () => reorderClips(skeleton, { clipIds: [asClipId('music-1')], to: 0 });
    const repeated = () =>
      reorderClips(skeleton, { clipIds: [asClipId('clip-1'), asClipId('clip-1')], to: 0 });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
    expect(repeated).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      reorderClips({ ...skeleton, schemaVersion: 2 }, { clipIds: [asClipId('clip-1')], to: 1 });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('trimClip (K5)', () => {
  it('sets a video clip’s source range and keeps the other clips by identity', () => {
    const result = appliedOf(
      trimClip(skeleton, { clipId: asClipId('clip-2'), in: 2 * S, out: 8 * S }),
    );

    expect(clipOf(result.project, 'clip-2')).toEqual({
      ...clipOf(skeleton, 'clip-2'),
      in: 2 * S,
      out: 8 * S,
    });
    expect(result.project.sequence[0]).toBe(skeleton.sequence[0]);
    expect(result.project.sequence[2]).toBe(skeleton.sequence[2]);
    expect(result.project.assets).toBe(skeleton.assets);
  });

  it('accepts a trim to exactly the margin and then removes both transitions, with warnings (C6)', () => {
    const result = appliedOf(
      trimClip(skeleton, { clipId: asClipId('clip-2'), in: 0, out: MINIMUM_CLIP_MARGIN }),
    );

    expect(transitions(result.project)).toEqual([undefined, undefined, undefined]);
    expect(result.notices).toEqual([
      { code: 'transition-removed', severity: 'warning', clipId: 'clip-2', from: S },
      { code: 'transition-removed', severity: 'warning', clipId: 'clip-3', from: 500_000 },
    ]);
  });

  it('rejects a trim one µs below the margin and changes nothing', () => {
    const result = trimClip(skeleton, {
      clipId: asClipId('clip-2'),
      in: 0,
      out: MINIMUM_CLIP_MARGIN - 1,
    });

    expect(result).toEqual({
      ok: false,
      rejection: { code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN },
    });
  });

  it('scales both transitions proportionally when the trimmed clip no longer has room (C6, first clip aside)', () => {
    const result = appliedOf(
      trimClip(skeleton, { clipId: asClipId('clip-2'), in: 0, out: 1_200_000 }),
    );

    expect(transitions(result.project)).toEqual([undefined, 733_333, 366_666]);
    expect(result.notices).toEqual([
      { code: 'transition-shortened', severity: 'info', clipId: 'clip-2', from: S, to: 733_333 },
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'clip-3',
        from: 500_000,
        to: 366_666,
      },
    ]);
  });

  it('measures the margin on the effective duration: a clip at speed 2', () => {
    const fast = withSequence(skeleton, [
      skeleton.sequence[0] as VisualClip,
      { ...(skeleton.sequence[1] as VideoClip), speed: 2 },
      skeleton.sequence[2] as VisualClip,
    ]);

    const accepted = trimClip(fast, { clipId: asClipId('clip-2'), in: 0, out: 200_000 });
    const rejected = trimClip(fast, { clipId: asClipId('clip-2'), in: 0, out: 199_998 });

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN },
    });
  });

  it('rejects an `out` beyond the asset’s duration and accepts one equal to it', () => {
    const beyond = trimClip(skeleton, { clipId: asClipId('clip-2'), in: 0, out: 12 * S + 1 });
    const equal = trimClip(skeleton, { clipId: asClipId('clip-2'), in: 0, out: 12 * S });

    expect(beyond).toEqual({
      ok: false,
      rejection: { code: 'beyond-source', sourceDuration: 12 * S },
    });
    expect(equal.ok).toBe(true);
  });

  it('stores -0 as 0', () => {
    const result = appliedOf(
      trimClip(skeleton, { clipId: asClipId('clip-2'), in: -0, out: 5 * S }),
    );

    expect(Object.is((clipOf(result.project, 'clip-2') as VideoClip).in, 0)).toBe(true);
  });

  it('returns the input when the range does not change', () => {
    const result = appliedOf(trimClip(skeleton, { clipId: asClipId('clip-2'), in: S, out: 9 * S }));

    expect(result.project).toBe(skeleton);
  });

  it('re-anchors a caption whose offset no longer fits the shortened clip, and reports it', () => {
    const result = appliedOf(
      trimClip(everyField, { clipId: asClipId('clip-video'), in: 2 * S, out: 8 * S }),
    );

    const moved = result.project.captions.find((caption) => caption.id === 'caption-2');
    expect([moved?.anchorClipId, moved?.offset]).toEqual(['clip-silent', 1_999_999]);
    expect(result.notices).toContainEqual({
      code: 'caption-reanchored',
      severity: 'info',
      captionId: 'caption-2',
      anchorClipId: 'clip-silent',
      moved: false,
    });
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'trim-clip', (project) =>
      trimClip(project, { clipId: asClipId('clip-2'), in: 2 * S, out: 8 * S }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      trimClip(frozen, { clipId: asClipId('clip-2'), in: 2 * S, out: 8 * S }),
    );

    expect((clipOf(result.project, 'clip-2') as VideoClip).in).toBe(2 * S);
  });

  it('throws wrong-kind for a photo clip and unknown-id for an ID that names nothing', () => {
    const photoClip = () => trimClip(skeleton, { clipId: asClipId('clip-1'), in: 0, out: S });
    const unknown = () => trimClip(skeleton, { clipId: asClipId('nope'), in: 0, out: S });

    expect(photoClip).toThrow(rejectedWith('wrong-kind'));
    expect(unknown).toThrow(rejectedWith('unknown-id'));
  });

  it.each([
    ['in after out', S, S / 2],
    ['in equal to out', S, S],
    ['a fraction', 0.5, S],
    ['NaN', Number.NaN, S],
    ['a negative in', -1, S],
  ])('throws invalid-argument for %s', (_label, inPoint, out) => {
    const run = () => trimClip(skeleton, { clipId: asClipId('clip-2'), in: inPoint, out });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      trimClip({ ...skeleton, schemaVersion: 2 }, { clipId: asClipId('clip-2'), in: 0, out: S });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('setClipDuration (K6)', () => {
  it('sets a photo clip’s duration', () => {
    const result = appliedOf(
      setClipDuration(skeleton, { clipId: asClipId('clip-1'), duration: 6 * S }),
    );

    expect((clipOf(result.project, 'clip-1') as PhotoClip).duration).toBe(6 * S);
    expect(result.project.sequence[1]).toBe(skeleton.sequence[1]);
    expect(result.project.sequence[2]).toBe(skeleton.sequence[2]);
  });

  it('sets a text clip’s duration', () => {
    const result = appliedOf(
      setClipDuration(everyField, { clipId: asClipId('clip-text'), duration: 6 * S }),
    );

    expect(clipOf(result.project, 'clip-text')).toMatchObject({ kind: 'text', duration: 6 * S });
  });

  it('accepts exactly the margin and rejects one µs less', () => {
    const accepted = setClipDuration(skeleton, {
      clipId: asClipId('clip-3'),
      duration: MINIMUM_CLIP_MARGIN,
    });
    const rejected = setClipDuration(skeleton, {
      clipId: asClipId('clip-3'),
      duration: MINIMUM_CLIP_MARGIN - 1,
    });

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'clip-too-short', minimum: MINIMUM_CLIP_MARGIN },
    });
  });

  it('shortens the clip’s own transition when it no longer fits (C6)', () => {
    const result = appliedOf(
      setClipDuration(skeleton, { clipId: asClipId('clip-3'), duration: 500_000 }),
    );

    expect(transitions(result.project)).toEqual([undefined, S, 400_000]);
    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'clip-3',
        from: 500_000,
        to: 400_000,
      },
    ]);
  });

  it('shortens the transition of the next clip when the first clip shrinks', () => {
    const result = appliedOf(
      setClipDuration(skeleton, { clipId: asClipId('clip-1'), duration: S }),
    );

    expect(transitions(result.project)).toEqual([undefined, 900_000, 500_000]);
  });

  it('returns the input when the duration does not change', () => {
    const result = appliedOf(
      setClipDuration(skeleton, { clipId: asClipId('clip-1'), duration: 4 * S }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('is one undo step that returns the original revision', () => {
    expectUndoRestores(skeleton, 'set-clip-duration', (project) =>
      setClipDuration(project, { clipId: asClipId('clip-1'), duration: 6 * S }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      setClipDuration(frozen, { clipId: asClipId('clip-1'), duration: 6 * S }),
    );

    expect((clipOf(result.project, 'clip-1') as PhotoClip).duration).toBe(6 * S);
  });

  it('throws wrong-kind for a video clip and unknown-id for an ID that names nothing', () => {
    const video = () => setClipDuration(skeleton, { clipId: asClipId('clip-2'), duration: S });
    const unknown = () => setClipDuration(skeleton, { clipId: asClipId('nope'), duration: S });

    expect(video).toThrow(rejectedWith('wrong-kind'));
    expect(unknown).toThrow(rejectedWith('unknown-id'));
  });

  it.each([1.5, Number.NaN, -1, 2 ** 53])(
    'throws invalid-argument for the duration %s',
    (duration) => {
      const run = () => setClipDuration(skeleton, { clipId: asClipId('clip-1'), duration });

      expect(run).toThrow(rejectedWith('invalid-argument'));
    },
  );

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      setClipDuration(
        { ...skeleton, schemaVersion: 2 },
        { clipId: asClipId('clip-1'), duration: S },
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});

describe('a movie too long to place (C5)', () => {
  const maximum = Number.MAX_SAFE_INTEGER;
  const tooLong = { ok: false, rejection: { code: 'sequence-too-long', maximum } };
  // The skeleton's clips end 9.5 s after the first clip's duration, so this one ends exactly at the limit.
  const firstDuration = maximum - 9_500_000;
  const full = withSequence(skeleton, [
    { ...(skeleton.sequence[0] as PhotoClip), duration: firstDuration },
    ...skeleton.sequence.slice(1),
  ]);

  /** `clip-2` alone, at `speed`, over a video asset of `sourceDuration` µs. */
  function hugeVideo(speed: number, sourceDuration: number): Project {
    const asset = skeleton.assets[asAssetId('video-1')] as VideoAsset;
    return {
      ...withSequence(skeleton, [
        {
          ...(without(skeleton.sequence[1] as VideoClip, 'transitionIn') as VideoClip),
          speed,
          in: 0,
          out: S,
        },
      ]),
      assets: {
        ...skeleton.assets,
        [asAssetId('video-1')]: {
          ...asset,
          metadata: { ...asset.metadata, duration: sourceDuration },
        },
      },
    };
  }

  it('accepts a project whose movie ends exactly at Number.MAX_SAFE_INTEGER', () => {
    const durations = sequenceDurations(full);
    const timing = sequenceTiming(
      full.sequence.map((clip, index) => ({
        effectiveDuration: durations[index] ?? 0,
        transitionInDuration: clip.transitionIn?.duration ?? 0,
      })),
    );

    expect(timing.movieDuration).toBe(maximum);
  });

  it('accepts a single clip of Number.MAX_SAFE_INTEGER', () => {
    const single = withSequence(skeleton, [photo('clip-1', S)]);

    const result = setClipDuration(single, { clipId: asClipId('clip-1'), duration: maximum });

    expect(result.ok).toBe(true);
  });

  it('rejects setClipDuration one µs past the limit and accepts it at the limit', () => {
    const at = setClipDuration(skeleton, { clipId: asClipId('clip-1'), duration: firstDuration });
    const past = setClipDuration(skeleton, {
      clipId: asClipId('clip-1'),
      duration: firstDuration + 1,
    });

    expect([at.ok, past]).toEqual([true, tooLong]);
  });

  it('rejects addClips', () => {
    const result = addClips(
      skeleton,
      { at: 3, clips: [{ kind: 'photo', assetId: asAssetId('photo-2'), duration: maximum }] },
      counter(),
    );

    expect(result).toEqual(tooLong);
  });

  it('rejects trimClip that lengthens a video clip past the limit', () => {
    const result = trimClip(full, { clipId: asClipId('clip-2'), in: 0, out: 12 * S });

    expect(result).toEqual(tooLong);
  });

  it('rejects removeClips when C6 on a loaded violation lengthens the movie past the limit', () => {
    // After removing clip-2, C6 shortens clip-3's transition from 500 000 to 450 000 µs: the end moves 50 000 µs later.
    const loadedAt = (firstDuration: number): Project =>
      deepFreeze(
        withSequence(skeleton, [
          { ...(skeleton.sequence[0] as PhotoClip), duration: firstDuration },
          skeleton.sequence[1] as VisualClip,
          { ...(skeleton.sequence[2] as PhotoClip), duration: 550_000 },
        ]),
      );
    const run = (project: Project) => removeClips(project, { clipIds: [asClipId('clip-2')] });

    const atLimit = run(loadedAt(maximum - 100_000));
    const pastLimit = run(loadedAt(maximum - 99_999));

    expect(atLimit.ok).toBe(true);
    expect(pastLimit).toEqual(tooLong);
  });

  it('rejects trimClip when the speed makes the effective duration exceed the safe range', () => {
    // At speed 0.5 a source range of 2^52 + 1 µs lasts 2^53 + 2 µs.
    const sourceDuration = 2 ** 52 + 1;
    const slow = deepFreeze(hugeVideo(0.5, sourceDuration));
    const run = (out: number) => trimClip(slow, { clipId: asClipId('clip-2'), in: 0, out });

    const atLimit = run(2 ** 52 - 1);
    const pastLimit = run(2 ** 52);
    const farPast = run(sourceDuration);

    expect(atLimit.ok).toBe(true);
    expect([pastLimit, farPast]).toEqual([tooLong, tooLong]);
  });

  it('accepts the same huge source range at speed 2, where it lasts half as long', () => {
    const fast = deepFreeze(hugeVideo(2, Number.MAX_SAFE_INTEGER));

    const result = trimClip(fast, {
      clipId: asClipId('clip-2'),
      in: 0,
      out: Number.MAX_SAFE_INTEGER,
    });

    expect(result.ok).toBe(true);
  });

  it('still throws invalid-argument for a range that is not stored (not for the speed)', () => {
    const slow = hugeVideo(0.5, 2 ** 52 + 1);

    const unsafe = () =>
      trimClip(slow, { clipId: asClipId('clip-2'), in: 0, out: Number.MAX_SAFE_INTEGER + 1 });
    const empty = () => trimClip(slow, { clipId: asClipId('clip-2'), in: 5, out: 5 });

    expect(unsafe).toThrow(rejectedWith('invalid-argument'));
    expect(empty).toThrow(rejectedWith('invalid-argument'));
  });

  it('rejects addClips of a video clip whose asset is as long as the safe range when the movie cannot hold it', () => {
    const asset = skeleton.assets[asAssetId('video-1')] as VideoAsset;
    const project: Project = {
      ...skeleton,
      assets: {
        ...skeleton.assets,
        [asAssetId('video-1')]: {
          ...asset,
          metadata: { ...asset.metadata, duration: maximum },
        },
      },
    };
    const added = (at: number) =>
      addClips(
        deepFreeze(project),
        { at, clips: [{ kind: 'video', assetId: asAssetId('video-1') }] },
        counter(),
      );

    const onlyClip = addClips(
      deepFreeze({ ...project, sequence: [] }),
      { at: 0, clips: [{ kind: 'video', assetId: asAssetId('video-1') }] },
      counter(),
    );

    expect(added(0)).toEqual(tooLong);
    expect(onlyClip.ok).toBe(true);
  });

  it('rejects reorderClips that puts a clip in front of the long one', () => {
    const result = reorderClips(full, { clipIds: [asClipId('clip-3')], to: 0 });

    expect(result).toEqual(tooLong);
  });

  it('rejects setTransition when removing a transition lengthens the movie past the limit', () => {
    const result = setTransition(full, { clipId: asClipId('clip-3'), transition: undefined });

    expect(result).toEqual(tooLong);
  });
});
