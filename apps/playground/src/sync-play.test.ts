import type { PreviewClockReading } from '@moviemaker/audio';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FRAME_INTERVAL_MS,
  LATE_AFTER_US,
  RENDER_DELAY_MESSAGE,
  createFlashLog,
  createSyncDriver,
  isRenderDelayCommand,
  median,
  syncStartTime,
  withRenderDelay,
} from './sync-play';
import type { SyncClock } from './sync-play';

// A clock that reads `from` plus the milliseconds since instant 0, in microseconds, while it is `running`.
const linearClock = (
  from = 0,
  state: (at: number) => PreviewClockReading['state'] = () => 'running',
): SyncClock => ({
  read: (at = 0) => ({ t: from + Math.round(at * 1000), state: state(at), mode: 'audio' }),
});

const holdingClock = (t: number): SyncClock => ({
  read: () => ({ t, state: 'holding', mode: 'audio' }),
});

const driverAt = (clock: SyncClock, flashCount = 0) => {
  const time = { now: 0 };
  const driver = createSyncDriver({ now: () => time.now, flashCount });
  driver.restart(clock, 0);
  return { driver, time };
};

describe('median', () => {
  it.each([
    ['one value', [7], 7],
    ['an odd count', [9, 1, 5], 5],
    ['an even count: the mean of the two in the middle', [4, 1, 3, 10], 3.5],
  ])('is the middle value of %s', (_label, values, expected) => {
    expect(median(values)).toBe(expected);
  });

  it('refuses no values', () => {
    expect(() => median([])).toThrow(RangeError);
  });
});

describe('the sync driver (DR1, DR2)', () => {
  it('posts at the clock time for now plus two 16.7 ms intervals before 8 renders have been answered: 100 ms gives 133 400 µs', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;

    expect(driver.leadMs()).toBeCloseTo(33.4, 10);
    expect(driver.tick(100)).toEqual({ action: 'render', t: 133_400 });
  });

  it('posts nothing while a render is in flight and counts each tick as a wait; the next post follows the answer', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    driver.tick(100);
    time.now = 116;

    expect(driver.tick(116)).toEqual({ action: 'wait' });
    time.now = 133;
    expect(driver.tick(133)).toEqual({ action: 'wait' });
    driver.answered(false);
    time.now = 150;
    const next = driver.tick(150);

    expect(next).toEqual({ action: 'render', t: 183_400 });
    expect(driver.counters()).toMatchObject({ ticks: 4, posted: 2, answered: 1, waits: 2 });
  });

  it('takes the lead as the median of the last 8 round trips plus the median of the last 8 frame intervals', () => {
    const { driver, time } = driverAt(linearClock());
    const roundTrips = [4, 6, 5, 9, 7, 8, 10, 3];
    const lead: number[] = [];
    roundTrips.forEach((roundTrip, index) => {
      time.now = 17 * index;
      driver.tick(time.now);
      time.now += roundTrip;
      driver.answered(false);
      lead.push(driver.leadMs());
    });

    // Intervals of 17 ms over 7 gaps; round trips 3 4 5 6 7 8 9 10.
    expect(lead.slice(0, 7).every((value) => Math.abs(value - 33.4) < 1e-9)).toBe(true);
    expect(lead[7]).toBe(6.5 + 17);

    time.now = 17 * 8;
    driver.tick(time.now);
    time.now += 100;
    driver.answered(false);
    // The oldest round trip, 4, drops out: 3 5 6 7 8 9 10 100.
    expect(driver.leadMs()).toBe(7.5 + 17);
  });

  it('counts a skipped answer, does not judge it late, and asks for the same time again', () => {
    const { driver, time } = driverAt(holdingClock(12_000_000));
    time.now = 10;
    expect(driver.tick(10)).toEqual({ action: 'render', t: 12_000_000 });
    time.now = 20;
    driver.answered(true);
    time.now = 30;

    expect(driver.tick(30)).toEqual({ action: 'render', t: 12_000_000 });
    expect(driver.counters()).toMatchObject({
      posted: 2,
      answered: 1,
      skipped: 1,
      late: 0,
      lastLatenessUs: null,
    });
  });
});

