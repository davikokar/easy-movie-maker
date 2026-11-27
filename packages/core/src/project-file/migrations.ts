export const CURRENT_SCHEMA_VERSION = 1;

/** Raw JSON in, raw JSON out: old versions' types are not kept, only the current schema checks the result (F3). */
export interface Migration {
  /** The version this step reads; it returns `from + 1`. */
  readonly from: number;
  readonly migrate: (raw: Readonly<Record<string, unknown>>) => Record<string, unknown>;
}

/** Contiguous from version 1: entry `i` upgrades version `i + 1`. Empty while version 1 is the only one. */
export const MIGRATIONS: readonly Migration[] = [];

export type MigrationResult =
  | { readonly ok: true; readonly raw: Record<string, unknown> }
  | { readonly ok: false; readonly message: string };

/** Runs the steps from the file's version up to `target`; never mutates `raw` itself. */
export function runMigrations(
  raw: Readonly<Record<string, unknown>>,
  fileVersion: number,
  target: number,
  chain: readonly Migration[],
): MigrationResult {
  let current: Readonly<Record<string, unknown>> = raw;
  for (let version = fileVersion; version < target; version += 1) {
    const step = chain.find((candidate) => candidate.from === version);
    if (step === undefined) {
      return { ok: false, message: `no migration from schema version ${version}` };
    }
    let next: Record<string, unknown>;
    try {
      next = step.migrate(current);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return { ok: false, message: `migration from schema version ${version} threw: ${reason}` };
    }
    if (typeof next !== 'object' || next === null || next.schemaVersion !== version + 1) {
      return {
        ok: false,
        message: `migration from schema version ${version} did not return schemaVersion ${version + 1}`,
      };
    }
    current = next;
  }
  return { ok: true, raw: { ...current } };
}
