import { createMediaFrameSource } from '../frame-source';
import type { MediaFrameSource } from '../frame-source';
import { THUMBNAIL_CACHE_BUDGET_BYTES, openThumbnailCache } from './cache';
import type { CacheResult, ThumbnailCache } from './cache';
import type { JobFailureCode } from './job-failure';
import { PREPARED_AUDIO_CACHE_BUDGET_BYTES, openPreparedAudioCache } from './prepared-audio-cache';
import type { PreparedAudioCache } from './prepared-audio-cache';
import { PREPARED_AUDIO_JOB_TIMEOUT_MS, createPreparedAudioJob } from './prepared-audio-job';
import { createProbeJob, PROBE_JOB_TIMEOUT_MS } from './probe-job';
import { createThumbnailJob, THUMBNAIL_JOB_TIMEOUT_MS } from './thumbnail-job';
import { browserThumbnailImaging } from './thumbnail-imaging';
import {
  JOB_FAILURE_CODES,
  MAX_FAILURE_MESSAGE_LENGTH,
  describeReceived,
  parseJobHostMessage,
} from './protocol';
import type { JobPort, JobWorkerMessage, SubmitMessage } from './protocol';
import { DEFAULT_SCHEDULER_CONCURRENCY, createJobScheduler } from './scheduler';
import type { JobScheduler, SchedulerJob, SchedulerOutcome, SubmitOptions } from './scheduler';
import type { AppPaths, MediaAccess } from '@moviemaker/platform';

/** Provisional; Phase 9 stage 9.5 measures them on devices. */
export const MEDIA_JOB_DEFAULTS = {
  concurrency: DEFAULT_SCHEDULER_CONCURRENCY,
  cacheBudgetBytes: THUMBNAIL_CACHE_BUDGET_BYTES,
  probeTimeoutMs: PROBE_JOB_TIMEOUT_MS,
  thumbnailTimeoutMs: THUMBNAIL_JOB_TIMEOUT_MS,
  preparedAudioBudgetBytes: PREPARED_AUDIO_CACHE_BUDGET_BYTES,
  preparedAudioTimeoutMs: PREPARED_AUDIO_JOB_TIMEOUT_MS,
  /** Jobs submitted and not yet answered; a `submit` beyond it fails `busy`. */
  maxLiveJobs: 10_000,
} as const;

export interface MediaJobWorkerOptions {
  readonly access: MediaAccess;
  readonly appPaths: AppPaths;
  /** An integer of at least 1; default 2. */
  readonly concurrency?: number;
  /** A safe integer of at least 1; default 512 MiB. */
  readonly cacheBudgetBytes?: number;
  /** A safe integer of at least 1; default 2 GiB. */
  readonly preparedAudioBudgetBytes?: number;
}

/** The scheduler's parts of one validated job. */
export type JobBuilder = (
  message: SubmitMessage,
) => Pick<SubmitOptions<unknown>, 'run' | 'key' | 'timeoutMs'>;

export interface JobHostDeps {
  readonly scheduler: JobScheduler;
  readonly build: JobBuilder;
  /** A positive integer; default `MEDIA_JOB_DEFAULTS.maxLiveJobs`. */
  readonly maxLiveJobs?: number;
}

interface LiveJob {
  job: SchedulerJob<unknown> | undefined;
  settled: boolean;
}

function truncated(message: string): string {
  return message.slice(0, MAX_FAILURE_MESSAGE_LENGTH);
}

/** Answers the page's messages over `port`; one outcome per submitted id, and no progress after it. */
export function runJobHost(port: JobPort, deps: JobHostDeps): void {
  const live = new Map<number, LiveJob>();
  const maxLiveJobs = deps.maxLiveJobs ?? MEDIA_JOB_DEFAULTS.maxLiveJobs;
  let disposed = false;

  function send(message: JobWorkerMessage): boolean {
    try {
      port.postMessage(message);
      return true;
    } catch {
      return false;
    }
  }

  function sendFailed(id: number, code: JobFailureCode, text: string): void {
    send({ type: 'failed', id, code, message: truncated(text) });
  }

  function sendOutcome(id: number, outcome: SchedulerOutcome<unknown>): void {
    if (outcome.status === 'cancelled') {
      send({ type: 'cancelled', id });
    } else if (outcome.status === 'failed') {
      const known = (JOB_FAILURE_CODES as readonly string[]).includes(outcome.code);
      sendFailed(id, known ? (outcome.code as JobFailureCode) : 'failed', outcome.message);
    } else if (!send({ type: 'done', id, output: outcome.output as never })) {
      sendFailed(id, 'failed', 'The output could not be sent');
    }
  }

  function submit(message: SubmitMessage): void {
    const { id } = message;
    if (live.has(id)) {
      send({ type: 'invalid-message', received: 'submit' });
      return;
    }
    if (live.size >= maxLiveJobs) {
      sendFailed(id, 'busy', `The host already has ${maxLiveJobs} live jobs`);
      return;
    }
    const entry: LiveJob = { job: undefined, settled: false };
    live.set(id, entry);
    try {
      entry.job = deps.scheduler.submit({
        ...deps.build(message),
        priority: message.priority,
        onProgress: (fraction) => {
          if (!entry.settled) send({ type: 'progress', id, fraction });
        },
      });
    } catch (error) {
      live.delete(id);
      sendFailed(id, 'failed', error instanceof Error ? error.message : String(error));
      return;
    }
    void entry.job.outcome.then((outcome) => {
      entry.settled = true;
      if (live.get(id) === entry) live.delete(id);
      sendOutcome(id, outcome);
    });
  }

  port.addEventListener('message', (event) => {
    let parsed: ReturnType<typeof parseJobHostMessage>;
    let received = '';
    try {
      parsed = parseJobHostMessage(event.data);
      if (parsed === undefined) received = describeReceived(event.data);
    } catch {
      parsed = undefined;
      received = 'object';
    }
    if (parsed === undefined) {
      send({ type: 'invalid-message', received });
    } else if (disposed && (parsed.type === 'submit' || parsed.type === 'invalid-submit')) {
      // A live job's own outcome stands; a second one for its id would be a second answer.
      if (live.has(parsed.id)) send({ type: 'invalid-message', received: 'submit' });
      else send({ type: 'cancelled', id: parsed.id });
    } else if (parsed.type === 'invalid-submit') {
      if (live.has(parsed.id)) send({ type: 'invalid-message', received: 'submit' });
      else sendFailed(parsed.id, 'invalid-input', parsed.reason);
    } else if (parsed.type === 'submit') {
      submit(parsed);
    } else if (parsed.type === 'dispose') {
      disposed = true;
      for (const entry of [...live.values()]) entry.job?.cancel();
    } else if (parsed.type === 'cancel') {
      live.get(parsed.id)?.job?.cancel();
    } else {
      live.get(parsed.id)?.job?.setPriority(parsed.priority);
    }
  });
}

