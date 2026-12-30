import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Rgb = readonly [number, number, number];
type Status = 'idle' | 'checking' | 'opening' | 'preparing' | 'encoding' | 'finishing';
type Ending = 'done' | 'cancelled' | 'failed';

interface ExportState {
  status: Status | Ending | 'cancelling';
  frames?: { done: number; total: number };
}

interface Failure {
  code: string;
  message: string;
  track?: 'video' | 'audio';
  assetId?: string;
  fingerprints?: string[];
}

type Outcome =
  | { status: 'done'; file: { location: string; displayName: string } }
  | { status: 'cancelled' }
  | { status: 'failed'; failure: Failure }
  | { status: 'refused'; reason: string };

interface Armed {
  duration: number;
  aspect: { w: number; h: number };
  assetIds: string[];
  fingerprints: string[];
}

interface Report {
  bytes: number;
  mimeType: string;
  probe: {
    ok: boolean;
    value?: { size: number; media: { kind: string; metadata: Record<string, unknown> } };
  };
  video: {
    codec: string;
    width: number;
    height: number;
    packets: number;
    times: number[];
    keyPackets: number[];
    first: number;
    end: number;
  } | null;
  audio: {
    codec: string;
    sampleRate: number;
    channels: number;
    packets: number;
    first: number;
    end: number;
  } | null;
  colours: Rgb[][];
  levels: number[];
}

interface Files {
  finished: { name: string; bytes: number }[];
  staged: { name: string; bytes: number }[];
  other: { name: string; bytes: number }[];
}

interface FileCall {
  call: 'open' | 'write' | 'close' | 'abort';
  at: number;
  settled: number | null;
  answer: string | null;
}

type Support = 'supported' | 'unsupported' | 'unknown';
type Mark = 'S' | 'P';

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const FIXTURES = ['photo-orientation-1', 'photo-no-exif', 'video-h264-aac', 'audio-aac-stereo-20s'];
const SECOND = 1_000_000;
const AAC_FRAME_US = Math.ceil((1024 / 48_000) * SECOND);
const TEST_MS = 120_000;
// T134: the pictures done before the second photo is first asked for.
const SECOND_PHOTO_PICTURE = 8;
// T123: flat places away from edges: three inside the quadrants and one in the top band of the ring, whose colour
// differs between the photo (cyan) and the video (it follows the frame), so the check can fail.
const PLACES = [
  { x: 0.3, y: 0.3 },
  { x: 0.7, y: 0.3 },
  { x: 0.3, y: 0.7 },
  { x: 0.5, y: 0.04 },
];
const COLOUR_TOLERANCE = 16;

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

async function hook<Result>(page: Page, method: string, ...args: unknown[]): Promise<Result> {
  return page.evaluate(
    async ([name, params]) => {
      const owner = (globalThis as { moviemakerPlayground?: { export?: Record<string, unknown> } })
        .moviemakerPlayground?.export;
      const fn = owner?.[name];
      if (typeof fn !== 'function') throw new Error(`the export hook has no ${name}`);
      return await (fn as (...values: unknown[]) => unknown).apply(owner, params);
    },
    [method, args] as const,
  ) as Promise<Result>;
}

async function playbackHook<Result>(
  page: Page,
  method: string,
  ...args: unknown[]
): Promise<Result> {
  return page.evaluate(
    async ([name, params]) => {
      const owner = (
        globalThis as { moviemakerPlayground?: { playback?: Record<string, unknown> } }
      ).moviemakerPlayground?.playback;
      const fn = owner?.[name];
      if (typeof fn !== 'function') throw new Error(`the playback hook has no ${name}`);
      return await (fn as (...values: unknown[]) => unknown).apply(owner, params);
    },
    [method, args] as const,
  ) as Promise<Result>;
}

interface ExportPage {
  page: Page;
  locations: Record<string, string>;
  problems: string[];
}

// One page per describe: console warnings and errors and uncaught errors are collected for the group's afterEach.
async function openExportPage(
  browser: Browser,
  problems: string[],
  allowed?: RegExp,
  prepare?: (page: Page) => Promise<void>,
): Promise<ExportPage> {
  const page = await openPlayground(browser, async (opened) => {
    await prepare?.(opened);
    opened.on('console', (message) => {
      if (message.location().url.endsWith('/favicon.ico')) return;
      if (allowed?.test(message.text())) return;
      if (message.type() === 'error' || message.type() === 'warning') {
        problems.push(`console ${message.type()}: ${message.text()}`);
      }
    });
    opened.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  });
  await page.waitForFunction(() => {
    const hooks = (globalThis as { moviemakerPlayground?: Record<string, unknown> })
      .moviemakerPlayground;
    return hooks?.media !== undefined && hooks.export !== undefined;
  });
  const locations: Record<string, string> = {};
  for (const name of FIXTURES) {
    locations[name] = await page.evaluate(
      ([file, base64]) =>
        (
          globalThis as unknown as {
            moviemakerPlayground: {
              media: { storeMedia(name: string, base64: string): Promise<string> };
            };
          }
        ).moviemakerPlayground.media.storeMedia(file!, base64!),
      [`${name}.bin`, fixtureBytes(name).toString('base64')] as const,
    );
  }
  return { page, locations, problems };
}

// A check that timed out answers 'unknown', which is no 'no': the first WebCodecs call of a fresh Chrome can take
// longer than the probe's 5 s under load. The controller asks twice for the same reason (CH3), so this asks up to 3 times.
const ENCODER_ASKS = 3;

// Q5.119 (a): a missing encoder skips the case on Linux only; on any other system it fails.
async function needEncoders(page: Page, mark: Mark, settings: unknown = 'small'): Promise<void> {
  let support = await hook<{ h264: Support; aac: Support }>(page, 'encoders', settings);
  const answered = (found: { h264: Support; aac: Support }): boolean =>
    found.h264 !== 'unknown' && (mark !== 'S' || found.aac !== 'unknown');
  let asks = 1;
  while (!answered(support) && asks < ENCODER_ASKS) {
    asks += 1;
    support = await hook<{ h264: Support; aac: Support }>(page, 'encoders', settings);
  }
  if (asks > 1) {
    test.info().annotations.push({ type: 'encoder-asks', description: `${asks} asks` });
  }
  if (!answered(support)) {
    expect(support, `the encoders never answered in ${ENCODER_ASKS} asks`).toEqual({
      h264: 'supported',
      aac: 'supported',
    });
  }
  const missing =
    support.h264 !== 'supported'
      ? 'no H.264 encoder'
      : mark === 'S' && support.aac !== 'supported'
        ? 'no AAC encoder'
        : undefined;
  if (missing === undefined) return;
  test.skip(process.platform === 'linux', missing);
  expect(missing, 'the encoders this system must have').toBeUndefined();
}

