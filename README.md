# CHECKMATE ATELIER — Chess Learning & Simulation

Official private repository for an original chess education and gameplay project. Working title; no production release.

## Current baseline — P02 local gameplay and engine candidate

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

P01/P02 are engineering candidates, not an announced finished AAA game. General dead-position/timeout adjudication, PGN corpus breadth, real-device/cross-browser tests and accessibility review remain release gates; see the QA overlay. The game never silently assumes a win where a legal mate witness is unproven.

## Historical P00 baseline

- [P00 engineering foundation](docs/engineering/p00/README_AR.md) · [P00 tested evidence](evidence/p00/README.md)
- Historical official commit: `7ab021154c4fc0573e682ad52c7c2cf571eba825`.
- Run preserved spike with `npm run dev:spike` or `npm run build:spike && npm run preview:spike`. P00 docs/evidence describe their original commit; not assertions about P01.
- Engine probes are opt-in and require separately installed Stockfish.js; no engine binary distributed.

## Next gated phase

Close unresolved P01/P02 gate criteria before P03 learning progression. The P02 engine integration was developed while the earlier gate remains open; no release sign-off or public deployment.
