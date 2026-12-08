import { addAssets, CURRENT_SCHEMA_VERSION, validateProject } from '@moviemaker/core';
import type { NewAsset, Project } from '@moviemaker/core';
import { checkRange, PlatformUsageError } from '@moviemaker/platform';
import type {
  MediaAccess,
  MediaReader,
  PlatformFailure,
  PlatformResult,
} from '@moviemaker/platform';
import { createFakeMediaAccess, createMemoryFiles } from '@moviemaker/platform/testing';
import { describe, expect, it, vi } from 'vitest';

import { FIXTURE_MEDIA, fixtureBytes } from './fixtures/index';
import type { FixtureMedia } from './fixtures/index';
import { probeAsset } from './index';
import type { MediaFailure, MediaResult, ProbedAsset } from './index';

const MIB = 1_048_576;
const GIB = 1_073_741_824;

function fixtureNamed(name: string): FixtureMedia {
  const fixture = FIXTURE_MEDIA.find((candidate) => candidate.name === name);
  if (!fixture) throw new Error(`no fixture ${name}`);
  return fixture;
}

function bytesOf(name: string): Uint8Array<ArrayBuffer> {
  return fixtureBytes(fixtureNamed(name)) as Uint8Array<ArrayBuffer>;
}

function number(fixture: FixtureMedia, key: string): number {
  const value = fixture.made[key];
  if (typeof value !== 'number') throw new Error(`${fixture.name} made.${key} is not a number`);
  return value;
}

function valueOf(result: MediaResult<ProbedAsset>): ProbedAsset {
  if (!result.ok) throw new Error(`expected a value, got ${result.failure.code}`);
  return result.value;
}

function failureOf(result: MediaResult<ProbedAsset>): MediaFailure {
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}

function failure(code: PlatformFailure['code'], message: string): PlatformResult<never> {
  return { ok: false, failure: { code, message } };
}

/** A file's bytes by range, whatever its size; zero where nothing was put. */
interface VirtualFile {
  readonly size: number;
  slice(start: number, end: number): Uint8Array<ArrayBuffer>;
}

function memoryFile(bytes: Uint8Array): VirtualFile {
  return { size: bytes.length, slice: (start, end) => bytes.slice(start, end) };
}

function sparseFile(
  size: number,
  segments: readonly { readonly at: number; readonly bytes: Uint8Array }[],
): VirtualFile {
  return {
    size,
    slice(start, end) {
      const out = new Uint8Array(end - start);
      for (const { at, bytes } of segments) {
        const from = Math.max(start, at);
        const to = Math.min(end, at + bytes.length);
        if (from < to) out.set(bytes.subarray(from - at, to - at), from - start);
      }
      return out;
    },
  };
}

interface VirtualHooks {
  /** Answers a read instead of the bytes: a failure, or a pause that ends with the answer. */
  readonly onRead?: (
    start: number,
    end: number,
    signal: AbortSignal | undefined,
  ) => Promise<PlatformResult<never> | undefined> | PlatformResult<never> | undefined;
}

/** A `MediaAccess` that counts what is opened, closed, and read. */
function createVirtualAccess(files: Record<string, VirtualFile>, hooks: VirtualHooks = {}) {
  const spy = { opens: 0, closes: 0, reads: [] as [number, number][], bytes: 0 };

  function createReader(file: VirtualFile): MediaReader {
    let closed = false;
    return {
      size: file.size,
      async read(start, end, options) {
        if (closed) throw new PlatformUsageError('closed', 'The reader is closed');
        checkRange(start, end, file.size);
        spy.reads.push([start, end]);
        if (options?.signal?.aborted) return failure('aborted', 'Aborted before reading');
        const answer = await hooks.onRead?.(start, end, options?.signal);
        if (answer) return answer;
        if (end - start > 64 * MIB) return failure('too-large', 'the test refuses this read');
        spy.bytes += end - start;
        return { ok: true, value: file.slice(start, end) };
      },
      close() {
        if (!closed) spy.closes += 1;
        closed = true;
      },
    };
  }

  const access: MediaAccess = {
    async open(location, options) {
      if (options?.signal?.aborted) return failure('aborted', 'Aborted before opening');
      const file = files[location];
      if (!file) return failure('not-found', `Nothing at ${location}`);
      spy.opens += 1;
      return { ok: true, value: createReader(file) };
    },
  };
  return { access, spy };
}

