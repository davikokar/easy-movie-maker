import {
  beginGesture,
  cancelGesture,
  commitGesture,
  createHistory,
  currentRevision,
  execute,
  redo,
  undo,
  updateGesture,
} from '@moviemaker/core';
import type {
  ClipId,
  CommandName,
  CommandResult,
  History,
  Notice,
  Project,
  ReadOnlyReason,
} from '@moviemaker/core';
import type { ProjectEntry } from '@moviemaker/platform';

import { selectGestureActive } from './selectors';
import { DIAGNOSTIC_LIMIT, NOTICE_LIMIT } from './state';
import type {
  AppNotice,
  AppState,
  AppStateStore,
  CommandAnswer,
  Diagnostic,
  EditAnswer,
  EditRefusal,
  OpenDocument,
} from './state';

/** What the document controller hands the store to open a document. */
export interface DocumentInit {
  readonly project: Project;
  /** Set for a project newer than this app: the document gets no history. */
  readonly readOnly?: ReadOnlyReason;
  readonly file: ProjectEntry | undefined;
  /** False for a restored document, which is dirty until saved. */
  readonly clean: boolean;
}

/** The store as the package's own code sees it; the apps get `AppStateStore` only. */
export interface InternalAppStateStore<P> extends AppStateStore<P> {
  /** Replaces the document and clears the selection; undefined removes it. */
  setDocument(init: DocumentInit | undefined): void;
  /** Makes `revision` the clean one and `file` the document's file; history is kept. */
  markSaved(file: ProjectEntry, revision: Project): void;
  setCapabilities(profile: P): void;
}

interface Subscription<P> {
  readonly listener: (state: AppState<P>, previous: AppState<P>) => void;
}

interface Change<P> {
  readonly state: AppState<P>;
  readonly previous: AppState<P>;
}

function clipIdsOf(project: Project): Set<string> {
  const ids = new Set<string>();
  for (const clip of project.sequence) ids.add(clip.id);
  for (const track of project.music) for (const clip of track.clips) ids.add(clip.id);
  for (const clip of project.narration.clips) ids.add(clip.id);
  return ids;
}

function pruneSelection(selection: readonly ClipId[], project: Project): readonly ClipId[] {
  const present = clipIdsOf(project);
  return selection.every((id) => present.has(id))
    ? selection
    : selection.filter((id) => present.has(id));
}

