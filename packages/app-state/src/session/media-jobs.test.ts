import { describe, expect, it } from 'vitest';

import { asAssetId } from '@moviemaker/core';
import type { Asset, Fingerprint, Project } from '@moviemaker/core';
import type { ProbedAsset, ProbedMedia } from '@moviemaker/media';

import type { Diagnostic } from '../store/state';
import { MAX_JOB_WORKER_RESTARTS, createMediaJobs } from './media-jobs';
import type { InternalMediaJobs, JobWorker } from './media-jobs';

const S = 1_000_000;

const FP_PHOTO: Fingerprint = `fp1-1000-${'a'.repeat(64)}`;
const FP_VIDEO: Fingerprint = `fp1-2000-${'b'.repeat(64)}`;
const FP_SILENT: Fingerprint = `fp1-3000-${'c'.repeat(64)}`;
const FP_MUSIC: Fingerprint = `fp1-4000-${'d'.repeat(64)}`;
const FP_OTHER: Fingerprint = `fp1-5000-${'e'.repeat(64)}`;

type Message = Record<string, unknown>;

interface FakeWorker extends JobWorker {
  /** Every message the page posted, as plain data. */
  readonly posted: Message[];
  terminated: number;
  emit(type: 'message' | 'error' | 'messageerror', data?: unknown): void;
}

function createFakeWorker(): FakeWorker {
  const listeners = new Map<string, ((event: { data?: unknown }) => void)[]>();
  const worker: FakeWorker = {
    posted: [],
    terminated: 0,
    postMessage(message) {
      worker.posted.push(message as Message);
    },
    addEventListener(type, listener) {
      listeners.set(type, [...(listeners.get(type) ?? []), listener]);
    },
    terminate() {
      worker.terminated += 1;
    },
    emit(type, data) {
      for (const listener of listeners.get(type) ?? []) listener({ data });
    },
  };
  return worker;
}

const submitsOf = (worker: FakeWorker): Message[] =>
  worker.posted.filter((message) => message.type === 'submit');

const typesOf = (worker: FakeWorker): unknown[] => worker.posted.map((message) => message.type);

function idOf(message: Message | undefined): number {
  if (message === undefined) throw new Error('expected a submit message');
  return message.id as number;
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 40; turn += 1) await Promise.resolve();
}

function video(rotation: 0 | 90 | 180 | 270, withAudio: boolean): ProbedMedia {
  return {
    kind: 'video',
    metadata: {
      mimeType: 'video/mp4',
      duration: 4 * S,
      width: 1920,
      height: 1080,
      rotation,
      videoCodec: 'avc1.42E01E',
      ...(withAudio ? { audio: { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 } } : {}),
    },
  };
}

const photo: ProbedMedia = {
  kind: 'photo',
  metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 6 },
};

const music: ProbedMedia = {
  kind: 'audio',
  metadata: {
    mimeType: 'audio/mp4',
    duration: 30 * S,
    codec: 'mp4a.40.2',
    sampleRate: 48_000,
    channels: 2,
  },
};

function probedOutput(
  fingerprint: Fingerprint,
  media: ProbedMedia,
): { ok: true; value: ProbedAsset } {
  return { ok: true, value: { fingerprint, size: 1000, media, diagnostics: [] } };
}

interface World {
  readonly jobs: InternalMediaJobs;
  readonly workers: FakeWorker[];
  readonly diagnostics: Diagnostic[];
  readonly current: () => FakeWorker;
}

function createWorld(factory?: () => JobWorker): World {
  const workers: FakeWorker[] = [];
  const diagnostics: Diagnostic[] = [];
  const jobs = createMediaJobs({
    assetPlatform: 'windows',
    startJobWorker:
      factory ??
      (() => {
        const worker = createFakeWorker();
        workers.push(worker);
        return worker;
      }),
    reportDiagnostic: (diagnostic) => {
      diagnostics.push(diagnostic);
    },
  });
  return {
    jobs,
    workers,
    diagnostics,
    current: () => {
      const worker = workers[workers.length - 1];
      if (worker === undefined) throw new Error('no worker was started');
      return worker;
    },
  };
}

