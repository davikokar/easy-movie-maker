import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { Caption, PhotoClip, Project, TextClip, VisualClip } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import { buildCaptions, buildClips, createCompileState } from './layers';
import { placeMovie } from './placement';
import type { CompileContext } from './types';
import { visualSegments } from './visual-segments';

const S = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
}

const everyField = fixtureProject('v1-every-field');
const skeleton = fixtureProject('v1-skeleton');
const captionTemplate = everyField.captions[0] as Caption;

/** Resolves every asset and knows every preset, unless a preset ID is listed as unknown. */
function run(project: Project, unknownPresets: readonly string[] = []) {
  const placed = placeMovie(project);
  if (!placed.ok) throw new Error('the movie is too long to place');
  const context: CompileContext = {
    resolveAsset: (asset) => ({ variant: 'original', source: `asset:${asset.id}` }),
    isKnownPreset: (id) => !unknownPresets.includes(id),
  };
  const state = createCompileState('preview', context, placed.notices);
  const clips = buildClips(state, placed);
  const captions = buildCaptions(state, placed);
  return { placed, clips, captions, segments: visualSegments(placed, clips, captions) };
}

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

function sequenceOf(sequence: readonly VisualClip[], captions: readonly Caption[] = []): Project {
  return {
    ...everyField,
    sequence,
    captions,
    narration: { ...everyField.narration, clips: [] },
  };
}

function shape(segments: ReturnType<typeof run>['segments']) {
  return segments.map((segment) => [
    segment.start,
    segment.end,
    segment.layer.clipId,
    segment.transition?.preset.id,
  ]);
}

describe('segments of a sequence (V1)', () => {
  it('splits the skeleton into a body and a transition segment per clip with exact boundaries', () => {
    const { segments } = run(skeleton);

    expect(shape(segments)).toEqual([
      [0, 3 * S, 'clip-1', undefined],
      [3 * S, 4 * S, 'clip-2', 'transition.crossfade@1'],
      [4 * S, 10_500_000, 'clip-2', undefined],
      [10_500_000, 11 * S, 'clip-3', 'transition.crossfade@1'],
      [11 * S, 13_500_000, 'clip-3', undefined],
    ]);
  });

  it('starts the first clip with a transition from the background', () => {
    const { segments } = run(everyField);

    expect(shape(segments).slice(0, 2)).toEqual([
      [0, 600_000, 'clip-photo', 'transition.fade-black@1'],
      [600_000, 3_200_000, 'clip-photo', undefined],
    ]);
    expect(segments[0]?.transition?.outgoing).toEqual({ kind: 'background' });
  });

  it('ends the last body at the movie duration', () => {
    const { segments, placed } = run(everyField);

    expect([segments.at(-1)?.end, placed.movieDuration]).toEqual([14_700_000, 14_700_000]);
  });

  it('gives a clip without a transition of its own one body segment ending where the next clip’s transition starts', () => {
    const { segments } = run(everyField);

    // clip-silent has no incoming transition and is followed by clip-text’s 500 000 µs one.
    expect(shape(segments).filter((entry) => entry[2] === 'clip-silent')).toEqual([
      [8_200_000, 11_700_000, 'clip-silent', undefined],
    ]);
  });

  it('gives a clip shorter than the margin, without transitions, its whole length as one segment', () => {
    const { segments } = run(sequenceOf([photo('a', 3 * S), photo('b', 50_000)]));

    expect(shape(segments)).toEqual([
      [0, 3 * S, 'a', undefined],
      [3 * S, 3 * S + 50_000, 'b', undefined],
    ]);
  });

  it('keeps a text clip between two photo clips in the sequence with its own transitions', () => {
    const text = everyField.sequence[3] as TextClip;
    const sequence = [
      photo('a', 4 * S),
      {
        ...text,
        id: asClipId('t'),
        duration: 3 * S,
        transitionIn: { id: 'transition.crossfade@1', duration: S },
      },
      photo('b', 4 * S, S),
    ];

    const { segments } = run(sequenceOf(sequence));

    expect(shape(segments)).toEqual([
      [0, 3 * S, 'a', undefined],
      [3 * S, 4 * S, 't', 'transition.crossfade@1'],
      [4 * S, 5 * S, 't', undefined],
      [5 * S, 6 * S, 'b', 'transition.crossfade@1'],
      [6 * S, 9 * S, 'b', undefined],
    ]);
    expect(segments[2]?.layer.kind).toBe('text');
  });

  it('uses the clamped transitions of a loaded project that breaks the minimum clip duration', () => {
    const { segments } = run(
      sequenceOf([photo('a', 3 * S), photo('b', 2 * S, 1_500_000), photo('c', 3 * S, S)]),
    );

    expect(shape(segments)).toEqual([
      [0, 1_860_000, 'a', undefined],
      [1_860_000, 3_000_000, 'b', 'transition.crossfade@1'],
      [3_000_000, 3_100_000, 'b', undefined],
      [3_100_000, 3_860_000, 'c', 'transition.crossfade@1'],
      [3_860_000, 6_100_000, 'c', undefined],
    ]);
  });

  it('has no segment for an empty sequence', () => {
    const { segments, placed } = run(fixtureProject('v1-empty'));

    expect([segments, placed.movieDuration]).toEqual([[], 0]);
  });

  it.each([
    ['the skeleton', skeleton],
    ['the project with every field', everyField],
    [
      'a loaded violation',
      sequenceOf([photo('a', 3 * S), photo('b', 2 * S, 1_500_000), photo('c', 3 * S, S)]),
    ],
    ['a clip as long as its transition', sequenceOf([photo('a', 500_000, 500_000)])],
    [
      'a short clip with its transition removed',
      sequenceOf([photo('a', 3 * S), photo('b', 50_000, 40_000), photo('c', 3 * S, S)]),
    ],
  ])('covers [0, duration) without a gap or an overlap for %s', (_label, project) => {
    const { segments, placed } = run(project);

    const breaks = segments.flatMap((segment, index) => {
      const expectedStart = index === 0 ? 0 : (segments[index - 1]?.end ?? -1);
      return segment.start === expectedStart && segment.end > segment.start ? [] : [index];
    });
    expect(breaks).toEqual([]);
    expect(segments.at(-1)?.end).toBe(placed.movieDuration);
  });
});

