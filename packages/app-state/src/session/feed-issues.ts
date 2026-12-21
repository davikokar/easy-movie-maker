import type { Fingerprint } from '@moviemaker/core';
import type { MixFeed, MixFeedIssue } from '@moviemaker/audio';

import type { Diagnostic } from '../store/state';
import type { MediaJobs } from './media-jobs';

export interface FeedIssuesPorts {
  readonly media: Pick<MediaJobs, 'location' | 'prepareAudio'>;
  readonly diagnostics: {
    has(key: string): boolean;
    report(diagnostic: Diagnostic): void;
    dismiss(key: string): void;
  };
}

export interface FeedIssues {
  report(issues: readonly MixFeedIssue[]): void;
  addReopenTarget(target: Pick<MixFeed, 'reopen'>): () => void;
}

function feedKey(code: string, fingerprint: Fingerprint): string {
  return `feed:${code}:${fingerprint}`;
}

export function createFeedIssues(ports: FeedIssuesPorts): FeedIssues {
  const { media, diagnostics } = ports;
  const targets = new Set<{ readonly target: Pick<MixFeed, 'reopen'> }>();
  // A fingerprint with a job live or done this session; a failed job is forgotten, so a later report may retry.
  const jobs = new Set<Fingerprint>();

  function reopenAll(fingerprint: Fingerprint): void {
    for (const entry of [...targets]) {
      if (!targets.has(entry)) continue;
      try {
        entry.target.reopen(fingerprint);
      } catch {
        // One target's failure must not keep the others from reopening.
      }
    }
  }

  function prepare(fingerprint: Fingerprint): void {
    if (jobs.has(fingerprint) || media.location(fingerprint) === undefined) return;
    jobs.add(fingerprint);
    void media.prepareAudio(fingerprint).outcome.then((answer) => {
      if (answer.status !== 'done') {
        jobs.delete(fingerprint);
        if (answer.status === 'failed') {
          diagnostics.report({
            key: `prepared-audio-failed:${fingerprint}`,
            kind: 'job',
            code: answer.code,
            message: `Preparing the audio failed: ${answer.message}`,
            fingerprint,
          });
        }
        return;
      }
      diagnostics.dismiss(feedKey('not-prepared', fingerprint));
      if (answer.output.audio === 'prepared') reopenAll(fingerprint);
    });
  }

  return {
    report(issues) {
      for (const issue of issues) {
        const key = feedKey(issue.code, issue.fingerprint);
        if (!diagnostics.has(key)) {
          diagnostics.report({
            key,
            kind: 'feed',
            code: issue.code,
            message: issue.message,
            fingerprint: issue.fingerprint,
          });
        }
        if (issue.code === 'not-prepared') prepare(issue.fingerprint);
      }
    },
    addReopenTarget(target) {
      const entry = { target };
      targets.add(entry);
      return () => {
        targets.delete(entry);
      };
    },
  };
}
