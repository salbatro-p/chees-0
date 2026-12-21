# CHECKMATE ATELIER — Chess Learning & Simulation

Official private repository for an original chess education and gameplay project. Working title; no production release.

## Current baseline — P10 optional 3D local play

The local game adds a fixed-view WebGL2 board with six original porcelain and basalt pieces, exact interaction parity with the 2D board, reduced motion, and automatic 2D fallback. Enable **عرض ثلاثي الأبعاد** under the board. The existing local game and clock continue while the 3D assets load.

- [P10 engineering (Arabic)](docs/engineering/p10/README_AR.md) · [P10 browser and asset evidence](evidence/p10/README.md) · [QA overlay](evidence/p10/QA_STATUS.csv)
- [Desktop board](evidence/p10/play-3d-1366.webp) · [Mobile-width board](evidence/p10/play-3d-390.webp)

## P09 private online arena candidate

**Arena**: dedicated local HTTP/SQLite authoritative server and separate engine-free UI, private two-player invitations, timed chess, validated revisioned commands, reconnect with continued clock, experimental human-seat rating ledger, report/review/appeal workflow. Run `npm run build:arena` and `npm run online:serve` (create test accounts using the admin CLI). Not a public ranked service or production internet deployment.

- [P09 engineering (Arabic)](docs/engineering/p09/README_AR.md) · [P09 evidence](evidence/p09/README.md) · [QA overlay](evidence/p09/QA_STATUS.csv)
- [Desktop match](evidence/p09/arena-1366.webp) · [Mobile match](evidence/p09/arena-390.webp) · [Reconnect](evidence/p09/reconnect-1366.webp)

## P08 reliability candidate

**Data Center** adds local-first backup/import, restart-safe cross-database restore journal, stale-tab protection, optional encrypted snapshot synchronization with a real local SQLite reference API, explicit reconciliation and deletion. It also provides a versioned offline static shell and original app icons/web manifest. Open **الحفظ والبيانات** from the game. The sync API is loopback-only; no production service or store build has shipped.

- [P08 engineering (Arabic)](docs/engineering/p08/README_AR.md) · [Store readiness gates](docs/engineering/p08/STORE_READINESS_AR.md) · [P08 evidence](evidence/p08/README.md) · [QA overlay](evidence/p08/QA_STATUS.csv)
- [Desktop data center](evidence/p08/data-1366.webp) · [Mobile data center](evidence/p08/data-390.webp) · [Mobile conflict screen](evidence/p08/conflict-390.webp)

## P07 independent evaluation candidate

**Progress Center**: actual academy practice and transfer evidence, a personal error notebook and lab rollup, 80 separately held-out machine-verified positions in five structurally matched forms, independent pre/post/retention assessments, local consent and aggregated export. Choose **الأكاديمية → افتح مركز التطور**. No human effectiveness or psychometric equivalence claim.

- [P07 engineering report (Arabic)](docs/engineering/p07/README_AR.md) · [Pilot protocol](docs/engineering/p07/PILOT_PROTOCOL.md) · [Asset and storage policy (Arabic)](docs/engineering/p07/ASSET_STORAGE_POLICY_AR.md)
- [Evidence](evidence/p07/README.md) · [QA overlay](evidence/p07/QA_STATUS.csv) · [Desktop](evidence/p07/dashboard-1366.webp) · [Mobile](evidence/p07/assessment-390.webp)

## P06 practice lab candidate

**Chess Practice Lab** adds 26 playable training units: 14 endgames, six opening plan trainers with 12 legal branches and off-book continuation, and six practical scenarios (four with the real optional engine). Exact bounded certificates accept all guaranteed goal moves; training results stay separate from academy mastery. Open the academy and select **افتح المختبر**.

- [P06 engineering report (Arabic)](docs/engineering/p06/README_AR.md) · [P06 evidence](evidence/p06/README.md) · [QA overlay](evidence/p06/QA_STATUS.csv)
- [Lab desktop](evidence/p06/catalog-1366.png) · [Mobile training](evidence/p06/endgame-390.png) · [Opening tree](evidence/p06/opening-tree-1366.png) · [Engine scenario](evidence/p06/scenario-1366.png)

## P05 original 2D art and presentation candidate

**Ember & Ivory** is now integrated across play, academy, review and notebook: 48 original vector piece masters across four themes, ten optional original synthesized sounds, local Noto Sans Arabic (OFL-1.1), durable appearance settings, non-blocking move motion and reduced-motion support. See [P05 implementation (Arabic)](docs/engineering/p05/README_AR.md), [actual rendering evidence](evidence/p05/README.md), [piece gallery](evidence/p05/piece-gallery.png), [desktop game](evidence/p05/play-1366.png), [mobile game](evidence/p05/play-390.png).

