import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { PLAYGROUND_TITLE } from './app-info';
import { installPlatformHook } from './platform-check';

document.title = PLAYGROUND_TITLE;
installPlatformHook();

const container = document.getElementById('root');
if (container === null) throw new Error('index.html has no #root element');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
