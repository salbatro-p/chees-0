# P06 — actual verification evidence
Date: 2026-12-18. Official parent P05: `8d6e22b4f013550bd646657d61bec73d0e3feba2`.

## Measured scope
- 26 units: 14 endgames, 6 opening plan trainers, 6 scenarios (2 exact proof and 4 real Stockfish sparring positions).
- 16 deterministic finite certificates, 100 nonterminal certificate nodes, 32 accepted root alternatives in total, 11 nodes with multiple legal defense replies, 786 internally expanded search states. Every certified player alternative and all legal defender branches checked by the proof tests.
- 12 legal book branches meet the explicitly stated plan criteria; an out-of-book legal alternative was played through to a successful criterion result in unit tests.
- 88 unit tests total (78 prior + 10 P06). Seven P06 Chromium cases, 20 category/live viewport combinations at 360/390/768/1366/1920 px, no page errors. Includes stale-tab CAS conflict, keyboard promotion, actual local Worker, missing-worker recovery, legal position replay, promotion cancellation, persistence and unchanged ordinary game.
- Four real UCI integration conversions with the pinned engine generating fixture moves for both sides: S03 13/25, S04 22/35, S05 4/20, S06 39/40 learner moves; all actually checkmated. Initial S06 25-move attempt failed, retained below; changed the limit to 40 and reran. No claim that every human or optimal line succeeds in these budgets.

## Raw artifacts
- [Proof generation](proof-generation.json), [P06 tests](unit-p06.txt), [complete check](check-output.txt), [real scenario logs](real-scenarios.json), [initial S06 limit failure](initial-s06-limit-failure.txt), [Chromium report](browser-lab.json), [QA overlay](QA_STATUS.csv).
- [Desktop catalog](catalog-1366.png), [mobile catalog](catalog-390.png), [endgame desktop](endgame-1366.png), [endgame mobile](endgame-390.png), [opening tree](opening-tree-1366.png), [out-of-book training](opening-deviation-1366.png), [real engine scenario](scenario-1366.png).
- All prior browser regressions passed locally: [P01 6/6](regression-p01.json), [P02 8/8](regression-p02.json), [P03 9/9](regression-p03.json), [P04 14/14](regression-p04.json), [P05 5/5 case groups and 45 viewport/theme combinations](regression-p05.json). Prior P01–P05 evidence remains unchanged. [Dependency audit](dependency-audit.json). [Engineering report (Arabic)](../../docs/engineering/p06/README_AR.md).

The candidate is machine-verified, not independently coach-approved. Opening criteria are educational surrogates; off-book reply policy is deliberately limited, not strong-engine analysis. Real engine tests are automated fixtures, not human study data. The legal rule engine is shared; all lab training data is local and distinct from academy mastery and ordinary-game records. Viewport/touch emulations are not physical-device verification. No public deployment or engine redistributable files included.
