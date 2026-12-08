import type { PlatformResult } from '../index';
import {
  aborted,
  attempt,
  defaultOpfsRoot,
  isNotFound,
  resolveLocks,
  stagedLockName,
  TEMPORARY_FOLDER,
} from './opfs';
import type { BrowserStorageOptions, LockManagerLike } from './opfs';

export interface StagedSweep {
  /** Staged files of dead writers that were deleted. */
  readonly removed: number;
  /** Staged files whose writer is alive, in this page, another tab, or a worker. */
  readonly kept: number;
  /** Staged files that could not be locked or deleted; the next sweep tries again. */
  readonly failed: number;
}

export interface StagedSweepOptions extends BrowserStorageOptions {
  readonly signal?: AbortSignal;
}

// A writer names its staged file with `crypto.randomUUID()`; anything else in `.tmp/` is not one.
const STAGED_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

type FileOutcome = 'removed' | 'kept' | 'gone';

/** Deletes `name` only while holding its lock, so a live writer's file is never touched. */
async function sweepOne(
  locks: LockManagerLike,
  directory: FileSystemDirectoryHandle,
  name: string,
): Promise<FileOutcome> {
  let outcome: FileOutcome = 'kept';
  await locks.request(
    stagedLockName(name),
    { mode: 'exclusive', ifAvailable: true },
    async (lock) => {
      if (!lock) return;
      try {
        await directory.removeEntry(name);
        outcome = 'removed';
      } catch (error) {
        if (!isNotFound(error)) throw error;
        outcome = 'gone';
      }
    },
  );
  return outcome;
}

/** Deletes every staged file in `.tmp/` that no live writer holds; `unsupported` without Web Locks, which then delete nothing. */
export async function sweepStagedFiles(
  options: StagedSweepOptions = {},
): Promise<PlatformResult<StagedSweep>> {
  const locks = resolveLocks(options);
  if (!locks) {
    return {
      ok: false,
      failure: {
        code: 'unsupported',
        message: 'Web Locks are not available, so a live writer cannot be told from a dead one',
      },
    };
  }
  const { signal } = options;
  if (signal?.aborted) return aborted('The sweep was aborted');

  const root = await attempt(options.root ?? defaultOpfsRoot);
  if (!root.ok) return root;
  const listed = await attempt(async () => {
    let directory: FileSystemDirectoryHandle;
    try {
      directory = await root.value.getDirectoryHandle(TEMPORARY_FOLDER);
    } catch (error) {
      if (isNotFound(error)) return undefined;
      throw error;
    }
    const names: string[] = [];
    for await (const [name, handle] of directory.entries()) {
      if (handle.kind === 'file' && STAGED_NAME.test(name)) names.push(name);
    }
    return { directory, names };
  });
  if (!listed.ok) return listed;
  if (!listed.value) return { ok: true, value: { removed: 0, kept: 0, failed: 0 } };
  const { directory, names } = listed.value;

  let removed = 0;
  let kept = 0;
  let failed = 0;
  for (const name of names) {
    if (signal?.aborted) return aborted('The sweep was aborted');
    const swept = await attempt(() => sweepOne(locks, directory, name));
    if (!swept.ok) failed += 1;
    else if (swept.value === 'removed') removed += 1;
    else if (swept.value === 'kept') kept += 1;
  }
  return { ok: true, value: { removed, kept, failed } };
}
