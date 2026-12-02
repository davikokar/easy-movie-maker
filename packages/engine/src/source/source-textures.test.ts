import { asAssetId, asClipId } from '@moviemaker/core';
import type { EditPlan, PhotoLayer, VideoLayer } from '@moviemaker/core';

import { describe, expect, it } from 'vitest';

import type { BackendTexture } from '../backend/index';
import { NO_FRAME_SOURCE, createSourceTextures } from './index';
import type {
  FrameRequest,
  FrameSource,
  SourceFrame,
  SourceLayer,
  UnavailableReason,
} from './index';

type Counted = { closeCount: number };
type FakeFrame = SourceFrame & Counted;

const bitmap = (width: number, height: number): FakeFrame => {
  const frame = {
    width,
    height,
    closeCount: 0,
    close() {
      frame.closeCount++;
    },
  };
  return frame as unknown as FakeFrame;
};

const videoFrame = (width: number, height: number, extra: object = {}): FakeFrame => {
  const frame = {
    displayWidth: width,
    displayHeight: height,
    rotation: 0,
    flip: false,
    ...extra,
    closeCount: 0,
    close() {
      frame.closeCount++;
    },
  };
  return frame as unknown as FakeFrame;
};

const fingerprint = (name: string) => `fp1-1-${name}`;
const photo = (source: string, assetId = 'a1'): PhotoLayer => ({
  kind: 'photo',
  clipId: asClipId(`clip-${assetId}`),
  start: 0,
  end: 1_000_000,
  effects: [],
  assetId: asAssetId(assetId),
  fingerprint: fingerprint(assetId),
  media: { variant: 'original', source },
  orientation: 1,
  rotation: 0,
  fit: 'fit',
});
const video = (source: string, assetId = 'v1', start = 0): VideoLayer => ({
  kind: 'video',
  clipId: asClipId(`clip-${assetId}`),
  start,
  end: start + 2_000_000,
  effects: [],
  assetId: asAssetId(assetId),
  fingerprint: fingerprint(assetId),
  media: { variant: 'original', source },
  mapping: { in: 1_000_000, out: 3_000_000, speed: 1 },
  sourceRotation: 0,
  rotation: 0,
  fit: 'fit',
});

const planOf = (...layers: SourceLayer[]): EditPlan => ({
  mode: 'preview',
  duration: 1_000_000,
  canvas: { aspect: { w: 16, h: 9 }, background: 'black' },
  visual: layers.map((layer) => ({ start: 0, end: 1_000_000, layer, captions: [] })),
  audio: [],
  diagnostics: [],
});

interface FakeOptions {
  limit?: number;
  failUploadOf?: number;
}

const makeBackend = (options: FakeOptions = {}) => {
  const limit = options.limit ?? 4096;
  const state = {
    lost: false,
    created: [] as BackendTexture[],
    deleted: [] as BackendTexture[],
    uploads: 0,
  };
  const log: string[] = [];
  const backend = {
    limits: { maxTextureSize: limit, maxViewportWidth: limit, maxViewportHeight: limit },
    createTexture(frame: SourceFrame, width: number, height: number): BackendTexture {
      state.uploads++;
      if (state.uploads === options.failUploadOf) throw new Error('upload failed');
      log.push(`upload:${width}x${height}:closed=${(frame as FakeFrame).closeCount}`);
      const texture = { width, height };
      state.created.push(texture);
      return texture;
    },
    deleteTexture(texture: BackendTexture) {
      state.deleted.push(texture);
    },
    isContextLost: () => state.lost,
  };
  return { backend, state, log, live: () => state.created.length - state.deleted.length };
};

// A frame source that answers each request from a function and records the requests.
const makeSource = (
  answer: (request: FrameRequest) => Promise<SourceFrame | undefined> | SourceFrame | undefined,
) => {
  const requests: FrameRequest[] = [];
  const source: FrameSource = {
    frame: async (request) => {
      requests.push(request);
      return answer(request);
    },
  };
  return { source, requests };
};

const unavailable = () => {
  const reports: [string, UnavailableReason][] = [];
  return {
    reports,
    onUnavailable: (assetId: string, reason: UnavailableReason) =>
      void reports.push([assetId, reason]),
  };
};

