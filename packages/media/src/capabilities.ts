import type { VideoMetadata } from '@moviemaker/core';

import { DEFAULT_MAX_DECODERS } from './frame-tuning';

export type CodecCheckKind = 'video-decode' | 'video-encode' | 'audio-decode' | 'audio-encode';

export interface CodecCheck {
  /** Stable, such as `decode-h264-1080p`. */
  readonly id: string;
  readonly kind: CodecCheckKind;
  /** WebCodecs codec string. */
  readonly codec: string;
  /** Video: the coded size. */
  readonly width?: number;
  readonly height?: number;
  /** Encode only. */
  readonly framerate?: number;
  /** Encode only, in bits per second. */
  readonly bitrate?: number;
  /** Audio only. */
  readonly sampleRate?: number;
  readonly channels?: number;
}

/** `unknown`: the API is missing, threw, or did not answer within the timeout. */
export type CodecSupport = 'supported' | 'unsupported' | 'unknown';

export interface MediaCapabilities {
  readonly webCodecs: {
    readonly videoDecoder: boolean;
    readonly videoEncoder: boolean;
    readonly audioDecoder: boolean;
    readonly audioEncoder: boolean;
  };
  /** In the order of the checks asked. */
  readonly checks: readonly { readonly check: CodecCheck; readonly support: CodecSupport }[];
  /** What `createMediaFrameSource` gets as `maxDecoders`. */
  readonly maxDecoders: number;
}

interface ConfigSupportApi<Config> {
  isConfigSupported(config: Config): Promise<{ readonly supported?: boolean }>;
}

/** The four WebCodecs classes' static `isConfigSupported`; tests pass fakes, an app passes none. */
export interface CodecApis {
  readonly VideoDecoder?: ConfigSupportApi<VideoDecoderConfig>;
  readonly VideoEncoder?: ConfigSupportApi<VideoEncoderConfig>;
  readonly AudioDecoder?: ConfigSupportApi<AudioDecoderConfig>;
  readonly AudioEncoder?: ConfigSupportApi<AudioEncoderConfig>;
}

export interface CapabilityOptions {
  /** Default `CAPABILITY_CHECKS`. */
  readonly checks?: readonly CodecCheck[];
  /** Per check, default 5 000. */
  readonly timeoutMs?: number;
  /** Default: the global WebCodecs classes. */
  readonly codecs?: CodecApis;
}

const DEFAULT_CHECK_TIMEOUT_MS = 5_000;

const STEREO = 2;

export const CAPABILITY_CHECKS: readonly CodecCheck[] = [
  {
    id: 'decode-h264-1080p',
    kind: 'video-decode',
    codec: 'avc1.640028',
    width: 1920,
    height: 1080,
  },
  { id: 'decode-h264-4k', kind: 'video-decode', codec: 'avc1.640033', width: 3840, height: 2160 },
  {
    id: 'decode-hevc-1080p',
    kind: 'video-decode',
    codec: 'hvc1.1.6.L120.90',
    width: 1920,
    height: 1080,
  },
  {
    id: 'decode-vp9-1080p',
    kind: 'video-decode',
    codec: 'vp09.00.40.08',
    width: 1920,
    height: 1080,
  },
  {
    id: 'decode-av1-1080p',
    kind: 'video-decode',
    codec: 'av01.0.08M.08',
    width: 1920,
    height: 1080,
  },
  {
    id: 'encode-h264-1080p',
    kind: 'video-encode',
    codec: 'avc1.640028',
    width: 1920,
    height: 1080,
    framerate: 30,
    bitrate: 8_000_000,
  },
  {
    id: 'encode-h264-720p',
    kind: 'video-encode',
    codec: 'avc1.4d401f',
    width: 1280,
    height: 720,
    framerate: 30,
    bitrate: 5_000_000,
  },
  {
    id: 'encode-vp9-1080p',
    kind: 'video-encode',
    codec: 'vp09.00.40.08',
    width: 1920,
    height: 1080,
    framerate: 30,
    bitrate: 8_000_000,
  },
  {
    id: 'decode-aac',
    kind: 'audio-decode',
    codec: 'mp4a.40.2',
    sampleRate: 48_000,
    channels: STEREO,
  },
  { id: 'decode-mp3', kind: 'audio-decode', codec: 'mp3', sampleRate: 44_100, channels: STEREO },
  { id: 'decode-opus', kind: 'audio-decode', codec: 'opus', sampleRate: 48_000, channels: STEREO },
  { id: 'decode-flac', kind: 'audio-decode', codec: 'flac', sampleRate: 48_000, channels: STEREO },
  {
    id: 'encode-aac',
    kind: 'audio-encode',
    codec: 'mp4a.40.2',
    sampleRate: 48_000,
    channels: STEREO,
    bitrate: 192_000,
  },
  {
    id: 'encode-opus',
    kind: 'audio-encode',
    codec: 'opus',
    sampleRate: 48_000,
    channels: STEREO,
    bitrate: 128_000,
  },
];

