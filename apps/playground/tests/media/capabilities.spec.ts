import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Browser, ConsoleMessage, Page } from '@playwright/test';

import { closePage, gotoWithRetry } from './playground';

type Support = 'supported' | 'unsupported' | 'unknown';
type Where = 'page' | 'worker';

interface Check {
  id: string;
  kind: 'video-decode' | 'video-encode' | 'audio-decode' | 'audio-encode';
  codec: string;
  width?: number;
  height?: number;
  framerate?: number;
  bitrate?: number;
  sampleRate?: number;
  channels?: number;
}

interface Media {
  webCodecs: {
    videoDecoder: boolean;
    videoEncoder: boolean;
    audioDecoder: boolean;
    audioEncoder: boolean;
  };
  checks: { check: Check; support: Support }[];
  maxDecoders: number;
}

interface Profile {
  renderer: { webgl2: boolean; maxTextureSize: number; renderer: string };
  media: Media;
  platform: {
    opfs: boolean;
    writableFiles: boolean;
    moveFile: boolean;
    abortSignalAny: boolean;
    webLocks: boolean;
    wakeLock: boolean;
    secureContext: boolean;
    missing: string[];
  };
  device: {
    hardwareConcurrency: number;
    deviceMemoryGiB: number | null;
    crossOriginIsolated: boolean;
  };
}

interface Stats {
  decoders: number;
  openReaders: number;
  cachedFrames: number;
  cachedBytes: number;
  pending: number;
  handedOut: number;
}

interface DecodeReport {
  entries: { outcome: 'frame' | 'none' | 'rejected' | 'hang'; code?: string; stats: Stats }[];
  diagnostics: { code: string; asset: string }[];
  afterDispose: Stats;
  received: number;
  closedByCheck: number;
  openFrames: number;
  openBitmaps: number;
  decoders: { created: number; live: number; peak: number };
  readersOpened: number;
  readersClosed: number;
  unhandledRejections: number;
}

interface DecodeRequest {
  asset: string;
  time?: number;
}

type DecodeStep =
  { type: 'frame'; request: DecodeRequest } | { type: 'burst'; requests: DecodeRequest[] };

interface DecodeJob {
  assets: Record<string, { kind: 'video'; location: string; fingerprint: string }>;
  options: { maxDecoders: number };
  guardMs: number;
  steps: DecodeStep[];
}

interface Hooks {
  appSession?: { capabilities(): Profile | undefined };
  media?: {
    storeMedia(name: string, base64: string): Promise<string>;
    probeMedia(
      request: { location: string; abort: 'none' },
      where: Where,
    ): Promise<{
      result: {
        ok: boolean;
        value?: { media: { kind: string; metadata: { videoCodec?: string } } };
      };
    }>;
    canDecode(codec: string, width: number, height: number): Promise<boolean>;
    probeCapabilities(): Promise<Media>;
    probeEngineWorkerCapabilities(): Promise<Media>;
    checkVideoDecode(video: {
      videoCodec: string;
      width: number;
      height: number;
    }): Promise<Support>;
    loadMediaPlan(
      locations: Record<string, string>,
    ): Promise<{ duration: number; segments: number; diagnostics: string[] }>;
  };
  decode?: { run(job: DecodeJob, where: Where): Promise<DecodeReport> };
  mediaSource?(command: 'stats' | 'dispose'): Promise<{
    stats: Stats;
    handedOut: number;
    closed: number;
    diagnostics: string[];
  }>;
}

