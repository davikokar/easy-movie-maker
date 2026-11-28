import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type { Caption, NarrationClip, PhotoClip, Project } from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import { removeClips } from './index';
import { settleAnchors as settleAnchorsOrUndefined } from './anchors';

function settleAnchors(before: Project, after: Project) {
  const settled = settleAnchorsOrUndefined(before, after);
  if (settled === undefined) throw new Error('the movie is too long to place');
  return settled;
}

const S = 1_000_000;

function fixtureProject(name: string): Project {
  const fixture = FIXTURES.find((candidate) => candidate.name === name);
  const result = parseProjectFile(fixture?.text ?? '');
  if (!result.ok) throw new Error(`fixture ${name} does not load`);
  return result.project;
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

function voice(
  id: string,
  anchor: string,
  offset: number,
  length: number,
  extra: Partial<NarrationClip> = {},
): NarrationClip {
  return {
    ...narrationTemplate,
    id: asClipId(id),
    anchorClipId: asClipId(anchor),
    offset,
    in: 0,
    out: length,
    fadeIn: 0,
    fadeOut: 0,
    ...extra,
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

/** Captions and narration clips behave the same in A3 and A4; this adapter builds and reads either. */
interface Kind {
  readonly name: string;
  readonly build: (sequence: readonly PhotoClip[], items: readonly Item[]) => Project;
  readonly read: (project: Project) => Item[];
  readonly removed: 'caption-removed' | 'narration-removed';
  readonly shortened: 'caption-shortened' | 'narration-shortened';
  readonly reanchored: 'caption-reanchored' | 'narration-reanchored';
}

interface Item {
  readonly id: string;
  readonly anchor: string;
  readonly offset: number;
  readonly length: number;
}

const kinds: readonly Kind[] = [
  {
    name: 'captions',
    build: (sequence, items) =>
      build(
        sequence,
        items.map((item) => caption(item.id, item.anchor, item.offset, item.length)),
      ),
    read: (project) =>
      project.captions.map((item) => ({
        id: item.id,
        anchor: item.anchorClipId,
        offset: item.offset,
        length: item.duration,
      })),
    removed: 'caption-removed',
    shortened: 'caption-shortened',
    reanchored: 'caption-reanchored',
  },
  {
    name: 'narration clips',
    build: (sequence, items) =>
      build(
        sequence,
        [],
        items.map((item) => voice(item.id, item.anchor, item.offset, item.length)),
      ),
    read: (project) =>
      project.narration.clips.map((item) => ({
        id: item.id,
        anchor: item.anchorClipId,
        offset: item.offset,
        length: item.out - item.in,
      })),
    removed: 'narration-removed',
    shortened: 'narration-shortened',
    reanchored: 'narration-reanchored',
  },
];

function item(id: string, offset: number, length: number, anchor = 'c1'): Item {
  return { id, anchor, offset, length };
}

describe('settleAnchors on a settled project (C3, C7)', () => {
  it('returns the project itself with no notice, music and assets untouched', () => {
    const settled = settleAnchors(everyField, everyField);

    expect(settled.project).toBe(everyField);
    expect(settled.notices).toEqual([]);
  });

  it('returns the project itself for an empty sequence with nothing to anchor', () => {
    const empty = fixtureProject('v1-empty');

    const settled = settleAnchors(empty, empty);

    expect(settled.project).toBe(empty);
  });
});

describe('A1: a caption whose anchor was removed', () => {
  const before = build(
    [photo('c1', 4 * S), photo('c2', 4 * S), photo('c3', 4 * S)],
    [caption('late', 'c3', 0, S), caption('mid', 'c2', 0, S), caption('early', 'c1', 0, S)],
  );
  const after = { ...before, sequence: [before.sequence[0], before.sequence[2]] as PhotoClip[] };

  it('is removed in place, whatever order the captions are stored in', () => {
    const settled = settleAnchors(before, after);

    expect(settled.project.captions.map((entry) => entry.id)).toEqual(['late', 'early']);
  });

  it('reports a warning with the reason anchor-removed', () => {
    const settled = settleAnchors(before, after);

    expect(settled.notices).toEqual([
      { code: 'caption-removed', severity: 'warning', captionId: 'mid', reason: 'anchor-removed' },
    ]);
  });

  it('removes every caption when no clip remains', () => {
    const settled = settleAnchors(before, { ...before, sequence: [] });

    expect([settled.project.captions, settled.notices.length]).toEqual([[], 3]);
  });
});

describe('A2: a narration clip whose anchor was removed', () => {
  const sequence = [photo('c1', 4 * S), photo('c2', 4 * S), photo('c3', 4 * S), photo('c4', 4 * S)];

  function without(...removed: string[]): PhotoClip[] {
    return sequence.filter((clip) => !removed.includes(clip.id));
  }

  function anchorsAfter(anchor: string, removed: string[], offset = S): string[] {
    const before = build(sequence, [], [voice('v', anchor, offset, 2 * S)]);
    const settled = settleAnchors(before, { ...before, sequence: without(...removed) });
    return settled.project.narration.clips.map((clip) => clip.anchorClipId);
  }

  it('moves to the clip that takes its place, the one after it', () => {
    expect(anchorsAfter('c2', ['c2'])).toEqual(['c3']);
  });

  it('moves to the preceding clip when its anchor was the last one', () => {
    expect(anchorsAfter('c4', ['c4'])).toEqual(['c3']);
  });

  it('moves across several removed clips to the first remaining one after it', () => {
    expect(anchorsAfter('c2', ['c2', 'c3'])).toEqual(['c4']);
  });

  it('moves to the last remaining clip before it when every later clip was removed too', () => {
    expect(anchorsAfter('c3', ['c3', 'c4'])).toEqual(['c2']);
  });

  it('keeps its offset and reports moved false when the offset fits the new anchor', () => {
    const before = build(sequence, [], [voice('v', 'c2', S, 2 * S)]);

    const settled = settleAnchors(before, { ...before, sequence: without('c2') });

    expect([settled.project.narration.clips[0]?.offset, settled.notices]).toEqual([
      S,
      [
        {
          code: 'narration-reanchored',
          severity: 'info',
          clipId: 'v',
          anchorClipId: 'c3',
          moved: false,
        },
      ],
    ]);
  });

  it('clamps the offset to the new anchor’s duration − 1 and reports moved true', () => {
    const shortSequence = [photo('c1', 4 * S), photo('c2', 8 * S), photo('c3', 2 * S)];
    const before = build(shortSequence, [], [voice('v', 'c2', 6 * S, S)]);

    const settled = settleAnchors(before, {
      ...before,
      sequence: [shortSequence[0], shortSequence[2]] as PhotoClip[],
    });

    expect([settled.project.narration.clips[0]?.offset, settled.notices[0]]).toEqual([
      2 * S - 1,
      expect.objectContaining({ code: 'narration-reanchored', anchorClipId: 'c3', moved: true }),
    ]);
  });

  it('clamps to the new anchor’s duration − 1, not its duration, and reports nothing else', () => {
    const shortSequence = [
      photo('c1', 4 * S),
      photo('c2', 8 * S),
      photo('c3', 2 * S),
      photo('c4', 4 * S),
    ];
    const before = build(shortSequence, [], [voice('v', 'c2', 6 * S, S)]);

    const settled = settleAnchors(before, {
      ...before,
      sequence: [shortSequence[0], shortSequence[2], shortSequence[3]] as PhotoClip[],
    });

    expect([settled.project.narration.clips[0], settled.notices]).toEqual([
      expect.objectContaining({ anchorClipId: 'c3', offset: 2 * S - 1 }),
      [
        {
          code: 'narration-reanchored',
          severity: 'info',
          clipId: 'v',
          anchorClipId: 'c3',
          moved: true,
        },
      ],
    ]);
  });

  it('keeps its source range', () => {
    const before = build(sequence, [], [voice('v', 'c2', S, 2 * S, { in: 3 * S, out: 5 * S })]);

    const settled = settleAnchors(before, { ...before, sequence: without('c2') });

    expect([
      settled.project.narration.clips[0]?.in,
      settled.project.narration.clips[0]?.out,
    ]).toEqual([3 * S, 5 * S]);
  });

  it('reports moved true when the offset is kept but the timeline start changed', () => {
    const before = build(sequence, [], [voice('v', 'c2', S, 2 * S)]);

    const settled = settleAnchors(before, { ...before, sequence: without('c1', 'c2') });

    expect([settled.project.narration.clips[0]?.offset, settled.notices]).toEqual([
      S,
      [
        {
          code: 'narration-reanchored',
          severity: 'info',
          clipId: 'v',
          anchorClipId: 'c3',
          moved: true,
        },
      ],
    ]);
  });

  it('reports moved false when the timeline start is unchanged', () => {
    const before = build(sequence, [], [voice('v', 'c2', S, 2 * S)]);

    const settled = settleAnchors(before, { ...before, sequence: without('c2') });

    expect(settled.notices).toEqual([expect.objectContaining({ moved: false })]);
  });

  it('reports moved true for the fixture narration clip when removing its anchor shifts it', () => {
    const result = removeClips(everyField, { clipIds: [asClipId('clip-video')] });

    if (!result.ok) throw new Error('removal rejected');
    expect([
      result.project.narration.clips[0]?.anchorClipId,
      result.notices.filter((notice) => notice.code === 'narration-reanchored'),
    ]).toEqual(['clip-silent', [expect.objectContaining({ clipId: 'narration-1', moved: true })]]);
  });

  it('is removed with the last visual clip', () => {
    const before = build(sequence, [], [voice('v', 'c2', 0, S), voice('w', 'c3', 0, S)]);

    const settled = settleAnchors(before, { ...before, sequence: [] });

    expect([settled.project.narration.clips, settled.notices]).toEqual([
      [],
      [
        { code: 'narration-removed', severity: 'warning', clipId: 'v', reason: 'no-visual-clips' },
        { code: 'narration-removed', severity: 'warning', clipId: 'w', reason: 'no-visual-clips' },
      ],
    ]);
  });
});

describe('A3: re-anchoring', () => {
  it('keeps an item whose offset is the anchor’s duration − 1, with no notice', () => {
    const project = build(
      [photo('c1', 4 * S), photo('c2', 4 * S)],
      [caption('x', 'c1', 4 * S - 1, S)],
    );

    const settled = settleAnchors(project, project);

    expect([settled.project, settled.notices]).toEqual([project, []]);
  });

  it('re-anchors an offset equal to the anchor’s duration to the next clip at offset 0', () => {
    const project = build([photo('c1', 4 * S), photo('c2', 4 * S)], [caption('x', 'c1', 4 * S, S)]);

    const settled = settleAnchors(project, project);

    expect([
      settled.project.captions[0]?.anchorClipId,
      settled.project.captions[0]?.offset,
    ]).toEqual(['c2', 0]);
  });

  it('reports a re-anchoring that keeps the start with moved false', () => {
    const project = build([photo('c1', 4 * S), photo('c2', 4 * S)], [caption('x', 'c1', 4 * S, S)]);

    const settled = settleAnchors(project, project);

    expect(settled.notices).toEqual([
      {
        code: 'caption-reanchored',
        severity: 'info',
        captionId: 'x',
        anchorClipId: 'c2',
        moved: false,
      },
    ]);
  });

  it('keeps an item whose offset fits, even where it lies under a transition', () => {
    const project = build(
      [photo('c1', 4 * S), photo('c2', 4 * S, S)],
      [caption('x', 'c1', 3_500_000, S)],
    );

    const settled = settleAnchors(project, project);

    expect([settled.project, settled.notices]).toEqual([project, []]);
  });

  it('gives an item whose start lies inside a transition to the incoming clip', () => {
    // c1 0–2 s, c2 2–3 s, c3 starts at 2.5 s; the item on c1 starts at 2.7 s.
    const project = build(
      [photo('c1', 2 * S), photo('c2', S), photo('c3', 3 * S, 500_000)],
      [caption('x', 'c1', 2_700_000, S)],
    );

    const settled = settleAnchors(project, project);

    expect([
      settled.project.captions[0]?.anchorClipId,
      settled.project.captions[0]?.offset,
    ]).toEqual(['c3', 200_000]);
  });

  it.each([99 * S, 7 * S])(
    'anchors an item starting at %s µs, at or past the movie end of 7 s, to the last clip at its duration − 1, moved',
    (offset) => {
      const project = build(
        [photo('c1', 4 * S), photo('c2', 3 * S)],
        [caption('x', 'c1', offset, S)],
      );

      const settled = settleAnchors(project, project);

      expect([
        settled.project.captions[0]?.anchorClipId,
        settled.project.captions[0]?.offset,
      ]).toEqual(['c2', 3 * S - 1]);
      expect(settled.notices).toEqual([
        {
          code: 'caption-reanchored',
          severity: 'info',
          captionId: 'x',
          anchorClipId: 'c2',
          moved: true,
        },
      ]);
    },
  );

  it('anchors an item starting one µs before the movie end to the clip containing it, not moved', () => {
    const project = build(
      [photo('c1', 4 * S), photo('c2', 3 * S)],
      [caption('x', 'c1', 7 * S - 1, S)],
    );

    const settled = settleAnchors(project, project);

    expect(settled.notices).toEqual([
      expect.objectContaining({ code: 'caption-reanchored', anchorClipId: 'c2', moved: false }),
    ]);
  });

  it('reports narration clips with their own notice', () => {
    const project = build(
      [photo('c1', 4 * S), photo('c2', 4 * S)],
      [],
      [voice('v', 'c1', 5 * S, S)],
    );

    const settled = settleAnchors(project, project);

    expect(settled.notices).toEqual([
      {
        code: 'narration-reanchored',
        severity: 'info',
        clipId: 'v',
        anchorClipId: 'c2',
        moved: false,
      },
    ]);
  });

  it('does not report an item that simply moves with its anchor', () => {
    const before = build([photo('c1', 4 * S), photo('c2', 4 * S)], [caption('x', 'c2', S, S)]);
    const after = { ...before, sequence: [before.sequence[1]] as PhotoClip[] };

    const settled = settleAnchors(before, after);

    expect(settled.notices).toEqual([]);
  });
});

describe.each(kinds)('A4 and A5 for $name (ADR-0011)', (kind) => {
  const sequence = [photo('c1', 20 * S)];

  function run(items: readonly Item[], seq: readonly PhotoClip[] = sequence) {
    const project = kind.build(seq, items);
    const settled = settleAnchors(project, project);
    return { project, settled, items: kind.read(settled.project) };
  }

  it('shortens the earlier of two overlapping items to end where the next one starts', () => {
    const outcome = run([item('x', 0, 3 * S), item('y', 2 * S, 3 * S)]);

    expect(outcome.items).toEqual([item('x', 0, 2 * S), item('y', 2 * S, 3 * S)]);
  });

  it('reports the shortened length', () => {
    const outcome = run([item('x', 0, 3 * S), item('y', 2 * S, 3 * S)]);

    expect(outcome.settled.notices).toEqual([
      expect.objectContaining({ code: kind.shortened, severity: 'info', from: 3 * S, to: 2 * S }),
    ]);
  });

  it('leaves touching items alone, with identity and no notice', () => {
    const outcome = run([item('x', 0, 2 * S), item('y', 2 * S, 2 * S)]);

    expect([outcome.settled.project, outcome.settled.notices]).toEqual([outcome.project, []]);
    expect(outcome.settled.project).toBe(outcome.project);
  });

  it('shortens an item that contains a later one, and keeps the inner one whole, with no removal', () => {
    const outcome = run([item('x', 0, 5 * S), item('y', S, S)]);

    expect(outcome.items).toEqual([item('x', 0, S), item('y', S, S)]);
  });

  it('shortens the first two of a chain of three and keeps the third', () => {
    const outcome = run([item('x', 0, 3 * S), item('y', 2 * S, 3 * S), item('z', 4 * S, 3 * S)]);

    expect(outcome.items).toEqual([
      item('x', 0, 2 * S),
      item('y', 2 * S, 2 * S),
      item('z', 4 * S, 3 * S),
    ]);
  });

  it('removes the first two of three items at the same start, in array order, and keeps the last', () => {
    const outcome = run([item('x', S, 2 * S), item('y', S, 2 * S), item('z', S, 2 * S)]);

    expect([outcome.items.map((entry) => entry.id), outcome.settled.notices]).toEqual([
      ['z'],
      [
        expect.objectContaining({ code: kind.removed, severity: 'warning', reason: 'same-start' }),
        expect.objectContaining({ code: kind.removed, severity: 'warning', reason: 'same-start' }),
      ],
    ]);
  });

  it('names the removed items in array order', () => {
    const outcome = run([item('x', S, 2 * S), item('y', S, 2 * S), item('z', S, 2 * S)]);

    expect(
      outcome.settled.notices.map((notice) =>
        'captionId' in notice ? notice.captionId : 'clipId' in notice ? notice.clipId : '',
      ),
    ).toEqual(['x', 'y']);
  });

  it('shortens one long item to the first of two later overlapping ones, which is shortened to the second', () => {
    const outcome = run([item('x', 0, 10 * S), item('y', S, 5 * S), item('z', 2 * S, S)]);

    expect(outcome.items).toEqual([item('x', 0, S), item('y', S, S), item('z', 2 * S, S)]);
  });

  it('never removes an item that has a start of its own', () => {
    const outcome = run([item('x', 0, 10 * S), item('y', 1, 10 * S)]);

    expect(outcome.items).toEqual([item('x', 0, 1), item('y', 1, 10 * S)]);
  });

  it('changes no start', () => {
    const outcome = run([item('x', 0, 3 * S), item('y', 2 * S, 3 * S), item('z', 4 * S, 3 * S)]);

    expect(outcome.items.map((entry) => [entry.anchor, entry.offset])).toEqual([
      ['c1', 0],
      ['c1', 2 * S],
      ['c1', 4 * S],
    ]);
  });

  it('resolves items stored out of timeline order, and keeps the array order', () => {
    const outcome = run([
      item('late', 5 * S, 2 * S),
      item('early', 0, 8 * S),
      item('mid', 3 * S, 4 * S),
    ]);

    expect(outcome.items).toEqual([
      item('late', 5 * S, 2 * S),
      item('early', 0, 3 * S),
      item('mid', 3 * S, 2 * S),
    ]);
  });

  it('keeps a single item from the ones that A3 moves past the end to the same start: the last in array order', () => {
    const outcome = run(
      [item('x', 10 * S, S, 'c1'), item('y', 20 * S, S, 'c1')],
      [photo('c1', 4 * S)],
    );

    expect([outcome.items.map((entry) => entry.id), outcome.items[0]?.offset]).toEqual([
      ['y'],
      4 * S - 1,
    ]);
  });

  it('resolves items of different anchors by their timeline start', () => {
    const outcome = run(
      [item('x', 3 * S, 3 * S, 'c1'), item('y', S, 2 * S, 'c2')],
      [photo('c1', 4 * S), photo('c2', 4 * S)],
    );

    expect(outcome.items).toEqual([item('x', 3 * S, 2 * S, 'c1'), item('y', S, 2 * S, 'c2')]);
  });

  it('is settled afterwards: a second run changes nothing', () => {
    const first = run([item('x', 0, 10 * S), item('y', S, 5 * S), item('z', 2 * S, S)]);

    const second = settleAnchors(first.settled.project, first.settled.project);

    expect([second.project, second.notices]).toEqual([first.settled.project, []]);
    expect(second.project).toBe(first.settled.project);
  });

  it('keeps the other parts of the project by identity', () => {
    const outcome = run([item('x', 0, 3 * S), item('y', 2 * S, 3 * S)]);

    expect(outcome.settled.project.music).toBe(outcome.project.music);
    expect(outcome.settled.project.assets).toBe(outcome.project.assets);
    expect(outcome.settled.project.sequence).toBe(outcome.project.sequence);
  });
});

describe('A4 for captions only', () => {
  it('shortens a caption whose end lies beyond Number.MAX_SAFE_INTEGER exactly', () => {
    const project = build(
      [photo('c1', 20 * S)],
      [caption('x', 'c1', S, Number.MAX_SAFE_INTEGER), caption('y', 'c1', 2 * S, S)],
    );

    const settled = settleAnchors(project, project);

    expect(settled.project.captions[0]?.duration).toBe(S);
    expect(settled.notices).toEqual([
      {
        code: 'caption-shortened',
        severity: 'info',
        captionId: 'x',
        from: Number.MAX_SAFE_INTEGER,
        to: S,
      },
    ]);
  });
});

describe('A4 for narration clips only', () => {
  const sequence = [photo('c1', 20 * S)];

  it('keeps `in` and sets `out` to `in` + the gap', () => {
    const project = build(
      sequence,
      [],
      [voice('x', 'c1', 0, 3 * S, { in: S, out: 4 * S }), voice('y', 'c1', 2 * S, S)],
    );

    const settled = settleAnchors(project, project);

    expect([
      settled.project.narration.clips[0]?.in,
      settled.project.narration.clips[0]?.out,
    ]).toEqual([S, 3 * S]);
  });

  it('scales both fades by the floor rule when they no longer fit, and reports them', () => {
    const project = build(
      sequence,
      [],
      [
        voice('x', 'c1', 0, 3 * S, { fadeIn: 1_500_000, fadeOut: 1_500_000 }),
        voice('y', 'c1', 2 * S, S),
      ],
    );

    const settled = settleAnchors(project, project);

    expect([
      settled.project.narration.clips[0]?.fadeIn,
      settled.project.narration.clips[0]?.fadeOut,
      settled.notices.map((notice) => notice.code),
    ]).toEqual([S, S, ['narration-shortened', 'fades-shortened']]);
  });

  it('leaves fades that still fit as they are, with no fades notice', () => {
    const project = build(
      sequence,
      [],
      [
        voice('x', 'c1', 0, 3 * S, { fadeIn: 500_000, fadeOut: 500_000 }),
        voice('y', 'c1', 2 * S, S),
      ],
    );

    const settled = settleAnchors(project, project);

    expect(settled.notices.map((notice) => notice.code)).toEqual(['narration-shortened']);
  });

  it('keeps the narration track’s volume and the captions by identity', () => {
    const project = build(
      sequence,
      [caption('c', 'c1', 0, S)],
      [voice('x', 'c1', 0, 3 * S), voice('y', 'c1', 2 * S, S)],
    );

    const settled = settleAnchors(project, project);

    expect(settled.project.captions).toBe(project.captions);
    expect(settled.project.narration.volume).toBe(project.narration.volume);
  });
});

describe('C7 order of notices', () => {
  it('lists A1 and A2, then A3, then A4', () => {
    const before = build(
      [photo('c1', 4 * S), photo('c2', 4 * S), photo('c3', 4 * S)],
      [caption('gone', 'c2', 0, S), caption('a', 'c1', 4 * S, 3 * S), caption('b', 'c3', 2 * S, S)],
    );
    const after = { ...before, sequence: [before.sequence[0], before.sequence[2]] as PhotoClip[] };

    const settled = settleAnchors(before, after);

    expect(settled.notices.map((notice) => notice.code)).toEqual([
      'caption-removed',
      'caption-reanchored',
      'caption-shortened',
    ]);
  });
});
