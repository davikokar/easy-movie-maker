# Phase 5 stage 5.4 — Answered questions

Q5.135 to Q5.142, for sub-stage 5.4.1, all answered by the user on 2026-12-30 as recommended, (a) each: "continue with the
recommendations". Q5.143, found while 5.4.1 was being built, was answered the same day, also as recommended. Q5.144
records an authorization the user had given directly, without options. The options and their reasoning are in the
[plan](phase-5-stage-5.4.1-plan.md) §2.

Q5.145 to Q5.147, for sub-stage 5.4.2, were answered by the user on 2026-12-31, each as recommended. Their options are in the
[plan of 5.4.2](phase-5-stage-5.4.2-plan.md) §2.

Earlier answers are in [phase-5-questions.md](phase-5-questions.md). The next free number is Q5.148.

| # | Question | Answer | Rules |
|---|---|---|---|
| Q5.135 | Which presets are in the list now, and with which values? | **(a)** One, with the values of `EXPORT_SETTINGS_1080P` unchanged. 720p comes later as a line of data, its values approved by the user, once a target refuses 1080p and accepts 720p (as Q5.2). | PR1, PR2 |
| Q5.136 | What are the preset's ID and name? | **(a)** `mp4-h264-1080p30` and "1080p · 30 fps · MP4". The ID has no version. | PR1 |
| Q5.137 | Is a preset that this device cannot make hidden, or shown but not selectable, with the reason? | **(a)** Shown, not selectable, with the reason. "Not offered" in the exit criterion means "cannot be chosen". Settles stage 5.3's K39; architecture §11's sentence is corrected after the gate. | AV5, PG2, PG3 |
| Q5.138 | Is a preset judged for the device, or for the open movie? | **(a)** For the device: the preset's own size, and both encoders. The limits KP1 and KP2 are known. | AV1 to AV3 |
| Q5.139 | When is an `unknown` answer asked for again? | **(a)** Once each time the choice of presets is shown, and only if a preset needs an `unknown` answer. In the playground that is once, when the profile arrives. | RA1 to RA3 |
| Q5.140 | Can a preset be chosen while its answer is still `unknown`? | **(a)** Yes; the check at the start of the export decides. | AV4, PG3 |
| Q5.141 | What does `app-state` export for this? | **(a)** `EXPORT_PRESETS`, the pure function `exportPresetChoices`, and four types; the reason is the code `track`, which the app words. | PR1, AV1 to AV6 |
| Q5.142 | How does the refreshed profile reach the store, and may one existing browser test change for it? | **(a)** Through a new session method, `updateCapabilities`. The "never changes" case of `capabilities.spec.ts` may change, only as the plan describes. *Which answers that case lets change: widened by Q5.143.* | RA4, RA5, T-B4 |
| Q5.143 | RA4 merges every answer that was `unknown`, but T-B4 lets only the preset's two answers change. Which one gives way? | **(a)** T-B4. RA4 stays: any capability may go from `unknown` to a real answer. T-B4 accepts that for every answer; an answer already known stays as it was. *When this applies: only if the first profile's answer for either of the preset's encoders is `unknown`; if both are known, the comparison stays exact (Q5.142).* | RA4, T-B4 |
| Q5.144 | May the JSON round-trip case of `capabilities.spec.ts` compare with a snapshot from the same live read? | **Yes**, authorized by the user before commit `7909520` (2026-12-30), which does it; recorded afterwards. Nothing else in that case changes. | T-B6 |
| Q5.145 | Which command runs the export smoke test? | **(a)** `pnpm test:golden`, with no configuration change: a new file `tests/media/export-smoke.spec.ts` in the Playwright project `media`, so the gate and CI run it. It gets no script of its own. | 5.4.2: CM1, CM2 |
| Q5.146 | How far may sound and picture be apart before the test fails? | **(b)** 10 ms at every mark, stricter than the exit criterion's one frame. A miss is reported, never settled by widening the limit. | 5.4.2: SY4 |
| Q5.147 | May the helpers of `export.spec.ts` move to a file that both specs use? | **(a)** Yes: moved unchanged to `tests/media/export-page.ts`, and `export.spec.ts` imports them. None of its cases or assertions changes, and its 46 cases must pass as before. | 5.4.2: C2, EC6 |