describe('requests (S2, S4, G1)', () => {
  it("asks for a photo with the plan's own media object, the asset, the fingerprint, and the size limit", async () => {
    const { backend } = makeBackend({ limit: 2048 });
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const layer = photo('fixture:landscape');
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([layer], 0);

    expect(requests).toHaveLength(1);
    const request = requests[0]!;
    expect(request.kind).toBe('photo');
    expect(request.media).toBe(layer.media);
    expect(request.assetId).toBe(layer.assetId);
    expect(request.fingerprint).toBe(layer.fingerprint);
    expect(request.maxSize).toBe(2048);
  });

  it('uses the smallest of the texture and viewport limits as the size limit', async () => {
    const { backend } = makeBackend();
    const limits = { maxTextureSize: 8192, maxViewportWidth: 4096, maxViewportHeight: 2048 };
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const sources = createSourceTextures({ ...backend, limits }, source, () => undefined);

    await sources.load([photo('p')], 0);

    expect(requests[0]?.maxSize).toBe(2048);
  });

  it.each([
    ['at the start of the clip', 0, 1_000_000],
    ['inside the clip', 500_000, 1_500_000],
    ['at the last microsecond', 1_999_999, 2_999_999],
  ])('asks for a video at the source time of core, %s', async (_label, t, sourceTime) => {
    const { backend } = makeBackend();
    const { source, requests } = makeSource(() => videoFrame(120, 80));
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([video('v')], t);

    expect(requests).toEqual([expect.objectContaining({ kind: 'video', sourceTime })]);
  });

  describe('a video layer that ended before t', () => {
    // Source [1 s, 5 s) at speed 2 on the timeline [3 s, 5 s).
    const fast: VideoLayer = {
      ...video('v', 'v1', 3_000_000),
      end: 5_000_000,
      mapping: { in: 1_000_000, out: 5_000_000, speed: 2 },
    };

    it.each([
      ['inside the layer', 3_500_000, 2_000_000],
      ['at its last microsecond', 4_999_999, 4_999_998],
      ['at its end', 5_000_000, 4_999_999],
      ['long after its end', 5_400_000, 4_999_999],
    ])('asks for the source time %s', async (_label, t, sourceTime) => {
      const { backend } = makeBackend();
      const { source, requests } = makeSource(() => videoFrame(120, 80));
      const { reports, onUnavailable } = unavailable();
      const sources = createSourceTextures(backend, source, onUnavailable);

      const set = await sources.load([fast], t);

      expect(requests).toEqual([expect.objectContaining({ kind: 'video', sourceTime })]);
      expect(set?.textureOf(fast)).toBeDefined();
      expect(reports).toEqual([]);
    });

    it('still rejects a time before the layer starts', async () => {
      const { backend } = makeBackend();
      const { source } = makeSource(() => videoFrame(120, 80));
      const sources = createSourceTextures(backend, source, () => undefined);

      await expect(sources.load([fast], 2_999_999)).rejects.toThrow();
    });

    it('leaves a photo layer alone', async () => {
      const { backend } = makeBackend();
      const { source, requests } = makeSource(() => bitmap(10, 10));
      const sources = createSourceTextures(backend, source, () => undefined);

      await sources.load([photo('p')], 5_400_000);

      expect(requests).toEqual([expect.objectContaining({ kind: 'photo' })]);
    });
  });

  it('answers every request with none when it has no frame source option', async () => {
    const { backend, state } = makeBackend();
    const { reports, onUnavailable } = unavailable();
    const sources = createSourceTextures(backend, NO_FRAME_SOURCE, onUnavailable);

    const set = await sources.load([photo('p')], 0);

    expect(set?.textureOf(photo('p'))).toBeUndefined();
    expect(reports).toEqual([['a1', 'none']]);
    expect(state.created).toEqual([]);
  });
});

