# P00 — Professional Research & Engineering Foundation
**المرجع المعتمد:** Blueprint v1.0 (main، commit 9fb4c57537bfc600d7b93c0b0dd8ba830f74eb0b).
**تاريخ التحقق:** 18 ديسمبر 2026.
**الحالة:** تأسيس هندسي مع تجارب قابلة لإعادة التشغيل؛ ليس P01 ولا لعبة منشورة.

## المخرجات
| المستند | الغرض |
|---|---|
| [ADR-001](ADR-001-stack-selection.md) | القرار التقني والبدائل والأدلة |
| [Rules contract](RULES_CONTRACT_AR.md) | حدود الحكم، FIDE، حالات التعادل والوقت وFEN/PGN |
| [Architecture & contracts](ARCHITECTURE_AR.md) | الفصل بين اللعبة والمحرك والتعليم والتخزين |
| [Privacy & fair play](PRIVACY_SECURITY_AR.md) | حماية المستخدم والبيانات واللعب المصنف |
| [License register](LICENSE_REGISTER_AR.md) | مصدر الحزم والحقوق وموانع النشر |
| [Learning research contract](LEARNING_RESEARCH_CONTRACT_AR.md) | فرضيات التدريب ومعايير المحتوى والتجربة |
| [P01 implementation plan](P01_EXECUTION_PLAN_AR.md) | أول مرحلة إنتاج قابلة للاختبار |
| [Evidence report](../../../evidence/p00/README.md) | الدليل الخام والقيود والنتائج الفعلية |

## تشغيل نموذج P00
يتطلب Node 24 وPython 3.12 أو متوافقاً، وnpm. في جذر المستودع:
```sh
npm ci --ignore-scripts
npm run check
npm run dev
```
افتح رابط loopback الذي يعرضه Vite. لا تُرسل بيانات ولا يوجد تسجيل دخول أو backend. الرقعة تدعم نقلات قانونية وإعادة ضبط وقلب وثلاثة مظاهر، وتعتمد على رموز قطع مؤقتة؛ لا ساعة أو AI خصم أو PGN أو نظام تعادل كامل.

لتكرار فحص المتصفح:
```sh
npm run build
npx playwright install chromium
npm run test:browser
```
على نظام Linux يحتاج حزم النظام، يمكن استعمال `npx playwright install --with-deps chromium` بإذن البيئة. يمكن تمرير `BROWSER_EXECUTABLE` لمسار Chromium متوافق مثبت مسبقاً.

### محرك اختياري للتحقق فقط
محرك Stockfish.js 19.0.2 Lite Single لا يُشحن مع التطبيق أو المستودع. ثبّته في مجلد مؤقت **خارج المشروع** وفق ترخيص GPLv3؛ راجع [سجل التراخيص](LICENSE_REGISTER_AR.md). ثم مرر مسار الملف `stockfish-19-lite-single.js` إلى متغير `STOCKFISH_JS`:
```sh
npm install --prefix /tmp/atelier-engine-test --ignore-scripts --no-save stockfish@19.0.2
STOCKFISH_JS=/tmp/atelier-engine-test/node_modules/stockfish/bin/stockfish-19-lite-single.js npm run probe:engine
STOCKFISH_JS=/tmp/atelier-engine-test/node_modules/stockfish/bin/stockfish-19-lite-single.js npm run probe:engine:browser
npm run bench:rules
```
على Windows PowerShell: اضبط `$env:STOCKFISH_JS = 'C:\path\to\stockfish-19-lite-single.js'` ثم شغّل الأمر؛ يجب وجود WASM المقابل بجانب الملف. لا تستخدم `go infinite` في واجهة إنتاج دون ميزانية وإلغاء آمن.

## انتقال P01
نجاح P00 يعني أن اتجاه التنفيذ معقول وقابل لإعادة الاختبار، لا أن قوانين FIDE أو أداء الهاتف أو الخصم البشري اعتمدت بالكامل. P01 يبدأ بالـRules Core + GameSession + Clock/persistence + board + tests. حالات التعادل والراية والـPGN والإتاحة الكاملة لا تزال NOT_RUN في مصفوفة الإنتاج. لا يبدأ P02 قبل gate P01.
