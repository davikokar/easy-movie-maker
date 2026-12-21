import { describe, expect, it } from 'vitest';

import type { Fingerprint } from '@moviemaker/core';
import type { MixFeedIssue } from '@moviemaker/audio';

import { createAppStateStore } from '../store/store';
import { createFeedIssues } from './feed-issues';
import type { FeedIssues } from './feed-issues';
import type { MediaJob, MediaJobAnswer } from './media-jobs';

const FP_A: Fingerprint = `fp1-1000-${'a'.repeat(64)}`;
const FP_B: Fingerprint = `fp1-2000-${'b'.repeat(64)}`;

type PreparedAnswer = MediaJobAnswer<'prepared-audio'>;

const PREPARED: PreparedAnswer = {
  status: 'done',
  output: { audio: 'prepared', location: 'opfs:pcm/a', frames: 48_000, cached: false },
};
const NONE: PreparedAnswer = { status: 'done', output: { audio: 'none' } };

async function settle(): Promise<void> {
  for (let turn = 0; turn < 20; turn += 1) await Promise.resolve();
}

function issue(code: MixFeedIssue['code'], fingerprint: Fingerprint): MixFeedIssue {
  return { code, fingerprint, message: `${code} for ${fingerprint}` };
}

interface Submitted {
  readonly fingerprint: Fingerprint;
  readonly answer: (answer: PreparedAnswer) => Promise<void>;
}

interface Setup {
  readonly feed: FeedIssues;
  readonly store: ReturnType<typeof createAppStateStore<undefined>>;
  readonly submitted: Submitted[];
  readonly keys: () => string[];
}

// `recorded` are the fingerprints the session probed; each job waits for the test to answer it.
function setup(recorded: readonly Fingerprint[] = [FP_A, FP_B]): Setup {
  const store = createAppStateStore<undefined>();
  const submitted: Submitted[] = [];
  const feed = createFeedIssues({
    media: {
      location: (fingerprint) =>
        recorded.includes(fingerprint) ? `opfs:media/${fingerprint}` : undefined,
      prepareAudio(fingerprint): MediaJob<'prepared-audio'> {
        let resolve!: (answer: PreparedAnswer) => void;
        const outcome = new Promise<PreparedAnswer>((done) => {
          resolve = done;
        });
        submitted.push({
          fingerprint,
          answer: async (answer) => {
            resolve(answer);
            await settle();
          },
        });
        return { outcome, cancel: () => undefined };
      },
    },
    diagnostics: {
      has: (key) => store.getState().diagnostics.some((diagnostic) => diagnostic.key === key),
      report: (diagnostic) => {
        store.reportDiagnostic(diagnostic);
      },
      dismiss: (key) => {
        store.dismissDiagnostic(key);
      },
    },
  });
  return {
    feed,
    store,
    submitted,
    keys: () => store.getState().diagnostics.map((diagnostic) => diagnostic.key),
  };
}

function targetThatRecords(calls: Fingerprint[]): { reopen(fingerprint: Fingerprint): void } {
  return { reopen: (fingerprint) => calls.push(fingerprint) };
}

describe('the diagnostics (FI1)', () => {
  it.each(['not-prepared', 'invalid', 'io-error'] as const)(
    'reports a %s issue as a feed diagnostic with its code, message, and fingerprint',
    (code) => {
      const { feed, store } = setup();

      feed.report([issue(code, FP_A)]);

      expect(store.getState().diagnostics).toEqual([
        {
          key: `feed:${code}:${FP_A}`,
          kind: 'feed',
          code,
          message: `${code} for ${FP_A}`,
          fingerprint: FP_A,
        },
      ]);
    },
  );

  it('keeps one diagnostic per fingerprint and code, so another code or fingerprint is another one', () => {
    const { feed, keys } = setup();

    feed.report([issue('invalid', FP_A), issue('io-error', FP_A), issue('invalid', FP_B)]);

    expect(keys()).toEqual([
      `feed:invalid:${FP_A}`,
      `feed:io-error:${FP_A}`,
      `feed:invalid:${FP_B}`,
    ]);
  });

  it('reports an issue once: the same issue again changes nothing, not even the order or a notification', () => {
    const { feed, store, keys } = setup();
    feed.report([issue('invalid', FP_A), issue('invalid', FP_B)]);
    let notified = 0;
    store.subscribe(() => {
      notified += 1;
    });

    feed.report([issue('invalid', FP_A)]);
    feed.report([issue('invalid', FP_A), issue('invalid', FP_B)]);

    expect(notified).toBe(0);
    expect(keys()).toEqual([`feed:invalid:${FP_A}`, `feed:invalid:${FP_B}`]);
  });

  it('reports an issue again once its diagnostic was dismissed', () => {
    const { feed, store, keys } = setup();
    feed.report([issue('invalid', FP_A)]);
    store.dismissDiagnostic(`feed:invalid:${FP_A}`);

    feed.report([issue('invalid', FP_A)]);

    expect(keys()).toEqual([`feed:invalid:${FP_A}`]);
  });

  it('reports every issue of a call, in order', () => {
    const { feed, keys } = setup();

    feed.report([issue('io-error', FP_B), issue('invalid', FP_A)]);

    expect(keys()).toEqual([`feed:io-error:${FP_B}`, `feed:invalid:${FP_A}`]);
  });
});

