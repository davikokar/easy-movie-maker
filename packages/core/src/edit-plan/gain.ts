import type { Micros } from '../timing/index';
import type { GainEnvelope, GainRamp, RampShape } from './types';

/** Q1.12: the fade-in and fade-out of music, narration, and embedded audio are linear in amplitude. */
export const FADE_SHAPE: RampShape = 'linear';

/** Q1.12: a crossfade keeps the combined power constant (`sin` in, `cos` out). */
export const CROSSFADE_SHAPE: RampShape = 'equal-power';

function rampGain(ramp: GainRamp, t: Micros): number {
  const into = t - ramp.start;
  if (into <= 0) return ramp.direction === 'in' ? 0 : 1;
  if (into >= ramp.length) return ramp.direction === 'in' ? 1 : 0;
  const p = into / ramp.length;
  if (ramp.shape === 'linear') return ramp.direction === 'in' ? p : 1 - p;
  return ramp.direction === 'in' ? Math.sin((p * Math.PI) / 2) : Math.cos((p * Math.PI) / 2);
}

/** G2: `level` times every ramp's gain at timeline time `t`; the mixer evaluates this same formula. */
export function gainAt(envelope: GainEnvelope, t: Micros): number {
  let gain = envelope.level;
  const ramps = envelope.ramps;
  for (let i = 0; i < ramps.length; i++) gain *= rampGain(ramps[i]!, t);
  return gain;
}
