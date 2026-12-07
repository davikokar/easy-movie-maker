import { PlatformUsageError } from '@moviemaker/platform';
import type { MediaReader } from '@moviemaker/platform';
import { describe, expect, it } from 'vitest';

import { ContainerReadError, ContainerUnsupportedError, probeContainer } from './container';
import type {
  ContainerAudioTrack,
  ContainerVideoTrack,
  OpenContainer,
  ProbedContainer,
} from './container';
import type { MediaFailure, MediaResult } from './result';

const reader: MediaReader = {
  size: 1000,
  read: () => Promise.reject(new Error('the fake container reads nothing')),
  close: () => undefined,
};

function videoTrack(overrides: Partial<ContainerVideoTrack> = {}): ContainerVideoTrack {
  return {
    getCodedWidth: async () => 320,
    getCodedHeight: async () => 180,
    getRotation: async () => 0,
    getFlip: async () => false,
    getPixelAspectRatio: async () => ({ num: 1, den: 1 }),
    getCodecParameterString: async () => 'avc1.42c00d',
    computeDuration: async () => 2.002,
    computeFrameRateMetrics: async () => ({ underlyingFrameRate: 30000 / 1001 }),
    ...overrides,
  };
}

function audioTrack(overrides: Partial<ContainerAudioTrack> = {}): ContainerAudioTrack {
  return {
    getCodecParameterString: async () => 'mp4a.40.2',
    getSampleRate: async () => 48_000,
    getNumberOfChannels: async () => 2,
    computeDuration: async () => 1.5,
    ...overrides,
  };
}

interface FakeOptions {
  readonly canRead?: boolean;
  readonly mimeType?: string;
  readonly video?: ContainerVideoTrack | null;
  readonly audio?: ContainerAudioTrack | null;
  readonly canReadThrows?: unknown;
}

function fakeContainer(options: FakeOptions = {}): OpenContainer & { disposals: number } {
  const container = {
    disposals: 0,
    canRead: async () => {
      if (options.canReadThrows !== undefined) throw options.canReadThrows;
      return options.canRead ?? true;
    },
    getMimeType: async () => options.mimeType ?? 'video/mp4; codecs="avc1.42c00d"',
    getPrimaryVideoTrack: async () => (options.video === undefined ? videoTrack() : options.video),
    getPrimaryAudioTrack: async () => (options.audio === undefined ? null : options.audio),
    dispose: () => {
      container.disposals += 1;
    },
  };
  return container;
}

async function probe(
  options: FakeOptions,
  signal?: AbortSignal,
): Promise<{ result: MediaResult<ProbedContainer>; container: ReturnType<typeof fakeContainer> }> {
  const container = fakeContainer(options);
  const result = await probeContainer(() => container, reader, signal && { signal });
  return { result, container };
}

function valueOf(result: MediaResult<ProbedContainer>): ProbedContainer {
  if (!result.ok) throw new Error(`expected a value, got ${result.failure.code}`);
  return result.value;
}

function failureOf(result: MediaResult<ProbedContainer>): MediaFailure {
  if (result.ok) throw new Error('expected a failure');
  return result.failure;
}

