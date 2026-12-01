/** K1: `ready`, `lost` (every render is skipped), and `restored` (the next render recreates what the loss destroyed). */
export type ContextState = 'ready' | 'lost' | 'restored';

/** `recovery`: a render succeeded after a restoration. */
export type ContextEvent = 'loss' | 'restoration' | 'recovery';

export function nextContextState(state: ContextState, event: ContextEvent): ContextState {
  switch (event) {
    case 'loss':
      return 'lost';
    case 'restoration':
      // A restoration without a loss is ignored.
      return state === 'ready' ? 'ready' : 'restored';
    case 'recovery':
      return state === 'restored' ? 'ready' : state;
  }
}
