# CHECKMATE ATELIER — Chess Learning & Simulation

Official private repository for an original chess education and gameplay project. Working title; no production release.

## Current baseline — P01 local gameplay candidate

Playable **local, two-player standard chess** on one device; Arabic RTL interface; no online play, rating or automatic opponent.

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

P01 is an engineering candidate, not an announced finished AAA game. General dead-position/timeout adjudication, PGN corpus breadth, real-device/cross-browser tests and accessibility review remain release gates; see the QA overlay. The game never silently assumes a win where a legal mate witness is unproven.

## Historical P00 baseline

- [P00 engineering foundation](docs/engineering/p00/README_AR.md) · [P00 tested evidence](evidence/p00/README.md)
- Historical official commit: `7ab021154c4fc0573e682ad52c7c2cf571eba825`.
- Run preserved spike with `npm run dev:spike` or `npm run build:spike && npm run preview:spike`. P00 docs/evidence describe their original commit; not assertions about P01.
- Engine probes are opt-in and require separately installed Stockfish.js; no engine binary distributed.

## Next gated phase

Close the unresolved P01 acceptance criteria before P02 — engine lifecycle and analysis. No public deployment.
