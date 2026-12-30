# Phase 5 sub-stage 5.4.1 — Export presets: plan

**Accepted by the user (2026-12-30), with Q5.135 to Q5.142 answered as recommended, (a) each**
([answers](phase-5-stage-5.4-questions.md)). The status of each step is in §4. The stage and its list of sub-stages are in [stage 5.4](phase-5-stage-5.4.md), its outcome and exit criteria in
[Phase 5](phase-5-playback-and-export.md) §3, *5.4*. The code was read at `64db7f3`; its last gate of record is `6d46bfa`.

## 1. Outcome

`app-state` holds the export presets as data and says, for each one, whether this device can make it, cannot (and for want of
which encoder), or has not answered. An answer that did not come at start-up is asked for again. The playground shows the
presets and exports with the one chosen.

**Not here:** the export smoke test, its command, and its conventions (5.4.2); bitrate, key frames, the 60 s watchdog, and the
player check (5.4.3); the **Export dialog** and its wording (Phase 6 stage 6.3); 4K, 60 fps, and WebM
([Phase 8](phase-8-feature-widening.md) stage 8.12); an encoder fallback (ADR-0009). The export controller, its worker, the
movie writer, and `media` do not change.

**What this sub-stage closes:** of stage 5.4's exit criteria, "a preset the capability profile does not support is not offered,
and the reason is available" and the one about `unknown` answers (Phase 3 G43). The other criteria belong to 5.4.2 and 5.4.3.

## 2. Questions for the user

**All answered (a), as recommended, on 2026-12-30.** The options below are kept for their reasoning.

Already decided and not asked again: the skeleton has one preset, 1080p at 30 fps, MP4, H.264, AAC (Q5.2); its encoder settings
(Q5.86 (a), provisional); `start` takes plain settings, not a preset (Q5.85 (a)); the profile in the store is refreshed by a
later re-probe (Q5.14, G40 (a)).

| # | Question | Recommendation | Changes |
|---|---|---|---|
| **Q5.135** | Which presets are in the list now, and with which values? | (a) one, with today's values | PR1, PR2 |
| **Q5.136** | What are the preset's ID and name? | (a) `mp4-h264-1080p30`, "1080p · 30 fps · MP4" | PR1 |
| **Q5.137** | Is a preset that this device cannot make hidden, or shown but not selectable, with the reason? | (a) shown, not selectable, with the reason | AV5, PG2, PG3 |
| **Q5.138** | Is a preset judged for the device, or for the open movie? | (a) for the device | AV1 to AV3 |
| **Q5.139** | When is an `unknown` answer asked for again? | (a) once each time the choice of presets is shown | RA1 to RA3 |
| **Q5.140** | Can a preset be chosen while its answer is still `unknown`? | (a) yes; the check at the start of the export decides | AV4, PG3 |
| **Q5.141** | What does `app-state` export for this? | (a) the data and one pure function; the reason is a code | PR1, AV1 to AV6 |
| **Q5.142** | How does the refreshed profile reach the store, and may one existing browser test change for it? | (a) a new session method; yes, as described | RA4, RA5, T-B4 |

### Options

**Q5.135 (list and values).** Q5.2 adds 720p "only if the capability profile rejects 1080p on a target". No run has shown
that: prototype 7.1 passed on Windows; macOS and Linux are untested.
**(a)** One preset, whose settings are the constant `EXPORT_SETTINGS_1080P`, unchanged: at most 1920 × 1080, 30 fps, H.264
`avc1.640028` at 8 Mbit/s, AAC `mp4a.40.2` at 192 kbit/s. 720p comes as a later line of data, with your approval of its values,
once a target refuses 1080p and accepts 720p. Cost: the list has no real second entry, so tests use made-up ones.
**(b)** 720p now as well, always shown. Its values could be those `media` already asks about (`avc1.4d401f`, 5 Mbit/s). Cost:
changes Q5.2, and there is one more format for 5.4.2 and 5.4.3 to measure.
**(c)** 720p now, shown only where 1080p is refused. Cost: as (b), and a rule nobody has needed yet.
**Recommended: (a).** It is what Q5.2 already says.

