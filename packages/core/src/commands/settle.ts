import type { Project } from '../model/index';
import { settleAnchors } from './anchors';
import { applied, rejected, sequenceDurations } from './guards';
import { restoreMinimumDurations } from './minimum-duration';
import type { CommandResult, Notice } from './types';

/** C7: what every command that changes the sequence runs after its own change: C6, then A1 to A4. Undefined when the movie would be too long to place. */
function settle(
  before: Project,
  after: Project,
): { readonly project: Project; readonly notices: readonly Notice[] } | undefined {
  const minimum = restoreMinimumDurations(after, sequenceDurations(after));
  const anchors = settleAnchors(before, minimum.project);
  if (anchors === undefined) return undefined;
  return { project: anchors.project, notices: [...minimum.notices, ...anchors.notices] };
}

/** The result of a command that changed the sequence: `after`, settled, or a `sequence-too-long` rejection. */
export function settledResult(
  before: Project,
  after: Project,
  created: readonly string[] = [],
): CommandResult {
  const settled = settle(before, after);
  if (settled === undefined) {
    return rejected({ code: 'sequence-too-long', maximum: Number.MAX_SAFE_INTEGER });
  }
  return applied(settled.project, settled.notices, created);
}
