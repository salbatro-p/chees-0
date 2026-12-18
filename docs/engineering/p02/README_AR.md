# P02 — Match Simulator & Analysis Engine — 2026-12-18

**الحالة:** مرشح هندسي فعلي للعب ضد Stockfish والتحليل المحلي، لا إصدار AAA نهائي ولا اعتماد Elo. P01 gate السابقة ما زالت مفتوحة؛ لا تُغيّر أدلة P00/P01 وتبقى مراجعة التحكيم العام والأجهزة وقارئ الشاشة شروطاً قبل الإصدار.

## 1. المعمارية
| طبقة | العقد |
|---|---|
| `packages/chess-domain/src/opponent.ts` | وصف ثابت للمباراة: نسخة policy، لون الإنسان، profile، style، seed uint32. يعاد من السجل؛ P01 records بلا opponent تبقى متوافقة. |
| `game.ts` | مصدر الحقيقة الوحيد. يقبل move/claim من actor/source الصحيحين؛ لا تعديل مخفي للإعدادات بعد الإنشاء. التحكيم والساعة من P01. |
| `packages/chess-ai/src/session.ts` | UCI حصري، handshake وready مع تحقق هوية، ucinewgame، Clear Hash، MultiPV، go nodes، deadlines، reject malformed bestmove. لا طلبان متزامنان. |
| `parser.ts` | UCI info، CP/mate منفصلان، exact/lower/upper، قلب المنظور والحد عند الأسود؛ حفظ آخر frame كامل ثم replay قانوني للمسارات المختارة لا لكل info frame. |
| `policy.ts` | اختيار مرشح من خطوط قانونية متجانسة العمق والتقييم؛ لا استدلال على Elo أو تشابه بشري. |
| `apps/web/src/engine.ts` | Web Worker same-origin، WASM Lite Single؛ لا نقل بيانات للمحرك عبر الشبكة ولا قناة server inference. |
| `apps/web/src/main.tsx` | واجهة إنشاء خصم وإعدادات ثابتة، بدء تلقائي لدور المحرك، منع تحريك لونه، إشعار حساب/فشل/إعادة محاولة، تحليل منفصل 3 مسارات. |

الدورة: immutable snapshot (gameId, revision, FEN, initialFen, UCI history, legal moves) → replay check → UCI position مع التاريخ → البحث → bestmove + frame → legal validation → policy → match snapshot الحالي → P01 reducer → IndexedDB CAS → UI.

الإلغاء: normal completion drains bestmove قبل reuse. عند إلغاء/مهلة/تعطل، يُرسل stop ثم تُنهى worker/process generation بالكامل؛ لا إعادة استخدام generation ملغاة، ولا fallback عشوائي. بدء جديد عبر handshake؛ إذا تغير gameId/revision/FEN لا commit. حد search 1..500000 nodes و1..4 MultiPV، deadline 15s افتراضي (قابل للتحقق للاختبارات). ليس ضمان زمن فعلي على هاتف. التحليل الملغى أو الوضعية المعدلة لا يظهر نتائجهما.

## 2. مستويات البحث وسياسة المحاكاة
| الملف | Nodes request | MultiPV | حد فارق تقدير CP (عن الأول) |
|---|---:|---:|---:|
| explore | 1,200 | 4 | 110 |
| balanced | 6,000 | 4 | 45 |
| challenge | 20,000 | 3 | 0؛ bestmove فقط |

حد CP هنا تقدير المحرك الداخلي وليس مقياس احتمال الفوز أو خطأ تربوياً مثبتاً. الاختيار deterministic باستخدام seed+ply من المرشحين exact same-depth، عندما rank 1 يوافق bestmove؛ يختار أفضل نقلة عند غياب بيانات كافية، أو وجود mate في أفضل تقييم. نمط initiative يضاعف وزن أول نقلة تحقق أخذ/كش ثلاث مرات داخل المرشحين المقاربين فقط؛ ليس نمط لاعب بشري. Challenge لا يطبّق الاختيار الأسلوبي. ميزانية nodes هي طلب UCI وليست عدداً صارماً مقاساً لكل عملية؛ يمكن تجاوزها قليلاً وفق المحرك.

- ثلاث مستويات بحث تجريبية؛ لا إعطاء Elo أو تغييره أثناء المباراة. لا إعادة صياغة نتائج التقييم إلى نسب فوز.
- الخصم يطالب آلياً بالتعادل الحالي المتاح وفق P01 عند دوره؛ لا prospective bot claims، لا عرض أو قبول اتفاق ضد bot في المرحلة الحالية. يمكن الإنسان المطالبة في دوره أو الاستسلام. الحالات غير المثبتة في P01 تظل تحكيماً محلياً معلناً.
- اللاعب يختار اللون قبل المباراة؛ يبدأ المحرك تلقائياً إن كان الأبيض. الزمن ضمن خيارات P01؛ عند pause/reload يُلغى البحث ويستعاد آخر سجل ثابت، يُعاد تشغيله عند استئناف الدور. إذا لم يتوفر المحرك أو تعطل تظهر رسالة، ولا نقلة مختلقة. في الوقت المحدد تستمر الساعة عند فشل البحث حتى pause صريحة؛ ليس نظام بطولة.
- لا تحليل أثناء مواجهة آلية غير منتهية. التحليل الحالي في اللعب المحلي أو بعد نهاية مباراة ضد الخصم؛ إذا كانت وضعية مات/ردب بلا نقلات لا يوجد بحث. المسارات SAN، depth وscore من منظور الأبيض، المقارنة بنفس العمق والدرجة exact فقط. علامة أخذ/كش/ترقية تُستخرج من SAN لا تفسير سببي مختلق. المراجعة التاريخية المتعمقة واستخراج دروس الأخطاء P04، ليست مضمونة هنا.
- JSON v1 يحفظ opponent وsource، وPGN mainline المحوّل يفقد profile ويُستورد كمباراة تاريخية محلية.

