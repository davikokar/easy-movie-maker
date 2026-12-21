import type { MediaAccess } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FIXTURE_MEDIA, fixtureBytes } from '../fixtures/index';
import { CACHE_INDEX_NAME } from './cache';
import { createMediaJobClient } from './client';
import type { MediaJobClient } from './client';
import { runJobHost, startMediaJobWorker } from './host';
import { PREPARED_AUDIO_INDEX_NAME, openPreparedAudioCache } from './prepared-audio-cache';
import type * as PreparedAudioCacheModule from './prepared-audio-cache';
import {
  describeReceived,
  isJobOutput,
  parseJobHostMessage,
  parseJobWorkerMessage,
} from './protocol';
import type { JobPort, JobWorkerMessage } from './protocol';
import { JobFailure, createJobScheduler } from './scheduler';
import type { JobScheduler } from './scheduler';

// Transparent: only records the options each open is given.
vi.mock('./prepared-audio-cache', async (importOriginal) => {
  const original = await importOriginal<typeof PreparedAudioCacheModule>();
  return { ...original, openPreparedAudioCache: vi.fn(original.openPreparedAudioCache) };
});

const FINGERPRINT = `fp1-1-${'a'.repeat(64)}`;

const thumbnailInput = (n: number, extra: Record<string, unknown> = {}) => ({
  location: `thumb-${n}`,
  fingerprint: FINGERPRINT,
  media: 'photo',
  rotation: 0,
  side: 96,
  ...extra,
});

const submitMessage = (input: unknown, kind: unknown = 'thumbnail', extra = {}) => ({
  type: 'submit',
  id: 4,
  kind,
  input,
  priority: 'normal',
  ...extra,
});

const preparedAudioInput = (extra: Record<string, unknown> = {}) => ({
  location: 'a/b.mp4',
  fingerprint: FINGERPRINT,
  ...extra,
});

const preparedAudioSubmit = (input: unknown) => submitMessage(input, 'prepared-audio');

const probeOutput = { ok: true, value: { size: 1 } };
const thumbnailOutput = { location: 'cache/x.jpg', width: 96, height: 64, cached: false };
const preparedOutput = {
  audio: 'prepared',
  location: 'cache/pcm1-x.pcm',
  frames: 48_000,
  cached: false,
};

