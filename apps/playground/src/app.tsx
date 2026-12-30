import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { EXPORT_PRESETS, exportPresetChoices } from '@moviemaker/app-state';
import type { ExportOutcome, ExportState, PlaybackState } from '@moviemaker/app-state';
import type { WorkerMessage } from '@moviemaker/engine';

import {
  capabilityProfileSource,
  startBrowserExport,
  startBrowserPlayback,
  startBrowserSession,
} from './app-session';
import type { PlaygroundSession } from './app-session';
import { rendererFromMessage, summarizeCapabilityProfile } from './capability-profile';
import type { CapabilityProfile } from './capability-profile';
import { installClockProbeHook } from './clock-probe';
import { EngineView } from './engine-view';
import type { PlaygroundExport } from './export-controller';
import { installExportHook } from './export-hook';
import {
  createExportPresetRefresh,
  describePresetChoice,
  selectedPresetId,
} from './export-presets';
import { DEFAULT_FIXTURE, FIXTURE_NAMES, compileFixture, fixtureFromSearch } from './fixtures';
import type { FixtureName } from './fixtures';
import { MEDIA_PLAN_NAME } from './media-plan';
import { useMediaPlan, useMediaPlanDiagnostics } from './media-plan-store';
import { askMediaCapabilities } from './media-source-report';
import {
  MIX_WORKLET_URL,
  installMixPreviewHook,
  mixPreviewSession,
  startMixFeedWorker,
  startMixPreview,
} from './mix-preview-check';
import { nextStepTime, startStepAt } from './frame-stepper';
import type { PlaygroundPlayback } from './playback-controller';
import {
  hookedController,
  installPlaybackHook,
  noteMoviePlay,
  recordAudioParts,
  subscribeHookedController,
  viewOf,
} from './playback-hook';
import { RecoveryPanel } from './recovery-panel';

const AUDIO_PARTS = recordAudioParts({
  workletUrl: MIX_WORKLET_URL,
  startFeeder: startMixFeedWorker,
});

// A development tool: the UI vocabulary of the desktop and mobile apps does not apply here.
const describeMovie = (state: PlaybackState): string =>
  `${state.status}${state.scrubbing ? ' (scrubbing)' : ''}, t ${state.t} of ${state.duration} µs, sound ${
    state.sound.on ? state.sound.mode : `off (${state.sound.silence})`
  }`;

const describeExport = (state: ExportState, answer: ExportOutcome | undefined): string => {
  if (state.status === 'encoding')
    return `encoding, ${state.frames.done} of ${state.frames.total} frames`;
  if (state.status === 'preparing')
    return `preparing, sound ${state.sounds.done} of ${state.sounds.total}`;
  if (state.status === 'failed') return `failed (${state.failure.code})`;
  if (state.status === 'done') return `done, ${state.file.displayName}`;
  if (state.status === 'idle' && answer?.status === 'refused') return `refused (${answer.reason})`;
  return state.status;
};

