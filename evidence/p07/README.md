# P07 — independently measured progress candidate, verification record
Date: 2026-12-18. Official parent P06: `e67be26dd4e0241fc23b3a271d55d7e1fac53554`.

- 80 unique machine-verified assessment items: 5 forms ×16; generation reproduced byte-identically. Exact static fingerprint exclusions tested against P03/P04 and P06 fixed/proof/opening positions. Structural slot balance, not psychometric equivalence.
- 97 automated unit tests passed (88 preceding + 9 P07). Blueprint/art validation and both builds passed. A subsequent visual-only prompt placement revision passed TypeScript and Vite build again. The final build passed seven Chromium case groups and ten viewport combinations (360/390/768/1366/1920 px, dashboard and actual board), no page errors.
- Browser cases drove board selections, exact scoring, skipped items, artificial clock advance (not actual 4-week elapsed), consent, active time checkpoint/reload, pause/resume, stale tab write rejection, withdrawal and isolated deletion. The CLI was actually executed for allocation, analysis, usability and power on synthetic/empty input; no participants or outcomes represented.
- Screenshots are from Chromium executing the real built app, losslessly re-encoded as WebP, decoded pixels compared against PNG captures; see [hashes and dimensions](screenshots.json). The comparison screenshot depicts a synthetic 8/16 to 12/16 test fixture, not player evidence or an efficacy claim.

[Complete check](check-output.txt) · [Generation](form-generation.txt) · [Deterministic regeneration](form-reproducibility.txt) · [Browser report](browser-study.json) · [Synthetic CLI](cli-synthetic.json) · [QA overlay](QA_STATUS.csv)

[Desktop dashboard](dashboard-1366.webp) · [Mobile dashboard](dashboard-390.webp) · [Desktop assessment](assessment-1366.webp) · [Mobile assessment](assessment-390.webp) · [Baseline completion](baseline-1366.webp) · [Synthetic comparison](comparison-1366.webp)

No human trial, psychometric validation, physical-device validation or production release. See [engineering report](../../docs/engineering/p07/README_AR.md) and [pilot protocol](../../docs/engineering/p07/PILOT_PROTOCOL.md).

## Regressions
Executed P01–P06 application browser suites locally after the functional P07 changes: [P01](regression-p01.json), [P02](regression-p02.json), [P03](regression-p03.json), [P04](regression-p04.json), [P05](regression-p05.json), [P06](regression-p06.json), all exit 0. P07-specific mobile prompt placement then revalidated on the final build; full clean CI configured to repeat all suites.
