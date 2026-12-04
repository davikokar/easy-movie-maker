import { expect, test } from '@playwright/test';

interface CheckResult {
  name: string;
  ok: boolean;
  message: string;
}

// The cases each suite has on the page and in a worker; a suite that ran fewer or more is a failure.
// Only MediaAccess and AppPaths (and what they are given) run in a worker.
const EXPECTED_CASES: Readonly<Record<string, readonly [page: number, worker: number]>> = {
  MediaAccess: [16, 16],
  'MediaAccess over HTTP': [11, 11],
  AppPaths: [21, 21],
  'Browser storage': [8, 8],
  ExportSink: [16, 0],
  'ExportSink in the browser': [1, 0],
  ProjectFiles: [13, 0],
  AssetPicker: [5, 0],
  KeepAwake: [4, 0],
  'KeepAwake in the browser': [1, 0],
};
const ENVIRONMENT_CASES = 1;
const EXPECTED_TOTAL =
  Object.values(EXPECTED_CASES).reduce((sum, [page, worker]) => sum + page + worker, 0) +
  ENVIRONMENT_CASES;

let results: CheckResult[] = [];

test.beforeAll(async ({ browser }) => {
  const page = await browser.newPage();
  try {
    await page.goto('/');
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
    await page.close();
  }
});

const casesOf = (where: string, suite: string): CheckResult[] =>
  results.filter((result) => result.name.startsWith(`[${where}] ${suite}: `));

const failures = (cases: CheckResult[]): string[] =>
  cases.filter((result) => !result.ok).map((result) => `${result.name}: ${result.message}`);

for (const [suite, [pageCount, workerCount]] of Object.entries(EXPECTED_CASES)) {
  for (const [where, count] of [
    ['page', pageCount],
    ['worker', workerCount],
  ] as const) {
    if (count === 0) continue;
    test(`${suite} passes its ${count} cases in the ${where}`, () => {
      const cases = casesOf(where, suite);
      expect(cases.length).toBe(count);
      expect(failures(cases)).toEqual([]);
    });
  }
}

test('every case that ran passed, and no other ran', () => {
  const environment = results.find((result) => result.name === '[page] info: environment');
  if (environment) {
    test.info().annotations.push({ type: 'environment', description: environment.message });
  }
  expect(failures(results)).toEqual([]);
  expect(results.length).toBe(EXPECTED_TOTAL);
});

test('vite preview answers the range requests the HTTP reader relies on', async ({ request }) => {
  const answer = await request.get('/range-fixture.bin', { headers: { Range: 'bytes=0-1' } });
  expect(answer.status()).toBe(206);
  expect(answer.headers()['content-range']).toBe('bytes 0-1/262144');
  expect(answer.headers()['content-encoding']).toBeUndefined();
  expect((await answer.body()).length).toBe(2);
});

test('the playground creates the browser implementation at startup', async ({ page }) => {
  await page.goto('/');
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
