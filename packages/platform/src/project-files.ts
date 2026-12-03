import type { PlatformResult } from './result';

export const MAX_PROJECT_FILE_BYTES = 64 * 1024 * 1024;

/** The .mmproj files. UI thread. */
export interface ProjectFiles {
  /** Desktop: recent projects. Android and browser: every project in app storage. Newest first. */
  list(): Promise<PlatformResult<readonly ProjectEntry[]>>;
  /** Desktop: an open dialog. Android and browser: 'unsupported'; the UI chooses from list(). */
  chooseToOpen(): Promise<PlatformResult<ProjectEntry>>;
  /** Desktop: a save dialog. Android and browser: a new unused location, with no UI. */
  chooseToSave(suggestedName: string): Promise<PlatformResult<ProjectEntry>>;
  /** The whole file as UTF-8 text. */
  read(location: string): Promise<PlatformResult<ProjectText>>;
  /** Replaces the file's content atomically. */
  write(location: string, text: string): Promise<PlatformResult<ProjectEntry>>;
}

export interface ProjectEntry {
  readonly location: string;
  /** The file name without its folder, for the UI. */
  readonly name: string;
  /** Milliseconds since 1970-01-01 UTC; 0 for a location not yet written. */
  readonly modified: number;
}

export interface ProjectText {
  readonly entry: ProjectEntry;
  readonly text: string;
}
