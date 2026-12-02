import { useCallback, useMemo, useState } from 'react';
import type { WorkerMessage } from '@moviemaker/engine';

import { EngineView } from './engine-view';
import { FIXTURE_NAMES, compileFixture, fixtureFromSearch } from './fixtures';
import type { FixtureName } from './fixtures';

// A development tool: the UI vocabulary of the desktop and mobile apps does not apply here.
export function App() {
  const [fixture, setFixture] = useState<FixtureName>(() => fixtureFromSearch(location.search));
  const [t, setT] = useState(0);
  const [renderToken, setRenderToken] = useState(0);
  const [lossToken, setLossToken] = useState(0);
  const [lastFrameT, setLastFrameT] = useState<number | undefined>(undefined);
  const [renderer, setRenderer] = useState<string | undefined>(undefined);
  const [engineCodes, setEngineCodes] = useState<string[]>([]);

  const plan = useMemo(() => compileFixture(fixture), [fixture]);

  const onMessage = useCallback((message: WorkerMessage) => {
    if (message.type === 'ready') setRenderer(message.renderer);
    else if (message.type === 'frame-ready') setLastFrameT(message.t);
    else if (message.type === 'diagnostic') {
      const { diagnostic } = message;
      const detail =
        diagnostic.code === 'source-unavailable' || diagnostic.code === 'preset-unavailable'
          ? diagnostic.reason
          : diagnostic.code === 'preset-program-failed'
            ? diagnostic.stage
            : undefined;
      const label = detail === undefined ? diagnostic.code : `${diagnostic.code} (${detail})`;
      setEngineCodes((codes) => [...codes, label]);
    }
  }, []);

  const chooseFixture = (name: FixtureName) => {
    setFixture(name);
    setT(0);
  };

  return (
    <main>
      <h1>MovieMaker Playground</h1>
      <p>
        <label>
          Fixture{' '}
          <select
            value={fixture}
            onChange={(event) => chooseFixture(event.target.value as FixtureName)}
          >
            {FIXTURE_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </p>
      <p>
        <label>
          Time{' '}
          <input
            type="range"
            min={0}
            max={plan.duration}
            step={1}
            value={Math.min(t, plan.duration)}
            onChange={(event) => setT(Number(event.target.value))}
          />
        </label>{' '}
        {t} µs of {plan.duration} µs
      </p>
      <p>
        <button type="button" onClick={() => setRenderToken((token) => token + 1)}>
          Render again
        </button>{' '}
        <button type="button" onClick={() => setLossToken((token) => token + 1)}>
          Simulate context loss
        </button>
      </p>
      <EngineView
        plan={plan}
        t={Math.min(t, plan.duration)}
        renderToken={renderToken}
        lossToken={lossToken}
        onMessage={onMessage}
      />
      <p role="status">Last frame: t {lastFrameT ?? 'none'}</p>
      <p>Renderer: {renderer ?? 'none'}</p>
      <p>Plan diagnostics:</p>
      <ul aria-label="Plan diagnostics">
        {plan.diagnostics.map((diagnostic, index) => (
          <li key={index}>{diagnostic.code}</li>
        ))}
      </ul>
      <p>Engine diagnostics:</p>
      <ul aria-label="Engine diagnostics">
        {engineCodes.map((code, index) => (
          <li key={index}>{code}</li>
        ))}
      </ul>
    </main>
  );
}
