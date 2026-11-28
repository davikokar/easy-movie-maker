import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { PhotoClip, Project, TextClip, VisualClip } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { canUndo, createHistory, execute, undo, undoName } from '../history/index';
import { MINIMUM_CLIP_MARGIN, minimumDurationViolations } from '../timing/index';
import { sequenceDurations } from './guards';
import { DEFAULT_TRANSITION_DURATION, maxTransitionDuration, setTransition } from './index';
import type { CommandApplied, CommandName, CommandResult } from './index';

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

function transitionOf(project: Project, id: string) {
  return clipOf(project, id).transitionIn;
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

const crossfade = { id: 'transition.crossfade@1' };

describe('maxTransitionDuration (K7)', () => {
  it('limits the first clip by itself and the clip after it only', () => {
    expect(maxTransitionDuration(skeleton, asClipId('clip-1'))).toBe(
      4 * S - MINIMUM_CLIP_MARGIN - S,
    );
  });

  it('limits a middle clip by itself, the next transition, and the preceding clip', () => {
    // min(8 s − margin − 0.5 s, 4 s − margin − 0 s)
    expect(maxTransitionDuration(skeleton, asClipId('clip-2'))).toBe(4 * S - MINIMUM_CLIP_MARGIN);
  });

  it('limits the last clip by itself and the preceding clip with its own transition', () => {
    // min(3 s − margin, 8 s − margin − 1 s)
    expect(maxTransitionDuration(skeleton, asClipId('clip-3'))).toBe(3 * S - MINIMUM_CLIP_MARGIN);
  });

  it('is 0 for a clip with no room', () => {
    const project = withSequence(skeleton, [photo('a', MINIMUM_CLIP_MARGIN), photo('b', 4 * S)]);

    expect([
      maxTransitionDuration(project, asClipId('a')),
      maxTransitionDuration(project, asClipId('b')),
    ]).toEqual([0, 0]);
  });

  it('throws unknown-id for an ID that names nothing and wrong-kind for another kind of item', () => {
    const unknown = () => maxTransitionDuration(skeleton, asClipId('nope'));
    const other = () => maxTransitionDuration(skeleton, asClipId('photo-1'));

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });
});

describe('setTransition with a duration (K7)', () => {
  it('sets a transition on a clip that has none', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, duration: 2 * S },
      }),
    );

    expect(transitionOf(result.project, 'clip-1')).toEqual({ ...crossfade, duration: 2 * S });
  });

  it('replaces a transition, params included', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-2'),
        transition: {
          id: 'transition.wipe.bow-tie-horizontal@1',
          params: { softness: 0.5, reverse: true },
          duration: 2 * S,
        },
      }),
    );

    expect(transitionOf(result.project, 'clip-2')).toEqual({
      id: 'transition.wipe.bow-tie-horizontal@1',
      params: { softness: 0.5, reverse: true },
      duration: 2 * S,
    });
  });

  it('keeps every other clip, the assets, and the music by identity', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, duration: 2 * S },
      }),
    );

    expect(result.project.sequence[1]).toBe(skeleton.sequence[1]);
    expect(result.project.sequence[2]).toBe(skeleton.sequence[2]);
    expect(result.project.assets).toBe(skeleton.assets);
    expect(result.project.music).toBe(skeleton.music);
  });

  it('accepts exactly the maximum and rejects one µs above it, naming the maximum', () => {
    const maximum = maxTransitionDuration(skeleton, asClipId('clip-2'));

    const accepted = setTransition(skeleton, {
      clipId: asClipId('clip-2'),
      transition: { ...crossfade, duration: maximum },
    });
    const rejected = setTransition(skeleton, {
      clipId: asClipId('clip-2'),
      transition: { ...crossfade, duration: maximum + 1 },
    });

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({ ok: false, rejection: { code: 'transition-too-long', maximum } });
  });

  it('limits the first clip by itself only: 2.9 s is accepted although the preceding clip does not exist', () => {
    const accepted = setTransition(skeleton, {
      clipId: asClipId('clip-1'),
      transition: { ...crossfade, duration: 2_900_000 },
    });
    const rejected = setTransition(skeleton, {
      clipId: asClipId('clip-1'),
      transition: { ...crossfade, duration: 2_900_001 },
    });

    expect(accepted.ok).toBe(true);
    expect(rejected).toEqual({
      ok: false,
      rejection: { code: 'transition-too-long', maximum: 2_900_000 },
    });
  });

  it('never caps an explicit duration: a duration above the default is kept', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, duration: 2_500_000 },
      }),
    );

    expect(transitionOf(result.project, 'clip-1')?.duration).toBe(2_500_000);
  });

  it('rejects a transition for a clip with no room, with maximum 0', () => {
    const project = withSequence(skeleton, [photo('a', MINIMUM_CLIP_MARGIN), photo('b', 4 * S)]);

    const result = setTransition(project, {
      clipId: asClipId('a'),
      transition: { ...crossfade, duration: 1 },
    });

    expect(result).toEqual({ ok: false, rejection: { code: 'transition-too-long', maximum: 0 } });
  });

  it('sets a transition on a text clip', () => {
    const result = appliedOf(
      setTransition(everyField, {
        clipId: asClipId('clip-text'),
        transition: { id: 'transition.fade-black@1', duration: S },
      }),
    );

    expect((clipOf(result.project, 'clip-text') as TextClip).transitionIn?.id).toBe(
      'transition.fade-black@1',
    );
  });

  it('returns the input when the transition does not change', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-2'),
        transition: { id: 'transition.crossfade@1', duration: S },
      }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('treats different params as a change', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-2'),
        transition: { id: 'transition.crossfade@1', duration: S, params: { curve: 'ease' } },
      }),
    );

    expect(result.project).not.toBe(skeleton);
  });

  it('copies the params, so a later change by the caller cannot reach the project', () => {
    const params = { softness: 0.5 };

    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, params, duration: S },
      }),
    );
    params.softness = 1;

    expect(transitionOf(result.project, 'clip-1')?.params).toEqual({ softness: 0.5 });
  });
});

