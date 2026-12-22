import type { Micros } from '@moviemaker/core';

/** One step of the frame stepper (the decode check's Play button): 30 frames per second, rounded down to whole microseconds. */
export const FRAME_STEP_US: Micros = 33_333;

/** The time the stepper renders after `t`, or `undefined` once the movie has ended. */
export function nextStepTime(t: Micros, duration: Micros): Micros | undefined {
  const next = t + FRAME_STEP_US;
  return next < duration ? next : undefined;
}

/** Where the stepper starts at time `t`, and whether it posts a render: not while the render at `t` is still unanswered. */
export function startStepAt(
  t: Micros,
  duration: Micros,
  answeredT: Micros | undefined,
): { readonly from: Micros; readonly post: boolean } {
  if (answeredT !== t) return { from: t, post: false };
  return { from: nextStepTime(t, duration) === undefined ? 0 : t, post: true };
}