describe('parseJobHostMessage', () => {
  it('reads each valid message into exactly its fields', () => {
    expect(parseJobHostMessage(submitMessage({ location: 'a/b.mp4' }, 'probe'))).toEqual({
      type: 'submit',
      id: 4,
      kind: 'probe',
      input: { location: 'a/b.mp4' },
      priority: 'normal',
    });
    expect(parseJobHostMessage(submitMessage(thumbnailInput(1)))).toEqual({
      type: 'submit',
      id: 4,
      kind: 'thumbnail',
      input: thumbnailInput(1),
      priority: 'normal',
    });
    expect(
      parseJobHostMessage(
        submitMessage(
          thumbnailInput(2, { media: 'video', rotation: 270, side: 384, time: 250_000 }),
        ),
      ),
    ).toMatchObject({ input: { media: 'video', rotation: 270, side: 384, time: 250_000 } });
    expect(parseJobHostMessage({ type: 'cancel', id: 0 })).toEqual({ type: 'cancel', id: 0 });
    expect(parseJobHostMessage({ type: 'dispose', id: 'ignored' })).toEqual({ type: 'dispose' });
    expect(parseJobHostMessage({ type: 'set-priority', id: 9, priority: 'user' })).toEqual({
      type: 'set-priority',
      id: 9,
      priority: 'user',
    });
  });

  it('reads a prepared-audio submit into exactly its two fields, at the length limits (WP1)', () => {
    const longest = { location: 'l'.repeat(4096), fingerprint: 'f'.repeat(128) };

    expect(parseJobHostMessage(preparedAudioSubmit(preparedAudioInput({ extra: 1 })))).toEqual({
      type: 'submit',
      id: 4,
      kind: 'prepared-audio',
      input: { location: 'a/b.mp4', fingerprint: FINGERPRINT },
      priority: 'normal',
    });
    expect(parseJobHostMessage(preparedAudioSubmit(longest))).toMatchObject({
      type: 'submit',
      input: longest,
    });
  });

  it('names all three kinds when a submit names another (WP1)', () => {
    const parsed = parseJobHostMessage(submitMessage({ location: 'a' }, 'render'));

    expect(parsed).toMatchObject({ type: 'invalid-submit', id: 4 });
    const reason = parsed && 'reason' in parsed ? parsed.reason : '';
    expect(
      ['probe', 'thumbnail', 'prepared-audio'].filter((kind) => !reason.includes(kind)),
    ).toEqual([]);
  });

  it('copies no field it does not read', () => {
    const parsed = parseJobHostMessage(
      submitMessage({ location: 'a', extra: 1, nested: { deep: true } }, 'probe', { more: 2 }),
    );

    expect(parsed).toEqual({
      type: 'submit',
      id: 4,
      kind: 'probe',
      input: { location: 'a' },
      priority: 'normal',
    });
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a number', 5],
    ['a string', 'submit'],
    ['an array', [{ type: 'cancel', id: 1 }]],
    ['a function', () => undefined],
    ['an empty object', {}],
    ['an unknown type', { type: 'stats', id: 1 }],
    ['a type that is not a string', { type: 7, id: 1 }],
    ['a cancel without an id', { type: 'cancel' }],
    ['a negative id', { type: 'cancel', id: -1 }],
    ['a fractional id', { type: 'cancel', id: 1.5 }],
    ['a NaN id', { type: 'cancel', id: Number.NaN }],
    ['an infinite id', { type: 'cancel', id: Number.POSITIVE_INFINITY }],
    ['an unsafe id', { type: 'cancel', id: 2 ** 53 }],
    ['a string id', { type: 'cancel', id: '1' }],
    ['a set-priority with an unknown priority', { type: 'set-priority', id: 1, priority: 'high' }],
    ['a set-priority without a priority', { type: 'set-priority', id: 1 }],
    ['a huge type', { type: 'x'.repeat(10_000_000), id: 1 }],
  ])('refuses %s', (_name, data) => {
    expect(parseJobHostMessage(data)).toBeUndefined();
  });

  it.each([
    ['an unknown kind', submitMessage({ location: 'a' }, 'render')],
    ['no kind', submitMessage({ location: 'a' }, undefined)],
    ['a bad priority', submitMessage({ location: 'a' }, 'probe', { priority: 'high' })],
    ['no priority', submitMessage({ location: 'a' }, 'probe', { priority: undefined })],
    ['a null input', submitMessage(null, 'probe')],
    ['an array input', submitMessage([{ location: 'a' }], 'probe')],
    ['a huge array input', submitMessage(new Array<string>(10_000_000).fill('a'), 'probe')],
    ['a probe with no location', submitMessage({}, 'probe')],
    ['a probe with an empty location', submitMessage({ location: '' }, 'probe')],
    ['a probe with a numeric location', submitMessage({ location: 3 }, 'probe')],
    ['a probe with a 10 MB location', submitMessage({ location: 'a'.repeat(10_000_000) }, 'probe')],
    ['a probe with a 4 097-unit location', submitMessage({ location: 'a'.repeat(4097) }, 'probe')],
    ['a thumbnail with no location', submitMessage(thumbnailInput(1, { location: undefined }))],
    [
      'a thumbnail with no fingerprint',
      submitMessage(thumbnailInput(1, { fingerprint: undefined })),
    ],
    [
      'a thumbnail with an empty fingerprint',
      submitMessage(thumbnailInput(1, { fingerprint: '' })),
    ],
    [
      'a thumbnail with a 129-unit fingerprint',
      submitMessage(thumbnailInput(1, { fingerprint: 'f'.repeat(129) })),
    ],
    ['a thumbnail of another media', submitMessage(thumbnailInput(1, { media: 'audio' }))],
    ['a thumbnail with a rotation of 45', submitMessage(thumbnailInput(1, { rotation: 45 }))],
    ['a thumbnail with a rotation as text', submitMessage(thumbnailInput(1, { rotation: '90' }))],
    ['a thumbnail with a side of 100', submitMessage(thumbnailInput(1, { side: 100 }))],
    ['a thumbnail with a side as text', submitMessage(thumbnailInput(1, { side: '96' }))],
    ['a thumbnail with a negative time', submitMessage(thumbnailInput(1, { time: -1 }))],
    ['a thumbnail with a fractional time', submitMessage(thumbnailInput(1, { time: 0.5 }))],
    ['a thumbnail with a NaN time', submitMessage(thumbnailInput(1, { time: Number.NaN }))],
    [
      'a thumbnail with an infinite time',
      submitMessage(thumbnailInput(1, { time: Number.POSITIVE_INFINITY })),
    ],
    ['a thumbnail with a time as text', submitMessage(thumbnailInput(1, { time: '5' }))],
    ['a prepared-audio with no input', preparedAudioSubmit(undefined)],
    ['a prepared-audio with an array input', preparedAudioSubmit([preparedAudioInput()])],
    [
      'a prepared-audio with no location',
      preparedAudioSubmit(preparedAudioInput({ location: undefined })),
    ],
    [
      'a prepared-audio with an empty location',
      preparedAudioSubmit(preparedAudioInput({ location: '' })),
    ],
    [
      'a prepared-audio with a numeric location',
      preparedAudioSubmit(preparedAudioInput({ location: 3 })),
    ],
    [
      'a prepared-audio with a 4 097-unit location',
      preparedAudioSubmit(preparedAudioInput({ location: 'a'.repeat(4097) })),
    ],
    [
      'a prepared-audio with no fingerprint',
      preparedAudioSubmit(preparedAudioInput({ fingerprint: undefined })),
    ],
    [
      'a prepared-audio with an empty fingerprint',
      preparedAudioSubmit(preparedAudioInput({ fingerprint: '' })),
    ],
    [
      'a prepared-audio with a numeric fingerprint',
      preparedAudioSubmit(preparedAudioInput({ fingerprint: 5 })),
    ],
    [
      'a prepared-audio with a 129-unit fingerprint',
      preparedAudioSubmit(preparedAudioInput({ fingerprint: 'f'.repeat(129) })),
    ],
    [
      'a prepared-audio input read through the prototype chain',
      preparedAudioSubmit(Object.create(preparedAudioInput()) as unknown),
    ],
  ])('answers %s as an invalid submit of its id', (_name, data) => {
    expect(parseJobHostMessage(data)).toMatchObject({ type: 'invalid-submit', id: 4 });
  });

  it('reads nothing through the prototype chain', () => {
    expect(parseJobHostMessage(Object.create({ type: 'cancel', id: 1 }))).toBeUndefined();
    expect(
      parseJobHostMessage(Object.assign(Object.create({ location: 'a' }), { x: 1 }) as unknown),
    ).toBeUndefined();
    class Cancel {
      type = 'cancel';
      id = 1;
    }
    expect(parseJobHostMessage(new Cancel())).toBeUndefined();
    expect(
      parseJobHostMessage(submitMessage(Object.create({ location: 'a' }) as unknown, 'probe')),
    ).toMatchObject({ type: 'invalid-submit' });
  });

  it('keeps a __proto__ key from reaching the result or the global prototype', () => {
    const parsed = parseJobHostMessage(
      JSON.parse(
        '{"type":"submit","id":4,"kind":"probe","priority":"user","__proto__":{"type":"cancel"},' +
          '"input":{"location":"a","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}}',
      ),
    );

    expect(parsed).toEqual({
      type: 'submit',
      id: 4,
      kind: 'probe',
      input: { location: 'a' },
      priority: 'user',
    });
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(
      parseJobHostMessage(JSON.parse('{"__proto__":{"type":"cancel","id":1}}')),
    ).toBeUndefined();
  });
});

describe('parseJobWorkerMessage', () => {
  it('reads each valid message', () => {
    expect(parseJobWorkerMessage({ type: 'progress', id: 1, fraction: 0.5 })).toEqual({
      type: 'progress',
      id: 1,
      fraction: 0.5,
    });
    expect(parseJobWorkerMessage({ type: 'done', id: 1, output: probeOutput })).toEqual({
      type: 'done',
      id: 1,
      output: probeOutput,
    });
    expect(
      parseJobWorkerMessage({ type: 'failed', id: 1, code: 'job-timeout', message: 'slow' }),
    ).toEqual({ type: 'failed', id: 1, code: 'job-timeout', message: 'slow' });
    expect(parseJobWorkerMessage({ type: 'cancelled', id: 3 })).toEqual({
      type: 'cancelled',
      id: 3,
    });
    expect(parseJobWorkerMessage({ type: 'invalid-message', received: 'x' })).toEqual({
      type: 'invalid-message',
      received: 'x',
    });
  });

  it.each([
    ['null', null],
    ['an unknown type', { type: 'stats', id: 1 }],
    ['a progress below 0', { type: 'progress', id: 1, fraction: -0.1 }],
    ['a progress above 1', { type: 'progress', id: 1, fraction: 1.1 }],
    ['a NaN progress', { type: 'progress', id: 1, fraction: Number.NaN }],
    ['a progress with no id', { type: 'progress', fraction: 0.5 }],
    ['a done without an output', { type: 'done', id: 1 }],
    ['a done with a string output', { type: 'done', id: 1, output: 'x' }],
    ['a failed with an unknown code', { type: 'failed', id: 1, code: 'weird', message: 'm' }],
    ['a failed with no message', { type: 'failed', id: 1, code: 'failed' }],
    [
      'a failed with a huge message',
      { type: 'failed', id: 1, code: 'failed', message: 'm'.repeat(1025) },
    ],
    ['a cancelled with a negative id', { type: 'cancelled', id: -2 }],
    [
      'an invalid-message with a long report',
      { type: 'invalid-message', received: 'r'.repeat(65) },
    ],
    ['a prototype-only message', Object.create({ type: 'cancelled', id: 1 })],
  ])('refuses %s', (_name, data) => {
    expect(parseJobWorkerMessage(data)).toBeUndefined();
  });
});