function sameIds(a: readonly ClipId[], b: readonly ClipId[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

function withHistory(document: OpenDocument, history: History): OpenDocument {
  return {
    ...document,
    history,
    revision: currentRevision(history),
    dirty: history.present !== document.cleanRevision,
  };
}

function openDocumentFrom(init: DocumentInit, opened: number): OpenDocument {
  if (init.readOnly !== undefined) {
    return {
      opened,
      history: undefined,
      readOnly: init.readOnly,
      revision: init.project,
      file: init.file,
      cleanRevision: init.project,
      dirty: false,
    };
  }
  const history = createHistory(init.project);
  return withHistory(
    {
      opened,
      history,
      readOnly: undefined,
      revision: init.project,
      file: init.file,
      cleanRevision: init.clean ? init.project : undefined,
      dirty: false,
    },
    history,
  );
}

export function createAppStateStore<P>(): InternalAppStateStore<P> {
  let state: AppState<P> = {
    document: undefined,
    selection: [],
    notices: [],
    diagnostics: [],
    capabilities: undefined,
  };
  let nextNoticeId = 1;
  let nextOpened = 1;
  // The notices of the gesture's last applied update, added to the notices when it commits.
  let gestureNotices: readonly Notice[] = [];

  const subscriptions = new Set<Subscription<P>>();
  const changes: Change<P>[] = [];
  let delivering = false;

  // Changes made by a listener queue up, so every listener sees the changes in order.
  function deliver(): void {
    if (delivering) return;
    delivering = true;
    try {
      for (let change = changes.shift(); change !== undefined; change = changes.shift()) {
        for (const subscription of [...subscriptions]) {
          if (!subscriptions.has(subscription)) continue;
          try {
            subscription.listener(change.state, change.previous);
          } catch (error) {
            setTimeout(() => {
              throw error;
            }, 0);
          }
        }
      }
    } finally {
      delivering = false;
    }
  }

  function setState(next: AppState<P>): void {
    const previous = state;
    state = next;
    changes.push({ state: next, previous });
    deliver();
  }

  function appNotices(command: CommandName, notices: readonly Notice[]): readonly AppNotice[] {
    return notices.map((notice) => ({ id: nextNoticeId++, command, notice }));
  }

  function applyHistory(
    document: OpenDocument,
    history: History,
    added: readonly AppNotice[],
  ): void {
    const next = withHistory(document, history);
    setState({
      ...state,
      document: next,
      selection: pruneSelection(state.selection, next.revision),
      notices:
        added.length === 0 ? state.notices : [...state.notices, ...added].slice(-NOTICE_LIMIT),
    });
  }

  function editable():
    { readonly document: OpenDocument; readonly history: History } | EditRefusal {
    const document = state.document;
    if (document === undefined) return 'no-document';
    if (document.history === undefined) return 'read-only';
    return { document, history: document.history };
  }

  return {
    getState: () => state,

    subscribe(listener) {
      const subscription: Subscription<P> = { listener };
      subscriptions.add(subscription);
      return () => {
        subscriptions.delete(subscription);
      };
    },

    execute(name: CommandName, command: (project: Project) => CommandResult): CommandAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };
      if (selectGestureActive(state)) return { ok: false, refused: 'gesture-active' };

      const update = execute(open.history, name, command);
      if (update.history === open.history) return { ok: true, result: update.result };
      const notices = update.result.ok ? appNotices(name, update.result.notices) : [];
      applyHistory(open.document, update.history, notices);
      return { ok: true, result: update.result };
    },

    undo(): EditAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };

      const history = undo(open.history);
      if (history === open.history) return { ok: true };
      gestureNotices = [];
      applyHistory(open.document, history, []);
      return { ok: true };
    },

    redo(): EditAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };

      const history = redo(open.history);
      if (history === open.history) return { ok: true };
      applyHistory(open.document, history, []);
      return { ok: true };
    },

    beginGesture(): EditAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };
      if (selectGestureActive(state)) return { ok: false, refused: 'gesture-active' };

      gestureNotices = [];
      applyHistory(open.document, beginGesture(open.history), []);
      return { ok: true };
    },

    updateGesture(command: (base: Project) => CommandResult): CommandAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };
      if (!selectGestureActive(state)) return { ok: false, refused: 'no-gesture' };

      const update = updateGesture(open.history, command);
      if (update.history === open.history) return { ok: true, result: update.result };
      gestureNotices = update.result.ok ? update.result.notices : [];
      applyHistory(open.document, update.history, []);
      return { ok: true, result: update.result };
    },

    commitGesture(name: CommandName): EditAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };
      if (!selectGestureActive(state)) return { ok: false, refused: 'no-gesture' };

      const history = commitGesture(open.history, name);
      const recorded = history.present !== open.history.present;
      const notices = recorded ? appNotices(name, gestureNotices) : [];
      gestureNotices = [];
      applyHistory(open.document, history, notices);
      return { ok: true };
    },

    cancelGesture(): EditAnswer {
      const open = editable();
      if (typeof open === 'string') return { ok: false, refused: open };
      if (!selectGestureActive(state)) return { ok: false, refused: 'no-gesture' };

      gestureNotices = [];
      applyHistory(open.document, cancelGesture(open.history), []);
      return { ok: true };
    },

    select(clipIds) {
      const document = state.document;
      const present = document === undefined ? undefined : clipIdsOf(document.revision);
      const next =
        present === undefined ? [] : [...new Set(clipIds)].filter((id) => present.has(id));
      if (sameIds(next, state.selection)) return;
      setState({ ...state, selection: next });
    },

    dismissNotice(id) {
      if (!state.notices.some((notice) => notice.id === id)) return;
      setState({ ...state, notices: state.notices.filter((notice) => notice.id !== id) });
    },

    reportDiagnostic(diagnostic: Diagnostic) {
      const kept = state.diagnostics.filter((existing) => existing.key !== diagnostic.key);
      setState({ ...state, diagnostics: [...kept, diagnostic].slice(-DIAGNOSTIC_LIMIT) });
    },

    dismissDiagnostic(key) {
      if (!state.diagnostics.some((diagnostic) => diagnostic.key === key)) return;
      setState({
        ...state,
        diagnostics: state.diagnostics.filter((diagnostic) => diagnostic.key !== key),
      });
    },

    setDocument(init) {
      if (init === undefined && state.document === undefined) return;
      gestureNotices = [];
      setState({
        ...state,
        document: init === undefined ? undefined : openDocumentFrom(init, nextOpened++),
        selection: [],
      });
    },

    markSaved(file, revision) {
      const document = state.document;
      if (document?.history === undefined) return;
      setState({
        ...state,
        document: {
          ...document,
          file,
          cleanRevision: revision,
          dirty: document.history.present !== revision,
        },
      });
    },

    setCapabilities(profile) {
      setState({ ...state, capabilities: profile });
    },
  };
}
