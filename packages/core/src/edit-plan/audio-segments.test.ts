import { describe, expect, it } from 'vitest';

import { asAssetId, asClipId } from '../model/index';
import type {
  AudioFade,
  MusicClip,
  NarrationClip,
  PhotoClip,
  Project,
  VideoClip,
  VisualClip,
} from '../model/index';
import { FIXTURES } from '../project-file/fixtures/index';
import { parseProjectFile } from '../project-file/index';
import { AUDIO_FADE_DURATIONS, audioSegments } from './audio-segments';
import type { CompileContext, PresetSlot } from './index';
import { buildClips, createCompileState } from './layers';
import { placeMovie } from './placement';

const S = 1_000_000;
const SONG_FINGERPRINT =
  'fp1-5123456-d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7d4e5f6a7';
const VOICE_FINGERPRINT =
  'fp1-812345-f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9f6a7b8c9';
const WAVES_FINGERPRINT =
  'fp1-48230012-c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6c3d4e5f6';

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

interface ContextOptions {
  readonly missing?: readonly string[];
  readonly known?: (id: string, slot: PresetSlot) => boolean;
}

function run(project: Project, options: ContextOptions = {}) {
  const placed = placeMovie(project);
  if (!placed.ok) throw new Error('the movie is too long to place');
  const resolved: string[] = [];
  const context: CompileContext = {
    resolveAsset: (asset) => {
      resolved.push(asset.id);
      if (options.missing?.includes(asset.id)) return undefined;
      return { variant: 'original', source: `asset:${asset.id}` };
    },
    isKnownPreset: (id, slot) => options.known?.(id, slot) ?? true,
  };
  const state = createCompileState('preview', context, placed.notices);
  const clips = buildClips(state, placed);
  const segments = audioSegments(state, placed, clips);
  return { placed, state, clips, segments, resolved };
}

