import { describe, expect, it } from 'vitest';
import { EXPORT_PRESETS, exportPresetChoices } from '@moviemaker/app-state';
import type { ExportPreset, ExportPresetChoice } from '@moviemaker/app-state';
import { CAPABILITY_CHECKS } from '@moviemaker/media';
import type { CodecSupport, MediaCapabilities } from '@moviemaker/media';

import type { CapabilityProfile } from './capability-profile';
import {
  createExportPresetRefresh,
  describePresetChoice,
  selectedPresetId,
} from './export-presets';

const VIDEO_ENCODE = 'encode-h264-1080p';
const AUDIO_ENCODE = 'encode-aac';

function mediaWith(answers: Record<string, CodecSupport>): MediaCapabilities {
  return {
    webCodecs: { videoDecoder: true, videoEncoder: true, audioDecoder: true, audioEncoder: true },
    checks: CAPABILITY_CHECKS.map((check) => ({ check, support: answers[check.id] ?? 'unknown' })),
    maxDecoders: 2,
  };
}

function profileWith(answers: Record<string, CodecSupport>): CapabilityProfile {
  return {
    renderer: { webgl2: true, maxTextureSize: 4096, renderer: 'r' },
    media: mediaWith(answers),
    platform: {
      opfs: true,
      writableFiles: true,
      moveFile: true,
      abortSignalAny: true,
      webLocks: true,
      wakeLock: true,
      secureContext: true,
      missing: [],
    },
    device: { hardwareConcurrency: 1, deviceMemoryGiB: null, crossOriginIsolated: false },
  };
}

// A store of one profile, as the refresh sees it.
function fakeStore(initial: CapabilityProfile | undefined) {
  let held = initial;
  const updates: CapabilityProfile[] = [];
  return {
    profile: () => held,
    update: (next: CapabilityProfile) => {
      held = next;
      updates.push(next);
    },
    updates,
  };
}

function fakeAsk(answer: () => Promise<MediaCapabilities>) {
  const asked = { count: 0 };
  return {
    asked,
    ask: () => {
      asked.count += 1;
      return answer();
    },
  };
}

describe('createExportPresetRefresh (RA1, RA3)', () => {
  it('asks once for an unknown answer a preset needs, and writes the real one', async () => {
    const store = fakeStore(
      profileWith({ [VIDEO_ENCODE]: 'unknown', [AUDIO_ENCODE]: 'supported' }),
    );
    const { ask, asked } = fakeAsk(async () =>
      mediaWith({ [VIDEO_ENCODE]: 'supported', [AUDIO_ENCODE]: 'supported' }),
    );

    await createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    expect(asked.count).toBe(1);
    expect(store.updates).toHaveLength(1);
    expect(exportPresetChoices(EXPORT_PRESETS, store.profile()?.media)[0]?.availability).toEqual({
      status: 'available',
    });
  });

  it('does not ask when every answer is real', async () => {
    const real = Object.fromEntries(CAPABILITY_CHECKS.map(({ id }) => [id, 'supported' as const]));
    const store = fakeStore(profileWith(real));
    const { ask, asked } = fakeAsk(async () => mediaWith({}));

    await createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    expect(asked.count).toBe(0);
    expect(store.updates).toEqual([]);
  });

  it('does not ask for an unknown answer that no preset needs', async () => {
    // Every check but the two of the preset stays unknown, as a decoder or VP9 can.
    const store = fakeStore(
      profileWith({ [VIDEO_ENCODE]: 'supported', [AUDIO_ENCODE]: 'supported' }),
    );
    const { ask, asked } = fakeAsk(async () => mediaWith({}));

    await createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    expect(store.profile()?.media.checks.some(({ support }) => support === 'unknown')).toBe(true);
    expect(asked.count).toBe(0);
  });

  it('does not ask when a preset is already unavailable, whatever the other answer', async () => {
    const store = fakeStore(
      profileWith({ [VIDEO_ENCODE]: 'unsupported', [AUDIO_ENCODE]: 'unknown' }),
    );
    const { ask, asked } = fakeAsk(async () => mediaWith({}));

    await createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    expect(asked.count).toBe(0);
  });

  it('does not ask while the store has no profile', async () => {
    const store = fakeStore(undefined);
    const { ask, asked } = fakeAsk(async () => mediaWith({}));

    await createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    expect(asked.count).toBe(0);
  });

  it('asks once for two calls at once, and never again after the answer', async () => {
    const store = fakeStore(profileWith({}));
    let answer: (media: MediaCapabilities) => void = () => undefined;
    const { ask, asked } = fakeAsk(() => new Promise((resolve) => (answer = resolve)));
    const refresh = createExportPresetRefresh({ ...store, ask, warn: () => undefined });

    const first = refresh.run();
    const second = refresh.run();
    answer(mediaWith({ [VIDEO_ENCODE]: 'supported', [AUDIO_ENCODE]: 'unknown' }));
    await Promise.all([first, second]);
    await refresh.run();

    expect(asked.count).toBe(1);
    expect(store.updates).toHaveLength(1);
  });

  it('warns once when the question is refused, leaves the store alone, and does not ask again', async () => {
    const store = fakeStore(profileWith({}));
    const before = store.profile();
    const warned: unknown[] = [];
    const failure = new Error('the engine worker did not report');
    const { ask, asked } = fakeAsk(() => Promise.reject(failure));
    const refresh = createExportPresetRefresh({
      ...store,
      ask,
      warn: (error) => warned.push(error),
    });

    await refresh.run();
    await refresh.run();

    expect(warned).toEqual([failure]);
    expect(asked.count).toBe(1);
    expect(store.updates).toEqual([]);
    expect(store.profile()).toBe(before);
  });

  it('warns, and does not throw, when the question throws at once', async () => {
    const store = fakeStore(profileWith({}));
    const warned: unknown[] = [];
    const failure = new Error('no channel');
    const refresh = createExportPresetRefresh({
      ...store,
      ask: () => {
        throw failure;
      },
      warn: (error) => warned.push(error),
    });

    await refresh.run();

    expect(warned).toEqual([failure]);
  });

  it('merges into the profile the store holds when the answer comes, not the one it held when asking', async () => {
    const store = fakeStore(profileWith({ [VIDEO_ENCODE]: 'unknown', [AUDIO_ENCODE]: 'unknown' }));
    let answer: (media: MediaCapabilities) => void = () => undefined;
    const { ask } = fakeAsk(() => new Promise((resolve) => (answer = resolve)));
    const running = createExportPresetRefresh({ ...store, ask, warn: () => undefined }).run();

    store.update(profileWith({ [VIDEO_ENCODE]: 'supported', [AUDIO_ENCODE]: 'unknown' }));
    answer(mediaWith({ [VIDEO_ENCODE]: 'unknown', [AUDIO_ENCODE]: 'supported' }));
    await running;

    const answers = Object.fromEntries(
      (store.profile()?.media.checks ?? []).map(({ check, support }) => [check.id, support]),
    );
    expect(answers[VIDEO_ENCODE]).toBe('supported');
    expect(answers[AUDIO_ENCODE]).toBe('supported');
  });
});