// Probes `location` and answers it, so the session has recorded `fingerprint`.
async function record(
  world: World,
  location: string,
  fingerprint: Fingerprint,
  media: ProbedMedia,
): Promise<void> {
  const worker = world.current();
  const job = world.jobs.probe(location);
  const id = idOf(submitsOf(worker).at(-1));
  worker.emit('message', { type: 'done', id, output: probedOutput(fingerprint, media) });
  await job.outcome;
}

function assetOf(fingerprint: Fingerprint, name: string, locations: Asset['locations']): Asset {
  return {
    id: asAssetId(name),
    fingerprint,
    fileName: `${name}.jpg`,
    locations,
    kind: 'photo',
    metadata: { mimeType: 'image/jpeg', width: 4000, height: 3000, orientation: 1 },
  };
}

function projectOf(...assets: Asset[]): Project {
  return {
    schemaVersion: 1,
    id: 'project-media-jobs',
    name: 'Jobs',
    canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
    defaultFit: 'fit',
    assets: Object.fromEntries(assets.map((asset) => [asset.id, asset])),
    sequence: [],
    captions: [],
    music: [{ id: 'music-1', volume: 1, clips: [] }],
    narration: { volume: 1, clips: [] },
    ducking: { enabled: true, amount: 0.25 },
  };
}

describe('starting the worker (JW1)', () => {
  it('starts one worker through the factory when the jobs are created, and posts nothing', () => {
    const world = createWorld();

    expect(world.workers).toHaveLength(1);
    expect(world.workers[0]?.posted).toEqual([]);
  });
});

describe('probe and the fingerprint records (JW3)', () => {
  it('posts a probe of the location at normal priority and answers the worker’s output', async () => {
    const world = createWorld();
    const worker = world.current();

    const job = world.jobs.probe('opfs:media/clip.mp4');
    const output = probedOutput(FP_VIDEO, video(90, true));
    worker.emit('message', { type: 'done', id: idOf(submitsOf(worker)[0]), output });

    expect(submitsOf(worker)).toEqual([
      {
        type: 'submit',
        id: 0,
        kind: 'probe',
        input: { location: 'opfs:media/clip.mp4' },
        priority: 'normal',
      },
    ]);
    expect(await job.outcome).toEqual({ status: 'done', output });
  });

  it('records the fingerprint with its location before the probe’s answer is handed on', async () => {
    const world = createWorld();

    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(90, true));

    expect(world.jobs.location(FP_VIDEO)).toBe('opfs:media/clip.mp4');
  });

  it('records nothing for a fingerprint no probe answered', () => {
    const world = createWorld();

    expect(world.jobs.location(FP_VIDEO)).toBeUndefined();
  });

  it('records nothing when the probe’s result is a failure, and answers it as done', async () => {
    const world = createWorld();
    const worker = world.current();
    const output = { ok: false, failure: { code: 'unsupported-media', message: 'no' } };

    const job = world.jobs.probe('opfs:media/odd.bin');
    worker.emit('message', { type: 'done', id: 0, output });

    expect(await job.outcome).toEqual({ status: 'done', output });
    expect(world.jobs.location(FP_VIDEO)).toBeUndefined();
  });

  it.each([
    ['fails', { type: 'failed', id: 0, code: 'source-unavailable', message: 'gone' }],
    ['is cancelled', { type: 'cancelled', id: 0 }],
  ])('records nothing when the probe %s', async (_label, message) => {
    const world = createWorld();
    const worker = world.current();

    const job = world.jobs.probe('opfs:media/clip.mp4');
    worker.emit('message', message);
    await job.outcome;

    expect(world.jobs.location(FP_VIDEO)).toBeUndefined();
  });

  it('keeps the first location a fingerprint probed to (G55): a second location does not replace it', async () => {
    const world = createWorld();

    await record(world, 'opfs:media/first.mp4', FP_VIDEO, video(90, true));
    await record(world, 'opfs:media/second.mp4', FP_VIDEO, video(180, true));
    const thumbnail = world.jobs.thumbnail(FP_VIDEO, { side: 192 });

    expect(world.jobs.location(FP_VIDEO)).toBe('opfs:media/first.mp4');
    expect(submitsOf(world.current()).at(-1)?.input).toMatchObject({
      location: 'opfs:media/first.mp4',
      rotation: 90,
    });
    thumbnail.cancel();
  });

  it('forwards the priority and the progress listener to the job', async () => {
    const world = createWorld();
    const worker = world.current();
    const progress: number[] = [];

    const job = world.jobs.probe('opfs:media/clip.mp4', {
      priority: 'background',
      onProgress: (fraction) => progress.push(fraction),
    });
    worker.emit('message', { type: 'progress', id: 0, fraction: 0.5 });
    worker.emit('message', { type: 'done', id: 0, output: probedOutput(FP_VIDEO, video(0, true)) });
    await job.outcome;

    expect(submitsOf(worker)[0]?.priority).toBe('background');
    expect(progress).toEqual([0.5]);
  });

  it('cancels a job on request: the worker is told and the outcome is cancelled', async () => {
    const world = createWorld();
    const worker = world.current();

    const job = world.jobs.probe('opfs:media/clip.mp4');
    job.cancel();
    worker.emit('message', { type: 'cancelled', id: 0 });

    expect(worker.posted.at(-1)).toEqual({ type: 'cancel', id: 0 });
    expect(await job.outcome).toEqual({ status: 'cancelled' });
  });

  it('settles a job once: a second answer for it changes nothing', async () => {
    const world = createWorld();
    const worker = world.current();

    const job = world.jobs.probe('opfs:media/clip.mp4');
    worker.emit('message', { type: 'done', id: 0, output: probedOutput(FP_VIDEO, video(0, true)) });
    worker.emit('message', { type: 'done', id: 0, output: probedOutput(FP_OTHER, photo) });
    await job.outcome;
    await settle();

    expect(world.jobs.location(FP_OTHER)).toBeUndefined();
    expect(world.jobs.location(FP_VIDEO)).toBe('opfs:media/clip.mp4');
  });
});

