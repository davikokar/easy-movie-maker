import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPreviewClock, mixFrameAt } from './index';
import type {
  MixPreviewAnchor,
  PreviewClock,
  PreviewClockContext,
  PreviewClockFallback,
  PreviewClockReading,
} from './index';

// The clock runs against a fake context whose timestamp, state, and latencies the test sets, a fake
// host whose anchors the test sets, and a fake `now`. Every expectation is computed in the test.

const RATE = 48_000;
// With the default pair {contextTime 0.5, performanceTime 1000} the frame heard at instant m ms is
// 24 000 + 48 × (m − 1000), exact in binary, and a start anchor at (0, 24 000) maps it to 1 000 × (m − 1000) µs.
const FIRST_CONTEXT_FRAME = 24_000;
const LONG = 10_000_000;

function startAnchor(position: number, contextFrame: number, epoch = 1): MixPreviewAnchor {
  return { epoch, position, contextFrame, reason: 'start' };
}

function jumpAnchor(position: number, contextFrame: number, epoch = 1): MixPreviewAnchor {
  return { epoch, position, contextFrame, reason: 'jump' };
}

/** The time of output frame `frame`, rounded down: frame × 125 / 6 µs. */
function microsOfFrame(frame: number): number {
  return Number((BigInt(frame) * 125n) / 6n);
}

interface FakeContext extends PreviewClockContext {
  state: AudioContextState;
  baseLatency: number;
  outputLatency: number;
  timestamp: AudioTimestamp;
  timestampCalls: number;
  /** Answers a pair taken at the current instant, as a running context does. */
  live: boolean;
}

interface FakeHost {
  list: readonly MixPreviewAnchor[];
  anchorsCalls: number;
  anchors(): readonly MixPreviewAnchor[];
}

interface Rig {
  clock: PreviewClock;
  context: FakeContext;
  host: FakeHost;
  time: { ms: number };
}

function createRig(
  options: { holdLimitMs?: number; anchors?: readonly MixPreviewAnchor[] } = {},
): Rig {
  const time = { ms: 1000 };
  const context: FakeContext = {
    state: 'running',
    sampleRate: RATE,
    baseLatency: 0.01,
    outputLatency: 0.048,
    timestamp: { contextTime: 0.5, performanceTime: 1000 },
    timestampCalls: 0,
    live: false,
    getOutputTimestamp() {
      this.timestampCalls += 1;
      if (this.live)
        return { contextTime: 0.5 + (time.ms - 1000) / 1000, performanceTime: time.ms };
      return { ...this.timestamp };
    },
  };
  const host: FakeHost = {
    list: options.anchors ?? [startAnchor(0, FIRST_CONTEXT_FRAME)],
    anchorsCalls: 0,
    anchors() {
      this.anchorsCalls += 1;
      return this.list;
    },
  };
  const clock = createPreviewClock({
    audio: { context, host },
    now: () => time.ms,
    holdLimitMs: options.holdLimitMs,
  });
  return { clock, context, host, time };
}

/** A rig whose clock has started a run from `from` at instant 1000. */
function startedRig(
  options: { holdLimitMs?: number; anchors?: readonly MixPreviewAnchor[] } = {},
  from = 0,
  duration = LONG,
): Rig {
  const rig = createRig(options);
  rig.clock.start(from, duration);
  return rig;
}

function hear(rig: Rig, contextTime: number): void {
  rig.context.timestamp = { contextTime, performanceTime: rig.time.ms };
}

/** Moves now to `ms` and reads the clock at it. */
function readAt(rig: Rig, ms: number): PreviewClockReading {
  rig.time.ms = ms;
  return rig.clock.read();
}

