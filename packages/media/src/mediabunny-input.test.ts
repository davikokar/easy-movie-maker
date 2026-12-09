import type { MediaAccess, MediaReader } from '@moviemaker/platform';
import { describe, expect, it, vi } from 'vitest';

import type { DecodedAudioChunk } from './audio-samples';
import { CONTAINER_READ_MAX_BYTES, mapContainerError } from './container';
import { FIXTURE_MEDIA, fixtureBytes } from './fixtures/index';
import {
  chunkOfSample,
  openAudioSamples,
  openContainer,
  openVideoFrames,
} from './mediabunny-input';
import type { AudioSampleLike } from './mediabunny-input';
import { probeAsset } from './probe-asset';

// Node has no AudioDecoder, so the sink that decodes is replaced; everything else of Mediabunny is real.
const fakeSink = vi.hoisted(() => ({ make: undefined as (() => unknown) | undefined }));

vi.mock('mediabunny', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  AudioSampleSink: class {
    samples(): unknown {
      if (!fakeSink.make) throw new Error('no sample run was set up');
      return fakeSink.make();
    }
  },
}));

const GIB = 1_073_741_824;
const FRAME_COUNT = 60;

function fixtureFile(name: string): Uint8Array<ArrayBuffer> {
  const fixture = FIXTURE_MEDIA.find((candidate) => candidate.name === name);
  if (!fixture) throw new Error(`no fixture ${name}`);
  return fixtureBytes(fixture) as Uint8Array<ArrayBuffer>;
}

/** A file of `size` bytes whose only content is `segments`; zero elsewhere. */
function sparseBytes(
  size: number,
  segments: readonly { readonly at: number; readonly bytes: Uint8Array }[],
  start: number,
  end: number,
): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(Math.min(end, size) - start);
  for (const { at, bytes } of segments) {
    const from = Math.max(start, at);
    const to = Math.min(end, at + bytes.length);
    if (from < to) out.set(bytes.subarray(from - at, to - at), from - start);
  }
  return out;
}

/** A reader over `read`'s answers that records every range asked of it. */
function recordingReader(
  size: number,
  bytesOf: (start: number, end: number) => Uint8Array<ArrayBuffer>,
) {
  const reads: [number, number][] = [];
  const reader: MediaReader = {
    size,
    async read(start, end) {
      reads.push([start, end]);
      return { ok: true, value: bytesOf(start, end) };
    },
    close: () => undefined,
  };
  return { reader, reads, largest: () => Math.max(0, ...reads.map(([start, end]) => end - start)) };
}

/** `ftyp` of the `video-h264-aac` fixture, then a box `kind` whose header declares `declared` bytes. */
function declaringFile(kind: string, declared: number, size: number) {
  const ftyp = fixtureFile('video-h264-aac').subarray(0, 28);
  const header = new Uint8Array(8);
  new DataView(header.buffer).setUint32(0, declared);
  header.set(new TextEncoder().encode(kind), 4);
  const segments = [
    { at: 0, bytes: ftyp },
    { at: ftyp.length, bytes: header },
  ];
  return recordingReader(size, (start, end) => sparseBytes(size, segments, start, end));
}

function accessTo(reader: MediaReader): MediaAccess {
  return { open: async () => ({ ok: true, value: reader }) };
}

describe('the read cap (a box declaring a huge size)', () => {
  it('answers the probe with unsupported-media and asks for no read above the cap', async () => {
    const { reader, largest } = declaringFile('moov', GIB, GIB + 100);

    const result = await probeAsset(accessTo(reader), 'virtual:huge');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.failure.code).toBe('unsupported-media');
    expect(result.failure.message).toContain(String(CONTAINER_READ_MAX_BYTES));
    expect(largest()).toBeLessThanOrEqual(CONTAINER_READ_MAX_BYTES);
  });

  it('answers a decode call the same way, with no read above the cap', async () => {
    const { reader, largest } = declaringFile('moov', GIB, GIB + 100);
    const frames = openVideoFrames(reader, undefined);

    const failures = await Promise.all([
      frames.canDecode().catch((error: unknown) => mapContainerError(error, undefined)),
      frames.keyTimeAtOrBefore(0).catch((error: unknown) => mapContainerError(error, undefined)),
      frames
        .cursor(0)
        .next()
        .catch((error: unknown) => mapContainerError(error, undefined)),
    ]);
    frames.dispose();

    for (const failure of failures) {
      expect(failure).toMatchObject({
        ok: false,
        failure: { code: 'unsupported-media', message: expect.stringContaining('byte limit') },
      });
    }
    expect(largest()).toBeLessThanOrEqual(CONTAINER_READ_MAX_BYTES);
  });

  // The library has read the first 512 KiB when it asks for the rest of the moov, which starts after the 28-byte ftyp.
  const OVER_CAP_BY_ZERO = CONTAINER_READ_MAX_BYTES + 524_288 - 28;

  it.each([
    ['exactly the cap', OVER_CAP_BY_ZERO, true],
    ['one byte over the cap', OVER_CAP_BY_ZERO + 1, false],
  ])('a moov asking for %s: the full read is passed on is %s', async (_label, declared, passed) => {
    const { reader, reads, largest } = declaringFile('moov', declared, declared + 100);

    await probeAsset(accessTo(reader), 'virtual:edge');

    expect(reads.some(([start, end]) => end - start === CONTAINER_READ_MAX_BYTES)).toBe(passed);
    expect(largest()).toBeLessThanOrEqual(CONTAINER_READ_MAX_BYTES);
  });
});