async function exportOnce(
  exported: ExportPage,
  name: 'full' | 'silent' | 'tall',
  options: { seconds?: number } = {},
  settings: unknown = 'small',
): Promise<{ armed: Armed; outcome: Extract<Outcome, { status: 'done' }> }> {
  const { page, locations } = exported;
  const armed = await hook<Armed>(page, 'arm', name, { locations, ...options });
  await hook(page, 'start', settings);
  const outcome = await hook<Outcome>(page, 'outcome');
  expect(outcome, `the export of '${name}'`).toMatchObject({ status: 'done' });
  return { armed, outcome: outcome as Extract<Outcome, { status: 'done' }> };
}

// Cleanup after each case, so no file or fault reaches the next (D8); `keep` leaves it to the group's afterAll.
function useExportPage(
  keep = false,
  allowed?: RegExp,
  prepare?: (page: Page) => Promise<void>,
): ExportPage {
  const group = {} as ExportPage;
  group.problems = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(TEST_MS);
    Object.assign(group, await openExportPage(browser, group.problems, allowed, prepare));
  });
  test.afterEach(async () => {
    expect(group.problems, 'what went wrong on the page').toEqual([]);
    if (keep) return;
    await hook(group.page, 'close').catch(() => undefined);
    await hook(group.page, 'removeFiles').catch(() => undefined);
  });
  test.afterAll(async () => {
    if (keep) {
      await hook(group.page, 'close').catch(() => undefined);
      await hook(group.page, 'removeFiles').catch(() => undefined);
    }
    await closePage(group.page as Page | undefined);
  });
  return group;
}

const maxDifference = (a: readonly Rgb[], b: readonly Rgb[]): number =>
  Math.max(...a.flatMap((colour, index) => colour.map((v, c) => Math.abs(v - b[index]![c]!))));

