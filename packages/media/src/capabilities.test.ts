import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CAPABILITY_CHECKS,
  DEFAULT_MAX_DECODERS,
  checkVideoDecode,
  probeMediaCapabilities,
} from './index';
import type { CodecApis, CodecCheck, CodecSupport } from './index';

type Answer = (config: unknown) => Promise<{ supported?: boolean }>;

/** A stand-in for one WebCodecs class's static side, recording every config it is asked. */
function fakeClass(answer: Answer = () => Promise.resolve({ supported: true })) {
  const configs: unknown[] = [];
  return {
    configs,
    isConfigSupported(config: unknown) {
      configs.push(config);
      return answer(config);
    },
  };
}

function fakeApis(answer?: Answer) {
  const classes = {
    VideoDecoder: fakeClass(answer),
    VideoEncoder: fakeClass(answer),
    AudioDecoder: fakeClass(answer),
    AudioEncoder: fakeClass(answer),
  };
  return classes;
}

function checkById(id: string): CodecCheck {
  const found = CAPABILITY_CHECKS.find((check) => check.id === id);
  if (found === undefined) throw new Error(`No check ${id}`);
  return found;
}

const oneOfEachKind: readonly CodecCheck[] = [
  { id: 'vd', kind: 'video-decode', codec: 'avc1.640028', width: 1920, height: 1080 },
  { id: 've', kind: 'video-encode', codec: 'avc1.640028', width: 1920, height: 1080 },
  { id: 'ad', kind: 'audio-decode', codec: 'opus', sampleRate: 48_000, channels: 2 },
  { id: 'ae', kind: 'audio-encode', codec: 'opus', sampleRate: 48_000, channels: 2 },
];

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('CAPABILITY_CHECKS', () => {
  it('lists the provisional matrix in order, by id, kind, and codec string', () => {
    expect(CAPABILITY_CHECKS.map(({ id, kind, codec }) => [id, kind, codec])).toEqual([
      ['decode-h264-1080p', 'video-decode', 'avc1.640028'],
      ['decode-h264-4k', 'video-decode', 'avc1.640033'],
      ['decode-hevc-1080p', 'video-decode', 'hvc1.1.6.L120.90'],
      ['decode-vp9-1080p', 'video-decode', 'vp09.00.40.08'],
      ['decode-av1-1080p', 'video-decode', 'av01.0.08M.08'],
      ['encode-h264-1080p', 'video-encode', 'avc1.640028'],
      ['encode-h264-720p', 'video-encode', 'avc1.4d401f'],
      ['encode-vp9-1080p', 'video-encode', 'vp09.00.40.08'],
      ['decode-aac', 'audio-decode', 'mp4a.40.2'],
      ['decode-mp3', 'audio-decode', 'mp3'],
      ['decode-opus', 'audio-decode', 'opus'],
      ['decode-flac', 'audio-decode', 'flac'],
      ['encode-aac', 'audio-encode', 'mp4a.40.2'],
      ['encode-opus', 'audio-encode', 'opus'],
    ]);
  });

  it('has unique ids', () => {
    const ids = CAPABILITY_CHECKS.map((check) => check.id);

    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('probeMediaCapabilities', () => {
  it('asks every check once, with exactly the fields its kind takes', async () => {
    const apis = fakeApis();

    await probeMediaCapabilities({ codecs: apis });

    expect(apis.VideoDecoder.configs).toEqual([
      { codec: 'avc1.640028', codedWidth: 1920, codedHeight: 1080 },
      { codec: 'avc1.640033', codedWidth: 3840, codedHeight: 2160 },
      { codec: 'hvc1.1.6.L120.90', codedWidth: 1920, codedHeight: 1080 },
      { codec: 'vp09.00.40.08', codedWidth: 1920, codedHeight: 1080 },
      { codec: 'av01.0.08M.08', codedWidth: 1920, codedHeight: 1080 },
    ]);
    expect(apis.VideoEncoder.configs).toEqual([
      { codec: 'avc1.640028', width: 1920, height: 1080, framerate: 30, bitrate: 8_000_000 },
      { codec: 'avc1.4d401f', width: 1280, height: 720, framerate: 30, bitrate: 5_000_000 },
      { codec: 'vp09.00.40.08', width: 1920, height: 1080, framerate: 30, bitrate: 8_000_000 },
    ]);
    expect(apis.AudioDecoder.configs).toEqual([
      { codec: 'mp4a.40.2', sampleRate: 48_000, numberOfChannels: 2 },
      { codec: 'mp3', sampleRate: 44_100, numberOfChannels: 2 },
      { codec: 'opus', sampleRate: 48_000, numberOfChannels: 2 },
      { codec: 'flac', sampleRate: 48_000, numberOfChannels: 2 },
    ]);
    expect(apis.AudioEncoder.configs).toEqual([
      { codec: 'mp4a.40.2', sampleRate: 48_000, numberOfChannels: 2, bitrate: 192_000 },
      { codec: 'opus', sampleRate: 48_000, numberOfChannels: 2, bitrate: 128_000 },
    ]);
  });

  it('starts every check before any answers', async () => {
    const apis = fakeApis(() => new Promise(() => undefined));

    void probeMediaCapabilities({ codecs: apis, timeoutMs: 1 });

    const asked = Object.values(apis).reduce((sum, api) => sum + api.configs.length, 0);
    expect(asked).toBe(CAPABILITY_CHECKS.length);
  });

  it('reports every check as supported when every class says true', async () => {
    const capabilities = await probeMediaCapabilities({ codecs: fakeApis() });

    expect(capabilities.checks.map(({ support }) => support)).toEqual(
      CAPABILITY_CHECKS.map(() => 'supported'),
    );
    expect(capabilities.webCodecs).toEqual({
      videoDecoder: true,
      videoEncoder: true,
      audioDecoder: true,
      audioEncoder: true,
    });
  });

  it.each<[string, Answer, CodecSupport]>([
    ['true', () => Promise.resolve({ supported: true }), 'supported'],
    ['false', () => Promise.resolve({ supported: false }), 'unsupported'],
    ['an answer without supported', () => Promise.resolve({}), 'unknown'],
    ['a rejection', () => Promise.reject(new TypeError('invalid config')), 'unknown'],
    [
      'a synchronous throw',
      () => {
        throw new TypeError('invalid config');
      },
      'unknown',
    ],
  ])('maps %s to %s for each of the four kinds', async (_label, answer, expected) => {
    const capabilities = await probeMediaCapabilities({
      codecs: fakeApis(answer),
      checks: oneOfEachKind,
    });

    expect(capabilities.checks.map(({ support }) => support)).toEqual([
      expected,
      expected,
      expected,
      expected,
    ]);
  });

  it('keeps one check failing from changing the others', async () => {
    const apis: CodecApis = {
      VideoDecoder: fakeClass(() => Promise.reject(new Error('boom'))),
      VideoEncoder: fakeClass(() => Promise.resolve({ supported: false })),
      AudioDecoder: fakeClass(),
    };

    const capabilities = await probeMediaCapabilities({ codecs: apis, checks: oneOfEachKind });

    expect(capabilities.checks.map(({ check, support }) => [check.id, support])).toEqual([
      ['vd', 'unknown'],
      ['ve', 'unsupported'],
      ['ad', 'supported'],
      ['ae', 'unknown'],
    ]);
  });

  it('reports a missing class as unknown, not unsupported, and its flag false', async () => {
    const { VideoDecoder, AudioDecoder, AudioEncoder } = fakeApis();

    const capabilities = await probeMediaCapabilities({
      codecs: { VideoDecoder, AudioDecoder, AudioEncoder },
    });

    expect(capabilities.webCodecs).toEqual({
      videoDecoder: true,
      videoEncoder: false,
      audioDecoder: true,
      audioEncoder: true,
    });
    expect(
      capabilities.checks
        .filter(({ check }) => check.kind === 'video-encode')
        .map((r) => r.support),
    ).toEqual(['unknown', 'unknown', 'unknown']);
    expect(capabilities.checks.filter(({ check }) => check.kind === 'video-decode')).toHaveLength(
      5,
    );
  });

  it.each<[string, CodecCheck]>([
    ['a video encode check without a size', { id: 'x', kind: 'video-encode', codec: 'vp8' }],
    [
      'an audio decode check without a sample rate',
      { id: 'x', kind: 'audio-decode', codec: 'opus', channels: 2 },
    ],
    [
      'an audio encode check without channels',
      { id: 'x', kind: 'audio-encode', codec: 'opus', sampleRate: 48_000 },
    ],
  ])('answers unknown without asking for %s', async (_label, check) => {
    const apis = fakeApis();

    const capabilities = await probeMediaCapabilities({ codecs: apis, checks: [check] });

    expect(capabilities.checks.map(({ support }) => support)).toEqual(['unknown']);
    expect(Object.values(apis).flatMap((api) => api.configs)).toEqual([]);
  });

  it('answers unknown for every check, without throwing, when the browser has no WebCodecs', async () => {
    const capabilities = await probeMediaCapabilities({ codecs: {} });

    expect(capabilities.webCodecs).toEqual({
      videoDecoder: false,
      videoEncoder: false,
      audioDecoder: false,
      audioEncoder: false,
    });
    expect(new Set(capabilities.checks.map(({ support }) => support))).toEqual(
      new Set(['unknown']),
    );
  });

  it('reads the global classes when no codecs are passed, and skips the ones a worker lacks', async () => {
    const videoDecoder = Object.assign(function VideoDecoder() {}, fakeClass());
    vi.stubGlobal('VideoDecoder', videoDecoder);
    vi.resetModules();
    const fresh = await import('./index');

    const capabilities = await fresh.probeMediaCapabilities();

    expect(capabilities.webCodecs).toEqual({
      videoDecoder: true,
      videoEncoder: false,
      audioDecoder: false,
      audioEncoder: false,
    });
    expect(videoDecoder.configs).toHaveLength(5);
  });

  it('answers unknown for everything in Node, where no WebCodecs global exists', async () => {
    const capabilities = await probeMediaCapabilities();

    expect(capabilities.webCodecs.videoDecoder).toBe(false);
    expect(capabilities.checks.every(({ support }) => support === 'unknown')).toBe(true);
  });

  it('answers unknown after timeoutMs when a check never settles, and the others stay', async () => {
    vi.useFakeTimers();
    const apis: CodecApis = {
      VideoDecoder: fakeClass(() => new Promise(() => undefined)),
      AudioDecoder: fakeClass(),
    };
    let settled = false;
    const pending = probeMediaCapabilities({
      codecs: apis,
      checks: [checkById('decode-h264-1080p'), checkById('decode-opus')],
      timeoutMs: 1_000,
    }).then((capabilities) => {
      settled = true;
      return capabilities;
    });

    await vi.advanceTimersByTimeAsync(999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const capabilities = await pending;

    expect(capabilities.checks.map(({ support }) => support)).toEqual(['unknown', 'supported']);
  });

  it('waits 5 000 ms by default', async () => {
    vi.useFakeTimers();
    const apis: CodecApis = { VideoDecoder: fakeClass(() => new Promise(() => undefined)) };
    let settled = false;
    void probeMediaCapabilities({ codecs: apis, checks: [checkById('decode-h264-1080p')] }).then(
      () => {
        settled = true;
      },
    );

    await vi.advanceTimersByTimeAsync(4_999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(settled).toBe(true);
  });

  it('leaves no timer behind after the answers arrive, and ignores a rejection after the timeout', async () => {
    vi.useFakeTimers();
    let rejectLate: (reason: unknown) => void = () => undefined;
    const late = fakeClass(
      () =>
        new Promise((_resolve, reject) => {
          rejectLate = reject;
        }),
    );
    const answered = probeMediaCapabilities({
      codecs: { AudioDecoder: fakeClass() },
      checks: [checkById('decode-opus')],
    });
    await answered;
    expect(vi.getTimerCount()).toBe(0);

    const timedOut = probeMediaCapabilities({
      codecs: { VideoDecoder: late },
      checks: [checkById('decode-h264-1080p')],
      timeoutMs: 10,
    });
    await vi.advanceTimersByTimeAsync(10);
    await timedOut;
    rejectLate(new Error('too late'));
    await vi.advanceTimersByTimeAsync(0);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('sets maxDecoders to the frame source default', async () => {
    const capabilities = await probeMediaCapabilities({ codecs: fakeApis() });

    expect(capabilities.maxDecoders).toBe(DEFAULT_MAX_DECODERS);
  });

  it('returns plain data in the order of the checks: equal after structuredClone and a JSON round trip', async () => {
    const apis = fakeApis((config) =>
      Promise.resolve({ supported: (config as { codec: string }).codec !== 'flac' }),
    );

    const capabilities = await probeMediaCapabilities({ codecs: apis });

    expect(structuredClone(capabilities)).toEqual(capabilities);
    expect(JSON.parse(JSON.stringify(capabilities))).toEqual(capabilities);
    expect(capabilities.checks.map(({ check }) => check.id)).toEqual(
      CAPABILITY_CHECKS.map(({ id }) => id),
    );
    expect(capabilities.checks.find(({ check }) => check.id === 'decode-flac')?.support).toBe(
      'unsupported',
    );
  });

  it('copies the checks, so editing the answer leaves the matrix alone', async () => {
    const capabilities = await probeMediaCapabilities({ codecs: fakeApis() });

    const first = capabilities.checks[0]?.check;

    expect(first).toEqual(CAPABILITY_CHECKS[0]);
    expect(first).not.toBe(CAPABILITY_CHECKS[0]);
  });

  describe('memory', () => {
    it('asks once for the same classes and checks, and returns the same answer', async () => {
      const apis = fakeApis();

      const first = await probeMediaCapabilities({ codecs: apis });
      const second = await probeMediaCapabilities({ codecs: apis });

      expect(second).toBe(first);
      expect(apis.VideoDecoder.configs).toHaveLength(5);
    });

    it('shares one run between calls made before it finishes', async () => {
      const apis = fakeApis();

      const [first, second] = await Promise.all([
        probeMediaCapabilities({ codecs: apis }),
        probeMediaCapabilities({ codecs: apis }),
      ]);

      expect(second).toBe(first);
      expect(apis.AudioEncoder.configs).toHaveLength(2);
    });

    it('asks again for other classes', async () => {
      const first = fakeApis(() => Promise.resolve({ supported: true }));
      const second = fakeApis(() => Promise.resolve({ supported: false }));

      const supported = await probeMediaCapabilities({ codecs: first });
      const unsupported = await probeMediaCapabilities({ codecs: second });

      expect(supported.checks[0]?.support).toBe('supported');
      expect(unsupported.checks[0]?.support).toBe('unsupported');
    });

    it('asks again for another list of checks', async () => {
      const apis = fakeApis();

      const all = await probeMediaCapabilities({ codecs: apis });
      const some = await probeMediaCapabilities({ codecs: apis, checks: oneOfEachKind });

      expect([all.checks.length, some.checks.length]).toEqual([CAPABILITY_CHECKS.length, 4]);
      expect(apis.VideoDecoder.configs).toHaveLength(6);
    });

    it('asks again after a check timed out, and keeps the answer it then gives', async () => {
      vi.useFakeTimers();
      let calls = 0;
      const videoDecoder = fakeClass(() => {
        calls += 1;
        return calls === 1 ? new Promise(() => undefined) : Promise.resolve({ supported: true });
      });
      const options = {
        codecs: { VideoDecoder: videoDecoder },
        checks: [checkById('decode-h264-1080p')],
        timeoutMs: 100,
      };

      const first = probeMediaCapabilities(options);
      await vi.advanceTimersByTimeAsync(100);
      const second = await probeMediaCapabilities(options);
      const third = await probeMediaCapabilities(options);

      expect((await first).checks[0]?.support).toBe('unknown');
      expect(second.checks[0]?.support).toBe('supported');
      expect(third).toBe(second);
      expect(videoDecoder.configs).toHaveLength(2);
    });

    it('asks again after a throw, and asks only the unknown checks again', async () => {
      let throwOnce = true;
      const videoDecoder = fakeClass(() => {
        if (!throwOnce) return Promise.resolve({ supported: true });
        throwOnce = false;
        return Promise.reject(new Error('busy'));
      });
      const audioDecoder = fakeClass(() => Promise.resolve({ supported: false }));
      const options = {
        codecs: { VideoDecoder: videoDecoder, AudioDecoder: audioDecoder },
        checks: [checkById('decode-h264-1080p'), checkById('decode-opus')],
      };

      const first = await probeMediaCapabilities(options);
      const second = await probeMediaCapabilities(options);

      expect(first.checks.map(({ support }) => support)).toEqual(['unknown', 'unsupported']);
      expect(second.checks.map(({ support }) => support)).toEqual(['supported', 'unsupported']);
      expect(videoDecoder.configs).toHaveLength(2);
      expect(audioDecoder.configs).toHaveLength(1);
    });

    it('does not ask a definitive check again when another list shares it', async () => {
      const apis = fakeApis();
      const shared = checkById('decode-opus');

      await probeMediaCapabilities({ codecs: apis, checks: [shared] });
      await probeMediaCapabilities({ codecs: apis, checks: [shared, checkById('decode-aac')] });

      expect(apis.AudioDecoder.configs).toHaveLength(2);
    });

    it('keeps the answers of the global classes for the life of the module', async () => {
      const videoDecoder = Object.assign(function VideoDecoder() {}, fakeClass());
      vi.stubGlobal('VideoDecoder', videoDecoder);
      vi.stubGlobal(
        'VideoEncoder',
        Object.assign(function VideoEncoder() {}, fakeClass()),
      );
      vi.stubGlobal(
        'AudioDecoder',
        Object.assign(function AudioDecoder() {}, fakeClass()),
      );
      vi.stubGlobal(
        'AudioEncoder',
        Object.assign(function AudioEncoder() {}, fakeClass()),
      );
      vi.resetModules();
      const fresh = await import('./index');

      const first = await fresh.probeMediaCapabilities();
      const second = await fresh.probeMediaCapabilities();

      expect(second).toBe(first);
      expect(videoDecoder.configs).toHaveLength(5);
    });
  });
});

describe('checkVideoDecode', () => {
  const video = { videoCodec: 'hvc1.1.6.L93.B0', width: 1280, height: 720 };

  it('asks VideoDecoder once with the asset codec and coded size, and nothing else', async () => {
    const apis = fakeApis();

    await checkVideoDecode(video, { codecs: apis });

    expect(apis.VideoDecoder.configs).toEqual([
      { codec: 'hvc1.1.6.L93.B0', codedWidth: 1280, codedHeight: 720 },
    ]);
    expect(apis.VideoEncoder.configs).toEqual([]);
    expect(apis.AudioDecoder.configs).toEqual([]);
  });

  it.each<[string, CodecApis, CodecSupport]>([
    ['true', { VideoDecoder: fakeClass(() => Promise.resolve({ supported: true })) }, 'supported'],
    [
      'false',
      { VideoDecoder: fakeClass(() => Promise.resolve({ supported: false })) },
      'unsupported',
    ],
    [
      'a rejection',
      { VideoDecoder: fakeClass(() => Promise.reject(new TypeError('bad'))) },
      'unknown',
    ],
    [
      'a synchronous throw',
      {
        VideoDecoder: fakeClass(() => {
          throw new TypeError('bad');
        }),
      },
      'unknown',
    ],
    ['no VideoDecoder', {}, 'unknown'],
  ])('answers %s with %s', async (_label, codecs, expected) => {
    const support = await checkVideoDecode(video, { codecs });

    expect(support).toBe(expected);
  });

  it('answers unknown after timeoutMs when VideoDecoder never answers', async () => {
    vi.useFakeTimers();
    const pending = checkVideoDecode(video, {
      codecs: { VideoDecoder: fakeClass(() => new Promise(() => undefined)) },
      timeoutMs: 250,
    });

    await vi.advanceTimersByTimeAsync(250);

    await expect(pending).resolves.toBe('unknown');
  });

  it('does not keep answers: each call asks again', async () => {
    const apis = fakeApis();

    await checkVideoDecode(video, { codecs: apis });
    await checkVideoDecode(video, { codecs: apis });

    expect(apis.VideoDecoder.configs).toHaveLength(2);
  });

  it('reads the global VideoDecoder when no codecs are passed', async () => {
    const videoDecoder = Object.assign(
      function VideoDecoder() {},
      fakeClass(() => Promise.resolve({ supported: false })),
    );
    vi.stubGlobal('VideoDecoder', videoDecoder);

    const support = await checkVideoDecode(video);

    expect(support).toBe('unsupported');
  });
});