function video(id: string, patch: Partial<VideoClip> = {}): VideoClip {
  return {
    kind: 'video',
    id: asClipId(id),
    assetId: asAssetId('video-audio'),
    in: 0,
    out: 10 * S,
    speed: 1,
    pitch: 'preserve',
    audioEnabled: true,
    volume: 1,
    audioFadeIn: 'none',
    audioFadeOut: 'none',
    rotation: 0,
    effects: [],
    ...patch,
  };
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

function withTransition(clip: VisualClip, duration: number): VisualClip {
  return { ...clip, transitionIn: { id: 'transition.crossfade@1', duration } };
}

function music(
  id: string,
  start: number,
  length: number,
  extra: Partial<MusicClip> = {},
): MusicClip {
  return {
    id: asClipId(id),
    assetId: asAssetId('audio-song'),
    start,
    in: 0,
    out: length,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    ...extra,
  };
}

function voice(
  id: string,
  anchor: string,
  offset: number,
  length: number,
  extra: Partial<NarrationClip> = {},
): NarrationClip {
  return {
    id: asClipId(id),
    assetId: asAssetId('audio-voice'),
    anchorClipId: asClipId(anchor),
    offset,
    in: 0,
    out: length,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    ...extra,
  };
}

interface MovieOptions {
  readonly music?: readonly MusicClip[];
  readonly trackVolume?: number;
  readonly narration?: readonly NarrationClip[];
  readonly narrationVolume?: number;
}

/** A project with no caption, its music on one track and its narration as given. */
function movie(sequence: readonly VisualClip[], options: MovieOptions = {}): Project {
  return {
    ...everyField,
    sequence,
    captions: [],
    music: [{ id: 'track', volume: options.trackVolume ?? 1, clips: options.music ?? [] }],
    narration: { volume: options.narrationVolume ?? 1, clips: options.narration ?? [] },
  };
}

function ids(segments: ReturnType<typeof run>['segments']): string[] {
  return segments.map((segment) => `${segment.kind}:${segment.clipId}`);
}

describe('sources and order (G1)', () => {
  it('describes the skeleton’s audio exactly: video first, then music by track, then narration', () => {
    const { segments } = run(everyField);

    expect(segments).toStrictEqual([
      {
        kind: 'video',
        clipId: 'clip-video',
        assetId: 'video-audio',
        fingerprint: WAVES_FINGERPRINT,
        start: 3_200_000,
        end: 8_200_000,
        mapping: { in: 2 * S, out: 12 * S, speed: 2 },
        pitch: 'shift',
        gain: {
          level: 1.5,
          ramps: [
            { start: 3_200_000, length: 2 * S, direction: 'in', shape: 'linear' },
            { start: 7_700_000, length: 500_000, direction: 'out', shape: 'linear' },
            { start: 3_200_000, length: 800_000, direction: 'in', shape: 'equal-power' },
          ],
        },
      },
      {
        kind: 'music',
        clipId: 'music-clip-a1',
        assetId: 'audio-song',
        fingerprint: SONG_FINGERPRINT,
        start: 0,
        end: 10 * S,
        mapping: { in: 5 * S, out: 15 * S, speed: 1 },
        pitch: 'preserve',
        gain: {
          level: 0.8,
          ramps: [
            { start: 0, length: S, direction: 'in', shape: 'linear' },
            { start: 8 * S, length: 2 * S, direction: 'out', shape: 'linear' },
          ],
        },
      },
      {
        kind: 'music',
        clipId: 'music-clip-a2',
        assetId: 'audio-song',
        fingerprint: SONG_FINGERPRINT,
        start: 10 * S,
        end: 14 * S,
        mapping: { in: 0, out: 4 * S, speed: 1 },
        pitch: 'preserve',
        gain: { level: 2, ramps: [] },
      },
      {
        kind: 'music',
        clipId: 'music-clip-b1',
        assetId: 'audio-song',
        fingerprint: SONG_FINGERPRINT,
        start: 2 * S,
        end: 8 * S,
        mapping: { in: 0, out: 6 * S, speed: 1 },
        pitch: 'preserve',
        gain: { level: 0.8, ramps: [] },
      },
      {
        kind: 'narration',
        clipId: 'narration-1',
        assetId: 'audio-voice',
        fingerprint: VOICE_FINGERPRINT,
        start: 4_200_000,
        end: 7_200_000,
        mapping: { in: 0, out: 3 * S, speed: 1 },
        pitch: 'preserve',
        gain: {
          level: 1.2,
          ramps: [
            { start: 4_200_000, length: 200_000, direction: 'in', shape: 'linear' },
            { start: 6_900_000, length: 300_000, direction: 'out', shape: 'linear' },
          ],
        },
      },
    ]);
  });

  it('puts the video clips first in sequence order, then music tracks in stored order, then narration', () => {
    const project: Project = {
      ...movie([video('v1'), video('v2'), photo('p', 3 * S)], {
        narration: [voice('n1', 'p', 0, S)],
      }),
      music: [
        { id: 'late', volume: 1, clips: [music('m-late', 5 * S, S)] },
        { id: 'early', volume: 1, clips: [music('m-early-2', 3 * S, S), music('m-early-1', 0, S)] },
      ],
    };

    const { segments } = run(project);

    expect(ids(segments)).toEqual([
      'video:v1',
      'video:v2',
      'music:m-late',
      'music:m-early-2',
      'music:m-early-1',
      'narration:n1',
    ]);
  });

  it('gives no segment to a video clip with audioEnabled false', () => {
    const { segments } = run(movie([video('v', { audioEnabled: false })]));

    expect(segments).toEqual([]);
  });

  it('gives no segment to a video whose asset has no audio stream', () => {
    const { segments } = run(movie([video('v', { assetId: asAssetId('video-silent') })]));

    expect(segments).toEqual([]);
  });

  it('gives a segment to the video with sound beside a video whose asset has none, and only to it', () => {
    const project = movie([
      video('silent', { assetId: asAssetId('video-silent') }),
      video('sound'),
    ]);

    const { segments } = run(project);

    expect(ids(segments)).toEqual(['video:sound']);
  });

  it('gives no segment to a photo clip or a text clip', () => {
    const text = everyField.sequence[3] as VisualClip;

    const { segments } = run(movie([photo('p', 3 * S), text]));

    expect(segments).toEqual([]);
  });

  it.each([
    ['speed 2', { in: 2 * S, out: 12 * S, speed: 2 }, 5 * S],
    ['speed 0.5', { in: 0, out: 4 * S, speed: 0.5 }, 8 * S],
  ])(
    'describes a video clip at %s over its layer’s interval and mapping',
    (_label, mapping, length) => {
      const clip = video('v', { ...mapping, pitch: 'shift' });

      const { segments, clips } = run(movie([photo('p', 2 * S), clip]));

      const layer = clips[1]?.layer;
      expect(layer).toMatchObject({ kind: 'video', start: 2 * S, end: 2 * S + length });
      expect(segments).toHaveLength(1);
      expect(segments[0]).toMatchObject({
        start: 2 * S,
        end: 2 * S + length,
        mapping,
        pitch: 'shift',
      });
    },
  );

  it('carries the clip’s pitch mode: preserve and shift', () => {
    const { segments } = run(
      movie([video('a', { pitch: 'preserve' }), video('b', { pitch: 'shift' })]),
    );

    expect(segments.map((segment) => segment.pitch)).toEqual(['preserve', 'shift']);
  });

  it('gives a music or narration clip speed 1 and pitch preserve', () => {
    const { segments } = run(
      movie([photo('p', 5 * S)], { music: [music('m', 0, S)], narration: [voice('n', 'p', 0, S)] }),
    );

    expect(segments.map((segment) => [segment.mapping.speed, segment.pitch])).toEqual([
      [1, 'preserve'],
      [1, 'preserve'],
    ]);
  });

  it('plays a project with music and no visual clip as silence: the movie has no duration', () => {
    const { segments, placed } = run(movie([], { music: [music('m', 0, S)] }));

    expect([placed.movieDuration, segments]).toEqual([0, []]);
  });
});

describe('levels (G3)', () => {
  it('uses a video clip’s volume alone', () => {
    const { segments } = run(movie([video('v', { volume: 1.5 })], { trackVolume: 0.5 }));

    expect(segments[0]?.gain.level).toBe(1.5);
  });

  it('keeps a video clip with volume 0 as a segment of level 0', () => {
    const { segments } = run(movie([video('v', { volume: 0 })]));

    expect(segments.map((segment) => segment.gain.level)).toEqual([0]);
  });

  it('multiplies a music clip’s volume by its track’s: 2 × 0.5', () => {
    const { segments } = run(
      movie([photo('p', 5 * S)], { music: [music('m', 0, S, { volume: 2 })], trackVolume: 0.5 }),
    );

    expect(segments[0]?.gain.level).toBe(1);
  });

  it('multiplies a music clip’s volume by the volume of its own track, not another', () => {
    const project: Project = {
      ...movie([photo('p', 5 * S)]),
      music: [
        { id: 'a', volume: 0.5, clips: [music('ma', 0, S, { volume: 1 })] },
        { id: 'b', volume: 2, clips: [music('mb', 0, S, { volume: 1.5 })] },
      ],
    };

    const { segments } = run(project);

    expect(segments.map((segment) => segment.gain.level)).toEqual([0.5, 3]);
  });

  it('multiplies a narration clip’s volume by the narration track’s: 1.5 × 2 = 3, and 2 × 2 = 4', () => {
    const { segments } = run(
      movie([photo('p', 5 * S)], {
        narration: [
          voice('n1', 'p', 0, S, { volume: 1.5 }),
          voice('n2', 'p', 2 * S, S, { volume: 2 }),
        ],
        narrationVolume: 2,
      }),
    );

    expect(segments.map((segment) => segment.gain.level)).toEqual([3, 4]);
  });

  it('does not apply the narration track’s volume to music, nor the music track’s to narration', () => {
    const { segments } = run(
      movie([photo('p', 5 * S)], {
        music: [music('m', 0, S)],
        trackVolume: 0.5,
        narration: [voice('n', 'p', 0, S)],
        narrationVolume: 1.5,
      }),
    );

    expect(segments.map((segment) => segment.gain.level)).toEqual([0.5, 1.5]);
  });
});

describe('fades (G4, Q1.13)', () => {
  it('pins the provisional lengths: Fast 0.5 s, Medium 1 s, Slow 2 s, none 0', () => {
    expect(AUDIO_FADE_DURATIONS).toEqual({ none: 0, fast: 500_000, medium: S, slow: 2 * S });
  });

  it.each([
    ['none', []],
    ['fast', [{ start: 2 * S, length: 500_000, direction: 'in', shape: 'linear' }]],
    ['medium', [{ start: 2 * S, length: S, direction: 'in', shape: 'linear' }]],
    ['slow', [{ start: 2 * S, length: 2 * S, direction: 'in', shape: 'linear' }]],
  ] as [AudioFade, unknown[]][])(
    'turns an audioFadeIn of %s into its linear in ramp at the clip’s start',
    (fade, ramps) => {
      const { segments } = run(movie([photo('p', 2 * S), video('v', { audioFadeIn: fade })]));

      expect(segments[0]?.gain.ramps).toEqual(ramps);
    },
  );

  it.each([
    ['none', []],
    ['fast', [{ start: 12 * S - 500_000, length: 500_000, direction: 'out', shape: 'linear' }]],
    ['medium', [{ start: 11 * S, length: S, direction: 'out', shape: 'linear' }]],
    ['slow', [{ start: 10 * S, length: 2 * S, direction: 'out', shape: 'linear' }]],
  ] as [AudioFade, unknown[]][])(
    'turns an audioFadeOut of %s into its linear out ramp ending at the clip’s end',
    (fade, ramps) => {
      const { segments } = run(movie([photo('p', 2 * S), video('v', { audioFadeOut: fade })]));

      expect(segments[0]?.gain.ramps).toEqual(ramps);
    },
  );

  it('puts the fade-in before the fade-out, then the crossfades', () => {
    const { segments } = run(
      movie([
        photo('p', 2 * S),
        withTransition(video('v', { audioFadeIn: 'fast', audioFadeOut: 'fast' }), S),
      ]),
    );

    expect(segments[0]?.gain.ramps.map((ramp) => [ramp.direction, ramp.shape])).toEqual([
      ['in', 'linear'],
      ['out', 'linear'],
      ['in', 'equal-power'],
    ]);
  });

  it('scales a pair of fades longer than the clip with the floor rule: 2 s + 0.5 s on 1 000 001 µs', () => {
    const clip = video('v', { in: 0, out: 1_000_001, audioFadeIn: 'slow', audioFadeOut: 'fast' });

    const { segments } = run(movie([clip]));

    // floor(2 000 000 × 1 000 001 / 2 500 000) = 800 000 and floor(500 000 × 1 000 001 / 2 500 000) = 200 000.
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 0, length: 800_000, direction: 'in', shape: 'linear' },
      { start: 800_001, length: 200_000, direction: 'out', shape: 'linear' },
    ]);
  });

  it('keeps fades that exactly fill the clip as they are', () => {
    const clip = video('v', { in: 0, out: 2_500_000, audioFadeIn: 'slow', audioFadeOut: 'fast' });

    const { segments } = run(movie([clip]));

    expect(segments[0]?.gain.ramps.map((ramp) => ramp.length)).toEqual([2 * S, 500_000]);
  });

  it('scales the fades of a music clip whose stored fades exceed its length, with the floor rule', () => {
    const project = movie([photo('p', 5 * S)], {
      music: [music('m', 0, 2 * S, { fadeIn: 3 * S, fadeOut: S })],
    });

    const { segments } = run(project);

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 0, length: 1_500_000, direction: 'in', shape: 'linear' },
      { start: 1_500_000, length: 500_000, direction: 'out', shape: 'linear' },
    ]);
  });

  it('scales the fades of a narration clip whose stored fades exceed its length, with the floor rule', () => {
    const project = movie([photo('p', 5 * S)], {
      narration: [voice('n', 'p', 0, 2 * S, { fadeIn: 3 * S, fadeOut: S })],
    });

    const { segments } = run(project);

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 0, length: 1_500_000, direction: 'in', shape: 'linear' },
      { start: 1_500_000, length: 500_000, direction: 'out', shape: 'linear' },
    ]);
  });

  it('turns a music clip’s fades into ramps at its start and its end, by their stored lengths', () => {
    const project = movie([photo('p', 10 * S)], {
      music: [
        music('m', 2 * S, 6 * S, { in: 3 * S, out: 9 * S, fadeIn: 250_000, fadeOut: 750_000 }),
      ],
    });

    const { segments } = run(project);

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 2 * S, length: 250_000, direction: 'in', shape: 'linear' },
      { start: 8 * S - 750_000, length: 750_000, direction: 'out', shape: 'linear' },
    ]);
  });

  it('turns a narration clip’s fades into ramps from its anchored start', () => {
    const project = movie([photo('p', 10 * S)], {
      narration: [voice('n', 'p', S, 4 * S, { fadeIn: 100_000, fadeOut: 200_000 })],
    });

    const { segments } = run(project);

    expect(segments[0]?.gain.ramps).toEqual([
      { start: S, length: 100_000, direction: 'in', shape: 'linear' },
      { start: 5 * S - 200_000, length: 200_000, direction: 'out', shape: 'linear' },
    ]);
  });
});