## 3. إعداد المحرك محلياً (اختياري ومقصود)
لا binary في Git. لا تحميل تلقائي إلى مواقع خارجية. الاعتماد `stockfish@19.0.2` **GPL-3.0**؛ يثبت خارج المستودع للاختبار الداخلي. مراجعة التوزيع/المصدر المطابق والإشعارات كما في [سجل P00](../p00/LICENSE_REGISTER_AR.md)، وليس هذا الرأي القانوني. Worker separation لا يحسم الترخيص.

Linux/WSL/macOS:
```sh
npm ci --ignore-scripts
npm install --prefix "$HOME/.cache/checkmate-engine" --ignore-scripts --no-save stockfish@19.0.2
STOCKFISH_PACKAGE="$HOME/.cache/checkmate-engine/node_modules/stockfish" npm run engine:provision
npm run dev
```
في PowerShell: استعمل دليل مؤقت خارج المستودع، ثم عيّن متغير البيئة `$env:STOCKFISH_PACKAGE` لمسار package المحلي وشغل `npm run engine:provision`. ملفات JS وWASM تُتحقق SHA-256 من النسخة الموثقة، تنسخ إلى `apps/web/public/engine/` (ignored) مع GPL notice وprovenance. بدون provisioning يعمل P01 المحلي وتُرفض مواجهة المحرك صراحة. بناء Vite مع الملفات المجهزة يُنتج build داخلياً يحتوي المحرك؛ لا نشر لهذا البناء قبل قرار الترخيص. لا رفع engine binaries أو models إلى GitHub.

## 4. التحقق وإعادة الإنتاج
```sh
npm run check
npm run build
npx playwright install chromium
npm run test:browser
npm run test:engine:browser
export STOCKFISH_JS="$STOCKFISH_PACKAGE/bin/stockfish-19-lite-single.js"
npm run test:engine:real
npm run stress:p02
npm run calibrate:p02
```
أدلة [P02](../../../evidence/p02/README.md). الاختبار الطويل 1000 مسار bounded وbaseline calibration لا يشغّلان تلقائياً على كل commit؛ CI يشغّل unit/regression/browser الفعلي وإعادة تحقق engine files، لا يرفع محركاً كـartifact.

## 5. منهجية المعايرة واستمرار البحث العلمي
- baseline تجريبي على 24 وضعية synthetic ثابتة البذرة، 6–18 ply؛ ليست بيانات لاعبين. compare top-move agreement مع single-PV 100k nodes؛ re-search forced root عند 100k nodes؛ signed CP gap فقط إذا exact CP كلاهما، mate/bounds غير comparable. paired positions وbootstrap 2000 resamples لكل profile. قيم gap السالبة ممكنة لأن المرجع محدود لا ground truth. CIs وصفية للعينة الصغيرة لا inference على جميع لاعبي الشطرنج.
- قبل إطلاق difficulty ratings: corpus استراتيجي/تكتيكي مستقل، مجموعة أعمق من الوضعيات، paired matches باللونين وافتتاحات ثابتة ووقت موحد مع عدد مباريات كامل كافٍ، فواصل الثقة وتقرير effect sizes. لا ضبط تلقائي داخل المباراة. لا تحويل nodes أو skill إلى Elo.
- human likeness: يحتاج corpus مستقل مرخص من لاعبين بشراً، split حسب اللاعب/الفترة/عائلة الافتتاح، held-out move accuracy/top-k، NLL إذا أتاح النموذج احتمالات، distribution للحركات والأخطاء حسب مستوى موثوق، مقارنة Stockfish وMaia أو baseline موثق وفق provenance. لا ingest قبل التحقق من حقوق المصدر والبيانات. لم يجر هذا الاختبار. مصدر المنهجية: McIlroy-Young et al., 2020 https://arxiv.org/abs/2006.01855 (توقع حركات البشر غير مطابق لقوة المحرك).
- التحسن التعليمي P03/P04 لاحقاً يتطلب active recall، spaced review وmastery metrics مبنية على أداء held-out، لا تتعلق بنتائج Perft أو UCI وحدها.

## 6. بوابات P02
QA-019,020,024: تحقق ضمن نطاق الاختبارات. QA-021 **PARTIAL**: 1000 مسار حقيقي بحد 12 ply و96 nodes وPV واحدة، ليس 1000 مباراة كاملة بكل profiles؛ اختبار إضافي 12 مساراً بميزانيات profiles. QA-022 **PARTIAL**: baseline وCI موجودان لكن مقارنات CP القابلة للاستخدام قليلة، ولا معايرة قوة لعب كاملة. QA-023 **NOT_RUN**: لا held-out human data. اختبار أجهزة حقيقية/معايرة زمن/ترخيص وP01 gate مستمر. المرحلة ليست مغلقة بالكامل.

## 7. مراجع تقنية
- Stockfish.js release v19.0.2: https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2
- Stockfish UCI protocol: https://official-stockfish.github.io/docs/stockfish-wiki/UCI-%26-Commands.html
- Strength limitations: https://official-stockfish.github.io/docs/stockfish-wiki/Stockfish-FAQ.html
- FIDE rules: https://handbook.fide.com/chapter/e012023
