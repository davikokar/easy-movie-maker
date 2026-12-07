import { describe, expect, it } from 'vitest';

import { PLAY_STEP_US, nextPlayTime, startPlayAt } from './play';

const timesOf = (duration: number): number[] => {
  const times = [0];
  for (
    let next = nextPlayTime(0, duration);
    next !== undefined;
    next = nextPlayTime(next, duration)
  ) {
    times.push(next);
  }
  return times;
};

describe('Play', () => {
  it('steps 33 333 µs per frame', () => {
    expect(PLAY_STEP_US).toBe(33_333);
    expect(nextPlayTime(0, 1_000_000)).toBe(33_333);
    expect(nextPlayTime(33_333, 1_000_000)).toBe(66_666);
  });

  it.each([
    ['5 502 000 µs', 5_502_000, 166],
    ['exactly 3 frames', 99_999, 3],
    ['one µs more than 3 frames', 100_000, 4],
    ['less than a frame', 20_000, 1],
    ['an empty movie', 0, 1],
  ])(
    'renders ceil(duration / step) frames for %s, every time before the end',
    (_label, duration, count) => {
      const times = timesOf(duration);

      expect(times).toHaveLength(count);
      expect(times.every((time) => time === 0 || time < duration)).toBe(true);
      expect(times.map((time, index) => time - index * PLAY_STEP_US)).toEqual(Array(count).fill(0));
    },
  );

  it('ends at the last frame before the duration', () => {
    expect(nextPlayTime(5_499_978, 5_502_000)).toBeUndefined();
    expect(nextPlayTime(5_466_645, 5_502_000)).toBe(5_499_978);
  });
});

describe('startPlayAt', () => {
  it('posts nothing while the render at t is unanswered, so the answer drives Play', () => {
    expect(startPlayAt(66_666, 1_000_000, 33_333)).toEqual({ from: 66_666, post: false });
    expect(startPlayAt(0, 1_000_000, undefined)).toEqual({ from: 0, post: false });
  });

  it('resumes from the same time once it is answered', () => {
    expect(startPlayAt(66_666, 1_000_000, 66_666)).toEqual({ from: 66_666, post: true });
  });

  it('starts again from 0 once the movie has ended', () => {
    expect(startPlayAt(999_990, 1_000_000, 999_990)).toEqual({ from: 0, post: true });
    expect(startPlayAt(0, 0, 0)).toEqual({ from: 0, post: true });
  });
});
