/** Every expected outcome (I/O, the user's choice, an abort) is a result, never a rejection. */
export type PlatformResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly failure: PlatformFailure };

export type PlatformFailureCode =
  | 'not-found'
  | 'permission-denied'
  | 'cancelled'
  | 'aborted'
  | 'unsupported'
  | 'changed'
  | 'too-large'
  | 'no-space'
  | 'io-error';

export interface PlatformFailure {
  readonly code: PlatformFailureCode;
  /** For developers and logs, never UI text. */
  readonly message: string;
}

export type PlatformUsageErrorCode = 'invalid-range' | 'invalid-name' | 'closed' | 'busy';

/** Misuse the types cannot prevent: a programming error, thrown. */
export class PlatformUsageError extends RangeError {
  readonly code: PlatformUsageErrorCode;

  constructor(code: PlatformUsageErrorCode, message: string) {
    super(message);
    this.name = 'PlatformUsageError';
    this.code = code;
  }
}

export interface AbortOptions {
  readonly signal?: AbortSignal;
}
