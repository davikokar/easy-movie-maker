import { canRedo, canUndo, redoName, undoName } from '@moviemaker/core';
import type { CommandName, Project } from '@moviemaker/core';

import type { AppState } from './state';

export function selectRevision<P>(state: AppState<P>): Project | undefined {
  return state.document?.revision;
}

export function selectCanUndo<P>(state: AppState<P>): boolean {
  const history = state.document?.history;
  return history !== undefined && canUndo(history);
}

export function selectCanRedo<P>(state: AppState<P>): boolean {
  const history = state.document?.history;
  return history !== undefined && canRedo(history);
}

export function selectUndoName<P>(state: AppState<P>): CommandName | undefined {
  const history = state.document?.history;
  return history === undefined ? undefined : undoName(history);
}

export function selectRedoName<P>(state: AppState<P>): CommandName | undefined {
  const history = state.document?.history;
  return history === undefined ? undefined : redoName(history);
}

// `core` has no function for this; the history's `gesture` field is its only record of a gesture.
export function selectGestureActive<P>(state: AppState<P>): boolean {
  return state.document?.history?.gesture !== undefined;
}
