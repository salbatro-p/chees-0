# CHECKMATE ATELIER — Chess Learning & Simulation

Official private repository for an original chess education and gameplay project. Working title; no production release.

## Official development baseline

- [Master production blueprint (Arabic)](docs/blueprint/01_MASTER_BLUEPRINT_AR.md)
- [Blueprint index](docs/blueprint/README.md)
- [P00 engineering foundation](docs/engineering/p00/README_AR.md)
- [P00 tested evidence](evidence/p00/README.md)
- [Implementation directive](docs/blueprint/05_CODEX_MASTER_DIRECTIVE_AR.md)
- [Production QA acceptance matrix](docs/blueprint/04_QA_ACCEPTANCE_MATRIX.csv)

## Run the engineering spike

Prerequisites: Node.js 24, npm, Python 3.12 (or compatible).

```sh
npm ci --ignore-scripts
npm run check
npm run dev
```

Open the loopback URL printed by Vite. P00 validates the architecture with a small legal-move board, not a complete chess game. Engine probes are opt-in and require a separately installed Stockfish.js; no engine distributed. See [P00 instructions](docs/engineering/p00/README_AR.md).

## Next phase

P01 — full rules and board vertical slice. P00 evidence does not replace production QA, final art, real mobile-device tests or scientific learning validation. No public deployment.
