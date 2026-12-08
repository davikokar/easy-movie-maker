import { finalJobIdOf, isJobOutput, parseJobWorkerMessage } from './protocol';
import type {
  JobHostMessage,
  JobKind,
  JobInputs,
  JobOutcome,
  JobPort,
  SubmitMessage,
} from './protocol';
import type { JobPriority } from './scheduler';

export interface JobHandle<K extends JobKind> {
  /** Settles exactly once and never rejects. */
  readonly outcome: Promise<JobOutcome<K>>;
  setPriority(priority: JobPriority): void;
  cancel(): void;
}

export interface MediaJobClient {
  submit<K extends JobKind>(
    kind: K,
    input: JobInputs[K],
    options?: {
      /** Default `normal`. */
      readonly priority?: JobPriority;
      readonly onProgress?: (fraction: number) => void;
    },
  ): JobHandle<K>;
  /** Cancels every job of this client and settles each as `cancelled`; idempotent. */
  dispose(): void;
}

interface Pending {
  readonly kind: JobKind;
  readonly resolve: (outcome: JobOutcome<JobKind>) => void;
  readonly onProgress: ((fraction: number) => void) | undefined;
  reported: number;
  cancelSent: boolean;
}

const CANCELLED = { status: 'cancelled' } as const;

/** A typed client over the worker started by `startMediaJobWorker`; ids are never reused. */
export function createMediaJobClient(port: JobPort): MediaJobClient {
  const pending = new Map<number, Pending>();
  let nextId = 0;
  let disposed = false;
  let died: JobOutcome<JobKind> | undefined;

  function post(message: JobHostMessage): boolean {
    try {
      port.postMessage(message);
      return true;
    } catch {
      return false;
    }
  }

  function settle(id: number, outcome: JobOutcome<JobKind>): void {
    const job = pending.get(id);
    if (job === undefined) return;
    pending.delete(id);
    job.resolve(outcome);
  }

  // Once the worker is gone nothing can answer, so every pending job fails and later submits fail the same.
  function die(message: string): void {
    if (died !== undefined || disposed) return;
    died = { status: 'failed', code: 'worker-failed', message };
    for (const id of [...pending.keys()]) settle(id, died);
  }

  port.addEventListener('error', () => {
    die('The job worker failed');
  });
  port.addEventListener('messageerror', () => {
    die('The job worker sent a message that could not be read');
  });

  port.addEventListener('message', (event) => {
    if (disposed || died !== undefined) return;
    const message = parseJobWorkerMessage(event.data);
    if (message === undefined) {
      // A lost progress report costs nothing; a lost final answer would leave the job pending for ever.
      const id = finalJobIdOf(event.data);
      if (id !== undefined) {
        settle(id, {
          status: 'failed',
          code: 'invalid-message',
          message: 'The worker sent a malformed message for this job',
        });
      }
      return;
    }
    if (message.type === 'invalid-message') return;
    const job = pending.get(message.id);
    if (job === undefined) return;
    switch (message.type) {
      case 'progress':
        if (message.fraction <= job.reported) return;
        job.reported = message.fraction;
        try {
          job.onProgress?.(message.fraction);
        } catch {
          // A throwing listener must not stop the client.
        }
        return;
      case 'done':
        settle(
          message.id,
          isJobOutput(job.kind, message.output)
            ? { status: 'done', output: message.output }
            : { status: 'failed', code: 'failed', message: 'The worker sent a malformed output' },
        );
        return;
      case 'failed':
        settle(message.id, { status: 'failed', code: message.code, message: message.message });
        return;
      case 'cancelled':
        settle(message.id, CANCELLED);
        return;
    }
  });

  function submit<K extends JobKind>(
    kind: K,
    input: JobInputs[K],
    options: {
      readonly priority?: JobPriority;
      readonly onProgress?: (fraction: number) => void;
    } = {},
  ): JobHandle<K> {
    if (disposed) {
      return {
        outcome: Promise.resolve<JobOutcome<K>>(CANCELLED),
        setPriority: () => undefined,
        cancel: () => undefined,
      };
    }
    if (died !== undefined) {
      return {
        outcome: Promise.resolve(died as JobOutcome<K>),
        setPriority: () => undefined,
        cancel: () => undefined,
      };
    }
    const id = nextId;
    nextId += 1;
    const priority = options.priority ?? 'normal';
    const outcome = new Promise<JobOutcome<K>>((resolve) => {
      pending.set(id, {
        kind,
        resolve: resolve as (outcome: JobOutcome<JobKind>) => void,
        onProgress: options.onProgress,
        reported: 0,
        cancelSent: false,
      });
    });
    const message = { type: 'submit', id, kind, input, priority } as SubmitMessage;
    if (!post(message)) {
      settle(id, { status: 'failed', code: 'failed', message: 'The job could not be sent' });
    }
    return {
      outcome,
      setPriority(next) {
        if (pending.has(id)) post({ type: 'set-priority', id, priority: next });
      },
      cancel() {
        const job = pending.get(id);
        if (job === undefined || job.cancelSent) return;
        job.cancelSent = true;
        post({ type: 'cancel', id });
      },
    };
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    const ids = [...pending.keys()];
    post({ type: 'dispose' });
    for (const id of ids) settle(id, CANCELLED);
  }

  return { submit, dispose };
}