function memoryAccess(files: Record<string, Uint8Array<ArrayBuffer>>) {
  const memory = createMemoryFiles();
  for (const [location, bytes] of Object.entries(files)) {
    memory.files.set(`memory:${location}`, { bytes, modified: 0 });
  }
  return createFakeMediaAccess(memory);
}

async function probeFixture(name: string): Promise<ProbedAsset> {
  return valueOf(await probeAsset(memoryAccess({ [name]: bytesOf(name) }), `memory:${name}`));
}

const project: Project = {
  schemaVersion: CURRENT_SCHEMA_VERSION,
  id: 'probe-test',
  name: 'probe-test',
  canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
  defaultFit: 'fit',
  assets: {},
  sequence: [],
  captions: [],
  music: [{ id: 'music-1', volume: 1, clips: [] }],
  narration: { volume: 1, clips: [] },
  ducking: { enabled: true, amount: 0.25 },
};

function videoExpectation(name: string) {
  const fixture = fixtureNamed(name);
  const frames = number(fixture, 'frames');
  const num = number(fixture, 'frameRateNumerator');
  const den = number(fixture, 'frameRateDenominator');
  return {
    mimeType: 'video/mp4',
    duration: Math.round((frames * 1_000_000 * den) / num),
    width: number(fixture, 'width'),
    height: number(fixture, 'height'),
    rotation: number(fixture, 'rotation'),
    frameRate: { num, den },
    videoCodec: expect.stringMatching(/^avc1\.42[0-9a-f]{4}$/),
  };
}

/** ftyp, then an `mdat` box of 64-bit size covering the zeros, then the `moov` of `video-h264-aac` last. */
function moovAtTheEnd(size: number): VirtualFile {
  const source = bytesOf('video-h264-aac');
  const ftyp = source.subarray(0, 28);
  const moov = source.subarray(28, 1881);
  const header = new Uint8Array(16);
  const view = new DataView(header.buffer);
  view.setUint32(0, 1);
  header.set([0x6d, 0x64, 0x61, 0x74], 4);
  view.setBigUint64(8, BigInt(size - ftyp.length - moov.length));
  return sparseFile(size, [
    { at: 0, bytes: ftyp },
    { at: ftyp.length, bytes: header },
    { at: size - moov.length, bytes: moov },
  ]);
}

