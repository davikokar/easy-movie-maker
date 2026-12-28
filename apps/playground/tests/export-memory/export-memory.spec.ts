import { execFile, spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Browser, BrowserType, Page } from '@playwright/test';

import { closePage, gotoWithRetry } from '../media/playground';

// T151, the first exit criterion: memory stays flat during a long export. Run only through `pnpm measure:export`.

const MB = 1024 * 1024;
const MINUTE_MS = 60_000;
const SAMPLE_MS = 5_000;
// 30 minutes of movie is 54 000 frames, which at 60 frames a second or less encode in at least 15 minutes, over the 9 required.
const DEFAULT_MINUTES = 30;
const FRAMES_PER_MINUTE = 1_800;
const PASS_LIMIT = 100 * MB;
const SHORTEST_ENCODING_MS = 9 * MINUTE_MS;
const BASELINE_MINUTE = 6;
const TEST_MS = 2 * 60 * MINUTE_MS;
const MUSIC = 'audio-aac-stereo-20s';
const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const TABLE_FILE = resolve(import.meta.dirname, '../../test-results/export-memory.md');

// Reads the browser process of this profile folder and every process under it; the folder comes in the environment.
const PROCESS_SCRIPT = `
$p = $env:MOVIEMAKER_PROFILE
$all = @(Get-CimInstance Win32_Process)
$ids = @{}
$roots = 0
foreach ($x in $all) {
  if ($x.CommandLine -and $x.CommandLine.Contains($p) -and -not $x.CommandLine.Contains('--type=')) {
    $ids[[int]$x.ProcessId] = $true
    $roots += 1
  }
}
do {
  $grew = $false
  foreach ($x in $all) {
    if (-not $ids.ContainsKey([int]$x.ProcessId) -and $ids.ContainsKey([int]$x.ParentProcessId)) {
      $ids[[int]$x.ProcessId] = $true
      $grew = $true
    }
  }
} while ($grew)
$sum = [int64]0
$rows = @()
foreach ($x in $all) {
  if ($ids.ContainsKey([int]$x.ProcessId)) {
    $sum += [int64]$x.PrivatePageCount
    $kind = 'other'
    if ($x.CommandLine -match '--type=([a-z-]+)') { $kind = $Matches[1] }
    elseif ($x.CommandLine -and $x.CommandLine.Contains($p)) { $kind = 'browser' }
    if ($x.CommandLine -match '--utility-sub-type=([A-Za-z0-9_.]+)') { $kind += ':' + $Matches[1] }
    $rows += ('{0} {1} {2}' -f $x.ProcessId, $x.PrivatePageCount, $kind)
  }
}
Write-Output ('{0} {1} {2}' -f $roots, $ids.Count, $sum)
foreach ($row in $rows) { Write-Output $row }
`;

interface ProcessReading {
  pid: number;
  bytes: number;
  kind: string;
}

interface Reading {
  roots: number;
  processes: number;
  bytes: number;
  perProcess: ProcessReading[];
}

interface Sample {
  at: number;
  status: string;
  frames: number;
  bytes: number;
  processes: number;
  perProcess: ProcessReading[];
}

interface State {
  status: string;
  frames?: { done: number; total: number };
}

type Outcome =
  { status: 'done'; file: { location: string; displayName: string } } | { status: string };

function minutesToMeasure(): number {
  const text = process.env['MOVIEMAKER_EXPORT_MINUTES'];
  if (text === undefined || text === '') return DEFAULT_MINUTES;
  const minutes = Number(text);
  if (!Number.isInteger(minutes) || minutes < 1) {
    throw new Error(`MOVIEMAKER_EXPORT_MINUTES must be a whole number of minutes, not '${text}'`);
  }
  return minutes;
}

