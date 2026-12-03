import { PlatformUsageError } from './result';

const MAX_SEGMENTS = 8;
const SEGMENT = /^[a-z0-9_-][a-z0-9._-]{0,127}$/;

/** Throws `invalid-name` unless `name` is 1 to 8 `/`-joined segments, each matching `SEGMENT`. */
export function checkStoreName(name: string): void {
  const segments = name.split('/');
  if (segments.length > MAX_SEGMENTS || !segments.every((segment) => SEGMENT.test(segment))) {
    throw new PlatformUsageError('invalid-name', `Invalid store name: ${JSON.stringify(name)}`);
  }
}

/** Throws `invalid-range` unless 0 <= start <= end <= size, all safe integers. */
export function checkRange(start: number, end: number, size: number): void {
  const valid =
    Number.isSafeInteger(start) &&
    Number.isSafeInteger(end) &&
    Number.isSafeInteger(size) &&
    start >= 0 &&
    start <= end &&
    end <= size;
  if (!valid) {
    throw new PlatformUsageError(
      'invalid-range',
      `Invalid range [${start}, ${end}) of ${size} bytes`,
    );
  }
}