function readerOfFixture(name: string) {
  const bytes = fixtureFile(name);
  return recordingReader(bytes.length, (start, end) => bytes.slice(start, end));
}

describe('openContainer: dispose', () => {
  it('may run twice after an abort without throwing, and later calls end as aborted without reading', async () => {
    const { reader, reads } = readerOfFixture('video-h264-aac');
    const controller = new AbortController();
    const container = openContainer(reader, controller.signal);
    expect(await container.canRead()).toBe(true);
    controller.abort();
    const readsBefore = reads.length;

    expect(() => {
      container.dispose();
      container.dispose();
    }).not.toThrow();
    const error = await container.getPrimaryVideoTrack().then(
      () => undefined,
      (thrown: unknown) => thrown,
    );

    expect(error).toBeDefined();
    expect(mapContainerError(error, controller.signal)).toMatchObject({
      ok: false,
      failure: { code: 'aborted' },
    });
    expect(reads).toHaveLength(readsBefore);
  });
});

describe('openVideoFrames', () => {
  const frameTimes = Array.from({ length: FRAME_COUNT }, (_, k) =>
    Math.round((k * 1_001_000) / 30),
  );

  it('finds the key frame at or before each frame time of video-h264-aac', async () => {
    const { reader } = readerOfFixture('video-h264-aac');
    const frames = openVideoFrames(reader, undefined);

    const keys: (number | undefined)[] = [];
    for (const time of frameTimes) keys.push(await frames.keyTimeAtOrBefore(time));
    const beyondTheEnd = await frames.keyTimeAtOrBefore(10_000_000);
    frames.dispose();

    expect(keys[0]).toBe(0);
    for (const [index, key] of keys.entries()) {
      expect(key).toBeDefined();
      expect(frameTimes).toContain(key);
      expect(key).toBeLessThanOrEqual(frameTimes[index] ?? -1);
      if (index > 0) expect(key).toBeGreaterThanOrEqual(keys[index - 1] ?? Infinity);
    }
    expect(beyondTheEnd).toBe(keys[FRAME_COUNT - 1]);
  });

  it('asks whether the track can be decoded without throwing', async () => {
    const { reader } = readerOfFixture('video-h264-aac');
    const frames = openVideoFrames(reader, undefined);

    expect(typeof (await frames.canDecode())).toBe('boolean');
    frames.dispose();
  });

  it.each([
    ['an audio file', 'audio-aac', 'The file has no video track'],
    ['a photo', 'photo-png', 'No reader here knows this file format'],
  ])('answers %s as unsupported-media', async (_label, fixture, message) => {
    const { reader } = readerOfFixture(fixture);
    const frames = openVideoFrames(reader, undefined);

    const error = await frames.keyTimeAtOrBefore(0).then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    frames.dispose();

    expect(mapContainerError(error, undefined)).toEqual({
      ok: false,
      failure: { code: 'unsupported-media', message },
    });
  });

  it('reads nothing for a cursor closed before its first frame, and closes twice', async () => {
    const { reader, reads } = readerOfFixture('video-h264-aac');
    const frames = openVideoFrames(reader, undefined);
    const cursor = frames.cursor(500_000);

    cursor.close();
    cursor.close();

    expect(await cursor.next()).toBeUndefined();
    expect(reads).toHaveLength(0);
    frames.dispose();
  });

  it('ends a cursor closed while it is opening the track without handing out a frame', async () => {
    const { reader } = readerOfFixture('video-h264-aac');
    const frames = openVideoFrames(reader, undefined);
    const cursor = frames.cursor(0);

    const first = cursor.next();
    cursor.close();

    expect(await first).toBeUndefined();
    frames.dispose();
  });

  it('disposes twice before any call, reading nothing', () => {
    const { reader, reads } = readerOfFixture('video-h264-aac');
    const frames = openVideoFrames(reader, undefined);

    expect(() => {
      frames.dispose();
      frames.dispose();
    }).not.toThrow();
    expect(reads).toHaveLength(0);
  });
});

