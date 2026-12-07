import { startEngineWorker } from '@moviemaker/engine';
import { createMediaFrameSource } from '@moviemaker/media';
import { createBrowserMediaAccess } from '@moviemaker/platform/browser';

import { createFixtureFrameSource } from './fixture-source';
import { countFrames, createFrameSourceRouter } from './frame-source-router';
import { answerMediaSourceCommands } from './media-source-report';

const diagnostics: string[] = [];
const mediaSource = createMediaFrameSource(createBrowserMediaAccess(), {
  onDiagnostic(diagnostic) {
    diagnostics.push(`${diagnostic.code} ${diagnostic.assetId}`);
    console.warn('media frame source', diagnostic);
  },
});
const counted = countFrames(mediaSource);

answerMediaSourceCommands(
  () => ({ stats: mediaSource.stats(), ...counted.counts(), diagnostics: [...diagnostics] }),
  () => mediaSource.dispose(),
);

// The playground is a development tool, so the capture and loss hooks are on.
startEngineWorker(self, {
  allowContextLossSimulation: true,
  allowFrameCapture: true,
  frameSource: createFrameSourceRouter({
    fixture: createFixtureFrameSource(),
    media: counted.source,
  }),
});
