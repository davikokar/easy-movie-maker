import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { PLAYGROUND_TITLE } from './app-info';
import { installMediaHook } from './media-check';
import { installPlatformHook } from './platform-check';

document.title = PLAYGROUND_TITLE;
installPlatformHook();
installMediaHook();

// The fixture generator is large and only `pnpm fixtures:media` needs it, so it loads on demand.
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