test.describe('export in Chrome: finished files', () => {
  test.describe('one export of the full project', () => {
    const group = useExportPage(true);
    let finished:
      Promise<{ armed: Armed; location: string; report: Report; files: Files }> | undefined;

    // T122 to T125 share one export per page, made by whichever runs first.
    function shared() {
      finished ??= (async () => {
        const { armed, outcome } = await exportOnce(group, 'full');
        const location = outcome.file.location;
        const report = await hook<Report>(group.page, 'read', location, {
          times: [250_000, 1_250_000, 2_500_000],
          points: PLACES,
          ranges: [
            { from: 50_000, to: 400_000 },
            { from: 1_000_000, to: 1_400_000 },
          ],
        });
        const files = await hook<Files>(group.page, 'files');
        return { armed, location, report, files };
      })();
      return finished;
    }

    test('T122: the file of the full project, as the plan says', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S');
      const { report, files } = await shared();
      expect(report.probe.ok).toBe(true);
      expect(report.probe.value?.media.kind).toBe('video');
      expect(report.mimeType).toMatch(/^video\/mp4/);
      expect(report.video?.codec).toMatch(/^avc1\./);
      test.info().annotations.push({
        type: 'codecs',
        description: `${report.video?.codec} ${report.video?.width}x${report.video?.height}; ${report.audio?.codec}`,
      });
      expect([report.video?.width, report.video?.height]).toEqual([320, 180]);
      expect(report.audio).toMatchObject({ sampleRate: 48_000, channels: 2 });
      expect(report.audio?.codec).toMatch(/^mp4a\./);
      expect(report.video?.packets).toBe(90);
      report.video?.times.forEach((time, n) => {
        expect(Math.abs(time - (n * SECOND) / 30), `packet ${n}`).toBeLessThanOrEqual(1);
      });
      const keys = report.video?.keyPackets ?? [];
      expect(keys[0]).toBe(0);
      [...keys, report.video?.end ?? 0].slice(1).forEach((key, index) => {
        expect(key - (keys[index] ?? 0), 'the gap between key frames').toBeLessThanOrEqual(
          2 * SECOND,
        );
      });
      expect(report.audio?.first).toBeLessThanOrEqual(0);
      expect(report.audio?.first).toBeGreaterThanOrEqual(-50_000);
      const overshoot = (report.audio?.end ?? 0) - 3 * SECOND;
      expect(overshoot).toBeGreaterThanOrEqual(0);
      expect(overshoot).toBeLessThanOrEqual(AAC_FRAME_US);
      expect(files.finished).toHaveLength(1);
      expect(report.bytes).toBe(files.finished[0]?.bytes);
    });

    test('T123: three decoded frames are the preview within 16 per channel', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S');
      const { report } = await shared();
      const preview = await hook<Rgb[][]>(
        group.page,
        'previewColours',
        [250_000, 1_250_000, 2_500_000],
        PLACES,
      );
      const differences = [0, 1, 2].map((row) =>
        maxDifference(report.colours[row]!, preview[row]!),
      );
      test.info().annotations.push({ type: 'colour differences', description: differences.join() });
      differences.forEach((difference, row) => {
        expect(difference, `frame ${row}`).toBeLessThanOrEqual(COLOUR_TOLERANCE);
      });
      // The check must fail when the first frame is held against the third's colours.
      expect(maxDifference(report.colours[0]!, preview[2]!)).toBeGreaterThan(COLOUR_TOLERANCE);
    });

    test('T124: the file is far louder where the movie has sound', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S');
      const { report } = await shared();
      const [quiet, loud] = report.levels as [number, number];
      expect(loud).toBeGreaterThan(0.001);
      expect(loud).toBeGreaterThanOrEqual(20 * quiet);
    });

    test('T125: the logs of that export', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S');
      const { files } = await shared();
      const states = await hook<{ state: ExportState; at: number }[]>(group.page, 'stateLog');
      const statuses = states
        .map((entry) => entry.state.status)
        .filter((status, index, all) => status !== all[index - 1]);
      expect(statuses).toEqual([
        'checking',
        'opening',
        'preparing',
        'encoding',
        'finishing',
        'done',
      ]);
      const frames = states.flatMap((entry) =>
        entry.state.status === 'encoding' ? [entry.state.frames?.done ?? 0] : [],
      );
      frames.forEach((done, index) => {
        expect(done, 'the frame count').toBeGreaterThanOrEqual(frames[index - 1] ?? 0);
      });
      const log = await hook<FileCall[]>(group.page, 'fileLog');
      const calls = (kind: FileCall['call']) => log.filter((entry) => entry.call === kind);
      expect(calls('open')).toHaveLength(1);
      expect(calls('abort')).toHaveLength(0);
      expect(calls('close')).toHaveLength(1);
      const writes = calls('write');
      writes.forEach((write, index) => {
        const before = writes[index - 1];
        if (before === undefined) return;
        expect(before.settled, 'the write before was answered').not.toBeNull();
        expect(write.at, 'no write before the last was answered').toBeGreaterThanOrEqual(
          before.settled ?? Infinity,
        );
      });
      const close = calls('close')[0]!;
      expect(close.at).toBeGreaterThanOrEqual(writes.at(-1)?.settled ?? Infinity);
      const workers = await hook<{ what: 'started' | 'terminated'; at: number }[]>(
        group.page,
        'workerLog',
      );
      const ended = workers.find((entry) => entry.what === 'terminated');
      expect(ended, 'the worker was terminated').toBeDefined();
      expect(ended!.at).toBeLessThanOrEqual(close.at);
      expect(files.finished).toHaveLength(1);
      expect(files.staged).toEqual([]);
    });
  });

  test.describe('the page holds the sounds', () => {
    const group = useExportPage();

    test('T125a: while close is held, the page holds one shared lock per sound', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S');
      const armed = await hook<Armed>(group.page, 'arm', 'full', { locations: group.locations });
      await hook(group.page, 'holdClose');
      await hook(group.page, 'start', 'small');
      expect(await hook<string>(group.page, 'held')).toBe('close');
      const shared = await group.page.evaluate(() =>
        navigator.locks.request('c19-own-client', { mode: 'exclusive' }, async () => {
          const { held } = await navigator.locks.query();
          const own = held?.find((lock) => lock.name === 'c19-own-client')?.clientId;
          return (held ?? []).filter((lock) => lock.mode === 'shared' && lock.clientId === own)
            .length;
        }),
      );
      expect(shared, 'shared locks held by the page').toBe(armed.fingerprints.length);
      await hook(group.page, 'letGo');
      expect(await hook<Outcome>(group.page, 'outcome')).toMatchObject({ status: 'done' });
      const after = await group.page.evaluate(() =>
        navigator.locks.request('c19-own-client', { mode: 'exclusive' }, async () => {
          const { held } = await navigator.locks.query();
          const own = held?.find((lock) => lock.name === 'c19-own-client')?.clientId;
          return (held ?? []).filter((lock) => lock.mode === 'shared' && lock.clientId === own)
            .length;
        }),
      );
      expect(after, 'shared locks after done').toBe(0);
    });
  });

  test.describe('smaller exports and the commands', () => {
    const group = useExportPage();

    const readBack = (location: string) => hook<Report>(group.page, 'read', location);

    test('T121: the environment', async ({ browser }) => {
      test.setTimeout(TEST_MS);
      const small = await hook<{ h264: Support; aac: Support }>(group.page, 'encoders', 'small');
      const full = await hook<{ h264: Support; aac: Support }>(group.page, 'encoders', '1080p');
      const wake = await group.page.evaluate(async () => {
        try {
          const lock = await navigator.wakeLock.request('screen');
          await lock.release();
          return 'granted';
        } catch (error) {
          return `refused: ${(error as Error).name}`;
        }
      });
      const notes = {
        chrome: browser.version(),
        'encoders 320x180': JSON.stringify(small),
        'encoders 1080p': JSON.stringify(full),
        'wake lock': wake,
      };
      for (const [type, description] of Object.entries(notes)) {
        test.info().annotations.push({ type, description });
      }
      if (process.platform === 'linux') return;
      expect(small).toEqual({ h264: 'supported', aac: 'supported' });
      expect(full.h264).toBe('supported');
    });

    test('T126: the silent project has 30 packets and no sound track', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      const { outcome } = await exportOnce(group, 'silent');
      const report = await readBack(outcome.file.location);
      expect(report.video?.packets).toBe(30);
      expect(report.audio).toBeNull();
    });

    test('T127: the tall project is 180 by 320', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      const { outcome } = await exportOnce(group, 'tall');
      const report = await readBack(outcome.file.location);
      expect([report.video?.width, report.video?.height]).toEqual([180, 320]);
      test.info().annotations.push({ type: 'codec', description: report.video?.codec ?? '' });
    });

    test('T128: the full project cut to 2 s, with the real settings', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'S', '1080p');
      const began = Date.now();
      const { outcome } = await exportOnce(group, 'full', { seconds: 2 }, '1080p');
      const took = Date.now() - began;
      const report = await readBack(outcome.file.location);
      test.info().annotations.push({
        type: 'speed',
        description: `${took} ms for 60 frames at 1920x1080; ${report.video?.codec}, ${report.audio?.codec}`,
      });
      expect([report.video?.width, report.video?.height]).toEqual([1920, 1080]);
      expect(report.video?.packets).toBe(60);
      expect(report.audio).not.toBeNull();
    });

    test('T129: two starts at once, then a third', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      await hook(group.page, 'arm', 'silent', { locations: group.locations });
      const [first, second] = await group.page.evaluate(() => {
        const owner = (
          globalThis as unknown as {
            moviemakerPlayground: { export: { start(settings: string): number } };
          }
        ).moviemakerPlayground.export;
        return [owner.start('small'), owner.start('small')] as const;
      });
      expect(await hook<Outcome>(group.page, 'outcome', second)).toEqual({
        status: 'refused',
        reason: 'busy',
      });
      const one = (await hook<Outcome>(group.page, 'outcome', first)) as Extract<
        Outcome,
        { status: 'done' }
      >;
      expect(one.status).toBe('done');
      const before = await hook<Files>(group.page, 'files');
      await hook(group.page, 'start', 'small');
      const two = (await hook<Outcome>(group.page, 'outcome')) as Extract<
        Outcome,
        { status: 'done' }
      >;
      expect(two.status).toBe('done');
      expect(two.file.location).not.toBe(one.file.location);
      expect(two.file.displayName).not.toBe(one.file.displayName);
      const after = await hook<Files>(group.page, 'files');
      expect(after.finished).toHaveLength(2);
      for (const file of before.finished) {
        expect(after.finished).toContainEqual(file);
      }
    });

    test('T130: an edit and another project while open is held leave the file as it was', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      await hook(group.page, 'arm', 'silent', { locations: group.locations });
      await hook(group.page, 'holdOpen');
      await hook(group.page, 'start', 'small');
      expect(await hook<string>(group.page, 'held')).toBe('open');
      await hook(group.page, 'edit');
      await hook(group.page, 'openOther');
      await hook(group.page, 'letGo');
      const outcome = await hook<Outcome>(group.page, 'outcome');
      expect(outcome).toMatchObject({ status: 'done' });
      const report = await readBack(
        (outcome as Extract<Outcome, { status: 'done' }>).file.location,
      );
      expect(report.video?.packets).toBe(30);
    });

    test('T131: starting an export pauses a playing preview', async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      await hook(group.page, 'arm', 'silent', { locations: group.locations, seconds: 20 });
      await group.page.getByRole('button', { name: 'Play movie' }).click();
      await group.page.waitForFunction(
        () => {
          const owner = (
            globalThis as unknown as {
              moviemakerPlayground: { export: { playback(): string } };
            }
          ).moviemakerPlayground.export;
          return owner.playback() === 'playing';
        },
        undefined,
        { timeout: 20_000 },
      );
      const status = await group.page.evaluate(() => {
        const owner = (
          globalThis as unknown as {
            moviemakerPlayground: {
              export: { start(settings: string): number; playback(): string };
            };
          }
        ).moviemakerPlayground.export;
        owner.start('small');
        return owner.playback();
      });
      expect(status).toBe('paused');
      expect(await hook<Outcome>(group.page, 'cancel')).toMatchObject({ status: 'cancelled' });
    });
  });
});

type CancelAnswer = { status: 'cancelled' | 'done' | 'failed' | 'not-running' };

