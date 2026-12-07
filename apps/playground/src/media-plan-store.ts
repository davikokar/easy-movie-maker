import { useSyncExternalStore } from 'react';
import type { EditPlan } from '@moviemaker/core';

let current: EditPlan | undefined;
const listeners = new Set<() => void>();

/** The plan of the fixture media, once the Chrome specs have stored the media and loaded it. */
export function setMediaPlan(plan: EditPlan): void {
  current = plan;
  for (const listener of listeners) listener();
}

export function useMediaPlan(): EditPlan | undefined {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );
}
