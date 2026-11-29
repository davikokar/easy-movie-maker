import { describe, expect, it } from 'vitest';

import { asClipId } from '../model/index';
import type { PhotoClip, Project, Rect, VisualClip } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import type { ProjectModelErrorCode } from '../project-file/index';
import { canUndo, createHistory, execute, undo, undoName } from '../history/index';
import { minimumDurationViolations } from '../timing/index';
import { sequenceDurations } from './guards';
import { setPanZoom } from './index';
import type { CommandApplied, CommandResult, PanZoom } from './index';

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

function appliedOf(result: CommandResult): CommandApplied {
  if (!result.ok) throw new Error(`rejected: ${JSON.stringify(result.rejection)}`);
  expect(validateProject(result.project)).toEqual([]);
  expect(violations(result.project)).toEqual([]);
  return result;
}

const skeleton = fixtureProject('v1-skeleton');
const everyField = fixtureProject('v1-every-field');

function panZoomOf(project: Project, id: string): PanZoom | undefined {
  return (project.sequence.find((clip) => clip.id === id) as PhotoClip).panZoom;
}

const full: Rect = { x: 0, y: 0, width: 1, height: 1 };
const zoomed: Rect = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
const panZoom: PanZoom = { presetId: 'panzoom.pan-left@1', start: full, end: zoomed };

