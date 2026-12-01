import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';
import { PLAYGROUND_TITLE } from './app-info';

document.title = PLAYGROUND_TITLE;

const container = document.getElementById('root');
if (container === null) throw new Error('index.html has no #root element');
createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
