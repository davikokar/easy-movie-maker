import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WorkerMessage } from '@moviemaker/engine';

import { capabilityProfileSource, startBrowserSession } from './app-session';
import type { PlaygroundSession } from './app-session';
import { rendererFromMessage, summarizeCapabilityProfile } from './capability-profile';
import type { CapabilityProfile } from './capability-profile';
import { installClockProbeHook } from './clock-probe';
import { EngineView } from './engine-view';
import { DEFAULT_FIXTURE, FIXTURE_NAMES, compileFixture, fixtureFromSearch } from './fixtures';
import type { FixtureName } from './fixtures';
import { MEDIA_PLAN_NAME } from './media-plan';
import { useMediaPlan, useMediaPlanDiagnostics } from './media-plan-store';
import { askMediaCapabilities } from './media-source-report';
import { installMixPreviewHook, mixPreviewSession, startMixPreview } from './mix-preview-check';
import { nextStepTime, startStepAt } from './frame-stepper';
import { RecoveryPanel } from './recovery-panel';
import {
  installSyncPlayHook,
  pauseSyncPlay,
  startSyncPlay,
  syncPlayStatus,
  useSyncPlay,
} from './sync-check';
import { syncStartTime } from './sync-play';

// A development tool: the UI vocabulary of the desktop and mobile apps does not apply here.
export function App() {
  const [fixture, setFixture] = useState<FixtureName | typeof MEDIA_PLAN_NAME>(() =>
    fixtureFromSearch(location.search),
  );
  const [t, setT] = useState(0);
  const [renderToken, setRenderToken] = useState(0);
  const [lossToken, setLossToken] = useState(0);
  const [lastFrameT, setLastFrameT] = useState<number | undefined>(undefined);
  const [renderer, setRenderer] = useState<string | undefined>(undefined);
  const [engineCodes, setEngineCodes] = useState<string[]>([]);
  const [playing, setPlaying] = useState(false);
  const [session, setSession] = useState<PlaygroundSession | undefined>(undefined);
  const [profile, setProfile] = useState<CapabilityProfile | undefined>(undefined);
  const [syncLine, setSyncLine] = useState('none');
  const mediaPlan = useMediaPlan();
  const mediaDiagnostics = useMediaPlanDiagnostics();
  const sync = useSyncPlay();
  const syncBusy = sync.state === 'starting' || sync.state === 'running';

  useEffect(() => installMixPreviewHook(), []);
  useEffect(() => installClockProbeHook(mixPreviewSession), []);
  useEffect(() => installSyncPlayHook(), []);

  useEffect(() => {
    askMediaCapabilities().then(
      (capabilities) => capabilityProfileSource.setMedia(capabilities),
      (error: unknown) => console.warn('capability profile', error),
    );
  }, []);

  useEffect(() => {
    let live = true;
    startBrowserSession().then(
      (started) => live && setSession(started),
      (error: unknown) => console.error('app session', error),
    );
    return () => {
      live = false;
    };
  }, []);

  // The profile is whatever the session's store holds.
  useEffect(() => {
    if (session === undefined) return;
    const read = () => setProfile(session.store.getState().capabilities);
    read();
    return session.store.subscribe(read);
  }, [session]);

  const compiled = useMemo(
    () => compileFixture(fixture === MEDIA_PLAN_NAME ? DEFAULT_FIXTURE : fixture),
    [fixture],
  );
  const plan = fixture === MEDIA_PLAN_NAME && mediaPlan ? mediaPlan : compiled;

  // Play posts the next render only once the worker has answered the one it waits for.
  const play = useRef<{ playing: boolean; waitingFor: number; duration: number }>({
    playing: false,
    waitingFor: 0,
    duration: 0,
  });
  play.current.duration = plan.duration;
  const answeredT = useRef<number | undefined>(undefined);

  const stopPlay = useCallback(() => {
    play.current.playing = false;
    setPlaying(false);
  }, []);

  const answered = useCallback(
    (answeredT: number) => {
      if (!play.current.playing || answeredT !== play.current.waitingFor) return;
      const next = nextStepTime(answeredT, play.current.duration);
      if (next === undefined) return stopPlay();
      play.current.waitingFor = next;
      setT(next);
    },
    [stopPlay],
  );

  const onMessage = useCallback(
    (message: WorkerMessage) => {
      const reported = rendererFromMessage(message);
      if (reported !== undefined) capabilityProfileSource.setRenderer(reported);
      if (message.type === 'ready') setRenderer(message.renderer);
      else if (message.type === 'frame-ready') {
        answeredT.current = message.t;
        setLastFrameT(message.t);
        answered(message.t);
      } else if (message.type === 'frame-skipped') {
        answeredT.current = message.t;
        answered(message.t);
      } else if (message.type === 'diagnostic') {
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
    },
    [answered],
  );

  const chooseFixture = (name: FixtureName | typeof MEDIA_PLAN_NAME) => {
    stopPlay();
    setFixture(name);
    setT(0);
  };

  // From the current time, or from 0 at the movie's end.
  const startPlay = () => {
    const { from, post } = startStepAt(t, plan.duration, answeredT.current);
    play.current.playing = true;
    play.current.waitingFor = from;
    setPlaying(true);
    if (!post) return;
    setT(from);
    setRenderToken((token) => token + 1);
  };

  // The sync plan is the media plan, so an armed one is shown at once.
  useEffect(() => {
    if (sync.armCount > 0) chooseFixture(MEDIA_PLAN_NAME);
  }, [sync.armCount]);

  useEffect(() => {
    if (sync.state === 'paused' || sync.state === 'ended') setT(sync.t);
  }, [sync.state, sync.t]);

  useEffect(() => {
    setSyncLine(syncPlayStatus());
    if (!syncBusy) return;
    const timer = setInterval(() => setSyncLine(syncPlayStatus()), 250);
    return () => clearInterval(timer);
  }, [syncBusy, sync.armCount]);

  // Starts in the click, which creates the audio context.
  const startSync = () => {
    stopPlay();
    void startSyncPlay(syncStartTime(t, plan.duration));
  };

  return (
    <main>
      <h1>MovieMaker Playground</h1>
      <p>
        <label>
          Fixture{' '}
          <select
            value={fixture}
            onChange={(event) =>
              chooseFixture(event.target.value as FixtureName | typeof MEDIA_PLAN_NAME)
            }
          >
            {[...FIXTURE_NAMES, ...(mediaPlan ? [MEDIA_PLAN_NAME] : [])].map((name) => (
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
            disabled={syncBusy}
            onChange={(event) => {
              stopPlay();
              setT(Number(event.target.value));
            }}
          />
        </label>{' '}
        {t} µs of {plan.duration} µs
      </p>
      <p>
        <button type="button" disabled={syncBusy} onClick={playing ? stopPlay : startPlay}>
          {playing ? 'Pause' : 'Play'}
        </button>{' '}
        <button
          type="button"
          disabled={syncBusy}
          onClick={() => setRenderToken((token) => token + 1)}
        >
          Render again
        </button>{' '}
        <button type="button" onClick={() => setLossToken((token) => token + 1)}>
          Simulate context loss
        </button>{' '}
        <button type="button" onClick={() => startMixPreview()}>
          Play audio
        </button>{' '}
        <button
          type="button"
          disabled={!sync.armed}
          onClick={syncBusy ? () => void pauseSyncPlay() : startSync}
        >
          {syncBusy ? 'Pause in sync' : 'Play in sync'}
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
      <p>Sync: {syncLine}</p>
      <p>Renderer: {renderer ?? 'none'}</p>
      <p>Capabilities: {profile === undefined ? 'none' : summarizeCapabilityProfile(profile)}</p>
      {session !== undefined && <RecoveryPanel session={session} />}
      <p>Plan diagnostics:</p>
      <ul aria-label="Plan diagnostics">
        {plan.diagnostics.map((diagnostic, index) => (
          <li key={index}>{diagnostic.code}</li>
        ))}
        {plan === mediaPlan &&
          mediaDiagnostics.map((diagnostic) => <li key={diagnostic}>{diagnostic}</li>)}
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
