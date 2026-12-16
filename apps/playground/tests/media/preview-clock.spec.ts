import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from '@playwright/test';
import type { Page, Route } from '@playwright/test';

import { closePage, openPlayground } from './playground';

type Transport = 'shared' | 'port';

interface ProbeReport {
  requestedMs: number;
  elapsedMs: number;
  reads: number;
  environment: { sampleRate: number };
  states: string[];
  host: { before: { transport: Transport } | null; after: { failure: unknown } | null };
}

interface Started {
  ok: boolean;
  transport?: Transport;
}

const FIXTURE_FOLDER = resolve(import.meta.dirname, '../../../../packages/media/src/fixtures');
const TONE = 'audio-aac-stereo-20s';
const MIX_RATE = 48_000;
// The first probe runs from the click, so it shows how the output timestamp starts; the second, once the tone plays steadily.
const EARLY_PROBE_MS = 2_000;
const STEADY_PROBE_MS = 10_000;
const ISOLATION_HEADERS = ['cross-origin-opener-policy', 'cross-origin-embedder-policy'];

// What went wrong on a page the specs did not expect: a console warning or error, an uncaught error.
const pageProblems: string[] = [];

const executed: Record<Transport, { probe: number; refusal: number }> = {
  shared: { probe: 0, refusal: 0 },
  port: { probe: 0, refusal: 0 },
};

function fixtureBytes(name: string): Buffer {
  const text = readFileSync(resolve(FIXTURE_FOLDER, `${name}.fixture.ts`), 'utf8');
  const start = text.indexOf("'", text.indexOf('base64:')) + 1;
  return Buffer.from(text.slice(start, text.indexOf("'", start)), 'base64');
}

async function call<Result>(page: Page, path: string, ...args: unknown[]): Promise<Result> {
  return page.evaluate(
    async ([name, params]) => {
      const parts = name.split('.');
      const method = parts.pop() as string;
      let owner: unknown = (globalThis as { moviemakerPlayground?: unknown }).moviemakerPlayground;
      for (const part of parts) owner = (owner as Record<string, unknown> | undefined)?.[part];
      const fn = (owner as Record<string, unknown> | undefined)?.[method];
      if (typeof fn !== 'function') throw new Error(`the playground has no ${name}`);
      return fn.apply(owner, params);
    },
    [path, args] as const,
  ) as Promise<Result>;
}

// The page's every response without the two headers that isolate it, so it is not cross-origin isolated.
async function withoutIsolationHeaders(route: Route): Promise<void> {
  const response = await route.fetch();
  const headers = { ...response.headers() };
  for (const name of Object.keys(headers)) {
    if (ISOLATION_HEADERS.includes(name.toLowerCase())) delete headers[name];
  }
  await route.fulfill({ response, headers });
}

for (const transport of ['shared', 'port'] as const) {
  const isolated = transport === 'shared';

  test.describe(`the clock probe on the ${transport} transport`, () => {
    let page: Page;
    const locations: Record<string, string> = {};

    const probe = (ms: number) => call<ProbeReport>(page, 'clockProbe.sample', ms);

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(120_000);
      page = await openPlayground(browser, async (opened) => {
        opened.on('console', (message) => {
          if (message.location().url.endsWith('/favicon.ico')) return;
          if (message.type() === 'error' || message.type() === 'warning') {
            pageProblems.push(`console ${message.type()}: ${message.text()}`);
          }
        });
        opened.on('pageerror', (error) => pageProblems.push(`pageerror: ${error.message}`));
        if (!isolated) await opened.route('**/*', withoutIsolationHeaders);
      });
      await page.waitForFunction(() => {
        const hooks = (globalThis as { moviemakerPlayground?: Record<string, unknown> })
          .moviemakerPlayground;
        return (
          hooks?.media !== undefined &&
          hooks.jobs !== undefined &&
          hooks.mixPreview !== undefined &&
          hooks.clockProbe !== undefined
        );
      });
      locations[TONE] = await call<string>(
        page,
        'media.storeMedia',
        `${TONE}.bin`,
        fixtureBytes(TONE).toString('base64'),
      );
      // The tone is prepared by the job worker, as in the app.
      const session = await call<number>(page, 'jobs.start', {});
      const preparation = await call<{ hasAudio: boolean; job?: number }>(
        page,
        'jobs.prepareAudio',
        session,
        locations[TONE],
      );
      expect(preparation.hasAudio, `${TONE} has audio`).toBe(true);
      const outcome = await call<{ status: string }>(
        page,
        'jobs.outcome',
        session,
        preparation.job,
      );
      expect(outcome.status, `the preparation of ${TONE}`).toBe('done');
    });

    test.afterEach(async () => {
      await call(page, 'mixPreview.close').catch(() => undefined);
    });

    test.afterAll(async () => {
      await closePage(page as Page | undefined);
    });

    test(`${transport}: the probe refuses before Play audio and a duration that is not positive`, async () => {
      await expect(probe(1_000)).rejects.toThrow('the mix preview has not started');
      await expect(probe(0)).rejects.toThrow('is not positive');
      await expect(probe(Number.NaN)).rejects.toThrow('is not positive');
      executed[transport].refusal += 1;
    });

    test(`${transport}: the probe records the context's clock from the click and while the tone plays; nothing is asserted about the values`, async () => {
      test.setTimeout(90_000);
      await call(page, 'mixPreview.arm', { plan: 'tone', locations });
      await page.getByRole('button', { name: 'Play audio' }).click();
      const started = await call<Started>(page, 'mixPreview.started');
      expect(started, 'the preview started').toMatchObject({ ok: true, transport });

      const early = await probe(EARLY_PROBE_MS);
      const steady = await probe(STEADY_PROBE_MS);

      for (const [label, report, requested] of [
        ['early', early, EARLY_PROBE_MS],
        ['steady', steady, STEADY_PROBE_MS],
      ] as const) {
        expect(report.requestedMs).toBe(requested);
        expect(report.elapsedMs, `${label}: elapsed`).toBeGreaterThanOrEqual(requested);
        expect(report.reads, `${label}: reads`).toBeGreaterThan(1);
        expect(report.environment.sampleRate).toBe(MIX_RATE);
        expect(report.host.before?.transport, `${label}: the host's transport`).toBe(transport);
        expect(report.host.after?.failure, `${label}: the host's failure`).toBeNull();
        test.info().annotations.push({
          type: `clock probe ${transport} ${label}`,
          description: JSON.stringify(report),
        });
      }
      expect(steady.states, 'the context ran while the tone played').toContain('running');
      executed[transport].probe += 1;
    });
  });
}

test('the groups ran every case, and no page raised an error or a console warning', () => {
  const ran = { probe: 1, refusal: 1 };
  expect(executed).toEqual({ shared: ran, port: ran });
  expect(pageProblems).toEqual([]);
});
