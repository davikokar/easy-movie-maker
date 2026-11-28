import { asAssetId } from '../model/index';
import type { Asset, AssetId, Project } from '../model/index';
import { formatPath } from '../project-file/errors';
import { checkProject } from '../project-file/schema';
import { validateProject } from '../project-file/validate';
import { applied, assertCurrentVersion, invalidArgument } from './guards';
import { drawId, usedIds } from './new-id';
import type { CommandContext, CommandResult, NewAsset } from './types';

/** K1: adds assets to the media library; an asset whose fingerprint the project already has is not added again. */
export function addAssets(
  project: Project,
  assets: readonly NewAsset[],
  context: CommandContext,
): CommandResult {
  assertCurrentVersion(project);

  const used = usedIds(project);
  const owners = new Map<string, AssetId>(
    Object.values(project.assets).map((asset) => [asset.fingerprint, asset.id]),
  );
  const added: [AssetId, Asset][] = [];
  const created: string[] = [];
  for (const asset of assets) {
    const existing = owners.get(asset.fingerprint);
    if (existing !== undefined) {
      created.push(existing);
      continue;
    }
    const id = asAssetId(drawId(used, context.newId));
    owners.set(asset.fingerprint, id);
    added.push([id, { ...asset, id } as Asset]);
    created.push(id);
  }
  if (added.length === 0) return applied(project, [], created);

  const next: Project = {
    ...project,
    assets: { ...project.assets, ...Object.fromEntries(added) },
  };
  const checked = checkProject(next, 'strict');
  const issues = checked.ok ? validateProject(next) : checked.issues;
  if (issues.length > 0) {
    invalidArgument(
      `the assets cannot be stored: ${issues.map((issue) => formatPath(issue.path)).join(', ')}`,
    );
  }
  return applied(next, [], created);
}