function readProcesses(profile: string): Promise<Reading> {
  return new Promise((done, fail) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', PROCESS_SCRIPT],
      { env: { ...process.env, MOVIEMAKER_PROFILE: profile }, timeout: 30_000 },
      (error, stdout) => {
        if (error) return fail(error);
        const [head, ...rows] = stdout.trim().split(/\r?\n/);
        const [roots, processes, bytes] = (head ?? '').trim().split(/\s+/).map(Number);
        if (roots === undefined || processes === undefined || bytes === undefined) {
          return fail(new Error(`unreadable process list: '${stdout}'`));
        }
        const perProcess = rows.map((row) => {
          const [pid, size, kind] = row.trim().split(/\s+/);
          return { pid: Number(pid), bytes: Number(size), kind: kind ?? 'other' };
        });
        done({ roots, processes, bytes, perProcess });
      },
    );
  });
}

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

async function hook<Result>(page: Page, method: string, ...args: unknown[]): Promise<Result> {
  return (await page.evaluate(
    async ([name, params]) => {
      const owner = (globalThis as { moviemakerPlayground?: { export?: Record<string, unknown> } })
        .moviemakerPlayground?.export;
      const fn = owner?.[name];
      if (typeof fn !== 'function') throw new Error(`the export hook has no ${name}`);
      return await (fn as (...values: unknown[]) => unknown).apply(owner, params);
    },
    [method, args] as const,
  )) as Result;
}

const CHROME_PATHS = [
  process.env['PROGRAMFILES'],
  process.env['PROGRAMFILES(X86)'],
  process.env['LOCALAPPDATA'],
].map((root) => resolve(root ?? '.', 'Google/Chrome/Application/chrome.exe'));

function chromePath(): string {
  const found = CHROME_PATHS.find((path) => existsSync(path));
  if (found === undefined) throw new Error('Google Chrome is not installed');
  return found;
}

// Playwright's persistent context never gets a tab when a managed Chrome shows its profile picker for a fresh profile
// folder, so Chrome is started here, as a real browser on that folder, and Playwright connects to it.
function startChrome(profile: string): ChildProcess {
  return spawn(
    chromePath(),
    [
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      'about:blank',
    ],
    { stdio: 'ignore' },
  );
}

