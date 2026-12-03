import type { PlatformResult } from './result';

/** Prevents the device from sleeping during an export. UI thread. */
export interface KeepAwake {
  acquire(): Promise<PlatformResult<KeepAwakeHold>>;
}

export interface KeepAwakeHold {
  /** Idempotent. The device may sleep once every hold is released. */
  release(): void;
}
