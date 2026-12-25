import {
  AudioSampleSink,
  BlobSource,
  EncodedPacketSink,
  Input,
  MP4,
  QTFF,
  VideoSampleSink,
} from 'mediabunny';
import type { InputAudioTrack, InputVideoTrack } from 'mediabunny';

const MICROS = 1_000_000;
// T123: the mean of a square of this many pixels a side, so an edge or a block of H.264 does not decide the colour.
const SQUARE = 5;

/** The same shapes as `ExportFileReport` in `export-hook.ts`, minus what the hook knows without Mediabunny. */
export interface MovieWant {
  readonly times?: readonly number[];
  readonly points?: readonly { readonly x: number; readonly y: number }[];
  readonly ranges?: readonly { readonly from: number; readonly to: number }[];
}

export interface MovieReading {
  readonly video: {
    readonly codec: string;
    readonly width: number;
    readonly height: number;
    readonly packets: number;
    readonly times: readonly number[];
    readonly keyPackets: readonly number[];
    readonly first: number;
    readonly end: number;
  } | null;
  readonly audio: {
    readonly codec: string;
    readonly sampleRate: number;
    readonly channels: number;
    readonly packets: number;
    readonly first: number;
    readonly end: number;
  } | null;
  readonly colours: readonly (readonly (readonly [number, number, number])[])[];
  readonly levels: readonly number[];
}

const toMicros = (seconds: number): number => Math.round(seconds * MICROS);

async function codecOf(track: InputVideoTrack | InputAudioTrack): Promise<string> {
  return (await track.getCodecParameterString()) ?? track.codec ?? 'unknown';
}

async function packetTimes(
  track: InputVideoTrack | InputAudioTrack,
): Promise<{ times: number[]; keys: number[] }> {
  const times: number[] = [];
  const keys: number[] = [];
  for await (const packet of new EncodedPacketSink(track).packets(undefined, undefined, {
    metadataOnly: true,
  })) {
    const at = toMicros(packet.timestamp);
    times.push(at);
    if (packet.type === 'key') keys.push(at);
  }
  return { times, keys };
}

async function readVideo(track: InputVideoTrack): Promise<NonNullable<MovieReading['video']>> {
  const { times, keys } = await packetTimes(track);
  return {
    codec: await codecOf(track),
    width: track.displayWidth,
    height: track.displayHeight,
    packets: times.length,
    times,
    keyPackets: keys,
    first: toMicros(await track.getFirstTimestamp()),
    end: toMicros(await track.computeDuration()),
  };
}

async function readAudio(track: InputAudioTrack): Promise<NonNullable<MovieReading['audio']>> {
  const { times } = await packetTimes(track);
  return {
    codec: await codecOf(track),
    sampleRate: track.sampleRate,
    channels: track.numberOfChannels,
    packets: times.length,
    first: toMicros(await track.getFirstTimestamp()),
    end: toMicros(await track.computeDuration()),
  };
}

// One frame, drawn on a canvas, then the mean colour of a small square at each point.
async function coloursAt(
  track: InputVideoTrack,
  times: readonly number[],
  points: readonly { readonly x: number; readonly y: number }[],
): Promise<(readonly [number, number, number])[][]> {
  const rows: (readonly [number, number, number])[][] = [];
  const sink = new VideoSampleSink(track);
  for (const time of times) {
    const sample = await sink.getSample(time / MICROS);
    if (sample === null) throw new Error(`the file has no frame at ${time} µs`);
    try {
      const { displayWidth: width, displayHeight: height } = sample;
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (context === null) throw new Error('no 2D context for the decoded frame');
      sample.draw(context, 0, 0);
      rows.push(
        points.map((point) => {
          const left = Math.min(Math.max(0, Math.round(point.x * width) - 2), width - SQUARE);
          const top = Math.min(Math.max(0, Math.round(point.y * height) - 2), height - SQUARE);
          const { data } = context.getImageData(left, top, SQUARE, SQUARE);
          const sum = [0, 0, 0];
          for (let pixel = 0; pixel < SQUARE * SQUARE; pixel += 1) {
            for (let channel = 0; channel < 3; channel += 1) {
              sum[channel] = (sum[channel] as number) + (data[pixel * 4 + channel] as number);
            }
          }
          return [
            (sum[0] as number) / (SQUARE * SQUARE),
            (sum[1] as number) / (SQUARE * SQUARE),
            (sum[2] as number) / (SQUARE * SQUARE),
          ] as const;
        }),
      );
    } finally {
      sample.close();
    }
  }
  return rows;
}

// The RMS over every channel of the frames whose time lies in `[from, to)`, decoded by Chrome.
async function levelOf(
  track: InputAudioTrack,
  range: { readonly from: number; readonly to: number },
): Promise<number> {
  let squares = 0;
  let count = 0;
  for await (const sample of new AudioSampleSink(track).samples(
    range.from / MICROS,
    range.to / MICROS,
  )) {
    try {
      const first = Math.max(
        0,
        Math.ceil(((range.from - sample.microsecondTimestamp) * sample.sampleRate) / MICROS),
      );
      const end = Math.min(
        sample.numberOfFrames,
        Math.ceil(((range.to - sample.microsecondTimestamp) * sample.sampleRate) / MICROS),
      );
      for (let plane = 0; plane < sample.numberOfChannels; plane += 1) {
        const values = new Float32Array(sample.numberOfFrames);
        sample.copyTo(values, { planeIndex: plane, format: 'f32-planar' });
        for (let frame = first; frame < end; frame += 1) {
          squares += (values[frame] as number) ** 2;
          count += 1;
        }
      }
    } finally {
      sample.close();
    }
  }
  return count === 0 ? 0 : Math.sqrt(squares / count);
}

/** Reads an exported MP4 back: its tracks and packets, the colours of some decoded frames, and the loudness of some ranges. */
export async function readMovie(blob: Blob, want: MovieWant = {}): Promise<MovieReading> {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF] });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    const audioTrack = await input.getPrimaryAudioTrack();
    const times = want.times ?? [];
    const ranges = want.ranges ?? [];
    if (times.length > 0 && videoTrack === null) throw new Error('the file has no video track');
    if (ranges.length > 0 && audioTrack === null) throw new Error('the file has no sound track');

    const video = videoTrack === null ? null : await readVideo(videoTrack);
    const audio = audioTrack === null ? null : await readAudio(audioTrack);
    const colours =
      videoTrack === null ? [] : await coloursAt(videoTrack, times, want.points ?? []);
    const levels: number[] = [];
    for (const range of audioTrack === null ? [] : ranges) {
      levels.push(await levelOf(audioTrack as InputAudioTrack, range));
    }
    return { video, audio, colours, levels };
  } finally {
    input.dispose();
  }
}