// Every file is under 3 MiB, so the fingerprint hashes all of it (as jobs.spec.ts does).
async function fingerprintOf(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes)));
  return `fp1-${bytes.length}-${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}

// A cancel that has to wait for a held call: started, seen to be under way, then every hold let go.
async function cancelAndLetGo(page: Page): Promise<CancelAnswer> {
  const answer = hook<CancelAnswer>(page, 'cancel');
  await hook(page, 'reached', { status: 'cancelling' });
  await hook(page, 'letGo');
  return answer;
}

// After a cancel: no finished file and no staged one, read at once. Chrome's own `.crswap` is only noted.
async function expectNoFile(page: Page): Promise<void> {
  const files = await hook<Files>(page, 'files');
  for (const other of files.other) {
    test
      .info()
      .annotations.push({ type: 'other file', description: `${other.name}: ${other.bytes} bytes` });
  }
  expect(files.finished, 'finished files').toEqual([]);
  expect(files.staged, 'staged files').toEqual([]);
}

const jobsOf = (page: Page) =>
  hook<{ kind: string; of: string; outcome: string | null }[]>(page, 'jobLog');
const filesCalled = async (page: Page) =>
  (await hook<FileCall[]>(page, 'fileLog')).map((entry) => entry.call);

test.describe('export in Chrome: cancels', () => {
  const group = useExportPage();

  test('T132: a cancel while open is held', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'holdOpen');
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('open');
    expect(await cancelAndLetGo(group.page)).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await expectNoFile(group.page);
  });

  test('T132a: a cancel while checking, the first photo probe held', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    const photo = await fingerprintOf(fixtureBytes('photo-orientation-1'));
    await hook(group.page, 'holdJob', photo);
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('job');
    expect((await hook<ExportState>(group.page, 'state')).status).toBe('checking');
    expect(await cancelAndLetGo(group.page)).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    expect(await jobsOf(group.page)).toContainEqual({
      kind: 'probe',
      of: photo,
      outcome: 'cancelled',
    });
    expect(await filesCalled(group.page)).not.toContain('open');
    await expectNoFile(group.page);
  });

  test('T133: a cancel while a sound is being prepared', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'S');
    const armed = await hook<Armed>(group.page, 'arm', 'full', { locations: group.locations });
    await hook(group.page, 'holdJob', armed.fingerprints[0]);
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('job');
    expect((await hook<ExportState>(group.page, 'state')).status).toBe('preparing');
    expect(await cancelAndLetGo(group.page)).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    expect(await jobsOf(group.page)).toContainEqual({
      kind: 'prepared-audio',
      of: armed.fingerprints[0],
      outcome: 'cancelled',
    });
    await expectNoFile(group.page);
  });

  test('T134: the second photo never comes: the worker is ended after 2 s', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    // The worker asks once for each photo: the second request is the second photo's, made for picture 8 (the crossfade
    // starts at 0.25 s, 30 fps). With eight pictures done, picture 8 is rendering and the worker is stuck on that
    // request, however slow the encoder is.
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: SECOND_PHOTO_PICTURE });
    expect((await hook<ExportState>(group.page, 'state')).status).toBe('encoding');
    const began = Date.now();
    expect(await hook<CancelAnswer>(group.page, 'cancel')).toMatchObject({ status: 'cancelled' });
    const took = Date.now() - began;
    test.info().annotations.push({ type: 'cancel took', description: `${took} ms` });
    expect(took).toBeGreaterThanOrEqual(1_500);
    expect(took).toBeLessThan(20_000);
    expect(await hook<{ what: string }[]>(group.page, 'workerLog')).toContainEqual(
      expect.objectContaining({ what: 'terminated' }),
    );
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await expectNoFile(group.page);
  });

  // The writes the library has made when `finishing` begins: the header and the first block of pictures come before it,
  // so the first write after it is the next one. Counted on an export of its own, so no number is guessed.
  async function writesBeforeFinishing(): Promise<number> {
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toMatchObject({ status: 'done' });
    const log = await hook<FileCall[]>(group.page, 'fileLog');
    const states = await hook<{ state: ExportState; at: number }[]>(group.page, 'stateLog');
    const finishing = states.find((entry) => entry.state.status === 'finishing')?.at ?? 0;
    await hook(group.page, 'removeFiles');
    return log.filter((entry) => entry.call === 'write' && entry.at < finishing).length;
  }

  test('T135: a cancel in finishing, the first write of finishing held', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    const before = await writesBeforeFinishing();
    expect(before, 'writes made before finishing').toBeGreaterThan(0);
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'holdWrite', before + 1);
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('write');
    expect((await hook<ExportState>(group.page, 'state')).status).toBe('finishing');
    // `finished` has not come: the library is still writing, and the writer has not been closed.
    expect(await filesCalled(group.page)).not.toContain('close');
    expect(await cancelAndLetGo(group.page)).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await expectNoFile(group.page);
  });

  test('T136: a cancel while close is held', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'holdClose');
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('close');
    expect(await cancelAndLetGo(group.page)).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await expectNoFile(group.page);
  });

  test('T137: close and abort held, close let go first: the file is kept', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'holdClose');
    await hook(group.page, 'holdAbort');
    await hook(group.page, 'start', 'small');
    expect(await hook<string>(group.page, 'held')).toBe('close');
    const cancelling = hook<CancelAnswer>(group.page, 'cancel');
    expect(await hook<string>(group.page, 'held')).toBe('abort');
    await hook(group.page, 'letGo', 'close');
    expect(await cancelling).toMatchObject({ status: 'done' });
    const outcome = await hook<Outcome>(group.page, 'outcome');
    expect(outcome).toMatchObject({ status: 'done' });
    const kept = (await hook<Files>(group.page, 'files')).finished;
    expect(kept).toHaveLength(1);
    await hook(group.page, 'letGo', 'abort');
    await group.page.waitForFunction(() => {
      const owner = (
        globalThis as unknown as {
          moviemakerPlayground: {
            export: { fileLog(): { call: string; settled: number | null }[] };
          };
        }
      ).moviemakerPlayground.export;
      return owner.fileLog().some((entry) => entry.call === 'abort' && entry.settled !== null);
    });
    const after = await hook<Files>(group.page, 'files');
    expect(after.finished).toEqual(kept);
    expect(after.staged).toEqual([]);
  });

  test('T138: dispose in the middle of the pictures, then start is refused', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    await hook(group.page, 'dispose');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    await expectNoFile(group.page);
  });
});

test.describe('export in Chrome: the page ends', () => {
  const group = useExportPage();

  test('T138a: the real parts closed in the middle of the pictures', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    await hook(group.page, 'endPage');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    await expectNoFile(group.page);
  });
});

test.describe('export in Chrome: the page ends, in order', () => {
  const group = useExportPage();

  test('T138b: the export is ended before the playback controller', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await playbackHook(group.page, 'arm', 'silent', { audio: false });
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    // Ending a scrub is the one change disposing a paused playback controller makes that its state log shows.
    expect(await playbackHook<{ ok: boolean }>(group.page, 'beginScrub')).toMatchObject({
      ok: true,
    });
    await hook(group.page, 'endPage');
    const log = await playbackHook<{ scrubbing: boolean; at: number }[]>(group.page, 'stateLog');
    const scrubEnded = log.find(
      (change, index) => index > 0 && log[index - 1]!.scrubbing && !change.scrubbing,
    );
    const states = await hook<{ state: ExportState; at: number }[]>(group.page, 'stateLog');
    const cancelled = states.find((entry) => entry.state.status === 'cancelled');
    expect(scrubEnded, 'the playback controller was disposed').toBeDefined();
    expect(cancelled, 'the export was cancelled').toBeDefined();
    expect(cancelled!.at).toBeLessThan(scrubEnded!.at);
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
  });
});

test.describe('export in Chrome: a page that reloads', () => {
  const group = useExportPage();

  async function reload(): Promise<void> {
    try {
      await group.page.reload();
    } catch {
      await group.page.reload();
    }
    await group.page.waitForFunction(() => {
      const hooks = (globalThis as { moviemakerPlayground?: Record<string, unknown> })
        .moviemakerPlayground;
      return hooks?.media !== undefined && hooks.export !== undefined;
    });
  }

  test('T139: a reload in the middle of the pictures leaves no staged file', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await hook(group.page, 'arm', 'silent', { locations: group.locations });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    expect((await hook<Files>(group.page, 'files')).staged.length).toBeGreaterThan(0);
    // The old page's lock may be freed a little late: start-up leaves a staged file whose lock is held, so reload again.
    const until = Date.now() + 60_000;
    let files: Files;
    let reloads = 0;
    do {
      await reload();
      reloads += 1;
      files = await hook<Files>(group.page, 'files');
    } while (files.staged.length > 0 && Date.now() < until);
    test.info().annotations.push({ type: 'reloads', description: String(reloads) });
    for (const other of files.other) {
      test.info().annotations.push({
        type: 'other file',
        description: `${other.name}: ${other.bytes} bytes`,
      });
    }
    expect(files.staged, 'staged files').toEqual([]);
    expect(files.finished, 'finished files').toEqual([]);
  });
});

// Each fault ends with no file left; T140 to T142 then make a good export on the same page (EN7).
async function goodExportAfter(group: ExportPage): Promise<void> {
  await exportOnce(group, 'silent');
  expect((await hook<Files>(group.page, 'files')).finished).toHaveLength(1);
}

async function failedOutcome(page: Page): Promise<Failure> {
  const outcome = await hook<Outcome>(page, 'outcome');
  expect(outcome.status).toBe('failed');
  return (outcome as Extract<Outcome, { status: 'failed' }>).failure;
}

test.describe('export in Chrome: faults', () => {
  const group = useExportPage();

  async function armSilent(arm: object = {}): Promise<void> {
    await hook(group.page, 'arm', 'silent', { locations: group.locations, ...arm });
  }

  test('T140: the first write answers no-space', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'failWrite', 1, 'no-space');
    await hook(group.page, 'start', 'small');
    expect((await failedOutcome(group.page)).code).toBe('no-space');
    await expectNoFile(group.page);
    await goodExportAfter(group);
  });

  test('T140: close answers io-error', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'failClose', 'io-error');
    await hook(group.page, 'start', 'small');
    expect((await failedOutcome(group.page)).code).toBe('file-failed');
    await expectNoFile(group.page);
    await goodExportAfter(group);
  });

  test('T141: the worker is killed in the middle: worker-failed', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    await hook(group.page, 'killWorker');
    expect((await failedOutcome(group.page)).code).toBe('worker-failed');
    await expectNoFile(group.page);
    await hook(group.page, 'removeFiles');
    await goodExportAfter(group);
  });

  test('T142: a worker that hangs, with clocks four times faster: stalled', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await goodExportAfter(group);
    await hook(group.page, 'removeFiles');
    await armSilent({ timeScale: 4 });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    const began = Date.now();
    await hook(group.page, 'start', 'small');
    expect((await failedOutcome(group.page)).code).toBe('stalled');
    const took = Date.now() - began;
    test.info().annotations.push({ type: 'stalled after', description: `${took} ms` });
    expect(took).toBeGreaterThanOrEqual(10_000);
    await expectNoFile(group.page);
    await hook(group.page, 'removeFiles');
    await goodExportAfter(group);
  });

  for (const how of ['none', 'throw'] as const) {
    test(`T143: the second photo's source ${how === 'none' ? 'has no picture' : 'throws'}`, async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      const armed = await hook<Armed>(group.page, 'arm', 'silent', { locations: group.locations });
      // The worker asks the frame source once for each photo: request 2 is the second photo's.
      await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how } });
      await hook(group.page, 'start', 'small');
      const failure = await failedOutcome(group.page);
      expect(failure.code).toBe('picture-missing');
      expect(failure.assetId).toBe(armed.assetIds[1]);
      await expectNoFile(group.page);
    });
  }
});