**Q5.136 (ID and name).** Nothing stores the ID: it is in no project file and in no message to the worker. It names the choice
in the UI and in tests.
**(a)** ID `mp4-h264-1080p30`; name "1080p · 30 fps · MP4", as in the
[dialogs wireframe](../mockups/desktop-dialogs.html). The ID has no version: the versioned IDs of ADR-0007 are for looks that a
project refers to, and an export preset is not one (Q5.90).
**(b)** The same ID and no name: each app builds the text from the settings. Cost: two apps can word it differently.
**(c)** A versioned ID, such as `mp4-h264-1080p30@1`. Cost: suggests a promise nobody needs.
**Recommended: (a).**

**Q5.137 (hidden or shown).** This settles stage 5.3's K39. The documents disagree. Exit criterion: such a preset "is not
offered, and the reason is available". Architecture §11: "The UI offers only presets the capability profile supports". Wireframe
note 1: "Unsupported presets stay visible but disabled, with the reason", and the UI vocabulary's **Export dialog** says the same.
The specification does not say.
**(a)** `app-state` answers for every preset. The UI shows all of them; one that cannot be made is disabled, with the reason
beside it. "Not offered" is read as "cannot be chosen". Architecture §11's sentence is then corrected.
**(b)** Hidden; the reason is only in the data. The wireframe note and the UI vocabulary are then corrected by the Designer.
Cost: the user cannot see why a format is missing, and with one preset the list would be empty.
**Recommended: (a).** It follows the wireframes, which `AGENTS.md` makes the authority on screens.

**Q5.138 (device or movie).** The profile has answers about 1920 × 1080 and about 48 kHz stereo AAC. A real movie can be
portrait (1080 × 1920), narrower, or silent, and a silent one needs no AAC encoder (Q5.115). When an export starts, the
controller already asks about exactly that movie and fails with `unsupported` before any file is opened.
**(a)** For the device: the preset's own size, and both encoders. WebGL 2 is not looked at: without it no preset works, and the
export already says `renderer-unavailable`. Two known limits (§8): a device without an AAC encoder cannot choose the preset even
for a silent movie, which the playground's button allows today; and a preset shown as possible can still be refused at the start,
for example for a portrait movie.
**(b)** For the open movie: exact in both cases. Cost: the plan is compiled and the browser asked again after every edit that
changes the shape or adds the first sound, with checks of our own, so G37's memory by identity has to be solved.
**(c)** As (a), but a missing AAC encoder only warns. Cost: a movie with sound is offered and then always fails.
**Recommended: (a).** The exit criterion speaks of the capability profile, and the exact check already exists.

**Q5.139 (when to ask again).** At start-up a check can time out after 5 s under load.
**(a)** Once each time the choice of presets is shown, and only if a preset needs an answer that is `unknown`. In the playground,
whose list is always on the page, that is once, when the profile arrives. In Phase 6 it is each time the **Export dialog** opens.
**(b)** Repeatedly until a real answer comes. Cost: a browser that never answers is asked for ever.
**(c)** Only when Export is pressed. Cost: a preset that cannot work looks possible until then; the controller already does this.
**Recommended: (a).**

**Q5.140 (still unknown).**
**(a)** It can be chosen. Architecture §9 says callers treat `unknown` as "try and see", and an export whose own check stays
`unknown` goes on (stage 5.3, CH3). If the encoder is really missing, the export fails and leaves no file.
**(b)** It cannot be chosen until the answer is yes. Cost: a slow or silent check blocks an export that would work.
**Recommended: (a).** A timeout is not a "no" (a lesson of stage 5.3).

**Q5.141 (the public interface).**
**(a)** Two values and four types, in `app-state`'s root:

```ts
export interface ExportPreset {
  readonly id: string;
  readonly name: string;
  readonly settings: ExportSettings;
}
export const EXPORT_PRESETS: readonly ExportPreset[];

export type ExportPresetAvailability =
  | { readonly status: 'available' }
  | { readonly status: 'unknown' }
  | { readonly status: 'unavailable'; readonly track: 'video' | 'audio' };

export interface ExportPresetChoice {
  readonly preset: ExportPreset;
  readonly availability: ExportPresetAvailability;
}

/** The media part of the capability profile; `undefined` while there is none. */
export type ExportPresetMedia = Pick<MediaCapabilities, 'webCodecs' | 'checks'>;

export function exportPresetChoices(
  presets: readonly ExportPreset[],
  media: ExportPresetMedia | undefined,
): readonly ExportPresetChoice[];
```

The reason is the encoder that is missing, `track`, the same word as in the controller's `unsupported` failure. The app words
it. The function asks nothing and keeps nothing; the app asks again and calls it with the new answers. `EXPORT_SETTINGS_1080P`
stays exported.
**(b)** A small controller that asks, remembers, and notifies. Cost: another state machine with listeners, for one question.
**(c)** The filter in each app. Cost: written twice, for the desktop and for Android.
**Recommended: (a).**

**Q5.142 (the refreshed profile and one existing test).** The session sets the store's profile once, from a promise. A second
write needs a way in; stage 5.1 left it to this stage. Also, `capabilities.spec.ts` has the case "the profile appears once with
every part, is logged once, **and never changes**". If a check timed out at start-up, the refresh that Q5.14 asks for would
change the profile, and that case could fail under load.
**(a)** `AppSession<P>` gains `updateCapabilities(profile: P): void`, which replaces the profile and does nothing after `close`.
If it is called before the start-up profile has arrived, that later arrival does not overwrite it. The case keeps its exact comparison when the first profile has an answer for both of the preset's encoders. Only when one is
`unknown` does it accept a change, and then only of those two answers and only from `unknown` to a real answer.
**(b)** The store keeps the first profile; the playground keeps the new answers beside it. No session or test change. Cost: goes
against Q5.14, two versions of the truth, and each app repeats it.
**(c)** The session's `capabilities` option takes a function that can be called again. Cost: changes an accepted option and every
caller, and the session decides when to ask, which only the UI knows.
**Recommended: (a).** The test is not loosened for a healthy start; it follows a behaviour already decided.

## 3. Rules

**The data.**

- **PR1** `EXPORT_PRESETS` has the one preset of Q5.135 and Q5.136. IDs and names are not empty, and IDs are unique.
- **PR2** Its `settings` is the constant `EXPORT_SETTINGS_1080P` itself, so 5.4.3 has one place to change.
- **PR3** For every preset, `media`'s `CAPABILITY_CHECKS` has one video-encode and one audio-encode check with exactly its
  values (AV1). A test holds this, so a changed bitrate cannot leave a preset `unknown` for ever unnoticed.

**The filter.**

- **AV1 Which answers count.** A preset's video answer is that of the `video-encode` check with the same codec string, width,
  height, frame rate (`num / den`), and bitrate. Its sound answer is that of the `audio-encode` check with the same codec string
  and bitrate, 48 000 Hz, and 2 channels. Checks are compared by value, not by ID or identity: the profile holds copies.
- **AV2 A missing class is a no.** If `webCodecs.videoEncoder` or `audioEncoder` is false, that answer is `unsupported`, although
  `media` lists it as `unknown`. This is the controller's own rule (stage 5.3, CH2); asking again cannot help.
- **AV3 The result.** Any `unsupported`: `unavailable`, with `track` `'video'` when both are missing, as the controller does. This
  holds even if the other answer is `unknown`. Otherwise any `unknown`: `unknown`. Otherwise `available`.
- **AV4 No answer.** No matching check, or no profile at all (`media` is `undefined`), is `unknown`. So the playground can still
  export if the profile never arrives, as it can today.
- **AV5 Every preset is answered,** in the list's order; none is left out.
- **AV6 Pure.** No input is changed, nothing is asked, stored, or thrown; an empty list gives an empty list.

**Asking again.**

