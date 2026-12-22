import {
  ALL_FORMATS,
  AudioSample,
  AudioSampleSource,
  BlobSource,
  BufferTarget,
  CanvasSource,
  Input,
  Mp4OutputFormat,
  Output,
  QUALITY_MEDIUM,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny';
import type { Rotation } from 'mediabunny';

import { PHOTO_RING, cssColor, patternRects, videoRingColor } from '../fixture-patterns';
import type { PatternRect } from '../fixture-patterns';
import { withOrientation, withoutIccProfile } from './exif';
import type { ByteOrder } from './exif';

export type MadeValue = string | number | boolean;

/** What the generator made: `made` lists what was asked, so tests can restate it. */
export interface GeneratedFixture {
  readonly name: string;
  readonly made: Readonly<Record<string, MadeValue>>;
  readonly base64: string;
}

const VIDEO_WIDTH = 320;
const VIDEO_HEIGHT = 180;
// Baseline, level 3.1.
const BASELINE_CODEC = 'avc1.42001f';
const KEY_FRAME_INTERVAL_SECONDS = 0.5;
const PHOTO_WIDTH = 64;
const PHOTO_HEIGHT = 48;
const JPEG_QUALITY = 0.92;
const TONE_AMPLITUDE = 0.25;

interface AudioSpec {
  readonly sampleRate: number;
  readonly channels: number;
  readonly seconds: number;
  /** Bits per second; without it the encoder runs at medium quality. */
  readonly bitrate?: number;
  /** The first channel's tone; channel `n` sounds at this times `n + 1`. Without it, 440 Hz. */
  readonly toneHz?: number;
}

interface VideoSpec {
  readonly name: string;
  readonly frames: number;
  readonly rateNumerator: number;
  readonly rateDenominator: number;
  readonly rotation: Rotation;
  readonly flipped: boolean;
  readonly audio: AudioSpec | null;
}

const VIDEO_SPECS: readonly VideoSpec[] = [
  {
    name: 'video-h264-aac',
    frames: 60,
    rateNumerator: 30000,
    rateDenominator: 1001,
    rotation: 0,
    flipped: false,
    audio: { sampleRate: 48000, channels: 2, seconds: 1.9 },
  },
  {
    name: 'video-h264',
    frames: 50,
    rateNumerator: 25,
    rateDenominator: 1,
    rotation: 0,
    flipped: false,
    audio: null,
  },
  {
    name: 'video-rotated-90',
    frames: 30,
    rateNumerator: 30,
    rateDenominator: 1,
    rotation: 90,
    flipped: false,
    audio: null,
  },
  {
    name: 'video-mirrored',
    frames: 15,
    rateNumerator: 30,
    rateDenominator: 1,
    rotation: 0,
    flipped: true,
    audio: null,
  },
  {
    name: 'video-h264-aac-660hz',
    frames: 60,
    rateNumerator: 30000,
    rateDenominator: 1001,
    rotation: 0,
    flipped: false,
    audio: { sampleRate: 48000, channels: 2, seconds: 1.9, toneHz: 660 },
  },
];

const AUDIO_ONLY_NAME = 'audio-aac';
const AUDIO_ONLY: AudioSpec = { sampleRate: 44100, channels: 1, seconds: 1 };

const AUDIO_STEREO_NAME = 'audio-aac-stereo-20s';
const AUDIO_STEREO: AudioSpec = { sampleRate: 44100, channels: 2, seconds: 20, bitrate: 96000 };

const PHOTO_ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

function paintRects(context: OffscreenCanvasRenderingContext2D, rects: readonly PatternRect[]) {
  for (const rect of rects) {
    context.fillStyle = cssColor(rect.color);
    context.fillRect(rect.x, rect.y, rect.width, rect.height);
  }
}

function createCanvas(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('no 2D context for a fixture picture');
  return { canvas, context };
}

function toBase64(bytes: Uint8Array): string {
  const chunk = 0x8000;
  let text = '';
  for (let start = 0; start < bytes.length; start += chunk) {
    text += String.fromCharCode(...bytes.subarray(start, start + chunk));
  }
  return btoa(text);
}

function toneSample(audio: AudioSpec): AudioSample {
  const frames = Math.round(audio.sampleRate * audio.seconds);
  const data = new Float32Array(frames * audio.channels);
  for (let channel = 0; channel < audio.channels; channel += 1) {
    const frequency = (audio.toneHz ?? 440) * (channel + 1);
    for (let index = 0; index < frames; index += 1) {
      data[channel * frames + index] =
        TONE_AMPLITUDE * Math.sin((2 * Math.PI * frequency * index) / audio.sampleRate);
    }
  }
  return new AudioSample({
    data,
    format: 'f32-planar',
    numberOfChannels: audio.channels,
    sampleRate: audio.sampleRate,
    timestamp: 0,
  });
}

function expectEqual(name: string, what: string, actual: unknown, expected: unknown): void {
  if (actual !== expected) {
    throw new Error(`${name}: ${what} is ${String(actual)}, expected ${String(expected)}`);
  }
}

// Reads the file back, so a muxer or encoder that ignored a request fails here and not in a test.
async function checkMp4(
  name: string,
  bytes: Uint8Array<ArrayBuffer>,
  video: VideoSpec | null,
  audio: AudioSpec | null,
) {
  const input = new Input({ source: new BlobSource(new Blob([bytes])), formats: ALL_FORMATS });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    expectEqual(name, 'has a video track', videoTrack !== null, video !== null);
    if (video !== null && videoTrack !== null) {
      expectEqual(name, 'video codec', videoTrack.codec, 'avc');
      const codecString = (await videoTrack.getCodecParameterString()) ?? '';
      expectEqual(
        name,
        'a Baseline codec string',
        /^avc1\.42[0-9a-f]{4}$/i.test(codecString),
        true,
      );
      expectEqual(name, 'coded width', videoTrack.codedWidth, VIDEO_WIDTH);
      expectEqual(name, 'coded height', videoTrack.codedHeight, VIDEO_HEIGHT);
      expectEqual(name, 'rotation', await videoTrack.getRotation(), video.rotation);
      expectEqual(name, 'flip', await videoTrack.getFlip(), video.flipped);
      const stats = await videoTrack.computePacketStats();
      expectEqual(name, 'frame count', stats.packetCount, video.frames);
    }
    const audioTrack = await input.getPrimaryAudioTrack();
    expectEqual(name, 'has an audio track', audioTrack !== null, audio !== null);
    if (audio !== null && audioTrack !== null) {
      expectEqual(name, 'audio codec', audioTrack.codec, 'aac');
      expectEqual(
        name,
        'audio codec string',
        await audioTrack.getCodecParameterString(),
        'mp4a.40.2',
      );
      expectEqual(name, 'sample rate', audioTrack.sampleRate, audio.sampleRate);
      expectEqual(name, 'channels', audioTrack.numberOfChannels, audio.channels);
    }
  } finally {
    input.dispose();
  }
}

