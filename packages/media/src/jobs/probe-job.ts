import type { MediaAccess } from '@moviemaker/platform';

import { probeAsset } from '../probe-asset';
import type { MediaResult, ProbedAsset } from '../result';
import { jobFailure, stopIfAborted } from './job-failure';
import type { JobPriority, JobScheduler, SchedulerJob, SubmitOptions } from './scheduler';

/** Provisional, with the thumbnail's; Phase 9 stage 9.5 measures them on devices. */
export const PROBE_JOB_TIMEOUT_MS = 30_000;

export interface ProbeJobInput {
  readonly location: string;
}

/** A probe's own failure is a result, so a `done` outcome; the fingerprint travels in the probe. */
export type ProbeJobOutput = MediaResult<ProbedAsset>;

export interface ProbeJobDeps {
  readonly access: MediaAccess;
  /** Defaults to whether `crypto.subtle` exists; a probe job without it reads nothing. */
  readonly environmentSupported?: () => boolean;
}

export type ProbeJob = Pick<SubmitOptions<ProbeJobOutput>, 'run' | 'key' | 'timeoutMs'>;

function hasSubtleCrypto(): boolean {
  return globalThis.crypto?.subtle !== undefined;
}

export function probeJobKey(input: ProbeJobInput): string {
  return JSON.stringify(['probe', input.location]);
}

export function createProbeJob(deps: ProbeJobDeps, input: ProbeJobInput): ProbeJob {
  const environmentSupported = deps.environmentSupported ?? hasSubtleCrypto;
  return {
    key: probeJobKey(input),
    timeoutMs: PROBE_JOB_TIMEOUT_MS,
    run: async (signal, report) => {
      if (typeof input.location !== 'string' || input.location === '') {
        throw jobFailure('invalid-input', 'The location is not a non-empty string');
      }
      if (!environmentSupported()) {
        throw jobFailure(
          'environment-unsupported',
          'Fingerprints need crypto.subtle, which only a secure context has',
        );
      }
      stopIfAborted(signal);
      const probed = await probeAsset(deps.access, input.location, { signal });
      stopIfAborted(signal);
      report(1);
      return probed;
    },
  };
}

export interface SubmitProbeOptions {
  /** Default `normal`. */
  readonly priority?: JobPriority;
  readonly onProgress?: (fraction: number) => void;
}

export function submitProbeJob(
  scheduler: JobScheduler,
  deps: ProbeJobDeps,
  input: ProbeJobInput,
  options: SubmitProbeOptions = {},
): SchedulerJob<ProbeJobOutput> {
  const { priority, onProgress } = options;
  return scheduler.submit({
    ...createProbeJob(deps, input),
    ...(priority === undefined ? {} : { priority }),
    ...(onProgress === undefined ? {} : { onProgress }),
  });
}
