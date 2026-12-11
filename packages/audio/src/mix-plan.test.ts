import {
  CURRENT_SCHEMA_VERSION,
  asAssetId,
  asClipId,
  createCompiler,
  gainAt,
  validateProject,
} from '@moviemaker/core';
import type {
  AudioAsset,
  AudioFade,
  EditPlan,
  Fingerprint,
  MusicClip,
  Project,
  VideoAsset,
  VideoClip,
} from '@moviemaker/core';
import { describe, expect, it } from 'vitest';

import { MIX_SAMPLE_RATE, createAudioMixer, createMixFeed } from './index';
import type { PreparedAudio, PreparedAudioSource } from './index';

// ---------------------------------------------------------------------------------------------
// Projects: built with core's public types, compiled by core's compiler
// ---------------------------------------------------------------------------------------------

const S = 1_000_000;
const frameOf = (seconds: number): number => seconds * MIX_SAMPLE_RATE;
const framesOf = (plan: EditPlan): number => Math.ceil((plan.duration * 6) / 125);

const fingerprintOf = (digit: string): Fingerprint => `fp1-1000-${digit.repeat(64)}`;
const FP_A = fingerprintOf('a');
const FP_B = fingerprintOf('b');
const FP_C = fingerprintOf('c');
const FP_SONG = fingerprintOf('d');

const ASSET_FINGERPRINTS = {
  'video-a': FP_A,
  'video-b': FP_B,
  'video-c': FP_C,
} as const;

function videoAsset(id: keyof typeof ASSET_FINGERPRINTS): VideoAsset {
  return {
    id: asAssetId(id),
    kind: 'video',
    fingerprint: ASSET_FINGERPRINTS[id],
    fileName: `${id}.mp4`,
    locations: {},
    metadata: {
      mimeType: 'video/mp4',
      duration: 10 * S,
      width: 1920,
      height: 1080,
      rotation: 0,
      videoCodec: 'avc1.64001f',
      audio: { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 },
    },
  };
}

function songAsset(): AudioAsset {
  return {
    id: asAssetId('song'),
    kind: 'audio',
    fingerprint: FP_SONG,
    fileName: 'song.m4a',
    locations: {},
    metadata: {
      mimeType: 'audio/mp4',
      duration: 30 * S,
      codec: 'mp4a.40.2',
      sampleRate: 48_000,
      channels: 2,
    },
  };
}

interface VideoClipSpec {
  readonly id: string;
  readonly asset: keyof typeof ASSET_FINGERPRINTS;
  readonly in?: number;
  readonly out: number;
  readonly speed?: number;
  readonly volume?: number;
  readonly fadeIn?: AudioFade;
  readonly fadeOut?: AudioFade;
  readonly transition?: number;
  readonly audio?: boolean;
}

function videoClip(spec: VideoClipSpec): VideoClip {
  return {
    kind: 'video',
    id: asClipId(spec.id),
    assetId: asAssetId(spec.asset),
    in: spec.in ?? 0,
    out: spec.out,
    speed: spec.speed ?? 1,
    pitch: 'preserve',
    audioEnabled: spec.audio ?? true,
    volume: spec.volume ?? 1,
    audioFadeIn: spec.fadeIn ?? 'none',
    audioFadeOut: spec.fadeOut ?? 'none',
    rotation: 0,
    effects: [],
    ...(spec.transition === undefined
      ? {}
      : { transitionIn: { id: 'transition.blend.crossfade@1', duration: spec.transition } }),
  };
}

interface MusicClipSpec {
  readonly id: string;
  readonly start: number;
  readonly in?: number;
  readonly out: number;
  readonly fadeIn?: number;
  readonly fadeOut?: number;
  readonly volume?: number;
}

function musicClip(spec: MusicClipSpec): MusicClip {
  return {
    id: asClipId(spec.id),
    assetId: asAssetId('song'),
    start: spec.start,
    in: spec.in ?? 0,
    out: spec.out,
    fadeIn: spec.fadeIn ?? 0,
    fadeOut: spec.fadeOut ?? 0,
    volume: spec.volume ?? 1,
  };
}

