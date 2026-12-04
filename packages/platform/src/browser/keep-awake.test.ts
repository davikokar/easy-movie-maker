import { describe, expect, it } from 'vitest';

import { codeOf, value } from './fake-opfs';
import { createBrowserKeepAwake } from './index';
import type { PageVisibility, WakeLockSentinelLike } from './index';

function makeFakePage() {
  let visible = true;
  const listeners = new Set<() => void>();
  const sentinels: Array<WakeLockSentinelLike & { releaseCalls: number; drop(): void }> = [];
  const control = {
    requests: 0,
    failNext: undefined as string | undefined,
    /** A request that settles only when `settle` is called. */
    hold: undefined as { settle: () => void } | undefined,
  };

  const wakeLock = {
    async request(type: 'screen') {
      expect(type).toBe('screen');
      control.requests += 1;
      if (control.failNext) {
        const name = control.failNext;
        control.failNext = undefined;
        throw new DOMException('refused', name);
      }
      if (visible === false) throw new DOMException('page hidden', 'NotAllowedError');
      if (control.hold) {
        await new Promise<void>((resolve) => {
          control.hold = { settle: resolve };
        });
        control.hold = undefined;
      }
      const sentinel = {
        released: false,
        releaseCalls: 0,
        async release() {
          sentinel.releaseCalls += 1;
          sentinel.released = true;
        },
        drop() {
          sentinel.released = true;
        },
      };
      sentinels.push(sentinel);
      return sentinel;
    },
  };

  const visibility: PageVisibility = {
    isVisible: () => visible,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  return {
    control,
    sentinels,
    wakeLock,
    visibility,
    listenerCount: () => listeners.size,
    /** Hides the page the way a browser does: the locks end, then visibilitychange fires. */
    hide() {
      visible = false;
      for (const sentinel of sentinels) sentinel.drop();
      for (const listener of [...listeners]) listener();
    },
    show() {
      visible = true;
      for (const listener of [...listeners]) listener();
    },
  };
}

const flush = async (): Promise<void> => {
  for (let turn = 0; turn < 10; turn += 1) await Promise.resolve();
};

function setup() {
  const page = makeFakePage();
  const keepAwake = createBrowserKeepAwake({
    wakeLock: () => page.wakeLock,
    visibility: page.visibility,
  });
  return { page, keepAwake };
}

const held = (page: ReturnType<typeof makeFakePage>): number =>
  page.sentinels.filter((sentinel) => !sentinel.released).length;

describe('KeepAwake over a fake Screen Wake Lock', () => {
  it('holds a screen wake lock until released', async () => {
    const { page, keepAwake } = setup();

    const hold = value(await keepAwake.acquire());

    expect(held(page)).toBe(1);
    hold.release();
    expect(held(page)).toBe(0);
  });

  it('answers unsupported where the browser has no wake lock', async () => {
    const keepAwake = createBrowserKeepAwake({ wakeLock: () => undefined });

    expect(codeOf(await keepAwake.acquire())).toBe('unsupported');
  });

  it.each([
    ['NotAllowedError', 'permission-denied'],
    ['NotSupportedError', 'unsupported'],
    ['AbortError', 'io-error'],
  ])('answers a request that throws %s as %s', async (name, code) => {
    const { page, keepAwake } = setup();
    page.control.failNext = name;

    expect(codeOf(await keepAwake.acquire())).toBe(code);
    expect(page.listenerCount()).toBe(0);
  });

  it('rethrows what is not a DOMException, as a bug', async () => {
    const keepAwake = createBrowserKeepAwake({
      wakeLock: () => ({
        request: async () => {
          throw new TypeError('bug');
        },
      }),
    });

    await expect(keepAwake.acquire()).rejects.toThrow(TypeError);
  });

  it('answers permission-denied when the page is hidden', async () => {
    const { page, keepAwake } = setup();
    page.hide();

    expect(codeOf(await keepAwake.acquire())).toBe('permission-denied');
  });

  it('releases once however often release is called', async () => {
    const { page, keepAwake } = setup();
    const hold = value(await keepAwake.acquire());

    hold.release();
    hold.release();
    hold.release();

    expect(page.sentinels[0]?.releaseCalls).toBe(1);
    expect(page.listenerCount()).toBe(0);
  });

  it('lets holds overlap, each ending on its own release', async () => {
    const { page, keepAwake } = setup();
    const first = value(await keepAwake.acquire());
    const second = value(await keepAwake.acquire());

    first.release();
    expect(held(page)).toBe(1);
    second.release();
    expect(held(page)).toBe(0);
  });

  it('requests the lock again when the page is shown after the browser dropped it', async () => {
    const { page, keepAwake } = setup();
    const hold = value(await keepAwake.acquire());

    page.hide();
    expect(held(page)).toBe(0);
    page.show();
    await flush();

    expect(page.sentinels).toHaveLength(2);
    expect(held(page)).toBe(1);
    hold.release();
    expect(held(page)).toBe(0);
  });

  it('requests again only for a lock that was dropped', async () => {
    const { page, keepAwake } = setup();
    value(await keepAwake.acquire());

    page.show();
    await flush();

    expect(page.control.requests).toBe(1);
  });

  it('does not request again for a hold already released', async () => {
    const { page, keepAwake } = setup();
    const hold = value(await keepAwake.acquire());
    page.hide();
    hold.release();

    page.show();
    await flush();

    expect(page.control.requests).toBe(1);
    expect(held(page)).toBe(0);
  });

  it('requests again while the page is shown, not while it is hidden', async () => {
    const { page, keepAwake } = setup();
    value(await keepAwake.acquire());
    page.hide();
    await flush();

    expect(page.control.requests).toBe(1);
  });

  it('releases a lock that arrives after the hold was released', async () => {
    const { page, keepAwake } = setup();
    const hold = value(await keepAwake.acquire());
    page.hide();
    page.control.hold = { settle: () => undefined };
    page.show();
    await flush();

    hold.release();
    page.control.hold?.settle();
    await flush();

    expect(held(page)).toBe(0);
  });

  it('tries again at the next show after a failed request', async () => {
    const { page, keepAwake } = setup();
    value(await keepAwake.acquire());
    page.hide();
    page.control.failNext = 'NotAllowedError';
    page.show();
    await flush();
    expect(held(page)).toBe(0);

    page.show();
    await flush();

    expect(held(page)).toBe(1);
  });

  it('asks for one lock at a time while a request is pending', async () => {
    const { page, keepAwake } = setup();
    value(await keepAwake.acquire());
    page.hide();
    page.control.hold = { settle: () => undefined };
    page.show();
    page.show();
    page.show();
    await flush();

    expect(page.control.requests).toBe(2);
    page.control.hold?.settle();
    await flush();
    expect(held(page)).toBe(1);
  });
});