describe('selectedPresetId (PG1, PG4)', () => {
  const preset = (id: string): ExportPreset => ({ ...(EXPORT_PRESETS[0] as ExportPreset), id });
  const choice = (
    id: string,
    status: 'available' | 'unknown' | 'unavailable',
  ): ExportPresetChoice => ({
    preset: preset(id),
    availability: status === 'unavailable' ? { status, track: 'audio' } : { status },
  });

  it('selects the first preset when it can be chosen, available or unknown', () => {
    expect(selectedPresetId([choice('a', 'unknown'), choice('b', 'available')])).toBe('a');
    expect(selectedPresetId([choice('a', 'available'), choice('b', 'available')])).toBe('a');
  });

  it('selects the first preset that is not unavailable when the first one is', () => {
    expect(
      selectedPresetId([
        choice('a', 'unavailable'),
        choice('b', 'unavailable'),
        choice('c', 'unknown'),
      ]),
    ).toBe('c');
  });

  it('selects the first of all when none can be chosen', () => {
    expect(selectedPresetId([choice('a', 'unavailable'), choice('b', 'unavailable')])).toBe('a');
  });

  it('selects nothing from an empty list', () => {
    expect(selectedPresetId([])).toBeUndefined();
  });

  it('keeps a chosen preset, even after it became unavailable', () => {
    const choices = [choice('a', 'available'), choice('b', 'unavailable')];

    expect(selectedPresetId(choices, 'b')).toBe('b');
    expect(selectedPresetId(choices, 'a')).toBe('a');
  });

  it('falls back to the first selection when the chosen preset is not in the list', () => {
    expect(selectedPresetId([choice('a', 'unavailable'), choice('b', 'available')], 'gone')).toBe(
      'b',
    );
  });
});

describe('describePresetChoice (PG2)', () => {
  const [only] = EXPORT_PRESETS as readonly [ExportPreset];

  it.each([
    ['available', { status: 'available' }],
    ['unknown', { status: 'unknown' }],
  ] as const)('is the name alone while the answer is %s', (_label, availability) => {
    expect(describePresetChoice({ preset: only, availability })).toBe('1080p · 30 fps · MP4');
  });

  it.each([
    ['video', 'no H.264 encoder in this browser'],
    ['audio', 'no AAC encoder in this browser'],
  ] as const)('names the missing %s encoder', (track, reason) => {
    expect(
      describePresetChoice({ preset: only, availability: { status: 'unavailable', track } }),
    ).toBe(`1080p · 30 fps · MP4 (${reason})`);
  });
});
