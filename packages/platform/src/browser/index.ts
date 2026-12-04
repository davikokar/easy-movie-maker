// The browser implementation of the platform interfaces. Only apps may import it.
export const BROWSER_PLATFORM = 'browser';

export { createBrowserAppPaths } from './app-paths';
export { createBrowserExportSink } from './export-sink';
export { createBrowserProjectFiles } from './project-files';
export { createBrowserMediaAccess } from './media-access';
export type { BrowserMediaAccessOptions } from './media-access';
export type { FetchFunction } from './http';
export type { BrowserStorageOptions, OpfsRootProvider } from './opfs';
