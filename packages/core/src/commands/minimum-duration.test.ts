import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { PhotoClip, Project, VisualClip } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import { fitFades, restoreMinimumDurations, shrinkProportionally } from './minimum-duration';

const SECOND = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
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

function projectOf(sequence: readonly VisualClip[]): Project {
  return { ...fixtureProject('v1-empty'), sequence };
}

function durationsOf(sequence: readonly VisualClip[]): number[] {
  return sequence.map((clip) => (clip.kind === 'photo' ? clip.duration : 0));
}

function run(sequence: readonly PhotoClip[]) {
  const input = projectOf(sequence);
  return { input, ...restoreMinimumDurations(input, durationsOf(sequence)) };
}

function transitionsOf(project: Project): (number | undefined)[] {
  return project.sequence.map((clip) => clip.transitionIn?.duration);
}

describe('restoreMinimumDurations (C6)', () => {
  it('returns a project that satisfies the rule unchanged, with no notice', () => {
    const outcome = run([photo('a', 3 * SECOND), photo('b', 3 * SECOND, SECOND)]);

    expect(outcome.project).toBe(outcome.input);
    expect(outcome.notices).toEqual([]);
  });

  it('gives a clip of 2 000 000 µs between a 1 500 000 and a 1 000 000 transition 1 140 000 and 760 000 (specification §1.1)', () => {
    const outcome = run([
      photo('a', 3 * SECOND),
      photo('b', 2 * SECOND, 1_500_000),
      photo('c', 3 * SECOND, SECOND),
    ]);

    expect(transitionsOf(outcome.project)).toEqual([undefined, 1_140_000, 760_000]);
  });

  it('reports one notice per shortened transition, naming the clip that owns it, in sequence order', () => {
    const outcome = run([
      photo('a', 3 * SECOND),
      photo('b', 2 * SECOND, 1_500_000),
      photo('c', 3 * SECOND, SECOND),
    ]);

    expect(outcome.notices).toEqual([
      {
        code: 'transition-shortened',
        severity: 'info',
        clipId: 'b',
        from: 1_500_000,
        to: 1_140_000,
      },
      { code: 'transition-shortened', severity: 'info', clipId: 'c', from: SECOND, to: 760_000 },
    ]);
  });

  it('floors: transitions of 100 000 and 200 000 in a clip of 300 000 become 66 666 and 133 333', () => {
    const outcome = run([
      photo('a', SECOND),
      photo('b', 300_000, 100_000),
      photo('c', SECOND, 200_000),
    ]);

    expect(transitionsOf(outcome.project)).toEqual([undefined, 66_666, 133_333]);
  });

  it('keeps the sum of the two shortened transitions within the room', () => {
    const outcome = run([
      photo('a', SECOND),
      photo('b', 300_000, 100_000),
      photo('c', SECOND, 200_000),
    ]);

    const [, a, b] = transitionsOf(outcome.project);
    expect((a ?? 0) + (b ?? 0)).toBeLessThanOrEqual(300_000 - 100_000);
  });

  it('scales the first clip’s transition from the background together with the next one', () => {
    const outcome = run([photo('a', SECOND, 900_000), photo('b', 2 * SECOND, 300_000)]);

    expect(transitionsOf(outcome.project)).toEqual([675_000, 225_000]);
  });

  it('scales only the incoming transition of the last clip', () => {
    const outcome = run([photo('a', SECOND), photo('b', 500_000, 450_000)]);

    expect(transitionsOf(outcome.project)).toEqual([undefined, 400_000]);
  });

  it('removes both transitions of a clip of exactly the margin, with a warning each', () => {
    const outcome = run([
      photo('a', SECOND),
      photo('b', 100_000, 100_000),
      photo('c', SECOND, 50_000),
    ]);

    expect([transitionsOf(outcome.project), outcome.notices]).toEqual([
      [undefined, undefined, undefined],
      [
        { code: 'transition-removed', severity: 'warning', clipId: 'b', from: 100_000 },
        { code: 'transition-removed', severity: 'warning', clipId: 'c', from: 50_000 },
      ],
    ]);
  });

  it('removes a transition by omitting transitionIn, since the schema needs a positive duration', () => {
    const outcome = run([photo('a', SECOND), photo('b', 100_000, 100_000)]);

    expect('transitionIn' in (outcome.project.sequence[1] as object)).toBe(false);
  });

  it('uses the reduced value of the previous clip’s step in the next clip’s step', () => {
    const outcome = run([
      photo('a', 500_000),
      photo('b', SECOND, 450_000),
      photo('c', SECOND, 600_000),
    ]);

    expect(transitionsOf(outcome.project)).toEqual([undefined, 360_000, 540_000]);
  });

  it('reports one notice for a transition reduced by two steps, from its original duration to its final one', () => {
    const outcome = run([
      photo('a', 500_000),
      photo('b', SECOND, 450_000),
      photo('c', SECOND, 600_000),
    ]);

    expect(outcome.notices).toEqual([
      { code: 'transition-shortened', severity: 'info', clipId: 'b', from: 450_000, to: 360_000 },
      { code: 'transition-shortened', severity: 'info', clipId: 'c', from: 600_000, to: 540_000 },
    ]);
  });

  it('fixes a violation far from the edited clip and reports it', () => {
    const outcome = run([
      photo('a', 3 * SECOND),
      photo('b', 3 * SECOND, SECOND),
      photo('c', SECOND, 900_000),
      photo('d', SECOND, 500_000),
    ]);

    expect(outcome.notices.map((notice) => 'clipId' in notice && notice.clipId)).toEqual([
      'c',
      'd',
    ]);
  });

  it('leaves a clip shorter than the margin without transitions as it is', () => {
    const outcome = run([photo('a', 3 * SECOND), photo('b', 50_000), photo('c', 3 * SECOND)]);

    expect(outcome.project).toBe(outcome.input);
    expect(outcome.notices).toEqual([]);
  });

  it('keeps the identity of every clip it does not change', () => {
    const sequence = [photo('a', 3 * SECOND), photo('b', 2 * SECOND, 1_950_000)];
    const project = projectOf(sequence);

    const result = restoreMinimumDurations(project, durationsOf(sequence));

    expect([
      result.project.sequence[0] === sequence[0],
      result.project.sequence[1] === sequence[1],
    ]).toEqual([true, false]);
  });

  it('keeps the parts of the project outside the sequence by identity', () => {
    const sequence = [photo('a', 2 * SECOND), photo('b', 2 * SECOND, 1_950_000)];
    const project = projectOf(sequence);

    const result = restoreMinimumDurations(project, durationsOf(sequence));

    expect(result.project.assets).toBe(project.assets);
    expect(result.project.captions).toBe(project.captions);
    expect(result.project.narration).toBe(project.narration);
  });

  it('does not mutate a deeply frozen project', () => {
    const sequence = [photo('a', 3 * SECOND), photo('b', 2 * SECOND, 1_950_000)];
    const project = projectOf(sequence);
    Object.freeze(project.sequence);
    sequence.forEach((clip) => Object.freeze(clip));

    const result = restoreMinimumDurations(project, durationsOf(sequence));

    expect(result.project.sequence[1]?.transitionIn?.duration).toBe(1_900_000);
  });

  it('is idempotent: running it on its own result changes nothing', () => {
    const first = run([
      photo('a', 3 * SECOND),
      photo('b', 2 * SECOND, 1_500_000),
      photo('c', 3 * SECOND, SECOND),
    ]);

    const second = restoreMinimumDurations(first.project, [3 * SECOND, 2 * SECOND, 3 * SECOND]);

    expect([second.project === first.project, second.notices]).toEqual([true, []]);
  });
});

