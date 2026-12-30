export const PACKAGE_NAME = '@moviemaker/app-state';

export { DIAGNOSTIC_LIMIT, NOTICE_LIMIT } from './store/state';
export type {
  AppNotice,
  AppState,
  AppStateStore,
  CommandAnswer,
  Diagnostic,
  DiagnosticKind,
  EditAnswer,
  EditRefusal,
  OpenDocument,
} from './store/state';
export {
  selectCanRedo,
  selectCanUndo,
  selectGestureActive,
  selectRedoName,
  selectRevision,
  selectUndoName,
} from './store/selectors';
export type {
  DiscardOption,
  DocumentController,
  DocumentFailure,
  DocumentResult,
  RecoveryOffer,
} from './document/controller';
export { startAppSession } from './session/session';
export type {
  AppSession,
  AppSessionOptions,
  JobWorker,
  MediaJob,
  MediaJobAnswer,
  MediaJobOptions,
  MediaJobs,
  SessionTimers,
  StagedSweepResult,
} from './session/session';
export { createPlaybackController } from './playback/controller';
export type {
  PlaybackAnswer,
  PlaybackController,
  PlaybackEnginePort,
  PlaybackOptions,
  PlaybackRefusal,
  PlaybackScheduler,
  PlaybackSession,
  PlaybackStart,
  PlaybackState,
  PlaybackStats,
  PlaybackStatus,
} from './playback/controller';
export {
  PLAYBACK_FEED_POLL_MS,
  PLAYBACK_MAX_HOST_RECOVERIES,
  PLAYBACK_MAX_PLAY_RETRIES,
} from './playback/audio-preview';
export type {
  PlaybackAudioPorts,
  PlaybackFeeder,
  PlaybackSilence,
  PlaybackSound,
} from './playback/audio-preview';
export { PLAYBACK_LATE_AFTER_US } from './playback/render-driver';
export type { PlaybackCounters } from './playback/render-driver';
export { createExportController } from './export/controller';
export type {
  ExportCancelAnswer,
  ExportController,
  ExportControllerOptions,
  ExportEnding,
  ExportFailure,
  ExportFailureCode,
  ExportOutcome,
  ExportProblem,
  ExportRefusal,
  ExportRun,
  ExportSession,
  ExportStartOptions,
  ExportState,
} from './export/controller';
export type { ExportWorker } from './export/export-protocol';
export { EXPORT_SETTINGS_1080P } from './export/export-settings';
export type { ExportSettings } from './export/export-settings';
export { EXPORT_PRESETS, exportPresetChoices } from './export/export-presets';
export type {
  ExportPreset,
  ExportPresetAvailability,
  ExportPresetChoice,
  ExportPresetMedia,
} from './export/export-presets';
export { startExportWorker } from './export/export-worker';
export type { ExportWorkerOptions, ExportWorkerPort } from './export/export-worker';