async function makeMp4(
  video: VideoSpec | null,
  audio: AudioSpec | null,
): Promise<Uint8Array<ArrayBuffer>> {
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  // Without a creation time the file does not change from one run to the next.
  output.setMetadataTags({ creationTime: null });

  let videoSource: CanvasSource | null = null;
  const surface = createCanvas(VIDEO_WIDTH, VIDEO_HEIGHT);
  if (video !== null) {
    videoSource = new CanvasSource(surface.canvas, {
      codec: 'avc',
      quality: QUALITY_MEDIUM,
      fullCodecString: BASELINE_CODEC,
      hardwareAcceleration: 'prefer-software',
      keyFrameInterval: KEY_FRAME_INTERVAL_SECONDS,
    });
    output.addVideoTrack(videoSource, {
      rotation: video.rotation,
      flip: video.flipped,
      frameRate: video.rateNumerator / video.rateDenominator,
    });
  }
  let audioSource: AudioSampleSource | null = null;
  if (audio !== null) {
    audioSource = new AudioSampleSource(
      audio.bitrate === undefined
        ? { codec: 'aac', quality: QUALITY_MEDIUM }
        : { codec: 'aac', bitrate: audio.bitrate },
    );
    output.addAudioTrack(audioSource);
  }

  await output.start();
  if (video !== null && videoSource !== null) {
    const frameSeconds = video.rateDenominator / video.rateNumerator;
    for (let frame = 0; frame < video.frames; frame += 1) {
      paintRects(surface.context, patternRects(VIDEO_WIDTH, VIDEO_HEIGHT, videoRingColor(frame)));
      await videoSource.add(frame * frameSeconds, frameSeconds);
    }
    videoSource.close();
  }
  if (audio !== null && audioSource !== null) {
    const sample = toneSample(audio);
    await audioSource.add(sample);
    sample.close();
    audioSource.close();
  }
  await output.finalize();

  if (target.buffer === null) throw new Error('the muxer wrote no file');
  return new Uint8Array(target.buffer);
}