interface Host {
  moviemakerPlayground?: Hooks;
  __engineReady?: { maxTextureSize: number; renderer: string }[];
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const PROFILE_LOG = 'capability profile';
const GUARD_MS = 20_000;
const SUPPORTS: readonly Support[] = ['supported', 'unsupported', 'unknown'];

// The profile and level a phone's main camera writes.
const PHONE_CODEC = { codec: 'avc1.640028', width: 1920, height: 1080 };

// The same stream with the profile byte of its `avcC` box changed to 1, which no H.264 profile is.
const REFUSED_PROFILE = 0x01;
// The bytes after the box's name and its version byte are the profile, its compatibility flags, and the level.
const PROFILE_BYTE_AFTER_NAME = 5;

const STEREO = 2;

// Restated from the plan, in the order the plan lists them.
const EXPECTED_CHECKS: readonly Check[] = [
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
const KIND_COUNTS = { 'video-decode': 5, 'video-encode': 3, 'audio-decode': 4, 'audio-encode': 2 };
const MAX_DECODERS = 2;
const REQUESTS = 200;

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

// Every file here is under 3 MiB, so its fingerprint hashes all of it.
async function fingerprintOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `fp1-${bytes.length}-${hex}`;
}

const hex = (byte: number | undefined): string => (byte ?? 0).toString(16).padStart(2, '0');

// RFC 6381: `avc1.` and the profile, compatibility flags, and level bytes of the `avcC` box, in hex.
function codecOf(bytes: Buffer): string {
  const box = bytes.indexOf('avcC');
  expect(box, 'the file has an avcC box').toBeGreaterThan(0);
  const [profile, flags, level] = bytes.subarray(
    box + PROFILE_BYTE_AFTER_NAME,
    box + PROFILE_BYTE_AFTER_NAME + 3,
  );
  return `avc1.${hex(profile)}${hex(flags)}${hex(level)}`;
}

const FIXTURE_CODEC = { codec: codecOf(fixtureBytes('video-h264')), width: 320, height: 180 };

function refusedVideoBytes(): { bytes: Buffer; codec: string } {
  const bytes = Buffer.from(fixtureBytes('video-h264'));
  const box = bytes.indexOf('avcC');
  expect(bytes.indexOf('avcC', box + 1), 'only one avcC box').toBe(-1);
  // Constrained Baseline, as the codec string of the fixture says.
  expect(bytes[box + PROFILE_BYTE_AFTER_NAME]).toBe(0x42);
  bytes[box + PROFILE_BYTE_AFTER_NAME] = REFUSED_PROFILE;
  return { bytes, codec: codecOf(bytes) };
}

interface Opened {
  page: Page;
  logged: ConsoleMessage[];
}

async function openPlayground(browser: Browser): Promise<Opened> {
  const page = await browser.newPage();
  const logged: ConsoleMessage[] = [];
  page.on('console', (message) => {
    if (message.text().startsWith(PROFILE_LOG)) logged.push(message);
  });
  // Every `ready` message of every worker the page starts, read off the worker itself.
  await page.addInitScript(() => {
    const NativeWorker = globalThis.Worker;
    const seen: { maxTextureSize: number; renderer: string }[] = [];
    (globalThis as Host).__engineReady = seen;
    globalThis.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', (event: MessageEvent<unknown>) => {
          const data = event.data as { type?: string; maxTextureSize: number; renderer: string };
          if (data?.type === 'ready') {
            seen.push({ maxTextureSize: data.maxTextureSize, renderer: data.renderer });
          }
        });
      }
    };
  });
  try {
    await gotoWithRetry(page);
  } catch (error) {
    await closePage(page);
    throw error;
  }
  await page.waitForFunction(() => {
    const host = globalThis as Host;
    return (
      host.moviemakerPlayground?.appSession?.capabilities() !== undefined &&
      host.moviemakerPlayground.media !== undefined &&
      host.moviemakerPlayground.decode !== undefined &&
      host.moviemakerPlayground.mediaSource !== undefined
    );
  });
  return { page, logged };
}

const readProfile = (page: Page): Promise<Profile> =>
  page.evaluate(
    () => (globalThis as Host).moviemakerPlayground?.appSession?.capabilities() as Profile,
  );

// What the browser itself says on the page, read without the app.
const readBrowserFacts = (page: Page) =>
  page.evaluate(() => {
    const navigatorFacts = navigator as Navigator & { deviceMemory?: number };
    const canvas = new OffscreenCanvas(1, 1);
    const gl = canvas.getContext('webgl2');
    const info = gl?.getExtension('WEBGL_debug_renderer_info');
    return {
      secure: isSecureContext && typeof crypto.subtle === 'object' && crypto.subtle !== null,
      wakeLock: typeof navigator.wakeLock?.request === 'function',
      cores: navigator.hardwareConcurrency,
      memory: navigatorFacts.deviceMemory ?? null,
      isolated: crossOriginIsolated,
      gl:
        gl === null || gl === undefined
          ? null
          : {
              maxTextureSize: gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
              renderer: String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
            },
    };
  });

