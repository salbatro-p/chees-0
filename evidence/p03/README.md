# P03 — Adaptive learning candidate evidence (2026-12-18)

Reproducible internal engineering evidence, not a commercial release or independent educational evaluation. The official P02 baseline is retained; neither its open gates nor P01's are closed here.

| Verification | Actual result | Evidence |
|---|---:|---|
| TypeScript, complete automated suite, blueprint validator and builds without installed engine | 66/66 tests (17 new) | [raw output](check-output.txt) |
| Skill graph and machine-verifiable exact goal proofs | 63 nodes, 7 active, 133 items | [content report](content-validation.json) |
| Content reproducibility | Byte-identical SHA-256 after regeneration | content report + source manifest |
| Actual game reducer source histories / terminal classification | 57 histories / 19 classifications | unit logs + content report |
| Actual Stockfish 19 Lite Single via Node UCI | 38 searches, two requested node budgets on 19 mate-in-one items, every selected move actual checkmate | content report |
| Seeded state replay and invariants | 40 synthetic learners × 35 completed or skipped attempts | unit logs |
| Actual Chromium with no engine installed | 9/9 academy scenarios; no page errors or engine requests | [browser](browser-learning.json) |
| Actual Chromium local game regression | 6/6 scenarios | [P01 regression](regression-p01.json) |
| Actual Chromium real worker regression | 8/8 scenarios | [P02 regression](regression-p02.json) |
| npm audit snapshot | 0 reported vulnerabilities | [audit](dependency-audit.json) |

Screenshots taken by the academy browser test, not concept art:
- [Academy 1366 viewport](academy-1366.png), [390 viewport](academy-390.png)
- [Exercise 1366 viewport](exercise-1366.png), [390 viewport](exercise-390.png)

The desktop screenshots are full-page captures; mobile captures are touch emulation, not physical-phone certification. Raw output and screenshots reflect local Chromium 158, local machine and test seeds. No production devices benchmarked. Current art is an internally playable candidate, not final P05 artwork. No external redistribution of Stockfish; provisioning is opt-in and excluded from Git.

Exercises: 14 diagnostic, 84 practice, 35 held-out transfer candidates. Fingerprint checks reject board duplicates and supported symmetry equivalents conservatively, but do not establish semantic independence. F02 is narrower than general threat detection; F06 is narrower than general dead position and all automatic-draw rules; transfer is only a new position from a bounded authored family set. Assessment answers remain inspectable in the local client bundle. Synthetic learner stress is an event-system test, not human outcomes.

No independent coach review, release licensing sign-off, learning-effect experiment, calibrated rating, real-device accessibility certification or proof of fastest learning. Detailed design/constraints in [P03 implementation](../../docs/engineering/p03/README_AR.md). [QA overlay](QA_STATUS.csv) preserves partial gates. CI is configured to run both original regressions and the new browser/engine checks, with engine files acquired externally for test use.
