import type { AssetPlatform, Fingerprint, Micros, Project, Rotation } from '@moviemaker/core';
import { createMediaJobClient } from '@moviemaker/media';
import type {
  JobHandle,
  JobInputs,
  JobKind,
  JobOutcome,
  JobOutputs,
  JobPort,
  JobPriority,
  MediaJobClient,
  ProbedAsset,
  ThumbnailSide,
} from '@moviemaker/media';

import type { Diagnostic } from '../store/state';

/** A dedicated worker running the app's job worker file; a `Worker` fits. */
export interface JobWorker extends JobPort {
  terminate(): void;
}

export type MediaJobAnswer<K extends JobKind> =
  | JobOutcome<K>
  | {
      readonly status: 'refused';
      /** unknown-fingerprint: this session never probed it; no-picture: an audio asset's
       *  thumbnail; closed: after AppSession.close. */
      readonly reason: 'unknown-fingerprint' | 'no-picture' | 'closed';
    };

export interface MediaJob<K extends JobKind> {
  /** Settles exactly once and never rejects. */
  readonly outcome: Promise<MediaJobAnswer<K>>;
  cancel(): void;
}

export interface MediaJobOptions {
  /** Default `normal`. */
  readonly priority?: JobPriority;
  readonly onProgress?: (fraction: number) => void;
}

/** The only way the app submits media jobs (Q5.15 (a)). */
export interface MediaJobs {
  /** A successful probe records its fingerprint with this location, kind, and rotation. */
  probe(location: string, options?: MediaJobOptions): MediaJob<'probe'>;
  thumbnail(
    fingerprint: Fingerprint,
    request: { readonly side: ThumbnailSide; readonly time?: Micros },
    options?: MediaJobOptions,
  ): MediaJob<'thumbnail'>;
  prepareAudio(fingerprint: Fingerprint, options?: MediaJobOptions): MediaJob<'prepared-audio'>;
  /** The location recorded for a fingerprint this session probed. */
  location(fingerprint: Fingerprint): string | undefined;
}

/** Restarts of the job worker in one session; the death after them stops it for good. */
export const MAX_JOB_WORKER_RESTARTS = 3;

export interface MediaJobsPorts {
  /** Called once now and once per restart. */
  readonly startJobWorker: () => JobWorker;
  readonly assetPlatform: AssetPlatform;
  readonly reportDiagnostic: (diagnostic: Diagnostic) => void;
}

export interface InternalMediaJobs extends MediaJobs {
  /** Probes the locations of a project's assets in the background, recording the fingerprints that match. */
  checkAssets(project: Project): void;
  /** Sends `dispose` to the worker; jobs after it are refused `closed`; idempotent. */
  dispose(): void;
}

/** What one probe taught the session about a fingerprint. */
interface MediaRecord {
  readonly location: string;
  readonly media: 'photo' | 'video' | 'audio';
  /** A video's, from its probe; a photo's thumbnail takes 0. */
  readonly rotation: Rotation;
}

function recordOf(probed: ProbedAsset, location: string): MediaRecord {
  const { media } = probed;
  return {
    location,
    media: media.kind,
    rotation: media.kind === 'video' ? media.metadata.rotation : 0,
  };
}

