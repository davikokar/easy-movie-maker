import { expect, test } from '@playwright/test';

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
  'Browser storage': [8, 8],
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