describe('shrinkProportionally', () => {
  it('is exact where a × room exceeds 2^53: 9 007 199 254 740 990 and 3 in a room of 9 007 199 254 740 989', () => {
    const shrunk = shrinkProportionally(9_007_199_254_740_990, 3, 9_007_199_254_740_989);

    expect(shrunk).toEqual([9_007_199_254_740_986, 2]);
  });

  it('matches a BigInt reference for products beyond 2^53', () => {
    const a = 4_503_599_627_370_495;
    const b = 3_000_000_000_000_001;
    const room = 5_000_000_000_000_001;

    const [first, second] = shrinkProportionally(a, b, room);

    expect([first, second]).toEqual([
      Number((BigInt(a) * BigInt(room)) / BigInt(a + b)),
      Number((BigInt(b) * BigInt(room)) / BigInt(a + b)),
    ]);
  });

  it('gives 0 for both when there is no room', () => {
    const shrunk = shrinkProportionally(100_000, 200_000, 0);

    expect(shrunk).toEqual([0, 0]);
  });
});

describe('fitFades', () => {
  const clip = { id: 'x', fadeIn: 600_000, fadeOut: 400_000 };

  it('returns the clip itself when both fades fit', () => {
    const fitted = fitFades(clip, SECOND);

    expect(fitted).toBe(clip);
  });

  it('scales both fades with the floor rule when they no longer fit', () => {
    const fitted = fitFades(clip, 500_001);

    expect([fitted.fadeIn, fitted.fadeOut]).toEqual([300_000, 200_000]);
  });
});
