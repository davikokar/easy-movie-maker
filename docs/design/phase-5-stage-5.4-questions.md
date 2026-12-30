# Phase 5 stage 5.4 — Answered questions

Q5.135 to Q5.142, for sub-stage 5.4.1, all answered by the user on 2026-12-30 as recommended, (a) each: "continue with the
recommendations". The options and their reasoning are in the [plan](phase-5-stage-5.4.1-plan.md) §2. Earlier answers are in
[phase-5-questions.md](phase-5-questions.md). The next free number is Q5.143.

| # | Question | Answer | Rules |
|---|---|---|---|
| Q5.135 | Which presets are in the list now, and with which values? | **(a)** One, with the values of `EXPORT_SETTINGS_1080P` unchanged. 720p comes later as a line of data, its values approved by the user, once a target refuses 1080p and accepts 720p (as Q5.2). | PR1, PR2 |
| Q5.136 | What are the preset's ID and name? | **(a)** `mp4-h264-1080p30` and "1080p · 30 fps · MP4". The ID has no version. | PR1 |
| Q5.137 | Is a preset that this device cannot make hidden, or shown but not selectable, with the reason? | **(a)** Shown, not selectable, with the reason. "Not offered" in the exit criterion means "cannot be chosen". Settles stage 5.3's K39; architecture §11's sentence is corrected after the gate. | AV5, PG2, PG3 |
| Q5.138 | Is a preset judged for the device, or for the open movie? | **(a)** For the device: the preset's own size, and both encoders. The limits KP1 and KP2 are known. | AV1 to AV3 |
| Q5.139 | When is an `unknown` answer asked for again? | **(a)** Once each time the choice of presets is shown, and only if a preset needs an `unknown` answer. In the playground that is once, when the profile arrives. | RA1 to RA3 |
| Q5.140 | Can a preset be chosen while its answer is still `unknown`? | **(a)** Yes; the check at the start of the export decides. | AV4, PG3 |
| Q5.141 | What does `app-state` export for this? | **(a)** `EXPORT_PRESETS`, the pure function `exportPresetChoices`, and four types; the reason is the code `track`, which the app words. | PR1, AV1 to AV6 |
| Q5.142 | How does the refreshed profile reach the store, and may one existing browser test change for it? | **(a)** Through a new session method, `updateCapabilities`. The "never changes" case of `capabilities.spec.ts` may change, only as the plan describes. | RA4, RA5, T-B4 |