describe('crossfades (G5, Q1.12)', () => {
  it('fades the outgoing video out and the incoming video in with equal-power ramps over their transition', () => {
    const project = movie([video('a'), withTransition(video('b'), S)]);

    const { segments } = run(project);

    // a is [0, 10 s), b is [9 s, 19 s); the transition is [9 s, 10 s).
    expect(segments.map((segment) => [segment.clipId, segment.start, segment.end])).toEqual([
      ['a', 0, 10 * S],
      ['b', 9 * S, 19 * S],
    ]);
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 9 * S, length: S, direction: 'out', shape: 'equal-power' },
    ]);
    expect(segments[1]?.gain.ramps).toEqual([
      { start: 9 * S, length: S, direction: 'in', shape: 'equal-power' },
    ]);
  });

  it('fades a video’s sound out over its transition into a photo clip', () => {
    const { segments } = run(movie([video('a'), photo('p', 5 * S, 2 * S)]));

    expect(ids(segments)).toEqual(['video:a']);
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 8 * S, length: 2 * S, direction: 'out', shape: 'equal-power' },
    ]);
  });

  it('fades a video’s sound out over its transition into a text clip', () => {
    const text = everyField.sequence[3] as VisualClip;

    const { segments } = run(movie([video('a'), withTransition(text, 2 * S)]));

    expect(ids(segments)).toEqual(['video:a']);
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 8 * S, length: 2 * S, direction: 'out', shape: 'equal-power' },
    ]);
  });

  it('fades a video’s sound in over its transition from a photo clip', () => {
    const { segments } = run(movie([photo('p', 5 * S), withTransition(video('b'), S)]));

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 4 * S, length: S, direction: 'in', shape: 'equal-power' },
    ]);
  });

  it('fades the first clip’s sound in over its transition from the background', () => {
    const { segments } = run(movie([withTransition(video('a'), 800_000)]));

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 0, length: 800_000, direction: 'in', shape: 'equal-power' },
    ]);
  });

  it('fades the first clip’s sound in from the background even when its transition’s preset is unknown', () => {
    const project = movie([withTransition(video('a'), 800_000)]);

    const { segments } = run(project, { known: (_id, slot) => slot !== 'transition' });

    expect(segments[0]?.gain.ramps).toEqual([
      { start: 0, length: 800_000, direction: 'in', shape: 'equal-power' },
    ]);
  });

  it('keeps the outgoing fade-out when the incoming video has no audio enabled', () => {
    const project = movie([video('a'), withTransition(video('b', { audioEnabled: false }), S)]);

    const { segments } = run(project);

    expect(ids(segments)).toEqual(['video:a']);
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 9 * S, length: S, direction: 'out', shape: 'equal-power' },
    ]);
  });

  it('gives a clip in the middle both crossfades', () => {
    const project = movie([
      video('a'),
      withTransition(video('b'), S),
      withTransition(video('c'), 2 * S),
    ]);

    const { segments } = run(project);

    expect(segments[1]?.gain.ramps).toEqual([
      { start: 9 * S, length: S, direction: 'in', shape: 'equal-power' },
      { start: 17 * S, length: 2 * S, direction: 'out', shape: 'equal-power' },
    ]);
  });

  it('keeps the crossfade when the transition’s preset is unknown, because its timing stays', () => {
    const project = movie([video('a'), withTransition(video('b'), S)]);

    const { segments } = run(project, { known: (_id, slot) => slot !== 'transition' });

    expect(segments.map((segment) => segment.gain.ramps.map((ramp) => ramp.shape))).toEqual([
      ['equal-power'],
      ['equal-power'],
    ]);
  });

  it('uses the transition length after E4 shortened it', () => {
    const project = movie([
      video('a', { out: 3 * S }),
      withTransition(video('b', { out: 2 * S }), 1_950_000),
    ]);

    const { segments, state } = run(project);

    expect(state.diagnostics).toEqual([
      expect.objectContaining({ code: 'transition-shortened', from: 1_950_000, to: 1_900_000 }),
    ]);
    expect(segments[0]?.gain.ramps).toEqual([
      { start: 3 * S - 1_900_000, length: 1_900_000, direction: 'out', shape: 'equal-power' },
    ]);
    expect(segments[1]?.gain.ramps).toEqual([
      { start: 3 * S - 1_900_000, length: 1_900_000, direction: 'in', shape: 'equal-power' },
    ]);
  });

  it('gives a clip without a transition no crossfade ramp', () => {
    const { segments } = run(movie([video('a'), video('b')]));

    expect(segments.map((segment) => segment.gain.ramps)).toEqual([[], []]);
  });

  it('does not crossfade music or narration across a transition', () => {
    const project = movie([photo('p', 5 * S), photo('q', 5 * S, S)], {
      music: [music('m', 0, 8 * S)],
      narration: [voice('n', 'p', 0, 8 * S)],
    });

    const { segments } = run(project);

    expect(segments.map((segment) => segment.gain.ramps)).toEqual([[], []]);
  });
});

