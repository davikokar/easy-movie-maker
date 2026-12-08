import { expect, test } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';

import { closePage, gotoWithRetry, openPlayground } from './playground';

interface CheckResult {
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  message: string;
}

// The cases each suite has on the page and in a worker; a suite that ran fewer or more is a failure.
// Only MediaAccess and AppPaths (and what they are given) run in a worker.
const EXPECTED_CASES: Readonly<Record<string, readonly [page: number, worker: number]>> = {
  MediaAccess: [17, 17],
  'MediaAccess over HTTP': [11, 11],
  AppPaths: [27, 27],
  'Browser storage': [10, 10],
  'Staged files across contexts': [1, 0],
  ExportSink: [20, 0],
  'ExportSink in the browser': [1, 0],
  ProjectFiles: [13, 0],
  AssetPicker: [5, 0],
  KeepAwake: [5, 0],
  'KeepAwake in the browser': [1, 0],
};
const ENVIRONMENT_CASES = 1;
const EXPECTED_TOTAL =
  Object.values(EXPECTED_CASES).reduce((sum, [page, worker]) => sum + page + worker, 0) +
  ENVIRONMENT_CASES;

// What a probe of `navigator.wakeLock` itself answered, as the environment case reports it: `granted`,
// `permission-denied`, or `unsupported`. Where it is not `granted`, the KeepAwake cases that need a lock skip.
// The bundled headless Chromium has navigator.wakeLock but refuses the request.
const HEADLESS_WAKE_LOCK_OUTCOME = 'permission-denied';
const KNOWN_WAKE_LOCK_OUTCOMES = ['granted', 'permission-denied', 'unsupported'];

const KEEP_AWAKE_NEEDING_A_LOCK = [
  'KeepAwake: a hold lasts until released',
  'KeepAwake: overlapping holds are allowed and each is released on its own',
  'KeepAwake: release is idempotent and does not release another hold',
  'KeepAwake: a hold gets its lock back when the page is shown again after it was hidden',
];

interface ExpectedSkip {
  name: string;
  reason: string;
}

let results: CheckResult[] = [];

const environmentCase = (): CheckResult | undefined =>
  results.find((result) => result.name === '[page] info: environment');

const wakeLockOutcome = (): string | undefined =>
  /acquire ([a-z-]+)/.exec(environmentCase()?.message ?? '')?.[1];

// Every case skipped on purpose, with its exact reason. A case skipped for a missing hook ('missing hook: ...')
// is not listed, so a subject that loses a hook fails here even where the wake lock is refused.
const expectedSkipped = (): readonly ExpectedSkip[] => [
  {
    name: '[page] ExportSink: a dismissed dialog is cancelled and leaves nothing',
    reason: 'the export shows no dialog to dismiss',
  },
  ...(wakeLockOutcome() === 'granted'
    ? []
    : KEEP_AWAKE_NEEDING_A_LOCK.map((name) => ({
        name: `[page] ${name}`,
        reason: 'no wake lock: the environment has none',
      }))),
];

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  const page = await openPlayground(browser);
  try {
    results = await page.evaluate(async () => {
      const hook = (
        globalThis as unknown as {
          moviemakerPlayground?: { platformCheck?(): Promise<CheckResult[]> };
        }
      ).moviemakerPlayground;
      if (hook?.platformCheck === undefined)
        throw new Error('the playground has no platform check');
      return hook.platformCheck();
    });
  } finally {
    await closePage(page);
  }
});

const casesOf = (where: string, suite: string): CheckResult[] =>
  results.filter((result) => result.name.startsWith(`[${where}] ${suite}: `));

const failures = (cases: CheckResult[]): string[] =>
  cases
    .filter((result) => result.status === 'failed')
    .map((result) => `${result.name}: ${result.message}`);

const skippedOf = (cases: CheckResult[]): ExpectedSkip[] =>
  cases
    .filter((result) => result.status === 'skipped')
    .map((result) => ({ name: result.name, reason: result.message }))
    .sort((a, b) => a.name.localeCompare(b.name));

