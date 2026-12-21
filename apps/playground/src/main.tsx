import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { PLAYGROUND_TITLE } from './app-info';
import { installAppSessionHook } from './app-session';
import { installPlatformHook } from './platform-check';

document.title = PLAYGROUND_TITLE;
installPlatformHook();
installAppSessionHook();

// Mediabunny and the fixture generator are large and only the Chrome specs need them, so they load on demand.
void import('./media-check').then((module) => module.installMediaHook());
void import('./decode-check').then((module) => module.installDecodeHook());
void import('./media-jobs-check').then((module) => module.installJobsHook());
const host = globalThis as { moviemakerPlayground?: object };
host.moviemakerPlayground = {
  ...host.moviemakerPlayground,
  generateFixtureMedia: async () =>
    (await import('./media-fixtures/generate')).generateFixtureMedia(),
};

const container = document.getElementById('root');
if (container === null) throw new Error('index.html has no #root element');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