A local **Review Studio & personal error notebook** for completed matches: self-review before engine reveal, bounded game-wide previews and deeper MultiPV, rule-proven one-move mate/avoid-mate objectives, branch exploration, deferred recall and a separate 24-position transfer candidate bank. The notebook is available separately from the board. Exact motifs work without Stockfish; comparative scores require the optional local engine.

- [P04 implementation (Arabic)](docs/engineering/p04/README_AR.md)
- [P04 verification report](evidence/p04/README.md) · [QA overlay](evidence/p04/QA_STATUS.csv)
- [Desktop review](evidence/p04/review-1366.png) · [Mobile review](evidence/p04/review-390.png) · [Notebook](evidence/p04/notebook-1366.png)

An Arabic **adaptive academy** on the actual legal board: 7 active foundational skills, 133 mechanically validated original candidate exercises, diagnostic/practice/held-out partitions, time-budgeted plans, spaced review, and durable independent evidence. Choose **الأكاديمية** from the game; no engine installation required for exercises.

- [P03 implementation and scope (Arabic)](docs/engineering/p03/README_AR.md)
- [P03 validation report](evidence/p03/README.md) · [QA overlay](evidence/p03/QA_STATUS.csv)
- [Desktop academy](evidence/p03/academy-1366.png) · [Mobile exercise](evidence/p03/exercise-390.png)

Playable **local standard chess** on one device, with opt-in **Stockfish 19 Lite** opponent and current-position analysis; Arabic RTL interface; no online play or rating. Engine files are not distributed in Git; see setup below.

- [P02 implementation and setup (Arabic)](docs/engineering/p02/README_AR.md)
- [P02 verification report](evidence/p02/README.md) · [QA overlay](evidence/p02/QA_STATUS.csv)
- [Actual analysis screenshot](evidence/p02/analysis-1366.png) · [Simulator on mobile viewport](evidence/p02/simulator-390.png)

- [P01 implementation, evidence and release blockers (Arabic)](docs/engineering/p01/README_AR.md)
- [P01 verification report](evidence/p01/README.md) · [QA status overlay](evidence/p01/QA_STATUS.csv)
- [Desktop actual screenshot](evidence/p01/board-1366.png) · [Mobile viewport](evidence/p01/board-390.png)
- [Master production blueprint (Arabic)](docs/blueprint/01_MASTER_BLUEPRINT_AR.md)
- [Blueprint index](docs/blueprint/README.md)
- [Implementation directive](docs/blueprint/05_CODEX_MASTER_DIRECTIVE_AR.md)
- [Original planned QA acceptance matrix](docs/blueprint/04_QA_ACCEPTANCE_MATRIX.csv)

## Run locally

Prerequisites: Node.js 24, npm, Python 3.12 (or compatible).

```sh
npm ci --ignore-scripts
npm run check
npm run dev
```

Open the loopback URL printed by Vite. To check the built application:

```sh
npm run build
npm run preview
# In another terminal, after installing Chromium:
npx playwright install chromium
npm run test:browser
npm run test:learning:browser
npm run test:appearance:browser
npm run test:3d:browser
npm run test:study:browser
npm run test:sync:browser
# after provisioning the local engine and rebuilding:
# npm run test:review:browser
# npm run test:lab:browser
# STOCKFISH_JS=/path/to/stockfish-19-lite-single.js npm run test:lab:real
npm run bench:p01
```

To enable the local engine, install and verify the pinned engine externally (Linux/WSL/macOS):
```sh
npm install --prefix "$HOME/.cache/checkmate-engine" --ignore-scripts --no-save stockfish@19.0.2
export STOCKFISH_PACKAGE="$HOME/.cache/checkmate-engine/node_modules/stockfish"
npm run engine:provision
npm run dev
```
PowerShell users should set `$env:STOCKFISH_PACKAGE` to the installed package directory. No engine binaries checked in. Internal tests only; no external redistribution until compliance review. See P02 report for all actual engine tests.

P01/P02/P03/P04/P05/P06/P07/P08 are engineering candidates, not an announced finished AAA game. General dead-position/timeout adjudication, PGN corpus breadth, real-device/cross-browser tests and accessibility review remain release gates; see the QA overlay. The game never silently assumes a win where a legal mate witness is unproven.

## Historical P00 baseline

- [P00 engineering foundation](docs/engineering/p00/README_AR.md) · [P00 tested evidence](evidence/p00/README.md)
- Historical official commit: `7ab021154c4fc0573e682ad52c7c2cf571eba825`.
- Run preserved spike with `npm run dev:spike` or `npm run build:spike && npm run preview:spike`. P00 docs/evidence describe their original commit; not assertions about P01.
- Engine probes are opt-in and require separately installed Stockfish.js; no engine binary distributed.

## Next gated phase

P11 release readiness follows the P10 local 3D candidate. Independent human pilot, physical-device coverage, a production security audit and operational readiness are still open. P09 remains a private arena reference implementation and P08 remains a local sync reference.
