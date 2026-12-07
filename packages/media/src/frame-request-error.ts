export type FrameRequestErrorCode = 'aborted' | 'timeout';

/** A request that ended without a result; `aborted` covers the caller's signal and disposal. */
export class FrameRequestError extends Error {
  readonly code: FrameRequestErrorCode;

  constructor(code: FrameRequestErrorCode, message: string) {
    super(message);
    this.name = 'FrameRequestError';
    this.code = code;
  }
}

export function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new FrameRequestError('aborted', 'The request was aborted.');
}