describe('probeAsset: videos', () => {
  it('reads an MP4 with audio: size, 2 002 000 µs, 30000/1001, codecs, audio stream', async () => {
    const probed = await probeFixture('video-h264-aac');
    const fixture = fixtureNamed('video-h264-aac');

    expect(probed.media).toEqual({
      kind: 'video',
      metadata: {
        ...videoExpectation('video-h264-aac'),
        audio: {
          codec: 'mp4a.40.2',
          sampleRate: number(fixture, 'audioSampleRate'),
          channels: number(fixture, 'audioChannels'),
        },
      },
    });
    expect(probed.media.metadata).toMatchObject({ duration: 2_002_000 });
    expect(probed.size).toBe(bytesOf('video-h264-aac').length);
    expect(probed.diagnostics).toEqual([]);
  });

  it('reads an MP4 without audio and with an integer frame rate', async () => {
    const probed = await probeFixture('video-h264');

    expect(probed.media).toEqual({ kind: 'video', metadata: videoExpectation('video-h264') });
    expect(probed.media.metadata).toMatchObject({ frameRate: { num: 25, den: 1 } });
    expect('audio' in (probed.media.metadata as object)).toBe(false);
  });

  it('reads the rotation of a phone-style portrait video and keeps the coded size', async () => {
    const probed = await probeFixture('video-rotated-90');

    expect(probed.media).toEqual({
      kind: 'video',
      metadata: videoExpectation('video-rotated-90'),
    });
    expect(probed.media.metadata).toMatchObject({ rotation: 90, width: 320, height: 180 });
    expect(probed.diagnostics).toEqual([]);
  });

  it('keeps the rotation of a mirrored video, drops the flip, and says so', async () => {
    const probed = await probeFixture('video-mirrored');

    expect(probed.media).toEqual({ kind: 'video', metadata: videoExpectation('video-mirrored') });
    expect(probed.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(['video-flip-dropped']);
  });

  it('reads an audio-only file: kind, MIME type, codec, rate, channels, a duration near the audio', async () => {
    const probed = await probeFixture('audio-aac');
    const fixture = fixtureNamed('audio-aac');

    expect(probed.media).toEqual({
      kind: 'audio',
      metadata: {
        mimeType: 'audio/mp4',
        duration: expect.any(Number),
        codec: 'mp4a.40.2',
        sampleRate: number(fixture, 'audioSampleRate'),
        channels: number(fixture, 'audioChannels'),
      },
    });
    // AAC pads to whole frames, so the duration is only near what was asked.
    const asked = number(fixture, 'audioRequestedSeconds') * 1_000_000;
    expect(Math.abs((probed.media.metadata as { duration: number }).duration - asked)).toBeLessThan(
      100_000,
    );
  });
});

describe('probeAsset: photos', () => {
  it.each(FIXTURE_MEDIA.filter((fixture) => fixture.name.startsWith('photo-orientation-')))(
    'reads $name: JPEG size and the EXIF orientation that was written',
    async (fixture) => {
      const probed = await probeFixture(fixture.name);

      expect(probed.media).toEqual({
        kind: 'photo',
        metadata: {
          mimeType: 'image/jpeg',
          width: number(fixture, 'width'),
          height: number(fixture, 'height'),
          orientation: number(fixture, 'orientation'),
        },
      });
      expect(probed.diagnostics).toEqual([]);
    },
  );

  it('reads a JPEG without EXIF as orientation 1', async () => {
    const probed = await probeFixture('photo-no-exif');

    expect(probed.media).toEqual({
      kind: 'photo',
      metadata: { mimeType: 'image/jpeg', width: 48, height: 64, orientation: 1 },
    });
  });

  it('reads a PNG', async () => {
    const probed = await probeFixture('photo-png');

    expect(probed.media).toEqual({
      kind: 'photo',
      metadata: { mimeType: 'image/png', width: 40, height: 30, orientation: 1 },
    });
  });

  it('decides photo or video by the first bytes, never by the location', async () => {
    const access = memoryAccess({
      'clip.jpg': bytesOf('video-h264'),
      'picture.mp4': bytesOf('photo-orientation-6'),
    });

    const video = valueOf(await probeAsset(access, 'memory:clip.jpg'));
    const photo = valueOf(await probeAsset(access, 'memory:picture.mp4'));

    expect(video.media.kind).toBe('video');
    expect(photo.media.kind).toBe('photo');
  });

  it('answers a broken JPEG with the photo reader failure, not a container one', async () => {
    const jpegStart = bytesOf('photo-orientation-1').slice(0, 12);

    const result = await probeAsset(memoryAccess({ broken: jpegStart }), 'memory:broken');

    expect(failureOf(result).code).toBe('invalid-media');
    expect(failureOf(result).message).toMatch(/segment|header/i);
  });
});

describe('probeAsset: fingerprints and projects', () => {
  it('gives every fixture a distinct fp1 fingerprint that holds its size', async () => {
    const seen = new Set<string>();
    for (const fixture of FIXTURE_MEDIA) {
      const probed = await probeFixture(fixture.name);

      expect(probed.fingerprint).toMatch(new RegExp(`^fp1-${probed.size}-[0-9a-f]{64}$`));
      expect(probed.size).toBe(fixtureBytes(fixture).length);
      seen.add(probed.fingerprint);
    }
    expect(seen.size).toBe(FIXTURE_MEDIA.length);
  });

  it('makes an asset that a project accepts, for every fixture', async () => {
    const assets: NewAsset[] = [];
    for (const fixture of FIXTURE_MEDIA) {
      const probed = await probeFixture(fixture.name);
      assets.push({
        ...probed.media,
        fingerprint: probed.fingerprint,
        fileName: `${fixture.name}.bin`,
        locations: { windows: `C:\\media\\${fixture.name}.bin` },
      });
    }

    const result = addAssets(project, assets, {
      newId: (() => {
        let next = 0;
        return () => `asset-${(next += 1)}`;
      })(),
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Object.keys(result.project.assets)).toHaveLength(FIXTURE_MEDIA.length);
    expect(validateProject(result.project)).toEqual([]);
  });

  it('gives results that survive structuredClone', async () => {
    const result = await probeAsset(
      memoryAccess({ 'video-mirrored': bytesOf('video-mirrored') }),
      'memory:video-mirrored',
    );

    expect(structuredClone(result)).toEqual(result);
  });
});

describe('probeAsset: rotation direction', () => {
  /** The 3×3 `tkhd` matrix of the first track as 16.16 numbers, found by walking the boxes. */
  function trackMatrix(bytes: Uint8Array): number[] {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    function child(type: string, start: number, end: number): [number, number] {
      for (let at = start; at + 8 <= end;) {
        const size = view.getUint32(at);
        const name = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
        if (name === type) return [at + 8, at + size];
        if (size < 8) break;
        at += size;
      }
      throw new Error(`no ${type} box`);
    }
    const [moovStart, moovEnd] = child('moov', 0, bytes.length);
    const [trakStart, trakEnd] = child('trak', moovStart, moovEnd);
    const [tkhdStart] = child('tkhd', trakStart, trakEnd);
    // Version 0: 4 bytes of version and flags, 20 of times, id, and duration, then 16 more up to the matrix.
    const at = tkhdStart + 40;
    return Array.from({ length: 9 }, (_, index) => view.getInt32(at + 4 * index) / 65_536);
  }

  it('reads 90 for a file whose own matrix turns the picture clockwise by a quarter', async () => {
    const [a, b, , c, d, , x] = trackMatrix(bytesOf('video-rotated-90'));
    // A point (px, py) on a y-down screen goes to (a·px + c·py + x, b·px + d·py + y): with these
    // values the top-left corner (0, 0) lands at (180, 0), the top-right, which is clockwise.
    expect([a, b, c, d]).toEqual([0, 1, -1, 0]);
    expect(x).toBe(180);

    const probed = await probeFixture('video-rotated-90');

    expect((probed.media.metadata as { rotation: number }).rotation).toBe(90);
  });

  it('reads 0 for an unrotated file and flips only a mirrored one', async () => {
    expect(trackMatrix(bytesOf('video-h264')).slice(0, 5)).toEqual([1, 0, 0, 0, 1]);
    expect(trackMatrix(bytesOf('video-mirrored')).slice(0, 5)).toEqual([-1, 0, 0, 0, 1]);

    const plain = await probeFixture('video-h264');
    const mirrored = await probeFixture('video-mirrored');

    expect((plain.media.metadata as { rotation: number }).rotation).toBe(0);
    expect(plain.diagnostics).toEqual([]);
    expect((mirrored.media.metadata as { rotation: number }).rotation).toBe(0);
    expect(mirrored.diagnostics).toHaveLength(1);
  });
});

describe('probeAsset: reads stay bounded', () => {
  it('reads a small fixture no more than twice over, and every read inside the file', async () => {
    const bytes = bytesOf('video-h264-aac');
    const { access, spy } = createVirtualAccess({ 'virtual:small': memoryFile(bytes) });

    valueOf(await probeAsset(access, 'virtual:small'));

    for (const [start, end] of spy.reads) {
      expect(start).toBeGreaterThanOrEqual(0);
      expect(end).toBeLessThanOrEqual(bytes.length);
    }
    // The fingerprint takes the whole file once; the probe takes the head and what the library asks for.
    expect(spy.bytes).toBeLessThanOrEqual(2 * bytes.length + 8);
  });

  it('probes a 1 GiB file whose moov is last without reading the file', async () => {
    const { access, spy } = createVirtualAccess({ 'virtual:big': moovAtTheEnd(GIB + 12_345) });

    const probed = valueOf(await probeAsset(access, 'virtual:big'));

    expect(probed.media).toMatchObject({
      kind: 'video',
      metadata: { duration: 2_002_000, frameRate: { num: 30000, den: 1001 }, width: 320 },
    });
    expect(probed.size).toBe(GIB + 12_345);
    // The fingerprint's 3 MiB plus the head and the moov the library asks for.
    expect(spy.bytes).toBeLessThanOrEqual(3 * MIB + 2 * MIB);
    expect(Math.max(...spy.reads.map(([start, end]) => end - start))).toBeLessThanOrEqual(MIB);
  });

  it('does not hash an unsupported file', async () => {
    const { access, spy } = createVirtualAccess({
      'virtual:big': sparseFile(GIB, [{ at: 0, bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]) }]),
    });

    const result = await probeAsset(access, 'virtual:big');

    expect(failureOf(result).code).toBe('unsupported-media');
    expect(spy.bytes).toBeLessThanOrEqual(8 * MIB);
  });
});

