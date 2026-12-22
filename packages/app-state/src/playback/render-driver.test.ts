import type { PreviewClockReading } from '@moviemaker/audio';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_FRAME_INTERVAL_MS,
  PLAYBACK_LATE_AFTER_US,
  createRenderDriver,
  createRenderSender,
  median,
  playbackStartTime,
} from './render-driver';
import type { RenderAnswer, RenderClock, RenderObserver } from './render-driver';

// A clock that reads `from` plus the milliseconds since instant 0, in microseconds, while it is `running`.
const linearClock = (
  from = 0,
  state: (at: number) => PreviewClockReading['state'] = () => 'running',
): RenderClock => ({
  read: (at = 0) => ({ t: from + Math.round(at * 1000), state: state(at), mode: 'audio' }),
});

const holdingClock = (t: number): RenderClock => ({
  read: () => ({ t, state: 'holding', mode: 'audio' }),
});

// What the one copied test of the playground's flash log needs: flash 0's heard instant, answered instant, and offset.
const flashZeroRecorder = () => {
  const fresh = () => ({
    heardAt: null as number | null,
    answeredAt: null as number | null,
    intervalMs: DEFAULT_FRAME_INTERVAL_MS,
  });
  let row = fresh();
  const observer: RenderObserver = {
    clockRead(instant, t) {
      if (row.heardAt === null) row.heardAt = instant - t / 1000;
    },
    frameAnswered(at, t, intervalMs) {
      if (t >= 100_000 || row.answeredAt !== null) return;
      row.answeredAt = at;
      row.intervalMs = intervalMs;
    },
  };
  const flashes = () => [
    {
      k: 0,
      heardAt: row.heardAt,
      answeredAt: row.answeredAt,
      offsetMs:
        row.heardAt === null || row.answeredAt === null
          ? null
          : row.answeredAt + row.intervalMs - row.heardAt,
    },
  ];
  // The playground makes a new flash log at each restart.
  const restarted = () => {
    row = fresh();
  };
  return { observer, flashes, restarted };
};

