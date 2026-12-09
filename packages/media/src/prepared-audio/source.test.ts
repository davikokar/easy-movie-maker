import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MediaAccess, MediaReader, PlatformFailureCode } from '@moviemaker/platform';
import { createFakePlatform } from '@moviemaker/platform/testing';
import type { FakePlatform } from '@moviemaker/platform/testing';

import type { LockManagerLike } from '../jobs/locks';
import { preparedAudioLockName } from '../jobs/prepared-audio-cache';
import { encodePcm1Header, encodePcm1Samples } from './pcm-format';
import { createPreparedAudioSource, createPreparedAudioSourceWith } from './source';
import type { MediaPreparedAudio, MediaPreparedAudioSource } from './source';

const FRAMES = 1_000;
const FINGERPRINT = `fp1-12345-${'ab'.repeat(32)}`;
const ENTRY = `memory:app/cache/pcm1-${FINGERPRINT}.pcm`;
const LOCK_NAME = preparedAudioLockName(FINGERPRINT);

afterEach(() => {
  vi.unstubAllGlobals();
});

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Samples {
  readonly left: Float32Array;
  readonly right: Float32Array;
}

/** Distinct, seeded samples, so a wrong offset or a swapped channel shows. */
function samples(frames: number, seed: number): Samples {
  const random = mulberry32(seed);
  return {
    left: Float32Array.from({ length: frames }, () => random() * 2 - 1),
    right: Float32Array.from({ length: frames }, () => random() * 2 - 1),
  };
}

function fileOf({ left, right }: Samples): Uint8Array {
  const body = encodePcm1Samples(left, right);
  const file = new Uint8Array(32 + body.length);
  file.set(encodePcm1Header(left.length));
  file.set(body, 32);
  return file;
}

function interleaved({ left, right }: Samples): Float32Array {
  const both = new Float32Array(left.length * 2);
  left.forEach((value, i) => {
    both[i * 2] = value;
    both[i * 2 + 1] = right[i]!;
  });
  return both;
}

function seed(platform: FakePlatform, bytes: Uint8Array): void {
  platform.memory.files.set(ENTRY, {
    bytes: bytes.slice() as Uint8Array<ArrayBuffer>,
    modified: 0,
  });
}

function seedSamples(platform: FakePlatform, frames: number, seedValue: number): Samples {
  const made = samples(frames, seedValue);
  seed(platform, fileOf(made));
  return made;
}

/** A fake `navigator.locks` that logs every grant and release in `log`. */
function createFakeLocks(log: string[]) {
  const held = new Map<string, number>();
  const requests: { name: string; mode: string | undefined; signal: boolean }[] = [];
  const control = { refuse: false };
  const manager: LockManagerLike = {
    request(name, options, callback) {
      log.push('lock-requested');
      requests.push({ name, mode: options.mode, signal: options.signal !== undefined });
      if (control.refuse) return Promise.reject(new Error('refused'));
      if (options.signal?.aborted) return Promise.reject(new DOMException('', 'AbortError'));
      return Promise.resolve().then(async () => {
        held.set(name, (held.get(name) ?? 0) + 1);
        log.push('lock-held');
        try {
          return await callback({ name });
        } finally {
          held.set(name, (held.get(name) ?? 0) - 1);
          log.push('lock-released');
        }
      });
    },
  };
  return { manager, requests, control, held: (name: string) => held.get(name) ?? 0 };
}

interface Counters {
  opens: number;
  readerCloses: number;
  /** Each read as `[start, end)`. */
  reads: [number, number][];
}

interface Hooks {
  /** Runs when an open begins, before the platform answers. */
  onOpen?: () => void;
  /** Runs at each read, in turn; a code refuses the read, a throw throws it. */
  onRead?: (n: number) => PlatformFailureCode | undefined;
}

