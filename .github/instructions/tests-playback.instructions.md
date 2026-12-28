---
description: "Testing conventions for the Chrome specs of the preview host, the preview clock, and the playback controller."
applyTo: "apps/playground/tests/media/mix-preview.spec.ts, apps/playground/tests/media/preview-clock.spec.ts, apps/playground/tests/media/playback-controller.spec.ts"
---

# Test conventions: playback in Chrome

> **Maintenance — owner: Planner. Mode: routed.** Report a wrong or missing convention by section; do not
> edit it yourself. The general conventions and the list of all test instruction files are in
> [tests.instructions.md](tests.instructions.md).

## Playback tests in Chrome

They run in the `media` Playwright project on Google Chrome and follow *Media tests*.

- **The preview host's tests** (Phase 4 stage 4.3). In Chrome, `mix-preview.spec.ts` (11 tests:
  five per transport and a last test that every group ran with no page error or warning)
  drives the hook `moviemakerPlayground.mixPreview` (`src/mix-preview-check.ts`), after the
  tone and `video-h264-aac` are prepared by the job worker. Each transport is a
  `test.describe` on a page of its own: on the `'port'` page every response goes through
  `page.route` and is fulfilled without the COOP and COEP headers, so the host, given no
  `transport`, chooses `'port'` at runtime; the first test asserts the served headers, the
  page's and each worker's `crossOriginIsolated`, and the transport. *Play audio* is clicked, a
  real gesture. The rules:
  - **The tap.** A second processor in the playground's worklet module, `moviemaker-mix-tap`,
    after the mix node, keeps the last 2^20 context frames it heard; `compareTap` maps an output
    window to context frames through the processor's anchor and compares it bit for bit
    (`Object.is` per sample) with the mixer's own output for the same frames, computed on the
    page by `createAudioMixer` over `createMixFeed` and a page reader. A window also needs a peak
    above 0.05, so silence cannot pass.
  - **Bracketing.** The processor's and the tap's counters are answered by different nodes'
    handlers on the audio thread, never at one instant: `counters()` reads the processor's
    stats before and after the tap's state, and the spec compares the *increases* between two
    such readings, the tap's within the processor's ± `QUANTA_TOLERANCE` (2), so the tap's start
    offset cancels (G2, C10, C11).
  - **The start-up gap.** Chrome's context clock may jump 4 or 8 quanta right after a context's
    first quantum, after which the processor's position lags the context time by that many
    quanta (G3). `compareTap` places a window at a whole-quanta gap of at least 0 within the
    tolerance of a reading, and the spec requires the same gap for every window of a test and
    records `gapQuanta`; a shift of one frame or a wrong gap fails.
  - **Restated numbers:** 48 000 frames a second and 128-frame quanta (the position advances by
    `quantaMixed × 128`, true in Chrome today; `audio` itself reads each call's length, PR2), the
    cost limit a quarter of a quantum (667 µs), the tone played for 15 s of context time, the
    seek to 576 000. The annotations record the context's state, rate, and latencies, the gap,
    the scrub's captures, and the cost of `mix`.
  - **Listening is by hand.** Playwright launches Chrome with `--mute-audio` (a default argument
    of `playwright-core`), so no spec run is audible; hearing the preview is a manual check on the
    dev server, as Phase 4 stage 4.3's *Session U's procedure* does.
  - **Under load.** A missed frame (`framesMissing` above 0) or a quanta comparison outside its
    bracket in a full parallel run is re-run and both runs reported; the thresholds are never
    loosened (stage 4.3 G1, G2). Since stage 4.4 (CT7) the spec also checks `gapQuanta`
    against the processor's `'jump'` anchors.
  - **A tone not yet prepared** (Phase 5 stage 5.1, C10), one case per transport: the host is
    armed, through the hook's `arm`, with a fixture stored but never prepared, and so a reopen
    target of the playground's session. Since Chrome is muted, the case asserts what it can
    read: the hook's feed log (the issue the host reported, once; the session's `feed`
    diagnostic; none held once the job is done; the host reopened for that fingerprint), then,
    after a seek to 0, the tap's samples equal to the mixer's (*The tap*), and no issue held or
    reported again.
