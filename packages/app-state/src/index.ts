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