- **RA1** When the profile is in the store and a choice is `unknown`, the playground asks once more through
  `askMediaCapabilities()`. Without an `unknown` choice it asks nothing; an `unknown` that no preset needs (a decoder, VP9) is no
  reason to ask.
- **RA2 In the engine worker, not on the page.** The memory of real answers belongs to the thread that asked. The worker's
  `probeMediaCapabilities()` uses the default list and timeout, so it asks only what is still unknown, and G37 stays a known
  limit that this sub-stage does not touch.
- **RA3** One question per page load, never two at once. If it is refused or does not come within `askMediaCapabilities`' 15 s,
  the profile stays as it is, one `console.warn` says so, and the preset stays choosable.
- **RA4 Merging.** The new profile takes the new answers, check by check, except that `unknown` never replaces a real answer. The
  other parts are kept. The channel reaches every tab of the origin, so an answer may come from another tab's worker, or be an
  earlier one still under way: the merge makes both harmless.
- **RA5** `updateCapabilities` is called only if the merge changed something. It is not logged: `capability profile` stays logged
  once.

**The playground's page.**

- **PG1** A labelled select, *Export preset*, lists every choice by name. The first preset that is not `unavailable` is selected
  at first, or the first of all if none is.
- **PG2** An `unavailable` option is disabled, and its text gives the reason, such as "no H.264 encoder in this browser" or "no
  AAC encoder in this browser".
- **PG3** *Export movie* passes the selected preset's `settings`. It is disabled if that preset is `unavailable`, beside today's
  conditions. With `unknown` it is enabled.
- **PG4** A new answer never changes the selection and never touches a running export. If the selected preset becomes
  `unavailable`, the button is disabled and the reason shows.
- **PG5** The export hook is unchanged: its cases pass settings themselves and do not go through the presets, so they still run
  where an encoder is missing.

## 4. Steps and files

One session after another, each with one commit. No step runs in parallel: they share a terminal.

| Step | Owner | Outcome | Files | Depends on | Status |
|---|---|---|---|---|---|
| **P0** | Planner | Your answers and the acceptance recorded; `phase-5-stage-5.4-questions.md` made; 5.4.1 In progress | this file, `docs/design/phase-5-stage-5.4.md`, `docs/design/phase-5-stage-5.4-questions.md` (new), `docs/design/phase-5-playback-and-export.md` | the user | **Done (2026-12-30)** |
| **C1** | Coder | Presets, filter, and session method in `app-state`, with Node tests | **new** `packages/app-state/src/export/export-presets.ts`, `export-presets.test.ts`; **changed** `packages/app-state/src/index.ts`, `index.test.ts`, `src/session/session.ts`, `src/session/session.test.ts` | P0 | Not started |
| **C2** | Coder | The playground asks again, shows the presets, and exports with the chosen one, with Node and Chrome tests | **new** `apps/playground/src/export-presets.ts`, `export-presets.test.ts`; **changed** `apps/playground/src/app.tsx`, `capability-profile.ts`, `capability-profile.test.ts`, `apps/playground/tests/media/export.spec.ts`, `apps/playground/tests/media/capabilities.spec.ts` | C1 | Not started |
| **R** | Reviewer, then Coder for its findings | A review with the mutations of §5; one remediation if there are hard findings | the files of C1 and C2 only | C2 | Not started |
| **V** | Coder | The gate, whole and once, on the final commit | none | R | Not started |
| **P** | Planner | The result and the documents of §7 | §7's | V | Not started |

**Where the code goes in C2.** The merge (RA4) is a function in `capability-profile.ts`. The decision to ask, the 15 s failure,
and the call of `updateCapabilities` are in the new `export-presets.ts`, which imports neither React nor a `?worker` file, so
that Node can test it. `app.tsx` only shows and calls.

**Not expected to change:** anything in `packages/media`, `core`, `engine`, `audio`, or `platform`; the export controller and
worker; `export-hook.ts`; `eslint.config.js`; any `package.json`; the lockfile; the Playwright configurations (the `media`
project takes every spec in its folder except two). A session that needs one of these stops and reports. The edits to
`index.test.ts` are the exact list of root values and the exact keys of `AppSession`, both grown by what Q5.141 and Q5.142 add.

