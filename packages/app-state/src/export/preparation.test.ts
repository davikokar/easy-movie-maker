import type { PreparedAudio, PreparedAudioResult } from '@moviemaker/audio';
import { asAssetId, asClipId, createCompiler } from '@moviemaker/core';
import type {
  Asset,
  AssetId,
  AudioAsset,
  AudioSegment,
  EditPlan,
  Fingerprint,
  PhotoAsset,
  Project,
  VideoAsset,
  VisualClip,
} from '@moviemaker/core';
import type { JobPriority, ProbedAsset } from '@moviemaker/media';
import { describe, expect, it } from 'vitest';

import type { MediaJob, MediaJobAnswer, MediaJobOptions, MediaJobs } from '../session/media-jobs';
import {
  listProblems,
  soundsToPrepare,
  startAssetCheck,
  startSoundPreparation,
} from './preparation';
import type { AssetResolver, SoundProgress } from './preparation';

const S = 1_000_000;

const fp = (letter: string): Fingerprint => `fp1-1000-${letter.repeat(64)}`;

async function flush(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

function deferred<T>(): { readonly promise: Promise<T>; resolve(value: T): void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

// ---- The project and its plan ----

const AUDIO_STREAM = { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 };

function photo(id: string, letter: string, location: string | undefined): PhotoAsset {
  return {
    id: asAssetId(id),
    fingerprint: fp(letter),
    fileName: `${id}.jpg`,
    locations: location === undefined ? { macos: `/media/${id}.jpg` } : { windows: location },
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

function video(id: string, letter: string): VideoAsset {
  return {
    id: asAssetId(id),
    fingerprint: fp(letter),
    fileName: `${id}.mp4`,
    locations: { windows: `C:\\media\\${id}.mp4` },
    kind: 'video',
    metadata: {
      mimeType: 'video/mp4',
      duration: 10 * S,
      width: 1920,
      height: 1080,
      rotation: 0,
      videoCodec: 'avc1.640028',
      audio: AUDIO_STREAM,
    },
  };
}

function song(id: string, letter: string): AudioAsset {
  return {
    id: asAssetId(id),
    fingerprint: fp(letter),
    fileName: `${id}.m4a`,
    locations: { windows: `C:\\media\\${id}.m4a` },
    kind: 'audio',
    metadata: { mimeType: 'audio/mp4', duration: 60 * S, ...AUDIO_STREAM },
  };
}

const PHOTO_A = photo('photo-a', 'a', 'C:\\media\\photo-a.jpg');
const PHOTO_B = photo('photo-b', 'b', 'C:\\media\\photo-b.jpg');
const PHOTO_X = photo('photo-x', 'x', undefined);
const PHOTO_UNUSED = photo('photo-unused', 'u', 'C:\\media\\photo-unused.jpg');
const VIDEO_V = video('video-v', 'v');
const SONG_M = song('song-m', 'm');

function photoClip(id: string, asset: Asset, extra: Partial<VisualClip> = {}): VisualClip {
  return {
    kind: 'photo',
    id: asClipId(id),
    assetId: asset.id,
    duration: 4 * S,
    rotation: 0,
    effects: [],
    ...extra,
  } as VisualClip;
}

function videoClip(id: string, asset: Asset, speed = 1): VisualClip {
  return {
    kind: 'video',
    id: asClipId(id),
    assetId: asset.id,
    in: 0,
    out: 4 * S,
    speed,
    pitch: 'preserve',
    audioEnabled: true,
    volume: 1,
    audioFadeIn: 'none',
    audioFadeOut: 'none',
    rotation: 0,
    effects: [],
  };
}

function projectOf(
  assets: readonly Asset[],
  sequence: readonly VisualClip[],
  extra: Partial<Project> = {},
): Project {
  return {
    schemaVersion: 1,
    id: 'project-preparation-tests',
    name: 'Preparation tests',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])) as Record<AssetId, Asset>,
    sequence,
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
    ...extra,
  };
}

const resolveAsset: AssetResolver = (asset) => {
  const source = asset.locations.windows;
  return source === undefined ? undefined : { variant: 'original', source };
};

const compile = createCompiler({ resolveAsset, isKnownPreset: () => true });

const musicClip = {
  id: asClipId('song-clip'),
  assetId: SONG_M.id,
  in: 0,
  out: 3 * S,
  fadeIn: 0,
  fadeOut: 0,
  volume: 1,
  start: 0,
};

// Two photos, a video, and a song; photo A is used twice.
const MIXED = projectOf(
  [PHOTO_A, PHOTO_B, VIDEO_V, SONG_M, PHOTO_UNUSED],
  [
    photoClip('clip-1', PHOTO_A),
    videoClip('clip-2', VIDEO_V),
    photoClip('clip-3', PHOTO_A),
    photoClip('clip-4', PHOTO_B),
  ],
  { music: [{ id: 'music-1', volume: 1, clips: [musicClip] }] },
);

function planOf(project: Project): EditPlan {
  return compile(project, 'export');
}

function segment(fingerprint: Fingerprint, index: number, speed = 1): AudioSegment {
  return {
    kind: 'music',
    clipId: asClipId(`audio-${index}`),
    assetId: asAssetId(`asset-${fingerprint.slice(-1)}`),
    fingerprint,
    start: 0,
    end: S,
    mapping: { in: 0, out: S * speed, speed },
    pitch: 'preserve',
    gain: { level: 1, ramps: [] },
  };
}

function soundPlan(...segments: readonly AudioSegment[]): EditPlan {
  return {
    mode: 'export',
    duration: S,
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    visual: [],
    audio: segments,
    diagnostics: [],
  };
}

// ---- Fake jobs and sounds ----

interface FakeProbe {
  readonly location: string;
  readonly priority: JobPriority | undefined;
  cancelled: boolean;
  settle(answer: MediaJobAnswer<'probe'>): void;
}

interface FakePrepare {
  readonly fingerprint: Fingerprint;
  readonly priority: JobPriority | undefined;
  cancelled: boolean;
  settle(answer: MediaJobAnswer<'prepared-audio'>): void;
  progress(fraction: number): void;
}

interface FakeSound extends PreparedAudio {
  readonly closes: number;
  readonly reads: number;
}

type OpenBehaviour = 'open' | 'held' | 'not-prepared' | 'throws' | 'rejects';

function createWorld(
  options: {
    readonly known?: Readonly<Record<string, string>>;
    readonly probeThrows?: boolean;
    readonly probeCancelThrowsAt?: number;
    readonly prepareThrows?: boolean;
    readonly behaviour?: (fingerprint: Fingerprint) => OpenBehaviour;
    readonly closeThrows?: boolean;
  } = {},
) {
  const log: string[] = [];
  const probes: FakeProbe[] = [];
  const prepares: FakePrepare[] = [];
  const opens: Array<{
    readonly fingerprint: Fingerprint;
    readonly signal: AbortSignal | undefined;
    settle(result: PreparedAudioResult<PreparedAudio>): void;
  }> = [];
  const sounds: Array<{ readonly fingerprint: Fingerprint; readonly sound: FakeSound }> = [];
  const raised: unknown[] = [];

  const jobs: Pick<MediaJobs, 'probe' | 'location' | 'prepareAudio'> = {
    location: (fingerprint) => options.known?.[fingerprint],
    probe(location, jobOptions?: MediaJobOptions): MediaJob<'probe'> {
      log.push(`probe ${location}`);
      if (options.probeThrows === true) throw new Error('probe port broke');
      const answer = deferred<MediaJobAnswer<'probe'>>();
      const entry: FakeProbe = {
        location,
        priority: jobOptions?.priority,
        cancelled: false,
        settle: answer.resolve,
      };
      const index = probes.push(entry) - 1;
      return {
        outcome: answer.promise,
        cancel() {
          entry.cancelled = true;
          if (options.probeCancelThrowsAt === index) throw new Error('probe cancel broke');
        },
      };
    },
    prepareAudio(fingerprint, jobOptions?: MediaJobOptions): MediaJob<'prepared-audio'> {
      log.push(`prepare ${fingerprint.slice(-1)}`);
      if (options.prepareThrows === true) throw new Error('job port broke');
      const answer = deferred<MediaJobAnswer<'prepared-audio'>>();
      const entry: FakePrepare = {
        fingerprint,
        priority: jobOptions?.priority,
        cancelled: false,
        settle: answer.resolve,
        progress: (fraction) => jobOptions?.onProgress?.(fraction),
      };
      prepares.push(entry);
      return {
        outcome: answer.promise,
        cancel() {
          entry.cancelled = true;
        },
      };
    },
  };

  function makeSound(fingerprint: Fingerprint): PreparedAudio {
    const state = { closes: 0, reads: 0 };
    const sound: FakeSound = {
      sampleRate: 48_000,
      channels: 2,
      frames: 48_000,
      read: () => {
        state.reads += 1;
        return Promise.resolve({ ok: true, value: 0 });
      },
      close: () => {
        state.closes += 1;
        if (options.closeThrows === true) throw new Error('close broke');
      },
      get closes() {
        return state.closes;
      },
      get reads() {
        return state.reads;
      },
    };
    sounds.push({ fingerprint, sound });
    return sound;
  }

  const soundSource = {
    open(
      fingerprint: Fingerprint,
      openOptions?: { readonly signal?: AbortSignal },
    ): Promise<PreparedAudioResult<PreparedAudio>> {
      log.push(`open ${fingerprint.slice(-1)}`);
      const behaviour = options.behaviour?.(fingerprint) ?? 'open';
      if (behaviour === 'throws') throw new Error('source broke');
      if (behaviour === 'rejects') return Promise.reject(new Error('source rejected'));
      if (behaviour === 'not-prepared') {
        return Promise.resolve({
          ok: false,
          failure: { code: 'not-prepared', message: 'no file' },
        });
      }
      if (behaviour === 'held') {
        const answer = deferred<PreparedAudioResult<PreparedAudio>>();
        opens.push({
          fingerprint,
          signal: openOptions?.signal,
          settle: answer.resolve,
        });
        return answer.promise;
      }
      return Promise.resolve({ ok: true, value: makeSound(fingerprint) });
    },
  };

  return {
    log,
    probes,
    prepares,
    opens,
    sounds,
    raised,
    jobs,
    soundSource,
    makeSound,
  };
}

type World = ReturnType<typeof createWorld>;

function probed(fingerprint: Fingerprint): MediaJobAnswer<'probe'> {
  const value: ProbedAsset = {
    fingerprint,
    size: 1000,
    media: { kind: 'photo', metadata: PHOTO_A.metadata },
    diagnostics: [],
  };
  return { status: 'done', output: { ok: true, value } };
}

const PREPARED: MediaJobAnswer<'prepared-audio'> = {
  status: 'done',
  output: { audio: 'prepared', location: 'opfs:cache/pcm1-x', frames: 48_000, cached: false },
};
const NO_SOUND: MediaJobAnswer<'prepared-audio'> = { status: 'done', output: { audio: 'none' } };
const JOB_FAILED: MediaJobAnswer<'prepared-audio'> = {
  status: 'failed',
  code: 'source-unavailable',
  message: 'gone',
};

function checkOf(world: World, project: Project, plan: EditPlan = planOf(project)) {
  return startAssetCheck({ jobs: world.jobs, plan, assets: project.assets, resolveAsset });
}

function soundsOf(
  world: World,
  plan: EditPlan,
  extra: {
    readonly unreadable?: ReadonlySet<Fingerprint>;
    readonly acceptProblems?: boolean;
  } = {},
) {
  const progress: SoundProgress[] = [];
  const preparation = startSoundPreparation({
    jobs: world.jobs,
    soundSource: world.soundSource,
    plan,
    unreadable: extra.unreadable ?? new Set(),
    acceptProblems: extra.acceptProblems ?? false,
    onProgress: (entry) => progress.push(entry),
    raise: (error) => world.raised.push(error),
  });
  return { preparation, progress };
}

const MIXED_LOCATIONS = [
  'C:\\media\\photo-a.jpg',
  'C:\\media\\video-v.mp4',
  'C:\\media\\photo-b.jpg',
  'C:\\media\\song-m.m4a',
];

describe('startAssetCheck, which assets are probed (CH4)', () => {
  it('probes an asset that two clips share once, and one nobody uses never', () => {
    const world = createWorld();
    checkOf(world, MIXED);
    expect(world.probes.map((entry) => entry.location)).toEqual(MIXED_LOCATIONS);
  });

  it('does not probe a missing asset, which has no location', () => {
    const world = createWorld();
    const project = projectOf(
      [PHOTO_A, PHOTO_X],
      [photoClip('c1', PHOTO_X), photoClip('c2', PHOTO_A)],
    );
    checkOf(world, project);
    expect(world.probes.map((entry) => entry.location)).toEqual(['C:\\media\\photo-a.jpg']);
  });

  it('does not probe an asset in the project that no clip uses', () => {
    const world = createWorld();
    const project = projectOf([PHOTO_A, PHOTO_UNUSED], [photoClip('c1', PHOTO_A)]);
    checkOf(world, project);
    expect(world.probes.map((entry) => entry.location)).toEqual(['C:\\media\\photo-a.jpg']);
  });

  it('does not probe an asset the session has already probed at this location', () => {
    const world = createWorld({ known: { [fp('a')]: 'C:\\media\\photo-a.jpg' } });
    checkOf(world, MIXED);
    expect(world.probes.map((entry) => entry.location)).toEqual(MIXED_LOCATIONS.slice(1));
  });

  it('probes an asset the session knows at another location', () => {
    const world = createWorld({ known: { [fp('a')]: 'D:\\old\\photo-a.jpg' } });
    checkOf(world, MIXED);
    expect(world.probes.map((entry) => entry.location)).toEqual(MIXED_LOCATIONS);
  });

  it('asks for all of them together at priority user, one that is only heard included', () => {
    const world = createWorld();
    checkOf(world, MIXED);
    expect(world.probes).toHaveLength(4);
    expect(world.probes.map((entry) => entry.priority)).toEqual(['user', 'user', 'user', 'user']);
    expect(world.log.every((line) => line.startsWith('probe '))).toBe(true);
  });
});

describe('startAssetCheck, what a probe says (CH5)', () => {
  const single = projectOf([PHOTO_A], [photoClip('c1', PHOTO_A)]);
  const answers: ReadonlyArray<
    readonly [string, MediaJobAnswer<'probe'>, 'failed' | 'changed' | undefined]
  > = [
    ['the same fingerprint', probed(fp('a')), undefined],
    ['another fingerprint', probed(fp('z')), 'changed'],
    [
      'a probe that failed',
      { status: 'done', output: { ok: false, failure: { code: 'read-failed', message: 'gone' } } },
      'failed',
    ],
    ['a refused probe', { status: 'refused', reason: 'closed' }, 'failed'],
    [
      'a dead job worker',
      { status: 'failed', code: 'worker-failed', message: 'The job worker has stopped' },
      'failed',
    ],
  ];

  it.each(answers)('%s', async (_label, answer, reason) => {
    const world = createWorld();
    const check = checkOf(world, single);
    world.probes[0]?.settle(answer);
    const outcome = await check.outcome;
    if (reason === undefined) {
      expect(outcome).toEqual({ status: 'checked', unreadable: [] });
      return;
    }
    expect(outcome).toMatchObject({
      status: 'checked',
      unreadable: [
        {
          code: 'unreadable-asset',
          severity: 'warning',
          assetId: PHOTO_A.id,
          fingerprint: PHOTO_A.fingerprint,
          reason,
        },
      ],
    });
  });

  it('counts a probe that someone else cancelled as failed', async () => {
    const world = createWorld();
    const check = checkOf(world, single);
    world.probes[0]?.settle({ status: 'cancelled' });
    expect(await check.outcome).toMatchObject({ unreadable: [{ reason: 'failed' }] });
  });

  it('counts a probe port that throws as failed', async () => {
    const throwing = createWorld({ probeThrows: true });
    expect(await checkOf(throwing, single).outcome).toMatchObject({
      unreadable: [{ reason: 'failed' }],
    });
  });
});

describe('startAssetCheck, cancelling (CH4, NM3)', () => {
  it('settles as cancelled at once, cancels the open probes, and ignores their late answers', async () => {
    const world = createWorld();
    const check = checkOf(world, MIXED);
    check.cancel();
    expect(await check.outcome).toEqual({ status: 'cancelled' });
    expect(world.probes.every((entry) => entry.cancelled)).toBe(true);
    for (const entry of world.probes) entry.settle(probed(fp('z')));
    await flush();
    expect(await check.outcome).toEqual({ status: 'cancelled' });
  });

  it('cancels every open probe, and raises the error, when the first one cancel throws (EN3, CM9)', async () => {
    const world = createWorld({ probeCancelThrowsAt: 0 });
    const project = projectOf(
      [PHOTO_A, PHOTO_B, VIDEO_V],
      [photoClip('c1', PHOTO_A), photoClip('c2', PHOTO_B), videoClip('c3', VIDEO_V)],
    );
    const check = checkOf(world, project);
    expect(world.probes).toHaveLength(3);
    expect(() => {
      check.cancel();
    }).toThrow('probe cancel broke');
    expect(world.probes.map((entry) => entry.cancelled)).toEqual([true, true, true]);
    expect(await check.outcome).toEqual({ status: 'cancelled' });
  });

  it('calls no probe when a resolver throws', () => {
    const world = createWorld();
    const broken: AssetResolver = (asset) => {
      if (asset.id === VIDEO_V.id) throw new Error('resolver broke');
      return resolveAsset(asset, 'export');
    };
    expect(() =>
      startAssetCheck({
        jobs: world.jobs,
        plan: planOf(MIXED),
        assets: MIXED.assets,
        resolveAsset: broken,
      }),
    ).toThrow('resolver broke');
    expect(world.probes).toEqual([]);
  });
});

describe('listProblems (CH6, XG3)', () => {
  it('lists the plan three codes in the plan order, then the unreadable assets by first use', async () => {
    const world = createWorld();
    const plan = {
      ...planOf(MIXED),
      diagnostics: [
        {
          code: 'unknown-preset',
          severity: 'warning',
          presetId: 'x@1',
          slot: 'effect',
          itemId: 'c1',
        },
        { code: 'missing-asset', severity: 'warning', assetId: asAssetId('gone') },
        { code: 'beyond-source', severity: 'warning', clipId: asClipId('c2'), sourceDuration: S },
      ],
    } satisfies EditPlan;
    const check = checkOf(world, MIXED, plan);
    for (const entry of [...world.probes].reverse()) {
      entry.settle({ status: 'failed', code: 'source-unavailable', message: 'gone' });
    }
    const outcome = await check.outcome;
    if (outcome.status !== 'checked') throw new Error('not checked');
    const problems = listProblems(plan, outcome.unreadable);
    expect(problems.map((problem) => problem.code)).toEqual([
      'unknown-preset',
      'missing-asset',
      'beyond-source',
      'unreadable-asset',
      'unreadable-asset',
      'unreadable-asset',
      'unreadable-asset',
    ]);
    expect(
      problems.flatMap((problem) => (problem.code === 'unreadable-asset' ? [problem.assetId] : [])),
    ).toEqual([PHOTO_A.id, VIDEO_V.id, PHOTO_B.id, SONG_M.id]);
  });

  it('never lists a notice or a movie that is too long', () => {
    const plan: EditPlan = {
      ...planOf(MIXED),
      diagnostics: [
        {
          code: 'transition-shortened',
          severity: 'info',
          clipId: asClipId('c1'),
          from: S,
          to: S / 2,
        },
        { code: 'movie-too-long', severity: 'warning', maximum: S },
      ],
    };
    expect(listProblems(plan, [])).toEqual([]);
  });

  it('gives an empty list for a clean project', async () => {
    const world = createWorld();
    const check = checkOf(world, MIXED);
    const own: Record<string, Fingerprint> = {
      'C:\\media\\photo-a.jpg': fp('a'),
      'C:\\media\\video-v.mp4': fp('v'),
      'C:\\media\\photo-b.jpg': fp('b'),
      'C:\\media\\song-m.m4a': fp('m'),
    };
    for (const entry of world.probes) entry.settle(probed(own[entry.location] ?? fp('z')));
    const plan = planOf(MIXED);
    const outcome = await check.outcome;
    if (outcome.status !== 'checked') throw new Error('not checked');
    expect(listProblems(plan, outcome.unreadable)).toEqual([]);
  });

  it('gives an empty list for what the preview does not draw or play yet', () => {
    const text = {
      content: 'Hello',
      fontId: 'sans',
      size: 0.1,
      color: '#ffffff',
      bold: false,
      italic: false,
      align: 'center',
      box: { x: 0, y: 0, width: 1, height: 1 },
    } as const;
    const anchor = photoClip('c1', PHOTO_A, {
      effects: [{ id: 'effect.sepia@1' }],
      entryFade: { id: 'fade.in@1' },
    });
    const stabilized = {
      ...videoClip('c2', VIDEO_V, 2),
      stabilization: { enabled: true, strength: 0.5 },
    };
    const project = projectOf(
      [PHOTO_A, VIDEO_V],
      [
        anchor,
        stabilized,
        {
          kind: 'text',
          id: asClipId('c3'),
          duration: 3 * S,
          background: '#000000',
          text,
          effects: [],
        },
      ],
      {
        captions: [{ id: 'cap-1', anchorClipId: asClipId('c1'), offset: 0, duration: S, text }],
      },
    );
    const plan = planOf(project);
    expect(plan.audio.some((entry) => entry.mapping.speed !== 1)).toBe(true);
    expect(listProblems(plan, [])).toEqual([]);
  });
});

describe('soundsToPrepare (PS1)', () => {
  const unreadable: ReadonlySet<Fingerprint> = new Set();

  it('names each sound once, in the plan order', () => {
    const plan = soundPlan(segment(fp('b'), 1), segment(fp('a'), 2), segment(fp('b'), 3));
    expect(soundsToPrepare(plan, unreadable)).toEqual([fp('b'), fp('a')]);
  });

  it('leaves out an accepted unreadable asset', () => {
    const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2));
    expect(soundsToPrepare(plan, new Set([fp('a')]))).toEqual([fp('b')]);
  });

  it('leaves out a sound heard only at another speed', () => {
    const plan = soundPlan(segment(fp('a'), 1, 2), segment(fp('b'), 2), segment(fp('c'), 3, 0.5));
    expect(soundsToPrepare(plan, unreadable)).toEqual([fp('b')]);
  });

  it('prepares a sound heard at both speeds', () => {
    const plan = soundPlan(segment(fp('a'), 1, 2), segment(fp('a'), 2), segment(fp('b'), 3, 2));
    expect(soundsToPrepare(plan, unreadable)).toEqual([fp('a')]);
  });
});