describe('thumbnail and prepareAudio fill the job from the record (G55)', () => {
  it('posts a video thumbnail with the recorded location, kind, and rotation, and the request’s side and time', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(90, true));
    const worker = world.current();

    const job = world.jobs.thumbnail(
      FP_VIDEO,
      { side: 192, time: 1_500_000 },
      { priority: 'user' },
    );
    worker.emit('message', {
      type: 'done',
      id: 1,
      output: { location: 'opfs:thumb/1', width: 256, height: 144, cached: false },
    });

    expect(submitsOf(worker)[1]).toEqual({
      type: 'submit',
      id: 1,
      kind: 'thumbnail',
      input: {
        location: 'opfs:media/clip.mp4',
        fingerprint: FP_VIDEO,
        media: 'video',
        rotation: 90,
        side: 192,
        time: 1_500_000,
      },
      priority: 'user',
    });
    expect(await job.outcome).toEqual({
      status: 'done',
      output: { location: 'opfs:thumb/1', width: 256, height: 144, cached: false },
    });
  });

  it('posts a photo thumbnail with rotation 0 and without a time, even when one is asked for', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/p.jpg', FP_PHOTO, photo);

    world.jobs.thumbnail(FP_PHOTO, { side: 96, time: 2 * S });

    expect(submitsOf(world.current())[1]?.input).toEqual({
      location: 'opfs:media/p.jpg',
      fingerprint: FP_PHOTO,
      media: 'photo',
      rotation: 0,
      side: 96,
    });
  });

  it('refuses a thumbnail of an audio asset as no-picture and posts nothing', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/song.m4a', FP_MUSIC, music);

    const job = world.jobs.thumbnail(FP_MUSIC, { side: 192 });

    expect(await job.outcome).toEqual({ status: 'refused', reason: 'no-picture' });
    expect(submitsOf(world.current())).toHaveLength(1);
  });

  it('posts a prepared-audio job with the recorded location and the fingerprint', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const worker = world.current();

    const job = world.jobs.prepareAudio(FP_VIDEO);
    const output = { audio: 'prepared', location: 'opfs:pcm/1', frames: 96_000, cached: false };
    worker.emit('message', { type: 'done', id: 1, output });

    expect(submitsOf(worker)[1]).toEqual({
      type: 'submit',
      id: 1,
      kind: 'prepared-audio',
      input: { location: 'opfs:media/clip.mp4', fingerprint: FP_VIDEO },
      priority: 'normal',
    });
    expect(await job.outcome).toEqual({ status: 'done', output });
  });

  it('posts a prepared-audio job for an audio asset', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/song.m4a', FP_MUSIC, music);

    world.jobs.prepareAudio(FP_MUSIC);

    expect(submitsOf(world.current())[1]).toMatchObject({
      kind: 'prepared-audio',
      input: { location: 'opfs:media/song.m4a', fingerprint: FP_MUSIC },
    });
  });

  it('posts a prepared-audio job for a video probed with no audio track, and answers the worker’s none', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/silent.mp4', FP_SILENT, video(0, false));
    const worker = world.current();

    const job = world.jobs.prepareAudio(FP_SILENT);
    worker.emit('message', { type: 'done', id: 1, output: { audio: 'none' } });

    expect(submitsOf(worker)[1]).toMatchObject({
      kind: 'prepared-audio',
      input: { location: 'opfs:media/silent.mp4', fingerprint: FP_SILENT },
    });
    expect(await job.outcome).toEqual({ status: 'done', output: { audio: 'none' } });
  });
});