describe('probeContainer: a video', () => {
  it('maps every metadata call to the asset metadata', async () => {
    const { result } = await probe({ audio: audioTrack() });

    expect(valueOf(result)).toEqual({
      media: {
        kind: 'video',
        metadata: {
          mimeType: 'video/mp4',
          duration: 2_002_000,
          width: 320,
          height: 180,
          rotation: 0,
          frameRate: { num: 30000, den: 1001 },
          videoCodec: 'avc1.42c00d',
          audio: { codec: 'mp4a.40.2', sampleRate: 48_000, channels: 2 },
        },
      },
      diagnostics: [],
    });
  });

  it('takes the video when the file also has audio, and has no audio field without a track', async () => {
    const { result } = await probe({});

    expect(valueOf(result).media).toMatchObject({ kind: 'video' });
    expect('audio' in (valueOf(result).media.metadata as object)).toBe(false);
  });

  it('leaves the frame rate out when it is variable or unknown', async () => {
    const { result } = await probe({
      video: videoTrack({ computeFrameRateMetrics: async () => ({ underlyingFrameRate: null }) }),
    });

    expect('frameRate' in (valueOf(result).media.metadata as object)).toBe(false);
  });

  it('rounds a duration to whole microseconds', async () => {
    const { result } = await probe({
      video: videoTrack({ computeDuration: async () => 1.0000004 }),
    });

    expect(valueOf(result).media.metadata).toMatchObject({ duration: 1_000_000 });
  });

  it.each([
    ['not a number', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
    ['zero', 0],
    ['negative', -1],
    ['below one microsecond', 1e-9],
  ])('is invalid-media for a duration that is %s', async (_label, seconds) => {
    const { result } = await probe({ video: videoTrack({ computeDuration: async () => seconds }) });

    expect(failureOf(result)).toMatchObject({
      code: 'invalid-media',
      message: expect.stringContaining('video duration'),
    });
  });

  it.each<[string, Partial<ContainerVideoTrack>]>([
    ['width', { getCodedWidth: async () => 0 }],
    ['width', { getCodedWidth: async () => 320.5 }],
    ['height', { getCodedHeight: async () => -4 }],
    ['height', { getCodedHeight: async () => Number.NaN }],
    ['rotation', { getRotation: async () => 45 }],
    ['rotation', { getRotation: async () => -90 }],
    ['video codec', { getCodecParameterString: async () => '' }],
  ])('is invalid-media for a bad video %s', async (field, overrides) => {
    const { result } = await probe({ video: videoTrack(overrides) });

    expect(failureOf(result)).toMatchObject({
      code: 'invalid-media',
      message: expect.stringContaining(field),
    });
  });

  it.each([90, 180, 270])('keeps a rotation of %s degrees as it is', async (degrees) => {
    const { result } = await probe({ video: videoTrack({ getRotation: async () => degrees }) });

    expect(valueOf(result).media.metadata).toMatchObject({ rotation: degrees });
  });

  it('keeps the rotation of a mirrored video and reports the flip dropped', async () => {
    const { result } = await probe({
      video: videoTrack({ getRotation: async () => 270, getFlip: async () => true }),
    });

    expect(valueOf(result).media.metadata).toMatchObject({ rotation: 270 });
    expect(valueOf(result).diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-flip-dropped',
    ]);
  });

  it('reports non-square pixels and keeps the coded size', async () => {
    const { result } = await probe({
      video: videoTrack({ getPixelAspectRatio: async () => ({ num: 4, den: 3 }) }),
    });

    expect(valueOf(result).media.metadata).toMatchObject({ width: 320, height: 180 });
    expect(valueOf(result).diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-non-square-pixels',
    ]);
  });

  it('lists diagnostics in the order found', async () => {
    const { result } = await probe({
      video: videoTrack({
        getFlip: async () => true,
        getPixelAspectRatio: async () => ({ num: 4, den: 3 }),
      }),
      audio: audioTrack({ getCodecParameterString: async () => null }),
    });

    expect(valueOf(result).diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-flip-dropped',
      'video-non-square-pixels',
      'video-audio-track-ignored',
    ]);
  });

  it('leaves out an audio track whose codec has no name, with a diagnostic', async () => {
    const { result } = await probe({
      audio: audioTrack({ getCodecParameterString: async () => null }),
    });

    expect('audio' in (valueOf(result).media.metadata as object)).toBe(false);
    expect(valueOf(result).diagnostics.map((diagnostic) => diagnostic.code)).toEqual([
      'video-audio-track-ignored',
    ]);
  });

  it.each<[string, Partial<ContainerAudioTrack>]>([
    ['sample rate', { getSampleRate: async () => 0 }],
    ['sample rate', { getSampleRate: async () => 44_100.5 }],
    ['channel count', { getNumberOfChannels: async () => 0 }],
    ['audio codec', { getCodecParameterString: async () => '' }],
  ])('is invalid-media for a bad audio %s', async (field, overrides) => {
    const { result } = await probe({ audio: audioTrack(overrides) });

    expect(failureOf(result)).toMatchObject({
      code: 'invalid-media',
      message: expect.stringContaining(field),
    });
  });

  it('is unsupported-media when the video codec has no name, even with audio', async () => {
    const { result } = await probe({
      video: videoTrack({ getCodecParameterString: async () => null }),
      audio: audioTrack(),
    });

    expect(failureOf(result).code).toBe('unsupported-media');
  });
});