async function makeVideoFixture(spec: VideoSpec): Promise<GeneratedFixture> {
  const bytes = await makeMp4(spec, spec.audio);
  await checkMp4(spec.name, bytes, spec, spec.audio);
  const made: Record<string, MadeValue> = {
    container: 'mp4',
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    frames: spec.frames,
    frameRateNumerator: spec.rateNumerator,
    frameRateDenominator: spec.rateDenominator,
    rotation: spec.rotation,
    flipped: spec.flipped,
  };
  if (spec.audio !== null) {
    made['audioSampleRate'] = spec.audio.sampleRate;
    made['audioChannels'] = spec.audio.channels;
    made['audioRequestedSeconds'] = spec.audio.seconds;
    if (spec.audio.toneHz !== undefined) made['audioToneHz'] = spec.audio.toneHz;
  }
  return { name: spec.name, made, base64: toBase64(bytes) };
}

async function makeAudioFixture(name: string, audio: AudioSpec): Promise<GeneratedFixture> {
  const bytes = await makeMp4(null, audio);
  await checkMp4(name, bytes, null, audio);
  const made: Record<string, MadeValue> = {
    container: 'mp4',
    audioSampleRate: audio.sampleRate,
    audioChannels: audio.channels,
    // The encoder pads to whole 1024-sample frames, so the file is a little longer.
    audioRequestedSeconds: audio.seconds,
  };
  if (audio.bitrate !== undefined) made['audioBitrate'] = audio.bitrate;
  return { name, made, base64: toBase64(bytes) };
}

async function encodeImage(
  width: number,
  height: number,
  type: 'image/jpeg' | 'image/png',
): Promise<Uint8Array> {
  const { canvas, context } = createCanvas(width, height);
  paintRects(context, patternRects(width, height, PHOTO_RING));
  const blob = await canvas.convertToBlob({ type, quality: JPEG_QUALITY });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return type === 'image/jpeg' ? withoutIccProfile(bytes) : bytes;
}

async function makePhotoFixtures(): Promise<GeneratedFixture[]> {
  const plain = await encodeImage(PHOTO_WIDTH, PHOTO_HEIGHT, 'image/jpeg');
  const fixtures: GeneratedFixture[] = [];
  for (const orientation of PHOTO_ORIENTATIONS) {
    // Odd values are little-endian, even values big-endian, so both readers are exercised.
    const byteOrder: ByteOrder = orientation % 2 === 1 ? 'little' : 'big';
    fixtures.push({
      name: `photo-orientation-${orientation}`,
      made: {
        format: 'jpeg',
        width: PHOTO_WIDTH,
        height: PHOTO_HEIGHT,
        orientation,
        byteOrder,
      },
      base64: toBase64(withOrientation(plain, orientation, byteOrder)),
    });
  }
  const portrait = await encodeImage(PHOTO_HEIGHT, PHOTO_WIDTH, 'image/jpeg');
  fixtures.push({
    name: 'photo-no-exif',
    made: { format: 'jpeg', width: PHOTO_HEIGHT, height: PHOTO_WIDTH },
    base64: toBase64(portrait),
  });
  const png = await encodeImage(40, 30, 'image/png');
  fixtures.push({
    name: 'photo-png',
    made: { format: 'png', width: 40, height: 30 },
    base64: toBase64(png),
  });
  return fixtures;
}

async function requireEncoders(): Promise<void> {
  const h264 = await canEncodeVideo('avc', {
    width: VIDEO_WIDTH,
    height: VIDEO_HEIGHT,
    fullCodecString: BASELINE_CODEC,
    hardwareAcceleration: 'prefer-software',
  });
  if (!h264)
    throw new Error('this browser cannot encode H.264 Baseline; use Chrome on Windows or macOS');
  for (const audio of [VIDEO_SPECS[0]?.audio, AUDIO_ONLY, AUDIO_STEREO]) {
    const accepted =
      audio !== null &&
      audio !== undefined &&
      (await canEncodeAudio('aac', {
        numberOfChannels: audio.channels,
        sampleRate: audio.sampleRate,
      }));
    if (!accepted)
      throw new Error('this browser cannot encode AAC; use Chrome on Windows or macOS');
  }
}

/** Makes every fixture medium of the media tests, in the order of the registry. */
export async function generateFixtureMedia(): Promise<GeneratedFixture[]> {
  await requireEncoders();
  const fixtures: GeneratedFixture[] = [];
  for (const spec of VIDEO_SPECS) fixtures.push(await makeVideoFixture(spec));
  fixtures.push(await makeAudioFixture(AUDIO_ONLY_NAME, AUDIO_ONLY));
  fixtures.push(await makeAudioFixture(AUDIO_STEREO_NAME, AUDIO_STEREO));
  fixtures.push(...(await makePhotoFixtures()));
  return fixtures;
}