function checkBudget(name: string, bytes: number): void {
  if (!Number.isSafeInteger(bytes) || bytes < 1) {
    throw new RangeError(`${name} must be a positive safe integer, not ${bytes}`);
  }
}

interface OnDemandCache<T> {
  open(): Promise<CacheResult<T>>;
  /** Disposes the cache if it was opened, or is still opening; one opened later is refused. */
  dispose(): Promise<void>;
}

// A failed open is tried again by the next job.
function openOnDemand<T extends { dispose(): Promise<void> }>(
  open: () => Promise<CacheResult<T>>,
): OnDemandCache<T> {
  let opening: Promise<CacheResult<T>> | undefined;
  let disposed = false;
  return {
    async open() {
      if (disposed && opening === undefined) {
        return { ok: false, failure: { code: 'disposed', message: 'The job worker is disposed' } };
      }
      opening ??= open();
      try {
        const opened = await opening;
        if (!opened.ok) opening = undefined;
        return opened;
      } catch (error) {
        opening = undefined;
        throw error;
      }
    },
    async dispose() {
      disposed = true;
      const opened = await opening?.catch(() => undefined);
      if (opened?.ok) await opened.value.dispose();
    },
  };
}

/** Called by the app's job worker file, as `startEngineWorker` is by the engine's. */
export function startMediaJobWorker(port: JobPort, options: MediaJobWorkerOptions): void {
  const { access, appPaths } = options;
  const budgetBytes = options.cacheBudgetBytes ?? MEDIA_JOB_DEFAULTS.cacheBudgetBytes;
  checkBudget('cacheBudgetBytes', budgetBytes);
  const preparedAudioBudgetBytes =
    options.preparedAudioBudgetBytes ?? MEDIA_JOB_DEFAULTS.preparedAudioBudgetBytes;
  checkBudget('preparedAudioBudgetBytes', preparedAudioBudgetBytes);
  const scheduler = createJobScheduler({
    concurrency: options.concurrency ?? MEDIA_JOB_DEFAULTS.concurrency,
  });
  const environmentSupported = globalThis.crypto?.subtle !== undefined;

  // The worker's own frame source, one decoder, made when the first thumbnail needs it.
  let source: MediaFrameSource | undefined;
  const frames = {
    frame: (request: Parameters<MediaFrameSource['frame']>[0]) =>
      (source ??= createMediaFrameSource(access, { maxDecoders: 1 })).frame(request),
  };

  const thumbnails = openOnDemand(() => openThumbnailCache({ appPaths, access, budgetBytes }));
  const cache: Pick<ThumbnailCache, 'get' | 'put'> = {
    async get(key, getOptions) {
      const opened = await thumbnails.open();
      return opened.ok ? opened.value.get(key, getOptions) : { ok: false, failure: opened.failure };
    },
    async put(key, bytes, putOptions) {
      const opened = await thumbnails.open();
      return opened.ok
        ? opened.value.put(key, bytes, putOptions)
        : { ok: false, failure: opened.failure };
    },
  };

  const preparedAudio = openOnDemand(() =>
    openPreparedAudioCache({ appPaths, access, budgetBytes: preparedAudioBudgetBytes }),
  );
  const preparedAudioCache: Pick<PreparedAudioCache, 'get' | 'begin'> = {
    async get(fingerprint, getOptions) {
      const opened = await preparedAudio.open();
      return opened.ok
        ? opened.value.get(fingerprint, getOptions)
        : { ok: false, failure: opened.failure };
    },
    async begin(fingerprint, beginOptions) {
      const opened = await preparedAudio.open();
      return opened.ok
        ? opened.value.begin(fingerprint, beginOptions)
        : { ok: false, failure: opened.failure };
    },
  };

  runJobHost(port, {
    scheduler,
    build: (message) => {
      if (message.kind === 'probe') {
        return createProbeJob(
          { access, environmentSupported: () => environmentSupported },
          message.input,
        );
      }
      if (message.kind === 'prepared-audio') {
        return createPreparedAudioJob({ access, cache: preparedAudioCache }, message.input);
      }
      return createThumbnailJob(
        { frames, cache, access, imaging: browserThumbnailImaging },
        message.input,
      );
    },
  });

  // Best effort: each cache writes its recency index, and the app may close the page first.
  port.addEventListener('message', (event) => {
    let type: string | undefined;
    try {
      type = parseJobHostMessage(event.data)?.type;
    } catch {
      return;
    }
    if (type === 'dispose')
      void Promise.allSettled([thumbnails.dispose(), preparedAudio.dispose()]);
  });
}
