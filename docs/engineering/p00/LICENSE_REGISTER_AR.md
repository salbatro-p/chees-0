# P00 License & Provenance Register
حالة الحقوق: استخدام داخلي وتجارب موثقة فقط. اسم CHECKMATE ATELIER مؤقت ولم يُفحص كعلامة. المستودع خاص؛ لم نمنح ترخيصاً عاماً لكود المشروع الأصلي لأن هذا قرار مالكه. لا يوجد LICENSE للمشروع الأصلي عن قصد، وليس معنى ذلك أن تبعياته بلا تراخيص.

| Dependency / asset | Version | Declared license | الاستعمال والحالة |
|---|---|---|---|
| chess.js | 1.4.0 | BSD-2-Clause | قواعد spike؛ retain notices، راجع library gaps |
| React | 19.3.1 | MIT | UI spike؛ retain notices |
| React DOM | 19.3.1 | MIT | UI runtime؛ retain notices |
| scheduler | 0.28.0 | MIT | React DOM transitive runtime؛ notice |
| Vite | 8.4.4 | MIT | dev/build only |
| TypeScript | 5.9.3 | Apache-2.0 | dev typecheck |
| Playwright | 1.62.1 | Apache-2.0 | dev/test only |
| Stockfish.js | 19.0.2 Lite Single | GPL-3.0 package metadata | externally installed, local probes; **not shipped** |
| @sparticuz/chromium | 158.0.1 | MIT package; Chromium bundled upstream notices separate | transient local test browser; **not shipped** |
| Unicode chess glyphs + system fallback fonts | environment | system font provenance not release approved | temporary render only; do not extract font files or copy into assets |
| CSS, UI concept, code, docs | original project | owner decision pending | internal repository |
| opponent/model/corpus | none included | unknown pending selection | do not ingest Maia/data until exact repository/model and rights reviewed |

Runtime notices are copied from the installed packages without modification under [third-party-notices](third-party-notices/). Dev/transitive package license fields recorded in package-lock; confirm exact runtime-bundle contents and complete notices before external distribution.
- chess.js source & BSD notice: https://github.com/jhlywa/chess.js/tree/v1.4.0
- React source: https://github.com/facebook/react
- Engine source/release: https://github.com/nmrugg/stockfish.js/tree/v19.0.2 and https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2
- Upstream Stockfish: https://github.com/official-stockfish/Stockfish and copy terms. The engine distributor must fulfill GPLv3 corresponding-source and notice obligations; validate exact version, build scripts, networks, patches and redistribution mechanism, and review architecture legally before shipping. Isolating via UCI/Worker is an engineering approach, **not** a legal conclusion about combined work.
- Engine JS and WASM SHA-256 in evidence; source release reference and npm pin. No engine files/meshes/fonts/third-party images copied to repo. Existing Blueprint sample positions and generated learning plan are designs, not third-party puzzle datasets.
- Use only original artwork or separately cleared licenses. Real players' portraits, game commentary and proprietary assets absent. If later using public chess game data, document exact license, terms, provenance, privacy, permitted derivative use, and held-out split. No scraping private or paid material.

## Release gate
BLOCKED for external product distribution until: explicit project license/ownership decision, complete notices and SBOM from actual bundle, legal review of exact engine/corresponding-source compliance if shipping, asset and data provenance approval, trademark check. P00 internal spike does not imply permission to distribute. This register is not legal advice.