describe('isJobOutput and describeReceived', () => {
  it('checks an output against the shape of its kind', () => {
    expect(isJobOutput('probe', probeOutput)).toBe(true);
    expect(isJobOutput('probe', thumbnailOutput)).toBe(false);
    expect(isJobOutput('thumbnail', thumbnailOutput)).toBe(true);
    expect(isJobOutput('thumbnail', { ...thumbnailOutput, width: 0 })).toBe(false);
    expect(isJobOutput('thumbnail', { ...thumbnailOutput, cached: 'no' })).toBe(false);
    expect(isJobOutput('thumbnail', probeOutput)).toBe(false);
    expect(isJobOutput('thumbnail', null)).toBe(false);
  });

  it('checks a prepared-audio output against its two shapes (WP1)', () => {
    expect(isJobOutput('prepared-audio', preparedOutput)).toBe(true);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, cached: true })).toBe(true);
    expect(isJobOutput('prepared-audio', { audio: 'none' })).toBe(true);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, audio: 'other' })).toBe(false);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, location: undefined })).toBe(false);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, location: 5 })).toBe(false);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, cached: 'no' })).toBe(false);
    expect(isJobOutput('prepared-audio', { ...preparedOutput, cached: undefined })).toBe(false);
    for (const frames of [0, -1, 1.5, Number.NaN, 2 ** 53, '48000', undefined]) {
      expect(isJobOutput('prepared-audio', { ...preparedOutput, frames })).toBe(false);
    }
    expect(isJobOutput('prepared-audio', {})).toBe(false);
    expect(isJobOutput('prepared-audio', null)).toBe(false);
    expect(isJobOutput('prepared-audio', probeOutput)).toBe(false);
    expect(isJobOutput('prepared-audio', thumbnailOutput)).toBe(false);
    expect(isJobOutput('probe', preparedOutput)).toBe(false);
    expect(isJobOutput('thumbnail', preparedOutput)).toBe(false);
  });

  it('reports a message by its type, cut to 64 units, else by its typeof', () => {
    expect(describeReceived({ type: 'nope' })).toBe('nope');
    expect(describeReceived({ type: 't'.repeat(100) })).toBe('t'.repeat(64));
    expect(describeReceived({ type: 5 })).toBe('object');
    expect(describeReceived(7)).toBe('number');
    expect(describeReceived(null)).toBe('object');
  });
});

interface FakeRun {
  readonly location: string;
  readonly signal: AbortSignal;
  report(fraction: number): void;
  resolve(output: unknown): void;
  reject(error: unknown): void;
}

interface Rig {
  readonly client: MediaJobClient;
  readonly scheduler: JobScheduler;
  /** What the worker sent, as received. */
  readonly received: JobWorkerMessage[];
  /** What the client sent, each cloned at the moment of sending. */
  readonly sent: Record<string, unknown>[];
  readonly runs: FakeRun[];
  /** Posts straight to the worker, as a hostile or buggy page would. */
  raw(message: unknown): void;
  runOf(location: string): FakeRun;
}

const closers: (() => void)[] = [];

afterEach(() => {
  while (closers.length > 0) closers.pop()?.();
  vi.unstubAllGlobals();
});

