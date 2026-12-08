import { useSyncExternalStore } from 'react';
import type { EditPlan } from '@moviemaker/core';

interface MediaPlanEntry {
  readonly plan: EditPlan;
  /** What the playground found out about the media itself, such as `video-codec-unsupported <assetId>`. */
  readonly diagnostics: readonly string[];
}

let current: MediaPlanEntry | undefined;
const listeners = new Set<() => void>();

/** The plan of the fixture media, once the Chrome specs have stored the media and loaded it. */
export function setMediaPlan(plan: EditPlan, diagnostics: readonly string[] = []): void {
  current = { plan, diagnostics };
  for (const listener of listeners) listener();
}

function useMediaPlanEntry(): MediaPlanEntry | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}

export function useMediaPlan(): EditPlan | undefined {
  return useMediaPlanEntry()?.plan;
}

const NO_DIAGNOSTICS: readonly string[] = [];

export function useMediaPlanDiagnostics(): readonly string[] {
  return useMediaPlanEntry()?.diagnostics ?? NO_DIAGNOSTICS;
}
