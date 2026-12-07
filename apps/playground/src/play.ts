import type { Micros } from '@moviemaker/core';

/** One frame of Play: 30 frames per second, rounded down to whole microseconds. */
export const PLAY_STEP_US: Micros = 33_333;

/** The time Play renders after `t`, or `undefined` once the movie has ended. */
export function nextPlayTime(t: Micros, duration: Micros): Micros | undefined {
  const next = t + PLAY_STEP_US;
  return next < duration ? next : undefined;
}

/** Where Play starts at time `t`, and whether it posts a render: not while the render at `t` is still unanswered. */
export function startPlayAt(
  t: Micros,
  duration: Micros,
  answeredT: Micros | undefined,
): { readonly from: Micros; readonly post: boolean } {
  if (answeredT !== t) return { from: t, post: false };
  return { from: nextPlayTime(t, duration) === undefined ? 0 : t, post: true };
}