- **The preview clock's tests** (Phase 4 stage 4.4). In Chrome, `preview-clock.spec.ts` (17
  tests: eight per transport, each transport a `test.describe` on its own page as in
  `mix-preview.spec.ts`, and a last test) drives the hooks `moviemakerPlayground.clockProbe`
  (`src/clock-probe.ts`) and, since Phase 5 stage 5.2, `moviemakerPlayground.playback`, the
  playback controller's hook (*The playback hook*), through the *Play movie* button, after the
  tone is prepared; the old *Play in sync* driver and its hook `syncPlay` (`src/sync-check.ts`)
  are removed, and `src/sync-play.ts` keeps only the sync pattern's flash log and the render
  delay. Per transport: the probe's refusals; the probe of the context's clock from the
  click and while the tone plays (every value an annotation, nothing asserted about it); the
  20 s sync pattern (every flash drawn, the clock's rate within 0.2 % of wall time over 10 s
  from 2 s after its first `'running'` reading, the mean flash-to-beep offset within 45 ms,
  `framesMissing` 0); a plan with no audio in `'audio'` mode and in `'system'` mode, each at
  the right rate; late frames under a 100 ms render delay (some counted late, not all, never
  two in flight, recovery after the delay); a seek and a resume; and the fallback with the
  context suspended through the hook's `suspendContext()`. The rules:
  - **Posts, not samples, are checked for order.** The driver's (since Phase 5 stage 5.2, the
    playback controller's render driver's) posted times must increase and
    never be earlier than the clock at the instant posted, with at most one render in flight;
    the page's own sampler reads the clock at instants of its own, which the clock's floor does
    not bind, so its readings are not checked for monotony (stage 4.4 C5).
  - **A hold is judged within the lead.** A reading before the clock first runs after a seek or
    a resume is judged against the window from the start time to the start time plus the
    driver's lead and one sampler interval, not against the start time exactly: the driver's
    reading for the display instant ahead of now can raise the floor a later reading at now
    gets. This weakens the two assertions at the user's choice (stage 4.4 option (A) and D5);
    the clock is unchanged. A hold outside the window fails and is reported.
  - **The resume is retried.** The host's `play()` waits 1 s for the context to run
    (`MIX_HOST_RESUME_TIMEOUT_MS`) and Chrome has taken 0.86 to 1.8 s to resume a suspended
    context, so the fallback case retries the resume for up to 10 s (`RESUME_WAIT_MS`) and
    records the time and the attempts (stage 4.4 G16).
  - **Values are recorded, few are asserted.** The latencies, the output timestamps, the
    `'jump'` anchors, `playbackStats`' underruns, the click-to-`'running'` time, the lead, and
    the offsets are annotations; a fall to `'system'` on a first start (stage 4.4 G12), a hold
    outside its window, or a posted time not later than the one before fails and stops for the
    user, never loosened.
  - **The last test counts per worker.** "The groups ran every case" reads counters kept in
    the worker that runs it: they hold only when no case failed, since Playwright starts a new
    worker after a failure, so after a failure that test's own failure says nothing more.
  - **Muted, so measured by hand too.** Under `--mute-audio` Chrome still gives output
    timestamps (its `outputLatency` 0 for about the first 0.5 s, then 0.032 to 0.04 s), so the
    spec runs; the offset heard and seen is the user's hand run on the dev server (stage 4.4
    *Session U1's procedure* and *Session U2's procedure*).
