import { startEngineWorker } from '@moviemaker/engine';
import { createMediaFrameSource, probeMediaCapabilities } from '@moviemaker/media';
import type { FrameSourceStats, MediaFrameSource } from '@moviemaker/media';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { createFixtureFrameSource } from './fixture-source';
import { countFrames, createFrameSourceRouter } from './frame-source-router';
import { openMediaSource } from './media-source-open';
import { announceMediaCapabilities, answerMediaSourceCommands } from './media-source-report';
import { withRenderDelay } from './sync-play';

const NO_STATS: FrameSourceStats = {
  decoders: 0,
  openReaders: 0,
  cachedFrames: 0,
  cachedBytes: 0,
  pending: 0,
  handedOut: 0,
};

const diagnostics: string[] = [];

// The media source needs the probe's decoder count; fixture frames never wait for it.
const capabilities = probeMediaCapabilities();
announceMediaCapabilities(() => probeMediaCapabilities());

let mediaSource: MediaFrameSource | undefined;
const mediaSourceReady = openMediaSource(
  capabilities,
  createMediaFrameSource,
  createBrowserMediaAccess(),
  (diagnostic) => {
    diagnostics.push(`${diagnostic.code} ${diagnostic.assetId}`);
    console.warn('media frame source', diagnostic);
  },
).then((source) => {
  mediaSource = source;
  return source;
});
const counted = countFrames({
  frame: async (request) => (await mediaSourceReady).frame(request),
});

answerMediaSourceCommands(
  () => ({
    stats: mediaSource?.stats() ?? NO_STATS,
    ...counted.counts(),
    diagnostics: [...diagnostics],
  }),
  () => mediaSource?.dispose(),
);

// The playground is a development tool, so the capture and loss hooks are on, and a spec can slow the renders.
startEngineWorker(withRenderDelay(self), {
  allowContextLossSimulation: true,
  allowFrameCapture: true,
  frameSource: createFrameSourceRouter({
    fixture: createFixtureFrameSource(),
    media: counted.source,
  }),
});
