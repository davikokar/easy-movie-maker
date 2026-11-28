import type { CommandName, CommandResult } from '../commands/index';
import { assertCurrentVersion } from '../commands/guards';
import type { Project } from '../model/index';
import { ProjectModelError } from '../project-file/index';

/** One recorded command and the revision on the other side of it from the history's present. */
interface Step {
  readonly name: CommandName;
  readonly project: Project;
}

interface Gesture {
  readonly base: Project;
  readonly transient: Project;
}

/** Snapshots, not inverse operations (H1). Read it through the functions below, never by field. */
export interface History {
  /** Oldest first; each step holds the revision before the command it names. */
  readonly past: readonly Step[];
  readonly present: Project;
  /** The next redo is last; each step holds the revision after the command it names. */
  readonly future: readonly Step[];
  readonly limit: number;
  readonly gesture?: Gesture;
}

export interface HistoryUpdate {
  readonly history: History;
  readonly result: CommandResult;
}

/** H3. */
const DEFAULT_HISTORY_LIMIT = 100;

/** H6: refuses a project of another schema version (C2). */
export function createHistory(project: Project, options?: { readonly limit?: number }): History {
  assertCurrentVersion(project);
  const limit = options?.limit ?? DEFAULT_HISTORY_LIMIT;
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new ProjectModelError(
      'invalid-argument',
      `limit must be a positive integer, got ${limit}`,
    );
  }
  return { past: [], present: project, future: [], limit };
}

function keepNewest(steps: readonly Step[], limit: number): readonly Step[] {
  return steps.length > limit ? steps.slice(steps.length - limit) : steps;
}

function recordStep(history: History, name: CommandName, project: Project): History {
  return {
    past: keepNewest([...history.past, { name, project: history.present }], history.limit),
    present: project,
    future: [],
    limit: history.limit,
  };
}

function gestureActive(): never {
  throw new ProjectModelError('gesture-active', 'a gesture is in progress');
}

function noGesture(): never {
  throw new ProjectModelError('no-gesture', 'no gesture is in progress');
}

/** H2: runs the command on the present revision; an applied result that changed the project is one step. */
export function execute(
  history: History,
  name: CommandName,
  command: (project: Project) => CommandResult,
): HistoryUpdate {
  if (history.gesture !== undefined) return gestureActive();
  const result = command(history.present);
  if (!result.ok || result.project === history.present) return { history, result };
  return { history: recordStep(history, name, result.project), result };
}

/** H5: Undo during a gesture drops the gesture and undoes nothing else. */
export function undo(history: History): History {
  if (history.gesture !== undefined) return cancelGesture(history);
  const step = history.past[history.past.length - 1];
  if (step === undefined) return history;
  return {
    past: history.past.slice(0, -1),
    present: step.project,
    future: [...history.future, { name: step.name, project: history.present }],
    limit: history.limit,
  };
}

/** H5: Redo during a gesture returns the history unchanged. */
export function redo(history: History): History {
  if (history.gesture !== undefined) return history;
  const step = history.future[history.future.length - 1];
  if (step === undefined) return history;
  return {
    past: keepNewest(
      [...history.past, { name: step.name, project: history.present }],
      history.limit,
    ),
    present: step.project,
    future: history.future.slice(0, -1),
    limit: history.limit,
  };
}

export function canUndo(history: History): boolean {
  return history.past.length > 0;
}

export function canRedo(history: History): boolean {
  return history.future.length > 0;
}

/** The command that `undo` would revert, for "Undo <command>". */
export function undoName(history: History): CommandName | undefined {
  return history.past[history.past.length - 1]?.name;
}

/** The command that `redo` would apply. */
export function redoName(history: History): CommandName | undefined {
  return history.future[history.future.length - 1]?.name;
}

/** H4: records the present revision as the gesture's base. */
export function beginGesture(history: History): History {
  if (history.gesture !== undefined) return gestureActive();
  return { ...history, gesture: { base: history.present, transient: history.present } };
}

/** H4: runs the command on the gesture's base, not on the previous transient revision; a rejection keeps the previous one. */
export function updateGesture(
  history: History,
  command: (base: Project) => CommandResult,
): HistoryUpdate {
  const gesture = history.gesture;
  if (gesture === undefined) return noGesture();
  const result = command(gesture.base);
  if (!result.ok || result.project === gesture.transient) return { history, result };
  return {
    history: { ...history, gesture: { base: gesture.base, transient: result.project } },
    result,
  };
}

/** H4: the whole gesture is one step from its base to its last transient revision, or none if they are the same. */
export function commitGesture(history: History, name: CommandName): History {
  const gesture = history.gesture;
  if (gesture === undefined) return noGesture();
  if (gesture.transient === gesture.base) return cancelGesture(history);
  return recordStep(history, name, gesture.transient);
}

export function cancelGesture(history: History): History {
  if (history.gesture === undefined) return noGesture();
  return {
    past: history.past,
    present: history.present,
    future: history.future,
    limit: history.limit,
  };
}

/** The gesture's transient revision, else the present one. */
export function currentRevision(history: History): Project {
  return history.gesture?.transient ?? history.present;
}
