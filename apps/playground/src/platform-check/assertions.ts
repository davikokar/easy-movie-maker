import { PlatformUsageError } from '@moviemaker/platform';
import type {
  PlatformFailureCode,
  PlatformResult,
  PlatformUsageErrorCode,
} from '@moviemaker/platform';

export function fail(message: string): never {
  throw new Error(message);
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) fail(message);
}

export function expectOk<T>(result: PlatformResult<T>, what: string): T {
  if (!result.ok) fail(`${what}: failed with ${result.failure.code} (${result.failure.message})`);
  return result.value;
}

export function expectFailure(
  result: PlatformResult<unknown>,
  codes: PlatformFailureCode | readonly PlatformFailureCode[],
  what: string,
): void {
  const allowed = typeof codes === 'string' ? [codes] : codes;
  if (result.ok) fail(`${what}: expected ${allowed.join(' or ')}, got a success`);
  assert(
    allowed.includes(result.failure.code),
    `${what}: expected ${allowed.join(' or ')}, got ${result.failure.code} (${result.failure.message})`,
  );
}

export async function expectUsageError(
  code: PlatformUsageErrorCode,
  work: () => unknown,
  what: string,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    assert(
      error instanceof PlatformUsageError && error.code === code,
      `${what}: expected the usage error ${code}, got ${String(error)}`,
    );
    return;
  }
  fail(`${what}: expected the usage error ${code}, nothing was thrown`);
}

export function patternBytes(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

export function sameBytes(actual: Uint8Array, expected: Uint8Array, what: string): void {
  assert(
    actual.length === expected.length,
    `${what}: expected ${expected.length} bytes, got ${actual.length}`,
  );
  const at = actual.findIndex((byte, index) => byte !== expected[index]);
  assert(at === -1, `${what}: the bytes differ at ${at}`);
}
