import { describe, expect, expectTypeOf, it } from 'vitest';

import { MAX_PROJECT_FILE_BYTES, PACKAGE_NAME, PlatformUsageError } from './index';
import type {
  AbortOptions,
  AppArea,
  AppPaths,
  AppStore,
  AssetChoice,
  AssetPicker,
  ByteWriter,
  ExportedFile,
  ExportRequest,
  ExportSink,
  ExportWriter,
  KeepAwake,
  KeepAwakeHold,
  MediaAccess,
  MediaReader,
  PickedAsset,
  PlatformFailure,
  PlatformFailureCode,
  PlatformResult,
  PlatformUsageErrorCode,
  ProjectEntry,
  ProjectFiles,
  ProjectText,
  StoredFile,
  StoreWriter,
} from './index';

// Compile-time exhaustiveness: a missing or extra code fails typecheck.
const FAILURE_CODES: Record<PlatformFailureCode, true> = {
  'not-found': true,
  'permission-denied': true,
  cancelled: true,
  aborted: true,
  unsupported: true,
  changed: true,
  'too-large': true,
  'no-space': true,
  'io-error': true,
};

const USAGE_CODES: Record<PlatformUsageErrorCode, true> = {
  'invalid-range': true,
  'invalid-name': true,
  closed: true,
  busy: true,
};

describe('platform entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/platform');
  });

  it('has the nine failure codes of the contract', () => {
    expect(Object.keys(FAILURE_CODES).sort()).toEqual([
      'aborted',
      'cancelled',
      'changed',
      'io-error',
      'no-space',
      'not-found',
      'permission-denied',
      'too-large',
      'unsupported',
    ]);
  });

  it('caps a project file at 64 MiB', () => {
    expect(MAX_PROJECT_FILE_BYTES).toBe(67_108_864);
  });
});

describe('PlatformUsageError', () => {
  it('is a RangeError that carries its code and message', () => {
    const error = new PlatformUsageError('closed', 'reader is closed');

    expect(error).toBeInstanceOf(RangeError);
    expect(error).toMatchObject({
      name: 'PlatformUsageError',
      code: 'closed',
      message: 'reader is closed',
    });
    expect(Object.keys(USAGE_CODES)).toEqual(['invalid-range', 'invalid-name', 'closed', 'busy']);
  });
});

describe('result model (types)', () => {
  it('is plain data that survives structuredClone', () => {
    const failed: PlatformResult<number> = {
      ok: false,
      failure: { code: 'not-found', message: 'nothing at /a' },
    };
    const succeeded: PlatformResult<number> = { ok: true, value: 3 };

    expect(structuredClone(failed)).toEqual(failed);
    expect(structuredClone(succeeded)).toEqual(succeeded);
  });

  it('narrows on ok', () => {
    expectTypeOf<Extract<PlatformResult<number>, { ok: true }>>().toEqualTypeOf<{
      readonly ok: true;
      readonly value: number;
    }>();
    expectTypeOf<Extract<PlatformResult<number>, { ok: false }>>().toEqualTypeOf<{
      readonly ok: false;
      readonly failure: PlatformFailure;
    }>();
    expectTypeOf<PlatformFailure['code']>().toEqualTypeOf<PlatformFailureCode>();
    expectTypeOf<PlatformFailure['message']>().toBeString();
    expectTypeOf<PlatformUsageError['code']>().toEqualTypeOf<PlatformUsageErrorCode>();
    expectTypeOf<AbortOptions>().toEqualTypeOf<{ readonly signal?: AbortSignal }>();
  });
});

describe('MediaAccess (types)', () => {
  it('opens a location into a reader of fresh buffers', () => {
    expectTypeOf<MediaAccess['open']>().toEqualTypeOf<
      (location: string, options?: AbortOptions) => Promise<PlatformResult<MediaReader>>
    >();
    expectTypeOf<MediaReader['size']>().toBeNumber();
    expectTypeOf<MediaReader['read']>().toEqualTypeOf<
      (
        start: number,
        end: number,
        options?: AbortOptions,
      ) => Promise<PlatformResult<Uint8Array<ArrayBuffer>>>
    >();
    expectTypeOf<MediaReader['close']>().toEqualTypeOf<() => void>();
  });
});