describe('late frames (LF1, LF2)', () => {
  it('counts a frame late only when it was answered more than 45 000 µs after its time was heard: 45 000 is not, 45 001 is', () => {
    expect(LATE_AFTER_US).toBe(45_000);
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    driver.tick(100);
    time.now = 178.4;
    driver.answered(false);

    expect(driver.counters()).toMatchObject({
      late: 0,
      lastLatenessUs: 45_000,
      maxLatenessUs: 45_000,
    });

    time.now = 200;
    driver.tick(200);
    time.now = 278.401;
    driver.answered(false);

    expect(driver.counters()).toMatchObject({
      late: 1,
      lastLatenessUs: 45_001,
      maxLatenessUs: 45_001,
    });
  });

  it('gives a frame answered before its time a negative lateness, never late, and a largest lateness of 0', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    driver.tick(100);
    time.now = 110;
    driver.answered(false);

    expect(driver.counters()).toMatchObject({ late: 0, lastLatenessUs: -23_400, maxLatenessUs: 0 });
  });

  it('never posts a time the clock has passed: every post of 60 ticks is at or after the clock when posted, and rises', () => {
    const clock = linearClock();
    const { driver, time } = driverAt(clock);
    const posted: { t: number; clockT: number }[] = [];
    for (let tick = 0; tick < 60; tick += 1) {
      time.now = 16 * tick;
      const action = driver.tick(time.now);
      if (action.action === 'render') {
        posted.push({ t: action.t, clockT: clock.read(time.now).t });
        time.now += 5;
        driver.answered(false);
      }
    }

    expect(posted).toHaveLength(60);
    expect(posted.filter(({ t, clockT }) => t < clockT)).toEqual([]);
    expect(posted.map(({ t }) => t)).toEqual([...posted.map(({ t }) => t)].sort((a, b) => a - b));
    expect(driver.counters().behindClock).toBe(0);
  });

  it('refuses a time the clock has already passed: nothing is posted, and the tick counts as behind', () => {
    const behindClock: SyncClock = {
      read: (at = 0) => ({ t: at > 100 ? 1_000_000 : 2_000_000, state: 'running', mode: 'audio' }),
    };
    const { driver, time } = driverAt(behindClock);
    time.now = 100;

    expect(driver.tick(100)).toEqual({ action: 'hold' });
    expect(driver.counters()).toMatchObject({ posted: 0, behindClock: 1 });
  });

  it('posts nothing for a time it already drew: a holding clock gives one post, then holds', () => {
    const { driver, time } = driverAt(holdingClock(5_000_000));
    time.now = 10;
    expect(driver.tick(10)).toEqual({ action: 'render', t: 5_000_000 });
    driver.answered(false);
    time.now = 26;

    expect(driver.tick(26)).toEqual({ action: 'hold' });
    expect(driver.counters()).toMatchObject({ posted: 1, holds: 1 });
  });
});

