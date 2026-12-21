# P10 verification

P10 was built from P09 commit `965198474f1720d747554d03654ebb5818458bc2`. Browser evidence comes from the built app in Chromium on Linux with software WebGL2, touch emulation and temporary synthetic local games. The images are Playwright screenshots converted losslessly to WebP.

| Evidence | Observed scope |
|---|---|
| [Browser results](browser-results.json) | Square-center and accessible-label parity; keyboard selection; castling; flipped touch; continued clock and underpromotion after real WebGL context loss; low-resource, unsupported, missing and delayed model paths; offline reload |
| [3D desktop](play-3d-1366.webp) · [2D desktop](play-2d-1366.webp) | Same position and controls in the two presentation modes |
| [3D castling](castling-3d-1366.webp) · [3D mobile](play-3d-390.webp) | Legal castling and a flipped board after a real touch move |
| [Model generation](model-build.txt) · [glTF validation](model-validation.json) | Six generated GLBs, geometry bounds, asset sizes and SHA-256 digests, independent validator diagnostics |
| [Regression summary](regression-summary.txt) · [QA overlay](QA_STATUS.csv) | Local build and acceptance gates |

Reproduce with `npm run check`, then `npm run test:3d:browser` with Chromium installed. Run `npm run generate:3d` to regenerate the model checksums. Software-rendered timings describe this host. Physical device performance, cross-browser mobile coverage and independent user readability remain open.