describe('AppPaths (types)', () => {
  it('gives a store per area, and a store gives named files', () => {
    expectTypeOf<AppArea>().toEqualTypeOf<'data' | 'cache' | 'recovery'>();
    expectTypeOf<AppPaths['store']>().toEqualTypeOf<(area: AppArea) => AppStore>();
    expectTypeOf<AppStore['location']>().toEqualTypeOf<(name: string) => string>();
    expectTypeOf<AppStore['create']>().toEqualTypeOf<
      (name: string) => Promise<PlatformResult<StoreWriter>>
    >();
    expectTypeOf<AppStore['list']>().toEqualTypeOf<
      () => Promise<PlatformResult<readonly StoredFile[]>>
    >();
    expectTypeOf<AppStore['delete']>().toEqualTypeOf<
      (name: string) => Promise<PlatformResult<undefined>>
    >();
    expectTypeOf<StoredFile>().toEqualTypeOf<{
      readonly name: string;
      readonly size: number;
      readonly modified: number;
    }>();
  });
});

describe('writers (types)', () => {
  it('write at a position and close to the writer-specific value', () => {
    expectTypeOf<ByteWriter<number>['write']>().toEqualTypeOf<
      (position: number, data: Uint8Array) => Promise<PlatformResult<undefined>>
    >();
    expectTypeOf<ByteWriter<number>['close']>().toEqualTypeOf<
      () => Promise<PlatformResult<number>>
    >();
    expectTypeOf<ByteWriter<number>['abort']>().toEqualTypeOf<() => Promise<void>>();
    expectTypeOf<StoreWriter>().toEqualTypeOf<ByteWriter<StoredFile>>();
    expectTypeOf<ExportWriter>().toEqualTypeOf<ByteWriter<ExportedFile>>();
  });
});

describe('ExportSink (types)', () => {
  it('opens a writer for an mp4 or webm request', () => {
    expectTypeOf<ExportSink['open']>().toEqualTypeOf<
      (request: ExportRequest) => Promise<PlatformResult<ExportWriter>>
    >();
    expectTypeOf<ExportRequest>().toEqualTypeOf<{
      readonly suggestedName: string;
      readonly mimeType: 'video/mp4' | 'video/webm';
    }>();
    expectTypeOf<ExportedFile>().toEqualTypeOf<{
      readonly location: string;
      readonly displayName: string;
    }>();
  });
});

describe('KeepAwake (types)', () => {
  it('acquires a hold that is released synchronously', () => {
    expectTypeOf<KeepAwake['acquire']>().toEqualTypeOf<
      () => Promise<PlatformResult<KeepAwakeHold>>
    >();
    expectTypeOf<KeepAwakeHold['release']>().toEqualTypeOf<() => void>();
  });
});

describe('ProjectFiles (types)', () => {
  it('lists, chooses, reads, and writes project entries', () => {
    expectTypeOf<ProjectFiles['list']>().toEqualTypeOf<
      () => Promise<PlatformResult<readonly ProjectEntry[]>>
    >();
    expectTypeOf<ProjectFiles['chooseToOpen']>().toEqualTypeOf<
      () => Promise<PlatformResult<ProjectEntry>>
    >();
    expectTypeOf<ProjectFiles['chooseToSave']>().toEqualTypeOf<
      (suggestedName: string) => Promise<PlatformResult<ProjectEntry>>
    >();
    expectTypeOf<ProjectFiles['read']>().toEqualTypeOf<
      (location: string) => Promise<PlatformResult<ProjectText>>
    >();
    expectTypeOf<ProjectFiles['write']>().toEqualTypeOf<
      (location: string, text: string) => Promise<PlatformResult<ProjectEntry>>
    >();
    expectTypeOf<ProjectEntry>().toEqualTypeOf<{
      readonly location: string;
      readonly name: string;
      readonly modified: number;
    }>();
    expectTypeOf<ProjectText>().toEqualTypeOf<{
      readonly entry: ProjectEntry;
      readonly text: string;
    }>();
  });
});

describe('AssetPicker (types)', () => {
  it('picks one or more assets for a choice', () => {
    expectTypeOf<AssetChoice>().toEqualTypeOf<'visual' | 'audio'>();
    expectTypeOf<AssetPicker['pick']>().toEqualTypeOf<
      (choice: AssetChoice) => Promise<PlatformResult<readonly PickedAsset[]>>
    >();
    expectTypeOf<PickedAsset>().toEqualTypeOf<{
      readonly location: string;
      readonly name: string;
      readonly size: number;
      readonly mimeType: string;
    }>();
  });
});
