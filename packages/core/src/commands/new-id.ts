import { ProjectModelError } from '../project-file/index';
import { isId } from '../model/ids';
import type { Project } from '../model/index';
import { forEachProjectId } from '../project-file/validate';
import type { IdGenerator } from './types';

/** Every ID a project already uses, whatever the kind of item (I1). */
export function usedIds(project: Project): Set<string> {
  const used = new Set<string>();
  forEachProjectId(project, (id) => used.add(id));
  return used;
}

/** C4: draws one ID from the generator and checks it. `used` grows, so a repeat within one command is caught too. */
export function drawId(used: Set<string>, newId: IdGenerator): string {
  const id: unknown = newId();
  if (typeof id !== 'string' || !isId(id)) {
    throw new ProjectModelError(
      'invalid-generated-id',
      `the ID generator returned ${JSON.stringify(id)}, which is not 1 to 64 letters, digits, "_" or "-"`,
    );
  }
  if (used.has(id)) {
    throw new ProjectModelError('invalid-generated-id', `the ID generator repeated "${id}"`);
  }
  used.add(id);
  return id;
}
