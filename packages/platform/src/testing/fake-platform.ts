import type { AppPaths } from '../index';
import { createFakeAppPaths } from './fake-app-paths';
import { createFakeAssetPicker } from './fake-asset-picker';
import type { FakeAssetPicker } from './fake-asset-picker';
import { createFakeExportSink } from './fake-export-sink';
import type { FakeExportSink } from './fake-export-sink';
import { createFakeKeepAwake } from './fake-keep-awake';
import type { FakeKeepAwake } from './fake-keep-awake';
import { createFakeMediaAccess } from './fake-media-access';
import type { FakeMediaAccess } from './fake-media-access';
import { createFakeProjectFiles } from './fake-project-files';
import type { FakeProjectFiles } from './fake-project-files';
import { createMemoryFiles } from './memory-files';
import type { MemoryFiles, MemoryFilesOptions } from './memory-files';

/** All six fakes over one in-memory file store, so a location from one is readable through `mediaAccess`. */
export interface FakePlatform {
  readonly memory: MemoryFiles;
  readonly mediaAccess: FakeMediaAccess;
  readonly appPaths: AppPaths;
  readonly exportSink: FakeExportSink;
  readonly keepAwake: FakeKeepAwake;
  readonly projectFiles: FakeProjectFiles;
  readonly assetPicker: FakeAssetPicker;
}

export function createFakePlatform(options?: MemoryFilesOptions): FakePlatform {
  const memory = createMemoryFiles(options);
  return {
    memory,
    mediaAccess: createFakeMediaAccess(memory),
    appPaths: createFakeAppPaths(memory),
    exportSink: createFakeExportSink(memory),
    keepAwake: createFakeKeepAwake(),
    projectFiles: createFakeProjectFiles(memory),
    assetPicker: createFakeAssetPicker(memory),
  };
}
