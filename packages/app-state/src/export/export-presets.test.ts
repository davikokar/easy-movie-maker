import { CAPABILITY_CHECKS, probeMediaCapabilities } from '@moviemaker/media';
import type { CodecCheck, CodecSupport } from '@moviemaker/media';
import { describe, expect, it } from 'vitest';

import { EXPORT_PRESETS, exportPresetChoices } from './export-presets';
import type { ExportPreset, ExportPresetAvailability, ExportPresetMedia } from './export-presets';
import { EXPORT_SETTINGS_1080P } from './export-settings';
import type { ExportSettings } from './export-settings';

const PRESET = EXPORT_PRESETS[0] as ExportPreset;

type WebCodecs = ExportPresetMedia['webCodecs'];

const ALL_CLASSES: WebCodecs = {
  videoDecoder: true,
  videoEncoder: true,
  audioDecoder: true,
  audioEncoder: true,
};

const VIDEO_CHECK_ID = 'encode-h264-1080p';
const AUDIO_CHECK_ID = 'encode-aac';

function checkById(id: string): CodecCheck {
  const check = CAPABILITY_CHECKS.find((candidate) => candidate.id === id);
  if (check === undefined) throw new Error(`no check ${id}`);
  return check;
}

interface MediaOptions {
  readonly video?: CodecSupport;
  readonly audio?: CodecSupport;
  readonly webCodecs?: Partial<WebCodecs>;
  /** Replaces the check with this id. */
  readonly change?: { readonly id: string; readonly with: Partial<CodecCheck> };
  /** Support of the checks that are neither the preset's video nor its sound check. */
  readonly others?: CodecSupport;
}

// The profile `media` would give: copies of the real checks, with the answers the test sets.
function mediaWith(options: MediaOptions = {}): ExportPresetMedia {
  const answers: Record<string, CodecSupport> = {
    [VIDEO_CHECK_ID]: options.video ?? 'supported',
    [AUDIO_CHECK_ID]: options.audio ?? 'supported',
  };
  return {
    webCodecs: { ...ALL_CLASSES, ...options.webCodecs },
    checks: CAPABILITY_CHECKS.map((check) => ({
      check: {
        ...check,
        ...(options.change?.id === check.id ? options.change.with : {}),
      },
      support: answers[check.id] ?? options.others ?? 'unknown',
    })),
  };
}

function availabilityOf(media: ExportPresetMedia | undefined): ExportPresetAvailability {
  const [choice] = exportPresetChoices([PRESET], media);
  if (choice === undefined) throw new Error('no choice');
  return choice.availability;
}

function settingsWith(changes: {
  readonly box?: ExportSettings['box'];
  readonly frameRate?: ExportSettings['frameRate'];
  readonly video?: Partial<ExportSettings['video']>;
  readonly audio?: Partial<ExportSettings['audio']>;
}): ExportSettings {
  return {
    ...EXPORT_SETTINGS_1080P,
    ...(changes.box === undefined ? {} : { box: changes.box }),
    ...(changes.frameRate === undefined ? {} : { frameRate: changes.frameRate }),
    video: { ...EXPORT_SETTINGS_1080P.video, ...changes.video },
    audio: { ...EXPORT_SETTINGS_1080P.audio, ...changes.audio },
  };
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const inner of Object.values(value)) deepFreeze(inner);
    Object.freeze(value);
  }
  return value;
}

describe('the list (PR1, PR2)', () => {
  it('holds exactly the 1080p preset, with the approved ID and name', () => {
    expect(EXPORT_PRESETS).toHaveLength(1);
    expect(PRESET.id).toBe('mp4-h264-1080p30');
    expect(PRESET.name).toBe('1080p · 30 fps · MP4');
  });

  it('has unique, non-empty IDs and names', () => {
    const ids = EXPORT_PRESETS.map(({ id }) => id);
    const names = EXPORT_PRESETS.map(({ name }) => name);

    expect(ids.every((id) => id !== '')).toBe(true);
    expect(names.every((name) => name !== '')).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses the settings constant itself, not a copy', () => {
    expect(PRESET.settings).toBe(EXPORT_SETTINGS_1080P);
  });
});