describe('startSoundPreparation, one at a time (PS2)', () => {
  const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2));

  it('asks for the second sound only after the first, at priority user', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, plan);
    expect(preparation.total).toBe(2);
    expect(world.log).toEqual(['prepare a']);
    await flush();
    expect(world.log).toEqual(['prepare a']);
    world.prepares[0]?.settle(PREPARED);
    await flush();
    expect(world.log).toEqual(['prepare a', 'open a', 'prepare b']);
    expect(world.prepares.map((entry) => entry.priority)).toEqual(['user', 'user']);
  });

  it('counts the finished sounds and starts each one fraction at 0', async () => {
    const world = createWorld();
    const { preparation, progress } = soundsOf(world, plan);
    world.prepares[0]?.progress(0.5);
    world.prepares[0]?.settle(PREPARED);
    await flush();
    world.prepares[1]?.progress(0.25);
    world.prepares[1]?.settle(PREPARED);
    await flush();
    expect(progress).toEqual([
      { done: 0, total: 2, fraction: 0.5 },
      { done: 1, total: 2, fraction: 0 },
      { done: 1, total: 2, fraction: 0.25 },
      { done: 2, total: 2, fraction: 0 },
    ]);
    expect(await preparation.outcome).toEqual({ status: 'ready', silent: [], failed: [] });
  });

  it('is ready at once when there is nothing to prepare', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, soundPlan(segment(fp('a'), 1, 2)));
    expect(preparation.total).toBe(0);
    expect(await preparation.outcome).toEqual({ status: 'ready', silent: [], failed: [] });
    expect(world.log).toEqual([]);
  });
});

