import { checkStoreName } from '../index';
import type { PlatformFailure } from '../index';

export const OPFS_FOLDERS = ['data', 'cache', 'recovery', 'exports', 'projects', 'media'] as const;
export type OpfsFolder = (typeof OPFS_FOLDERS)[number];

const OPFS_PREFIX = 'opfs:';
// Control characters, which no served location contains.
const CONTROL_CHARACTERS = /\p{Cc}/u;

/** Where a file of the origin private file system is read: `opfs:<folder>/<name>`. Throws 'invalid-name'. */
export function opfsLocation(folder: OpfsFolder, name: string): string {
  checkStoreName(name);
  return `${OPFS_PREFIX}${folder}/${name}`;
}

export type ParsedLocation =
  | { readonly kind: 'opfs'; readonly folder: OpfsFolder; readonly name: string }
  | { readonly kind: 'http'; readonly path: string }
  | { readonly kind: 'refused'; readonly failure: PlatformFailure };

function refused(message: string): ParsedLocation {
  return { kind: 'refused', failure: { code: 'permission-denied', message } };
}

function isOpfsFolder(value: string): value is OpfsFolder {
  return (OPFS_FOLDERS as readonly string[]).includes(value);
}

export function isStoreName(name: string): boolean {
  try {
    checkStoreName(name);
    return true;
  } catch {
    return false;
  }
}

function isServedPath(path: string): boolean {
  if (CONTROL_CHARACTERS.test(path) || /[\\?#]/.test(path)) return false;
  return path
    .slice(1)
    .split('/')
    .every((segment) => {
      if (segment === '') return false;
      try {
        const decoded = decodeURIComponent(segment);
        return decoded !== '.' && decoded !== '..' && !/[/\\]/.test(decoded);
      } catch {
        return false;
      }
    });
}

/** Decides what a location is before any I/O; a location that is neither served kind is refused. */
export function parseLocation(location: string): ParsedLocation {
  if (location.startsWith(OPFS_PREFIX)) {
    const rest = location.slice(OPFS_PREFIX.length);
    const slash = rest.indexOf('/');
    const folder = slash < 0 ? '' : rest.slice(0, slash);
    const name = rest.slice(slash + 1);
    if (!isOpfsFolder(folder) || !isStoreName(name)) {
      return refused(`Not a stored file location: ${JSON.stringify(location)}`);
    }
    return { kind: 'opfs', folder, name };
  }
  if (location.startsWith('/') && isServedPath(location)) {
    return { kind: 'http', path: location };
  }
  return refused(`Not a location this implementation serves: ${JSON.stringify(location)}`);
}