describe('a post is never earlier than the last post of the run (DR1, LF2)', () => {
  // One tick per 16 ms; each post is answered `roundTripMs(tick)` after it, before the first tick that follows.
  const simulate = (clock: SyncClock, ticks: number, roundTripMs: (tick: number) => number) => {
    const { driver, time } = driverAt(clock);
    const actions: { tick: number; action: string; t?: number }[] = [];
    let answerAt: number | undefined;
    for (let tick = 0; tick < ticks; tick += 1) {
      const frame = 16 * tick;
      if (answerAt !== undefined && answerAt <= frame) {
        time.now = answerAt;
        driver.answered(false);
        answerAt = undefined;
      }
      time.now = frame;
      const result = driver.tick(frame);
      actions.push({ tick, ...result });
      if (result.action === 'render') answerAt = frame + roundTripMs(tick);
    }
    return { driver, actions };
  };

  const postedTimes = (actions: readonly { action: string; t?: number }[]): number[] =>
    actions.flatMap((entry) => (entry.action === 'render' ? [entry.t!] : []));

  const strictlyIncreasing = (times: readonly number[]): boolean =>
    times.every((t, index) => index === 0 || t > times[index - 1]!);

  it('holds for one tick when the lead falls exactly as the clock advances, as 1 µs before the last post', () => {
    // Eight round trips of 1.399 ms with 16 ms ticks: the lead goes from 33.4 ms to 1.399 + 16 = 17.399 ms.
    const { driver, actions } = simulate(linearClock(), 10, () => 1.399);

    // Tick 7 posts 112 ms + 33.4 ms = 145 400 µs; tick 8 would post 128 ms + 17.399 ms = 145 399 µs.
    expect(actions[7]).toEqual({ tick: 7, action: 'render', t: 145_400 });
    expect(actions[8]).toEqual({ tick: 8, action: 'hold' });
    expect(actions[9]).toEqual({ tick: 9, action: 'render', t: 161_399 });
    expect(driver.counters()).toMatchObject({ posted: 9, holds: 1, behindClock: 0 });
  });

  it('holds, as it did, when the lead falls so that the time to post equals the last post', () => {
    const { actions } = simulate(linearClock(), 10, () => 1.4);

    expect(actions[7]).toEqual({ tick: 7, action: 'render', t: 145_400 });
    expect(actions[8]).toEqual({ tick: 8, action: 'hold' });
  });

  it('never goes back across a decay of the lead of about 50 ms a tick after slow renders: ten ticks and more', () => {
    // Eight renders answered after 100 ms (lead 116 ms), then fast ones (lead 66.5, then 17 ms).
    const { driver, actions } = simulate(linearClock(), 220, (tick) => (tick < 60 ? 100 : 1));
    const times = postedTimes(actions);

    expect(strictlyIncreasing(times)).toBe(true);
    expect(driver.counters().holds).toBeGreaterThanOrEqual(2);
    expect(driver.counters().behindClock).toBe(0);
    // The decay's ticks are the ones not posted; once the lead is steady every tick posts again.
    expect(actions.slice(-20).every((entry) => entry.action === 'render')).toBe(true);
  });

  it('posts at every tick when the lead is steady, and drops none when it falls by less than the clock advances', () => {
    // Round trips of 5 ms: the lead goes from 33.4 ms to 21 ms at the eighth answer, a fall of 12.4 ms against 16 ms.
    const { driver, actions } = simulate(linearClock(), 60, () => 5);

    expect(actions.every((entry) => entry.action === 'render')).toBe(true);
    expect(driver.counters()).toMatchObject({ posted: 60, holds: 0, waits: 0, behindClock: 0 });
    expect(strictlyIncreasing(postedTimes(actions))).toBe(true);
  });

  it('does not block the first post of a run, nor the first after a seek back, a resume, or a restart', () => {
    const { driver, time } = driverAt(linearClock(12_000_000));
    time.now = 100;
    expect(driver.tick(100)).toEqual({ action: 'render', t: 12_133_400 });
    driver.answered(false);

    driver.restart(linearClock(3_000_000), 3_000_000);
    time.now = 116;
    expect(driver.tick(116)).toEqual({ action: 'render', t: 3_149_400 });
    driver.answered(false);

    driver.restart(holdingClock(2_000_000), 2_000_000);
    time.now = 132;
    expect(driver.tick(132)).toEqual({ action: 'render', t: 2_000_000 });
    expect(driver.counters()).toMatchObject({ posted: 3, holds: 0 });
  });

  it('does not block the first post after a restart made while a render was in flight', () => {
    const { driver, time } = driverAt(linearClock(12_000_000));
    time.now = 100;
    driver.tick(100);
    driver.restart(linearClock(0), 0);
    time.now = 110;
    expect(driver.tick(110)).toEqual({ action: 'wait' });
    driver.answered(false);
    time.now = 126;

    expect(driver.tick(126)).toEqual({ action: 'render', t: 159_400 });
  });

  it('asks again for the time of a skipped answer, but still not for an earlier one', () => {
    const time = { now: 0 };
    const display = { t: 1_000_000 };
    // The tick reads at now (the clock's own time) and at now plus the lead (the display instant).
    const clock: SyncClock = {
      read: (at = 0) => ({ t: at === time.now ? 0 : display.t, state: 'running', mode: 'audio' }),
    };
    const driver = createSyncDriver({ now: () => time.now, flashCount: 0 });
    driver.restart(clock, 0);
    time.now = 10;
    expect(driver.tick(10)).toEqual({ action: 'render', t: 1_000_000 });
    driver.answered(true);
    time.now = 26;
    expect(driver.tick(26)).toEqual({ action: 'render', t: 1_000_000 });
    driver.answered(false);
    time.now = 42;
    display.t = 999_999;

    expect(driver.tick(42)).toEqual({ action: 'hold' });
  });

  it('after a skipped answer, still does not ask for a time earlier than the latest post', () => {
    const time = { now: 0 };
    const display = { t: 1_000_000 };
    const clock: SyncClock = {
      read: (at = 0) => ({ t: at === time.now ? 0 : display.t, state: 'running', mode: 'audio' }),
    };
    const driver = createSyncDriver({ now: () => time.now, flashCount: 0 });
    driver.restart(clock, 0);
    time.now = 10;
    expect(driver.tick(10)).toEqual({ action: 'render', t: 1_000_000 });
    driver.answered(true);
    time.now = 26;
    display.t = 999_999;

    expect(driver.tick(26)).toEqual({ action: 'hold' });
  });
});