describe('probeAsset: files that are not good media', () => {
  const small = bytesOf('video-h264-aac');

  async function probeBytes(bytes: Uint8Array<ArrayBuffer>): Promise<MediaResult<ProbedAsset>> {
    return probeAsset(memoryAccess({ file: bytes }), 'memory:file');
  }

  function expectTyped(result: MediaResult<ProbedAsset>): void {
    if (result.ok) return;
    expect(['invalid-media', 'unsupported-media']).toContain(result.failure.code);
    expect(result.failure.readFailure).toBeUndefined();
  }

  it('is unsupported-media for an empty file', async () => {
    const result = await probeBytes(new Uint8Array(0));

    expect(failureOf(result).code).toBe('unsupported-media');
  });

  it.each([
    ['1 KiB, inside the moov', small.slice(0, 1024)],
    ['the ftyp box alone', small.slice(0, 28)],
    ['8 bytes', small.slice(0, 8)],
    ['1 byte', small.slice(0, 1)],
  ])('fails a video cut to %s with a typed failure', async (_label, bytes) => {
    const result = await probeBytes(bytes);

    expect(result.ok).toBe(false);
    expectTyped(result);
  });

  it.each([
    ['half', Math.floor(small.length / 2)],
    ['a tenth', Math.floor(small.length / 10)],
    ['all but one byte', small.length - 1],
  ])('answers a video cut to %s with a result, never a throw', async (_label, length) => {
    expectTyped(await probeBytes(small.slice(0, length)));
  });

  it('fails a video whose moov claims to reach past the end of the file', async () => {
    const corrupted = small.slice();
    new DataView(corrupted.buffer).setUint32(28, 0x7fffffff);

    const result = await probeBytes(corrupted);

    expect(result.ok).toBe(false);
    expectTyped(result);
  });

  it('answers 64 seeded random bytes with unsupported-media', async () => {
    let seed = 0x2f6e2b1;
    const noise = new Uint8Array(64);
    for (let index = 0; index < noise.length; index += 1) {
      seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
      noise[index] = seed >>> 24;
    }

    const result = await probeBytes(noise);

    expect(failureOf(result).code).toBe('unsupported-media');
  });

  it('answers 100 seeded single-byte corruptions of a video with a result, never a throw', async () => {
    let seed = 0x51ed270b;
    const next = () => (seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0);
    for (let attempt = 0; attempt < 100; attempt += 1) {
      const corrupted = small.slice();
      corrupted[next() % 1881] = next() >>> 24;

      expectTyped(await probeBytes(corrupted));
    }
  });
});