describe('ownership of frames (S3)', () => {
  it('closes a frame exactly once, right after its upload', async () => {
    const { backend, log } = makeBackend();
    const frame = bitmap(120, 80);
    const { source } = makeSource(() => frame);
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([photo('p')], 0);

    expect(frame.closeCount).toBe(1);
    expect(log).toEqual(['upload:120x80:closed=0']);
  });

  it('closes a video frame once and deletes its texture at the end of the frame', async () => {
    const { backend, live } = makeBackend();
    const frame = videoFrame(120, 80);
    const { source } = makeSource(() => frame);
    const sources = createSourceTextures(backend, source, () => undefined);

    const set = await sources.load([video('v')], 0);
    const during = live();
    set?.release();

    expect(frame.closeCount).toBe(1);
    expect([during, live()]).toEqual([1, 0]);
  });

  it('closes the frame it got when a sibling request rejects, and draws the sibling as unavailable', async () => {
    const { backend } = makeBackend();
    const frame = videoFrame(120, 80);
    const { source } = makeSource((request) => {
      if (request.assetId === asAssetId('v2')) throw new Error('decode failed');
      return frame;
    });
    const { reports, onUnavailable } = unavailable();
    const sources = createSourceTextures(backend, source, onUnavailable);
    const first = video('v1', 'v1');
    const second = video('v2', 'v2');

    const set = await sources.load([first, second], 0);

    expect(frame.closeCount).toBe(1);
    expect(set?.textureOf(first)).toBeDefined();
    expect(set?.textureOf(second)).toBeUndefined();
    expect(reports).toEqual([['v2', 'error']]);
  });

  it('closes every frame and deletes the textures it made when an upload throws, then rejects', async () => {
    const { backend, state } = makeBackend({ failUploadOf: 2 });
    const frames = [videoFrame(10, 10), videoFrame(10, 10), videoFrame(10, 10)];
    const { source } = makeSource(
      (request) => frames[Number(String(request.assetId).slice(1)) - 1],
    );
    const sources = createSourceTextures(backend, source, () => undefined);

    const loading = sources.load([video('v', 'v1'), video('v', 'v2'), video('v', 'v3')], 0);

    await expect(loading).rejects.toThrow('upload failed');
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 1, 1]);
    expect(state.deleted).toEqual(state.created);
  });

  it('closes a frame returned twice only once', async () => {
    const { backend } = makeBackend();
    const frame = videoFrame(10, 10);
    const { source } = makeSource(() => frame);
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([video('v', 'v1'), video('v', 'v2')], 0);

    expect(frame.closeCount).toBe(1);
  });

  it('closes every frame and answers undefined when the context is lost while it waits (S7)', async () => {
    const { backend, state } = makeBackend();
    const frames = [bitmap(10, 10), bitmap(10, 10)];
    const { source } = makeSource(async (request) => {
      state.lost = true;
      return frames[request.assetId === asAssetId('a1') ? 0 : 1];
    });
    const sources = createSourceTextures(backend, source, () => undefined);

    const set = await sources.load([photo('p', 'a1'), photo('q', 'a2')], 0);

    expect(set).toBeUndefined();
    expect(frames.map((frame) => frame.closeCount)).toEqual([1, 1]);
    expect(state.created).toEqual([]);
  });

  it('closes the frame and answers undefined when a loss was handled while it waited', async () => {
    const { backend, state } = makeBackend();
    const frame = bitmap(10, 10);
    const { source } = makeSource(() => {
      sources.forgetAll();
      return frame;
    });
    const sources = createSourceTextures(backend, source, () => undefined);

    const set = await sources.load([photo('p')], 0);

    expect(set).toBeUndefined();
    expect(frame.closeCount).toBe(1);
    expect(state.created).toEqual([]);
  });
});

describe('invalid frames (S8)', () => {
  it.each([
    ['0x0', bitmap(0, 0)],
    ['a width of 0', bitmap(0, 10)],
    ['a fractional width', bitmap(10.5, 10)],
    ['a negative height', bitmap(10, -1)],
    ['a video frame with its own rotation', videoFrame(10, 10, { rotation: 90 })],
    ['a video frame that is flipped', videoFrame(10, 10, { flip: true })],
    ['a video frame of size 0', videoFrame(0, 10)],
  ])('closes %s, uploads nothing, and reports invalid-frame', async (_label, frame) => {
    const { backend, state } = makeBackend();
    const { source } = makeSource(() => frame);
    const { reports, onUnavailable } = unavailable();
    const sources = createSourceTextures(backend, source, onUnavailable);
    const layer = 'displayWidth' in frame ? video('v', 'x') : photo('p', 'x');

    const set = await sources.load([layer], 0);

    expect(frame.closeCount).toBe(1);
    expect(state.created).toEqual([]);
    expect(set?.textureOf(layer)).toBeUndefined();
    expect(reports).toEqual([['x', 'invalid-frame']]);
  });

  it('accepts a video frame without rotation or flip attributes, as a browser before Chromium 138 gives', async () => {
    const { backend } = makeBackend();
    const frame = {
      displayWidth: 10,
      displayHeight: 10,
      closeCount: 0,
      close() {},
    } as unknown as FakeFrame;
    const { source } = makeSource(() => frame);
    const sources = createSourceTextures(backend, source, () => undefined);
    const layer = video('v');

    const set = await sources.load([layer], 0);

    expect(set?.textureOf(layer)).toBeDefined();
  });
});

