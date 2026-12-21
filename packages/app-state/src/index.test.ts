import { describe, expect, expectTypeOf, it } from 'vitest';

import * as root from './index';
import { DIAGNOSTIC_LIMIT, NOTICE_LIMIT, PACKAGE_NAME } from './index';
import type { ReadOnlyReason } from '@moviemaker/core';
import type { ProjectEntry } from '@moviemaker/platform';

import type {
  AppNotice,
  AppState,
  AppStateStore,
  CommandAnswer,
  Diagnostic,
  DiagnosticKind,
  DiscardOption,
  DocumentController,
  DocumentFailure,
  DocumentResult,
  EditAnswer,
  EditRefusal,
  OpenDocument,
  RecoveryOffer,
} from './index';

describe('app-state entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/app-state');
  });

  it('exports exactly the values of the store interface and the package name (the controller adds types only)', () => {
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

  it('exports the document controller’s types and no controller factory', () => {
    expectTypeOf<DocumentFailure['code']>().toEqualTypeOf<
      | 'unsaved-changes'
      | 'read-only'
      | 'no-document'
      | 'no-recovery'
      | 'busy'
      | 'invalid-file'
      | 'platform'
    >();
    expectTypeOf<DocumentResult<ProjectEntry>>().toExtend<{ readonly ok: boolean }>();
    expectTypeOf<DiscardOption['discard']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<RecoveryOffer['readOnly']>().toEqualTypeOf<ReadOnlyReason | undefined>();
    expectTypeOf<RecoveryOffer['file']>().toEqualTypeOf<ProjectEntry | undefined>();
    expectTypeOf<keyof DocumentController>().toEqualTypeOf<
      | 'newDocument'
      | 'open'
      | 'save'
      | 'saveAs'
      | 'close'
      | 'recovery'
      | 'restore'
      | 'discardRecovery'
    >();
    expect('createDocumentController' in root).toBe(false);
  });

  it('exports no autosave, recovery copy, or timer value: they stay inside the package until the session', () => {
    for (const name of [
      'createAutosave',
      'createRecoveryCopy',
      'AUTOSAVE_INTERVAL_MS',
      'AUTOSAVE_AFTER_ENTRY_MS',
      'RECOVERY_COPY_NAME',
      'NO_RECOVERY_COPY',
    ]) {
      expect(name in root).toBe(false);
    }
  });
});