function checkVideoDecode(
  page: Page,
  video: { videoCodec: string; width: number; height: number },
): Promise<Support> {
  return page.evaluate(async (asset) => {
    const media = (globalThis as Host).moviemakerPlayground?.media;
    if (media === undefined) throw new Error('the playground has no media check');
    return media.checkVideoDecode(asset);
  }, video);
}

function storeFile(page: Page, name: string, bytes: Buffer): Promise<string> {
  return page.evaluate(
    async ([storeName, data]) => {
      const media = (globalThis as Host).moviemakerPlayground?.media;
      if (media === undefined) throw new Error('the playground has no media check');
      return media.storeMedia(storeName, data);
    },
    [name, bytes.toString('base64')] as const,
  );
}

function runDecode(page: Page, job: DecodeJob, where: Where): Promise<DecodeReport> {
  return page.evaluate(
    async ([jobToRun, at]) => {
      const decode = (globalThis as Host).moviemakerPlayground?.decode;
      if (decode === undefined) throw new Error('the playground has no decode check');
      return decode.run(jobToRun, at);
    },
    [job, where] as const,
  );
}

let page: Page;
let logged: ConsoleMessage[];
let profile: Profile;

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  ({ page, logged } = await openPlayground(browser));
  profile = await readProfile(page);
});

test.afterAll(async () => {
  await closePage(page as Page | undefined);
});

test('environment: Google Chrome, and what the profile says of it', async ({
  browser,
  headless,
}) => {
  test.info().annotations.push({
    type: 'environment',
    description: `Google Chrome ${browser.version()}, ${headless ? 'headless' : 'headed'}; renderer ${profile.renderer.renderer}, texture ${profile.renderer.maxTextureSize} px, ${profile.device.hardwareConcurrency} cores, memory ${profile.device.deviceMemoryGiB ?? 'unknown'} GiB`,
  });
  expect(Object.keys(profile)).toEqual(['renderer', 'media', 'platform', 'device']);
});

// Q5.143: the page asks again for any check that is unknown, so any of them may later turn real.
const checkAnswers = (profile: Profile): Support[] =>
  profile.media.checks.map((entry) => entry.support);

// The profile without the check answers, to compare what a refresh must not touch.
const withoutCheckAnswers = (profile: Profile): unknown => ({
  ...profile,
  media: {
    ...profile.media,
    checks: profile.media.checks.map((entry) => entry.check),
  },
});

test('the profile appears once with every part, is logged once, and never changes', async ({
  browser,
}) => {
  const fresh = await openPlayground(browser);
  try {
    const first = await fresh.page.evaluate(() => {
      const host = globalThis as Host & { __firstProfile?: Profile };
      host.__firstProfile = host.moviemakerPlayground?.appSession?.capabilities();
      return JSON.stringify(host.__firstProfile);
    });
    // Everything the app does after the profile exists has had time to run again.
    await fresh.page.waitForTimeout(500);
    const after = await fresh.page.evaluate(() => {
      const host = globalThis as Host & { __firstProfile?: Profile };
      const now = host.moviemakerPlayground?.appSession?.capabilities();
      return {
        same: now === host.__firstProfile,
        json: JSON.stringify(now),
      };
    });
    const firstProfile = JSON.parse(first) as Profile;
    const presetAnswers = ['encode-h264-1080p', 'encode-aac'].map((id) => {
      const entry = firstProfile.media.checks.find((candidate) => candidate.check.id === id);
      expect(entry, id).toBeDefined();
      return entry?.support;
    });
    if (presetAnswers.every((answer) => answer !== 'unknown')) {
      expect(after).toEqual({ same: true, json: first });
    } else {
      // Q5.143: only unknown answers, and only to a real answer or unknown again, may have changed.
      const now = JSON.parse(after.json) as Profile;
      expect(withoutCheckAnswers(now)).toEqual(withoutCheckAnswers(firstProfile));
      const nowAnswers = checkAnswers(now);
      checkAnswers(firstProfile).forEach((was, index) => {
        if (was !== 'unknown') expect(nowAnswers[index]).toBe(was);
      });
    }
    expect(fresh.logged).toHaveLength(1);
    expect(fresh.logged[0]?.type()).toBe('info');
    expect(Object.keys(JSON.parse(first) as object)).toEqual([
      'renderer',
      'media',
      'platform',
      'device',
    ]);
  } finally {
    await closePage(fresh.page);
  }
  expect(logged).toHaveLength(1);
});

