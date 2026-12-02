import { describe, expect, it } from 'vitest';

import { ProgramError } from '../backend/index';
import type { BackendProgram } from '../backend/index';
import { PRESET_PROGRAMS } from '../presets/index';
import { createProgramCache } from './index';

const CROSSFADE = 'transition.blend.crossfade@1';

const makeBackend = (failures: Error[] = []) => {
  const created: string[] = [];
  const deleted: BackendProgram[] = [];
  const state = { lost: false };
  return {
    created,
    deleted,
    state,
    isContextLost: () => state.lost,
    createProgram(fragment: string): BackendProgram {
      created.push(fragment);
      const failure = failures.shift();
      if (failure !== undefined) throw failure;
      return { id: created.length };
    },
    deleteProgram: (program: BackendProgram) => void deleted.push(program),
  };
};

const makeCache = (backend: ReturnType<typeof makeBackend>) => {
  const reports: [string, ProgramError][] = [];
  const cache = createProgramCache(
    backend,
    (presetId, error) => void reports.push([presetId, error]),
  );
  return { cache, reports };
};

describe('program cache', () => {
  it('creates a program from the preset\u2019s shader on first use and keeps it for 100 frames', () => {
    const backend = makeBackend();
    const { cache } = makeCache(backend);

    const handles = Array.from({ length: 100 }, () => cache.get(CROSSFADE));

    expect(backend.created).toEqual([
      (PRESET_PROGRAMS[CROSSFADE] as { fragment: string }).fragment,
    ]);
    expect(new Set(handles).size).toBe(1);
    expect(handles[0]).toEqual({ id: 1 });
  });

  it.each([
    ['an unknown ID', 'transition.blend.nowhere@1'],
    ['a Pan & Zoom ID, whose program is not a shader', 'panzoom.zoom-in.center@1'],
    ['an inherited property name', 'toString'],
    ['the prototype key', '__proto__'],
    ['an empty ID', ''],
  ])('has no program for %s and creates nothing', (_name, presetId) => {
    const backend = makeBackend();
    const { cache, reports } = makeCache(backend);

    expect(cache.get(presetId)).toBeUndefined();
    expect(cache.get(presetId)).toBeUndefined();
    expect(backend.created).toHaveLength(0);
    expect(reports).toHaveLength(0);
  });

  it.each(['compile', 'link'] as const)(
    'remembers a %s failure, reports it once, and does not try again',
    (stage) => {
      const failure = new ProgramError(stage, 'bad shader');
      const backend = makeBackend([failure]);
      const { cache, reports } = makeCache(backend);

      const results = Array.from({ length: 10 }, () => cache.get(CROSSFADE));

      expect(results.every((result) => result === undefined)).toBe(true);
      expect(backend.created).toHaveLength(1);
      expect(reports).toHaveLength(1);
      expect(reports[0]?.[0]).toBe(CROSSFADE);
      expect(reports[0]?.[1]).toBe(failure);
    },
  );

  it.each(['compile', 'link'] as const)(
    'rethrows a %s failure while the context is lost, reports nothing, and tries again later',
    (stage) => {
      const failure = new ProgramError(stage, '');
      const backend = makeBackend([failure]);
      const { cache, reports } = makeCache(backend);
      backend.state.lost = true;

      expect(() => cache.get(CROSSFADE)).toThrow(failure);
      backend.state.lost = false;

      expect(cache.get(CROSSFADE)).toEqual({ id: 2 });
      expect(backend.created).toHaveLength(2);
      expect(reports).toHaveLength(0);
    },
  );

  it('reports a failure that persists after the loss, once, when the context is back', () => {
    const backend = makeBackend([
      new ProgramError('compile', ''),
      new ProgramError('compile', 'bad'),
    ]);
    const { cache, reports } = makeCache(backend);
    backend.state.lost = true;
    expect(() => cache.get(CROSSFADE)).toThrow(ProgramError);
    backend.state.lost = false;

    const results = [cache.get(CROSSFADE), cache.get(CROSSFADE)];

    expect(results).toEqual([undefined, undefined]);
    expect(backend.created).toHaveLength(2);
    expect(reports.map(([, error]) => error.log)).toEqual(['bad']);
  });

  it('rethrows any other error and tries again on the next request', () => {
    const backend = makeBackend([new Error('out of memory')]);
    const { cache, reports } = makeCache(backend);

    expect(() => cache.get(CROSSFADE)).toThrow('out of memory');
    expect(cache.get(CROSSFADE)).toEqual({ id: 2 });
    expect(reports).toHaveLength(0);
  });

  it('forgets programs on a loss without deleting them, and creates again after it', () => {
    const backend = makeBackend();
    const { cache } = makeCache(backend);
    const before = cache.get(CROSSFADE);

    cache.forgetAll();
    const after = cache.get(CROSSFADE);

    expect(backend.deleted).toHaveLength(0);
    expect(backend.created).toHaveLength(2);
    expect(after).not.toBe(before);
    expect(after).toEqual({ id: 2 });
  });

  it('forgets a failure on a loss, so the next frame compiles and reports again', () => {
    const backend = makeBackend([
      new ProgramError('compile', 'first'),
      new ProgramError('link', 'second'),
    ]);
    const { cache, reports } = makeCache(backend);

    cache.get(CROSSFADE);
    cache.forgetAll();
    cache.get(CROSSFADE);
    cache.get(CROSSFADE);

    expect(backend.created).toHaveLength(2);
    expect(reports.map(([, error]) => error.log)).toEqual(['first', 'second']);
  });
});