function projectOf(
  sequence: readonly VideoClip[],
  music: readonly MusicClip[] = [],
  trackVolume = 1,
): Project {
  const assets = [videoAsset('video-a'), videoAsset('video-b'), videoAsset('video-c'), songAsset()];
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: 'project-1',
    name: 'Mix plan',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
    sequence,
    captions: [],
    music: [{ id: 'track-1', volume: trackVolume, clips: music }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: false, amount: 0.5 },
  };
}

const compile = createCompiler({
  resolveAsset: (asset) => ({ variant: 'original', source: `asset:${asset.id}` }),
  isKnownPreset: () => true,
});

// ---------------------------------------------------------------------------------------------
// Tracks: the prepared audio of each fingerprint, computed
// ---------------------------------------------------------------------------------------------

interface Track {
  /** The frames the prepared file holds; frames at or past it read as 0. */
  readonly frames: number;
  value(frame: number, channel: number): number;
}
type Tracks = Readonly<Record<Fingerprint, Track>>;

const LONG = frameOf(30);

function seededValue(seed: number, frame: number, channel: number): number {
  let hash = Math.imul(seed ^ 0x811c9dc5, 0x01000193);
  hash = Math.imul(hash ^ frame, 0x9e3779b1);
  hash = Math.imul(hash ^ (channel + 1), 0xc2b2ae35);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x2c1b3c6d);
  hash ^= hash >>> 13;
  return Math.fround((hash >>> 0) / 4_294_967_296 - 0.5);
}

function seededTrack(seed: number, frames = LONG): Track {
  return { frames, value: (frame, channel) => seededValue(seed, frame, channel) };
}

function constantTrack(value: number, frames = LONG): Track {
  return { frames, value: () => Math.fround(value) };
}

/** Chosen samples, keyed `frame:channel`, over another track. */
function withValues(track: Track, chosen: Readonly<Record<string, number>>): Track {
  return {
    frames: track.frames,
    value: (frame, channel) => chosen[`${frame}:${channel}`] ?? track.value(frame, channel),
  };
}

function sampleOf(track: Track, frame: number, channel: number): number {
  return frame < track.frames ? track.value(frame, channel) : 0;
}

function trackOf(tracks: Tracks, fingerprint: Fingerprint): Track {
  const track = tracks[fingerprint];
  if (track === undefined) throw new Error(`no track for ${fingerprint}`);
  return track;
}

function preparedSource(tracks: Tracks): {
  readonly source: PreparedAudioSource;
  readonly opens: Fingerprint[];
} {
  const opens: Fingerprint[] = [];
  const source: PreparedAudioSource = {
    open(fingerprint) {
      opens.push(fingerprint);
      const track = tracks[fingerprint];
      if (track === undefined) {
        const failure = { code: 'not-prepared', message: `no track for ${fingerprint}` } as const;
        return Promise.resolve({ ok: false, failure });
      }
      const prepared: PreparedAudio = {
        sampleRate: 48_000,
        channels: 2,
        frames: track.frames,
        read(start, into) {
          const count = into.length / 2;
          for (let n = 0; n < count; n += 1) {
            into[2 * n] = sampleOf(track, start + n, 0);
            into[2 * n + 1] = sampleOf(track, start + n, 1);
          }
          return Promise.resolve({
            ok: true,
            value: Math.max(0, Math.min(count, track.frames - start)),
          });
        },
        close() {},
      };
      return Promise.resolve({ ok: true, value: prepared });
    },
  };
  return { source, opens };
}

// ---------------------------------------------------------------------------------------------
// Rendering through the feed and the mixer, and the oracle
// ---------------------------------------------------------------------------------------------

interface Rendering {
  readonly bus: Float32Array;
  readonly opens: readonly Fingerprint[];
}

