import { makeBenchVideo } from './bench-video';

export const EXPORT_PHOTO_WIDTH = 4000;
export const EXPORT_PHOTO_HEIGHT = 3000;
export const EXPORT_PHOTO_COUNT = 24;
const JPEG_QUALITY = 0.85;
const BAND_COUNT = 12;
const DISC_COUNT = 9;

// Every photo has its own hue, its own bands, and discs in its own places, so no two share a fingerprint.
function paintPhoto(context: OffscreenCanvasRenderingContext2D, index: number): void {
  const hue = (index * 360) / EXPORT_PHOTO_COUNT;
  const sky = context.createLinearGradient(0, 0, EXPORT_PHOTO_WIDTH, EXPORT_PHOTO_HEIGHT);
  sky.addColorStop(0, `hsl(${hue}, 70%, 30%)`);
  sky.addColorStop(1, `hsl(${(hue + 60) % 360}, 80%, 70%)`);
  context.fillStyle = sky;
  context.fillRect(0, 0, EXPORT_PHOTO_WIDTH, EXPORT_PHOTO_HEIGHT);

  const bandHeight = EXPORT_PHOTO_HEIGHT / BAND_COUNT;
  for (let band = 0; band < BAND_COUNT; band += 1) {
    context.fillStyle = `hsla(${(hue + band * 25) % 360}, 60%, ${35 + ((band * 7 + index) % 40)}%, 0.35)`;
    const shift = ((band * 331 + index * 157) % EXPORT_PHOTO_WIDTH) / 2;
    context.fillRect(shift, band * bandHeight, EXPORT_PHOTO_WIDTH / 2, bandHeight / 2);
  }
  for (let disc = 0; disc < DISC_COUNT; disc += 1) {
    context.fillStyle = `hsl(${(hue + 180 + disc * 20) % 360}, 75%, ${45 + disc * 4}%)`;
    context.beginPath();
    context.arc(
      ((disc * 613 + index * 211) % 3600) + 200,
      ((disc * 409 + index * 97) % 2600) + 200,
      120 + ((disc * 53 + index * 19) % 260),
      0,
      2 * Math.PI,
    );
    context.fill();
  }
}

async function makePhoto(index: number): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = new OffscreenCanvas(EXPORT_PHOTO_WIDTH, EXPORT_PHOTO_HEIGHT);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('no 2D context for an export photo');
  paintPhoto(context, index);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY });
  return new Uint8Array(await blob.arrayBuffer());
}

export interface ExportLongMedia {
  /** The 1080p H.264 MP4 of `makeBenchVideo`. */
  readonly video: Uint8Array<ArrayBuffer>;
  /** `EXPORT_PHOTO_COUNT` JPEGs of 4000 × 3000, each different. */
  readonly photos: readonly Uint8Array<ArrayBuffer>[];
}

/** The pictures of the 'long' export test movie, made in the page, since it has a canvas and Chrome's encoders. */
export async function makeExportLongMedia(): Promise<ExportLongMedia> {
  const video = await makeBenchVideo();
  const photos: Uint8Array<ArrayBuffer>[] = [];
  for (let index = 0; index < EXPORT_PHOTO_COUNT; index += 1) {
    photos.push(await makePhoto(index));
  }
  return { video, photos };
}
