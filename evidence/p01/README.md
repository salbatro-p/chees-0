# P01 evidence — 2026-12-18

**Candidate tested, phase sign-off not granted.** Evidence recorded on Linux with Node 24 and real headless Chromium 158.0.8127.0; mobile sizes and touch were emulated. Screenshots are actual application renders rather than visual mockups.

## Reproduction and results
- `npm run check` — TypeScript strict, **41/41 automated tests** (11 historical P00, 30 P01), frozen blueprint validation, both production builds. [Raw output](check-output.txt).
- `npm run bench:p01` — four canonical perft suites d0–d4, 20 matching counts. Depth-four results: 197,281 / 4,085,603 / 43,238 / 422,333. [Raw counts and local timings](perft.json). Timings are observations, not performance SLA.
- `BROWSER_EXECUTABLE=/tmp/chromium node apps/web/tests/smoke.mjs` (local override; standard Playwright Chromium used by CI) — [6/6 Chromium cases, zero page errors](browser-smoke.json). 1366×900, 768×1024, 390×844, 360×800; reload, clock recovery, promotion, invalid import rollback, terminal state, PGN download, two-tab conflict.
- `npm audit --json` — [0 reported dependency vulnerabilities](dependency-audit.json) at time of run; not a security certification.
- [Desktop](board-1366.png), [mobile viewport](board-390.png), [promotion dialog](promotion.png).
- [QA overlay](QA_STATUS.csv) records PASS only for bounded verified scenarios, PARTIAL where criteria require broader proof. Original design matrix stays historical and P02+ NOT_RUN. [Source manifest](source-manifest.json) hashes tested production source/test/configuration paths; screenshots are not final art.

## Limitations and next gate
QA-005, QA-013, QA-016, QA-018 require further coverage as documented in the [P01 implementation report](../../docs/engineering/p01/README_AR.md). Dead-position recognition is sufficient-condition / bounded proof, not complete. Unknown flag/resignation adjudication freezes for explicit local resolution. No actual physical device, Firefox/Safari, assistive technology, browser-process kill, power-loss or independent chess arbiter certification. No networked play, synchronization, AI opponent or training efficacy measurement. JSON backup is export only; PGN imports support bounded mainlines, not annotation preservation. No final AAA assets. P01 implementation is suitable for further internal development, not a tournament-rated or production public release.