describe('probeAsset: opening, closing, and failures of the access', () => {
  it('is read-failed with not-found for a missing location', async () => {
    const result = await probeAsset(memoryAccess({}), 'memory:nothing');

    expect(failureOf(result)).toMatchObject({
      code: 'read-failed',
      readFailure: { code: 'not-found' },
    });
  });

  it('carries a failure of the first read', async () => {
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': memoryFile(bytesOf('video-h264')) },
      { onRead: () => failure('io-error', 'the disk went away') },
    );

    const result = await probeAsset(access, 'virtual:file');

    expect(failureOf(result)).toMatchObject({
      code: 'read-failed',
      readFailure: { code: 'io-error', message: 'the disk went away' },
    });
    expect(spy.closes).toBe(1);
  });

  it('carries a failure of a read the container library makes', async () => {
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': moovAtTheEnd(64 * MIB) },
      { onRead: (start) => (start > 0 ? failure('changed', 'the file changed') : undefined) },
    );

    const result = await probeAsset(access, 'virtual:file');

    expect(failureOf(result)).toMatchObject({
      code: 'read-failed',
      readFailure: { code: 'changed' },
    });
    expect(spy.opens).toBe(1);
    expect(spy.closes).toBe(1);
  });

  it('carries a failure of the fingerprint reads, after a good probe', async () => {
    const photo = bytesOf('photo-png');
    let reads = 0;
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': memoryFile(photo) },
      { onRead: () => ((reads += 1) > 2 ? failure('io-error', 'late failure') : undefined) },
    );

    const result = await probeAsset(access, 'virtual:file');

    expect(failureOf(result)).toMatchObject({
      code: 'read-failed',
      readFailure: { code: 'io-error' },
    });
    expect(spy.closes).toBe(1);
  });

  it.each(['video-h264-aac', 'photo-orientation-3', 'audio-aac'])(
    'opens once and closes once for %s',
    async (name) => {
      const { access, spy } = createVirtualAccess({ 'virtual:file': memoryFile(bytesOf(name)) });

      valueOf(await probeAsset(access, 'virtual:file'));

      expect(spy.opens).toBe(1);
      expect(spy.closes).toBe(1);
    },
  );

  it('closes after a failed probe too', async () => {
    const { access, spy } = createVirtualAccess({
      'virtual:file': memoryFile(new Uint8Array([9, 9, 9, 9, 9, 9, 9, 9, 9])),
    });

    const result = await probeAsset(access, 'virtual:file');

    expect(failureOf(result).code).toBe('unsupported-media');
    expect(spy.closes).toBe(1);
  });
});

