# P01 — Rules & Board Vertical Slice Implementation Plan
إذن المرحلة التالية: بعد اعتماد P00 يبدأ P01، من دون القفز إلى AI الخصوم أو رسوم 3D. ابدأ من main الرسمي والتحقق من evidence؛ لا تعتبر code spike منتجاً جاهزاً.
## Work packages (ترتيب التبعيات)
| ID | العمل | معيار إغلاق |
|---|---|---|
| P01-A | Rules Core interface and test fixtures | chess.js adapter behind contract؛ canonical perft including Kiwipete d4 + additional reference positions، all special moves، property history |
| P01-B | GameSession/reducer | state machine + monotonic revision، turn/terminal/idempotency؛ result provenance؛ full rule semantics and explicit claim |
| P01-C | Game clock | injected fake monotonic clock, Fischer increment, timeout precedence, pause/resume policy, tests on boundary and possible mate |
| P01-D | Persistence & notation | PGN import/export، FEN validation، event replay، storage adapter، atomic save/recovery & migrations |
| P01-E | 2D board production slice | touch/click/keyboard، promotion modal، check/last move، responsive RTL، no placeholder confusion، same GameSession |
| P01-F | End-to-end acceptance | desktop/mobile actual + Chromium/Firefox/Safari where available؛ keyboard / SR review؛ all QA P01 evidence، raw logs، no unresolved P0/P1 |

### Explicit blockers before phase sign-off
- distinction claimable vs automatic draw، repetition position identity including legal en passant/castling؛ checkmate precedence.
- dead position and flag-fall semantics: documented support and adversarial reviewed fixtures؛ do not claim full FIDE compatibility on incomplete detection.
- No direct access by AI/UI to mutable Chess instance, illegal moves rejected without clock/history mutation, snapshots survive crash reload.
- Real-device responsiveness, touch and keyboard tested separately; P00 desktop viewport emulation is not certification.
- Update relevant QA rows with new evidence and actual PASS/FAIL only after production code. Keep P02+ statuses NOT_RUN.

### First sprint/definition of ready
1. Read RULES_CONTRACT_AR.md, ADR-001, ARCHITECTURE_AR.md; confirm naming/ports and ruleset.
2. Write tests from independent reference corpus before features. Reproduce npm run check as baseline.
3. Implement production Rules Core, then GameSession and clock as domain modules.
4. Migrate only verified board renderer patterns from spike. Keep P00 evidence snapshot historical.
5. Add tests and validate locally before committing. Report tests actually run, CI status, blockers, commands, screenshots, no source of secrets.
No exact duration promised. No AI opponent, external deployment, account data, or paid art purchase in this phase.