async function connectToChrome(chromium: BrowserType, profile: string): Promise<Browser> {
  const portFile = resolve(profile, 'DevToolsActivePort');
  const deadline = Date.now() + 30_000;
  while (!existsSync(portFile)) {
    if (Date.now() > deadline) throw new Error('Chrome did not write DevToolsActivePort');
    await new Promise((tick) => setTimeout(tick, 250));
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  return await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
}

// Ends only the process tree this spec started.
function killTree(chrome: ChildProcess): Promise<void> {
  return new Promise((done) => {
    if (chrome.pid === undefined) return done();
    execFile('taskkill', ['/pid', String(chrome.pid), '/T', '/F'], () => done());
  });
}

const mean = (values: number[]): number =>
  values.length === 0 ? Number.NaN : values.reduce((sum, value) => sum + value, 0) / values.length;
const swing = (values: number[]): number =>
  values.length === 0 ? Number.NaN : Math.max(...values) - Math.min(...values);
const megabytes = (bytes: number): string => (bytes / MB).toFixed(1);
const minutesOf = (ms: number): string => (ms / MINUTE_MS).toFixed(2);

// Means of each minute of encoding: the sum, each kind of process, and each process (by number, which a restart changes).
function minuteTable(samples: Sample[]): string[] {
  const encoding = samples.filter((s) => s.status === 'encoding');
  const begin = encoding[0]?.at;
  if (begin === undefined) return ['No sample was encoding.'];
  const minuteOf = (s: Sample): number => Math.floor((s.at - begin) / MINUTE_MS);
  const count = minuteOf(encoding[encoding.length - 1]!) + 1;
  const perMinute: Sample[][] = Array.from({ length: count }, () => []);
  for (const s of encoding) perMinute[minuteOf(s)]!.push(s);
  const full = MINUTE_MS / SAMPLE_MS;
  const heads = perMinute.map((group, m) =>
    group.length < full ? `${m + 1} (partial, ${group.length} samples)` : String(m + 1),
  );
  const kinds = [...new Set(encoding.flatMap((s) => s.perProcess.map((p) => p.kind)))].sort();
  const pids = new Map<number, string>();
  for (const s of encoding) for (const p of s.perProcess) pids.set(p.pid, p.kind);
  const ordered = [...pids].sort((a, b) => a[1].localeCompare(b[1]) || a[0] - b[0]);
  const row = (label: string, cell: (group: Sample[]) => number): string =>
    `| ${label} | ${perMinute.map((group) => (Number.isNaN(cell(group)) ? '-' : megabytes(cell(group)))).join(' | ')} |`;
  const total = (s: Sample, keep: (p: ProcessReading) => boolean): number =>
    s.perProcess.filter(keep).reduce((sum, p) => sum + p.bytes, 0);
  return [
    `| Minute of encoding | ${heads.join(' | ')} |`,
    `|---|${heads.map(() => '---').join('|')}|`,
    row('Sum of the processes', (group) => mean(group.map((s) => total(s, () => true)))),
    row('Sum of the old reading', (group) => mean(group.map((s) => s.bytes))),
    ...kinds.map((kind) =>
      row(`Kind ${kind}, sum`, (group) => mean(group.map((s) => total(s, (p) => p.kind === kind)))),
    ),
    ...ordered.map(([pid, kind]) =>
      row(`${pid} ${kind}`, (group) =>
        mean(group.flatMap((s) => s.perProcess.filter((p) => p.pid === pid).map((p) => p.bytes))),
      ),
    ),
  ];
}

function table(minutes: number, samples: Sample[], lines: string[]): string {
  const rows = samples.map(
    (s) =>
      `| ${((s.at - (samples[0]?.at ?? 0)) / 1000).toFixed(0)} | ${s.status} | ${s.frames} | ${s.processes} | ${megabytes(s.bytes)} |`,
  );
  const readings = samples.map(
    (s) =>
      `| ${((s.at - (samples[0]?.at ?? 0)) / 1000).toFixed(0)} | ${s.perProcess.map((p) => `${p.pid} ${p.kind} ${megabytes(p.bytes)}`).join('; ')} |`,
  );
  return [
    '# Export memory run (T151)',
    '',
    `Minutes of movie: ${minutes}`,
    ...lines.map((line) => `- ${line}`),
    '',
    '| s | status | frames | processes | private MB |',
    '|---|---|---|---|---|',
    ...rows,
    '',
    '## Mean of each minute of encoding, MB',
    '',
    ...minuteTable(samples),
    '',
    '## Private memory of each process at every reading (number, kind, MB)',
    '',
    '| s | processes |',
    '|---|---|',
    ...readings,
    '',
  ].join('\n');
}

test('T151: memory stays flat while a long movie is exported', async ({
  playwright,
  baseURL,
}, testInfo) => {
  test.skip(
    process.platform !== 'win32',
    'the process list is read with PowerShell, so Windows only',
  );
  test.setTimeout(TEST_MS);

  const minutes = minutesToMeasure();
  const profile = testInfo.outputPath('profile');
  const samples: Sample[] = [];
  const lines: string[] = [];
  let page: Page | undefined;
  let chrome: ChildProcess | undefined;
  let browser: Browser | undefined;
  try {
    chrome = startChrome(profile);
    browser = await connectToChrome(playwright.chromium, profile);
    lines.push(`Chrome: ${browser.version()}`);
    const context = browser.contexts()[0];
    if (context === undefined) throw new Error('Chrome has no default browser context');
    page = await context.newPage();
    await gotoWithRetry(page, `${baseURL}/`);
    await page.waitForFunction(() => {
      const hooks = (globalThis as { moviemakerPlayground?: Record<string, unknown> })
        .moviemakerPlayground;
      return hooks?.media !== undefined && hooks.export !== undefined;
    });
    const music = await page.evaluate(
      ([file, base64]) =>
        (
          globalThis as unknown as {
            moviemakerPlayground: {
              media: { storeMedia(name: string, base64: string): Promise<string> };
            };
          }
        ).moviemakerPlayground.media.storeMedia(file!, base64!),
      [`${MUSIC}.bin`, fixtureBytes(MUSIC).toString('base64')] as const,
    );
    await hook(page, 'arm', 'long', { locations: { [MUSIC]: music }, minutes });

    const first = await readProcesses(profile);
    lines.push(
      `first reading: ${first.roots} browser process, ${first.processes} processes in all`,
    );
    expect(first.roots, 'one browser process of this profile folder').toBe(1);
    expect(first.processes, 'the browser and its children read as one tree').toBeGreaterThanOrEqual(
      3,
    );

    await hook(page, 'start', '1080p');
    let ended = false;
    let lastWrite = Date.now();
    const waiting = hook<Outcome>(page, 'outcome').finally(() => {
      ended = true;
    });
    while (!ended) {
      const started = Date.now();
      const state = await hook<State>(page, 'state');
      const reading = await readProcesses(profile);
      samples.push({
        at: started,
        status: state.status,
        frames: state.frames?.done ?? 0,
        bytes: reading.bytes,
        processes: reading.processes,
        perProcess: reading.perProcess,
      });
      if (Date.now() - lastWrite >= MINUTE_MS) {
        writeFileSync(TABLE_FILE, table(minutes, samples, [...lines, 'run in progress']));
        lastWrite = Date.now();
      }
      await Promise.race([
        waiting,
        new Promise((tick) => setTimeout(tick, Math.max(0, SAMPLE_MS - (Date.now() - started)))),
      ]);
    }
    const outcome = await waiting;
    const unequal = samples.filter(
      (s) => s.perProcess.reduce((sum, p) => sum + p.bytes, 0) !== s.bytes,
    ).length;
    lines.push(
      `readings where the per-process sum differs from the old sum: ${unequal} of ${samples.length}`,
    );

    const encoding = samples.filter((s) => s.status === 'encoding');
    const begin = encoding[0]?.at ?? 0;
    const end = encoding.at(-1)?.at ?? 0;
    const encodingMs = end - begin;
    const baseline = encoding.filter(
      (s) =>
        s.at >= begin + (BASELINE_MINUTE - 1) * MINUTE_MS &&
        s.at < begin + BASELINE_MINUTE * MINUTE_MS,
    );
    const last = encoding.filter((s) => s.at > end - MINUTE_MS);
    const growth = mean(last.map((s) => s.bytes)) - mean(baseline.map((s) => s.bytes));
    lines.push(
      `outcome: ${outcome.status}`,
      `encoding: ${minutesOf(encodingMs)} minutes, ${encoding.length} samples`,
      `highest: ${megabytes(Math.max(...samples.map((s) => s.bytes)))} MB`,
      `sixth minute (baseline): mean ${megabytes(mean(baseline.map((s) => s.bytes)))} MB, swing ${megabytes(swing(baseline.map((s) => s.bytes)))} MB`,
      `last minute: mean ${megabytes(mean(last.map((s) => s.bytes)))} MB, swing ${megabytes(swing(last.map((s) => s.bytes)))} MB`,
      `growth, last minute over sixth: ${megabytes(growth)} MB (limit ${megabytes(PASS_LIMIT)} MB)`,
    );

    if (outcome.status === 'done' && 'file' in outcome) {
      const report = await hook<{ bytes: number; video: { packets: number } | null }>(
        page,
        'read',
        outcome.file.location,
      );
      const files = await hook<{ finished: unknown[] }>(page, 'files');
      lines.push(
        `file: ${megabytes(report.bytes)} MB, ${report.video?.packets ?? 0} video packets, ${files.finished.length} finished file`,
      );
      expect(report.video?.packets, 'video packets').toBe(minutes * FRAMES_PER_MINUTE);
      expect(files.finished.length, 'finished files').toBe(1);
    }
    expect(outcome.status, 'the export ended').toBe('done');
    expect(encodingMs, 'too short to judge: repeat with more minutes').toBeGreaterThanOrEqual(
      SHORTEST_ENCODING_MS,
    );
    expect(growth, 'bytes of growth, last minute over sixth').toBeLessThanOrEqual(PASS_LIMIT);
  } finally {
    writeFileSync(TABLE_FILE, table(minutes, samples, lines));
    await closePage(page);
    await browser?.close().catch(() => undefined);
    if (chrome) await killTree(chrome);
    // Chrome may hold the folder for a moment after it ends.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
});
