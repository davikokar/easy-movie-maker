import { describe, expect, it } from 'vitest';

import { setPanZoom } from '../commands/index';
import { asAssetId, asClipId } from '../model/index';
import type { Caption, NarrationClip, PhotoClip, Project } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile, validateProject } from '../project-file/index';
import { cutEnd, placeMovie } from './placement';
import type { Placed } from './placement';

const S = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

const everyField = fixtureProject('v1-every-field');
const captionTemplate = everyField.captions[0] as Caption;
const narrationTemplate = everyField.narration.clips[0] as NarrationClip;

function photo(id: string, duration: number, transition?: number): PhotoClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asAssetId('photo-all'),
    duration,
    rotation: 0,
    effects: [],
    ...(transition === undefined
      ? {}
      : { transitionIn: { id: 'transition.crossfade@1', duration: transition } }),
  };
}

function caption(id: string, anchor: string, offset: number, duration: number): Caption {
  return { ...captionTemplate, id, anchorClipId: asClipId(anchor), offset, duration };
}

function voice(id: string, anchor: string, offset: number, length: number): NarrationClip {
  return {
    ...narrationTemplate,
    id: asClipId(id),
    anchorClipId: asClipId(anchor),
    offset,
    in: 0,
    out: length,
    fadeIn: 0,
    fadeOut: 0,
  };
}

function build(
  sequence: readonly PhotoClip[],
  captions: readonly Caption[] = [],
  narration: readonly NarrationClip[] = [],
): Project {
  return {
    ...everyField,
    sequence,
    captions,
    narration: { ...everyField.narration, clips: narration },
  };
}

function placed(project: Project): Placed {
  const result = placeMovie(project);
  if (!result.ok) throw new Error('the movie is too long to place');
  return result;
}

function transitionsOf(project: Project): (number | undefined)[] {
  return project.sequence.map((clip) => clip.transitionIn?.duration);
}

describe('placeMovie on a revision that obeys the minimum clip duration (E4)', () => {
  it('uses the revision itself and reports nothing', () => {
    const skeleton = fixtureProject('v1-skeleton');

    const result = placed(skeleton);

    expect(result.project).toBe(skeleton);
    expect(result.notices).toEqual([]);
  });

  it('derives the skeleton’s clip starts and movie duration from sequenceTiming', () => {
    const result = placed(fixtureProject('v1-skeleton'));

    expect([result.clipStarts, result.durations, result.movieDuration]).toEqual([
      [0, 3 * S, 10_500_000],
      [4 * S, 8 * S, 3 * S],
      13_500_000,
    ]);
  });

  it('gives a video clip at speed 2 and one at 0.5 their effective durations', () => {
    const result = placed(everyField);

    expect([result.clipStarts, result.durations, result.movieDuration]).toEqual([
      [0, 3_200_000, 8_200_000, 11_700_000],
      [4 * S, 5 * S, 4 * S, 3 * S],
      14_700_000,
    ]);
  });

  it('places an empty sequence at duration 0', () => {
    const result = placed(fixtureProject('v1-empty'));

    expect([result.clipStarts, result.durations, result.movieDuration]).toEqual([[], [], 0]);
  });

  it('resolves a caption and a narration clip to start(anchor) + offset (ADR-0004)', () => {
    const result = placed(everyField);

    expect([result.captionStarts, result.narrationStarts]).toEqual([
      [S, 3_200_000 + 4_999_999, 11_700_000],
      [3_200_000 + S],
    ]);
  });

  it('compiles a project of schema version 2', () => {
    const result = placed({ ...fixtureProject('v1-skeleton'), schemaVersion: 2 });

    expect(result.movieDuration).toBe(13_500_000);
  });
});

describe('placeMovie on a loaded project that breaks the rule (E4, C6)', () => {
  // The 2 s clip between a 1.5 s and a 1 s transition of specification §1.1.
  const violating = build([photo('a', 3 * S), photo('b', 2 * S, 1_500_000), photo('c', 3 * S, S)]);

  it('clamps each transition exactly as the commands do (specification §1.1)', () => {
    const result = placed(violating);

    expect(transitionsOf(result.project)).toEqual([undefined, 1_140_000, 760_000]);
  });

  it('derives the starts from the clamped transitions', () => {
    const result = placed(violating);

    expect([result.clipStarts, result.movieDuration]).toEqual([
      [0, 1_860_000, 3_100_000],
      6_100_000,
    ]);
  });

  it('reports one notice per clamped transition, from the stored duration to the clamped one', () => {
    const result = placed(violating);

    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_500_000,
        to: 1_140_000,
      },
      { code: 'transition-shortened', severity: 'info', clipId: 'c', from: S, to: 760_000 },
    ]);
  });

  it('clamps the first clip’s own transition', () => {
    const project = build([photo('a', 500_000, 500_000)]);

    const result = placed(project);

    expect([transitionsOf(result.project), result.notices]).toEqual([
      [400_000],
      [{ code: 'transition-shortened', severity: 'info', clipId: 'a', from: 500_000, to: 400_000 }],
    ]);
  });

  it('removes the transition of a clip shorter than the margin, with a warning', () => {
    const project = build([photo('a', 3 * S), photo('b', 50_000, 40_000)]);

    const result = placed(project);

    expect([transitionsOf(result.project), result.notices, result.clipStarts]).toEqual([
      [undefined, undefined],
      [{ code: 'transition-removed', severity: 'warning', clipId: 'b', from: 40_000 }],
      [0, 3 * S],
    ]);
  });

  it('clamps a deeply frozen project without writing to it', () => {
    const frozen = deepFreeze(build([photo('a', 3 * S), photo('b', 2 * S, 1_950_000)]));

    const result = placed(frozen);

    expect(transitionsOf(result.project)).toEqual([undefined, 1_900_000]);
  });
});