describe('reports (S8)', () => {
  it('reports each asset and reason once until the next plan', async () => {
    const { backend } = makeBackend();
    let answer: 'none' | 'error' = 'none';
    const { source } = makeSource(() => {
      if (answer === 'error') throw new Error('x');
      return undefined;
    });
    const { reports, onUnavailable } = unavailable();
    const sources = createSourceTextures(backend, source, onUnavailable);
    const layer = photo('p');

    await sources.load([layer], 0);
    await sources.load([layer], 1);
    answer = 'error';
    await sources.load([layer], 2);
    await sources.load([layer], 3);
    sources.setPlan(planOf(layer));
    await sources.load([layer], 4);

    expect(reports).toEqual([
      ['a1', 'none'],
      ['a1', 'error'],
      ['a1', 'error'],
    ]);
  });
});

describe('clamping (S6)', () => {
  it('uploads an oversize frame at the clamped size and closes the frame', async () => {
    const { backend, log } = makeBackend({ limit: 4096 });
    const frame = bitmap(4097, 256);
    const { source } = makeSource(() => frame);
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([photo('p')], 0);

    expect(log).toEqual(['upload:4096x256:closed=0']);
    expect(frame.closeCount).toBe(1);
  });

  it('measures a video frame by its display size', async () => {
    const { backend, log } = makeBackend({ limit: 100 });
    const { source } = makeSource(() => videoFrame(200, 50));
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([video('v')], 0);

    expect(log).toEqual(['upload:100x25:closed=0']);
  });
});

describe('kept photo textures (S5)', () => {
  it('requests a photo once over 100 frames and keeps one texture', async () => {
    const { backend, live } = makeBackend();
    const { source, requests } = makeSource(() => bitmap(120, 80));
    const sources = createSourceTextures(backend, source, () => undefined);
    const layer = photo('p');
    sources.setPlan(planOf(layer));

    for (let frame = 0; frame < 100; frame++) {
      const set = await sources.load([layer], frame);
      expect(set?.textureOf(layer)).toBeDefined();
      set?.release();
    }

    expect(requests).toHaveLength(1);
    expect(live()).toBe(1);
  });

  it('keys a photo by fingerprint, variant, and source, so another variant is another texture', async () => {
    const { backend } = makeBackend();
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const sources = createSourceTextures(backend, source, () => undefined);
    const original = photo('p');
    const proxy = { ...original, media: { variant: 'proxy' as const, source: 'p' } };

    await sources.load([original], 0);
    await sources.load([proxy], 0);
    await sources.load([original, proxy], 1);

    expect(requests).toHaveLength(2);
  });

  it('requests a photo of two layers once', async () => {
    const { backend } = makeBackend();
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const sources = createSourceTextures(backend, source, () => undefined);

    await sources.load([photo('p'), { ...photo('p'), clipId: asClipId('other') }], 0);

    expect(requests).toHaveLength(1);
  });

  it('requests and uploads again after a loss, without deleting the old texture', async () => {
    const { backend, state } = makeBackend();
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const sources = createSourceTextures(backend, source, () => undefined);
    await sources.load([photo('p')], 0);

    sources.forgetAll();
    await sources.load([photo('p')], 1);

    expect(requests).toHaveLength(2);
    expect(state.deleted).toEqual([]);
    expect(state.created).toHaveLength(2);
  });

  it('deletes the textures a new plan does not use and keeps the ones it uses, also in a transition', async () => {
    const { backend, state } = makeBackend();
    const { source, requests } = makeSource(() => bitmap(10, 10));
    const sources = createSourceTextures(backend, source, () => undefined);
    const [kept, outgoing, dropped] = [photo('k', 'k'), photo('o', 'o'), photo('d', 'd')];
    await sources.load([kept, outgoing, dropped], 0);
    const droppedTexture = state.created[2];
    const plan = planOf(kept);
    const withTransition: EditPlan = {
      ...plan,
      visual: [
        {
          ...plan.visual[0]!,
          transition: {
            preset: { id: 'transition.crossfade@1' },
            start: 0,
            end: 500_000,
            outgoing,
          },
        },
      ],
    };

    sources.setPlan(withTransition);

    expect(state.deleted).toEqual([droppedTexture]);
    await sources.load([kept, outgoing], 1);
    expect(requests).toHaveLength(3);
    await sources.load([dropped], 2);
    expect(requests).toHaveLength(4);
  });
});

describe('frames of video (S5)', () => {
  it('requests a video every frame and keeps no texture: counts stay constant over 100 frames', async () => {
    const { backend, live, state } = makeBackend();
    const { source, requests } = makeSource(() => videoFrame(120, 80));
    const sources = createSourceTextures(backend, source, () => undefined);
    const layer = video('v');

    for (let frame = 0; frame < 100; frame++) {
      const set = await sources.load([layer], frame * 10_000);
      set?.release();
    }

    expect(requests).toHaveLength(100);
    expect(live()).toBe(0);
    expect(state.created).toHaveLength(100);
  });
});