describe('seek and resume (DR4)', () => {
  it('waits for a render in flight across a restart without judging it, then posts at the new clock', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    driver.tick(100);
    time.now = 150;
    driver.restart(linearClock(12_000_000), 12_000_000);

    expect(driver.tick(150)).toEqual({ action: 'wait' });
    time.now = 160;
    driver.answered(false);

    expect(driver.counters()).toMatchObject({ answered: 1, late: 0, lastLatenessUs: null });
    expect(driver.leadMs()).toBeCloseTo(33.4, 10);

    time.now = 170;
    expect(driver.tick(170)).toEqual({ action: 'render', t: 12_203_400 });
  });

  it('posts the first tick of a restart even when the clock holds the time it drew before', () => {
    const { driver, time } = driverAt(holdingClock(3_000_000));
    time.now = 10;
    driver.tick(10);
    driver.answered(false);
    driver.restart(holdingClock(3_000_000), 3_000_000);
    time.now = 20;

    expect(driver.tick(20)).toEqual({ action: 'render', t: 3_000_000 });
  });

  it('resumes from the paused time as a seek, and from 0 once the movie has ended', () => {
    expect(syncStartTime(5_000_000, 20_000_000)).toBe(5_000_000);
    expect(syncStartTime(0, 20_000_000)).toBe(0);
    expect(syncStartTime(20_000_000, 20_000_000)).toBe(0);
  });

  it('does not take the time between two runs as a frame interval: the first answer after a restart estimates 16.7 ms', () => {
    const { driver, time } = driverAt(linearClock(), 1);
    time.now = 0;
    driver.tick(0);
    driver.answered(false);
    driver.restart(linearClock(), 0);
    time.now = 16;
    driver.tick(60_000);
    time.now = 21;
    driver.answered(false);

    expect(driver.flashes()[0]?.offsetMs).toBeCloseTo(21 + DEFAULT_FRAME_INTERVAL_MS, 2);
  });
});

describe('the end of the movie (DR4)', () => {
  it('holds while only the display instant is past the end, and ends once the clock itself is', () => {
    const endsAt = 1000;
    const { driver, time } = driverAt(linearClock(0, (at) => (at >= endsAt ? 'ended' : 'running')));
    time.now = 980;

    expect(driver.tick(980)).toEqual({ action: 'hold' });
    time.now = 1000;
    expect(driver.tick(1000)).toEqual({ action: 'ended' });
  });

  it('refuses a tick before any run starts', () => {
    const driver = createSyncDriver({ now: () => 0, flashCount: 0 });

    expect(() => driver.tick(0)).toThrow('no run');
  });
});

