import { describe, expect, expectTypeOf, it } from 'vitest';

import * as root from './index';
import { DIAGNOSTIC_LIMIT, NOTICE_LIMIT, PACKAGE_NAME } from './index';
import type { AssetPlatform, Fingerprint, ReadOnlyReason } from '@moviemaker/core';
import type { JobKind, JobPort } from '@moviemaker/media';
import type { PlatformResult, ProjectEntry } from '@moviemaker/platform';

import type {
  AppNotice,
  AppSession,
  AppSessionOptions,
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
  JobWorker,
  MediaJob,
  MediaJobAnswer,
  MediaJobOptions,
  MediaJobs,
  OpenDocument,
  RecoveryOffer,
  SessionTimers,
  StagedSweepResult,
} from './index';

describe('app-state entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/app-state');
  });

  it('exports exactly the values of the store interface, the session factory, and the package name (the controller adds types only)', () => {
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
      'startAppSession',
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
      'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback'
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

  it('exports the session’s types and the one factory that makes it', () => {
    expectTypeOf<StagedSweepResult>().toEqualTypeOf<
      PlatformResult<{
        readonly removed: number;
        readonly kept: number;
        readonly failed: number;
      }>
    >();
    expectTypeOf<JobWorker>().toExtend<JobPort>();
    expectTypeOf<JobWorker['terminate']>().toBeFunction();
    expectTypeOf<SessionTimers['now']>().returns.toBeNumber();
    expectTypeOf<AppSessionOptions<number>['assetPlatform']>().toEqualTypeOf<AssetPlatform>();
    expectTypeOf<AppSessionOptions<number>['capabilities']>().toEqualTypeOf<Promise<number>>();
    expectTypeOf<AppSessionOptions<number>['timers']>().toEqualTypeOf<SessionTimers | undefined>();
    expectTypeOf<keyof AppSession<number>>().toEqualTypeOf<
      'store' | 'documents' | 'media' | 'reportFeedIssues' | 'addReopenTarget' | 'close'
    >();
    expectTypeOf<AppSession<number>['store']>().toEqualTypeOf<AppStateStore<number>>();
    expectTypeOf<AppSession<number>['documents']>().toEqualTypeOf<DocumentController>();
    expectTypeOf<keyof MediaJobs>().toEqualTypeOf<
      'probe' | 'thumbnail' | 'prepareAudio' | 'location'
    >();
    expectTypeOf<MediaJobs['location']>().toEqualTypeOf<
      (fingerprint: Fingerprint) => string | undefined
    >();
    expectTypeOf<MediaJob<'probe'>['outcome']>().toEqualTypeOf<Promise<MediaJobAnswer<'probe'>>>();
    expectTypeOf<MediaJobOptions['priority']>().toEqualTypeOf<
      'user' | 'normal' | 'background' | undefined
    >();
    expectTypeOf<Extract<MediaJobAnswer<JobKind>, { status: 'refused' }>['reason']>().toEqualTypeOf<
      'unknown-fingerprint' | 'no-picture' | 'closed'
    >();
    expect(typeof root.startAppSession).toBe('function');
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