// A real MessageChannel clones every message, so a non-cloneable one fails the test.
function createRig(concurrency = 2): Rig {
  const channel = new MessageChannel();
  closers.push(() => {
    channel.port1.close();
    channel.port2.close();
  });
  const scheduler = createJobScheduler({ concurrency });
  const runs: FakeRun[] = [];
  const received: JobWorkerMessage[] = [];
  const sent: Record<string, unknown>[] = [];

  runJobHost(channel.port2, {
    scheduler,
    build: (message) => ({
      key: JSON.stringify([message.kind, message.input]),
      run: (signal, report) =>
        new Promise<unknown>((resolve, reject) => {
          const location = message.input.location;
          runs.push({ location, signal, report, resolve, reject });
          signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    }),
  });
  channel.port1.addEventListener('message', (event) => {
    received.push(event.data as JobWorkerMessage);
  });
  const page: JobPort = {
    postMessage(message) {
      sent.push(structuredClone(message) as Record<string, unknown>);
      channel.port1.postMessage(message);
    },
    addEventListener: (type, listener) => {
      channel.port1.addEventListener(type, listener as EventListener);
    },
  };
  const client = createMediaJobClient(page);
  closers.push(() => {
    client.dispose();
    scheduler.dispose();
  });

  return {
    client,
    scheduler,
    received,
    sent,
    runs,
    raw: (message) => {
      channel.port1.postMessage(message);
    },
    runOf: (location) => {
      const run = runs.find((candidate) => candidate.location === location);
      if (run === undefined) throw new Error(`no run for ${location}`);
      return run;
    },
  };
}

const terminal = (message: JobWorkerMessage) =>
  message.type === 'done' || message.type === 'failed' || message.type === 'cancelled';

const idOf = (message: JobWorkerMessage) => ('id' in message ? message.id : undefined);

/** Lets every message in flight arrive. */
async function settleMessages(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await new Promise((resolve) => setTimeout(resolve, 5));
}

describe('the client and the host over a MessageChannel', () => {
  it('gives each job exactly one outcome, its own, with nothing after it', async () => {
    const rig = createRig(2);
    const handles = [0, 1, 2].map((n) => rig.client.submit('probe', { location: `p${n}` }));

    await vi.waitFor(() => {
      expect(rig.runs.map((run) => run.location)).toEqual(['p0', 'p1']);
    });
    rig.runOf('p0').resolve({ ok: true, value: 0 });
    rig.runOf('p1').resolve({ ok: true, value: 1 });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(3);
    });
    rig.runOf('p2').resolve({ ok: true, value: 2 });

    const outcomes = await Promise.all(handles.map((handle) => handle.outcome));
    expect(outcomes).toEqual([
      { status: 'done', output: { ok: true, value: 0 } },
      { status: 'done', output: { ok: true, value: 1 } },
      { status: 'done', output: { ok: true, value: 2 } },
    ]);
    await settleMessages();
    const terminals = rig.received.filter(terminal);
    expect(terminals.map(idOf).sort()).toEqual([0, 1, 2]);
    for (const id of [0, 1, 2]) {
      const last = rig.received.filter((message) => idOf(message) === id).at(-1);
      expect(last && terminal(last)).toBe(true);
    }
  });

  it('shares one run between two submissions of one job and answers both', async () => {
    const rig = createRig(2);
    const first = rig.client.submit('probe', { location: 'same' });
    const second = rig.client.submit('probe', { location: 'same' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });
    rig.runOf('same').resolve({ ok: true, value: 'x' });

    expect((await first.outcome).status).toBe('done');
    expect((await second.outcome).status).toBe('done');
    expect(rig.runs).toHaveLength(1);
  });

  it('carries a prepared-audio job to its output and fails an output of another shape (WP1)', async () => {
    const rig = createRig(2);
    const prepared = rig.client.submit('prepared-audio', preparedAudioInput({ location: 'pa1' }));
    const wrong = rig.client.submit('prepared-audio', preparedAudioInput({ location: 'pa2' }));
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(2);
    });

    rig.runOf('pa1').resolve(preparedOutput);
    rig.runOf('pa2').resolve(thumbnailOutput);

    expect(await prepared.outcome).toEqual({ status: 'done', output: preparedOutput });
    expect(await wrong.outcome).toMatchObject({ status: 'failed', code: 'failed' });
  });

  it('delivers progress in order, before the outcome, never decreasing', async () => {
    const rig = createRig(1);
    const fractions: number[] = [];
    const handle = rig.client.submit(
      'probe',
      { location: 'p' },
      { onProgress: (f) => fractions.push(f) },
    );
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });
    const run = rig.runOf('p');
    run.report(0.25);
    await vi.waitFor(() => {
      expect(fractions).toEqual([0.25]);
    });
    run.report(0.5);
    run.report(0.4);
    run.report(0.75);
    await vi.waitFor(() => {
      expect(fractions.at(-1)).toBe(0.75);
    });
    run.resolve({ ok: true, value: 1 });
    await handle.outcome;
    run.report(1);
    await settleMessages();

    expect(fractions).toEqual([0.25, 0.75]);
    const kinds = rig.received.map((message) => message.type);
    expect(kinds.lastIndexOf('progress')).toBeLessThan(kinds.indexOf('done'));
  });

  it('cancels a queued job at once, without starting it', async () => {
    const rig = createRig(1);
    const running = rig.client.submit('probe', { location: 'a' });
    const queued = rig.client.submit('probe', { location: 'b' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });

    queued.cancel();
    queued.cancel();

    expect(await queued.outcome).toEqual({ status: 'cancelled' });
    rig.runOf('a').resolve({ ok: true, value: 0 });
    expect((await running.outcome).status).toBe('done');
    await settleMessages();
    expect(rig.runs.map((run) => run.location)).toEqual(['a']);
    expect(rig.sent.filter((message) => message.type === 'cancel')).toHaveLength(1);
  });

  it('aborts a running job on cancel and answers cancelled whatever the run later does', async () => {
    const rig = createRig(1);
    const handle = rig.client.submit('probe', { location: 'a' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });

    handle.cancel();

    expect(await handle.outcome).toEqual({ status: 'cancelled' });
    expect(rig.runOf('a').signal.aborted).toBe(true);
    rig.runOf('a').resolve({ ok: true, value: 'late' });
    await settleMessages();
    expect(rig.received.filter(terminal)).toEqual([{ type: 'cancelled', id: 0 }]);
  });

  it('starts a job whose priority was raised before the others of its rank', async () => {
    const rig = createRig(1);
    const blocker = rig.client.submit('probe', { location: 'blocker' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });
    rig.client.submit('probe', { location: 'x' }, { priority: 'background' });
    const y = rig.client.submit('probe', { location: 'y' }, { priority: 'background' });
    y.setPriority('user');
    await settleMessages();

    rig.runOf('blocker').resolve({ ok: true, value: 0 });
    await blocker.outcome;
    await vi.waitFor(() => {
      expect(rig.runs.map((run) => run.location)).toEqual(['blocker', 'y']);
    });
  });

  it('fails a job with the code it threw, or failed for anything else, with a bounded message', async () => {
    const rig = createRig(3);
    const coded = rig.client.submit('probe', { location: 'coded' });
    const plain = rig.client.submit('probe', { location: 'plain' });
    const odd = rig.client.submit('probe', { location: 'odd' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(3);
    });

    rig.runOf('coded').reject(new JobFailure('source-unavailable', 'no picture'));
    rig.runOf('plain').reject(new Error('x'.repeat(5000)));
    rig.runOf('odd').reject(new JobFailure('not-a-code', 'odd'));

    expect(await coded.outcome).toEqual({
      status: 'failed',
      code: 'source-unavailable',
      message: 'no picture',
    });
    const plainOutcome = await plain.outcome;
    expect(plainOutcome).toMatchObject({ status: 'failed', code: 'failed' });
    expect(plainOutcome.status === 'failed' && plainOutcome.message).toHaveLength(512);
    expect(await odd.outcome).toEqual({ status: 'failed', code: 'failed', message: 'odd' });
  });

  it('answers a malformed submit with invalid-input and runs nothing', async () => {
    const rig = createRig(2);

    rig.raw({ type: 'submit', id: 7, kind: 'thumbnail', input: {}, priority: 'user' });
    await vi.waitFor(() => {
      expect(rig.received).toHaveLength(1);
    });

    expect(rig.received[0]).toMatchObject({ type: 'failed', id: 7, code: 'invalid-input' });
    expect(rig.runs).toEqual([]);
  });

  it('answers what is not a message with invalid-message and goes on', async () => {
    const rig = createRig(2);

    rig.raw({ type: 'nope' });
    rig.raw({ type: 'x'.repeat(1000) });
    rig.raw(42);
    rig.raw({ type: 'cancel', id: -1 });
    const handle = rig.client.submit('probe', { location: 'a' });
    await vi.waitFor(() => {
      expect(rig.received.filter((m) => m.type === 'invalid-message')).toHaveLength(4);
    });
    rig.runOf('a').resolve({ ok: true, value: 1 });

    expect(rig.received.filter((m) => m.type === 'invalid-message')).toEqual([
      { type: 'invalid-message', received: 'nope' },
      { type: 'invalid-message', received: 'x'.repeat(64) },
      { type: 'invalid-message', received: 'number' },
      { type: 'invalid-message', received: 'cancel' },
    ]);
    expect((await handle.outcome).status).toBe('done');
  });

  it('refuses a second submit of a live id and keeps the first job whole', async () => {
    const rig = createRig(2);
    const handle = rig.client.submit('probe', { location: 'a' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });

    rig.raw({ type: 'submit', id: 0, kind: 'probe', input: { location: 'b' }, priority: 'user' });
    rig.raw({ type: 'submit', id: 0, kind: 'thumbnail', input: {}, priority: 'user' });
    await vi.waitFor(() => {
      expect(rig.received.filter((m) => m.type === 'invalid-message')).toHaveLength(2);
    });
    rig.runOf('a').resolve({ ok: true, value: 1 });
    await handle.outcome;
    await settleMessages();

    expect(rig.runs).toHaveLength(1);
    expect(rig.received.filter(terminal)).toHaveLength(1);
  });

  it('ignores a cancel or a priority change for an id it does not hold', async () => {
    const rig = createRig(2);
    const handle = rig.client.submit('probe', { location: 'a' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });
    rig.runOf('a').resolve({ ok: true, value: 1 });
    await handle.outcome;

    handle.cancel();
    handle.setPriority('user');
    rig.raw({ type: 'cancel', id: 99 });
    rig.raw({ type: 'set-priority', id: 99, priority: 'user' });
    await settleMessages();

    expect(rig.received.map((message) => message.type)).toEqual(['done']);
  });

  it('settles every job as cancelled on dispose, aborts the running one, and then does nothing', async () => {
    const rig = createRig(1);
    const handles = ['a', 'b', 'c'].map((location) => rig.client.submit('probe', { location }));
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(1);
    });

    rig.client.dispose();
    rig.client.dispose();

    expect(await Promise.all(handles.map((handle) => handle.outcome))).toEqual([
      { status: 'cancelled' },
      { status: 'cancelled' },
      { status: 'cancelled' },
    ]);
    const late = rig.client.submit('probe', { location: 'late' });
    expect(await late.outcome).toEqual({ status: 'cancelled' });
    await vi.waitFor(() => {
      expect(rig.runOf('a').signal.aborted).toBe(true);
    });
    await settleMessages();
    expect(rig.runs.map((run) => run.location)).toEqual(['a']);
    expect(rig.sent.filter((message) => message.type === 'submit')).toHaveLength(3);
    expect(rig.scheduler.stats()).toMatchObject({ queued: 0, running: 0, keys: 0 });
  });

  it('never reuses an id, whatever has settled', async () => {
    const rig = createRig(4);
    for (let round = 0; round < 25; round += 1) {
      const handle = rig.client.submit('probe', { location: `r${round}` });
      await vi.waitFor(() => {
        expect(rig.runs).toHaveLength(round + 1);
      });
      if (round % 2 === 0) rig.runOf(`r${round}`).resolve({ ok: true, value: round });
      else handle.cancel();
      await handle.outcome;
    }

    const ids = rig.sent.filter((m) => m.type === 'submit').map((message) => message.id);
    expect(ids).toHaveLength(25);
    expect(new Set(ids).size).toBe(25);
  });

  it('survives structured cloning in every message either way', async () => {
    const rig = createRig(2);
    const thumb = rig.client.submit(
      'thumbnail',
      { ...thumbnailInput(1), media: 'video', rotation: 90, time: 1_000_000 } as never,
      { priority: 'user' },
    );
    const probe = rig.client.submit('probe', { location: 'p' }, { priority: 'background' });
    await vi.waitFor(() => {
      expect(rig.runs).toHaveLength(2);
    });
    probe.setPriority('normal');
    rig.runOf('thumb-1').report(0.5);
    rig.runOf('thumb-1').resolve(thumbnailOutput);
    probe.cancel();
    await Promise.all([thumb.outcome, probe.outcome]);
    await settleMessages();

    expect(rig.sent.map((message) => message.type).sort()).toEqual([
      'cancel',
      'set-priority',
      'submit',
      'submit',
    ]);
    for (const message of [...rig.sent, ...rig.received]) {
      expect(structuredClone(message)).toEqual(message);
      expect(parseJobHostMessage(message) ?? parseJobWorkerMessage(message)).toBeDefined();
    }
  });
});

