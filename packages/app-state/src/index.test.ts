import { describe, expect, expectTypeOf, it } from 'vitest';

import * as root from './index';
import {
  createExportController,
  DIAGNOSTIC_LIMIT,
  EXPORT_PRESETS,
  EXPORT_SETTINGS_1080P,
  exportPresetChoices,
  NOTICE_LIMIT,
  PACKAGE_NAME,
  startExportWorker,
} from './index';
import type { PreviewClockReading } from '@moviemaker/audio';
import type { AssetPlatform, Fingerprint, ReadOnlyReason } from '@moviemaker/core';
import type { JobKind, JobPort, MediaCapabilities } from '@moviemaker/media';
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
  ExportCancelAnswer,
  ExportController,
  ExportControllerOptions,
  ExportEnding,
  ExportFailure,
  ExportFailureCode,
  ExportOutcome,
  ExportPreset,
  ExportPresetAvailability,
  ExportPresetChoice,
  ExportPresetMedia,
  ExportProblem,
  ExportRefusal,
  ExportRun,
  ExportSession,
  ExportSettings,
  ExportStartOptions,
  ExportState,
  ExportWorker,
  ExportWorkerOptions,
  ExportWorkerPort,
  JobWorker,
  MediaJob,
  MediaJobAnswer,
  MediaJobOptions,
  MediaJobs,
  OpenDocument,
  PlaybackAnswer,
  PlaybackAudioPorts,
  PlaybackController,
  PlaybackCounters,
  PlaybackEnginePort,
  PlaybackFeeder,
  PlaybackOptions,
  PlaybackRefusal,
  PlaybackScheduler,
  PlaybackSession,
  PlaybackSilence,
  PlaybackSound,
  PlaybackStart,
  PlaybackState,
  PlaybackStats,
  PlaybackStatus,
  RecoveryOffer,
  SessionTimers,
  StagedSweepResult,
} from './index';

