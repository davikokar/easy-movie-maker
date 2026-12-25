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

type Outcome =
  | { status: 'done'; file: { location: string; displayName: string } }
  | { status: 'cancelled' }
  | { status: 'failed'; failure: { code: string; message: string } }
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

interface ExportPage {
  page: Page;
  locations: Record<string, string>;
  problems: string[];
}

// One page per describe: console warnings and errors and uncaught errors are collected for the group's afterEach.
async function openExportPage(browser: Browser, problems: string[]): Promise<ExportPage> {
  const page = await openPlayground(browser, (opened) => {
    opened.on('console', (message) => {
      if (message.location().url.endsWith('/favicon.ico')) return;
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

// Q5.119 (a): a missing encoder skips the case on Linux only; on any other system it fails.
async function needEncoders(page: Page, mark: Mark, settings: unknown = 'small'): Promise<void> {
  const support = await hook<{ h264: Support; aac: Support }>(page, 'encoders', settings);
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
function useExportPage(keep = false): ExportPage {
  const group = {} as ExportPage;
  group.problems = [];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(TEST_MS);
    Object.assign(group, await openExportPage(browser, group.problems));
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