test.describe('export in Chrome: faults in the sound', () => {
  const group = useExportPage();

  test('T144: a sound that the mix lacks: sound-missing', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'S');
    const armed = await hook<Armed>(group.page, 'arm', 'full', { locations: group.locations });
    await hook(group.page, 'useFaultyWorker', { sound: { read: 1, how: 'not-prepared' } });
    await hook(group.page, 'start', 'small');
    const failure = await failedOutcome(group.page);
    expect(failure.code).toBe('sound-missing');
    expect(failure.fingerprints?.length).toBeGreaterThan(0);
    for (const fingerprint of failure.fingerprints ?? []) {
      expect(armed.fingerprints).toContain(fingerprint);
    }
    await expectNoFile(group.page);
  });
});

const exportDiagnostics = async (page: Page) =>
  (await hook<{ kind: string; code: string; fingerprint?: string }[]>(page, 'diagnostics')).filter(
    (entry) => entry.kind === 'export',
  );

// The session keeps its diagnostics from one `arm` to the next, so a case that counts them has a page of its own.
test.describe('export in Chrome: a sound that cannot be prepared', () => {
  const group = useExportPage();

  test('T145: sound-not-prepared without consent', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'S');
    const tone = await fingerprintOf(fixtureBytes('audio-aac-stereo-20s'));
    const armed = await hook<Armed>(group.page, 'arm', 'full', { locations: group.locations });
    expect(armed.fingerprints).toContain(tone);
    await hook(group.page, 'failJob', tone);
    await hook(group.page, 'start', 'small');
    const failure = await failedOutcome(group.page);
    expect(failure.code).toBe('sound-not-prepared');
    expect(failure.fingerprints).toContain(tone);
    await expectNoFile(group.page);
  });
});

test.describe('export in Chrome: a sound that cannot be prepared, accepted', () => {
  const group = useExportPage();

  test('T145: with consent, a file whose music is silent, and one diagnostic', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'S');
    const tone = await fingerprintOf(fixtureBytes('audio-aac-stereo-20s'));
    await hook(group.page, 'arm', 'full', { locations: group.locations });
    await hook(group.page, 'failJob', tone);
    await hook(group.page, 'start', 'small', { acceptProblems: true });
    const outcome = await hook<Outcome>(group.page, 'outcome');
    expect(outcome).toMatchObject({ status: 'done' });
    // The music plays from 0.5 s and the video's sound from 1 s.
    const report = await hook<Report>(
      group.page,
      'read',
      (outcome as Extract<Outcome, { status: 'done' }>).file.location,
      { ranges: [{ from: 550_000, to: 950_000 }] },
    );
    expect(report.audio).not.toBeNull();
    expect(report.levels[0], 'the music where it should be').toBeLessThan(0.001);
    // The worker's gap for the sound takes the place of the entry made when its preparation failed (DX3, same key).
    expect(await exportDiagnostics(group.page)).toEqual([
      expect.objectContaining({ code: 'sound-missing', fingerprint: tone }),
    ]);
  });
});