describe('setPanZoom (K8)', () => {
  it('sets Pan & Zoom on a photo clip that has none', () => {
    const result = appliedOf(setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom }));

    expect(panZoomOf(result.project, 'clip-3')).toEqual(panZoom);
  });

  it('replaces the Pan & Zoom of a photo clip', () => {
    const result = appliedOf(setPanZoom(skeleton, { clipId: asClipId('clip-1'), panZoom }));

    expect(panZoomOf(result.project, 'clip-1')).toEqual(panZoom);
  });

  it('changes no timing and keeps every other clip, the assets, and the music by identity', () => {
    const result = appliedOf(setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom }));

    expect(sequenceDurations(result.project)).toEqual(sequenceDurations(skeleton));
    expect(result.project.sequence[0]).toBe(skeleton.sequence[0]);
    expect(result.project.sequence[1]).toBe(skeleton.sequence[1]);
    expect(result.project.assets).toBe(skeleton.assets);
    expect(result.project.music).toBe(skeleton.music);
    expect(result.notices).toEqual([]);
  });

  it('removes Pan & Zoom with `undefined`, dropping the key', () => {
    const result = appliedOf(
      setPanZoom(skeleton, { clipId: asClipId('clip-1'), panZoom: undefined }),
    );

    expect('panZoom' in (result.project.sequence[0] as object)).toBe(false);
  });

  it('returns the input when removing Pan & Zoom that is not there', () => {
    const result = appliedOf(
      setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom: undefined }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('returns the input when the Pan & Zoom does not change', () => {
    const current = panZoomOf(skeleton, 'clip-1') as PanZoom;

    const result = appliedOf(
      setPanZoom(skeleton, { clipId: asClipId('clip-1'), panZoom: { ...current } }),
    );

    expect(result.project).toBe(skeleton);
  });

  it('accepts the whole unit square and a rectangle touching its far edges', () => {
    const edges: PanZoom = {
      presetId: 'panzoom.slow-zoom@1',
      start: full,
      end: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
    };

    const result = setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom: edges });

    expect(result.ok).toBe(true);
  });

  it('stores -0 as 0', () => {
    const result = appliedOf(
      setPanZoom(skeleton, {
        clipId: asClipId('clip-3'),
        panZoom: { ...panZoom, start: { x: -0, y: -0, width: 1, height: 1 } },
      }),
    );

    const start = panZoomOf(result.project, 'clip-3')?.start;
    expect([Object.is(start?.x, 0), Object.is(start?.y, 0)]).toEqual([true, true]);
  });

  it('stores only the three fields, whatever else the caller’s object holds', () => {
    const result = appliedOf(
      setPanZoom(skeleton, {
        clipId: asClipId('clip-3'),
        panZoom: { ...panZoom, extra: 1 } as PanZoom,
      }),
    );

    expect(Object.keys(panZoomOf(result.project, 'clip-3') ?? {}).sort()).toEqual([
      'end',
      'presetId',
      'start',
    ]);
  });

  it('corrects a loaded violation elsewhere, since it runs C6 like every command that changes the sequence (C7)', () => {
    const loaded: Project = {
      ...skeleton,
      sequence: [
        skeleton.sequence[0] as VisualClip,
        skeleton.sequence[1] as VisualClip,
        { ...(skeleton.sequence[2] as PhotoClip), duration: 550_000 },
      ],
    };

    const result = appliedOf(setPanZoom(loaded, { clipId: asClipId('clip-1'), panZoom }));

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

  it('rejects sequence-too-long when C6 on a loaded violation lengthens the movie past the limit', () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    // C6 shortens clip-3's transition from 500 000 to 450 000 µs, which moves the movie's end 50 000 µs later.
    const loadedAt = (firstDuration: number): Project =>
      deepFreeze({
        ...skeleton,
        sequence: [
          { ...(skeleton.sequence[0] as PhotoClip), duration: firstDuration },
          skeleton.sequence[1] as VisualClip,
          { ...(skeleton.sequence[2] as PhotoClip), duration: 550_000 },
        ],
      });
    const run = (project: Project) => setPanZoom(project, { clipId: asClipId('clip-1'), panZoom });

    const atLimit = run(loadedAt(maximum - 7_100_000));
    const pastLimit = run(loadedAt(maximum - 7_099_999));

    expect(atLimit.ok).toBe(true);
    expect(pastLimit).toEqual({ ok: false, rejection: { code: 'sequence-too-long', maximum } });
  });

  it('is one undo step that returns the original revision', () => {
    const update = execute(createHistory(skeleton), 'set-pan-zoom', (project) =>
      setPanZoom(project, { clipId: asClipId('clip-3'), panZoom }),
    );

    const undone = undo(update.history);

    expect([undoName(update.history), undone.present === skeleton, canUndo(undone)]).toEqual([
      'set-pan-zoom',
      true,
      false,
    ]);
  });

  it('does not mutate a deeply frozen project', () => {
    const frozen = deepFreeze(fixtureProject('v1-skeleton'));

    const result = appliedOf(setPanZoom(frozen, { clipId: asClipId('clip-3'), panZoom }));

    expect(panZoomOf(result.project, 'clip-3')).toEqual(panZoom);
  });

  it('throws wrong-kind for a video clip and for a text clip', () => {
    const video = () => setPanZoom(skeleton, { clipId: asClipId('clip-2'), panZoom });
    const text = () => setPanZoom(everyField, { clipId: asClipId('clip-text'), panZoom });

    expect(video).toThrow(rejectedWith('wrong-kind'));
    expect(text).toThrow(rejectedWith('wrong-kind'));
  });

  it('throws unknown-id for an ID that names nothing and wrong-kind for another kind of item', () => {
    const unknown = () => setPanZoom(skeleton, { clipId: asClipId('nope'), panZoom });
    const other = () => setPanZoom(skeleton, { clipId: asClipId('photo-1'), panZoom });

    expect(unknown).toThrow(rejectedWith('unknown-id'));
    expect(other).toThrow(rejectedWith('wrong-kind'));
  });

  it.each([
    ['an uppercase ID', 'Panzoom@1'],
    ['no version', 'panzoom.pan-left'],
    ['an empty string', ''],
  ])('throws invalid-argument for a malformed preset ID: %s', (_label, presetId) => {
    const run = () =>
      setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom: { ...panZoom, presetId } });

    expect(run).toThrow(rejectedWith('invalid-argument'));
  });

  it.each([
    ['x below 0', { x: -0.1, y: 0, width: 0.5, height: 0.5 }],
    ['y below 0', { x: 0, y: -0.1, width: 0.5, height: 0.5 }],
    ['a width of 0', { x: 0, y: 0, width: 0, height: 0.5 }],
    ['a height of 0', { x: 0, y: 0, width: 0.5, height: 0 }],
    ['a negative width', { x: 0, y: 0, width: -0.5, height: 0.5 }],
    ['x + width above 1', { x: 0.6, y: 0, width: 0.5, height: 0.5 }],
    ['y + height above 1', { x: 0, y: 0.6, width: 0.5, height: 0.5 }],
    ['NaN', { x: Number.NaN, y: 0, width: 0.5, height: 0.5 }],
    ['Infinity', { x: 0, y: 0, width: Number.POSITIVE_INFINITY, height: 0.5 }],
  ])(
    'throws invalid-argument for a rectangle with %s, in the start and in the end',
    (_label, rect) => {
      const start = () =>
        setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom: { ...panZoom, start: rect } });
      const end = () =>
        setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom: { ...panZoom, end: rect } });

      expect(start).toThrow(rejectedWith('invalid-argument'));
      expect(end).toThrow(rejectedWith('invalid-argument'));
    },
  );

  it('throws not-current-version for another schema version (C2)', () => {
    const run = () =>
      setPanZoom({ ...skeleton, schemaVersion: 2 }, { clipId: asClipId('clip-3'), panZoom });

    expect(run).toThrow(rejectedWith('not-current-version'));
  });

  it('is deterministic (C1)', () => {
    const first = setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom });
    const second = setPanZoom(skeleton, { clipId: asClipId('clip-3'), panZoom });

    expect(first).toEqual(second);
  });
});
