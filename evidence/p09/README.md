# P09 verification — private arena reference candidate

Executed against the restored P08 source baseline plus P09 changes on Node 24.24.0, single Linux process, SQLite WAL, local Chromium, temporary synthetic accounts. These images are actual Playwright captures; lossless WebP conversion was pixel-verified.

| Evidence | Scope |
|---|---|
| [server-tests.txt](server-tests.txt) | 10 passing test groups: authentication/invite, forged fields, revisions, replay, clocks/flag, rating isolation, castling/en passant/promotion, claims, report/review/appeal, cancellation, durable restart, HTTP API isolation |
| [browser-results.json](browser-results.json) | Two independent browser contexts, four legal synchronized plies, disconnect/relogin while clock runs, drawn match, report/appeal, zero unexpected browser errors; responsive widths 360/390/768/1366/1920, no horizontal overflow, both clocks visible at 1366×768 |
| [load-results.json](load-results.json) | 12 simultaneous private matches / 24 credentials / 96 HTTP requests incl. real checkmate and one rating per completed match. Local latency only; not internet/SLO capacity evidence. |
| [login-1366.webp](login-1366.webp) | Actual arena entrance |
| [arena-1366.webp](arena-1366.webp) | Actual desktop game |
| [arena-390.webp](arena-390.webp) | Actual mobile-width game, black seat |
| [reconnect-1366.webp](reconnect-1366.webp) | Actual offline/reconnect state |
| [result-1366.webp](result-1366.webp) | Actual completed competitive match |
| [regression-summary.txt](regression-summary.txt) | P00–P08 local regression checks and P09 production build |
| [QA_STATUS.csv](QA_STATUS.csv) | Local candidate-specific acceptance; external gates open |

Reproduce: `npm run check`, `npm run test:online:browser`, `npm run test:online:load`.
No public server, real account, real network latency, external cheating prevention, independent moderation or store device certification is asserted.
