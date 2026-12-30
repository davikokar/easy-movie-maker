import { EXPORT_PRESETS, exportPresetChoices } from '@moviemaker/app-state';
import type { ExportPreset, ExportPresetChoice } from '@moviemaker/app-state';
import type { MediaCapabilities } from '@moviemaker/media';

import { refreshCapabilityProfile } from './capability-profile';
import type { CapabilityProfile } from './capability-profile';

export interface ExportPresetRefreshOptions {
  readonly presets?: readonly ExportPreset[];
  /** The profile the store holds now. */
  readonly profile: () => CapabilityProfile | undefined;
  readonly update: (profile: CapabilityProfile) => void;
  /** The engine worker's media capabilities: `askMediaCapabilities` on the page. */
  readonly ask: () => Promise<MediaCapabilities>;
  readonly warn: (error: unknown) => void;
}

export interface ExportPresetRefresh {
  /** Asks at most once for this refresh, and only if a preset needs an `unknown` answer; never throws. */
  run(): Promise<void>;
}

/** One refresh per showing of the choice of presets (Q5.139): the page makes one, a dialog makes one each time it opens. */
export function createExportPresetRefresh(
  options: ExportPresetRefreshOptions,
): ExportPresetRefresh {
  const { presets = EXPORT_PRESETS, profile, update, ask, warn } = options;
  let running: Promise<void> | undefined;

  async function refresh(): Promise<void> {
    let fresh: MediaCapabilities;
    try {
      fresh = await ask();
    } catch (error) {
      warn(error);
      return;
    }
    // The store may have changed while the question was out.
    const current = profile();
    if (current === undefined) return;
    const merged = refreshCapabilityProfile(current, fresh);
    if (merged !== undefined) update(merged);
  }

  return {
    run() {
      if (running !== undefined) return running;
      const media = profile()?.media;
      if (media === undefined) return Promise.resolve();
      const needsAnswer = exportPresetChoices(presets, media).some(
        ({ availability }) => availability.status === 'unknown',
      );
      if (!needsAnswer) return Promise.resolve();
      running = refresh();
      return running;
    },
  };
}

/** `chosen` while it is still in the list, even if it has become unavailable; else the first preset not unavailable, else the first. */
export function selectedPresetId(
  choices: readonly ExportPresetChoice[],
  chosen?: string,
): string | undefined {
  if (choices.some(({ preset }) => preset.id === chosen)) return chosen;
  const first = choices.find(({ availability }) => availability.status !== 'unavailable');
  return (first ?? choices[0])?.preset.id;
}

const CODEC_NAMES: readonly (readonly [prefix: string, name: string])[] = [
  ['avc1', 'H.264'],
  ['mp4a', 'AAC'],
];

function encoderName(codecString: string, fallback: string): string {
  return CODEC_NAMES.find(([prefix]) => codecString.startsWith(prefix))?.[1] ?? fallback;
}

/** The name of the preset, and for an unavailable one the encoder this browser lacks. */
export function describePresetChoice({ preset, availability }: ExportPresetChoice): string {
  if (availability.status !== 'unavailable') return preset.name;
  const lacking =
    availability.track === 'video'
      ? encoderName(preset.settings.video.codecString, 'video')
      : encoderName(preset.settings.audio.codecString, 'audio');
  return `${preset.name} (no ${lacking} encoder in this browser)`;
}