describe('app-state entry point', () => {
  it('exposes its package name', () => {
    const name = PACKAGE_NAME;

    expect(name).toBe('@moviemaker/app-state');
  });

  it('exports exactly the values of the store interface, the session factory, the playback and export controllers with their constants, the export worker, the export presets, and the package name', () => {
    expect(Object.keys(root).sort()).toEqual([
      'DIAGNOSTIC_LIMIT',
      'EXPORT_PRESETS',
      'EXPORT_SETTINGS_1080P',
      'NOTICE_LIMIT',
      'PACKAGE_NAME',
      'PLAYBACK_FEED_POLL_MS',
      'PLAYBACK_LATE_AFTER_US',
      'PLAYBACK_MAX_HOST_RECOVERIES',
      'PLAYBACK_MAX_PLAY_RETRIES',
      'createExportController',
      'createPlaybackController',
      'exportPresetChoices',
      'selectCanRedo',
      'selectCanUndo',
      'selectGestureActive',
      'selectRedoName',
      'selectRevision',
      'selectUndoName',
      'startAppSession',
      'startExportWorker',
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
      'document' | 'platform' | 'job' | 'feed' | 'engine' | 'playback' | 'export'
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
      | 'store'
      | 'documents'
      | 'media'
      | 'reportFeedIssues'
      | 'addReopenTarget'
      | 'updateCapabilities'
      | 'close'
    >();
    expectTypeOf<AppSession<number>['updateCapabilities']>().toEqualTypeOf<
      (profile: number) => void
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

  it('exports the playback controller’s factory, its four constants with their values, and its types', () => {
    expect(typeof root.createPlaybackController).toBe('function');
    expect([
      root.PLAYBACK_LATE_AFTER_US,
      root.PLAYBACK_MAX_PLAY_RETRIES,
      root.PLAYBACK_MAX_HOST_RECOVERIES,
      root.PLAYBACK_FEED_POLL_MS,
    ]).toEqual([45_000, 3, 3, 100]);
    expectTypeOf<PlaybackStatus>().toEqualTypeOf<'paused' | 'starting' | 'playing' | 'ended'>();
    expectTypeOf<PlaybackRefusal>().toEqualTypeOf<
      'no-document' | 'scrubbing' | 'no-scrub' | 'empty' | 'disposed'
    >();
    expectTypeOf<PlaybackSilence>().toEqualTypeOf<
      'no-audio-ports' | 'not-started' | 'wrong-sample-rate' | 'unsupported' | 'host-failed'
    >();
    expectTypeOf<PlaybackSound>().toEqualTypeOf<
      | { readonly on: true; readonly mode: 'audio' }
      | { readonly on: false; readonly silence: PlaybackSilence }
    >();
    expectTypeOf<keyof PlaybackState>().toEqualTypeOf<
      'status' | 'scrubbing' | 't' | 'duration' | 'plan' | 'sound' | 'lastReading'
    >();
    expectTypeOf<PlaybackState['lastReading']>().toEqualTypeOf<PreviewClockReading | null>();
    expectTypeOf<keyof PlaybackController>().toEqualTypeOf<
      | 'getState'
      | 'subscribe'
      | 'play'
      | 'pause'
      | 'seek'
      | 'beginScrub'
      | 'scrubTo'
      | 'endScrub'
      | 'setHidden'
      | 'attachEngine'
      | 'readClock'
      | 'counters'
      | 'stats'
      | 'dispose'
    >();
    expectTypeOf<keyof PlaybackOptions<number>>().toEqualTypeOf<
      'session' | 'resolveAsset' | 'audio' | 'scheduler'
    >();
    expectTypeOf<keyof PlaybackSession<number>>().toEqualTypeOf<
      'store' | 'reportFeedIssues' | 'addReopenTarget'
    >();
    expectTypeOf<keyof PlaybackScheduler>().toEqualTypeOf<
      'now' | 'requestFrame' | 'cancelFrame' | 'setTimeout' | 'clearTimeout'
    >();
    expectTypeOf<keyof PlaybackAudioPorts>().toEqualTypeOf<
      'createContext' | 'workletUrl' | 'startFeeder'
    >();
    expectTypeOf<keyof PlaybackEnginePort>().toEqualTypeOf<
      'postMessage' | 'addEventListener' | 'removeEventListener' | 'nextRequestId'
    >();
    expectTypeOf<PlaybackFeeder>().toHaveProperty('terminate');
    expectTypeOf<keyof PlaybackCounters>().toEqualTypeOf<
      | 'posted'
      | 'answered'
      | 'skipped'
      | 'late'
      | 'maxLatenessUs'
      | 'lastLatenessUs'
      | 'waits'
      | 'replaced'
      | 'holds'
      | 'behindClock'
      | 'leadMs'
    >();
    expectTypeOf<keyof PlaybackStats>().toEqualTypeOf<'state' | 'counters' | 'clock' | 'host'>();
    expectTypeOf<PlaybackAnswer>().toEqualTypeOf<
      { readonly ok: true } | { readonly ok: false; readonly refused: PlaybackRefusal }
    >();
    expectTypeOf<Extract<PlaybackStart, { ok: false }>['refused']>().toEqualTypeOf<
      PlaybackRefusal | 'stopped'
    >();
  });

  it('exports neither the controller’s internal seam nor the factories of its three modules', () => {
    for (const name of [
      'createPlaybackControllerWith',
      'createRenderDriver',
      'createRenderSender',
      'createPlanFeed',
      'createAudioPreview',
      'playbackStartTime',
    ]) {
      expect(name in root).toBe(false);
    }
  });

  it('T116: exports the export settings constant, the two functions, and the 17 types', () => {
    expect(EXPORT_SETTINGS_1080P.box).toEqual({ width: 1920, height: 1080 });
    expect(typeof createExportController).toBe('function');
    expect(typeof startExportWorker).toBe('function');
    expectTypeOf<ExportSettings>().toEqualTypeOf<typeof EXPORT_SETTINGS_1080P>();
    expectTypeOf<keyof ExportController>().toEqualTypeOf<
      'getState' | 'subscribe' | 'start' | 'cancel' | 'dispose'
    >();
    expectTypeOf<keyof ExportControllerOptions<number>>().toEqualTypeOf<
      | 'session'
      | 'resolveAsset'
      | 'exportSink'
      | 'keepAwake'
      | 'soundSource'
      | 'startExportWorker'
      | 'timers'
    >();
    expectTypeOf<ExportSession<number>['store']>().toEqualTypeOf<AppStateStore<number>>();
    expectTypeOf<keyof ExportStartOptions>().toEqualTypeOf<'name' | 'acceptProblems'>();
    expectTypeOf<ExportState['status']>().toEqualTypeOf<
      | 'idle'
      | 'checking'
      | 'opening'
      | 'preparing'
      | 'encoding'
      | 'finishing'
      | 'cancelling'
      | 'done'
      | 'cancelled'
      | 'failed'
    >();
    expectTypeOf<ExportEnding['status']>().toEqualTypeOf<'done' | 'cancelled' | 'failed'>();
    expectTypeOf<ExportRun['number']>().toEqualTypeOf<number>();
    expectTypeOf<ExportFailure['code']>().toEqualTypeOf<ExportFailureCode>();
    expectTypeOf<ExportProblem['code']>().toExtend<string>();
    expectTypeOf<ExportCancelAnswer>().toExtend<{ readonly status: string }>();
    expectTypeOf<ExportOutcome>().toExtend<{ readonly status: string }>();
    expectTypeOf<ExportRefusal>().toExtend<string>();
    expectTypeOf<ExportWorker>().toHaveProperty('terminate');
    expectTypeOf<keyof ExportWorkerOptions>().toExtend<
      'access' | 'appPaths' | 'frameSource' | 'soundSource'
    >();
    expectTypeOf<ExportWorkerPort>().toHaveProperty('postMessage');
  });

  it('T116: exports neither the controller’s seams nor the encode loop nor the size and frame count functions', () => {
    for (const name of [
      'createExportControllerWith',
      'startExportWorkerWith',
      'encodeMovie',
      'exportSize',
      'exportFrameCount',
    ]) {
      expect(name in root).toBe(false);
    }
  });

  it('exports the export presets, the one function that answers for them, and four types (Q5.141)', () => {
    expect(EXPORT_PRESETS.map(({ id }) => id)).toEqual(['mp4-h264-1080p30']);
    expect(exportPresetChoices(EXPORT_PRESETS, undefined)).toEqual([
      { preset: EXPORT_PRESETS[0], availability: { status: 'unknown' } },
    ]);
    expectTypeOf<keyof ExportPreset>().toEqualTypeOf<'id' | 'name' | 'settings'>();
    expectTypeOf<ExportPreset['settings']>().toEqualTypeOf<ExportSettings>();
    expectTypeOf<ExportPresetAvailability>().toEqualTypeOf<
      | { readonly status: 'available' }
      | { readonly status: 'unknown' }
      | { readonly status: 'unavailable'; readonly track: 'video' | 'audio' }
    >();
    expectTypeOf<keyof ExportPresetChoice>().toEqualTypeOf<'preset' | 'availability'>();
    expectTypeOf<ExportPresetMedia>().toEqualTypeOf<
      Pick<MediaCapabilities, 'webCodecs' | 'checks'>
    >();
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
