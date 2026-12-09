/** What a Chrome spec may ask of the job worker it starts; plain data, carried in the worker's name. */
export interface JobsWorkerOptions {
  readonly concurrency?: number;
  readonly cacheBudgetBytes?: number;
  readonly preparedAudioBudgetBytes?: number;
  /** Every read through the worker's `MediaAccess` waits this long first, so that jobs overlap in time. */
  readonly readDelayMs?: number;
}

/** What the job worker counted on its own thread. */
export interface JobsWorkerStats {
  /** Every location the worker opened, in order. */
  readonly opens: readonly string[];
  readonly openReaders: number;
  readonly peakOpenReaders: number;
  readonly decodersCreated: number;
  readonly peakDecoders: number;
  readonly audioDecodersCreated: number;
  /** `AudioDecoder`s not yet closed. */
  readonly audioDecodersOpen: number;
  readonly unhandledRejections: number;
}

export const STATS_REQUEST = 'jobs-check-stats';
export const STATS_REPLY = 'jobs-check-stats-reply';

const isCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** The options a page put in the worker's name; an empty name means none. */
export function parseWorkerOptions(name: string): JobsWorkerOptions {
  if (name === '') return {};
  const parsed: unknown = JSON.parse(name);
  if (typeof parsed !== 'object' || parsed === null) throw new Error('the worker name is not JSON');
  const { concurrency, cacheBudgetBytes, preparedAudioBudgetBytes, readDelayMs } = parsed as Record<
    string,
    unknown
  >;
  return {
    ...(isCount(concurrency) ? { concurrency } : {}),
    ...(isCount(cacheBudgetBytes) ? { cacheBudgetBytes } : {}),
    ...(isCount(preparedAudioBudgetBytes) ? { preparedAudioBudgetBytes } : {}),
    ...(isCount(readDelayMs) ? { readDelayMs } : {}),
  };
}