describe('startSoundPreparation, no sound in the file (PS3)', () => {
  it('counts a sound answered none as ready and lists it among the expected silences', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, soundPlan(segment(fp('a'), 1), segment(fp('b'), 2)));
    world.prepares[0]?.settle(NO_SOUND);
    await flush();
    world.prepares[1]?.settle(PREPARED);
    expect(await preparation.outcome).toEqual({ status: 'ready', silent: [fp('a')], failed: [] });
  });
});

describe('startSoundPreparation, a failure without consent (PS4)', () => {
  const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2));
  const answers: ReadonlyArray<readonly [string, MediaJobAnswer<'prepared-audio'>]> = [
    ['a job that failed', JOB_FAILED],
    ['a job that someone else cancelled', { status: 'cancelled' }],
    ['a job that was refused', { status: 'refused', reason: 'unknown-fingerprint' }],
  ];

  it.each(answers)(
    'ends as failed after %s, and asks for no other sound',
    async (_label, answer) => {
      const world = createWorld();
      const { preparation } = soundsOf(world, plan);
      world.prepares[0]?.settle(answer);
      const outcome = await preparation.outcome;
      expect(outcome).toMatchObject({ status: 'failed', fingerprints: [fp('a')] });
      await flush();
      expect(world.log).toEqual(['prepare a']);
    },
  );

  it('counts a job port that throws as a failed job', async () => {
    const world = createWorld({ prepareThrows: true });
    const { preparation } = soundsOf(world, plan);
    expect(await preparation.outcome).toMatchObject({ status: 'failed', fingerprints: [fp('a')] });
  });
});

