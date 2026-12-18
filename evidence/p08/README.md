# P08 — reliability and distribution foundation candidate
Official parent P07: 029b9f283ee2d686c29355c562661726e26b79cc (2026-12-18).

## Verification
- 101 application/domain tests (97 previous + 4 P08) and two real SQLite/HTTP tests passed, plus blueprint, licensed P05 art, original P08 app-icon registry and builds. Additional final typecheck/build after journal digest, UI conflict comparison and restore safety fixes.
- Eight final Chromium case groups, five viewport resolutions (360,390,768,1366,1920), zero page errors. Synthetic fixtures exercise the actual built app and actual reference API; two independent contexts simulated two devices, not physical phones. Actual offline reload after service worker installation, blocked uncached API probe, legal move and local backup. Actual interrupted second-store write via injected QuotaExceededError; journal still present, next page replayed target exactly without loss. No automatic merge of divergent records. Stale-tab/preview conflicts explicitly rejected.
- Actual SQLite file restart test, token isolation, duplicate request/revision handling, stale deletion denial, concurrent HTTP puts (one accepted/one rejected), account revocation. Uses opaque encrypted payload; no study data synced. Tests never use real participant data.
- Original icon source and raster outputs, manifest and versioned static shell; shell-budget.json records actual build. Engine binaries and private records excluded from shell. The runtime assets are small; no store builds, upload or public hosting.
- Regressions P01–P07 application browser suites passed after functional P08 integration; final visual/safety changes independently rebuilt and rerun through P08. CI repeats all suites from exact commit.

[Complete check](check-output.txt) · [Browser report](browser-sync.json) · [Shell budget](shell-budget.json) · [Source manifest](source-manifest.json) · [QA overlay](QA_STATUS.csv)
[P01](regression-p01.json) · [P02](regression-p02.json) · [P03](regression-p03.json) · [P04](regression-p04.json) · [P05](regression-p05.json) · [P06](regression-p06.json) · [P07](regression-p07.json)

[Data center desktop](data-1366.webp) · [Mobile](data-390.webp) · [Conflict comparison (synthetic data)](conflict-390.webp) · [Screenshot checksums/dimensions](screenshots.json)

Scope: local engineering candidate, not security certification or production sync service. The reference server is loopback only. Physical device testing, cross-browser, security and operations approval, app store platform packages and human learning pilot remain open. No assertion of AAA completion.

Browser performance regression sample: P05 suite on P08 functional build reported p95 input 44.8 ms from twelve moves in headless Chromium; not a physical-device benchmark or controlled causal comparison. See regression-p05.json.
