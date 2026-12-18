# P02 verification — 2026-12-18

**Internal tested candidate, not release sign-off, not calibrated Elo or human emulation.** Node 24, Linux x64, real Stockfish 19 Lite Single WASM (locally provisioned from stockfish@19.0.2; exact file hashes in provisioner and P00 evidence), Chromium headless Linux, touch emulated. No engine binaries committed.

| Check | Observed |
|---|---|
| [Strict typecheck, complete automated suite and builds](check-output.txt) | 49/49 tests; 41 previous + 8 new; normal no-engine build succeeds |
| [P01 browser regressions with no engine provisioned](regression-browser.json) | 6/6 cases, no page errors |
| [Actual engine browser cases](browser-engine.json) | 8/8 cases, no page errors; live multi-PV, real response, saved profile, Black human orientation, stale startup replacement, missing engine and retry, timed pause/resume, touch |
| [Node UCI real engine](real-engine.json) | 4 lifecycle/position cases and 12 actual profile-budget trajectories; 272 plies, 137 engine moves, 24 ply cap |
| [Seeded real-engine stress](seeded-stress.json) | 1000/1000 bounded trajectories, 9,623 plies, 4,825 engine moves; 284 terminal, 716 capped; 40 replay checks, zero illegal, crash or turn drift; 96 nodes / 1 PV / 12 ply cap |
| [Calibration experiment](calibration.json) | 24 synthetic seeded positions; reference 100k nodes; 2,000 position resamples; reference-move agreement explore 13/24, balanced 13/24, challenge 16/24; no Elo. Signed CP gaps comparable only on 6/7/6 positions; finite comparison and wide intervals, not proof of stronger play. |
| [Dependency audit](dependency-audit.json) | 0 reported vulnerabilities at time of run; not an audit of external engine or security certification |

Actual captured UI: [desktop analysis](analysis-1366.png), [desktop opponent](simulator-1366.png), [390px mobile emulation](simulator-390.png). These are application screenshots, not art mockups.

Reproduction and scope: [P02 implementation](../../docs/engineering/p02/README_AR.md). [Acceptance overlay](QA_STATUS.csv) records actual P02 evidence. [Source hash manifest](source-manifest.json) identifies tested source, tests, package locks and CI. P00/P01 evidence is historical; P01 unresolved acceptance criteria remain open. Original blueprint matrix stays unchanged.

## Interpretation
- The 1000 stress trajectories are **not** 1000 completed games and use intentionally small search budgets; no claim of full-profile, long-game acceptance. Actual profile-budget samples are likewise capped, not competition matches.
- Numerical score is finite engine estimate; mate separate, bound explicit, PV checked for chess legality. No educational efficacy or player resemblance claimed. Comparison of profiles on this sample is exploratory; profiles are research-budget choices, not ratings.
- Real mobile devices, Safari/Firefox, long-game/browser resource profiling, external legal distribution approval, independent expert arbiter review and held-out human data are not verified. QA-021/022 partial; QA-023 NOT_RUN. No public deployment.
