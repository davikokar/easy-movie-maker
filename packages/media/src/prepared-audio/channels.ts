import { isSupportedSampleRate } from './resampler';

export type StereoResult =
  | { readonly ok: true; readonly left: Float32Array; readonly right: Float32Array }
  | { readonly ok: false; readonly code: 'no-channels' };

/** One channel serves as both (the same array: do not write to it); more than two keep the first two. */
export function toStereo(planes: readonly Float32Array[]): StereoResult {
  const left = planes[0];
  if (left === undefined) return { ok: false, code: 'no-channels' };
  const right = planes[1] ?? left;
  if (right.length !== left.length) throw new RangeError('the channels differ in length');
  return { ok: true, left, right };
}

export type TrackFormatProblem = 'no-channels' | 'rate-unsupported' | 'format-changed';

export interface TrackFormatGuard {
  /** The first accepted chunk fixes the track's rate and channel count; later chunks must match. */
  check(sampleRate: number, channels: number): TrackFormatProblem | undefined;
}

export function createTrackFormatGuard(): TrackFormatGuard {
  let fixed: { readonly sampleRate: number; readonly channels: number } | undefined;
  return {
    check(sampleRate, channels) {
      if (!Number.isInteger(channels) || channels < 1) return 'no-channels';
      if (!isSupportedSampleRate(sampleRate)) return 'rate-unsupported';
      if (fixed === undefined) {
        fixed = { sampleRate, channels };
        return undefined;
      }
      return fixed.sampleRate === sampleRate && fixed.channels === channels
        ? undefined
        : 'format-changed';
    },
  };
}