describe('the cut at the end of the movie (E5, G6)', () => {
  // The movie lasts 14 700 000 µs: the skeleton of `v1-every-field`, with the music replaced.
  function onSkeleton(...clips: readonly MusicClip[]): Project {
    return { ...everyField, music: [{ id: 'track', volume: 1, clips }] };
  }

  it('leaves out a music clip that starts at the end of the movie', () => {
    const { segments } = run(
      movie([photo('p', 14_700_000)], { music: [music('m', 14_700_000, S)] }),
    );

    expect(segments).toEqual([]);
  });

  it('keeps a music clip that starts one µs before the end of the movie, cut to one µs', () => {
    const { segments } = run(
      movie([photo('p', 14_700_000)], { music: [music('m', 14_699_999, S)] }),
    );

    expect(segments.map((segment) => [segment.start, segment.end])).toEqual([
      [14_699_999, 14_700_000],
    ]);
  });

  it('leaves out a music clip that starts after the end of the movie', () => {
    const { segments } = run(movie([photo('p', 5 * S)], { music: [music('m', 99 * S, S)] }));

    expect(segments).toEqual([]);
  });

  it('cuts a music clip that runs past the end of the movie and keeps its stored mapping', () => {
    const { segments } = run(onSkeleton(music('m', 10 * S, 10 * S, { in: 2 * S, out: 12 * S })));

    expect(segments[1]).toMatchObject({
      start: 10 * S,
      end: 14_700_000,
      mapping: { in: 2 * S, out: 12 * S, speed: 1 },
    });
  });

  it('does not cut a music clip that ends exactly at the end of the movie', () => {
    const { segments } = run(
      movie([photo('p', 14_700_000)], { music: [music('m', 4_700_000, 10 * S)] }),
    );

    expect(segments[0]?.end).toBe(14_700_000);
  });

  it('cuts a narration clip that runs past the end of the movie', () => {
    const project = movie([photo('p', 5 * S)], { narration: [voice('n', 'p', 4 * S, 3 * S)] });

    const { segments } = run(project);

    expect(segments[0]).toMatchObject({ start: 4 * S, end: 5 * S, mapping: { in: 0, out: 3 * S } });
  });

  it('leaves out a narration clip whose start is not before the end of the movie', () => {
    // A loaded file may anchor a clip at an offset equal to its anchor’s duration.
    const project = movie([photo('p', 5 * S)], { narration: [voice('n', 'p', 5 * S, S)] });

    const { segments } = run(project);

    expect(segments).toEqual([]);
  });

  it('leaves out a narration clip that starts exactly at the end of a movie shortened by a transition', () => {
    // p [0, 3 s) and q [2 s, 4 s): the movie lasts 4 s, and the clip starts at q’s start plus q’s whole duration.
    const project = movie([photo('p', 3 * S), photo('q', 2 * S, S)], {
      narration: [voice('n', 'q', 2 * S, S)],
    });

    const { segments, placed } = run(project);

    expect(placed.movieDuration).toBe(4 * S);
    expect(placed.narrationStarts).toEqual([4 * S]);
    expect(segments).toEqual([]);
  });

  it('keeps the fade-out where the stored clip ends, past the cut (Q1.15)', () => {
    // Stored clip [10 s, 20 s); its 2 s fade-out would start at 18 s, after the movie’s end at 14.7 s.
    const kept = run(onSkeleton(music('m', 10 * S, 10 * S, { fadeOut: 8 * S })));
    const dropped = run(onSkeleton(music('m', 10 * S, 10 * S, { fadeOut: 2 * S })));

    // The 8 s fade-out starts at 12 s, inside the movie, and runs to 20 s; it is not shortened.
    expect(kept.segments[1]?.gain.ramps).toEqual([
      { start: 12 * S, length: 8 * S, direction: 'out', shape: 'linear' },
    ]);
    expect(dropped.segments[1]?.gain.ramps).toEqual([]);
    expect(dropped.segments[1]?.end).toBe(14_700_000);
  });

  it('keeps a fade-out starting one µs before the end of the movie and drops one starting at it', () => {
    // The stored clip is [10 s, 20 s); the movie ends 4 700 000 µs after its start.
    const before = run(onSkeleton(music('m', 10 * S, 10 * S, { fadeOut: 5_300_001 })));
    const at = run(onSkeleton(music('m', 10 * S, 10 * S, { fadeOut: 5_300_000 })));

    expect(before.segments[1]?.gain.ramps).toEqual([
      { start: 14_699_999, length: 5_300_001, direction: 'out', shape: 'linear' },
    ]);
    expect(at.segments[1]?.gain.ramps).toEqual([]);
  });

  it('keeps the fade-in of a cut clip', () => {
    const { segments } = run(onSkeleton(music('m', 14 * S, 5 * S, { fadeIn: 400_000 })));

    expect(segments[1]?.gain.ramps).toEqual([
      { start: 14 * S, length: 400_000, direction: 'in', shape: 'linear' },
    ]);
  });

  describe('beyond Number.MAX_SAFE_INTEGER', () => {
    const maximum = Number.MAX_SAFE_INTEGER;
    // One photo clip as long as a movie can be: the movie lasts Number.MAX_SAFE_INTEGER µs.
    const longMovie = (clips: readonly MusicClip[]): Project =>
      movie([photo('p', maximum)], { music: clips });

    it('cuts a music clip whose end would exceed the limit exactly at the end of the movie', () => {
      const { segments } = run(longMovie([music('m', maximum - 10, maximum)]));

      expect(segments.map((segment) => [segment.start, segment.end])).toEqual([
        [maximum - 10, maximum],
      ]);
    });

    it('does not cut a music clip that ends exactly at the limit', () => {
      const { segments } = run(longMovie([music('m', 10, maximum - 10)]));

      expect(segments[0]?.end).toBe(maximum);
    });

    it('keeps a fade-out that starts before the end of the movie with its exact start and length', () => {
      const { segments } = run(longMovie([music('m', 5, maximum, { fadeOut: 7 })]));

      expect(segments[0]?.gain.ramps).toEqual([
        { start: maximum - 2, length: 7, direction: 'out', shape: 'linear' },
      ]);
    });

    it('keeps a fade-out starting one µs before the end of the movie and drops one starting at it', () => {
      const before = run(longMovie([music('m', 5, maximum, { fadeOut: 6 })]));
      const at = run(longMovie([music('m', 5, maximum, { fadeOut: 5 })]));

      expect(before.segments[0]?.gain.ramps).toEqual([
        { start: maximum - 1, length: 6, direction: 'out', shape: 'linear' },
      ]);
      expect(at.segments[0]?.gain.ramps).toEqual([]);
    });

    it('drops a fade-out that starts after the end of the movie when the clip’s own end exceeds the limit', () => {
      const { segments } = run(longMovie([music('m', maximum - 10, maximum, { fadeOut: 9 })]));

      expect(segments[0]?.gain.ramps).toEqual([]);
    });

    it('keeps a long fade-out whose end lies beyond the limit as a start and a length', () => {
      const { segments } = run(
        longMovie([music('m', maximum - 10, maximum, { fadeOut: maximum - 5 })]),
      );

      expect(segments[0]?.gain.ramps).toEqual([
        { start: maximum - 10 + 5, length: maximum - 5, direction: 'out', shape: 'linear' },
      ]);
    });
  });
});