// The exported file lives under `exports/` in the origin's private file system; the link hands the browser that file itself.
function SaveExportedFile({ name }: { name: string }) {
  const [url, setUrl] = useState<string | undefined>(undefined);
  useEffect(() => {
    let live = true;
    let made: string | undefined;
    void (async () => {
      const root = await navigator.storage.getDirectory();
      const folder = await root.getDirectoryHandle('exports');
      const file = await (await folder.getFileHandle(name)).getFile();
      made = URL.createObjectURL(file);
      if (live) setUrl(made);
    })().catch((error: unknown) => console.error('exported file', error));
    return () => {
      live = false;
      if (made !== undefined) URL.revokeObjectURL(made);
    };
  }, [name]);
  return url === undefined ? null : (
    <a href={url} download={name}>
      Save exported file
    </a>
  );
}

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
  const [playback, setPlayback] = useState<PlaygroundPlayback | undefined>(undefined);
  const [documentOpen, setDocumentOpen] = useState(false);
  // The controller draws once a document is open; a fixture chosen detaches it.
  const [movieView, setMovieView] = useState(false);
  const [movie, setMovie] = useState<PlaybackState | undefined>(undefined);
  const [exporter, setExporter] = useState<PlaygroundExport | undefined>(undefined);
  const [exportState, setExportState] = useState<ExportState>({ status: 'idle' });
  const [exportAnswer, setExportAnswer] = useState<ExportOutcome | undefined>(undefined);
  const [chosenPreset, setChosenPreset] = useState<string | undefined>(undefined);
  // The hook's `arm` replaces the controller; the page follows the one it made.
  const hooked = useSyncExternalStore(subscribeHookedController, hookedController);
  const controller = hooked ?? playback?.controller;
  const movieBusy = movie?.status === 'starting' || movie?.status === 'playing';
  // The export pauses whichever controller the page shows when it starts.
  const shown = useRef(controller);
  shown.current = controller;
  const exportBusy = !['idle', 'done', 'cancelled', 'failed'].includes(exportState.status);
  const presetChoices = useMemo(
    () => exportPresetChoices(EXPORT_PRESETS, profile?.media),
    [profile],
  );
  const selectedChoice = presetChoices.find(
    ({ preset }) => preset.id === selectedPresetId(presetChoices, chosenPreset),
  );
  const presetRefresh = useMemo(
    () =>
      session === undefined
        ? undefined
        : createExportPresetRefresh({
            profile: () => session.store.getState().capabilities,
            update: (refreshed) => session.updateCapabilities(refreshed),
            ask: () => askMediaCapabilities(),
            warn: (error) => console.warn('export presets', error),
          }),
    [session],
  );
  const mediaPlan = useMediaPlan();
  const mediaDiagnostics = useMediaPlanDiagnostics();

  useEffect(() => installMixPreviewHook(), []);
  useEffect(() => installClockProbeHook(mixPreviewSession), []);
  useEffect(() => installPlaybackHook(AUDIO_PARTS), []);
  useEffect(() => installExportHook(AUDIO_PARTS), []);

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
    const read = () => {
      const state = session.store.getState();
      setProfile(state.capabilities);
      setDocumentOpen(state.document !== undefined);
    };
    read();
    return session.store.subscribe(read);
  }, [session]);

  // The first selection is made once the profile is in; a later answer never changes it.
  useEffect(() => {
    if (profile === undefined) return;
    setChosenPreset((chosen) => chosen ?? selectedPresetId(presetChoices, undefined));
  }, [profile, presetChoices]);

  useEffect(() => {
    if (profile !== undefined) void presetRefresh?.run();
  }, [profile, presetRefresh]);

  useEffect(() => {
    let live = true;
    startBrowserPlayback(AUDIO_PARTS).then(
      (started) => live && setPlayback(started),
      (error: unknown) => console.error('playback controller', error),
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    let live = true;
    startBrowserExport(() => shown.current?.pause()).then(
      (started) => live && setExporter(started),
      (error: unknown) => console.error('export controller', error),
    );
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (exporter === undefined) return;
    setExportState(exporter.controller.getState());
    return exporter.controller.subscribe((state) => setExportState(state));
  }, [exporter]);

  useEffect(() => {
    if (controller === undefined) return;
    setMovie(controller.getState());
    return controller.subscribe((state) => setMovie(state));
  }, [controller]);

  useEffect(() => {
    if (documentOpen || hooked !== undefined) setMovieView(true);
  }, [documentOpen, hooked]);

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
    controller?.pause();
    setMovieView(false);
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

  // `play()` runs in the click itself: it creates the audio context there.
  const toggleMovie = () => {
    if (controller === undefined) return;
    if (movieBusy) controller.pause();
    else {
      setMovieView(true);
      noteMoviePlay(controller, controller.play());
    }
  };
  const viewPlan = movieView && movie?.plan !== undefined ? movie.plan : plan;
  const fixtureControlsOff = movieView;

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
            disabled={fixtureControlsOff}
            onChange={(event) => {
              stopPlay();
              setT(Number(event.target.value));
            }}
          />
        </label>{' '}
        {t} µs of {plan.duration} µs
      </p>
      <p>
        <button
          type="button"
          disabled={fixtureControlsOff}
          onClick={playing ? stopPlay : startPlay}
        >
          {playing ? 'Pause' : 'Play'}
        </button>{' '}
        <button
          type="button"
          disabled={fixtureControlsOff}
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
          disabled={controller === undefined || !documentOpen}
          onClick={toggleMovie}
        >
          {movieBusy ? 'Pause movie' : 'Play movie'}
        </button>{' '}
        <label>
          Export preset{' '}
          <select
            value={selectedChoice?.preset.id ?? ''}
            onChange={(event) => setChosenPreset(event.target.value)}
          >
            {presetChoices.map((choice) => (
              <option
                key={choice.preset.id}
                value={choice.preset.id}
                disabled={choice.availability.status === 'unavailable'}
              >
                {describePresetChoice(choice)}
              </option>
            ))}
          </select>
        </label>{' '}
        <button
          type="button"
          disabled={
            exporter === undefined ||
            !documentOpen ||
            exportBusy ||
            selectedChoice === undefined ||
            selectedChoice.availability.status === 'unavailable'
          }
          onClick={() => {
            if (selectedChoice === undefined) return;
            setExportAnswer(undefined);
            void exporter?.start(selectedChoice.preset.settings).then(setExportAnswer);
          }}
        >
          Export movie
        </button>{' '}
        <button
          type="button"
          disabled={exporter === undefined || !exportBusy}
          onClick={() => void exporter?.controller.cancel()}
        >
          Cancel export
        </button>
      </p>
      <EngineView
        plan={viewPlan}
        t={Math.min(t, plan.duration)}
        renderToken={renderToken}
        lossToken={lossToken}
        onMessage={onMessage}
        {...(controller === undefined ? {} : { controller: viewOf(controller) })}
        controlled={movieView && controller !== undefined}
        hidden={movieView && !documentOpen}
      />
      <p role="status">Last frame: t {lastFrameT ?? 'none'}</p>
      <p>Movie: {movie === undefined ? 'none' : describeMovie(movie)}</p>
      <p>
        Export: {describeExport(exportState, exportAnswer)}{' '}
        {exportState.status === 'done' && <SaveExportedFile name={exportState.file.displayName} />}
      </p>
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
