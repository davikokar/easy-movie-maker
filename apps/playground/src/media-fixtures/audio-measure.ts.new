import { AudioSampleSink, BlobSource, Input, MP4, QTFF } from 'mediabunny';

/** The level at which a frame counts as the start of the tone. */
export const ONSET_LEVEL = 0.01;

/** The frames 0 to 450, in front of the onset every fixture showed (frame 451). */
export const LEAD_FRAMES = 451;

/** The steady stretch of the tone that its phase is fitted over, in seconds. */
const FIT_FROM_SECONDS = 0.2;
const FIT_TO_SECONDS = 0.8;

export interface MeasuredChunk {
  /** The chunk's timestamp in microseconds, as Mediabunny reports it. */
  readonly timestampMicros: number;
  readonly sampleRate: number;
  readonly channels: number;
  readonly frames: number;
}

/** A sine fitted to one channel over the steady stretch, against the generator's `sin(2π f n / rate)`. */
export interface ToneFit {
  readonly channel: number;
  /** The generator's frequency for the channel: 440 Hz times its number plus one. */
  readonly hz: number;
  readonly amplitude: number;
  readonly periodFrames: number;
  /** The delay P of the decoded tone behind the generator's, in frames, modulo one period; null when the stretch is silent. */
  readonly lagFrames: number | null;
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
  /** The largest absolute value in any channel over frames 0 to `LEAD_FRAMES` − 1. */
  readonly leadPeak: number | null;
  /** The last decoded frame whose absolute value reaches `ONSET_LEVEL` in any channel; null when none does. */
  readonly toneEndFrame: number | null;
  readonly fits: readonly ToneFit[];
}

function fitTone(values: Float32Array, channel: number, rate: number): ToneFit {
  const hz = 440 * (channel + 1);
  const omega = (2 * Math.PI * hz) / rate;
  const from = Math.round(FIT_FROM_SECONDS * rate);
  const to = Math.min(values.length, Math.round(FIT_TO_SECONDS * rate));
  let ss = 0;
  let sc = 0;
  let cc = 0;
  let xs = 0;
  let xc = 0;
  for (let n = from; n < to; n += 1) {
    const s = Math.sin(omega * n);
    const c = Math.cos(omega * n);
    const x = values[n] as number;
    ss += s * s;
    sc += s * c;
    cc += c * c;
    xs += x * s;
    xc += x * c;
  }
  const determinant = ss * cc - sc * sc;
  const periodFrames = rate / hz;
  if (!(determinant > 0)) return { channel, hz, amplitude: 0, periodFrames, lagFrames: null };
  // x ≈ a sin + b cos = A sin(ω n + φ), and a tone delayed by P frames has φ = −ω P.
  const a = (xs * cc - xc * sc) / determinant;
  const b = (xc * ss - xs * sc) / determinant;
  const amplitude = Math.hypot(a, b);
  const phase = Math.atan2(b, a);
  const lag = -phase / omega;
  return {
    channel,
    hz,
    amplitude,
    periodFrames,
    lagFrames: amplitude > 0 ? ((lag % periodFrames) + periodFrames) % periodFrames : null,
  };
}

export async function measureAudio(blob: Blob): Promise<AudioMeasurement> {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF] });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (track === null) throw new Error('the file has no audio track');
    const durationMicros = Math.round((await track.computeDuration()) * 1_000_000);
    const canDecode = await track.canDecode();
    const chunks: MeasuredChunk[] = [];
    const decoded: Float32Array[][] = [];
    let totalFrames = 0;
    let onsetFrame: number | null = null;
    let toneEndFrame: number | null = null;

    if (canDecode) {
      for await (const sample of new AudioSampleSink(track).samples()) {
        try {
          chunks.push({
            timestampMicros: sample.microsecondTimestamp,
            sampleRate: sample.sampleRate,
            channels: sample.numberOfChannels,
            frames: sample.numberOfFrames,
          });
          let earliest = -1;
          let latest = -1;
          for (let plane = 0; plane < sample.numberOfChannels; plane += 1) {
            const values = new Float32Array(sample.numberOfFrames);
            sample.copyTo(values, { planeIndex: plane, format: 'f32-planar' });
            (decoded[plane] ??= []).push(values);
            const at = values.findIndex((value) => Math.abs(value) >= ONSET_LEVEL);
            if (at >= 0 && (earliest < 0 || at < earliest)) earliest = at;
            const last = values.findLastIndex((value) => Math.abs(value) >= ONSET_LEVEL);
            if (last > latest) latest = last;
          }
          if (onsetFrame === null && earliest >= 0) onsetFrame = totalFrames + earliest;
          if (latest >= 0) toneEndFrame = totalFrames + latest;
          totalFrames += sample.numberOfFrames;
        } finally {
          sample.close();
        }
      }
    }

    const first = chunks[0];
    const channels = decoded.map((parts) => {
      const whole = new Float32Array(totalFrames);
      let at = 0;
      for (const part of parts) {
        whole.set(part, at);
        at += part.length;
      }
      return whole;
    });
    let leadPeak: number | null = null;
    for (const values of channels) {
      for (let n = 0; n < Math.min(LEAD_FRAMES, values.length); n += 1) {
        leadPeak = Math.max(leadPeak ?? 0, Math.abs(values[n] as number));
      }
    }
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
      leadPeak,
      toneEndFrame,
      fits:
        first === undefined
          ? []
          : channels.map((values, channel) => fitTone(values, channel, first.sampleRate)),
    };
  } finally {
    input.dispose();
  }
}
