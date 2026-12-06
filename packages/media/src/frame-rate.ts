import type { FrameRate } from '@moviemaker/core';

const TOLERANCE = 1e-6;

function gcd(a: number, b: number): number {
  let high = a;
  let low = b;
  while (low !== 0) [high, low] = [low, high % low];
  return high;
}

function reduced(num: number, den: number): FrameRate {
  const divisor = gcd(num, den);
  return { num: num / divisor, den: den / divisor };
}

/** An integer rate, else an NTSC rate `n × 1000 / 1001`; anything else, or no rate, gives none. */
export function frameRateOf(measured: number | null): FrameRate | undefined {
  if (measured === null || !Number.isFinite(measured) || measured <= 0) return undefined;

  const whole = Math.round(measured);
  if (whole >= 1 && Math.abs(measured - whole) <= TOLERANCE * measured) {
    return reduced(whole, 1);
  }

  const ntsc = Math.round((measured * 1001) / 1000);
  if (ntsc >= 1 && Math.abs(measured - (ntsc * 1000) / 1001) <= TOLERANCE * measured) {
    return reduced(1000 * ntsc, 1001);
  }
  return undefined;
}
