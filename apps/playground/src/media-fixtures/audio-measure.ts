import { AudioSampleSink, BlobSource, Input, MP4, QTFF } from 'mediabunny';

/** The level at which a frame counts as the start of the tone. */
export const ONSET_LEVEL = 0.01;

export interface MeasuredChunk {
  /** The chunk's timestamp in microseconds, as Mediabunny reports it. */
  readonly timestampMicros: number;
  readonly sampleRate: number;
  readonly channels: number;
  readonly frames: number;
}

/** What Chrome's AAC decoder gives through `AudioSampleSink`, read over the whole primary audio track. */
export interface AudioMeasurement {
  readonly codec: string | null;
  readonly canDecode: boolean;
  /** The first chunk's timestamp in microseconds; null when no chunk came. */
  readonly t0Micros: number | null;
  readonly chunks: readonly MeasuredChunk[];
  readonly totalFrames: number;
  /** `computeDuration()` of the track, in microseconds. */
  readonly durationMicros: number;
  /** The first decoded frame whose absolute value reaches `ONSET_LEVEL` in any channel, counted from the first decoded frame; null when none does. */
  readonly onsetFrame: number | null;
  /** `onsetFrame` in milliseconds at the first chunk's rate. */
  readonly onsetMs: number | null;
}

export async function measureAudio(blob: Blob): Promise<AudioMeasurement> {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF] });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (track === null) throw new Error('the file has no audio track');
    const durationMicros = Math.round((await track.computeDuration()) * 1_000_000);
    const canDecode = await track.canDecode();
    const chunks: MeasuredChunk[] = [];
    let totalFrames = 0;
    let onsetFrame: number | null = null;

    if (canDecode) {
      for await (const sample of new AudioSampleSink(track).samples()) {
        try {
          chunks.push({
            timestampMicros: sample.microsecondTimestamp,
            sampleRate: sample.sampleRate,
            channels: sample.numberOfChannels,
            frames: sample.numberOfFrames,
          });
          if (onsetFrame === null) {
            let earliest = -1;
            for (let plane = 0; plane < sample.numberOfChannels; plane += 1) {
              const values = new Float32Array(sample.numberOfFrames);
              sample.copyTo(values, { planeIndex: plane, format: 'f32-planar' });
              const at = values.findIndex((value) => Math.abs(value) >= ONSET_LEVEL);
              if (at >= 0 && (earliest < 0 || at < earliest)) earliest = at;
            }
            if (earliest >= 0) onsetFrame = totalFrames + earliest;
          }
          totalFrames += sample.numberOfFrames;
        } finally {
          sample.close();
        }
      }
    }

    const first = chunks[0];
    return {
      codec: await track.getCodecParameterString(),
      canDecode,
      t0Micros: first?.timestampMicros ?? null,
      chunks,
      totalFrames,
      durationMicros,
      onsetFrame,
      onsetMs:
        onsetFrame !== null && first !== undefined ? (onsetFrame / first.sampleRate) * 1000 : null,
    };
  } finally {
    input.dispose();
  }
}