class FakeSample implements AudioSampleLike {
  closeCount = 0;
  readonly copies: number[] = [];

  constructor(
    readonly numberOfFrames: number,
    readonly numberOfChannels: number,
    readonly microsecondTimestamp: number,
    readonly sampleRate = 48_000,
    private readonly copyFails = false,
  ) {}

  copyTo(
    destination: Float32Array,
    options: { readonly format: 'f32-planar'; readonly planeIndex: number },
  ): void {
    if (this.copyFails) throw new Error('the copy failed');
    this.copies.push(options.planeIndex);
    destination.fill(options.planeIndex + 1);
  }

  close(): void {
    this.closeCount += 1;
  }
}

/** Mediabunny's sample iterator over `items`, each a sample or a function that settles with one. */
function sampleRun(items: readonly (FakeSample | (() => Promise<FakeSample>))[]) {
  let index = 0;
  const run = {
    returned: 0,
    nexts: 0,
    async next(): Promise<IteratorResult<FakeSample, undefined>> {
      run.nexts += 1;
      const item = items[index];
      index += 1;
      if (item === undefined) return { done: true, value: undefined };
      return { done: false, value: typeof item === 'function' ? await item() : item };
    },
    async return(): Promise<IteratorResult<FakeSample, undefined>> {
      run.returned += 1;
      return { done: true, value: undefined };
    },
  };
  fakeSink.make = () => run;
  return run;
}

describe('chunkOfSample', () => {
  it('copies each plane of a stereo sample and keeps its time, rate, and size', () => {
    const sample = new FakeSample(1_024, 2, 21_333, 48_000);

    const chunk = chunkOfSample(sample);

    expect(chunk).toMatchObject({
      timestamp: 21_333,
      sampleRate: 48_000,
      channels: 2,
      frames: 1_024,
    });
    expect(chunk.planes.map((plane) => [plane.length, plane[0], plane[1_023]])).toEqual([
      [1_024, 1, 1],
      [1_024, 2, 2],
    ]);
    expect(sample.copies).toEqual([0, 1]);
  });

  it('copies one plane of a mono sample', () => {
    const chunk = chunkOfSample(new FakeSample(10, 1, 0, 44_100));

    expect(chunk.channels).toBe(1);
    expect(chunk.planes).toHaveLength(1);
  });

  it('copies only the first two channels of six and reports all six', () => {
    const sample = new FakeSample(10, 6, 0);

    const chunk = chunkOfSample(sample);

    expect(chunk.channels).toBe(6);
    expect(chunk.planes).toHaveLength(2);
    expect(sample.copies).toEqual([0, 1]);
  });

  it.each([
    ['rounds a half up', 1_000.5, 1_001],
    ['rounds down below a half', 1_000.4, 1_000],
    ['keeps a negative time of a declared priming', -21_333.2, -21_333],
  ])('%s: the time %s is %s µs', (_label, micros, expected) => {
    expect(chunkOfSample(new FakeSample(1, 1, micros)).timestamp).toBe(expected);
  });
});

describe('openAudioSamples: the facts of a file', () => {
  it.each([
    ['audio-aac', 1_021_678],
    ['video-h264-aac', 1_920_000],
  ])(
    '%s has an AAC audio track of the duration its last sample ends at',
    async (name, duration) => {
      const { reader } = readerOfFixture(name);
      const samples = openAudioSamples(reader, undefined);

      expect(await samples.hasAudio()).toBe(true);
      expect(await samples.codec()).toBe('aac');
      expect(await samples.duration()).toBe(duration);
      expect(typeof (await samples.canDecode())).toBe('boolean');
      samples.close();
    },
  );

  it('answers a video without audio as having none, and a call that needs the track as unsupported-media', async () => {
    const { reader } = readerOfFixture('video-h264');
    const samples = openAudioSamples(reader, undefined);

    expect(await samples.hasAudio()).toBe(false);
    const error = await samples.canDecode().then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    samples.close();

    expect(mapContainerError(error, undefined)).toEqual({
      ok: false,
      failure: { code: 'unsupported-media', message: 'The file has no audio track' },
    });
  });

  it('answers a photo as unsupported-media', async () => {
    const { reader } = readerOfFixture('photo-png');
    const samples = openAudioSamples(reader, undefined);

    const error = await samples.hasAudio().then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    samples.close();

    expect(mapContainerError(error, undefined)).toEqual({
      ok: false,
      failure: { code: 'unsupported-media', message: 'No reader here knows this file format' },
    });
  });

  it('asks for no read above the cap when a box declares a huge size', async () => {
    const { reader, largest } = declaringFile('moov', GIB, GIB + 100);
    const samples = openAudioSamples(reader, undefined);

    const error = await samples.hasAudio().then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    samples.close();

    expect(mapContainerError(error, undefined)).toMatchObject({
      ok: false,
      failure: { code: 'unsupported-media', message: expect.stringContaining('byte limit') },
    });
    expect(largest()).toBeLessThanOrEqual(CONTAINER_READ_MAX_BYTES);
  });
});