/** Fills `fill` frames at a time and mixes `mix` frames at a time within each fill. */
async function render(
  plan: EditPlan,
  tracks: Tracks,
  frames: number,
  steps: { readonly fill: number; readonly mix: number } = { fill: frames, mix: frames },
): Promise<Rendering> {
  const { source, opens } = preparedSource(tracks);
  const feed = createMixFeed(source);
  const mixer = createAudioMixer();
  const bus = new Float32Array(2 * frames);
  for (let fillStart = 0; fillStart < frames; fillStart += steps.fill) {
    const fillEnd = Math.min(fillStart + steps.fill, frames);
    const filled = await feed.fill(plan, fillStart, fillEnd - fillStart);
    expect(filled).toEqual({ aborted: false, issues: [] });
    for (let mixStart = fillStart; mixStart < fillEnd; mixStart += steps.mix) {
      const count = Math.min(steps.mix, fillEnd - mixStart);
      const into = bus.subarray(2 * mixStart, 2 * (mixStart + count));
      const missing = mixer.mix(plan, mixStart, count, into, feed);
      expect(missing).toBe(0);
    }
  }
  feed.close();
  return { bus, opens };
}

/** The rules of the bus restated with integer arithmetic on the small times of these plans. */
function oracle(plan: EditPlan, tracks: Tracks, frames: number): Float32Array {
  const rows = plan.audio.map((segment) => ({
    segment,
    track: trackOf(tracks, segment.fingerprint),
    silent: segment.mapping.speed !== 1,
    first: Math.floor((6 * segment.start + 124) / 125),
    end: Math.floor((6 * segment.end + 124) / 125),
    shift: Math.floor((12 * (segment.mapping.in - segment.start) + 125) / 250),
    sourceFirst: Math.floor((12 * segment.mapping.in + 125) / 250),
    sourceEnd: Math.floor((12 * segment.mapping.out + 125) / 250),
  }));
  const bus = new Float32Array(2 * frames);
  for (let k = 0; k < frames; k += 1) {
    const time = Math.floor((125 * k + 3) / 6);
    let left = 0;
    let right = 0;
    for (const row of rows) {
      if (row.silent || k < row.first || k >= row.end) continue;
      const source = k + row.shift;
      if (source < row.sourceFirst || source >= row.sourceEnd) continue;
      const gain = gainAt(row.segment.gain, time);
      const sampleLeft = sampleOf(row.track, source, 0);
      const sampleRight = sampleOf(row.track, source, 1);
      if (Number.isFinite(sampleLeft)) left += gain * sampleLeft;
      if (Number.isFinite(sampleRight)) right += gain * sampleRight;
    }
    bus[2 * k] = left > 1 ? 1 : left < -1 ? -1 : left;
    bus[2 * k + 1] = right > 1 ? 1 : right < -1 ? -1 : right;
  }
  return bus;
}

/** The first frames, at most 20, where the two differ bit for bit. */
function differingFrames(actual: Float32Array, expected: Float32Array): number[] {
  const frames: number[] = [];
  const length = Math.max(actual.length, expected.length);
  for (let i = 0; i < length && frames.length < 20; i += 1) {
    if (!Object.is(actual[i], expected[i])) frames.push(Math.floor(i / 2));
  }
  return frames;
}

/** The frames in [from, to) where `check` says the bus is wrong on either channel. */
function framesWhere(
  bus: Float32Array,
  from: number,
  to: number,
  wrong: (left: number, right: number, frame: number) => boolean,
): number[] {
  const frames: number[] = [];
  for (let k = from; k < to && frames.length < 20; k += 1) {
    if (wrong(bus[2 * k]!, bus[2 * k + 1]!, k)) frames.push(k);
  }
  return frames;
}

const pair = (bus: Float32Array, frame: number): number[] => [bus[2 * frame]!, bus[2 * frame + 1]!];

// ---------------------------------------------------------------------------------------------
// Scenarios
// ---------------------------------------------------------------------------------------------

interface Scenario {
  readonly project: Project;
  readonly plan: EditPlan;
  readonly tracks: Tracks;
  readonly frames: number;
}

function scenario(project: Project, tracks: Tracks): Scenario {
  const plan = compile(project, 'export');
  return { project, plan, tracks, frames: framesOf(plan) };
}