describe('placeMovie when a clamp pushes anchored items onto each other (E4, A4)', () => {
  // b starts 1 050 000 µs before, 1 100 000 µs after the clamp (1 950 000 → 1 900 000).
  const sequence = [photo('a', 3 * S), photo('b', 2 * S, 1_950_000)];

  it('shortens the earlier caption, with its notice, when the later clip moves onto the next caption', () => {
    const project = build(sequence, [
      caption('x', 'b', 0, 150_000),
      caption('y', 'a', 1_200_000, S),
    ]);
    expect(validateProject(project)).toEqual([]);

    const result = placed(project);

    expect([result.project.captions.map((item) => item.duration), result.captionStarts]).toEqual([
      [100_000, S],
      [1_100_000, 1_200_000],
    ]);
    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_950_000,
        to: 1_900_000,
      },
      { code: 'caption-shortened', severity: 'info', captionId: 'x', from: 150_000, to: 100_000 },
    ]);
  });

  it('shortens the earlier narration clip, with its notice, in the same way', () => {
    const project = build(
      sequence,
      [],
      [voice('x', 'b', 0, 150_000), voice('y', 'a', 1_200_000, S)],
    );
    expect(validateProject(project)).toEqual([]);

    const result = placed(project);

    expect(result.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_950_000,
        to: 1_900_000,
      },
      { code: 'narration-shortened', severity: 'info', clipId: 'x', from: 150_000, to: 100_000 },
    ]);
  });

  it('equals the revision a command returns for the same project, notices included', () => {
    const project = build(sequence, [
      caption('x', 'b', 0, 150_000),
      caption('y', 'a', 1_200_000, S),
    ]);
    const rect = { x: 0, y: 0, width: 1, height: 1 };

    const command = setPanZoom(project, {
      clipId: asClipId('a'),
      panZoom: { presetId: 'panzoom.slow-zoom@1', start: rect, end: rect },
    });
    const result = placed(project);

    expect(command.ok).toBe(true);
    if (!command.ok) return;
    expect([transitionsOf(result.project), result.project.captions, result.notices]).toEqual([
      transitionsOf(command.project),
      command.project.captions,
      command.notices,
    ]);
  });
});

describe('placeMovie at the end of the safe range (D5)', () => {
  // The clamp of b's transition (950 000 → 900 000) lengthens the movie by 50 000 µs.
  function longMovie(secondDuration: number): Project {
    return build([photo('a', S), photo('b', secondDuration, 950_000)]);
  }

  it('places a movie that ends exactly at Number.MAX_SAFE_INTEGER after clamping', () => {
    const project = longMovie(Number.MAX_SAFE_INTEGER - 100_000);
    expect(validateProject(project)).toEqual([]);

    const result = placed(project);

    expect(result.movieDuration).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('reports the clamp and movie-too-long when the clamped movie ends one µs beyond', () => {
    const project = longMovie(Number.MAX_SAFE_INTEGER - 99_999);
    expect(validateProject(project)).toEqual([]);

    const result = placeMovie(project);

    expect(result).toEqual({
      ok: false,
      diagnostics: [
        { code: 'transition-shortened', severity: 'info', clipId: 'b', from: 950_000, to: 900_000 },
        { code: 'movie-too-long', severity: 'warning', maximum: Number.MAX_SAFE_INTEGER },
      ],
    });
  });
});

describe('cutEnd (E5)', () => {
  it.each([
    ['inside the movie', 1 * S, 2 * S, 10 * S, 3 * S],
    ['ending exactly at the end of the movie', 8 * S, 2 * S, 10 * S, 10 * S],
    ['one µs past the end', 8 * S, 2 * S + 1, 10 * S, 10 * S],
    ['starting at 0 and as long as the movie', 0, 10 * S, 10 * S, 10 * S],
    [
      'a length of Number.MAX_SAFE_INTEGER, formed without a sum beyond the range',
      Number.MAX_SAFE_INTEGER - 5,
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER,
    ],
  ])('%s', (_label, start, length, movieDuration, expected) => {
    expect(cutEnd(start, length, movieDuration)).toBe(expected);
  });
});
