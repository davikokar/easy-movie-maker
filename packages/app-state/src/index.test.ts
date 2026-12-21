import { describe, expect, expectTypeOf, it } from 'vitest';

import * as root from './index';
import { DIAGNOSTIC_LIMIT, NOTICE_LIMIT, PACKAGE_NAME } from './index';
import type {
  AppNotice,
  AppState,
  AppStateStore,
  CommandAnswer,
  Diagnostic,
  DiagnosticKind,
  EditAnswer,
  EditRefusal,
  OpenDocument,
} from './index';

describe('app-state entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/app-state');
  });

  it('exports exactly the values of the store interface and the package name', () => {
    expect(Object.keys(root).sort()).toEqual([
      'DIAGNOSTIC_LIMIT',
      'NOTICE_LIMIT',
      'PACKAGE_NAME',
      'selectCanRedo',
      'selectCanUndo',
      'selectGestureActive',
      'selectRedoName',
      'selectRevision',
      'selectUndoName',
    ]);
  });

  it('exports the limits of the notice and diagnostic lists', () => {
    expect([NOTICE_LIMIT, DIAGNOSTIC_LIMIT]).toEqual([20, 50]);
  });

  it('exports the store’s types and no store factory', () => {
    expectTypeOf<EditRefusal>().toEqualTypeOf<
      'no-document' | 'read-only' | 'gesture-active' | 'no-gesture'
    >();
    expectTypeOf<DiagnosticKind>().toEqualTypeOf<
      'document' | 'platform' | 'job' | 'feed' | 'engine'
    >();
    expectTypeOf<EditAnswer>().toExtend<{ readonly ok: boolean }>();
    expectTypeOf<CommandAnswer>().toExtend<{ readonly ok: boolean }>();
    expectTypeOf<AppState<number>['capabilities']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<AppState<number>['document']>().toEqualTypeOf<OpenDocument | undefined>();
    expectTypeOf<AppState<number>['notices']>().toEqualTypeOf<readonly AppNotice[]>();
    expectTypeOf<AppState<number>['diagnostics']>().toEqualTypeOf<readonly Diagnostic[]>();
    expectTypeOf<AppStateStore<number>['getState']>().toBeFunction();
    expect('createAppStateStore' in root).toBe(false);
  });
});