/** A `MediaAccess` over the fake platform that logs opens, reads, and closes. */
function loggingAccess(
  platform: FakePlatform,
  log: string[],
  counters: Counters,
  hooks: Hooks,
): MediaAccess {
  return {
    async open(location, options) {
      log.push('open');
      counters.opens += 1;
      hooks.onOpen?.();
      const opened = await platform.mediaAccess.open(location, options);
      if (!opened.ok) return opened;
      const inner = opened.value;
      let reads = 0;
      const reader: MediaReader = {
        size: inner.size,
        async read(start, end, readOptions) {
          counters.reads.push([start, end]);
          const code = hooks.onRead?.(reads++);
          if (code) return { ok: false, failure: { code, message: `refused: ${code}` } };
          return inner.read(start, end, readOptions);
        },
        close() {
          log.push('reader-closed');
          counters.readerCloses += 1;
          inner.close();
        },
      };
      return { ok: true, value: reader };
    },
  };
}

function setup(hooks: Hooks = {}) {
  const platform = createFakePlatform();
  const log: string[] = [];
  const counters: Counters = { opens: 0, readerCloses: 0, reads: [] };
  const locks = createFakeLocks(log);
  const access = loggingAccess(platform, log, counters, hooks);
  const source = createPreparedAudioSourceWith({
    access,
    appPaths: platform.appPaths,
    locks: () => locks.manager,
  });
  return { platform, log, counters, locks, access, source };
}