describe('only fingerprints the session computed (JW4)', () => {
  const unknown: readonly (readonly [string, string])[] = [
    ['one no probe answered', FP_OTHER],
    ['a malformed one', 'not-a-fingerprint'],
    ['an empty one', ''],
  ];

  it.each(unknown)(
    'refuses a thumbnail for %s as unknown-fingerprint and posts nothing',
    async (_label, fingerprint) => {
      const world = createWorld();

      const job = world.jobs.thumbnail(fingerprint, { side: 192 });

      expect(await job.outcome).toEqual({ status: 'refused', reason: 'unknown-fingerprint' });
      expect(submitsOf(world.current())).toEqual([]);
    },
  );

  it.each(unknown)(
    'refuses a prepared-audio job for %s as unknown-fingerprint and posts nothing',
    async (_label, fingerprint) => {
      const world = createWorld();

      const job = world.jobs.prepareAudio(fingerprint);

      expect(await job.outcome).toEqual({ status: 'refused', reason: 'unknown-fingerprint' });
      expect(submitsOf(world.current())).toEqual([]);
    },
  );
});

describe('the worker dying (JW2)', () => {
  it('terminates the failed worker and starts another', () => {
    const world = createWorld();
    const first = world.current();

    first.emit('error');

    expect(first.terminated).toBe(1);
    expect(world.workers).toHaveLength(2);
    expect(world.workers[1]?.terminated).toBe(0);
  });

  it('submits a job in flight again on the new worker, once, and answers from it', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(90, true));
    const first = world.current();

    const job = world.jobs.thumbnail(FP_VIDEO, { side: 192 }, { priority: 'user' });
    first.emit('error');
    await settle();
    const second = world.current();

    expect(submitsOf(second)).toEqual([
      {
        type: 'submit',
        id: 0,
        kind: 'thumbnail',
        input: submitsOf(first)[1]?.input,
        priority: 'user',
      },
    ]);
    const output = { location: 'opfs:thumb/1', width: 256, height: 144, cached: true };
    second.emit('message', { type: 'done', id: 0, output });
    expect(await job.outcome).toEqual({ status: 'done', output });
  });

  it('answers a job that was already submitted again as failed worker-failed on the next death', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const job = world.jobs.prepareAudio(FP_VIDEO);

    world.workers[0]?.emit('error');
    await settle();
    world.workers[1]?.emit('error');

    expect(await job.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
    expect(submitsOf(world.current())).toEqual([]);
    expect(world.workers).toHaveLength(3);
  });

  it('submits each job of a burst again once, however many are in flight, in order', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const jobs = [96, 192, 384, 96, 192].map((side) =>
      world.jobs.thumbnail(FP_VIDEO, { side: side as 96 | 192 | 384 }),
    );

    world.workers[0]?.emit('error');
    await settle();

    expect(
      submitsOf(world.current()).map((message) => (message.input as { side: number }).side),
    ).toEqual([96, 192, 384, 96, 192]);
    for (const [index] of jobs.entries()) {
      world.current().emit('message', {
        type: 'done',
        id: index,
        output: { location: `opfs:thumb/${index}`, width: 1, height: 1, cached: false },
      });
    }
    const answers = await Promise.all(jobs.map((job) => job.outcome));
    expect(answers.map((answer) => answer.status)).toEqual([
      'done',
      'done',
      'done',
      'done',
      'done',
    ]);
  });

  it('does not submit a job again that was cancelled before the death', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const job = world.jobs.prepareAudio(FP_VIDEO);

    job.cancel();
    world.workers[0]?.emit('error');
    await settle();

    expect(submitsOf(world.current())).toEqual([]);
    expect(await job.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
  });

  it('keeps the records across a restart', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(270, true));

    world.workers[0]?.emit('error');
    world.jobs.thumbnail(FP_VIDEO, { side: 192 });

    expect(world.jobs.location(FP_VIDEO)).toBe('opfs:media/clip.mp4');
    expect(submitsOf(world.current())[0]?.input).toMatchObject({ rotation: 270 });
  });

  it('allows 3 restarts and no fourth: the fourth death starts nothing and reports job-worker-stopped once', async () => {
    const world = createWorld();

    for (let death = 0; death < MAX_JOB_WORKER_RESTARTS; death += 1) world.current().emit('error');
    expect(world.workers).toHaveLength(4);
    expect(world.diagnostics).toEqual([]);
    world.current().emit('error');

    expect(world.workers).toHaveLength(4);
    expect(world.workers.map((worker) => worker.terminated)).toEqual([1, 1, 1, 1]);
    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: 'job-worker-stopped',
        kind: 'job',
        code: 'job-worker-stopped',
      }),
    ]);
  });

  it('counts the restarts across the session: answered jobs between the deaths do not reset them', async () => {
    const world = createWorld();

    for (let death = 0; death < MAX_JOB_WORKER_RESTARTS; death += 1) {
      await record(
        world,
        `opfs:media/${death}.mp4`,
        `fp1-${death}-${'f'.repeat(64)}`,
        video(0, true),
      );
      world.current().emit('error');
    }
    await record(world, 'opfs:media/last.mp4', FP_VIDEO, video(0, true));
    world.current().emit('error');

    expect(world.workers).toHaveLength(4);
    expect(world.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(['job-worker-stopped']);
  });

  it('answers every live job failed worker-failed once the restarts are used up, resubmitted or not', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const audio = world.jobs.prepareAudio(FP_VIDEO);
    for (let death = 0; death < MAX_JOB_WORKER_RESTARTS; death += 1) {
      world.current().emit('error');
      await settle();
    }
    const thumbnail = world.jobs.thumbnail(FP_VIDEO, { side: 192 });

    world.current().emit('error');

    expect([await audio.outcome, await thumbnail.outcome]).toEqual([
      expect.objectContaining({ status: 'failed', code: 'worker-failed' }),
      expect.objectContaining({ status: 'failed', code: 'worker-failed' }),
    ]);
  });

  it('answers jobs after the stop as failed worker-failed and posts nothing', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    for (let death = 0; death <= MAX_JOB_WORKER_RESTARTS; death += 1) world.current().emit('error');
    const posted = world.current().posted.length;

    const probing = world.jobs.probe('opfs:media/other.mp4');
    const thumbnail = world.jobs.thumbnail(FP_VIDEO, { side: 192 });

    expect(await probing.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
    expect(await thumbnail.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
    expect(world.current().posted).toHaveLength(posted);
  });

  it('ignores an error event from a worker it already replaced', () => {
    const world = createWorld();
    const first = world.current();

    first.emit('error');
    first.emit('error');

    expect(world.workers).toHaveLength(2);
    expect(first.terminated).toBe(1);
  });

  it('stops with one diagnostic when the factory throws on a restart, and fails the job in flight', async () => {
    const created: FakeWorker[] = [];
    const world = createWorld(() => {
      if (created.length > 0) throw new Error('worker blocked');
      const worker = createFakeWorker();
      created.push(worker);
      return worker;
    });
    const job = world.jobs.probe('opfs:media/clip.mp4');

    created[0]?.emit('error');

    expect(await job.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
    expect(created[0]?.terminated).toBe(1);
    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: 'job-worker-stopped',
        message: expect.stringContaining('worker blocked') as unknown,
      }),
    ]);
  });

  it('stops at start-up with a diagnostic when the factory throws at once, and fails every job', async () => {
    const world = createWorld(() => {
      throw new Error('worker blocked');
    });

    const job = world.jobs.probe('opfs:media/clip.mp4');

    expect(await job.outcome).toMatchObject({ status: 'failed', code: 'worker-failed' });
    expect(world.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(['job-worker-stopped']);
  });
});

