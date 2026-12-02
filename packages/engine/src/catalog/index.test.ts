import type {
  MediaFit as CoreMediaFit,
  PresetSlot as CorePresetSlot,
  Rect as CoreRect,
} from '@moviemaker/core';
import { describe, expect, expectTypeOf, it } from 'vitest';

import * as entryPoint from './index';
import type { MediaFit, PresetSlot, Rect } from './index';

describe('the catalog entry point', () => {
  it('re-exports the core types its public shape uses, as the same types', () => {
    expectTypeOf<PresetSlot>().toEqualTypeOf<CorePresetSlot>();
    expectTypeOf<Rect>().toEqualTypeOf<CoreRect>();
    expectTypeOf<MediaFit>().toEqualTypeOf<CoreMediaFit>();
  });

  it('exports exactly five values, so no core value reaches the UI bundle', () => {
    expect(Object.keys(entryPoint).sort()).toEqual([
      'PRESET_CATALOG',
      'getPreset',
      'isKnownPreset',
      'presetsFor',
      'resolvePanZoom',
    ]);
  });
});