/** Lets the lock's release, which settles over a few microtasks, come through. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function openOk(
  source: MediaPreparedAudioSource,
  signal?: AbortSignal,
): Promise<MediaPreparedAudio> {
  const opened = await source.open(FINGERPRINT, { signal });
  if (!opened.ok) throw new Error(`open failed: ${opened.failure.code}`);
  return opened.value;
}

async function readOk(audio: MediaPreparedAudio, start: number, length: number) {
  const into = new Float32Array(length * 2).fill(99);
  const result = await audio.read(start, into);
  if (!result.ok) throw new Error(`read failed: ${result.failure.code}`);
  return { frames: result.value, into };
}

describe('opening a prepared file (RD1)', () => {
  it('gives 48 kHz stereo with the frame count of the header, under a shared lock named for the fingerprint', async () => {
    const rig = setup();
    seedSamples(rig.platform, FRAMES, 1);

    const audio = await openOk(rig.source);

    expect([audio.sampleRate, audio.channels, audio.frames]).toEqual([48_000, 2, FRAMES]);
    expect(rig.locks.requests).toEqual([{ name: LOCK_NAME, mode: 'shared', signal: false }]);
    expect(rig.locks.held(LOCK_NAME)).toBe(1);
  });

  it('takes the lock before it opens the file, and closes the reader before it releases the lock', async () => {
    const rig = setup();
    seedSamples(rig.platform, FRAMES, 2);

    const audio = await openOk(rig.source);
    await readOk(audio, 0, 10);
    audio.close();
    await settle();

    expect(rig.log).toEqual([
      'lock-requested',
      'lock-held',
      'open',
      'reader-closed',
      'lock-released',
    ]);
    expect(rig.counters.reads).toEqual([
      [0, 32],
      [32, 112],
    ]);
  });

  it('answers not-prepared for a missing file and holds nothing afterwards', async () => {
    const rig = setup();

    const opened = await rig.source.open(FINGERPRINT);
    await settle();

    expect(opened).toMatchObject({ ok: false, failure: { code: 'not-prepared' } });
    expect(rig.locks.held(LOCK_NAME)).toBe(0);
    expect(rig.log).toEqual(['lock-requested', 'lock-held', 'open', 'lock-released']);
  });

  it('answers not-prepared, without a lock or an open, for a name that is no fingerprint', async () => {
    const rig = setup();

    const opened = await rig.source.open('../../etc/passwd');

    expect(opened).toMatchObject({ ok: false, failure: { code: 'not-prepared' } });
    expect(rig.log).toEqual([]);
  });

  const good = fileOf(samples(5, 3));
  const withByte = (index: number, value: number): Uint8Array => {
    const bytes = good.slice();
    bytes[index] = value;
    return bytes;
  };

  it.each([
    ['an empty file', new Uint8Array(0)],
    ['a file shorter than its header', good.slice(0, 31)],
    ['a bad magic', withByte(0, 0x4e)],
    ['a bad format version', withByte(8, 2)],
    ['a bad header length', withByte(12, 33)],
    ['a bad sample rate', withByte(16, 0x45)],
    ['a bad channel count', withByte(20, 1)],
    ['zero frames', withByte(24, 0)],
    ['a size one byte over', new Uint8Array([...good, 0])],
    ['a size one byte under', good.slice(0, good.length - 1)],
  ])(
    'answers invalid for %s, closes the reader, releases the lock, and deletes nothing',
    async (_name, bytes) => {
      const rig = setup();
      seed(rig.platform, bytes);

      const opened = await rig.source.open(FINGERPRINT);
      await settle();

      expect(opened).toMatchObject({ ok: false, failure: { code: 'invalid' } });
      expect(rig.counters.readerCloses).toBe(1);
      expect(rig.locks.held(LOCK_NAME)).toBe(0);
      expect(rig.platform.memory.files.get(ENTRY)?.bytes).toEqual(bytes);
    },
  );

  it('answers aborted, with no lock requested, when the signal fired before the call', async () => {
    const rig = setup();
    seed(rig.platform, good);

    const opened = await rig.source.open(FINGERPRINT, { signal: AbortSignal.abort() });

    expect(opened).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(rig.log).toEqual([]);
  });

  it('answers aborted and releases the lock when the signal fires while the file opens', async () => {
    const controller = new AbortController();
    const rig = setup({ onOpen: () => controller.abort() });
    seed(rig.platform, good);

    const opened = await rig.source.open(FINGERPRINT, { signal: controller.signal });
    await settle();

    expect(opened).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(rig.locks.held(LOCK_NAME)).toBe(0);
  });

  it('answers aborted, without opening the file, when the signal fires while the lock is requested', async () => {
    const controller = new AbortController();
    const rig = setup();
    seed(rig.platform, good);
    const aborting: LockManagerLike = {
      request() {
        controller.abort();
        return Promise.reject(new DOMException('', 'AbortError'));
      },
    };
    const source = createPreparedAudioSourceWith({
      access: rig.access,
      appPaths: rig.platform.appPaths,
      locks: () => aborting,
    });

    const opened = await source.open(FINGERPRINT, { signal: controller.signal });

    expect(opened).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(rig.counters.opens).toBe(0);
  });

  it.each<PlatformFailureCode>(['permission-denied', 'io-error', 'changed'])(
    'answers io-error when the file cannot be opened: %s',
    async (code) => {
      const platform = createFakePlatform();
      const log: string[] = [];
      const locks = createFakeLocks(log);
      const source = createPreparedAudioSourceWith({
        access: { open: () => Promise.resolve({ ok: false, failure: { code, message: code } }) },
        appPaths: platform.appPaths,
        locks: () => locks.manager,
      });

      const opened = await source.open(FINGERPRINT);
      await settle();

      expect(opened).toMatchObject({ ok: false, failure: { code: 'io-error' } });
      expect(locks.held(LOCK_NAME)).toBe(0);
    },
  );

  it('answers io-error, closes the reader, and releases the lock when the header cannot be read', async () => {
    const rig = setup({ onRead: () => 'io-error' });
    seed(rig.platform, good);

    const opened = await rig.source.open(FINGERPRINT);
    await settle();

    expect(opened).toMatchObject({ ok: false, failure: { code: 'io-error' } });
    expect(rig.counters.readerCloses).toBe(1);
    expect(rig.locks.held(LOCK_NAME)).toBe(0);
  });

  it('answers aborted when the header read is aborted', async () => {
    const rig = setup({ onRead: () => 'aborted' });
    seed(rig.platform, good);

    const opened = await rig.source.open(FINGERPRINT);

    expect(opened).toMatchObject({ ok: false, failure: { code: 'aborted' } });
  });

  it('closes the reader and releases the lock when the platform throws', async () => {
    const rig = setup({
      onRead: () => {
        throw new Error('boom');
      },
    });
    seed(rig.platform, good);

    await expect(rig.source.open(FINGERPRINT)).rejects.toThrow('boom');
    await settle();

    expect(rig.counters.readerCloses).toBe(1);
    expect(rig.locks.held(LOCK_NAME)).toBe(0);
  });

  it('reads without a lock where there is no lock manager or the request is refused', async () => {
    const platform = createFakePlatform();
    const made = seedSamples(platform, 20, 4);
    const refused = createFakeLocks([]);
    refused.control.refuse = true;
    const base = { access: platform.mediaAccess, appPaths: platform.appPaths };
    const sources = [
      createPreparedAudioSourceWith({ ...base, locks: () => undefined }),
      createPreparedAudioSourceWith({ ...base, locks: () => refused.manager }),
    ];

    const results: Float32Array[] = [];
    for (const source of sources) {
      const audio = await openOk(source);
      results.push((await readOk(audio, 0, 20)).into);
      audio.close();
    }

    expect(results).toEqual([interleaved(made), interleaved(made)]);
  });
});

describe('the public factory', () => {
  it('reads without a lock where navigator has none', async () => {
    vi.stubGlobal('navigator', {});
    const platform = createFakePlatform();
    const made = seedSamples(platform, 4, 12);
    const source = createPreparedAudioSource({
      access: platform.mediaAccess,
      appPaths: platform.appPaths,
    });

    const audio = await openOk(source);
    const { into } = await readOk(audio, 0, 4);
    audio.close();

    expect(into).toEqual(interleaved(made));
  });

  it('takes a shared lock from navigator.locks when it has one, and releases it at close', async () => {
    const log: string[] = [];
    const locks = createFakeLocks(log);
    vi.stubGlobal('navigator', { locks: locks.manager });
    const platform = createFakePlatform();
    seedSamples(platform, 4, 13);
    const source = createPreparedAudioSource({
      access: platform.mediaAccess,
      appPaths: platform.appPaths,
    });

    const audio = await openOk(source);
    const during = locks.held(LOCK_NAME);
    audio.close();
    await settle();

    expect(locks.requests).toEqual([{ name: LOCK_NAME, mode: 'shared', signal: false }]);
    expect([during, locks.held(LOCK_NAME)]).toEqual([1, 0]);
  });
});

describe('reading a range (RD2)', () => {
  async function opened(frames = FRAMES, seedValue = 5) {
    const rig = setup();
    const made = seedSamples(rig.platform, frames, seedValue);
    const audio = await openOk(rig.source);
    return { rig, audio, both: interleaved(made) };
  }

  it('fills the range from the file with one range read and resolves its frame count', async () => {
    const { rig, audio, both } = await opened();

    const { frames, into } = await readOk(audio, 100, 50);

    expect(frames).toBe(50);
    expect(into).toEqual(both.subarray(200, 300));
    expect(rig.counters.reads.slice(1)).toEqual([[32 + 100 * 8, 32 + 150 * 8]]);
  });

  it('zero-fills what lies past the end and resolves only the frames from the file', async () => {
    const { rig, audio, both } = await opened();

    const { frames, into } = await readOk(audio, FRAMES - 10, 25);

    expect(frames).toBe(10);
    expect(into.subarray(0, 20)).toEqual(both.subarray((FRAMES - 10) * 2));
    expect(into.subarray(20)).toEqual(new Float32Array(30));
    expect(rig.counters.reads.slice(1)).toEqual([[32 + (FRAMES - 10) * 8, 32 + FRAMES * 8]]);
  });

  it.each([
    ['exactly at the end', FRAMES],
    ['past the end', FRAMES + 500],
    ['far past the end', Number.MAX_SAFE_INTEGER],
  ])('fills everything with zeros and reads nothing for a start %s', async (_name, start) => {
    const { rig, audio } = await opened();

    const { frames, into } = await readOk(audio, start, 8);

    expect(frames).toBe(0);
    expect(into).toEqual(new Float32Array(16));
    expect(rig.counters.reads).toHaveLength(1);
  });

  it('resolves 0 and reads nothing for an empty `into`', async () => {
    const { rig, audio } = await opened();

    const result = await audio.read(3, new Float32Array(0));

    expect(result).toEqual({ ok: true, value: 0 });
    expect(rig.counters.reads).toHaveLength(1);
  });

  it('converts little-endian bytes: 1.0 is 00 00 80 3F and −2.0 is 00 00 00 C0', async () => {
    const rig = setup();
    const file = new Uint8Array(32 + 8);
    file.set(encodePcm1Header(1));
    file.set([0x00, 0x00, 0x80, 0x3f, 0x00, 0x00, 0x00, 0xc0], 32);
    seed(rig.platform, file);
    const audio = await openOk(rig.source);

    const { into } = await readOk(audio, 0, 1);

    expect([...into]).toEqual([1, -2]);
  });

  it('answers aborted for a signal that already fired, without reading', async () => {
    const { rig, audio } = await opened();

    const aborted = await audio.read(0, new Float32Array(4), { signal: AbortSignal.abort() });

    expect(aborted).toMatchObject({ ok: false, failure: { code: 'aborted' } });
    expect(rig.counters.reads).toHaveLength(1);
  });

  it('answers io-error when the file has vanished since it was opened', async () => {
    const { rig, audio } = await opened();
    rig.platform.memory.files.delete(ENTRY);

    const vanished = await audio.read(0, new Float32Array(4));

    expect(vanished).toMatchObject({ ok: false, failure: { code: 'io-error' } });
  });

  it('gives 500 seeded ranges the same values as the same frames of a whole read', async () => {
    const { audio, both } = await opened(FRAMES, 6);
    const whole = await readOk(audio, 0, FRAMES);
    const random = mulberry32(7);
    const wrong: string[] = [];

    for (let n = 0; n < 500; n += 1) {
      const start = Math.floor(random() * (FRAMES + 100));
      const length = Math.floor(random() * 300);
      const { frames, into } = await readOk(audio, start, length);
      const available = Math.max(0, Math.min(length, FRAMES - start));
      const expected = new Float32Array(length * 2);
      expected.set(whole.into.subarray(start * 2, (start + available) * 2));
      if (frames !== available || !sameSamples(into, expected)) wrong.push(`${start}+${length}`);
    }

    expect(whole.frames).toBe(FRAMES);
    expect(whole.into).toEqual(both);
    expect(wrong).toEqual([]);
  });
});

function sameSamples(a: Float32Array, b: Float32Array): boolean {
  return a.length === b.length && a.every((value, i) => Object.is(value, b[i]));
}

describe('closing (RD4)', () => {
  it('is idempotent: the reader is closed and the lock released once', async () => {
    const rig = setup();
    seedSamples(rig.platform, 5, 8);
    const audio = await openOk(rig.source);

    audio.close();
    audio.close();
    await settle();

    expect(rig.counters.readerCloses).toBe(1);
    expect(rig.log.filter((entry) => entry === 'lock-released')).toHaveLength(1);
  });

  it('throws on a read after it, whatever the arguments', async () => {
    const rig = setup();
    seedSamples(rig.platform, 5, 9);
    const audio = await openOk(rig.source);
    audio.close();

    await expect(audio.read(0, new Float32Array(2))).rejects.toThrow('closed');
    await expect(audio.read(0, new Float32Array(3))).rejects.toThrow('closed');
  });

  it('resolves a read in flight as aborted', async () => {
    const rig = setup();
    seedSamples(rig.platform, 50, 10);
    const audio = await openOk(rig.source);

    const pending = audio.read(0, new Float32Array(40));
    audio.close();

    expect(await pending).toMatchObject({ ok: false, failure: { code: 'aborted' } });
  });
});

describe('misuse (RD5)', () => {
  it.each([
    ['an odd `into`', 0, 3],
    ['a negative start', -1, 4],
    ['a fractional start', 1.5, 4],
    ['a NaN start', Number.NaN, 4],
    ['an infinite start', Number.POSITIVE_INFINITY, 4],
    ['an unsafe start', 2 ** 53, 4],
  ])('throws a RangeError for %s', async (_name, start, length) => {
    const rig = setup();
    seedSamples(rig.platform, 5, 11);
    const audio = await openOk(rig.source);

    const read = audio.read(start, new Float32Array(length));

    await expect(read).rejects.toBeInstanceOf(RangeError);
    expect(rig.counters.reads).toHaveLength(1);
  });
});
