import type {
  AppPaths,
  AssetPicker,
  ExportSink,
  KeepAwake,
  MediaAccess,
  ProjectFiles,
} from '@moviemaker/platform';
import {
  createBrowserAppPaths,
  createBrowserAssetPicker,
  createBrowserExportSink,
  createBrowserKeepAwake,
  createBrowserMediaAccess,
  createBrowserProjectFiles,
} from '@moviemaker/platform/browser';

export interface BrowserPlatform {
  readonly mediaAccess: MediaAccess;
  readonly appPaths: AppPaths;
  readonly exportSink: ExportSink;
  readonly keepAwake: KeepAwake;
  readonly projectFiles: ProjectFiles;
  readonly assetPicker: AssetPicker;
}

// The page's own implementations; a worker creates its own MediaAccess and AppPaths.
export function createBrowserPlatform(): BrowserPlatform {
  return {
    mediaAccess: createBrowserMediaAccess(),
    appPaths: createBrowserAppPaths(),
    exportSink: createBrowserExportSink(),
    keepAwake: createBrowserKeepAwake(),
    projectFiles: createBrowserProjectFiles(),
    assetPicker: createBrowserAssetPicker(),
  };
}