// Odd microseconds in the starts, so the rounding of frames and source positions is exercised.
const FULL = scenario(
  projectOf(
    [
      videoClip({ id: 'a', asset: 'video-a', in: S, out: 5 * S + 777, fadeIn: 'fast' }),
      videoClip({
        id: 'b',
        asset: 'video-b',
        in: 2 * S,
        out: 6 * S,
        volume: 1.5,
        transition: S,
        fadeOut: 'medium',
      }),
      videoClip({ id: 'c', asset: 'video-c', out: 4 * S, speed: 2 }),
    ],
    [
      musicClip({
        id: 'm',
        start: 1_000_333,
        in: 5_000_111,
        out: 12_000_111,
        fadeIn: S,
        fadeOut: 2 * S,
        volume: 0.8,
      }),
    ],
    0.5,
  ),
  {
    [FP_A]: seededTrack(1),
    [FP_B]: seededTrack(2),
    [FP_C]: seededTrack(3),
    [FP_SONG]: seededTrack(4),
  },
);

const VOLUMES = (value: number): Scenario =>
  scenario(
    projectOf([
      videoClip({ id: 'v0', asset: 'video-a', out: 2 * S, volume: 0 }),
      videoClip({ id: 'v1', asset: 'video-a', out: 2 * S, volume: 1 }),
      videoClip({ id: 'v2', asset: 'video-a', out: 2 * S, volume: 2 }),
    ]),
    { [FP_A]: constantTrack(value) },
  );

const CROSSFADE = (outgoing: number, incoming: number): Scenario =>
  scenario(
    projectOf([
      videoClip({ id: 'a', asset: 'video-a', out: 4 * S }),
      videoClip({ id: 'b', asset: 'video-b', out: 4 * S, transition: S }),
    ]),
    { [FP_A]: constantTrack(outgoing), [FP_B]: constantTrack(incoming) },
  );

const VIDEO_FADES = scenario(
  projectOf([
    videoClip({ id: 'a', asset: 'video-a', out: 4 * S, fadeIn: 'fast', fadeOut: 'medium' }),
  ]),
  { [FP_A]: constantTrack(0.5) },
);

const MUSIC_FADES = scenario(
  projectOf(
    [videoClip({ id: 'a', asset: 'video-a', out: 4 * S, audio: false })],
    [musicClip({ id: 'm', start: 0, out: 4 * S, fadeIn: S, fadeOut: S })],
  ),
  { [FP_SONG]: constantTrack(0.5) },
);

const SPEED_TWO = scenario(
  projectOf(
    [videoClip({ id: 'c', asset: 'video-c', out: 8 * S, speed: 2 })],
    [musicClip({ id: 'm', start: 0, out: 4 * S })],
  ),
  { [FP_C]: constantTrack(0.9), [FP_SONG]: constantTrack(0.25) },
);

const EMBEDDED_PAST_END = scenario(
  projectOf([videoClip({ id: 'a', asset: 'video-a', in: S, out: 5 * S })]),
  { [FP_A]: seededTrack(5, frameOf(3.5)) },
);

const MUSIC_PAST_END = scenario(
  projectOf(
    [videoClip({ id: 'a', asset: 'video-a', out: 4 * S, audio: false })],
    [musicClip({ id: 'm', start: 0, out: 4 * S })],
  ),
  { [FP_SONG]: seededTrack(6, frameOf(1)) },
);

const NON_FINITE = scenario(
  projectOf([
    videoClip({ id: 'a', asset: 'video-a', out: 2 * S, volume: 2 }),
    videoClip({ id: 'b', asset: 'video-b', out: 2 * S, volume: 0 }),
  ]),
  {
    [FP_A]: withValues(seededTrack(7), {
      '100:0': Number.NaN,
      '101:1': Number.POSITIVE_INFINITY,
      '102:0': Number.NEGATIVE_INFINITY,
    }),
    [FP_B]: withValues(seededTrack(8), {
      '5:0': Number.POSITIVE_INFINITY,
      '6:1': Number.NaN,
      '7:0': Number.NEGATIVE_INFINITY,
    }),
  },
);

