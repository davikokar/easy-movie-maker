export const PACKAGE_NAME = '@moviemaker/platform';

export { PlatformUsageError } from './result';
export type {
  AbortOptions,
  PlatformFailure,
  PlatformFailureCode,
  PlatformResult,
  PlatformUsageErrorCode,
} from './result';
export { checkRange, checkStoreName } from './checks';
export type { MediaAccess, MediaReader } from './media-access';
export type { AppArea, AppPaths, AppStore, StoredFile, StoreWriter } from './app-paths';
export type { ByteWriter } from './writer';
export type { ExportedFile, ExportRequest, ExportSink, ExportWriter } from './export-sink';
export type { KeepAwake, KeepAwakeHold } from './keep-awake';
export { MAX_PROJECT_FILE_BYTES } from './project-files';
export type { ProjectEntry, ProjectFiles, ProjectText } from './project-files';
export type { AssetChoice, AssetPicker, PickedAsset } from './asset-picker';