describe('the preset against media’s checks (PR3)', () => {
  it('has exactly one video-encode check and one audio-encode check with its values', () => {
    const { settings } = PRESET;
    const video = CAPABILITY_CHECKS.filter(
      (check) =>
        check.kind === 'video-encode' &&
        check.codec === settings.video.codecString &&
        check.width === settings.box.width &&
        check.height === settings.box.height &&
        check.framerate === settings.frameRate.num / settings.frameRate.den &&
        check.bitrate === settings.video.bitrate,
    );
    const audio = CAPABILITY_CHECKS.filter(
      (check) =>
        check.kind === 'audio-encode' &&
        check.codec === settings.audio.codecString &&
        check.bitrate === settings.audio.bitrate &&
        check.sampleRate === 48_000 &&
        check.channels === 2,
    );

    expect(video.map(({ id }) => id)).toEqual([VIDEO_CHECK_ID]);
    expect(audio.map(({ id }) => id)).toEqual([AUDIO_CHECK_ID]);
  });

  it('is available when media says both checks are supported, and each check alone decides its track', () => {
    expect(availabilityOf(mediaWith())).toEqual({ status: 'available' });
    expect(availabilityOf(mediaWith({ video: 'unsupported' }))).toEqual({
      status: 'unavailable',
      track: 'video',
    });
    expect(availabilityOf(mediaWith({ audio: 'unsupported' }))).toEqual({
      status: 'unavailable',
      track: 'audio',
    });
  });
});

describe('the answers (AV2, AV3)', () => {
  const SUPPORT: readonly CodecSupport[] = ['supported', 'unsupported', 'unknown'];
  const UNAVAILABLE_VIDEO: ExportPresetAvailability = { status: 'unavailable', track: 'video' };
  const UNAVAILABLE_AUDIO: ExportPresetAvailability = { status: 'unavailable', track: 'audio' };
  const UNKNOWN: ExportPresetAvailability = { status: 'unknown' };
  const AVAILABLE: ExportPresetAvailability = { status: 'available' };

  it.each([
    ['supported', 'supported', AVAILABLE],
    ['supported', 'unknown', UNKNOWN],
    ['supported', 'unsupported', UNAVAILABLE_AUDIO],
    ['unknown', 'supported', UNKNOWN],
    ['unknown', 'unknown', UNKNOWN],
    ['unknown', 'unsupported', UNAVAILABLE_AUDIO],
    ['unsupported', 'supported', UNAVAILABLE_VIDEO],
    ['unsupported', 'unknown', UNAVAILABLE_VIDEO],
    ['unsupported', 'unsupported', UNAVAILABLE_VIDEO],
  ] as const)('gives video %s and sound %s as %j', (video, audio, expected) => {
    expect(availabilityOf(mediaWith({ video, audio }))).toEqual(expected);
  });

  it.each(SUPPORT)(
    'gives a missing video encoder class as a no whatever its check says (%s)',
    (video) => {
      expect(availabilityOf(mediaWith({ video, webCodecs: { videoEncoder: false } }))).toEqual(
        UNAVAILABLE_VIDEO,
      );
    },
  );

  it.each(SUPPORT)(
    'gives a missing audio encoder class as a no whatever its check says (%s)',
    (audio) => {
      expect(availabilityOf(mediaWith({ audio, webCodecs: { audioEncoder: false } }))).toEqual(
        UNAVAILABLE_AUDIO,
      );
    },
  );

  it('names the video when both classes are missing', () => {
    expect(
      availabilityOf(
        mediaWith({
          video: 'unknown',
          audio: 'unknown',
          webCodecs: { videoEncoder: false, audioEncoder: false },
        }),
      ),
    ).toEqual(UNAVAILABLE_VIDEO);
  });

  it('is not made unavailable by a missing decoder class', () => {
    expect(
      availabilityOf(mediaWith({ webCodecs: { videoDecoder: false, audioDecoder: false } })),
    ).toEqual(AVAILABLE);
  });
});