describe('setTransition without a duration (K7, Phase 6 Q6.7)', () => {
  it('uses DEFAULT_TRANSITION_DURATION (1 000 000 µs) when the clip has room', () => {
    const result = appliedOf(
      setTransition(skeleton, { clipId: asClipId('clip-1'), transition: crossfade }),
    );

    expect(DEFAULT_TRANSITION_DURATION).toBe(1_000_000);
    expect(transitionOf(result.project, 'clip-1')?.duration).toBe(1_000_000);
  });

  it('is capped at maxTransitionDuration for a clip with less room', () => {
    const project = withSequence(skeleton, [photo('a', 4 * S), photo('b', 500_000)]);

    const result = appliedOf(
      setTransition(project, { clipId: asClipId('b'), transition: crossfade }),
    );

    expect(transitionOf(result.project, 'b')?.duration).toBe(400_000);
  });

  it('is transition-too-long with maximum 0 for a clip with no room', () => {
    const project = withSequence(skeleton, [photo('a', MINIMUM_CLIP_MARGIN), photo('b', 4 * S)]);

    const result = setTransition(project, { clipId: asClipId('a'), transition: crossfade });

    expect(result).toEqual({ ok: false, rejection: { code: 'transition-too-long', maximum: 0 } });
  });

  it('keeps the current duration when only the preset changes', () => {
    const result = appliedOf(
      setTransition(skeleton, {
        clipId: asClipId('clip-3'),
        transition: { id: 'transition.fade-black@1' },
      }),
    );

    expect(transitionOf(result.project, 'clip-3')).toEqual({
      id: 'transition.fade-black@1',
      duration: 500_000,
    });
  });

  it('caps the current duration at the maximum, for a loaded clip that already exceeds it', () => {
    // A 0.85 s clip before a clip whose transition is 0.8 s: the maximum is 0.75 s.
    const project = withSequence(skeleton, [photo('a', 850_000), photo('b', 4 * S, 800_000)]);

    const result = appliedOf(
      setTransition(project, {
        clipId: asClipId('b'),
        transition: { id: 'transition.fade-black@1' },
      }),
    );

    expect(transitionOf(result.project, 'b')?.duration).toBe(750_000);
  });

  it('still rejects an explicit duration one µs above the maximum', () => {
    const project = withSequence(skeleton, [photo('a', 4 * S), photo('b', 500_000)]);

    const result = setTransition(project, {
      clipId: asClipId('b'),
      transition: { ...crossfade, duration: 400_001 },
    });

    expect(result).toEqual({
      ok: false,
      rejection: { code: 'transition-too-long', maximum: 400_000 },
    });
  });
});

