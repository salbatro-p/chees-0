# P05 verification record — 2026-12-18

Actual candidate build based on P04 `644e47df8df7703b7c013e7dd223e9c464c7f5e8`.
See [Arabic engineering report](../../docs/engineering/p05/README_AR.md) and
[scope-specific QA overlay](QA_STATUS.csv). This is not a final AAA or accessibility certification.

## Executed checks

| Check | Observed result |
| --- | --- |
| npm run check | 78/78 unit tests, blueprint and art validation, production build |
| Art catalog | 48 original SVGs, 10 original WAVs; two separately licensed Arabic fonts |
| Asset reproducibility | SHA-256 validation and identical regenerated originals |
| Chromium 143 | 5 appearance scenarios passed; 45 route/theme/viewport combinations, no horizontal overflow or page errors |
| Raster coverage | 48 SVGs × 4 sizes (32, 64, 128, 256): 192 decoded canvas checks; not separately shipped PNG assets |
| Selected text/coordinate contrasts | 20 samples, at least 4.5:1 |
| Regression | P01 6/6, P02 8/8 with real worker, P03 9/9, P04 14/14 |
| npm audit | 0 reported vulnerabilities in the audit at check time |
| Production JS | 309.76 kB (98.26 kB gzip), not total network load |
| Idle frame intervals | local headless p95 16.7 ms, 120 intervals |
| Click to frame after durable move | local headless p95 43.1 ms, 12 legal moves |

## Raw records

- [Check output](check-output.txt), [asset validation](asset-validation.json), [raster checks](raster-validation.json), [dependency audit](dependency-audit.json)
- [Appearance browser results and raw timings](browser-appearance.json)
- [P01](regression-p01.json), [P02](regression-p02.json), [P03](regression-p03.json), [P04](regression-p04.json)
- [Source hashes](source-manifest.json)

## Actual browser captures

[Piece gallery](piece-gallery.png), [desktop play](play-1366.png), [mobile play](play-390.png), [mobile exercise](exercise-390.png), [desktop review](review-1366.png), [appearance settings](settings-1366.png).

## Interpretation

The measurements are from a local Linux headless browser, including emulated touch/viewport sizes, not physical phone tests or sustained GPU benchmarking. Automatic raster/contrast checks do not replace independent human silhouette, accessibility and usability review. Only current implemented routes are covered. Future screens, broader original illustration/icon sets, language expansion, and release legal sign-off remain open. The four themes, motion and sound defaults, and vector rather than duplicate raster masters are P05 design decisions. No engine binaries are committed.