const driverAt = (clock: RenderClock) => {
  const time = { now: 0 };
  const { observer, flashes, restarted } = flashZeroRecorder();
  const core = createRenderDriver({ now: () => time.now, observer });
  const driver = {
    ...core,
    restart: (newClock: RenderClock) => {
      restarted();
      core.restart(newClock);
    },
    flashes,
  };
  driver.restart(clock);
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

describe('the render driver (DR1, DR2; RQ1, RQ4, RQ6)', () => {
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

  it('reads the lead as null before an answer and as the lead after 8 round trips (RQ6)', () => {
    const { driver, time } = driverAt(linearClock());
    expect(driver.counters().leadMs).toBeNull();
    for (let index = 0; index < 8; index += 1) {
      time.now = 17 * index;
      driver.tick(time.now);
      time.now += 5;
      driver.answered(false);
    }

    expect(driver.counters().leadMs).toBe(driver.leadMs());
    expect(driver.counters().leadMs).toBe(5 + 17);
  });

  it('reads the clock once at the display instant, now plus the lead, and posts that reading (RQ4)', () => {
    const reads: number[] = [];
    const clock: RenderClock = {
      read: (at = 0) => {
        reads.push(at);
        return { t: Math.round(at * 1000), state: 'running', mode: 'audio' };
      },
    };
    const { driver, time } = driverAt(clock);
    time.now = 100;
    const shownAt = time.now + driver.leadMs();

    const tick = driver.tick(100);

    // The only other read of a post is the clock at now, to refuse a time it has passed.
    expect(reads.filter((at) => at === shownAt)).toHaveLength(1);
    expect(reads).toEqual([shownAt, 100]);
    expect(tick).toEqual({ action: 'render', t: Math.round(shownAt * 1000) });
  });
});

describe('late frames (LF1, LF2; RQ5, RQ7, RQ9)', () => {
  it('counts a frame late only when it was answered more than 45 000 µs after its time was heard: 45 000 is not, 45 001 is', () => {
    expect(PLAYBACK_LATE_AFTER_US).toBe(45_000);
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

  it('never asks again for a late frame: its time is counted and the next post is a later one (RQ7)', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    const late = driver.tick(100);
    time.now = 178.401;
    const next = driver.answered(false);
    time.now = 180;
    const after = driver.tick(180);

    expect(late).toEqual({ action: 'render', t: 133_400 });
    expect(next).toEqual({ action: 'none' });
    expect(after.action).toBe('render');
    expect(after.action === 'render' && after.t > 133_400).toBe(true);
    expect(driver.counters()).toMatchObject({ late: 1, posted: 2, answered: 1 });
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
    const behindClock: RenderClock = {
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

describe('a post is never earlier than the last post of the run (DR1, LF2; RQ5)', () => {
  // One tick per 16 ms; each post is answered `roundTripMs(tick)` after it, before the first tick that follows.
  const simulate = (clock: RenderClock, ticks: number, roundTripMs: (tick: number) => number) => {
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

    driver.restart(linearClock(3_000_000));
    time.now = 116;
    expect(driver.tick(116)).toEqual({ action: 'render', t: 3_149_400 });
    driver.answered(false);

    driver.restart(holdingClock(2_000_000));
    time.now = 132;
    expect(driver.tick(132)).toEqual({ action: 'render', t: 2_000_000 });
    expect(driver.counters()).toMatchObject({ posted: 3, holds: 0 });
  });

  it('does not block the first post after a restart made while a render was in flight', () => {
    const { driver, time } = driverAt(linearClock(12_000_000));
    time.now = 100;
    driver.tick(100);
    driver.restart(linearClock(0));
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
    const clock: RenderClock = {
      read: (at = 0) => ({ t: at === time.now ? 0 : display.t, state: 'running', mode: 'audio' }),
    };
    const driver = createRenderDriver({ now: () => time.now });
    driver.restart(clock);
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
    const clock: RenderClock = {
      read: (at = 0) => ({ t: at === time.now ? 0 : display.t, state: 'running', mode: 'audio' }),
    };
    const driver = createRenderDriver({ now: () => time.now });
    driver.restart(clock);
    time.now = 10;
    expect(driver.tick(10)).toEqual({ action: 'render', t: 1_000_000 });
    driver.answered(true);
    time.now = 26;
    display.t = 999_999;

    expect(driver.tick(26)).toEqual({ action: 'hold' });
  });
});

describe('seek and resume (DR4; RQ5, RQ7)', () => {
  it('waits for a render in flight across a restart without judging it, then posts at the new clock', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 100;
    driver.tick(100);
    time.now = 150;
    driver.restart(linearClock(12_000_000));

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
    driver.restart(holdingClock(3_000_000));
    time.now = 20;

    expect(driver.tick(20)).toEqual({ action: 'render', t: 3_000_000 });
  });

  it('resumes from the paused time as a seek, and from 0 once the movie has ended', () => {
    expect(playbackStartTime(5_000_000, 20_000_000)).toBe(5_000_000);
    expect(playbackStartTime(0, 20_000_000)).toBe(0);
    expect(playbackStartTime(20_000_000, 20_000_000)).toBe(0);
  });

  it('does not take the time between two runs as a frame interval: the first answer after a restart estimates 16.7 ms', () => {
    const { driver, time } = driverAt(linearClock());
    time.now = 0;
    driver.tick(0);
    driver.answered(false);
    driver.restart(linearClock());
    time.now = 16;
    driver.tick(60_000);
    time.now = 21;
    driver.answered(false);

    expect(driver.flashes()[0]?.offsetMs).toBeCloseTo(21 + DEFAULT_FRAME_INTERVAL_MS, 2);
  });
});

describe('the end of the movie (DR4; TR8)', () => {
  it('holds while only the display instant is past the end, and ends once the clock itself is', () => {
    const endsAt = 1000;
    const { driver, time } = driverAt(linearClock(0, (at) => (at >= endsAt ? 'ended' : 'running')));
    time.now = 980;

    expect(driver.tick(980)).toEqual({ action: 'hold' });
    time.now = 1000;
    expect(driver.tick(1000)).toEqual({ action: 'ended' });
  });

  it('refuses a tick before any run starts', () => {
    const driver = createRenderDriver({ now: () => 0 });

    expect(() => driver.tick(0)).toThrow('no run');
  });
});

// The sender over a recording sink: every request ID comes from the sink's counter, which a capture shares.
const senderAt = () => {
  const time = { now: 0 };
  const posts: { requestId: number; t: number }[] = [];
  const taken: number[] = [];
  let nextId = 1;
  const driver = createRenderDriver({ now: () => time.now });
  const sender = createRenderSender(driver, {
    postMessage: (message) => void posts.push({ requestId: message.requestId, t: message.t }),
    nextRequestId: () => {
      const id = nextId;
      nextId += 1;
      taken.push(id);
      return id;
    },
  });
  // The app's own request (a capture) takes an ID from the same counter.
  const takeForeignId = (): number => {
    const id = nextId;
    nextId += 1;
    return id;
  };
  return { time, posts, taken, driver, sender, takeForeignId };
};

const ready = (requestId: number, t: number): RenderAnswer => ({
  type: 'frame-ready',
  requestId,
  t,
});

const skipped = (requestId: number, t: number): RenderAnswer => ({
  type: 'frame-skipped',
  requestId,
  t,
  reason: 'context-lost',
});

describe('latest wins while paused or scrubbing (RQ2, RQ3)', () => {
  it.each([2, 3, 10, 1000])(
    'with one render in flight, %s requests post one, then exactly one more at the last time, and replace N - 2',
    (count) => {
      const { posts, driver, sender } = senderAt();
      for (let index = 1; index <= count; index += 1) sender.request(index * 1000);

      expect(posts.map(({ t }) => t)).toEqual([1000]);
      sender.answer(ready(posts[0]!.requestId, 1000));
      expect(posts.map(({ t }) => t)).toEqual([1000, count * 1000]);
      sender.answer(ready(posts[1]!.requestId, count * 1000));

      expect(posts).toHaveLength(2);
      expect(driver.counters()).toMatchObject({ posted: 2, answered: 2, replaced: count - 2 });
    },
  );

  it('does not post a pending request for the time just answered by a frame-ready', () => {
    const { posts, sender } = senderAt();
    sender.request(5000);
    sender.request(5000);
    sender.answer(ready(posts[0]!.requestId, 5000));

    expect(posts.map(({ t }) => t)).toEqual([5000]);
  });

  it('posts a pending request for the time of a frame-skipped, which drew nothing', () => {
    const { posts, sender } = senderAt();
    sender.request(5000);
    sender.request(5000);
    sender.answer(skipped(posts[0]!.requestId, 5000));

    expect(posts.map(({ t }) => t)).toEqual([5000, 5000]);
  });

  it('posts a pending request for the time just answered when a new plan was posted after that render', () => {
    const { posts, driver, sender } = senderAt();
    sender.request(5000);
    driver.planPosted();
    sender.request(5000);
    sender.answer(ready(posts[0]!.requestId, 5000));

    expect(posts.map(({ t }) => t)).toEqual([5000, 5000]);
  });

  it('drops a pending request for the time just answered when the plan was posted before that render', () => {
    const { posts, driver, sender } = senderAt();
    driver.planPosted();
    sender.request(5000);
    sender.request(5000);
    sender.answer(ready(posts[0]!.requestId, 5000));

    expect(posts.map(({ t }) => t)).toEqual([5000]);
  });

  it('forgets a render in flight and a pending request when the engine is gone, and posts the next request at once', () => {
    const { posts, sender } = senderAt();
    sender.request(1000);
    sender.request(2000);
    sender.abandon();
    sender.request(3000);

    expect(posts.map(({ t }) => t)).toEqual([1000, 3000]);
  });

  it('clears a pending request when a run restarts, so the run posts at its own clock', () => {
    const { posts, driver, sender, time } = senderAt();
    sender.request(1000);
    sender.request(2000);
    driver.restart(linearClock());
    time.now = 16;
    sender.frame(16);
    sender.answer(ready(posts[0]!.requestId, 1000));

    expect(posts.map(({ t }) => t)).toEqual([1000]);
  });
});

describe('one render in flight under a seeded walk (RQ1, RQ5)', () => {
  // mulberry32: a small seeded generator, so a failing seed reproduces.
  const generator = (seed: number): (() => number) => {
    let state = seed;
    return () => {
      state = (state + 0x6d2b79f5) | 0;
      let value = Math.imul(state ^ (state >>> 15), 1 | state);
      value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  };

  const walk = (seed: number) => {
    const random = generator(seed);
    const { time, posts, driver, sender } = senderAt();
    const failures: string[] = [];
    const answered = new Set<number>();
    const runPosts = new Map<number, { t: number; skipped: boolean }>();
    let run: { t: number; id: number }[] = [];
    let running = false;
    let runPostCount = 0;

    const outstanding = () => posts.filter(({ requestId }) => !answered.has(requestId));

    for (let step = 0; step < 2_000; step += 1) {
      const choice = random();
      if (choice < 0.35 && running) {
        time.now += 14 + random() * 4;
        const before = posts.length;
        const tick = sender.frame(time.now);
        if (tick.action === 'render' && posts.length === before + 1) {
          const post = posts[posts.length - 1]!;
          runPostCount += 1;
          const previous = run[run.length - 1];
          const previousSkipped =
            previous === undefined ? false : runPosts.get(previous.id)!.skipped;
          if (
            previous !== undefined &&
            !(post.t > previous.t || (post.t === previous.t && previousSkipped))
          ) {
            failures.push(`seed ${seed} step ${step}: ${post.t} after ${previous.t}`);
          }
          run.push({ t: post.t, id: post.requestId });
          runPosts.set(post.requestId, { t: post.t, skipped: false });
        }
      } else if (choice < 0.55 && !running) {
        sender.request(Math.floor(random() * 50) * 1000);
      } else if (choice < 0.85) {
        const flight = outstanding()[0];
        if (flight !== undefined) {
          time.now += random() * 20;
          const wasSkipped = random() < 0.25;
          if (wasSkipped) {
            const record = runPosts.get(flight.requestId);
            if (record !== undefined) record.skipped = true;
          }
          sender.answer(
            wasSkipped ? skipped(flight.requestId, flight.t) : ready(flight.requestId, flight.t),
          );
          answered.add(flight.requestId);
        }
      } else if (choice < 0.92) {
        driver.restart(linearClock(Math.floor(random() * 100) * 1_000_000));
        running = true;
        run = [];
      } else if (choice < 0.96) {
        running = false;
      } else {
        driver.planPosted();
      }
      if (outstanding().length > 1)
        failures.push(`seed ${seed} step ${step}: more than one in flight`);
    }
    return { failures, runPostCount };
  };

  it('keeps at most one render in flight and never posts an earlier time within a run: 2 000 steps, 20 seeds', () => {
    const failures: string[] = [];
    let runPosts = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const result = walk(seed);
      failures.push(...result.failures);
      runPosts += result.runPostCount;
    }

    expect(failures).toEqual([]);
    expect(runPosts).toBeGreaterThan(1_000);
  });
});

describe("the engine's answers and the request IDs (RQ8, RQ10)", () => {
  it('ignores an answer carrying an ID the app took for itself: no counter moves and the slot stays taken', () => {
    const { posts, time, driver, sender, takeForeignId } = senderAt();
    driver.restart(linearClock());
    time.now = 100;
    sender.frame(100);
    const foreign = takeForeignId();
    const before = driver.counters();

    const taken = sender.answer(ready(foreign, 5));
    time.now = 116;
    const tick = sender.frame(116);

    expect(taken).toBe(false);
    expect(driver.counters()).toEqual({
      ...before,
      ticks: before.ticks + 1,
      waits: before.waits + 1,
    });
    expect(tick).toEqual({ action: 'wait' });
    expect(posts).toHaveLength(1);
  });

  it('gives every posted render an ID from one call of the sink, and posts no ID twice', () => {
    const { posts, taken, time, driver, sender } = senderAt();
    driver.restart(linearClock());
    for (let index = 0; index < 20; index += 1) {
      time.now = 16 * index;
      sender.frame(time.now);
      sender.request(index * 1000);
      const flight = posts[posts.length - 1]!;
      sender.answer(
        index % 3 === 0 ? skipped(flight.requestId, flight.t) : ready(flight.requestId, flight.t),
      );
    }
    const ids = posts.map(({ requestId }) => requestId);

    expect(ids.length).toBeGreaterThan(10);
    expect(ids).toEqual(taken);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
