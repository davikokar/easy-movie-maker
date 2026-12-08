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
