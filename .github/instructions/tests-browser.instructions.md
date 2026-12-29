---
description: "Conventions shared by every Playwright spec in the playground: projects, browsers, headed runs, and opening the page."
applyTo: "apps/playground/tests/**, apps/playground/playwright*.config.ts"
---

# Test conventions: browser specs

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## Browser specs

- **Browser specs live in `apps/playground/tests/golden/`, `apps/playground/tests/platform/`,
  `apps/playground/tests/media/`, and, outside the gate, `apps/playground/tests/export-memory/`**,
  as `*.spec.ts` files. `apps/playground/playwright.config.ts`
  has three projects: `chromium` (`testDir` `./tests/golden`) and `platform`
  (`./tests/platform`, Phase 3 Q3.11) on Playwright's bundled Chromium, and `media`
  (`./tests/media`, `testIgnore` `generate.spec.ts` and `decode-benchmark.spec.ts`) on Google
  Chrome (`channel: 'chrome'`,
  Phase 3 Q3.8 and Q3.18), which decodes H.264 and AAC. The fixture generator's project,
  `media-generate`, is the only project of `apps/playground/playwright.fixtures.config.ts`,
  the decode benchmark's, `media-benchmark`, the only project of
  `apps/playground/playwright.benchmark.config.ts`
  (*Media tests*), and the memory run's, `export-memory`, the only project of
  `apps/playground/playwright.export-memory.config.ts` (*Export tests in Chrome*). The `webServer`,
  which the three other configurations take from `playwright.config.ts`, builds the playground and serves it with
  `vite preview` on
  `127.0.0.1:4173` with `--strictPort`, so a spec checks what ships and fails if the port is taken.
  Playwright's Chromium and Google Chrome must be installed first, once per machine:
  `pnpm --filter @moviemaker/playground exec playwright install chromium chrome` (CI adds
  `--with-deps`). Headless runs use SwiftShader (software GL); `--headed` uses the hardware GPU
  and needs `--workers=2`, since with the default number of workers the pages contend for the GPU
  and hit the 30 s page-load timeout (Phase 3 stage 3.1); a headed run names the three projects,
  `--project chromium --project platform --project media`, as `test:golden` does.
  A spec drives the playground through accessible names (roles and labels) and waits by polling
  under a bounded timeout, never by sleeping. A spec reads rendered pixels through the capture hook
  (*Browser checks*), not from a screenshot. Golden frames follow *Golden frames* below, the
  platform check *Platform tests*, and the media check *Media tests*.
- **A spec opens the playground with a retried first navigation** (Phase 3 stage 3.5, `7f5c3c8`):
  `gotoWithRetry(page, url?)`, or `openPlayground(browser, prepare?)`, which also closes the page
  if opening fails, never a bare `page.goto`. Google Chrome launched under load aborts its first
  navigation with `net::ERR_ABORTED` whatever the URL (reproduced 28 times in 80 launches with 20
  in parallel; never with the bundled Chromium), so the helper tries twice more on
  `net::ERR_ABORTED` or `net::ERR_CONNECTION_*` only, after the preview server answers again; any
  other error fails at once. Pages are closed with `closePage(page)`, which accepts a page never
  opened and never throws, and page hooks are null-safe, so a failed `beforeAll` reports its own
  error. The helpers are written three times, identical, because each spec folder has its own
  lint group: `tests/golden/browser.ts` (`gotoWithRetry`), `tests/media/playground.ts`, and
  `tests/platform/playground.ts` (Phase 3 G61); a change to one changes all three.
  `tests/export-memory/` has no copy: its spec imports `../media/playground`. Under heavier
  load pages may still time out; that is recorded as Phase 3 G65 and Q3.32, and is not answered
  by loosening an assertion. Q3.32 was answered on 2026-12-09: no `workers` or timeout change in
  `playwright.config.ts`; a recurring failure is reported with its run, and the question asked
  again.
