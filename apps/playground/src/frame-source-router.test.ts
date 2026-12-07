import { asAssetId } from '@moviemaker/core';
import type { FrameRequest, FrameSource, SourceFrame } from '@moviemaker/engine';
import { describe, expect, it } from 'vitest';

import { countFrames, createFrameSourceRouter } from './frame-source-router';

const requestFor = (source: string): FrameRequest => ({
  kind: 'photo',
  assetId: asAssetId('asset-1'),
  fingerprint: `fp1-10-${'a'.repeat(64)}`,
  media: { variant: 'original', source },
  maxSize: 4096,
});

const fakeFrame = (): SourceFrame & { closes: number } => {
  const frame = {
    width: 4,
    height: 3,
    closes: 0,
    close() {
      frame.closes += 1;
    },
  };
  return frame as unknown as SourceFrame & { closes: number };
};

const recorder = (answer: SourceFrame | undefined) => {
  const requests: FrameRequest[] = [];
  const source: FrameSource = {
    frame: (request) => {
      requests.push(request);
      return Promise.resolve(answer);
    },
  };
  return { source, requests };
};

describe('the frame source router', () => {
  it.each([
    ['fixture:landscape', 'fixture'],
    ['fixture:', 'fixture'],
    ['opfs:data/video.bin', 'media'],
    ['Fixture:landscape', 'media'],
    ['xfixture:landscape', 'media'],
    ['', 'media'],
  ])('sends %s to the %s source', async (source, expected) => {
    const fixture = recorder(undefined);
    const media = recorder(undefined);
    const router = createFrameSourceRouter({ fixture: fixture.source, media: media.source });
    const request = requestFor(source);

    await router.frame(request);

    expect({ fixture: fixture.requests, media: media.requests }).toEqual({
      fixture: expected === 'fixture' ? [request] : [],
      media: expected === 'media' ? [request] : [],
    });
  });

  it('passes the request on as the same object and returns the source’s frame', async () => {
    const frame = fakeFrame();
    const media = recorder(frame);
    const router = createFrameSourceRouter({
      fixture: recorder(undefined).source,
      media: media.source,
    });
    const request = requestFor('opfs:data/photo.bin');

    expect(await router.frame(request)).toBe(frame);
    expect(media.requests[0]).toBe(request);
  });

  it('lets a failure of the chosen source reach the caller', async () => {
    const failing: FrameSource = { frame: () => Promise.reject(new Error('no decoder')) };
    const router = createFrameSourceRouter({ fixture: recorder(undefined).source, media: failing });

    await expect(router.frame(requestFor('opfs:data/video.bin'))).rejects.toThrow('no decoder');
  });
});

describe('the frame counter', () => {
  it('counts each frame handed out and each one closed, once however often it is closed', async () => {
    const first = fakeFrame();
    const second = fakeFrame();
    const answers = [first, second, undefined];
    const counted = countFrames({ frame: () => Promise.resolve(answers.shift()) });

    const handedFirst = await counted.source.frame(requestFor('a'));
    const handedSecond = await counted.source.frame(requestFor('b'));
    expect(await counted.source.frame(requestFor('c'))).toBeUndefined();
    expect(counted.counts()).toEqual({ handedOut: 2, closed: 0 });

    handedFirst?.close();
    handedFirst?.close();
    expect(counted.counts()).toEqual({ handedOut: 2, closed: 1 });
    expect(handedSecond).toBe(second);
    handedSecond?.close();

    expect(counted.counts()).toEqual({ handedOut: 2, closed: 2 });
    expect(first.closes).toBe(2);
    expect(second.closes).toBe(1);
  });
});
