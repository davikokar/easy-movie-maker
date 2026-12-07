import type { MediaAccess, MediaReader } from '@moviemaker/platform';
import { describe, expect, it } from 'vitest';

import { CONTAINER_READ_MAX_BYTES, mapContainerError } from './container';
import { FIXTURE_MEDIA, fixtureBytes } from './fixtures/index';
import { openContainer, openVideoFrames } from './mediabunny-input';
import { probeAsset } from './probe-asset';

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
