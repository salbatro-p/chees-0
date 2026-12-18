# P00 — Executed evidence report
**Date:** 2026-12-18. **Remote basis:** 9fb4c57537bfc600d7b93c0b0dd8ba830f74eb0b (Blueprint v1.0).
**Scope:** real feasibility spike, NOT production validation. No player research or rated feature.

## Gate report
| Foundation gate | Result | Evidence |
|---|---|---|
| P00-G01 verified official baseline, documented rules and decisions | PASS (internal design) | [engineering index](../../docs/engineering/p00/README_AR.md) |
| P00-G02 lockfile clean install and strict typecheck/build | PASS (local) | [check-output](check-output.txt), package-lock |
| P00-G03 rules-library feasibility | PASS (11/11 isolated tests) | [check-output](check-output.txt), [rules benchmark](rules-benchmark.json) |
| P00-G04 actual board rendering and interactions | PASS (4 emulated viewports + baseline concept smoke) | [browser smoke](browser-smoke.json), [desktop](spike-1366.png), [mobile viewport](spike-390.png) |
| P00-G05 engine feasibility in separate Node process | PASS (4 actual positions) | [engine-probe](engine-probe.json) |
| P00-G06 dedicated Web Worker feasibility | PASS (3 actual positions; stop/drain then new search) | [browser-engine](browser-engine.json) |
| P00-G07 licensing/privacy/research design and P01 plan | PASS for internal planning; public distribution NOT approved | [license register](../../docs/engineering/p00/LICENSE_REGISTER_AR.md), [privacy](../../docs/engineering/p00/PRIVACY_SECURITY_AR.md) |
| P00-G08 known dependency vulnerability audit | PASS at test snapshot (0 reported) | [audit](dependency-audit.json), [tree](dependency-tree.json) |
| P00-G09 CI workflow | local equivalent executed; GitHub workflow status to be checked after commit | .github/workflows/p00-ci.yml |

**Overall local engineering readiness:** PASS for P01; remote CI and full product QA not assumed. Production matrix stays NOT_RUN. Unresolved full FIDE adjudication, P01 persistence/clock/PGN, P02 integration/human calibration, release license approvals, actual phone/Safari/Firefox/accessibility performance verification and scientific validation.

## Actual benchmark and tests
Reference environment in [rules-benchmark.json](rules-benchmark.json): Linux x64, Node v24.24.0, shared execution environment; 5 samples per perft, 200 initial snapshot calls, not a representative device benchmark.
- Start perft d0–4: 1 / 20 / 400 / 8902 / 197281. Kiwipete d1–3: 48 / 2039 / 97862. The latter d4 remains P01.
- Initial snapshot p50 0.611 ms, p95 2.201 ms. Perft d4 initial median 244.155 ms. No production FPS/latency claim.
- Stockfish.js 19.0.2 Lite Single: JS 28,360 bytes + WASM 1,845,971 bytes (1,874,331 bytes before HTTP compression); binary not in repo. Node UCI cold readiness 174–316 ms for four samples approximately; bounded search ~1.5–17.2 ms for 2,000 nodes/terminal. Bestmoves validated with separate chess.js instance.
- Browser UCI Worker readiness/stop timings and actual transcript recorded in [browser-engine.json](browser-engine.json); single Chromium, localhost, no cross-origin isolation. Sequential search and stop/drain work in tested cases only. No crash-timeout/cancellation race suite yet.
- Browser: Chromium 158.0.8127.0; Linux desktop emulation at 1366×900, 768×1024, 390×844, 360×800; real interaction checks, no JS errors, no horizontal overflow in checked cases. The older Blueprint HTML concept also underwent a functional smoke run; its original static validation report remains historical.
- Actual UI screenshots were inspected visually. Pieces are temporary Unicode, not custom AAA artwork. Not a real-device / assistive technology audit.
- npm audit 0 reported issues at the time, not a guarantee that packages are vulnerability-free or future-proof.
- The historical Blueprint static validator prints a hardcoded browser limitation; P00 separately executed real browser smoke and worker tests. We did not retroactively edit the blueprint.

## Reproduction
See [P00 index](../../docs/engineering/p00/README_AR.md). Raw benchmark and smoke output linked above. Source SHA-256 manifest records the exact tested source files/lock and config; screenshots are from P00 build output. The optional engine artifacts are installed separately, licensed, and hash-recorded. No secret or user data collected.
