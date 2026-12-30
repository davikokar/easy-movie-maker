import type { CodecCheck, CodecSupport, MediaCapabilities } from '@moviemaker/media';

import { EXPORT_SETTINGS_1080P } from './export-settings';
import type { ExportSettings } from './export-settings';

export interface ExportPreset {
  readonly id: string;
  readonly name: string;
  readonly settings: ExportSettings;
}

export const EXPORT_PRESETS: readonly ExportPreset[] = [
  { id: 'mp4-h264-1080p30', name: '1080p · 30 fps · MP4', settings: EXPORT_SETTINGS_1080P },
];

export type ExportPresetAvailability =
  | { readonly status: 'available' }
  | { readonly status: 'unknown' }
  | { readonly status: 'unavailable'; readonly track: 'video' | 'audio' };

export interface ExportPresetChoice {
  readonly preset: ExportPreset;
  readonly availability: ExportPresetAvailability;
}

/** The media part of the capability profile; `undefined` while there is none. */
export type ExportPresetMedia = Pick<MediaCapabilities, 'webCodecs' | 'checks'>;

// The mix is 48 kHz stereo (ADR-0008).
const MIX_SAMPLE_RATE = 48_000;
const MIX_CHANNELS = 2;

function videoCheckMatches(check: CodecCheck, settings: ExportSettings): boolean {
  return (
    check.kind === 'video-encode' &&
    check.codec === settings.video.codecString &&
    check.width === settings.box.width &&
    check.height === settings.box.height &&
    check.framerate === settings.frameRate.num / settings.frameRate.den &&
    check.bitrate === settings.video.bitrate
  );
}

function audioCheckMatches(check: CodecCheck, settings: ExportSettings): boolean {
  return (
    check.kind === 'audio-encode' &&
    check.codec === settings.audio.codecString &&
    check.bitrate === settings.audio.bitrate &&
    check.sampleRate === MIX_SAMPLE_RATE &&
    check.channels === MIX_CHANNELS
  );
}

// A missing WebCodecs class is a no, although `media` lists the check as `unknown` (AV2).
function answerOf(
  classPresent: boolean,
  checks: ExportPresetMedia['checks'],
  matches: (check: CodecCheck) => boolean,
): CodecSupport {
  if (!classPresent) return 'unsupported';
  return checks.find((entry) => matches(entry.check))?.support ?? 'unknown';
}

function availabilityOf(
  preset: ExportPreset,
  media: ExportPresetMedia | undefined,
): ExportPresetAvailability {
  if (media === undefined) return { status: 'unknown' };
  const { settings } = preset;
  const video = answerOf(media.webCodecs.videoEncoder, media.checks, (check) =>
    videoCheckMatches(check, settings),
  );
  const audio = answerOf(media.webCodecs.audioEncoder, media.checks, (check) =>
    audioCheckMatches(check, settings),
  );
  if (video === 'unsupported') return { status: 'unavailable', track: 'video' };
  if (audio === 'unsupported') return { status: 'unavailable', track: 'audio' };
  if (video === 'unknown' || audio === 'unknown') return { status: 'unknown' };
  return { status: 'available' };
}

/** Says for every preset, in order, whether this device can make it; asks nothing and keeps nothing. */
export function exportPresetChoices(
  presets: readonly ExportPreset[],
  media: ExportPresetMedia | undefined,
): readonly ExportPresetChoice[] {
  return presets.map((preset) => ({ preset, availability: availabilityOf(preset, media) }));
}
