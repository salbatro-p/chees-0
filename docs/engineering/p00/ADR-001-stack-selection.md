# ADR-001 — Web-first, 2D-first, local-first architecture
**Status:** accepted for P01 engineering; conditional for engine distribution and later PVP.
**Date:** 2026-12-18. **Baseline:** blueprint v1.0.

## السياق والتوصية
نحتاج تجربة شطرنج واضحة على الحاسوب والهاتف، من دون جعل الرسم ثلاثي الأبعاد أو الشبكة عائقاً أمام صحة المنطق. الأولوية: قواعد موثقة، فصل الحكم عن UI وAI، حفظ محلي، تحليل غير متزامن، وإمكانية اختبار كل طبقة مستقلة. لن نستخدم محركاً رسوميّاً ثقيلًا لمجرد إضفاء اسم AAA.

| بديل | مزايا | تكاليف/عدم يقين | قرار P00 |
|---|---|---|---|
| TypeScript + React + Vite، DOM grid، chess.js | مسار مشترك للويب؛ types وعزل منطق، keyboard/RTL، Worker | أداء متعدد الأجهزة يحتاج تحقق، إدارة offline وnative packaging لاحقة | مختار |
| Godot / native game engine | أدوات 3D وanimation قوية | تكلفة web/mobile deployment، accessibility/RTL وUCI/native integration تحتاج عمل، غير ضروري للرقعة | احتفظ به كخيار إذا أثبتت P10 ضرورة |
| Native desktop/mobile منفصل | إمكانات النظام، تحكم محلي في المحرك | مضاعفة مسارات UI والإتاحة والمنهج | لا الآن |
| محرك قوانين مكتوب من الصفر | تحكم كامل | خطر أخطاء القواعد والتكرار والنتائج، كلفة QA | رفض في P01؛ نعزل مكتبة مرخصة ونضيف طبقة adjudication |
| محرك قوي على الخادم فقط | إدارة موارد مركزية | شبكة وخصوصية وتكاليف وتأخير، يفشل offline | بديل عند الحاجة opt-in، لا شرط للعب المحلي |

## الأدلة الفعلية
- Node 24.24.0 / TypeScript 5.9.3 / React 19.3.1 / Vite 8.4.4 / chess.js 1.4.0؛ إصدارات مثبتة في package-lock.
- بناء واجهة React ناجح. رقعة DOM قابلة للنقر؛ canonical perft أولي وKiwipete اتفقا مع مراجع مستقلة. 11 اختباراً صغيراً مرّ، مع حالات legal/illegal وrevision وpromotion.
- Browser smoke بمقاسات 1366،768،390،360 تحت Chromium headless Linux؛ لا overflow في الحالات المختبرة، وليس شهادة أداء أو اختبار جهاز فعلي.
- Stockfish.js Lite Single 19.0.2: UCI مع process Node وWorker حقيقي منفصل، مع go nodes وstop/drain. الملفان الوزنان مذكوران في evidence؛ تمييز الحجم المصغّر عن Full.
- npm audit لم يسجل ثغرات معروفة في لحظة الاختبار، لا ضمان أمن مستقبلي.
- الأدلة في [evidence/p00](../../../evidence/p00/README.md). أرقام benchmark مصممة للجدوى، لا release thresholds.

## قواعد القرار
1. DOM board هو مسار 2D الأساسي؛ renderer لا يقرر النقلات. إن كشف profiling مشكلة نختبر Canvas لا نغير architecture دون ADR.
2. chess.js behind adapter؛ لا نعتمد `isGameOver()` وحده للحكم الرسمي (فرق claim والـautomatic، dead positions والراية).
3. Local-first؛ IndexedDB خلف storage adapter عند P01/P08. لا حساب/Backend في P00.
4. Stockfish Worker بالـUCI مرشح P02 فقط، لا binary في repo ولا تحميله افتراضياً. قرار التوزيع لاحق بعد provenance/GPL والمراجعة القانونية/ميزانية memory. لا نستخدم ملفات فن أو واجهة من منتج منشئ المحرك.
5. Engine results مجرد اقتراح: legal check ثم revision/epoch token. لا محرك يحرك القطعة مباشرة.
6. React UI يقدم حالة محسوبة، theme tokens وفصل UX؛ رسومات القطع النهائية في P05 وليست Unicode المعاينة.
7. لا بد من ترقية dependencies بشكل مدروس، audit، lock integrity وCI. لا ترقية major بلا اختبارات.

## مصادر التحقق
- مكتبة chess.js وBSD-2-Clause: https://github.com/jhlywa/chess.js/tree/v1.4.0 ، https://jhlywa.github.io/chess.js/
- Vite، متطلبات runtime: https://vite.dev/guide/
- Web Workers messaging: https://developer.mozilla.org/en-US/docs/Web/API/Worker/postMessage
- Stockfish.js v19.0.2: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2
- Stockfish license: https://github.com/official-stockfish/Stockfish
- Canonical perft cross-check: https://www.chessprogramming.org/Perft_Results و https://github.com/Timmoth/grandchesstree/blob/main/Perft-Checker/data/perft-canonical-deep.epd
- القواعد: https://handbook.fide.com/chapter/e012023

## شروط إعادة النظر
- أجهزة فعلية تفشل في ميزانية input/frame أو الذاكرة، أو عدم قدرة Web Worker على العمل بشكل آمن عبر المتصفحات المستهدفة.
- عدم جدوى حل إتاحة/RTL، أو عدم توافق الترخيص/الميزانية/متطلبات المتجر.
- حاجة 3D مدعومة بنتائج usability لا بالتفضيل البصري فقط.
