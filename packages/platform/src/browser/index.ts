// The browser implementation of the platform interfaces. Only apps may import it.
export const BROWSER_PLATFORM = 'browser';

export { createBrowserAppPaths } from './app-paths';
export { createBrowserAssetPicker } from './asset-picker';
export type { BrowserAssetPickerOptions, ChooseFiles, FilePickRequest } from './asset-picker';
export { createBrowserExportSink } from './export-sink';
export { createBrowserKeepAwake } from './keep-awake';
export type {
  BrowserKeepAwakeOptions,
  PageVisibility,
  WakeLockLike,
  WakeLockSentinelLike,
} from './keep-awake';
export { createBrowserProjectFiles } from './project-files';
export { createBrowserMediaAccess } from './media-access';
export type { BrowserMediaAccessOptions } from './media-access';
export { browserSupport } from './support';
export type { BrowserSupport } from './support';
export type { FetchFunction } from './http';
export type {
  BrowserStorageOptions,
  LockManagerLike,
  LockManagerProvider,
  OpfsRootProvider,
} from './opfs';
export { sweepStagedFiles } from './staged-sweep';
export type { StagedSweep, StagedSweepOptions } from './staged-sweep';