test('renderer: WebGL 2 is there, and its texture limit and name are what a context of the browser reports', async () => {
  const facts = await readBrowserFacts(page);
  expect(facts.gl).not.toBeNull();
  expect(profile.renderer.webgl2).toBe(true);
  expect(Number.isInteger(profile.renderer.maxTextureSize)).toBe(true);
  expect(profile.renderer.maxTextureSize).toBeGreaterThanOrEqual(8192);
  expect(profile.renderer.maxTextureSize).toBeLessThanOrEqual(65_536);
  expect(profile.renderer.renderer).not.toBe('');
  expect(profile.renderer).toEqual({ webgl2: true, ...facts.gl });
});

test('media: the four WebCodecs classes, the 14 checks in the plan, and the decoder count', async () => {
  expect(Object.keys(profile.media)).toEqual(['webCodecs', 'checks', 'maxDecoders']);
  expect(profile.media.webCodecs).toEqual({
    videoDecoder: true,
    videoEncoder: true,
    audioDecoder: true,
    audioEncoder: true,
  });
  expect(profile.media.maxDecoders).toBe(MAX_DECODERS);

  expect(profile.media.checks).toHaveLength(EXPECTED_CHECKS.length);
  expect(profile.media.checks.map((entry) => entry.check)).toEqual(EXPECTED_CHECKS);
  const kinds = { 'video-decode': 0, 'video-encode': 0, 'audio-decode': 0, 'audio-encode': 0 };
  for (const { check } of profile.media.checks) kinds[check.kind] += 1;
  expect(kinds).toEqual(KIND_COUNTS);
  expect(new Set(profile.media.checks.map((entry) => entry.check.id)).size).toBe(14);

  for (const { check, support } of profile.media.checks) {
    expect(SUPPORTS, check.id).toContain(support);
  }
  const support = new Map(profile.media.checks.map((entry) => [entry.check.id, entry.support]));
  expect(support.get('decode-h264-1080p')).toBe('supported');
  expect(support.get('decode-aac')).toBe('supported');
  // CI's Linux Chrome has no AAC encoder, so only the row's presence is asserted.
  expect(support.has('encode-aac')).toBe(true);
});

test('platform: the browser APIs the app needs are there, and wakeLock says what navigator has', async () => {
  const facts = await readBrowserFacts(page);
  expect(facts.secure).toBe(true);
  expect(Object.keys(profile.platform)).toEqual([
    'opfs',
    'writableFiles',
    'moveFile',
    'abortSignalAny',
    'webLocks',
    'wakeLock',
    'secureContext',
    'missing',
  ]);
  expect(profile.platform).toMatchObject({
    opfs: true,
    writableFiles: true,
    moveFile: true,
    abortSignalAny: true,
    webLocks: true,
    secureContext: true,
  });
  expect(profile.platform.wakeLock).toBe(facts.wakeLock);
  expect(profile.platform.missing).toEqual(facts.wakeLock ? [] : ['wakeLock']);
});

test('device: the cores, memory, and isolation the browser reports', async () => {
  const facts = await readBrowserFacts(page);
  expect(profile.device).toEqual({
    hardwareConcurrency: facts.cores,
    deviceMemoryGiB: facts.memory,
    crossOriginIsolated: facts.isolated,
  });
  expect(profile.device.hardwareConcurrency).toBeGreaterThanOrEqual(1);
  expect(profile.device.crossOriginIsolated).toBe(true);
});