describe('setTransition removing a transition (K7)', () => {
  it('removes `transitionIn` altogether, always allowed', () => {
    const result = appliedOf(
      setTransition(skeleton, { clipId: asClipId('clip-2'), transition: undefined }),
    );

    expect('transitionIn' in clipOf(result.project, 'clip-2')).toBe(false);
  });

  it('returns the input for a clip without a transition', () => {
    const result = appliedOf(
      setTransition(skeleton, { clipId: asClipId('clip-1'), transition: undefined }),
    );

    expect(result.project).toBe(skeleton);
  });
});

describe('setTransition in general', () => {
  it('corrects a loaded violation elsewhere, since it runs C6 like every command that changes the sequence (C7)', () => {
    const loaded = withSequence(skeleton, [
      skeleton.sequence[0] as VisualClip,
      skeleton.sequence[1] as VisualClip,
      { ...(skeleton.sequence[2] as PhotoClip), duration: 550_000 },
    ]);

    const result = appliedOf(
      setTransition(loaded, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, duration: S },
      }),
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
    expectUndoRestores(skeleton, 'set-transition', (project) =>
      setTransition(project, { clipId: asClipId('clip-1'), transition: crossfade }),
    );
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(
      setTransition(frozen, { clipId: asClipId('clip-1'), transition: crossfade }),
    );

    expect(transitionOf(result.project, 'clip-1')?.duration).toBe(S);
  });

  it('throws unknown-id for an ID that names nothing and wrong-kind for another kind of item', () => {
    const unknown = () =>
      setTransition(skeleton, { clipId: asClipId('nope'), transition: crossfade });
    const other = () =>
      setTransition(skeleton, { clipId: asClipId('music-1'), transition: crossfade });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });

  it.each([
    ['an uppercase ID', 'Transition@1'],
    ['no version', 'transition.crossfade'],
    ['version 0', 'transition.crossfade@0'],
    ['65 characters', `t${'a'.repeat(60)}.x@12`],
    ['an empty string', ''],
  ])('throws invalid-argument for a malformed preset ID: %s', (_label, id) => {
    const run = () =>
      setTransition(skeleton, { clipId: asClipId('clip-1'), transition: { id, duration: S } });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it.each([
    ['a duration of 0', 0],
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['a negative', -1],
  ])('throws invalid-argument for %s', (_label, duration) => {
    const run = () =>
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, duration },
      });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it.each([
    ['NaN', { amount: Number.NaN }],
    ['Infinity', { amount: Number.POSITIVE_INFINITY }],
    ['a "__proto__" name', Object.fromEntries([['__proto__', 1]])],
  ])('throws invalid-argument for a param that cannot be stored: %s', (_label, params) => {
    const run = () =>
      setTransition(skeleton, {
        clipId: asClipId('clip-1'),
        transition: { ...crossfade, params, duration: S },
      });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      setTransition(
        { ...skeleton, schemaVersion: 2 },
        { clipId: asClipId('clip-1'), transition: crossfade },
      );

    expect(run).toThrow(rejectedWith('not-current-version'));
  });
});