const SCENARIOS: readonly (readonly [string, Scenario])[] = [
  ['embedded audio, music, a crossfade, fades, volume 1.5, and a speed 2 clip', FULL],
  ['volumes 0, 1, and 2', VOLUMES(0.25)],
  ['a crossfade of two clips', CROSSFADE(0.5, 0.25)],
  ['fades of embedded audio', VIDEO_FADES],
  ['fades of music', MUSIC_FADES],
  ['a speed 2 clip under music', SPEED_TWO],
  ['embedded audio past the prepared end', EMBEDDED_PAST_END],
  ['music past the prepared end', MUSIC_PAST_END],
  ['non-finite source samples', NON_FINITE],
];

// ---------------------------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------------------------

describe('the plans of these tests', () => {
  it.each(SCENARIOS)('%s: the project is valid and compiles with no diagnostic', (_label, one) => {
    expect([validateProject(one.project), one.plan.diagnostics]).toEqual([[], []]);
  });

  it('has the audio segments the compiler gives: three video clips then music, the third at speed 2', () => {
    const shape = FULL.plan.audio.map((segment) => [
      segment.kind,
      segment.start,
      segment.end,
      segment.mapping.speed,
      segment.gain.level,
    ]);

    expect(shape).toEqual([
      ['video', 0, 4_000_777, 1, 1],
      ['video', 3_000_777, 7_000_777, 1, 1.5],
      ['video', 7_000_777, 9_000_777, 2, 1],
      ['music', 1_000_333, 8_000_333, 1, 0.4],
    ]);
  });
});

describe('createAudioMixer over a compiled plan and createMixFeed: the bus against the rules', () => {
  it.each(SCENARIOS)(
    '%s: equals the oracle bit for bit, in one fill and one call',
    async (_label, one) => {
      const { bus } = await render(one.plan, one.tracks, one.frames);

      expect(differingFrames(bus, oracle(one.plan, one.tracks, one.frames))).toEqual([]);
    },
  );

  it('gives the same samples in other chunks, with fills of other sizes than the calls (MX5)', async () => {
    const whole = await render(FULL.plan, FULL.tracks, FULL.frames);
    const results = await Promise.all(
      [
        { fill: 48_000, mix: 4096 },
        { fill: 50_000, mix: 128 },
        { fill: 128, mix: 128 },
        { fill: 100_000, mix: 7919 },
      ].map(async (steps) => {
        const chunked = await render(FULL.plan, FULL.tracks, FULL.frames, steps);
        return [steps, differingFrames(chunked.bus, whole.bus)] as const;
      }),
    );

    expect(results.map(([, differing]) => differing)).toEqual([[], [], [], []]);
  }, 60_000);

  it('keeps every sample of the mixed movie in [-1, 1] and finite', async () => {
    const { bus } = await render(FULL.plan, FULL.tracks, FULL.frames);

    const outside = framesWhere(
      bus,
      0,
      FULL.frames,
      (left, right) => !(Math.abs(left) <= 1 && Math.abs(right) <= 1),
    );

    expect(outside).toEqual([]);
  });

  it('is silent only under the speed 2 clip after the music ends, and nearly nowhere before', async () => {
    const { bus } = await render(FULL.plan, FULL.tracks, FULL.frames);
    const silentAt = (left: number, right: number) => left === 0 && right === 0;
    const musicEnd = frameOf(8);

    const silentBefore = framesWhere(bus, 0, musicEnd, silentAt);
    const soundAfter = framesWhere(
      bus,
      musicEnd + 100,
      FULL.frames,
      (left, right) => !silentAt(left, right),
    );

    expect([silentBefore.length < 20, soundAfter]).toEqual([true, []]);
  });
});

describe('volumes 0, 1, and 2 of embedded audio', () => {
  it('plays 0, the sample, and twice the sample in the middle of each 2 s clip', async () => {
    const one = VOLUMES(0.25);

    const quiet = await render(one.plan, one.tracks, frameOf(6));

    expect([frameOf(1), frameOf(3), frameOf(5)].map((frame) => pair(quiet.bus, frame))).toEqual([
      [0, 0],
      [0.25, 0.25],
      [0.5, 0.5],
    ]);
  });

  it('clips volume 2 over a loud track at 1 and leaves volume 1 at the sample', async () => {
    const one = VOLUMES(0.6);

    const loud = await render(one.plan, one.tracks, frameOf(6));

    expect([frameOf(3), frameOf(5)].map((frame) => pair(loud.bus, frame))).toEqual([
      [Math.fround(0.6), Math.fround(0.6)],
      [1, 1],
    ]);
  });
});

