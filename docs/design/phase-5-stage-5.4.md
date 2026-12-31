# Phase 5 stage 5.4 — Export presets and smoke tests

**In progress (2026-12-30).** 5.4.1 is Complete ([result](phase-5-stage-5.4.1-plan.md) §9,
[answered questions](phase-5-stage-5.4-questions.md)). The [plan of 5.4.2](phase-5-stage-5.4.2-plan.md) was accepted on
2026-12-31: it is ready to start at C1, and none of its code exists yet. 5.4.3 is accepted as a sub-stage and has no plan; that
plan will need the user's acceptance. The stage's outcome, exit
criteria, and notes from stage 5.3 are in [Phase 5](phase-5-playback-and-export.md) §3, *5.4*.

## Sub-stages

| Sub-stage | Delivers | Depends on | Status |
|---|---|---|---|
| 5.4.1 Export presets | Presets as data in `app-state`, filtered by the capability profile with the reason available and `unknown` answers asked again, and used by the playground's export | Stage 5.3 | **Complete (2026-12-30)**; [plan and result](phase-5-stage-5.4.1-plan.md) |
| 5.4.2 Export smoke test | A command that exports short fixture projects and checks length, frame count, sound against picture within one frame, and the wait for prepared sound, with its conventions in the test instructions | 5.4.1 | **Plan accepted (2026-12-31); ready to start at C1**; [plan](phase-5-stage-5.4.2-plan.md) |
| 5.4.3 Measured numbers and player check | Bitrate, key frames, and the 60 s watchdog confirmed or changed from measurements, and exported files played in a common player by the user | 5.4.2 | Accepted (2026-12-30); no plan yet |

The full preset list (4K, 60 fps, WebM) stays in [Phase 8](phase-8-feature-widening.md).
