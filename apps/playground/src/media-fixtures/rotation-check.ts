import { BlobSource, Input, MP4, QTFF, VideoSampleSink } from 'mediabunny';

export type Rgb = readonly [number, number, number];

export interface DisplayQuadrants {
  readonly topLeft: Rgb;
  readonly topRight: Rgb;
  readonly bottomLeft: Rgb;
  readonly bottomRight: Rgb;
}

/** What Chrome's `<video>` element drew at time 0, compared with the same frame decoded by Mediabunny and turned by hand. */
export interface TurnReport {
  readonly elementWidth: number;
  readonly elementHeight: number;
  /** The decoded frame's size before any turn. */
  readonly decodedWidth: number;
  readonly decodedHeight: number;
  /** The element's picture at the middle of each quarter of its display. */
  readonly elementQuadrants: DisplayQuadrants;
  /** Mean absolute difference per channel; null where the two pictures differ in size. */
  readonly clockwiseDifference: number | null;
  readonly counterClockwiseDifference: number | null;
}

const PATCH = 5;

async function drawElementFrame(blob: Blob): Promise<ImageData> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  try {
    video.muted = true;
    video.preload = 'auto';
    await new Promise<void>((resolve, reject) => {
      video.addEventListener('loadeddata', () => resolve(), { once: true });
      video.addEventListener(
        'error',
        () => reject(new Error(`the video element failed: ${video.error?.message ?? 'no reason'}`)),
        { once: true },
      );
      video.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (context === null) throw new Error('no 2D context for the video frame');
    context.drawImage(video, 0, 0);
    return context.getImageData(0, 0, canvas.width, canvas.height);
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

async function decodeFirstFrame(blob: Blob): Promise<OffscreenCanvas> {
  const input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF] });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (track === null) throw new Error('the file has no video track');
    const sample = await new VideoSampleSink(track).getSample(0);
    if (sample === null) throw new Error('the file has no frame at time 0');
    try {
      // The sample's own turn is Mediabunny's idea of rotation; this check applies the probed one itself.
      sample.setRotation(0);
      sample.setFlip(false);
      const canvas = new OffscreenCanvas(sample.displayWidth, sample.displayHeight);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (context === null) throw new Error('no 2D context for the decoded frame');
      sample.draw(context, 0, 0);
      return canvas;
    } finally {
      sample.close();
    }
  } finally {
    input.dispose();
  }
}

/** A copy of `source` turned clockwise by `degrees`, on a y-down canvas where a positive angle is clockwise. */
function turnClockwise(source: OffscreenCanvas, degrees: number): ImageData {
  const quarterTurns = (((degrees / 90) % 4) + 4) % 4;
  const sideways = quarterTurns % 2 === 1;
  const width = sideways ? source.height : source.width;
  const height = sideways ? source.width : source.height;
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no 2D context for the turned frame');
  const origin = [
    [0, 0],
    [source.height, 0],
    [source.width, source.height],
    [0, source.width],
  ][quarterTurns];
  context.translate(origin?.[0] ?? 0, origin?.[1] ?? 0);
  context.rotate((quarterTurns * Math.PI) / 2);
  context.drawImage(source, 0, 0);
  return context.getImageData(0, 0, width, height);
}

function meanDifference(a: ImageData, b: ImageData): number | null {
  if (a.width !== b.width || a.height !== b.height) return null;
  let sum = 0;
  for (let index = 0; index < a.data.length; index += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      sum += Math.abs((a.data[index + channel] ?? 0) - (b.data[index + channel] ?? 0));
    }
  }
  return sum / ((a.data.length / 4) * 3);
}

function patchAt(image: ImageData, centerX: number, centerY: number): Rgb {
  const totals = [0, 0, 0];
  const half = Math.floor(PATCH / 2);
  for (let y = centerY - half; y <= centerY + half; y += 1) {
    for (let x = centerX - half; x <= centerX + half; x += 1) {
      const at = (y * image.width + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        totals[channel] = (totals[channel] ?? 0) + (image.data[at + channel] ?? 0);
      }
    }
  }
  const mean = (channel: number) => Math.round((totals[channel] ?? 0) / (PATCH * PATCH));
  return [mean(0), mean(1), mean(2)];
}

/** Draws `bytes` in a `<video>` and decodes its first frame, so a turn the probe reports can be checked against what Chrome shows. */
export async function checkVideoTurn(bytes: Uint8Array, rotation: number): Promise<TurnReport> {
  const blob = new Blob([new Uint8Array(bytes)], { type: 'video/mp4' });
  const element = await drawElementFrame(blob);
  const decoded = await decodeFirstFrame(blob);
  const quarterX = Math.floor(element.width / 4);
  const quarterY = Math.floor(element.height / 4);
  return {
    elementWidth: element.width,
    elementHeight: element.height,
    decodedWidth: decoded.width,
    decodedHeight: decoded.height,
    elementQuadrants: {
      topLeft: patchAt(element, quarterX, quarterY),
      topRight: patchAt(element, element.width - quarterX, quarterY),
      bottomLeft: patchAt(element, quarterX, element.height - quarterY),
      bottomRight: patchAt(element, element.width - quarterX, element.height - quarterY),
    },
    clockwiseDifference: meanDifference(element, turnClockwise(decoded, rotation)),
    counterClockwiseDifference: meanDifference(element, turnClockwise(decoded, 360 - rotation)),
  };
}