describe('the equal-power crossfade between two clips’ embedded audio', () => {
  const FRAMES = frameOf(7);

  it('plays the outgoing clip at gain 1 at the start of the transition and cos(π/4) at its middle', async () => {
    const one = CROSSFADE(0.5, 0);

    const { bus } = await render(one.plan, one.tracks, FRAMES);

    expect(
      [frameOf(2.5), frameOf(3), frameOf(3.5), frameOf(4)].map((frame) => bus[2 * frame]),
    ).toEqual([0.5, 0.5, Math.fround(0.5 * Math.cos(Math.PI / 4)), 0]);
  });

  it('plays the incoming clip at gain 0 at the start of the transition, sin(π/4) at its middle, and 1 at its end', async () => {
    const one = CROSSFADE(0, 0.5);

    const { bus } = await render(one.plan, one.tracks, FRAMES);

    expect(
      [frameOf(2.5), frameOf(3), frameOf(3.5), frameOf(4)].map((frame) => bus[2 * frame]),
    ).toEqual([0, 0, Math.fround(0.5 * Math.sin(Math.PI / 4)), 0.5]);
  });

  it('keeps the power constant over the whole transition: the squares of the two gains sum to 1', async () => {
    const outgoing = CROSSFADE(1, 0);
    const incoming = CROSSFADE(0, 1);

    const out = await render(outgoing.plan, outgoing.tracks, FRAMES);
    const into = await render(incoming.plan, incoming.tracks, FRAMES);

    const off = framesWhere(
      out.bus,
      frameOf(3),
      frameOf(4),
      (left, _right, frame) => Math.abs(left ** 2 + into.bus[2 * frame]! ** 2 - 1) > 1e-6,
    );
    expect(off).toEqual([]);
  });

  it('keeps each clip’s sound out of the other’s interval: the outgoing is 0 from 4 s, the incoming 0 before 3 s', async () => {
    const outgoing = CROSSFADE(0.5, 0);
    const incoming = CROSSFADE(0, 0.5);

    const out = await render(outgoing.plan, outgoing.tracks, FRAMES);
    const into = await render(incoming.plan, incoming.tracks, FRAMES);

    expect([
      framesWhere(out.bus, frameOf(4), FRAMES, (left, right) => left !== 0 || right !== 0),
      framesWhere(into.bus, 0, frameOf(3), (left, right) => left !== 0 || right !== 0),
    ]).toEqual([[], []]);
  });
});

describe('fades', () => {
  it('ramps embedded audio linearly in a 0.5 s fade-in and a 1 s fade-out over a track of 0.5', async () => {
    const { bus } = await render(VIDEO_FADES.plan, VIDEO_FADES.tracks, VIDEO_FADES.frames);

    const at = [0, 6000, 12_000, 24_000, 96_000, 144_000, 168_000].map((frame) => bus[2 * frame]);

    expect(at).toEqual([0, 0.125, 0.25, 0.5, 0.5, 0.5, 0.25]);
  });

  it('ends the fade-out at 0: the last frame holds almost nothing', async () => {
    const { bus } = await render(VIDEO_FADES.plan, VIDEO_FADES.tracks, VIDEO_FADES.frames);

    const last = pair(bus, VIDEO_FADES.frames - 1);

    expect(last.map((sample) => sample >= 0 && sample < 1e-4)).toEqual([true, true]);
  });

  it('ramps music linearly over its 1 s fade-in and 1 s fade-out', async () => {
    const { bus } = await render(MUSIC_FADES.plan, MUSIC_FADES.tracks, MUSIC_FADES.frames);

    const at = [0, 24_000, 48_000, 96_000, 144_000, 168_000].map((frame) => bus[2 * frame]);

    expect(at).toEqual([0, 0.25, 0.5, 0.5, 0.5, 0.25]);
  });
});

