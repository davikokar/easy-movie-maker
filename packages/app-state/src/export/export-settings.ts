import type { FrameRate, Micros } from '@moviemaker/core';

/** What `start` takes and stage 5.4's presets carry. Plain data. */
export interface ExportSettings {
  readonly container: 'mp4';
  /** The size limit, given landscape: even positive safe integers, width ≥ height. Turned for a project
   *  taller than wide; the movie gets the largest even size of the project's proportions inside it. */
  readonly box: { readonly width: number; readonly height: number };
  readonly frameRate: FrameRate;
  readonly video: {
    readonly codec: 'h264';
    readonly codecString: string;
    readonly bitrate: number;
  };
  /** Used only when the plan has sound (Q5.115 (a)); 48 kHz stereo. */
  readonly audio: { readonly codec: 'aac'; readonly codecString: string; readonly bitrate: number };
}

export const EXPORT_SETTINGS_1080P: ExportSettings = {
  container: 'mp4',
  box: { width: 1920, height: 1080 },
  frameRate: { num: 30, den: 1 },
  video: { codec: 'h264', codecString: 'avc1.640028', bitrate: 8_000_000 },
  audio: { codec: 'aac', codecString: 'mp4a.40.2', bitrate: 192_000 },
};

const MIX_SAMPLE_RATE = 48_000n;
const MICROS_PER_SECOND = 1_000_000n;

/** SZ2: one side is the (turned) box's; the other is the exact value rounded to the nearest even
 *  number, at least 2, never above the box. */
export function exportSize(
  aspect: { readonly w: number; readonly h: number },
  box: { readonly width: number; readonly height: number },
): { readonly width: number; readonly height: number } {
  const turned = aspect.h > aspect.w;
  const boxWidth = turned ? box.height : box.width;
  const boxHeight = turned ? box.width : box.height;
  const w = BigInt(aspect.w);
  const h = BigInt(aspect.h);

  if (w * BigInt(boxHeight) >= h * BigInt(boxWidth)) {
    return { width: boxWidth, height: nearestEven(BigInt(boxWidth) * h, w, boxHeight) };
  }
  return { width: nearestEven(BigInt(boxHeight) * w, h, boxWidth), height: boxHeight };
}

// The even number nearest to numerator / denominator, a tie going up: round(x / 2) × 2.
function nearestEven(numerator: bigint, denominator: bigint, ceiling: number): number {
  const half = (numerator + denominator) / (2n * denominator);
  return Math.min(ceiling, Math.max(2, Number(half) * 2));
}

/** SZ3: the smallest `n` with `frameTime(n) ≥ duration`, at least 1. */
export function exportFrameCount(duration: Micros, rate: FrameRate): number {
  // frameTime(n) = floor((2 n 10^6 den + num) / (2 num)) is at least `duration` exactly when
  // n ≥ num (2 duration − 1) / (2 10^6 den).
  const num = BigInt(rate.num);
  const divisor = 2n * MICROS_PER_SECOND * BigInt(rate.den);
  const needed = num * (2n * BigInt(duration) - 1n);
  const count = needed <= 0n ? 0n : (needed + divisor - 1n) / divisor;
  return Number(count > 1n ? count : 1n);
}

/** SZ5: `ceil(duration × 48 000 / 1 000 000)` stereo frames of sound. */
export function exportSoundFrames(duration: Micros): number {
  const scaled = BigInt(duration) * MIX_SAMPLE_RATE;
  return Number((scaled + MICROS_PER_SECOND - 1n) / MICROS_PER_SECOND);
}