function reading(t: number, state: PreviewClockReading['state'], mode = 'audio'): unknown {
  return { t, state, mode };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('mixFrameAt', () => {
  it.each([
    ['0 µs is frame 0', 0, 0],
    ['1 µs is after frame 0, so frame 1', 1, 1],
    ['125 µs is exactly frame 6', 125, 6],
    ['124 µs is 5.952 frames, so frame 6', 124, 6],
    ['126 µs is 6.048 frames, so frame 7', 126, 7],
    ['20 833 µs is 999.984 frames, so frame 1 000', 20_833, 1000],
    ['20 834 µs is 1 000.032 frames, so frame 1 001', 20_834, 1001],
    ['1 s is frame 48 000', 1_000_000, 48_000],
  ])('rounds up to the first frame at or after the time: %s', (_label, time, frame) => {
    expect(mixFrameAt(time)).toBe(frame);
  });

  it.each([
    ['a negative time', -1],
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['beyond the safe integers', 2 ** 53],
  ])('refuses %s with a RangeError', (_label, time) => {
    expect(() => mixFrameAt(time)).toThrow(RangeError);
  });
});

describe('createPreviewClock options', () => {
  it.each([
    ['below the range', 99],
    ['above the range', 10_001],
    ['a fraction', 150.5],
    ['NaN', Number.NaN],
    ['infinite', Number.POSITIVE_INFINITY],
  ])('refuses a hold limit %s with a RangeError (CT3)', (_label, holdLimitMs) => {
    expect(() => createPreviewClock({ holdLimitMs })).toThrow(RangeError);
  });

  it.each([100, 2_000, 10_000])('accepts a hold limit of %s ms (CT3)', (holdLimitMs) => {
    expect(() => createPreviewClock({ holdLimitMs })).not.toThrow();
  });

  it.each([
    ['from below 0', -1, 10],
    ['a fractional from', 1.5, 10],
    ['from after duration', 11, 10],
    ['a fractional duration', 0, 10.5],
    ['an unsafe duration', 0, 2 ** 53],
  ])('refuses start with %s with a RangeError (CT3)', (_label, from, duration) => {
    const clock = createPreviewClock();

    expect(() => clock.start(from, duration)).toThrow(RangeError);
  });

  it('leaves the clock paused when start is refused for its from (CK9, CT3)', () => {
    const clock = createPreviewClock({ now: () => 0 });

    expect(() => clock.start(-1, 10)).toThrow(RangeError);

    expect(clock.read()).toEqual({ t: 0, state: 'paused', mode: 'system' });
  });
});

describe('the clock without audio', () => {
  it('is in system mode from the start and says so before and after a run (CK1)', () => {
    const clock = createPreviewClock({ now: () => 0 });

    const before = clock.stats().mode;
    clock.start(0, LONG);

    expect([before, clock.stats().mode, clock.read().mode]).toEqual(['system', 'system', 'system']);
  });

  it('runs on now alone: from + the elapsed µs, exact to the µs (CK7)', () => {
    const time = { ms: 5_000 };
    const clock = createPreviewClock({ now: () => time.ms });
    clock.start(1_000_000, LONG);

    const at = [5_000, 5_016, 5_016.5, 5_033.25, 6_000.5].map((ms) => clock.read(ms).t);

    expect(at).toEqual([1_000_000, 1_016_000, 1_016_500, 1_033_250, 2_000_500]);
  });

  it('reads running, and the default instant is now (CK7)', () => {
    const time = { ms: 100 };
    const clock = createPreviewClock({ now: () => time.ms });
    clock.start(0, LONG);
    time.ms = 350;

    expect(clock.read()).toEqual(reading(250_000, 'running', 'system'));
  });

  it('clamps to the duration and reads ended, and stays ended (CK6)', () => {
    const time = { ms: 0 };
    const clock = createPreviewClock({ now: () => time.ms });
    clock.start(0, 100_000);

    const readings = [99, 100, 150, 100_000].map((ms) => clock.read(ms));

    expect(readings).toEqual([
      reading(99_000, 'running', 'system'),
      reading(100_000, 'ended', 'system'),
      reading(100_000, 'ended', 'system'),
      reading(100_000, 'ended', 'system'),
    ]);
  });

  it('is ended at once when the run has no length (CK6)', () => {
    const clock = createPreviewClock({ now: () => 0 });
    clock.start(500, 500);

    expect(clock.read(10)).toEqual(reading(500, 'ended', 'system'));
  });

  it('never reads below from, whatever the instant (CK7)', () => {
    const clock = createPreviewClock({ now: () => 1_000 });
    clock.start(2_000_000, LONG);
    clock.read(1_500);

    expect(clock.read(0).t).toBe(2_000_000);
  });

  it('never reads below an earlier reading at an equal or later instant, and an earlier instant is computed afresh (CK5)', () => {
    const clock = createPreviewClock({ now: () => 0 });
    clock.start(0, LONG);

    const t = [clock.read(100).t, clock.read(50).t, clock.read(100).t, clock.read(120).t];

    expect(t).toEqual([100_000, 50_000, 100_000, 120_000]);
  });
});

describe('the clock reads the context (CK2)', () => {
  it('maps the heard frame through the start anchor: 1 000 µs per ms after the anchor (CK4)', () => {
    const rig = startedRig();

    const t = [1_000, 1_010, 1_250].map((ms) => rig.clock.read(ms).t);

    expect(t).toEqual([0, 10_000, 250_000]);
  });

  it('is in audio mode and running while it follows the context (CK1)', () => {
    const rig = startedRig();

    expect(rig.clock.read(1_100)).toEqual(reading(100_000, 'running'));
    expect(rig.clock.stats().mode).toBe('audio');
  });

  it('answers for an instant ahead of now: the guard is on the pair, not on the instant (CK2)', () => {
    const rig = startedRig();

    expect(rig.clock.read(1_300).t).toBe(300_000);
  });

  it('uses a pair exactly 50 ms old and refuses one 50.5 ms old (CK2)', () => {
    const rig = startedRig();
    rig.time.ms = 1_050;
    const usable = rig.clock.read(1_050);
    rig.time.ms = 1_050.5;
    const stale = rig.clock.read(1_050.5);

    expect(usable).toEqual(reading(50_000, 'running'));
    expect(stale).toEqual(reading(50_000, 'holding'));
  });

  it('uses a pair from the future, an age below 0 (CK2, G1)', () => {
    const rig = startedRig();
    rig.context.timestamp = { contextTime: 0.53125, performanceTime: 1_005 };

    const t = rig.clock.read(1_000).t;

    // 25 500 − 5 ms × 48 frames = 25 260 frames, 1 260 after the anchor's.
    expect(t).toBe(microsOfFrame(1_260));
  });

  it('holds on a pair with a context time of 0, as a context gives at its start (CK2, FB1)', () => {
    const rig = startedRig();
    rig.context.timestamp = { contextTime: 0, performanceTime: 0 };

    expect(rig.clock.read(1_000)).toEqual(reading(0, 'holding'));
  });

  it('holds on a context time of 0 even when its performance time is current (CK2, FB1)', () => {
    const rig = startedRig({ anchors: [startAnchor(0, 0)] });
    rig.context.timestamp = { contextTime: 0, performanceTime: 1_000 };

    expect(rig.clock.read(1_100)).toEqual(reading(0, 'holding'));
  });

  it('bounds the age from above only: a pair 100 ms in the future is used (CK2)', () => {
    const rig = startedRig();
    rig.context.timestamp = { contextTime: 0.5, performanceTime: 1_100 };

    expect(rig.clock.read(1_100)).toEqual(reading(0, 'running'));
    expect(rig.clock.read(1_150)).toEqual(reading(50_000, 'running'));
  });

  it.each([
    ['a context time of NaN', { contextTime: Number.NaN, performanceTime: 1_000 }],
    ['an infinite performance time', { contextTime: 0.5, performanceTime: Infinity }],
    ['no context time', { performanceTime: 1_000 }],
    ['no performance time', { contextTime: 0.5 }],
    ['a negative context time', { contextTime: -0.5, performanceTime: 1_000 }],
  ])('holds on a pair with %s (CK2, FB1)', (_label, timestamp: AudioTimestamp) => {
    const rig = startedRig();
    rig.context.timestamp = timestamp;

    expect(rig.clock.read(1_000)).toEqual(reading(0, 'holding'));
  });

  it('floors the time to whole µs: frame 1 is 20 µs, not 21 (CK4)', () => {
    const rig = startedRig({ anchors: [startAnchor(1, FIRST_CONTEXT_FRAME)] }, 1);

    expect(rig.clock.read(1_000).t).toBe(20);
  });

  it('reads the context once and the anchors once per read, and no timer is set (CK10)', () => {
    vi.useFakeTimers();
    const rig = startedRig();

    for (let n = 0; n < 1_000; n += 1) rig.clock.read(1_000 + n);

    expect([rig.context.timestampCalls, rig.host.anchorsCalls, vi.getTimerCount()]).toEqual([
      1_000, 1_000, 0,
    ]);
  });

  it('does not change t when the latencies change, and records them (CK3)', () => {
    const rig = startedRig();
    const before = rig.clock.read(1_100).t;
    rig.context.outputLatency = 0.5;
    rig.context.baseLatency = 0.1;

    const after = rig.clock.read(1_100);
    const stats = rig.clock.stats();

    expect([before, after.t]).toEqual([100_000, 100_000]);
    expect([stats.baseLatency, stats.outputLatency]).toEqual([0.1, 0.5]);
  });

  it('records the last pair read and nothing before the first read (CK3)', () => {
    const rig = startedRig();
    const before = rig.clock.stats();
    rig.clock.read(1_000);
    rig.context.timestamp = { contextTime: 0.75, performanceTime: 1_000 };
    rig.clock.read(1_000);

    expect([before.lastOutputTimestamp, before.baseLatency, before.outputLatency]).toEqual([
      null,
      null,
      null,
    ]);
    expect(rig.clock.stats().lastOutputTimestamp).toEqual({
      contextTime: 0.75,
      performanceTime: 1_000,
    });
  });
});

describe('the anchors (CK4, CK8)', () => {
  it('holds at from until the heard frame reaches the start anchor (CK4, FB1)', () => {
    const rig = startedRig();

    const readings = [900, 999].map((ms) => rig.clock.read(ms));

    expect(readings).toEqual([reading(0, 'holding'), reading(0, 'holding')]);
  });

  it('holds at from while the host has no anchor yet (CK4, FB1)', () => {
    const rig = startedRig({ anchors: [] });

    expect(rig.clock.read(1_100)).toEqual(reading(0, 'holding'));
  });

  it('maps through the latest anchor heard, not the first (CK4)', () => {
    // A jump of 30 ms: position 1 440 is at context frame 24 000 + 1 440 + 1 440 = 26 880 (instant 1 060).
    const rig = startedRig({
      anchors: [startAnchor(0, FIRST_CONTEXT_FRAME), jumpAnchor(1_440, 26_880)],
    });

    const t = [1_060, 1_080, 1_100].map((ms) => rig.clock.read(ms).t);

    expect(t).toEqual([microsOfFrame(1_440), microsOfFrame(2_400), microsOfFrame(3_360)]);
  });

  it('holds through the gap of a jump and resumes, never going backwards, as CK4 computes (CK4, CK5, G3)', () => {
    // The start anchor (0, 24 000); a jump of 960 frames (20 ms) after 480 frames: (480, 25 440).
    const rig = startedRig({
      anchors: [startAnchor(0, FIRST_CONTEXT_FRAME), jumpAnchor(480, 25_440)],
    });
    const expectedAt = (ms: number): number => {
      if (ms <= 1_010) return 1_000 * (ms - 1_000);
      if (ms <= 1_030) return 10_000;
      return 10_000 + 1_000 * (ms - 1_030);
    };
    const instants = Array.from({ length: 61 }, (_, n) => 1_000 + n);

    const ascending = instants.map((ms) => rig.clock.read(ms).t);

    expect(ascending).toEqual(instants.map(expectedAt));
    expect(ascending.filter((t, n) => n > 0 && t < ascending[n - 1]!)).toEqual([]);
  });

  it('caps at the next anchor without the monotonic floor: reads at falling instants show the gap (CK4)', () => {
    const rig = startedRig({
      anchors: [startAnchor(0, FIRST_CONTEXT_FRAME), jumpAnchor(480, 25_440)],
    });
    rig.clock.read(1_100);

    // Each of these is an earlier instant than the first read, so the floor does not apply.
    const inGap = [1_030, 1_020, 1_010, 1_000].map((ms) => rig.clock.read(ms).t);

    expect(inGap).toEqual([10_000, 10_000, 10_000, 0]);
  });

  it('maps through a second start anchor after a pause and a play within one epoch (CK4, G8)', () => {
    // Paused at position 4 800 for 200 ms: the second anchor is (4 800, 24 000 + 4 800 + 9 600).
    const rig = startedRig({
      anchors: [startAnchor(0, FIRST_CONTEXT_FRAME), startAnchor(4_800, 38_400)],
    });

    const t = [1_050, 1_100, 1_200, 1_300, 1_350].map((ms) => rig.clock.read(ms).t);

    expect(t).toEqual([50_000, 100_000, 100_000, 100_000, 150_000]);
  });

  it('starts from the seek frame of a time between two frames, and t is not below from (CK8, CK4)', () => {
    // 1 000 001 µs is after frame 48 000, so the seek frame is 48 001.
    const rig = startedRig({ anchors: [startAnchor(48_001, FIRST_CONTEXT_FRAME)] }, 1_000_001);

    const reading0 = rig.clock.read(1_000);

    expect(reading0).toEqual(reading(microsOfFrame(48_001), 'running'));
    expect(reading0.t).toBeGreaterThanOrEqual(1_000_001);
  });

  it.each([
    ['another seek: a start anchor at another frame', [startAnchor(6_000, FIRST_CONTEXT_FRAME)]],
    ['a list whose first anchor is a jump', [jumpAnchor(0, FIRST_CONTEXT_FRAME)]],
    [
      'the rollover: a later epoch whose first anchor is elsewhere',
      [startAnchor(1_073_741_824, FIRST_CONTEXT_FRAME, 2)],
    ],
  ])('ignores the list of %s, and holds (CK8)', (_label, anchors) => {
    const rig = startedRig({ anchors });

    expect(rig.clock.read(1_100)).toEqual(reading(0, 'holding'));
  });

  it("takes the list once it is the seek frame's: the host replaces its array (CK8)", () => {
    const rig = startedRig({ anchors: [startAnchor(6_000, FIRST_CONTEXT_FRAME)] });
    const stale = rig.clock.read(1_100);
    rig.host.list = [startAnchor(0, FIRST_CONTEXT_FRAME)];

    expect([stale.state, rig.clock.read(1_100)]).toEqual(['holding', reading(100_000, 'running')]);
  });

  it('counts the anchors it has mapped through, one per anchor (CK4)', () => {
    const rig = startedRig({
      anchors: [startAnchor(0, FIRST_CONTEXT_FRAME), jumpAnchor(480, 25_440)],
    });

    const counts = [1_000, 1_005, 1_010, 1_050, 1_060].map((ms) => {
      rig.clock.read(ms);
      return rig.clock.stats().anchorsUsed;
    });

    expect(counts).toEqual([1, 1, 1, 2, 2]);
  });
});

describe('a context that starts as Chrome gave it (CT3, G1)', () => {
  it('holds through zero and stale pairs, uses a negative age, and never decreases', () => {
    const rig = startedRig();
    const readings: PreviewClockReading[] = [];
    const step = (ms: number, timestamp: AudioTimestamp): void => {
      rig.time.ms = ms;
      rig.context.timestamp = timestamp;
      readings.push(rig.clock.read());
    };

    // zero pair; a stale pair whose context time, if trusted, would put t seconds ahead
    step(1_100, { contextTime: 0, performanceTime: 0 });
    step(1_200, { contextTime: 0.75, performanceTime: -3_000 });
    // running: frame 24 000 (position 0), then +750 frames
    step(1_300, { contextTime: 0.5, performanceTime: 1_300 });
    step(1_316, { contextTime: 0.515625, performanceTime: 1_316 });
    // the context time steps back by 3/1 024 s (141 frames)
    step(1_332, { contextTime: 0.5126953125, performanceTime: 1_332 });
    // a pair 5 ms in the future: 25 500 − 240 = 25 260 frames
    step(1_340, { contextTime: 0.53125, performanceTime: 1_345 });

    expect(readings).toEqual([
      reading(0, 'holding'),
      reading(0, 'holding'),
      reading(0, 'running'),
      reading(microsOfFrame(750), 'running'),
      reading(microsOfFrame(750), 'running'),
      reading(microsOfFrame(1_260), 'running'),
    ]);
  });
});

describe('monotonic (CK5)', () => {
  // After the step back the pair {7/16 s, 1000} puts the heard frame at 21 000 + 48 × (m − 1000).
  it('does not go below an earlier reading at the same instant when the heard frame steps back', () => {
    const rig = startedRig();
    const first = rig.clock.read(1_100).t;
    rig.context.timestamp = { contextTime: 0.4375, performanceTime: 1_000 };

    const again = rig.clock.read(1_100).t;

    expect([first, again]).toEqual([100_000, 100_000]);
  });

  it('does not go below an earlier reading at a later instant, and moves on once the heard time passes it', () => {
    const rig = startedRig();
    rig.clock.read(1_100);
    rig.context.timestamp = { contextTime: 0.4375, performanceTime: 1_000 };

    // Raw: 57 500 µs, then 237 500 µs.
    const t = [rig.clock.read(1_120).t, rig.clock.read(1_300).t];

    expect(t).toEqual([100_000, 237_500]);
  });

  it('computes a reading at an earlier instant afresh, and does not move the floor', () => {
    const rig = startedRig();

    const t = [1_100, 1_050, 1_100, 1_000, 1_200].map((ms) => rig.clock.read(ms).t);

    expect(t).toEqual([100_000, 50_000, 100_000, 0, 200_000]);
  });
});

describe('ended (CK6)', () => {
  it('clamps to the duration, reads ended, and stays ended with a context that stops', () => {
    const rig = startedRig({}, 0, 100_000);

    const readings = [1_010, 1_100, 1_200].map((ms) => rig.clock.read(ms));
    rig.context.state = 'suspended';
    const afterStop = rig.clock.read(1_300);

    expect(readings).toEqual([
      reading(10_000, 'running'),
      reading(100_000, 'ended'),
      reading(100_000, 'ended'),
    ]);
    expect(afterStop).toEqual(reading(100_000, 'ended'));
  });

  it('runs again after a start (CK6, CK9)', () => {
    const rig = startedRig({}, 0, 100_000);
    rig.clock.read(1_200);

    rig.clock.start(0, 100_000);

    expect(rig.clock.read(1_010)).toEqual(reading(10_000, 'running'));
  });

  it('reads a time before the end afresh at an earlier instant after the end was read (CK6, G10)', () => {
    const rig = startedRig({}, 0, 100_000);

    expect(rig.clock.read(1_200)).toEqual(reading(100_000, 'ended'));

    expect(rig.clock.read(1_050)).toEqual(reading(50_000, 'running'));
  });
});

describe('stop and start (CK9)', () => {
  it('stop returns the time read now, and the clock reads paused at it until the next start', () => {
    const rig = startedRig();
    rig.time.ms = 1_250;
    hear(rig, 0.75);

    const stopped = rig.clock.stop();

    rig.time.ms = 9_000;
    expect([stopped, rig.clock.read(), rig.clock.read(2_000)]).toEqual([
      250_000,
      reading(250_000, 'paused'),
      reading(250_000, 'paused'),
    ]);
  });

  it('stop in system mode ends at the time due', () => {
    const time = { ms: 0 };
    const clock = createPreviewClock({ now: () => time.ms });
    clock.start(500_000, LONG);
    time.ms = 40;

    expect([clock.stop(), clock.read()]).toEqual([540_000, reading(540_000, 'paused', 'system')]);
  });

  it('stop before any run returns 0 and reads paused', () => {
    const rig = createRig();

    expect([rig.clock.stop(), rig.clock.read()]).toEqual([0, reading(0, 'paused')]);
  });

  it('stop twice returns the same time', () => {
    const rig = startedRig();
    rig.clock.read(1_100);
    const first = rig.clock.stop();

    expect(rig.clock.stop()).toBe(first);
  });

  it('a start on a running clock begins a new run: the floor, the hold, and the count begin again', () => {
    const rig = startedRig();
    rig.clock.read(1_500);

    rig.clock.start(100_000, LONG);
    const anchorsAtStart = rig.clock.stats().anchorsUsed;
    rig.host.list = [startAnchor(mixFrameAt(100_000), FIRST_CONTEXT_FRAME)];

    expect(rig.clock.read(1_000)).toEqual(reading(100_000, 'running'));
    expect([anchorsAtStart, rig.clock.stats().anchorsUsed]).toEqual([0, 1]);
  });
});

describe('holding (FB1)', () => {
  it.each(['suspended', 'closed', 'interrupted'])(
    'holds while the context is %s, reading nothing of it',
    (state) => {
      const rig = startedRig();
      rig.context.state = state as AudioContextState;

      expect(rig.clock.read(1_100)).toEqual(reading(0, 'holding'));
      expect(rig.context.timestampCalls).toBe(0);
    },
  );

  it('holds at the last t when the context stops mid-run, without extrapolating, and resumes (CK5)', () => {
    const rig = startedRig();
    rig.clock.read(1_100);
    rig.time.ms = 1_110;
    rig.context.state = 'suspended';

    const held = [rig.clock.read(1_500), rig.clock.read(1_900)];
    rig.context.state = 'running';
    hear(rig, 0.5);
    // The new pair {0.5, 1110} at instant 1400: frame 24 000 + 290 × 48, position 13 920.
    const resumed = rig.clock.read(1_400);

    expect(held).toEqual([reading(100_000, 'holding'), reading(100_000, 'holding')]);
    expect(resumed).toEqual(reading(290_000, 'running'));
  });

  it('holds on a stale pair at the last t (CK2)', () => {
    const rig = startedRig();
    rig.clock.read(1_100);
    rig.time.ms = 1_300;

    expect(rig.clock.read(1_300)).toEqual(reading(100_000, 'holding'));
  });
});

describe('falling back (FB2, FB3)', () => {
  const reasons: [PreviewClockFallback, (rig: Rig) => void][] = [
    ['context-not-running', (rig) => void (rig.context.state = 'suspended')],
    [
      'output-stalled',
      (rig) => void (rig.context.timestamp = { contextTime: 0.5, performanceTime: -5_000 }),
    ],
    ['no-anchor', (rig) => void ((rig.host.list = []), (rig.context.live = true))],
  ];

  it.each(reasons)(
    'falls at exactly the hold limit with t continuous, for %s (FB2)',
    (reason, stall) => {
      const rig = startedRig();
      rig.clock.read(1_100);
      rig.time.ms = 1_110;
      stall(rig);
      rig.clock.read();

      const holding = readAt(rig, 1_110 + 1_999);
      const fallen = readAt(rig, 1_110 + 2_000);
      const later = readAt(rig, 1_110 + 2_500);

      expect(holding).toEqual(reading(100_000, 'holding'));
      expect(fallen).toEqual(reading(100_000, 'running', 'system'));
      expect(later).toEqual(reading(600_000, 'running', 'system'));
      expect(rig.clock.stats()).toMatchObject({
        mode: 'system',
        fallbacks: 1,
        lastFallback: reason,
      });
    },
  );

  it('counts the hold from the start, so a first read long after it falls at the limit (FB2)', () => {
    const rig = startedRig();
    rig.context.state = 'suspended';

    expect(readAt(rig, 3_500)).toEqual(reading(500_000, 'running', 'system'));
  });

  it('falls from from when nothing was ever heard, with t continuous (FB2)', () => {
    const rig = startedRig({ anchors: [] }, 3_000_000);

    const readings = [1_000 + 1_999, 1_000 + 2_000, 1_000 + 2_250].map((ms) => readAt(rig, ms));

    expect(readings).toEqual([
      reading(3_000_000, 'holding'),
      reading(3_000_000, 'running', 'system'),
      reading(3_250_000, 'running', 'system'),
    ]);
  });

  it.each([
    [100, 100],
    [500, 500],
    [10_000, 10_000],
  ])('falls after the configured hold limit of %s ms (FB2)', (holdLimitMs, after) => {
    const rig = startedRig({ holdLimitMs, anchors: [] });

    const modes = [after - 1, after].map((ms) => readAt(rig, 1_000 + ms).mode);

    expect(modes).toEqual(['audio', 'system']);
  });

  it('falls after 2 000 ms by default (FB2)', () => {
    const rig = startedRig({ anchors: [] });

    const modes = [1_000 + 1_999, 1_000 + 2_000].map((ms) => readAt(rig, ms).mode);

    expect(modes).toEqual(['audio', 'system']);
  });

  it('does not fall when the holding is broken by a good read (FB2)', () => {
    const rig = startedRig();
    rig.context.state = 'suspended';
    readAt(rig, 1_000);
    readAt(rig, 2_500);
    rig.context.state = 'running';
    rig.time.ms = 2_600;
    hear(rig, 0.5);
    rig.clock.read();
    rig.context.state = 'suspended';

    const readings = [readAt(rig, 2_700), readAt(rig, 4_600)];

    expect(readings.map((r) => r.mode)).toEqual(['audio', 'audio']);
    expect(rig.clock.stats().fallbacks).toBe(0);
  });

  it('stays in system mode when the context runs again, reading nothing of it (FB3, CK7)', () => {
    const rig = startedRig({ anchors: [] });
    readAt(rig, 3_000);
    const callsAtFall = rig.context.timestampCalls;
    rig.host.list = [startAnchor(0, FIRST_CONTEXT_FRAME)];
    rig.time.ms = 3_100;
    hear(rig, 0.5);

    const after = rig.clock.read();

    expect(after).toEqual(reading(100_000, 'running', 'system'));
    expect(rig.context.timestampCalls).toBe(callsAtFall);
  });

  it('tries audio again at the next start, and counts each fall (CK1, FB3)', () => {
    const rig = startedRig({ anchors: [] });
    readAt(rig, 3_000);

    rig.clock.start(0, LONG);
    rig.host.list = [startAnchor(0, FIRST_CONTEXT_FRAME)];
    hear(rig, 0.5);
    const reread = rig.clock.read(3_100);
    rig.host.list = [];
    readAt(rig, 5_000);
    const fell = readAt(rig, 7_000);

    expect([reread.mode, fell.mode, rig.clock.stats().fallbacks]).toEqual(['audio', 'system', 2]);
  });
});