interface FakePort extends JobPort {
  readonly posted: unknown[];
  deliver(data: unknown): void;
  emit(type: 'error' | 'messageerror'): void;
}

function createFakePort(throwOn?: (message: unknown) => boolean): FakePort {
  const listeners: Record<string, ((event: { data?: unknown }) => void)[]> = {};
  const posted: unknown[] = [];
  return {
    posted,
    postMessage(message) {
      if (throwOn?.(message)) throw new DOMException('not cloneable', 'DataCloneError');
      posted.push(message);
    },
    addEventListener(type, listener) {
      (listeners[type] ??= []).push(listener);
    },
    deliver(data) {
      for (const listener of listeners['message'] ?? []) listener({ data });
    },
    emit(type) {
      for (const listener of listeners[type] ?? []) listener({});
    },
  };
}

describe('the client against a worker that misbehaves', () => {
  it('resolves once, and ignores unknown ids, malformed messages, and what follows an outcome', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const handle = client.submit('probe', { location: 'a' });

    port.deliver({ type: 'done', id: 5, output: probeOutput });
    port.deliver({ type: 'progress', id: 0, fraction: 7 });
    port.deliver('junk');
    port.deliver({ type: 'done', id: 0, output: probeOutput });
    port.deliver({ type: 'failed', id: 0, code: 'failed', message: 'late' });
    port.deliver({ type: 'cancelled', id: 0 });

    expect(await handle.outcome).toEqual({ status: 'done', output: probeOutput });
  });

  it('fails a job whose output has the wrong shape for its kind', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const handle = client.submit('thumbnail', thumbnailInput(1) as never);

    port.deliver({ type: 'done', id: 0, output: probeOutput });

    expect(await handle.outcome).toMatchObject({ status: 'failed', code: 'failed' });
  });

  it('fails a job at once when the port cannot send it, and a throwing listener changes nothing', async () => {
    const port = createFakePort((message) => (message as { type: string }).type === 'submit');
    const client = createMediaJobClient(port);
    const handle = client.submit('probe', { location: 'a' });

    expect(await handle.outcome).toMatchObject({ status: 'failed', code: 'failed' });

    const quiet = createFakePort();
    const second = createMediaJobClient(quiet);
    const listened = second.submit(
      'probe',
      { location: 'b' },
      {
        onProgress: () => {
          throw new Error('listener');
        },
      },
    );
    quiet.deliver({ type: 'progress', id: 0, fraction: 0.5 });
    quiet.deliver({ type: 'done', id: 0, output: probeOutput });
    expect((await listened.outcome).status).toBe('done');
  });

  it('ignores every message after dispose', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const handle = client.submit('probe', { location: 'a' });

    client.dispose();
    port.deliver({ type: 'done', id: 0, output: probeOutput });

    expect(await handle.outcome).toEqual({ status: 'cancelled' });
    expect(port.posted).toEqual([
      { type: 'submit', id: 0, kind: 'probe', input: { location: 'a' }, priority: 'normal' },
      { type: 'dispose' },
    ]);
  });
});

