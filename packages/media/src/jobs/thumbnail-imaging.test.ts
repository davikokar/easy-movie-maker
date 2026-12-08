import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MediaFrame } from '../frame-source';
import { THUMBNAIL_JPEG_QUALITY, browserThumbnailImaging } from './thumbnail-imaging';

interface Call {
  readonly name: string;
  readonly args: readonly unknown[];
}

function stubCanvas() {
  const calls: Call[] = [];
  const context = {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: 'low',
    translate: (...args: unknown[]) => calls.push({ name: 'translate', args }),
    rotate: (...args: unknown[]) => calls.push({ name: 'rotate', args }),
    drawImage: (...args: unknown[]) => calls.push({ name: 'drawImage', args }),
  };
  const sizes: [number, number][] = [];
  const blobOptions: unknown[] = [];
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(width: number, height: number) {
        sizes.push([width, height]);
      }
      getContext() {
        return context;
      }
      convertToBlob(options: unknown) {
        blobOptions.push(options);
        return Promise.resolve(new Blob([new Uint8Array([0xff, 0xd8, 0xff])]));
      }
    },
  );
  return { calls, context, sizes, blobOptions };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

const frame = { displayWidth: 400, displayHeight: 300 } as unknown as MediaFrame;

describe('the browser thumbnail imaging', () => {
  it('draws upright at the thumbnail size with high-quality smoothing', () => {
    const { calls, context, sizes } = stubCanvas();
    const surface = browserThumbnailImaging.draw(frame, 192, 144, 0);

    expect(sizes).toEqual([[192, 144]]);
    expect(surface).toMatchObject({ width: 192, height: 144 });
    expect(context.imageSmoothingEnabled).toBe(true);
    expect(context.imageSmoothingQuality).toBe('high');
    expect(calls).toEqual([
      { name: 'translate', args: [96, 72] },
      { name: 'rotate', args: [0] },
      { name: 'drawImage', args: [frame, -96, -72, 192, 144] },
    ]);
  });

  it.each([
    [90, Math.PI / 2],
    [180, Math.PI],
    [270, (3 * Math.PI) / 2],
  ] as const)(
    'turns clockwise by %i degrees, drawing the frame at its own shape',
    (rotation, angle) => {
      const { calls } = stubCanvas();
      browserThumbnailImaging.draw(frame, 144, 192, rotation);

      expect(calls.find((call) => call.name === 'rotate')?.args).toEqual([angle]);
      const drawn = calls.find((call) => call.name === 'drawImage')?.args;
      const turned = rotation === 90 || rotation === 270;
      expect(drawn?.slice(3)).toEqual(turned ? [192, 144] : [144, 192]);
    },
  );

  it('encodes a JPEG at the stated quality', async () => {
    const { blobOptions } = stubCanvas();
    const bytes = await browserThumbnailImaging.draw(frame, 96, 72, 0).encodeJpeg();

    expect(blobOptions).toEqual([{ type: 'image/jpeg', quality: THUMBNAIL_JPEG_QUALITY }]);
    expect([...bytes]).toEqual([0xff, 0xd8, 0xff]);
  });
});