describe('dispose at close (JW6)', () => {
  it('posts dispose once, terminates nothing, and is idempotent', () => {
    const world = createWorld();
    const worker = world.current();

    world.jobs.dispose();
    world.jobs.dispose();

    expect(typesOf(worker)).toEqual(['dispose']);
    expect(worker.terminated).toBe(0);
  });

  it('answers the jobs in flight as cancelled', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const job = world.jobs.prepareAudio(FP_VIDEO);

    world.jobs.dispose();

    expect(await job.outcome).toEqual({ status: 'cancelled' });
  });

  it('refuses every job after it as closed (JW7), posting nothing more', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    world.jobs.dispose();
    const posted = world.current().posted.length;

    const answers = await Promise.all([
      world.jobs.probe('opfs:media/x.mp4').outcome,
      world.jobs.thumbnail(FP_VIDEO, { side: 192 }).outcome,
      world.jobs.thumbnail(FP_OTHER, { side: 192 }).outcome,
      world.jobs.prepareAudio(FP_VIDEO).outcome,
    ]);

    expect(answers).toEqual(Array(4).fill({ status: 'refused', reason: 'closed' }));
    expect(world.current().posted).toHaveLength(posted);
  });

  it('starts no worker when the old one dies after it', () => {
    const world = createWorld();

    world.jobs.dispose();
    world.current().emit('error');

    expect(world.workers).toHaveLength(1);
    expect(world.current().terminated).toBe(0);
    expect(world.diagnostics).toEqual([]);
  });

  it('does not submit a job in flight again after it', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/clip.mp4', FP_VIDEO, video(0, true));
    const job = world.jobs.prepareAudio(FP_VIDEO);

    world.jobs.dispose();
    world.current().emit('error');

    expect(await job.outcome).toEqual({ status: 'cancelled' });
    expect(submitsOf(world.current())).toHaveLength(2);
  });
});

