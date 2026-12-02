import { effectiveDuration, toSourceTime } from '@moviemaker/core';
import type { EditPlan, Micros, PhotoLayer, VideoLayer } from '@moviemaker/core';
import { largestSize } from '../backend/index';
import type { BackendTexture, RenderBackend } from '../backend/index';
import { clampSize } from './clamp';
import { frameSize } from './frame-source';
import type { FrameRequest, FrameSource, SourceFrame } from './frame-source';

export type SourceLayer = PhotoLayer | VideoLayer;

/** Why a layer's source gave no picture: no frame, a thrown error, or a frame the engine cannot use. */
export type UnavailableReason = 'none' | 'error' | 'invalid-frame';

type SourceBackend = Pick<
  RenderBackend,
  'limits' | 'createTexture' | 'deleteTexture' | 'isContextLost'
>;

/** The textures one frame draws from; `release` deletes the ones that live for one frame only. */
export interface SourceSet {
  /** `undefined` when the layer's source was unavailable. */
  textureOf(layer: SourceLayer): BackendTexture | undefined;
  release(): void;
}

export interface SourceTextures {
  /** Requests every source first, then uploads; `undefined` when the context was lost while waiting. */
  load(layers: readonly SourceLayer[], t: Micros): Promise<SourceSet | undefined>;
  /** Deletes the kept photo textures the plan no longer uses, and lets unavailable sources be reported again. */
  setPlan(plan: EditPlan): void;
  /** Forgets every kept texture without deleting it, because the context that owned them is gone. */
  forgetAll(): void;
}

/** What the engine has without a frame source option. */
export const NO_FRAME_SOURCE: FrameSource = { frame: () => Promise.resolve(undefined) };

// `toSourceTime` rejects a time outside the layer: before it asks for `in`, from its end on for `out − 1`.
// A zero-length mapping (`in == out`) gets `in − 1` from its end on; a hand-built plan only.
const sourceTimeAt = (layer: VideoLayer, t: Micros): Micros => {
  if (t < layer.start) return layer.mapping.in;
  if (t - layer.start >= effectiveDuration(layer.mapping)) return layer.mapping.out - 1;
  return toSourceTime(layer.mapping, layer.start, t);
};

const photoKey = (layer: PhotoLayer): string =>
  JSON.stringify([layer.fingerprint, layer.media.variant, layer.media.source]);

// Invalid: a size of 0 or a fraction, or a video frame that carries its own rotation or flip.
function isValidFrame(frame: SourceFrame): boolean {
  const { width, height } = frameSize(frame);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
    return false;
  if (!('displayWidth' in frame)) return true;
  const attributes = frame as { rotation?: number; flip?: boolean };
  return (attributes.rotation ?? 0) === 0 && attributes.flip !== true;
}

export function createSourceTextures(
  backend: SourceBackend,
  frameSource: FrameSource,
  onUnavailable: (assetId: string, reason: UnavailableReason) => void,
): SourceTextures {
  const photos = new Map<string, BackendTexture>();
  const reported = new Set<string>();
  // Counts forgetAll calls, so a load that waited across a loss notices it.
  let generation = 0;

  const report = (layer: SourceLayer, reason: UnavailableReason) => {
    const key = `${layer.assetId}|${reason}`;
    if (reported.has(key)) return;
    reported.add(key);
    onUnavailable(layer.assetId, reason);
  };

  const requestFor = (layer: SourceLayer, t: Micros, maxSize: number): FrameRequest =>
    layer.kind === 'photo'
      ? {
          kind: 'photo',
          assetId: layer.assetId,
          fingerprint: layer.fingerprint,
          media: layer.media,
          maxSize,
        }
      : {
          kind: 'video',
          assetId: layer.assetId,
          fingerprint: layer.fingerprint,
          media: layer.media,
          sourceTime: sourceTimeAt(layer, t),
          maxSize,
        };

  // Never rejects: a source's failure becomes a reason.
  const fetchFrame = async (
    layer: SourceLayer,
    request: FrameRequest,
  ): Promise<{ layer: SourceLayer; frame?: SourceFrame; reason?: UnavailableReason }> => {
    try {
      const frame = await frameSource.frame(request);
      return frame === undefined ? { layer, reason: 'none' } : { layer, frame };
    } catch {
      return { layer, reason: 'error' };
    }
  };

  return {
    async load(layers, t) {
      const startedIn = generation;
      const maxSize = largestSize(backend.limits);
      const toRequest: SourceLayer[] = [];
      const photoKeysWanted = new Set<string>();
      for (const layer of layers) {
        if (layer.kind === 'photo') {
          const key = photoKey(layer);
          if (photos.has(key) || photoKeysWanted.has(key)) continue;
          photoKeysWanted.add(key);
        }
        toRequest.push(layer);
      }
      // Built first: a throw here leaves no request in flight.
      const requests = toRequest.map((layer) => ({
        layer,
        request: requestFor(layer, t, maxSize),
      }));
      const fetched = await Promise.all(
        requests.map(({ layer, request }) => fetchFrame(layer, request)),
      );

      // Every frame is closed once, whichever way this goes.
      const open = new Set(fetched.flatMap((entry) => (entry.frame ? [entry.frame] : [])));
      const close = (frame: SourceFrame) => {
        if (open.delete(frame)) frame.close();
      };
      const perFrame = new Map<SourceLayer, BackendTexture>();
      try {
        if (generation !== startedIn || backend.isContextLost()) return undefined;
        for (const { layer, frame, reason } of fetched) {
          if (frame === undefined) {
            report(layer, reason ?? 'none');
            continue;
          }
          if (!isValidFrame(frame)) {
            close(frame);
            report(layer, 'invalid-frame');
            continue;
          }
          const size = frameSize(frame);
          const fitted = clampSize(size.width, size.height, maxSize);
          let texture: BackendTexture;
          try {
            texture = backend.createTexture(frame, fitted.width, fitted.height);
          } finally {
            close(frame);
          }
          if (layer.kind === 'photo') photos.set(photoKey(layer), texture);
          else perFrame.set(layer, texture);
        }
      } catch (error) {
        for (const texture of perFrame.values()) backend.deleteTexture(texture);
        throw error;
      } finally {
        for (const frame of [...open]) close(frame);
      }

      return {
        textureOf: (layer) =>
          layer.kind === 'photo' ? photos.get(photoKey(layer)) : perFrame.get(layer),
        release() {
          for (const texture of perFrame.values()) backend.deleteTexture(texture);
          perFrame.clear();
        },
      };
    },

    setPlan(plan) {
      const used = new Set<string>();
      for (const segment of plan.visual) {
        if (segment.layer.kind === 'photo') used.add(photoKey(segment.layer));
        const outgoing = segment.transition?.outgoing;
        if (outgoing !== undefined && outgoing.kind === 'photo') used.add(photoKey(outgoing));
      }
      for (const [key, texture] of photos) {
        if (used.has(key)) continue;
        backend.deleteTexture(texture);
        photos.delete(key);
      }
      reported.clear();
    },

    forgetAll() {
      photos.clear();
      generation++;
    },
  };
}
