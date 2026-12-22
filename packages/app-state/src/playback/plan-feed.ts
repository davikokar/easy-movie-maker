import { createCompiler } from '@moviemaker/core';
import type {
  Asset,
  CompileMode,
  EditPlan,
  Micros,
  Project,
  ResolvedMedia,
} from '@moviemaker/core';
import { isKnownPreset } from '@moviemaker/engine/catalog';

import { selectRevision } from '../store/selectors';
import type { AppState, AppStateStore } from '../store/state';

/** The animation-frame members of `PlaybackScheduler` (B2) the feed uses; the scheduler fits. */
export interface PlanFeedScheduler {
  requestFrame(callback: (frameTime: number) => void): unknown;
  cancelFrame(handle: unknown): void;
}

export type PlanFeedStatus = 'paused' | 'starting' | 'playing' | 'ended';

export interface PlanFeedPlayhead {
  readonly status: PlanFeedStatus;
  readonly t: Micros;
}

/** What the controller does with the feed's decisions; each is called synchronously from `flush`. */
export interface PlanFeedTarget {
  playhead(): PlanFeedPlayhead;
  /** The document appeared, went, or was replaced (DO1): called before the new plan is sent. */
  documentChanged(): void;
  /** A plan to send, once: the engine's `plan` message, then the host's `setPlan`, then the state. */
  sendPlan(plan: EditPlan): void;
  /** The document went: no plan (DO2); nothing is posted. */
  clearPlan(): void;
  /** RV6: a stopped playhead moved because the plan changed. */
  settle(t: Micros, status: 'paused' | 'ended'): void;
  /** RV6: one picture at the playhead `t` (RQ2); a playhead at the end is mapped by the target (TR11). */
  draw(t: Micros): void;
}

export interface PlanFeedOptions<P> {
  readonly store: Pick<AppStateStore<P>, 'getState' | 'subscribe'>;
  readonly scheduler: PlanFeedScheduler;
  readonly resolveAsset: (asset: Asset, mode: CompileMode) => ResolvedMedia | undefined;
  readonly target: PlanFeedTarget;
}

export interface PlanFeed {
  /** Compiles and sends the latest revision now if it is not the one sent; the controller calls
   *  it at the start of a run's frame and before a run's first `host.seek`, so a plan is always
   *  sent before its use (RV5). A marked revision's own frame is cancelled by it. */
  flush(): void;
  /** The plan last sent; undefined without a document. */
  plan(): EditPlan | undefined;
  dispose(): void;
}

export function createPlanFeed<P>(options: PlanFeedOptions<P>): PlanFeed {
  const { store, scheduler, target } = options;
  const compile = createCompiler({ resolveAsset: options.resolveAsset, isKnownPreset });
  let sentRevision: Project | undefined;
  let sentOpened: number | undefined;
  let current: EditPlan | undefined;
  let frame: { readonly handle: unknown } | undefined;
  let disposed = false;

  const differsFromSent = (state: AppState<P>): boolean =>
    state.document?.opened !== sentOpened || selectRevision(state) !== sentRevision;

  const cancelFrame = (): void => {
    if (frame === undefined) return;
    scheduler.cancelFrame(frame.handle);
    frame = undefined;
  };

  const redrawStopped = (plan: EditPlan): void => {
    const { status, t } = target.playhead();
    if (status === 'starting' || status === 'playing') return;
    const clamped = Math.min(t, plan.duration);
    const next = status === 'ended' && t === plan.duration ? 'ended' : 'paused';
    if (clamped !== t || next !== status) target.settle(clamped, next);
    target.draw(clamped);
  };

  const flush = (): void => {
    if (disposed) return;
    cancelFrame();
    const state = store.getState();
    if (!differsFromSent(state)) return;

    const revision = selectRevision(state);
    const opened = state.document?.opened;
    let plan: EditPlan | undefined;
    if (revision !== undefined) {
      try {
        plan = compile(revision, 'preview');
      } catch (error) {
        // The last plan stays sent and the run goes on; a new revision tries again.
        setTimeout(() => {
          throw error;
        }, 0);
        return;
      }
    }

    const documentChanged = opened !== sentOpened;
    sentRevision = revision;
    sentOpened = opened;
    if (documentChanged) target.documentChanged();
    if (plan === undefined) {
      current = undefined;
      target.clearPlan();
      return;
    }
    if (plan !== current) {
      current = plan;
      target.sendPlan(plan);
    }
    redrawStopped(plan);
  };

  const markFrame = (): void => {
    if (frame !== undefined) return;
    const requested: { handle: unknown } = { handle: undefined };
    frame = requested;
    requested.handle = scheduler.requestFrame(() => {
      if (frame === requested) frame = undefined;
      flush();
    });
  };

  const unsubscribe = store.subscribe((state) => {
    if (!disposed && differsFromSent(state)) markFrame();
  });
  if (differsFromSent(store.getState())) markFrame();

  return {
    flush,
    plan: () => current,
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      cancelFrame();
    },
  };
}