describe('a segment at a speed other than 1 (MX3)', () => {
  it('plays silence and is never opened: the bus is the music alone, 0.25 on every frame', async () => {
    const { bus, opens } = await render(SPEED_TWO.plan, SPEED_TWO.tracks, SPEED_TWO.frames);

    const off = framesWhere(
      bus,
      0,
      SPEED_TWO.frames,
      (left, right) => left !== 0.25 || right !== 0.25,
    );

    expect([SPEED_TWO.plan.audio.map((segment) => segment.mapping.speed), off, opens]).toEqual([
      [2, 1],
      [],
      [FP_SONG],
    ]);
  });
});

describe('source times past the end of the prepared audio (MX4)', () => {
  it('plays embedded audio from 1 s of the source, then silence from the prepared end at 3.5 s', async () => {
    const { bus } = await render(
      EMBEDDED_PAST_END.plan,
      EMBEDDED_PAST_END.tracks,
      EMBEDDED_PAST_END.frames,
    );
    const track = trackOf(EMBEDDED_PAST_END.tracks, FP_A);
    const preparedEnd = frameOf(3.5) - frameOf(1);

    const wrongBefore = framesWhere(
      bus,
      0,
      preparedEnd,
      (left, right, frame) =>
        !Object.is(left, track.value(frame + frameOf(1), 0)) ||
        !Object.is(right, track.value(frame + frameOf(1), 1)),
    );
    const wrongAfter = framesWhere(
      bus,
      preparedEnd,
      EMBEDDED_PAST_END.frames,
      (left, right) => !Object.is(left, 0) || !Object.is(right, 0),
    );

    expect([EMBEDDED_PAST_END.frames, wrongBefore, wrongAfter]).toEqual([frameOf(4), [], []]);
  });

  it('plays music from its start, then silence after the 1 s the prepared file holds', async () => {
    const { bus } = await render(MUSIC_PAST_END.plan, MUSIC_PAST_END.tracks, MUSIC_PAST_END.frames);
    const track = trackOf(MUSIC_PAST_END.tracks, FP_SONG);

    const wrongBefore = framesWhere(
      bus,
      0,
      frameOf(1),
      (left, right, frame) =>
        !Object.is(left, track.value(frame, 0)) || !Object.is(right, track.value(frame, 1)),
    );
    const wrongAfter = framesWhere(
      bus,
      frameOf(1),
      MUSIC_PAST_END.frames,
      (left, right) => !Object.is(left, 0) || !Object.is(right, 0),
    );

    expect([wrongBefore, wrongAfter]).toEqual([[], []]);
  });
});

describe('non-finite source samples (NF1)', () => {
  it('never put a NaN or an infinity on the bus, whatever the volume', async () => {
    const { bus } = await render(NON_FINITE.plan, NON_FINITE.tracks, NON_FINITE.frames);

    const nonFinite = framesWhere(
      bus,
      0,
      NON_FINITE.frames,
      (left, right) => !Number.isFinite(left) || !Number.isFinite(right),
    );

    expect(nonFinite).toEqual([]);
  });

  it('read them as 0 at volume 2 and at volume 0, and leave the neighbouring samples alone', async () => {
    const { bus } = await render(NON_FINITE.plan, NON_FINITE.tracks, NON_FINITE.frames);
    const track = trackOf(NON_FINITE.tracks, FP_A);
    const second = frameOf(2);

    expect({
      volumeTwo: [bus[200], bus[203], bus[204]].map((sample) => Object.is(sample, 0)),
      neighbour: [bus[201], bus[202]],
      volumeZero: [bus[2 * (second + 5)], bus[2 * (second + 6) + 1], bus[2 * (second + 7)]].map(
        (sample) => Object.is(sample, 0),
      ),
    }).toEqual({
      volumeTwo: [true, true, true],
      neighbour: [Math.fround(2 * track.value(100, 1)), Math.fround(2 * track.value(101, 0))],
      volumeZero: [true, true, true],
    });
  });
});
