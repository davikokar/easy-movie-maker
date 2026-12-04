import { PlatformUsageError } from '../index';
import type {
  MediaAccess,
  PlatformFailureCode,
  PlatformResult,
  PlatformUsageErrorCode,
} from '../index';

/** One rule of an adapter interface, checked against a subject; throws when the rule is broken. */
export interface ContractCase<Subject> {
  readonly name: string;
  run(subject: Subject): Promise<void>;
}

/** The cases every implementation of one interface must pass; plain data, so no test framework is needed. */
export interface ContractSuite<Subject> {
  readonly name: string;
  readonly cases: readonly ContractCase<Subject>[];
}

export interface ContractCaseResult {
  readonly name: string;
  readonly status: 'passed' | 'failed' | 'skipped';
  /** The failure, or the reason a case was skipped; empty when it passed. */
  readonly message: string;
}

export interface ContractSuiteResult {
  readonly cases: readonly ContractCaseResult[];
  readonly passed: number;
  readonly failed: number;
  readonly skipped: number;
}

export class ContractFailure extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContractFailure';
  }
}

/** Thrown by a case that cannot check its rule on this subject; never a pass. */
export class ContractSkipped extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'ContractSkipped';
  }
}

export function skip(reason: string): never {
  throw new ContractSkipped(reason);
}

/** Runs each case on a subject of its own; a case that throws is a failed result, never a rejection. */
export async function runContractSuite<Subject>(
  suite: ContractSuite<Subject>,
  createSubject: () => Subject | Promise<Subject>,
): Promise<ContractSuiteResult> {
  const cases: ContractCaseResult[] = [];
  for (const contractCase of suite.cases) {
    const name = `${suite.name}: ${contractCase.name}`;
    try {
      await contractCase.run(await createSubject());
      cases.push({ name, status: 'passed', message: '' });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      cases.push({
        name,
        status: error instanceof ContractSkipped ? 'skipped' : 'failed',
        message,
      });
    }
  }
  const count = (status: ContractCaseResult['status']): number =>
    cases.filter((result) => result.status === status).length;
  return { cases, passed: count('passed'), failed: count('failed'), skipped: count('skipped') };
}

export function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractFailure(message);
}

function describeValue(value: unknown): string {
  if (value instanceof Uint8Array) return `${value.length} bytes`;
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export function sameBytes(actual: Uint8Array, expected: Uint8Array, what: string): void {
  check(
    actual.length === expected.length,
    `${what}: expected ${expected.length} bytes, got ${actual.length}`,
  );
  const at = actual.findIndex((byte, index) => byte !== expected[index]);
  check(at === -1, `${what}: the bytes differ at ${at}`);
}

/** Primitives by identity, bytes by content, anything else by its JSON text. */
export function sameValue(actual: unknown, expected: unknown, what: string): void {
  if (actual instanceof Uint8Array && expected instanceof Uint8Array) {
    sameBytes(actual, expected, what);
    return;
  }
  const equal =
    typeof expected === 'object' && expected !== null
      ? JSON.stringify(actual) === JSON.stringify(expected)
      : Object.is(actual, expected);
  check(equal, `${what}: expected ${describeValue(expected)}, got ${describeValue(actual)}`);
}

function checkResultShape(result: PlatformResult<unknown>, what: string): void {
  check(typeof result === 'object' && result !== null, `${what}: not a result`);
  if (!result.ok) {
    check(
      typeof result.failure.code === 'string' && typeof result.failure.message === 'string',
      `${what}: a failure needs a code and a message`,
    );
  }
}

/** The value of a successful result. */
export function succeeded<T>(result: PlatformResult<T>, what: string): T {
  checkResultShape(result, what);
  if (!result.ok) {
    throw new ContractFailure(
      `${what}: failed with ${result.failure.code} (${result.failure.message})`,
    );
  }
  return result.value;
}

export function failedWith(
  result: PlatformResult<unknown>,
  codes: PlatformFailureCode | readonly PlatformFailureCode[],
  what: string,
): void {
  checkResultShape(result, what);
  const expected = typeof codes === 'string' ? [codes] : codes;
  if (result.ok)
    throw new ContractFailure(`${what}: expected ${expected.join(' or ')}, but it succeeded`);
  check(
    expected.includes(result.failure.code),
    `${what}: expected ${expected.join(' or ')}, got ${result.failure.code}`,
  );
}

/** Misuse is thrown, or rejected where the method is asynchronous. */
export async function throwsUsageError(
  code: PlatformUsageErrorCode,
  action: () => unknown,
  what: string,
): Promise<void> {
  let thrown: unknown;
  try {
    await action();
  } catch (error) {
    thrown = error;
  }
  check(thrown !== undefined, `${what}: expected ${code}, but nothing was thrown`);
  check(
    thrown instanceof PlatformUsageError && thrown.code === code,
    `${what}: expected ${code}, got ${String(thrown)}`,
  );
}

/** A value that does not survive `structuredClone` unchanged cannot cross a worker message. */
export function isPlainData(value: unknown, what: string): void {
  let copy: unknown;
  try {
    copy = structuredClone(value);
  } catch (error) {
    throw new ContractFailure(`${what}: not plain data (${String(error)})`);
  }
  sameValue(copy, value, what);
}

/** Deterministic, position-dependent bytes, so a shifted or truncated read differs. */
export function patternBytes(length: number, seed = 1): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  for (let index = 0; index < length; index += 1) bytes[index] = (index * 31 + seed * 7 + 1) & 0xff;
  return bytes;
}

export function pause(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function readAll(
  access: MediaAccess,
  location: string,
  what: string,
): Promise<Uint8Array> {
  const reader = succeeded(await access.open(location), `${what}: open`);
  try {
    return succeeded(await reader.read(0, reader.size), `${what}: read`);
  } finally {
    reader.close();
  }
}