**Nothing on the "ask first" list is needed:** no dependency, adapter interface, IPC channel, Android permission, project file
change, or preset family.

## 5. Tests

Each is seen to fail first. Numbers belong to this sub-stage.

**Node, C1** (`export-presets.test.ts`, `session.test.ts`)

- **T-A1** PR1, PR2: the exact list; unique, non-empty IDs and names; the settings are the same object as the constant.
- **T-A2** PR3: each preset has exactly one matching video and one matching sound check in `CAPABILITY_CHECKS`.
- **T-A3** AV2, AV3: a table of all nine pairs of video and sound answers, then each missing class alone and both.
- **T-A4** AV1: one value changed at a time (codec, width, height, rate, bitrate; codec, bitrate, sample rate, channels) no longer
  matches and gives `unknown`; a decode check with the same codec does not count; a rate given as 60/2 still matches.
- **T-A5** AV4 to AV6: no profile; no checks; three made-up presets keep their order and get different answers; deeply frozen
  inputs are accepted.
- **T-A6** with `probeMediaCapabilities` and fake encoder classes: an encoder that times out first and answers "no" later goes from
  `unknown` to `unavailable`, and the second probe asks only that check.
- **T-A7** `updateCapabilities` replaces the profile in one store change; before the first profile it sets one; after `close` it
  does nothing.
- **T-A8** `updateCapabilities` called before the start-up promise resolves: the start-up profile does not overwrite it.

**Node, C2** (`export-presets.test.ts`, `capability-profile.test.ts`)

- **T-A9** RA1, RA3: asks once for an `unknown` a preset needs; not at all for one it does not need, or when every answer is real; two
  calls at once ask once; a rejected question warns once and leaves the store alone.
- **T-A10** RA4, RA5: `unknown` becomes real; a real answer is never replaced by `unknown`; the other parts are equal; the old
  profile is not changed; no change means no call; nothing is logged.
- **T-A11** PG1, PG4: the first selection, with the first preset unavailable and with all unavailable; a selection that stays.

**Google Chrome, C2**

A fresh page per case. The page's `BroadcastChannel` is wrapped by an init script that counts the questions and changes the
answers on their way in. An init script does not run in a worker, so the encoder class itself cannot be replaced there this way.

- **T-B1** The page lists the preset by name. Its state and reason are those the profile in the store gives. This case needs no
  encoder and is not skipped on Linux.
- **T-B2** The sound encoder's answer changed to `unsupported`: the option is disabled, its text says AAC, and *Export movie* is
  disabled with a document open.
- **T-B3** The video encoder's answer changed to `unknown` the first time and passed on the second: exactly one more question, the
  store's profile then holds the real answer, and no console warning.
- **T-B4** `capabilities.spec.ts`: the "never changes" case as Q5.142 (a) describes, and nothing else in that file.
- **T-B5** The button exports: a one-second silent project opened with the hook's `arm`, *Export movie* clicked, the page says
  done, and the file read back is 1920 × 1080 H.264. It calls `needEncoders` with `'P'` and `'1080p'` first and removes its file. It
  also needs the preset to be choosable, so on Linux it skips without an AAC encoder too.

**Mutations for R,** each of which a test must catch: the class rule (AV2) removed; `video` and `audio` swapped when both are
missing; `unknown` treated as `unavailable`, and as `available`; the match made by codec alone; the merge taking every new answer;
the question asked on the page in place of the worker; the button passing the constant in place of the selected preset. The last
two may be visible only by reading, since there is one preset; R says so if that is the case.

## 6. Exit criteria and the gate

- **EC1** Presets are data in `app-state`, with the values you approved, and the playground exports with the selected one (T-A1,
  T-B5, and read).
- **EC2** A preset the profile says cannot be made cannot be chosen, and the page says why (T-A3, T-B2).
- **EC3** An `unknown` answer a preset needs is asked for again, once, and only what is unknown (T-A6, T-A9, T-B3).
- **EC4** A preset still `unknown` can be chosen, and the controller's own check is unchanged (T-A4, T-A5; no change to
  `controller.ts` in the diff).