describe('which checks count (AV1)', () => {
  // The altered check says "no", so a preset that still matched it would be unavailable.
  it.each([
    [VIDEO_CHECK_ID, 'codec', { codec: 'avc1.64002a' }],
    [VIDEO_CHECK_ID, 'width', { width: 1280 }],
    [VIDEO_CHECK_ID, 'height', { height: 720 }],
    [VIDEO_CHECK_ID, 'frame rate', { framerate: 60 }],
    [VIDEO_CHECK_ID, 'bitrate', { bitrate: 5_000_000 }],
    [AUDIO_CHECK_ID, 'codec', { codec: 'opus' }],
    [AUDIO_CHECK_ID, 'bitrate', { bitrate: 128_000 }],
    [AUDIO_CHECK_ID, 'sample rate', { sampleRate: 44_100 }],
    [AUDIO_CHECK_ID, 'channels', { channels: 1 }],
  ] as const)('does not match %s with another %s: unknown', (id, _field, change) => {
    const media = mediaWith({
      video: id === VIDEO_CHECK_ID ? 'unsupported' : 'supported',
      audio: id === AUDIO_CHECK_ID ? 'unsupported' : 'supported',
      change: { id, with: change },
    });

    expect(availabilityOf(media)).toEqual({ status: 'unknown' });
  });

  it('does not count a decode check with the same codec and size', () => {
    const media = mediaWith({
      video: 'unsupported',
      change: { id: VIDEO_CHECK_ID, with: { kind: 'video-decode' } },
    });

    expect(availabilityOf(media)).toEqual({ status: 'unknown' });
  });

  it('does not count a decode check for the sound', () => {
    const media = mediaWith({
      audio: 'unsupported',
      change: { id: AUDIO_CHECK_ID, with: { kind: 'audio-decode' } },
    });

    expect(availabilityOf(media)).toEqual({ status: 'unknown' });
  });

  it('matches the frame rate by value: 60/2 is 30', () => {
    const preset: ExportPreset = {
      id: 'sixty-over-two',
      name: 'Sixty over two',
      settings: settingsWith({ frameRate: { num: 60, den: 2 } }),
    };

    const [choice] = exportPresetChoices([preset], mediaWith());

    expect(choice?.availability).toEqual({ status: 'available' });
  });

  it('matches checks by value, not by identity or ID', () => {
    const media = mediaWith();
    const renamed: ExportPresetMedia = {
      ...media,
      checks: media.checks.map(({ check, support }) => ({
        check: { ...check, id: `copy-of-${check.id}` },
        support,
      })),
    };

    expect(availabilityOf(renamed)).toEqual({ status: 'available' });
  });

  it('asks the settings of each preset: another size has its own check', () => {
    const preset720: ExportPreset = {
      id: 'mp4-h264-720p30',
      name: '720p',
      settings: settingsWith({
        box: { width: 1280, height: 720 },
        video: { codecString: 'avc1.4d401f', bitrate: 5_000_000 },
      }),
    };

    const [choice] = exportPresetChoices([preset720], mediaWith({ others: 'unsupported' }));

    expect(choice?.availability).toEqual({ status: 'unavailable', track: 'video' });
  });
});

