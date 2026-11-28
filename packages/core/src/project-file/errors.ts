export type ProjectIssueCode =
  // one value, from the schema (S rules)
  | 'invalid-type'
  | 'invalid-value'
  | 'invalid-format'
  | 'invalid-micros'
  | 'out-of-range'
  | 'too-few'
  | 'unrecognized-key'
  | 'forbidden-key'
  // several values, from validateProject (I rules)
  | 'duplicate-id'
  | 'asset-key-mismatch'
  | 'duplicate-fingerprint'
  | 'missing-asset'
  | 'asset-kind-mismatch'
  | 'invalid-range'
  | 'fade-exceeds-clip'
  | 'rect-out-of-bounds'
  | 'empty-clip'
  | 'transition-exceeds-clip'
  | 'invalid-timing'
  | 'missing-anchor'
  | 'offset-out-of-range'
  | 'overlap';

/** `path` is the JSON path from the file's root; `message` is for developers and names the path. */
export interface ProjectIssue {
  readonly code: ProjectIssueCode;
  readonly path: readonly (string | number)[];
  readonly message: string;
}

export type ProjectFileErrorCode =
  | 'invalid-json'
  | 'not-a-project'
  | 'invalid-schema-version'
  | 'migration-failed'
  | 'invalid-project'
  | 'unreadable-newer-version';

export interface ProjectFileError {
  readonly code: ProjectFileErrorCode;
  /** Present once the file's `schemaVersion` has been read. */
  readonly fileVersion?: number;
  readonly issues: readonly ProjectIssue[];
}

export type ProjectModelErrorCode =
  | 'not-current-version'
  | 'unknown-id'
  | 'wrong-kind'
  | 'invalid-argument'
  | 'invalid-generated-id'
  | 'gesture-active'
  | 'no-gesture';

// Marks a programming error, like TimingError: the app must not write a version it cannot edit.
export class ProjectModelError extends RangeError {
  readonly code: ProjectModelErrorCode;

  constructor(code: ProjectModelErrorCode, message: string) {
    super(message);
    this.name = 'ProjectModelError';
    this.code = code;
  }
}

/** `['sequence', 3, 'duration']` as `sequence[3].duration`; the empty path as `$`. */
export function formatPath(path: readonly (string | number)[]): string {
  if (path.length === 0) return '$';
  return path
    .map((part, index) =>
      typeof part === 'number' ? `[${part}]` : index === 0 ? part : `.${part}`,
    )
    .join('');
}
