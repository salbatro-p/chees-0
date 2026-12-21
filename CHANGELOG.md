# Change log

## P10 — Original optional 3D local board

- Added six generated GLB pieces, porcelain and basalt PBR materials, a fixed projection, and soft contact shadows.
- Added an opt-in WebGL2 layer to the local game with the same square buttons, keyboard, clock, promotion and persistence. The 2D board covers loading, reduced device capability and WebGL failures.
- Added browser verification for input parity, flipped touch play, live WebGL loss, slow and missing models, and offline reload. Added geometry checks and verified screenshots and results.

## P09 — Private online arena candidate (2026-12-21)

- Dedicated authoritative Node/SQLite loopback server; authenticated invitation matches, event replay, deadline adjudication, idempotent operations and stale revision rejection.
- Isolated original 2D arena UI, responsive two-player board, server-driven clocks, reconnect, promotion/draw/resignation, private match history.
- Experimental competitive human-seat rating ledger; casual games separated. Report, operator review and one appeal, with audit trail; no automated sanctions.
- Actual two-context browser test, 10 server tests, small 12-pair HTTP load test, screenshots and explicit production gates. No public service/store release.


## P06 Practice Lab candidate — 2026-12-18
- Added 14 playable endgames, six branching opening plan trainers, two bounded tactical scenarios and four real optional UCI engine conversion scenarios.
- Added reproducible adversarial goal certificates, all legal defender branches, off-book legal continuation with explicit limited policy, and SAN-synchronized opening previews.
- Added separate local CAS persistence, training goal feedback and replay, accessible promotion cancellation and strict legal UCI validation; preserve previous ordinary games and academy mastery.
- Added 10 unit tests, seven actual browser case groups, 20 responsive checks, real UCI self-play conversion fixtures and CI gates. Independent coach/content and real-player evaluation remain open.

## P05 Ember & Ivory original 2D presentation candidate — 2026-12-18
- Replaced placeholder glyphs in play, learning, review, notebook and promotion choices with 48 original editable SVG pieces, four distinct appearance sets, deterministic original geometry/palettes, and 10 synthesized non-musical UI cues with checksum registry.
- Integrated local Noto Sans Arabic WOFF2 regular/bold with distribution license, optional sound/volume, persistent themes and motion preferences, non-blocking committed-move motion, check badges and keyboard promotion improvements.
- Added reproducible artwork validation and actual Chromium 45-case appearance matrix, 192 raster checks and measured desktop sampling; revalidated earlier modes. External usability, full accessibility and real-device release gates remain.

## P04 Review Studio & personal error notebook candidate — 2026-12-18
- Added finished-game self-review before engine reveal, full legal history replay, bounded 120-ply preview batches, critical refinement with 3 MultiPV lines, same-root mover-perspective comparison, cancellation and legal arrow/branch navigation.
- Added exact all-alternative mate/avoid-mate objective proofs, durable CAS error cards with game/ply provenance and spaced recall; separate deterministic original 24-item bank for one-shot new-position tests without crediting P03 mastery.
- Added on-demand application route chunks and real UCI/browser verification, including optional-engine failure, explicit promotion and stale tab recovery. Independent coach review and final art remain open.

## P03 adaptive academy candidate — 2026-12-18
- Integrated an Arabic academy using the production legal board, 63-skill graph with 7 active foundations, 133 original machine-verified candidate items and explicit answer proofs.
- Added deterministic event-sourced independent evidence, adaptive advisory time budgets, spaced review, hint-before-reveal persistence, explicit assessment separation, local CAS and JSON export.
- Added new mechanical, engine cross-check, stress and real browser tests; preserved earlier gameplay and engine regression checks. Independent coaching, content breadth, transfer validity and release art remain open.

## P02 match simulation and analysis candidate — 2026-12-18
- Implemented pinned Stockfish 19 Lite Single local opt-in worker, serialized UCI lifecycle, generation cancellation/restart, legal bestmove/PV and history validation.
- Added persisted fixed opponent color/profile/style/seed, engine-side source enforcement, automated turns, profile-based bounded seeded selection, and three-PV analysis with score perspective and SAN.
- Added real engine tests, 1000 bounded stress trajectories, initial engine-relative calibration baseline and actual browser validation; no Elo or human-likeness claim.
- No engine binaries redistributed; P01 and P02 formal release gates remain open.

## P01 local gameplay candidate — 2026-12-18
- Added rules adapter, deterministic event reducer, Fischer clock, legal move/claim enforcement, result provenance, bounded dead-position and cooperative-mate proof.
- Added transactional local IndexedDB storage, bounded mainline PGN import/export, FEN setup, versioned replay and JSON export.
- Added responsive Arabic RTL production candidate, local two-player board, three themes, keyboard/touch interaction, explicit promotions and clock UI.
- Preserved P00 spike and evidence; new automated and browser tests, QA overlay, raw evidence and source manifest. Full gate remains open for expert adjudication, corpus/device/accessibility review; no AI opponent, final art or public deployment.

## P00 foundation — 2026-12-18
- Established a strict TypeScript/React/Vite engineering spike on the official baseline.
- Validated chess.js move legality and canonical perft subset, browser board interactions, and externally installed Stockfish.js through Node WASM process and real dedicated Web Worker.
- Added tests, reproducible lockfile, CI workflow, engineering ADR, rules contract, architecture, privacy and licensing register, P01 plan, raw evidence and screenshots.
- Production QA remains NOT_RUN until the corresponding production stage has been implemented and verified. No engine binaries, user accounts, final artwork, or public deployment.

## Blueprint v1.0 — 2026-12-18
- Official production design, 63-skill DAG, 61 planned QA criteria, art/UX specs, implementation directive and static UI concept.