const byName = (a: ExpectedSkip, b: ExpectedSkip): number => a.name.localeCompare(b.name);

for (const [suite, [pageCount, workerCount]] of Object.entries(EXPECTED_CASES)) {
  for (const [where, count] of [
    ['page', pageCount],
    ['worker', workerCount],
  ] as const) {
    if (count === 0) continue;
    test(`${suite} ran its ${count} cases in the ${where}: each passed, or was skipped as expected`, () => {
      const cases = casesOf(where, suite);
      expect(cases.length).toBe(count);
      expect(failures(cases)).toEqual([]);
      const expectedHere = expectedSkipped()
        .filter((skip) => skip.name.startsWith(`[${where}] ${suite}: `))
        .sort(byName);
      expect(skippedOf(cases)).toEqual(expectedHere);
    });
  }
}

test('the wake lock outcome is a known one (headless: refused), and KeepAwake says so', ({
  headless,
}) => {
  expect(KNOWN_WAKE_LOCK_OUTCOMES).toContain(wakeLockOutcome());
  if (headless) expect(wakeLockOutcome()).toBe(HEADLESS_WAKE_LOCK_OUTCOME);
  const [acquire] = casesOf('page', 'KeepAwake');
  expect(acquire?.name).toBe(
    '[page] KeepAwake: acquire gives a hold where the environment has a wake lock, and unsupported or permission-denied where it has none',
  );
  expect(acquire?.status).toBe('passed');
});

test('exactly the expected cases were skipped, each for its expected reason, and every other case passed', () => {
  const environment = environmentCase();
  if (environment) {
    test.info().annotations.push({ type: 'environment', description: environment.message });
  }
  expect(failures(results)).toEqual([]);
  expect(results.length).toBe(EXPECTED_TOTAL);
  expect(skippedOf(results)).toEqual([...expectedSkipped()].sort(byName));
  const passed = results.filter((result) => result.status === 'passed').length;
  expect(passed).toBe(EXPECTED_TOTAL - expectedSkipped().length);
});

test('vite preview answers the range requests the HTTP reader relies on', async ({ request }) => {
  const answer = await request.get('/range-fixture.bin', { headers: { Range: 'bytes=0-1' } });
  expect(answer.status()).toBe(206);
  expect(answer.headers()['content-range']).toBe('bytes 0-1/262144');
  expect(answer.headers()['content-encoding']).toBeUndefined();
  expect((await answer.body()).length).toBe(2);
});

test('the playground creates the browser implementation at startup', async ({ page }) => {
  await gotoWithRetry(page);
  const opened = await page.evaluate(async () => {
    const platform = (
      globalThis as unknown as {
        moviemakerPlayground?: {
          platform?: {
            mediaAccess: {
              open(
                location: string,
              ): Promise<{ ok: true; value: { size: number; close(): void } } | { ok: false }>;
            };
          };
        };
      }
    ).moviemakerPlayground?.platform;
    if (platform === undefined) throw new Error('the playground has no platform');
    const result = await platform.mediaAccess.open('/range-fixture.bin');
    if (!result.ok) return { ok: false, size: -1 };
    result.value.close();
    return { ok: true, size: result.value.size };
  });
  expect(opened).toEqual({ ok: true, size: 262144 });
});

type SweepAnswer =
  | { ok: true; value: { removed: number; kept: number; failed: number } }
  | { ok: false; code: string };

type StagedMethod = 'put' | 'hold' | 'close' | 'abort' | 'staged' | 'sweep' | 'read';

// One call of the playground's staged-files hook, made from the given page.
function call<T>(page: Page, method: StagedMethod, args: readonly unknown[]): Promise<T> {
  return page.evaluate(
    async ([name, values]) => {
      const hook = (
        globalThis as unknown as {
          moviemakerPlayground?: {
            stagedFiles?: Record<string, ((...input: unknown[]) => Promise<unknown>) | undefined>;
          };
        }
      ).moviemakerPlayground?.stagedFiles;
      const method = hook?.[name as string];
      if (method === undefined) throw new Error(`the playground has no staged files hook: ${name}`);
      return method(...(values as unknown[]));
    },
    [method, args] as const,
  ) as Promise<T>;
}

