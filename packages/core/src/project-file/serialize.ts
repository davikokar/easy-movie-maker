import type { Project } from '../model/index';
import { ProjectModelError } from './errors';
import { CURRENT_SCHEMA_VERSION } from './migrations';

/** Objects get their keys sorted, with `schemaVersion` first at the root, so equal projects give equal text (F6). */
function canonical(value: unknown, isRoot: boolean): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => canonical(item, false));
  if (typeof value !== 'object' || value === null) return value;

  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  if (isRoot) keys.sort((a, b) => Number(b === 'schemaVersion') - Number(a === 'schemaVersion'));
  // `fromEntries` defines own properties, so even a `__proto__` key stays a plain key.
  return Object.fromEntries(keys.map((key) => [key, canonical(record[key], false)]));
}

/** `.mmproj` text of the current version; refuses any other version so a lenient read is never written back (F6). */
export function serializeProject(project: Project): string {
  if (project.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    throw new ProjectModelError(
      'not-current-version',
      `cannot write schema version ${project.schemaVersion}; this app writes version ${CURRENT_SCHEMA_VERSION}`,
    );
  }
  return `${JSON.stringify(canonical(project, true), null, 2)}\n`;
}