describe('probeContainer: audio and the file as a whole', () => {
  it('describes an audio file from its primary audio track', async () => {
    const { result } = await probe({ video: null, audio: audioTrack(), mimeType: 'audio/mp4' });

    expect(valueOf(result)).toEqual({
      media: {
        kind: 'audio',
        metadata: {
          mimeType: 'audio/mp4',
          duration: 1_500_000,
          codec: 'mp4a.40.2',
          sampleRate: 48_000,
          channels: 2,
        },
      },
      diagnostics: [],
    });
  });

  it('turns a video/ MIME type of an audio-only file into audio/', async () => {
    const { result } = await probe({ video: null, audio: audioTrack(), mimeType: 'video/mp4' });

    expect(valueOf(result).media.metadata).toMatchObject({ mimeType: 'audio/mp4' });
  });

  it('keeps an audio MIME type that is not video/', async () => {
    const { result } = await probe({ video: null, audio: audioTrack(), mimeType: 'audio/mpeg' });

    expect(valueOf(result).media.metadata).toMatchObject({ mimeType: 'audio/mpeg' });
  });

  it.each([
    ['audio duration', audioTrack({ computeDuration: async () => 0 })],
    ['audio sample rate', audioTrack({ getSampleRate: async () => 0 })],
  ])('is invalid-media for a bad %s', async (field, audio) => {
    const { result } = await probe({ video: null, audio });

    expect(failureOf(result)).toMatchObject({
      code: 'invalid-media',
      message: expect.stringContaining(field),
    });
  });

  it('is unsupported-media for an audio-only file whose codec has no name', async () => {
    const { result } = await probe({
      video: null,
      audio: audioTrack({ getCodecParameterString: async () => null }),
    });

    expect(failureOf(result).code).toBe('unsupported-media');
  });

  it('is unsupported-media for a file with neither track', async () => {
    const { result } = await probe({ video: null, audio: null });

    expect(failureOf(result).code).toBe('unsupported-media');
  });

  it('is unsupported-media for a format no reader knows', async () => {
    const { result } = await probe({ canRead: false });

    expect(failureOf(result).code).toBe('unsupported-media');
  });

  it.each([
    ['Video/MP4; codecs="avc1.42c00d"', 'video/mp4'],
    ['  video/quicktime ', 'video/quicktime'],
    ['video/webm', 'video/webm'],
  ])('keeps only the lower-case type and subtype of %j', async (raw, expected) => {
    const { result } = await probe({ mimeType: raw });

    expect(valueOf(result).media.metadata).toMatchObject({ mimeType: expected });
  });

  it.each(['', 'video', 'video/', '/mp4', 'a b/c', 'video/mp4/extra'])(
    'is invalid-media for the MIME type %j',
    async (raw) => {
      const { result } = await probe({ mimeType: raw });

      expect(failureOf(result)).toMatchObject({
        code: 'invalid-media',
        message: expect.stringContaining('MIME'),
      });
    },
  );

  it('gives results that survive structuredClone', async () => {
    const { result } = await probe({
      video: videoTrack({ getFlip: async () => true }),
      audio: audioTrack(),
    });

    expect(structuredClone(result)).toEqual(result);
  });
});

