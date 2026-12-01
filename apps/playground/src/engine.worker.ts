import { startEngineWorker } from '@moviemaker/engine';

import { createFixtureFrameSource } from './fixture-source';

// The playground is a development tool, so the capture and loss hooks are on (X1, K5).
startEngineWorker(self, {
  allowContextLossSimulation: true,
  allowFrameCapture: true,
  frameSource: createFixtureFrameSource(),
});
