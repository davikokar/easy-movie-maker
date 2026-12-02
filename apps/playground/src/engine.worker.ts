import { startEngineWorker } from '@moviemaker/engine';

import { createFixtureFrameSource } from './fixture-source';

// The playground is a development tool, so the capture and loss hooks are on.
startEngineWorker(self, {
  allowContextLossSimulation: true,
  allowFrameCapture: true,
  frameSource: createFixtureFrameSource(),
});