test('the profile is plain data: it survives a structured clone and a JSON round trip unchanged', async () => {
  const outcome = await page.evaluate(async () => {
    const original = (
      globalThis as Host
    ).moviemakerPlayground?.appSession?.capabilities() as Profile;
    const through = await new Promise<string>((done) => {
      const { port1, port2 } = new MessageChannel();
      port2.onmessage = (event: MessageEvent<Profile>) => done(JSON.stringify(event.data));
      port1.postMessage(original);
    });
    return {
      cloned: JSON.stringify(structuredClone(original)),
      viaJson: JSON.stringify(JSON.parse(JSON.stringify(original))),
      original: JSON.stringify(original),
      snapshot: structuredClone(original),
      through,
    };
  });
  expect(outcome.cloned).toBe(outcome.original);
  expect(outcome.viaJson).toBe(outcome.original);
  expect(outcome.through).toBe(outcome.original);
  expect(JSON.parse(outcome.original)).toEqual(outcome.snapshot);
});

test('renderer: the texture limit and name are the ones in the engine worker’s ready message', async () => {
  const ready = await page.evaluate(() => (globalThis as Host).__engineReady);
  expect(ready).toHaveLength(1);
  expect(ready?.[0]?.maxTextureSize).toBeGreaterThanOrEqual(8192);
  expect(profile.renderer.maxTextureSize).toBe(ready?.[0]?.maxTextureSize);
  expect(profile.renderer.renderer).toBe(ready?.[0]?.renderer);
});

// A check that timed out is `unknown` and is asked again by the next call, so ask until none is.
const settledMedia = (target: Page, where: Where): Promise<Media> =>
  target.evaluate(async (at) => {
    const media = (globalThis as Host).moviemakerPlayground?.media;
    if (media === undefined) throw new Error('the playground has no media check');
    const ask = () =>
      at === 'page' ? media.probeCapabilities() : media.probeEngineWorkerCapabilities();
    let latest = await ask();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (latest.checks.every((entry) => entry.support !== 'unknown')) break;
      latest = await ask();
    }
    return latest;
  }, where);

test('the engine worker and the page gather the same media capabilities', async () => {
  const onThePage = await settledMedia(page, 'page');
  const inTheWorker = await settledMedia(page, 'worker');

  expect(inTheWorker.checks.map((entry) => entry.support)).not.toContain('unknown');
  expect(inTheWorker).toEqual(onThePage);
  // The profile was composed at startup from the worker's first answer.
  expect(profile.media.webCodecs).toEqual(inTheWorker.webCodecs);
  expect(profile.media.maxDecoders).toBe(inTheWorker.maxDecoders);
  expect(profile.media.checks.map((entry) => entry.check)).toEqual(
    inTheWorker.checks.map((entry) => entry.check),
  );
  for (const [index, entry] of profile.media.checks.entries()) {
    if (entry.support === 'unknown') continue;
    expect(entry.support, entry.check.id).toBe(inTheWorker.checks[index]?.support);
  }
});

test('the page shows the profile in one line', async () => {
  const facts = await readBrowserFacts(page);
  const missing =
    profile.platform.missing.length === 0 ? 'none' : profile.platform.missing.join(', ');
  await expect(page.getByText(/^Capabilities: /)).toHaveText(
    `Capabilities: WebGL 2 yes, texture ${facts.gl?.maxTextureSize} px, ${MAX_DECODERS} decoders, browser APIs missing: ${missing}`,
  );
  await expect(page.getByText(/^Renderer: /)).toHaveText(`Renderer: ${facts.gl?.renderer}`);
});

test('the capabilities are asked of the browser once per page: a second call asks nothing', async ({
  browser,
}) => {
  const fresh = await openPlayground(browser);
  try {
    const counts = await fresh.page.evaluate(async () => {
      const media = (globalThis as Host).moviemakerPlayground?.media;
      if (media === undefined) throw new Error('the playground has no media check');
      let calls = 0;
      for (const name of [
        'VideoDecoder',
        'VideoEncoder',
        'AudioDecoder',
        'AudioEncoder',
      ] as const) {
        const target = globalThis[name] as unknown as {
          isConfigSupported(config: unknown): Promise<unknown>;
        };
        const original = target.isConfigSupported.bind(target);
        target.isConfigSupported = (config) => {
          calls += 1;
          return original(config);
        };
      }
      const first = await media.probeCapabilities();
      const afterFirst = calls;
      const second = await media.probeCapabilities();
      return {
        afterFirst,
        afterSecond: calls,
        same: JSON.stringify(first) === JSON.stringify(second),
      };
    });
    expect(counts).toEqual({
      afterFirst: EXPECTED_CHECKS.length,
      afterSecond: EXPECTED_CHECKS.length,
      same: true,
    });
  } finally {
    await closePage(fresh.page);
  }
});

