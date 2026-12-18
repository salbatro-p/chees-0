# P01 Rules Contract — مرجع تنفيذ الحكم
**المرجع:** FIDE Laws of Chess effective 1 January 2023، https://handbook.fide.com/chapter/e012023. تحقق من الإصدار الرسمي عند إطلاق المنتج. هذه مواصفات رقمية، لا ادعاء أنها بديل حكم FIDE أو قواعد بطولة على رقعة فعلية.

## R01 — Source of truth
- وضعية قياسية فقط في P01. مصدر الحقيقة GameSession ورقم مراجعة monotonic؛ board renderer وAI وclock UI مستهلكون.
- Phase: setup → running → terminal؛ promotion UI اختيار لا نقل ملتزم حتى اختيار نوع القطعة. لا commit غير قانوني أو stale ولا انتظار animation لتحديث ساعة.
- سجل الحركات من FEN البداية + UCI move + SAN مشتق + position identity + clock snapshot + revision. Immutable public snapshot، لا تسريب mutable library instance.
- FEN ست حقول؛ side to move، castling rights، en passant، halfmove/fullmove. فرق بين FEN الخام والتكرار: يجب أن يدخل en passant في identity فقط عندما يؤثر في legal moves. اربط التاريخ بإعادة اللعب، لا hash FEN وحده.
- استيراد وضعية غير قانونية: validate schema، ملك واحد لكل لون، قطع ومربعات صحيحة، ملكان متجاوران غير صالح، check غير صالح للطرف الذي أنهى النقلة، castling/en passant consistency حسب policy. ليست كل وضعية Syntactically valid قابلة للوصول من البداية؛ اقصر FEN analysis/lesson على curated validated states.

## R02 — Legal move
- Moves حسب FIDE art.3: البيدق، الفيل، الحصان، الرخ، الوزير، الملك، الأخذ، الترقية الأربع، en passant فقط في الفرصة التالية، لا حركة تكشف ملكك.
- التبييت: من حق التبييت الفعلي، ملك ورخ موجودان في مربعي البداية، المسار خالٍ، الملك ليس في check ولا يمر/ينتهي بمربع مهدد. حركة الملك/الرخ أو أخذ الرخ على مربعه تفقد الحق المناسب؛ عودة القطعة أو ترقيتها لا تعيده.
- UI يرسل from,to,promotion?. الحكم يتحقق revision وterminal، خرج move committed أو رفض مفسر. إذا يحتاج promotion لا commit ولا increment.
- SAN وPGN يشتقان من تسلسل النقلات؛ UCI lowercase ASCII. لا تعتمد على مواقع مربعات UI أو نص محرك لتحديد القانون.

## R03 — Outcomes & precedence
بعد commit صحيح: (1) checkmate فوراً؛ (2) stalemate؛ (3) dead position؛ (4) fivefold repetition؛ (5) 75 moves by each player without pawn/capture؛ (6) استمرار. لا يعاد قبول move/claim بعد terminal؛ نتيجة monotonic.
- تعادل بطلب اللاعب صاحب الدور عند الوضعية الثالثة أو حركة قانونية مقصودة تحققها، أو عند 50 نقلة لكل طرف دون بيدق/أخذ أو الحركة المقصودة. لا توقف تلقائي عند 3/50 في ruleset FIDE-like. خيار training auto-draw معلن منفصل إذا أُضيف.
- التكرار: نفس صاحب الدور ونفس قطع ومربعات ونفس حقوق النقل الفعلية؛ فرق castling أو en passant القانوني يعني ليست الوضعية نفسها.
- الموقف الميت يعني عدم إمكانية المات بأي سلسلة نقلات قانونية، وليس فقط حالات material الشائعة. لا تدّع اكتمال حل dead-position من heuristic. أنشئ corpus متخصص ومراجعة مدرب؛ في P01 تعامل مع الحالات المثبتة فقط، ووثق أي فجوة مانعة لإعلان FIDE-complete.
- استسلام، اتفاق تعادل، flags حسب ruleset؛ لا تعادل تلقائي بسبب أي heuristic WDL.
- فعند نفاد الوقت الأصل خسارة إذا كان الطرف الآخر يستطيع المات بأي سلسلة قانونية؛ وإلا تعادل. اختبار K+B vs K، ومع قطع/عوائق الخصم لا تختزل القاعدة في «مادة قليلة». تأكيد result قبل commit عندما الساعة انتهت وفق ترتيب الأحداث.
- لا خلط بين art.4 touch-move وحكم UI الرقمي. policy النقر/السحب واضحة ومختلفة عن رقعة بطولة؛ pre-move غير مطلوب في P01.

## R04 — Clock contract
- Runtime monotonic clock injectable `now()`، حساب elapsed من وقت بدء الدور قبل commit؛ remaining clamped ≥0. لا استخدام animation أو Date.now() لقياس فترة نشطة.
- Fischer increment عند قبول النقلة فقط، ليس بعد illegal/promotion pending/reset/double delivery. start/stop/flag/finish ذرية مع GameSession.
- سياسة تعادل اللحظة: إذا وصلت intention بينما now >= deadline ولم يُثبت commit قبل الموعد، حسم flag وفق ruleset. اختبارات حدود 1ms وأوضاع time=0 وpromotion pending.
- P01 محلي: pause في وضع تدريب معلن؛ غير مسموح بالإيقاف في تنافسي لاحق. عند الإغلاق المفاجئ لا تحول ساعة محلية إلى تنافسية/خادم؛ سياسة استعادة مُعلنة وتُختبر، آخر event committed لا يفقد. Online authoritative clock مؤجل.
- PGN clock comments خيار توثيق، ليست مصدر time authority. حفظ version، last committed seq، remaining ms، turn وresumption status. UUID events وidempotency.

## R05 — PGN/FEN validation and persistence
- حد حجم import وحد عمق variations قبل parsing؛ لا HTML execution. رفض واضح بموقع الخطأ قدر الإمكان؛ preview قبل إنشاء لعبة.
- PGN tags، SetUp/FEN لموضع غير البداية، SAN، result matching الحالة المصرح بها، annotations/variations حسب scope. Roundtrip: replay FEN البداية والحركات؛ مقارنة final FEN، repetition ledger وresult.
- كتابة snapshot + event log transaction؛ الاستعادة عبر replay والتحقق من hash/sequence؛ لا دمج متضارب بصمت. Versioned migrations مع rollback أو export.

## R06 — Tests
المراجع الرقمية: initial 1,20,400,8902,197281 (d0–4)، Kiwipete 48,2039,97862,4085603 (d1–4) وفق canonical reference https://www.chessprogramming.org/Perft_Results. P00 اختبر d0–4 start وd1–3 Kiwipete؛ P01 يضيف Kiwipete d4، بقية canonical وspecial cases، property-based history/undo.
اختبارات مستقلة: rights loss/restore، en passant exposing king، promotions كلها، checkmate قبل 75، repetition 3/5 مع castling/en passant، 50/75، dead positions، flag possibility، atomic clock، stale/replay، save/migrate، PGN malformed. كل بند release في QA-003..018 وما يتصل بها؛ يُحدّث evidence على مستوى P01 عند التنفيذ فقط.

## حالة P00
رقعة chess.js spike اختبرت جزءاً صغيراً من الشرعية والمات والردب والترقية وتحقق FEN الشكلي. ليس فيها GameSession production أو حساب كامل للتعادل/flag أو التخزين أو import أو clock. لا تُستخدم للعب المصنف.