describe('no answer, order, and purity (AV4, AV5, AV6)', () => {
  it('gives unknown when there is no profile', () => {
    expect(availabilityOf(undefined)).toEqual({ status: 'unknown' });
  });

  it('gives unknown when the profile has no checks and every class is present', () => {
    expect(availabilityOf({ webCodecs: ALL_CLASSES, checks: [] })).toEqual({ status: 'unknown' });
  });

  it('gives unavailable for a missing class even when the profile has no checks', () => {
    expect(
      availabilityOf({ webCodecs: { ...ALL_CLASSES, videoEncoder: false }, checks: [] }),
    ).toEqual({ status: 'unavailable', track: 'video' });
  });

  it('answers every preset in the list’s order, each by its own settings', () => {
    const available = PRESET;
    const unavailable: ExportPreset = {
      id: 'made-up-720p',
      name: 'Made-up 720p',
      settings: settingsWith({
        box: { width: 1280, height: 720 },
        video: { codecString: 'avc1.4d401f', bitrate: 5_000_000 },
      }),
    };
    const unknown: ExportPreset = {
      id: 'made-up-aac-128',
      name: 'Made-up AAC 128',
      settings: settingsWith({ audio: { bitrate: 128_000 } }),
    };
    const media: ExportPresetMedia = {
      webCodecs: ALL_CLASSES,
      checks: [
        { check: checkById(VIDEO_CHECK_ID), support: 'supported' },
        { check: checkById(AUDIO_CHECK_ID), support: 'supported' },
        { check: checkById('encode-h264-720p'), support: 'unsupported' },
      ],
    };

    const choices = exportPresetChoices([unknown, available, unavailable], media);

    expect(choices.map(({ preset }) => preset.id)).toEqual([
      'made-up-aac-128',
      'mp4-h264-1080p30',
      'made-up-720p',
    ]);
    expect(choices.map(({ availability }) => availability)).toEqual([
      { status: 'unknown' },
      { status: 'available' },
      { status: 'unavailable', track: 'video' },
    ]);
    expect(choices.map(({ preset }) => preset)).toEqual([unknown, available, unavailable]);
  });

  it('gives an empty list for an empty list', () => {
    expect(exportPresetChoices([], mediaWith())).toEqual([]);
    expect(exportPresetChoices([], undefined)).toEqual([]);
  });

  it('accepts deeply frozen inputs and changes nothing', () => {
    const presets = deepFreeze([{ ...PRESET, settings: settingsWith({}) }]);
    const media = deepFreeze(mediaWith({ video: 'unknown' }));
    const before = JSON.stringify([presets, media]);

    const choices = exportPresetChoices(presets, media);

    expect(choices).toEqual([{ preset: presets[0], availability: { status: 'unknown' } }]);
    expect(JSON.stringify([presets, media])).toBe(before);
  });

  it('returns a new list each time and keeps nothing between calls', () => {
    const first = exportPresetChoices(EXPORT_PRESETS, mediaWith({ video: 'unsupported' }));
    const second = exportPresetChoices(EXPORT_PRESETS, mediaWith());

    expect(first).not.toBe(second);
    expect(first[0]?.availability).toEqual({ status: 'unavailable', track: 'video' });
    expect(second[0]?.availability).toEqual({ status: 'available' });
  });
});

interface FakeEncoderClass {
  readonly configs: unknown[];
  isConfigSupported(config: unknown): Promise<{ readonly supported: boolean }>;
}

describe('a check that timed out and later answers no, through media’s probe (AV3)', () => {
  it('goes from unknown to unavailable, and the second probe asks only that check', async () => {
    const videoConfigs: unknown[] = [];
    const audioConfigs: unknown[] = [];
    const VideoEncoder: FakeEncoderClass = {
      configs: videoConfigs,
      isConfigSupported(config) {
        videoConfigs.push(config);
        // The first call never answers; the second says no.
        return videoConfigs.length === 1
          ? new Promise(() => undefined)
          : Promise.resolve({ supported: false });
      },
    };
    const AudioEncoder: FakeEncoderClass = {
      configs: audioConfigs,
      isConfigSupported(config) {
        audioConfigs.push(config);
        return Promise.resolve({ supported: true });
      },
    };
    const options = {
      checks: [checkById(VIDEO_CHECK_ID), checkById(AUDIO_CHECK_ID)],
      codecs: { VideoEncoder, AudioEncoder },
      timeoutMs: 10,
    };

    const first = await probeMediaCapabilities(options);
    const second = await probeMediaCapabilities(options);

    expect(exportPresetChoices(EXPORT_PRESETS, first)[0]?.availability).toEqual({
      status: 'unknown',
    });
    expect(exportPresetChoices(EXPORT_PRESETS, second)[0]?.availability).toEqual({
      status: 'unavailable',
      track: 'video',
    });
    expect(videoConfigs).toHaveLength(2);
    expect(audioConfigs).toHaveLength(1);
  });
});