test('checkVideoDecode: the fixtures codec and a phone-style H.264 are supported; AAC decodes', async () => {
  for (const { codec, width, height } of [FIXTURE_CODEC, PHONE_CODEC]) {
    expect(
      await checkVideoDecode(page, { videoCodec: codec, width, height }),
      `${codec} ${width}x${height}`,
    ).toBe('supported');
  }
  const aac = profile.media.checks.find((entry) => entry.check.id === 'decode-aac');
  expect(aac?.check.codec).toBe('mp4a.40.2');
  expect(aac?.support).toBe('supported');
});

test('checkVideoDecode: a codec the browser has never heard of, a size beyond any decoder, and a malformed string are never supported', async () => {
  const absurdCodec = await checkVideoDecode(page, {
    videoCodec: 'hev1.1.6.L999.B0',
    width: 1920,
    height: 1080,
  });
  const absurdSize = await checkVideoDecode(page, {
    videoCodec: 'avc1.640028',
    width: 65_535,
    height: 65_535,
  });
  // A string that is no codec at all makes `isConfigSupported` reject, which is `unknown`, never a refusal.
  const noCodec = await checkVideoDecode(page, { videoCodec: '', width: 320, height: 180 });
  test.info().annotations.push({
    type: 'answers',
    description: `hev1 L999 ${absurdCodec}, 65535x65535 ${absurdSize}, empty ${noCodec}`,
  });
  expect(absurdCodec).not.toBe('supported');
  expect(absurdSize).not.toBe('supported');
  expect(noCodec).toBe('unknown');
});