describe('probeAsset: without crypto.subtle', () => {
  it('throws before opening or reading anything', async () => {
    const { access, spy } = createVirtualAccess({
      'virtual:file': memoryFile(bytesOf('video-h264')),
    });
    vi.stubGlobal('crypto', {});
    try {
      await expect(probeAsset(access, 'virtual:file')).rejects.toThrow('crypto.subtle');
    } finally {
      vi.unstubAllGlobals();
    }

    expect(spy.opens).toBe(0);
    expect(spy.reads).toEqual([]);
  });
});

describe('probeAsset: abort', () => {
  it('reads nothing and opens nothing when the signal is already aborted', async () => {
    const { access, spy } = createVirtualAccess({
      'virtual:file': memoryFile(bytesOf('video-h264')),
    });
    const controller = new AbortController();
    controller.abort();

    const result = await probeAsset(access, 'virtual:file', { signal: controller.signal });

    expect(failureOf(result).code).toBe('aborted');
    expect(spy.opens).toBe(0);
    expect(spy.reads).toEqual([]);
  });

  it('resolves aborted and closes the reader when the signal fires during a read of the container', async () => {
    const controller = new AbortController();
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': moovAtTheEnd(64 * MIB) },
      {
        onRead: (start, _end, signal) => {
          if (start === 0) return undefined;
          return new Promise((resolve) => {
            signal?.addEventListener('abort', () =>
              resolve(failure('aborted', 'Aborted while reading')),
            );
            controller.abort();
          });
        },
      },
    );

    const result = await probeAsset(access, 'virtual:file', { signal: controller.signal });

    expect(failureOf(result).code).toBe('aborted');
    expect(spy.opens).toBe(1);
    expect(spy.closes).toBe(1);
  });

  it('resolves aborted even when the reader ignores the signal and answers with bytes', async () => {
    const controller = new AbortController();
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': moovAtTheEnd(64 * MIB) },
      {
        onRead: (start) => {
          if (start > 0) controller.abort();
          return undefined;
        },
      },
    );

    const result = await probeAsset(access, 'virtual:file', { signal: controller.signal });

    expect(failureOf(result).code).toBe('aborted');
    expect(spy.closes).toBe(1);
  });

  it('resolves aborted when the signal fires during the fingerprint reads of a photo', async () => {
    const controller = new AbortController();
    let reads = 0;
    const { access, spy } = createVirtualAccess(
      { 'virtual:file': memoryFile(bytesOf('photo-png')) },
      {
        onRead: () => {
          if ((reads += 1) <= 2) return undefined;
          controller.abort();
          return failure('aborted', 'Aborted while reading');
        },
      },
    );

    const result = await probeAsset(access, 'virtual:file', { signal: controller.signal });

    expect(failureOf(result).code).toBe('aborted');
    expect(spy.closes).toBe(1);
  });
});