- **EC5** Every rule of §3 has a test or is named as checked by reading. No existing assertion is loosened, except as Q5.142 allows.
- **EC6** Only the files of §4 changed.
- **EC7** R has no open hard finding, and the gate has passed.
- **EC8** The documents of §7 are updated. A push happens only when you ask for it; CI is then reported by you.

**The gate is owned by step V and runs once,** on the final commit: `pnpm typecheck`, `pnpm exec tsc -b --force`, `pnpm lint`,
`pnpm format:check`, `pnpm test`, `pnpm test:golden`, and the headed run of `AGENTS.md`. C1 runs only the Node checks and C2 also
its two spec files; R runs single test files. Compare with the gate of record: 10 906 unit tests in 140 files; 355 browser tests,
353 passed, 2 skipped. Both counts grow, and V reports the new ones. The memory run is not needed: the encode loop, the movie
writer, the frame renderer, and the page's writing do not change.

## 7. Documents and decisions

**ADRs:** none new, none superseded. ADR-0002, ADR-0006, ADR-0007, and ADR-0009 are kept. A list of export formats is easily
changed, and nothing stores it.

After V, from what was built, the Planner updates:

- **Architecture** §9 *Capabilities* (the profile can be refreshed; who asks again), §11 *Export presets* (the list, the three
  states, "offers only" corrected under Q5.137), and §14.1 (`updateCapabilities`). The triggers name no preset data, but these
  sentences would be wrong.
- **Glossary**, *Export preset*: that the app says of each whether the device can make it, and why not; *Capability profile*, if
  its text says that it is set once.
- **Test instructions**: `tests-app-state` (the new file), `tests-media` (the wrapped channel, the cases, the count).
- **`AGENTS.md`** *Definition of done*: the counts of the new gate of record.
- **Phase 5**: §3, §6, and §7; the stage file's status and *Result*; the stage's questions file.
- **Later phases**: Phase 6 stage 6.3 (the **Export dialog** calls `exportPresetChoices`, asks again when it opens, and words the
  reasons; an unavailable preset can still be exported by the FFmpeg sidecar once ADR-0009 is built, so the filter must then know
  of it); Phase 8 stage 8.12 (a 4K preset also needs the renderer's texture limit, which this filter does not look at).

The specification needs no change. The wireframes and the UI vocabulary need none under Q5.137 (a).

## 8. Edge cases, traps, and known limits

**Known limits.**

- **KP1** On a device without an AAC encoder, such as Chrome on Linux, the preset cannot be chosen, even for a silent movie that
  the controller could export (Q5.138).
- **KP2** `available` is not a promise: a portrait or unusual shape can still be refused at the start of the export, before any
  file is opened.
- **KP3** T-B2 and T-B3 change answers on the page. They do not show a browser that really refuses; Node covers that with fake
  classes. Whether CI's Chrome has an H.264 encoder is still not known.

**Traps.**

- The profile resolves only when both the renderer's and the media part are in. Until then every choice is `unknown`, and that is
  not a reason to ask again.
- `media` lists a missing class as `unknown`. Without AV2 the page would ask for nothing and offer what cannot work.
- `openPlayground` in `capabilities.spec.ts` waits for a profile, not for a refreshed one. A case that needs the second answer
  waits for the answer itself, never for a time.
- The hook's `arm` opens its project in the page's own session, but makes its own export controller. T-B5 must use the page's
  button, and the hook must not be exporting.
- The first WebCodecs call of a fresh Chrome can take over 5 s under load, so T-B1 compares with the profile and never assumes
  `available`.
- `tsc -b` can say "up to date" after a change of types only: use `--force`. New files can get CRLF: run `pnpm format`.
- The known load flakes in `AGENTS.md` are re-run, the file alone, and both runs reported.
- Phase 6 stage 6.1 may run beside this and changes root files; this sub-stage changes none.