describe('the prepared-audio job (FI2)', () => {
  it('submits one job for a not-prepared fingerprint the session recorded', () => {
    const { feed, submitted } = setup();

    feed.report([issue('not-prepared', FP_A)]);

    expect(submitted.map((job) => job.fingerprint)).toEqual([FP_A]);
  });

  it.each(['invalid', 'io-error'] as const)('submits no job for a %s issue', (code) => {
    const { feed, submitted } = setup();

    feed.report([issue(code, FP_A)]);

    expect(submitted).toEqual([]);
  });

  it('submits no job for a fingerprint the session did not record, and keeps the diagnostic (G56)', () => {
    const { feed, submitted, keys } = setup([FP_B]);

    feed.report([issue('not-prepared', FP_A)]);

    expect(submitted).toEqual([]);
    expect(keys()).toEqual([`feed:not-prepared:${FP_A}`]);
  });

  it('submits no second job while the first is live', () => {
    const { feed, submitted } = setup();

    feed.report([issue('not-prepared', FP_A)]);
    feed.report([issue('not-prepared', FP_A)]);

    expect(submitted).toHaveLength(1);
  });

  it('submits no second job once the first is done, prepared or not', async () => {
    const { feed, submitted } = setup();
    feed.report([issue('not-prepared', FP_A), issue('not-prepared', FP_B)]);
    await submitted[0]?.answer(PREPARED);
    await submitted[1]?.answer(NONE);

    feed.report([issue('not-prepared', FP_A), issue('not-prepared', FP_B)]);

    expect(submitted).toHaveLength(2);
  });

  it('submits one job per fingerprint in a call', () => {
    const { feed, submitted } = setup();

    feed.report([issue('not-prepared', FP_A), issue('not-prepared', FP_B)]);

    expect(submitted.map((job) => job.fingerprint)).toEqual([FP_A, FP_B]);
  });
});

describe('a job done with prepared audio (FI3)', () => {
  it('dismisses the not-prepared diagnostic and no other, and calls reopen once on each target', async () => {
    const { feed, submitted, keys } = setup();
    const first: Fingerprint[] = [];
    const second: Fingerprint[] = [];
    feed.addReopenTarget(targetThatRecords(first));
    feed.addReopenTarget(targetThatRecords(second));
    feed.report([issue('not-prepared', FP_A), issue('invalid', FP_A), issue('not-prepared', FP_B)]);

    await submitted[0]?.answer(PREPARED);

    expect(keys()).toEqual([`feed:invalid:${FP_A}`, `feed:not-prepared:${FP_B}`]);
    expect(first).toEqual([FP_A]);
    expect(second).toEqual([FP_A]);
  });

  it('calls reopen only once the job is done, not when it is submitted', async () => {
    const { feed, submitted } = setup();
    const calls: Fingerprint[] = [];
    feed.addReopenTarget(targetThatRecords(calls));

    feed.report([issue('not-prepared', FP_A)]);
    await settle();

    expect(calls).toEqual([]);
    await submitted[0]?.answer(PREPARED);
    expect(calls).toEqual([FP_A]);
  });

  it('calls a target added while the job was live', async () => {
    const { feed, submitted } = setup();
    feed.report([issue('not-prepared', FP_A)]);
    const calls: Fingerprint[] = [];

    feed.addReopenTarget(targetThatRecords(calls));
    await submitted[0]?.answer(PREPARED);

    expect(calls).toEqual([FP_A]);
  });
});

describe('a job done with no audio (FI5)', () => {
  it('dismisses the not-prepared diagnostic and calls no target', async () => {
    const { feed, submitted, keys } = setup();
    const calls: Fingerprint[] = [];
    feed.addReopenTarget(targetThatRecords(calls));
    feed.report([issue('not-prepared', FP_A)]);

    await submitted[0]?.answer(NONE);

    expect(keys()).toEqual([]);
    expect(calls).toEqual([]);
  });
});