test.describe('a video whose avcC profile is one no decoder knows', () => {
  let location: string;
  let fingerprint: string;
  const refusedVideo = refusedVideoBytes();
  const REFUSED_CODEC = refusedVideo.codec;

  test.beforeAll(async () => {
    location = await storeFile(page, 'video-codec-refused.bin', refusedVideo.bytes);
    fingerprint = await fingerprintOf(refusedVideo.bytes);
  });

  test('the browser refuses it, the probe reads its codec, and checkVideoDecode says unsupported', async () => {
    // The unchanged stream is accepted, so the refusal cannot be an artefact of the size or the call.
    expect(
      await page.evaluate(
        ({ codec, width, height }) =>
          (globalThis as Host).moviemakerPlayground?.media?.canDecode(codec, width, height),
        FIXTURE_CODEC,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        ({ codec, width, height }) =>
          (globalThis as Host).moviemakerPlayground?.media?.canDecode(codec, width, height),
        { codec: REFUSED_CODEC, width: FIXTURE_CODEC.width, height: FIXTURE_CODEC.height },
      ),
    ).toBe(false);
    expect(REFUSED_CODEC).toBe(`avc1.01${FIXTURE_CODEC.codec.slice(-4)}`);

    const probed = await page.evaluate(
      async (where) =>
        (globalThis as Host).moviemakerPlayground?.media?.probeMedia(
          { location: where, abort: 'none' },
          'page',
        ),
      location,
    );
    expect(probed?.result.ok).toBe(true);
    const metadata = probed?.result.value?.media.metadata;
    expect(metadata?.videoCodec).toBe(REFUSED_CODEC);

    expect(
      await checkVideoDecode(page, { videoCodec: REFUSED_CODEC, width: 320, height: 180 }),
    ).toBe('unsupported');
  });

  test('loadMediaPlan reports it before anything is decoded, and keeps the asset in the plan', async ({
    browser,
  }) => {
    const fresh = await openPlayground(browser);
    try {
      const names = ['photo-orientation-6', 'video-h264-aac', 'video-rotated-90', 'photo-png'];
      const locations: Record<string, string> = {};
      for (const name of names) {
        locations[name] = await storeFile(fresh.page, `${name}.bin`, fixtureBytes(name));
      }
      const refusedLocation = await storeFile(
        fresh.page,
        'video-codec-refused.bin',
        refusedVideo.bytes,
      );
      const accepted = await fresh.page.evaluate(
        async (stored) => (globalThis as Host).moviemakerPlayground?.media?.loadMediaPlan(stored),
        locations,
      );
      expect(accepted).toEqual({ duration: 5_502_000, segments: 5, diagnostics: [] });

      // The third asset of the plan stands in as the refused video; assets are numbered in the plan's order.
      const refused = await fresh.page.evaluate(
        async (stored) => (globalThis as Host).moviemakerPlayground?.media?.loadMediaPlan(stored),
        { ...locations, 'video-rotated-90': refusedLocation },
      );
      expect(refused?.diagnostics).toEqual(['video-codec-unsupported media-plan-3']);
      expect(refused?.segments).toBe(5);

      const source = await fresh.page.evaluate(async () =>
        (globalThis as Host).moviemakerPlayground?.mediaSource?.('stats'),
      );
      expect(source?.stats).toEqual({
        decoders: 0,
        openReaders: 0,
        cachedFrames: 0,
        cachedBytes: 0,
        pending: 0,
        handedOut: 0,
      });
      expect(source?.diagnostics).toEqual([]);
    } finally {
      await closePage(fresh.page);
    }
  });

  for (const where of ['worker', 'page'] as const) {
    test(`${REQUESTS} requests on the ${where}: one diagnostic, one reader, and no frame for any`, async () => {
      const steps: DecodeStep[] = Array.from({ length: REQUESTS }, (_, index) => ({
        type: 'frame',
        request: { asset: 'refused', time: index * 10_000 },
      }));
      const report = await runDecode(
        page,
        {
          assets: { refused: { kind: 'video', location, fingerprint } },
          options: { maxDecoders: profile.media.maxDecoders },
          guardMs: GUARD_MS,
          steps,
        },
        where,
      );

      expect(report.entries).toHaveLength(REQUESTS);
      expect(report.entries.filter((entry) => entry.outcome === 'none')).toHaveLength(REQUESTS);
      expect(report.diagnostics).toEqual([{ code: 'video-codec-unsupported', asset: 'refused' }]);
      expect(report.readersOpened).toBe(1);
      expect(report.readersClosed).toBe(1);
      for (const entry of report.entries) {
        expect(entry.stats.decoders).toBeLessThanOrEqual(profile.media.maxDecoders);
      }
      expect(report.decoders.peak).toBeLessThanOrEqual(profile.media.maxDecoders);
      expect(report.afterDispose).toEqual({
        decoders: 0,
        openReaders: 0,
        cachedFrames: 0,
        cachedBytes: 0,
        pending: 0,
        handedOut: 0,
      });
      expect(report.received).toBe(0);
      expect(report.openFrames).toBe(0);
      expect(report.openBitmaps).toBe(0);
      expect(report.decoders.live).toBe(0);
      expect(report.unhandledRejections).toBe(0);
    });
  }

  // Requests that start before the first answer each open their own reader, so only the diagnostic is one.
  test(`${REQUESTS} requests started at once: no frame for any, one diagnostic, and every reader closed`, async () => {
    const report = await runDecode(
      page,
      {
        assets: { refused: { kind: 'video', location, fingerprint } },
        options: { maxDecoders: profile.media.maxDecoders },
        guardMs: GUARD_MS,
        steps: [
          {
            type: 'burst',
            requests: Array.from({ length: REQUESTS }, (_, index) => ({
              asset: 'refused',
              time: index * 10_000,
            })),
          },
        ],
      },
      'worker',
    );
    expect(report.entries.map((entry) => entry.outcome)).toEqual(Array(REQUESTS).fill('none'));
    expect(report.diagnostics).toEqual([{ code: 'video-codec-unsupported', asset: 'refused' }]);
    expect(report.readersOpened).toBeGreaterThanOrEqual(1);
    expect(report.readersClosed).toBe(report.readersOpened);
    expect(report.decoders.peak).toBeLessThanOrEqual(profile.media.maxDecoders);
    expect(report.decoders.live).toBe(0);
    expect(report.unhandledRejections).toBe(0);
  });
});
