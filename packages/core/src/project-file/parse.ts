import type { Project } from '../model/index';
import type { ProjectFileError, ProjectFileErrorCode, ProjectIssue } from './errors';
import { CURRENT_SCHEMA_VERSION, MIGRATIONS, runMigrations } from './migrations';
import type { Migration } from './migrations';
import { checkProject, findForbiddenKeys } from './schema';
import { validateProject } from './validate';

export interface ReadOnlyReason {
  readonly code: 'newer-schema-version';
  readonly fileVersion: number;
  readonly supportedVersion: number;
}

export type ProjectFileResult =
  | {
      readonly ok: true;
      readonly project: Project;
      /** Present when the file is newer than this app: it must not be edited or saved. */
      readonly readOnly?: ReadOnlyReason;
      /** Present when an older file was upgraded by the migration chain. */
      readonly migratedFrom?: number;
    }
  | { readonly ok: false; readonly error: ProjectFileError };

function failure(
  code: ProjectFileErrorCode,
  issues: readonly ProjectIssue[],
  fileVersion?: number,
): ProjectFileResult {
  const error: ProjectFileError =
    fileVersion === undefined ? { code, issues } : { code, fileVersion, issues };
  return { ok: false, error };
}

function schemaVersionIssue(raw: Readonly<Record<string, unknown>>): ProjectIssue | undefined {
  if (!Object.hasOwn(raw, 'schemaVersion')) {
    return { code: 'invalid-type', path: ['schemaVersion'], message: 'schemaVersion: missing' };
  }
  const version = raw.schemaVersion;
  if (typeof version !== 'number') {
    return {
      code: 'invalid-type',
      path: ['schemaVersion'],
      message: 'schemaVersion: expected a number',
    };
  }
  if (!Number.isSafeInteger(version) || version <= 0) {
    return {
      code: 'out-of-range',
      path: ['schemaVersion'],
      message: `schemaVersion: expected a positive safe integer, got ${version}`,
    };
  }
  return undefined;
}

/** `parseProjectFile` with the current version and the migration chain as parameters, so tests can use a longer chain. */
export function parseProjectFileWith(
  text: string,
  currentVersion: number,
  chain: readonly Migration[],
): ProjectFileResult {
  // A platform's decoder may leave a byte-order mark in front of the JSON.
  const source = text.startsWith('\uFEFF') ? text.slice(1) : text;

  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return failure('invalid-json', [
      { code: 'invalid-format', path: [], message: `$: not valid JSON: ${reason}` },
    ]);
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return failure('not-a-project', [
      { code: 'invalid-type', path: [], message: '$: expected a JSON object' },
    ]);
  }
  const raw = parsed as Record<string, unknown>;

  const versionIssue = schemaVersionIssue(raw);
  if (versionIssue !== undefined) return failure('invalid-schema-version', [versionIssue]);
  const fileVersion = raw.schemaVersion as number;
  const isNewer = fileVersion > currentVersion;
  const rejection: ProjectFileErrorCode = isNewer ? 'unreadable-newer-version' : 'invalid-project';

  const forbidden = findForbiddenKeys(raw);
  if (forbidden.length > 0) return failure(rejection, forbidden, fileVersion);

  let current = raw;
  let migratedFrom: number | undefined;
  if (fileVersion < currentVersion) {
    const migrated = runMigrations(raw, fileVersion, currentVersion, chain);
    if (!migrated.ok) {
      return failure(
        'migration-failed',
        [
          {
            code: 'invalid-value',
            path: ['schemaVersion'],
            message: `schemaVersion: ${migrated.message}`,
          },
        ],
        fileVersion,
      );
    }
    current = migrated.raw;
    migratedFrom = fileVersion;
  }

  const checked = checkProject(current, isNewer ? 'lenient' : 'strict');
  if (!checked.ok) return failure(rejection, checked.issues, fileVersion);

  const invariantIssues = validateProject(checked.project);
  if (invariantIssues.length > 0) return failure(rejection, invariantIssues, fileVersion);

  if (isNewer) {
    const readOnly: ReadOnlyReason = {
      code: 'newer-schema-version',
      fileVersion,
      supportedVersion: currentVersion,
    };
    return { ok: true, project: checked.project, readOnly };
  }
  if (migratedFrom !== undefined) return { ok: true, project: checked.project, migratedFrom };
  return { ok: true, project: checked.project };
}

/** Loads `.mmproj` text (F2 to F5, F7): every failure is a result, nothing is thrown. */
export function parseProjectFile(text: string): ProjectFileResult {
  return parseProjectFileWith(text, CURRENT_SCHEMA_VERSION, MIGRATIONS);
}