describe('the probe of an opened file’s assets (JW5)', () => {
  it('probes each asset’s location under the asset platform at background priority', () => {
    const world = createWorld();
    const project = projectOf(
      assetOf(FP_PHOTO, 'photo-1', {
        windows: 'C:\\media\\photo-1.jpg',
        macos: '/Users/x/photo-1.jpg',
      }),
      assetOf(FP_VIDEO, 'photo-2', { windows: 'C:\\media\\photo-2.jpg' }),
    );

    world.jobs.checkAssets(project);

    expect(submitsOf(world.current()).map((message) => [message.input, message.priority])).toEqual([
      [{ location: 'C:\\media\\photo-1.jpg' }, 'background'],
      [{ location: 'C:\\media\\photo-2.jpg' }, 'background'],
    ]);
  });

  it('records a fingerprint only after its probe answers the same one', async () => {
    const world = createWorld();
    const worker = world.current();

    world.jobs.checkAssets(
      projectOf(assetOf(FP_PHOTO, 'photo-1', { windows: 'C:\\media\\photo-1.jpg' })),
    );
    expect(world.jobs.location(FP_PHOTO)).toBeUndefined();
    worker.emit('message', { type: 'done', id: 0, output: probedOutput(FP_PHOTO, photo) });
    await settle();

    expect(world.jobs.location(FP_PHOTO)).toBe('C:\\media\\photo-1.jpg');
    expect(world.diagnostics).toEqual([]);
  });

  it('reports a location that answers another fingerprint, and leaves the project’s fingerprint unrecorded', async () => {
    const world = createWorld();
    const worker = world.current();

    world.jobs.checkAssets(
      projectOf(assetOf(FP_PHOTO, 'photo-1', { windows: 'C:\\media\\photo-1.jpg' })),
    );
    worker.emit('message', { type: 'done', id: 0, output: probedOutput(FP_OTHER, photo) });
    await settle();

    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: `asset-fingerprint-mismatch:${FP_PHOTO}`,
        kind: 'job',
        code: 'asset-fingerprint-mismatch',
        fingerprint: FP_PHOTO,
      }),
    ]);
    const refused = await world.jobs.thumbnail(FP_PHOTO, { side: 192 }).outcome;
    expect(refused).toEqual({ status: 'refused', reason: 'unknown-fingerprint' });
    expect(world.jobs.location(FP_OTHER)).toBe('C:\\media\\photo-1.jpg');
  });

  it.each([
    ['the job fails', { type: 'failed', id: 0, code: 'source-unavailable', message: 'gone' }],
    [
      'the probe’s result is a failure',
      {
        type: 'done',
        id: 0,
        output: { ok: false, failure: { code: 'read-failed', message: 'gone' } },
      },
    ],
  ])('reports asset-probe-failed when %s', async (_label, answer) => {
    const world = createWorld();

    world.jobs.checkAssets(
      projectOf(assetOf(FP_PHOTO, 'photo-1', { windows: 'C:\\media\\photo-1.jpg' })),
    );
    world.current().emit('message', answer);
    await settle();

    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        key: `asset-probe-failed:${FP_PHOTO}`,
        kind: 'job',
        fingerprint: FP_PHOTO,
      }),
    ]);
    expect(world.jobs.location(FP_PHOTO)).toBeUndefined();
  });

  it('reports an asset with no location under the platform and probes nothing for it', () => {
    const world = createWorld();

    world.jobs.checkAssets(
      projectOf(assetOf(FP_PHOTO, 'photo-1', { macos: '/Users/x/photo-1.jpg' })),
    );

    expect(submitsOf(world.current())).toEqual([]);
    expect(world.diagnostics).toEqual([
      expect.objectContaining({
        code: 'asset-location-missing',
        kind: 'job',
        fingerprint: FP_PHOTO,
      }),
    ]);
  });

  it('leaves an asset already recorded alone, and does not probe one that is being probed', async () => {
    const world = createWorld();
    await record(world, 'opfs:media/p.jpg', FP_PHOTO, photo);
    const project = projectOf(
      assetOf(FP_PHOTO, 'photo-1', { windows: 'C:\\media\\photo-1.jpg' }),
      assetOf(FP_VIDEO, 'photo-2', { windows: 'C:\\media\\photo-2.jpg' }),
    );

    world.jobs.checkAssets(project);
    world.jobs.checkAssets(project);

    expect(
      submitsOf(world.current())
        .slice(1)
        .map((message) => message.input),
    ).toEqual([{ location: 'C:\\media\\photo-2.jpg' }]);
  });

  it('probes nothing after dispose, and a probe answered after it reports nothing', async () => {
    const world = createWorld();
    const project = projectOf(assetOf(FP_PHOTO, 'photo-1', { windows: 'C:\\media\\photo-1.jpg' }));
    world.jobs.checkAssets(project);

    world.jobs.dispose();
    await settle();
    world.jobs.checkAssets(project);

    expect(submitsOf(world.current())).toHaveLength(1);
    expect(world.diagnostics).toEqual([]);
  });
});
