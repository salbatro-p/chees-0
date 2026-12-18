# P04 — Review Studio engineering evidence (2026-12-18)

The P04 candidate is a functioning local review and notebook, not final AAA art or an expert-approved curriculum. Official P03 source tree is the baseline; previous QA overlays remain historical and unmodified.

| Check | Observed result | Evidence |
|---|---:|---|
| TypeScript, full automated tests, blueprint validator and builds without optional engine | 77/77 tests, 11 new | [raw output](check-output.txt) |
| Original transfer data | 24 exact-goal candidates, byte-identical regeneration, deterministic answers, disjoint board symmetry from P03 | [generator](../../packages/chess-review/scripts/generate-transfer.ts), test output |
| Real Stockfish 19 Lite (external package), Node UCI | 112 searches, 24 composed positions plus 11 plies across 2 legally completed short games | [actual raw report](real-review.json) |
| Chromium studio & notebook | 14/14, 0 page errors | [browser report](browser-review.json) |
| Chromium P01 regression | 6/6, 0 page errors | [regression](regression-p01.json) |
| Chromium P02 worker regression | 8/8, 0 page errors | [regression](regression-p02.json) |
| Chromium P03 regression, no engine installed | 9/9, 0 page errors/engine requests | [regression](regression-p03.json) |
| npm audit snapshot | 0 reported vulnerabilities | [raw audit](dependency-audit.json) |
| Production initial JS chunk (uncompressed/gzip) | 305.51 kB / 96.68 kB, versus previous P03 473.29 / 121.49 | build log; P03 historical build log |

14 new browser scenarios include self-review before any worker request, actual legal PV navigation, alternative evaluation, durable recall and one-shot new-position exposure, simulated due day & transfer reload, game replacement, export, multi-tab stale conflict recovery, imported finished-game reply proof, cancel/navigation, explicit promotion, missing engine fallback, 360/390/768/1920 viewport checks. 1366 desktop used for primary flow. Device dimensions are browser emulation, no physical-phone guarantee. Previous browser tests were rerun on the new code; no prior evidence overwritten.

Actual browser screenshots, not concept art:
- [Self-review desktop](self-review-1366.png)
- [Review studio desktop](review-1366.png)
- [Review studio mobile](review-390.png)
- [Persistent notebook desktop](notebook-1366.png)

## Scope and limits
- Search all game decisions in bounded 120-ply preview batches. Deeper critical review in 12-position batches or one selected position. Same-root played move evaluation, not an independent post-move-root score; CP and mate are separated and uncertainty preserved.
- Exact-goal proofs accept every legal mate-in-one or move preventing opponent mate-in-one; these are tactical board objectives, not strategic guarantees. C02 engine-only card merits manual comparison, no automatically scored recall or transfer. Two synthetic goal types are not full coaching coverage.
- Transfer corpus is composed, legal locally, not proof of historical reachability, broad semantic independence, educational progress or secure examination. P03 mastery is unchanged. Raw engine test covers a finite sample, exact legal answers and 2 completed short games, not a human tournament corpus.
- Notebook source is verified prefix and original played move, not full independent game archive. Local device clock, non-cryptographic corruption hash and local browser storage are not remotely trustworthy. No external engine files checked in. No new npm dependencies.
- P04 QA-034 and QA-035 remain partial: external expert review specifically not done (100 blind samples target), no claims of real learning acceleration. P01–P03 unresolved rules/engine/curriculum release gates remain. P05 original pieces, assets, audio, accessibility, actual devices and visual polish are future production work.

See [P04 implementation and decisions](../../docs/engineering/p04/README_AR.md), [QA overlay](QA_STATUS.csv), [source manifest](source-manifest.json). CI configured for both new and previous checks.