describe('probeContainer: errors', () => {
  it('disposes the container once after a success', async () => {
    const { container } = await probe({});

    expect(container.disposals).toBe(1);
  });

  it('disposes the container once after a failure result', async () => {
    const { container } = await probe({ canRead: false });

    expect(container.disposals).toBe(1);
  });

  it('is invalid-media with the name and message of an error the library throws', async () => {
    const failing = new TypeError('moov is broken');
    const { result, container } = await probe({ canReadThrows: failing });

    expect(failureOf(result)).toEqual({
      code: 'invalid-media',
      message: 'TypeError: moov is broken',
    });
    expect(container.disposals).toBe(1);
  });

  it('is invalid-media for a thrown value that is not an Error', async () => {
    const { result, container } = await probe({ canReadThrows: 'boom' });

    expect(failureOf(result).code).toBe('invalid-media');
    expect(failureOf(result).message).toContain('boom');
    expect(container.disposals).toBe(1);
  });

  it('carries the MediaAccess failure of a read as read-failed', async () => {
    const readFailure = { code: 'io-error', message: 'the disk went away' } as const;
    const { result } = await probe({ canReadThrows: new ContainerReadError(readFailure) });

    expect(failureOf(result)).toEqual({
      code: 'read-failed',
      message: 'the disk went away',
      readFailure,
    });
  });

  it('finds a read failure the library wrapped as the cause of its own error', async () => {
    const readFailure = { code: 'permission-denied', message: 'no access' } as const;
    const wrapper = new Error('the input failed', { cause: new ContainerReadError(readFailure) });
    const { result } = await probe({ canReadThrows: wrapper });

    expect(failureOf(result)).toMatchObject({ code: 'read-failed', readFailure });
  });

  it.each([
    ['thrown by the library', new ContainerUnsupportedError('too big')],
    [
      'a cause of the library error',
      new Error('the input failed', { cause: new ContainerUnsupportedError('too big') }),
    ],
  ])(
    'is unsupported-media with the message for an unsupported error %s',
    async (_label, thrown) => {
      const { result } = await probe({ canReadThrows: thrown });

      expect(failureOf(result)).toEqual({ code: 'unsupported-media', message: 'too big' });
    },
  );

  it('is aborted when a read failure is an abort', async () => {
    const { result } = await probe({
      canReadThrows: new ContainerReadError({ code: 'aborted', message: 'Aborted while reading' }),
    });

    expect(failureOf(result)).toEqual({ code: 'aborted', message: 'Aborted while reading' });
  });

  it('is aborted when the signal fired and the library threw something else', async () => {
    const controller = new AbortController();
    const container = fakeContainer({ canReadThrows: new Error('InputDisposedError') });
    const probing = probeContainer(() => container, reader, { signal: controller.signal });
    controller.abort();

    expect(failureOf(await probing).code).toBe('aborted');
    expect(container.disposals).toBe(1);
  });

  it('is aborted when the signal fired and the read failed for another reason', async () => {
    const controller = new AbortController();
    controller.abort();
    const readFailure = { code: 'io-error', message: 'the disk went away' } as const;
    const wrapped = new Error('the input failed', { cause: new ContainerReadError(readFailure) });

    for (const canReadThrows of [new ContainerReadError(readFailure), wrapped]) {
      const container = fakeContainer({ canReadThrows });
      const result = await probeContainer(() => container, reader, { signal: controller.signal });

      expect(failureOf(result)).toEqual({
        code: 'aborted',
        message: 'Aborted while reading the container',
      });
      expect(container.disposals).toBe(1);
    }
  });

  it('hands the signal to the opener', async () => {
    const controller = new AbortController();
    const seen: (AbortSignal | undefined)[] = [];

    await probeContainer(
      (_reader, signal) => {
        seen.push(signal);
        return fakeContainer({});
      },
      reader,
      { signal: controller.signal },
    );

    expect(seen).toEqual([controller.signal]);
  });

  it('rethrows a PlatformUsageError, a bug, after disposing', async () => {
    const usage = new PlatformUsageError('closed', 'The reader is closed');
    const container = fakeContainer({ canReadThrows: usage });

    await expect(probeContainer(() => container, reader)).rejects.toBe(usage);
    expect(container.disposals).toBe(1);
  });
});
