import { JobFailure } from './scheduler';

export type JobFailureCode =
  /** No `crypto.subtle`: a probe job fails before any read. */
  | 'environment-unsupported'
  | 'invalid-input'
  /** Set by the scheduler alone. */
  | 'job-timeout'
  /** The frame source gave no picture; its code is in the message. */
  | 'source-unavailable'
  /** Any other throw, such as a cache or an encoding failure; the message is for logs. */
  | 'failed';

export function jobFailure(
  code: Exclude<JobFailureCode, 'job-timeout'>,
  message: string,
): JobFailure {
  return new JobFailure(code, message);
}

/** Thrown once a job's signal has fired; the scheduler already settled the job as cancelled or timed out. */
export function jobAborted(): JobFailure {
  return new JobFailure('aborted', 'The job was aborted');
}

export function stopIfAborted(signal: AbortSignal): void {
  if (signal.aborted) throw jobAborted();
}