describe('the client when the worker dies or breaks', () => {
  const dead = { status: 'failed', code: 'worker-failed' };

  it.each(['error', 'messageerror'] as const)(
    'settles every pending job once as worker-failed on %s, then fails later submits',
    async (type) => {
      const port = createFakePort();
      const client = createMediaJobClient(port);
      const handles = [0, 1, 2].map((n) => client.submit('probe', { location: `a${n}` }));
      const outcomes = handles.map((handle) => {
        const seen: unknown[] = [];
        void handle.outcome.then((outcome) => seen.push(outcome));
        return seen;
      });

      port.emit(type);
      port.emit(type);
      // A valid answer that arrives late is not a second outcome.
      port.deliver({ type: 'done', id: 0, output: probeOutput });
      await Promise.resolve();

      for (const handle of handles) expect(await handle.outcome).toMatchObject(dead);
      expect(outcomes.map((seen) => seen.length)).toEqual([1, 1, 1]);

      const posted = port.posted.length;
      const later = client.submit('probe', { location: 'b' });
      expect(await later.outcome).toMatchObject(dead);
      later.cancel();
      later.setPriority('user');
      expect(port.posted).toHaveLength(posted);
    },
  );

  it('fails the one job whose final message is malformed, with invalid-message, and keeps the others', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const bad = client.submit('probe', { location: 'a' });
    const badFailed = client.submit('probe', { location: 'b' });
    const good = client.submit('probe', { location: 'c' });

    port.deliver({ type: 'progress', id: 0, fraction: 7 });
    port.deliver({ type: 'done', id: 0, output: 'not an output' });
    port.deliver({ type: 'failed', id: 1, code: 'no-such-code', message: 'x' });
    port.deliver({ type: 'done', id: 2, output: probeOutput });

    expect(await bad.outcome).toMatchObject({ status: 'failed', code: 'invalid-message' });
    expect(await badFailed.outcome).toMatchObject({ status: 'failed', code: 'invalid-message' });
    expect(await good.outcome).toEqual({ status: 'done', output: probeOutput });
  });

  it('keeps a job pending when only a progress report is malformed', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const handle = client.submit('probe', { location: 'a' });

    port.deliver({ type: 'progress', id: 0, fraction: 7 });
    port.deliver({ type: 'done', id: 0, output: probeOutput });

    expect((await handle.outcome).status).toBe('done');
  });

  it('keeps the answer of a job that was already settled when the worker dies', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const first = client.submit('probe', { location: 'a' });
    const second = client.submit('probe', { location: 'b' });

    port.deliver({ type: 'done', id: 0, output: probeOutput });
    port.emit('error');

    expect((await first.outcome).status).toBe('done');
    expect(await second.outcome).toMatchObject(dead);
  });

  it('stays cancelled when the worker breaks after dispose', async () => {
    const port = createFakePort();
    const client = createMediaJobClient(port);
    const handle = client.submit('probe', { location: 'a' });

    client.dispose();
    port.emit('error');

    expect(await handle.outcome).toEqual({ status: 'cancelled' });
    expect(await client.submit('probe', { location: 'b' }).outcome).toEqual({
      status: 'cancelled',
    });
  });
});

describe('the host job limit and dispose', () => {
  function limited(maxLiveJobs: number) {
    const port = createFakePort();
    const scheduler = createJobScheduler({ concurrency: 1 });
    closers.push(() => {
      scheduler.dispose();
    });
    let built = 0;
    runJobHost(port, {
      scheduler,
      maxLiveJobs,
      build: () => {
        built += 1;
        return {
          run: (signal) =>
            new Promise<unknown>((_resolve, reject) => {
              signal.addEventListener('abort', () => {
                reject(new Error('aborted'));
              });
            }),
        };
      },
    });
    const submit = (id: number) =>
      port.deliver({
        type: 'submit',
        id,
        kind: 'probe',
        input: { location: `a${id}` },
        priority: 'normal',
      });
    return { port, submit, built: () => built };
  }

  it('answers busy beyond the limit and accepts again once a job has been answered', async () => {
    const { port, submit, built } = limited(2);

    submit(0);
    submit(1);
    submit(2);
    expect(port.posted).toEqual([expect.objectContaining({ type: 'failed', id: 2, code: 'busy' })]);
    expect(built()).toBe(2);

    port.deliver({ type: 'cancel', id: 0 });
    await vi.waitFor(() => {
      expect(port.posted).toContainEqual({ type: 'cancelled', id: 0 });
    });
    submit(3);
    expect(built()).toBe(3);
  });

  it('answers cancelled once to a submit after dispose and builds nothing', async () => {
    const { port, submit, built } = limited(10);

    port.deliver({ type: 'dispose' });
    submit(5);
    port.deliver({ type: 'submit', id: 6, kind: 'nope', input: {}, priority: 'normal' });

    expect(port.posted).toEqual([
      { type: 'cancelled', id: 5 },
      { type: 'cancelled', id: 6 },
    ]);
    expect(built()).toBe(0);
  });

  it.each([
    ['a valid submit', { kind: 'probe', input: { location: 'again' } }],
    ['an invalid submit', { kind: 'nope', input: {} }],
  ])('gives %s that reuses a live id after dispose no outcome of its own', async (_name, again) => {
    const { port, submit } = limited(10);
    submit(7);

    port.deliver({ type: 'dispose' });
    port.deliver({ type: 'submit', id: 7, priority: 'normal', ...again });

    expect(port.posted).toEqual([{ type: 'invalid-message', received: 'submit' }]);
    await vi.waitFor(() => {
      expect(port.posted).toContainEqual({ type: 'cancelled', id: 7 });
    });
    expect(port.posted.filter((message) => (message as { id?: number }).id === 7)).toEqual([
      { type: 'cancelled', id: 7 },
    ]);
  });
});

describe('the host against a port that cannot send', () => {
  it('answers failed when a done message cannot be cloned, so the job still has one outcome', async () => {
    const port = createFakePort((message) => (message as { type: string }).type === 'done');
    const scheduler = createJobScheduler({ concurrency: 1 });
    closers.push(() => {
      scheduler.dispose();
    });
    runJobHost(port, {
      scheduler,
      build: () => ({ run: () => Promise.resolve(() => 'not data') }),
    });

    port.deliver({
      type: 'submit',
      id: 1,
      kind: 'probe',
      input: { location: 'a' },
      priority: 'user',
    });

    await vi.waitFor(() => {
      expect(port.posted).toEqual([
        { type: 'failed', id: 1, code: 'failed', message: 'The output could not be sent' },
      ]);
    });
  });

  it('survives a message whose fields throw when read', async () => {
    const port = createFakePort();
    const scheduler = createJobScheduler();
    closers.push(() => {
      scheduler.dispose();
    });
    runJobHost(port, { scheduler, build: () => ({ run: () => Promise.resolve(1) }) });
    const hostile = new Proxy(
      {},
      {
        getPrototypeOf() {
          throw new Error('hostile');
        },
      },
    );

    expect(() => {
      port.deliver(hostile);
    }).not.toThrow();
    expect(port.posted).toEqual([{ type: 'invalid-message', received: 'object' }]);
  });
});