/** The optional numeric fields that are present. */
function defined<K extends string>(fields: Record<K, number | undefined>): { [P in K]?: number } {
  const out: { [P in K]?: number } = {};
  for (const key of Object.keys(fields) as K[]) {
    const value = fields[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function browserCodecApis(): CodecApis {
  return {
    ...(typeof VideoDecoder === 'function' ? { VideoDecoder } : {}),
    ...(typeof VideoEncoder === 'function' ? { VideoEncoder } : {}),
    ...(typeof AudioDecoder === 'function' ? { AudioDecoder } : {}),
    ...(typeof AudioEncoder === 'function' ? { AudioEncoder } : {}),
  };
}

/** Starts the check's one `isConfigSupported` call, or `undefined` when its class is missing or the check lacks a required field. */
function startCheck(
  check: CodecCheck,
  apis: CodecApis,
): Promise<{ readonly supported?: boolean }> | undefined {
  const { codec, width, height, sampleRate, channels } = check;
  switch (check.kind) {
    case 'video-decode':
      return apis.VideoDecoder?.isConfigSupported({
        codec,
        ...defined({ codedWidth: width, codedHeight: height }),
      });
    case 'video-encode':
      if (width === undefined || height === undefined) return undefined;
      return apis.VideoEncoder?.isConfigSupported({
        codec,
        width,
        height,
        ...defined({ framerate: check.framerate, bitrate: check.bitrate }),
      });
    case 'audio-decode':
      if (sampleRate === undefined || channels === undefined) return undefined;
      return apis.AudioDecoder?.isConfigSupported({
        codec,
        sampleRate,
        numberOfChannels: channels,
      });
    case 'audio-encode':
      if (sampleRate === undefined || channels === undefined) return undefined;
      return apis.AudioEncoder?.isConfigSupported({
        codec,
        sampleRate,
        numberOfChannels: channels,
        ...defined({ bitrate: check.bitrate }),
      });
  }
}

async function runCheck(
  check: CodecCheck,
  apis: CodecApis,
  timeoutMs: number,
): Promise<CodecSupport> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => {
      resolve(undefined);
    }, timeoutMs);
  });
  try {
    const pending = startCheck(check, apis);
    if (pending === undefined) return 'unknown';
    const answer = await Promise.race([pending, timedOut]);
    if (answer?.supported === true) return 'supported';
    if (answer?.supported === false) return 'unsupported';
    return 'unknown';
  } catch {
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
}

async function gather(
  checks: readonly CodecCheck[],
  apis: CodecApis,
  timeoutMs: number,
  known: WeakMap<CodecCheck, CodecSupport>,
): Promise<MediaCapabilities> {
  const supports = await Promise.all(
    checks.map(async (check) => {
      const remembered = known.get(check);
      if (remembered !== undefined) return remembered;
      const support = await runCheck(check, apis, timeoutMs);
      if (support !== 'unknown') known.set(check, support);
      return support;
    }),
  );
  return {
    webCodecs: {
      videoDecoder: apis.VideoDecoder !== undefined,
      videoEncoder: apis.VideoEncoder !== undefined,
      audioDecoder: apis.AudioDecoder !== undefined,
      audioEncoder: apis.AudioEncoder !== undefined,
    },
    checks: checks.map((check, index) => ({
      check: { ...check },
      support: supports[index] ?? 'unknown',
    })),
    maxDecoders: DEFAULT_MAX_DECODERS,
  };
}

// Per classes object, then per checks array; the globals share one key.
const globalApisKey = {};
const gathered = new WeakMap<object, WeakMap<readonly CodecCheck[], Promise<MediaCapabilities>>>();
// Definitive answers only: a timeout or a throw is a moment's failure, so the next call asks again.
const definitive = new WeakMap<object, WeakMap<CodecCheck, CodecSupport>>();

/** Asks every check until it gives a definitive answer and keeps that in memory for the life of the thread; never rejects. */
export function probeMediaCapabilities(
  options: CapabilityOptions = {},
): Promise<MediaCapabilities> {
  const checks = options.checks ?? CAPABILITY_CHECKS;
  const apisKey = options.codecs ?? globalApisKey;
  let byChecks = gathered.get(apisKey);
  if (byChecks === undefined) {
    byChecks = new WeakMap();
    gathered.set(apisKey, byChecks);
  }
  let known = definitive.get(apisKey);
  if (known === undefined) {
    known = new WeakMap();
    definitive.set(apisKey, known);
  }
  let capabilities = byChecks.get(checks);
  if (capabilities === undefined) {
    const pending = gather(
      checks,
      options.codecs ?? browserCodecApis(),
      options.timeoutMs ?? DEFAULT_CHECK_TIMEOUT_MS,
      known,
    );
    capabilities = pending;
    byChecks.set(checks, pending);
    const forget = byChecks;
    void pending.then((result) => {
      const settled = result.checks.every(({ support }) => support !== 'unknown');
      if (!settled && forget.get(checks) === pending) forget.delete(checks);
    });
  }
  return capabilities;
}

/** One asset's own codec and size; not cached, the caller keeps the answer. */
export function checkVideoDecode(
  video: Pick<VideoMetadata, 'videoCodec' | 'width' | 'height'>,
  options: Omit<CapabilityOptions, 'checks'> = {},
): Promise<CodecSupport> {
  const check: CodecCheck = {
    id: 'asset-video-decode',
    kind: 'video-decode',
    codec: video.videoCodec,
    width: video.width,
    height: video.height,
  };
  return runCheck(
    check,
    options.codecs ?? browserCodecApis(),
    options.timeoutMs ?? DEFAULT_CHECK_TIMEOUT_MS,
  );
}