describe('missing assets and source ranges (D2, D4)', () => {
  it('gives a video clip with a missing asset no segment and no diagnostic of its own', () => {
    const { segments, state } = run(everyField, { missing: ['video-audio'] });

    expect(ids(segments)).not.toContain('video:clip-video');
    expect(state.diagnostics).toEqual([
      { code: 'missing-asset', severity: 'warning', assetId: 'video-audio' },
    ]);
  });

  it('gives two music clips of a missing asset no segment and one diagnostic', () => {
    const project = movie([photo('p', 10 * S)], {
      music: [music('m1', 0, S), music('m2', 2 * S, S)],
    });

    const { segments, state, resolved } = run(project, { missing: ['audio-song'] });

    expect(segments).toEqual([]);
    expect(resolved.filter((id) => id === 'audio-song')).toEqual(['audio-song']);
    expect(state.diagnostics).toEqual([
      { code: 'missing-asset', severity: 'warning', assetId: 'audio-song' },
    ]);
  });

  it('gives a narration clip with a missing asset no segment', () => {
    const { segments, state } = run(everyField, { missing: ['audio-voice'] });

    expect(ids(segments).some((entry) => entry.startsWith('narration'))).toBe(false);
    expect(state.diagnostics).toEqual([
      { code: 'missing-asset', severity: 'warning', assetId: 'audio-voice' },
    ]);
  });

  it('never throws with every asset missing and every preset unknown, and keeps no segment', () => {
    const { segments } = run(everyField, {
      known: () => false,
      missing: ['photo-all', 'video-audio', 'video-silent', 'audio-song', 'audio-voice'],
    });

    expect(segments).toEqual([]);
  });

  it('reports a music clip and a narration clip whose out exceeds the probed duration, music first', () => {
    const project = movie([photo('p', 10 * S)], {
      music: [music('m', 0, 31 * S)],
      narration: [voice('n', 'p', 0, 9 * S)],
    });

    const { segments, state } = run(project);

    expect(state.diagnostics).toEqual([
      { code: 'beyond-source', severity: 'warning', clipId: 'm', sourceDuration: 30 * S },
      { code: 'beyond-source', severity: 'warning', clipId: 'n', sourceDuration: 8 * S },
    ]);
    expect(segments.map((segment) => segment.mapping.out)).toEqual([31 * S, 9 * S]);
  });

  it('does not report a clip whose out equals the probed duration', () => {
    const project = movie([photo('p', 10 * S)], { music: [music('m', 0, 30 * S)] });

    const { state } = run(project);

    expect(state.diagnostics).toEqual([]);
  });

  it('reports a music clip that is left out at the end of the movie, as it does a caption there', () => {
    const project = movie([photo('p', 5 * S)], { music: [music('m', 99 * S, 31 * S)] });

    const { segments, state } = run(project, { missing: ['audio-song'] });

    expect(segments).toEqual([]);
    expect(state.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'missing-asset',
      'beyond-source',
    ]);
  });

  it('lists music diagnostics in track and clip order, then narration', () => {
    const project: Project = {
      ...movie([photo('p', 10 * S)], { narration: [voice('n', 'p', 0, 9 * S)] }),
      music: [
        { id: 'a', volume: 1, clips: [music('a1', 0, 31 * S), music('a2', 2 * S, 32 * S)] },
        { id: 'b', volume: 1, clips: [music('b1', 4 * S, 33 * S)] },
      ],
    };

    const { state } = run(project);

    expect(
      state.diagnostics.map((diagnostic) =>
        diagnostic.code === 'beyond-source' ? diagnostic.clipId : '',
      ),
    ).toEqual(['a1', 'a2', 'b1', 'n']);
  });
});

describe('ducking is not compiled (G7)', () => {
  it('changes nothing when ducking is enabled or its amount differs', () => {
    const off = run({ ...everyField, ducking: { enabled: false, amount: 0.4 } }).segments;

    const on = run({ ...everyField, ducking: { enabled: true, amount: 0.9 } }).segments;

    expect(on).toStrictEqual(off);
  });
});

describe('purity', () => {
  it('does not change a deeply frozen project and returns plain data', () => {
    const frozen = deepFreeze(fixtureProject('v1-every-field'));

    const { segments } = run(frozen);

    expect(JSON.parse(JSON.stringify(segments))).toStrictEqual(segments);
    expect(segments).toHaveLength(5);
  });
});