// CH5 to CH7, DX3: without consent the list is given and nothing is made; with it a file is made and the gap is reported.
const CHECK_CASES = [
  {
    problem: 'no-location',
    title: 'a photo with no location',
    listed: { code: 'missing-asset' },
    diagnostic: 'missing-asset',
  },
  {
    problem: 'deleted',
    title: 'a photo that was deleted',
    listed: { code: 'unreadable-asset', reason: 'failed' },
    diagnostic: 'picture-missing',
  },
  {
    problem: 'changed',
    title: 'a photo replaced by another file of its size',
    listed: { code: 'unreadable-asset', reason: 'changed' },
    diagnostic: 'unreadable-asset',
  },
  {
    problem: 'unknown-preset',
    title: 'an unknown transition',
    listed: { code: 'unknown-preset' },
    diagnostic: 'unknown-preset',
  },
] as const;

for (const { problem, title, listed, diagnostic } of CHECK_CASES) {
  test.describe(`export in Chrome: what the check finds: ${title}`, () => {
    // The preview shows the opened project, and its worker warns about the file that is not there (review B6).
    const group = useExportPage(
      false,
      problem === 'deleted' ? /media frame source .*source-missing/ : undefined,
    );

    test(`T146: ${title}`, async () => {
      test.setTimeout(TEST_MS);
      await needEncoders(group.page, 'P');
      const armed = await hook<Armed>(group.page, 'arm', 'silent', {
        locations: group.locations,
        problem,
      });
      await hook(group.page, 'start', 'small');
      const refused = await hook<Outcome & { problems?: object[] }>(group.page, 'outcome');
      expect(refused).toMatchObject({ status: 'refused', reason: 'problems' });
      expect(refused.problems).toEqual([
        expect.objectContaining({
          ...listed,
          ...(problem === 'unknown-preset' ? {} : { assetId: armed.assetIds[0] }),
        }),
      ]);
      await expectNoFile(group.page);
      await hook(group.page, 'start', 'small', { acceptProblems: true });
      expect(await hook<Outcome>(group.page, 'outcome')).toMatchObject({ status: 'done' });
      expect((await hook<Files>(group.page, 'files')).finished).toHaveLength(1);
      expect((await exportDiagnostics(group.page)).map((entry) => entry.code)).toEqual([
        diagnostic,
      ]);
    });
  });
}

test.describe('export in Chrome: the encoders and the abort', () => {
  const group = useExportPage();

  test('T147: a sound codec that Chrome refuses: unsupported, and no file opened', async () => {
    test.setTimeout(TEST_MS);
    const support = await hook<{ h264: Support; aac: Support }>(group.page, 'encoders', 'small');
    // mp4a.40.42 is accepted by Chrome 159; mp4a.40.99 is refused (2026-12-24, C1).
    const refused =
      support.aac === 'supported'
        ? {
            container: 'mp4',
            box: { width: 320, height: 180 },
            frameRate: { num: 30, den: 1 },
            video: { codec: 'h264', codecString: 'avc1.640028', bitrate: 8_000_000 },
            audio: { codec: 'aac', codecString: 'mp4a.40.99', bitrate: 192_000 },
          }
        : 'small';
    await hook(group.page, 'arm', 'full', { locations: group.locations });
    await hook(group.page, 'start', refused);
    const failure = await failedOutcome(group.page);
    expect(failure.code).toBe('unsupported');
    expect(failure.track).toBe(support.h264 !== 'supported' ? 'video' : 'audio');
    expect(await filesCalled(group.page)).not.toContain('open');
    await expectNoFile(group.page);
  });

  test('T148: an abort that never answers, with clocks four times faster', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await exportOnce(group, 'silent');
    await hook(group.page, 'removeFiles');
    await hook(group.page, 'arm', 'silent', { locations: group.locations, timeScale: 4 });
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'holdAbort');
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    const cancelling = hook<CancelAnswer>(group.page, 'cancel');
    expect(await hook<string>(group.page, 'held')).toBe('abort');
    expect(await cancelling).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    expect((await exportDiagnostics(group.page)).map((entry) => entry.code)).toContain('file-left');
    expect((await hook<Files>(group.page, 'files')).staged).toHaveLength(1);
    await hook(group.page, 'letGo', 'abort');
    await expect
      .poll(async () => (await hook<Files>(group.page, 'files')).staged, { timeout: 10_000 })
      .toEqual([]);
    expect((await hook<Files>(group.page, 'files')).finished).toEqual([]);
  });
});

type ListenerCall = { command: string; answer: unknown };

test.describe('export in Chrome: commands from listeners', () => {
  const group = useExportPage();

  const armSilent = () => hook(group.page, 'arm', 'silent', { locations: group.locations });
  const listenerCalls = () => hook<ListenerCall[]>(group.page, 'listenerCalls');

  test('T149: start from a listener at done runs a second export of its own', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'callFromListener', { status: 'done' }, 'start');
    await hook(group.page, 'start', 'small');
    const first = await hook<Outcome>(group.page, 'outcome');
    expect(first).toMatchObject({ status: 'done' });
    const calls = await listenerCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ command: 'start', answer: { status: 'done' } });
    const second = calls[0]!.answer as Extract<Outcome, { status: 'done' }>;
    expect(second.file.location).not.toBe(
      (first as Extract<Outcome, { status: 'done' }>).file.location,
    );
    expect((await hook<Files>(group.page, 'files')).finished).toHaveLength(2);
  });

  test('T149: cancel from a listener in the middle of the pictures', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'callFromListener', { status: 'encoding', frames: 1 }, 'cancel');
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    const calls = await listenerCalls();
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ command: 'cancel', answer: { status: 'cancelled' } });
    await expectNoFile(group.page);
  });

  test('T149: dispose from the store listener at a failure, then start is refused', async () => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    await armSilent();
    await hook(group.page, 'failWrite', 1, 'no-space');
    await hook(group.page, 'callFromListener', { status: 'failed' }, 'dispose', 'store');
    await hook(group.page, 'start', 'small');
    expect((await failedOutcome(group.page)).code).toBe('no-space');
    const calls = await listenerCalls();
    expect(calls.map((call) => call.command)).toEqual(['dispose']);
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({
      status: 'refused',
      reason: 'disposed',
    });
    await expectNoFile(group.page);
  });
});

interface LockRecord {
  what: 'request' | 'granted' | 'refused' | 'release';
  at: number;
}