- **The playback controller's tests** (Phase 5 stage 5.2). In Chrome,
  `playback-controller.spec.ts` (19 tests) drives the playback controller through the hook
  `moviemakerPlayground.playback` and the *Play movie* button, after the 20 s tone is prepared
  by the job worker; `audio-aac` is stored but left unprepared for the feed case. Each
  transport is a `test.describe` on a page of its own, as in `mix-preview.spec.ts`, with seven
  cases: the cold start, kept first in its `describe` so that it gets the page's first play;
  the click on *Play movie* (T90: the sound on, the audio clock, a 48 000 Hz context, the
  transport, no `playing` before the clock runs); an edit during
  play (T91); a scrub during play (T92); a feeding worker that ends (T93, through `failFeeder`);
  a tone not yet prepared (T94); and `close()` (T95). Four cases run once, on the `'shared'`
  page: 200 scrub steps under a 100 ms render delay with a capture in the burst (T96), a silent
  movie played to its end and again from 0, with a 4:3 fixture view left by the controller
  (T97), a new document during play (T98), and a hidden document (T99, the wiring only: a real
  hidden tab is the user's check). The last test is "the groups ran every case". The spec
  watches the page from outside the hook (every message posted to a worker and every frame
  answer, the audio contexts made and resumed inside a click, the store's diagnostics and the
  host's issues) and reads the hook's `stateLog()`. Test titles start with the transport or
  `once:` and do not carry the plan's T numbers. The rules:
  - **The playback hook** (`src/playback-hook.ts`) is the specs' test surface and the user's
    console's: `arm(name, options)` builds one of the projects of `src/playback-projects.ts`
    (`sync`, `silent`, `tone`, `crossfade`), opens it as the document, and makes a new
    controller, so each arm starts with clean counters and a fresh context (`audio: false`
    makes one without audio ports); `started()` resolves once *Play movie*'s `play()` has
    started a run or stopped first; `play()` is the controller's, for a resume (the first run
    needs the click, a gesture); `pause`, `seek`, `beginScrub`, `scrubTo`, `endScrub`, and
    `setHidden` are the controller's commands; `edit('volume' | 'shorten' | 'transition')` is
    one store command during play (the volume edit is a command result built by hand for the
    hook alone, since `core` has no volume command: Phase 5 Q5.65 (a)); `state()`, `read()`
    (the controller's `readClock()`), `counters()`, and `stats()` (the state, counters, lead,
    clock, and the host's stats and anchors since the last `arm`) read it; `flashes()` is the
    sync pattern's flash log, `stateLog()` every change of status, scrubbing, or duration with
    the clock's reading, and `diagnostics()` the store's; `setRenderDelay(ms)` holds each
    render in the engine worker, `suspendContext()` suspends the audio context,
    `failFeeder()` ends the feeding worker as a crash does (terminated, then an `error`
    event), and `close()` disposes the controller.
  - **The last test counts per worker.** `executed` is a module-level counter, kept in the
    Playwright worker process that runs the cases. A failing case restarts the worker, so
    "the groups ran every case" then fails too, as a consequence: report the first failure,
    not that one.
  - **The cold start** of a fresh page can take longer than the preview clock's 2 s hold
    limit, and the clock then falls to `'system'` by design (Phase 5 Q5.71 (a)): the cold
    start's case accepts `'audio'`, or `'system'` only through the hold limit's fall, and the
    warm T90 asserts the audio clock. This supersedes, for that case alone, the preview
    clock's rule that a fall to `'system'` on a first start fails.
  - **Known load flakes.** Google Chrome launched under load aborting a first navigation, or
    failing a run beyond the retrying helper (Phase 3 G65), `preview-clock.spec.ts`:673 (the
    sync pattern's clock rate, Phase 5 Q5.74 (a)), and T91's window of about 150 ms around an
    edit catching one of Chrome's jump-anchor pairs on Windows (Phase 5 stage 5.2 K50) can
    fail under a full run's load. Such a run is re-run once, the failing file alone
    (`pnpm --filter @moviemaker/playground exec playwright test tests/media/<file>
    --project=media`), and both runs are reported (Phase 5 Q5.70 (a)); an assertion is never
    loosened and the worker count is not changed.
  - **Muted.** Chrome keeps `--mute-audio` (*Listening is by hand*): the specs assert what
    the page reads, and the crossfade heard and the picture's sync seen are the user's hand
    checks on the dev server (Phase 5 stage 5.2, H2 and H3).