/** A whole prepared file of `frames` silent frames. */
function preparedFileBytes(frames: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(32 + frames * 8);
  const view = new DataView(bytes.buffer);
  bytes.set([...'MMPCMF32'].map((character) => character.charCodeAt(0)));
  view.setUint32(8, 1, true);
  view.setUint32(12, 32, true);
  view.setUint32(16, 48_000, true);
  view.setUint32(20, 2, true);
  view.setBigUint64(24, BigInt(frames), true);
  return bytes;
}

describe('startMediaJobWorker', () => {
  const access = { open: vi.fn() } as unknown as MediaAccess;
  const appPaths = {} as never;

  it('refuses a concurrency or a budget that is not a positive integer', () => {
    const port = createFakePort();

    expect(() => {
      startMediaJobWorker(port, { access, appPaths, concurrency: 0 });
    }).toThrow(RangeError);
    expect(() => {
      startMediaJobWorker(port, { access, appPaths, cacheBudgetBytes: 0 });
    }).toThrow(RangeError);
    expect(() => {
      startMediaJobWorker(port, { access, appPaths, cacheBudgetBytes: 1.5 });
    }).toThrow(RangeError);
  });

  it('fails a probe job as environment-unsupported without opening anything when crypto.subtle is missing', async () => {
    vi.stubGlobal('crypto', {});
    const port = createFakePort();
    startMediaJobWorker(port, { access, appPaths });

    port.deliver({
      type: 'submit',
      id: 0,
      kind: 'probe',
      input: { location: 'a' },
      priority: 'user',
    });

    await vi.waitFor(() => {
      expect(port.posted).toHaveLength(1);
    });
    expect(port.posted[0]).toMatchObject({
      type: 'failed',
      id: 0,
      code: 'environment-unsupported',
    });
    expect(access.open).not.toHaveBeenCalled();
  });

  it('fails a thumbnail job with a bad fingerprint as invalid-input, opening no cache and no source', async () => {
    const port = createFakePort();
    startMediaJobWorker(port, { access, appPaths });

    port.deliver({
      type: 'submit',
      id: 3,
      kind: 'thumbnail',
      input: thumbnailInput(1, { fingerprint: 'not-a-fingerprint' }),
      priority: 'normal',
    });

    await vi.waitFor(() => {
      expect(port.posted).toHaveLength(1);
    });
    expect(port.posted[0]).toMatchObject({ type: 'failed', id: 3, code: 'invalid-input' });
    expect(access.open).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    'refuses a prepared-audio budget of %s (WP2)',
    (budget) => {
      expect(() => {
        startMediaJobWorker(createFakePort(), {
          access,
          appPaths,
          preparedAudioBudgetBytes: budget,
        });
      }).toThrow(RangeError);
    },
  );

  it('accepts the two budgets independently, each at its smallest', () => {
    expect(() => {
      startMediaJobWorker(createFakePort(), {
        access,
        appPaths,
        cacheBudgetBytes: 1,
        preparedAudioBudgetBytes: 1,
      });
    }).not.toThrow();
  });

  it('fails a prepared-audio job with a bad fingerprint as invalid-input, opening no cache and no source (WP2)', async () => {
    const port = createFakePort();
    startMediaJobWorker(port, { access, appPaths });

    port.deliver({
      type: 'submit',
      id: 6,
      kind: 'prepared-audio',
      input: preparedAudioInput({ fingerprint: 'not-a-fingerprint' }),
      priority: 'normal',
    });

    await vi.waitFor(() => {
      expect(port.posted).toHaveLength(1);
    });
    expect(port.posted[0]).toMatchObject({ type: 'failed', id: 6, code: 'invalid-input' });
    expect(access.open).not.toHaveBeenCalled();
  });

  it('answers a stored prepared file as a hit, opening the prepared-audio cache only for that job (WP2)', async () => {
    const platform = createFakePlatform();
    const stores: string[] = [];
    const appPathsSpy = {
      store: (area: 'cache' | 'data' | 'recovery') => {
        stores.push(area);
        return platform.appPaths.store(area);
      },
    };
    const location = `memory:app/cache/pcm1-${FINGERPRINT}.pcm`;
    platform.memory.files.set(location, { bytes: preparedFileBytes(5), modified: 0 });
    const port = createFakePort();
    startMediaJobWorker(port, {
      access: platform.mediaAccess,
      appPaths: appPathsSpy as never,
    });
    const beforeAnyJob = stores.length;

    port.deliver({
      type: 'submit',
      id: 7,
      kind: 'prepared-audio',
      input: preparedAudioInput(),
      priority: 'normal',
    });

    await vi.waitFor(() => {
      expect(port.posted).toHaveLength(2);
    });
    expect(beforeAnyJob).toBe(0);
    expect(stores).toContain('cache');
    expect(port.posted).toEqual([
      { type: 'progress', id: 7, fraction: 1 },
      {
        type: 'done',
        id: 7,
        output: { audio: 'prepared', location, frames: 5, cached: true },
      },
    ]);
  });

  it.each([
    ['its default, 2 GiB, when none is given', undefined, 2_147_483_648],
    ['the budget given, apart from the thumbnail cache’s', 4096, 4096],
  ])('opens the prepared-audio cache with %s (WP2)', async (_name, given, expected) => {
    const platform = createFakePlatform();
    platform.memory.files.set(`memory:app/cache/pcm1-${FINGERPRINT}.pcm`, {
      bytes: preparedFileBytes(5),
      modified: 0,
    });
    const port = createFakePort();
    startMediaJobWorker(port, {
      access: platform.mediaAccess,
      appPaths: platform.appPaths,
      cacheBudgetBytes: 7,
      ...(given === undefined ? {} : { preparedAudioBudgetBytes: given }),
    });
    vi.mocked(openPreparedAudioCache).mockClear();

    port.deliver({
      type: 'submit',
      id: 3,
      kind: 'prepared-audio',
      input: preparedAudioInput(),
      priority: 'normal',
    });

    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 3 });
    });
    expect(vi.mocked(openPreparedAudioCache)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(openPreparedAudioCache).mock.calls[0]?.[0]).toMatchObject({
      budgetBytes: expected,
    });
  });

  it('opens no cache for a probe job (WP2)', async () => {
    const platform = createFakePlatform();
    const stores: string[] = [];
    const appPathsSpy = {
      store: (area: 'cache' | 'data' | 'recovery') => {
        stores.push(area);
        return platform.appPaths.store(area);
      },
    };
    const port = createFakePort();
    startMediaJobWorker(port, { access: platform.mediaAccess, appPaths: appPathsSpy as never });

    port.deliver({
      type: 'submit',
      id: 5,
      kind: 'probe',
      input: { location: 'memory:media/missing' },
      priority: 'user',
    });

    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 5 });
    });
    expect(stores).toEqual([]);
  });

  it('tries the prepared-audio cache open again at the next job after it failed (WP2)', async () => {
    const platform = createFakePlatform();
    const location = `memory:app/cache/pcm1-${FINGERPRINT}.pcm`;
    platform.memory.files.set(location, { bytes: preparedFileBytes(5), modified: 0 });
    let lists = 0;
    const flaky = {
      store: (area: 'cache' | 'data' | 'recovery') =>
        new Proxy(platform.appPaths.store(area), {
          get(target, property) {
            if (property !== 'list') return Reflect.get(target, property) as unknown;
            return () => {
              lists += 1;
              return lists === 1
                ? Promise.resolve({ ok: false, failure: { code: 'io-error', message: 'list' } })
                : target.list();
            };
          },
        }),
    };
    const port = createFakePort();
    startMediaJobWorker(port, { access: platform.mediaAccess, appPaths: flaky as never });
    const submit = (id: number): void => {
      port.deliver({
        type: 'submit',
        id,
        kind: 'prepared-audio',
        input: preparedAudioInput(),
        priority: 'normal',
      });
    };

    submit(1);
    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'failed', id: 1 });
    });
    submit(2);
    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 2 });
    });

    expect(port.posted.at(-1)).toEqual({
      type: 'done',
      id: 2,
      output: { audio: 'prepared', location, frames: 5, cached: true },
    });
  });

  it('answers a video without an audio track as none, and stores nothing (WP2)', async () => {
    const platform = createFakePlatform();
    const fixture = FIXTURE_MEDIA.find((candidate) => candidate.name === 'video-h264');
    if (!fixture) throw new Error('no video-h264 fixture');
    platform.memory.files.set('memory:media/video-h264', {
      bytes: fixtureBytes(fixture) as Uint8Array<ArrayBuffer>,
      modified: 0,
    });
    const port = createFakePort();
    startMediaJobWorker(port, { access: platform.mediaAccess, appPaths: platform.appPaths });

    port.deliver({
      type: 'submit',
      id: 8,
      kind: 'prepared-audio',
      input: preparedAudioInput({ location: 'memory:media/video-h264' }),
      priority: 'normal',
    });

    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 8 });
    });
    expect(port.posted.at(-1)).toEqual({ type: 'done', id: 8, output: { audio: 'none' } });
    const stored = [...platform.memory.files.keys()].filter((key) => key.includes('pcm1-'));
    expect(stored).toEqual([]);
  });

  it('runs prepared-audio jobs under the worker’s concurrency: with 1, the second waits for the first (WP2)', async () => {
    const platform = createFakePlatform();
    const fixture = FIXTURE_MEDIA.find((candidate) => candidate.name === 'video-h264');
    if (!fixture) throw new Error('no video-h264 fixture');
    for (const name of ['first', 'second']) {
      platform.memory.files.set(`memory:media/${name}`, {
        bytes: fixtureBytes(fixture) as Uint8Array<ArrayBuffer>,
        modified: 0,
      });
    }
    const gate: { release: () => void } = { release: () => undefined };
    const held = new Promise<void>((resolve) => {
      gate.release = resolve;
    });
    const opens: string[] = [];
    const access: MediaAccess = {
      async open(where, options) {
        opens.push(where);
        if (where === 'memory:media/first') await held;
        return platform.mediaAccess.open(where, options);
      },
    };
    const port = createFakePort();
    startMediaJobWorker(port, { access, appPaths: platform.appPaths, concurrency: 1 });

    port.deliver({
      type: 'submit',
      id: 1,
      kind: 'prepared-audio',
      input: preparedAudioInput({ location: 'memory:media/first' }),
      priority: 'normal',
    });
    port.deliver({
      type: 'submit',
      id: 2,
      kind: 'prepared-audio',
      input: preparedAudioInput({
        location: 'memory:media/second',
        fingerprint: `fp1-2-${'b'.repeat(64)}`,
      }),
      priority: 'normal',
    });
    await vi.waitFor(() => {
      expect(opens).toContain('memory:media/first');
    });
    const whileHeld = opens.filter((where) => where.startsWith('memory:media/'));
    gate.release();

    await vi.waitFor(() => {
      expect(
        port.posted.filter((message) => (message as { type: string }).type === 'done'),
      ).toHaveLength(2);
    });
    expect(whileHeld).toEqual(['memory:media/first']);
  });

  it('writes the thumbnail cache’s recency index when it is disposed, and opens no other cache (G62)', async () => {
    const platform = createFakePlatform();
    const photo = FIXTURE_MEDIA.find((candidate) => candidate.name === 'photo-no-exif');
    if (!photo) throw new Error('no photo-no-exif fixture');
    const entry = `thumb1-${FINGERPRINT}-s96.jpg`;
    platform.memory.files.set(`memory:app/cache/${entry}`, {
      bytes: fixtureBytes(photo) as Uint8Array<ArrayBuffer>,
      modified: 0,
    });
    const port = createFakePort();
    startMediaJobWorker(port, { access: platform.mediaAccess, appPaths: platform.appPaths });
    port.deliver({
      type: 'submit',
      id: 1,
      kind: 'thumbnail',
      input: thumbnailInput(1),
      priority: 'normal',
    });
    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 1 });
    });
    const index = `memory:app/cache/${CACHE_INDEX_NAME}`;
    expect(platform.memory.files.has(index)).toBe(false);

    port.deliver({ type: 'dispose' });

    await vi.waitFor(() => {
      expect(platform.memory.files.has(index)).toBe(true);
    });
    const written = JSON.parse(new TextDecoder().decode(platform.memory.files.get(index)?.bytes));
    expect(Object.keys((written as { used: object }).used)).toEqual([entry]);
    expect(platform.memory.files.has(`memory:app/cache/${PREPARED_AUDIO_INDEX_NAME}`)).toBe(false);
  });

  it('writes the prepared-audio cache’s recency index when it is disposed, and opens no other cache (G62)', async () => {
    const platform = createFakePlatform();
    const entry = `pcm1-${FINGERPRINT}.pcm`;
    platform.memory.files.set(`memory:app/cache/${entry}`, {
      bytes: preparedFileBytes(5),
      modified: 0,
    });
    const port = createFakePort();
    startMediaJobWorker(port, { access: platform.mediaAccess, appPaths: platform.appPaths });
    port.deliver({
      type: 'submit',
      id: 1,
      kind: 'prepared-audio',
      input: preparedAudioInput(),
      priority: 'normal',
    });
    await vi.waitFor(() => {
      expect(port.posted.at(-1)).toMatchObject({ type: 'done', id: 1 });
    });
    const index = `memory:app/cache/${PREPARED_AUDIO_INDEX_NAME}`;
    expect(platform.memory.files.has(index)).toBe(false);

    port.deliver({ type: 'dispose' });

    await vi.waitFor(() => {
      expect(platform.memory.files.has(index)).toBe(true);
    });
    const written = JSON.parse(new TextDecoder().decode(platform.memory.files.get(index)?.bytes));
    expect(Object.keys((written as { used: object }).used)).toEqual([entry]);
    expect(platform.memory.files.has(`memory:app/cache/${CACHE_INDEX_NAME}`)).toBe(false);
  });
});