// Runs before the page loads: notes each request to the screen wake lock, its answer, and each release.
function recordWakeLock(): void {
  const record: LockRecord[] = [];
  (globalThis as { wakeLockRecord?: LockRecord[] }).wakeLockRecord = record;
  const note = (what: LockRecord['what']): void => {
    record.push({ what, at: performance.now() });
  };
  const request = WakeLock.prototype.request;
  WakeLock.prototype.request = async function (this: WakeLock, type?: WakeLockType) {
    note('request');
    try {
      const sentinel = await request.call(this, type);
      note('granted');
      return sentinel;
    } catch (error) {
      note('refused');
      throw error;
    }
  };
  const release = WakeLockSentinel.prototype.release;
  WakeLockSentinel.prototype.release = function (this: WakeLockSentinel) {
    note('release');
    return release.call(this);
  };
}

test.describe('export in Chrome: the screen wake lock', () => {
  const group = useExportPage(false, undefined, async (page) => {
    await page.addInitScript(recordWakeLock);
  });

  const lockRecord = () =>
    group.page.evaluate(() => [
      ...((globalThis as { wakeLockRecord?: LockRecord[] }).wakeLockRecord ?? []),
    ]);
  const count = (record: readonly LockRecord[], what: LockRecord['what']) =>
    record.filter((entry) => entry.what === what).length;

  // KH1 to KH3: after an ending, every lock that was granted has been released, and no sooner than the file's
  // first close or abort was answered; in `encoding` one was held.
  async function expectReleasedAfterFile(): Promise<void> {
    await expect
      .poll(async () => {
        const record = await lockRecord();
        return count(record, 'release') >= count(record, 'granted');
      })
      .toBe(true);
    const record = await lockRecord();
    expect(count(record, 'granted')).toBeGreaterThan(0);
    const calls = await hook<{ call: string; at: number; settled: number | null }[]>(
      group.page,
      'fileLog',
    );
    const closing = calls.filter((entry) => entry.call === 'close' || entry.call === 'abort')[0];
    expect(closing?.settled, 'the first close or abort of the file, answered').not.toBeNull();
    const last = record.filter((entry) => entry.what === 'release').at(-1)!;
    expect(last.at).toBeGreaterThanOrEqual(closing!.settled!);
    const states = await hook<{ state: { status: string }; at: number }[]>(group.page, 'stateLog');
    const began = states.find((entry) => entry.state.status === 'encoding')?.at;
    const ended = states.find(
      (entry) => entry.at > (began ?? Infinity) && entry.state.status !== 'encoding',
    )?.at;
    const granted = record.find((entry) => entry.what === 'granted')!;
    expect(began, 'the export reached encoding').toBeDefined();
    expect(granted.at).toBeLessThan(ended ?? Infinity);
    expect(last.at).toBeGreaterThan(began!);
  }

  test('T150: a lock is held in encoding and let go after a finished, a cancelled, and a failed export', async ({
    headless,
  }) => {
    test.setTimeout(TEST_MS);
    await needEncoders(group.page, 'P');
    const arm = () => hook(group.page, 'arm', 'silent', { locations: group.locations });

    await arm();
    await hook(group.page, 'start', 'small');
    expect(await hook<Outcome>(group.page, 'outcome')).toMatchObject({ status: 'done' });
    const first = await lockRecord();
    const mode = count(first, 'granted') > 0 ? 'granted' : 'refused';
    test.info().annotations.push({ type: 'wake lock', description: mode });
    console.log(`wake lock: ${mode}`);
    if (!headless) {
      expect(mode, 'headed Chrome must grant the lock (Q5.114)').toBe('granted');
    }
    const refused = async (): Promise<void> => {
      expect(count(await lockRecord(), 'granted')).toBe(0);
      expect((await exportDiagnostics(group.page)).length).toBeGreaterThan(0);
    };
    if (mode === 'granted') await expectReleasedAfterFile();
    else await refused();
    await hook(group.page, 'removeFiles');

    await arm();
    const before = (await lockRecord()).length;
    await hook(group.page, 'useFaultyWorker', { frame: { request: 2, how: 'hang' } });
    await hook(group.page, 'start', 'small');
    await hook(group.page, 'reached', { status: 'encoding', frames: 1 });
    if (mode === 'granted') {
      await expect.poll(async () => count((await lockRecord()).slice(before), 'granted')).toBe(1);
      expect(count((await lockRecord()).slice(before), 'release'), 'held in encoding').toBe(0);
    }
    expect(await hook<CancelAnswer>(group.page, 'cancel')).toMatchObject({ status: 'cancelled' });
    expect(await hook<Outcome>(group.page, 'outcome')).toEqual({ status: 'cancelled' });
    if (mode === 'granted') await expectReleasedAfterFile();
    else await refused();
    await expectNoFile(group.page);

    await arm();
    await hook(group.page, 'failClose', 'io-error');
    await hook(group.page, 'start', 'small');
    expect((await failedOutcome(group.page)).code).toBe('file-failed');
    if (mode === 'granted') await expectReleasedAfterFile();
    else await refused();
    await expectNoFile(group.page);
  });
});

interface PresetMedia {
  webCodecs: { videoEncoder: boolean; audioEncoder: boolean };
  checks: { check: { id: string }; support: Support }[];
}

interface AnswerChange {
  checkId: string;
  support: Support;
  /** How many answers from the engine worker are changed, counting from the first one the page receives. */
  deliveries: number;
}

interface CapabilityTraffic {
  /** The questions the page has asked the engine worker. */
  asks: number;
  /** The answer to the changed check in each message received, as the worker sent it. */
  answers: Support[];
}

const PRESET_NAME = '1080p · 30 fps · MP4';
const PRESET_VIDEO_CHECK = 'encode-h264-1080p';
const PRESET_AUDIO_CHECK = 'encode-aac';
const EVERY_DELIVERY = 1000;

// Runs in the page before its scripts: counts the questions on the media channel and changes the answers that arrive.
// An init script does not run in a worker, so the worker's own answers stay real.
function changeCapabilityAnswers(change: AnswerChange): void {
  const CHANNEL = 'moviemaker-media-source';
  const traffic: CapabilityTraffic = { asks: 0, answers: [] };
  (globalThis as unknown as { __capabilityTraffic: CapabilityTraffic }).__capabilityTraffic =
    traffic;
  const Native = globalThis.BroadcastChannel;
  globalThis.BroadcastChannel = class extends Native {
    override postMessage(message: unknown): void {
      if (this.name === CHANNEL && message === 'capabilities') traffic.asks += 1;
      super.postMessage(message);
    }

    override addEventListener(
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ): void {
      if (type !== 'message' || this.name !== CHANNEL) {
        super.addEventListener(type, listener, options);
        return;
      }
      super.addEventListener(
        type,
        (event) => {
          const data = (event as MessageEvent<unknown>).data as {
            capabilities?: { checks: { check: { id: string }; support: Support }[] };
          } | null;
          let given: unknown = event;
          if (data?.capabilities !== undefined) {
            const index = traffic.answers.length;
            const copy = structuredClone(data);
            const entry = copy.capabilities?.checks.find(
              ({ check }) => check.id === change.checkId,
            );
            traffic.answers.push(entry?.support ?? 'unknown');
            if (entry !== undefined && index < change.deliveries) entry.support = change.support;
            given = { data: copy };
          }
          if (typeof listener === 'function') listener.call(this, given as Event);
          else listener.handleEvent(given as Event);
        },
        options,
      );
    }
  };
}

