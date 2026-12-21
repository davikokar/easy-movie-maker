import type {
  createMediaFrameSource,
  FrameSourceDiagnostic,
  MediaCapabilities,
  MediaFrameSource,
} from '@moviemaker/media';

type CreateMediaFrameSource = typeof createMediaFrameSource;

/** Creates the media frame source once the probe has answered, with the probe's decoder count. */
export async function openMediaSource(
  capabilities: Promise<Pick<MediaCapabilities, 'maxDecoders'>>,
  create: CreateMediaFrameSource,
  access: Parameters<CreateMediaFrameSource>[0],
  onDiagnostic: (diagnostic: FrameSourceDiagnostic) => void,
): Promise<MediaFrameSource> {
  const { maxDecoders } = await capabilities;
  return create(access, { maxDecoders, onDiagnostic });
}

export interface DisposableMediaSource {
  readonly ready: Promise<MediaFrameSource>;
  /** The source once created, disposed or not. */
  current(): MediaFrameSource | undefined;
  /** Disposes the source now, or as soon as it exists when the probe has not answered. */
  dispose(): void;
}

/** `openMediaSource`, where a `dispose` that comes before the probe still disposes the source made after it. */
export function openDisposableMediaSource(
  ...args: Parameters<typeof openMediaSource>
): DisposableMediaSource {
  let source: MediaFrameSource | undefined;
  let disposed = false;
  const ready = openMediaSource(...args).then((created) => {
    source = created;
    if (disposed) created.dispose();
    return created;
  });
  return {
    ready,
    current: () => source,
    dispose: () => {
      disposed = true;
      source?.dispose();
    },
  };
}