describe('startSoundPreparation, a failure with consent (PS5)', () => {
  const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2));

  it('goes on to the rest and returns the failed sound as accepted', async () => {
    const world = createWorld();
    const { preparation, progress } = soundsOf(world, plan, { acceptProblems: true });
    world.prepares[0]?.settle(JOB_FAILED);
    await flush();
    world.prepares[1]?.settle(PREPARED);
    const outcome = await preparation.outcome;
    expect(outcome).toMatchObject({
      status: 'ready',
      silent: [],
      failed: [{ fingerprint: fp('a') }],
    });
    expect(progress.at(-1)).toEqual({ done: 2, total: 2, fraction: 0 });
  });

  it('still fails when the session is closed, naming every sound known to have failed', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, plan, { acceptProblems: true });
    world.prepares[0]?.settle(JOB_FAILED);
    await flush();
    world.prepares[1]?.settle({ status: 'refused', reason: 'closed' });
    expect(await preparation.outcome).toMatchObject({
      status: 'failed',
      fingerprints: [fp('a'), fp('b')],
    });
  });
});

describe('startSoundPreparation, a cancel (PS6)', () => {
  const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2));

  it('cancels the open job at once and asks for no other sound', async () => {
    const world = createWorld();
    const { preparation, progress } = soundsOf(world, plan);
    preparation.cancel();
    expect(world.prepares[0]?.cancelled).toBe(true);
    expect(await preparation.outcome).toEqual({ status: 'cancelled' });
    world.prepares[0]?.settle(PREPARED);
    await flush();
    expect(world.log).toEqual(['prepare a']);
    expect(progress).toEqual([]);
  });

  it('is not changed by the late answer of the job, whatever it says', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, plan, { acceptProblems: true });
    preparation.cancel();
    world.prepares[0]?.settle(JOB_FAILED);
    await flush();
    expect(await preparation.outcome).toEqual({ status: 'cancelled' });
    expect(world.log).toEqual(['prepare a']);
  });
});