// The bytes `patternBytes(length, seed)` of the platform's test helpers make, restated.
const patternOf = (length: number, seed: number): number[] =>
  Array.from({ length }, (_, index) => (index * 31 + seed * 7 + 1) & 0xff);

const STAGED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const NOTHING_SWEPT: SweepAnswer = { ok: true, value: { removed: 0, kept: 0, failed: 0 } };

async function openTab(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  try {
    await gotoWithRetry(page);
  } catch (error) {
    await closePage(page);
    throw error;
  }
  return page;
}

test('a sweep in a second tab keeps the staged file of a live writer in the first', async ({
  context,
}) => {
  const first = await openTab(context);
  const second = await openTab(context);
  const area = 'two-tabs';
  await call(first, 'put', [area, 'movie.bin', 100, 1]);
  const writer = await call<number>(first, 'hold', [area, 'movie.bin', 3000, 2]);

  const staged = await call<string[]>(second, 'staged', [area]);
  expect(staged).toHaveLength(1);
  expect(staged[0]).toMatch(STAGED_NAME);

  expect(await call<SweepAnswer>(second, 'sweep', [area])).toEqual({
    ok: true,
    value: { removed: 0, kept: 1, failed: 0 },
  });
  expect(await call(first, 'staged', [area])).toEqual(staged);
  expect(await call(second, 'read', [area, 'movie.bin'])).toEqual(patternOf(100, 1));

  expect(await call(first, 'close', [writer])).toBe(true);
  expect(await call(second, 'read', [area, 'movie.bin'])).toEqual(patternOf(3000, 2));
  expect(await call(second, 'staged', [area])).toEqual([]);
  expect(await call<SweepAnswer>(second, 'sweep', [area])).toEqual(NOTHING_SWEPT);
});

test('a staged file left by a tab closed in the middle of a write is removed by a sweep in a new tab', async ({
  context,
}) => {
  test.setTimeout(90_000);
  const first = await openTab(context);
  const second = await openTab(context);
  const area = 'closed-mid-write';
  await call(first, 'put', [area, 'movie.bin', 100, 1]);
  await call(first, 'hold', [area, 'movie.bin', 3000, 2]);
  expect(await call<string[]>(second, 'staged', [area])).toHaveLength(1);
  expect(await call<SweepAnswer>(second, 'sweep', [area])).toEqual({
    ok: true,
    value: { removed: 0, kept: 1, failed: 0 },
  });

  // Neither closed nor aborted: the writer's tab just goes away.
  await first.close();

  // The browser lets go of a closed page's locks when its process ends, which under load can take well over 10 s.
  let removed = 0;
  await expect
    .poll(
      async () => {
        const swept = await call<SweepAnswer>(second, 'sweep', [area]);
        if (swept.ok) removed += swept.value.removed;
        return (await call<string[]>(second, 'staged', [area])).length;
      },
      { timeout: 60_000 },
    )
    .toBe(0);
  expect(removed).toBe(1);
  expect(await call(second, 'read', [area, 'movie.bin'])).toEqual(patternOf(100, 1));
  expect(await call<SweepAnswer>(second, 'sweep', [area])).toEqual(NOTHING_SWEPT);
});

test('a writer aborted in the first tab leaves nothing for the second tab to sweep and the earlier file whole', async ({
  context,
}) => {
  const first = await openTab(context);
  const second = await openTab(context);
  const area = 'aborted';
  await call(first, 'put', [area, 'movie.bin', 100, 1]);
  const writer = await call<number>(first, 'hold', [area, 'movie.bin', 3000, 2]);
  expect(await call<string[]>(second, 'staged', [area])).toHaveLength(1);

  await call(first, 'abort', [writer]);

  expect(await call(second, 'staged', [area])).toEqual([]);
  expect(await call<SweepAnswer>(second, 'sweep', [area])).toEqual(NOTHING_SWEPT);
  expect(await call(second, 'read', [area, 'movie.bin'])).toEqual(patternOf(100, 1));
});