describe('a job that does not finish with an outcome of audio', () => {
  it('leaves the diagnostic, adds a job diagnostic for a failure, and calls no target', async () => {
    const { feed, submitted, store } = setup();
    const calls: Fingerprint[] = [];
    feed.addReopenTarget(targetThatRecords(calls));
    feed.report([issue('not-prepared', FP_A)]);

    await submitted[0]?.answer({
      status: 'failed',
      code: 'source-unavailable',
      message: 'The file is gone',
    });

    expect(store.getState().diagnostics).toEqual([
      expect.objectContaining({ key: `feed:not-prepared:${FP_A}`, kind: 'feed' }),
      {
        key: `prepared-audio-failed:${FP_A}`,
        kind: 'job',
        code: 'source-unavailable',
        message: 'Preparing the audio failed: The file is gone',
        fingerprint: FP_A,
      },
    ]);
    expect(calls).toEqual([]);
  });

  it.each([
    ['cancelled', { status: 'cancelled' }],
    ['refused as closed', { status: 'refused', reason: 'closed' }],
  ] as const)(
    'leaves the diagnostic alone and calls no target when the job is %s',
    async (_label, answer) => {
      const { feed, submitted, keys } = setup();
      const calls: Fingerprint[] = [];
      feed.addReopenTarget(targetThatRecords(calls));
      feed.report([issue('not-prepared', FP_A)]);

      await submitted[0]?.answer(answer);

      expect(keys()).toEqual([`feed:not-prepared:${FP_A}`]);
      expect(calls).toEqual([]);
    },
  );

  it('lets a later report of the same issue submit the job again', async () => {
    const { feed, submitted } = setup();
    feed.report([issue('not-prepared', FP_A)]);
    await submitted[0]?.answer({ status: 'failed', code: 'busy', message: 'later' });

    feed.report([issue('not-prepared', FP_A)]);

    expect(submitted).toHaveLength(2);
  });
});

describe('the reopen targets (FI4)', () => {
  it('does not call a target that was removed, and still calls the others', async () => {
    const { feed, submitted } = setup();
    const removed: Fingerprint[] = [];
    const kept: Fingerprint[] = [];
    const remove = feed.addReopenTarget(targetThatRecords(removed));
    feed.addReopenTarget(targetThatRecords(kept));
    feed.report([issue('not-prepared', FP_A)]);

    remove();
    await submitted[0]?.answer(PREPARED);

    expect(removed).toEqual([]);
    expect(kept).toEqual([FP_A]);
  });

  it('removes only its own registration: the same target added twice is called by the other', async () => {
    const { feed, submitted } = setup();
    const calls: Fingerprint[] = [];
    const target = targetThatRecords(calls);
    const removeFirst = feed.addReopenTarget(target);
    feed.addReopenTarget(target);
    feed.report([issue('not-prepared', FP_A)]);

    removeFirst();
    removeFirst();
    await submitted[0]?.answer(PREPARED);

    expect(calls).toEqual([FP_A]);
  });

  it('does not stop at a target that throws: the others are still called', async () => {
    const { feed, submitted } = setup();
    const calls: Fingerprint[] = [];
    feed.addReopenTarget({
      reopen: () => {
        throw new Error('reopen failed');
      },
    });
    feed.addReopenTarget(targetThatRecords(calls));
    feed.report([issue('not-prepared', FP_A)]);

    await submitted[0]?.answer(PREPARED);

    expect(calls).toEqual([FP_A]);
  });

  it('does not call a target that an earlier target removed during the same round', async () => {
    const { feed, submitted } = setup();
    const calls: Fingerprint[] = [];
    let removeLater = (): void => undefined;
    feed.addReopenTarget({ reopen: () => removeLater() });
    removeLater = feed.addReopenTarget(targetThatRecords(calls));
    feed.report([issue('not-prepared', FP_A)]);

    await submitted[0]?.answer(PREPARED);

    expect(calls).toEqual([]);
  });

  it('calls reopen with the fingerprint of the job that is done, for each asset', async () => {
    const { feed, submitted } = setup();
    const calls: Fingerprint[] = [];
    feed.addReopenTarget(targetThatRecords(calls));
    feed.report([issue('not-prepared', FP_A), issue('not-prepared', FP_B)]);

    await submitted[1]?.answer(PREPARED);
    await submitted[0]?.answer(PREPARED);

    expect(calls).toEqual([FP_B, FP_A]);
  });
});