describe('startSoundPreparation, sounds kept open (PS7)', () => {
  const plan = soundPlan(segment(fp('a'), 1), segment(fp('b'), 2), segment(fp('c'), 3));

  it('opens each sound after its own job and before the next, keeps it open, and never reads it', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, plan);
    for (const index of [0, 1, 2]) {
      world.prepares[index]?.settle(PREPARED);
      await flush();
    }
    expect(await preparation.outcome).toMatchObject({ status: 'ready' });
    expect(world.log).toEqual([
      'prepare a',
      'open a',
      'prepare b',
      'open b',
      'prepare c',
      'open c',
    ]);
    expect(world.sounds.map((entry) => [entry.sound.closes, entry.sound.reads])).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
    preparation.close();
    preparation.close();
    expect(world.sounds.map((entry) => entry.sound.closes)).toEqual([1, 1, 1]);
  });

  it('does not open a sound answered none', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, soundPlan(segment(fp('a'), 1)));
    world.prepares[0]?.settle(NO_SOUND);
    await preparation.outcome;
    expect(world.log).toEqual(['prepare a']);
  });

  it('ends as failed when the opening says not-prepared, a file deleted since its job', async () => {
    const world = createWorld({ behaviour: () => 'not-prepared' });
    const { preparation } = soundsOf(world, plan);
    world.prepares[0]?.settle(PREPARED);
    expect(await preparation.outcome).toMatchObject({ status: 'failed', fingerprints: [fp('a')] });
    expect(world.log).toEqual(['prepare a', 'open a']);
  });

  it('lets the sound join the accepted ones when there is consent', async () => {
    const world = createWorld({
      behaviour: (fingerprint) => (fingerprint === fp('a') ? 'not-prepared' : 'open'),
    });
    const { preparation } = soundsOf(world, plan, { acceptProblems: true });
    for (const index of [0, 1, 2]) {
      world.prepares[index]?.settle(PREPARED);
      await flush();
    }
    expect(await preparation.outcome).toMatchObject({
      status: 'ready',
      failed: [{ fingerprint: fp('a') }],
    });
    expect(world.sounds.map((entry) => entry.fingerprint)).toEqual([fp('b'), fp('c')]);
  });

  it.each<[string, OpenBehaviour]>([
    ['throws', 'throws'],
    ['rejects', 'rejects'],
  ])('counts an opening that %s as a failed job', async (_label, behaviour) => {
    const world = createWorld({ behaviour: () => behaviour });
    const { preparation } = soundsOf(world, plan);
    world.prepares[0]?.settle(PREPARED);
    expect(await preparation.outcome).toMatchObject({ status: 'failed', fingerprints: [fp('a')] });
  });

  it('gives up an opening at a cancel and closes the sound that arrives late', async () => {
    const world = createWorld({ behaviour: () => 'held' });
    const { preparation } = soundsOf(world, plan);
    world.prepares[0]?.settle(PREPARED);
    await flush();
    expect(world.opens).toHaveLength(1);
    preparation.cancel();
    expect(world.opens[0]?.signal?.aborted).toBe(true);
    expect(await preparation.outcome).toEqual({ status: 'cancelled' });
    const late = world.makeSound(fp('a'));
    world.opens[0]?.settle({ ok: true, value: late });
    await flush();
    expect(world.sounds.map((entry) => entry.sound.closes)).toEqual([1]);
    expect(world.log).toEqual(['prepare a', 'open a']);
  });

  it('closes every sound at close, and one that throws does not stop the others', async () => {
    const world = createWorld({ closeThrows: true });
    const { preparation } = soundsOf(world, plan);
    for (const index of [0, 1, 2]) {
      world.prepares[index]?.settle(PREPARED);
      await flush();
    }
    await preparation.outcome;
    preparation.close();
    expect(world.sounds.map((entry) => entry.sound.closes)).toEqual([1, 1, 1]);
    expect(world.raised).toHaveLength(3);
  });

  it('keeps the sounds open after a cancel until close', async () => {
    const world = createWorld();
    const { preparation } = soundsOf(world, plan);
    world.prepares[0]?.settle(PREPARED);
    await flush();
    preparation.cancel();
    expect(world.sounds.map((entry) => entry.sound.closes)).toEqual([0]);
    preparation.close();
    expect(world.sounds.map((entry) => entry.sound.closes)).toEqual([1]);
  });
});