describe('transition segments (V3, V5)', () => {
  it('names the previous clip’s layer as the outgoing one and the whole transition as its interval', () => {
    const { segments, clips } = run(skeleton);

    expect(segments[1]?.transition).toEqual({
      preset: { id: 'transition.crossfade@1' },
      start: 3 * S,
      end: 4 * S,
      outgoing: clips[0]?.layer,
    });
    expect(segments[1]?.transition?.outgoing).toBe(clips[0]?.layer);
  });

  it('shows the incoming clip in a transition segment', () => {
    const { segments, clips } = run(skeleton);

    expect(segments[1]?.layer).toBe(clips[1]?.layer);
  });

  it('uses the same layer object in every segment of a clip', () => {
    const { segments, clips } = run(skeleton);

    expect(
      segments.filter((segment) => segment.layer.clipId === 'clip-2').map((s) => s.layer),
    ).toEqual([clips[1]?.layer, clips[1]?.layer]);
    expect(segments[1]?.layer).toBe(segments[2]?.layer);
  });

  it('leaves a cut at the incoming clip’s start for an unknown transition, with the timing unchanged', () => {
    const known = run(skeleton);
    const unknown = run(skeleton, ['transition.crossfade@1']);

    expect(shape(unknown.segments)).toEqual(
      shape(known.segments).map(([start, end, clipId]) => [start, end, clipId, undefined]),
    );
    expect(unknown.segments[1]).not.toHaveProperty('transition');
  });
});

describe('captions in segments (V3, E5)', () => {
  const sequence = [photo('a', 4 * S), photo('b', 4 * S, S)];
  // Segments: [0, 3 s) a, [3, 4 s) b with the transition, [4, 7 s) b; the movie lasts 7 s.

  function captionIds(project: Project): string[][] {
    return run(project).segments.map((segment) => segment.captions.map((item) => item.captionId));
  }

  it('lists a caption in every segment it meets, with its whole interval', () => {
    const project = sequenceOf(sequence, [caption('x', 'a', 2 * S, 3 * S)]);

    const { segments } = run(project);

    expect(segments.map((segment) => segment.captions)).toEqual([
      [expect.objectContaining({ captionId: 'x', start: 2 * S, end: 5 * S })],
      [expect.objectContaining({ captionId: 'x', start: 2 * S, end: 5 * S })],
      [expect.objectContaining({ captionId: 'x', start: 2 * S, end: 5 * S })],
    ]);
  });

  it('does not list a caption that ends exactly where a segment starts', () => {
    const project = sequenceOf(sequence, [caption('x', 'a', 2 * S, S)]);

    expect(captionIds(project)).toEqual([['x'], [], []]);
  });

  it('does not list a caption that starts exactly where a segment ends', () => {
    const project = sequenceOf(sequence, [caption('x', 'a', 3 * S, S)]);

    expect(captionIds(project)).toEqual([[], ['x'], []]);
  });

  it('lists a caption of one µs in the one segment that holds its instant', () => {
    const project = sequenceOf(sequence, [caption('x', 'a', 3 * S - 1, 2)]);

    expect(captionIds(project)).toEqual([['x'], ['x'], []]);
  });

  it('lists captions in order of start, not stored order', () => {
    const project = sequenceOf(sequence, [
      caption('late', 'b', 3 * S, S),
      caption('early', 'b', S, S),
    ]);

    expect(captionIds(project)).toEqual([[], [], ['early', 'late']]);
  });

  it('cuts a caption that runs past the end of the movie and still lists it in every later segment', () => {
    const project = sequenceOf(sequence, [caption('x', 'a', 0, 99 * S)]);

    const { segments } = run(project);

    expect(
      segments.map((segment) => segment.captions.map((item) => [item.start, item.end])),
    ).toEqual([[[0, 7 * S]], [[0, 7 * S]], [[0, 7 * S]]]);
  });

  it('does not split a segment at a caption boundary', () => {
    const withCaptions = sequenceOf(sequence, [caption('x', 'b', 2 * S, S)]);

    expect(run(withCaptions).segments).toHaveLength(run(sequenceOf(sequence)).segments.length);
  });

  it('lists a caption anchored in the overlap of a transition by its resolved start', () => {
    // a ends at 4 s; b starts at 3 s; the caption anchored to a at 3.5 s lies in the transition segment.
    const project = sequenceOf(sequence, [caption('x', 'a', 3_500_000, 100_000)]);

    expect(captionIds(project)).toEqual([[], ['x'], []]);
  });
});