const readPresetMedia = (page: Page): Promise<PresetMedia | undefined> =>
  page.evaluate(
    () =>
      (
        globalThis as unknown as {
          moviemakerPlayground?: {
            appSession?: { capabilities(): { media: PresetMedia } | undefined };
          };
        }
      ).moviemakerPlayground?.appSession?.capabilities()?.media,
  );

const readTraffic = (page: Page): Promise<CapabilityTraffic> =>
  page.evaluate(
    () => (globalThis as unknown as { __capabilityTraffic: CapabilityTraffic }).__capabilityTraffic,
  );

const supportOfCheck = (media: PresetMedia | undefined, id: string): Support =>
  media?.checks.find((entry) => entry.check.id === id)?.support ?? 'unknown';

// Restated from the plan (AV2, AV3): a missing class is a no, and the video answer is named first.
function presetFrom(media: PresetMedia): { text: string; disabled: boolean } {
  const video = media.webCodecs.videoEncoder
    ? supportOfCheck(media, PRESET_VIDEO_CHECK)
    : 'unsupported';
  const audio = media.webCodecs.audioEncoder
    ? supportOfCheck(media, PRESET_AUDIO_CHECK)
    : 'unsupported';
  if (video === 'unsupported') {
    return { text: `${PRESET_NAME} (no H.264 encoder in this browser)`, disabled: true };
  }
  if (audio === 'unsupported') {
    return { text: `${PRESET_NAME} (no AAC encoder in this browser)`, disabled: true };
  }
  return { text: PRESET_NAME, disabled: false };
}

async function presetOption(page: Page): Promise<{ text: string | null; disabled: boolean }> {
  const options = page.getByLabel('Export preset').locator('option');
  expect(await options.count(), 'the page lists one preset').toBe(1);
  return {
    text: await options.first().textContent(),
    disabled: await options.first().isDisabled(),
  };
}

test.describe('export presets in Chrome', () => {
  let opened: ExportPage | undefined;

  // A fresh page per case: the answers a case changes must not reach the next.
  async function openPresetPage(browser: Browser, change?: AnswerChange): Promise<Page> {
    opened = await openExportPage(
      browser,
      [],
      undefined,
      change === undefined
        ? undefined
        : async (page) => {
            await page.addInitScript(changeCapabilityAnswers, change);
          },
    );
    await opened.page.waitForFunction(
      () =>
        (
          globalThis as unknown as {
            moviemakerPlayground?: { appSession?: { capabilities(): unknown } };
          }
        ).moviemakerPlayground?.appSession?.capabilities() !== undefined,
    );
    return opened.page;
  }

  test.afterEach(async () => {
    const group = opened;
    opened = undefined;
    if (group === undefined) return;
    try {
      expect(group.problems, 'what went wrong on the page').toEqual([]);
    } finally {
      await hook(group.page, 'close').catch(() => undefined);
      await hook(group.page, 'removeFiles').catch(() => undefined);
      await closePage(group.page);
    }
  });

  test('T-B1: the page lists the preset by name, in the state and with the reason the profile gives', async ({
    browser,
  }) => {
    test.setTimeout(TEST_MS);
    const page = await openPresetPage(browser);

    await expect
      .poll(
        async () => {
          const media = await readPresetMedia(page);
          if (media === undefined) return 'no profile';
          const want = presetFrom(media);
          const got = await presetOption(page);
          return got.text === want.text && got.disabled === want.disabled
            ? ''
            : `page ${JSON.stringify(got)}, profile says ${JSON.stringify(want)}`;
        },
        { timeout: 30_000 },
      )
      .toBe('');
    expect((await presetOption(page)).text).toContain(PRESET_NAME);
  });

  test('T-B2: with no AAC encoder the option is disabled and says AAC, and Export movie is disabled', async ({
    browser,
  }) => {
    test.setTimeout(TEST_MS);
    const page = await openPresetPage(browser, {
      checkId: PRESET_AUDIO_CHECK,
      support: 'unsupported',
      deliveries: EVERY_DELIVERY,
    });
    await hook(page, 'arm', 'silent', { locations: opened!.locations });

    await expect(
      page.getByRole('button', { name: 'Play movie' }),
      'a document is open',
    ).toBeEnabled();
    expect(supportOfCheck(await readPresetMedia(page), PRESET_AUDIO_CHECK)).toBe('unsupported');
    const option = await presetOption(page);
    expect(option.disabled).toBe(true);
    expect(option.text).toContain('AAC');
    await expect(page.getByRole('button', { name: 'Export movie' })).toBeDisabled();
    expect((await readTraffic(page)).asks, 'a preset that cannot be made asks for nothing').toBe(1);
  });

  test('T-B3: a video answer unknown at first is asked for once more, and the store then holds the real one', async ({
    browser,
  }) => {
    test.setTimeout(TEST_MS);
    const page = await openPresetPage(browser, {
      checkId: PRESET_VIDEO_CHECK,
      support: 'unknown',
      deliveries: 1,
    });
    await needEncoders(page, 'P', '1080p');
    // The preset is asked for again only when it can be chosen, which needs the AAC encoder too.
    await needEncoders(page, 'S', '1080p');

    await expect
      .poll(async () => (await readTraffic(page)).answers.length, { timeout: 30_000 })
      .toBeGreaterThanOrEqual(2);
    const { answers } = await readTraffic(page);
    // A check of the worker that timed out twice is no "no" either: nothing to compare then.
    test.skip(answers[1] === 'unknown', 'the worker answered unknown the second time as well');
    await expect
      .poll(async () => supportOfCheck(await readPresetMedia(page), PRESET_VIDEO_CHECK), {
        timeout: 30_000,
      })
      .toBe(answers[1]);

    expect((await readTraffic(page)).asks, 'the first question and one more').toBe(2);
  });

  test('T-B5: the button exports with the selected preset: a 1920 by 1080 H.264 file', async ({
    browser,
  }) => {
    test.setTimeout(TEST_MS);
    const page = await openPresetPage(browser);
    await needEncoders(page, 'P', '1080p');
    // The preset also needs the AAC encoder to be choosable.
    await needEncoders(page, 'S', '1080p');
    await hook(page, 'arm', 'silent', { locations: opened!.locations });

    const button = page.getByRole('button', { name: 'Export movie' });
    await expect(button).toBeEnabled();
    await button.click();

    await expect(page.getByText(/Export: done, /)).toBeVisible({ timeout: 90_000 });
    const files = await hook<Files>(page, 'files');
    expect(files.finished).toHaveLength(1);
    const report = await hook<Report>(page, 'read', `opfs:exports/${files.finished[0]!.name}`);
    expect([report.video?.width, report.video?.height]).toEqual([1920, 1080]);
    expect(report.video?.codec).toMatch(/^avc1\./);
  });
});