describe('the flash log (SP3)', () => {
  it('records when beep k is heard from a running clock read: the instant it read k s, found by going back', () => {
    const log = createFlashLog(0, 3);
    // At instant 500 the clock read 30 000 µs, so it read 0 at 470.
    log.noteClock(500, 30_000);
    log.noteClock(1480, 1_010_000);
    log.noteClock(3000, 2_500_000);

    expect(log.records().map(({ k, heardAt }) => [k, heardAt])).toEqual([
      [0, 470],
      [1, 1470],
      [2, 2500],
    ]);
  });

  it('records every flash a long gap between two reads spanned, each at its own instant', () => {
    const log = createFlashLog(0, 5);
    log.noteClock(0, 0);
    log.noteClock(3000, 2_500_000);

    expect(log.records().map(({ heardAt }) => heardAt)).toEqual([0, 1500, 2500, null, null]);
  });

  it('takes the first answered frame with a time in [k s, k s + 100 ms) only', () => {
    const log = createFlashLog(0, 2);
    log.noteAnswer(10, 999_999, 16);
    log.noteAnswer(1013, 1_099_999, 16);
    log.noteAnswer(1020, 1_050_000, 17);
    log.noteAnswer(1030, 1_100_000, 16);

    expect(log.records().map(({ k, answeredAt }) => [k, answeredAt])).toEqual([
      [0, null],
      [1, 1013],
    ]);
  });

  it('gives the offset as the answer instant plus one frame interval minus the heard instant', () => {
    const log = createFlashLog(0, 1);
    log.noteClock(500, 30_000);
    log.noteAnswer(485, 20_000, 16.5);

    expect(log.records()).toEqual([{ k: 0, heardAt: 470, answeredAt: 485, offsetMs: 31.5 }]);
  });

  it('leaves the offset null until the flash is both heard and drawn', () => {
    const log = createFlashLog(0, 1);
    log.noteClock(500, 30_000);

    expect(log.records()[0]?.offsetMs).toBeNull();
  });

  it('records only the flashes a run reaches: from 12.5 s, flashes 13 and later; from exactly 3 s, flash 3 too', () => {
    expect(
      createFlashLog(12_500_000, 20)
        .records()
        .map(({ k }) => k),
    ).toEqual([13, 14, 15, 16, 17, 18, 19]);
    const exact = createFlashLog(3_000_000, 5);
    exact.noteClock(40, 3_000_000);

    expect(exact.records().map(({ k, heardAt }) => [k, heardAt])).toEqual([
      [3, 40],
      [4, null],
    ]);
  });

  it('stops at the last flash of the plan: no record for flash 20 of 20', () => {
    const log = createFlashLog(0, 20);
    log.noteClock(20_000, 20_000_000);

    expect(log.records()).toHaveLength(20);
    expect(log.records()[19]?.heardAt).toBe(19_000);
  });

  it('does not take a frame drawn while the clock held for the flash: its beep is not heard yet', () => {
    const { driver, time } = driverAt(holdingClock(0), 1);
    time.now = 10;
    driver.tick(10);
    time.now = 15;
    driver.answered(false);

    expect(driver.flashes()[0]?.answeredAt).toBeNull();
  });

  it('is filled by a run of the driver: each flash heard at k s and answered by the first frame inside its window', () => {
    const { driver, time } = driverAt(linearClock(), 3);
    for (let tick = 0; tick < 200; tick += 1) {
      time.now = 16 * tick;
      const action = driver.tick(time.now);
      if (action.action === 'render') {
        time.now += 5;
        driver.answered(false);
      }
    }
    const [first, second, third] = driver.flashes();

    // Tick 0 posts at 33.4 ms (the lead before 8 renders) with no interval yet, so 16.7 ms stands for the interval.
    expect(first).toMatchObject({ k: 0, answeredAt: 5 });
    expect(first?.heardAt).toBeCloseTo(0, 2);
    expect(first?.offsetMs).toBeCloseTo(5 + DEFAULT_FRAME_INTERVAL_MS, 2);
    // Later the lead is 5 + 16 = 21 ms: tick 62 (992 ms) posts 1 013 ms, answered at 997.
    expect(second).toMatchObject({ k: 1, answeredAt: 997 });
    expect(second?.heardAt).toBeCloseTo(1000, 2);
    expect(second?.offsetMs).toBeCloseTo(997 + 16 - 1000, 2);
    // Tick 124 (1 984 ms) posts 2 005 ms, answered at 1 989.
    expect(third).toMatchObject({ k: 2, answeredAt: 1989 });
    expect(third?.offsetMs).toBeCloseTo(1989 + 16 - 2000, 2);
  });
});

