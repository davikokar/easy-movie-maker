import type { PlatformResult } from './result';
import type { ByteWriter } from './writer';

export type AppArea = 'data' | 'cache' | 'recovery';

/** The app's own data, cache, and recovery storage. Works on any thread. */
export interface AppPaths {
  /** No I/O. */
  store(area: AppArea): AppStore;
}

export interface AppStore {
  /** Where MediaAccess reads `name`. Throws 'invalid-name'. */
  location(name: string): string;
  /** `name` is listed and readable only once the writer's close resolves. */
  create(name: string): Promise<PlatformResult<StoreWriter>>;
  /** Every closed file of the area, in no particular order. */
  list(): Promise<PlatformResult<readonly StoredFile[]>>;
  /** A missing name is not a failure. */
  delete(name: string): Promise<PlatformResult<undefined>>;
}

export interface StoredFile {
  readonly name: string;
  readonly size: number;
  /** Milliseconds since 1970-01-01 UTC. */
  readonly modified: number;
}

export type StoreWriter = ByteWriter<StoredFile>;
