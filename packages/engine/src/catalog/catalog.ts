import type { PresetSlot } from '@moviemaker/core';

import type { PresetMetadata } from './types';

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export const PRESET_CATALOG: readonly PresetMetadata[] = deepFreeze([
  {
    id: 'transition.blend.crossfade@1',
    slot: 'transition',
    kind: 'shader',
    family: 'Blends and pixel effects',
    displayName: 'Crossfade',
  },
  {
    id: 'panzoom.zoom-in.center@1',
    slot: 'pan-zoom',
    kind: 'transform',
    family: 'Zoom In',
    displayName: 'Center',
    framing: {
      start: { scale: 1, anchorX: 0.5, anchorY: 0.5 },
      end: { scale: 0.8, anchorX: 0.5, anchorY: 0.5 },
    },
  },
]);

// Maps, so that `__proto__` and `toString` are unknown IDs.
const presetsById = new Map<string, PresetMetadata>(
  PRESET_CATALOG.map((preset) => [preset.id, preset]),
);
const presetsBySlot = new Map<PresetSlot, readonly PresetMetadata[]>();
for (const preset of PRESET_CATALOG) {
  presetsBySlot.set(
    preset.slot,
    Object.freeze([...(presetsBySlot.get(preset.slot) ?? []), preset]),
  );
}
const NO_PRESETS: readonly PresetMetadata[] = Object.freeze([]);

export function getPreset(id: string): PresetMetadata | undefined {
  return presetsById.get(id);
}

/** An ID known for another slot is unknown; the type is `CompileContext['isKnownPreset']`'s. */
export function isKnownPreset(id: string, slot: PresetSlot): boolean {
  return presetsById.get(id)?.slot === slot;
}

export function presetsFor(slot: PresetSlot): readonly PresetMetadata[] {
  return presetsBySlot.get(slot) ?? NO_PRESETS;
}