describe('the render delay (DR6)', () => {
  const flush = async () => {
    for (let turn = 0; turn < 30; turn += 1) await Promise.resolve();
  };

  const setup = () => {
    const heard: unknown[] = [];
    let deliver: (event: { data: unknown }) => void = () => undefined;
    const waits: { ms: number; release: () => void }[] = [];
    const port = withRenderDelay(
      {
        postMessage: () => undefined,
        addEventListener: (_type, listener) => {
          deliver = listener;
        },
      },
      (ms) => new Promise<void>((resolve) => waits.push({ ms, release: resolve })),
    );
    port.addEventListener('message', (event) => heard.push(event.data));
    return { port, heard, waits, send: (data: unknown) => deliver({ data }) };
  };

  it('hands a message to the engine at once while no delay is set', () => {
    const { heard, send } = setup();
    send({ type: 'render', requestId: 1, t: 0 });

    expect(heard).toEqual([{ type: 'render', requestId: 1, t: 0 }]);
  });

  it('consumes the command, so the engine never sees it', () => {
    const { heard, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });

    expect(heard).toEqual([]);
  });

  it('holds each render for the delay, and a message behind it waits too, so the order is kept', async () => {
    const { heard, waits, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'render', requestId: 1, t: 10 });
    send({ type: 'plan', plan: 'p' });
    send({ type: 'render', requestId: 2, t: 20 });
    await flush();

    expect(heard).toEqual([]);
    expect(waits.map(({ ms }) => ms)).toEqual([100]);

    waits[0]?.release();
    await flush();
    expect(heard).toEqual([
      { type: 'render', requestId: 1, t: 10 },
      { type: 'plan', plan: 'p' },
    ]);

    waits[1]?.release();
    await flush();
    expect(heard.map((data) => (data as { type: string }).type)).toEqual([
      'render',
      'plan',
      'render',
    ]);
  });

  it('goes back to handing messages over at once when the delay is set to 0 and nothing is held', async () => {
    const { heard, waits, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'render', requestId: 1, t: 10 });
    await flush();
    waits[0]?.release();
    await flush();
    send({ type: RENDER_DELAY_MESSAGE, ms: 0 });
    send({ type: 'render', requestId: 2, t: 20 });

    expect(heard).toHaveLength(2);
  });

  it('does not hold a capture', () => {
    const { heard, send } = setup();
    send({ type: RENDER_DELAY_MESSAGE, ms: 100 });
    send({ type: 'capture', requestId: 1, t: 10 });

    expect(heard).toEqual([{ type: 'capture', requestId: 1, t: 10 }]);
  });

  it('passes what the engine posts through, with its options', () => {
    const calls: unknown[][] = [];
    const port = withRenderDelay({
      postMessage: (message, options) => void calls.push([message, options]),
      addEventListener: () => undefined,
    });
    const options = { transfer: [] as Transferable[] };
    port.postMessage({ type: 'ready', maxTextureSize: 1, renderer: 'r' }, options);

    expect(calls).toEqual([[{ type: 'ready', maxTextureSize: 1, renderer: 'r' }, options]]);
  });

  it.each([
    ['a negative delay', { type: RENDER_DELAY_MESSAGE, ms: -1 }],
    ['a delay that is not a number', { type: RENDER_DELAY_MESSAGE, ms: 'long' }],
    ['an infinite delay', { type: RENDER_DELAY_MESSAGE, ms: Infinity }],
    ['no delay', { type: RENDER_DELAY_MESSAGE }],
    ['another type', { type: 'render', ms: 5 }],
    ['null', null],
  ])('does not take %s for the command', (_label, data) => {
    expect(isRenderDelayCommand(data)).toBe(false);
  });
});