describe('openAudioSamples: decoding', () => {
  it('hands out copies in order and closes each sample once, whatever the user does with the chunk', async () => {
    const { reader } = readerOfFixture('audio-aac');
    const items = [
      new FakeSample(1_024, 1, 0),
      new FakeSample(1_024, 1, 23_220),
      new FakeSample(10, 1, 46_440),
    ];
    sampleRun(items);
    const samples = openAudioSamples(reader, undefined);

    const chunks: (DecodedAudioChunk | undefined)[] = [];
    for (let k = 0; k < 4; k++) chunks.push(await samples.next());
    samples.close();

    expect(chunks.map((chunk) => chunk?.timestamp)).toEqual([0, 23_220, 46_440, undefined]);
    expect(items.map((item) => item.closeCount)).toEqual([1, 1, 1]);
  });

  it('closes a sample whose copy throws, once, and passes the error on', async () => {
    const { reader } = readerOfFixture('audio-aac');
    const broken = new FakeSample(1_024, 1, 0, 48_000, true);
    sampleRun([broken]);
    const samples = openAudioSamples(reader, undefined);

    await expect(samples.next()).rejects.toThrow('the copy failed');
    samples.close();

    expect(broken.closeCount).toBe(1);
  });

  it('returns the sample iterator once on close, which may run twice, and ends later calls', async () => {
    const { reader } = readerOfFixture('audio-aac');
    const run = sampleRun([new FakeSample(10, 1, 0), new FakeSample(10, 1, 100)]);
    const samples = openAudioSamples(reader, undefined);
    await samples.next();

    samples.close();
    samples.close();

    expect(run.returned).toBe(1);
    expect(await samples.next()).toBeUndefined();
    expect(run.nexts).toBe(1);
  });

  it('drops the sample being decoded when closed meanwhile: closed once, not handed out', async () => {
    const { reader } = readerOfFixture('audio-aac');
    const late = new FakeSample(10, 1, 0);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const run = sampleRun([
      async () => {
        await gate;
        return late;
      },
    ]);
    const samples = openAudioSamples(reader, undefined);

    const pending = samples.next();
    for (let k = 0; k < 1_000 && run.nexts === 0; k++) await Promise.resolve();
    samples.close();
    release();

    expect(await pending).toBeUndefined();
    expect(late.closeCount).toBe(1);
    expect(run.returned).toBe(1);
  });

  it('closes and reads nothing when closed before the first call', async () => {
    const { reader, reads } = readerOfFixture('audio-aac');
    const run = sampleRun([new FakeSample(10, 1, 0)]);
    const samples = openAudioSamples(reader, undefined);

    samples.close();

    expect(await samples.next()).toBeUndefined();
    expect(reads).toHaveLength(0);
    expect(run.nexts).toBe(0);
  });

  it('closes on an abort of the signal as it does on close', async () => {
    const { reader } = readerOfFixture('audio-aac');
    const run = sampleRun([new FakeSample(10, 1, 0), new FakeSample(10, 1, 100)]);
    const controller = new AbortController();
    const samples = openAudioSamples(reader, controller.signal);
    await samples.next();

    controller.abort();

    expect(run.returned).toBe(1);
    expect(await samples.next()).toBeUndefined();
    expect(() => samples.close()).not.toThrow();
    expect(run.returned).toBe(1);
  });

  it('is closed already when the signal is aborted before the call', async () => {
    const { reader, reads } = readerOfFixture('audio-aac');
    const run = sampleRun([new FakeSample(10, 1, 0)]);
    const controller = new AbortController();
    controller.abort();
    const samples = openAudioSamples(reader, controller.signal);

    expect(await samples.next()).toBeUndefined();
    expect(reads).toHaveLength(0);
    expect(run.nexts).toBe(0);
  });
});
