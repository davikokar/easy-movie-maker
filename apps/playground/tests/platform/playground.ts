import type { Browser, Page } from '@playwright/test';

const NAVIGATION_RETRIES = 2;
// A freshly launched Chrome under load aborts its first navigation, whatever the URL; the next try succeeds.
const TRANSIENT_NAVIGATION_ERROR = /net::ERR_(ABORTED|CONNECTION_\w+)/;

/** Opens the playground, trying again when the browser aborts the navigation or the preview server drops it. */
export async function gotoWithRetry(page: Page, url = '/'): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await page.goto(url);
      return;
    } catch (error) {
      if (attempt >= NAVIGATION_RETRIES || !TRANSIENT_NAVIGATION_ERROR.test(String(error))) {
        throw error;
      }
      // Wait until the preview server answers again before the next try.
      await page.request.get(url, { timeout: 5_000 }).catch(() => undefined);
    }
  }
}

/** Closes a page that may never have been opened, and never throws. */
export async function closePage(page: Page | undefined): Promise<void> {
  try {
    await page?.close();
  } catch {
    // The page or the browser is already gone.
  }
}

/** A new page at the playground; `prepare` runs before the navigation, and a failure closes the page. */
export async function openPlayground(
  browser: Browser,
  prepare?: (page: Page) => void | Promise<void>,
): Promise<Page> {
  const page = await browser.newPage();
  try {
    await prepare?.(page);
    await gotoWithRetry(page);
  } catch (error) {
    await closePage(page);
    throw error;
  }
  return page;
}
