import { TimingError } from './errors';
import { assertNonNegativeSafeInteger, type Micros } from './micros';

/** A rational frame rate, for example `{ num: 30000, den: 1001 }`. */
export interface FrameRate {
  readonly num: number;
  readonly den: number;
}

function assertPositiveSafeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TimingError(
      'invalid-frame-rate',
      `${label} must be a positive safe integer, got ${value}`,
    );
  }
}

/** Time of export frame `frame`: `n × 1 000 000 × den / num`, exact, rounded half up (R1). */
export function frameTime(frame: number, rate: FrameRate): Micros {
  assertNonNegativeSafeInteger(frame, 'frame');
  assertPositiveSafeInteger(rate.num, 'frame rate num');
  assertPositiveSafeInteger(rate.den, 'frame rate den');

  // The product exceeds 2^53 for long exports, so the division is done in BigInt.
  const numerator = BigInt(frame) * 1_000_000n * BigInt(rate.den);
  const divisor = BigInt(rate.num);
  const micros = (2n * numerator + divisor) / (2n * divisor);

  if (micros > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new TimingError(
      'unsafe-integer',
      `frame time of frame ${frame} exceeds Number.MAX_SAFE_INTEGER`,
    );
  }
  return Number(micros);
}