function answered<K extends JobKind>(answer: MediaJobAnswer<K>): MediaJob<K> {
  return { outcome: Promise.resolve(answer), cancel: () => undefined };
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createMediaJobs(ports: MediaJobsPorts): InternalMediaJobs {
  const records = new Map<Fingerprint, MediaRecord>();
  const checking = new Set<Fingerprint>();
  let worker: JobWorker | undefined;
  let client: MediaJobClient | undefined;
  let restarts = 0;
  let closed = false;

  function stop(message: string): void {
    worker = undefined;
    client = undefined;
    ports.reportDiagnostic({
      key: 'job-worker-stopped',
      kind: 'job',
      code: 'job-worker-stopped',
      message,
    });
  }

  function onWorkerError(failed: JobWorker): void {
    if (closed || failed !== worker) return;
    failed.terminate();
    if (restarts >= MAX_JOB_WORKER_RESTARTS) {
      stop(`The job worker failed ${restarts + 1} times; no more jobs run this session`);
      return;
    }
    restarts += 1;
    start();
  }

  function start(): void {
    let started: JobWorker;
    try {
      started = ports.startJobWorker();
    } catch (error) {
      stop(`The job worker could not be started: ${reasonOf(error)}`);
      return;
    }
    worker = started;
    // Before the client's own listener, so a job it fails on this event is resubmitted to the new worker.
    started.addEventListener('error', () => {
      onWorkerError(started);
    });
    client = createMediaJobClient(started);
  }

  // A job in flight when the worker dies is submitted once more; a second death answers `worker-failed`.
  function submit<K extends JobKind>(
    kind: K,
    input: JobInputs[K],
    options: MediaJobOptions,
    onDone?: (output: JobOutputs[K]) => void,
  ): MediaJob<K> {
    let handle: JobHandle<K> | undefined;
    let resubmitted = false;
    let cancelled = false;
    let finish!: (answer: MediaJobAnswer<K>) => void;
    const outcome = new Promise<MediaJobAnswer<K>>((resolve) => {
      finish = resolve;
    });

    function attempt(): void {
      if (client === undefined) {
        finish({ status: 'failed', code: 'worker-failed', message: 'The job worker has stopped' });
        return;
      }
      handle = client.submit(kind, input, options);
      void handle.outcome.then((result) => {
        if (
          result.status === 'failed' &&
          result.code === 'worker-failed' &&
          !resubmitted &&
          !cancelled &&
          !closed
        ) {
          resubmitted = true;
          attempt();
          return;
        }
        if (result.status === 'done') onDone?.(result.output);
        finish(result);
      });
    }

    attempt();
    return {
      outcome,
      cancel() {
        cancelled = true;
        handle?.cancel();
      },
    };
  }

  function probe(location: string, options: MediaJobOptions = {}): MediaJob<'probe'> {
    if (closed) return answered({ status: 'refused', reason: 'closed' });
    return submit('probe', { location }, options, (output) => {
      if (!output.ok || records.has(output.value.fingerprint)) return;
      records.set(output.value.fingerprint, recordOf(output.value, location));
    });
  }

  function thumbnail(
    fingerprint: Fingerprint,
    request: { readonly side: ThumbnailSide; readonly time?: Micros },
    options: MediaJobOptions = {},
  ): MediaJob<'thumbnail'> {
    if (closed) return answered({ status: 'refused', reason: 'closed' });
    const record = records.get(fingerprint);
    if (record === undefined) return answered({ status: 'refused', reason: 'unknown-fingerprint' });
    if (record.media === 'audio') return answered({ status: 'refused', reason: 'no-picture' });
    const withTime = record.media === 'video' && request.time !== undefined;
    return submit(
      'thumbnail',
      {
        location: record.location,
        fingerprint,
        media: record.media,
        rotation: record.rotation,
        side: request.side,
        ...(withTime ? { time: request.time } : {}),
      },
      options,
    );
  }

  function prepareAudio(
    fingerprint: Fingerprint,
    options: MediaJobOptions = {},
  ): MediaJob<'prepared-audio'> {
    if (closed) return answered({ status: 'refused', reason: 'closed' });
    const record = records.get(fingerprint);
    if (record === undefined) return answered({ status: 'refused', reason: 'unknown-fingerprint' });
    return submit('prepared-audio', { location: record.location, fingerprint }, options);
  }

  function checkAssets(project: Project): void {
    for (const asset of Object.values(project.assets)) {
      const { fingerprint } = asset;
      if (closed || records.has(fingerprint) || checking.has(fingerprint)) continue;
      const location = asset.locations[ports.assetPlatform];
      const problem = (code: string, message: string): void => {
        ports.reportDiagnostic({
          key: `${code}:${fingerprint}`,
          kind: 'job',
          code,
          message: `${asset.fileName}: ${message}`,
          fingerprint,
        });
      };
      if (location === undefined) {
        problem('asset-location-missing', `no location under ${ports.assetPlatform}`);
        continue;
      }
      checking.add(fingerprint);
      void probe(location, { priority: 'background' }).outcome.then((answer) => {
        checking.delete(fingerprint);
        if (answer.status === 'cancelled' || answer.status === 'refused') return;
        if (answer.status === 'failed') {
          problem('asset-probe-failed', `the probe failed (${answer.code}): ${answer.message}`);
        } else if (!answer.output.ok) {
          problem(
            'asset-probe-failed',
            `the probe failed (${answer.output.failure.code}): ${answer.output.failure.message}`,
          );
        } else if (answer.output.value.fingerprint !== fingerprint) {
          problem('asset-fingerprint-mismatch', `${location} is not the file the project knew`);
        }
      });
    }
  }

  start();

  return {
    probe,
    thumbnail,
    prepareAudio,
    location: (fingerprint) => records.get(fingerprint)?.location,
    checkAssets,
    dispose() {
      if (closed) return;
      closed = true;
      client?.dispose();
    },
  };
}
