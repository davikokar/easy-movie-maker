import { describe, expect, it } from 'vitest';

import { nextContextState } from './index';
import type { ContextEvent, ContextState } from './index';

describe('the context states (K1)', () => {
  it.each<[ContextState, ContextEvent, ContextState]>([
    ['ready', 'loss', 'lost'],
    ['ready', 'restoration', 'ready'],
    ['ready', 'recovery', 'ready'],
    ['lost', 'loss', 'lost'],
    ['lost', 'restoration', 'restored'],
    ['lost', 'recovery', 'lost'],
    ['restored', 'loss', 'lost'],
    ['restored', 'restoration', 'restored'],
    ['restored', 'recovery', 'ready'],
  ])('%s on %s becomes %s', (state, event, expected) => {
    expect(nextContextState(state, event)).toBe(expected);
  });
});
