import { TimingError } from './errors';

/** Integer microseconds (architecture §5.2). */
export type Micros = number;

/** True for a safe integer that is not negative; `-0` passes (R6). Internal: not exported from the package. */
export function isMicros(value: unknown): boolean {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** Throws unless `isMicros(value)`, with the code that names the first rule broken: integer, safe range, sign. */
export function assertNonNegativeSafeInteger(value: number, label: string): void {
  if (isMicros(value)) return;
  if (!Number.isInteger(value)) {
    throw new TimingError('not-integer', `${label} must be an integer, got ${value}`);
  }
  if (!Number.isSafeInteger(value)) {
    throw new TimingError('unsafe-integer', `${label} exceeds Number.MAX_SAFE_INTEGER: ${value}`);
  }
  if (value < 0) {
    throw new TimingError('negative', `${label} must not be negative, got ${value}`);
  }
}

export function assertWithinSafeRange(value: number, label: string): void {
  if (!(value <= Number.MAX_SAFE_INTEGER)) {
    throw new TimingError('unsafe-integer', `${label} exceeds Number.MAX_SAFE_INTEGER: ${value}`);
  }
}

/** Nearest integer to a non-negative `value`, ties toward +∞ (R1 to R3); never returns `-0`. */
export function roundHalfUp(value: number): number {
  const floor = Math.floor(value);
  // `value - floor` is exact, unlike `Math.floor(value + 0.5)`, which misrounds 0.49999999999999994.
  const rounded = value - floor >= 0.5 ? floor + 1 : floor;
  return rounded + 0;
}
