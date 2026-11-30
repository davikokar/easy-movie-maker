import { findAsset } from '../commands/guards';
import { fitFades } from '../commands/minimum-duration';
import type { AudioFade, MusicClip, NarrationClip } from '../model/index';
import type { Micros } from '../timing/index';
import { CROSSFADE_SHAPE, FADE_SHAPE } from './gain';
import { checkSourceRange } from './layers';
import type { BuiltClip, CompileState } from './layers';
import { cutEnd } from './placement';
import type { Placed } from './placement';
import type { AudioSegment, GainRamp } from './types';

/** Q1.13, provisional: the lengths of Fast, Medium, and Slow (specification §9, roadmap §7). */
export const AUDIO_FADE_DURATIONS: Readonly<Record<AudioFade, Micros>> = {
  none: 0,
  fast: 500_000,
  medium: 1_000_000,
  slow: 2_000_000,
};

function fadeRamp(direction: 'in' | 'out', start: Micros, length: Micros): GainRamp[] {
  return length > 0 ? [{ start, length, direction, shape: FADE_SHAPE }] : [];
}

/** G1, G3, G4, G5: one segment per clip of the sequence whose embedded audio is audible, in sequence order. */
function videoSegments(placed: Placed, clips: readonly BuiltClip[]): AudioSegment[] {
  const segments: AudioSegment[] = [];
  placed.project.sequence.forEach((clip, index) => {
    const layer = clips[index]?.layer;
    if (clip.kind !== 'video' || layer?.kind !== 'video' || !clip.audioEnabled) return;
    const asset = findAsset(placed.project, clip.assetId, 'video');
    if (asset.metadata.audio === undefined) return;

    const { start, end } = layer;
    const fades = fitFades(
      {
        fadeIn: AUDIO_FADE_DURATIONS[clip.audioFadeIn],
        fadeOut: AUDIO_FADE_DURATIONS[clip.audioFadeOut],
      },
      end - start,
    );
    const ramps = [
      ...fadeRamp('in', start, fades.fadeIn),
      ...fadeRamp('out', end - fades.fadeOut, fades.fadeOut),
    ];

    // G5: the transition into this clip fades its sound in, the next clip's transition fades it out.
    const incoming = clip.transitionIn?.duration ?? 0;
    const following = placed.project.sequence[index + 1]?.transitionIn?.duration ?? 0;
    if (incoming > 0) {
      ramps.push({ start, length: incoming, direction: 'in', shape: CROSSFADE_SHAPE });
    }
    if (following > 0) {
      ramps.push({
        start: end - following,
        length: following,
        direction: 'out',
        shape: CROSSFADE_SHAPE,
      });
    }

    segments.push({
      kind: 'video',
      clipId: clip.id,
      assetId: clip.assetId,
      fingerprint: layer.fingerprint,
      start,
      end,
      mapping: layer.mapping,
      pitch: clip.pitch,
      gain: { level: clip.volume, ramps },
    });
  });
  return segments;
}

/**
 * G1, G3, G4, G6, E5: a music or narration clip starting at `start` before the end of the movie. It is cut at the
 * end of the movie; its ramps stay where the stored clip puts them, and one that would start at or after the cut
 * is left out. The comparison is made without forming a sum beyond `Number.MAX_SAFE_INTEGER`.
 */
function clipSegment(
  state: CompileState,
  placed: Placed,
  kind: 'music' | 'narration',
  clip: MusicClip | NarrationClip,
  start: Micros,
  trackVolume: number,
): AudioSegment | undefined {
  const asset = findAsset(placed.project, clip.assetId, 'audio');
  const media = state.mediaOf(asset);
  checkSourceRange(state, clip.id, clip.out, asset.metadata.duration);
  const duration = placed.movieDuration;
  if (media === undefined || start >= duration) return undefined;

  const length = clip.out - clip.in;
  const fades = fitFades(clip, length);
  const fadeOutOffset = length - fades.fadeOut;
  const ramps = [
    ...fadeRamp('in', start, fades.fadeIn),
    ...(fadeOutOffset < duration - start
      ? fadeRamp('out', start + fadeOutOffset, fades.fadeOut)
      : []),
  ];

  return {
    kind,
    clipId: clip.id,
    assetId: clip.assetId,
    fingerprint: asset.fingerprint,
    start,
    end: cutEnd(start, length, duration),
    mapping: { in: clip.in, out: clip.out, speed: 1 },
    pitch: 'preserve',
    gain: { level: clip.volume * trackVolume, ramps },
  };
}

/**
 * G1 to G7: the audio segments in the order of G1 (video clips, then music, then narration), and the
 * `missing-asset` and `beyond-source` diagnostics of music and narration clips in the order of D1.
 * Ducking is not compiled (G7).
 */
export function audioSegments(
  state: CompileState,
  placed: Placed,
  clips: readonly BuiltClip[],
): readonly AudioSegment[] {
  const segments = videoSegments(placed, clips);
  const { project } = placed;
  for (const track of project.music) {
    for (const clip of track.clips) {
      const segment = clipSegment(state, placed, 'music', clip, clip.start, track.volume);
      if (segment !== undefined) segments.push(segment);
    }
  }
  project.narration.clips.forEach((clip, index) => {
    const start = placed.narrationStarts[index] ?? 0;
    const segment = clipSegment(state, placed, 'narration', clip, start, project.narration.volume);
    if (segment !== undefined) segments.push(segment);
  });
  return segments;
}
